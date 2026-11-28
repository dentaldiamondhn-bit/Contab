export function supplierDisplayName(purchase: any): string {
  const anidado = Array.isArray(purchase?.Supplier) ? purchase.Supplier[0] : purchase?.Supplier;
  return String(
    purchase?.supplier_name || anidado?.name || purchase?.supplier?.name || 'N/A'
  );
}
