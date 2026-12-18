import { z } from 'zod';
import { objectIdSchema } from './auth.validator.js';

const dateSchema = z.coerce.date().refine((value) => !Number.isNaN(value.getTime()), 'Invalid date');

export const deliverySchema = z
  .object({
    deliveryNumber: z.string().trim().min(1).max(80),
    purchaseOrderId: objectIdSchema,
    deliveryDate: dateSchema,
    items: z
      .array(
        z
          .object({
            poLineItemId: objectIdSchema,
            description: z.string().trim().min(1).max(200),
            quantity: z.number().int().positive().max(10000000),
          })
          .strict(),
      )
      .min(1)
      .max(100),
    notes: z.string().trim().max(1000).optional(),
  })
  .strict();
