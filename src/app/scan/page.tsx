"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { ImageOcrUpload } from "@/components/ImageOcrUpload";
import { ProductCard, UnknownResult } from "@/components/ProductCard";
import { createClient } from "@/lib/supabase/client";
import { logSearch, searchProducts } from "@/lib/products";
import type { OcrProduct, UserRole } from "@/lib/types";

export default function ScanPage() {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<UserRole>("worker");
  const [candidates, setCandidates] = useState<string[]>([]);
  const [selected, setSelected] = useState("");
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<OcrProduct[] | null>(null);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data }) => {
      const user = data.user;
      if (!user) return;
      setEmail(user.email || "");
      const { data: profile } = await supabase
        .from("ocr_profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();
      if (profile?.role) setRole(profile.role as UserRole);
    });
  }, []);

  async function lookup(model: string) {
    if (!model.trim()) return;
    setBusy(true);
    setSelected(model);
    const found = await searchProducts(model);
    setResults(found);
    await logSearch({
      query: model,
      matchedProductId: found[0]?.id ?? null,
      resultStatus: found[0]?.cbep_status ?? "unknown",
      source: "ocr",
    });
    setBusy(false);
  }

  return (
    <AppShell email={email} role={role}>
      <div className="space-y-6">
        <div>
          <h2 className="text-lg font-semibold">OCR label scan</h2>
          <p className="mt-1 text-sm text-warehouse-muted">
            Capture or upload a photo of the printed model number. OCR runs locally in your
            browser (no OCR API key).
          </p>
        </div>

        <ImageOcrUpload
          onCandidates={(list) => {
            setCandidates(list);
            setResults(null);
            if (list[0]) setSelected(list[0]);
          }}
        />

        {candidates.length > 0 && (
          <div className="card space-y-3">
            <p className="text-sm font-semibold">Detected model candidates — tap one</p>
            <div className="flex flex-wrap gap-2">
              {candidates.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => lookup(c)}
                  className={`rounded-lg px-3 py-2 text-sm font-semibold ${
                    selected === c
                      ? "bg-warehouse-accent text-white"
                      : "border border-warehouse-border bg-warehouse-bg"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                className="input"
                value={selected}
                onChange={(e) => setSelected(e.target.value)}
                placeholder="Edit model number"
              />
              <button
                type="button"
                className="btn-primary shrink-0"
                disabled={busy}
                onClick={() => lookup(selected)}
              >
                {busy ? "…" : "Lookup"}
              </button>
            </div>
          </div>
        )}

        <div className="space-y-4">
          {results && results.length === 0 && selected && <UnknownResult query={selected} />}
          {results?.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </div>
    </AppShell>
  );
}
