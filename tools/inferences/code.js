  /* Règles communes (Zoo élève, espace enseignant). Réglage de l’enseignant : settings.infer.items[id] = {t, q, a:[3], ok, p:[3]} (texte modifié). */
  var BY = {}, PER = 3;
  ITEMS.forEach(function (x, i) { x.n = i + 1; BY[x.id] = x; });
  function str(v, max) { return String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, max); }
  /* n = nombre de réponses (3 pour une histoire, 4 pour une phrase à comprendre) */
  function cleanItem(x, n) {
    if (!x || typeof x !== "object") return null;
    n = n === 4 ? 4 : 3;
    var t = str(x.t, 900), q = str(x.q, 200), a = (Array.isArray(x.a) ? x.a : []).slice(0, n).map(function (s) { return str(s, 80); });
    var p = (Array.isArray(x.p) ? x.p : []).slice(0, n).map(function (s) { return str(s, n === 4 ? 24 : 12); }), ok = Math.floor(Number(x.ok));
    if (!t || !q || a.length !== n || a.some(function (s) { return !s; }) || !(ok >= 0 && ok < n)) return null;
    while (p.length < n) p.push("");
    return { t: t, q: q, a: a, ok: ok, p: p };
  }
  function clean(cfg) {
    var out = { items: {} }, src = cfg && cfg.items && typeof cfg.items === "object" && !Array.isArray(cfg.items) ? cfg.items : {};
    Object.keys(src).forEach(function (id) { var it = BY[id] && cleanItem(src[id], BY[id].a.length); if (it) out.items[id] = it; });
    return out;
  }
  /* un texte tel que l’élève l’aura : celui de l’enseignant s’il l’a modifié, sinon celui du Zoo */
  function get(id, cfg) {
    var base = BY[id]; if (!base) return null;
    var mine = cfg && cfg.items && cfg.items[id], src = mine || base;
    return { id: id, n: base.n, t: src.t, q: src.q, a: src.a.slice(), ok: src.ok, p: src.a.map(function (s, i) { return (src.p && src.p[i]) || base.p[i] || "❓"; }), own: !!mine, pic: !!base.pic };
  }
  function themeOf(id) { var i = BY[id] ? BY[id].n - 1 : -1; return THEMES.filter(function (t) { return i >= t.from && i < t.to; })[0] || null; }
  /* les prochains textes d’un élève : dans l’ordre des fiches, ceux qu’il n’a pas encore écoutés (res = {id: 1 juste, 0 faux}) */
  function next(res, n) {
    res = res && typeof res === "object" ? res : {};
    n = n || PER;
    /* tant qu’il reste des phrases à comprendre, la dernière place du cycle est pour une phrase (sinon elles n’arriveraient qu’après les 120 histoires) */
    var left = ITEMS.filter(function (x) { return res[x.id] == null; }), st = left.filter(function (x) { return !x.pic; }), ph = left.filter(function (x) { return x.pic; });
    var take = !ph.length ? st.slice(0, n) : st.length ? st.slice(0, Math.max(n - 1, 0)).concat(n > 1 || !st.length ? ph.slice(0, 1) : []) : ph.slice(0, n);
    if (n === 1) take = (st.length ? st : ph).slice(0, 1);
    return take.map(function (x) { return x.id; });
  }
  function progressClean(o) {
    var out = { res: {}, loop: {}, tries: 0 };
    if (o && typeof o === "object") {
      /* passage en cours (quota par passage, progressions.js) : nombre de séries déjà terminées à cet endroit de la boucle */
      if (o.pass && typeof o.pass === "object" && !Array.isArray(o.pass)) Object.keys(o.pass).slice(0, 60).forEach(function (k) { var n = Math.floor(Number(o.pass[k])); if (n >= 1 && n <= 9 && k.length <= 40 && !(o.loop && o.loop[k])) (out.pass = out.pass || {})[k] = n; });
      if (o.res && typeof o.res === "object") Object.keys(o.res).forEach(function (id) { if (BY[id]) out.res[id] = Number(o.res[id]) > 0 ? 1 : 0; });
      if (o.loop && typeof o.loop === "object") Object.keys(o.loop).slice(0, 200).forEach(function (k) { if (o.loop[k]) out.loop[k] = true; });
      out.tries = Math.max(0, Math.min(9999, Math.floor(Number(o.tries) || 0)));
    }
    return out;
  }
  /* Carte de progression (moteur commun, progressions.js) : les séries d’un élève, lues dans ses réponses (res), jamais remises à zéro.
     ORDER = l’ordre dans lequel le Zoo sert les textes (deux histoires et une phrase tant qu’il reste des phrases). Les textes écoutés de l’élève,
     pris dans cet ordre, sont regroupés par PER : une série est « terminée » quand ses PER textes sont écoutés, « réussie » quand au moins la moitié
     des réponses sont justes (la règle de la récompense). next = la série où il reprend (-1 = tout est écouté). */
  var ORDER = (function () { var r = {}, out = [], ids; while ((ids = next(r, PER)).length) ids.forEach(function (id) { r[id] = 1; out.push(id); }); return out; })();
  /* les textes de la série n (à partir de 0), à leur place fixe dans l’ordre du Zoo : sert au placement manuel (gs-carte.js) */
  function serie(n) { return ORDER.slice(n * PER, (n + 1) * PER); }
  function card(o) {
    var r = progressClean(o).res, heard = ORDER.filter(function (id) { return r[id] != null; }), total = Math.ceil(ORDER.length / PER);
    var seen = heard.length >= ORDER.length ? total : Math.floor(heard.length / PER), done = 0, list = [], i;
    for (i = 0; i < total; i++) {
      var ch = i < seen ? heard.slice(i * PER, (i + 1) * PER) : [], won = ch.length > 0 && ch.filter(function (id) { return r[id] === 1; }).length * 2 >= ch.length;
      if (won) done++;
      list.push({ k: "s" + (i + 1), seen: i < seen, won: won });
    }
    return { total: total, done: done, seen: seen, next: seen >= total ? -1 : seen, ready: total > 0, list: list, per: PER,
      heard: heard.length, right: heard.filter(function (id) { return r[id] === 1; }).length, items: ORDER.length };
  }
  /* score d’un élève : textes écoutés, réponses justes du premier coup */
  function score(o) { var r = progressClean(o).res, ids = Object.keys(r); return { done: ids.length, ok: ids.filter(function (id) { return r[id] === 1; }).length, total: ITEMS.length }; }
  /* Scène en pictogrammes pour les phrases : mots côte à côte ; A/B = A sur B ; A@B = A dans B ; A^B = A devant B ; + grand, - petit */
  function scene(spec) {
    var box = document.createElement("span"); box.className = "zi-scene";
    function part(t, cls) {
      var size = /\+$/.test(t) ? " zi-big" : /-$/.test(t) ? " zi-small" : ""; if (size) t = t.slice(0, -1);
      var e = document.createElement("span"); e.className = "zi-e" + size + (cls ? " " + cls : ""); e.textContent = t; return e;
    }
    String(spec || "").split(" ").filter(Boolean).forEach(function (tok) {
      var w = document.createElement("span"), m;
      if (tok.indexOf("@") > 0) { m = tok.split("@"); w.className = "zi-in"; w.appendChild(part(m[1], "zi-out")); w.appendChild(part(m[0], "zi-inner")); }
      else if (tok.indexOf("/") > 0) { m = tok.split("/"); w.className = "zi-on"; w.appendChild(part(m[0])); w.appendChild(part(m[1])); }
      else if (tok.indexOf("^") > 0) { m = tok.split("^"); w.className = "zi-front"; w.appendChild(part(m[1], "zi-back")); w.appendChild(part(m[0], "zi-fore")); }
      else { w.className = "zi-one"; w.appendChild(part(tok)); }
      box.appendChild(w);
    });
    return box;
  }
  var SCENE_CSS = ".zi-scene{display:inline-flex;align-items:flex-end;justify-content:center;line-height:1}.zi-scene>span{margin:0 .06em}.zi-big{font-size:1.45em}.zi-small{font-size:.55em}.zi-on{display:inline-flex;flex-direction:column;align-items:center;line-height:.92}.zi-in{position:relative;display:inline-block}.zi-in .zi-out{font-size:1.55em}.zi-in .zi-inner{position:absolute;left:50%;top:50%;-webkit-transform:translate(-50%,-50%);transform:translate(-50%,-50%);font-size:.72em}.zi-front{position:relative;display:inline-block;padding:0 0 .3em .62em}.zi-front .zi-back{opacity:.9}.zi-front .zi-fore{position:absolute;left:0;bottom:0;font-size:1.05em}";
  if (typeof document !== "undefined" && document.head) { var zs = document.createElement("style"); zs.textContent = SCENE_CSS; document.head.appendChild(zs); }
  window.ZooInfer = { scene: scene, THEMES: THEMES, ITEMS: ITEMS, PER: PER, clean: clean, cleanItem: cleanItem, get: get, themeOf: themeOf, next: next, progressClean: progressClean, score: score, card: card, serie: serie };
