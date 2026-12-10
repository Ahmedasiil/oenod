// 4.9 nmv1: no-movement safety check (oenod.com 3.8.884). While a covered person is clocked in, the phone tells
// OENOD whether it moved (accelerometer + steps). If it stays still too long, OENOD asks "Are you OK?" and, with no
// answer, alerts the managers. This file holds the motion reports and the shared state; screen: app/safety-check.tsx.
import { Platform } from 'react-native';
import { Accelerometer, Pedometer } from 'expo-sensors';
import { BASE, csrfToken, get, post } from './api';
import { lang, t } from './i18n';
import { safetyStart, safetyStop } from '../../modules/oenod-tap/src';

export type NmvStatus = 'off' | 'notice' | 'break' | 'paused' | 'nosignal' | 'ok' | 'ask' | 'alert' | 'help';
export type NmvMe = {
  on: boolean; covered: boolean; clocked_in: boolean; status: NmvStatus; minutes: number; answer_min: number; pause_max: number;
  notice: { version: number; text: string } | null; notice_ok: boolean; now: number;
  deadline?: number; asked?: number; since?: number; until?: number; last?: number | null;
  history: { at: number; outcome: string; answered: number | null }[];
};

const native = Platform.OS !== 'web';
const URGENT: NmvStatus[] = ['ask', 'alert', 'help'];
let me: NmvMe | null = null;
let skew = 0; // server clock minus phone clock, in seconds
const subs = new Set<(m: NmvMe | null) => void>();
const emit = () => subs.forEach((f) => { try { f(me); } catch { /* a closed screen */ } });
export const nmvNow = () => Math.floor(Date.now() / 1000) + skew;
export const nmvState = () => me;
export function onNmv(f: (m: NmvMe | null) => void) { subs.add(f); return () => { subs.delete(f); }; }
let onAsk: (() => void) | null = null;
/** The layout sets this: opens the "Are you OK?" screen. */
export const setNmvAskOpener = (f: () => void) => { onAsk = f; };
let noticeShown = false;
let onNotice: (() => void) | null = null;
export const setNmvNoticeOpener = (f: () => void) => { onNotice = f; };

function take(m: NmvMe | null) {
  if (!m || typeof m !== 'object' || !('status' in m)) return me;
  const was = me?.status;
  me = m;
  if (typeof m.now === 'number') skew = m.now - Math.floor(Date.now() / 1000);
  emit();
  if (m.status === 'ask' && was !== 'ask') onAsk?.();
  if (m.on && m.covered && !m.notice_ok && m.notice && !noticeShown) { noticeShown = true; onNotice?.(); }
  return m;
}

// ---- sensors ---------------------------------------------------------------------------------------------------
let acc: { remove: () => void } | null = null;
let ped: { remove: () => void } | null = null;
let samples = 0, moved = false, lastMag = -1, steps = 0, stepsSent = 0;
let timer: ReturnType<typeof setTimeout> | null = null;
let sensorsOk = false;

function startSensors() {
  if (acc || !native) return;
  samples = 0; moved = false; lastMag = -1;
  try {
    Accelerometer.setUpdateInterval(500);
    acc = Accelerometer.addListener(({ x, y, z }) => {
      samples++;
      const mag = Math.sqrt(x * x + y * y + z * z); // in g; about 1 when the phone lies still
      if (lastMag >= 0 && Math.abs(mag - lastMag) > 0.12) moved = true;
      lastMag = mag;
    });
  } catch { acc = null; }
  Pedometer.isAvailableAsync().then((ok) => {
    if (!ok || ped) return;
    try { ped = Pedometer.watchStepCount((r) => { steps = r.steps; }); } catch { ped = null; }
  }).catch(() => {});
}
function stopSensors() {
  try { acc?.remove(); } catch { /* gone */ } acc = null;
  try { ped?.remove(); } catch { /* gone */ } ped = null;
  steps = 0; stepsSent = 0;
}

/** Motion access (Android: physical activity; iPhone: Motion & Fitness). Asked only after the notice. */
export async function askMotion(): Promise<boolean> {
  if (!native) return true;
  try {
    const p = await Pedometer.getPermissionsAsync();
    if (p.granted) return (sensorsOk = true);
    const r = await Pedometer.requestPermissionsAsync();
    return (sensorsOk = r.granted);
  } catch { return (sensorsOk = true); } // the accelerometer needs no permission
}

async function report() {
  const n = Math.max(0, steps - stepsSent); stepsSent = steps;
  const body = { moved, steps: n, samples, sensor: 'app' };
  samples = 0; moved = false;
  try { take(await post<NmvMe>('/api/nmv/motion', body)); } catch { /* the server shows "No phone signal" */ }
}

const watching = (m: NmvMe | null) => !!(m && m.on && m.covered && m.clocked_in && m.notice_ok && !['off', 'notice', 'break'].includes(m.status));

// Android (4.9, Ahmed 12-10): a "Safety check on" notice keeps the reports going while OENOD is closed. The
// service reports by itself, so the app's own timer stays off while it runs.
let service = false;
function serviceOn(on: boolean) {
  if (Platform.OS !== 'android') return false;
  if (on) service = safetyStart(t('Safety check on'), t('OENOD checks that your phone moves while you are clocked in. It stops when you clock out.'), BASE, csrfToken(), lang());
  if (!on && service) { safetyStop(); service = false; }
  return service;
}

function loop() {
  if (timer) clearTimeout(timer);
  timer = null;
  if (!watching(me)) { stopSensors(); serviceOn(false); return; }
  const every = me && URGENT.includes(me.status) ? 15 : 60;
  if (serviceOn(true)) {
    // The service reports; while OENOD is on screen, the app only checks the status (opens "Are you OK?").
    stopSensors();
    timer = setTimeout(async () => { timer = null; try { take(await get<NmvMe>('/api/nmv/me')); } catch { /* offline */ } loop(); }, every * 1000);
    return;
  }
  startSensors();
  timer = setTimeout(async () => { timer = null; await report(); loop(); }, every * 1000);
}

/** Call on app start, after clock actions and when the app comes back to the front. */
export async function syncSafety(): Promise<NmvMe | null> {
  let m: NmvMe;
  try { m = await get<NmvMe>('/api/nmv/me'); } catch { return me; }
  take(m);
  if (watching(m)) {
    if (!sensorsOk) await askMotion();
    startSensors();
    await new Promise((r) => setTimeout(r, 5000)); // a few seconds of readings first
    await report(); // one fresh report straight away
  }
  loop();
  return me;
}

export function stopSafety() { if (timer) clearTimeout(timer); timer = null; stopSensors(); serviceOn(false); me = null; noticeShown = false; emit(); }

async function act(path: string, body?: unknown) { const r = take(await post<NmvMe>(path, body ?? {})); loop(); return r; }
export const nmvOk = () => act('/api/nmv/ok');
export const nmvHelp = () => act('/api/nmv/help');
export const nmvPause = (min: number) => act('/api/nmv/pause', { min });
export async function nmvAcceptNotice(version: number) {
  const r = await act('/api/nmv/notice', { version });
  await askMotion();
  await syncSafety();
  return r;
}

/** Where a tapped push should go: the person's own check, or the managers' alert page on the website. */
export function nmvLinkFor(n: { title?: string | null; data?: any } | null | undefined): { app?: string; web?: string } | null {
  const d = n?.data || {};
  const link = String(d.link || d.url || '');
  if (d.kind === 'nmv1.ask' || /safety-check\?ask=1/.test(link)) return { app: '/safety-check' };
  if (String(d.kind || '').startsWith('nmv1') || d.type === 'still' || /safety-check/.test(link)) return { web: '/safety-check' };
  return null;
}
