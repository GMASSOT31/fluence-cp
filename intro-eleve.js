/* Portail élève Lecture/Calcul. La vidéo ne contient aucun écran du Zoo :
   le fondu révèle le véritable accueil, sans capture ni données intégrées. */
(function () {
  "use strict";
  var KEY = "zoo_portail_a_jouer";
  var BASE = "intro/portail-eleve-";
  var PLAN = {"bounds":[320,145,680,510],"cell":[180,183],"cols":5,"start":119,"fps":24,"poses":[[0.0,790.0,381.0,0.1,0],[0.0,790.0,381.0,0.1,0],[0.0,790.0,381.0,0.1,0],[0.0086,790.0,381.0,0.1,0],[0.0329,790.0,381.0,0.1,0],[0.0709,790.0,381.0,0.1,0],[0.1204,790.0,381.0,0.1,0],[0.1794,790.0,381.0,0.1,0],[0.2458,790.0,381.0,0.1,1],[0.3174,790.0,381.0,0.1,1],[0.3921,790.0,381.0,0.1,1],[0.4679,784.15,380.18,0.1,1],[0.5426,768.1,377.92,0.1,1],[0.5426,768.1,377.92,0.1,1],[0.6142,744.13,374.54,0.1328,1],[0.6142,744.13,374.54,0.1328,1],[0.6866,714.49,370.37,0.2206,1],[0.6866,714.49,370.37,0.2206,1],[0.7614,681.45,365.72,0.3478,1],[0.8334,647.28,360.91,0.4985,1],[0.8971,614.24,356.25,0.6571,1],[0.9471,584.6,352.08,0.8079,1],[0.9781,560.63,348.7,0.935,1],[0.994,544.58,346.45,1.0228,1],[1.0,538.73,345.62,1.0556,1]],"peak":[538.7292500734329,345.62115919589996,1.05561363697052],"glyph":[293,293,121,173]};
  var MOBILE = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (/Mac/.test(navigator.platform || "") && navigator.maxTouchPoints > 1);
  var active = null;
  var css = document.createElement("style");
  css.textContent =
    "#v-home .home-hero .home-say,#view .home-hero .home-say{background:transparent;border-color:transparent;box-shadow:none}" +
    "#v-home .home-hero .home-say:focus,#view .home-hero .home-say:focus{outline:2px solid currentColor;outline-offset:2px}" +
    ".zoo-portail-lancement .home-hero .cub,.zoo-portail-lancement .home-hero .cub-stars{visibility:hidden!important}";
  document.head.appendChild(css);
  function mark() {
    try { sessionStorage.setItem(KEY, String(Date.now())); } catch (e) {}
  }
  function show() {
    var stamp;
    try {
      stamp = Number(sessionStorage.getItem(KEY));
      if (!stamp) return;
      sessionStorage.removeItem(KEY);
    } catch (e) { return; }
    if (Date.now() - stamp > 20000 || window.top !== window.self || document.hidden || reduced()) return;
    var home = document.getElementById("v-home") || document.getElementById("view");
    start(home, MOBILE || window.innerWidth < 720, null);
  }
  function reduced() {
    return window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  }
  function soundButton(home) {
    if (!home || home.hidden) return null;
    var buttons = home.querySelectorAll(".home-hero button.home-say, .home-hero button[aria-label='Écouter la consigne']");
    for (var i = 0; i < buttons.length; i++) {
      var t = buttons[i];
      if (t.classList.contains("home-pet")) continue;
      var r = t.getBoundingClientRect();
      if (r.width && r.height && r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth) return t;
    }
    return null;
  }
  function offer(home) {
    if (!home || home.hidden || !home.querySelector(".card")) return;
    var old = home.querySelector(".zoo-portail-replay");
    if (old) { old.disabled = false; old.textContent = "🎬 Voir l’intro"; return; }
    var button = document.createElement("button");
    button.type = "button";
    button.className = "secondary zoo-portail-replay";
    button.style.cssText = "min-height:44px;margin:8px 0;font:700 14px system-ui";
    button.textContent = "🎬 Voir l’intro";
    button.addEventListener("click", function () {
      if (reduced() || active) return;
      button.disabled = true;
      button.textContent = "Ouverture…";
      start(home, true, button);
    });
    home.appendChild(button);
  }
  function smooth(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }
  function start(home, light, manual) {
    if (active) return;
    var box = document.createElement("div"), shade = document.createElement("div");
    var video = document.createElement("video"), skip = document.createElement("button");
    var canvas = document.createElement("canvas"), glyph = document.createElement("img");
    var ctx = null, atlas = new Image(), lock = [], iconReady = false, drawReady = false;
    var before = document.activeElement, closed = false, started = false, timer, full, raf, endAt = 0;
    var glyphState = null, sceneUsed = false, endingTarget = null;
    try { ctx = canvas.getContext("2d"); } catch (e) {}
    function close(failed, complete) {
      if (closed) return;
      closed = true; active = null;
      clearTimeout(timer); clearTimeout(full);
      if (raf) cancelAnimationFrame(raf);
      document.removeEventListener("keydown", keys, true);
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("click", outside, true);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", dismiss);
      window.removeEventListener("popstate", dismiss);
      document.documentElement.classList.remove("zoo-portail-lancement");
      lock.forEach(function (node) { node.inert = false; });
      if (box.parentNode) box.parentNode.removeChild(box);
      try { video.pause(); } catch (e) {}
      video.removeAttribute("src");
      try { video.load(); } catch (e) {}
      if (manual) {
        manual.disabled = false;
        manual.textContent = failed ? "🎬 Réessayer l’intro" : "🎬 Voir l’intro";
      } else if (failed && !started) offer(home);
      if (started && before && before !== document.body && document.contains(before)) {
        try { before.focus(); } catch (e) {}
      }
      if (complete && sceneUsed && window.ZooCub && ZooCub.replay) {
        try { ZooCub.replay("coucou"); } catch (e) {}
      }
    }
    active = close;
    function dismiss() { close(false, false); }
    function outside(e) {
      if (!started && !box.contains(e.target) && !(manual && manual.contains(e.target))) dismiss();
    }
    function visibility() { if (document.hidden) dismiss(); }
    function keys(e) {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); dismiss(); return; }
      if (!started) { dismiss(); return; }
      if (e.key === "Tab") { e.preventDefault(); skip.focus(); }
    }
    function monitor() {
      clearTimeout(timer);
      timer = setTimeout(dismiss, 1550);
    }
    function fixed(el, more) {
      el.style.cssText = "position:absolute;top:0;left:0;right:0;bottom:0;width:100%;height:100%;pointer-events:none;" + (more || "");
    }
    function placeGlyph(x, y, z, s) {
      glyph.hidden = false;
      glyph.style.width = PLAN.glyph[0]*z*s + "px";
      glyph.style.height = PLAN.glyph[1]*z*s + "px";
      glyph.style.left = x - PLAN.glyph[2]*z*s + "px";
      glyph.style.top = y - PLAN.glyph[3]*z*s + "px";
    }
    function rect() {
      var bw = box.clientWidth, bh = box.clientHeight, s = Math.min(bw/960, bh/540);
      return { s:s, x:(bw-960*s)/2, y:(bh-540*s)/2 };
    }
    function finish(now) {
      if (!endAt) endAt = now || 1;
      var r = rect(), s = r.s;
      var q = smooth(((now || 1)-endAt)/420);
      shade.style.opacity = video.style.opacity = "0";
      canvas.style.display = "none";
      if (glyphState && endingTarget) {
        var g = glyphState, to = endingTarget.getBoundingClientRect();
        var tx = to.left + to.width*.46, ty = to.top + to.height*.57;
        var px = r.x+g[1]*s, py = r.y+g[2]*s;
        var size = Math.min(34, to.width*.65);
        placeGlyph(px+(tx-px)*q,py+(ty-py)*q,g[3]+(size/(PLAN.glyph[0]*s)-g[3])*q,s);
        if (q>.78) glyph.style.opacity = String(1-(q-.78)/.22);
      }
      if (q >= 1) { close(false, true); return; }
      raf = requestAnimationFrame(finish);
    }
    function frame() {
      if (closed || endAt) return;
      if (home && home.hidden) { dismiss(); return; }
      var index = Math.floor(video.currentTime*PLAN.fps) - PLAN.start;
      if (index >= 0) {
        var g = PLAN.poses[Math.min(index, PLAN.poses.length-1)], r = rect();
        var target = soundButton(home);
        if (drawReady && iconReady && target && ctx) {
          sceneUsed = true;
          var d = PLAN.bounds, c = PLAN.cell, i = Math.min(index, PLAN.poses.length-1);
          // Canvas and video share precisely the same 16:9 rectangle, even on a phone.
          canvas.style.cssText = "position:absolute;pointer-events:none;left:"+r.x+"px;top:"+r.y+
            "px;width:"+960*r.s+"px;height:"+540*r.s+"px";
          ctx.clearRect(0,0,960,540);
          ctx.drawImage(atlas,i%PLAN.cols*c[0],Math.floor(i/PLAN.cols)*c[1],c[0],c[1],
            d[0],d[1],d[2]-d[0],d[3]-d[1]);
          shade.style.opacity = video.style.opacity = String(1-g[0]);
          if (g[4]) placeGlyph(r.x+g[1]*r.s,r.y+g[2]*r.s,g[3],r.s);
          glyphState = g;
        } else {
          // Unavailable animation assets or off-screen control: plain, non-blocking fade.
          var fade = index < 14 ? 1 : Math.max(0, 1-(index-14)/9);
          shade.style.opacity = video.style.opacity = String(fade);
          canvas.style.display = "none"; glyph.hidden = true;
          sceneUsed = false;
        }
      }
      raf = requestAnimationFrame(frame);
    }
    function reveal() {
      if (closed) return;
      if (!started) {
        started = true;
        box.removeAttribute("aria-hidden");
        box.setAttribute("role","dialog");
        box.setAttribute("aria-modal","true");
        box.setAttribute("aria-label","Ouverture du Zoo des savoirs");
        box.style.opacity = "1"; box.style.pointerEvents = "auto";
        skip.hidden = false;
        document.documentElement.classList.add("zoo-portail-lancement");
        Array.prototype.forEach.call(document.body.children,function (n) {
          if (n !== box && "inert" in n && !n.inert) { n.inert = true; lock.push(n); }
        });
        skip.focus();
        full = setTimeout(dismiss, 8500);
        raf = requestAnimationFrame(frame);
      }
      monitor();
    }
    box.id = "zoo-portail";
    box.setAttribute("aria-hidden", "true");
    box.style.cssText = "position:fixed;top:0;left:0;right:0;bottom:0;z-index:2147483647;opacity:0;pointer-events:none";
    fixed(shade,"background:#17100d");
    fixed(video,"object-fit:contain;display:block");
    video.setAttribute("playsinline","");
    video.setAttribute("webkit-playsinline","");
    video.setAttribute("aria-hidden","true");
    video.preload = "auto"; video.defaultMuted = true; video.muted = true;
    glyph.alt = ""; glyph.hidden = true;
    glyph.style.cssText = "position:absolute;pointer-events:none";
    glyph.onload = function () { iconReady = true; };
    atlas.onload = function () { drawReady = true; };
    canvas.width = 960; canvas.height = 540;
    canvas.style.cssText = "position:absolute;pointer-events:none;left:0;top:0";
    canvas.setAttribute("aria-hidden","true");
    skip.type = "button"; skip.hidden = true; skip.textContent = "Passer";
    skip.style.cssText = "position:absolute;z-index:1;right:12px;top:12px;top:max(12px,env(safe-area-inset-top));"+
      "right:max(12px,env(safe-area-inset-right));padding:10px 16px;min-height:44px;background:#23180f;"+
      "color:#fff4d6;border:1px solid #e9c987;border-radius:22px;font:700 16px system-ui;cursor:pointer";
    skip.addEventListener("click", dismiss);
    video.addEventListener("playing", reveal);
    video.addEventListener("timeupdate", function () { if (started && !video.ended) monitor(); });
    video.addEventListener("error", function () { close(true, false); });
    video.addEventListener("ended", function () {
      if (!started || closed) { dismiss(); return; }
      if (raf) cancelAnimationFrame(raf);
      clearTimeout(timer);
      endingTarget = sceneUsed ? soundButton(home) : null;
      if (!endingTarget) glyph.hidden = true;
      raf = requestAnimationFrame(finish);
    });
    box.appendChild(shade); box.appendChild(video); box.appendChild(canvas);
    box.appendChild(glyph); box.appendChild(skip); document.body.appendChild(box);
    document.addEventListener("keydown", keys, true);
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("click", outside, true);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", dismiss);
    window.addEventListener("popstate", dismiss);
    atlas.src = BASE+"bond.png"; glyph.src = BASE+"consigne.png";
    timer = setTimeout(function () { close(true, false); }, manual ? 4500 : light ? 1800 : 1400);
    video.src = BASE+(light ? "v2-tablette.mp4" : "v2.mp4");
    try {
      var promise = video.play();
      if (promise && promise.catch) promise.catch(function () { close(true, false); });
    } catch (e) { close(true, false); }
  }
  window.ZooPortail = { mark:mark, show:show };
})();
