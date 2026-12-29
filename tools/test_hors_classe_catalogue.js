/* Catalogue complet des exercices hors classe (docs/mode-hors-classe/, 15/12/2026) : toutes les activités du Zoo, français et maths,
   sont choisissables par l’enseignant avec leur cible précise ; chaque exercice ouvre sa cible, la vraie fin de l’activité marque
   « Fait hors classe » une seule fois ; un autocollant et une partie si la case est cochée ; ni pièce, ni progression, ni validation de classe.
   Joué dans un vrai navigateur sur les faux serveurs (mêmes règles que le serveur), profils fictifs, horloge simulée, téléphone 375 × 667.
   Usage (depuis la racine) : python3 tools/build_test_pages.py && node tools/test_hors_classe_catalogue.js
   Syntaxe des anciens iPad : contrôlée si acorn est installé (NODE_PATH). Rien ne sort de la machine. */
var path = require("path"), fs = require("fs"), cp = require("child_process"), pw = require("playwright");
var ROOT = path.join(__dirname, ".."), PORT = 8776, BASE = "http://127.0.0.1:" + PORT + "/", bad = 0, n = 0, SHOTS = process.env.SHOTS;
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function ok(c, t) { n++; if (!c) bad++; console.log((c ? "OK    " : "ÉCHEC ") + t); }
async function page(ctx, url, wait, init) {
  var p = await ctx.newPage(); p.errs = [];
  if (init) await p.addInitScript(init);
  p.on("pageerror", function (e) { p.errs.push(e.message); });
  p.on("dialog", function (d) { p.errs.push("alerte : " + d.message()); d.dismiss(); });
  await p.route("**/*", function (r) { return r.request().url().indexOf(BASE) === 0 ? r.continue() : r.abort(); });
  await p.addInitScript(function () {
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    var stub = { speak: function (u) { if (u.onend) setTimeout(u.onend, 5); }, cancel: function () {}, getVoices: function () { return []; }, speaking: false, pending: false, addEventListener: function () {} };
    Object.defineProperty(window, "speechSynthesis", { value: stub, configurable: true });
    try { localStorage.setItem("sb-test-auth-token", JSON.stringify({ access_token: "x" })); } catch (e) {}
  });
  await p.goto(BASE + url); await sleep(wait || 1300);
  return p;
}
var shot = async function (p, name) { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, name + ".png"), fullPage: true }); };
var clock = function (p, w) { return p.evaluate(function (x) { window.FauxMode.setNow(x); }, w); };
var dump = function (p) { return p.evaluate(function () { return (JSON.parse(localStorage.getItem("zoo_faux_mode") || "{}").out) || { students: {}, assign: [], gains: [] }; }); };
var box = function (p) { return p.locator("[data-hc-student]"); };
async function kid(p, name) {
  if (await p.locator(".pb-fback").count()) await p.locator(".pb-fback").first().click();
  await p.locator(".pb-kid", { hasText: name }).first().click(); await box(p).waitFor(); await sleep(450);
  await box(p).locator(".hc-out-tog").click(); await sleep(150);
}
var pick = function (p, label, value) { return p.locator('.hc-out-f:has(span:text-is("' + label + '")) select').selectOption(value); };
async function openForm(p) { if (!(await box(p).locator(".hc-out-form").count())) { await box(p).locator(".hc-out-add").click(); await sleep(200); } }
async function give(p, steps) {
  await openForm(p);
  for (var i = 0; i < steps.length; i++) { await pick(p, steps[i][0], steps[i][1]); await sleep(100); }
  await box(p).locator(".hc-out-ok").click(); await sleep(400);
}
/* les activités proposées dans le formulaire ouvert (valeurs de la liste « Activité ») */
var acts = function (p) { return p.evaluate(function () { var f = [].filter.call(document.querySelectorAll(".hc-out-form .hc-out-f"), function (x) { return x.firstChild.textContent === "Activité"; })[0]; return [].map.call(f.querySelector("select").options, function (o) { return o.value; }); }); };
var options = function (p, label) { return p.locator('.hc-out-f:has(span:text-is("' + label + '")) select option').evaluateAll(function (l) { return l.map(function (o) { return o.value; }); }); };
async function closeWelcome(p) { if (await p.locator(".home-welcome:not(.out-games) .go-next").count()) { await p.locator(".home-welcome:not(.out-games) .go-next").first().click(); await sleep(200); } }
/* Zoo de Lecture : l’accueil, et ce que le faux serveur garde */
function zoo(p) {
  return p.evaluate(function () {
    function shown(s) { return [].slice.call(document.querySelectorAll(s)).some(function (e) { return !e.hidden && getComputedStyle(e).display !== "none" && e.getClientRects().length > 0; }); }
    var h = document.getElementById("home-body"), x = __t.getOutx(), v = [].filter.call(document.querySelectorAll('[id^="v-"]'), function (e) { return !e.hidden && e.getClientRects().length > 0; })[0];
    return { out: __t.getOut(), view: v ? v.id : "", text: h ? h.innerText.replace(/\s+/g, " ") : "", off: JSON.stringify(__srv.me.progress), pra: __srv.me.practice || null,
      credits: x.credits, nst: x.stickers.length, coins: shown("#top-coins"), done: shown(".remed-done"), gain: shown(".out-gain"), wheel: shown("#v-roue"),
      claims: __srv.calls.filter(function (c) { return /claim|submit_score/.test(c); }).length };
  });
}
/* Zoo de Calcul */
function calc(p) {
  return p.evaluate(function () {
    function shown(s) { return [].slice.call(document.querySelectorAll(s)).some(function (e) { return !e.hidden && getComputedStyle(e).display !== "none" && e.getClientRects().length > 0; }); }
    var L = window.__lab;
    return { text: document.getElementById("view").innerText.replace(/\s+/g, " "), out: document.body.classList.contains("mode-out"), gain: shown(".out-gain"),
      levels: JSON.stringify(L.me.levels), gs: JSON.stringify(L.me.gs || {}), coins: L.me.coins, pending: L.pending, refused: L.refused, wheels: L.me.wheels || 0 };
  });
}
/* série classique du calcul : toutes les bonnes réponses */
async function playRound(p) {
  for (var k = 0; k < 120; k++) {
    var st = await p.evaluate(function () {
      var R = window.__R, bs = [].slice.call(document.querySelectorAll("#view .choice")); if (!bs.length || !R || !R.qs || !R.qs[R.i]) return "fin";
      var a = String(R.qs[R.i].answer), good = bs.filter(function (x) { return x.textContent === a && !x.disabled; })[0];
      if (good) { good.click(); return "juste"; } return "attente";
    });
    await sleep(st === "fin" ? 250 : 90);
    if (st === "fin" && k > 3 && !(await p.evaluate(function () { return /Je range ton résultat/.test(document.getElementById("view").innerText); }))) break;
  }
  await sleep(600);
}

(async function () {
  var srv = cp.spawn("python3", ["-m", "http.server", String(PORT), "--bind", "127.0.0.1", "--directory", path.join(ROOT, "tools/test-site")], { stdio: "ignore" });
  await sleep(700);
  var b = await pw.chromium.launch();
  try {
    var ctx = await b.newContext({ viewport: { width: 375, height: 667 }, reducedMotion: "reduce", locale: "fr-FR", hasTouch: true, deviceScaleFactor: SHOTS ? 2 : 1 });

    console.log("\n=== A. Enseignant : le catalogue hors classe = les catalogues du code (téléphone 375 × 667) ===");
    var t = await page(ctx, "enseignants-test.html?teacher=1&role=teacher&pedago=1&imagiers=1&gs=1", 2600);
    await t.waitForFunction(function () { return !!window.CalcTeacher && document.querySelectorAll(".pb-kid").length >= 12; });
    await t.evaluate(function () { window.FauxMode.reset(); window.FauxMode.setNow("2026-12-07T10:00"); });   /* lundi 10 h */
    await kid(t, "Amine"); await openForm(t);
    var la = await acts(t);
    var reg = await t.evaluate(function () {
      var X = window.ZooExo, E = window.CalcEngine;
      return { lecture: X.PATH_ACTS.concat(X.PATH_EXTRA).filter(function (a) { return a !== "homo"; }).map(function (a) { return a === "vocab" ? "vocabulaire" : a; }).concat(["tiles"]), xacts: Object.keys(X.XACTS),
        calcul: E.PATH_ACTS.concat(E.PATH_EXTRA), gsLecture: window.ZooGSData.COMPS.lecture.map(function (c) { return c.id; }), gsCalcul: window.ZooGSData.calcPath(window.ZooGSData.calcConfig(window.pedaGsCfg)).length,
        ce1: E.CE1.nombres.length, chess: E.XLEVELS.echecs.length };
    });
    ok(reg.lecture.every(function (a) { return la.indexOf(a) >= 0; }), "Français : toutes les activités du parcours (ZooExo.PATH_ACTS + PATH_EXTRA) et les Tuiles sont proposées (" + la.join(", ") + ")");
    /* « Je distingue les homophones » : pas hors classe pour le moment (limite écrite dans docs/homophones/avancement.md) ; le jour où elle y entre, retirer ce contrôle et le filtre ci-dessus */
    ok(la.indexOf("homo") < 0, "Français : « Je distingue les homophones » n’est pas proposée hors classe (limite connue)");
    ok(la.indexOf("gs") >= 0 && la.indexOf("infer") >= 0 && la.indexOf("debut") >= 0 && la.indexOf("fin") >= 0 && la.indexOf("ductus") >= 0, "Français : J’infère, J’entends le début / la fin, Ductus et les lettres de GS y sont");
    await pick(t, "Activité", "gs");
    ok(JSON.stringify(await options(t, "Activité des lettres")) === JSON.stringify(reg.gsLecture) && (await options(t, "Palier")).length >= 2, "lettres de GS : les six activités de ZooGSData, puis le palier précis");
    await pick(t, "Activité", "read");
    ok((await options(t, "Ce qu’il lit")).join() === "s,m,t" && (await options(t, "Son")).length > 10, "Je lis : syllabes, mots ou texte, puis le son");
    /* huit exercices de français pour Amine, une famille chacun */
    var FR = [
      [["Activité", "vocabulaire"], ["Imagier", "00000000-0000-4000-8000-000000000001"]],
      [["Activité", "infer"]],
      [["Activité", "debut"]],
      [["Activité", "fin"]],
      [["Activité", "ductus"], ["Lettre à tracer", "a"]],
      [["Activité", "gs"], ["Activité des lettres", "cap"]],
      [["Activité", "decomp"]],
      [["Activité", "read"], ["Ce qu’il lit", "s"], ["Son", "m"]]
    ];
    for (var i = 0; i < FR.length; i++) await give(t, FR[i]);
    var d = await dump(t), AM = d.assign[0].student_id, types = d.assign.map(function (a) { return a.spec.type; }).join();
    ok(d.assign.length === 8 && types === "vocabulaire,infer,debut,fin,ductus,gs,decomp,read" && d.assign.every(function (a) { return a.subject === "lecture" && a.student_id === AM; }), "huit exercices de français enregistrés pour Amine (" + types + ")");
    var sp = d.assign.map(function (a) { return a.spec; });
    ok(/^0{8}-/.test(sp[0].corpus) && !!sp[1].theme && !!sp[2].lvl && !!sp[3].lvl && sp[4].letters.join() === "a" && sp[5].comp === "cap" && !!sp[5].step && sp[6].sons.length === 1 && sp[7].kind === "s" && sp[7].sons.join() === "m",
      "chaque exercice porte sa cible précise (imagier, thème, niveau, lettre, palier GS, son, série à lire) : " + JSON.stringify(sp).slice(0, 260));
    var s = await box(t).innerText();
    ok(!/undefined|Exercice de français/.test(s) && /Imagier 1/.test(s) && /J’infère/.test(s) && /niveau 1/.test(s) && /« a »/.test(s) && /Capitales/.test(s) && /\(syllabes\)/.test(s), "la liste nomme chaque exercice et sa cible");
    var asgBefore = await t.evaluate(function () { return JSON.stringify((window.__auth.zooSettings && window.__auth.zooSettings.settings) || null); });
    await shot(t, "catalogue-375-amine");
    /* écritures validées par le serveur (mêmes contrôles que teacher_out_assign) */
    var refus = await t.evaluate(async function (sid) {
      var cl = window.supabase.createClient("x", "y"), out = [];
      var tries = [["lecture", { type: "GS !!" }], ["lecture", { sons: ["m"] }], ["calcul", { activity: "gs", level: "a b" }], ["calcul", { activity: "Échecs", level: "tour" }], ["dessin", { type: "x" }], ["lecture", [1]]];
      for (var i = 0; i < tries.length; i++) { var r = await cl.rpc("teacher_out_assign", { p_student: sid, p_subject: tries[i][0], p_spec: tries[i][1] }); out.push(!!r.error); }
      return out;
    }, AM);
    ok(refus.every(Boolean) && (await dump(t)).assign.length === 8, "six écritures mal formées envoyées directement : toutes refusées par le serveur, rien n’est ajouté");

    await kid(t, "lea"); await openForm(t); await pick(t, "Matière", "calcul"); await sleep(150);
    var ma = await acts(t);
    ok(reg.calcul.every(function (a) { return ma.indexOf(a) >= 0; }) && ma.indexOf("gs") >= 0 && ma.indexOf("nombres-ce1") >= 0, "Maths : toutes les activités du moteur (CalcEngine.PATH_ACTS + PATH_EXTRA), le GS et le CE1 (" + ma.join(", ") + ")");
    await pick(t, "Activité", "nombres-ce1"); var nce1 = (await options(t, "Étape")).length;
    await pick(t, "Activité", "gs"); var ngs = (await options(t, "Étape")).length;
    ok(nce1 === reg.ce1 && ngs === reg.gsCalcul, "CE1 : " + nce1 + " étapes ; GS : " + ngs + " paliers (ceux du code)");
    await pick(t, "Activité", "echecs"); await sleep(100);
    ok(/ne sont pas dans le parcours de maths/.test(await box(t).locator(".hc-out-none").innerText()) && await box(t).locator(".hc-out-ok").isDisabled(), "échecs hors du parcours de maths de l’élève : expliqué, rien à attribuer (le serveur refuserait la série)");
    var MA = [[["Activité", "resous"], ["Étape", "ajout"]], [["Activité", "compare"], ["Étape", "c10"]], [["Activité", "place"], ["Étape", "l10"]], [["Activité", "nombres-ce1"], ["Étape", "c100"]], [["Activité", "gs"]]];
    for (i = 0; i < MA.length; i++) { await openForm(t); await pick(t, "Matière", "calcul"); await sleep(100); await give(t, MA[i]); }
    d = await dump(t);
    var LE = d.assign[d.assign.length - 1].student_id, lm = d.assign.filter(function (a) { return a.student_id === LE; });
    ok(lm.length === 5 && lm.every(function (a) { return a.subject === "calcul"; }) && lm.map(function (a) { return a.spec.activity + ":" + a.spec.level; }).slice(0, 4).join() === "resous:ajout,compare:c10,place:l10,nombres:c100" && lm[4].spec.activity === "gs",
      "cinq exercices de maths pour lea : " + lm.map(function (a) { return a.spec.activity + ":" + a.spec.level; }).join(", "));
    var GSKEY = lm[4].spec.level;
    /* les échecs entrent dans le parcours de maths de lea : ses défis deviennent attribuables */
    await t.evaluate(function (sid) {
      var P = window.pedaCalcPaths && typeof window.pedaCalcPaths === "object" ? window.pedaCalcPaths : (window.pedaCalcPaths = { classes: {}, students: {} });
      P.students = P.students || {}; P.students[sid] = { steps: ["nombres", "addition", "soustraction", "echecs"], all: ["nombres", "addition", "soustraction", "echecs"], chess: ["reperage", "tour"], chessV: 2 };
    }, LE);
    await t.locator(".pb-fback").first().click(); await sleep(200);
    await t.evaluate(function () { return window.CalcTeacher.summary && window.CalcTeacher.summary(true); }); await sleep(600);
    await kid(t, "lea"); await openForm(t); await pick(t, "Matière", "calcul"); await sleep(100); await pick(t, "Activité", "echecs"); await sleep(100);
    var ch = await options(t, "Étape");
    ok(ch.join() === "reperage,tour", "échecs dans son parcours (repérage, tour) : seuls ces deux défis sont proposés (" + ch.join() + ")");
    await give(t, [["Étape", "tour"]]);
    d = await dump(t); lm = d.assign.filter(function (a) { return a.student_id === LE; });
    ok(lm.length === 6 && lm[5].spec.activity === "echecs" && lm[5].spec.level === "tour", "défi « La tour » attribué hors classe");
    s = await box(t).innerText();
    ok(!/undefined|Exercice de maths/.test(s) && /Problèmes/.test(s) && /Le plus grand/.test(s) && /ligne des nombres/.test(s) && /centaines/i.test(s) && /La tour/.test(s), "la liste nomme chaque exercice de maths");
    ok(await t.evaluate(function () { return document.documentElement.scrollWidth <= window.innerWidth + 1; }), "téléphone : rien ne dépasse de l’écran");
    ok((await t.evaluate(function () { return JSON.stringify((window.__auth.zooSettings && window.__auth.zooSettings.settings) || null); })) === asgBefore && (await t.evaluate(function () { return JSON.stringify(window.__lab ? window.__lab.assignments : null); })) === "{}",
      "les réglages de l’enseignant et les exercices donnés EN CLASSE ne changent pas");
    await shot(t, "catalogue-375-lea");
    ok((await t.evaluate(function () { return window.FauxMode.info("c1").mode; })) === "legacy", "attribuer n’active rien : le mode hors classe reste désactivé pour la classe");
    /* l’enseignant active le mode hors classe pour sa classe fictive (heures par défaut : jusqu’à 16 h 30) */
    await t.locator(".pb-fback").first().click(); await sleep(300);
    await t.locator(".class-more .more-btn").first().click(); await sleep(350); await t.locator("[data-hc]").first().click(); await sleep(450);
    await t.check("#hc-on"); await sleep(350); await t.click(".hc-x"); await sleep(200);
    ok(t.errs.length === 0, "enseignant : aucune erreur (" + t.errs.join(" | ") + ")");

    console.log("\n=== B. Amine, Zoo de Lecture : chaque famille ouvre sa cible, la vraie fin marque « Fait hors classe » ===");
    var U = "zoo-test.html?lirecartes=1&classe=c1&imagiers=3&hcid=" + AM;
    var z = await page(ctx, U), a = await zoo(z);
    ok(!a.out && !/Imagier|J’infère|trace la lettre/.test(a.text), "lundi 10 h, en classe : aucun exercice hors classe, la mission habituelle");
    var official = a.off;
    var known = await z.evaluate(function () { return Object.keys(__t.REMED_NAMES); });
    ok(la.every(function (x) { return known.indexOf(x) >= 0; }), "le Zoo de l’élève sait ouvrir chaque activité du catalogue (même registre : " + known.join(", ") + ")");
    await clock(t, "2026-12-07T17:00"); await z.reload(); await sleep(1300); await closeWelcome(z);
    a = await zoo(z);
    ok(a.out && /Imagier 1/.test(a.text), "lundi 17 h, hors classe : le premier exercice attribué (l’imagier) est proposé (" + a.text.slice(0, 110) + ")");
    /* joue l’exercice proposé jusqu’à sa vraie fin ; renvoie la vue ouverte */
    async function lecture(kind) {
      await z.locator("#home-body .go-next").first().click(); await sleep(500);
      var view = (await zoo(z)).view;
      if (kind === "vocabulaire") {
        for (var k = 0; k < 6; k++) { await z.locator("#vocabulaire-body .go-next").click(); await sleep(60); }
        for (k = 0; k < 6; k++) { await z.locator("#vocabulaire-body .vocab-answer").first().click(); await sleep(60); await z.locator("#vocabulaire-body .go-next").click(); await sleep(60); }   /* première image à chaque fois : des erreurs */
      } else await z.evaluate(function (kd) {
        if (kd === "infer") { __t.IF.run.i = __t.IF.run.list.length; __t.IF.run.ok = 0; __t.inferEnd(); }        /* aucune bonne réponse : « fait » quand même */
        else if (kd === "debut" || kd === "fin") { __t.XA.run.ok = __t.XA.run.list.length; __t.xaEnd(); }
        else if (kd === "ductus") __t.ductusEnd();
        else if (kd === "gs") { var r = ZooGS._run(); r.n = r.qs.length; r.good = 1; ZooGS._end(); }
        else if (kd === "decomp") __t.decompEnd();
        else if (kd === "read") __t.finishSingleReading(40);
      }, kind);
      await sleep(700);
      return view;
    }
    var FAM = [["vocabulaire", "v-vocabulaire", /Imagier 1/], ["infer", "v-infer", /J’infère/], ["debut", "v-xact", /début/], ["fin", "v-xact", /la fin/], ["ductus", "v-ductus", /trace la lettre « a »/], ["gs", "v-gs", /lettres/], ["decomp", "v-decomp", /décompose/], ["read", "v-lecture", /Je lis les syllabes du son « m »/]];
    for (i = 0; i < FAM.length; i++) {
      a = await zoo(z);
      var label = FAM[i][2].test(a.text), view = await lecture(FAM[i][0]);
      d = await dump(t); a = await zoo(z);
      var row = d.assign[i], body = await z.evaluate(function () { var v = [].filter.call(document.querySelectorAll('[id^="v-"]'), function (e) { return !e.hidden && e.getClientRects().length > 0; })[0]; return v ? v.innerText.replace(/\s+/g, " ") : ""; });
      ok(label && view === FAM[i][1] && row.done_count === 1 && !!row.done_at && d.assign.filter(function (x) { return x.done_at; }).length === i + 1,
        FAM[i][0] + " : proposé à l’accueil, ouvre " + FAM[i][1] + ", la fin le marque « fait » une fois (et seulement lui)");
      ok(/Exercice fait|autocollant/.test(body) && !/pièce|tour de roue/i.test(body) && !a.wheel && d.gains.length === i + 1 && a.credits === i + 1, FAM[i][0] + " : « Exercice fait », un autocollant et une partie, ni pièce ni roue (" + body.slice(0, 90) + ")");
      if (i === 0) await shot(z, "catalogue-375-eleve-imagier-fait");
      await z.evaluate(function () { __t.listenStopVoice(); __t.show("home"); }); await sleep(350);
    }
    a = await zoo(z);
    ok(/Bravo ! Tu as fait tes exercices/.test(a.text) && a.nst === 8 && a.credits === 8, "les huit sont faits : « Bravo ! Tu as fait tes exercices », 8 autocollants, 8 parties gardées");
    ok(a.off === official && !a.pra && !a.coins && a.claims === 0, "serveur : progression officielle identique, aucun entraînement écrit, aucune pièce ni cadeau réclamé");
    await shot(z, "catalogue-375-eleve-lecture-fin");
    /* refaire : compté, sans nouveau gain */
    await z.locator(".out-panel button", { hasText: "Refaire" }).nth(1).click(); await sleep(500);
    await z.evaluate(function () { __t.IF.run.i = __t.IF.run.list.length; __t.inferEnd(); }); await sleep(700);
    d = await dump(t);
    ok(d.assign[1].done_count === 2 && d.gains.length === 8, "refaire J’infère : « fait 2 fois », aucun nouvel autocollant");
    ok(z.errs.length === 0, "Zoo de Lecture : aucune erreur (" + z.errs.join(" | ") + ")");
    /* retour en classe : rien du hors classe, rien de changé */
    await clock(t, "2026-12-08T10:00"); await z.reload(); await sleep(1300);
    a = await zoo(z);
    /* le faux serveur offre 10 pièces de cadeau dès le retour en classe (cadeau de l’enseignant, hors sujet) : tout le reste doit être identique */
    var sansPieces = function (x) { return String(x).replace(/"coins":\d+/, '"coins":0'); };
    ok(!a.out && !/Imagier 1|autocollant/.test(a.text) && sansPieces(a.off) === sansPieces(official), "mardi 10 h, en classe : aucun exercice ni autocollant hors classe, progression de classe intacte");
    await z.close();

    console.log("\n=== C. lea, Zoo de Calcul : problèmes, comparaison, ligne, CE1, GS, échecs ===");
    await clock(t, "2026-12-08T17:00");
    var KU = "labo-calcul-test.html?classe=c1&parcourseleve=nombres_addition_soustraction_echecs&hcid=" + LE;
    var k = await page(ctx, KU);
    if (await k.locator(".home-welcome .go-next").count()) { await k.click(".home-welcome .go-next"); await sleep(200); }
    var c = await calc(k), lev0 = c.levels, gs0 = c.gs, coins0 = c.coins;
    ok(c.out && /Je résous/.test(c.text) && /Problèmes : on ajoute/.test(c.text), "mardi 17 h, hors classe : le premier exercice de maths (Je résous, on ajoute) est proposé");
    async function maths(kind) {
      await k.locator("#view .home-next").click(); await sleep(500);
      if (kind === "round") { await playRound(k); return; }
      if (kind === "gs") { await k.waitForFunction(function () { return !!window.ZooGSCalc._run(); }); await k.evaluate(function () { var r = ZooGSCalc._run(); r.n = r.qs.length; r.good = 0; ZooGSCalc._end(); }); }
      else {
        if (kind === "echecs") { for (var w = 0; w < 80 && !(await k.evaluate(function () { return !!(window.__R && window.__R.act === "echecs"); })); w++) { var go = k.locator("#view button.primary"); if (await go.count()) await go.first().click().catch(function () {}); await sleep(500); } }
        await k.waitForFunction(function () { return !!(window.__R && window.__R.x); });
        await k.evaluate(function () { var R = window.__R; R.good = R.act === "compare" ? R.goal : R.list.length; window.__x.xEnd(); });
      }
      await sleep(900);
    }
    var MF = [["resous:ajout", "x"], ["compare:c10", "x"], ["place:l10", "x"], ["nombres:c100", "round"], ["gs:" + GSKEY, "gs"], ["echecs:tour", "echecs"]];
    for (i = 0; i < MF.length; i++) {
      await maths(MF[i][1]);
      d = await dump(t); c = await calc(k);
      var mine = d.assign.filter(function (x) { return x.student_id === LE; });
      ok(mine[i].done_count === 1 && mine.filter(function (x) { return x.done_at; }).length === i + 1 && /Exercice fait/.test(c.text) && c.refused === 0,
        MF[i][0] + " : joué jusqu’à sa vraie fin, série acceptée par le serveur, « Fait hors classe » une fois (" + c.text.slice(0, 70) + ")");
      if (i === 0) await shot(k, "catalogue-375-eleve-resous-fait");
      await k.evaluate(function () { document.querySelector('[data-go="home"]').click(); }); await sleep(450);
    }
    c = await calc(k); d = await dump(t);
    ok(/Bravo ! Tu as fait tes exercices/.test(c.text) && d.gains.filter(function (g) { return g.student_id === LE; }).length === 6, "les six sont faits : 6 autocollants et 6 parties pour lea, à part de ceux d’Amine");
    ok(c.levels === lev0 && c.gs === gs0 && c.coins === coins0 && !c.pending && !c.wheels, "serveur : étapes officielles du calcul et du GS identiques, ni pièce ni roue");
    await shot(k, "catalogue-375-eleve-calcul-fin");
    /* refaire un exercice déjà fait : accepté, compté, sans gain */
    await k.locator(".out-done-row button").first().click(); await sleep(500);
    await k.waitForFunction(function () { return !!(window.__R && window.__R.x && window.__R.act === "resous"); });
    await k.evaluate(function () { var R = window.__R; R.good = 0; window.__x.xEnd(); }); await sleep(900);
    d = await dump(t); c = await calc(k);
    ok(d.assign.filter(function (x) { return x.student_id === LE; })[0].done_count === 2 && d.gains.filter(function (g) { return g.student_id === LE; }).length === 6 && c.refused === 0, "refaire Je résous (tout faux) : « fait 2 fois », aucun nouveau gain");
    ok(k.errs.length === 0, "Zoo de Calcul : aucune erreur (" + k.errs.join(" | ") + ")");
    await k.close();
    /* un défi d’échecs hors de son parcours (posé de force, comme une ancienne donnée) : le serveur refuse la série, rien n’est marqué fait */
    await t.evaluate(function (sid) { window.FauxMode.outForce = true; window.FauxMode.out.assign(sid, "calcul", { activity: "echecs", level: "dame" }); window.FauxMode.outForce = false; }, LE);
    k = await page(ctx, "labo-calcul-test.html?classe=c1&hcid=" + LE);   /* cette fois, les échecs ne sont pas dans son parcours */
    if (await k.locator(".home-welcome .go-next").count()) { await k.click(".home-welcome .go-next"); await sleep(200); }
    await maths("echecs");
    c = await calc(k); d = await dump(t);
    ok(/pas pu ranger/.test(c.text) && !/Exercice fait/.test(c.text) && !d.assign[d.assign.length - 1].done_at, "échecs hors parcours : la série est refusée par le serveur, pas de « fait » simulé (d’où la règle du catalogue)");
    await k.close();
    await t.evaluate(function (id) { window.FauxMode.out.remove(id); }, d.assign[d.assign.length - 1].id);

    console.log("\n=== D. Enseignant : statuts ===");
    await t.reload(); await sleep(2600); await t.waitForFunction(function () { return !!window.CalcTeacher && document.querySelectorAll(".pb-kid").length >= 12; });
    await kid(t, "Amine");
    s = (await box(t).innerText()).replace(/\s+/g, " ");
    ok(/8 sur 8 faits/.test(s) && (s.match(/Fait hors classe/g) || []).length === 8 && /2 fois/.test(s) && /8 autocollants/.test(s), "fiche d’Amine : « 8 sur 8 faits », J’infère « 2 fois », 8 autocollants");
    await kid(t, "lea");
    s = (await box(t).innerText()).replace(/\s+/g, " ").replace(/Parties gagnées par exercice réussi/g, "");   /* libellé du réglage (20261228), pas un statut */
    ok(/6 sur 6 faits/.test(s) && (s.match(/Fait hors classe/g) || []).length === 6, "fiche de lea : « 6 sur 6 faits »");
    ok(!/réussi|acquis|validé/i.test(s), "jamais « réussi », « acquis » ni « validé » : seulement « Fait hors classe »");
    await shot(t, "catalogue-375-enseignant-statuts");
    ok(t.errs.length === 0, "enseignant : aucune erreur (" + t.errs.join(" | ") + ")");

    console.log("\n=== E. Ancien iPad simulé (sans PointerEvent, au doigt) et syntaxe ES2018 ===");
    await t.evaluate(function (sid) { window.FauxMode.out.assign(sid, "lecture", { type: "debut", lvl: window.ZooExo.XACTS.debut.levels[0].k }); window.FauxMode.out.assign(sid, "lecture", { type: "gs", comp: "script", step: window.ZooGSData.steps("script", window.ZooGSData.config(window.pedaGsCfg), "Lucas")[0].key }); }, "p-ipad");
    await clock(t, "2026-12-09T10:00");   /* mercredi : hors classe toute la journée */
    var o = await page(ctx, "zoo-test.html?lirecartes=1&classe=c1&eleve=lucas&hcid=p-ipad", 1300, function () { try { delete window.PointerEvent; } catch (e) {} window.PointerEvent = undefined; });
    if (await o.locator(".home-welcome:not(.out-games) .go-next").count()) { await o.locator(".home-welcome:not(.out-games) .go-next").first().tap(); await sleep(200); }
    ok(await o.evaluate(function () { return !window.PointerEvent && !!window.ZOO_POINTER_SHIM && __t.getOut(); }), "ancien iPad simulé : pas de PointerEvent, le Zoo est hors classe");
    await o.locator("#home-body .go-next").first().tap(); await sleep(500);
    ok(await o.evaluate(function () { return !!__t.XA.run && !document.getElementById("v-xact").hidden; }), "au doigt : « J’entends le début » s’ouvre");
    await o.evaluate(function () { __t.XA.run.ok = 1; __t.xaEnd(); }); await sleep(600);
    await o.evaluate(function () { __t.listenStopVoice(); __t.show("home"); }); await sleep(300);
    await o.locator("#home-body .go-next").first().tap(); await sleep(500);
    ok(await o.evaluate(function () { return !!ZooGS._run() && ZooGS._run().comp === "script" && !document.getElementById("v-gs").hidden; }), "au doigt : les lettres de GS (script) s’ouvrent sur le palier choisi");
    await o.evaluate(function () { var r = ZooGS._run(); r.n = r.qs.length; ZooGS._end(); }); await sleep(600);
    d = await dump(t);
    var ip = d.assign.filter(function (x) { return x.student_id === "p-ipad"; });
    ok(ip.length === 2 && ip.every(function (x) { return x.done_count === 1; }) && o.errs.length === 0, "ancien iPad simulé : les deux exercices sont marqués faits, aucune erreur (" + o.errs.join(" | ") + ")");
    await o.close();
    var acorn = null; try { acorn = require("acorn"); } catch (e) {}
    if (acorn) {
      var files = ["gs-lecture.js", "gs-data.js", "calcul/gs-calcul.js", "calcul/engine.js", "exo-data.js"], inl = 0;
      files.forEach(function (f) { acorn.parse(fs.readFileSync(path.join(ROOT, f), "utf8"), { ecmaVersion: 2018 }); });
      ["zoo-connecte.html", "labo-calcul.html"].forEach(function (f) {
        var html = fs.readFileSync(path.join(ROOT, f), "utf8"), re = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g, m;
        while ((m = re.exec(html))) { if (/application\/ld\+json/.test(m[0])) continue; acorn.parse(m[1], { ecmaVersion: 2018 }); inl++; }
      });
      ok(true, "syntaxe ES2018 (Safari 12) : " + files.length + " fichiers et " + inl + " scripts des pages élèves se lisent");
    } else console.log("(acorn absent : syntaxe ES2018 non contrôlée ici)");
  } catch (e) { bad++; console.log("ÉCHEC exception : " + (e && e.stack || e)); }
  finally { await b.close(); srv.kill(); }
  console.log("\n=== CATALOGUE HORS CLASSE : " + (bad ? bad + " ÉCHEC(S) sur " + n : n + " CONTRÔLES PASSENT") + " ===");
  process.exit(bad ? 1 : 0);
})();
