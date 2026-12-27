/* « Je distingue les homophones » : écrans de l’enseignant. Règles dans homophones.js (ZooHomo), phrases du Zoo dans homophones-banque.js.
   · page(root, outils) : la page de réglage ouverte par ⚙ dans Catalogue › Index › Français › Orthographe :
       pour qui (tous mes élèves, une classe, un élève) ; « Familles et ordre du parcours » (activer, monter, descendre, ✎) ;
       « Contenu : [famille] » (astuce du Zoo, phrases à modifier, ajouter, supprimer, bonne réponse, aperçu, rétablir) ;
       « Série et réussite » (questions, seuil, séries à réussir, révisions, récompense).
     Tout s’enregistre à chaque geste dans les réglages du compte (settings.homo, window.pedaHomo), comme les autres réglages : aucune migration.
     Une classe ou un élève ne garde que ce qui diffère ; le reste suit le niveau du dessus (élève › classe › réglages généraux › Zoo).
     Une phrase invalide n’est jamais enregistrée : le message s’affiche sous la ligne et la saisie reste à l’écran.
   · suivi(r, outils) : bloc « Suivi des homophones » de la fiche élève (les 19 familles, filtres, diagnostic, séries, état, échéance).
   · changed() : les réglages ont été relus du serveur (autre appareil) : la page ouverte se redessine.
   Essai : node tools/test_homophones_enseignant.js */
(function () {
  "use strict";
  var H = window.ZooHomo;
  if (!H) return;
  var T = { kind: "gen", id: "", fam: H.IDS[0], wrap: null, ask: "", draft: null };
  var FROM = { student: "cet élève", "class": "la classe", gen: "vos réglages généraux", zoo: "le Zoo" };
  function el(tag, cls, txt) { var n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; }
  function btn(txt, cls, fn) { var b = el("button", cls, txt); b.type = "button"; if (fn) b.addEventListener("click", fn); return b; }
  function copy(o) { return JSON.parse(JSON.stringify(o == null ? null : o)); }
  function C() { return typeof window.ZooPedaCtx === "function" ? window.ZooPedaCtx() : {}; }
  function cfg() { if (!window.pedaHomo) window.pedaHomo = H.clean(null); return window.pedaHomo; }
  function classes() { var c = C(), me = c.currentUser && c.currentUser.id; return (c.allClasses || []).filter(function (k) { return !k.ghosted_at && k.teacher_id === me; }); }
  function students() { var ids = {}; classes().forEach(function (k) { ids[k.id] = k; }); return (C().allStudents || []).filter(function (s) { return !s.ghosted_at && ids[s.class_id]; }); }
  function student(id) { return students().filter(function (s) { return s.id === id; })[0] || null; }
  function target() {
    if (T.kind === "class") return { cid: T.id, sid: null };
    if (T.kind === "student") { var s = student(T.id); return { cid: s ? s.class_id : null, sid: T.id }; }
    return { cid: null, sid: null };
  }
  function S() { var t = target(); return H.scope(cfg(), t.cid, t.sid); }
  function level(create) {
    var c = cfg();
    if (T.kind === "gen") return c.gen;
    var m = T.kind === "class" ? c.classes : c.students;
    if (!m[T.id] && create) m[T.id] = {};
    return m[T.id] || null;
  }
  function scopeName() {
    if (T.kind === "class") { var k = classes().filter(function (x) { return x.id === T.id; })[0]; return "la classe " + (k ? k.name : ""); }
    if (T.kind === "student") { var s = student(T.id); return s ? s.nickname : "cet élève"; }
    return "tous mes élèves";
  }
  function above() { return T.kind === "student" ? "ceux de sa classe" : "vos réglages généraux"; }
  function status(text, err) { var n = T.wrap && T.wrap.querySelector("[data-hmt-status]"); if (n) { n.textContent = text; n.className = "hmt-status" + (err ? " err" : ""); } }
  /* un changement : appliqué au niveau choisi, nettoyé par le moteur, enregistré tout de suite */
  function commit(fn) {
    var c = C();
    var cc = typeof window.ZooCatalogueCtx === "function" ? window.ZooCatalogueCtx() : null;
    if ((cc && cc.ready === false) || typeof c.saveWait !== "function") { status("⚠️ Vos réglages ne sont pas chargés : rechargez la page.", true); return false; }
    fn(level(true));
    window.pedaHomo = H.clean(cfg());
    status("Enregistrement…");
    c.saveWait("pedaSave").then(function (r) { status(r && r.ok ? "✓ Enregistré" : "⚠️ Non enregistré : " + ((r && r.msg) || "vérifiez la connexion"), !(r && r.ok)); },
      function () { status("⚠️ Non enregistré : vérifiez la connexion", true); });
    return true;
  }

  /* ---------- Pour qui ? ---------- */
  function scopeBar() {
    var box = el("div", "hmt-scope"), lab = el("label", "hmt-lab", "Régler pour "), sel = el("select");
    sel.dataset.hmtScope = "";
    var o = el("option", "", "Tous mes élèves (réglages généraux)"); o.value = "gen:"; sel.append(o);
    var ks = classes(), sts = students();
    if (ks.length) {
      var g = el("optgroup"); g.label = "Une classe";
      ks.forEach(function (k) { var x = el("option", "", (cfg().classes[k.id] ? "★ " : "") + k.name); x.value = "class:" + k.id; g.append(x); });
      sel.append(g);
    }
    ks.forEach(function (k) {
      var kids = sts.filter(function (s) { return s.class_id === k.id; }).sort(function (a, b) { return String(a.nickname).localeCompare(b.nickname, "fr"); });
      if (!kids.length) return;
      var g2 = el("optgroup"); g2.label = "Un élève · " + k.name;
      kids.forEach(function (s) { var x = el("option", "", (cfg().students[s.id] ? "★ " : "") + s.nickname); x.value = "student:" + s.id; g2.append(x); });
      sel.append(g2);
    });
    sel.value = T.kind + ":" + T.id;
    if (sel.value !== T.kind + ":" + T.id) { T.kind = "gen"; T.id = ""; sel.value = "gen:"; }
    sel.addEventListener("change", function () { var v = sel.value.split(":"); T.kind = v[0]; T.id = v.slice(1).join(":"); T.ask = ""; T.draft = null; paint(); });
    lab.append(sel); box.append(lab);
    var own = level(false), has = own && Object.keys(own).length > 0;
    var note = el("p", "hmt-note", T.kind === "gen" ? "Ces réglages valent pour toutes vos classes. Une classe ou un élève peut avoir les siens (★)."
      : has ? "★ " + cap(scopeName()) + " a ses propres réglages : ce qui n’est pas changé ici suit " + above() + "."
      : cap(scopeName()) + " suit " + above() + ". Un changement fait ici ne vaudra que pour " + (T.kind === "class" ? "cette classe" : "cet élève") + ".");
    note.dataset.hmtScopeNote = has ? "own" : "herite";
    box.append(note);
    if (has) box.append(askBtn("level", T.kind === "gen" ? "↩ Rétablir tous les réglages du Zoo" : "↩ Revenir aux réglages " + (T.kind === "student" ? "de la classe" : "généraux"),
      T.kind === "gen" ? "Vos réglages généraux des homophones (ordre, familles, phrases, série) seront effacés. Les réglages des classes et des élèves restent." : "Les réglages propres à " + scopeName() + " seront effacés.",
      function () { commit(function () { var c = cfg(); if (T.kind === "gen") c.gen = {}; else delete (T.kind === "class" ? c.classes : c.students)[T.id]; }); T.draft = null; paint(); }));
    return box;
  }
  function cap(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  /* bouton en deux temps (pas de confirm() du navigateur) : la question s’affiche à la place, avec « Oui » et « Annuler » */
  function askBtn(key, label, question, yes) {
    var box = el("div", "hmt-ask");
    if (T.ask !== key) { var b = btn(label, "cat-chip hmt-restore", function () { T.ask = key; paint(); }); b.dataset.hmtAsk = key; box.append(b); return box; }
    box.classList.add("on"); box.setAttribute("role", "alertdialog"); box.setAttribute("aria-label", label);
    box.append(el("p", "hmt-note", question));
    var y = btn("Oui, rétablir", "cat-primary", function () { T.ask = ""; yes(); }); y.dataset.hmtYes = key;
    box.append(y, btn("Annuler", "cat-chip", function () { T.ask = ""; paint(); }));
    return box;
  }

  /* ---------- Familles et ordre du parcours ---------- */
  function famCard(s) {
    var card = el("section", "hmt-card"), act = H.active(s);
    card.dataset.hmtCard = "familles";
    card.append(el("h3", "hmt-h", "Familles et ordre du parcours"));
    card.append(el("p", "hmt-note", "Les 19 familles sont indépendantes : aucune n’en débloque une autre. L’ordre sert seulement à choisir par laquelle le Zoo commence. L’élève ne choisit jamais : à chaque passage, le Zoo prend une famille active (révision due, famille fragile, famille pas encore testée)."));
    var cnt = el("p", "hmt-count" + (act.length ? "" : " warn"), act.length ? act.length + (act.length > 1 ? " familles actives sur " : " famille active sur ") + H.IDS.length : "⚠️ Aucune famille active : l’activité ne proposera rien.");
    cnt.dataset.hmtActive = String(act.length); card.append(cnt);
    if (s.from.order !== "zoo" || s.from.off !== "zoo") card.append(el("p", "hmt-note muted", "Ordre : " + FROM[s.from.order] + " · familles actives : " + FROM[s.from.off] + "."));
    var list = el("ol", "hmt-fams");
    s.order.forEach(function (id, i) {
      var f = H.fam(id), info = H.bankInfo(s, id), li = el("li", "hmt-fam" + (s.off[id] ? " off" : "") + (T.fam === id ? " sel" : "")), on = el("input");
      li.dataset.hmtFam = id;
      on.type = "checkbox"; on.checked = !s.off[id]; on.setAttribute("aria-label", "Activer la famille « " + f.name + " »");
      on.addEventListener("change", function () {
        var off = copy(S().off) || {}; if (on.checked) delete off[id]; else off[id] = 1;
        if (commit(function (L) { L.off = off; })) paint(); else on.checked = !on.checked;
      });
      var name = el("span", "hmt-fname"); name.append(el("b", "", f.name), el("small", "hmt-lvl", f.lvl));
      var warn = info.dead ? "⚠️ " + info.n + (info.n > 1 ? " phrases" : " phrase") + " : il en faut " + H.MIN_BANK + " pour jouer" : info["short"] ? "⚠️ " + info.n + " phrases pour des séries de " + s.n + " : des phrases reviendront" : info.miss.length ? "⚠️ aucune phrase pour « " + info.miss.join(" », « ") + " »" : info.n + " phrases";
      var st = el("small", "hmt-bank" + (info.dead || info["short"] || info.miss.length ? " warn" : ""), warn + (s.itemsFrom[id] !== "zoo" ? " ✏️" : ""));
      st.dataset.hmtBank = String(info.n);
      var up = btn("↑", "cat-chip hmt-mv", function () { move(id, -1); }), dn = btn("↓", "cat-chip hmt-mv", function () { move(id, 1); });
      up.setAttribute("aria-label", "Monter « " + f.name + " »"); dn.setAttribute("aria-label", "Descendre « " + f.name + " »"); up.dataset.hmtUp = id; dn.dataset.hmtDown = id;
      up.disabled = i === 0; dn.disabled = i === s.order.length - 1;
      var ed = btn("✎", "cat-chip hmt-mv", function () { T.fam = id; T.draft = null; T.ask = ""; paint(); var c = T.wrap.querySelector('[data-hmt-card="contenu"]'); if (c && c.scrollIntoView) c.scrollIntoView({ block: "start" }); });
      ed.setAttribute("aria-label", "Modifier le contenu de « " + f.name + " »"); ed.title = "Modifier le contenu"; ed.dataset.hmtEdit = id;
      var tools = el("span", "hmt-tools"); tools.append(up, dn, ed);
      li.append(on, name, st, tools); list.append(li);
    });
    card.append(list);
    return card;
  }
  function move(id, d) {
    var o = S().order.slice(), i = o.indexOf(id), j = i + d;
    if (i < 0 || j < 0 || j >= o.length) return;
    o.splice(j, 0, o.splice(i, 1)[0]);
    if (commit(function (L) { L.order = o; })) { paint(); var b = T.wrap.querySelector((d < 0 ? "[data-hmt-up='" : "[data-hmt-down='") + id + "']"); if (b && !b.disabled) b.focus(); }
  }

  /* ---------- Contenu d’une famille ---------- */
  function itemsEdit(fn) {
    var cur = copy(S().items[T.fam]) || {};
    fn(cur);
    ["drop", "add"].forEach(function (k) { if (cur[k] && !cur[k].length) delete cur[k]; });
    if (cur.edit && !Object.keys(cur.edit).length) delete cur.edit;
    /* classe, élève : si le niveau au-dessus a ses propres phrases pour cette famille, « plus aucun changement » s’écrit {} (= les phrases du Zoo) ;
       sinon la famille n’est plus écrite à ce niveau */
    var t = target(), up = T.kind === "gen" ? null : H.scope(cfg(), T.kind === "student" ? t.cid : null, null).items[T.fam];
    return commit(function (L) {
      if (!L.items) L.items = {};
      if (Object.keys(cur).length || (up && Object.keys(up).length)) L.items[T.fam] = cur;
      else { delete L.items[T.fam]; if (T.kind !== "gen" && !Object.keys(L.items).length) delete L.items; }
    });
  }
  function original(id) { var f = H.fam(T.fam), n = Number(id.split(":")[1]), r = f.items.filter(function (x) { return x[0] === n; })[0]; return r ? { t: r[3], a: r[1] } : null; }
  function contentCard(s) {
    var f = H.fam(T.fam) || H.fam(H.IDS[0]), card = el("section", "hmt-card"), bank = H.bank(s, f.id), info = H.bankInfo(s, f.id);
    card.dataset.hmtCard = "contenu";
    card.append(el("h3", "hmt-h", "Contenu : " + f.name));
    var tip = el("div", "hmt-tip");
    tip.append(el("p", "hmt-rule", "💡 " + f.rule));
    f.forms.forEach(function (fo) { var p = el("p", "hmt-form"); p.append(el("b", "", H.formLabel(fo)), document.createTextNode(" " + fo.tip)); tip.append(p); });
    tip.append(el("p", "hmt-note muted", "Astuce du Zoo, montrée à l’élève avant l’entraînement et après une erreur. Repère de niveau : " + f.lvl + " (un repère, jamais un verrou)."));
    card.append(tip);
    var sum = el("p", "hmt-count" + (info.dead || info.miss.length ? " warn" : ""), ""); sum.dataset.hmtSum = "";
    card.append(sum);
    function sumText() {
      var i2 = H.bankInfo(S(), f.id);
      sum.textContent = i2.n + (i2.n > 1 ? " phrases" : " phrase") + " · " + f.forms.map(function (fo, k) { return H.formLabel(fo) + " : " + i2.per[k]; }).join(" · ") +
        (i2.dead ? " · ⚠️ il faut au moins " + H.MIN_BANK + " phrases : cette famille n’est pas proposée aux élèves" : i2["short"] ? " · ⚠️ moins de phrases que de questions par série : des phrases reviendront" : "") +
        (i2.miss.length ? " · ⚠️ aucune phrase pour « " + i2.miss.join(" », « ") + " »" : "");
      sum.className = "hmt-count" + (i2.dead || i2.miss.length || i2["short"] ? " warn" : "");
    }
    sumText();
    if (s.itemsFrom[f.id] !== "zoo" && s.itemsFrom[f.id] !== T.kind) card.append(el("p", "hmt-note muted", "Ce contenu vient de : " + FROM[s.itemsFrom[f.id]] + ". Un changement fait ici en crée une copie pour " + scopeName() + "."));
    card.append(el("p", "hmt-note", "Écrivez chaque phrase avec deux tirets bas « __ » à la place du mot à trouver, puis choisissez la bonne réponse. Une phrase n’est enregistrée que si elle est complète."));
    var list = el("div", "hmt-items");
    function row(q, isDraft) {
      var r = el("div", "hmt-item" + (q.own ? " own" : "") + (isDraft ? " draft" : "")), inp = el("input"), sel = el("select"), err = el("small", "hmt-err"), prev = el("small", "hmt-prev");
      r.dataset.hmtItem = isDraft ? "nouveau" : q.id;
      inp.type = "text"; inp.value = q.t; inp.maxLength = 160; inp.setAttribute("aria-label", isDraft ? "Nouvelle phrase à trou" : "Phrase à trou"); inp.placeholder = "Exemple : Le chat __ noir.";
      inp.autocomplete = "off"; inp.spellcheck = true;
      sel.setAttribute("aria-label", "Bonne réponse");
      var o0 = el("option", "", "Bonne réponse…"); o0.value = ""; sel.append(o0);
      f.forms.forEach(function (fo, k) { var o = el("option", "", H.formLabel(fo)); o.value = String(k); sel.append(o); });
      sel.value = q.a == null || q.a < 0 ? "" : String(q.a);
      err.setAttribute("role", "alert");
      function val() { return { t: H.norm(inp.value), a: sel.value === "" ? -1 : Number(sel.value) }; }
      function show() { var v = val(); prev.textContent = v.a >= 0 && !H.check(f, v.t, v.a) ? "→ " + H.filled(v.t, f.forms[v.a].w) : ""; }
      var gone = false;   /* la ligne a été redessinée : un événement en retard (perte du curseur) ne doit pas enregistrer deux fois */
      function save() {
        if (gone) return;
        var v = val(), bad = H.check(f, v.t, v.a);
        /* une phrase ne figure qu’une fois dans la famille */
        if (!bad && H.bank(S(), f.id).some(function (x) { return (isDraft || x.id !== q.id) && H.norm(x.t) === v.t; })) bad = "Cette phrase est déjà dans la famille.";
        show();
        if (isDraft) T.draft = { t: inp.value, a: v.a };
        if (bad) { err.textContent = (isDraft && !inp.value.trim() ? "" : "⚠️ " + bad + " (non enregistré)"); r.classList.add("bad"); return; }
        err.textContent = ""; r.classList.remove("bad");
        if (isDraft) {
          var used = {}; H.bank(S(), f.id).forEach(function (x) { used[x.id] = 1; });
          var cur0 = S().items[f.id]; if (cur0 && cur0.add && cur0.add.length >= H.ADD_MAX) { err.textContent = "⚠️ " + H.ADD_MAX + " phrases ajoutées au plus par famille."; return; }
          if (itemsEdit(function (cur) { (cur.add || (cur.add = [])).push([H.newId(f.id, used), v.t, v.a]); })) { gone = true; T.draft = null; paint(); var nb = T.wrap.querySelector("[data-hmt-add]"); if (nb) nb.focus(); }
          return;
        }
        var ok = itemsEdit(function (cur) {
          if (q.own === 2) { (cur.add || []).forEach(function (x) { if (x[0] === q.id) { x[1] = v.t; x[2] = v.a; } }); return; }
          var base = original(q.id), e = cur.edit || (cur.edit = {});
          if (base && H.norm(base.t) === v.t && base.a === v.a) delete e[q.id]; else e[q.id] = [v.t, v.a];
        });
        if (ok) { r.classList.toggle("own", !!(q.own === 2 || (function () { var b = original(q.id); return b && (H.norm(b.t) !== v.t || b.a !== v.a); })())); sumText(); refreshFams(); }
      }
      inp.addEventListener("input", show); inp.addEventListener("change", save); sel.addEventListener("change", save);
      var del = btn("Supprimer", "cat-chip hmt-del", function () {
        if (isDraft) { T.draft = null; paint(); return; }
        if (itemsEdit(function (cur) {
          if (q.own === 2) { cur.add = (cur.add || []).filter(function (x) { return x[0] !== q.id; }); return; }
          if (cur.edit) delete cur.edit[q.id];
          (cur.drop || (cur.drop = [])).push(q.id);
        })) paint();
      });
      del.setAttribute("aria-label", "Supprimer la phrase « " + (q.t || "nouvelle phrase") + " »");
      var line = el("div", "hmt-line"); line.append(inp, sel, del);
      r.append(line, prev, err); show();
      return r;
    }
    bank.forEach(function (q) { list.append(row(q, false)); });
    if (T.draft) list.append(row({ t: T.draft.t, a: T.draft.a, own: 2 }, true));
    card.append(list);
    var acts = el("div", "hmt-acts");
    var add = btn("+ Phrase", "cat-primary", function () { if (!T.draft) T.draft = { t: "", a: -1 }; paint(); var i = T.wrap.querySelector('[data-hmt-item="nouveau"] input'); if (i) i.focus(); });
    add.dataset.hmtAdd = "";
    var tryB = btn("▶ Essayer cette famille", "cat-chip", function () { tryFam(f.id); }); tryB.dataset.hmtTry = f.id;
    acts.append(add, tryB);
    card.append(acts);
    var own = level(false), mineHere = own && own.items && own.items[f.id];
    if (mineHere) card.append(askBtn("items", T.kind === "gen" ? "↩ Rétablir les phrases du Zoo pour « " + f.name + " »" : "↩ Revenir au contenu de " + (T.kind === "student" ? "la classe" : "vos réglages généraux"),
      "Vos changements sur les phrases de « " + f.name + " » (pour " + scopeName() + ") seront effacés.",
      function () { commit(function (L) { if (L.items) { delete L.items[f.id]; if (!Object.keys(L.items).length) delete L.items; } }); T.draft = null; paint(); }));
    return card;
  }
  function tryFam(id) {
    var cc = typeof window.ZooCatalogueCtx === "function" ? window.ZooCatalogueCtx() : null, t = target();
    if (!cc || typeof cc.preview !== "function" || typeof window.ZooExercisePreview !== "function") { status("L’aperçu n’est pas disponible sur cette page.", true); return; }
    var p = cc.preview("homo", "");
    p.fam = id; p.mode = "train"; p.scope = { cid: t.cid, sid: t.sid }; p.settings.homo = copy(cfg());
    window.ZooExercisePreview("zoo-connecte.html", p);
  }

  /* ---------- Série et réussite ---------- */
  function critCard(s) {
    var card = el("section", "hmt-card"); card.dataset.hmtCard = "serie";
    card.append(el("h3", "hmt-h", "Série et réussite"));
    function num(key, label, help) {
      var lim = H.LIM[key], lab = el("label", "hmt-field"), inp = el("input");
      inp.type = "number"; inp.min = String(lim[0]); inp.max = String(lim[1]); inp.value = String(s[key]); inp.dataset.hmtNum = key; inp.inputMode = "numeric";
      inp.addEventListener("change", function () {
        var v = Math.round(Number(inp.value)); if (!isFinite(v)) v = H.DEF[key];
        v = Math.max(lim[0], Math.min(lim[1], v)); inp.value = String(v);
        if (commit(function (L) { L[key] = v; })) paint();
      });
      lab.append(el("span", "", label + " (" + lim[0] + " à " + lim[1] + ")"), inp, el("small", "hmt-note muted", help + (s.from[key] !== "zoo" && s.from[key] !== T.kind ? " Valeur de : " + FROM[s.from[key]] + "." : "")));
      return lab;
    }
    card.append(num("n", "Questions par série", "10 par défaut."),
      num("pct", "Réussite demandée (%)", "Sur les premières réponses. 80 % par défaut."),
      num("series", "Séries réussies pour valider une famille", "2 par défaut : un entraînement réussi, puis une série sans aide."));
    var rl = el("label", "hmt-field"), ri = el("input");
    ri.type = "text"; ri.value = s.rev.join(", "); ri.dataset.hmtRev = ""; ri.inputMode = "numeric"; ri.placeholder = "3, 7, 21";
    ri.addEventListener("change", function () {
      var all = ri.value.split(/[^0-9]+/).filter(Boolean).map(Number), v = all.filter(function (x) { return x >= H.LIM.rev[0] && x <= H.LIM.rev[1]; });
      /* une saisie illisible ou hors bornes n’efface pas les révisions : message, rien d’enregistré (champ vide = pas de révision, c’est voulu) */
      if (/\S/.test(ri.value) && (!all.length || v.length !== all.length)) { rerr.textContent = "⚠️ Écrivez des nombres de jours entre " + H.LIM.rev[0] + " et " + H.LIM.rev[1] + ", séparés par des virgules (non enregistré)."; return; }
      rerr.textContent = "";
      if (commit(function (L) { L.rev = v; })) paint();
    });
    var rerr = el("small", "hmt-err"); rerr.setAttribute("role", "alert"); rerr.dataset.hmtRevErr = "";
    rl.append(el("span", "", "Révisions espacées (jours entre deux révisions)"), ri, rerr, el("small", "hmt-note muted", "3, 7 et 21 jours par défaut : 3 jours après la réussite, puis 7 jours après cette révision, puis 21 jours après la suivante. Laissez vide pour ne pas réviser. Une révision ratée remet la famille au travail."));
    card.append(rl);
    var cl = el("label", "hmt-check"), cb = el("input");
    cb.type = "checkbox"; cb.checked = s.reward; cb.dataset.hmtReward = "";
    cb.addEventListener("change", function () { if (!commit(function (L) { L.reward = cb.checked; })) cb.checked = !cb.checked; });
    cl.append(cb, el("span", "", "Récompenser chaque série réussie (2 pièces et un tour de roue)"));
    card.append(cl, el("p", "hmt-note muted", "Jamais pour un diagnostic ni une série ratée, et rien si les récompenses du Zoo sont coupées (Réglages généraux, mode Maison)."));
    return card;
  }

  /* ---------- Dessin ---------- */
  function refreshFams() { if (!T.wrap) return; var old = T.wrap.querySelector('[data-hmt-card="familles"]'); if (old) old.parentNode.replaceChild(famCard(S()), old); }
  function paint() {
    if (!T.wrap) return;
    if (!H.fam(T.fam)) T.fam = H.IDS[0];
    var s, keep = T.wrap.querySelector("[data-hmt-status]"), txt = keep ? keep.textContent : "", cls = keep ? keep.className : "hmt-status";
    T.wrap.textContent = "";
    T.wrap.append(scopeBar());
    s = S();
    var st = el("p", cls, txt); st.dataset.hmtStatus = ""; st.setAttribute("role", "status");
    T.wrap.append(st, famCard(s), contentCard(s), critCard(s));
  }
  function page(root, tools) {
    root.append(tools.crumbs("Catalogue › Index › Français › Orthographe"),
      tools.intro("ORTHOGRAPHE · DU CE1 AU CM2", H.TITLE, "Une seule activité, 19 familles indépendantes. L’élève complète des phrases à trou : une astuce, un entraînement, puis une série sans aide."));
    T.wrap = el("div", "hmt"); T.wrap.dataset.hmt = "";
    T.ask = "";
    root.append(T.wrap, tools.foot());
    paint();
  }
  function changed() { if (T.wrap && document.body.contains(T.wrap) && !T.wrap.contains(document.activeElement)) paint(); }

  /* ---------- Fiche élève : « Suivi des homophones » ---------- */
  var FILTERS = [["all", "Toutes"], ["todo", "À travailler"], ["ok", "Acquises"], ["due", "Révision due"], ["new", "Non testées"]];
  function concerned(r, P) {
    var sid = r.s.id, g = window.pedaSimple && window.pedaSimple.goals && window.pedaSimple.goals[sid], X = window.ZooExo, c = cfg();
    if (H.started(P)) return true;
    if (g && g.homophones) return true;
    if (c.students[sid]) return true;
    try { if (X && X.pathFor(window.pedaPaths, sid, r.s.class_id).indexOf("homo") >= 0) return true; } catch (e) {}
    var a = (window.pedaAssign || {})[sid];
    return (Array.isArray(a) ? a : a ? [a] : []).some(function (x) { return x && x.type === "homo"; });
  }
  function suivi(r, o) {
    var P = H.progressClean(r.p && r.p.homo), now = o.nowT || Date.now();
    if (!concerned(r, P)) return null;
    var s = H.scope(cfg(), r.s.class_id, r.s.id), rows = H.rows(P, s, now), sm = H.summary(P, s, now), key = "homo:" + r.s.id, F = o.folded || {}, f = F[key] || "all";
    var card = el("section", "pb-c1card hmt-suivi"), body = el("div", "pb-c1a"), h = el("h3", "pb-c1h", "📝 Suivi des homophones");
    card.dataset.hmtSuivi = r.s.id;
    h.append(el("small", null, " · Familles indépendantes")); body.append(h);
    var line = el("p", "pb-c1sel", H.started(P) ? sm.ok + (sm.ok > 1 ? " familles acquises" : " famille acquise") + " sur " + sm.total + " · " + sm.work + " fragile" + (sm.work > 1 ? "s" : "") + " · " + sm.tested + " testée" + (sm.tested > 1 ? "s" : "") + (sm.due ? " · " + sm.due + " révision" + (sm.due > 1 ? "s" : "") + " à faire" : "") : "Pas encore commencé : le Zoo proposera d’abord un court diagnostic (4 questions par famille, sans aide).");
    line.dataset.hmtSum = ""; body.append(line);
    var chips = el("div", "hmt-filters"); chips.setAttribute("role", "group"); chips.setAttribute("aria-label", "Filtrer les familles");
    function keep(x, k) { return k === "all" ? true : k === "ok" ? x.st === "ok" : k === "due" ? x.late : k === "new" ? x.st === "new" : (x.st === "work" || x.st === "consol" || x.st === "confirm"); }
    function keepRow(x) { return keep(x, f); }
    FILTERS.forEach(function (ff) {
      var n = rows.filter(function (x) { return keep(x, ff[0]); }).length;
      var b = btn(ff[1] + " (" + n + ")", "pb-chip" + (f === ff[0] ? " on" : ""), function () { F[key] = ff[0]; if (o.redraw) o.redraw(); });
      b.setAttribute("aria-pressed", String(f === ff[0])); b.dataset.hmtFilter = ff[0]; chips.append(b);
    });
    body.append(chips);
    var wrap = el("div", "hmt-tablewrap"), tb = el("table", "hmt-table"), hd = el("tr");
    ["Famille", "Diagnostic", "Séries réussies", "État", "Révision"].forEach(function (t) { var th = el("th", "", t); th.scope = "col"; hd.append(th); });
    tb.append(hd);
    var shown = rows.filter(keepRow);
    shown.forEach(function (x) {
      var tr = el("tr", x.off ? "off" : ""); tr.dataset.hmtRow = x.id; tr.dataset.hmtSt = x.st;
      var name = el("th", "", x.name); name.scope = "row"; if (x.off) name.append(el("small", "muted", " (désactivée)")); else if (x.dead) name.append(el("small", "muted", " (trop peu de phrases)"));
      var last = x.last ? " · dernière série : " + x.last.ok + " sur " + x.last.n : "";
      var badge = el("span", "hmt-badge st-" + x.st, x.label);
      var tdS = el("td", "", x.wins + " sur " + x.need); tdS.title = "Premières réponses" + last;
      var tdE = el("td"); tdE.append(badge); if (x.last) tdE.append(el("small", "muted", " " + x.last.ok + "/" + x.last.n));
      tr.append(name, el("td", "", x.d ? x.d.ok + " sur " + x.d.n : "non testé"), tdS, tdE, el("td", "", H.dueText(x, now) || "—"));
      tb.append(tr);
    });
    wrap.append(tb); body.append(wrap);
    if (!shown.length) body.append(el("p", "muted", "Aucune famille dans ce filtre."));
    body.append(el("p", "hmt-note muted", "Score = premières réponses. Le diagnostic ne compte jamais comme une série réussie : 4 sur 4 fait seulement passer l’astuce. « À confirmer » : il reste des séries sans aide à réussir. Aucune moyenne entre familles."));
    card.append(body);
    return card;
  }

  window.ZooHomoTeacher = { page: page, changed: changed, suivi: suivi, state: function () { return { kind: T.kind, id: T.id, fam: T.fam }; } };
})();
