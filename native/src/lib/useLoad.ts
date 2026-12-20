import { useCallback, useEffect, useRef, useState } from 'react';
import { t } from './i18n';
import { useFocusEffect } from 'expo-router';
import { cacheGet, cacheSet } from './cache';
import { lastWriteAt } from './api';

/**
 * Load data from the API, reload when the screen comes back into view, and support pull-to-refresh.
 * 5.0 speed: pass a cache key and the screen shows the last saved answer at once (no spinner), then updates quietly.
 * Coming back to a screen reloads only when the data is older than a few seconds, and never twice at the same time.
 */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[] = [], key?: string) {
  const fullKey = key ? `${key}|${JSON.stringify(deps)}` : '';
  const first = fullKey ? cacheGet<T>(fullKey) : null;
  const [data, setData] = useState<T | null>(first ? first.v : null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!first);
  const [refreshing, setRefreshing] = useState(false);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const keyRef = useRef(fullKey);
  keyRef.current = fullKey;
  const busy = useRef(false);
  const lastAt = useRef(0);
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);

  const load = useCallback(async (mode: 'first' | 'refresh' | 'quiet' = 'quiet') => {
    if (mode === 'quiet' && (busy.current || (Date.now() - lastAt.current < 4000 && lastAt.current > lastWriteAt))) return;
    if (mode === 'refresh') setRefreshing(true);
    busy.current = true;
    const started = Date.now();
    try {
      const d = await fnRef.current();
      lastAt.current = started;
      if (!mounted.current) return;
      setData(d);
      setError(null);
      if (keyRef.current && d != null) cacheSet(keyRef.current, d);
    } catch (e: any) {
      if (mounted.current) setError(e?.message || t('Could not load.'));
    } finally {
      busy.current = false;
      if (mounted.current) { setLoading(false); setRefreshing(false); }
    }
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    const hit = keyRef.current ? cacheGet<T>(keyRef.current) : null;
    if (hit) { setData(hit.v); setLoading(false); } else setLoading(true);
    busy.current = false; lastAt.current = 0;
    load('first');
  }, deps);
  useFocusEffect(useCallback(() => { load('quiet'); }, [load]));

  return { data, setData, error, loading, refreshing, refresh: () => load('refresh'), reload: () => { lastAt.current = 0; return load('quiet'); } };
}
