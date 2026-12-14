"""Temporary helper for the Vienna data probe: prints short extracts as run annotations (max ~4,000 characters each)."""
import sys, os, re, glob, html, subprocess
src = sys.argv[1]
notes = []
def note(title, text):
    for i in range(0, max(len(text), 1), 3900): notes.append((f"{title} #{i // 3900}", text[i:i + 3900]))
def rows(t):
    out = []
    for tb in re.findall(r"<table.*?</table>", t, re.S):
        cap = re.search(r"<caption.*?>(.*?)</caption>", tb, re.S)
        out.append("TABLE " + (html.unescape(re.sub(r"<[^>]+>", "", cap.group(1))).strip() if cap else ""))
        for tr in re.findall(r"<tr.*?</tr>", tb, re.S):
            out.append(" | ".join(html.unescape(re.sub(r"<[^>]+>", "", c)).strip() for c in re.findall(r"<t[hd][^>]*>(.*?)</t[hd]>", tr, re.S)))
    return out
note("fails", open(src + "/fails.txt").read() if os.path.exists(src + "/fails.txt") else "none")
try:
    import openpyxl
    wb = openpyxl.load_workbook(src + "/ams_bez_1126.xlsx", data_only=True, read_only=True)
    s = []
    for ws in wb.worksheets:
        vals = [r for r in ws.iter_rows(max_row=8, values_only=True)]
        first = next((r for r in ws.iter_rows(values_only=True) if r and r[0] and "Vorgem" in str(r[0])), None)
        s.append(f"{ws.title}: {[v for r in vals for v in r if v][:4]} || {first[:3] if first else None}")
    note("ams_sheets", "\n".join(s))
except Exception as e: note("ams_sheets", "ERR " + repr(e))
try:
    t = open(src + "/ms_bez.html", encoding="utf-8", errors="replace").read()
    r = rows(t); i = next((k for k, x in enumerate(r) if "Innere Stadt" in x), None)
    note("ms_bez", "\n".join(r[max(0, (i or 0) - 6):(i or 0) + 60]))
except Exception as e: note("ms_bez", "ERR " + repr(e))
for f in ["bez_fav.html", "dgv_alq.html"]:
    try:
        t = open(f"{src}/{f}", encoding="utf-8", errors="replace").read()
        links = sorted(set(re.findall(r'href="([^"]+)"', t)))
        keep = [l for l in links if re.search(r"csv|ogd|gogv|json|download|data", l, re.I)]
        note(f, "\n".join(keep[:120]) or t[:1500])
    except Exception as e: note(f, "ERR " + repr(e))
try:
    t = open(src + "/income.html", encoding="utf-8", errors="replace").read()
    note("income_title", re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", re.search(r"<h1.*?</h1>", t, re.S).group(0))))[:300] + " || " + " ".join(re.findall(r"Quelle[^<]{0,200}", t)[:2]))
except Exception as e: note("income_title", "ERR " + repr(e))
for f in sorted(glob.glob(src + "/biz_*.pdf")):
    t = subprocess.run(["pdftotext", f, "-"], capture_output=True, text=True).stdout.splitlines()
    idx = [k for k, l in enumerate(t) if re.search(r"Gemeindebau|Eigentum|Gemeinnützig|Altersgruppe 65|Pflichtschule", l)]
    seg = []
    for k in idx: seg += [f"{j}: {t[j]}" for j in range(max(0, k - 8), min(len(t), k + 10))]
    note(os.path.basename(f), "\n".join(dict.fromkeys(seg)))
for title, text in notes[:48]:
    print(f"::notice title={title}::" + text.replace("%", "%25").replace("\r", "").replace("\n", "%0A"))
