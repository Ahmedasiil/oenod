// vgt10 car cockpit (same as the website's): navy hero with the car, one dock of OENOD controls, a dashed dock of
// maker-app keys (they open the maker's app), and a Car report card with a score ring, gauges, tyres and Share.
import React from 'react';
import { Pressable, Share, Text, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { t } from '../lib/i18n';
import { V } from './M6';

const P: Record<string, string[]> = {
  lock: ['M5 11h14v10H5z', 'M8 11V8a4 4 0 0 1 8 0v3'], unlock: ['M5 11h14v10H5z', 'M8 11V8a4 4 0 0 1 7.5-2'],
  charge_start: ['M13 2L4 14h7l-1 8 9-12h-7z'], charge_stop: ['M6 6h12v12H6z'],
  port_open: ['M9 3v5M15 3v5', 'M6 8h12v4a6 6 0 0 1-12 0z', 'M12 18v3'], port_close: ['M6 8h12v4a6 6 0 0 1-12 0z', 'M12 18v3', 'M3 3l18 18'],
  nav: ['M3 11l18-8-8 18-2-8z'], start: ['M12 3v7', 'M6.4 6.4a8 8 0 1 0 11.2 0'], stop: ['M6.4 6.4a8 8 0 1 0 11.2 0', 'M12 3v7', 'M3 3l18 18'],
  horn: ['M4 10v4h3l6 4V6L7 10z', 'M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12'], flash: ['M14 6a6 6 0 0 1 0 12h-1V6z', 'M3 8h7M3 11h7M3 14h7M3 17h7'],
  dark: ['M14 6a6 6 0 0 1 0 12h-1V6z', 'M3 8h7M3 11h7M3 14h7', 'M3 3l18 18'], climate: ['M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9', 'M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5'],
  trailer: ['M3 7h13v9H3z', 'M16 13h5', 'M17 3h4v4h-4z', 'M10 18a2 2 0 1 0-4 0 2 2 0 0 0 4 0'], tlight: ['M3 9h13v8H3z', 'M18 5h3M18 8h3M18 11h3', 'M16 13h3'],
  share: ['M12 3v12M7 8l5-5 5 5', 'M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6'],
  pulse: ['M3 12h4l2-5 4 10 2-5h6'], fuel: ['M4 20V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v15M3 20h12M6 8h6', 'M14 9h2a2 2 0 0 1 2 2v5a1.5 1.5 0 0 0 3 0V8l-3-3'],
  wrench: ['M14.7 6.3a4 4 0 0 0 5 5L12 19a2.1 2.1 0 0 1-3-3l7.7-7.7z', 'M14.7 6.3 17 4'], pin: ['M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z', 'M14.5 10a2.5 2.5 0 1 0-5 0 2.5 2.5 0 0 0 5 0'],
  search: ['M17.5 11a6.5 6.5 0 1 0-13 0 6.5 6.5 0 0 0 13 0', 'm20 20-4.2-4.2'], arrow: ['M5 12h14M13 6l6 6-6 6'],
};
const Ic = ({ k, color, size = 22 }: { k: string; color: string; size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">{(P[k] || []).map((d) => <Path key={d} d={d} stroke={color} strokeWidth={1.9} fill="none" strokeLinecap="round" strokeLinejoin="round" />)}</Svg>
);

const Badge = ({ text, tone = 'ok' }: { text: string; tone?: 'ok' | 'warn' | 'off' }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 26, paddingHorizontal: 10, borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.14)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)' }}>
    <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: tone === 'ok' ? '#7CF0A8' : tone === 'warn' ? '#FFC857' : '#B8BED6' }} />
    <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>{text}</Text>
  </View>
);

export type Key = { k: string; label: string; on?: boolean; go?: boolean; onPress: () => void; disabled?: boolean };
// Round glass buttons, four to a row.
const Dock = ({ keys, maker }: { keys: Key[]; maker?: boolean }) => (
  <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 14, paddingVertical: 12, paddingHorizontal: 4, borderRadius: 20, backgroundColor: maker ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.05)',
    borderWidth: 1, borderStyle: maker ? 'dashed' : 'solid', borderColor: 'rgba(255,255,255,0.14)' }}>
    {keys.map((x) => (
      <Pressable key={x.k + x.label} onPress={x.onPress} disabled={x.disabled} accessibilityRole="button" accessibilityLabel={x.label} accessibilityState={{ selected: !!x.on, disabled: !!x.disabled }}
        style={{ width: '25%', alignItems: 'center', gap: 7, opacity: x.disabled ? 0.45 : 1 }}>
        {({ pressed }) => (
          <>
            <View style={{ width: x.go ? 62 : 54, height: x.go ? 62 : 54, marginTop: x.go ? -4 : 0, borderRadius: 31, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.92 : 1 }],
              backgroundColor: x.on ? '#fff' : x.go ? '#3D5BFF' : pressed ? 'rgba(255,255,255,0.24)' : 'rgba(255,255,255,0.13)', borderWidth: 1, borderColor: x.on ? '#fff' : x.go ? 'rgba(255,255,255,0.5)' : 'rgba(255,255,255,0.26)',
              shadowColor: x.go ? '#3D5BFF' : '#000', shadowOpacity: 0.5, shadowRadius: 10, shadowOffset: { width: 0, height: 6 }, elevation: 4 }}>
              <Ic k={x.k} color={x.on ? '#000C58' : '#fff'} />
            </View>
            <Text numberOfLines={2} style={{ color: '#fff', fontSize: 11.5, fontWeight: '600', textAlign: 'center', paddingHorizontal: 2 }}>{x.label}</Text>
          </>
        )}
      </Pressable>
    ))}
  </View>
);
const Lb = ({ text }: { text: string }) => <Text style={{ color: 'rgba(255,255,255,0.72)', fontSize: 10.5, fontWeight: '700', letterSpacing: 0.9, marginTop: 14, marginBottom: 8, marginHorizontal: 2 }}>{text.toUpperCase()}</Text>;
const glass = { borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' } as const;

export type Quick = { k: string; label: string; value: string; warn?: boolean; onPress: () => void };
export function CarHero({ name, badges, checked, chip, km, address, quick, oil, ev, onShop, stats, map, keys, makerKeys, makerLabel }: {
  name: string; badges: { text: string; tone?: 'ok' | 'warn' | 'off' }[]; checked?: string; chip: { text: string; warn?: boolean }; km: string; address: string | null;
  quick: Quick[]; oil: number | null; ev: boolean; onShop: () => void; stats: { value: string; label: string; tag?: { text: string; warn?: boolean } }[];
  map: { address: string; updated: string; onOpen: () => void; onWhere?: () => void } | null; keys: Key[]; makerKeys: Key[]; makerLabel: string }) {
  return (
    <View style={{ borderRadius: 22, padding: 16, paddingBottom: 16, backgroundColor: '#070C26', overflow: 'hidden' }}>
      <View style={{ position: 'absolute', width: 320, height: 220, right: -60, top: -120, borderRadius: 160, backgroundColor: 'rgba(24,48,122,0.55)' }} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        {badges.map((b) => <Badge key={b.text} {...b} />)}
        {checked ? <Text style={{ marginLeft: 'auto', color: 'rgba(255,255,255,0.7)', fontSize: 11.5 }}>{checked}</Text> : null}
      </View>
      <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', marginTop: 12 }}>{name}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 3, paddingHorizontal: 9, borderRadius: 99, backgroundColor: chip.warn ? 'rgba(255,200,87,0.16)' : 'rgba(74,222,128,0.14)' }}>
          <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: chip.warn ? '#FFC857' : '#4ADE80' }} />
          <Text style={{ color: chip.warn ? '#FFC857' : '#4ADE80', fontSize: 11, fontWeight: '700' }}>{chip.text}</Text>
        </View>
        {km ? <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 12.5 }}>{km}</Text> : null}
        {address ? <Text numberOfLines={1} style={{ color: 'rgba(255,255,255,0.75)', fontSize: 12.5, flexShrink: 1 }}>{address}</Text> : null}
      </View>

      <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
        {quick.map((q) => (
          <Pressable key={q.label} onPress={q.onPress} accessibilityRole="button" accessibilityLabel={`${q.label}, ${q.value}`}
            style={({ pressed }) => ({ ...glass, flex: 1, alignItems: 'center', gap: 4, paddingTop: 12, paddingBottom: 10, paddingHorizontal: 2, transform: [{ scale: pressed ? 0.96 : 1 }] })}>
            <Ic k={q.k} color={q.warn ? '#FFC857' : '#fff'} size={20} />
            <Text numberOfLines={1} style={{ color: '#fff', fontSize: 11.5, fontWeight: '700' }}>{q.label}</Text>
            <Text numberOfLines={1} style={{ color: q.warn ? '#FFC857' : 'rgba(255,255,255,0.65)', fontSize: 10.5 }}>{q.value}</Text>
          </Pressable>
        ))}
      </View>

      <View style={{ ...glass, borderRadius: 18, flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 10, padding: 12, paddingHorizontal: 14 }}>
        <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
          <Text style={{ color: '#fff', fontSize: 14, fontWeight: '700' }}>{t('Next service')}</Text>
          <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 12 }}>{oil != null ? t('Oil life {n}% · {w}', { n: oil, w: oil <= 15 ? t('oil change due now') : oil <= 30 ? t('plan an oil change soon') : t('engine oil change') })
            : ev ? t('Check tyres and brakes once a year') : t('Oil life not shared by this car yet')}</Text>
          {oil != null ? (
            <View style={{ height: 5, marginTop: 4, borderRadius: 9, backgroundColor: 'rgba(255,255,255,0.14)', overflow: 'hidden' }}>
              <View style={{ width: `${Math.max(4, Math.min(100, oil))}%`, height: '100%', borderRadius: 9, backgroundColor: oil <= 15 ? '#FF6B6B' : oil <= 30 ? '#FFC857' : '#6F86FF' }} />
            </View>
          ) : null}
        </View>
        <Pressable onPress={onShop} accessibilityRole="link" style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 9, paddingHorizontal: 12, borderRadius: 12, backgroundColor: pressed ? '#E3E7FF' : '#fff' })}>
          <Text style={{ color: '#0B1024', fontSize: 12.5, fontWeight: '700' }}>{t('Find a shop')}</Text><Ic k="arrow" color="#0B1024" size={14} />
        </Pressable>
      </View>

      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
        {stats.map((x) => (
          <View key={x.label} style={{ ...glass, flex: 1, padding: 12, gap: 2 }}>
            <Text style={{ color: '#fff', fontSize: 18, fontWeight: '800' }}>{x.value}</Text>
            <Text numberOfLines={1} style={{ color: 'rgba(255,255,255,0.65)', fontSize: 11 }}>{x.label}</Text>
            {x.tag ? <Text style={{ color: x.tag.warn ? '#FFC857' : '#4ADE80', fontSize: 11, fontWeight: '700' }}>{x.tag.text}</Text> : null}
          </View>
        ))}
      </View>

      {map ? (
        <Pressable onPress={map.onOpen} accessibilityRole="button" accessibilityLabel={t('Open in Maps')}
          style={{ marginTop: 10, borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', backgroundColor: '#0D1332', minHeight: 170, padding: 12, justifyContent: 'space-between' }}>
          <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, opacity: 0.35 }}>
            <Svg width="100%" height="100%" viewBox="0 0 300 170" preserveAspectRatio="xMidYMid slice">
              {[30, 75, 120, 160].map((y) => <Path key={`h${y}`} d={`M0 ${y} L300 ${y - 18}`} stroke="#3A4A99" strokeWidth={y === 75 ? 6 : 2} />)}
              {[40, 120, 210, 270].map((x) => <Path key={`v${x}`} d={`M${x} 0 L${x + 22} 170`} stroke="#3A4A99" strokeWidth={x === 120 ? 5 : 2} />)}
            </Svg>
          </View>
          {map.onWhere ? (
            <Pressable onPress={map.onWhere} accessibilityRole="button" style={({ pressed }) => ({ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, paddingHorizontal: 16, borderRadius: 99, backgroundColor: pressed ? '#E3E7FF' : '#fff' })}>
              <Ic k="search" color="#0B1024" size={16} /><Text style={{ color: '#0B1024', fontSize: 14, fontWeight: '700' }}>{t('Where to?')}</Text>
            </Pressable>
          ) : <View />}
          <View style={{ alignSelf: 'center', alignItems: 'center' }}>
            <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#3D5BFF', alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#fff' }}><Ic k="pin" color="#fff" size={16} /></View>
          </View>
          <View style={{ padding: 10, borderRadius: 14, backgroundColor: 'rgba(7,12,38,0.85)' }}>
            <Text numberOfLines={1} style={{ color: '#fff', fontSize: 13, fontWeight: '700' }}>{map.address}</Text>
            <Text style={{ color: 'rgba(255,255,255,0.65)', fontSize: 11.5 }}>{map.updated} · {t('Tap to open in Maps')}</Text>
          </View>
        </Pressable>
      ) : null}

      {keys.length ? <><Lb text={t('OENOD controls')} /><Dock keys={keys} /></> : null}
      {makerKeys.length ? <><Lb text={makerLabel} /><Dock keys={makerKeys} maker /></> : null}
    </View>
  );
}

type H = { doors_open?: number | null; windows_open?: number | null; open?: string[]; warnings?: string[]; dtc?: number | null; tires_kpa?: number[]; tires_low?: boolean; v12_pct?: number | null; v12?: string | null;
  speed?: number | null; service?: boolean | null; in_c?: number | null; out_c?: number | null; fuel?: number | null; fuel_km?: number | null; oil?: number | null };
type Tile = { tone: '' | 'warn' | 'bad' | 'na'; label: string; value: string; sub?: string; bar?: number; tyres?: number[] };
const has = (x: unknown) => x !== null && x !== undefined;

export function carTiles(st: { soc?: number | null; range_km?: number | null; charging?: boolean | null; h?: H }, odo: number | null, fuelPct: number | null): Tile[] {
  const h = st.h || {}, T: Tile[] = [];
  if (has(st.soc)) T.push({ tone: (st.soc as number) < 20 ? 'warn' : '', label: t('Battery'), value: `${st.soc}%`, sub: st.range_km ? t('About {k} km range', { k: st.range_km }) : st.charging ? t('Charging') : '', bar: st.soc as number });
  else if (has(h.fuel)) T.push({ tone: (h.fuel as number) < 15 ? 'warn' : '', label: t('Fuel'), value: `${Math.round(h.fuel as number)}%`, sub: h.fuel_km ? t('About {k} km range', { k: h.fuel_km }) : '', bar: h.fuel as number });
  else if (has(fuelPct)) T.push({ tone: (fuelPct as number) < 15 ? 'warn' : '', label: t('Fuel'), value: `${Math.round(fuelPct as number)}%`, bar: fuelPct as number });
  if (has(h.oil)) { const o = h.oil as number; T.push({ tone: o <= 15 ? 'bad' : o <= 30 ? 'warn' : '', label: t('Oil life'), value: `${o}%`, sub: o <= 15 ? t('Oil change due') : o <= 30 ? t('Plan an oil change soon') : t('Good'), bar: o }); }
  else T.push({ tone: 'na', label: t('Oil life'), value: t('Not shared'), sub: t('This car hasn\'t shared oil life yet') });
  if (h.tires_kpa && h.tires_kpa.length >= 4) T.push({ tone: h.tires_low ? 'bad' : '', label: t('Tyres (psi)'), value: '', tyres: h.tires_kpa.slice(0, 4).map((k) => Math.round(k / 6.895)) });
  else if (h.tires_low) T.push({ tone: 'bad', label: t('Tyres'), value: t('Low'), sub: t('Check tyre pressure') });
  if (has(h.v12_pct)) T.push({ tone: (h.v12_pct as number) < 40 ? 'bad' : '', label: t('12V battery'), value: `${h.v12_pct}%`, sub: (h.v12_pct as number) < 40 ? t('Getting weak') : t('Healthy'), bar: h.v12_pct as number });
  else if (h.v12) T.push({ tone: ['BAD', 'WARN'].includes(h.v12) ? 'bad' : '', label: t('12V battery'), value: h.v12.charAt(0) + h.v12.slice(1).toLowerCase() });
  if ((h.warnings && h.warnings.length) || h.dtc) T.push({ tone: 'bad', label: t('Warning lights'), value: h.warnings?.length ? h.warnings.map((w) => t(w)).join(', ') : t('{n} codes', { n: h.dtc as number }), sub: t('Book a service check') });
  else if (h.dtc === 0) T.push({ tone: '', label: t('Warning lights'), value: t('None'), sub: t('No trouble codes') });
  const op = (h.doors_open || 0) + (h.windows_open || 0) + (h.open || []).length;
  if (has(h.doors_open) || has(h.windows_open) || (h.open || []).length) T.push({ tone: op ? 'warn' : '', label: t('Doors & windows'), value: op ? t('{n} open', { n: op }) : t('All closed'),
    sub: op ? [h.doors_open ? t('{n} doors', { n: h.doors_open }) : '', h.windows_open ? t('{n} windows', { n: h.windows_open }) : '', ...(h.open || []).map((x) => t(x))].filter(Boolean).join(', ') : '' });
  if (odo && odo > 0) T.push({ tone: '', label: t('Odometer'), value: `${Math.round(odo).toLocaleString()} km` });
  if (has(h.in_c)) T.push({ tone: '', label: t('Inside'), value: `${Math.round(h.in_c as number)}°C`, sub: has(h.out_c) ? t('Outside {n}°C', { n: Math.round(h.out_c as number) }) : '' });
  if (h.speed) T.push({ tone: 'warn', label: t('Driving'), value: `${h.speed} km/h` }); else if (h.service) T.push({ tone: 'warn', label: t('Service'), value: t('In service') });
  return T;
}

const DOT = { '': '#16A34A', warn: '#E8A317', bad: '#DC2626', na: '#9AA1B9' } as const;
export function carScore(tiles: Tile[]) {
  const real = tiles.filter((x) => x.tone !== 'na'), bad = real.filter((x) => x.tone === 'warn' || x.tone === 'bad').length, n = Math.max(1, real.length);
  return { score: Math.round(((n - bad) / n) * 100), bad, worst: real.some((x) => x.tone === 'bad'), verdict: bad === 0 ? t('All good') : t('{n} things to check', { n: bad }) };
}
export function CarReport({ name, tiles }: { name: string; tiles: Tile[] }) {
  const { score, bad, worst, verdict } = carScore(tiles), col = bad === 0 ? '#16A34A' : worst ? '#DC2626' : '#E8A317', C = 2 * Math.PI * 21;
  const share = () => {
    const rows = tiles.map((x) => `${x.label}: ${x.tyres ? x.tyres.join(' / ') : x.value}${x.sub ? ` (${x.sub})` : ''}`);
    Share.share({ title: t('{c} car report', { c: name }), message: `${name} · ${t('Car report')} · ${verdict}\n${rows.join('\n')}\n${t('Sent from OENOD')}` }).catch(() => {});
  };
  return (
    <View style={{ padding: 14, borderRadius: 20, backgroundColor: V.surf, borderWidth: 1, borderColor: V.line }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Svg width={52} height={52} viewBox="0 0 52 52" accessibilityLabel={t('Health score {n} of 100', { n: score })}>
          <Circle cx="26" cy="26" r="21" stroke={V.line} strokeWidth={6} fill="none" />
          <Circle cx="26" cy="26" r="21" stroke={col} strokeWidth={6} fill="none" strokeLinecap="round" strokeDasharray={`${(C * score) / 100} ${C}`} transform="rotate(-90 26 26)" />
        </Svg>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ color: V.ink, fontSize: 15, fontWeight: '800' }}>{t('Car report')} · {score}</Text>
          <Text style={{ color: V.mute, fontSize: 12 }}>{verdict}</Text>
        </View>
        <Pressable onPress={share} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: 12, borderRadius: 11, backgroundColor: V.surf2, borderWidth: 1, borderColor: V.line }}>
          <Ic k="share" color={V.ink} size={15} /><Text style={{ color: V.ink, fontSize: 12, fontWeight: '700' }}>{t('Share')}</Text>
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
        {tiles.map((x) => (
          <View key={x.label} style={{ flexBasis: x.tyres ? '100%' : '47%', flexGrow: 1, minWidth: 0, padding: 10, borderRadius: 15, backgroundColor: V.surf2, borderWidth: 1, borderColor: V.line }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: DOT[x.tone] }} />
              <Text style={{ color: V.mute, fontSize: 11, fontWeight: '700', letterSpacing: 0.4 }}>{x.label.toUpperCase()}</Text>
            </View>
            {x.tyres ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 }}>
                <View style={{ flex: 1, gap: 18 }}>{[0, 2].map((i) => <Text key={i} style={{ textAlign: 'right', fontSize: 13, fontWeight: '700', color: x.tyres![i] < 28 ? '#DC2626' : V.ink }}>{x.tyres![i]} {i ? t('rear left') : t('front left')}</Text>)}</View>
                <Svg width={40} height={70} viewBox="0 0 40 70">
                  {[[8, 4, 24, 62, 10], [2, 12, 6, 13, 2], [32, 12, 6, 13, 2], [2, 46, 6, 13, 2], [32, 46, 6, 13, 2]].map(([x0, y, w, hh, r]) => <Rect key={`${x0}-${y}`} x={x0} y={y} width={w} height={hh} rx={r} stroke={V.mute} strokeWidth={1.6} fill="none" />)}
                </Svg>
                <View style={{ flex: 1, gap: 18 }}>{[1, 3].map((i) => <Text key={i} style={{ fontSize: 13, fontWeight: '700', color: x.tyres![i] < 28 ? '#DC2626' : V.ink }}>{x.tyres![i]} {i === 3 ? t('rear right') : t('front right')}</Text>)}</View>
              </View>
            ) : (
              <>
                <Text style={{ color: V.ink, fontSize: 17, fontWeight: '800', marginTop: 4 }}>{x.value}</Text>
                {x.sub ? <Text style={{ color: V.mute, fontSize: 11.5 }}>{x.sub}</Text> : null}
                {x.bar != null ? (
                  <View style={{ height: 6, marginTop: 7, borderRadius: 9, backgroundColor: V.line, overflow: 'hidden' }}>
                    <View style={{ width: `${Math.max(3, Math.min(100, Math.round(x.bar)))}%`, height: '100%', borderRadius: 9, backgroundColor: x.tone === 'bad' ? '#DC2626' : x.tone === 'warn' ? '#E8A317' : '#3D5BFF' }} />
                  </View>
                ) : null}
              </>
            )}
          </View>
        ))}
      </View>
    </View>
  );
}
