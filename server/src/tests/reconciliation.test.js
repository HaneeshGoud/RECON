import { describe, expect, it } from 'vitest';
import {
  buildFingerprint,
  reconcile,
  reconcileUnmatchedInvoices,
  severityFromImpact,
} from '../services/reconciliation.service.js';

const ownerId = '507f1f77bcf86cd799439001';
const poId = '507f1f77bcf86cd799439002';
const lineId = '507f1f77bcf86cd799439003';
const supplierId = '507f1f77bcf86cd799439004';
const invoiceId = '507f1f77bcf86cd799439005';
const deliveryOneId = '507f1f77bcf86cd799439006';
const deliveryTwoId = '507f1f77bcf86cd799439007';
const NOW = new Date('2026-01-15T00:00:00.000Z');

const makeOrder = (overrides = {}) => ({
  _id: poId,
  ownerId,
  poNumber: 'PO-100',
  supplierId,
  status: 'OPEN',
  expectedDeliveryDate: new Date('2026-02-01T00:00:00.000Z'),
  currency: 'INR',
  items: [{ lineItemId: lineId, description: 'Widget', quantity: 100, unitPriceMinor: 10000, taxRate: 0 }],
  ...overrides,
});

const makeDelivery = (id, quantity) => ({
  _id: id,
  deliveryNumber: `DEL-${id.slice(-2)}`,
  items: [{ poLineItemId: lineId, description: 'Widget', quantity }],
});

const makeInvoice = (overrides = {}) => {
  const quantity = overrides.quantity ?? 100;
  const unitPriceMinor = overrides.unitPriceMinor ?? 10000;
  return {
    _id: invoiceId,
    invoiceNumber: 'INV-100',
    supplierId,
    purchaseOrderId: poId,
    currency: 'INR',
    submittedTotalMinor: quantity * unitPriceMinor,
    items: [
      {
        poLineItemId: lineId,
        description: 'Widget',
        quantity,
        unitPriceMinor,
        taxRate: 0,
      },
    ],
    ...overrides,
  };
};

const run = (overrides = {}) =>
  reconcile({ purchaseOrder: makeOrder(overrides.order), deliveries: overrides.deliveries || [], invoices: overrides.invoices || [], now: NOW });

const typesOf = (result) => result.discrepancies.map((item) => item.type);

describe('reconciliation engine', () => {
  it('case 1: reports no discrepancy for a perfect match', () => {
    const result = run({
      deliveries: [makeDelivery(deliveryOneId, 100)],
      invoices: [makeInvoice()],
    });
    expect(result.discrepancies).toEqual([]);
    expect(result.summary.financialExposureMinor).toBe(0);
  });

  it('case 2: treats remaining quantity as pending when delivery is not complete or overdue', () => {
    const result = run({ deliveries: [makeDelivery(deliveryOneId, 60)] });
    expect(typesOf(result)).not.toContain('SHORT_DELIVERY');
    expect(result.summary.pendingQuantity).toBe(40);
  });

  it('case 3: flags a short delivery when fulfillment is complete', () => {
    const result = run({
      order: { status: 'COMPLETE' },
      deliveries: [makeDelivery(deliveryOneId, 92)],
    });
    const short = result.discrepancies.find((item) => item.type === 'SHORT_DELIVERY');
    expect(short).toMatchObject({ expectedValue: 100, actualValue: 92, difference: 8, financialImpactMinor: 80000 });
  });

  it('case 3b: flags a potential short delivery when fulfillment is overdue', () => {
    const result = run({
      order: { expectedDeliveryDate: new Date('2026-01-01T00:00:00.000Z') },
      deliveries: [makeDelivery(deliveryOneId, 92)],
    });
    expect(typesOf(result)).toContain('SHORT_DELIVERY');
  });

  it('case 4: flags over-invoicing using cumulative received quantity', () => {
    const result = run({
      deliveries: [makeDelivery(deliveryOneId, 92)],
      invoices: [makeInvoice({ quantity: 100 })],
    });
    expect(result.discrepancies).toEqual(
      expect.arrayContaining([expect.objectContaining({ type: 'OVER_INVOICING', difference: 8 })]),
    );
    expect(typesOf(result)).not.toContain('SHORT_DELIVERY');
  });

  it('case 5: flags a price overcharge and calculates impact on invoiced quantity', () => {
    const result = run({
      deliveries: [makeDelivery(deliveryOneId, 100)],
      invoices: [makeInvoice({ quantity: 100, unitPriceMinor: 12000 })],
    });
    const mismatch = result.discrepancies.find((item) => item.type === 'PRICE_MISMATCH');
    expect(mismatch).toMatchObject({
      expectedValue: 10000,
      actualValue: 12000,
      difference: 2000,
      financialImpactMinor: 200000,
      severity: 'HIGH',
    });
    expect(mismatch.description).toContain('more per unit');
  });

  it('case 5b: flags a price undercharge and calculates impact on invoiced quantity', () => {
    const result = run({
      deliveries: [makeDelivery(deliveryOneId, 100)],
      invoices: [makeInvoice({ quantity: 100, unitPriceMinor: 8000 })],
    });
    const mismatch = result.discrepancies.find((item) => item.type === 'PRICE_MISMATCH');
    expect(mismatch).toMatchObject({
      expectedValue: 10000,
      actualValue: 8000,
      difference: 2000,
      financialImpactMinor: 200000,
      severity: 'HIGH',
    });
    expect(mismatch.description).toContain('less per unit');
  });

  it('case 5c: does not flag a price mismatch when unit prices are equal', () => {
    const result = run({
      deliveries: [makeDelivery(deliveryOneId, 100)],
      invoices: [makeInvoice({ quantity: 100, unitPriceMinor: 10000 })],
    });
    expect(typesOf(result)).not.toContain('PRICE_MISMATCH');
  });

  it('case 6: independently validates the submitted invoice total', () => {
    const result = run({
      deliveries: [makeDelivery(deliveryOneId, 100)],
      invoices: [makeInvoice({ submittedTotalMinor: 1010000 })],
    });
    const totalMismatch = result.discrepancies.find((item) => item.type === 'INVOICE_TOTAL_MISMATCH');
    expect(totalMismatch).toMatchObject({
      expectedValue: 1000000,
      actualValue: 1010000,
      difference: 10000,
      financialImpactMinor: 10000,
      invoiceId,
    });
  });

  it('case 7: sums multiple partial deliveries before comparing', () => {
    const result = run({
      order: { status: 'COMPLETE' },
      deliveries: [makeDelivery(deliveryOneId, 60), makeDelivery(deliveryTwoId, 32)],
    });
    const short = result.discrepancies.find((item) => item.type === 'SHORT_DELIVERY');
    expect(short.actualValue).toBe(92);
    expect(short.difference).toBe(8);
  });

  it('case 8: produces stable fingerprints so repeated runs cannot duplicate discrepancies', () => {
    const first = run({
      order: { status: 'COMPLETE' },
      deliveries: [makeDelivery(deliveryOneId, 92)],
      invoices: [makeInvoice({ quantity: 100 })],
    });
    const second = run({
      order: { status: 'COMPLETE' },
      deliveries: [makeDelivery(deliveryOneId, 92)],
      invoices: [makeInvoice({ quantity: 100 })],
    });
    expect(second.discrepancies.map((item) => item.fingerprint).sort()).toEqual(
      first.discrepancies.map((item) => item.fingerprint).sort(),
    );
    expect(new Set(first.discrepancies.map((item) => item.fingerprint)).size).toBe(first.discrepancies.length);
  });

  it('case 9: a corrected invoice updates values without changing identity', () => {
    const before = run({
      deliveries: [makeDelivery(deliveryOneId, 92)],
      invoices: [makeInvoice({ quantity: 100 })],
    });
    const after = run({
      deliveries: [makeDelivery(deliveryOneId, 92)],
      invoices: [makeInvoice({ quantity: 96 })],
    });
    const beforeOver = before.discrepancies.find((item) => item.type === 'OVER_INVOICING');
    const afterOver = after.discrepancies.find((item) => item.type === 'OVER_INVOICING');
    expect(afterOver.fingerprint).toBe(beforeOver.fingerprint);
    expect(afterOver.difference).toBe(4);
  });

  it('case 10: fingerprints and records are owner-scoped', () => {
    const result = run({ deliveries: [makeDelivery(deliveryOneId, 92)], order: { status: 'COMPLETE' } });
    expect(result.discrepancies.every((item) => item.ownerId === ownerId)).toBe(true);
    expect(buildFingerprint('a', 'SHORT_DELIVERY', [poId, lineId])).not.toBe(
      buildFingerprint('b', 'SHORT_DELIVERY', [poId, lineId]),
    );
  });

  it('detects an unmatched invoice without discarding it', () => {
    const invoice = { ...makeInvoice(), purchaseOrderId: null };
    const [unmatched] = reconcileUnmatchedInvoices({ invoices: [invoice], ownerId });
    expect(unmatched).toMatchObject({
      type: 'UNMATCHED_INVOICE',
      invoiceId,
      financialImpactMinor: 1000000,
    });
  });

  it('uses transparent severity thresholds based on financial impact', () => {
    expect(severityFromImpact(0)).toBe('LOW');
    expect(severityFromImpact(10000)).toBe('MEDIUM');
    expect(severityFromImpact(100000)).toBe('HIGH');
  });
});
