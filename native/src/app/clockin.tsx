// Arrival clock-in (4.6). Opened by the "You're at <shop>. Tap to clock in." alert, the shift-start reminder or a
// "Your shift has started" OENOD notification: it takes a fresh GPS reading and clocks in through /api/me/clock,
// with every normal check on the server. Opened with ?setup=1 (from Me) it only shows the Arrival alerts switch.
// 5.1 vci1: when the workplace uses Walk in (phone + shop camera), arriving starts /api/me/vci1/arrive instead of a tap:
// the shop camera checks someone is at the clock-in spot, the phone shows the result, and Undo works for 10 minutes.
// It reuses the arrival alert, so it needs no new location permission.
import React, { useEffect, useRef, useState } from 'react';
import { Linking, Platform, Switch, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { get, post } from '../lib/api';
import { currentFix, syncTracking, waitForConsent } from '../lib/geo';
import { syncSafety } from '../lib/nmv';
import { arrivalOff, clockedIn, setArrival, syncArrival, type ArrivalState } from '../lib/arrival';
import { t } from '../lib/i18n';
import { time } from '../lib/format';
import { Btn, Card, Item, ToolPage } from '../ui/T1';
import { V } from '../ui/M6';
import { Ph } from '../ui/H';

type Stage = 'setup' | 'working' | 'looking' | 'done' | 'already' | 'failed' | 'undone';
type Arr = { id: number; state: string; message: string; at: string | null; undo_until: string | null };
const HELP: Record<ArrivalState, string> = {
  on: 'On. Your phone tells you when you arrive at work on a shift day.',
  off: 'Off. You can still clock in from the home screen.',
  need_always: 'Allow location "Always" for OENOD in your phone settings so the alert works when the app is closed.',
  need_location: 'Allow location for OENOD in your phone settings.',
  none: 'No upcoming shifts at a workplace with a map pin. It turns on by itself when you have one.',
  web: 'Works in the OENOD app on your phone.',
};

export default function ClockIn() {
  const p = useLocalSearchParams<{ loc?: string; shift?: string; setup?: string }>();
  const [stage, setStage] = useState<Stage>(p.setup ? 'setup' : 'working');
  const [msg, setMsg] = useState('');
  const [at, setAt] = useState<{ when: string; where: string } | null>(null);
  const [st, setSt] = useState<ArrivalState | null>(null);
  const [on, setOn] = useState(true);
  const ran = useRef(false);
  const [walk, setWalk] = useState<Arr | null>(null);
  const [undoBusy, setUndoBusy] = useState(false);
  const [, tick] = useState(0);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);
  const ok = () => { if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); syncTracking(); syncSafety(); };

  // Walk in: start the camera check, then ask every 3.5 s for up to 2 minutes.
  const walkIn = async (f: Record<string, unknown>): Promise<boolean> => {
    const me = await get<any>('/api/me/vci1').catch(() => null);
    if (!me?.walkin) return false;
    let a: any;
    try { a = await post<any>('/api/me/vci1/arrive', { ...f, location_id: p.loc ? Number(p.loc) : me.place?.location_id ?? undefined }); }
    catch (e: any) { if (e?.status === 409) return false; throw e; } // walk-in paused or off: a normal tap instead
    if (a.state === 'already') { setStage('already'); return true; }
    if (a.state === 'no_shift') { setMsg(a.message); setStage('failed'); return true; }
    setWalk(a); setStage('looking');
    const end = Date.now() + 125000;
    while (alive.current && a.state === 'waiting' && Date.now() < end) {
      await new Promise((r) => setTimeout(r, 3500));
      a = await get<any>(`/api/me/vci1/arrive/${a.id}`).catch(() => a);
      if (alive.current) setWalk(a);
    }
    if (a.state === 'done') { await clockedIn(p.shift ? Number(p.shift) : null); setAt({ when: a.at || '', where: me.place?.name || '' }); setStage('done'); ok(); }
    else if (a.state === 'waiting') { setMsg(t('Walk-in clock-in timed out. Tap Clock in.')); setStage('failed'); }
    else { setMsg(a.message || t('We couldn\'t confirm it. Your manager will check, or tap Clock in.')); setStage('failed'); }
    return true;
  };
  const undo = async () => {
    if (!walk || undoBusy) return;
    setUndoBusy(true);
    try { const a = await post<Arr>(`/api/me/vci1/undo/${walk.id}`, {}); setWalk(a); setStage('undone'); setMsg(a.message); syncTracking(); }
    catch (e: any) { setMsg(String(e?.message || '')); } finally { setUndoBusy(false); }
  };
  const undoLeft = walk?.undo_until ? Math.max(0, Math.round((new Date(walk.undo_until.replace(' ', 'T') + 'Z').getTime() - Date.now()) / 60000)) : 0;
  useEffect(() => { if (stage !== 'done' || !walk?.undo_until) return; const i = setInterval(() => tick((x) => x + 1), 20000); return () => clearInterval(i); }, [stage, walk?.undo_until]);

  const clock = async (retried = false, tap = false): Promise<void> => {
    setStage('working'); setMsg(''); setWalk(null);
    try {
      const now = await get<any>('/api/me/clock').catch(() => null);
      if (now?.open) { setAt({ when: now.open.clock_in, where: now.open.location_name || now.open.location || '' }); setStage('already'); return; }
      const f = await currentFix();
      if (!tap && f.location_status === 'ok' && (await walkIn(f as Record<string, unknown>))) return;
      const body: Record<string, unknown> = { action: 'in', ...f, via: 'arrival' };
      if (p.loc) body.location_id = Number(p.loc);
      if (p.shift) body.shift_id = Number(p.shift);
      const r = await post<any>('/api/me/clock', body);
      await clockedIn(p.shift ? Number(p.shift) : null);
      setAt({ when: r?.open?.clock_in || '', where: r?.open?.location_name || r?.open?.location || '' });
      setStage('done');
      ok();
    } catch (e: any) {
      if (e?.data?.geo_consent && !retried) { router.push('/geo-consent'); if (await waitForConsent()) return clock(true); }
      const m = String(e?.message || t('OENOD could not clock you in. Try again.'));
      setMsg(e?.data?.geo_need_location ? m + '\n\n' + t('Turn on location for OENOD in your phone settings (precise location), then try again.') : m);
      setStage('failed');
    }
  };
  useEffect(() => {
    arrivalOff().then((x) => setOn(!x));
    syncArrival(false).then(setSt);
    if (!p.setup && !ran.current) { ran.current = true; clock(); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const flip = async (v: boolean) => { setOn(v); setSt(await setArrival(v)); };
  const big = (ph: any, color: string, title: string, sub?: string) => (
    <View style={{ alignItems: 'center', gap: 10, paddingVertical: 26, paddingHorizontal: 16 }}>
      <View style={{ width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', backgroundColor: V.surf2 }}><Ph name={ph} size={38} color={color} /></View>
      <Text style={{ color: V.ink, fontSize: 21, fontWeight: '800', textAlign: 'center' }} accessibilityRole="header">{title}</Text>
      {sub ? <Text style={{ color: V.mute, fontSize: 15, textAlign: 'center', lineHeight: 21 }}>{sub}</Text> : null}
    </View>
  );
  return (
    <ToolPage title={p.setup ? t('Arrival alerts') : t('Clock in')}>
      {stage !== 'setup' ? (
        <Card>
          {stage === 'working' ? big('clock', V.blue, t('Clocking you in…'), t('Checking your location'))
            : stage === 'looking' ? big('video-camera', V.blue, t('Stand at the clock-in spot'), t('The shop camera is checking. It takes a few seconds.'))
            : stage === 'undone' ? big('arrows-clockwise', V.mute, t('Undone'), msg || t('You are not clocked in.'))
            : stage === 'done' ? big('seal-check', V.good, t('You are clocked in'), [at?.when ? time(at.when) : '', at?.where].filter(Boolean).join(' · ') || undefined)
            : stage === 'already' ? big('seal-check', V.good, t('You are already clocked in'), at?.when ? t('Since {time}', { time: time(at.when) }) : undefined)
            : big('warning', '#D9534F', t('Not clocked in yet'), msg)}
          <View style={{ gap: 10, padding: 12 }}>
            {stage === 'done' && walk && undoLeft > 0 ? <Btn text={t('Not me? Undo ({n} min left)', { n: undoLeft })} onPress={undo} busy={undoBusy} /> : null}
            {stage === 'looking' ? <Btn text={t('Cancel')} onPress={undo} busy={undoBusy} /> : null}
            {stage === 'failed' && walk ? <Btn text={t('Clock in')} icon="clock" kind="blue" onPress={() => clock(false, true)} /> : null}
            {stage === 'failed' && !walk ? <Btn text={t('Try again')} icon="clock" kind="blue" onPress={() => clock()} /> : null}
            {stage === 'undone' ? <Btn text={t('Clock in')} icon="clock" kind="blue" onPress={() => clock(false, true)} /> : null}
            {stage !== 'working' && stage !== 'looking' ? <Btn text={t('Go to home')} onPress={() => router.replace('/')} /> : null}
          </View>
        </Card>
      ) : null}
      <Card title={t('Arrival alerts')}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ color: V.ink, fontSize: 15.5, fontWeight: '700' }}>{t('Tell me when I arrive at work')}</Text>
            <Text style={{ color: V.mute, fontSize: 13.5, marginTop: 3, lineHeight: 19 }}>{t(HELP[on ? st || 'on' : 'off'])}</Text>
          </View>
          <Switch value={on} onValueChange={flip} accessibilityLabel={t('Tell me when I arrive at work')} />
        </View>
        {on && st === 'need_always' ? <Item left={<Ph name="gear-six" size={20} color={V.blue} />} title={t('Open phone settings')} onPress={() => Linking.openSettings().catch(() => {})} /> : null}
        <Text style={{ color: V.faint, fontSize: 12.5, lineHeight: 18, paddingHorizontal: 14, paddingBottom: 14 }}>
          {t('Only on shift days. Your phone checks the spot by itself and sends nothing to OENOD until you tap to clock in.')}
        </Text>
      </Card>
    </ToolPage>
  );
}
