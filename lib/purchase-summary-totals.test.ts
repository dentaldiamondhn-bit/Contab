import assert from 'node:assert/strict';
import { calculatePurchaseSummaryTotals } from './purchase-summary-totals';

const assertClose = (actual: number, expected: number, label: string) => {
  assert.ok(Math.abs(actual - expected) < 1e-9, `${label}: expected ${expected}, got ${actual}`);
};

const case115 = calculatePurchaseSummaryTotals([{ total_cost: 1150, discount_amount: 0 }], 15);
assertClose(case115.subtotal, 1000, '1150 @ 15% subtotal');
assertClose(case115.taxAmount, 150, '1150 @ 15% ISV');
assertClose(case115.total, 1150, '1150 @ 15% total');

const case118 = calculatePurchaseSummaryTotals([{ total_cost: 1180, discount_amount: 0 }], 18);
assertClose(case118.subtotal, 1000, '1180 @ 18% subtotal');
assertClose(case118.taxAmount, 180, '1180 @ 18% ISV');
assertClose(case118.total, 1180, '1180 @ 18% total');

const case0 = calculatePurchaseSummaryTotals([{ total_cost: 1000, discount_amount: 0 }], 0);
assertClose(case0.subtotal, 1000, '1000 @ 0% subtotal');
assertClose(case0.taxAmount, 0, '1000 @ 0% ISV');
assertClose(case0.total, 1000, '1000 @ 0% total');

const fallback = calculatePurchaseSummaryTotals([{ total: 1150, discount_amount: 0 }], 15);
assertClose(fallback.subtotal, 1000, 'total fallback subtotal');
assertClose(fallback.taxAmount, 150, 'total fallback ISV');
assertClose(fallback.total, 1150, 'total fallback total');

const zeroTotalCost = calculatePurchaseSummaryTotals([{ total_cost: 0, total: 132, discount_amount: 0 }], 15);
assertClose(zeroTotalCost.subtotal, 132 / 1.15, 'total_cost 0 subtotal');
assertClose(zeroTotalCost.taxAmount, 132 - 132 / 1.15, 'total_cost 0 ISV');
assertClose(zeroTotalCost.total, 132, 'total_cost 0 total');
