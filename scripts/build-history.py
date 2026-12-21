# One-off: builds src/data/history.json, Test-by-Test scores for the worm chart.
#   python3 -I scripts/build-history.py <tendulkar_csv> <cricsheet_tests_dir>
# Shape: {"tendulkar": [[startDate, innings], ...], "root": [[startDate, innings, opponent, ground], ...]}, one entry
# per Test, oldest first. innings = [[runs, notOut], ...]. Tendulkar's list only holds innings he batted in.
# Root's has one slot per England innings (1 or 2): null where he did not bat, so 1st/2nd stay in place.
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

UK = {"Lord's": "Lord's", "The Oval": "The Oval", "Trent Bridge": "Trent Bridge", "Edgbaston": "Edgbaston", "Headingley": "Headingley", "Old Trafford": "Old Trafford", "Riverside Ground, Chester-le-Street": "Chester-le-Street", "The Rose Bowl, Southampton": "Southampton", "Sophia Gardens, Cardiff": "Cardiff"}
NOCITY = {"Adelaide Oval": "Adelaide", "Melbourne Cricket Ground": "MCG", "Sydney Cricket Ground": "Sydney", "Galle International Stadium": "Galle", "Dubai International Cricket Stadium": "Dubai", "Pallekele International Cricket Stadium": "Pallekele", "Sharjah Cricket Stadium": "Sharjah"}
FIX = {"Grenada": "St George's", "Gros Islet": "St Lucia", "Barbados": "Bridgetown", "North Sound": "Antigua", "Chandigarh": "Mohali", "Melbourne": "MCG"}
def ground(v, c):
    if v in UK: return UK[v]
    if c is None: return NOCITY[v]
    return FIX.get(c, c)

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
        inns.append([runs, int(not out)] if faced else None)
    opp = [t for t in j["info"]["teams"] if t != "England"][0]
    root.append([j["info"]["dates"][0], inns, opp, ground(j["info"].get("venue"), j["info"].get("city"))])
root.sort(key=lambda x: x[0])

json.dump({"tendulkar": tend, "root": root}, open("src/data/history.json", "w"), separators=(",", ":"))
for name, a in (("tendulkar", tend), ("root", root)):
    flat = [i for t in a for i in t[1] if i]
    n, r, no = len(flat), sum(i[0] for i in flat), sum(i[1] for i in flat)
    print(name, len(a), "Tests", n, "inns", r, "runs", no, "NO", round(r / (n - no), 2), "avg")
