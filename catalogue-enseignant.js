/* Catalogue enseignant (A2) : adaptateur en LECTURE SEULE.
   Il dessine le registre (catalogue-registre.js) dans #pedaCatalogue, à l’accueil de l’onglet Catalogue (data-tab="reglages").
   Il n’appelle ni RPC, ni réseau, ni stockage ; il n’écrit rien, ne change pas de matière (pas de setMode) et ne déplace aucun élève.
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
  function btn(txt, cls, fn) { var n = el("button", cls, txt); n.type = "button"; if (fn) n.addEventListener("click", fn); return n; }
  function norm(s) { return String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, "").toLowerCase(); }
  function hasCalc() { return !!window.CalcTeacher; }
  function tag(st) { var t = el("span", "cat-tag" + (st === "paused" ? " paused" : ""), STATUS[st] || st); t.dataset.catStatus = st; return t; }
  function spacesOf(id) {
    var a = id && R.ACTIVITIES[id], out = [];
    if (a) Object.keys(R.SPACES).forEach(function (k) { if (a.refs[k] && a.refs[k].length) out.push(R.SPACES[k]); });
    return out;
  }

  /* ---------- navigation interne (aucune écriture : rien n’est gardé, ni local ni serveur) ---------- */
  function go(next, save) {
    if (save !== false) trail.push({ page: state.page, m: state.m, b: state.b, s: state.s });
    state = next; draw(true);
  }
  function back() { var p = trail.pop() || { page: "home", m: "", b: 0, s: 0 }; state = p; draw(true); }
  function reset() { state = { page: "home", m: "", b: 0, s: 0 }; trail = []; search = ""; }
  function open(m, b, s) { go({ page: "module", m: m, b: b || 0, s: s || 0 }); }

  function intro(kicker, title, sub, extra) {
    var w = el("div", "cat-intro"), l = el("div"), h = el("h2", "cat-title", title);
    h.tabIndex = -1; l.append(el("div", "cat-kicker", kicker), h, el("p", "cat-sub", sub)); w.append(l);
    if (extra) w.append(extra);
    return w;
  }
  function crumbs(text) { var n = el("div", "cat-crumbs"); n.append(btn("← Retour", "cat-back", back), el("span", "", text)); return n; }
  function foot() {
    var n = el("footer", "cat-foot");
    n.append(el("span", "", "Consultation seule : le Catalogue ne modifie rien. Les réglages restent dans « Réglages actuels », plus bas."));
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
      list.replaceChildren();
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

  /* ---------- fiche d’un module ---------- */
  function legacyBlock(m) {
    var calc = hasCalc(), maths = !!MATHS[m.id], box = el("section", "cat-legacy");
    box.append(el("h4", "", "Réglages actuels"), el("p", "cat-note", "Le Catalogue se consulte ici. Pour modifier, passez par les réglages existants (les boutons ci-dessous les ouvrent) :"));
    var row = el("div", "cat-toolbar");
    function proxy(label, getter) {
      var b = btn(label, "cat-chip", function () { var t = getter(); if (t) { reset(); draw(); t.click(); } });
      b.dataset.catLegacy = label; row.append(b); return b;
    }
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
    if (maths && !calc) box.append(el("p", "cat-note muted", "Les réglages de maths s’affichent pour les comptes qui ont le Zoo de Calcul. Cette fiche les décrit seulement."));
    else if (!row.children.length) box.append(el("p", "cat-note muted", "Pas encore de réglage pour ce module."));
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
  function future() {
    var f = el("div", "cat-future"), why = el("p", "cat-note", "Prévu dans une prochaine version, pas disponible ici :");
    f.append(why);
    ["Essayer", "Attribuer", "Modifier"].forEach(function (t) { var b = btn(t, "cat-chip", null); b.disabled = true; b.setAttribute("aria-disabled", "true"); b.title = "Bientôt"; b.dataset.catFuture = t; f.append(b); });
    return f;
  }
  function drawModule(root) {
    var m = R.module(state.m);
    if (!m) { reset(); drawHome(root); return; }
    var b = m.branches[Math.min(state.b, m.branches.length - 1)], s = b.steps[Math.min(state.s, b.steps.length - 1)];
    root.append(crumbs("Catalogue › " + m.title));
    var h = el("div", "cat-dhead"), title = el("h2", "cat-title", m.title);
    title.tabIndex = -1; h.append(title, el("p", "cat-sub", m.desc)); if (m.status) h.append(tag(m.status));
    root.append(h);
    if (m.branches.length > 1) {
      var tabs = el("div", "cat-tabs"); tabs.setAttribute("role", "group"); tabs.setAttribute("aria-label", "Choisir une rubrique");
      m.branches.forEach(function (br, j) {
        var c = btn(br.name, "cat-chip", function () { state.b = j; state.s = 0; draw(); var t = host.querySelectorAll(".cat-tabs button")[j]; if (t) t.focus(); });
        c.setAttribute("aria-pressed", String(j === state.b)); c.dataset.catBranch = br.id; tabs.append(c);
      });
      root.append(tabs);
    }
    var work = el("div", "cat-work"), left = el("section", "cat-pane"), right = el("section", "cat-pane"), scroll = el("div", "cat-scroller");
    left.append(el("h3", "", b.kind || b.name));
    if (b.note) left.append(el("p", "cat-note cat-notebox", b.note));
    if (b.steps.length > 1 && !m.status && ["En veille", "À venir", "Liaisons à développer"].indexOf(b.kind) < 0) {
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
    var st0 = s.status || m.status;
    right.append(el("div", "cat-kicker", "FICHE DU CATALOGUE"), el("h3", "", s.name)); if (st0) right.append(tag(st0));
    if (s.note) right.append(el("p", "cat-note cat-notebox", s.note));
    s.acts.forEach(function (a, j) {
      var status = a.status || st0, row = el("div", "cat-act"), sp = spacesOf(a.id);
      row.dataset.catAct = a.id || ""; row.dataset.catKey = a.key; if (a.variant) row.dataset.catVariant = a.variant; if (status) row.dataset.status = status;
      row.append(el("span", "cat-no", String(j + 1).padStart(2, "0")), el("b", "", a.title));
      if (status) row.append(tag(status));
      if (a.note) row.append(el("p", "cat-note cat-actnote", a.note));
      if (sp.length && !status) { var ps = el("small", "cat-spaces", "Dans le Zoo : " + sp.join(" · ")); row.append(ps); }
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
    right.append(future());
    work.append(left, right);
    root.append(work, legacyBlock(m), foot());
    if (active && state.s > 4) scroll.scrollTop = active.offsetTop - scroll.offsetTop;
  }

  /* Sous le Catalogue, l’accueil existant devient « Réglages actuels » ; sans Catalogue (repli), son titre d’origine revient. */
  function title(on) {
    var h = home && home.querySelector(":scope > h2");
    if (!h) return;
    if (h.dataset.catOrig == null) h.dataset.catOrig = h.innerHTML;
    h.innerHTML = on ? "🎓 Réglages actuels <small>tout s’enregistre automatiquement</small>" : h.dataset.catOrig;
  }

  /* ---------- dessin ---------- */
  function draw(moved) {
    host = document.getElementById("pedaCatalogue"); home = document.getElementById("pedaHome");
    if (!host || !home) return;
    if (!R || !R.MODULES) { host.hidden = true; host.replaceChildren(); home.classList.remove("cat-on", "cat-detail"); title(false); return; }
    try {
      var root = document.createDocumentFragment();
      if (state.page === "index") drawIndex(root); else if (state.page === "module") drawModule(root); else drawHome(root);
      host.replaceChildren(root);
      host.hidden = false; home.classList.add("cat-on"); home.classList.toggle("cat-detail", state.page !== "home");
      title(true);
      host.dataset.catPage = state.page;
      if (moved) { host.scrollIntoView({ block: "start" }); var h = host.querySelector("h2"); if (h) h.focus({ preventScroll: true }); }
    } catch (e) {
      /* repli : l’accueil existant reste affiché */
      host.hidden = true; host.replaceChildren(); home.classList.remove("cat-on", "cat-detail"); title(false);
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
    if (t) reset();
  }, true);

  window.ZooCatalogue = {
    draw: function () { watch(); draw(false); },
    open: open, reset: reset,
    state: function () { return { page: state.page, m: state.m, b: state.b, s: state.s }; }
  };
})();
