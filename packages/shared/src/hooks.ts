import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { DEFAULT_TARIFF, type DeliveryTariff } from './geo';
import { fromRow } from './rows';
import { supabase } from './supabase';
import type { WithId } from './types';

type Value = string | number | boolean | null;

/** A simple, serialisable query: the hook loads it and re-loads it whenever the table changes. */
export interface RowsQuery {
  table: string;
  select?: string;
  eq?: Record<string, Value>;
  in?: Record<string, readonly string[]>;
  order?: { column: string; ascending?: boolean };
  limit?: number;
  /** also re-load every N ms (for lists where rows can disappear, e.g. the courier pool) */
  refreshMs?: number;
}

let channelSeq = 0;

/**
 * Live rows: initial select + Supabase Realtime (Postgres changes, filtered by Row Level Security).
 * On any change in the table the query is simply loaded again. Pass null to skip.
 */
export function useRows<T>(q: RowsQuery | null) {
  const key = q ? JSON.stringify(q) : null;
  const [data, setData] = useState<WithId<T>[]>([]);
  const [loading, setLoading] = useState(!!q);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!q) {
      setData([]);
      setLoading(false);
      return;
    }
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setLoading(true);

    const load = async () => {
      let b = supabase.from(q.table).select(q.select ?? '*');
      for (const [c, v] of Object.entries(q.eq ?? {})) b = v === null ? b.is(c, null) : b.eq(c, v);
      for (const [c, v] of Object.entries(q.in ?? {})) b = b.in(c, v as string[]);
      if (q.order) b = b.order(q.order.column, { ascending: q.order.ascending ?? true });
      if (q.limit) b = b.limit(q.limit);
      const { data: rows, error: err } = await b;
      if (!alive) return;
      if (err) {
        console.warn('query failed', q.table, err.message);
        setError(new Error(err.message));
      } else {
        setData(((rows ?? []) as unknown as Record<string, unknown>[]).map((r) => fromRow<T>(r)));
        setError(null);
      }
      setLoading(false);
    };
    const reload = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void load(), 200);
    };

    void load();
    // Realtime accepts one filter; use the first non-null equality if there is one.
    const first = Object.entries(q.eq ?? {}).find(([, v]) => v !== null);
    const channel = supabase
      .channel(`rows-${q.table}-${++channelSeq}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: q.table, ...(first ? { filter: `${first[0]}=eq.${first[1]}` } : {}) }, reload)
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') reload(); // catch changes made between the first load and subscribing
      });
    const interval = q.refreshMs ? setInterval(() => void load(), q.refreshMs) : undefined;
    const appState = AppState.addEventListener('change', (s) => s === 'active' && reload());

    return () => {
      alive = false;
      clearTimeout(timer);
      if (interval) clearInterval(interval);
      appState.remove();
      void supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return { data, loading, error };
}

/** Live single row by id. Pass null to skip. */
export function useRow<T>(table: string, id: string | null | undefined) {
  const r = useRows<T>(id ? { table, eq: { id }, limit: 1 } : null);
  return { data: r.data[0] ?? null, loading: r.loading, error: r.error };
}

/** Re-render every `ms` (keeps "x min" countdowns fresh). */
export function useTicker(ms = 30_000) {
  const [, set] = useState(0);
  useEffect(() => {
    const t = setInterval(() => set((n) => n + 1), ms);
    return () => clearInterval(t);
  }, [ms]);
}

/** The admin's delivery prices (live). */
export function useTariff(): DeliveryTariff {
  const { data } = useRows<DeliveryTariff>({ table: 'delivery_settings', limit: 1 });
  return data[0] ?? DEFAULT_TARIFF;
}
