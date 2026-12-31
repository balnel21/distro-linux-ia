#!/usr/bin/env python3
"""Serveur local de l'Atelier IA Code.
- Sert l'interface (fichiers statiques du même dossier)
- Relaie le chat vers Ollama (127.0.0.1:11434) en flux
- Enregistre / charge / exporte les projets dans le dossier projets
Aucune dépendance externe (bibliothèque standard Python 3)."""
import json, os, re, sys, shutil, time, subprocess, threading, urllib.request, urllib.error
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


# ---------------------------------------------------------------------------
# v0.1.2 : documents du traitement de texte, corbeille, épinglage, clavier
# Tout est rangé dans le dossier des projets, donc conservé par la persistance.
# ---------------------------------------------------------------------------
DISPOSITIONS = ("fr", "us", "es")

def _dossier(nom):
    d = os.path.join(PROJECTS, nom)
    os.makedirs(d, exist_ok=True)
    return d

def _lire_json(p, defaut):
    try:
        with open(p, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return defaut

def _ecrire_json(p, obj):
    tmp = p + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=1)
    os.replace(tmp, p)

def reglages():
    return _lire_json(os.path.join(PROJECTS, ".reglages.json"), {})

def maj_reglages(**kw):
    r = reglages(); r.update(kw)
    _ecrire_json(os.path.join(PROJECTS, ".reglages.json"), r)
    return r

def noms_applis():
    try:
        return sorted(f[:-5] for f in os.listdir(PROJECTS) if f.endswith(".json") and not f.startswith("."))
    except OSError:
        return []

def liste_documents():
    d = _dossier("Documents")
    out = []
    for f in os.listdir(d):
        if f.endswith(".json"):
            p = os.path.join(d, f)
            out.append({"nom": f[:-5], "modifie": int(os.path.getmtime(p))})
    out.sort(key=lambda x: x["nom"].lower())
    return out

def liste_corbeille():
    d = _dossier("Corbeille")
    out = []
    for f in os.listdir(d):
        if f.endswith(".meta.json"):
            m = _lire_json(os.path.join(d, f), None)
            if m:
                m["id"] = f[:-10]
                out.append(m)
    out.sort(key=lambda x: -x.get("supprime", 0))
    return out

def mettre_corbeille(typ, nom):
    """Déplace une application ou un document dans la corbeille."""
    d = _dossier("Corbeille")
    ident = "%d-%s-%s" % (int(time.time() * 1000), typ, re.sub(r"[^\w-]", "_", nom))
    dest = os.path.join(d, ident)
    os.makedirs(dest, exist_ok=True)
    if typ == "appli":
        srcs = [os.path.join(PROJECTS, nom + ".json"), os.path.join(PROJECTS, nom + ".html")]
    else:
        srcs = [os.path.join(_dossier("Documents"), nom + ".json")]
    if not os.path.exists(srcs[0]):
        shutil.rmtree(dest, ignore_errors=True)
        return False
    for s in srcs:
        if os.path.exists(s):
            shutil.move(s, os.path.join(dest, os.path.basename(s)))
    _ecrire_json(os.path.join(d, ident + ".meta.json"),
                 {"type": typ, "nom": nom, "supprime": int(time.time())})
    return True

def restaurer(ident):
    if not ident or "/" in ident or "\\" in ident or ident.startswith("."):
        return None, "identifiant invalide"
    d = _dossier("Corbeille")
    meta = _lire_json(os.path.join(d, ident + ".meta.json"), None)
    src = os.path.join(d, ident)
    if not meta or not os.path.isdir(src):
        return None, "élément introuvable"
    typ, nom = meta["type"], meta["nom"]
    base = PROJECTS if typ == "appli" else _dossier("Documents")
    cible = nom
    n = 1
    while os.path.exists(os.path.join(base, cible + ".json")):
        n += 1
        cible = "%s (restauré%s)" % (nom, "" if n == 2 else " %d" % (n - 1))
    for f in os.listdir(src):
        ext = os.path.splitext(f)[1]
        shutil.move(os.path.join(src, f), os.path.join(base, cible + ext))
    if typ == "appli" and cible != nom:
        p = os.path.join(base, cible + ".json")
        j = _lire_json(p, None)
        if j is not None:
            j["nom"] = cible; _ecrire_json(p, j)
    shutil.rmtree(src, ignore_errors=True)
    os.remove(os.path.join(d, ident + ".meta.json"))
    return {"type": typ, "nom": cible}, None

def _xenv():
    env = dict(os.environ)
    env.setdefault("DISPLAY", ":0")
    if not env.get("DISPLAY"):
        env["DISPLAY"] = ":0"
    if "XAUTHORITY" not in env:
        xa = os.path.join(os.path.expanduser("~"), ".Xauthority")
        if os.path.exists(xa):
            env["XAUTHORITY"] = xa
    return env

def appliquer_clavier(dispo):
    """Place la disposition choisie en premier, garde les trois pour Alt+Maj."""
    ordre = [dispo] + [x for x in DISPOSITIONS if x != dispo]
    try:
        r = subprocess.run(["setxkbmap", "-layout", ",".join(ordre), "-option",
                            "-option", "grp:alt_shift_toggle"],
                           env=_xenv(), capture_output=True, text=True, timeout=10)
        return r.returncode == 0, (r.stderr or "").strip()
    except Exception as e:
        return False, str(e)

def clavier_actuel():
    try:
        r = subprocess.run(["setxkbmap", "-query"], env=_xenv(), capture_output=True, text=True, timeout=10)
        info = {}
        for l in r.stdout.splitlines():
            if ":" in l:
                k, v = l.split(":", 1); info[k.strip()] = v.strip()
        return info
    except Exception as e:
        return {"erreur": str(e)}

def _appliquer_au_demarrage():
    dispo = reglages().get("clavier", "fr")
    if dispo not in DISPOSITIONS:
        dispo = "fr"
    for i in range(60):
        ok, _ = appliquer_clavier(dispo)
        if ok:
            return
        time.sleep(3)
threading.Thread(target=_appliquer_au_demarrage, daemon=True).start()

PONT_APPLI = (
    "<scr" + "ipt>(function(){var P=function(m){try{parent.postMessage(m,'*')}catch(x){}}};"
    "function champ(t){return t&&(t.tagName==='TEXTAREA'||(t.tagName==='INPUT'&&/^(text|search|url|tel|password|email|number)?$/i.test(t.type||'')))}"
    "function sel(){var a=document.activeElement;if(champ(a)&&a.selectionStart!=null){return a.value.substring(a.selectionStart,a.selectionEnd)}return String(window.getSelection())}"
    "function inserer(txt,couper){var a=document.activeElement;"
    "if(champ(a)&&a.selectionStart!=null){var s=a.selectionStart,e=a.selectionEnd;a.value=a.value.substring(0,s)+txt+a.value.substring(e);a.selectionStart=a.selectionEnd=s+txt.length;a.dispatchEvent(new Event('input',{bubbles:true}));return}"
    "if(a&&a.isContentEditable){document.execCommand('insertText',false,txt);return}"
    "try{document.execCommand('insertText',false,txt)}catch(x){}}"
    "function couperSel(){var a=document.activeElement;if(champ(a)&&a.selectionStart!=null){var s=a.selectionStart,e=a.selectionEnd;a.value=a.value.substring(0,s)+a.value.substring(e);a.selectionStart=a.selectionEnd=s;a.dispatchEvent(new Event('input',{bubbles:true}));return}try{document.execCommand('delete')}catch(x){}}"
    "document.addEventListener('keydown',function(e){if(e.key==='Escape'){P({iaFermer:true})}"
    "if((e.ctrlKey||e.metaKey)&&!e.altKey){var k=e.key.toLowerCase();"
    "if(k==='c'||k==='x'){var t=sel();if(t){P({iaPresse:t});if(k==='x')couperSel()}e.preventDefault()}"
    "else if(k==='v'){e.preventDefault();P({iaColler:true})}"
    "else if(k==='w'||k==='q'){e.preventDefault()}}},true);"
    "document.addEventListener('copy',function(e){var t=sel();if(t){P({iaPresse:t});try{e.clipboardData.setData('text/plain',t);e.preventDefault()}catch(x){}}},true);"
    "document.addEventListener('cut',function(e){var t=sel();if(t){P({iaPresse:t});try{e.clipboardData.setData('text/plain',t);e.preventDefault()}catch(x){}couperSel()}},true);"
    "document.addEventListener('paste',function(e){try{var t=e.clipboardData.getData('text/plain');if(t){P({iaPresse:t})}}catch(x){}},true);"
    "document.addEventListener('contextmenu',function(e){e.preventDefault();var a=document.activeElement;P({iaMenu:{x:e.clientX,y:e.clientY,sel:sel(),editable:champ(a)||!!(a&&a.isContentEditable)||!!document.designMode}}) },true);"
    "window.addEventListener('message',function(e){var d=e.data||{};if(typeof d.iaInserer==='string'){inserer(d.iaInserer)}if(d.iaCouper){var t=sel();P({iaPresse:t});couperSel()}if(d.iaCopier){P({iaPresse:sel()})}if(d.iaFocus){try{window.focus()}catch(x){}}});"
    "document.addEventListener('mousedown',function(){P({iaActif:true})},true);"
    "})();</scr" + "ipt>")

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
        if u.path == "/api/bureau":
            return self.bureau()
        if u.path == "/api/documents":
            return self._json(200, {"documents": liste_documents()})
        if u.path.startswith("/api/documents/"):
            return self.doc_charger(unquote(u.path[len("/api/documents/"):]))
        if u.path == "/api/corbeille":
            return self._json(200, {"corbeille": liste_corbeille()})
        if u.path == "/api/clavier":
            return self._json(200, {"disposition": reglages().get("clavier", "fr"), "xkb": clavier_actuel(), "choix": list(DISPOSITIONS)})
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
        if u.path.startswith("/api/documents/"):
            return self.doc_sauver(unquote(u.path[len("/api/documents/"):]))
        if u.path == "/api/epingler":
            return self.epingler()
        if u.path == "/api/corbeille/restaurer":
            return self.corbeille_restaurer()
        if u.path == "/api/corbeille/vider":
            shutil.rmtree(os.path.join(PROJECTS, "Corbeille"), ignore_errors=True)
            return self._json(200, {"ok": True})
        if u.path == "/api/corbeille/document":
            return self.corbeille_document()
        if u.path == "/api/clavier":
            return self.clavier()
        self._json(404, {"erreur": "inconnu"})

    def do_DELETE(self):
        u = urlparse(self.path)
        if u.path.startswith("/api/projets/"):
            name = safe_name(unquote(u.path[len("/api/projets/"):]))
            if not name:
                return self._json(400, {"erreur": "nom invalide"})
            p = os.path.join(PROJECTS, name + ".json")
            # v0.1.2 : la suppression met l'application dans la corbeille
            if os.path.exists(p):
                mettre_corbeille("appli", name)
            return self._json(200, {"ok": True, "corbeille": True})
        if u.path.startswith("/api/documents/"):
            name = safe_name(unquote(u.path[len("/api/documents/"):]))
            if not name:
                return self._json(400, {"erreur": "nom invalide"})
            ok = mettre_corbeille("document", name)
            return self._json(200 if ok else 404, {"ok": ok})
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
            if f.endswith(".json") and not f.startswith("."):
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

    # ---------------- v0.1.2 ----------------
    def bureau(self):
        ne = [n for n in reglages().get("non_epingles", [])]
        self._json(200, {"documents": liste_documents(), "corbeille": liste_corbeille(),
                         "non_epingles": ne, "applis": noms_applis(),
                         "clavier": reglages().get("clavier", "fr"), "dossier": PROJECTS})

    def doc_charger(self, raw):
        name = safe_name(raw)
        p = os.path.join(_dossier("Documents"), (name or "") + ".json")
        if not name or not os.path.exists(p):
            return self._json(404, {"erreur": "document introuvable"})
        self._json(200, _lire_json(p, {"nom": name, "html": ""}))

    def doc_sauver(self, raw):
        name = safe_name(raw)
        if not name:
            return self._json(400, {"erreur": "nom invalide (pas de / ni de point au début)"})
        try:
            data = json.loads(self._body() or b"{}")
        except ValueError:
            return self._json(400, {"erreur": "JSON invalide"})
        html = data.get("html", "")
        if not isinstance(html, str):
            html = ""
        _ecrire_json(os.path.join(_dossier("Documents"), name + ".json"), {"nom": name, "html": html})
        self._json(200, {"ok": True, "nom": name})

    def epingler(self):
        try:
            d = json.loads(self._body() or b"{}")
        except ValueError:
            return self._json(400, {"erreur": "JSON invalide"})
        nom = safe_name(d.get("nom"))
        if not nom:
            return self._json(400, {"erreur": "nom invalide"})
        ne = set(reglages().get("non_epingles", []))
        if d.get("epingle", True):
            ne.discard(nom)
        else:
            ne.add(nom)
        maj_reglages(non_epingles=sorted(ne))
        self._json(200, {"ok": True, "non_epingles": sorted(ne)})

    def corbeille_restaurer(self):
        try:
            d = json.loads(self._body() or b"{}")
        except ValueError:
            return self._json(400, {"erreur": "JSON invalide"})
        res, err = restaurer(str(d.get("id", "")))
        if err:
            return self._json(404, {"erreur": err})
        self._json(200, dict(res, ok=True))

    def corbeille_document(self):
        try:
            d = json.loads(self._body() or b"{}")
        except ValueError:
            return self._json(400, {"erreur": "JSON invalide"})
        nom = safe_name(d.get("nom"))
        if not nom or not mettre_corbeille("document", nom):
            return self._json(404, {"erreur": "document introuvable"})
        self._json(200, {"ok": True})

    def clavier(self):
        try:
            d = json.loads(self._body() or b"{}")
        except ValueError:
            return self._json(400, {"erreur": "JSON invalide"})
        dispo = d.get("disposition")
        if dispo not in DISPOSITIONS:
            return self._json(400, {"erreur": "disposition inconnue (fr, us ou es)"})
        maj_reglages(clavier=dispo)
        ok, err = appliquer_clavier(dispo)
        self._json(200, {"ok": True, "disposition": dispo, "applique": ok, "erreur": err, "xkb": clavier_actuel()})

    def appli(self, raw):
        """Sert l'application enregistrée comme page web (pour l'ouvrir dans une fenêtre)."""
        name = safe_name(raw[:-5] if raw.endswith(".html") else raw)
        p = os.path.join(PROJECTS, (name or "") + ".json")
        if not name or not os.path.exists(p):
            self.send_error(404, "Application introuvable")
            return
        with open(p, encoding="utf-8") as f:
            html = combine(json.load(f))
        pont = PONT_APPLI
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
