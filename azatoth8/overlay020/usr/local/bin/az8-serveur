#!/usr/bin/env python3
"""Serveur local d'Azatoth 8 version 0.2.0 (127.0.0.1:8765).
Bibliothèque standard Python 3 uniquement. Pilote llama-server : un seul modèle chargé à la fois,
choisi par l'utilisateur, aucun changement automatique."""
import json, os, re, sys, shutil, time, datetime, subprocess, threading, urllib.request, urllib.error
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from urllib.parse import urlparse, unquote, parse_qs

VERSION = "Azatoth 8 version 0.2.0"
WEB = "/usr/share/azatoth8/web"
PORT = 8765
LLAMA_PORT = 8080
LLAMA = "http://127.0.0.1:%d" % LLAMA_PORT
LLAMA_BIN = "/opt/azatoth/llama/llama-server"
HOME = os.path.expanduser("~")
PROJ = os.path.join(HOME, "Projets")

def _log(msg):
    sys.stderr.write("[azatoth8] " + time.strftime("%H:%M:%S ") + msg + "\n"); sys.stderr.flush()

def persistant():
    try:
        with open("/proc/mounts") as f:
            for l in f:
                p = l.split()
                if len(p) > 1 and p[1] == "/home/ia/Projets":
                    return True
    except Exception:
        pass
    return os.path.exists("/opt/azatoth/.installe")

MODELES = [
    {"id": "gemma", "nom": "Gemma 3 270M français (discussion)", "fichier": "gemma3-270m-it-french-book-conversation-v1-q8_0.gguf", "ram_min": 900, "ctx": 4096, "type": "chat", "chat": True},
    {"id": "gptfr", "nom": "GPT-fr small (complétion)", "fichier": "gpt-fr-cased-small-Q8_0.gguf", "ram_min": 700, "ctx": 1024, "type": "base", "chat": False},
    {"id": "lfm3", "nom": "LFM3 1.7B heretic (code)", "fichier": "LFM3-1.7B-OPUS55-FRONTEND-CODER-heretic-Q4_K_M.gguf", "ram_min": 2800, "ctx": 4096, "type": "code", "chat": True},
    {"id": "itera", "nom": "IteraCoder 4B v4 Q6 (code)", "fichier": "IteraCoder-4B-v4-Q6_K.gguf", "ram_min": 5600, "ctx": 12000, "type": "code", "chat": True},
    {"id": "qwen4b", "nom": "Qwen3.5 4B Q6_K", "fichier": "Qwen3.5-4B-Q6_K.gguf", "ram_min": 6000, "ctx": 12000, "type": "code", "chat": True, "telechargeable": True,
     "url": "https://huggingface.co/unsloth/Qwen3.5-4B-GGUF/resolve/main/Qwen3.5-4B-Q6_K.gguf", "taille": "3,5 Go"},
    {"id": "qwen7b", "nom": "Qwen2.5-Coder 7B Q4_K_M", "fichier": "qwen2.5-coder-7b-instruct-q4_k_m.gguf", "ram_min": 7000, "ctx": 8192, "type": "code", "chat": True, "telechargeable": True,
     "url": "https://huggingface.co/Qwen/Qwen2.5-Coder-7B-Instruct-GGUF/resolve/main/qwen2.5-coder-7b-instruct-q4_k_m.gguf", "taille": "4,7 Go"},
]
PAR_ID = {m["id"]: m for m in MODELES}

def dossiers_modeles():
    return [p for p in ("/run/initramfs/live/models", "/opt/azatoth/models", os.path.join(PROJ, "Modeles")) if os.path.isdir(p)]

def chemin_modele(m):
    for d in dossiers_modeles():
        f = os.path.join(d, m["fichier"])
        if os.path.isfile(f):
            return f
    return None

def ram_totale_mo():
    try:
        for l in open("/proc/meminfo"):
            if l.startswith("MemTotal:"):
                return int(l.split()[1]) // 1024
    except Exception:
        pass
    return 0

MOTEUR = {"proc": None, "id": None, "etat": "arret", "erreur": "", "accueil": ""}
VERROU = threading.Lock()
TELECH = {}

def sante():
    try:
        with urllib.request.urlopen(LLAMA + "/health", timeout=2) as r:
            return r.status == 200
    except Exception:
        return False

def arreter_moteur():
    p = MOTEUR["proc"]
    if p and p.poll() is None:
        p.terminate()
        try: p.wait(timeout=15)
        except subprocess.TimeoutExpired: p.kill(); p.wait()
    MOTEUR["proc"] = None

def charger(mid):
    m = PAR_ID.get(mid)
    if not m:
        return False, "modèle inconnu"
    with VERROU:
        if MOTEUR["id"] == mid and MOTEUR["proc"] and MOTEUR["proc"].poll() is None and sante():
            return True, "déjà chargé"
        f = chemin_modele(m)
        if not f:
            return False, "fichier introuvable"
        MOTEUR["etat"] = "chargement"
        arreter_moteur()
        t = str(max(1, min(os.cpu_count() or 2, 8)))
        base = [LLAMA_BIN, "-m", f, "-c", str(m["ctx"]), "--host", "127.0.0.1", "--port", str(LLAMA_PORT), "-np", "1", "-t", t, "--no-repack"]
        essais = [base + ["-ctk", "q8_0", "-ctv", "q8_0", "-fa", "on"], base] if m["ctx"] >= 8192 else [base]
        logf = open("/tmp/llama-server.log", "ab")
        env = dict(os.environ, LD_LIBRARY_PATH="/opt/azatoth/llama")
        for cmd in essais:
            t0 = time.time()
            try:
                MOTEUR["proc"] = subprocess.Popen(cmd, stdout=logf, stderr=logf, env=env)
            except OSError as e:
                MOTEUR["etat"] = "erreur"; MOTEUR["erreur"] = str(e)
                return False, str(e)
            MOTEUR["id"] = mid
            while time.time() - t0 < 900:
                if MOTEUR["proc"].poll() is not None:
                    break
                if sante():
                    MOTEUR["etat"] = "pret"; MOTEUR["erreur"] = ""
                    _log("modèle chargé : %s en %.1f s" % (mid, time.time() - t0))
                    return True, "ok"
                time.sleep(0.5)
            else:
                MOTEUR["etat"] = "erreur"; MOTEUR["erreur"] = "délai de chargement dépassé"
                return False, MOTEUR["erreur"]
            _log("échec du lancement de %s, nouvel essai sans cache KV quantifié" % mid)
        MOTEUR["etat"] = "erreur"; MOTEUR["erreur"] = "llama-server s'est arrêté (voir /tmp/llama-server.log)"
        return False, MOTEUR["erreur"]

def llama_complete(prompt, n=48, temp=0.7):
    req = urllib.request.Request(LLAMA + "/completion", data=json.dumps({"prompt": prompt, "n_predict": n, "temperature": temp}).encode(),
                                 headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=600) as r:
        return json.loads(r.read().decode())

ACCUEIL_FIXE = "Bienvenue dans Azatoth 8 ! Je suis ton assistant hors ligne : discute avec moi, ou passe en mode Code pour créer une application."

def demarrage():
    phrase = ACCUEIL_FIXE
    try:
        ok, _ = charger("gptfr")
        if ok:
            r = llama_complete("Bienvenue dans Azatoth ! Aujourd'hui, ", 40, 0.7)
            txt = (r.get("content") or "").strip().replace("\n", " ")
            _log("GPT-fr accueil brut : " + txt)
            with open("/tmp/gptfr-accueil.txt", "w") as f:
                f.write(txt)
    except Exception as e:
        _log("accueil GPT-fr impossible : %s" % e)
    MOTEUR["accueil"] = phrase
    ok, msg = charger("gemma")
    if not ok:
        _log("Gemma non chargé : %s" % msg)

def mem_path():
    return os.path.join(PROJ, ".memoire-ia.txt")

def lire_memoire():
    try:
        return open(mem_path(), encoding="utf-8").read()
    except Exception:
        return ""

def ecrire_memoire(txt):
    txt = txt.strip()
    if len(txt) > 4000:
        txt = txt[-4000:]
    with open(mem_path(), "w", encoding="utf-8") as f:
        f.write(txt)

def retenir(texte):
    m = re.search(r"retiens\s+(?:bien\s+)?que\s+(.+)", texte, re.I | re.S)
    if not m:
        m = re.search(r"(?:souviens-toi|mémorise|memorise|rappelle-toi)\s+(?:que\s+)?(.+)", texte, re.I | re.S)
    if not m:
        return None
    fait = m.group(1).strip()
    ancien = lire_memoire().strip()
    ecrire_memoire((ancien + "\n- " + fait).strip())
    return fait

CODE = {"html": "", "css": "", "js": "", "nom": "", "version": 0}
TEMP = {}

def decouper(texte):
    blocs = re.findall(r"```(?:html|HTML)?\s*\n(.*?)```", texte, re.S)
    src = blocs[0] if blocs else texte
    css = "\n".join(s.strip() for s in re.findall(r"<style[^>]*>(.*?)</style>", src, re.S | re.I))
    js = "\n".join(s.strip() for s in re.findall(r"<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>", src, re.S | re.I))
    html = re.sub(r"<style[^>]*>.*?</style>\s*", "", src, flags=re.S | re.I)
    html = re.sub(r"<script(?![^>]*\bsrc=)[^>]*>.*?</script>\s*", "", html, flags=re.S | re.I)
    return html.strip(), css.strip(), js.strip()

def combiner(p):
    html, css, js = p.get("html", "") or "", p.get("css", "") or "", p.get("js", "") or ""
    style = "\n<style>\n" + css + "\n</style>\n" if css.strip() else ""
    script = "\n<script>\n" + js.replace("</script", "<\\/script") + "\n</script>\n" if js.strip() else ""
    if re.search(r"<html[\s>]", html, re.I):
        out = html
        if style:
            out = re.sub(r"</head>", lambda m: style + "</head>", out, count=1, flags=re.I) if re.search(r"</head>", out, re.I) else style + out
        if script:
            out = re.sub(r"</body>", lambda m: script + "</body>", out, count=1, flags=re.I) if re.search(r"</body>", out, re.I) else out + script
        return out
    return ("<!DOCTYPE html>\n<html lang=\"fr\">\n<head>\n<meta charset=\"utf-8\">\n<title>" + (p.get("nom") or "Application") +
            "</title>" + style + "</head>\n<body>\n" + html + script + "\n</body>\n</html>\n")

def nom_sur(n):
    n = re.sub(r"[^\w \-]", "", (n or "").strip())[:60].strip()
    return n or "Application"

def definir_code(html, css, js, nom=None):
    CODE["html"], CODE["css"], CODE["js"] = html, css, js
    if nom: CODE["nom"] = nom
    CODE["version"] += 1

JOURS = ("lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche")
MOIS = ("", "janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre")

def date_fr():
    n = datetime.datetime.now()
    return "%s %d %s %d, %s" % (JOURS[n.weekday()], n.day, MOIS[n.month], n.year, n.strftime("%H:%M"))

def systeme(mode):
    base = "Date et heure actuelles : " + date_fr() + ". "
    if mode == "code":
        s = ("Tu es un expert en développement web HTML, CSS et JavaScript. Réponds toujours en français. " + base +
             "Réponds avec UN SEUL fichier HTML complet et autonome dans un seul bloc ```html, CSS dans <style> et JavaScript dans <script>. "
             "Aucune ressource externe (pas d'Internet).")
    else:
        s = ("Tu es un assistant amical qui fonctionne hors ligne. Réponds toujours en français, en tutoyant l'utilisateur. " + base +
             "Donne des réponses naturelles, courtes et claires. En mode Discussion, n'écris pas de code.")
    mem = lire_memoire().strip()
    if mem:
        s += "\n\nMémoire (choses que l'utilisateur t'a demandé de retenir) :\n" + mem[:4000]
    if mode == "code":
        code = combiner(CODE) if (CODE["html"] or CODE["css"] or CODE["js"]) else ""
        if code.strip():
            s += "\n\nCode actuel du projet" + (" « %s »" % CODE["nom"] if CODE["nom"] else "") + " :\n```html\n" + code[:24000] + "\n```"
    return s

def approx_tokens(s):
    return len(s) // 3 + 1

def fenetre(messages, budget=8000):
    garde, total = [], 0
    for m in reversed(messages):
        t = approx_tokens(m.get("content", ""))
        if total + t > budget and garde:
            break
        garde.append(m); total += t
    return list(reversed(garde))

def xenv():
    e = dict(os.environ)
    e.setdefault("DISPLAY", ":0")
    return e

def presse_lire():
    try:
        return subprocess.run(["xclip", "-o", "-selection", "clipboard"], capture_output=True, env=xenv(), timeout=3).stdout.decode("utf-8", "replace")
    except Exception:
        return ""

def presse_ecrire(txt):
    try:
        p = subprocess.Popen(["xclip", "-selection", "clipboard"], stdin=subprocess.PIPE, env=xenv())
        p.communicate(txt.encode("utf-8"), timeout=3)
        return True
    except Exception:
        return False

def dossiers():
    for d in (PROJ, os.path.join(PROJ, "Documents"), os.path.join(PROJ, "Exports"), os.path.join(PROJ, "Corbeille"),
              os.path.join(HOME, "Téléchargements")):
        os.makedirs(d, exist_ok=True)

class H(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=WEB, **k)

    def log_message(self, fmt, *args):
        pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def _json(self, code, obj):
        data = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def _body(self):
        n = int(self.headers.get("Content-Length", "0") or 0)
        return self.rfile.read(n) if n else b""

    def _jsonbody(self):
        try:
            return json.loads(self._body().decode("utf-8") or "{}")
        except Exception:
            return {}

    def _fichier(self, chemin):
        try:
            data = open(chemin, "rb").read()
        except Exception:
            self.send_error(404); return
        ext = os.path.splitext(chemin)[1].lower()
        ct = {".html": "text/html; charset=utf-8", ".htm": "text/html; charset=utf-8", ".css": "text/css", ".js": "application/javascript",
              ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".svg": "image/svg+xml",
              ".txt": "text/plain; charset=utf-8", ".json": "application/json"}.get(ext, "application/octet-stream")
        self.send_response(200)
        self.send_header("Content-Type", ct)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        u = urlparse(self.path)
        q = parse_qs(u.query)
        p = u.path
        if p == "/":
            self.path = "/index.html"
        elif p == "/api/etat":
            ram = ram_totale_mo()
            mods = []
            for m in MODELES:
                f = chemin_modele(m)
                mods.append({"id": m["id"], "nom": m["nom"], "present": bool(f), "ram_min": m["ram_min"],
                             "trop_gros": ram < m["ram_min"], "telechargeable": bool(m.get("telechargeable")),
                             "taille": m.get("taille", ""), "type": m["type"],
                             "mo": (os.path.getsize(f) // (1024 * 1024)) if f else 0})
            return self._json(200, {"version": VERSION, "modele": MOTEUR["id"], "etat": MOTEUR["etat"], "erreur": MOTEUR["erreur"],
                                    "modeles": mods, "ram_mo": ram, "accueil": MOTEUR["accueil"], "persistant": persistant(),
                                    "telechargements": TELECH})
        elif p in ("/api/code", "/api/testeur"):
            return self._json(200, CODE)
        elif p == "/api/memoire":
            t = lire_memoire()
            return self._json(200, {"texte": t, "jetons": approx_tokens(t), "persistant": persistant()})
        elif p == "/api/presse":
            return self._json(200, {"texte": presse_lire()})
        elif p == "/api/projets":
            noms = sorted(os.path.splitext(f)[0] for f in os.listdir(PROJ) if f.endswith(".html")) if os.path.isdir(PROJ) else []
            return self._json(200, {"projets": noms, "dossier": PROJ})
        elif p.startswith("/api/projets/"):
            n = nom_sur(unquote(p[len("/api/projets/"):]))
            f = os.path.join(PROJ, n + ".html")
            if not os.path.isfile(f):
                return self._json(404, {"erreur": "introuvable"})
            h, c, j = decouper(open(f, encoding="utf-8", errors="replace").read())
            definir_code(h, c, j, n)
            return self._json(200, CODE)
        elif p.startswith("/fichier/"):
            chemin = unquote(p[len("/fichier"):])
            if os.path.isdir(chemin):
                chemin = os.path.join(chemin, "index.html")
            return self._fichier(chemin)
        elif p == "/api/lister":
            d = q.get("dossier", [PROJ])[0]
            try:
                els = sorted(os.listdir(d))
            except Exception:
                els = []
            return self._json(200, {"dossier": d, "elements": [{"nom": e, "dossier": os.path.isdir(os.path.join(d, e))} for e in els if not e.startswith(".")],
                                    "parent": os.path.dirname(d.rstrip("/")) or "/"})
        elif p == "/api/temporaires":
            return self._json(200, {"temporaires": list(TEMP.values())})
        return super().do_GET()

    def do_POST(self):
        u = urlparse(self.path)
        p = u.path
        if p == "/api/chat":
            return self.chat()
        b = self._jsonbody()
        if p == "/api/modele":
            mid = b.get("id")
            m = PAR_ID.get(mid)
            if not m:
                return self._json(400, {"ok": False, "erreur": "modèle inconnu"})
            if ram_totale_mo() < m["ram_min"]:
                return self._json(400, {"ok": False, "erreur": "mémoire insuffisante pour ce modèle"})
            threading.Thread(target=lambda: charger(mid), daemon=True).start()
            return self._json(200, {"ok": True})
        if p == "/api/code":
            definir_code(b.get("html", ""), b.get("css", ""), b.get("js", ""), b.get("nom"))
            return self._json(200, {"ok": True, "version": CODE["version"]})
        if p == "/api/memoire":
            ecrire_memoire(b.get("texte", ""))
            return self._json(200, {"ok": True, "persistant": persistant()})
        if p == "/api/presse":
            return self._json(200, {"ok": presse_ecrire(b.get("texte", ""))})
        if p == "/api/sauver":
            n = nom_sur(b.get("nom") or CODE["nom"])
            definir_code(b.get("html", CODE["html"]), b.get("css", CODE["css"]), b.get("js", CODE["js"]), n)
            with open(os.path.join(PROJ, n + ".html"), "w", encoding="utf-8") as f:
                f.write(combiner(CODE))
            return self._json(200, {"ok": True, "nom": n})
        if p == "/api/exporter":
            n = nom_sur(b.get("nom") or CODE["nom"])
            contenu = combiner({"html": b.get("html", CODE["html"]), "css": b.get("css", CODE["css"]), "js": b.get("js", CODE["js"]), "nom": n})
            faits = []
            for d in (os.path.join(PROJ, "Exports"), os.path.join(HOME, "Téléchargements")):
                os.makedirs(d, exist_ok=True)
                with open(os.path.join(d, n + ".html"), "w", encoding="utf-8") as f:
                    f.write(contenu)
                faits.append(os.path.join(d, n + ".html"))
            return self._json(200, {"ok": True, "fichiers": faits})
        if p == "/api/temporaire/proposer":
            if "texte" in b:
                h, c, j = decouper(b.get("texte", ""))
            else:
                h, c, j = b.get("html", ""), b.get("css", ""), b.get("js", "")
            tid = str(int(time.time() * 1000))
            TEMP[tid] = {"id": tid, "nom": nom_sur(b.get("nom") or CODE["nom"]), "html": h, "css": c, "js": j}
            return self._json(200, {"ok": True, "id": tid, "temp": TEMP[tid]})
        if p == "/api/temporaire/valider":
            t = TEMP.pop(b.get("id", ""), None)
            if not t:
                return self._json(404, {"ok": False})
            definir_code(t["html"], t["css"], t["js"], t["nom"])
            return self._json(200, {"ok": True, "code": CODE})
        if p == "/api/temporaire/refuser":
            TEMP.pop(b.get("id", ""), None)
            return self._json(200, {"ok": True})
        if p == "/api/alimentation":
            cmd = {"poweroff": ["sudo", "-n", "poweroff"], "reboot": ["sudo", "-n", "reboot"]}.get(b.get("action"))
            if not cmd:
                return self._json(400, {"ok": False})
            subprocess.Popen(cmd)
            return self._json(200, {"ok": True})
        if p == "/api/ouvrir":
            quoi = b.get("quoi")
            cmds = {
                "code": ["/usr/local/bin/az8-fenetre", "code"],
                "testeur": ["/usr/local/bin/az8-fenetre", "testeur"],
                "navigateur": ["/usr/local/bin/az8-fenetre", "navigateur"],
                "lecteur": ["/usr/local/bin/az8-fenetre", "lecteur"],
                "copyq": ["copyq", "show"],
                "xterm": ["xterm"],
            }
            c = cmds.get(quoi)
            if c and quoi in ("lecteur", "navigateur") and b.get("fichier"):
                c = c + [b["fichier"]]
            if not c:
                return self._json(400, {"ok": False})
            subprocess.Popen(c, env=xenv(), start_new_session=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            return self._json(200, {"ok": True})
        if p == "/api/telecharger":
            mid = b.get("id")
            m = PAR_ID.get(mid)
            if not m or not m.get("url"):
                return self._json(400, {"ok": False, "erreur": "modèle non téléchargeable"})
            if not persistant():
                return self._json(400, {"ok": False, "erreur": "Il faut une persistance (partition AZATOTH_DATA) ou un système installé pour garder le modèle."})
            if TELECH.get(mid, {}).get("etat") == "en cours":
                return self._json(200, {"ok": True})
            def dl():
                d = os.path.join(PROJ, "Modeles"); os.makedirs(d, exist_ok=True)
                dest = os.path.join(d, m["fichier"])
                TELECH[mid] = {"etat": "en cours"}
                r = subprocess.run(["curl", "-L", "--fail", "-s", "-o", dest + ".part", m["url"]])
                if r.returncode == 0:
                    os.replace(dest + ".part", dest); TELECH[mid] = {"etat": "terminé"}
                else:
                    TELECH[mid] = {"etat": "erreur", "code": r.returncode}
            threading.Thread(target=dl, daemon=True).start()
            return self._json(200, {"ok": True})
        return self._json(404, {"erreur": "inconnu"})

    def _ligne(self, obj):
        self.wfile.write((json.dumps(obj, ensure_ascii=False) + "\n").encode("utf-8"))
        self.wfile.flush()

    def chat(self):
        b = self._jsonbody()
        messages = b.get("messages", [])
        mode = b.get("mode", "discussion")
        self.send_response(200)
        self.send_header("Content-Type", "application/x-ndjson; charset=utf-8")
        self.end_headers()
        try:
            dernier = messages[-1]["content"] if messages else ""
            fait = retenir(dernier) if dernier else None
            if fait:
                self._ligne({"delta": "C'est retenu : " + fait})
                self._ligne({"done": True})
                return
            if MOTEUR["etat"] != "pret" or not sante():
                self._ligne({"error": "Le modèle n'est pas encore prêt (" + MOTEUR["etat"] + "). Réessaie dans un instant."})
                return
            sys_p = systeme(mode)
            hist = fenetre([{"role": m.get("role", "user"), "content": m.get("content", "")} for m in messages])
            m = PAR_ID.get(MOTEUR["id"], {})
            if m.get("chat", True):
                corps = {"messages": [{"role": "system", "content": sys_p}] + hist, "stream": True, "temperature": 0.7}
                url = LLAMA + "/v1/chat/completions"
            else:
                texte = "\n".join(x["content"] for x in hist[-1:])
                corps = {"prompt": texte, "stream": True, "temperature": 0.7}
                url = LLAMA + "/completion"
            req = urllib.request.Request(url, data=json.dumps(corps).encode(), headers={"Content-Type": "application/json"})
            total = ""
            with urllib.request.urlopen(req, timeout=1800) as r:
                for brut in r:
                    l = brut.decode("utf-8", "replace").strip()
                    if not l.startswith("data:"):
                        continue
                    d = l[5:].strip()
                    if d == "[DONE]":
                        break
                    try:
                        j = json.loads(d)
                    except Exception:
                        continue
                    if "choices" in j:
                        ch = j["choices"][0]
                        delta = (ch.get("delta") or {}).get("content") or ""
                        fin = ch.get("finish_reason")
                    else:
                        delta = j.get("content", "")
                        fin = "stop" if j.get("stop") else None
                    if delta:
                        total += delta
                        self._ligne({"delta": delta})
                    if fin:
                        break
            if mode == "code" and "<" in total:
                h, c, j = decouper(total)
                tid = str(int(time.time() * 1000))
                TEMP[tid] = {"id": tid, "nom": CODE["nom"] or "Application", "html": h, "css": c, "js": j}
                self._ligne({"temporaire": tid, "temp": TEMP[tid]})
            self._ligne({"done": True})
        except (BrokenPipeError, ConnectionResetError):
            pass
        except Exception as e:
            try: self._ligne({"error": "Erreur : " + str(e)})
            except Exception: pass

if __name__ == "__main__":
    dossiers()
    if "--sans-moteur" not in sys.argv:
        threading.Thread(target=demarrage, daemon=True).start()
    srv = ThreadingHTTPServer(("127.0.0.1", PORT), H)
    _log(VERSION + " serveur sur http://127.0.0.1:%d" % PORT)
    srv.serve_forever()
