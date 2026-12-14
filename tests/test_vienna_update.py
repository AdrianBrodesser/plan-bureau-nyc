"""Offline tests for the Vienna data updater (no network)."""
import importlib.util, sys
spec = importlib.util.spec_from_file_location("u", "cities/vienna/scripts/update_data.py")
u = importlib.util.module_from_spec(spec); spec.loader.exec_module(u)
# AMS report: the line as it appears in the November 2026 report
t = "Arbeitsmarkt November 2026\nUnselbständig Beschäftigte\nArbeitslosenquote in % (geschätzter Wert) * 11,6% -0,2 7,6% 0,1\nvorgemerkte Arbeitslose 124.277 -1.397 -1,1%"
rate, label = u.parse_ams(t)
assert rate == 11.6 and label == "November 2026", (rate, label)
try:
    u.parse_ams("no figures here"); raise SystemExit("parse_ams should fail on bad text")
except ValueError:
    pass
# bounds and jump checks
assert u.accept("city.unemp", 11.4, 11.6)[0]
assert not u.accept("city.unemp", 25.0, 11.6)[0]
assert not u.accept("city.unemp", 7.0, 11.6)[0]
d = {"dimension": {"time": {"category": {"index": {"2024": 0, "2025": 1}}}}, "value": {"0": 2005760, "1": 2028289}}
assert u.latest_jsonstat(d) == ("2025", 2028289)
assert not u.accept("city.pop", 3_000_000, 2_028_289)[0]
print("OK")
