import { CBEP_LABELS, type OcrProduct } from "@/lib/types";
import { statusColor } from "@/lib/products";

export function ProductCard({ product }: { product: OcrProduct }) {
  return (
    <article className="card space-y-3">
      <div
        className={`rounded-lg px-3 py-2 text-center text-sm font-bold text-white ${statusColor(
          product.cbep_status
        )}`}
      >
        {CBEP_LABELS[product.cbep_status]}
      </div>

      <dl className="space-y-2 text-sm">
        <Row label="Manufacturer" value={product.manufacturer} />
        <Row label="Model number" value={product.model_number} />
        <Row label="Category" value={product.product_category || "—"} />
        <Row label="Notes" value={product.notes || "—"} />
        <Row label="Supporting info" value={product.supporting_info || "—"} />
      </dl>

      {product.flagged_for_review && (
        <p className="rounded-lg bg-warehouse-warn/20 px-3 py-2 text-sm text-warehouse-warn">
          Flagged for review
        </p>
      )}

      {product.photo_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={product.photo_url}
          alt={`${product.manufacturer} ${product.model_number}`}
          className="max-h-48 w-full rounded-lg object-contain"
        />
      )}

      {product.document_url && (
        <a
          href={product.document_url}
          target="_blank"
          rel="noreferrer"
          className="text-sm text-warehouse-accent underline"
        >
          Supporting document
        </a>
      )}
    </article>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5 border-b border-warehouse-border/60 pb-2 last:border-0">
      <dt className="text-xs uppercase tracking-wide text-warehouse-muted">{label}</dt>
      <dd className="font-medium text-warehouse-text">{value}</dd>
    </div>
  );
}

export function UnknownResult({ query }: { query: string }) {
  return (
    <article className="card space-y-2">
      <div className="rounded-lg bg-warehouse-warn px-3 py-2 text-center text-sm font-bold text-black">
        Unknown / Not Yet in Database
      </div>
      <p className="text-sm text-warehouse-muted">
        No product matched <span className="font-semibold text-warehouse-text">{query}</span>.
        An admin can add it from the Admin portal.
      </p>
    </article>
  );
}
