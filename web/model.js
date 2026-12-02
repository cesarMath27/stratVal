// Pure data logic: aggregation, "why crucial" explanations and the decision engine.
// No DOM here so it runs in Node for tests (see tests/test_model.js).
(function (root) {
  const t = (key, values) => root.I18n ? root.I18n.t(key, values) : key;
  const SIDE = { attacker: "ATK", defender: "DEF" };
  const pretty = (s) => (s || "?").replace(/-/g, " ");
  const KIND = { smoke: "reason.kindSmoke", wall: "reason.kindWall", blind: "reason.kindBlind", info: "reason.kindInfo", damage: "reason.kindDamage", move: "reason.kindMove", heal: "reason.kindHeal" };

  function rounds(game, roundN) {
    return roundN == null ? game.rounds : game.rounds.filter((r) => r.n === roundN);
  }

  function teamCasts(game, roundN, team) {
    const out = [];
    for (const r of rounds(game, roundN))
      for (const c of r.casts) if (c.team === team) out.push({ ...c, round: r.n, won: r.winner === team });
    return out;
  }

  // Human-readable reasons behind a cast's score.
  function why(c) {
    const m = c.m || {}, out = [], count = (n, one, many, values = {}) => t(n === 1 ? one : many, { ...values, n });
    if (m.kind) out.push({ t: KIND[m.kind] ? t(KIND[m.kind]) : m.kind, k: "kind" });
    if (m.setup) out.push({ t: t("reason.setup"), k: "" });
    if (m.abilityKills) out.push({ t: count(m.abilityKills, "reason.abilityKillOne", "reason.abilityKillMany"), k: "star" });
    if (m.abilityDmg) out.push({ t: t("reason.abilityDamage", { n: m.abilityDmg }), k: "star" });
    if (c.side === "defender") {
      if (m.enemiesStopped) out.push({ t: count(m.enemiesStopped, "reason.enemiesStoppedOne", "reason.enemiesStoppedMany"), k: "star" });
    } else if (m.nearKills) out.push({ t: count(m.nearKills, "reason.openedOne", "reason.openedMany"), k: "star" });
    if (m.contained) out.push({ t: count(m.contained, "reason.containedOne", "reason.containedMany"), k: "star" });
    if (m.protected) out.push({ t: count(m.protected, "reason.protectedOne", "reason.protectedMany"), k: "star" });
    if (m.savedLife) out.push({ t: t("reason.savedLife"), k: "star" });
    if (m.spotted) out.push({ t: count(m.spotted, "reason.spottedOne", "reason.spottedMany"), k: "star" });
    if (m.infoKill) out.push({ t: t("reason.infoKill"), k: "star" });
    if (m.zoneHeld) out.push({ t: t("reason.zoneHeld"), k: "star" });
    if (m.plantDenied) out.push({ t: t("reason.plantDenied"), k: "star" });
    if (m.plantDelayedS) out.push({ t: t("reason.plantDelayed", { n: m.plantDelayedS }), k: "" });
    if (m.coveredPlant) out.push({ t: t("reason.coveredPlant"), k: "star" });
    if (m.cleanEntry) out.push({ t: t("reason.cleanEntry"), k: "star" });
    if (m.ledToPlant) out.push({ t: t("reason.ledToPlant"), k: "star" });
    if (m.nearDeaths) out.push({ t: count(m.nearDeaths, "reason.deathOne", "reason.deathMany"), k: "bad" });
    if (out.length <= (m.kind ? 1 : 0) + (m.setup ? 1 : 0)) out.push({ t: t("reason.noEffect"), k: "" });
    return out;
  }

  function abilityTable(game, roundN, team) {
    const by = {};
    let spent = 0;
    for (const c of teamCasts(game, roundN, team)) {
      const key = c.player + "|" + c.ability;
      const a = (by[key] ||= { player: c.player, ability: c.ability, slot: c.slot, uses: 0, credits: 0, impact: 0, crucial: 0 });
      a.uses++; a.credits += c.cost; a.impact += c.score; a.crucial += c.crucial ? 1 : 0;
      spent += c.cost;
    }
    return Object.values(by).map((a) => ({
      ...a,
      impact: +a.impact.toFixed(1),
      avg: +(a.impact / a.uses).toFixed(1),
      per100: a.credits ? +((a.impact / a.credits) * 100).toFixed(1) : null,
      share: spent ? a.credits / spent : 0,
    }));
  }

  function roundStats(game, team) {
    return game.rounds.map((r) => {
      const mine = r.casts.filter((c) => c.team === team);
      const top = mine.reduce((b, c) => (!b || c.score > b.score ? c : b), null);
      return {
        n: r.n, won: r.winner === team, side: r.sides[team], winType: r.winType, plant: !!r.plant,
        credits: mine.reduce((s, c) => s + c.cost, 0),
        impact: +mine.reduce((s, c) => s + c.score, 0).toFixed(1),
        crucial: mine.filter((c) => c.crucial).length,
        kills: r.kills.filter((k) => k.kteam === team && k.vteam !== team).length,
        deaths: r.kills.filter((k) => k.vteam === team).length,
        top,
      };
    });
  }

  // Rule-based decision engine. Returns recommendations sorted by priority.
  function recommendations(game, roundN, team, name) {
    const out = [];
    const rs = rounds(game, roundN);
    const lost = rs.filter((r) => r.winner !== team);

    // 1) Utility bought and thrown with no fight nearby, in rounds that were lost.
    const wasted = {};
    for (const r of lost)
      for (const c of r.casts) {
        const m = c.m || {};
        if (c.team === team && c.cost > 0 && c.t > 0 && c.score <= 1 && !m.nearKills && !m.nearDeaths && !m.abilityDmg) {
          const k = c.player + "|" + c.ability;
          (wasted[k] ||= { player: c.player, ability: c.ability, credits: 0, rounds: new Set() });
          wasted[k].credits += c.cost; wasted[k].rounds.add(r.n);
        }
      }
    for (const w of Object.values(wasted).sort((a, b) => b.credits - a.credits).slice(0, 3))
      if (w.credits >= (roundN == null ? 600 : 200))
        out.push({ p: w.credits >= (roundN == null ? 1500 : 400) ? "alta" : "media", title: t("model.wastedTitle", { player: name(w.player), ability: pretty(w.ability) }),
          detail: t("model.wastedDetail", { credits: w.credits }),
          rounds: [...w.rounds] });

    // 2) Attack: first death with no team utility in the previous 8 s = dry entry.
    const dry = [];
    for (const r of lost) {
      if (r.sides[team] !== "attacker") continue;
      const first = r.kills.filter((k) => k.vteam === team && k.t > 0).sort((a, b) => a.t - b.t)[0];
      if (!first) continue;
      const support = r.casts.filter((c) => c.team === team && c.t <= first.t && c.t >= first.t - 8).length;
      if (support < 2) dry.push(r.n);
    }
    if (dry.length)
      out.push({ p: dry.length >= 3 ? "alta" : "media", title: t("model.dryTitle", { count: dry.length }),
        detail: t("model.dryDetail"),
        rounds: dry });

    // 3) Defense: spike planted, round lost, little utility used after the plant.
    const retake = [];
    for (const r of lost) {
      if (r.sides[team] !== "defender" || !r.plant) continue;
      const after = r.casts.filter((c) => c.team === team && c.t >= r.plant.t).length;
      if (after < 3) retake.push(r.n);
    }
    if (retake.length)
      out.push({ p: retake.length >= 3 ? "alta" : "media", title: t("model.retakeTitle", { count: retake.length }),
        detail: t("model.retakeDetail"),
        rounds: retake });

    // 4) Died with utility still in the pocket.
    const unused = {};
    for (const r of rs)
      for (const [p, n] of Object.entries(r.unusedAtDeath || {}))
        if (game.agents && p in game.agents && teamOf(game, r, p) === team) {
          (unused[p] ||= { n: 0, rounds: [] });
          unused[p].n += n; unused[p].rounds.push(r.n);
        }
    for (const [p, u] of Object.entries(unused).sort((a, b) => b[1].n - a[1].n).slice(0, 2))
      if (u.n >= (roundN == null ? 6 : 2))
        out.push({ p: u.n >= (roundN == null ? rs.length : 3) ? "alta" : "media", title: t("model.unusedTitle", { player: name(p) }),
          detail: t("model.unusedDetail", { count: u.n }), rounds: u.rounds.slice(0, 8) });

    // 5) Purchase efficiency: bought abilities that return far less than the team average.
    if (roundN == null) {
      const table = abilityTable(game, null, team).filter((a) => a.credits > 0);
      const tot = table.reduce((s, a) => s + a.impact, 0), cr = table.reduce((s, a) => s + a.credits, 0);
      const avg = cr ? (tot / cr) * 100 : 0;
      for (const a of table.filter((a) => a.uses >= 4 && a.per100 < avg * 0.35).sort((x, y) => x.per100 - y.per100).slice(0, 2))
        out.push({ p: "media", title: t("model.reviewTitle", { ability: pretty(a.ability), player: name(a.player) }),
          detail: t("model.reviewDetail", { impact: a.per100, average: avg.toFixed(1), credits: a.credits }),
          rounds: [] });
      const best = abilityTable(game, null, team).filter((a) => a.uses >= 3).sort((x, y) => y.crucial / y.uses - x.crucial / x.uses)[0];
      if (best && best.crucial)
        out.push({ p: "ok", title: t("model.keepTitle", { ability: pretty(best.ability), player: name(best.player) }),
          detail: t("model.keepDetail", { crucial: best.crucial, uses: best.uses, percent: Math.round((best.crucial / best.uses) * 100) }),
          rounds: [] });
    }
    const order = { alta: 0, media: 1, baja: 2, ok: 3 };
    return out.sort((a, b) => order[a.p] - order[b.p]);
  }

  function teamOf(game, r, pid) {
    for (const c of r.casts) if (c.player === pid) return c.team;
    for (const k of r.kills) if (k.victim === pid) return k.vteam;
    return null;
  }

  // Compact payload for the Gemini coach (aggregates only, never the raw feed).
  function coachSummary(series, game, roundN, team, name) {
    const opp = Object.keys(game.teams).find((t) => t !== team);
    const rs = roundStats(game, team);
    const scoped = roundN == null ? rs : rs.filter((r) => r.n === roundN);
    const players = {};
    for (const c of teamCasts(game, roundN, team)) {
      const p = (players[c.player] ||= { jugador: name(c.player), agente: game.agents?.[c.player], usos: 0, cruciales: 0, creditos: 0, impacto: 0 });
      p.usos++; p.cruciales += c.crucial ? 1 : 0; p.creditos += c.cost; p.impacto = +(p.impacto + c.score).toFixed(1);
    }
    const cr = teamCasts(game, roundN, team).filter((c) => c.crucial).sort((a, b) => b.score - a.score).slice(0, 15);
    const out = {
      alcance: roundN == null ? t("app.mapFull") : t("app.round", { n: roundN }).toLowerCase(),
      partido: series.title, evento: `${series.event} · ${series.stage}`, mapa: game.map,
      equipo: game.teams[team], rival: game.teams[opp],
      marcador: `${rs.filter((r) => r.won).length}-${rs.filter((r) => !r.won).length}`,
      reglaCrucial: t("model.ruleCrucial"),
      jugadores: Object.values(players),
      rondas: scoped.map((r) => ({ ronda: r.n, lado: SIDE[r.side] || r.side, ganada: r.won, tipo: r.winType, plant: r.plant,
        kills: r.kills, muertes: r.deaths, creditosUtilidad: r.credits, impacto: r.impact, cruciales: r.crucial,
        mejorHabilidad: r.top ? `${pretty(r.top.ability)} (${name(r.top.player)}, ${r.top.score})` : null })),
      habilidadesCruciales: cr.map((c) => ({ ronda: c.round, jugador: name(c.player), habilidad: pretty(c.ability),
        lado: SIDE[c.side], segundo: c.t, score: c.score, razones: why(c).map((w) => w.t) })),
      habilidadesApoyo: teamCasts(game, roundN, team).filter((c) => c.tier === "apoyo").sort((a, b) => b.score - a.score).slice(0, 12)
        .map((c) => ({ ronda: c.round, jugador: name(c.player), habilidad: pretty(c.ability), score: c.score, razones: why(c).map((w) => w.t) })),
      costos: abilityTable(game, roundN, team).sort((a, b) => b.credits - a.credits).slice(0, 20)
        .map((a) => ({ jugador: name(a.player), habilidad: pretty(a.ability), usos: a.uses, creditos: a.credits,
          impacto: a.impact, impactoPor100: a.per100, cruciales: a.crucial })),
      motorReglas: recommendations(game, roundN, team, name).map((r) => ({ prioridad: r.p, titulo: r.title, detalle: r.detail, rondas: r.rounds })),
    };
    if (roundN != null) {
      const r = game.rounds.find((x) => x.n === roundN);
      out.lanzamientosRonda = r.casts.map((c) => ({ equipo: c.team === team ? t("model.ownTeam") : t("model.opponent"), jugador: name(c.player),
        habilidad: pretty(c.ability), segundo: c.t, nivel: c.tier, score: c.score, razones: why(c).map((w) => w.t) }));
      out.killsRonda = r.kills.map((k) => ({ segundo: k.t, killer: name(k.killer), victima: name(k.victim), arma: k.weapon,
        favor: k.kteam === team }));
    }
    return out;
  }

  const api = { SIDE, pretty, rounds, teamCasts, why, abilityTable, roundStats, recommendations, coachSummary };
  if (typeof module !== "undefined") module.exports = api; else root.Model = api;
})(typeof window !== "undefined" ? window : globalThis);
