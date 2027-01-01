/* Bureau : icônes des applications enregistrées, fenêtres, repli du panneau IA */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const icones = $("icones");
  const bureau = $("bureau");
  const fenetres = $("fenetres");
  let liste = [];
  let choisie = null;
  let zTop = 10;
  let decalage = 0;
  const ouvertes = new Map();

  function toast(t) {
    const el = $("toast");
    el.textContent = t; el.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(() => { el.hidden = true; }, 2500);
  }

  /* ---------- Repli du panneau IA (mémorisé) ---------- */
  function appliquerRepli(replie) {
    document.body.classList.toggle("ia-replie", replie);
    try { localStorage.setItem("ia-panneau-replie", replie ? "1" : "0"); } catch (e) {}
  }
  try { appliquerRepli(localStorage.getItem("ia-panneau-replie") === "1"); } catch (e) {}
  $("btnReplier").addEventListener("click", () => appliquerRepli(true));
  $("btnIA").addEventListener("click", () => { appliquerRepli(false); $("question").focus(); });
  window.AtelierIA = { afficherIA: () => appliquerRepli(false) };

  /* ---------- Liste des applications ---------- */
  async function chargerListe() {
    let projets = [];
    try {
      const o = await (await fetch("/api/projets")).json();
      projets = o.projets.map((p) => ({ nom: p.nom, modifie: p.modifie }));
    } catch (e) {}
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k.startsWith("ia-projet-") && !projets.some((p) => p.nom === k.slice(10))) projets.push({ nom: k.slice(10), local: true });
      }
    } catch (e) {}
    projets.sort((a, b) => a.nom.localeCompare(b.nom, "fr", { sensitivity: "base" }));
    liste = projets;
    dessiner();
  }

  function couleur(nom) {
    let h = 0;
    for (const c of nom) h = (h * 31 + c.charCodeAt(0)) % 360;
    return "hsl(" + h + ",55%,45%)";
  }

  function dessiner() {
    icones.innerHTML = "";
    if (window.BureauV12) window.BureauV12.avantDessin(icones);
    const visibles = window.BureauV12 ? liste.filter((p) => window.BureauV12.surBureau(p)) : liste;
    $("nbApplis").textContent = liste.length ? liste.length + (liste.length > 1 ? " applications" : " application") : "";
    if (!visibles.length) {
      const v = document.createElement("div");
      v.className = "vide-bureau";
      v.textContent = "Aucune application pour l'instant. Crée-en une avec l'IA puis clique sur « Enregistrer » : elle apparaîtra ici.";
      icones.appendChild(v);
    }
    visibles.forEach((p) => {
      const d = document.createElement("div");
      d.className = "icone" + (choisie === p.nom ? " choisie" : "");
      d.tabIndex = 0;
      d.dataset.nom = p.nom;
      d.title = p.nom;
      const img = document.createElement("div");
      img.className = "img";
      img.style.background = couleur(p.nom);
      img.textContent = (p.nom.trim()[0] || "?").toUpperCase();
      const n = document.createElement("div");
      n.className = "nom";
      n.textContent = p.nom + (p.local ? " (navigateur)" : "");
      d.append(img, n);
      d.addEventListener("click", (e) => { e.stopPropagation(); choisir(p.nom); });
      d.addEventListener("dblclick", (e) => { e.stopPropagation(); lancer(p); });
      d.addEventListener("keydown", (e) => {
        if (e.key === "Enter") lancer(p);
        if (e.key === "F2") renommer(p);
        if (e.key === "Delete") supprimer(p);
        if (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")) { const r = d.getBoundingClientRect(); menu(p, r.left + 20, r.top + 20); }
      });
      d.addEventListener("contextmenu", (e) => { e.preventDefault(); e.stopPropagation(); choisir(p.nom); menu(p, e.clientX, e.clientY); });
      icones.appendChild(d);
    });
  }
  function choisir(nom) {
    choisie = nom;
    icones.querySelectorAll(".icone").forEach((x) => x.classList.toggle("choisie", x.dataset.nom === nom));
  }
  icones.addEventListener("click", () => choisir(null));

  /* ---------- Menu contextuel ---------- */
  const menuCtx = $("menuCtx");
  let menuProjet = null;
  function menu(p, x, y) {
    menuProjet = p;
    menuCtx.hidden = false;
    const w = menuCtx.offsetWidth, h = menuCtx.offsetHeight;
    menuCtx.style.left = Math.min(x, window.innerWidth - w - 4) + "px";
    menuCtx.style.top = Math.min(y, window.innerHeight - h - 4) + "px";
  }
  function fermerMenu() { menuCtx.hidden = true; }
  document.addEventListener("click", fermerMenu);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") fermerMenu(); });
  menuCtx.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b || !menuProjet) return;
    const p = menuProjet; fermerMenu();
    ({ lancer, fenetre: ouvrirNavigateur, modifier, renommer, exporter, supprimer })[b.dataset.action](p);
  });

  /* ---------- Actions ---------- */
  async function contenuLocal(p) {
    try { return JSON.parse(localStorage.getItem("ia-projet-" + p.nom)); } catch (e) { return null; }
  }
  function docLocal(d, nom) {
    const css = d.css && d.css.trim() ? "<style>" + d.css + "</style>" : "";
    const js = d.js && d.js.trim() ? "<scr" + "ipt>" + d.js + "</scr" + "ipt>" : "";
    const pont = "<scr" + "ipt>document.addEventListener('keydown',function(e){if(e.key==='Escape'){try{parent.postMessage({iaFermer:true},'*')}catch(x){}}},true);</scr" + "ipt>";
    const jsApp = js + pont;
    if (/<html[\s>]/i.test(d.html || "")) return d.html + css + jsApp;
    return "<!DOCTYPE html><html lang=\"fr\"><head><meta charset=\"utf-8\"><title>" + nom + "</title>" + css + "</head><body>" + (d.html || "") + jsApp + "</body></html>";
  }

  async function lancer(p) {
    if (ouvertes.has(p.nom)) { const f = ouvertes.get(p.nom); f.hidden = false; activer(f); return; }
    const f = document.createElement("div");
    f.className = "fenetre";
    const tete = document.createElement("div"); tete.className = "fenetre-tete";
    const titre = document.createElement("span"); titre.className = "titre"; titre.textContent = p.nom;
    const bRech = document.createElement("button"); bRech.textContent = "⟳"; bRech.title = "Recharger";
    const bIA = document.createElement("button"); bIA.textContent = "✦ IA"; bIA.title = "Revenir à l'IA";
    const bMin = document.createElement("button"); bMin.textContent = "—"; bMin.title = "Réduire";
    const bMax = document.createElement("button"); bMax.textContent = "□"; bMax.title = "Agrandir / restaurer";
    const bFerm = document.createElement("button"); bFerm.textContent = "✕ Fermer"; bFerm.title = "Fermer (Échap)"; bFerm.className = "fermer";
    tete.append(titre, bRech, bIA, bMin, bMax, bFerm);
    const ifr = document.createElement("iframe");
    ifr.setAttribute("sandbox", "allow-scripts allow-modals allow-forms allow-pointer-lock");
    ifr.title = p.nom;
    f.append(tete, ifr);
    const rb = bureau.getBoundingClientRect();
    const L = Math.max(280, Math.min(rb.width - 40, Math.round(rb.width * 0.7)));
    const H = Math.max(200, Math.min(rb.height - 120, Math.round(rb.height * 0.7)));
    f.style.width = L + "px"; f.style.height = H + "px";
    f.style.left = (20 + (decalage % 6) * 26) + "px";
    f.style.top = (56 + (decalage % 6) * 26) + "px";
    decalage++;
    fenetres.appendChild(f);
    ouvertes.set(p.nom, f);
    activer(f);
    f.addEventListener("mousedown", () => activer(f));

    async function charger() {
      if (p.local) {
        const d = await contenuLocal(p);
        ifr.srcdoc = d ? docLocal(d, p.nom) : "<p>Application introuvable</p>";
      } else {
        ifr.src = "/applis/" + encodeURIComponent(p.nom) + ".html?t=" + Date.now();
      }
    }
    charger();
    bRech.addEventListener("click", charger);
    bIA.addEventListener("click", () => { if (window.AtelierIA) window.AtelierIA.afficherIA(); const z = $("saisie") || document.querySelector("#messages"); if (z && z.focus) z.focus(); });
    bMin.addEventListener("click", () => { f.hidden = true; majTaches(); });
    bMax.addEventListener("click", () => {
      if (f.dataset.max) {
        Object.assign(f.style, JSON.parse(f.dataset.max)); delete f.dataset.max;
      } else {
        f.dataset.max = JSON.stringify({ left: f.style.left, top: f.style.top, width: f.style.width, height: f.style.height });
        Object.assign(f.style, { left: "0px", top: "46px", width: rb.width + "px", height: (bureau.clientHeight - 46 - $("barreTaches").offsetHeight) + "px" });
      }
    });
    bFerm.addEventListener("click", () => { f.remove(); ouvertes.delete(p.nom); majTaches(); });

    // Déplacement
    tete.addEventListener("mousedown", (e) => {
      if (e.target.closest("button")) return;
      e.preventDefault();
      const x0 = e.clientX, y0 = e.clientY, l0 = f.offsetLeft, t0 = f.offsetTop;
      f.classList.add("bouge");
      const mv = (ev) => {
        f.style.left = Math.max(-L + 80, Math.min(bureau.clientWidth - 60, l0 + ev.clientX - x0)) + "px";
        f.style.top = Math.max(46, Math.min(bureau.clientHeight - 40, t0 + ev.clientY - y0)) + "px";
      };
      const up = () => { f.classList.remove("bouge"); document.removeEventListener("mousemove", mv); document.removeEventListener("mouseup", up); };
      document.addEventListener("mousemove", mv);
      document.addEventListener("mouseup", up);
    });
    majTaches();
  }
  function activer(f) {
    fenetres.querySelectorAll(".fenetre").forEach((x) => x.classList.remove("active"));
    f.classList.add("active");
    f.style.zIndex = ++zTop;
    majTaches();
  }
  function majTaches() {
    const bt = $("barreTaches"); bt.innerHTML = "";
    ouvertes.forEach((f, nom) => {
      const b = document.createElement("button");
      b.textContent = nom;
      if (f.hidden) b.style.opacity = ".6";
      b.addEventListener("click", () => { if (!f.hidden && f.classList.contains("active")) { f.hidden = true; } else { f.hidden = false; activer(f); } majTaches(); });
      bt.appendChild(b);
    });
  }

  function ouvrirNavigateur(p) {
    // Toujours dans la page : en mode kiosque, une nouvelle fenêtre du navigateur
    // passerait en plein écran et masquerait l'IA.
    lancer(p);
  }
  function fermerActive() {
    let cible = null, z = -1;
    ouvertes.forEach((f) => { if (!f.hidden && Number(f.style.zIndex || 0) >= z) { z = Number(f.style.zIndex || 0); cible = f; } });
    if (!cible) return false;
    const b = cible.querySelector(".fermer");
    if (b) b.click();
    return true;
  }
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && fermerActive()) { e.preventDefault(); }
  }, true);
  // Échap depuis l'intérieur de l'application (iframe)
  window.addEventListener("message", (e) => { if (e.data && e.data.iaFermer) fermerActive(); });

  async function chargerDansEditeur(p) {
    let d = null;
    if (!p.local) { try { const r = await fetch("/api/projets/" + encodeURIComponent(p.nom)); if (r.ok) d = await r.json(); } catch (e) {} }
    if (!d) d = await contenuLocal(p);
    if (!d) { toast("Application introuvable"); return; }
    $("code-html").value = d.html || ""; $("code-css").value = d.css || ""; $("code-js").value = d.js || "";
    $("nomProjet").value = p.nom;
    ["code-html", "code-css", "code-js"].forEach((id) => $(id).dispatchEvent(new Event("input")));
    if (window.AtelierApp && window.AtelierApp.selectionnerCible) window.AtelierApp.selectionnerCible(p.nom);
  }
  async function modifier(p) {
    appliquerRepli(false);
    await chargerDansEditeur(p);
    toast("« " + p.nom + " » ouvert dans l'éditeur");
  }
  async function renommer(p) {
    const n = prompt("Nouveau nom pour « " + p.nom + " » :", p.nom);
    if (n === null) return;
    const nom = n.trim();
    if (!nom || /[\/\\]/.test(nom) || nom.startsWith(".")) { toast("Nom invalide"); return; }
    if (nom === p.nom) return;
    if (!p.local) {
      try {
        const r = await fetch("/api/renommer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ancien: p.nom, nouveau: nom }) });
        const o = await r.json();
        if (!r.ok) { toast(o.erreur || "Renommage impossible"); return; }
      } catch (e) { toast("Serveur indisponible"); return; }
    }
    try {
      const l = localStorage.getItem("ia-projet-" + p.nom);
      if (l) { const d = JSON.parse(l); d.nom = nom; localStorage.setItem("ia-projet-" + nom, JSON.stringify(d)); localStorage.removeItem("ia-projet-" + p.nom); }
    } catch (e) {}
    if (ouvertes.has(p.nom)) { const f = ouvertes.get(p.nom); ouvertes.delete(p.nom); ouvertes.set(nom, f); f.querySelector(".titre").textContent = nom; f.querySelector("iframe").title = nom; }
    if ($("nomProjet").value.trim() === p.nom) $("nomProjet").value = nom;
    if (choisie === p.nom) choisie = nom;
    await chargerListe(); majTaches();
    toast("Renommée en « " + nom + " »");
  }
  async function supprimer(p) {
    if (!confirm("Supprimer l'application « " + p.nom + " » ?")) return;
    if (!p.local) { try { await fetch("/api/projets/" + encodeURIComponent(p.nom), { method: "DELETE" }); } catch (e) {} }
    try { localStorage.removeItem("ia-projet-" + p.nom); } catch (e) {}
    if (ouvertes.has(p.nom)) { ouvertes.get(p.nom).remove(); ouvertes.delete(p.nom); }
    await chargerListe(); majTaches();
    toast("« " + p.nom + " » supprimée");
  }
  async function exporter(p) {
    let d = null;
    if (!p.local) { try { const r = await fetch("/api/projets/" + encodeURIComponent(p.nom)); if (r.ok) d = await r.json(); } catch (e) {} }
    if (!d) d = await contenuLocal(p);
    if (d && window.exporterProjetServeur) { window.exporterProjetServeur(p.nom, d); return; }
    toast("Application introuvable");
  }

  window.Bureau = { lancer, chargerListe, supprimer, renommer, modifier, exporter, toast, fermerActive,
    get liste() { return liste; }, fenetres, activer: (f) => activer(f), majTaches,
    enregistrerFenetre: (nom, f) => { ouvertes.set(nom, f); }, retirerFenetre: (nom) => { ouvertes.delete(nom); },
    estOuverte: (nom) => ouvertes.get(nom), suivantDecalage: () => decalage++ };

  /* ---------- Synchronisation ---------- */
  window.addEventListener("atelier:projets", chargerListe);
  setInterval(chargerListe, 4000);
  chargerListe();
})();
