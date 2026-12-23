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
