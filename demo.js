/* demo.js \u2014 Demo preview that mirrors the real app with fake staff.
   Everything here is sample data held in memory: no request reaches the server,
   nothing is saved, and no real staff record is read or written. */
(() => {
if (window.__DEMO_LOADED) return; window.__DEMO_LOADED = true;

const pad = n => String(n).padStart(2,'0');
const isoOf = d => d.getUTCFullYear()+'-'+pad(d.getUTCMonth()+1)+'-'+pad(d.getUTCDate());
function startOfWeek(){
  const n = new Date();
  const d = new Date(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()));
  d.setUTCDate(d.getUTCDate() - d.getUTCDay());
  return d;
}
const addD = (d,n) => { const x = new Date(d.getTime()); x.setUTCDate(x.getUTCDate()+n); return x; };
const stamp = (dateStr, hm) => Date.parse(dateStr+'T'+hm+':00');

const DAYSETS = [[0,1,2,3,4],[1,2,3,4,6],[0,2,3,5,6],[0,1,3,4,5],[2,3,4,5,6],[1,2,4,5,6]];
const SLOTS = [['09:00','17:00','Morning'],['14:00','22:00','Afternoon'],['22:00','06:00','Night'],['08:00','16:00','Morning']];

let BUILT = null;
function build(){
  if (BUILT) return BUILT;
  const src = (typeof USERS !== 'undefined' && Array.isArray(USERS)) ? USERS : [];
  const people = src.map(u => ({
    _id: u.id, name: u.name, email: u.email, department: u.dept,
    role: u.role === 'manager' ? 'manager' : 'employee',
    membership: 'approved', isActive: true,
    swapStats: { sent: (u.sw&&u.sw.s)||0, received: (u.sw&&u.sw.r)||0, completed: (u.sw&&u.sw.c)||0 }
  }));
  const w0 = startOfWeek();
  const shifts = [], roster = [];
  people.forEach((p, i) => {
    const days = DAYSETS[i % DAYSETS.length];
    const slot = SLOTS[i % SLOTS.length];
    const entries = [];
    for (let w = 0; w < 3; w++) {
      const wk = addD(w0, w*7);
      for (let d = 0; d < 7; d++) {
        const date = isoOf(addD(wk, d));
        const works = days.includes(d);
        const leave = (i === 2 && w === 0 && d === 3);
        if (leave) {
          entries.push({ date, startTime:'00:00', endTime:'00:00', type:'AnnualLeave', workMode:'Unspecified' });
          continue;
        }
        if (!works) { entries.push({ date, startTime:'00:00', endTime:'00:00', type:'Off', workMode:'Unspecified' }); continue; }
        const workMode = (d % 3 === 0) ? 'Office' : 'Home';
        entries.push({ date, startTime: slot[0], endTime: slot[1], type: slot[2], workMode });
        shifts.push({ _id: 'sh-'+p._id+'-'+date, user: p._id, date, startTime: slot[0], endTime: slot[1],
          type: slot[2], status: 'Confirmed', department: p.department, workMode });
      }
    }
    roster.push({ _id: 'rp-'+p._id, name: p.name, hrCode: 'NC-' + (1001 + i), linkedUser: p._id, entries });
  });

  const byId = id => people.find(x => x._id === id);
  const nextWeek = addD(w0, 7);
  const offer = (ownerId, dayOffset, fromH, toH, wantFromH, wantToH, wantDay) => {
    const date = isoOf(addD(nextWeek, dayOffset));
    const wdate = isoOf(addD(nextWeek, wantDay));
    return {
      _id: 'of-'+ownerId,
      owner: { _id: ownerId, name: byId(ownerId).name, department: byId(ownerId).department },
      department: byId(ownerId).department,
      start: stamp(date, pad(fromH)+':00'), end: stamp(date, pad(toH)+':00'),
      wantStart: stamp(wdate, pad(wantFromH)+':00'), wantEnd: stamp(wdate, pad(wantToH)+':00'),
      returnOptions: [{ start: stamp(wdate, pad(wantFromH)+':00'), end: stamp(wdate, pad(wantToH)+':00') }],
      status: 'Open', partner: null, confirmations: [], createdAt: Date.now() - 3600000,
      shift: { _id: 'sh-'+ownerId+'-'+date, workMode: 'Home' }
    };
  };

  const openOffer = offer('u3', 2, 14, 22, 9, 17, 4);
  const a = offer('u4', 1, 9, 17, 9, 17, 5);
  const b = offer('u8', 5, 9, 17, 9, 17, 1);
  a.status = b.status = 'Matched';
  a.partner = b._id; b.partner = a._id;
  a.confirmations = ['u4']; b.confirmations = [];

  const accepted = {
    _id: 'sw-u6', mode: 'Exchange', status: 'Accepted', urgency: 'Normal',
    requester: { _id: 'u6', name: byId('u6').name, department: byId('u6').department },
    requesterShift: { date: isoOf(addD(nextWeek, 2)), startTime: '09:00', endTime: '17:00', type: 'Morning', department: byId('u6').department },
    acceptor: { _id: 'u9', name: byId('u9').name },
    acceptorShift: { date: isoOf(addD(nextWeek, 5)), startTime: '09:00', endTime: '17:00', type: 'Morning', department: byId('u9').department },
    reason: 'Clinic appointment', availableTimes: 'Friday day shift',
    createdAt: Date.now() - 1800000, updatedAt: Date.now() - 900000
  };
  const swaps = [accepted, {
    _id: 'sw-u5', mode: 'Coverage', status: 'Open', urgency: 'Medium',
    requester: { _id: 'u5', name: byId('u5').name, department: byId('u5').department },
    requesterShift: { date: isoOf(addD(nextWeek, 3)), startTime: '14:00', endTime: '22:00', type: 'Afternoon', department: byId('u5').department },
    reason: 'Family event', availableTimes: 'Any afternoon that week',
    createdAt: Date.now() - 7200000, updatedAt: Date.now() - 7200000
  }];

  BUILT = { people, shifts, roster, offers: [openOffer, a, b], swaps,
    policy: { managerApproval: false, minRestHours: null },
    notifications: [
      { _id:'n1', title:'Swap offer published', message:'Your offer is open to the team. You will be told when someone matches it.', type:'market', createdAt: Date.now()-3600000, isRead:false },
      { _id:'n2', title:'Schedule reminder', message:'Your shifts for this week are in My schedule.', type:'reminder', createdAt: Date.now()-90000000, isRead:true }
    ],
    settings: { reminderMinutes: 30, emailNotifications: true, pushEnabled: false, timezone: 'Africa/Cairo' },
    email: { enabled: true, host: '', port: 465, user: 'nc.shiftswap@gmail.com', from: 'nc.shiftswap@gmail.com', hasPassword: true },
    breaks: null
  };
  return BUILT;
}

const ok = o => Object.assign({ success: true }, o || {});
const sleep = ms => new Promise(r => setTimeout(r, ms));
const myId = () => (window.__DEMO_ME || 'u1');
const me = () => build().people.find(p => p._id === myId()) || build().people[0];

async function demoApi(path, opt) {
  opt = opt || {};
  const method = (opt.method || 'GET').toUpperCase();
  const body = opt.body ? JSON.parse(opt.body) : {};
  const qIndex = path.indexOf('?');
  const p = qIndex === -1 ? path : path.slice(0, qIndex);
  const q = new URLSearchParams(qIndex === -1 ? '' : path.slice(qIndex + 1));
  const D = build();
  await sleep(90);

  /* ---- session ---- */
  if (p === '/auth/me') return ok({ user: me() });

  /* ---- people ---- */
  if (p === '/users' && method === 'GET') return ok({ count: D.people.length, users: D.people });
  if (/^\/users\/[^/]+\/reset-password$/.test(p)) return ok({ message: 'Demo preview: no password is changed.' });
  if (/^\/users\/[^/]+$/.test(p) && method === 'PATCH') {
    const id = p.split('/')[2];
    const u = D.people.find(x => x._id === id);
    if (u) { if (body.department) u.department = body.department; if (body.membership) u.membership = body.membership; if (body.isActive !== undefined) u.isActive = body.isActive; if (body.role) u.role = body.role; }
    return ok({ user: u });
  }
  if (/^\/users\/[^/]+$/.test(p)) { const u = D.people.find(x => x._id === p.split('/')[2]); return u ? ok({ user: u }) : Promise.reject(new Error('Not found')); }

  /* ---- shifts ---- */
  if (p === '/shifts/my') {
    const week = q.get('week');
    let list = D.shifts.filter(s => s.user === myId());
    if (week) { const days = new Set(Array.from({length:7},(_,i)=>isoOf(addD(new Date(week+'T00:00:00Z'), i)))); list = list.filter(s => days.has(s.date)); }
    return ok({ shifts: list });
  }
  if (p === '/shifts') {
    const uid = q.get('userId');
    const list = D.shifts.filter(s => !uid || s.user === uid);
    return ok({ shifts: list });
  }

  /* ---- team roster ---- */
  if (p === '/team-roster') return ok({ people: D.roster });
  if (p === '/team-roster/me-status') return ok({ linked: true, hasShifts: D.shifts.some(s => s.user === myId()) });
  if (/^\/team-roster\/[^/]+\/link$/.test(p)) return ok({ shifts: 0 });

  /* ---- market ---- */
  if (p === '/market' && method === 'GET') return ok({ offers: D.offers, policy: D.policy, restChecks: {}, weeklyHours: {} });
  if (p === '/market/policy' && method === 'GET') return ok({ policy: D.policy });
  if (p === '/market/policy' && method === 'PUT') { D.policy = { managerApproval: !!body.managerApproval, minRestHours: body.minRestHours }; return ok(); }
  if (p === '/market/summary/weekly') {
    const approved = D.offers.filter(o => o.status === 'Approved');
    return ok({ weekStart: isoOf(startOfWeek()), marketExchanges: approved.length/2,
      marketHours: approved.reduce((n,o)=>n+(o.end-o.start),0)/7200000/2,
      swapsApproved: 0, awaitingConfirmation: Math.floor(D.offers.filter(o=>o.status==='Matched').length/2) });
  }
  if (p === '/market' && method === 'POST') {
    const shift = D.shifts.find(s => s._id === body.shiftId);
    if (!shift) return Promise.reject(new Error('Choose one of your own shifts.'));
    const opts = Array.isArray(body.returnOptions) && body.returnOptions.length ? body.returnOptions
      : [{ start: body.wantStart, end: body.wantEnd }];
    const o = {
      _id: 'of-'+myId()+'-'+Date.now(), owner: { _id: myId(), name: me().name, department: me().department },
      department: me().department, start: Date.parse(body.start), end: Date.parse(body.end),
      wantStart: Date.parse(opts[0].start), wantEnd: Date.parse(opts[0].end),
      returnOptions: opts.map(w => ({ start: Date.parse(w.start), end: Date.parse(w.end) })),
      status: 'Open', partner: null, confirmations: [], createdAt: Date.now(),
      shift: { _id: shift._id, workMode: shift.workMode }
    };
    const hours = (o.end - o.start) / 3600000;
    const match = D.offers.find(x => x.status === 'Open' && x.owner._id !== myId()
      && x.department === o.department && Math.abs((x.end - x.start)/3600000 - hours) < 0.01);
    D.offers.unshift(o);
    if (match) { o.status = 'Matched'; match.status = 'Matched'; o.partner = match._id; match.partner = o._id; }
    return ok({ matched: !!match, offer: o });
  }
  if (/^\/market\/[^/]+\/(withdraw|decline|confirm|approve|reject)$/.test(p)) {
    const [, , id, action] = p.split('/');
    const o = D.offers.find(x => x._id === id);
    if (!o) return Promise.reject(new Error('That offer is no longer available.'));
    const partner = D.offers.find(x => x._id === o.partner);
    if (action === 'withdraw') { o.status = 'Withdrawn'; o.confirmations = []; if (partner) { partner.status='Open'; partner.partner=null; partner.confirmations=[]; } return ok(); }
    if (action === 'reject') { o.status = 'Rejected'; if (partner) partner.status = 'Rejected'; return ok(); }
    if (action === 'decline') { o.status='Open'; o.partner=null; o.confirmations=[]; if (partner) { partner.status='Open'; partner.partner=null; partner.confirmations=[]; } return ok(); }
    if (action === 'approve') { o.status='Approved'; if (partner) partner.status='Approved'; return ok(); }
    if (!o.confirmations.includes(myId())) o.confirmations.push(myId());
    const otherOk = partner && (partner.confirmations||[]).some(x => x === partner.owner._id);
    const both = o.confirmations.some(x => x === o.owner._id) && otherOk;
    if (both) { o.status='Approved'; partner.status='Approved'; }
    return ok({ complete: !!both });
  }

  /* ---- whole-shift swap requests ---- */
  if (p === '/swaps' && method === 'GET') {
    let list = D.swaps;
    if (q.get('status')) list = list.filter(s => s.status === q.get('status'));
    if (q.get('mine') === 'true') list = list.filter(s => s.requester._id === myId());
    return ok({ swaps: list });
  }
  if (p === '/swaps/stats/summary') {
    const s = D.swaps;
    return ok({ stats: { open: s.filter(x=>x.status==='Open').length, accepted: s.filter(x=>x.status==='Accepted').length,
      approved: s.filter(x=>x.status==='Approved').length, rejected: s.filter(x=>x.status==='Rejected').length,
      total: s.length, urgent: s.filter(x=>x.urgency==='Urgent'&&x.status==='Open').length } });
  }
  if (p === '/swaps' && method === 'POST') {
    const shift = D.shifts.find(s => s._id === body.shiftId);
    if (!shift) return Promise.reject(new Error('Choose one of your own shifts.'));
    D.swaps.unshift({ _id:'sw-'+Date.now(), mode: body.mode||'Coverage', status:'Open', urgency: body.urgency||'Normal',
      requester: { _id: myId(), name: me().name, department: me().department },
      requesterShift: { date: shift.date, startTime: shift.startTime, endTime: shift.endTime, type: shift.type, department: shift.department },
      reason: body.reason||'', availableTimes: body.availableTimes||'', createdAt: Date.now(), updatedAt: Date.now() });
    return ok();
  }

  /* ---- notifications ---- */
  if (p === '/notifications') return ok({ notifications: D.notifications });
  if (p === '/notifications/settings') return method === 'PUT' ? ok() : ok(D.settings);
  if (p === '/notifications/email-settings') return ok({ settings: D.email });

  /* ---- misc pages ---- */
  if (p === '/breaks') return ok({ session: D.breaks });
  if (p.indexOf('/breaks/') === 0) return ok();
  if (p === '/calendar-feed/settings') return ok({ enabled: false });
  if (p === '/quotes/daily') return ok({ quote: { text: 'Small habits, steady shifts.', author: 'Nextcare' }, saved: false });
  if (p === '/imports/mappings') return ok({ mappings: [] });
  if (p.indexOf('/imports') === 0) return Promise.reject(new Error('Import is off in Demo preview. Nothing is saved there.'));
  if (p.indexOf('/calendar') === 0) return ok({ events: [] });

  /* ---- the operations pages: a board with a day in it, not an empty shell ---- */
  if (p === '/ops/live') return ok(demoBoard());
  if (p === '/ops/rollup') return ok(demoRollup());
  if (p === '/ops/weekly') return ok(demoWeekly());
  if (p === '/ops/handover') return ok(demoHandover());
  if (p === '/ops/live/mark') { demoMark(body); return ok(); }
  if (p === '/ops/live/leader') { demoLeader(body); return ok(); }
  if (p === '/ops/live/note') { return ok(); }
  if (p.indexOf('/ops/live/note/') === 0) { return ok(); }
  if (p === '/extras/report/summary') {
    if (method === 'PUT') { DEMO_ENT = Number(body.days) || DEMO_ENT; return ok(); }
    return ok(demoReportSummary(q.get('year')));
  }
  return ok();
}


/* ---- the demo board: sample shifts, marks and incidents held in memory ----
   Everything below is invented for the preview. No request reaches the server,
   nothing is written, and no real staff record is read. */
let DEMO_BOARD = null, DEMO_ENT = 21, DEMO_YEAR = null;

function demoHH(ms) {
  return new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Cairo' });
}

function demoPeople() {
  const D = build();
  return D.people.filter(p => p.role !== 'manager');
}

function demoBoard() {
  const today = isoOf(new Date());
  if (DEMO_BOARD && DEMO_BOARD.today === today) return DEMO_BOARD.payload;
  const ppl = demoPeople();
  const nm = i => (ppl[i % ppl.length] || { name: 'Team member', _id: 'u' + i });
  const now = Date.now();
  const runStart = now - 4 * 3600000, runEnd = now + 4 * 3600000;
  const earlyStart = now - 12 * 3600000, earlyEnd = now - 4 * 3600000;
  const lateStart = now + 4 * 3600000, lateEnd = now + 12 * 3600000;
  const at = (ms, min) => new Date(ms + min * 60000).toISOString();

  const mk = (id, who, s, e, leaderIdx, extra) => Object.assign({
    id: 'demo-' + id, date: today, name: who.name, userId: who._id,
    startTime: demoHH(s), endTime: demoHH(e), hours: Math.round((e - s) / 3600000 * 10) / 10,
    type: 'Day', status: 'Confirmed', start: s, end: e,
    onNow: s <= now && now < e, upcoming: s > now, ended: e <= now,
    leader: leaderIdx === null ? null : { id: nm(leaderIdx)._id, name: nm(leaderIdx).name },
    canMark: true, canNote: true, mine: false,
    notes: [], openCount: 0, carried: [],
    mark: null
  }, extra || {});

  const shifts = [];
  shifts.push(mk('a', nm(0), earlyStart, earlyEnd, 0, {
    mark: { id: 'mk1', kind: 'late', minutes: 25, note: '', by: nm(0).name, at: at(earlyStart, 25) },
    notes: [{ id: 'n1', shiftId: 'demo-a', text: 'Queue at reception after handover', action: 'Opened a second desk', category: 'Staff issue', urgent: false, photo: '', status: 'resolved', resolvedAt: at(earlyStart, 240), resolvedBy: nm(0).name, by: nm(0).name, byId: nm(0)._id, at: at(earlyStart, 200), until: at(earlyStart, 240), writtenAt: at(earlyStart, 200), mine: false, carriedFrom: null }]
  }));
  shifts.push(mk('b', nm(1), earlyStart, earlyEnd, null, {
    mark: { id: 'mk2', kind: 'noshow', minutes: 0, note: '', by: nm(0).name, at: at(earlyStart, 60) }
  }));
  shifts.push(mk('c', nm(2), runStart, runEnd, 2, {
    notes: [{ id: 'n2', shiftId: 'demo-c', text: 'System slow between 14:00 and 14:30, reported to IT', action: 'Used the paper list until it came back', category: 'Lag', urgent: true, photo: '', status: 'open', resolvedAt: null, resolvedBy: null, by: nm(2).name, byId: nm(2)._id, at: at(runStart, 45), until: null, writtenAt: at(runStart, 45), mine: false, carriedFrom: null }],
    carried: [{ id: 'n0', shiftId: 'demo-z', text: 'Handover: two patients still waiting', action: 'Night team stayed on', category: 'Shift handover', urgent: false, photo: '', status: 'open', resolvedAt: null, resolvedBy: null, by: nm(0).name, byId: nm(0)._id, at: at(earlyStart, -30), until: null, writtenAt: at(earlyStart, -30), mine: false, carriedFrom: 'yesterday 22:00-06:00' }]
  }));
  shifts.push(mk('d', nm(3), runStart, runEnd, 2));
  shifts.push(mk('e', nm(4), lateStart, lateEnd, null));

  shifts.forEach(s => { s.openCount = (s.notes || []).filter(n => n.status === 'open').length; });

  const payload = {
    success: true, department: (me().department || 'Precertification'), today,
    now: new Date(now).toISOString(), isManager: true,
    me: { id: myId(), name: me().name },
    shifts,
    team: ppl.map(x => ({ id: x._id, name: x.name, role: 'employee' }))
  };
  DEMO_BOARD = { today, payload };
  return payload;
}

function demoMark(body) {
  const b = demoBoard();
  const s = b.shifts.find(x => x.id === body.shiftId);
  if (!s) return;
  if (body.kind === 'noshow') s.mark = { id: 'mk' + Date.now(), kind: 'noshow', minutes: 0, note: '', by: me().name, at: new Date().toISOString() };
  else s.mark = { id: 'mk' + Date.now(), kind: 'late', minutes: Number(body.minutes) || 15, note: '', by: me().name, at: new Date().toISOString() };
}

function demoLeader(body) {
  const b = demoBoard();
  const s = b.shifts.find(x => x.id === body.shiftId);
  if (!s) return;
  const u = (b.team || []).find(x => x.id === body.userId);
  if (u) s.leader = { id: u.id, name: u.name };
}

function demoRollup() {
  const b = demoBoard();
  const ppl = demoPeople();
  const late = b.shifts.filter(s => s.mark && s.mark.kind === 'late');
  const ns = b.shifts.filter(s => s.mark && s.mark.kind === 'noshow');
  return {
    success: true,
    totals: { lateToday: late.length, noshowToday: ns.length, lateMonth: 4, noshowMonth: 2 },
    shiftsToday: b.shifts.map(s => ({ name: s.name, startTime: s.startTime, endTime: s.endTime, leader: s.leader ? s.leader.name : null, mark: s.mark })),
    people: ppl.slice(0, 6).map((p, i) => ({ name: p.name, lateCount: [2, 1, 1, 0, 0, 0][i] || 0, lateMinutes: [45, 20, 15, 0, 0, 0][i] || 0, noshowCount: [1, 1, 0, 0, 0, 0][i] || 0 }))
  };
}

function demoWeekly() {
  const b = demoBoard();
  const w0 = startOfWeek();
  return {
    success: true, department: me().department || 'Precertification',
    from: isoOf(w0), to: isoOf(addD(w0, 6)),
    totals: { incidents: 6, open: 2, resolved: 4, minutes: 215 },
    perSystem: [
      { system: 'Outlook', incidents: 2, minutes: 95 },
      { system: 'Lag', incidents: 2, minutes: 60 },
      { system: 'System outage', incidents: 1, minutes: 45 },
      { system: 'Shift handover', incidents: 1, minutes: 15 }
    ],
    byCategory: { 'Outlook': 2, 'Lag': 2, 'System outage': 1, 'Shift handover': 1 },
    rows: b.shifts.filter(s => (s.notes || []).length).map(s => ({ date: s.date, startTime: s.startTime, endTime: s.endTime, name: s.name, notes: s.notes }))
  };
}

function demoHandover() {
  const b = demoBoard();
  const done = b.shifts.find(s => s.ended) || b.shifts[0];
  return {
    success: true,
    shift: { date: done.date, startTime: done.startTime, endTime: done.endTime, department: b.department },
    counts: { late: 1, absent: 1, incidents: 2, swaps: 0 },
    late: [{ name: b.shifts[0].name, minutes: 25 }],
    absent: [{ name: b.shifts[1].name }],
    incidents: (b.shifts[0].notes || []).concat(b.shifts[2].notes || []).map(n => ({ at: n.at, category: n.category, text: n.text, action: n.action, status: n.status, until: n.until }))
  };
}

function demoReportSummary(year) {
  const y = Number(year) || new Date().getFullYear();
  DEMO_YEAR = y;
  const ppl = demoPeople();
  const seed = [
    { nights: 18, weekends: 9, hours: 612, given: 24, taken: 16, annual: 11, casual: 2, sick: 1 },
    { nights: 12, weekends: 11, hours: 588, given: 18, taken: 22, annual: 14, casual: 1, sick: 0 },
    { nights: 21, weekends: 6, hours: 640, given: 30, taken: 12, annual: 8, casual: 3, sick: 2 },
    { nights: 9, weekends: 8, hours: 545, given: 12, taken: 14, annual: 16, casual: 0, sick: 1 },
    { nights: 15, weekends: 10, hours: 601, given: 20, taken: 20, annual: 10, casual: 1, sick: 0 },
    { nights: 6, weekends: 5, hours: 402, given: 8, taken: 10, annual: 6, casual: 0, sick: 0 }
  ];
  const rows = ppl.slice(0, 6).map((p, i) => {
    const s = seed[i % seed.length];
    return {
      name: p.name, hrCode: 'NC-' + (1001 + i), shifts: Math.round(s.hours / 8),
      nights: s.nights, weekends: s.weekends, hours: s.hours,
      hoursGiven: s.given, hoursTaken: s.taken,
      annualLeave: s.annual, casualLeave: s.casual, sickLeave: s.sick,
      unclassifiedLeave: 0, entitlement: DEMO_ENT, leaveRemaining: Math.max(0, DEMO_ENT - s.annual - s.casual)
    };
  });
  return { success: true, year: y, entitlement: DEMO_ENT, rows, leaveNote: 'Sample numbers for the preview. Nothing here is read from or written to the live system.' };
}

/* Anything that calls fetch directly still gets demo answers, so no page in the
   preview ever reaches the real server with the demo token. */
const realFetch = window.fetch;
window.fetch = function (input, init) {
  try {
    const url = typeof input === 'string' ? input : ((input && input.url) || '');
    const k = url.indexOf('/api/');
    if (k >= 0 && localStorage.getItem('nc_token') === 'demo') {
      const path = url.slice(k + 4);
      return demoApi(path, { method: (init && init.method) || 'GET', body: (init && init.body) || undefined })
        .then(d => new Response(JSON.stringify(d), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    }
  } catch (e) {}
  return realFetch.apply(this, arguments);
};
/* ---- take over the data layer while in demo ---- */
const realApi = window.api;
window.api = function (path, opt) {
  if (localStorage.getItem('nc_token') === 'demo') return demoApi(path, opt);
  return realApi(path, opt);
};

function markDemo() {
  const a = document.getElementById('dpDemo'); if (a) a.style.display = '';
  const b = document.getElementById('hdDemo'); if (b) b.style.display = '';
  const g = document.getElementById('gsb');
  if (g) g.textContent = new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'}) + ' \u00b7 Demo preview \u2014 sample data, nothing is saved';
}

function startDemo(key) {
  const D = build();
  let u = D.people.find(x => x._id === key || x.email === String(key).toLowerCase());
  if (!u) u = D.people.find(x => x.role === 'employee') || D.people[0];
  window.__DEMO_ME = u._id;
  try { localStorage.setItem('nc_demo_user', JSON.stringify(u._id)); } catch (e) {}
  localStorage.setItem('nc_token', 'demo');
  REAL = true;
  ME = mapUser(u);
  loadReal().then(() => { boot(); markDemo(); setTimeout(() => { try { window.dpHook && window.dpHook(); } catch (e) {} }, 1400); })
    .catch(err => { try { toast('error', err.message); } catch (_) {} });
}

window.loginAs = startDemo;
window.loginEmail = function () { startDemo(document.getElementById('lei').value.trim().toLowerCase()); };
window.logout = function () { localStorage.removeItem('nc_token'); location.reload(); };

/* restore a demo session on reload */
if (localStorage.getItem('nc_token') === 'demo') {
  const pick = window.__DEMO_ME || (function(){ try { return JSON.parse(localStorage.getItem('nc_demo_user')||'null'); } catch(_) { return null; } })();
  const ls = document.getElementById('ls');
  setTimeout(() => {
    if (ls && ls.style.display !== 'none') startDemo(pick || 'u2');
    else markDemo();
  }, 60);
}

/* ===== phases 1-3, demo only =====================================
   Leader flag on a shift, support requests, and shift handover.
   Everything here is sample data held in the browser: no request
   reaches the server and the live app never runs any of it. */
const PHASES = { leader: true, support: true, handover: true };
const dpE = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let SUP = null;            /* the one open support request */
const SUP_LOG = [];        /* closed support sessions */
let HAND = null;           /* handover waiting to be received */
const HAND_LOG = [
  { shift: 'Sat 20 \u00b7 06:00 \u2013 14:00', by: 'Sara Mahmoud', at: '14:03', got: 'Ahmed Mohamed', gotAt: '14:01' },
  { shift: 'Fri 19 \u00b7 22:00 \u2013 06:00', by: 'Nour Hossam', at: '06:02', got: null, gotAt: null }
];

function demoPhaseStyles() {
  if (document.getElementById('demo-phase-css')) return;
  const s = document.createElement('style');
  s.id = 'demo-phase-css';
  s.textContent = `
  .dp-row{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px;padding-top:10px;border-top:1px solid #E3E7E2}
  .dp-btn{font:inherit;font-size:11.5px;font-weight:700;border:0;border-radius:9px;padding:8px 12px;cursor:pointer;
          background:#E4F0EC;color:#0B5E4F}
  .dp-btn.ghost{background:#fff;border:1px solid #E3E7E2;color:#4A5F5A}
  .dp-btn.blue{background:#E8EFFD;color:#2563EB}
  .dp-btn.red{background:#FBEAE7;color:#B3352B}
  .dp-banner{background:#E8EFFD;border:1px solid #CFDCFB;border-radius:14px;padding:12px 14px;margin:0 0 12px;display:flex;gap:12px;align-items:center}
  .dp-banner b{font-size:12.5px;color:#123a86;display:block}
  .dp-banner .s{font-size:10.5px;color:#3a5a9c;margin-top:2px}
  .dp-sheet{position:fixed;inset:0;z-index:4000;background:rgba(16,35,31,.45);display:flex;align-items:flex-start;justify-content:center;padding:26px 14px;overflow:auto}
  .dp-panel{background:#F6F5F0;border-radius:18px;max-width:520px;width:100%;padding:16px 16px 18px;box-shadow:0 18px 60px rgba(0,0,0,.25)}
  .dp-panel h3{margin:0;font-size:20px;letter-spacing:-.5px;color:#10231F}
  .dp-panel .dp-sub{font-size:11.5px;color:#7C8F8A;margin:4px 0 12px;line-height:1.5}
  .dp-card{background:#fff;border:1px solid #E3E7E2;border-radius:14px;padding:12px 13px;margin:10px 0}
  .dp-card b{font-size:13px;color:#10231F}
  .dp-m{font-size:10.5px;color:#7C8F8A;margin-top:3px;line-height:1.5}
  .dp-lbl{font-size:9.5px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#7C8F8A;margin:10px 0 5px}
  .dp-seg{display:flex;gap:6px;flex-wrap:wrap}
  .dp-opt{border:1px solid #E3E7E2;border-radius:9px;padding:7px 11px;font-size:11px;font-weight:700;color:#4A5F5A;background:#fff;cursor:pointer}
  .dp-opt.on{background:#0B5E4F;border-color:#0B5E4F;color:#fff}
  .dp-in{border:1px solid #E3E7E2;border-radius:9px;padding:9px 10px;font-size:11.5px;color:#10231F;background:#fff;width:100%}
  .dp-slots{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
  .dp-slot{border:1px solid #E3E7E2;border-radius:12px;padding:9px 11px;min-width:150px;background:#fff}
  .dp-slot.filled{background:#E4F5EE;border-color:#C8E9D8}
  .dp-slot.open{border-style:dashed;color:#7C8F8A}
  .dp-slot b{font-size:11.5px}
  .dp-rule{background:#fff;border:1px dashed #C9D1CD;border-radius:12px;padding:10px 12px;font-size:10.5px;color:#4A5F5A;line-height:1.6;margin:10px 0}
  .dp-facts{font-size:9.5px;color:#94A3A0;margin-top:8px;line-height:1.5;font-style:italic}
  .dp-table{width:100%;border-collapse:collapse;font-size:11px}
  .dp-table th{text-align:left;font-size:9px;letter-spacing:.08em;text-transform:uppercase;color:#7C8F8A;padding:5px 6px;border-bottom:1px solid #E3E7E2}
  .dp-table td{padding:7px 6px;border-bottom:1px solid #F0F2EE}
  .dp-x{position:absolute;right:16px;top:14px;border:0;background:#fff;border-radius:9px;padding:6px 10px;font:inherit;font-size:12px;font-weight:700;color:#4A5F5A;cursor:pointer}
  `;
  document.head.appendChild(s);
}

function dpMe() { try { return (typeof ME !== 'undefined' && ME) ? ME : null; } catch (e) { return null; } }
function dpShift() { const b = demoBoard(); return b.shifts.find(s => s.onNow) || b.shifts[0]; }
function dpIsLeader() { const s = dpShift(), m = dpMe(); return !!(m && (m.role === 'manager' || (s && s.leader && s.leader.name === m.name))); }
function dpOnShift() { const s = dpShift(), m = dpMe(); return !!(s && m && s.name === m.name); }
function dpHours() { return SUP_LOG.reduce((n, x) => n + (x.hours || 0), 0); }

function dpSeed() {
  if (SUP || SUP_LOG.length) return;
  SUP = { id: 'sup1', by: 'Ahmed Mohamed', people: 2, hours: 1, reason: 'Queue jumped to 40 waiting, two people on break',
          started: '15:02', slots: [{ name: 'Nour Hossam', arrived: '15:12', ended: null }, { name: null, arrived: null, ended: null }] };
  SUP_LOG.push({ day: 'Thu 18', shift: '14:00 \u2013 22:00', arrived: '15:05', hours: 2 });
  SUP_LOG.push({ day: 'Tue 16', shift: '08:00 \u2013 16:00', arrived: '10:30', hours: 2 });
}

function dpSheet(html) {
  demoPhaseStyles();
  let el = document.getElementById('dp-sheet');
  if (!el) { el = document.createElement('div'); el.id = 'dp-sheet'; el.className = 'dp-sheet'; document.body.appendChild(el); }
  el.innerHTML = '<div class="dp-panel" style="position:relative">' + html +
    '<button class="dp-x" onclick="dpClose()">Close</button></div>';
}
window.dpClose = function () { const e = document.getElementById('dp-sheet'); if (e) e.remove(); };

window.dpChangeLeader = function () {
  const b = demoBoard(), s = dpShift();
  const team = b.team || [];
  dpSheet('<h3>Change leader</h3><div class="dp-sub">' + dpE(s.startTime) + ' \u2013 ' + dpE(s.endTime) + ' \u00b7 anyone on the team can hold the flag for this shift.</div>' +
    '<div class="dp-card">' + team.map(u =>
      '<div class="dp-row" style="border:0;padding:6px 0;margin:0;justify-content:space-between">' +
      '<b>' + dpE(u.name) + (s.leader && s.leader.name === u.name ? ' <span class="dp-m" style="display:inline;color:#0B5E4F">current</span>' : '') + '</b>' +
      '<button class="dp-btn' + (s.leader && s.leader.name === u.name ? ' ghost' : '') + '" onclick="dpSetLeader(\'' + dpE(u.id) + '\')">' +
      (s.leader && s.leader.name === u.name ? 'Keep' : 'Make leader') + '</button></div>').join('') + '</div>' +
    '<div class="dp-facts">The flag is on the shift, not on the person. It passes to whoever is set here, and the leader actions follow it.</div>');
};
window.dpSetLeader = async function (userId) {
  const s = dpShift();
  try { await api('/ops/live/leader', { method: 'POST', body: JSON.stringify({ shiftId: s.id, userId: userId }) }); } catch (e) {}
  dpClose();
  try { await window.opsLoadLive(); } catch (e) {}
  setTimeout(dpRefresh, 400);
};

window.dpRequest = function () {
  window.__dpForm = { people: 2, hours: 1, when: 'now' };
  dpRenderForm();
};
function dpRenderForm() {
  const f = window.__dpForm;
  dpSheet('<h3>Request support</h3><div class="dp-sub">' + dpE(dpShift().startTime) + ' \u2013 ' + dpE(dpShift().endTime) + ' \u00b7 leader ' + dpE(dpMe() ? dpMe().name : '') + '</div>' +
    '<div class="dp-lbl">How many people</div><div class="dp-seg">' + [1,2,3,4,5].map(n => '<span class="dp-opt' + (f.people===n?' on':'') + '" onclick="dpSet(\'people\',' + n + ')">' + n + '</span>').join('') + '</div>' +
    '<div class="dp-lbl">How long each</div><div class="dp-seg">' + [1,2,3,4].map(n => '<span class="dp-opt' + (f.hours===n?' on':'') + '" onclick="dpSet(\'hours\',' + n + ')">' + n + ' hour' + (n>1?'s':'') + '</span>').join('') + '</div>' +
    '<div class="dp-lbl">Reason</div><input class="dp-in" id="dp-reason" value="Queue jumped to 40 waiting, two people on break">' +
    '<div class="dp-lbl">Start</div><div class="dp-seg"><span class="dp-opt' + (f.when==='now'?' on':'') + '" onclick="dpSet(\'when\',\'now\')">Now</span><span class="dp-opt' + (f.when==='time'?' on':'') + '" onclick="dpSet(\'when\',\'time\')">At a time</span></div>' +
    (f.when === 'time' ? '<div class="dp-lbl">At</div><input class="dp-in" value="16:30">' : '') +
    '<div class="dp-row"><button class="dp-btn" onclick="dpSend()">Send to the team</button><button class="dp-btn ghost" onclick="dpClose()">Cancel</button></div>' +
    '<div class="dp-rule">One open request per shift \u00b7 at most four hours each \u00b7 at most two requests per shift \u00b7 anyone already on a shift at that time never sees it.</div>' +
    '<div class="dp-facts">Support hours are recorded, not paid. HR decides the rate.</div>');
}
window.dpSet = function (k, v) { window.__dpForm[k] = v; dpRenderForm(); };
window.dpSend = function () {
  const f = window.__dpForm;
  const r = document.getElementById('dp-reason');
  SUP = { id: 'sup' + Date.now(), by: dpMe() ? dpMe().name : 'Leader', people: f.people, hours: f.hours,
          reason: r ? r.value : '', started: new Date().toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}),
          slots: Array.from({length: f.people}, () => ({ name: null, arrived: null, ended: null })) };
  dpClose(); dpRefresh();
};

window.dpOpenRequest = function () {
  if (!SUP) return;
  const filled = SUP.slots.filter(s => s.name).length;
  dpSheet('<h3>Support request</h3><div class="dp-sub">Sent ' + dpE(SUP.started) + ' \u00b7 ' + SUP.people + ' people \u00b7 ' + SUP.hours + ' h each \u00b7 by ' + dpE(SUP.by) + '</div>' +
    '<div class="dp-card"><b>' + dpE(SUP.reason || 'No reason given') + '</b><div class="dp-m">' + filled + ' of ' + SUP.people + ' places filled \u00b7 closes when every place is taken</div>' +
    '<div class="dp-slots">' + SUP.slots.map((s, i) => s.name
      ? '<div class="dp-slot filled"><b>' + dpE(s.name) + '</b><div class="dp-m">Arrived ' + dpE(s.arrived || '\u2014') + (s.ended ? ' \u00b7 ended ' + dpE(s.ended) : ' \u00b7 running') + '</div>' +
        (s.ended ? '' : '<div class="dp-row"><button class="dp-btn" onclick="dpArrive(' + i + ')">Mark arrived</button><button class="dp-btn red" onclick="dpEnd(' + i + ')">End support</button></div>') + '</div>'
      : '<div class="dp-slot open"><b>Open place</b><div class="dp-m">Nobody has accepted yet</div></div>').join('') + '</div></div>' +
    '<div class="dp-row"><button class="dp-btn ghost" onclick="dpName()">Pick someone by name</button><button class="dp-btn ghost" onclick="dpCancel()">Cancel request</button></div>' +
    '<div class="dp-rule">First to accept takes the place. Whoever accepted and did not come is dropped with no penalty, and the request opens again.</div>');
};
window.dpArrive = function (i) { if (SUP && SUP.slots[i]) { SUP.slots[i].arrived = new Date().toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}); dpOpenRequest(); dpRefresh(); } };
window.dpEnd = function (i) {
  if (!SUP || !SUP.slots[i]) return;
  const s = SUP.slots[i];
  s.ended = new Date().toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
  SUP_LOG.push({ day: 'Sat 20', shift: dpShift().startTime + ' \u2013 ' + dpShift().endTime, arrived: s.arrived || s.ended, hours: SUP.hours });
  const left = SUP.slots.filter(x => x.name && !x.ended);
  if (!left.length && SUP.slots.every(x => x.name)) SUP = null;
  dpOpenRequest(); dpRefresh();
};
window.dpName = function () {
  const nm = (demoPeople()[0] || {}).name || 'Sara Mahmoud';
  const slot = SUP && SUP.slots.find(s => !s.name);
  if (slot) { slot.name = nm; slot.arrived = new Date().toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}); }
  dpOpenRequest(); dpRefresh();
};
window.dpCancel = function () { SUP = null; dpClose(); dpRefresh(); };

window.dpImHere = function () {
  if (!SUP) return;
  const slot = SUP.slots.find(s => !s.name);
  const m = dpMe();
  if (slot && m) { slot.name = m.name; slot.arrived = new Date().toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}); }
  dpClose(); dpRefresh();
};

/* ---- handover ---- */
window.dpHandover = function () {
  window.__dpHand = { problems: ['Outlook', 'System outage'] };
  dpRenderHand();
};
function dpRenderHand() {
  const h = window.__dpHand, s = dpShift();
  dpSheet('<h3>End of shift \u00b7 handover</h3><div class="dp-sub">Two minutes now, so nothing is lost between the two teams.</div>' +
    '<div class="dp-card"><b>From shift</b><div class="dp-m">' + dpE(s.startTime) + ' \u2013 ' + dpE(s.endTime) + ' \u00b7 Sat 20 Dec</div>' +
    '<b style="display:block;margin-top:8px">To shift</b><div class="dp-m">22:00 \u2013 06:00 \u00b7 Sat 20 Dec</div></div>' +
    '<div class="dp-lbl">Cases still open</div><input class="dp-in" id="dp-cases" value="2 approvals waiting on Al-Futtaim, 1 member card not issued">' +
    '<div class="dp-lbl">System problems</div><div class="dp-seg">' + ['TATSH','Outlook','VPN','Webex','Lag','System outage','None'].map(x =>
      '<span class="dp-opt' + (h.problems.indexOf(x)>=0?' on':'') + '" onclick="dpTog(\'' + x + '\')">' + x + '</span>').join('') + '</div>' +
    '<div class="dp-lbl">People to follow up</div><input class="dp-in" id="dp-people" value="Nour Hossam (25 min late) \u00b7 Karim Reda asked to leave early">' +
    '<div class="dp-lbl">Free note</div><input class="dp-in" id="dp-note" placeholder="Anything the next leader should know">' +
    '<div class="dp-row"><button class="dp-btn" onclick="dpSubmitHand()">Hand over</button><button class="dp-btn ghost" onclick="dpClose()">Cancel</button></div>' +
    '<div class="dp-rule">After handing over the leader cannot edit it. That is deliberate: the next shift has to trust what it received.</div>');
}
window.dpTog = function (x) {
  const h = window.__dpHand;
  if (x === 'None') h.problems = [];
  else { const i = h.problems.indexOf(x); if (i >= 0) h.problems.splice(i,1); else h.problems.push(x); }
  dpRenderHand();
};
window.dpSubmitHand = function () {
  const v = id => (document.getElementById(id) || {}).value || '';
  const s = dpShift();
  HAND = { from: s.startTime + ' \u2013 ' + s.endTime, by: dpMe() ? dpMe().name : 'Leader',
           at: new Date().toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}),
           cases: v('dp-cases'), people: v('dp-people'), note: v('dp-note'), problems: (window.__dpHand.problems||[]).join(' and ') };
  HAND_LOG.unshift({ shift: 'Sat 20 \u00b7 ' + s.startTime + ' \u2013 ' + s.endTime, by: HAND.by, at: HAND.at, got: null, gotAt: null });
  dpClose(); dpRefresh();
};
window.dpReceive = function () {
  if (!HAND) return;
  const m = dpMe();
  HAND_LOG[0].got = m ? m.name : 'Next leader';
  HAND_LOG[0].gotAt = new Date().toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
  HAND = null; dpRefresh();
};
window.dpHandLog = function () {
  dpSheet('<h3>Handover log</h3><div class="dp-sub">Who handed over, who received it, and the shifts that ended without one.</div>' +
    '<div class="dp-card"><table class="dp-table"><tr><th>Shift</th><th>Handed over by</th><th>At</th><th>Received by</th><th>At</th></tr>' +
    HAND_LOG.map(r => '<tr><td>' + dpE(r.shift) + '</td><td>' + dpE(r.by) + '</td><td>' + dpE(r.at) + '</td><td>' +
      (r.got ? dpE(r.got) : '<b style="color:#B3352B">not received</b>') + '</td><td>' + dpE(r.gotAt || '\u2014') + '</td></tr>').join('') +
    '</table><div class="dp-facts">A shift that ended without a handover is listed here for the manager. It is a fact about the shift, not a mark against the person.</div></div>');
};

/* ---- what the board shows ---- */
function dpRefresh() {
  const host = document.getElementById('pg-live');
  if (!host) return;
  const s = dpShift();
  const nowCard = host.querySelector('.lb-now');
  if (nowCard && !nowCard.querySelector('.dp-row')) {
    const row = document.createElement('div');
    row.className = 'dp-row';
    row.innerHTML = '<span style="font-size:11px;color:#7C8F8A;align-self:center">Leader <b style="color:#10231F">' + dpE((s.leader && s.leader.name) || 'not set') + '</b></span>' +
      (dpIsLeader() ? '<button class="dp-btn ghost" onclick="dpChangeLeader()">Change leader</button>' : '') +
      (dpIsLeader() && PHASES.support ? '<button class="dp-btn" onclick="dpRequest()">Request support</button>' : '') +
      (SUP ? '<button class="dp-btn blue" onclick="dpOpenRequest()">Support open \u00b7 ' + SUP.slots.filter(x=>x.name).length + ' of ' + SUP.people + '</button>' : '') +
      (dpIsLeader() && PHASES.handover ? '<button class="dp-btn ghost" onclick="dpHandover()">End shift \u00b7 handover</button>' : '') +
      '<button class="dp-btn ghost" onclick="dpHandLog()">Handover log</button>';
    nowCard.appendChild(row);
    const lb = nowCard.querySelector('.lb-leader');
    if (lb) lb.style.display = 'none';
    nowCard.querySelectorAll('button').forEach(function (b) {
      if (b.closest('.dp-row')) return;
      if (/End shift/i.test(b.textContent || '')) b.style.display = 'none';
    });
  }
  dpTimeline(host);
  dpIncidentCats();
  if (nowCard) {
    nowCard.querySelectorAll('button').forEach(function (b) {
      if (b.closest('.dp-row')) return;
      if (/End shift/i.test(b.textContent || '')) b.style.display = 'none';
    });
  }
  if (!host.querySelector('.dp-banner') && HAND) {
    const b = document.createElement('div');
    b.className = 'dp-banner';
    b.innerHTML = '<div style="flex:1"><b>Handover from ' + dpE(HAND.from) + ' \u00b7 ' + dpE(HAND.by) + '</b>' +
      '<div class="s">' + dpE(HAND.problems || 'no system problems') + ' \u00b7 ' + dpE(HAND.people) + ' \u00b7 handed over ' + dpE(HAND.at) + '</div></div>' +
      '<button class="dp-btn" onclick="dpReceive()">I received it</button>';
    var ph0 = host.querySelector('.ph'); if (ph0 && ph0.nextSibling) host.insertBefore(b, ph0.nextSibling); else host.insertBefore(b, host.firstChild);
  }
  if (!host.querySelector('.dp-eligible') && SUP && !dpIsLeader() && !dpOnShift() && dpMe() && dpMe().role !== 'manager') {
    const c = document.createElement('div');
    c.className = 'dp-card dp-eligible';
    c.innerHTML = '<b>' + dpE(dpShift().name) + ' needs ' + SUP.slots.filter(x=>!x.name).length + ' more person</b>' +
      '<div class="dp-m">' + dpE(dpShift().startTime) + ' \u2013 ' + dpE(dpShift().endTime) + ' shift \u00b7 ' + SUP.hours + ' hour \u00b7 asked by ' + dpE(SUP.by) + '</div>' +
      '<div class="dp-m">You are off at that time \u00b7 you covered ' + dpHours() + ' h this month</div>' +
      '<div class="dp-row"><button class="dp-btn" onclick="dpImHere()">I\'m here</button></div>';
    var ph1 = host.querySelector('.ph'); var ttl = ph1 ? ph1.nextElementSibling : null; while (ttl && ttl.classList && ttl.classList.contains('dp-card')) ttl = ttl.nextElementSibling; if (ttl && ttl.nextSibling) host.insertBefore(c, ttl.nextSibling); else if (ttl) host.appendChild(c); else if (ph1) host.insertBefore(c, ph1.nextSibling); else host.insertBefore(c, host.firstChild);
  }
  const shiftsPage = document.getElementById('pg-shifts');
  if (shiftsPage && !shiftsPage.querySelector('.dp-hours')) {
    const d = document.createElement('div');
    d.className = 'op-card dp-hours';
    d.innerHTML = '<div class="op-h">Support this month</div><div class="op-s">' + dpHours() + ' h recorded \u00b7 ' + SUP_LOG.length + ' times called</div>' +
      '<div class="dp-facts">Recorded, not paid. HR decides the rate.</div>';
    shiftsPage.appendChild(d);
  }
}

/* The timeline reads top to bottom in the demo: earliest at the top. */
function dpHH(ms) {
  return new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Cairo' });
}
function dpTimeline(host) {
  const tl = host.querySelector('.lb-tl');
  if (!tl) return;
  const b = demoBoard();
  const nowMs = Date.parse(b.now);
  const T = function (v) { const n = typeof v === 'number' ? v : Date.parse(v); return isNaN(n) ? 0 : n; };
  const evs = [];
  b.shifts.filter(s => s.date === b.today).forEach(function (s) {
    const st = Number(s.start), en = Number(s.end);
    if (st <= nowMs) evs.push({ at: T(st), k: 'shift', txt: s.startTime + '\u2013' + s.endTime + ' started \u00b7 ' + s.name });
    if (en <= nowMs) evs.push({ at: T(en), k: 'shift', txt: s.startTime + '\u2013' + s.endTime + ' ended \u00b7 ' + s.name });
    (s.notes || []).forEach(function (n) {
      evs.push({ at: T(n.at), k: 'note', txt: n.text, by: n.by });
    });
    if (s.mark && s.mark.at) {
      const k = s.mark.kind === 'noshow' ? 'noshow' : 'late';
      evs.push({ at: T(s.mark.at), k: k, txt: s.name + ' \u00b7 ' + (k === 'noshow' ? 'did not come' : s.mark.minutes + ' min'), by: 'marked by ' + s.mark.by });
    }
  });
  evs.sort(function (a, c) { return a.at - c.at; });
  if (tl.dataset.dpAsc === String(evs.length)) return;
  const lbl = { shift: 'Shift', late: 'Late', noshow: 'No-show', note: 'Leader note' };
  tl.dataset.dpAsc = String(evs.length);
  tl.innerHTML = evs.map(function (e) {
    return '<div class="lb-ev"><div class="t">' + dpHH(e.at) + '</div>' +
      '<div class="rail"><div class="dot lb-k-' + e.k + '"></div></div>' +
      '<div class="body"><div class="lb-kind lb-k-' + e.k + '">' + lbl[e.k] + '</div>' +
      '<div class="lb-txt">' + dpE(e.txt) + '</div>' +
      (e.by ? '<div class="lb-who2">' + dpE(e.by) + '</div>' : '') + '</div></div>';
  }).join('');
}

/* The demo's incident composer carries the same problem words as the handover form. */
function dpIncidentCats() {
  const ORDER = ['TATSH', 'Outlook', 'VPN', 'Webex', 'Lag', 'System outage', 'Staff issue', 'Shift handover', 'Other'];
  const forms = document.querySelectorAll('.op-noteform');
  for (let i = 0; i < forms.length; i++) {
    const form = forms[i];
    if (form.dataset.dpCats === '1') continue;
    const chips = form.querySelectorAll('.op-chip');
    if (!chips.length) continue;
    const first = chips[0];
    const idMatch = (first.getAttribute('onclick') || '').match(/opsPickCat\('([^']+)'/);
    const id = idMatch ? idMatch[1] : '';
    const holder = first.parentNode;
    ORDER.forEach(function (word) {
      const btn = document.createElement('button');
      btn.className = 'op-chip';
      btn.textContent = word;
      btn.setAttribute('onclick', "opsPickCat('" + id + "','" + word + "')");
      holder.appendChild(btn);
    });
    for (let k = 0; k < chips.length; k++) chips[k].remove();
    form.dataset.dpCats = '1';
  }
}

function dpHook() {
  if (localStorage.getItem('nc_token') !== 'demo') return;
  demoPhaseStyles(); dpSeed();
  const host = document.getElementById('pg-live');
  if (host) new MutationObserver(() => dpRefresh()).observe(host, { childList: true, subtree: true });
  setInterval(() => { if (document.getElementById('pg-live')) dpRefresh(); }, 1500);
  dpRefresh();
}
window.dpHook = dpHook;
setTimeout(dpHook, 1200);

})();
/* ── Demo preview: one ordered menu (21 Dec 2026) ────────────────────────
   Demo accounts only (nc_token === 'demo'). Rebuilds the drawer as a single
   ordered list so every screen has one clear place, in the order the day
   happens. Same look and same names as today; no screen is removed.
   Real accounts are not touched. */
(function () {
  var KEY = 'systo-menu-v1';
  function demo() { try { return localStorage.getItem('nc_token') === 'demo'; } catch (e) { return false; } }
  if (!demo()) return;
  if (window.__systoMenu) { try { clearInterval(window.__systoMenu); } catch (e) {} }
  var box0 = document.getElementById(KEY); if (box0) box0.remove();

  var SECTIONS = [
    ['Your day', [
      ['dash', 'Dashboard', '\u229E'],
      ['shifts', 'My week', '\u{1F4C5}'],
      ['teamroster', 'Team schedule', '\u{1F5D3}'],
      ['bday', 'Birthdays', '\u{1F382}']
    ]],
    ['During the shift', [
      ['live', 'Live board', '\u{1F7E2}'],
      ['notes', 'Shift Notes', '\u{1F4CB}'],
      ['incidents', 'Weekly incidents', '\u26A0'],
      ['brk', 'Break Timer', '\u2615']
    ]],
    ['Cover and swaps', [
      ['swaps', 'Swap', '\u21C4'],
      ['cover', 'Find cover', '\u{1F50E}'],
      ['partial', 'Partial swaps', '\u2194']
    ]],
    ['Your account', [
      ['history', 'My History', '\u25F7'],
      ['planner', 'Weekly Planner', '\u{1F5D3}'],
      ['gcal', 'Google Calendar', '\u{1F4C6}'],
      ['email', 'Email alerts', '\u2709'],
      ['settings', 'Settings', '\u2699']
    ]],
    ['Management', [
      ['approvals', 'Approvals', '\u2713'],
      ['team', 'Team', '\u{1F465}'],
      ['addshift', 'Add Shift', '\uFF0B'],
      ['reports', 'Reports', '\u{1F4CA}'],
      ['export', 'Export', '\u2B07']
    ], 'manager']
  ];

  function isMgr() { try { return (typeof ME !== 'undefined' && ME && ME.role === 'manager'); } catch (e) { return false; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function openPage(p) {
    var sb = document.getElementById('sb'); if (sb) sb.classList.remove('open');
    if (typeof window.go !== 'function') return;
    if (p === 'dash' && isMgr() && document.getElementById('pg-mgrdash')) p = 'mgrdash';
    window.go(p);
    if (p === 'email') {
      var t = document.getElementById('pgt'); if (t) t.textContent = 'Email alerts';
      if (typeof window.loadEmailPage === 'function') { try { window.loadEmailPage(); } catch (e) {} }
    }
  }

  function build(box) {
    var html = '';
    SECTIONS.forEach(function (sec) {
      var items = sec[1], role = sec[2];
      if (role === 'manager' && !isMgr()) return;
      html += '<span class="nl">' + esc(sec[0]) + '</span>';
      items.forEach(function (x) {
        html += '<button class="ni" data-p="' + x[0] + '" type="button"><span class="nic">' + x[2] + '</span> ' + esc(x[1]) + '</button>';
      });
    });
    box.innerHTML = html;
    Array.prototype.forEach.call(box.querySelectorAll('button[data-p]'), function (b) {
      b.onclick = function () { openPage(b.getAttribute('data-p')); };
    });
  }

  function enforce() {
    var nav = document.querySelector('#sb .nav');
    if (!nav) return;
    var box = document.getElementById(KEY);
    if (!box) {
      box = document.createElement('div');
      box.id = KEY;
      nav.insertBefore(box, nav.firstChild);
    }
    if (box.dataset.role !== (isMgr() ? 'manager' : 'employee') || !box.children.length) {
      box.dataset.role = isMgr() ? 'manager' : 'employee';
      build(box);
    }
    /* every other nav child stays hidden: the list above is the whole menu */
    Array.prototype.forEach.call(nav.children, function (el) {
      if (el.id === KEY) return;
      if (el.style.display !== 'none') el.style.display = 'none';
    });
    /* other scripts hide drawer buttons by page id; the list above owns its own */
    Array.prototype.forEach.call(box.querySelectorAll('button[data-p]'), function (b) {
      if (b.style.display === 'none') b.style.display = '';
    });
    /* keep the current page marked */
    var cur = document.querySelector('.pg.on');
    var p = cur && cur.id ? cur.id.replace(/^pg-/, '') : 'dash';
    Array.prototype.forEach.call(box.querySelectorAll('button[data-p]'), function (b) {
      var on = b.getAttribute('data-p') === p || (p === 'mgrdash' && b.getAttribute('data-p') === 'dash');
      b.classList.toggle('on', !!on);
    });
  }

  function start() {
    enforce();
    var nav = document.querySelector('#sb .nav');
    if (nav && window.MutationObserver) new MutationObserver(function () { enforce(); }).observe(nav, { childList: true, subtree: true });
    window.__systoMenu = setInterval(enforce, 900);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(start, 1500); });
  else setTimeout(start, 1500);
})();
/* ── Demo preview: menu v2 (his six sections) + Dashboard as the aggregate ──
   21 Dec 2026. Demo accounts only. Same look, no new screen. Real accounts untouched. */
(function () {
  function demo() { try { return localStorage.getItem('nc_token') === 'demo'; } catch (e) { return false; } }
  if (window.__systoMenu2) return;
  window.__systoMenu2 = true;

  var SECTIONS = [
    ['', [['dash', 'Dashboard', '\u229E']]],
    ['Shift', [['live', 'Live board', '\u{1F7E2}'], ['notes', 'Shift Notes', '\u{1F4CB}'], ['incidents', 'Weekly incidents', '\u26A0'], ['brk', 'Break Timer', '\u2615']]],
    ['Team', [['teamroster', 'Team schedule', '\u{1F5D3}'], ['team', 'Team directory', '\u{1F465}'], ['addshift', 'Add Shift', '\uFF0B', 'manager']]],
    ['My week', [['shifts', 'My week', '\u{1F4C5}'], ['planner', 'Weekly Planner', '\u{1F5D3}']]],
    ['Swap', [['swaps', 'Swap', '\u21C4'], ['cover', 'Find cover', '\u{1F50E}'], ['partial', 'Partial swaps', '\u2194']]],
    ['Record', [['history', 'My History', '\u25F7'], ['reports', 'Reports', '\u{1F4CA}', 'manager'], ['export', 'Export', '\u2B07', 'manager']]],
    ['Settings', [['settings', 'Settings', '\u2699'], ['email', 'Email alerts', '\u2709'], ['gcal', 'Google Calendar', '\u{1F4C6}'], ['approvals', 'Approvals', '\u2713', 'manager']]],
    ['', [['bday', 'Birthdays', '\u{1F382}']]]
  ];

  function isMgr() { try { return (typeof ME !== 'undefined' && ME && ME.role === 'manager'); } catch (e) { return false; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function api(path) {
    var h = { 'Content-Type': 'application/json' };
    var t = localStorage.getItem('nc_token'); if (t) h.Authorization = 'Bearer ' + t;
    return fetch('/api' + path, { headers: h }).then(function (r) { return r.json(); }).catch(function () { return null; });
  }
  function openPage(p) {
    var sb = document.getElementById('sb'); if (sb) sb.classList.remove('open');
    if (typeof window.go !== 'function') return;
    window.go(p);
    if (p === 'email') {
      var t = document.getElementById('pgt'); if (t) t.textContent = 'Email alerts';
      if (typeof window.loadEmailPage === 'function') { try { window.loadEmailPage(); } catch (e) {} }
    }
  }
  function buildMenu(box) {
    var html = '';
    SECTIONS.forEach(function (sec) {
      if (sec[0]) html += '<span class="nl">' + esc(sec[0]) + '</span>';
      sec[1].forEach(function (x) {
        if (x[3] === 'manager' && !isMgr()) return;
        html += '<button class="ni" data-p="' + x[0] + '" type="button"><span class="nic">' + x[2] + '</span> ' + esc(x[1]) + '</button>';
      });
    });
    box.innerHTML = html;
    Array.prototype.forEach.call(box.querySelectorAll('button[data-p]'), function (b) {
      b.onclick = function () { openPage(b.getAttribute('data-p')); };
    });
  }

  var DASH_ID = 'systo-dash-agg';
  function d10(x) {
    if (x == null) return '';
    var d = (x instanceof Date) ? x : new Date(x);
    if (!isNaN(d.getTime())) return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    return String(x).slice(0, 10);
  }
  function isoOf(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function rowHTML(title, sub, to) {
    return '<div class="ri" style="cursor:pointer" onclick="go(\'' + to + '\')"><div class="rii"><div class="rin">' + esc(title) + '</div><div class="ris">' + esc(sub || '') + '</div></div></div>';
  }

  async function renderDash() {
    var host = document.getElementById('pg-dash');
    if (!host) return;
    var box = document.getElementById(DASH_ID);
    if (!box) {
      box = document.createElement('div');
      box.id = DASH_ID;
      box.style.marginTop = '4px';
      var anchor = host.querySelector('.sts');
      if (anchor) host.insertBefore(box, anchor); else host.appendChild(box);
    }
    var mine = (typeof MY_SH !== 'undefined' && MY_SH) ? MY_SH : [];
    var swaps = ((typeof SWAPS !== 'undefined' && SWAPS) || []).concat((typeof extraSwaps !== 'undefined' && extraSwaps) || []);
    var today = isoOf(new Date());
    var now = new Date();
    var sun = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
    var sat = new Date(sun.getFullYear(), sun.getMonth(), sun.getDate() + 6);
    var wStart = isoOf(sun), wEnd = isoOf(sat);
    var todayShift = mine.filter(function (s) { return d10(s.date) === today && s.st !== 'Off'; })[0];
    var week = mine.filter(function (s) { var d = d10(s.date); return d >= wStart && d <= wEnd && s.st !== 'Off' && s.st !== 'AnnualLeave' && s.st !== 'SickLeave'; });
    var next = mine.filter(function (s) { return d10(s.date) > today && s.st !== 'Off'; }).sort(function (a, b) { return d10(a.date) < d10(b.date) ? -1 : 1; })[0];
    var openTeam = swaps.filter(function (s) { return s.status === 'Open'; }).length;
    var leader = '';
    try {
      var live = await api('/ops/live');
      var ls = (live && live.shifts) || [];
      var ms = Date.now();
      var cur = ls.filter(function (s) { return s.start <= ms && s.end >= ms; })[0] || ls[0];
      if (cur) leader = (cur.leader && cur.leader.name) || '';
    } catch (e) {}
    var bdMonth = [];
    try {
      var bd = await api('/users/birthdays');
      bdMonth = ((bd && bd.birthdays) || []).filter(function (x) { var raw = x.date || x.birthDate || x.dob; var d = raw ? new Date(raw) : null; return d && !isNaN(d) && d.getMonth() === now.getMonth(); });
    } catch (e) {}

    var html = '<div class="card"><div class="ch"><span class="ct">Today at a glance</span><button class="btn btn-sm" onclick="go(\'shifts\')">My week</button></div>';
    if (todayShift) {
      html += '<div class="ri"><div class="rii"><div class="rin">Your shift: ' + esc(todayShift.s + ' \u2013 ' + todayShift.e) + '</div><div class="ris">' + esc((todayShift.t || '') + ' \u00b7 ' + (todayShift.dept || '')) + '</div></div><span class="badge bg">' + esc(todayShift.st || 'Confirmed') + '</span></div>';
      if (leader) html += rowHTML('Shift leader: ' + leader, 'Live board', 'live');
    } else {
      html += '<div class="ri"><div class="rii"><div class="rin">No shift today</div><div class="ris">' + week.length + ' shift' + (week.length === 1 ? '' : 's') + ' this week</div></div></div>';
    }
    if (next) html += '<div class="ri"><div class="rii"><div class="rin">Next shift: ' + esc(d10(next.date)) + ' \u00b7 ' + esc(next.s + '\u2013' + next.e) + '</div><div class="ris">' + esc(next.t || '') + '</div></div></div>';
    html += rowHTML(openTeam + ' swap request' + (openTeam === 1 ? '' : 's') + ' open for you', 'Swap', 'swaps');
    html += rowHTML(bdMonth.length + ' birthday' + (bdMonth.length === 1 ? '' : 's') + ' this month', bdMonth.slice(0, 2).map(function (x) { return x.name; }).join(', ') || 'Birthdays', 'bday');
    html += '</div>';

    box.innerHTML = html;
  }

  function enforce() {
    var nav = document.querySelector('#sb .nav');
    if (!nav) return;
    var box = document.getElementById('systo-menu-v2');
    if (!box) { box = document.createElement('div'); box.id = 'systo-menu-v2'; nav.insertBefore(box, nav.firstChild); }
    if (box.dataset.role !== (isMgr() ? 'manager' : 'employee') || !box.children.length) {
      box.dataset.role = isMgr() ? 'manager' : 'employee';
      buildMenu(box);
    }
    Array.prototype.forEach.call(box.querySelectorAll('button[data-p]'), function (b) { if (b.style.display === 'none') b.style.display = ''; });
    Array.prototype.forEach.call(nav.children, function (el) { if (el.id !== 'systo-menu-v2' && el.style.display !== 'none') el.style.display = 'none'; });
    var cur = document.querySelector('.pg.on');
    var p = cur && cur.id ? cur.id.replace(/^pg-/, '') : 'dash';
    Array.prototype.forEach.call(box.querySelectorAll('button[data-p]'), function (b) {
      var on = b.getAttribute('data-p') === p || (p === 'mgrdash' && b.getAttribute('data-p') === 'dash');
      b.classList.toggle('on', !!on);
    });
  }

  function start() {
    var oldBox = document.getElementById('systo-menu-v1'); if (oldBox) oldBox.remove();
    try { if (window.__systoMenu) clearInterval(window.__systoMenu); } catch (e) {}
    enforce();
    var nav = document.querySelector('#sb .nav');
    if (nav && window.MutationObserver) new MutationObserver(function () { enforce(); }).observe(nav, { childList: true, subtree: true });
    window.__systoMenu2Timer = setInterval(enforce, 900);
    if (typeof window.go === 'function' && !window.go.__systoDash) {
      var base = window.go;
      window.go = function (p) { var r = base(p); try { if (p === 'dash') setTimeout(renderDash, 150); } catch (e) {} return r; };
      window.go.__systoDash = true;
    }
    setTimeout(renderDash, 1200);
    setInterval(function () { var d = document.querySelector('.pg.on'); if (d && d.id === 'pg-dash') renderDash(); }, 15000);
  }

  function waitForDemo() {
    if (demo()) { setTimeout(start, 1500); return; }
    var n = 0;
    var t = setInterval(function () {
      n++;
      if (demo()) { clearInterval(t); setTimeout(start, 1500); }
      else if (n > 240) clearInterval(t);
    }, 500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', waitForDemo);
  else waitForDemo();
})();
/* ── Demo preview patch 3: the same "Today at a glance" card on the manager
   landing dashboard, so the first screen a manager sees carries their own day
   too. Same card, same look. Demo accounts only. 21 Dec 2026. */
(function () {
  if (window.__systoMenu3) return;
  window.__systoMenu3 = true;
  function demo() { try { return localStorage.getItem('nc_token') === 'demo'; } catch (e) { return false; } }
  var ID = 'systo-dash-agg-m';

  function fmtDate(iso) {
    var d = new Date(iso + 'T12:00:00');
    if (isNaN(d.getTime())) return iso;
    try { return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }); } catch (e) { return iso; }
  }
  function clean(card) {
    if (!card) return;
    Array.prototype.forEach.call(card.querySelectorAll('.rin'), function (el) {
      var t = el.textContent.replace(/\b(\d{4})-(\d{2})-(\d{2})\b/, function (m) { return fmtDate(m); });
      if (t !== el.textContent) el.textContent = t;
    });
    Array.prototype.forEach.call(card.querySelectorAll('.ris'), function (el) {
      var t = el.textContent.replace(/\s*\u00b7\s*$/, '').replace(/^\s*\u00b7\s*/, '');
      if (t !== el.textContent) el.textContent = t;
    });
  }
  function fixPill() {
    Array.prototype.forEach.call(document.querySelectorAll('.x-onnow .x-pill'), function (p) {
      if (/undefined/.test(p.textContent)) p.textContent = '0 people';
    });
  }
  function copyCard() {
    var src = document.getElementById('systo-dash-agg');
    var page = document.getElementById('pg-mgrdash');
    if (!src || !page) return;
    clean(src);
    var host = document.getElementById(ID);
    if (!host) {
      host = document.createElement('div');
      host.id = ID;
      host.style.marginTop = '4px';
      var anchor = page.querySelector('.x-onnow');
      var ph = page.querySelector('.ph');
      if (anchor) page.insertBefore(host, anchor);
      else if (ph && ph.nextSibling) page.insertBefore(host, ph.nextSibling);
      else page.appendChild(host);
    }
    var h = src.innerHTML;
    if (host.getAttribute('data-h') !== h) {
      host.innerHTML = h;
      host.setAttribute('data-h', h);
      clean(host);
    }
  }
  function tick() { if (!demo()) return; copyCard(); fixPill(); }
  setTimeout(tick, 2200);
  setInterval(tick, 1500);
})();
/* ── Demo preview patch 4: the four picks from the menu drawing, and one light
   colour per section. Demo accounts only. 21 Dec 2026.
   Picks applied: Weekly Planner keeps its own screen under My week; Find cover
   and Partial swaps leave the sidebar and live inside Swap only; Export and the
   Reports card both stay. Nothing else moves. */
(function () {
  if (window.__systoMenu4) return;
  window.__systoMenu4 = true;
  function demo() { try { return localStorage.getItem('nc_token') === 'demo'; } catch (e) { return false; } }

  var COL = {
    'Shift': '#6ed0bf',
    'Team': '#8fb9e8',
    'My week': '#b3a6f2',
    'Swap': '#f2c66d',
    'Record': '#9ed7a6',
    'Settings': '#b9c3d1'
  };

  function styleLabels(box) {
    Array.prototype.forEach.call(box.querySelectorAll('.nl'), function (el) {
      var k = el.textContent.trim();
      var c = COL[k];
      if (!c || el.getAttribute('data-c') === c) return;
      el.setAttribute('data-c', c);
      el.style.color = c;
      el.style.borderLeft = '2px solid ' + c;
      el.style.paddingLeft = '7px';
      el.style.marginLeft = '1px';
    });
  }

  function dropItems(box) {
    Array.prototype.forEach.call(box.querySelectorAll('button[data-p="cover"],button[data-p="partial"]'), function (b) {
      b.remove();
    });
  }

  /* The two screens still exist; they are now opened from inside Swap. */
  function swapLinks() {
    var page = document.getElementById('pg-swaps');
    if (!page || page.querySelector('.systo-swap-links')) return;
    var row = document.createElement('div');
    row.className = 'systo-swap-links';
    row.style.cssText = 'display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:0 0 12px';
    row.innerHTML = '<span class="muted" style="font-size:12px">Also in Swap</span>' +
      '<button class="btn btn-sm" type="button" onclick="go(\'cover\')">\uD83D\uDD0E Find cover</button>' +
      '<button class="btn btn-sm" type="button" onclick="go(\'partial\')">\u2194 Partial swaps</button>';
    var flt = page.querySelector('.flt');
    if (flt) page.insertBefore(row, flt); else page.appendChild(row);
  }

  function apply() {
    if (!demo()) return;
    var box = document.getElementById('systo-menu-v2');
    if (box) { dropItems(box); styleLabels(box); }
    swapLinks();
  }
  setInterval(apply, 800);
  setTimeout(apply, 1000);
})();
/* ── Demo preview patch 5: keep the old drawer from flashing back over the new
   menu. Demo accounts only. 21 Dec 2026. */
(function () {
  if (window.__systoMenu5) return;
  window.__systoMenu5 = true;
  function demo() { try { return localStorage.getItem('nc_token') === 'demo'; } catch (e) { return false; } }
  function hideForeign() {
    if (!demo()) return;
    var nav = document.querySelector('#sb .nav');
    if (!nav) return;
    Array.prototype.forEach.call(nav.children, function (el) {
      if (el.id === 'systo-menu-v2') return;
      if (el.style.display !== 'none') el.style.display = 'none';
    });
  }
  setInterval(hideForeign, 300);
  var nav = document.querySelector('#sb .nav');
  if (nav && window.MutationObserver) new MutationObserver(hideForeign).observe(nav, { childList: true, subtree: false });
  setTimeout(hideForeign, 300);
})();
/* ── Demo preview patch 6: put the two Swap entry points at the top of the
   visible Swap screen (the old list sits hidden behind the new one).
   Demo accounts only. 21 Dec 2026. */
(function () {
  if (window.__systoMenu6) return;
  window.__systoMenu6 = true;
  function demo() { try { return localStorage.getItem('nc_token') === 'demo'; } catch (e) { return false; } }
  function place() {
    if (!demo()) return;
    var page = document.getElementById('pg-swaps');
    if (!page) return;
    var row = page.querySelector('.systo-swap-links');
    if (!row) {
      row = document.createElement('div');
      row.className = 'systo-swap-links';
      row.style.cssText = 'display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:2px 0 12px';
      row.innerHTML = '<span class="muted" style="font-size:12px">Also in Swap</span>' +
        '<button class="btn btn-sm" type="button" onclick="go(\'cover\')">\uD83D\uDD0E Find cover</button>' +
        '<button class="btn btn-sm" type="button" onclick="go(\'partial\')">\u2194 Partial swaps</button>';
    }
    var top = page.querySelector('#v3-swap') || page.firstElementChild;
    if (top && row.nextElementSibling !== top) page.insertBefore(row, top);
    else if (!top && row.parentElement !== page) page.appendChild(row);
  }
  setInterval(place, 600);
  setTimeout(place, 600);
})();
/* ── Demo preview patch 7: the Swap entry-point row must be a SECTION, because
   the Swap screen hides stray DIV children of the page. Demo accounts only. */
(function () {
  if (window.__systoMenu7) return;
  window.__systoMenu7 = true;
  function demo() { try { return localStorage.getItem('nc_token') === 'demo'; } catch (e) { return false; } }
  function place() {
    if (!demo()) return;
    var page = document.getElementById('pg-swaps');
    if (!page) return;
    var row = page.querySelector('.systo-swap-links');
    if (row && row.tagName === 'DIV') { row.remove(); row = null; }
    if (!row) {
      row = document.createElement('section');
      row.className = 'systo-swap-links';
      row.style.cssText = 'display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:0 0 12px';
      row.innerHTML = '<span class="muted" style="font-size:12px">Also in Swap</span>' +
        '<button class="btn btn-sm" type="button" onclick="go(\'cover\')">\uD83D\uDD0E Find cover</button>' +
        '<button class="btn btn-sm" type="button" onclick="go(\'partial\')">\u2194 Partial swaps</button>';
      var top = page.querySelector('#v3-swap') || page.firstElementChild;
      if (top) page.insertBefore(row, top); else page.appendChild(row);
    }
    if (row.style.display !== 'flex') row.style.display = 'flex';
  }
  setInterval(place, 600);
  setTimeout(place, 600);
})();
/* ── Demo preview patch 8: keep the phone tab bar still. The app re-creates it
   every 1.5s and prunes its items on every navigation, so it disappeared and
   came back and its items shifted. We keep the same node and put it back only
   while the app is on screen. Demo accounts only. 21 Dec 2026. */
(function () {
  if (window.__systoStab) return;
  window.__systoStab = true;
  var ref = null;
  function appOn() {
    var a = document.getElementById('app'), ls = document.getElementById('ls');
    return !!a && a.style.display !== 'none' && (!ls || ls.style.display === 'none');
  }
  function keep() {
    var t = document.getElementById('v3-tabs');
    if (t) { ref = t; return; }
    if (ref && appOn() && document.body) document.body.appendChild(ref);
  }
  setInterval(keep, 400);
  try { new MutationObserver(keep).observe(document.body, { childList: true }); } catch (e) {}
  setTimeout(keep, 400);
})();
/* ── Demo preview patch 9: reloading the demo must not log you out. On reload
   the app asks the real API with the demo token, gets a 401 and wipes it, so the
   screen falls back to the login list. We keep the demo token alive and restore
   it, and a real logout still clears it. Demo accounts only. 21 Dec 2026. */
(function () {
  if (window.__systoSession) return;
  window.__systoSession = true;
  try {
    var S = Storage.prototype;
    if (!S.__systoRm) {
      var rm = S.removeItem;
      S.removeItem = function (k) {
        try { if (k === 'nc_token' && this.getItem('nc_demo') === '1') return; } catch (e) {}
        return rm.call(this, k);
      };
      S.__systoRm = true;
    }
  } catch (e) {}
  function flag() {
    try {
      if (localStorage.getItem('nc_token') === 'demo') localStorage.setItem('nc_demo', '1');
      else if (!localStorage.getItem('nc_token') && localStorage.getItem('nc_demo') === '1') localStorage.setItem('nc_token', 'demo');
    } catch (e) {}
  }
  flag();
  setInterval(flag, 700);
  document.addEventListener('click', flag, true);
  /* A real sign-out must still sign out. */
  var tries = 0;
  var t = setInterval(function () {
    tries++;
    if (typeof window.logout === 'function' && !window.logout.__systoOut) {
      var base = window.logout;
      window.logout = function () { try { localStorage.removeItem('nc_demo'); } catch (e) {} return base.apply(window, arguments); };
      window.logout.__systoOut = true;
      clearInterval(t);
    }
    if (tries > 40) clearInterval(t);
  }, 500);
})();
/* ── Demo preview patch 10: if a reload lands on the login list while the demo
   token is still there, walk straight back into the same demo user. The app's
   own restore runs 60ms after parse, before the login screen is laid out, so it
   often misses. Demo accounts only. 21 Dec 2026. */
(function () {
  if (window.__systoResume) return;
  window.__systoResume = true;
  var tries = 0;
  var t = setInterval(function () {
    tries++;
    try {
      if (localStorage.getItem('nc_token') !== 'demo') { if (tries > 20) clearInterval(t); return; }
      var ls = document.getElementById('ls');
      var app = document.getElementById('app');
      var onLogin = ls && getComputedStyle(ls).display !== 'none';
      var appOff = !app || getComputedStyle(app).display === 'none';
      if (onLogin && appOff && typeof window.loginAs === 'function' && !window.__systoResuming) {
        window.__systoResuming = true;
        var pick = null;
        try { pick = JSON.parse(localStorage.getItem('nc_demo_user') || 'null'); } catch (e) {}
        window.loginAs(pick || 'u2');
      }
    } catch (e) {}
    if (tries > 16) clearInterval(t);
  }, 700);
})();
/* ── Demo preview patch 11: make every item in the new left menu take a tap.
   The section labels stop swallowing taps, the drawer sits above the phone tab
   bar so its last items are not covered, and each item answers to a tap as well
   as a click. Demo accounts only. 21 Dec 2026. */
(function () {
  if (window.__systoTap) return;
  window.__systoTap = true;
  function demo() { try { return localStorage.getItem('nc_token') === 'demo'; } catch (e) { return false; } }
  var css = document.createElement('style');
  css.id = 'systo-tap-css';
  css.textContent = [
    '#systo-menu-v2 .nl{pointer-events:none}',
    '#systo-menu-v2 button[data-p]{touch-action:manipulation;cursor:pointer;width:100%;text-align:left}',
    '#sb.open{z-index:1200}',
    '@media(max-width:768px){#sb .nav{padding-bottom:76px}}'
  ].join('\n');
  if (!document.getElementById('systo-tap-css')) document.head.appendChild(css);
  function wire() {
    if (!demo()) return;
    var box = document.getElementById('systo-menu-v2');
    if (!box) return;
    Array.prototype.forEach.call(box.querySelectorAll('button[data-p]'), function (b) {
      if (b.__systoTapWired) return;
      b.__systoTapWired = true;
      var p = b.getAttribute('data-p');
      var fire = function (e) {
        if (e && e.cancelable) e.preventDefault();
        var sb = document.getElementById('sb');
        if (sb) sb.classList.remove('open');
        if (typeof window.go === 'function') window.go(p);
      };
      b.addEventListener('click', fire, true);
      b.addEventListener('touchend', fire, { passive: false });
    });
  }
  setInterval(wire, 500);
  setTimeout(wire, 500);
})();
/* ── Demo preview patch 12: the old lists must never come back into the drawer.
   The app's own drawer code re-shows #ne and #nm on every redraw, which put a
   second, partly unwired list under the new menu. A stylesheet rule beats that,
   so the sidebar holds one list only. Demo accounts only. 21 Dec 2026. */
(function () {
  if (window.__systoOneList) return;
  window.__systoOneList = true;
  var css = document.createElement('style');
  css.id = 'systo-one-list';
  css.textContent = [
    '#sb .nav #ne, #sb .nav #nm, #sb .nav #v3-sbquick, #sb .nav #v3-morebox{display:none !important}',
    '#sb .nav > *:not(#systo-menu-v2){display:none !important}'
  ].join('\n');
  if (!document.getElementById('systo-one-list')) document.head.appendChild(css);
})();
/* ── Demo preview patch 13: the first-run tour was covering the whole phone
   screen (a full-screen overlay at z-index 9999 with Skip/Next), so every tap
   on the menu landed on the tour instead of the app. In the demo the tour never
   records that it was seen, so it came back on every load. It is switched off
   here. Demo accounts only. 21 Dec 2026. */
(function () {
  if (window.__systoNoTour) return;
  window.__systoNoTour = true;
  function demo() { try { return localStorage.getItem('nc_token') === 'demo'; } catch (e) { return false; } }
  var css = document.createElement('style');
  css.id = 'systo-no-tour';
  css.textContent = '.systo-demo .x-tour{display:none !important}';
  if (!document.getElementById('systo-no-tour')) document.head.appendChild(css);
  function off() {
    if (!demo()) return;
    try { document.body.classList.add('systo-demo'); } catch (e) {}
    Array.prototype.forEach.call(document.querySelectorAll('.x-tour'), function (t) { t.remove(); });
  }
  off();
  setInterval(off, 600);
  try { new MutationObserver(off).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
})();
/* ── Demo preview patch 14: navigate on the press itself. On a phone the app
   redraws the drawer while a finger is down, and a tap that straddles a redraw
   never becomes a click, so the item looked dead. The menu now acts on
   pointerdown/touchstart, which always arrives. Demo accounts only. */
(function () {
  if (window.__systoPress) return;
  window.__systoPress = true;
  function demo() { try { return localStorage.getItem('nc_token') === 'demo'; } catch (e) { return false; } }
  var last = 0;
  function goOnce(p) {
    var now = Date.now();
    if (now - last < 400) return;
    last = now;
    var sb = document.getElementById('sb');
    if (sb) sb.classList.remove('open');
    if (typeof window.go === 'function') window.go(p);
  }
  function wire() {
    if (!demo()) return;
    var box = document.getElementById('systo-menu-v2');
    if (!box) return;
    Array.prototype.forEach.call(box.querySelectorAll('button[data-p]'), function (b) {
      if (b.__systoPressWired) return;
      b.__systoPressWired = true;
      var p = b.getAttribute('data-p');
      b.addEventListener('pointerdown', function (e) { if (e.cancelable) e.preventDefault(); goOnce(p); }, { passive: false });
      b.addEventListener('touchstart', function (e) { if (e.cancelable) e.preventDefault(); goOnce(p); }, { passive: false });
    });
  }
  setInterval(wire, 400);
  setTimeout(wire, 400);
})();
/* ── Demo preview patch 15: never let a 401 sign the demo user out. Any call
   that slips past the demo data layer reaches the real API with the demo token,
   comes back 401 "Invalid or expired token", and the app wipes the session and
   reloads to the login screen in the middle of using it. For a demo session we
   answer those calls with a harmless empty success instead. Demo accounts only.
   21 Dec 2026. */
(function () {
  if (window.__systo401) return;
  window.__systo401 = true;
  var prev = window.fetch;
  if (typeof prev !== 'function') return;
  window.fetch = async function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) || '';
    var isDemo = false;
    try { isDemo = localStorage.getItem('nc_token') === 'demo'; } catch (e) {}
    var res = await prev.apply(this, arguments);
    if (isDemo && url.indexOf('/api/') >= 0 && res && res.status === 401) {
      try {
        return new Response(JSON.stringify({ success: true }), { status: 200, headers: { 'Content-Type': 'application/json' } });
      } catch (e) { return res; }
    }
    return res;
  };
})();
/* ── Demo preview patch 16: only the screen you are on is marked in the menu.
   The app marks its own drawer buttons and could leave a second row looking
   selected. Demo accounts only. 21 Dec 2026. */
(function () {
  if (window.__systoMark) return;
  window.__systoMark = true;
  function demo() { try { return localStorage.getItem('nc_token') === 'demo'; } catch (e) { return false; } }
  function fix() {
    if (!demo()) return;
    var box = document.getElementById('systo-menu-v2');
    if (!box) return;
    var cur = (document.querySelector('.pg.on') || {}).id;
    var p = cur ? cur.replace(/^pg-/, '') : 'dash';
    if (p === 'mgrdash') p = 'dash';
    Array.prototype.forEach.call(box.querySelectorAll('button[data-p]'), function (b) {
      var on = b.getAttribute('data-p') === p;
      if (b.classList.contains('on') !== on) b.classList.toggle('on', on);
    });
  }
  setInterval(fix, 300);
  setTimeout(fix, 300);
})();
/* ── Demo preview patch 17. Two things.
   1. The Swap screen's market list never rendered: the section that hosts it is
      built without its heading and paragraph, and the market loader writes to
      those two first, throws "Cannot set properties of null", and never reaches
      the list. The heading and paragraph are put back (hidden) so the loader
      completes and the cards render.
   2. No storage clear may drop a demo session.
   Demo accounts only. 21 Dec 2026. */
(function () {
  if (window.__systoHost) return;
  window.__systoHost = true;
  function demo() { try { return localStorage.getItem('nc_token') === 'demo'; } catch (e) { return false; } }

  try {
    var S = Storage.prototype;
    if (!S.__systoClear) {
      var clr = S.clear;
      S.clear = function () {
        var keepT = null, keepD = null;
        try { if (this.getItem('nc_demo') === '1') { keepT = this.getItem('nc_token'); keepD = '1'; } } catch (e) {}
        var r = clr.call(this);
        try { if (keepD === '1') { this.setItem('nc_demo', '1'); if (keepT) this.setItem('nc_token', keepT); } } catch (e) {}
        return r;
      };
      S.__systoClear = true;
    }
  } catch (e) {}

  function ensure() {
    if (!demo()) return;
    var root = document.getElementById('shift-market');
    if (!root) return;
    var h = root.querySelector('h3');
    if (!h) {
      h = document.createElement('h3');
      h.textContent = 'Swap';
      h.style.display = 'none';
      root.insertBefore(h, root.firstChild);
    }
    if (!root.querySelector('p')) {
      var p = document.createElement('p');
      p.style.display = 'none';
      if (h.nextSibling) root.insertBefore(p, h.nextSibling); else root.appendChild(p);
    }
  }
  setInterval(ensure, 400);
  setTimeout(ensure, 400);
})();

/* demo copy only: this host has no backend, so in demo mode never touch the network. */
(function () {
  if (window.__systoNoNet) return;
  window.__systoNoNet = true;
  var prev = window.fetch;
  if (typeof prev !== 'function') return;
  window.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) || '';
    var demo = false;
    try { demo = localStorage.getItem('nc_token') === 'demo'; } catch (e) {}
    if (demo && url.indexOf('/api/') >= 0) {
      return Promise.resolve(new Response(JSON.stringify({ success: true, data: [] }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    }
    return prev.apply(this, arguments);
  };
})();

