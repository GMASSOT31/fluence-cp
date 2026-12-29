/* Mode Simple de l’espace enseignant (docs/modes-simple-expert, lot 1, 23/12/2026).
   Un écran de plus, posé à côté de l’interface actuelle (« Expert »), qui lit les mêmes données et écrit les mêmes réglages :
   aucune copie de données, aucun moteur à part. Le mode Expert n’est pas modifié : il est seulement caché par body.mode-simple.
   Réglages du compte (teacher_zoo_settings.settings, enregistrés par enseignants.html › collectSettings) :
     settings.ui     = {mode:"simple"|"expert"}                       dernier mode choisi (aussi gardé sur le navigateur : zoo_mode_<compte>)
     settings.simple = {level:{élève:"gs"|"cp"|"ce1"|"ce2"|"cm1"|"cm2"}, goals:{élève:{lettres|lire|nombres|calcul|homophones: date}}}
     (CE2, CM1, CM2 et « Apprendre les homophones », du CE1 au CM2 : 27/12/2026, docs/homophones ; aucun autre contenu n’est proposé au-delà du CE1)
   Le niveau est un repère de départ. Les parcours restent ceux du Zoo : l’attribution règle settings.tracks comme le fait la fiche Expert.
   Pont : window.ZooSimpleCtx() d’enseignants.html. */
(function () {
  "use strict";
  /* Les quatre apprentissages. levels : niveaux où un contenu existe vraiment (pas de calcul en GS : tout le GS maths est de la numération). */
  var GOALS = [
    { id: "lettres", dom: "fr", ico: "🔤", name: "Découvrir les lettres", short: "Lettres", levels: ["gs", "cp", "ce1"] },
    { id: "lire", dom: "fr", ico: "📖", name: "Apprendre à lire", short: "Lecture", levels: ["gs", "cp", "ce1"] },
    /* « Je distingue les homophones » (homophones.js) : du CE1 au CM2, seul ou avec d’autres apprentissages ; ne lance pas le parcours de lecture du CP */
    { id: "homophones", dom: "fr", ico: "📝", name: "Apprendre les homophones", short: "Homophones", levels: ["ce1", "ce2", "cm1", "cm2"] },
    { id: "nombres", dom: "math", ico: "🔢", name: "Découvrir les nombres", short: "Compter", levels: ["gs", "cp", "ce1"] },
    { id: "calcul", dom: "math", ico: "➕", name: "Apprendre à calculer", short: "Calcul", levels: ["cp", "ce1"] },
    /* Faits numériques (27/12/2026) : proposés du CE1 au CM2 ; au CP seulement en remédiation (fiche, positionnement) ou en Expert. opt = colonne affichée seulement si un élève l’a. */
    { id: "faits", dom: "math", ico: "🫧", name: "Apprendre des faits numériques", short: "Faits", levels: ["ce1", "ce2", "cm1", "cm2"], opt: true }
  ];
  var LEVELS = [{ id: "gs", name: "GS", sub: "Grande section" }, { id: "cp", name: "CP", sub: "Cours préparatoire" }, { id: "ce1", name: "CE1", sub: "Cours élémentaire" },
    { id: "ce2", name: "CE2", sub: "Cours élémentaire 2" }, { id: "cm1", name: "CM1", sub: "Cours moyen 1" }, { id: "cm2", name: "CM2", sub: "Cours moyen 2" }];
  var LEVEL_IDS = LEVELS.map(function (L) { return L.id; });
  var CLASS_NAME = "Mes élèves";
  /* Comptes créés à partir de cette date : mode Simple à la première ouverture. À régler au jour de la publication du lot. */
  var SINCE = "2026-12-24T00:00:00Z";
  var AUTO_MAX = 25;   /* places accordées tout de suite par teacher_request_seats (réglage admin auto_seats) */
  var S = { view: "list", wiz: null, done: null, wired: false, mathTimer: null, kid: null, web: false, plus: false, gifts: {} };

  function ctx() { return window.ZooSimpleCtx ? window.ZooSimpleCtx() : null; }
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function btn(cls, text, fn) { var b = el("button", cls, text); b.type = "button"; if (fn) b.onclick = fn; return b; }
  function isObj(v) { return !!v && typeof v === "object" && !Array.isArray(v); }
  function goal(id) { for (var i = 0; i < GOALS.length; i++) if (GOALS[i].id === id) return GOALS[i]; return null; }
  function levelName(id) { for (var i = 0; i < LEVELS.length; i++) if (LEVELS[i].id === id) return LEVELS[i].name; return "CP"; }

  /* ----- Réglages ----- */
  function clean(v) {
    var out = { level: {}, goals: {}, start: {} };
    if (!isObj(v)) return out;
    /* départs posés par « −1 / +1 » en maths : start[élève][nombres | calcul] = { id, ts, again? } (lu par le Zoo de Calcul, plStart) */
    if (isObj(v.start)) Object.keys(v.start).slice(0, 500).forEach(function (k) {
      var g = v.start[k], o = {};
      if (k.length >= 80 || !isObj(g)) return;
      ["nombres", "calcul"].forEach(function (id) {
        var x = g[id]; if (!isObj(x) || typeof x.id !== "string" || !x.id || x.id.length > 40 || !(Number(x.ts) > 0)) return;
        var r = { id: x.id, ts: Math.round(Number(x.ts)) };
        if (isObj(x.again)) Object.keys(x.again).slice(0, 2).forEach(function (a) { var n = Number(x.again[a]); if (a.length <= 40 && n >= 1 && isFinite(n)) { r.again = r.again || {}; r.again[a] = Math.round(n); } });
        o[id] = r;
      });
      if (Object.keys(o).length) out.start[k] = o;
    });
    if (isObj(v.level)) Object.keys(v.level).slice(0, 500).forEach(function (k) { var x = v.level[k]; if (k.length < 80 && LEVEL_IDS.indexOf(x) >= 0) out.level[k] = x; });
    if (isObj(v.goals)) Object.keys(v.goals).slice(0, 500).forEach(function (k) {
      var g = v.goals[k], o = {};
      if (k.length >= 80 || !isObj(g)) return;
      GOALS.forEach(function (G) { var t = Number(g[G.id]); if (t > 0 && isFinite(t)) o[G.id] = Math.round(t); });
      if (Object.keys(o).length) out.goals[k] = o;
    });
    return out;
  }
  function out(v) { var c = clean(v); if (!Object.keys(c.start).length) delete c.start; return Object.keys(c.level).length || Object.keys(c.goals).length || c.start ? c : undefined; }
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
    document.addEventListener("visibilitychange", onBack); window.addEventListener("pageshow", onBack);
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

  /* ----- Progrès (lot 3) : mêmes sources que Ma classe (ZooPeda.simpleRows = analyse ; CalcTeacher.summary), rien d’inventé -----
     Pourcentage d’un apprentissage = (étapes réussies + étapes sautées par le test de positionnement) ÷ étapes du parcours de l’élève.
     Les étapes sautées par le test sont en teinte claire ; une étape passée à la main (« +1 ») ne compte pas. */
  var D = { at: 0, key: null, busy: null, map: {}, rows: {}, calc: null, err: "" };
  function dataKey(C) { return kids(C).map(function (k) { return k.id; }).sort().join(); }
  function recalc(C) { var rows = {}; window.ZooPeda.simpleRows(kids(C), D.map).forEach(function (x) { rows[x.r.s.id] = x; }); D.rows = rows; }
  function loadData(C) {
    var ks = kids(C), key = dataKey(C);
    if (D.busy) return D.busy;
    if (!ks.length || !window.ZooPeda || !window.ZooPeda.simpleRows) { D.key = key; D.at = Date.now(); return Promise.resolve(); }
    D.busy = Promise.all([
      Promise.resolve(C.client.from("student_progress").select("student_id,progress,updated_at,pending_coins,given_vouchers").in("student_id", ks.map(function (k) { return k.id; }))),
      window.CalcTeacher && window.CalcTeacher.summary ? Promise.resolve().then(function () { return window.CalcTeacher.summary(); }).catch(function () { return null; }) : Promise.resolve(null)
    ]).then(function (q) {
      D.busy = null; D.key = key; D.at = Date.now();
      if (!q[0] || q[0].error) { D.err = "Les progrès n’ont pas pu être chargés."; return; }
      var map = {}; (q[0].data || []).forEach(function (r) { map[r.student_id] = r; });
      D.map = map; D.calc = q[1]; D.err = "";
      try { recalc(C); } catch (e) { D.rows = {}; D.err = "Les progrès n’ont pas pu être calculés."; if (window.console) console.warn("Mode Simple : progrès", e); }
    }, function () { D.busy = null; D.key = key; D.at = Date.now(); D.err = "Les progrès n’ont pas pu être chargés."; });
    return D.busy;
  }
  function ensure(C, force) {
    if (D.busy) return;
    if (!force && D.key === dataKey(C) && Date.now() - D.at < 60000 && (!!D.calc || !mathsOn() || D.mathTried)) return;
    if (mathsOn()) D.mathTried = true;
    loadData(C).then(function () { if (document.body.classList.contains("mode-simple") && (S.view === "list" || S.view === "kid")) render(); });
  }
  /* Résultats à jour : bouton « ↻ Actualiser » sous le tableau et dans la fiche, et relecture au retour sur la page (comme Ma classe).
     Sans cela, un test de départ fini par un élève n’apparaissait qu’après une minute ET un changement d’écran. */
  function stamp() { if (!D.at) return ""; var d = new Date(D.at); return "À jour à " + d.getHours() + " h " + ("0" + d.getMinutes()).slice(-2); }
  function freshRow(C) {
    var p = el("p", "sm-fresh"), b = btn("sm-link sm-refresh", D.busy ? "Actualisation…" : "↻ Actualiser", function () { if (D.busy) return; b.disabled = true; b.textContent = "Actualisation…"; ensure(C, true); });
    b.disabled = !!D.busy; p.append(b, el("span", "sm-fresh-at", D.busy ? "" : stamp())); return p;
  }
  function onBack() {
    var C = ctx(); if (document.visibilityState && document.visibilityState !== "visible") return;
    if (C && C.currentUser && document.body.classList.contains("mode-simple") && (S.view === "list" || S.view === "kid") && Date.now() - D.at > 15000) ensure(C, true);
  }
  function sName(id) { return window.ZooPeda.soundName(id); }
  function placeRes(sid, gid) { var x = D.rows[sid], p = x && x.r.p, r = p && isObj(p.place) && isObj(p.place[gid]) ? p.place[gid].res : null; return isObj(r) && typeof r.id === "string" ? r : null; }
  var CALC_ACTS = { addition: 1, soustraction: 1 };
  function mKey(gid, st) { return gid === "nombres" ? st.key.split(":")[1] : st.key; }
  /* faits numériques : réglages, mémoire et positionnement de l’élève (calcul/faits-enseignant.js) ; null tant que rien n’est chargé */
  function faitsInfo(sid) {
    var T = window.ZooFaitsTeacher, C = ctx(), st = C && C.allStudents.filter(function (z) { return z.id === sid; })[0], row = D.map[sid];
    if (!T || !st) return null;
    try { return T.info(sid, st.class_id, (row && row.progress) || {}); } catch (e) { return null; }
  }
  /* apprentissages affichés : ceux attribués ; pour un élève réglé en mode Expert (aucun apprentissage choisi ici), ceux de son parcours réel */
  function shown(sid) {
    var g = goalsOf(sid), ids = GOALS.map(function (G) { return G.id; }).filter(function (id) { return g[id]; }), fx = !g.faits && faitsInfo(sid);
    if (fx && (fx.mode || fx.res)) ids.push("faits");   /* donnés en Expert (parcours, exercice, positionnement) : visibles ici aussi */
    if (ids.length) return { ids: ids, derived: !Object.keys(g).length };
    var x = D.rows[sid], k = D.calc && D.calc[sid], out = [];
    if (x) { if (trackOf(sid, "lecture") === "gs") out.push("lettres"); else if (x.r.idle !== null) out.push("lire"); }
    if (k && k.started) { out.push("nombres"); if (!k.gs) out.push("calcul"); }
    return { ids: out, derived: true };
  }
  /* un apprentissage d’un élève : { total, done, light, pct, cur (rang de l’étape de reprise), label, lock (pourquoi − / + sont grisés), flags } */
  function stat(sid, gid) {
    var x = D.rows[sid], k = D.calc && D.calc[sid], o = { id: gid, G: goal(gid), total: 0, done: 0, light: 0, cur: 0, label: "", lock: "", flags: [], ready: false };
    var res = placeRes(sid, gid), manual = false;
    if (gid === "faits") {   /* une barre : étapes apprises (+ étapes passées par le positionnement) ; « −1 / +1 » = un palier des faits, jamais le niveau de classe */
      var fi = faitsInfo(sid), ZF = window.ZooFaits; if (!fi || !ZF) { o.lock = "Faits numériques : chargement…"; return o; }
      o.faits = fi; o.ready = D.key !== null; o.total = fi.sum.total; o.done = fi.sum.ok; o.light = fi.sum.light; o.cur = Math.min(o.total, o.done + o.light); o.rank = ZF.rank(fi.lv);
      o.label = "niveau " + ZF.LEVEL_NAMES[fi.lv] + (fi.sum.next ? " · " + ZF.FAM[ZF.UNIT[fi.sum.next].fam].short + " : " + ZF.UNIT[fi.sum.next].label : o.total ? " · tout est appris" : "");
      if (fi.pending && fi.partial) { if (!fi.redo) o.flags.push({ t: "confirm", text: "Positionnement des faits numériques incomplet : bilan partiel, à refaire." }); }
      else if (fi.pending) o.flags.push({ t: "confirm", text: "Positionnement des faits numériques terminé : une décision vous attend (maintenir, monter ou descendre)." });
      else if (fi.sum.work && fi.sum.fragile.length >= 4) o.flags.push({ t: "info", text: fi.sum.fragile.length + " faits encore fragiles : ils reviennent d’eux-mêmes dans ses séries." });
      o.pct = o.total ? Math.min(100, Math.round((o.done + o.light) * 100 / o.total)) : 0;
      return o;
    }
    if (gid === "lettres") {
      var gs = x && x.gs; if (!gs || !gs.sm || !gs.sm.total) { o.lock = trackOf(sid, "lecture") === "gs" ? "Les lettres se règlent dans la fiche Expert." : "Les lettres se travaillent sur le parcours de GS : cet élève suit la lecture du CP."; return o; }
      /* la barre compte les paliers validés ; « −1 / +1 » déplace d’une étape (un groupe de lettres), par le placement manuel existant de la fiche Expert */
      var gx = window.ZooPeda.simpleGs ? window.ZooPeda.simpleGs(x.r) : null;
      o.ready = true; o.fill = Math.min(100, Math.round(gs.sm.done * 100 / gs.sm.total));
      if (gx && gx.groups.length) {
        o.groups = gx.groups; o.total = gx.groups.length; o.done = gx.groups.filter(function (G) { return G.done; }).length; o.cur = gx.cur;
        o.label = gx.cur < o.total ? gx.groups[gx.cur].label : "Terminé"; manual = !!gx.at;
      } else {
        o.total = gs.sm.total; o.done = gs.sm.done; o.cur = Math.min(o.done, o.total);
        o.label = gs.sm.item ? gs.D.stepLabel(gs.sm.item.step, gs.sm.item.comp) : "Terminé";
        o.lock = "En GS, le point de reprise se règle dans la fiche Expert (Son parcours).";
      }
    } else if (gid === "homophones") {
      /* 19 familles indépendantes : la barre compte les familles acquises ; pas de point de reprise à déplacer (le Zoo choisit la famille) */
      var Hh = window.ZooHomo; if (!Hh || !x) return o;
      var hp = Hh.progressClean(x.r.p && x.r.p.homo), hs = Hh.summary(hp, Hh.scope(window.pedaHomo, x.r.s.class_id, sid), Date.now());
      o.ready = true; o.total = hs.total; o.done = hs.ok; o.cur = Math.min(hs.ok, hs.total);
      o.label = !Hh.started(hp) ? "diagnostic à faire" : hs.due ? "révision à faire" : hs.ok >= hs.total ? "Terminé" : hs.tested + " " + (hs.tested > 1 ? "familles testées" : "famille testée") + ", " + hs.work + " à travailler";
      o.lock = "Les familles d’homophones sont indépendantes : il n’y a pas d’étape à avancer ou à reculer. Le Zoo choisit la famille à chaque passage ; le détail est dans la fiche Expert.";
    } else if (gid === "lire") {
      if (!x) return o;
      var r = x.r, order = window.ZooPeda.soundsOrder().map(function (z) { return z.id; }), lim = res ? order.indexOf(res.id) : -1;
      o.ready = true; o.total = order.length; o.done = r.nValid; o.order = order; o.r = r;
      order.forEach(function (id, i) { if (i < lim && r.placed && r.placed[id] && !r.valid[id]) o.light++; });
      o.cur = r.next ? Math.max(0, order.indexOf(r.next.id)) : o.total;
      o.label = r.next ? "son « " + sName(r.next.id) + " »" : "Terminé";
      manual = !!(window.pedaStart && window.pedaStart[sid]);
      if (trackOf(sid, "lecture") === "gs") o.lock = "Cet élève est sur le parcours des lettres.";
      if (r.blocked && r.next) o.flags.push({ t: "help", text: "Bloque sur le son « " + sName(r.next.id) + " » (beaucoup d’erreurs ou plusieurs lectures sans réussite)." });
    } else {
      if (!k) { o.lock = mathsOn() ? "" : "Maths : chargement…"; return o; }
      var all = (k.gs ? k.frise : k.steps) || [], lad = all.filter(function (st) { return k.gs ? gid === "nombres" : gid === "nombres" ? st.act === "nombres" : CALC_ACTS[st.act]; });
      if (!k.gs && gid === "calcul" && !lad.length) lad = all.filter(function (st) { return st.act === "mult"; });   /* CE1 : l’échelle du calcul est celle des tables */
      var m = (window.pedaSimple.start[sid] || {})[gid], st0 = m && (!res || m.ts >= (Number(res.ts) || 0)) ? m : null, startId = st0 ? st0.id : res ? res.id : null, at = -1, resAt = -1, lv = (k.row && k.row.lv) || {};
      manual = !!st0;
      lad.forEach(function (st, i) { if (at < 0 && startId && mKey(gid, st) === startId) at = i; if (resAt < 0 && res && mKey(gid, st) === res.id) resAt = i; });
      o.ready = true; o.total = lad.length; o.lad = lad; o.cur = -1; o.lv = lv; o.gs = !!k.gs;
      lad.forEach(function (st, i) {
        var redo = st0 && st0.again && typeof st0.again[st.key] === "number" && ((lv[st.key] || {}).ok || 0) <= st0.again[st.key];
        if (st.ok) o.done++;
        if (!st.ok && i < at && i < resAt) o.light++;
        if (o.cur < 0 && ((!st.ok && i >= at) || redo)) o.cur = i;
      });
      if (o.cur < 0) o.cur = o.total;
      o.label = o.cur < o.total ? lad[o.cur].label : "Terminé";
      var stuck = k.row && k.row.stuck;
      if (stuck && k.stuck && (gid === "nombres") === (stuck.act === "nombres")) o.flags.push({ t: "help", text: "Trois séries sans réussite : " + k.stuck + "." });
    }
    /* Débutant : au test de lecture il a répondu « je ne sais pas » et commence au premier son. Rien n’est sauté, donc rien à confirmer :
       une simple information dans la fiche, pas de signal dans le tableau (sinon chaque non-lecteur de septembre serait « À confirmer »). */
    var beginner = res && gid === "lire" && res.sure === false && Number(res.i) === 0 && Array.isArray(res.d) && res.d.indexOf("idk") >= 0;
    if (res && !manual && beginner) o.flags.push({ t: "info", text: "Réponse au test : « je ne sais pas ». Départ au début, rien n’est sauté." });
    else if (res && !manual && res.sure === false) o.flags.push({ t: "confirm", text: "Le test n’a pas pu trancher : départ à confirmer." });
    if (res && !manual && res.top) o.flags.push({ t: "top", text: "Le test est réussi jusqu’au bout : il peut sans doute aller plus loin." });
    o.res = res;
    o.pct = o.fill !== undefined ? o.fill : o.total ? Math.min(100, Math.round((o.done + o.light) * 100 / o.total)) : 0;
    return o;
  }
  function flagsOf(sid) { var out = []; shown(sid).ids.forEach(function (g) { stat(sid, g).flags.forEach(function (f) { out.push({ t: f.t, text: f.text, g: g }); }); }); return out; }
  function canMove(o, d) {
    if (o.id === "faits") return !!o.faits && o.ready && (d > 0 ? o.rank < window.ZooFaits.LEVELS.length - 1 : o.rank > 0);
    if (!o.ready || o.lock || !o.total) return false;
    return d > 0 ? o.cur < o.total - 1 : o.cur > 0;
  }
  /* « −1 / +1 » : le point de reprise bouge d’exactement une étape. Rien n’est validé, rien n’est effacé.
     Lecture : étape de départ existante (settings.start, comme après un diagnostic) ; « −1 » sur un son déjà validé = sa lecture est redonnée (exercice inséré).
     Maths : settings.simple.start[élève][apprentissage] ; « −1 » sur une étape déjà réussie = à rejouer une fois (again), la réussite reste. */
  function move(C, sid, gid, d) {
    var o = stat(sid, gid), now = Date.now(), t = o.cur + d, who = (C.allStudents.filter(function (z) { return z.id === sid; })[0] || {}).nickname || "L’élève", msg = "";
    if (!canMove(o, d) || !C.ready) return;
    if (gid === "faits") {   /* un palier de faits en plus ou en moins : rien n’est validé ni effacé ; son niveau et ses autres apprentissages ne changent pas */
      var ZF = window.ZooFaits, to = ZF.LEVELS[o.rank + d], PF = window.pedaFaits = window.pedaFaits || { gen: {}, classes: {}, students: {} };
      PF.students = PF.students || {}; PF.students[sid] = PF.students[sid] || {}; PF.students[sid].lv = to;
      msg = who + " apprend maintenant les faits jusqu’au " + ZF.LEVEL_NAMES[to] + (to === "cp" && d < 0 ? " (remédiation)" : "") + ". Son niveau et ses autres apprentissages ne changent pas.";
    } else if (gid === "lettres") {
      var G = o.groups && o.groups[t]; if (!G || !window.ZooPeda.simpleGsPlace(sid, G.id)) return;
      msg = d > 0 ? who + " reprend à l’étape " + (t + 1) + " (" + G.label + "). L’étape d’avant est passée, sans être validée."
        : who + " reprend à l’étape " + (t + 1) + " (" + G.label + ")." + (G.done ? " Elle est à refaire ; ses réussites restent enregistrées." : "");
    } else if (gid === "lire") {
      var son = o.order[t]; window.pedaStart = window.pedaStart || {};
      if (d > 0) { window.pedaStart[sid] = { son: son, ts: now }; msg = who + " reprend au son « " + sName(son) + " ». Le son d’avant est passé, sans être validé."; }
      else if (o.r.valid[son]) {
        if (!window.ZooPeda.simpleReplay(o.r, son)) { say("Impossible : " + who + " a déjà trois exercices donnés, ou ce son n’a pas de lecture.", true); return; }
        msg = who + " va relire le son « " + sName(son) + " ». Sa réussite reste enregistrée.";
      } else { window.pedaStart[sid] = { son: son, ts: now }; msg = who + " reprend au son « " + sName(son) + " »."; }
    } else {
      var st = o.lad[t], rec = { id: mKey(gid, st), ts: now }, P = window.pedaSimple;
      if (o.gs && d < 0 && st.ok) { say("« " + st.label + " » est déjà validée. Pour la faire rejouer, donnez-la en exercice dans la fiche Expert.", true); return; }
      if (d < 0 && st.ok) { rec.again = {}; rec.again[st.key] = Math.max(1, (o.lv[st.key] || {}).ok || 1); }
      P.start[sid] = P.start[sid] || {}; P.start[sid][gid] = rec;
      msg = d > 0 ? who + " reprend à « " + st.label + " ». L’étape d’avant est passée, sans être validée." : rec.again ? who + " va rejouer « " + st.label + " ». Sa réussite reste enregistrée." : who + " reprend à « " + st.label + " ».";
    }
    C.queueSave("simpleSave");
    try { recalc(C); } catch (e) { }
    render(); say("✓ " + msg);
  }
  /* « C’est bon » : l’enseignant confirme le départ trouvé par le test (le signal disparaît, rien d’autre ne change) */
  function confirmStart(C, sid, gid) {
    var res = placeRes(sid, gid); if (!res || !C.ready) return;
    if (gid === "lire") { window.pedaStart = window.pedaStart || {}; window.pedaStart[sid] = { son: res.id, ts: Date.now() }; }
    else { var P = window.pedaSimple; P.start[sid] = P.start[sid] || {}; P.start[sid][gid] = { id: res.id, ts: Date.now() }; }
    C.queueSave("simpleSave"); try { recalc(C); } catch (e) { } render(); say("✓ Départ confirmé.");
  }
  function bar(o, cls) {
    var b = el("span", "sm-bar " + cls), l = el("span", "sm-bar-light"), f = el("span", "sm-bar-fill");
    l.style.width = o.pct + "%"; f.style.width = (o.fill !== undefined ? o.fill : o.total ? Math.min(100, Math.round(o.done * 100 / o.total)) : 0) + "%";
    b.append(l, f); b.setAttribute("aria-hidden", "true"); return b;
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
    else if (S.view === "kid" && S.kid && kids(C).some(function (k) { return k.id === S.kid; })) { ensure(C); kidView(C, body); }
    else { S.view = "list"; ensure(C); listView(C, body); }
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
    var loaded = !D.busy && D.key === dataKey(C);   /* un élève déjà réglé en mode Expert a ses apprentissages (ceux de son parcours) : pas de rappel pour lui */
    var none = ks.filter(function (s) { return !Object.keys(goalsOf(s.id)).length && (!loaded || !shown(s.id).ids.length); });
    if (none.length && loaded) {
      var b = el("div", "sm-card sm-note");
      b.append(el("p", null, none.length === ks.length ? "Vos élèves n’ont pas encore d’apprentissage." : none.length + " " + C.pl(none.length, "élève n’a", "élèves n’ont") + " pas encore d’apprentissage."));
      b.append(btn("sm-secondary", none.length > 1 ? "Choisir pour eux" : "Choisir", function () { startEdit(C, none.map(function (s) { return s.id; })); }));
      body.append(b);
    }
    var wrap = el("div", "sm-card sm-tablewrap"), tb = el("table", "sm-table"), thead = el("thead"), tr = el("tr");
    var th0 = el("th", null, "Élève"); th0.scope = "col"; tr.append(th0);
    /* colonnes « Homophones » et « Faits » seulement si un élève de la liste a cet apprentissage */
    var COLS = GOALS.filter(function (G) { return !(G.opt || G.id === "homophones") || ks.some(function (z) { return shown(z.id).ids.indexOf(G.id) >= 0; }); });
    tb.setAttribute("data-cols", String(COLS.length));
    COLS.forEach(function (G) { var th = el("th", null, G.short); th.scope = "col"; th.title = G.name; tr.append(th); });
    thead.append(tr); tb.append(thead);
    var tbody = el("tbody");
    var anyFlag = false;
    ks.slice().sort(function (a, b) { return String(a.nickname).localeCompare(String(b.nickname), "fr"); }).forEach(function (st) {
      var r = el("tr"), td = el("th"), sh = shown(st.id), fl = flagsOf(st.id).filter(function (f) { return f.t !== "top" && f.t !== "info"; }); td.scope = "row";
      var nb = btn("sm-name", null, function () { openKid(st.id); });
      nb.append(avatar(st), el("span", "sm-nick", st.nickname), el("span", "sm-lv", levelName(levelOf(st.id))));
      if (fl.length) { anyFlag = true; var w = el("span", "sm-flag", fl[0].t === "help" ? "À aider" : "À confirmer"); w.title = fl.map(function (f) { return f.text; }).join("\n"); nb.append(w); }
      nb.setAttribute("aria-label", st.nickname + ", " + levelName(levelOf(st.id)) + (fl.length ? ", " + (fl[0].t === "help" ? "à aider" : "départ à confirmer") : "") + " : ouvrir sa fiche");
      td.append(nb); r.append(td);
      COLS.forEach(function (G) {
        var c = el("td");
        if (sh.ids.indexOf(G.id) >= 0) {
          var o = stat(st.id, G.id);
          if (o.ready && o.total) { var pc = el("span", "sm-pct", o.pct + "%"); c.append(pc, bar(o, "sm-g-" + G.id)); c.title = G.name + " : " + o.done + " sur " + o.total + (o.light ? " (+ " + o.light + " passées par le test)" : "") + " · " + o.label; pc.setAttribute("aria-label", G.short + " " + o.pct + " %"); }
          else { var d = el("span", "sm-dot sm-g-" + G.id); d.title = G.name + " : attribué"; d.append(el("span", "sr-only", "attribué")); c.append(d); }
        } else { var x = el("span", "sm-none", "—"); x.setAttribute("aria-label", "non attribué"); c.append(x); }
        r.append(c);
      });
      r.onclick = function (e) { if (!e.target.closest("button")) openKid(st.id); };
      tbody.append(r);
    });
    if (anyFlag) { var lg = el("p", "sm-legend"); lg.append(el("span", "sm-legend-dot"), document.createTextNode("À aider ou à confirmer : touchez l’élève pour voir pourquoi.")); body.append(lg); }
    if (D.err) body.append(el("p", "sm-hint sm-err", D.err));
    tb.append(tbody); wrap.append(tb); body.append(wrap);
    body.append(el("p", "sm-hint", "Une vue d’ensemble. Touchez un élève pour voir son parcours."));
    body.append(freshRow(C));
  }
  function openKid(sid) { S.kid = sid; S.web = false; S.plus = false; go("kid"); }

  /* ----- Fiche d’un élève (lot 3) ----- */
  function kidView(C, body) {
    var st = kids(C).filter(function (k) { return k.id === S.kid; })[0], sid = st.id, sh = shown(sid), lv = levelOf(sid);
    var back = btn("sm-back", "‹ Retour au pilotage", function () { go("list"); }); body.append(back);
    var hd = el("div", "sm-kid-head"), av = avatar(st); av.className += " sm-ava-big";
    var tx = el("div", "sm-kid-id"), h = el("h2", null, st.nickname); h.tabIndex = -1;
    tx.append(h, el("p", "sm-sub", levelName(lv) + " · " + (sh.ids.length ? sh.ids.length + " " + C.pl(sh.ids.length, "apprentissage", "apprentissages") : "aucun apprentissage")));
    hd.append(av, tx); body.append(hd);
    var bar2 = el("div", "sm-kid-bar"), ttl = el("h3", null, "Apprentissages"), tools = el("div", "sm-actions");
    var wb = btn("sm-qr sm-web-btn" + (S.web ? " on" : ""), "🕸️", function () { S.web = !S.web; S.plus = false; render(); }); wb.title = "Profil de compétences"; wb.setAttribute("aria-label", "Profil de compétences"); wb.setAttribute("aria-pressed", S.web ? "true" : "false");
    var free = GOALS.filter(function (G) { return sh.ids.indexOf(G.id) < 0 && G.levels.indexOf(lv) >= 0 && (G.dom !== "math" || mathsOn()); });
    var pb = btn("sm-qr sm-plus-btn" + (S.plus ? " on" : ""), "+", function () { S.plus = !S.plus; S.web = false; render(); }); pb.title = "Ajouter un apprentissage"; pb.setAttribute("aria-label", "Ajouter un apprentissage"); pb.disabled = !free.length;
    tools.append(wb, pb); bar2.append(ttl, tools); body.append(bar2);
    if (S.plus && free.length) {
      var pc = el("div", "sm-card sm-plus"); pc.append(el("p", "sm-plus-t", "Ajouter pour " + st.nickname + " :"));
      free.forEach(function (G) {
        var b = btn("sm-secondary sm-plus-g", G.ico + " " + G.name, function () {
          if (!C.ready) { say("Vos réglages n’ont pas pu être chargés : rechargez la page.", true); return; }
          var picked = {}; sh.ids.forEach(function (id) { picked[id] = true; }); picked[G.id] = true;
          assign(sid, lv, picked); S.plus = false; C.queueSave("simpleSave"); try { recalc(C); } catch (e) { } render();
          say("✓ « " + G.name + " » ajouté. Les autres apprentissages ne changent pas.");
        });
        pc.append(b);
      });
      body.append(pc);
    }
    if (S.web) body.append(webCard(C, sid, sh));
    if (!sh.ids.length) {
      var e0 = el("div", "sm-card sm-note"); e0.append(el("p", null, st.nickname + " n’a pas encore d’apprentissage."), btn("sm-secondary", "Choisir", function () { startEdit(C, [sid]); })); body.append(e0);
    } else {
      var card = el("div", "sm-card sm-goalrows");
      sh.ids.forEach(function (gid) {
        var o = stat(sid, gid), G = o.G, row = el("div", "sm-grow"), main = el("div", "sm-grow-main"), top = el("div", "sm-grow-top");
        top.append(el("strong", null, G.short), el("span", "sm-grow-pct", o.ready && o.total ? o.pct + " %" : "—"));
        main.append(top, bar(o, "sm-g-" + gid));
        main.append(el("span", "sm-grow-step", !o.ready ? (D.busy ? "Chargement…" : o.lock || "Pas encore de résultat") : o.cur >= o.total ? "Parcours terminé 🎉" : "Étape " + (o.cur + 1) + " sur " + o.total + " · " + o.label));
        if (o.light) main.append(el("span", "sm-grow-light", o.light + " " + C.pl(o.light, "étape passée", "étapes passées") + " par le test (teinte claire)"));
        row.append(main);
        var mv = el("div", "sm-move");
        [-1, 1].forEach(function (d) {
          var b = btn("sm-mv" + (d > 0 ? " plus" : ""), d > 0 ? "+1" : "−1", function () { move(C, sid, gid, d); }), ok = canMove(o, d);
          b.disabled = !ok; b.setAttribute("aria-label", G.short + " : " + (d > 0 ? "avancer" : "reculer") + " d’une étape");
          b.title = ok ? (d > 0 ? "Avancer d’une étape" : "Reculer d’une étape") : o.lock || (!o.ready ? "Pas encore de résultat" : d > 0 ? "Dernière étape du parcours" : "Première étape du parcours");
          mv.append(b);
        });
        row.append(mv); card.append(row);
        if (o.lock && o.ready) card.append(el("p", "sm-grow-note", o.lock));
        /* « Calculer » sans « Compter » : la mission de maths de l’élève passe quand même par les nombres (une seule mission par matière) : on le dit */
        if (gid === "calcul" && o.ready && !goalsOf(sid).nombres && Object.keys(goalsOf(sid)).length) card.append(el("p", "sm-grow-note sm-note-nb", "Sa mission de maths passe aussi par les nombres. Pour les suivre ici, ajoutez « Découvrir les nombres » avec « + »."));
        if (gid === "faits" && o.faits) {   /* bilan du positionnement et décision (maintenir / monter / descendre), puis rappel de la portée */
          var fb = window.ZooFaitsTeacher.decision(sid, st.class_id, (D.map[sid] && D.map[sid].progress) || {}, true, function () { C.queueSave("simpleSave"); render(); say("✓ Enregistré. Son niveau et ses autres apprentissages ne changent pas."); });
          if (fb) card.append(fb);
          else if (o.faits.going) card.append(el("p", "sm-grow-note", "🧭 Positionnement commencé, pas encore terminé."));
          else if (o.faits.redo || (o.faits.mode === "simple" && !o.faits.sum.started)) card.append(el("p", "sm-grow-note", "🧭 " + st.nickname + " commencera par un petit positionnement (3 minutes, sans aide ni récompense)."));
          card.append(el("p", "sm-grow-note", "« −1 / +1 » change le palier des faits (CP à 6e), pas son niveau."));
        }
        o.flags.forEach(function (f) {
          if (gid === "faits" && f.t === "confirm") return;   /* la décision est juste au-dessus */
          var n = el("p", "sm-grow-flag sm-f-" + f.t, (f.t === "help" ? "🟠 " : f.t === "top" ? "⭐ " : f.t === "info" ? "ℹ️ " : "🟠 ") + f.text);
          if (f.t !== "help" && f.t !== "info") n.append(document.createTextNode(" "), btn("sm-link", "C’est bon", function () { confirmStart(C, sid, gid); }));
          card.append(n);
        });
      });
      body.append(card);
      body.append(el("p", "sm-hint", "Ajustez le point de départ de " + st.nickname + " sans modifier ses réussites."));
      if (sh.derived) body.append(el("p", "sm-hint", "Ces apprentissages viennent de son parcours réglé en mode Expert."));
      body.append(freshRow(C));
    }
    body.append(el("h3", "sm-h3", "Encourager " + st.nickname));
    var gifts = el("div", "sm-gifts");
    [["coins", "🪙", "+1 pièce d’or", "teacher_give_coins"], ["credits", "🎮", "+1 partie", "teacher_give_credits"]].forEach(function (K) {
      var n = (S.gifts[sid] || {})[K[0]] || 0, b = btn("sm-gift", null, null), t = el("span", "sm-gift-t");
      t.append(el("strong", null, K[2]), el("span", "sm-gift-sub", n ? "✓ " + n + " " + C.pl(n, "offerte", "offertes") + " à l’instant" : "Offrir"));
      b.append(el("span", "sm-gift-ico", K[1]), t);
      b.onclick = function () {
        if (b.disabled) return; b.disabled = true;
        Promise.resolve(C.client.rpc(K[3], { p_student: sid, p_amount: 1 })).then(function (r) {
          if (r && r.error) { b.disabled = false; say(C.errorText(r.error), true); return; }
          S.gifts[sid] = S.gifts[sid] || {}; S.gifts[sid][K[0]] = n + 1; render(); say("✓ " + K[2] + " pour " + st.nickname + ".");
        }, function (e) { b.disabled = false; say(C.errorText(e), true); });
      };
      gifts.append(b);
    });
    body.append(gifts);
    var more = el("div", "sm-kid-more");
    more.append(btn("sm-link", "Changer son niveau ou ses apprentissages", function () { startEdit(C, [sid]); }));
    more.append(btn("sm-link", "Sa carte de connexion (QR code)", function (e) { C.printLoginCards(null, "simpleMsg", e.currentTarget, false, [sid]); }));
    more.append(btn("sm-link", "Tout le détail : fiche du mode Expert", function () { setMode("expert"); try { C.showTab("pedagogie"); if (window.ZooPeda.pick && st.class_id) window.ZooPeda.pick(st.class_id); setTimeout(function () { try { window.ZooPeda.openDetail(sid); } catch (e) { } }, 900); } catch (e) { } }));
    body.append(more);
  }
  /* Profil de compétences : les toiles existantes (mêmes axes, mêmes repères), limitées aux apprentissages affichés */
  function webCard(C, sid, sh) {
    var card = el("div", "sm-card sm-web"), x = D.rows[sid], k = D.calc && D.calc[sid], now = Date.now(), parts = [], P = window.ZooPeda;
    function has(g) { return sh.ids.indexOf(g) >= 0; }
    try {
      if (x && has("lettres") && trackOf(sid, "lecture") === "gs") parts.push(["🔤 Lettres", P.gsAxes(x.r, now).list]);
      if (x && has("lire") && trackOf(sid, "lecture") !== "gs") parts.push(["📖 Lecture", P.axes(x.r, now).list]);
      if (k && !k.gs && (has("nombres") || has("calcul"))) parts.push(["➕ Maths", (k.axes || []).filter(function (a) { if (!a.step) return true; var nb = /cout|Nombres/.test(a.name); return nb ? has("nombres") : has("calcul"); })]);
    } catch (e) { if (window.console) console.warn("Mode Simple : profil", e); }
    parts = parts.filter(function (p) { return p[1] && p[1].length; });
    if (!parts.length) { card.append(el("p", null, "Pas encore assez de résultats pour dessiner le profil.")); return card; }
    parts.forEach(function (p) {
      var sec = el("div", "sm-web-part"); sec.append(el("h4", null, p[0]));
      var meas = p[1].filter(function (a) { return !a.off; });
      if (meas.length >= 3) { try { sec.append(P.svgWeb(meas)); } catch (e) { } }
      var ul = el("ul", "sm-web-list");
      meas.forEach(function (a) { var li = el("li"); li.append(el("strong", null, a.name), document.createTextNode(" : " + (a.v === null || a.v === undefined ? (a.txt || "pas encore mesuré") : a.v + " % de l’attendu" + (a.txt ? " · " + a.txt : "")))); if (a.tip) li.title = a.tip; ul.append(li); });
      sec.append(ul); card.append(sec);
    });
    card.append(el("p", "sm-hint", "100 % = ce qui est attendu à cette date."));
    return card;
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
        if (!ok) b.append(el("span", "sm-goal-why", LEVEL_IDS.indexOf(W.level) < LEVEL_IDS.indexOf(G.levels[0]) ? "À partir du " + levelName(G.levels[0]) : "Jusqu’au " + levelName(G.levels[G.levels.length - 1])));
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

  window.ZooSimple = { GOALS: GOALS, LEVELS: LEVELS, clean: clean, out: out, uiClean: uiClean, uiOut: uiOut, sync: sync, off: off, render: render, setMode: setMode, modeOf: function () { return modeOf(ctx()); }, assign: assign, levelOf: levelOf, goalsOf: goalsOf, stat: stat, shown: shown };
})();
