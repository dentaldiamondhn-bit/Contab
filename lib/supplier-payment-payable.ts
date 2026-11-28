export function payableForPurchasePayment(purchase: any, payments: any[]) {
  if (!purchase?.id) return null;

  const total = Math.round(Number(purchase.total_amount ?? purchase.total ?? 0) * 100);
  const amountPaid = (payments || []).reduce((sum: number, pago: any) => {
    if (!pago || pago.purchase_id !== purchase.id) return sum;
    return sum + Number(pago.amount || 0);
  }, 0);

  return {
    purchase_id: purchase.id,
    total,
    amountPaid,
    balanceDue: Math.max(0, total - amountPaid),
  };
}
