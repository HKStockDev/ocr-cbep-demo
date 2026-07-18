"use client";

import { FormEvent, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { ProductCard, UnknownResult } from "@/components/ProductCard";
import { createClient } from "@/lib/supabase/client";
import { logSearch, searchProducts } from "@/lib/products";
import type { OcrProduct, UserRole } from "@/lib/types";

export default function HomePage() {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<UserRole>("worker");
  const [query, setQuery] = useState("");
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

  async function onSearch(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const found = await searchProducts(query);
    setResults(found);
    await logSearch({
      query,
      matchedProductId: found[0]?.id ?? null,
      resultStatus: found[0]?.cbep_status ?? "unknown",
      source: "manual",
    });
    setBusy(false);
  }

  return (
    <AppShell email={email} role={role}>
      <form onSubmit={onSearch} className="space-y-3">
        <label className="block text-sm text-warehouse-muted">Manual model number search</label>
        <input
          className="input text-lg tracking-wide"
          placeholder="e.g. A2483 or SM-S911U"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          required
        />
        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy ? "Searching…" : "Look up CBEP status"}
        </button>
      </form>

      <div className="mt-6 space-y-4">
        {results && results.length === 0 && <UnknownResult query={query} />}
        {results?.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </AppShell>
  );
}
