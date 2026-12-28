// 5.3 bpi1: Snap a bill, built into the app (website: Inventory > Pro tools > Snap a bill, ip2.js drawBill).
// Snap a supplier bill -> OENOD AI reads every line -> "Where should this go?" (Stock and books / Books only / Stock only)
// -> check the lines -> Approve. Nothing is filed until the tap. Expenses and OENOD Scan hand their photo here too.
import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Platform, Pressable, Switch, Text, View } from 'react-native';
import { useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import DocumentScanner from 'react-native-document-scanner-plugin';
import { ApiError, get, post } from '../lib/api';
import { useLoad } from '../lib/useLoad';
import { date, money } from '../lib/format';
import { t } from '../lib/i18n';
import { billData, takeBill, type Where } from '../lib/billHand';
import { CamShot } from '../ui/CamShot';
import { WhereGo } from '../ui/WhereGo';
import { FH, V } from '../ui/M6';
import { Btn, Card, Dot, In, Item, None, Search, Sheet, Tag, ToolPage, oops } from '../ui/T1';

type Match = { id: number; name: string; stock_unit: string; qty: number; cost: number; old_cost?: number; change?: number; units_ok?: boolean };
type Line = { name: string; qty: number; unit: string; unit_price: number | null; code?: string | null; match?: Match | null };
type Dup = { bill?: { id: number; number: string | null; vendor_name: string; total: number }; expense?: { merchant: string; amount: number; spent_on: string }; stock?: boolean };
type Read = { supplier: string | null; number: string | null; date: string | null; subtotal: number | null; tax: number | null; total: number | null; lines: Line[]; where?: string;
  dup?: Dup; account?: string; account_name?: string; file_id: number | null; file_hash: string | null; po?: { id: number; number: string; supplier: string } | null };
type Row = { l: Line; on: boolean; pid: number | null; qty: string; cost: string };
type Res = { items: number; value: number; po: string | null; bill: { id: number; vendor: string; number: string | null; total: number; due: string } | null };
type It = { id: number; name: string; unit: string | null; cost: number };

const n = (s: string) => Number(String(s).replace(',', '.'));
const s4 = (v: number | null | undefined) => (v == null ? '' : String(Math.round(Number(v) * 10000) / 10000));

export default function BillSnap() {
  const inv = useLoad(() => get<{ items: It[] }>('/api/inv7'), [], 'k:/api/inv7');
  const items = inv.data?.items || [];
  const [perm, askPerm] = useCameraPermissions();
  const [cam, setCam] = useState(false);
  const [reading, setReading] = useState(false);
  const [r, setR] = useState<Read | null>(null);
  const [where, setWhere] = useState<Where | null>(null);
  const [suggest, setSuggest] = useState<Where>('both');
  const [bill, setBill] = useState({ supplier: '', number: '', date: '', subtotal: '', tax: '', total: '' });
  const [rows, setRows] = useState<Row[]>([]);
  const [po, setPo] = useState(true);
  const [pickFor, setPickFor] = useState<number | null>(null);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Res | null>(null);

  const read = async (data: string, handed?: Where) => {
    setReading(true); setR(null); setDone(null);
    try {
      const x = await post<Read>('/api/inv7/ip/bill', { data });
      const sug: Where = x.where === 'none' ? 'stock' : (['both', 'books', 'stock'].includes(String(x.where)) ? x.where as Where : 'both');
      setSuggest(sug); setWhere(handed || null);
      setBill({ supplier: x.supplier || '', number: x.number || '', date: x.date || '', subtotal: x.subtotal == null ? '' : String(x.subtotal), tax: String(x.tax ?? 0), total: x.total == null ? '' : String(x.total) });
      setRows(x.lines.map((l) => ({ l, on: !!(l.match && l.match.units_ok && l.qty > 0), pid: l.match ? l.match.id : null, qty: s4(l.match ? l.match.qty : l.qty), cost: s4(l.match ? l.match.cost : l.unit_price) })));
      setPo(true); setR(x);
    } catch (e) { oops(e); } finally { setReading(false); }
  };
  useEffect(() => { const h = takeBill(); if (h) read(h.data, h.where); }, []);

  const got = async (uri?: string) => { if (!uri) return; try { read(await billData(uri)); } catch (e) { oops(e); } };
  const snap = async () => {
    if (Platform.OS !== 'web') {
      try {
        const x = await DocumentScanner.scanDocument({ croppedImageQuality: 100, maxNumDocuments: 1 } as any);
        const u = (x?.scannedImages || [])[0]; if (!u) return;
        return got(u.startsWith('file:') || u.startsWith('content:') ? u : 'file://' + u);
      } catch (e: any) { if (/permission|denied/i.test(String(e?.message || e)) && !/play services/i.test(String(e?.message || e))) return oops(t('Camera is off for OENOD. Turn it on in your phone Settings to scan.')); }
    }
    if (!perm?.granted) { const p = await askPerm(); if (!p.granted) return oops(t('Camera is off for OENOD. Turn it on in your phone Settings to scan.')); }
    setCam(true);
  };

  const setBillF = (k: keyof typeof bill, v: string) => {
    const b = { ...bill, [k]: v };
    if (k === 'subtotal' || k === 'tax') b.total = String(Math.round(((n(b.subtotal) || 0) + (n(b.tax) || 0)) * 100) / 100);
    setBill(b);
  };
  const setRow = (i: number, p: Partial<Row>) => setRows((rs) => rs.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const itemOf = (pid: number | null) => items.find((x) => x.id === pid);
  const onRows = rows.filter((x) => x.on && x.pid && n(x.qty) > 0);
  const value = onRows.reduce((a, x) => a + n(x.qty) * (n(x.cost) || 0), 0);
  const dup = r?.dup || {};
  const dupTxt = dup.bill ? t('This invoice is already in your books: bill {n} from {s}, {t}.', { n: dup.bill.number || '#' + dup.bill.id, s: dup.bill.vendor_name, t: money(dup.bill.total, 2) })
    : dup.expense ? t('This invoice is already in your books as an expense: {s} {t} on {d}.', { s: dup.expense.merchant, t: money(dup.expense.amount, 2), d: date(dup.expense.spent_on) }) : '';
  const list = useMemo(() => { const s = q.trim().toLowerCase(); return items.filter((x) => !s || x.name.toLowerCase().includes(s)).slice(0, 120); }, [items, q]);

  const apply = async (w: Where) => {
    if (!r) return;
    if (w !== 'books' && !onRows.length) return oops(t('Type an amount for at least one line.'));
    if (w !== 'stock' && !bill.supplier.trim()) return oops(t('Who is the invoice from? Type the supplier name.'));
    const ref = ((r.supplier ? r.supplier + ' ' : '') + (r.number ? '#' + r.number : t('bill'))).slice(0, 80);
    setBusy(true);
    try {
      const res = await post<Res>('/api/inv7/ip/bill/apply', { where: w, file_id: r.file_id, file_hash: r.file_hash, ref, po_id: r.po && po && w !== 'books' ? r.po.id : undefined,
        bill: { supplier: bill.supplier.trim(), number: bill.number.trim(), date: bill.date, subtotal: n(bill.subtotal) || 0, tax: n(bill.tax) || 0, total: n(bill.total) || 0 },
        lines: w === 'books' ? [] : onRows.map((x) => ({ product_id: x.pid, qty: n(x.qty), unit_cost: x.cost === '' ? null : n(x.cost) })) });
      setDone(res); inv.reload();
    } catch (e: any) {
      if (e instanceof ApiError && e.status === 409 && w !== 'stock') {
        Alert.alert(t('Already in your books'), e.message, [{ text: t('Cancel'), style: 'cancel' }, { text: t('Stock only'), onPress: () => { setWhere('stock'); apply('stock'); } }]);
      } else oops(e);
    } finally { setBusy(false); }
  };
  const again = () => { setR(null); setDone(null); setWhere(null); snap(); };

  if (cam) return <CamShot onCancel={() => setCam(false)} onDone={(u) => { setCam(false); got(u[0]); }} />;

  if (done) {
    const parts = [done.items ? t('{n} items added to stock', { n: done.items }) : '', done.bill ? t('bill {n} added to your books', { n: done.bill.number || '#' + done.bill.id }) : ''].filter(Boolean);
    return (
      <ToolPage title={t('Done')} sub={parts.join(' · ')}>
        <Card>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <Dot icon="check" tone="good" />
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={[FH, { color: V.ink, fontSize: 16 }]}>{parts.join(' · ')}</Text>
              {done.items ? <Text style={{ color: V.mute, fontSize: 13 }}>{t('Worth {v} at cost.', { v: money(done.value, 2) })}</Text> : null}
              {done.bill ? <Text style={{ color: V.mute, fontSize: 13 }}>{t('Bill of {t} is in Bills to pay, due {d}. The bank payment to {s} pays it.', { t: money(done.bill.total, 2), d: date(done.bill.due), s: done.bill.vendor })}</Text>
                : <Text style={{ color: V.mute, fontSize: 13 }}>{t('Stock only: the cost of this invoice is not in your books.')}</Text>}
            </View>
          </View>
        </Card>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Btn text={t('Inventory')} kind="dark" icon="grid" onPress={() => router.replace('/inventory' as any)} style={{ flex: 1 }} />
          <Btn text={t('Snap another bill')} icon="scan" onPress={again} style={{ flex: 1 }} />
        </View>
      </ToolPage>
    );
  }

  if (reading || !r) {
    return (
      <ToolPage title={t('Snap a bill')} sub={t('OENOD AI reads every line and matches it to your items.')}>
        {reading ? (
          <Card><View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 }}><Dot icon="spark" tone="nv" /><Text style={{ color: V.ink, fontSize: 14.5 }}>{t('OENOD AI is reading your bill…')}</Text></View></Card>
        ) : (
          <>
            <Card>
              <View style={{ gap: 10 }}>
                {[t('Snap the bill. Any supplier, any layout.'), t('Pick where it goes: stock, books or both.'), t('Check the lines, then tap Approve.')].map((x, i) => (
                  <View key={i} style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                    <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: V.blue, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#FFFFFF', fontWeight: '800' }}>{i + 1}</Text></View>
                    <Text style={{ color: V.ink, fontSize: 14, flex: 1 }}>{x}</Text>
                  </View>
                ))}
              </View>
            </Card>
            <Btn text={t('Take a photo of the bill')} icon="scan" kind="blue" onPress={snap} />
          </>
        )}
      </ToolPage>
    );
  }

  const w = where;
  return (
    <ToolPage title={r.supplier ? t('Bill from {s}', { s: r.supplier }) : t('Your bill')} sub={t('{n} lines read · {m} matched to your items', { n: r.lines.length, m: rows.filter((x) => x.pid).length })}>
      <Card>
        <WhereGo suggest={suggest} value={w} onPick={setWhere} />
        {dupTxt || dup.stock ? (
          <View style={{ marginTop: 10, padding: 11, borderRadius: 12, backgroundColor: '#FFF3DC' }}>
            <Text style={{ color: '#93500B', fontSize: 13, lineHeight: 18 }}>
              {dupTxt ? dupTxt + ' ' + (dup.stock ? t('The items from it were already added to stock.') : t('So only the items are added, to keep it from counting twice.'))
                : t('The items from this invoice were already added to stock. Pick Books only to put the invoice in Accounting.')}
            </Text>
          </View>
        ) : null}
      </Card>
      {w ? (
        <>
          {w !== 'stock' ? (
            <Card title={t('The bill')}>
              <View style={{ gap: 10 }}>
                <In label={t('Supplier')} value={bill.supplier} onChangeText={(v) => setBillF('supplier', v)} />
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <In label={t('Invoice number')} value={bill.number} onChangeText={(v) => setBillF('number', v)} style={{ flex: 1 }} />
                  <In label={t('Date')} value={bill.date} onChangeText={(v) => setBillF('date', v)} placeholder="YYYY-MM-DD" style={{ flex: 1 }} />
                </View>
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <In label={t('Before tax')} value={bill.subtotal} onChangeText={(v) => setBillF('subtotal', v)} keyboardType="decimal-pad" style={{ flex: 1 }} />
                  <In label={t('GST')} value={bill.tax} onChangeText={(v) => setBillF('tax', v)} keyboardType="decimal-pad" style={{ flex: 1 }} />
                  <In label={t('Total')} value={bill.total} onChangeText={(v) => setBillF('total', v)} keyboardType="decimal-pad" style={{ flex: 1 }} />
                </View>
                <Text style={{ color: V.mute, fontSize: 12.5, lineHeight: 17 }}>{t('The bill goes to {a} with its GST, due in 30 days. The bank payment to this supplier pays it, so it is never counted twice.', { a: r.account_name || r.account || t('Cost of goods sold') })}</Text>
              </View>
            </Card>
          ) : null}
          {w !== 'books' ? (
            <Card title={t('Lines')} right={t('{n} of {t}', { n: onRows.length, t: rows.length })}>
              {r.po ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingBottom: 8 }}>
                  <Switch value={po} onValueChange={setPo} accessibilityLabel={t('Mark your order as received')} />
                  <Text style={{ color: V.ink, fontSize: 13.5, flex: 1 }}>{t('Mark your order {n} from {s} as received', { n: r.po.number, s: r.po.supplier })}</Text>
                </View>
              ) : null}
              {rows.length ? rows.map((x, i) => {
                const it = itemOf(x.pid);
                const ch = it && it.cost > 0 && n(x.cost) > 0 ? ((n(x.cost) - it.cost) / it.cost) * 100 : null;
                return (
                  <View key={i} style={{ paddingVertical: 10, gap: 8, borderTopWidth: i ? 1 : 0, borderTopColor: V.line, opacity: x.on ? 1 : 0.55 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <Switch value={x.on} disabled={!x.pid} onValueChange={(v) => setRow(i, { on: v })} accessibilityLabel={t('Add this line')} />
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: V.ink, fontSize: 14.5, fontWeight: '700' }} numberOfLines={2}>{x.l.name}</Text>
                        <Text style={{ color: V.mute, fontSize: 12.5 }}>{`${s4(x.l.qty)} ${x.l.unit || ''}${x.l.unit_price != null ? ' × ' + money(x.l.unit_price, 2) : ''}`}</Text>
                      </View>
                      {ch != null ? (Math.abs(ch) < 0.5 ? <Tag text={t('Same price')} /> : <Tag text={`${ch > 0 ? '▲' : '▼'} ${Math.abs(ch).toFixed(Math.abs(ch) < 10 ? 1 : 0)}%`} tone={ch > 0 ? 'bad' : 'good'} />) : null}
                    </View>
                    <Pressable onPress={() => { setQ(''); setPickFor(i); }} accessibilityRole="button" accessibilityLabel={t('Your item')}
                      style={{ padding: 10, borderRadius: 12, backgroundColor: V.surf2, borderWidth: 1, borderColor: x.pid ? V.line : V.blue }}>
                      <Text style={{ color: V.mute, fontSize: 11.5, fontWeight: '600' }}>{t('Your item')}</Text>
                      <Text style={{ color: V.ink, fontSize: 14, fontWeight: '600' }} numberOfLines={1}>{it ? it.name + (it.unit ? ` (${it.unit})` : '') : t('Not in my items · skip')}</Text>
                    </Pressable>
                    {x.pid ? (
                      <View style={{ flexDirection: 'row', gap: 10 }}>
                        <In label={t('Amount in {u}', { u: it?.unit || t('each') })} value={x.qty} onChangeText={(v) => setRow(i, { qty: v })} keyboardType="decimal-pad" style={{ flex: 1 }} />
                        <In label={t('Cost per {u}', { u: it?.unit || t('each') })} value={x.cost} onChangeText={(v) => setRow(i, { cost: v })} keyboardType="decimal-pad" style={{ flex: 1 }} />
                      </View>
                    ) : null}
                  </View>
                );
              }) : <None icon="doc" title={t('No lines found on this picture')} sub={t('Make sure the whole bill is in the photo, flat and sharp.')} />}
            </Card>
          ) : null}
          <Text style={{ color: V.mute, fontSize: 13, textAlign: 'center' }}>
            {w === 'books' ? t('Bill of {v} goes to your books', { v: money(n(bill.total) || 0, 2) }) : t('{n} of {t} lines will be added · {v}', { n: onRows.length, t: rows.length, v: money(value, 2) })}
          </Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Btn text={t('Another bill')} kind="dark" icon="scan" onPress={again} style={{ flex: 1 }} />
            <Btn text={t(w === 'both' ? 'Approve all' : w === 'books' ? 'Add to my books' : 'Add to stock only')} icon="check" kind="blue" busy={busy} onPress={() => apply(w)} style={{ flex: 2 }} />
          </View>
        </>
      ) : null}
      <Sheet open={pickFor != null} title={t('Your item')} onClose={() => setPickFor(null)}>
        <Search value={q} onChange={setQ} placeholder={t('Search your items')} />
        <Item title={t('Not in my items · skip')} onPress={() => { if (pickFor != null) setRow(pickFor, { pid: null, on: false }); setPickFor(null); }} />
        {list.map((x) => (
          <Item key={x.id} title={x.name} sub={[x.unit, x.cost ? money(x.cost, 2) : null].filter(Boolean).join(' · ')}
            onPress={() => {
              if (pickFor == null) return;
              const row = rows[pickFor]; const m = row.l.match;
              const same = m && m.id === x.id;
              setRow(pickFor, { pid: x.id, on: true, qty: s4(same ? m!.qty : row.l.qty), cost: s4(same ? m!.cost : row.l.unit_price) });
              setPickFor(null);
            }} />
        ))}
      </Sheet>
    </ToolPage>
  );
}
