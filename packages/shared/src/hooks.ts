import { doc, onSnapshot, type DocumentReference, type Query } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { db } from './firebase';
import type { WithId } from './types';

/** Live single document. Pass null to skip. */
export function useDoc<T>(path: string | null) {
  const [data, setData] = useState<WithId<T> | null>(null);
  const [loading, setLoading] = useState(!!path);
  const [error, setError] = useState<Error | null>(null);
  useEffect(() => {
    if (!path) {
      setData(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    return onSnapshot(
      doc(db, path) as DocumentReference,
      (s) => {
        setData(s.exists() ? ({ id: s.id, ...(s.data() as T) }) : null);
        setLoading(false);
      },
      (e) => {
        setError(e);
        setLoading(false);
      },
    );
  }, [path]);
  return { data, loading, error };
}

/** Live query. `key` must change whenever the query changes (queries aren't comparable). Pass null to skip. */
export function useQueryDocs<T>(q: Query | null, key: string) {
  const [data, setData] = useState<WithId<T>[]>([]);
  const [loading, setLoading] = useState(!!q);
  const [error, setError] = useState<Error | null>(null);
  useEffect(() => {
    if (!q) {
      setData([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    return onSnapshot(
      q,
      (s) => {
        setData(s.docs.map((d) => ({ id: d.id, ...(d.data() as T) })));
        setLoading(false);
        setError(null);
      },
      (e) => {
        console.warn('query failed', key, e.message);
        setError(e);
        setLoading(false);
      },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return { data, loading, error };
}

/** Re-render every `ms` (keeps "x min" countdowns fresh). */
export function useTicker(ms = 30_000) {
  const [, set] = useState(0);
  useEffect(() => {
    const t = setInterval(() => set((n) => n + 1), ms);
    return () => clearInterval(t);
  }, [ms]);
}
