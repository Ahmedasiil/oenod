// 5.1 Checklists, built into the app: today's open and close lists, tick items as you go, see who did what.
// Same data as #/checklists (GET /api/checklists, GET/POST /api/checklists/{id}/run). Making or editing a list stays on the website.
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { get, post } from '../lib/api';
import { useLoad } from '../lib/useLoad';
import { time, date } from '../lib/format';
import { t } from '../lib/i18n';
import { V } from '../ui/M6';
import { Icon } from '../ui/Icon';
import { Btn, Card, Chips, Hero, Item, None, Sheet, State, Tag, ToolPage, oops } from '../ui/T1';
import { router } from 'expo-router';

type CL = { id: number; name: string; frequency: string; location: string | null; items: unknown[]; done_count: number | null; run_total: number | null; completed_at: string | null };
type L = { checklists: CL[]; today: string; history: { run_on: string; done_count: number; total: number; completed_at: string | null; name: string; by_name: string | null }[] };
type Run = { checklist: { id: number; name: string; frequency: string }; run_on: string; items: { index: number; text: unknown; done: { by: string; at: string; note?: string } | null }[] };
type Tab = 'today' | 'history';

const txt = (x: unknown) => (typeof x === 'string' ? x : x && typeof x === 'object' && 'text' in (x as any) ? String((x as any).text) : String(x ?? ''));

function RunSheet({ id, onClose, onChanged }: { id: number | null; onClose: () => void; onChanged: () => void }) {
  const r = useLoad(() => (id ? get<Run>(`/api/checklists/${id}/run`) : Promise.resolve(null)), [id]);
  const [busy, setBusy] = useState<number | null>(null);
  const x = r.data;
  const done = x ? x.items.filter((i) => i.done).length : 0;
  const tick = async (i: Run['items'][number]) => {
    if (busy != null || !id) return;
    setBusy(i.index);
    try { await post(`/api/checklists/${id}/run`, { index: i.index, done: !i.done }); await r.refresh(); onChanged(); } catch (e) { oops(e); } finally { setBusy(null); }
  };
  return (
    <Sheet open={!!id} title={x?.checklist.name || t('Checklist')} onClose={onClose}>
      <State loading={r.loading && !x} error={!x ? r.error : null} onRetry={r.reload} />
      {x ? (
        <>
          <View style={{ gap: 6 }}>
            <Text style={{ color: V.ink, fontSize: 15, fontWeight: '700' }}>{t('{a} of {b} done', { a: done, b: x.items.length })}</Text>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: V.line }}><View style={{ width: `${x.items.length ? Math.round((done / x.items.length) * 100) : 0}%`, height: 8, borderRadius: 4, backgroundColor: done === x.items.length ? '#22C55E' : '#4A63FF' }} /></View>
          </View>
          {x.items.map((i) => (
            <Pressable key={i.index} onPress={() => tick(i)} accessibilityRole="checkbox" accessibilityState={{ checked: !!i.done, busy: busy === i.index }} accessibilityLabel={txt(i.text)}
              style={({ pressed }) => ({ flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 12, paddingHorizontal: 12, borderRadius: 14, backgroundColor: pressed ? V.surf2 : V.surf, borderWidth: 1, borderColor: V.line, opacity: busy === i.index ? 0.5 : 1 })}>
              <View style={{ width: 26, height: 26, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: i.done ? '#22C55E' : 'transparent', borderWidth: 2, borderColor: i.done ? '#22C55E' : V.ring }}>
                {i.done ? <Icon name="check" size={15} color="#fff" duo={false} /> : null}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: V.ink, fontSize: 15, textDecorationLine: i.done ? 'line-through' : 'none' }}>{txt(i.text)}</Text>
                {i.done ? <Text style={{ color: V.mute, fontSize: 12, marginTop: 2 }}>{t('{n} · {t}', { n: i.done.by, t: time(i.done.at) })}</Text> : null}
              </View>
            </Pressable>
          ))}
        </>
      ) : null}
    </Sheet>
  );
}

export default function Checklists() {
  const [tab, setTab] = useState<Tab>('today');
  const [open, setOpen] = useState<number | null>(null);
  const q = useLoad(() => get<L>('/api/checklists'), [], 'checklists');
  const x = q.data;
  const lists = x?.checklists || [];
  const finished = lists.filter((c) => c.completed_at).length;
  return (
    <ToolPage title={t('Checklists')} sub={t('Open & close')} refreshing={q.refreshing} onRefresh={q.refresh}>
      {x ? <Hero id="clh" label={t('Done today')} value={`${finished} / ${lists.length}`} note={lists.length && finished === lists.length ? t('Every list is done') : t('Tap a list to tick items')} noteGood={!!lists.length && finished === lists.length} /> : null}
      <Chips<Tab> value={tab} onChange={setTab} items={[['today', t('Today')], ['history', t('History')]]} />
      <State loading={q.loading && !x} error={!x ? q.error : null} onRetry={q.reload} />
      {x && tab === 'today' ? (
        <Card>
          {lists.length ? lists.map((c) => {
            const total = c.run_total ?? c.items.length;
            const d = c.done_count ?? 0;
            return <Item key={c.id} title={c.name} sub={[c.location, t(c.frequency === 'weekly' ? 'Weekly' : c.frequency === 'monthly' ? 'Monthly' : 'Daily')].filter(Boolean).join(' · ')}
              right={`${d}/${total}`} tag={c.completed_at ? <Tag text={t('Done')} tone="good" /> : d ? <Tag text={t('In progress')} tone="info" /> : <Tag text={t('Not started')} />} onPress={() => setOpen(c.id)} />;
          }) : <None icon="check" title={t('No checklists yet')} sub={t('Make your open and close lists once, and your team ticks them here every day.')} />}
        </Card>
      ) : null}
      {x && tab === 'history' ? (
        <Card>
          {x.history.length ? x.history.map((h, i) => <Item key={i} title={h.name} sub={[date(h.run_on), h.by_name].filter(Boolean).join(' · ')} right={`${h.done_count}/${h.total}`}
            tag={h.completed_at ? <Tag text={t('Done')} tone="good" /> : <Tag text={t('Not finished')} tone="warn" />} />) : <None icon="clock" title={t('Nothing yet')} />}
        </Card>
      ) : null}
      {x ? <Btn text={t('Make or edit lists')} icon="plus" kind="dark" onPress={() => router.push({ pathname: '/web', params: { path: '/checklists', title: t('Checklists') } })} /> : null}
      <RunSheet id={open} onClose={() => setOpen(null)} onChanged={q.refresh} />
    </ToolPage>
  );
}
