import { z } from 'zod';
import { objectIdSchema } from './auth.validator.js';

const dateSchema = z.coerce.date().refine((value) => !Number.isNaN(value.getTime()), 'Invalid date');
const itemSchema = z
  .object({
    description: z.string().trim().min(1).max(200),
    sku: z.string().trim().max(80).optional(),
    quantity: z.number().int().positive().max(10000000),
    unitPriceMinor: z.number().int().nonnegative().max(1000000000000),
    taxRate: z.number().min(0).max(100).default(0),
  })
  .strict();

export const purchaseOrderSchema = z
  .object({
    poNumber: z.string().trim().min(1).max(80),
    supplierId: objectIdSchema,
    orderDate: dateSchema,
    expectedDeliveryDate: dateSchema,
    items: z.array(itemSchema).min(1).max(100),
    status: z.enum(['OPEN', 'COMPLETE', 'CANCELLED']).default('OPEN'),
    notes: z.string().trim().max(1000).optional(),
  })
  .strict()
  .refine((data) => data.expectedDeliveryDate.getTime() >= data.orderDate.getTime(), {
    path: ['expectedDeliveryDate'],
    message: 'Expected delivery date cannot be before the order date',
  });

export const purchaseOrderStatusSchema = z
  .object({
    status: z.enum(['COMPLETE', 'CANCELLED']),
  })
  .strict();
