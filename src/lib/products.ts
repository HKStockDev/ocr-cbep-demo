import type { CbepStatus, OcrProduct } from "./types";
import { createClient } from "./supabase/client";
import { normalizeModelQuery } from "./model-parse";

export async function searchProducts(query: string): Promise<OcrProduct[]> {
  const q = normalizeModelQuery(query);
  if (!q) return [];

  const supabase = createClient();

  const { data: exact } = await supabase
    .from("ocr_products")
    .select("*")
    .ilike("model_number", q)
    .limit(10);

  if (exact && exact.length > 0) return exact as OcrProduct[];

  const { data: fuzzy } = await supabase
    .from("ocr_products")
    .select("*")
    .ilike("model_number", `%${q}%`)
    .limit(15);

  return (fuzzy as OcrProduct[]) || [];
}

export async function logSearch(params: {
  query: string;
  matchedProductId?: string | null;
  resultStatus?: string;
  source?: string;
}) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  await supabase.from("ocr_search_history").insert({
    user_id: user.id,
    query: params.query,
    matched_product_id: params.matchedProductId ?? null,
    result_status: params.resultStatus ?? null,
    source: params.source ?? "manual",
  });
}

export function statusColor(status: CbepStatus): string {
  switch (status) {
    case "cbep":
      return "bg-warehouse-accent";
    case "not_cbep":
      return "bg-warehouse-danger";
    default:
      return "bg-warehouse-warn text-black";
  }
}
