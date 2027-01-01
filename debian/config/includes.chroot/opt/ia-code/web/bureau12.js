/* v0.1.2 : traitement de texte, dossiers Documents / Applications / Corbeille, épinglage,
   copier-coller partout, protection du panneau IA, sélecteur de clavier. */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  let etat = { documents: [], corbeille: [], non_epingles: [], applis: [], clavier: "fr" };
  let presse = "";
  let dernierChamp = null;
  let derniereFenetre = null;

  function toast(t) {
    const el = $("toast");
    el.textContent = t; el.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(() => { el.hidden = true; }, 2500);
  }
  async function api(url, opt) {
    const r = await fetch(url, opt);
    let o = {};
    try { o = await r.json(); } catch (e) {}
    if (!r.ok) throw new Error(o.erreur || ("erreur " + r.status));
    return o;
  }
  const post = (url, d) => api(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d || {}) });
  function nomOk(n) { return n && !/[\/\\]/.test(n) && !n.startsWith("."); }

  async function rafraichir() {
    try { etat = await api("/api/bureau"); } catch (e) { return; }
    if (window.Bureau) window.Bureau.chargerListe();
    ["Applications par défaut", "Documents", "Applications", "Corbeille"].forEach(majFenetreDossier);
    majSelecteur();
  }

  /* ================= Icônes par défaut ================= */
  const DEFAUT = [
    { id: "Applications par défaut", nom: "Applications par défaut", img: "📦", fond: "#2b6cb0", ouvrir: () => ouvrirDossier("Applications par défaut") },
    { id: "Applications", nom: "Applications", img: "🗂", fond: "#4a5568", ouvrir: () => ouvrirDossier("Applications") },
    { id: "Documents", nom: "Documents", img: "📁", fond: "#b7791f", ouvrir: () => ouvrirDossier("Documents") },
    { id: "Corbeille", nom: "Corbeille", img: "🗑", fond: "#555", ouvrir: () => ouvrirDossier("Corbeille") },
  ];
  function avantDessin(icones) {
    DEFAUT.forEach((s) => {
      const d = document.createElement("div");
      d.className = "icone icone-systeme";
      d.tabIndex = 0;
      d.dataset.systeme = s.id;
      d.title = s.nom;
      const img = document.createElement("div");
      img.className = "img img-systeme";
      img.style.background = s.fond;
      img.textContent = s.img;
      const n = document.createElement("div");
      n.className = "nom";
      n.textContent = s.id === "Corbeille" && etat.corbeille.length ? "Corbeille (" + etat.corbeille.length + ")" : s.nom;
      d.append(img, n);
      d.addEventListener("dblclick", (e) => { e.stopPropagation(); s.ouvrir(); });
      d.addEventListener("keydown", (e) => { if (e.key === "Enter") s.ouvrir(); });
      d.addEventListener("contextmenu", (e) => {
        e.preventDefault(); e.stopPropagation();
        menuLibre([{ texte: "Ouvrir", action: s.ouvrir }], e.clientX, e.clientY);
      });
      icones.appendChild(d);
    });
  }
  function surBureau(p) { return !(etat.non_epingles || []).includes(p.nom); }
  window.BureauV12 = { avantDessin, surBureau };

  /* ================= Fenêtres génériques ================= */
  function creerFenetre(cle, titre, contenu, opts) {
    opts = opts || {};
    const B = window.Bureau;
    const existante = B.estOuverte(cle);
    if (existante) { existante.hidden = false; B.activer(existante); return existante; }
    const bureau = $("bureau"), fenetres = $("fenetres");
    const f = document.createElement("div");
    f.className = "fenetre fenetre-v12";
    f.dataset.cle = cle;
    const tete = document.createElement("div"); tete.className = "fenetre-tete";
    const t = document.createElement("span"); t.className = "titre"; t.textContent = titre;
    const bIA = document.createElement("button"); bIA.textContent = "✦ IA"; bIA.title = "Revenir à l'IA";
    const bMin = document.createElement("button"); bMin.textContent = "—"; bMin.title = "Réduire";
    const bFerm = document.createElement("button"); bFerm.textContent = "✕ Fermer"; bFerm.title = "Fermer (Échap)"; bFerm.className = "fermer";
    tete.append(t, bIA, bMin, bFerm);
    const corps = document.createElement("div"); corps.className = "fenetre-corps";
    corps.appendChild(contenu);
    f.append(tete, corps);
    const rb = bureau.getBoundingClientRect();
    const dec = B.suivantDecalage();
    f.style.width = (opts.largeur || Math.max(320, Math.min(rb.width - 40, Math.round(rb.width * 0.8)))) + "px";
    f.style.height = (opts.hauteur || Math.max(240, Math.min(rb.height - 120, Math.round(rb.height * 0.8)))) + "px";
    f.style.left = (20 + (dec % 6) * 26) + "px";
    f.style.top = (56 + (dec % 6) * 26) + "px";
    fenetres.appendChild(f);
    B.enregistrerFenetre(cle, f);
    B.activer(f);
    f.addEventListener("mousedown", () => B.activer(f));
    bIA.addEventListener("click", () => { if (window.AtelierIA) window.AtelierIA.afficherIA(); });
    bMin.addEventListener("click", () => { f.hidden = true; B.majTaches(); });
    bFerm.addEventListener("click", () => { f.remove(); B.retirerFenetre(cle); B.majTaches(); });
    tete.addEventListener("mousedown", (e) => {
      if (e.target.closest("button")) return;
      e.preventDefault();
      const x0 = e.clientX, y0 = e.clientY, l0 = f.offsetLeft, t0 = f.offsetTop;
      const mv = (ev) => {
        f.style.left = Math.max(-100, Math.min(bureau.clientWidth - 60, l0 + ev.clientX - x0)) + "px";
        f.style.top = Math.max(46, Math.min(bureau.clientHeight - 40, t0 + ev.clientY - y0)) + "px";
      };
      const up = () => { document.removeEventListener("mousemove", mv); document.removeEventListener("mouseup", up); };
      document.addEventListener("mousemove", mv);
      document.addEventListener("mouseup", up);
    });
    B.majTaches();
    return f;
  }

  /* ================= Dossiers ================= */
  const dossiers = {};
  function ouvrirDossier(nom) {
    const corps = document.createElement("div");
    corps.className = "dossier";
    const f = creerFenetre("dossier:" + nom, nom, corps, { largeur: 540, hauteur: 420 });
    dossiers[nom] = corps;
    majFenetreDossier(nom);
    rafraichir();
    return f;
  }
  function ligne(icone, nom, detail) {
    const l = document.createElement("div");
    l.className = "dossier-ligne";
    l.tabIndex = 0;
    l.innerHTML = '<span class="dossier-img">' + icone + '</span><span class="dossier-nom"></span><span class="discret"></span>';
    l.querySelector(".dossier-nom").textContent = nom;
    l.querySelector(".discret").textContent = detail || "";
    return l;
  }
  function bouton(txt, fn, cls) {
    const b = document.createElement("button");
    b.textContent = txt; if (cls) b.className = cls;
    b.addEventListener("click", (e) => { e.stopPropagation(); fn(); });
    return b;
  }
  function vide(t) { const v = document.createElement("p"); v.className = "discret dossier-vide"; v.textContent = t; return v; }
  function majFenetreDossier(nom) {
    const corps = dossiers[nom];
    if (!corps || !corps.isConnected) { delete dossiers[nom]; return; }
    corps.innerHTML = "";
    const barre = document.createElement("div"); barre.className = "dossier-barre";
    corps.appendChild(barre);
    if (nom === "Applications par défaut") {
      barre.appendChild(document.createTextNode("Applications système intégrées (distinctes de tes applications IA)."));
      const sysApps = [
        { icone: "📝", nom: "Traitement de texte", desc: "Écrire et enregistrer des documents", fn: () => ouvrirTraitement() },
        { icone: "🧪", nom: "Testeur de code", desc: "Tester ton code HTML/CSS/JS dans sa fenêtre", fn: () => { if (window.ouvrirTesteur) window.ouvrirTesteur(); } },
        { icone: "📋", nom: "Presse-papiers (CopyQ)", desc: "Historique du presse-papiers", fn: () => post("/api/systeme/copyq").catch(() => {}) },
        { icone: "💿", nom: "Installer sur ce PC", desc: "Installer Mini IA Code sur le disque", fn: () => post("/api/systeme/installer").catch(() => {}) },
      ];
      sysApps.forEach((a) => {
        const l = ligne(a.icone, a.nom, a.desc);
        const actions = document.createElement("span"); actions.className = "dossier-actions";
        actions.append(bouton("Ouvrir", a.fn, "principal"));
        l.appendChild(actions);
        l.addEventListener("dblclick", a.fn);
        corps.appendChild(l);
      });
    } else if (nom === "Documents") {
      barre.appendChild(bouton("📝 Nouveau document", () => ouvrirTraitement(null)));
      if (!etat.documents.length) corps.appendChild(vide("Aucun document. Ouvre le Traitement de texte pour en écrire un."));
      etat.documents.forEach((d) => {
        const l = ligne("📄", d.nom, new Date(d.modifie * 1000).toLocaleString("fr-FR"));
        l.dataset.nom = d.nom;
        const actions = document.createElement("span"); actions.className = "dossier-actions";
        actions.append(bouton("Ouvrir", () => ouvrirTraitement(d.nom)), bouton("🗑 Supprimer", () => supprimerDocument(d.nom), "danger"));
        l.appendChild(actions);
        l.addEventListener("dblclick", () => ouvrirTraitement(d.nom));
        l.addEventListener("contextmenu", (e) => { e.preventDefault(); menuLibre([
          { texte: "Ouvrir", action: () => ouvrirTraitement(d.nom) },
          { texte: "Supprimer (vers la Corbeille)", action: () => supprimerDocument(d.nom) }], e.clientX, e.clientY); });
        corps.appendChild(l);
      });
      const exps = etat.exports || [];
      if (exps.length) {
        const sep = document.createElement("p");
        sep.className = "discret";
        sep.style.margin = "12px 4px 4px";
        sep.textContent = "Fichiers HTML exportés (~/Projets/Exports) :";
        corps.appendChild(sep);
        exps.forEach((ex) => {
          const l = ligne("🌐", ex.nom, Math.max(1, Math.round((ex.taille || 0) / 1024)) + " Ko");
          const actions = document.createElement("span"); actions.className = "dossier-actions";
          actions.append(bouton("Ouvrir", () => {
            const ifr = document.createElement("iframe");
            ifr.setAttribute("sandbox", "allow-scripts allow-modals allow-forms");
            ifr.src = "/api/exports/" + encodeURIComponent(ex.nom) + "?t=" + Date.now();
            creerFenetre("exp:" + ex.nom, "Export — " + ex.nom, ifr, { largeur: 640, hauteur: 460 });
          }));
          l.appendChild(actions);
          corps.appendChild(l);
        });
      }
    } else if (nom === "Applications") {
      const liste = window.Bureau ? window.Bureau.liste : [];
      barre.appendChild(document.createTextNode("Applications retirées du Bureau. Clic droit sur une icône du Bureau : « Retirer du Bureau »."))
      ;
      if (!liste.length) corps.appendChild(vide("Aucune application créée pour l'instant. Demande à l'IA d'en créer une puis enregistre-la."));
      liste.forEach((p) => {
        const ep = surBureau(p);
        const l = ligne("▶", p.nom, ep ? "épinglée au Bureau" : "retirée du Bureau");
        l.dataset.nom = p.nom;
        const actions = document.createElement("span"); actions.className = "dossier-actions";
        actions.append(
          bouton("Lancer", () => window.Bureau.lancer(p)),
          bouton(ep ? "Retirer du Bureau" : "📌 Épingler", () => epingler(p.nom, !ep)),
          bouton("🗑 Supprimer", () => window.Bureau.supprimer(p).then(rafraichir), "danger")
        );
        l.appendChild(actions);
        l.addEventListener("dblclick", () => window.Bureau.lancer(p));
        corps.appendChild(l);
      });
    } else if (nom === "Corbeille") {
      barre.appendChild(bouton("Vider la corbeille", async () => {
        if (!etat.corbeille.length) return;
        if (!confirm("Vider la corbeille ? Les éléments seront définitivement supprimés.")) return;
        await post("/api/corbeille/vider"); await rafraichir(); toast("Corbeille vidée");
      }, "danger"));
      if (!etat.corbeille.length) corps.appendChild(vide("La corbeille est vide."));
      etat.corbeille.forEach((c) => {
        const l = ligne(c.type === "document" ? "📄" : "▶", c.nom, (c.type === "document" ? "document" : "application") + " · " + new Date(c.supprime * 1000).toLocaleString("fr-FR"));
        l.dataset.id = c.id;
        const actions = document.createElement("span"); actions.className = "dossier-actions";
        actions.append(bouton("↩ Restaurer", async () => {
          try { const o = await post("/api/corbeille/restaurer", { id: c.id }); toast("« " + o.nom + " » restauré"); }
          catch (e) { toast(e.message); }
          await rafraichir();
        }));
        l.appendChild(actions);
        corps.appendChild(l);
      });
    }
  }
  async function supprimerDocument(nom) {
    if (!confirm("Mettre le document « " + nom + " » dans la Corbeille ?")) return;
    try { await api("/api/documents/" + encodeURIComponent(nom), { method: "DELETE" }); toast("« " + nom + " » mis dans la Corbeille"); }
    catch (e) { toast(e.message); }
    const f = window.Bureau.estOuverte("doc:" + nom);
    if (f) f.querySelector(".fermer").click();
    await rafraichir();
  }
  async function epingler(nom, oui) {
    try { await post("/api/epingler", { nom, epingle: oui }); toast(oui ? "« " + nom + " » épinglée au Bureau" : "« " + nom + " » retirée du Bureau (dossier Applications)"); }
    catch (e) { toast(e.message); }
    await rafraichir();
  }

  /* ================= Traitement de texte ================= */
  let compteurDoc = 0;
  function ouvrirTraitement(nom) {
    if (nom) {
      const ex = window.Bureau.estOuverte("doc:" + nom);
      if (ex) { ex.hidden = false; window.Bureau.activer(ex); return ex; }
    }
    const cle = nom ? "doc:" + nom : "doc:nouveau-" + (++compteurDoc);
    const c = document.createElement("div");
    c.className = "tt";
    c.innerHTML = `
      <div class="tt-barre">
        <button data-tt="nouveau" title="Nouveau document">Nouveau</button>
        <button data-tt="ouvrir" title="Ouvrir un document du dossier Documents">Ouvrir</button>
        <button data-tt="enregistrer" class="principal" title="Enregistrer dans Documents (Ctrl+S)">💾 Enregistrer</button>
        <button data-tt="appli" title="Enregistrer ce document comme application avec sa propre icône sur le Bureau">📲 Transformer en application</button>
        <span class="espace"></span>
        <span class="tt-nom discret"></span>
      </div>
      <div class="tt-outils">
        <button data-cmd="bold" title="Gras"><b>G</b></button>
        <button data-cmd="italic" title="Italique"><i>I</i></button>
        <button data-cmd="underline" title="Souligné"><u>S</u></button>
        <select data-bloc title="Style"><option value="p">Paragraphe</option><option value="h1">Titre 1</option><option value="h2">Titre 2</option><option value="h3">Titre 3</option></select>
        <button data-cmd="insertUnorderedList" title="Liste à puces">• Liste</button>
        <button data-cmd="insertOrderedList" title="Liste numérotée">1. Liste</button>
        <button data-cmd="justifyLeft" title="Aligner à gauche">⬅</button>
        <button data-cmd="justifyCenter" title="Centrer">⬌</button>
        <button data-cmd="justifyRight" title="Aligner à droite">➡</button>
        <button data-cmd="justifyFull" title="Justifier">☰</button>
        <select data-taille title="Taille du texte"><option value="">Taille</option><option value="2">Petite</option><option value="3">Normale</option><option value="4">Moyenne</option><option value="5">Grande</option><option value="6">Très grande</option><option value="7">Énorme</option></select>
      </div>
      <div class="tt-page" contenteditable="true" spellcheck="true"></div>`;
    const f = creerFenetre(cle, "Traitement de texte", c);
    f.classList.add("fenetre-tt");
    const page = c.querySelector(".tt-page");
    const etatDoc = { nom: nom || null, modifie: false, cle };
    f.ttEtat = etatDoc;
    const majTitre = () => {
      f.querySelector(".fenetre-tete .titre").textContent = "Traitement de texte" + (etatDoc.nom ? " — " + etatDoc.nom : " — sans titre") + (etatDoc.modifie ? " *" : "");
      c.querySelector(".tt-nom").textContent = etatDoc.nom || "non enregistré";
    };
    majTitre();
    if (nom) api("/api/documents/" + encodeURIComponent(nom)).then((d) => { page.innerHTML = d.html || ""; }).catch((e) => toast(e.message));
    else page.innerHTML = "<p><br></p>";
    page.addEventListener("input", () => { etatDoc.modifie = true; majTitre(); });

    const cmd = (nomCmd, val) => { page.focus(); document.execCommand(nomCmd, false, val); etatDoc.modifie = true; majTitre(); };
    c.querySelector(".tt-outils").addEventListener("mousedown", (e) => { if (e.target.closest("button")) e.preventDefault(); });
    c.querySelectorAll("[data-cmd]").forEach((b) => b.addEventListener("click", () => cmd(b.dataset.cmd)));
    c.querySelector("[data-bloc]").addEventListener("change", (e) => { cmd("formatBlock", e.target.value); });
    c.querySelector("[data-taille]").addEventListener("change", (e) => { if (e.target.value) cmd("fontSize", e.target.value); });

    async function enregistrer(sousNom) {
      let n = sousNom || etatDoc.nom;
      if (!n) {
        const rep = prompt("Nom du document :", "");
        if (rep === null) return false;
        n = rep.trim();
      }
      if (!nomOk(n)) { toast("Nom invalide : donne un nom sans / ni point au début"); return false; }
      try { await post("/api/documents/" + encodeURIComponent(n), { html: page.innerHTML }); }
      catch (e) { toast("Enregistrement impossible : " + e.message); return false; }
      const ancien = etatDoc.cle;
      etatDoc.nom = n; etatDoc.modifie = false;
      if (ancien !== "doc:" + n) {
        window.Bureau.retirerFenetre(ancien);
        etatDoc.cle = "doc:" + n;
        f.dataset.cle = etatDoc.cle;
        window.Bureau.enregistrerFenetre(etatDoc.cle, f);
      }
      majTitre();
      toast("Document « " + n + " » enregistré dans Documents");
      await rafraichir();
      return true;
    }
    f.ttEnregistrer = enregistrer;
    c.querySelector('[data-tt="enregistrer"]').addEventListener("click", () => enregistrer());
    c.querySelector('[data-tt="nouveau"]').addEventListener("click", () => ouvrirTraitement(null));
    c.querySelector('[data-tt="ouvrir"]').addEventListener("click", () => dialogueOuvrir(async (n) => {
      if (etatDoc.modifie && (page.textContent.trim() || etatDoc.nom) && confirm("Enregistrer les modifications avant d'ouvrir un autre document ?")) await enregistrer();
      ouvrirTraitement(n);
    }));
    c.querySelector('[data-tt="appli"]').addEventListener("click", async () => {
      const rep = prompt("Nom de l'application sur le Bureau :", etatDoc.nom || "");
      if (rep === null) return;
      const n = rep.trim();
      if (!nomOk(n)) { toast("Nom invalide"); return; }
      await enregistrer(etatDoc.nom || n);
      const html = '<div class="document" style="max-width:800px;margin:30px auto;padding:30px 40px;background:#fff;font-family:serif;font-size:16px;line-height:1.5">' + page.innerHTML + "</div>";
      try {
        await post("/api/projets/" + encodeURIComponent(n), { html, css: "body{background:#e8e8e8;margin:0}", js: "" });
        toast("Application « " + n + " » créée sur le Bureau");
        window.dispatchEvent(new Event("atelier:projets"));
        await rafraichir();
      } catch (e) { toast("Impossible : " + e.message); }
    });
    setTimeout(() => page.focus(), 50);
    return f;
  }
  async function dialogueOuvrir(cb) {
    let docs = [];
    try { docs = (await api("/api/documents")).documents; } catch (e) {}
    const corps = document.createElement("div");
    corps.className = "dossier";
    if (!docs.length) corps.appendChild(vide("Aucun document dans Documents."));
    const f = creerFenetre("dlg:ouvrir-doc", "Ouvrir un document", corps, { largeur: 420, hauteur: 360 });
    docs.forEach((d) => {
      const l = ligne("📄", d.nom, "");
      l.dataset.nom = d.nom;
      const ouvrir = () => { f.querySelector(".fermer").click(); cb(d.nom); };
      l.addEventListener("dblclick", ouvrir);
      l.appendChild(bouton("Ouvrir", ouvrir));
      corps.appendChild(l);
    });
  }
  function ttActive() {
    const a = document.activeElement;
    const f = a && a.closest ? a.closest(".fenetre-tt") : null;
    if (f) return f;
    let best = null, z = -1;
    document.querySelectorAll(".fenetre-tt.active").forEach((x) => { if (!x.hidden && Number(x.style.zIndex || 0) >= z) { z = Number(x.style.zIndex || 0); best = x; } });
    return best;
  }

  /* ================= Menu libre (clic droit) ================= */
  let menuEl = null;
  function menuLibre(items, x, y) {
    fermerMenuLibre();
    menuEl = document.createElement("div");
    menuEl.className = "menu-ctx menu-libre";
    items.forEach((it) => {
      const b = document.createElement("button");
      b.textContent = it.texte;
      if (it.desactive) b.disabled = true;
      b.addEventListener("mousedown", (e) => e.preventDefault());
      b.addEventListener("click", (e) => { e.stopPropagation(); fermerMenuLibre(); it.action(); });
      menuEl.appendChild(b);
    });
    document.body.appendChild(menuEl);
    menuEl.style.left = Math.max(0, Math.min(x, window.innerWidth - menuEl.offsetWidth - 4)) + "px";
    menuEl.style.top = Math.max(0, Math.min(y, window.innerHeight - menuEl.offsetHeight - 4)) + "px";
  }
  function fermerMenuLibre() { if (menuEl) { menuEl.remove(); menuEl = null; } }
  document.addEventListener("click", fermerMenuLibre);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") fermerMenuLibre(); });

  /* ================= Copier / couper / coller ================= */
  function estChamp(t) {
    return t && (t.tagName === "TEXTAREA" || (t.tagName === "INPUT" && /^(text|search|url|tel|password|email|number)?$/i.test(t.type || "")));
  }
  function editable(t) { return !!(estChamp(t) || (t && t.isContentEditable)); }
  document.addEventListener("focusin", (e) => { if (editable(e.target)) dernierChamp = e.target; });

  async function lirePresse() {
    // 0.1.5 : d'abord le presse-papiers système (partagé avec toutes les applications et CopyQ)
    try {
      const o = await (await fetch("/api/presse", { cache: "no-store" })).json();
      if (o.texte) { presse = o.texte; return o.texte; }
    } catch (e) {}
    try {
      if (navigator.clipboard && navigator.clipboard.readText) {
        const t = await navigator.clipboard.readText();
        if (t) return t;
      }
    } catch (e) {}
    return presse;
  }
  async function ecrirePresse(t) {
    presse = t;
    try { await fetch("/api/presse", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ texte: t }) }); } catch (e) {}
    try { if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(t); } catch (e) {}
  }
  function selectionDe(t) {
    if (estChamp(t) && t.selectionStart != null) return t.value.substring(t.selectionStart, t.selectionEnd);
    const tt = t && t.closest && t.closest(".tt");
    const s = window.getSelection();
    if (tt && s.rangeCount && !tt.contains(s.anchorNode)) return "";
    return String(s);
  }
  function insererDans(t, txt) {
    if (!t) return;
    t.focus();
    if (estChamp(t) && t.selectionStart != null) {
      const s = t.selectionStart, e = t.selectionEnd;
      t.value = t.value.substring(0, s) + txt + t.value.substring(e);
      t.selectionStart = t.selectionEnd = s + txt.length;
      t.dispatchEvent(new Event("input", { bubbles: true }));
      return;
    }
    document.execCommand("insertText", false, txt);
  }
  function supprimerSelection(t) {
    if (estChamp(t) && t.selectionStart != null) {
      const s = t.selectionStart, e = t.selectionEnd;
      t.value = t.value.substring(0, s) + t.value.substring(e);
      t.selectionStart = t.selectionEnd = s;
      t.dispatchEvent(new Event("input", { bubbles: true }));
    } else document.execCommand("delete");
  }
  document.addEventListener("copy", (e) => {
    const t = selectionDe(document.activeElement);
    if (t) { presse = t; try { e.clipboardData.setData("text/plain", t); } catch (x) {} }
    setTimeout(() => { fetch("/api/presse", { cache: "no-store" }).then((r) => r.json()).then((o) => { if (o.texte) presse = o.texte; }).catch(() => {}); }, 100);
  }, true);
  document.addEventListener("cut", (e) => { const t = selectionDe(document.activeElement); if (t) presse = t; }, true);
  document.addEventListener("paste", (e) => { try { const t = e.clipboardData && e.clipboardData.getData("text/plain"); if (t) presse = t; } catch (x) {} }, true);

  async function copier(cible, couper) {
    if (cible && cible.iframe) {
      cible.iframe.contentWindow.postMessage(couper ? { iaCouper: true } : { iaCopier: true }, "*");
      setTimeout(async () => { if (presse) { try { await navigator.clipboard.writeText(presse); } catch (e) {} } toast(couper ? "Coupé" : "Copié"); }, 150);
      return;
    }
    const t = cible && cible.champ ? cible.champ : dernierChamp;
    if (!t) return;
    const s = selectionDe(t);
    if (!s) return;
    await ecrirePresse(s);
    if (couper && editable(t)) { t.focus(); supprimerSelection(t); }
    toast(couper ? "Coupé" : "Copié");
  }
  async function coller(cible) {
    const txt = await lirePresse();
    if (!txt) { toast("Le presse-papiers est vide"); return; }
    if (cible && cible.iframe) { cible.iframe.contentWindow.postMessage({ iaInserer: txt }, "*"); return; }
    const t = cible && cible.champ ? cible.champ : dernierChamp;
    insererDans(t, txt);
  }

  window.addEventListener("message", async (e) => {
    const d = e.data || {};
    if (!d || typeof d !== "object") return;
    const ifr = [...document.querySelectorAll(".fenetre iframe")].find((i) => i.contentWindow === e.source);
    if (!ifr) return;
    derniereFenetre = ifr.closest(".fenetre");
    if (typeof d.iaPresse === "string" && d.iaPresse) { presse = d.iaPresse; try { if (navigator.clipboard) await navigator.clipboard.writeText(presse); } catch (x) {} }
    if (d.iaColler) {
      const txt = await lirePresse();
      if (txt) ifr.contentWindow.postMessage({ iaInserer: txt }, "*");
    }
    if (d.iaMenu) {
      const r = ifr.getBoundingClientRect();
      const cible = { iframe: ifr };
      menuLibre([
        { texte: "Couper", action: () => copier(cible, true) },
        { texte: "Copier", action: () => copier(cible, false) },
        { texte: "Coller", action: () => coller(cible) },
      ], r.left + d.iaMenu.x, r.top + d.iaMenu.y);
    }
  });

  document.addEventListener("keydown", (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const k = (e.key || "").toLowerCase();
    if (k === "c" || k === "x") {
      const a = document.activeElement;
      if (a && a.tagName === "IFRAME") return;
      const s = selectionDe(a);
      if (s) presse = s;
    }
    if (k === "v") {
      // Secours : si le collage natif n'a rien inséré, on colle le presse-papiers interne.
      const a = document.activeElement;
      if (!editable(a) || !presse) return;
      const avant = estChamp(a) ? a.value : a.innerHTML;
      setTimeout(() => {
        const apres = estChamp(a) ? a.value : a.innerHTML;
        if (apres === avant && presse) insererDans(a, presse);
      }, 60);
    }
  }, true);

  document.addEventListener("contextmenu", (e) => {
    const t = e.target;
    if (!t.closest || t.closest(".menu-ctx") || t.closest(".icone") || t.closest(".dossier-ligne")) return;
    const champ = editable(t) ? t : null;
    const dansTT = t.closest(".tt");
    const dansIA = t.closest("#panneauIA");
    if (!champ && !dansTT && !dansIA) return;
    e.preventDefault();
    let c = champ;
    if (!c && dansTT) c = dansTT.querySelector(".tt-page");
    if (!c && dansIA) c = dernierChamp && dansIA.contains(dernierChamp) ? dernierChamp : $("question");
    if (c && editable(c) && document.activeElement !== c && !champ) { try { c.focus(); } catch (x) {} }
    const cible = { champ: c };
    const sel = c ? selectionDe(c) : "";
    menuLibre([
      { texte: "Couper", action: () => copier(cible, true), desactive: !sel || !editable(c) },
      { texte: "Copier", action: () => copier(cible, false), desactive: !sel },
      { texte: "Coller", action: () => coller(cible) },
    ], e.clientX, e.clientY);
  });

  /* ================= Panneau IA jamais fermable ================= */
  document.addEventListener("keydown", (e) => {
    const k = (e.key || "").toLowerCase();
    if (((e.ctrlKey || e.metaKey) && (k === "w" || k === "q")) || (e.altKey && k === "f4")) {
      e.preventDefault(); e.stopPropagation();
    }
    if ((e.ctrlKey || e.metaKey) && k === "s") {
      const f = ttActive();
      const a = document.activeElement;
      if (f && f.ttEnregistrer && (f.contains(a) || (f.classList.contains("active") && a.closest && a.closest("#bureau")))) {
        e.preventDefault(); e.stopImmediatePropagation();
        f.ttEnregistrer();
      }
    }
  }, true);

  /* ================= Sélecteur de clavier ================= */
  const NOMS = { fr: "AZERTY (fr)", us: "QWERTY (us)", es: "Español (es)" };
  let selecteur = null;
  function creerSelecteur() {
    const barre = document.querySelector("#panneauIA header");
    selecteur = document.createElement("label");
    selecteur.className = "clavier-choix";
    selecteur.title = "Disposition du clavier (Alt+Maj pour changer)";
    selecteur.innerHTML = '⌨ <select id="choixClavier"><option value="fr">AZERTY (fr)</option><option value="us">QWERTY (us)</option><option value="es">Español (es)</option></select>';
    barre.insertBefore(selecteur, $("btnReplier"));
    selecteur.querySelector("select").addEventListener("change", async (ev) => {
      const d = ev.target.value;
      try {
        const o = await post("/api/clavier", { disposition: d });
        etat.clavier = d;
        toast("Clavier : " + NOMS[d] + (o.applique ? "" : " (choix enregistré)"));
      } catch (e) { toast("Clavier : " + e.message); }
    });
  }
  function majSelecteur() {
    if (selecteur && document.activeElement !== selecteur.querySelector("select")) selecteur.querySelector("select").value = etat.clavier || "fr";
  }

  /* ================= Menu des icônes : épinglage ================= */
  const menuCtx = $("menuCtx");
  const bPin = document.createElement("button");
  bPin.dataset.action = "epingler";
  bPin.textContent = "Retirer du Bureau";
  menuCtx.insertBefore(bPin, menuCtx.querySelector('[data-action="supprimer"]'));
  let nomMenu = null;
  document.addEventListener("contextmenu", (e) => {
    const ic = e.target.closest && e.target.closest(".icone[data-nom]");
    if (ic) {
      nomMenu = ic.dataset.nom;
      bPin.textContent = (etat.non_epingles || []).includes(nomMenu) ? "Épingler au Bureau" : "Retirer du Bureau";
    }
  }, true);
  bPin.addEventListener("click", (e) => {
    e.stopPropagation();
    menuCtx.hidden = true;
    if (!nomMenu) return;
    epingler(nomMenu, (etat.non_epingles || []).includes(nomMenu));
  });
  menuCtx.querySelector('[data-action="supprimer"]').addEventListener("click", () => { setTimeout(rafraichir, 800); });

  creerSelecteur();
  rafraichir();
  setInterval(rafraichir, 5000);
  window.BureauV12.ouvrirTraitement = ouvrirTraitement;
  window.BureauV12.rafraichir = rafraichir;
  window.BureauV12.presse = () => presse;
  window.BureauV12.coller = coller;

  /* ================= Alimentation (Veille / Redémarrer / Éteindre) & Horloge ================= */
  (function initAlimentationEtHorloge() {
    const btn = $("btnAlimentation");
    const dlg = $("dlgAlimentation");
    const choix = $("alimChoix");
    const conf = $("alimConfirm");
    const confTxt = $("alimConfirmTxt");
    const btnOui = $("btnAlimOui");
    const btnRetour = $("btnAlimRetour");
    const btnFermer = $("btnAlimFermer");
    let actionChoisie = null;
    const LIBELLES = {
      suspend: "Mettre l'ordinateur en veille maintenant ?",
      reboot: "Redémarrer l'ordinateur maintenant ?",
      poweroff: "Éteindre l'ordinateur maintenant ?",
    };
    function resetDlg() {
      actionChoisie = null;
      if (choix) choix.hidden = false;
      if (conf) conf.hidden = true;
    }
    if (btn && dlg) {
      btn.addEventListener("click", () => { resetDlg(); dlg.showModal(); });
      btnFermer.addEventListener("click", () => { resetDlg(); dlg.close(); });
      btnRetour.addEventListener("click", resetDlg);
      choix.querySelectorAll("button[data-alim]").forEach((b) => {
        b.addEventListener("click", () => {
          actionChoisie = b.dataset.alim;
          confTxt.textContent = LIBELLES[actionChoisie] || "Confirmer ?";
          choix.hidden = true;
          conf.hidden = false;
        });
      });
      btnOui.addEventListener("click", async () => {
        if (!actionChoisie) return;
        const a = actionChoisie;
        dlg.close();
        toast(a === "suspend" ? "Mise en veille…" : a === "reboot" ? "Redémarrage…" : "Extinction…");
        try { await post("/api/systeme/alimentation", { action: a }); }
        catch (e) { toast("Erreur alimentation : " + e.message); }
      });
    }
    const horloge = $("horlogeBureau");
    function majHorloge() {
      if (!horloge) return;
      const d = new Date();
      horloge.textContent = d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
      horloge.title = d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    }
    majHorloge();
    setInterval(majHorloge, 15000);
  })();
})();
