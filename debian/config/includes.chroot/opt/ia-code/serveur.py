#!/usr/bin/env python3
"""Serveur local de l'Atelier IA Code — Mini IA Code 0.1.6.1.
- Sert l'interface (fichiers statiques du même dossier)
- Pilote llama-server (llama.cpp), un seul modèle chargé à la fois
  (Discussion par défaut = LFM3 1.7B, Code = Qwen3.5 4B avec contexte 16384 + suite auto)
- Horloge locale injectée dans le prompt système à chaque requête
- Presse-papiers système (xclip) partagé avec CopyQ
- Testeur de code pré-chargé (affichage/masquage instantané via xdotool)
- Export HTML UTF-8 fiable dans ~/Projets/Exports et ~/Téléchargements
- Modification temporaire des fichiers du Bureau avec diff et validation/refus
- Alimentation : veille, redémarrage, extinction
Aucune dépendance externe (bibliothèque standard Python 3)."""
import difflib, json, os, re, sys, shutil, time, datetime, subprocess, threading, urllib.request, urllib.error
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from urllib.parse import urlparse, unquote, quote

BASE = os.path.dirname(os.path.abspath(__file__))
UI_DIR = os.path.join(BASE, "web")
PROJECTS = os.environ.get("IA_PROJETS", os.path.expanduser("~/Projets"))
PORT = int(os.environ.get("IA_PORT", "8765"))
LLAMA_BIN = os.environ.get("IA_LLAMA_SERVER", "/opt/llama/llama-server")
LLAMA_PORT = int(os.environ.get("IA_LLAMA_PORT", "8080"))
LLAMA = "http://127.0.0.1:%d" % LLAMA_PORT
MODELES_DIR = os.environ.get("IA_MODELES", "/opt/modeles")
FICHIERS_MODELES = {
    "code": os.environ.get("IA_MODELE_CODE", "Qwen3.5-4B-Q4_K_M.gguf"),
    "discussion": os.environ.get("IA_MODELE_DISCUSSION", "LFM3-1.7B-Q4_K_M.gguf"),
}
NOMS_MODELES = {"code": "Qwen3.5 4B (code)", "discussion": "LFM3 1.7B (discussion)"}
CTX_MODELES = {"code": 16384, "discussion": 4096}
VERSION = "Mini IA Code 0.1.6.1"

JOURS_FR = ("lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche")
MOIS_FR = ("", "janvier", "février", "mars", "avril", "mai", "juin",
           "juillet", "août", "septembre", "octobre", "novembre", "décembre")

def date_heure_fr():
    now = datetime.datetime.now()
    jour = JOURS_FR[now.weekday()]
    mois = MOIS_FR[now.month]
    return "%s %d %s %d, %02dh%02d" % (jour, now.day, mois, now.year, now.hour, now.minute)

def _inscriptible(d):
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

def liste_exports():
    d = _dossier("Exports")
    out = []
    for f in os.listdir(d):
        if f.endswith(".html") and not f.startswith("."):
            p = os.path.join(d, f)
            out.append({"nom": f, "chemin": p, "taille": os.path.getsize(p), "modifie": int(os.path.getmtime(p))})
    out.sort(key=lambda x: -x["modifie"])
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
    for _ in range(60):
        ok, _ = appliquer_clavier(dispo)
        if ok:
            return
        time.sleep(3)
if not os.environ.get("IA_NO_AUTOSTART"):
    threading.Thread(target=_appliquer_au_demarrage, daemon=True).start()


# ---------------------------------------------------------------------------
# Mini IA Code 0.1.6.1 : moteur llama.cpp, discussion chargée par défaut
# ---------------------------------------------------------------------------
MOTEUR = {
    "proc": None, "charge": None, "etat": "arret", "erreur": "",
    "mode": "auto", "dernier": "discussion", "bascule_s": None, "journal": [],
}
VERROU_MOTEUR = threading.RLock()
VERROU_REQUETE = threading.Lock()

def _log_moteur(msg):
    ligne = time.strftime("%H:%M:%S ") + msg
    MOTEUR["journal"] = (MOTEUR["journal"] + [ligne])[-40:]
    sys.stderr.write("[moteur] " + ligne + "\n")

def chemin_modele(quel):
    return os.path.join(MODELES_DIR, FICHIERS_MODELES[quel])

def _sante():
    try:
        with urllib.request.urlopen(LLAMA + "/health", timeout=2) as r:
            return r.status == 200
    except Exception:
        return False

def arreter_moteur():
    p = MOTEUR["proc"]
    if p and p.poll() is None:
        p.terminate()
        try:
            p.wait(timeout=15)
        except subprocess.TimeoutExpired:
            p.kill(); p.wait()
    MOTEUR["proc"] = None
    MOTEUR["charge"] = None

def charger_modele(quel):
    with VERROU_MOTEUR:
        if MOTEUR["charge"] == quel and MOTEUR["proc"] and MOTEUR["proc"].poll() is None and _sante():
            return True
        t0 = time.time()
        MOTEUR["etat"] = "chargement"
        if MOTEUR["charge"] and MOTEUR["charge"] != quel:
            _log_moteur("déchargement de %s" % MOTEUR["charge"])
        arreter_moteur()
        f = chemin_modele(quel)
        if not os.path.exists(f):
            MOTEUR["etat"] = "erreur"; MOTEUR["erreur"] = "modèle introuvable : " + f
            _log_moteur(MOTEUR["erreur"])
            return False
        threads = str(max(1, os.cpu_count() or 2))
        ctx = str(CTX_MODELES.get(quel, 4096))
        cmd = [LLAMA_BIN, "-m", f, "-c", ctx, "--no-repack", "--reasoning", "off",
               "--host", "127.0.0.1", "--port", str(LLAMA_PORT), "-np", "1", "-t", threads]
        logf = open("/tmp/llama-server.log", "ab")
        try:
            MOTEUR["proc"] = subprocess.Popen(cmd, stdout=logf, stderr=logf)
        except OSError as e:
            MOTEUR["etat"] = "erreur"; MOTEUR["erreur"] = "llama-server : %s" % e
            _log_moteur(MOTEUR["erreur"])
            return False
        while time.time() - t0 < 900:
            if MOTEUR["proc"].poll() is not None:
                MOTEUR["etat"] = "erreur"; MOTEUR["erreur"] = "llama-server s'est arrêté (voir /tmp/llama-server.log)"
                MOTEUR["proc"] = None
                _log_moteur(MOTEUR["erreur"])
                return False
            if _sante():
                MOTEUR["charge"] = quel
                MOTEUR["dernier"] = quel
                MOTEUR["etat"] = "pret"
                MOTEUR["erreur"] = ""
                MOTEUR["bascule_s"] = round(time.time() - t0, 1)
                _log_moteur("modèle %s (-c %s) chargé en %.1f s" % (quel, ctx, time.time() - t0))
                return True
            time.sleep(0.3)
        MOTEUR["etat"] = "erreur"; MOTEUR["erreur"] = "délai de chargement dépassé"
        return False

MOTS_CODE = re.compile(
    r"(```|</?\w+>|\bhtml\b|\bcss\b|\bjavascript\b|\bjs\b|\bcode\b|\bcoder\b|\bcodage\b|appli|application|"
    r"\bpage web\b|\bsite web\b|\bjeu\b|\bgame\b|snake|morpion|canvas|\bbouton\b|formulaire|\bscript\b|fonction|"
    r"\bbugs?\b|corrig|\bprogramme|animation|\bcalculatrice\b|chronom|compteur|quiz|tableau de bord|"
    r"\bto-?do\b|liste de tâches|localstorage|\bdiv\b|balise|landing|portfolio|interface)", re.I)
MOTS_DISCUSSION = re.compile(
    r"^(bonjour|salut|coucou|hello|merci|bonsoir|ça va|ca va|comment vas|qui es[- ]tu|tu es qui|"
    r"quelle heure|il est quelle heure|quel jour|quelle date|on est quel|"
    r"raconte|blague|explique[- ]moi|c'est quoi|qu'est[- ]ce|pourquoi|comment (faire|puis|peux|aller)|"
    r"donne[- ]moi (un|des) conseil|aide[- ]moi à comprendre|traduis|résume)", re.I)

def detecter(texte, cible_bureau=False):
    """Automatique : renvoie 'code' ou 'discussion'."""
    if cible_bureau:
        return "code"
    t = (texte or "").strip()
    if MOTS_DISCUSSION.search(t) and not re.search(r"```|<html|\bcode\b|\bcoder\b", t, re.I):
        return "discussion"
    if MOTS_CODE.search(t):
        return "code"
    if len(t) < 30 and "?" in t:
        return "discussion"
    return "discussion" if len(t.split()) <= 8 else MOTEUR["dernier"]

def etat_moteur():
    return {
        "mode": MOTEUR["mode"], "charge": MOTEUR["charge"], "etat": MOTEUR["etat"], "erreur": MOTEUR["erreur"],
        "nom_modele": NOMS_MODELES.get(MOTEUR["charge"] or "", ""),
        "ctx": CTX_MODELES.get(MOTEUR["charge"] or "", 4096),
        "bascule_s": MOTEUR["bascule_s"],
        "modeles_presents": {k: os.path.exists(chemin_modele(k)) for k in FICHIERS_MODELES},
        "journal": MOTEUR["journal"][-8:],
    }

def _demarrage_moteur():
    subprocess.run(["pkill", "-f", LLAMA_BIN], capture_output=True)
    r = reglages()
    if r.get("mode_ia") in ("code", "discussion", "auto"):
        MOTEUR["mode"] = r["mode_ia"]
    # 0.1.6.1 : le modèle conversationnel (LFM3 1.7B) est chargé par défaut au démarrage
    charger_modele("code" if MOTEUR["mode"] == "code" else "discussion")
if not os.environ.get("IA_NO_AUTOSTART"):
    threading.Thread(target=_demarrage_moteur, daemon=True).start()


# ---------------------------------------------------------------------------
# Presse-papiers système (X11) via xclip
# ---------------------------------------------------------------------------
def presse_lire():
    try:
        r = subprocess.run(["xclip", "-selection", "clipboard", "-o"], env=_xenv(), capture_output=True, timeout=5)
        return r.stdout.decode("utf-8", errors="replace") if r.returncode == 0 else ""
    except Exception:
        return ""

def presse_ecrire(txt):
    try:
        p = subprocess.Popen(["xclip", "-selection", "clipboard", "-i"], env=_xenv(), stdin=subprocess.PIPE,
                             stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        p.communicate(txt.encode("utf-8"), timeout=5)
        return p.returncode == 0
    except Exception:
        return False


# ---------------------------------------------------------------------------
# Testeur de code : pré-chargé au démarrage, affichage/masquage instantané
# ---------------------------------------------------------------------------
TESTEUR = {"html": "", "css": "", "js": "", "nom": "", "version": 0}

def _trouver_fenetres_testeur(env):
    for args in (["xdotool", "search", "--name", "^Testeur de code"],
                 ["xdotool", "search", "--onlyvisible", "--class", "TesteurCode"]):
        try:
            out = subprocess.run(args, env=env, capture_output=True, text=True, timeout=4)
            ids = [x.strip() for x in out.stdout.split() if x.strip()]
            if ids:
                return ids
        except Exception:
            pass
    return []

def ouvrir_testeur():
    env = _xenv()
    ids = _trouver_fenetres_testeur(env)
    if ids:
        try:
            subprocess.run(["xdotool", "windowmap", ids[0]], env=env, timeout=4)
            subprocess.run(["xdotool", "windowactivate", ids[0]], env=env, timeout=4)
            return "active"
        except Exception:
            pass
    profil = os.path.expanduser("~/.mozilla/testeur-code")
    os.makedirs(profil, exist_ok=True)
    subprocess.Popen(["firefox-esr", "--no-remote", "--profile", profil, "--class", "TesteurCode",
                      "http://127.0.0.1:%d/testeur.html" % PORT], env=env,
                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
    return "ouvert"

def cacher_testeur():
    env = _xenv()
    ids = _trouver_fenetres_testeur(env)
    if ids:
        try:
            for wid in ids:
                subprocess.run(["xdotool", "windowunmap", wid], env=env, timeout=4)
            return True
        except Exception:
            pass
    return False


# ---------------------------------------------------------------------------
# Modifications temporaires des fichiers du Bureau (validation / refus)
# ---------------------------------------------------------------------------
def _dossier_temp():
    return _dossier(".temp")

def liste_temp():
    d = _dossier_temp()
    out = []
    for f in os.listdir(d):
        if f.endswith(".json"):
            m = _lire_json(os.path.join(d, f), None)
            if m and m.get("id"):
                out.append({
                    "id": m["id"], "type": m.get("type", "appli"), "nom": m.get("nom", ""),
                    "cree": m.get("cree", 0), "ajouts": m.get("ajouts", 0),
                    "suppressions": m.get("suppressions", 0), "diff": m.get("diff", ""),
                })
    out.sort(key=lambda x: -x["cree"])
    return out

def proposer_temp(typ, nom, html, css="", js=""):
    nom = safe_name(nom)
    if not nom:
        return None, "nom invalide"
    if typ == "document":
        orig_path = os.path.join(_dossier("Documents"), nom + ".json")
        if not os.path.exists(orig_path):
            return None, "document introuvable sur le Bureau"
        orig_txt = _lire_json(orig_path, {}).get("html", "")
        nouv_txt = html or ""
    else:
        typ = "appli"
        orig_path = os.path.join(PROJECTS, nom + ".json")
        if not os.path.exists(orig_path):
            return None, "application introuvable sur le Bureau"
        orig_proj = _lire_json(orig_path, {})
        orig_txt = combine(orig_proj)
        nouv_txt = combine({"nom": nom, "html": html or "", "css": css or "", "js": js or ""})

    diff_lines = list(difflib.unified_diff(
        orig_txt.splitlines(), nouv_txt.splitlines(),
        fromfile="original (%s)" % nom, tofile="temporaire (%s)" % nom, lineterm="", n=2
    ))
    ajouts = sum(1 for l in diff_lines if l.startswith("+") and not l.startswith("+++"))
    suppressions = sum(1 for l in diff_lines if l.startswith("-") and not l.startswith("---"))
    diff_txt = "\n".join(diff_lines[:300])
    if len(diff_lines) > 300:
        diff_txt += "\n... (%d lignes supplémentaires)" % (len(diff_lines) - 300)

    ident = "%d-%s" % (int(time.time() * 1000), re.sub(r"[^\w-]", "_", nom)[:40])
    item = {
        "id": ident, "type": typ, "nom": nom,
        "html": html or "", "css": css or "", "js": js or "",
        "diff": diff_txt, "ajouts": ajouts, "suppressions": suppressions,
        "cree": int(time.time()),
    }
    _ecrire_json(os.path.join(_dossier_temp(), ident + ".json"), item)
    return item, None

def valider_temp(ident):
    if not ident or "/" in ident or "\\" in ident or ident.startswith("."):
        return None, "identifiant invalide"
    p = os.path.join(_dossier_temp(), ident + ".json")
    item = _lire_json(p, None)
    if not item:
        return None, "modification temporaire introuvable"
    nom = safe_name(item.get("nom"))
    if not nom:
        return None, "nom invalide"
    if item.get("type") == "document":
        _ecrire_json(os.path.join(_dossier("Documents"), nom + ".json"),
                     {"nom": nom, "html": item.get("html", "")})
    else:
        proj = {"nom": nom, "html": item.get("html", ""), "css": item.get("css", ""), "js": item.get("js", "")}
        _ecrire_json(os.path.join(PROJECTS, nom + ".json"), proj)
        with open(os.path.join(PROJECTS, nom + ".html"), "w", encoding="utf-8") as f:
            f.write(combine(proj))
    try:
        os.remove(p)
    except OSError:
        pass
    return {"nom": nom, "type": item.get("type", "appli")}, None

def refuser_temp(ident):
    if not ident or "/" in ident or "\\" in ident or ident.startswith("."):
        return False
    p = os.path.join(_dossier_temp(), ident + ".json")
    if os.path.exists(p):
        os.remove(p)
        return True
    return False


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

def system_code():
    return (
        "Tu es un expert en développement web : HTML, CSS et JavaScript. Réponds toujours en français. "
        "Date et heure actuelles (heure locale) : " + date_heure_fr() + ". "
        "RÈGLE STRICTE : réponds uniquement avec UN SEUL fichier HTML complet et autonome, dans un seul bloc de code ```html, "
        "sans aucun texte ni explication avant ou après. Le CSS doit être dans une balise <style> et le JavaScript dans une balise <script>, "
        "à l'intérieur de ce même fichier. Ne fais jamais référence à un fichier .css ou .js externe. "
        "N'utilise aucune ressource externe (pas de CDN, pas de police ni d'image en ligne) car l'ordinateur n'a pas Internet."
    )

def system_discussion():
    return (
        "Tu es un assistant de conversation amical qui fonctionne hors ligne. Réponds toujours en français. "
        "Tutoie toujours l'utilisateur (dis « tu », jamais « vous »). "
        "Date et heure actuelles (heure locale) : " + date_heure_fr() + ". "
        "Si l'utilisateur demande l'heure ou la date, réponds directement avec cette information. "
        "Donne des réponses naturelles, courtes et claires, en quelques phrases. "
        "RÈGLE ABSOLUE : tu es strictement en mode Conversation. N'écris JAMAIS de code informatique, "
        "ni balise HTML, ni CSS, ni JavaScript, ni bloc ```. "
        "Si l'utilisateur demande d'écrire, de créer ou de corriger du code, une page web ou une application, "
        "ne donne aucun code : invite-le simplement en une phrase à cliquer sur le mode Code."
    )

SAFE = re.compile(r"^[^/\\.][^/\\]{0,80}$")

def safe_name(name):
    name = (name or "").strip()
    if not name or not SAFE.match(name) or name in (".", ".."):
        return None
    return name


class H(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=UI_DIR, **k)

    def log_message(self, fmt, *args):
        sys.stderr.write("[atelier] " + fmt % args + "\n")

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

    def do_GET(self):
        u = urlparse(self.path)
        if u.path == "/api/etat":
            return self.etat()
        if u.path == "/api/heure":
            now = datetime.datetime.now()
            return self._json(200, {
                "date_heure": date_heure_fr(),
                "heure": now.strftime("%H:%M"),
                "date": "%s %d %s %d" % (JOURS_FR[now.weekday()], now.day, MOIS_FR[now.month], now.year),
            })
        if u.path == "/api/mode":
            return self._json(200, etat_moteur())
        if u.path == "/api/presse":
            return self._json(200, {"texte": presse_lire()})
        if u.path == "/api/testeur":
            return self._json(200, TESTEUR)
        if u.path == "/api/projets":
            return self.liste()
        if u.path.startswith("/api/projets/"):
            return self.charger(unquote(u.path[len("/api/projets/"):]))
        if u.path == "/api/exports":
            return self._json(200, {"exports": liste_exports(), "dossier": _dossier("Exports")})
        if u.path.startswith("/api/exports/"):
            return self.servir_export(unquote(u.path[len("/api/exports/"):]))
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
        if u.path == "/api/temp":
            return self._json(200, {"temporaires": liste_temp()})
        if u.path == "/api/clavier":
            return self._json(200, {"disposition": reglages().get("clavier", "fr"), "xkb": clavier_actuel(), "choix": list(DISPOSITIONS)})
        if u.path == "/":
            self.path = "/index.html"
        return super().do_GET()

    def do_POST(self):
        u = urlparse(self.path)
        if u.path == "/api/chat":
            return self.chat()
        if u.path == "/api/mode":
            return self.choisir_mode()
        if u.path == "/api/presse":
            return self.presse_poster()
        if u.path == "/api/testeur":
            return self.testeur_poster()
        if u.path == "/api/testeur/ouvrir":
            return self._json(200, {"ok": True, "action": ouvrir_testeur()})
        if u.path == "/api/testeur/cacher":
            return self._json(200, {"ok": True, "cache": cacher_testeur()})
        if u.path == "/api/export-fichier":
            return self.exporter_fichier()
        if u.path == "/api/temp/proposer":
            return self.temp_proposer()
        if u.path == "/api/temp/valider":
            return self.temp_valider()
        if u.path == "/api/temp/refuser":
            return self.temp_refuser()
        if u.path == "/api/temp/tester":
            return self.temp_tester()
        if u.path == "/api/systeme/alimentation":
            return self.systeme_alimentation()
        if u.path == "/api/systeme/copyq":
            subprocess.Popen(["copyq", "show"], env=_xenv(), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
            return self._json(200, {"ok": True})
        if u.path == "/api/systeme/installer":
            subprocess.Popen(["/usr/local/bin/ia-installer-fenetre"], env=_xenv(), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
            return self._json(200, {"ok": True})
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
        info = etat_moteur()
        info.update({"projets": PROJECTS, "dossier_demande": DOSSIER_DEMANDE, "secours": PROJECTS != DOSSIER_DEMANDE,
                     "version": VERSION, "date_heure": date_heure_fr()})
        self._json(200, info)

    def choisir_mode(self):
        try:
            d = json.loads(self._body() or b"{}")
        except ValueError:
            return self._json(400, {"erreur": "JSON invalide"})
        m = d.get("mode")
        if m not in ("code", "discussion", "auto"):
            return self._json(400, {"erreur": "mode inconnu"})
        MOTEUR["mode"] = m
        try:
            maj_reglages(mode_ia=m)
        except OSError:
            pass
        cible = m if m in ("code", "discussion") else None
        if cible and MOTEUR["charge"] != cible:
            def _bg():
                with VERROU_REQUETE:
                    charger_modele(cible)
            threading.Thread(target=_bg, daemon=True).start()
        self._json(200, etat_moteur())

    def presse_poster(self):
        try:
            d = json.loads(self._body() or b"{}")
        except ValueError:
            return self._json(400, {"erreur": "JSON invalide"})
        t = d.get("texte", "")
        self._json(200, {"ok": presse_ecrire(t if isinstance(t, str) else "")})

    def testeur_poster(self):
        try:
            d = json.loads(self._body() or b"{}")
        except ValueError:
            return self._json(400, {"erreur": "JSON invalide"})
        for k in ("html", "css", "js", "nom"):
            if isinstance(d.get(k), str):
                TESTEUR[k] = d[k]
        TESTEUR["version"] += 1
        self._json(200, {"ok": True, "version": TESTEUR["version"]})

    def systeme_alimentation(self):
        try:
            d = json.loads(self._body() or b"{}")
        except ValueError:
            return self._json(400, {"erreur": "JSON invalide"})
        act = d.get("action")
        if act not in ("poweroff", "reboot", "suspend"):
            return self._json(400, {"erreur": "action inconnue (poweroff, reboot, suspend)"})
        if os.environ.get("IA_TEST_DRY_RUN"):
            return self._json(200, {"ok": True, "action": act, "simulation": True})
        # Vérifie immédiatement que sudo -n peut lancer ia-alimentation et renvoie toute erreur à l'interface
        try:
            r = subprocess.run(["sudo", "-n", "/usr/local/bin/ia-alimentation", act],
                               capture_output=True, text=True, timeout=8)
            if r.returncode != 0:
                err = (r.stderr or r.stdout or ("code %d" % r.returncode)).strip()
                sys.stderr.write("[alimentation] ECHEC %s : %s\n" % (act, err))
                return self._json(500, {"ok": False, "erreur": err})
            return self._json(200, {"ok": True, "action": act})
        except subprocess.TimeoutExpired:
            # L'extinction/veille est en cours (la commande n'a pas encore rendu la main)
            return self._json(200, {"ok": True, "action": act})
        except Exception as e:
            sys.stderr.write("[alimentation] EXCEPTION %s : %s\n" % (act, e))
            return self._json(500, {"ok": False, "erreur": str(e)})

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
            html_path = os.path.join(PROJECTS, name + ".html")
            with open(html_path, "w", encoding="utf-8") as f:
                f.write(combine(proj))
            os.chmod(html_path, 0o644)
        except OSError as e:
            return self._json(500, {"erreur": "écriture impossible dans %s : %s" % (PROJECTS, e.strerror or e)})
        self._json(200, {"ok": True, "nom": name, "dossier": PROJECTS, "secours": PROJECTS != DOSSIER_DEMANDE})

    def exporter_fichier(self):
        """0.1.6.1 : écrit un fichier HTML autonome UTF-8 lisible dans ~/Projets/Exports et ~/Téléchargements."""
        try:
            d = json.loads(self._body() or b"{}")
        except ValueError:
            return self._json(400, {"erreur": "JSON invalide"})
        raw_nom = (d.get("nom") or "projet").strip()
        raw_nom = re.sub(r"[/\\]+", "_", raw_nom).lstrip(".") or "projet"
        if raw_nom.lower().endswith(".html"):
            raw_nom = raw_nom[:-5]
        nom = safe_name(raw_nom) or "projet"
        proj = {"nom": nom, "html": d.get("html", ""), "css": d.get("css", ""), "js": d.get("js", "")}
        contenu = combine(proj)
        exp_dir = _dossier("Exports")
        chemin = os.path.join(exp_dir, nom + ".html")
        try:
            tmp = chemin + ".tmp"
            with open(tmp, "w", encoding="utf-8", newline="\n") as f:
                f.write(contenu)
            os.chmod(tmp, 0o644)
            os.replace(tmp, chemin)
        except OSError as e:
            return self._json(500, {"erreur": "export impossible : %s" % (e.strerror or e)})
        # Copie aussi dans ~/Téléchargements si accessible
        dl_path = ""
        try:
            dl_dir = os.path.join(os.path.expanduser("~"), "Téléchargements")
            os.makedirs(dl_dir, exist_ok=True)
            dl_dest = os.path.join(dl_dir, nom + ".html")
            with open(dl_dest, "w", encoding="utf-8", newline="\n") as f:
                f.write(contenu)
            os.chmod(dl_dest, 0o644)
            dl_path = dl_dest
        except OSError:
            pass
        self._json(200, {
            "ok": True, "nom": nom + ".html", "chemin": chemin,
            "telechargement": dl_path, "taille": os.path.getsize(chemin),
            "url": "/api/exports/" + quote(nom + ".html"),
        })

    def servir_export(self, raw):
        name = safe_name(raw)
        if not name or not name.endswith(".html"):
            return self.send_error(404, "Export introuvable")
        p = os.path.join(_dossier("Exports"), name)
        if not os.path.exists(p):
            return self.send_error(404, "Export introuvable")
        with open(p, "rb") as f:
            data = f.read()
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def exporter(self, raw):
        name = safe_name(raw)
        p = os.path.join(PROJECTS, (name or "") + ".json")
        if not name or not os.path.exists(p):
            return self._json(404, {"erreur": "projet introuvable"})
        with open(p, encoding="utf-8") as f:
            proj = json.load(f)
        contenu = combine(proj)
        # Sauvegarde aussi dans Exports pour qu'il soit directement lisible
        try:
            exp_p = os.path.join(_dossier("Exports"), name + ".html")
            with open(exp_p, "w", encoding="utf-8", newline="\n") as ef:
                ef.write(contenu)
            os.chmod(exp_p, 0o644)
        except OSError:
            pass
        data = contenu.encode("utf-8")
        ascii_name = re.sub(r"[^A-Za-z0-9._-]", "_", name) or "projet"
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Disposition",
                         'attachment; filename="%s.html"; filename*=UTF-8\'\'%s.html' % (ascii_name, quote(name)))
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def temp_proposer(self):
        try:
            d = json.loads(self._body() or b"{}")
        except ValueError:
            return self._json(400, {"erreur": "JSON invalide"})
        item, err = proposer_temp(d.get("type", "appli"), d.get("nom", ""),
                                  d.get("html", ""), d.get("css", ""), d.get("js", ""))
        if err:
            return self._json(400, {"erreur": err})
        self._json(200, {"ok": True, "temporaire": {
            "id": item["id"], "type": item["type"], "nom": item["nom"],
            "diff": item["diff"], "ajouts": item["ajouts"], "suppressions": item["suppressions"],
        }})

    def temp_valider(self):
        try:
            d = json.loads(self._body() or b"{}")
        except ValueError:
            return self._json(400, {"erreur": "JSON invalide"})
        res, err = valider_temp(str(d.get("id", "")))
        if err:
            return self._json(404, {"erreur": err})
        self._json(200, dict(res, ok=True))

    def temp_refuser(self):
        try:
            d = json.loads(self._body() or b"{}")
        except ValueError:
            return self._json(400, {"erreur": "JSON invalide"})
        ok = refuser_temp(str(d.get("id", "")))
        self._json(200 if ok else 404, {"ok": ok})

    def temp_tester(self):
        try:
            d = json.loads(self._body() or b"{}")
        except ValueError:
            return self._json(400, {"erreur": "JSON invalide"})
        ident = str(d.get("id", ""))
        if not ident or "/" in ident or "\\" in ident or ident.startswith("."):
            return self._json(400, {"erreur": "identifiant invalide"})
        item = _lire_json(os.path.join(_dossier_temp(), ident + ".json"), None)
        if not item:
            return self._json(404, {"erreur": "modification temporaire introuvable"})
        TESTEUR["html"] = item.get("html", "")
        TESTEUR["css"] = item.get("css", "")
        TESTEUR["js"] = item.get("js", "")
        TESTEUR["nom"] = item.get("nom", "") + " (temporaire)"
        TESTEUR["version"] += 1
        act = ouvrir_testeur()
        self._json(200, {"ok": True, "action": act})

    def bureau(self):
        ne = [n for n in reglages().get("non_epingles", [])]
        self._json(200, {
            "documents": liste_documents(), "exports": liste_exports(),
            "corbeille": liste_corbeille(), "temporaires": liste_temp(),
            "non_epingles": ne, "applis": noms_applis(),
            "clavier": reglages().get("clavier", "fr"), "dossier": PROJECTS,
            "date_heure": date_heure_fr(),
        })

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

    def _ligne(self, obj):
        self.wfile.write((json.dumps(obj, ensure_ascii=False) + "\n").encode("utf-8"))
        self.wfile.flush()

    def _streamer_llama(self, messages, cible):
        """Appelle llama-server en streaming et renvoie (texte_genere, finish_reason)."""
        payload = {
            "messages": messages, "stream": True,
            "temperature": 0.2 if cible == "code" else 0.4,
            "max_tokens": 12000 if cible == "code" else 700,
            "chat_template_kwargs": {"enable_thinking": False},
        }
        if cible == "discussion":
            payload.update({"repeat_penalty": 1.15, "top_p": 0.9})
        r = urllib.request.Request(LLAMA + "/v1/chat/completions", data=json.dumps(payload).encode(),
                                   headers={"Content-Type": "application/json"})
        resp = urllib.request.urlopen(r, timeout=1800)
        acc = []
        raison = "stop"
        try:
            for raw in resp:
                line = raw.decode("utf-8", errors="replace").strip()
                if not line.startswith("data:"):
                    continue
                data = line[5:].strip()
                if data == "[DONE]":
                    break
                try:
                    o = json.loads(data)
                except ValueError:
                    continue
                ch = (o.get("choices") or [{}])[0]
                txt = (ch.get("delta") or {}).get("content") or ""
                if txt:
                    acc.append(txt)
                    self._ligne({"message": {"role": "assistant", "content": txt}})
                if ch.get("finish_reason"):
                    raison = ch.get("finish_reason")
        finally:
            resp.close()
        return "".join(acc), raison

    def chat(self):
        try:
            req = json.loads(self._body() or b"{}")
        except ValueError:
            return self._json(400, {"erreur": "JSON invalide"})
        msgs = [m for m in req.get("messages", [])[-20:]
                if m.get("role") in ("user", "assistant") and isinstance(m.get("content"), str)]
        cible_bureau = bool(req.get("cible_bureau"))
        dernier = ""
        for m in reversed(msgs):
            if m["role"] == "user":
                dernier = m["content"]; break
        question = dernier.split("\n\nVoici mon code actuel :")[0]
        mode = MOTEUR["mode"]
        cible = mode if mode in ("code", "discussion") else detecter(question, cible_bureau)

        self.send_response(200)
        self.send_header("Content-Type", "application/x-ndjson; charset=utf-8")
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        try:
            if VERROU_REQUETE.locked():
                self._ligne({"info": "attente", "cible": cible})
            with VERROU_REQUETE:
                bascule = MOTEUR["charge"] != cible or not (MOTEUR["proc"] and MOTEUR["proc"].poll() is None)
                if bascule:
                    self._ligne({"info": "chargement", "cible": cible, "mode": mode})
                t0 = time.time()
                if not charger_modele(cible):
                    self._ligne({"error": MOTEUR["erreur"] or "modèle indisponible"})
                    return
                self._ligne({"info": "charge", "cible": cible, "mode": mode,
                             "bascule_s": round(time.time() - t0, 1) if bascule else 0})
                systeme = system_code() if cible == "code" else system_discussion()
                if cible == "discussion":
                    # 0.1.6.1 : ne jamais envoyer le code de l'éditeur au modèle de conversation !
                    hist = []
                    for m in msgs:
                        if m["role"] == "assistant" and "```" in m["content"]:
                            continue
                        if m["role"] == "user":
                            propre = m["content"].split("\n\nVoici mon code actuel :")[0].strip()
                            if propre:
                                hist.append({"role": "user", "content": propre})
                        else:
                            hist.append(m)
                else:
                    hist = msgs
                messages = [{"role": "system", "content": systeme}] + hist
                try:
                    total_txt = ""
                    raison = "stop"
                    max_tours = 3 if cible == "code" else 1
                    for tour in range(max_tours):
                        if tour > 0:
                            self._ligne({"info": "suite", "cible": cible, "tour": tour})
                            messages = messages + [
                                {"role": "assistant", "content": total_txt},
                                {"role": "user", "content": "Continue exactement là où tu t'es arrêté, sans rien répéter, jusqu'à la fin complète du fichier HTML et de la balise ```."},
                            ]
                        morceau, raison = self._streamer_llama(messages, cible)
                        total_txt += morceau
                        if raison != "length" or not morceau.strip():
                            break
                    self._ligne({"done": True, "raison": raison})
                except urllib.error.HTTPError as e:
                    self._ligne({"error": "llama-server : " + e.read().decode(errors="replace")[:300]})
                except Exception as e:
                    self._ligne({"error": "llama-server indisponible : " + str(e)})
        except (BrokenPipeError, ConnectionResetError):
            pass


def combine(p):
    html = p.get("html", "") or ""
    css = p.get("css", "") or ""
    js = p.get("js", "") or ""
    style = "\n<style>\n" + css + "\n</style>\n" if css.strip() else ""
    script = "\n<script>\n" + js.replace("</script", "<\\/script") + "\n</script>\n" if js.strip() else ""
    if re.search(r"<html[\s>]", html, re.I):
        out = html
        if not re.search(r"<meta[^>]+charset", out, re.I) and re.search(r"<head[^>]*>", out, re.I):
            out = re.sub(r"(<head[^>]*>)", r'\1\n<meta charset="utf-8">', out, count=1, flags=re.I)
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
    print("Atelier IA Code 0.1.6.1 sur http://127.0.0.1:%d  (projets : %s)" % (PORT, PROJECTS), flush=True)
    srv.serve_forever()
