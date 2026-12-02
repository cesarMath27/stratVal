# nasxDF · Utility Lab

VALORANT **crucial-ability analyzer** for the Sky's The Limit 2026 (Cloud9 x JetBrains) hackathon: round-by-round
impact of every ability (defense: stopped enemies / denied plant; attack: opened angles / led to plant), support
utility, credit cost vs impact, an animated round replay, a tactics board with exportable plans, and a **Gemini** coach.

## Run it (judges)

The GRID data is licensed and is **not** in this repository. Clone it next to this project first:

```
git clone https://github.com/cloud9esports/stl-hackathon-2026-grid-starter.git
git clone <this repo> nasxDF
cd nasxDF
```

**Option A, Docker** (nothing else to install):

```
cp .env.example .env        # optional: put your GEMINI_API_KEY in .env for the AI coach
docker compose up --build   # first start builds data/ from the feeds (a few minutes), then serves
```

**Option B, Python 3.14+** (no dependencies):

```
python build_data.py        # derived data -> data/ (git-ignored)
python server.py            # set GEMINI_API_KEY in the environment to enable the coach
```

Open http://localhost:8787. Everything works without a Gemini key except the AI coach panels.
The UI is available in Spanish and English. The server only listens on localhost, because the license forbids
serving the data publicly.

---


Análisis ronda por ronda de **habilidades cruciales** en VALORANT (datos GRID del hackathon STL 2026),
con coach de IA en **Gemini**.

## Uso

```powershell
# 1) Generar datos (por defecto: todas las series de Cloud9 con suplemento de habilidades)
python build_data.py                    # o: python build_data.py 2843069  /  --team "Sentinels"
# 2) Arrancar (la API key solo vive en el servidor)
$env:GEMINI_API_KEY = "tu-key"          # opcional: $env:GEMINI_MODEL = "gemini-2.5-flash"
python server.py                        # -> http://localhost:8787
```

Requiere Python 3.14+ (zstd en la librería estándar). Sin dependencias. Los datos se leen de
`STL_DATA_DIR` (por defecto `../stl-hackathon-2026-grid-starter`) y lo derivado va a `data/` (ignorado por git).

## Qué hace "crucial" o "de apoyo" a una habilidad

Cada habilidad tiene un **tipo** (humo, muro, cegar/aturdir, info, daño, movilidad, curación) y una **zona de efecto**:
una franja a lo largo de la línea de apuntado (muros, Paranoia, flashes, humos de Omen) o un radio. Se mide lo que pasó
dentro de esa zona durante su ventana (6–18 s según el tipo; los setups previos a la ronda se miden hasta 20 s extra).

| Señal | Puntos |
|---|---|
| Kill / daño directo de la habilidad | +30 / +0.25 por punto |
| Kill del equipo en su zona (enemigo detenido / ángulo abierto) | +14 |
| Enemigos en su zona frenados sin bajas propias (humo, muro, cegar, daño) | +5 c/u (máx 3) |
| Compañeros que recibieron daño en su zona y sobrevivieron | +4 c/u (máx 3) |
| Info: enemigos detectados / la info terminó en kill | +3 c/u / +4 |
| Usada para sobrevivir tras perder a un compañero cerca | +10 |
| DEF: setup cuya zona aguantó / plant negado / plant retrasado | +10 / +6 / +4 |
| ATK: cubrió la entrada al sitio del plant / llevó al plant / entrada limpia | +8 / +6 / +6 |
| Baja propia en su zona | −9 |
| Ronda ganada | ×1.2 |

Niveles: **crucial** ≥ 30 · **apoyo** ≥ 10 · neutral · **costó bajas** < 0. Ajustable en `build_data.py`
(`ABILITIES`, `WINDOW`, `CRUCIAL_SCORE`, `SUPPORT_SCORE`). El costo sale del cambio de `loadoutValue` al lanzarla.

## Pantallas

Serie → partida (mapa) → ronda: KPIs, mapa de calor táctico (posiciones ponderadas por impacto, flechas de
apuntado, kills, bajas, spike), lista de cruciales con el "por qué", matriz habilidad × ronda, costo vs impacto
(impacto por 100 créditos), gasto por ronda, motor de decisiones (reglas) y coach Gemini con mapa de calor de
enfoque por jugador, mejoras de decisión y plan de entrenamiento.

## Tests

```
python tests/test_build.py && node tests/test_model.js && node tests/test_mapgeo.js && node tests/test_i18n.js
```

## Límites conocidos

- El feed no da dónde *cae* una habilidad: se estima con la línea de apuntado o un radio amplio (Brimstone/Astra eligen el punto en el mapa).
- Solo se conocen posiciones cuando hay un evento (disparo, daño, habilidad, kill): un enemigo frenado que no hizo nada no se ve.
- No hay datos de cegados/ralentizados: "detener enemigos" se infiere por kills y daño cercanos.
- Licencia: no subir `data/` ni los feeds. Con Gemini usa un plan que no entrene con tus entradas (requisito de la licencia).

## Repetición de ronda y pizarra táctica

- **Repetición** (tarjeta bajo "Ronda por ronda"): anima a los 10 jugadores con su retrato, conos de visión,
  rastro, habilidades (onda + icono + dirección de lanzamiento, color por nivel), trazos de kill, killfeed,
  reloj de ronda/spike y marcas en la barra de tiempo. Clic en un jugador para seguir solo su visión.
  Enlace directo a un momento: `/#s=2843069&g=0&r=1&t=36`.
- **Pizarra táctica** (`/web/board.html`, botón arriba a la derecha): agentes, habilidades (clic = área,
  arrastrar = muro), flechas, lápiz, texto, conos de visión, fases animadas, guardado en el navegador y PNG.
  "Abrir este momento en la pizarra" copia las posiciones de la repetición.

Límite de los datos: el feed solo da la posición de un jugador cuando hace algo (cada 2-20 s). Entre esos
puntos el movimiento es **estimado**: se enruta (A*) por las celdas donde alguna vez se vio a un jugador en
cualquier serie (`maps[].walk` en `index.json`), y la visión se corta donde nunca hubo nadie (paredes
aproximadas, no la geometría real del mapa).
