/* stratVal Utility Lab — rendering layer. Logic lives in model.js. */
const M = window.Model;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const t = (...args) => I18n.t(...args);
const fmt = (n) => (n == null ? "—" : Number(n).toLocaleString(I18n.locale));

const S = { index: null, series: null, gi: 0, round: null, team: null, side: "all", list: "key", assets: null,
  gemini: null, layers: { heat: true, callouts: true, kills: false, deaths: false, spike: true },
  sort: { k: "impact", dir: -1 }, coachCache: {}, cache: {} };

const name = (pid) => S.series?.players?.[pid]?.name || pid;
const game = () => S.series.games[S.gi];
const opp = () => Object.keys(game().teams).find((t) => t !== S.team);

/* ---------------- tooltip ---------------- */
const tip = $("tip");
function showTip(html, x, y) {
  tip.innerHTML = html; tip.classList.add("show");
  const r = tip.getBoundingClientRect();
  tip.style.left = Math.min(x + 14, innerWidth - r.width - 8) + "px";
  tip.style.top = Math.min(y + 14, innerHeight - r.height - 8) + "px";
}
const hideTip = () => tip.classList.remove("show");

/* ---------------- boot ---------------- */
async function boot() {
  window.name = "nasx-main"; // the board's "← Análisis" link comes back to this same tab
  initIntro(); initTheme();
  addEventListener("languagechange", () => {
    if (S.index) renderSeriesList();
    if (S.series) renderAll(true);
    if (S.gemini === false) $("geminiPill").querySelector(".model").textContent = t("app.noApiKey");
  });
  fetch("/api/status").then((r) => r.json()).then((s) => {
    S.gemini = s.gemini;
    const pill = $("geminiPill");
    pill.querySelector(".dot").classList.toggle("on", s.gemini);
    pill.querySelector(".model").textContent = s.gemini ? s.model : t("app.noApiKey");
  }).catch(() => {});
  try {
    S.index = await (await fetch("/data/index.json")).json();
  } catch {
    $("emptyState").innerHTML = `<div><h2>${t("index.noDataTitle")}</h2><p>${t("index.noDataBody")}</p></div>`;
    return;
  }
  renderSeriesList();
  $("search").addEventListener("input", renderSeriesList);
  bindSeg("sideMode", (v) => { S.side = v; renderCasts(); drawMap(); });
  bindSeg("listMode", (v) => { S.list = v; renderCasts(); drawMap(); });
  $("layers").addEventListener("change", (e) => { S.layers[e.target.value] = e.target.checked; drawMap(); });
  S.assets = await fetch("/data/assets.json").then((r) => (r.ok ? r.json() : null)).catch(() => null);
  $("coachBtn").addEventListener("click", runCoach);
  addEventListener("resize", () => S.series && drawMap());
  const h = new URLSearchParams(location.hash.slice(1)), first = h.get("s") || S.index.series[0]?.seriesId;
  if (first) await openSeries(first, +(h.get("g") || 0), h.get("r") ? +h.get("r") : null);
  if (h.get("t")) { window.Replay?.seek(+h.get("t")); $("replayCard").scrollIntoView(); }
}

function bindSeg(id, fn) {
  $(id).addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    $(id).querySelectorAll("button").forEach((x) => x.classList.toggle("active", x === b));
    fn(b.dataset.v);
  });
}

/* Intro: once per session; click, any key or "Skip" closes it. Add #intro to the URL to replay it. */
function initIntro() {
  const el = $("intro");
  let seen = false;
  try { seen = sessionStorage.getItem("sv-intro") === "1" && location.hash !== "#intro"; sessionStorage.setItem("sv-intro", "1"); } catch {}
  if (seen) return;
  el.hidden = false;
  const close = () => { el.classList.add("out"); removeEventListener("keydown", close); setTimeout(() => el.remove(), 700); };
  el.addEventListener("click", close);
  addEventListener("keydown", close);
  setTimeout(close, matchMedia("(prefers-reduced-motion: reduce)").matches ? 1200 : 3000);
}

function initTheme() {
  let t = null;
  try { t = localStorage.getItem("nasx-theme"); } catch {}
  if (t) document.documentElement.dataset.theme = t;
  $("themeBtn").addEventListener("click", () => {
    const dark = document.documentElement.dataset.theme
      ? document.documentElement.dataset.theme === "dark"
      : matchMedia("(prefers-color-scheme: dark)").matches;
    const next = dark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("nasx-theme", next); } catch {}
    if (S.series) renderAll();
  });
}

/* ---------------- sidebar ---------------- */
function renderSeriesList() {
  const q = $("search").value.toLowerCase();
  const groups = {};
  for (const s of S.index.series) {
    const hay = `${s.title} ${s.event} ${s.stage} ${s.maps.join(" ")}`.toLowerCase();
    if (q && !hay.includes(q)) continue;
    (groups[s.event] ||= []).push(s);
  }
  $("seriesList").innerHTML = Object.entries(groups).map(([ev, list]) => `
    <div class="side-label">${esc(ev)}</div>
    ${list.map((s) => `<button class="series-item ${S.series?.seriesId === s.seriesId ? "active" : ""}" data-s="${s.seriesId}">
      <div class="t">${esc(s.title)}</div>
      <div class="m">${esc(s.stage)} · ${new Date(s.date).toLocaleDateString(I18n.locale, { day: "numeric", month: "short", year: "numeric" })}</div>
      <div class="map-tags">${s.maps.map((m) => `<span class="tag">${esc(m)}</span>`).join("")}</div>
    </button>`).join("")}`).join("") || `<p class="muted">${t("index.noResults")}</p>`;
  $("seriesList").querySelectorAll(".series-item").forEach((b) => b.addEventListener("click", () => openSeries(b.dataset.s)));
}

async function openSeries(sid, gi = 0, round = null) {
  if (!S.cache[sid]) S.cache[sid] = await (await fetch(`/data/series_${sid}.json`)).json();
  S.series = S.cache[sid];
  S.gi = Math.min(gi, S.series.games.length - 1); S.round = round ?? S.series.games[S.gi].rounds[0]?.n ?? null;
  const ids = Object.keys(S.series.teams);
  S.team = ids.find((t) => S.series.teams[t] === S.index.team) || ids[0];
  location.hash = "s=" + sid;
  $("emptyState").hidden = true; $("view").hidden = false;
  renderSeriesList();
  renderAll();
}

/* ---------------- render everything ---------------- */
function renderAll(keepReplay = false) {
  const s = S.series;
  $("matchTitle").textContent = s.title;
  $("matchSub").textContent = `${s.event} · ${s.stage} · ${new Date(s.date).toLocaleString(I18n.locale, { dateStyle: "medium", timeStyle: "short" })}`;
  const tids = Object.keys(game().teams);
  $("focusSwitch").innerHTML = tids.map((t) => `<button data-t="${t}" class="${t === S.team ? "active" : ""}">${esc(game().teams[t])}</button>`).join("");
  $("focusSwitch").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { S.team = b.dataset.t; renderAll(); }));
  renderMapTabs(); renderKpis(); renderRounds(); renderCasts(); drawMap(); renderMatrix(); renderCost(); renderSpend(); renderRecos(); renderRamps(); renderCoachCached();
  if (keepReplay) window.Replay?.languageChanged(); else window.Replay?.load();
}

function renderScoped() { // after a round change
  renderKpis(); renderRounds(); renderCasts(); drawMap(); renderMatrix(); renderCost(); renderSpend(); renderRecos(); renderCoachCached(); window.Replay?.load();
}

function selectRound(n) { S.round = S.round === n ? null : n; renderScoped(); }

function renderMapTabs() {
  $("mapTabs").innerHTML = S.series.games.map((g, i) => {
    const w = g.rounds.filter((r) => r.winner === S.team).length, l = g.rounds.length - w;
    return `<button role="tab" aria-selected="${i === S.gi}" class="map-tab ${i === S.gi ? "active" : ""}" data-i="${i}">
      <div class="n">${t("app.match", { n: i + 1 })}</div><div class="mp">${esc(g.map)}</div>
      <div class="sc num"><span class="${w > l ? "res-w" : "res-l"}">${w > l ? t("app.won") : t("app.lost")}</span> ${w}–${l}</div></button>`;
  }).join("");
  $("mapTabs").querySelectorAll(".map-tab").forEach((b) => b.addEventListener("click", () => { S.gi = +b.dataset.i; S.round = game().rounds[0]?.n ?? null; renderAll(); }));
}

/* ---------------- KPIs ---------------- */
function renderKpis() {
  const g = game(), casts = M.teamCasts(g, S.round, S.team);
  const cr = casts.filter((c) => c.crucial).length;
  const credits = casts.reduce((s, c) => s + c.cost, 0);
  const bought = casts.filter((c) => c.cost > 0);
  const per100 = credits ? (bought.reduce((s, c) => s + c.score, 0) / credits) * 100 : 0;
  const rs = M.roundStats(g, S.team);
  const scoped = S.round == null ? rs : rs.filter((r) => r.n === S.round);
  const unused = M.rounds(g, S.round).reduce((s, r) => s + Object.entries(r.unusedAtDeath || {})
    .filter(([p]) => r.casts.some((c) => c.player === p && c.team === S.team) || r.kills.some((k) => k.victim === p && k.vteam === S.team))
    .reduce((a, [, n]) => a + n, 0), 0);
  let tiles;
  if (S.round == null) {
    const withC = rs.filter((r) => r.crucial > 0), without = rs.filter((r) => r.crucial === 0);
    const wr = (a) => (a.length ? Math.round((a.filter((r) => r.won).length / a.length) * 100) + "%" : "—");
    tiles = [
      [t("app.score"), `${rs.filter((r) => r.won).length}–${rs.filter((r) => !r.won).length}`, t("app.mapRounds", { value: rs.length })],
      [t("app.criticalSupport"), `${cr} · ${casts.filter((c) => c.tier === "apoyo").length}`, t("app.usesUtility", { value: casts.length })],
      [t("app.creditsUtility"), fmt(credits), t("app.perRound", { value: fmt(Math.round(credits / Math.max(rs.length, 1))) })],
      [t("app.impactPer100"), per100.toFixed(1), t("app.purchasedAbilities")],
      [t("app.winRateOne"), wr(withC), t("app.withoutCrucial", { value: wr(without) })],
      [t("app.unusedAtDeath"), unused, t("app.wastedCharges")],
    ];
  } else {
    const r = scoped[0];
    tiles = [
      [t("app.result"), r.won ? t("app.won") : t("app.lost"), `${sideName(r.side)} · ${winType(r.winType)}`],
      [t("app.criticalSupport"), `${cr} · ${casts.filter((c) => c.tier === "apoyo").length}`, t("app.uses", { value: casts.length })],
      [t("app.creditsUtility"), fmt(credits), t("app.fullLoadout", { value: fmt(g.rounds.find((x) => x.n === S.round).loadout[S.team]) })],
      [t("app.totalImpact"), r.impact, t("app.scoreSum")],
      [t("app.killsDeaths"), `${r.kills}–${r.deaths}`, r.plant ? t("app.spikePlanted") : t("app.noPlant")],
      [t("app.unusedAtDeath"), unused, t("app.charges")],
    ];
  }
  $("kpis").innerHTML = tiles.map(([l, v, h]) => `<div class="kpi"><div class="l">${l}</div><div class="v">${v}</div><div class="h">${h}</div></div>`).join("");
}

const winType = (w) => ({ opponentEliminated: t("app.winTypeElimination"), bombDefused: t("app.winTypeDefused"), bombExploded: t("app.winTypeExploded"), timeExpired: t("app.winTypeTime") })[w] || w || "";
const sideName = (side) => ({ attacker: t("app.attack"), defender: t("app.defense") })[side] || "";

/* ---------------- round strip ---------------- */
function renderRounds() {
  const rs = M.roundStats(game(), S.team);
  $("roundStrip").innerHTML = `<button class="round-btn all ${S.round == null ? "active" : ""}" data-n="">${t("app.mapFull")}</button>` +
    rs.map((r) => `<button class="round-btn ${r.n === 13 ? "half" : ""} ${S.round === r.n ? "active" : ""}" data-n="${r.n}"
      aria-label="${t("app.roundAria", { n: r.n, result: r.won ? t("app.wonLower") : t("app.lostLower"), count: r.crucial })}">
      ${r.crucial ? `<span class="cr">${r.crucial}</span>` : ""}
      <span class="rn">${r.n}</span><span class="bar ${r.won ? "w" : "l"}"></span><span class="side">${M.SIDE[r.side] || ""}</span></button>`).join("");
  $("roundStrip").querySelectorAll(".round-btn").forEach((b) => {
    b.addEventListener("click", () => { b.dataset.n === "" ? (S.round = null, renderScoped()) : selectRound(+b.dataset.n); });
    const r = rs.find((x) => x.n === +b.dataset.n);
    if (r) {
      b.addEventListener("mousemove", (e) => showTip(`<b>${t("app.round", { n: r.n })}</b> · ${r.won ? t("app.won") : t("app.lost")} (${winType(r.winType)})<br>
        <span class="k">${t("index.side")}</span> ${sideName(r.side) || "?"} · <span class="k">${t("app.killsShort")}</span> ${r.kills}–${r.deaths}<br>
        <span class="k">${t("app.utility")}</span> ${fmt(r.credits)} ${t("app.credits")} · <span class="k">${t("app.impact")}</span> ${r.impact}<br>
        ${r.top ? `<span class="k">${t("app.best")}</span> <b>${esc(M.pretty(r.top.ability))}</b> (${esc(name(r.top.player))})` : ""}`, e.clientX, e.clientY));
      b.addEventListener("mouseleave", hideTip);
    }
  });
}

/* ---------------- tactical map ---------------- */
let markers = [], hoverIdx = null;
const imgCache = {};
function img(url) {
  if (!url) return null;
  let im = imgCache[url];
  if (!im) { im = imgCache[url] = new Image(); im.onload = () => { if (S.series) { drawMap(); window.Replay?.redraw(); } }; im.src = url; }
  return im.complete && im.naturalWidth ? im : null;
}
const agentInfo = (a) => S.assets?.agents?.[a];
const abilityInfo = (a, ab) => agentInfo(a)?.abilities?.[ab];
const abilityName = (a, ab) => abilityInfo(a, ab)?.name || M.pretty(ab);
const agentName = (a) => agentInfo(a)?.name || a || "";
const agentOf = (pid) => game().agents?.[pid];
const TIER_STYLE = {
  crucial: { label: "app.crucial", ring: "#fab219", css: "var(--warning)" },
  apoyo: { label: "app.support", ring: "#3987e5", css: "var(--series-1)" },
  neutral: { label: "app.neutral", ring: "#898781", css: "var(--muted)" },
  negativa: { label: "app.negative", ring: "#e66767", css: "var(--neg)" },
};
const tierOf = (c) => {
  const tier = TIER_STYLE[c.tier] || TIER_STYLE.neutral;
  return { ...tier, label: t(tier.label) };
};
const when = (c) => (c.t < 0 ? t("app.setup") : t("app.second", { n: c.t }));
// The map backdrop is always dark (minimaps are light line art), so the heat ramp is fixed: light = high.
const HEAT = ["#0d366b", "#184f95", "#256abf", "#3987e5", "#6da7ec", "#9ec5f4", "#cde2fb"];
function hexRgb(h) { h = h.replace("#", ""); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); }
function heatColor(t) {
  const st = HEAT.map(hexRgb), x = Math.max(0, Math.min(1, t)) * (st.length - 1), i = Math.min(Math.floor(x), st.length - 2), f = x - i;
  return st[i].map((v, k) => Math.round(v + (st[i + 1][k] - v) * f));
}
function renderRamps() {
  $("ramp").style.background = `linear-gradient(90deg, ${HEAT.join(",")})`;
  $("divRamp").style.background = `linear-gradient(90deg, var(--neg), var(--mid), var(--series-1))`;
}

// Casts shown in both the list and on the map, in the same order (numbers match).
function shownCasts() {
  const casts = M.teamCasts(game(), S.round, S.team).filter((c) => S.side === "all" || c.side === S.side);
  if (S.list === "key") return casts.filter((c) => c.tier === "crucial" || c.tier === "apoyo").sort((a, b) => b.score - a.score);
  if (S.list === "crucial") return casts.filter((c) => c.crucial).sort((a, b) => b.score - a.score);
  if (S.list === "worst") return casts.filter((c) => c.cost > 0).sort((a, b) => a.score - b.score).slice(0, 15);
  return casts.sort((a, b) => a.round - b.round || a.t - b.t);
}

function drawMap() {
  const g = game(), A = S.assets?.maps?.[g.map], b = g.bounds;
  const cv = $("mapCanvas"), W = 900, H = 900, dpr = devicePixelRatio || 1;
  cv.width = W * dpr; cv.height = H * dpr;
  const ctx = cv.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // GRID uses in-game coordinates; valorant-api documents the game -> minimap transform.
  const P = A ? (p) => [(p[1] * A.xMultiplier + A.xScalarToAdd) * W, (p[0] * A.yMultiplier + A.yScalarToAdd) * H]
              : (p) => [((p[0] - b.min.x) / (b.max.x - b.min.x)) * W, ((b.max.y - p[1]) / (b.max.y - b.min.y)) * H];
  ctx.fillStyle = "#121211"; ctx.fillRect(0, 0, W, H);
  const mapImg = A && img(A.img);
  if (mapImg) { ctx.globalAlpha = 0.85; ctx.drawImage(mapImg, 0, 0, W, H); ctx.globalAlpha = 1; }

  const rs = M.rounds(g, S.round), full = S.round == null;
  const all = M.teamCasts(g, S.round, S.team).filter((c) => S.side === "all" || c.side === S.side);
  const shown = shownCasts();

  // Impact zones: gaussian splat of every cast weighted by its positive impact.
  if (S.layers.heat) {
    const R = 150, heat = new Float32Array(R * R), sig = 3.2, rad = Math.ceil(sig * 3);
    for (const c of all) {
      const w = Math.max(0, c.score); if (!w) continue;
      const [px, py] = P(c.pos), cx = (px / W) * R, cy = (py / H) * R;
      for (let j = Math.max(0, Math.floor(cy - rad)); j < Math.min(R, cy + rad); j++)
        for (let i = Math.max(0, Math.floor(cx - rad)); i < Math.min(R, cx + rad); i++)
          heat[j * R + i] += w * Math.exp(-((i - cx) ** 2 + (j - cy) ** 2) / (2 * sig * sig));
    }
    let hmax = 0; for (const v of heat) hmax = Math.max(hmax, v);
    if (hmax > 0) {
      const off = document.createElement("canvas"); off.width = off.height = R;
      const oc = off.getContext("2d"), im = oc.createImageData(R, R);
      for (let k = 0; k < heat.length; k++) {
        const t = heat[k] / hmax; if (t < 0.06) continue;
        im.data.set([...heatColor(0.2 + 0.8 * t), Math.round(255 * Math.min(0.75, 0.15 + 0.7 * Math.pow(t, 0.8)))], k * 4);
      }
      oc.putImageData(im, 0, 0);
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high"; ctx.drawImage(off, 0, 0, W, H);
    }
  }

  const label = (text, x, y, size, color) => {
    ctx.font = `${size >= 20 ? 800 : 600} ${size}px system-ui, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.lineWidth = size >= 20 ? 5 : 3.5; ctx.strokeStyle = "rgba(10,10,10,.85)"; ctx.strokeText(text, x, y);
    ctx.fillStyle = color; ctx.fillText(text, x, y);
  };
  // Zone names first (under markers); site letters are drawn last so markers never hide them.
  const calloutText = (c) => c.super === "Attacker Side" ? "Spawn ATK" : c.super === "Defender Side" ? "Spawn DEF" : `${c.super} ${c.region}`;
  if (A && S.layers.callouts)
    for (const c of A.callouts) if (!/^site$/i.test(c.region)) label(calloutText(c), c.uv[0] * W, c.uv[1] * H, 11, "rgba(240,239,236,.8)");

  markers = [];
  for (const r of rs) for (const k of r.kills) {
    if (!k.vpos) continue;
    const [x, y] = P(k.vpos);
    const txt = t("app.killTooltip", { killer: esc(name(k.killer)), victim: esc(name(k.victim)), weapon: esc(k.weapon || "?"), round: r.n, second: k.t });
    const dot = (col) => { ctx.globalAlpha = full ? 0.7 : 1; ctx.beginPath(); ctx.arc(x, y, full ? 4 : 6, 0, 7); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = "#121211"; ctx.stroke(); ctx.globalAlpha = 1; };
    if (S.layers.kills && k.kteam === S.team && k.vteam !== S.team) {
      dot("#199e70");
      markers.push({ x, y, html: `<b>${t("app.enemyEliminatedHere")}</b><br>${txt}` });
    } else if (S.layers.deaths && k.vteam === S.team) {
      dot("#e66767");
      markers.push({ x, y, html: `<b>${t("app.teamDeathHere", { team: esc(g.teams[S.team]) })}</b><br>${txt}` });
    }
  }
  if (S.layers.spike) {
    // Group plants by nearest site so the full map shows "A ×5" instead of a pile of overlapping diamonds.
    const sites = (A?.callouts || []).filter((c) => /^site$/i.test(c.region));
    const groups = {};
    for (const r of rs) if (r.plant?.pos) {
      const [x, y] = P(r.plant.pos);
      const site = sites.length ? sites.reduce((a, b) => (Math.hypot(a.uv[0] * W - x, a.uv[1] * H - y) < Math.hypot(b.uv[0] * W - x, b.uv[1] * H - y) ? a : b)).super : "?";
      (groups[site] ||= []).push({ r, x, y });
    }
    for (const [site, list] of Object.entries(groups)) {
      const x = list.reduce((s, q) => s + q.x, 0) / list.length, y = list.reduce((s, q) => s + q.y, 0) / list.length;
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4);
      ctx.fillStyle = "#fab219"; ctx.fillRect(-6, -6, 12, 12); ctx.strokeStyle = "#121211"; ctx.lineWidth = 2; ctx.strokeRect(-6, -6, 12, 12); ctx.restore();
      if (list.length > 1) label(`×${list.length}`, x + 18, y, 13, "#fab219");
      markers.push({ x, y, r: 12, html: `<b>${t("app.spikeAt", { site: esc(site) })}</b> · ${list.length} ${t(list.length === 1 ? "app.timeCountOne" : "app.timeCountMany")}<br>` +
        list.map((q) => `${t("app.round", { n: q.r.n })} · ${t("app.second", { n: q.r.plant.t })} · ${esc(name(q.r.plant.player))}`).join("<br>") });
    }
  }

  // Ability markers: agent portrait, ring colour = verdict, line = aim direction, badge = list number.
  const LIMIT = full ? 10 : Infinity, many = Math.min(shown.length, LIMIT) > 40, rad = many ? 10 : 15;
  const order = shown.map((c, i) => i).filter((i) => i < LIMIT || i === hoverIdx).sort((a, b) => (a === hoverIdx) - (b === hoverIdx));
  for (const i of order) {
    const c = shown[i], [x, y] = P(c.pos), hot = i === hoverIdx, r = hot ? rad + 6 : rad;
    const ring = tierOf(c).ring;
    if (c.view && (!many || hot)) {
      // Aim vector goes through the same axis swap as positions.
      const vx = A ? c.view[1] * A.xMultiplier : c.view[0], vy = A ? c.view[0] * A.yMultiplier : -c.view[1], n = Math.hypot(vx, vy) || 1;
      ctx.strokeStyle = ring; ctx.globalAlpha = hot ? 1 : 0.8; ctx.lineWidth = hot ? 3 : 2;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (vx / n) * (r + 26), y + (vy / n) * (r + 26)); ctx.stroke(); ctx.globalAlpha = 1;
    }
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = "#1a1a19"; ctx.fill();
    const portrait = img(agentInfo(agentOf(c.player))?.icon);
    if (portrait) { ctx.save(); ctx.beginPath(); ctx.arc(x, y, r - 1, 0, 7); ctx.clip(); ctx.drawImage(portrait, x - r, y - r, r * 2, r * 2); ctx.restore(); }
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.lineWidth = hot ? 4 : 3; ctx.strokeStyle = ring; ctx.stroke();
    if (!many || hot) {
      const bx = x + r * 0.75, by = y - r * 0.75;
      ctx.beginPath(); ctx.arc(bx, by, 8, 0, 7); ctx.fillStyle = ring; ctx.fill();
      ctx.font = "700 10px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "#0b0b0b";
      ctx.fillText(i + 1, bx, by + 0.5);
    }
    markers.push({ x, y, r: r + 4, i, html: castTip(c, i) });
  }
  if (A && S.layers.callouts)
    for (const c of A.callouts) if (/^site$/i.test(c.region)) label(c.super, c.uv[0] * W, c.uv[1] * H, 30, "rgba(255,255,255,.92)");
  const what = t({ key: "app.abilityKinds", crucial: "app.crucialAbilities", all: "app.abilities", worst: "app.lowImpactAbilities" }[S.list]);
  $("mapCaption").textContent = full
    ? t("app.mapFullCaption", { map: g.map[0].toUpperCase() + g.map.slice(1), rounds: rs.length, team: g.teams[S.team], shown: Math.min(10, shown.length), count: shown.length, what })
    : t("app.mapRoundCaption", { map: g.map[0].toUpperCase() + g.map.slice(1), round: S.round, count: shown.length, what, team: g.teams[S.team] });
}

function castTip(c, i) {
  const ag = agentOf(c.player), ai = abilityInfo(ag, c.ability);
  const verdict = tierOf(c).label;
  return `<div class="tip-h">${agentInfo(ag)?.icon ? `<img src="${esc(agentInfo(ag).icon)}" alt="">` : ""}
      <div><b>${i != null ? "#" + (i + 1) + " · " : ""}${esc(name(c.player))}</b> <span class="k">${esc(agentName(ag))}</span><br>
      ${ai?.icon ? `<img class="ab" src="${esc(ai.icon)}" alt="">` : ""}${esc(abilityName(ag, c.ability))}</div></div>
    ${t("app.round", { n: c.round })} · ${sideName(c.side)} · ${when(c)} · ${c.cost ? c.cost + " " + t("app.credits") : c.slot === "ULTIMATE" ? t("app.ultimate") : t("app.free")}<br>
    <span class="k">${t("app.impact")}</span> <b>${c.score}</b> — ${verdict}
    <ul>${M.why(c).map((w) => `<li>${esc(w.t)}</li>`).join("")}</ul>`;
}

$("mapCanvas").addEventListener("mousemove", (e) => {
  const rect = e.currentTarget.getBoundingClientRect(), sx = 900 / rect.width;
  const x = (e.clientX - rect.left) * sx, y = (e.clientY - rect.top) * sx;
  let best = null, bd = Infinity;
  for (const m of markers) { const d = Math.hypot(m.x - x, m.y - y); if (d < (m.r || 10) * 1.2 && d < bd) { bd = d; best = m; } }
  best ? showTip(best.html, e.clientX, e.clientY) : hideTip();
  e.currentTarget.style.cursor = best?.i != null ? "pointer" : "default";
  setHover(best?.i ?? null);
});
$("mapCanvas").addEventListener("mouseleave", () => { hideTip(); setHover(null); });
$("mapCanvas").addEventListener("click", () => {
  if (hoverIdx == null) return;
  $("castList").querySelector(`[data-i="${hoverIdx}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
});
function setHover(i) {
  if (i === hoverIdx) return;
  hoverIdx = i;
  $("castList").querySelectorAll(".cast").forEach((el) => el.classList.toggle("hot", +el.dataset.i === i));
  drawMap();
}

/* ---------------- cast list ---------------- */
function renderCasts() {
  const casts = shownCasts();
  hoverIdx = null;
  $("castTitle").textContent = t({ key: "index.castTitle", crucial: "index.listCrucial", all: "index.listAll", worst: "app.lowImpactAbilities" }[S.list]);
  $("castCaption").textContent = t("app.castCaption", { scope: S.round == null ? t("app.mapFull") : t("app.round", { n: S.round }), count: casts.length,
    results: t(casts.length === 1 ? "app.resultOne" : "app.resultMany"), crucial: S.index.crucialScore, support: S.index.supportScore ?? 10 });
  const max = Math.max(60, ...casts.map((c) => Math.abs(c.score)));
  $("castList").innerHTML = casts.length ? casts.map((c, i) => {
    const ag = agentOf(c.player), ai = abilityInfo(ag, c.ability), ring = tierOf(c).css;
    return `<div class="cast ${c.tier || ""}" data-i="${i}" data-n="${c.round}" tabindex="0">
      <div class="cast-id"><span class="num-badge" style="background:${ring}">${i + 1}</span>
        ${agentInfo(ag)?.icon ? `<img class="portrait" src="${esc(agentInfo(ag).icon)}" alt="${esc(agentName(ag))}" style="border-color:${ring}">` : ""}
        <div><div class="who">${esc(name(c.player))} <span class="muted">· ${esc(agentName(ag))}</span> <span class="tier-tag" style="border-color:${ring};color:${ring}">${tierOf(c).label}</span></div>
        <div class="meta">${ai?.icon ? `<img class="ab-icon" src="${esc(ai.icon)}" alt="">` : ""}<span class="ab">${esc(abilityName(ag, c.ability))}</span> · ${t("app.roundsShort", { n: c.round })} · ${sideName(c.side)} · ${c.t < 0 ? t("app.setupShort") : c.t + "s"} · ${c.cost ? c.cost + " " + t("app.credits") : c.slot === "ULTIMATE" ? t("app.ultimate") : t("app.free")} · ${c.won ? t("app.wonLower") : t("app.lostLower")}</div></div></div>
      <div class="score" style="color:${c.score < 0 ? "var(--neg)" : "var(--text-primary)"}">${c.score}</div>
      <div class="sbar"><span style="width:${(Math.abs(c.score) / max) * 100}%;background:${ring}"></span></div>
      <div class="why">${M.why(c).map((w) => `<span class="chip ${w.k}">${esc(w.t)}</span>`).join("")}</div>
    </div>`;
  }).join("") : `<p class="muted">${t("app.noCasts")}</p>`;
  $("castList").querySelectorAll(".cast").forEach((el) => {
    el.addEventListener("mouseenter", () => setHover(+el.dataset.i));
    el.addEventListener("focus", () => setHover(+el.dataset.i));
    el.addEventListener("mouseleave", () => setHover(null));
    el.addEventListener("click", () => { if (S.round == null) selectRound(+el.dataset.n); });
  });
}

/* ---------------- ability × round matrix ---------------- */
function renderMatrix() {
  const g = game(), rows = {};
  for (const r of g.rounds) for (const c of r.casts) {
    if (c.team !== S.team) continue;
    const k = c.player + "|" + c.ability;
    const row = (rows[k] ||= { player: c.player, ability: c.ability, cells: {}, total: 0 });
    const cell = (row.cells[r.n] ||= { v: 0, n: 0, crucial: 0, apoyo: 0 });
    cell.v += c.score; cell.n++; cell.crucial += c.crucial ? 1 : 0; cell.apoyo += c.tier === "apoyo" ? 1 : 0; row.total += c.score;
  }
  const list = Object.values(rows).sort((a, b) => name(a.player).localeCompare(name(b.player)) || b.total - a.total);
  const color = (v) => v >= 0
    ? `color-mix(in srgb, var(--series-1) ${Math.round(Math.min(1, v / 40) * 100)}%, var(--mid))`
    : `color-mix(in srgb, var(--neg) ${Math.round(Math.min(1, -v / 20) * 100)}%, var(--mid))`;
  let html = `<table class="matrix"><thead><tr><th></th>${g.rounds.map((r) => `<th class="col num ${S.round === r.n ? "sel" : ""}" data-n="${r.n}" style="color:${r.winner === S.team ? "var(--good)" : "var(--neg)"}">${r.n}</th>`).join("")}<th>Total</th></tr></thead><tbody>`;
  let prev = null;
  for (const row of list) {
    const first = row.player !== prev; prev = row.player;
    html += `<tr><th class="row">${first ? `<b>${esc(name(row.player))}</b> ` : ""}<span style="text-transform:capitalize">${esc(M.pretty(row.ability))}</span></th>` +
      g.rounds.map((r) => {
        const c = row.cells[r.n];
        if (!c) return `<td class="nil ${S.round === r.n ? "sel" : ""}"></td>`;
        return `<td class="${S.round === r.n ? "sel" : ""}" data-n="${r.n}" data-k="${row.player}|${row.ability}" style="background:${color(c.v)}">${c.crucial ? '<span class="st">★</span>' : c.apoyo ? '<span class="st">•</span>' : ""}</td>`;
      }).join("") + `<td class="tot">${row.total.toFixed(0)}</td></tr>`;
  }
  $("matrix").innerHTML = html + "</tbody></table>";
  $("matrix").querySelectorAll("[data-n]").forEach((el) => el.addEventListener("click", () => selectRound(+el.dataset.n)));
  $("matrix").querySelectorAll("td[data-k]").forEach((td) => {
    td.addEventListener("mousemove", (e) => {
      const row = rows[td.dataset.k], c = row.cells[td.dataset.n];
      showTip(`<b>${esc(M.pretty(row.ability))}</b> · ${esc(name(row.player))}<br>${t("app.round", { n: td.dataset.n })}: ${t("app.usesTooltip", {
        count: c.n, plural: c.n === 1 ? "" : "s", impact: c.v.toFixed(1),
        crucial: c.crucial ? t("app.crucialCount", { count: c.crucial }) : "", support: c.apoyo ? t("app.supportCount", { count: c.apoyo }) : "",
      })}`, e.clientX, e.clientY);
    });
    td.addEventListener("mouseleave", hideTip);
  });
}

/* ---------------- cost vs impact ---------------- */
function renderCost() {
  const rows = M.abilityTable(game(), S.round, S.team);
  const { k, dir } = S.sort;
  rows.sort((a, b) => ((a[k] ?? -1e9) > (b[k] ?? -1e9) ? 1 : -1) * dir);
  const maxImp = Math.max(1, ...rows.map((r) => Math.abs(r.impact)));
  const cols = [["ability", t("app.ability")], ["uses", t("app.usesLabel"), "r"], ["credits", t("app.creditsLabel"), "r"], ["impact", t("app.impactLabel"), "r"], ["per100", t("app.impact100"), "r"], ["crucial", t("app.crucialLabel"), "r"]];
  const scope = S.round == null ? t("app.costCaptionFull", { map: game().map }) : t("app.costCaptionRound", { round: S.round });
  $("costCaption").textContent = `${scope}${t("app.costDescription", { team: game().teams[S.team] })}`;
  $("costTable").innerHTML = `<thead><tr>${cols.map(([key, l, cl]) => `<th class="${cl || ""}" data-k="${key}" aria-sort="${k === key ? (dir > 0 ? "ascending" : "descending") : "none"}">${l}${k === key ? (dir > 0 ? " ▲" : " ▼") : ""}</th>`).join("")}<th style="width:22%">${t("app.impactTable")}</th></tr></thead><tbody>` +
    rows.map((r) => `<tr><td><span class="ab-name">${esc(M.pretty(r.ability))}</span>${r.slot === "ULTIMATE" ? `<span class="slot">${t("app.ultimate")}</span>` : r.credits === 0 ? `<span class="slot">${t("app.free")}</span>` : ""}<div class="muted" style="font-size:12px">${esc(name(r.player))} · ${esc(game().agents?.[r.player] || "")}</div></td>
      <td class="r">${r.uses}</td><td class="r">${fmt(r.credits)}</td><td class="r">${r.impact}</td><td class="r">${r.per100 ?? "—"}</td><td class="r">${r.crucial || "—"}</td>
      <td><div class="inline-bar ${r.impact < 0 ? "neg" : ""}" style="width:${(Math.abs(r.impact) / maxImp) * 100}%"></div></td></tr>`).join("") + "</tbody>";
  $("costTable").querySelectorAll("th[data-k]").forEach((th) => th.addEventListener("click", () => {
    S.sort = { k: th.dataset.k, dir: S.sort.k === th.dataset.k ? -S.sort.dir : -1 }; renderCost();
  }));
}

function renderSpend() {
  const rs = M.roundStats(game(), S.team), max = Math.max(1, ...rs.map((r) => r.credits));
  $("spendBars").innerHTML = rs.map((r) => `<div class="b ${S.round === r.n ? "sel" : ""}" data-n="${r.n}"><span style="height:${(r.credits / max) * 100}%"></span></div>`).join("");
  $("spendX").innerHTML = rs.map((r) => `<div class="${r.won ? "w" : "l"}">${r.n}<br>${r.won ? "G" : "P"}</div>`).join("");
  $("spendBars").querySelectorAll(".b").forEach((b) => {
    const r = rs.find((x) => x.n === +b.dataset.n);
    b.addEventListener("click", () => selectRound(r.n));
    b.addEventListener("mousemove", (e) => showTip(`<b>${t("app.round", { n: r.n })}</b> · ${r.won ? t("app.won") : t("app.lost")}<br>${fmt(r.credits)} ${t("app.credits")} ${t("app.utility")}<br>${t("app.impact")} ${r.impact} · ${r.crucial} ${t("app.crucialLabel").toLowerCase()}`, e.clientX, e.clientY));
    b.addEventListener("mouseleave", hideTip);
  });
  $("topPerRound").innerHTML = `<table class="data"><tbody>` + rs.filter((r) => r.top).map((r) => `
    <tr data-n="${r.n}" style="cursor:pointer"><td class="num">${t("app.roundsShort", { n: r.n })}</td><td>${sideName(r.side)}</td><td class="${r.won ? "res-w" : "res-l"}">${r.won ? t("app.wonLower") : t("app.lostLower")}</td>
    <td><span class="ab-name">${esc(M.pretty(r.top.ability))}</span> <span class="muted">· ${esc(name(r.top.player))}</span></td>
    <td class="r">${r.top.cost ? r.top.cost + " " + t("app.credits") : "—"}</td><td class="r"><b>${r.top.score}</b>${r.top.crucial ? " ★" : ""}</td></tr>`).join("") + "</tbody></table>";
  $("topPerRound").querySelectorAll("tr[data-n]").forEach((tr) => tr.addEventListener("click", () => selectRound(+tr.dataset.n)));
}

/* ---------------- decision engine ---------------- */
function renderRecos() {
  const recs = M.recommendations(game(), S.round, S.team, name);
  const label = { alta: t("app.priorityHigh"), media: t("app.priorityMedium"), baja: t("app.priorityLow"), ok: t("app.priorityStrength") };
  $("recos").innerHTML = recs.length ? recs.map((r) => `
    <div class="reco ${r.p}"><div class="rt"><span class="prio ${r.p}">${label[r.p]}</span>${esc(r.title)}</div>
    <div class="rd">${esc(r.detail)}</div>
    ${r.rounds.length ? `<div class="rlinks" style="margin-top:6px">${r.rounds.map((n) => `<button class="rlink" data-n="${n}">R${n}</button>`).join("")}</div>` : ""}</div>`).join("")
    : `<p class="muted">${t("app.noAlerts")} ${S.round == null ? "" : t("app.returnFullMap")}</p>`;
  $("recos").querySelectorAll(".rlink").forEach((b) => b.addEventListener("click", () => { S.round = +b.dataset.n; renderScoped(); }));
}

/* ---------------- Gemini coach ---------------- */
const coachKey = () => `${S.series.seriesId}|${S.gi}|${S.team}|${S.round ?? "all"}|${I18n.language}`;
function renderCoachCached() {
  $("coachScope").textContent = t("app.coachScope", { team: game().teams[S.team], map: game().map, scope: S.round == null ? t("app.mapFull").toLowerCase() : t("app.round", { n: S.round }).toLowerCase() });
  const hit = S.coachCache[coachKey()];
  if (hit) renderCoach(hit);
  else $("coachOut").innerHTML = `<p class="muted">${t("app.coachEvidence")}</p>`;
}

async function runCoach() {
  const btn = $("coachBtn"), key = coachKey();
  btn.disabled = true; btn.innerHTML = `<span class="spinner"></span>${t("app.analyzing")}`;
  try {
    const summary = M.coachSummary(S.series, game(), S.round, S.team, name);
    summary.language = I18n.language;
    const res = await fetch("/api/coach", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(summary) });
    const data = await res.json();
    if (!res.ok) throw new Error(I18n.coachError(data.error || res.statusText));
    S.coachCache[key] = data;
    if (key === coachKey()) renderCoach(data);
  } catch (e) {
    $("coachOut").innerHTML = `<p class="err">${t("app.analysisFailed", { error: esc(e.message) })}</p>`;
  } finally {
    btn.disabled = false; btn.textContent = t("index.coachButton");
  }
}

function renderCoach(d) {
  const hm = d.mapaCalor || {};
  const cell = (v) => {
    v = Math.max(0, Math.min(100, +v || 0));
    const t = Math.abs(v - 50) / 50, col = v >= 50 ? "var(--series-1)" : "var(--neg)";
    return `<td style="background:color-mix(in srgb, ${col} ${Math.round(t * 100)}%, var(--mid));width:auto;min-width:64px;padding:0 6px;cursor:default;color:${t > .55 ? "#fff" : "var(--text-primary)"}" class="num">${v}</td>`;
  };
  const prioLabel = { alta: t("app.priorityHigh"), media: t("app.priorityMedium"), baja: t("app.priorityLow") };
  $("coachOut").innerHTML = `
    ${d.resumen ? `<div class="coach-summary">${esc(d.resumen)}</div>` : ""}
    ${hm.filas?.length ? `<h3>${t("app.heatmapFocus")}</h3><div class="matrix-wrap"><table class="matrix"><thead><tr><th></th>${(hm.columnas || []).map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>
      ${hm.filas.map((f, i) => `<tr><th class="row"><b>${esc(f)}</b></th>${(hm.valores?.[i] || []).map(cell).join("")}</tr>`).join("")}</tbody></table></div>
      <div class="scale"><span>${t("app.improvePriority")}</span><span class="ramp" style="background:linear-gradient(90deg,var(--neg),var(--mid),var(--series-1))"></span><span>${t("app.strength100")}</span></div>
      ${hm.nota ? `<p class="muted" style="font-size:12px">${esc(hm.nota)}</p>` : ""}` : ""}
    ${d.habilidadesCruciales?.length ? `<h3>${t("app.whyCrucial")}</h3><div class="crucial-cards">${d.habilidadesCruciales.map((c) => `
      <div class="ccard"><b>${esc(c.habilidad)}</b> · ${esc(c.jugador)} <span class="muted">${t("app.roundsShort", { n: esc(c.ronda) })}</span><div class="sec" style="font-size:13px;margin-top:4px">${esc(c.porque)}</div></div>`).join("")}</div>` : ""}
    ${d.mejorasDecision?.length ? `<h3>${t("app.decisionImprovements")}</h3>${d.mejorasDecision.map((m) => `
      <div class="reco ${esc(m.prioridad)}"><div class="rt"><span class="prio ${esc(m.prioridad)}">${prioLabel[m.prioridad] || esc(m.prioridad)}</span>${m.ronda ? `<button class="rlink" data-n="${+m.ronda}">${t("app.roundsShort", { n: +m.ronda })}</button>` : ""}${esc(m.situacion)}</div>
      <div class="rd"><b>${t("app.now")}</b> ${esc(m.decisionActual)}<br><b>${t("app.better")}</b> ${esc(m.mejora)}<br><span class="muted">${t("app.expectedImpact")} ${esc(m.impactoEsperado)}</span></div></div>`).join("")}` : ""}
    ${d.planEntrenamiento?.length ? `<h3>${t("app.trainingPlan")}</h3><ol class="plan">${d.planEntrenamiento.map((p) => `<li>${esc(p)}</li>`).join("")}</ol>` : ""}`;
  $("coachOut").querySelectorAll(".rlink").forEach((b) => b.addEventListener("click", () => {
    const n = +b.dataset.n; if (game().rounds.some((r) => r.n === n)) { S.round = n; renderScoped(); }
  }));
}

boot();
