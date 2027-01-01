/* Mini IA Code 0.1.5 : sélecteur Code / Discussion / Automatique et affichage de la bascule */
(function () {
  "use strict";
  const NOMS = { code: "Code", discussion: "Discussion" };
  const boutons = [...document.querySelectorAll("#modesIA button[data-mode]")];
  const etatMode = document.getElementById("etatMode");
  let modeChoisi = "auto";

  function afficher(o) {
    if (!o) return;
    modeChoisi = o.mode || modeChoisi;
    boutons.forEach((b) => b.classList.toggle("actif", b.dataset.mode === modeChoisi));
    let txt = "";
    if (o.etat === "chargement") {
      txt = "⏳ Chargement du modèle " + (o.charge ? "" : "") + "…";
      etatMode.className = "etat-mode chargement";
    } else if (o.etat === "erreur") {
      txt = "⚠ " + (o.erreur || "erreur du moteur");
      etatMode.className = "etat-mode";
    } else if (o.charge) {
      txt = "Modèle chargé : " + (NOMS[o.charge] || o.charge) + " · " + (o.nom_modele || "");
      etatMode.className = "etat-mode";
    } else {
      txt = "Moteur en cours de démarrage…";
      etatMode.className = "etat-mode chargement";
    }
    if (modeChoisi === "auto") txt = "Automatique · " + txt;
    etatMode.textContent = txt;
    const el = document.getElementById("etat");
    if (el && o.etat === "pret" && o.charge) {
      el.textContent = "IA prête · " + (o.nom_modele || NOMS[o.charge]);
      el.className = "etat ok";
    } else if (el && o.etat === "chargement") {
      el.textContent = "Chargement du modèle…";
      el.className = "etat ko";
    }
  }
  async function lire() {
    try { afficher(await (await fetch("/api/mode", { cache: "no-store" })).json()); } catch (e) {}
  }
  boutons.forEach((b) => b.addEventListener("click", async () => {
    boutons.forEach((x) => x.classList.toggle("actif", x === b));
    etatMode.textContent = b.dataset.mode === "auto" ? "Automatique" : "⏳ Passage en mode " + b.textContent + "…";
    try {
      afficher(await (await fetch("/api/mode", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: b.dataset.mode }) })).json());
    } catch (e) {}
  }));
  // Affiche la bascule pendant une réponse (appelé depuis app.js via les lignes d'information)
  window.ModesIA = {
    info(o, bulle) {
      if (o.info === "chargement") {
        etatMode.textContent = "⏳ Bascule vers le modèle " + NOMS[o.cible] + "…";
        etatMode.className = "etat-mode chargement";
        if (bulle) bulle.textContent = "Chargement du modèle " + NOMS[o.cible] + "…";
      } else if (o.info === "attente") {
        if (bulle) bulle.textContent = "Patiente, une autre demande est en cours…";
      } else if (o.info === "charge") {
        const pre = modeChoisi === "auto" ? "Automatique → " : "";
        etatMode.textContent = pre + "Modèle " + NOMS[o.cible] + (o.bascule_s ? " chargé en " + o.bascule_s + " s" : "");
        etatMode.className = "etat-mode";
        etatMode.dataset.bascule = o.bascule_s;
      }
    },
    lire,
  };
  setInterval(lire, 2000);
  lire();
})();
