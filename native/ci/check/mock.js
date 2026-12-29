// Demo server for the in-app button check (runs only inside the CI emulator job). A made-up owner at a made-up cafe.
// /api/* answers with demo data (or "Demo data only"); every other path is fetched from oenod.com so the real
// website pages load inside the app exactly as they do for customers. Nothing is written to oenod.com.
const http = require('http');
const https = require('https');
const sess = { csrf: 'demo', user: { id: 2, name: 'Sam Rivera', email: 'sam@example.test', role: 'owner' },
  company: { id: 1, name: 'Demo Cafe', modules_off: [], timezone: 'America/Edmonton', currency: 'CAD', status: 'active', plan: { name: 'Team' } }, employee: null, notifications: 0, announcements: [] };
const today = new Date().toISOString().slice(0, 10);
const data = {
  '/api/session': sess, '/api/auth/login': sess,
  '/api/dashboard': { sales_today: 1840.5, sales_week: 11230, sales_prev_week: 10400, on_shift: 4, planned: 5, to_approve: 2, overdue_count: 1, series: [1200, 1500, 1320, 1710, 1650, 2010, 1840] },
  '/api/employees': { employees: [{ id: 1, name: 'Lina Haddad', job_title: 'Barista', open_entry: { clock_in: today + ' 14:00:00' } }, { id: 2, name: 'Omar Said', job_title: 'Cook', open_entry: { clock_in: today + ' 13:30:00' } }, { id: 3, name: 'Ana Cruz', job_title: 'Cashier', open_entry: null }] },
  '/api/notifications': { items: [], unread: 0 }, '/api/meetings': { meetings: [] }, '/api/timeoff': { requests: [] }, '/api/schedule': { requests: [], shifts: [] },
  '/api/geo/me': { enabled: false, track: false, consented: true, session: null }, '/api/me/clock': { open: null },
  '/api/markets/watchlist': { symbols: [], ok: true }, '/api/modules': { modules: [] },
  '/api/scn1': { can_ai: true, total: 2, scans: [{ id: 11, title: 'Receipt – Dec 5, 2026', kind: 'Receipt', dest: 'Expenses', pages: 1, created_at: '2026-12-05 18:20:00', read: true }, { id: 12, title: 'Supplier contract', kind: 'Contract', dest: 'Documents', pages: 3, created_at: '2026-12-04 15:02:00', read: false }] },
};
// 4.9 nmv1 safety check demo: Lina is clocked in, has not read the notice; OENOD asks "Are you OK?" after a report.
// 5.0 OENOD Sales demo: Jordan Lee, a rep with no company of their own, 2 open deals, 1 signed, visits today.
if (process.env.SALES) {
  sess.user = { id: 9, name: 'Jordan Lee', email: 'jordan@example.test', role: 'member' }; sess.company = null; sess.employee = null;
  const now = new Date(), d0 = now.toISOString().slice(0, 10);
  data['/api/sls1/me'] = { signed: true, rep_link: 'https://oenod.com/?rep=JL7Q2', rules: { t1: 20, t2: 25, t3: 30, t2at: 1500, t3at: 4000, yearBonus: 5 },
    me: { id: 4, n: 'Jordan Lee', cardName: 'Jordan Lee', a: 'Edmonton', role: 'lead', st: 'Active', mrr: 640, won: 3, rate_pct: null, code: 'JL7Q2', wem: 'jordan.lee@oenod.com', balances: { earned: 1287.4, pending: 412.5, available: 874.9, paid: 2210, paid_year: 2210 } },
    quotes: [
      { id: 31, rep_id: 4, cust: 'Sunset Pizza', term: 'y', monthly: 189, first_year: 2268, pct: 10, free: 0, status: 'opened', expires_at: '2026-12-29', created_at: d0 + ' 10:00:00' },
      { id: 32, rep_id: 4, cust: 'Northgate Dental', term: 'yp', monthly: 342, first_year: 3420, pct: 0, free: 2, status: 'signed', created_at: d0 + ' 09:00:00' },
      { id: 33, rep_id: 4, cust: 'Maple Auto Spa', term: 'm', monthly: 96, first_year: 1152, pct: 0, free: 1, status: 'pending', expires_at: '2026-12-30', created_at: d0 + ' 08:00:00' },
      { id: 34, rep_id: 4, cust: 'Old Deal Bakery', term: 'm', monthly: 80, first_year: 960, pct: 0, free: 0, status: 'lost', created_at: '2026-11-01 08:00:00' }],
    lines: [{ id: 0, c: 'Northgate Dental', r: 'Jordan Lee', rep_id: 4, w: 'Signed, waiting for the first payment', s: 'wait', a: 855, d: '', kind: 'wait', created_at: d0 },
      { id: 71, c: 'Kelly Hair Studio', r: 'Jordan Lee', rep_id: 4, w: '20% of $412.50 paid', s: 'hold', a: 82.5, d: 'Ready Jan 14', kind: 'payment', created_at: d0 },
      { id: 70, c: 'Edmonton team', r: 'Jordan Lee', rep_id: 4, w: 'City team bonus', s: 'ready', a: 500, d: '', kind: 'bonus', created_at: d0 },
      { id: 69, c: 'Riverbend Cafe', r: 'Jordan Lee', rep_id: 4, w: '20% of $1,350.00 paid', s: 'paid', a: 270, d: '', kind: 'payment', created_at: '2026-12-01' }] };
  data['/api/sls1/visits'] = { visits: [
    { id: 5, rep_id: 4, mine: true, biz: 'Whyte Ave Barbers', city: 'Edmonton', visit_at: d0 + 'T15:30', pct: 25, status: 'open' },
    { id: 6, rep_id: 4, mine: true, biz: 'Glenora Florist', city: 'Edmonton', visit_at: '2026-12-21T11:00', pct: 0, status: 'open' }], steps: [] };
}

// 5.1 booking + time clock demo (BOOK=1): today's appointments, Online Booking Pro home, punches to check and approve.
if (process.env.BOOK) {
  const B = (id, name, svc, st, a, b, price, status, extra = {}) => ({ id, name, phone: '(780) 555-01' + id, email: '', service: svc, staff: st, date: today, start: a, end: b, minutes: 45, status, price, note: '', late_min: null, code: 'BK' + id, confirmed: status === 'confirmed', here: status === 'checked_in', risk: 0, ...extra });
  data['/api/obk1/day'] = { date: today, today, booked_pct: 62, bookings: [B(11, 'Ava Brown', 'Haircut', 'Lina Haddad', '10:00', '10:45', 45, 'checked_in'), B(12, 'Noah Patel', 'Beard trim', 'Omar Said', '11:30', '12:00', 25, 'confirmed'),
    B(13, 'Mia Chen', 'Colour', 'Lina Haddad', '13:00', '14:30', 120, 'requested', { note: 'First visit' }), B(14, 'Leo Martin', 'Haircut', 'Omar Said', '09:00', '09:45', 45, 'done')] };
  data['/api/obk3'] = { business_id: '4821937', business_id_spaced: '482 1937', link: 'https://oenod.com/#/bk/4821937', name: 'Demo Cafe' };
  const ago = (h) => new Date(Date.now() - h * 3600000).toISOString().slice(0, 19).replace('T', ' ');
  data['/api/time/map'] = { people: [], alerts: [], totals: { on: 0, late: 0, alerts: 0, hours: 12.5, cost: 0 } };
  data['/api/time'] = { entries: [{ id: 301, employee_id: 1, employee: 'Lina Haddad', clock_in: ago(30), clock_out: ago(21.6), minutes: 474, status: 'closed' },
    { id: 302, employee_id: 2, employee: 'Omar Said', clock_in: ago(54), clock_out: ago(46), minutes: 450, status: 'approved' }] };
  data['/api/tsq8/punch'] = { punch: { id: 301, employee_id: 1, location_id: null, clock_in: ago(30).replace(' ', 'T') + 'Z', clock_out: ago(21.6).replace(' ', 'T') + 'Z', break_minutes: 0, status: 'closed', note: null, lock: { approved: false, by: null, at: null }, paid: false, paid_msg: null, waiting: false },
    person: { id: 1, name: 'Lina Haddad' }, shift: { id: 77, starts_at: ago(29.75).replace(' ', 'T') + 'Z', ends_at: ago(21.75).replace(' ', 'T') + 'Z', break_minutes: 30 }, reasons: ['Owner checked the camera'], owner: true, can_fix: true, can_del: true };
}
if (process.env.SAFETY) sess.employee = { id: 1, first_name: 'Lina', last_name: 'Haddad', job_title: 'Barista' };
const nmv = { on: true, covered: true, clocked_in: true, status: 'notice', minutes: 20, answer_min: 3, pause_max: 30, notice_ok: false,
  notice: { version: 1, text: 'Demo Cafe uses the no-movement safety check. While you are clocked in, OENOD checks that your phone moves. If it stays still for 20 minutes, OENOD asks if you are OK. If you do not answer within 3 minutes, your managers are alerted. Nothing is checked after you clock out.' }, history: [] };
let nmvReports = 0;
const nmvOut = () => ({ ...nmv, now: Math.floor(Date.now() / 1000) });
const UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 6) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36';
http.createServer((q, r) => {
  const u = q.url.split('?')[0];
  const j = (o, c = 200) => { r.writeHead(c, { 'content-type': 'application/json' }); r.end(JSON.stringify(o)); };
  if (!u.startsWith('/api/')) {
    console.log('PAGE', q.method, q.url);
    const up = https.request({ host: 'oenod.com', path: q.url, method: 'GET', headers: { 'user-agent': UA, accept: q.headers.accept || '*/*', 'accept-encoding': 'identity' } }, (x) => {
      const h = { ...x.headers }; delete h['content-security-policy']; delete h['strict-transport-security']; delete h['set-cookie'];
      r.writeHead(x.statusCode, h); x.pipe(r);
    });
    up.on('error', (e) => { r.writeHead(502); r.end(String(e)); }); up.end();
    return;
  }
  // 5.1 native screens (N51=1): Profit Pulse, Morning briefing, Checklists, Live map, Cold watch.
  if (process.env.N51) {
    const now = Math.floor(Date.now() / 1000);
    const hr = (i, s, l, cur) => ({ i, label: `${(i + 7) % 12 || 12} ${i + 7 < 12 ? 'AM' : 'PM'}`, sales: s, food: Math.round(s * 0.3), labor: l, profit: Math.round(s * 0.7 - l), orders: Math.round(s / 15), people: 3, open: true, future: false, current: !!cur, tax: 0, food_est: 0, staff_hours: 3, hh: i + 7 });
    if (u === '/api/pulse') { console.log('N51', q.url); return j({ date: '2026-12-23', today: true, weekday: 'Wednesday', now: '2:40 PM', current: 7,
      hours: [hr(0, 120, 60), hr(1, 340, 60), hr(2, 520, 75), hr(3, 610, 90), hr(4, 480, 90), hr(5, 260, 90), hr(6, 150, 90), hr(7, 40, 90, true)],
      total: { sales: 2520, tax: 126, food: 756, labor: 645, profit: 1119, orders: 168, labor_pct: 25.6, food_pct: 30 }, last_week: { date: '2026-12-16', sales: 2300, profit: 980 },
      on_now: [{ employee_id: 11, name: 'Maya Chen', hourly: true, week_hours: 31.5, since: '9:00 AM' }, { employee_id: 12, name: 'Leo Park', hourly: true, week_hours: 22, since: '11:00 AM' }, { employee_id: 13, name: 'Ana Ruiz', hourly: true, week_hours: 18, since: '12:00 PM' }],
      alert: { losing: 34.5, people_on: 3, suggest: [{ employee_id: 11, name: 'Maya Chen', week_hours: 31.5 }], saves_per_hour: 19.6 }, cfg: {}, locations: [], location_id: null, has_pos: true, currency: 'CAD' }); }
    if (u === '/api/pulse/send-home') return j({ ok: true, sent: 1, no_account: 0, names: 'Maya Chen' });
    if (u === '/api/ox2/briefing') { console.log('N51', q.url); const days = [...Array(7)].map((_, i) => new Date(Date.now() - (7 - i) * 864e5).toISOString().slice(0, 10));
      return j({ days, sales: [1800, 2100, 1950, 2400, 2900, 3100, 2650], orders: [120, 140, 130, 160, 190, 210, 176], labor_pct: [28, 27, 29, 26, 24, 23, 25],
        yesterday: { sales: 2650, orders: 176, last_week: 2400, weekday: 'Tuesday', labor_pct: 25 }, today: { shifts: 3, hours: 22.5, people: 3 },
        team: [{ start: '07:00', end: '15:00', name: 'Maya C.', role: 'Barista', color: '#22C55E' }, { start: '11:00', end: '19:00', name: 'Leo P.', role: 'Cook', color: '#F59E0B' }, { start: '12:00', end: '18:30', name: 'Ana R.', role: 'Cashier', color: null }],
        team_more: 0, ar: { open: 1240.5, overdue: 2 }, tools: [{ key: 'reports', label: 'Reports', href: '#/reports' }], currency: 'CAD' }); }
    if (u === '/api/ai/brief') return j({ brief: '1. **Sales** were up 10% on last Tuesday.\n2. Two invoices are overdue.\n3. Maya is close to 40 hours this week.' });
    if (u === '/api/checklists') { console.log('N51', q.url); return j({ today: '2026-12-23', checklists: [{ id: 1, name: 'Opening', frequency: 'daily', location: 'Main', items: ['Turn on lights', 'Check fridge temps', 'Count the till'], done_count: 1, run_total: 3, completed_at: null }, { id: 2, name: 'Closing', frequency: 'daily', location: 'Main', items: ['Clean grill', 'Lock doors'], done_count: null, run_total: null, completed_at: null }],
      history: [{ run_on: '2026-12-22', done_count: 3, total: 3, completed_at: '2026-12-22 15:00:00', name: 'Opening', by_name: 'Maya Chen' }] }); }
    if (u.startsWith('/api/checklists/1/run')) { console.log('N51', q.method, q.url); globalThis.ck = globalThis.ck || { 0: true }; if (q.method === 'POST') { let b = ''; q.on('data', (c) => (b += c)); q.on('end', () => { const x = JSON.parse(b || '{}'); globalThis.ck[x.index] = !!x.done; j(run()); }); return; }
      function run() { return { checklist: { id: 1, name: 'Opening', frequency: 'daily' }, run_on: '2026-12-23', items: ['Turn on lights', 'Check fridge temps', 'Count the till'].map((text, index) => ({ index, text, done: globalThis.ck[index] ? { by: 'Ahmed', at: '2026-12-23 14:00:00' } : null })) }; }
      return j(run()); }
    if (u === '/api/lm4/street') { console.log('N51', q.url); return j({ now, places: [{ id: 1, name: 'Main shop', address: '10220 104 Ave NW', lat: 53.5461, lng: -113.4938, fence_m: 150 }],
      people: [{ id: 11, name: 'Maya Chen', title: 'Barista', color: '#22C55E', phone: null, state: 'working', since: now - 6 * 3600, lat: 53.5462, lng: -113.4937, at: now - 120, acc: 20 },
        { id: 12, name: 'Leo Park', title: 'Cook', color: '#F59E0B', phone: null, state: 'break', since: now - 3 * 3600, lat: 53.5460, lng: -113.4939, at: now - 300, acc: 20 },
        { id: 13, name: 'Sam Rivera', title: 'Driver', color: '#3B82F6', phone: null, state: 'offsite', since: now - 2 * 3600, lat: 53.5700, lng: -113.5200, at: now - 60, acc: 15 }], cars: [], cars_on: false }); }
    if (u === '/api/cwt1') { console.log('N51', q.url); const pts = [...Array(24)].map((_, i) => [now - (24 - i) * 3600, 2.5 + Math.sin(i / 3) + (i > 20 ? 4 : 0), 90]);
      return j({ units: [{ id: 1, name: 'Walk-in cooler', kind: 'walkin', place: 'Kitchen', min_c: 0, max_c: 4, last_c: 6.8, last_w: 95, last_on: 1, last_door: 1, last_at: new Date().toISOString(), battery: 80, state: 'warm', state_since: null, pstate: 'ok', items: 12, value: 860, item_list: [{ id: 1, name: 'Milk 4L', stock_qty: 6 }], points: pts, links: [] },
        { id: 2, name: 'Chest freezer', kind: 'freezer', place: 'Back', min_c: -25, max_c: -15, last_c: -18.2, last_w: 120, last_on: 1, last_door: null, last_at: new Date().toISOString(), battery: null, state: 'ok', state_since: null, pstate: 'ok', items: 4, value: 320, item_list: [], points: pts.map((p) => [p[0], -18, 120]), links: [] }],
        events: [{ id: 5, unit_id: 1, unit: 'Walk-in cooler', kind: 'warm', started_at: new Date(Date.now() - 1800000).toISOString(), ended_at: null, peak_c: 6.8, stock_value: 860, handled_at: null, note: null }],
        kinds: { walkin: 'Walk-in cooler', freezer: 'Freezer' }, safe_week: 97.5 }); }
    if (u === '/api/cwt1/events/5') return j({ ok: true });
    // vci1 walk-in: on, the camera "sees" the person on the third check, Undo works.
    if (u === '/api/me/vci1') return j({ methods: { walkin: true }, walkin: true, place: { location_id: 1, name: 'Main shop', lat: 37.422, lng: -122.084, radius_m: 150 }, last: null });
    if (u === '/api/me/vci1/arrive') { console.log('N51', q.method, q.url); globalThis.vn = 0; return j({ id: 9, state: 'waiting', message: 'Stand at the clock-in spot for a second.', at: null, undo_until: null }); }
    if (u === '/api/me/vci1/arrive/9') { globalThis.vn = (globalThis.vn || 0) + 1; const d = globalThis.vn >= 3; const nowS = new Date().toISOString().slice(0, 19).replace('T', ' ');
      return j(d ? { id: 9, state: 'done', message: "You're clocked in.", at: nowS, undo_until: new Date(Date.now() + 600000).toISOString().slice(0, 19).replace('T', ' ') } : { id: 9, state: 'waiting', message: 'Stand at the clock-in spot for a second.', at: null, undo_until: null }); }
    if (u === '/api/me/vci1/undo/9') { console.log('N51', q.method, q.url); return j({ id: 9, state: 'undone', message: 'Undone. You are not clocked in.', at: null, undo_until: null }); }
    // 5.1 marketing screens: text club (smk1) and email club (emk1).
    const segs = [{ k: 'all', label: 'Everyone', n: 42 }, { k: 'regulars', label: 'Regulars', n: 12 }, { k: 'new', label: 'New this month', n: 0 }];
    const st = { n: 40, sent: 40, dl: 39, bad: 1, cl: 9, taps: 11, stops: 1, q: 0, op: 22, opened: 22, clicked: 9, un: 0 };
    const camp = (id, status, mail) => ({ id, name: id === 1 ? 'Friday lattes' : 'Holiday hours', body: '20% off lattes this Friday. Show this text.', subject: 'Holiday menu is here', tpl_label: 'Offer', link_url: '', code: 'LATTE20', segment: 'all', segment_label: 'Everyone',
      status, note: null, made_by: 'Ava', n_target: 42, send_at: '2026-12-26 10:00', sent_at: status === 'sent' ? '2026-12-20 11:00' : null, stats: st, sales: 186.5, buyers: 7, replies: 2,
      text_example: 'Demo Cafe: 20% off lattes this Friday. Show this text. Reply STOP to opt out', people: [{ name: 'Sara', phone: '+1 780 555 0101', status: 'delivered', clicks: 1, sent: '2026-12-20 11:00', clicked: '2026-12-20 11:04' }] });
    const club = (mail) => ({ company: { name: 'Demo Cafe', slug: 'demo' }, join_url: mail ? 'https://oenod.com/e/demo' : 'https://oenod.com/t/demo',
      ready: { line: true, line_number: '+1 780 555 0000', cap: 1000, used: 120, ai: true, from: 'Demo Cafe <hello@demo.oenod.com>', own_domain: false }, segs, me_phone: '+1 780 555 0199', me_email: 'owner@demo.test',
      camps: [camp(1, 'sent'), camp(2, 'scheduled')], chat: [], tpls: [{ k: 'offer', label: 'Offer', desc: 'A deal' }],
      stats: { subs: 42, new30: 6, stops30: 1, unsubs30: 0, sent: 40, delivered: 39, clicked: 9, opened: 22, dl_rate: 98, click_rate: 23, open_rate: 55, sales: 186.5, buyers: 7 } });
    if (u === '/api/smk1' || u === '/api/emk1') { console.log('N51', q.url); return j(club(u === '/api/emk1')); }
    if (u === '/api/smk1/ava') { console.log('N51', q.method, q.url); return j({ reply: 'Here is a short text for Friday.', by: 'ava', draft: { name: 'Friday lattes', body: '20% off lattes this Friday. Show this text.', segment: 'all', link_url: '', code: 'LATTE20', when: '2026-12-26 10:00' },
      preview: { text: 'Demo Cafe: 20% off lattes this Friday. Show this text. Reply STOP to opt out', chars: 74, segs: 1, people: 42 } }); }
    if (u === '/api/emk1/ava') { console.log('N51', q.method, q.url); return j({ reply: 'Here is your holiday email.', by: 'ava', people: 42, draft: { name: 'Holiday menu', segment: 'all', when: 'now',
      content: { tpl: 'offer', theme: 'navy', subject: 'Holiday menu is here', preheader: 'New treats', headline: 'Our holiday menu', body: 'Come try it.', cta: 'See the menu', link_url: '', code: '' } } }); }
    if (u === '/api/emk1/render') { console.log('N51', q.method, q.url); return j({ html: '<html><body style="font-family:sans-serif;padding:24px"><h1>Our holiday menu</h1><p>Come try it, Sara.</p><a>See the menu</a></body></html>', subject: 'Holiday menu is here', preheader: '', people: 42 }); }
    if (u === '/api/smk1/campaigns' || u === '/api/emk1/campaigns') { console.log('N51', q.method, q.url); return j({ camp: camp(3, 'sending') }); }
    if (/^\/api\/(smk1|emk1)\/campaigns\/\d+$/.test(u)) { console.log('N51', q.url); return j({ camp: camp(+u.split('/').pop(), u.endsWith('/2') ? 'scheduled' : 'sent') }); }
    if (/^\/api\/(smk1|emk1)\/campaigns\/\d+\/cancel$/.test(u)) { console.log('N51', q.method, q.url); return j({ ok: true }); }
    if (u === '/api/smk1/test' || u === '/api/emk1/test') { console.log('N51', q.method, q.url); return j({ ok: true, to: '+1 780 555 0199' }); }
    if (u === '/api/smk1/subs' || u === '/api/emk1/subs') { console.log('N51', q.method, q.url);
      if (q.method === 'POST') return j({ ok: true, id: 7 });
      return j({ subs: [{ id: 1, first_name: 'Sara', phone: '+1 780 555 0101', email: 'sara@test.ca', status: 'active', source: 'qr', joined: '2026-12-01', texts: 3, taps: 2 }], counts: { active: 42, stopped: 1 }, loyalty_ready: false }); }
  }
  // vgt10 car cockpit (CARS=1): one connected Chevrolet with car health.
  if (process.env.CARS && u.startsWith('/api/vehicles/gps')) {
    console.log('CARS', q.method, q.url);
    if (u === '/api/vehicles/gps') return j({ admin: true, now: new Date().toISOString(), devices: [{ id: 1, provider: 'onstar', name: 'Silverado', vehicle_name: '2024 Chevrolet Silverado', plate: 'CBX 1234', lat: 53.54, lng: -113.49, speed_kmh: 0,
      fix_at: new Date(Date.now() - 120000).toISOString(), odometer_km: 41250, fuel_pct: 62, ignition: 0, address: '10220 104 Ave NW, Edmonton', hidden: 0, first_name: 'Sam', last_name: 'Rivera' }] });
    if (u === '/api/vehicles/gps/alerts') return j({ tier: 'premium', kinds: [], items: [], admin: true, live: true });
    if (u === '/api/vehicles/gps/places') return j({ places: [{ id: 1, name: 'Shop', address: '10220 104 Ave NW', lat: 53.54, lng: -113.49 }] });
    if (u === '/api/vehicles/gps/device/1/car') return j({ tier: 'premium', admin: true, actions: ['lock', 'unlock', 'destination'], cant: ['charge_start', 'port_open'], needs_perm: [], locked_out: [],
      maker: { make: 'CHEVROLET', brand: 'Chevrolet', app: 'myChevrolet' }, log: [],
      car: { mode: 'live', updated_at: new Date(Date.now() - 300000).toISOString(), needs_ok: false, state: { locked: true, ev: false,
        h: { doors_open: 0, windows_open: 0, warnings: [], dtc: 0, tires_kpa: [241, 238, 186, 240], tires_low: true, v12_pct: 82, fuel: 62, fuel_km: 540, oil: 24, in_c: 4, out_c: -12 } } } });
  }
  // 5.1 cameras (CAMS=1): camera 1 has live but its stream is missing (app must fall back to pictures, never black);
  // camera 2 has pictures only. Snapshot = a striped test picture.
  if (process.env.CAMS && u.startsWith('/api/cams')) {
    console.log('CAMS', q.method, q.url);
    if (u === '/api/cams') return j({ active: true, perms: { live: true, saved: true, manage: true }, retention_days: 30, counts: { cameras: 2, speakers: 0, saves: 0 }, locations: [],
      devices: [{ id: 1, type: 'camera', name: 'Front door', area: 'Entrance', status: 'online', last_ok_at: null, last_error: null, has_snapshot: true, has_live: true, location_id: null },
        { id: 2, type: 'camera', name: 'Kitchen', area: 'Back', status: 'online', last_ok_at: null, last_error: null, has_snapshot: true, has_live: false, location_id: null }] });
    if (u === '/api/cams/saves') return j({ saves: [] });
    if (u === '/api/cams/watch/now') return j({ on: true, cams: { '1': { watching: true, picked: true, checked_s: 12, people: 3, counter: { staff: 1, waiting: 2, phone: 1, idle: 0 }, quality: 'good' }, '2': { watching: false, picked: false, checked_s: null, people: null, counter: null, quality: null } }, note: '' });
    if (/^\/api\/cams\/devices\/\d+\/live$/.test(u)) return j({ src: 'cams/hls/1/missing', audio: false, masks: [] });
    if (/^\/api\/cams\/devices\/\d+\/snapshot$/.test(u)) {
      const zlib = require('zlib'); const W = 160, H = 90; const raw = Buffer.alloc((W * 3 + 1) * H); const k = Math.floor(Date.now() / 1000) % 2;
      for (let y = 0; y < H; y++) { raw[y * (W * 3 + 1)] = 0; for (let x = 0; x < W; x++) { const o = y * (W * 3 + 1) + 1 + x * 3; const on = ((x >> 4) + (y >> 4) + k) % 2; raw[o] = on ? 30 : 220; raw[o + 1] = on ? 60 : 160; raw[o + 2] = on ? 160 : 40; } }
      const crc = (buf) => { let c, t = []; for (let n = 0; n < 256; n++) { c = n; for (let i = 0; i < 8; i++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } c = 0xffffffff; for (const v of buf) c = t[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
      const chunk = (ty, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(ty), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
      const ih = Buffer.alloc(13); ih.writeUInt32BE(W, 0); ih.writeUInt32BE(H, 4); ih[8] = 8; ih[9] = 2;
      const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
      r.writeHead(200, { 'content-type': 'image/png' }); return r.end(png);
    }
    if (u.startsWith('/api/cams/hls/')) { r.writeHead(404); return r.end(); }
  }
  // SLOW=1: while /tmp/oenod-stall exists the server hangs 60 s on every API call (like the 12-23 04:08Z stall).
  const stall = require('fs').existsSync('/tmp/oenod-stall'); if (stall) console.log('STALL', q.method, u);
  let b = []; q.on('data', (c) => b.push(c)); q.on('end', () => setTimeout(() => {
    console.log('API', q.method, q.url);
    const OUT = process.env.GITHUB_WORKSPACE ? process.env.GITHUB_WORKSPACE + '/out' : '.';
    const scan = { id: 13, title: 'Receipt', kind: 'Receipt', dest: 'Expenses', pages: 1, created_at: '2026-12-06 07:00:00', read: false, pdf_file_id: 99, summary: '' };
    if (q.method === 'POST' && u === '/api/scn1/scans') {
      let o = {}; try { o = JSON.parse(Buffer.concat(b).toString()); } catch (e) {}
      const dec = (d) => Buffer.from(String(d || '').replace(/^data:[^,]*,/, ''), 'base64');
      const pdf = dec(o.pdf), th = dec(o.thumb), p1 = dec(o.page1);
      require('fs').writeFileSync(OUT + '/upload.pdf', pdf); require('fs').writeFileSync(OUT + '/upload-thumb.jpg', th); require('fs').writeFileSync(OUT + '/upload-page1.jpg', p1);
      const ok = pdf.slice(0, 5).toString() === '%PDF-' && th[0] === 0xff && p1[0] === 0xff && o.title;
      console.log('SCAN UPLOAD', JSON.stringify({ title: o.title, kind: o.kind, dest: o.dest, pages: o.pages, pdf: pdf.length, thumb: th.length, page1: p1.length, ok: !!ok }));
      if (!ok) return j({ error: 'Unreadable upload' }, 422);
      Object.assign(scan, { title: o.title, kind: o.kind, dest: o.dest, pages: o.pages, size: pdf.length }); global.lastScan = scan;
      return j({ scan });
    }
    if (u === '/api/scn1/scans/13/ava') return j({ scan: { ...(global.lastScan || scan), read: true, ai: { summary: 'Receipt from Costco Business Centre, Dec 6 2026: cleaning supplies and paper towels. Total $84.17 including $4.01 GST.', expense: { merchant: 'Costco Business Centre', date: '2026-12-06', total: 84.17, tax: 4.01, category: 'Supplies' } } } });
    if (u === '/api/scn1/scans/13/file') { try { r.writeHead(200, { 'content-type': 'image/jpeg' }); return r.end(require('fs').readFileSync(OUT + '/upload-thumb.jpg')); } catch (e) { return j({}, 404); } }
    // 5.4 pbvc1: turn a call into a video call
    if (u === '/api/pbx/takeover/mine') return j({ call: { id: 5 } });
    if (u === '/api/pbx/calls/5/video') {
      if (q.method === 'POST') { console.log('VIDEO START', Buffer.concat(b).toString()); global.vidAt = Date.now(); return j({ ok: true, join: 'https://oenod.com/j/4829135067', texted: true, emailed: false, warn: '', message: 'Video link texted. Keep talking until they join.' }); }
      const g = global.vidAt ? (Date.now() - global.vidAt > 8000 ? { name: 'Dana', state: 'in' } : { name: 'Dana', state: 'lobby' }) : null;
      return j({ number: '(587) •••-0142', can_text: true, email: '', room: global.vidAt ? { join: 'https://oenod.com/j/4829135067', texted: true, emailed: false } : null, guest: g });
    }
    if (u === '/api/public/mc1-find') { console.log('MC1 FIND', Buffer.concat(b).toString()); return j({ token: 'vidroom1' }); }
    // 5.3 bpi1: Snap a bill
    if (q.method === 'GET' && u === '/api/inv7') return j({ items: [{ id: 31, name: 'Milk 4L', sku: null, category: 'Dairy', unit: 'jug', bin: null, supplier_id: null, supplier: null, supplier_sku: null, lead_days: null, max_qty: null, stock: 6, on_order: 0, status: 'ok', reorder_level: 2, cost: 5.2, price: 0 },
      { id: 32, name: 'Paper cups 12oz', sku: null, category: 'Supplies', unit: 'case', bin: null, supplier_id: null, supplier: null, supplier_sku: null, lead_days: null, max_qty: null, stock: 3, on_order: 0, status: 'ok', reorder_level: 1, cost: 40, price: 0 }],
      totals: { tracked: 2, out: 0, low: 0, cost: 151.2, retail: 0, health: 100, reorder: 0 }, why: {}, incoming: [], moves: [], suppliers: [], suppliers_on: false });
    if (u === '/api/inv7/ip/bill') { console.log('BILL READ', Buffer.concat(b).length); return j({ supplier: 'Sysco Edmonton', number: 'INV-4471', date: '2026-12-27', subtotal: 92, tax: 4.6, total: 96.6, where: 'both', dup: {}, account: '5000', account_name: 'Cost of goods sold', file_id: 77, file_hash: 'abc', po: null,
      lines: [{ name: 'MILK 2% 4L', qty: 4, unit: 'jug', unit_price: 5.5, code: 'M4', match: { id: 31, name: 'Milk 4L', stock_unit: 'jug', qty: 4, cost: 5.5, old_cost: 5.2, change: 5.8, units_ok: true } },
        { name: 'CUP 12OZ HOT', qty: 2, unit: 'case', unit_price: 35, code: 'C12', match: { id: 32, name: 'Paper cups 12oz', stock_unit: 'case', qty: 2, cost: 35, old_cost: 40, change: -12.5, units_ok: true } }] }); }
    if (u === '/api/inv7/ip/bill/apply') { const body = Buffer.concat(b).toString(); console.log('BILL APPLY', body.slice(0, 600)); let o = {}; try { o = JSON.parse(body); } catch (e) {}
      if (global.billDone && o.where !== 'stock') return j({ error: 'This invoice is already in your books: bill INV-4471 from Sysco Edmonton, 96.6. Pick "Stock only" to add just the items.' }, 409);
      if (o.where !== 'stock') global.billDone = true;
      return j({ items: (o.lines || []).length, value: 92, po: null, bill: o.where === 'stock' ? null : { id: 9, vendor: 'Sysco Edmonton', number: 'INV-4471', total: 96.6, account: '5000', due: '2027-01-26' } }); }
    if (u === '/api/exp5/item') { console.log('EXPENSE', Buffer.concat(b).toString().slice(0, 400)); return j({ ok: true, id: 501 }); }
    if (q.method === 'PUT' && u === '/api/scn1/scans/13') return j({ scan: { ...(global.lastScan || scan), dest: 'Expenses' } });
    if (u.startsWith('/api/nmv/')) {
      const body = Buffer.concat(b).toString();
      if (u === '/api/nmv/notice') { nmv.notice_ok = true; nmv.status = 'ok'; console.log('NMV NOTICE', body); }
      if (u === '/api/nmv/motion') { nmvReports++; console.log('NMV MOTION', body); if (nmv.status === 'ok' && nmvReports >= 2) { nmv.status = 'ask'; nmv.asked = Math.floor(Date.now() / 1000); nmv.deadline = nmv.asked + 180; console.log('NMV ASK'); } }
      if (u === '/api/nmv/ok') { nmv.status = 'ok'; nmvReports = 0; nmv.history.unshift({ at: nmv.asked, outcome: 'ok', answered: Math.floor(Date.now() / 1000) }); console.log('NMV OK'); }
      if (u === '/api/nmv/help') { nmv.status = 'help'; nmv.since = Math.floor(Date.now() / 1000); console.log('NMV HELP'); }
      if (u === '/api/nmv/pause') { console.log('NMV PAUSE', body); }
      return j(nmvOut());
    }
    if (process.env.BOOK && q.method !== 'GET') {
      const body = Buffer.concat(b).toString();
      if (u.startsWith('/api/obk3/checkout/')) { console.log('BOOK CHECKOUT', u, body); return j({ ok: true }); }
      if (u.startsWith('/api/obk3/paylink/')) { console.log('BOOK PAYLINK', u); return j({ ok: true, sent: true, url: 'https://oenod.com/#/bk-pay/x' }); }
      if (u.startsWith('/api/obk1/bookings/')) { console.log('BOOK STATUS', u, body); return j({ ok: true }); }
      if (u.startsWith('/api/time/') && q.method === 'PUT') { console.log('TIME PUT', u, body); return j({ ok: true }); }
      if (u === '/api/time/approve') { console.log('TIME APPROVE', body); return j({ approved: 1 }); }
      if (u === '/api/tsq8/reason') { console.log('TIME REASON', body); return j({ ok: true, reasons: [] }); }
    }
    if (data[u]) return j(data[u]);
    return j({ error: 'Demo data only' }, 503);
  }, stall ? 60000 : Number(process.env.DELAY || 0))); // DELAY: a phone network's wait on every API answer (speed check)
}).listen(8747, () => console.log('mock up'));
