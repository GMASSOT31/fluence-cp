/* Réglage des étapes — ÉCRAN générique (espace enseignant, dans le Catalogue). Moteur : etapes.js. Voir docs/reglage-etapes/avancement.md.
   Depuis le 22/12/2026 (demandé par Gabriel) : plus de grand éditeur d’étape. L’étape est une LISTE D’ACTIVITÉS affichée par le module appelant
   (flèches, interrupteur, roue crantée) ; ce fichier fournit
     - le modèle « une ligne par activité » : rows(items, A), flat(rows), off(row), min(row, A), total(rows, A)
         ligne = { act, musts: [paliers obligatoires, dans l’ordre], rev: révision programmée ou null }
         (des paliers voisins d’une même activité qui ne diffèrent que par le nombre de choix forment une seule ligne ; la révision de la même
          activité est rangée sur sa ligne : « Revoir plus tard » ne crée pas de deuxième ligne)
     - edit(o) : la fenêtre « roue crantée » d’UNE activité (réglages qui ont un sens pour elle, compteur recalculé tout de suite, « Revoir plus tard »)
     - add(o)  : la banque d’activités à ajouter
   Le module donne un adaptateur d’écran
     { acts: [{ id, name, group, what, content }], bank(act) → null (activité à paliers) | { what, rule, content, max, count(item) → { n, unit, label }, rev },
       missing: [{ name, why }], newId(déjàPris) → id, sig(item) → empreinte, def(act, kind) → { q, need, seuil, c },
       level: { get(item) → n, set(item, n), range(act) → { lo, hi, label, unit } }   « Choix proposés » : un PALIER par nombre coché,
       extra(item) → texte du contenu avancé, advanced(item, changed) → nœud des réglages avancés (ou null), name(act) → nom, next: « le groupe suivant » }
   Rien n’est écrit ici : edit() rend la ligne modifiée à save(row | null) → Promise<{ ok, msg }> (null = retirer l’activité). */
(function () {
  "use strict";
  var busy = false;
  function el(tag, cls, txt) { var n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; }
  function btn(txt, cls, fn) { var b = el("button", cls, txt); b.type = "button"; if (fn) b.addEventListener("click", fn); return b; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function pl(n, one, many) { return n + " " + (n > 1 ? many : one); }
  function pick(label, value, options, set, key) {
    var w = el("label", "et-field"), s = el("select");
    if (!options.some(function (o) { return o[0] === value; })) options = options.concat([[value, String(value)]]);
    options.forEach(function (o) { var x = el("option", "", o[1]); x.value = String(o[0]); s.append(x); });
    s.value = String(value); s.dataset.et = key;
    s.addEventListener("change", function () { set(Number(s.value)); });
    w.append(el("span", "", label), s);
    return w;
  }
  function stepper(label, value, lo, hi, set, key) {
    var w = el("div", "et-field"), row = el("div", "cat-stepper"), out = el("output", "et-num", String(value)), minus = btn("−", "", null), plus = btn("+", "", null);
    out.dataset.et = key; minus.setAttribute("aria-label", label + " : moins"); plus.setAttribute("aria-label", label + " : plus");
    minus.dataset.et = key + "-"; plus.dataset.et = key + "+";
    function sync() { out.textContent = String(value); minus.disabled = value <= lo; plus.disabled = value >= hi; }
    minus.addEventListener("click", function () { if (value > lo) { value--; sync(); set(value); } });
    plus.addEventListener("click", function () { if (value < hi) { value++; sync(); set(value); } });
    row.append(minus, out, plus); sync();
    w.append(el("span", "", label), row);
    return w;
  }
  var EVERY = [[1, "À chaque séance"], [2, "Une séance sur 2"], [3, "Une séance sur 3"], [4, "Une séance sur 4"]];
  var AFTER = [1, 2, 3, 4, 5, 6, 8, 10].map(function (n) { return [n, n === 1 ? "À la séance suivante" : "Dans " + n + " séances"]; });
  var AGAIN = [1, 2, 3, 4, 5, 6].map(function (n) { return [n, n === 1 ? "À chaque séance" : "Toutes les " + n + " séances"]; });
  var SEUIL = [50, 60, 70, 75, 80, 90, 100];
  function good(q, seuil) { return Math.ceil(q * seuil / 100); }   /* bonnes réponses qu’il faut : même calcul que le Zoo (bonnes × 100 ≥ seuil × questions) */

  /* ---------- modèle : une ligne par activité ---------- */
  function same(a, b, A) { return !A.bank(a.act) && a.act === b.act && a.q === b.q && a.need === b.need && a.seuil === b.seuil && a.every === b.every && !!a.off === !!b.off && A.extra(a) === A.extra(b); }
  function rows(items, A) {
    var out = [];
    (items || []).forEach(function (it) {
      var last = out[out.length - 1], host = null;
      if (it.kind === "rev") {
        out.forEach(function (r) { if (!host && r.act === it.act && !r.rev && r.musts.length) host = r; });
        if (host) host.rev = it; else out.push({ act: it.act, musts: [], rev: it });
        return;
      }
      if (last && last.musts.length && same(last.musts[0], it, A) && !last.musts.some(function (y) { return A.level.get(y) === A.level.get(it); })) last.musts.push(it);
      else out.push({ act: it.act, musts: [it], rev: null });
    });
    return out;
  }
  function all(r) { return r.musts.concat(r.rev ? [r.rev] : []); }
  function flat(list) { var out = []; list.forEach(function (r) { all(r).forEach(function (it) { out.push(it); }); }); return out; }
  function off(r) { var l = all(r); return l.length > 0 && l.every(function (it) { return !!it.off; }); }
  /* minimum pour terminer l’activité dans l’étape : paliers réellement joués × séries exigées × questions (hors révisions et nouveaux essais) ;
     une activité de la banque se compte dans son unité (exercices, lettres à tracer). null = rien d’obligatoire (désactivée, ou seulement en révision). */
  function min(r, A) {
    if (off(r) || !r.musts.length) return null;
    var B = A.bank(r.act), n = 0, m = r.musts[0];
    if (B) { var c = B.count(m), sh = c.n == null ? c.label : c.n + " " + c.label; return { n: c.n, unit: c.unit, label: c.label, key: c.key || c.label, short: sh, text: sh + " pour terminer cette activité", detail: c.detail || "" }; }
    r.musts.forEach(function (it) { n += it.need * it.q; });
    return { n: n, unit: "q", short: pl(n, "question", "questions") + " minimum", text: pl(n, "question", "questions") + " minimum pour terminer cette activité",
      detail: pl(m.q, "question", "questions") + " par série × " + pl(m.need, "série réussie", "séries réussies") + " × " + pl(r.musts.length, "palier", "paliers") };
  }
  function total(list, A) {
    /* q = questions des activités de lettres ; les autres activités sont comptées dans LEUR unité (mots à écouter, lettres à tracer, lectures…) :
       jamais converties en questions quand le jeu n’en fournit pas. units = { clé: { n, one, many } }, dans l’ordre de la liste. */
    var t = { q: 0, units: {}, order: [], open: [], parts: [] };
    list.forEach(function (r) {
      var x = min(r, A); if (!x) return;
      if (x.unit === "q") { t.q += x.n; return; }
      if (x.n == null) { if (t.open.indexOf(x.label) < 0) t.open.push(x.label); return; }
      var B = A.bank(r.act), c = B.count(r.musts[0]), k = c.key || c.label;
      if (!t.units[k]) { t.units[k] = { n: 0, one: c.one || c.label, many: c.many || c.label }; t.order.push(k); }
      t.units[k].n += x.n;
    });
    if (t.q) t.parts.push(pl(t.q, "question", "questions"));
    t.order.forEach(function (k) { var u = t.units[k]; t.parts.push(u.n + " " + (u.n > 1 ? u.many : u.one)); });
    t.open.forEach(function (l) { t.parts.push(l); });
    return t;
  }
  function when(n) { return n === 1 ? "à la séance suivante" : "dans " + n + " séances"; }
  /* résumé concret de la révision d’une ligne (vide = pas de révision) */
  function revText(r) {
    if (!r.rev || r.rev.off && !off(r)) return "";
    return r.musts.length ? "À faire dans ce groupe, puis à revoir " + when(r.rev.after) : "Seulement en révision : " + (r.rev.after === 1 ? "à la séance qui suit ce groupe" : r.rev.after + " séances après ce groupe");
  }

  /* Téléphone (≤ 720 px) : une explication est repliée sous « ℹ️ À savoir » ; sur ordinateur elle reste affichée telle quelle (CSS). */
  function wide() { return !window.matchMedia || !window.matchMedia("(max-width: 720px)").matches; }
  function tip(text) {
    var d = document.createElement("details"), sm = document.createElement("summary");
    d.className = "cat-fold et-tip"; d.dataset.etTip = ""; sm.textContent = "ℹ️ À savoir"; d.open = wide();
    d.append(sm, el("p", "cat-note", text));
    return d;
  }
  function shell(title, kicker, scopeText) {
    var d = el("dialog", "cat-dialog et-dialog"), head = el("header", "et-head"), body = el("div", "et-body"), foot = el("footer", "et-foot"), hx = el("div");
    d.setAttribute("aria-label", title);
    hx.append(el("div", "cat-kicker", kicker), el("h3", "", title));
    if (scopeText) {   /* téléphone : seul le nom du groupe reste, la phrase qui suit « — » est masquée (CSS) */
      var sc = el("p", "et-scope"), cut = scopeText.indexOf(" — "); sc.dataset.etScope = "";
      if (cut < 0) sc.textContent = scopeText; else sc.append(el("span", "", scopeText.slice(0, cut)), el("span", "et-more", scopeText.slice(cut)));
      hx.append(sc);
    }
    head.append(hx);
    d.append(head, body, foot);
    return { d: d, head: head, body: body, foot: foot };
  }

  /* ---------- la roue crantée : les réglages d’UNE activité de l’étape ---------- */
  function edit(o) {
    if (busy || typeof document.createElement("dialog").showModal !== "function") return false;
    busy = true;
    var A = o.adapter, r = clone(o.row), B = A.bank(r.act), dirty = false, working = false, trigger = document.activeElement, ids = (o.ids || []).slice();
    var stashM = null, stashR = null, room = o.room == null ? 24 : o.room;
    var savedSig = {}; all(r).forEach(function (it) { if (it.id) savedSig[it.id] = A.sig(it); });
    function fresh(src, kind) {
      var base = A.def(r.act, kind), it = { id: A.newId(ids), act: r.act, kind: kind, every: src.every || (kind === "rev" ? 2 : 1), q: src.q || base.q, need: src.need || base.need, seuil: src.seuil || base.seuil, c: clone(src.c || base.c || {}) };
      if (kind === "rev") it.after = src.after || 2;
      if (o.off) it.off = true;
      ids.push(it.id); return it;
    }
    var S = shell(A.name(r.act), "RÉGLAGES DE L’ACTIVITÉ", o.scope), d = S.d, body = S.body, msg = el("p", "cat-msg");
    msg.setAttribute("role", "status"); msg.dataset.etMsg = "";
    d.dataset.etEdit = r.act;
    var cancel = btn("Annuler", "cat-chip", function () { leave(); }); cancel.dataset.etCancel = ""; S.head.append(cancel);
    function close(savedNow, text) {
      if (!d.isConnected) return;
      busy = false; d.remove();
      if (trigger && trigger.focus && trigger.isConnected) trigger.focus();
      if (o.done) o.done(!!savedNow, text || "");
    }
    function leave() {
      if (working) return;
      if (dirty && cancel.dataset.sure !== "1") { cancel.dataset.sure = "1"; cancel2.textContent = cancel.textContent = "Abandonner les modifications ?"; msg.className = "cat-msg"; msg.textContent = "Modifications non enregistrées : touchez encore une fois pour les abandonner."; return; }
      close(false);
    }
    d.addEventListener("cancel", function (e) { e.preventDefault(); leave(); });
    function touch() { dirty = true; cancel.dataset.sure = ""; cancel.textContent = cancel2.textContent = "Annuler"; msg.className = "cat-msg"; msg.textContent = ""; }

    var main = el("section", "et-sec"), revSec = el("section", "et-sec et-revsec"), minBox = el("p", "et-min"), revSum = el("p", "et-revsum"), save, cancel2, del;
    minBox.dataset.etMin = ""; revSum.dataset.etRevsum = "";
    function sync() {
      var x = min(r, A), err = o.check ? o.check(r) : "";
      minBox.textContent = ""; minBox.dataset.n = x && x.n != null ? String(x.n) : ""; minBox.dataset.unit = x ? x.unit : "";
      if (x) { minBox.append(el("b", "", x.text + ".")); if (x.detail) minBox.append(el("small", "", x.detail)); }
      else minBox.append(el("b", "", r.musts.length ? "Activité désactivée : rien n’est demandé à l’élève." : "Rien à faire dans ce groupe : l’activité revient seulement en révision."));
      revSum.textContent = revText(r) ? revText(r) + "." : "Pas de révision programmée : l’activité se fait dans ce groupe, c’est tout.";
      revSum.dataset.on = r.rev ? "1" : "0";
      save.disabled = working || !dirty || !!err;
      if (err && dirty) { msg.className = "cat-msg err"; msg.textContent = err; }
    }
    function warn(list) {
      var w = el("p", "et-warn"); w.dataset.etWarn = "";
      w.hidden = !list.some(function (it) { return savedSig[it.id] && savedSig[it.id] !== A.sig(it); });
      w.textContent = w.hidden ? "" : "⚠️ Contenu modifié : ce palier ne sera plus le même. Les élèves qui l’avaient acquis devront le refaire ; leur ancienne réussite reste dans l’historique, elle n’est pas reportée sur le nouveau contenu.";
      return w;
    }
    function seuilField(it, set) {
      var w = pick("Seuil de réussite (%)", it.seuil, SEUIL.map(function (n) { return [n, n + " %"]; }), set, "seuil"), eq = el("small", "et-eq", "soit " + good(it.q, it.seuil) + " sur " + it.q);
      eq.dataset.et = "eq"; w.append(eq); return w;
    }
    /* ce que l’élève fait dans le groupe */
    function paintMain() {
      main.textContent = ""; main.hidden = false;
      main.append(el("h4", "", "Dans ce groupe"));
      if (!r.musts.length) { main.append(tip("Cette activité n’est pas faite dans le groupe : elle revient seulement en révision (voir ci-dessous)."), minBox); return; }
      var it = r.musts[0], grid = el("div", "et-grid4");
      if (B) {
        var bt = el("div", "et-bank-text"); bt.dataset.etBank = r.act;
        var rule = el("p", "", (B.ruleOf ? B.ruleOf(it) : B.rule) + "."); rule.dataset.etRule = "";
        bt.append(el("p", "", "Ce que fait l’élève : " + (B.whatOf ? B.whatOf(it) : B.what) + "."), rule, el("p", "", "Contenu : " + B.content + "."));
        main.append(bt);
        if (B.serie) {   /* une série = N mots (ou images), un mot = une question ; réussie avec G bonnes réponses. Les erreurs permises sont gardées quand la longueur change. */
          var sv = B.serie.get(it), sg = el("div", "et-grid4");
          sg.append(stepper(B.serie.label, sv.words, B.serie.lo, B.serie.hi, function (v) { var cur = B.serie.get(it); B.serie.set(it, v, Math.max(1, Math.min(v, v - (cur.words - cur.good)))); touch(); paintMain(); sync(); var f = d.querySelector('[data-et="words+"]'); if (f && f.disabled) f = d.querySelector('[data-et="words-"]'); if (f) f.focus(); }, "words"),
            stepper("Bonnes réponses nécessaires", sv.good, 1, sv.words, function (v) { B.serie.set(it, B.serie.get(it).words, v); touch(); paintMain(); sync(); var f = d.querySelector('[data-et="good+"]'); if (f && f.disabled) f = d.querySelector('[data-et="good-"]'); if (f) f.focus(); }, "good"));
          main.append(sg);
          if (it.need > 1) main.append(stepper("Passages de l’activité avant la suite (ancien réglage)", Math.min(it.need, B.max), 1, B.max, function (v) { it.need = v; touch(); paintMain(); sync(); }, "need"));
        } else if (B.max > 1) main.append(stepper("Exercices à ce passage", Math.min(it.need, B.max), 1, B.max, function (v) { it.need = v; touch(); sync(); }, "need"));
        var bx = A.advanced ? A.advanced(it, function () { touch(); sync(); }) : null;
        if (bx) main.append(bx);
        main.append(minBox, tip("Cette activité garde sa propre progression : l’élève y reprend où il en est. Terminée ou indisponible, elle est sautée : elle ne retarde jamais " + (A.next || "la suite") + "."));
        return;
      }
      var R = A.level.range(r.act), lv = el("div", "et-field"), chips = el("div", "et-chips"), k;
      chips.setAttribute("role", "group"); chips.setAttribute("aria-label", R.label);
      function chip(v) {
        var on = r.musts.some(function (x) { return A.level.get(x) === v; }), b = btn(String(v), "et-chip", function () {
          var mine = r.musts.filter(function (x) { return A.level.get(x) === v; })[0];
          if (mine) { if (r.musts.length < 2) return; r.musts.splice(r.musts.indexOf(mine), 1); }
          else {
            if (room < 1) { msg.textContent = "Ce groupe a déjà le nombre maximal de paliers : retirez-en un avant d’en ajouter."; return; }
            var nu = fresh({ every: it.every, q: it.q, need: it.need, seuil: it.seuil, c: it.c }, "must"), at = 0;
            A.level.set(nu, v); room--;
            while (at < r.musts.length && A.level.get(r.musts[at]) < v) at++;
            r.musts.splice(at, 0, nu);
          }
          touch(); paintMain(); sync();
          var again = d.querySelector('[data-et-level="' + v + '"]'); if (again) again.focus();
        });
        b.setAttribute("aria-pressed", String(on)); b.dataset.etLevel = String(v);
        b.setAttribute("aria-label", v + " " + R.unit + (on ? " : coché" : " : non coché"));
        return b;
      }
      for (k = R.lo; k <= R.hi; k++) chips.append(chip(k));
      var hint = el("small"), many = r.musts.length > 1;
      hint.append(el("span", "", many ? r.musts.length + " paliers" : "1 palier"), el("span", "et-more", many ? ", l’un après l’autre : chaque nombre coché est un palier à réussir" : " (cochez un autre nombre pour ajouter un palier)"));
      lv.append(el("span", "", R.label), chips, hint);
      function each(fn) { r.musts.forEach(fn); touch(); refresh(); }
      function refresh() { var eq = main.querySelector('[data-et="eq"]'); if (eq) eq.textContent = "soit " + good(it.q, it.seuil) + " sur " + it.q; sync(); }
      grid.append(lv,
        stepper("Questions par série", it.q, 4, 20, function (v) { each(function (x) { x.q = v; }); }, "q"),
        seuilField(it, function (v) { each(function (x) { x.seuil = v; }); }),
        stepper("Séries réussies d’affilée", it.need, 1, 4, function (v) { each(function (x) { x.need = v; }); }, "need"));
      main.append(pick("Fréquence de passage", it.every, EVERY, function (v) { each(function (x) { x.every = v; }); }, "every"), grid, minBox);
      var extra = A.advanced ? A.advanced(it, function () {
        r.musts.forEach(function (x) { if (x === it) return; var lvx = A.level.get(x); x.c = clone(it.c); A.level.set(x, lvx); });
        touch(); sync(); var w = main.querySelector("[data-et-warn]"); if (w) w.replaceWith(warn(r.musts));
      }) : null;
      if (extra) {
        var adv = el("details", "et-adv"), at = A.extra(it), sum = el("summary", "", "Réglages avancés");
        adv.dataset.etAdv = at ? "on" : ""; if (at) { var tg = el("span", "et-advtag", at); tg.dataset.etAdvtag = ""; sum.append(tg); }
        var inner = el("div", "et-adv-in"); inner.append(extra); adv.append(sum, inner); main.append(adv);
      }
      main.append(warn(r.musts));
    }
    /* « Revoir plus tard » : la révision programmée de CETTE activité (même ligne) */
    function paintRev() {
      revSec.textContent = "";
      var lab = el("label", "et-check"), cb = el("input"); cb.type = "checkbox"; cb.checked = !!r.rev; cb.dataset.et = "rev";
      lab.append(cb, el("span", "", "Revoir plus tard"));
      cb.addEventListener("change", function () {
        if (cb.checked) { r.rev = stashR || fresh(r.musts.length ? { q: r.musts[0].q, seuil: r.musts[0].seuil, need: 1, c: r.musts[r.musts.length - 1].c } : {}, "rev"); stashR = null; }
        else { stashR = r.rev; r.rev = null; if (!r.musts.length) { r.musts = stashM || [fresh({}, "must")]; stashM = null; } }
        touch(); paintMain(); paintRev(); sync();
        var again = d.querySelector('[data-et="rev"]'); if (again) again.focus();
      });
      revSec.append(el("h4", "", "Révision"), lab, revSum);
      if (!r.rev) { revSec.append(tip("Cochez pour que l’activité revienne toute seule quelques séances après ce groupe, sans l’ajouter une deuxième fois. Une révision ne bloque jamais la suite.")); return; }
      var v = r.rev, more = el("details", "et-adv"), inner = el("div", "et-adv-in");
      more.dataset.etRevmore = ""; more.open = !!o.revOpen || !r.musts.length;
      more.append(el("summary", "", "Délai, rythme et « Seulement en révision »"));
      inner.append(pick("Première révision après ce groupe", v.after, AFTER, function (n) { v.after = n; touch(); sync(); }, "after"),
        pick("Ensuite, tant qu’elle n’est pas réussie", v.every, AGAIN, function (n) { v.every = n; touch(); sync(); }, "revevery"));
      var ol = el("label", "et-check"), ob = el("input"); ob.type = "checkbox"; ob.checked = !r.musts.length; ob.dataset.et = "only";
      ol.append(ob, el("span", "", "Seulement en révision (ne pas la faire dans ce groupe)"));
      ob.addEventListener("change", function () {
        if (ob.checked) { stashM = r.musts; r.musts = []; }
        else { r.musts = stashM || [fresh(B ? {} : { q: v.q, seuil: v.seuil, c: v.c }, "must")]; stashM = null; }
        touch(); paintMain(); paintRev(); sync();
        var again = d.querySelector('[data-et="only"]'); if (again) again.focus();
      });
      inner.append(ol);
      if (B) inner.append(el("p", "cat-note", "Ce qui est revu : " + B.rev + "."));
      else {
        var R = A.level.range(r.act), lvl = [], k, g = el("div", "et-grid4");
        for (k = R.lo; k <= R.hi; k++) lvl.push([k, k + " " + R.unit]);
        function ch() { touch(); var eq = g.querySelector('[data-et="eq"]'); if (eq) eq.textContent = "soit " + good(v.q, v.seuil) + " sur " + v.q; var w = inner.querySelector("[data-et-warn]"); if (w) w.replaceWith(warn([v])); sync(); }
        g.append(pick(R.label + " (révision)", A.level.get(v), lvl, function (n) { A.level.set(v, n); ch(); }, "revn"),
          stepper("Questions par série", v.q, 4, 20, function (n) { v.q = n; ch(); }, "revq"),
          seuilField(v, function (n) { v.seuil = n; ch(); }),
          stepper("Séries réussies", v.need, 1, 4, function (n) { v.need = n; ch(); }, "revneed"));
        inner.append(tip("La révision reprend les lettres de ce groupe, dans cette écriture. Une série à la fois ; elle est acquise après le nombre de séries réussies ci-dessous."), g);
        var rx = A.advanced ? A.advanced(v, ch) : null; if (rx) inner.append(rx);
        inner.append(warn([v]));
      }
      more.append(inner); revSec.append(more);
    }
    function run(next, okText) {
      working = true; sync(); d.dataset.locked = "1"; msg.className = "cat-msg"; msg.textContent = "Enregistrement…";
      var p; try { p = o.save(next); } catch (e) { p = Promise.resolve({ ok: false, msg: "Erreur" }); }
      Promise.resolve(p).then(function (x) { return x || { ok: false }; }, function () { return { ok: false }; }).then(function (x) {
        working = false; delete d.dataset.locked;
        if (x.ok) { close(true, okText); return; }
        msg.className = "cat-msg err"; msg.textContent = "⚠️ Non enregistré : " + (x.msg || "vérifiez la connexion") + ". Rien n’a changé pour les élèves ; réessayez.";
        sync();
      });
    }
    save = btn("Enregistrer", "cat-primary", function () { if (!save.disabled) run(r, "✓ « " + A.name(r.act) + " » : réglages enregistrés pour ce groupe seulement."); });
    save.dataset.etSave = "";
    cancel2 = btn("Annuler", "cat-chip", function () { leave(); }); cancel2.dataset.etCancel2 = "";
    del = btn("Retirer cette activité du groupe", "et-link", function () {
      if (working) return;
      var err = o.check ? o.check(null) : "";
      if (err) { msg.className = "cat-msg err"; msg.textContent = err; return; }
      if (del.dataset.sure !== "1") { del.dataset.sure = "1"; del.textContent = "Confirmer : retirer cette activité et ses réglages"; msg.className = "cat-msg"; msg.textContent = "Pour la garder avec ses réglages sans la proposer, fermez et utilisez plutôt l’interrupteur de la ligne."; return; }
      run(null, "✓ Activité retirée de ce groupe. Les résultats des élèves sont gardés.");
    });
    del.dataset.etRemove = "";
    var actions = el("div", "cat-dactions"); actions.append(del, cancel2, save);
    S.foot.append(msg, actions);
    if (o.off) body.append(el("p", "et-warn", "Activité désactivée : ses réglages sont gardés, elle n’est pas proposée aux élèves. Réactivez-la avec l’interrupteur de la ligne."));
    body.append(main, revSec);
    document.body.append(d);
    paintMain(); paintRev(); sync();
    d.showModal();
    return true;
  }

  /* ---------- « + Ajouter une activité » : la banque ---------- */
  function add(o) {
    if (busy || typeof document.createElement("dialog").showModal !== "function") return false;
    busy = true;
    var A = o.adapter, trigger = document.activeElement, S = shell("Ajouter une activité", "BANQUE D’ACTIVITÉS DE FRANÇAIS", o.scope), d = S.d, groups = {}, order = [];
    d.dataset.etAddbox = "";
    function close(act) { if (!d.isConnected) return; busy = false; d.remove(); if (act) o.pick(act); else if (trigger && trigger.focus && trigger.isConnected) trigger.focus(); }
    d.addEventListener("cancel", function (e) { e.preventDefault(); close(null); });
    var cancel = btn("Fermer", "cat-chip", function () { close(null); }); cancel.dataset.etCancel = ""; S.head.append(cancel);
    A.acts.forEach(function (a) { var g = a.group || ""; if (!groups[g]) { groups[g] = []; order.push(g); } groups[g].push(a); });
    order.forEach(function (g) {
      var sec = el("section", "et-sec"), list = el("div", "et-banklist");
      if (g) sec.append(el("h4", "", g + " (" + groups[g].length + ")"));
      groups[g].forEach(function (a) {
        var b = btn("", "et-bankitem", function () { close(a.id); }), tx = el("span", "et-bankitem-text");
        b.dataset.etPick = a.id; b.dataset.etGroup = g;
        tx.append(el("b", "", a.name));
        if (a.what) tx.append(el("small", "", a.what));
        if (a.content) tx.append(el("small", "et-bankitem-content", "Contenu : " + a.content));
        b.append(tx, el("span", "et-bankitem-plus", "+ Ajouter"));
        list.append(b);
      });
      sec.append(list); S.body.append(sec);
    });
    if (A.missing && A.missing.length) {
      var ms = el("details", "et-adv"), mu = el("ul", "et-missing"); ms.dataset.etMissing = String(A.missing.length);
      ms.append(el("summary", "", "Pas encore utilisables dans un groupe (" + A.missing.length + ")"));
      A.missing.forEach(function (x) { var li = el("li"); li.append(el("b", "", x.name + " : "), document.createTextNode(x.why + ".")); mu.append(li); });
      ms.append(mu); S.body.append(ms);
    }
    S.foot.append(tip("L’activité est ajoutée à la fin de la liste de ce groupe, avec ses réglages de départ. Déplacez-la avec ↑ ↓, réglez-la avec la roue crantée."));
    document.body.append(d);
    d.showModal();
    return true;
  }
  window.ZooEtapesEditor = { rows: rows, flat: flat, all: all, off: off, min: min, total: total, revText: revText, edit: edit, add: add, good: good };
})();
