(function (root) {
  const messages = {
    en: {
      "language.title": "Switch language to Spanish", "language.aria": "Switch language to Spanish",
      "intro.tag": "Find out which abilities actually won the round.", "intro.c1": "Impact score per cast", "intro.c2": "Round replay", "intro.c3": "Tactics board", "intro.c4": "Gemini coach", "intro.skip": "Skip intro", "intro.foot": "Sky's The Limit 2026 · Cloud9 x JetBrains · GRID esports data", "index.step1": "Pick a series and a map", "index.step2": "Replay any round and see the crucial utility", "index.step3": "Send it to the tactics board or ask the Gemini coach",
      "index.tagline": "Utility Lab · crucial abilities", "index.geminiTitle": "AI coach status", "index.board": "Tactics board", "index.theme": "Theme",
      "index.matches": "Matches", "index.searchPlaceholder": "Search opponent, event, or map…", "index.searchLabel": "Search matches",
      "index.emptyTitle": "Select a match", "index.emptyBody": "Choose a series on the left to see which abilities were crucial in each round.",
      "index.focus": "Team being analyzed", "index.matchesTabs": "Matches", "index.coachTitle": "AI Coach · Gemini",
      "index.coachScope": "Analyze the selected scope (full map or round) for a player focus heatmap and decision improvements.",
      "index.coachButton": "Analyze with Gemini", "index.coachEvidence": "The coach uses impact scores, costs, and the rule engine as evidence.",
      "index.engineTitle": "Decision engine", "index.engineBody": "Rules based on the data: utility without contact, unsupported entries, retakes without utility, unused utility on death, and purchase efficiency.",
      "index.roundTitle": "Round by round", "index.roundBody": "Choose a round to isolate it; the yellow number counts the team’s crucial abilities in that round.", "index.rounds": "Rounds",
      "index.won": "Round won", "index.lost": "Round lost", "index.sideLegend": "ATK / DEF = team side",
      "index.replayTitle": "Replay · round", "index.prevRound": "◀ Previous round", "index.nextRound": "Next round ▶",
      "index.momentTitle": "Take positions at this second to the board", "index.momentButton": "This moment → board",
      "index.fullRoundTitle": "Each fight, the plant, and the exit as animatable phases, with Gemini analysis", "index.fullRoundButton": "Full round → board",
      "index.replayCanvas": "Animated round replay", "index.roster": "Players (click to follow)", "index.play": "▶ Play", "index.pause": "❚❚ Pause",
      "index.roundTime": "Round time", "index.speed": "Speed", "index.cones": "Vision cones", "index.trails": "Trail (3 s)", "index.names": "Names",
      "index.replayLegend": "Timeline: <b style=\"color:#fab219\">|</b> crucial · <b style=\"color:#3987e5\">|</b> support · <b style=\"color:#199e70\">●</b> team kill · <b style=\"color:#e66767\">●</b> death · <b style=\"color:#fab219\">◆</b> spike. Space = play, ←/→ = 2 s. Click a player to follow their vision.",
      "index.replayNote": "The feed reports each player’s position only when they do something (shoot, use an ability, or get a kill), every few seconds. Movement between samples is estimated along map corridors (areas where a player has appeared); vision stops where no player has been seen (approximate walls).",
      "index.mapTitle": "Tactical heatmap", "index.mapCaption": "Where utility was cast that generated impact. Intensity weights each cast by its impact score.", "index.side": "Side",
      "index.bothSides": "Both sides", "index.attack": "Attack", "index.defense": "Defense", "index.mapLayers": "Map layers", "index.show": "Show:",
      "index.impactZones": "Impact zones", "index.zoneNames": "Zone names", "index.spike": "Spike", "index.enemyDeaths": "Enemy death locations", "index.teamDeaths": "My team’s death locations",
      "index.mapCanvas": "Tactical map with ability casts", "index.mapLegend": "Legend",
      "index.agentPortrait": "Agent portrait", "index.portraitLegend": ": ability cast from this location. <b style=\"color:var(--warning)\">Yellow</b> = crucial, <b style=\"color:var(--series-1)\">blue</b> = support (helped), gray = neutral, <b style=\"color:var(--neg)\">red</b> = cost lives.",
      "index.numberLegend": "Number = position in the list on the right. Hover either one to highlight it.", "index.aimLegend": "Player’s aim direction when casting.",
      "index.heatLegend": "Areas where utility generated the most impact (brighter = more impact).", "index.siteLegend": "Plant sites. Small text shows the zone name (A Long, Mid Doors…).",
      "index.spikeLegend": "Planted spike (on the full map: one per site, ×N = number of plants there). Enable the dots above to show <span style=\"color:#199e70\">●</span> enemy deaths and <span style=\"color:#e66767\">●</span> your team’s deaths.",
      "index.castTitle": "Key abilities", "index.castCaption": "Why each ability was decisive or helped.", "index.listKey": "Key", "index.listCrucial": "Crucial", "index.listAll": "All", "index.listWorst": "No impact",
      "index.matrixTitle": "Impact matrix: ability × round", "index.matrixBody": "Each cell sums that ability’s impact in the round. Blue = contributed, red = cost (team deaths in its zone), ★ = crucial, • = support. Click a cell to open the round.",
      "index.negative": "Negative", "index.positive": "Positive", "index.costTitle": "Cost vs. impact by ability", "index.costCaption": "Credits spent in this match and how much each ability returns. Impact/100 = impact points per 100 credits (purchased abilities only).",
      "index.spendTitle": "Utility spend per round", "index.spendBody": "Credits invested in abilities by the analyzed team. Below each bar: W = won, L = lost.", "index.spendAria": "Utility credits per round",
      "index.topTitle": "Top impact by round", "index.topBody": "The team’s highest-impact ability in each round of this map.",
      "index.noDataTitle": "No data", "index.noDataBody": "Run <code>python build_data.py</code> in the stratVal folder.", "index.noResults": "No results.",
      "app.noApiKey": "no API key", "app.match": "Match {n}", "app.round": "Round {n}", "app.mapFull": "Full map", "app.resultOne": "result", "app.resultMany": "results",
      "app.criticalSupport": "Crucial · support", "app.creditsUtility": "Utility credits", "app.impactPer100": "Impact / 100 credits", "app.purchasedAbilities": "purchased abilities",
      "app.winRateOne": "Win% with ≥1 crucial", "app.withoutCrucial": "without crucial: {value}", "app.unusedAtDeath": "Utility unused on death", "app.wastedCharges": "charges wasted", "app.charges": "charges",
      "app.score": "Score", "app.totalImpact": "Total impact", "app.scoreSum": "sum of scores", "app.result": "Result", "app.won": "Won", "app.lost": "Lost", "app.killsDeaths": "Kills / deaths", "app.spikePlanted": "spike planted", "app.noPlant": "no plant",
      "app.perRound": "{value} per round", "app.usesUtility": "of {value} utility uses", "app.uses": "of {value} uses", "app.fullLoadout": "loadout {value}", "app.mapRounds": "{value} rounds",
      "app.winTypeElimination": "elimination", "app.winTypeDefused": "defuse", "app.winTypeExploded": "spike exploded", "app.winTypeTime": "time",
      "app.attack": "Attack", "app.defense": "Defense", "app.crucial": "Crucial", "app.support": "Support", "app.neutral": "Neutral", "app.negative": "Cost lives", "app.setup": "setup (before the round)", "app.second": "second {n}",
      "app.roundAria": "Round {n}, {result}, {count} crucial abilities", "app.wonLower": "won", "app.lostLower": "lost", "app.killsShort": "K/D", "app.utility": "Utility", "app.impact": "Impact", "app.best": "Top:",
      "app.killTooltip": "{killer} eliminated {victim} with {weapon}<br><span class=\"k\">Round {round} · second {second}</span>", "app.enemyEliminatedHere": "Enemy eliminated here", "app.teamDeathHere": "A player from {team} died here", "app.spikeAt": "Spike planted at {site}", "app.timeCountOne": "time", "app.timeCountMany": "times",
      "app.abilityKinds": "crucial and support abilities", "app.crucialAbilities": "crucial abilities", "app.abilities": "abilities", "app.lowImpactAbilities": "lowest-impact purchased abilities",
      "app.mapFullCaption": "{map} · full map ({rounds} rounds). Blue areas show where {team}’s utility had impact; portraits show only the {shown} highest-impact abilities (1 = highest) out of {count} {what}. Choose a round above to see all of them.",
      "app.mapRoundCaption": "{map} · round {round} · {count} {what} from {team}. Hover over a circle to see who cast it, when, and why it mattered.",
      "app.credits": "credits", "app.free": "free", "app.ultimate": "ultimate", "app.roundsShort": "R{n}", "app.setupShort": "setup", "app.wonShort": "won", "app.lostShort": "lost",
      "app.castCaption": "{scope} · {count} {results} · number matches the map · crucial ≥ {crucial} pts · support ≥ {support} pts", "app.noCasts": "No abilities in this view. Try ‘All’ or select another round.",
      "app.usesTooltip": "{count} use{plural} · impact <b>{impact}</b>{crucial}{support}", "app.crucialCount": " · ★ {count} crucial", "app.supportCount": " · • {count} support",
      "app.ability": "Ability", "app.usesLabel": "Uses", "app.creditsLabel": "Credits", "app.impactLabel": "Impact", "app.impact100": "Impact/100", "app.crucialLabel": "Crucial", "app.impactTable": "Impact",
      "app.costCaptionFull": "Full match on {map}", "app.costCaptionRound": "Round {round}", "app.costDescription": ": credits spent by {team} and return from each ability. Impact/100 = impact points per 100 credits (purchased abilities only).",
      "app.noAlerts": "No alerts in this scope.", "app.returnFullMap": "Return to ‘Full map’ to see trends.", "app.priorityHigh": "High", "app.priorityMedium": "Medium", "app.priorityLow": "Low", "app.priorityStrength": "Strength",
      "app.coachScope": "Scope: {team} on {map} · {scope}. Returns a player-focus heatmap and decision improvements.", "app.coachEvidence": "The coach uses impact scores, costs, and rule-engine recommendations as evidence. Select ‘Analyze with Gemini’.",
      "app.analyzing": "Analyzing…", "app.analysisFailed": "Could not get analysis: {error}", "app.heatmapFocus": "Focus heatmap", "app.improvePriority": "0 · improvement priority", "app.strength100": "100 · strength",
      "app.whyCrucial": "Why these abilities were crucial", "app.decisionImprovements": "Decision improvements", "app.now": "Now:", "app.better": "Better:", "app.expectedImpact": "Expected impact:", "app.trainingPlan": "Training plan",
      "app.missingApi": "Gemini API key is not configured on the server.", "app.genericError": "Something went wrong. Please try again.",
      "reason.kindSmoke": "Smoke", "reason.kindWall": "Wall", "reason.kindBlind": "Blind/stun", "reason.kindInfo": "Info", "reason.kindDamage": "Damage", "reason.kindMove": "Mobility", "reason.kindHeal": "Healing",
      "reason.setup": "Pre-round setup", "reason.abilityKillOne": "{n} ability kill", "reason.abilityKillMany": "{n} ability kills", "reason.abilityDamage": "{n} direct damage",
      "reason.enemiesStoppedOne": "Stopped {n} enemy", "reason.enemiesStoppedMany": "Stopped {n} enemies", "reason.openedOne": "Opened {n} angle (kills in its zone)", "reason.openedMany": "Opened {n} angles (kills in its zone)",
      "reason.containedOne": "Held {n} enemy without deaths", "reason.containedMany": "Held {n} enemies without deaths", "reason.protectedOne": "Protected {n} teammate who took damage", "reason.protectedMany": "Protected {n} teammates who took damage",
      "reason.savedLife": "Used to survive after a teammate was lost", "reason.spottedOne": "Detected {n} enemy", "reason.spottedMany": "Detected {n} enemies", "reason.infoKill": "Info led to a kill", "reason.zoneHeld": "Zone held (no plant there)",
      "reason.plantDenied": "Plant denied with enemies in the zone", "reason.plantDelayed": "Delayed the plant by {n}s", "reason.coveredPlant": "Covered the plant-site entry", "reason.cleanEntry": "Clean entry: 0 deaths", "reason.ledToPlant": "Led to the plant",
      "reason.deathOne": "{n} team death in its zone", "reason.deathMany": "{n} team deaths in its zone", "reason.noEffect": "No effect detected in its zone",
      "model.wastedTitle": "{player}: {ability} without contact", "model.wastedDetail": "{credits} credits in utility that did not touch a fight (10 s / 18 m) in lost rounds. Save it for the execute or retake.",
      "model.dryTitle": "Unsupported attack entries ({count})", "model.dryDetail": "The first death came with fewer than 2 support abilities in the previous 8 s. Coordinate flash/smoke before fighting for the first angle.",
      "model.retakeTitle": "Retakes with little utility ({count})", "model.retakeDetail": "Fewer than 3 abilities were used after the plant. Save at least 2 utility abilities per player for a coordinated retake.",
      "model.unusedTitle": "{player} dies with utility unused", "model.unusedDetail": "{count} charges unused on death. Use them before exposing yourself or pass the information to your team.",
      "model.reviewTitle": "Review purchase: {ability} ({player})", "model.reviewDetail": "Returns {impact} impact/100 credits versus the team’s {average}, with {credits} credits spent. Change timing or invest in another ability.",
      "model.keepTitle": "Keep: {ability} from {player}", "model.keepDetail": "{crucial} of {uses} uses were crucial ({percent}%). This ability decides the most rounds; build plays around it.",
      "model.ruleCrucial": "Crucial: score >= 30; support (helped): 10-30. Each ability has an effect zone (aim line or radius) and a type-specific window. Add ability kills/damage, kills in its zone, enemies slowed without deaths, teammates protected, info leading to a kill, setup that held the zone, plant denied/delayed, covered plant entry, clean entry, and using it to survive. Subtract team deaths in its zone.",
      "model.ownTeam": "own team", "model.opponent": "opponent",
      "board.title": "Tactics board · stratVal", "board.name": "Tactics board", "board.map": "Map", "board.strategyName": "Strategy name", "board.savedStrategies": "Saved strategies…", "board.savedStrategiesCount": "Saved strategies ({count})…",
      "board.new": "New", "board.save": "Save", "board.deleteSaved": "Delete saved", "board.exportTitle": "Download the strategy (phases + analysis) to share with your team", "board.exportJson": "Export JSON",
      "board.importTitle": "Open a .json file shared by another team member", "board.importJson": "Import JSON", "board.exportPng": "Export PNG", "board.analysis": "← Analysis", "board.tools": "Tools",
      "board.tool": "Tool", "board.move": "✥ Move", "board.moveTitle": "Move / select (V)", "board.agent": "● Agent", "board.agentTitle": "Place agent (A)",
      "board.ability": "✦ Ability", "board.abilityTitle": "Ability: click = area, drag = wall/line (H)", "board.arrow": "➜ Arrow", "board.arrowTitle": "Route arrow (F)", "board.pen": "✎ Pen", "board.penTitle": "Freehand drawing (D)", "board.text": "T Text", "board.textTitle": "Text (T)", "board.erase": "⌫ Erase", "board.eraseTitle": "Erase on click (E)",
      "board.team": "Team", "board.teamA": "Team A", "board.teamB": "Team B", "board.agentHeading": "Agent", "board.abilities": "Agent abilities", "board.cones": "Vision cones (clipped by walls)", "board.labels": "Names (players and abilities)", "board.abilityColors": "Ability colors",
      "board.help": "Ability: <b>click</b> to place at real size; <b>drag</b> to aim walls, flashes, and cones. Selected: use the <b>wheel</b> to rotate it (or change an area’s radius). Agent: use the wheel or <b>Shift</b>+drag to rotate its view. Selecting an item opens a toolbar to <b>move, edit its text, rotate, duplicate, or delete it</b>; double-click text to edit it and use the arrow keys for precise movement. <b>C</b> toggles its cone, <b>Delete</b> removes the selection, <b>Ctrl+Z</b> undoes.",
      "board.canvas": "Tactics board on the minimap", "board.selectedActions": "Selected item actions", "board.editText": "✎ Edit text", "board.rotateLeft": "Rotate left", "board.rotateRight": "Rotate right", "board.vision": "👁 Vision", "board.duplicate": "⧉ Duplicate", "board.delete": "🗑 Delete", "board.editor": "Edit text",
      "board.phases": "Phases", "board.phaseTabs": "Strategy phases", "board.addPhaseTitle": "Duplicate the current phase to move pieces from it", "board.addPhase": "+ Phase", "board.removePhase": "Remove phase", "board.animate": "▶ Animate phases", "board.stop": "■ Stop",
      "board.phaseHelp": "Each phase is a moment in the play. “+ Phase” copies the current one: move the agents and press “Animate phases” to see the transition; agents walk through the map corridors.",
      "board.coach": "AI Coach · Gemini", "board.askCoach": "Analyze this round with Gemini", "board.reanalyze": "Analyze this round again", "board.noRound": "No linked round",
      "board.missingData": "Data is missing: run <code>python build_data.py</code>.", "board.noAbilities": "No abilities", "board.editName": "✎ Name", "board.dragMove": "Drag the item to its new location (or use the arrow keys).",
      "board.notePlaceholder": "Write a note and press Enter", "board.playerPlaceholder": "Player name", "board.phase": "Phase {n}", "board.phaseNamed": "Phase {n}: {name}",
      "board.addTwoPhases": "Add at least 2 phases (using the “+ Phase” button).", "board.saveFailed": "Could not save (browser storage is blocked or full).", "board.confirmDelete": "Delete strategy “{name}”?",
      "board.exportBlocked": "The browser blocked the export (external images without CORS).", "board.fileTooLarge": "File is too large (max 3 MB).", "board.imported": "Strategy “{name}” imported · {count} phases. Press Save to keep it.", "board.importFailed": "Could not import: {error}",
      "board.notStrategy": "This is not a tactics-board strategy.", "board.askHint": "Ask Gemini to analyze this round: see what to improve while testing alternatives here.",
      "board.openRoundHint": "Open a round from the replay (“Full round → board”) to bring its phases and Gemini analysis here. When you export the JSON, the analysis travels with the strategy.",
      "board.analyzing": "Analyzing…", "board.gameMissing": "Could not find that match in the data.", "board.analysisFailed": "Could not get the analysis: {error}",
      "board.adjustments": "Tactical adjustments", "board.thisRound": " · this round", "board.crucialUtility": "Utility that decided it", "board.training": "For practice", "board.scopeRound": "{team} · round {round}",
      "board.kindSmoke": "Smoke", "board.kindWall": "Wall", "board.kindDamage": "Damage / molly", "board.kindSlow": "Slow", "board.kindStun": "Stun / suppress", "board.kindFlash": "Blind (flash)", "board.kindInfo": "Info / reveal", "board.kindTrap": "Trap / sensor", "board.kindHeal": "Heal / buff", "board.kindMove": "Mobility", "board.kindOther": "Other",
      "replay.buy": "Buy phase", "replay.spike": "Spike", "replay.round": "Round", "replay.eliminated": "Eliminated", "replay.won": "won", "replay.lost": "lost", "replay.changeRound": " · choose a round above to change it", "replay.outcome": "{map} · {result} by {team} ({winType}) · {team} on {side}{change}",
      "replay.follow": "Follow {player}", "replay.planted": "Spike planted ({second}s)", "replay.buyEnd": "Buy phase ends", "replay.deathOne": "{player} eliminates {victim}", "replay.fight": "Fight: {count} deaths", "replay.roundLabel": "round {round}", "replay.player": "Player",
      "replay.storageBlocked": "The browser blocked local storage.", "replay.start": "Start (buy phase ends)", "replay.oneDeath": "{killer} eliminates {victim}", "replay.spikeBy": "Spike planted by {player}", "replay.spikeLabel": "◆ Spike",
      "api.missingKey": "Gemini API key is not configured on the server.", "api.requestFailed": "Gemini request failed: {error}", "api.invalidResponse": "Gemini returned an invalid response ({reason}). Please try again.", "api.unavailable": "Could not contact Gemini: {error}", "api.requestError": "Gemini responded with error {code}: {detail}", "api.invalidSummary": "The summary is empty or too large.", "api.invalidJson": "Invalid JSON."
    },
    es: {
      "language.title": "Cambiar idioma a inglés", "language.aria": "Cambiar idioma a inglés",
      "intro.tag": "Descubre qué habilidades ganaron realmente la ronda.", "intro.c1": "Impacto por habilidad", "intro.c2": "Repetición de rondas", "intro.c3": "Pizarra táctica", "intro.c4": "Coach Gemini", "intro.skip": "Saltar intro", "intro.foot": "Sky's The Limit 2026 · Cloud9 x JetBrains · datos de GRID esports", "index.step1": "Elige una serie y un mapa", "index.step2": "Repite cualquier ronda y mira la utilidad crucial", "index.step3": "Llévala a la pizarra táctica o pregunta al coach Gemini",
      "index.tagline": "Utility Lab · habilidades cruciales", "index.geminiTitle": "Estado del coach de IA", "index.board": "Pizarra táctica", "index.theme": "Tema",
      "index.matches": "Partidos", "index.searchPlaceholder": "Buscar rival, evento o mapa…", "index.searchLabel": "Buscar partido",
      "index.emptyTitle": "Selecciona un partido", "index.emptyBody": "Elige una serie a la izquierda para ver ronda por ronda qué habilidades fueron cruciales.",
      "index.focus": "Equipo analizado", "index.matchesTabs": "Partidas", "index.coachTitle": "Coach IA · Gemini",
      "index.coachScope": "Analiza el alcance seleccionado (mapa completo o ronda) y devuelve un mapa de calor de enfoque por jugador y mejoras de decisión.",
      "index.coachButton": "Analizar con Gemini", "index.coachEvidence": "El coach usa los puntajes de impacto, costos y las reglas del motor como evidencia.",
      "index.engineTitle": "Motor de decisiones", "index.engineBody": "Reglas sobre los datos: utilidad sin contacto, entradas secas, retakes sin utilidad, utilidad sin usar al morir y eficiencia de compra.",
      "index.roundTitle": "Ronda por ronda", "index.roundBody": "Elige una ronda para aislarla; el número amarillo cuenta las habilidades cruciales del equipo en esa ronda.", "index.rounds": "Rondas",
      "index.won": "Ronda ganada", "index.lost": "Ronda perdida", "index.sideLegend": "ATK / DEF = lado del equipo",
      "index.replayTitle": "Repetición · ronda", "index.prevRound": "◀ Ronda anterior", "index.nextRound": "Ronda siguiente ▶",
      "index.momentTitle": "Lleva las posiciones de este segundo a la pizarra", "index.momentButton": "Este momento → pizarra",
      "index.fullRoundTitle": "Cada pelea, el plant y la salida como fases animables, con el análisis de Gemini", "index.fullRoundButton": "Ronda completa → pizarra",
      "index.replayCanvas": "Repetición animada de la ronda", "index.roster": "Jugadores (clic para seguir a uno)", "index.play": "▶ Reproducir", "index.pause": "❚❚ Pausa",
      "index.roundTime": "Tiempo de la ronda", "index.speed": "Velocidad", "index.cones": "Conos de visión", "index.trails": "Rastro (3 s)", "index.names": "Nombres",
      "index.replayLegend": "Barra: <b style=\"color:#fab219\">|</b> crucial · <b style=\"color:#3987e5\">|</b> apoyo · <b style=\"color:#199e70\">●</b> kill a favor · <b style=\"color:#e66767\">●</b> baja · <b style=\"color:#fab219\">◆</b> spike. Espacio = play, ←/→ = 2 s. Clic en un jugador para seguir su visión.",
      "index.replayNote": "El feed da la posición de cada jugador solo cuando hace algo (disparo, habilidad, kill), cada pocos segundos. Entre esos puntos el movimiento se estima por los pasillos del mapa (zonas donde alguna vez estuvo un jugador) y la visión se corta donde nunca hubo nadie (paredes aproximadas).",
      "index.mapTitle": "Mapa de calor táctico", "index.mapCaption": "Dónde se lanzó la utilidad que generó impacto. La intensidad pondera cada lanzamiento por su puntaje de impacto.", "index.side": "Lado",
      "index.bothSides": "Ambos lados", "index.attack": "Ataque", "index.defense": "Defensa", "index.mapLayers": "Capas del mapa", "index.show": "Mostrar:",
      "index.impactZones": "Zonas de impacto", "index.zoneNames": "Nombres de zonas", "index.spike": "Spike", "index.enemyDeaths": "Dónde cayeron enemigos", "index.teamDeaths": "Dónde murió mi equipo",
      "index.mapCanvas": "Mapa táctico con las habilidades lanzadas", "index.mapLegend": "Leyenda",
      "index.agentPortrait": "Retrato del agente", "index.portraitLegend": ": habilidad lanzada desde ese punto. Aro <b style=\"color:var(--warning)\">amarillo</b> = crucial, <b style=\"color:var(--series-1)\">azul</b> = apoyo (ayudó), gris = neutral, <b style=\"color:var(--neg)\">rojo</b> = costó bajas.",
      "index.numberLegend": "Número = posición en la lista de la derecha. Pasa el cursor en cualquiera de los dos para resaltarla.", "index.aimLegend": "Hacia dónde apuntaba el jugador al lanzarla.",
      "index.heatLegend": "Zonas donde la utilidad generó más impacto (más claro = más impacto).", "index.siteLegend": "Sitios de plant. El texto pequeño es el nombre de cada zona (A Long, Mid Doors…).",
      "index.spikeLegend": "Spike plantada (en mapa completo: una por sitio, ×N = veces que se plantó ahí). Activa arriba los puntos para mostrar dónde cayeron enemigos y dónde murió tu equipo.",
      "index.castTitle": "Habilidades clave", "index.castCaption": "Por qué cada habilidad fue decisiva o ayudó.", "index.listKey": "Clave", "index.listCrucial": "Cruciales", "index.listAll": "Todas", "index.listWorst": "Sin impacto",
      "index.matrixTitle": "Matriz de impacto: habilidad × ronda", "index.matrixBody": "Cada celda suma el impacto de esa habilidad en la ronda. Azul = aportó, rojo = costó (bajas propias en su zona), ★ = crucial, • = apoyo. Clic en una celda para abrir la ronda.",
      "index.negative": "Negativo", "index.positive": "Positivo", "index.costTitle": "Costo vs impacto por habilidad", "index.costCaption": "Créditos gastados en esta partida y cuánto rinde cada habilidad. Impacto/100 = puntos de impacto por cada 100 créditos (solo habilidades compradas).",
      "index.spendTitle": "Gasto en utilidad por ronda", "index.spendBody": "Créditos invertidos en habilidades por el equipo analizado. Bajo cada barra: G = ganada, P = perdida.", "index.spendAria": "Créditos en utilidad por ronda",
      "index.topTitle": "Las que más afectan por ronda", "index.topBody": "Habilidad de mayor impacto del equipo en cada ronda de este mapa.",
      "index.noDataTitle": "No hay datos", "index.noDataBody": "Ejecuta <code>python build_data.py</code> en la carpeta stratVal.", "index.noResults": "Sin resultados.",
      "app.noApiKey": "sin API key", "app.match": "Partida {n}", "app.round": "Ronda {n}", "app.mapFull": "Mapa completo", "app.resultOne": "resultado", "app.resultMany": "resultados",
      "app.criticalSupport": "Cruciales · apoyo", "app.creditsUtility": "Créditos en utilidad", "app.impactPer100": "Impacto / 100 créditos", "app.purchasedAbilities": "habilidades compradas",
      "app.winRateOne": "Win% con ≥1 crucial", "app.withoutCrucial": "sin cruciales: {value}", "app.unusedAtDeath": "Utilidad sin usar al morir", "app.wastedCharges": "cargas desperdiciadas", "app.charges": "cargas",
      "app.score": "Puntaje", "app.totalImpact": "Impacto total", "app.scoreSum": "suma de puntajes", "app.result": "Resultado", "app.won": "Ganada", "app.lost": "Perdida", "app.killsDeaths": "Kills / bajas", "app.spikePlanted": "spike plantada", "app.noPlant": "sin plant",
      "app.perRound": "{value} por ronda", "app.usesUtility": "de {value} usos de utilidad", "app.uses": "de {value} usos", "app.fullLoadout": "loadout {value}", "app.mapRounds": "{value} rondas",
      "app.winTypeElimination": "eliminación", "app.winTypeDefused": "defuse", "app.winTypeExploded": "spike explotó", "app.winTypeTime": "tiempo",
      "app.attack": "Ataque", "app.defense": "Defensa", "app.crucial": "Crucial", "app.support": "Apoyo", "app.neutral": "Neutral", "app.negative": "Costó bajas", "app.setup": "setup (antes de la ronda)", "app.second": "segundo {n}",
      "app.roundAria": "Ronda {n}, {result}, {count} cruciales", "app.wonLower": "ganada", "app.lostLower": "perdida", "app.killsShort": "K/B", "app.utility": "Utilidad", "app.impact": "Impacto", "app.best": "Mejor:",
      "app.killTooltip": "{killer} eliminó a {victim} con {weapon}<br><span class=\"k\">Ronda {round} · segundo {second}</span>", "app.enemyEliminatedHere": "Enemigo eliminado aquí", "app.teamDeathHere": "Aquí murió un jugador de {team}", "app.spikeAt": "Spike plantada en {site}", "app.timeCountOne": "vez", "app.timeCountMany": "veces",
      "app.abilityKinds": "habilidades cruciales y de apoyo", "app.crucialAbilities": "habilidades cruciales", "app.abilities": "habilidades", "app.lowImpactAbilities": "habilidades compradas con menos impacto",
      "app.mapFullCaption": "{map} · mapa completo ({rounds} rondas). Las zonas azules muestran dónde la utilidad de {team} generó impacto; los retratos son solo las {shown} habilidades de más impacto (1 = la mejor) de {count} {what}. Elige una ronda arriba para verlas todas.",
      "app.mapRoundCaption": "{map} · ronda {round} · {count} {what} de {team}. Pasa el cursor sobre un círculo para ver quién la lanzó, cuándo y por qué importó.",
      "app.credits": "créditos", "app.free": "gratis", "app.ultimate": "ultimate", "app.roundsShort": "R{n}", "app.setupShort": "setup", "app.wonShort": "ganada", "app.lostShort": "perdida",
      "app.castCaption": "{scope} · {count} {results} · el número coincide con el del mapa · crucial ≥ {crucial} pts · apoyo ≥ {support} pts", "app.noCasts": "No hay habilidades en esta vista. Prueba «Todas» o selecciona otra ronda.",
      "app.usesTooltip": "{count} uso{plural} · impacto <b>{impact}</b>{crucial}{support}", "app.crucialCount": " · ★ {count} crucial", "app.supportCount": " · • {count} de apoyo",
      "app.ability": "Habilidad", "app.usesLabel": "Usos", "app.creditsLabel": "Créditos", "app.impactLabel": "Impacto", "app.impact100": "Imp./100", "app.crucialLabel": "Cruciales", "app.impactTable": "Impacto",
      "app.costCaptionFull": "Partida completa en {map}", "app.costCaptionRound": "Ronda {round}", "app.costDescription": ": créditos gastados por {team} y rendimiento de cada habilidad. Imp./100 = puntos de impacto por cada 100 créditos (solo habilidades compradas).",
      "app.noAlerts": "Sin alertas en este alcance.", "app.returnFullMap": "Vuelve a «Mapa completo» para ver tendencias.", "app.priorityHigh": "Alta", "app.priorityMedium": "Media", "app.priorityLow": "Baja", "app.priorityStrength": "Fortaleza",
      "app.coachScope": "Alcance: {team} en {map} · {scope}. Devuelve un mapa de calor de enfoque por jugador y mejoras de decisión.", "app.coachEvidence": "El coach usa los puntajes de impacto, costos y las reglas del motor como evidencia. Pulsa «Analizar con Gemini».",
      "app.analyzing": "Analizando…", "app.analysisFailed": "No se pudo obtener el análisis: {error}", "app.heatmapFocus": "Mapa de calor de enfoque", "app.improvePriority": "0 · prioridad de mejora", "app.strength100": "100 · fortaleza",
      "app.whyCrucial": "Por qué fueron cruciales", "app.decisionImprovements": "Mejoras de decisión", "app.now": "Ahora:", "app.better": "Mejor:", "app.expectedImpact": "Impacto esperado:", "app.trainingPlan": "Plan de entrenamiento",
      "app.missingApi": "Falta GEMINI_API_KEY en el entorno del servidor.", "app.genericError": "Ocurrió un error. Inténtalo de nuevo.",
      "reason.kindSmoke": "Humo", "reason.kindWall": "Muro", "reason.kindBlind": "Cegar/aturdir", "reason.kindInfo": "Info", "reason.kindDamage": "Daño", "reason.kindMove": "Movilidad", "reason.kindHeal": "Curación",
      "reason.setup": "Setup antes de la ronda", "reason.abilityKillOne": "{n} kill con la habilidad", "reason.abilityKillMany": "{n} kills con la habilidad", "reason.abilityDamage": "{n} de daño directo",
      "reason.enemiesStoppedOne": "Detuvo a {n} enemigo", "reason.enemiesStoppedMany": "Detuvo a {n} enemigos", "reason.openedOne": "Abrió {n} ángulo (kills en su zona)", "reason.openedMany": "Abrió {n} ángulos (kills en su zona)",
      "reason.containedOne": "Frenó a {n} enemigo sin bajas", "reason.containedMany": "Frenó a {n} enemigos sin bajas", "reason.protectedOne": "Protegió a {n} compañero que recibió daño", "reason.protectedMany": "Protegió a {n} compañeros que recibieron daño",
      "reason.savedLife": "Usada para sobrevivir tras perder a un compañero", "reason.spottedOne": "Detectó a {n} enemigo", "reason.spottedMany": "Detectó a {n} enemigos", "reason.infoKill": "La info terminó en kill", "reason.zoneHeld": "La zona aguantó (no plantaron ahí)",
      "reason.plantDenied": "Plant negado con enemigos en la zona", "reason.plantDelayed": "Retrasó el plant {n}s", "reason.coveredPlant": "Cubrió la entrada al sitio del plant", "reason.cleanEntry": "Entrada limpia: 0 bajas", "reason.ledToPlant": "Llevó al plant",
      "reason.deathOne": "{n} baja propia en su zona", "reason.deathMany": "{n} bajas propias en su zona", "reason.noEffect": "Sin efecto detectado en su zona",
      "model.wastedTitle": "{player}: {ability} sin contacto", "model.wastedDetail": "{credits} créditos en utilidad que no tocó ninguna pelea (10 s / 18 m) en rondas perdidas. Guardarla para la ejecución o el retake.",
      "model.dryTitle": "Entradas secas en ataque ({count})", "model.dryDetail": "La primera baja llegó con menos de 2 habilidades de apoyo en los 8 s previos. Sincronizar flash/smoke antes de pelear el primer ángulo.",
      "model.retakeTitle": "Retakes con poca utilidad ({count})", "model.retakeDetail": "Tras el plant se usaron menos de 3 habilidades. Guardar al menos 2 utilidades por jugador para retake o jugar retake coordinado.",
      "model.unusedTitle": "{player} muere con utilidad sin usar", "model.unusedDetail": "{count} cargas sin lanzar al morir. Usarla antes de exponerse o pasar la info al equipo.",
      "model.reviewTitle": "Revisar compra: {ability} ({player})", "model.reviewDetail": "Rinde {impact} impacto/100 créditos frente a {average} del equipo, con {credits} créditos gastados. Cambiar timing o invertir en otra utilidad.",
      "model.keepTitle": "Mantener: {ability} de {player}", "model.keepDetail": "{crucial} de {uses} usos fueron cruciales ({percent}%). Es la utilidad que más decide rondas: construir jugadas alrededor de ella.",
      "model.ruleCrucial": "Crucial: puntaje >= 30; apoyo (ayudó): 10-30. Cada habilidad tiene zona de efecto (línea de apuntado o radio) y ventana por tipo. Suma kills/daño de la habilidad, kills en su zona, enemigos frenados sin bajas, compañeros protegidos, info que llevó a kill, setup que sostuvo la zona, plant negado/retrasado (DEF), cubrir la entrada al plant/entrada limpia (ATK) y usarla para sobrevivir. Resta bajas propias en su zona.",
      "model.ownTeam": "propio", "model.opponent": "rival",
      "board.title": "Pizarra táctica · stratVal", "board.name": "Pizarra táctica", "board.map": "Mapa", "board.strategyName": "Nombre de la estrategia", "board.savedStrategies": "Estrategias guardadas…", "board.savedStrategiesCount": "Estrategias guardadas ({count})…",
      "board.new": "Nueva", "board.save": "Guardar", "board.deleteSaved": "Borrar guardada", "board.exportTitle": "Descarga la estrategia (fases + análisis) para pasarla al equipo", "board.exportJson": "Exportar JSON",
      "board.importTitle": "Abre un .json que te pasó otro miembro del equipo", "board.importJson": "Importar JSON", "board.exportPng": "Exportar PNG", "board.analysis": "← Análisis", "board.tools": "Herramientas",
      "board.tool": "Herramienta", "board.move": "✥ Mover", "board.moveTitle": "Mover / seleccionar (V)", "board.agent": "● Agente", "board.agentTitle": "Colocar agente (A)",
      "board.ability": "✦ Habilidad", "board.abilityTitle": "Habilidad: clic = área, arrastrar = muro/línea (H)", "board.arrow": "➜ Flecha", "board.arrowTitle": "Flecha de ruta (F)", "board.pen": "✎ Lápiz", "board.penTitle": "Dibujo libre (D)", "board.text": "T Texto", "board.textTitle": "Texto (T)", "board.erase": "⌫ Borrar", "board.eraseTitle": "Borrar al hacer clic (E)",
      "board.team": "Equipo", "board.teamA": "Equipo A", "board.teamB": "Equipo B", "board.agentHeading": "Agente", "board.abilities": "Habilidades del agente", "board.cones": "Conos de visión (cortados por paredes)", "board.labels": "Nombres (jugadores y habilidades)", "board.abilityColors": "Colores de habilidades",
      "board.help": "Habilidad: <b>clic</b> la coloca a tamaño real; <b>arrastra</b> para apuntar muros, flashes y conos. Seleccionada: la <b>rueda</b> la gira (o cambia el radio si es un área). Agente: rueda o <b>Shift</b>+arrastrar gira su vista. Al seleccionar algo aparece una barra para <b>moverlo, editar el texto, girarlo, duplicarlo o borrarlo</b>; doble clic en un texto lo edita y las flechas lo mueven con precisión. <b>C</b> activa/oculta su cono, <b>Supr</b> borra lo seleccionado, <b>Ctrl+Z</b> deshace.",
      "board.canvas": "Pizarra táctica sobre el minimapa", "board.selectedActions": "Acciones del elemento seleccionado", "board.editText": "✎ Editar texto", "board.rotateLeft": "Girar a la izquierda", "board.rotateRight": "Girar a la derecha", "board.vision": "👁 Visión", "board.duplicate": "⧉ Duplicar", "board.delete": "🗑 Borrar", "board.editor": "Editar texto",
      "board.phases": "Fases", "board.phaseTabs": "Fases de la estrategia", "board.addPhaseTitle": "Duplica la fase actual para mover piezas desde ahí", "board.addPhase": "+ Fase", "board.removePhase": "Quitar fase", "board.animate": "▶ Animar fases", "board.stop": "■ Detener",
      "board.phaseHelp": "Cada fase es un momento de la jugada. «+ Fase» copia la actual: mueve los agentes y pulsa «Animar fases» para ver la transición; los agentes caminan por los pasillos del mapa.",
      "board.coach": "Coach IA · Gemini", "board.askCoach": "Analizar esta ronda con Gemini", "board.reanalyze": "Volver a analizar esta ronda", "board.noRound": "Sin ronda vinculada",
      "board.missingData": "Faltan los datos: ejecuta <code>python build_data.py</code>.", "board.noAbilities": "Sin habilidades", "board.editName": "✎ Nombre", "board.dragMove": "Arrastra el elemento a su nuevo lugar (o usa las flechas del teclado).",
      "board.notePlaceholder": "Escribe la nota y pulsa Enter", "board.playerPlaceholder": "Nombre del jugador", "board.phase": "Fase {n}", "board.phaseNamed": "Fase {n}: {name}",
      "board.addTwoPhases": "Agrega al menos 2 fases (botón «+ Fase»).", "board.saveFailed": "No se pudo guardar (almacenamiento del navegador bloqueado o lleno).", "board.confirmDelete": "¿Borrar la estrategia «{name}»?",
      "board.exportBlocked": "El navegador bloqueó la exportación (imágenes externas sin CORS).", "board.fileTooLarge": "Archivo demasiado grande (máx. 3 MB).", "board.imported": "Estrategia «{name}» importada · {count} fases. Pulsa Guardar para conservarla.", "board.importFailed": "No se pudo importar: {error}",
      "board.notStrategy": "No es una estrategia de la pizarra.", "board.askHint": "Pide el análisis de Gemini de esta ronda: verás qué mejorar mientras pruebas alternativas aquí.",
      "board.openRoundHint": "Abre una ronda desde la repetición («Ronda completa → pizarra») para traer sus fases y el análisis de Gemini. Al exportar el JSON, el análisis viaja con la estrategia.",
      "board.analyzing": "Analizando…", "board.gameMissing": "No encontré esa partida en los datos.", "board.analysisFailed": "No se pudo obtener el análisis: {error}",
      "board.adjustments": "Ajustes tácticos", "board.thisRound": " · esta ronda", "board.crucialUtility": "Utilidad que decidió", "board.training": "Para entrenar", "board.scopeRound": "{team} · ronda {round}",
      "board.kindSmoke": "Humo", "board.kindWall": "Muro", "board.kindDamage": "Daño / molotov", "board.kindSlow": "Ralentiza", "board.kindStun": "Aturde / suprime", "board.kindFlash": "Ciega (flash)", "board.kindInfo": "Info / revela", "board.kindTrap": "Trampa / sensor", "board.kindHeal": "Cura / buff", "board.kindMove": "Movilidad", "board.kindOther": "Otra",
      "replay.buy": "Compra", "replay.spike": "Spike", "replay.round": "Ronda", "replay.eliminated": "Eliminado", "replay.won": "ganada", "replay.lost": "perdida", "replay.changeRound": " · elige una ronda arriba para cambiarla", "replay.outcome": "{map} · {result} por {team} ({winType}) · {team} en {side}{change}",
      "replay.follow": "Seguir a {player}", "replay.planted": "Spike plantada ({second}s)", "replay.buyEnd": "Fin de la compra", "replay.deathOne": "{player} elimina a {victim}", "replay.fight": "Pelea: {count} bajas", "replay.roundLabel": "ronda {round}", "replay.player": "Jugador",
      "replay.storageBlocked": "El navegador bloqueó el almacenamiento local.", "replay.start": "Salida (fin de la compra)", "replay.oneDeath": "{killer} elimina a {victim}", "replay.spikeBy": "Spike plantada por {player}", "replay.spikeLabel": "◆ Spike",
      "api.missingKey": "Falta GEMINI_API_KEY en el entorno del servidor.", "api.requestFailed": "Gemini no pudo completar la solicitud: {error}", "api.invalidResponse": "Respuesta de Gemini no válida ({reason}). Vuelve a intentarlo.", "api.unavailable": "No se pudo contactar a Gemini: {error}", "api.requestError": "Gemini respondió con el error {code}: {detail}", "api.invalidSummary": "Resumen vacío o demasiado grande.", "api.invalidJson": "JSON inválido."
    }
  };

  let language = "en";
  try {
    const saved = root.localStorage?.getItem("nasx-language");
    if (saved && messages[saved]) language = saved;
  } catch {}

  function t(key, values = {}) {
    return (messages[language][key] || messages.en[key] || String(key ?? "")).replace(/\{(\w+)\}/g, (_, name) => values[name] ?? "");
  }

  function apply() {
    const doc = root.document;
    if (!doc) return;
    doc.documentElement.lang = language;
    doc.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
    doc.querySelectorAll("[data-i18n-html]").forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); });
    for (const attr of ["title", "aria-label", "placeholder"]) {
      doc.querySelectorAll(`[data-i18n-${attr}]`).forEach((el) => { el.setAttribute(attr, t(el.dataset[`i18n${attr.replace(/-([a-z])/g, (_, c) => c.toUpperCase())}`])); });
    }
    const button = doc.getElementById("languageBtn");
    if (button) {
      button.textContent = language === "en" ? "ES" : "EN";
      button.title = t("language.title");
      button.setAttribute("aria-label", t("language.aria"));
      if (!button.dataset.i18nBound) {
        button.dataset.i18nBound = "true";
        button.addEventListener("click", () => setLanguage(language === "en" ? "es" : "en"));
      }
    }
  }

  function coachError(message) {
    message = String(message ?? "");
    let match = message.match(/No se pudo contactar a Gemini:\s*(.*)/i);
    if (/Falta GEMINI_API_KEY/i.test(message)) return t("api.missingKey");
    if (match) return t("api.unavailable", { error: match[1] });
    match = message.match(/Gemini respondió (\d+):\s*(.*)/i);
    if (match) return t("api.requestError", { code: match[1], detail: match[2] });
    match = message.match(/Respuesta de Gemini no válida \((.*)\)\. Vuelve a intentarlo\./i);
    if (match) return t("api.invalidResponse", { reason: match[1] });
    if (/Resumen vacío o demasiado grande/i.test(message)) return t("api.invalidSummary");
    if (/JSON inválido/i.test(message)) return t("api.invalidJson");
    return message;
  }

  function setLanguage(next) {
    if (!messages[next]) return false;
    language = next;
    try { root.localStorage?.setItem("nasx-language", language); } catch {}
    apply();
    if (root.dispatchEvent && root.CustomEvent) root.dispatchEvent(new root.CustomEvent("languagechange"));
    return true;
  }

  const api = { t, apply, coachError, setLanguage, get language() { return language; }, get locale() { return language === "en" ? "en-US" : "es-MX"; } };
  if (typeof module !== "undefined") module.exports = api;
  else { root.I18n = api; apply(); }
})(typeof window !== "undefined" ? window : globalThis);