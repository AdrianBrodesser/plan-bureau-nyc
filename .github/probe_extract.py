"""Temporary helper for the Vienna data probe."""
import sys, os, re, glob, subprocess, json, html
from collections import Counter
src = sys.argv[1]; notes = []
def note(title, text):
    for i in range(0, max(len(text), 1), 3900): notes.append((f"{title} #{i // 3900}", text[i:i + 3900]))
note("fails", open(src + "/fails.txt").read() if os.path.exists(src + "/fails.txt") else "none")
try:
    t = open(src + "/caps.xml", encoding="utf-8", errors="replace").read()
    names = re.findall(r"<Name>([^<]+)</Name>", t)
    note("caps", "\n".join(n for n in names if re.search(r"GEM|BAU|WOHN", n, re.I))[:3800])
except Exception as e: note("caps", "ERR " + repr(e))
for f in ["gb1.json", "gb2.json"]:
    try:
        d = json.load(open(f"{src}/{f}")); fs = d.get("features", [])
        props = fs[0]["properties"] if fs else {}
        s = [f"{len(fs)} features; first: {json.dumps(props, ensure_ascii=False)[:900]}"]
        num = [k for k, v in props.items() if isinstance(v, (int, float))]
        for key in [k for k in props if re.search(r"BEZ", k, re.I)][:2]:
            for nk in num[:6]:
                c = Counter()
                for x in fs:
                    p = x["properties"]
                    try: c[str(p.get(key))] += float(p.get(nk) or 0)
                    except Exception: pass
                s.append(f"SUM {nk} by {key}: " + json.dumps(dict(sorted(c.items())), ensure_ascii=False)[:900])
        note(f, "\n".join(s))
    except Exception as e: note(f, "ERR " + repr(e) + " " + open(f"{src}/{f}", errors="replace").read()[:300])
try:
    t = open(src + "/wohnungen.html", encoding="utf-8", errors="replace").read()
    rows = []
    for tr in re.findall(r"<tr.*?</tr>", t, re.S):
        rows.append(" | ".join(html.unescape(re.sub(r"<[^>]+>", "", c)).strip() for c in re.findall(r"<t[hd][^>]*>(.*?)</t[hd]>", tr, re.S)))
    h1 = re.search(r"<h1.*?</h1>", t, re.S)
    note("wohnungen", (re.sub(r"<[^>]+>", "", h1.group(0)).strip() if h1 else "") + "\n" + "\n".join(rows[:40]))
except Exception as e: note("wohnungen", "ERR " + repr(e))
out = []
for f in sorted(glob.glob(src + "/biz_*.pdf")):
    L = [l.strip() for l in subprocess.run(["pdftotext", f, "-"], capture_output=True, text=True).stdout.splitlines() if l.strip()]
    def before(tag):
        for k, l in enumerate(L):
            if l.startswith(tag):
                return " ".join(L[max(0, k - 3):k])
        return None
    out.append(f"{os.path.basename(f)[4:6]} | 65+: {before('Wien: 328.572')} | 15-64: {before('Wien: 1.387.896')} | 0-14: {before('Wien: 293.')}")
note("biz_age", "\n".join(out))
for title, text in notes[:49]:
    print(f"::notice title={title}::" + text.replace("%", "%25").replace("\r", "").replace("\n", "%0A"))
