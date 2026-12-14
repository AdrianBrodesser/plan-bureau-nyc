#!/usr/bin/env python3
"""Write the district figures in data/live.json ("cd") from official sources where they exist.

Inputs
  data/districts.json      population 2025, foreign citizens, 2025 vote, area, neighbourhoods
  data/district_real.json  AMS unemployed by district (monthly), net pay 2024, minimum-income recipients 2023,
                           and from the "Bezirke in Zahlen 2024" fact sheets: council-housing share, residents 65+ and 15–64

Derived (marked in cdMeta)
  unemp  AMS unemployed / residents 15–64, scaled so the population-weighted mean equals Vienna's AMS rate
  pov    Vienna's at-risk-of-poverty rate, half spread evenly and half in proportion to the share on minimum income
         (minimum-income receipt is more concentrated than income poverty)
"""
import json
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
D = json.loads((ROOT / "data/districts.json").read_text(encoding="utf-8"))["districts"]
R = json.loads((ROOT / "data/district_real.json").read_text(encoding="utf-8"))
L = json.loads((ROOT / "data/live.json").read_text(encoding="utf-8"))
POV_CITY = 25.0  # model's Vienna at-risk-of-poverty rate (EU-SILC based, see SOURCES.wienArmut)

def main():
    cd, meta = L["cd"], L["cdMeta"]
    city_rate = L["values"]["city.unemp"]["v"]
    biz = R.get("biz", {})
    wa = lambda d: biz.get(d, {}).get("w1564") or D[d]["pop"] * 0.68
    al = R["amsUnemp"]
    per = {d: al[d][0] / wa(d) for d in D}
    tot_al, tot_w = sum(al[d][0] for d in D), sum(wa(d) for d in D)
    k = city_rate / (tot_al / tot_w)
    ms_city = sum(R["msRecipients"].values()) / sum(D[d]["pop"] for d in D)
    for d in D:
        c = cd[d]
        c["unemp"] = round(per[d] * k, 1)
        c["net"] = R["netPay"][d]
        c["ms"] = round(R["msRecipients"][d] / D[d]["pop"] * 100, 1)
        c["pov"] = round(POV_CITY * (0.5 + 0.5 * (c["ms"] / 100) / ms_city), 1)  # half flat, half proportional: minimum income is more concentrated than poverty
        if d in biz and biz[d].get("gb") is not None: c["gb"] = biz[d]["gb"]
        if d in biz and biz[d].get("o65") is not None: c["o65"] = round(biz[d]["o65"] / D[d]["pop"] * 100, 1)
    meta.update({
        "unemp": "AMS Wien, registered unemployed by district of residence, " + R["_meta"].get("amsMonth", "November 2026") + ", per resident aged 15–64, scaled to Vienna's AMS rate",
        "net": "Statistik Austria wage-tax statistics 2024 (Stadt Wien table): average annual net pay of employees",
        "ms": "Stadt Wien, minimum-income recipients by district 2023, as a share of the 2025 population",
        "pov": "Derived: Vienna's at-risk-of-poverty rate (~25%), half spread evenly and half in proportion to the minimum-income share",
    })
    if biz:
        meta["gb"] = "Council flats (Wiener Wohnen, city open data) as a share of occupied dwellings (Stadt Wien, 2023)"
        meta["o65"] = "Stadt Wien, Bezirke in Zahlen 2024: residents aged 65+ (1 January 2024), as a share of the 2025 population"
    L["cdMeta"] = meta
    (ROOT / "data/live.json").write_text(json.dumps(L, ensure_ascii=False, indent=1), encoding="utf-8")
    for d in sorted(D): print(d, cd[d]["name"], cd[d]["unemp"], cd[d]["net"], cd[d]["ms"], cd[d]["pov"], cd[d]["gb"], cd[d]["o65"])

if __name__ == "__main__":
    main()
