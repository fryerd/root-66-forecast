# One-off: builds src/data/history.json, Test-by-Test scores for the worm chart.
#   python3 -I scripts/build-history.py <tendulkar_csv> <cricsheet_tests_dir>
# Shape: {"tendulkar": [[startDate, [[runs, notOut], ...]], ...], "root": [...]}, one entry per Test, oldest first.
# An entry's innings list only holds innings the player batted in (a Test with none has []).
# Tendulkar: the user-supplied innings CSV (200 Tests, 329 innings, 15,921 runs; the 82 Tests Cricsheet also
#   covers agree innings by innings). Root: Cricsheet ball-by-ball Tests up to Sep 2026; later Tests come from
#   src/data/fixtures.json at run time. "retired hurt" counts as not out.
import csv, glob, json, re, sys, datetime

tend_csv, cs_dir = sys.argv[1], sys.argv[2]
by = {}
for r in csv.DictReader(open(tend_csv)):
    d = datetime.datetime.strptime(r["Date"], "%m/%d/%Y").date().isoformat()
    by.setdefault(d, []).append(r)
tend = []
for d in sorted(by):
    inns = []
    for r in sorted(by[d], key=lambda r: int(r["Inns"]) if r["Inns"].isdigit() else 99):
        m = re.fullmatch(r"(\d+)(\*?)", r["Runs"])
        if m:
            inns.append([int(m.group(1)), int(bool(m.group(2)))])
    tend.append([d, inns])

root = []
for f in glob.glob(f"{cs_dir}/*.json"):
    j = json.load(open(f))
    if not any(p == "JE Root" for t in j["info"]["players"].values() for p in t):
        continue
    inns = []
    for inn in j["innings"]:
        if inn["team"] != "England":
            continue
        runs, faced, out = 0, False, False
        for ov in inn["overs"]:
            for d in ov["deliveries"]:
                if d["batter"] == "JE Root":
                    runs += d["runs"]["batter"]; faced = True
                for w in d.get("wickets", []):
                    if w["player_out"] == "JE Root" and not w["kind"].startswith("retired"):
                        out = True
        if faced:
            inns.append([runs, int(not out)])
    root.append([j["info"]["dates"][0], inns])
root.sort(key=lambda x: x[0])

json.dump({"tendulkar": tend, "root": root}, open("src/data/history.json", "w"), separators=(",", ":"))
for name, a in (("tendulkar", tend), ("root", root)):
    flat = [i for t in a for i in t[1]]
    n, r, no = len(flat), sum(i[0] for i in flat), sum(i[1] for i in flat)
    print(name, len(a), "Tests", n, "inns", r, "runs", no, "NO", round(r / (n - no), 2), "avg")
