"""Build per-round ability impact data from the GRID VALORANT feeds.

Usage:
  python build_data.py                 # every Cloud9 (VCT Americas) series
  python build_data.py 2843069 2819676 # specific series ids
  python build_data.py --team "Sentinels"

Reads the licensed data from STL_DATA_DIR (default ../stl-hackathon-2026-grid-starter)
and writes derived JSON to ./data (git-ignored: it contains licensed data).
"""
import csv, json, math, os, re, sys, pathlib, urllib.request
from collections import defaultdict
from datetime import datetime
from compression import zstd  # Python 3.14+

HERE = pathlib.Path(__file__).parent
DATA_DIR = pathlib.Path(os.environ.get("STL_DATA_DIR", HERE.parent / "stl-hackathon-2026-grid-starter"))
OUT = HERE / "data"

def ts(s):
    return datetime.fromisoformat(s.replace("Z", "+00:00")).timestamp()


def dist(a, b):
    return math.hypot(a[0] - b[0], a[1] - b[1])


def read(path):
    with zstd.open(path, "rt", encoding="utf-8") as f:
        for line in f:
            yield json.loads(line)


# --- Impact model tunables -------------------------------------------------
CRUCIAL_SCORE = 30  # score at or above which a cast is "crucial"
SUPPORT_SCORE = 10  # score at or above which a cast "helped" (apoyo)


def RAY(length, width=700):
    return ("ray", length, width)


def AREA(radius):
    return ("area", radius)


# Where each ability acts. The feed has no landing point, so directional utility is modelled as a
# capsule along the aim (cast point -> length cm, half-width cm) and the rest as a radius.
# Kinds: smoke, wall, blind (flash/stun/slow), info, damage, move, heal.
ABILITIES = {
    "dark-cover": ("smoke", RAY(4500)), "sky-smoke": ("smoke", AREA(3500)), "nebula-dissipate": ("smoke", AREA(4000)),
    "stars": ("smoke", AREA(4000)), "cloudburst": ("smoke", RAY(1200)), "cove": ("smoke", RAY(1500)),
    "poison-cloud": ("smoke", RAY(1800)), "ruse": ("smoke", AREA(3500)), "cyber-cage": ("smoke", RAY(1500)),
    "viper's-pit": ("smoke", AREA(1800)),
    "toxic-screen": ("wall", RAY(5000, 500)), "high-tide": ("wall", RAY(4000, 500)), "cascade": ("wall", RAY(2500, 600)),
    "shear": ("wall", RAY(1200)), "barrier-orb": ("wall", RAY(800)), "barrier-mesh": ("wall", RAY(800)),
    "fast-lane": ("wall", RAY(3500, 500)), "contingency": ("wall", RAY(3000, 600)),
    "paranoia": ("blind", RAY(3500, 600)), "flashpoint": ("blind", RAY(1800)), "flash-drive": ("blind", RAY(1800)),
    "guiding-light": ("blind", RAY(2500)), "arc-rose": ("blind", RAY(1000)), "blindside": ("blind", RAY(1800)),
    "dizzy": ("blind", RAY(2000)), "meddle": ("blind", RAY(1800)), "fault-line": ("blind", RAY(4000, 600)),
    "rolling-thunder": ("blind", RAY(3500, 1000)), "seize": ("blind", RAY(2000)), "nightfall": ("blind", RAY(4000, 1200)),
    "gravnet": ("blind", RAY(1500)), "slow-orb": ("blind", RAY(1200)), "relay-bolt": ("blind", RAY(1500)),
    "nova-pulse": ("blind", AREA(3500)), "gravity-well": ("blind", AREA(3500)), "null-cmd": ("blind", AREA(3500)),
    "undercut": ("blind", RAY(2500)), "saturate": ("blind", RAY(2000)), "reckoning": ("blind", RAY(3000, 1000)),
    "thrash": ("blind", RAY(3000)), "steel-garden": ("blind", AREA(3000)), "lockdown": ("blind", AREA(3000)),
    "special-delivery": ("blind", RAY(2500)), "convergent-paths": ("blind", RAY(3000)),
    "recon-bolt": ("info", RAY(3000, 1500)), "owl-drone": ("info", RAY(2500, 1200)), "haunt": ("info", RAY(3000, 1500)),
    "prowler": ("info", RAY(2000)), "trailblazer": ("info", RAY(2000)), "spycam": ("info", AREA(2500)),
    "sonic-sensor": ("info", AREA(1500)), "alarmbot": ("info", AREA(1500)), "trapwire": ("info", AREA(1200)),
    "stealth-drone": ("info", RAY(2500, 1200)), "wingman": ("info", RAY(2000)), "seekers": ("info", AREA(4000)),
    "neural-theft": ("info", AREA(4000)), "fakeout": ("info", RAY(2000)), "zero-point": ("info", RAY(2500)),
    "healing-orb": ("heal", AREA(800)), "regrowth": ("heal", AREA(1500)), "pick-me-up": ("heal", AREA(800)),
    "stim-beacon": ("heal", AREA(1200)), "resurrection": ("heal", AREA(800)), "not-dead-yet": ("heal", AREA(800)),
    "high-gear": ("move", AREA(1500)), "tailwind": ("move", AREA(1500)), "updraft": ("move", AREA(1500)),
    "shrouded-step": ("move", AREA(1500)), "from-the-shadows": ("move", AREA(2000)), "gatecrash": ("move", AREA(2000)),
    "dimensional-drift": ("move", AREA(2000)), "blast-pack": ("move", AREA(1500)), "rendezvous": ("move", AREA(1500)),
    "light-speed": ("move", AREA(1500)), "refract": ("move", AREA(1500)), "double-tap": ("move", AREA(1500)),
}
DEFAULT_ABILITY = ("damage", AREA(1800))
WINDOW = {"smoke": 15, "wall": 18, "blind": 6, "info": 10, "damage": 8, "move": 6, "heal": 10}
BLOCKING = {"smoke", "wall", "blind"}


def ability_kind(ab):
    return ABILITIES.get(ab, DEFAULT_ABILITY)


def zone_dist(c, p):
    """Distance from point p to the cast's effect zone (0 inside)."""
    shape = ability_kind(c["ability"])[1]
    if shape[0] == "ray" and c.get("view"):
        vx, vy = c["view"]
        n = math.hypot(vx, vy)
        if n > 1e-6:
            vx, vy = vx / n, vy / n
            dx, dy = p[0] - c["pos"][0], p[1] - c["pos"][1]
            along = max(0.0, min(shape[1], dx * vx + dy * vy))
            return max(0.0, math.hypot(dx - along * vx, dy - along * vy) - shape[2])
        return max(0.0, dist(p, c["pos"]) - shape[2])
    radius = shape[1] if shape[0] == "area" else shape[2]
    return max(0.0, dist(p, c["pos"]) - radius)


def score_cast(c, ctx):
    """Score one cast from what happened in its effect zone during its effect window.

    ctx: kills, obs (every observed player position: (t, player, team, pos)), damages, plant, won.
    Crucial when it stops/blocks enemies or opens space with few losses; "support" when it
    contained enemies, protected teammates, gave info or held a zone without anyone dying.
    Returns (score, metrics). Pure function so it can be tested.
    """
    kind = ability_kind(c["ability"])[0]
    setup = c["t"] < 0  # placed before the round went live (buy phase setups)
    t0 = max(c["t"], 0.0)
    t1 = t0 + WINDOW[kind] + (20 if setup else 0)
    within = lambda t: t0 <= t <= t1
    inz = lambda p: p is not None and zone_dist(c, p) <= 0

    near_kills = near_deaths = 0
    stopped, dead = set(), set()
    for k in ctx["kills"]:
        if not within(k["t"]) or not inz(k["vpos"]):
            continue
        if k["kteam"] == c["team"] and k["vteam"] != c["team"]:
            near_kills += 1
            stopped.add(k["victim"])
        elif k["vteam"] == c["team"]:
            near_deaths += 1
            dead.add(k["victim"])
    seen = {pl for t, pl, team, pos in ctx["obs"] if team != c["team"] and within(t) and inz(pos)}
    hurt = {d["victim"] for d in ctx["damages"] if d["vteam"] == c["team"] and within(d["t"]) and inz(d["vpos"])}
    team_dead_window = {k["victim"] for k in ctx["kills"] if k["vteam"] == c["team"] and within(k["t"])}
    protected = hurt - team_dead_window

    m = {"kind": kind, "abilityDmg": c["dmg"], "abilityKills": c["akills"], "nearKills": near_kills,
         "nearDeaths": near_deaths, "enemiesStopped": len(stopped), "enemiesSeen": len(seen)}
    if setup:
        m["setup"] = True
    s = 30 * c["akills"] + 0.25 * c["dmg"] + 14 * near_kills - 9 * near_deaths

    contained = len(seen - stopped)
    if contained and near_deaths == 0 and kind in BLOCKING | {"damage"}:
        m["contained"] = contained
        s += 5 * min(contained, 3)
    if protected and kind in BLOCKING | {"heal"}:
        m["protected"] = len(protected)
        s += 4 * min(len(protected), 3)
    if kind == "info" and seen:
        m["spotted"] = len(seen)
        s += 3 * min(len(seen), 3)
        if any(k["kteam"] == c["team"] and k["vteam"] != c["team"] and within(k["t"]) for k in ctx["kills"]):
            m["infoKill"] = True
            s += 4

    # Escape: blinding/smoking right after losing a nearby teammate, and the caster lived on.
    if kind in BLOCKING and not setup:
        lost_mate = any(k["vteam"] == c["team"] and k["victim"] != c["player"] and t0 - 5 <= k["t"] <= t0
                        and k["vpos"] and dist(k["vpos"], c["pos"]) <= 2500 for k in ctx["kills"])
        caster_died = any(k["victim"] == c["player"] and t0 <= k["t"] <= t0 + 10 for k in ctx["kills"])
        if lost_mate and not caster_died:
            m["savedLife"] = True
            s += 10

    plant = ctx["plant"]
    if c["side"] == "defender":
        far = plant is None or plant.get("pos") is None or zone_dist(c, plant["pos"]) > 2500
        if setup and kind != "move" and far:
            m["zoneHeld"] = True
            s += 10
        if plant is None and seen and kind in BLOCKING:
            m["plantDenied"] = True
            s += 6
        elif plant is not None and seen and kind in BLOCKING and plant["t"] - t0 > 15:
            m["plantDelayedS"] = round(plant["t"] - t0, 1)
            s += 4
    else:
        if plant is not None and plant.get("pos") and kind in BLOCKING and 0 <= plant["t"] - t0 <= 40 \
                and zone_dist(c, plant["pos"]) <= 2500:
            m["coveredPlant"] = True
            s += 8
        elif plant is not None and 0 <= plant["t"] - t0 <= 20:
            m["ledToPlant"] = True
            s += 6
        if near_kills and near_deaths == 0:
            m["cleanEntry"] = True
            s += 6
    if ctx["won"]:
        s *= 1.2
    return round(s, 1), m


def tier(score):
    return "crucial" if score >= CRUCIAL_SCORE else "apoyo" if score >= SUPPORT_SCORE else "negativa" if score < 0 else "neutral"


def blank_round(n, start):
    return {"n": n, "start": start, "actionStart": None, "end": None, "winner": None,
            "winType": None, "plant": None, "sides": {}, "loadout": {}, "casts": [],
            "kills": [], "damages": [], "charges": {}, "track": []}


def track_positions(rnd, gid, t_abs, e):
    """Every player position any event reveals (actor/target state or the partial seriesState) -> replay samples."""
    for who in (e.get("actor"), e.get("target")):
        if who and who.get("type") == "player":
            p = ((who.get("state") or {}).get("game") or {}).get("position")
            if p:
                rnd["track"].append((t_abs, who["id"], p["x"], p["y"]))
    for g in (e.get("seriesState") or {}).get("games") or []:
        if g.get("id") == gid:
            for tm in g.get("teams") or []:
                for pl in tm.get("players") or []:
                    if pl.get("position"):
                        rnd["track"].append((t_abs, pl["id"], pl["position"]["x"], pl["position"]["y"]))


def compact_track(samples, base, end):
    """{player: [[t, x, y], ...]} relative to `base`, deduplicated and thinned to one sample per 0.2 s."""
    out = defaultdict(list)
    for ta, pid, x, y in sorted(samples):
        t = round(ta - base, 1)
        if end is not None and t > end + 1:
            continue
        pts = out[pid]
        if pts and (t - pts[-1][0] < 0.2 or (pts[-1][1] == round(x) and pts[-1][2] == round(y))):
            continue
        pts.append([t, round(x), round(y)])
    return dict(out)


def build_series(sid):
    feed = DATA_DIR / "val" / f"events_{sid}_grid.jsonl.zst"
    sup_path = DATA_DIR / "val-ability-supplements" / f"{sid}.jsonl.zst"
    sup = {}
    if sup_path.exists():
        for r in read(sup_path):
            if r["in_grid"]:
                sup[r["grid_event_id"]] = r

    games, rolled_back, teams, players, cost_seen = {}, set(), {}, {}, {}
    density = defaultdict(list)  # map -> positions (map silhouette)
    rnd = game = None
    last_cast = {}  # (player, ability) -> cast, for ability damage attribution

    for env in read(feed):
        t_abs = ts(env["occurredAt"])
        for e in env["events"]:
            typ = e["type"]
            if typ == "series-!started-game":
                rolled_back.add(e["target"]["id"])
                continue
            if typ == "game-started-round":
                g = e["actor"]["state"]
                gid = g["id"]
                game = games.setdefault(gid, {"id": gid, "map": g["map"]["name"], "bounds": g["map"]["bounds"],
                                              "number": g.get("sequenceNumber"), "rounds": [], "teams": {}, "agents": {}})
                for tm in g["teams"]:
                    teams[tm["id"]] = tm["name"]
                    game["teams"][tm["id"]] = tm["name"]
                    for p in tm["players"]:
                        players[p["id"]] = {"name": p["name"], "team": tm["id"],
                                            "agent": (p.get("character") or {}).get("name")}
                        game["agents"][p["id"]] = (p.get("character") or {}).get("name")
                rnd = blank_round(e["target"]["state"]["sequenceNumber"], t_abs)
                game["rounds"].append(rnd)
                last_cast.clear()
                continue
            if rnd is None:
                continue
            track_positions(rnd, game["id"], t_abs, e)
            if typ == "round-ended-freezetime" and e.get("seriesState"):
                rnd["actionStart"] = t_abs
                for g in e["seriesState"].get("games", []):
                    if g["id"] != game["id"]:
                        continue
                    for tm in g["teams"]:
                        rnd["sides"][tm["id"]] = tm.get("side")
                        rnd["loadout"][tm["id"]] = tm.get("loadoutValue")
                        for p in tm["players"]:
                            rnd["charges"][p["id"]] = sum(a.get("charges", 0) for a in p.get("abilities") or [])
                continue
            if typ == "player-used-ability":
                a = e["actor"]["state"]
                ab = e["target"]["id"]
                cost = -(e["actor"].get("stateDelta", {}).get("game", {}).get("loadoutValue") or 0)
                if cost > 0:
                    cost_seen[ab] = max(cost_seen.get(ab, 0), cost)
                s = sup.get(e["id"])
                pos = view = None
                if s and s.get("interpolated") and s["quality"] in ("ok", "missing_after", "missing_before"):
                    ip = s["interpolated"]
                    pos, view = (ip["position"]["x"], ip["position"]["y"]), (ip["view"]["x"], ip["view"]["y"])
                elif a.get("game", {}).get("position"):
                    pos = (a["game"]["position"]["x"], a["game"]["position"]["y"])
                if pos is None:
                    continue
                c = {"ta": t_abs, "player": a["id"], "team": a.get("teamId"), "side": a.get("side"),
                     "ability": ab, "slot": s["slot"] if s else None, "cost": max(cost, 0),
                     "pos": pos, "view": view, "dmg": 0, "akills": 0}
                rnd["casts"].append(c)
                last_cast[(a["id"], ab)] = c
                density[game["map"]].append(pos)
            elif typ == "player-damaged-player":
                da, dv = e["actor"]["state"], e["target"]["state"]
                ap, vp = da.get("game", {}).get("position"), dv.get("game", {}).get("position")
                rnd["damages"].append({"ta": t_abs, "attacker": da["id"], "ateam": da.get("teamId"), "victim": dv["id"],
                                       "vteam": dv.get("teamId"), "apos": (ap["x"], ap["y"]) if ap else None,
                                       "vpos": (vp["x"], vp["y"]) if vp else None})
                for src in e["actor"].get("stateDelta", {}).get("round", {}).get("damageDealtSources", []):
                    c = last_cast.get((e["actor"]["id"], src["source"]["name"]))
                    if c:
                        c["dmg"] += src.get("damageAmount", 0)
            elif typ == "player-killed-player":
                ka, kv = e["actor"]["state"], e["target"]["state"]
                wk = e["actor"].get("stateDelta", {}).get("round", {}).get("weaponKills", {}) or {}
                weapon = next(iter(wk), None)
                c = last_cast.get((ka["id"], weapon))
                if c:
                    c["akills"] += 1
                kp, vp = ka.get("game", {}).get("position"), kv.get("game", {}).get("position")
                k = {"ta": t_abs, "killer": ka["id"], "victim": kv["id"], "kteam": ka.get("teamId"),
                     "vteam": kv.get("teamId"), "weapon": weapon,
                     "kpos": (kp["x"], kp["y"]) if kp else None, "vpos": (vp["x"], vp["y"]) if vp else None}
                rnd["kills"].append(k)
                if k["vpos"]:
                    density[game["map"]].append(k["vpos"])
            elif typ == "player-completed-plantBomb":
                p = e["actor"]["state"]
                pos = p.get("game", {}).get("position")
                rnd["plant"] = {"ta": t_abs, "player": p["id"], "pos": (pos["x"], pos["y"]) if pos else None}
            elif typ == "team-won-round":
                rnd["winner"] = e["actor"]["id"]
                rnd["winType"] = e["actor"].get("stateDelta", {}).get("round", {}).get("winType")
                rnd["end"] = t_abs

    return {gid: g for gid, g in games.items() if gid not in rolled_back}, teams, players, cost_seen, density


def finalize(sid, meta_row, games, teams, players):
    out_games = []
    for g in sorted(games.values(), key=lambda g: g["number"] or 0):
        # The same round number can appear twice after a feed hiccup; keep the last.
        rounds = {r["n"]: r for r in g["rounds"] if r["winner"]}
        clean = []
        for r in sorted(rounds.values(), key=lambda r: r["n"]):
            # Times relative to the end of the buy phase: negative = setup placed before the round went live.
            base = r["actionStart"] or r["start"]
            for item in r["casts"] + r["kills"] + r["damages"] + ([r["plant"]] if r["plant"] else []):
                item["t"] = round(item.pop("ta") - base, 2)
            r["end"] = round(r["end"] - base, 2)
            # Cast positions come from the 5 Hz supplement: the most precise samples we have.
            track = compact_track(r["track"] + [(c["t"] + base, c["player"], *c["pos"]) for c in r["casts"]], base, r["end"])
            obs = [(c["t"], c["player"], c["team"], c["pos"]) for c in r["casts"]]
            for d in r["damages"]:
                obs += [(d["t"], d["attacker"], d["ateam"], d["apos"]), (d["t"], d["victim"], d["vteam"], d["vpos"])]
            for k in r["kills"]:
                obs += [(k["t"], k["killer"], k["kteam"], k["kpos"]), (k["t"], k["victim"], k["vteam"], k["vpos"])]
            obs = [o for o in obs if o[3] is not None]
            used = defaultdict(int)
            for c in r["casts"]:
                ctx = {"kills": r["kills"], "obs": obs, "damages": r["damages"], "plant": r["plant"],
                       "won": c["team"] == r["winner"]}
                c["score"], c["m"] = score_cast(c, ctx)
                c["tier"] = tier(c["score"])
                c["crucial"] = c["tier"] == "crucial"
                used[c["player"]] += 1
            dead = {k["victim"] for k in r["kills"]}
            # Utility left unused at death = charges at round start not cast before dying.
            unused = {p: max(0, ch - used[p]) for p, ch in r["charges"].items() if p in dead and ch - used[p] > 0}
            clean.append({
                "n": r["n"], "winner": r["winner"], "winType": r["winType"], "sides": r["sides"],
                "loadout": r["loadout"], "plant": r["plant"], "end": r["end"], "unusedAtDeath": unused, "track": track,
                "kills": [{k_: v for k_, v in k.items()} for k in r["kills"]],
                "casts": [{k_: v for k_, v in c.items() if k_ not in ("dmg", "akills")} for c in r["casts"]],
            })
        out_games.append({"id": g["id"], "number": g["number"], "map": g["map"], "bounds": g["bounds"],
                          "teams": g["teams"], "agents": g["agents"], "rounds": clean})
    return {"seriesId": sid, "event": meta_row["event"], "stage": meta_row["stage"],
            "date": meta_row["scheduled_start"], "title": meta_row["teams"],
            "teams": teams, "players": players, "games": out_games}


def silhouette(points, bounds, n=72):
    """Coarse occupancy grid of a map so the UI can draw its shape without map art."""
    mn, mx = bounds["min"], bounds["max"]
    grid = [[0] * n for _ in range(n)]
    for x, y in points:
        i = int((x - mn["x"]) / (mx["x"] - mn["x"]) * n)
        j = int((y - mn["y"]) / (mx["y"] - mn["y"]) * n)
        if 0 <= i < n and 0 <= j < n:
            grid[j][i] += 1
    return grid


def slug(name):
    """'Hunter's Fury' -> "hunter's-fury", 'NULL/cmd' -> 'null-cmd' (GRID ability ids)."""
    return re.sub(r"[^a-z0-9']+", "-", name.lower()).strip("-")


def fetch_assets():
    """Minimaps, callouts, agent portraits and ability icons from the public valorant-api.com.

    Saved once to data/assets.json; the app falls back to a plain silhouette without it.
    """
    path = OUT / "assets.json"
    if path.exists():
        return
    get = lambda u: json.load(urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "stratVal"}), timeout=30))["data"]
    try:
        maps, agents = get("https://valorant-api.com/v1/maps"), get("https://valorant-api.com/v1/agents?isPlayableCharacter=true")
    except OSError as e:
        print(f"warning: could not fetch map/agent art ({e}); the app will use silhouettes")
        return
    out = {"maps": {}, "agents": {}}
    for m in maps:
        if not m.get("displayIcon") or not m.get("xMultiplier"):
            continue
        t = {k: m[k] for k in ("xMultiplier", "yMultiplier", "xScalarToAdd", "yScalarToAdd")}
        # Game (x, y) -> normalized minimap (u, v), per valorant-api's documented transform.
        uv = lambda p: [round(p["y"] * t["xMultiplier"] + t["xScalarToAdd"], 4), round(p["x"] * t["yMultiplier"] + t["yScalarToAdd"], 4)]
        out["maps"][m["displayName"].lower()] = {**t, "img": m["displayIcon"], "callouts": [
            {"region": c["regionName"], "super": c["superRegionName"], "uv": uv(c["location"])} for c in m.get("callouts") or []]}
    for a in agents:
        out["agents"][a["displayName"].lower()] = {
            "name": a["displayName"], "icon": a["displayIconSmall"] or a["displayIcon"],
            "role": (a.get("role") or {}).get("displayName"),
            "abilities": {slug(ab["displayName"]): {"name": ab["displayName"], "icon": ab["displayIcon"], "slot": ab["slot"]}
                          for ab in a["abilities"] if ab.get("displayName")}}
    path.write_text(json.dumps(out, separators=(",", ":")), encoding="utf-8")
    print(f"assets: {len(out['maps'])} maps, {len(out['agents'])} agents")


def main(argv):
    OUT.mkdir(exist_ok=True)
    fetch_assets()
    with open(DATA_DIR / "val" / "series.csv", newline="", encoding="utf-8") as f:
        rows = {r["series_id"]: r for r in csv.DictReader(f)}
    team = "Cloud9"
    if "--team" in argv:
        i = argv.index("--team")
        team = argv[i + 1]
        argv = argv[:i] + argv[i + 2:]
    ids = argv or [sid for sid, r in rows.items()
                   if team in r["teams"].split(" vs ") and r["ability_supplement"]]
    OUT.mkdir(exist_ok=True)
    index, costs, dens, bounds, walk = [], {}, defaultdict(list), {}, defaultdict(list)
    for sid in ids:
        if sid not in rows:
            print(f"skip {sid}: not in series.csv")
            continue
        print(f"series {sid}: {rows[sid]['teams']}", flush=True)
        games, teams, players, cost_seen, density = build_series(sid)
        if not games:
            print("  no playable games, skipped")
            continue
        for k, v in cost_seen.items():
            costs[k] = max(costs.get(k, 0), v)
        data = finalize(sid, rows[sid], games, teams, players)
        for g in data["games"]:
            bounds[g["map"]] = g["bounds"]
            dens[g["map"]] += density[g["map"]][::3]
            walk[g["map"]] += [(x, y) for r in g["rounds"] for pts in r["track"].values() for _, x, y in pts]
        (OUT / f"series_{sid}.json").write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8")
        index.append({"seriesId": sid, "title": data["title"], "event": data["event"], "stage": data["stage"],
                      "date": data["date"], "maps": [g["map"] for g in data["games"]]})
    index.sort(key=lambda r: r["date"], reverse=True)
    # Walkable cells = anywhere a player was ever seen; the replay routes movement through them.
    maps = {m: {"bounds": bounds[m], "grid": silhouette(dens[m], bounds[m]),
                "walk": ["".join("1" if v else "0" for v in row) for row in silhouette(walk[m] + dens[m], bounds[m], 128)]}
            for m in bounds}
    (OUT / "index.json").write_text(json.dumps({"team": team, "series": index, "abilityCosts": costs,
                                                "crucialScore": CRUCIAL_SCORE,
                                                "supportScore": SUPPORT_SCORE, "maps": maps},
                                               separators=(",", ":")), encoding="utf-8")
    print(f"wrote {len(index)} series to {OUT}")


if __name__ == "__main__":
    main(sys.argv[1:])
