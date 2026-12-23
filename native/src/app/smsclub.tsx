// 5.1 Text marketing, built into the app (owners and managers): your text club's numbers, ask Ava to write a text,
// send a test to your phone, send it now or later, follow each campaign, and add people who agreed in person.
// Same data as #/sms-marketing (GET /api/smk1 ...). The QR poster, settings and CSV import stay on the website.
import React, { useState } from 'react';
import { Share, Switch, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { get, post } from '../lib/api';
import { useLoad } from '../lib/useLoad';
import { money } from '../lib/format';
import { t } from '../lib/i18n';
import { V } from '../ui/M6';
import { campTag, pct } from '../ui/Club';
import { Btn, Card, Chips, Hero, In, Item, None, Search, Sheet, State, Tag, ToolPage, oops, sure } from '../ui/T1';

type Seg = { k: string; label: string; n: number };
type Camp = { id: number; name: string; body: string; segment_label: string; status: string; note: string | null; made_by: string; n_target: number; send_at: string | null; sent_at: string | null;
  stats: { n: number; sent: number; dl: number; bad: number; cl: number; taps: number; stops: number; q: number };
  sales?: number; buyers?: number; replies?: number; text_example?: string; people?: { name: string; phone: string; status: string; clicks: number; sent: string | null; clicked: string | null }[] };
type Draft = { name: string; body: string; segment: string; link_url: string; code: string; when: string };
type Home = {
  company: { name: string }; join_url: string;
  ready: { line: boolean; line_number: string | null; cap: number; used: number; ai: boolean };
  segs: Seg[]; camps: Camp[]; chat: { id: number; role: 'owner' | 'ava'; text: string; draft: Draft | null }[]; me_phone: string;
  stats: { subs: number; new30: number; stops30: number; sent: number; delivered: number; clicked: number; dl_rate: number | null; click_rate: number | null; sales: number; buyers: number };
};
type Sub = { id: number; first_name: string; phone: string; email: string; status: string; source: string; joined: string; texts: number; taps: number };
type Tab = 'home' | 'ava' | 'camps' | 'people';


export default function SmsClub() {
  const [tab, setTab] = useState<Tab>('home');
  const h = useLoad(() => get<Home>('/api/smk1'), [], 'smk1');
  const x = h.data;
  const [ask, setAsk] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [pv, setPv] = useState<{ text: string; chars: number; segs: number; people: number } | null>(null);
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [okBox, setOkBox] = useState(false);
  const [testTo, setTestTo] = useState('');
  const [open, setOpen] = useState<number | null>(null);
  const [q, setQ] = useState('');
  const [add, setAdd] = useState(false);
  const [nw, setNw] = useState({ first_name: '', phone: '', how: '', consent: false });
  const subs = useLoad(() => (tab === 'people' ? get<{ subs: Sub[]; counts: { active: number; stopped: number } }>(`/api/smk1/subs?q=${encodeURIComponent(q)}`) : Promise.resolve(null)), [tab, q]);
  const camp = useLoad(() => (open ? get<{ camp: Camp }>(`/api/smk1/campaigns/${open}`) : Promise.resolve(null)), [open]);

  const run = async (k: string, fn: () => Promise<void>) => { if (busy) return; setBusy(k); try { await fn(); } catch (e) { oops(e); } finally { setBusy(null); } };
  const askAva = () => run('ava', async () => {
    const r = await post<{ reply: string; draft: Draft; preview: { text: string; chars: number; segs: number; people: number } }>('/api/smk1/ava', { text: ask.trim(), draft });
    setReply(r.reply); setDraft(r.draft); setPv(r.preview); setAsk(''); setOkBox(false);
  });
  const save = (action: 'draft' | 'send' | 'schedule') => run(action, async () => {
    if (!draft) return;
    const r = await post<{ camp: Camp & { note?: string } }>('/api/smk1/campaigns', { ...draft, action, ava: 1, confirm: okBox ? 1 : 0, send_at: action === 'schedule' ? draft.when.replace(' ', 'T') : undefined });
    sure(action === 'draft' ? t('Saved') : action === 'send' ? t('Sending now') : t('Scheduled'), r.camp.note || (action === 'draft' ? t('Your draft is in Campaigns.') : t('{n} people will get it. Follow it in Campaigns.', { n: pv?.people ?? r.camp.n_target })), t('OK'), () => {});
    setDraft(null); setPv(null); setReply(''); h.refresh(); setTab('camps');
  });
  const sendNow = () => sure(t('Send this text now?'), t('It goes to {n} people in "{g}". Texts only go out between 9 AM and 8 PM.', { n: pv?.people ?? 0, g: x?.segs.find((s) => s.k === draft?.segment)?.label || '' }), t('Send'), () => save('send'));
  const test = () => run('test', async () => { const r = await post<{ to: string }>('/api/smk1/test', { to: testTo || x?.me_phone, body: draft?.body, link_url: draft?.link_url, code: draft?.code }); sure(t('Test sent'), t('Sent to {p}.', { p: r.to }), t('OK'), () => {}); });
  const addSub = () => run('add', async () => { await post('/api/smk1/subs', nw); setAdd(false); setNw({ first_name: '', phone: '', how: '', consent: false }); subs.refresh(); h.refresh(); });
  const web = (p: string) => router.push({ pathname: '/web', params: { path: '/sms-marketing' + (p ? '?tab=' + p.slice(1) : ''), title: t('Text marketing') } });
  const c = camp.data?.camp;

  return (
    <ToolPage title={t('Text marketing')} sub={t('Your text club')} refreshing={h.refreshing} onRefresh={h.refresh}>
      {x ? <Hero id="smh" label={t('People in your text club')} value={String(x.stats.subs)} note={t('+{n} joined in 30 days', { n: x.stats.new30 })} noteGood={x.stats.new30 > 0}
        stats={[[t('Delivered'), pct(x.stats.dl_rate)], [t('Tapped'), pct(x.stats.click_rate)], [t('Sales after'), money(x.stats.sales)]]} /> : null}
      <State loading={h.loading && !x} error={!x ? h.error : null} onRetry={h.reload} />
      {x ? <Chips<Tab> value={tab} onChange={setTab} items={[['home', t('Overview')], ['ava', t('Write with Ava')], ['camps', t('Campaigns'), x.camps.length], ['people', t('People')]]} /> : null}

      {x && tab === 'home' ? (
        <>
          {!x.ready.line ? <Card title={t('Before you send')}><Item title={t('Connect your Business Phone line')} sub={t('Texts go out from your own business number.')} tag={<Tag text={t('Needed')} tone="warn" />} onPress={() => router.navigate('/calls' as any)} /></Card> : null}
          <Card title={t('This month')}>
            <Item title={t('Texts used')} sub={t('{a} of {b}', { a: x.ready.used, b: x.ready.cap })} right={`${Math.max(0, x.ready.cap - x.ready.used)} ${t('left')}`} />
            <Item title={t('Sent in 30 days')} right={String(x.stats.sent)} />
            <Item title={t('People who bought after a text')} right={`${x.stats.buyers} · ${money(x.stats.sales)}`} />
            <Item title={t('Left the club (STOP)')} right={String(x.stats.stops30)} />
          </Card>
          <Card title={t('Grow your club')}>
            <Item title={t('Share your join link')} sub={x.join_url} right={t('Share')} onPress={() => Share.share({ message: t('Join {b} text club: {u}', { b: x.company.name, u: x.join_url }) })} />
            <Item title={t('Print the QR poster')} sub={t('Customers scan it at the counter')} right={t('Open')} onPress={() => web('/poster')} />
            <Item title={t('Settings and import')} right={t('Open')} onPress={() => web('/settings')} />
          </Card>
          <Btn text={t('Write a text with Ava')} icon="spark" kind="blue" onPress={() => setTab('ava')} />
        </>
      ) : null}

      {x && tab === 'ava' ? (
        <>
          <Card title={t('Tell Ava what to send')}>
            <TextInput value={ask} onChangeText={setAsk} multiline maxLength={1000} placeholder={t('For example: 20% off lattes this Friday for everyone')} placeholderTextColor={V.mute}
              style={{ minHeight: 80, borderRadius: 14, borderWidth: 1, borderColor: V.line, backgroundColor: V.surf, color: V.ink, padding: 12, fontSize: 15, textAlignVertical: 'top' }} />
            <View style={{ height: 10 }} />
            <Btn text={draft ? t('Change it') : t('Write it')} icon="spark" kind="blue" busy={busy === 'ava'} disabled={ask.trim().length < 2} onPress={askAva} />
          </Card>
          {reply ? <Text style={{ color: V.mute, fontSize: 14, lineHeight: 20 }}>{reply}</Text> : null}
          {draft && pv ? (
            <Card title={t('Your text')}>
              <View style={{ alignSelf: 'flex-start', maxWidth: '92%', backgroundColor: '#E9EBF2', borderRadius: 18, borderBottomLeftRadius: 4, padding: 12 }}>
                <Text style={{ color: '#0B1220', fontSize: 15, lineHeight: 21 }}>{pv.text}</Text>
              </View>
              <Text style={{ color: V.mute, fontSize: 12, marginTop: 6 }}>{t('{c} characters · {s} text(s) each · {n} people', { c: pv.chars, s: pv.segs, n: pv.people })}</Text>
              <TextInput value={draft.body} onChangeText={(b) => setDraft({ ...draft, body: b })} multiline maxLength={600}
                style={{ marginTop: 10, minHeight: 70, borderRadius: 14, borderWidth: 1, borderColor: V.line, backgroundColor: V.surf, color: V.ink, padding: 12, fontSize: 14, textAlignVertical: 'top' }} />
              <Text style={{ color: V.ink, fontSize: 14, fontWeight: '700', marginTop: 12 }}>{t('Who gets it')}</Text>
              <View style={{ gap: 6, marginTop: 6 }}>
                {x.segs.filter((s) => s.n > 0 || s.k === 'all').map((s) => (
                  <Item key={s.k} title={s.label} right={String(s.n)} tag={draft.segment === s.k ? <Tag text={t('Picked')} tone="good" /> : undefined} onPress={() => { setDraft({ ...draft, segment: s.k }); setPv({ ...pv, people: s.n }); }} />
                ))}
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 }}>
                <Switch value={okBox} onValueChange={setOkBox} accessibilityLabel={t('Everyone in this group agreed to get texts')} />
                <Text style={{ flex: 1, color: V.ink, fontSize: 13.5 }}>{t('Everyone in this group agreed to get texts from us')}</Text>
              </View>
              <View style={{ gap: 8, marginTop: 12 }}>
                <In label={t('Test to my phone')} value={testTo} onChangeText={setTestTo} placeholder={x.me_phone || t('Your mobile number')} keyboardType="phone-pad" />
                <Btn text={t('Send me a test')} icon="phone" kind="dark" busy={busy === 'test'} onPress={test} />
                <Btn text={t('Send now')} icon="send" kind="blue" busy={busy === 'send'} disabled={!okBox || !x.ready.line} onPress={sendNow} />
                {draft.when && draft.when !== 'now' ? <Btn text={t('Schedule for {w}', { w: draft.when })} icon="clock" kind="dark" busy={busy === 'schedule'} disabled={!okBox || !x.ready.line} onPress={() => save('schedule')} /> : null}
                <Btn text={t('Save as draft')} busy={busy === 'draft'} onPress={() => save('draft')} />
              </View>
            </Card>
          ) : null}
          {!draft && x.chat.length ? (
            <Card title={t('Earlier with Ava')}>
              {x.chat.slice(-6).map((m) => <Item key={m.id} title={m.role === 'owner' ? t('You') : t('Ava')} sub={m.text} right={m.draft ? t('Use') : undefined}
                onPress={m.draft ? () => { setDraft(m.draft); setPv({ text: m.draft!.body, chars: m.draft!.body.length, segs: Math.ceil(m.draft!.body.length / 160), people: x.segs.find((s) => s.k === m.draft!.segment)?.n ?? 0 }); } : undefined} />)}
            </Card>
          ) : null}
        </>
      ) : null}

      {x && tab === 'camps' ? (
        <Card>
          {x.camps.length ? x.camps.map((cp) => <Item key={cp.id} title={cp.name} sub={[cp.segment_label, cp.sent_at || cp.send_at].filter(Boolean).join(' · ')}
            right={cp.stats.sent ? t('{a} sent · {b} taps', { a: cp.stats.sent, b: cp.stats.cl }) : undefined} tag={campTag(cp.status)} onPress={() => setOpen(cp.id)} />)
            : <None icon="send" title={t('No campaigns yet')} sub={t('Ask Ava to write your first text.')} />}
        </Card>
      ) : null}

      {x && tab === 'people' ? (
        <>
          <Search value={q} onChange={setQ} placeholder={t('Find by name or number')} />
          <State loading={subs.loading && !subs.data} error={!subs.data ? subs.error : null} onRetry={subs.reload} />
          {subs.data ? (
            <Card title={t('{a} in the club · {b} left', { a: subs.data.counts.active, b: subs.data.counts.stopped })}>
              {subs.data.subs.length ? subs.data.subs.slice(0, 200).map((s) => <Item key={s.id} title={s.first_name || s.phone} sub={[s.first_name ? s.phone : '', t('Joined {d}', { d: s.joined })].filter(Boolean).join(' · ')}
                right={t('{n} taps', { n: s.taps })} />) : <None icon="users" title={t('Nobody yet')} sub={t('Share your join link or print the QR poster.')} />}
            </Card>
          ) : null}
          <Btn text={t('Add someone who agreed')} icon="plus" kind="dark" onPress={() => setAdd(true)} />
        </>
      ) : null}

      <Sheet open={!!open} title={c?.name || t('Campaign')} onClose={() => setOpen(null)}>
        <State loading={camp.loading && !c} error={!c ? camp.error : null} onRetry={camp.reload} />
        {c ? (
          <>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>{campTag(c.status)}<Text style={{ color: V.mute, fontSize: 13 }}>{c.segment_label}</Text></View>
            {c.text_example ? <View style={{ backgroundColor: '#E9EBF2', borderRadius: 18, padding: 12 }}><Text style={{ color: '#0B1220', fontSize: 14.5, lineHeight: 20 }}>{c.text_example}</Text></View> : null}
            <Card>
              <Item title={t('Sent')} right={String(c.stats.sent)} />
              <Item title={t('Delivered')} right={String(c.stats.dl)} />
              <Item title={t('Tapped the link')} right={String(c.stats.cl)} />
              <Item title={t('Replied')} right={String(c.replies ?? 0)} />
              <Item title={t('Bought within 7 days')} right={`${c.buyers ?? 0} · ${money(c.sales ?? 0)}`} />
              <Item title={t('Left the club')} right={String(c.stats.stops)} />
            </Card>
            {c.note ? <Text style={{ color: V.mute, fontSize: 13 }}>{c.note}</Text> : null}
            {['scheduled', 'sending', 'held'].includes(c.status) ? <Btn text={t('Stop this campaign')} kind="red" busy={busy === 'stop'}
              onPress={() => sure(t('Stop this campaign?'), t('Texts that have not gone out yet will not be sent.'), t('Stop'), () => run('stop', async () => { await post(`/api/smk1/campaigns/${c.id}/cancel`, {}); camp.refresh(); h.refresh(); }), true)} /> : null}
            {c.people?.length ? <Card title={t('Who got it')}>{c.people.slice(0, 50).map((p, i) => <Item key={i} title={p.name} sub={[p.phone, p.clicked ? t('Tapped {d}', { d: p.clicked }) : p.sent].filter(Boolean).join(' · ')} tag={p.clicks ? <Tag text={t('Tapped')} tone="good" /> : undefined} />)}</Card> : null}
          </>
        ) : null}
      </Sheet>

      <Sheet open={add} title={t('Add someone who agreed')} onClose={() => setAdd(false)}>
        <In label={t('First name')} value={nw.first_name} onChangeText={(v) => setNw({ ...nw, first_name: v })} />
        <In label={t('Mobile number')} value={nw.phone} onChangeText={(v) => setNw({ ...nw, phone: v })} keyboardType="phone-pad" />
        <In label={t('How did they agree?')} value={nw.how} onChangeText={(v) => setNw({ ...nw, how: v })} placeholder={t('For example: signed our paper form today')} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Switch value={nw.consent} onValueChange={(v) => setNw({ ...nw, consent: v })} accessibilityLabel={t('This person agreed to get texts')} />
          <Text style={{ flex: 1, color: V.ink, fontSize: 13.5 }}>{t('This person agreed to get marketing texts from us')}</Text>
        </View>
        <Btn text={t('Add to the club')} icon="plus" kind="blue" busy={busy === 'add'} disabled={!nw.consent || !nw.phone.trim() || !nw.how.trim()} onPress={addSub} />
      </Sheet>
    </ToolPage>
  );
}
