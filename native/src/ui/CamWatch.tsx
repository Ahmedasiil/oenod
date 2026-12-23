// 5.1 Smart Watch info under each camera (same numbers as the website's strip): people in view, staff at the counter,
// waiting, on the phone, and how old the check is. Numbers come from Smart Watch's pictures, not live video. No names or faces.
import React, { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { get } from '../lib/api';
import { t } from '../lib/i18n';

export type WatchCam = { watching: boolean; picked: boolean; checked_s: number | null; people: number | null; counter: { staff: number; waiting: number; phone: number; idle?: number } | null };
type Now = { on: boolean; cams: Record<string, WatchCam> };

/** Polls every 5 s while the screen is open, one request at a time. Hidden if the server says no (not a manager, feature off). */
export function useWatchNow() {
  const [data, setData] = useState<{ d: Now; at: number } | null>(null);
  const [, setTick] = useState(0);
  const busy = useRef(false);
  useFocusEffect(React.useCallback(() => {
    let stop = false;
    const load = async () => {
      if (busy.current) return; busy.current = true;
      try { const d = await get<Now>('/api/cams/watch/now'); if (!stop) setData({ d, at: Date.now() }); } catch { if (!stop) setData(null); } finally { busy.current = false; }
    };
    load();
    const i = setInterval(load, 5000);
    const j = setInterval(() => setTick((x) => x + 1), 1000); // keeps "checked 12 s ago" counting
    return () => { stop = true; clearInterval(i); clearInterval(j); };
  }, []));
  return data;
}

const ago = (s: number | null) => (s == null ? '' : s < 60 ? `${s} s` : `${Math.floor(s / 60)} min`);
const ageOf = (c: WatchCam, at: number) => (c.checked_s == null ? null : c.checked_s + Math.round((Date.now() - at) / 1000));

const pill = (bg: string) => ({ backgroundColor: bg, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4 });
const pillT = { color: '#FFFFFF', fontSize: 11, fontWeight: '700' as const };

/** Small chips for a camera row in the list. */
export function WatchChips({ c, at }: { c?: WatchCam; at: number }) {
  if (!c || !c.picked) return <View style={pill('rgba(60,64,72,0.75)')}><Text style={pillT}>{t('Smart Watch off')}</Text></View>;
  if (!c.watching) return <View style={pill('rgba(60,64,72,0.75)')}><Text style={pillT}>{t('Not watching')}</Text></View>;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, justifyContent: 'flex-end' }}>
      {c.people != null ? <View style={pill('#000C58')}><Text style={pillT}>👥 {c.people}</Text></View> : null}
      {c.counter?.phone ? <View style={pill('#C0392B')}><Text style={pillT}>📱 {c.counter.phone}</Text></View> : null}
    </View>
  );
}

/** Full strip under the camera picture. */
export function WatchBar({ c, at }: { c?: WatchCam; at: number }) {
  const box = { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: 8, alignItems: 'center' as const, padding: 10, borderRadius: 14, backgroundColor: '#0B1A7A' };
  if (!c || !c.picked) return <View style={box}><Text style={{ color: '#DDE3FF', fontSize: 13.5 }}>{t('Smart Watch is off for this camera. Turn it on in Smart Watch to see people and counter info here.')}</Text></View>;
  const a = ageOf(c, at);
  if (!c.watching) return <View style={box}><Text style={{ color: '#DDE3FF', fontSize: 13.5 }}>⚠️ {t('Not watching right now')}{a != null ? ` · ${t('last check')} ${ago(a)} ${t('ago')}` : ''}</Text></View>;
  const It = ({ n, label, red }: { n: number; label: string; red?: boolean }) => (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, backgroundColor: red ? 'rgba(192,57,43,0.85)' : 'rgba(255,255,255,0.12)', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 }}>
      <Text style={{ color: '#FFFFFF', fontSize: 18, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{n}</Text>
      <Text style={{ color: '#FFFFFF', fontSize: 13 }}>{label}</Text>
    </View>
  );
  return (
    <View style={box}>
      {c.people != null ? <It n={c.people} label={t(c.people === 1 ? 'person in view' : 'people in view')} /> : null}
      {c.counter ? (
        <>
          <It n={c.counter.staff} label={t('staff at the counter')} />
          <It n={c.counter.waiting} label={t('waiting')} />
          <It n={c.counter.phone} label={t('on the phone')} red={!!c.counter.phone} />
        </>
      ) : null}
      <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 12, flexBasis: '100%' }}>{t('Smart Watch checked')} {ago(a)} {t('ago')} · {t('from pictures, not live')}</Text>
    </View>
  );
}
