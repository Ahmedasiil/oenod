// 5.1 Profit Pulse, built into the app (owners and admins): profit hour by hour today, the hour running now,
// and a one-tap "you can leave early" message when an hour is losing money. Same data as #/pulse (GET /api/pulse).
import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { get, post } from '../lib/api';
import { useLoad } from '../lib/useLoad';
import { money } from '../lib/format';
import { t } from '../lib/i18n';
import { V } from '../ui/M6';
import { Btn, Card, Chips, Hero, Item, None, State, Tag, ToolPage, oops, plusDays, sure, ymd } from '../ui/T1';

type Hr = { i: number; label: string; sales: number; food: number; labor: number; profit: number; orders: number; people: number; open: boolean; future: boolean; current: boolean };
type P = {
  date: string; today: boolean; weekday: string; now: string; current: number; hours: Hr[];
  total: { sales: number; tax: number; food: number; labor: number; profit: number; orders: number; labor_pct: number | null; food_pct: number | null };
  last_week: { date: string; sales: number; profit: number };
  on_now: { employee_id: number; name: string; hourly: boolean; week_hours: number; since: string }[];
  alert: { losing: number; people_on: number; suggest: { employee_id: number; name: string; week_hours: number }[]; saves_per_hour: number } | null;
  locations: { id: number; name: string }[]; location_id: number | null; has_pos: boolean;
};
type D = 'today' | 'yesterday' | 'week';

export default function Pulse() {
  const [d, setD] = useState<D>('today');
  const [loc, setLoc] = useState<number | null>(null);
  const [sel, setSel] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
  const date = d === 'today' ? ymd() : d === 'yesterday' ? plusDays(-1) : plusDays(-7);
  const q = useLoad(() => get<P>(`/api/pulse?date=${date}${loc ? `&location_id=${loc}` : ''}`), [date, loc], 'pulse');
  const x = q.data;
  // Today refreshes every minute, like the website.
  useEffect(() => { if (d !== 'today') return; const i = setInterval(() => q.refresh(), 60000); return () => clearInterval(i); }, [d]); // eslint-disable-line react-hooks/exhaustive-deps

  const shown = x ? x.hours.filter((h) => h.open || h.sales > 0 || h.labor > 0) : [];
  const maxAbs = Math.max(1, ...shown.map((h) => Math.abs(h.profit)));
  const pick = sel != null ? shown.find((h) => h.i === sel) : shown.find((h) => h.current) || null;
  const vs = x ? x.total.profit - x.last_week.profit : 0;

  const sendHome = (ids: number[], names: string) => sure(t('Send a leave-early message?'), t('{n} will get a message that they can go home early if they like. Nobody is clocked out and pay does not change.', { n: names }), t('Send'), async () => {
    setSending(true);
    try { const r = await post<{ sent: number; no_account: number }>('/api/pulse/send-home', { employee_ids: ids }); sure(t('Sent'), r.no_account ? t('{a} sent. {b} have no OENOD app account, so tell them in person.', { a: r.sent, b: r.no_account }) : t('{a} sent.', { a: r.sent }), t('OK'), () => {}); q.refresh(); }
    catch (e) { oops(e); } finally { setSending(false); }
  });

  return (
    <ToolPage title={t('Profit Pulse')} sub={t('Profit hour by hour')} refreshing={q.refreshing} onRefresh={q.refresh}>
      <Chips<D> value={d} onChange={(k) => { setD(k); setSel(null); }} items={[['today', t('Today')], ['yesterday', t('Yesterday')], ['week', t('Last week')]]} />
      {x && x.locations.length > 1 ? (
        <Chips<string> value={String(loc ?? 0)} onChange={(k) => setLoc(Number(k) || null)} items={[['0', t('All locations')], ...x.locations.map((l) => [String(l.id), l.name] as [string, string])]} />
      ) : null}
      {x ? (
        <Hero id="plh" label={x.today ? t('Profit so far today · {a}', { a: x.now }) : t('Profit on {d}', { d: x.weekday })} value={money(x.total.profit)}
          note={t('{v} vs last {d}', { v: (vs >= 0 ? '+' : '−') + money(Math.abs(vs)), d: x.weekday })} noteGood={vs >= 0}
          stats={[[t('Sales'), money(x.total.sales)], [t('Team pay'), money(x.total.labor)], [t('Food'), money(x.total.food)]]} />
      ) : null}
      <State loading={q.loading && !x} error={!x ? q.error : null} onRetry={q.reload} />
      {x && !x.has_pos ? <Card><None icon="chart" title={t('Connect your register to see profit')} sub={t('Profit Pulse reads sales from your POS. Connect it on oenod.com under Point of sale.')} /></Card> : null}

      {x?.alert ? (
        <Card title={t('This hour is losing money')}>
          <Item title={t('Losing about {m} an hour', { m: money(x.alert.losing) })} sub={t('{n} people on now', { n: x.alert.people_on })} tag={<Tag text={t('Now')} tone="bad" />} />
          {x.alert.suggest.length ? (
            <>
              <Text style={{ color: V.mute, fontSize: 13, paddingVertical: 6 }}>{t('Sending {n} home early saves about {m} an hour:', { n: x.alert.suggest.map((p) => p.name).join(', '), m: money(x.alert.saves_per_hour) })}</Text>
              <Btn text={t('Offer to leave early')} icon="send" kind="blue" busy={sending} onPress={() => sendHome(x.alert!.suggest.map((p) => p.employee_id), x.alert!.suggest.map((p) => p.name).join(', '))} />
            </>
          ) : <Text style={{ color: V.mute, fontSize: 13, paddingVertical: 6 }}>{t('Everyone left on is needed to keep the minimum staff.')}</Text>}
        </Card>
      ) : null}

      {x && shown.length ? (
        <Card title={t('Hour by hour')}>
          <View style={{ flexDirection: 'row', alignItems: 'center', height: 132, gap: 3, paddingTop: 6 }}>
            {shown.map((h) => {
              const hgt = Math.max(3, Math.round((Math.abs(h.profit) / maxAbs) * 58));
              const on = pick?.i === h.i;
              const col = h.future ? 'rgba(255,255,255,0.12)' : h.profit >= 0 ? '#22C55E' : '#EF4444';
              return (
                <Pressable key={h.i} onPress={() => setSel(h.i)} accessibilityRole="button" accessibilityLabel={`${h.label} ${money(h.profit)}`} style={{ flex: 1, height: 132, alignItems: 'center' }}>
                  <View style={{ height: 60, width: '100%', justifyContent: 'flex-end' }}>{h.profit >= 0 ? <View style={{ height: hgt, borderRadius: 4, backgroundColor: col, opacity: on ? 1 : 0.75, borderWidth: on ? 2 : 0, borderColor: '#fff' }} /> : null}</View>
                  <View style={{ height: 1, width: '100%', backgroundColor: V.line }} />
                  <View style={{ height: 60, width: '100%' }}>{h.profit < 0 ? <View style={{ height: hgt, borderRadius: 4, backgroundColor: col, opacity: on ? 1 : 0.75, borderWidth: on ? 2 : 0, borderColor: '#fff' }} /> : null}</View>
                  <Text style={{ color: on ? V.ink : V.mute, fontSize: 9, fontWeight: on ? '700' : '500' }} numberOfLines={1}>{h.label.replace(' ', '')}</Text>
                </Pressable>
              );
            })}
          </View>
          {pick ? (
            <View style={{ paddingTop: 10 }}>
              <Item title={pick.current ? t('{h} (now)', { h: pick.label }) : pick.label} sub={t('{o} orders · {p} people working', { o: pick.orders, p: pick.people })} right={money(pick.profit, 2)}
                tag={<Tag text={pick.profit >= 0 ? t('Making money') : t('Losing money')} tone={pick.profit >= 0 ? 'good' : 'bad'} />} />
              <Item title={t('Sales before tax')} right={money(pick.sales, 2)} />
              <Item title={t('Food cost')} right={'−' + money(pick.food, 2)} />
              <Item title={t('Team pay')} right={'−' + money(pick.labor, 2)} />
            </View>
          ) : null}
        </Card>
      ) : x && x.has_pos ? <Card><None icon="clock" title={t('No open hours yet')} sub={t('Hours show here once sales or shifts start.')} /></Card> : null}

      {x ? (
        <Card title={t('Good to know')}>
          <Item title={t('Team pay, as % of sales')} sub={t('Under 30% is healthy for most shops')} right={x.total.labor_pct != null ? `${x.total.labor_pct}%` : '—'} />
          <Item title={t('Food, as % of sales')} right={x.total.food_pct != null ? `${x.total.food_pct}%` : '—'} />
          <Item title={t('Orders')} right={String(x.total.orders)} />
          <Item title={t('Last {d}', { d: x.weekday })} sub={t('Same time of day')} right={money(x.last_week.profit)} />
        </Card>
      ) : null}

      {x && x.today && x.on_now.length ? (
        <Card title={t('Working now')}>
          {x.on_now.map((p) => (
            <Item key={p.employee_id} title={p.name} sub={t('In since {a} · {h} h this week', { a: p.since, h: p.week_hours })}
              right={p.hourly ? t('Leave early') : undefined} onPress={p.hourly ? () => sendHome([p.employee_id], p.name) : undefined} />
          ))}
        </Card>
      ) : null}
    </ToolPage>
  );
}
