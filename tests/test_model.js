// Smoke test: the model runs five years under several plans without NaN or a broken budget.
const M = require('../build/model.js');
let fail = 0;
const check = (name, cond) => { if (!cond) { console.error('FAIL', name); fail++; } };
function run(name, setup, events) {
  const s = M.newGame({ seed: 7 }); if (setup) setup(s);
  for (let i = 0; i < 20; i++) M.step(s, { events });
  const end = s.hist[s.hist.length - 1];
  const bad = Object.entries(end).filter(([k, v]) => typeof v === 'number' && !isFinite(v)).map(([k]) => k);
  check(name + ': no NaN (' + bad.join(',') + ')', bad.length === 0);
  check(name + ': revenue plausible', end.rev > 90 && end.rev < 250);
  check(name + ': population plausible', end.pop > 7e6 && end.pop < 1e7);
  console.log(name.padEnd(12), 'support', end.support.toFixed(1), 'deficit', end.deficit.toFixed(1), 'shortage', Math.round(end.shortage));
}
run('status quo', null, false);
run('with events', null, true);
run('ambitious', s => { Object.assign(s.pol, { housing: 'h3', energy: 'e1', care: 'c1', method: 'p3' }); Object.assign(s.plan.cap, { build: 4, storage: 0.6, eff: 0.6, coast: 1, cool: 0.3 }); }, true);
// Council: deals, 2029 seats, charter commission
{
  const g = (prim, sup) => { const s = M.newGame({ seed: 3 }); M.cnOf(s).prim = prim; for (let i = 0; i < 13; i++) { s.support = sup; M.step(s, { events: false }); } return s; };
  const lo = g('none', 35), hi = g('none', 62), hiP = g('broad', 62);
  check('council: seats always sum to 51', [lo, hi, hiP].every(s => s.cn.seats.prog + s.cn.seats.main + s.cn.seats.cs === 51));
  check('council: popular mayor gains Progressive seats in 2029', hi.cn.seats.prog > 24 && lo.cn.seats.prog < 24);
  check('council: primary campaign adds seats', hiP.cn.seats.prog > hi.cn.seats.prog);
  const s = M.newGame({ seed: 3 }); s.mode = 'real'; const e2 = M.LAWS.find(l => l.id === 'energy').opts.find(o => o.id === 'e2'), q = M.dealQuote(s, e2);
  check('council: near-miss law can be bought', q && q.cost > 0 && q.votes <= M.DEAL_MAX);
  const r0 = s.b.exp; M.makeDeal(s, 'energy', 'e2'); check('council: deal puts law in force and costs money', s.pol.energy === 'e2' && M.dealCost(s) > 0.2);
  const c = M.newGame({ seed: 3 }); c.mode = 'real'; c.support = 60; M.startCRC(c, 'method', 'p3'); for (let i = 0; i < 4; i++) { c.support = 60; M.step(c, { events: false }); }
  check('council: charter amendment passes with popular mayor', c.pol.method === 'p3' && c.cn.crcLog[0].res === 'passed');
}
// Real-world machinery (Dec 2026): Rent Guidelines Board, budget talks, Washington, hiring
{
  const s = M.newGame({ seed: 5 });
  check('rgb: game starts with the 2026 rent freeze in force', s.pol.housing === 'h1' && s.rgb.want === 'h1');
  s.rgb.want = 'h0'; for (let i = 0; i < 4; i++) { M.step(s, { events: false }); while (s.decision) M.applyDecision(s, s.decision.id, s.decision.def || 'r3'); }
  check('rgb: freeze ends only with October leases after the June vote', s.pol.housing === 'h0' && s.rgb.log.length === 1);
  const b = M.newGame({ seed: 5 }); M.step(b, { events: true });
  const kinds = []; let d = b.decision; if (d) kinds.push(d.kind || 'contract'); (b.decQ || []).forEach(x => kinds.push(x.kind || 'contract'));
  check('budget: Council talks open after the preliminary budget', kinds.includes('budget'));
  while (b.decision && b.decision.kind !== 'budget') M.applyDecision(b, b.decision.id, b.decision.def || 'r3');
  M.applyDecision(b, b.decision.id, 'full'); check('budget: funding the Council list costs money in the fiscal year', b.bud.cost > 0 && b.bud.fy === 2028);
  const f = M.newGame({ seed: 5 }); M.pushDecision(f, { kind: 'fed', id: 'bus', def: 'pay', t: 'x', d: 'x', opts: M.FED_OPTS });
  M.applyDecision(f, 'bus', 'sue'); check('fed: suing freezes the money while the case runs', M.fedHeld(f) > 0 && f.fed.cases.length === 1 && !f.decision);
  const g = M.newGame({ seed: 5 }); g.pol.transit = 't1'; M.pushDecision(g, { kind: 'fed', id: 'bus', def: 'pay', t: 'x', d: 'x', opts: M.FED_OPTS });
  M.applyDecision(g, 'bus', 'comply'); check('fed: giving in brings back bus fares', g.pol.transit === 't0' && M.fedHeld(g) === 0);
  const h = M.newGame({ seed: 5 }); h.pol.hiring = 'hr2'; for (let i = 0; i < 8; i++) M.step(h, { events: false });
  check('hiring: a freeze saves money and leaves jobs empty', h.hr.save > 0.5 && h.hr.vac > 0.08);
}
// Second round: opinion by group, Albany, MTA, enforcement, news
{
  const s = M.newGame({ seed: 7 });
  check('opinion: groups add up to the 2025 result', Math.abs(M.voteShare(s) - 50.4) < 0.05);
  check('opinion: Staten Island starts far below Brooklyn', M.borSupport(s, 'SI') < 35 && M.borSupport(s, 'BK') > 55);
  const a = M.alParts(s, 'tax'); s.al.inBud.tax = true; const b = M.alParts(s, 'tax');
  check('albany: the Governor backing a request makes it far likelier', b.G > a.G * 2);
  s.taxPending = { tx: JSON.parse(JSON.stringify(s.tax)) }; s.taxPending.tx.pit[3] += 0.5;
  M.pushDecision(s, { kind: 'albany', id: 'tax', def: 'wait', t: 'x', d: 'x', opts: [{ id: 'trade' }, { id: 'wait' }, { id: 'drop' }] });
  const g0 = s.al.gov; M.applyDecision(s, 'tax', 'trade');
  check('albany: taking the Governor\'s deal passes the request and warms her', !s.taxPending && s.al.gov > g0);
  const m = M.newGame({ seed: 7 }); for (let i = 0; i < 9; i++) M.step(m, { events: false });
  check('mta: two scheduled fare increases by 2029', m.mta.fare > 3.15);
}
const mc = M.monteCarlo(M.newGame(), 10);
check('monte carlo', mc.ends.length === 10);
// round 3: food, transit projects, programs
{ const s = M.newGame({ seed: 5 }); s.mode = 'real';
  check('grocery pilot in force at start', s.pol.food === 'f1');
  let opened = null, snapAsked = false;
  for (let i = 0; i < 6; i++) { M.step(s, { events: true }); if (s.f.stores > 0 && opened == null) opened = s.year * 10 + s.q; while (s.decision) { if (s.decision.kind === 'snap') snapAsked = true; M.applyDecision(s, s.decision.id, s.decision.def || 'r3'); } }
  check('first city store opens by Q1 2028', opened != null && opened <= 20281);
  check('SNAP pass-through decided in 2027', s.snap.pass != null);
  check('SNAP decision asked when the State passes costs on', s.snap.pass === 0 || snapAsked);
  check('programs cost money', (() => { const a = M.newGame({ seed: 5 }); a.plan.prog = { beds: 0.2 }; M.step(a, { events: false }); const b = M.newGame({ seed: 5 }); M.step(b, { events: false }); return a.b.expParts['New programs (laws, care, training)'] > b.b.expParts['New programs (laws, care, training)'] + 0.15; })());
  const t = M.newGame({ seed: 5 }); t.mode = 'sandbox'; M.tpPropose(t, 'sbs'); for (let i = 0; i < 12; i++) M.step(t, { events: false });
  check('bus routes open in sandbox within 3 years', t.tp.st.sbs.st === 'open');
  check('project cannot be proposed twice', M.tpPropose(t, 'sbs') === false);
}
console.log('live data generated', M.LIVE.generated, 'unemployment start', M.U0());
if (fail) { console.error(fail + ' checks failed'); process.exit(1); }
console.log('all model checks passed');
