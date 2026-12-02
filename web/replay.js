/* Round replay: animates every player from the positions the feed reveals.
   Movement between samples is routed through walkable cells (MapGeo) and eased, so players
   follow corridors instead of crossing walls. Uses helpers/state from app.js (S, game, img, ...). */
(function () {
  const t = (...args) => I18n.t(...args);
  const G = window.MapGeo, W = 900, FOV = (103 * Math.PI) / 180, RUN = 600; // cm/s, a bit under VALORANT run speed
  const grids = {};
  const R = { r: null, t: 0, playing: false, speed: 1, last: 0, players: [], heading: {}, base: null, follow: null,
              opts: { cones: true, trails: true, names: true } };

  const ease = (x) => x * 0.5 + 0.5 * x * x * (3 - 2 * x); // half linear, half smoothstep: no hard starts/stops
  const lerp = (a, b, t) => a + (b - a) * t;
  const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

  function mapInfo() { const g = game(); return { A: S.assets?.maps?.[g.map], info: S.index.maps?.[g.map], g }; }

  // Timed segments for one player: hold where the last sample was, then travel the routed path to arrive on time.
  function buildPath(samples, grid, k) {
    const segs = [];
    for (let i = 0; i < samples.length - 1; i++) {
      const [t0, a] = samples[i], [t1, b] = samples[i + 1];
      const pts = G.route(grid, a, b), cum = [0];
      for (let j = 1; j < pts.length; j++) cum.push(cum[j - 1] + Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]));
      const len = cum[cum.length - 1], travel = len / k / RUN;
      segs.push({ hold: t0, dep: Math.max(t0, t1 - Math.max(travel, 0.15)), t1, pts, cum, len });
    }
    return segs;
  }
  function posAt(p, t) {
    const s = p.samples;
    if (!s.length) return null;
    if (t <= s[0][0]) return s[0][1];
    const seg = p.segs.find((x) => t < x.t1);
    if (!seg) return s[s.length - 1][1];
    if (t <= seg.dep) return seg.pts[0];
    const d = ease((t - seg.dep) / (seg.t1 - seg.dep)) * seg.len;
    let j = 1; while (j < seg.cum.length - 1 && seg.cum[j] < d) j++;
    const f = (d - seg.cum[j - 1]) / ((seg.cum[j] - seg.cum[j - 1]) || 1);
    return [lerp(seg.pts[j - 1][0], seg.pts[j][0], f), lerp(seg.pts[j - 1][1], seg.pts[j][1], f)];
  }

  function load() {
    const card = $("replayCard"); if (!card || !S.series) return;
    const { A, info, g } = mapInfo();
    const r = g.rounds.find((x) => x.n === S.round) || g.rounds[0];
    if (!r) return;
    const P = (p) => (A ? G.proj(A, g.bounds) : G.proj(null, g.bounds))(p);
    grids[g.map] ||= G.grid(info, A);
    const grid = grids[g.map], k = G.cmToUv(A, g.bounds);
    const deaths = {}; for (const x of r.kills) deaths[x.victim] ??= { t: x.t, pos: x.vpos ? P(x.vpos) : null };
    R.players = Object.entries(g.agents).map(([pid, agent]) => {
      let samples = (r.track?.[pid] || []).map(([t, x, y]) => [t, P([x, y])]);
      const d = deaths[pid];
      if (d) { samples = samples.filter((s) => s[0] < d.t); if (d.pos) samples.push([d.t, d.pos]); }
      const team = S.series.players[pid]?.team;
      return { pid, agent, team, mine: team === S.team, death: d, samples, segs: buildPath(samples, grid, k),
               casts: r.casts.filter((c) => c.player === pid) };
    }).filter((p) => p.samples.length);
    R.r = r; R.P = P; R.A = A; R.grid = grid; R.k = k;
    R.start = Math.max(-30, Math.min(0, ...R.players.map((p) => p.samples[0][0])));
    R.end = r.end + 2; R.t = R.start; R.heading = {}; R.follow = null;
    buildBase(A, g);
    renderChrome();
    draw(true);
  }

  // Static layer (minimap + callouts) rendered once per map.
  function buildBase(A, g) {
    const dpr = devicePixelRatio || 1, c = document.createElement("canvas"); c.width = c.height = W * dpr;
    const ctx = c.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#121211"; ctx.fillRect(0, 0, W, W);
    const m = A && img(A.img);
    if (m) { ctx.globalAlpha = 0.8; ctx.drawImage(m, 0, 0, W, W); ctx.globalAlpha = 1; }
    if (A) for (const c2 of A.callouts || []) {
      const site = /^site$/i.test(c2.region), text = site ? c2.super : c2.super === "Attacker Side" ? "Spawn ATK" : c2.super === "Defender Side" ? "Spawn DEF" : `${c2.super} ${c2.region}`;
      ctx.font = `${site ? 800 : 600} ${site ? 26 : 10}px system-ui, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.lineWidth = site ? 5 : 3; ctx.strokeStyle = "rgba(10,10,10,.8)"; ctx.strokeText(text, c2.uv[0] * W, c2.uv[1] * W);
      ctx.fillStyle = site ? "rgba(255,255,255,.55)" : "rgba(240,239,236,.55)"; ctx.fillText(text, c2.uv[0] * W, c2.uv[1] * W);
    }
    R.base = c;
  }

  function targetHeading(p, t, pos) {
    const c = p.casts.find((c) => c.view && t >= c.t - 0.8 && t <= c.t + 1.2);
    if (c) return G.viewAngle(R.A, c.view);
    const k = R.r.kills.find((k) => k.killer === p.pid && k.vpos && t >= k.t - 1 && t <= k.t + 0.3);
    if (k) { const v = R.P(k.vpos); return Math.atan2(v[1] - pos[1], v[0] - pos[0]); }
    const a = posAt(p, t - 0.3), b = posAt(p, t + 0.3);
    if (a && b && Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.002) return Math.atan2(b[1] - a[1], b[0] - a[0]);
    return null;
  }

  const teamColor = (p) => (p.mine ? "#3987e5" : "#d95926");

  function draw(snap) {
    const cv = $("rpCanvas"); if (!cv || !R.r) return;
    const dpr = devicePixelRatio || 1;
    if (cv.width !== W * dpr) { cv.width = cv.height = W * dpr; }
    const ctx = cv.getContext("2d"); ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(R.base, 0, 0); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const t = R.t, r = R.r, X = (uv) => [uv[0] * W, uv[1] * W];

    const state = R.players.map((p) => {
      const pos = posAt(p, t), dead = p.death && t >= p.death.t;
      const want = dead ? null : targetHeading(p, t, pos);
      let h = R.heading[p.pid];
      if (want != null) h = h == null || snap ? want : h + angDiff(h, want) * Math.min(1, R.dt * 9);
      R.heading[p.pid] = h ?? Math.atan2(0.5 - pos[1], 0.5 - pos[0]); // no clue yet: face the map centre
      return { p, pos, dead, h: R.heading[p.pid] };
    });
    const focus = R.follow;

    // Vision cones (clipped at walls) under everything else.
    if (R.opts.cones) for (const s of state) if (!s.dead && (!focus || focus === s.p.pid)) {
      const poly = G.vision(R.grid, s.pos, s.h, FOV, 2600 * R.k, focus ? 60 : 30);
      ctx.beginPath(); poly.forEach((q, i) => (i ? ctx.lineTo(...X(q)) : ctx.moveTo(...X(q)))); ctx.closePath();
      ctx.fillStyle = teamColor(s.p) + (focus ? "40" : "24"); ctx.fill();
    }
    // Trails: last 3 s of movement.
    if (R.opts.trails) for (const s of state) {
      ctx.beginPath();
      for (let i = 0; i <= 15; i++) { const q = posAt(s.p, Math.min(t, s.p.death?.t ?? t) - 3 + i * 0.2); if (q) i ? ctx.lineTo(...X(q)) : ctx.moveTo(...X(q)); }
      ctx.strokeStyle = teamColor(s.p) + "66"; ctx.lineWidth = 2.5; ctx.lineCap = "round"; ctx.stroke();
    }
    // Spike.
    if (r.plant?.pos && t >= r.plant.t) {
      const [x, y] = X(R.P(r.plant.pos)), pulse = 1 + 0.25 * Math.sin((t - r.plant.t) * Math.PI * 2 * (1 + (t - r.plant.t) / 30));
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4); ctx.scale(pulse, pulse);
      ctx.fillStyle = "#fab219"; ctx.fillRect(-7, -7, 14, 14); ctx.strokeStyle = "#121211"; ctx.lineWidth = 2; ctx.strokeRect(-7, -7, 14, 14); ctx.restore();
      ctx.beginPath(); ctx.arc(x, y, 20 + ((t - r.plant.t) % 1) * 30, 0, 7); ctx.strokeStyle = `rgba(250,178,25,${0.6 * (1 - ((t - r.plant.t) % 1))})`; ctx.lineWidth = 2; ctx.stroke();
    }
    // Ability casts: shockwave + aim line + icon bubble that fades out.
    for (const s of state) for (const c of s.p.casts) {
      const age = t - c.t; if (age < 0 || age > 3) continue;
      const [x, y] = X(R.P(c.pos)), col = tierOf(c).ring;
      if (age < 1.2) { ctx.beginPath(); ctx.arc(x, y, 14 + age * 40, 0, 7); ctx.strokeStyle = col; ctx.globalAlpha = 1 - age / 1.2; ctx.lineWidth = 3; ctx.stroke(); }
      if (c.view && age < 2) {
        const a = G.viewAngle(R.A, c.view); ctx.globalAlpha = 1 - age / 2; ctx.setLineDash([6, 5]);
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * 90, y + Math.sin(a) * 90); ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke(); ctx.setLineDash([]);
      }
      ctx.globalAlpha = Math.min(1, (3 - age) / 0.8);
      const icon = img(abilityInfo(s.p.agent, c.ability)?.icon), bx = x + 20, by = y - 26;
      ctx.beginPath(); ctx.arc(bx, by, 12, 0, 7); ctx.fillStyle = "#1a1a19"; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = col; ctx.stroke();
      if (icon) ctx.drawImage(icon, bx - 8, by - 8, 16, 16);
      const label = abilityName(s.p.agent, c.ability);
      ctx.font = "600 11px system-ui, sans-serif"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
      ctx.lineWidth = 3; ctx.strokeStyle = "rgba(10,10,10,.9)"; ctx.strokeText(label, bx + 15, by);
      ctx.fillStyle = "#f0efec"; ctx.fillText(label, bx + 15, by);
      ctx.globalAlpha = 1;
    }
    // Kill tracers.
    for (const k of r.kills) {
      const age = t - k.t; if (age < 0 || age > 0.9 || !k.kpos || !k.vpos) continue;
      const [x0, y0] = X(R.P(k.kpos)), [x1, y1] = X(R.P(k.vpos));
      ctx.globalAlpha = 1 - age / 0.9; ctx.strokeStyle = "#fff"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.globalAlpha = 1;
    }
    // Players: dead first, focused last.
    state.sort((a, b) => (b.dead - a.dead) || ((a.p.pid === focus) - (b.p.pid === focus)));
    for (const s of state) {
      const [x, y] = X(s.pos), col = teamColor(s.p), rad = s.p.pid === focus ? 16 : 13;
      if (s.dead) {
        const fade = Math.max(0.35, 1 - (t - s.p.death.t) / 1.5);
        ctx.globalAlpha = fade; ctx.strokeStyle = col; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x - 7, y - 7); ctx.lineTo(x + 7, y + 7); ctx.moveTo(x + 7, y - 7); ctx.lineTo(x - 7, y + 7); ctx.stroke();
        ctx.globalAlpha = 1; continue;
      }
      // Facing notch so direction reads even without cones.
      ctx.beginPath(); ctx.moveTo(x + Math.cos(s.h) * (rad + 7), y + Math.sin(s.h) * (rad + 7));
      ctx.lineTo(x + Math.cos(s.h + 0.5) * rad, y + Math.sin(s.h + 0.5) * rad); ctx.lineTo(x + Math.cos(s.h - 0.5) * rad, y + Math.sin(s.h - 0.5) * rad);
      ctx.closePath(); ctx.fillStyle = col; ctx.fill();
      ctx.beginPath(); ctx.arc(x, y, rad, 0, 7); ctx.fillStyle = "#1a1a19"; ctx.fill();
      const portrait = img(agentInfo(s.p.agent)?.icon);
      if (portrait) { ctx.save(); ctx.beginPath(); ctx.arc(x, y, rad - 1, 0, 7); ctx.clip(); ctx.drawImage(portrait, x - rad, y - rad, rad * 2, rad * 2); ctx.restore(); }
      ctx.beginPath(); ctx.arc(x, y, rad, 0, 7); ctx.lineWidth = 3; ctx.strokeStyle = col; ctx.stroke();
      if (R.opts.names) {
        ctx.font = "600 11px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "top";
        ctx.lineWidth = 3; ctx.strokeStyle = "rgba(10,10,10,.85)"; ctx.strokeText(name(s.p.pid), x, y + rad + 4);
        ctx.fillStyle = "#f0efec"; ctx.fillText(name(s.p.pid), x, y + rad + 4);
      }
    }
    hud(t, state);
  }

  const mmss = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, "0")}`;
  function hud(time, state) {
    const r = R.r, planted = r.plant && time >= r.plant.t;
    $("rpClock").innerHTML = time < 0 ? `<span class="ph">${t("replay.buy")}</span>${mmss(-time)}`
      : planted ? `<span class="ph spike">${t("replay.spike")}</span>${mmss(45 - (time - r.plant.t))}` : `<span class="ph">${t("replay.round")}</span>${mmss(100 - time)}`;
    $("rpTime").textContent = `${time.toFixed(1)} s`;
    $("rpSeek").value = time;
    const feed = r.kills.filter((k) => k.t <= time && k.t > time - 7).slice(-5);
    $("rpFeed").innerHTML = feed.map((k) => {
      const c = (pid) => (S.series.players[pid]?.team === S.team ? "mine" : "opp");
      return `<div class="kf"><span class="${c(k.killer)}">${esc(name(k.killer))}</span><span class="w">${esc(M.pretty ? M.pretty(k.weapon || "") : k.weapon || "")}</span><span class="${c(k.victim)}">${esc(name(k.victim))}</span></div>`;
    }).join("");
    for (const s of state) {
      const el = document.querySelector(`#rpRoster [data-p="${s.p.pid}"]`); if (!el) continue;
      el.classList.toggle("dead", !!s.dead); // undefined would flip the class on every frame
      const cast = s.p.casts.filter((c) => c.t <= time && time - c.t < 3).pop();
      el.querySelector(".now").innerHTML = cast ? `<img src="${esc(abilityInfo(s.p.agent, cast.ability)?.icon || "")}" alt=""> ${esc(abilityName(s.p.agent, cast.ability))}` : s.dead ? t("replay.eliminated") : "";
    }
  }

  function renderChrome() {
    const r = R.r, g = game();
    $("rpRound").textContent = `${r.n}`;
    $("rpSub").textContent = t("replay.outcome", { map: g.map[0].toUpperCase() + g.map.slice(1), result: r.winner === S.team ? t("replay.won") : t("replay.lost"),
      team: g.teams[S.team], winType: winType(r.winType), side: sideName(r.sides[S.team]) || "?", change: S.round == null ? t("replay.changeRound") : "" });
    const seek = $("rpSeek"); seek.min = R.start; seek.max = R.end; seek.step = 0.1;
    const span = R.end - R.start, pct = (t) => ((t - R.start) / span) * 100;
    $("rpTicks").innerHTML =
      r.kills.map((k) => `<i class="k ${S.series.players[k.victim]?.team === S.team ? "loss" : "win"}" style="left:${pct(k.t)}%" title="${esc(name(k.killer))} → ${esc(name(k.victim))} (${k.t}s)"></i>`).join("") +
      r.casts.filter((c) => (c.tier === "crucial" || c.tier === "apoyo") && c.t >= R.start).map((c) => `<i class="c ${c.tier}" style="left:${pct(c.t)}%" title="${esc(abilityName(g.agents[c.player], c.ability))} · ${esc(name(c.player))}"></i>`).join("") +
      (r.plant ? `<i class="p" style="left:${pct(r.plant.t)}%" title="${t("replay.planted", { second: r.plant.t })}"></i>` : "") +
      `<i class="zero" style="left:${pct(0)}%" title="${t("replay.buyEnd")}"></i>`;
    const roster = (mine) => R.players.filter((p) => p.mine === mine).map((p) => `
      <button class="rp-p ${p.pid === R.follow ? "on" : ""}" data-p="${p.pid}" title="${t("replay.follow", { player: esc(name(p.pid)) })}">
        <img src="${esc(agentInfo(p.agent)?.icon || "")}" alt=""><span><b>${esc(name(p.pid))}</b><small class="now"></small></span></button>`).join("");
    const opp = Object.keys(g.teams).find((x) => x !== S.team);
    $("rpRoster").innerHTML = `<div class="rp-team mine">${esc(g.teams[S.team])}</div>${roster(true)}<div class="rp-team opp">${esc(g.teams[opp])}</div>${roster(false)}`;
    $("rpRoster").querySelectorAll(".rp-p").forEach((b) => b.addEventListener("click", () => {
      R.follow = R.follow === b.dataset.p ? null : b.dataset.p;
      $("rpRoster").querySelectorAll(".rp-p").forEach((x) => x.classList.toggle("on", x.dataset.p === R.follow));
      draw(true);
    }));
  }

  function frame(now) {
    if (!R.playing) return;
    R.dt = Math.min(0.1, (now - R.last) / 1000); R.last = now;
    R.t = Math.min(R.end, R.t + R.dt * R.speed);
    draw(false);
    if (R.t >= R.end) return setPlaying(false);
    requestAnimationFrame(frame);
  }
  function setPlaying(on) {
    if (on && R.t >= R.end) R.t = R.start;
    R.playing = on; $("rpPlay").textContent = on ? t("index.pause") : t("index.play"); $("rpPlay").setAttribute("aria-pressed", on);
    if (on) { R.last = performance.now(); requestAnimationFrame(frame); }
  }
  function seek(t) { R.t = Math.max(R.start, Math.min(R.end, t)); R.dt = 0; draw(true); }

  // Hand the current moment to the tactics board (same browser only).
  function toBoard() {
    const g = game(), items = [];
    for (const p of R.players) {
      if (p.death && R.t >= p.death.t) continue;
      items.push({ type: "agent", agent: p.agent, label: name(p.pid), team: p.mine ? "A" : "B", uv: posAt(p, R.t), ang: R.heading[p.pid] ?? 0, cone: true });
    }
    sendToBoard({ map: g.map, name: `${S.series.title} · ${g.map} R${R.r.n} @${R.t.toFixed(0)}s`, frames: [{ name: `${R.t.toFixed(0)} s`, items }] });
  }

  // Whole round as board phases: start, every fight (kills <4 s apart = one fight), plant, end.
  // Each phase shows who is alive where, the utility used since the previous phase and who died.
  function roundToBoard() {
    const g = game(), r = R.r, P = R.P;
    const marks = [{ t: 0.5, label: t("replay.start") }];
    const kills = [...r.kills].sort((a, b) => a.t - b.t);
    for (let i = 0; i < kills.length;) {
      let j = i; while (j + 1 < kills.length && kills[j + 1].t - kills[j].t < 4) j++;
      const n = j - i + 1;
      marks.push({ t: kills[j].t + 0.3, label: n === 1 ? t("replay.oneDeath", { killer: name(kills[i].killer), victim: name(kills[i].victim) }) : t("replay.fight", { count: n }) });
      i = j + 1;
    }
    if (r.plant) marks.push({ t: r.plant.t, label: t("replay.spikeBy", { player: name(r.plant.player) }) });
    marks.sort((a, b) => a.t - b.t);
    const frames = [];
    let prev = -Infinity;
    for (const m of marks) {
      const items = [];
      for (const p of R.players) {
        if (p.death && m.t >= p.death.t) continue;
        const pos = posAt(p, m.t);
        items.push({ id: "p" + p.pid, type: "agent", agent: p.agent, label: name(p.pid), team: p.mine ? "A" : "B", uv: pos,
                     ang: targetHeading(p, m.t, pos) ?? Math.atan2(0.5 - pos[1], 0.5 - pos[0]), cone: true });
        for (const c of p.casts) if (c.t > prev && c.t <= m.t && c.pos)
          items.push({ type: "ability", agent: p.agent, ability: c.ability, team: p.mine ? "A" : "B", uv: P(c.pos), ang: c.view ? G.viewAngle(R.A, c.view) : 0 });
      }
      for (const k of r.kills) if (k.t > prev && k.t <= m.t && k.vpos) items.push({ type: "text", uv: P(k.vpos), text: `✕ ${name(k.victim)}` });
      if (r.plant?.pos && m.t >= r.plant.t) items.push({ type: "text", uv: P(r.plant.pos), text: "◆ Spike" });
      frames.push({ name: `${m.t < 1 ? "0" : m.t.toFixed(0)} s · ${m.label}`, items });
      prev = m.t;
    }
    sendToBoard({ map: g.map, name: `${S.series.title} · ${g.map} · ${t("replay.roundLabel", { round: r.n })}`, frames,
                  source: { seriesId: S.series.seriesId, gi: S.gi, round: r.n, team: S.team, teamName: g.teams[S.team] },
                  coach: S.coachCache[`${S.series.seriesId}|${S.gi}|${S.team}|${r.n}`] || S.coachCache[`${S.series.seriesId}|${S.gi}|${S.team}|all`] || null });
  }

  // One board window, reused: a named target navigates the existing tab instead of opening a new one.
  function sendToBoard(plan) {
    try { localStorage.setItem("nasx-board-import", JSON.stringify(plan)); } catch { return alert(t("replay.storageBlocked")); }
    reuseWindow("/web/board.html#import", "nasx-board");
  }

  function init() {
    if (!$("replayCard")) return;
    $("rpPlay").addEventListener("click", () => setPlaying(!R.playing));
    $("rpSeek").addEventListener("input", (e) => seek(+e.target.value));
    bindSeg("rpSpeed", (v) => { R.speed = +v; });
    $("rpOpts").addEventListener("change", (e) => { R.opts[e.target.value] = e.target.checked; draw(true); });
    $("rpBoard").addEventListener("click", toBoard);
    $("rpBoardRound").addEventListener("click", roundToBoard);
    const step = (d) => { const ns = game().rounds.map((x) => x.n), i = ns.indexOf(R.r?.n); const n = ns[i + d]; if (n != null) { setPlaying(false); S.round = n; renderScoped(); } };
    $("rpPrev").addEventListener("click", () => step(-1));
    $("rpNext").addEventListener("click", () => step(1));
    $("replayCard").addEventListener("keydown", (e) => {
      if (e.target.matches("input[type=checkbox]")) return;
      if (e.key === " ") { e.preventDefault(); setPlaying(!R.playing); }
      else if (e.key === "ArrowRight") { e.preventDefault(); seek(R.t + 2); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); seek(R.t - 2); }
    });
  }

  init();
  window.Replay = {
    seek: (t) => seek(t),
    load: () => { setPlaying(false); load(); },
    languageChanged: () => { if (R.r) { renderChrome(); draw(true); } $("rpPlay").textContent = R.playing ? t("index.pause") : t("index.play"); },
    redraw: () => { if (R.r) { buildBase(R.A, game()); draw(true); } },
  };
})();
