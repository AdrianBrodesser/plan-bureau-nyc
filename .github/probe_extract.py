"""Temporary helper for the Vienna data probe: council flats per district, de-duplicated."""
import sys, json
from collections import defaultdict
d = json.load(open(sys.argv[1] + "/gb1.json")); fs = [f["properties"] for f in d["features"]]
raw = defaultdict(int); byname = {}; dup = defaultdict(list)
for p in fs:
    raw[p["BEZIRK"]] += p["WOHNUNGSANZAHL"] or 0
    k = (p["BEZIRK"], (p["HOFNAME"] or "").strip().upper())
    dup[k].append(p["WOHNUNGSANZAHL"] or 0)
ded = defaultdict(int)
for (b, n), v in dup.items(): ded[b] += max(v)
multi = sorted(((b, n, v) for (b, n), v in dup.items() if len(v) > 1), key=lambda x: -sum(x[2]))[:15]
msg = f"features {len(fs)}, unique estates {len(dup)}\\nraw {sum(raw.values())} dedup {sum(ded.values())}\\nDEDUP " + json.dumps(dict(sorted(ded.items()))) + "\\nTOP DUPES " + json.dumps(multi, ensure_ascii=False)[:2500]
print("::notice title=gb::" + msg.replace("%", "%25").replace("\\n", "%0A"))
