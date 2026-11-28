export interface PurchaseSummaryItem {
  total_cost?: number;
  total?: number;
  discount_amount?: number;
}

export function calculatePurchaseSummaryTotals(
  items: PurchaseSummaryItem[],
  taxRate: number
) {
  const grossTotal = items.reduce((sum, item) => sum + (item.total_cost || item.total || 0), 0);
  const discountAmount = items.reduce((sum, item) => sum + (item.discount_amount || 0), 0);
  const divisor = 1 + taxRate / 100;
  const subtotal = divisor > 0 ? grossTotal / divisor : grossTotal;
  const taxAmount = grossTotal - subtotal;
  return { subtotal, taxAmount, discountAmount, total: grossTotal };
}
