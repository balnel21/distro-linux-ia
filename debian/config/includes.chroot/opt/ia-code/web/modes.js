/* Mini IA Code 0.1.6 : sélecteur de mode (Discussion / Code / Automatique) */
(function () {
  "use strict";
  const box = document.getElementById("modesIA");
  const etatMode = document.getElementById("etatMode");
  if (!box || !etatMode) return;
  const boutons = Array.from(box.querySelectorAll("button[data-mode]"));
  const NOMS = { code: "Code (Qwen3.5 4B)", discussion: "Discussion (LFM3 1.7B)" };
  let modeChoisi = "auto";

  function afficher(o) {
    modeChoisi = o.mode || "auto";
    boutons.forEach((b) => b.classList.toggle("actif", b.dataset.mode === modeChoisi));
    let txt = "";
    if (o.etat === "chargement") {
      txt = "⏳ Chargement du modèle…";
      etatMode.className = "etat-mode chargement";
    } else if (o.etat === "erreur") {
      txt = "⚠ " + (o.erreur || "erreur modèle");
      etatMode.className = "etat-mode chargement";
    } else if (o.charge) {
      txt = NOMS[o.charge] || o.charge;
      if (o.ctx && o.charge === "code") txt += " · " + o.ctx + " tokens";
      if (o.bascule_s) txt += " (" + o.bascule_s + " s)";
      etatMode.className = "etat-mode";
    } else {
      txt = "Démarrage…";
      etatMode.className = "etat-mode chargement";
    }
    if (modeChoisi === "auto") txt = "Auto · " + txt;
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
  window.ModesIA = {
    info(o, bulle) {
      if (o.info === "chargement") {
        etatMode.textContent = "⏳ Bascule vers " + NOMS[o.cible] + "…";
        etatMode.className = "etat-mode chargement";
        if (bulle) bulle.textContent = "Chargement du modèle " + NOMS[o.cible] + "…";
      } else if (o.info === "attente") {
        if (bulle) bulle.textContent = "Patiente, une autre demande est en cours…";
      } else if (o.info === "suite") {
        etatMode.textContent = "⏳ Suite automatique du code (partie " + (o.tour + 1) + ")…";
        etatMode.className = "etat-mode chargement";
      } else if (o.info === "charge") {
        const pre = modeChoisi === "auto" ? "Auto → " : "";
        etatMode.textContent = pre + NOMS[o.cible] + (o.bascule_s ? " chargé en " + o.bascule_s + " s" : "");
        etatMode.className = "etat-mode";
        etatMode.dataset.bascule = o.bascule_s;
      }
    },
    lire,
  };
  setInterval(lire, 2000);
  lire();
})();
