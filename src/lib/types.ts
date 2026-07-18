export type CbepStatus = "cbep" | "not_cbep" | "unknown";
export type UserRole = "admin" | "worker";

export type OcrProduct = {
  id: string;
  manufacturer: string;
  model_number: string;
  product_category: string | null;
  cbep_status: CbepStatus;
  notes: string | null;
  supporting_info: string | null;
  photo_url: string | null;
  document_url: string | null;
  flagged_for_review: boolean;
  created_at: string;
  updated_at: string;
};

export type OcrProfile = {
  id: string;
  email: string;
  full_name: string | null;
  role: UserRole;
  created_at: string;
};

export const CBEP_LABELS: Record<CbepStatus, string> = {
  cbep: "Covered Battery Embedded Product (CBEP)",
  not_cbep: "Not a CBEP",
  unknown: "Unknown / Not Yet in Database",
};
