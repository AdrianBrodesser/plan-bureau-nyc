"""Temporary helper for the Vienna data probe: per district, short text windows from the "Bezirke in Zahlen 2024" PDFs."""
import sys, os, re, glob, subprocess
src = sys.argv[1]; notes = []
def note(title, text):
    for i in range(0, max(len(text), 1), 3900): notes.append((f"{title} #{i // 3900}", text[i:i + 3900]))
note("fails", open(src + "/fails.txt").read() if os.path.exists(src + "/fails.txt") else "none")
for f in sorted(glob.glob(src + "/biz_*.pdf")):
    L = [l.strip() for l in subprocess.run(["pdftotext", f, "-"], capture_output=True, text=True).stdout.splitlines()]
    L = [l for l in L if l]
    out = []
    for pat, before, after in [(r"^Gemeindebau/", 4, 16), (r"^Altersgruppe 65", 1, 3), (r"^15\s*[–-]\s*64 Jahre", 1, 3)]:
        for k, l in enumerate(L):
            if re.search(pat, l): out.append(" ¦ ".join(L[max(0, k - before):k + after]))
    note(os.path.basename(f)[4:6], "\n".join(out)[:3800])
for title, text in notes[:49]:
    print(f"::notice title={title}::" + text.replace("%", "%25").replace("\r", "").replace("\n", "%0A"))
