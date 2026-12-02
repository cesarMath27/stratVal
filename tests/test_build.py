"""python tests/test_build.py — checks the impact score rules."""
import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent.parent))
from build_data import score_cast, tier, zone_dist, CRUCIAL_SCORE, SUPPORT_SCORE


def cast(side, ability="dark-cover", t=5.0, view=(1, 0), **kw):
    return {"t": t, "team": "A", "player": "a1", "side": side, "ability": ability, "pos": (0, 0), "view": view,
            "dmg": 0, "akills": 0, **kw}


def kill(t, kteam, vteam, pos=(500, 0), victim="v", killer="k"):
    return {"t": t, "kteam": kteam, "vteam": vteam, "victim": victim, "killer": killer, "vpos": pos, "kpos": pos}


def ctx(kills=(), obs=(), damages=(), plant=None, won=True):
    return {"kills": list(kills), "obs": list(obs), "damages": list(damages), "plant": plant, "won": won}


# Ray zones follow the aim: a point 30 m ahead is inside a Paranoia, the same point behind is not.
assert zone_dist(cast("defender", "paranoia"), (3000, 0)) == 0
assert zone_dist(cast("defender", "paranoia"), (-3000, 0)) > 0

# Defense: smoke that leads to two enemy deaths in its zone, no plant -> crucial.
s, m = score_cast(cast("defender"), ctx([kill(8, "A", "B", victim="b1"), kill(9, "A", "B", victim="b2")],
                                        obs=[(8, "b1", "B", (500, 0)), (9, "b2", "B", (500, 0))]))
assert m["enemiesStopped"] == 2 and m["plantDenied"] and tier(s) == "crucial", (s, m)

# Defense setup wall placed in buy phase, round held with no plant -> at least support.
s, m = score_cast(cast("defender", "shear", t=-20), ctx())
assert m["zoneHeld"] and s >= SUPPORT_SCORE and tier(s) == "apoyo", (s, m)

# Smoke that holds enemies back without anybody dying -> support, not neutral.
s, m = score_cast(cast("defender", "poison-cloud"), ctx(obs=[(7, "b1", "B", (900, 0)), (8, "b2", "B", (1000, 0))]))
assert m["contained"] == 2 and tier(s) == "apoyo", (s, m)

# Escape blind right after a teammate fell nearby, caster survives -> support.
s, m = score_cast(cast("attacker", "paranoia", t=40), ctx([kill(38.5, "B", "A", pos=(300, 0), victim="a2")], won=False))
assert m.get("savedLife") and s >= SUPPORT_SCORE, (s, m)

# Attack: clean entry that leads to plant -> crucial.
s, m = score_cast(cast("attacker", "flash-drive"), ctx([kill(7, "A", "B")], obs=[(7, "v", "B", (500, 0))],
                                                       plant={"t": 15.0, "pos": (800, 0)}))
assert m["cleanEntry"] and m["coveredPlant"] and s >= CRUCIAL_SCORE, (s, m)

# Kills outside the zone or the window don't count.
s, m = score_cast(cast("attacker", "flash-drive"), ctx([kill(7, "A", "B", pos=(-9000, 0)), kill(30, "A", "B")], won=False))
assert m["nearKills"] == 0 and s == 0, (s, m)

# Own deaths inside the zone push the score negative.
s, m = score_cast(cast("attacker", "high-gear"), ctx([kill(6, "B", "A", victim="x"), kill(7, "B", "A", victim="y")], won=False))
assert m["nearDeaths"] == 2 and tier(s) == "negativa", (s, m)
print("test_build ok")
