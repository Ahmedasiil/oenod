// 5.0 OENOD Sales (Ahmed 12-16): OENOD's own sales reps open the app (phone or tablet) straight into their sales
// section: what they have earned, what each deal they are working on will pay them, today's visits, and their tools.
// Data: GET /api/sls1/me and /api/sls1/visits (same as oenod.com #/sales-team). Bigger tools open that page in the app.
import React, { useMemo } from 'react';
import { Alert, Linking, Pressable, Share, Text, View, useWindowDimensions } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { get, post } from '../lib/api';
import { useLoad } from '../lib/useLoad';
import { date, money } from '../lib/format';
import { t } from '../lib/i18n';
import { openTool } from '../app/web';
import { Icon, type IconName } from './Icon';
import { V, FH, lift } from './M6';
import { StartHere, VideoShelf } from './SalesTrain';
import { Card, Dot, Hero, Item, None, State, Tag, ToolPage } from './T1';

export type SalesMe = {
  me: { id: number; n: string; cardName?: string; a: string; role: 'rep' | 'lead' | 'mgr'; st: string; mrr: number; won: number; rate_pct: number | null; code: string; wem?: string | null; wmail?: boolean;
    balances?: { earned: number; pending: number; available: number; paid: number; paid_year: number } };
  rules: Record<string, number | string>;
  signed: boolean;
  rep_link?: string;
  quotes?: Quote[];
  lines?: Line[];
};
type Quote = { id: number; rep_id: number | null; cust: string; contact?: string; term: string; monthly: number; first_year: number; pct: number; free: number; status: string; expires_at?: string; created_at: string; link?: string | null };
type Line = { id: number; c: string; w: string; s: 'paid' | 'ready' | 'hold' | 'claw' | 'wait'; a: number; d: string; kind: string; created_at: string; rep_id: number };
type Visit = { id: number; biz: string; city: string; visit_at: string; pct: number; status: string; mine: boolean };

const num = (v: unknown) => (typeof v === 'number' ? v : Number(v) || 0);
/** The rep's commission % for a deal, worked out the same way as oenod.com (fixed % from HQ, else the month's tier). */
export function repRate(d: SalesMe, term: string) {
  const R = d.rules || {};
  const tier = d.me.mrr >= num(R.t3at) && num(R.t3at) > 0 ? num(R.t3) : d.me.mrr >= num(R.t2at) && num(R.t2at) > 0 ? num(R.t2) : num(R.t1);
  const base = d.me.rate_pct != null ? d.me.rate_pct : tier || 20;
  return base + (term === 'yp' ? num(R.yearBonus) : 0);
}
const TERM: Record<string, string> = { m: 'Monthly', y: 'Yearly, paid monthly', yp: 'Yearly, paid upfront' };
const STATUS: Record<string, [string, 'good' | 'warn' | 'bad' | 'info' | 'plain']> = {
  pending: ['Waiting for approval', 'warn'], approved: ['Sent to the customer', 'info'], opened: ['Customer opened it', 'info'],
  signed: ['Signed, waiting for payment', 'good'], paid: ['Paid', 'good'], lost: ['Lost', 'bad'], declined: ['Not approved', 'bad'],
};
const OPEN = (s: string) => !['lost', 'paid', 'declined'].includes(s);

const TOOLS: [IconName, string, string, string][] = [
  ['pin', 'Add a business', 'Plan a visit with real research', '/sales-team?tab=visits'],
  ['cash', 'New quote', 'Live prices and what you earn', '/sales-team?tab=quote'],
  ['doc', 'Contracts', 'Monthly, yearly, pilot', '/sales-team?tab=library'],
  ['briefcase', 'Deals & invoices', 'Sent, signed and paid', '/sales-team?tab=deals'],
  ['video', 'Feature videos', 'Short videos to show', '/sales-team?tab=kit'],
  ['calendar', 'My visits', 'Every visit and its checklist', '/sales-team?tab=visits'],
  ['wallet', 'My money', 'Commission and pay days', '/sales-team?tab=money'],
  ['qr', 'My ID card', 'Show it at every visit', '/sales-team?tab=id'],
];

/** Is the signed-in person on OENOD's sales team? (null while unknown, false when not). Cached, so Home knows at once. */
export function useSalesMe() {
  return useLoad<SalesMe | null>(() => get<SalesMe>('/api/sls1/me').catch(() => null), [], 'sls1.me');
}

export function SalesBody({ d, home }: { d: ReturnType<typeof useSalesMe>; home?: boolean }) {
  const x = d.data;
  const v = useLoad<{ visits: Visit[] } | null>(() => (x?.signed ? get<{ visits: Visit[] }>('/api/sls1/visits').catch(() => null) : Promise.resolve(null)), [!!x?.signed], 'sls1.visits');
  const { width } = useWindowDimensions();
  const cols = width >= 700 ? 4 : 2;
  const tileW = Math.floor((Math.min(width, 760) - 32 - 12 * (cols - 1)) / cols) - 1;
  const open = (path: string, title: string) => { Haptics.selectionAsync().catch(() => {}); openTool(path, title); };

  const mine = useMemo(() => (x?.quotes || []).filter((q) => q.rep_id === x?.me.id), [x]);
  const deals = useMemo(() => mine.filter((q) => OPEN(q.status)), [mine]);
  const waitTotal = (x?.lines || []).filter((l) => l.s === 'wait' && l.rep_id === x?.me.id).reduce((s, l) => s + l.a, 0);
  const pipeline = x ? deals.reduce((s, q) => s + (q.first_year * repRate(x, q.term)) / 100, 0) : 0;
  const recent = (x?.lines || []).filter((l) => l.s !== 'wait' && l.rep_id === x?.me.id).slice(0, 6);
  const today = new Date().toISOString().slice(0, 10);
  const visits = (v.data?.visits || []).filter((a) => a.mine && a.status === 'open').sort((a, b) => (a.visit_at || '9').localeCompare(b.visit_at || '9')).slice(0, 5);
  const b = x?.me.balances;
  const roleName = x ? ({ rep: t('Sales representative'), lead: t('City team lead'), mgr: t('Sales manager') } as const)[x.me.role] : '';

  const wem = x?.me.wem || null;
  const openMail = () => { Haptics.selectionAsync().catch(() => {}); if (x?.me.wmail) { router.push('/mail' as any); return; } WebBrowser.openBrowserAsync('https://webmail.oenod.com').catch(() => Linking.openURL('https://webmail.oenod.com')); };
  const phoneSetup = async () => {
    Haptics.selectionAsync().catch(() => {});
    try {
      const r = await post<{ url?: string }>('/api/sls1/me/workmail/phone', {});
      if (r?.url) Linking.openURL(r.url); else throw new Error('');
    } catch { Alert.alert(t('Set up on my phone'), t('Please try again in a minute.')); }
  };

  const shareLink = () => { if (x?.rep_link) Share.share({ message: x.rep_link }).catch(() => {}); };

  return (
    <ToolPage title={t('OENOD Sales')} sub={x ? [x.me.cardName || x.me.n, roleName, x.me.a].filter(Boolean).join(' · ') : t('Your deals, your money, your tools')}
      right="plus" rightLabel={t('New quote')} onRight={() => open('/sales-team?tab=quote', t('New quote'))} refreshing={d.refreshing} onRefresh={() => { d.refresh(); v.reload(); }} foot noBack={home}>
      <State loading={d.loading && !x} error={!x && !d.loading ? (d.error || t('This account is not part of the OENOD sales team.')) : null} onRetry={d.reload} />
      {x && !x.signed ? (
        <Card title={t('Sign your 2 agreements to start')}>
          <Item left={<Dot icon="doc" tone="warn" />} title={t('Sales agreement + brand agreement')} sub={t('It takes about 5 minutes. Your tools open right after.')} onPress={() => open('/sales-team', t('Agreements'))} right="›" />
        </Card>
      ) : null}
      {x && x.signed ? (
        <>
          <Hero id="slsh" label={t('You can be paid')} value={money(b?.available ?? 0, 2)}
            note={pipeline > 0 ? t('{m} more from the deals you are working on now', { m: money(pipeline) }) : t('Send a quote to start earning')} noteGood={pipeline > 0}
            stats={[[t('On hold (30 days)'), money(b?.pending ?? 0)], [t('Waiting on customers'), money(waitTotal)], [t('Paid this year'), money(b?.paid_year ?? 0)]]} />

          <StartHere name={(x.me.cardName || x.me.n).split(' ')[0]} />

          {/* Tools: big tiles, 4 across on a tablet. */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            {TOOLS.map(([icon, title, sub, path]) => (
              <Pressable key={title} onPress={() => open(path, title)} accessibilityRole="button" accessibilityLabel={title}
                style={({ pressed }) => [{ width: tileW, borderRadius: 22, padding: 16, gap: 10, backgroundColor: V.surf, borderWidth: 1, borderColor: V.line, opacity: pressed ? 0.75 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }, lift()]}>
                <View style={{ width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1A2FCF' }}><Icon name={icon} size={20} color="#FFFFFF" duo={false} /></View>
                <View style={{ gap: 2 }}>
                  <Text style={{ color: V.ink, fontSize: 15.5, fontWeight: '700' }} numberOfLines={1}>{t(title)}</Text>
                  <Text style={{ color: V.mute, fontSize: 12.5 }} numberOfLines={2}>{t(sub)}</Text>
                </View>
              </Pressable>
            ))}
          </View>

          <VideoShelf />

          {wem ? (
            <Card title={t('My OENOD email')}>
              <Item left={<Dot icon="mail" tone="nv" />} title={wem} sub={t('Your work email. Use it for every customer.')} />
              <Item left={<Dot icon="globe" tone="dk" />} title={t('Open my inbox')} sub={t('Read and send OENOD email right here')} onPress={openMail} right="›" />
              <Item left={<Dot icon="phone" tone="dk" />} title={t('Set up on my phone')} sub={t('Adds it to the Mail app on iPhone or Android, step by step')} onPress={phoneSetup} right="›" />
            </Card>
          ) : null}

          <Card title={t('Deals you are working on')} right={mine.length ? t('All deals') : undefined} onRight={() => open('/sales-team?tab=deals', t('Deals & invoices'))}>
            {deals.length ? deals.slice(0, 12).map((q) => {
              const rate = repRate(x, q.term);
              const earn = (q.first_year * rate) / 100;
              const [st, tone] = STATUS[q.status] || [q.status, 'plain'];
              return (
                <Item key={q.id} left={<Dot icon="briefcase" tone={q.status === 'signed' ? 'good' : 'nv'} />} title={q.cust || t('New business')}
                  sub={`${t(TERM[q.term] || q.term)} · ${money(q.monthly)}/${t('mo')}${q.pct ? ` · ${q.pct}% ${t('off')}` : ''}${q.expires_at && OPEN(q.status) ? ` · ${t('Valid to {d}', { d: date(q.expires_at) })}` : ''}`}
                  tag={<Tag text={t(st)} tone={tone} />}
                  right={t('You earn {m}', { m: money(earn) })} rightSub={`${Math.round(rate * 10) / 10}% · ${t('first year')}`}
                  onPress={() => open('/sales-team?tab=deals', q.cust || t('Deal'))} />
              );
            }) : <None icon="briefcase" title={t('No open deals yet')} sub={t('Tap New quote to price a business. You see what you earn before you send it.')} />}
          </Card>

          <Card title={t('My visits')} right={t('Plan a visit')} onRight={() => open('/sales-team?tab=visits', t('My visits'))}>
            {visits.length ? visits.map((a) => (
              <Item key={a.id} left={<Dot icon="pin" tone={a.visit_at?.startsWith(today) ? 'good' : 'dk'} />} title={a.biz}
                sub={[a.visit_at ? (a.visit_at.startsWith(today) ? t('Today {t}', { t: a.visit_at.slice(11, 16) }) : date(a.visit_at.slice(0, 10))) : t('No time set'), a.city].filter(Boolean).join(' · ')}
                right={`${a.pct}%`} rightSub={t('of the checklist')} onPress={() => open(`/sales-team?tab=visits&visit=${a.id}`, a.biz)} />
            )) : <None icon="pin" title={t('No visits planned')} sub={t('Add a business and OENOD researches it for you before you go.')} />}
          </Card>

          {recent.length ? (
            <Card title={t('My commission')} right={t('My money')} onRight={() => open('/sales-team?tab=money', t('My money'))}>
              {recent.map((l) => (
                <Item key={l.id} left={<Dot icon="cash" tone={l.a < 0 ? 'bad' : l.s === 'paid' ? 'good' : 'dk'} />} title={l.c} sub={l.w}
                  right={money(l.a, 2)} rightSub={l.s === 'hold' ? l.d : l.s === 'ready' ? t('Ready to pay') : l.s === 'paid' ? t('Paid') : l.s === 'claw' ? t('Taken back') : ''} />
              ))}
            </Card>
          ) : null}

          {x.rep_link ? (
            <Pressable onPress={shareLink} accessibilityRole="button" accessibilityLabel={t('Share my sign-up link')}
              style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 22, padding: 16, backgroundColor: '#000C58', opacity: pressed ? 0.85 : 1 }, lift()]}>
              <Icon name="link" size={20} color="#FFFFFF" duo={false} />
              <View style={{ flex: 1 }}>
                <Text style={[FH, { color: '#FFFFFF', fontSize: 15.5 }]}>{t('Share my sign-up link')}</Text>
                <Text style={{ color: '#B9C4FF', fontSize: 12.5 }} numberOfLines={1}>{t('Businesses that join from it are yours')}</Text>
              </View>
              <Icon name="send" size={18} color="#FFFFFF" duo={false} />
            </Pressable>
          ) : null}
        </>
      ) : null}
    </ToolPage>
  );
}
