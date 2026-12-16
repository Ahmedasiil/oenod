/* 5.0 Sales "Start here" (Ahmed 12-16: same training as the website in the app and on tablets): the 2-minute training
 * video, the OENOD look, the six steps, how to organize the day, and the 21 videos to show customers. Same text and
 * files as the website band sls1i (assets/img/sls1-v-*.mp4, sls1-uniform-*.jpg). */
import React, { useState } from 'react';
import { Image, Modal, Pressable, ScrollView, Share, Text, View, useWindowDimensions } from 'react-native';
import { WebView } from 'react-native-webview';
import * as Haptics from 'expo-haptics';
import { t } from '../lib/i18n';
import { openTool } from '../app/web';
import { Icon, type IconName } from './Icon';
import { V, FH, lift } from './M6';
import { Card, Dot, Item } from './T1';

const SITE = 'https://oenod.com';
const LOOK: [string, string, string][] = [['sig', 'Signature', 'Navy jacket, white shirt, dark pants'], ['field', 'Field day', 'Navy sweater or polo, clean sneakers'], ['winter', 'Winter', 'Navy coat, ID card on the outside']];
const STEPS: [IconName, string, string, string | null][] = [
  ['user', 'Look the part', 'Navy and white, clean and simple. Your ID card on the outside, always.', null],
  ['qr', 'Your ID card', 'Owners can scan it to check you are real. Never take money by hand: customers pay only on oenod.com.', '/sales-team?tab=id'],
  ['doc', 'Prepare in 10 minutes', 'Open the guided visit: add the business, Find real info, check Google reviews, let Ava write your brief.', '/sales-team?tab=visits'],
  ['chat', 'At the door', 'Smile, say your name, show your card. Ask before you tell. Listen more than you talk and write their words down.', '/sales-team?tab=kit'],
  ['video', 'Show, then follow up', 'Show one or two videos that fit their problem. Send your follow-up email the same day, then book the demo.', null],
  ['cash', 'Close and get paid', 'Send the quote, get discounts approved in the app. When they pay, your commission shows in My money.', '/sales-team?tab=money'],
];
const DAY: [string, string][] = [['Morning', 'Plan 3 to 5 visits close together. Research each one in the guided visit.'], ['Visits', 'Go between 10 and 11:30 or 2 and 4, never at lunch rush. 15 minutes each.'], ['Same day', 'Send every follow-up email and tick the steps with a comment.'], ['End of day', 'Check My visits: every business has a next step and a date.']];
export const VIDS: [string, string, string, string][] = [
  ['overview', 'OENOD in 75 seconds', 'Start here', '1:15'], ['sched', 'Schedules without group texts', 'Team', '0:50'], ['clock', 'A time clock that can’t be faked', 'Team', '0:43'],
  ['pay', 'Payroll without the headache', 'Money', '0:39'], ['stock', 'Know your stock and food cost', 'Operations', '0:37'], ['pos', 'A POS connected to everything', 'Sales', '0:34'],
  ['acct', 'Clean books, no stress', 'Money', '0:34'], ['cust', 'Customers who come back', 'Sales', '0:34'], ['ava', 'Meet Ava, your AI assistant', 'AI', '0:33'],
  ['hr', 'Hiring and HR made simple', 'Team', '0:33'], ['phone', 'A business phone that never misses', 'Sales', '0:30'], ['meet', 'Meet and team chat', 'Team', '0:30'],
  ['value', 'What is the business worth?', 'Money', '0:36'], ['bank', 'Banking on autopilot', 'Money', '0:35'], ['pulse', 'Profit, live by the hour', 'Money', '0:31'],
  ['books', 'Books that stay done', 'Money', '0:33'], ['mkt', 'Marketing that runs itself', 'Growth', '0:33'], ['book', 'Online booking, no phone tag', 'Growth', '0:34'],
  ['reward', 'Rewards in Apple and Google Wallet', 'Growth', '0:34'], ['car', 'Car GPS for your vehicles', 'Operations', '0:34'], ['gift', 'Gift cards in shop and online', 'Growth', '0:35'],
];
const vurl = (k: string) => `${SITE}/assets/img/sls1-v-${k}.mp4`;
const purl = (k: string) => `${SITE}/assets/img/sls1-v-${k}.jpg`;

/** A 16:9 video player (the phone's own player inside a small web view, no extra app module). */
export function VideoBox({ k, auto }: { k: string; auto?: boolean }) {
  const html = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;background:#000;height:100%}video{width:100%;height:100%;object-fit:contain;background:#000}</style></head><body><video controls playsinline ${auto ? 'autoplay muted' : ''} preload="metadata" poster="${purl(k)}" src="${vurl(k)}"></video></body></html>`;
  return (
    <View style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: 18, overflow: 'hidden', backgroundColor: '#000' }}>
      <WebView source={{ html, baseUrl: SITE }} originWhitelist={['*']} allowsInlineMediaPlayback mediaPlaybackRequiresUserAction={false} allowsFullscreenVideo
        scrollEnabled={false} style={{ backgroundColor: '#000' }} />
    </View>
  );
}

function Player({ k, onClose }: { k: string | null; onClose: () => void }) {
  const v = VIDS.find((x) => x[0] === k);
  return (
    <Modal visible={!!k} animationType="slide" onRequestClose={onClose} supportedOrientations={['portrait', 'landscape']}>
      <View style={{ flex: 1, backgroundColor: '#05061A', padding: 18, paddingTop: 54, gap: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text style={[FH, { color: '#FFFFFF', fontSize: 20 }]} numberOfLines={2}>{v ? t(v[1]) : ''}</Text>
            <Text style={{ color: '#B9C4FF', fontSize: 13 }}>{v ? `${t(v[2])} · ${v[3]}` : ''}</Text>
          </View>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={t('Close')} hitSlop={8}
            style={{ width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.12)' }}><Icon name="x" size={18} color="#FFFFFF" duo={false} /></Pressable>
        </View>
        {k ? <VideoBox k={k} auto /> : null}
        {k ? (
          <Pressable onPress={() => { Haptics.selectionAsync().catch(() => {}); Share.share({ message: `${v ? t(v[1]) : 'OENOD'}: ${vurl(k)}` }).catch(() => {}); }} accessibilityRole="button" accessibilityLabel={t('Send to customer')}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, borderRadius: 18, paddingVertical: 15, backgroundColor: '#1A2FCF', opacity: pressed ? 0.85 : 1 })}>
            <Icon name="send" size={18} color="#FFFFFF" duo={false} /><Text style={[FH, { color: '#FFFFFF', fontSize: 15.5 }]}>{t('Send to customer')}</Text>
          </Pressable>
        ) : null}
      </View>
    </Modal>
  );
}

/** "Start here" training card, top of the rep's Sales page. */
export function StartHere({ name }: { name: string }) {
  const [open, setOpen] = useState(true);
  const [photo, setPhoto] = useState<string | null>(null);
  const { width } = useWindowDimensions();
  const wide = width >= 700;
  const go = (path: string, title: string) => { Haptics.selectionAsync().catch(() => {}); openTool(path, title); };
  if (!open) {
    return (
      <Card>
        <Item left={<Dot icon="video" tone="nv" />} title={t('Sales team training')} sub={t('2 minutes: how to look, talk and do every step')} onPress={() => setOpen(true)} right={t('Show')} />
      </Card>
    );
  }
  const big = LOOK.find((l) => l[0] === photo);
  return (
    <View style={[{ borderRadius: 24, backgroundColor: V.surf, borderWidth: 1, borderColor: V.line, padding: 16, gap: 14 }, lift()]}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
        <View style={{ flex: 1, gap: 4 }}>
          <View style={{ alignSelf: 'flex-start', borderRadius: 99, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: '#E8ECFF' }}><Text style={{ color: '#1A2FCF', fontSize: 12, fontWeight: '800' }}>{t('Start here')}</Text></View>
          <Text style={{ color: V.ink, fontSize: 19, fontWeight: '800', letterSpacing: -0.3 }}>{t('Welcome, {n}. This is how we sell at OENOD.', { n: name })}</Text>
          <Text style={{ color: V.mute, fontSize: 13 }}>{t('Watch the 2-minute training, then follow the six steps on every visit.')}</Text>
        </View>
        <Pressable onPress={() => setOpen(false)} accessibilityRole="button" accessibilityLabel={t('Hide for now')} hitSlop={8}><Text style={{ color: '#1A2FCF', fontSize: 13.5, fontWeight: '700' }}>{t('Hide for now')}</Text></Pressable>
      </View>

      <View style={{ flexDirection: wide ? 'row' : 'column', gap: 14 }}>
        <View style={{ flex: wide ? 1.4 : undefined }}><VideoBox k="train" auto /></View>
        <View style={{ flex: wide ? 1 : undefined, gap: 8 }}>
          <Text style={{ color: V.ink, fontSize: 15.5, fontWeight: '800' }}>{t('The OENOD look')}</Text>
          <Text style={{ color: V.mute, fontSize: 12.5 }}>{t('Navy and white. Neat, simple, professional. Men and women.')}</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {LOOK.map(([k, n, d]) => (
              <Pressable key={k} onPress={() => setPhoto(k)} accessibilityRole="button" accessibilityLabel={`${t(n)}: ${t(d)}`} style={{ flex: 1, gap: 4 }}>
                <Image source={{ uri: `${SITE}/assets/img/sls1-uniform-${k}.jpg?v=2` }} style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: 14, backgroundColor: '#E8ECFF' }} />
                <Text style={{ color: V.ink, fontSize: 12.5, fontWeight: '700' }} numberOfLines={1}>{t(n)}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={{ color: V.mute, fontSize: 11 }}>{t('AI sample photos, not real staff.')}</Text>
        </View>
      </View>

      <Text style={{ color: V.ink, fontSize: 16, fontWeight: '800' }}>{t('Every visit, step by step')}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {STEPS.map(([icon, title, sub, path], i) => (
          <Pressable key={title} disabled={!path && i !== 0} onPress={() => (i === 0 ? setPhoto('sig') : path ? go(path, t(title)) : undefined)} accessibilityRole="button" accessibilityLabel={`${i + 1}. ${t(title)}`}
            style={({ pressed }) => ({ width: wide ? '48.5%' : '100%', flexDirection: 'row', gap: 12, borderRadius: 18, padding: 14, backgroundColor: V.bg, borderWidth: 1, borderColor: V.line, opacity: pressed ? 0.75 : 1 })}>
            <View style={{ width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: '#000C58' }}><Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 15 }}>{i + 1}</Text></View>
            <View style={{ flex: 1, gap: 2 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon name={icon} size={15} color="#1A2FCF" duo={false} /><Text style={{ color: V.ink, fontSize: 15, fontWeight: '700' }}>{t(title)}</Text></View>
              <Text style={{ color: V.mute, fontSize: 12.5, lineHeight: 17 }}>{t(sub)}</Text>
            </View>
          </Pressable>
        ))}
      </View>

      <Text style={{ color: V.ink, fontSize: 16, fontWeight: '800' }}>{t('Organize your day')}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {DAY.map(([h, d]) => (
          <View key={h} style={{ width: wide ? '23.5%' : '48.5%', borderRadius: 16, padding: 12, backgroundColor: '#000C58', gap: 4 }}>
            <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '800' }}>{t(h)}</Text>
            <Text style={{ color: '#C9D2FF', fontSize: 12, lineHeight: 16 }}>{t(d)}</Text>
          </View>
        ))}
      </View>

      <Modal visible={!!big} transparent animationType="fade" onRequestClose={() => setPhoto(null)} supportedOrientations={['portrait', 'landscape']}>
        <Pressable onPress={() => setPhoto(null)} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', alignItems: 'center', justifyContent: 'center', padding: 24, gap: 10 }} accessibilityLabel={t('Close')}>
          {big ? <Image source={{ uri: `${SITE}/assets/img/sls1-uniform-${big[0]}.jpg?v=2` }} style={{ width: '100%', maxWidth: 520, aspectRatio: 3 / 4, borderRadius: 20 }} resizeMode="cover" /> : null}
          {big ? <Text style={[FH, { color: '#FFFFFF', fontSize: 18 }]}>{t(big[1])}</Text> : null}
          {big ? <Text style={{ color: '#C9D2FF', fontSize: 13, textAlign: 'center' }}>{t(big[2])}. {t('AI sample photo, not real staff.')}</Text> : null}
        </Pressable>
      </Modal>
    </View>
  );
}

/** The 21 videos to show customers, as a row of posters. Tap plays it full screen with Send to customer. */
export function VideoShelf() {
  const [k, setK] = useState<string | null>(null);
  const { width } = useWindowDimensions();
  const w = width >= 700 ? 240 : 200;
  return (
    <Card title={t('Videos to show customers')}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingVertical: 8 }}>
        {VIDS.map(([key, n, c, l]) => (
          <Pressable key={key} onPress={() => { Haptics.selectionAsync().catch(() => {}); setK(key); }} accessibilityRole="button" accessibilityLabel={t(n)} style={({ pressed }) => ({ width: w, gap: 6, opacity: pressed ? 0.8 : 1 })}>
            <View style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: 14, overflow: 'hidden', backgroundColor: '#000C58' }}>
              <Image source={{ uri: purl(key) }} style={{ width: '100%', height: '100%' }} />
              <View style={{ position: 'absolute', right: 8, bottom: 8, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2, backgroundColor: 'rgba(0,0,0,0.65)' }}><Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '700' }}>{l}</Text></View>
              <View style={{ position: 'absolute', left: 8, top: 8, width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.9)' }}><Icon name="video" size={15} color="#000C58" duo={false} /></View>
            </View>
            <Text style={{ color: V.ink, fontSize: 13.5, fontWeight: '700' }} numberOfLines={2}>{t(n)}</Text>
            <Text style={{ color: V.mute, fontSize: 11.5 }}>{t(c)}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <Player k={k} onClose={() => setK(null)} />
    </Card>
  );
}
