/* Atelier IA Code 0.1.6 — interface locale, sans dépendance externe */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const editeurs = { html: $("code-html"), css: $("code-css"), js: $("code-js") };
  const messagesEl = $("messages");
  const cibleBureauEl = $("cibleBureau");
  const btnVoirTemp = $("btnVoirTemp");
  let historique = [];
  let controleur = null;
  let minuteurApercu = null;
  let tempCourant = null;
  let tempListe = [];

  const EXEMPLE = {
    html: "<h1>Bonjour !</h1>\n<p>Modifie ce code ou demande à l'assistant de créer une application.</p>\n<button id=\"btn\">Clique ici</button>\n<p id=\"sortie\"></p>",
    css: "body {\n  font-family: sans-serif;\n  text-align: center;\n  padding-top: 40px;\n  background: #f4f6fb;\n}\nbutton {\n  padding: 8px 16px;\n  font-size: 16px;\n}",
    js: "let n = 0;\ndocument.getElementById(\"btn\").addEventListener(\"click\", () => {\n  n++;\n  document.getElementById(\"sortie\").textContent = \"Clics : \" + n;\n});"
  };

  function toast(t) {
    const el = $("toast");
    el.textContent = t; el.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(() => { el.hidden = true; }, 3200);
  }

  /* ---------- Aperçu ---------- */
  function documentComplet() {
    const html = editeurs.html.value, css = editeurs.css.value, js = editeurs.js.value;
    const style = css.trim() ? "\n<style>\n" + css + "\n</style>\n" : "";
    const script = js.trim() ? "\n<script>\n" + js.replace(/<\/script/gi, "<\\/script") + "\n<\/script>\n" : "";
    const capture = "<script>window.onerror=function(m,s,l){parent.postMessage({iaErreur:m+' (ligne '+l+')'},'*')};<\/script>";
    let out;
    if (/<html[\s>]/i.test(html)) {
      out = html;
      if (/<head[\s>]/i.test(out)) out = out.replace(/<head[^>]*>/i, (m) => m + capture);
      else out = capture + out;
      if (style) out = /<\/head>/i.test(out) ? out.replace(/<\/head>/i, () => style + "</head>") : style + out;
      if (script) out = /<\/body>/i.test(out) ? out.replace(/<\/body>/i, () => script + "</body>") : out + script;
    } else {
      out = "<!DOCTYPE html><html lang=\"fr\"><head><meta charset=\"utf-8\">" + capture + style + "</head><body>\n" + html + script + "</body></html>";
    }
    return out;
  }
  function rafraichir() {
    fetch("/api/testeur", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ html: editeurs.html.value, css: editeurs.css.value, js: editeurs.js.value, nom: $("nomProjet").value.trim() }) }).catch(() => {});
  }
  function planifierApercu() {
    clearTimeout(minuteurApercu);
    minuteurApercu = setTimeout(rafraichir, 600);
  }
  async function ouvrirTesteur() {
    rafraichir();
    try { await fetch("/api/testeur/ouvrir", { method: "POST" }); toast("Testeur de code ouvert"); }
    catch (e) { toast("Impossible d'ouvrir le testeur de code"); }
  }
  window.ouvrirTesteur = ouvrirTesteur;

  /* ---------- Éditeurs ---------- */
  document.querySelectorAll(".onglet").forEach((b) => b.addEventListener("click", () => {
    document.querySelectorAll(".onglet").forEach((x) => x.classList.toggle("actif", x === b));
    Object.entries(editeurs).forEach(([k, el]) => { el.hidden = k !== b.dataset.onglet; });
    editeurs[b.dataset.onglet].focus();
  }));
  Object.values(editeurs).forEach((el) => {
    el.addEventListener("input", () => { planifierApercu(); sauverBrouillon(); });
    el.addEventListener("keydown", (e) => {
      if (e.key === "Tab") {
        e.preventDefault();
        const s = el.selectionStart, f = el.selectionEnd;
        el.value = el.value.slice(0, s) + "  " + el.value.slice(f);
        el.selectionStart = el.selectionEnd = s + 2;
        planifierApercu();
      }
    });
  });
  $("btnApercu").addEventListener("click", ouvrirTesteur);
  $("btnAgrandirEditeur").addEventListener("click", () => {
    const grand = document.body.classList.toggle("editeur-grand");
    $("btnAgrandirEditeur").textContent = grand ? "⤡ Réduire" : "⤢ Agrandir";
  });

  function sauverBrouillon() {
    try {
      localStorage.setItem("ia-brouillon", JSON.stringify({ nom: $("nomProjet").value, html: editeurs.html.value, css: editeurs.css.value, js: editeurs.js.value }));
    } catch (e) {}
  }
  function chargerProjet(p) {
    editeurs.html.value = p.html || ""; editeurs.css.value = p.css || ""; editeurs.js.value = p.js || "";
    if (p.nom) $("nomProjet").value = p.nom;
    rafraichir(); sauverBrouillon();
  }

  /* ---------- Séparation HTML / CSS / JS ---------- */
  function separerCode(lang, code) {
    lang = (lang || "").toLowerCase();
    if (lang === "css") return { html: editeurs.html.value, css: code, js: editeurs.js.value };
    if (lang === "js" || lang === "javascript") return { html: editeurs.html.value, css: editeurs.css.value, js: code };
    if (/<html[\s>]|<!doctype/i.test(code)) {
      let styles = [], scripts = [];
      let reste = code.replace(/<style[^>]*>([\s\S]*?)<\/style>/gi, (m, c) => { styles.push(c.trim()); return ""; });
      reste = reste.replace(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi, (m, c) => { scripts.push(c.trim()); return ""; });
      return { html: reste.trim(), css: styles.join("\n\n"), js: scripts.join("\n\n") };
    }
    return { html: code, css: editeurs.css.value, js: editeurs.js.value };
  }

  function inserer(lang, code) {
    const p = separerCode(lang, code);
    editeurs.html.value = p.html;
    editeurs.css.value = p.css;
    editeurs.js.value = p.js;
    rafraichir(); sauverBrouillon();
    toast("Code inséré dans l'éditeur");
  }

  /* ---------- Fichiers temporaires (validation / refus) ---------- */
  async function majCiblesBureau() {
    if (!cibleBureauEl) return;
    const prev = cibleBureauEl.value;
    try {
      const o = await (await fetch("/api/projets")).json();
      const applis = (o.projets || []).map((p) => p.nom).sort((a, b) => a.localeCompare(b, "fr", { sensitivity: "base" }));
      cibleBureauEl.innerHTML = '<option value="">(Éditeur)</option>';
      applis.forEach((nom) => {
        const opt = document.createElement("option");
        opt.value = nom;
        opt.textContent = "📄 " + nom;
        cibleBureauEl.appendChild(opt);
      });
      if (applis.includes(prev)) cibleBureauEl.value = prev;
    } catch (e) {}
  }

  async function majTempBadge() {
    try {
      const o = await (await fetch("/api/temp", { cache: "no-store" })).json();
      tempListe = o.temporaires || [];
      if (btnVoirTemp) {
        btnVoirTemp.hidden = tempListe.length === 0;
        btnVoirTemp.textContent = "📝 Valider modif. (" + tempListe.length + ")";
      }
    } catch (e) {}
  }

  function afficherDiff(txt) {
    const el = $("tempDiff");
    el.innerHTML = "";
    const lignes = (txt || "(aucune différence détectée)").split("\n");
    lignes.forEach((l) => {
      const sp = document.createElement("span");
      if (l.startsWith("+++") || l.startsWith("---") || l.startsWith("@@")) sp.className = "diff-hdr";
      else if (l.startsWith("+")) sp.className = "diff-add";
      else if (l.startsWith("-")) sp.className = "diff-del";
      sp.textContent = l;
      el.appendChild(sp);
      el.appendChild(document.createTextNode("\n"));
    });
  }

  function ouvrirDlgTemp(item) {
    if (!item) return;
    tempCourant = item;
    $("tempTitre").textContent = "Modification temporaire : « " + item.nom + " »";
    $("tempResume").textContent = "+" + (item.ajouts || 0) + " / -" + (item.suppressions || 0) + " lignes — le fichier d'origine sur le Bureau n'est pas modifié tant que tu ne valides pas.";
    afficherDiff(item.diff);
    const dlg = $("dlgTemp");
    if (!dlg.open) dlg.showModal();
  }

  async function proposerModificationTemp(nom, lang, code) {
    const p = separerCode(lang, code);
    try {
      const r = await fetch("/api/temp/proposer", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "appli", nom, html: p.html, css: p.css, js: p.js }),
      });
      const o = await r.json();
      if (!r.ok) throw new Error(o.erreur || "erreur");
      await majTempBadge();
      ouvrirDlgTemp(o.temporaire);
      toast("Fichier temporaire créé pour « " + nom + " » — à valider ou refuser");
    } catch (e) {
      toast("Modification temporaire : " + e.message);
    }
  }

  if (btnVoirTemp) {
    btnVoirTemp.addEventListener("click", async () => {
      await majTempBadge();
      if (tempListe.length) ouvrirDlgTemp(tempListe[0]);
    });
  }
  $("btnTempFermer").addEventListener("click", () => $("dlgTemp").close());
  $("btnTempTester").addEventListener("click", async () => {
    if (!tempCourant) return;
    try {
      await fetch("/api/temp/tester", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: tempCourant.id }) });
      toast("Version temporaire ouverte dans le testeur");
    } catch (e) { toast("Impossible d'ouvrir le testeur"); }
  });
  $("btnTempValider").addEventListener("click", async () => {
    if (!tempCourant) return;
    try {
      const r = await fetch("/api/temp/valider", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: tempCourant.id }) });
      const o = await r.json();
      if (!r.ok) throw new Error(o.erreur || "erreur");
      $("dlgTemp").close();
      toast("Modification validée pour « " + o.nom + " »");
      // Recharge dans l'éditeur si c'est le projet courant
      if ($("nomProjet").value.trim() === o.nom) {
        try { const d = await (await fetch("/api/projets/" + encodeURIComponent(o.nom))).json(); chargerProjet(Object.assign({ nom: o.nom }, d)); } catch (x) {}
      }
      tempCourant = null;
      await majTempBadge();
      window.dispatchEvent(new Event("atelier:projets"));
    } catch (e) { toast("Validation impossible : " + e.message); }
  });
  $("btnTempRefuser").addEventListener("click", async () => {
    if (!tempCourant) return;
    try {
      await fetch("/api/temp/refuser", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: tempCourant.id }) });
      $("dlgTemp").close();
      toast("Modification refusée — fichier d'origine inchangé");
      tempCourant = null;
      await majTempBadge();
    } catch (e) { toast("Erreur lors du refus"); }
  });

  if (cibleBureauEl) {
    cibleBureauEl.addEventListener("change", async () => {
      const nom = cibleBureauEl.value;
      if (!nom) return;
      try {
        const r = await fetch("/api/projets/" + encodeURIComponent(nom));
        if (r.ok) {
          const d = await r.json();
          chargerProjet(Object.assign({ nom }, d));
          toast("Fichier « " + nom + " » chargé pour modification temporaire");
        }
      } catch (e) {}
    });
  }

  /* ---------- Affichage des messages (auto-scroll du code en cours d'écriture) ---------- */
  function rendreAssistant(bulle, texte, fini) {
    bulle.innerHTML = "";
    const re = /```([\w+-]*)[^\S\n]*\n?([\s\S]*?)(```|$)/g;
    let pos = 0, m, dernierPre = null, dernierBloc = null;
    while ((m = re.exec(texte)) !== null) {
      const avant = texte.slice(pos, m.index);
      if (avant.trim()) { const p = document.createElement("div"); p.textContent = avant.trim(); bulle.appendChild(p); }
      const lang = m[1] || "html";
      const bloc = document.createElement("div"); bloc.className = "bloc";
      const tete = document.createElement("div"); tete.className = "bloc-tete";
      const lab = document.createElement("span"); lab.textContent = "Code " + lang.toUpperCase();
      tete.appendChild(lab);
      const ferme = m[3] === "```";
      const code = m[2].replace(/\n$/, "");
      dernierBloc = { lang, code };
      if (ferme || fini) {
        const actions = document.createElement("div"); actions.className = "bloc-actions";
        const b = document.createElement("button");
        b.className = "principal"; b.textContent = "Insérer dans l'éditeur";
        b.addEventListener("click", () => inserer(lang, code));
        actions.appendChild(b);
        const cible = (cibleBureauEl && cibleBureauEl.value) || "";
        if (cible) {
          const bt = document.createElement("button");
          bt.className = "btn-temp"; bt.textContent = "📝 Proposer pour « " + cible + " »";
          bt.addEventListener("click", () => proposerModificationTemp(cible, lang, code));
          actions.appendChild(bt);
        }
        tete.appendChild(actions);
      }
      const pre = document.createElement("pre"); pre.textContent = m[2];
      bloc.appendChild(tete); bloc.appendChild(pre); bulle.appendChild(bloc);
      dernierPre = pre;
      pos = re.lastIndex;
      if (!ferme) break;
    }
    const reste = texte.slice(pos);
    if (reste.trim() && !/```/.test(reste)) { const p = document.createElement("div"); p.textContent = reste.trim(); bulle.appendChild(p); }
    // 0.1.6 : pendant l'écriture du code, défile automatiquement vers le bas du bloc de code
    if (dernierPre && !fini) {
      dernierPre.scrollTop = dernierPre.scrollHeight;
    }
    messagesEl.scrollTop = messagesEl.scrollHeight;
    return dernierBloc;
  }

  function ajouterMessage(role, texte) {
    const d = document.createElement("div"); d.className = "msg " + role;
    const b = document.createElement("div"); b.className = "bulle";
    if (role === "user") b.textContent = texte; else rendreAssistant(b, texte, true);
    d.appendChild(b); messagesEl.appendChild(d);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    return b;
  }

  /* ---------- Chat ---------- */
  async function envoyer() {
    const q = $("question").value.trim();
    if (!q || controleur) return;
    $("question").value = "";
    ajouterMessage("user", q);
    const cible = cibleBureauEl ? cibleBureauEl.value : "";
    let contenu = q;
    if (($("joindreCode").checked || cible) && (editeurs.html.value.trim() || editeurs.css.value.trim() || editeurs.js.value.trim())) {
      contenu += "\n\nVoici mon code actuel :\n```html\n" + documentComplet().replace(/<script>window\.onerror[\s\S]*?<\/script>/, "") + "\n```";
    }
    historique.push({ role: "user", content: contenu });
    const bulle = ajouterMessage("assistant", "");
    bulle.classList.add("curseur");
    bulle.textContent = "Réflexion en cours…";
    controleur = new AbortController();
    $("btnStop").hidden = false; $("btnEnvoyer").disabled = true;
    let reponse = "";
    try {
      const r = await fetch("/api/chat", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: historique, cible_bureau: cible }), signal: controleur.signal
      });
      if (!r.ok) {
        let e = {}; try { e = await r.json(); } catch (x) {}
        throw new Error(e.erreur || ("Erreur " + r.status));
      }
      const lecteur = r.body.getReader();
      const dec = new TextDecoder();
      let tampon = "";
      while (true) {
        const { value, done } = await lecteur.read();
        if (done) break;
        tampon += dec.decode(value, { stream: true });
        const lignes = tampon.split("\n");
        tampon = lignes.pop();
        for (const l of lignes) {
          if (!l.trim()) continue;
          let o; try { o = JSON.parse(l); } catch (x) { continue; }
          if (o.error) throw new Error(o.error);
          if (o.info && window.ModesIA) { window.ModesIA.info(o, bulle); continue; }
          if (o.message && o.message.content) { reponse += o.message.content; rendreAssistant(bulle, reponse, false); }
        }
      }
    } catch (e) {
      if (e.name !== "AbortError") reponse += (reponse ? "\n\n" : "") + "⚠ " + e.message;
    }
    bulle.classList.remove("curseur");
    const blocFinal = rendreAssistant(bulle, reponse || "(aucune réponse)", true);
    if (reponse) historique.push({ role: "assistant", content: reponse });
    // Si un fichier du Bureau est ciblé et que l'IA a produit du code, propose automatiquement le fichier temporaire
    if (cible && blocFinal && blocFinal.code && blocFinal.code.trim()) {
      proposerModificationTemp(cible, blocFinal.lang, blocFinal.code);
    }
    controleur = null;
    $("btnStop").hidden = true; $("btnEnvoyer").disabled = false;
    $("question").focus();
  }
  $("btnEnvoyer").addEventListener("click", envoyer);
  $("btnStop").addEventListener("click", () => { if (controleur) controleur.abort(); });
  $("question").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); envoyer(); }
  });
  $("btnEffacerChat").addEventListener("click", () => {
    historique = [];
    messagesEl.querySelectorAll(".msg").forEach((m, i) => { if (i > 0) m.remove(); });
  });

  /* ---------- Projets & Export fiable ---------- */
  function nomValide() {
    let n = $("nomProjet").value.trim();
    if (!n) {
      const rep = prompt("Nom de l'application à enregistrer sur le Bureau :", "");
      if (rep === null) return null;
      n = rep.trim();
      if (!n) { toast("Donne un nom au projet"); $("nomProjet").focus(); return null; }
      $("nomProjet").value = n;
    }
    if (/[\/\\]/.test(n) || n.startsWith(".")) { toast("Nom invalide : pas de / ni de point au début"); return null; }
    return n;
  }
  function donnees() { return { html: editeurs.html.value, css: editeurs.css.value, js: editeurs.js.value }; }

  async function sauver() {
    const n = nomValide(); if (!n) return;
    try {
      const r = await fetch("/api/projets/" + encodeURIComponent(n), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(donnees()) });
      const o = await r.json();
      if (!r.ok) throw new Error(o.erreur || "erreur");
      toast("Application « " + n + " » enregistrée et ajoutée au Bureau");
      window.dispatchEvent(new Event("atelier:projets"));
    } catch (e) {
      try { localStorage.setItem("ia-projet-" + n, JSON.stringify(Object.assign({ nom: n }, donnees()))); toast("Serveur indisponible : projet gardé dans le navigateur"); }
      catch (x) { toast("Impossible d'enregistrer"); }
    }
  }

  async function exporterServeur(nom, d) {
    const n = (nom || "projet").replace(/[\/\\]/g, "_");
    try {
      const r = await fetch("/api/export-fichier", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.assign({ nom: n }, d)),
      });
      const o = await r.json();
      if (!r.ok) throw new Error(o.erreur || "export impossible");
      toast("Exporté en HTML UTF-8 : " + o.chemin);
      window.dispatchEvent(new Event("atelier:projets"));
      return o;
    } catch (e) {
      toast("Export impossible : " + e.message);
      return null;
    }
  }
  function exporter() {
    const n = $("nomProjet").value.trim() || "projet";
    exporterServeur(n, donnees());
  }
  window.exporterProjetServeur = exporterServeur;

  async function ouvrirListe() {
    const ul = $("listeProjets"); ul.innerHTML = "";
    let projets = [];
    try {
      const o = await (await fetch("/api/projets")).json();
      projets = o.projets; $("dossierProjets").textContent = "Dossier : " + o.dossier;
    } catch (e) { $("dossierProjets").textContent = "Serveur indisponible : projets du navigateur"; }
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k.startsWith("ia-projet-") && !projets.some((p) => p.nom === k.slice(10))) projets.push({ nom: k.slice(10), local: true });
      }
    } catch (e) {}
    if (!projets.length) ul.innerHTML = "<li><span class=\"discret\">Aucun projet enregistré</span></li>";
    projets.forEach((p) => {
      const li = document.createElement("li");
      const s = document.createElement("span"); s.textContent = p.nom + (p.local ? " (navigateur)" : "");
      const o = document.createElement("button"); o.textContent = "Ouvrir";
      o.addEventListener("click", async () => {
        let d = null;
        if (!p.local) { try { const r = await fetch("/api/projets/" + encodeURIComponent(p.nom)); if (r.ok) d = await r.json(); } catch (e) {} }
        if (!d) { try { d = JSON.parse(localStorage.getItem("ia-projet-" + p.nom)); } catch (e) {} }
        if (d) { chargerProjet(Object.assign({ nom: p.nom }, d)); $("dlgOuvrir").close(); toast("Projet « " + p.nom + " » ouvert"); }
      });
      const x = document.createElement("button"); x.textContent = "Exporter";
      x.addEventListener("click", async () => {
        let d = null;
        if (!p.local) { try { const r = await fetch("/api/projets/" + encodeURIComponent(p.nom)); if (r.ok) d = await r.json(); } catch (e) {} }
        if (!d) { try { d = JSON.parse(localStorage.getItem("ia-projet-" + p.nom)); } catch (e) {} }
        if (d) exporterServeur(p.nom, d);
      });
      const sup = document.createElement("button"); sup.textContent = "Supprimer";
      sup.addEventListener("click", async () => {
        if (!confirm("Supprimer le projet « " + p.nom + " » ?")) return;
        if (!p.local) { try { await fetch("/api/projets/" + encodeURIComponent(p.nom), { method: "DELETE" }); } catch (e) {} }
        try { localStorage.removeItem("ia-projet-" + p.nom); } catch (e) {}
        ouvrirListe();
        window.dispatchEvent(new Event("atelier:projets"));
      });
      li.append(s, o, x, sup); ul.appendChild(li);
    });
    $("dlgOuvrir").showModal();
  }

  $("btnSauver").addEventListener("click", sauver);
  $("btnSauverCode").addEventListener("click", sauver);
  $("btnExporterCode").addEventListener("click", exporter);
  $("btnOuvrir").addEventListener("click", ouvrirListe);
  $("btnFermerDlg").addEventListener("click", () => $("dlgOuvrir").close());
  $("btnExporter").addEventListener("click", exporter);
  $("btnNouveau").addEventListener("click", () => {
    if (!confirm("Créer un nouveau projet ? Pense à enregistrer le projet actuel.")) return;
    $("nomProjet").value = "";
    if (cibleBureauEl) cibleBureauEl.value = "";
    chargerProjet(EXEMPLE); historique = [];
  });
  $("nomProjet").addEventListener("input", sauverBrouillon);
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); sauver(); }
  });

  window.addEventListener("atelier:projets", () => { majCiblesBureau(); majTempBadge(); });
  window.AtelierApp = {
    selectionnerCible(nom) {
      majCiblesBureau().then(() => { if (cibleBureauEl) cibleBureauEl.value = nom || ""; });
    },
    ouvrirTemp: ouvrirDlgTemp,
  };

  /* ---------- État ---------- */
  async function etat() {
    if (window.ModesIA) { window.ModesIA.lire(); return; }
    const el = $("etat");
    try { await (await fetch("/api/etat")).json(); }
    catch (e) { el.textContent = "Serveur local injoignable"; el.className = "etat ko"; }
  }
  setInterval(etat, 5000); etat();
  majCiblesBureau();
  majTempBadge();

  /* ---------- Démarrage ---------- */
  let brouillon = null;
  try { brouillon = JSON.parse(localStorage.getItem("ia-brouillon")); } catch (e) {}
  chargerProjet(brouillon && (brouillon.html || brouillon.css || brouillon.js) ? brouillon : EXEMPLE);
})();
