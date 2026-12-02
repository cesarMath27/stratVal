// node tests/test_model.js — checks the decision engine and aggregation.
global.I18n = require("../web/i18n.js");
I18n.setLanguage("es");
const M = require("../web/model.js");
const assert = require("assert");
const c = (o) => ({ player: "p1", team: "A", side: "attacker", ability: "flash", cost: 250, t: 5, score: 0, crucial: false, m: {}, ...o });
const game = {
  map: "haven", teams: { A: "Us", B: "Them" }, agents: { p1: "phoenix", p2: "sova" },
  rounds: [
    { n: 1, winner: "B", sides: { A: "attacker", B: "defender" }, plant: null, unusedAtDeath: {},
      casts: [c({}), c({ t: 9 }), c({ t: 12 })], kills: [{ t: 20, killer: "x", victim: "p1", kteam: "B", vteam: "A" }] },
    { n: 2, winner: "A", sides: { A: "attacker", B: "defender" }, plant: { t: 30 }, unusedAtDeath: {},
      casts: [c({ score: 45, crucial: true, m: { nearKills: 2, cleanEntry: true } }), c({ player: "p2", ability: "recon", cost: 0, score: 5 })], kills: [] },
  ],
};
const name = (p) => p.toUpperCase();
const recs = M.recommendations(game, null, "A", name);
assert(recs.some((r) => r.title.includes("Entradas secas") && r.rounds.includes(1)), "dry entry detected");
assert(recs.some((r) => r.title.includes("sin contacto")), "wasted utility detected");
assert(recs.find((r) => r.p === "ok"), "strength reported");
const tab = M.abilityTable(game, null, "A");
const flash = tab.find((a) => a.ability === "flash");
assert.strictEqual(flash.uses, 4); assert.strictEqual(flash.credits, 1000); assert.strictEqual(flash.crucial, 1);
assert.strictEqual(tab.find((a) => a.ability === "recon").per100, null, "free ability has no per-100");
assert(M.why(game.rounds[1].casts[0]).some((w) => w.t.includes("Entrada limpia")));
const s = M.coachSummary({ title: "Us vs Them", event: "E", stage: "S" }, game, 2, "A", name);
assert.strictEqual(s.marcador, "1-1"); assert.strictEqual(s.lanzamientosRonda.length, 2);
console.log("test_model ok");
