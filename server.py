"""stratVal Utility Lab: static server + Gemini coach proxy (stdlib only).

  set GEMINI_API_KEY=...        (PowerShell: $env:GEMINI_API_KEY="...")
  python server.py              -> http://localhost:8787

The API key stays on the server; the browser only talks to /api/coach.
"""
import base64, hmac, json, os, pathlib, urllib.request, urllib.error
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler

HERE = pathlib.Path(__file__).parent
PORT = int(os.environ.get("PORT", "8787"))
MODEL = os.environ.get("GEMINI_MODEL", "gemini-2.5-flash")
# Set when sharing through a tunnel: the data may only be shown to judges, never publicly (license 3a/4b).
DEMO_PASSWORD = os.environ.get("DEMO_PASSWORD", "")
MAX_BODY = 400_000  # bytes; the client sends an aggregated summary, never raw feeds

COACH_PROMPT = """Eres un analista/coach profesional de VALORANT. Recibes un resumen JSON del uso de habilidades
de un equipo (scope: serie, partida/mapa o ronda). Cada lanzamiento ya trae un "score" de impacto calculado:
- En DEFENSA una habilidad es crucial si detuvo/bloqueó enemigos (muertes enemigas cerca, enemigos frenados,
  plant negado o retrasado).
- En ATAQUE es crucial si permitió cubrir ángulos y entrar con las menores bajas (kills cerca, pocas muertes
  propias, llevó al plant).
- "apoyo" (score 10-30) son habilidades menores que igual ayudaron: frenaron enemigos sin bajas, protegieron
  compañeros, dieron info, sostuvieron una zona desde el setup o sirvieron para sobrevivir. Reconócelas también.
Incluye también costos en créditos, eficiencia (impacto por 100 créditos), utilidad sin usar al morir y
recomendaciones de un motor de reglas local. Úsalos como evidencia; no inventes datos que no estén.

Responde SOLO con JSON válido con esta forma exacta:
{
 "resumen": "3-4 frases: qué decidió las rondas y cuál es el foco principal",
 "habilidadesCruciales": [{"habilidad": "", "jugador": "", "ronda": 0, "porque": ""}],
 "mapaCalor": {
   "filas": ["nombres de jugadores del equipo"],
   "columnas": ["Timing", "Coordinación", "Economía", "Posicionamiento", "Post-plant/Retake"],
   "valores": [[0]],
   "nota": "cómo leer el mapa (100 = fortaleza, 0 = prioridad de mejora)"
 },
 "mejorasDecision": [{"ronda": 0, "situacion": "", "decisionActual": "", "mejora": "",
                      "impactoEsperado": "", "prioridad": "alta|media|baja"}],
 "planEntrenamiento": ["ejercicios concretos y medibles para la próxima sesión"]
}
"valores" debe tener una fila por jugador y una columna por elemento de "columnas", enteros 0-100.
Máximo 5 habilidadesCruciales, 6 mejorasDecision y 5 puntos de planEntrenamiento.

DATOS:
"""


def ask_gemini(summary):
    key = os.environ.get("GEMINI_API_KEY")
    if not key:
        return 503, {"error": "Falta GEMINI_API_KEY en el entorno del servidor."}
    language = "Spanish" if isinstance(summary, dict) and summary.get("language") == "es" else "English"
    body = {
        "contents": [{"role": "user", "parts": [{"text": COACH_PROMPT + f"\nWrite all user-facing string values in {language}. Keep the exact JSON keys and enum values shown above.\n\n" + json.dumps(summary, ensure_ascii=False)}]}],
        "generationConfig": {"temperature": 0.4, "responseMimeType": "application/json", "maxOutputTokens": 16384},
    }
    req = urllib.request.Request(
        f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent",
        data=json.dumps(body).encode(), method="POST",
        headers={"Content-Type": "application/json", "x-goog-api-key": key})
    reason = "?"
    for _ in range(2):  # Gemini occasionally returns truncated/garbled JSON: one retry fixes it
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                resp = json.load(r)
        except urllib.error.HTTPError as e:
            return 502, {"error": f"Gemini respondió {e.code}: {e.read().decode(errors='replace')[:400]}"}
        except (urllib.error.URLError, TimeoutError) as e:
            return 502, {"error": f"No se pudo contactar a Gemini: {e}"}
        parsed, reason = parse_reply(resp)
        if parsed is not None:
            return 200, parsed
    return 502, {"error": f"Respuesta de Gemini no válida ({reason}). Vuelve a intentarlo."}


def parse_reply(resp):
    """-> (dict, None) or (None, reason). Skips thought parts, tolerates ```json fences and stray text."""
    cand = (resp.get("candidates") or [{}])[0]
    finish = cand.get("finishReason", "sin candidato")
    text = "".join(p.get("text", "") for p in (cand.get("content") or {}).get("parts", []) if not p.get("thought"))
    start, end = text.find("{"), text.rfind("}")
    if start < 0 or end <= start:
        return None, f"sin JSON, finishReason={finish}"
    try:
        obj = json.loads(text[start:end + 1])
    except json.JSONDecodeError:
        return None, f"JSON incompleto, finishReason={finish}"
    return (obj, None) if isinstance(obj, dict) else (None, "JSON no es un objeto")


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=str(HERE), **kw)

    def authorized(self):
        """HTTP Basic auth (any username) when DEMO_PASSWORD is set; sends the 401 itself."""
        if not DEMO_PASSWORD:
            return True
        try:
            scheme, _, token = (self.headers.get("Authorization") or "").partition(" ")
            password = base64.b64decode(token).decode().partition(":")[2] if scheme.lower() == "basic" else ""
        except ValueError:
            password = ""
        if hmac.compare_digest(password.encode(), DEMO_PASSWORD.encode()):
            return True
        self.send_response(401)
        self.send_header("WWW-Authenticate", 'Basic realm="stratVal (judges only)", charset="UTF-8"')
        self.send_header("Content-Length", "0")
        self.end_headers()
        return False

    def servable(self):
        """True only for files really inside web/ or data/ (blocks ../ and %2e%2e escapes, e.g. to .env)."""
        try:
            target = pathlib.Path(self.translate_path(self.path)).resolve()
            return target.is_file() and any(target.is_relative_to((HERE / d).resolve()) for d in ("web", "data"))
        except (OSError, ValueError):
            return False

    def do_HEAD(self):
        if not self.authorized():
            return
        if not self.servable():
            return self.send_error(404)
        super().do_HEAD()

    def do_GET(self):
        if not self.authorized():
            return
        if self.path in ("/", ""):
            self.path = "/web/index.html"
        elif self.path == "/api/status":
            return self.send_json(200, {"gemini": bool(os.environ.get("GEMINI_API_KEY")), "model": MODEL})
        if not self.servable():
            return self.send_error(404)
        super().do_GET()

    def do_POST(self):
        if not self.authorized():
            return
        if self.path != "/api/coach":
            return self.send_error(404)
        n = int(self.headers.get("Content-Length") or 0)
        if n <= 0 or n > MAX_BODY:
            return self.send_json(413, {"error": "Resumen vacío o demasiado grande."})
        try:
            summary = json.loads(self.rfile.read(n))
        except json.JSONDecodeError:
            return self.send_json(400, {"error": "JSON inválido."})
        self.send_json(*ask_gemini(summary))

    def end_headers(self):
        if self.path.startswith("/web/"):
            self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def send_json(self, code, obj):
        data = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


if __name__ == "__main__":
    # Bind to localhost only: the data is licensed and must not be served publicly.
    print(f"stratVal Utility Lab -> http://localhost:{PORT}  (Gemini: {'on' if os.environ.get('GEMINI_API_KEY') else 'off'}, {MODEL}, password: {'on' if DEMO_PASSWORD else 'off'})")
    # HOST=0.0.0.0 only inside Docker, whose port is published on 127.0.0.1 only (docker-compose.yml).
    ThreadingHTTPServer((os.environ.get("HOST", "127.0.0.1"), PORT), Handler).serve_forever()
