# One-off: builds src/data/history.json, Test-by-Test scores for the worm chart.
#   python3 -I scripts/build-history.py <tendulkar_csv> <cricsheet_tests_dir>
# Innings are [runs, notOut, ballsFaced]; balls is left off where the source has none.
# Shape: {"tendulkar": [[startDate, innings], ...], "root"/"kohli"/...: [[startDate, innings, opponent, ground], ...]}, one entry
# per Test, oldest first. innings = [[runs, notOut], ...]. Tendulkar's list only holds innings he batted in.
# Cricsheet players have one slot per England innings (1 or 2): null where he did not bat, so 1st/2nd stay in place.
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
            bf = r["BF"].strip()
            inns.append([int(m.group(1)), int(bool(m.group(2)))] + ([int(bf)] if bf.isdigit() else []))  # 3rd = balls faced, if the CSV has it
    tend.append([d, inns])

UK = {"Lord's": "Lord's", "The Oval": "The Oval", "Trent Bridge": "Trent Bridge", "Edgbaston": "Edgbaston", "Headingley": "Headingley", "Old Trafford": "Old Trafford", "Riverside Ground, Chester-le-Street": "Chester-le-Street", "The Rose Bowl, Southampton": "Southampton", "Sophia Gardens, Cardiff": "Cardiff"}
NOCITY = {"Adelaide Oval": "Adelaide", "Melbourne Cricket Ground": "MCG", "Sydney Cricket Ground": "Sydney", "Galle International Stadium": "Galle", "Dubai International Cricket Stadium": "Dubai", "Pallekele International Cricket Stadium": "Pallekele", "Sharjah Cricket Stadium": "Sharjah", "Perth Stadium": "Perth"}
FIX = {"Grenada": "St George's", "Gros Islet": "St Lucia", "Barbados": "Bridgetown", "North Sound": "Antigua", "Chandigarh": "Mohali", "Melbourne": "MCG", "Bangalore": "Bengaluru", "Jamaica": "Kingston", "Trinidad": "Port of Spain", "Dominica": "Roseau"}
def ground(v, c):
    if v in UK: return UK[v]
    if c is None: return NOCITY.get(v, v)
    return FIX.get(c, c)

def from_cricsheet(name, team):
    """One entry per Test the player was in the XI for: [start date, [innings slots], opponent, ground]."""
    out = []
    for f in glob.glob(f"{cs_dir}/*.json"):
        j = json.load(open(f))
        if not any(p == name for t in j["info"]["players"].get(team, []) for p in [t]):
            continue
        inns = []
        for inn in j["innings"]:
            if inn["team"] != team:
                continue
            runs, balls, faced, out_ = 0, 0, False, False
            for ov in inn["overs"]:
                for d in ov["deliveries"]:
                    if d["batter"] == name:
                        runs += d["runs"]["batter"]; faced = True
                        if "wides" not in d.get("extras", {}): balls += 1  # a wide is not a ball faced
                    for w in d.get("wickets", []):
                        if w["player_out"] == name and w["kind"] != "retired hurt" and w["kind"] != "retired not out":
                            out_ = True
            inns.append([runs, int(not out_), balls] if faced else None)
        opp = [t for t in j["info"]["teams"] if t != team][0]
        out.append([j["info"]["dates"][0], inns, opp, ground(j["info"].get("venue"), j["info"].get("city"))])
    out.sort(key=lambda x: x[0])
    return out

# Cricsheet-sourced players: key -> (Cricsheet name, team)
PLAYERS = {"root": ("JE Root", "England"), "kohli": ("V Kohli", "India"), "brook": ("HC Brook", "England"), "smith": ("SPD Smith", "Australia"), "williamson": ("KS Williamson", "New Zealand")}
data = {"tendulkar": tend}
for key, (nm, team) in PLAYERS.items():
    data[key] = from_cricsheet(nm, team)
# Root's history stops at the end of the baseline in root.json (Sep 2026): Tests after that come from fixtures.json, so
# a newer Cricsheet download must not add them a second time.
data["root"] = [t for t in data["root"] if t[0] < "2026-12-01"]

json.dump(data, open("src/data/history.json", "w"), separators=(",", ":"))
for name, a in data.items():
    flat = [i for t in a for i in t[1] if i]
    n, r, no = len(flat), sum(i[0] for i in flat), sum(i[1] for i in flat)
    withb = [i for i in flat if len(i) > 2]
    sr = round(100 * sum(i[0] for i in withb) / sum(i[2] for i in withb), 2)
    print(name, len(a), "Tests", n, "inns", r, "runs", no, "NO", round(r / (n - no), 2), "avg", sr, "SR", len(flat) - len(withb), "without balls")
