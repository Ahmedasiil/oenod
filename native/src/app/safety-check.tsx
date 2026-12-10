// 4.9 nmv1: the person's own safety check. Full-screen "Are you OK?" with a countdown when OENOD asks,
// the one-time notice, pause, and the last checks. Managers' team page stays on the website (#/safety-check).
import React, { useEffect, useState } from 'react';
import { Linking, Modal, Pressable, ScrollView, Text, Vibration, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { t } from '../lib/i18n';
import { type NmvMe, nmvAcceptNotice, nmvHelp, nmvNow, nmvOk, nmvPause, nmvState, onNmv, syncSafety } from '../lib/nmv';
import { V } from '../ui/M6';
import { Btn, Card, Tag, ToolPage, oops } from '../ui/T1';

const LABEL: Record<string, [string, 'good' | 'warn' | 'bad' | 'info' | 'plain']> = {
  ok: ['On', 'good'], paused: ['Paused', 'info'], nosignal: ['No phone signal', 'warn'], break: ['On break', 'plain'],
  notice: ['Not turned on yet', 'warn'], off: ['Off', 'plain'], ask: ['Waiting for your answer', 'bad'], alert: ['Managers alerted', 'bad'], help: ['Help is on the way', 'bad'],
};
const mmss = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.max(0, s) % 60).padStart(2, '0')}`;
const hm = (ts: number) => new Date(ts * 1000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

export default function SafetyCheck() {
  const [m, setM] = useState<NmvMe | null>(nmvState());
  const [busy, setBusy] = useState('');
  const [, tick] = useState(0);
  useEffect(() => { const off = onNmv(setM); syncSafety(); const iv = setInterval(() => tick((x) => x + 1), 1000); return () => { off(); clearInterval(iv); }; }, []);
  const run = (k: string, f: () => Promise<unknown>) => async () => { setBusy(k); try { await f(); } catch (e) { oops(e); } finally { setBusy(''); } };

  const urgent = !!m && (m.status === 'ask' || m.status === 'alert' || m.status === 'help');
  const [lab, tone] = LABEL[m?.status || 'off'] || LABEL.off;
  return (
    <>
      <ToolPage title={t('Safety check')} sub={t('If your phone stays still too long while you are clocked in, OENOD checks on you.')} onRefresh={() => { syncSafety(); }}>
        {!m ? <Card><Text style={{ color: V.mute }}>{t('Loading…')}</Text></Card> : !m.on || !m.covered ? (
          <Card title={t('Not on for you')}><Text style={{ color: V.mute, lineHeight: 20 }}>{t('Your company has not turned on the safety check for you.')}</Text></Card>
        ) : !m.notice_ok && m.notice ? (
          <Card title={t('Before it starts')}>
            <Text style={{ color: V.ink, lineHeight: 21 }}>{m.notice.text}</Text>
            <Btn text={t('Turn on my safety check')} icon="check" kind="blue" busy={busy === 'n'} onPress={run('n', () => nmvAcceptNotice(m.notice!.version))} style={{ marginTop: 14 }} />
          </Card>
        ) : (
          <>
            <Card title={t('Today')} right={undefined}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Tag text={t(lab)} tone={tone} />{m.status === 'paused' && m.until ? <Text style={{ color: V.mute }}>{t('until')} {hm(m.until)}</Text> : null}</View>
              <Text style={{ color: V.mute, marginTop: 10, lineHeight: 20 }}>
                {m.clocked_in ? t('OENOD asks "Are you OK?" after {n} minutes without movement. Answer within {a} minutes, or your managers are alerted.').replace('{n}', String(m.minutes)).replace('{a}', String(m.answer_min)) : t('It starts when you clock in.')}
              </Text>
              {m.status === 'nosignal' ? <Text style={{ color: V.mute, marginTop: 8, lineHeight: 20 }}>{t('Keep OENOD open on your phone so it can tell OENOD you are moving.')}</Text> : null}
            </Card>
            {m.clocked_in && m.pause_max > 0 && (m.status === 'ok' || m.status === 'paused' || m.status === 'nosignal') ? (
              <Card title={t('Pause')}>
                <Text style={{ color: V.mute, marginBottom: 10 }}>{t('Sitting still on purpose, like a meeting or a break in the truck?')}</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {[15, 30, 60, 120].filter((x) => x <= m.pause_max).map((x) => <Btn key={x} kind="dark" text={`${x} ${t('min')}`} busy={busy === 'p' + x} onPress={run('p' + x, () => nmvPause(x))} style={{ height: 44 }} />)}
                  {m.status === 'paused' ? <Btn kind="blue" text={t('Turn back on')} busy={busy === 'p0'} onPress={run('p0', () => nmvPause(0))} style={{ height: 44 }} /> : null}
                </View>
              </Card>
            ) : null}
            {m.history?.length ? (
              <Card title={t('Last checks')}>
                {m.history.slice(0, 5).map((h, i) => <Text key={i} style={{ color: V.mute, paddingVertical: 4 }}>{hm(h.at)} · {t(h.outcome === 'ok' ? "I'm OK" : h.outcome === 'moved' ? 'Moved again' : h.outcome === 'help' ? 'Asked for help' : h.outcome === 'alert' ? 'Managers alerted' : h.outcome === 'pause' ? 'Paused' : 'Open')}</Text>)}
              </Card>
            ) : null}
          </>
        )}
      </ToolPage>
      <AskScreen me={urgent ? m : null} busy={busy} onOk={run('ok', nmvOk)} onHelp={run('help', nmvHelp)} />
    </>
  );
}

/** Full-screen check: vibrates until answered. */
function AskScreen({ me, busy, onOk, onHelp }: { me: NmvMe | null; busy: string; onOk: () => void; onHelp: () => void }) {
  const insets = useSafeAreaInsets();
  const st = me?.status;
  useEffect(() => {
    if (st !== 'ask' && st !== 'alert') return;
    Vibration.vibrate([0, 700, 500], true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    return () => Vibration.cancel();
  }, [st]);
  if (!me) return null;
  const left = me.deadline ? me.deadline - nmvNow() : 0;
  return (
    <Modal visible animationType="fade" onRequestClose={() => router.back()}>
      <View style={{ flex: 1, backgroundColor: st === 'help' ? '#7A1016' : '#000C58', paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24, paddingHorizontal: 24, justifyContent: 'space-between' }}>
        <View style={{ gap: 14 }}>
          <Text style={{ color: '#FFFFFF', fontSize: 40, fontWeight: '800' }}>{st === 'help' ? t('Help is on the way') : t('Are you OK?')}</Text>
          <Text style={{ color: '#D8DDFF', fontSize: 17, lineHeight: 24 }}>
            {st === 'help' ? t('Your managers were alerted. If you are in danger, call 911 now.')
              : st === 'alert' ? t('Your phone has not moved and you did not answer, so your managers were alerted. Tap I\'m OK if you are fine.')
              : t('Your phone has not moved for a while. Tap I\'m OK, or your managers are alerted.')}
          </Text>
          {st === 'ask' ? <Text accessibilityLabel={t('Time left')} style={{ color: '#FFFFFF', fontSize: 64, fontWeight: '800', fontVariant: ['tabular-nums'], marginTop: 10 }}>{mmss(left)}</Text> : null}
        </View>
        <View style={{ gap: 12 }}>
          {st !== 'help' ? <Pressable accessibilityRole="button" accessibilityLabel={t("I'm OK")} onPress={busy ? undefined : onOk} style={{ height: 76, borderRadius: 99, backgroundColor: '#22C55E', alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#FFFFFF', fontSize: 24, fontWeight: '800' }}>{busy === 'ok' ? '…' : t("I'm OK")}</Text></Pressable> : null}
          {st !== 'help' ? <Btn text={t('I need help')} kind="red" busy={busy === 'help'} onPress={onHelp} /> : null}
          {st === 'help' ? <Btn text={t('Call 911')} icon="phone" kind="red" onPress={() => Linking.openURL('tel:911').catch(() => {})} style={{ height: 64 }} /> : null}
          {st === 'help' ? <Btn text={t('Back to OENOD')} kind="dark" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} /> : null}
        </View>
      </View>
    </Modal>
  );
}
