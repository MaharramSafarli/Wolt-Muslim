import { z } from 'zod';
import { badRequest } from './errors';

export function parse<T extends z.ZodTypeAny>(schema: T, data: unknown): z.infer<T> {
  const r = schema.safeParse(data);
  if (!r.success) {
    const first = r.error.issues[0];
    throw badRequest(`${first.path.join('.') || 'input'}: ${first.message}`);
  }
  return r.data;
}

/** Azerbaijani mobile numbers, normalised to +994XXXXXXXXX. */
export const phoneSchema = z
  .string()
  .transform((s) => s.replace(/[\s\-()]/g, ''))
  .transform((s) => (s.startsWith('+') ? s : s.startsWith('994') ? `+${s}` : s.startsWith('0') ? `+994${s.slice(1)}` : `+994${s}`))
  .refine((s) => /^\+994\d{9}$/.test(s), 'Telefon nömrəsi düzgün deyil');
