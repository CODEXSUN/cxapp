import type { BillingDocumentLayoutSettings } from "../modules/settings/settings.types";

function classificationKind(productTypeName?: string | null) {
  return productTypeName?.trim().toLowerCase() === "service" ? "SAC" : "HSN";
}

export function classificationLabel(productTypeName?: string | null) {
  switch (productTypeName?.trim().toLowerCase()) {
    case "goods": return "HSN";
    case "service": return "SAC";
    default: return "HSN/SAC";
  }
}

export function classificationHeading(
  items: ReadonlyArray<{ productTypeName?: string | undefined }>,
  mode: BillingDocumentLayoutSettings["classificationHeading"] = "auto"
) {
  if (mode !== "auto") return mode;
  const [first, ...rest] = items;
  const label = classificationLabel(first?.productTypeName);
  return rest.every((item) => classificationLabel(item.productTypeName) === label) ? label : "HSN/SAC";
}

export function formatClassificationCode(code?: string | null, productTypeName?: string | null) {
  const value = code?.trim();
  return value && value !== "-" ? classificationKind(productTypeName) + " " + value : "";
}
