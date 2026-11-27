export interface PurchaseTotalsInput {
  quantity?: number;
  unit_price?: number;
  discount_percentage?: number;
  tax_rate?: number;
}

export interface PurchaseTotalsResult {
  discount_amount: number;
  subtotal: number;
  tax_rate: number;
  tax_amount: number;
  total: number;
}

export function calculateItemTotals(
  item: PurchaseTotalsInput,
  fallbackTaxRate: number,
  priceIncludesTax: boolean
): PurchaseTotalsResult {
  const quantity = item.quantity ?? 0;
  const unitPrice = item.unit_price ?? 0;
  const discountPercentage = item.discount_percentage ?? 0;
  const taxRate = item.tax_rate ?? fallbackTaxRate;

  const originalSubtotal = quantity * unitPrice;
  const discountAmount = Math.round(originalSubtotal * (discountPercentage / 100));
  const subtotal = originalSubtotal - discountAmount;

  if (priceIncludesTax) {
    const net = Math.round(subtotal / (1 + taxRate / 100));
    return {
      discount_amount: discountAmount,
      subtotal: net,
      tax_rate: taxRate,
      tax_amount: subtotal - net,
      total: subtotal,
    };
  }

  const taxAmount = Math.round(subtotal * (taxRate / 100));
  return {
    discount_amount: discountAmount,
    subtotal,
    tax_rate: taxRate,
    tax_amount: taxAmount,
    total: subtotal + taxAmount,
  };
}

export function calculateNewItemTotals(
  item: PurchaseTotalsInput,
  globalTaxRate: number,
  priceIncludesTax: boolean
): PurchaseTotalsResult {
  return calculateItemTotals({ ...item, tax_rate: undefined }, globalTaxRate, priceIncludesTax);
}
