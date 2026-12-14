# Vienna's 23 Bezirke -> cities/vienna/geo/bezirke_simpl.json (projected, Douglas-Peucker), same format as NYC geo/cd_simpl.json.
# Source: Stadt Wien OGD BEZIRKSGRENZEOGD (CC BY 4.0, data.wien.gv.at), mirrored in github.com/RobbsX/AirBnB-VIE-Analysis; districts matched by known centre points.
import json, math, sys
src = sys.argv[1]; tol = float(sys.argv[2]) if len(sys.argv) > 2 else 0.25
d = json.load(open(src))
LAT0 = 48.2; CX = math.cos(LAT0 * math.pi / 180)
P = lambda p: ((p[0] - 16.15) * CX * 1000, (48.35 - p[1]) * 1000)
def dp(pts, eps):
    if len(pts) < 3: return pts
    a, b = pts[0], pts[-1]; dx, dy = b[0] - a[0], b[1] - a[1]; L = math.hypot(dx, dy) or 1e-12
    dm, im = 0, 0
    for i in range(1, len(pts) - 1):
        p = pts[i]; dd = abs(dy * p[0] - dx * p[1] + b[0] * a[1] - b[1] * a[0]) / L if L > 1e-9 else math.hypot(p[0] - a[0], p[1] - a[1])
        if dd > dm: dm, im = dd, i
    if dm > eps: return dp(pts[:im + 1], eps)[:-1] + dp(pts[im:], eps)
    return [a, b]
def area(r): return 0.5 * sum(r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1] for i in range(len(r) - 1))
out = []
for f in d['features']:
    iso = int(f['properties']['iso'])
    if not (90100 <= iso < 92400): continue
    num = iso // 100 - 900; g = f['geometry']
    polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
    rings = []; best = None; km2 = 0
    for poly in polys:
        for ri, r in enumerate(poly):
            pr = [P(p) for p in r]; a = abs(area(pr))
            km2 += (a if ri == 0 else -a) * (111.32 * 111.32 / 1e6)
            if a < 0.03: continue
            s = dp(pr, tol)
            if len(s) < 4: continue
            rings.append(s)
            if ri == 0 and (best is None or a > best[0]): best = (a, pr)
    pr = best[1]; A = area(pr)
    cx = sum((pr[i][0] + pr[i + 1][0]) * (pr[i][0] * pr[i + 1][1] - pr[i + 1][0] * pr[i][1]) for i in range(len(pr) - 1)) / (6 * A)
    cy = sum((pr[i][1] + pr[i + 1][1]) * (pr[i][0] * pr[i + 1][1] - pr[i + 1][0] * pr[i][1]) for i in range(len(pr) - 1)) / (6 * A)
    out.append({'id': f'{num:02d}', 'km2': round(km2, 2), 'c': [round(cx, 1), round(cy, 1)], 'r': [[v for p in r[:-1] for v in (round(p[0] * 10), round(p[1] * 10))] for r in rings]})
out.sort(key=lambda o: o['id'])
s = json.dumps(out, separators=(',', ':'))
open('cities/vienna/geo/bezirke_simpl.json', 'w').write(s)
print('features', len(out), 'bytes', len(s), [ (o['id'], o['km2']) for o in out])
