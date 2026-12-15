// 5.0 speed: keeps the last answer of the main screens on the phone (app-private storage), so Home, Team, Schedule
// and the other tabs show at once when the app opens, then update quietly from oenod.com.
// One small JSON file, read once at start, written a moment after a change. Cleared on sign out.
import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';

type Entry = { at: number; v: unknown };
type Store = { owner: string; items: Record<string, Entry> };

const MAX_BYTES = 1_500_000; // keep the file small so reading it at start stays instant
let store: Store = { owner: '', items: {} };
let loaded = false;
let timer: ReturnType<typeof setTimeout> | null = null;

const file = () => new File(Paths.document, 'oenod-cache-v1.json');

function load() {
  if (loaded) return;
  loaded = true;
  if (Platform.OS === 'web') return;
  try {
    const f = file();
    if (f.exists) {
      const s = JSON.parse(f.textSync());
      if (s && typeof s === 'object' && s.items) store = s;
    }
  } catch { store = { owner: '', items: {} }; }
}

function save() {
  if (Platform.OS === 'web') return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    try {
      let txt = JSON.stringify(store);
      if (txt.length > MAX_BYTES) {
        // Too big: keep the newest half.
        const keep = Object.entries(store.items).sort((a, b) => b[1].at - a[1].at).slice(0, Math.ceil(Object.keys(store.items).length / 2));
        store.items = Object.fromEntries(keep);
        txt = JSON.stringify(store);
      }
      const f = file();
      if (!f.exists) f.create();
      f.write(txt);
    } catch { /* a cache that can't be written just means a normal load next time */ }
  }, 800);
}

/** Who the cache belongs to (user + company). A different person or company starts with an empty cache. */
export function cacheOwner(owner: string) {
  load();
  if (store.owner !== owner) { store = { owner, items: {} }; save(); }
}

export function cacheGet<T>(key: string): { v: T; at: number } | null {
  load();
  if (!store.owner) return null;
  const e = store.items[key];
  return e ? { v: e.v as T, at: e.at } : null;
}

export function cacheSet(key: string, v: unknown) {
  load();
  if (!store.owner) return;
  store.items[key] = { at: Date.now(), v };
  save();
}

export function cacheClear() {
  store = { owner: '', items: {} };
  loaded = true;
  if (timer) { clearTimeout(timer); timer = null; }
  if (Platform.OS === 'web') return;
  try { const f = file(); if (f.exists) f.delete(); } catch { /* ignore */ }
}

// The signed-in session itself (name, company, role), so the app can open straight to Home.
const SESSION_KEY = '__session';
export const cachedSession = <T,>() => cacheGet<T>(SESSION_KEY)?.v ?? null;
export const keepCachedSession = (s: unknown) => cacheSet(SESSION_KEY, s);
