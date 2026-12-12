/* Le portail du Zoo, partagé par Lecture et Calcul. Jamais requis pour entrer. */
(function () {
  "use strict";
  var KEY = "zoo_portail_a_jouer";
  var URL = "intro/portail-eleve-v1.mp4";
  var LIGHT = "intro/portail-eleve-tablette.mp4";
  var tablet = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (/Mac/.test(navigator.platform || "") && navigator.maxTouchPoints > 1);
  var repaint = null;
  var activeClose = null;
  function cancel() { if (activeClose) activeClose(false); }
  function mark() {
    try { sessionStorage.setItem(KEY, String(Date.now())); } catch (e) {}
  }
  function show(allowSound) {
    var stamp;
    try {
      stamp = Number(sessionStorage.getItem(KEY));
      if (!stamp) return;
      sessionStorage.removeItem(KEY);
    } catch (e) { return; }
    if (Date.now() - stamp > 20000 || window.top !== window.self || document.hidden ||
        (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) return;
    var home = document.getElementById("v-home") || document.getElementById("view");
    repaint = null;
    start(allowSound, tablet, null);
    function offer() {
      repaint = offer;
      if (!home || home.hidden) return;
      var existing = home.querySelector(".zoo-portail-replay");
      if (existing) { existing.disabled = false; existing.textContent = "🎬 Voir l’intro"; return; }
      var button = document.createElement("button");
      button.type = "button";
      button.className = "secondary zoo-portail-replay";
      button.style.cssText = "min-height:44px;margin:8px 0;font:700 14px system-ui";
      button.textContent = "🎬 Voir l’intro";
      button.addEventListener("click", function () {
        button.disabled = true;
        button.textContent = "Ouverture…";
        start(allowSound, true, button);
      });
      home.appendChild(button);
    }
    function start(allowSound, light, manual) {
      cancel();
      var box = document.createElement("div"), video = document.createElement("video");
      var skip = document.createElement("button"), sound = document.createElement("button");
      var focusBefore = document.activeElement, closed = false, started = false, ending = false, timer, full, lastTime = -1, blocked = [];
      function close(failed) {
        if (closed) return;
        closed = true;
        if (activeClose === close) activeClose = null;
        clearTimeout(timer);
        clearTimeout(full);
        document.removeEventListener("keydown", keys, true);
        document.removeEventListener("pointerdown", outside, true);
        document.removeEventListener("click", outside, true);
        document.removeEventListener("visibilitychange", visibility);
        window.removeEventListener("pagehide", close);
        window.removeEventListener("popstate", close);
        /* Rendre les commandes au Zoo avant le nettoyage vidéo : un lecteur
           en erreur sur iPad ne doit jamais laisser tout l'écran inerte. */
        blocked.forEach(function (node) { node.inert = false; });
        if (box.parentNode) box.parentNode.removeChild(box);
        try { video.pause(); } catch (_) {}
        video.removeAttribute("src");
        try { video.load(); } catch (_) {}
        if (manual) {
          manual.disabled = false;
          manual.textContent = failed === true ? "🎬 Réessayer l’intro" : "🎬 Voir l’intro";
        } else if (failed === true) offer();
        if (started && focusBefore && focusBefore !== document.body && document.contains(focusBefore)) focusBefore.focus();
      }
      function outside(e) { if (!started && !box.contains(e.target) && !(manual && manual.contains(e.target))) close(); }
      function visibility() { if (document.hidden) close(); }
      function keys(e) {
        if (!started && e.key !== "Escape") { close(); return; }
        if (e.key === "Escape") { if (started) { e.preventDefault(); e.stopPropagation(); } close(); }
        if (started && e.key === "Tab") {
          e.preventDefault();
          if (document.activeElement === skip && !sound.hidden) sound.focus(); else skip.focus();
        }
      }
      function monitor() {
        if (ending || lastTime === video.currentTime) return;
        lastTime = video.currentTime;
        clearTimeout(timer);
        timer = setTimeout(function () { close(true); }, 1400);
      }
      function reveal() {
        if (closed) return;
        if (!started) {
          started = true;
          box.removeAttribute("aria-hidden");
          box.setAttribute("role", "dialog");
          box.setAttribute("aria-modal", "true");
          box.setAttribute("aria-label", "Ouverture du Zoo des savoirs");
          box.style.opacity = "1";
          box.style.pointerEvents = "auto";
          skip.hidden = false;
          sound.hidden = !allowSound || !video.muted;
          Array.prototype.forEach.call(document.body.children, function (node) {
            if (node !== box && "inert" in node && !node.inert) { node.inert = true; blocked.push(node); }
          });
          skip.focus();
          full = setTimeout(close, 7300);
        }
        monitor();
      }
      function play(muted, optionalSound) {
        if (closed) return;
        video.defaultMuted = muted;
        video.muted = muted;
        try {
          var p = video.play();
          if (p && p.catch) p.catch(function () {
            if (closed) return;
            if (optionalSound) { video.muted = true; sound.hidden = false; play(true); }
            else if (!muted) play(true); else close(true);
          });
        } catch (e) {
          if (optionalSound) { video.muted = true; sound.hidden = false; play(true); }
          else if (!muted) play(true); else close(true);
        }
      }
      box.id = "zoo-portail";
      box.setAttribute("aria-hidden", "true");
      box.style.cssText = "position:fixed;inset:0;top:0;left:0;right:0;bottom:0;z-index:2147483647;background:#17100d;display:flex;align-items:center;justify-content:center;opacity:0;pointer-events:none;transition:opacity 140ms";
      video.setAttribute("playsinline", "");
      video.setAttribute("webkit-playsinline", "");
      video.setAttribute("aria-hidden", "true");
      video.preload = "auto";
      video.style.cssText = "display:block;width:100%;height:100%;object-fit:contain;pointer-events:none";
      video.addEventListener("playing", reveal);
      video.addEventListener("timeupdate", function () { if (started) monitor(); });
      video.addEventListener("ended", function () {
        if (!started) { close(); return; }
        ending = true;
        box.style.opacity = "0";
        clearTimeout(timer);
        timer = setTimeout(close, 150);
      });
      video.addEventListener("error", function () { close(true); });
      var btn = "position:absolute;z-index:1;right:12px;right:max(12px,env(safe-area-inset-right));padding:10px 16px;min-height:44px;background:#23180f;color:#fff4d6;border:1px solid #e9c987;border-radius:22px;font:700 16px system-ui;cursor:pointer;";
      skip.type = sound.type = "button";
      skip.hidden = sound.hidden = true;
      skip.style.cssText = btn + "top:12px;top:max(12px,env(safe-area-inset-top));";
      sound.style.cssText = btn + "bottom:12px;bottom:max(12px,env(safe-area-inset-bottom));";
      skip.textContent = "Passer";
      sound.textContent = "🔊 Activer le son";
      skip.addEventListener("click", close);
      sound.addEventListener("click", function () { sound.hidden = true; play(false, true); skip.focus(); });
      box.appendChild(video); box.appendChild(skip); box.appendChild(sound);
      document.body.appendChild(box);
      document.addEventListener("keydown", keys, true);
      document.addEventListener("pointerdown", outside, true);
      document.addEventListener("click", outside, true);
      document.addEventListener("visibilitychange", visibility);
      window.addEventListener("pagehide", close);
      window.addEventListener("popstate", close);
      activeClose = close;
      timer = setTimeout(function () { close(true); }, manual ? 4500 : light ? 1350 : 800);
      video.src = light ? LIGHT : URL;
      play(!allowSound || (light && !manual));
    }
  }
  window.ZooPortail = { mark: mark, show: show, cancel: cancel, home: function () { if (repaint) repaint(); } };
})();
