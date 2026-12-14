{
const $ = (q, r = document) => r.querySelector(q);
const $$ = (q, r = document) => [...r.querySelectorAll(q)];
const esc = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KEY = 'planbureau-vienna-v1';
const SRCX = k => SOURCES[k] || ['Model assumption (no single source)', ''];
let S = null, undoStack = [], tab = 'overview', selKpi = 'shortage', mapLayer = 'pov', selBor = 'BX', mode = 'real', projCache = null, mcCache = null, showBand = false, solveRes = null, solving = false;

// ---------- formatting ----------
const n0 = v => Math.round(v).toLocaleString('en-US');
const k1 = v => Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : Math.abs(v) >= 1e4 ? Math.round(v / 1e3) + 'k' : n0(v);
const pct = (v, d = 1) => (+v).toFixed(d) + '%';
const bn = v => (v < 0 ? '−€' : '€') + (Math.abs(v) < 0.995 ? Math.round(Math.abs(v) * 1000) + 'M' : Math.abs(v).toFixed(2) + 'B');
const tLab = t => `Q${(t % 4) + 1} '${27 + Math.floor(t / 4)}`;

const KPIS = [
  { k: 'shortage', name: 'Housing shortage', f: k1, unit: 'homes', better: -1, goal: s => s.goals.shortage, gtxt: g => `goal ≤ ${k1(g)}` },
  { k: 'shelter', name: 'People in homeless services', f: k1, better: -1, goal: s => s.goals.shelter, gtxt: g => `goal ≤ ${k1(g)}` },
  { k: 'insec', name: 'Food insecure', f: v => pct(v), better: -1, goal: s => s.goals.insec, gtxt: g => `goal ≤ ${g}%` },
  { k: 'margin', name: 'Summer power margin', f: v => (v > 0 ? '+' : '') + n0(v) + ' MW', better: 1, goal: s => s.goals.margin, gtxt: g => `goal ≥ +${g} MW` },
  { k: 'ghg', name: 'Emissions (Mt CO₂e/yr)', f: v => v.toFixed(2), better: -1, goal: s => 4.0 * (1 - s.goals.ghg / 100), gtxt: g => `2030 target ≤ ${g.toFixed(1)}` },
  { k: 'unemp', name: 'Unemployment', f: v => pct(v), better: -1, goal: s => s.goals.unemp, gtxt: g => `goal ≤ ${g}%` },
  { k: 'life', name: 'Life expectancy', f: v => v.toFixed(2) + ' y', better: 1, goal: s => s.goals.life, gtxt: g => `goal ≥ ${g}` },
  { k: 'care', name: 'Kindergarten coverage, under-5s', f: v => pct(v, 0), better: 1, goal: s => s.goals.care, gtxt: g => `goal ≥ ${g}%` },
  { k: 'support', name: 'Public support', f: v => pct(v, 0), better: 1, goal: s => s.goals.support, gtxt: g => `goal ≥ ${g}%` },
  { k: 'deficit', name: 'Operating balance', f: v => bn(v) + '/yr', better: 1, goal: () => 0, gtxt: () => 'goal ≥ €0' },
  { k: 'vote', name: 'Projected SPÖ vote, 2030', f: v => pct(v, 1), better: 1 },
  { k: 'rent', name: 'Rent index (2027=100)', f: v => v.toFixed(1), better: -1 },
  { k: 'shoot', name: 'Violent crimes reported (rate/yr)', f: v => n0(v), better: -1 },
  { k: 'aides', name: 'Carers vs need', f: v => pct(v, 0), better: 1 },
  { k: 'gcp', name: 'Regional output (GRP)', f: v => '€' + v.toFixed(0) + 'B', better: 1 },
  { k: 'pop', name: 'Population', f: v => (v / 1e6).toFixed(3) + 'M', better: 1 },
  { k: 'breaks', name: 'Water main breaks (rate/yr)', f: v => n0(v), better: -1 },
  { k: 'divert', name: 'Waste diverted', f: v => pct(v), better: 1 },
  { k: 's65', name: 'Residents 65+', f: k1, better: 0 },
  { k: 'k04', name: 'Children under 5', f: k1, better: 0 },
  { k: 'enroll', name: 'School pupils', f: k1, better: 0 },
  { k: 'top', name: 'High earners and firms (index)', f: v => v.toFixed(0), better: 1 },
  { k: 'done', name: 'Homes completed (rate/yr)', f: k1, better: 1 },
  { k: 'info', name: 'Planning information', f: v => pct(v, 0), better: 1 },
  { k: 'pov', name: 'At risk of poverty', f: v => pct(v), better: -1 },
  { k: 'taxRev', name: 'Taxes, levies and shared taxes', f: v => bn(v), better: 1 },
  { k: 'rev', name: 'Total revenue', f: v => bn(v), better: 1 },
  { k: 'exp', name: 'Total spending', f: v => bn(v), better: 0 },
  { k: 'reserves', name: 'Reserves', f: v => bn(v), better: 1 },
  { k: 'debt', name: 'Plan loans taken', f: v => bn(v), better: -1 },
  { k: 'debtTot', name: 'City debt', f: v => bn(v), better: -1 },
  { k: 'bondRate', name: 'Interest on new loans', f: v => pct(v, 2), better: -1 },
  { k: 'notch', name: 'Rating notches lost', f: v => v.toFixed(0), better: -1 },
  { k: 'rateTop', name: 'City levies as share of income, top 1%', f: v => pct(v), better: 0 },
  { k: 'rateLow', name: 'City levies as share of income, bottom 30%', f: v => pct(v), better: -1 },
  { k: 'wage', name: 'Pay rise pattern for city staff', f: v => pct(v, 2), better: 0 },
  { k: 'capUse', name: 'Department load', f: v => pct(v, 0), better: -1 },
  { k: 'commuters', name: 'Commuters into Vienna', f: k1, better: 1 },
  { k: 'moved', name: 'Jobs moved out', f: k1, better: -1 },
  { k: 'heat', name: 'Heat deaths (rate/yr)', f: v => n0(v), better: -1 },
  { k: 'protect', name: 'Extra flood protection built', f: v => pct(v, 0), better: 1 },
  { k: 'waitlist', name: 'Council-housing waiting list', f: k1, better: -1 },
  { k: 'waitYears', name: 'Wait for a council flat (years)', f: v => v.toFixed(1) + ' y', better: -1 },
  { k: 'lottery', name: 'Applicants per new subsidised flat', f: v => n0(v), better: -1 },
  { k: 'queueMin', name: 'Queue at city grocery halls (min)', f: v => v.toFixed(0) + ' min', better: -1 },
  { k: 'informal', name: 'Informal economy', f: v => pct(v), better: -1 },
  { k: 'leak', name: 'Spending lost to waste & graft', f: v => pct(v), better: -1 },
  { k: 'late', name: 'Contracts and payments late', f: v => pct(v, 0), better: -1 },
  { k: 'stalled', name: 'Public homes stalled', f: k1, better: -1 },
  { k: 'crowd', name: 'Transit crowding (2025=100)', f: v => v.toFixed(0), better: -1 },
  { k: 'commute', name: 'Average commute (min)', f: v => v.toFixed(1) + ' min', better: -1 },
  { k: 'protest', name: 'Protest pressure (0–100)', f: v => v.toFixed(0), better: -1 },
  { k: 'dataGap', name: 'Data gap (reports vs reality)', f: v => pct(v), better: -1 },
  { k: 'quality', name: 'Quality of public output', f: v => v.toFixed(0), better: 1 },
  { k: 'subsidy', name: 'Enterprise losses covered', f: v => bn(v), better: -1 },
  { k: 'phantom', name: 'Phantom completions', f: k1, better: -1 },
  { k: 'peWeight', name: 'Economy run by public enterprises', f: v => pct(v, 0), better: 0 },
  { k: 'dispYr', name: 'Households displaced or evicted (this year)', f: v => n0(v), better: -1 },
  { k: 'biz', name: 'Businesses in the city', f: v => n0(v), better: 1 },
  { k: 'bizMoved', name: 'Businesses moving away (quarter)', f: v => n0(v), better: -1 },
  { k: 'landOk', name: 'Homes possible on approved sites (not yet started)', f: v => n0(v), better: 1 },
  { k: 'noLand', name: 'Public building money with no site', f: v => pct(v, 0), better: -1 },
  { k: 'veh', name: 'Car trips into and within the city a day (index)', f: v => n0(v), better: -1 },
  { k: 'mtaRev', name: 'City toll money for transit (€/yr)', f: v => bn(v), better: 1 },
  { k: 'classComp', name: 'Schools with enough classrooms and staff', f: v => pct(v, 0), better: 1 },
  { k: 'beds1000', name: 'Hospital beds per 1,000 people', f: v => v.toFixed(2), better: 1 },
  { k: 'bedShort', name: 'Hospital beds short in under-served areas', f: v => n0(v), better: -1 },
  { k: 'seaCm', name: 'Flood exposure (2027 = 100)', f: v => v.toFixed(0), better: -1 },
  { k: 'floodPrem', name: 'Flood and storm repairs (€/yr)', f: v => bn(v), better: -1 },
  { k: 'migYr', name: 'People moving in because of policy (per year, − = out)', f: v => (v < 0 ? '−' : '+') + n0(Math.abs(v)), better: 0 },
  { k: 'commAll', name: 'Commuters into Vienna', f: v => n0(v), better: 0 },
  { k: 'revDays', name: 'Days from filing to building permit', f: v => n0(v), better: -1 },
  { k: 'mat', name: 'Building price premium from extra demand', f: v => pct(v, 1), better: -1 },
  { k: 'instWait', name: 'Energy projects waiting for installers (MW)', f: v => n0(v), better: -1 },
  { k: 'whExtra', name: 'Extra regulated flats kept off the market', f: v => n0(v), better: -1 },
  { k: 'distress', name: 'Regulated flats in loss-making buildings', f: v => pct(v, 0), better: -1 },
  { k: 'avoidB', name: 'Money lost to growing avoidance (€/yr)', f: v => bn(v), better: -1 },
  { k: 'peakW', name: 'Winter evening power peak (MW)', f: v => n0(v), better: -1 },
  { k: 'marginW', name: 'Winter power margin (MW)', f: v => n0(v), better: 1 },
  { k: 'subMax', name: 'Most crowded line (% of design load)', f: v => v.toFixed(0) + '%', better: -1 },
  { k: 'projLate3', name: 'Projects 3+ years late', f: v => pct(v, 0), better: -1 },
  { k: 'ovr', name: 'Average project cost overrun', f: v => pct(v, 0), better: -1 },
  { k: 'heatYr', name: 'Heat deaths (last summer)', f: v => n0(v), better: -1 },
  { k: 'felony', name: 'Offences reported a year', f: v => n0(v), better: -1 },
  { k: 'murder', name: 'Murders a year', f: v => n0(v), better: -1 },
  { k: 'jail', name: 'People in prisons in Vienna', f: v => n0(v), better: -1 },
  { k: 'od', name: 'Drug deaths a year', f: v => n0(v), better: -1 },
  { k: 'evict', name: 'Evictions a year', f: v => n0(v), better: -1 },
  { k: 'trust', name: 'Trust in public safety (index)', f: v => v.toFixed(0), better: 1 },
  { k: 'officers', name: 'Federal police officers in Vienna', f: v => n0(v), better: 0 },
  { k: 'ghgB', name: 'Emissions from buildings (Mt)', f: v => v.toFixed(2), better: -1 },
  { k: 'ghgT', name: 'Emissions from transport (Mt)', f: v => v.toFixed(2), better: -1 },
  { k: 'ghgEmb', name: 'Embodied carbon of new homes (Mt)', f: v => v.toFixed(2), better: -1 },
  { k: 'budgetLeft', name: 'City share of 1.5 °C budget left (Mt)', f: v => v.toFixed(0), better: 1 },
  { k: 'elecShare', name: 'Building heat off gas', f: v => pct(v, 0), better: 1 },
  { k: 'evShare', name: 'Vehicle travel that is electric', f: v => pct(v, 0), better: 1 },
];
const KP = Object.fromEntries(KPIS.map(x => [x.k, x]));
const GOALK = ['shortage', 'shelter', 'insec', 'margin', 'ghg', 'unemp', 'life', 'care', 'support', 'deficit'];
const met = (s, k, v) => { const d = KP[k]; const g = d.goal(s); return d.better < 0 ? v <= g : v >= g; };

// ---------- charts ----------
function lineChart(el, series, o = {}) {
  if (el._ro) el._ro.disconnect();
  el.innerHTML = '<svg role="img"></svg><div class="tt"></div>';
  const svg = el.firstChild, tt = el.lastChild;
  const xf = o.xf || tLab, yf = o.yf || (v => k1(v));
  const draw = () => {
    const W = el.clientWidth, H = el.clientHeight; if (!W || !H) return;
    const labLen = o.rlab ? Math.max(0, ...series.filter(x => x.name && x.lab !== false).map(x => String(x.name).length)) : 0;
    const m = { l: 56, r: o.rlab ? Math.round(Math.min(Math.max(96, labLen * 6.4 + 16), W * 0.42)) : 16, t: 12, b: 26 };
    const all = series.flatMap(s => s.pts); if (!all.length) return;
    let x0 = Math.min(...all.map(p => p[0])), x1 = Math.max(...all.map(p => p[0]));
    if (x1 === x0) x1 = x0 + 1;
    let ys = all.map(p => p[1]); if (o.goal != null) ys.push(o.goal);
    series.forEach(s => (s.band || []).forEach(b => { ys.push(b[1], b[2]); }));
    let y0 = Math.min(...ys), y1 = Math.max(...ys);
    if (o.zero && y0 > 0) y0 = 0;
    if (o.ymax != null) y1 = Math.max(y1, o.ymax); const pad = (y1 - y0) * 0.12 || Math.abs(y1) * 0.1 || 1; const dmin = y0; y0 -= pad; y1 += pad; if (o.zero && dmin >= 0 && y0 < 0) y0 = 0;
    const X = x => m.l + (x - x0) / (x1 - x0) * (W - m.l - m.r), Y = y => m.t + (1 - (y - y0) / (y1 - y0)) * (H - m.t - m.b);
    const ticks = []; const step = nice((y1 - y0) / 4); for (let v = Math.ceil(y0 / step) * step; v <= y1; v += step) ticks.push(v);
    let g = ticks.map(v => `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)" stroke-width="1"/><text x="${m.l - 6}" y="${Y(v) + 4}" text-anchor="end">${esc(yf(v))}</text>`).join('');
    const xs = [...new Set(all.map(p => p[0]))].sort((a, b) => a - b);
    const every = Math.max(1, Math.ceil(xs.length / Math.max(2, Math.floor((W - m.l - m.r) / 64))));
    g += xs.filter((x, i) => i % every === 0).map(x => `<text x="${X(x)}" y="${H - 6}" text-anchor="middle">${esc(xf(x))}</text>`).join('');
    if (o.goal != null) g += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(o.goal)}" y2="${Y(o.goal)}" stroke="var(--good)" stroke-dasharray="2 4" stroke-width="2"/><text x="${W - m.r - 4}" y="${Y(o.goal) - 5}" text-anchor="end" style="fill:var(--good)">${esc(o.goalLab || 'goal')}</text>`;
    if (o.zeroLine && y0 < 0 && y1 > 0) g += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--ink2)" stroke-width="1"/>`;
    const labs = [];
    series.forEach(s => { if (s.band && s.band.length) { const up = s.band.map((b, i) => (i ? 'L' : 'M') + X(b[0]).toFixed(1) + ',' + Y(b[2]).toFixed(1)).join(''); const dn = s.band.slice().reverse().map(b => 'L' + X(b[0]).toFixed(1) + ',' + Y(b[1]).toFixed(1)).join(''); g += `<path d="${up}${dn}Z" fill="${s.color}" opacity=".16"/>`; } });
    series.forEach(s => {
      if (!s.pts.length) return;
      const d = s.pts.map((p, i) => (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1)).join('');
      g += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${s.w || 2}" ${s.dash ? 'stroke-dasharray="5 4"' : ''} stroke-linejoin="round" stroke-linecap="round"/>`;
      const last = s.pts[s.pts.length - 1];
      if (s.dot !== false) g += `<circle cx="${X(last[0])}" cy="${Y(last[1])}" r="4" fill="${s.color}" stroke="var(--panel)" stroke-width="2"/>`;
      if (o.rlab && s.name && s.lab !== false) labs.push({ x: X(last[0]) + 8, y: Y(last[1]) + 4, t: s.name });
    });
    labs.sort((a, b) => a.y - b.y); for (let i = 1; i < labs.length; i++) if (labs[i].y - labs[i - 1].y < 14) labs[i].y = labs[i - 1].y + 14;
    const fit = Math.max(6, Math.floor((m.r - 12) / 6.4));
    const wrap = t => { if (t.length <= fit) return [t]; const w = t.split(' '); const out = ['']; w.forEach(x => { const c = out[out.length - 1]; if ((c + ' ' + x).trim().length > fit && c) out.push(x); else out[out.length - 1] = (c + ' ' + x).trim(); }); return out.slice(0, 2).map((x, i, a) => i === 1 && out.length > 2 ? x.slice(0, fit - 1) + '…' : x.length > fit ? x.slice(0, fit - 1) + '…' : x); };
    labs.forEach(l => { l.lines = wrap(l.t); });
    for (let i = 1; i < labs.length; i++) { const need = 14 * labs[i - 1].lines.length; if (labs[i].y - labs[i - 1].y < need) labs[i].y = labs[i - 1].y + need; }
    g += labs.map(l => `<text x="${l.x}" y="${l.y}" style="fill:var(--ink)">${l.lines.map((t, i) => `<tspan x="${l.x}" dy="${i ? 13 : 0}">${esc(t)}</tspan>`).join('')}</text>`).join('');
    g += `<line id="cx" x1="0" x2="0" y1="${m.t}" y2="${H - m.b}" stroke="var(--ink2)" stroke-width="1" visibility="hidden"/>`;
    svg.innerHTML = g;
    svg.onmousemove = e => {
      const r = svg.getBoundingClientRect(); const px = e.clientX - r.left;
      let best = xs[0]; xs.forEach(x => { if (Math.abs(X(x) - px) < Math.abs(X(best) - px)) best = x; });
      const cx = svg.querySelector('#cx'); cx.setAttribute('x1', X(best)); cx.setAttribute('x2', X(best)); cx.setAttribute('visibility', 'visible');
      const rows = series.map(s => { const p = s.pts.find(p => p[0] === best); return p ? `<div><span style="color:${s.color}">■</span> ${esc(s.name || '')} ${esc(yf(p[1]))}</div>` : ''; }).join('');
      tt.innerHTML = `<b>${esc(xf(best))}</b>${rows}`; tt.style.display = 'block';
      const left = Math.min(W - tt.offsetWidth - 4, Math.max(0, X(best) + 10)); tt.style.left = left + 'px'; tt.style.top = '6px';
    };
    svg.onmouseleave = () => { tt.style.display = 'none'; const cx = svg.querySelector('#cx'); if (cx) cx.setAttribute('visibility', 'hidden'); };
  };
  el._ro = new ResizeObserver(draw); el._ro.observe(el); draw();
}
function nice(x) { const p = Math.pow(10, Math.floor(Math.log10(Math.abs(x) || 1))); const f = x / p; return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p; }
function spark(vals, proj, color) {
  const all = vals.concat(proj); const lo = Math.min(...all), hi = Math.max(...all), n = all.length - 1 || 1;
  const X = i => i / n * 200, Y = v => 30 - (hi === lo ? 15 : (v - lo) / (hi - lo) * 26) - 2;
  const a = vals.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ',' + Y(v).toFixed(1)).join('');
  const b = proj.length ? 'M' + X(vals.length - 1) + ',' + Y(vals[vals.length - 1]) + proj.map((v, i) => 'L' + X(vals.length + i).toFixed(1) + ',' + Y(v).toFixed(1)).join('') : '';
  return `<svg viewBox="0 0 200 32" preserveAspectRatio="none" aria-hidden="true"><path d="${a}" fill="none" stroke="${color}" stroke-width="2" vector-effect="non-scaling-stroke"/><path d="${b}" fill="none" stroke="${color}" stroke-width="2" stroke-dasharray="4 3" opacity=".6" vector-effect="non-scaling-stroke"/></svg>`;
}
function hbars(rows, color, f) {
  const mx = Math.max(...rows.map(r => Math.abs(r[1]))) || 1;
  return rows.map(r => `<div class="hbar"><span>${esc(r[0])}</span><span class="tr"><i style="width:${Math.abs(r[1]) / mx * 100}%;background:${r[1] < 0 ? 'var(--red)' : (r[2] || color)}"></i></span><span class="val">${esc(f(r[1]))}</span></div>`).join('');
}

// ---------- projection ----------
function proj() { if (!projCache) projCache = project(S, Math.max(4, 20 - S.t)); return projCache; }
function mc() { if (!mcCache) mcCache = monteCarlo(S, 40); return mcCache; }
function series(k) { return S.hist.map(h => [h.t, h[k]]); }
function pseries(k) { const p = proj(); return p.map(h => [h.t, h[k]]); }

// ---------- header ----------
function header() {
  $('#qtr').textContent = qLabel(S);
  $('#prog').innerHTML = Array.from({ length: 20 }, (_, i) => `<span class="${i < S.t ? 'on' : i === S.t ? 'now' : ''}"></span>`).join('');
  const d = S.b.deficit;
  $('#chips').innerHTML = `<span class="chip">Support <b>${pct(S.support, 0)}</b></span><span class="chip">Budget <b>${esc(bn(d))}</b>/yr</span><span class="chip opt2">Legal risk <b>${S.legal.toFixed(0)}</b></span><span class="chip opt2">Info <b>${pct(S.info * 100, 0)}</b></span><span class="chip opt2">Credit <b>${esc(ratingName(S.fin.notch).replace(' (rating scale)', ''))}</b></span>${S.decision ? `<button class="chip dec" id="decChip">${esc(S.decision.chip || 'Contract talks')} <b>decide</b></button>` : ''}${S.el2029 ? `<span class="chip${S.el2029.won ? '' : ' inv'}">${S.el2029.won ? 'Re-elected' : 'Voted out'} <b>${pct(S.el2029.share)}</b></span>` : `<span class="chip vote">SPÖ vote 2030 <b>${pct(voteShare(S))}</b></span>`}${S.b.fcb ? '<span class="chip inv">Budget frozen</span>' : ''}${S.mode === 'sandbox' ? '<span class="chip">Sandbox</span>' : ''}`;
  { const n = S.decBase ? decChanges().length : 0; const q = $('#queued'); if (q) { q.hidden = false; q.innerHTML = n ? `Decisions <b>${n}</b>` : 'Decisions'; q.title = n ? `${n} change${n > 1 ? 's' : ''} queued for this quarter` : 'Every choice for this quarter on one page'; q.classList.toggle('has', n > 0); q.onclick = () => { tab = 'decide'; render(); window.scrollTo({ top: 0 }); }; } }
  $('#undo').disabled = !undoStack.length;
  const dc = $('#decChip'); if (dc) dc.onclick = decisionModal;
  document.documentElement.style.setProperty('--barh', $('#bar').offsetHeight + 'px');
}

// ---------- overview ----------
function finding() {
  const h = S.hist[S.hist.length - 1];
  const parts = [`${k1(h.shortage)} homes short`, `${k1(h.shelter)} people in homeless services`, `${pct(h.insec, 1)} food insecure`];
  const bud = h.deficit >= -0.05 ? 'budget balanced' : `a ${bn(-h.deficit)} yearly deficit`;
  return `${qLabel(S)}: ${parts.join(', ')}, ${bud}.`;
}
function goalProg(k, v) {
  const d = KP[k], g = d.goal(S), start = S.hist[0][k];
  if (met(S, k, v)) return 1;
  const p = d.better < 0 ? (start - v) / Math.max(1e-9, start - g) : (v - start) / Math.max(1e-9, g - start);
  return Math.max(0, Math.min(1, p));
}
const WATCHK = ['budgetLeft', 'murder', 'jail', 'evict', 'vote', 'rent', 'waitlist', 'commute', 'informal', 'protest', 'shoot', 'aides', 'gcp', 'pop'];
function overview() {
  const h = S.hist, last = h[h.length - 1], prev = h[h.length - 2] || last, p = proj();
  const goalsDone = GOALK.filter(k => met(S, k, last[k])).length;
  const fulfil = GOALK.reduce((a, k) => a + goalProg(k, last[k]), 0) / GOALK.length * 100;
  const row = (k, target) => {
    const d = KP[k]; if (!d) return '';
    const v = last[k], dv = v - prev[k], good = dv * d.better > 0, g = target && d.goal ? d.goal(S) : null, ok = g != null ? met(S, k, v) : null;
    const col = ok == null ? 'var(--ink2)' : ok ? 'var(--good)' : 'var(--redtx)';
    const pr = g != null ? goalProg(k, v) : null;
    const bd = target && S.t < 20 ? mc().band[k] : null, bl = bd ? bd[bd.length - 1] : null;
    const rng = bl ? `<td class="r mu rngc" title="Middle 80% of 40 simulated futures with random events and varied assumptions">${esc(d.f(bl.p10))} to ${esc(d.f(bl.p90))}</td>` : '<td></td>';
    return `<tr class="cf ${selKpi === k ? 'sel' : ''}" data-k="${k}" tabindex="0"><td class="cfn">${esc(d.name)}</td><td class="r mu">${esc(d.f(h[0][k]))}</td><td class="r"><b class="num cfv">${esc(d.f(v))}</b></td><td class="r ${Math.abs(dv) < 1e-9 ? 'mu' : good ? 'up' : 'dn'}">${S.t && Math.abs(dv) > 1e-9 ? (dv >= 0 ? '▲' : '▼') : ''}</td><td class="r mu">${g != null ? esc(d.gtxt(g).replace('goal ', '')) : ''}</td>${rng}<td class="cfp">${pr != null ? `<span class="sq10 ${ok ? 'ok' : ''}" aria-hidden="true">${Array.from({ length: 10 }, (_, i) => `<i class="${i < Math.round(pr * 10) ? 'on' : ''}"></i>`).join('')}</span><span class="num">${Math.round(pr * 100)}%</span>` : ''}</td><td class="cfs">${spark(h.map(x => x[k]), p.slice(1).map(x => x[k]), col)}</td></tr>`;
  };
  const rep = S.lastReport;
  const evs = rep ? rep.events.map(e => `<li class="ev ${e.k}"><b>${esc(e.t)}</b>${esc(e.d)}</li>`).join('') + rep.notes.map(n => `<li>${esc(n)}</li>`).join('') : '';
  $('#v-overview').innerHTML = `
    <div class="cfhead"><h1>Control figures</h1><div class="cfbtns"><button class="btn go subbtn" id="toDec">This quarter's decisions</button><button class="btn subbtn" id="subOv">Submit this plan</button></div><div class="cfbig"><span class="num">${Math.round(fulfil)}%</span><span>of the plan fulfilled<br>${goalsDone} of ${GOALK.length} targets met</span></div></div>
    <p class="lead">${esc(finding())} ${S.t < 20 ? `Quarter ${S.t + 1} of 20.` : `The five-year plan is over; you are governing beyond it.`} Dashed lines project your current laws and plan forward without random events; "Likely 2031" is the middle 80% of 40 futures with storms, recessions and uncertain assumptions. Select a row to chart it.</p>
    <div class="cfgrid">
      <div class="scroll"><table class="cft"><thead><tr><th>Indicator</th><th class="r">2027</th><th class="r">Now</th><th></th><th class="r">Target 2031</th><th class="r" title="Middle 80% of 40 simulated futures">Likely 2031</th><th>Fulfilment</th><th>Trend</th></tr></thead>
        <tbody><tr class="grp"><td colspan="8">Plan targets</td></tr>${GOALK.map(k => row(k, true)).join('')}<tr class="grp"><td colspan="8">Under observation</td></tr>${WATCHK.map(k => row(k, false)).join('')}</tbody></table></div>
      <aside class="cfside"><h2>${rep ? 'Report for ' + esc(rep.label) : 'Briefing'}</h2>
        <ul class="list">${evs || `<li>You take office on 1 January 2027 with a budget of about €21B, new borrowing that must fall to €1.46B, building permits at their lowest in years and about 600,000 homes still heated with gas. Open <b>Decisions</b> to see every choice in one place, with what needs attention first. Then run the quarter.</li><li>Every resource is a balance: homes need construction crews, crews need training, everything needs money, and money comes from a tax base that can leave.</li>`}</ul></aside>
    </div>
    <section class="cfchart"><div class="row sp"><h2 id="mainT">${esc(KP[selKpi].name)}</h2><label class="note row" style="gap:6px"><input type="checkbox" id="bandT" ${showBand ? 'checked' : ''}> show the 10–90% range of 40 simulated futures</label></div><p class="note" style="margin:0">Solid: history. Dashed: projection.${showBand ? ' Shaded: range with random events.' : ''}</p><div class="fig" id="mainFig"></div></section>`;
  $$('#v-overview tr.cf').forEach(r => { r.onclick = () => { selKpi = r.dataset.k; overview(); $('#mainT').scrollIntoView({ block: 'nearest' }); }; r.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); r.onclick(); } }; });
  $('#bandT').onchange = e => { showBand = e.target.checked; overview(); };
  $('#subOv').onclick = submitForm; $('#toDec').onclick = () => { tab = 'decide'; render(); window.scrollTo({ top: 0 }); };
  const d = KP[selKpi];
  const ser = [{ name: 'history', color: 'var(--ink)', pts: series(selKpi), w: 2.5 }, { name: 'projection', color: 'var(--red)', pts: pseries(selKpi), dash: true }];
  if (showBand) { const b = mc().band[selKpi]; ser.push({ name: 'median', color: 'var(--s1)', pts: b.map(x => [x.t, x.p50]), band: b.map(x => [x.t, x.p10, x.p90]), dash: true, dot: false, w: 1.5 }); }
  lineChart($('#mainFig'), ser, { yf: v => d.f(v), goal: d.goal ? d.goal(S) : null, zeroLine: true });
}
function goalRow(k, last) {
  const d = KP[k], v = last[k], g = d.goal(S), ok = met(S, k, v);
  const start = S.hist[0][k]; let prog = d.better < 0 ? (start - v) / Math.max(1e-9, start - g) : (v - start) / Math.max(1e-9, g - start);
  if (ok) prog = 1; prog = Math.max(0, Math.min(1, prog));
  return `<div style="padding:8px 0;border-top:1px solid var(--line)"><div class="row sp"><span>${esc(d.name)}</span><span class="num" style="white-space:nowrap"><b>${esc(d.f(v))}</b> <span class="note">${esc(d.gtxt(g))}</span></span></div><div class="meter"><i class="${ok ? 'ok' : prog < 0.15 ? 'bad' : ''}" style="width:${prog * 100}%"></i></div></div>`;
}

// ---------- map ----------
const GEO = {};
// surroundings: Lower Austria as land; the Danube, the New Danube and the Danube Canal as water (approximate lines)
const LANDS = [[[15.9, 48.45], [16.8, 48.45], [16.8, 47.95], [15.9, 47.95]]];
const RIVERS = [
  { w: 6, p: [[16.3,48.325],[16.33,48.302],[16.356,48.2833],[16.3723,48.2627],[16.3788,48.2552],[16.3981,48.2363],[16.4163,48.2221],[16.4781,48.1798],[16.4915,48.1713],[16.497,48.1663],[16.5138,48.1589],[16.56,48.14]] },
  { w: 3, p: [[16.3605,48.2848],[16.3768,48.2642],[16.3833,48.2567],[16.4026,48.2378],[16.4208,48.2236],[16.4826,48.1813],[16.496,48.1728],[16.5015,48.1678]] },
  { w: 2.5, p: [[16.365, 48.247], [16.367, 48.235], [16.372, 48.222], [16.38, 48.213], [16.39, 48.207], [16.405, 48.2], [16.42, 48.192], [16.435, 48.185]] },
];
const POI = [
  { n: 'Rathaus (City Hall)', p: [16.3573, 48.2108], d: 'Your office. The City Council and the Landtag sit here.' },
  { n: 'Karl-Marx-Hof', p: [16.3653, 48.2477], d: 'Red Vienna\'s best-known council estate (1927–30), with about 1,400 flats.' },
  { n: 'Großmarkt Wien (Inzersdorf)', p: [16.361, 48.141], d: 'The wholesale food market; much of the city\'s fresh produce passes through it.' },
  { n: 'Simmering power station', p: [16.4296, 48.1795], d: 'Wien Energie\'s largest gas-fired power and district-heating plant.' },
  { n: 'Spittelau waste-to-energy plant', p: [16.3586, 48.2337], d: 'Burns waste for district heating; façade by Friedensreich Hundertwasser.' },
  { n: 'Seestadt Aspern', p: [16.5049, 48.2263], d: 'A new quarter built since 2014 around the end of the U2.' },
  { n: 'Viktor-Adler-Markt', p: [16.3773, 48.1756], d: 'Favoriten\'s municipal market: a site for a city grocery hall.' },
];
const LAT0 = 48.2, CX = Math.cos(LAT0 * Math.PI / 180);
const PX = p => [(p[0] - 16.15) * CX * 1000, (48.35 - p[1]) * 1000];
const LAYERS = [
  { id: 'pov', name: 'Poverty rate', v: b => b.pov, f: v => pct(v) },
  { id: 'inc', name: 'Median household income', v: b => BOROUGHS.find(x => x.id === b.id).inc, f: v => '€' + k1(v), static: true },
  { id: 'unemp', name: 'Unemployment', v: b => b.unemp, f: v => pct(v) },
  { id: 'dens', name: 'People per km²', v: b => b.pop / BOROUGHS.find(x => x.id === b.id).area, f: v => n0(v) },
  { id: 'units', name: 'Homes per 1,000 people', v: b => b.units / b.pop * 1000, f: v => v.toFixed(0) },
  { id: 'pub', name: 'Plan: public homes built', v: b => b.pubUnits, f: v => k1(v) },
  { id: 'stores', name: 'Plan: city grocery halls', v: b => b.stores, f: v => n0(v) },
  { id: 'support', name: 'Plan support', v: b => b.support ?? S.support, f: v => pct(v, 0) },
];
const RAMP = ['var(--r0)', 'var(--r1)', 'var(--r2)', 'var(--r3)', 'var(--r4)'];
// ---------- map: 23 districts, zoom & pan, 3D columns ----------
const CDG = /*CDGEO*/;
const CDD = (LIVE.cd && Object.keys(LIVE.cd).length >= 23) ? LIVE.cd : /*CDDATA*/;
const BORO_OF = CDB;
CDG.forEach(f => { f.sqmi = f.km2; f.b = BORO_OF[f.id]; f.num = +f.id; f.jia = !CDD[f.id]; f.rings = f.r.map(r => { const a = []; for (let i = 0; i < r.length; i += 2) a.push([r[i] / 10, r[i + 1] / 10]); return a; }); f.d = f.rings.map(r => 'M' + r.map(p => p[0] + ',' + p[1]).join('L') + 'Z').join(''); });
const CDS = CDG.filter(f => !f.jia);
const boroName = id => BOROUGHS.find(x => x.id === id).name;
const BSHORT = { MN: 'Inner districts', BX: 'South', BK: 'West', QN: 'Across the Danube', SI: 'North-west' };
const cdName = f => `${f.num}. ${DNAME[f.id]}`;
const cdNameId = id => { const f = CDS.find(x => x.id === id); return f ? cdName(f) : cdLabel(id); };
const JIA_NAMES = {};
// area-weighted baselines so the district pattern can be scaled to the simulated area-group level
const CD_BASE = {}; ['MN', 'BX', 'BK', 'QN', 'SI'].forEach(b => { const fs = CDS.filter(f => f.b === b); const P = fs.reduce((a, f) => a + CDD[f.id].pop, 0); CD_BASE[b] = { pov: fs.reduce((a, f) => a + CDD[f.id].pov * CDD[f.id].pop, 0) / P, unemp: fs.reduce((a, f) => a + CDD[f.id].unemp * CDD[f.id].pop, 0) / P, need: fs.reduce((a, f) => a + CDD[f.id].pop * CDD[f.id].burd, 0), poor: fs.reduce((a, f) => a + CDD[f.id].pop * CDD[f.id].pov, 0) }; });
function cdVals(s) {
  const out = {};
  CDS.forEach(f => {
    const d = CDD[f.id], bo = s.bor.find(x => x.id === f.b), B0 = BOROUGHS.find(x => x.id === f.b), base = CD_BASE[f.b];
    out[f.id] = {
      pov: d.pov * bo.pov / base.pov, unemp: d.unemp * bo.unemp / base.unemp, burd: d.burd, dens: d.pop / f.sqmi, foreign: d.foreign, ms: d.ms, net: d.net, gb: d.gb, spo: d.vote ? d.vote['SPÖ'] : null, fpo: d.vote ? d.vote['FPÖ'] : null, o65: d.o65, bach: d.bach, crime: d.crime,
      fpu: d.fp == null ? null : d.fp * (1 - (s.clim ? s.clim.protect : 0)), pub: bo.pubUnits * d.pop * d.burd / base.need, stores: bo.stores * d.pop * d.pov / base.poor, bsup: bo.support ?? s.support, pop: d.pop, units: d.units,
      ...(s.cx && s.cx.cd && s.cx.cd[f.id] ? (x => ({ rentI: x.rent, dispK: x.dispYr / (x.units * 0.8) * 1000, gp: x.gp * 100, hvi: x.hvi, heatK: x.heatYr / x.pop * 1e5, crimeD: x.crime })) (s.cx.cd[f.id]) : {}),
    };
  });
  return out;
}
const DLAYERS = [
  { id: 'pov', name: 'At risk of poverty (derived)', f: v => pct(v), dyn: 1 },
  { id: 'unemp', name: 'Unemployment (AMS)', f: v => pct(v), dyn: 1 },
  { id: 'ms', name: 'On minimum income, 2023', f: v => pct(v) },
  { id: 'net', name: 'Average net pay per employee, 2024', f: v => '€' + n0(v) },
  { id: 'spo', name: 'SPÖ vote, April 2025', f: v => pct(v) },
  { id: 'fpo', name: 'FPÖ vote, April 2025', f: v => pct(v) },
  { id: 'foreign', name: 'Foreign citizens', f: v => pct(v) },
  { id: 'gb', name: 'Homes in council housing', f: v => pct(v, 0) },
  { id: 'burd', name: 'Share of income spent on rent (estimate)', f: v => pct(v) },
  { id: 'dens', name: 'People per km²', f: v => n0(v) },
  { id: 'o65', name: 'Residents 65+', f: v => pct(v) },
  { id: 'bach', name: 'Residents with a degree (estimate)', f: v => pct(v) },
  { id: 'crime', name: 'Offences per 1,000 (estimate)', f: v => v.toFixed(1) },
  { id: 'fpu', name: 'People exposed to river floods (estimate)', f: v => k1(v), dyn: 1 },
  { id: 'rentI', name: 'Rent index (2027 = 100)', f: v => v.toFixed(1), dyn: 1 },
  { id: 'dispK', name: 'Displaced or evicted per 1,000 renter homes (this year)', f: v => v.toFixed(1), dyn: 1 },
  { id: 'gp', name: 'Gentrification pressure (0–100)', f: v => v.toFixed(0) },
  { id: 'hvi', name: 'Heat risk (1–5, approx. of the city index)', f: v => v.toFixed(0) },
  { id: 'heatK', name: 'Heat deaths this summer per 100,000', f: v => v.toFixed(1), dyn: 1 },
  { id: 'pub', name: 'Plan: public homes built', f: v => k1(v), dyn: 1 },
  { id: 'stores', name: 'Plan: city grocery halls', f: v => v.toFixed(1), dyn: 1 },
  { id: 'bsup', name: 'Plan support (area)', f: v => pct(v, 0), dyn: 1 },
];
const HLAYERS = [['', 'Flat map'], ['pop', 'Population'], ['units', 'Homes'], ...DLAYERS.map(l => [l.id, l.name])];
let mapH = '', selCd = '10', mapVB = null, map3d = false;
const K3 = 0.58, Y3 = 235;
const T3 = p => map3d ? [p[0], Y3 + (p[1] - Y3) * K3] : p;
function vbFull() { return map3d ? { x: 12, y: 90, w: 282, h: 150 } : { x: 12, y: 18, w: 282, h: 224 }; }
function quantBreaks(vals) { const v = vals.filter(x => x != null).sort((a, b) => a - b); return [0.2, 0.4, 0.6, 0.8].map(q => v[Math.min(v.length - 1, Math.floor(q * v.length))]); }
function mapView() {
  const L = DLAYERS.find(l => l.id === mapLayer) || DLAYERS[0]; mapLayer = L.id;
  const V = cdVals(S), vals = CDS.map(f => V[f.id][L.id]);
  const br = quantBreaks(vals); const col = v => v == null ? 'var(--panel2)' : RAMP[br.filter(b => v > b).length];
  const sel = CDS.find(f => f.id === selCd) || CDS[0]; selBor = sel.b;
  const b = S.bor.find(x => x.id === selBor), B0 = BOROUGHS.find(x => x.id === selBor), dv = V[sel.id], dd = CDD[sel.id];
  const lo = Math.min(...vals.filter(x => x != null)), hi = Math.max(...vals.filter(x => x != null));
  $('#v-map').innerHTML = `<h1>23 districts, one plan</h1>
    <p class="lead">Vienna's 23 districts range from ${pct(Math.min(...CDS.map(f => CDD[f.id].pov)), 0)} to ${pct(Math.max(...CDS.map(f => CDD[f.id].pov)), 0)} poverty. Pick a layer, zoom in (mouse wheel, pinch, double-click or the + button), drag to move, and select a district. Turn on 3D columns to show a second indicator as height.</p>
    <div class="row" style="gap:8px 14px;margin-bottom:10px"><label class="vzsel">Colour <select id="mapL" aria-label="Colour layer">${DLAYERS.map(l => `<option value="${l.id}" ${l.id === L.id ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select></label>
      <label class="vzsel">Height <select id="mapH" aria-label="Column height">${HLAYERS.map(h => `<option value="${h[0]}" ${h[0] === mapH ? 'selected' : ''}>${esc(h[1])}</option>`).join('')}</select></label>${qm('map.layers', 'map layers')}</div>
    <div class="mapwrap">
      <div><div class="map" id="mapBox" tabindex="0" aria-label="Map of Vienna's 23 districts. Use plus and minus to zoom, arrow keys to pan.">
          <svg id="mapSvg" role="img" aria-label="District map"></svg><div class="tt" id="mapTT"></div>
          <div class="mapctl"><button id="mzIn" aria-label="Zoom in">+</button><button id="mzOut" aria-label="Zoom out">−</button><button id="mzAll" aria-label="Show the whole city" title="Whole city">⤢</button></div>
          <div class="scalebar" id="mapScale"><i></i><span></span></div></div>
        <div class="legend"><span>${esc(L.name)}:</span>${RAMP.map((c, i) => `<span style="display:inline-flex;align-items:center;gap:4px"><i style="display:inline-block;width:14px;height:10px;border-radius:2px;background:${c}"></i>${i === 0 ? '≤' + esc(L.f(br[0])) : i === 4 ? '>' + esc(L.f(br[3])) : esc(L.f(br[i - 1])) + '–' + esc(L.f(br[i]))}</span>`).join('')}${vals.some(v => v == null) ? '<span style="display:inline-flex;align-items:center;gap:4px"><i style="display:inline-block;width:14px;height:10px;border-radius:2px;background:var(--panel2);border:1px solid var(--line)"></i>no data</span>' : ''}</div>
        <div class="legend"><span style="display:inline-block;width:10px;height:10px;border-radius:5px;background:var(--ink)"></span>key sites <span style="display:inline-block;width:10px;height:10px;background:var(--red)"></span> ≈2,000 public homes <span style="display:inline-block;width:10px;height:10px;border-radius:5px;background:var(--s3)"></span> city store <span style="display:inline-block;width:10px;height:10px;background:var(--park)"></span> parks &amp; woods</div>
        <p class="note">Boundaries: City of Vienna open data (district boundaries, simplified). District data: ${esc(LIVE.cdMeta ? LIVE.cdMeta.src + ', ' + LIVE.cdMeta.asOf : 'City of Vienna and Statistik Austria')}. Official by district: population (1 January 2025), registered unemployed (AMS, monthly), net pay (2024), minimum-income recipients (2023), council flats (Wiener Wohnen open data) and residents 65+. Derived: the unemployment rate (per resident aged 15–64, scaled to Vienna's AMS rate) and the at-risk-of-poverty rate (Vienna's rate, half spread evenly and half by the minimum-income share). Rent burden, degrees, crime and flood exposure by district remain estimates. Poverty and unemployment keep each district's pattern but move with your plan's area results. Plan homes go to districts by rent burden, grocery halls by poverty.</p></div>
      <div class="card">
        <h2>${esc(cdName(sel))}</h2><p class="note">${esc(dd.nb)}</p>
        <table><tbody>
          <tr><td>Population</td><td class="r">${n0(dd.pop)}</td></tr>
          <tr><td>Homes (estimate)</td><td class="r">${n0(dd.units)}</td></tr>
          <tr><td>Land area</td><td class="r">${sel.sqmi} km²</td></tr>
          ${DLAYERS.filter(l => l.id !== 'bsup').map(l => `<tr><td>${esc(l.name)}${l.dyn && !/^Plan/.test(l.name) ? ' <span class="note">(now)</span>' : ''}</td><td class="r">${dv[l.id] == null ? '–' : esc(l.f(dv[l.id]))}</td></tr>`).join('')}
        </tbody></table>
        <h3 style="margin-top:12px">${esc(B0.name)}</h3>
        <table><tbody>
          <tr><td>At risk of poverty (start → now)</td><td class="r">${pct(B0.pov)} → ${pct(b.pov)}</td></tr>
          <tr><td>Unemployment (start → now)</td><td class="r">${pct(B0.unemp)} → ${pct(b.unemp)}</td></tr>
          <tr><td>Public homes / city grocery halls</td><td class="r">${n0(b.pubUnits)} / ${n0(b.stores)}</td></tr>
        </tbody></table>
        <div class="sl" style="margin-top:8px"><span class="slh"><label for="bw">${esc(B0.name)}: priority for public homes &amp; grocery halls</label>${qm('map.priority', 'area priority')}</span><output>${b.w.toFixed(1)}×</output><input id="bw" type="range" min="0" max="5" step="0.5" value="${b.w}"><span class="note">Share of new public homes going to ${esc(B0.name)}: ${pct(b.w / S.bor.reduce((a, x) => a + x.w, 0) * 100, 0)}</span></div>
      </div>
    </div>`;
  drawMap(V, L, col);
  $('#mapL').onchange = e => { mapLayer = e.target.value; mapView(); };
  $('#mapH').onchange = e => { const was = map3d; mapH = e.target.value; map3d = !!mapH; if (was !== map3d) mapVB = null; mapView(); };
  $('#bw').oninput = e => { b.w = +e.target.value; changed(); mapView(); };
}
function drawMap(V, L, col) {
  const svg = $('#mapSvg'), box = $('#mapBox'), tt = $('#mapTT');
  if (!mapVB) mapVB = vbFull();
  let g = `<defs><filter id="landSh" x="-5%" y="-5%" width="110%" height="110%"><feDropShadow dx="0" dy="${map3d ? 3 : 1.2}" stdDeviation="${map3d ? 2.5 : 1.4}" flood-color="#000" flood-opacity="${map3d ? 0.35 : 0.22}"/></filter></defs>`;
  const base = map3d ? ` transform="translate(0 ${Y3}) scale(1 ${K3}) translate(0 ${-Y3})"` : '';
  g += `<g${base}>`;
  g += LANDS.map(l => `<path d="M${l.map(p => PX(p).map(x => x.toFixed(1)).join(',')).join('L')}Z" fill="var(--land)" opacity=".7"/>`).join('');
  g += `<g filter="url(#landSh)">${CDG.map(f => f.jia ? `<path class="jia" data-j="${f.id}" d="${f.d}"/>` : `<path class="cd ${f.id === selCd ? 'sel' : ''}" data-cd="${f.id}" d="${f.d}" fill="${col(V[f.id][L.id])}"/>`).join('')}</g>`;
  g += RIVERS.map(r => `<path d="M${r.p.map(p => PX(p).map(x => x.toFixed(1)).join(',')).join('L')}" fill="none" stroke="var(--water)" stroke-width="${r.w}" stroke-linecap="round" stroke-linejoin="round" opacity=".9" pointer-events="none"/>`).join('');
  const s = CDG.find(f => f.id === selCd); if (s) g += `<path d="${s.d}" fill="none" stroke="var(--red)" stroke-width="3" vector-effect="non-scaling-stroke" pointer-events="none"/>`;
  g += `</g>`;
  // markers: public homes & stores, placed inside districts
  const R = (seed => () => (seed = seed * 16807 % 2147483647) / 2147483647)(42); let mk = '';
  CDS.forEach(f => {
    const nS = Math.round(Math.min(V[f.id].stores, 12)), nH = Math.min(Math.round(V[f.id].pub / 500), 12); if (!nS && !nH) return;
    const ring = f.rings.reduce((a, r) => r.length > a.length ? r : a, f.rings[0]); const xs = ring.map(p => p[0]), ys = ring.map(p => p[1]);
    for (let i = 0; i < nS + nH; i++) { let p, t = 0; do { p = [Math.min(...xs) + R() * (Math.max(...xs) - Math.min(...xs)), Math.min(...ys) + R() * (Math.max(...ys) - Math.min(...ys))]; t++; } while (!pip(p, ring) && t < 40); const q = T3(p); mk += i < nS ? `<g class="mk" data-x="${q[0].toFixed(1)}" data-y="${q[1].toFixed(1)}"><circle r="4.5" fill="var(--s3)" stroke="var(--panel)" stroke-width="1.5"/></g>` : `<g class="mk" data-x="${q[0].toFixed(1)}" data-y="${q[1].toFixed(1)}"><rect x="-4" y="-4" width="8" height="8" fill="var(--red)" stroke="var(--panel)" stroke-width="1.5"/></g>`; }
  });
  // 3D columns
  if (map3d) {
    const hv = f => mapH === 'pop' || mapH === 'units' ? V[f.id][mapH] : V[f.id][mapH] ?? 0; const hmax = Math.max(...CDS.map(hv)) || 1;
    const cols = CDS.map(f => ({ f, p: T3(f.c), h: 70 * hv(f) / hmax })).sort((a, b) => a.p[1] - b.p[1]);
    g += `<g class="cols">${cols.map(({ f, p, h }) => { const w = 7, dx = 3.5, dy = -2.5, x = p[0] - w / 2, y = p[1], c = col(V[f.id][L.id]); return `<g class="col" data-cd="${f.id}"><path d="M${x + w},${y}l${dx},${dy}v${-h}l${-dx},${-dy}Z" fill="${c}"/><path d="M${x + w},${y}l${dx},${dy}v${-h}l${-dx},${-dy}Z" fill="#000" opacity=".28"/><rect x="${x}" y="${y - h}" width="${w}" height="${h}" fill="${c}" stroke="var(--panel)" stroke-width=".4"/><path d="M${x},${y - h}l${dx},${dy}h${w}l${-dx},${-dy}Z" fill="${c}"/><path d="M${x},${y - h}l${dx},${dy}h${w}l${-dx},${-dy}Z" fill="#fff" opacity=".35"/></g>`; }).join('')}</g>`;
  }
  g += mk;
  g += POI.map(o => { const q = T3(PX(o.p)); return `<g class="mk poi" data-x="${q[0].toFixed(1)}" data-y="${q[1].toFixed(1)}" data-n="${esc(o.n)}" data-d="${esc(o.d)}"><circle r="5" fill="var(--ink)" stroke="var(--panel)" stroke-width="2"/></g>`; }).join('');
  // labels
  const bl = CDS.map(f => `<text class="dl lb" data-x="${T3(f.c)[0]}" data-y="${T3(f.c)[1]}" text-anchor="middle">${f.num}</text>`).join('');
  const dl = CDS.map(f => `<text class="dl lb" data-x="${T3(f.c)[0]}" data-y="${T3(f.c)[1]}" text-anchor="middle">${f.num}</text>`).join('');
  const dl2 = CDS.map(f => `<text class="dl lb" data-x="${T3(f.c)[0]}" data-y="${T3(f.c)[1]}" text-anchor="middle">${f.num}. ${esc(DNAME[f.id])}</text>`).join('');
  g += `<g id="blab">${bl}</g><g id="dlab">${dl}</g><g id="dlab2">${dl2}</g>`;
  svg.innerHTML = g;
  const apply = () => {
    if (!box.isConnected || !$('#mapScale')) return;
    const W = box.clientWidth || 400, Hh = box.clientHeight || 400; const vb = mapVB;
    svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
    const u = Math.max(vb.w / W, vb.h / Hh); const z = vbFull().w / vb.w;
    svg.style.setProperty('--u', u);
    $$('.mk', svg).forEach(m => m.setAttribute('transform', `translate(${m.dataset.x} ${m.dataset.y}) scale(${u})`));
    $$('.lb', svg).forEach(t => { t.setAttribute('x', t.dataset.x); t.setAttribute('y', t.dataset.y); });
    $('#blab', svg).style.display = z < 2.2 ? '' : 'none'; $('#dlab', svg).style.display = z >= 2.2 && z < 4.5 ? '' : 'none'; $('#dlab2', svg).style.display = z >= 4.5 ? '' : 'none';
    box.style.touchAction = z > 1.05 ? 'none' : 'pan-y';
    const ppm = 9.0 / u; const mi = [0.5, 1, 2, 5, 10].find(m => m * ppm >= 50) || 10;
    $('#mapScale i').style.width = (mi * ppm) + 'px'; $('#mapScale span').textContent = mi + ' km';
  };
  const full = vbFull();
  const clamp = () => { const vb = mapVB; vb.w = Math.max(full.w / 14, Math.min(full.w, vb.w)); vb.h = vb.w * full.h / full.w; vb.x = Math.max(full.x - vb.w * 0.3, Math.min(full.x + full.w - vb.w * 0.7, vb.x)); vb.y = Math.max(full.y - vb.h * 0.3, Math.min(full.y + full.h - vb.h * 0.7, vb.y)); };
  const toUser = (cx, cy) => { const r = svg.getBoundingClientRect(); const sc = Math.min(r.width / mapVB.w, r.height / mapVB.h); const ox = (r.width - mapVB.w * sc) / 2, oy = (r.height - mapVB.h * sc) / 2; return [mapVB.x + (cx - r.left - ox) / sc, mapVB.y + (cy - r.top - oy) / sc]; };
  const zoomAt = (k, cx, cy) => { const p = cx == null ? [mapVB.x + mapVB.w / 2, mapVB.y + mapVB.h / 2] : toUser(cx, cy); mapVB.w /= k; mapVB.h /= k; clamp(); const q = cx == null ? [mapVB.x + mapVB.w / 2, mapVB.y + mapVB.h / 2] : toUser(cx, cy); mapVB.x += p[0] - q[0]; mapVB.y += p[1] - q[1]; clamp(); apply(); };
  svg.onwheel = e => { e.preventDefault(); zoomAt(Math.exp(-e.deltaY * 0.0018), e.clientX, e.clientY); };
  const ptr = new Map(); let moved = 0, pinch0 = null;
  svg.onpointerdown = e => { ptr.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; if (ptr.size === 2) { const [a, c] = [...ptr.values()]; pinch0 = { d: Math.hypot(a[0] - c[0], a[1] - c[1]), w: mapVB.w }; } };
  svg.onpointermove = e => {
    if (!ptr.has(e.pointerId)) { hover(e); return; }
    const prev = ptr.get(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptr.size === 2 && pinch0) { const [a, c] = [...ptr.values()]; const d = Math.hypot(a[0] - c[0], a[1] - c[1]); const k = mapVB.w / (pinch0.w * pinch0.d / d); zoomAt(k, (a[0] + c[0]) / 2, (a[1] + c[1]) / 2); moved = 99; return; }
    if (e.pointerType !== 'mouse' && box.style.touchAction !== 'none') return;
    const dx = e.clientX - prev[0], dy = e.clientY - prev[1]; moved += Math.abs(dx) + Math.abs(dy);
    if (moved > 4) { svg.setPointerCapture?.(e.pointerId); const r = svg.getBoundingClientRect(); const sc = Math.min(r.width / mapVB.w, r.height / mapVB.h); mapVB.x -= dx / sc; mapVB.y -= dy / sc; clamp(); apply(); tt.style.display = 'none'; }
  };
  const up = e => { ptr.delete(e.pointerId); if (ptr.size < 2) pinch0 = null; };
  svg.onpointerup = e => { const was = moved; up(e); if (was <= 4) { const t = e.target.closest('[data-cd]'); if (t) { selCd = t.dataset.cd; mapView(); } } };
  svg.onpointercancel = up; svg.onpointerleave = e => { if (e.pointerType === 'mouse') tt.style.display = 'none'; };
  svg.ondblclick = e => { e.preventDefault(); zoomAt(2, e.clientX, e.clientY); };
  function hover(e) {
    const t = e.target.closest('[data-cd],[data-j],.poi'); if (!t) { tt.style.display = 'none'; return; }
    let h;
    if (t.dataset.cd) { const f = CDS.find(x => x.id === t.dataset.cd), v = V[f.id]; h = `<b>${esc(cdName(f))}</b><div>${esc(CDD[f.id].nb.split(',').slice(0, 2).join(','))}</div><div>${esc(L.name)}: ${v[L.id] == null ? 'no data' : esc(L.f(v[L.id]))}</div>${map3d ? `<div>${esc(HLAYERS.find(x => x[0] === mapH)[1])}: ${esc(mapH === 'pop' || mapH === 'units' ? n0(v[mapH]) : v[mapH] == null ? 'no data' : DLAYERS.find(x => x.id === mapH).f(v[mapH]))}</div>` : ''}`; }
    else if (t.dataset.j) h = `<b>${esc(JIA_NAMES[t.dataset.j] || 'Park')}</b>`;
    else h = `<b>${esc(t.dataset.n)}</b><div style="white-space:normal;max-width:220px">${esc(t.dataset.d)}</div>`;
    tt.innerHTML = h; tt.style.display = 'block';
    const r = box.getBoundingClientRect(); tt.style.left = Math.min(r.width - tt.offsetWidth - 4, Math.max(4, e.clientX - r.left + 12)) + 'px'; tt.style.top = Math.max(4, e.clientY - r.top - tt.offsetHeight - 10) + 'px';
  }
  $('#mzIn').onclick = () => zoomAt(1.6); $('#mzOut').onclick = () => zoomAt(1 / 1.6); $('#mzAll').onclick = () => { mapVB = vbFull(); apply(); };
  box.onkeydown = e => { const st = mapVB.w * 0.12; if (e.key === '+' || e.key === '=') zoomAt(1.4); else if (e.key === '-') zoomAt(1 / 1.4); else if (e.key === 'ArrowLeft') { mapVB.x -= st; clamp(); apply(); } else if (e.key === 'ArrowRight') { mapVB.x += st; clamp(); apply(); } else if (e.key === 'ArrowUp') { mapVB.y -= st; clamp(); apply(); } else if (e.key === 'ArrowDown') { mapVB.y += st; clamp(); apply(); } else return; e.preventDefault(); };
  if (box._ro) box._ro.disconnect(); box._ro = new ResizeObserver(apply); box._ro.observe(box);
  apply();
}
function pip(p, ring) { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if (((a[1] > p[1]) !== (b[1] > p[1])) && (p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0])) c = !c; } return c; }

// ---------- laws ----------
function lawsView() {
  const { fx } = fxAll(S);
  if (S.lost) { $('#v-laws').innerHTML = `<h1>You are out of office</h1><p class="lead">The SPÖ fell to ${pct(S.el2029.share)} in the April 2030 election and a coalition without it took over. The new city government repealed your laws. Use Undo to go back and try a different path, or keep running quarters to watch what follows.</p>`; return; }
  $('#v-laws').innerHTML = `<h1>Write the city's laws</h1>
    <p class="lead">Each law changes what the plan can do and what it costs. ${S.mode === 'real' ? 'Laws marked <span class="tag warn">Needs federal law</span> wait for the Nationalrat and the federal coalition (better odds with high support). Laws with legal risk can be struck down by the Constitutional Court. Every other change needs 51 of 100 votes in the City Council; the tag shows today\'s count. Your SPÖ has 43 seats, so you need NEOS (10) or the Greens (15).' : 'Sandbox: the city has full powers, no court challenges and no debt limit.'} Your current operating cost of laws: <b>${bn(fx.op)}/yr</b>.</p>
    <div class="card">${LAWS.map(l => `<div class="law"><div><h3>${esc(l.name)} ${qm('law.' + l.id, l.name)}</h3><div class="note">In force: <b>${esc(optOf(S, l.id).name)}</b>${S.pending[l.id] ? `<br><span class="tag warn">Waiting for federal law: ${esc(optName2(l.id, S.pending[l.id]))}</span>` : ''}</div></div>
      <div class="opts">${l.opts.map(o => optCard(l, o)).join('')}</div></div>`).join('')}</div>`;
  $$('#v-laws .opt').forEach(b => { b.onclick = () => chooseLaw(b.dataset.l, b.dataset.o); b.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && e.target === b) { e.preventDefault(); chooseLaw(b.dataset.l, b.dataset.o); } }; });
}
function optName2(l, o) { return LAWS.find(x => x.id === l).opts.find(x => x.id === o).name; }
function optCard(l, o) {
  const e = o.fx || {}; const on = S.pol[l.id] === o.id, pend = S.pending[l.id] === o.id;
  const tags = [];
  if (e.op) tags.push(`<span class="tag">${bn(e.op)}/yr</span>`);
  if (e.capex) tags.push(`<span class="tag">${bn(e.capex)} once</span>`);
  if (e.albany && S.mode === 'real') tags.push('<span class="tag warn">Needs federal law</span>');
  if (e.legal) tags.push(`<span class="tag ${e.legal >= 3 ? 'red' : 'warn'}">Legal risk ${e.legal >= 3 ? 'high' : 'some'}</span>`);
  if (e.climate && e.climate <= -1) tags.push('<span class="tag red">Investors leave</span>');
  if (e.support > 0) tags.push(`<span class="tag good">Support +</span>`); else if (e.support < 0) tags.push('<span class="tag red">Support −</span>');
  if (o.rgb) { const g = rgbOf(S); if (g.want === o.id && !on) tags.push(`<span class="tag warn">Decided spring ${S.q <= 1 ? S.year : S.year + 1}</span>`); else if (on && g.want !== o.id) tags.push('<span class="tag warn">Ends next spring</span>'); else tags.push('<span class="tag">Wiener Wohnen, each spring</span>'); }
  if (o.mayor && o.id !== l.opts[0].id) tags.push('<span class="tag">City government decides</span>');
  if (S.mode === 'real' && o.id !== l.opts[0].id && !e.albany && !on && !o.rgb && !o.mayor) { const v = councilVote(S, o); tags.push(`<span class="tag ${v.pass ? 'good' : 'red'}">City Council ${v.yes}–${v.no}</span>`); if (!v.pass && v.short <= DEAL_MAX) tags.push(`<span class="tag warn">Deal: ${v.short} vote${v.short > 1 ? 's' : ''}, ${bn(v.short * dealPer(o))}/yr</span>`); }
  return `<div class="opt ${on ? 'on' : ''} ${pend ? 'pend' : ''}" role="button" tabindex="0" data-l="${l.id}" data-o="${o.id}" aria-pressed="${on}"><span class="n">${esc(o.name)} ${qm('opt.' + l.id + '.' + o.id, o.name)}</span><span class="ds">${esc(o.desc)}</span>${o.prec ? `<span class="pr">${esc(o.prec)}</span>` : ''}<span>${tags.join('')}</span></div>`;
}
function lawRefresh() { if (tab === 'decide') { decideView(); addNum(); } else { lawsView(); addExtras(); autoHelp($('#v-laws')); } }
function chooseLaw(lid, oid) {
  const l = LAWS.find(x => x.id === lid), o = l.opts.find(x => x.id === oid);
  if (S.pol[lid] === oid) { delete S.pending[lid]; changed(); lawRefresh(); return; }
  if (S.pending[lid] === oid) { delete S.pending[lid]; changed(); lawRefresh(); toast('Request for federal law withdrawn.'); return; }
  const cur = optOf(S, lid);
  if (o.rgb && (S.pol[lid] === 'h0' || S.pol[lid] === 'h1')) { const g = rgbOf(S); if (g.want === oid) { toast(`Already asked: Wiener Wohnen decides "${o.name}" next spring.`); return; } undoStack.push(JSON.stringify(S)); g.want = oid; changed(); lawRefresh(); toast(`Wiener Wohnen decides this in spring ${S.q <= 1 ? S.year : S.year + 1}; new rents apply from April. No City Council vote is needed.`); return; }
  if (o.mayor && !(S.b.fcb && S.mode === 'real' && (o.fx.op || 0) > (cur.fx.op || 0))) { delete S.pending[lid]; S.pol[lid] = oid; changed(); lawRefresh(); toast(`Done by the city government: "${o.name}". No City Council vote is needed.`); return; }
  if (S.b.fcb && S.mode === 'real' && ((o.fx.op || 0) > (cur.fx.op || 0) || o.fx.capex)) { toast('The budget freeze blocks new spending until the operating budget balances.'); return; }
  if (o.fx.albany && S.mode === 'real') { S.pending[lid] = oid; changed(); lawRefresh(); toast(`Sent to the federal level: "${o.name}". It takes effect if the Nationalrat passes it. The coalition majority is ${albanyNow()}.`); return; }
  if (S.mode === 'real' && oid !== l.opts[0].id) { const v = councilVote(S, o); if (!v.pass) { const whip = v.by.map(b => `${BLOCS.find(x => x.id === b.id).name}: ${b.yes} of ${b.seats}`).join('; ');
      if (v.short <= DEAL_MAX && !S.lost) { const cost = v.short * dealPer(o); modal(`<h2 style="margin-top:0">${v.short} vote${v.short > 1 ? 's' : ''} short</h2><p>The count for "${esc(o.name)}" is ${v.yes} to ${v.no}; 51 are needed. ${esc(whip)}.</p><p>Wavering councillors would vote yes in return for projects in their districts and concessions to their party: parks, school repairs, street safety. That costs about <b>€${Math.round(cost * 1000)}M a year</b> for as long as the law stands (model assumption: €${Math.round(dealPer(o) * 1000)}M per vote; bigger and more radical laws cost more).</p><p class="note">Every mayor makes deals like this. The alternative is a milder option, more public support, or a different Council after the 2029 election.</p><div class="row" style="gap:8px;justify-content:flex-end;flex-wrap:wrap"><button class="btn" id="mClose">No deal</button><button class="btn go" id="dealGo">Make the deal</button></div>`);
        $('#dealGo').onclick = () => { undoStack.push(JSON.stringify(S)); const q = makeDeal(S, lid, oid); closeModal(); if (!q) { toast('The deal fell through.'); return; } changed(); lawRefresh(); toast(`Deal done. The City Council passes "${o.name}" with 51 votes, and ${bn(q.cost)} a year goes to the districts of wavering councillors.`); };
        return; }
      toast(`The City Council votes it down, ${v.yes} to ${v.no} (51 needed). ${whip}. That is too far short for a deal. A milder option, more public support, or a different City Council after 2030 could change the count.`); return; } delete S.pending[lid]; S.pol[lid] = oid; changed(); lawRefresh(); toast(`The City Council passes "${o.name}", ${v.yes} to ${v.no}.`); return; }
  delete S.pending[lid]; S.pol[lid] = oid; changed(); lawRefresh();
}

// ---------- plan & balances ----------
function planView() {
  const { fx, flags } = fxAll(S); const P = S.plan;
  const capOff = id => (id === 'acq' && !flags.acquire) || (id === 'stores' && fx.storesCap !== 9999);
  const capNote = id => id === 'acq' && !flags.acquire ? 'Needs the law "Buy rental buildings for the city"' : id === 'stores' && fx.storesCap === 5 ? 'The five-hall pilot builds automatically; choose "Public grocery network" to scale' : id === 'stores' && fx.storesCap === 0 ? 'Needs a public grocery law' : CAPITAL.find(c => c.id === id).note;
  const capTotal = Object.keys(P.cap).reduce((a, k) => a + (capOff(k) ? 0 : P.cap[k]), 0);
  const trainCost = TRAIN.reduce((a, t) => a + P.train[t.id] * t.cost / 1e9, 0);
  $('#v-plan').innerHTML = `<h1>Balance the plan in physical units</h1>
    <p class="lead">This is the core of planning: for every resource, what is needed against what will exist. A red row is a shortfall the plan must fix by investing, training or cutting a target. Changes apply when you run the quarter.</p>
    <div class="card" id="solver" style="margin-bottom:14px">${solverHTML()}</div>
    <div class="grid g12">
      <div class="grid">
        <div class="card"><div class="row sp"><h2>Capital investment</h2><span class="num"><b id="capSum">${bn(capTotal)}</b>/yr</span></div>
          ${CAPITAL.map(c => slider('cap', c.id, c.name, P.cap[c.id], c.max, c.step, v => bn(v), capNote(c.id), capOff(c.id))).join('')}</div>
        <div class="card"><div class="row sp"><h2>Training seats per year</h2><span class="num"><b id="trainSum">${bn(trainCost)}</b>/yr</span></div>
          ${TRAIN.map(t => slider('train', t.id, t.name, P.train[t.id], t.max, t.max / 100, v => n0(v), `${t.qtrs} quarters · €${k1(t.cost)} per seat`)).join('')}</div>
        <div class="card"><h2>Rules of allocation</h2>
          ${slider('rule', 'homeless', 'Share of public homes for people in homeless services', P.homeless, 60, 5, v => v + '%', 'Each flat moves ≈2 people out of homeless services')}
          ${slider('rule', 'bond', 'Capital financed by loans', P.bond, 100, 5, v => v + '%', 'The rest is paid from this year\'s operating budget. Loans cost ≈4.5%/yr in interest and repayment.')}
          ${slider('rule', 'audit', 'Statistics, inspections and audits', P.audit ?? 0.01, 0.1, 0.002, v => bn(v) + '/yr', 'Closes the gap between what enterprises report and what is real, and cuts graft. See the Economy page.')}</div>
      </div>
      <div class="grid">
        <div class="card"><h2>Material balances, next 12 months</h2><div class="scroll"><table id="balT"></table></div></div>
        <div class="card"><h2>Where this plan lands by Q4 2031</h2><p class="note">Deterministic projection with your current laws and plan, no random events.</p><div class="scroll"><table id="endT"></table></div></div>
        <div class="card flat"><h2>Input–output coefficients used</h2><div class="scroll"><table><thead><tr><th>One unit of…</th><th>needs</th></tr></thead><tbody>
          <tr><td>New public flat</td><td>€${k1(300000 * S.h.costIdx * fx.costMult)} (cost index ${S.h.costIdx.toFixed(3)}), 1.6 construction worker-years, 8 quarters</td></tr>
          <tr><td>Rental building bought</td><td>≈€320k per flat (assumption for older buildings)</td></tr>
          <tr><td>MW of battery storage</td><td>€0.8M, 4 quarters; counts 90% at peak</td></tr>
          <tr><td>MW of wind in Lower Austria or Burgenland</td><td>€1.6M, 12 quarters; 2.2 GWh/yr; 25% at peak</td></tr>
          <tr><td>MW of peak avoided by renovation</td><td>€2.5M, 3 quarters; also cuts gas burned in buildings</td></tr>
          <tr><td>City grocery hall</td><td>€6M to fit out, 6 quarters, ≈€1M/yr to run incl. staple discounts; serves ≈15,000 people</td></tr>
          <tr><td>Job-guarantee worker</td><td>≈€35,000/yr incl. social insurance</td></tr>
          <tr><td>Plan euro</td><td>Delivers ${pct((0.72 + 0.28 * S.info) * 100, 0)} of its target output at current information quality</td></tr>
        </tbody></table></div><p class="note">Coefficients marked as assumptions are model calibrations, not official figures. See Sources.</p></div>
      </div>
    </div>`;
  $$('#v-plan input[type=range]').forEach(inp => inp.oninput = () => {
    const [g, id] = inp.id.split('-'); const v = +inp.value;
    if (g === 'cap') P.cap[id] = v; else if (g === 'train') P.train[id] = v; else P[id] = v;
    inp.previousElementSibling.textContent = inp.dataset.f === 'sbn' ? sbn(v) + '/yr' : inp.dataset.f === 'bn' ? bn(v) : inp.dataset.f === 'pc' ? v + '%' : n0(v);
    $('#capSum').textContent = bn(Object.keys(P.cap).reduce((a, k) => a + (capOff(k) ? 0 : P.cap[k]), 0));
    $('#trainSum').textContent = bn(TRAIN.reduce((a, t) => a + P.train[t.id] * t.cost / 1e9, 0));
    changed(); debounce(planTables, 200);
  });
  planTables(); bindSolver();
}
const SOLVE_NAMES = { shortage: 'Housing shortage', shelter: 'People in homeless services', insec: 'Food insecurity', margin: 'Power margin', ghg: 'Emissions', unemp: 'Unemployment', life: 'Life expectancy', support: 'Public support', care: 'Kindergarten coverage' };
let solveGoals = ['shortage', 'shelter', 'insec', 'margin', 'ghg', 'care'], solveTax = false;
function solverHTML() {
  const r = solveRes;
  let res = '';
  if (r) {
    const P = S.plan, Q = r.plan; const rows = [];
    CAPITAL.forEach(c => { if (Math.abs(Q.cap[c.id] - P.cap[c.id]) > 0.004) rows.push([c.name, bn(P.cap[c.id]) + '/yr', bn(Q.cap[c.id]) + '/yr']); });
    TRAIN.forEach(t => { if (Math.abs(Q.train[t.id] - P.train[t.id]) > 1) rows.push([t.name, n0(P.train[t.id]) + ' seats', n0(Q.train[t.id]) + ' seats']); });
    if (Q.homeless !== P.homeless) rows.push(['Public homes for homeless services', P.homeless + '%', Math.round(Q.homeless) + '%']);
    if (Q.bond !== P.bond) rows.push(['Capital financed by loans', P.bond + '%', Math.round(Q.bond) + '%']);
    if (r.tax) { const c4 = TAX0.prop[3] * (1 + r.tax.c4 / 100); if (Math.abs(c4 - S.tax.prop[3]) > 0.005) rows.push(['U-Bahn levy (City Council)', '€' + S.tax.prop[3].toFixed(2), '€' + c4.toFixed(2)]); if (Math.abs(r.tax.mill - S.tax.mill) > 0.04) rows.push(['Federal wealth tax (federal law)', S.tax.mill.toFixed(1) + '%', r.tax.mill.toFixed(1) + '%']); }
    const now = proj(); const ne = now[now.length - 1], se = r.best.end;
    const unmet = Object.keys(SOLVE_NAMES).filter(k => solveGoals.includes(k) && gap(S, k, se[k]) > 0);
    const bind = [];
    if (se.deficit > -0.3 && se.deficit < 0.5) bind.push('the operating budget (more spending would freeze the budget)');
    if (S.trainScale < 1) bind.push('training capacity at the colleges');
    res = `<div class="grid g2" style="margin-top:12px"><div><h3>Proposed changes (${r.evals} plans tested)</h3><div class="scroll"><table><thead><tr><th>Lever</th><th class="r">Now</th><th class="r">Solver</th></tr></thead><tbody>${rows.map(x => `<tr><td>${esc(x[0])}</td><td class="r">${esc(x[1])}</td><td class="r"><b>${esc(x[2])}</b></td></tr>`).join('') || '<tr><td colspan="3" class="note">No change beats your current plan.</td></tr>'}</tbody></table></div></div>
      <div><h3>Result at the end of the plan</h3><div class="scroll"><table><thead><tr><th>Indicator</th><th class="r">Your plan</th><th class="r">Solver</th><th class="r">Goal</th></tr></thead><tbody>${Object.keys(SOLVE_NAMES).concat(['deficit', 'vote']).map(k => { const d = KP[k]; const g = d.goal ? d.goal(S) : null; const ok = g != null ? met(S, k, se[k]) : null; return `<tr><td>${esc(d.name)}</td><td class="r">${esc(d.f(ne[k]))}</td><td class="r" style="color:${ok == null ? 'inherit' : ok ? 'var(--good)' : 'var(--redtx)'}"><b>${esc(d.f(se[k]))}</b></td><td class="r note">${g != null ? esc(d.gtxt(g)) : ''}</td></tr>`; }).join('')}</tbody></table></div></div></div>
      <p style="margin-top:10px">${unmet.length ? `<b>Out of reach under today's laws:</b> ${unmet.map(k => esc(SOLVE_NAMES[k])).join(', ')}. ${bind.length ? 'The binding constraint is ' + bind.join(' and ') + '.' : ''} Change laws (revenue, ownership, land) and solve again.` : '<b>All ticked goals are reachable.</b>'} Cost of the solver's plan: ${bn(CAPITAL.reduce((a, c) => a + r.plan.cap[c.id], 0))}/yr capital.</p>
      <div class="row"><button class="btn go" id="applySol">Apply this plan</button><button class="btn" id="dropSol">Discard</button></div>`;
  }
  return `<div class="row sp"><h2 style="margin:0">Let the bureau find the cheapest plan ${qm('solver', 'the solver')}</h2><button class="btn go" id="runSol" ${solving ? 'disabled' : ''}>${solving ? 'Searching…' : 'Solve'}</button></div>
    <p class="note" style="margin:6px 0 10px">Searches every investment and training lever for the cheapest plan that meets the goals you tick by Q4 2031, without freezing the budget or losing the 2030 election. Real planning offices do this with linear programming, invented by Leonid Kantorovich in 1939.</p>
    <div class="row" style="gap:6px 14px">${Object.keys(SOLVE_NAMES).map(k => `<label class="row" style="gap:6px;font-size:14px"><input type="checkbox" class="sg" value="${k}" ${solveGoals.includes(k) ? 'checked' : ''}>${esc(SOLVE_NAMES[k])}</label>`).join('')}
    <label class="row" style="gap:6px;font-size:14px"><input type="checkbox" id="solTax" ${solveTax ? 'checked' : ''}><b>May change levies</b> (U-Bahn levy, federal wealth tax)</label>${qm('solver.tax', 'letting the solver change taxes')}</div>
    <div class="meter" style="margin-top:10px;${solving ? '' : 'display:none'}"><i id="solBar" style="width:0%"></i></div>${res}`;
}
function bindSolver() {
  $$('#solver .sg').forEach(c => c.onchange = () => { solveGoals = $$('#solver .sg').filter(x => x.checked).map(x => x.value); });
  const tx = $('#solTax'); if (tx) tx.onchange = () => { solveTax = tx.checked; };
  const go = $('#runSol'); if (go) go.onclick = runSolver;
  const ap = $('#applySol'); if (ap) ap.onclick = () => {
    undoStack.push(JSON.stringify(S)); S.plan = clone(solveRes.plan);
    let msg = '';
    if (solveRes.tax) {
      const tx = clone(S.tax); tx.prop[3] = TAX0.prop[3] * (1 + solveRes.tax.c4 / 100);
      if (Math.abs(tx.prop[3] - S.tax.prop[3]) > 0.005) { const v = S.mode === 'sandbox' ? { pass: true, yes: 51, no: 0 } : propTaxVote(S, tx); if (v.pass) { S.tax.prop[3] = tx.prop[3]; msg += `The City Council adopts the U-Bahn levy, ${v.yes}–${v.no}. `; } else msg += `The City Council rejects the U-Bahn levy, ${v.yes}–${v.no}. `; }
      if (solveRes.tax.mill > S.tax.mill + 0.04) { const t2 = clone(S.taxPending ? S.taxPending.tx : S.tax); t2.mill = solveRes.tax.mill; t2.prop = S.tax.prop.slice(); if (S.mode === 'real') { S.taxPending = { tx: t2, age: 0 }; msg += 'Wealth tax request sent to the federal level.'; } else S.tax.mill = solveRes.tax.mill; }
    }
    taxDraft = null; solveRes = null; changed(); planView(); if (msg) toast(msg);
  };
  const dr = $('#dropSol'); if (dr) dr.onclick = () => { solveRes = null; $('#solver').innerHTML = solverHTML(); bindSolver(); };
}
function runSolver() {
  if (!solveGoals.length) { toast('Tick at least one goal.'); return; }
  solving = true; solveRes = null; $('#solver').innerHTML = solverHTML(); bindSolver();
  const gen = solveGen(S, solveGoals, { tax: solveTax }); let last = null; const expect = solveTax ? 700 : 380;
  const tick = () => {
    for (let i = 0; i < 12; i++) { const r = gen.next(); if (r.done) { solving = false; solveRes = r.value; $('#solver').innerHTML = solverHTML(); bindSolver(); return; } last = r.value; }
    const bar = $('#solBar'); if (bar && last) bar.style.width = Math.min(98, last.evals / expect * 100) + '%';
    setTimeout(tick, 0);
  };
  setTimeout(tick, 30);
}
function slider(g, id, name, v, max, step, f, note, off, min = 0) {
  const ft = g === 'safe' ? (id === 'police' ? 'sbn' : 'bn') : g === 'cap' || g === 'prog' || g === 'pgi' || id === 'audit' ? 'bn' : g === 'rule' ? 'pc' : 'n';
  return `<div class="sl ${off ? 'off' : ''}"><span class="slh"><label for="${g}-${id}">${esc(name)}</label>${qm(g + '.' + id, name)}</span><output>${esc(f(v))}</output><input type="range" id="${g}-${id}" data-f="${ft}" min="${min}" max="${max}" step="${step}" value="${v}" ${off ? 'disabled' : ''}><span class="note">${esc(note || '')}</span></div>`;
}
let dT = null; function debounce(fn, ms) { clearTimeout(dT); dT = setTimeout(fn, ms); }
function planTables() {
  if (!$('#balT')) return;
  const rows = balances(S);
  $('#balT').innerHTML = `<thead><tr><th>Resource</th><th class="r">Needed</th><th class="r">Available</th><th>Balance</th></tr></thead><tbody>${rows.map(r => {
    const ratio = r.need > 0 ? r.have / r.need : 1; const ok = ratio >= 0.98; const f = v => r.dec ? v.toFixed(r.dec) : k1(v);
    return `<tr><td><b>${esc(r.name)}</b><br><span class="note">${esc(r.unit)}</span><details><summary>how it's calculated</summary><span class="note">${esc(r.how)}</span></details></td><td class="r">${esc(f(r.need))}</td><td class="r">${esc(f(r.have))}</td><td><div class="bal"><div class="meter"><i class="${ok ? 'ok' : 'bad'}" style="width:${Math.min(100, ratio * 100)}%"></i></div><span class="num" style="white-space:nowrap;font-size:13px">${pct(ratio * 100, 0)}</span></div></td></tr>`;
  }).join('')}</tbody>`;
  projCache = null; const p = proj(); const end = p[p.length - 1], now = S.hist[S.hist.length - 1];
  $('#endT').innerHTML = `<thead><tr><th>Indicator</th><th class="r">Now</th><th class="r">End of plan</th><th class="r">Goal</th></tr></thead><tbody>${GOALK.concat(['rent', 'top', 'gcp']).map(k => { const d = KP[k]; const g = d.goal ? d.goal(S) : null; const ok = g != null ? met(S, k, end[k]) : null; return `<tr><td>${esc(d.name)}</td><td class="r">${esc(d.f(now[k]))}</td><td class="r" style="color:${ok == null ? 'inherit' : ok ? 'var(--good)' : 'var(--redtx)'}"><b>${esc(d.f(end[k]))}</b></td><td class="r note">${g != null ? esc(d.gtxt(g)) : ''}</td></tr>`; }).join('')}</tbody>`;
}

// ---------- people: ages, child care, schools, CUNY, elder care, labor ----------
function peopleView() {
  const L = S.lab, G = S.age, G0 = S.hist[0];
  const { fx, flags } = fxAll(S);
  const ages = [['Under 5', G.k04, G0.k04], ['5–17', G.k517, G0.k517], ['18–64', G.a1864, G0.a1864], ['65+', G.s65, G0.s65]];
  const pipe = {}; L.trainees.forEach(t => pipe[t.id] = (pipe[t.id] || 0) + t.n);
  const cap = trainCap(S, fx), asked = TRAIN.filter(t => !t.short).reduce((a, t) => a + S.plan.train[t.id], 0);
  const rows = SECTORS.map(x => [x.name, L.sectors[x.id] - x.jobs * 1000]);
  const now = SECTORS.map(x => [x.name, L.sectors[x.id]]);
  const cNeed = careNeed(S, flags);
  $('#v-labor').innerHTML = `<h1>People: a growing city that is also getting older</h1>
    <p class="lead">About 350,000 Viennese are 65 or older and their number keeps rising, while migration keeps the city young too. Every age group needs something different from the plan: kindergarten places for toddlers, schools for pupils, training for workers, carers for elders.</p>
    <div class="grid g2">
      <div class="card"><h2>Age groups now vs Q1 2027</h2>${ages.map(a => `<div class="hbar"><span>${esc(a[0])}</span><span class="tr"><i style="width:${a[1] / 1.4e6 * 100}%;background:var(--s1)"></i></span><span class="val">${k1(a[1])}</span></div><div class="note" style="margin:-2px 0 6px;text-align:right">${a[1] >= a[2] ? '+' : '−'}${k1(Math.abs(a[1] - a[2]))} since start</div>`).join('')}
        <p class="note">Births about 9 per 1,000 residents (model estimate); families with children make up a large share of people moving to the suburbs (assumption).</p></div>
      <div class="card"><h2>Older and younger residents</h2><div class="fig sm" id="ageFig"></div></div>
      <div class="card"><h2>Child care</h2>
        <div class="row sp"><span>Families wanting a seat</span><b class="num">${n0(cNeed)}</b></div>
        <div class="row sp"><span>Usable kindergarten places (city and private, incl. new ones)</span><b class="num">${n0(S.cc.usable ?? S.cc.seats)}</b></div>
        <div class="meter" style="margin:8px 0"><i class="${(S.cc.coverage ?? 0.7) >= S.goals.care / 100 ? 'ok' : ''}" style="width:${(S.cc.coverage ?? 0.7) * 100}%"></i></div>
        <p class="note">${flags.universal ? 'A legal right to a place from age one is law: more families with under-6s now ask for one.' : 'Today most families with children aged 2 to 5 use a place; far fewer under-2s do (assumption).'} New places in the pipeline: ${n0(S.cc.pipe.reduce((a, x) => a + x.n, 0))}. Vienna\'s kindergartens are free apart from meals. Places filled bring parents into work: +${L.lfpBoost.toFixed(2)} pts labour participation so far.</p></div>
      <div class="card"><h2>Schools and colleges</h2>
        <div class="row sp"><span>Pupils in compulsory schools</span><b class="num">${n0(S.ed.enroll)}</b></div>
        <div class="row sp"><span>Teachers and support staff still missing</span><b class="num">${n0(Math.max(0, S.ed.teacherGap))}</b></div>
        <div class="row sp"><span>Students at Vienna's universities and colleges</span><b class="num">${n0(S.cu.enroll)}</b></div>
        <div class="row sp"><span>Training seats asked / available</span><b class="num" style="color:${asked > cap ? 'var(--redtx)' : 'inherit'}">${n0(asked)} / ${n0(cap)}</b></div>
        <p class="note">Pupil numbers keep rising with migration and family reunification. The AMS training centres, the waff and the universities of applied sciences run your training programmes, so their capacity caps how fast you can retrain people.</p></div>
      <div class="card"><h2>Elder care</h2>
        <div class="row sp"><span>Residents 65+</span><b class="num">${n0(G.s65)}</b></div>
        <div class="row sp"><span>Home-care workers needed / working</span><b class="num">${n0(S.el.need ?? G.s65 * S.A.aideRatio)} / ${n0(S.el.aides)}</b></div>
        <div class="meter" style="margin:8px 0"><i class="${(S.el.ratio ?? 1) >= 0.98 ? 'ok' : 'bad'}" style="width:${Math.min(100, (S.el.ratio ?? 0.99) * 100)}%"></i></div>
        <p class="note">Home care is paid through the FSW and the federal care allowance; many carers come from Slovakia and Romania. A short course takes one quarter; better pay slows quitting.</p></div>
      <div class="card"><h2>Training pipeline</h2><div class="scroll"><table><thead><tr><th>Program</th><th class="r">Length</th><th class="r">In training</th><th class="r">Seats/yr</th></tr></thead><tbody>${TRAIN.map(t => `<tr><td>${esc(t.name)}</td><td class="r">${t.qtrs} qtrs</td><td class="r">${n0(pipe[t.id] || 0)}</td><td class="r">${n0(S.plan.train[t.id])}</td></tr>`).join('')}</tbody></table></div>
        <p class="note">Doctors take more than 24 quarters: anyone you start training now finishes after the plan ends. That is why real plans are written for 5 and 15 years at once.</p></div>
      <div class="card"><h2>Jobs by sector now</h2><p class="note">Starting point: about 1.0 million jobs in Vienna (model estimate). ${n0(L.unemployed)} residents unemployed (${pct(L.unemployed / L.lf * 100)}); ${n0(L.jg)} in the job guarantee.</p>${hbars(now, 'var(--s1)', v => k1(v))}</div>
      <div class="card"><h2>Change since Q1 2027</h2><p class="note">Finance and tech follow the business climate; construction, health and schools grow with training.</p>${hbars(rows, 'var(--good)', v => (v >= 0 ? '+' : '−') + k1(Math.abs(v)))}</div>
    </div>`;
  lineChart($('#ageFig'), [{ name: '65+', color: 'var(--s4)', pts: series('s65') }, { name: '', color: 'var(--s4)', pts: pseries('s65'), dash: true, dot: false }, { name: 'Ages 5–17', color: 'var(--s2)', pts: series('k517') }, { name: '', color: 'var(--s2)', pts: pseries('k517'), dash: true, dot: false }], { yf: v => k1(v), rlab: true });
}

// ---------- services: water, waste, safety, transit ----------
function servicesView() {
  const W = S.wt, WS = S.ws, SF = S.sf;
  $('#v-services').innerHTML = `<h1>The city underneath: water, waste, power and transport</h1>
    <p class="lead">Planning is not only new things. Pipes, trucks, trains and power lines must keep running, and they compete for the same money and workers.</p>
    <div class="grid g3">
      <div class="card kpi"><span class="l">Water used</span><span class="v num">${n0(W.mgd)}k m³/day</span><span class="d mu">mountain spring water from two pipelines from Styria and Lower Austria</span></div>
      <div class="card kpi"><span class="l">Water main breaks</span><span class="v num">${n0(W.breaks)}/yr</span><span class="d mu">about 600 a year at the start (estimate), 3,000 km of mains</span></div>
      <div class="card kpi"><span class="l">Typical household water, sewer and waste fees</span><span class="v num">€${n0(W.bill)}/yr</span><span class="d mu">model estimate; fees rise with the Valorisation Act</span></div>
      <div class="card kpi"><span class="l">Waste diverted from landfill</span><span class="v num">${pct(WS.divert)}</span><span class="d mu">collected separately (estimate); the rest is burned for district heating</span></div>
      <div class="card kpi"><span class="l">Waste burned in city plants</span><span class="v num">${WS.tons.toFixed(2)}M t/yr</span><span class="d mu">Spittelau, Flötzersteig and Pfaffenau turn it into heat and power</span></div>
      <div class="card kpi"><span class="l">Average commute</span><span class="v num">${S.d.commuteAvg.toFixed(1)} min</span><span class="d mu">one way; U-Bahn crowding ${S.d.crowd.toFixed(2)}× today's level</span></div>
    </div>
    <div class="grid g3" style="margin-top:14px">
      <div class="card"><h2>Water main breaks</h2><div class="fig sm" id="svW"></div><p class="note">Add money under "Water mains & sewers" in the Plan. Wiener Wasser renews about 30 km of mains a year (estimate).</p></div>
      <div class="card"><h2>Waste diverted</h2><div class="fig sm" id="svD"></div><p class="note">Vienna already collects organic waste in brown bins. Better sorting and reuse centres raise the rate.</p></div>
      <div class="card"><h2>Commute time by area</h2>${hbars(['BX', 'BK', 'MN', 'QN', 'SI'].map(b => [boroName(b), S.d.commute[b]]), 'var(--s1)', v => v.toFixed(1) + ' min')}<p class="note">Minutes one way. Crowding ${S.d.crowd.toFixed(2)}× today's level. Starting values are model estimates.</p></div>
    </div>`;
  const pair = (k, c) => [{ name: '', color: c, pts: series(k) }, { name: '', color: c, pts: pseries(k), dash: true, dot: false }];
  lineChart($('#svW'), pair('breaks', 'var(--s1)'), { yf: v => n0(v) });
  lineChart($('#svD'), pair('divert', 'var(--s3)'), { yf: v => pct(v, 0) });
}

// ---------- scenarios, uncertainty, sensitivity ----------
const SC_COL = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)'];
let scMetric = 'shortage', mcMetric = 'shortage', senMetric = 'shortage', senCache = null;
function scenProject(sc) { const c = lite(S); c.pol = clone(sc.pol); c.pending = clone(sc.pending); c.plan = clone(sc.plan); sc.w.forEach((w, i) => c.bor[i].w = w); for (let i = 0; i < Math.max(4, 20 - S.t); i++) step(c, { events: false }); return c.hist; }
function scenariosView() {
  const scs = S.scen || (S.scen = []);
  const res = scs.map(sc => ({ sc, h: scenProject(sc) }));
  const cur = proj(); const m = mc();
  const d = KP[scMetric];
  const sens = senCache && senCache.t === S.t && senCache.k === senMetric ? senCache.r : (senCache = { t: S.t, k: senMetric, r: sensitivity(S, senMetric) }).r;
  const smax = Math.max(...sens.map(x => Math.max(Math.abs(x.lo), Math.abs(x.hi)))) || 1;
  const sel = (id, v) => `<select id="${id}" aria-label="Indicator">${KPIS.filter(x => x.better !== 0 || x.k === 's65').map(x => `<option value="${x.k}" ${x.k === v ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>`;
  $('#v-scenarios').innerHTML = `<h1>Compare plans before you commit</h1>
    <p class="lead">Save your current laws and plan as a scenario, change them, save again, and compare where each leads by Q4 2031. Then check how sure you can be: 40 simulated futures with random shocks, and a test of which assumptions matter most.</p>
    <div class="card"><div class="row sp"><h2 style="margin:0">Scenarios</h2><div class="row"><input id="scName" type="text" aria-label="Scenario name" placeholder="Name, e.g. Vienna model" style="padding:9px 10px;border-radius:8px;border:1px solid var(--line);background:var(--panel);font-size:16px;min-height:44px;width:220px"><button class="btn go" id="scSave" ${scs.length >= 4 ? 'disabled' : ''}>Save current plan</button>${qm('scenario', 'saving a scenario')}</div></div>
      <p class="note">Up to four. Each is projected from today's state without random events.</p>
      <div class="row" style="margin:8px 0">${sel('scM', scMetric)}</div>
      <div class="fig" id="scFig"></div>
      <div class="scroll"><table><thead><tr><th>Indicator at end of plan</th><th class="r">Current plan</th>${res.map((r, i) => `<th class="r"><span style="color:${SC_COL[i]}">■</span> ${esc(r.sc.name)}</th>`).join('')}</tr></thead><tbody>
        ${GOALK.concat(['vote', 'rent', 'gcp']).map(k => { const kd = KP[k]; const cell = v => { const g = kd.goal ? kd.goal(S) : null; const ok = g != null ? met(S, k, v) : null; return `<td class="r" style="color:${ok == null ? 'inherit' : ok ? 'var(--good)' : 'inherit'}">${esc(kd.f(v))}</td>`; }; return `<tr><td>${esc(kd.name)}</td>${cell(cur[cur.length - 1][k])}${res.map(r => cell(r.h[r.h.length - 1][k])).join('')}</tr>`; }).join('')}
        <tr><td></td><td></td>${res.map((r, i) => `<td class="r"><button class="btn" data-load="${i}" style="min-height:36px;padding:6px 10px">Load</button> <button class="btn" data-del="${i}" style="min-height:36px;padding:6px 10px">Delete</button></td>`).join('')}</tr>
      </tbody></table></div></div>
    <div class="grid g2" style="margin-top:14px">
      <div class="card"><h2>How sure is this plan?</h2><p class="note">40 futures with random events (storms, downturns, federal cuts, heat waves) and each key assumption drawn ±15%.</p>
        <div class="row" style="margin:8px 0">${sel('mcM', mcMetric)}</div><div class="fig" id="mcFig"></div>
        <h3 style="margin-top:12px">Chance of meeting each goal</h3>${m.goalsMet.map(g => `<div class="hbar"><span>${esc(KP[g.k].name)}</span><span class="tr"><i style="width:${g.p * 100}%;background:${g.p >= 0.5 ? 'var(--good)' : 'var(--s1)'}"></i></span><span class="val">${pct(g.p * 100, 0)}</span></div>`).join('')}
        <div class="hbar"><span>Emergency budget freeze</span><span class="tr"><i style="width:${m.fcbP * 100}%;background:var(--red)"></i></span><span class="val">${pct(m.fcbP * 100, 0)}</span></div>
        <div class="hbar"><span>Losing the 2030 election</span><span class="tr"><i style="width:${m.loseP * 100}%;background:var(--red)"></i></span><span class="val">${pct(m.loseP * 100, 0)}</span></div></div>
      <div class="card"><h2>Which assumptions matter?</h2><p class="note">Each model assumption moved 25% down and up; bars show the change in the indicator at the end of the plan. Long bars are where better data would pay off most.</p>
        <div class="row" style="margin:8px 0">${sel('seM', senMetric)}</div>
        ${sens.slice(0, 10).map(x => `<div class="hbar tor"><span>${esc(x.name)}</span><span style="position:relative;height:14px;background:var(--panel2);border-radius:3px"><i style="position:absolute;top:0;height:100%;left:${50 + Math.min(0, x.lo) / smax * 50}%;width:${Math.abs(x.lo) / smax * 50}%;background:${x.lo * (KP[senMetric].better || 1) >= 0 ? 'var(--good)' : 'var(--red)'}"></i><i style="position:absolute;top:0;height:100%;left:${50 + Math.min(0, x.hi) / smax * 50}%;width:${Math.abs(x.hi) / smax * 50}%;background:${x.hi * (KP[senMetric].better || 1) >= 0 ? 'var(--good)' : 'var(--red)'};opacity:.6"></i><i style="position:absolute;left:50%;top:-2px;bottom:-2px;width:1px;background:var(--ink)"></i></span><span class="val">${esc(fmtD(senMetric, x.lo))} / ${esc(fmtD(senMetric, x.hi))}</span></div>`).join('')}
        <p class="note">Solid: assumption −25%. Faded: +25%. Green helps the goal, red hurts it.</p></div>
    </div>`;
  const ser = [{ name: 'Current plan', color: 'var(--ink)', pts: cur.map(h => [h.t, h[scMetric]]), w: 2.5 }].concat(res.map((r, i) => ({ name: r.sc.name, color: SC_COL[i], pts: r.h.map(h => [h.t, h[scMetric]]) })));
  lineChart($('#scFig'), [{ name: '', color: 'var(--ink2)', pts: series(scMetric), dot: false }].concat(ser), { yf: v => d.f(v), goal: d.goal ? d.goal(S) : null, rlab: true });
  const b = m.band[mcMetric], dm = KP[mcMetric];
  lineChart($('#mcFig'), [{ name: 'history', color: 'var(--ink)', pts: series(mcMetric), dot: false }, { name: 'median', color: 'var(--s1)', pts: b.map(x => [x.t, x.p50]), band: b.map(x => [x.t, x.p10, x.p90]) }], { yf: v => dm.f(v), goal: dm.goal ? dm.goal(S) : null });
  $('#scM').onchange = e => { scMetric = e.target.value; scenariosView(); };
  $('#mcM').onchange = e => { mcMetric = e.target.value; scenariosView(); };
  $('#seM').onchange = e => { senMetric = e.target.value; scenariosView(); };
  $('#scSave').onclick = () => { const nm = ($('#scName').value || '').trim().slice(0, 40) || `Scenario ${String.fromCharCode(65 + scs.length)}`; scs.push({ name: nm, pol: clone(S.pol), pending: clone(S.pending), plan: clone(S.plan), w: S.bor.map(b => b.w) }); save(); scenariosView(); };
  $$('#v-scenarios [data-del]').forEach(bt => bt.onclick = () => { scs.splice(+bt.dataset.del, 1); save(); scenariosView(); });
  $$('#v-scenarios [data-load]').forEach(bt => bt.onclick = () => { const sc = scs[+bt.dataset.load]; if (S.lost) { toast('You are out of office.'); return; } undoStack.push(JSON.stringify(S)); const fail = []; LAWS.forEach(l => { const want = sc.pol[l.id]; if (want === S.pol[l.id]) return; const o = l.opts.find(x => x.id === want); if (S.mode === 'real' && want !== l.opts[0].id && !(o.fx || {}).albany) { const v = councilVote(S, o); if (!v.pass) { fail.push(`${o.name} (${v.yes}–${v.no})`); return; } } S.pol[l.id] = want; }); S.pending = clone(sc.pending); S.plan = clone(sc.plan); sc.w.forEach((w, i) => S.bor[i].w = w); changed(); toast(`Loaded "${sc.name}" into your laws and plan.${fail.length ? ' The Council voted down: ' + fail.join(', ') + '.' : ''}`); scenariosView(); });
}
function fmtD(k, v) { const s = KP[k].f(Math.abs(v)).replace('+', ''); return (v >= 0 ? '+' : '−') + s; }

// ---------- budget ----------
function budgetView() {
  const B = S.b, F = S.fin; const rp = Object.entries(B.revParts || { '2027 budget (model)': 20.78 }), ep = Object.entries(B.expParts || { '2027 budget (model)': 20.78 });
  $('#v-budget').innerHTML = `<h1>${B.deficit >= -0.05 ? 'The budget balances' : 'The plan runs a ' + bn(-B.deficit) + ' yearly deficit'}</h1>
    <p class="lead">Vienna borrows for investment, but the Austrian Stability Pact caps how far each state and city may go into the red, and the city has promised to cut new borrowing from about €2.6B in 2025 to €1.46B in 2027 and on down from there. Departments can absorb some shortfall through service cuts. Next come reserves (about €0.8B, model estimate). After that, four deficit quarters in a row freeze new programmes. Most revenue is Vienna's share of federal taxes, which the city cannot set; its own levies are on the Taxes tab.</p>
    <div class="grid g4">
      <div class="card kpi"><span class="l">Revenue</span><span class="v num">${bn(B.rev)}</span><span class="d mu">per year, annualized</span></div>
      <div class="card kpi"><span class="l">Plan loans taken</span><span class="v num">${bn(B.newDebt)}</span><span class="d mu">headroom left ≈ ${bn(B.headroom)} (assumption)</span></div>
      <div class="card kpi"><span class="l">Reserves left</span><span class="v num">${bn(B.reserves ?? 0.8)}</span><span class="d mu">credit standing ${esc(ratingName(S.fin.notch).replace(' (rating scale)', ''))}, loans at ${pct((S.fin.rate ?? S.A.bondRate) * 100, 2)}</span></div>
      <div class="card kpi"><span class="l">High earners index</span><span class="v num">${S.ec.top.toFixed(0)}</span><span class="d mu">business climate ${S.ec.climate.toFixed(0)}</span></div>
    </div>
    <div class="grid g2" style="margin-top:14px">
      <div class="card"><h2>Where the money comes from</h2>${hbars(rp, 'var(--s1)', v => bn(v))}</div>
      <div class="card"><h2>Where it goes</h2>${hbars(ep, 'var(--s2)', v => bn(v))}</div>
    </div>
    <div class="card" style="margin-top:14px"><h2>Operating balance, € billion per year</h2><div class="fig" id="defFig"></div></div>
    <div class="grid g2" style="margin-top:14px">
      <div class="card"><h2>Lenders and credit standing</h2>
        <div class="grid kp2" style="grid-template-columns:repeat(2,minmax(0,1fr))">
          <div class="kpi"><span class="l">Credit standing</span><span class="v num">${esc(ratingName(F.notch).replace(' (rating scale)', ''))}</span><span class="d mu">outlook ${F.outlook < 0 ? 'negative' : 'stable'}</span></div>
          <div class="kpi"><span class="l">Cost of new loans</span><span class="v num">${pct((F.rate ?? S.A.bondRate) * 100, 2)}</span><span class="d mu">+0.25 points per notch lost</span></div>
          <div class="kpi"><span class="l">Economy</span><span class="v num">${F.recession > 0 ? 'Recession' : 'Growing'}</span><span class="d mu">${F.recession > 0 ? F.recession + (F.recession === 1 ? ' quarter left' : ' quarters left') : 'pension change ' + bn(F.pensionAdj) + '/yr'}</span></div>
        </div><p class="note" style="margin-top:8px">Vienna borrows mostly from the federal financing agency (ÖBFA) and banks; it is treated like Austria (AA+). In the model, two years of stress costs a notch and three good years win one back.</p></div>
      <div class="card"><h2>Reserves, € billion</h2><div class="fig sm" id="poR"></div><p class="note">Reserves and unspent funds from earlier years. They cover one-time gaps, not a lasting deficit.</p></div>
    </div>`;
  lineChart($('#poR'), [{ name: '', color: 'var(--s1)', pts: series('reserves') }, { name: '', color: 'var(--s1)', pts: pseries('reserves'), dash: true, dot: false }], { yf: v => bn(v), zero: true });
  lineChart($('#defFig'), [{ name: 'balance', color: 'var(--ink)', pts: series('deficit'), w: 2.5 }, { name: 'projection', color: 'var(--red)', pts: pseries('deficit'), dash: true }], { yf: v => bn(v), zeroLine: true });
}

// ---------- trends ----------
const TR_DEF = ['shortage', 'shelter', 'insec', 'margin', 'care', 'vote'];
let trSel = TR_DEF.slice();
function trendsView() {
  $('#v-trends').innerHTML = `<h1>Trends to plan from</h1>
    <p class="lead">Each chart shows the simulated history (solid), your plan's projection (dashed) and the goal. Below: the real historical series the model starts from.</p>
    <div class="grid g3">${trSel.map((k, i) => `<div class="card"><select aria-label="Metric" data-i="${i}">${KPIS.map(d => `<option value="${d.k}" ${d.k === k ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select><div class="fig sm" id="tr${i}"></div></div>`).join('')}</div>
    <h2 style="margin-top:26px">Real data behind the model</h2>
    <div class="grid g3">
      <div class="card"><h3>${esc(HIST.population.label)}</h3><div class="fig sm" id="hPop"></div><p class="note">${esc(HIST.population.src)}. Vienna shrank for decades after 1910's 2.1 million and has grown fast since 2001.</p></div>
      <div class="card"><h3>${esc(HIST.completions.label)}</h3>${hbars(HIST.completions.rows, 'var(--s1)', v => n0(v))}<p class="note">${esc(HIST.completions.src)}. Completions are still high from projects started before 2022, but permits collapsed: the pipeline is thinning.</p></div>
      <div class="card"><h3>Energy: leaving gas <button type="button" class="qm" data-help="g:zonej" aria-label="What does this mean?">?</button></h3>${hbars([['Highest power use, winter evening (MW, model)', 1750], ['Firm supply today (MW, model)', 2300], ['Gas heating systems to replace by 2040', 600000]], 'var(--s4)', v => n0(v))}<p class="note">About 600,000 Viennese homes still heat with gas. The city's plan "Raus aus Gas" aims to replace all of them by 2040 with district heating and heat pumps, which raises winter power demand. Peak and firm supply are model figures. Source: City of Vienna, Raus aus Gas.</p></div>
    </div>`;
  $$('#v-trends select').forEach(sel => sel.onchange = () => { trSel[+sel.dataset.i] = sel.value; trendsView(); });
  trSel.forEach((k, i) => { const d = KP[k]; lineChart($('#tr' + i), [{ name: d.name, color: 'var(--ink)', pts: series(k) }, { name: 'projection', color: 'var(--red)', pts: pseries(k), dash: true, dot: false }], { yf: v => d.f(v), goal: d.goal ? d.goal(S) : null }); });
  lineChart($('#hPop'), [{ name: 'population', color: 'var(--s1)', pts: HIST.population.pts }], { xf: x => String(x), yf: v => v.toFixed(1) + 'M' });
}

// ---------- learn ----------
// ---------- learn: an illustrated course ----------
const LILL = {
  ledger: `<svg viewBox="0 0 300 300"><rect class="pap sk" x="34" y="20" width="232" height="262" stroke-width="5"/><rect class="ink" x="34" y="20" width="232" height="34"/>${[0, 1, 2, 3, 4, 5, 6].map(i => `<rect class="ink" x="50" y="${74 + i * 26}" width="200" height="2"/>`).join('')}<rect class="ink" x="148" y="62" width="4" height="200"/>${[[64, 70, 'ink'], [64, 44, 'ink'], [64, 58, 'red']].map((b, i) => `<rect class="${b[2]}" x="${58 + i * 28}" y="${240 - b[1] - [0, 70, 114][i]}" width="22" height="${b[1]}"/>`).join('')}${[[58, 'ink'], [76, 'red'], [38, 'ink']].map((b, i) => `<rect class="${b[1]}" x="${168 + i * 28}" y="${240 - b[0] - [0, 58, 134][i]}" width="22" height="${b[0]}"/>`).join('')}</svg>`,
  fog: `<svg viewBox="0 0 300 300">${(() => { let r = 7, g = '', x = 8; const R = () => (r = r * 16807 % 2147483647) / 2147483647; while (x < 292) { const w = 16 + R() * 26, h = 50 + R() * 120; g += `<rect class="ink" x="${x}" y="${290 - h}" width="${w}" height="${h}"/>`; x += w + 4; } return g; })()}${Array.from({ length: 60 }, (_, i) => `<circle class="pap" cx="${(i * 47) % 290 + 6}" cy="${120 + (i * 31) % 150}" r="${6 + (i % 5) * 3}" opacity=".85"/>`).join('')}<circle class="pap sk" cx="92" cy="72" r="48" stroke-width="9"/><circle class="red" cx="92" cy="72" r="18"/><rect class="ink" x="128" y="98" width="70" height="16" transform="rotate(35 128 98)"/></svg>`,
  factory: `<svg viewBox="0 0 300 300"><polygon class="ink" points="20,280 20,150 80,190 80,150 140,190 140,150 200,190 200,280"/><rect class="ink" x="214" y="70" width="34" height="210"/><circle class="pap sk" cx="231" cy="48" r="16" stroke-width="5"/><circle class="pap sk" cx="252" cy="24" r="11" stroke-width="5"/>${[0, 1, 2].map(i => `<rect class="pap" x="${40 + i * 52}" y="222" width="26" height="26"/>`).join('')}<polygon class="red" points="146,282 196,240 286,240 286,282"/><text x="232" y="270" text-anchor="middle" style="font:800 15px var(--display);fill:var(--paper)">reserve</text><polyline class="skr" fill="none" stroke-width="9" points="20,120 60,120 60,96 100,96 100,72 140,72 140,48 180,48"/></svg>`,
  queue: `<svg viewBox="0 0 300 300"><rect class="ink" x="170" y="40" width="120" height="240"/><rect class="pap" x="186" y="64" width="88" height="96"/>${[0, 1, 2].map(i => `<rect class="ink" x="186" y="${90 + i * 26}" width="88" height="4"/>`).join('')}<rect class="red" x="196" y="78" width="16" height="12"/><rect class="red" x="186" y="176" width="88" height="22"/><text x="230" y="192" text-anchor="middle" style="font:800 14px var(--display);fill:var(--paper)">STORE</text>${[0, 1, 2, 3, 4].map(i => `<circle class="${i === 2 ? 'red' : 'ink'}" cx="${148 - i * 30}" cy="${178 + (i % 2) * 4}" r="11"/><rect class="${i === 2 ? 'red' : 'ink'}" x="${137 - i * 30}" y="${194 + (i % 2) * 4}" width="22" height="58"/><rect class="ink" x="${140 - i * 30}" y="${252 + (i % 2) * 4}" width="6" height="28"/><rect class="ink" x="${150 - i * 30}" y="${252 + (i % 2) * 4}" width="6" height="28"/>`).join('')}</svg>`,
  border: `<svg viewBox="0 0 300 300">${[30, 60, 90, 70, 110, 80, 50].map((h, i) => `<rect class="ink" x="${16 + i * 24}" y="${200 - h}" width="20" height="${h}"/>`).join('')}<rect class="ink" x="0" y="200" width="300" height="8"/>${[0, 1, 2, 3, 4, 5, 6, 7].map(i => `<rect class="red" x="192" y="${12 + i * 36}" width="8" height="22"/>`).join('')}<rect class="ink" x="214" y="150" width="62" height="40"/><rect class="ink" x="276" y="164" width="18" height="26"/><circle class="red" cx="232" cy="194" r="9"/><circle class="red" cx="280" cy="194" r="9"/><polygon class="red" points="214,236 270,236 270,224 294,246 270,268 270,256 214,256"/><text x="96" y="252" text-anchor="middle" style="font:800 18px var(--display);fill:var(--ink)">Federal · EU</text></svg>`,
  tub: `<svg viewBox="0 0 300 300"><rect class="ink" x="196" y="18" width="70" height="20"/><rect class="ink" x="196" y="18" width="20" height="70"/><path class="pap sk" d="M24 120 H276 V210 Q276 262 224 262 H76 Q24 262 24 210 Z" stroke-width="7"/><path class="red" d="M28 168 H272 V210 Q272 258 224 258 H76 Q28 258 28 210 Z"/><rect class="ink" x="20" y="132" width="262" height="4"/><rect class="red" x="202" y="88" width="8" height="82"/><rect class="ink" x="60" y="262" width="12" height="26"/><rect class="ink" x="228" y="262" width="12" height="26"/></svg>`,
  crane: `<svg viewBox="0 0 300 300"><rect class="ink" x="70" y="40" width="16" height="250"/><rect class="ink" x="20" y="40" width="270" height="14"/><polygon class="ink" points="78,10 70,40 86,40"/><rect class="ink" x="246" y="54" width="3" height="90"/><rect class="red" x="226" y="144" width="44" height="30"/>${[0, 1, 2, 3].map(r => [0, 1, 2].map(c => `<rect class="${r === 0 && c === 2 ? 'red' : 'ink'}" x="${118 + c * 46}" y="${200 + r * 22}" width="40" height="18"/>`).join('')).join('')}<polygon class="red" points="0,290 300,290 300,300 0,300"/></svg>`,
};
const UNITS = [
  { id: 'u1', ill: 'ledger', title: 'The plan is a balance sheet', go: [['plan', 'Plan & balances'], ['economy', 'Economy']],
    body: `<p>From 1928 the Soviet planning office Gosplan drew up <b>material balances</b>: sheets in physical units, tonnes of steel, tractors, hours of labor. For every good, sources (production, imports, stocks) had to equal uses (factories, households, exports). The Plan page is such a sheet for Vienna.</p>
    <p>Every output is an input to something else. Wassily Leontief's input–output tables (Nobel 1973) and Leonid Kantorovich's linear programming (Nobel 1975) were invented to keep thousands of balances consistent at once. The solver on the Plan page does a small version: it tries thousands of combinations against the full model. When it cannot reach a goal, a law, not a budget line, is usually the real limit.</p>`,
    toy: 'balance' },
  { id: 'u2', ill: 'fog', title: 'What planners cannot see', go: [['scenarios', 'Scenarios'], ['economy', 'Data gap on Economy']],
    body: `<p>Ludwig von Mises (1920) argued that without market prices planners cannot know what things really cost. Friedrich Hayek (1945) added that the knowledge needed is scattered across millions of people and much of it is never written down. Oskar Lange (1936) replied that planners could find prices by trial and error, raising a price when queues form and cutting it when stock piles up.</p>
    <p>Planners also face the future. Storms, recessions and federal politics break every plan, so modern bureaus run many simulated futures and report ranges, not single numbers. And demography moves slowly but surely: a child born today is a pupil in five years and a worker in eighteen; a doctor takes seven years to train.</p>`,
    toy: null },
  { id: 'u3', ill: 'factory', title: 'Inside the planned enterprise', go: [['laws', 'How firms are run (Laws)'], ['economy', 'Economy']],
    body: `<p>Planners only see what enterprises report. If a manager is judged on hitting an output target and next year's target is set from this year's result, it pays to hide spare capacity, to ask for more inputs than needed and to book work that is not finished. Joseph Berliner documented these habits in Soviet factories (1957); Martin Weitzman showed why this <b>ratchet</b> makes them rational (1980).</p>
    <p>János Kornai named the deeper cause the <b>soft budget constraint</b>: if the state always covers losses, nobody has to economise. Fast programmes also leak money, and big projects already run late: the U2/U5 line opens years behind schedule. When more projects start than there are workers to build them, projects stall half-finished, the investment cycle seen in every planned economy.</p>`,
    toy: 'ratchet' },
  { id: 'u4', ill: 'queue', title: 'Queues, waiting lists and black markets', go: [['services', 'Services'], ['economy', 'Queues on Economy']],
    body: `<p>When something is priced below what it costs to supply, it is rationed by waiting instead of by price. Kornai's <i>Economics of Shortage</i> (1980) showed how this becomes chronic. Vienna lives with a mild version: council flats need two years of residence and a "Wohn-Ticket", and people wait months to years for one, while cheap old leases are passed on and rarely come free.</p>
    <p>In the USSR wages grew faster than goods, so households sat on savings they could not spend, a "monetary overhang". A city inside the euro economy cannot trap money that way: people spend it in Lower Austria, online or on the private market. What the city does get is <b>spillover</b>: rationed public goods push demand onto private ones, and an informal market grows where controls bite.</p>`,
    toy: 'queue' },
  { id: 'u5', ill: 'border', title: 'A city is not a country', go: [['taxes', 'Taxes'], ['politics', 'Politics']],
    body: `<p>Vienna cannot print money, control borders or set most taxes. People and firms can leave with a moving van, often only to Lower Austria. The city imports nearly all its food and much of its power, paid for with euros earned by services, tourism, research and public administration. Federal law governs rents, taxes and residence permits; the constitution and EU law require compensation for anything taken from owners.</p>
    <p>Vienna is both a city and one of Austria's nine states, so its City Council is also a state parliament. Even so, it sets only small levies (the U-Bahn levy, the overnight tax, fees); income, wealth and payroll taxes are federal, and about two-fifths of the city's money is its share of them. Every law needs 51 of 100 City Council votes, and the Stability Pact limits borrowing. Realistic mode keeps all of this in force; Sandbox lifts it so you can see the pure planning problem.</p>`,
    toy: null },
  { id: 'u6', ill: 'tub', title: 'Planning against a carbon budget', go: [['climate', 'Climate'], ['plan', 'Climate investment (Plan)']],
    body: `<p>The climate is a planning problem with a hard limit. Scientists estimate how much more CO₂ the world can emit for an even chance of holding warming to 1.5 °C: about 130 billion tonnes from the start of 2026, roughly three years of today's emissions. Pathways that respect that budget cut global emissions about 43% below 2019 by 2030 and 60% by 2035.</p>
    <p>In this model Vienna emits about 4 million tonnes a year from its buildings, traffic and waste (the city's own climate count is larger, as it also includes industry and the power plants). Most comes from gas heating and from cars. The city's Climate Law of 2025 aims for climate neutrality by 2040. Retrofits, heat pumps, wind and solar, electric buses and better transit bring emissions down; more people, more jobs, more floor space and crowded trains push them up. Building homes costs carbon too: concrete and steel carry "embodied" emissions before anyone moves in.</p>`,
    toy: 'tub' },
];
const TIMELINE = [
  [1920, 'idea', 'Mises: no prices, no calculation', 'Argues that a socialist economy cannot compare costs rationally.'],
  [1921, 'plan', 'Gosplan founded', 'The Soviet State Planning Committee begins work.'],
  [1923, 'city', 'Red Vienna builds', 'By 1934 the city has built about 64,000 municipal flats, paid for by a housing tax.'],
  [1928, 'plan', 'First Five-Year Plan', 'Material balances in physical units steer Soviet industry.'],
  [1936, 'idea', 'Lange replies', 'Planners can find prices by trial and error.'],
  [1941, 'idea', 'Leontief\'s input–output tables', 'Every industry\'s inputs and outputs in one table.'],
  [1945, 'idea', 'Hayek on dispersed knowledge', 'The knowledge a plan needs is spread across millions of people.'],
  [1957, 'idea', 'Berliner\'s factory managers', 'Interviews show managers hiding capacity and hoarding inputs.'],
  [1965, 'plan', 'Kosygin reform', 'Soviet firms are judged partly on sales and profit, not only output.'],
  [1971, 'plan', 'Project Cybersyn', 'Chile links factories by telex to a control room; ended by the 1973 coup.'],
  [1980, 'idea', 'Kornai and Weitzman', 'Economics of Shortage; the ratchet principle.'],
  [1989, 'city', 'Porto Alegre budget', 'Residents vote on part of the city\'s investment budget.'],
  [1991, 'plan', 'The Soviet Union dissolves', 'Central planning ends across most of Eastern Europe.'],
  [1996, 'city', 'Kerala People\'s Plan', '35–40% of the state\'s plan budget goes to local councils.'],
  [2015, 'climate', 'Paris Agreement', 'Nations agree to aim for 1.5 °C.'],
  [2019, 'city', 'Vienna\'s subsidised-housing zoning', 'Two-thirds of new homes on rezoned land must be subsidised.'],
  [2021, 'city', 'Berlin rent cap voided', 'The Constitutional Court rules that rent law is federal.'],
  [2025, 'climate', 'Vienna Climate Law', 'Climate neutrality by 2040 becomes law.'],
  [2026, 'city', 'Austria\'s rent brake', 'Regulated rents may rise at most 1% in 2026 and 2% in 2027.'],
];
const MYTHS = [
  { m: 'Planned economies never grew.', e: 'The Soviet economy grew fast from 1928 into the 1960s, mainly by moving farm workers into industry and investing heavily, then slowed sharply from the 1970s (Allen 2003). Planning was good at mobilizing resources and bad at using them efficiently.' },
  { m: 'Rent control is free.', e: 'San Francisco\'s 1994 expansion of rent control kept tenants in their homes, but landlords converted or sold about 15% of covered rental housing, which pushed up rents elsewhere in the city (Diamond, McQuade & Qian 2019).' },
  { m: 'Today\'s computers would solve the calculation problem.', e: 'Cockshott and Cottrell (1993) argue that the sums are now easy. Critics answer that Hayek\'s problem was never arithmetic: a computer still depends on honest reports, and the ratchet gives managers reasons not to report honestly.' },
  { m: 'Public housing always fails.', e: 'Vienna\'s city landlord manages around 220,000 flats that are well kept and mixed-income, which holds down rents across the whole market. Design, funding and who is allowed to live there matter more than ownership alone.' },
  { m: 'If you tax the rich, they all leave.', e: 'Studies of New Jersey\'s millionaire tax found little migration (Young & Varner 2011). Newer work on California finds a larger response among top earners, through moving and reporting less income (Rauh & Shyu 2024). Some leave; most do not.' },
  { m: 'More police is the only thing that cuts crime.', e: 'More officers do cut violent crime: about 3% for every 10% more police (Chalfin & McCrary 2018). But summer jobs, violence interrupters and stable housing also prevent violence, without the extra low-level arrests that more policing brings (Heller 2014; Chalfin et al. 2022).' },
  { m: 'Electric heat cuts emissions automatically.', e: 'A heat pump uses far less energy than a gas boiler, but its emissions depend on the grid. While Vienna still burns gas for power and district heat, part of the saving is lost. Clean power and electrification have to move together.' },
];
const QUIZ = [
  { q: 'Who argued that the knowledge a plan needs is scattered across millions of people?', a: ['Oskar Lange', 'Friedrich Hayek', 'Wassily Leontief'], c: 1, x: 'Hayek, "The use of knowledge in society" (1945). Lange argued planners could find prices by trial and error.' },
  { q: 'Next year\'s target is set from this year\'s output. What does a sensible manager do?', a: ['Produces as much as possible', 'Hits the target with a little to spare and hides the rest', 'Asks for fewer inputs'], c: 1, x: 'That is Weitzman\'s ratchet: overshooting today only raises tomorrow\'s target.' },
  { q: 'A city sells bread at half of what it costs and does not ration it. What happens?', a: ['Bread gets cheaper everywhere', 'Queues form and a second market appears', 'Bakeries produce more'], c: 1, x: 'Demand rises and private supply falls, so goods are rationed by waiting, and some resell at higher prices.' },
  { q: 'Which levy can Vienna\'s City Council set on its own?', a: ['The U-Bahn levy on employers', 'The income tax', 'VAT'], c: 0, x: 'Income tax and VAT are federal; Vienna only gets a share of what they bring in.' },
  { q: 'How many Viennese homes still heat with gas?', a: ['About 60,000', 'About 600,000', 'About 1.6 million'], c: 1, x: 'About 600,000 gas heating systems must be replaced by 2040 under "Raus aus Gas".' },
  { q: '1.5 °C pathways cut global emissions by about how much below 2019 by 2030?', a: ['10%', '43%', '90%'], c: 1, x: 'IPCC AR6: about 43% by 2030 and 60% by 2035.' },
];
function toyHTML(k) {
  if (k === 'balance') return `<div class="toy" id="toyBal"><h4>Try it: balance the homes plan</h4>
    <div class="toyc"><label>Homes to build this year <b id="tbH"></b><input type="range" id="tbHomes" min="1000" max="15000" step="500" value="6000"></label>
    <label>Apprentices trained last year <b id="tbA"></b><input type="range" id="tbApp" min="0" max="6000" step="250" value="1000"></label>
    <label>Capital budget for homes <b id="tbB"></b><input type="range" id="tbBud" min="0.5" max="5" step="0.1" value="2"></label></div>
    <div id="tbOut"></div><p class="note">Coefficients from the game: 1.6 worker-years and €300,000 per public home; 5,000 construction workers free for public work; 60% of apprentices are useful in their first year.</p></div>`;
  if (k === 'ratchet') return `<div class="toy" id="toyRat"><h4>Try it: you run a cement works</h4><p>Your plant can make <b>100</b> units a year. This year's target is 80. Each year the target becomes 5% more than what you produced. Meet it: bonus 10, plus 1 per unit over. Miss it: penalty 10.</p>
    <div class="toyc rat">${[0, 1, 2, 3, 4].map(i => `<label>Year ${i + 1}<input type="range" data-y="${i}" min="60" max="100" step="1" value="100"><b></b></label>`).join('')}</div>
    <div class="row"><button class="btn" data-rs="all">Work flat out</button><button class="btn" data-rs="hide">Just meet each target</button></div><div id="trOut"></div></div>`;
  if (k === 'queue') return `<div class="toy" id="toyQ"><h4>Try it: set the price of a basket of food</h4>
    <div class="toyc"><label>Price, as a share of what it costs to supply <b id="tqP"></b><input type="range" id="tqPrice" min="40" max="130" step="5" value="60"></label>
    <label class="chk"><input type="checkbox" id="tqPub"> City stores fill the gap at the low price</label></div><div id="tqOut"></div><p class="note">Stylised: demand falls 0.6% and private supply rises 1% for each 1% rise in price.</p></div>`;
  if (k === 'tub') return `<div class="toy" id="toyT"><h4>Try it: how fast must emissions fall?</h4>
    <div class="toyc"><label>Cut emissions each year by <b id="ttR"></b><input type="range" id="ttRate" min="0" max="25" step="1" value="5"></label>
    <p class="note" style="margin:0">Budget: Vienna's equal share per person of what the world has left, about 28 Mt at the start of 2027.</p></div>
    <div class="fig" id="ttFig" style="height:240px"></div><div id="ttOut"></div><p class="note">Assumes 4 Mt in 2027. A global budget of about 130 Gt from the start of 2026 (Forster et al. 2026); the city used about 4 Mt of an equal share in 2026.</p></div>`;
  return '';
}

// ---------- guide: how the game works, as a reference page ----------
const GUIDE_PAGES = {
  decide: 'Every choice for this quarter in one place, with what you changed and what needs attention.',
  overview: 'The ten targets for 2031: where you started, where you are, and where you are heading.',
  laws: 'Change the rules: rent, land, energy, food, safety and more. Some need the City Council, some need federal law.',
  taxes: 'Draft a levy package and see who pays. A few levies are the city\'s own; most taxes need federal law.',
  plan: 'Invest and train, and check that homes, builders, power and money add up. Red rows are shortfalls.',
  economy: 'Tourist flats, shops, firms and commuters, plus what happens inside the plan: queues, hoarding, black markets and graft.',
  map: 'The 23 districts. Compare neighbourhoods and set where new public homes go first.',
  labor: 'Homelessness and the safety net, schools, kindergartens and elder care, city hiring, migration and an ageing population.',
  services: 'Water, waste, power, the U-Bahn, new lines, roads, food and hospitals: the systems that must keep working.',
  justice: 'Violent crime, drugs, prisons and evictions, with the evidence behind each lever. The police are federal.',
  climate: 'Emissions against the 1.5 °C path, what the city can do about energy, heat deaths and flood protection.',
  politics: 'City Council parties, the federal government, unions, protest and public support, and the tools to shape the City Council.',
  budget: 'Where the money comes from and where it goes, borrowing limits and the yearly budget calendar. Four deficit quarters freeze new spending.',
  scenarios: 'Save versions of your plan and compare them across 40 possible futures.',
  viz: 'Build your own chart from any indicators.',
  trends: 'Your simulated history next to real historical data.',
  learn: 'Six short lessons on how planning works and where it breaks.',
  sources: 'Every figure and where it comes from, with checks on the model itself.',
  updates: 'What changed in the game after real events in Vienna, newest first.',
};
function guideSteps() {
  const lawCh = LAWS.some(l => S.pol[l.id] !== l.opts[0].id) || Object.keys(S.pending || {}).length > 0, gv = S.gv || {};
  return [
    { done: gv.decide != null, h: 'Open Decisions', p: 'See every choice for this quarter and what needs attention first.', go: 'decide', b: 'Open Decisions' },
    { done: lawCh, h: 'Change one law', p: 'Pick a new option on the Laws page. Watch the City Council count on the card before you click.', go: 'laws', b: 'Open Laws' },
    { done: (S.plan.cap.build || 0) > 0, h: 'Invest in new homes', p: 'On Plan & balances, give "Public housing construction" money, then check whether there are enough builders.', go: 'plan', b: 'Open Plan & balances' },
    { done: S.t >= 1, h: 'Run the first quarter', p: 'Press Run quarter in the top bar. Three months pass and a report explains what happened.', run: true, b: 'Run quarter' },
    { done: S.t >= 1 && (gv.overview ?? -1) >= 1, h: 'Check the control figures', p: 'See how far each target moved, and what the dashed lines now project for 2031.', go: 'overview', b: 'Open Control figures' },
  ];
}
function guideView() {
  try { localStorage.setItem('pb-guide', '1'); } catch (e) { }
  const st = guideSteps(), nDone = st.filter(x => x.done).length;
  const node = (go, t, d) => `<button class="gnode" data-go="${go}"><b>${esc(t)}</b><span>${esc(d)}</span></button>`;
  const col = (h, items, cls = '') => `<div class="gcol ${cls}"><h4>${esc(h)}</h4>${items.join('')}</div>`;
  $('#v-guide').innerHTML = `<div class="course guide">
  <header class="chero"><div class="chero-t"><h1 class="ph">How the game works</h1><p class="lead">A reference for while you play: what one quarter looks like, what each page is for, and how your choices travel through the city and come back to you.</p>
    <div class="row"><button class="btn" id="gIntro">Replay the short intro</button><a class="btn" href="#g-first">First game in five moves</a></div></div>
    <div class="ill chero-i">${ILL.quarter}</div></header>

  <section class="gsec" id="g-loop"><h2>One quarter, step by step</h2>
    <p class="note">The game runs from January 2027 to December 2031: 20 quarters of three months each.</p>
    <ol class="gloop">
      <li><b>Decide</b><span>Change laws, taxes, investment and training. Nothing happens yet; you can undo.</span><button class="btn" data-go="decide">Decisions</button></li>
      <li><b>Run the quarter</b><span>Press Run quarter. Votes are counted, money is spent, and three months pass, with storms or recessions possible.</span></li>
      <li><b>Read the report</b><span>A report lists what passed, what failed and what changed. Events explain the surprises.</span></li>
      <li><b>Adjust</b><span>Check the control figures and the red rows on Plan & balances, then decide again.</span><button class="btn" data-go="overview">Control figures</button></li>
    </ol>
    <p class="gback" aria-hidden="true">↺ and again, 20 times</p>
  </section>

  <section class="gsec" id="g-pages"><h2>Every page in one sentence</h2>
    <div class="gpages">${TAB_GROUPS.filter(([g, ids]) => ids.some(id => GUIDE_PAGES[id])).map(([g, ids]) => `<div><h4>${esc(g)}</h4>${ids.filter(id => GUIDE_PAGES[id]).map(id => `<button class="gpage" data-go="${id}"><b>${esc(TABS.find(x => x[0] === id)[1])}</b><span>${esc(GUIDE_PAGES[id])}</span></button>`).join('')}</div>`).join('')}</div>
  </section>

  <section class="gsec" id="g-model"><h2>How the model connects</h2>
    <p class="note">Follow the arrows. Every box opens the page where you see or change it. The loop back is what makes it hard: results change public support, and support decides what you can do next.</p>
    <div class="gflow">
      ${col('1 · You choose', [node('laws', 'Laws', 'the rules'), node('taxes', 'Taxes', 'who pays'), node('plan', 'Investment and training', 'what gets built, who learns what')], 'gin')}
      <div class="garr" aria-hidden="true"></div>
      ${col('2 · Resources must add up', [node('budget', 'Money', 'budget, reserves, borrowing'), node('labor', 'Workers', 'builders, nurses, teachers'), node('plan', 'Land, power, materials', 'sites, grid, agency capacity')])}
      <div class="garr" aria-hidden="true"></div>
      ${col('3 · Results', [node('overview', 'Ten targets for 2031', 'homes, homelessness, hunger, power, emissions, jobs, health, kindergarten, support, budget'), node('map', 'Who gains, where', '23 districts, income groups')])}
      <div class="garr" aria-hidden="true"></div>
      ${col('4 · Reaction', [node('overview', 'Public support', 'rises with results, falls with costs and shortages'), node('labor', 'People and firms move', 'high earners, commuters, landlords')])}
      <div class="garr" aria-hidden="true"></div>
      ${col('5 · Who can stop you', [node('politics', 'City Council', '51 of 100 votes'), node('politics', 'Federal government', 'tenancy law, taxes, police'), node('budget', 'Stability Pact', 'borrowing limits and interest'), node('politics', 'Voters', 'April 2030'), node('politics', 'EU', 'state-aid and procurement rules')], 'gout')}
    </div>
    <div class="gloopback"><span>Support and these gatekeepers decide which choices are open to you next quarter</span></div>
    <p class="note" style="margin-top:20px">From outside: storms, heat, recessions and gas-price swings hit step 3 at random (<button class="lnk" data-go="climate">Climate</button>, <button class="lnk" data-go="economy">Economy</button>). Delays: a home takes about two years from start to keys, a trained nurse even longer, so today's choices show up in 2029 and 2030.</p>
  </section>

  <section class="gsec" id="g-first"><h2>First game in five moves</h2>
    <p class="note">These tick themselves off as you play. ${nDone} of ${st.length} done.</p>
    <ol class="gfirst">${st.map((x, i) => `<li class="${x.done ? 'done' : ''}"><span class="gchk" aria-hidden="true">${x.done ? '✓' : i + 1}</span><div><b>${esc(x.h)}</b>${x.done ? ' <span class="note">done</span>' : ''}<p>${esc(x.p)}</p></div>${x.done ? '' : x.run ? `<button class="btn go" id="gRun">${esc(x.b)}</button>` : `<button class="btn" data-go="${x.go}">${esc(x.b)}</button>`}</li>`).join('')}</ol>
    ${nDone === st.length ? '<p><b>That is the whole loop.</b> From here on, the Decisions page tells you what needs attention each quarter.</p>' : ''}
  </section></div>`;
  const v = $('#v-guide');
  $$('[data-go]', v).forEach(x => x.onclick = () => { tab = x.dataset.go; render(); window.scrollTo({ top: 0 }); try { history.replaceState(null, '', '#' + tab); } catch (e) { } });
  $('#gIntro').onclick = () => openIntro(0);
  const r = $('#gRun'); if (r) r.onclick = () => { const n = $('#next'); if (n) n.click(); };
  const a = v.querySelector('a[href="#g-first"]'); if (a) a.onclick = e => { e.preventDefault(); $('#g-first').scrollIntoView({ behavior: 'smooth' }); };
}

// ---------- real-world updates log ----------
function updatesView() {
  const U = (typeof UPDATES_DATA !== 'undefined' ? UPDATES_DATA : []).slice().sort((a, b) => b.added.localeCompare(a.added));
  const fmtD = d => { const [y, m, dd] = d.split('-').map(Number); return `${dd} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]} ${y}`; };
  const gen = typeof LIVE_DATA !== 'undefined' && LIVE_DATA.generated ? String(LIVE_DATA.generated).slice(0, 10) : '';
  $('#v-updates').innerHTML = `<h1>Real-world updates</h1>
    <p class="lead">The game follows Vienna as it changes. When something real happens that the model should know about, such as a vote, a budget deal or a new federal rule, we change the game and record it here. Separately, figures like unemployment and population refresh automatically every month${gen ? ` (last refresh: ${esc(fmtD(gen))})` : ''}.</p>
    <ol class="upd">${U.map((u, i) => `<li><time datetime="${esc(u.added)}">${i && U[i - 1].added === u.added ? '' : esc(fmtD(u.added))}</time><div><h3>What happened</h3><p>${esc(u.real)}</p></div><div class="chg"><h3>What changed in the game</h3><p>${esc(u.game)}</p>${(u.src || []).filter(k => SRCX(k)).length ? `<p class="note">Sources: ${(u.src || []).filter(k => SRCX(k)).map(k => `<a href="${esc(SRCX(k)[1])}" target="_blank" rel="noopener">${esc(SRCX(k)[0].split(':')[0])}</a>`).join(', ')}</p>` : ''}</div></li>`).join('')}</ol>`;
}
function learnView() {
  $('#v-learn').innerHTML = `<div class="course">
  <header class="chero"><div class="chero-t"><h1 class="ph">Planning, in six lessons</h1><p class="lead">How a planned economy is supposed to work, where it breaks, and what that means for one real city. Each lesson ends with something to try and a page in the game to test it on.</p>
    <div class="row"><button class="btn go" id="whyLearn">Why this project exists</button><button class="btn" id="replayIntro">Replay the intro: how the game works</button><a class="btn" href="#quiz">Take the quiz</a></div></div>
    <div class="ill chero-i">${LILL.crane}</div></header>
  <aside class="teach inl" aria-label="For teachers"><div><b class="teach-h">Teaching with Plan Bureau?</b><p>Want to use these lessons and the simulation in your class? Get in touch. We are happy to help.</p></div><button class="btn teach-b" id="teachLearn">Contact us</button></aside>
  <nav class="cmapn" aria-label="Lessons">${UNITS.map((u, i) => `<a href="#${u.id}"><span class="ill">${LILL[u.ill]}</span><b>${['I', 'II', 'III', 'IV', 'V', 'VI'][i]}</b><span>${esc(u.title)}</span></a>`).join('')}<a href="#tline"><span class="ill">${ILL.look}</span><b>+</b><span>Timeline, myths, quiz</span></a></nav>
  ${UNITS.map((u, i) => `<article class="unit" id="${u.id}"><div class="unit-side"><b class="unum">${['I', 'II', 'III', 'IV', 'V', 'VI'][i]}</b><div class="ill">${LILL[u.ill]}</div></div>
    <div class="unit-main"><h2>${esc(u.title)}</h2>${u.body}<p class="ingame"><span>In the game:</span> ${u.go.map(g => `<button class="btn" data-go="${g[0]}">${esc(g[1])}</button>`).join(' ')}</p>${u.toy ? toyHTML(u.toy) : ''}</div></article>`).join('')}
  <section class="tline" id="tline"><h2>A century of planning</h2><p class="note">Scroll sideways. Red: plans in practice · black: ideas · outlined: cities · green: climate.</p>
    <div class="tl" tabindex="0">${TIMELINE.map(t => `<div class="tle k-${t[1]}"><b class="tly">${t[0]}</b><i></i><h4>${esc(t[2])}</h4><p>${esc(t[3])}</p></div>`).join('')}</div></section>
  <section class="myths"><h2>Common claims, checked</h2><p class="note">Click a card to see what the evidence says.</p><div class="mygrid">${MYTHS.map((m, i) => `<button class="myth" data-m="${i}" aria-expanded="false"><span class="mq">“${esc(m.m)}”</span><span class="ma">${esc(m.e)}</span></button>`).join('')}</div></section>
  <section class="quiz" id="quiz"><h2>Quiz</h2><div id="qz"></div></section>
  <section class="reads"><h2>Further reading</h2><ul class="refs">${REFS.slice().sort((a, b) => a.y - b.y).map(r => `<li>${r.a} (${r.y}). <i>${esc(r.t)}</i>${r.p ? '. ' + esc(r.p) : ''}.</li>`).join('')}</ul>
  <h3>What Vienna is already doing in 2026</h3><p>Wiener Wohnen owns about 220,000 flats and builds new council housing again since 2019; two-thirds of homes on rezoned land must be subsidised. Kindergarten is free, and Wien Energie is replacing gas with district heating and heat pumps. At the same time the city is cutting its deficit: fares, fees and the overnight tax went up in 2026. These are the starting moves; the game asks how far the same logic can be pushed, and what it costs.</p>
  <p class="note">The model is a teaching simplification: real starting data, transparent assumptions, no claim to forecast. Debate the coefficients; that is the point.</p></section></div>`;
}
function learnBind() {
  const b = $('#replayIntro'); if (!b) return; b.onclick = () => openIntro(0); $('#whyLearn').onclick = openPrologue; const tl = $('#teachLearn'); if (tl) tl.onclick = openTeach;
  const v = $('#v-learn');
  v.querySelectorAll('[data-go]').forEach(x => x.onclick = () => { tab = x.dataset.go; render(); window.scrollTo({ top: 0 }); try { history.replaceState(null, '', '#' + tab); } catch (e) { } });
  v.querySelectorAll('a[href^="#"]').forEach(a => a.onclick = e => { const el = document.getElementById(a.getAttribute('href').slice(1)); if (el) { e.preventDefault(); el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); } });
  v.querySelectorAll('.myth').forEach(m => m.onclick = () => { const o = m.classList.toggle('open'); m.setAttribute('aria-expanded', o); });
  const bar = (lab, need, have, f) => { const mx = Math.max(need, have) || 1, gap = have - need; return `<div class="balrow"><span>${lab}</span><div class="balb"><i class="need" style="width:${need / mx * 100}%"></i><i class="have" style="width:${have / mx * 100}%"></i></div><span class="r">${f(have)} of ${f(need)}${gap < 0 ? ` <b class="neg">short ${f(-gap)}</b>` : ' <b class="pos">✓</b>'}</span></div>`; };
  // material balance
  if ($('#toyBal')) { const up = () => { const H = +$('#tbHomes').value, A = +$('#tbApp').value, B = +$('#tbBud').value; $('#tbH').textContent = n0(H); $('#tbA').textContent = n0(A); $('#tbB').textContent = bn(B);
      const wNeed = H * 1.6, wHave = 5000 + A * 0.6, bNeed = H * 0.3 / 1000; const can = Math.floor(Math.min(H, wHave / 1.6, B * 1000 / 0.3));
      $('#tbOut').innerHTML = `<div class="bal"><div class="balh"><span></span><span class="balk"><i class="need"></i>needed <i class="have"></i>available</span></div>${bar('Construction workers', wNeed, wHave, n0)}${bar('Money (€ billion)', bNeed, B, v => v.toFixed(1))}</div><p class="tres">${can >= H ? `Balanced: all ${n0(H)} homes can start.` : `Only <b>${n0(can)}</b> of ${n0(H)} homes can start. ${wHave / 1.6 < B * 1000 / 0.3 ? 'Workers are the binding limit: train more a year ahead, or the money sits unspent.' : 'Money is the binding limit: crews will stand idle.'}`}</p>`; };
    ['#tbHomes', '#tbApp', '#tbBud'].forEach(s => $(s).oninput = up); up(); }
  // ratchet
  if ($('#toyRat')) { const sl = [...v.querySelectorAll('#toyRat input')]; const up = () => { let tgt = 80, tot = 0, rows = '';
      sl.forEach((s, i) => { const o = +s.value; s.nextElementSibling.textContent = o; const met = o >= tgt - 1e-9; const bon = met ? 10 + (o - tgt) : -10; tot += bon; rows += `<tr><td>Year ${i + 1}</td><td class="r">${tgt.toFixed(0)}</td><td class="r">${o}</td><td class="r">${100 - o}</td><td class="r ${bon < 0 ? 'neg' : ''}">${bon > 0 ? '+' : ''}${bon.toFixed(0)}</td></tr>`; tgt = o * 1.05; });
      $('#trOut').innerHTML = `<table class="rt"><thead><tr><th>Year</th><th class="r">Target</th><th class="r">Made</th><th class="r">Hidden reserve</th><th class="r">Bonus</th></tr></thead><tbody>${rows}</tbody><tfoot><tr><td colspan="4">Total bonus</td><td class="r"><b>${tot.toFixed(0)}</b></td></tr></tfoot></table><p class="tres">${tot >= 45 ? 'You learned the ratchet: by never showing your full capacity you keep the targets reachable. The planner never finds out the plant can make 100.' : 'Working flat out raised the target above what the plant can make, and the penalties followed. Try just meeting each target.'}</p>`; };
    sl.forEach(s => s.oninput = up); v.querySelectorAll('[data-rs]').forEach(bt => bt.onclick = () => { let t = 80; sl.forEach(s => { s.value = bt.dataset.rs === 'all' ? 100 : Math.min(100, Math.ceil(t)); t = +s.value * 1.05; }); up(); }); up(); }
  // queue
  if ($('#toyQ')) { const up = () => { const p = +$('#tqPrice').value / 100, pub = $('#tqPub').checked; $('#tqP').textContent = Math.round(p * 100) + '%';
      const D = 100 * (1.6 - 0.6 * p), Sp = 100 * Math.min(1.3, p), gap = Math.max(0, D - Sp); const black = gap > 0 && !pub ? (1.6 - Sp / 100) / 0.6 : null; const subsidy = pub ? gap * (1 - p) : 0;
      $('#tqOut').innerHTML = `<div class="bal"><div class="balh"><span></span><span class="balk"><i class="need"></i>wanted <i class="have"></i>supplied</span></div>${bar('Baskets', D, pub ? Sp + gap : Sp, n0)}</div><p class="tres">${gap <= 0 ? (p > 1.01 ? 'Above cost: shelves are full, but fewer people can afford the basket.' : 'At cost: supply meets demand, no queue.') : pub ? `No queue, but the city pays <b>${subsidy.toFixed(0)}</b> cost-units a week to cover the gap, money that cannot go to homes or schools.` : `<b>${Math.round(gap / D * 100)}%</b> of buyers leave empty-handed or queue. On the second market the basket sells for about <b>${Math.round(black * 100)}%</b> of cost.`}</p>`; };
    $('#tqPrice').oninput = up; $('#tqPub').onchange = up; up(); }
  // carbon bathtub
  if ($('#toyT')) { const up = () => { const r = +$('#ttRate').value / 100, B = 28; $('#ttR').textContent = Math.round(r * 100) + '%';
      let e = 4, cum = 0, out = null; const pts = [], bud = [], path = []; for (let y = 2027; y <= 2050; y++) { pts.push([y, cum]); bud.push([y, B]); cum += e; if (out === null && cum > B) out = y + (B - (cum - e)) / e; e *= 1 - r; }
      const total = r > 0 ? 4 / r : Infinity; const needed = 4 / B;
      lineChart($('#ttFig'), [{ name: 'emitted', color: 'var(--red)', pts, dot: false, w: 3 }, { name: 'budget', color: 'var(--ink)', pts: bud, dot: false, dash: true }], { xf: x => String(x), yf: v => v.toFixed(0) + ' Mt', zero: true, rlab: true });
      $('#ttOut').innerHTML = `<p class="tres">${out ? `The budget is used up in <b>${Math.floor(out)}</b>${out < 2028 ? ', within the first plan year' : ''}.` : 'The budget lasts.'} Even a cut of ${Math.round(r * 100)}% a year adds up to ${isFinite(total) ? '≈' + Math.round(total) + ' Mt' : 'no end'} in total. Staying inside this share would need cuts of about <b>${needed >= 1 ? 'more than 100%' : Math.round(needed * 100) + '%'}</b> a year from 2027. So the game measures you against the 1.5 °C <i>pathway</i> instead (−43% by 2030, −60% by 2035), the yardstick most cities use. Pathways that still reach 1.5 °C with so little budget left assume a temporary overshoot and CO₂ removed from the air later.</p>`; };
    $('#ttRate').oninput = up; up(); }
  // quiz
  const qz = $('#qz'); if (qz) { let i = 0, score = 0; const show = () => { if (i >= QUIZ.length) { qz.innerHTML = `<p class="qres"><b>${score} of ${QUIZ.length}</b> right. ${score === QUIZ.length ? 'Ready for the Planning Commission.' : 'The lessons above cover every answer.'}</p><button class="btn" id="qzA">Start again</button>`; $('#qzA').onclick = () => { i = 0; score = 0; show(); }; return; }
      const q = QUIZ[i]; qz.innerHTML = `<p class="qn">Question ${i + 1} of ${QUIZ.length}</p><p class="qq">${esc(q.q)}</p><div class="qa">${q.a.map((a, j) => `<button class="btn" data-a="${j}">${esc(a)}</button>`).join('')}</div><div id="qzF"></div>`;
      qz.querySelectorAll('[data-a]').forEach(bt => bt.onclick = () => { const j = +bt.dataset.a, ok = j === q.c; if (ok) score++; qz.querySelectorAll('[data-a]').forEach(x => { x.disabled = true; if (+x.dataset.a === q.c) x.classList.add('right'); else if (x === bt) x.classList.add('wrong'); });
        $('#qzF').innerHTML = `<p class="qx"><b>${ok ? 'Right.' : 'Not quite.'}</b> ${esc(q.x)}</p><button class="btn go" id="qzN">${i + 1 < QUIZ.length ? 'Next question' : 'See your score'}</button>`; $('#qzN').onclick = () => { i++; show(); }; }); };
    show(); }
}

const REFS = [
  { a: 'Hayek, F. A.', y: 1945, t: 'The use of knowledge in society', p: 'American Economic Review 35(4)' },
  { a: 'Lange, O.', y: 1936, t: 'On the economic theory of socialism', p: 'Review of Economic Studies 4(1)' },
  { a: 'Leontief, W.', y: 1941, t: 'The Structure of American Economy, 1919–1929', p: 'Harvard University Press' },
  { a: 'Kantorovich, L.', y: 1939, t: 'Mathematical Methods of Organizing and Planning Production', p: 'Leningrad University' },
  { a: 'Berliner, J.', y: 1957, t: 'Factory and Manager in the USSR', p: 'Harvard University Press' },
  { a: 'Ward, B.', y: 1958, t: 'The firm in Illyria: market syndicalism', p: 'American Economic Review 48(4)' },
  { a: 'Kornai, J.', y: 1980, t: 'Economics of Shortage', p: 'North-Holland' },
  { a: 'Weitzman, M.', y: 1980, t: 'The "ratchet principle" and performance incentives', p: 'Bell Journal of Economics 11(1)' },
  { a: 'Nove, A.', y: 1983, t: 'The Economics of Feasible Socialism', p: 'Allen & Unwin' },
  { a: 'Estrin, S.', y: 1983, t: 'Self-Management: Economic Theory and Yugoslav Practice', p: 'Cambridge University Press' },
  { a: 'Devine, P.', y: 1988, t: 'Democracy and Economic Planning', p: 'Polity' },
  { a: 'Cockshott, W. P. & Cottrell, A.', y: 1993, t: 'Towards a New Socialism', p: 'Spokesman' },
  { a: 'Kornai, J., Maskin, E. & Roland, G.', y: 2003, t: 'Understanding the soft budget constraint', p: 'Journal of Economic Literature 41(4)' },
  { a: 'Medina, E.', y: 2011, t: 'Cybernetic Revolutionaries: Technology and Politics in Allende\'s Chile', p: 'MIT Press' },
  { a: 'Mises, L. von', y: 1920, t: 'Economic calculation in the socialist commonwealth', p: 'English translation in Hayek (ed.), Collectivist Economic Planning, 1935' },
  { a: 'Allen, R. C.', y: 2003, t: 'Farm to Factory: A Reinterpretation of the Soviet Industrial Revolution', p: 'Princeton University Press' },
  { a: 'Young, C. & Varner, C.', y: 2011, t: 'Millionaire migration and state taxation of top incomes', p: 'National Tax Journal 64(2)' },
  { a: 'Diamond, R., McQuade, T. & Qian, F.', y: 2019, t: 'The effects of rent control expansion on tenants, landlords, and inequality', p: 'American Economic Review 109(9)' },
  { a: 'IPCC', y: 2023, t: 'AR6 Synthesis Report: Climate Change 2023', p: 'Summary for Policymakers' },
  { a: 'Rauh, J. & Shyu, R.', y: 2024, t: 'Behavioral responses to state income taxation of high earners: evidence from California', p: 'American Economic Journal: Economic Policy 16(1)' },
  { a: 'Forster, P. M. et al.', y: 2026, t: 'Indicators of Global Climate Change 2025', p: 'Earth System Science Data 18, 3889' },
  { a: 'Chalfin, A. & McCrary, J.', y: 2018, t: 'Are U.S. cities underpoliced? Theory and evidence', p: 'Review of Economics and Statistics 100(1)' },
  { a: 'Chalfin, A., Hansen, B., Weisburst, E. & Williams, M.', y: 2022, t: 'Police force size and civilian race', p: 'American Economic Review: Insights 4(2)' },
  { a: 'Heller, S. B.', y: 2014, t: 'Summer jobs reduce violence among disadvantaged youth', p: 'Science 346(6214)' },
  { a: 'Gelber, A., Isen, A. & Kessler, J. B.', y: 2016, t: 'The effects of youth employment: evidence from New York City lotteries', p: 'Quarterly Journal of Economics 131(1)' },
  { a: 'Ellman, M.', y: 2014, t: 'Socialist Planning', p: '3rd ed., Cambridge University Press' },
];
function confirmReset() { return true; }
// ---------- sources ----------
function sourcesView() {
  const MAN = (typeof MANUAL_DATA !== 'undefined' && MANUAL_DATA) || {}; const today = new Date();
  const overdue = k => { const m = MAN[k]; if (!m || !m.reviewMonths) return false; const d = new Date(m.verified); d.setMonth(d.getMonth() + m.reviewMonths); return d < today; };
  const lv = Object.entries(LIVE.values || {});
  $('#v-sources').innerHTML = `<h1>Sources and assumptions</h1><p class="lead">Starting figures come from public sources. Some refresh automatically every month; the rest are checked by hand on a schedule and flagged here when a check is due. Model coefficients without an official source are listed as assumptions.</p>
  <div class="card" style="margin-bottom:14px"><div class="row sp"><h2 style="margin:0">Live data</h2><span class="note">Last update run: <b>${esc(LIVE.generated || 'never')}</b></span></div>
    <div class="scroll"><table><thead><tr><th>Figure</th><th class="r">Value</th><th>As of</th><th>Source</th><th>How</th></tr></thead><tbody>${lv.map(([k, x]) => `<tr><td>${esc(liveLabel(k))}</td><td class="r">${esc(liveFmt(k, x.v))}</td><td>${esc(x.asOf || '')}</td><td><a href="${esc(x.url || '#')}" target="_blank" rel="noopener">${esc(x.src || '')}</a></td><td>${x.method === 'auto' ? `<span class="tag good">Automatic</span> <span class="note">${esc(x.fetched || '')}</span>` : '<span class="tag">Starting value</span>'}</td></tr>`).join('')}
      <tr><td>23 districts</td><td class="r">${LIVE.cdMeta ? LIVE.cdMeta.districts : 0}</td><td>${esc(LIVE.cdMeta ? LIVE.cdMeta.asOf : '')}</td><td>${LIVE.cdMeta ? `<a href="${esc(LIVE.cdMeta.url)}" target="_blank" rel="noopener">${esc(LIVE.cdMeta.src)}</a>` : ''}</td><td>${LIVE.cdMeta && /ACS 20(19|2)/.test(LIVE.cdMeta.asOf) ? '<span class="tag good">Automatic</span>' : '<span class="tag">Starting value</span>'}</td></tr></tbody></table></div></div>
  <div class="grid g2"><div class="card"><h2>Data</h2><ul class="list">${Object.entries(SOURCES).map(([k, s]) => `<li><a href="${esc(s[1])}" target="_blank" rel="noopener">${esc(s[0])}</a>${MAN[k] ? `<br><span class="note">${MAN[k].autoUpdates ? 'Refreshed automatically' : 'Checked ' + esc(MAN[k].verified)}</span>${overdue(k) ? ' <span class="tag warn">Check due</span>' : ''}` : ''}</li>`).join('')}</ul></div>
  <div class="card"><h2>Model assumptions</h2><p class="note">Tested in Scenarios → "Which assumptions matter?"</p><table><tbody>${Object.entries(ASSUME).map(([k, o]) => `<tr><td>${esc(o.name)}</td><td class="r">${esc(o.v >= 1000 ? n0(o.v) : String(o.v))}</td></tr>`).join('')}</tbody></table><ul class="list" style="margin-top:10px">${['Emissions in the model ≈4 Mt CO₂e at the start: buildings, traffic and waste inside Vienna, without industry and power plants in EU emissions trading', 'Revenue split of the 2027 budget into shared federal taxes, own levies, fees and federal grants is approximate', 'Sector output per job calibrated so Vienna\'s regional product ≈ €120B; export shares by sector are estimates', 'Borrowing headroom ≈€8B under the Stability Pact path (assumption)', 'Age groups in 2025 estimated from Statistik Austria totals', 'Home-care workers needed: 0.09 per person aged 65+ (assumption)', 'Plan training capacity at AMS centres, waff and colleges: about 8,000 seats a year (assumption)', 'Waste burned in city plants ≈1.0M t a year at the start (estimate)', 'District figures (net pay, unemployment, council-housing share) are estimates where marked in the data file', 'SPÖ vote in 2030 = 39.4% (2025 result) + a share of the change in support, ±3 points of chance', 'Income split across deciles and cash transfers per decile (minimum income, family allowance, pensions) are estimates', 'Home ownership by income group is an estimate (about 80% of Viennese households rent)', 'City Council: SPÖ 43, Greens 15, NEOS 10, FPÖ and ÖVP 32 (2025 result; FPÖ 22, ÖVP 10)', 'Federal laws can pass any quarter except the summer; the federal work programme is set in autumn', 'Credit standing: about two years of fiscal stress costs one notch; each notch adds 0.25 points to loan interest', 'Recession chance ≈4% a quarter; a recession cuts shared taxes for five quarters', 'Civil-service pay: each 1 point above inflation adds ≈0.4% a year to city spending (assumption)', 'Damage from a Boris-class flood with no extra protection ≈€0.5B (assumption)', 'Reserves start at €0.8B (assumption)', 'Enterprise behaviour by regime (hidden capacity 3–12%, hoarding 5–18%, falsified completions 0–5%, quality drift, soft-budget share, wage push, investment hunger) is a model judgement based on the literature under Learn', 'Council-housing waiting list: turnover about 3% a year plus new public homes (assumption); applications grow with rent growth and the shortage', 'Informal economy starts at 7% of activity (assumption) and grows with price controls, small-business levies and unemployment', 'Waste and graft start at 1.5% of new spending and rise with programme growth; audits cut them', 'Transit: each €0.1B a year of trams, trains and signals adds about 1.6% capacity a year (assumption)', 'Epidemic shock: about 0.6% chance a quarter', 'Starting commute times by area are model estimates'].map(a => `<li>${esc(a)}</li>`).join('')}</ul></div></div>`;
  const LIM = [
    ['Industries', 'Sectors are linked by a few coefficients, not a full input–output table of 70 industries. Knock-on effects between, say, finance and restaurants are approximate.'],
    ['People', 'Each district has its own rents, displacement, heat risk and floods, and sample households show who wins and loses. They are a sample, not every Viennese, and they do not move between districts except when displaced. Many district figures are estimates.'],
    ['The region', 'Lower Austria and Burgenland appear only as places people and firms can move to. Their rents and wages do not react.'],
    ['Federal level and EU', 'Federal and EU decisions change only through scripted events and votes, not through a model of their politics.'],
    ['Energy', 'The grid is modelled with two typical days and yearly averages, and the Austrian grid gets cleaner on a fixed trend. District heating is not modelled pipe by pipe.'],
    ['Climate', 'Emissions cover buildings, transport and waste inside Vienna. Industry and power plants under EU emissions trading, flights, imported food and goods are left out; counting them would add a large share on top. Embodied carbon is counted only for new homes.'],
    ['Behaviour', 'Elasticities, migration responses and the strength of the ratchet are assumptions taken from published ranges, not estimated for Vienna. Scenarios → "Which assumptions matter?" shows which of them change the result.'],
    ['Safety and justice', 'The police, courts and prisons are federal and kept outside your control. Crime is modelled citywide. The prevention effect of city programmes is an assumption.'],
    ['Testing', 'Every lever is checked to move its indicator the right way. Only the crime equations are compared with 2023–2025 (see above); housing, budget and emissions are calibrated to 2026 but not back-tested. It is a teaching model, not a forecast.'],
  ];
  $('#v-sources').insertAdjacentHTML('beforeend', `<div class="card" style="margin-top:18px"><h2>What the model leaves out</h2><p class="note">Known simplifications. Each is a place where a better model, or better data, would change the numbers.</p><table class="limt"><tbody>${LIM.map(r => `<tr><th>${esc(r[0])}</th><td>${esc(r[1])}</td></tr>`).join('')}</tbody></table></div>`);
}

const LIVE_NAMES = { pov: 'poverty rate', unemp: 'unemployment', inc: 'median household income' };
function liveLabel(k) { const p = k.split('.'); if (p[0] === 'bor') return `${BOROUGHS.find(b => b.id === p[1]).name}: ${LIVE_NAMES[p[2]] || p[2]}`; return { 'city.unemp': 'Vienna unemployment rate (AMS)', 'city.water': 'Water use (thousand m³ a day)', 'city.viol': 'Violent-crime reports a year (estimate)', 'city.pop': 'Population' }[k] || k; }
function liveFmt(k, v) { return /inc$/.test(k) ? '€' + n0(v) : /pov|unemp/.test(k) ? pct(v) : n0(v); }

// ---------- quarter flow ----------
function runQuarter() {
  undoStack.push(JSON.stringify(S)); if (undoStack.length > 12) undoStack.shift();
  const before = S.hist[S.hist.length - 1];
  const rep = step(S); S.decBase = decSnap(S); projCache = null; mcCache = null; save();
  const after = S.hist[S.hist.length - 1];
  const keys = ['shortage', 'shelter', 'insec', 'margin', 'unemp', 'deficit', 'support', 'rent', 'pop'];
  const rows = keys.map(k => { const d = KP[k]; const dv = after[k] - before[k]; const good = dv * d.better > 0; return `<tr><td>${esc(d.name)}</td><td class="r">${esc(d.f(before[k]))}</td><td class="r"><b>${esc(d.f(after[k]))}</b></td><td class="r ${Math.abs(dv) < 1e-6 ? 'mu' : good ? 'up' : 'dn'}">${dv >= 0 ? '▲' : '▼'}</td></tr>`; }).join('');
  const ended = S.t === 20;
  modal(`<div class="row sp"><h2 style="margin:0">${ended ? 'The five-year plan is complete' : 'Report to the bureau'}</h2><span class="bigq">${esc(rep.label)}</span></div>
    ${ended ? endCard() : ''}
    <ul class="list" style="margin:10px 0">${rep.events.map(e => `<li class="ev ${e.k}"><b>${esc(e.t)}</b>${esc(e.d)}</li>`).join('') || '<li class="note">No major events this quarter.</li>'}${rep.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>
    ${decisionHTML()}
    <div class="scroll"><table><thead><tr><th>Indicator</th><th class="r">Before</th><th class="r">After</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
    <div class="row" style="margin-top:14px;justify-content:flex-end"><button class="btn go" id="mClose">${ended ? 'Keep governing' : 'Continue'}</button></div>`);
  bindDecision(() => header());
  taxDraft = null; render();
}
function endCard() {
  const last = S.hist[S.hist.length - 1]; const done = GOALK.filter(k => met(S, k, last[k]));
  setTimeout(() => { const b = $('#subEnd'); if (b) b.onclick = submitForm; }, 0);
  return `<p style="margin:10px 0"><button class="btn go" id="subEnd">Submit this plan as a proposal</button></p><p class="lead" style="margin-top:8px">You met <b>${done.length} of ${GOALK.length}</b> goals. ${done.length >= 7 ? 'A plan that delivered.' : done.length >= 4 ? 'Partial fulfilment, the usual outcome of real five-year plans.' : 'The plan fell short; read the balances to see which constraint bound first.'}</p><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:0 18px">${GOALK.map(k => goalRow(k, last)).join('')}</div>`;
}
function modal(html) { noteOpener(); $('#modalCard').classList.remove('wide'); $('#modalCard').innerHTML = html; $('#modal').classList.add('on'); const c = $('#mClose'); if (c) { c.onclick = closeModal; c.focus(); } }
let modalFrom = null;
function noteOpener() { const a = document.activeElement; if (!$('#modal').classList.contains('on') && a && a !== document.body && !a.closest('#modal')) modalFrom = a; }
function closeModal() { const was = $('#modal').classList.contains('on'); $('#modal').classList.remove('on'); $('#modalCard').classList.remove('wide'); if (was) { const f = modalFrom; modalFrom = null; if (f && document.contains(f) && f.offsetParent !== null) f.focus(); } }
// keep keyboard focus inside an open dialog (prologue or modal); Tab cycles within it
document.addEventListener('keydown', e => {
  if (e.key !== 'Tab') return;
  const pro = $('#prologue'), box = pro && !pro.hidden ? pro : ($('#modal').classList.contains('on') ? $('#modal') : null);
  if (!box) return;
  const f = [...box.querySelectorAll('button,a[href],input,select,textarea,summary,[tabindex]:not([tabindex="-1"])')].filter(x => !x.disabled && x.offsetParent !== null && getComputedStyle(x).visibility !== 'hidden');
  if (!f.length) return;
  const i = f.indexOf(document.activeElement);
  if (e.shiftKey && (i <= 0)) { e.preventDefault(); f[f.length - 1].focus(); }
  else if (!e.shiftKey && (i === -1 || i === f.length - 1)) { e.preventDefault(); f[0].focus(); }
});
function toast(msg) { modal(`<p style="margin:0 0 12px">${esc(msg)}</p><div class="row" style="justify-content:flex-end"><button class="btn go" id="mClose">OK</button></div>`); }
function changed() { projCache = null; mcCache = null; save(); header(); }
let saveT = null;
function saveNow() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } }
function save() { clearTimeout(saveT); saveT = setTimeout(saveNow, 400); }
addEventListener('pagehide', () => { if (S) saveNow(); });


// ---------- range fill (unit-square sliders) ----------
function rangeFill(el) { const mn = +el.min || 0, mx = +el.max || 100, v = +el.value, f = x => ((x - mn) / ((mx - mn) || 1) * 100).toFixed(2) + '%'; const z = mn < 0 ? 0 : mn; el.style.setProperty('--a', f(Math.min(z, v))); el.style.setProperty('--p', f(Math.max(z, v))); }
document.addEventListener('input', e => { if (e.target && e.target.type === 'range') rangeFill(e.target); }, true);
{ let q = false; new MutationObserver(() => { if (q) return; q = true; requestAnimationFrame(() => { q = false; document.querySelectorAll('input[type=range]').forEach(rangeFill); }); }).observe(document.documentElement, { childList: true, subtree: true }); }
// ---------- decisions: every input on one page ----------
function decSnap(s) { return JSON.stringify({ ld: s.ld ? Object.fromEntries(Object.entries(s.ld.sites).map(([k, v]) => [k, v.st])) : {}, pol: s.pol, pending: s.pending, plan: s.plan, tax: s.tax, taxPending: s.taxPending ? s.taxPending.tx : null, w: s.bor.map(b => b.w) }); }
function decBase() { if (!S.decBase) S.decBase = decSnap(S); return JSON.parse(S.decBase); }
const DRULES = [['homeless', 'Share of public homes for people in homeless services', 60, 5, v => v + '%', 'Each flat moves ≈2 people out of homeless services'], ['bond', 'Capital financed by loans', 100, 5, v => v + '%', 'The rest comes from this year\'s operating budget. Loans cost ≈4.5%/yr.'], ['audit', 'Statistics, inspections and audits', 0.1, 0.002, v => bn(v) + '/yr', 'Closes the gap between reports and reality, and cuts graft.']];
function decChanges() {
  const B = decBase(), out = [];
  LAWS.forEach(l => {
    const a = B.pol[l.id] || l.opts[0].id, b = S.pol[l.id] || l.opts[0].id;
    if (a !== b) out.push({ s: 'law', a: 'dx-law-' + l.id, t: l.name, d: `${optName2(l.id, a)} → ${optName2(l.id, b)}` });
    const pa = B.pending[l.id], pb = S.pending[l.id];
    if (pb && pa !== pb) out.push({ s: 'law', a: 'dx-law-' + l.id, t: l.name, d: `sent to the federal level: ${optName2(l.id, pb)}` });
    if (pa && !pb && b !== pa) out.push({ s: 'law', a: 'dx-law-' + l.id, t: l.name, d: 'federal request withdrawn' });
  });
  TAXDEF.forEach(d => { const a = tget(B.tax, d), b = tget(S.tax, d); if (Math.abs(a - b) > 1e-9) out.push({ s: 'tax', a: 'dx-tax', t: d.name, d: `${tfmt(d, a)} → ${tfmt(d, b)}` }); });
  if (S.taxPending && JSON.stringify(S.taxPending.tx) !== JSON.stringify(B.taxPending)) out.push({ s: 'tax', a: 'dx-tax', t: 'Tax package', d: 'sent to the federal level' });
  CAPITAL.forEach(c => { const a = B.plan.cap[c.id] || 0, b = S.plan.cap[c.id] || 0; if (Math.abs(a - b) > 1e-6) out.push({ s: 'cap', a: 'dx-cap-' + c.id, t: c.name, d: `${bn(a)} → ${bn(b)} a year` }); });
  TRAIN.forEach(t => { const a = B.plan.train[t.id] || 0, b = S.plan.train[t.id] || 0; if (Math.abs(a - b) > 0.5) out.push({ s: 'train', a: 'dx-train-' + t.id, t: t.name, d: `${n0(a)} → ${n0(b)} seats` }); });
  DRULES.forEach(r => { const a = B.plan[r[0]] ?? 0, b = S.plan[r[0]] ?? 0; if (Math.abs(a - b) > 1e-6) out.push({ s: 'rule', a: 'dx-rule-' + r[0], t: r[1], d: `${r[4](a)} → ${r[4](b)}` }); });
  PROGRAMS.forEach(p => { const a = (B.plan.prog || {})[p.id] || 0, b = (S.plan.prog || {})[p.id] || 0; if (Math.abs(a - b) > 1e-6) out.push({ s: 'prog', a: 'dx-prog-' + p.id, t: p.name, d: `${bn(a)} → ${bn(b)} a year` }); });
  DSAFE.forEach(r => { const a = B.plan[r[0]] || 0, b = S.plan[r[0]] || 0; if (Math.abs(a - b) > 1e-6) out.push({ s: 'safe', a: 'dx-safe-' + r[0], t: r[1], d: `${r[5](a)} → ${r[5](b)}` }); });
  if (S.ld && B.ld) SITES.forEach(x => { const a = B.ld[x.id], b = S.ld.sites[x.id].st; if (a && a !== b && (b === 'review' || b === 'appeal')) out.push({ s: 'site', a: 'dx-sites', t: x.name, d: b === 'appeal' ? 'revised plan sent back' : 'proposed for review' }); });
  S.bor.forEach((x, i) => { const a = B.w[i]; if (a != null && Math.abs(a - x.w) > 1e-6) out.push({ s: 'bor', a: 'dx-bor', t: BOROUGHS[i].name + ' priority', d: `${a.toFixed(1)}× → ${x.w.toFixed(1)}×` }); });
  return out;
}
// which levers help with which problem
const LEV = {
  law: id => [`dx-law-${id}`, LAWS.find(l => l.id === id).name + ' (law)'],
  cap: id => [`dx-cap-${id}`, CAPITAL.find(c => c.id === id).name],
  train: id => [`dx-train-${id}`, 'Training: ' + TRAIN.find(t => t.id === id).name],
  rule: id => [`dx-rule-${id}`, DRULES.find(r => r[0] === id)[1]],
  safe: id => [`dx-safe-${id}`, DSAFE.find(r => r[0] === id)[1]],
  tax: () => ['dx-tax', 'Taxes'],
  prog: id => [`dx-prog-${id}`, PROGRAMS.find(p => p.id === id).name],
};
const BAL_FIX = { homes: [['cap', 'build'], ['law', 'housing']], crew: [['train', 'constr']], food: [['law', 'food']], access: [['cap', 'stores'], ['law', 'food']], peak: [['cap', 'storage'], ['cap', 'eff'], ['cap', 'wind']], energy: [['cap', 'wind'], ['cap', 'solar']], water: [['cap', 'water']], care: [['cap', 'care'], ['train', 'ece']], aides: [['train', 'aide']], nurses: [['train', 'nurse'], ['train', 'doc']], teachers: [['train', 'teach']], seats: [['cap', 'cuny']], agency: [['train', 'plan'], ['rule', 'audit']], capital: [['rule', 'bond'], ['tax']], budget: [['tax'], ['rule', 'bond']], trade: [] };
const GOAL_FIX = { shortage: [['cap', 'build'], ['law', 'housing'], ['law', 'land']], shelter: [['law', 'vouchers'], ['prog', 'prevhb'], ['rule', 'homeless'], ['cap', 'build']], insec: [['law', 'food'], ['prog', 'efood'], ['cap', 'stores']], margin: [['cap', 'storage'], ['cap', 'eff'], ['cap', 'wind']], ghg: [['cap', 'eff'], ['law', 'carbon'], ['cap', 'wind'], ['cap', 'fleet']], unemp: [['law', 'labor'], ['train', 'constr']], life: [['law', 'health'], ['train', 'nurse'], ['cap', 'cool']], care: [['law', 'care'], ['cap', 'care'], ['train', 'ece']], support: [['law', 'transit'], ['law', 'housing']], deficit: [['tax'], ['rule', 'bond']] };
const levLinks = arr => arr.map(([k, id]) => { const [a, n] = LEV[k](id); return `<a class="lk" href="#${a}">${esc(n)}</a>`; }).join(', ');
function decAttention() {
  const it = [];
  if (S.lost) return [{ k: 'red', t: 'You are out of office', d: 'The new city government repealed your laws. Use Undo to go back, or keep running quarters to watch what follows.' }];
  if (S.q === 1 && (S.pol.housing === 'h0' || S.pol.housing === 'h1')) { const g = rgbOf(S); it.push({ k: 'info', t: `Council-housing rents are decided this spring`, d: `You want ${g.want === 'h1' ? 'a rent freeze (about ' + Math.round(rgbChance(S) * 100) + ' in 100 chance it holds)' : 'rises up to the legal cap'}. Change it on the housing law.` }); }
  if (S.decision) it.push({ k: 'warn', t: S.decision.t, d: S.decision.why || 'The unions are waiting for your offer. It shapes wages, morale and the budget for years.', btn: ['dDec', S.decision.btn || 'Decide the contract'] });
  if (S.b.fcb && S.mode === 'real') it.push({ k: 'red', t: 'The budget is frozen', d: 'New spending and new costly laws are blocked until the operating budget balances. Fix: ' + levLinks(GOAL_FIX.deficit) + '.' });
  if (taxDraft && JSON.stringify(taxDraft) !== JSON.stringify(S.taxPending ? Object.assign(clone(S.taxPending.tx), { prop: S.tax.prop.slice() }) : S.tax)) it.push({ k: 'warn', t: 'Your tax draft has not been voted on', d: 'Drafts do nothing until the City Council votes or the federal level is asked. <a class="lk" href="#dx-tax">Go to taxes</a>.' });
  balances(S).forEach(r => { if (r.need > 0 && r.have / r.need < 0.98) { const f = BAL_FIX[r.id] || []; it.push({ k: 'red', t: `${r.name}: only ${pct(r.have / r.need * 100, 0)} of what the plan needs`, d: (f.length ? 'Fix with ' + levLinks(f) + '. ' : '') + `<a class="lk" data-go="plan">See the balance</a>` }); } });
  { const J = S.js; if (J && S.t >= 1 && J.jail > JS0.beds) it.push({ k: 'warn', t: `Vienna's prisons are over capacity by ${n0(J.jail - JS0.beds)} people`, d: 'Prisons are federal, but city policy changes who ends up there. Fix with ' + levLinks([['law', 'drugs'], ['law', 'safety'], ['safe', 'prevent']]) + '.' }); }
  { const X = S.cx; if (X && X.gr && X.gr.marginW < 0) it.push({ k: 'red', t: `Winter evenings: demand ${n0(X.gr.peakW)} MW is above firm supply`, d: 'Heat pumps and chargers now peak on cold evenings. Fix with ' + levLinks([['cap', 'storage'], ['cap', 'eff'], ['cap', 'wind']]) + '.' });
    if (X && Math.max(...X.net.map(n => n.load)) > 115) it.push({ k: 'warn', t: `U-Bahn: the most crowded line runs at ${Math.round(Math.max(...X.net.map(n => n.load)))}% of the crowding guideline`, d: 'Fix with ' + levLinks([['cap', 'transit']]) + '.' });
    if (X && X.biz && X.biz.open < X.biz.close * 0.8) it.push({ k: 'warn', t: `More businesses close than open (${n0(X.biz.close)} vs ${n0(X.biz.open)} this quarter)`, d: 'Levies, commercial rents and safety drive it. See Economy. <a class="lk" href="#dx-tax">Go to taxes</a>.' }); }
  const p = proj(), end = p[p.length - 1]; const miss = GOALK.filter(k => !met(S, k, end[k]));
  miss.slice(0, 6).forEach(k => it.push({ k: 'goal', t: `Off track for 2031: ${KP[k].name}`, d: `Projected ${esc(KP[k].f(end[k]))}; ${esc(KP[k].gtxt(KP[k].goal(S)))}. Try ${levLinks(GOAL_FIX[k] || [])}.` }));
  Object.keys(S.pending).forEach(l => it.push({ k: 'info', t: `Waiting for federal law: ${optName2(l, S.pending[l])}`, d: 'The Nationalrat meets outside the summer; the federal work programme is set each autumn. Nothing to do but keep support up.' }));
  if (S.taxPending) it.push({ k: 'info', t: 'Waiting for the federal level: your tax package', d: 'It can pass in full, halved, or not at all.' });
  return it;
}
function decSideHTML() {
  const ch = decChanges(); const p = proj(), end = p[p.length - 1]; const done = GOALK.filter(k => met(S, k, end[k]));
  return `<h2>Queued for ${esc(qLabel(S))}</h2>
    ${ch.length ? `<ul class="chg">${ch.map(c => `<li><a class="lk" href="#${c.a}">${esc(c.t)}</a><span>${esc(c.d)}</span></li>`).join('')}</ul><button class="btn" id="dReset">Undo all ${ch.length} change${ch.length > 1 ? 's' : ''}</button>` : '<p class="note">No changes yet. Running the quarter now continues the plan exactly as it stands, which is a real choice too.</p>'}
    <div class="dproj"><span class="note">If you keep these settings, by the end of 2031</span><b>${done.length} of ${GOALK.length}</b><span class="note">targets are met</span>
      <div class="gl">${GOALK.map(k => `<span class="${met(S, k, end[k]) ? 'ok' : 'no'}" title="${esc(KP[k].name)}: ${esc(KP[k].f(end[k]))}">${met(S, k, end[k]) ? '✓' : '✗'} ${esc(KP[k].name.replace(/ \(.*\)/, ''))}</span>`).join('')}</div></div>
    <button class="btn go drun" id="dRun" ${S.t >= 20 && S.lost ? '' : ''}>Run quarter ${esc(qLabel(S))}</button>`;
}
function dChip(l, o) {
  const e = o.fx || {}; const on = (S.pol[l.id] || l.opts[0].id) === o.id, pend = S.pending[l.id] === o.id;
  const t = [];
  if (e.op) t.push(`${e.op > 0 ? '+' : '−'}${bn(Math.abs(e.op))}/yr`);
  if (e.capex) t.push(`${bn(e.capex)} once`);
  if (e.albany && S.mode === 'real') t.push('needs federal law');
  if (e.legal >= 3) t.push('high legal risk');
  if (S.mode === 'real' && !on && o.id !== l.opts[0].id && !e.albany) { const v = councilVote(S, o); t.push(`<i class="${v.pass ? 'y' : 'n'}">City Council ${v.yes}–${v.no}</i>`); }
  return `<button type="button" class="dchip ${on ? 'on' : ''} ${pend ? 'pend' : ''}" data-l="${l.id}" data-o="${o.id}" aria-pressed="${on}" title="${esc(o.desc)}">${esc(o.name)}${pend ? '<small>waiting for federal law</small>' : ''}${t.length && !on ? `<small>${t.join(' · ')}</small>` : ''}</button>`;
}
function decideView() {
  const v = $('#v-decide'); if (!v) return;
  const { fx, flags } = fxAll(S); const P = S.plan; const B = decBase();
  const capOff = id => (id === 'acq' && !flags.acquire) || (id === 'stores' && fx.storesCap !== 9999);
  const capNote = id => id === 'acq' && !flags.acquire ? 'Needs the housing law "Buy rental buildings for the city"' : id === 'stores' && fx.storesCap !== 9999 ? 'Needs the food law "Public grocery network"' : '';
  const att = decAttention(); const ch = decChanges(); const cnt = s => ch.filter(c => c.s === s).length;
  const tag = s => cnt(s) ? `<span class="tag good">${cnt(s)} changed</span>` : '';
  const D = taxDraft || (taxDraft = clone(S.taxPending ? Object.assign(clone(S.taxPending.tx), { prop: S.tax.prop.slice() }) : S.tax));
  const txs = d => `<div class="sl"><span class="slh"><label for="dtx-${d.id}">${esc(d.name)} <span class="tag ${d.who === 'council' ? 'good' : 'warn'}">${d.who === 'council' ? 'City Council' : 'Federal'}</span></label>${qm('tax.' + d.id, d.name)}</span><output id="dtxo-${d.id}">${esc(tfmt(d, tget(D, d)))}</output><input type="range" id="dtx-${d.id}" data-id="${d.id}" min="${d.min}" max="${d.max}" step="${d.step}" value="${tget(D, d)}" ${S.lost ? 'disabled' : ''}></div>`;
  const tot = S.bor.reduce((a, x) => a + x.w, 0);
  v.innerHTML = `<h1>This quarter's decisions</h1>
    <p class="lead">Everything you can change before you run the quarter, on one page. The same controls appear, with more detail, on the Laws, Taxes, Plan and Map pages. Nothing takes effect until you press Run quarter.</p>
    <details class="calwrap"><summary>The year at the Rathaus: what happens this quarter</summary>${calHTML(true)}</details>
    <div class="dtop">
      <section class="datt"><h2>Needs your attention</h2>${att.length ? (() => { const li = a => `<li class="a-${a.k}"><b>${esc(a.t)}</b><span>${a.d}</span>${a.btn ? `<button class="btn go" id="${a.btn[0]}">${esc(a.btn[1])}</button>` : ''}</li>`; return `<ul class="att">${att.slice(0, 5).map(li).join('')}</ul>${att.length > 5 ? `<details class="more"><summary>${att.length - 5} more</summary><ul class="att">${att.slice(5).map(li).join('')}</ul></details>` : ''}`; })() : '<p class="note">Nothing urgent. Every balance holds and every target is on track.</p>'}</section>
      <section class="dside" id="dSide">${decSideHTML()}</section>
    </div>
    <nav class="dnav" aria-label="Decision groups"><a href="#dx-laws">Laws ${cnt('law') ? '<b>' + cnt('law') + '</b>' : ''}</a><a href="#dx-tax">Taxes ${cnt('tax') ? '<b>' + cnt('tax') + '</b>' : ''}</a><a href="#dx-cap">Investment ${cnt('cap') ? '<b>' + cnt('cap') + '</b>' : ''}</a><a href="#dx-train">Training ${cnt('train') ? '<b>' + cnt('train') + '</b>' : ''}</a><a href="#dx-rules">Rules ${cnt('rule') ? '<b>' + cnt('rule') + '</b>' : ''}</a><a href="#dx-sites">Sites ${cnt('site') ? '<b>' + cnt('site') + '</b>' : ''}</a><a href="#dx-safe">Safety ${cnt('safe') ? '<b>' + cnt('safe') + '</b>' : ''}</a><a href="#dx-prog">Programs ${cnt('prog') ? '<b>' + cnt('prog') + '</b>' : ''}</a><a href="#dx-bor">Areas ${cnt('bor') ? '<b>' + cnt('bor') + '</b>' : ''}</a></nav>
    <section class="dsec" id="dx-laws"><div class="dsh"><h2>Laws</h2>${tag('law')}<button class="btn" data-go="laws">Full descriptions and precedents</button></div>
      <p class="note">One option per row; black is in force. Hover an option for what it does. Grey notes show its yearly cost, whether federal law is needed, and today's City Council count (51 of 100 needed).${S.lost ? '' : ` Laws in force cost <b>${bn(fx.op)}/yr</b> to run.`}</p>
      ${LAWS.map(l => `<div class="dlaw" id="dx-law-${l.id}"><div class="dlh"><b>${esc(l.name)}</b> ${qm('law.' + l.id, l.name)}${(B.pol[l.id] || l.opts[0].id) !== (S.pol[l.id] || l.opts[0].id) ? ' <span class="tag good">changed</span>' : ''}</div><div class="dchips">${l.opts.map(o => dChip(l, o)).join('')}</div></div>`).join('')}</section>
    <section class="dsec" id="dx-tax"><div class="dsh"><h2>Taxes</h2>${tag('tax')}<button class="btn" data-go="taxes">Who pays, winners and losers</button></div>
      <p class="note">Move the sliders to draft a package, then vote. The City Council sets Vienna's own levies; every other rate needs federal law, and the federal level is ${esc(albanyNow())}.</p>
      <div class="dgrid"><div><h3>City Council decides</h3>${TAXDEF.filter(d => d.who === 'council').map(txs).join('')}<div class="row"><button class="btn go" id="dTxVote">Put to a City Council vote</button></div></div>
        <div><h3>Federal law needed</h3>${TAXDEF.filter(d => d.who === 'albany').map(txs).join('')}<div class="row"><button class="btn go" id="dTxAlb">Send to the federal level</button><button class="btn" id="dTxReset">Reset draft</button></div></div></div>
      <p class="tres" id="dTxSum"></p></section>
    <section class="dsec" id="dx-cap"><div class="dsh"><h2>Investment</h2>${tag('cap')}<span class="num" id="dCapSum">${bn(Object.keys(P.cap).reduce((a, k) => a + (capOff(k) ? 0 : P.cap[k]), 0))}/yr</span><button class="btn" data-go="plan">Let the solver propose a plan</button></div>
      <p class="note">Euros a year, on top of today's city investment budget. Projects take months or years to finish, so start early.</p>
      <div class="dgrid">${CAPITAL.map(c => `<div id="dx-cap-${c.id}">${slider('cap', c.id, c.name, P.cap[c.id] || 0, c.max, c.step, x => bn(x), capNote(c.id), capOff(c.id))}</div>`).join('')}</div></section>
    <section class="dsec" id="dx-train"><div class="dsh"><h2>Training</h2>${tag('train')}<span class="num" id="dTrainSum">${bn(TRAIN.reduce((a, t) => a + P.train[t.id] * t.cost / 1e9, 0))}/yr</span></div>
      <p class="note">New places per year. Graduates join the workforce after the course length shown; shortages of builders, nurses and teachers limit everything else.</p>
      <div class="dgrid">${TRAIN.map(t => `<div id="dx-train-${t.id}">${slider('train', t.id, t.name, P.train[t.id], t.max, t.max / 100, x => n0(x), `${t.qtrs} quarter${t.qtrs > 1 ? 's' : ''} · €${k1(t.cost)} per seat`)}</div>`).join('')}</div></section>
    <section class="dsec" id="dx-rules"><div class="dsh"><h2>Rules of allocation</h2>${tag('rule')}</div>
      <div class="dgrid">${DRULES.map(r => `<div id="dx-rule-${r[0]}">${slider('rule', r[0], r[1], P[r[0]] ?? 0, r[2], r[3], r[4], r[5])}</div>`).join('')}</div></section>
    <section class="dsec" id="dx-sites"><div class="dsh"><h2>Where to build</h2>${tag('site')}<button class="btn" data-go="plan">Sites in detail</button></div>
      <p class="note">Public homes can only go where land is approved. Propose sites early: review takes one to four quarters.</p>${sitesTable(true)}</section>
    <section class="dsec" id="dx-safe"><div class="dsh"><h2>Safety and justice</h2>${tag('safe')}<button class="btn" data-go="justice">Crime, prisons, drugs, evictions</button></div>
      <p class="note">The police are federal; the city funds prevention. The laws on safety, drugs and evictions are in the Laws section above.</p>
      <div class="dgrid">${safeSliders()}</div></section>
    <section class="dsec" id="dx-prog"><div class="dsh"><h2>Yearly programs</h2>${tag('prog')}<span class="num" id="dProgSum">${bn(progCost(S))}/yr</span></div>
      <p class="note">Money for services each year, on top of today's budget. The money is spent at once; the effect builds up over about a year.</p>
      ${PG_GROUPS.map(([g, name]) => `<h3 class="dsub">${esc(name)}</h3><div class="dgrid">${progSliders(g, 'prog')}</div>`).join('')}</section>
    <section class="dsec" id="dx-bor"><div class="dsh"><h2>Area priorities</h2>${tag('bor')}<button class="btn" data-go="map">See needs on the map</button></div>
      <p class="note">Where new city grocery halls go, and public homes on sites that span several areas. Most public homes go where their site is (Where to build).</p>
      <div class="dgrid">${S.bor.map((b, i) => `<div class="sl"><span class="slh"><label for="bw-${i}">${esc(BOROUGHS[i].name)}</label></span><output id="bwo-${i}">${b.w.toFixed(1)}× · ${pct(b.w / tot * 100, 0)}</output><input type="range" id="bw-${i}" data-i="${i}" min="0" max="5" step="0.5" value="${b.w}" ${S.lost ? 'disabled' : ''}><span class="note">At risk of poverty ${pct(BOROUGHS[i].pov, 0)}</span></div>`).join('')}</div></section>
    <div class="dend"><button class="btn go drun" id="dRun2">Run quarter ${esc(qLabel(S))}</button><span class="note" id="dEndNote"></span></div>`;
  decBind();
}
function decSideRefresh() { const s = $('#dSide'); if (!s) return; s.innerHTML = decSideHTML(); decSideBind(); const ch = decChanges();
  const { fx, flags } = fxAll(S); const capOff = id => (id === 'acq' && !flags.acquire) || (id === 'stores' && fx.storesCap !== 9999);
  const cs = $('#dCapSum'); if (cs) cs.textContent = bn(Object.keys(S.plan.cap).reduce((a, k) => a + (capOff(k) ? 0 : S.plan.cap[k]), 0)) + '/yr';
  const ts = $('#dTrainSum'); if (ts) ts.textContent = bn(TRAIN.reduce((a, t) => a + S.plan.train[t.id] * t.cost / 1e9, 0)) + '/yr';
  const en = $('#dEndNote'); if (en) en.textContent = ch.length ? ch.length + ' change' + (ch.length > 1 ? 's' : '') + ' queued.' : 'No changes queued.'; $$('#v-decide .dnav a').forEach(a => { const map = { '#dx-laws': 'law', '#dx-tax': 'tax', '#dx-cap': 'cap', '#dx-train': 'train', '#dx-rules': 'rule', '#dx-safe': 'safe', '#dx-prog': 'prog', '#dx-bor': 'bor' }; const n = ch.filter(c => c.s === map[a.getAttribute('href')]).length; a.innerHTML = a.textContent.replace(/\s*\d+$/, '') + (n ? ' <b>' + n + '</b>' : ''); }); }
function decSideBind() {
  const run = () => $('#next').click();
  [$('#dRun'), $('#dRun2')].forEach(b => { if (b) b.onclick = run; });
  const rs = $('#dReset'); if (rs) rs.onclick = () => {
    const B = decBase(); undoStack.push(JSON.stringify(S));
    S.pol = B.pol; S.pending = B.pending; S.plan = B.plan; S.tax = B.tax; S.taxPending = B.taxPending ? Object.assign({ age: (S.taxPending && S.taxPending.age) || 0 }, { tx: B.taxPending }) : null; S.bor.forEach((x, i) => { if (B.w[i] != null) x.w = B.w[i]; });
    taxDraft = null; changed(); decideView(); toast('All changes for this quarter were undone.');
  };
}
function decBind() {
  const v = $('#v-decide'); const P = S.plan;
  const jump = id => { const el = document.getElementById(id); if (!el) return; el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' }); el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); const f = el.querySelector('input,button.dchip'); if (f) f.focus({ preventScroll: true }); };
  v.onclick = e => {
    const a = e.target.closest('a[href^="#dx-"]'); if (a) { e.preventDefault(); jump(a.getAttribute('href').slice(1)); return; }
    const g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); tab = g.dataset.go; render(); window.scrollTo({ top: 0 }); return; }
    const c = e.target.closest('.dchip'); if (c && !S.lost) { chooseLaw(c.dataset.l, c.dataset.o); }
  };
  const dd = $('#dDec'); if (dd) dd.onclick = decisionModal;
  const upd = () => debounce(decSideRefresh, 250);
  $$('#v-decide input[type=range]').forEach(inp => inp.oninput = () => {
    const x = +inp.value;
    if (inp.id.startsWith('dtx-')) { const d = TAXDEF.find(t => t.id === inp.dataset.id); tset(taxDraft, d, x); $('#dtxo-' + d.id).textContent = tfmt(d, x); decTaxSum(); return; }
    if (inp.id.startsWith('bw-')) { S.bor[+inp.dataset.i].w = x; const tot = S.bor.reduce((a, b) => a + b.w, 0); S.bor.forEach((b, i) => { const o = $('#bwo-' + i); if (o) o.textContent = `${b.w.toFixed(1)}× · ${pct(b.w / tot * 100, 0)}`; }); changed(); upd(); return; }
    const [g, id] = inp.id.split('-');
    if (g === 'cap') P.cap[id] = x; else if (g === 'train') P.train[id] = x; else if (g === 'prog') { P.prog = P.prog || {}; P.prog[id] = x; } else P[id] = x;
    if (g === 'prog') { inp.previousElementSibling.textContent = bn(x) + '/yr'; const ps = $('#dProgSum'); if (ps) ps.textContent = bn(progCost(S)) + '/yr'; changed(); upd(); return; }
    if (g === 'safe') { inp.previousElementSibling.textContent = DSAFE.find(r => r[0] === id)[5](x); changed(); upd(); return; }
    inp.previousElementSibling.textContent = g === 'cap' || id === 'audit' ? bn(x) + (id === 'audit' ? '/yr' : '') : g === 'rule' ? x + '%' : n0(x);
    changed(); upd();
  });
  $('#dTxVote').onclick = () => taxCouncilVote(taxDraft); $('#dTxAlb').onclick = () => taxSendAlbany(taxDraft); $('#dTxReset').onclick = () => { taxDraft = null; decideView(); };
  decTaxSum(); decSideRefresh();
}
function decTaxSum() {
  const D = taxDraft, o = $('#dTxSum'); if (!D || !o) return;
  const now = taxCalc(S, S.tax), dr = taxCalc(S, D); const d = dr.total - now.total;
  const propCh = D.prop.some((x, c) => Math.abs(x - S.tax.prop[c]) > 1e-9), albCh = TAXDEF.some(t => t.who === 'albany' && Math.abs(tget(D, t) - tget(S.tax, t)) > 1e-9);
  $('#dTxVote').disabled = !propCh || S.lost; $('#dTxAlb').disabled = !albCh || S.lost;
  const v = propCh ? (S.mode === 'sandbox' ? { pass: true, yes: 51, no: 0 } : propTaxVote(S, D)) : null;
  o.innerHTML = Math.abs(d) < 0.05 && !propCh && !albCh ? 'Your draft matches the levies in force.' : `Your draft would raise <b>${d >= 0 ? '+' : '−'}${bn(Math.abs(d))} a year</b> after people and firms react.${v ? ` City Council count for the city levies: <b style="color:${v.pass ? 'var(--good)' : 'var(--redtx)'}">${v.yes} yes, ${v.no} no</b>.` : ''} Nothing changes until you vote or send it.`;
}
function taxCouncilVote(D) {
  if (S.lost) return; const v = S.mode === 'sandbox' ? { pass: true, yes: 51, no: 0, by: [] } : propTaxVote(S, D);
  if (v.pass) { undoStack.push(JSON.stringify(S)); S.tax.prop = D.prop.slice(); changed(); render(); toast(`The City Council adopts the new levies, ${v.yes} to ${v.no}. They apply from this quarter.`); }
  else toast(`The vote fails, ${v.yes} to ${v.no} (51 needed). ${v.by.map(b => `${BLOCS.find(x => x.id === b.id).name}: ${b.yes} of ${b.seats}`).join('; ')}. Smaller increases, or raising public support first, would change the count.`);
}
function taxSendAlbany(D) {
  if (S.lost) return; const tx = clone(D); tx.prop = S.tax.prop.slice();
  undoStack.push(JSON.stringify(S)); S.taxPending = { tx, age: 0 }; changed(); render();
  toast(`Tax package sent to the federal level, which is ${albanyNow()}. Watch the quarterly reports.`);
}

// ---------- taxes ----------
let taxDraft = null;
const tget = (tx, d) => d.i != null ? tx[d.g][d.i] : tx[d.g];
const tset = (tx, d, v) => { if (d.i != null) tx[d.g][d.i] = v; else tx[d.g] = v; };
const tfmt = (d, v) => d.g === 'pat' ? (v >= 0.5 ? 'On' : 'Off') : (+v).toFixed(d.step < 0.01 ? 3 : d.step < 0.1 ? 2 : 1) + '%';
const albanyNow = () => S.q === 3 ? 'in its summer break until September' : S.q === 4 ? 'setting its budget and next year\'s work programme, the best chance all year' : 'in session';
const shortGrp = n => n.replace('Bottom ', '').replace('Top ', '');
function groupPoll(g) { return Math.max(3, Math.min(97, S.support + g.netPct * 2.2)); }
function taxesView() {
  if (!taxDraft) taxDraft = clone(S.taxPending ? Object.assign(clone(S.taxPending.tx), { prop: S.tax.prop.slice() }) : S.tax);
  const D = taxDraft;
  const sl = d => { const v = tget(D, d), cur = tget(S.tax, d), v0 = tget(TAX0, d); return `<div class="sl"><span class="slh"><label for="tx-${d.id}">${esc(d.name)} <span class="tag ${d.who === 'council' ? 'good' : 'warn'}">${d.who === 'council' ? 'City Council' : 'Federal'}</span></label>${qm('tax.' + d.id, d.name)}</span><output id="txo-${d.id}">${esc(tfmt(d, v))}</output><input type="range" id="tx-${d.id}" data-id="${d.id}" min="${d.min}" max="${d.max}" step="${d.step}" value="${v}" ${S.lost ? 'disabled' : ''}><span class="note">2027 law ${esc(tfmt(d, v0))}${Math.abs(cur - v0) > 1e-9 ? ` · in force now ${esc(tfmt(d, cur))}` : ''}${d.note ? ' · ' + esc(d.note) : ''}</span></div>`; };
  $('#v-taxes').innerHTML = `<h1>Set the city's levies</h1>
    <p class="lead">Vienna spends about €21B a year, but sets very few of its own taxes. Its biggest income is its share of federal income tax, VAT and other shared taxes. The City Council sets the city's own levies and fees. Every other rate is federal law: you can only ask the federal government, which is ${esc(albanyNow())}. Move the sliders to draft a package, see who pays, then put it to a vote.</p>
    <div class="grid g12">
      <div class="grid">
        <div class="card"><h2>City Council decides: Vienna's own levies</h2><p class="note">Fees, the overnight tax, the U-Bahn levy and the housing contribution. In the budget deal the coalition promised no new levy rises in 2027.</p>${TAXDEF.filter(d => d.who === 'council').map(sl).join('')}
          <div id="whip" style="margin-top:10px"></div>
          <div class="row" style="margin-top:10px"><button class="btn go" id="txVote">Put to a City Council vote</button>${qm('tax.vote', 'a City Council vote')}</div></div>
        <div class="card"><h2>Federal law: everything else</h2><p class="note">Wealth and inheritance taxes, the property-tax base and the payroll tax are federal. A request needs the coalition in the Nationalrat; it can pass in full, halved, or not at all.</p>${TAXDEF.filter(d => d.who === 'albany').map(sl).join('')}
          <div class="row" style="margin-top:10px"><button class="btn go" id="txAlb">Send to the federal level</button>${qm('tax.albany', 'sending to the federal level')}${S.taxPending ? '<button class="btn" id="txWd">Withdraw request</button>' : ''}<button class="btn" id="txReset">Reset draft</button></div>
          ${S.taxPending ? `<p class="note" style="margin-top:8px"><span class="tag warn">Waiting at the federal level</span> sent ${S.taxPending.age || 0} quarter${(S.taxPending.age || 0) === 1 ? '' : 's'} ago.</p>` : ''}</div>
      </div>
      <div id="taxOut" class="grid"></div>
    </div>`;
  $$('#v-taxes input[type=range]').forEach(inp => inp.oninput = () => {
    const d = TAXDEF.find(x => x.id === inp.dataset.id); tset(D, d, +inp.value);
    $('#txo-' + d.id).textContent = tfmt(d, +inp.value); debounce(taxOut, 120);
  });
  $('#txVote').onclick = () => taxCouncilVote(D);
  $('#txAlb').onclick = () => taxSendAlbany(D);
  const wd = $('#txWd'); if (wd) wd.onclick = () => { S.taxPending = null; taxDraft = null; changed(); taxesView(); };
  $('#txReset').onclick = () => { taxDraft = null; taxesView(); };
  taxOut();
}
function taxOut() {
  const D = taxDraft; if (!D || !$('#taxOut')) return;
  const now = taxCalc(S, S.tax), dr = taxCalc(S, D);
  const dn = distribution(S), dd = distribution(Object.assign({}, S, { tax: D }));
  const v = propTaxVote(S, D);
  const propCh = D.prop.some((x, c) => Math.abs(x - S.tax.prop[c]) > 1e-9);
  const albCh = TAXDEF.some(d => d.who === 'albany' && Math.abs(tget(D, d) - tget(S.tax, d)) > 1e-9);
  $('#txVote').disabled = !propCh || S.lost; $('#txAlb').disabled = !albCh || S.lost;
  $('#whip').innerHTML = propCh ? `<h3>City Council count for your levies</h3>${v.by.map(b => { const B = BLOCS.find(x => x.id === b.id); return `<div class="hbar"><span>${esc(B.name)}</span><span class="tr"><i style="width:${b.yes / b.seats * 100}%;background:var(--ink)"></i></span><span class="val">${b.yes} of ${b.seats}</span></div>`; }).join('')}<p class="note" style="margin-top:4px"><b style="color:${v.pass ? 'var(--good)' : 'var(--red)'}">${v.yes} yes, ${v.no} no</b>: ${v.pass ? 'it would pass' : 'it would fail'} (51 of 100 needed).</p>` : '';
  const keys = Object.keys(now.parts);
  const mx = Math.max(...dn.map(g => g.taxRate), ...dd.map(g => g.taxRate));
  const nets = dd.map(g => g.net); const nm = Math.max(1, ...nets.map(Math.abs));
  $('#taxOut').innerHTML = `
    <div class="card"><h2>Revenue per year</h2><div class="scroll"><table><thead><tr><th>Tax</th><th class="r">In force</th><th class="r">Your draft</th><th class="r">Change</th></tr></thead><tbody>
      ${keys.map(k => { const a = now.parts[k], b = dr.parts[k], d = b - a; return `<tr><td>${esc(k)}</td><td class="r">${bn(a)}</td><td class="r">${bn(b)}</td><td class="r ${Math.abs(d) < 0.05 ? 'mu' : d > 0 ? 'up' : 'dn'}">${Math.abs(d) < 0.05 ? '–' : (d > 0 ? '+' : '−') + bn(Math.abs(d))}</td></tr>`; }).join('')}
      <tr><td><b>Total from these sources</b></td><td class="r"><b>${bn(now.total)}</b></td><td class="r"><b>${bn(dr.total)}</b></td><td class="r"><b>${(dr.total - now.total >= 0 ? '+' : '−') + bn(Math.abs(dr.total - now.total))}</b></td></tr></tbody></table></div>
      <p class="note">Estimates include behaviour: the wealthy move or shift assets (elasticity ${S.A.eTop}), firms relocate to Lower Austria (${S.A.eCorp}), tourists stay elsewhere (${S.A.eSales}). These are model assumptions; see Sources.</p></div>
    <div class="card"><h2>Who pays: city levies and the taxes you can change, as a share of income</h2><p class="note">Fees, the housing contribution, the part of levies passed into rents and prices, and any wealth or inheritance tax, per household, divided by income plus cash transfers.</p>
      <div class="row" style="gap:14px;margin:6px 0"><span class="note"><span style="color:var(--ink2)">■</span> In force</span><span class="note"><span style="color:var(--s1)">■</span> Your draft</span></div>
      ${dn.map((g, i) => `<div class="hbar pair"><span>${esc(g.name)}</span><span><span class="tr"><i style="width:${g.taxRate / mx * 100}%;background:var(--ink2)"></i></span><span class="tr"><i style="width:${dd[i].taxRate / mx * 100}%;background:var(--s1)"></i></span></span><span class="val">${pct(g.taxRate)} → ${pct(dd[i].taxRate)}</span></div>`).join('')}</div>
    <div class="card"><h2>Winners and losers</h2><p class="note">Net gain per household per year from your laws, programs and draft taxes, compared with 2027 law. Benefits count rent savings, kindergarten, fares, food, jobs, health and social housing.</p>
      <div class="row" style="gap:14px;margin:6px 0"><span class="note"><span style="color:var(--s1)">■</span> Gains</span><span class="note"><span style="color:var(--s2)">■</span> Loses</span></div>
      ${dd.map(g => `<div class="hbar tor"><span>${esc(g.name)}</span><span style="position:relative;height:14px;background:var(--panel2);border-radius:3px"><i style="position:absolute;top:0;height:100%;left:${50 + Math.min(0, g.net) / nm * 50}%;width:${Math.abs(g.net) / nm * 50}%;background:${g.net >= 0 ? 'var(--s1)' : 'var(--s2)'};border-radius:3px"></i><i style="position:absolute;left:50%;top:-2px;bottom:-2px;width:1px;background:var(--ink)"></i></span><span class="val">${g.net >= 0 ? '+' : '−'}€${n0(Math.abs(g.net))} (${g.netPct >= 0 ? '+' : '−'}${Math.abs(g.netPct).toFixed(1)}%)</span></div>`).join('')}
      <details style="margin-top:8px"><summary>Table: income, taxes, benefits and polling by group</summary><div class="scroll"><table><thead><tr><th>Group (households)</th><th class="r">Income</th><th class="r">+ transfers</th><th class="r">Extra tax</th><th class="r">Benefits</th><th class="r">Approval</th></tr></thead><tbody>${dd.map(g => `<tr><td>${esc(g.name)}</td><td class="r">€${k1(g.inc)}</td><td class="r">€${k1(g.res)}</td><td class="r">${g.taxD >= 0 ? '' : '−'}€${n0(Math.abs(g.taxD))}</td><td class="r">€${n0(g.ben)}</td><td class="r">${pct(groupPoll(g), 0)}</td></tr>`).join('')}</tbody></table></div><p class="note">Approval is modelled from overall support plus each group's net gain; it is not a real poll.</p></details></div>`;
}

// ---------- politics, money, region ----------
function politicsView() {
  const F = S.fin, B = S.b, rating = ratingName(F.notch).replace(' (rating scale)', '');
  const ST = seatsOf(S), seats = BLOCS.flatMap(b => Array.from({ length: ST[b.id] }, () => b.color));
  const due = c => c.at[0] * 4 + c.at[1] - 1, nowQ = S.year * 4 + S.q - 1;
  const pend = Object.keys(S.pending).map(l => `<li><span class="tag warn">Federal</span> ${esc(optName2(l, S.pending[l]))} <span class="note">(${esc(LAWS.find(x => x.id === l).name)})</span></li>`);
  if (S.taxPending) pend.push(`<li><span class="tag warn">Federal</span> Your tax package <span class="note">(sent ${S.taxPending.age || 0} quarters ago)</span></li>`);
  $('#v-politics').innerHTML = `<h1>Votes, unions and the street</h1>
    <p class="lead">A plan needs 51 City Council votes, the federal government for anything in federal law, peace with the unions and enough public support to survive the April 2030 election. This page shows where each stands. Lenders and the credit rating are on the Budget page.</p>
    <div class="grid g2">
      <div class="card"><h2>City Council, 100 seats</h2>
        <div class="seats" aria-hidden="true">${seats.map(c => `<i style="background:${c}"></i>`).join('')}</div>
        ${BLOCS.map(b => `<div class="row" style="gap:8px;margin-top:6px"><span style="color:${b.color}">■</span><span style="flex:1">${esc(b.name)}</span><b class="num">${ST[b.id]}</b>${S.cn && S.cn.el && S.cn.el.before[b.id] !== ST[b.id] ? `<span class="note">(was ${S.cn.el.before[b.id]})</span>` : ''}</div>`).join('')}
        <p class="note" style="margin-top:8px">The April 2025 election gave the SPÖ 43 seats, the FPÖ 22, the Greens 15, the ÖVP and NEOS 10 each. Mayor Michael Ludwig governs with NEOS (53 seats together). The SPÖ needs a partner for every vote: NEOS on budgets and business, the Greens on climate and housing. Each law option shows its count on the Laws tab; votes shift with public support. ${S.cn && S.cn.el ? 'Seats shown are the City Council elected in April 2030.' : 'All 100 seats are up in spring 2030.'}</p></div>
      <div class="card"><h2>The federal level</h2><p>The Nationalrat is <b>${esc(albanyNow())}</b>.</p>
        <ul class="list">${pend.join('') || '<li class="note">Nothing pending.</li>'}</ul>
        <p class="note">A request needs the ÖVP–SPÖ–NEOS coalition to agree and the Nationalrat to pass it. Most deals land in the autumn work programme; little passes in the summer. Odds for each request are in "The federal level: Nationalrat and government" below.</p></div>
    </div>
${councilPowerHTML()}
    <div class="grid g2" style="margin-top:14px">
      <div class="card"><h2>Union contracts</h2><p class="note">City staff may strike in Austria, but rarely do; disputes are settled in talks, usually after the federal civil-service deal each autumn. Staff cost the city about €4B a year (model estimate).</p>
        <div class="scroll"><table><thead><tr><th>Union</th><th>Due</th><th>Status</th></tr></thead><tbody>${CONTRACTS.map(c => `<tr><td>${esc(c.name)}</td><td>Q${c.at[1]} ${c.at[0]}</td><td>${S.un.done[c.id] != null ? `Settled at ${S.un.done[c.id]}% a year` : due(c) <= nowQ ? '<span class="tag warn">Talks open</span>' : 'Not yet'}</td></tr>`).join('')}</tbody></table></div>
        <p style="margin-top:8px">Wage pattern now: <b>${(0.75 * S.un.civ + 0.25 * S.un.uni).toFixed(2)}% a year</b>. Workforce morale ${pct(S.lab.morale * 100, 0)}.${F.wtr > 0 ? ' <span class="tag red">Work-to-rule slows agencies</span>' : ''}</p>
        ${S.decision ? `<button class="btn go" id="openDec">${esc(S.decision.btn || 'Decide the open contract')}</button>` : ''}</div>
      <div class="card"><h2>Protest pressure</h2><div class="pbar big"><i style="width:${Math.min(100, S.d.protest)}%;background:${S.d.protest > 45 ? 'var(--red)' : 'var(--ink)'}"></i></div><p class="note">${S.d.protest > 45 ? 'High: protests are likely and city councillors are wavering.' : S.d.protest > 25 ? 'Rising: grievances are building.' : 'Low.'} Queues, rents, commutes, job losses and cuts bring people onto the streets. It reduces public support by ${S.d.supPen.toFixed(1)} points.</p><div class="fig sm" id="poP"></div></div>
    </div>
`;
  const pair = (k, c) => [{ name: '', color: c, pts: series(k) }, { name: '', color: c, pts: pseries(k), dash: true, dot: false }];
  lineChart($('#poP'), pair('protest', 'var(--red)'), { yf: v => v.toFixed(0), zero: true });
  const od = $('#openDec'); if (od) od.onclick = decisionModal;
  councilPowerBind();
}

function councilPowerHTML() {
  const c = S.cn || {}, deals = Object.entries(c.deals || {}).filter(([lid, d]) => S.pol[lid] === d.oid);
  const real = S.mode === 'real', pOpen = primOpen(S), prim = c.prim || 'none';
  const opts = charterOptions(S), by = crcBallotYear(S);
  const dealList = deals.length ? `<ul class="list">${deals.map(([lid, d]) => `<li>${esc(optName2(lid, d.oid))}: ${d.votes} vote${d.votes > 1 ? 's' : ''}, <b>${bn(d.votes * (d.per || DEAL_VOTE))}/yr</b></li>`).join('')}</ul><p class="note">Total ${bn(dealCost(S))}/yr, paid while each law stands.</p>` : '<p class="note">No deals yet. When a law is up to five votes short, the Laws tab offers one.</p>';
  const primBox = c.primDone ? `<p>${c.primDone.prim === 'none' ? 'You left the 2030 SPÖ list to the district parties.' : `<b>${c.primDone.gain}</b> of your allies got safe places on the 2030 SPÖ list.`}</p>`
    : `<div class="seg" id="primSeg" style="display:grid;grid-template-columns:minmax(0,1fr)">${Object.entries(PRIM).map(([k, P]) => `<button data-p="${k}" class="${prim === k ? 'on' : ''}" ${pOpen && !S.lost ? '' : 'disabled'}>${esc(P.label)}</button>`).join('')}</div>
      <p class="note" style="margin-top:6px">${prim === 'none' ? 'No risk, no gain.' : prim === 'some' ? 'Use the mayor\'s weight in the party to put allies on safe places. Expected gain: 1 to 3 loyal seats, more if you are popular. Councillors notice, slightly.' : 'Also push out sitting councillors who block you. Expected gain: 2 to 8 loyal seats if you are popular, but those you target vote against you until the list is set, and those who survive hold a grudge.'} The list is set in December 2029.</p>`;
  const crcBox = c.crc ? `<p>The consultation on <b>"${esc(optName2(c.crc.lid, c.crc.oid))}"</b> is set for autumn ${c.crc.year}. Projected yes vote today: <b>${pct(crcYes(S, LAWS.find(l => l.id === c.crc.lid).opts.find(o => o.id === c.crc.oid)), 0)}</b>.</p>`
    : S.lost ? '<p class="note">You are out of office.</p>' : by > 2031 ? '<p class="note">Too late: a consultation called now could not be held before the plan ends.</p>'
    : opts.length ? `<label class="fl">Proposal<select id="crcPick">${opts.map(x => `<option value="${x.lid}|${x.oid}">${esc(x.law)}: ${esc(x.name)}</option>`).join('')}</select></label>
      <div class="row" style="gap:8px;margin-top:8px;align-items:center;flex-wrap:wrap"><button class="btn" id="crcGo" ${real ? '' : 'disabled'}>Call a consultation</button><span class="note" id="crcInfo"></span></div>` : '<p class="note">Everything a consultation could ask about is already in force.</p>';
  const log = (c.crcLog || []).map(x => `<li>${x.year}: "${esc(optName2(x.lid, x.oid))}" ${x.res}${x.yes != null ? ` (${x.yes.toFixed(0)}% yes)` : ''}</li>`).join('');
  return `<div class="card" style="margin-top:14px"><h2>Shaping the City Council</h2>
    <p class="note">The mayor cannot change the City Council's powers. A mayor can change what councillors are offered, who sits in the City Council after 2030, and which questions go to voters.${real ? '' : ' In Sandbox the City Council does not vote, so these tools only matter under realistic rules.'}</p>
    <div class="grid g3" style="margin-top:10px">
      <div><h3>Deals with councillors</h3>${dealList}</div>
      <div><h3>The SPÖ list for 2030</h3>${primBox}<p class="note">In spring 2030 all 100 seats are up. About ${OPEN_2029} places on the SPÖ list change hands as councillors retire. Your own vote share decides how many of those places win.</p></div>
      <div><h3>Citywide consultation</h3><p class="note">The city can ask all Viennese a question (Volksbefragung), as it did in 2010 and 2013. The result is not binding, but the City Council follows a yes. It can settle how the city runs itself, not federal law or new levies. Called by June, it is held that autumn.</p>${crcBox}${log ? `<ul class="list">${log}</ul>` : ''}</div>
    </div></div>`;
}
function councilPowerBind() {
  $$('#primSeg [data-p]').forEach(b => b.onclick = () => { if (!primOpen(S) || S.lost) return; cnOf(S).prim = b.dataset.p; changed(); politicsView(); });
  const sel = $('#crcPick'), info = $('#crcInfo');
  const upd = () => { if (!sel) return; const [lid, oid] = sel.value.split('|'), o = LAWS.find(l => l.id === lid).opts.find(x => x.id === oid); info.textContent = `Vote: autumn ${crcBallotYear(S)}. Projected yes today: ${crcYes(S, o).toFixed(0)}%.`; };
  if (sel) { sel.onchange = upd; upd(); }
  const go = $('#crcGo'); if (go) go.onclick = () => { const [lid, oid] = sel.value.split('|'); undoStack.push(JSON.stringify(S)); const x = startCRC(S, lid, oid); if (!x) { toast('A consultation cannot be called now.'); return; } changed(); politicsView(); toast(`Consultation called. "${optName2(lid, oid)}" goes to voters in autumn ${x.year}.`); };
}
function decisionHTML() {
  const d = S.decision; if (!d) return '';
  const more = S.decQ && S.decQ.length ? `<p class="note">${S.decQ.length} more decision${S.decQ.length > 1 ? 's' : ''} after this one.</p>` : '';
  return `<div class="card flat" id="decBox" style="margin:12px 0;border:2px solid var(--warn)"><h3>${esc(d.t)} ${d.kind ? '' : qm('contract', 'contract talks')}</h3><p class="note">${esc(d.d)}</p><div class="opts">${d.opts.map(o => `<button class="opt" data-dec="${o.id}"><span class="n">${esc(o.label)}</span><span class="ds">${esc(o.d)}</span></button>`).join('')}</div><p class="note" style="margin-top:6px">${esc(d.dflt || 'If you do not decide, the city settles in line with inflation next quarter.')}</p>${d.src && SRCX(d.src) ? `<p class="note">Source: <a href="${esc(SRCX(d.src)[1])}" target="_blank" rel="noopener">${esc(SRCX(d.src)[0])}</a></p>` : ''}${more}</div>`;
}
function bindDecision(after) {
  $$('[data-dec]').forEach(b => b.onclick = () => { const d = S.decision; if (!d) return; const o = d.opts.find(x => x.id === b.dataset.dec) || d.opts[0]; undoStack.push(JSON.stringify(S)); applyDecision(S, d.id, o.id); changed(); const box = $('#decBox'); if (box) box.innerHTML = `<b>${d.kind ? 'Decided' : 'Settled at'}: ${esc(o.label)}.</b>`; if (after) after(); });
}
function decisionModal() { modal(`${decisionHTML()}<div class="row" style="justify-content:flex-end"><button class="btn" id="mClose">Later</button></div>`); bindDecision(() => { render(); if (S.decision) setTimeout(decisionModal, 350); }); }

// ---------- visualize ----------
let VZ = { src: 'time', ks: ['shortage', 'rent', ''], type: 'index', diff: false };
const VZ_COL = ['var(--s1)', 'var(--s2)', 'var(--s3)'];
const VZ_SRC = [['time', 'Over time (history + plan)'], ['fut', '40 possible futures (end of plan)'], ['cd', '23 districts (today)'], ['bor', 'Five areas (today)']];
const VZ_TYPES = { time: [['index', 'Indexed lines'], ['multi', 'Small multiples'], ['conn', 'Connected scatter'], ['scat', 'Scatter of quarters']], fut: [['scat', 'Scatter'], ['hist', 'Histograms']], cd: [['scat', 'Scatter'], ['hist', 'Histograms']], bor: [['bars', 'Bars'], ['scat', 'Scatter']] };
const VZ_PRE = [
  { n: 'Does rent follow the housing shortage?', src: 'time', ks: ['shortage', 'rent', ''], type: 'conn' },
  { n: 'Taxing the top: rate, earners, revenue', src: 'time', ks: ['rateTop', 'top', 'taxRev'], type: 'index' },
  { n: 'Deficits, interest and support across futures', src: 'fut', ks: ['deficit', 'bondRate', 'support'], type: 'scat' },
  { n: 'Poverty, rent burden and crime in 59 districts', src: 'cd', ks: ['pov', 'burd', 'crime'], type: 'scat' },
  { n: 'Do degrees protect against unemployment?', src: 'cd', ks: ['bach', 'unemp', 'pov'], type: 'scat' },
  { n: 'Which futures win the election?', src: 'fut', ks: ['support', 'vote', 'deficit'], type: 'scat' },
  { n: 'Heat deaths, emissions, power margin', src: 'time', ks: ['heat', 'ghg', 'margin'], type: 'multi' },
];
function vzDefs() { if (VZ.src === 'cd') return DLAYERS.map(l => ({ k: l.id, name: l.name, f: l.f })).concat([{ k: 'pop', name: 'Population', f: v => k1(v) }]); return VZ.src === 'bor' ? LAYERS.map(l => ({ k: l.id, name: l.name, f: l.f })) : KPIS.map(d => ({ k: d.k, name: d.name, f: d.f })); }
function vzRows() {
  if (VZ.src === 'time') { const p = proj(); return S.hist.map(h => ({ lab: tLab(h.t), t: h.t, h, proj: false })).concat(p.slice(1).map(h => ({ lab: tLab(h.t) + ' (plan)', t: h.t, h, proj: true }))); }
  if (VZ.src === 'fut') return mc().ends.map((h, i) => ({ lab: 'Future ' + (i + 1), h }));
  if (VZ.src === 'cd') { const V = cdVals(S); return CDS.map(f => ({ lab: cdName(f), h: V[f.id] })); }
  return S.bor.map(b => ({ lab: BOROUGHS.find(x => x.id === b.id).name, h: Object.fromEntries(LAYERS.map(l => [l.id, l.v(b)])) }));
}
function pearson(x, y) { const n = x.length; if (n < 3) return null; const mx = x.reduce((a, b) => a + b, 0) / n, my = y.reduce((a, b) => a + b, 0) / n; let sxy = 0, sx = 0, sy = 0; for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sx += (x[i] - mx) ** 2; sy += (y[i] - my) ** 2; } return sx > 0 && sy > 0 ? sxy / Math.sqrt(sx * sy) : null; }
const rWord = r => r == null ? 'no variation to compare' : Math.abs(r) >= 0.7 ? 'strong' : Math.abs(r) >= 0.4 ? 'moderate' : Math.abs(r) >= 0.2 ? 'weak' : 'little or none';
function vizView() {
  const defs = vzDefs(), D = Object.fromEntries(defs.map(d => [d.k, d]));
  VZ.ks = VZ.ks.map((k, i) => k && D[k] ? k : i < 2 ? defs[i].k : '');
  if (!VZ_TYPES[VZ.src].some(t => t[0] === VZ.type)) VZ.type = VZ_TYPES[VZ.src][0][0];
  const ks = VZ.ks.filter(Boolean);
  const sel = i => `<label class="vzsel"><span style="color:${VZ_COL[i]}">■</span> ${'ABC'[i]} <select data-i="${i}" aria-label="Indicator ${'ABC'[i]}">${i === 2 ? '<option value="">(none)</option>' : ''}${defs.map(d => `<option value="${d.k}" ${d.k === VZ.ks[i] ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select></label>`;
  $('#v-viz').innerHTML = `<h1>Find the connections yourself</h1>
    <p class="lead">Pick up to three indicators, where the numbers come from and how to draw them. The bureau computes how closely each pair moves together. A strong correlation is a lead to investigate, not proof that one causes the other.</p>
    <div class="card"><div class="vzc">
      <div><div class="note">Data</div><div class="seg2" id="vzSrc">${VZ_SRC.map(s => `<button data-s="${s[0]}" class="${VZ.src === s[0] ? 'on' : ''}">${esc(s[1])}</button>`).join('')}</div></div>
      <div class="row" style="gap:8px 14px">${[0, 1, 2].map(sel).join('')}</div>
      <div><div class="note">Chart</div><div class="seg2" id="vzType">${VZ_TYPES[VZ.src].map(t => `<button data-t="${t[0]}" class="${VZ.type === t[0] ? 'on' : ''}">${esc(t[1])}</button>`).join('')}</div></div>
      ${VZ.src === 'time' ? `<label class="row" style="gap:6px;font-size:14px"><input type="checkbox" id="vzDiff" ${VZ.diff ? 'checked' : ''}>Correlate quarter-to-quarter changes, not levels</label>` : ''}
    </div>
    <div class="row" style="gap:6px;margin-top:10px"><span class="note">Try:</span>${VZ_PRE.map((p, i) => `<button class="pill" data-p="${i}">${esc(p.n)}</button>`).join('')}</div></div>
    <div class="grid g21" style="margin-top:14px">
      <div class="card"><div id="vzHead"></div><div id="vzFig"></div><div id="vzLeg"></div></div>
      <div class="card"><h2>How they move together</h2><div id="vzR"></div></div>
    </div>
    <div class="card" style="margin-top:14px"><details><summary>Data table</summary><div class="scroll" id="vzT"></div></details></div>`;
  $$('#vzSrc button').forEach(b => b.onclick = () => { VZ.src = b.dataset.s; VZ.ks = VZ.src === 'bor' ? ['pov', 'unemp', ''] : VZ.src === 'cd' ? ['pov', 'burd', ''] : ['shortage', 'rent', '']; vizView(); });
  $$('#vzType button').forEach(b => b.onclick = () => { VZ.type = b.dataset.t; vizView(); });
  $$('#v-viz select').forEach(s => s.onchange = () => { VZ.ks[+s.dataset.i] = s.value; vizView(); });
  const df = $('#vzDiff'); if (df) df.onchange = () => { VZ.diff = df.checked; vizView(); };
  $$('#v-viz .pill').forEach(b => b.onclick = () => { const p = VZ_PRE[+b.dataset.p]; VZ.src = p.src; VZ.ks = p.ks.slice(); VZ.type = p.type; vizView(); });
  vzDraw(defs, D, ks);
}
function vzDraw(defs, D, ks) {
  const rows = vzRows(); const col = k => VZ_COL[VZ.ks.indexOf(k)];
  const vals = k => rows.map(r => r.h[k]);
  const fig = $('#vzFig'), head = $('#vzHead'), leg = $('#vzLeg'); fig.className = ''; leg.innerHTML = '';
  const [A, B, C] = VZ.ks; const fA = D[A].f, fB = B ? D[B].f : null;
  // correlations
  const pairs = []; for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) pairs.push([ks[i], ks[j]]);
  const series2 = k => { const v = vals(k); return VZ.src === 'time' && VZ.diff ? v.slice(1).map((x, i) => x - v[i]) : v; };
  $('#vzR').innerHTML = (pairs.length ? pairs.map(([a, b]) => { const sa = series2(a), sb = series2(b), ok = sa.map((x, i) => x != null && sb[i] != null && !isNaN(x) && !isNaN(sb[i])); const r = pearson(sa.filter((x, i) => ok[i]), sb.filter((x, i) => ok[i])); return `<div class="rrow"><div class="note"><span style="color:${col(a)}">■</span> ${esc(D[a].name)} × <span style="color:${col(b)}">■</span> ${esc(D[b].name)}</div><div class="rbar"><span><i style="left:${r == null ? 50 : 50 + Math.min(0, r) * 50}%;width:${r == null ? 0 : Math.abs(r) * 50}%"></i><b></b></span><span class="num">${r == null ? '–' : (r >= 0 ? '+' : '−') + Math.abs(r).toFixed(2)}</span></div><div class="note">${r == null ? 'One of them does not change here.' : `${rWord(r)[0].toUpperCase() + rWord(r).slice(1)} ${Math.abs(r) >= 0.2 ? (r > 0 ? 'link: they rise and fall together' : 'inverse link: when one rises, the other falls') : 'link'}.`}</div></div>`; }).join('') : '<p class="note">Pick a second indicator to compare.</p>') +
    `<p class="note" style="margin-top:10px">Pearson's r runs from −1 (perfectly opposite) to +1 (perfectly together). ${VZ.src === 'time' ? (VZ.diff ? 'Using changes removes shared trends, so what is left is closer to a real connection.' : 'Two indicators that both trend over five years will look correlated even if unrelated; tick "changes" to test that.') : VZ.src === 'bor' ? 'Five boroughs are very few points, so r is unreliable here; use it as a hint.' : VZ.src === 'cd' ? `Each district is one point. District data come from the Census survey (${esc(LIVE.cdMeta ? LIVE.cdMeta.asOf : 'ACS 2014–18')}), and some neighbouring districts share one sample area, so pairs of points can be identical.` : 'Each future has different shocks and assumptions, so links across futures show what tends to go wrong together under your plan.'} Correlation is not causation: a third factor can drive both.</p>`;
  // table
  $('#vzT').innerHTML = `<table><thead><tr><th>${VZ.src === 'time' ? 'Quarter' : VZ.src === 'fut' ? 'Future' : VZ.src === 'cd' ? 'District' : 'Area'}</th>${ks.map(k => `<th class="r">${esc(D[k].name)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr><td>${esc(r.lab)}</td>${ks.map(k => `<td class="r">${r.h[k] == null ? '–' : esc(D[k].f(r.h[k]))}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const T = VZ.type;
  if (T === 'index') {
    const hr = rows.filter(r => !r.proj), pr = rows.filter((r, i) => r.proj || i === hr.length - 1);
    const z = ks.some(k => { const b = rows[0].h[k]; return !(b > 0) || rows.some(r => r.h[k] <= 0); });
    const tf = k => { const v = vals(k); const m = v.reduce((a, b) => a + b, 0) / v.length, sd = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length) || 1, b0 = rows[0].h[k]; return x => z ? (x - m) / sd : x / b0 * 100; };
    head.innerHTML = `<h2>${z ? 'Standardized (0 = average, 1 = one standard deviation)' : 'Indexed: each starts at 100'}</h2><p class="note">${z ? 'Some values are zero or negative, so the chart shows how far each is from its own average instead of an index.' : 'A line at 120 is 20% above its own starting level. Solid: history. Dashed: your plan.'}</p>`;
    fig.className = 'fig';
    lineChart(fig, ks.flatMap(k => { const f = tf(k); return [{ name: D[k].name, color: col(k), pts: hr.map(r => [r.t, f(r.h[k])]), dot: false, lab: false }, { name: D[k].name, color: col(k), pts: pr.map(r => [r.t, f(r.h[k])]), dash: true }]; }), { yf: v => z ? v.toFixed(1) : v.toFixed(0), rlab: true });
  } else if (T === 'multi') {
    head.innerHTML = '<h2>Small multiples</h2><p class="note">Each indicator on its own scale. Solid: history. Dashed: your plan.</p>';
    fig.innerHTML = `<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr))">${ks.map((k, i) => `<div><h3><span style="color:${col(k)}">■</span> ${esc(D[k].name)}</h3><div class="fig sm" id="vzm${i}"></div></div>`).join('')}</div>`;
    ks.forEach((k, i) => { const hr = rows.filter(r => !r.proj), pr = rows.filter((r, j) => r.proj || j === hr.length - 1); lineChart($('#vzm' + i), [{ name: '', color: col(k), pts: hr.map(r => [r.t, r.h[k]]), dot: false }, { name: '', color: col(k), pts: pr.map(r => [r.t, r.h[k]]), dash: true }], { yf: v => D[k].f(v) }); });
  } else if (T === 'hist') {
    head.innerHTML = VZ.src === 'cd' ? '<h2>How the 59 districts spread out</h2><p class="note">Each bar counts districts whose value falls in that range.</p>' : '<h2>How the 40 futures spread out</h2><p class="note">Each bar counts futures whose end-of-plan value falls in that range. A wide spread means the outcome depends on luck and on assumptions.</p>';
    fig.innerHTML = `<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr))">${ks.map((k, i) => `<div><h3><span style="color:${col(k)}">■</span> ${esc(D[k].name)}</h3><div class="fig sm" id="vzh${i}"></div></div>`).join('')}</div>`;
    ks.forEach((k, i) => histo($('#vzh' + i), vals(k).filter(v => v != null), col(k), D[k].f, VZ.src === 'cd' ? 'districts' : 'futures'));
  } else if (T === 'bars') {
    head.innerHTML = '<h2>Areas side by side</h2>';
    fig.innerHTML = `<div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(240px,1fr))">${ks.map(k => `<div><h3><span style="color:${col(k)}">■</span> ${esc(D[k].name)}</h3>${hbars(rows.map(r => [r.lab, r.h[k]]), col(k), D[k].f)}</div>`).join('')}</div>`;
  } else {
    if (!B) { head.innerHTML = '<h2>Pick indicator B</h2><p class="note">A scatter needs two indicators: A across, B up.</p>'; return; }
    const conn = T === 'conn';
    const cv = C ? vals(C).filter(v => v != null) : null, cl = cv ? Math.min(...cv) : 0, ch = cv ? Math.max(...cv) : 1;
    const R4 = RAMP.slice(1), cc = v => R4[ch === cl ? 1 : Math.min(3, Math.floor((v - cl) / (ch - cl) * 3.999))];
    const pts = rows.filter(r => r.h[A] != null && r.h[B] != null).map((r, i) => ({ x: r.h[A], y: r.h[B], lab: r.lab, proj: r.proj, fill: conn ? (r.proj ? 'var(--panel)' : col(A)) : C ? (r.h[C] == null ? 'var(--panel2)' : cc(r.h[C])) : col(A), tip: `${esc(D[A].name)}: ${esc(fA(r.h[A]))}<br>${esc(D[B].name)}: ${esc(fB(r.h[B]))}${C ? `<br>${esc(D[C].name)}: ${r.h[C] == null ? 'no data' : esc(D[C].f(r.h[C]))}` : ''}` }));
    head.innerHTML = `<h2>${esc(D[B].name)} against ${esc(D[A].name)}</h2><p class="note">${conn ? 'Each dot is a quarter, joined in time order. Filled: history; hollow and dashed: your plan.' : VZ.src === 'fut' ? 'Each dot is one simulated future at the end of the plan.' : VZ.src === 'cd' ? 'Each dot is a community district.' : VZ.src === 'bor' ? 'Each dot is a borough.' : 'Each dot is a quarter.'} The dashed grey line is the best straight-line fit.</p>`;
    fig.className = 'fig';
    scatter(fig, pts, { xf: fA, yf: fB, xl: D[A].name, yl: D[B].name, path: conn, labels: VZ.src === 'bor' ? 'all' : conn ? 'ends' : 'none', trend: true });
    if (C && !conn) leg.innerHTML = `<div class="legend"><span>Colour: ${esc(D[C].name)}</span><span>${esc(D[C].f(cl))}</span><span class="ramp" style="background:linear-gradient(90deg,${RAMP.slice(1).join(',')})"></span><span>${esc(D[C].f(ch))}</span></div>`;
  }
}
function scatter(el, pts, o) {
  if (el._ro) el._ro.disconnect();
  el.innerHTML = '<svg role="img"></svg><div class="tt"></div>';
  const svg = el.firstChild, tt = el.lastChild;
  const draw = () => {
    const W = el.clientWidth, H = el.clientHeight; if (!W || !H || !pts.length) return;
    const m = { l: 64, r: 18, t: 22, b: 44 };
    let x0 = Math.min(...pts.map(p => p.x)), x1 = Math.max(...pts.map(p => p.x)), y0 = Math.min(...pts.map(p => p.y)), y1 = Math.max(...pts.map(p => p.y));
    const px = (x1 - x0) * 0.08 || Math.abs(x1) * 0.1 || 1, py = (y1 - y0) * 0.1 || Math.abs(y1) * 0.1 || 1; x0 -= px; x1 += px; y0 -= py; y1 += py;
    const X = x => m.l + (x - x0) / (x1 - x0) * (W - m.l - m.r), Y = y => m.t + (1 - (y - y0) / (y1 - y0)) * (H - m.t - m.b);
    let g = '';
    const ys = nice((y1 - y0) / 4); for (let v = Math.ceil(y0 / ys) * ys; v <= y1; v += ys) g += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${m.l - 6}" y="${Y(v) + 4}" text-anchor="end">${esc(o.yf(v))}</text>`;
    const nx = Math.max(2, Math.floor((W - m.l - m.r) / 120)); const xs = nice((x1 - x0) / nx); for (let v = Math.ceil(x0 / xs) * xs; v <= x1; v += xs) g += `<line x1="${X(v)}" x2="${X(v)}" y1="${m.t}" y2="${H - m.b}" stroke="var(--line)" opacity=".5"/><text x="${X(v)}" y="${H - m.b + 16}" text-anchor="middle">${esc(o.xf(v))}</text>`;
    g += `<text x="${(m.l + W - m.r) / 2}" y="${H - 6}" text-anchor="middle" style="fill:var(--ink)">${esc(o.xl)} →</text><text x="${m.l}" y="${m.t - 8}" style="fill:var(--ink)">↑ ${esc(o.yl)}</text>`;
    if (o.trend && pts.length > 2) { const n = pts.length, mx = pts.reduce((a, p) => a + p.x, 0) / n, my = pts.reduce((a, p) => a + p.y, 0) / n; let sxy = 0, sxx = 0; pts.forEach(p => { sxy += (p.x - mx) * (p.y - my); sxx += (p.x - mx) ** 2; }); if (sxx > 0) { const b = sxy / sxx, a = my - b * mx; const lo = Math.min(...pts.map(p => p.x)), hi = Math.max(...pts.map(p => p.x)); g += `<line x1="${X(lo)}" y1="${Y(a + b * lo)}" x2="${X(hi)}" y2="${Y(a + b * hi)}" stroke="var(--ink2)" stroke-width="1.5" stroke-dasharray="4 4"/>`; } }
    if (o.path) { const hp = pts.filter(p => !p.proj), lastH = hp[hp.length - 1], pp = [lastH].concat(pts.filter(p => p.proj)); const d = a => a.map((p, i) => (i ? 'L' : 'M') + X(p.x).toFixed(1) + ',' + Y(p.y).toFixed(1)).join(''); g += `<path d="${d(hp)}" fill="none" stroke="var(--s1)" stroke-width="2"/>`; if (pp.length > 1) g += `<path d="${d(pp)}" fill="none" stroke="var(--s1)" stroke-width="2" stroke-dasharray="5 4"/>`; }
    pts.forEach((p, i) => { g += `<circle cx="${X(p.x).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="5" fill="${p.fill}" stroke="${o.path ? 'var(--s1)' : 'var(--panel)'}" stroke-width="2"/>`; });
    const lab = o.labels === 'all' ? pts : o.labels === 'ends' ? [pts[0], pts[pts.length - 1]] : [];
    lab.forEach(p => { const right = X(p.x) < W - 110; g += `<text x="${X(p.x) + (right ? 9 : -9)}" y="${Y(p.y) - 8}" text-anchor="${right ? 'start' : 'end'}" style="fill:var(--ink);paint-order:stroke;stroke:var(--panel);stroke-width:3px">${esc(p.lab.replace(' (plan)', ''))}</text>`; });
    svg.innerHTML = g;
    svg.onmousemove = e => { const r = svg.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top; let best = null, bd = 28 * 28; pts.forEach(p => { const d = (X(p.x) - mx) ** 2 + (Y(p.y) - my) ** 2; if (d < bd) { bd = d; best = p; } }); if (!best) { tt.style.display = 'none'; return; } tt.innerHTML = `<b>${esc(best.lab)}</b><div>${best.tip}</div>`; tt.style.display = 'block'; tt.style.left = Math.min(W - tt.offsetWidth - 4, Math.max(0, X(best.x) + 12)) + 'px'; tt.style.top = Math.max(0, Y(best.y) - tt.offsetHeight - 8) + 'px'; };
    svg.onmouseleave = () => { tt.style.display = 'none'; };
  };
  el._ro = new ResizeObserver(draw); el._ro.observe(el); draw();
}
function histo(el, v, color, f, unit = 'futures') {
  if (el._ro) el._ro.disconnect();
  el.innerHTML = '<svg role="img"></svg><div class="tt"></div>';
  const svg = el.firstChild, tt = el.lastChild;
  const lo = Math.min(...v), hi = Math.max(...v), nb = hi === lo ? 1 : 8, w = (hi - lo) / nb || 1;
  const bins = Array.from({ length: nb }, (_, i) => ({ a: lo + i * w, b: lo + (i + 1) * w, n: 0 }));
  v.forEach(x => bins[Math.min(nb - 1, Math.floor((x - lo) / w))].n++);
  const draw = () => {
    const W = el.clientWidth, H = el.clientHeight; if (!W || !H) return;
    const m = { l: 30, r: 8, t: 10, b: 26 }, mx = Math.max(...bins.map(b => b.n)), bw = (W - m.l - m.r) / nb;
    const Y = n => m.t + (1 - n / mx) * (H - m.t - m.b);
    let g = `<line x1="${m.l}" x2="${W - m.r}" y1="${H - m.b}" y2="${H - m.b}" stroke="var(--ink2)"/>`;
    [0, Math.ceil(mx / 2), mx].forEach(n => g += `<text x="${m.l - 6}" y="${Y(n) + 4}" text-anchor="end">${n}</text>`);
    bins.forEach((b, i) => { if (!b.n) return; const x = m.l + i * bw + 1, h = H - m.b - Y(b.n); g += `<path data-i="${i}" d="M${x},${H - m.b}V${Y(b.n) + Math.min(4, h)}q0,-4 4,-4h${Math.max(0, bw - 10)}q4,0 4,4V${H - m.b}Z" fill="${color}"/>`; });
    g += `<text x="${m.l}" y="${H - 6}">${esc(f(lo))}</text><text x="${W - m.r}" y="${H - 6}" text-anchor="end">${esc(f(hi))}</text>`;
    svg.innerHTML = g;
    svg.onmousemove = e => { const r = svg.getBoundingClientRect(); const i = Math.floor((e.clientX - r.left - m.l) / bw); const b = bins[i]; if (!b) { tt.style.display = 'none'; return; } tt.innerHTML = `<b>${b.n} of ${v.length} ${unit}</b><div>${esc(f(b.a))} to ${esc(f(b.b))}</div>`; tt.style.display = 'block'; tt.style.left = Math.min(W - tt.offsetWidth - 4, m.l + i * bw + bw) + 'px'; tt.style.top = '4px'; };
    svg.onmouseleave = () => { tt.style.display = 'none'; };
  };
  el._ro = new ResizeObserver(draw); el._ro.observe(el); draw();
}


// ---------- intro walkthrough & first-visit tips ----------
const ILL = {
  city: `<svg viewBox="0 0 300 300"><polygon class="red" transform="translate(72 72) scale(0.8) translate(-185 -110)" points="185.0,36.0 203.8,92.1 263.0,92.7 215.4,127.9 233.2,184.3 185.0,150.0 136.8,184.3 154.6,127.9 107.0,92.7 166.2,92.1"/><polygon class="red" points="0,250 300,95 300,125 0,280"/>${(() => { let r = 11, g = '', x = 6; const R = () => (r = r * 16807 % 2147483647) / 2147483647; while (x < 300) { const w = 14 + R() * 24, h = 40 + R() * (x > 110 && x < 190 ? 120 : 70); g += `<rect class="ink" x="${x}" y="${300 - h}" width="${w}" height="${h}"/>`; x += w + 3; } return g; })()}<rect class="ink" x="146" y="70" width="9" height="230"/></svg>`,
  plan: `<svg viewBox="0 0 300 300"><rect class="pap sk" x="28" y="40" width="110" height="140" stroke-width="4"/>${[70, 95, 120, 145].map(y => `<rect class="ink" x="46" y="${y}" width="${40 + (y % 3) * 18}" height="9"/>`).join('')}<rect class="red" x="46" y="55" width="74" height="9"/><polygon class="red" points="140,120 238,120 238,96 284,140 238,184 238,160 140,160"/>${[0, 1, 2].map(i => `<rect class="ink" x="${170 + i * 40}" y="${300 - 60 - i * 30}" width="32" height="${60 + i * 30}"/>`).join('')}</svg>`,
  quarter: `<svg viewBox="0 0 300 300">${[0, 1, 2, 3].map(i => `<rect class="${i === 1 ? 'red' : 'ink'}" x="${24 + i * 66}" y="${110 - (i === 1 ? 18 : 0)}" width="54" height="${80 + (i === 1 ? 18 : 0)}"/><text x="${51 + i * 66}" y="${230}" text-anchor="middle" style="font:800 26px var(--display);fill:var(--ink)">Q${i + 1}</text>`).join('')}<polygon class="red" points="24,262 250,262 250,252 276,268 250,284 250,274 24,274"/></svg>`,
  balance: `<svg viewBox="0 0 300 300"><polygon class="ink" points="150,70 132,270 168,270"/><rect class="ink" x="30" y="92" width="240" height="10" transform="rotate(-8 150 97)"/><rect class="ink" x="40" y="114" width="70" height="60"/><rect class="red" x="196" y="78" width="54" height="40"/><rect class="pap sk" x="96" y="262" width="108" height="14" stroke-width="4"/><circle class="red" cx="150" cy="70" r="10"/></svg>`,
  others: `<svg viewBox="0 0 300 300">${Array.from({ length: 51 }, (_, i) => `<rect class="${i < 24 ? 'red' : 'ink'}" x="${22 + (i % 9) * 29}" y="${40 + Math.floor(i / 9) * 32}" width="22" height="22"/>`).join('')}<rect class="ink" x="22" y="244" width="254" height="10"/><text x="150" y="286" text-anchor="middle" style="font:800 22px var(--display);fill:var(--ink)">26 votes to pass</text></svg>`,
  goals: `<svg viewBox="0 0 300 300"><circle class="pap sk" cx="150" cy="150" r="118" stroke-width="10"/><circle class="red" cx="150" cy="150" r="84"/><circle class="pap" cx="150" cy="150" r="54"/><circle class="ink" cx="150" cy="150" r="24"/><polygon class="ink" points="150,150 290,30 296,40 156,160"/></svg>`,
  look: `<svg viewBox="0 0 300 300">${[50, 90, 70, 130, 110, 170].map((h, i) => `<rect class="${i === 4 ? 'red' : 'ink'}" x="${26 + i * 36}" y="${250 - h}" width="26" height="${h}"/>`).join('')}<circle class="sk" cx="217" cy="110" r="52" stroke-width="12" fill="none"/><rect class="ink" x="249" y="150" width="16" height="55" transform="rotate(-40 257 150)"/></svg>`,
};
const INTRO = [
  { ill: 'city', h: 'You run Vienna\'s planning bureau', p: ['It is January 2027. For the next five years you decide how Vienna uses its land, money and workers.', 'Every starting number comes from real 2025 and 2026 data: just over 2 million people, a budget of about €21 billion, a city that already owns a quarter of its homes, and building permits at their lowest in years.'] },
  { ill: 'plan', h: 'What a planned economy means', p: ['In a market economy, prices and private companies mostly decide what gets built and who gets it. In a planned economy, a public plan decides: how many homes, how much food and power, who trains for which job.', 'This game asks how far one city could take that idea, and what it would cost. You can go a little further than today or all the way.'] },
  { ill: 'quarter', h: 'Every quarter: decide, then run', p: ['Each turn is three months. Make your choices, then press Run quarter. The <b>Decisions</b> page collects every choice in one place and shows what you changed.'], ul: ['<b>Laws</b>: set the rules, from rent to child care to who owns what.', '<b>Taxes</b>: decide who pays for it.', '<b>Plan</b>: put money and training places where they are needed.'], p2: 'A short report then shows what happened and why.' },
  { ill: 'balance', h: 'Everything has to add up', p: ['A new home needs builders. Builders need training. Everything needs money. The Plan tab lists each resource as needed against available, the way real planning offices did it.', 'A red row is a shortage. Fix it by investing or training, or lower the goal.'] },
  { ill: 'others', h: 'You don\'t rule alone', p: ['The City Council votes on your laws, and you need 51 of 100 votes; your SPÖ has 43. The federal government controls tenancy law, most taxes and the police. Unions negotiate wages, the Constitutional Court can strike laws down, and the Stability Pact limits borrowing.', 'If deficits pile up, the budget is frozen. In spring 2030, voters decide whether the SPÖ stays in charge.'] },
  { ill: 'goals', h: 'Your goals for 2031', p: ['There are ten goals: fewer homes missing, fewer people in homeless services, less hunger, enough power, lower emissions, jobs, health, kindergarten places, public support and a budget that balances.', 'Real five-year plans rarely hit every target. See how many you can, and which ones fight each other.'] },
  { ill: 'look', h: 'Look before you leap', p: ['The Economy page shows what the plan does underneath: hidden reserves, queues, black markets and graft, and a map of how it all connects. The Map shows needs district by district; Scenarios runs 40 possible futures. Undo takes back the last quarter.', 'A good first move: open Laws, choose "A guaranteed place from age 1" under Child care, then press Run quarter.'] },
];
// ---------- prologue: why this exists ----------
function proPanels() {
  return [
    { bg: 'red', big: true, ill: 'star', h: 'A fair economy can be planned.',
      p: ['A home for everyone who needs one. Food on every table, clean power, child care, work that pays. None of this is beyond our means. It is a question of who decides what gets made, and for whom.'] },
    { bg: 'paper', ill: 'queue', h: 'The market cannot plan for a crisis.',
      p: ['Climate change will make water, energy, land and food scarcer everywhere. Markets answer shortages with higher prices, so the people with the least go without first. Firms build what pays today, not the flood walls, clean power and affordable homes everyone will need tomorrow.', 'Climate change has been called the greatest market failure the world has ever seen: no single firm profits from preventing it. This simulator exists to show that the alternative, a democratic socialist planned economy, is possible today.'] },
    { bg: 'black', ill: 'quarter', h: 'Winning is only half the job.',
      p: ['We pour our energy into electing the right people. Then they take office with a promise and no machine to deliver it.', 'Rent freezes, public grocery stores, free child care: keeping such promises takes builders who are not yet trained, budgets that higher governments control and votes that have to be counted. The movement needs its planning tools ready before the next victory, not after.'] },
    { bg: 'paper', ill: 'tub', h: 'Scarcity is coming. Someone will ration.',
      p: ['Heat, floods and failed harvests will make water, energy, land and food scarcer. The world can emit about 130 billion more tonnes of CO₂ for an even chance of holding warming to 1.5 °C: roughly three years at today\'s rate.', 'A market rations scarce things by price, and the poorest go without. A plan rations by need and builds before the crisis. The question is not whether we will plan, but who plans and for whom.'] },
    { bg: 'red', ill: 'ledger', h: 'We have tools no planner ever had.',
      p: ['Gosplan balanced an economy across a continent with paper ledgers, slide rules and reports that took weeks to arrive. Today public data updates every month, meters count energy by the minute and an ordinary laptop solves planning problems with millions of variables.', 'The old objection was that a plan could never know enough. Every year it knows more. What remains hard is honest reporting and real democratic control, and this game models both.'] },
    { bg: 'paper', ill: 'balance', h: 'Everything is connected. That is the point.',
      p: ['A home needs builders, builders need training, training needs teachers, everything needs power, and every law needs a majority on the city council. Run the city for five years and you will feel each choice pull on all the others.', 'Yes, it is complex. Capitalism is complex too; it just plans behind closed doors, where a few people plan for profit. We want the plan in the open, made for everyone.'] },
    { bg: 'black', ill: 'look', h: 'Real data. An honest model. On the side of planning.',
      ul: ['Every starting number comes from official public statistics: census, labour, housing and city budget data. Most refresh automatically every month.', 'Every assumption is labelled, and every source is one click away.', 'The failures of 20th-century planning are in the model too: queues, hidden reserves, graft. We take planning seriously enough to learn from where it went wrong.'] },
    { bg: 'red', big: true, ill: 'star', h: 'Take the chair.', last: true,
      p: ['Five years. Ten goals. One city. Show that it can be done, then send us your plan. The best ideas go to the people who can make them law.'] },
  ];
}
const PRO_STAR = `<svg viewBox="0 0 300 300"><polygon class="ink" points="150,30 178,112 264,112 194,162 220,246 150,196 80,246 106,162 36,112 122,112"/></svg>`;
const PRO_MARKS = {
  // a fragment of the street grid from the front page
  grid: () => { const R = pRng(5); let g = '<svg viewBox="0 0 300 300"><g transform="rotate(-29 150 150)">'; for (let i = -3; i < 8; i++) for (let j = -3; j < 10; j++) { const t = R(); g += `<rect class="${t < 0.16 ? 'red' : 'ink'}" x="${i * 50}" y="${j * 37}" width="42" height="29"/>`; } return g + '<rect class="bgc" x="-200" y="128" width="700" height="16"/></g></svg>'; },
  // the map marker: a ring and a dot on the grid
  pin: () => { const R = pRng(8); let g = '<svg viewBox="0 0 300 300"><g transform="rotate(-29 150 150)" opacity=".9">'; for (let i = -3; i < 8; i++) for (let j = -3; j < 10; j++) g += `<rect class="ink" x="${i * 50}" y="${j * 37}" width="42" height="29" opacity="${(0.25 + R() * 0.25).toFixed(2)}"/>`; return g + '</g><circle cx="150" cy="150" r="92" fill="none" class="sk" stroke-width="22"/><circle class="ink" cx="150" cy="150" r="34"/></svg>'; },
  // a city of unit squares, the planned ones in light
  units: () => { const R = pRng(11); let g = '<svg viewBox="0 0 300 300">'; for (let c = 0; c < 15; c++) { const h = 3 + Math.floor(R() * (c > 3 && c < 11 ? 11 : 7)), p = R() < 0.6 ? 1 + Math.floor(R() * 3) : 0; for (let k = 0; k < h + p; k++) g += `<rect class="${k >= h ? 'red' : 'ink'}" x="${8 + c * 19}" y="${282 - k * 19 - 15}" width="15" height="15"/>`; } return g + '</svg>'; },
  // one housing block, drawn in three faces
  block: () => '<svg viewBox="0 0 300 300"><polygon class="ink" points="150,40 250,98 250,248 150,290 150,140"/><polygon class="ink" opacity=".75" points="150,40 50,98 50,248 150,290 150,140"/><polygon class="red" points="150,40 250,98 150,150 50,98"/>' + [0, 1, 2, 3, 4].map(k => `<line x1="60" y1="${130 + k * 26}" x2="140" y2="${172 + k * 26}" class="skr" stroke-width="7"/><line x1="160" y1="${172 + k * 26}" x2="240" y2="${130 + k * 26}" class="skr" stroke-width="7"/>`).join('') + '</svg>',
};
Object.assign(PRO_MARKS, {
  // people side by side, neighbours' hands joined above their heads
  unite: () => {
    // poster style: flat colours, hard-edged shadows, heads raised toward the right, a sun and wedge rays behind
    const skin = ['#f0d2a8', '#6b3d22', '#c68650', '#3f2414', '#e2b088'], cloth = ['#111', '#f3e3c3', '#8c1410', '#111', '#f3e3c3'], wear = ['cap', 'scarf', 'hair', 'cap', 'scarf'];
    const xs = [0, 75, 150, 225, 300], sy = [226, 214, 220, 210, 224], top = 34; let arms = '', bodies = '', hands = '';
    const fist = (x, y, c, flip) => `<g transform="translate(${x} ${y}) rotate(${flip ? 10 : -10})"><polygon points="-15,-14 12,-18 17,-5 15,13 -13,16" fill="${c}" stroke="#000" stroke-width="3" stroke-linejoin="miter"/><path d="M -14 -4 H 14 M -13 6 H 14" stroke="#000" stroke-width="2.5"/><polygon points="-15,-14 -2,-16 -4,15 -13,16" fill="#000" opacity=".3"/></g>`;
    const head = (x, y, c, w) => {
      const hw = w === 'cap' ? '<polygon points="-25,-12 -21,-35 17,-38 23,-24 40,-21 37,-14" fill="#111" stroke="#000" stroke-width="3"/><rect x="-23" y="-17" width="46" height="5" fill="#8c1410"/>'
        : w === 'scarf' ? '<polygon points="-26,-4 -13,-36 17,-34 24,-18 9,-20 -6,-12 -15,26" fill="#8c1410" stroke="#000" stroke-width="3"/>'
        : '<polygon points="-24,-6 -16,-30 2,-36 20,-30 25,-20 6,-24 -10,-16 -16,4" fill="#111"/>';
      return `<g transform="translate(${x} ${y}) rotate(-12)"><polygon points="-21,-16 0,-30 17,-24 22,-8 30,1 22,5 23,13 14,25 -3,27 -15,16 -23,0" fill="${c}" stroke="#000" stroke-width="3" stroke-linejoin="miter"/><polygon points="-21,-16 -2,-28 -6,27 -15,16 -23,0" fill="#000" opacity=".32"/><path d="M 10 -6 L 18 -7" stroke="#000" stroke-width="3"/><path d="M 13 15 L 20 13" stroke="#000" stroke-width="2.5"/>${hw}</g>`;
    };
    const joins = xs.slice(0, -1).map((x, i) => [x + 37.5, top + (i % 2 ? 16 : 0)]);
    xs.forEach((x, i) => {
      const y = sy[i], sh = 34;
      const targets = [i > 0 ? joins[i - 1] : [x - 40, top + 22], i < 4 ? joins[i] : [x + 40, top + 22]];
      [[[x - sh + 6, y], targets[0], -1], [[x + sh - 6, y], targets[1], 1]].forEach(([a0, b0, d]) => { const b1 = [b0[0] - d * 7, b0[1] + 14]; const mx = a0[0] + (b1[0] - a0[0]) * 0.55, my = a0[1] + (b1[1] - a0[1]) * 0.55;
        arms += `<line x1="${a0[0]}" y1="${a0[1]}" x2="${b1[0]}" y2="${b1[1]}" stroke="#000" stroke-width="24"/><line x1="${a0[0]}" y1="${a0[1]}" x2="${b1[0]}" y2="${b1[1]}" stroke="${skin[i]}" stroke-width="17"/><line x1="${a0[0]}" y1="${a0[1]}" x2="${mx}" y2="${my}" stroke="#000" stroke-width="30"/><line x1="${a0[0]}" y1="${a0[1]}" x2="${mx}" y2="${my}" stroke="${cloth[i]}" stroke-width="24"/>`; });
      bodies += `<path d="M ${x - sh - 8} 320 L ${x - sh} ${y} L ${x - 10} ${y - 7} L ${x + 10} ${y - 7} L ${x + sh} ${y} L ${x + sh + 8} 320 Z" fill="${cloth[i]}" stroke="#000" stroke-width="3" stroke-linejoin="miter"/><polygon points="${x - sh - 8},320 ${x - sh},${y} ${x - 6},${y - 5} ${x - 18},320" fill="#000" opacity=".3"/><path d="M ${x - 11} ${y - 7} L ${x} ${y + 16} L ${x + 11} ${y - 7}" fill="none" stroke="${cloth[i] === '#111' ? '#8c1410' : '#000'}" stroke-width="4"/><rect x="${x - 8}" y="${y - 28}" width="16" height="22" fill="${skin[i]}" stroke="#000" stroke-width="2"/>${head(x, y - 50, skin[i], wear[i])}`;
    });
    joins.forEach(([x, y], i) => { hands += fist(x - 6, y + 4, skin[i], false) + fist(x + 6, y - 2, skin[i + 1], true); });
    hands += fist(xs[0] - 40, top + 22, skin[0], false) + fist(xs[4] + 40, top + 22, skin[4], true);
    const cx = 150, cy = 44, n = 16, rays = Array.from({ length: n }, (_, i) => { const a1 = (i / n) * 2 * Math.PI, a2 = a1 + Math.PI / n, r = 330; return `<polygon points="${cx},${cy} ${(cx + r * Math.cos(a1)).toFixed(1)},${(cy + r * Math.sin(a1)).toFixed(1)} ${(cx + r * Math.cos(a2)).toFixed(1)},${(cy + r * Math.sin(a2)).toFixed(1)}" fill="#000" opacity=".16"/>`; }).join('');
    return `<svg viewBox="-70 0 440 320" style="overflow:visible"><g class="rays">${rays}</g><circle cx="${cx}" cy="${cy}" r="44" fill="#f3e3c3" opacity=".92"/>${arms}${bodies}${hands}</svg>`;
  },
  // poster style without people: a city of new blocks rising toward a sun, a crane setting the last piece
  rise: () => {
    const cx = 150, cy = 140, n = 16, rays = Array.from({ length: n }, (_, i) => { const a1 = (i / n) * 2 * Math.PI, a2 = a1 + Math.PI / n, r = 330; return `<polygon points="${cx},${cy} ${(cx + r * Math.cos(a1)).toFixed(1)},${(cy + r * Math.sin(a1)).toFixed(1)} ${(cx + r * Math.cos(a2)).toFixed(1)},${(cy + r * Math.sin(a2)).toFixed(1)}" fill="#000" opacity=".16"/>`; }).join('');
    const B = [[-62, 46, 92, '#111'], [-10, 48, 134, '#111'], [44, 54, 176, '#7a1210'], [104, 46, 118, '#111'], [156, 62, 214, '#111'], [224, 48, 150, '#f3e3c3'], [278, 52, 104, '#111']];
    let g = '';
    B.forEach(([x, w, h, c]) => { const y = 280 - h, win = c === '#f3e3c3' ? '#111' : '#f3e3c3';
      g += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" stroke="#000" stroke-width="3"/>`;
      for (let yy = y + 12; yy < 268; yy += 16) for (let xx = x + 8; xx + 8 <= x + w - 6; xx += 13) g += `<rect x="${xx}" y="${yy}" width="7" height="8" fill="${win}" opacity="${c === '#7a1210' ? 0.85 : 0.9}"/>`;
      g += `<polygon points="${x},${y} ${x + w * 0.32},${y} ${x + w * 0.18},280 ${x},280" fill="#000" opacity=".28"/>`; });
    const crane = `<rect x="334" y="34" width="10" height="246" fill="#111"/>${Array.from({ length: 12 }, (_, i) => `<line x1="334" y1="${44 + i * 20}" x2="344" y2="${54 + i * 20}" stroke="#f3e3c3" stroke-width="2"/>`).join('')}<rect x="190" y="30" width="190" height="9" fill="#111"/><polygon points="339,30 352,8 365,30" fill="#111"/><line x1="352" y1="9" x2="196" y2="30" stroke="#111" stroke-width="3"/><line x1="352" y1="9" x2="378" y2="30" stroke="#111" stroke-width="3"/><rect x="362" y="39" width="18" height="16" fill="#111"/><line x1="246" y1="39" x2="246" y2="96" stroke="#111" stroke-width="3"/><rect x="226" y="96" width="40" height="24" fill="#8c1410" stroke="#000" stroke-width="3"/><polygon points="226,96 238,96 232,120 226,120" fill="#000" opacity=".3"/>`;
    return `<svg viewBox="-70 0 440 320" style="overflow:visible"><defs><clipPath id="riseClip"><rect x="-400" y="-400" width="1200" height="680"/></clipPath></defs><g class="rays" clip-path="url(#riseClip)">${rays}</g><circle cx="${cx}" cy="${cy}" r="74" fill="#f3e3c3" opacity=".92"/>${g}${crane}<rect x="-74" y="280" width="458" height="14" fill="#111"/></svg>`;
  },
  // a hammer in the flat poster style: black head, cream handle, hard shadows, wedge rays behind
  hammer: () => {
    const cx = 150, cy = 120, n = 16, rays = Array.from({ length: n }, (_, i) => { const a1 = (i / n) * 2 * Math.PI, a2 = a1 + Math.PI / n, r = 330; return `<polygon points="${cx},${cy} ${(cx + r * Math.cos(a1)).toFixed(1)},${(cy + r * Math.sin(a1)).toFixed(1)} ${(cx + r * Math.cos(a2)).toFixed(1)},${(cy + r * Math.sin(a2)).toFixed(1)}" fill="#000" opacity=".16"/>`; }).join('');
    const h = `<g transform="translate(150 170) scale(1.4) translate(-150 -170) rotate(-35 150 170)">
      <rect x="136" y="118" width="28" height="196" fill="#f3e3c3" stroke="#000" stroke-width="3"/><rect x="136" y="118" width="9" height="196" fill="#000" opacity=".25"/>
      ${[248, 266, 284].map(y => `<rect x="136" y="${y}" width="28" height="9" fill="#111"/>`).join('')}
      <polygon points="66,60 250,60 250,120 66,120 26,108 26,72" fill="#111" stroke="#000" stroke-width="3" stroke-linejoin="miter"/>
      <rect x="250" y="50" width="26" height="80" fill="#111" stroke="#000" stroke-width="3"/>
      <rect x="76" y="67" width="168" height="8" fill="#f3e3c3" opacity=".35"/><rect x="255" y="57" width="6" height="66" fill="#f3e3c3" opacity=".35"/>
      <rect x="126" y="116" width="48" height="16" fill="#8c1410" stroke="#000" stroke-width="3"/></g>`;
    return `<svg viewBox="-70 0 440 320" style="overflow:visible"><g class="rays">${rays}</g>${h}</svg>`;
  },
  // raised forearms, clasped in pairs, rising from the bottom
  hands: () => {
    const skin = ['#f1d8b8', '#5a3824', '#c99368', '#8a5a3a', '#e3b48c', '#3d2618']; let g = '';
    const pairs = [[40, 110], [130, 60], [220, 100]];
    pairs.forEach(([cx, cy], p) => {
      [[-1, skin[p * 2]], [1, skin[p * 2 + 1]]].forEach(([d, c]) => { const bx = cx + d * 46; g += `<path d="M ${bx - 18} 320 L ${cx + d * 6 - 16} ${cy + 14} L ${cx + d * 6 + 16} ${cy + 18} L ${bx + 18} 320 Z" fill="${c}" stroke="#000" stroke-width="3"/><path d="M ${bx - 22} 320 L ${bx - 20} 250 L ${bx + 20} 250 L ${bx + 22} 320 Z" fill="${p === 1 && d > 0 ? '#f6ead6' : '#000'}"/>`; });
      g += `<ellipse cx="${cx}" cy="${cy}" rx="26" ry="30" fill="${skin[p * 2]}" stroke="#000" stroke-width="3"/><path d="M ${cx - 20} ${cy - 10} Q ${cx} ${cy - 30} ${cx + 22} ${cy - 6} M ${cx - 22} ${cy + 4} Q ${cx} ${cy - 14} ${cx + 22} ${cy + 8} M ${cx - 18} ${cy + 18} Q ${cx} ${cy + 2} ${cx + 18} ${cy + 20}" fill="none" stroke="#000" stroke-width="3"/>`;
    });
    return `<svg viewBox="-20 0 300 300" style="overflow:visible">${g}</svg>`;
  },
});
function proIll(k) { if (k === 'star') { const m = PRO_MARKS[(SITE && SITE.mark) || 'star']; return m ? m() : PRO_STAR; } return LILL[k] || ILL[k] || ''; }
try { window.PB_MARKS = PRO_MARKS; } catch (e) { }
function openPrologue() {
  const el = $('#prologue'); const P = proPanels();
  el.innerHTML = `<button class="btn proskip" id="proSkip">Skip to the game</button>
    <nav class="prodots" aria-label="Sections">${P.map((_, i) => `<a href="#pro${i}" aria-label="Part ${i + 1} of ${P.length}"></a>`).join('')}</nav>
    ${P.map((x, i) => `<section class="pro bg-${x.bg} ${x.big ? 'big' : ''}" id="pro${i}"><div class="prow">
      <div class="prot"><h2 ${i === 0 ? 'id="proH" tabindex="-1"' : ''}>${esc(x.h)}</h2>
        ${x.stats ? `<div class="prostats">${x.stats.map(s => `<div><b>${esc(s[0])}</b><span>${esc(s[1])}</span></div>`).join('')}</div>` : ''}
        ${(x.p || []).map(t => `<p>${esc(t)}</p>`).join('')}${x.ul ? `<ul>${x.ul.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
        ${x.last ? `<div class="row probtns"><button class="btn proGo" id="proStart">Start planning</button><button class="btn proAlt" id="proHow">How the game works</button></div>` : i === 0 ? `<a class="pronext" href="#pro1">Read why</a>` : ''}</div>
      ${x.ill ? `<div class="proi ill" aria-hidden="true">${proIll(x.ill)}</div>` : ''}</div></section>`).join('')}`;
  el.hidden = false; document.body.classList.add('noscroll'); el.scrollTop = 0;
  const done = () => { try { localStorage.setItem('pb-why', '1'); } catch (e) { } el.hidden = true; el.innerHTML = ''; document.body.classList.remove('noscroll'); };
  $('#proSkip').onclick = done; $('#proStart').onclick = () => { done(); const b = $('#begin'); if (b) b.focus(); };
  $('#proHow').onclick = () => { done(); openIntro(0); };
  const dots = $$('.prodots a', el);
  el.querySelectorAll('a[href^="#pro"]').forEach(a => a.onclick = e => { e.preventDefault(); const t = $(a.getAttribute('href'), el); if (t) t.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); });
  const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { const i = +en.target.id.slice(3); dots.forEach((d, j) => d.classList.toggle('on', j === i)); el.dataset.bg = P[i].bg; } }), { root: el, threshold: 0.55 });
  $$('.pro', el).forEach(s => io.observe(s));
  el.onkeydown = e => { if (e.key === 'Escape') done(); };
  const h = $('#proH'); if (h) h.focus({ preventScroll: true });
}
const whySeen = () => { try { return localStorage.getItem('pb-why') === '1'; } catch (e) { return true; } };

let introStep = 0;
function introHTML() {
  const s = INTRO[introStep], last = introStep === INTRO.length - 1;
  return `<div class="intro"><div class="ill" aria-hidden="true">${ILL[s.ill]}</div><div class="itx">
    <div class="steps" role="tablist" aria-label="Intro steps">${INTRO.map((x, i) => `<button role="tab" aria-selected="${i === introStep}" aria-label="Step ${i + 1}: ${esc(x.h)}" class="${i === introStep ? 'on' : ''}" data-st="${i}">${i + 1}</button>`).join('')}</div>
    <h2 id="introH" tabindex="-1">${esc(s.h)}</h2>${s.p.map(t => `<p>${t}</p>`).join('')}${s.ul ? `<ul>${s.ul.map(t => `<li>${t}</li>`).join('')}</ul>` : ''}${s.p2 ? `<p>${s.p2}</p>` : ''}
    <div class="inav"><button class="skip" id="iSkip">${last ? '' : 'Skip the intro'}</button>${introStep ? '<button class="btn" id="iBack">Back</button>' : ''}${last && S ? '<button class="btn" id="iGuide">Full guide</button>' : ''}<button class="btn go" id="iNext">${last ? (S ? 'Start planning' : 'Close') : 'Next'}</button></div></div></div>`;
}
function openIntro(step = 0) {
  introStep = step; noteOpener();
  const card = $('#modalCard'); card.classList.add('wide'); card.innerHTML = introHTML(); $('#modal').classList.add('on');
  const bind = () => {
    $$('[data-st]', card).forEach(b => b.onclick = () => { introStep = +b.dataset.st; card.innerHTML = introHTML(); bind(); const n = $(`[data-st="${introStep}"]`, card); if (n) n.focus(); });
    const done = () => { try { localStorage.setItem('pb-intro', '1'); } catch (e) { } card.classList.remove('wide'); closeModal(); };
    $('#iNext').onclick = () => { if (introStep === INTRO.length - 1) done(); else { introStep++; card.innerHTML = introHTML(); bind(); $('#introH').focus(); } };
    const bk = $('#iBack'); if (bk) bk.onclick = () => { introStep--; card.innerHTML = introHTML(); bind(); $('#introH').focus(); };
    $('#iSkip').onclick = done;
    const ig = $('#iGuide'); if (ig) ig.onclick = () => { done(); tab = 'guide'; render(); window.scrollTo({ top: 0 }); };
  };
  bind(); $('#iNext').focus();
}
const introSeen = () => { try { return localStorage.getItem('pb-intro') === '1'; } catch (e) { return true; } };

const TIPS = {
  justice: 'Crime, prisons, drugs and evictions, with the research behind each lever. The police are federal; the city\'s prevention budget can be changed here or on Decisions.',
  decide: 'Every choice you can make this quarter in one place: laws, levies, investment, training, rules and area priorities. The box on the right lists what you changed and how many targets the plan now reaches by 2031.',
  overview: 'The control figures: every target of the plan with its starting value, today\'s value and how much of the way you have come. Select a row to chart it.',
  climate: 'Emissions against the 1.5 °C pathway and the city\'s 2040 climate-neutrality goal, where they come from, and the city\'s share of the remaining global carbon budget.',
  economy: 'What happens inside the plan: how enterprises report and hoard, queues and waiting lists, black markets and graft, plus tourist flats, shops, firms and commuters. The map at the bottom shows how everything connects.',
  map: 'Colour shows one indicator for each of the 23 districts; pick a Height to add a second. Click a district for details, and set an area\'s priority for new public homes.',
  laws: 'Pick one option per row. Tags show the cost, the risks and today\'s City Council vote count. New laws take effect when you run the quarter.',
  taxes: 'Drag the sliders to draft a levy package and see who pays. The city\'s own levies go to a City Council vote; everything else has to be sent to the federal level.',
  plan: 'Set investment and training here. The table shows where the plan is short; red rows need attention. The solver can search for the cheapest plan that meets your goals.',
  politics: 'Who can block or slow you down: the City Council parties, the federal government, union contracts and protest. Borrowing limits are on the Budget page.',
  scenarios: 'Save your current plan, change it, save again and compare. The lower half shows how sure you can be across 40 possible futures.',
  viz: 'Pick up to three indicators and a chart type, or start with one of the questions under "Try".',
  labor: 'Homelessness and the safety net, schools, care, workers by sector and an ageing population. Training takes years, so start early.',
  services: 'Water, waste, power, transit, new lines, food and hospitals: the systems that have to keep working whatever else you change.',
  budget: 'Where the money comes from and where it goes, and what lenders think of it. Deficits that last four quarters hand the budget to the State.',
  trends: 'Pick any indicator to chart its simulated history and your projection, next to real historical data.',
};
function tipSeen(t) { try { return (JSON.parse(localStorage.getItem('pb-tips') || '[]')).includes(t); } catch (e) { return true; } }
function addTip(t) {
  if (!TIPS[t] || tipSeen(t)) return;
  const v = $('#v-' + t); if (!v || v.querySelector('.tip')) return;
  v.insertAdjacentHTML('afterbegin', `<div class="tip" role="note"><p><b>${esc(TABS.find(x => x[0] === t)[1])}.</b> ${esc(TIPS[t])}</p><button class="btn" data-tipx="${t}">Got it</button></div>`);
  v.querySelector('[data-tipx]').onclick = e => { try { const a = JSON.parse(localStorage.getItem('pb-tips') || '[]'); a.push(t); localStorage.setItem('pb-tips', JSON.stringify(a)); } catch (er) { } e.target.closest('.tip').remove(); };
}
// ---------- start-screen graphics: alternatives to the star ----------
const PBAND = `<polygon points="-60,780 640,262 640,352 -60,870" fill="#000"/><text transform="translate(250 600) rotate(-36.5)" style="font:900 42px var(--display);font-stretch:62%;fill:#fff7e6;letter-spacing:.03em">PLAN 2027–2031</text>`;
function pRng(seed) { let r = seed; return () => (r = r * 16807 % 2147483647) / 2147483647; }
const POSTERS = {
  star: () => posterGfx(),
  // a city built from unit squares: each square a home, red ones are planned
  squares: () => {
    const R = pRng(11); let g = ''; const s = 15, gap = 4;
    for (let c = 0; c * (s + gap) < 640; c++) {
      const x = c * (s + gap); const mid = Math.abs(x - 330) < 170;
      const h = Math.floor(5 + R() * (mid ? 26 : 16)); const plan = R() < 0.55 ? Math.floor(2 + R() * 6) : 0;
      for (let k = 0; k < h + plan; k++) { const y = 790 - k * (s + gap) - s; if (y < 40) break; g += `<rect x="${x}" y="${y}" width="${s}" height="${s}" fill="${k >= h ? 'var(--red)' : 'var(--ink)'}"${k >= h && k === h + plan - 1 && R() < 0.5 ? ' opacity=".5"' : ''}/>`; }
    }
    for (let i = 0; i < 40; i++) g += `<rect x="${Math.floor(R() * 32) * (s + gap)}" y="${60 + Math.floor(R() * 14) * (s + gap)}" width="${s}" height="${s}" fill="var(--red)" opacity="${(0.15 + R() * 0.5).toFixed(2)}"/>`;
    return g;
  },
  // the city seen from above: a street grid, a river, planned blocks in red
  map: () => {
    const R = pRng(5); let g = '';
    g += `<g transform="rotate(-29 330 420)">`;
    for (let i = -6; i < 16; i++) for (let j = -4; j < 20; j++) {
      const x = i * 62, y = j * 46, t = R();
      g += `<rect x="${x}" y="${y}" width="52" height="36" fill="${t < 0.16 ? 'var(--red)' : t < 0.2 ? 'none' : 'var(--ink)'}" ${t >= 0.16 && t < 0.2 ? 'stroke="var(--red)" stroke-width="3"' : ''} opacity="${t < 0.2 ? 1 : 0.88}"/>`;
    }
    g += `<rect x="-400" y="300" width="1400" height="34" fill="var(--paper)"/><rect x="250" y="-400" width="30" height="1600" fill="var(--paper)"/></g>`;
    g += `<path d="M 640 120 C 470 260 520 430 330 520 S 120 700 -20 820 L -20 900 L 120 900 C 250 760 380 690 480 560 S 560 330 680 210 Z" fill="var(--water)"/>`;
    g += `<circle cx="480" cy="300" r="58" fill="none" stroke="var(--red)" stroke-width="10"/><circle cx="480" cy="300" r="14" fill="var(--red)"/>`;
    return g;
  },
  // a tower crane lifting the plan into place
  crane: () => {
    const R = pRng(9); let g = '';
    for (let x = 0; x < 640;) { const w = 26 + R() * 46, h = 90 + R() * (x > 160 && x < 460 ? 170 : 110), open = R() < 0.25; g += open ? `<rect x="${x.toFixed(0)}" y="${(800 - h).toFixed(0)}" width="${w.toFixed(0)}" height="${h.toFixed(0)}" fill="none" stroke="var(--ink)" stroke-width="4" stroke-dasharray="10 6"/>` : `<rect x="${x.toFixed(0)}" y="${(800 - h).toFixed(0)}" width="${w.toFixed(0)}" height="${h.toFixed(0)}" fill="var(--ink)"/>`; x += w + 6; }
    const mx = 420, top = 90; g += `<rect x="${mx - 14}" y="${top}" width="28" height="${800 - top}" fill="var(--ink)"/>`;
    for (let y = top + 20; y < 800; y += 40) g += `<line x1="${mx - 14}" y1="${y}" x2="${mx + 14}" y2="${y + 40}" stroke="var(--paper)" stroke-width="4"/>`;
    g += `<rect x="40" y="${top}" width="560" height="22" fill="var(--ink)"/><polygon points="${mx},${top - 60} ${mx - 16},${top} ${mx + 16},${top}" fill="var(--ink)"/><line x1="${mx}" y1="${top - 60}" x2="60" y2="${top}" stroke="var(--ink)" stroke-width="3"/><line x1="${mx}" y1="${top - 60}" x2="590" y2="${top}" stroke="var(--ink)" stroke-width="3"/>`;
    g += `<rect x="520" y="${top + 22}" width="70" height="60" fill="var(--ink)"/><line x1="150" y1="${top + 22}" x2="150" y2="380" stroke="var(--ink)" stroke-width="3"/><rect x="85" y="380" width="130" height="100" fill="var(--red)"/>`;
    for (let i = 0; i < 3; i++) g += `<rect x="${97 + i * 40}" y="392" width="28" height="22" fill="var(--paper)"/><rect x="${97 + i * 40}" y="428" width="28" height="22" fill="var(--paper)"/>`;
    return g;
  },
  // the plan as a chart: five years of rising columns
  bars: () => {
    let g = ''; const yrs = [2027, 2028, 2029, 2030, 2031], base = 760;
    for (let i = 0; i <= 6; i++) g += `<line x1="40" y1="${base - i * 100}" x2="640" y2="${base - i * 100}" stroke="var(--ink)" stroke-width="${i ? 1 : 4}" opacity="${i ? 0.25 : 1}"/>`;
    yrs.forEach((y, i) => { const h = 150 + i * 105, x = 70 + i * 112; g += `<rect x="${x}" y="${base - h}" width="84" height="${h}" fill="${i === 4 ? 'var(--red)' : 'var(--ink)'}"/>`; if (i < 4) g += `<rect x="${x}" y="${base - h - 60}" width="84" height="60" fill="none" stroke="var(--red)" stroke-width="4" stroke-dasharray="8 6"/>`; g += `<text x="${x + 42}" y="${base + 40}" text-anchor="middle" style="font:800 26px var(--display);font-stretch:70%;fill:var(--ink)">${y}</text>`; });
    g += `<polyline points="112,560 224,455 336,350 448,245 560,140" fill="none" stroke="var(--red)" stroke-width="10"/><polygon points="560,110 600,150 548,168" fill="var(--red)"/>`;
    return g;
  },
};
// campaign poster: a golden half-sun rising on the horizon, orange-red rays fanning upward, plum bands across its lower half
POSTERS.hof = () => {
  // the Karl-Marx-Hof (1927–30), Red Vienna's best-known council estate: towers over great arches, flagpoles, an inscription band
  let g = '';
  const towers = [26, 178, 330, 482], tw = 92;
  g += `<rect x="0" y="400" width="600" height="400" fill="#FFFFFF"/>`;
  for (let r = 0; r < 8; r++) for (let c = 0; c < 22; c++) { const x = 6 + c * 27; if (towers.some(t => x > t - 14 && x < t + tw + 2)) continue; g += `<rect x="${x}" y="${482 + r * 36}" width="13" height="20" fill="var(--off)"/>`; }
  towers.forEach(x => {
    g += `<rect x="${x}" y="200" width="${tw}" height="600" fill="#FFFFFF"/><rect x="${x}" y="200" width="${tw}" height="14" fill="var(--off)"/>`;
    for (let k = 0; k < 3; k++) g += `<rect x="${x + 15 + k * 24}" y="236" width="14" height="140" fill="var(--vred)"/>`;
    g += `<path d="M${x + 14},800 V${676} A${tw / 2 - 14},${tw / 2 - 14} 0 0 1 ${x + tw - 14},${676} V800 Z" fill="var(--off)"/>`;
    const fx = x + tw / 2; g += `<rect x="${fx - 2}" y="84" width="4" height="116" fill="var(--off)"/><rect x="${fx + 2}" y="88" width="58" height="18" fill="var(--vred)" stroke="var(--off)" stroke-width="3"/><rect x="${fx + 2}" y="106" width="58" height="18" fill="#FFFFFF" stroke="var(--off)" stroke-width="3"/>`;
  });
  g += `<rect x="0" y="408" width="600" height="44" fill="var(--vgold)"/><text x="300" y="438" text-anchor="middle" font-family="Jost,Futura,Arial,sans-serif" font-weight="700" font-size="20" letter-spacing="3.5" fill="var(--off)">ERBAUT VON DER GEMEINDE WIEN</text>`;
  g += `<rect x="-60" y="790" width="720" height="10" fill="var(--off)"/>`;
  return g;
};
POSTERS.rally = () => {
  const cx = 300, cy = 730, n = 13, L = 700; let g = '<defs><clipPath id="sunUp"><path d="M-170,730 A470,470 0 0 1 770,730 Z"/></clipPath><clipPath id="sunDisc"><circle cx="300" cy="730" r="252"/></clipPath></defs><g clip-path="url(#sunUp)">';
  for (let i = 0; i < n; i++) { const w = Math.PI / n, b0 = Math.PI + i * w + w * 0.2, b1 = b0 + w * 0.6; g += `<polygon points="${cx},${cy} ${(cx + Math.cos(b0) * L).toFixed(1)},${(cy + Math.sin(b0) * L).toFixed(1)} ${(cx + Math.cos(b1) * L).toFixed(1)},${(cy + Math.sin(b1) * L).toFixed(1)}" fill="var(--flame)"/>`; }
  g += `<circle cx="${cx}" cy="${cy}" r="272" fill="var(--off)"/><circle cx="${cx}" cy="${cy}" r="252" fill="var(--gold)"/>`;
  g += '<g clip-path="url(#sunDisc)">' + [[640, 10], [672, 15], [700, 21]].map(([y, h]) => `<rect x="0" y="${y}" width="600" height="${h}" fill="var(--plum)"/>`).join('') + '</g></g>';
  g += `<rect x="-60" y="${cy}" width="720" height="12" fill="var(--off)"/>`;
  return g;
};
Object.assign(POSTERS, {
  // E: a planning sheet with an approval stamp
  stamp: () => {
    let g = `<g transform="rotate(-8 400 420)"><rect x="170" y="80" width="470" height="640" fill="var(--panel)" stroke="var(--ink)" stroke-width="4"/>`;
    for (let i = 0; i < 15; i++) { const y = 150 + i * 36; g += `<line x1="200" y1="${y}" x2="610" y2="${y}" stroke="var(--ink)" stroke-width="1.5" opacity=".35"/>`; const w = 40 + ((i * 53) % 150); g += `<rect x="${560 - w}" y="${y - 22}" width="${w}" height="12" fill="${i % 5 === 3 ? 'var(--red)' : 'var(--ink)'}"/><rect x="200" y="${y - 22}" width="${60 + (i * 31) % 90}" height="8" fill="var(--ink)" opacity=".5"/>`; }
    g += `<rect x="170" y="80" width="470" height="44" fill="var(--ink)"/></g>`;
    g += `<g transform="rotate(14 370 560)" opacity=".92"><circle cx="370" cy="560" r="140" fill="none" stroke="var(--red)" stroke-width="12"/><circle cx="370" cy="560" r="112" fill="none" stroke="var(--red)" stroke-width="4"/><text x="370" y="582" text-anchor="middle" style="font:900 74px var(--display);font-stretch:62%;fill:var(--red);letter-spacing:.04em">PLAN</text><text x="370" y="520" text-anchor="middle" style="font:800 22px var(--display);font-stretch:80%;fill:var(--red);letter-spacing:.2em">APPROVED</text><text x="370" y="625" text-anchor="middle" style="font:800 22px var(--display);font-stretch:80%;fill:var(--red);letter-spacing:.2em">2027–2031</text></g>`;
    return g;
  },
  // F: isometric housing blocks, the planned ones in red
  iso: () => {
    let g = ''; const blk = (x, y, w, d, h, c) => { const ux = 0.866, uy = 0.5;
      const A = [x, y], B = [x + w * ux, y + w * uy], C = [x + w * ux - d * ux, y + w * uy + d * uy], D = [x - d * ux, y + d * uy];
      const up = p => [p[0], p[1] - h]; const P = a => a.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ');
      const top = [up(A), up(B), up(C), up(D)], right = [B, C, up(C), up(B)], left = [D, C, up(C), up(D)];
      const f = c === 'red' ? ['var(--red)', 'color-mix(in srgb,var(--red) 75%,#000)', 'color-mix(in srgb,var(--red) 55%,#000)'] : c === 'open' ? ['none', 'none', 'none'] : ['var(--paper)', 'var(--ink)', 'color-mix(in srgb,var(--ink) 70%,var(--paper))'];
      let s = `<polygon points="${P(left)}" fill="${f[1]}" stroke="var(--ink)" stroke-width="2"/><polygon points="${P(right)}" fill="${f[2]}" stroke="var(--ink)" stroke-width="2"/><polygon points="${P(top)}" fill="${f[0]}" stroke="var(--ink)" stroke-width="2" ${c === 'open' ? 'stroke-dasharray="6 5"' : ''}/>`;
      if (c !== 'open') for (let k = 1; k * 26 < h - 10; k++) s += `<line x1="${D[0].toFixed(1)}" y1="${(D[1] - k * 26).toFixed(1)}" x2="${C[0].toFixed(1)}" y2="${(C[1] - k * 26).toFixed(1)}" stroke="${c === 'red' ? 'var(--paper)' : 'var(--paper)'}" stroke-width="2" opacity=".5"/>`;
      return s; };
    const L = [[470, 300, 80, 80, 300, 'ink'], [330, 380, 80, 80, 200, 'red'], [560, 400, 70, 70, 160, 'ink'], [420, 470, 90, 70, 250, 'red'], [250, 500, 70, 70, 120, 'open'], [530, 560, 80, 70, 110, 'red'], [340, 600, 80, 80, 140, 'ink'], [470, 680, 90, 80, 80, 'ink'], [230, 680, 70, 70, 60, 'red']];
    L.sort((a, b) => a[1] - b[1]).forEach(b => g += blk(...b));
    return g;
  },
  // G: a radial city map, districts and ring roads
  radial: () => {
    const cx = 450, cy = 470; let g = '';
    for (let r = 340; r > 0; r -= 56) g += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--ink)" stroke-width="${r % 112 === 4 ? 9 : 3}"/>`;
    for (let a = 0; a < 360; a += 30) { const t = a * Math.PI / 180; g += `<line x1="${cx}" y1="${cy}" x2="${(cx + Math.cos(t) * 360).toFixed(0)}" y2="${(cy + Math.sin(t) * 360).toFixed(0)}" stroke="var(--ink)" stroke-width="${a % 90 ? 3 : 8}"/>`; }
    const seg = (r0, r1, a0, a1) => { const p = (r, a) => `${(cx + Math.cos(a * Math.PI / 180) * r).toFixed(1)},${(cy + Math.sin(a * Math.PI / 180) * r).toFixed(1)}`; return `<path d="M ${p(r0, a0)} L ${p(r1, a0)} A ${r1} ${r1} 0 0 1 ${p(r1, a1)} L ${p(r0, a1)} A ${r0} ${r0} 0 0 0 ${p(r0, a0)} Z" fill="var(--red)"/>`; };
    [[60, 116, 0, 30], [116, 172, 90, 120], [172, 228, 210, 240], [228, 284, 300, 330], [116, 172, 330, 360], [284, 340, 30, 60], [172, 228, 150, 180]].forEach(s => g += seg(...s));
    g += `<circle cx="${cx}" cy="${cy}" r="22" fill="var(--ink)"/>`;
    return `<g clip-path="inset(0 0 0 130px)">${g}</g>`;
  },
  // H: a transit-map composition
  metro: () => {
    let g = ''; const line = (pts, c, w) => `<polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
    const L1 = [[170, 820], [170, 560], [330, 400], [600, 400]], L2 = [[620, 160], [470, 310], [470, 820]], L3 = [[250, 120], [250, 300], [520, 570], [620, 570]], L4 = [[640, 700], [360, 700], [300, 640]];
    g += line(L1, 'var(--red)', 22) + line(L2, 'var(--ink)', 22) + line(L3, 'var(--ink)', 10) + line(L4, 'var(--red)', 10);
    [[170, 650], [250, 480], [330, 400], [470, 400], [560, 400], [470, 310], [470, 520], [470, 700], [250, 200], [387, 437], [570, 570], [360, 700], [560, 700]].forEach(([x, y], i) => g += `<circle cx="${x}" cy="${y}" r="${i === 3 || i === 7 ? 20 : 12}" fill="var(--paper)" stroke="var(--ink)" stroke-width="6"/>`);
    return g;
  },
});
try { window.PB_POSTERS = POSTERS; } catch (e) { }

function posterGfx() {
  let r = 7, g = ''; const R = () => (r = r * 16807 % 2147483647) / 2147483647;
  const cx = 330, cy = 300, L = 320;
  for (let i = 0; i < 32; i++) { const a0 = (i / 32) * Math.PI * 2, a1 = a0 + Math.PI / 80; g += `<polygon points="${cx},${cy} ${(cx + Math.cos(a0) * L).toFixed(1)},${(cy + Math.sin(a0) * L).toFixed(1)} ${(cx + Math.cos(a1) * L).toFixed(1)},${(cy + Math.sin(a1) * L).toFixed(1)}" fill="var(--red)"/>`; }
  g += `<circle cx="${cx}" cy="${cy}" r="172" fill="var(--paper)"/><polygon fill="var(--red)" points="330.0,144.0 367.6,260.2 489.8,260.1 390.9,331.8 428.7,447.9 330.0,376.0 231.3,447.9 269.1,331.8 170.2,260.1 292.4,260.2"/><polygon fill="var(--paper)" points="330.0,272.0 339.1,299.5 368.0,299.6 344.7,316.8 353.5,344.4 330.0,327.5 306.5,344.4 315.3,316.8 292.0,299.6 320.9,299.5"/>`;
  let sk = ''; for (let x = 0; x < 620;) { const w = 18 + R() * 40, h = 70 + R() * (x > 220 && x < 420 ? 200 : 120); sk += `<rect x="${x.toFixed(0)}" y="${(800 - h).toFixed(0)}" width="${w.toFixed(0)}" height="${h.toFixed(0)}"/>`; x += w + 4; }
  g += `<g class="sky">${sk}</g>`;
  g += `<polygon points="-60,780 640,262 640,352 -60,870" fill="#000"/>`;
  g += `<text transform="translate(250 600) rotate(-36.5)" style="font:900 42px var(--display);font-stretch:62%;fill:#fff7e6;letter-spacing:.03em">PLAN 2027–2031</text>`;
  return g;
}


// ---------- economy: enterprises, queues, leakage, building cycle, transit, protest, cause & effect ----------
const CM_NODES = [
  { id: 'laws', x: 70, y: 50, n: 'Laws', v: () => `${LAWS.filter(l => S.pol[l.id] !== l.opts[0].id).length} changed`, d: 'Your laws set rents, ownership, prices and how enterprises are run.' },
  { id: 'taxes', x: 70, y: 150, n: 'Taxes', v: () => bn(S.taxNow ? S.taxNow.total : 0), d: 'Levies set by the City Council, taxes set by federal law. Higher rates raise money but some earners and firms leave.' },
  { id: 'plan', x: 70, y: 250, n: 'Plan investment', v: () => bn(Object.values(S.plan.cap).reduce((a, b) => a + b, 0)) + '/yr', d: 'Capital and training you fund each year.' },
  { id: 'firms', x: 70, y: 350, n: 'Enterprise rules', v: () => (REGIMES[S.pol.firms] || REGIMES.k0).name, d: 'How public enterprises are managed decides how honestly they report, how much they hoard and how good their output is.' },
  { id: 'audit', x: 70, y: 450, n: 'Audits & statistics', v: () => bn(S.plan.audit || 0) + '/yr', d: 'Inspectors and statisticians. They close the gap between reports and reality and reduce graft.' },
  { id: 'transit', x: 70, y: 550, n: 'Transit capacity', v: () => bn(S.plan.cap.transit || 0) + '/yr', d: 'Signals, buses and bus lanes. More capacity means less crowding and shorter commutes.' },
  { id: 'info', x: 290, y: 400, n: 'Planning information', v: () => pct(S.info * 100, 0), d: 'How well the bureau knows what is really happening. Bad data makes every plan miss.' },
  { id: 'graft', x: 290, y: 490, n: 'Waste & graft', v: () => pct(S.d.leak), d: 'Share of new spending lost to inflated invoices, no-show contracts and waste. Rises when programmes grow fast.' },
  { id: 'eff', x: 470, y: 330, n: 'Plan efficiency', v: () => pct((0.72 + 0.28 * S.info) * 100, 0), d: 'How much real output each planned dollar buys.' },
  { id: 'crews', x: 290, y: 250, n: 'Workers & training', v: () => k1(S.lab.sectors.constr) + ' builders', d: 'Every project needs trained workers. Training takes years.' },
  { id: 'climate', x: 290, y: 150, n: 'Business climate', v: () => S.ec.climate.toFixed(0), d: 'How willing firms and high earners are to stay and invest.' },
  { id: 'stores', x: 290, y: 50, n: 'Prices & city grocery halls', v: () => n0(S.f.stores) + ' halls', d: 'Controlled prices make goods cheaper but can create shortages.' },
  { id: 'homes', x: 650, y: 290, n: 'Homes built', v: () => k1(S.h.done * 4) + '/yr', d: 'New homes finished, public and private.' },
  { id: 'jobs', x: 470, y: 150, n: 'Jobs', v: () => pct(S.lab.unemployed / S.lab.lf * 100) + ' unemployed', d: 'Employment depends on the business climate, public jobs and training.' },
  { id: 'queues', x: 470, y: 50, n: 'Queues', v: () => S.d.queueMin.toFixed(0) + ' min', d: 'When prices are below what it costs to supply, people queue and goods vanish to the black market.' },
  { id: 'informal', x: 650, y: 50, n: 'Informal economy', v: () => pct(S.d.informal), d: 'Cash work and black markets. They pay no tax.' },
  { id: 'revenue', x: 650, y: 170, n: 'Tax revenue', v: () => bn(S.b.rev), d: 'Taxes, aid and fees.' },
  { id: 'shortage', x: 830, y: 290, n: 'Housing shortage', v: () => k1(S.h.shortage), d: 'Homes the city lacks.' },
  { id: 'rent', x: 830, y: 380, n: 'Rents', v: () => S.h.rentIdx.toFixed(0), d: 'Market rents rise with the shortage and with demand pushed out of rationed housing.' },
  { id: 'waitlist', x: 830, y: 470, n: 'Waiting lists', v: () => k1(S.d.waitlist), d: 'Families waiting for public housing. Turnover is only about 2% a year.' },
  { id: 'budget', x: 830, y: 170, n: 'Budget balance', v: () => bn(S.b.deficit), d: 'Deficits for four quarters hand the budget to the State.' },
  { id: 'rating', x: 830, y: 50, n: 'Credit standing', v: () => ratingName(S.fin.notch).replace(' (rating scale)', ''), d: 'Lenders charge more when deficits and reserve use pile up.' },
  { id: 'commute', x: 470, y: 550, n: 'Commutes', v: () => S.d.commuteAvg.toFixed(1) + ' min', d: 'Crowded trains and homes far from jobs make commutes longer.' },
  { id: 'protest', x: 650, y: 550, n: 'Protest pressure', v: () => S.d.protest.toFixed(0), d: 'Queues, rents, commutes, job losses and cuts bring people onto the streets.' },
  { id: 'support', x: 830, y: 550, n: 'Public support', v: () => pct(S.support, 0), d: 'Decides City Council votes and the 2030 election.' },
  { id: 'council', x: 650, y: 440, n: 'City Council votes', v: () => '51 of 100 needed', d: 'Laws need 51 votes. Councillors follow public opinion.' },
];
const CM_EDGES = [
  ['taxes', 'revenue', 1], ['taxes', 'climate', -1], ['climate', 'jobs', 1], ['climate', 'revenue', 1], ['plan', 'crews', 1], ['plan', 'homes', 1], ['plan', 'budget', -1],
  ['crews', 'homes', 1], ['firms', 'info', 0], ['firms', 'eff', 0], ['audit', 'info', 1], ['audit', 'graft', -1], ['info', 'eff', 1], ['graft', 'eff', -1], ['eff', 'homes', 1],
  ['homes', 'shortage', -1], ['shortage', 'rent', 1], ['shortage', 'waitlist', 1], ['rent', 'support', -1], ['waitlist', 'protest', 1], ['laws', 'stores', 1], ['laws', 'rent', -1],
  ['stores', 'queues', 1], ['queues', 'informal', 1], ['informal', 'revenue', -1], ['queues', 'protest', 1], ['revenue', 'budget', 1], ['budget', 'rating', 1], ['rating', 'budget', 1],
  ['jobs', 'revenue', 1], ['jobs', 'protest', -1], ['transit', 'commute', -1], ['commute', 'protest', 1], ['protest', 'support', -1], ['support', 'council', 1], ['council', 'laws', 1], ['firms', 'budget', 0],
];
let cmSel = 'eff';
function causalMap() {
  const N = Object.fromEntries(CM_NODES.map(n => [n.id, n])), W = 140, H = 40;
  const link = CM_EDGES.filter(e => e[0] === cmSel || e[1] === cmSel);
  let g = `<defs>${['ink', 'red', 'good', 'line'].map(c => `<marker id="ar-${c}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0L10,5L0,10z" fill="var(--${c === 'line' ? 'line' : c})"/></marker>`).join('')}</defs>`;
  CM_EDGES.forEach(([a, b, sgn]) => {
    const A = N[a], B = N[b], on = a === cmSel || b === cmSel;
    const x1 = A.x + (B.x > A.x + 10 ? W / 2 : B.x < A.x - 10 ? -W / 2 : 0), y1 = A.y + (Math.abs(B.x - A.x) <= 10 ? (B.y > A.y ? H / 2 : -H / 2) : 0);
    const x2 = B.x + (A.x > B.x + 10 ? W / 2 : A.x < B.x - 10 ? -W / 2 : 0), y2 = B.y + (Math.abs(B.x - A.x) <= 10 ? (A.y > B.y ? H / 2 : -H / 2) : 0);
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 + (a === 'rating' ? 24 : 0);
    const c = on ? (sgn > 0 ? 'good' : sgn < 0 ? 'red' : 'ink') : 'line';
    g += `<path d="M${x1},${y1} Q${mx},${my} ${x2},${y2}" fill="none" stroke="var(--${c})" stroke-width="${on ? 2.5 : 1.2}" ${sgn === 0 && on ? 'stroke-dasharray="5 4"' : ''} marker-end="url(#ar-${c})" opacity="${on ? 1 : 0.55}"/>`;
  });
  CM_NODES.forEach(n => { const on = n.id === cmSel, near = link.some(e => e[0] === n.id || e[1] === n.id); g += `<g class="cmn" data-n="${n.id}" tabindex="0" role="button" aria-label="${esc(n.n)}"><rect x="${n.x - W / 2}" y="${n.y - H / 2}" width="${W}" height="${H}" fill="${on ? 'var(--red)' : near ? 'var(--panel)' : 'var(--panel2)'}" stroke="${on || near ? 'var(--ink)' : 'var(--line)'}" stroke-width="${on ? 2 : 1.2}"/><text x="${n.x}" y="${n.y - 3}" text-anchor="middle" style="font:700 12.5px var(--text);fill:${on ? '#fff' : 'var(--ink)'}">${esc(n.n)}</text><text x="${n.x}" y="${n.y + 12}" text-anchor="middle" style="font:500 11px var(--text);fill:${on ? '#fff' : 'var(--ink2)'}">${esc(n.v())}</text></g>`; });
  const sel = N[cmSel];
  const ins = link.filter(e => e[1] === cmSel).map(e => `${N[e[0]].n} ${e[2] > 0 ? 'raises' : e[2] < 0 ? 'lowers' : 'changes'} it`);
  const outs = link.filter(e => e[0] === cmSel).map(e => `it ${e[2] > 0 ? 'raises' : e[2] < 0 ? 'lowers' : 'changes'} ${N[e[1]].n.toLowerCase()}`);
  return { svg: g, txt: `<b>${esc(sel.n)}: ${esc(sel.v())}.</b> ${esc(sel.d)} ${ins.length ? esc(ins.join('; ')) + '.' : ''} ${outs.length ? esc(outs[0][0].toUpperCase() + outs.join('; ').slice(1)) + '.' : ''}` };
}
function economyView() {
  const D = S.d, g = REGIMES[S.pol.firms] || REGIMES.k0, h = S.hist, last = h[h.length - 1];
  const row = (name, val, note) => `<tr><td>${esc(name)}${note ? `<br><span class="note">${esc(note)}</span>` : ''}</td><td class="r"><b class="num">${esc(val)}</b></td></tr>`;
  const cm = causalMap();
  $('#v-economy').innerHTML = `<h1>The economy under the plan</h1>
    <p class="lead">A plan is carried out by enterprises, offices and people who all respond to it. This page shows the side effects that decided the fate of real planned economies: hidden reserves, hoarding, queues, waiting lists, black markets, graft and half-finished projects. Protest is on the Politics page.</p>
    <section class="econ">
      <div><h2>Public enterprises</h2><p class="note">Run as: <b>${esc(g.name)}</b> (change it under Laws). Public enterprises produce ${pct(D.peWeight * 100, 0)} of the city's output; the more they produce, the more their rules matter.</p>
        <table><tbody>${row('Spare capacity hidden from the bureau', pct(D.conceal * 100), 'Managers keep reserves so next year\'s target stays reachable')}${row('Extra inputs requested and hoarded', pct(D.hoardNow * 100), 'Insurance against supply delays; it raises everyone\'s costs')}${row('Gap between reports and reality', pct(D.dataGap), 'Feeds directly into planning information')}${row('Phantom completions', k1(D.phantom), 'Homes reported as finished that are not ready')}${row('Quality of public output', D.quality.toFixed(0), '100 = today')}${row('Losses covered by the city', bn(D.subsidy) + '/yr', g.soft >= 0.9 ? 'Soft budget: losses are always refinanced' : 'Partly hard budget: loss-makers shed staff')}${row('Jobs lost in closures', k1(D.closures))}</tbody></table></div>
      <div><h2>Queues and waiting lists</h2>
        <table><tbody>${row('Households waiting for a council flat', k1(D.waitlist), 'about 18,000 at the start (model estimate)')}${row('Years to clear the list at today\'s pace', D.waitYears.toFixed(0))}${row('Applications per subsidised flat on offer', n0(D.lottery), 'about 30 at the start (model estimate)')}${row('Queue at city grocery halls', D.queueMin.toFixed(0) + ' min', S.pol.food === 'f3' || S.pol.food === 'f4' ? 'Prices are controlled' : 'Prices are not controlled')}${row('Extra private rent growth from demand pushed out of rationed housing', '+' + (D.spill * 0.32).toFixed(2) + ' pts/yr')}</tbody></table></div>
      <div><h2>Leaks</h2>
        <table><tbody>${row('Informal economy (share of activity)', pct(D.informal), 'Untaxed cash work and black markets; costs shared taxes and levies')}${row('New spending lost to waste and graft', pct(D.leak), 'Grows with fast programme growth; audits cut it')}${row('City contracts and payments late', pct(D.late, 0), 'about 50% at the start (model assumption); late payments hurt providers')}${row('Audits budget', bn(S.plan.audit || 0) + '/yr', 'Set under Plan → Rules of allocation')}</tbody></table></div>
      <div><h2>The building cycle</h2>
        <table><tbody>${row('Public homes paid for but stalled', k1(D.stalled), 'When starts exceed the construction workforce')}${row('Money tied up in unfinished projects', bn(D.stalledB))}${row('Construction cost index', S.h.costIdx.toFixed(3), '1.000 = 2027')}${row('Extra projects enterprises start', pct(g.hunger * 100, 0), 'Investment hunger: success is measured by growth')}</tbody></table></div>
      <div><h2>Commuters into the city</h2><div class="fig sm" id="ecM"></div><p class="note">About 300,000 people from Lower Austria and Burgenland commute into Vienna. ${n0(S.reg.moved)} jobs have left so far.</p></div>
    </section>
    <section class="cmwrap"><h2>Cause and effect</h2><p class="note">How the parts of the model push on each other. Select a box to see its links: green raises, red lowers, dashed depends on your choices. Values are live.</p>
      <div class="scroll"><svg class="cmap" viewBox="0 0 900 600" role="img" aria-label="Cause and effect map">${cm.svg}</svg></div><p id="cmTxt" class="cmtxt">${cm.txt}</p></section>`;
  const pair = (k, c) => [{ name: '', color: c, pts: series(k) }, { name: '', color: c, pts: pseries(k), dash: true, dot: false }];
  lineChart($('#ecM'), pair('commuters', 'var(--s3)'), { yf: v => k1(v) });
  $$('#v-economy .cmn').forEach(n => { const go = () => { cmSel = n.dataset.n; const c = causalMap(); $('#v-economy .cmap').innerHTML = c.svg; $('#cmTxt').innerHTML = c.txt; economyBind(); }; n.onclick = go; n.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }; });
}
function economyBind() { $$('#v-economy .cmn').forEach(n => { const go = () => { cmSel = n.dataset.n; const c = causalMap(); $('#v-economy .cmap').innerHTML = c.svg; $('#cmTxt').innerHTML = c.txt; economyBind(); }; n.onclick = go; n.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }; }); }


// ---------- "?" help for every decision ----------
const PROG_HELP = {
  prevhb: 'FAWOS, the city\'s eviction-prevention service run by Volkshilfe, contacts tenants as soon as a court notifies it of an eviction case, and helps them with debt advice and emergency grants that pay off rent arrears. Keeping a household in its flat costs far less than a place in homeless services.',
  supp: 'Housing First gives people a normal flat with their own lease straight away, with a social worker who visits, and no condition that they first stop drinking or using drugs. Vienna has run it since 2012 with neunerhaus and others; most tenants keep their flats.',
  beds: 'Low-threshold places have few rules: no curfew, pets allowed, no need to go through the main intake. "Chancenhäuser" are short-stay houses where social workers sort out each person\'s case. More places mean fewer people sleeping outside, especially in winter.',
  efood: 'Social markets sell food at low prices to people on low incomes; food banks and soup kitchens give it away. Most are run by charities, churches and the Red Cross with city grants. More money means more food on their shelves, which helps quickly when the minimum income is cut.',
  ferry: 'WienMobil is Wiener Linien\'s bike and sharing service, linked to the annual pass. Bike stations in the outer districts make the walk to the U-Bahn shorter, but each extra ride costs the city money.',
  evc: 'Wien Energie and private operators install public chargers at the kerb. Without them most car owners in flats cannot switch to an electric car.',
};
const GLOSS = {
  hvi: ['Heat vulnerability', 'A rank from 1 to 5 for how likely residents are to die in a heat wave: poverty, older residents, little green space and top-floor flats all raise the risk. 5 is the most vulnerable fifth of the city.', 'Here the rank is estimated from poverty, age and education.'],
  floodplain: ['Flood exposure', 'People living where heavy rain, the Wien river or, rarely, the Danube can flood streets and cellars. The Danube defences protect most of the city; cloudbursts are the growing risk.'],
  zonej: ['The grid and leaving gas', 'Vienna\'s power and district heat come largely from Wien Energie\'s gas-fired combined heat and power plants, plus waste incineration, hydro and imports. Replacing about 600,000 gas heaters with heat pumps and district heating raises electricity demand on cold winter evenings.', 'One megawatt supplies roughly 500 homes on a cold evening.'],
  unions: ['Union contracts', 'Most city workers are in unions (younion, the doctors\' chamber). The city usually follows the federal civil-service pay deal agreed each autumn. Strikes are legal but rare. One point of raise for all city staff costs about €45M a year in the first year.'],
  bonds: ['Borrowing and credit standing', 'The city borrows to build schools, housing, hospitals and pipes, mostly through the federal financing agency and banks. It is treated almost like Austria itself (AA+). More debt and deficits mean higher interest on every new loan, which costs money for decades.'],
  gorating: ['Credit standing', 'How safe lenders think it is to lend to Vienna. It moves with the budget balance, reserves and debt.'],
  reserves: ['Reserves', 'Money set aside or left over from earlier years. It can cover a one-time gap, but not a deficit that comes back every year.'],
  snap: ['Minimum income (Sozialhilfe)', 'Money for people with too little to live on, paid by the city under a federal framework law. The new federal law "Sozialhilfe NEU" from 2027 lowers rates for some groups; Vienna must decide how to write it into its own law.'],
  cfc: ['Social markets and food banks', 'Shops and charities that sell food cheaply or give it away to people on low incomes, many funded in part by the city.'],
  hunts: ['The wholesale market', 'The Großmarkt Wien in Inzersdorf, owned by the city, where wholesalers sell fresh produce to shops and restaurants. Much of the city\'s fruit and vegetables pass through it.'],
  shelter: ['Homeless services', 'The Fonds Soziales Wien (FSW) runs night shelters, transitional housing and supported flats for about 7,000 people a day. Not everyone qualifies: many homeless EU citizens get only winter places.'],
  street: ['Rough sleeping', 'People sleeping outside, in parks or in stations. Far fewer than in homeless services, but the hardest to help: many avoid shelters because of rules, crowding or because they do not qualify.'],
  vouchers: ['Housing allowance', 'Wohnbeihilfe pays part of the rent for low-income tenants. Together with the federal Wohnschirm fund it keeps people in their flats.'],
  mta: ['Wiener Linien', 'The city\'s own transport company, part of Wiener Stadtwerke. It runs the U-Bahn, trams and buses; the city sets the fares. ÖBB runs the S-Bahn on federal tracks.'],
  newlines: ['Why new lines take so long', 'A new U-Bahn line needs years of planning, an environmental assessment and then tunnelling; the U2/U5 has been in the works since 2014 and its first part opens in 2030. Trams and bus lanes are far faster to build and cost much less.'],
  ll97: ['Climate rules for buildings', 'Vienna\'s building code bans gas heating in new buildings since 2019, and "Raus aus Gas" plans to replace every gas heater by 2040. Stricter rules would set deadlines for existing buildings.'],
  heatpump: ['Heat pumps', 'Electric machines that move heat instead of burning fuel: they heat in winter and cool in summer. Replacing gas heaters with them, or with district heating, is the main way to cut building emissions.'],
  material: ['Material balances', 'The core tool of a planned economy: for each resource, compare what the plan needs with what is available. A red row means the plan asks for more than exists, so something will be late or missing.'],
  io: ['Input–output coefficients', 'How much of each input one unit of output needs: for example, how many construction workers and how much steel go into a thousand homes. Planners use these tables (Leontief, 1930s) to check that a plan adds up.'],
  fcb: ['Budget freeze', 'In the game, four deficit quarters in a row freeze new spending until the operating budget balances. In reality the Stability Pact and the federal government would press the city to cut.'],
  rgb: ['Council-housing rents', 'Wiener Wohnen sets the rents of its 220,000 flats within federal law. Each spring the city decides whether to raise them as far as the federal rent brake allows or to freeze them.'],
  council: ['The City Council (Gemeinderat)', '100 members, elected every five years. Because Vienna is also a state, the same people sit as the state parliament (Landtag). Laws and the budget need 51 votes.'],
  albany: ['The federal level', 'Austria\'s government and the Nationalrat in central Vienna. They control tenancy law, most taxes, the police and residence rules. The city has to ask for many changes.'],
  agency: ['Department load', 'How busy city departments are compared with what their staff can handle. Above 100%, permits and projects slip and cost more.'],
  protest: ['Protest pressure', 'A 0–100 index of how much anger is building over queues, rents, commutes, job losses and cuts. High pressure costs public support and makes city councillors nervous.'],
  commuters: ['Commuters', 'About 300,000 people commute into Vienna every day, mostly from Lower Austria and Burgenland. Their income tax goes to Austria, not Vienna, but they fill trains and roads.'],
  informal: ['The informal economy', 'Cash work and trade that is never reported: undeclared jobs, black markets when prices are controlled. It pays no tax.'],
  queues: ['Queues and waiting lists', 'When something is cheap or free but scarce, people wait instead of paying more: for council flats, kindergarten places or goods in city grocery halls. Planned economies were known for them.'],
  ec: ['Public enterprises', 'Firms owned by the city, like Wien Energie, Wiener Linien or city grocery halls. Their managers answer to the plan instead of to shareholders, which brings its own problems: hiding spare capacity, hoarding inputs and reporting more than they made.'],
  calendar: ['The city\'s calendar', 'The budget year is the calendar year. The draft budget comes in November and the City Council votes on it in December. The federal government sets its budget and work programme in autumn.'],
  washington: ['Federal money', 'Most of Vienna\'s money comes from its share of federal taxes, set in the fiscal equalisation law. Federal grants pay for parts of hospitals, schools, care and half of U-Bahn construction.'],
  opinion: ['Who supports you', 'Support differs by area and between tenants and owners. Each group reacts to what touches it. The 2030 election and the City Council follow these groups.'],
  news: ['The news', 'Stories about your programmes: rough launches, viral incidents and the occasional success. Bad stories travel further than good ones.'],
  hiring: ['City hiring', 'The city employs about 63,500 people including its hospitals. New programmes need staff, and hiring and training take time.'],
  ice: ['Migration rules', 'Asylum, residence and work permits are federal. About 36% of Viennese are foreign citizens and many work in construction, hotels, care and cleaning, so stricter rules shrink those sectors.'],
  office: ['Flats rented to tourists', 'Whole flats rented short-term on platforms. Since 2024 Vienna allows this only 90 days a year without a permit, and not in residential zones.'],
  copa: ['Subsidised-housing zoning', 'Since 2019, when land is rezoned for housing, two-thirds of the new floor space must be subsidised housing with capped rents and land prices.'],
  displace: ['Displacement', 'Tenants pushed out by rising rents, often after a neighbourhood gets new transit, parks or investment.'],
  firms: ['Firms opening and closing', 'About 110,000 businesses operate in Vienna. Levies, commercial rents and safety affect how many open, close or move to Lower Austria.'],
  megaproj: ['Big projects', 'Large public works almost always run late and over budget. The U2/U5 first stage opens in 2030 instead of 2026.'],
  winners: ['Winners and losers', 'Sample households from each district: how much money they have left after rent and levies, compared with the start.'],
  migration: ['Migration', 'People move in and out of the city every year. Vienna grows mainly through moves from abroad. Policies change it at the margin: high taxes push some high earners out, good services and cheaper rent pull people in.'],
  childcare: ['Kindergarten', 'Places for children under six. Kindergarten is free except for meals; almost every child aged 3–5 goes, far fewer under-2s.'],
  schools: ['Schools and colleges', 'The city builds and runs the buildings of compulsory schools; teachers are paid by the federal state. Pupil numbers are rising with migration and family reunification.'],
  eldercare: ['Elder care', 'Home care and nursing homes for older Viennese, paid through the FSW and the federal care allowance. Carers are scarce; many come from neighbouring countries.'],
  training: ['Training pipeline', 'Places in programmes that train construction workers, nurses, educators and other trades. Graduates only arrive after a year or more.'],
  sectors: ['Jobs by sector', 'How many people work in each part of the economy, from finance to health care to construction.'],
  rikers: ['Prisons', 'Prisons and police are federal in Austria. Vienna\'s main prison is Josefstadt; city policy on drugs and prevention changes how many people end up there.'],
  research: ['The research', 'What studies of cities found about police, prevention, jobs and drugs. Each lever in the model uses these estimates.'],
  emissions: ['Greenhouse gas emissions', 'Measured in millions of tonnes of CO₂-equivalent a year (Mt). Here: buildings, traffic and waste inside Vienna; gas heating and cars are the biggest sources.'],
  budget15: ['The 1.5 °C budget', 'The amount of CO₂ the world can still emit for a 50% chance of keeping warming to 1.5 °C, split equally per person. This shows Vienna\'s share.'],
  sea: ['Rivers and heavy rain', 'Vienna has no sea, but heavy rain is getting stronger. Storm Boris flooded parts of the Wien river valley in September 2024.'],
  subway: ['U-Bahn crowding', 'Each line\'s rush-hour load compared with what the trains are designed to carry. Above 100%, trains are packed and people wait for the next one.'],
  roads: ['Cars and parking', 'The whole city has been a short-term parking zone since 2022; residents buy a permit. There is no road toll; a car-free 1st district has been planned for years.'],
  water: ['Water and sewers', 'Wiener Wasser brings mountain spring water from Styria and Lower Austria through two long pipelines; Wien Kanal runs the sewers. Fees, not taxes, pay for them.'],
  waste: ['Waste', 'The city\'s waste department (MA 48) collects household waste. Most is burned in city plants that make district heat and power; separate collection and reuse cut it.'],
  hospitals: ['Hospitals', 'The Wiener Gesundheitsverbund (WIGEV) runs the city hospitals, including the AKH. Beds per person differ between areas.'],
  newdebt: ['Plan loans', 'Money the city borrows for your investment plan. It is paid back with interest over 20–30 years, so it adds interest to every future budget. The Stability Pact limits new borrowing.'],
  topearn: ['High earners index', 'How many high earners and wealthy households still live in Vienna, compared with the start (100). It matters most if wealth or inheritance taxes are introduced.'],
  balance: ['Operating balance', 'Money coming in minus money going out each year for running the city, not counting borrowing for buildings.'],
  montecarlo: ['How sure is this plan?', 'The same plan is run 40 times with different random events (recessions, storms, strikes) to see how often each goal is met.'],
  sensitivity: ['Which assumptions matter?', 'Some numbers in the model are estimates. This shows which ones change the result most if they are wrong.'],
  crc: ['Citywide consultation', 'A vote of all Viennese on a question the city asks (Volksbefragung). It is not binding, but the City Council follows a clear yes.'],
  primaries: ['The SPÖ list', 'Seats in the City Council go to parties, which fill them from their lists. Who gets a safe place on the SPÖ list decides who sits in the City Council for your party.'],
  deals: ['Deals with councillors', 'Councillors and partner parties trade votes for things their districts or voters need: a park, a school, a tram line. It is how most close votes are won.'],
  trust: ['Trust in public safety', 'An index of how safe people feel and how much they trust the police, from surveys. 50 is today.'],
  buildcycle: ['The building cycle', 'Homes take years from plan to keys. If the plan pays for more homes than builders can build, money sits in half-finished projects and costs rise.'],
  allocation: ['Rules of allocation', 'Who gets what the plan produces: for example how many new public flats go to people in homeless services. In a planned economy these rules replace prices.'],
  capinv: ['Capital investment', 'Money for things that last: buildings, power plants, pipes, trams. Much of it is borrowed and paid back over decades.'],
  landlords: ['How landlords respond', 'When allowed rents rise less than costs, some owners cut repairs, keep flats empty or sell them. The model tracks how many buildings lose money.'],
  whopays: ['Who pays', 'Each levy as a share of income for households from the poorest to the richest. A levy that takes a bigger share from the poor is called regressive.'],
  avoid: ['How taxpayers respond', 'People and firms change behaviour when taxes change: some wealthy households move assets or leave, firms move to Lower Austria. The revenue lost this way grows over several years.'],
  deliver: ['Can the city deliver?', 'Money is not the only limit: permits need reviewers, projects need builders and installers, and departments need staff.'],
  causal: ['Cause and effect', 'A map of how the parts of the model push on each other. Green arrows raise, red arrows lower.'],
  sites: ['Where to build', 'New public homes need land. City land is quick; new quarters need a zoning plan voted by the City Council.'],
  propertytax: ['Vienna\'s own levies', 'Fees, the overnight tax, the U-Bahn levy on employers and the housing contribution. Together they are a small part of revenue; most comes from shared federal taxes.'],
  briefing: ['Briefing', 'A summary of where the plan stands this quarter.'],
  eoffice: ['Tourist flats', 'Flats rented to tourists instead of residents. Fewer of them means more homes for people who live here.'],
  power: ['The power grid hour by hour', 'How much electricity the city uses through a hot summer day and a cold winter evening, against the power plants, cables and batteries that can supply it.'],
};
const LAW_INFO = {
  vouchers: 'Wohnbeihilfe pays part of the rent for low-income tenants in private and co-op flats. It keeps people in their homes and helps people leave homeless services. The question is how widely to offer it, and who pays.',
  streets: 'The city decides how its streets are used. Tram priority, bus lanes and cycle routes are the fastest way to speed up trips; trees and cool streets help in heat waves. Drivers and some shops object to losing lanes and parking.',
  mta: 'How much service Wiener Linien runs and how much the city pays for it. The city owns the company, so this is its own choice.',
  immig: 'How the city supports newcomers: German courses, help finding work, housing for refugees. Asylum and residence rules themselves are federal.',
  landuse: 'How hard the city pushes rezonings for housing. Zoning plans are drafted by the planning department and voted by the City Council after the district councils comment.',
  office: 'Whether flats may be rented to tourists. Since 2024 whole flats may be let short-term only 90 days a year without a permit, and not at all in residential zones.',
  antidisp: 'What happens when land is rezoned for housing. Since 2019 two-thirds of the new floor space must be subsidised housing with capped rents and land prices.',
  shops: 'Support for the shops on shopping streets outside the centre, where many ground floors stand empty.',
  hiring: 'How fast city departments fill jobs. Every programme needs people before it can deliver anything.',
  housing: 'How council-housing rents are set. Wiener Wohnen owns about 220,000 flats; with co-op housing, about 4 in 10 Viennese live in subsidised homes. Private rents in old buildings are capped by federal law.',
  land: 'How land is taxed and who holds it. Land prices drive the cost of every home and building the plan wants; the city\'s land fund (wohnfonds_wien) buys land for subsidised housing.',
  energy: 'How the city\'s own energy company is run. Wien Energie and Wiener Netze belong to the city through Wiener Stadtwerke; they supply power, gas and district heat.',
  food: 'How food reaches households. Most food comes through private chains; the city runs 17 permanent markets and the Großmarkt Wien.',
  transit: 'What riders pay. Wiener Linien belongs to the city, which sets the fares; the annual pass rose from €365 to €467 in 2026.',
  health: 'How medical care is provided. The Wiener Gesundheitsverbund runs the city hospitals; doctors\' practices are paid by the national health insurance.',
  elder: 'Care for the 350,000 Viennese aged 65 and over, through the FSW and the federal care allowance. Carers are already scarce.',
  safety: 'How the city responds to crime and crises. The police are federal; the city funds social work, youth work and crisis teams and can ask for more officers.',
  drugs: 'How drug use is treated: as a crime, or as a health problem. Vienna already offers treatment and needle exchanges; supervised consumption rooms would need federal law.',
  evict: 'What happens when tenants fall behind. About 2,500 households a year are evicted (estimate); evictions feed homeless services.',
  work: 'Who owns businesses. Ranges from supporting co-ops to taking over large firms.',
  labor: 'Jobs and pay. A job guarantee hires anyone who wants work; a pay-ratio cap limits top salaries in city firms.',
  care: 'Kindergarten for children under six. It is free except for meals; the question is whether every family gets a place from the first birthday.',
  cuny: 'Training and adult education: the AMS, the waff, the universities of applied sciences and the colleges that train the workers the plan needs.',
  method: 'How the bureau makes the plan: by budget, by physical balances, with real-time data, with assemblies or with markets.',
  carbon: 'How hard the city pushes buildings off fossil fuels. Gas heating is the biggest source of Vienna\'s emissions in this model. Trams and cycle lanes are under "Cycling, trams and street space".',
  firms: 'The rules managers of public enterprises work under. They decide how honestly enterprises report, how much they hoard, how good their output is and who pays for their losses.',
};
function fxText(fx) {
  const t = [];
  if (fx.op) t.push(`Costs about ${bn(fx.op)} a year to run.`);
  if (fx.capex) t.push(`One-time cost of about ${bn(fx.capex)}.`);
  if (fx.rentG) t.push(`Rents grow about ${Math.abs(fx.rentG)} points a year ${fx.rentG < 0 ? 'slower' : 'faster'}.`);
  if (fx.privBuild && fx.privBuild !== 1) t.push(`Private builders start ${fx.privBuild < 1 ? Math.round((1 - fx.privBuild) * 100) + '% fewer' : Math.round((fx.privBuild - 1) * 100) + '% more'} homes.`);
  if (fx.maint) t.push('Landlords spend less on repairs, so older buildings decline faster.');
  if (fx.climate) t.push(`Business climate ${fx.climate < 0 ? 'falls' : 'rises'} by ${Math.abs(fx.climate)} points a year: ${fx.climate < 0 ? 'some firms and high earners leave, taking taxes with them' : 'firms invest and stay'}.`);
  if (fx.flight) t.push('Top earners move out faster.');
  if (fx.support) t.push(`Public support ${fx.support > 0 ? 'rises' : 'falls'} by about ${Math.abs(fx.support)} point${Math.abs(fx.support) === 1 ? '' : 's'}.`);
  if (fx.legal) t.push(`Legal risk: courts may strike it down (${fx.legal >= 3 ? 'high' : 'some'} risk).`);
  if (fx.albany) t.push('Needs federal law: a vote in the Nationalrat.');
  if (fx.storesCap === 5) t.push('Builds the five pilot city grocery stores.');
  if (fx.storesCap === 9999) t.push('Lets you build as many city grocery stores as you fund in the Plan.');
  if (fx.privFood) t.push('Private grocers stock less at controlled prices: shortages and queues follow.');
  if (fx.black) t.push('A black market grows.');
  if (fx.ration) t.push('Staples are rationed by card: fair shares, but long queues and a second market.');
  if (fx.rides) t.push(`Transit ridership rises about ${Math.round(fx.rides * 100)}%.`);
  if (fx.life) t.push('Life expectancy rises slowly over the years.');
  if (fx.healthNeed) t.push(`Needs about ${n0(fx.healthNeed)} more health workers; train them in the Plan.`);
  if (fx.aideGrow) t.push('More people become home-care aides each year.');
  if (fx.crime) t.push(`Violent crime falls about ${Math.abs(fx.crime * 100)}% a year faster.`);
  if (fx.morale) t.push(`Worker morale ${fx.morale > 0 ? 'rises' : 'falls'}, which changes productivity.`);
  if (fx.nationalize) t.push('The city takes over large firms; many owners and investors leave.');
  if (fx.jg) t.push('The city hires unemployed people at about €55,000 a year with benefits.');
  if (fx.universal) t.push('Every family can claim a free seat; demand rises, so you must build centers and train educators.');
  if (fx.cunyCap) t.push(`Adds about ${n0(fx.cunyCap)} training seats a year.`);
  if (fx.info) t.push(`Planning information settles at about ${Math.round(fx.info * 100)}%.`);
  if (fx.noise) t.push('Results stray further from targets.');
  if (fx.infoRamp) t.push(`Takes about ${fx.infoRamp} quarters to reach full effect.`);
  if (fx.costMult && fx.costMult !== 1) t.push(`Building costs ${fx.costMult < 1 ? 'fall' : 'rise'} about ${Math.round(Math.abs(1 - fx.costMult) * 100)}%.`);
  if (fx.energyCost && fx.energyCost !== 1) t.push(`Electricity costs about ${Math.round((1 - fx.energyCost) * 100)}% less.`);
  if (fx.police) t.push(`Asks the federal government for ${fx.police > 0 ? 'more' : 'fewer'} police officers in Vienna.`);
  if (fx.prevent) t.push(`Works like about ${bn(fx.prevent / 5)} a year of extra prevention spending.`);
  if (fx.lowlevel) t.push(`Low-level arrests and summonses ${fx.lowlevel > 0 ? 'rise' : 'fall'} about ${Math.round(Math.abs(fx.lowlevel) * 100)}%.`);
  if (fx.od) t.push(`Overdose deaths fall about ${Math.round(-fx.od * 100)}%.`);
  if (fx.jail) t.push(`Prison population falls about ${Math.round(-fx.jail * 100)}%.`);
  if (fx.evict) t.push(`Evictions fall about ${Math.round(-fx.evict * 100)}%.`);
  if (fx.elec) t.push(`Speeds up the switch of building heat to electric heat pumps by about ${(fx.elec * 100).toFixed(1)} points a year.`);
  if (fx.car) t.push(`Car traffic falls about ${Math.round(-fx.car * 100)}%.`);
  if (fx.lag) t.push(`Projects take ${fx.lag} quarter${fx.lag === 1 ? '' : 's'} longer.`);
  return t;
}
function regimeText(k) {
  const g = REGIMES[k]; if (!g) return [];
  return [`Managers hide about ${Math.round(g.conceal * 100)}% of capacity and request ${Math.round(g.hoard * 100)}% more inputs than needed.`, g.falsify ? `About ${Math.round(g.falsify * 100)}% of reported completions are not real.` : 'Reports are mostly honest.', g.quality < 0 ? 'Quality of output declines.' : g.quality > 0 ? 'Quality of output improves.' : 'Quality stays as it is.', g.soft >= 0.9 ? 'Losses are always covered by the city budget (a soft budget).' : `The city covers only ${Math.round(g.soft * 100)}% of losses; loss-makers shed staff.`, g.wage ? `Wage pressure: about +${g.wage.toFixed(2)} points a year on pay in public enterprises.` : '', `Enterprises start about ${Math.round(g.hunger * 100)}% more projects than they can build.`, 'These effects grow with the share of the economy public enterprises run (see Economy).'].filter(Boolean);
}
const CAP_HELP = {
  nychahp: 'Connect council estates to district heating or give them heat pumps, which can also cool flats in summer. Many Gemeindebau flats still have gas heaters. Cuts emissions and heat deaths among older tenants.',
  citybldg: 'Heat pumps, insulation and solar panels on schools, kindergartens, offices and hospitals the city owns. The city wants its own buildings off gas well before 2040.',
  hunts: 'Cold storage, loading and logistics at the Großmarkt Wien, so heat waves and storms disrupt less of the city\'s fresh food supply.',
  build: 'Money for the city to build council flats it owns (Gemeindebau NEU). Each flat costs about €300,000 today, rising when builders are scarce. Flats take a zoning plan or city land plus about two years to build. A share goes to people leaving homeless services (see Rules).',
  nycha: 'Extra money to renovate existing council housing on top of Wiener Wohnen\'s own plan. Many estates from the 1950s to 1970s need new windows, lifts and heating; flats left empty for repairs come back sooner.',
  acq: 'Buy existing rental buildings at market value and run them as council housing. Needs the law "Buy rental buildings for the city". Adds no new homes but lowers rents across the market as the public share grows.',
  storage: 'Batteries that charge when power is cheap and discharge on cold winter evenings. The fastest fix for a tight winter peak.',
  solar: 'Solar panels on roofs and over car parks. Clean energy in summer, but almost nothing on winter evenings, when Vienna\'s demand peaks.',
  wind: 'Wien Energie wind farms in Lower Austria and Burgenland. Large amounts of clean energy, but it takes about three years to come online and helps only partly at the peak.',
  eff: 'Insulation, new windows and heat pumps in private buildings. Lowers winter peak demand and emissions; gas heating is the biggest source of Vienna\'s emissions here.',
  stores: 'City-run grocery halls that sell staples below typical prices, for example in market halls. Each serves about 15,000 people and takes about 18 months to open. Needs a public grocery law to scale.',
  care: 'New kindergarten groups. Places open after a year and then cost about €12,000 each per year to run. Needs trained kindergarten educators.',
  cuny: 'More teaching capacity at nursing schools, educator colleges and universities of applied sciences, so more people can train for the jobs the plan creates.',
  water: 'Renew old water mains and sewers on top of Wiener Wasser\'s and Wien Kanal\'s own plans. Fewer breaks; paid by fees in reality, by the plan here.',
  waste: 'Sorting plants, reuse centres and compost plants. More waste is collected separately and less is burned.',
  coast: 'Sponge-city streets that soak up rain, bigger sewers and work on the Wien river. Each euro reduces the damage when a cloudburst hits.',
  cool: 'Street trees, misting and shade, cool parks and cooling centres for older people. Cuts heat deaths in summer.',
  fleet: 'Electric and hydrogen buses, waste trucks and city vehicles. Cuts transport emissions and diesel pollution along bus routes.',
  transit: 'New low-floor trams, longer U-Bahn trains and new signals. Raises transport capacity, which lowers crowding and shortens commutes.',
  schools: 'New classrooms and school buildings. Pupil numbers are rising and several school projects were postponed in 2026.',
  hosp: 'New hospital beds in the city hospitals. They need nurses and doctors as well as money.',
};
const TRAIN_HELP = {
  constr: 'Construction apprenticeships. Every home being built needs about 1.6 workers for two years, so builders limit how fast the plan can build.',
  nurse: 'Nursing degrees and care-assistant courses for hospitals and care homes. Needed for any health or care expansion.',
  teach: 'School social workers, psychologists and German-language support staff for schools that lack them.',
  elec: 'Electricians and heat-pump installers for solar, batteries and renovation.',
  ece: 'Kindergarten educators for new groups. Vienna already trains them in colleges and short courses.',
  aide: 'A short course for home helpers. Demand rises as the city ages.',
  plan: 'Planners and data analysts. They raise planning information and the amount of new work departments can manage.',
  doc: 'Medical school plus specialist training: about seven years before a doctor works alone.',
};
const HELP = {
  'rule.homeless': 'Share of new public flats reserved for people leaving homeless services. Each flat moves about 2 people out of homeless services, which also saves the cost of their places.',
  'rule.bond': 'How much of the investment plan is paid by borrowing. Loans spread the cost over decades but add interest every year; the rest comes out of this year\'s budget. The Stability Pact limits how much the city may borrow.',
  'safe.prevent': 'Street social work, youth centres, violence prevention in schools, crisis teams for people in mental-health crises, help after prison. The police are federal, so this is the city\'s own lever. Effects build over 1–2 years.',
  'rule.audit': 'Money for statistics, inspectors and auditors. Audits cut graft and close the gap between what public enterprises report and what is real; they can uncover homes reported as finished that are not. Without data, every plan misses.',
  solver: 'The bureau searches thousands of combinations of investment and training for the cheapest plan that meets the goals you tick by the end of 2031, without a budget freeze or losing the 2030 election. It shows what it would change before you accept.',
  'solver.tax': 'Lets the solver also raise the U-Bahn levy (a City Council vote) and ask the federal level for a wealth tax on fortunes over €1 million.',
  'tax.vote': 'Vienna\'s own levies and fees are set by the City Council. Your draft goes to a vote; you need 51 of 100 councillors. NEOS, the SPÖ\'s coalition partner, opposes higher levies.',
  'tax.albany': 'Every other tax is federal law. Your request goes to the federal government and the Nationalrat, which settle most things in the autumn work programme. It can pass in full, be cut in half, or be rejected.',
  'map.priority': 'How strongly new public homes and city grocery halls go to this group of districts. Within it, homes go to districts with the most rent-burdened households and grocery halls to districts with the most poverty.',
  'map.layers': 'Colour shows one indicator for each district. Height turns the map into 3D columns for a second indicator, so you can see two at once.',
  contract: 'Pay deals for city staff come up in turn. Raises compound into every future budget: each extra point a year across city staff costs about €45M in the first year and more after that. Low offers save money but lower morale, and work-to-rule slows departments.',
  scenario: 'Saves your current laws and plan under a name so you can change things and compare where each version leads by 2031.',
  mode: 'Realistic: the city has its real powers. Federal law covers many laws and taxes, the Constitutional Court can strike laws down, and the Stability Pact limits borrowing. Sandbox: the city can do anything, to see the pure planning problem.',
  'tax.who': 'Who decides this. City Council: the City Council can change it with 51 votes. Federal: it is federal law and needs the Nationalrat.',
};
function helpContent(key) {
  const [kind, a, b] = key.split('.');
  if (kind === 'law') { const l = LAWS.find(x => x.id === a); return { t: l.name, p: [LAW_INFO[a] || ''], ul: ['Pick one option. Each option has its own ? with details.'] }; }
  if (kind === 'opt') {
    const l = LAWS.find(x => x.id === a), o = l.opts.find(x => x.id === b);
    const ul = (a === 'firms' ? regimeText(b) : []).concat(fxText(o.fx || {}));
    let vote = '';
    if (o.rgb) vote = 'Decided by Wiener Wohnen each spring for rents from April; no City Council vote.'; else if (o.mayor) vote = 'The city government decides this alone; no City Council vote.'; else if (o.id !== l.opts[0].id && S && S.mode === 'real') { if ((o.fx || {}).albany) vote = 'Needs federal law: it waits for the Nationalrat.'; else { const v = councilVote(S, o); vote = `City Council count today: ${v.yes} yes, ${v.no} no (51 needed).`; } }
    return { t: o.name, p: [o.desc], ul: ul.length ? ul : ['No change from today.'], ex: o.prec, foot: vote };
  }
  if (kind === 'prog' || kind === 'pgi') { const p = PROGRAMS.find(x => x.id === a); return { t: p.name, p: [PROG_HELP[a] || '', p.note], ul: ['A yearly amount on top of today\'s budget, set in the city budget. No separate vote.'] }; }
  if (kind === 'tp') { const x = TPROJ.find(p => p.id === a); return { t: x.name, p: [x.d], ul: [x.who === 'mta' ? 'The federal government pays half of U-Bahn lines and runs the S-Bahn tracks, so it must agree.' : 'A city project: it needs planning approval and the City Council.', `City share: about ${bn(x.city)}, spread over the years of work.`], ex: x.prec }; }
  if (kind.startsWith('g:')) { const g = GLOSS[kind.slice(2)]; if (g) return { t: g[0], p: [g[1]], ex: g[2] }; }
  if (kind === 'cap') { const c = CAPITAL.find(x => x.id === a); return { t: c.name, p: [CAP_HELP[a] || '', c.note] }; }
  if (kind === 'train') { const t = TRAIN.find(x => x.id === a); return { t: t.name, p: [TRAIN_HELP[a] || ''], ul: [`Each seat costs about €${n0(t.cost)}.`, `Graduates start work after ${t.qtrs} quarters (${(t.qtrs / 4).toFixed(t.qtrs % 4 ? 1 : 0)} year${t.qtrs === 4 ? '' : 's'}).`, 'Training capacity at colleges is limited; fund "Training colleges" in Investment to expand it.'] }; }
  if (kind === 'tax' && TAXDEF.find(d => d.id === a)) {
    const d = TAXDEF.find(x => x.id === a);
    const g = ({ prop0: 'What drivers pay to park. The whole city is a short-term parking zone; residents buy a permit for their district. Higher charges cut car trips and raise money for transit.', prop1: 'Fees for water, sewers and waste collection, which by law may cover only the cost of the service. Tenants pay them through their operating costs.', prop2: 'A tax on hotel and short-term-rental stays, paid by tourists. It rises from 5% to 8% in July 2027.', prop3: 'A weekly amount employers pay per employee to fund the U-Bahn. Raises money from firms, but very high rates push some to Lower Austria.', prop4: 'A levy on flats left empty for more than six months. States may raise it since 2024; it brings some flats back to the market.', prop5: 'A payroll contribution for subsidised housing, half paid by employees and half by employers. Vienna raised it from 1% to 1.5% in 2026.', mill: 'A yearly tax on net wealth above €1 million. Austria abolished its wealth tax in 1994. Raises a lot from few households; some may move assets or leave.', rptt: 'A tax on inheritances above €1 million. Austria abolished inheritance tax in 2008.', corp: 'The property tax is based on values set in 1973, so it raises very little. Updating the values needs federal law; owners pass much of it on to tenants.', commuter: 'The municipal payroll tax (Kommunalsteuer) of 3% that every employer pays to the town where people work. The rate is fixed by federal law.', sales: 'Vienna\'s share of income tax, VAT and other taxes the federal state collects. It is set in the fiscal equalisation law; a bigger share means less for the other states.' })[d.id] || '';
    return { t: d.name, p: [g], ul: [d.who === 'council' ? 'Decided by the City Council (51 votes).' : 'Federal law: you can only ask the federal level.', 'See "Who pays" on the right for its effect on each income group.'] };
  }
  const h = HELP[key]; if (h) return { t: '', p: [h] };
  return { t: '', p: ['No explanation yet.'] };
}
function qm(key, label) { return `<button type="button" class="qm" data-help="${esc(key)}" aria-label="What does ${esc(label || 'this')} do?" title="What does this do?">?</button>`; }
function openPop(btn) {
  const c = helpContent(btn.dataset.help); let pop = $('#pop');
  if (!pop) { pop = document.createElement('div'); pop.id = 'pop'; pop.setAttribute('role', 'dialog'); document.body.appendChild(pop); }
  pop.innerHTML = `${c.t ? `<b class="pt">${esc(c.t)}</b>` : ''}${c.p.filter(Boolean).map(x => `<p>${esc(x)}</p>`).join('')}${c.ul ? `<p class="ph2">In the model</p><ul>${c.ul.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${c.ex ? `<p class="ph2">Real example</p><p>${esc(c.ex)}</p>` : ''}${c.foot ? `<p class="pf">${esc(c.foot)}</p>` : ''}<button type="button" class="pclose" aria-label="Close">×</button>`;
  pop.style.display = 'block';
  const r = btn.getBoundingClientRect(), W = Math.min(360, window.innerWidth - 16);
  pop.style.width = W + 'px';
  let left = Math.min(window.innerWidth - W - 8, Math.max(8, r.left - 12));
  let top = r.bottom + 8; if (top + pop.offsetHeight > window.innerHeight - 8) top = Math.max(8, r.top - pop.offsetHeight - 8);
  pop.style.left = left + 'px'; pop.style.top = top + 'px';
  pop.querySelector('.pclose').onclick = closePop; pop.querySelector('.pclose').focus({ preventScroll: true });
  pop._from = btn; pop._y = window.scrollY;
}
function closePop() { const p = $('#pop'); if (p && p.style.display !== 'none') { p.style.display = 'none'; if (p._from && document.contains(p._from)) p._from.focus(); } }
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('.qm'); if (b) { e.preventDefault(); e.stopPropagation(); openPop(b); return; } if (!(e.target.closest && e.target.closest('#pop'))) closePop(); }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape') closePop(); });
window.addEventListener('scroll', () => { const p = $('#pop'); if (p && p.style.display === 'block' && Math.abs(window.scrollY - (p._y || 0)) > 120) closePop(); }, { passive: true });


// ---------- submit a plan: email, public post, share link, download ----------
const SITE = (typeof SITE_CONFIG !== 'undefined' && SITE_CONFIG) || {};
const TAXKEYS = TAXDEF.map(d => d.id);
function encPlan(name) {
  const p = {}; LAWS.forEach(l => { if (S.pol[l.id] !== l.opts[0].id) p[l.id] = S.pol[l.id]; });
  Object.entries(S.pending || {}).forEach(([k, v]) => { p[k] = v; });
  const tx = S.taxPending ? S.taxPending.tx : S.tax;
  const c = {}; Object.entries(S.plan.cap).forEach(([k, v]) => { if (v) c[k] = +v.toFixed(2); });
  const r = {}; Object.entries(S.plan.train).forEach(([k, v]) => { if (v) r[k] = Math.round(v); });
  const o = { n: name || '', m: S.mode === 'sandbox' ? 's' : 'r', p, x: TAXDEF.map(d => +(+tget(tx, d)).toFixed(3)), c, r, h: S.plan.homeless, b: S.plan.bond, a: S.plan.audit, pp: S.plan.police || 0, pv: S.plan.prevent || 0, g: Object.fromEntries(Object.entries(S.plan.prog || {}).filter(([, v]) => v > 0).map(([k, v]) => [k, +v.toFixed(3)])), w: S.bor.map(b => b.w) };
  const json = JSON.stringify(o);
  return btoa(unescape(encodeURIComponent(json))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function decPlan(code) {
  try { const b = code.replace(/-/g, '+').replace(/_/g, '/'); return JSON.parse(decodeURIComponent(escape(atob(b + '==='.slice((b.length + 3) % 4))))); } catch (e) { return null; }
}
function applyPlan(o) {
  const s = newGame({ mode: o.m === 's' ? 'sandbox' : 'real' });
  Object.entries(o.p || {}).forEach(([k, v]) => { const l = LAWS.find(x => x.id === k); if (l && l.opts.some(x => x.id === v)) s.pol[k] = v; });
  if (Array.isArray(o.x) && o.x.length === TAXDEF.length) TAXDEF.forEach((d, i) => { const v = +o.x[i]; if (isFinite(v)) tset(s.tax, d, Math.max(d.min, Math.min(d.max, v))); });
  Object.entries(o.c || {}).forEach(([k, v]) => { const c = CAPITAL.find(x => x.id === k); if (c) s.plan.cap[k] = Math.max(0, Math.min(c.max, +v || 0)); });
  Object.entries(o.r || {}).forEach(([k, v]) => { const t = TRAIN.find(x => x.id === k); if (t) s.plan.train[k] = Math.max(0, Math.min(t.max, +v || 0)); });
  if (isFinite(o.h)) s.plan.homeless = o.h; if (isFinite(o.b)) s.plan.bond = o.b; if (isFinite(o.a)) s.plan.audit = o.a; if (isFinite(o.pp)) s.plan.police = 0; if (isFinite(o.pv)) s.plan.prevent = Math.max(0, Math.min(3, o.pv)); if (o.g && typeof o.g === 'object') { s.plan.prog = {}; PROGRAMS.forEach(p => { const v = +o.g[p.id]; if (isFinite(v) && v > 0) s.plan.prog[p.id] = Math.min(p.max, v); }); }
  if (Array.isArray(o.w)) o.w.forEach((w, i) => { if (s.bor[i] && isFinite(w)) s.bor[i].w = w; });
  s.sharedName = o.n || 'Shared plan';
  return s;
}
function planLink(name) { const base = (SITE.siteUrl || location.href).split('#')[0]; return base + '#plan=' + encPlan(name); }
const SUMK = ['shortage', 'shelter', 'insec', 'margin', 'ghg', 'unemp', 'life', 'care', 'support', 'deficit', 'vote', 'rent', 'waitlist', 'commute', 'protest'];
function planSummary(f) {
  const last = S.hist[S.hist.length - 1], end = proj()[proj().length - 1];
  const laws = LAWS.filter(l => S.pol[l.id] !== l.opts[0].id).map(l => `${l.name}: ${optName2(l.id, S.pol[l.id])}`);
  Object.entries(S.pending || {}).forEach(([k, v]) => laws.push(`${LAWS.find(l => l.id === k).name}: ${optName2(k, v)} (asked of the federal level)`));
  const tx = S.taxPending ? S.taxPending.tx : S.tax;
  const taxes = TAXDEF.filter(d => Math.abs(tget(tx, d) - tget(TAX0, d)) > 1e-9).map(d => `${d.name}: ${tfmt(d, tget(tx, d))} (2027: ${tfmt(d, tget(TAX0, d))})`);
  const cap = CAPITAL.filter(c => S.plan.cap[c.id] > 0).map(c => `${c.name}: ${bn(S.plan.cap[c.id])}/yr`);
  const tr = TRAIN.filter(t => S.plan.train[t.id] > 0).map(t => `${t.name}: ${n0(S.plan.train[t.id])} seats/yr`);
  const res = SUMK.map(k => { const d = KP[k]; const g = d.goal ? d.goal(S) : null; return `${d.name}: ${d.f(S.hist[0][k])} → ${d.f(last[k])} now → ${d.f(end[k])} by end of 2031${g != null ? ` (${d.gtxt(g)})` : ''}`; });
  const L = [`PLAN PROPOSAL: ${f.name || 'Untitled plan'}`, `From: ${f.author || 'anonymous'}${f.contact ? ' <' + f.contact + '>' : ''}`, f.publish ? 'May be published: yes' : 'May be published: no', '', 'IDEA FOR THE REAL WORLD', f.note || '(no note)', '', `Played to ${qLabel(S)}, ${S.mode === 'sandbox' ? 'Sandbox rules' : 'Realistic rules'}, data of ${LIVE.generated || 'n/a'}.`, '', 'LAWS CHANGED', ...(laws.length ? laws : ['none']), '', 'TAXES CHANGED', ...(taxes.length ? taxes : ['none']), '', 'PLAN PER YEAR', ...(cap.length ? cap : ['no capital']), ...tr, `Public homes for shelter residents: ${S.plan.homeless}%; bonds: ${S.plan.bond}%; audits: ${bn(S.plan.audit || 0)}/yr`, '', 'RESULTS (start → now → projected end of 2031)', ...res, '', 'Open this plan in the simulator:', planLink(f.name)];
  return L.join('\n');
}
// short version for mail programs that limit link length (some Windows clients stop near 2,000 characters)
function shortSummary(f) {
  const last = S.hist[S.hist.length - 1], end = proj()[proj().length - 1];
  const laws = LAWS.filter(l => S.pol[l.id] !== l.opts[0].id).map(l => optName2(l.id, S.pol[l.id]));
  const res = ['shortage', 'shelter', 'insec', 'deficit', 'support'].map(k => `${KP[k].name}: ${KP[k].f(last[k])} now, ${KP[k].f(end[k])} by 2031`);
  return [`PLAN PROPOSAL: ${f.name}`, `From: ${f.author || 'anonymous'}${f.contact ? ' <' + f.contact + '>' : ''} · publish: ${f.publish ? 'yes' : 'no'}`, '', (f.note || '(no note)').slice(0, 700), '', 'Laws: ' + (laws.join('; ') || 'none'), ...res, '', 'Full plan: ' + planLink(f.name)].join('\n');
}
function fullSnapshot(f) {
  const last = S.hist[S.hist.length - 1], end = proj()[proj().length - 1], pick = h => Object.fromEntries(Object.keys(KP).map(k => [k, h[k]]));
  return { app: 'Plan Bureau Vienna', version: 3, created: new Date().toISOString(), proposal: f, quarter: qLabel(S), mode: S.mode, dataDate: LIVE.generated, link: planLink(f.name), decisions: { laws: S.pol, pending: S.pending, taxes: S.tax, taxPending: S.taxPending ? S.taxPending.tx : null, plan: S.plan, boroughPriority: S.bor.map(b => ({ id: b.id, w: b.w })) }, results: { start: pick(S.hist[0]), now: pick(last), projectedEnd2031: pick(end) }, history: S.hist };
}
// ---------- direct sending through Web3Forms ----------
async function sendForm(fields) {
  const key = ((SITE && SITE.formKey) || '').trim();
  if (!key) return false;
  try {
    const r = await fetch('https://api.web3forms.com/submit', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(Object.assign({ access_key: key, from_name: 'Plan Bureau' }, fields)) });
    const j = await r.json().catch(() => ({}));
    return r.ok && j.success !== false;
  } catch (e) { return false; }
}
const trap = id => `<input type="checkbox" name="botcheck" id="${id}" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;opacity:0">`;
function submitForm() { if (!S) return; tab = 'submit'; render(); window.scrollTo({ top: 0 }); }
function submitView() {
  const em = (SITE.submitEmail || '').trim(), gh = (SITE.githubRepo || '').trim();
  const p = proj(), end = p[p.length - 1]; const met = GOALK.filter(k => KP[k].goal && (KP[k].better < 0 ? end[k] <= KP[k].goal(S) : end[k] >= KP[k].goal(S))).length;
  const lawsCh = LAWS.filter(l => (S.pol[l.id] || l.opts[0].id) !== l.opts[0].id);
  const capT = Object.values(S.plan.cap).reduce((a, b) => a + b, 0);
  $('#v-submit').innerHTML = `<h1>Submit your plan</h1>
    <p class="lead">No two runs end the same way. Storms, recessions, City Council votes and court rulings are partly left to chance, and every plan sets off its own chain of effects. That is why your result is worth sending: when you find something that works, or fails in an interesting way, tell us what you learned. Submissions go to the Plan Bureau team, and the strongest ideas are collected as proposals for real city policy.</p>
    <div class="subgrid">
      <section class="subcard"><h2>Your plan so far</h2>
        <table class="jlev"><tbody>
          <tr><td>Quarter</td><td><b>${esc(qLabel(S))}</b>${S.t >= 20 ? ' (plan finished)' : ` · ${20 - S.t} quarters to go`}</td></tr>
          <tr><td>Targets reached by 2031</td><td><b>${met} of ${GOALK.length}</b> (projected)</td></tr>
          <tr><td>Laws changed</td><td><b>${lawsCh.length}</b>${lawsCh.length ? ': ' + lawsCh.slice(0, 6).map(l => esc(optOf(S, l.id).name)).join('; ') + (lawsCh.length > 6 ? '…' : '') : ''}</td></tr>
          <tr><td>New investment</td><td><b>${bn(capT)}/yr</b></td></tr>
          <tr><td>Public support</td><td><b>${pct(S.hist[S.hist.length - 1].support, 0)}</b></td></tr>
          <tr><td>Rules</td><td><b>${S.mode === 'sandbox' ? 'Sandbox' : 'Realistic'}</b></td></tr>
        </tbody></table>
        <p class="note">Your submission includes all laws, taxes, investments, the full history of every indicator and the random seed, so anyone can replay your run.</p></section>
      <section class="subcard subform"><h2>Your proposal</h2>
        <div class="grid" style="gap:10px">
          <label class="fl">Name of your plan<input id="sbName" type="text" maxlength="80" value="${esc(S.sharedName || '')}" placeholder="e.g. Homes first, taxes on the top 1%"></label>
          <label class="fl">What did you find? What should the city actually do?<textarea id="sbNote" rows="5" maxlength="1200" placeholder="Which choice made the biggest difference, what surprised you, and why it could work in the real city"></textarea></label>
          <div class="grid g2" style="gap:10px"><label class="fl">Your name (optional)<input id="sbAuthor" type="text" maxlength="80"></label><label class="fl">Email for replies (optional)<input id="sbContact" type="email" maxlength="120"></label></div>
          <label class="row" style="gap:8px;font-size:14px"><input type="checkbox" id="sbPub" checked>You may publish this proposal (without my email address)</label>
        </div>
        <div class="row" style="margin-top:14px;gap:8px;flex-wrap:wrap">
          ${trap('sbBot')}<button class="btn go" id="sbMail" ${em || SITE.formKey ? '' : 'disabled'}>Send to Plan Bureau</button>
          ${gh ? '<button class="btn" id="sbGh">Post publicly on GitHub</button>' : ''}
          <button class="btn" id="sbCopy">Copy link to this plan</button>
          <button class="btn" id="sbDl">Download full snapshot</button>
        </div>
        <p class="note" id="sbMsg" style="margin-top:8px">${em || SITE.formKey ? 'Your proposal goes straight to the Plan Bureau team.' : 'The team address is not set up yet; you can still copy a link or download the file.'} The link reopens your laws, taxes and plan for anyone.</p></section>
    </div>`;
  const form = () => ({ name: $('#sbName').value.trim(), note: $('#sbNote').value.trim(), author: $('#sbAuthor').value.trim(), contact: $('#sbContact').value.trim(), publish: $('#sbPub').checked });
  const msg = t => { $('#sbMsg').textContent = t; };
  const need = f => { if (!f.name) { msg('Please give your plan a name first.'); $('#sbName').focus(); return false; } return true; };
  const mailIt = f => { let body = planSummary(f); if (body.length > 1900) body = shortSummary(f); location.href = `mailto:${encodeURIComponent(em)}?subject=${encodeURIComponent('Plan proposal: ' + f.name)}&body=${encodeURIComponent(body)}`; };
  if (em || SITE.formKey) $('#sbMail').onclick = async () => { const f = form(); if (!need(f)) return; if ($('#sbBot').checked) { msg('Thank you, your proposal was sent.'); return; }
    const b = $('#sbMail'); b.disabled = true; b.textContent = 'Sending…';
    const sent = await sendForm({ subject: 'Plan proposal: ' + f.name, form: 'Plan proposal', plan_name: f.name, author: f.author || 'anonymous', email: f.contact || undefined, replyto: f.contact || undefined, may_publish: f.publish ? 'yes' : 'no', message: planSummary(f) });
    b.disabled = false; b.textContent = 'Send to Plan Bureau';
    if (sent) msg('Thank you, your proposal was sent to the Plan Bureau team.' + (f.contact ? ' We will reply to ' + f.contact + '.' : ''));
    else if (em) { msg('Sending did not work (are you offline?). Your mail program opens instead; press send there.'); mailIt(f); }
    else msg('Sending did not work. Please try again in a moment, or copy the link instead.'); };
  if (gh) $('#sbGh').onclick = () => { const f = form(); if (!need(f)) return; const g = Object.assign({}, f, { contact: '' }); window.open(`https://github.com/${gh}/issues/new?labels=proposal&title=${encodeURIComponent('Plan proposal: ' + f.name)}&body=${encodeURIComponent(planSummary(g).slice(0, 6000))}`, '_blank', 'noopener'); msg('GitHub opens in a new tab; you need a free GitHub account to post.'); };
  $('#sbCopy').onclick = async () => { const f = form(); const link = planLink(f.name); try { await navigator.clipboard.writeText(link); msg('Link copied. Anyone who opens it starts with your laws, taxes and plan.'); } catch (e) { prompt('Copy this link:', link); } };
  $('#sbDl').onclick = () => { const f = form(); const blob = new Blob([JSON.stringify(fullSnapshot(f), null, 1)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'plan-bureau-' + (f.name || 'plan').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) + '.json'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); msg('Snapshot downloaded. You can attach it to an email.'); };
}
function sharedPlanFromHash() { const m = (location.hash || '').match(/^#plan=([A-Za-z0-9_-]+)/); return m ? decPlan(m[1]) : null; }


// ---------- safety & justice ----------
const sbn = v => (v > 0.0005 ? '+' : v < -0.0005 ? '−' : '') + '€' + (Math.abs(v) < 0.995 ? Math.round(Math.abs(v) * 1000) + 'M' : Math.abs(v).toFixed(2) + 'B');
const DSAFE = [['prevent', 'Community prevention', 0, 0.3, 0.01, v => bn(v) + '/yr', 'Street social work, youth work, violence prevention, crisis teams. Takes 1–2 years to work. The police are federal, so this is the city\'s main lever.']];
const PG_GROUPS = [['social', 'Homelessness and social services'], ['food', 'Food'], ['transit', 'Transport'], ['climate', 'Climate and energy']];
function progSliders(g, grp) { return PROGRAMS.filter(p => p.g === g).map(p => `<div id="${grp === 'prog' ? 'dx-prog-' + p.id : 'xpg-' + p.id}">${slider(grp, p.id, p.name, progAmt(S, p.id), p.max, p.step, x => bn(x) + '/yr', p.note)}</div>`).join(''); }
function bindProgInline(v) { $$('input[id^="pgi-"]', v).forEach(inp => inp.oninput = () => { const id = inp.id.slice(4), x = +inp.value; S.plan.prog = S.plan.prog || {}; S.plan.prog[id] = x; inp.previousElementSibling.textContent = bn(x) + '/yr'; changed(); }); }
function safeSliders() { return DSAFE.map(r => `<div id="dx-safe-${r[0]}">${slider('safe', r[0], r[1], S.plan[r[0]] || 0, r[3], r[4], r[5], r[6], false, r[2])}</div>`).join(''); }
function waffle(n, cap, per) {
  const k = Math.ceil(Math.max(n, cap) / per), on = Math.round(n / per), c = Math.round(cap / per);
  return `<div class="waf" role="img" aria-label="${n0(n)} people in prison; regular places for ${n0(cap)}">${Array.from({ length: k }, (_, i) => `<i class="${i < on ? (i >= c ? 'over' : 'on') : ''} ${i === c - 1 ? 'cap' : ''}"></i>`).join('')}</div>`;
}
function justiceView() {
  const h = S.hist, J = S.js, last = h[h.length - 1], h0 = h[0], p = proj(), end = p[p.length - 1];
  const tile = (lab, v, f, base, better, note) => { const d = v - base; const good = better < 0 ? d < 0 : d > 0; return `<div class="jt"><span class="note">${esc(lab)}</span><b class="num">${esc(f(v))}</b><span class="note ${Math.abs(d) / (Math.abs(base) || 1) < 0.005 || !better ? '' : good ? 'pos' : 'neg'}">${Math.abs(d) / (Math.abs(base) || 1) < 0.005 ? 'same as 2027' : (d > 0 ? '+' : '−') + f(Math.abs(d)) + ' since 2027'}</span>${note ? `<span class="note">${esc(note)}</span>` : ''}</div>`; };
  const law = id => optOf(S, id).name;
  $('#v-justice').innerHTML = `<h1>Safety and justice</h1>
    <p class="lead">Vienna is one of the safest big cities in Europe: the police recorded 15 murders in 2025, and about 195,000 offences in all. The police, courts and prisons are federal, so the city's levers are social work, prevention, drug policy and eviction prevention. Knife crime among young people and a few hotspots worry residents most.</p>
    <div class="jtiles">
      ${tile('Reported offences a year', last.felony, n0, h0.felony, -1)}${tile('Murders a year', last.murder, n0, h0.murder, -1)}${tile('People in Vienna\'s prisons', last.jail, n0, h0.jail, -1)}
      ${tile('Drug deaths a year', last.od, n0, h0.od, -1)}${tile('Evictions a year', last.evict, n0, h0.evict, -1)}${tile('Trust in public safety (index)', last.trust, v => v.toFixed(0), h0.trust, 1)}${tile('Violent-crime reports a year', S.sf.shoot, n0, h0.shoot ?? S.sf.shoot, -1)}${tile('Federal police officers in Vienna', S.sf.officers, n0, 7000, 0)}
    </div>
    <section class="jgrid">
      <div><h2>Prisons are full</h2><p>Vienna's prisons (Josefstadt, Simmering, Favoriten) hold about ${n0(JS0.beds)} people, and Austria's prisons are crowded. They are federal, but city policy on drugs, prevention and crisis teams changes how many people end up there. Each square is 25 people; red squares have no regular place.</p>
        ${waffle(last.jail, JS0.beds, 25)}<p class="note">${last.jail > JS0.beds ? `${n0(last.jail - JS0.beds)} people over capacity (model estimate).` : 'The prison population fits (model estimate).'}</p></div>
      <div><h2>Your levers</h2>
        <table class="jlev"><tbody><tr><td>Public safety law</td><td><b>${esc(law('safety'))}</b></td></tr><tr><td>Drugs and overdose</td><td><b>${esc(law('drugs'))}</b></td></tr><tr><td>Evictions</td><td><b>${esc(law('evict'))}</b></td></tr><tr><td>Federal police officers in Vienna</td><td><b>${n0(last.officers)}</b></td></tr><tr><td>Fines and charges for minor offences</td><td><b>${(last.lowlevel).toFixed(0)}</b> <span class="note">(2026 = 100)</span></td></tr></tbody></table>
        <div class="dgrid one">${safeSliders()}</div>
        <p class="row"><button class="btn" data-go2="decide" data-a="dx-safe">Change the laws on Decisions</button></p></div>
    </section>
    <section class="jgrid">
      <div><h2>Violent crime reported per year</h2><div class="fig" id="jShoot"></div><p class="note">About 31,000 a year at the start (model estimate). Modelled from poverty, unemployment and your safety law; federal officers in Vienna now ${n0(S.sf.officers)}. The city's psychosocial service answers mental-health crises, but police still handle many of them.</p></div>
      <div><h2>Murders: history and your plan</h2><div class="fig" id="jFig"></div><p class="note">Solid: simulated so far. Dashed: projection to 2031 if you keep today's settings (${n0(end.murder)} a year).</p></div>
    </section>
    <section class="jgrid">
      <div style="grid-column:1/-1"><h2>What the research says</h2><ul class="ev">
        <li><b>More police, less violent crime, more arrests.</b> Studies from US cities find each 10% more officers cuts violent crime by about 3% (Chalfin & McCrary 2018), but also raises arrests for minor offences, mostly among minorities (Chalfin et al. 2022). For Vienna this needs the federal government.</li>
        <li><b>Jobs and outreach prevent violence.</b> Summer jobs for teenagers cut violent-crime arrests in Chicago (Heller 2014) and incarceration and deaths in New York (Gelber et al. 2016). Glasgow cut knife crime with a public-health approach.</li>
        <li><b>Poverty and housing drive harm.</b> Here, crime rises with poverty and unemployment, and every eviction adds to homeless services.</li>
        <li><b>Supervised consumption saves lives.</b> Rooms in Germany, Switzerland and New York reversed many overdoses without raising nearby crime (Chalfin, del Pozo & Mitre-Becerril 2023). Austria\'s drug law does not allow them yet.</li>
      </ul><p class="note">The prevention effect in this model (about −2.5% violent crime per €0.1B a year) is an assumption, less certain than the police estimate.</p></div>
    </section>`;
  const ser = [{ name: 'murders', color: 'var(--ink)', pts: h.map(x => [x.t, x.murder]), w: 2.5, lab: false }, { name: 'plan', color: 'var(--red)', pts: p.map(x => [x.t, x.murder]), dash: true, dot: false }];
  lineChart($('#jFig'), ser, { yf: v => n0(v), zero: true });
  lineChart($('#jShoot'), [{ name: 'shootings', color: 'var(--ink)', pts: series('shoot'), w: 2.5, lab: false }, { name: 'plan', color: 'var(--red)', pts: pseries('shoot'), dash: true, dot: false }], { yf: v => n0(v), zero: true });
  const v = $('#v-justice');
  v.querySelectorAll('input[type=range]').forEach(inp => inp.oninput = () => { const x = +inp.value; S.plan[inp.id.split('-')[1]] = x; inp.previousElementSibling.textContent = DSAFE.find(r => 'safe-' + r[0] === inp.id)[5](x); changed(); });
  v.querySelectorAll('[data-go2]').forEach(b => b.onclick = () => { tab = b.dataset.go2; render(); const el = document.getElementById(b.dataset.a); if (el) el.scrollIntoView({ block: 'start' }); });
}

// ---------- climate: 1.5 °C ----------
function climateView() {
  const h = S.hist, last = h[h.length - 1], p = proj(), CB = S.cb; const done = h.find(x => x.t === 20); const end = done || p[p.length - 1];
  const goal = KP.ghg.goal(S), left = CB.left;
  // when does the city's equal share of the 1.5 °C budget run out?
  let outQ = null, acc = CLIMATE.budget0 - CLIMATE.used2526; const seq = h.slice(1).concat(p.slice(1));
  if (acc <= 0) outQ = 'before 2027'; else for (const x of seq) { acc -= x.ghg / 4; if (acc <= 0) { outQ = tLab(x.t); break; } }
  const path = t => CLIMATE.path15(t), ll = t => CLIMATE.ll97(t);
  const allT = h.map(x => x.t).concat(p.slice(1).map(x => x.t)); const tEnd = Math.max(...allT, 20);
  const lever = (name, val, on) => `<li><span class="lv ${on ? 'on' : ''}">${on ? '●' : '○'}</span> ${esc(name)}${val ? ` <span class="note">(${esc(val)})</span>` : ''}</li>`;
  const capv = k => S.plan.cap[k] || 0;
  $('#v-climate').innerHTML = `<h1>Climate: the 1.5 °C test</h1>
    <p class="lead">The Paris Agreement aims to limit warming to 1.5 °C. Scientists' pathways for that cut global greenhouse gases about 43% below 2019 levels by 2030 and 60% by 2035. Vienna's Climate Law of 2025 aims for climate neutrality by 2040; the grey line below is a simplified version of the city's path. Your plan target follows the 1.5 °C pathway: <b>${esc(KP.ghg.f(goal))} Mt by the end of 2031</b>.</p>
    <div class="climtop">
      <div><span class="note">Emissions now</span><b class="num big">${KP.ghg.f(last.ghg)} Mt</b><span class="note">CO₂e a year · 2027: ${KP.ghg.f(h[0].ghg)}</span></div>
      <div><span class="note">${done ? 'End of 2031 (actual)' : 'Projected end of 2031'}</span><b class="num big" style="color:${end.ghg <= goal ? 'var(--good)' : 'var(--redtx)'}">${KP.ghg.f(end.ghg)} Mt</b><span class="note">1.5 °C path: ${KP.ghg.f(goal)} · city path: ${KP.ghg.f(ll(19))}</span></div>
      <div><span class="note">City's fair share of the global 1.5 °C budget</span><b class="num big" style="color:var(--redtx)">${left > 0 ? Math.round(left) + ' Mt left' : 'used up'}</b><span class="note">${outQ ? 'Runs out ' + esc(outQ) : 'Lasts beyond 2031 at this pace'}</span></div>
    </div>
    <section class="climgrid">
      <div class="card"><h2>Emissions against the targets</h2><div class="fig" id="clFig"></div><p class="note">Solid: history. Dashed: your plan. Red line: 1.5 °C pathway. Grey line: Vienna's own path to 2040.</p></div>
      <div class="card"><h2>Where emissions come from</h2>
        ${hbars([['Buildings: gas burned on site', CB.bFuel], ['Buildings: electricity and district heat', CB.bElec], ['Transport', CB.trans], ['Waste', CB.waste]], 'var(--s1)', v => v.toFixed(1) + ' Mt')}
        <p class="note" style="margin-top:8px">Not counted here: materials for new homes add about ${Math.max(CB.emb, end.ghgEmb || 0).toFixed(2)} Mt a year by 2031 (≈${CLIMATE.embodiedPerHome} t per home). Building the homes the city needs costs carbon up front.</p>
        <table style="margin-top:8px"><tbody><tr><td>Building heat that is electric</td><td class="r"><b>${pct(CB.elec * 100, 0)}</b></td></tr><tr><td>Car and truck travel that is electric</td><td class="r"><b>${pct(CB.ev * 100, 0)}</b></td></tr><tr><td>Electricity from new city wind and solar</td><td class="r"><b>${pct(Math.min(90, (S.e.cleanShare || 0) * 100), 1)}</b></td></tr><tr><td>Car traffic (2027 = 100)</td><td class="r"><b>${(CB.carKm * 100).toFixed(0)}</b></td></tr></tbody></table></div>
    </section>
    <section class="climgrid">
      <div class="card"><h2>What brings emissions down</h2><ul class="levers">
        ${lever('Building renovation and heat pumps', capv('eff') ? bn(capv('eff')) + '/yr' : 'not funded', capv('eff') > 0)}
        ${lever('Wind and solar', capv('wind') + capv('solar') ? bn(capv('wind') + capv('solar')) + '/yr' : 'not funded', capv('wind') + capv('solar') > 0)}
        ${lever('Climate rules (Laws)', optOf(S, 'carbon').name, S.pol.carbon && S.pol.carbon !== 'g0')}
        ${lever('Electric buses, waste trucks and city fleet', capv('fleet') ? bn(capv('fleet')) + '/yr' : 'not funded', capv('fleet') > 0)}
        ${lever('Transit capacity and cheaper fares', capv('transit') ? bn(capv('transit')) + '/yr' : optOf(S, 'transit').name, capv('transit') > 0 || S.pol.transit !== 't0')}
        ${lever('Recycling and compost', capv('waste') ? bn(capv('waste')) + '/yr' : 'not funded', capv('waste') > 0)}
      </ul></div>
      <div class="card"><h2>What pushes emissions up</h2><ul class="levers rise">
        <li>More people and more jobs: more heating, power and traffic.</li>
        <li>Crowded trains: people switch to cars (${S.d.crowd > 1.02 ? 'now ' + Math.round((S.d.crowd - 1) * 100) + '% over capacity' : 'not yet a problem'}).</li>
        <li>New homes add floor space to heat until they are electric, and their concrete and steel carry embodied carbon.</li>
        <li>Electrifying heat adds electricity demand; until the grid is clean, part of the saving is lost.</li>
        <li>Cold winters and hot summers.</li>
        <li>Slow approvals: a new wind farm takes about three years to connect.</li>
      </ul></div>
    </section>
    <p class="note">Sources: City of Vienna climate reporting and Raus aus Gas (sector shares, simplified), Vienna Climate Law 2025, IPCC AR6 Synthesis Report (pathways), Forster et al. 2026 (remaining budget). The fair share assumes every person on Earth gets an equal share of what is left; richer cities that emitted more in the past arguably deserve less.</p>`;
  const ser = [{ name: 'history', lab: false, color: 'var(--ink)', pts: h.map(x => [x.t, x.ghg]), w: 2.5 }, { name: 'your plan', color: 'var(--ink)', pts: p.map(x => [x.t, x.ghg]), dash: true, dot: false },
    { name: '1.5 °C path', color: 'var(--red)', pts: Array.from({ length: tEnd + 1 }, (_, t) => [t, path(t)]), dot: false, w: 1.5 }, { name: 'City path', color: 'var(--ink2)', pts: Array.from({ length: tEnd + 1 }, (_, t) => [t, ll(t)]), dot: false, w: 1.5, dash: true }];
  lineChart($('#clFig'), ser, { yf: v => v.toFixed(0) + ' Mt', rlab: true });
}

// ---------- teachers: contact form ----------
function openTeach() {
  const em = ((SITE && (SITE.contactEmail || SITE.submitEmail)) || '').trim();
  modal(`<h2 style="margin-top:0">Teaching with Plan Bureau</h2><p>Tell us about your class and what you would like to do. We are happy to help with lesson ideas, classroom set-ups, a walkthrough of the model, or a version that fits your course.</p>
    <div class="tform">
      <div class="g2"><label class="fl">Your name<input id="tcName" type="text" maxlength="80" autocomplete="name"></label><label class="fl">Email<input id="tcMail" type="email" maxlength="120" autocomplete="email"></label></div>
      <label class="fl">School, university or organisation<input id="tcOrg" type="text" maxlength="120"></label>
      <div class="g2"><label class="fl">You teach<select id="tcRole"><option>At a school</option><option>At a university or college</option><option>Adult education or workshops</option><option>Other</option></select></label><label class="fl">Subject and age group<input id="tcSub" type="text" maxlength="120" placeholder="e.g. economics, 17–18 year olds"></label></div>
      <label class="fl">How can we help?<textarea id="tcMsg" rows="4" maxlength="1500" placeholder="What you are planning, when, and what would be useful"></textarea></label>
    </div>
    <p class="note" id="tcNote" style="margin:8px 0 0">${em || SITE.formKey ? 'Your message goes straight to the Plan Bureau team.' : 'The contact address is not set up yet.'}</p>
    <div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap">${trap('tcBot')}<button class="btn go" id="tcSend" ${em || SITE.formKey ? '' : 'disabled'}>Send message</button><button class="btn" id="mClose">Close</button></div>`);
  const f = () => ({ name: $('#tcName').value.trim(), mail: $('#tcMail').value.trim(), org: $('#tcOrg').value.trim(), role: $('#tcRole').value, sub: $('#tcSub').value.trim(), msg: $('#tcMsg').value.trim() });
  const note = t => { $('#tcNote').textContent = t; };
  const body = v => `Name: ${v.name || '–'}\nEmail: ${v.mail}\nOrganisation: ${v.org || '–'}\nTeaches: ${v.role}\nSubject and age group: ${v.sub || '–'}\n\n${v.msg}`;
  const ok = v => { if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.mail)) { note('Please add an email address so we can reply.'); $('#tcMail').focus(); return false; } if (!v.msg) { note('Please write a few words about what you need.'); $('#tcMsg').focus(); return false; } return true; };
  if (em || SITE.formKey) $('#tcSend').onclick = async () => { const v = f(); if (!ok(v)) return; if ($('#tcBot').checked) { note('Thank you, your message was sent.'); return; }
    const subj = 'Teaching with Plan Bureau' + (v.org ? ': ' + v.org : ''), b = $('#tcSend'); b.disabled = true; b.textContent = 'Sending…';
    const sent = await sendForm({ subject: subj, form: 'Teacher contact', name: v.name || '–', email: v.mail, replyto: v.mail, organisation: v.org || '–', teaches: v.role, subject_and_age: v.sub || '–', message: v.msg });
    b.disabled = false; b.textContent = 'Send message';
    if (sent) { note('Thank you, your message was sent. We will reply to ' + v.mail + '.'); b.textContent = 'Sent'; b.disabled = true; }
    else if (em) { note('Sending did not work (are you offline?). Your mail program opens instead; press send there.'); location.href = `mailto:${encodeURIComponent(em)}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(body(v))}`; }
    else note('Sending did not work. Please try again in a moment.'); };
}
// ---------- tabs ----------
const TABS = [['submit', 'Submit your plan'], ['decide', 'Decisions'], ['overview', 'Control figures'], ['laws', 'Laws'], ['taxes', 'Taxes'], ['plan', 'Plan & balances'], ['economy', 'Economy'], ['map', 'Map'], ['labor', 'People'], ['services', 'Services'], ['justice', 'Safety & justice'], ['climate', 'Climate'], ['politics', 'Politics'], ['budget', 'Budget'], ['scenarios', 'Scenarios'], ['viz', 'Visualize'], ['trends', 'Trends'], ['guide', 'Guide'], ['learn', 'Learn'], ['sources', 'Sources'], ['updates', 'Real-world updates']];
const TAB_GROUPS = [['Start here', ['guide']], ['The plan', ['decide', 'overview', 'laws', 'taxes', 'plan', 'economy']], ['The city', ['map', 'labor', 'services', 'justice', 'climate']], ['Power and money', ['politics', 'budget']], ['Looking ahead', ['scenarios', 'viz', 'trends']], ['Reference', ['learn', 'sources', 'updates']]];
const VIEWS = { submit: submitView, decide: decideView, overview, map: mapView, laws: lawsView, taxes: taxesView, plan: planView, economy: economyView, politics: politicsView, scenarios: scenariosView, viz: vizView, labor: peopleView, services: servicesView, justice: justiceView, climate: climateView, budget: budgetView, trends: trendsView, learn: learnView, sources: sourcesView, guide: guideView, updates: updatesView };
function tabs() {
  let n = 0;
  $('#tabs .wrap').innerHTML = `<button class="railsub" aria-selected="${tab === 'submit'}"${tab === 'submit' ? ' aria-current="page"' : ''} data-t="submit" type="button">Submit your plan</button>` + TAB_GROUPS.map(([gname, ids]) => `<div class="tg"><span class="tgl">${esc(gname)}</span>${ids.map(id => { const no = id === 'guide' ? '★' : '§' + (++n); return `<button type="button" aria-selected="${id === tab}"${id === tab ? ' aria-current="page"' : ''} data-t="${id}"><span class="no">${no}</span><span>${esc(TABS.find(t => t[0] === id)[1])}</span></button>`; }).join('')}</div>`).join('');
  $('#tabs .wrap').insertAdjacentHTML('beforeend', `<div class="tg tgx"><span class="tgl">About</span><button type="button" id="railWhy">Why this exists</button><button type="button" id="railHow">How it works</button><button type="button" id="railTeach">For teachers</button><button type="button" id="railStart">Back to the start</button></div>`);
  $('#railTeach').onclick = openTeach; $('#railWhy').onclick = openPrologue; $('#railHow').onclick = () => openIntro(0);
  $('#railStart').onclick = () => { save(); $('#app').hidden = true; $('#start').hidden = false; startScreen(); window.scrollTo({ top: 0 }); };
  $$('#tabs button[data-t]').forEach(b => b.onclick = e => { tab = b.dataset.t; render(); window.scrollTo({ top: 0 }); try { history.replaceState(null, '', '#' + tab); } catch (er) { } if (e && e.detail === 0) { const h = $('#v-' + tab + ' h1'); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); } else { const nb = $(`#tabs button[data-t="${tab}"]`); if (nb) nb.focus(); } } else { const nb = $(`#tabs button[data-t="${tab}"]`); if (nb) nb.focus({ preventScroll: true }); } });
}

// ---------- city detail panels appended to existing pages ----------
function xSec(title, body, id) { return `<section class="xsec" ${id ? `id="${id}"` : ''}><h2>${esc(title)}</h2>${body}</section>`; }
const srcA = k => `<a href="${esc(SRCX(k)[1])}" target="_blank" rel="noopener">${esc(SRCX(k)[0].split(':')[0])}</a>`;
function gridPanel() {
  const G = S.cx && S.cx.gr; if (!G) return '';
  return xSec('Power, hour by hour', `<p class="note">The two hardest days of the year for Vienna's grid. Vienna peaks on cold winter evenings, when district heating, cooking and lights all run at once. As buildings switch from gas to heat pumps and cars to electric, the winter peak grows; batteries shave the highest hours, rooftop solar helps only in summer daylight.</p>
    <div class="jtiles"><div class="jt"><span class="note">Summer peak</span><b class="num">${n0(G.peakS)} MW</b><span class="note">at ${G.hS}:00 · firm supply ${n0(G.firmS)} MW</span></div><div class="jt"><span class="note">Winter peak</span><b class="num">${n0(G.peakW)} MW</b><span class="note">at ${G.hW}:00 · firm supply ${n0(G.firmW)} MW</span></div><div class="jt"><span class="note">The tighter season</span><b class="num">${G.binding === 'winter' ? 'Winter' : 'Summer'}</b><span class="note">margin ${n0(Math.min(G.firmS - G.peakS, G.firmW - G.peakW))} MW</span></div></div>
    <div class="fig" id="gridFig" style="height:260px"></div><p class="note">Peak loads, firm supply and the extra load from full electrification are model assumptions scaled to Vienna; Wien Energie's gas-fired combined heat and power plants supply much of the firm power today.</p>`);
}
function subwayPanel() {
  const X = S.cx; if (!X) return '';
  const rows = X.net.map((n, k) => ({ n, L: SUB_LINES[k] })).sort((a, b) => b.n.load - a.n.load);
  return xSec('U-Bahn, trams and buses, line by line', `<p class="note">Morning rush-hour load as a share of what the trains and vehicles are designed to carry (100% = full). Demand follows population and jobs in the areas each line serves; transit investment goes to the most crowded line first (new trains, trams and signals, about +12% capacity per step).</p>
    <div class="sublines">${rows.map(({ n, L }) => `<div class="sl2"><span>${esc(L.name)}</span><div class="slb"><i style="width:${Math.min(100, n.load / 1.3)}%" class="${n.load > 100 ? 'over' : ''}"></i><b style="left:${100 / 1.3}%"></b></div><span class="r num">${Math.round(n.load)}%${n.inv > 0 ? ` <small>+${Math.round((n.cap - 1) * 100)}% capacity</small>` : ''}</span></div>`).join('')}</div>
    <p class="note">Wiener Linien carried 903 million passengers in 2025 (${srcA('wlBilanz')}). The loads per line are rounded estimates: the U6 and the S-Bahn trunk line are known to be the most crowded.</p>`);
}
function bizPanel() {
  const Z = S.cx && S.cx.biz; if (!Z) return '';
  return xSec('Firms opening, closing and leaving', `<p class="note">About 110,000 businesses (model estimate). Each sector decides from its own costs: rents, the payroll levies it pays, wages, safety and how the economy is growing. Firms that leave mostly move just across the city limit into Lower Austria.</p>
    <div class="jtiles"><div class="jt"><span class="note">Businesses</span><b class="num">${n0(Z.n)}</b><span class="note">${Z.n >= BIZ0 ? '+' : '−'}${n0(Math.abs(Z.n - BIZ0))} since 2027</span></div><div class="jt"><span class="note">Opened / closed this quarter</span><b class="num">${n0(Z.open)} / ${n0(Z.close)}</b><span class="note">net ${Z.open >= Z.close ? '+' : '−'}${n0(Math.abs(Z.open - Z.close))}</span></div><div class="jt"><span class="note">Moved out of Vienna</span><b class="num">${n0(Z.moved)}</b><span class="note">this quarter, part of the closures</span></div></div>
    <div class="fig" id="bizFig" style="height:220px"></div>
    <table class="jlev"><thead><tr><th>Sector</th><th class="r">Businesses</th><th class="r">Net this quarter</th></tr></thead><tbody>${Z.sect.map((x, k) => `<tr><td>${esc(BIZ_SECT[k].name)}</td><td class="r">${n0(x.n)}</td><td class="r ${x.net < 0 ? 'neg' : 'pos'}">${x.net >= 0 ? '+' : '−'}${n0(Math.abs(x.net))}</td></tr>`).join('')}</tbody></table>`);
}
function projPanel() {
  const P = S.cx && S.cx.pr; if (!P) return '';
  const sq = (pct, cls) => `<div class="waf small">${Array.from({ length: 50 }, (_, i) => `<i class="${i < Math.round(pct / 2) ? cls : 'on'}"></i>`).join('')}</div>`;
  return xSec('Big projects: late and over budget', `<p class="note">Big public projects run late and over budget almost everywhere. Vienna's U2/U5 is a recent example: the first stage opens in 2030 instead of 2026, and the second was postponed to save money. Here half of projects start out late and the average overrun is 15% (model assumptions). Overloaded departments make it worse; audits and better planning data make it better.</p>
    <div class="jtiles"><div class="jt"><span class="note">Projects delayed</span><b class="num">${pct(P.late * 100, 0)}</b><span class="note">start: 50% (assumption)</span></div><div class="jt"><span class="note">Three years or more late</span><b class="num">${pct(P.late3 * 100, 0)}</b><span class="note">start: 30% (assumption)</span></div><div class="jt"><span class="note">Average cost overrun</span><b class="num">${pct((P.ovr - 1) * 100, 0)}</b><span class="note">≈ ${bn(P.extraB)} extra so far</span></div></div>
    <p class="note" style="margin-bottom:4px">Each square is one project in fifty; red ones finish three or more years late.</p>${sq(P.late3 * 100, 'over')}`);
}
function hhPanel() {
  const H = hhSummary(S); if (!H) return '';
  const f = v => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(1) + '%';
  return xSec('Who wins, who loses', `<p class="note">${n0(H.n)} sample households drawn from each district's mix of income, rent burden, age and tenure (estimates). Each quarter they get raises or lose jobs, face rent increases, get displaced or move into a new public flat. "Money left" is income after rent, the housing contribution and city fees, compared with 2027 (median household in the group).</p>
    <div class="tblw"><table class="jlev hh"><thead><tr><th>Group</th><th class="r">Money left</th><th class="r">Rent-burdened</th><th class="r">Displaced or evicted</th><th class="r">Moved into a public flat</th><th class="r">Left Vienna</th></tr></thead><tbody>
    ${H.rows.map(r => `<tr><td>${esc(r.name)}</td><td class="r ${r.money < (Math.pow(1.025, S.t / 4) - 1) * 100 - 1.5 ? 'neg' : 'pos'}">${f(r.money)}</td><td class="r">${r.burden0 ? `${pct(r.burden0, 0)} → <b>${pct(r.burden, 0)}</b>` : '–'}</td><td class="r">${pct(r.disp, 1)}</td><td class="r">${pct(r.pub, 1)}</td><td class="r">${pct(r.left, 1)}</td></tr>`).join('')}</tbody></table></div>
    <p class="note">Incomes rise about 2.5% a year for everyone in work. Red marks groups falling behind that pace; rent is usually why.</p>`);
}
function heatFloodPanel() {
  return xSec('Heat deaths and flood protection', `<div class="grid g2">
      <div class="card"><h2>Heat deaths per year</h2><div class="fig sm" id="svH"></div><p class="note">Heat waves are Vienna's deadliest weather; most heat deaths are older people at home, often in top-floor flats. Fund "Cooling" in the Plan. The starting level (about 150 a year) is a model estimate.</p></div>
      <div class="card"><h2>Extra flood and heavy-rain protection built</h2><div class="fig sm" id="svF"></div><p class="note">The Danube defences are strong; the risk is heavy rain, the Wien river and cellars. Fund "Flood and heavy-rain protection".</p></div>
    </div>`);
}
function hazardPanel() {
  const X = S.cx; if (!X || !X.cd) return '';
  const cds = Object.entries(X.cd);
  const heat = cds.slice().sort((a, b) => b[1].hvi - a[1].hvi || (b[1].heatD / b[1].pop) - (a[1].heatD / a[1].pop) || b[1].pov0 - a[1].pov0).slice(0, 6);
  const nbh = id => { const d = CDD[id]; return d && d.nb ? d.nb.split(',').slice(0, 2).join(',').trim() : ''; };
  const cdCell = id => `<b>${esc(cdNameId(id))}</b>${nbh(id) ? `<br><span class="note">${esc(nbh(id))}</span>` : ''}`;
  const flood = cds.filter(([, d]) => d.fp > 0).sort((a, b) => b[1].fp - a[1].fp).slice(0, 6);
  const prot = S.clim ? S.clim.protect : 0;
  return xSec('Heat and floods, district by district', `<p class="note">Heat hits the densest districts with the fewest trees and the poorest, oldest residents hardest. Floods come from heavy rain, the Wien river and, rarely, the Danube. Trees, cool streets and cooling centres (Plan: "Cooling") and heat pumps in council housing cut heat deaths; sponge-city streets and sewer upgrades cut flood damage.</p>
    <div class="jgrid" style="border-top:0;padding-top:0"><div><h3>Most vulnerable to heat <button type="button" class="qm" data-help="g:hvi" aria-label="What is heat vulnerability?">?</button></h3><table class="jlev"><thead><tr><th>District</th><th class="r">At risk of poverty</th><th class="r">${heat.some(([, d]) => d.heatD) ? 'Heat deaths so far' : 'Vulnerability'}</th></tr></thead><tbody>${heat.map(([id, d]) => `<tr><td>${cdCell(id)}</td><td class="r">${pct(d.pov, 0)}</td><td class="r">${d.heatD ? (d.heatD / d.pop * 1e5).toFixed(1) + ' per 100k' : 'highest group (' + d.hvi + ' of 5)'}</td></tr>`).join('')}</tbody></table><p class="note">All six are in the highest heat-vulnerability group of this model. Poverty breaks the tie.</p></div>
    <div><h3>Most people exposed to river floods <button type="button" class="qm" data-help="g:floodplain" aria-label="What is flood exposure?">?</button></h3><table class="jlev"><tbody>${flood.map(([id, d]) => `<tr><td>${cdCell(id)}</td><td class="r">${n0(d.fp * (1 - prot))} unprotected</td><td class="r">${d.floodHit ? n0(d.floodHit) + ' flooded so far' : ''}</td></tr>`).join('')}</tbody></table></div></div>
    <p class="note">${X.hz.flash ? `Last cloudburst hit ${X.hz.flash.hit.slice(0, 3).map(cdLabel).join(', ')}. ` : ''}Heat risk combines poverty, age and education by district; flood exposure by district is a model estimate. Map layers show both.</p>`);
}
function backtestPanel() {
  const b = backtest(), p = replayPermits(), f = replayFare();
  return xSec('Does the model reproduce the past?', `<p class="note">A model is only as good as its fit to what already happened. Three checks against real Vienna data, including one the model fails.</p>
    <h3>1. Murders, 2023–2025</h3><p class="note">The crime equations are run using only the unemployment rate and the long-run trend, and compared with the murders the Vienna police recorded (19, 26 and 15).</p>
    <div class="fig" id="btFig" style="height:220px"></div>
    <div class="jtiles"><div class="jt"><span class="note">Average error</span><b class="num">${b.mape.toFixed(0)}%</b><span class="note">"no change" guess: ${b.mapeNaive.toFixed(0)}%</span></div><div class="jt"><span class="note">What it shows</span><b class="num" style="font-size:24px">Not much</b><span class="note">with 15–26 murders a year, chance dominates</span></div></div>
    <h3>2. The building-permit slump, 2022–2025</h3><p class="note">Homes approved in new buildings fell from ${n0(p.obs[0])} in 2022 to ${n0(p.obs[3])} in 2025 (Statistik Austria; 2025 preliminary). The game's private building responds to the business climate and the housing shortage, not to interest rates. Replayed with its own drivers it stays at the 2022 level and misses the slump: interest rates jumped from 0% to 4% and building costs rose sharply.</p>
    <div class="fig" id="btPerm" style="height:220px"></div>
    <div class="jtiles"><div class="jt"><span class="note">Average error 2023–25</span><b class="num">${p.mape.toFixed(0)}%</b><span class="note">the model fails this test</span></div><div class="jt"><span class="note">What the game does about it</span><b class="num" style="font-size:22px">Starts at the low</b><span class="note">private building begins at about ${n0(ASSUME.privPermits.v)} homes a year and does not recover by itself when rates fall</span></div></div>
    <h3>3. The 2026 fare rise</h3><p class="note">The annual pass went from €365 to €467 in January 2026. The game's fare law implies about 2% fewer riders from such a rise. Its forecast for 2026: about ${n0(f.pred)} million passengers, against ${n0(f.noRise)} million without the rise. Wiener Linien publishes the real 2026 figure in early 2027; this check will then be filled in. So far, season tickets saw a wave of cancellations in November 2025 but recovered quickly with new subscriptions.</p>
    <div class="fig" id="btFare" style="height:200px"></div>
    <p class="note">Sources: ${srcA('permits')}, ${srcA('permitsSA')}, ${srcA('wlBilanz')}, ${srcA('fares2026')}.</p>`);
}
function migPanel() {
  const O = S.oc; if (!O) return '';
  const d = distribution(S), comm = (S.reg.commuters ?? 300000) + O.commAdd;
  const sg = v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(2) + '%';
  return xSec('Who moves in, who moves out', `<p class="note">Vienna is growing: about 22,500 more people in 2024, almost all through moves from abroad and the rest of Austria. Here each income group also reacts to what your laws, plan and levies are worth to it: groups that gain move in or stay, groups that lose leave a little faster, often to the suburbs in Lower Austria. Some leavers keep their Vienna job and commute in.</p>
    <div class="jtiles"><div class="jt"><span class="note">Moving because of your policies</span><b class="num">${O.migYr >= 0 ? '+' : '−'}${n0(Math.abs(O.migYr))}</b><span class="note">people a year (${O.migYr >= 0 ? 'net in' : 'net out'})</span></div><div class="jt"><span class="note">Households gained or lost</span><b class="num">${O.leftUnits <= 0 ? '+' : '−'}${n0(Math.abs(O.leftUnits))}</b><span class="note">since 2027</span></div><div class="jt"><span class="note">Commuters into Vienna</span><b class="num">${n0(comm)}</b><span class="note">${n0(O.commAdd)} are former residents</span></div></div>
    <div class="tblw"><table class="jlev"><thead><tr><th>Income group</th><th class="r">Net gain from policy</th><th class="r">Moving out (+) or in (−) a year</th><th class="r">Households now vs 2027</th></tr></thead><tbody>${d.map((g, i) => `<tr><td>${esc(g.name)}</td><td class="r ${g.netPct < 0 ? 'neg' : 'pos'}">${sg(g.netPct)}</td><td class="r">${sg(O.migG[i] * 100)}</td><td class="r">${O.u[i] >= 1 ? '+' : '−'}${Math.abs((O.u[i] - 1) * 100).toFixed(2)}%</td></tr>`).join('')}</tbody></table></div>
    <p class="note">Net gain is the yearly value of your laws, programmes and levies as a share of each group's income (Taxes page). How strongly people react is a model assumption, tested under Scenarios. Moves in add to housing demand.</p>`);
}
function deliverPanel() {
  const O = S.oc; if (!O) return '';
  const D = S.d || {};
  return xSec('Can the city deliver?', `<p class="note">Money is not the only limit. A plan also needs people to issue permits, building materials, installers and city staff. Push faster than they can follow and projects wait or cost more.</p>
    <div class="jtiles"><div class="jt"><span class="note">Building permit, filing to permit</span><b class="num">${n0(O.revDays)} days</b><span class="note">start: about 120 days (assumption)${O.revWait > 0 ? ` · public homes wait ${O.revWait} extra quarter${O.revWait > 1 ? 's' : ''}` : ''}</span></div>
    <div class="jt"><span class="note">Building prices from extra demand</span><b class="num">+${pct((O.mat - 1) * 100, 1)}</b><span class="note">about €12B of building a year in Vienna (assumption)</span></div>
    <div class="jt"><span class="note">Paid for, waiting for installers</span><b class="num">${n0(O.instWait)} MW</b><span class="note">batteries, solar, renovation · trades install ≈${n0(O.instCap * 4)} MW a year</span></div>
    <div class="jt"><span class="note">Homes paid for but stalled</span><b class="num">${n0(D.stalled || 0)}</b><span class="note">not enough construction workers</span></div>
    <div class="jt"><span class="note">Department workload</span><b class="num">${pct(S.capUse || 0, 0)}</b><span class="note">of what staff can absorb; hiring grows it ${pct((O.hire - 1) * 100, 0)} since 2027</span></div></div>
    <p class="note">Train planners to speed permits, energy-trades workers to clear the installer queue, construction apprentices for building. Raising city pay and slack in the job market make hiring easier. Permit times, installer capacity and the price response are model assumptions.</p>`);
}
function landlordPanel() {
  const O = S.oc; if (!O) return '';
  return xSec('How landlords respond', `<p class="note">Rent rules change what owners do. Most old buildings (Altbau) and all council and co-op flats have regulated rents; the federal rent brake caps their rises at 1% in 2026 and 2% in 2027. When allowed rents rise more slowly than costs, more buildings lose money, repairs slip, some owners keep flats empty or sell them as owner-occupied flats, and buildings get cheaper to buy. San Francisco's 1994 rent-control expansion cut rental supply in covered buildings by 15% (Diamond, McQuade and Qian, 2019); the model uses smaller effects.</p>
    <div class="jtiles"><div class="jt"><span class="note">Regulated flats in loss-making buildings</span><b class="num">${pct(O.distress * 100, 0)}</b><span class="note">start: about 5% (assumption)</span></div>
    <div class="jt"><span class="note">Costs vs allowed rents</span><b class="num">${O.gap >= 0 ? '+' : '−'}${Math.abs(O.gap).toFixed(1)} pts</b><span class="note">a year, cost growth minus allowed rent growth</span></div>
    <div class="jt"><span class="note">Extra flats kept off the market</span><b class="num">${n0(O.whExtra)}</b><span class="note">${S.taxNow && S.taxNow.vacBack ? `the vacancy levy brings back about ${n0(S.taxNow.vacBack)}` : 'a vacancy levy would bring some back'}</span></div>
    <div class="jt"><span class="note">Flats lost to decay</span><b class="num">${n0(O.abandoned)}</b><span class="note">when owners stop repairs</span></div>
    <div class="jt"><span class="note">Filed early before new rules</span><b class="num">${n0(S.ex ? S.ex.rushTot : 0)}</b><span class="note">homes${S.ex && S.ex.repaid > 1 ? `; ${n0(S.ex.repaid)} fewer later after a law failed` : ' rushed in while a law waited in the Nationalrat'}</span></div>
    <div class="jt"><span class="note">Price of buying a building</span><b class="num">${O.acqMul < 1 ? '−' : ''}${pct((1 - O.acqMul) * 100, 0)}</b><span class="note">below normal; cheaper for the city to buy</span></div></div>
    <p class="note">People react to announcements, not only to laws in force: while a stricter rent law waits in the Nationalrat, owners already start emptying and selling flats, and developers file plans early. Public ownership takes buildings out of this loop; audits and a vacancy levy cut empty flats.</p>`);
}
function avoidPanel() {
  const O = S.oc; if (!O) return '';
  return xSec('How taxpayers respond over time', `<p class="note">The money shown on this page already includes how much wealth and payroll are reported at the new rates. Avoidance keeps growing for about two years after a rise: moving assets, booking pay elsewhere, firms moving to Lower Austria. After California raised top rates in 2012, 45% of the expected windfall was gone in the first year and 61% within two (Rauh and Shyu, 2024). Audits slow this down.</p>
    <div class="jtiles"><div class="jt"><span class="note">Money lost to growing avoidance</span><b class="num">${bn(O.lostB)}</b><span class="note">a year, on top of the immediate response</span></div><div class="jt"><span class="note">Wealth and inheritance tax lost</span><b class="num">${pct(O.av.top * 100, 1)}</b><span class="note">of what would be paid</span></div><div class="jt"><span class="note">Payroll levies lost</span><b class="num">${pct(O.av.corp * 100, 1)}</b><span class="note">of what employers would pay</span></div></div>`);
}
// ---------- land: where public homes can go ----------
const SITE_KIND = { approved: 'Approved', asright: 'Zoned; city buys land', fast: 'City land · ≈1 quarter', nycha: 'Tenants consulted · ≈2 quarters', full: 'Zoning plan + City Council vote · ≈4 quarters' };
function siteState(x, st) {
  if (st.st === 'ok') return st.used >= x.homes - 1 ? ['Full', 'tag'] : ['Approved', 'tag good'];
  if (st.st === 'review') return [`In review, decision ${qLabel({ q: ((S.q - 1 + st.q - S.t) % 4) + 1, year: S.year + Math.floor((S.q - 1 + st.q - S.t) / 4) })}`, 'tag warn'];
  if (st.st === 'appeal') return ['Revised plan in review', 'tag warn'];
  if (st.st === 'no') return ['Rejected', 'tag bad'];
  return ['Not proposed', 'tag'];
}
function sitesTable(compact) {
  const L = S.ld; if (!L) return '';
  const cap = sitesCap(S), lock = S.lost;
  const rows = SITES.map(x => { const st = L.sites[x.id], [lab, cls] = siteState(x, st), left = Math.max(0, x.homes - st.used);
    const ch = st.st === 'idle' ? Math.round(siteChance(S, x, st) * 100) : null;
    let act = '';
    if (!lock && st.st === 'idle') act = `<button class="btn" data-site="${x.id}">Propose</button>${x.kind === 'full' || x.kind === 'nycha' ? ` <button class="btn" data-site="${x.id}" data-inv="1" title="Schools, parks, trams and repairs for the neighbourhood, about €15,000 per home">+ district package ${bn(x.homes * 15000 / 1e9)}</button>` : ''}`;
    else if (!lock && st.st === 'no' && !st.appealed && x.kind !== 'nycha') act = `<button class="btn" data-site="${x.id}">Bring back a revised plan</button>`;
    return `<tr><td><b>${esc(x.name)}</b>${compact ? '' : `<br><span class="note">${esc(x.note)}</span>`}</td><td class="r">${n0(left)}${st.used > 0 ? `<br><span class="note">${n0(st.used)} started</span>` : ''}</td><td>${esc(SITE_KIND[x.kind])}${x.extra ? `<br><span class="note">+€${k1(x.extra)} per home</span>` : ''}</td><td><span class="${cls}">${esc(lab)}</span>${ch != null ? `<br><span class="note">≈${ch}% chance if proposed</span>` : ''}</td><td class="r">${act}</td></tr>`; }).join('');
  return `<div class="jtiles"><div class="jt"><span class="note">Approved, not yet used</span><b class="num">${n0(cap.ok)}</b><span class="note">homes</span></div><div class="jt"><span class="note">In review</span><b class="num">${n0(cap.rev)}</b><span class="note">homes</span></div><div class="jt"><span class="note">Budget with no site</span><b class="num">${pct((1 - (L.useShare ?? 1)) * 100, 0)}</b><span class="note">last quarter</span></div></div>
    <div class="tblw"><table class="jlev sites"><thead><tr><th>Site</th><th class="r">Homes left</th><th>How it is approved</th><th>Status</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-tp]'); if (!b || !S) return; e.preventDefault(); if (tpPropose(S, b.dataset.tp)) { changed(); render(); } });
document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[data-goto]'); if (!a || !S) return; e.preventDefault(); tab = a.dataset.goto; render(); const el = document.getElementById(a.getAttribute('href').slice(1)); if (el) el.scrollIntoView({ block: 'start' }); else window.scrollTo({ top: 0 }); });
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-site]'); if (!b || !S) return; e.preventDefault(); if (proposeSite(S, b.dataset.site, b.dataset.inv === '1')) { changed(); render(); } });
function sitesPanel() {
  if (!S.ld) return '';
  return xSec('Where to build', `<p class="note">Money builds nothing without land. Public homes go to approved sites, cheapest first. Land the city already owns through wohnfonds_wien goes through its land board in a few months. Extra floors on council estates need the tenants on board. New quarters need a zoning plan that the City Council votes on, after the district council has commented; a rejected plan can come back in a revised form.</p>${sitesTable(false)}
    <p class="note">Capacities, land prices and approval chances are model estimates for Vienna's development areas and city land. Source for the zoning rule: ${srcA('widmung')}.</p>`);
}
// ---------- roads, schools, hospitals, floods ----------
function roadPanel() {
  const R = S.rd; if (!R) return '';
  return xSec('Cars, parking and tolls', `<p class="note">Since March 2022 the whole city is a short-term parking zone; residents pay €13 a month for a permit (2026). There is no road toll. A car-free 1st district needs the federal road law to allow camera checks; a city toll would need federal law and would anger Lower Austria's commuters. Change it under Laws → Cars and parking.</p>
    <div class="jtiles"><div class="jt"><span class="note">City toll</span><b class="num">${R.toll ? '€' + R.toll + ' a day' : 'None'}</b><span class="note">${R.susp > 0 ? 'paused by a court' : S.pol.road === 'r1' ? 'car-free 1st district in force' : 'for cars entering Vienna'}</span></div><div class="jt"><span class="note">Car trips a day (index)</span><b class="num">${n0(R.veh)}</b><span class="note">600,000 at the start (model index)</span></div><div class="jt"><span class="note">Toll money for transit</span><b class="num">${bn(R.rev)}</b><span class="note">a year</span></div><div class="jt"><span class="note">Traffic speeds vs 2026</span><b class="num">${R.speed >= 1 ? '+' : '−'}${pct(Math.abs(R.speed - 1) * 100, 0)}</b><span class="note">morning rush</span></div></div>
    <p class="note">How strongly traffic reacts to a toll follows the first years in Stockholm and London; the size of the effects in Vienna is our estimate. Source: ${srcA('parkpickerl')}.</p>`);
}
function schoolPanel() {
  const C = S.sc; if (!C) return '';
  return xSec('Schools', `<p class="note">The city builds and runs the buildings of compulsory schools; teachers are federal staff. Many children arrive in Vienna during the school year, and several school projects were postponed in 2026 to save money. Here the share of schools with enough classrooms and support staff (social workers, psychologists, German-language support) rises with new places and new staff. Change it under Laws → Schools and Plan → New school places.</p>
    <div class="jtiles"><div class="jt"><span class="note">Schools with enough rooms and staff</span><b class="num">${pct(C.comp, 0)}</b><span class="note">70% at the start (estimate)</span></div><div class="jt"><span class="note">Support staff hired</span><b class="num">${n0(C.hired)}</b><span class="note">of about ${n0(SC0.tNeed)} needed · ${bn(C.cost)} a year</span></div><div class="jt"><span class="note">New school places opened</span><b class="num">${n0(C.seats)}</b><span class="note">${n0(C.newKids)} more pupils from new homes</span></div></div>
    <p class="note">The starting share, the staff and places needed and the cost per place are our estimates; the model does not measure what pupils learn.</p>`);
}
function hospPanel() {
  const H = S.hp; if (!H || !H.total) return '';
  return xSec('Hospital beds', `<p class="note">The city's Health Association (WIGEV) runs most of Vienna's hospital beds. They sit in a few districts: the AKH in the 9th, Klinik Favoriten, Ottakring, Hietzing, Floridsdorf and Donaustadt. About one in five patients comes from outside Vienna. Nurses are short, and some beds are closed for lack of staff. New beds go to the area with the fewest.</p>
    <div class="jtiles"><div class="jt"><span class="note">Beds per 1,000, citywide</span><b class="num">${(H.total / S.pop * 1000).toFixed(2)}</b><span class="note">${n0(H.total)} beds (model)</span></div><div class="jt"><span class="note">Fewest beds</span><b class="num">${esc(BSHORT[H.worst])}</b><span class="note">${pct((H.worstRatio || 1) * 100, 0)} of what its people need</span></div><div class="jt"><span class="note">Beds short</span><b class="num">${n0(H.short || 0)}</b><span class="note">in under-served areas · ${n0(H.closed)} closed since 2027</span></div></div>
    <p class="note">${BOROUGHS.map(b => `${esc(BSHORT[b.id])} ${(H.beds[b.id] / S.bor.find(x => x.id === b.id).pop * 1000).toFixed(1)}`).join(' · ')} beds per 1,000. The split by area, the cost per bed and the effect on health are our estimates.</p>`);
}
function seaPanel() {
  const F = S.fl; if (!F) return '';
  return xSec('Rivers and heavy rain', `<p class="note">The New Danube relief channel (built 1972–88) protects Vienna from Danube floods of up to 14,000 m³ a second. The growing risk is heavy rain: storm Boris flooded the Wien river valley in September 2024. Warmer air holds more water, so cloudbursts get stronger. Here flood exposure rises about 1% a year (model assumption); flood and sewer work lowers the damage.</p>
    <div class="jtiles"><div class="jt"><span class="note">Flood exposure</span><b class="num">${pct((F.exp - 1) * 100, 0)} worse</b><span class="note">than in 2027</span></div><div class="jt"><span class="note">Extra protection built</span><b class="num">${pct((S.clim ? S.clim.protect : 0) * 100, 0)}</b><span class="note">of what the plan could add</span></div><div class="jt"><span class="note">Repairs this year</span><b class="num">${bn(S.clim ? S.clim.floodLoss || 0 : 0)}</b><span class="note">after storms and floods</span></div></div>`);
}
function auditPanel() {
  const a = auditChecks();
  return xSec('Does the model count anything twice?', `<p class="note">Several parts of the model act on the same thing: the rich can report less, avoid tax over time or move away; people move both because a policy pays them and because it is popular. Each check below switches channels off one at a time, then compares the combined effect with outside evidence. These numbers are computed live from the current model.</p>
    <div class="tblw"><table class="jlev audit"><thead><tr><th>Check</th><th>Model</th><th>Evidence</th><th>Result</th></tr></thead><tbody>${a.map(x => `<tr><td><b>${esc(x.t)}</b><br><span class="note">${esc(x.note)}</span></td><td>${esc(x.model)}</td><td>${esc(x.ev)}</td><td><span class="${x.ok === true ? 'tag good' : x.ok === false ? 'tag bad' : 'tag'}">${x.ok === true ? 'Within range' : x.ok === false ? 'Out of range' : 'No benchmark'}</span></td></tr>`).join('')}</tbody></table></div>`);
}
// ---------- the year at the Rathaus ----------
const CAL = [
  { q: 1, h: 'January to March', it: ['1 Jan: the budget year starts', 'Wiener Wohnen decides spring rents', 'Federal laws can pass in the Nationalrat'] },
  { q: 2, h: 'April to June', it: ['1 Apr: new regulated rents apply', 'June: the City Council votes on last year\'s accounts', 'Spring 2030: City Council election'] },
  { q: 3, h: 'July to September', it: ['Summer break in the Nationalrat', '1 Jul: higher overnight tax (2026, 2027)', 'Heat-wave season'] },
  { q: 4, h: 'October to December', it: ['Autumn: civil-service pay deal', 'November: draft budget; talks with NEOS', 'December: the City Council votes on the budget; federal budget and work programme settled'] },
];
function calStatus() {
  const g = rgbOf(S), out = [];
  if (S.pol.housing === 'h0' || S.pol.housing === 'h1') out.push(`Council-housing rents: ${S.pol.housing === 'h1' ? 'frozen' : 'rising with the legal cap'} now; you want ${g.want === 'h1' ? 'a freeze' : 'rises with the cap'}${g.want === 'h1' ? ` (holds about ${Math.round(rgbChance(S) * 100)} times in 100 next spring)` : ''}.`);
  const np = Object.keys(S.pending || {}).length + (S.taxPending ? 1 : 0);
  if (np) out.push(`Federal level: ${np} request${np > 1 ? 's' : ''} waiting; the Nationalrat majority is ${albanyNow()}.`);
  if (S.bud && S.bud.fy) out.push(`City budget ${S.bud.fy}: ${S.bud.deal === 'full' ? 'NEOS and the districts got their list' : S.bud.deal === 'none' ? 'you held the line against NEOS' : 'a halfway deal with NEOS'}${S.bud.cost ? ` (${bn(S.bud.cost)})` : ''}.`);
  return out;
}
function calHTML(compact) {
  return `<div class="cal${compact ? ' cal-c' : ''}" aria-label="The year at the Rathaus">${CAL.map(c => `<div class="calq${c.q === S.q ? ' now' : ''}"><b>Q${c.q} ${S.year}${c.q === S.q ? ' · now' : ''}</b><span class="note">${c.h}</span><ul>${c.it.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>`).join('')}</div>${calStatus().length ? `<ul class="list calst">${calStatus().map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}`;
}
function calPanel() { return xSec('The year at the Rathaus', `<p class="note">The city and the federal state each work to a fixed calendar. The budget year is the calendar year: the draft comes in November and the City Council votes in December, after talks with the coalition partner NEOS. Federal laws pass in the Nationalrat, mostly outside the summer break. Source: ${srcA('budgetCal')}.</p>${calHTML(false)}`); }

// ---------- council-housing rents ----------
function rgbPanel() {
  const g = rgbOf(S); if (!['h0', 'h1'].includes(S.pol.housing)) return '';
  const hist = [{ y: 2025, r: '0% (federal rent stop)', real: 1 }, { y: 2026, r: '1% (federal cap)', real: 1 }].concat(g.log.map(x => ({ y: x.y, r: x.r === 0 ? '0% (freeze)' : x.r + '% (legal maximum)' })));
  return xSec('Council-housing rents (Wiener Wohnen)', `<p class="note">Wiener Wohnen is the city's own landlord for about 220,000 flats. Their rents follow the federal reference rent, and each spring the city decides whether to raise them as far as the federal rent brake allows (2% in 2027) or to freeze them. A freeze costs Wiener Wohnen rent it needs for repairs, and NEOS make it harder each year.</p>
    <div class="jtiles"><div class="jt"><span class="note">Rents now</span><b class="num">${S.pol.housing === 'h1' ? '0%' : '+' + rentCap(S.year) + '%'}</b><span class="note">${S.pol.housing === 'h1' ? 'freeze in force' : 'legal maximum this year'}</span></div><div class="jt"><span class="note">You want</span><b class="num">${g.want === 'h1' ? 'Freeze' : 'Rise'}</b><span class="note">change it on the rent law above</span></div><div class="jt"><span class="note">Chance a freeze holds next spring</span><b class="num">${Math.round(rgbChance(S) * 100)}%</b><span class="note">${g.frz} year${g.frz === 1 ? '' : 's'} of freeze so far</span></div></div>
    <div class="tblw"><table class="jlev"><thead><tr><th>Spring</th><th class="r">Rent change from April</th></tr></thead><tbody>${hist.map(h => `<tr><td>${h.y}${h.real ? ' (real)' : ''}</td><td class="r">${esc(h.r)}</td></tr>`).join('')}</tbody></table></div>
    <p class="note">Sources: ${srcA('rentBrake')}, ${srcA('richtwert')}.</p>`);
}

// ---------- short-term rentals ----------
function officePanel() {
  const O = S.of; if (!O) return '';
  return xSec('Flats rented to tourists', `<p class="note">Since July 2024 whole flats may be rented to tourists for at most 90 days a year without a permit, and not at all in residential zones. Many listings still run. Here a full ban returns about 3,000 flats a year to long-term tenants after a two-year lag, until only hotel-like units remain; stronger enforcement returns about a third of that. The number of listings is a model estimate.</p>
    <div class="jtiles"><div class="jt"><span class="note">Whole flats listed for tourists</span><b class="num">${n0(O.listNow ?? OF0.list)}</b><span class="note">${n0(OF0.list)} at the start (estimate)</span></div><div class="jt"><span class="note">Back with long-term tenants</span><b class="num">${n0(O.convDone)}</b><span class="note">${n0(O.conv.reduce((a, x) => a + x.n, 0))} more on the way</span></div><div class="jt"><span class="note">Rule now</span><b class="num" style="font-size:22px">${esc(optOf(S, 'office').name)}</b><span class="note">Laws → Short-term rentals</span></div></div>
    <div class="fig" id="offFig" style="height:200px"></div>
    <p class="note">Source: ${srcA('airbnb')}.</p>`);
}

// ---------- empty shops and displacement ----------
function shopsPanel() {
  const B = S.sb; if (!B) return '';
  const X = S.cx, disp = X ? X.dispYr || 0 : 0;
  const zon = S.pol.antidisp === 'ad1' || S.pol.antidisp === 'ad2';
  return xSec('Empty shops and displacement', `<p class="note">Empty ground-floor shops are a problem on many shopping streets outside the centre. Here empty shops rise with commercial rents, closures and unemployment. New U-Bahn stations, trees and parks make neighbourhoods better, which also raises nearby rents and pushes some long-time tenants out; the subsidised-housing zoning keeps two-thirds of new homes on rezoned land at capped rents.</p>
    <div class="jtiles"><div class="jt"><span class="note">Empty shops, citywide</span><b class="num">${pct(B.city)}</b><span class="note">about 6.5% at the start (estimate)</span></div><div class="jt"><span class="note">Households displaced this year</span><b class="num">${n0(disp)}</b><span class="note">by rising rents and evictions</span></div><div class="jt"><span class="note">Subsidised-housing zoning</span><b class="num">${zon ? 'In force' : 'Scrapped'}</b><span class="note">${S.pol.antidisp === 'ad2' ? 'with a land fund' : 'two-thirds subsidised on rezoned land'}</span></div></div>
    <div class="tblw"><table class="jlev"><thead><tr><th>Area</th><th class="r">Empty shops at the start (estimate)</th><th class="r">Now</th></tr></thead><tbody>${Object.keys(SB0).map(b => `<tr><td>${esc(BSHORT[b])}</td><td class="r">${pct(SB0[b])}</td><td class="r">${pct(B.bor[b])}</td></tr>`).join('')}</tbody></table></div>
    <p class="note">Source for the zoning rule: ${srcA('widmung')}. Shop vacancy by area and the size of the "green gentrification" effect are model assumptions.</p>`);
}

// ---------- the federal level: money and disputes ----------
function fedPanel() {
  const F = fedOf(S), aid = S.b.revParts ? S.b.revParts['Federal grants for specific tasks'] : FED0.aid;
  const seen = Object.keys(F.seen).map(id => FED_THREATS.find(x => x.id === id)).filter(Boolean);
  return xSec('Money from the federal level', `<p class="note">Most of Vienna's money comes from the federal state: its share of income tax, VAT and other shared taxes (about €9B) plus grants for hospitals, schools, care and half of U-Bahn construction (about €1.5B, model estimate). Disputes are common: over the Stability Pact deficit path, patients from Lower Austria, conditions on integration money and the city buying up buildings. You can take a dispute to the Constitutional Court, refuse and pay, or give in.</p>
    <div class="jtiles"><div class="jt"><span class="note">Federal grants this year</span><b class="num">${bn(aid)}</b><span class="note">for specific tasks</span></div><div class="jt"><span class="note">Frozen or withheld</span><b class="num">${bn(F.held)}</b><span class="note">a year</span></div><div class="jt"><span class="note">Court cases</span><b class="num">${F.cases.length} open</b><span class="note">${F.won} won so far</span></div></div>
    ${seen.length ? `<ul class="list">${seen.map(x => `<li>${esc(x.t)} (${esc(qLabelT(F.seen[x.id]))})</li>`).join('')}</ul>` : '<p class="note">No disputes with the federal level yet in this game.</p>'}
    <p class="note">${F.after28 ? 'The 2029 Nationalrat election has been decided in this game.' : 'The Nationalrat election due in autumn 2029 may change how the federal government treats Vienna; the game treats either direction as equally likely.'} Sources: ${srcA('ertragsanteile')}, ${srcA('stabpakt')}.</p>`);
}
function qLabelT(t) { return `Q${(t % 4) + 1} ${2027 + Math.floor(t / 4)}`; }

// ---------- food, new lines, homelessness, energy levers ----------
const qg = (k, lab) => `<button type="button" class="qm" data-help="g:${k}" aria-label="What is ${esc(lab || 'this')}?">?</button>`;
function foodPanel() {
  const F = S.f, N = S.snap || {}, amt = SNAP0.benefitsB * SNAP0.share;
  const pipe = (F.storePipe || []).slice().sort((a, b) => a.q - b.q);
  const nextStore = pipe.length ? tLab(pipe[0].q) : null;
  const snapTxt = !N.asked ? `"Sozialhilfe NEU", the federal framework law for minimum income, took effect on 1 January 2027. Vienna must write it into its own law this year; applied as written it would cut about ${bn(amt)} a year, mostly from newcomers and large families.`
    : N.cutShare === 0 ? 'Vienna tops up from its own money: minimum-income households get what they got before.'
    : N.cutShare < SNAP0.share ? `Families with children are protected; single adults in the integration phase get less. The city saves ${bn(-N.paid)} a year.`
    : `The new lower rates apply in full. The city saves ${bn(-N.paid)} a year; more households cannot afford food and rent.`;
  return xSec('Food', `<p class="note">Food in Vienna is sold by supermarkets, markets and shops. The city's levers are money, its 17 permanent markets and the safety net: minimum income, social markets and free meals at all-day schools.</p>
    <div class="jtiles">
      <div class="jt"><span class="note">Cannot afford a proper meal every other day</span><b class="num">${pct(F.insec * 100, 1)}</b><span class="note">of Viennese; ${pct(INSEC0 * 100, 1)} at the start (estimate)</span></div>
      <div class="jt"><span class="note">On minimum income</span><b class="num">≈147,000</b><span class="note">people on average in 2025 (7.2% of Viennese); €1.14B spent</span></div>
      <div class="jt"><span class="note">City grocery halls open</span><b class="num">${n0(F.stores)}</b><span class="note">${nextStore ? 'next one ' + nextStore : 'law: ' + esc(optOf(S, 'food').name)}</span></div>
    </div>
    <div class="grid g2">
      <div class="card"><h3>Minimum income ${qg('snap', 'minimum income')}</h3><p>${esc(snapTxt)}</p><p class="note">Sources: ${srcA('shPlan')}, ${srcA('ms2025')}, ${srcA('wmsCost')}.</p></div>
      <div class="card"><h3>Social markets and food banks ${qg('cfc', 'social markets')}</h3>${progSliders('food', 'pgi')}<p class="note">Most are run by charities today; the city can fund more.</p></div>
      <div class="card"><h3>Meals at school and kindergarten</h3><p>Lunch is free at Vienna's all-day public compulsory schools. Kindergarten is free apart from meals, whose price rose in 2026. Free meals reach children whose families would otherwise skip them.</p></div>
      <div class="card"><h3>The wholesale market ${qg('hunts', 'the wholesale market')}</h3><p>Much of the city's fresh produce passes through the Großmarkt Wien in Inzersdorf. Extra city money for cold storage and logistics keeps food moving when storms or heat disrupt supply.</p><p class="note">Now: ${bn(S.plan.cap.hunts || 0)} a year extra. <a class="lk" href="#dx-cap-hunts" data-goto="decide">Change on Decisions</a></p></div>
    </div>`);
}
function newLinesPanel() {
  const T = tpOf(S);
  const st = x => { const P = T.st[x.id]; if (!P) return '<span class="note">Not proposed</span>'; if (P.st === 'asked') return `<span class="tag warn">Waiting for ${x.who === 'mta' ? 'the federal government' : 'the City Council'}</span>`; if (P.st === 'refused') return '<span class="tag red">Turned down</span>'; if (P.st === 'open') return `<span class="tag good">${x.study ? 'Study done' : 'Open'}</span>`; const y = tpOpenYear(S, x); return `<span class="tag">${x.study ? 'Study' : 'Building'}: ${x.study ? 'done' : 'opens'} ${y}${y > 2031 ? ' (after this plan)' : ''}</span>`; };
  return xSec('New lines and routes', `<p class="note">The city owns Wiener Linien, so trams and buses are its own decision. U-Bahn lines are paid half by the federal state, and the S-Bahn runs on federal ÖBB tracks, so those need the federal government. New rail lines take far longer than one term. ${qg('newlines', 'why new lines take so long')}</p>
    <div class="tblw"><table class="jlev"><thead><tr><th>Project</th><th>Decides</th><th class="r">City pays</th><th>Status</th><th></th></tr></thead><tbody>
    ${TPROJ.map(x => `<tr><td><b>${esc(x.name)}</b> <button type="button" class="qm" data-help="tp.${x.id}" aria-label="About ${esc(x.name)}">?</button></td><td>${x.who === 'mta' ? 'City and federal government' : 'City and City Council'}</td><td class="r">${bn(x.city)}</td><td>${st(x)}</td><td>${!T.st[x.id] && !S.lost ? `<button class="btn" data-tp="${x.id}">Propose</button>` : ''}</td></tr>`).join('')}
    </tbody></table></div>
    <h3>Already underway</h3><ul class="list">${TP_BASE.map(x => `<li><b>${esc(x.name)}.</b> ${esc(x.d)}</li>`).join('')}</ul>
    <div class="grid g2" style="margin-top:12px">
      <div class="card"><h3>Street space</h3><p>Law now: <b>${esc(optOf(S, 'streets').name)}</b>. Tram priority and cycle routes need no new tracks and can be built within months, so they are the fastest way to speed up trips. ${S.tp && S.tp.streets ? `Trips in the outer districts are about ${pct(S.tp.streets * 100, 1)} faster so far.` : ''}</p><p class="note"><a class="lk" href="#dx-law-streets" data-goto="decide">Change on Decisions</a></p></div>
      <div class="card"><h3>WienMobil bikes and sharing</h3>${progSliders('transit', 'pgi')}${S.pg && S.pg.ferry > 1.05 ? `<p class="note">Now about ${S.pg.ferry.toFixed(1)}M bike rentals a year.</p>` : ''}</div>
    </div>
    <p class="note">Sources: ${srcA('u2u5')}, ${srcA('u2u5cost')}.</p>`);
}
function socialPanel() {
  const H = S.h, G = progOf(S), h0 = S.hist[0];
  return xSec('Homelessness and the safety net', `<p class="note">The city's social fund (FSW) runs about 4,630 places and 2,440 supported flats for homeless people all year, adds about 1,000 winter places, and supported more than 7,000 people a day in 2025. Not everyone qualifies: many homeless EU citizens get only winter shelter. The city decides how many people it keeps from losing their homes, how fast they move into a flat, and how it reaches those sleeping outside. ${qg('shelter', 'homeless services')}</p>
    <div class="jtiles">
      <div class="jt"><span class="note">In homeless services</span><b class="num">${n0(H.shelter)}</b><span class="note">${n0(h0.shelter)} at the start</span></div>
      <div class="jt"><span class="note">Sleeping rough ${qg('street', 'rough sleeping')}</span><b class="num">${n0(H.street)}</b><span class="note">${n0(h0.street)} at the start (estimate)</span></div>
      <div class="jt"><span class="note">Housing First flats opened</span><b class="num">${n0(G.suppDone)}</b><span class="note">${G.suppPipe.length ? n0(G.suppPipe.reduce((a, x) => a + x.n, 0)) + ' on the way' : 'none in the pipeline'}</span></div>
      <div class="jt"><span class="note">Extra low-threshold beds</span><b class="num">${n0(G.beds)}</b><span class="note">on top of today's places</span></div>
    </div>
    <div class="grid g2">
      <div class="card"><h3>Housing allowance ${qg('vouchers', 'the housing allowance')}</h3><p>Law now: <b>${esc(optOf(S, 'vouchers').name)}</b>.</p><p class="note">The allowance keeps low-income tenants in their flats. <a class="lk" href="#dx-law-vouchers" data-goto="decide">Change on Decisions</a></p>
        <h3 style="margin-top:12px">People in homeless services</h3><div class="fig sm" id="socFig"></div></div>
      <div class="card"><h3>Programmes you can fund</h3>${progSliders('social', 'pgi')}</div>
    </div>
    <p class="note">Sources: ${srcA('fsw')}, ${srcA('wwhDaily')}, ${srcA('winter')}.</p>`);
}
function energyLeversPanel() {
  const cap = id => S.plan.cap[id] || 0;
  const row = (name, now, href, key) => `<tr><td>${esc(name)}${key ? ' ' + qg(key, name) : ''}</td><td class="r">${esc(now)}</td><td><a class="lk" href="#${href}" data-goto="decide">Change</a></td></tr>`;
  return xSec('What the city can do about energy', `<p class="note">Vienna owns its energy company: Wien Energie and Wiener Netze belong to the city through Wiener Stadtwerke. So the city sets more than most: prices and dividends, district heating, where gas leaves first, its own buildings and vehicles, and money for clean power and storage.</p>
    <div class="tblw"><table class="jlev"><thead><tr><th>Lever</th><th class="r">Now</th><th></th></tr></thead><tbody>
      ${row('Climate rules for buildings', optOf(S, 'carbon').name, 'dx-law-carbon', 'll97')}
      ${row('How Wien Energie is run', optOf(S, 'energy').name, 'dx-law-energy')}
      ${row('Cycling, trams and street space', optOf(S, 'streets').name, 'dx-law-streets')}
      ${row('Cars and parking', optOf(S, 'road').name, 'dx-law-road', 'roads')}
      ${row('Council housing off gas', bn(cap('nychahp')) + '/yr', 'dx-cap-nychahp', 'heatpump')}
      ${row('City buildings: heat pumps and solar', bn(cap('citybldg')) + '/yr', 'dx-cap-citybldg')}
      ${row('Building renovation', bn(cap('eff')) + '/yr', 'dx-cap-eff')}
      ${row('Rooftop solar', bn(cap('solar')) + '/yr', 'dx-cap-solar')}
      ${row('Battery storage', bn(cap('storage')) + '/yr', 'dx-cap-storage')}
      ${row('Wind farms', bn(cap('wind')) + '/yr', 'dx-cap-wind')}
      ${row('Electric buses and city fleet', bn(cap('fleet')) + '/yr', 'dx-cap-fleet')}
    </tbody></table></div>
    <div class="card" style="margin-top:12px"><h3>Chargers for electric cars</h3>${progSliders('climate', 'pgi')}</div>
    <p class="note">Sources: ${srcA('rausAusGas')}, ${srcA('ghg')}.</p>`);
}
function hirePanel() {
  const h = S.hr; if (!h) return '';
  return xSec('Hiring the people to do it', `<p class="note">The city employs about 63,500 people including the hospitals (model estimate); a few percent of posts are always empty while people retire and posts are filled. Every new programme needs staff first. Here about 6,000 city jobs come with each €1B of new programme spending (an assumption: the rest goes to contractors), and departments can add about 250 people a quarter beyond replacing those who leave. Empty posts slow everything the plan does.</p>
    <div class="jtiles"><div class="jt"><span class="note">City posts filled</span><b class="num">${n0(h.filled)}</b><span class="note">of ${n0(h.auth)} posts</span></div><div class="jt"><span class="note">Vacancy rate</span><b class="num">${pct((h.vac ?? 0.038) * 100)}</b><span class="note">3.8% at the start (estimate)</span></div><div class="jt"><span class="note">Jobs your new programmes need</span><b class="num">${n0(h.need || 0)}</b><span class="note">${(h.vac ?? 0) > 0.05 ? 'staffing is holding the plan back' : 'staffing keeps up'}</span></div>${h.save ? `<div class="jt"><span class="note">Hiring freeze saves</span><b class="num">${bn(h.save)}</b><span class="note">a year, for now</span></div>` : ''}</div>`);
}
// ---------- who supports you ----------
function opinionPanel() {
  if (!S.op) return '';
  const cell = (b, t) => { const g = OPGf().find(x => x.id === b + t); const now = groupShare(S, g), st = g.base; const d = now - st; return `<td class="r">${pct(now, 0)} <span class="note ${d < -0.5 ? 'neg' : d > 0.5 ? 'pos' : ''}">${d >= 0 ? '+' : '−'}${Math.abs(d).toFixed(0)}</span></td>`; };
  return xSec('Who votes for you', `<p class="note">In April 2025 the SPÖ won 39.4%, strongest in the big outer districts south of the centre and across the Danube, weaker in the inner districts and the villa districts of the west and north-west. Tenants lean towards the SPÖ more than owners. Here each group reacts to what touches it: tenants to rents, everyone to fees and parking charges, every area to its own crime, shops and new homes. City councillors watch their own districts, so these numbers move votes in the City Council too.</p>
    <div class="jtiles"><div class="jt"><span class="note">Projected SPÖ vote, April 2030</span><b class="num">${pct(voteShare(S))}</b><span class="note">39.4% in 2025; below about ${VWIN}% you lose office</span></div></div>
    <div class="tblw"><table class="jlev"><thead><tr><th>Area</th><th class="r">Tenants</th><th class="r">Owners</th><th class="r">Whole area</th></tr></thead><tbody>${OP_BOR.map(b => `<tr><td>${esc(BSHORT[b])}</td>${cell(b, 'r')}${cell(b, 'o')}<td class="r"><b>${pct(borSupport(S, b), 0)}</b></td></tr>`).join('')}</tbody></table></div>
    <p class="note">Small numbers show the change since the start of the game. Starting points: the 2025 result by district, grouped. The tenant–owner gap is a model assumption. Source: ${srcA('vote2025')}.</p>`);
}

// ---------- the federal level: parliament and government ----------
function albanyPanel() {
  const A = alOf(S), items = Object.keys(S.pending).map(l => ({ k: S.pending[l], n: optName2(l, S.pending[l]) })).concat(S.taxPending ? [{ k: S.taxPending.tx.commuter > S.tax.commuter ? 'commuter' : 'tax', n: 'Your tax package' }] : []);
  const word = v => v > 0.7 ? 'likely' : v > 0.45 ? 'possible' : v > 0.25 ? 'doubtful' : 'unlikely';
  return xSec('The federal level: Nationalrat and government', `<p class="note">Tenancy law, taxes, police, schools' teachers, asylum and most social-insurance rules are federal. Since March 2025 Austria is governed by ÖVP, SPÖ and NEOS under Chancellor Christian Stocker (ÖVP). Your own party sits in that government and is often willing; the ÖVP, and on taxes NEOS too, usually are not. A request becomes law only if the coalition agrees in the Nationalrat. If the government puts it in its autumn work programme, it usually passes. If the ÖVP holds out, it may offer a trade. The Nationalrat is due to be elected in autumn 2029.</p>
    <div class="jtiles"><div class="jt"><span class="note">Federal government</span><b class="num">${A.gov > 0.65 ? 'Warm' : A.gov > 0.45 ? 'Workable' : 'Cool'}</b><span class="note">${esc(A.govName === 'Chancellor Stocker' ? 'Chancellor Christian Stocker (ÖVP)' : A.govName)}</span></div><div class="jt"><span class="note">Nationalrat majority</span><b class="num">${A.leg > 0.75 ? 'Friendly' : A.leg > 0.5 ? 'Open' : 'Wary'}</b><span class="note">ÖVP, SPÖ and NEOS</span></div><div class="jt"><span class="note">Deals made with the government</span><b class="num">${A.deals}</b><span class="note">each costs you some support</span></div></div>
    ${items.length ? `<div class="tblw"><table class="jlev"><thead><tr><th>Waiting at the federal level</th><th class="r">Nationalrat</th><th class="r">Government</th></tr></thead><tbody>${items.map(x => { const p = alParts(S, x.k); return `<tr><td>${esc(x.n)}${A.inBud[x.k] ? ' <span class="tag good">in the work programme</span>' : ''}</td><td class="r">${word(p.L)}</td><td class="r">${word(p.G)}</td></tr>`; }).join('')}</tbody></table></div>` : '<p class="note">Nothing is waiting at the federal level. Laws and taxes marked "Needs federal law" go here.</p>'}
    <p class="note">How each side leans on each kind of request is a model assumption.</p>`);
}

// ---------- the news ----------
function newsPanel() {
  const N = S.news; if (!N) return '';
  return xSec('In the news', `<p class="note">Bad news travels faster than good. A messy launch or one viral video can cost more support than a year of steady progress earns, which is why rushing many programmes at once with too few staff is risky. Here a bad story costs about three times what a good one earns (a model assumption).</p>
    ${N.feed.length ? `<ul class="list">${N.feed.map(x => `<li><span class="${x.k === 'good' ? 'pos' : 'neg'}">${x.k === 'good' ? '▲' : '▼'}</span> ${esc(x.h)} <span class="note">(${esc(qLabelT(x.t))})</span></li>`).join('')}</ul>` : '<p class="note">No big stories yet.</p>'}`);
}

// ---------- Wiener Linien ----------
function mtaPanel() {
  const M = S.mta; if (!M) return '';
  return xSec('Wiener Linien', `<p class="note">The city owns Wiener Linien and sets the fares. In January 2026 the annual pass went from €365 to €467, and from 2027 it follows inflation (€483.10). 903 million passengers rode in 2025 and 1.34 million people held a season ticket. The city covers the operating loss and most investment; the federal state pays half of new U-Bahn lines. City levers: the fare law, the "Wiener Linien service" law and transit investment in the Plan.</p>
    <div class="jtiles"><div class="jt"><span class="note">Annual pass</span><b class="num">${S.pol.transit === 't2' ? 'Free' : S.pol.transit === 't1' ? '€365' : '€467'}</b><span class="note">${S.pol.transit === 't2' ? 'no fares at all' : 'single ticket €3.20'}</span></div><div class="jt"><span class="note">Passengers</span><b class="num">${n0(S.tr.rides)}M</b><span class="note">a year</span></div><div class="jt"><span class="note">Service lost to cuts</span><b class="num">${pct(M.cut * 100, 1)}</b><span class="note">of riders</span></div></div>
    <p class="note">Sources: ${srcA('wlBilanz')}, ${srcA('fares2026')}.</p>`);
}

// ---------- federal residence rules ----------
function icePanel() {
  const I = S.ice; if (!I) return '';
  const names = { constr: 'Construction', leis: 'Hotels, restaurants, culture', other: 'Cleaning and personal services', health: 'Health and care', retail: 'Retail', trans: 'Transport and logistics' };
  return xSec('Migration rules and the workforce', `<p class="note">About 36% of Viennese are foreign citizens, and people born abroad do much of the work in construction, hotels and restaurants, cleaning and care. Asylum, residence and work permits are federal. When federal rules tighten, for example by pausing family reunification, those sectors struggle to fill jobs. The game starts with the rules of late 2026; only changes from them move the economy.</p>
    <div class="jtiles"><div class="jt"><span class="note">Federal stance</span><b class="num">${I.fear > 0.75 ? 'Very strict' : I.fear > 0.55 ? 'Strict' : 'Easing'}</b><span class="note">${I.surge ? 'new restrictions just took effect' : 'no new restrictions right now'}</span></div></div>
    <div class="tblw"><table class="jlev"><thead><tr><th>Sector</th><th class="r">Workers born abroad (estimate)</th><th class="r">Jobs vs. late 2026</th></tr></thead><tbody>${Object.keys(ICE_SH).map(k => `<tr><td>${names[k]}</td><td class="r">${pct(ICE_SH[k] * 100, 0)}</td><td class="r ${(I.m[k] || 1) < 1 ? 'neg' : 'pos'}">${(((I.m[k] || 1) - 1) * 100 >= 0 ? '+' : '−') + Math.abs(((I.m[k] || 1) - 1) * 100).toFixed(1)}%</td></tr>`).join('')}</tbody></table></div>
    <p class="note">Shares by sector and how strongly jobs react are model assumptions. Source: ${srcA('popStat')}.</p>`);
}

// ---------- land use ----------
function landusePanel() {
  return xSec('Who decides where homes go', `<p class="note">The planning department drafts zoning plans; the district council comments and the City Council votes. Where land is rezoned for housing, two-thirds of the floor space must be subsidised housing (since 2019). Building permits collapsed from 21,400 homes in 2019 to 5,772 in 2025, mostly because of interest rates and building costs. The "Land use and rezonings" law sets how hard the city pushes; the public sites above go through the same steps.</p>
    <p class="note">In force: <b>${esc(optOf(S, 'landuse').name)}</b>. Sources: ${srcA('permits')}, ${srcA('widmung')}.</p>`);
}
const EXTRAS = {
  services: () => mtaPanel() + newLinesPanel() + subwayPanel() + roadPanel() + foodPanel() + gridPanel() + hospPanel(),
  economy: () => officePanel() + shopsPanel() + bizPanel() + projPanel(),
  budget: () => calPanel() + xSec('The federal level', `<p class="note">Federal grants for specific tasks pay about ${bn((S.b.revParts || {})['Federal grants for specific tasks'] ?? 1.5)} a year, and Vienna's share of federal taxes about ${bn((S.b.revParts || {})['Shared federal taxes'] ?? 9)}. Disputes over that money and your response are on the Politics page.</p>`),
  politics: () => opinionPanel() + albanyPanel() + newsPanel() + fedPanel(),
  plan: () => sitesPanel() + landusePanel() + deliverPanel(),
  laws: () => rgbPanel() + landlordPanel(),
  taxes: () => avoidPanel(),
  labor: () => socialPanel() + schoolPanel() + hirePanel() + icePanel() + migPanel() + hhPanel(),
  climate: () => energyLeversPanel() + heatFloodPanel() + hazardPanel() + seaPanel(),
  sources: () => backtestPanel() + auditPanel(),
};
function addExtras() {
  const f = EXTRAS[tab], v = $('#v-' + tab); if (!f || !v || v.querySelector('.xsec')) return;
  const html = f(); if (!html) return; v.insertAdjacentHTML('beforeend', html);
  const G = S.cx && S.cx.gr;
  if ($('#gridFig') && G) { const hrs = G.sum.map((_, h) => h); lineChart($('#gridFig'), [{ name: 'Summer day', color: 'var(--red)', pts: hrs.map(h => [h, G.sum[h]]), dot: false, w: 2.5 }, { name: 'Winter day', color: 'var(--s3)', pts: hrs.map(h => [h, G.win[h]]), dot: false, w: 2.5 }, { name: 'Firm supply', color: 'var(--ink)', pts: [[0, G.firmS], [23, G.firmS]], dash: true, dot: false, w: 1.5 }], { xf: h => h + ':00', yf: v => n0(v) + ' MW', rlab: true }); }
  { const v = $('#v-' + tab); if (v) bindProgInline(v); }
  if ($('#socFig')) lineChart($('#socFig'), [{ name: '', color: 'var(--s1)', pts: series('shelter'), w: 2.5 }, { name: '', color: 'var(--s1)', pts: pseries('shelter'), dash: true, dot: false }], { yf: v => k1(v), zero: true });
  if ($('#svH')) { const pr = (k, c) => [{ name: '', color: c, pts: series(k) }, { name: '', color: c, pts: pseries(k), dash: true, dot: false }]; lineChart($('#svH'), pr('heat', 'var(--s2)'), { yf: v => n0(v), zero: true }); lineChart($('#svF'), pr('protect', 'var(--s1)'), { yf: v => pct(v, 0), zero: true, ymax: 100 }); }
  if ($('#offFig')) { const h = S.hist; lineChart($('#offFig'), [{ name: 'Flats listed for tourists', color: 'var(--ink)', pts: h.map(x => [x.t, x.offVac ?? OF0.list]), w: 2.5 }], { xf: t => qLabelT(t), yf: v => n0(v), rlab: true, zero: true }); }
  if ($('#bizFig')) { const h = S.hist; lineChart($('#bizFig'), [{ name: 'Opened', color: 'var(--good)', pts: h.map(x => [x.t, x.bizOpen || 0]), w: 2 }, { name: 'Closed', color: 'var(--red)', pts: h.map(x => [x.t, x.bizClose || 0]), w: 2 }, { name: 'Moved away', color: 'var(--ink2)', pts: h.map(x => [x.t, x.bizMoved || 0]), w: 2, dash: true }], { yf: v => n0(v), zero: true, rlab: true }); }
  if ($('#btPerm')) { const p = replayPermits(); lineChart($('#btPerm'), [{ name: 'Approved (Statistik Austria)', color: 'var(--ink)', pts: p.years.map((y, i) => [y, p.obs[i]]), w: 2.5 }, { name: 'Model replay', color: 'var(--red)', pts: p.years.map((y, i) => [y, p.model[i]]), dash: true, w: 2 }], { xf: x => String(x), yf: v => n0(v), zero: true, rlab: true }); }
  if ($('#btFare')) { const f = replayFare(); lineChart($('#btFare'), [{ name: 'Passengers (million)', color: 'var(--ink)', pts: f.years.slice(0, 2).map((y, i) => [y, f.obs[i]]), w: 2.5 }, { name: 'Model forecast', color: 'var(--red)', pts: [[2025, f.obs[1]], [2026, f.pred]], dash: true, w: 2 }], { xf: x => String(x), yf: v => n0(v), rlab: true }); }
  if ($('#btFig')) { const b = backtest(); lineChart($('#btFig'), [{ name: 'Recorded', color: 'var(--ink)', pts: b.years.map((y, i) => [y, b.actual[i]]), w: 2.5 }, { name: 'Model', color: 'var(--red)', pts: b.years.map((y, i) => [y, b.model[i]]), dash: true, w: 2 }], { xf: x => String(x), yf: v => n0(v), zero: true, rlab: true }); }
}

// ---------- small page illustrations ----------
const PILL = {
  ballot: `<svg viewBox="0 0 300 300"><rect class="red" x="105" y="30" width="90" height="120" transform="rotate(8 150 90)"/><rect class="pap" x="120" y="55" width="60" height="8" transform="rotate(8 150 90)"/><rect class="pap" x="120" y="75" width="40" height="8" transform="rotate(8 150 90)"/><rect class="ink" x="40" y="130" width="220" height="150"/><rect class="pap" x="95" y="142" width="110" height="10"/><rect class="red" x="40" y="200" width="220" height="14"/></svg>`,
  coins: `<svg viewBox="0 0 300 300">${[0, 1, 2, 3, 4, 5].map(i => `<ellipse class="ink" cx="95" cy="${250 - i * 22}" rx="60" ry="18"/><ellipse class="pap sk" cx="95" cy="${244 - i * 22}" rx="60" ry="18" stroke-width="5"/>`).join('')}${[0, 1, 2, 3].map(i => `<ellipse class="ink" cx="205" cy="${250 - i * 22}" rx="60" ry="18"/><ellipse class="${i === 3 ? 'red' : 'pap sk'}" cx="205" cy="${244 - i * 22}" rx="60" ry="18" stroke-width="5"/>`).join('')}</svg>`,
  scales: `<svg viewBox="0 0 300 300"><rect class="ink" x="144" y="40" width="12" height="220"/><rect class="ink" x="90" y="256" width="120" height="16"/><rect class="ink" x="40" y="70" width="220" height="10" transform="rotate(-6 150 75)"/><line class="sk" x1="55" y1="84" x2="30" y2="170" stroke-width="4"/><line class="sk" x1="55" y1="84" x2="85" y2="170" stroke-width="4"/><path class="ink" d="M20 170 H95 Q57 210 20 170 Z"/><line class="sk" x1="245" y1="62" x2="220" y2="150" stroke-width="4"/><line class="sk" x1="245" y1="62" x2="275" y2="150" stroke-width="4"/><path class="red" d="M210 150 H285 Q247 190 210 150 Z"/><circle class="red" cx="150" cy="38" r="14"/></svg>`,
  people: `<svg viewBox="0 0 300 300">${[[60, 'ink'], [120, 'red'], [180, 'ink'], [240, 'ink']].map(([x, c], i) => `<circle class="${c}" cx="${x}" cy="${120 + (i % 2) * 14}" r="26"/><path class="${c}" d="M${x - 34} 290 V${185 + (i % 2) * 14} Q${x} ${150 + (i % 2) * 14} ${x + 34} ${185 + (i % 2) * 14} V290 Z"/>`).join('')}</svg>`,
};
const PAGE_ILL = { decide: () => LILL.ledger, economy: () => LILL.factory, services: () => LILL.queue, labor: () => PILL.people, justice: () => PILL.scales, climate: () => LILL.tub, politics: () => PILL.ballot, budget: () => PILL.coins, map: () => LILL.crane };
function pageIll() { const f = PAGE_ILL[tab], v = $('#v-' + tab); if (!f || !v || v.querySelector('.pgill')) return; const h = v.querySelector(':scope > h1'); if (h) h.insertAdjacentHTML('beforebegin', `<div class="pgill ill" aria-hidden="true">${f()}</div>`); }

const HEAD_GLOSS = [['Lenders and credit standing', 'bonds'], ['Credit standing', 'gorating'], ['Cost of new loans', 'bonds'], ['Plan loans taken', 'newdebt'], ['High earners index', 'topearn'], ['The year at the Rathaus', 'calendar'], ['Money from the federal level', 'washington'], ['The federal level', 'albany'], ['City Council, 100 seats', 'council'], ['Shaping the City Council', 'council'], ['Citywide consultation', 'crc'], ['The SPÖ list for 2030', 'primaries'], ['Deals with councillors', 'deals'], ['Department workload', 'agency'], ['Flats rented to tourists', 'office'], ['Whole flats listed for tourists', 'office'], ['Empty shops and displacement', 'displace'], ['Subsidised-housing zoning', 'copa'], ['Schools and colleges', 'schools'], ['Migration rules and the workforce', 'ice'], ['Federal stance', 'ice'], ['In homeless services', 'shelter'], ['People in homeless services', 'shelter'], ['Housing First flats opened', 'shelter'], ['Extra low-threshold beds', 'street'], ['Wiener Linien', 'mta'], ['Annual pass', 'mta'], ['U-Bahn, trams and buses, line by line', 'subway'], ['Cars, parking and tolls', 'roads'], ['City toll', 'roads'], ['Typical household water, sewer and waste fees', 'water'], ['Waste burned in city plants', 'waste'], ['WienMobil bikes and sharing', 'newlines'], ['Street space', 'newlines'], ['Minimum income', 'snap'], ['On minimum income', 'snap'], ['Meals at school and kindergarten', 'snap'], ['The wholesale market', 'hunts'], ['Prisons are full', 'rikers'], ['People in Vienna\'s prisons', 'rikers'], ['Rivers and heavy rain', 'sea'], ['Energy: leaving gas', 'zonej'], ['Council-housing rents (Wiener Wohnen)', 'rgb'], ['Who votes for you', 'opinion'], ['Projected SPÖ vote', 'opinion'], ['Kindergarten', 'childcare'], ['Union contracts', 'unions'], ['Lenders and the credit rating', 'bonds'], ['GO rating', 'gorating'], ['Interest on new bonds', 'bonds'], ['Reserves', 'reserves'], ['Plan bonds issued', 'newdebt'], ['Top earners index', 'topearn'], ['Operating balance', 'balance'], ['The year at City Hall', 'calendar'], ['Washington', 'washington'], ['Federal aid', 'washington'], ['City Council, 51 seats', 'council'], ['Shaping the Council', 'council'], ['Albany', 'albany'], ['Charter Revision Commission', 'crc'], ['The 2029 primaries', 'primaries'], ['Deals with members', 'deals'], ['Protest pressure', 'protest'], ['Who supports you', 'opinion'], ['Projected vote', 'opinion'], ['In the news', 'news'], ['Governor', 'albany'], ['Legislature', 'albany'], ['Material balances', 'material'], ['Input–output coefficients', 'io'], ['Capital investment', 'capinv'], ['Training seats', 'training'], ['Training pipeline', 'training'], ['Rules of allocation', 'allocation'], ['Where to build', 'sites'], ['Who decides where homes go', 'council'], ['Can the city deliver?', 'deliver'], ['Agency workload', 'agency'], ['Building permit', 'deliver'], ['Paid for, waiting for installers', 'deliver'], ['Homes paid for but stalled', 'buildcycle'], ['Public enterprises', 'ec'], ['Queues and waiting lists', 'queues'], ['Leaks', 'informal'], ['The building cycle', 'buildcycle'], ['Commuters into the city', 'commuters'], ['Cause and effect', 'causal'], ['Offices and remote work', 'office'], ['Office vacancy', 'office'], ['Office values', 'eoffice'], ['Storefronts and displacement', 'displace'], ['Households displaced', 'displace'], ['COPA', 'copa'], ['Firms opening', 'firms'], ['Businesses', 'firms'], ['Big projects', 'megaproj'], ['Projects delayed', 'megaproj'], ['Child care', 'childcare'], ['Schools and CUNY', 'schools'], ['Class sizes', 'schools'], ['Elder care', 'eldercare'], ['Jobs by sector', 'sectors'], ['Hiring the people', 'hiring'], ['City jobs filled', 'hiring'], ['Vacancy rate', 'hiring'], ['Immigration enforcement', 'ice'], ['Fear of enforcement', 'ice'], ['Who moves in', 'migration'], ['Who wins, who loses', 'winners'], ['Winners and losers', 'winners'], ['In shelter', 'shelter'], ['People in shelter', 'shelter'], ['Supportive apartments', 'shelter'], ['Extra low-barrier beds', 'street'], ['The MTA', 'mta'], ['MTA budget gap', 'mta'], ['Base fare', 'mta'], ['The subway, line by line', 'subway'], ['Cars, tolls and traffic', 'roads'], ['Toll now', 'roads'], ['Water main breaks', 'water'], ['Water used', 'water'], ['Typical homeowner water bill', 'water'], ['Waste diverted', 'waste'], ['Refuse exported', 'waste'], ['NYC Ferry', 'newlines'], ['Bus lanes and busways', 'newlines'], ['Already underway', 'newlines'], ['On SNAP', 'snap'], ['School meals', 'snap'], ['Hospital', 'hospitals'], ['Rikers has to close', 'rikers'], ['What the research says', 'research'], ['Trust in public safety', 'trust'], ['People in city jails', 'rikers'], ['Emissions against the targets', 'emissions'], ['Where emissions come from', 'emissions'], ['What brings emissions down', 'emissions'], ['What pushes emissions up', 'emissions'], ["City's fair share", 'budget15'], ['Rising seas', 'sea'], ['Sea level', 'sea'], ['Average flood premium', 'sea'], ['Waterfront protected', 'floodplain'], ['Heat deaths', 'hvi'], ['Heat and floods, district', 'hvi'], ['Rent Guidelines Board', 'rgb'], ['How landlords respond', 'landlords'], ['Council decides', 'propertytax'], ['Albany decides', 'albany'], ['Who pays', 'whopays'], ['How taxpayers respond', 'avoid'], ['How sure is this plan?', 'montecarlo'], ['Which assumptions matter?', 'sensitivity'], ['Chance of meeting each goal', 'montecarlo'], ['Housing shortage', 'buildcycle']];
function autoHelp(v) {
  if (!v) return;
  v.querySelectorAll('h2, h3, .kpi .l, .jt > .note:first-child, .climtop > div > .note:first-child').forEach(e => {
    if (e.querySelector('.qm') || e.closest('.dlaw, .opt, .sl, .modal, .dsec, #pop')) return;
    const t = e.textContent.trim(), k = HEAD_GLOSS.find(([p]) => t.startsWith(p));
    if (k && GLOSS[k[1]]) e.insertAdjacentHTML('beforeend', ' ' + qg(k[1], t.replace(/\s+/g, ' ').slice(0, 40)));
  });
}
function addNum() { try { pageIll(); } catch (e) { } try { addExtras(); } catch (e) { console.error(e); } try { autoHelp($('#v-' + tab)); } catch (e) { console.error(e); } const h = $('#v-' + tab + ' > h1'); const i = TAB_GROUPS.flatMap(g => g[1]).filter(x => x !== 'guide').indexOf(tab); if (h && tab === 'guide') h.dataset.no = '★'; else if (h && i >= 0) h.dataset.no = '§' + (i + 1); }
function render() {
  header(); tabs();
  $$('.view').forEach(v => { const on = v.id === 'v-' + tab; v.classList.toggle('on', on); if (!on && v.innerHTML) v.innerHTML = ''; });
  try { VIEWS[tab](); } catch (err) {
    console.error(err);
    $('#v-' + tab).innerHTML = `<h1>This page could not be drawn</h1><p class="lead">Something in your saved plan does not fit this version of the game (${esc(err.message)}). Your plan is safe. Try another page, or start a new plan from the start screen.</p><p><button class="btn go" id="restartBtn">Start a new plan</button></p>`;
    const rb = $('#restartBtn'); if (rb) rb.onclick = () => { if (confirmReset()) boot(newGame({ mode })); };
  }
  if (S) { S.gv = S.gv || {}; S.gv[tab] = Math.max(S.gv[tab] ?? -1, S.t); }
  addNum();
  if (tab === 'learn') learnBind();
  addTip(tab);
}

// ---------- start screen ----------
let pickCity = 'vie';
function startScreen() {
  $('#cities').innerHTML = CITIES.map(c => `<button class="city ${c.id === pickCity ? 'on' : ''}" data-c="${c.id}" ${c.ready ? '' : 'disabled'}><b>${esc(c.name)}</b><span>${esc(c.sub)}</span></button>`).join('');
  $$('#cities .city').forEach(b => b.onclick = () => { const c = CITIES.find(x => x.id === b.dataset.c); if (c && c.href) { location.href = c.href; return; } pickCity = b.dataset.c; startScreen(); });
  $$('#modeSeg button').forEach(b => b.onclick = () => { mode = b.dataset.m; $$('#modeSeg button').forEach(x => x.classList.toggle('on', x === b)); });
  let saved = null; try { saved = JSON.parse(localStorage.getItem(KEY)); } catch (e) { }
  const shared = sharedPlanFromHash();
  if (shared) { $('#resumeNote').innerHTML = `Someone shared a plan with you: <b>${esc(shared.n || 'Shared plan')}</b>. <button class="btn go" id="openShared" style="margin-left:8px">Open it</button>`; $('#openShared').onclick = () => { const s = applyPlan(shared); try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { } boot(s); tab = 'overview'; render(); toast(`"${s.sharedName}" is loaded at the start of 2027. Its laws are applied as proposed, without Council votes or Albany. Run the quarters to see how it plays out, then submit your own version.`); }; }
  const dn = $('#dataNote'); if (dn) { const na = Object.values(LIVE.values || {}).filter(x => x.method === 'auto').length; dn.textContent = `Last data update: ${LIVE.generated || 'n/a'}` + (na ? ` · ${na} figures refreshed automatically` : ''); }
  if (!shared && saved && saved.v === 3 && saved.t > 0) { $('#resumeNote').innerHTML = `A saved plan exists (${esc(qLabel(saved))}). <button class="btn" id="resume" style="margin-left:8px">Resume it</button>`; $('#resume').onclick = () => boot(saved); }
  $('#pgfx').innerHTML = (POSTERS[(SITE && SITE.poster) || 'star'] || POSTERS.star)();
  $('#introOpen').onclick = () => openIntro(0);
  $('#whyOpen').onclick = openPrologue;
  $('#teachOpen').onclick = openTeach; $('#teachTop').onclick = openTeach;
  $('#subStart').onclick = () => { let sv = null; try { sv = JSON.parse(localStorage.getItem(KEY)); } catch (e) { }
    const has = sv && sv.v === 3 && sv.hist && sv.t > 0;
    modal(`<h2 style="margin-top:0">Submit your plan</h2><p>No two runs end the same: storms, recessions and votes are partly left to chance, and every plan sets off its own chain of effects.</p><p><b>Found something that works?</b> Submit your plan and what you learned. Submissions go to the Plan Bureau team, and the best ideas are collected as proposals for real policy.</p>${has ? '<p class="note">You have a saved plan (' + esc(qLabel(sv)) + '). Open it to write down what you found and send it.</p>' : ''}<div class="row" style="gap:8px;margin-top:12px">${has ? '<button class="btn go" id="subGo">Open my plan and submit</button>' : '<button class="btn go" id="subNew">Start a plan</button>'}<button class="btn" id="mClose">Close</button></div>`);
    const g = $('#subGo'); if (g) g.onclick = () => { closeModal(); boot(sv); tab = 'submit'; render(); window.scrollTo({ top: 0 }); };
    const n = $('#subNew'); if (n) n.onclick = () => { closeModal(); $('#begin').focus(); }; };
  if (!whySeen() && !shared) openPrologue();
  
  $('#begin').onclick = () => { let g = true; try { g = localStorage.getItem('pb-guide') === '1'; } catch (e) { } if (!g) { tab = 'guide'; try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { } } boot(newGame({ mode })); if (!introSeen()) openIntro(0); };
}
// bring saves from older versions up to date, so every page has the fields it needs
function migrate(s) {
  const f = newGame({ mode: s.mode, seed: s.seed });
  if (!s.d) s.d = f.d;
  Object.keys(f.d).forEach(k => { if (s.d[k] === undefined) s.d[k] = f.d[k]; });
  LAWS.forEach(l => { if (!s.pol[l.id]) s.pol[l.id] = l.opts[0].id; });
  if (s.plan.audit === undefined) s.plan.audit = f.plan.audit;
  if (!s.cx) s.cx = cityInit(s);
  if (s.plan.police === undefined) s.plan.police = 0; if (s.plan.prevent === undefined) s.plan.prevent = 0;
  if (s.pol.carbon === 'g3') { s.pol.carbon = 'g0'; s.pol.streets = 'st2'; }
  LAWS.forEach(l => { if (!s.pol[l.id] || !l.opts.some(o => o.id === s.pol[l.id])) s.pol[l.id] = l.opts[0].id; });
  CAPITAL.forEach(c => { if (s.plan.cap[c.id] === undefined) s.plan.cap[c.id] = 0; });
  progOf(s); tpOf(s); snapOf(s);
  if (!s.js) s.js = f.js;
  if (!s.cb) s.cb = f.cb;
  if (s.goals && s.goals.ghg === 20) s.goals.ghg = 39.4;
  Object.keys(f.plan.cap).forEach(k => { if (s.plan.cap[k] === undefined) s.plan.cap[k] = 0; });
  Object.keys(f.plan.train).forEach(k => { if (s.plan.train[k] === undefined) s.plan.train[k] = 0; });
  ['tax', 'fin', 'un', 'clim', 'reg', 'k'].forEach(k => { if (!s[k]) s[k] = f[k]; });
  const h0 = f.hist[0];
  (s.hist || []).forEach(h => Object.keys(h0).forEach(k => { if (h[k] === undefined) h[k] = h0[k]; }));
  return s;
}
function boot(state) {
  S = migrate(state); if (!S.decBase) S.decBase = decSnap(S); mode = S.mode; undoStack = []; projCache = null; mcCache = null; solveRes = null; taxDraft = null;
  $('#start').hidden = true; $('#app').hidden = false;
  const h = (location.hash || '').slice(1); if (VIEWS[h]) tab = h;
  render(); save();
}
$('#help').onclick = () => openIntro(0);
$('#next').onclick = () => { if ($('#modal').classList.contains('on')) return; runQuarter(); };
$('#undo').onclick = () => { if (!undoStack.length) return; S = JSON.parse(undoStack.pop()); projCache = null; mcCache = null; solveRes = null; taxDraft = null; save(); render(); };
$('#modal').onclick = e => { if (e.target.id === 'modal') closeModal(); };
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
window.addEventListener('resize', () => { if (S) document.documentElement.style.setProperty('--barh', $('#bar').offsetHeight + 'px'); });
try { window.claude?.hot?.snapshot?.(() => S ? JSON.parse(JSON.stringify(S)) : null); } catch (e) { }
const startFn = data => { if (data && data.v === 3 && data.hist) boot(data); else startScreen(); };
if (window.claude?.hot?.ready) window.claude.hot.ready(startFn); else startFn(window.claude?.hot?.data ?? null);
}
