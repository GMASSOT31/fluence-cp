/* Tables de multiplication : le tableau de Pythagore 12 × 12 (window.ZooMult), partagé par le Zoo de Calcul (élève) et Ma classe (enseignant).
   Côté élève : un puzzle. Derrière le tableau, une scène du lionceau (img/pythagore/scene-01.svg … scene-15.svg) ; chaque case est une ardoise
   qui porte son calcul ; l’ardoise s’efface quand le fait est maîtrisé (règle : CalcEngine.multInfo) et la case montre alors son résultat.
   Côté enseignant : le même tableau sans image, avec trois états dits par un repère et par du texte (pas travaillé / à revoir / maîtrisé).
   Ce fichier ne fait que dessiner : il ne lit et n’écrit rien. Syntaxe ES5 (iPad iOS 12), ni flex sur les boutons, ni aspect-ratio, ni inset. */
(function (root) {
  "use strict";
  var MAX = 12, N = MAX + 1, STEP = 100 / N, SCENES = 15, SCENE_V = "1";
  function E() { return root.CalcEngine; }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function pct(k) { return (k * STEP).toFixed(4) + "%"; }
  function sceneUrl(n) { n = Math.max(0, Math.min(SCENES - 1, Math.floor(Number(n) || 0))); return "img/pythagore/scene-" + (n < 9 ? "0" : "") + (n + 1) + ".svg?v=" + SCENE_V; }
  function pl(n, one, many) { return n + " " + (n > 1 ? many : one); }

  var CSS =
    ".mp{max-width:560px;margin:10px auto 6px;text-align:center}" +
    ".mp-head{margin:0 0 6px;font:700 1.15rem Fredoka,Figtree,sans-serif}" +
    ".mp-bar{height:10px;border-radius:6px;background:#dfe5ee;overflow:hidden;margin:0 auto 8px;max-width:340px}" +
    ".mp-bar i{display:block;height:100%;background:#0d9488;border-radius:6px;transition:width .8s}" +
    ".mp-sq{position:relative;width:100%;padding-top:100%;font-size:9px;border-radius:10px;overflow:hidden;background:#f3efe4;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}" +
    ".mp-pic{position:absolute;left:7.6923%;top:7.6923%;width:92.3077%;height:92.3077%;background-color:#fdf6e3;background-size:100% 100%;background-repeat:no-repeat}" +
    ".mp-h{position:absolute;width:7.6923%;height:7.6923%;color:#39424e;font:700 1.3em Fredoka,Figtree,sans-serif}" +
    ".mp-h.on{background:#ffd866;border-radius:5px}" +
    ".mp-t{position:absolute;left:0;right:0;top:50%;-webkit-transform:translateY(-50%);transform:translateY(-50%);text-align:center;line-height:1;white-space:nowrap;pointer-events:none}" +
    ".mp-c{position:absolute;width:7.6923%;height:7.6923%;margin:0;padding:0;border:0;border-radius:0;background:transparent;color:#fff;font:700 1em Fredoka,Figtree,sans-serif;cursor:pointer;overflow:hidden;-webkit-appearance:none;appearance:none;-webkit-tap-highlight-color:transparent;transition:background-color .7s}" +
    ".mp-c:focus{outline:2px solid #ffd23f;outline-offset:-2px;z-index:3}" +
    ".mp-c.sel{outline:3px solid #ffd23f;outline-offset:-3px;z-index:2}" +
    /* élève : ardoise jamais vue, ardoise déjà vue (plus claire, trait de craie), case dévoilée */
    ".mp-c.v0{background:#333c47;box-shadow:inset 0 0 0 1px rgba(255,255,255,.13)}" +
    ".mp-c.v0 .mp-t{opacity:.6}" +
    ".mp-c.v1{background:#4d6079;box-shadow:inset 0 0 0 1px rgba(255,255,255,.13)}" +
    ".mp-c.v1::after{content:\"\";position:absolute;left:20%;right:20%;bottom:13%;border-bottom:2px dotted rgba(255,255,255,.9)}" +
    ".mp-c.op .mp-t{font-size:1.3em;text-shadow:0 0 2px #17202b,0 0 3px #17202b,0 1px 3px #17202b,0 0 6px rgba(23,32,43,.7)}" +
    ".mp-c.pop{-webkit-animation:mp-pop 1s ease-out;animation:mp-pop 1s ease-out}" +
    "@-webkit-keyframes mp-pop{0%{background:#ffe56c;-webkit-transform:scale(1.3)}55%{background:rgba(255,229,108,.55);-webkit-transform:scale(1.12)}100%{background:rgba(255,229,108,0);-webkit-transform:scale(1)}}" +
    "@keyframes mp-pop{0%{background:#ffe56c;transform:scale(1.3)}55%{background:rgba(255,229,108,.55);transform:scale(1.12)}100%{background:rgba(255,229,108,0);transform:scale(1)}}" +
    ".mp.pic-only .mp-c.op .mp-t{visibility:hidden}" +
    /* petit format (fin de série) : l’image seule, sans les calculs ; un toucher ouvre le grand tableau */
    ".mp-compact{max-width:300px;margin:4px auto 10px}" +
    ".mp-compact .mp-c .mp-t{visibility:hidden}" +
    ".mp-compact .mp-sq{box-shadow:0 2px 10px rgba(23,32,43,.18)}" +
    "@media (max-height:700px){.mp-compact{max-width:250px}}" +
    ".mp-zoom{min-height:2.7em;margin:8px 0 2px;font:700 1.05rem Figtree,sans-serif}" +
    ".mp-zoom b{display:inline-block;font:700 1.7rem Fredoka,Figtree,sans-serif;margin-right:.35em;white-space:nowrap;vertical-align:middle}" +
    ".mp-eye{margin:4px auto 0;min-height:44px;padding:6px 16px;border-radius:14px;border:2px solid #9aa6c4;background:#fff;color:#172447;font:700 1rem Fredoka,Figtree,sans-serif;cursor:pointer}" +
    /* enseignant : pas d’image ; pas travaillé = case vide, à revoir = cadre pointillé + coin marqué, maîtrisé = case pleine */
    ".mp-teacher{max-width:520px}" +
    ".mp-teacher .mp-sq{background:#fff;border:1px solid #cfd6e2}" +
    ".mp-teacher .mp-pic{display:none}" +
    ".mp-teacher .mp-c{color:#1b2433;box-shadow:inset 0 0 0 1px #e1e6ee;transition:none}" +
    ".mp-c.t0{background:#fff}" +
    ".mp-c.t1{background:#eef0ff;color:#2c3391;box-shadow:inset 0 0 0 2px #5b63d3}" +
    ".mp-c.t1::before{content:\"\";position:absolute;right:0;top:0;border-style:solid;border-width:0 .95em .95em 0;border-color:transparent #5b63d3 transparent transparent}" +
    ".mp-c.t2{background:#1f6f5c;color:#fff}" +
    ".mp-teacher .mp-c .mp-t{font-size:1.15em}" +
    ".mp-legend{margin:0 0 8px;font-size:.95rem;line-height:1.9;text-align:left}" +
    ".mp-legend span{display:inline-block;margin-right:14px;white-space:nowrap}" +
    ".mp-k{display:inline-block;position:relative;width:1.15em;height:1.15em;margin-right:5px;vertical-align:-.2em;box-shadow:inset 0 0 0 1px #c3cad6;background:#fff;overflow:hidden}" +
    ".mp-k.t1{background:#eef0ff;box-shadow:inset 0 0 0 2px #5b63d3}" +
    ".mp-k.t1::before{content:\"\";position:absolute;right:0;top:0;border-style:solid;border-width:0 .5em .5em 0;border-color:transparent #5b63d3 transparent transparent}" +
    ".mp-k.t2{background:#1f6f5c;box-shadow:none}" +
    ".mp-list{margin:6px 0 0;font-size:.92rem;text-align:left;color:#3d4657}" +
    "@media (prefers-reduced-motion: reduce){.mp-c,.mp-bar i{transition:none}.mp-c.pop{-webkit-animation:none;animation:none}}";
  function css() {
    if (document.getElementById("mp-css")) return;
    var s = document.createElement("style"); s.id = "mp-css"; s.textContent = CSS; (document.head || document.documentElement).appendChild(s);
  }

  /* Le tableau. opts = {mem, teacher, scene (0–14, élève), fresh: ["3x4", …] paires à dévoiler devant l’élève, onPop(clé, rang), title,
     compact (élève : petit format sans texte, pour la fin de série), onOpen (petit format : un toucher sur le tableau)}
     Renvoie {node, set(mem, fresh), stats()}. */
  function grid(opts) {
    opts = opts || {}; css();
    var teacher = !!opts.teacher, compact = !teacher && !!opts.compact, mem = opts.mem || null, cells = {}, heads = { r: {}, c: {} }, sel = null, timers = [];
    var box = el("div", "mp" + (teacher ? " mp-teacher" : "") + (compact ? " mp-compact" : "")), head = el("p", "mp-head"), bar = el("div", "mp-bar"), fill = el("i"), legend = el("p", "mp-legend");
    var sq = el("div", "mp-sq"), pic = el("div", "mp-pic"), zoom = el("p", "mp-zoom"), eye = el("button", "mp-eye", "🖼️ Voir mon image"), list = el("p", "mp-list");
    zoom.setAttribute("role", "status"); eye.type = "button"; eye.setAttribute("aria-pressed", "false");
    sq.setAttribute("role", "group"); sq.setAttribute("aria-label", teacher ? "Tableau de multiplication de l’élève" : "Mon tableau de multiplication");
    if (!teacher && opts.scene != null) pic.style.backgroundImage = "url(" + sceneUrl(opts.scene) + ")";
    sq.appendChild(pic);
    var corner = el("span", "mp-h"); corner.appendChild(el("span", "mp-t", "×")); corner.style.left = "0"; corner.style.top = "0"; corner.setAttribute("aria-hidden", "true"); sq.appendChild(corner);
    var k, a, b;
    for (k = 1; k <= MAX; k++) {
      var hc = el("span", "mp-h"), hr = el("span", "mp-h"); hc.appendChild(el("span", "mp-t", String(k))); hr.appendChild(el("span", "mp-t", String(k)));
      hc.style.left = pct(k); hc.style.top = "0"; hr.style.left = "0"; hr.style.top = pct(k); hc.setAttribute("aria-hidden", "true"); hr.setAttribute("aria-hidden", "true");
      heads.c[k] = hc; heads.r[k] = hr; sq.appendChild(hc); sq.appendChild(hr);
    }
    function info(x, y) { return E().multInfo(mem, x, y); }
    function word(i) { return teacher ? (!i.seen ? "pas travaillé" : i.mastered && !i.fragile ? "maîtrisé" : "à revoir") : (i.mastered ? "tu le sais" : i.seen ? "déjà vu" : "pas encore vu"); }
    function detail(x, y) {
      var i = info(x, y), calc = x + " × " + y;
      if (!teacher) return { calc: calc + " = " + (i.mastered ? x * y : "?"), text: i.mastered ? "✅ Tu le sais !" : i.seen ? "Déjà vu. Encore un effort pour effacer l’ardoise !" : "Pas encore vu." };
      var t = word(i);
      if (i.seen) {
        t += " · vu " + pl(i.asked, "fois", "fois") + ", " + (i.errors ? pl(i.errors, "erreur", "erreurs") : "sans erreur");
        if (!i.mastered) t += x === y ? " · " + pl(Math.min(i.n, 2), "série réussie", "séries réussies") + " sans aide sur 2" : " · " + pl(Math.min(i.n, 2), "série réussie", "séries réussies") + " sans aide sur 2, " + (i.o === 3 ? "les deux sens réussis" : i.o ? "un seul sens réussi (" + (i.o === 1 ? Math.min(x, y) + " × " + Math.max(x, y) : Math.max(x, y) + " × " + Math.min(x, y)) + ")" : "aucun sens réussi sans aide");
        else if (i.fragile) t += " · erreur récente : il revient en révision";
      }
      return { calc: calc + " = " + x * y, text: t };
    }
    function show(x, y) {
      var d = detail(x, y); zoom.textContent = ""; zoom.appendChild(el("b", "", d.calc)); zoom.appendChild(document.createTextNode(d.text));
      if (sel) { sel.classList.remove("sel"); } Object.keys(heads.c).forEach(function (n) { heads.c[n].classList.remove("on"); heads.r[n].classList.remove("on"); });
      sel = cells[x + "," + y]; sel.classList.add("sel"); heads.r[x].classList.add("on"); heads.c[y].classList.add("on");
      if (opts.onPick) opts.onPick(x, y, info(x, y));
    }
    function paintCell(x, y, hide) {
      var c = cells[x + "," + y], i = info(x, y), open = i.mastered && !hide, t = c.firstChild;
      if (teacher) { c.className = "mp-c " + (!i.seen ? "t0" : i.mastered && !i.fragile ? "t2" : "t1"); t.textContent = i.seen ? String(x * y) : ""; }
      else { c.className = "mp-c " + (open ? "op" : i.seen || hide ? "v1" : "v0"); t.textContent = open ? String(x * y) : x + "×" + y; }
      if (c === sel) c.classList.add("sel");
      c.setAttribute("aria-label", x + " fois " + y + (teacher || open ? " égale " + x * y : "") + " : " + (hide ? "déjà vu" : word(i)));
    }
    for (a = 1; a <= MAX; a++) for (b = 1; b <= MAX; b++) (function (x, y) {
      var c = el("button", "mp-c"); c.type = "button"; c.style.left = pct(y); c.style.top = pct(x); c.tabIndex = x === 1 && y === 1 ? 0 : -1;
      c.appendChild(el("span", "mp-t", ""));
      c.addEventListener("click", function () { if (compact) { if (opts.onOpen) opts.onOpen(); } else show(x, y); });
      c.addEventListener("keydown", function (ev) {
        var dx = { ArrowDown: 1, ArrowUp: -1, Down: 1, Up: -1 }[ev.key] || 0, dy = { ArrowRight: 1, ArrowLeft: -1, Right: 1, Left: -1 }[ev.key] || 0, nx = x + dx, ny = y + dy;
        if ((!dx && !dy) || nx < 1 || nx > MAX || ny < 1 || ny > MAX) return;
        ev.preventDefault(); c.tabIndex = -1; var t = cells[nx + "," + ny]; t.tabIndex = 0; t.focus();
      });
      cells[x + "," + y] = c; sq.appendChild(c);
    })(a, b);
    function stats() { return E().multStats(mem); }
    function header() {
      var s = stats(), none = s.total - s.seen, review = s.review, ok = s.seen - s.review;
      if (teacher) {
        legend.textContent = "";
        [["t2", "Maîtrisé : " + pl(ok, "case", "cases")], ["t1", "À revoir : " + pl(review, "case", "cases")], ["t0", "Pas travaillé : " + pl(none, "case", "cases")]].forEach(function (x) {
          var sp = el("span"), key = el("i", "mp-k " + x[0]); key.setAttribute("aria-hidden", "true"); sp.appendChild(key); sp.appendChild(document.createTextNode(x[1])); legend.appendChild(sp);
        });
        var rev = [];
        for (var x = 1; x <= MAX; x++) for (var y = x; y <= MAX; y++) { var i = info(x, y); if (i.seen && (!i.mastered || i.fragile)) rev.push(x + " × " + y); }
        list.textContent = rev.length ? "À revoir : " + rev.slice(0, 24).join(" · ") + (rev.length > 24 ? " · et " + (rev.length - 24) + " autres" : "") + "." : s.seen ? "Aucun calcul à revoir pour le moment." : "Aucun calcul travaillé pour le moment.";
      } else {
        head.textContent = (opts.title || "🧩 Mon image") + " : " + (s.cells >= s.total ? "elle est complète, bravo !" : pl(s.cells, "case dévoilée", "cases dévoilées") + " sur " + s.total);
        fill.style.width = (100 * s.cells / s.total).toFixed(1) + "%"; eye.hidden = !s.cells;
      }
    }
    function fit() { var w = sq.clientWidth; if (w) sq.style.fontSize = Math.max(6, w / N * 0.29).toFixed(2) + "px"; }
    function onResize() { if (!document.documentElement.contains(box)) { root.removeEventListener("resize", onResize); return; } fit(); }
    /* fresh : ces paires viennent d’être maîtrisées ; on les montre d’abord sous leur ardoise, puis elles s’effacent une à une devant l’élève */
    function set(m, fresh) {
      timers.forEach(clearTimeout); timers = []; mem = m || null;
      var hold = {}, reduce = !!(root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)").matches);
      (teacher || reduce ? [] : fresh || []).forEach(function (key) { hold[key] = 1; });
      for (var x = 1; x <= MAX; x++) for (var y = 1; y <= MAX; y++) paintCell(x, y, !!hold[E().multKey(x, y)]);
      header();
      var keys = Object.keys(hold), gap = Math.min(650, Math.max(140, Math.round(3600 / Math.max(1, keys.length))));   /* tout est dévoilé en 4 à 5 secondes au plus */
      keys.forEach(function (key, n) {
        timers.push(setTimeout(function () {
          if (!document.documentElement.contains(box)) return;
          var ab = key.split("x"), x = +ab[0], y = +ab[1];
          [[x, y], [y, x]].forEach(function (p, j) { if (j && x === y) return; paintCell(p[0], p[1], false); cells[p[0] + "," + p[1]].classList.add("pop"); });
          if (opts.onPop) opts.onPop(key, n);
        }, 900 + n * gap));
      });
    }
    eye.addEventListener("click", function () { var on = box.classList.toggle("pic-only"); eye.setAttribute("aria-pressed", String(on)); eye.textContent = on ? "🔢 Voir mes résultats" : "🖼️ Voir mon image"; });
    if (teacher) { box.appendChild(legend); } else if (!compact) { bar.appendChild(fill); box.appendChild(head); box.appendChild(bar); }
    box.appendChild(sq);
    if (!compact) { box.appendChild(zoom); if (teacher) box.appendChild(list); else box.appendChild(eye); }
    zoom.textContent = teacher ? "Touchez une case pour voir le détail d’un calcul." : "Touche une case pour voir son calcul.";
    set(mem, opts.fresh);
    setTimeout(fit, 0); setTimeout(fit, 300); root.addEventListener("resize", onResize);
    return { node: box, set: set, stats: stats, fit: fit };
  }
  /* résumé en une ligne (boutons, fiche) */
  function line(mem) { var s = E().multStats(mem); return pl(s.cells, "case maîtrisée", "cases maîtrisées") + " sur " + s.total + (s.review ? " · " + s.review + " à revoir" : ""); }

  root.ZooMult = { grid: grid, sceneUrl: sceneUrl, line: line, css: css, SCENES: SCENES };
})(window);
