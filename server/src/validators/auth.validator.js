import { z } from 'zod';

export const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid identifier');
const dateSchema = z.coerce.date().refine((value) => !Number.isNaN(value.getTime()), 'Invalid date');

export const registerSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().toLowerCase().email().max(255),
    password: z.string().min(8).max(128).regex(/[A-Za-z]/, 'Must contain a letter').regex(/\d/, 'Must contain a number'),
  })
  .strict();

export const loginSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().max(255),
    password: z.string().min(1),
  })
  .strict();
