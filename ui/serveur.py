#!/usr/bin/env python3
"""Serveur local de l'Atelier IA Code.
- Sert l'interface (fichiers statiques du même dossier)
- Relaie le chat vers Ollama (127.0.0.1:11434) en flux
- Enregistre / charge / exporte les projets dans le dossier projets
Aucune dépendance externe (bibliothèque standard Python 3)."""
import json, os, re, sys, urllib.request, urllib.error
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from urllib.parse import urlparse, parse_qs, unquote

BASE = os.path.dirname(os.path.abspath(__file__))
UI_DIR = os.path.join(BASE, "web")
PROJECTS = os.environ.get("IA_PROJETS", os.path.expanduser("~/Projets"))
OLLAMA = os.environ.get("OLLAMA_URL", "http://127.0.0.1:11434")
PORT = int(os.environ.get("IA_PORT", "8765"))
MODEL_FILE = os.environ.get("IA_MODELE_FICHIER", "/etc/ia-code/modele")

def _inscriptible(d):
    """Vrai si on peut créer le dossier et y écrire un fichier."""
    try:
        os.makedirs(d, exist_ok=True)
        t = os.path.join(d, ".essai-ecriture")
        with open(t, "w") as f:
            f.write("ok")
        os.remove(t)
        return True
    except OSError:
        return False

DOSSIER_DEMANDE = PROJECTS
PERSISTANT = True
def _choisir_dossier():
    """Si le dossier des projets n'est pas accessible en écriture (droits, support en lecture seule),
    on se rabat sur un autre dossier accessible plutôt que d'empêcher l'enregistrement."""
    global PROJECTS, PERSISTANT
    if _inscriptible(PROJECTS):
        return
    home = os.path.expanduser("~")
    for c in (os.path.join(home, ".ia-projets"), os.path.join(home, "Projets-secours"),
              "/tmp/ia-projets-%d" % os.getuid()):
        if c != DOSSIER_DEMANDE and _inscriptible(c):
            sys.stderr.write("[atelier] %s non accessible en écriture, utilisation de %s\n" % (DOSSIER_DEMANDE, c))
            PROJECTS = c
            PERSISTANT = not c.startswith("/tmp/")
            return
_choisir_dossier()

SYSTEM_PROMPT = (
    "Tu es un expert en développement web : HTML, CSS et JavaScript. "
    "Tu aides à créer des applications web, des pages, des jeux et des outils qui fonctionnent dans un navigateur. "
    "Réponds toujours en français, de façon claire et concise. "
    "Quand tu écris du code, donne de préférence un seul fichier HTML complet et autonome "
    "(avec le CSS dans une balise <style> et le JavaScript dans une balise <script>), "
    "placé dans un bloc de code ```html. "
    "N'utilise aucune ressource externe (pas de CDN, pas de police ni d'image en ligne) car l'ordinateur n'a pas Internet : "
    "utilise du SVG, des formes CSS ou des données intégrées si besoin. "
    "Si l'utilisateur te donne son code actuel, tiens-en compte et renvoie la version complète modifiée. "
    "Explique brièvement ce que fait le code après le bloc de code."
)

SAFE = re.compile(r"^[^/\\.][^/\\]{0,80}$")

def safe_name(name):
    name = (name or "").strip()
    if not name or not SAFE.match(name) or name in (".", ".."):
        return None
    return name

def current_model():
    try:
        with open(MODEL_FILE) as f:
            m = f.read().strip()
            if m:
                return m
    except OSError:
        pass
    return os.environ.get("IA_MODELE", "qwen2.5-coder:3b")

class H(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=UI_DIR, **k)

    def log_message(self, fmt, *args):
        sys.stderr.write("[atelier] " + fmt % args + "\n")

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def _json(self, code, obj):
        data = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def _body(self):
        n = int(self.headers.get("Content-Length", "0") or 0)
        return self.rfile.read(n) if n else b""

    def do_GET(self):
        u = urlparse(self.path)
        if u.path == "/api/etat":
            return self.etat()
        if u.path == "/api/projets":
            return self.liste()
        if u.path.startswith("/api/projets/"):
            return self.charger(unquote(u.path[len("/api/projets/"):]))
        if u.path.startswith("/api/export/"):
            return self.exporter(unquote(u.path[len("/api/export/"):]))
        if u.path.startswith("/applis/"):
            return self.appli(unquote(u.path[len("/applis/"):]))
        if u.path == "/":
            self.path = "/index.html"
        return super().do_GET()

    def do_POST(self):
        u = urlparse(self.path)
        if u.path == "/api/chat":
            return self.chat()
        if u.path.startswith("/api/projets/"):
            return self.sauver(unquote(u.path[len("/api/projets/"):]))
        if u.path == "/api/renommer":
            return self.renommer()
        self._json(404, {"erreur": "inconnu"})

    def do_DELETE(self):
        u = urlparse(self.path)
        if u.path.startswith("/api/projets/"):
            name = safe_name(unquote(u.path[len("/api/projets/"):]))
            if not name:
                return self._json(400, {"erreur": "nom invalide"})
            p = os.path.join(PROJECTS, name + ".json")
            if os.path.exists(p):
                os.remove(p)
            return self._json(200, {"ok": True})
        self._json(404, {"erreur": "inconnu"})

    def etat(self):
        info = {"modele": current_model(), "ollama": False, "modeles": [], "projets": PROJECTS,
                "dossier_demande": DOSSIER_DEMANDE, "secours": PROJECTS != DOSSIER_DEMANDE}
        try:
            with urllib.request.urlopen(OLLAMA + "/api/tags", timeout=3) as r:
                tags = json.load(r)
            info["ollama"] = True
            info["modeles"] = [m.get("name") for m in tags.get("models", [])]
            try:
                with urllib.request.urlopen(OLLAMA + "/api/ps", timeout=3) as r2:
                    ps = json.load(r2)
                info["charges"] = [m.get("name") for m in ps.get("models", [])]
            except Exception:
                info["charges"] = []
        except Exception as e:
            info["erreur"] = str(e)
        self._json(200, info)

    def liste(self):
        os.makedirs(PROJECTS, exist_ok=True)
        items = []
        for f in sorted(os.listdir(PROJECTS)):
            if f.endswith(".json"):
                p = os.path.join(PROJECTS, f)
                items.append({"nom": f[:-5], "modifie": int(os.path.getmtime(p))})
        items.sort(key=lambda x: -x["modifie"])
        self._json(200, {"projets": items, "dossier": PROJECTS, "secours": PROJECTS != DOSSIER_DEMANDE})

    def charger(self, raw):
        name = safe_name(raw)
        if not name:
            return self._json(400, {"erreur": "nom invalide"})
        p = os.path.join(PROJECTS, name + ".json")
        if not os.path.exists(p):
            return self._json(404, {"erreur": "projet introuvable"})
        with open(p, encoding="utf-8") as f:
            self._json(200, json.load(f))

    def sauver(self, raw):
        name = safe_name(raw)
        if not name:
            return self._json(400, {"erreur": "nom invalide (pas de / ni de point au début)"})
        try:
            data = json.loads(self._body() or b"{}")
        except ValueError:
            return self._json(400, {"erreur": "JSON invalide"})
        try:
            os.makedirs(PROJECTS, exist_ok=True)
        except OSError:
            _choisir_dossier()
        proj = {"nom": name, "html": data.get("html", ""), "css": data.get("css", ""), "js": data.get("js", "")}
        tmp = os.path.join(PROJECTS, name + ".json.tmp")
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(proj, f, ensure_ascii=False, indent=1)
        try:
            os.replace(tmp, os.path.join(PROJECTS, name + ".json"))
            with open(os.path.join(PROJECTS, name + ".html"), "w", encoding="utf-8") as f:
                f.write(combine(proj))
        except OSError as e:
            return self._json(500, {"erreur": "écriture impossible dans %s : %s" % (PROJECTS, e.strerror or e)})
        self._json(200, {"ok": True, "nom": name, "dossier": PROJECTS, "secours": PROJECTS != DOSSIER_DEMANDE})

    def exporter(self, raw):
        name = safe_name(raw)
        p = os.path.join(PROJECTS, (name or "") + ".json")
        if not name or not os.path.exists(p):
            return self._json(404, {"erreur": "projet introuvable"})
        with open(p, encoding="utf-8") as f:
            data = combine(json.load(f)).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Disposition", 'attachment; filename="%s.html"' % name.replace('"', ""))
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def appli(self, raw):
        """Sert l'application enregistrée comme page web (pour l'ouvrir dans une fenêtre)."""
        name = safe_name(raw[:-5] if raw.endswith(".html") else raw)
        p = os.path.join(PROJECTS, (name or "") + ".json")
        if not name or not os.path.exists(p):
            self.send_error(404, "Application introuvable")
            return
        with open(p, encoding="utf-8") as f:
            html = combine(json.load(f))
        # Échap dans l'application demande à la page principale de fermer la fenêtre.
        pont = ("<scr" + "ipt>document.addEventListener('keydown',function(e){if(e.key==='Escape'){"
                "try{parent.postMessage({iaFermer:true},'*')}catch(x){}}},true);</scr" + "ipt>")
        if re.search(r"</body>", html, re.I):
            html = re.sub(r"</body>", lambda m: pont + m.group(0), html, count=1, flags=re.I)
        else:
            html += pont
        data = html.encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def renommer(self):
        try:
            d = json.loads(self._body() or b"{}")
        except ValueError:
            return self._json(400, {"erreur": "JSON invalide"})
        old, new = safe_name(d.get("ancien")), safe_name(d.get("nouveau"))
        if not old or not new:
            return self._json(400, {"erreur": "nom invalide (pas de / ni de point au début)"})
        src = os.path.join(PROJECTS, old + ".json")
        dst = os.path.join(PROJECTS, new + ".json")
        if not os.path.exists(src):
            return self._json(404, {"erreur": "projet introuvable"})
        if old != new and os.path.exists(dst):
            return self._json(409, {"erreur": "un projet porte déjà ce nom"})
        with open(src, encoding="utf-8") as f:
            proj = json.load(f)
        proj["nom"] = new
        with open(dst, "w", encoding="utf-8") as f:
            json.dump(proj, f, ensure_ascii=False, indent=1)
        with open(os.path.join(PROJECTS, new + ".html"), "w", encoding="utf-8") as f:
            f.write(combine(proj))
        if old != new:
            os.remove(src)
            if os.path.exists(os.path.join(PROJECTS, old + ".html")):
                os.remove(os.path.join(PROJECTS, old + ".html"))
        self._json(200, {"ok": True, "nom": new})

    def chat(self):
        try:
            req = json.loads(self._body() or b"{}")
        except ValueError:
            return self._json(400, {"erreur": "JSON invalide"})
        messages = [{"role": "system", "content": SYSTEM_PROMPT}]
        for m in req.get("messages", [])[-20:]:
            if m.get("role") in ("user", "assistant") and isinstance(m.get("content"), str):
                messages.append({"role": m["role"], "content": m["content"]})
        payload = {
            "model": req.get("modele") or current_model(),
            "messages": messages,
            "stream": True,
            "options": {"temperature": 0.3, "num_ctx": 4096},
            "keep_alive": "30m",
        }
        r = urllib.request.Request(OLLAMA + "/api/chat", data=json.dumps(payload).encode(),
                                   headers={"Content-Type": "application/json"})
        try:
            resp = urllib.request.urlopen(r, timeout=1800)
        except urllib.error.HTTPError as e:
            return self._json(502, {"erreur": "Ollama : " + e.read().decode(errors="replace")})
        except Exception as e:
            return self._json(503, {"erreur": "Ollama indisponible : " + str(e)})
        self.send_response(200)
        self.send_header("Content-Type", "application/x-ndjson; charset=utf-8")
        self.end_headers()
        try:
            for line in resp:
                if line.strip():
                    self.wfile.write(line)
                    self.wfile.flush()
        except (BrokenPipeError, ConnectionResetError):
            pass
        finally:
            resp.close()

def combine(p):
    html = p.get("html", "") or ""
    css = p.get("css", "") or ""
    js = p.get("js", "") or ""
    style = "\n<style>\n" + css + "\n</style>\n" if css.strip() else ""
    script = "\n<script>\n" + js + "\n</script>\n" if js.strip() else ""
    if re.search(r"<html[\s>]", html, re.I):
        out = html
        if style:
            out = re.sub(r"</head>", lambda m: style + m.group(0), out, count=1, flags=re.I) if re.search(r"</head>", out, re.I) else style + out
        if script:
            out = re.sub(r"</body>", lambda m: script + m.group(0), out, count=1, flags=re.I) if re.search(r"</body>", out, re.I) else out + script
        return out
    return ("<!DOCTYPE html>\n<html lang=\"fr\">\n<head>\n<meta charset=\"utf-8\">\n"
            "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>"
            + (p.get("nom") or "Projet") + "</title>" + style + "</head>\n<body>\n" + html + script + "</body>\n</html>\n")

if __name__ == "__main__":
    srv = ThreadingHTTPServer(("127.0.0.1", PORT), H)
    print("Atelier IA Code sur http://127.0.0.1:%d  (projets : %s)" % (PORT, PROJECTS), flush=True)
    srv.serve_forever()
