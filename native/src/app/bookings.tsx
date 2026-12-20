// 5.1 Online booking, built into the app (Online Booking Pro, obk3): the day's appointments with who, what and when,
// one tap for Here / Done / No-show / Running late, Check out (paid or invoice), Send deposit link, and the
// Business ID booking link to share. Everything else opens the full booking tools.
import React, { useState } from 'react';
import { Linking, Share, Text, View } from 'react-native';
import { get, post } from '../lib/api';
import { useLoad } from '../lib/useLoad';
import { money } from '../lib/format';
import { t } from '../lib/i18n';
import { openTool } from './web';
import { V } from '../ui/M6';
import { Btn, Card, Chips, Dot, Hero, In, Item, None, Sheet, State, Tag, ToolPage, oops, plusDays, sure, useBusy, ymd } from '../ui/T1';

type B = { id: number; name: string; phone: string; email: string; service: string; staff: string | null; date: string; start: string; end: string; minutes: number; status: string; price: number;
  note: string; late_min: number | null; code: string; confirmed: boolean; here: boolean; risk?: number };
type Day = { date: string; today: string; bookings: B[]; booked_pct: number };
type Home = { business_id: string; business_id_spaced: string; link: string; name: string };
const ST: Record<string, [string, 'good' | 'warn' | 'bad' | 'info' | 'plain']> = {
  requested: ['Asked, needs OK', 'warn'], booked: ['Booked', 'info'], confirmed: ['Confirmed', 'info'], on_the_way: ['On the way', 'info'],
  checked_in: ['Here now', 'good'], done: ['Done', 'good'], cancelled: ['Cancelled', 'bad'], no_show: ['No-show', 'bad'],
};
const live = (s: string) => ['booked', 'requested', 'confirmed', 'on_the_way', 'checked_in'].includes(s);
const ampm = (hm: string) => { const [h, m] = hm.split(':').map(Number); const d = new Date(); d.setHours(h, m, 0, 0); return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); };

export default function Bookings() {
  const [off, setOff] = useState(0);
  const day = plusDays(off);
  const d = useLoad(() => get<Day>(`/api/obk1/day?date=${day}`), [day], 'obk1.day');
  const h = useLoad(() => get<Home>('/api/obk3').catch(() => null), [], 'obk3.home');
  const [sel, setSel] = useState<B | null>(null);
  const [co, setCo] = useState<{ method: string; price: string; tip: string } | null>(null);
  const { busy, run } = useBusy();
  const x = d.data;
  const list = x?.bookings || [];
  const upcoming = list.filter((b) => live(b.status));
  const value = upcoming.reduce((s, b) => s + Number(b.price || 0), 0);
  const close = () => { setSel(null); setCo(null); };
  const setSt = (b: B, status: string, extra: object = {}) => run('s' + status, async () => { await post(`/api/obk1/bookings/${b.id}/status`, { status, tell: true, ...extra }); close(); d.reload(); });
  const checkout = (b: B, mode: 'paid' | 'invoice') => run('co' + mode, async () => {
    const body: any = { mode, price: Number(co?.price || b.price) || 0 };
    if (mode === 'paid') { body.method = co?.method || 'card'; body.tip = Number(co?.tip || 0) || 0; }
    await post(`/api/obk3/checkout/${b.id}`, body); close(); d.reload();
  });
  const deposit = (b: B) => run('dep', async () => {
    const r = await post<{ sent: boolean; url: string }>(`/api/obk3/paylink/${b.id}`, {});
    if (r.sent) sure(t('Deposit link sent'), t('{n} gets the link by text or email. The booking is held until they pay.', { n: b.name.split(' ')[0] }), t('OK'), () => {});
    else if (r.url) Share.share({ message: r.url }).catch(() => {});
  });
  const shareLink = () => { if (h.data?.link) Share.share({ message: `${t('Book with {n}', { n: h.data.name })}: ${h.data.link}` }).catch(() => {}); };
  const dayName = off === 0 ? t('Today') : off === 1 ? t('Tomorrow') : off === -1 ? t('Yesterday') : new Date(day + 'T12:00:00').toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' });

  return (
    <ToolPage title={t('Online booking')} sub={h.data ? t('Business ID {n}', { n: h.data.business_id_spaced }) : undefined} right="link" rightLabel={t('Share booking link')} onRight={shareLink}
      refreshing={d.refreshing} onRefresh={() => { d.refresh(); h.reload(); }}>
      <Hero id="bkh" label={dayName} value={String(upcoming.length)} note={upcoming.length ? t('{m} booked', { m: money(value) }) : t('No appointments yet')} noteGood={upcoming.length > 0}
        stats={[[t('Here now'), String(list.filter((b) => b.status === 'checked_in').length)], [t('Done'), String(list.filter((b) => b.status === 'done').length)], [t('Day booked'), `${x?.booked_pct ?? 0}%`]]} />
      <Chips<string> value={String(off)} onChange={(k) => setOff(Number(k))} items={[['-1', t('Yesterday')], ['0', t('Today')], ['1', t('Tomorrow')], ['2', new Date(plusDays(2) + 'T12:00:00').toLocaleDateString([], { weekday: 'short' })], ['3', new Date(plusDays(3) + 'T12:00:00').toLocaleDateString([], { weekday: 'short' })], ['7', t('Next week')]]} />
      <State loading={d.loading && !x} error={!x ? d.error : null} onRetry={d.reload} />
      {x ? (
        <Card title={t('Appointments')} right={t('New booking')} onRight={() => openTool('/booking', t('Online booking'))}>
          {list.length ? list.map((b) => {
            const [st, tone] = ST[b.status] || [b.status, 'plain'];
            return (
              <Item key={b.id} left={<Dot icon="calendar" tone={b.status === 'checked_in' ? 'good' : live(b.status) ? 'nv' : 'dk'} />} title={`${ampm(b.start)} · ${b.name}`}
                sub={[b.service, b.staff, b.late_min ? t('{m} min late', { m: b.late_min }) : null, b.risk && b.risk >= 2 ? t('Missed before') : null].filter(Boolean).join(' · ')}
                tag={<Tag text={t(st)} tone={tone} />} right={b.price ? money(b.price) : undefined} rightSub={`${b.minutes} min`} onPress={() => { setSel(b); setCo(null); }} />
            );
          }) : <None icon="calendar" title={t('No appointments')} sub={t('Share your booking link so customers can book themselves.')} />}
        </Card>
      ) : null}
      {h.data ? (
        <Card title={t('Your booking link')}>
          <Item left={<Dot icon="link" tone="nv" />} title={h.data.link.replace(/^https?:\/\//, '')} sub={t('Business ID {n} · Verified on OENOD', { n: h.data.business_id_spaced })} onPress={shareLink} right={t('Share')} />
        </Card>
      ) : null}
      <Btn text={t('All booking tools')} icon="grid" kind="dark" onPress={() => openTool('/booking', t('Online booking'))} />

      <Sheet open={!!sel} title={sel ? sel.name : ''} onClose={close}>
        {sel ? (
          <>
            <Text style={{ color: V.mute, fontSize: 14, textAlign: 'center' }}>{`${sel.service} · ${ampm(sel.start)}–${ampm(sel.end)}${sel.staff ? ` · ${sel.staff}` : ''}`}</Text>
            {sel.note ? <Text style={{ color: V.ink, fontSize: 14, textAlign: 'center' }}>“{sel.note}”</Text> : null}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {sel.phone ? <Btn text={t('Call')} icon="phone" kind="dark" style={{ flex: 1 }} onPress={() => Linking.openURL(`tel:${sel.phone.replace(/[^\d+]/g, '')}`)} /> : null}
              {sel.phone ? <Btn text={t('Text')} icon="chat" kind="dark" style={{ flex: 1 }} onPress={() => Linking.openURL(`sms:${sel.phone.replace(/[^\d+]/g, '')}`)} /> : null}
            </View>
            {live(sel.status) ? (
              co ? (
                <>
                  <Chips<string> value={co.method} onChange={(k) => setCo({ ...co, method: k })} items={[['card', t('Card')], ['cash', t('Cash')], ['etransfer', t('E-transfer')], ['other', t('Other')]]} />
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <In label={t('Price')} value={co.price} onChangeText={(v) => setCo({ ...co, price: v })} keyboardType="decimal-pad" style={{ flex: 1 }} />
                    <In label={t('Tip')} value={co.tip} onChangeText={(v) => setCo({ ...co, tip: v })} keyboardType="decimal-pad" style={{ flex: 1 }} />
                  </View>
                  <Btn text={t('Paid · finish visit')} icon="check" kind="blue" onPress={() => checkout(sel, 'paid')} busy={busy === 'copaid'} />
                  <Btn text={t('Send an invoice instead')} icon="send" kind="dark" onPress={() => checkout(sel, 'invoice')} busy={busy === 'coinvoice'} />
                </>
              ) : (
                <>
                  {sel.status !== 'checked_in' ? <Btn text={t('They are here')} icon="check" kind="blue" onPress={() => setSt(sel, 'checked_in')} busy={busy === 'schecked_in'} /> : null}
                  <Btn text={t('Check out')} icon="cash" kind="blue" onPress={() => setCo({ method: 'card', price: String(sel.price || ''), tip: '' })} />
                  {sel.status === 'requested' ? <Btn text={t('Accept the request')} icon="check" kind="dark" onPress={() => setSt(sel, 'booked')} busy={busy === 'sbooked'} /> : null}
                  <Btn text={t('Send deposit link')} icon="link" kind="dark" onPress={() => deposit(sel)} busy={busy === 'dep'} />
                  <Btn text={t('Running 15 min late (tell them)')} icon="clock" kind="dark" onPress={() => setSt(sel, 'late', { minutes: 15 })} busy={busy === 'slate'} />
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <Btn text={t('No-show')} kind="red" style={{ flex: 1 }} onPress={() => sure(t('Mark as no-show?'), t('It is saved on their history.'), t('No-show'), () => setSt(sel, 'no_show'), true)} />
                    <Btn text={t('Cancel')} kind="red" style={{ flex: 1 }} onPress={() => sure(t('Cancel this booking?'), t('They get a message that it is cancelled.'), t('Cancel booking'), () => setSt(sel, 'cancelled'), true)} />
                  </View>
                </>
              )
            ) : <Text style={{ color: V.mute, fontSize: 13.5, textAlign: 'center' }}>{t('This visit is finished.')}</Text>}
            <Btn text={t('Open in booking tools')} kind="white" onPress={() => { close(); openTool('/booking', t('Online booking')); }} />
          </>
        ) : null}
      </Sheet>
    </ToolPage>
  );
}
