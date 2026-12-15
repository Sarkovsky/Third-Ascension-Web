"""Rebuilds the issue database for Third Ascension.

Same seeded generator as lattice_issues_database.xlsx (1,984 issues, 6,000 options),
but it writes game data instead of a workbook:
  web/data/issues.json   compact data the game loads
  data/issues.csv        one row per issue
  data/options.csv       one row per option
Run:  python3 tools/generate_issues.py
"""
import csv, json, math, os, random, sys
sys.path.insert(0, os.path.dirname(__file__))
from arch import ARCH

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TARGET = 2250
combos = sum(len(a[5]) for a in ARCH)
V = math.ceil(TARGET / combos)
TIERS = {1: "Type I - Planetary", 2: "Type II - Stellar", 3: "Type III - Galactic"}
EM = {1: 1.0, 2: 1.5, 3: 2.0}   # effect multipliers
AM = {1: 1, 2: 2, 3: 3}         # ascension-point multipliers
COMMS = ["Helium-3", "Dark-Matter Ore", "Stellar-Grade Alloys", "Antimatter Cells"]
PRE = "Kes Tal Vor Ny Ar Zan Oro Ith Cae Mer Sol Bre Hal Quo Ul Dra Eph Lun Pyr Xen Aur Cor Del Fen Gal".split()
SUF = "thara vex dion ora mere lis kan ia wyn ros tide gard nox mar dris vane".split()
FADJ = "Ember Lattice Aurora Iron Meridian Cinder Halcyon Vanguard Orbital Deepgate Sable Zenith Harbor Beacon".split()
FNOUN = "Guild Syndicate Union Cartel Assembly Fellowship Consortium".split()
RFORM = ["{P} Concord", "{P} Dominion", "{P} League", "{P} Combine", "{P} Protectorate", "{P} Syndicate"]
FIRST = "Maren Taveth Ilsa Corin Odalys Brannoch Yuki Idris Sefa Joren Lyra Kaito Amara Dov Nessa Rook Imani Tomas Vesper Anselm".split()
LAST = "Okoye Tal Voss Reyes Halden Ruun Castellan Imura Brandt Adeyemi Quill Navarro Strand Oyelaran Mbeki Sorrel Kovac".split()
COMPL = [
 ("A solar flare has scrambled gate schedules.",5,-1),("Rival analysts say the numbers are being inflated.",2,-1),
 ("A cold snap has pushed demand for power to record highs.",3,-2),("A rumor is spreading that officials are hoarding supplies.",5,-2),
 ("Insurers have pulled coverage from nearby shipping.",4,-2),("Local media is calling it a test of leadership.",2,1),
 ("A charismatic rival is gathering supporters.",2,-1),("Supply ships are two weeks overdue.",0,-1),
 ("A promising new vein has just been surveyed.",0,1),("Cheap labor has arrived from a neighboring world.",0,1),
 ("A sympathetic judge has intervened.",1,1),("A heat wave is straining cooling systems.",3,-1),
 ("Traders are nervously watching the Lumen rate.",4,-1),("A key engineer has just resigned.",3,-1),
 ("A public holiday is approaching.",5,1),("A neighboring government has offered quiet support.",4,1),
 ("Gate traffic is at a decade low.",0,-1),("A new energy technique has just been published.",3,1),
 ("The people are exhausted after a hard year.",5,-2),("A surprise surplus has eased tensions.",5,1),
 ("An old scandal has resurfaced.",1,-1),("The Ascension Council is watching closely.",6,2),
 ("Disaster relief has stretched the budget.",4,-2),("Local leaders are quarreling.",5,-1),
 ("A new trade partner is eager to deal.",4,1)]
STAT = ["Economy","Civil Freedom","Political Freedom","Energy Output","Lumen Income","Stability","Ascension Pts"]

def sc(x, m):
    return int(math.copysign(math.floor(abs(x)*m + 0.5), x)) if x else 0

issues_by, stories = {}, {}
for t in (1, 2, 3):
    used = set()
    for v in range(V):
        r = random.Random(f"story-{t}-{v}")
        while True:
            P = r.choice(PRE)+r.choice(SUF)
            if P not in used: used.add(P); break
        while True:
            P2 = r.choice(PRE)+r.choice(SUF)
            if P2 != P and P2 not in used: used.add(P2); break
        where = {1: f"the world of {P}", 2: f"the {P} system", 3: f"the {P} Reach"}[t]
        S = dict(where=where, rival="the "+r.choice(RFORM).format(P=P2),
                 faction="the "+r.choice(FADJ)+" "+r.choice(FNOUN),
                 comm=r.choice(COMMS),
                 unit={1: "district", 2: "world", 3: "system"}[t],
                 pop={1: "millions of citizens", 2: "billions of citizens across a dozen worlds", 3: "trillions of citizens across a thousand systems"}[t])
        stories[(t, v)] = (f"T{t}-S{v+1:02d}", S)

n, plan = 0, []
for t in (1, 2, 3):
    for v in range(V):
        for a in ARCH:
            if t in a[5]:
                n += 1
                issues_by[(a[0], t, v)] = f"ISS-{n:05d}"
                plan.append((a, t, v, n))

issues, issue_rows, option_rows = [], [], []
for a, t, v, n in plan:
    key, cat, title, req, fixed, _, prompt, opts = a
    sid, S = stories[(t, v)]
    S = dict(S)
    r = random.Random(f"{key}-{t}-{v}")
    S["name"] = r.choice(FIRST)+" "+r.choice(LAST)
    if fixed: S["comm"] = fixed
    comp = r.choice(COMPL) if r.random() < 0.7 else None
    iid = issues_by[(key, t, v)]
    ptxt = prompt.format(**S) + (" " + comp[0] if comp else "")
    rq = req.format(**S)
    issue_rows.append([iid, key, cat, TIERS[t], sid, title.format(**S), rq, S["where"], ptxt,
                       comp[0] if comp else "", STAT[comp[1]] if comp else "", comp[2] if comp else 0, len(opts)])
    jo = []
    for i, opt in enumerate(opts):
        ot, oc, vec, pct, fol = opt[:5]
        dec = opt[5] if len(opt) > 5 else None
        fate = opt[6] if len(opt) > 6 else None
        vec2 = [sc(x, AM[t] if j == 6 else EM[t]) for j, x in enumerate(vec)]
        if comp: vec2[comp[1]] += comp[2]
        pct2 = sc(pct, EM[t])
        fid = issues_by.get((fol, t, v)) if fol else None
        # Base option resource cost/payout (matching web/js/engine.js optionCost for neutral doctrine)
        econ, civil, polit, energy, lumen, stab, ap = vec2
        lm_raw = t * (20 * lumen + 8 * econ - 6 * (max(0, civil) + max(0, polit) + max(0, stab)) - 3 * max(0, ap) / t)
        lm_cost = math.floor(lm_raw / 5.0 + 0.5) * 5
        if abs(lm_cost) < 15 * t: lm_cost = -15 * t
        PROD_BASE = {"Cryo-Superconductors": 460, "Phase-Locked Cores": 720, "Antimatter Drives": 1080, "Astral Meta-Alloys": 1650}
        res_parts = []
        if pct2:
            if S["comm"] in PROD_BASE:
                u = max(1, min(3 * t, math.ceil((abs(pct2) / 4.0) * (150.0 / PROD_BASE[S["comm"]]) * t)))
            else:
                u = math.ceil(abs(pct2) / 4.0) * t
            res_parts.append(f"{'+' if pct2 < 0 else '-'}{u} {S['comm']}")
        if energy > 0:
            res_parts.append(f"-{math.ceil(energy / 3.0) * t} Helium-3")
        elif energy < 0:
            res_parts.append(f"+{math.ceil(-energy / 4.0) * t} Helium-3")
        if cat in ("Military", "Security") and stab > 0:
            res_parts.append(f"-{2 * t} Stellar-Grade Alloys")
        if cat == "Science" and ap >= 5:
            res_parts.append(f"-{t} Antimatter Cells")
        d_trust, d_dec = (dec[0], dec[1]) if dec is not None else (0, 0)
        option_rows.append([f"{iid}-{'ABCD'[i]}", iid, key, cat, TIERS[t], i+1, 'ABCD'[i], ot.format(**S), oc.format(**S),
                            lm_cost, "; ".join(res_parts), *vec2, d_trust, d_dec, fate or "", S["comm"] if pct2 else "", pct2 or 0, fid or ""])
        o = {"x": ot.format(**S), "q": oc.format(**S), "d": vec2}
        if pct2: o["c"] = S["comm"]; o["p"] = pct2
        if fid: o["f"] = fid
        if dec is not None: o["dec"] = list(dec)
        if fate: o["fate"] = fate
        jo.append(o)
    issues.append({"id": iid, "k": key, "c": cat, "t": t, "s": sid, "ti": title.format(**S),
                   "rq": rq, "p": ptxt, "o": jo})

os.makedirs(os.path.join(ROOT, "web", "data"), exist_ok=True)
os.makedirs(os.path.join(ROOT, "data"), exist_ok=True)
with open(os.path.join(ROOT, "web", "data", "issues.json"), "w", encoding="utf-8") as f:
    json.dump(issues, f, ensure_ascii=False, separators=(",", ":"))
with open(os.path.join(ROOT, "data", "issues.csv"), "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f)
    w.writerow(["Issue ID","Family","Category","Tier","Storyline","Title","Requirement","Setting","Prompt","Complication","Complication Stat","Complication Δ","# Options"])
    w.writerows(issue_rows)
with open(os.path.join(ROOT, "data", "options.csv"), "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f)
    w.writerow(["Option ID","Issue ID","Family","Category","Tier","Option #","Key","Option Text","Consequence",
                "Base Lumen Δ (Lm)","Base Resource Δ"] + ["Δ "+s for s in STAT] + ["Δ Civic Trust","Δ Decadence","Fate","Commodity","Commodity Price Δ%","Follow-On Issue ID"])
    w.writerows(option_rows)
print("issues", len(issues), "options", len(option_rows))
