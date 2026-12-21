# One-off: builds src/data/history.json (innings-by-innings Test scores for the worm chart).
#   python3 -I scripts/build-history.py <tendulkar_csv> <cricsheet_tests_dir>
# Tendulkar: the user-supplied innings CSV (totals verified: 15,921 runs, 329 inns, 33 NO; the 82 Tests
#   Cricsheet also covers agree innings-by-innings). Root: Cricsheet ball-by-ball Tests (to Sep 2026);
#   later Tests come from src/data/fixtures.json at run time. "retired hurt" counts as not out.
import csv, glob, json, re, sys, datetime

tend_csv, cs_dir = sys.argv[1], sys.argv[2]
tend = []
for r in csv.DictReader(open(tend_csv)):
    m = re.fullmatch(r"(\d+)(\*?)", r["Runs"])
    if not m:
        continue  # DNB
    d = datetime.datetime.strptime(r["Date"], "%m/%d/%Y").date().isoformat()
    tend.append([d, int(m.group(1)), int(bool(m.group(2)))])
tend.sort(key=lambda x: x[0])  # stable: keeps innings order within a Test

root = []
for f in glob.glob(f"{cs_dir}/*.json"):
    j = json.load(open(f))
    if not any(p == "JE Root" for t in j["info"]["players"].values() for p in t):
        continue
    date = j["info"]["dates"][0]
    for inn in j["innings"]:
        runs, faced, out = 0, False, False
        for ov in inn["overs"]:
            for d in ov["deliveries"]:
                if d["batter"] == "JE Root":
                    runs += d["runs"]["batter"]; faced = True
                for w in d.get("wickets", []):
                    if w["player_out"] == "JE Root" and not w["kind"].startswith("retired"):
                        out = True
        if faced or out:
            root.append([date, runs, int(not out), inn_order := len(root)])
root.sort(key=lambda x: (x[0], x[3]))
root = [x[:3] for x in root]

json.dump({"tendulkar": tend, "root": root}, open("src/data/history.json", "w"), separators=(",", ":"))
for name, a in (("tendulkar", tend), ("root", root)):
    n, r, no = len(a), sum(x[1] for x in a), sum(x[2] for x in a)
    print(name, n, "inns", r, "runs", no, "NO", round(r / (n - no), 2), "avg")
