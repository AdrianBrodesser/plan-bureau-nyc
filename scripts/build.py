#!/usr/bin/env python3
"""Assemble the single-page sites.
NYC:    src/ + data/ + geo/                      -> dist/index.html        (build/model.js for tests)
Vienna: cities/vienna/{src,data,geo} + shell     -> dist/vienna/index.html (build/vienna_model.js)
The shell (src/shell.html) is shared; each city brings its own fonts, colour layer, skyline and data."""
import json, base64
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STAR = '<svg class="star" viewBox="0 0 24 24" aria-hidden="true"><polygon points="12,1.5 14.6,9 22.5,9 16.1,13.7 18.6,21.5 12,16.7 5.4,21.5 7.9,13.7 1.5,9 9.4,9"/></svg>'
SHIELD = '<svg class="vshield" viewBox="0 0 20 24" aria-hidden="true"><path d="M1,1 H19 V12 C19,18 14,21.5 10,23 C6,21.5 1,18 1,12 Z" fill="#C8102E" stroke="#fff" stroke-width="1.6"/><path d="M8.2,4 h3.6 v5.6 h5.2 v3.6 h-5.2 v7 h-3.6 v-7 h-5.2 v-3.6 h5.2Z" fill="#fff"/></svg>'

CITIES = {
    "nyc": dict(src=ROOT / "src", data=ROOT / "data", geo=ROOT / "geo" / "cd_simpl.json", out=ROOT / "dist" / "index.html", model_out=ROOT / "build" / "model.js",
                fonts=(("Alfa Slab One", "alfa-slab-one.woff", "400"), ("Fredoka", "fredoka.woff", "300 700"), ("Caveat", "caveat-bold.woff", "400 700")),
                theme=None, repl={}),
    "vienna": dict(src=ROOT / "cities" / "vienna" / "src", data=ROOT / "cities" / "vienna" / "data", geo=ROOT / "cities" / "vienna" / "geo" / "bezirke_simpl.json",
                   out=ROOT / "dist" / "vienna" / "index.html", model_out=ROOT / "build" / "vienna_model.js",
                   fonts=(("Jost", "jost.woff", "400 800"),),
                   theme=ROOT / "cities" / "vienna" / "theme.css",
                   repl={"Plan Bureau NYC": "Plan Bureau Vienna", '<html lang="en">': '<html lang="en" data-city="vienna">',
                         STAR: SHIELD, "<span>Plan the city</span>": "<span>Plan Vienna</span>"},
                   skyline=ROOT / "cities" / "vienna" / "skyline.txt"),
}


def build(name):
    c = CITIES[name]
    data = c["data"]
    live = json.loads((data / "live.json").read_text()) if (data / "live.json").exists() else {"generated": None, "values": {}, "cd": {}}
    manual = json.loads((data / "manual.json").read_text())
    site = json.loads((data / "site.json").read_text()) if (data / "site.json").exists() else {}
    updates = json.loads((data / "updates.json").read_text()) if (data / "updates.json").exists() else []
    extra = ""
    if (data / "districts.json").exists():
        extra = "const DISTRICT_DATA = " + (data / "districts.json").read_text().replace("\n", "") + ";\n"
    shell = (ROOT / "src" / "shell.html").read_text()
    model = (c["src"] / "model_head.js").read_text() + (c["src"] / "model_body.js").read_text()
    cd_fallback = json.dumps(live.get("cd") or {}, separators=(",", ":"))
    ui = (c["src"] / "ui.js").read_text().replace("/*CDGEO*/", c["geo"].read_text().strip()).replace("/*CDDATA*/", cd_fallback)
    inject = ("const LIVE_DATA = " + json.dumps(live, separators=(",", ":"), ensure_ascii=False) + ";\nconst MANUAL_DATA = " + json.dumps(manual, separators=(",", ":"), ensure_ascii=False)
              + ";\nconst SITE_CONFIG = " + json.dumps(site, separators=(",", ":"), ensure_ascii=False) + ";\nconst UPDATES_DATA = " + json.dumps(updates, separators=(",", ":"), ensure_ascii=False) + ";\n" + extra)
    faces = ""
    for fam, fn, wt in c["fonts"]:
        b64 = base64.b64encode((ROOT / "fonts" / fn).read_bytes()).decode()
        faces += f'@font-face{{font-family:"{fam}";src:url(data:font/woff;base64,{b64}) format("woff");font-weight:{wt};font-display:swap}}\n'
    shell = shell.replace("/*FONTS*/", faces)
    if c.get("theme") and c["theme"].exists():
        shell = shell.replace("</style>\n</head>", c["theme"].read_text() + "</style>\n</head>", 1)
    if c.get("skyline") and c["skyline"].exists():
        a = shell.index('<svg class="skyline"'); a = shell.index('<path d="', a) + len('<path d="'); b = shell.index('"', a)
        shell = shell[:a] + c["skyline"].read_text().strip() + shell[b:]
    for k, v in c.get("repl", {}).items():
        shell = shell.replace(k, v)
    html = shell.replace("/*MODEL*/", inject + model).replace("/*UI*/", ui)
    c["out"].parent.mkdir(parents=True, exist_ok=True)
    c["out"].write_text(html)
    (ROOT / "dist" / ".nojekyll").write_text("")
    c["model_out"].parent.mkdir(exist_ok=True)
    c["model_out"].write_text(inject + model if name != "nyc" else model)
    print(f"{name}: {c['out'].relative_to(ROOT)} {len(html) // 1024} KB, data generated {live.get('generated')}")


def main():
    import sys
    for n in (sys.argv[1:] or CITIES):
        build(n)


if __name__ == "__main__":
    main()
