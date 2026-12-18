import { describe, expect, it } from 'vitest';
import { purchaseOrderSchema } from '../validators/purchaseOrder.validator.js';
import { supplierSchema } from '../validators/supplier.validator.js';
import { invoiceSchema } from '../validators/invoice.validator.js';

const orderId = '507f1f77bcf86cd799439011';
const supplierId = '507f1f77bcf86cd799439012';

const validOrder = {
  poNumber: 'PO-1',
  supplierId,
  orderDate: '2026-01-01',
  expectedDeliveryDate: '2026-01-10',
  items: [{ description: 'Widget', quantity: 100, unitPriceMinor: 10000 }],
};

describe('request validation', () => {
  it('rejects zero quantity and negative prices in purchase orders', () => {
    const result = purchaseOrderSchema.safeParse({
      ...validOrder,
      items: [{ description: 'Widget', quantity: 0, unitPriceMinor: -1 }],
    });
    expect(result.success).toBe(false);
  });

  it('rejects an expected delivery date before the order date', () => {
    const result = purchaseOrderSchema.safeParse({ ...validOrder, expectedDeliveryDate: '2025-12-31' });
    expect(result.success).toBe(false);
  });

  it('rejects invalid supplier email and phone', () => {
    expect(supplierSchema.safeParse({ name: 'Acme', email: 'bad-email' }).success).toBe(false);
    expect(supplierSchema.safeParse({ name: 'Acme', phone: 'abc' }).success).toBe(false);
  });

  it('requires a submitted invoice total for independent total validation', () => {
    const invoice = {
      invoiceNumber: 'INV-1',
      supplierId,
      purchaseOrderId: orderId,
      invoiceDate: '2026-01-11',
      items: [{ poLineItemId: orderId, description: 'Widget', quantity: 100, unitPriceMinor: 12000 }],
    };
    expect(invoiceSchema.safeParse(invoice).success).toBe(false);
    expect(invoiceSchema.safeParse({ ...invoice, submittedTotalMinor: 1200000 }).success).toBe(true);
  });

  it('rejects unknown fields so client-supplied ownerId cannot be trusted', () => {
    expect(supplierSchema.safeParse({ name: 'Acme', ownerId: orderId }).success).toBe(false);
  });
});
