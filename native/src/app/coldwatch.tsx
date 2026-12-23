// 5.1 Cold watch, built into the app (managers): every fridge and freezer with its temperature now, the last 24 hours,
// power, battery and the stock inside, plus alerts you can mark as handled. Same data as #/cold-watch (GET /api/cwt1).
// Adding units and connecting sensor accounts stays on the website (keys and device pickers).
import React, { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import Svg, { Line, Polyline, Rect } from 'react-native-svg';
import { get, post } from '../lib/api';
import { useLoad } from '../lib/useLoad';
import { money, time, day } from '../lib/format';
import { t } from '../lib/i18n';
import { V } from '../ui/M6';
import { Btn, Card, Hero, Item, None, Sheet, State, Tag, ToolPage, oops } from '../ui/T1';

type Unit = { id: number; name: string; kind: string; place: string | null; min_c: number; max_c: number; last_c: number | null; last_w: number | null; last_on: number | null; last_door: number | null;
  last_at: string | null; battery: number | null; state: string; state_since: string | null; pstate: string; items: number; value: number; item_list: { id: number; name: string; stock_qty: number }[];
  points: [number, number | null, number | null][]; links: { id: number }[] };
type Ev = { id: number; unit_id: number; unit: string; kind: string; started_at: string; ended_at: string | null; peak_c: number | null; stock_value: number | null; handled_at: string | null; note: string | null };
type B = { units: Unit[]; events: Ev[]; kinds: Record<string, string>; safe_week: number | null };

const tone = (s: string) => (s === 'warm' || s === 'offline' ? 'bad' : s === 'cold' ? 'info' : s === 'ok' ? 'good' : 'plain') as 'bad' | 'info' | 'good' | 'plain';
const word = (s: string) => (s === 'warm' ? t('Too warm') : s === 'cold' ? t('Too cold') : s === 'offline' ? t('No signal') : s === 'ok' ? t('OK') : t('Waiting for a reading'));
const evWord = (k: string) => ({ warm: t('Too warm'), cold: t('Too cold'), offline: t('Sensor went quiet'), power: t('Power cut'), door: t('Door left open') } as Record<string, string>)[k] || k;

function Chart({ u }: { u: Unit }) {
  const pts = u.points.filter((p) => p[1] != null) as [number, number, number | null][];
  if (pts.length < 2) return <Text style={{ color: V.mute, fontSize: 13 }}>{t('The chart shows up after a few readings.')}</Text>;
  const W = 300, H = 110;
  const lo = Math.min(u.min_c - 2, ...pts.map((p) => p[1])), hi = Math.max(u.max_c + 2, ...pts.map((p) => p[1]));
  const t0 = pts[0][0], t1 = pts[pts.length - 1][0];
  const X = (ts: number) => ((ts - t0) / Math.max(1, t1 - t0)) * W;
  const Y = (c: number) => H - ((c - lo) / Math.max(0.1, hi - lo)) * H;
  return (
    <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
      <Rect x={0} y={Y(u.max_c)} width={W} height={Math.max(1, Y(u.min_c) - Y(u.max_c))} fill="rgba(34,197,94,0.14)" />
      <Line x1={0} x2={W} y1={Y(u.max_c)} y2={Y(u.max_c)} stroke="rgba(239,68,68,0.6)" strokeDasharray="4 4" strokeWidth={1} />
      <Polyline points={pts.map((p) => `${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join(' ')} fill="none" stroke="#4A63FF" strokeWidth={2} />
    </Svg>
  );
}

export default function ColdWatch() {
  const q = useLoad(() => get<B>('/api/cwt1'), [], 'coldwatch');
  const x = q.data;
  const [open, setOpen] = useState<number | null>(null);
  const [ev, setEv] = useState<Ev | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const u = x?.units.find((y) => y.id === open) || null;
  const bad = x ? x.units.filter((y) => y.state === 'warm' || y.state === 'offline' || y.pstate !== 'ok') : [];
  const openEv = x ? x.events.filter((e) => !e.handled_at) : [];
  const web = () => router.push({ pathname: '/web', params: { path: '/cold-watch', title: t('Cold watch') } });
  const handle = async () => {
    if (!ev || busy) return;
    setBusy(true);
    try { await post(`/api/cwt1/events/${ev.id}`, { note }); setEv(null); setNote(''); q.refresh(); } catch (e) { oops(e); } finally { setBusy(false); }
  };
  return (
    <ToolPage title={t('Cold watch')} sub={t('Fridge & freezer temps')} refreshing={q.refreshing} onRefresh={q.refresh}>
      {x ? <Hero id="cwh" label={t('Units watched')} value={String(x.units.length)} note={bad.length ? t('{n} need a look', { n: bad.length }) : t('All cold and powered')} noteGood={!bad.length}
        stats={[[t('Safe this week'), x.safe_week != null ? `${x.safe_week}%` : '—'], [t('Open alerts'), String(openEv.length)], [t('Stock inside'), money(x.units.reduce((s, y) => s + y.value, 0))]]} /> : null}
      <State loading={q.loading && !x} error={!x ? q.error : null} onRetry={q.reload} />
      {x && openEv.length ? (
        <Card title={t('Alerts to handle')}>
          {openEv.map((e) => <Item key={e.id} title={`${e.unit} · ${evWord(e.kind)}`} sub={[day(e.started_at) + ' ' + time(e.started_at), e.peak_c != null ? t('Peak {c}°C', { c: e.peak_c }) : '', e.stock_value ? t('{m} of stock inside', { m: money(e.stock_value) }) : ''].filter(Boolean).join(' · ')}
            tag={<Tag text={e.ended_at ? t('Back to normal') : t('Now')} tone={e.ended_at ? 'info' : 'bad'} />} right={t('Handle')} onPress={() => { setEv(e); setNote(''); }} />)}
        </Card>
      ) : null}
      {x ? (
        <Card title={t('Your units')}>
          {x.units.length ? x.units.map((y) => (
            <Item key={y.id} title={y.name} sub={[x.kinds[y.kind] || y.kind, y.place, t('{a} to {b}°C', { a: y.min_c, b: y.max_c }), y.last_at ? t('Read {a}', { a: time(y.last_at) }) : ''].filter(Boolean).join(' · ')}
              right={y.last_c != null ? `${y.last_c.toFixed(1)}°C` : '—'} tag={<Tag text={y.pstate !== 'ok' ? t('Power off') : word(y.state)} tone={y.pstate !== 'ok' ? 'bad' : tone(y.state)} />} onPress={() => setOpen(y.id)} />
          )) : <None icon="bell" title={t('No fridges or freezers yet')} sub={t('Add a unit and connect its sensor on oenod.com. It takes about 5 minutes.')} />}
        </Card>
      ) : null}
      {x ? <Btn text={t('Add units or sensors')} icon="plus" kind="dark" onPress={web} /> : null}

      <Sheet open={!!u} title={u?.name || ''} onClose={() => setOpen(null)}>
        {u ? (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
              <Text style={{ color: V.ink, fontSize: 40, fontWeight: '800' }}>{u.last_c != null ? `${u.last_c.toFixed(1)}°` : '—'}</Text>
              <View style={{ paddingBottom: 8 }}><Tag text={word(u.state)} tone={tone(u.state)} /></View>
            </View>
            <Text style={{ color: V.mute, fontSize: 13 }}>{t('Safe range {a} to {b}°C · last 24 hours', { a: u.min_c, b: u.max_c })}</Text>
            <Chart u={u} />
            <Card>
              <Item title={t('Power')} right={u.pstate !== 'ok' ? t('Off') : u.last_w != null ? `${Math.round(u.last_w)} W` : u.last_on === 1 ? t('On') : '—'} />
              {u.last_door != null ? <Item title={t('Door')} right={u.last_door ? t('Open') : t('Closed')} /> : null}
              {u.battery != null ? <Item title={t('Sensor battery')} right={`${u.battery}%`} /> : null}
              <Item title={t('Stock inside')} sub={t('{n} items', { n: u.items })} right={money(u.value)} />
            </Card>
            {u.item_list.length ? <Card title={t('What is inside')}>{u.item_list.slice(0, 20).map((p) => <Item key={p.id} title={p.name} right={String(Math.round(p.stock_qty * 100) / 100)} />)}</Card> : null}
          </>
        ) : null}
      </Sheet>

      <Sheet open={!!ev} title={t('Mark as handled')} onClose={() => setEv(null)}>
        {ev ? (
          <>
            <Text style={{ color: V.ink, fontSize: 15 }}>{`${ev.unit} · ${evWord(ev.kind)}`}</Text>
            <TextInput value={note} onChangeText={setNote} placeholder={t('What did you do? For example: door was open, food checked, all fine')} placeholderTextColor={V.mute} multiline maxLength={200}
              style={{ minHeight: 90, borderRadius: 14, borderWidth: 1, borderColor: V.line, backgroundColor: V.surf, color: V.ink, padding: 12, fontSize: 15, textAlignVertical: 'top' }} />
            <Btn text={t('Save to the food-safety log')} icon="check" kind="blue" busy={busy} disabled={!note.trim()} onPress={handle} />
          </>
        ) : null}
      </Sheet>
    </ToolPage>
  );
}
