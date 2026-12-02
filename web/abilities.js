/* Real-ish in-game footprint of each ability, in centimetres, for the tactics board and replay.
   [kind, shape, a, b]  shapes: c = circle radius a · w = wall of length a (from the click, along the drag)
   w2 = two parallel walls · r = rectangle length a × width b · k = cone length a, angle b° · p = point (a = dashed range)
   shortcut: sizes are approximations from in-game use, not datamined values; tweak here if one looks off. */
(function (root) {
  const S = {
    // Astra
    "nova-pulse": ["stun", "c", 450], nebula: ["smoke", "c", 480], "gravity-well": ["stun", "c", 500], "cosmic-divide": ["wall", "w", 12000], "astral-form": ["util", "p", 0],
    // Breach
    flashpoint: ["flash", "p", 0], "fault-line": ["stun", "r", 3000, 700], aftershock: ["molly", "c", 300], "rolling-thunder": ["stun", "k", 3200, 60],
    // Brimstone
    "stim-beacon": ["heal", "c", 600], incendiary: ["molly", "c", 450], "sky-smoke": ["smoke", "c", 420], "orbital-strike": ["molly", "c", 900],
    // Chamber
    rendezvous: ["util", "p", 1300], trademark: ["slow", "p", 900], headhunter: ["util", "p", 0], "tour-de-force": ["util", "p", 0],
    // Clove
    "pick-me-up": ["heal", "p", 0], ruse: ["smoke", "c", 410], "not-dead-yet": ["heal", "p", 0], meddle: ["molly", "c", 350],
    // Cypher
    "cyber-cage": ["smoke", "c", 350], spycam: ["info", "k", 2500, 90], trapwire: ["trap", "w", 1000], "neural-theft": ["info", "p", 0],
    // Deadlock
    "sonic-sensor": ["trap", "p", 700], "barrier-mesh": ["wall", "w", 1000], gravnet: ["stun", "c", 600], annihilation: ["molly", "r", 4000, 250],
    // Fade
    seize: ["stun", "c", 500], haunt: ["info", "p", 3000], prowler: ["flash", "r", 2500, 300], nightfall: ["stun", "r", 4000, 2400], "terror-trails": ["info", "p", 0],
    // Gekko
    wingman: ["util", "p", 0], dizzy: ["flash", "p", 0], "mosh-pit": ["molly", "c", 450], thrash: ["stun", "c", 500], globule: ["util", "p", 0],
    // Harbor
    "high-tide": ["wall", "w", 4000], "storm-surge": ["slow", "c", 650], cove: ["smoke", "c", 450], reckoning: ["stun", "r", 3500, 1800],
    // Hush
    flashbulb: ["flash", "p", 0], displacement: ["util", "p", 0], flow: ["util", "p", 0], suspension: ["stun", "c", 600], telekinesis: ["util", "p", 0],
    // Iso
    undercut: ["slow", "r", 2000, 300], "kill-contract": ["util", "r", 2000, 600], "double-tap": ["util", "p", 0], contingency: ["wall", "w", 800], focus: ["util", "p", 0],
    // Jett
    updraft: ["move", "p", 0], tailwind: ["move", "p", 0], cloudburst: ["smoke", "c", 300], "blade-storm": ["util", "p", 0], drift: ["move", "p", 0],
    // KAY/O
    "frag-ment": ["molly", "c", 400], "flash-drive": ["flash", "p", 0], "zero-point": ["info", "c", 1500], "null-cmd": ["info", "c", 4250],
    // Killjoy
    nanoswarm: ["molly", "c", 350], alarmbot: ["trap", "p", 600], turret: ["info", "k", 3000, 100], lockdown: ["stun", "c", 3250],
    // Miks
    "m-pulse": ["stun", "c", 450], waveform: ["util", "p", 0], harmonize: ["heal", "p", 0], bassquake: ["stun", "c", 2500],
    // Neon
    "high-gear": ["move", "p", 0], "relay-bolt": ["stun", "c", 400], "fast-lane": ["wall", "w2", 3500], overdrive: ["util", "p", 0], battery: ["util", "p", 0],
    // Omen
    paranoia: ["flash", "r", 3500, 600], "dark-cover": ["smoke", "c", 410], "shrouded-step": ["move", "p", 0], "from-the-shadows": ["move", "p", 0],
    // Phoenix
    blaze: ["wall", "w", 2000], "hot-hands": ["molly", "c", 450], curveball: ["flash", "p", 0], "run-it-back": ["util", "p", 0], "inner-fire": ["util", "p", 0],
    // Raze
    "blast-pack": ["move", "p", 0], "paint-shells": ["molly", "c", 450], "boom-bot": ["molly", "r", 2000, 250], showstopper: ["molly", "p", 0],
    // Reyna
    devour: ["heal", "p", 0], dismiss: ["move", "p", 0], leer: ["flash", "p", 0], empress: ["util", "p", 0], vitality: ["util", "p", 0],
    // Sage
    "slow-orb": ["slow", "c", 650], "healing-orb": ["heal", "p", 0], "barrier-orb": ["wall", "w", 1100], resurrection: ["heal", "p", 0],
    // Skye
    trailblazer: ["stun", "r", 2500, 300], "guiding-light": ["flash", "p", 0], regrowth: ["heal", "c", 1800], seekers: ["info", "p", 0],
    // Sova
    "shock-bolt": ["molly", "c", 400], "recon-bolt": ["info", "c", 3000], "owl-drone": ["info", "p", 0], "hunter's-fury": ["molly", "r", 6000, 200],
    // Tejo
    "guided-salvo": ["molly", "c", 450], "special-delivery": ["stun", "c", 450], armageddon: ["molly", "r", 3000, 700], "stealth-drone": ["info", "p", 0],
    // Veto
    interceptor: ["util", "p", 1000], crosscut: ["move", "p", 0], evolution: ["util", "p", 0], chokehold: ["slow", "c", 450],
    // Viper
    "poison-cloud": ["smoke", "c", 450], "toxic-screen": ["wall", "w", 5000], "snake-bite": ["molly", "c", 450], "viper's-pit": ["smoke", "c", 1300], toxin: ["util", "p", 0],
    // Vyse
    shear: ["wall", "w", 700], "arc-rose": ["flash", "p", 0], razorvine: ["slow", "c", 500], "steel-garden": ["stun", "c", 3500],
    // Waylay
    refract: ["move", "p", 0], saturate: ["slow", "c", 450], lightspeed: ["move", "r", 1200, 200], "convergent-paths": ["slow", "r", 3500, 1000],
    // Yoru
    fakeout: ["util", "p", 0], blindside: ["flash", "p", 0], gatecrash: ["move", "p", 0], "dimensional-drift": ["util", "p", 0],
  };
  // One colour per effect so a coach reads the board at a glance (legend shown on the board).
  const KIND = {
    smoke: { label: "board.kindSmoke", fill: "rgba(205,212,224,.5)", stroke: "#cdd4e0" },
    wall: { label: "board.kindWall", fill: null, stroke: "#4fd1c5" },
    molly: { label: "board.kindDamage", fill: "rgba(230,103,103,.38)", stroke: "#e66767" },
    slow: { label: "board.kindSlow", fill: "rgba(155,120,235,.33)", stroke: "#9b78eb" },
    stun: { label: "board.kindStun", fill: "rgba(236,131,90,.3)", stroke: "#ec835a" },
    flash: { label: "board.kindFlash", fill: "rgba(250,220,80,.35)", stroke: "#fadc50" },
    info: { label: "board.kindInfo", fill: "rgba(60,207,142,.12)", stroke: "#3ccf8e", dash: true },
    trap: { label: "board.kindTrap", fill: "rgba(60,207,142,.08)", stroke: "#3ccf8e", dash: true },
    heal: { label: "board.kindHeal", fill: "rgba(76,175,80,.25)", stroke: "#4caf50" },
    move: { label: "board.kindMove", fill: null, stroke: "#c3c2b7" },
    util: { label: "board.kindOther", fill: null, stroke: "#c3c2b7" },
  };
  const KEYS = { Ability1: "Q", Ability2: "E", Grenade: "C", Ultimate: "X", ABILITY_1: "Q", ABILITY_2: "E", GRENADE: "C", ULTIMATE: "X" };
  const shape = (slug) => S[slug] || ["util", "p", 0];
  const api = { SHAPES: S, KIND, KEYS, shape };
  if (typeof module !== "undefined") module.exports = api; else root.Abilities = api;
})(typeof window !== "undefined" ? window : globalThis);
