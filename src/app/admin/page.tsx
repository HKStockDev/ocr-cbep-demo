"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { createClient } from "@/lib/supabase/client";
import type { OcrProduct, OcrProfile, UserRole } from "@/lib/types";
import { CBEP_LABELS } from "@/lib/types";
import * as XLSX from "xlsx";

type Tab = "products" | "users" | "history";

export default function AdminPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<UserRole>("worker");
  const [tab, setTab] = useState<Tab>("products");
  const [products, setProducts] = useState<OcrProduct[]>([]);
  const [users, setUsers] = useState<OcrProfile[]>([]);
  const [history, setHistory] = useState<
    { id: string; query: string; result_status: string | null; source: string | null; created_at: string }[]
  >([]);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    id: "" as string | "",
    manufacturer: "",
    model_number: "",
    product_category: "",
    cbep_status: "unknown" as OcrProduct["cbep_status"],
    notes: "",
    supporting_info: "",
  });

  async function loadAll() {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    setEmail(user.email || "");

    const { data: profile } = await supabase
      .from("ocr_profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();

    if (!profile || profile.role !== "admin") {
      router.replace("/");
      return;
    }
    setRole("admin");

    const [{ data: prods }, { data: profiles }, { data: hist }] = await Promise.all([
      supabase.from("ocr_products").select("*").order("updated_at", { ascending: false }),
      supabase.from("ocr_profiles").select("*").order("created_at", { ascending: false }),
      supabase
        .from("ocr_search_history")
        .select("id, query, result_status, source, created_at")
        .order("created_at", { ascending: false })
        .limit(50),
    ]);

    setProducts((prods as OcrProduct[]) || []);
    setUsers((profiles as OcrProfile[]) || []);
    setHistory(hist || []);
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function resetForm() {
    setForm({
      id: "",
      manufacturer: "",
      model_number: "",
      product_category: "",
      cbep_status: "unknown",
      notes: "",
      supporting_info: "",
    });
  }

  async function saveProduct(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    const supabase = createClient();
    const payload = {
      manufacturer: form.manufacturer.trim(),
      model_number: form.model_number.trim().toUpperCase(),
      product_category: form.product_category.trim() || null,
      cbep_status: form.cbep_status,
      notes: form.notes.trim() || null,
      supporting_info: form.supporting_info.trim() || null,
      updated_at: new Date().toISOString(),
    };

    if (form.id) {
      const { error: err } = await supabase.from("ocr_products").update(payload).eq("id", form.id);
      if (err) {
        setError(err.message);
        return;
      }
      setMessage("Product updated");
    } else {
      const { error: err } = await supabase.from("ocr_products").insert(payload);
      if (err) {
        setError(err.message);
        return;
      }
      setMessage("Product added");
    }
    resetForm();
    await loadAll();
  }

  async function deleteProduct(id: string) {
    if (!confirm("Delete this product?")) return;
    const supabase = createClient();
    const { error: err } = await supabase.from("ocr_products").delete().eq("id", id);
    if (err) setError(err.message);
    else {
      setMessage("Product deleted");
      await loadAll();
    }
  }

  async function uploadFile(productId: string, file: File, kind: "photo" | "document") {
    const supabase = createClient();
    const ext = file.name.split(".").pop() || "bin";
    const path = `${productId}/${kind}-${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage.from("ocr-product-files").upload(path, file, {
      upsert: true,
    });
    if (upErr) {
      setError(upErr.message);
      return;
    }
    const { data } = supabase.storage.from("ocr-product-files").getPublicUrl(path);
    const patch =
      kind === "photo" ? { photo_url: data.publicUrl } : { document_url: data.publicUrl };
    await supabase.from("ocr_products").update(patch).eq("id", productId);
    setMessage(`${kind} uploaded`);
    await loadAll();
  }

  async function setUserRole(userId: string, newRole: UserRole) {
    const supabase = createClient();
    const { error: err } = await supabase
      .from("ocr_profiles")
      .update({ role: newRole, updated_at: new Date().toISOString() })
      .eq("id", userId);
    if (err) setError(err.message);
    else {
      setMessage("User role updated");
      await loadAll();
    }
  }

  function exportCsv() {
    const rows = products.map((p) => ({
      manufacturer: p.manufacturer,
      model_number: p.model_number,
      product_category: p.product_category,
      cbep_status: p.cbep_status,
      notes: p.notes,
      supporting_info: p.supporting_info,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "products");
    XLSX.writeFile(wb, "ocr_products_export.xlsx");
  }

  async function importFile(file: File) {
    setError(null);
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf);
    const sheet = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<Record<string, string>>(sheet);
    const supabase = createClient();
    let ok = 0;
    for (const row of rows) {
      const manufacturer = String(row.manufacturer || row.Manufacturer || "").trim();
      const model_number = String(row.model_number || row.Model || row["Model Number"] || "")
        .trim()
        .toUpperCase();
      if (!manufacturer || !model_number) continue;
      const statusRaw = String(row.cbep_status || row.Status || "unknown")
        .toLowerCase()
        .replace(/\s+/g, "_");
      const cbep_status =
        statusRaw.includes("not") ? "not_cbep" : statusRaw.includes("cbep") ? "cbep" : "unknown";

      const { error: err } = await supabase.from("ocr_products").upsert(
        {
          manufacturer,
          model_number,
          product_category: String(row.product_category || row.Category || "") || null,
          cbep_status,
          notes: String(row.notes || row.Notes || "") || null,
          supporting_info: String(row.supporting_info || row.Info || "") || null,
        },
        { onConflict: "manufacturer,model_number" }
      );
      if (!err) ok += 1;
    }
    setMessage(`Imported/updated ${ok} products`);
    await loadAll();
  }

  return (
    <AppShell email={email} role={role}>
      <div className="mb-4 flex gap-2">
        {(
          [
            ["products", "Products"],
            ["users", "Users"],
            ["history", "History"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`rounded-lg px-3 py-2 text-sm font-semibold ${
              tab === id ? "bg-warehouse-accent text-white" : "btn-secondary"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {message && <p className="mb-3 text-sm text-warehouse-accent">{message}</p>}
      {error && <p className="mb-3 text-sm text-warehouse-danger">{error}</p>}

      {tab === "products" && (
        <div className="space-y-6">
          <form onSubmit={saveProduct} className="card space-y-3">
            <h2 className="font-semibold">{form.id ? "Edit product" : "Add product"}</h2>
            <input
              className="input"
              placeholder="Manufacturer"
              required
              value={form.manufacturer}
              onChange={(e) => setForm({ ...form, manufacturer: e.target.value })}
            />
            <input
              className="input"
              placeholder="Model number"
              required
              value={form.model_number}
              onChange={(e) => setForm({ ...form, model_number: e.target.value })}
            />
            <input
              className="input"
              placeholder="Product category"
              value={form.product_category}
              onChange={(e) => setForm({ ...form, product_category: e.target.value })}
            />
            <select
              className="input"
              value={form.cbep_status}
              onChange={(e) =>
                setForm({ ...form, cbep_status: e.target.value as OcrProduct["cbep_status"] })
              }
            >
              <option value="cbep">{CBEP_LABELS.cbep}</option>
              <option value="not_cbep">{CBEP_LABELS.not_cbep}</option>
              <option value="unknown">{CBEP_LABELS.unknown}</option>
            </select>
            <textarea
              className="input min-h-[72px]"
              placeholder="Notes"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
            <textarea
              className="input min-h-[72px]"
              placeholder="Supporting information"
              value={form.supporting_info}
              onChange={(e) => setForm({ ...form, supporting_info: e.target.value })}
            />
            <div className="flex gap-2">
              <button type="submit" className="btn-primary flex-1">
                {form.id ? "Update" : "Add"}
              </button>
              {form.id && (
                <button type="button" className="btn-secondary" onClick={resetForm}>
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="card space-y-3">
            <h2 className="font-semibold">Import / Export</h2>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-secondary" onClick={exportCsv}>
                Export Excel
              </button>
              <label className="btn-secondary cursor-pointer">
                Import CSV/Excel
                <input
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) importFile(f);
                  }}
                />
              </label>
            </div>
            <p className="text-xs text-warehouse-muted">
              Columns: manufacturer, model_number, product_category, cbep_status, notes,
              supporting_info
            </p>
          </div>

          <div className="space-y-3">
            {products.map((p) => (
              <div key={p.id} className="card space-y-2 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">
                      {p.manufacturer} · {p.model_number}
                    </p>
                    <p className="text-warehouse-muted">{CBEP_LABELS[p.cbep_status]}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      className="text-warehouse-accent"
                      onClick={() =>
                        setForm({
                          id: p.id,
                          manufacturer: p.manufacturer,
                          model_number: p.model_number,
                          product_category: p.product_category || "",
                          cbep_status: p.cbep_status,
                          notes: p.notes || "",
                          supporting_info: p.supporting_info || "",
                        })
                      }
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="text-warehouse-danger"
                      onClick={() => deleteProduct(p.id)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <label className="btn-secondary cursor-pointer py-2 text-xs">
                    Upload photo
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) uploadFile(p.id, f, "photo");
                      }}
                    />
                  </label>
                  <label className="btn-secondary cursor-pointer py-2 text-xs">
                    Upload document
                    <input
                      type="file"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) uploadFile(p.id, f, "document");
                      }}
                    />
                  </label>
                  {p.photo_url && (
                    <a href={p.photo_url} target="_blank" rel="noreferrer" className="text-xs underline">
                      Photo
                    </a>
                  )}
                  {p.document_url && (
                    <a
                      href={p.document_url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs underline"
                    >
                      Doc
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "users" && (
        <div className="space-y-3">
          <p className="text-sm text-warehouse-muted">
            Promote a worker to admin after they sign up. First admin: run SQL to set your role (see
            README).
          </p>
          {users.map((u) => (
            <div key={u.id} className="card flex items-center justify-between gap-3 text-sm">
              <div>
                <p className="font-semibold">{u.full_name || "—"}</p>
                <p className="text-warehouse-muted">{u.email}</p>
              </div>
              <select
                className="input w-auto py-2"
                value={u.role}
                onChange={(e) => setUserRole(u.id, e.target.value as UserRole)}
              >
                <option value="worker">worker</option>
                <option value="admin">admin</option>
              </select>
            </div>
          ))}
        </div>
      )}

      {tab === "history" && (
        <div className="space-y-2">
          {history.length === 0 && (
            <p className="text-sm text-warehouse-muted">No searches yet.</p>
          )}
          {history.map((h) => (
            <div key={h.id} className="card text-sm">
              <p className="font-semibold">{h.query}</p>
              <p className="text-warehouse-muted">
                {h.result_status || "—"} · {h.source} · {new Date(h.created_at).toLocaleString()}
              </p>
            </div>
          ))}
          <Link href="/" className="text-sm text-warehouse-accent underline">
            Back to search
          </Link>
        </div>
      )}
    </AppShell>
  );
}
