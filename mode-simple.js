/* Mode Simple de l’espace enseignant (docs/modes-simple-expert, lot 1, 23/12/2026).
   Un écran de plus, posé à côté de l’interface actuelle (« Expert »), qui lit les mêmes données et écrit les mêmes réglages :
   aucune copie de données, aucun moteur à part. Le mode Expert n’est pas modifié : il est seulement caché par body.mode-simple.
   Réglages du compte (teacher_zoo_settings.settings, enregistrés par enseignants.html › collectSettings) :
     settings.ui     = {mode:"simple"|"expert"}                       dernier mode choisi (aussi gardé sur le navigateur : zoo_mode_<compte>)
     settings.simple = {level:{élève:"gs"|"cp"|"ce1"}, goals:{élève:{lettres|lire|nombres|calcul: date}}}
   Le niveau est un repère de départ. Les parcours restent ceux du Zoo : l’attribution règle settings.tracks comme le fait la fiche Expert.
   Pont : window.ZooSimpleCtx() d’enseignants.html. */
(function () {
  "use strict";
  /* Les quatre apprentissages. levels : niveaux où un contenu existe vraiment (pas de calcul en GS : tout le GS maths est de la numération). */
  var GOALS = [
    { id: "lettres", dom: "fr", ico: "🔤", name: "Découvrir les lettres", short: "Lettres", levels: ["gs", "cp", "ce1"] },
    { id: "lire", dom: "fr", ico: "📖", name: "Apprendre à lire", short: "Lecture", levels: ["gs", "cp", "ce1"] },
    { id: "nombres", dom: "math", ico: "🔢", name: "Découvrir les nombres", short: "Compter", levels: ["gs", "cp", "ce1"] },
    { id: "calcul", dom: "math", ico: "➕", name: "Apprendre à calculer", short: "Calcul", levels: ["cp", "ce1"] }
  ];
  var LEVELS = [{ id: "gs", name: "GS", sub: "Grande section" }, { id: "cp", name: "CP", sub: "Cours préparatoire" }, { id: "ce1", name: "CE1", sub: "Cours élémentaire" }];
  var CLASS_NAME = "Mes élèves";
  /* Comptes créés à partir de cette date : mode Simple à la première ouverture. À régler au jour de la publication du lot. */
  var SINCE = "2026-12-23T00:00:00Z";
  var AUTO_MAX = 25;   /* places accordées tout de suite par teacher_request_seats (réglage admin auto_seats) */
  var S = { view: "list", wiz: null, done: null, wired: false, mathTimer: null };

  function ctx() { return window.ZooSimpleCtx ? window.ZooSimpleCtx() : null; }
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function btn(cls, text, fn) { var b = el("button", cls, text); b.type = "button"; if (fn) b.onclick = fn; return b; }
  function isObj(v) { return !!v && typeof v === "object" && !Array.isArray(v); }
  function goal(id) { for (var i = 0; i < GOALS.length; i++) if (GOALS[i].id === id) return GOALS[i]; return null; }
  function levelName(id) { for (var i = 0; i < LEVELS.length; i++) if (LEVELS[i].id === id) return LEVELS[i].name; return "CP"; }

  /* ----- Réglages ----- */
  function clean(v) {
    var out = { level: {}, goals: {} };
    if (!isObj(v)) return out;
    if (isObj(v.level)) Object.keys(v.level).slice(0, 500).forEach(function (k) { var x = v.level[k]; if (k.length < 80 && (x === "gs" || x === "cp" || x === "ce1")) out.level[k] = x; });
    if (isObj(v.goals)) Object.keys(v.goals).slice(0, 500).forEach(function (k) {
      var g = v.goals[k], o = {};
      if (k.length >= 80 || !isObj(g)) return;
      GOALS.forEach(function (G) { var t = Number(g[G.id]); if (t > 0 && isFinite(t)) o[G.id] = Math.round(t); });
      if (Object.keys(o).length) out.goals[k] = o;
    });
    return out;
  }
  function out(v) { var c = clean(v); return Object.keys(c.level).length || Object.keys(c.goals).length ? c : undefined; }
  function uiClean(v) { return isObj(v) && (v.mode === "simple" || v.mode === "expert") ? { mode: v.mode } : {}; }
  function uiOut(v) { var c = uiClean(v); return c.mode ? c : undefined; }
  window.pedaSimple = clean(null);
  window.pedaUi = {};

  /* ----- Mode ----- */
  var DEMO = /[?&]demo/.test(location.search);
  function lsGet(C) { try { var v = localStorage.getItem("zoo_mode_" + C.currentUser.id); return v === "simple" || v === "expert" ? v : null; } catch (e) { return null; } }
  function lsSet(C, m) { try { localStorage.setItem("zoo_mode_" + C.currentUser.id, m); } catch (e) { } }
  /* Dernier choix du compte, sinon celui du navigateur, sinon : Simple pour un compte récent, Expert pour les autres (et pour l’admin). */
  function modeOf(C) {
    if (DEMO || !C || !C.currentUser) return "expert";
    var a = uiClean(window.pedaUi).mode; if (a) return a;
    var l = lsGet(C); if (l) return l;
    if (C.currentRole === "admin") return "expert";
    return Date.parse(C.currentUser.created_at || "") >= Date.parse(SINCE) ? "simple" : "expert";
  }
  function paintSwitch(m) {
    var sw = $("modeSwitch"); if (!sw) return;
    sw.classList.toggle("hidden", DEMO);
    Array.prototype.forEach.call(sw.querySelectorAll("button[data-mode]"), function (b) { var on = b.getAttribute("data-mode") === m; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false"); });
  }
  function setMode(m) {
    var C = ctx(); if (!C || !C.currentUser || (m !== "simple" && m !== "expert")) return;
    if (modeOf(C) === m && uiClean(window.pedaUi).mode === m) return;
    window.pedaUi = { mode: m }; lsSet(C, m);
    if (C.ready) C.queueSave("simpleSave");
    apply(C);
    if (m === "expert") C.showTab(C.tab); else { S.view = "list"; S.wiz = null; var h = $("simpleSpace").querySelector("h2"); if (h) h.focus(); }
    window.scrollTo(0, 0);
  }
  function wire() {
    if (S.wired) return; var sw = $("modeSwitch"); if (!sw) return; S.wired = true;
    Array.prototype.forEach.call(sw.querySelectorAll("button[data-mode]"), function (b) { b.onclick = function () { setMode(b.getAttribute("data-mode")); }; });
  }
  function apply(C) {
    var m = modeOf(C);
    document.body.classList.toggle("mode-simple", m === "simple");
    paintSwitch(m);
    if (m === "simple") render();
  }
  /* Appelé par enseignants.html : au début du chargement (évite d’afficher l’Expert un instant), à la fin, et quand les réglages changent ailleurs. */
  function sync() { var C = ctx(); if (!C || !C.currentUser) { off(); return; } wire(); apply(C); watchMaths(); }
  function off() { document.body.classList.remove("mode-simple"); }

  /* Les maths n’arrivent qu’une seconde après la page (labo-switch.js) : redessiner le choix des apprentissages quand elles sont là */
  function mathsOn() { return !!window.CalcTeacher; }
  function watchMaths() {
    if (S.mathTimer || mathsOn()) return; var n = 0;
    S.mathTimer = setInterval(function () { n++; if (mathsOn() || n > 40) { clearInterval(S.mathTimer); S.mathTimer = null; if (mathsOn() && document.body.classList.contains("mode-simple")) render(); } }, 400);
  }

  /* ----- Données ----- */
  function kids(C) { return C.allStudents.filter(function (s) { return s.teacher_id === C.currentUser.id && !s.ghosted_at; }); }
  function classes(C) { return C.allClasses.filter(function (c) { return c.teacher_id === C.currentUser.id && !c.ghosted_at; }); }
  function trackOf(sid, dom) { var t = (window.pedaTracks || {})[sid], v = t && t[dom]; return v === "gs" || (v === "ce1" && dom === "calcul") ? v : "cp"; }
  function levelOf(sid) { var l = window.pedaSimple.level[sid]; if (l) return l; var c = trackOf(sid, "calcul"); return c === "ce1" ? "ce1" : trackOf(sid, "lecture") === "gs" || c === "gs" ? "gs" : "cp"; }
  function goalsOf(sid) { return window.pedaSimple.goals[sid] || {}; }
  function setTrack(sid, dom, to) {
    var all = window.pedaTracks = window.pedaTracks || {}, t = all[sid] || {};
    if (to === "cp") delete t[dom]; else t[dom] = to;
    if (Object.keys(t).length) all[sid] = t; else delete all[sid];
  }
  /* Niveau et apprentissages d’un élève → réglages. Les parcours suivent, comme avec le choix « Niveau du parcours » de la fiche Expert :
     français = parcours des lettres si « Découvrir les lettres » est seul (ou si l’élève est en GS), sinon parcours de lecture ; maths = niveau choisi. */
  function assign(sid, level, picked) {
    var P = window.pedaSimple, old = P.goals[sid] || {}, g = {}, now = Date.now();
    GOALS.forEach(function (G) { if (picked[G.id] && G.levels.indexOf(level) >= 0) g[G.id] = old[G.id] || now; });
    P.level[sid] = level;
    if (Object.keys(g).length) P.goals[sid] = g; else delete P.goals[sid];
    if (g.lettres || g.lire) setTrack(sid, "lecture", g.lettres && (!g.lire || level === "gs") ? "gs" : "cp");
    if (g.nombres || g.calcul) setTrack(sid, "calcul", level);
  }

  /* ----- Écran ----- */
  function say(text, err) { var m = $("simpleMsg"); if (!m) return; m.textContent = text || ""; m.classList.toggle("err", !!err); }
  function frame() {
    var sp = $("simpleSpace");
    if (!$("simpleBody")) {
      var top = el("div", "sm-top"), m = el("p", "msg sm-msg"); m.id = "simpleMsg"; m.setAttribute("role", "status");
      var sv = el("span", "save-state"); sv.id = "simpleSave"; top.append(m, sv);
      var body = el("div", "sm-body"); body.id = "simpleBody"; sp.append(top, body);
    }
    return $("simpleBody");
  }
  function render() {
    var C = ctx(); if (!C || !C.currentUser) return;
    var body = frame(); body.replaceChildren();
    if (S.view === "wiz" && S.wiz) wizard(C, body);
    else if (S.view === "done" && S.done) doneView(C, body);
    else if (S.view === "qr") qrView(C, body);
    else { S.view = "list"; listView(C, body); }
  }
  function go(view) { S.view = view; say(""); render(); window.scrollTo(0, 0); var h = $("simpleBody").querySelector("h2"); if (h) h.focus(); }

  function head(kicker, title, sub) {
    var h = el("div", "sm-head"), t = el("div", "sm-head-txt");
    if (kicker) t.append(el("p", "sm-kicker", kicker));
    var h2 = el("h2", null, title); h2.tabIndex = -1; t.append(h2);
    if (sub) t.append(el("p", "sm-sub", sub));
    h.append(t); return h;
  }
  function avatar(st) { var a = el("span", "sm-ava", (st.nickname || "?").trim().charAt(0).toUpperCase()); a.setAttribute("aria-hidden", "true"); var n = 0, s = String(st.id); for (var i = 0; i < s.length; i++) n = (n * 31 + s.charCodeAt(i)) % 6; a.setAttribute("data-c", String(n)); return a; }

  function listView(C, body) {
    var ks = kids(C), nGoals = 0, used = {};
    ks.forEach(function (s) { Object.keys(goalsOf(s.id)).forEach(function (g) { used[g] = 1; }); });
    nGoals = Object.keys(used).length;
    var h = head("Mes élèves", "Pilotage", ks.length ? ks.length + " " + C.pl(ks.length, "élève", "élèves") + (nGoals ? " · " + nGoals + " " + C.pl(nGoals, "apprentissage", "apprentissages") : "") : null);
    var acts = el("div", "sm-actions");
    if (ks.length) { var q = btn("sm-qr", null, function () { go("qr"); }); q.title = "Imprimer les cartes de connexion"; q.setAttribute("aria-label", "Imprimer les cartes de connexion (QR codes)"); q.append(qrIcon()); acts.append(q); }
    acts.append(btn("sm-add", "+ Élève", function () { startAdd(C); }));
    h.append(acts); body.append(h);
    if (!ks.length) {
      var w = el("div", "sm-card sm-welcome");
      w.append(el("p", "sm-welcome-ico", "🦁"), el("h3", null, "Bienvenue au Zoo des savoirs"), el("p", null, "Ajoutez vos élèves, dites ce qu’ils apprennent : le Zoo s’occupe du reste."));
      w.append(btn("sm-primary", "+ Ajouter mes élèves", function () { startAdd(C); }));
      body.append(w); return;
    }
    var none = ks.filter(function (s) { return !Object.keys(goalsOf(s.id)).length; });
    if (none.length) {
      var b = el("div", "sm-card sm-note");
      b.append(el("p", null, none.length === ks.length ? "Vos élèves n’ont pas encore d’apprentissage." : none.length + " " + C.pl(none.length, "élève n’a", "élèves n’ont") + " pas encore d’apprentissage."));
      b.append(btn("sm-secondary", none.length > 1 ? "Choisir pour eux" : "Choisir", function () { startEdit(C, none.map(function (s) { return s.id; })); }));
      body.append(b);
    }
    var wrap = el("div", "sm-card sm-tablewrap"), tb = el("table", "sm-table"), thead = el("thead"), tr = el("tr");
    var th0 = el("th", null, "Élève"); th0.scope = "col"; tr.append(th0);
    GOALS.forEach(function (G) { var th = el("th", null, G.short); th.scope = "col"; th.title = G.name; tr.append(th); });
    thead.append(tr); tb.append(thead);
    var tbody = el("tbody");
    ks.slice().sort(function (a, b) { return String(a.nickname).localeCompare(String(b.nickname), "fr"); }).forEach(function (st) {
      var r = el("tr"), td = el("th"), g = goalsOf(st.id); td.scope = "row";
      var nb = btn("sm-name", null, function () { startEdit(C, [st.id]); });
      nb.append(avatar(st), el("span", "sm-nick", st.nickname), el("span", "sm-lv", levelName(levelOf(st.id))));
      nb.setAttribute("aria-label", st.nickname + ", " + levelName(levelOf(st.id)) + " : choisir ses apprentissages");
      td.append(nb); r.append(td);
      GOALS.forEach(function (G) {
        var c = el("td");
        if (g[G.id]) { var d = el("span", "sm-dot sm-g-" + G.id); d.title = G.name + " : attribué"; d.append(el("span", "sr-only", "attribué")); c.append(d); }
        else { var x = el("span", "sm-none", "—"); x.setAttribute("aria-label", "non attribué"); c.append(x); }
        r.append(c);
      });
      r.onclick = function (e) { if (!e.target.closest("button")) startEdit(C, [st.id]); };
      tbody.append(r);
    });
    tb.append(tbody); wrap.append(tb); body.append(wrap);
    body.append(el("p", "sm-hint", "Touchez un élève pour choisir son niveau et ses apprentissages."));
  }
  function qrIcon() {
    var ns = "http://www.w3.org/2000/svg", s = document.createElementNS(ns, "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("width", "26"); s.setAttribute("height", "26"); s.setAttribute("aria-hidden", "true");
    [[3, 3], [14, 3], [3, 14]].forEach(function (p) {
      var r = document.createElementNS(ns, "rect"); r.setAttribute("x", p[0]); r.setAttribute("y", p[1]); r.setAttribute("width", "7"); r.setAttribute("height", "7"); r.setAttribute("rx", "1.5"); r.setAttribute("fill", "none"); r.setAttribute("stroke", "currentColor"); r.setAttribute("stroke-width", "2"); s.append(r);
      var d = document.createElementNS(ns, "rect"); d.setAttribute("x", p[0] + 2.5); d.setAttribute("y", p[1] + 2.5); d.setAttribute("width", "2"); d.setAttribute("height", "2"); d.setAttribute("fill", "currentColor"); s.append(d);
    });
    var p = document.createElementNS(ns, "path"); p.setAttribute("d", "M14 14h3v3h-3zM19 14h2v2h-2zM14 19h2v2h-2zM18 18h3v3h-3z"); p.setAttribute("fill", "currentColor"); s.append(p);
    return s;
  }

  /* ----- Ajout guidé : qui ? → quel niveau ? → quels apprentissages ? → Lancer ----- */
  function startAdd(C) { var cs = classes(C); S.wiz = { step: 1, text: "", names: [], classId: cs.length ? cs[0].id : null, sids: null, level: null, goals: {} }; go("wiz"); }
  function startEdit(C, sids) {
    var one = sids.length === 1 ? sids[0] : null, g = {};
    if (one) Object.keys(goalsOf(one)).forEach(function (k) { g[k] = true; });
    S.wiz = { step: 2, sids: sids.slice(), names: [], level: one ? levelOf(one) : null, goals: g, edit: true };
    go("wiz");
  }
  function names(text) { return String(text || "").split(/[\n,;]+/).map(function (x) { return x.replace(/\s+/g, " ").trim(); }).filter(Boolean); }
  function who(C, W) {
    if (W.sids) { var ns = W.sids.map(function (id) { var s = C.allStudents.filter(function (x) { return x.id === id; })[0]; return s ? s.nickname : ""; }).filter(Boolean); return ns; }
    return W.names;
  }
  function listText(a) { return a.length <= 3 ? a.join(", ").replace(/, ([^,]*)$/, " et $1") : a.slice(0, 2).join(", ") + " et " + (a.length - 2) + " autres"; }
  function wizard(C, body) {
    var W = S.wiz, first = W.sids ? 2 : 1, n = W.step - first + 1, total = W.sids ? 2 : 3;
    var back = btn("sm-back", "‹ " + (W.step === first ? "Retour au pilotage" : "Retour"), function () { if (W.step === first) { S.wiz = null; go("list"); } else { W.step--; go("wiz"); } });
    body.append(back);
    var dots = el("p", "sm-steps", "Étape " + n + " sur " + total); body.append(dots);
    if (W.step === 1) stepNames(C, body, W); else if (W.step === 2) stepLevel(C, body, W); else stepGoals(C, body, W);
  }
  function stepNames(C, body, W) {
    body.append(head(null, "Qui ajoutez-vous ?", "Un prénom ou un pseudo par ligne. Pas de nom de famille."));
    var card = el("div", "sm-card"), ta = el("textarea", "sm-names"); ta.id = "smNames"; ta.rows = 6; ta.placeholder = "Lina\nNoé\nMila"; ta.value = W.text || ""; ta.setAttribute("aria-label", "Prénoms ou pseudos des élèves, un par ligne"); ta.maxLength = 4000;
    ta.oninput = function () { W.text = ta.value; };
    card.append(ta);
    var cs = classes(C);
    if (cs.length > 1) {
      var lab = el("label", "sm-class", "Dans la classe "), sel = el("select"); sel.id = "smClass";
      cs.forEach(function (c) { var o = el("option", null, c.name); o.value = c.id; sel.append(o); });
      sel.value = W.classId; sel.onchange = function () { W.classId = sel.value; }; lab.append(sel); card.append(lab);
    }
    var q = C.quota, admin = C.currentRole === "admin", left = Math.max(0, q.limit - q.used);
    if (!admin) card.append(el("p", "sm-seats", left ? "Il vous reste " + left + " " + C.pl(left, "place", "places") + "." : "Toutes vos places sont utilisées."));
    var err = el("p", "msg err sm-err"); err.id = "smErr"; err.setAttribute("role", "alert"); card.append(err);
    var more = el("div", "sm-more hidden"); card.append(more);
    var next = btn("sm-primary", "Continuer", function () {
      var list = names(ta.value), seen = {}, dup = [], long = [], taken = {};
      C.allStudents.forEach(function (s) { if (s.class_id === W.classId) taken[String(s.nickname).trim().toLowerCase()] = 1; });
      list.forEach(function (x) { var k = x.toLowerCase(); if (x.length > 60) long.push(x); if (seen[k] || taken[k]) { if (dup.indexOf(x) < 0) dup.push(x); } seen[k] = 1; });
      more.classList.add("hidden"); more.replaceChildren();
      if (!list.length) { err.textContent = "Écrivez au moins un prénom."; ta.focus(); return; }
      if (long.length) { err.textContent = "Un prénom est trop long (60 caractères au plus)."; return; }
      if (dup.length) { err.textContent = "Déjà dans vos élèves ou écrit deux fois : " + dup.join(", ") + ". Ajoutez une initiale (par exemple « " + dup[0] + " B. »)."; return; }
      if (list.length > 60) { err.textContent = "Ajoutez 60 élèves au plus à la fois."; return; }
      if (!admin && list.length > left) {
        err.textContent = left ? "Vous avez " + left + " " + C.pl(left, "place", "places") + " pour " + list.length + " élèves." : "Vous n’avez plus de place libre.";
        var need = list.length - left, ask = AUTO_MAX - q.limit >= need ? AUTO_MAX - q.limit : need;
        var rb = btn("sm-secondary", "🎓 Activer gratuitement ma classe entière", function () {
          rb.disabled = true;
          C.client.rpc("teacher_request_seats", { p_count: ask }).then(function (r) {
            rb.disabled = false;
            if (r.error) { err.textContent = C.errorText(r.error); return; }
            if (r.data && r.data.granted) { say("🎉 Votre classe est activée : " + r.data.student_limit + " places."); C.refresh(); }
            else { more.replaceChildren(el("p", "sm-seats", "✅ Demande envoyée. Réponse sous 24 h maximum." + (left ? " En attendant, ajoutez " + left + " " + C.pl(left, "élève", "élèves") + "." : ""))); }
          });
        });
        more.append(rb); more.classList.remove("hidden"); return;
      }
      err.textContent = ""; W.names = list; W.text = ta.value; W.step = 2; go("wiz");
    });
    card.append(next); body.append(card);
  }
  function stepLevel(C, body, W) {
    var ns = who(C, W);
    body.append(head(null, "Quel niveau ?", listText(ns) + " · Un repère de départ, pas une évaluation."));
    var grid = el("div", "sm-levels"); grid.setAttribute("role", "group"); grid.setAttribute("aria-label", "Niveau");
    LEVELS.forEach(function (L) {
      var b = btn("sm-level" + (W.level === L.id ? " on" : ""), null, function () { W.level = L.id; W.step = 3; go("wiz"); });
      b.setAttribute("data-level", L.id); b.setAttribute("aria-pressed", W.level === L.id ? "true" : "false");
      b.append(el("strong", null, L.name), el("span", null, L.sub)); grid.append(b);
    });
    body.append(grid);
  }
  function stepGoals(C, body, W) {
    var ns = who(C, W), maths = mathsOn();
    body.append(head(null, "Quels apprentissages ?", listText(ns) + " · " + levelName(W.level) + " · Un ou plusieurs choix."));
    [["fr", "Français"], ["math", "Maths"]].forEach(function (D) {
      var sec = el("div", "sm-dom"); sec.append(el("h3", null, D[1]));
      var grid = el("div", "sm-goals");
      GOALS.filter(function (G) { return G.dom === D[0]; }).forEach(function (G) {
        var ok = G.levels.indexOf(W.level) >= 0, offMath = G.dom === "math" && !maths, on = !!W.goals[G.id] && ok && !offMath;
        var b = btn("sm-goal sm-g-" + G.id + (on ? " on" : ""), null, function () { W.goals[G.id] = !W.goals[G.id]; go("wiz"); });
        b.setAttribute("data-goal", G.id); b.setAttribute("aria-pressed", on ? "true" : "false"); b.disabled = !ok || offMath;
        b.append(el("span", "sm-goal-ico", G.ico), el("strong", null, G.name));
        if (!ok) b.append(el("span", "sm-goal-why", "À partir du CP"));
        else if (offMath) b.append(el("span", "sm-goal-why", "Maths pas encore ouvertes sur ce compte"));
        else b.append(el("span", "sm-check", on ? "✓" : ""));
        grid.append(b);
      });
      sec.append(grid); body.append(sec);
    });
    var err = el("p", "msg err sm-err"); err.id = "smErr"; err.setAttribute("role", "alert"); body.append(err);
    var any = GOALS.some(function (G) { return W.goals[G.id] && G.levels.indexOf(W.level) >= 0 && (G.dom !== "math" || maths); });
    var goB = btn("sm-primary sm-launch", W.edit ? "Enregistrer" : "🚀 Lancer", function () { launch(C, W, goB, err); });
    goB.disabled = !any && !W.edit;
    body.append(goB);
  }
  async function launch(C, W, b, err) {
    if (!C.ready) { err.textContent = "Vos réglages n’ont pas pu être chargés : rechargez la page."; return; }
    b.disabled = true; err.textContent = "";
    var sids = W.sids ? W.sids.slice() : [], made = [], fail = "", picked = {};
    GOALS.forEach(function (G) { if (W.goals[G.id] && (G.dom !== "math" || mathsOn())) picked[G.id] = true; });
    try {
      if (!W.sids) {
        var classId = W.classId;
        if (!classId) {   /* pas de classe à créer pour l’enseignant : elle est créée ici, en silence */
          var rc = await C.client.from("classes").insert({ teacher_id: C.currentUser.id, name: CLASS_NAME }).select("id,access_code").single();
          if (rc.error) throw rc.error; classId = W.classId = rc.data.id;
        }
        for (var i = 0; i < W.names.length; i++) {
          var rs = await C.client.from("students").insert({ teacher_id: C.currentUser.id, class_id: classId, nickname: W.names[i] }).select("id").single();
          if (rs.error) { fail = C.errorText(rs.error); break; }
          var rp = await C.client.rpc("set_student_pin", { p_student: rs.data.id, p_pin: C.DEFAULT_PIN });
          if (rp.error) { fail = W.names[i] + " : le code secret n’a pas pu être créé (" + C.errorText(rp.error) + ")."; sids.push(rs.data.id); made.push(W.names[i]); break; }
          sids.push(rs.data.id); made.push(W.names[i]);
        }
      }
      sids.forEach(function (id) { assign(id, W.level, picked); });
      var sv = sids.length ? await C.saveWait("simpleSave") : { ok: true };
      await C.refresh();
      if (!sv.ok) fail = fail || "Les apprentissages n’ont pas pu être enregistrés : " + (sv.msg || "vérifiez la connexion") + ".";
    } catch (e) { fail = C.errorText(e); try { await C.refresh(); } catch (e2) { } }
    if (W.sids) { S.wiz = null; go("list"); say(fail || "✅ Enregistré.", !!fail); return; }
    if (!made.length) { b.disabled = false; err.textContent = fail || "Aucun élève n’a pu être ajouté."; return; }
    S.done = { sids: sids, names: made, fail: fail, rest: W.names.slice(made.length) }; S.wiz = null; go("done");
  }
  function doneView(C, body) {
    var D = S.done, n = D.names.length;
    var card = el("div", "sm-card sm-done");
    card.append(el("p", "sm-welcome-ico", "✅"));
    var h = el("h2", null, listText(D.names) + (n > 1 ? " sont prêts" : " est prêt")); h.tabIndex = -1; card.append(h);
    card.append(el("p", null, "Imprimez " + (n > 1 ? "leurs cartes" : "sa carte") + " : un scan, le code secret " + C.DEFAULT_PIN + ", et le Zoo commence."));
    if (D.fail) card.append(el("p", "msg err", D.fail + (D.rest.length ? " Pas encore ajoutés : " + D.rest.join(", ") + "." : "")));
    var p = btn("sm-primary", "🖨️ Imprimer " + (n > 1 ? "les " + n + " cartes" : "la carte"), function () { C.printLoginCards(null, "simpleMsg", p, false, D.sids); });
    card.append(p, btn("sm-secondary", "Voir mes élèves", function () { S.done = null; go("list"); }));
    body.append(card);
  }

  /* ----- Cartes de connexion : un élève, plusieurs ou tous ----- */
  function qrView(C, body) {
    var ks = kids(C).slice().sort(function (a, b) { return String(a.nickname).localeCompare(String(b.nickname), "fr"); });
    body.append(btn("sm-back", "‹ Retour au pilotage", function () { go("list"); }));
    body.append(head(null, "Cartes de connexion", "Choisissez les élèves. Chaque carte porte un QR code : un scan et l’élève arrive au Zoo."));
    var card = el("div", "sm-card"), tools = el("div", "sm-qr-tools"), list = el("div", "sm-qr-list"), boxes = [];
    var print = btn("sm-primary", "", function () { var ids = boxes.filter(function (x) { return x.checked; }).map(function (x) { return x.value; }); if (ids.length) C.printLoginCards(null, "simpleMsg", print, false, ids); });
    function count() { var n = boxes.filter(function (x) { return x.checked; }).length; print.textContent = n ? "🖨️ Imprimer " + n + " " + C.pl(n, "carte", "cartes") : "Choisissez un élève"; print.disabled = !n; }
    tools.append(btn("sm-link", "Tout cocher", function () { boxes.forEach(function (x) { x.checked = true; }); count(); }), btn("sm-link", "Tout décocher", function () { boxes.forEach(function (x) { x.checked = false; }); count(); }));
    ks.forEach(function (st) { var l = el("label", "sm-qr-kid"), c = el("input"); c.type = "checkbox"; c.value = st.id; c.checked = true; c.onchange = count; boxes.push(c); l.append(c, el("span", null, st.nickname)); list.append(l); });
    card.append(tools, list, print); body.append(card); count();
  }

  window.ZooSimple = { GOALS: GOALS, LEVELS: LEVELS, clean: clean, out: out, uiClean: uiClean, uiOut: uiOut, sync: sync, off: off, render: render, setMode: setMode, modeOf: function () { return modeOf(ctx()); }, assign: assign, levelOf: levelOf, goalsOf: goalsOf };
})();
