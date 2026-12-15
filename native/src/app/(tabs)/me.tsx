import React, { useState } from 'react';
import { Alert, Platform, Share, Text, View } from 'react-native';
import { openTool } from '../web';
import { router } from 'expo-router';
import Constants from 'expo-constants';
import { useAuth } from '../../lib/auth';
import { BASE, get } from '../../lib/api';
import { useLoad } from '../../lib/useLoad';
import { label } from '../../lib/format';
import { C, S } from '../../lib/theme';
import { Avatar, Button, Card, Divider, H2, ListRow, Muted, Pill, Row, Screen } from '../../ui/kit';
import { IconTile, Mini, Section, tint } from '../../ui/Summary';
import { HeroCard } from '../../ui/Brand';
import { Rise } from '../../ui/Motion';
import { Icon } from '../../ui/Icon';
import { QR } from '../../ui/QR';
import { LANGS, t, useLang } from '../../lib/i18n';
import { QuickCard } from '../../ui/QuickCard';
import { TapShare } from '../../ui/TapShare';
import { PhoneStatus } from '../../ui/PhoneStatus';
import { useAppearance, type Mode } from '../../lib/appearance';
import { Pressable } from 'react-native';
import type { IconName } from '../../ui/Icon';
import { PillRow } from '../../ui/Mid';
import { Logo, useSeason } from '../../ui/Logo';
import { lookName } from '../../lib/season';
import { seasonIconOn, seasonIconSupported, setSeasonIconOn } from '../../lib/seasonIcon';
import { Switch } from 'react-native';
import { marketLineOn, setMarketLineOn } from '../../ui/MarketLine';

export default function Me() {
  const { session, signOut } = useAuth();
  const { lang, setLang } = useLang();
  const look = useAppearance();
  const MODES: [Mode, string, IconName][] = [['system', t('Automatic'), 'device'], ['light', t('Light'), 'sun'], ['dark', t('Dark'), 'moon']];
  const pickLang = async (code: typeof lang) => {
    if (code === lang) return;
    const restart = await setLang(code);
    if (restart) { const msg = t('Restart the app to finish switching the layout direction.'); if (Platform.OS === 'web') window.alert(msg); else Alert.alert(t('Language'), msg); }
  };
  const p = useLoad(() => get('/api/me/profile'), [], 'me.profile');
  const season = useSeason();
  const [iconOn, setIconOn] = useState(seasonIconOn());
  const [mktOn, setMktOn] = useState(true);
  React.useEffect(() => { marketLineOn().then(setMktOn); }, []);
  const [which, setWhich] = useState<'card' | 'badge'>(session?.employee ? 'badge' : 'card');
  const u = session?.user;
  const badgeUrl: string | undefined = p.data?.employee?.badge_url;
  const cardUrl: string | undefined = p.data?.card_url;
  const qrValue = which === 'badge' && session?.employee ? (badgeUrl || session.employee.qr_token) : cardUrl;

  const open = (path: string, title = 'OENOD') => openTool(path.replace(/^\/#/, '') || '/', title);
  const confirmOut = () => {
    if (Platform.OS === 'web') { if (window.confirm(t('Sign out of OENOD on this device?'))) signOut(); return; }
    Alert.alert(t('Sign out?'), t('You will need to sign in again.'), [{ text: t('Cancel'), style: 'cancel' }, { text: t('Sign out'), style: 'destructive', onPress: () => signOut() }]);
  };

  return (
    <Screen back title={t('My profile')} subtitle={u?.email} refreshing={p.refreshing} onRefresh={p.refresh}>
      <Rise><HeroCard seed={11}>
        <Row>
          <View style={{ borderRadius: 34, padding: 3, backgroundColor: 'rgba(255,255,255,0.18)' }}><Avatar name={u?.name || '?'} size={60} /></View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 21, fontWeight: '800', color: C.white }} numberOfLines={1}>{u?.name}</Text>
            <Text style={{ color: C.mist }} numberOfLines={2}>{[p.data?.employee?.job_title || p.data?.headline, session?.company?.name].filter(Boolean).join(' · ') || t('OENOD member')}</Text>
          </View>
        </Row>
        <Row style={{ gap: 8 }}>
          <Mini label={t('Role')} value={t(({ owner: 'Owner', admin: 'Admin', manager: 'Manager' } as Record<string, string>)[u?.role || ''] || (session?.employee ? 'Employee' : 'Member'))} />
          <Mini label={t('Language')} value={(LANGS.find((l) => l.code === lang)?.name) || lang} />
          <Mini label={t('Appearance')} value={look.mode === 'system' ? t('Automatic') : look.mode === 'light' ? t('Light') : t('Dark')} />
        </Row>
      </HeroCard></Rise>
      <PillRow items={[
        { label: t('Edit my profile'), icon: 'user', primary: true, go: () => router.push('/profile-edit' as any) },
        { label: t('Wallet'), icon: 'wallet', go: () => router.push('/wallet') },
        { label: t('My pay'), icon: 'cash', go: () => router.push('/pay') },
        { label: t('Notifications'), icon: 'bell', go: () => router.push('/notifications') },
      ]} />

      <Section>
      <H2>{t(session?.employee ? 'My badge and card' : 'My business card')}</H2>
      <Card style={{ alignItems: 'center', gap: S.md }}>
        {session?.employee ? (
          <View style={{ flexDirection: 'row', gap: 8, alignSelf: 'stretch' }}>
            <Button title={t('Work badge')} kind={which === 'badge' ? 'primary' : 'secondary'} onPress={() => setWhich('badge')} style={{ flex: 1, minHeight: 44 }} />
            <Button title={t('Business card')} kind={which === 'card' ? 'primary' : 'secondary'} onPress={() => setWhich('card')} style={{ flex: 1, minHeight: 44 }} />
          </View>
        ) : null}
        {qrValue ? (
          <View style={{ padding: 12, backgroundColor: C.white, borderRadius: 16, borderWidth: 1, borderColor: C.line }}>
            <QR value={qrValue} size={210} />
          </View>
        ) : null}
        <Muted style={{ textAlign: 'center' }}>
          {t(which === 'badge' ? 'Show this at the kiosk to clock in, or to prove you work here.' : 'Let people scan this to save your contact details.')}
        </Muted>
        {which === 'card' && cardUrl ? <TapShare url={cardUrl} /> : null}
        {which === 'card' && cardUrl ? (
          <Row>
            <Button title={t('Share my card')} icon="globe" kind="secondary" onPress={() => Share.share({ message: cardUrl, url: cardUrl })} style={{ flex: 1 }} />
          </Row>
        ) : null}
        <Row>
          <Button title={t('Open my card')} icon="qr" kind="primary" onPress={() => router.push('/card' as any)} style={{ flex: 1 }} />
          <Button title={t('Find a job')} icon="briefcase" kind="secondary" onPress={() => router.push('/jobs' as any)} style={{ flex: 1 }} />
        </Row>
      </Card>
      </Section>

      <Section i={1}>
      <H2>{t('Appearance')}</H2>
      <View style={{ flexDirection: 'row', backgroundColor: C.seg, borderRadius: 16, padding: 4, gap: 4 }} accessibilityRole="radiogroup">
        {MODES.map(([m, l, ic]) => {
          const on = look.mode === m;
          return (
            <Pressable key={m} onPress={() => look.setMode(m)} accessibilityRole="radio" accessibilityState={{ checked: on }}
              style={{ flex: 1, alignItems: 'center', gap: 6, paddingVertical: 12, borderRadius: 12, backgroundColor: on ? C.segOn : 'transparent', borderWidth: on ? 1 : 0, borderColor: C.line }}>
              <Icon name={ic} size={20} color={on ? C.link : C.sub} />
              <Text style={{ color: on ? C.ink : C.sub, fontWeight: '700', fontSize: 13 }}>{l}</Text>
            </Pressable>
          );
        })}
      </View>
      <Muted style={{ fontSize: 13 }}>{t('Automatic follows your phone’s light or dark setting.')}</Muted>
      <Card style={{ gap: 10 }}>
        <Row>
          <View style={{ width: 74, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0A1A9A' }}><Logo width={56} color="#FFFFFF" /></View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: C.ink, fontWeight: '700', fontSize: 15 }}>{t('Seasonal logo')}</Text>
            <Muted style={{ fontSize: 13 }}>{season ? t('Today: {n}', { n: t(lookName(season.key)) }) : t('Changes for holidays like Eid, Diwali, Christmas and Canada Day.')}</Muted>
          </View>
        </Row>
        {seasonIconSupported() ? (
          <Row>
            <View style={{ flex: 1 }}>
              <Text style={{ color: C.ink, fontWeight: '700', fontSize: 15 }}>{t('Seasonal app icon')}</Text>
              <Muted style={{ fontSize: 13 }}>{t('The OENOD icon on your home screen changes for holidays too.')}</Muted>
            </View>
            <Switch value={iconOn} onValueChange={(v) => { setIconOn(v); setSeasonIconOn(v).catch(() => {}); }} accessibilityLabel={t('Seasonal app icon')} />
          </Row>
        ) : null}
        <Row>
          <View style={{ flex: 1 }}>
            <Text style={{ color: C.ink, fontWeight: '700', fontSize: 15 }}>{t('Stock market line')}</Text>
            <Muted style={{ fontSize: 13 }}>{t('The live market line on your home screen.')}</Muted>
          </View>
          <Switch value={mktOn} onValueChange={(v) => { setMktOn(v); setMarketLineOn(v).catch(() => {}); }} accessibilityLabel={t('Stock market line')} />
        </Row>
      </Card>
      </Section>

      <H2>{t('Language')}</H2>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {LANGS.map((l) => (
          <Button key={l.code} title={l.name} kind={lang === l.code ? 'primary' : 'secondary'} onPress={() => pickLang(l.code)} style={{ flexGrow: 1, flexBasis: '45%', minHeight: 48 }} />
        ))}
      </View>

      <PhoneStatus />

      <QuickCard />

      <H2>{t('More')}</H2>
      <Card style={{ paddingVertical: S.xs }}>
        <ListRow title={t('Wallet')} sub={t('Get paid and transfer money to your bank')} left={<IconTile name="cash" color={tint(0)} />} onPress={() => router.push('/wallet')} />
        <Divider />
        <ListRow title={t('Arrival alerts')} sub={t('Tap to clock in when you get to work')} left={<IconTile name="pin" color={tint(4)} />} onPress={() => router.push({ pathname: '/clockin', params: { setup: '1' } } as any)} />
        <ListRow title={t('Connect a watch')} sub={t('Apple Watch or Wear OS: clock in from your wrist')} left={<IconTile name="clock" color={tint(5)} />} onPress={() => router.push('/watch')} />
        <Divider />
        <ListRow title={t('Every OENOD tool')} sub={t('Payroll, POS, invoices, reports and everything else, right here in the app')} left={<IconTile name="globe" color={tint(1)} />} onPress={() => router.navigate('/all')} />
        <Divider />
        <ListRow title={t('Edit my profile, card and resume')} left={<IconTile name="user" color={tint(2)} />} onPress={() => router.push('/profile-edit' as any)} />
        <Divider />
        <ListRow title={t('Help and support')} left={<IconTile name="mail" color={tint(3)} />} onPress={() => router.push('/support' as any)} />
        <Divider />
        <ListRow title={t('Privacy policy')} left={<IconTile name="check" color={tint(4)} />} onPress={() => open('/#/privacy', t('Privacy policy'))} />
        <Divider />
        <ListRow title={t('Delete my account')} sub={t('Permanently remove your login and personal information')} left={<IconTile name="x" color={C.bad} />} onPress={() => router.push('/delete-account')} />
      </Card>

      <Button title={t('Sign out')} icon="logout" kind="secondary" onPress={confirmOut} />
      <Muted style={{ textAlign: 'center', color: C.faint }}>OENOD {Constants.expoConfig?.version} · connected to {BASE.replace(/^https?:\/\//, '')}</Muted>
    </Screen>
  );
}
