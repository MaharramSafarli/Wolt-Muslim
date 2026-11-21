import { z } from 'zod';

/** Azerbaijani mobile numbers, normalised to +994XXXXXXXXX. */
export const normalizePhone = (s: string) => {
  const t = s.replace(/[\s\-()]/g, '');
  return t.startsWith('+') ? t : t.startsWith('994') ? `+${t}` : t.startsWith('0') ? `+994${t.slice(1)}` : `+994${t}`;
};
export const phoneSchema = z.string().transform(normalizePhone).refine((s) => /^\+994\d{9}$/.test(s), 'Telefon nömrəsi düzgün deyil');

/** Users log in with phone + password; Firebase Auth stores it as an email/password account. */
export const phoneToEmail = (phone: string) => `${normalizePhone(phone).slice(1)}@phone.halalgo.app`;
