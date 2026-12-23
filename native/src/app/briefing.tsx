// 5.1 Morning briefing, built into the app (managers): Ava's points for today, yesterday's sales against last week,
// the last 7 days, who works today and money customers still owe. Same data as #/briefing (GET /api/ox2/briefing + /api/ai/brief).
import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { get } from '../lib/api';
import { useLoad } from '../lib/useLoad';
import { money } from '../lib/format';
import { t } from '../lib/i18n';
import { V } from '../ui/M6';
import { Btn, Card, Hero, Item, None, State, Tag, ToolPage } from '../ui/T1';
import { openTool } from './web';

type B = {
  days: string[]; sales: number[]; orders: number[]; labor_pct: (number | null)[];
  yesterday: { sales: number; orders: number; last_week: number; weekday: string; labor_pct: number | null };
  today: { shifts: number; hours: number; people: number };
  team: { start: string; end: string; name: string | null; role: string; color: string | null }[]; team_more: number;
  ar: { open: number; overdue: number };
  tools: { key: string; label: string; href: string }[];
};

const hm12 = (s: string) => { const [h, m] = s.split(':').map(Number); const ap = h >= 12 ? 'PM' : 'AM'; const h12 = h % 12 || 12; return m ? `${h12}:${String(m).padStart(2, '0')} ${ap}` : `${h12} ${ap}`; };
const wd = (ymd: string) => new Date(ymd + 'T12:00:00').toLocaleDateString([], { weekday: 'short' });

function AvaPoints() {
  const [text, setText] = useState<string | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => { get<{ brief: string }>('/api/ai/brief').then((r) => setText(r.brief)).catch((e) => setErr(e?.message || '')); }, []);
  const lines = (text || '').split('\n').map((l) => l.replace(/^\s*([-*•]|\d+\.)\s*/, '').replace(/\*\*/g, '').trim()).filter(Boolean).slice(0, 4);
  return (
    <Card title={t("Ava's points for today")} right={t('Ask Ava')} onRight={() => router.navigate('/ai')}>
      {text ? lines.map((l, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 10, paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderColor: V.line }}>
          <View style={{ width: 22, height: 22, borderRadius: 7, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1B2A9E' }}><Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>{i + 1}</Text></View>
          <Text style={{ flex: 1, color: V.ink, fontSize: 14, lineHeight: 20 }}>{l}</Text>
        </View>
      )) : <Text style={{ color: V.mute, fontSize: 13, paddingVertical: 8 }}>{err || t('Ava is reading today’s numbers…')}</Text>}
    </Card>
  );
}

export default function Briefing() {
  const q = useLoad(() => get<B>('/api/ox2/briefing'), [], 'briefing');
  const x = q.data;
  const y = x?.yesterday;
  const diff = y ? y.sales - y.last_week : 0;
  const max = x ? Math.max(1, ...x.sales) : 1;
  return (
    <ToolPage title={t('Morning briefing')} sub={t('Your day')} refreshing={q.refreshing} onRefresh={q.refresh}>
      {y ? (
        <Hero id="mbh" label={t('Sales yesterday · {d}', { d: y.weekday })} value={money(y.sales)}
          note={y.last_week > 0 ? t('{v} vs last {d}', { v: (diff >= 0 ? '+' : '−') + money(Math.abs(diff)), d: y.weekday }) : t('No sales on the same day last week')} noteGood={diff >= 0}
          stats={[[t('Orders'), String(y.orders)], [t('Team pay %'), y.labor_pct != null ? `${y.labor_pct}%` : '—'], [t('Working today'), String(x!.today.people)]]} />
      ) : null}
      <State loading={q.loading && !x} error={!x ? q.error : null} onRetry={q.reload} />
      <AvaPoints />
      {x ? (
        <>
          <Card title={t('Last 7 days')}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 120, gap: 6, paddingTop: 8 }}>
              {x.days.map((d, i) => (
                <View key={d} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
                  <Text style={{ color: V.mute, fontSize: 9 }} numberOfLines={1}>{x.sales[i] ? money(x.sales[i]) : ''}</Text>
                  <View style={{ width: '100%', height: Math.max(3, Math.round((x.sales[i] / max) * 80)), borderRadius: 5, backgroundColor: i === x.days.length - 1 ? '#4A63FF' : 'rgba(74,99,255,0.45)' }} />
                  <Text style={{ color: i === x.days.length - 1 ? V.ink : V.mute, fontSize: 11, fontWeight: '600' }}>{wd(d)}</Text>
                </View>
              ))}
            </View>
          </Card>
          <Card title={t('Today: {n} shifts, {h} h', { n: x.today.shifts, h: x.today.hours })} right={t('Schedule')} onRight={() => router.navigate('/schedule')}>
            {x.team.length ? x.team.map((m, i) => (
              <Item key={i} title={m.name || t('Open shift')} sub={m.role || undefined} right={`${hm12(m.start)} – ${hm12(m.end)}`}
                left={<View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: m.color || '#4A63FF' }} />} />
            )) : <None icon="calendar" title={t('No shifts published for today')} />}
            {x.team_more ? <Text style={{ color: V.mute, fontSize: 13, paddingTop: 6 }}>{t('+{n} more', { n: x.team_more })}</Text> : null}
          </Card>
          <Card title={t('Money owed to you')}>
            <Item title={t('Open invoices')} right={money(x.ar.open, 2)} tag={x.ar.overdue ? <Tag text={t('{n} overdue', { n: x.ar.overdue })} tone="warn" /> : undefined}
              onPress={() => router.navigate('/invoices' as any)} />
          </Card>
          {x.tools.length ? (
            <Card title={t('Quick tools')}>
              <View style={{ gap: 8 }}>
                {x.tools.map((tl) => <Btn key={tl.key} text={t(tl.label)} kind="dark" onPress={() => openTool(tl.href.replace(/^#/, ''), t(tl.label))} />)}
              </View>
            </Card>
          ) : null}
        </>
      ) : null}
    </ToolPage>
  );
}
