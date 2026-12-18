import { describe, expect, it } from 'vitest';
import { computeDocumentTotals, computeLineTotals, formatINR } from '../utils/money.js';

describe('integer paise calculations', () => {
  it('computes a line subtotal, tax and total without floating point drift', () => {
    expect(computeLineTotals({ quantity: 3, unitPriceMinor: 10050, taxRate: 18 })).toEqual({
      subtotalMinor: 30150,
      taxMinor: 5427,
      totalMinor: 35577,
    });
  });

  it('aggregates document totals across lines', () => {
    expect(
      computeDocumentTotals([
        { quantity: 2, unitPriceMinor: 10000, taxRate: 0 },
        { quantity: 1, unitPriceMinor: 5000, taxRate: 12.5 },
      ]),
    ).toEqual({ subtotalMinor: 25000, taxMinor: 625, totalMinor: 25625 });
  });

  it('formats INR for display only', () => {
    expect(formatINR(10050)).toContain('100.50');
  });
});
