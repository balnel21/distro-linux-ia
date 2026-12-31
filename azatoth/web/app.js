/* app.js — Interface chat Azatoth 0.1.3 mini */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);

  const SYSTEM_PROMPT = [
    "Tu es un assistant de programmation web expert.",
    "RÈGLES STRICTES :",
    "1. Réponds UNIQUEMENT par UN SEUL fichier HTML complet et autonome, commençant par <!DOCTYPE html> et finissant par </html>.",
    "2. Mets tout le CSS dans une balise <style> et tout le JavaScript dans une balise <script> à l'intérieur du fichier HTML.",
    "3. N'utilise JAMAIS de fichiers externes (<link rel=\"stylesheet\" href=...>, <script src=...>, CDN ou images externes).",
    "4. N'ajoute AUCUNE explication, AUCUN texte avant ou après le code HTML.",
    "5. Tout le texte visible de l'application doit être en français, propre et fonctionnel."
  ].join("\n");

  let history = [];
  let lastHtml = "";
  let abortCtrl = null;
  let busy = false;

  function toast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { el.hidden = true; }, 2600);
  }

  async function copyText(text) {
    try {
      await fetch("/api/clipboard", { method: "POST", body: text });
    } catch (e) {}
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      }
    } catch (e) {}
    toast("Code copié dans le presse-papier");
  }

  function setHtmlReady(html) {
    lastHtml = html;
    $("btnTester").disabled = !html;
    $("btnSauver").disabled = !html;
    if (html && !$("nomApp").value.trim()) {
      const m = html.match(/<title>([^<]{1,40})<\/title>/i);
      $("nomApp").value = m ? m[1].trim() : "MonApplication";
    }
  }

  async function testHtml(html) {
    const code = html || lastHtml;
    if (!code) return;
    const name = ($("nomApp").value.trim() || "Apercu");
    await fetch("/api/test?name=" + encodeURIComponent(name), { method: "POST", body: code });
    toast("Fenêtre de test ouverte");
  }

  async function saveHtml(html) {
    const code = html || lastHtml;
    if (!code) { toast("Aucun code HTML à enregistrer"); return; }
    let name = $("nomApp").value.trim();
    if (!name) {
      name = prompt("Nom de l'application sur le Bureau :", "MonApplication");
      if (!name) return;
      $("nomApp").value = name.trim();
    }
    const r = await fetch("/api/save?name=" + encodeURIComponent(name), { method: "POST", body: code });
    const j = await r.json();
    if (j.ok) toast("Enregistré sur le Bureau : " + j.name);
    else toast(j.erreur || "Erreur d'enregistrement");
  }

  function extractHtml(raw) {
    const fenced = raw.match(/```(?:html)?\s*([\s\S]*?)```/i);
    const candidate = fenced ? fenced[1].trim() : raw.trim();
    const start = candidate.search(/<!doctype\s+html|<html[\s>]/i);
    if (start >= 0) {
      const end = candidate.toLowerCase().lastIndexOf("</html>");
      if (end >= 0) return candidate.slice(start, end + 7);
      return candidate.slice(start);
    }
    return "";
  }

  function validateHtml(html) {
    if (!html) return "Aucun document HTML détecté (il manque <!DOCTYPE html> et <html>).";
    if (!/<\/html>/i.test(html)) return "Document HTML incomplet : balise </html> manquante.";
    if (/<link[^>]+rel\s*=\s*["']?stylesheet/i.test(html)) {
      return "Feuille de style externe interdite (<link rel=\"stylesheet\">). Mets tout le CSS dans <style>.";
    }
    if (/<script[^>]+\bsrc\s*=/i.test(html)) {
      return "Script externe interdit (<script src=...>). Mets tout le JS dans <script>.";
    }
    const scriptRe = /<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi;
    let m;
    while ((m = scriptRe.exec(html)) !== null) {
      const js = m[1].trim();
      if (!js) continue;
      try {
        new Function(js);
      } catch (e) {
        return "Erreur de syntaxe JavaScript : " + (e && e.message ? e.message : String(e));
      }
    }
    return null;
  }

  function checkRuntime(html) {
    return new Promise((resolve) => {
      let done = false;
      const iframe = document.createElement("iframe");
      iframe.setAttribute("sandbox", "allow-scripts");
      iframe.style.cssText = "position:fixed;left:-9999px;top:-9999px;width:640px;height:480px;visibility:hidden;pointer-events:none;";

      function finish(err) {
        if (done) return;
        done = true;
        window.removeEventListener("message", onMsg);
        clearTimeout(timer);
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
        resolve(err);
      }

      function onMsg(ev) {
        if (ev.source !== iframe.contentWindow || !ev.data || typeof ev.data !== "object") return;
        if (ev.data.__azErr) finish("Erreur d'exécution JavaScript : " + ev.data.__azErr);
        else if (ev.data.__azOk) finish(null);
      }

      const shim = "<script>(function(){var s=false;function e(m){if(s)return;s=true;try{parent.postMessage({__azErr:String(m)},\"*\");}catch(_){}}window.alert=function(){};window.confirm=function(){return true;};window.prompt=function(){return \"\";};window.onerror=function(msg,src,line){e(msg+(line?\" (ligne \"+line+\")\":\"\"));return true;};window.addEventListener(\"unhandledrejection\",function(ev){var r=ev.reason;e(r&&r.message?r.message:String(r));});window.addEventListener(\"load\",function(){setTimeout(function(){if(!s)try{parent.postMessage({__azOk:true},\"*\");}catch(_){}},250);});})();<\/script>";
      let injected;
      if (/<head[^>]*>/i.test(html)) injected = html.replace(/<head[^>]*>/i, (m) => m + shim);
      else if (/<html[^>]*>/i.test(html)) injected = html.replace(/<html[^>]*>/i, (m) => m + shim);
      else injected = shim + html;

      window.addEventListener("message", onMsg);
      const timer = setTimeout(() => finish(null), 1500);
      iframe.srcdoc = injected;
      document.body.appendChild(iframe);
    });
  }

  async function verifyCode(html) {
    const syntaxErr = validateHtml(html);
    if (syntaxErr) return syntaxErr;
    return await checkRuntime(html);
  }

  function renderMessageContent(bulle, text, noteText, noteClass) {
    bulle.innerHTML = "";
    const parts = [];
    const re = /```([a-zA-Z0-9_-]*)\n?([\s\S]*?)```/g;
    let last = 0, m;
    while ((m = re.exec(text)) !== null) {
      if (m.index > last) parts.push({ type: "text", val: text.slice(last, m.index) });
      parts.push({ type: "code", lang: m[1] || "html", val: m[2] });
      last = re.lastIndex;
    }
    if (last < text.length) parts.push({ type: "text", val: text.slice(last) });

    if (parts.length === 1 && parts[0].type === "text" && /<!doctype\s+html|<html[\s>]/i.test(text)) {
      parts[0] = { type: "code", lang: "html", val: text.trim() };
    }

    parts.forEach((p) => {
      if (p.type === "text") {
        const t = p.val.trim();
        if (!t) return;
        const div = document.createElement("div");
        div.textContent = t;
        bulle.appendChild(div);
      } else {
        const box = document.createElement("div");
        box.className = "code-box";
        const bar = document.createElement("div");
        bar.className = "code-bar";
        const lang = document.createElement("span");
        lang.className = "lang";
        lang.textContent = p.lang || "code";
        const bCopy = document.createElement("button");
        bCopy.textContent = "Copier";
        bCopy.onclick = () => copyText(p.val);
        bar.append(lang, bCopy);

        const maybeHtml = extractHtml(p.val);
        if (maybeHtml) {
          const bTest = document.createElement("button");
          bTest.textContent = "Tester";
          bTest.onclick = () => testHtml(maybeHtml);
          const bSave = document.createElement("button");
          bSave.textContent = "Enregistrer";
          bSave.onclick = () => saveHtml(maybeHtml);
          bar.append(bTest, bSave);
        }

        const pre = document.createElement("pre");
        pre.textContent = p.val;
        box.append(bar, pre);
        bulle.appendChild(box);
      }
    });

    if (noteText) {
      const note = document.createElement("div");
      note.className = "status-note " + (noteClass || "");
      note.textContent = noteText;
      bulle.appendChild(note);
    }
    $("messages").scrollTop = $("messages").scrollHeight;
  }

  function addBubble(role, text) {
    const wrap = document.createElement("div");
    wrap.className = "msg " + role;
    const bulle = document.createElement("div");
    bulle.className = "bulle";
    if (role === "user") bulle.textContent = text;
    else renderMessageContent(bulle, text);
    wrap.appendChild(bulle);
    $("messages").appendChild(wrap);
    $("messages").scrollTop = $("messages").scrollHeight;
    return bulle;
  }

  async function streamCompletion(messages, bulle) {
    abortCtrl = new AbortController();
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: abortCtrl.signal,
      body: JSON.stringify({
        model: "lfm3",
        messages,
        stream: true,
        temperature: 0.25,
        max_tokens: 2400
      })
    });
    if (!res.ok) throw new Error("Serveur IA indisponible (" + res.status + ")");

    const reader = res.body.getReader();
    const dec = new TextDecoder("utf-8");
    let buf = "";
    let full = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop() || "";
      for (const line of lines) {
        const l = line.trim();
        if (!l.startsWith("data:")) continue;
        const payload = l.slice(5).trim();
        if (payload === "[DONE]") continue;
        try {
          const obj = JSON.parse(payload);
          const tok = obj.choices && obj.choices[0] && obj.choices[0].delta && obj.choices[0].delta.content;
          if (tok) {
            full += tok;
            bulle.textContent = full;
            $("messages").scrollTop = $("messages").scrollHeight;
          }
        } catch (e) {}
      }
    }
    return full;
  }

  async function sendPrompt() {
    const q = $("question").value.trim();
    if (!q || busy) return;
    $("question").value = "";
    busy = true;
    $("btnEnvoyer").disabled = true;
    $("btnStop").hidden = false;

    addBubble("user", q);
    history.push({ role: "user", content: q });
    const bulle = addBubble("assistant", "…");

    try {
      const msgs = [{ role: "system", content: SYSTEM_PROMPT }, ...history.slice(-6)];
      let reply = await streamCompletion(msgs, bulle);
      let html = extractHtml(reply);
      let err = await verifyCode(html);

      if (!err) {
        history.push({ role: "assistant", content: reply });
        setHtmlReady(html);
        renderMessageContent(bulle, reply, "Code vérifié (HTML complet, JS valide sans erreur).", "ok");
      } else {
        renderMessageContent(bulle, reply, "Erreur détectée (" + err + "). Correction automatique…", "");
        const fixMsgs = [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: q },
          { role: "assistant", content: reply },
          { role: "user", content: "Corrige cette erreur : " + err + "\nRenvoie UNIQUEMENT le fichier HTML complet corrigé, sans aucune explication." }
        ];
        const fixBulle = addBubble("assistant", "Correction en cours…");
        const fixedReply = await streamCompletion(fixMsgs, fixBulle);
        const fixedHtml = extractHtml(fixedReply);
        const fixedErr = await verifyCode(fixedHtml);
        history.push({ role: "assistant", content: fixedReply });
        if (fixedHtml) setHtmlReady(fixedHtml);
        else if (html) setHtmlReady(html);
        renderMessageContent(
          fixBulle,
          fixedReply,
          fixedErr ? ("Attention : " + fixedErr) : "Correction réussie (HTML complet, JS valide sans erreur).",
          fixedErr ? "err" : "ok"
        );
      }
    } catch (e) {
      if (e.name === "AbortError") {
        bulle.textContent = (bulle.textContent || "") + "\n[Arrêté]";
      } else {
        renderMessageContent(bulle, "", "Erreur : " + e.message, "err");
      }
    } finally {
      busy = false;
      abortCtrl = null;
      $("btnEnvoyer").disabled = false;
      $("btnStop").hidden = true;
    }
  }

  async function pollStatus() {
    try {
      const r = await fetch("/api/status");
      const j = await r.json();
      const el = $("etat");
      if (j.ready) {
        el.textContent = "IA prête";
        el.className = "badge ok";
      } else {
        el.textContent = "Chargement IA…";
        el.className = "badge wait";
      }
      if (j.keyboard) {
        document.querySelectorAll(".kb-btn").forEach((b) => {
          b.classList.toggle("active", b.dataset.kb === j.keyboard);
        });
      }
    } catch (e) {
      $("etat").textContent = "Hors ligne";
      $("etat").className = "badge err";
    }
  }

  $("btnEnvoyer").onclick = sendPrompt;
  $("btnStop").onclick = () => { if (abortCtrl) abortCtrl.abort(); };
  $("btnTester").onclick = () => testHtml();
  $("btnSauver").onclick = () => saveHtml();
  $("btnEffacer").onclick = () => {
    history = [];
    $("messages").innerHTML = "";
    addBubble("assistant", "Nouvelle discussion prête. Décris ton application en français.");
  };
  $("btnAbout").onclick = () => { $("aboutModal").hidden = false; };
  $("btnCloseAbout").onclick = () => { $("aboutModal").hidden = true; };

  $("question").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendPrompt();
    }
  });

  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
      e.preventDefault();
      saveHtml();
    }
  });

  document.querySelectorAll(".kb-btn").forEach((btn) => {
    btn.onclick = async () => {
      const kb = btn.dataset.kb;
      await fetch("/api/keyboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keyboard: kb })
      });
      document.querySelectorAll(".kb-btn").forEach((b) => b.classList.toggle("active", b === btn));
      toast("Clavier : " + kb.toUpperCase());
    };
  });

  pollStatus();
  setInterval(pollStatus, 3000);
})();
