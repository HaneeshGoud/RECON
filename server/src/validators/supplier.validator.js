import { z } from 'zod';

const optionalText = z.union([z.string().trim().max(500), z.literal('')]).optional();

export const supplierSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    contactPerson: optionalText,
    email: z.union([z.string().trim().toLowerCase().email().max(255), z.literal('')]).optional(),
    phone: z
      .union([z.string().trim().regex(/^\+?[0-9][0-9\s-]{5,19}$/, 'Invalid phone number'), z.literal('')])
      .optional(),
    address: optionalText,
    notes: z.union([z.string().trim().max(1000), z.literal('')]).optional(),
  })
  .strict();
