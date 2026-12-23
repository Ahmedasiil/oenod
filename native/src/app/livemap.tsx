// 5.1 Live map, built into the app (managers): who is on the clock right now, where they are compared with your
// workplaces, who is on break or off site, and company vehicles. Same data as the website's street map (GET /api/lm4/street).
// Tapping a person opens their spot in the phone's map app; the drawn floor plan stays on the website.
import React, { useEffect, useState } from 'react';
import { Linking, Platform, Text, View } from 'react-native';
import { router } from 'expo-router';
import { get } from '../lib/api';
import { useLoad } from '../lib/useLoad';
import { t } from '../lib/i18n';
import { V } from '../ui/M6';
import { Btn, Card, Chips, Hero, Item, None, Search, State, Tag, ToolPage } from '../ui/T1';

type Place = { id: number; name: string; address: string; lat: number; lng: number; fence_m: number };
type Person = { id: number; name: string; title: string; color: string; phone: string | null; state: 'working' | 'break' | 'offsite'; since: number | null; lat: number | null; lng: number | null; at: number | null; acc: number | null };
type Car = { id: number; name: string; plate: string | null; driver: string | null; lat: number | null; lng: number | null; kmh: number | null; at: number | null; fuel: number | null; address: string | null };
type S = { now: number; places: Place[]; people: Person[]; cars: Car[]; cars_on: boolean };
type F = 'all' | 'working' | 'break' | 'offsite';

const km = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => {
  const r = (x: number) => (x * Math.PI) / 180;
  const d = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(d));
};
const ago = (ts: number | null, now: number) => {
  if (!ts) return '';
  const m = Math.max(0, Math.round((now - ts) / 60));
  return m < 1 ? t('just now') : m < 60 ? t('{n} min ago', { n: m }) : t('{n} h ago', { n: Math.round(m / 60) });
};
const hhmm = (ts: number | null) => (ts ? new Date(ts * 1000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '');
const openMap = (lat: number, lng: number, label: string) => {
  const q = encodeURIComponent(label);
  Linking.openURL(Platform.OS === 'ios' ? `maps://?q=${q}&ll=${lat},${lng}` : `geo:${lat},${lng}?q=${lat},${lng}(${q})`).catch(() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`));
};

export default function LiveMap() {
  const [f, setF] = useState<F>('all');
  const [find, setFind] = useState('');
  const q = useLoad(() => get<S>('/api/lm4/street'), [], 'livemap');
  const x = q.data;
  useEffect(() => { const i = setInterval(() => q.refresh(), 30000); return () => clearInterval(i); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const people = x?.people || [];
  const n = (s: F) => people.filter((p) => s === 'all' || p.state === s).length;
  const near = (p: Person) => {
    if (!x || p.lat == null || p.lng == null || !x.places.length) return null;
    let best: { place: Place; d: number } | null = null;
    for (const pl of x.places) { const d = km({ lat: p.lat, lng: p.lng }, pl); if (!best || d < best.d) best = { place: pl, d }; }
    return best;
  };
  const shown = people.filter((p) => (f === 'all' || p.state === f) && (!find.trim() || p.name.toLowerCase().includes(find.trim().toLowerCase())));
  // Group by workplace: inside the fence (with a little room for GPS) counts as "at" that place.
  const groups = new Map<string, Person[]>();
  for (const p of shown) {
    const b = near(p);
    const key = b && b.d * 1000 <= b.place.fence_m + Math.max(50, p.acc || 0) ? b.place.name : p.lat == null ? t('No location yet') : t('Away from your places');
    groups.set(key, [...(groups.get(key) || []), p]);
  }

  return (
    <ToolPage title={t('Live map')} sub={t('Who is where')} refreshing={q.refreshing} onRefresh={q.refresh}>
      {x ? <Hero id="lmh" label={t('On the clock now')} value={String(people.length)} note={n('offsite') ? t('{n} off site', { n: n('offsite') }) : t('Everyone is where they should be')} noteGood={!n('offsite')}
        stats={[[t('Working'), String(n('working'))], [t('On break'), String(n('break'))], [t('Vehicles'), x.cars_on ? String(x.cars.length) : '—']]} /> : null}
      <State loading={q.loading && !x} error={!x ? q.error : null} onRetry={q.reload} />
      {x ? (
        <>
          <Chips<F> value={f} onChange={setF} items={[['all', t('All'), n('all')], ['working', t('Working'), n('working')], ['break', t('On break'), n('break')], ['offsite', t('Off site'), n('offsite')]]} />
          {people.length > 6 ? <Search value={find} onChange={setFind} placeholder={t('Find a person')} /> : null}
          {shown.length ? [...groups.entries()].map(([g, ps]) => (
            <Card key={g} title={`${g} · ${ps.length}`}>
              {ps.map((p) => {
                const b = near(p);
                const away = b && g === t('Away from your places') ? (b.d < 1 ? t('{m} m from {p}', { m: Math.round(b.d * 1000), p: b.place.name }) : t('{k} km from {p}', { k: b.d.toFixed(1), p: b.place.name })) : '';
                return (
                  <Item key={p.id} title={p.name} sub={[p.title, t('In since {a}', { a: hhmm(p.since) }), away, p.at ? t('Seen {a}', { a: ago(p.at, x.now) }) : ''].filter(Boolean).join(' · ')}
                    left={<View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: p.color }} />}
                    tag={<Tag text={p.state === 'break' ? t('On break') : p.state === 'offsite' ? t('Off site') : t('Working')} tone={p.state === 'offsite' ? 'warn' : p.state === 'break' ? 'info' : 'good'} />}
                    onPress={p.lat != null && p.lng != null ? () => openMap(p.lat!, p.lng!, p.name) : undefined} />
                );
              })}
            </Card>
          )) : <Card><None icon="users" title={people.length ? t('Nobody matches') : t('Nobody is on the clock right now')} /></Card>}
          {x.cars_on && x.cars.length ? (
            <Card title={t('Vehicles')} right={t('Open')} onRight={() => router.navigate('/cars' as any)}>
              {x.cars.map((c) => (
                <Item key={c.id} title={c.name} sub={[c.driver, c.address, c.at ? t('Seen {a}', { a: ago(c.at, x.now) }) : ''].filter(Boolean).join(' · ')}
                  tag={c.kmh ? <Tag text={`${c.kmh} km/h`} tone="info" /> : <Tag text={t('Parked')} />} onPress={c.lat != null && c.lng != null ? () => openMap(c.lat!, c.lng!, c.name) : undefined} />
              ))}
            </Card>
          ) : null}
          <Text style={{ color: V.mute, fontSize: 12, textAlign: 'center' }}>{t('Tap a person to see their spot in Maps. Locations are only shared while people are on the clock.')}</Text>
          <Btn text={t('Floor plan and replay')} icon="pin" kind="dark" onPress={() => router.push({ pathname: '/web', params: { path: '/live-map', title: t('Live map') } })} />
        </>
      ) : null}
    </ToolPage>
  );
}
