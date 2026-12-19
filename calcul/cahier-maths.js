/* Zoo de Calcul — activités du cahier de maths (19/12/2026, docs/cahier-maths/avancement.md) : window.CalcCahier
   🧊 Je lis les cubes   : une quantité en cubes (barres de dix dès que le domaine dépasse 10), l'élève écrit le nombre au pavé numérique.
   👫 Je trouve le voisin : le nombre qui vient juste avant ou juste après, écrit au pavé numérique.
   🔟 Je décompose        : six écritures, exactement deux justes : dizaines + unités (40 + 5) et dix répété + unités (10 + 10 + 10 + 10 + 5).
   Les étapes et leur domaine de nombres (lo…hi) sont dans calcul/engine.js (CalcEngine.XLEVELS.cubes / voisin / dizaines).
   Ici : les questions (règles pures, testées par tools/test_cahier_maths_moteur.js) et les écrans (render). Syntaxe ES5 (anciens iPad). */
(function (root) {
  "use strict";
  var ACTS = {
    cubes: { icon: "🧊", title: "Je lis les cubes", sub: "Je compte les cubes et j’écris le nombre", say: "Je compte les cubes et j’écris le nombre." },
    voisin: { icon: "👫", title: "Je trouve le voisin", sub: "Je trouve le nombre juste avant ou juste après", say: "Je trouve le nombre qui vient juste avant ou juste après." },
    dizaines: { icon: "🔟", title: "Je décompose", sub: "Je trouve les deux écritures du nombre", say: "Je trouve les deux écritures du nombre." }
  };
  function has(act) { return Object.prototype.hasOwnProperty.call(ACTS, act); }
  function shuffle(list, rng) {
    var a = list.slice(), i, j, t;
    for (i = a.length - 1; i > 0; i--) { j = Math.floor(rng() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  /* n éléments tirés dans pool : chaque tour passe par tout le pool dans un nouvel ordre ; jamais deux fois de suite la même question (clé key) */
  function take(pool, n, rng, key) {
    var out = [], bag, guard = 0;
    if (!pool.length) return out;
    while (out.length < n && guard++ < 200) {
      bag = shuffle(pool, rng);
      if (out.length && pool.length > 1 && key(bag[0]) === key(out[out.length - 1])) bag.push(bag.shift());
      for (var i = 0; i < bag.length && out.length < n; i++) out.push(bag[i]);
    }
    return out;
  }
  /* 🧊 les nombres montrés : tout le domaine ; des barres de dix dès que le domaine dépasse 10 (jusqu'à 10 : des cubes seuls) */
  function cubesPool(lv) {
    var out = [], bars = lv.hi > 10, n;
    for (n = Math.max(1, lv.lo); n <= lv.hi; n++) out.push({ n: n, ans: n, bars: bars, tens: bars ? Math.floor(n / 10) : 0, units: bars ? n % 10 : n });
    return out;
  }
  /* 👫 le voisin : le nombre montré est dans le domaine de l'étape (lo…hi) ; la réponse ne sort jamais des nombres connus à cette étape
     (de 0 à hi) : pas de « juste avant 0 », pas de « juste après » le plus grand nombre de l'étape. « Juste avant 30 » (29) est demandé :
     29 est un nombre des étapes d'avant. */
  function voisinPool(lv) {
    var out = [], n;
    for (n = lv.lo; n <= lv.hi; n++) {
      if (n - 1 >= 0) out.push({ n: n, dir: -1, ans: n - 1 });
      if (n + 1 <= lv.hi) out.push({ n: n, dir: 1, ans: n + 1 });
    }
    return out;
  }
  function crossing(q) { return Math.floor(q.n / 10) !== Math.floor(q.ans / 10); }
  function sum(text) { return String(text).split("+").reduce(function (s, x) { return s + Number(x); }, 0); }
  /* même écriture dans un autre ordre = mêmes termes */
  function terms(text) { return String(text).split("+").map(function (x) { return Number(x); }).sort(function (a, b) { return a - b; }).join("+"); }
  function rep(t, u) { var a = [], i; for (i = 0; i < t; i++) a.push(10); a.push(u); return a.join(" + "); }
  /* 🔟 un nombre se décompose de deux façons différentes seulement s'il a au moins deux dizaines et des unités (21…99, sans 30, 40…) :
     en dessous de 20, « 10 + 5 » serait les deux écritures à la fois ; une dizaine entière n'a pas d'unités à écrire. */
  function decompOK(n) { return n === Math.floor(n) && n >= 21 && n <= 99 && n % 10 !== 0; }
  function decompAnswers(n) { var t = Math.floor(n / 10), u = n % 10; return decompOK(n) ? [10 * t + " + " + u, rep(t, u)] : null; }
  /* écritures fausses : jamais la même somme, jamais les mêmes termes qu'une autre écriture proposée */
  function decompTraps(n) {
    var t = Math.floor(n / 10), u = n % 10, short = [], long = [];
    short.push(10 * u + " + " + t, t + " + " + u, 10 * t + " + " + 10 * u);
    if (u < 9) short.push(10 * t + " + " + (u + 1)); if (u > 1) short.push(10 * t + " + " + (u - 1));
    if (t < 9) short.push(10 * (t + 1) + " + " + u); short.push(10 * (t - 1) + " + " + u);
    long.push(rep(t - 1, u)); if (t < 9) long.push(rep(t + 1, u));
    if (u < 9) long.push(rep(t, u + 1)); if (u > 1) long.push(rep(t, u - 1));
    if (u >= 2 && u !== t) long.push(rep(u, t));
    function fine(x) { return sum(x) !== n; }
    return { short: short.filter(fine), long: long.filter(fine) };
  }
  function decompQuestion(n, rng) {
    var ans = decompAnswers(n); if (!ans) return null;
    var traps = decompTraps(n), picked = [], seen = {}, i;
    ans.forEach(function (a) { seen[terms(a)] = true; });
    function pick(list, k) {
      var bag = shuffle(list, rng), got = 0;
      for (i = 0; i < bag.length && got < k; i++) if (!seen[terms(bag[i])]) { seen[terms(bag[i])] = true; picked.push(bag[i]); got++; }
      return got;
    }
    /* deux écritures courtes et deux longues : la forme ne dit pas la réponse (trois courtes, trois longues en tout) */
    var miss = 2 - pick(traps.short, 2); miss += 2 - pick(traps.long, 2);
    if (miss) pick(traps.short.concat(traps.long), miss);
    if (picked.length !== 4) return null;
    var choices = shuffle(ans.map(function (a) { return { t: a, ok: true }; }).concat(picked.map(function (p) { return { t: p, ok: false }; })), rng);
    return { n: n, choices: choices };
  }
  function decompPool(lv) { var out = [], n; for (n = lv.lo; n <= lv.hi; n++) if (decompOK(n)) out.push(n); return out; }
  /* une série de n questions pour une étape (lv = CalcEngine.levelInfo) ; liste vide = rien à proposer dans ce domaine */
  function build(act, lv, n, rng) {
    rng = rng || Math.random; n = Math.max(1, Math.min(20, n || 10));
    if (!lv || !has(act)) return [];
    if (act === "cubes") return take(cubesPool(lv), n, rng, function (q) { return q.n; });
    if (act === "voisin") {
      /* les passages de dizaine du domaine (juste avant 30, juste après 9…) sont dans chaque série, mêlés aux autres questions */
      var vk = function (q) { return q.n + ":" + q.dir; }, pool = voisinPool(lv), cross = shuffle(pool.filter(crossing), rng).slice(0, n);
      var rest = take(pool.filter(function (q) { return !crossing(q); }), n - cross.length, rng, vk), list = rest.concat(cross), tries = 0;
      do { list = shuffle(list, rng); } while (tries++ < 20 && list.some(function (q, i) { return i > 0 && vk(q) === vk(list[i - 1]); }));
      return list;
    }
    var qs = [], last = "";
    take(decompPool(lv), n, rng, function (x) { return x; }).forEach(function (x) {
      var q = decompQuestion(x, rng), k = 0, pos = function (qq) { return qq.choices.map(function (c) { return c.ok ? "1" : "0"; }).join(""); };
      while (q && pos(q) === last && k++ < 8) q = decompQuestion(x, rng);   /* les deux bonnes écritures changent de place d'une question à l'autre */
      if (q) { last = pos(q); qs.push(q); }
    });
    return qs;
  }
  /* réponse juste ? cubes et voisin : le nombre écrit ; décompose : exactement les deux bonnes écritures (indices choisis) */
  function check(act, q, answer) {
    if (act === "dizaines") {
      var sel = Array.isArray(answer) ? answer : [], ok = q.choices.filter(function (c) { return c.ok; }).length;
      return sel.length === ok && sel.every(function (i, k) { return q.choices[i] && q.choices[i].ok && sel.indexOf(i) === k; });
    }
    return String(answer) !== "" && Number(answer) === q.ans;
  }
  function ask(act, q) {
    if (act === "cubes") return "Combien y a-t-il de cubes ? Écris le nombre.";
    if (act === "voisin") return "Quel nombre vient juste " + (q.dir < 0 ? "avant" : "après") + " " + q.n + " ?";
    return "Touche les deux écritures qui font " + q.n + ".";
  }
  function fix(act, q) {
    if (act === "cubes") {
      if (!q.bars) return "Il y avait " + q.n + " cube" + (q.n > 1 ? "s" : "") + ".";
      return "Il y avait " + q.n + " cubes : " + q.tens + " barre" + (q.tens > 1 ? "s" : "") + " de dix" + (q.units ? " et " + q.units + " cube" + (q.units > 1 ? "s" : "") : "") + ".";
    }
    if (act === "voisin") return "Juste " + (q.dir < 0 ? "avant" : "après") + " " + q.n + ", c’est " + q.ans + ".";
    return q.n + ", c’est " + decompAnswers(q.n).join(", et c’est aussi ") + ".";
  }

  /* ===== Écrans ===== */
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  /* dessin des cubes (SVG). Barre de dix = dix cubes collés, debout ; cubes seuls = séparés les uns des autres, à droite des barres.
     La différence se voit sans la couleur (collés / séparés, à gauche / à droite). Le dessin ne dit jamais le nombre (pas de texte, étiquette neutre). */
  function cubesSvg(q) {
    var c = 15, h = "", x, y, i, k, W, H;
    function cube(px, py, cls) { return '<rect class="' + cls + '" x="' + px + '" y="' + py + '" width="' + c + '" height="' + c + '" rx="2.5"/>'; }
    if (q.bars) {
      var gap = 9, ux = 6 + q.tens * (c + gap) + (q.tens ? 14 : 0), s = c + 5;
      H = 10 * c + 12;
      for (i = 0; i < q.tens; i++) {
        x = 6 + i * (c + gap);
        h += '<g class="cm-bar"><rect class="cm-barbox" x="' + (x - 2) + '" y="4" width="' + (c + 4) + '" height="' + (10 * c + 4) + '" rx="4"/>';
        for (k = 0; k < 10; k++) h += cube(x, 6 + k * c, "cm-ten");
        h += "</g>";
      }
      /* unités : deux colonnes de cubes séparés, comptées de bas en haut */
      for (k = 0; k < q.units; k++) { x = ux + (k % 2) * s; y = H - 6 - c - Math.floor(k / 2) * s; h += cube(x, y, "cm-unit"); }
      W = Math.max(ux + (q.units ? (q.units > 1 ? 2 * s : s) : 0), 6 + q.tens * (c + gap)) + 6;
    } else {
      var s2 = 26, c2 = 20; c = c2;
      for (k = 0; k < q.units; k++) { x = 6 + (k % 5) * s2; y = 6 + Math.floor(k / 5) * s2; h += cube(x, y, "cm-unit"); }
      W = 6 + Math.min(5, q.units) * s2 + 2; H = 6 + Math.ceil(q.units / 5) * s2 + 2;
    }
    var box = el("div", "cm-cubes" + (q.bars ? " cm-bars" : ""));
    box.innerHTML = '<svg viewBox="0 0 ' + W + " " + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="Des cubes à compter">' + h + "</svg>";
    box.setAttribute("data-tens", q.tens); box.setAttribute("data-units", q.units);
    return box;
  }
  /* pavé numérique : chiffres, effacer, valider ; deux chiffres au plus (trois si le domaine va jusqu'à 100) ; le clavier de l'ordinateur marche aussi */
  function keypad(host, max, onOK, slot) {
    /* slot = case déjà à l'écran où s'écrit le nombre (le voisin : la case vide elle-même) ; sinon une case au-dessus du pavé */
    var val = "", locked = false, wrap = el("div", "cm-pad"), base = slot ? slot.className : "cm-out", out = slot || el("div", "cm-out", ""), keys = el("div", "cm-keys"), acts = el("div", "cm-acts");
    out.setAttribute("role", "status"); out.setAttribute("aria-label", "Nombre écrit : rien");
    var del = el("button", "cm-key cm-del", "⌫ Effacer"), ok = el("button", "cm-key cm-ok primary", "✓ Valider"); del.type = ok.type = "button";
    function paint() {
      out.textContent = val === "" ? "?" : val; out.className = base + (val === "" ? " empty" : "");
      out.setAttribute("aria-label", "Nombre écrit : " + (val === "" ? "rien" : val)); ok.disabled = locked || val === ""; del.disabled = locked || val === "";
    }
    function press(d) { if (locked) return; if (val.length >= max) return; if (val === "0") val = ""; val += d; paint(); }
    function erase() { if (locked || val === "") return; val = val.slice(0, -1); paint(); }
    function valid() { if (locked || val === "") return; locked = true; paint(); Array.prototype.forEach.call(keys.querySelectorAll("button"), function (b) { b.disabled = true; }); out.className = base; keys.style.display = "none"; acts.style.display = "none"; onOK(Number(val), out); }   /* le pavé laisse la place à la correction et à « Suivant » */
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].forEach(function (d) {
      var b = el("button", "cm-key cm-digit", String(d)); b.type = "button"; b.setAttribute("data-k", d);
      b.addEventListener("click", function () { press(String(d)); }); keys.appendChild(b);
    });
    del.addEventListener("click", erase); ok.addEventListener("click", valid);
    acts.appendChild(del); acts.appendChild(ok);
    if (!slot) wrap.appendChild(out); wrap.appendChild(keys); wrap.appendChild(acts); host.appendChild(wrap);
    function onKey(e) {
      if (!document.body.contains(wrap)) { document.removeEventListener("keydown", onKey); return; }   /* écran remplacé : l'écoute s'enlève toute seule */
      var k = e.key || "", onBtn = e.target && e.target.tagName === "BUTTON";
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^[0-9]$/.test(k)) { press(k); e.preventDefault(); }
      else if (k === "Backspace" || k === "Delete") { erase(); e.preventDefault(); }
      else if (k === "Enter" && !onBtn) { valid(); e.preventDefault(); }
    }
    document.addEventListener("keydown", onKey);
    paint();
    return { value: function () { return val; }, out: out };
  }
  /* un écran de question dans host ; api.done(juste, réponse) est appelé une seule fois, à la validation */
  function render(act, q, host, api) {
    api = api || {};
    var done = false;
    function finish(good, answer) { if (done) return; done = true; if (api.done) api.done(good, answer); }
    host.appendChild(el("p", "exo-ask cm-ask", ask(act, q)));
    if (act === "cubes") {
      host.appendChild(cubesSvg(q));
      keypad(host, q.ans >= 100 ? 3 : 2, function (v, out) { var good = check(act, q, v); out.className = "cm-out " + (good ? "good" : "bad"); out.textContent = (good ? "✓ " : "✗ ") + v; finish(good, v); });
      return;
    }
    if (act === "voisin") {
      /* deux cases côte à côte dans l'ordre des nombres : la case vide est à gauche (avant) ou à droite (après), avec le mot écrit dessous */
      var row = el("div", "cm-voisin"), known = el("div", "cm-box cm-known", String(q.n)), hole = el("div", "cm-box cm-hole", "?"), tag = el("span", "cm-tag", q.dir < 0 ? "juste avant" : "juste après");
      var hw = el("div", "cm-cell"); hw.appendChild(hole); hw.appendChild(tag);
      var kw = el("div", "cm-cell"); kw.appendChild(known); kw.appendChild(el("span", "cm-tag cm-tag0", "\u00a0"));
      if (q.dir < 0) { row.appendChild(hw); row.appendChild(kw); } else { row.appendChild(kw); row.appendChild(hw); }
      row.setAttribute("data-dir", q.dir < 0 ? "avant" : "apres");
      host.appendChild(row);
      keypad(host, q.ans >= 100 ? 3 : 2, function (v, out) { var good = check(act, q, v); out.className = "cm-box cm-hole filled " + (good ? "good" : "bad"); out.textContent = (good ? "✓ " : "✗ ") + v; finish(good, v); }, hole);
      return;
    }
    /* 🔟 six écritures à cocher : exactement deux à choisir, puis « Valider » */
    host.appendChild(el("div", "cm-num", String(q.n)));
    var grid = el("div", "cm-choices"), sel = [], btns = [], count = el("p", "cm-count", ""), ok = el("button", "cm-key cm-ok primary", "✓ Valider"); ok.type = "button";
    count.setAttribute("role", "status");
    function paint(extra) {
      btns.forEach(function (b, i) { var on = sel.indexOf(i) >= 0; b.setAttribute("aria-pressed", String(on)); b.className = "cm-choice" + (on ? " on" : ""); b.querySelector(".cm-mark").textContent = on ? "✓" : ""; });
      count.textContent = extra || (sel.length + " écriture" + (sel.length > 1 ? "s" : "") + " choisie" + (sel.length > 1 ? "s" : "") + " sur 2");
      ok.disabled = sel.length !== 2;
    }
    q.choices.forEach(function (c, i) {
      var b = el("button", "cm-choice", ""); b.type = "button"; b.setAttribute("data-i", i);
      b.appendChild(el("span", "cm-mark", "")); b.appendChild(el("span", "cm-txt", c.t));
      b.addEventListener("click", function () {
        if (done) return;
        var k = sel.indexOf(i);
        if (k >= 0) { sel.splice(k, 1); paint(); return; }
        if (sel.length >= 2) { paint("Tu en as déjà choisi deux. Touche une écriture choisie pour l’enlever."); return; }
        sel.push(i); paint();
      });
      btns.push(b); grid.appendChild(b);
    });
    ok.addEventListener("click", function () {
      if (done || sel.length !== 2) return;
      var good = check(act, q, sel);
      btns.forEach(function (b, i) {
        var on = sel.indexOf(i) >= 0, right = q.choices[i].ok; b.disabled = true;
        b.className = "cm-choice" + (on ? " on" : "") + (right ? " right" : on ? " wrong" : "");
        b.querySelector(".cm-mark").textContent = right ? "✓ juste" : on ? "✗ faux" : "";
      });
      ok.disabled = true; count.textContent = "";
      finish(good, sel.slice());
    });
    host.appendChild(grid); host.appendChild(count); var acts = el("div", "cm-acts"); acts.appendChild(ok); host.appendChild(acts);
    paint();
  }

  var api = { ACTS: ACTS, has: has, build: build, check: check, ask: ask, fix: fix, sum: sum, terms: terms, decompOK: decompOK, decompAnswers: decompAnswers, decompTraps: decompTraps,
    decompQuestion: decompQuestion, decompPool: decompPool, cubesPool: cubesPool, voisinPool: voisinPool, crossing: crossing, cubesSvg: cubesSvg, render: render };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.CalcCahier = api;
})(typeof window !== "undefined" ? window : null);
