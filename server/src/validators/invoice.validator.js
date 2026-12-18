import { z } from 'zod';
import { objectIdSchema } from './auth.validator.js';

const dateSchema = z.coerce.date().refine((value) => !Number.isNaN(value.getTime()), 'Invalid date');

export const invoiceSchema = z
  .object({
    invoiceNumber: z.string().trim().min(1).max(80),
    supplierId: objectIdSchema,
    purchaseOrderId: objectIdSchema.nullable().optional(),
    invoiceDate: dateSchema,
    dueDate: dateSchema.nullable().optional(),
    items: z
      .array(
        z
          .object({
            poLineItemId: objectIdSchema.nullable().optional(),
            description: z.string().trim().min(1).max(200),
            quantity: z.number().int().positive().max(10000000),
            unitPriceMinor: z.number().int().nonnegative().max(1000000000000),
            taxRate: z.number().min(0).max(100).default(0),
          })
          .strict(),
      )
      .min(1)
      .max(100),
    submittedTotalMinor: z.number().int().nonnegative().max(1000000000000),
    notes: z.string().trim().max(1000).optional(),
  })
  .strict();
