/* « Je trace la lettre » (Ductus, 15/12/2026) : moteur commun au parcours, à l’exercice donné et à l’aperçu enseignant.
   window.ZooDuctus (ES5 : anciens iPad). Tracés : ductus-data.js (fabriqué par tools/ductus.py à partir de la police cursive officielle Marelle).
   - forSound(son, réglage) : la ou les lettres à tracer pour une étape du parcours de lecture (règle écrite plus bas) ;
   - model(hôte, lettre, options) : modèle animé (départ, sens, ordre) ou fixe ;
   - trace(hôte, lettre, options) : tracé actif au doigt, au stylet ou à la souris.
   Ce qui est jugé : le départ, l’ordre des traits, le sens et le chemin suivi — jamais la précision au pixel.
   Rien n’est gardé du trait de l’élève : il n’existe que sur l’écran, le temps du tracé. */
(function () {
  "use strict";
  var D = window.ZooDuctusData || { letters: {}, ep: 0.17 }, L = D.letters;

  /* ===== Règle : quelle lettre pour quelle étape du parcours de lecture ? =====
     1. Si l’enseignant a choisi des lettres pour ce son (settings.ductus.items[son], liste, vide = aucune), c’est son choix.
     2. Sinon « voyelles » = a, e, i, o, u, y ; « é et è » = é, è.
     3. Sinon, un son qui s’écrit avec UNE seule lettre (l, f, s, m… y, k) = cette lettre.
     4. Sinon (ou, ch, on, « g qui se lit j », elle…) : pas de lettre évidente → l’étape n’est pas proposée pour ce son
        (la mission continue) ; l’enseignant peut choisir lui-même les lettres dans « Apprendre à écrire les lettres ». */
  var BY_SOUND = { voy: ["a", "e", "i", "o", "u", "y"], voy2: ["é", "è"] }, MAX = 6;
  function has(ch) { return !!(L[ch] && L[ch].t && L[ch].t.length); }
  function letters() { return Object.keys(L).filter(has); }
  function listClean(a) {
    var out = [];
    (Array.isArray(a) ? a : []).forEach(function (ch) { if (typeof ch === "string" && has(ch) && out.indexOf(ch) < 0 && out.length < MAX) out.push(ch); });
    return out;
  }
  function auto(id) {
    if (BY_SOUND[id]) return listClean(BY_SOUND[id]);
    return typeof id === "string" && id.length === 1 && has(id) ? [id] : [];
  }
  function cfgClean(c) {
    var out = { items: {} }, src = c && c.items && typeof c.items === "object" ? c.items : {};
    Object.keys(src).slice(0, 120).forEach(function (id) { if (/^[a-z0-9éèêëàçîôùûï_-]{1,20}$/i.test(id) && Array.isArray(src[id])) out.items[id] = listClean(src[id]); });
    return out;
  }
  function forSound(id, cfg) {
    var mine = cfg && cfg.items && cfg.items[id];
    return Array.isArray(mine) ? listClean(mine) : auto(id);
  }
  /* progression d’un élève : progress.ductus = { done:{lettre:1}, loop:{son:1}, tries, miss } (aucun trait gardé) */
  function progressClean(o) {
    var out = { done: {}, loop: {}, tries: 0, miss: 0 };
    if (o && typeof o === "object") {
      if (o.done && typeof o.done === "object") Object.keys(o.done).slice(0, 60).forEach(function (k) { if (o.done[k] && has(k)) out.done[k] = 1; });
      if (o.loop && typeof o.loop === "object") Object.keys(o.loop).slice(0, 200).forEach(function (k) { if (o.loop[k] && k.length <= 20) out.loop[k] = 1; });
      /* tour en cours d’une insertion à plusieurs lettres (parcours GS à la carte) */
      if (o.pass && typeof o.pass === "object") { var pass = {}, np = 0; Object.keys(o.pass).slice(0, 40).forEach(function (k) { var c = Math.floor(Number(o.pass[k]) || 0); if (c > 0 && c < 10 && k.length <= 40 && !out.loop[k]) { pass[k] = c; np++; } }); if (np) out.pass = pass; }
      out.tries = Math.max(0, Math.min(99999, Math.floor(Number(o.tries) || 0)));
      out.miss = Math.max(0, Math.min(99999, Math.floor(Number(o.miss) || 0)));
    }
    return out;
  }

  /* ===== Géométrie ===== */
  function bounds(g) {
    var lo = 0, hi = 1;
    g.t.forEach(function (t) { t.forEach(function (p) { if (p[1] < lo) lo = p[1]; if (p[1] > hi) hi = p[1]; }); });
    if (g.p && g.p[1] > hi) hi = g.p[1];
    /* le lignage montre toujours au moins un interligne au-dessus et au-dessous du corps */
    return { lo: Math.min(-1, Math.floor(lo - 0.25)), hi: Math.max(2, Math.ceil(hi + 0.1)), w: g.w };
  }
  function reduced() { try { return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) { return false; } }
  function now() { return (window.performance && performance.now) ? performance.now() : Date.now(); }
  var raf = window.requestAnimationFrame ? function (f) { return window.requestAnimationFrame(f); } : function (f) { return setTimeout(function () { f(now()); }, 16); };

  /* Toile + repère : U = pixels pour un interligne. */
  function stage(host, ch, o) {
    var glyph = o.shape || L[ch], B = bounds(glyph), rows = B.hi - B.lo, pad = 0.7, cols = Math.max(B.w + 2 * 0.9, 3.2);
    var maxW = Math.max(120, Math.min(o.maxW || 560, host.clientWidth || 320)), maxH = Math.max(110, o.maxH || 420);
    var U = Math.min(maxW / cols, maxH / (rows + 2 * pad));
    U = Math.max(o.minU || 18, Math.min(o.maxU || 120, U));
    var W = Math.round(cols * U), H = Math.round((rows + 2 * pad) * U), dpr = Math.min(3, window.devicePixelRatio || 1);
    var cv = document.createElement("canvas");
    cv.className = "du-canvas"; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + "px"; cv.style.height = H + "px"; cv.style.touchAction = "none";
    cv.setAttribute("role", "img");
    host.innerHTML = ""; host.appendChild(cv);
    var c = cv.getContext("2d"); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    var ox = (W - B.w * U) / 2, oy = (B.hi + pad) * U;
    function X(x) { return ox + x * U; } function Y(y) { return oy - y * U; }
    return { cv: cv, c: c, U: U, W: W, H: H, B: B, X: X, Y: Y, g: glyph, ch: ch };
  }
  /* Lignage Seyès agrandi : une ligne par interligne, ligne d’écriture plus forte, corps de la lettre légèrement teinté, marge rouge. */
  function seyes(S) {
    var c = S.c, k;
    c.clearRect(0, 0, S.W, S.H);
    c.fillStyle = "#fffdf6"; c.fillRect(0, 0, S.W, S.H);
    if (S.ch === null) return; /* les motifs ne travaillent pas le lignage des lettres */
    c.fillStyle = "rgba(124,108,220,.07)"; c.fillRect(0, S.Y(1), S.W, S.U);
    for (k = S.B.lo; k <= S.B.hi; k++) {
      c.beginPath(); c.moveTo(0, Math.round(S.Y(k)) + 0.5); c.lineTo(S.W, Math.round(S.Y(k)) + 0.5);
      c.lineWidth = k === 0 ? 2.5 : 1; c.strokeStyle = k === 0 ? "#7a5cd6" : "#9bb8ea"; c.stroke();
    }
    c.beginPath(); c.moveTo(Math.round(S.U * 0.35) + 0.5, 0); c.lineTo(Math.round(S.U * 0.35) + 0.5, S.H);
    c.lineWidth = 1; c.strokeStyle = "#f0a3a3"; c.stroke();
  }
  function pts(S, t) { return t.map(function (p) { return [S.X(p[0]), S.Y(p[1])]; }); }
  function line(S, P, color, width, dash) {
    var c = S.c, i;
    if (P.length < 2) return;
    c.save(); c.beginPath(); c.moveTo(P[0][0], P[0][1]);
    for (i = 1; i < P.length; i++) c.lineTo(P[i][0], P[i][1]);
    c.lineCap = "round"; c.lineJoin = "round"; c.lineWidth = width; c.strokeStyle = color;
    if (dash && c.setLineDash) c.setLineDash(dash);
    c.stroke(); c.restore();
  }
  function dot(S, p, r, fill, ring) {
    var c = S.c; c.beginPath(); c.arc(p[0], p[1], r, 0, Math.PI * 2); c.fillStyle = fill; c.fill();
    if (ring) { c.lineWidth = 2.5; c.strokeStyle = ring; c.stroke(); }
  }
  /* points régulièrement espacés le long d’un trait (pas en pixels) + longueur cumulée */
  function sample(P, step) {
    var out = [P[0].slice()], acc = 0, i, a, b, d, u;
    for (i = 1; i < P.length; i++) {
      a = P[i - 1]; b = P[i]; d = Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1]));
      while (d > 0 && acc + d >= step) {
        u = (step - acc) / d; a = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
        out.push(a); d = Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1])); acc = 0;
      }
      acc += d;
    }
    var last = P[P.length - 1], e = out[out.length - 1];
    if (Math.abs(last[0] - e[0]) + Math.abs(last[1] - e[1]) > 0.5) out.push(last.slice());
    return out;
  }
  function arrows(S, P, color) {
    var sp = Math.max(7, S.U * 0.12), Q = sample(P, sp), gap = Math.max(3, Math.round(S.U * 0.9 / sp)), c = S.c, i, a, b, an, r = Math.max(5, S.U * 0.13);
    for (i = Math.floor(gap / 2); i < Q.length - 1; i += gap) {
      a = Q[i]; b = Q[i + 1]; an = Math.atan2(b[1] - a[1], b[0] - a[0]);
      c.beginPath(); c.moveTo(a[0] + r * Math.cos(an), a[1] + r * Math.sin(an));
      c.lineTo(a[0] + r * Math.cos(an + 2.5), a[1] + r * Math.sin(an + 2.5));
      c.lineTo(a[0] + r * Math.cos(an - 2.5), a[1] + r * Math.sin(an - 2.5)); c.closePath();
      c.fillStyle = color; c.fill();
    }
  }
  function startMark(S, p, n, many) {
    var r = Math.max(7, S.U * 0.16);
    dot(S, p, r, "#19a65a", "#fff");
    if (many) { var c = S.c; c.fillStyle = "#fff"; c.font = "bold " + Math.round(r * 1.25) + "px Figtree,Arial,sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(String(n), p[0], p[1] + 0.5); }
  }
  function inkW(S) { return Math.max(4, (D.ep || 0.17) * S.U); }

  /* ===== Modèle (animé ou fixe) =====
     options : anim (true = le geste se dessine), onEnd, maxW, maxH. Renvoie { stop, replay }. */
  function model(host, ch, o) {
    o = o || {};
    if (!has(ch)) return { stop: function () {}, replay: function () {} };
    var S = stage(host, ch, o), T = S.g.t.map(function (t) { return sample(pts(S, t), 3); }), many = T.length + (S.g.p ? 1 : 0) > 1, run = 0, timer = null;
    S.cv.setAttribute("aria-label", "Modèle de la lettre " + ch + " en écriture attachée");
    function still() {
      seyes(S);
      T.forEach(function (P) { line(S, P, "#2b2d42", inkW(S)); });
      if (S.g.p) dot(S, [S.X(S.g.p[0]), S.Y(S.g.p[1])], inkW(S) * 0.75, "#2b2d42");
      T.forEach(function (P) { arrows(S, P, "#ffb703"); });
      T.forEach(function (P, i) { startMark(S, P[0], i + 1, many); });
    }
    function play() {
      var id = ++run, speed = S.U * (o.speed || 1.8) / 1000, k = 0, from = now(), pause = 0;
      if (timer) { clearTimeout(timer); timer = null; }
      function frame() {
        if (id !== run) return;
        var P = T[k], n = Math.min(P.length, 1 + Math.floor((now() - from - pause) * speed / 3)), i;
        seyes(S);
        T.forEach(function (Q) { line(S, Q, "rgba(43,45,66,.13)", inkW(S)); });
        if (S.g.p) dot(S, [S.X(S.g.p[0]), S.Y(S.g.p[1])], inkW(S) * 0.75, "rgba(43,45,66,.13)");
        for (i = 0; i < k; i++) line(S, T[i], "#2b2d42", inkW(S));
        if (n > 0) line(S, P.slice(0, Math.max(2, n)), "#2b2d42", inkW(S));
        startMark(S, P[0], k + 1, many);
        if (n > 0) dot(S, P[Math.min(P.length, Math.max(1, n)) - 1], inkW(S) * 0.85, "#ef476f", "#fff");
        if (n >= P.length) {
          k++; from = now(); pause = 380;
          if (k >= T.length) { timer = setTimeout(function () { if (id !== run) return; still(); if (o.onEnd) o.onEnd(); }, 420); return; }
        }
        raf(frame);
      }
      pause = 500; raf(frame);
    }
    if (o.anim && !reduced()) play(); else { still(); if (o.anim && o.onEnd) timer = setTimeout(function () { o.onEnd(); }, 1600); }
    return { stop: function () { run++; if (timer) clearTimeout(timer); timer = null; }, replay: function () { if (reduced()) still(); else play(); }, still: function () { run++; still(); } };
  }

  /* ===== Tracé actif =====
     options : guide "plein" | "pointille", onDone({miss}), onMiss(raison : "depart" | "sens" | "sorti"), onStroke(i), maxW, maxH.
     Tolérance : large (au moins 22 px au doigt, 16 px à la souris ou au stylet) et proportionnelle à la taille de la lettre.
     Renvoie { stop, hint, geom } ; geom() donne les points à l’écran (pour les essais automatiques). */
  function trace(host, ch, o) {
    o = o || {};
    if (!has(ch) && !(ch === null && o.shape && o.shape.t && o.shape.t.length)) return null;
    var S = stage(host, ch, o), c = S.c, step = Math.max(3, S.U * 0.05);
    var T = S.g.t.map(function (t) { return sample(pts(S, t), step); }), P0 = S.g.p ? [S.X(S.g.p[0]), S.Y(S.g.p[1])] : null;
    var many = T.length + (P0 ? 1 : 0) > 1, cur = 0, idx = 0, down = false, live = true, ink = [], last = null, miss = 0, fails = 0, flash = null, hintT = null, pid = null, idx0 = 0;
    S.cv.setAttribute("aria-label", (ch === null ? "Trace le motif" : "Trace la lettre " + ch) + " : pars du point vert et suis les flèches");
    function tol(e) { var touch = !e || e.pointerType === "touch" || (!e.pointerType && e.type && e.type.indexOf("touch") === 0); return Math.max(touch ? 22 : 16, S.U * 0.36); }
    function d2(a, b) { return Math.sqrt((a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1])); }
    function paint() {
      var i, P;
      seyes(S);
      T.forEach(function (Q, k) {
        if (k < cur) return;
        if (o.guide === "pointille") line(S, Q, "rgba(43,45,66,.34)", Math.max(2, inkW(S) * 0.3), [2, Math.max(7, S.U * 0.13)]);
        else line(S, Q, "rgba(43,45,66,.16)", inkW(S));
      });
      if (P0 && cur <= T.length) dot(S, P0, inkW(S) * 0.75, cur === T.length ? "rgba(25,166,90,.45)" : "rgba(43,45,66,.16)");
      for (i = 0; i < cur && i < T.length; i++) line(S, T[i], "#168a4a", inkW(S));
      if (cur > T.length || (!P0 && cur === T.length)) { if (P0) dot(S, P0, inkW(S) * 0.75, "#168a4a"); return; }
      if (cur < T.length) {
        P = T[cur];
        if (o.guide !== "pointille" || cur === 0) arrows(S, P, "#ffb703");
        if (ink.length > 1) line(S, ink, flash ? "rgba(239,71,111,.55)" : "#2b2d42", inkW(S));
        if (idx > 0 && !down) dot(S, P[idx], Math.max(7, S.U * 0.16), "#19a65a", "#fff"); else if (idx === 0) startMark(S, P[0], cur + 1, many);
      } else if (P0) dot(S, P0, Math.max(9, S.U * 0.2), "rgba(25,166,90,.25)", "#19a65a");
    }
    function pos(e) {
      var r = S.cv.getBoundingClientRect(), t = e.touches && e.touches[0] ? e.touches[0] : (e.changedTouches && e.changedTouches[0] ? e.changedTouches[0] : e);
      return [(t.clientX - r.left) * (S.W / (r.width || S.W)), (t.clientY - r.top) * (S.H / (r.height || S.H))];
    }
    function fail(why) {
      miss++; fails++; down = false;
      if (o.onMiss) o.onMiss(why, fails);
      if (why === "depart") { paint(); return; }               /* toucher ailleurs que le point vert : rien n’est effacé */
      idx = 0; flash = why; paint();
      setTimeout(function () { if (!live) return; flash = null; ink = []; paint(); hint(); }, 420);
    }
    /* rappel du geste : un point parcourt le trait en cours (dans le bon sens) */
    function hint() {
      if (!live || cur >= T.length || down) return;
      var P = T[cur], t0 = now(), my = (hintT = {}), speed = S.U * 1.6 / 1000;
      if (reduced()) return;
      (function frame() {
        if (!live || hintT !== my || down) return;
        var n = Math.floor((now() - t0) * speed / step);
        paint();
        if (n >= P.length) return;
        dot(S, P[n], Math.max(6, S.U * 0.14), "#ef476f", "#fff");
        raf(frame);
      })();
    }
    function finishStroke() {
      down = false; ink = []; idx = 0; cur++; fails = 0;
      if (o.onStroke) o.onStroke(cur);
      paint();
      if (cur >= T.length && !P0) end();
    }
    function end() {
      if (!live) return;
      live = false; cur = T.length + 1; paint(); unbind();
      if (o.onDone) o.onDone({ miss: miss });
    }
    /* avance le long du trait : on cherche, juste devant le point atteint, l’endroit du modèle le plus proche du doigt */
    function advance(p, tl) {
      var P = T[cur], win = Math.max(3, Math.round(tl * 1.25 / step)), best = -1, bd = 1e9, j, d, hi = Math.min(P.length - 1, idx + win);
      for (j = idx; j <= hi; j++) { d = d2(p, P[j]); if (d < bd - 0.01) { bd = d; best = j; } }
      if (bd <= tl) { idx = best; return true; }
      /* hors du chemin attendu : ailleurs sur la lettre (mauvais sens, raccourci) ou dehors */
      var g = 1e9, gj = -1;
      for (j = 0; j < P.length; j++) { d = d2(p, P[j]); if (d < g) { g = d; gj = j; } }
      if (bd <= tl * 1.6) {                                  /* un petit écart : on attend qu’il revienne… */
        if (g <= tl * 0.5 && gj > hi + win) { fail("sens"); return false; }   /* …sauf s’il suit nettement un autre morceau de la lettre */
        return true;
      }
      fail(g <= tl && (gj < idx || gj > hi) ? "sens" : "sorti");
      return false;
    }
    function onDown(e) {
      if (!live || (pid !== null && e.pointerId !== undefined && e.pointerId !== pid && down)) return;
      if (e.button !== undefined && e.button > 0) return;
      if (e.preventDefault) e.preventDefault();
      hintT = null;
      var p = pos(e), tl = tol(e), P, n;
      if (cur >= T.length) {                                   /* le point du i / du j : un toucher */
        if (P0 && d2(p, P0) <= tl * 1.4) end(); else if (o.onMiss) { miss++; o.onMiss("depart", ++fails); }
        return;
      }
      P = T[cur]; n = P.length - 1;
      if (d2(p, P[idx]) <= tl * 1.35) {
        down = true; pid = e.pointerId !== undefined ? e.pointerId : null; last = p; idx0 = idx; if (idx === 0) ink = [p];
        try { if (S.cv.setPointerCapture && e.pointerId !== undefined) S.cv.setPointerCapture(e.pointerId); } catch (x) {}
        paint();
      } else if (idx === 0 && d2(p, P[n]) <= tl * 1.35 && d2(P[0], P[n]) > tl * 2) fail("sens");   /* départ par la fin du trait */
      else fail("depart");
    }
    function onMove(e) {
      if (!live || !down) return;
      if (e.preventDefault) e.preventDefault();
      var p = pos(e), tl = tol(e), n = Math.max(1, Math.ceil(d2(last, p) / (tl * 0.4))), i, q, P = T[cur];
      for (i = 1; i <= n; i++) {                               /* un geste rapide est découpé : aucun passage sauté */
        q = [last[0] + (p[0] - last[0]) * i / n, last[1] + (p[1] - last[1]) * i / n];
        if (!advance(q, tl)) return;
        if (idx >= P.length - 1 - Math.round(tl * 0.5 / step)) { finishStroke(); return; }
      }
      last = p; ink.push(p); paint();
    }
    function onUp() {
      if (!live || !down) return;
      down = false;
      var P = T[cur];
      if (idx >= P.length - 1 - Math.round(tol() * 1.1 / step)) { finishStroke(); return; }
      if (idx === idx0 && last && d2(last, P[idx]) > tol() * 1.2) { fail("sorti"); return; }   /* un geste sans avancer : on le dit, on n’attend pas en silence */
      paint();                                                 /* doigt levé en route : il peut reprendre au point vert, sans pénalité */
    }
    var EV = [["pointerdown", onDown], ["pointermove", onMove], ["pointerup", onUp], ["pointercancel", onUp]];
    function unbind() { EV.forEach(function (x) { S.cv.removeEventListener(x[0], x[1]); }); }
    EV.forEach(function (x) { S.cv.addEventListener(x[0], x[1]); });
    paint();
    var api = {
      stop: function () { live = false; hintT = null; unbind(); },
      hint: hint,
      geom: function () {
        var r = S.cv.getBoundingClientRect(), k = (r.width || S.W) / S.W;
        function out(p) { return [r.left + p[0] * k, r.top + p[1] * k]; }
        return { strokes: T.map(function (P) { return P.map(out); }), point: P0 ? out(P0) : null, stroke: cur, tol: tol({ pointerType: "mouse" }) * k, done: !live };
      }
    };
    window.ZooDuctus.last = api;
    return api;
  }

  var GRAPH = [
    [["Trait vertical", [[1,2.4],[1,0]]], ["Trait horizontal", [[0,1.2],[3,1.2]]], ["Trait oblique", [[0,0],[2.5,2.1]]]],
    [["Arc", [[0,.5],[.4,1.4],[.9,1.8],[1.5,2],[2.1,1.8],[2.6,1.4],[3,.5]]],
     ["Vague", [[0,1],[.5,1.7],[1,1.9],[1.5,1],[2,.2],[2.5,.4],[3,1]]],
     ["Boucle", [[0,.2],[.6,.6],[1.4,1.4],[1.7,2.2],[1.4,2.6],[.9,2.3],[.8,1.5],[1.2,.7],[1.9,.2],[2.6,.3]]]],
    [["Vagues répétées", [[0,1],[.45,1.8],[.9,1.8],[1.35,1],[1.8,.2],[2.25,.2],[2.7,1],[3.15,1.8],[3.6,1.8],[4.05,1],[4.5,.2],[4.95,.2],[5.4,1]]],
     ["Ponts et pointes", [[0,.4],[.4,1.3],[.8,1.65],[1.2,1.3],[1.6,.4],[2.35,1.7],[3.1,.4],[3.5,1.3],[3.9,1.65],[4.3,1.3],[4.7,.4],[5.45,1.7],[6.2,.4]]]]
  ];
  var GRAPH_LABELS = ["Traits verticaux, horizontaux et obliques", "Courbes, vagues et boucles", "Motifs répétés et alternés"];
  function graphSteps(i) { return typeof i === "number" && i === Math.floor(i) && i >= 0 && i < GRAPH.length ? GRAPH[i] : null; }
  function graphShape(i, j) {
    var entry = graphSteps(i) && graphSteps(i)[j];
    if (!entry) return null;
    return { label: entry[0], t: [entry[1]], w: Math.max.apply(null, entry[1].map(function (p) { return p[0]; })) };
  }
  window.ZooDuctus = { v: D.v || 0, has: has, letters: letters, auto: auto, forSound: forSound, cfgClean: cfgClean, listClean: listClean, progressClean: progressClean, model: model, trace: trace, graphSteps: graphSteps, graphShape: graphShape, graphLabels: GRAPH_LABELS, MAX: MAX, last: null, BY_SOUND: BY_SOUND };
})();
