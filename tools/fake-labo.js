/* Faux client Supabase du LABO DE CALCUL (aucun appel réseau). Reproduit les règles de supabase/migrations/20261112_labo_calcul.sql :
   autorisation, interrupteur, tours idempotents, pièces de test calculées côté « serveur », plafond de 10 séries récompensées par jour.
   Monnaie commune : activée par défaut (?shared=0 la coupe → pièces de test). Options d'URL : ?who=ok (élève autorisé, défaut) | refuse (élève non autorisé) | none (pas de jeton) ; ?off=1 (interrupteur serveur coupé) ;
   ?role=admin (défaut) | teacher (autorisé) | refuse (enseignant non autorisé) | out (non connecté) ; ?lost=1 (la 1re série est enregistrée mais la réponse se perd) ; ?nopin=1 (l'enseignant interdit le changement de code) ; ?wheel=1 (une roue à tourner) ; ?slice=6 (la roue tombe sur la case 6) ; ?egg=addition:a7 (retire la réussite de cette étape) ; ?order=1 (ordre n3, n1, n2, n4) ; ?seed=gap (trou dans l'ordre + réussite hors périmètre) ; ?all=1 (toutes les étapes ouvertes et réussies, pour tester les aides) ; ?req=1 (une demande d'enseignant en attente chez l'admin) ; ?asked=1 (l'enseignant a déjà demandé) ; ?fail=1 (le rangement d'une série échoue une fois).
   Tables de multiplication (15/12/2026) : ?ce1=1 (élève en CE1 : nombres et tables), &tables=2_5_10 (tables choisies par l'enseignant, 0 = aucune),
   &multdonne=x2c (exercice de multiplication donné à l'élève), &scene=4 (scène du puzzle réservée par l'enseignant), &multmem=demo (mémoire des tables déjà remplie).
   La mémoire est dans window.__lab.doc.mult (progression du Zoo de l'élève, sauvegardée par student_save_progress_v2 : contrôle de version, 100 Ko,
   Mode Maison = copie d'entraînement) ; pannes : __lab.saveFail = n (réseau coupé n fois), __lab.saveLost = n (progression enregistrée, réponse perdue), __lab.saveConflict = n (un autre appareil a sauvegardé entre-temps) ; __lab.homeAtSave = n (la classe passe en mode Maison juste avant la sauvegarde : rangée à part, sans erreur) ;
   __lab.teacherExtra = réglages enseignant ajoutés ; window.__labSeed(lab) est appelé avant le démarrage de la page (états sur mesure des tests).
   Expose window.__lab (journal des appels, état). */
(function () {
  var q = location.search, opt = function (k, d) { var m = new RegExp("[?&]" + k + "=(\\w+)").exec(q); return m ? m[1] : d; };
  var who = opt("who", "ok"), role = opt("role", "admin");
  var lab = window.__lab = {
    calls: [], enabled: !/[?&]off=1/.test(q), failOnce: /[?&]fail=1/.test(q), lostOnce: /[?&]lost=1/.test(q),
    realWallet: { coins: 13, credits: 20 }, pending: 0, version: 5, shared: !/[?&]shared=0/.test(q),   /* « vrais » soldes de lecture : ne doivent JAMAIS bouger */
    me: { coins: 0, credits: 0, levels: /[?&]all=1/.test(q) ? (function () { var o = {}; ["nombres:n1","nombres:n2","nombres:n3","nombres:d20","nombres:d30","nombres:d40","nombres:d50","nombres:n4","nombres:n5","nombres:n6","nombres:n7","nombres:n8","nombres:n9","nombres:n10","nombres:n11","addition:a1","addition:a2","addition:a3","addition:a4","addition:a5","addition:a6","addition:a7","addition:a8","soustraction:s1","soustraction:s2","soustraction:s3","soustraction:s4","soustraction:s5"].forEach(function (k) { o[k] = { r: 3, ok: 2 }; }); return o; })() : {}, hist: [], nums: {}, calcs: {} }, rounds: {}, ops: {}, rewardedToday: 0,
    settings: /[?&]all=1/.test(q) ? { levels: { nombres: ["n1","n2","n3","d20","d30","d40","d50","n4","n5","n6","n7","n8","n9","n10","n11"], addition: ["a1","a2","a3","a4","a5","a6","a7","a8"], soustraction: ["s1","s2","s3","s4","s5"] } } : {}, enabledSwitch: true,
    access: [{ id: "x1", kind: "teacher", subject_id: "t1", scope: "self_and_students", note: "moi", label: "Enseignant de test" }],
    teachers: [{ id: "t1", label: "Enseignant de test" }, { id: "t2", label: "Autre enseignant" }],
    students: [{ id: "s1", label: "lea", class_name: "CP-A" }, { id: "s2", label: "leo", class_name: "CP-A" }],
    requests: /[?&]req=1/.test(q) ? [{ teacher_id: "t2", label: "Autre enseignant", requested_at: "2026-10-23T09:00:00Z" }] : [], myRequested: /[?&]asked=1/.test(q)
  };
  lab.assignments = /[?&]traverseeDonnee=1/.test(q) ? { s1: { activity: "echecs", level: "traversee", assigned_at: "2026-11-21T07:00:00Z", done: false } } : /[?&]assignment=1/.test(q) ? { s1: { activity: "soustraction", level: "s0", assigned_at: "2026-11-21T07:00:00Z", done: false } } : {};
  if (/[?&]seed=gap/.test(q)) {   /* trou dans l'ordre + réussite hors périmètre (étape désactivée) */
    lab.me.levels = { "nombres:n1": { r: 2, ok: 2, q: 20, c: 19 }, "nombres:n2": { r: 1, ok: 1, q: 10, c: 9 }, "nombres:n4": { r: 1, ok: 1, q: 10, c: 9 }, "addition:a7": { r: 1, ok: 1, q: 10, c: 9 } };
    lab.settings = { levels: { nombres: ["n1", "n2", "n3", "n4"], addition: ["a1", "a2"], soustraction: ["s1"] } };
  }
  if (/[?&]order=1/.test(q)) {   /* ordre voulu par l'enseignant : 17–20, 0–10, 11–16 */
    lab.me.levels = { "nombres:n1": { r: 1, ok: 1, q: 10, c: 9 }, "nombres:n2": { r: 1, ok: 1, q: 10, c: 9 }, "nombres:n3": { r: 1, ok: 1, q: 10, c: 9 } };
    lab.settings = { levels: { nombres: ["n3", "n1", "n2", "n4"], addition: ["a1", "a2"], soustraction: ["s1"] } };
  }
  if (/[?&]egg=([a-z]+:[a-z0-9]+)/.test(q)) delete lab.me.levels[RegExp.$1];   /* ?all=1&egg=addition:a7 : toutes réussies sauf celle-ci (œuf à faire éclore) */
  function earnedWheels() { var n = lab.me.gsw || 0; for (var k in lab.me.levels) { var o = lab.me.levels[k].ok || 0; n += o >= 2 ? 2 : o >= 1 ? 1 : 0; } return n; }
  /* Parcours GS du calcul (migration 20261209) : ?gs=1 (élève en GS) ; ?gs=aide (aide activée sur le 1er palier) ; ?gs=r3 (les paliers 1–3 et 1–5 validés) ; ?gs=fin (tout validé) ; ?gsrit=1 (comptine déjà vue) */
  lab.gsMode = opt("gs", ""); lab.me.gs = {}; lab.me.gsh = []; lab.me.gsw = 0; if (/[?&]gsrit=1/.test(q) || (lab.gsMode && lab.gsMode !== "1")) lab.me.gsr = "2026-11-20T08:00:00+00";
  if (lab.gsMode && window.ZooGSData) {
    var GD = window.ZooGSData, gp = GD.calcPath(GD.calcConfig(null));
    if (lab.gsMode === "aide") lab.me.gs[gp[0].step.key] = { r: 2, q: 20, c: 10, ok: 0, ko: 2, aid: true };
    gp.forEach(function (x) { if (lab.gsMode === "fin" || (lab.gsMode === "r3" && x.step.range < 3)) lab.me.gs[x.step.key] = { r: 2, q: 20, c: 19, n: 2, ok: 0, ko: 0, aid: false, val: "2026-11-20T08:00:00+00" }; });
  }
  function gsRich(i) {
    var GD = window.ZooGSData, gp = GD.calcPath(GD.calcConfig(null)), gs = {}, gsh = [], hist = [], d = function (k) { return new Date(Date.now() - k * 864e5).toISOString().slice(0, 19) + "+00"; };
    if (i === 2) return {};
    gp.slice(0, i === 0 ? 9 : 2).forEach(function (x, k) { gs[x.step.key] = { r: 2, q: 20, c: 18, h: 1, n: 2, ok: 0, ko: 0, aid: false, val: d(10 - k) }; gsh.push({ t: d(10 - k), k: x.step.key, c: 9, n: 10, ok: true, aid: false }); });
    var cur = gp[i === 0 ? 9 : 2].step.key; gs[cur] = i === 1 ? { r: 2, q: 20, c: 8, ok: 0, ko: 2, aid: true } : { r: 1, q: 10, c: 9, n: 1, ok: 1, ko: 0, aid: false };
    gsh.push({ t: d(1), k: cur, c: i === 1 ? 4 : 9, n: 10, ok: i !== 1, aid: false }); if (i === 1) gsh.push({ t: d(0), k: cur, c: 4, n: 10, ok: false, aid: false });
    gsh.forEach(function (x) { hist.push({ t: x.t, k: "gs:" + x.k, c: x.c, n: x.n, ok: x.ok }); });
    return { gs: gs, gsh: gsh, hist: hist.slice(-30), gsw: 5, gsr: d(12) };
  }
  /* Parcours CE1 du calcul (docs/parcours-ce1) : ?ce1=1 (élève en CE1) ; ?ce1=rev (révision « jusqu'à 99 » déjà réussie au CP) ; ?ce1=c3 (révision + centaines + 100–199 + 200–299 réussies) */
  lab.ce1Mode = opt("ce1", "");
  if (lab.ce1Mode && lab.ce1Mode !== "1") ["n10"].concat(lab.ce1Mode === "c6" ? ["c100", "c1", "c2", "c3", "c4", "c5"] : lab.ce1Mode === "c3" ? ["c100", "c1", "c2"] : []).forEach(function (id) { lab.me.levels["nombres:" + id] = { r: 2, q: 20, c: 18, ok: 2 }; });
  function myProg() { return { levels: lab.me.levels, hist: lab.me.hist, nums: lab.me.nums, calcs: lab.me.calcs, gs: lab.me.gs, gsh: lab.me.gsh, gsw: lab.me.gsw, gsr: lab.me.gsr }; }
  lab.mode = opt("maison", "") === "1" ? "home" : opt("maison", "") === "0" ? "class" : "legacy"; lab.practice = null;
  /* Mode hors classe (migrations 20261225 et 20261226) : ?maison=1&hors=1 (window.__lab.out modifiable), ou ?classe=c1 :
     le mode vient des réglages de la classe faits dans Ma classe (tools/fake-mode.js, horloge FauxMode.setNow) */
  lab.out = opt("hors", "") === "1"; lab.klass = opt("classe", "") || null; lab.refused = 0;
  if (lab.klass && window.FauxMode) {
    Object.defineProperty(lab, "mode", { get: function () { return window.FauxMode.info(lab.klass).mode; }, set: function () {} });
    Object.defineProperty(lab, "out", { get: function () { return !!window.FauxMode.info(lab.klass).out; }, set: function () {} });
  }
  function homeProg() { var p = lab.practice; return { levels: p.levels, hist: p.hist, nums: p.nums, calcs: p.calcs, gs: p.gs, gsh: p.gsh, gsw: lab.me.gsw, gsr: p.gsr }; }
  function pgNow() { return new Date().toISOString().slice(0, 19) + "+00"; }
  function pgAt(ms) { return new Date(ms).toISOString().slice(0, 19) + "+00"; }
  /* le reste de la progression du Zoo de l'élève (lecture, présence) : doit revenir tel quel après une sauvegarde de la mémoire des tables */
  lab.doc = { avatar: "🦊", results: [{ sid: "l", lv: 1, mclm: 22 }], listen: { done: ["voy"] }, liveAge: 1200, liveAct: "lecture" };
  lab.saves = 0; lab.saveFail = 0; lab.saveLost = 0; lab.saveConflict = 0; lab.walletDrift = 0; lab.practiceDoc = null; lab.teacherExtra = {}; lab.clock = 0;
  if (opt("multmem", "") === "demo") {   /* tables de 1, 2, 5 et 10 sues ; quelques calculs vus, un calcul redevenu fragile */
    lab.doc.mult = { v: 1, f: {}, sc: null, done: [], gd: 0 };
    [1, 2, 5, 10].forEach(function (t) { for (var k = 1; k <= 12; k++) { var a = Math.min(t, k), b = Math.max(t, k); lab.doc.mult.f[a + "x" + b] = [2, a === b ? 1 : 3, 0, 4, 0, 20800]; } });
    lab.doc.mult.f["3x4"] = [1, 1, 0, 2, 1, 20800]; lab.doc.mult.f["3x3"] = [1, 1, 0, 1, 0, 20800]; lab.doc.mult.f["2x7"] = [3, 3, 1, 6, 2, 20801];
  }
  /* Copie de public.lab__gs_round : règle des séries d'affilée, aide, une roue par série réussie, pas de pièce */
  function gsRound(a) {
    var lvl = a.p_level, s = a.p_stats || {}, now = pgNow();
    lab.rounds[a.p_round] = 0;
    if (lvl === "rituel") { lab.me.gsr = now; return mix({ inserted: true, coins: 0, success: false, rituel: now }); }
    var comp = lvl.split("-")[0];
    if (["chiffres", "ordre", "denombre", "compare", "collec"].indexOf(comp) < 0 || !/^[a-z]+-[a-z0-9-]{1,14}$/.test(lvl)) { delete lab.rounds[a.p_round]; throw { message: "Données invalides" }; }
    var c = ((lab.gsCfg || {}).calcul || {})[comp] || {}, pass = c.seuil >= 50 && c.seuil <= 100 ? c.seuil : 80, need = c.series >= 1 && c.series <= 4 ? c.series : 2;
    var st = {}; st[lvl] = lab.me.gs[lvl]; var res = window.ZooGSData.calcRecord(st, lvl, { seuil: pass, series: need }, a.p_correct, a.p_total, s.aid === true, now, s.helps || 0);
    lab.me.gs[lvl] = st[lvl]; if (!st[lvl].val) delete st[lvl].val;
    lab.me.gsh.push({ t: now, k: lvl, c: a.p_correct, n: a.p_total, ok: res.ok, aid: res.aid, th: pass }); lab.me.gsh = lab.me.gsh.slice(-60);
    lab.me.hist.push({ t: now, k: "gs:" + lvl, c: a.p_correct, n: a.p_total, ok: res.ok });
    if (res.ok) lab.me.gsw++;
    return mix({ inserted: true, coins: 0, success: res.ok, validated: res.validated, gs: lab.me.gs[lvl], wheels: wheelsLeft() });
  }   /* une roue à la 1re étoile, une à la 2e (migration 20261129) */
  function wheelsLeft() { return Math.max(0, earnedWheels() - lab.wheelsUsed); }
  /* window.__labFixture = { me, settings, teacher, assignments } (posé avant le chargement) : état de départ d’un élève fictif, pour comparer
     la page de l’élève au simulateur de la fiche (tools/test_parcours_universel.js) ; teacher = réglages de l’enseignant reçus par l’élève */
  var fx = window.__labFixture;
  if (fx) { Object.keys(fx.me || {}).forEach(function (k) { lab.me[k] = fx.me[k]; }); if (fx.settings) lab.settings = fx.settings; if (fx.assignments) lab.assignments = fx.assignments; lab.teacherFx = fx.teacher || null; if (fx.sid) lab.sid = fx.sid; if (fx.cid) lab.cid = fx.cid; if (fx.nickname) lab.nick = fx.nickname; }   /* sid, cid : identité de l’élève fictif (recette de bout en bout) */
  lab.wheelsUsed = earnedWheels() - (/[?&]wheel=1/.test(q) ? 1 : 0);   /* roues déjà gagnées au chargement = considérées comme utilisées (comme la migration) ; ?wheel=1 : une roue à tourner */
  if (/[?&]slice=(\d)/.test(q)) lab.nextSlice = +RegExp.$1;
  function err(m) { return { message: m, code: "42501" }; }
  function studentAllowed() { return lab.enabled && who === "ok"; }
  function teacherAllowed() { return lab.enabled && (role === "admin" || role === "teacher"); }
  function needStudent() { if (!studentAllowed()) throw err("Accès refusé"); }
  function needTeacher() { if (!teacherAllowed()) throw err("Accès refusé"); }
  function needAdmin() { if (role !== "admin") throw err("Accès refusé"); }
  function st() { return { test_coins: lab.me.coins, test_credits: lab.me.credits }; }
  function mix(o) { var r = st(); for (var k in o) r[k] = o[k]; return r; }

  var api = {
    lab_my_access: function (a) {
      if (a && a.p_token) return { allowed: studentAllowed(), role: "student" };
      var al = teacherAllowed(); if (role === "refuse" && lab.enabled) return { allowed: false, role: "teacher", requestable: true, requested: lab.myRequested };
      return { allowed: al, role: role === "admin" ? "admin" : "teacher", requestable: false, requested: false };
    },
    lab_student_assignment: function () { needStudent(); return lab.assignments.s1 ? Object.assign({}, lab.assignments.s1) : null; },
    lab_teacher_assignments: function () { needTeacher(); return lab.assignments; },
    lab_teacher_assign: function (a) {
      needTeacher();
      if (["s1", "s2"].indexOf(a.p_student) < 0) throw err("Élève hors de votre classe");
      if (!a.p_activity && !a.p_level) { delete lab.assignments[a.p_student]; return null; }
      /* mêmes listes que le serveur (migration 20261229) ; ?sansmigration=1 = serveur d’avant, qui refuse les étapes du cahier de maths */
      var okLv = { nombres: /^(n(0|1|2|3|4|5|6|7|8|9|10|11)|d(20|30|40|50))$/, soustraction: /^(s[0-5]|sp(20|30|40|50|60|70|80|90)|sc30)$/, echecs: /^traversee$/,
        addition: /[?&]sansmigration=1/.test(q) ? /^(a[0-8]|ad10|ap(20|30|40|50|60|70|80|90)|ac30)$/ : /^(a[0-8]|ad10|ap(20|30|40|50|60|70|80|90)|ac30|q[cv](5|10|16|20|29|39|49|59|69|79|89|99)|qd(29|39|49|59|69|79|89|99))$/ }[a.p_activity];
      if (!okLv || !okLv.test(String(a.p_level))) throw err("Exercice inconnu");
      (lab.assignLog = lab.assignLog || []).push({ student: a.p_student, activity: a.p_activity, level: a.p_level });
      return lab.assignments[a.p_student] = { activity: a.p_activity, level: a.p_level, assigned_at: new Date().toISOString(), done: false };
    },
    lab_student_time: function (a) { needStudent(); lab.secs = (lab.secs || 0) + (a.p_secs || 0); return null; },   /* temps actif (09/12/2026) */
    student_here: function () { needStudent(); lab.here = (lab.here || 0) + 1; return null; },   /* présence (03/12/2026) */
    /* Mode Maison (migration 20261218) : ?maison=1 (à la maison), ?maison=0 (classe réglée, en classe) ; window.__lab.mode modifiable en cours d'essai.
       À la maison : les séries vont dans lab.practice (copie de l'officiel), ni pièce ni roue ; lab.me (officiel) ne bouge pas. */
    lab_student_state: function () { needStudent(); var h = lab.mode === "home"; return mix({ progress: h && lab.practice ? homeProg() : myProg(), settings: lab.settings, wheels: h ? 0 : wheelsLeft(), mode: lab.mode, why: h ? "frozen" : lab.mode === "class" ? "schedule" : "none" }); },
    student_mode: function () { needStudent(); if (lab.klass && window.FauxMode) return window.FauxMode.info(lab.klass); var r = { mode: lab.mode, why: lab.mode === "home" ? "frozen" : "none" }; if (lab.mode === "home") r.out = !!lab.out; return r; },
    student_out_state: function () { needStudent(); var v = window.FauxMode.out.state(window.FauxMode.out.sid("s1"), lab.klass || "c1"); if (!lab.klass) v.out = !!lab.out; return v; },
    student_out_done: function (a) { needStudent(); if (!lab.out) throw { message: "EN_CLASSE" }; return window.FauxMode.out.done(window.FauxMode.out.sid("s1"), lab.klass || "c1", a.p_id, a.p_stats); },
    student_out_play: function () { needStudent(); if (!lab.out) return { ok: false, reason: "class" }; return window.FauxMode.out.play(window.FauxMode.out.sid("s1"), lab.klass || "c1"); },
    lab_student_spin_wheel: function () {
      needStudent(); if (lab.mode === "home" || wheelsLeft() <= 0) throw { message: "Aucune roue à tourner" };
      var PLAYS = [1, 0, 2, 1, 0, 3, 1, 2], COINS = [0, 5, 0, 0, 10, 0, 0, 0];   /* mêmes 8 cases que la roue du Zoo de Lecture */
      var k = typeof lab.nextSlice === "number" ? lab.nextSlice : Math.floor(Math.random() * 8), pl = PLAYS[k], c = COINS[k]; lab.wheelsUsed++;
      if (lab.shared) { if (pl) lab.pendingCredits = Math.min((lab.pendingCredits || 0) + pl, 1000); else lab.pending = Math.min(lab.pending + c, 10000); }
      else { lab.me.coins += c; lab.me.credits = (lab.me.credits || 0) + pl; }
      return { slice: k, kind: pl ? "plays" : "coins", coins: c, plays: pl, shared: !!lab.shared, wheels: wheelsLeft(), test_coins: lab.me.coins, test_credits: lab.me.credits || 0 };
    },
    student_claim_credits: function (a) {
      needStudent(); if (lab.mode === "home") return { claimed: 0, home: true, version: lab.version };
      if (!lab.pendingCredits) return { claimed: 0, version: lab.version };
      if (a.p_version !== lab.version) throw { message: "SYNC_CONFLICT" };
      var n = lab.pendingCredits; lab.pendingCredits = 0; lab.realWallet.credits += n; lab.version++; return { claimed: n, credits: lab.realWallet.credits, version: lab.version };
    },
    student_session_profile: function () { needStudent(); return { student_id: lab.sid || "s1", class_id: lab.cid || "c1", nickname: lab.nick || (/[?&]name=(\w+)/.test(q) ? RegExp.$1 : "Léa") }; },
    student_get_progress_v2: function () { needStudent(); if (lab.progressFail > 0) { lab.progressFail--; throw { message: "Failed to fetch" }; } return { progress: Object.assign({}, lab.doc, { coins: lab.realWallet.coins, credits: lab.realWallet.credits }), version: lab.version, mode: lab.mode === "home" ? "home" : "class" }; },
    /* comme le vrai : tout le document d'un bloc, refusé si la version a changé ; à la maison, seule la copie d'entraînement est écrite (sans les clés du portefeuille) */
    student_save_progress_v2: function (a) {
      needStudent(); lab.saves++;
      if (lab.homeAtSave > 0) { lab.homeAtSave--; lab.mode = "home"; }
      if (lab.saveFail > 0) { lab.saveFail--; throw { message: "Failed to fetch" }; }
      var json = JSON.stringify(a.p_progress || null);
      if (!a.p_progress || typeof a.p_progress !== "object" || Array.isArray(a.p_progress) || json.length > 100000) throw { message: "Progression invalide" };
      if (lab.saveConflict > 0) { lab.saveConflict--; lab.version++; throw { message: "SYNC_CONFLICT" }; }
      if (a.p_version !== lab.version) throw { message: "SYNC_CONFLICT" };
      var p = JSON.parse(json);
      if (lab.mode === "home") { ["coins", "credits", "wheels", "vouchers", "arcadeUnlocked", "avatarStyle", "hi", "playLog", "evos"].forEach(function (k) { delete p[k]; }); lab.practiceDoc = p; return ++lab.version; }
      if (p.coins !== lab.realWallet.coins || p.credits !== lab.realWallet.credits) lab.walletDrift++;   /* le portefeuille ne doit jamais changer par cette voie */
      delete p.coins; delete p.credits; lab.doc = p; ++lab.version;
      if (lab.saveLost > 0) { lab.saveLost--; throw { message: "Failed to fetch" }; }   /* __lab.saveLost = n : la progression est enregistrée, mais la réponse se perd */
      return lab.version;
    },
    student_get_cub_outfit: function () { needStudent(); return localStorage.getItem("fake-cub-outfit") || "auto"; },
    student_get_teacher_settings: function () { needStudent(); if (lab.teacherFx) return lab.teacherFx; var o = opt("nopin", "0") === "1" ? { sfx: true, pinChange: false } : { sfx: true }; if (opt("parcours", "") || opt("parcourseleve", "")) { o.calcPaths = { classes: {}, students: {} }; if (opt("parcours", "")) o.calcPaths.classes.c1 = { steps: opt("parcours", "").split("_"), chess: opt("echecs", "").split(",").filter(Boolean) }; if (opt("parcourseleve", "")) o.calcPaths.students.s1 = { steps: opt("parcourseleve", "").split("_"), chess: opt("echecs", "").split(",").filter(Boolean) }; }   /* ?parcours=nombres_addition (classe), &parcourseleve=nombres (élève) */
      if (opt("contenu", "0") === "1") o.calcItems = { "nombres:n0": { nums: [4, 5] }, "addition:a0": { calcs: ["2+2", "1+3"] } };   /* ?contenu=1 : contenu modifié par l'enseignant */
      if (window.__chessContentFixture) o.calcItems = window.__chessContentFixture;
      if (lab.gsMode) o.tracks = { s1: { calcul: "gs" } }; if (lab.ce1Mode) o.tracks = { s1: { calcul: "ce1" } }; if (lab.gsCfg) o.gs = lab.gsCfg; if (opt("sansrecompense", "0") === "1") o.reward = false; if (opt("sessmax", "")) o.sessionMax = { s1: Number(opt("sessmax", "")) };   /* ?sessmax=10 : durée de session (minutes) */
      if (opt("simple", "")) { o.simple = { level: { s1: lab.ce1Mode ? "ce1" : "cp" }, goals: { s1: {} } }; opt("simple", "").split("_").forEach(function (g) { o.simple.goals.s1[g] = 1700000000000; }); if (opt("departn", "") || opt("departc", "")) { o.simple.start = { s1: {} }; if (opt("departn", "")) o.simple.start.s1.nombres = { id: opt("departn", "").replace(/_/g, "-"), ts: Date.now() };   /* GS : &departn=ordre_r2_3 = étape « ordre-r2-3 » */ if (opt("departc", "")) o.simple.start.s1.calcul = { id: opt("departc", "").replace("_", ":"), ts: Date.now() }; } }   /* modes Simple et Expert : ?simple=nombres_calcul (apprentissages attribués), &departn=d20, &departc=addition_a3 (départs posés par l'enseignant) */
      if (opt("tables", "")) o.ce1 = { calcul: { mult: { tables: opt("tables", "").split("_").map(Number).filter(Boolean) } } };   /* tables de multiplication choisies par l'enseignant */
      if (opt("multdonne", "")) o.multGiven = { s1: { id: opt("multdonne", ""), ts: 1000 } };
      if (opt("scene", "")) o.multScenes = { s: { s1: +opt("scene", "") } };
      for (var extra in lab.teacherExtra) o[extra] = lab.teacherExtra[extra];
      return o; },
    student_change_pin: function (a) { needStudent(); return a.p_old_pin === "1234" ? { ok: true } : { ok: false, code: "bad_pin" }; },
    student_claim_coins: function (a) {
      needStudent(); if (lab.mode === "home") return { claimed: 0, home: true, version: lab.version };
      if (!lab.pending) return { claimed: 0, version: lab.version };
      if (a.p_version !== lab.version) throw { message: "SYNC_CONFLICT" };
      var n = lab.pending; lab.pending = 0; lab.realWallet.coins += n; lab.version++; return { claimed: n, coins: lab.realWallet.coins, version: lab.version };
    },
    lab_student_submit_round: function (a) {
      needStudent();
      /* hors classe : seule une série d'un exercice attribué HORS CLASSE est acceptée (déclencheur lab__outside_guard, migration 20261227) */
      if (lab.mode === "home" && lab.out && !a.__home && !window.FauxMode.out.calcOk(window.FauxMode.out.sid("s1"), a.p_activity, a.p_level)) { lab.refused++; throw { message: "HORS_CLASSE" }; }
      if (lab.mode === "home" && !a.__home) {   /* la même série, rejouée sur la copie d'entraînement, sans pièce, sans roue, sans exercice donné terminé */
        var keep = { me: lab.me, pending: lab.pending, rewardedToday: lab.rewardedToday, assignments: lab.assignments }, res;
        if (!lab.practice) lab.practice = JSON.parse(JSON.stringify(lab.me));
        lab.me = lab.practice; lab.rewardedToday = 99; lab.assignments = {}; a.__home = true;
        try { res = api.lab_student_submit_round(a); } finally { lab.practice = lab.me; lab.me = keep.me; lab.pending = keep.pending; lab.rewardedToday = keep.rewardedToday; lab.assignments = keep.assignments; delete a.__home; }
        if (res && res.inserted) { res.home = true; res.coins = 0; res.shared = false; if ("wheels" in res) res.wheels = 0; lab.homeRounds = (lab.homeRounds || 0) + 1; }
        return res;
      }
      if (lab.failOnce) { lab.failOnce = false; throw { message: "Failed to fetch" }; }
      if (lab.lostOnce) { lab.lostOnce = false; lab.lostPending = true; }   /* ?lost=1 : la série est enregistrée mais la réponse se perd */
      if (a.p_activity === "gs" && /^[a-z0-9_-]{1,20}$/.test(a.p_level) && a.p_total >= 1 && a.p_total <= 20 && a.p_correct >= 0 && a.p_correct <= a.p_total) {
        if (lab.rounds[a.p_round] !== undefined) return mix({ inserted: false, coins: 0 });
        var gr = gsRound(a); if (lab.lostPending) { lab.lostPending = false; throw { message: "Failed to fetch" }; } return gr;
      }
      /* activités ajoutées au parcours (migration 20261219) : resous, compare, place ; série jusqu'à 60 réponses, réussite dite par p_stats.pass */
      var xact = ["resous", "compare", "place"].indexOf(a.p_activity) >= 0 && !lab.noXact;
      var chess = a.p_activity === "echecs";
      if (chess) {
        var cfg = api.student_get_teacher_settings().calcPaths || {}, path = (cfg.students || {}).s1 || (cfg.classes || {}).c1;
        var onPath = path && path.steps.indexOf("echecs") >= 0;
        var direct = lab.assignments.s1 && lab.assignments.s1.activity === "echecs" && lab.assignments.s1.level === "traversee";
        if (a.p_total !== 5 || !/^(reperage|traversee|placement|tour|fou|dame|roi|pion|cavalier)$/.test(a.p_level)
            || (a.p_level === "traversee" ? !(onPath && (!path.chess.length || path.chess.includes("traversee") ||
              path.chessV !== 2 && path.chess.join() === "reperage,placement,tour,fou,dame,roi,pion,cavalier") || direct)
              : !onPath || path.chess.length && path.chess.indexOf(a.p_level) < 0))
          throw { message: "Étape d’échecs indisponible" };
      }
      if ((["nombres", "addition", "soustraction"].indexOf(a.p_activity) < 0 && !xact && !chess) || !/^[a-z0-9_-]{1,20}$/.test(a.p_level) || a.p_total < 1 || a.p_total > (xact ? 60 : 20) || a.p_correct < 0 || a.p_correct > a.p_total) throw { message: "Données invalides" };
      if (lab.rounds[a.p_round]) return mix({ inserted: false, coins: 0 });
      var pass = Math.min(Math.max(lab.settings.pass || 80, 50), 100), ok = chess ? a.p_correct >= 4 : xact ? !!(a.p_stats && a.p_stats.pass === true) && a.p_correct >= 1 : a.p_correct * 100 >= pass * a.p_total, coins = 0;
      if (ok && (a.p_total >= 5 || xact) && lab.rewardedToday < 10) { coins = a.p_correct === a.p_total ? 2 : 1; lab.rewardedToday++; }
      lab.rounds[a.p_round] = coins;
      var assigned = lab.assignments.s1;
      if (ok && assigned && assigned.activity === a.p_activity && assigned.level === a.p_level) assigned.done = true;
      if (coins && lab.shared) lab.pending = Math.min(lab.pending + coins, 10000); else lab.me.coins += coins;
      var key = a.p_activity + ":" + a.p_level, c = lab.me.levels[key] || {}, s = a.p_stats || {};
      lab.me.levels[key] = { r: (c.r || 0) + 1, q: (c.q || 0) + a.p_total, c: (c.c || 0) + a.p_correct, rp: (c.rp || 0) + (s.replays || 0), h: (c.h || 0) + (s.helps || 0), ms: s.ms || 0,
        ok: (c.ok || 0) + (ok ? 1 : 0), best: Math.max(c.best || 0, Math.floor(a.p_correct * 100 / a.p_total)), last: /^x\d/.test(a.p_level) ? pgAt(lab.clock || Date.now()) : "2026-11-12T10:00:00+01:00" };   /* tables de multiplication : la vraie heure (révision proposée après 3 jours) */
      lab.me.hist.push({ t: pgAt(lab.clock || Date.now()), k: key, c: a.p_correct, n: a.p_total, ok: ok });
      /* collections : comme le serveur — au plus p_correct éléments, nombres 0–100, calculs « a+b » / « a-b » cohérents avec l'activité */
      if (Array.isArray(s.nums) && s.nums.length <= a.p_correct && a.p_activity === "nombres") s.nums.forEach(function (n) { if (Number.isInteger(n) && n >= 0 && n <= 100) lab.me.nums[n] = Math.min((lab.me.nums[n] || 0) + 1, 99); });
      if (Array.isArray(s.calcs) && s.calcs.length <= a.p_correct && a.p_activity !== "nombres") s.calcs.forEach(function (k) { var m = /^(\d{1,3})([+-])(\d{1,3})$/.exec(k); if (m && (m[2] === "+") === (a.p_activity === "addition") && Object.keys(lab.me.calcs).length < 400) lab.me.calcs[k] = Math.min((lab.me.calcs[k] || 0) + 1, 99); });
      if (lab.lostPending) { lab.lostPending = false; throw { message: "Failed to fetch" }; }   /* enregistré, mais la réponse n'arrive jamais */
      return mix({ inserted: true, coins: coins, shared: !!(coins && lab.shared), success: ok, level: lab.me.levels[key] });
    },
    lab_student_buy_play: function (a) {
      needStudent(); if (lab.ops[a.p_op]) return mix({ done: false });
      if (lab.me.coins < 3) return mix({ done: false, reason: "not_enough" });
      lab.ops[a.p_op] = 1; lab.me.coins -= 3; lab.me.credits += 1; return mix({ done: true });
    },
    lab_student_use_play: function (a) {
      needStudent(); if (lab.ops[a.p_op]) return mix({ done: false });
      if (lab.me.credits < 1) return mix({ done: false, reason: "no_play" });
      lab.ops[a.p_op] = 1; lab.me.credits -= 1; return mix({ done: true });
    },
    lab_teacher_settings_get: function () { needTeacher(); return lab.settings; },
    lab_teacher_settings_set: function (a) {
      needTeacher(); var s = a.p_settings, v = {};
      if (typeof s.pass === "number") v.pass = Math.min(Math.max(s.pass, 50), 100);
      if (typeof s.questions === "number") v.questions = Math.min(Math.max(s.questions, 5), 20);
      if (typeof s.voice === "boolean") v.voice = s.voice;
      if (s.levels) { v.levels = {}; ["nombres", "addition", "soustraction"].forEach(function (k) { if (Array.isArray(s.levels[k])) v.levels[k] = s.levels[k].filter(function (x, i, arr) { return /^[a-z0-9_-]{1,20}$/.test(x) && arr.indexOf(x) === i; });   /* ordre conservé (migration 20261116) */ }); }
      lab.settings = v; return v;
    },
    /* ?gs=… côté enseignant : naim (x0) avance en GS, aya (x1) a l'aide activée, naelle (x2) n'a pas commencé (parcours fixés par settings.tracks dans le test) */
    lab_teacher_results: function () {
      /* même format d’heure que le vrai serveur (to_char … OF) : « 2026-11-18T10:00:00+00 » */
      function pgTs(ms) { return new Date(ms).toISOString().slice(0, 19) + "+00"; }
      needTeacher();
      var dk = function (n) { var d = new Date(Date.now() - n * 864e5); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); };
      var rich = { days: (function () { var o = {}; o[dk(0)] = 600; o[dk(1)] = 900; return o; })(), levels: { "nombres:n1": { r: 3, q: 30, c: 27, rp: 4, h: 0, ms: 1800, ok: 2, best: 100, last: "2026-11-12T10:00:00+01:00" }, "nombres:n2": { r: 1, q: 10, c: 5, rp: 2, h: 0, ms: 2500, ok: 0, best: 50, last: "2026-11-12T10:00:00+01:00" },
                              "addition:a1": { r: 1, q: 10, c: 9, rp: 0, h: 1, ms: 2000, ok: 1, best: 90, last: "2026-11-12T10:00:00+01:00" } },
                   hist: [{ t: pgTs(Date.now() - 2 * 864e5), k: "nombres:n1", c: 9, n: 10, ok: true }, { t: pgTs(Date.now() - 3600e3), k: "addition:a1", c: 9, n: 10, ok: true }], nums: { "3": 2, "7": 1, "10": 1 }, calcs: { "2+3": 1, "4+1": 2 } };
      /* ?remedcalc=1|2|mission (proposition de remédiation de la fiche, élève lea) : « Pour arriver à 10 » réussie puis ratée 3 fois de suite |
         2 fois seulement | étape de la mission (n0) ratée 3 fois ; lab.teacherProgress = { élève: progress } remplace aussi le progrès d’un élève */
      var rc = (location.search.match(/[?&]remedcalc=(\w+)/) || [])[1], tp = lab.teacherProgress || {};
      if (rc && !tp.s1) {
        var fail = function (n, k) { return { t: pgTs(Date.now() - n * 3600e3), k: k, c: 4, n: 10, ok: false }; };
        var rp = JSON.parse(JSON.stringify(rich));
        if (rc === "mission") { rp.levels["nombres:n0"] = { r: 3, q: 30, c: 12, ok: 0 }; rp.hist = rp.hist.concat([fail(5, "nombres:n0"), fail(4, "nombres:n0"), fail(3, "nombres:n0")]); }
        else { rp.levels["addition:a4"] = { r: rc === "2" ? 3 : 4, q: rc === "2" ? 30 : 40, c: rc === "2" ? 17 : 21, ok: 1 }; rp.hist = [{ t: pgTs(Date.now() - 5 * 864e5), k: "addition:a4", c: 9, n: 10, ok: true }].concat(rp.hist, rc === "2" ? [fail(4, "addition:a4"), fail(3, "addition:a4")] : [fail(5, "addition:a4"), fail(4, "addition:a4"), fail(3, "addition:a4")]); }
        tp = Object.assign({ s1: rp }, tp);
      }
      var base = (function () { return [{ student_id: "s1", nickname: "lea", class_id: "c1", class_name: "CP-A", progress: lab.me.hist.length ? { levels: lab.me.levels, hist: lab.me.hist, nums: lab.me.nums, calcs: lab.me.calcs } : rich },
              { student_id: "s2", nickname: "leo", class_id: "c1", class_name: "CP-A", progress: {} },
              { student_id: "s3", nickname: "zoe", class_id: "c2", class_name: "CP-B", progress: {} }].concat(["naim","aya","naelle","amelie","nour","imran","adem","asva","ziyed","ines","sami","lina"].map(function (n, i) { return { student_id: "x" + i, nickname: n, class_id: "c1", class_name: "CP-A", progress: i < 3 && lab.gsMode ? gsRich(i) : rich }; })); })();
      /* ?labreel=1 : comme le vrai serveur, une ligne par élève actif du compte (ceux du faux serveur de l’espace enseignant), progrès vide s’il n’a rien joué */
      if (/[?&]labreel=1/.test(q) && window.__auth) return window.__auth.students.filter(function (s) { return !s.ghosted_at && (role === "admin" || s.teacher_id === "t1"); }).map(function (s) {
        var c = (window.__auth.classes || []).filter(function (k) { return k.id === s.class_id; })[0];
        return { student_id: s.id, nickname: s.nickname, class_id: s.class_id, class_name: c ? c.name : "", progress: tp[s.id] || {} };
      });
      return base.map(function (x) { return tp[x.student_id] ? Object.assign({}, x, { progress: tp[x.student_id] }) : x; });
    },
    lab_request_access: function () { if (role === "out") throw err("Accès refusé"); if (!lab.enabled) throw { message: "Laboratoire fermé" }; lab.myRequested = true; return { requested: true, allowed: false }; },
    lab_admin_decline: function (a) { needAdmin(); lab.requests = lab.requests.filter(function (r) { return r.teacher_id !== a.p_teacher; }); return null; },
    lab_admin_state: function () { needAdmin(); return { enabled: lab.enabled, access: lab.access, requests: lab.requests, teachers: lab.teachers, students: lab.students }; },
    lab_admin_grant: function (a) {
      needAdmin(); var list = a.p_kind === "teacher" ? lab.teachers : lab.students, x = list.filter(function (t) { return t.id === a.p_subject; })[0];
      if (!x) throw { message: "Compte introuvable" };
      if (a.p_kind === "teacher") lab.requests = lab.requests.filter(function (r) { return r.teacher_id !== a.p_subject; });
      lab.access = lab.access.filter(function (r) { return !(r.kind === a.p_kind && r.subject_id === a.p_subject); });
      lab.access.push({ id: "g" + lab.access.length + Date.now(), kind: a.p_kind, subject_id: a.p_subject, scope: a.p_scope || "self", note: a.p_note || null, label: x.label }); return "id";
    },
    lab_admin_revoke: function (a) { needAdmin(); lab.access = lab.access.filter(function (r) { return r.id !== a.p_id; }); return null; },
    lab_admin_set_enabled: function (a) { needAdmin(); lab.enabled = !!a.p_enabled; return null; }
  };
  window.__labApi = api;   /* l'API factice peut aussi servir à d'autres faux serveurs (page enseignant : tools/fake-labo-fetch.js) */
  if (typeof window.__labSeed === "function") { window.__labSeed(lab); if (!lab.keepWheels) lab.wheelsUsed = earnedWheels() - (/[?&]wheel=1/.test(q) ? 1 : 0); }   /* état sur mesure d'un test, posé avant le démarrage de la page (ses réussites ne donnent pas de roue en attente, sauf lab.keepWheels) */
  var user = role === "out" ? null : { id: "t1", email: "enseignant@test.invalid" };
  if (!window.__labNoClient) window.supabase = { createClient: function () { return {
    rpc: function (name, args) {
      lab.calls.push(name);
      if (name === "lab_student_submit_round") (lab.sent = lab.sent || []).push(JSON.parse(JSON.stringify(args)));   /* séries envoyées, telles que le serveur les reçoit */
      return new Promise(function (res) { setTimeout(function () {
        try { if (!api[name]) throw { message: "fonction inconnue : " + name }; var out = api[name](args); res({ data: JSON.parse(JSON.stringify(out === undefined ? null : out)), error: null }); } catch (e) { res({ data: null, error: e }); }
      }, 15); });
    },
    auth: { getUser: function () { return Promise.resolve({ data: { user: user }, error: null }); }, getSession: function () { return Promise.resolve({ data: { session: user ? { user: user } : null } }); },
            onAuthStateChange: function () { return { data: { subscription: { unsubscribe: function () {} } } }; } }
  }; } };
  if (!window.__labNoClient) { if (who !== "none") sessionStorage.setItem("zoo_student_token", (/[?&]tk=(\w+)/.exec(location.search) || [0, "a".repeat(64)])[1]); else sessionStorage.removeItem("zoo_student_token"); }
})();
