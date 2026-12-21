/* Catalogue enseignant (A2, A3) : adaptateur.
   Il dessine le registre (catalogue-registre.js) dans #pedaCatalogue, à l’accueil de l’onglet Catalogue (data-tab="reglages").
   Il n’appelle ni RPC, ni réseau, ni stockage ; il ne change pas de matière (pas de setMode) et ne déplace aucun élève.
   A3 : « Essayer » ouvre l’aperçu existant (window.ZooExercisePreview, page ?apercu=1 sans compte élève) pour les seules activités
   de la matrice TRY ; le contenu de l’aperçu vient du pont window.ZooCatalogueCtx (enseignants.html). « Modifier » (matrice EDIT) ne touche qu’un
   réglage qui existe déjà, par la commande existante du pont, après « Confirmer ».
   Les accès historiques (contenu, progressions, critères, médailles, réglages d’un module) passent par les boutons qui existent déjà.
   Repli : si le registre manque ou si le dessin échoue, le conteneur reste caché et l’accueil existant (ZooModules + « Réglages actuels ») s’affiche seul. */
(function () {
  "use strict";
  var R = window.ZooCatalogueRegistre, host = null, home = null, observer = null, queued = false;
  var ICONS = { book: "◫", spark: "✧", pen: "✎", numbers: "#", plus: "+", minus: "−", target: "◎", times: "×", chess: "♞", divide: "÷", fraction: "½" };
  var STATUS = { future: "À venir", paused: "En veille" };
  var state = { page: "home", m: "", b: 0, s: 0 }, trail = [], search = "";
  /* modules de maths : leurs réglages ne sont proposés que si le Zoo de Calcul est chargé pour ce compte */
  var MATHS = { nombres: 1, addition: 1, soustraction: 1, faits: 1, division: 1, fractions: 1, problemes: 1, tables: 1, echecs: 1 };
  /* module du catalogue → tuiles de réglage qui existent déjà dans « Réglages actuels » (data-module de ZooModules) */
  var LEGACY = { lire: ["lire"], sons: ["lire"], comprendre: ["vocab", "infer"], ecrire: ["ductus"], encoder: ["lire"], nombres: ["nombres"], addition: ["addition"], soustraction: ["soustraction"], problemes: ["resous"], tables: ["mult"], echecs: ["echecs"] };
  var LEGACY_NAME = { lire: "Apprendre à lire", vocab: "Apprendre du vocabulaire", infer: "Apprendre à faire des inférences", ductus: "Apprendre à écrire les lettres", nombres: "Apprendre la numération", addition: "Apprendre à additionner", soustraction: "Apprendre à soustraire", resous: "Apprendre à résoudre des problèmes", mult: "Apprendre les tables de multiplication", echecs: "J’apprends les échecs" };

  function el(tag, cls, txt) { var n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; }
  /* Safari ancien : ne dépendre ni de replaceChildren ni de :scope pour l’accueil et son repli. */
  function showContent(parent, content) { parent.textContent = ""; if (content) parent.appendChild(content); }
  var OLD_DIALOG_NOTE = "Cette commande nécessite un navigateur plus récent. La consultation et les réglages habituels restent disponibles.";
  function hasModal() { return typeof document.createElement("dialog").showModal === "function"; }
  function btn(txt, cls, fn) { var n = el("button", cls, txt); n.type = "button"; if (fn) n.addEventListener("click", fn); return n; }
  function norm(s) { return String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, "").toLowerCase(); }
  function hasCalc() { return !!(window.CalcTeacher && window.CalcTeacher.modulesReady && window.CalcTeacher.modulesReady()); }
  function tag(st) { var t = el("span", "cat-tag" + (st === "paused" ? " paused" : ""), STATUS[st] || st); t.dataset.catStatus = st; return t; }
  function spacesOf(id) {
    var a = id && R.ACTIVITIES[id], out = [];
    if (a) Object.keys(R.SPACES).forEach(function (k) { if (a.refs[k] && a.refs[k].length) out.push(R.SPACES[k]); });
    return out;
  }

  /* ---------- A3 : matrice des commandes raccordées (rien d’autre n’est lançable depuis le Catalogue) ----------
     TRY : activité du registre → type d’aperçu de zoo-connecte.html (bootExercisePreview). Chaque entrée a été prouvée sans écriture
     ni micro par tools/test_catalogue_essayer.js. Pas de « Je lis » (micro, ZooReadingRun), pas de maths (autre moteur), pas d’échecs. */
  /* Matrice « Essayer » : seulement les activités dont l’aperçu existant (?apercu=1) est prouvé sans écriture ni micro par tools/test_catalogue_essayer.js.
     Pas ici : Je lis (micro, lecture chronométrée), Je comprends (contenu relu au serveur), maths, échecs, GS, J’infère, Je décompose… tant qu’aucune preuve. */
  var TRY = {
    "lec.listen": { type: "exoecoute", name: "J’écoute" },
    "lec.phono": { type: "phono", name: "J’entends" },
    "lec.write": { type: "dictee", name: "J’écris" }
  };
  function ctx() { try { return window.ZooCatalogueCtx ? window.ZooCatalogueCtx() : null; } catch (e) { return null; } }
  function canTry(a, status) { var c; return !!(a && a.id && TRY[a.id] && !status && typeof window.ZooExercisePreview === "function" && (c = ctx()) && c.sounds && c.sounds.length); }
  /* son de l’étape (« l », « voyelles », « au, eau »…) retrouvé dans la progression de l’enseignant ; sinon le premier son */
  function soundOf(step, list) {
    if (step && step.cpSound) return list.some(function (x) { return x.id === step.cpSound; }) ? step.cpSound : null;
    var n = norm(step && step.name || "").replace(/[^a-z0-9]/g, ""), hit = null;
    list.forEach(function (x) { if (!hit && norm(x.label).replace(/[^a-z0-9]/g, "") === n) hit = x.id; });
    return hit;
  }
  var dialogBusy = false;
  function modal(titleTxt, build) {
    if (dialogBusy || !hasModal()) return null;
    dialogBusy = true;
    var d = el("dialog", "cat-dialog"), trigger = document.activeElement, h = el("h3", "", titleTxt);
    d.setAttribute("aria-label", titleTxt); d.append(h);
    function close() { if (!d.isConnected) return; if (d.__stop) d.__stop(); dialogBusy = false; d.remove(); if (trigger && trigger.focus && trigger.isConnected) trigger.focus(); }
    d.addEventListener("cancel", function (e) { e.preventDefault(); if (!d.dataset.locked) close(); });
    build(d, close);
    document.body.append(d);
    d.showModal();
    return d;
  }
  var READ_CONTENT = { "lec.read": "exo", "lec.listen": "exoecoute", "lec.write": "dictee", "lec.decomp": "decomp" };
  function readingContent(m, branch, s, a, status) {
    var bySound = m.id === "lire" && branch.level === "cp";
    var browseSounds = m.id === "encoder" && (a.id === "lec.write" || a.id === "lec.decomp");
    var focus = !status && (bySound || browseSounds) && READ_CONTENT[a.id];
    var c = focus && ctx(), sounds = c && c.sounds;
    var sound = bySound && sounds && soundOf(s, sounds);
    if ((!sound && !(browseSounds && sounds && sounds.length)) || !c.ready ||
        (c.role !== "teacher" && c.role !== "admin") || typeof c.mountReading !== "function" || !hasModal()) return null;

    var b = btn("Modifier le contenu", "cat-chip cat-cmd", function () {
      modal(a.title + " · " + (sound ? s.name : "Contenu par son"), function (d, close) {
        d.classList.add("cat-reading-dialog");
        var target = el("div", "cat-reading-body"), restore = null;
        target.dataset.readingFocus = focus;
        var back = btn("Retour à l’étape", "cat-chip", close); back.autofocus = true;
        var foot = el("div", "cat-dactions"); foot.append(back);

        function mount(id) {
          if (restore) restore();
          restore = null;
          showContent(target);
          if (!id) return;
          restore = c.mountReading(id, focus, target);
          if (!restore) target.append(el("p", "cat-msg err", "Ce contenu n’a pas pu être ouvert. Aucun réglage n’a été modifié."));
        }
        d.__stop = function () { if (restore) restore(); };
        if (sound) {
          d.append(el("p", "cat-note", "Son « " + s.name + " ». Les modifications s’enregistrent comme dans l’éditeur habituel."));
        } else {
          var lab = el("label", "cat-field"), pick = el("select");
          lab.append(el("span", "", "Pour quel son ?"), pick);
          var placeholder = el("option", "", "Choisir un son"); placeholder.value = ""; pick.append(placeholder);
          sounds.forEach(function (item) { var op = el("option", "", item.label); op.value = item.id; pick.append(op); });
          pick.setAttribute("aria-label", "Pour quel son ?");
          pick.addEventListener("change", function () { mount(pick.value); });
          d.append(lab, el("p", "cat-note", "Les modifications s’enregistrent pour le son choisi."));
        }
        d.append(target, foot);
        if (sound) mount(sound);
      });
    });
    b.dataset.catReadingEdit = a.id;
    return b;
  }

  /* EDIT : activité du registre → UN réglage qui existe déjà (même champ, mêmes bornes, même enregistrement que « Critères de réussite »).
     Rôles : ceux qui ont déjà ce champ dans l’écran existant (enseignant, admin). Rien n’est écrit sans « Confirmer ». */
  var EDIT = { "lec.listen": { roles: ["teacher", "admin"], name: "J’écoute", what: "Séries à réussir pour valider un son" } };
  function editState(a, status) {
    var e = a && a.id && EDIT[a.id], c = e && !status && ctx();
    if (!e || status || !c || typeof c.setListenPasses !== "function") return null;
    if (e.roles.indexOf(c.role) < 0) return { off: "Ce réglage n’est pas proposé pour ce compte." };
    if (!hasModal()) return { off: OLD_DIALOG_NOTE };
    if (!c.ready) return { off: "Vos réglages ne sont pas chargés : rechargez la page avant de modifier." };
    return { ok: true };
  }
  function editDialog(a) {
    var e = EDIT[a.id], c = ctx(); if (!e || !c) return;
    var cur = c.listenPasses(), prev = cur.value;
    modal("Modifier « " + e.name + " » · " + e.what, function (d, close) {
      var inp = el("input"), minus = btn("−", "", null), plus = btn("+", "", null), msg = el("p", "cat-msg"), busy = false, poll = null;
      inp.type = "number"; inp.min = String(cur.min); inp.max = String(cur.max); inp.step = "1"; inp.value = String(prev); inp.inputMode = "numeric";
      inp.setAttribute("aria-label", e.what); inp.dataset.catEditValue = "";
      msg.setAttribute("role", "status"); msg.dataset.catEditMsg = "";
      function val() { var n = Math.round(Number(inp.value)); return isFinite(n) ? Math.min(cur.max, Math.max(cur.min, n)) : prev; }
      function sync() { var v = val(); minus.disabled = busy || v <= cur.min; plus.disabled = busy || v >= cur.max; okB.disabled = busy || v === prev; inp.disabled = busy; }
      minus.setAttribute("aria-label", "Une série de moins"); plus.setAttribute("aria-label", "Une série de plus");
      minus.addEventListener("click", function () { inp.value = String(Math.max(cur.min, val() - 1)); sync(); });
      plus.addEventListener("click", function () { inp.value = String(Math.min(cur.max, val() + 1)); sync(); });
      inp.addEventListener("input", sync);
      inp.addEventListener("change", function () { inp.value = String(val()); sync(); });
      var stepper = el("div", "cat-stepper"); stepper.append(minus, inp, plus);
      var lab = el("label", "cat-field"); lab.append(el("span", "", e.what + " (de " + cur.min + " à " + cur.max + ", " + cur.def + " par défaut)"), stepper);
      var cancel = btn("Annuler", "cat-chip", function () { if (!busy) { stop(); close(); } }); cancel.dataset.catEditCancel = "";
      var okB = btn("Confirmer", "cat-primary", function () { if (okB.disabled || busy) return; save(val(), "set"); }); okB.dataset.catEditOk = "";
      var row = el("div", "cat-dactions"); row.append(cancel, okB);
      function stop() { if (poll) { clearInterval(poll); poll = null; } }
      d.__stop = stop;
      function done(text, err) { msg.textContent = text; msg.className = "cat-msg" + (err ? " err" : ""); }
      function after(target, res) {
        busy = false; delete d.dataset.locked;
        var undoTo = prev;
        showContent(row);
        if (res.ok) {
          done("✓ Enregistré : " + target + " série" + (target > 1 ? "s" : "") + " à réussir. Les acquis des élèves sont gardés.");
          if (target !== undoTo) { var u = btn("↩ Revenir à " + undoTo, "cat-chip", function () { if (busy) return; prev = target; save(undoTo, "undo"); }); u.dataset.catEditUndo = String(undoTo); row.append(u); }
        } else {
          done("⚠️ Non enregistré : " + (res.msg || "vérifiez la connexion") + ". Un nouvel essai automatique est en cours.", true);
          var back = btn("Annuler la modification", "cat-chip", function () { if (busy) return; prev = target; save(undoTo, "undo"); }); back.dataset.catEditRevert = String(undoTo); row.append(back);
          stop(); poll = setInterval(function () { var s = c.listenPasses(); if (!s.pending) { stop(); done("✓ Enregistré au nouvel essai : " + s.value + " série" + (s.value > 1 ? "s" : "") + " à réussir."); } }, 1000);
        }
        var fin = btn("Fermer", "cat-primary", function () { stop(); close(); }); fin.dataset.catEditClose = ""; row.append(fin);
        /* double clic sur « Confirmer » : le second clic ne doit pas tomber sur le bouton qui vient d’apparaître à la même place */
        Array.prototype.forEach.call(row.querySelectorAll("button"), function (x) { x.disabled = true; setTimeout(function () { x.disabled = false; }, 500); });
        cur = c.listenPasses(); prev = cur.value; inp.value = String(prev); sync(); inp.disabled = true; minus.disabled = plus.disabled = true;
      }
      function save(target, kind) {
        busy = true; d.dataset.locked = "1"; stop(); sync(); okB.disabled = true;
        done(kind === "undo" ? "Retour à " + target + "…" : "Enregistrement…");
        var p; try { p = c.setListenPasses(target); } catch (x) { p = Promise.resolve({ ok: false, msg: "Erreur" }); }
        Promise.resolve(p).then(function (r) { after(target, r || { ok: false }); }, function () { after(target, { ok: false }); });
      }
      d.append(
        el("p", "cat-note", "Portée : vos classes qui suivent vos réglages de lecture (élèves de CP, et de GS quand « J’écoute » est dans leur parcours). Une classe à laquelle l’administration a appliqué une copie de réglages garde la sienne. Aucun élève n’est déplacé."),
        el("p", "cat-note", "À partir du son « r », une série de plus est demandée, en mots. Acquis gardés : un son déjà validé reste validé, les séries déjà réussies restent comptées ; si vous baissez le nombre, un son commencé peut être validé tout de suite."),
        lab, row, msg);
      sync();
    });
  }
  function tryDialog(a, step) {
    var t = TRY[a.id], c = ctx(); if (!t || !c) return;
    modal("Essayer « " + t.name + " » comme un élève", function (d, close) {
      var sel = el("select"), pre = soundOf(step, c.sounds);
      sel.setAttribute("aria-label", "Son à essayer"); sel.dataset.catTrySound = "";
      c.sounds.forEach(function (x) { var o = el("option", "", x.label); o.value = x.id; sel.append(o); });
      if (pre) sel.value = pre;
      var lab = el("label", "cat-field"); lab.append(el("span", "", "Son"), sel);
      var go = btn("▶ Ouvrir l’aperçu", "cat-primary", function () {
        if (go.disabled) return; go.disabled = true;
        var payload = c.preview(t.type, sel.value);
        close();
        window.ZooExercisePreview("zoo-connecte.html", payload);
      });
      go.dataset.catTryGo = t.type;
      var row = el("div", "cat-dactions"); row.append(btn("Annuler", "cat-chip", close), go);
      d.append(el("p", "cat-note", "Aperçu sur cet ordinateur, avec vos réglages actuels. Aucun résultat n’est enregistré, aucun élève n’est concerné, le micro n’est pas utilisé."), lab, row);
    });
  }

  /* ---------- navigation interne (aucune écriture : rien n’est gardé, ni local ni serveur) ---------- */
  function go(next, save) {
    if (save !== false) trail.push({ page: state.page, m: state.m, b: state.b, s: state.s });
    state = next; draw(true);
  }
  function back() { var p = trail.pop() || { page: "home", m: "", b: 0, s: 0 }; state = p; draw(true); }
  function reset() { state = { page: "home", m: "", b: 0, s: 0 }; trail = []; search = ""; }
  function open(m, b, s) {
    var mod = R.module(m), raw = mod && mod.branches[b || 0], n = s || 0;
    var pdata = raw && cpData(mod, raw), wanted = raw && raw.steps[n];
    if (pdata && wanted) n = Math.max(0, cpBranch(raw, pdata).steps.findIndex(function (step) { return step.id === wanted.id; }));
    cpNotice = ""; go({ page: "module", m: m, b: b || 0, s: n });
  }

  function intro(kicker, title, sub, extra) {
    var w = el("div", "cat-intro"), l = el("div"), h = el("h2", "cat-title", title);
    h.tabIndex = -1; l.append(el("div", "cat-kicker", kicker), h, el("p", "cat-sub", sub)); w.append(l);
    if (extra) w.append(extra);
    return w;
  }
  function crumbs(text) { var n = el("div", "cat-crumbs"); n.append(btn("← Retour", "cat-back", back), el("span", "", text)); return n; }
  function foot() {
    var n = el("footer", "cat-foot");
    n.append(el("span", "", "Les raccourcis de réglage ouvrent les éditeurs existants. La consultation du Catalogue et les essais n’enregistrent aucun résultat."));
    return n;
  }

  /* ---------- accueil ---------- */
  function tile(m) {
    var b = btn("", "cat-tile", function () { open(m.id, 0, 0); }), badge = el("span", "cat-badge", ICONS[m.icon] || "•"), label = el("span");
    badge.setAttribute("aria-hidden", "true");
    b.dataset.catModule = m.id; b.dataset.catGroup = m.group;
    label.append(el("strong", "", m.title), el("small", "", m.desc));
    var arrow = el("span", "cat-arrow", "›"); arrow.setAttribute("aria-hidden", "true");
    if (m.status) { b.dataset.status = m.status; var p = tag(m.status); p.classList.add("inline"); label.append(p); }
    b.append(badge, label, arrow);
    return b;
  }
  function drawHome(root) {
    root.append(intro("CATALOGUE DU ZOO", "Les modules d’apprentissage", "Explorez les progressions, les banques et les activités du Zoo.", btn("Index des activités", "cat-chip", function () { go({ page: "index", m: "", b: 0, s: 0 }); })));
    R.GROUPS.forEach(function (g) {
      var mods = R.MODULES.filter(function (m) { return m.group === g; });
      if (!mods.length) return;
      root.append(el("h3", "cat-group", g));
      var grid = el("div", "cat-grid" + (g === "Mathématiques" ? " math" : g === "Échecs" ? " chess" : ""));
      mods.forEach(function (m) { grid.append(tile(m)); });
      root.append(grid);
    });
    var d = el("details", "cat-outside");
    d.append(el("summary", "", "Où retrouver les évaluations, les réglages et les jeux ?"));
    R.OUTSIDE.forEach(function (o) { var u = el("ul"); o.list.forEach(function (v) { u.append(el("li", "", v)); }); d.append(el("b", "", o.name), u); });
    root.append(d, foot());
  }

  /* ---------- index ---------- */
  function drawIndex(root) {
    root.append(crumbs("Catalogue › Index"), intro("REPÈRE TRANSVERSAL", "Index des activités", "Les mêmes activités peuvent être accessibles par plusieurs modules."));
    var p = el("input", "cat-search"), list = el("div", "cat-all"), entries = R.index();
    p.type = "search"; p.placeholder = "Rechercher une activité…"; p.setAttribute("aria-label", "Rechercher une activité"); p.value = search;
    function fill() {
      showContent(list);
      var shown = entries.filter(function (e) { return norm(e.title).indexOf(norm(p.value)) >= 0; }).sort(function (a, b) { return a.title.localeCompare(b.title, "fr"); });
      shown.forEach(function (e) {
        var row = el("div", "cat-row"), where = el("div", "cat-locations");
        row.dataset.catAct = e.id || ""; row.append(el("strong", "", e.title));
        where.append(el("span", "cat-note muted", "Dans"));
        e.places.forEach(function (pl) { var c = btn(pl.moduleTitle, "cat-chip", function () { open(pl.module, pl.b, pl.s); }); c.dataset.catGo = pl.module; where.append(c); });
        row.append(where); list.append(row);
      });
      if (!shown.length) list.append(el("p", "", "Aucune activité trouvée."));
    }
    p.addEventListener("input", function () { search = p.value; fill(); });
    fill(); root.append(p, list, foot());
  }

  function settingsBox(title) {
    var box = el("section", "cat-legacy"), row = el("div", "cat-toolbar");
    box.append(el("h4", "", title));
    function shortcut(label, action, key) {
      var b = btn(label, "cat-chip", function () { reset(); draw(); action(); });
      b.dataset.catLegacy = key || label; row.append(b);
    }
    function proxy(label, getter) {
      shortcut(label, function () { var target = getter(); if (target) target.click(); });
    }
    return {box: box, row: row, shortcut: shortcut, proxy: proxy};
  }
  /* Ne présélectionner que des entrées reconnues par l’éditeur existant. */
  function calcContent(m, step) {
    var E = window.CalcEngine;
    if (!E || !hasCalc() || m.status || step.status) return null;
    if (m.id === "echecs") {
      var id;
      step.acts.some(function (a) {
        var def = R.ACTIVITIES[a.id], ref = def && def.refs.calcul && def.refs.calcul[0];
        if (!a.status && ref && ref.indexOf("echecs:") === 0) id = ref.slice(7);
        return !!id;
      });
      return id && E.XLEVELS.echecs.some(function (x) { return x.id === id; }) ? { act: "echecs", id: id } : null;
    }
    if (m.id === "tables") {
      var match = step.name.match(/^Table de (\d+)$/), n = match && Number(match[1]);
      return n && E.MULT.order.indexOf(n) !== -1 ? { act: E.MULT.act, id: E.multStepsOf(n)[0] } : null;
    }
    return null;
  }

  function calcModuleSettings(m, branch, x) {
    var E = window.CalcEngine, act = m.id;
    if (!E || !hasCalc()) return;
    if (act === "nombres") {
      x.shortcut("Progressions GS, CP et CE1", function () { window.CalcTeacher.moduleOpen("prog-" + (branch.level === "gs" || branch.level === "ce1" ? branch.level : "etapes")); }, "math-prog");
    }
    /* Les trois activités historiques partagent les mêmes critères. Les échecs et les tables ont leurs propres règles. */
    if (act !== "nombres" && act !== "addition" && act !== "soustraction") return;
    var steps = [];
    E.paliers().forEach(function (p) {
      p.steps.forEach(function (st) { if (st.act === act) steps.push(st); });
    });
    if (!steps.length) return;
    x.shortcut("Contenu des exercices", function () { window.CalcTeacher.moduleOpen("contenu", act, steps[0].id); }, "math-contenu");
    x.shortcut("Critères de réussite communs", function () { window.CalcTeacher.moduleOpen("crit", act, steps[0].id); }, "math-crit");
  }

  /* ---------- fiche d’un module ---------- */
  function legacyBlock(m, branch) {
    var calc = hasCalc(), maths = !!MATHS[m.id], x = settingsBox("Réglages du module");
    var box = x.box, row = x.row, proxy = x.proxy;
    if (!maths) {
      proxy("📚 Contenu des exercices", function () { return document.getElementById("doorContenu"); });
      proxy("🔤 Progressions", function () { return document.querySelector('#pedaLegacy [data-sub-btn="sons"]'); });
      proxy("🎯 Critères de réussite", function () { return document.getElementById("doorCrit"); });
      proxy("🏅 Médailles", function () { return document.querySelector('#pedaLegacy [data-sub-btn="eval"]'); });
    }
    (LEGACY[m.id] || []).forEach(function (k) {
      if (MATHS[m.id] && !calc) return;
      proxy("Régler « " + LEGACY_NAME[k] + " »", function () { return document.querySelector('#pedaModules [data-module="' + k + '"]'); });
    });
    if (maths && calc) calcModuleSettings(m, branch, x);
    if (maths && !calc) box.append(el("p", "cat-note muted", "Les réglages de maths s’affichent pour les comptes qui ont le Zoo de Calcul. Cette fiche les décrit seulement."));
    else if (!row.children.length) return null;
    else box.append(row);
    return box;
  }
  function imagiers() {
    var cat = window.ZooVocabulary && window.ZooVocabulary.catalog, box = el("div", "cat-imagiers");
    box.dataset.catImagiers = cat ? String(cat.length) : "0";
    if (!cat || !cat.length) return null;
    box.append(el("h4", "", "Imagiers du Zoo (" + cat.length + ")"));
    var ol = el("ol", "cat-imagier-list");
    cat.forEach(function (b) { ol.append(el("li", "", b.title + " · " + (b.words ? b.words.length : 0) + " mots")); });
    box.append(ol);
    return box;
  }
  function future(some) {
    var f = el("div", "cat-future"), why = el("p", "cat-note", some ? "Pour les autres activités de cette fiche, prévu dans une prochaine version :" : "Prévu dans une prochaine version, pas disponible ici :");
    f.append(why);
    ["Essayer", "Attribuer", "Modifier"].forEach(function (t) { var b = btn(t, "cat-chip", null); b.disabled = true; b.setAttribute("aria-disabled", "true"); b.title = "Bientôt"; b.dataset.catFuture = t; f.append(b); });
    return f;
  }
  var cpNotice = "", cpMoving = false;
  function cpData(m, b) {
    var c = m.id === "lire" && b.level === "cp" && ctx();
    return c && typeof c.soundOrder === "function" ? c.soundOrder() : null;
  }
  function cpBranch(b, data) {
    if (!data) return b;
    function key(v) { return norm(v).replace(/[^a-z0-9]/g, ""); }
    var steps = data.list.filter(function (x) { return !x.retired; }).map(function (x) {
      var known = b.steps.filter(function (s) { return key(s.name) === key(x.label); })[0];
      if (known) return Object.assign({}, known, { cpSound: x.id, name: x.label });
      var id = "cp-personnalise-" + x.id;
      return {id:id,cpSound:x.id,name:x.label,note:"Son de votre progression. Le contenu peut être personnalisé.",acts:["lec.listen","lec.write","lec.read"].map(function (k) {
        return {id:k,key:id+"#"+k,title:R.ACTIVITIES[k].title};
      })};
    });
    return Object.assign({}, b, {steps:steps});
  }
  function cpRedraw(result, m, raw, selected, focus) {
    cpNotice = result.msg || "";
    if (state.page !== "module" || state.m !== m.id || m.branches[state.b] !== raw) return;
    var steps = cpBranch(raw, cpData(m, raw)).steps;
    var i = steps.findIndex(function (s) { return s.cpSound === (result.id || selected); });
    state.s = i >= 0 ? i : Math.min(state.s, Math.max(0, steps.length - 1));
    draw();
    var node = focus && host.querySelector(focus);
    if (!node || node.disabled) node = host.querySelector('.cat-step[aria-current="true"]');
    if (node) node.focus({preventScroll:true});
  }
  function cpControls(left, m, raw, branch, s, data) {
    var bar = el("div", "cat-toolbar cat-cp-order"), picked = s.cpSound;
    function shift(delta, selector) {
      var at = branch.steps.findIndex(function (step) { return step.cpSound === picked; }), to = branch.steps[at + delta];
      if (!to || at < 0 || cpMoving) return;
      cpMoving = true; bar.setAttribute("aria-busy","true");
      var buttons = bar.querySelectorAll("button"); Array.prototype.forEach.call(buttons,function(b){b.disabled=true;});
      data.move(picked,to.cpSound).then(function (r) {
        cpMoving = false; cpRedraw(r,m,raw,picked,selector);
      }).catch(function () {
        cpMoving = false; cpRedraw({msg:"Impossible de vérifier l’ordre. Aucun déplacement confirmé."},m,raw,picked,selector);
      });
    }
    var up = btn("↑ Monter", "cat-chip", function () { shift(-1,"[data-cat-cp-up]"); }),
        down = btn("↓ Descendre", "cat-chip", function () { shift(1,"[data-cat-cp-down]"); });
    up.dataset.catCpUp=""; down.dataset.catCpDown="";
    up.disabled=cpMoving||!picked||state.s<=0; down.disabled=cpMoving||!picked||state.s>=branch.steps.length-1;
    bar.append(up,down);
    if (picked && hasModal()) {
      var remove = btn("Retirer « " + s.name + " »", "cat-chip", function () {
        modal("Retirer « " + s.name + " » du parcours ?", function (d, close) {
          var yes = btn("Retirer", "cat-primary", function () {
            var r=data.retire(picked,true);close();cpRedraw(r,m,raw,null,null);
          });
          d.append(el("p","cat-note","Le contenu et les acquis sont conservés. Tu pourras réactiver ce son à sa place."),
            btn("Annuler","cat-chip",close),yes);
        });
      });
      remove.dataset.catCpRemove=""; remove.disabled=cpMoving; bar.append(remove);
    }
    left.append(bar);
    var message=el("p","cat-note",cpNotice||"Les sons déjà commencés gardent leur place.");message.setAttribute("role","status");left.append(message);
    var form=el("form","cat-toolbar cat-cp-add"), input=el("input"), add=btn("Ajouter un son","cat-chip",null);
    input.maxLength=24;input.required=true;input.placeholder="Nom du son";input.setAttribute("aria-label","Nom du nouveau son");input.dataset.catCpNew="";
    add.type="submit";add.disabled=cpMoving;form.append(input,add);
    form.addEventListener("submit",function(e){e.preventDefault();if(!cpMoving){var r=data.add(input.value);if(r.ok)cpRedraw(r,m,raw,r.id,null);else {message.textContent=r.msg;input.focus();}}});
    left.append(form);
    var withdrawn=data.list.filter(function(x){return x.retired;});
    if(withdrawn.length){
      var details=el("details","cat-cp-withdrawn");details.append(el("summary","","Sons retirés ("+withdrawn.length+")"));
      withdrawn.forEach(function (x) { var re=btn("Réactiver « "+x.label+" »","cat-chip",function(){if(!cpMoving){var r=data.retire(x.id,false);cpRedraw(r,m,raw,r.id,null);}});re.disabled=cpMoving;details.append(re); });
      left.append(details);
    }
  }

  function drawModule(root) {
    var m = R.module(state.m);
    if (!m) { reset(); drawHome(root); return; }
    var raw = m.branches[Math.min(state.b, m.branches.length - 1)], pdata = cpData(m, raw), b = cpBranch(raw, pdata);
    state.s = Math.max(0, Math.min(state.s, b.steps.length - 1));
    var s = b.steps[state.s] || {name:"Aucun son actif",acts:[]};
    root.append(crumbs("Catalogue › " + m.title));
    var h = el("div", "cat-dhead"), title = el("h2", "cat-title", m.title);
    title.tabIndex = -1; h.append(title, el("p", "cat-sub", m.desc)); if (m.status) h.append(tag(m.status));
    root.append(h);
    if (m.branches.length > 1) {
      var tabs = el("div", "cat-tabs"); tabs.setAttribute("role", "group"); tabs.setAttribute("aria-label", "Choisir une rubrique");
      m.branches.forEach(function (br, j) {
        var c = btn(br.name, "cat-chip", function () { state.b = j; state.s = 0; cpNotice = ""; draw(); var t = host.querySelectorAll(".cat-tabs button")[j]; if (t) t.focus(); });
        c.setAttribute("aria-pressed", String(j === state.b)); c.dataset.catBranch = br.id; tabs.append(c);
      });
      root.append(tabs);
    }
    var work = el("div", "cat-work"), left = el("section", "cat-pane"), right = el("section", "cat-pane"), scroll = el("div", "cat-scroller");
    left.append(el("h3", "", b.kind || b.name));
    if (b.note) left.append(el("p", "cat-note cat-notebox", b.note));
    if (!pdata && b.steps.length > 1 && !m.status && ["En veille", "À venir", "Liaisons à développer"].indexOf(b.kind) < 0) {
      var o = btn("Modifier l’ordre · bientôt", "cat-chip", null); o.disabled = true; o.setAttribute("aria-disabled", "true"); o.dataset.catFuture = "ordre"; left.append(o);
    }
    left.append(el("p", "cat-note", b.steps.length + " " + (b.steps.length === 1 ? "entrée" : "entrées")), scroll);
    var active = null;
    b.steps.forEach(function (v, pos) {
      var it = btn("", "cat-step", function () { state.s = pos; draw(); var n = host.querySelectorAll(".cat-step")[pos]; if (n) n.focus({ preventScroll: true }); });
      it.dataset.catStep = v.id;
      it.append(el("span", "cat-no", String(pos + 1).padStart(2, "0")), el("span", "", v.name));
      var st = v.status || m.status; if (st) { it.dataset.status = st; it.append(tag(st)); }
      if (pos === state.s) { it.setAttribute("aria-current", "true"); active = it; }
      scroll.append(it);
    });
    /* fiche de l’étape */
    if (pdata) cpControls(left, m, raw, b, s, pdata);
    var st0 = s.status || m.status;
    right.append(el("div", "cat-kicker", "FICHE DU CATALOGUE"), el("h3", "", s.name)); if (st0) right.append(tag(st0));
    if (s.note) right.append(el("p", "cat-note cat-notebox", s.note));
    var progCtx = ctx(), wm = window.ZooModules;
    var progressionSound = m.id === "lire" && b.level === "cp" && !st0 && progCtx && progCtx.ready &&
      (progCtx.role === "teacher" || progCtx.role === "admin") && progCtx.sounds && soundOf(s, progCtx.sounds);
    if (progressionSound && hasModal() && wm && typeof wm.mountCpProgression === "function") {
      var progButton = btn("Régler les activités de cette étape", "cat-chip", function () {
        modal("Progression · " + s.name, function (d, close) {
          d.classList.add("cat-reading-dialog", "cat-progression-dialog");
          var panel = el("div", "cat-cp-progression"), foot = el("div", "cat-dactions");
          var back = btn("Retour à l’étape", "cat-chip", close); back.autofocus = true; foot.append(back);
          d.append(panel, foot); d.__stop = wm.mountCpProgression(progressionSound, panel);
        });
      });
      progButton.dataset.catCpProgression = progressionSound; right.append(progButton);
    }
    var anyCmd = false;
    s.acts.forEach(function (a, j) {
      var status = a.status || st0, row = el("div", "cat-act"), sp = spacesOf(a.id);
      row.dataset.catAct = a.id || ""; row.dataset.catKey = a.key; if (a.variant) row.dataset.catVariant = a.variant; if (status) row.dataset.status = status;
      row.append(el("span", "cat-no", String(j + 1).padStart(2, "0")), el("b", "", a.title));
      if (status) row.append(tag(status));
      if (a.note) row.append(el("p", "cat-note cat-actnote", a.note));
      if (sp.length && !status) { var ps = el("small", "cat-spaces", "Dans le Zoo : " + sp.join(" · ")); row.append(ps); }
      if (canTry(a, status) && soundOf(s, ctx().sounds)) {   /* seulement une étape dont le son est dans la progression (pas une étape GS) */
        var supported = hasModal(), tb = btn("▶ Essayer", "cat-chip cat-cmd", supported ? function () { tryDialog(a, s); } : null);
        tb.dataset.catTry = a.id; row.append(tb);
        if (supported) anyCmd = true;
        else { tb.disabled = true; tb.setAttribute("aria-disabled", "true"); tb.title = OLD_DIALOG_NOTE; row.append(el("small", "cat-note cat-off", OLD_DIALOG_NOTE)); }
      }
      var rc = readingContent(m, b, s, a, status);
      if (rc) { row.append(rc); anyCmd = true; }
      var es = editState(a, status);
      if (es) {
        var eb = btn("✏️ Modifier", "cat-chip cat-cmd", es.ok ? function () { editDialog(a); } : null); eb.dataset.catEdit = a.id;
        if (!es.ok) { eb.disabled = true; eb.setAttribute("aria-disabled", "true"); eb.title = es.off; row.append(eb, el("small", "cat-note cat-off", es.off)); }
        else { row.append(eb); anyCmd = true; }
      }
      var def = a.id && R.ACTIVITIES[a.id];
      if (def && def.via) {   /* indices grammaticaux : pas de moteur dédié, un lien nommé et c’est tout */
        var v = btn("Voir " + def.via.label, "cat-chip cat-via", function () {
          var mm = R.module("comprendre"), bi = 0, si = 0;
          mm.branches.forEach(function (br, i) { if (br.name === "Apprendre à inférer") bi = i; });
          open("comprendre", bi, si);
        });
        v.dataset.catVia = def.via.id; row.append(v);
      }
      right.append(row);
    });
    if (s.id === "comprendre.apprendre-des-mots.corpus-de-mots-images") { var im = imagiers(); if (im) right.append(im); }
    if (st0 || s.acts.some(function (x) { return x.status; })) right.append(el("p", "cat-note", "Les activités « À venir » ou « En veille » sont consultables, mais non lançables et non attribuables."));
    if (!s.acts.length) right.append(el("p", "cat-note", "Aucune activité n’est encore définie pour cette entrée."));
    var target = calcContent(m, s);
    if (target) {
      var contentLink = btn("Modifier le contenu de cette étape", "cat-chip cat-cmd", function () {
        if (target.act === "echecs" && typeof window.CalcTeacher.mountCatalogueChess === "function" && hasModal()) {
          modal(s.name + " · Contenu de l’étape", function (d, close) {
            d.classList.add("cat-reading-dialog", "cat-chess-dialog");
            var targetHost = el("div", "cat-reading-body");
            var backButton = btn("Retour à l’étape", "cat-chip", close); backButton.autofocus = true;
            var footer = el("div", "cat-dactions"); footer.append(backButton);
            d.append(targetHost, footer);
            if (!window.CalcTeacher.mountCatalogueChess(targetHost, target.id)) {
              targetHost.append(el("p", "cat-msg err", "Les réglages ne sont pas disponibles. Actualisez la page puis réessayez."));
            }
          });
          return;
        }
        window.CalcTeacher.moduleOpen("contenu", target.act, target.id);
      });
      contentLink.dataset.catMathStep = target.act + ":" + target.id;
      right.append(contentLink);
    }
    right.append(future(anyCmd));
    work.append(left, right);
    root.append(work); var settings = legacyBlock(m, b); if (settings) root.append(settings); root.append(foot());
    if (active && state.s > 4) scroll.scrollTop = active.offsetTop - scroll.offsetTop;
  }

  /* ---------- dessin ---------- */
  function draw(moved) {
    host = document.getElementById("pedaCatalogue"); home = document.getElementById("pedaHome");
    if (!host || !home) return;
    if (!R || !R.MODULES) { host.hidden = true; showContent(host); home.classList.remove("cat-on", "cat-detail"); return; }
    try {
      var root = document.createDocumentFragment();
      if (state.page === "index") drawIndex(root); else if (state.page === "module") drawModule(root); else drawHome(root);
      showContent(host, root);
      host.hidden = false; home.classList.add("cat-on"); home.classList.toggle("cat-detail", state.page !== "home");
      host.dataset.catPage = state.page;
      if (moved) { host.scrollIntoView({ block: "start" }); var h = host.querySelector("h2"); if (h) h.focus({ preventScroll: true }); }
    } catch (e) {
      /* repli : l’accueil existant reste affiché */
      host.hidden = true; showContent(host); home.classList.remove("cat-on", "cat-detail");
      if (window.console) console.warn("Catalogue : repli sur l’accueil existant", e);
    }
  }

  /* Les droits du Zoo de Calcul arrivent après le chargement : on redessine quand le bloc « Maths » existant change (observation seule). */
  function watch() {
    var pm = document.getElementById("pedaMath");
    if (!pm || observer || !window.MutationObserver) return;
    observer = new MutationObserver(function () {
      if (queued) return; queued = true;
      (window.requestAnimationFrame || setTimeout)(function () { queued = false; if (host && !host.hidden && !document.getElementById("pedaHome").classList.contains("hidden")) draw(); });
    });
    observer.observe(pm, { attributes: true, attributeFilter: ["hidden", "class"], childList: true });
  }
  /* Un clic sur « Catalogue » (menu) ramène à l’accueil du Catalogue ; l’ouverture elle-même reste celle de showTab. */
  document.addEventListener("click", function (e) {
    var t = e.target && e.target.closest ? e.target.closest('.teacher-nav [data-tab="reglages"], .teacher-nav [data-tab="calc-reglages"]') : null;
    if (t) { reset(); if (t.dataset.tab === "reglages" && window.ZooModules && window.ZooModules.home) window.ZooModules.home(); }
  }, true);

  window.ZooCatalogue = {
    draw: function () { watch(); draw(false); },
    open: open, reset: reset,
    state: function () { return { page: state.page, m: state.m, b: state.b, s: state.s }; }
  };
})();
