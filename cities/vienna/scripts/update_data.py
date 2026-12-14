#!/usr/bin/env python3
"""Refresh the live figures that Plan Bureau Vienna starts from.

Sources (public, no key needed):
  * Eurostat, population on 1 January by NUTS 2 region (demo_r_d2jan, region AT13 = Vienna).
  * AMS Wien monthly labour-market report (PDF): unemployment rate, national method.
  * AMS Wien "Arbeitsmarktdaten nach Bezirken" (XLSX): registered unemployed in each of the 23 districts,
    turned into district rates by scripts/build_districts.py.

Other starting figures (district data, budget) are checked by hand on the schedule in
data/manual.json; the site flags them when a check is due.

Safety rules: a figure is only replaced when the new value is inside sane bounds and has not
jumped too far from the previous value. Anything that fails keeps its old value and is listed in
data/update_report.md. The script never exits with an error because a source is down.

Usage:
  python cities/vienna/scripts/update_data.py            # fetch and update data/live.json
  python cities/vienna/scripts/update_data.py --dry-run  # fetch and report, write nothing
"""
import argparse, datetime as dt, io, json, re, subprocess, tempfile, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LIVE_PATH = ROOT / "data" / "live.json"
REPORT_PATH = ROOT / "data" / "update_report.md"
UA = "PlanBureauVienna-data-updater/1.0"
EUROSTAT = ("https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/demo_r_d2jan"
            "?geo=AT13&sex=T&age=TOTAL&unit=NR&format=JSON&lang=EN")
BOUNDS = {"city.pop": (1_800_000, 2_400_000, 0.05), "city.unemp": (4.0, 20.0, 0.25)}
AMS_URL = "https://www.ams.at/content/dam/download/arbeitsmarktdaten/wien/900_arbeitsmarktreport_{m}_{y}.pdf"
AMS_BEZ = "https://www.ams.at/content/dam/download/arbeitsmarktdaten/wien/900_am_daten_pol_bez_{mm:02d}{yy:02d}.xlsx"
REAL_PATH = ROOT / "data" / "district_real.json"
MONTHS = ["jaenner", "februar", "maerz", "april", "mai", "juni", "juli", "august", "september", "oktober", "november", "dezember"]


def fetch_json(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=40) as r:
        return json.loads(r.read().decode("utf-8"))


def latest_jsonstat(d):
    """Return (year, value) for the latest period in a single-series Eurostat JSON-stat answer."""
    idx = d["dimension"]["time"]["category"]["index"]
    by_pos = {pos: year for year, pos in idx.items()}
    vals = {int(k): v for k, v in d["value"].items()}
    pos = max(vals)
    return by_pos[pos], vals[pos]


def fetch_bytes(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def pdf_text(data):
    """Text of the first pages of a PDF: pypdf if installed, else poppler's pdftotext."""
    try:
        from pypdf import PdfReader
        rd = PdfReader(io.BytesIO(data))
        return "\n".join((p.extract_text() or "") for p in rd.pages[:3])
    except ImportError:
        with tempfile.NamedTemporaryFile(suffix=".pdf") as f:
            f.write(data); f.flush()
            return subprocess.run(["pdftotext", "-l", "3", "-layout", f.name, "-"], capture_output=True, text=True, check=True).stdout


def parse_ams(text):
    """Vienna unemployment rate (national method) from an AMS Wien monthly report.

    The first page has a line like
      'Arbeitslosenquote in % (geschätzter Wert) * 11,6% -0,2 7,6% 0,1'
    where the first percentage is Vienna and the second Austria."""
    m = re.search(r"Arbeitslosenquote in %.{0,80}?(\d{1,2}),(\d)\s*%", text, re.S)
    if not m:
        raise ValueError("unemployment line not found")
    rate = float(f"{m.group(1)}.{m.group(2)}")
    title = re.search(r"Arbeitsmarkt\s+(J[äa]n+er|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)\s+(20\d\d)", text)
    return rate, (title.group(1) + " " + title.group(2)) if title else None


def latest_ams(today):
    """Try the newest monthly report first, going back up to four months."""
    y, m = today.year, today.month
    for _ in range(5):
        m -= 1
        if m == 0:
            y, m = y - 1, 12
        url = AMS_URL.format(m=MONTHS[m - 1], y=y)
        try:
            rate, label = parse_ams(pdf_text(fetch_bytes(url)))
            return rate, f"{y}-{m:02d}", url
        except Exception:
            continue
    raise RuntimeError("no AMS report could be read for the last five months")


def parse_ams_bez(data):
    """Registered unemployed per district from the AMS district workbook.

    Sheets '1.Bezirk' … '23.Bezirk'; the row starting 'Vorgem. Arbeitslose' holds this month and the same month a year earlier."""
    import openpyxl
    wb = openpyxl.load_workbook(io.BytesIO(data), data_only=True, read_only=True)
    out = {}
    for n in range(1, 24):
        ws = wb[f"{n}.Bezirk"]
        row = next(r for r in ws.iter_rows(values_only=True) if r and r[0] and str(r[0]).strip().startswith("Vorgem. Arbeitslose"))
        out[f"{n:02d}"] = [int(row[1]), int(row[2])]
    return out


def latest_ams_bez(today):
    y, m = today.year, today.month
    for _ in range(5):
        m -= 1
        if m == 0:
            y, m = y - 1, 12
        try:
            return parse_ams_bez(fetch_bytes(AMS_BEZ.format(mm=m, yy=y % 100))), f"{MONTHS[m - 1].replace('ae', 'ä').capitalize()} {y}"
        except Exception:
            continue
    raise RuntimeError("no AMS district workbook could be read for the last five months")


def accept(key, new, old):
    lo, hi, jump = BOUNDS[key]
    if not (lo <= new <= hi):
        return False, f"outside bounds {lo}–{hi}"
    if old and abs(new - old) / old > jump:
        return False, f"jumped more than {int(jump * 100)}% from {old}"
    return True, ""


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--dry-run", action="store_true"); a = ap.parse_args()
    live = json.loads(LIVE_PATH.read_text(encoding="utf-8"))
    vals = live.setdefault("values", {})
    today = dt.date.today().isoformat()
    report = [f"# Vienna data update {today}", ""]
    try:
        year, v = latest_jsonstat(fetch_json(EUROSTAT))
        old = (vals.get("city.pop") or {}).get("v")
        ok, why = accept("city.pop", v, old)
        if ok:
            vals["city.pop"] = {"v": v, "asOf": f"{year}-01-01", "src": "Eurostat (demo_r_d2jan, AT13)",
                                "url": "https://ec.europa.eu/eurostat/databrowser/view/demo_r_d2jan/default/table",
                                "method": "auto", "fetched": today}
            report.append(f"- city.pop: {old} → {v} (1 January {year})")
        else:
            report.append(f"- city.pop: kept {old}; new value {v} rejected ({why})")
    except Exception as e:  # source down or format changed: keep the old value
        report.append(f"- city.pop: kept old value; fetch failed ({type(e).__name__}: {e})")
    try:
        rate, as_of, url = latest_ams(dt.date.today())
        old = (vals.get("city.unemp") or {}).get("v")
        ok, why = accept("city.unemp", rate, old)
        if ok:
            vals["city.unemp"] = {"v": rate, "asOf": as_of, "src": "AMS Wien monthly labour-market report (national method)",
                                  "url": url, "method": "auto", "fetched": today}
            report.append(f"- city.unemp: {old} → {rate} ({as_of})")
        else:
            report.append(f"- city.unemp: kept {old}; new value {rate} rejected ({why})")
    except Exception as e:
        report.append(f"- city.unemp: kept old value; fetch failed ({type(e).__name__}: {e})")
    real = json.loads(REAL_PATH.read_text(encoding="utf-8"))
    try:
        bez, month = latest_ams_bez(dt.date.today())
        tot, old_tot = sum(v[0] for v in bez.values()), sum(v[0] for v in real["amsUnemp"].values())
        if 60_000 <= tot <= 250_000 and abs(tot - old_tot) / old_tot <= 0.3:
            real["amsUnemp"] = bez; real["_meta"]["amsMonth"] = month
            report.append(f"- district unemployed: {old_tot} → {tot} ({month})")
        else:
            report.append(f"- district unemployed: kept; new total {tot} rejected")
    except Exception as e:
        report.append(f"- district unemployed: kept old values; fetch failed ({type(e).__name__}: {e})")
    live["generated"] = today
    if a.dry_run:
        print("\n".join(report)); return
    LIVE_PATH.write_text(json.dumps(live, ensure_ascii=False, indent=1), encoding="utf-8")
    REAL_PATH.write_text(json.dumps(real, ensure_ascii=False, indent=1), encoding="utf-8")
    import subprocess as sp, sys
    sp.run([sys.executable, str(ROOT / "scripts" / "build_districts.py")], check=False, capture_output=True)
    REPORT_PATH.write_text("\n".join(report) + "\n", encoding="utf-8")
    print("\n".join(report))


if __name__ == "__main__":
    main()
