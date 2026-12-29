// 5.4 pbvc1: turn a phone call into an OENOD Meet video call, from the in-call screen.
// Business Phone calls: GET/POST /api/pbx/calls/{id}/video (call id from /api/pbx/takeover/mine).
// OENOD sales rep calls (no company call): POST /api/sls1/meet/fromcall, same sheet and wording.
// The phone call stays up. We poll every 3 s and offer "Hang up phone call?" once the caller is in the video.
import React, { useEffect, useRef, useState } from 'react';
import { Switch, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { ApiError, get, post } from '../lib/api';
import { t } from '../lib/i18n';
import { hangUp } from '../lib/phone';
import { openMeeting, resolveMeeting } from '../app/guest';
import { V } from './M6';
import { Btn, In, Sheet } from './T1';

type Info = { number: string; can_text: boolean; email: string; room: { join: string } | null; guest: { name: string; state: 'in' | 'lobby' } | null };
type Mode = { kind: 'pbx'; id: number } | { kind: 'rep' };

const errText = (e: any) => {
  if (e instanceof ApiError) {
    if (e.status === 403) return t('Only the person on this call can start a video call.');
    if (e.status === 409) return t('This call has ended.');
    if (e.status === 429) return t('You started 30 video calls today. Try again tomorrow.');
    return e.message;
  }
  return String(e?.message || e);
};

export function CallVideo({ open, onClose, from }: { open: boolean; onClose: () => void; from: string }) {
  const [mode, setMode] = useState<Mode | null>(null);
  const [info, setInfo] = useState<Info | null>(null);
  const [text, setText] = useState(true);
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [join, setJoin] = useState('');
  const [msg, setMsg] = useState('');
  const [warn, setWarn] = useState('');
  const [guest, setGuest] = useState<Info['guest']>(null);
  const [mid, setMid] = useState<number | null>(null);
  const [repIn, setRepIn] = useState(false);
  const [loading, setLoading] = useState(false);
  const poll = useRef<ReturnType<typeof setInterval> | null>(null);

  // Which kind of call is this? A company call has a call id; otherwise it's a sales rep call.
  useEffect(() => {
    if (!open || mode) return;
    setLoading(true); setWarn('');
    (async () => {
      try {
        const m = await get<{ call?: { id?: number } | null }>('/api/pbx/takeover/mine').catch(() => null);
        const id = Number(m?.call?.id || 0);
        if (id) {
          const x = await get<Info>(`/api/pbx/calls/${id}/video`);
          setMode({ kind: 'pbx', id }); setInfo(x); setText(!!x.can_text); setEmail(x.email || '');
          if (x.room?.join) setJoin(x.room.join);
          setGuest(x.guest);
        } else {
          setMode({ kind: 'rep' }); const d = from.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, ''); setMobile(d.length === 10 ? d : ''); setText(d.length === 10);
        }
      } catch (e) { setWarn(errText(e)); } finally { setLoading(false); }
    })();
  }, [open]);

  useEffect(() => () => { if (poll.current) clearInterval(poll.current); }, []);
  const startPoll = (m: Mode, meetingId?: number | null) => {
    if (poll.current) clearInterval(poll.current);
    let n = 0;
    poll.current = setInterval(async () => {
      if (++n > 200) { if (poll.current) clearInterval(poll.current); return; }
      try {
        if (m.kind === 'pbx') { const x = await get<Info>(`/api/pbx/calls/${m.id}/video`); setGuest(x.guest); }
        else if (meetingId) { const j = await get<{ joined: boolean; name?: string }>(`/api/sls1/meet/${meetingId}/joined`); if (j.joined) setRepIn(true); }
      } catch (e: any) { if (e instanceof ApiError && e.status === 409 && poll.current) clearInterval(poll.current); }
    }, 3000);
  };

  const start = async () => {
    if (!mode) return;
    setWarn(''); setMsg('');
    const em = email.trim();
    if (em && !/^\S+@\S+\.\S+$/.test(em)) return setWarn(t("Check the customer's email."));
    setBusy(true);
    try {
      let j = '';
      if (mode.kind === 'pbx') {
        const r = await post<{ join: string; texted: boolean; emailed: boolean; warn: string; message: string }>(`/api/pbx/calls/${mode.id}/video`, { text, email: em });
        j = r.join; setMsg(r.message || ''); setWarn(r.warn || '');
        startPoll(mode);
      } else {
        const to = mobile.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
        const tx = text && to.length > 0;
        if (!tx && !em) { setBusy(false); return setWarn(t('Add their mobile number or email so they get the link.')); }
        if (tx && to.length !== 10) { setBusy(false); return setWarn(t('Type a 10-digit mobile number.')); }
        const r = await post<{ join: string; texted?: boolean; emailed?: boolean; text_err?: string; meeting_id?: number }>('/api/sls1/meet/fromcall', { call_id: 0, to, text: tx, email: em, visit_id: 0, name: '' });
        j = r.join; setMid(r.meeting_id || null);
        const sent = [r.texted ? t('texted') : '', r.emailed ? t('emailed') : ''].filter(Boolean);
        setMsg(sent.length ? t('Video link {s}. Keep talking until they join.', { s: sent.join(' & ') }) : t('Your video room is ready. Share the link with the caller.'));
        if (r.text_err) setWarn(t('The text did not go out: {e}', { e: r.text_err }));
        startPoll(mode, r.meeting_id);
      }
      setJoin(j);
      if (j) openMeeting(await resolveMeeting(j));
    } catch (e) { setWarn(errText(e)); } finally { setBusy(false); }
  };

  const joined = guest?.state === 'in' || repIn;
  return (
    <Sheet open={open} title={t('Turn into video call')} onClose={onClose}>
      {loading ? <Text style={{ color: V.mute, fontSize: 14 }}>{t('Getting the call ready…')}</Text> : null}
      {mode && !join ? (
        <View style={{ gap: 12 }}>
          <Text style={{ color: V.mute, fontSize: 13.5, lineHeight: 19 }}>{t('The phone call stays on while they join. They get a link and join from any phone or computer, nothing to install.')}</Text>
          {mode.kind === 'rep' ? <In label={t("Customer's mobile")} value={mobile} onChangeText={setMobile} keyboardType="phone-pad" placeholder="780 555 0123" /> : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Switch value={text} onValueChange={setText} disabled={mode.kind === 'pbx' && !info?.can_text} accessibilityLabel={t('Text the link')} />
            <Text style={{ color: V.ink, fontSize: 14.5, flex: 1 }}>
              {t('Text the link')}{mode.kind === 'pbx' && info?.number ? ` · ${info.number}` : ''}{mode.kind === 'pbx' && !info?.can_text ? ` · ${t('this number cannot get texts')}` : ''}
            </Text>
          </View>
          <In label={t('Customer email (optional)')} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" placeholder="owner@business.ca" />
          <Btn text={t('Start video call')} icon="video" kind="blue" busy={busy} onPress={start} />
        </View>
      ) : null}
      {join ? (
        <View style={{ gap: 12 }}>
          <View style={{ padding: 12, borderRadius: 14, backgroundColor: V.surf2 }}>
            <Text style={{ color: V.ink, fontSize: 14.5, fontWeight: '700' }}>
              {joined ? t('{n} joined. Hang up phone call?', { n: guest?.name || t('The customer') })
                : guest?.state === 'lobby' ? t('{n} is waiting in the lobby. Let them in from Meet.', { n: guest.name || t('The customer') }) : t('Waiting for them to join…')}
            </Text>
            {msg ? <Text style={{ color: V.mute, fontSize: 13, marginTop: 4 }}>{msg}</Text> : null}
          </View>
          {joined ? <Btn text={t('Hang up phone call')} icon="phone" kind="red" onPress={() => { hangUp(); onClose(); }} /> : null}
          <Btn text={t('Open room')} icon="video" kind="blue" onPress={async () => { try { openMeeting(await resolveMeeting(join)); } catch (e) { setWarn(errText(e)); } }} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Btn text={t('Copy link')} icon="link" onPress={async () => { await Clipboard.setStringAsync(join); setMsg(t('Video call link copied')); }} style={{ flex: 1 }} />
            <Btn text={t('Resend')} icon="send" kind="dark" busy={busy} onPress={start} style={{ flex: 1 }} />
          </View>
        </View>
      ) : null}
      {warn ? <Text style={{ color: '#E5484D', fontSize: 13.5, fontWeight: '600' }}>{warn}</Text> : null}
    </Sheet>
  );
}
