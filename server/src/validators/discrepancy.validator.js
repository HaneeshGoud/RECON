import { z } from 'zod';

export const statusSchema = z
  .object({ status: z.enum(['OPEN', 'INVESTIGATING', 'RESOLVED']) })
  .strict();

export const noteSchema = z
  .object({ text: z.string().trim().min(1).max(2000) })
  .strict();
