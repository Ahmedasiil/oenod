// vgt10 car cockpit (same as the website's): navy hero with the car, one dock of OENOD controls, a dashed dock of
// maker-app keys (they open the maker's app), and a Car report card with a score ring, gauges, tyres and Share.
import React from 'react';
import { Pressable, Share, Text, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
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
};
const Ic = ({ k, color, size = 22 }: { k: string; color: string; size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">{(P[k] || []).map((d) => <Path key={d} d={d} stroke={color} strokeWidth={1.9} fill="none" strokeLinecap="round" strokeLinejoin="round" />)}</Svg>
);

const Car = () => (
  <Svg width="100%" height={92} viewBox="0 0 220 80" preserveAspectRatio="xMidYMid meet">
    <Defs>
      <LinearGradient id="gb" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#F4F6FF" /><Stop offset="1" stopColor="#9BA8E6" /></LinearGradient>
      <LinearGradient id="gw" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#1B2A9E" /><Stop offset="1" stopColor="#050B3A" /></LinearGradient>
    </Defs>
    <Ellipse cx="110" cy="72" rx="96" ry="5" fill="rgba(0,0,0,0.28)" />
    <Path d="M14 58l3-16q2-8 11-9l34-3 17-15q5-4 12-4h66q8 0 12 6l13 15 14 4q8 2 8 11v11z" fill="url(#gb)" />
    <Path d="M68 30l14-12q3-2 7-2h31v14z" fill="url(#gw)" /><Path d="M126 16h34q5 0 8 4l8 10h-50z" fill="url(#gw)" />
    <Path d="M20 46h182" stroke="#7E8BD0" strokeWidth={1.2} />
    <Rect x="190" y="38" width="12" height="5" rx="2.5" fill="#FFE7A3" /><Rect x="16" y="40" width="9" height="4" rx="2" fill="#FF7A7A" />
    <Circle cx="56" cy="60" r="13" fill="#0A0E2E" /><Circle cx="56" cy="60" r="6" fill="#C9D0F2" />
    <Circle cx="166" cy="60" r="13" fill="#0A0E2E" /><Circle cx="166" cy="60" r="6" fill="#C9D0F2" />
  </Svg>
);

const Badge = ({ text, tone = 'ok' }: { text: string; tone?: 'ok' | 'warn' | 'off' }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 26, paddingHorizontal: 10, borderRadius: 99, backgroundColor: 'rgba(255,255,255,0.14)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)' }}>
    <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: tone === 'ok' ? '#7CF0A8' : tone === 'warn' ? '#FFC857' : '#B8BED6' }} />
    <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>{text}</Text>
  </View>
);

export type Key = { k: string; label: string; on?: boolean; go?: boolean; onPress: () => void; disabled?: boolean };
const Dock = ({ keys, maker, cols }: { keys: Key[]; maker?: boolean; cols: number }) => (
  <View style={{ flexDirection: 'row', flexWrap: 'wrap', padding: 6, gap: 6, borderRadius: 18, backgroundColor: maker ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.10)',
    borderWidth: 1, borderStyle: maker ? 'dashed' : 'solid', borderColor: 'rgba(255,255,255,0.22)' }}>
    {keys.map((x) => (
      <Pressable key={x.k + x.label} onPress={x.onPress} disabled={x.disabled} accessibilityRole="button" accessibilityLabel={x.label} accessibilityState={{ selected: !!x.on, disabled: !!x.disabled }}
        style={({ pressed }) => ({ flexBasis: `${100 / cols - 3}%`, flexGrow: 1, minHeight: 66, alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 8, paddingHorizontal: 4, borderRadius: 14,
          backgroundColor: x.on ? '#fff' : x.go ? '#4A66FF' : pressed ? 'rgba(255,255,255,0.12)' : 'transparent', opacity: x.disabled ? 0.45 : 1, transform: [{ scale: pressed ? 0.96 : 1 }] })}>
        <Ic k={x.k} color={x.on ? '#000C58' : '#fff'} />
        <Text numberOfLines={2} style={{ color: x.on ? '#000C58' : '#fff', fontSize: 11.5, fontWeight: maker ? '600' : '700', textAlign: 'center' }}>{x.label}</Text>
      </Pressable>
    ))}
  </View>
);
const Lb = ({ text }: { text: string }) => <Text style={{ color: 'rgba(255,255,255,0.72)', fontSize: 10.5, fontWeight: '700', letterSpacing: 0.9, marginTop: 10, marginBottom: 6, marginHorizontal: 2 }}>{text.toUpperCase()}</Text>;

export function CarHero({ name, where, badges, checked, keys, makerKeys, makerLabel }: {
  name: string; where: string; badges: { text: string; tone?: 'ok' | 'warn' | 'off' }[]; checked?: string; keys: Key[]; makerKeys: Key[]; makerLabel: string }) {
  return (
    <View style={{ borderRadius: 22, padding: 16, paddingBottom: 14, backgroundColor: '#0B1C86', overflow: 'hidden' }}>
      <View style={{ position: 'absolute', width: 240, height: 240, right: -90, top: -110, borderRadius: 120, backgroundColor: 'rgba(111,134,255,0.35)' }} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        {badges.map((b) => <Badge key={b.text} {...b} />)}
        {checked ? <Text style={{ marginLeft: 'auto', color: 'rgba(255,255,255,0.75)', fontSize: 11.5 }}>{checked}</Text> : null}
      </View>
      <Text style={{ color: '#fff', fontSize: 21, fontWeight: '800', marginTop: 10 }}>{name}</Text>
      {where ? <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 12.5 }}>{where}</Text> : null}
      <View style={{ marginVertical: 6 }}><Car /></View>
      {keys.length ? <><Lb text={t('OENOD controls')} /><Dock keys={keys} cols={Math.min(4, keys.length)} /></> : null}
      {makerKeys.length ? <><Lb text={makerLabel} /><Dock keys={makerKeys} maker cols={4} /></> : null}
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
export function CarReport({ name, tiles }: { name: string; tiles: Tile[] }) {
  const real = tiles.filter((x) => x.tone !== 'na'), bad = real.filter((x) => x.tone === 'warn' || x.tone === 'bad').length, n = Math.max(1, real.length);
  const score = Math.round(((n - bad) / n) * 100), col = bad === 0 ? '#16A34A' : real.some((x) => x.tone === 'bad') ? '#DC2626' : '#E8A317', C = 2 * Math.PI * 21;
  const verdict = bad === 0 ? t('All good') : t('{n} things to check', { n: bad });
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
