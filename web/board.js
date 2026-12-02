/* Tactics board: place agents, abilities, routes and notes on the minimap, split the play into
   phases and animate between them. Plans are saved in this browser's localStorage only. */
const G = window.MapGeo, W = 900, FOV = (103 * Math.PI) / 180;
const $ = (id) => document.getElementById(id);
const t = (...args) => I18n.t(...args);
const TEAM = { A: "#3987e5", B: "#d95926" };
const B = { assets: null, index: null, grid: null, tool: "move", team: "A", agent: null, ability: null,
            plan: null, fi: 0, sel: null, drag: null, history: [], anim: null };

const uid = () => Math.random().toString(36).slice(2, 9);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const frame = () => B.plan.frames[B.fi];
const imgs = {};
function img(url) {
  if (!url) return null;
  let im = imgs[url];
  if (!im) {
    // CORS (own cache entry via ?cors) so PNG export works; if the CDN refuses, load plainly so the map still shows.
    im = imgs[url] = new Image(); im.crossOrigin = "anonymous"; im.onload = () => { B.base = null; draw(); };
    im.onerror = () => { if (im.crossOrigin) { im.removeAttribute("crossorigin"); im.src = url; } };
    im.src = url + (url.includes("?") ? "&" : "?") + "cors";
  }
  return im.complete && im.naturalWidth ? im : null;
}
const store = {
  all() { try { return JSON.parse(localStorage.getItem("nasx-board-plans") || "{}"); } catch { return {}; } },
  put(all) { try { localStorage.setItem("nasx-board-plans", JSON.stringify(all)); return true; } catch { return false; } },
};
const blank = (map) => ({ map, name: "", frames: [{ items: [] }] });

async function boot() {
  try { B.theme = localStorage.getItem("nasx-theme"); if (B.theme) document.documentElement.dataset.theme = B.theme; } catch {}
  [B.assets, B.index] = await Promise.all([
    fetch("/data/assets.json").then((r) => r.json()).catch(() => null),
    fetch("/data/index.json").then((r) => r.json()).catch(() => null),
  ]);
  if (!B.assets) { document.querySelector(".b-main").innerHTML = `<p>${t("board.missingData")}</p>`; return; }
  const maps = Object.keys(B.assets.maps).filter((m) => B.assets.maps[m].img && B.assets.maps[m].callouts?.length).sort();
  $("bMap").innerHTML = maps.map((m) => `<option value="${m}">${m[0].toUpperCase() + m.slice(1)}</option>`).join("");
  const agents = Object.entries(B.assets.agents).sort((a, b) => a[1].name.localeCompare(b[1].name));
  $("bAgents").innerHTML = agents.map(([k, a]) => `<button data-a="${k}" title="${a.name}" aria-label="${a.name}"><img src="${a.icon}" alt=""></button>`).join("");
  $("bAgents").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) pickAgent(b.dataset.a); });
  pickAgent(agents[0][0]);

  window.name = "nasx-board";
  B.maps = maps;
  loadPlan(takeImport() || blank(maps.includes("haven") ? "haven" : maps[0]));
  // The analysis tab reuses this window: a new hand-off only changes the hash.
  addEventListener("hashchange", () => { const p = takeImport(); if (p) loadPlan(p); });
  refreshPlans();
  bind();
}

function takeImport() {
  if (location.hash !== "#import") return null;
  let plan = null;
  try { plan = clean(JSON.parse(localStorage.getItem("nasx-board-import"))); localStorage.removeItem("nasx-board-import"); } catch {}
  history.replaceState(null, "", location.pathname); // clear the hash so the next hand-off fires hashchange again
  return plan;
}

/* Plans come from files other people send: rebuild them field by field (trust boundary). */
function clean(p) {
  if (!p || typeof p !== "object" || !Array.isArray(p.frames)) throw new Error(t("board.notStrategy"));
  const num = (v) => (Number.isFinite(+v) ? +v : 0), uv = (q) => (Array.isArray(q) ? [num(q[0]), num(q[1])] : [0.5, 0.5]);
  const str = (v, n = 60) => (v == null ? undefined : String(v).slice(0, n));
  const TYPES = ["agent", "ability", "arrow", "pen", "text"];
  const item = (it) => {
    if (!it || !TYPES.includes(it.type)) return null;
    const o = { id: str(it.id, 20) || uid(), type: it.type };
    if (it.team === "A" || it.team === "B") o.team = it.team;
    if (it.uv) o.uv = uv(it.uv);
    if (it.uv2) o.uv2 = uv(it.uv2);
    if (Array.isArray(it.pts)) o.pts = it.pts.slice(0, 2000).map(uv);
    if (it.ang != null) o.ang = num(it.ang);
    if (it.r != null) o.r = Math.max(50, Math.min(5000, num(it.r)));
    if (it.cone === false) o.cone = false;
    for (const k of ["agent", "ability", "label", "text"]) if (it[k] != null) o[k] = str(it[k]);
    if ((o.type === "agent" || o.type === "ability" || o.type === "text") && !o.uv) return null;
    if ((o.type === "arrow" || o.type === "pen") && !(o.pts?.length > 1)) return null;
    return o;
  };
  const frames = p.frames.slice(0, 60).map((f) => ({ name: str(f?.name, 80), items: (Array.isArray(f?.items) ? f.items : []).slice(0, 400).map(item).filter(Boolean) }));
  if (!frames.length) frames.push({ items: [] });
  const src = p.source && typeof p.source === "object" ? { seriesId: str(p.source.seriesId, 20), gi: num(p.source.gi), round: num(p.source.round), team: str(p.source.team, 20), teamName: str(p.source.teamName) } : null;
  return { map: B.maps.includes(p.map) ? p.map : B.maps[0], name: str(p.name, 120) || "", frames, source: src?.seriesId ? src : null,
           coach: p.coach && typeof p.coach === "object" ? JSON.parse(JSON.stringify(p.coach)) : null };
}

const withIds = (p) => { for (const f of p.frames) for (const it of f.items) it.id ||= uid(); return p; };

function loadPlan(p) {
  B.plan = p; B.fi = 0; B.sel = null; B.history = []; B.anim = null;
  $("bMap").value = p.map; $("bName").value = p.name || "";
  setMap(p.map); renderCoach();
}
function setMap(m) {
  B.plan.map = m;
  B.grid = G.grid(B.index?.maps?.[m], B.assets.maps[m]);
  B.base = null; renderFrames(); draw();
}

function pickAgent(k) {
  B.agent = k; B.ability = null;
  $("bAgents").querySelectorAll("button").forEach((b) => b.classList.toggle("active", b.dataset.a === k));
  const a = B.assets.agents[k];
  $("bAgentName").textContent = a.name;
  const order = { Grenade: 0, Ability1: 1, Ability2: 2, Ultimate: 3 };
  const abs = Object.entries(a.abilities || {}).filter(([, ab]) => ab.slot !== "Passive").sort((x, y) => (order[x[1].slot] ?? 5) - (order[y[1].slot] ?? 5));
  $("bAbilities").innerHTML = abs.map(([s, ab]) => {
    const k = Abilities.KIND[Abilities.shape(s)[0]];
    return `<button data-s="${s}" title="${ab.name} · ${t(k.label)}"><img src="${ab.icon || a.icon}" alt=""><span><b>${Abilities.KEYS[ab.slot] || ""}</b> ${ab.name}<small style="color:${k.stroke}">${t(k.label)}</small></span></button>`;
  }).join("") || `<span class="muted">${t("board.noAbilities")}</span>`;
  $("bAbilities").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
    B.ability = b.dataset.s; setTool("ability");
    $("bAbilities").querySelectorAll("button").forEach((x) => x.classList.toggle("active", x === b));
  }));
}
function renderAbilityLegend() {
  $("bLegend").innerHTML = Object.values(Abilities.KIND).filter((k) => k.label !== "board.kindOther").map((k) =>
    `<span><i style="border-color:${k.stroke};background:${k.fill || "transparent"};${k.dash ? "border-style:dashed" : ""}"></i>${t(k.label)}</span>`).join("");
}
function renderLocalized() {
  if (!B.plan) return;
  for (const button of $("bAbilities").querySelectorAll("button")) {
    const ab = B.assets.agents[B.agent]?.abilities?.[button.dataset.s];
    const kind = Abilities.KIND[Abilities.shape(button.dataset.s)[0]];
    if (ab && kind) {
      button.title = `${ab.name} · ${t(kind.label)}`;
      button.querySelector("small").textContent = t(kind.label);
    }
  }
  renderAbilityLegend();
  const planName = $("bPlans").value;
  refreshPlans(); $("bPlans").value = planName;
  renderFrames(); renderCoach();
  const editor = $("bEditor"), it = selected();
  if (!editor.hidden && it) editor.placeholder = t(it.type === "text" ? "board.notePlaceholder" : "board.playerPlaceholder");
  $("bPlay").textContent = B.anim ? t("board.stop") : t("board.animate");
  draw();
}

function setTool(t) {
  B.tool = t;
  $("bTool").querySelectorAll("button").forEach((b) => b.classList.toggle("active", b.dataset.v === t));
  if (t === "ability" && !B.ability) { const first = $("bAbilities").querySelector("button"); if (first) first.click(); }
}

/* ---------------- history ---------------- */
const snapshot = () => B.history.push(JSON.stringify(B.plan.frames));
function undo() { const s = B.history.pop(); if (!s) return; B.plan.frames = JSON.parse(s); B.fi = Math.min(B.fi, B.plan.frames.length - 1); B.sel = null; renderFrames(); draw(); }

/* ---------------- drawing ---------------- */
function base() {
  if (B.base) return B.base;
  const A = B.assets.maps[B.plan.map], m = img(A.img), dpr = devicePixelRatio || 1;
  const c = document.createElement("canvas"); c.width = c.height = W * dpr;
  const ctx = c.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = "#121211"; ctx.fillRect(0, 0, W, W);
  if (!m) return c; // not cached until the minimap has loaded
  ctx.globalAlpha = 0.85; ctx.drawImage(m, 0, 0, W, W); ctx.globalAlpha = 1;
  for (const k of A.callouts || []) {
    const site = /^site$/i.test(k.region), text = site ? k.super : k.super === "Attacker Side" ? "Spawn ATK" : k.super === "Defender Side" ? "Spawn DEF" : `${k.super} ${k.region}`;
    ctx.font = `${site ? 800 : 600} ${site ? 28 : 10}px system-ui, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.lineWidth = site ? 5 : 3; ctx.strokeStyle = "rgba(10,10,10,.8)"; ctx.strokeText(text, k.uv[0] * W, k.uv[1] * W);
    ctx.fillStyle = site ? "rgba(255,255,255,.6)" : "rgba(240,239,236,.6)"; ctx.fillText(text, k.uv[0] * W, k.uv[1] * W);
  }
  return (B.base = c);
}

const X = (uv) => [uv[0] * W, uv[1] * W];
const cm = (v) => v * G.cmToUv(B.assets.maps[B.plan.map]) * W; // centimetres -> canvas px

function arrowHead(ctx, a, b, col) {
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  ctx.beginPath(); ctx.moveTo(b[0], b[1]);
  ctx.lineTo(b[0] - 14 * Math.cos(ang - 0.45), b[1] - 14 * Math.sin(ang - 0.45));
  ctx.lineTo(b[0] - 14 * Math.cos(ang + 0.45), b[1] - 14 * Math.sin(ang + 0.45));
  ctx.closePath(); ctx.fillStyle = col; ctx.fill();
}

function drawItems(ctx, items, alphaOf = () => 1) {
  const showCones = $("bCones").checked;
  if (showCones) for (const it of items) if (it.type === "agent" && it.cone !== false) {
    const poly = G.vision(B.grid, it.uv, it.ang || 0, FOV, G.cmToUv(B.assets.maps[B.plan.map]) * 3000, 48);
    ctx.globalAlpha = alphaOf(it);
    ctx.beginPath(); poly.forEach((q, i) => (i ? ctx.lineTo(...X(q)) : ctx.moveTo(...X(q)))); ctx.closePath();
    ctx.fillStyle = TEAM[it.team] + (it.id === B.sel ? "48" : "28"); ctx.fill();
    ctx.globalAlpha = 1;
  }
  const order = ["pen", "arrow", "ability", "agent", "text"];
  for (const it of [...items].sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type))) {
    const col = TEAM[it.team] || "#f0efec", sel = it.id === B.sel;
    ctx.globalAlpha = alphaOf(it);
    if (it.type === "pen" || it.type === "arrow") {
      const pts = it.pts.map(X); if (pts.length < 2) continue;
      ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p)));
      ctx.strokeStyle = col; ctx.lineWidth = sel ? 5 : 3.5; ctx.lineCap = ctx.lineJoin = "round";
      if (it.type === "arrow") ctx.setLineDash([12, 8]);
      ctx.stroke(); ctx.setLineDash([]);
      if (it.type === "arrow") arrowHead(ctx, pts[pts.length - 2], pts[pts.length - 1], col);
    } else if (it.type === "ability") {
      const [x, y] = X(it.uv), ab = B.assets.agents[it.agent]?.abilities?.[it.ability];
      drawFootprint(ctx, it, x, y);
      ctx.beginPath(); ctx.arc(x, y, 13, 0, 7); ctx.fillStyle = "#1a1a19"; ctx.fill(); ctx.lineWidth = sel ? 3.5 : 2.5; ctx.strokeStyle = sel ? "#fff" : col; ctx.stroke();
      const icon = img(ab?.icon || B.assets.agents[it.agent]?.icon); if (icon) ctx.drawImage(icon, x - 9, y - 9, 18, 18);
      if ($("bLabels").checked && ab) {
        ctx.font = "600 10px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "top";
        ctx.lineWidth = 3; ctx.strokeStyle = "rgba(10,10,10,.9)"; ctx.strokeText(ab.name, x, y + 16);
        ctx.fillStyle = "#f0efec"; ctx.fillText(ab.name, x, y + 16);
      }
    } else if (it.type === "agent") {
      const [x, y] = X(it.uv), r = 16, a = it.ang || 0;
      ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * (r + 8), y + Math.sin(a) * (r + 8));
      ctx.lineTo(x + Math.cos(a + 0.5) * r, y + Math.sin(a + 0.5) * r); ctx.lineTo(x + Math.cos(a - 0.5) * r, y + Math.sin(a - 0.5) * r);
      ctx.closePath(); ctx.fillStyle = col; ctx.fill();
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = "#1a1a19"; ctx.fill();
      const p = img(B.assets.agents[it.agent]?.icon);
      const agName = B.assets.agents[it.agent]?.name || it.agent || "?";
      if (p) { ctx.save(); ctx.beginPath(); ctx.arc(x, y, r - 1, 0, 7); ctx.clip(); ctx.drawImage(p, x - r, y - r, r * 2, r * 2); ctx.restore(); }
      else { ctx.font = "700 12px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "#f0efec"; ctx.fillText(agName.slice(0, 2).toUpperCase(), x, y + 0.5); }
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.lineWidth = 3; ctx.strokeStyle = col; ctx.stroke();
      if ($("bLabels").checked) {
        const t = it.label ? `${it.label} · ${agName}` : agName;
        ctx.font = "600 11px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "top";
        ctx.lineWidth = 3; ctx.strokeStyle = "rgba(10,10,10,.9)"; ctx.strokeText(t, x, y + r + 4);
        ctx.fillStyle = "#f0efec"; ctx.fillText(t, x, y + r + 4);
      }
      if (sel) { ctx.beginPath(); ctx.arc(x, y, r + 5, 0, 7); ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5; ctx.setLineDash([4, 3]); ctx.stroke(); ctx.setLineDash([]); }
    } else if (it.type === "text") {
      const [x, y] = X(it.uv);
      ctx.font = "700 16px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.lineWidth = 4; ctx.strokeStyle = "rgba(10,10,10,.9)"; ctx.strokeText(it.text, x, y);
      ctx.fillStyle = sel ? "#fab219" : "#f0efec"; ctx.fillText(it.text, x, y);
    }
    ctx.globalAlpha = 1;
  }
}

// The ability's in-game footprint at map scale: smoke circle, wall line, flash strip, cone, range ring…
function drawFootprint(ctx, it, x, y) {
  const [kind, shp, a, b] = Abilities.shape(it.ability), st = Abilities.KIND[kind], ang = it.ang || 0;
  if (it.uv2) { const [x2, y2] = X(it.uv2); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x2, y2); ctx.strokeStyle = st.stroke; ctx.lineWidth = 8; ctx.lineCap = "round"; ctx.stroke(); return; } // old saves
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  ctx.setLineDash(st.dash ? [6, 5] : []); ctx.lineWidth = 2; ctx.strokeStyle = st.stroke; ctx.fillStyle = st.fill || "transparent";
  if (shp === "c" || (shp === "p" && a)) {
    ctx.beginPath(); ctx.arc(0, 0, cm(it.r || a), 0, 7); if (st.fill && shp === "c") ctx.fill(); ctx.stroke();
  } else if (shp === "w" || shp === "w2") {
    ctx.lineCap = "round"; ctx.lineWidth = 7;
    for (const off of shp === "w2" ? [-cm(220), cm(220)] : [0]) { ctx.beginPath(); ctx.moveTo(0, off); ctx.lineTo(cm(a), off); ctx.stroke(); }
  } else if (shp === "r") {
    ctx.beginPath(); ctx.rect(0, -cm(b) / 2, cm(a), cm(b)); if (st.fill) ctx.fill(); ctx.stroke();
  } else if (shp === "k") {
    const h = (b * Math.PI) / 360; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, cm(a), -h, h); ctx.closePath(); if (st.fill) ctx.fill(); ctx.stroke();
  }
  ctx.restore(); ctx.setLineDash([]);
}

function draw(items = frame()?.items, alphaOf) {
  if (!B.plan) return;
  const cv = $("bCanvas"), dpr = devicePixelRatio || 1;
  if (cv.width !== W * dpr) cv.width = cv.height = W * dpr;
  const ctx = cv.getContext("2d"); ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(base(), 0, 0); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawItems(ctx, items, alphaOf);
  if (B.drag?.preview) drawItems(ctx, [B.drag.preview]);
  placeSelbar();
}

/* ---------------- selection bar + inline text editor ---------------- */
const selected = () => frame()?.items.find((x) => x.id === B.sel);
function placeSelbar() {
  const bar = $("bSelbar"), it = B.anim || B.drag ? null : selected();
  if (!it) { bar.hidden = true; return; }
  const p = it.uv || it.pts[0], r = $("bCanvas").getBoundingClientRect();
  const aimed = it.type === "agent" || (it.type === "ability" && Abilities.shape(it.ability)[1] !== "c");
  bar.querySelector('[data-a="edit"]').hidden = !(it.type === "text" || it.type === "agent");
  bar.querySelector('[data-a="edit"]').textContent = it.type === "text" ? t("board.editText") : t("board.editName");
  bar.querySelectorAll('[data-a="rotl"], [data-a="rotr"]').forEach((b) => (b.hidden = !aimed));
  bar.querySelector('[data-a="cone"]').hidden = it.type !== "agent";
  bar.hidden = false;
  const y = p[1] * r.height;
  bar.style.left = `${Math.min(Math.max(p[0] * r.width, 140), r.width - 140)}px`;
  bar.style.top = `${y > 70 ? y - 58 : y + 30}px`;
}
function selAction(a) {
  const it = selected(); if (!it) return;
  if (a === "move") { setTool("move"); hint(t("board.dragMove")); return; }
  if (a === "edit") return openEditor(it, false);
  snapshot();
  if (a === "rotl" || a === "rotr") it.ang = (it.ang || 0) + (a === "rotl" ? -1 : 1) * Math.PI / 12;
  else if (a === "cone") it.cone = it.cone === false;
  else if (a === "dup") {
    const c = JSON.parse(JSON.stringify(it)); c.id = uid();
    const off = (q) => [q[0] + 0.02, q[1] + 0.02];
    if (c.uv) c.uv = off(c.uv); if (c.uv2) c.uv2 = off(c.uv2); if (c.pts) c.pts = c.pts.map(off);
    frame().items.push(c); B.sel = c.id;
  } else if (a === "del") { frame().items = frame().items.filter((x) => x !== it); B.sel = null; }
  draw();
}
function hint(msg) { const h = $("bHint"); h.textContent = msg; h.hidden = false; clearTimeout(hint.t); hint.t = setTimeout(() => (h.hidden = true), 2600); }
function openEditor(it, isNew) {
  const ed = $("bEditor"), r = $("bCanvas").getBoundingClientRect();
  ed.value = it.type === "text" ? it.text : it.label || "";
  ed.placeholder = t(it.type === "text" ? "board.notePlaceholder" : "board.playerPlaceholder");
  ed.style.left = `${Math.min(Math.max(it.uv[0] * r.width, 130), r.width - 130)}px`; ed.style.top = `${it.uv[1] * r.height}px`;
  ed.hidden = false; $("bSelbar").hidden = true; ed.focus(); ed.select();
  if (!isNew) snapshot();
  let closed = false;
  const done = (ok) => {
    if (closed) return; closed = true; ed.hidden = true;
    const v = ed.value.trim().slice(0, 60);
    if (it.type === "text") {
      if (ok && v) it.text = v;
      else if (isNew || !v) frame().items = frame().items.filter((x) => x !== it); // empty or cancelled new note
    } else if (ok) it.label = v || undefined;
    draw();
  };
  ed.onkeydown = (e) => { if (e.key === "Enter") done(true); else if (e.key === "Escape") done(false); };
  ed.onblur = () => done(true);
}

/* ---------------- interaction ---------------- */
function uvOf(e) { const r = $("bCanvas").getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; }
function distSeg(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l));
  return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t);
}
function hit(uv) {
  const px = 1 / W, items = frame().items;
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    if ((it.type === "agent" || it.type === "ability") && Math.hypot(uv[0] - it.uv[0], uv[1] - it.uv[1]) < 18 * px) return it;
    if (it.type === "text" && Math.abs(uv[0] - it.uv[0]) < it.text.length * 5 * px && Math.abs(uv[1] - it.uv[1]) < 12 * px) return it;
    if ((it.type === "arrow" || it.type === "pen") && it.pts.some((p, j) => j && distSeg(uv, it.pts[j - 1], p) < 7 * px)) return it;
    if (it.type === "ability" && it.uv2 && distSeg(uv, it.uv, it.uv2) < 7 * px) return it;
  }
  return null;
}

function down(e) {
  if (B.anim) return;
  const uv = uvOf(e); $("bCanvas").setPointerCapture(e.pointerId);
  const t = B.tool, items = frame().items;
  if (t === "erase") { const h = hit(uv); if (h) { snapshot(); frame().items = items.filter((x) => x !== h); draw(); } return; }
  if (t === "move") {
    const h = hit(uv); B.sel = h?.id || null;
    if (h) { snapshot(); B.drag = { kind: e.shiftKey && h.uv ? "rotate" : "move", it: h, from: uv, orig: JSON.parse(JSON.stringify(h)) }; }
    draw(); return;
  }
  if (t === "agent" || t === "ability" || t === "text") {
    const h = hit(uv);
    if (h) { B.sel = h.id; snapshot(); B.drag = { kind: "move", it: h, from: uv, orig: JSON.parse(JSON.stringify(h)) }; draw(); return; }
  }
  if (t === "agent") { snapshot(); const it = { id: uid(), type: "agent", agent: B.agent, team: B.team, uv, ang: B.team === "A" ? -Math.PI / 2 : Math.PI / 2, cone: true }; items.push(it); B.sel = it.id; B.drag = { kind: "rotate", it }; draw(); return; }
  if (t === "text") {
    snapshot(); const it = { id: uid(), type: "text", uv, text: "" }; items.push(it); B.sel = it.id;
    draw(); e.preventDefault(); setTimeout(() => openEditor(it, true)); return;
  }
  // ability / arrow / pen start a drag that becomes the item on release
  const preview = t === "ability" ? { id: uid(), type: "ability", agent: B.agent, ability: B.ability, team: B.team, uv }
                                  : { id: uid(), type: t, team: B.team, pts: [uv, uv] };
  B.drag = { kind: "create", from: uv, preview };
}
function move(e) {
  const d = B.drag; if (!d) return;
  const uv = uvOf(e);
  if (d.kind === "move") {
    const dx = uv[0] - d.from[0], dy = uv[1] - d.from[1], o = d.orig, it = d.it;
    if (o.uv) it.uv = [o.uv[0] + dx, o.uv[1] + dy];
    if (o.uv2) it.uv2 = [o.uv2[0] + dx, o.uv2[1] + dy];
    if (o.pts) it.pts = o.pts.map((p) => [p[0] + dx, p[1] + dy]);
  } else if (d.kind === "rotate") {
    if (Math.hypot(uv[0] - d.it.uv[0], uv[1] - d.it.uv[1]) > 6 / W) d.it.ang = Math.atan2(uv[1] - d.it.uv[1], uv[0] - d.it.uv[0]);
  } else if (d.kind === "create") {
    const p = d.preview;
    if (p.type === "pen") { const last = p.pts[p.pts.length - 1]; if (Math.hypot(uv[0] - last[0], uv[1] - last[1]) > 3 / W) p.pts.push(uv); }
    else if (p.type === "arrow") p.pts[1] = uv;
    else if (Math.hypot(uv[0] - d.from[0], uv[1] - d.from[1]) > 6 / W) p.ang = Math.atan2(uv[1] - d.from[1], uv[0] - d.from[0]);
  }
  draw();
}
function up() {
  const d = B.drag; B.drag = null; if (!d) return;
  if (d.kind === "create") {
    const p = d.preview;
    if (p.type === "ability" && !p.ability) return draw();
    if (p.type === "arrow" && Math.hypot(p.pts[1][0] - p.pts[0][0], p.pts[1][1] - p.pts[0][1]) < 10 / W) return draw();
    if (p.type === "pen" && p.pts.length < 3) return draw();
    snapshot(); frame().items.push(p); B.sel = p.id;
  }
  draw();
}
function wheel(e) {
  const it = frame().items.find((x) => x.id === B.sel); if (!it || (it.type !== "agent" && it.type !== "ability")) return;
  e.preventDefault();
  const [, shp, a] = it.type === "ability" ? Abilities.shape(it.ability) : [];
  if (shp === "c") it.r = Math.max(100, Math.min(5000, (it.r || a) * (e.deltaY > 0 ? 0.92 : 1.08)));
  else it.ang = (it.ang || 0) + Math.sign(e.deltaY) * 0.12;
  draw();
}

/* ---------------- phases ---------------- */
function renderFrames() {
  $("bFrames").innerHTML = B.plan.frames.map((f, i) => `<button role="tab" aria-selected="${i === B.fi}" class="${i === B.fi ? "active" : ""}" data-i="${i}" title="${esc(f.name || "")}">${t("board.phase", { n: i + 1 })}</button>`).join("");
  const f = frame(); $("bFrameName").textContent = f?.name ? t("board.phaseNamed", { n: B.fi + 1, name: f.name }) : "";
  $("bFrames").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => { B.fi = +b.dataset.i; B.sel = null; renderFrames(); draw(); }));
  $("bDelFrame").disabled = B.plan.frames.length < 2;
}
function addFrame() {
  snapshot();
  B.plan.frames.splice(B.fi + 1, 0, { items: JSON.parse(JSON.stringify(frame().items)) });
  B.fi++; renderFrames(); draw();
}
function delFrame() {
  if (B.plan.frames.length < 2) return;
  snapshot(); B.plan.frames.splice(B.fi, 1); B.fi = Math.max(0, B.fi - 1); renderFrames(); draw();
}

// Animate phase i -> i+1: agents walk routed paths, everything else cross-fades.
function play() {
  if (B.anim) { B.anim = null; $("bPlay").textContent = t("board.animate"); draw(); return; }
  if (B.plan.frames.length < 2) { alert(t("board.addTwoPhases")); return; }
  const k = G.cmToUv(B.assets.maps[B.plan.map]), SPEED = 600 * k; // uv per second
  const legs = [];
  for (let i = 0; i < B.plan.frames.length - 1; i++) {
    const a = B.plan.frames[i].items, b = B.plan.frames[i + 1].items, byId = Object.fromEntries(a.map((x) => [x.id, x]));
    const routes = {}; let dur = 1.2;
    for (const it of b) if (it.type === "agent" && byId[it.id]) {
      const pts = G.route(B.grid, byId[it.id].uv, it.uv), cum = [0];
      for (let j = 1; j < pts.length; j++) cum.push(cum[j - 1] + Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1]));
      routes[it.id] = { pts, cum }; dur = Math.max(dur, cum[cum.length - 1] / SPEED);
    }
    legs.push({ a, b, byId, routes, dur: Math.min(dur, 8) });
  }
  const at = (r, f) => { const d = f * r.cum[r.cum.length - 1]; let j = 1; while (j < r.cum.length - 1 && r.cum[j] < d) j++; const s = (d - r.cum[j - 1]) / ((r.cum[j] - r.cum[j - 1]) || 1); return [r.pts[j - 1][0] + (r.pts[j][0] - r.pts[j - 1][0]) * s, r.pts[j - 1][1] + (r.pts[j][1] - r.pts[j - 1][1]) * s]; };
  const ease = (x) => x * x * (3 - 2 * x);
  B.anim = { t0: performance.now(), leg: 0 }; B.sel = null;
  $("bPlay").textContent = t("board.stop");
  const step = (now) => {
    if (!B.anim) return;
    const L = legs[B.anim.leg], x = Math.min(1, (now - B.anim.t0) / 1000 / L.dur), f = ease(x);
    const bIds = new Set(L.b.map((i) => i.id));
    const items = [
      ...L.a.filter((i) => !bIds.has(i.id)).map((i) => ({ ...i, _fade: 1 - f })),
      ...L.b.map((i) => {
        const o = L.byId[i.id];
        if (!o) return { ...i, _fade: f };
        if (L.routes[i.id]) {
          const pos = at(L.routes[i.id], f), ahead = at(L.routes[i.id], Math.min(1, f + 0.02));
          const moving = Math.hypot(ahead[0] - pos[0], ahead[1] - pos[1]) > 1e-4 && x < 0.97;
          const da = Math.atan2(Math.sin(i.ang - o.ang), Math.cos(i.ang - o.ang));
          return { ...i, uv: pos, ang: moving ? Math.atan2(ahead[1] - pos[1], ahead[0] - pos[0]) : o.ang + da * f };
        }
        return { ...i };
      }),
    ];
    B.fi = B.anim.leg; renderFrames();
    draw(items, (i) => i._fade ?? 1);
    if (x >= 1) {
      if (B.anim.leg + 1 >= legs.length) { B.anim = null; B.fi = legs.length; renderFrames(); $("bPlay").textContent = t("board.animate"); draw(); return; }
      B.anim.leg++; B.anim.t0 = now + 400; // short pause on each phase
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* ---------------- save / load ---------------- */
function refreshPlans() {
  const all = store.all();
  $("bPlans").innerHTML = `<option value="">${t("board.savedStrategiesCount", { count: Object.keys(all).length })}</option>` +
    Object.keys(all).sort().map((n) => `<option>${n.replace(/</g, "&lt;")}</option>`).join("");
}
function save() {
  const name = $("bName").value.trim() || `${B.plan.map} ${new Date().toLocaleString(I18n.locale)}`;
  $("bName").value = name; B.plan.name = name;
  const all = store.all(); all[name] = B.plan;
  if (!store.put(all)) return alert(t("board.saveFailed"));
  refreshPlans(); $("bPlans").value = name;
}

function bind() {
  addEventListener("languagechange", renderLocalized);
  const cv = $("bCanvas");
  cv.addEventListener("pointerdown", down); cv.addEventListener("pointermove", move);
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
  cv.addEventListener("wheel", wheel, { passive: false });
  $("bTool").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) setTool(b.dataset.v); });
  $("bTeam").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return; B.team = b.dataset.v;
    $("bTeam").querySelectorAll("button").forEach((x) => x.classList.toggle("active", x === b));
  });
  $("bSelbar").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) selAction(b.dataset.a); });
  cv.addEventListener("dblclick", (e) => { const h = hit(uvOf(e)); if (h && (h.type === "text" || h.type === "agent")) { B.sel = h.id; openEditor(h, false); } });
  addEventListener("resize", () => placeSelbar());
  $("bCones").addEventListener("change", () => draw());
  $("bLabels").addEventListener("change", () => draw());
  renderAbilityLegend();
  $("bMap").addEventListener("change", (e) => { snapshot(); setMap(e.target.value); });
  $("bAddFrame").addEventListener("click", addFrame);
  $("bDelFrame").addEventListener("click", delFrame);
  $("bPlay").addEventListener("click", play);
  $("bNew").addEventListener("click", () => loadPlan(blank(B.plan.map)));
  $("bSave").addEventListener("click", save);
  $("bPlans").addEventListener("change", (e) => { const p = store.all()[e.target.value]; if (p) loadPlan(withIds(p)); });
  $("bExport").addEventListener("click", exportJson);
  $("bImport").addEventListener("click", () => $("bFile").click());
  $("bFile").addEventListener("change", importJson);
  $("bAsk").addEventListener("click", askCoach);
  $("bDelete").addEventListener("click", () => {
    const n = $("bPlans").value; if (!n || !confirm(t("board.confirmDelete", { name: n }))) return;
    const all = store.all(); delete all[n]; store.put(all); refreshPlans();
  });
  $("bPng").addEventListener("click", () => {
    const a = document.createElement("a"); a.download = `${(B.plan.name || B.plan.map).replace(/[^\w\- ]+/g, "")} ${t("board.phase", { n: B.fi + 1 })}.png`;
    try { a.href = $("bCanvas").toDataURL("image/png"); a.click(); } catch { alert(t("board.exportBlocked")); }
  });
  addEventListener("keydown", (e) => {
    if (e.target.matches("input, select, textarea")) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); return undo(); }
    if ((e.key === "Delete" || e.key === "Backspace") && B.sel) { snapshot(); frame().items = frame().items.filter((x) => x.id !== B.sel); B.sel = null; return draw(); }
    if (B.sel && e.key.startsWith("Arrow")) {
      e.preventDefault(); const it = selected(); if (!it) return;
      if (!e.repeat) snapshot();
      const d = (e.shiftKey ? 10 : 2) / W, dx = { ArrowLeft: -d, ArrowRight: d }[e.key] || 0, dy = { ArrowUp: -d, ArrowDown: d }[e.key] || 0;
      const mv = (q) => [q[0] + dx, q[1] + dy];
      if (it.uv) it.uv = mv(it.uv); if (it.uv2) it.uv2 = mv(it.uv2); if (it.pts) it.pts = it.pts.map(mv);
      return draw();
    }
    if (e.key === "Escape" && B.sel) { B.sel = null; return draw(); }
    if (e.key === "c" && B.sel) { const it = frame().items.find((x) => x.id === B.sel); if (it?.type === "agent") { it.cone = it.cone === false; draw(); } return; }
    const t = { v: "move", a: "agent", h: "ability", f: "arrow", d: "pen", t: "text", e: "erase" }[e.key.toLowerCase()];
    if (t && !e.ctrlKey && !e.metaKey) setTool(t);
  });
}

/* ---------------- share with the team: JSON file ---------------- */
function exportJson() {
  B.plan.name = $("bName").value.trim() || B.plan.name;
  const data = JSON.stringify({ format: "nasxdf-board", version: 1, exported: new Date().toISOString(), plan: B.plan }, null, 1);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data], { type: "application/json" }));
  a.download = `${(B.plan.name || B.plan.map).replace(/[^\w\- ]+/g, "").trim() || "strategy"}.json`;
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
async function importJson(e) {
  const f = e.target.files[0]; e.target.value = "";
  if (!f) return;
  if (f.size > 3e6) return alert(t("board.fileTooLarge"));
  try {
    const d = JSON.parse(await f.text());
    const p = clean(d.format === "nasxdf-board" ? d.plan : d);
    loadPlan(p); hint(t("board.imported", { name: p.name || f.name, count: p.frames.length }));
  } catch (err) { alert(t("board.importFailed", { error: err.message })); }
}

/* ---------------- Gemini coach next to the board ---------------- */
function renderCoach() {
  const p = B.plan, d = p.coach, src = p.source, out = $("bCoach");
  $("bAsk").hidden = !src;
  $("bAsk").textContent = d ? t("board.reanalyze") : t("board.askCoach");
  $("bCoachScope").textContent = src ? t("board.scopeRound", { team: src.teamName || t("board.team"), round: src.round }) : t("board.noRound");
  if (!d) {
    out.innerHTML = src ? `<p class="muted">${t("board.askHint")}</p>`
      : `<p class="muted">${t("board.openRoundHint")}</p>`;
    return;
  }
  const mine = (m) => src && +m.ronda === src.round;
  const recos = [...(d.mejorasDecision || [])].sort((a, b) => mine(b) - mine(a));
  out.innerHTML = `
    ${d.resumen ? `<div class="coach-summary">${esc(d.resumen)}</div>` : ""}
    ${recos.length ? `<h3>${t("board.adjustments")}</h3>${recos.map((m) => `
      <div class="reco ${esc(m.prioridad)} ${mine(m) ? "this-round" : ""}"><div class="rt"><span class="prio ${esc(m.prioridad)}">${priorityLabel(m.prioridad)}</span>${m.ronda ? `<span class="tag">${t("app.roundsShort", { n: +m.ronda })}${mine(m) ? t("board.thisRound") : ""}</span>` : ""} ${esc(m.situacion)}</div>
      <div class="rd"><b>${t("app.now")}</b> ${esc(m.decisionActual)}<br><b>${t("app.better")}</b> ${esc(m.mejora)}<br><span class="muted">${t("app.expectedImpact")} ${esc(m.impactoEsperado)}</span></div></div>`).join("")}` : ""}
    ${d.habilidadesCruciales?.length ? `<h3>${t("board.crucialUtility")}</h3>${d.habilidadesCruciales.map((c) => `<div class="ccard"><b>${esc(c.habilidad)}</b> · ${esc(c.jugador)} <span class="muted">${t("app.roundsShort", { n: esc(c.ronda) })}</span><div class="sec">${esc(c.porque)}</div></div>`).join("")}` : ""}
    ${d.planEntrenamiento?.length ? `<h3>${t("board.training")}</h3><ol class="plan">${d.planEntrenamiento.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>` : ""}`;
}
const priorityLabel = (priority) => ({ alta: t("app.priorityHigh"), media: t("app.priorityMedium"), baja: t("app.priorityLow") })[priority] || esc(priority);
async function askCoach() {
  const src = B.plan.source; if (!src) return;
  const btn = $("bAsk"); btn.disabled = true; btn.textContent = t("board.analyzing");
  try {
    const series = await (await fetch(`/data/series_${encodeURIComponent(src.seriesId)}.json`)).json();
    const g = series.games[src.gi]; if (!g) throw new Error(t("board.gameMissing"));
    const summary = Model.coachSummary(series, g, src.round, src.team, (pid) => series.players?.[pid]?.name || pid);
    summary.language = I18n.language;
    const res = await fetch("/api/coach", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(summary) });
    const data = await res.json();
    if (!res.ok) throw new Error(I18n.coachError(data.error || res.statusText));
    B.plan.coach = data; renderCoach();
  } catch (err) {
    $("bCoach").innerHTML = `<p class="err">${t("board.analysisFailed", { error: esc(err.message) })}</p>`;
  } finally { btn.disabled = false; if (B.plan.coach) btn.textContent = t("board.reanalyze"); else btn.textContent = t("board.askCoach"); }
}

boot();
