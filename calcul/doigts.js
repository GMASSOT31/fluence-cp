/* « Je reconnais un nombre sur les doigts » (25/12/2026) : les mains et l’écran d’une question, communs au parcours GS (calcul/gs-calcul.js)
   et au parcours CP (calcul/cahier-maths.js). ES2018, sans flex gap ni aspect-ratio (iPad iOS 12).
   Images : img/doigts/doigts-1.png … doigts-10.png, découpées des deux planches validées par Gabriel (tools/doigts_images.py, jamais redessinées).
   1 = pouce ; 2 = pouce et index ; 3 = pouce, index, majeur ; 4 = quatre doigts, pouce replié ; 5 = main pleine ; 6 à 10 = une main pleine et le reste.
   La réponse n’est JAMAIS écrite dans la page pendant la question : ni texte, ni nom accessible (les images sont décoratives pour le lecteur d’écran,
   les choix s’appellent « Choix 1 », « Choix 2 »…). Les questions (pures, testables sans navigateur) sont dans gs-data.js (ZooGSData.doigtsQs).
   Changer une image : augmenter VER (sinon l’ancienne reste en mémoire du navigateur). */
(function () {
  "use strict";
  var VER = "1", SAY = ["zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix"];
  function src(n) { return "img/doigts/doigts-" + n + ".png?v=" + VER; }
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function css() {
    if (document.getElementById("dgStyle")) return;
    var s = document.createElement("style"); s.id = "dgStyle";
    s.textContent = ".dg-hands{display:inline-block;line-height:0;vertical-align:middle}.dg-hands img{display:block;height:100%;width:auto;max-width:100%;margin:0 auto;-webkit-user-drag:none;user-select:none;-webkit-user-select:none;pointer-events:none}" +
      ".dg-stage{position:relative;margin:4px auto 8px;text-align:center;min-height:120px}" +
      ".dg-stage .dg-hands{height:230px;max-width:100%}.dg-stage .dg-hands img{height:auto;max-height:100%;max-width:100%}" +
      ".dg-stage.hid .dg-hands{visibility:hidden}" +
      ".dg-peek{display:none;position:absolute;left:50%;top:50%;-webkit-transform:translate(-50%,-50%);transform:translate(-50%,-50%);min-width:170px;min-height:76px;padding:8px 18px;border-radius:20px;border:3px dashed #8bbf9f;background:#f2faf6;color:#1d6b45;font:800 1.3rem Fredoka,Figtree,sans-serif;cursor:pointer}" +
      ".dg-stage.hid .dg-peek{display:block}" +
      ".dg-picks{display:flex;flex-wrap:wrap;justify-content:center;align-items:stretch;margin:8px -5px}" +
      ".dg-pick{position:relative;display:block;margin:6px 5px;padding:8px 10px;border:3px solid var(--line,#d8dde6);border-radius:22px;background:var(--card,#fff);cursor:pointer;min-width:96px;min-height:96px;-webkit-tap-highlight-color:transparent}" +
      ".dg-pick .dg-hands{height:150px}.dg-pick.dg-lock{cursor:default;pointer-events:none}.dg-pick.off{display:none}" +
      ".dg-pick.good{border-color:#2e9b6a;background:#dff3e8;box-shadow:0 0 0 5px rgba(46,155,106,.22)}.dg-pick.bad{border-color:#c62f4a;background:#fde3e3}" +
      ".dg-pick.good:after,.dg-pick.bad:after,.dg-mark.good:after,.dg-mark.bad:after{position:absolute;right:6px;top:4px;font:800 1.25rem/1 Figtree,sans-serif}" +
      ".dg-pick.good:after,.dg-mark.good:after{content:'✓';color:#1d6b45}.dg-pick.bad:after,.dg-mark.bad:after{content:'✗';color:#a3213a}.dg-mark{position:relative}" +
      ".dg-coll{display:block;width:6.4em;line-height:1.2;font-size:1.75rem;text-align:center}.dg-coll span{display:block;white-space:nowrap}.dg-coll i{display:inline-block;width:1.25em;font-style:normal;text-align:center}" +
      ".dg-why{margin:6px auto 2px;text-align:center}.dg-why .dg-hands{height:190px;max-width:100%}.dg-why .dg-hands img{height:auto;max-height:100%}" +
      ".dg-why b{display:block;font:700 4.2rem/1.05 Fredoka,Figtree,sans-serif;color:#1d6b45}.dg-why small{display:block;font:700 1.5rem Fredoka,Figtree,sans-serif;color:#5b6577;min-height:1.2em}" +
      "@media (min-width:700px) and (min-height:700px){.dg-stage .dg-hands{height:300px}.dg-pick .dg-hands{height:190px}.dg-why .dg-hands{height:240px}}" +
      "@media (max-width:600px){.dg-stage .dg-hands{height:190px}.dg-pick{margin:5px 4px;padding:6px 6px;min-width:84px}.dg-pick .dg-hands{height:112px}.dg-picks.wide .dg-pick .dg-hands{height:96px}.dg-coll{font-size:1.25rem}.dg-why .dg-hands{height:150px}.dg-why b{font-size:3.4rem}}" +
      "@media (max-width:359px){.dg-picks.col .dg-pick{display:block;margin:5px auto;min-height:60px}.dg-coll{font-size:1.3rem}}" +
      "@media (max-height:600px){.dg-stage .dg-hands{height:150px}.dg-picks.wide .dg-pick .dg-hands{height:84px}}";
    document.head.appendChild(s);
  }
  /* des mains qui montrent n doigts (1 à 10) ; décoratif pour le lecteur d’écran : le nombre n’est jamais dit par la page */
  function hands(n) {
    var w = el("span", "dg-hands dg-m" + (n > 5 ? "2" : "1")), i = document.createElement("img");
    i.src = src(n); i.alt = ""; i.setAttribute("aria-hidden", "true"); i.draggable = false;
    w.appendChild(i); return w;
  }
  /* une collection de n animaux, par rangées de cinq au plus (comme les doigts : cinq et le reste) */
  function coll(n, e) {
    var b = el("span", "dg-coll");
    for (var r = 0; r < n; r += 5) { var row = el("span", ""); for (var k = r; k < Math.min(n, r + 5); k++) row.appendChild(el("i", "", e)); b.appendChild(row); }
    b.setAttribute("aria-hidden", "true");
    return b;
  }
  /* ce que dit la voix pour expliquer n : « cinq et deux, sept » (au-delà de cinq), sinon le nombre */
  function sayWhy(n) { return n > 5 ? "Regarde : cinq et " + SAY[n - 5] + ", ça fait " + SAY[n] + "." : "Regarde : " + SAY[n] + "."; }
  /* Écran d’une question dans card. o = { numCls, gridCls : classes des boutons-nombres du moteur hôte ; aid ; pick(good, why) : appelée UNE fois }.
     why() affiche l’explication (les mains, le nombre en grand, « 5 et 2 ») et renvoie la phrase à dire. Renvoie { start } :
     start() lance le compte à rebours du coup d’œil (à appeler quand la consigne a été dite ; sans effet si la question n’en a pas). */
  function mount(card, Q, o) {
    css();
    var stage = null, over = false, buttons = [], hideT = null, started = false, peek = null;
    /* les boîtes d’images ne sont pas « disabled » (le navigateur pâlirait les animaux) : verrou par classe, nom accessible conservé */
    function lock() { buttons.forEach(function (b) { if (b.classList.contains("dg-pick")) { b.classList.add("dg-lock"); b.setAttribute("aria-disabled", "true"); } else b.disabled = true; }); if (peek) peek.disabled = true; if (hideT) { clearTimeout(hideT); hideT = null; } }
    /* l’explication : les mains, le nombre en grand, « 5 et 2 ». Mains → mains (montre) : les bonnes mains sont déjà là, entourées de vert. */
    function why() {
      var w = el("div", "dg-why"); if (stage) w.appendChild(hands(Q.t)); w.appendChild(el("b", "", String(Q.t))); w.appendChild(el("small", "", Q.t > 5 ? "5 et " + (Q.t - 5) : ""));
      if (stage) { stage.className = "dg-stage"; stage.innerHTML = ""; stage.appendChild(w); } else card.insertBefore(w, card.querySelector(".dg-picks") || null);
      return sayWhy(Q.t);
    }
    function choose(b, v) {
      if (over) return; over = true; lock();
      var good = v === Q.t; b.classList.add(good ? "good" : "bad");
      if (!good) buttons.forEach(function (x, i) { if (Q.opts[i] === Q.t) x.classList.add("good"); else if (x !== b && Q.kind !== "combien") x.classList.add("off"); });   /* la bonne réponse est montrée, les autres choix s’effacent */
      if (stage) stage.classList.remove("hid");
      o.pick(good, why);
    }
    function hideSoon() { if (!Q.flash || o.aid || over) return; if (hideT) clearTimeout(hideT); hideT = setTimeout(function () { hideT = null; if (!over && stage && document.body.contains(stage)) stage.classList.add("hid"); }, Q.flash); }
    if (Q.kind === "combien" || Q.kind === "autant") {
      stage = el("div", "dg-stage"); stage.setAttribute("role", "img"); stage.setAttribute("aria-label", "Des mains qui montrent des doigts levés");
      stage.appendChild(hands(Q.t));
      if (Q.flash && !o.aid) {
        peek = el("button", "dg-peek", "👀 Revoir"); peek.type = "button"; peek.setAttribute("aria-label", "Revoir les mains");
        peek.addEventListener("click", function () { if (over) return; stage.classList.remove("hid"); if (o.peek) o.peek(); hideSoon(); });
        stage.appendChild(peek);
      }
      card.appendChild(stage);
    }
    if (Q.kind === "combien") {
      var grid = el("div", o.gridCls || "gc-grid");
      Q.opts.forEach(function (v) {
        var b = el("button", (o.numCls || "gc-num") + " dg-mark", String(v)); b.type = "button"; b.setAttribute("aria-label", "Nombre " + v);
        b.addEventListener("click", function () { choose(b, v); }); buttons.push(b); grid.appendChild(b);
      });
      card.appendChild(grid);
    } else {
      var picks = el("div", "dg-picks" + (Q.kind === "autant" ? " col" : Q.opts.some(function (v) { return v > 5; }) ? " wide" : ""));
      Q.opts.forEach(function (v, i) {
        var b = el("button", "dg-pick"); b.type = "button"; b.setAttribute("aria-label", "Choix " + (i + 1));
        b.appendChild(Q.kind === "montre" ? hands(v) : coll(v, Q.e || "🐥"));
        b.addEventListener("click", function () { choose(b, v); }); buttons.push(b); picks.appendChild(b);
      });
      card.appendChild(picks);
    }
    return { start: function () { if (started) return; started = true; hideSoon(); }, stop: function () { if (hideT) { clearTimeout(hideT); hideT = null; } } };
  }
  /* consigne dite pour une question (courte, orale) ; num = le nombre dit quand il fait partie de la consigne */
  function ask(Q) {
    if (Q.kind === "montre") return { text: "Touche les mains qui montrent", num: Q.t };
    if (Q.kind === "autant") return { text: "Touche la boîte où il y a autant d’animaux que de doigts levés." };
    return { text: Q.flash ? "Regarde bien ! Combien de doigts sont levés ?" : "Combien de doigts sont levés ?" };
  }
  window.ZooDoigts = { VER: VER, SAY: SAY, src: src, hands: hands, coll: coll, mount: mount, ask: ask, sayWhy: sayWhy, css: css };
})();
