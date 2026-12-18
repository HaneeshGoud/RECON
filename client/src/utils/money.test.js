import { describe, expect, it } from 'vitest';
import { calculateDocumentTotals, formatINR, rupeesToMinor } from './money.js';

describe('client money helpers', () => {
  it('converts rupees to integer paise', () => {
    expect(rupeesToMinor('100.50')).toBe(10050);
  });

  it('matches the backend integer tax calculation', () => {
    expect(calculateDocumentTotals([{ quantity: 3, unitPriceMinor: 10050, taxRate: 18 }])).toEqual({
      subtotalMinor: 30150,
      taxMinor: 5427,
      totalMinor: 35577,
    });
  });

  it('formats INR values', () => {
    expect(formatINR(10050)).toContain('100.50');
  });
});
