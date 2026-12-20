/* 5.1 Check & fix hours (same as the website's tsq8 window, Ahmed 12-20): one punch, its shift, what to pay
 * (scheduled / time clock / a different time), break, a reason, then Save or Save and approve. Approved punches are
 * locked with who and when; the owner (or a manager the owner allows) can reopen or delete them with a reason. */
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { get, post, put } from '../lib/api';
import { t } from '../lib/i18n';
import { V, FH } from './M6';
import { Btn, Sheet, Tag, oops, sure } from './T1';

type Lock = { approved: boolean; by: string | null; at: string | null } | null;
type Punch = { id: number; employee_id: number; location_id: number | null; clock_in: string; clock_out: string | null; break_minutes: number; status: string; note: string | null; lock: Lock; paid: boolean; paid_msg: string | null; waiting: boolean };
type Shift = { id: number; starts_at: string; ends_at: string; break_minutes: number } | null;
type D = { punch: Punch; person: { id: number; name: string } | null; shift: Shift; reasons: string[]; owner: boolean; can_fix: boolean; can_del: boolean };

const G: [string, string, string[]][] = [
  ['late', 'Late', ['Traffic', 'Bus or ride was late', 'Weather or roads', 'Sick or family', 'Told me ahead']],
  ['early', 'Left early', ['Slow day, sent home', 'Felt sick', 'Appointment', 'Manager agreed']],
  ['over', 'Came early or stayed late', ['Busy', 'Covered for someone', 'Closing took longer', 'Extra time was approved']],
  ['punch', 'Punch problem', ['Forgot to clock in', 'Forgot to clock out', 'Phone or app problem', 'Wrong time punched']],
  ['brk', 'Break', ['Took a break but forgot to clock it', 'Worker confirmed the break', 'Break required by law']],
  ['pay', 'Pay', ['Pay the scheduled time only', 'Pay what they really worked']],
  ['ok', 'Approve', ['Hours checked and correct', 'Matches the schedule', 'Worker confirmed the hours']],
];
const REOPEN = ['Wrong time was approved', 'Approved by mistake', 'Worker asked for a change', 'Missing break or hours', 'Punched by mistake', 'Duplicate punch'];

const utc = (s?: string | null) => (s ? new Date(String(s).replace(' ', 'T') + (/[zZ+]/.test(String(s).slice(10)) ? '' : 'Z')) : null);
const iso = (d: Date) => d.toISOString().replace(/\.\d{3}Z$/, 'Z');
const tm = (d: Date | null) => (d ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '—');
const dur = (m: number) => { const n = Math.max(0, Math.round(m)); const h = Math.floor(n / 60); return h ? `${h}h${n % 60 ? ` ${String(n % 60).padStart(2, '0')}m` : ''}` : `${n}m`; };
const hhmm = (d: Date | null) => (d ? `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : '');
/** "9:30", "930", "9:30 pm", "21:30" on the same day as base. */
function parseAt(base: Date, s: string): Date | null {
  const m = s.trim().toLowerCase().match(/^(\d{1,2}):?(\d{2})?\s*(am|pm|a|p)?$/);
  if (!m) return null;
  let h = Number(m[1]); const mi = Number(m[2] || 0);
  if (m[3]?.startsWith('p') && h < 12) h += 12;
  if (m[3]?.startsWith('a') && h === 12) h = 0;
  if (h > 23 || mi > 59) return null;
  const d = new Date(base); d.setHours(h, mi, 0, 0); return d;
}

function Chip({ text, on, onPress, dashed }: { text: string; on?: boolean; onPress: () => void; dashed?: boolean }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!on }}
      style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 99, backgroundColor: on ? '#000C58' : V.surf, borderWidth: 1, borderColor: on ? '#000C58' : V.line, borderStyle: dashed ? 'dashed' : 'solid' }}>
      <Text style={{ color: on ? '#FFFFFF' : V.ink, fontSize: 13, fontWeight: '600' }}>{text}</Text>
    </Pressable>
  );
}
function Tile({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: string }) {
  return (
    <View style={{ flex: 1, borderRadius: 16, padding: 12, backgroundColor: V.surf, borderWidth: 1, borderColor: V.line, gap: 2 }}>
      <Text style={{ color: V.mute, fontSize: 11.5, fontWeight: '700' }}>{label}</Text>
      <Text style={{ color: tone || V.ink, fontSize: 15, fontWeight: '800' }} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      {sub ? <Text style={{ color: V.mute, fontSize: 11.5 }} numberOfLines={1}>{sub}</Text> : null}
    </View>
  );
}
const H = ({ text }: { text: string }) => <Text style={{ color: V.ink, fontSize: 14.5, fontWeight: '800', marginTop: 2 }}>{text}</Text>;

export function CheckHours({ id, onClose, onDone }: { id: number | null; onClose: () => void; onDone: () => void }) {
  const [d, setD] = useState<D | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [pay, setPay] = useState<'clock' | 'shift' | 'other'>('clock');
  const [a, setA] = useState(''); const [b, setB] = useState('');
  const [brk, setBrk] = useState(0);
  const [why, setWhy] = useState(''); const [own, setOwn] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [reopen, setReopen] = useState(false);

  const load = () => {
    if (!id) return;
    setErr(null);
    get<D>(`/api/tsq8/punch?id=${id}`).then((r) => {
      setD(r); setPay('clock'); setBrk(r.punch.break_minutes || 0); setWhy(''); setOwn(''); setReopen(false);
      setA(hhmm(utc(r.punch.clock_in))); setB(hhmm(utc(r.punch.clock_out)));
    }).catch((e) => setErr(String(e?.message || e)));
  };
  useEffect(() => { setD(null); load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const p = d?.punch; const s = d?.shift || null;
  const pin = utc(p?.clock_in), pout = utc(p?.clock_out), sin = utc(s?.starts_at), sout = utc(s?.ends_at);
  const locked = !!p?.lock?.approved;
  const c = useMemo(() => {
    if (!pin) return { a: null as Date | null, b: null as Date | null, err: '' };
    if (pay === 'shift' && sin && sout) return { a: sin, b: sout, err: '' };
    if (pay === 'other') {
      const x = parseAt(pin, a); let y = b ? parseAt(pin, b) : null;
      if (!x) return { a: null, b: null, err: t('Type the start time, like 9:00 or 9:00 pm.') };
      if (b && !y) return { a: x, b: null, err: t('Type the end time, like 5:30 pm.') };
      if (y && y <= x) y = new Date(y.getTime() + 86400000); // past midnight
      return { a: x, b: y, err: '' };
    }
    return { a: pin, b: pout, err: '' };
  }, [pay, a, b, p?.clock_in, p?.clock_out, s?.starts_at, s?.ends_at]); // eslint-disable-line react-hooks/exhaustive-deps
  const clockMin = pin && pout ? (pout.getTime() - pin.getTime()) / 60000 - (p?.break_minutes || 0) : 0;
  const paidMin = c.a && c.b ? (c.b.getTime() - c.a.getTime()) / 60000 - brk : 0;
  const changed = !!p && (brk !== (p.break_minutes || 0) || (c.a?.getTime() ?? 0) !== (pin?.getTime() ?? 0) || (c.b?.getTime() ?? 0) !== (pout?.getTime() ?? 0));
  const shiftMin = sin && sout ? (sout.getTime() - sin.getTime()) / 60000 - (s?.break_minutes || 0) : 0;

  // Reasons that fit this punch first.
  const fit = useMemo(() => {
    const k: string[] = [];
    if (pin && sin && pin.getTime() - sin.getTime() > 5 * 60000) k.push('late');
    if (pout && sout && sout.getTime() - pout.getTime() > 5 * 60000) k.push('early');
    if ((pin && sin && sin.getTime() - pin.getTime() > 5 * 60000) || (pout && sout && pout.getTime() - sout.getTime() > 5 * 60000)) k.push('over');
    if (!pout) k.push('punch');
    if (brk !== (p?.break_minutes || 0) || (!p?.break_minutes && clockMin >= 300)) k.push('brk');
    if (pay !== 'clock') k.push('pay');
    k.push('ok');
    return G.filter((g) => k.includes(g[0]));
  }, [p?.id, pay, brk]); // eslint-disable-line react-hooks/exhaustive-deps
  const reason = (own.trim() || why).trim();

  const save = async (approve: boolean) => {
    if (!p) return;
    if (c.err) return oops(c.err);
    if (changed && !reason) return oops(t('Pick a reason or write one. It is saved in the history.'));
    if (approve && !c.b) return oops(t('Add the end time first.'));
    setBusy(approve ? 'ap' : 'sv');
    try {
      if (changed) await put(`/api/time/${p.id}`, { employee_id: p.employee_id, location_id: p.location_id, clock_in: iso(c.a!), clock_out: c.b ? iso(c.b) : null, break_minutes: brk, reason, note: reason });
      if (own.trim()) post('/api/tsq8/reason', { text: own.trim() }).catch(() => {});
      if (approve) {
        const r = await post<{ waiting?: string[]; own_skipped?: boolean }>('/api/time/approve', { ids: [p.id], note: reason || t('Hours checked and correct') });
        if (r?.waiting?.length) oops(t('Answer the open question first in Time clock › Needs you: {n}.', { n: r.waiting.join(', ') }));
      }
      onDone(); onClose();
    } catch (e) { oops(e); load(); } finally { setBusy(null); }
  };
  const doReopen = async () => {
    if (!p || !reason) return oops(t('Pick a reason or write one. It is saved in the history.'));
    setBusy('re');
    try { await post('/api/tsq8/reopen', { id: p.id, reason }); onDone(); load(); } catch (e) { oops(e); } finally { setBusy(null); }
  };
  const doDelete = () => {
    if (!p) return;
    if (!reason) return oops(t('Pick a reason or write one. It is saved in the history.'));
    sure(t('Delete this punch?'), t('The hours are removed. The old times stay in Punch changes with your reason.'), t('Delete'), async () => {
      setBusy('del');
      try { await post('/api/tsq8/delete', { id: p.id, reason }); onDone(); onClose(); } catch (e) { oops(e); } finally { setBusy(null); }
    }, true);
  };

  const dayTxt = pin ? pin.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' }) : '';
  const diff = shiftMin ? clockMin - shiftMin : 0;
  return (
    <Sheet open={!!id} title={t('Check & fix hours')} onClose={onClose}>
      {err ? <Text style={{ color: '#C62828', fontSize: 14 }}>{err}</Text> : null}
      {!d && !err ? <Text style={{ color: V.mute, fontSize: 14 }}>{t('Loading…')}</Text> : null}
      {d && p ? (
        <>
          <View style={{ gap: 2 }}>
            <Text style={[FH, { color: V.ink, fontSize: 18 }]}>{d.person?.name || t('Someone')}</Text>
            <Text style={{ color: V.mute, fontSize: 13 }}>{dayTxt}</Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Tile label={t('Shift')} value={s ? `${tm(sin)} – ${tm(sout)}` : t('No shift')} sub={s ? dur(shiftMin) : undefined} />
            <Tile label={t('Time clock')} value={`${tm(pin)} – ${tm(pout)}`} sub={pout ? dur(clockMin) : t('Still in')} />
            <Tile label={t('Difference')} value={s && pout ? `${diff >= 0 ? '+' : '−'}${dur(Math.abs(diff))}` : '—'} tone={Math.abs(diff) > 10 ? '#B45309' : undefined} />
          </View>

          {locked ? (
            <>
              <View style={{ borderRadius: 16, padding: 14, backgroundColor: '#E8F5EC', gap: 4 }}>
                <Text style={{ color: '#1B5E20', fontSize: 15, fontWeight: '800' }}>🔒 {t('Approved')}{p.lock?.by ? ` · ${p.lock.by}` : ''}</Text>
                {p.lock?.at ? <Text style={{ color: '#1B5E20', fontSize: 13 }}>{new Date(p.lock.at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</Text> : null}
                {p.note ? <Text style={{ color: '#2E7D32', fontSize: 12.5 }}>{p.note}</Text> : null}
                <Text style={{ color: '#2E7D32', fontSize: 12.5 }}>{t('Approved hours are locked so nobody can change them.')}</Text>
              </View>
              {p.paid ? <Text style={{ color: V.mute, fontSize: 13 }}>{p.paid_msg || t('These hours are in a paid pay run.')}</Text> : null}
              {!p.paid && (d.can_fix || d.can_del) ? (
                reopen ? (
                  <>
                    <H text={t('Why?')} />
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{REOPEN.map((r) => <Chip key={r} text={t(r)} on={why === r && !own} onPress={() => { setWhy(r); setOwn(''); }} />)}</View>
                    <TextInput value={own} onChangeText={setOwn} placeholder={t('Or write your own reason')} placeholderTextColor={V.mute} style={{ borderRadius: 14, borderWidth: 1, borderColor: V.line, padding: 12, color: V.ink, fontSize: 14.5 }} />
                    {d.can_fix ? <Btn text={t('Reopen to fix')} icon="check" kind="blue" onPress={doReopen} busy={busy === 're'} /> : null}
                    {d.can_del ? <Btn text={t('Delete this punch')} icon="x" kind="red" onPress={doDelete} busy={busy === 'del'} /> : null}
                  </>
                ) : <Btn text={t('Fix or delete these approved hours')} kind="dark" onPress={() => setReopen(true)} />
              ) : null}
            </>
          ) : p.paid ? (
            <Text style={{ color: V.mute, fontSize: 13.5 }}>{p.paid_msg || t('These hours are in a paid pay run.')}</Text>
          ) : (
            <>
              {p.waiting ? <Tag text={t('Has an open question in Needs you')} tone="warn" /> : null}
              <H text={t('Which time to pay')} />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {s ? <Chip text={t('Scheduled {a} – {b}', { a: tm(sin), b: tm(sout) })} on={pay === 'shift'} onPress={() => setPay('shift')} /> : null}
                <Chip text={t('Time clock {a} – {b}', { a: tm(pin), b: tm(pout) })} on={pay === 'clock'} onPress={() => setPay('clock')} />
                <Chip text={t('Different time')} on={pay === 'other'} onPress={() => setPay('other')} />
              </View>
              {pay === 'other' ? (
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  {[[t('Start'), a, setA], [t('End'), b, setB]].map(([l, v, f]: any) => (
                    <View key={l} style={{ flex: 1, gap: 4 }}>
                      <Text style={{ color: V.mute, fontSize: 12, fontWeight: '700' }}>{l}</Text>
                      <TextInput value={v} onChangeText={f} placeholder="9:00 am" placeholderTextColor={V.mute} autoCapitalize="none" style={{ borderRadius: 14, borderWidth: 1, borderColor: V.line, padding: 12, color: V.ink, fontSize: 16, fontWeight: '700' }} />
                    </View>
                  ))}
                </View>
              ) : null}
              <H text={t('Break')} />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {[0, 15, 30, 45, 60].map((m) => <Chip key={m} text={m ? `${m} min` : t('No break')} on={brk === m} onPress={() => setBrk(m)} />)}
              </View>
              <View style={{ borderRadius: 16, padding: 14, backgroundColor: '#000C58' }}>
                <Text style={{ color: '#C9D2FF', fontSize: 12.5, fontWeight: '700' }}>{t('Paid time')}</Text>
                <Text style={{ color: '#FFFFFF', fontSize: 22, fontWeight: '800' }}>{c.b ? dur(paidMin) : t('Still in')}</Text>
                {changed && pout && c.b ? <Text style={{ color: '#C9D2FF', fontSize: 12.5 }}>{paidMin < clockMin ? t('{m} taken off', { m: dur(clockMin - paidMin) }) : t('{m} added', { m: dur(paidMin - clockMin) })}</Text> : null}
              </View>
              <H text={t('Reason')} />
              {fit.map(([k, label, list]) => (
                <View key={k} style={{ gap: 6 }}>
                  <Text style={{ color: V.mute, fontSize: 12, fontWeight: '700' }}>{t(label)}</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{list.map((r) => <Chip key={r} text={t(r)} on={why === r && !own} onPress={() => { setWhy(r); setOwn(''); }} />)}</View>
                </View>
              ))}
              {d.reasons.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{d.reasons.map((r) => <Chip key={r} text={r} dashed on={why === r && !own} onPress={() => { setWhy(r); setOwn(''); }} />)}</View> : null}
              <TextInput value={own} onChangeText={setOwn} placeholder={t('Or write your own reason (saved for next time)')} placeholderTextColor={V.mute} style={{ borderRadius: 14, borderWidth: 1, borderColor: V.line, padding: 12, color: V.ink, fontSize: 14.5 }} />
              <View style={{ flexDirection: 'row', gap: 10 }}>
                {changed ? <Btn text={t('Save only')} kind="dark" onPress={() => save(false)} busy={busy === 'sv'} style={{ flex: 1 }} /> : null}
                <Btn text={changed ? t('Save and approve') : t('Approve')} icon="check" kind="blue" onPress={() => save(true)} busy={busy === 'ap'} style={{ flex: 1 }} disabled={!c.b} />
              </View>
            </>
          )}
        </>
      ) : null}
    </Sheet>
  );
}
