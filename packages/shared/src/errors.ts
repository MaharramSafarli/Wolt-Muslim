/** Readable Azerbaijani message for any error (database, network, auth …). */
export function errorMessage(e: unknown): string {
  const err = e as { code?: string; message?: string; name?: string } | null;
  if (!err) return 'Xəta baş verdi';
  if (err.name === 'OpError') return err.message ?? 'Xəta baş verdi';
  const msg = err.message ?? '';
  if (/network request failed|failed to fetch|fetch failed|networkerror|timeout/i.test(msg) || err.name === 'AuthRetryableFetchError') {
    return 'İnternet bağlantısı yoxdur. Yenidən cəhd edin.';
  }
  switch (err.code) {
    case 'P0001': // raised by the database functions — already in Azerbaijani
      return msg;
    case '42501': // row level security / missing privilege
      return 'Bu əməliyyata icazə yoxdur (vəziyyət dəyişmiş ola bilər). Yeniləyib yenidən cəhd edin.';
    case '23505':
      return 'Bu artıq mövcuddur';
    case '23503':
      return 'Əlaqəli məlumat mövcuddur (əvvəlcə onu silin)';
    case '23514':
    case '22P02':
    case '22003':
      return 'Daxil edilən məlumat düzgün deyil';
    case 'PGRST301':
    case 'PGRST303':
      return 'Sessiyanın vaxtı bitib. Yenidən daxil olun.';
  }
  return msg || 'Xəta baş verdi';
}

export class OpError extends Error {
  name = 'OpError';
}

/** Throws a readable error if a Supabase call failed, otherwise returns its data. */
export function unwrap<T>(r: { data: T; error: unknown }): T {
  if (r.error) throw new OpError(errorMessage(r.error));
  return r.data;
}
