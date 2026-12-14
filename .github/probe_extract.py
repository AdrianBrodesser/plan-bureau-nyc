"""Temporary helper for the Vienna data probe: prints short extracts as run annotations."""
import sys, os, re, glob, html, json
src = sys.argv[1]; notes = []
def note(title, text):
    for i in range(0, max(len(text), 1), 3900): notes.append((f"{title} #{i // 3900}", text[i:i + 3900]))
note("fails", open(src + "/fails.txt").read() if os.path.exists(src + "/fails.txt") else "none")
t = open(src + "/ms_bez.html", encoding="utf-8", errors="replace").read()
txt = re.sub(r"[ \t]+", " ", html.unescape(re.sub(r"<[^>]+>", " | ", t)))
txt = re.sub(r"(\s*\|\s*)+", " | ", txt)
i = txt.find("Gemeindebezirke"); note("ms_ctx", txt[max(0, i - 200): i + 3500] if i >= 0 else "no Gemeindebezirke")
fs = sorted(glob.glob(src + "/bez_*.json"))
note("json_files", "\n".join(f"{f} {os.path.getsize(f)}" for f in fs))
def walk(o, path="", out=None, depth=0):
    if out is None: out = []
    if isinstance(o, dict):
        for k, v in o.items(): walk(v, f"{path}.{k}", out, depth + 1)
    elif isinstance(o, list):
        out.append(f"{path}[{len(o)}] " + (json.dumps(o[0], ensure_ascii=False)[:160] if o else ""))
        if o and isinstance(o[0], (dict, list)): walk(o[0], path + "[0]", out, depth + 1)
    else: out.append(f"{path} = {str(o)[:120]}")
    return out
fav = next((f for f in fs if "favoriten" in f), None)
if fav:
    raw = open(fav, encoding="utf-8", errors="replace").read()
    try: note("fav_struct", "\n".join(walk(json.loads(raw))))
    except Exception as e: note("fav_raw", raw[:3900])
for title, text in notes[:48]:
    print(f"::notice title={title}::" + text.replace("%", "%25").replace("\r", "").replace("\n", "%0A"))
