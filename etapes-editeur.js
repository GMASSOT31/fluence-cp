/* Réglage des étapes — ÉDITEUR générique (espace enseignant, dans le Catalogue). Moteur : etapes.js. Voir docs/reglage-etapes/avancement.md.
   L’éditeur ne connaît aucune matière : le module appelant lui donne un adaptateur d’écran
     { acts: [{ id, name }], clean(plan) → plan | null, newId(déjàPris) → id, sig(item) → empreinte, def(act, kind) → valeurs de départ (q, need, seuil, c),
       content(item, changed) → nœud des champs « contenu de l’exercice », label(item) → texte court, reco() → plan recommandé sans identifiants, legacy: texte du parcours habituel }
   et save(plan | null) → Promise<{ ok, msg }> (null = revenir au parcours habituel). Rien n’est écrit avant « Enregistrer ».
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
    options.forEach(function (o) { var x = el("option", "", o[1]); x.value = String(o[0]); s.append(x); });
    s.value = String(value); s.dataset.et = key;
    s.addEventListener("change", function () { set(Number(s.value)); });
    w.append(el("span", "", label), s);
    return w;
  }
  function stepper(label, value, lo, hi, set, key, hint) {
    var w = el("div", "et-field"), row = el("div", "cat-stepper"), out = el("output", "et-num", String(value)), minus = btn("−", "", null), plus = btn("+", "", null);
    out.dataset.et = key; minus.setAttribute("aria-label", label + " : moins"); plus.setAttribute("aria-label", label + " : plus");
    function sync() { out.textContent = String(value); minus.disabled = value <= lo; plus.disabled = value >= hi; }
    minus.addEventListener("click", function () { if (value > lo) { value--; sync(); set(value); } });
    plus.addEventListener("click", function () { if (value < hi) { value++; sync(); set(value); } });
    row.append(minus, out, plus); sync();
    w.append(el("span", "", label), row); if (hint) w.append(el("small", "", hint));
    return w;
  }
  var EVERY = [[1, "À chaque séance"], [2, "Une séance sur 2"], [3, "Une séance sur 3"], [4, "Une séance sur 4"]];
  var AFTER = [1, 2, 3, 4, 5, 6, 8, 10].map(function (n) { return [n, n === 1 ? "À la séance suivante" : n + " séances après la sortie"]; });
  var AGAIN = [1, 2, 3, 4, 5, 6].map(function (n) { return [n, n === 1 ? "À chaque séance" : "Toutes les " + n + " séances"]; });
  var SEUIL = [60, 70, 75, 80, 90, 100].map(function (n) { return [n, n + " % de bonnes réponses"]; });

  function open(o) {
    if (busy || typeof document.createElement("dialog").showModal !== "function") return false;
    busy = true; o.max = o.max || 12;
    var A = o.adapter, saved = o.plan ? clone(o.plan) : null, items = saved ? clone(saved.items) : [], dirty = false, working = false, trigger = document.activeElement;
    var savedSig = {}; (saved ? saved.items : []).forEach(function (it) { savedSig[it.id] = A.sig(it); });
    var d = el("dialog", "cat-dialog et-dialog"), head = el("header", "et-head"), body = el("div", "et-body"), foot = el("footer", "et-foot"), msg = el("p", "cat-msg");
    d.setAttribute("aria-label", o.title); msg.setAttribute("role", "status"); msg.dataset.etMsg = "";
    var hx = el("div"); hx.append(el("div", "cat-kicker", "RÉGLAGE DE L’ÉTAPE"), el("h3", "", o.title)); if (o.sub) hx.append(el("p", "cat-note", o.sub));
    var cancel = btn("Annuler", "cat-chip", function () { leave(); }); cancel.dataset.etCancel = "";
    head.append(hx, cancel);
    function used() { return items.map(function (x) { return x.id; }); }
    function add(kind, src) {
      var act = (src && src.act) || A.acts[0].id, base = A.def(act, kind), it = { id: A.newId(used()), act: act, kind: kind, every: (src && src.every) || (kind === "rev" ? 2 : 1), q: (src && src.q) || base.q, need: (src && src.need) || base.need, seuil: (src && src.seuil) || base.seuil, c: clone((src && src.c) || base.c || {}) };
      if (kind === "rev") it.after = (src && src.after) || 1;
      items.push(it); return it;
    }
    function touch() { dirty = true; msg.textContent = ""; cancel.textContent = "Annuler"; cancel.dataset.sure = ""; sync(); }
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

    function card(it, n, list) {
      var c = el("div", "et-card"), top = el("div", "et-card-top"), sel = el("select"), grid = el("div", "et-grid"), rev = it.kind === "rev";
      c.dataset.etItem = it.id; c.dataset.etKind = it.kind;
      A.acts.forEach(function (a) { var x = el("option", "", a.name); x.value = a.id; sel.append(x); });
      sel.value = it.act; sel.setAttribute("aria-label", "Activité"); sel.dataset.et = "act";
      sel.addEventListener("change", function () { it.act = sel.value; it.c = clone(A.def(it.act, it.kind).c || {}); touch(); paint(); });
      var up = btn("▲", "et-ico", function () { move(it, -1); }), down = btn("▼", "et-ico", function () { move(it, 1); }), del = btn("Retirer", "et-ico et-del", function () { items.splice(items.indexOf(it), 1); touch(); paint(); });
      up.setAttribute("aria-label", "Monter"); down.setAttribute("aria-label", "Descendre"); up.disabled = n === 0; down.disabled = n === list.length - 1;
      up.dataset.et = "up"; down.dataset.et = "down"; del.dataset.et = "del";
      top.append(el("span", "et-no", String(n + 1)), sel, up, down, del);
      var content = el("fieldset", "et-content"); content.append(el("legend", "", "Contenu de l’exercice"));
      content.append(A.content(it, function () { touch(); refresh(); }));
      var freq = el("fieldset", "et-content"); freq.append(el("legend", "", rev ? "Quand la révision revient" : "Fréquence de passage"));
      if (rev) {
        freq.append(pick("Première révision", it.after, AFTER, function (v) { it.after = v; touch(); refresh(); }, "after"),
          pick("Tant qu’elle n’est pas acquise", it.every, AGAIN, function (v) { it.every = v; touch(); refresh(); }, "every"));
      } else freq.append(pick("L’activité est proposée", it.every, EVERY, function (v) { it.every = v; touch(); refresh(); }, "every"));
      var crit = el("fieldset", "et-content"); crit.append(el("legend", "", "Série et acquis"));
      crit.append(stepper("Questions par série", it.q, 4, 20, function (v) { it.q = v; touch(); refresh(); }, "q"),
        stepper("Séries réussies exigées", it.need, 1, 4, function (v) { it.need = v; touch(); refresh(); }, "need", rev ? "une série par séance" : "de suite, sans aide"),
        pick("Une série est réussie à partir de", it.seuil, SEUIL, function (v) { it.seuil = v; touch(); refresh(); }, "seuil"));
      grid.append(content, freq, crit);
      var warn = el("p", "et-warn"); warn.dataset.etWarn = "";
      var swap = btn(rev ? "↑ En faire un passage obligatoire" : "↓ En faire une révision programmée", "et-link", function () {
        it.kind = rev ? "must" : "rev"; if (it.kind === "rev") { it.after = it.after || 1; if (it.every < 2) it.every = 2; } else { delete it.after; it.every = 1; }
        items.splice(items.indexOf(it), 1); items.push(it); touch(); paint();
      });
      swap.dataset.et = "swap";
      function refresh() {
        var was = savedSig[it.id];
        warn.hidden = !(was && was !== A.sig(it));
        warn.textContent = warn.hidden ? "" : "⚠️ Contenu modifié : ce palier ne sera plus le même. Les élèves qui l’avaient acquis devront le refaire ; leur ancienne réussite reste dans l’historique, elle n’est pas reportée sur le nouveau contenu.";
        summary();
      }
      c.append(top, grid, warn, swap); c.__refresh = refresh; refresh();
      return c;
    }
    function move(it, dir) {
      var same = items.filter(function (x) { return x.kind === it.kind; }), i = same.indexOf(it), other = same[i + dir];
      if (!other) return;
      var a = items.indexOf(it), b = items.indexOf(other); items[a] = other; items[b] = it;
      touch(); paint();
      var again = d.querySelector('[data-et-item="' + it.id + '"] [data-et="' + (dir < 0 ? "up" : "down") + '"]'); if (again && !again.disabled) again.focus();
    }
    var sumBox = el("ol", "et-sum");
    function summary() {
      sumBox.textContent = "";
      var must = items.filter(function (x) { return x.kind === "must"; }), rev = items.filter(function (x) { return x.kind === "rev"; });
      if (!items.length) { sumBox.append(el("li", "", o.adapter.legacy || "Parcours habituel du Zoo.")); return; }
      must.forEach(function (it, i) { sumBox.append(el("li", "", "Dans l’étape, " + (i + 1) + " : " + A.label(it) + " — " + pl(it.q, "question", "questions") + " par série, acquis après " + pl(it.need, "série réussie", "séries réussies de suite") + (it.every > 1 ? ", proposé une séance sur " + it.every : "") + ".")); });
      sumBox.append(el("li", "et-exit", must.length ? "Sortie de l’étape : dès que " + (must.length > 1 ? "ces passages obligatoires sont acquis" : "ce passage obligatoire est acquis") + ". Passer à la suite ne valide rien d’autre." : "Il faut au moins un passage obligatoire pour sortir de l’étape."));
      rev.forEach(function (it) { sumBox.append(el("li", "", "Plus tard : " + A.label(it) + " — " + (it.after === 1 ? "à la séance qui suit la sortie" : it.after + " séances après la sortie") + ", puis " + (it.every === 1 ? "à chaque séance" : "toutes les " + it.every + " séances") + " jusqu’à " + pl(it.need, "série réussie", "séries réussies") + " (" + pl(it.q, "question", "questions") + "). Ne bloque jamais la suite.")); });
    }
    var state = el("p", "et-state"), lists = {}, save, back;
    function section(kind, title, note, addText) {
      var s = el("section", "et-sec"), list = el("div", "et-list"), addB = btn(addText, "cat-chip", function () { add(kind); touch(); paint(); var last = list.lastElementChild; if (last) last.querySelector("select").focus(); });
      s.dataset.etSec = kind; addB.dataset.etAdd = kind;
      s.append(el("h4", "", title), el("p", "cat-note", note), list, addB);
      lists[kind] = { list: list, add: addB };
      return s;
    }
    function paint() {
      ["must", "rev"].forEach(function (kind) {
        var L = lists[kind], mine = items.filter(function (x) { return x.kind === kind; });
        L.list.textContent = "";
        mine.forEach(function (it, i) { L.list.append(card(it, i, mine)); });
        if (!mine.length) L.list.append(el("p", "et-empty", kind === "must" ? (items.length ? "Aucun passage obligatoire : ajoutez-en au moins un." : "Aucun réglage : l’étape suit le parcours habituel du Zoo.") : "Aucune révision programmée."));
        L.add.disabled = items.length >= o.max;
      });
      summary(); sync();
    }
    function sync() {
      var must = items.some(function (x) { return x.kind === "must"; });
      state.textContent = saved ? (dirty ? "✏️ Réglage enregistré, modifications en cours" : "✅ Réglage enregistré pour cette étape") : (items.length ? "✏️ Nouveau réglage, pas encore enregistré" : "⚪ Parcours habituel du Zoo (aucun réglage pour cette étape)");
      state.dataset.etState = saved ? "saved" : "legacy";
      save.disabled = working || !dirty || !must;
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
      var plan = A.clean({ items: items });
      if (!plan) { msg.className = "cat-msg err"; msg.textContent = "Ajoutez au moins un passage obligatoire."; return; }
      run(plan, "✓ Réglage de l’étape enregistré.");
    });
    save.dataset.etSave = "";
    back = btn("↩ Revenir au parcours habituel", "et-link", function () {
      if (working) return;
      if (back.dataset.sure !== "1") { back.dataset.sure = "1"; back.textContent = "Confirmer le retour au parcours habituel"; msg.textContent = "Les résultats des élèves sont gardés ; l’étape reprend la suite habituelle du Zoo."; return; }
      run(null, "✓ Étape revenue au parcours habituel. Les résultats des élèves sont gardés.");
    });
    back.dataset.etBack = "";
    var reco = btn("✨ Partir du réglage recommandé", "cat-chip", function () {
      items = []; A.reco().items.forEach(function (x) { add(x.kind, x); }); touch(); paint();
      msg.textContent = "Réglage recommandé posé : ajustez-le, puis enregistrez.";
    });
    reco.dataset.etReco = "";
    var help = el("details", "et-help"), ul = el("ul");
    help.append(el("summary", "", "Trois réglages à ne pas confondre"));
    [["Fréquence de passage", "quand l’activité revient (à chaque séance, une séance sur deux…). Une séance = un jour où l’élève a terminé au moins une série."],
      ["Questions par série", "la longueur d’une série, d’un seul tenant."],
      ["Séries réussies exigées", "ce qu’il faut pour que ce soit acquis. Une réussite ne compte que pour le palier joué, dans l’écriture jouée."]].forEach(function (x) { var li = el("li"); li.append(el("b", "", x[0] + " : "), document.createTextNode(x[1])); ul.append(li); });
    help.append(ul);
    var tools = el("div", "et-tools"); tools.append(reco);
    var prev = el("section", "et-sec et-preview"); prev.append(el("h4", "", "Ce que vivra l’élève"), sumBox);
    body.append(state, tools, help,
      section("must", "① Passages obligatoires", "Dans l’ordre. L’élève sort de l’étape quand ils sont tous acquis.", "+ Ajouter un passage obligatoire"),
      section("rev", "② Révisions programmées plus tard", "Elles reviennent toutes seules aux séances suivantes, une série à la fois, sans jamais bloquer la sortie de l’étape ni la suite.", "+ Ajouter une révision"),
      prev);
    var actions = el("div", "cat-dactions"), cancel2 = btn("Annuler", "cat-chip", function () { leave(); });
    actions.append(back, cancel2, save);
    foot.append(msg, actions);
    d.append(head, body, foot);
    document.body.append(d);
    paint();
    d.showModal();
    return true;
  }
  window.ZooEtapesEditor = { open: open };
})();
