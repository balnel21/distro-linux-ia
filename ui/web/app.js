/* Atelier IA Code — interface locale, sans dépendance externe */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const editeurs = { html: $("code-html"), css: $("code-css"), js: $("code-js") };
  const messagesEl = $("messages");
  let historique = [];
  let controleur = null;
  let minuteurApercu = null;
  let serveurDispo = true;

  const EXEMPLE = {
    html: "<h1>Bonjour !</h1>\n<p>Modifie ce code ou demande à l'assistant de créer une application.</p>\n<button id=\"btn\">Clique ici</button>\n<p id=\"sortie\"></p>",
    css: "body {\n  font-family: sans-serif;\n  text-align: center;\n  padding-top: 40px;\n  background: #f4f6fb;\n}\nbutton {\n  padding: 8px 16px;\n  font-size: 16px;\n}",
    js: "let n = 0;\ndocument.getElementById(\"btn\").addEventListener(\"click\", () => {\n  n++;\n  document.getElementById(\"sortie\").textContent = \"Clics : \" + n;\n});"
  };

  function toast(t) {
    const el = $("toast");
    el.textContent = t; el.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(() => { el.hidden = true; }, 2500);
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
    $("erreursApercu").textContent = "";
    $("apercu").srcdoc = documentComplet();
  }
  function planifierApercu() {
    if (!$("autoApercu").checked) return;
    clearTimeout(minuteurApercu);
    minuteurApercu = setTimeout(rafraichir, 600);
  }
  window.addEventListener("message", (e) => {
    if (e.data && e.data.iaErreur) $("erreursApercu").textContent = "Erreur JS : " + e.data.iaErreur;
  });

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
  $("btnApercu").addEventListener("click", rafraichir);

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

  /* ---------- Insertion du code de l'IA ---------- */
  function inserer(lang, code) {
    lang = (lang || "").toLowerCase();
    if (lang === "css") editeurs.css.value = code;
    else if (lang === "js" || lang === "javascript") editeurs.js.value = code;
    else if (/<html[\s>]|<!doctype/i.test(code)) {
      // Page complète : on sépare style et script pour les mettre dans leurs onglets
      let styles = [], scripts = [];
      let reste = code.replace(/<style[^>]*>([\s\S]*?)<\/style>/gi, (m, c) => { styles.push(c.trim()); return ""; });
      reste = reste.replace(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi, (m, c) => { scripts.push(c.trim()); return ""; });
      editeurs.html.value = reste.trim();
      editeurs.css.value = styles.join("\n\n");
      editeurs.js.value = scripts.join("\n\n");
    } else editeurs.html.value = code;
    rafraichir(); sauverBrouillon();
    toast("Code inséré dans l'éditeur");
  }

  /* ---------- Affichage des messages ---------- */
  function echapper(t) { return t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }

  function rendreAssistant(bulle, texte, fini) {
    bulle.innerHTML = "";
    const re = /```([\w+-]*)[^\S\n]*\n?([\s\S]*?)(```|$)/g;
    let pos = 0, m;
    while ((m = re.exec(texte)) !== null) {
      const avant = texte.slice(pos, m.index);
      if (avant.trim()) { const p = document.createElement("div"); p.textContent = avant.trim(); bulle.appendChild(p); }
      const lang = m[1] || "html";
      const bloc = document.createElement("div"); bloc.className = "bloc";
      const tete = document.createElement("div"); tete.className = "bloc-tete";
      const lab = document.createElement("span"); lab.textContent = "Code " + lang.toUpperCase();
      tete.appendChild(lab);
      const ferme = m[3] === "```";
      if (ferme || fini) {
        const b = document.createElement("button");
        b.className = "principal"; b.textContent = "Insérer dans l'éditeur";
        const code = m[2];
        b.addEventListener("click", () => inserer(lang, code.replace(/\n$/, "")));
        tete.appendChild(b);
      }
      const pre = document.createElement("pre"); pre.textContent = m[2];
      bloc.appendChild(tete); bloc.appendChild(pre); bulle.appendChild(bloc);
      pos = re.lastIndex;
      if (!ferme) break;
    }
    const reste = texte.slice(pos);
    if (reste.trim() && !/```/.test(reste)) { const p = document.createElement("div"); p.textContent = reste.trim(); bulle.appendChild(p); }
    messagesEl.scrollTop = messagesEl.scrollHeight;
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
    let contenu = q;
    if ($("joindreCode").checked && (editeurs.html.value.trim() || editeurs.css.value.trim() || editeurs.js.value.trim())) {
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
        body: JSON.stringify({ messages: historique }), signal: controleur.signal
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
          if (o.message && o.message.content) { reponse += o.message.content; rendreAssistant(bulle, reponse, false); }
        }
      }
    } catch (e) {
      if (e.name !== "AbortError") reponse += (reponse ? "\n\n" : "") + "⚠ " + e.message;
    }
    bulle.classList.remove("curseur");
    rendreAssistant(bulle, reponse || "(aucune réponse)", true);
    if (reponse) historique.push({ role: "assistant", content: reponse });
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

  /* ---------- Projets ---------- */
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
      x.addEventListener("click", () => { if (!p.local) window.location.href = "/api/export/" + encodeURIComponent(p.nom); else exporterLocal(p.nom); });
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
  function telecharger(nom, contenu) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([contenu], { type: "text/html" }));
    a.download = nom + ".html"; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function exporterLocal(n) { telecharger(n || "projet", documentComplet().replace(/<script>window\.onerror[\s\S]*?<\/script>/, "")); }
  function exporter() {
    const n = $("nomProjet").value.trim() || "projet";
    exporterLocal(n.replace(/[\/\\]/g, "_"));
  }

  $("btnSauver").addEventListener("click", sauver);
  $("btnSauverCode").addEventListener("click", sauver);
  $("btnExporterCode").addEventListener("click", exporter);
  $("btnOuvrir").addEventListener("click", ouvrirListe);
  $("btnFermerDlg").addEventListener("click", () => $("dlgOuvrir").close());
  $("btnExporter").addEventListener("click", exporter);
  $("btnNouveau").addEventListener("click", () => {
    if (!confirm("Créer un nouveau projet ? Pense à enregistrer le projet actuel.")) return;
    $("nomProjet").value = ""; chargerProjet(EXEMPLE); historique = [];
  });
  $("nomProjet").addEventListener("input", sauverBrouillon);
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); sauver(); }
  });

  /* ---------- État ---------- */
  async function etat() {
    const el = $("etat");
    try {
      const o = await (await fetch("/api/etat")).json();
      serveurDispo = true;
      const present = o.ollama && o.modeles.some((m) => m === o.modele || m.split(":")[0] === o.modele);
      const charge = (o.charges || []).some((m) => m === o.modele || m.split(":")[0] === o.modele);
      if (present && !charge && o.charges) {
        el.textContent = "Chargement du modèle… · " + o.modele; el.className = "etat ko";
      } else if (present) {
        el.textContent = "IA prête · " + o.modele; el.className = "etat ok";
      } else if (o.ollama) {
        el.textContent = "Modèle " + o.modele + " absent"; el.className = "etat ko";
      } else {
        el.textContent = "IA en cours de démarrage…"; el.className = "etat ko";
      }
    } catch (e) { el.textContent = "Serveur local injoignable"; el.className = "etat ko"; }
  }
  setInterval(etat, 5000); etat();

  /* ---------- Démarrage ---------- */
  let brouillon = null;
  try { brouillon = JSON.parse(localStorage.getItem("ia-brouillon")); } catch (e) {}
  chargerProjet(brouillon && (brouillon.html || brouillon.css || brouillon.js) ? brouillon : EXEMPLE);
})();
