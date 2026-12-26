// 4.8: OENOD Scan, built into the app. Uses the phone's own document scanner (Apple VisionKit on iPhone, Google ML Kit
// on Android): it finds the page, straightens and crops it at full camera quality. Then the same "How do you want to save
// it?" step as oenod.com/#/scan: save in OENOD (Ava reads it), save + add expense, or send the PDF. Files go to
// POST /api/scn1/scans exactly like the web scanner, so every scan shows up on the website too.
import React, { useRef, useState } from 'react';
import { ActivityIndicator, Image, Modal, Platform, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import DocumentScanner from 'react-native-document-scanner-plugin';
import { BASE, get, post, put } from '../lib/api';
import { useLoad } from '../lib/useLoad';
import { buildScan } from '../lib/scanPdf';
import { t } from '../lib/i18n';
import { Icon, type IconName } from '../ui/Icon';
import { FH, V } from '../ui/M6';
import { Btn, Card, Dot, In, Item, None, Pick, State, Tag, ToolPage, isYmd, oops, ymd } from '../ui/T1';

type Scan = { id: number; title: string; kind: string; dest: string; pages: number; created_at: string; read: boolean; summary?: string; pdf_file_id?: number;
  ai?: { summary?: string; expense?: { merchant?: string; date?: string; total?: number; tax?: number; category?: string } | null } | null };
type Home = { scans?: Scan[]; can_ai?: boolean; total?: number };
type Out = 'oenod' | 'exp' | 'send';
type Meth = 'personal' | 'company_card' | 'cash';

const KINDS = ['Document', 'Receipt', 'Invoice', 'Bill', 'Contract', 'ID card', 'Business card', 'Whiteboard', 'Form', 'Letter', 'Other'];
const DESTS = ['Documents', 'Expenses', 'Bills', 'Employee file', 'Projects', 'Inventory', 'Vehicles', 'Contacts'];
const DEST_FOR: Record<string, string> = { Document: 'Documents', Receipt: 'Expenses', 'ID card': 'Employee file', 'Business card': 'Contacts', Whiteboard: 'Projects', Invoice: 'Bills', Bill: 'Bills' };
const MODES: [string, string][] = [['Document', 'Document'], ['Receipt', 'Receipt'], ['ID card', 'ID card'], ['Business card', 'Business card'], ['Whiteboard', 'Whiteboard']];
const CATS = ['Supplies', 'Meals', 'Travel', 'Fuel', 'Repairs', 'Software', 'Equipment', 'Marketing', 'Utilities', 'Rent', 'Inventory', 'Other'];
const isBill = (k: string) => /^(Receipt|Invoice|Bill)$/.test(k);
const destFor = (k: string) => DEST_FOR[k] || 'Documents';
const allScans = () => router.push({ pathname: '/web', params: { path: '/scan', title: t('OENOD Scan') } });
const when = (s: string) => { const d = new Date(String(s).replace(' ', 'T') + 'Z'); return isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); };

export default function ScanScreen() {
  const home = useLoad(() => get<Home>('/api/scn1'));
  const [mode, setMode] = useState('Document');
  const [pages, setPages] = useState<string[]>([]);
  const [step, setStep] = useState<'home' | 'edit' | 'save' | 'done'>('home'); // 5.2: edit right after the scan
  const [cur, setCur] = useState(0);
  const [turning, setTurning] = useState(false);
  const win = useWindowDimensions();
  const [out, setOut] = useState<Out>('oenod');
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState('Document');
  const [dest, setDest] = useState('Documents');
  const [busy, setBusy] = useState('');
  const [saved, setSaved] = useState<Scan | null>(null);
  const [reading, setReading] = useState(false);
  const [exp, setExp] = useState<{ merchant: string; spent_on: string; amount: string; tax: string; category: string; method: Meth } | null>(null);
  const [expDone, setExpDone] = useState(false);
  const [cam, setCam] = useState<null | { more: boolean }>(null); // plain camera when the phone has no auto scanner
  const [perm, askPerm] = useCameraPermissions();

  const gotPages = (got: string[], more: boolean) => {
    if (!got.length) return;
    setPages((p) => { const n = more ? [...p, ...got] : got; setCur(more ? p.length : 0); return n; });
    if (!more) {
      const k = mode; setKind(k); setDest(destFor(k)); setOut(isBill(k) ? 'exp' : 'oenod');
      setTitle(`${t(k)} – ${new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`);
    }
    setStep('edit');
  };
  const plainCamera = async (more: boolean) => {
    if (!perm?.granted) { const p = await askPerm(); if (!p.granted) { oops(t('Camera is off for OENOD. Turn it on in your phone Settings to scan.')); return; } }
    setCam({ more });
  };

  const scan = async (more = false) => {
    if (Platform.OS === 'web') { allScans(); return; }
    try {
      const r = await DocumentScanner.scanDocument({ croppedImageQuality: 100 });
      const got = (r?.scannedImages || []).map((u) => (u.startsWith('file:') || u.startsWith('content:') ? u : 'file://' + u));
      gotPages(got, more);
    } catch (e: any) {
      const m = String(e?.message || e);
      if (/permission|denied/i.test(m) && !/play services/i.test(m)) { oops(t('Camera is off for OENOD. Turn it on in your phone Settings to scan.')); return; }
      plainCamera(more); // this phone has no auto scanner (no Google Play services, or an old one): use the plain camera
    }
  };

  const readAva = async (s: Scan, forExp: boolean) => {
    if (home.data?.can_ai === false) { if (forExp) setExp(fromAi(s)); return; }
    setReading(true);
    try {
      const r = await post<{ scan: Scan }>(`/api/scn1/scans/${s.id}/ava`, {});
      setSaved(r.scan);
      if (forExp) setExp(fromAi(r.scan));
    } catch { if (forExp) setExp(fromAi(s)); } finally { setReading(false); }
  };
  const fromAi = (s: Scan) => {
    const e = s.ai?.expense || {};
    return { merchant: e.merchant || '', spent_on: e.date && isYmd(e.date) ? e.date : ymd(), amount: e.total != null ? String(e.total) : '', tax: e.tax != null ? String(e.tax) : '',
      category: e.category && CATS.includes(e.category) ? e.category : 'Other', method: 'personal' as Meth };
  };

  const save = async () => {
    const name = title.trim(); if (!name) { oops(t('Give your scan a name.')); return; }
    setBusy(t('Making your PDF…'));
    try {
      const k = out === 'exp' && !isBill(kind) ? 'Receipt' : kind;
      const files = await buildScan(pages, name, (s) => setBusy(t(s)));
      if (out === 'send') {
        const f = new File(Paths.cache, `${name.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') || 'scan'}.pdf`);
        try { f.delete(); } catch { /* not there */ }
        await f.write(files.pdf);
        setBusy('');
        await Sharing.shareAsync(f.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: name });
        return;
      }
      setBusy(t('Saving to OENOD…'));
      const r = await post<{ scan: Scan }>('/api/scn1/scans', { title: name, kind: k, dest: out === 'exp' ? 'Expenses' : dest, pages: pages.length, fingerprint: '', stamped: 0,
        pdf: files.pdfUrl, thumb: files.thumb, page1: files.page1 });
      setSaved(r.scan); setStep('done'); setExpDone(false); setExp(null);
      home.reload();
      readAva(r.scan, out === 'exp');
    } catch (e) { oops(e); } finally { setBusy(''); }
  };

  const addExpense = async () => {
    if (!saved || !exp) return;
    const amount = Number(String(exp.amount).replace(',', '.'));
    if (!(amount > 0)) { oops(t('Type the total from the receipt.')); return; }
    if (!isYmd(exp.spent_on)) { oops(t('Use a date like 2026-12-06.')); return; }
    setBusy(t('Adding the expense…'));
    try {
      await post('/api/exp5/item', { kind: 'receipt', spent_on: exp.spent_on, merchant: exp.merchant.trim(), category: exp.category, amount, tax: Number(String(exp.tax).replace(',', '.')) || 0,
        method: exp.method, file_id: saved.pdf_file_id, note: '' });
      await put(`/api/scn1/scans/${saved.id}`, { title: saved.title, dest: 'Expenses' }).catch(() => {});
      setExpDone(true);
    } catch (e) { oops(e); } finally { setBusy(''); }
  };

  const again = () => { setPages([]); setSaved(null); setExp(null); setStep('home'); };

  if (cam) return <CamShot onCancel={() => setCam(null)} onDone={(u) => { const more = cam.more; setCam(null); gotPages(u, more); }} />;

  const rotate = async () => {
    const u = pages[cur]; if (!u || turning) return;
    setTurning(true);
    try { const r = await manipulateAsync(u, [{ rotate: 90 }], { compress: 1, format: SaveFormat.JPEG }); setPages((p) => p.map((x, i) => (i === cur ? r.uri : x))); } catch (e) { oops(e); } finally { setTurning(false); }
  };
  const move = (d: number) => { const j = cur + d; if (j < 0 || j >= pages.length) return; setPages((p) => { const n = [...p]; [n[cur], n[j]] = [n[j], n[cur]]; return n; }); setCur(j); };
  const drop = () => { const n = pages.filter((_, i) => i !== cur); if (!n.length) { again(); return; } setPages(n); setCur(Math.min(cur, n.length - 1)); };
  const retake = async () => {
    if (Platform.OS === 'web') return;
    try {
      const r = await DocumentScanner.scanDocument({ croppedImageQuality: 100, maxNumDocuments: 1 } as any);
      const u = (r?.scannedImages || [])[0]; if (!u) return;
      const uri = u.startsWith('file:') || u.startsWith('content:') ? u : 'file://' + u;
      setPages((p) => p.map((x, i) => (i === cur ? uri : x)));
    } catch (e) { oops(e); }
  };

  if (step === 'edit' && pages.length) {
    const u = pages[Math.min(cur, pages.length - 1)];
    const tools: [IconName, string, () => void, boolean?][] = [
      ['arrow', t('Rotate'), rotate], ['scan', t('Retake'), retake], ['back', t('Move left'), () => move(-1), cur === 0], ['chevron', t('Move right'), () => move(1), cur >= pages.length - 1],
      ['x', t('Remove'), drop], ['plus', t('Add pages'), () => scan(true)],
    ];
    return (
      <ToolPage title={t('Your scan')} sub={pages.length > 1 ? `${t('Page')} ${cur + 1} / ${pages.length}` : t('Check it, then tap Next')}>
        <View style={{ height: Math.round(win.height * 0.56), borderRadius: 20, overflow: 'hidden', backgroundColor: '#0A0B10', alignItems: 'center', justifyContent: 'center' }}>
          <Image key={u} source={{ uri: u }} style={{ width: '100%', height: '100%' }} resizeMode="contain" accessibilityLabel={`${t('Page')} ${cur + 1}`} />
          {turning ? <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.35)' }}><ActivityIndicator color="#FFFFFF" /></View> : null}
          <View style={{ position: 'absolute', top: 10, left: 10, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99, backgroundColor: 'rgba(0,0,0,0.55)' }}>
            <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>{t('Full quality')}</Text>
          </View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2 }}>
          {tools.map(([ic, l, fn, off]) => (
            <Pressable key={l} onPress={fn} disabled={!!off || turning} accessibilityRole="button" accessibilityLabel={l}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 7, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 99, backgroundColor: V.surf2, borderWidth: 1, borderColor: V.line, opacity: off ? 0.4 : 1 }}>
              <Icon name={ic} size={16} color={V.ink} duo={false} />
              <Text style={{ color: V.ink, fontSize: 13.5, fontWeight: '700' }}>{l}</Text>
            </Pressable>
          ))}
        </ScrollView>
        {pages.length > 1 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2 }}>
            {pages.map((x, i) => (
              <Pressable key={x + i} onPress={() => setCur(i)} accessibilityRole="button" accessibilityLabel={`${t('Page')} ${i + 1}`}
                style={{ width: 58, height: 78, borderRadius: 10, overflow: 'hidden', borderWidth: 2, borderColor: i === cur ? V.blue : V.line, backgroundColor: V.surf2 }}>
                <Image source={{ uri: x }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
              </Pressable>
            ))}
          </ScrollView>
        ) : null}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Btn text={t('Back')} kind="dark" icon="back" onPress={again} style={{ flex: 1 }} />
          <Btn text={t('Next')} icon="check" onPress={() => setStep('save')} style={{ flex: 2 }} />
        </View>
      </ToolPage>
    );
  }

  if (step === 'save') {
    const opts: [Out, IconName, string, string][] = [
      ['oenod', 'doc', t('Save in OENOD'), t('PDF in your folder. Ava reads it.')],
      ['exp', 'cash', t('Save + add expense'), t('Ava fills in the expense for you.')],
      ['send', 'send', t('Send PDF'), t('WhatsApp, email, messages')],
    ];
    return (
      <ToolPage title={t('Save your scan')} sub={`${pages.length} ${pages.length === 1 ? t('page') : t('pages')}`}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 2 }}>
          {pages.map((u, i) => (
            <View key={u + i} style={{ width: 118, height: 160, borderRadius: 14, overflow: 'hidden', backgroundColor: V.surf2, borderWidth: 1, borderColor: V.line }}>
              <Image source={{ uri: u }} style={{ width: '100%', height: '100%' }} resizeMode="cover" accessibilityLabel={`${t('Page')} ${i + 1}`} />
              <Pressable onPress={() => { const n = pages.filter((_, j) => j !== i); if (!n.length) again(); else setPages(n); }} hitSlop={8} accessibilityRole="button" accessibilityLabel={`${t('Remove page')} ${i + 1}`}
                style={{ position: 'absolute', top: 6, right: 6, width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.55)' }}>
                <Icon name="x" size={13} color="#FFFFFF" duo={false} />
              </Pressable>
              <View style={{ position: 'absolute', left: 6, bottom: 6, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 99, backgroundColor: 'rgba(0,0,0,0.55)' }}>
                <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '700' }}>{i + 1}</Text>
              </View>
            </View>
          ))}
          <Pressable onPress={() => scan(true)} accessibilityRole="button" accessibilityLabel={t('Add pages')}
            style={{ width: 118, height: 160, borderRadius: 14, alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1.5, borderStyle: 'dashed', borderColor: V.ring }}>
            <Icon name="plus" size={20} color={V.ink} duo={false} />
            <Text style={{ color: V.ink, fontSize: 13, fontWeight: '600' }}>{t('Add pages')}</Text>
          </Pressable>
        </ScrollView>

        <Card title={t('How do you want to save it?')}>
          <View style={{ gap: 8 }} accessibilityRole="radiogroup">
            {opts.map(([k, ic, l, d]) => {
              const on = out === k;
              return (
                <Pressable key={k} onPress={() => { setOut(k); if (k === 'exp') setDest('Expenses'); else if (dest === 'Expenses' && !isBill(kind)) setDest(destFor(kind)); }}
                  accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={l}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 16, backgroundColor: on ? (V.dark ? 'rgba(61,91,245,0.18)' : '#EEF1FF') : V.surf2, borderWidth: 1.5, borderColor: on ? V.blue : V.line }}>
                  <Dot icon={ic} tone={on ? 'nv' : 'dk'} />
                  <View style={{ flex: 1 }}>
                    <Text style={[FH, { color: V.ink, fontSize: 15 }]}>{l}</Text>
                    <Text style={{ color: V.mute, fontSize: 12.5, marginTop: 2 }}>{d}</Text>
                  </View>
                  <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: on ? V.blue : V.ring, alignItems: 'center', justifyContent: 'center' }}>
                    {on ? <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: V.blue }} /> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </Card>

        <Card>
          <View style={{ gap: 14 }}>
            <In label={t('Name')} value={title} onChangeText={setTitle} maxLength={150} />
            {out !== 'send' ? (
              <>
                <Pick label={t('Type')} items={KINDS.map((k) => [k, t(k)] as [string, string])} value={kind} onChange={(k) => { setKind(k); setDest(out === 'exp' ? 'Expenses' : destFor(k)); }} />
                {out === 'oenod' ? <Pick label={t('Save to')} items={DESTS.map((k) => [k, t(k)] as [string, string])} value={dest} onChange={setDest} /> : null}
              </>
            ) : null}
            <Text style={{ color: V.mute, fontSize: 12.5, lineHeight: 18 }}>
              {out === 'oenod' ? t('Ava reads it right after you save: what it is, the key facts, and anything that needs a look.')
                : out === 'exp' ? t('Saved in Expenses. Ava reads the store, date, total and tax, then you check them.')
                : t('Makes a PDF and opens your phone’s share menu. Nothing is saved in OENOD.')}
            </Text>
          </View>
        </Card>

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Btn text={t('Back')} kind="dark" icon="back" onPress={() => setStep('edit')} style={{ flex: 1 }} disabled={!!busy} />
          <Btn text={busy || (out === 'send' ? t('Send') : out === 'exp' ? t('Save + add expense') : t('Save'))} icon={out === 'send' ? 'send' : 'check'} busy={!!busy} onPress={save} style={{ flex: 2 }} />
        </View>
      </ToolPage>
    );
  }

  if (step === 'done' && saved) {
    const sum = saved.ai?.summary || saved.summary || '';
    return (
      <ToolPage title={t('Saved')} sub={saved.title}>
        <Card>
          <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
            <Image source={{ uri: `${BASE}/api/scn1/scans/${saved.id}/file?t=thumb` }} style={{ width: 64, height: 84, borderRadius: 10, backgroundColor: V.surf2 }} accessibilityLabel={saved.title} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[FH, { color: V.ink, fontSize: 16 }]} numberOfLines={2}>{saved.title}</Text>
              <Text style={{ color: V.mute, fontSize: 13 }}>{t(saved.kind)} · {t(saved.dest)} · {saved.pages} {saved.pages === 1 ? t('page') : t('pages')}</Text>
              <View style={{ flexDirection: 'row' }}><Tag text={t('In OENOD Scan')} tone="good" /></View>
            </View>
          </View>
        </Card>

        <Card title={t('Ava')}>
          {reading ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }}><Dot icon="spark" tone="nv" /><Text style={{ color: V.ink, fontSize: 14.5 }}>{t('Ava is reading it…')}</Text></View>
          ) : sum ? <Text style={{ color: V.ink, fontSize: 14.5, lineHeight: 21 }}>{sum}</Text>
            : <Text style={{ color: V.mute, fontSize: 13.5 }}>{t('Open it in OENOD Scan to ask Ava about it.')}</Text>}
        </Card>

        {exp && !expDone ? (
          <Card title={t('Check the expense')}>
            <View style={{ gap: 12 }}>
              <In label={t('Store')} value={exp.merchant} onChangeText={(v) => setExp({ ...exp, merchant: v })} />
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <In label={t('Total')} value={exp.amount} onChangeText={(v) => setExp({ ...exp, amount: v })} keyboardType="decimal-pad" style={{ flex: 1 }} />
                <In label={t('Tax')} value={exp.tax} onChangeText={(v) => setExp({ ...exp, tax: v })} keyboardType="decimal-pad" style={{ flex: 1 }} />
              </View>
              <In label={t('Date')} value={exp.spent_on} onChangeText={(v) => setExp({ ...exp, spent_on: v })} placeholder="YYYY-MM-DD" />
              <Pick label={t('Category')} items={CATS.map((c) => [c, t(c)] as [string, string])} value={exp.category} onChange={(v) => setExp({ ...exp, category: v })} />
              <Pick label={t('Paid with')} items={[['personal', t('My money')], ['company_card', t('Company card')], ['cash', t('Cash')]] as [Meth, string][]} value={exp.method} onChange={(v) => setExp({ ...exp, method: v })} />
              <Btn text={busy || t('Add expense')} icon="check" busy={!!busy} onPress={addExpense} />
            </View>
          </Card>
        ) : null}
        {expDone ? <Card><View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Dot icon="check" tone="good" /><Text style={{ color: V.ink, fontSize: 14.5, flex: 1 }}>{t('Expense added. Your manager sees it in Expenses.')}</Text></View></Card> : null}

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Btn text={t('All scans')} kind="dark" icon="grid" onPress={allScans} style={{ flex: 1 }} />
          <Btn text={t('Scan another')} icon="scan" onPress={again} style={{ flex: 1 }} />
        </View>
      </ToolPage>
    );
  }

  const recent = (home.data?.scans || []).slice(0, 8);
  return (
    <ToolPage title={t('OENOD Scan')} sub={t('Scan to PDF. Ava reads it for you.')} right="grid" rightLabel={t('All scans')} onRight={allScans}
      refreshing={home.refreshing} onRefresh={home.refresh}>
      <View style={{ borderRadius: 24, padding: 18, gap: 14, backgroundColor: '#0A0B10', shadowColor: '#1A2FCF', shadowOpacity: 0.35, shadowRadius: 22, shadowOffset: { width: 0, height: 14 }, elevation: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1A2FCF' }}><Icon name="scan" size={24} color="#FFFFFF" duo={false} /></View>
          <View style={{ flex: 1 }}>
            <Text style={[FH, { color: '#FFFFFF', fontSize: 18 }]}>{t('Point at the page')}</Text>
            <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 13, marginTop: 2 }}>{t('It finds the edges, crops and straightens it for you.')}</Text>
          </View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {MODES.map(([k, l]) => {
            const on = mode === k;
            return (
              <Pressable key={k} onPress={() => setMode(k)} accessibilityRole="radio" accessibilityState={{ checked: on }}
                style={{ paddingVertical: 8, paddingHorizontal: 13, borderRadius: 99, backgroundColor: on ? '#FFFFFF' : 'rgba(255,255,255,0.1)', borderWidth: 1, borderColor: on ? '#FFFFFF' : 'rgba(255,255,255,0.18)' }}>
                <Text style={{ color: on ? '#000C58' : '#FFFFFF', fontSize: 13.5, fontWeight: '700' }}>{t(l)}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <Btn text={mode === 'Receipt' ? t('Scan a receipt') : t('Scan a document')} icon="scan" kind="blue" onPress={() => scan(false)} />
      </View>

      <Card title={t('Recent scans')} right={recent.length ? t('See all') : undefined} onRight={allScans}>
        {home.loading || home.error ? <State loading={home.loading} error={home.error} onRetry={home.reload} />
          : recent.length ? recent.map((s) => (
            <Item key={s.id} left={<Image source={{ uri: `${BASE}/api/scn1/scans/${s.id}/file?t=thumb` }} style={{ width: 40, height: 52, borderRadius: 8, backgroundColor: V.surf2 }} />}
              title={s.title} sub={`${t(s.kind)} · ${t(s.dest)}`} right={when(s.created_at)} rightSub={s.read ? <Tag text={t('Ava read it')} tone="info" /> : undefined} onPress={allScans} />
          )) : <None icon="scan" title={t('No scans yet')} sub={t('Your first scan shows up here and on oenod.com.')} />}
      </Card>
    </ToolPage>
  );
}

/** Plain camera for phones without the auto scanner: snap one or more pages, then Done. */
function CamShot({ onCancel, onDone }: { onCancel: () => void; onDone: (uris: string[]) => void }) {
  const ref = useRef<any>(null);
  const insets = useSafeAreaInsets();
  const [shots, setShots] = useState<string[]>([]);
  const [snapping, setSnapping] = useState(false);
  const snap = async () => {
    if (!ref.current || snapping) return;
    setSnapping(true);
    try { const p = await ref.current.takePictureAsync({ quality: 1 }); if (p?.uri) setShots((s) => [...s, p.uri]); } catch (e) { oops(e); } finally { setSnapping(false); }
  };
  return (
    <Modal visible animationType="slide" onRequestClose={onCancel}>
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        <CameraView ref={ref} style={{ flex: 1 }} facing="back" />
        <View pointerEvents="none" style={{ position: 'absolute', left: 24, right: 24, top: insets.top + 70, bottom: insets.bottom + 170, borderRadius: 18, borderWidth: 2, borderColor: 'rgba(255,255,255,0.7)' }} />
        <View style={{ position: 'absolute', top: insets.top + 14, left: 16, right: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Pressable onPress={onCancel} accessibilityRole="button" accessibilityLabel={t('Cancel')} style={{ paddingVertical: 8, paddingHorizontal: 14, borderRadius: 99, backgroundColor: 'rgba(0,0,0,0.5)' }}>
            <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>{t('Cancel')}</Text>
          </Pressable>
          <Text style={{ color: '#FFFFFF', fontSize: 13.5, fontWeight: '600', backgroundColor: 'rgba(0,0,0,0.5)', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 99, overflow: 'hidden' }}>{t('Fit the page inside the frame')}</Text>
        </View>
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 28 }}>
          <View style={{ width: 64, height: 64, borderRadius: 12, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.12)' }}>
            {shots.length ? <Image source={{ uri: shots[shots.length - 1] }} style={{ width: '100%', height: '100%' }} /> : null}
          </View>
          <Pressable onPress={snap} accessibilityRole="button" accessibilityLabel={t('Take picture')}
            style={{ width: 78, height: 78, borderRadius: 39, borderWidth: 5, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
            {snapping ? <ActivityIndicator color="#FFFFFF" /> : <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: '#FFFFFF' }} />}
          </Pressable>
          <Pressable onPress={() => onDone(shots)} disabled={!shots.length} accessibilityRole="button" accessibilityLabel={t('Done')}
            style={{ minWidth: 64, height: 44, borderRadius: 22, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: shots.length ? '#3D5BF5' : 'rgba(255,255,255,0.15)' }}>
            <Text style={{ color: '#FFFFFF', fontWeight: '800' }}>{shots.length ? `${t('Done')} (${shots.length})` : t('Done')}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
