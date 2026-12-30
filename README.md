<div align="center">

# stratVal · Utility Lab

**Find out which abilities actually won the round.**

A VALORANT analysis tool that scores every ability cast, round by round, replays the round,
lets you rework it on a tactics board, and asks a Gemini coach what to change.

Built for **Sky's The Limit 2026 · Cloud9 x JetBrains Hackathon** on GRID esports data.

![Python](https://img.shields.io/badge/Python-3.14+-3776AB?logo=python&logoColor=white)
![Dependencies](https://img.shields.io/badge/dependencies-none-2ea44f)
![Docker](https://img.shields.io/badge/Docker-ready-2496ED?logo=docker&logoColor=white)
![Gemini](https://img.shields.io/badge/AI%20coach-Gemini-8E75B2?logo=googlegemini&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-blue)
![Languages](https://img.shields.io/badge/UI-English%20%7C%20Espa%C3%B1ol-orange)

</div>

---

## ✨ What it does

| | Feature | What you get |
|---|---|---|
| 🎯 | **Crucial abilities** | Every cast gets an impact score. On **defense**, an ability is crucial when it stopped enemies or denied the plant. On **attack**, it is crucial when it opened angles and got the team in with few losses. |
| 🤝 | **Support utility** | Smaller plays that still helped: slowed enemies without trades, protected teammates, gave info, or kept a player alive. |
| 💰 | **Cost vs impact** | Credits spent on utility, impact per 100 credits, spend per round, and utility left unused at death. |
| 🗺️ | **Tactical heat map** | Impact-weighted positions, aim directions, kills, deaths and plants, per match or per round. |
| ▶️ | **Round replay** | All 10 players animated on the minimap, with vision cones, trails, ability casts, kill lines, killfeed and spike timer. |
| 🧩 | **Tactics board** | Drag agents and real ability shapes (smokes, walls, mollies, flashes…) onto the map. Build multi-phase plans, animate them, and export them as JSON or PNG to share with your team. |
| 🤖 | **Gemini coach** | A summary of what decided the rounds, a focus heat map for each player, concrete decision fixes and a training plan. It also shows up inside the tactics board. |

**How you move through it:** series → match (map) → round. One click sends any round, or any moment of it, to the
tactics board, broken into phases (start, each fight, plant).

## 🚀 Quick start

> [!IMPORTANT]
> The GRID data is licensed and **not included** in this repo. Clone the official starter repo **next to** this project:
>
> ```
> git clone https://github.com/cloud9esports/stl-hackathon-2026-grid-starter.git
> git clone https://github.com/cesarMath27/stratVal.git
> cd stratVal
> ```

### Option A · Docker (nothing else to install)

```bash
cp .env.example .env          # optional: add GEMINI_API_KEY for the AI coach
docker compose up --build     # the first start builds data/ from the feeds (a few minutes)
```

### Option B · Python 3.14+ (no dependencies)

```bash
python build_data.py          # builds the derived data into data/ (git-ignored)
python server.py              # set GEMINI_API_KEY in your environment to enable the coach
```

Then open **http://localhost:8787**.

### Option C · Desktop app (Windows / macOS / Linux)

The same app in its own native window, with an app icon and intro. It starts `server.py` for you on a free port, so it can run alongside the web version.

```bash
cd desktop
npm install
npm start                     # first run builds data/ automatically, with a progress window
```

Needs Node.js 18+ and Python 3.14+ on `PATH` (or set `PYTHON` to the interpreter). It reads `GEMINI_API_KEY` and `STL_DATA_DIR` from `.env` or the environment.

### 🌐 Live demo for judges (nothing to install)

During judging we run a **private, password-protected link** to the app. The link and the password are in our
**hackathon submission**, not here: the GRID license lets us show the project to judges but not publish the data
on a public website. Open the link, enter the password (any username), and you get the full app, Gemini coach included.

<details>
<summary><b>How we host it (for the team)</b></summary>

The data never leaves our machine. `server.py` runs locally behind HTTP Basic auth and a temporary Cloudflare Tunnel
forwards the judges' requests to it:

```powershell
winget install Cloudflare.cloudflared        # once
.\share-demo.ps1 -Password "a-long-password"   # prints the https://….trycloudflare.com link; Ctrl+C stops it
```

The link changes every time the tunnel starts, so update the submission if you restart it. `DEMO_PASSWORD` can also be
set by hand for `python server.py`. Without it the server stays open, but only on localhost.

</details>

### 👩‍⚖️ For judges: a 2-minute tour

1. Start it with any option above. Each new session opens with a short **intro**: click, press any key or use *Skip intro* to close it. Add `#intro` to the URL (web) to replay it.
2. Pick a series on the left, then a map. The KPI row shows crucial/support casts, credits and impact.
3. Click a round number and press **▶ Play** to watch the replay. Yellow ticks are crucial abilities.
4. Press **Full round → board** to open the round on the tactics board as animated phases.
5. With `GEMINI_API_KEY` set, press **Analyze with Gemini** for the coach report.
6. **ES / EN** switches language, **Theme** switches light/dark.

Everything works without a Gemini key except the AI coach panels.

<details>
<summary><b>More build options</b></summary>

```bash
python build_data.py 2843069            # a single series
python build_data.py --team "Sentinels" # every series of one team
```

| Variable | Default | Purpose |
|---|---|---|
| `STL_DATA_DIR` | `../stl-hackathon-2026-grid-starter` | Where the GRID data lives |
| `GEMINI_API_KEY` | none | Turns on the AI coach. It stays on the server and never reaches the browser. |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Gemini model to use |
| `PORT` | `8787` | Server port |
| `DEMO_PASSWORD` | none | Asks for this password (HTTP Basic auth) on every request. Set it whenever the app is reachable through a tunnel. |

</details>

## 🧮 How an ability is scored

Each ability has a **type**: smoke, wall, flash/stun, info, damage, mobility or heal. It also has an **effect zone**:
- a strip along the aim line, for walls, Paranoia, flashes and Omen smokes;
- or a radius, for everything else.

We measure what happened inside that zone during the ability's window, which is 6–18 s depending on the type. Pre-round setups get up to 20 s extra.

| Signal | Points |
|---|---|
| Kill / direct damage from the ability | +30 / +0.25 per HP |
| Team kill inside its zone (enemy stopped / angle opened) | +14 |
| Enemies in its zone slowed down with no losses (smoke, wall, flash, damage) | +5 each (max 3) |
| Teammates damaged in its zone who survived | +4 each (max 3) |
| Info: enemies detected / info that led to a kill | +3 each / +4 |
| Used to survive right after losing a nearby teammate | +10 |
| **DEF:** setup zone held / plant denied / plant delayed | +10 / +6 / +4 |
| **ATK:** covered the entry to the plant site / led to the plant / clean entry | +8 / +6 / +6 |
| Own death inside its zone | −9 |
| Round won | ×1.2 |

**Tiers:** 🟢 **crucial** ≥ 30 · 🔵 **support** ≥ 10 · ⚪ neutral · 🔴 **cost lives** < 0

The cost of each cast comes from the drop in the player's `loadoutValue`.

You can tune all of this in `build_data.py` (`ABILITIES`, `WINDOW`, `CRUCIAL_SCORE`, `SUPPORT_SCORE`).

## 🏗️ Architecture

```
GRID feeds (.jsonl.zst) ──► build_data.py ──► data/*.json ──► server.py ──► browser (vanilla JS + canvas)
   + ability supplements      scoring, tracks,                 static files      app · replay · tactics board
                              walkable grid                    + /api/coach ───► Gemini
```

- **No dependencies.** It uses only the Python 3.14 standard library (including `compression.zstd`) and plain JavaScript.
- **Movement between events is estimated.** Players are routed with A\* over a walkable grid built from every position ever seen on that map.
- **The key stays private.** The Gemini key never leaves the server, and the browser only sends an aggregated summary.

## 🧪 Tests

```bash
python tests/test_build.py && node tests/test_model.js && node tests/test_mapgeo.js && node tests/test_i18n.js && python tests/test_server.py
```

## ⚠️ Known limits

- **Landing spots.** The feed does not say where an ability *lands*. We estimate it from the aim line or a wide radius. Brimstone and Astra pick the spot on the map, so theirs are the least precise.
- **Positions.** We only know a player's position when they do something (shoot, take damage, cast, kill), roughly every 2–20 s. Movement in between is **estimated**, and walls are approximated from where players have been seen, not from the real map geometry.
- **Blind and slow effects.** The data has no blind or slow events, so "stopped enemies" is inferred from nearby kills and damage.

## 📄 Data & license

- The code in this repository is open source under the [MIT License](LICENSE).
- The MIT License covers **our code only**. It does not cover the GRID data, or the VALORANT names, maps, portraits and icons, which belong to their owners.
- The GRID data belongs to GRID eSports GmbH, Riot Games and Cloud9. It is used under the hackathon license, only during the hackathon period.
- Neither the data nor anything derived from it is committed here.
- The server listens on **localhost only**, because the license forbids serving the data publicly.
- When using Gemini with the data, pick a plan that does not train on your inputs.

VALORANT is a trademark of Riot Games, Inc. This project is not endorsed by Riot Games.
