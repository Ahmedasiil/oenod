// 5.1 Email marketing, built into the app (owners and managers): your email club's numbers, ask Ava to write an email,
// see it exactly as customers will, send a test to yourself, send it now or later, follow each campaign and add people.
// Same data as #/email-marketing (GET /api/emk1 ...). Templates gallery, poster and settings stay on the website.
import React, { useState } from 'react';
import { Share, Switch, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { WebView } from 'react-native-webview';
import { get, post } from '../lib/api';
import { useLoad } from '../lib/useLoad';
import { money } from '../lib/format';
import { t } from '../lib/i18n';
import { V } from '../ui/M6';
import { campTag, pct } from '../ui/Club';
import { Btn, Card, Chips, Hero, In, Item, None, Search, Sheet, State, Tag, ToolPage, oops, sure } from '../ui/T1';

type Seg = { k: string; label: string; n: number };
type Content = { tpl: string; theme: string; subject: string; preheader: string; headline: string; body: string; cta: string; link_url: string; code: string; [k: string]: unknown };
type Draft = { name: string; segment: string; when: string; content: Content };
type Camp = { id: number; name: string; subject: string; tpl_label: string; segment_label: string; status: string; note: string | null; n_target: number; send_at: string | null; sent_at: string | null;
  stats: { n?: number; sent?: number; op?: number; opened?: number; cl?: number; clicked?: number; un?: number; bad?: number; [k: string]: number | undefined };
  sales?: number; buyers?: number; html?: string };
type Home = {
  company: { name: string }; join_url: string;
  ready: { from: string; own_domain: boolean; cap: number; used: number; ai: boolean };
  segs: Seg[]; camps: Camp[]; chat: { id: number; role: 'owner' | 'ava'; text: string; draft: Draft | null }[]; me_email: string;
  tpls: { k: string; label: string; desc: string }[];
  stats: { subs: number; new30: number; unsubs30: number; sent: number; opened: number; clicked: number; open_rate: number | null; click_rate: number | null; sales: number; buyers: number };
};
type Sub = { id: number; first_name: string; email: string; status: string; joined: string };
type Tab = 'home' | 'ava' | 'camps' | 'people';

const n = (s: Camp['stats'], ...k: string[]) => { for (const x of k) if (typeof s[x] === 'number') return s[x] as number; return 0; };

export default function EmailClub() {
  const [tab, setTab] = useState<Tab>('home');
  const h = useLoad(() => get<Home>('/api/emk1'), [], 'emk1');
  const x = h.data;
  const [ask, setAsk] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [html, setHtml] = useState<string | null>(null);
  const [people, setPeople] = useState(0);
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [okBox, setOkBox] = useState(false);
  const [testTo, setTestTo] = useState('');
  const [open, setOpen] = useState<number | null>(null);
  const [q, setQ] = useState('');
  const [add, setAdd] = useState(false);
  const [nw, setNw] = useState({ first_name: '', email: '', how: '', consent: false });
  const subs = useLoad(() => (tab === 'people' ? get<{ subs: Sub[]; counts: { active: number; unsub?: number; stopped?: number } }>(`/api/emk1/subs?q=${encodeURIComponent(q)}`) : Promise.resolve(null)), [tab, q]);
  const camp = useLoad(() => (open ? get<{ camp: Camp }>(`/api/emk1/campaigns/${open}`) : Promise.resolve(null)), [open]);

  const run = async (k: string, fn: () => Promise<void>) => { if (busy) return; setBusy(k); try { await fn(); } catch (e) { oops(e); } finally { setBusy(null); } };
  const render = async (d: Draft) => { const r = await post<{ html: string; people: number }>('/api/emk1/render', { content: d.content, segment: d.segment }); setHtml(r.html); setPeople(r.people); };
  const use = (d: Draft) => run('ava', async () => { setDraft(d); setOkBox(false); await render(d); });
  const askAva = () => run('ava', async () => {
    const r = await post<{ reply: string; draft: Draft; people: number }>('/api/emk1/ava', { text: ask.trim(), draft });
    setReply(r.reply); setDraft(r.draft); setPeople(r.people); setAsk(''); setOkBox(false); await render(r.draft);
  });
  const save = (action: 'draft' | 'send' | 'schedule') => run(action, async () => {
    if (!draft) return;
    const r = await post<{ camp: Camp & { note?: string } }>('/api/emk1/campaigns', { name: draft.name, segment: draft.segment, content: draft.content, action, ava: 1, confirm: okBox ? 1 : 0, send_at: action === 'schedule' ? draft.when.replace(' ', 'T') : undefined });
    sure(action === 'draft' ? t('Saved') : action === 'send' ? t('Sending now') : t('Scheduled'), r.camp.note || (action === 'draft' ? t('Your draft is in Campaigns.') : t('{n} people will get it. Follow it in Campaigns.', { n: people || r.camp.n_target })), t('OK'), () => {});
    setDraft(null); setHtml(null); setReply(''); h.refresh(); setTab('camps');
  });
  const sendNow = () => sure(t('Send this email now?'), t('It goes to {n} people in "{g}".', { n: people, g: x?.segs.find((s) => s.k === draft?.segment)?.label || '' }), t('Send'), () => save('send'));
  const test = () => run('test', async () => { await post('/api/emk1/test', { to: testTo || x?.me_email, content: draft?.content }); sure(t('Test sent'), t('Check {e}.', { e: testTo || x?.me_email || '' }), t('OK'), () => {}); });
  const addSub = () => run('add', async () => { await post('/api/emk1/subs', nw); setAdd(false); setNw({ first_name: '', email: '', how: '', consent: false }); subs.refresh(); h.refresh(); });
  const web = (p: string) => router.push({ pathname: '/web', params: { path: '/email-marketing' + (p ? '?tab=' + p.slice(1) : ''), title: t('Email marketing') } });
  const setC = (k: keyof Content, v: string) => draft && setDraft({ ...draft, content: { ...draft.content, [k]: v } });
  const c = camp.data?.camp;

  return (
    <ToolPage title={t('Email marketing')} sub={t('Your email club')} refreshing={h.refreshing} onRefresh={h.refresh}>
      {x ? <Hero id="emh" label={t('People in your email club')} value={String(x.stats.subs)} note={t('+{n} joined in 30 days', { n: x.stats.new30 })} noteGood={x.stats.new30 > 0}
        stats={[[t('Opened'), pct(x.stats.open_rate)], [t('Clicked'), pct(x.stats.click_rate)], [t('Sales after'), money(x.stats.sales)]]} /> : null}
      <State loading={h.loading && !x} error={!x ? h.error : null} onRetry={h.reload} />
      {x ? <Chips<Tab> value={tab} onChange={setTab} items={[['home', t('Overview')], ['ava', t('Write with Ava')], ['camps', t('Campaigns'), x.camps.length], ['people', t('People')]]} /> : null}

      {x && tab === 'home' ? (
        <>
          <Card title={t('This month')}>
            <Item title={t('Emails used')} sub={t('{a} of {b}', { a: x.ready.used, b: x.ready.cap })} right={`${Math.max(0, x.ready.cap - x.ready.used)} ${t('left')}`} />
            <Item title={t('Sent in 30 days')} right={String(x.stats.sent)} />
            <Item title={t('People who bought after an email')} right={`${x.stats.buyers} · ${money(x.stats.sales)}`} />
            <Item title={t('Unsubscribed')} right={String(x.stats.unsubs30)} />
            <Item title={t('Sent from')} sub={x.ready.from} tag={x.ready.own_domain ? <Tag text={t('Your domain')} tone="good" /> : undefined} />
          </Card>
          <Card title={t('Grow your club')}>
            <Item title={t('Share your join link')} sub={x.join_url} right={t('Share')} onPress={() => Share.share({ message: t('Join {b} email club: {u}', { b: x.company.name, u: x.join_url }) })} />
            <Item title={t('Print the QR poster')} sub={t('Customers scan it at the counter')} right={t('Open')} onPress={() => web('/poster')} />
            <Item title={t('All 12 designs and settings')} right={t('Open')} onPress={() => web('/templates')} />
          </Card>
          <Btn text={t('Write an email with Ava')} icon="spark" kind="blue" onPress={() => setTab('ava')} />
        </>
      ) : null}

      {x && tab === 'ava' ? (
        <>
          <Card title={t('Tell Ava what to send')}>
            <TextInput value={ask} onChangeText={setAsk} multiline maxLength={1000} placeholder={t('For example: a holiday menu email with 15% off for regulars')} placeholderTextColor={V.mute}
              style={{ minHeight: 80, borderRadius: 14, borderWidth: 1, borderColor: V.line, backgroundColor: V.surf, color: V.ink, padding: 12, fontSize: 15, textAlignVertical: 'top' }} />
            <View style={{ height: 10 }} />
            <Btn text={draft ? t('Change it') : t('Write it')} icon="spark" kind="blue" busy={busy === 'ava'} disabled={ask.trim().length < 2} onPress={askAva} />
          </Card>
          {reply ? <Text style={{ color: V.mute, fontSize: 14, lineHeight: 20 }}>{reply}</Text> : null}
          {draft ? (
            <Card title={t('Your email')}>
              <In label={t('Subject')} value={draft.content.subject} onChangeText={(v) => setC('subject', v)} />
              <In label={t('Headline')} value={draft.content.headline} onChangeText={(v) => setC('headline', v)} />
              <Btn text={t('Update the preview')} kind="dark" busy={busy === 'pv'} onPress={() => run('pv', () => render(draft))} />
              {html ? (
                <View style={{ height: 520, borderRadius: 14, overflow: 'hidden', borderWidth: 1, borderColor: V.line, marginTop: 10 }}>
                  <WebView originWhitelist={['*']} source={{ html }} javaScriptEnabled={false} scalesPageToFit nestedScrollEnabled setSupportMultipleWindows={false} onShouldStartLoadWithRequest={(r) => r.url === 'about:blank' || r.url.startsWith('data:')} />
                </View>
              ) : null}
              <Text style={{ color: V.ink, fontSize: 14, fontWeight: '700', marginTop: 12 }}>{t('Who gets it')}</Text>
              <View style={{ gap: 6, marginTop: 6 }}>
                {x.segs.filter((s) => s.n > 0 || s.k === 'all').map((s) => (
                  <Item key={s.k} title={s.label} right={String(s.n)} tag={draft.segment === s.k ? <Tag text={t('Picked')} tone="good" /> : undefined} onPress={() => { setDraft({ ...draft, segment: s.k }); setPeople(s.n); }} />
                ))}
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 }}>
                <Switch value={okBox} onValueChange={setOkBox} accessibilityLabel={t('Everyone in this group agreed to get emails')} />
                <Text style={{ flex: 1, color: V.ink, fontSize: 13.5 }}>{t('Everyone in this group agreed to get emails from us')}</Text>
              </View>
              <View style={{ gap: 8, marginTop: 12 }}>
                <In label={t('Test to my email')} value={testTo} onChangeText={setTestTo} placeholder={x.me_email} keyboardType="email-address" autoCapitalize="none" />
                <Btn text={t('Send me a test')} icon="mail" kind="dark" busy={busy === 'test'} onPress={test} />
                <Btn text={t('Send now')} icon="send" kind="blue" busy={busy === 'send'} disabled={!okBox} onPress={sendNow} />
                {draft.when && draft.when !== 'now' ? <Btn text={t('Schedule for {w}', { w: draft.when })} icon="clock" kind="dark" busy={busy === 'schedule'} disabled={!okBox} onPress={() => save('schedule')} /> : null}
                <Btn text={t('Save as draft')} busy={busy === 'draft'} onPress={() => save('draft')} />
              </View>
            </Card>
          ) : null}
          {!draft && x.chat.length ? (
            <Card title={t('Earlier with Ava')}>
              {x.chat.slice(-6).map((m) => <Item key={m.id} title={m.role === 'owner' ? t('You') : t('Ava')} sub={m.text} right={m.draft ? t('Use') : undefined} onPress={m.draft ? () => use(m.draft!) : undefined} />)}
            </Card>
          ) : null}
        </>
      ) : null}

      {x && tab === 'camps' ? (
        <Card>
          {x.camps.length ? x.camps.map((cp) => <Item key={cp.id} title={cp.subject || cp.name} sub={[cp.tpl_label, cp.segment_label, cp.sent_at || cp.send_at].filter(Boolean).join(' · ')}
            right={n(cp.stats, 'sent') ? t('{a} sent · {b} opened', { a: n(cp.stats, 'sent'), b: n(cp.stats, 'opened', 'op') }) : undefined} tag={campTag(cp.status)} onPress={() => setOpen(cp.id)} />)
            : <None icon="mail" title={t('No campaigns yet')} sub={t('Ask Ava to write your first email.')} />}
        </Card>
      ) : null}

      {x && tab === 'people' ? (
        <>
          <Search value={q} onChange={setQ} placeholder={t('Find by name or email')} />
          <State loading={subs.loading && !subs.data} error={!subs.data ? subs.error : null} onRetry={subs.reload} />
          {subs.data ? (
            <Card title={t('{a} in the club', { a: subs.data.counts.active })}>
              {subs.data.subs.length ? subs.data.subs.slice(0, 200).map((s) => <Item key={s.id} title={s.first_name || s.email} sub={[s.first_name ? s.email : '', t('Joined {d}', { d: s.joined })].filter(Boolean).join(' · ')} />)
                : <None icon="users" title={t('Nobody yet')} sub={t('Share your join link or print the QR poster.')} />}
            </Card>
          ) : null}
          <Btn text={t('Add someone who agreed')} icon="plus" kind="dark" onPress={() => setAdd(true)} />
        </>
      ) : null}

      <Sheet open={!!open} title={c?.subject || c?.name || t('Campaign')} onClose={() => setOpen(null)}>
        <State loading={camp.loading && !c} error={!c ? camp.error : null} onRetry={camp.reload} />
        {c ? (
          <>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>{campTag(c.status)}<Text style={{ color: V.mute, fontSize: 13 }}>{c.segment_label}</Text></View>
            <Card>
              <Item title={t('Sent')} right={String(n(c.stats, 'sent'))} />
              <Item title={t('Opened')} right={String(n(c.stats, 'opened', 'op'))} />
              <Item title={t('Clicked')} right={String(n(c.stats, 'clicked', 'cl'))} />
              <Item title={t('Bought within 7 days')} right={`${c.buyers ?? 0} · ${money(c.sales ?? 0)}`} />
              <Item title={t('Unsubscribed')} right={String(n(c.stats, 'unsubs', 'un'))} />
            </Card>
            {c.note ? <Text style={{ color: V.mute, fontSize: 13 }}>{c.note}</Text> : null}
            {['scheduled', 'sending', 'held'].includes(c.status) ? <Btn text={t('Stop this campaign')} kind="red" busy={busy === 'stop'}
              onPress={() => sure(t('Stop this campaign?'), t('Emails that have not gone out yet will not be sent.'), t('Stop'), () => run('stop', async () => { await post(`/api/emk1/campaigns/${c.id}/cancel`, {}); camp.refresh(); h.refresh(); }), true)} /> : null}
          </>
        ) : null}
      </Sheet>

      <Sheet open={add} title={t('Add someone who agreed')} onClose={() => setAdd(false)}>
        <In label={t('First name')} value={nw.first_name} onChangeText={(v) => setNw({ ...nw, first_name: v })} />
        <In label={t('Email')} value={nw.email} onChangeText={(v) => setNw({ ...nw, email: v })} keyboardType="email-address" autoCapitalize="none" />
        <In label={t('How did they agree?')} value={nw.how} onChangeText={(v) => setNw({ ...nw, how: v })} placeholder={t('For example: signed our paper form today')} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Switch value={nw.consent} onValueChange={(v) => setNw({ ...nw, consent: v })} accessibilityLabel={t('This person agreed to get emails')} />
          <Text style={{ flex: 1, color: V.ink, fontSize: 13.5 }}>{t('This person agreed to get marketing emails from us')}</Text>
        </View>
        <Btn text={t('Add to the club')} icon="plus" kind="blue" busy={busy === 'add'} disabled={!nw.consent || !nw.email.trim() || !nw.how.trim()} onPress={addSub} />
      </Sheet>
    </ToolPage>
  );
}
