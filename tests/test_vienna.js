// Vienna: sanity and direction checks (no events, same seed). Each lever should move its own indicator the expected way.
const M = require('../build/vienna_model.js');
let fail = 0; const chk = (ok, msg) => { if (!ok) fail++; console.log((ok ? 'ok  ' : 'FAIL') + ' ' + msg); };
// 1. status quo runs 20 quarters without NaN and stays plausible
{ const s = M.newGame({ seed: 3 }); for (let i = 0; i < 20; i++) M.step(s, { events: false });
  const h = s.hist[s.hist.length - 1], bad = Object.entries(h).filter(([k, v]) => typeof v === 'number' && !isFinite(v)).map(([k]) => k);
  chk(bad.length === 0, 'no NaN in history ' + bad.join(','));
  chk(h.pop > 2.0e6 && h.pop < 2.3e6, 'population 2031 ' + Math.round(h.pop));
  chk(h.unemp > 5 && h.unemp < 18, 'unemployment ' + h.unemp.toFixed(1));
  chk(h.support > 30 && h.support < 60, 'support ' + h.support.toFixed(1));
  chk(h.ghg > 2 && h.ghg < 5, 'emissions ' + h.ghg.toFixed(2));
  chk(h.rev > 18 && h.rev < 30, 'revenue €B ' + h.rev.toFixed(1)); }
// 2. with events, several seeds
for (const seed of [1, 2, 5]) { const s = M.newGame({ seed }); for (let i = 0; i < 20; i++) M.step(s, { events: true });
  const h = s.hist[s.hist.length - 1]; chk(Object.values(h).every(v => typeof v !== 'number' || isFinite(v)), 'seed ' + seed + ' with events finite'); }
// 3. directions
function end(setup) { const s = M.newGame({ seed: 11 }); s.mode = 'sandbox'; if (setup) setup(s); for (let i = 0; i < 20; i++) M.step(s, { events: false }); return s.hist[s.hist.length - 1]; }
const allSites = s => M.SITES.forEach(x => M.proposeSite(s, x.id));
const base = end();
const T = [
  ['build → shortage down', s => { allSites(s); s.plan.cap.build = 1.5; }, 'shortage', -1],
  ['renovation → emissions down', s => s.plan.cap.eff = 0.5, 'ghg', -1],
  ['wind → emissions down', s => s.plan.cap.wind = 0.5, 'ghg', -1],
  ['fleet → transport emissions down', s => s.plan.cap.fleet = 0.3, 'ghgT', -1],
  ['transit → commute down', s => s.plan.cap.transit = 0.5, 'commute', -1],
  ['gas phase-out → emissions down', s => s.pol.carbon = 'g2', 'ghg', -1],
  ['superblocks → transport emissions down', s => s.pol.streets = 'st2', 'ghgT', -1],
  ['allowance for all → fewer in homeless services', s => s.pol.vouchers = 'vo2', 'shelter', -1],
  ['cut allowance → more in homeless services', s => s.pol.vouchers = 'vo1', 'shelter', 1],
  ['eviction prevention → fewer in homeless services', s => s.plan.prog = { prevhb: 0.05 }, 'shelter', -1],
  ['low-threshold beds → fewer sleeping rough', s => s.plan.prog = { beds: 0.04 }, 'street', -1],
  ['social markets → less food insecurity', s => s.plan.prog = { efood: 0.03 }, 'insec', -1],
  ['free transit → more riders', s => s.pol.transit = 't2', 'rides', 1],
  ['kindergarten places → more coverage', s => s.plan.cap.care = 0.5, 'care', 1],
  ['prevention → fewer murders', s => s.plan.prevent = 0.3, 'murder', -1],
  ['treatment and housing first → smaller prison population', s => s.pol.drugs = 'x2', 'jail', -1],
  ['consumption rooms → fewer drug deaths', s => s.pol.drugs = 'x1', 'od', -1],
  ['no eviction into homelessness → fewer evictions', s => s.pol.evict = 'v2', 'evict', -1],
  ['audit → leak down', s => s.plan.audit = 0.08, 'leak', -1],
  ['loan-financed building → debt up', s => { allSites(s); s.plan.cap.build = 2.5; }, 'debt', 1],
  ['city toll → less car traffic', s => s.pol.road = 'r2', 'veh', -1],
  ['hospital beds → more beds per person', s => s.plan.cap.hosp = 0.3, 'beds1000', 1],
  ['ban tourist flats → fewer listings', s => s.pol.office = 'of1', 'offVac', -1],
  ['wealth tax → more avoidance', s => s.tax.mill = 1.5, 'avoidB', 1],
  ['hiring freeze → lower spending', s => s.pol.hiring = 'hr2', 'exp', -1],
];
for (const [n, f, k, dir] of T) { const e = end(f); const d = e[k] - base[k]; const ok = Math.sign(d) === dir && Math.abs(d) > 1e-9; chk(ok, n.padEnd(50) + k.padEnd(9) + (+base[k]).toFixed(3) + ' → ' + (+e[k]).toFixed(3)); }
if (fail) { console.error(fail + ' Vienna checks failed'); process.exit(1); }
console.log('all Vienna checks passed');
