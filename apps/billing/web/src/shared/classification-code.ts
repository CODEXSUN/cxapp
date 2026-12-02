function classificationKind(productTypeName?: string | null) {
  return productTypeName?.trim().toLowerCase() === "service" ? "SAC" : "HSN";
}

export function classificationHeading(
  items: ReadonlyArray<{ productTypeName?: string | undefined }>
) {
  const kinds = new Set(items.map((item) => classificationKind(item.productTypeName)));
  if (kinds.size !== 1) return "HSN/SAC";
  return kinds.has("SAC") ? "SAC" : "HSN";
}

export function formatClassificationCode(code?: string | null, productTypeName?: string | null) {
  const value = code?.trim();
  return value && value !== "-" ? classificationKind(productTypeName) + " " + value : "";
}
