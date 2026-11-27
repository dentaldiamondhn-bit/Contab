import assert from 'node:assert/strict';
import { calculateItemTotals, calculateNewItemTotals } from './purchase-totals';

assert.deepEqual(
  calculateItemTotals({ quantity: 1, unit_price: 115, tax_rate: 15 }, 15, true),
  { discount_amount: 0, subtotal: 100, tax_rate: 15, tax_amount: 15, total: 115 }
);

assert.deepEqual(
  calculateItemTotals({ quantity: 1, unit_price: 115, tax_rate: 15 }, 15, false),
  { discount_amount: 0, subtotal: 115, tax_rate: 15, tax_amount: 17, total: 132 }
);

assert.deepEqual(
  calculateItemTotals({ quantity: 1, unit_price: 115, discount_percentage: 10, tax_rate: 15 }, 15, true),
  { discount_amount: 12, subtotal: 90, tax_rate: 15, tax_amount: 13, total: 103 }
);

assert.deepEqual(
  calculateItemTotals({ quantity: 1, unit_price: 115, tax_rate: 0 }, 15, true),
  { discount_amount: 0, subtotal: 115, tax_rate: 0, tax_amount: 0, total: 115 }
);

assert.deepEqual(
  calculateItemTotals({ quantity: 2, unit_price: 50, tax_rate: 18 }, 15, true),
  { discount_amount: 0, subtotal: 85, tax_rate: 18, tax_amount: 15, total: 100 }
);

assert.deepEqual(
  calculateNewItemTotals({ quantity: 1, unit_price: 115, tax_rate: 15 }, 18, true),
  { discount_amount: 0, subtotal: 97, tax_rate: 18, tax_amount: 18, total: 115 }
);

assert.deepEqual(
  calculateNewItemTotals({ quantity: 1, unit_price: 115, tax_rate: 15 }, 0, true),
  { discount_amount: 0, subtotal: 115, tax_rate: 0, tax_amount: 0, total: 115 }
);
