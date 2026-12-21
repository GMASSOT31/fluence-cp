/* Réglage des étapes — ÉDITEUR générique (espace enseignant, dans le Catalogue). Moteur : etapes.js. Voir docs/reglage-etapes/avancement.md.
   L’éditeur ne connaît aucune matière : le module appelant lui donne un adaptateur d’écran
     { acts: [{ id, name }], clean(plan) → plan | null, newId(déjàPris) → id, sig(item) → empreinte, def(act, kind) → valeurs de départ (q, need, seuil, c),
       level: { get(item) → n, set(item, n), range(act) → { lo, hi, label, hint } }   « Choix proposés » : un PALIER par nombre coché (pas un découpage des questions),
       extra(item) → texte des réglages de contenu avancés (vide = aucun), advanced(item, changed) → nœud de ces réglages (ou null),
       label(item) → texte court, reco() → plan recommandé sans identifiants, initial() → parcours habituel de l’étape écrit comme un plan (sans identifiants),
       next: « le groupe suivant » }
   et save(plan | null) → Promise<{ ok, msg }> (null = revenir au parcours habituel). Rien n’est écrit avant « Enregistrer ».
   Écran principal (21/12/2026, demandé par Gabriel) : UNE LIGNE PAR ACTIVITÉ de l’étape, avec ses quatre réglages (choix proposés, questions par série,
   réussite, séries réussies d’affilée) ; fréquence de passage, lettres cibles et révisions programmées sont derrière « Réglages avancés » : rien n’est
   retiré ni simplifié à l’ouverture, un réglage avancé déjà enregistré est signalé sur sa ligne et repris dans le résumé.
   Plein écran sur téléphone ; à la fermeture (enregistré ou annulé), le Catalogue est resté sur la même étape. */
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
  var AFTER = [1, 2, 3, 4, 5, 6, 8, 10].map(function (n) { return [n, n === 1 ? "À la séance suivante" : n + " séances après la sortie"]; });
  var AGAIN = [1, 2, 3, 4, 5, 6].map(function (n) { return [n, n === 1 ? "À chaque séance" : "Toutes les " + n + " séances"]; });
  var SEUIL = [50, 60, 70, 75, 80, 90, 100];
  function good(q, seuil) { return Math.ceil(q * seuil / 100); }   /* bonnes réponses qu’il faut : même calcul que le Zoo (bonnes × 100 ≥ seuil × questions) */

  function open(o) {
    if (busy || typeof document.createElement("dialog").showModal !== "function") return false;
    busy = true; o.max = o.max || 24;
    var A = o.adapter, saved = o.plan ? clone(o.plan) : null, dirty = false, working = false, trigger = document.activeElement, ids = [];
    var savedSig = {}; (saved ? saved.items : []).forEach(function (it) { savedSig[it.id] = A.sig(it); });
    function fresh(src, kind) {
      var act = src.act || A.acts[0].id, base = A.def(act, kind), it = { id: A.newId(ids), act: act, kind: kind, every: src.every || (kind === "rev" ? 2 : 1), q: src.q || base.q, need: src.need || base.need, seuil: src.seuil || base.seuil, c: clone(src.c || base.c || {}) };
      if (kind === "rev") it.after = src.after || 1;
      ids.push(it.id); return it;
    }
    /* lignes = activités de l’étape ; une ligne regroupe les paliers voisins d’une même activité qui ne diffèrent que par le nombre de choix */
    var rows = [], revs = [];
    function bankOf(act) { return A.bank ? A.bank(act) : null; }
    function actSelect(sel, rev) {
      var groups = {}, order = [];
      A.acts.forEach(function (a) {
        if (rev && bankOf(a.id)) return;
        var x = el("option", "", a.name); x.value = a.id;
        if (!a.group) { sel.append(x); return; }
        if (!groups[a.group]) { groups[a.group] = document.createElement("optgroup"); groups[a.group].label = a.group; order.push(a.group); }
        groups[a.group].append(x);
      });
      order.forEach(function (g) { sel.append(groups[g]); });
    }
    function same(a, b) { return !bankOf(a.act) && a.act === b.act && a.q === b.q && a.need === b.need && a.seuil === b.seuil && a.every === b.every && A.extra(a) === A.extra(b); }
    function load(list, keep) {
      rows = []; revs = [];
      list.forEach(function (x) {
        var it = keep ? clone(x) : fresh(x, x.kind === "rev" ? "rev" : "must"), last = rows[rows.length - 1];
        if (keep) ids.push(it.id);
        if (it.kind === "rev") { revs.push(it); return; }
        if (last && same(last[0], it) && !last.some(function (y) { return A.level.get(y) === A.level.get(it); })) last.push(it); else rows.push([it]);
      });
    }
    if (saved) load(saved.items, true); else load((A.initial ? A.initial() : { items: [] }).items, false);
    function flat() { var out = []; rows.forEach(function (r) { r.forEach(function (it) { out.push(it); }); }); return out.concat(revs); }
    function count() { return flat().length; }

    var d = el("dialog", "cat-dialog et-dialog"), head = el("header", "et-head"), body = el("div", "et-body"), foot = el("footer", "et-foot"), msg = el("p", "cat-msg");
    d.setAttribute("aria-label", o.title); msg.setAttribute("role", "status"); msg.dataset.etMsg = "";
    var hx = el("div"), scope = el("p", "et-scope", "Vous réglez seulement cette étape. Les autres étapes gardent leurs activités et leurs réglages.");
    scope.dataset.etScope = "";
    hx.append(el("div", "cat-kicker", "RÉGLAGE DE L’ÉTAPE"), el("h3", "", o.title), scope);
    var cancel = btn("Annuler", "cat-chip", function () { leave(); }); cancel.dataset.etCancel = "";
    head.append(hx, cancel);
    function touch() { dirty = true; msg.className = "cat-msg"; msg.textContent = ""; cancel.textContent = "Annuler"; cancel.dataset.sure = ""; sync(); }
    function close(savedNow, text) {
      if (!d.isConnected) return;
      busy = false; d.remove();
      if (trigger && trigger.focus && trigger.isConnected) trigger.focus();
      if (o.done) o.done(!!savedNow, text || "");
    }
    function leave() {
      if (working) return;
      if (dirty && cancel.dataset.sure !== "1") { cancel.dataset.sure = "1"; cancel.textContent = "Abandonner les modifications ?"; msg.textContent = "Modifications non enregistrées : touchez encore une fois pour les abandonner."; return; }
      close(false);
    }
    d.addEventListener("cancel", function (e) { e.preventDefault(); leave(); });

    function warnOf(list) {
      var w = el("p", "et-warn"); w.dataset.etWarn = "";
      w.hidden = !list.some(function (it) { return savedSig[it.id] && savedSig[it.id] !== A.sig(it); });
      w.textContent = w.hidden ? "" : "⚠️ Contenu modifié : ce palier ne sera plus le même. Les élèves qui l’avaient acquis devront le refaire ; leur ancienne réussite reste dans l’historique, elle n’est pas reportée sur le nouveau contenu.";
      return w;
    }
    function seuilField(it, set) {
      var w = pick("Réussite", it.seuil, SEUIL.map(function (n) { return [n, n + " %"]; }), set, "seuil"), eq = el("small", "et-eq", "soit " + good(it.q, it.seuil) + " sur " + it.q);
      eq.dataset.et = "eq"; w.append(eq); return w;
    }
    function advText(it) {
      var t = []; if (it.every > 1) t.push("une séance sur " + it.every); if (A.extra(it)) t.push(A.extra(it));
      return t.join(" · ");
    }
    /* une activité de l’étape */
    function rowCard(r, n) {
      var it = r[0], c = el("div", "et-row"), top = el("div", "et-card-top"), sel = el("select"), grid = el("div", "et-grid4"), R = A.level.range(it.act);
      c.dataset.etRow = String(n); c.dataset.etAct = it.act; c.dataset.etItems = r.map(function (x) { return x.id; }).join(" ");
      var B = bankOf(it.act);
      actSelect(sel, false);
      sel.value = it.act; sel.setAttribute("aria-label", "Activité " + (n + 1)); sel.dataset.et = "act";
      sel.addEventListener("change", function () {
        var base = A.def(sel.value, "must"), R2 = A.level.range(sel.value), kept = [];
        if (bankOf(sel.value) || B) {   /* on passe d’une activité de lettres à une autre activité de français (ou l’inverse) : ligne remise aux réglages de départ de l’activité choisie */
          var one = r[0]; one.act = sel.value; one.q = base.q; one.need = base.need; one.seuil = base.seuil; one.every = 1; one.c = clone(base.c || {});
          r.length = 0; r.push(one); touch(); paint(); return;
        }
        r.forEach(function (x) { var lv = Math.min(R2.hi, Math.max(R2.lo, A.level.get(x))); x.act = sel.value; x.c = clone(base.c || {}); A.level.set(x, lv); if (!kept.some(function (y) { return A.level.get(y) === lv; })) kept.push(x); });
        r.length = 0; kept.forEach(function (x) { r.push(x); });
        touch(); paint();
      });
      var up = btn("↑", "et-ico", function () { move(r, -1); }), down = btn("↓", "et-ico", function () { move(r, 1); }), del = btn("Retirer", "et-ico et-del", function () { rows.splice(rows.indexOf(r), 1); touch(); paint(); });
      up.setAttribute("aria-label", "Monter cette activité"); down.setAttribute("aria-label", "Descendre cette activité"); del.setAttribute("aria-label", "Retirer cette activité de l’étape");
      up.disabled = n === 0; down.disabled = n === rows.length - 1; del.disabled = rows.length < 2;
      up.dataset.et = "up"; down.dataset.et = "down"; del.dataset.et = "del";
      top.append(el("span", "et-no", String(n + 1)), sel, up, down, del);
      if (B) {   /* autre activité de français : son moteur a ses propres questions et sa propre réussite ; seul le nombre d’exercices se règle ici */
        var bx = el("div", "et-bank"); bx.dataset.etBank = it.act;
        if (B.max > 1) bx.append(stepper("Exercices à ce passage", Math.min(it.need, B.max), 1, B.max, function (v) { it.need = v; touch(); summary(); }, "need"));
        var bt = el("div", "et-bank-text");
        bt.append(el("p", "", "Ce que fait l’élève : " + B.what + "."), el("p", "", B.rule + "."), el("p", "et-bank-note", "Cette activité garde sa propre progression : l’élève y reprend où il en est. Elle ne retarde jamais le groupe suivant (terminée ou indisponible, elle est sautée)."));
        bx.append(bt); c.append(top, bx);
        return c;
      }
      /* choix proposés : un palier par nombre coché */
      var lv = el("div", "et-field"), chips = el("div", "et-chips"), k;
      chips.setAttribute("role", "group"); chips.setAttribute("aria-label", R.label);
      function chip(v) {
        var on = r.some(function (x) { return A.level.get(x) === v; }), b = btn(String(v), "et-chip", function () {
          var mine = r.filter(function (x) { return A.level.get(x) === v; })[0];
          if (mine) { if (r.length < 2) return; r.splice(r.indexOf(mine), 1); }
          else {
            if (count() >= o.max) { msg.textContent = "Cette étape a déjà " + o.max + " paliers : retirez-en un avant d’en ajouter."; return; }
            var nu = fresh({ act: it.act, every: it.every, q: it.q, need: it.need, seuil: it.seuil, c: it.c }, "must"), at = 0;
            A.level.set(nu, v);
            while (at < r.length && A.level.get(r[at]) < v) at++;
            r.splice(at, 0, nu);
          }
          touch(); paint();
          var again = d.querySelector('[data-et-row="' + rows.indexOf(r) + '"] [data-et-level="' + v + '"]'); if (again) again.focus();
        });
        b.setAttribute("aria-pressed", String(on)); b.dataset.etLevel = String(v);
        b.setAttribute("aria-label", v + " " + R.unit + (on ? " : coché" : " : non coché"));
        return b;
      }
      for (k = R.lo; k <= R.hi; k++) chips.append(chip(k));
      lv.append(el("span", "", R.label), chips, el("small", "", r.length > 1 ? r.length + " paliers, l’un après l’autre" : "1 palier"));
      function all(fn) { r.forEach(fn); touch(); paint(); }
      grid.append(lv,
        stepper("Questions par série", it.q, 4, 20, function (v) { r.forEach(function (x) { x.q = v; }); touch(); refresh(); }, "q"),
        seuilField(it, function (v) { r.forEach(function (x) { x.seuil = v; }); touch(); refresh(); }),
        stepper("Séries réussies d’affilée", it.need, 1, 4, function (v) { r.forEach(function (x) { x.need = v; }); touch(); refresh(); }, "need"));
      function refresh() { var eq = c.querySelector('[data-et="eq"]'); if (eq) eq.textContent = "soit " + good(it.q, it.seuil) + " sur " + it.q; summary(); }
      /* réglages avancés de la ligne : fréquence de passage et contenu avancé (lettres cibles) */
      var adv = el("details", "et-adv"), sum = el("summary", ""), at = advText(it), inner = el("div", "et-adv-in");
      adv.dataset.etAdv = at ? "on" : "";
      sum.append(document.createTextNode("Réglages avancés de cette activité"));
      if (at) { var tag = el("span", "et-advtag", at); tag.dataset.etAdvtag = ""; sum.append(tag); }
      inner.append(pick("Fréquence de passage", it.every, EVERY, function (v) { all(function (x) { x.every = v; }); }, "every"));
      var extra = A.advanced ? A.advanced(it, function () {
        r.forEach(function (x) { if (x === it) return; var lvx = A.level.get(x); x.c = clone(it.c); A.level.set(x, lvx); });
        touch(); summary(); var w = c.querySelector("[data-et-warn]"), nw = warnOf(r); if (w) w.replaceWith(nw);
      }) : null;
      if (extra) inner.append(extra);
      adv.append(sum, inner);
      c.append(top, grid, adv, warnOf(r));
      return c;
    }
    function move(r, dir) {
      var i = rows.indexOf(r), j = i + dir; if (j < 0 || j >= rows.length) return;
      rows[i] = rows[j]; rows[j] = r; touch(); paint();
      var again = d.querySelector('[data-et-row="' + j + '"] [data-et="' + (dir < 0 ? "up" : "down") + '"]'); if (again && !again.disabled) again.focus(); else { again = d.querySelector('[data-et-row="' + j + '"] select'); if (again) again.focus(); }
    }
    /* une révision programmée (réglage avancé) */
    function revCard(it, n) {
      var c = el("div", "et-row et-rev"), top = el("div", "et-card-top"), sel = el("select"), grid = el("div", "et-grid4"), R = A.level.range(it.act), lvl = [], k;
      c.dataset.etItem = it.id; c.dataset.etKind = "rev";
      actSelect(sel, true);
      sel.value = it.act; sel.setAttribute("aria-label", "Activité de la révision " + (n + 1)); sel.dataset.et = "act";
      sel.addEventListener("change", function () { it.act = sel.value; it.c = clone(A.def(it.act, "rev").c || {}); touch(); paint(); });
      var del = btn("Retirer", "et-ico et-del", function () { revs.splice(revs.indexOf(it), 1); touch(); paint(); }); del.dataset.et = "del";
      top.append(el("span", "et-no et-no-rev", "↻"), sel, del);
      for (k = R.lo; k <= R.hi; k++) lvl.push([k, k + " " + R.unit]);
      function ch() { touch(); var w = c.querySelector("[data-et-warn]"); if (w) w.replaceWith(warnOf([it])); var eq = c.querySelector('[data-et="eq"]'); if (eq) eq.textContent = "soit " + good(it.q, it.seuil) + " sur " + it.q; summary(); }
      grid.append(pick(R.label, A.level.get(it), lvl, function (v) { A.level.set(it, v); ch(); }, "n"),
        stepper("Questions par série", it.q, 4, 20, function (v) { it.q = v; ch(); }, "q"),
        seuilField(it, function (v) { it.seuil = v; ch(); }),
        stepper("Séries réussies", it.need, 1, 4, function (v) { it.need = v; ch(); }, "need"));
      var when = el("div", "et-grid2");
      when.append(pick("Première révision", it.after, AFTER, function (v) { it.after = v; ch(); }, "after"), pick("Ensuite, tant qu’elle n’est pas acquise", it.every, AGAIN, function (v) { it.every = v; ch(); }, "every"));
      c.append(top, grid, when);
      var extra = A.advanced ? A.advanced(it, ch) : null; if (extra) c.append(extra);
      var swap = btn("↑ En faire une activité obligatoire de l’étape", "et-link", function () { revs.splice(revs.indexOf(it), 1); it.kind = "must"; delete it.after; it.every = 1; rows.push([it]); touch(); paint(); });
      swap.dataset.et = "swap";
      c.append(warnOf([it]), swap);
      return c;
    }
    /* résumé, juste avant « Enregistrer » */
    var sumBox = el("div", "et-sum"); sumBox.dataset.etSum = "";
    function summary() {
      var must = [], series = 0, questions = 0, slow = 0, other = 0;
      rows.forEach(function (r) { r.forEach(function (it) { if (bankOf(it.act)) { other += bankOf(it.act).max > 1 ? it.need : 1; return; } must.push(it); series += it.need; questions += it.need * it.q; if (it.every > 1) slow++; }); });
      sumBox.textContent = "";
      var main = el("p", "et-sum-main"); main.dataset.etSumMain = ""; main.dataset.series = String(series); main.dataset.questions = String(questions);
      main.textContent = must.length ? "Avant " + (A.next || "l’étape suivante") + " : " + pl(series, "série réussie", "séries réussies") + ", " + pl(questions, "question", "questions") + " minimum." : "Ajoutez au moins une activité de lettres : c’est elle qui fait passer à la suite.";
      sumBox.append(main);
      if (other) { var ot = el("p", "et-sum-note", "+ " + pl(other, "exercice d’une autre activité de français", "exercices d’autres activités de français") + ", avec leurs propres règles."); ot.dataset.etSumOther = String(other); sumBox.append(ot); }
      if (slow) sumBox.append(el("p", "et-sum-note", pl(slow, "palier ne passe", "paliers ne passent") + " pas à chaque séance (réglage avancé)."));
      var later = el("p", "et-sum-rev"); later.dataset.etSumRev = String(revs.length);
      later.textContent = revs.length ? "Révisions plus tard, sans bloquer la suite : " + revs.map(function (it) { return A.label(it) + " (" + pl(it.need, "série", "séries") + " de " + it.q + " questions, " + (it.after === 1 ? "à la séance suivante" : it.after + " séances après") + ", puis " + (it.every === 1 ? "à chaque séance" : "toutes les " + it.every + " séances") + ")"; }).join(" ; ") + "." : "Aucune révision programmée plus tard.";
      sumBox.append(later);
    }
    var state = el("p", "et-state"), list = el("div", "et-list"), revList = el("div", "et-list"), save, back, addB, addRev, revSum = el("summary", ""), revBox = el("details", "et-revs");
    function paint() {
      list.textContent = ""; revList.textContent = "";
      rows.forEach(function (r, i) { list.append(rowCard(r, i)); });
      if (!rows.length) list.append(el("p", "et-empty", "Aucune activité : ajoutez-en au moins une."));
      revs.forEach(function (it, i) { revList.append(revCard(it, i)); });
      if (!revs.length) revList.append(el("p", "et-empty", "Aucune révision programmée."));
      revSum.textContent = "Réglages avancés : révisions programmées plus tard (" + revs.length + ")";
      addB.disabled = addRev.disabled = count() >= o.max;
      summary(); sync();
    }
    function sync() {
      state.textContent = saved ? (dirty ? "✏️ Étape réglée par vous, modifications en cours" : "✅ Étape réglée par vous : voici ses activités, dans l’ordre.") : (dirty ? "✏️ Nouveau réglage pour cette étape, pas encore enregistré" : "⚪ Cette étape suit le parcours habituel. Voici ses activités : changez ce que vous voulez, puis enregistrez.");
      state.dataset.etState = saved ? "saved" : "legacy";
      save.disabled = working || !dirty || !rows.some(function (r) { return !bankOf(r[0].act); });
      back.hidden = !saved;
    }
    function run(plan, okText) {
      working = true; sync(); d.dataset.locked = "1"; msg.className = "cat-msg"; msg.textContent = "Enregistrement…";
      var p; try { p = o.save(plan); } catch (e) { p = Promise.resolve({ ok: false, msg: "Erreur" }); }
      Promise.resolve(p).then(function (r) { return r || { ok: false }; }, function () { return { ok: false }; }).then(function (r) {
        working = false; delete d.dataset.locked;
        if (r.ok) { close(true, okText); return; }
        msg.className = "cat-msg err"; msg.textContent = "⚠️ Non enregistré : " + (r.msg || "vérifiez la connexion") + ". Rien n’a changé pour les élèves ; réessayez.";
        sync();
      });
    }
    save = btn("Enregistrer", "cat-primary", function () {
      if (save.disabled) return;
      var plan = A.clean({ items: flat() });
      if (!plan) { msg.className = "cat-msg err"; msg.textContent = "Ajoutez au moins une activité."; return; }
      run(plan, "✓ Réglage de l’étape enregistré.");
    });
    save.dataset.etSave = "";
    back = btn("↩ Revenir au parcours habituel", "et-link", function () {
      if (working) return;
      if (back.dataset.sure !== "1") { back.dataset.sure = "1"; back.textContent = "Confirmer le retour au parcours habituel"; msg.textContent = "Les résultats des élèves sont gardés ; l’étape reprend la suite habituelle du Zoo."; return; }
      run(null, "✓ Étape revenue au parcours habituel. Les résultats des élèves sont gardés.");
    });
    back.dataset.etBack = "";
    addB = btn("+ Ajouter une activité", "cat-chip", function () {
      if (count() >= o.max) return;
      var used = rows.map(function (r) { return r[0].act; }), next = A.acts.filter(function (a) { return used.indexOf(a.id) < 0; })[0] || A.acts[0];
      rows.push([fresh({ act: next.id }, "must")]); touch(); paint();
      var last = list.lastElementChild; if (last) { last.querySelector("select").focus(); if (last.scrollIntoView) last.scrollIntoView({ block: "nearest" }); }
    });
    addB.dataset.etAdd = "must";
    addRev = btn("+ Ajouter une révision", "cat-chip", function () { revs.push(fresh({}, "rev")); touch(); paint(); var last = revList.lastElementChild; if (last) last.querySelector("select").focus(); });
    addRev.dataset.etAdd = "rev";
    var reco = btn("✨ Remplacer par le réglage recommandé", "et-link", function () {
      if (count() && reco.dataset.sure !== "1") { reco.dataset.sure = "1"; reco.textContent = "Confirmer : remplacer les activités et les révisions de cette étape"; return; }
      reco.dataset.sure = ""; reco.textContent = "✨ Remplacer par le réglage recommandé";
      load(A.reco().items, false); touch(); paint();
      msg.textContent = "Réglage recommandé posé : ajustez-le, puis enregistrez.";
    });
    reco.dataset.etReco = "";
    var main = el("section", "et-sec"); main.dataset.etSec = "must";
    main.append(el("h4", "", "Activités de l’étape, dans l’ordre"), el("p", "cat-note", "L’élève fait ces activités l’une après l’autre. « Choix proposés » : chaque nombre coché est un palier à réussir (2 choix, puis 3, puis 4…), pas un découpage des questions."), list, addB);
    if (A.bank) {
      var nb = A.acts.filter(function (a) { return bankOf(a.id); }).length, help = el("p", "cat-note", "Le menu de chaque ligne propose les activités de lettres et " + nb + " autres activités de français (sans les maths ni les échecs).");
      help.dataset.etBankHelp = String(nb); main.append(help);
      if (A.missing && A.missing.length) {
        var ms = el("details", "et-adv"), mu = el("ul", "et-missing"); ms.dataset.etMissing = String(A.missing.length);
        ms.append(el("summary", "", "Activités de français pas encore utilisables dans une étape (" + A.missing.length + ")"));
        A.missing.forEach(function (x) { var li = el("li"); li.append(el("b", "", x.name + " : "), document.createTextNode(x.why + ".")); mu.append(li); });
        ms.append(mu); main.append(ms);
      }
    }
    revBox.dataset.etSec = "rev"; revSum.dataset.etRevToggle = "";
    var revIn = el("div", "et-revs-in");
    revIn.append(el("p", "cat-note", "Une révision revient toute seule aux séances suivantes, une série à la fois. Elle ne bloque jamais la suite. Une séance = un jour où l’élève a terminé au moins une série."), revList, addRev, reco);
    revBox.append(revSum, revIn);
    body.append(state, main, revBox);
    var actions = el("div", "cat-dactions"), cancel2 = btn("Annuler", "cat-chip", function () { leave(); });
    cancel2.dataset.etCancel2 = "";
    actions.append(back, cancel2, save);
    foot.append(sumBox, msg, actions);
    d.append(head, body, foot);
    document.body.append(d);
    paint();
    d.showModal();
    return true;
  }
  window.ZooEtapesEditor = { open: open };
})();
