"""Temporary helper for the Vienna data probe: turns downloaded files into short text and reports it as run annotations."""
import sys, os, json, re, glob, subprocess, html, urllib.request
UA = {"User-Agent": "PlanBureauVienna-probe/1.0"}

def tables(path):
    t = open(path, encoding="utf-8", errors="replace").read()
    out = []
    for tb in re.findall(r"<table.*?</table>", t, re.S):
        for tr in re.findall(r"<tr.*?</tr>", tb, re.S):
            cells = [html.unescape(re.sub(r"<[^>]+>", "", c)).strip() for c in re.findall(r"<t[hd][^>]*>(.*?)</t[hd]>", tr, re.S)]
            out.append(" | ".join(cells))
        out.append("----")
    return "\n".join(out)

def extract(src, dst):
    os.makedirs(dst, exist_ok=True)
    w = lambda n, s: open(os.path.join(dst, n), "w").write(s)
    w("files.txt", "\n".join(f"{f} {os.path.getsize(f)}" for f in sorted(glob.glob(src + "/*"))) + "\n" + (open(src + "/fails.txt").read() if os.path.exists(src + "/fails.txt") else ""))
    try:
        import openpyxl
        for f in sorted(glob.glob(src + "/ams_bez_*.xlsx"))[:1]:
            wb = openpyxl.load_workbook(f, data_only=True); s = []
            for ws in wb.worksheets:
                s.append(f"## sheet {ws.title} {ws.max_row}x{ws.max_column}")
                for row in ws.iter_rows(values_only=True):
                    if any(v is not None for v in row): s.append(" | ".join("" if v is None else str(v) for v in row))
            w("ams_bez.txt", "\n".join(s))
    except Exception as e: w("ams_bez.txt", "ERR " + repr(e))
    try:
        from pypdf import PdfReader
        txt = "\n".join((p.extract_text() or "") for p in PdfReader(src + "/ams_report.pdf").pages[:2])
        sys.path.insert(0, "cities/vienna/scripts"); import update_data as u
        w("ams_report.txt", f"PARSE: {u.parse_ams(txt)!r}\n\n" + txt[:6000])
    except Exception as e: w("ams_report.txt", "ERR " + repr(e))
    try:
        d = json.load(open(src + "/ckan_alq.json")); s = []
        for r in d["result"]["resources"]:
            s.append(f"RES {r.get('format')} {r.get('url')}")
            if (r.get("format") or "").upper() == "CSV":
                raw = urllib.request.urlopen(urllib.request.Request(r["url"], headers=UA), timeout=60).read().decode("utf-8", "replace")
                lines = raw.splitlines(); s.append("HEAD " + "\n".join(lines[:3]))
                yrs = sorted({m for m in re.findall(r"(20\d\d)\d{4}", raw)})
                last = yrs[-2:] if yrs else []
                s += [l for l in lines if any(y in l for y in last) and re.search(r";9\d\d00;", l)]
        w("alq.txt", "\n".join(s))
    except Exception as e: w("alq.txt", "ERR " + repr(e))
    try:
        d = json.load(open(src + "/ckan_biz.json"))
        w("ckan_biz.txt", "\n".join(f"{p['title']} :: " + " ".join(r.get("url", "") for r in p.get("resources", []) if (r.get("format") or "").upper() == "CSV") for p in d["result"]["results"]))
    except Exception as e: w("ckan_biz.txt", "ERR " + repr(e))
    for n in ["income_2023", "ms_bez"]:
        try: w(n + ".txt", tables(f"{src}/{n}.html")[:30000])
        except Exception as e: w(n + ".txt", "ERR " + repr(e))
    s = []
    for f in sorted(glob.glob(src + "/biz_*.pdf")):
        try:
            t = subprocess.run(["pdftotext", "-layout", f, "-"], capture_output=True, text=True).stdout
            keep = [l.strip() for l in t.splitlines() if re.search(r"Gemeindebau|öffentlicher|Eigentum|Gemeinnützig|Genossenschaft|Miete|Altersgruppe|65\+|Arbeitslos|Wahl|Mandat|Pflichtschule|Uni|Matura|Einkommen|%", l)]
            s.append(f"#### {f}\n" + "\n".join(keep)[:2500])
        except Exception as e: s.append(f"#### {f} ERR {e!r}")
    w("biz.txt", "\n".join(s))

def emit(dst, part):
    order = ["files.txt", "ams_report.txt", "ams_bez.txt", "alq.txt", "ckan_biz.txt", "income_2023.txt", "ms_bez.txt", "biz.txt"]
    chunks = []
    for n in order:
        p = os.path.join(dst, n)
        if not os.path.exists(p): continue
        t = open(p).read()
        for i in range(0, max(len(t), 1), 20000): chunks.append((n, i // 20000, t[i:i + 20000]))
    mine = chunks[part * 10:(part + 1) * 10]
    for n, k, t in mine:
        enc = t.replace("%", "%25").replace("\r", "").replace("\n", "%0A")
        print(f"::notice title={n} #{k}::{enc}")
    if part == 3 and len(chunks) > 40: print(f"::warning title=truncated::{len(chunks)} chunks, only 40 reported")

if __name__ == "__main__":
    if sys.argv[1] == "--emit": emit(sys.argv[2], int(sys.argv[3]))
    else: extract(sys.argv[1], sys.argv[2])
