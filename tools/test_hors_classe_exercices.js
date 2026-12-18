/* Exercices hors classe (docs/mode-hors-classe/, migration 20261227) : attributions « En classe » et « Hors classe » séparées,
   « Fait hors classe », case « Récompenses hors classe » (cochée sans choix enregistré), autocollant et partie de jeu.
   Joué dans un vrai navigateur sur les faux serveurs, avec des profils fictifs : l’enseignant attribue depuis la fiche de Ma classe,
   puis les Zoos élèves (Lecture et Calcul) sont ouverts pour ces élèves (&hcid=<élève>) avec une horloge simulée.
   Usage (depuis la racine) : python3 tools/build_test_pages.py && node tools/test_hors_classe_exercices.js
   Captures : SHOTS=/dossier node tools/test_hors_classe_exercices.js. Écran de téléphone 375 × 667, rien ne sort de la machine. */
var path = require("path"), cp = require("child_process"), pw = require("playwright");
var ROOT = path.join(__dirname, ".."), PORT = 8774, BASE = "http://127.0.0.1:" + PORT + "/", bad = 0, n = 0, SHOTS = process.env.SHOTS;
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function ok(c, t) { n++; if (!c) bad++; console.log((c ? "OK    " : "ÉCHEC ") + t); }
async function page(ctx, url, wait) {
  var p = await ctx.newPage(); p.errs = [];
  p.on("pageerror", function (e) { p.errs.push(e.message); });
  p.on("dialog", function (d) { p.errs.push("alerte : " + d.message()); d.dismiss(); });
  await p.route("**/*", function (r) { return r.request().url().indexOf(BASE) === 0 ? r.continue() : r.abort(); });
  await p.addInitScript(function () {
    window.__said = [];
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    var stub = { speak: function (u) { window.__said.push(String(u.text)); if (u.onend) setTimeout(u.onend, 5); }, cancel: function () {}, getVoices: function () { return []; }, speaking: false, pending: false, addEventListener: function () {} };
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
/* ouvre la fiche d’un élève ; la vignette « Hors classe » est repliée : on l’ouvre, sauf closed */
async function kid(p, name, closed) {
  if (await p.locator(".pb-fback").count()) await p.locator(".pb-fback").first().click();
  await p.locator(".pb-kid", { hasText: name }).first().click(); await box(p).waitFor(); await sleep(450);
  if (!closed) { await box(p).locator(".hc-out-tog").click(); await sleep(150); }
}
var vign = function (p) { return p.evaluate(function () { var b = document.querySelector("[data-hc-student]"), t = b.querySelector(".hc-out-tog"), d = b.querySelector(".hc-out-detail"), c = b.querySelector(".hc-out-count");
  return { label: t.innerText.replace(/\s+/g, " ").trim(), open: !d.hidden && d.getClientRects().length > 0, exp: t.getAttribute("aria-expanded"), count: c.hidden ? "" : c.textContent, h: Math.round(b.getBoundingClientRect().height), rows: b.querySelectorAll(".hc-out-list li:not(.none)").length }; }); };
var mainView = function (p) { return p.evaluate(function () { return { kids: [].map.call(document.querySelectorAll(".pb-kid"), function (x) { return x.innerText; }).join("#"), hc: document.querySelectorAll(".hc-out, [data-hc-student]").length, txt: /hors classe/i.test((document.querySelector(".pb-scope") || document.body).innerText) }; }); };
var pick = function (p, label, value) { return p.locator('.hc-out-f:has(span:text-is("' + label + '")) select').selectOption(value); };
async function give(p, steps) {
  await box(p).locator(".hc-out-add").click(); await sleep(200);
  for (var i = 0; i < steps.length; i++) { await pick(p, steps[i][0], steps[i][1]); await sleep(120); }
  await box(p).locator(".hc-out-ok").click(); await sleep(450);
}
/* Zoo de Lecture : ce que l’élève voit et ce que le serveur garde */
function zoo(p) {
  return p.evaluate(function () {
    function shown(s) { return [].slice.call(document.querySelectorAll(s)).some(function (e) { return !e.hidden && getComputedStyle(e).display !== "none" && e.getClientRects().length > 0; }); }
    var h = document.getElementById("home-body"), x = __t.getOutx();
    return { out: __t.getOut(), text: h ? h.innerText.replace(/\s+/g, " ") : "", home: !document.getElementById("v-home").hidden, off: JSON.stringify(__srv.me.progress), pra: __srv.me.practice || null,
      play: shown("#out-play"), panel: shown(".out-panel"), stickers: document.querySelectorAll(".out-panel .out-stickers span").length, credits: x.credits, nst: x.stickers.length, gain: shown(".out-gain"),
      games: shown('[data-go="jeux"]'), coins: shown("#top-coins"), welcome: shown(".home-welcome:not(.out-games)"),
      claims: __srv.calls.filter(function (c) { return /claim|submit_score/.test(c); }).length };
  });
}
async function closeWelcome(p) { if (await p.locator(".home-welcome:not(.out-games) .go-next").count()) { await p.locator(".home-welcome:not(.out-games) .go-next").first().click(); await sleep(200); } }
/* fin d’une série « J’entends » ou « J’écoute » avec N erreurs */
var endPhono = function (p, errs) { return p.evaluate(function (e) { __t.PH.run.failed = e; __t.phonoEnd(); }, errs); };
/* Zoo de Calcul : joue la série ; wrong = nombre de questions où l’élève se trompe d’abord */
async function play(p, wrong) {
  var missed = {};
  for (var k = 0; k < 120; k++) {
    var st = await p.evaluate(function (o) {
      var R = window.__R, bs = [].slice.call(document.querySelectorAll("#view .choice")); if (!bs.length || !R || !R.qs || !R.qs[R.i]) return "fin";
      var a = String(R.qs[R.i].answer), good = bs.filter(function (x) { return x.textContent === a && !x.disabled; })[0];
      if (R.i < o.wrong && !o.missed[R.i]) { var w = bs.filter(function (x) { return x.textContent !== a && !x.disabled; })[0]; if (w) { w.click(); return "faux:" + R.i; } }
      if (good) { good.click(); return "juste"; } return "attente";
    }, { wrong: wrong || 0, missed: missed });
    if (/^faux:/.test(st)) missed[st.slice(5)] = 1;
    await sleep(st === "fin" ? 250 : 90);
    if (st === "fin" && k > 3 && !(await p.evaluate(function () { return /Je range ton résultat/.test(document.getElementById("view").innerText); }))) break;
  }
  await sleep(600);
}
function calc(p) {
  return p.evaluate(function () {
    function shown(s) { return [].slice.call(document.querySelectorAll(s)).some(function (e) { return !e.hidden && getComputedStyle(e).display !== "none" && e.getClientRects().length > 0; }); }
    var L = window.__lab;
    return { text: document.getElementById("view").innerText.replace(/\s+/g, " "), out: document.body.classList.contains("mode-out"), frame: !!document.getElementById("zoo-frame"), play: shown("#out-play"), gain: shown(".out-gain"),
      games: shown('[data-go="jeux"]'), welcome: shown(".home-welcome"), levels: JSON.stringify(L.me.levels), coins: L.me.coins, pending: L.pending, asg: L.assignments.s1 ? !!L.assignments.s1.done : null, refused: L.refused, evo: shown(".evo") };
  });
}

(async function () {
  var srv = cp.spawn("python3", ["-m", "http.server", String(PORT), "--bind", "127.0.0.1", "--directory", path.join(ROOT, "tools/test-site")], { stdio: "ignore" });
  await sleep(700);
  var b = await pw.chromium.launch();
  try {
    var ctx = await b.newContext({ viewport: { width: 375, height: 667 }, reducedMotion: "reduce", locale: "fr-FR", hasTouch: true, deviceScaleFactor: SHOTS ? 2 : 1 });

    console.log("\n=== A. Enseignant : fiche élève de Ma classe (téléphone 375 × 667) ===");
    var t = await page(ctx, "enseignants-test.html?teacher=1&role=teacher&pedago=1", 2600);
    await t.waitForFunction(function () { return !!window.CalcTeacher && document.querySelectorAll(".pb-kid").length >= 14; });
    await t.evaluate(function () { window.FauxMode.reset(); window.FauxMode.setNow("2026-12-07T10:00"); });   /* lundi 10 h */
    ok((await t.evaluate(function () { return window.FauxMode.info("c1").mode; })) === "legacy", "le mode hors classe est désactivé par défaut pour la classe");
    var main0 = await mainView(t);
    ok(main0.hc === 0 && !main0.txt, "vue principale « Pilotage en direct » et liste des élèves : rien sur le hors classe");
    await kid(t, "Amine", true);
    var v = await vign(t);
    ok(/^🏠 Hors classe ▸$/.test(v.label) && !v.open && v.exp === "false" && v.count === "" && v.h <= 60, "fiche d’Amine : petite vignette « 🏠 Hors classe » repliée, sans compteur (aucun exercice) (" + v.label + ", " + v.h + " px)");
    await shot(t, "enseignant-375-fiche-repliee");
    await box(t).locator(".hc-out-tog").click(); await sleep(150);
    v = await vign(t);
    ok(v.open && v.exp === "true", "toucher la vignette : le détail « Exercices hors classe » s’ouvre");
    var s = await box(t).innerText();
    ok(/Exercices hors classe/.test(s) && /Aucun exercice hors classe pour Amine/.test(s), "fiche d’Amine : encart « Exercices hors classe », vide au départ");
    ok(await box(t).locator(".hc-out-cb").isChecked(), "case « Récompenses hors classe » : cochée par défaut (aucun choix enregistré)");
    var d = await dump(t);
    ok(!d.assign.length && !Object.keys(d.students).length, "ouvrir la fiche n’écrit rien");
    var before = await t.evaluate(function () { return JSON.stringify((window.__auth.zooSettings && window.__auth.zooSettings.settings && window.__auth.zooSettings.settings.assign) || null); });
    await give(t, [["Activité", "phono"], ["Son", "voy"]]);
    s = await box(t).innerText();
    ok(/J’entends/.test(s) && /Pas encore fait/.test(s), "attribuer « J’entends, voyelles » hors classe : dans la liste, « Pas encore fait » (" + s.replace(/\s+/g, " ").slice(0, 150) + ")");
    await give(t, [["Activité", "listen"], ["Son", "m"]]);
    d = await dump(t);
    var AM = d.assign[0].student_id;
    ok(d.assign.length === 2 && d.assign.every(function (a) { return a.subject === "lecture" && a.student_id === AM; }) && d.assign[1].spec.type === "listen", "deux exercices hors classe enregistrés pour Amine, à part");
    ok((await t.evaluate(function () { return JSON.stringify((window.__auth.zooSettings && window.__auth.zooSettings.settings && window.__auth.zooSettings.settings.assign) || null); })) === before, "les exercices donnés EN CLASSE (réglages de l’enseignant) ne changent pas");
    ok((await vign(t)).count === "0 sur 2 fait", "compteur discret de la vignette : « 0 sur 2 fait »");
    ok(!/Pas encore fait/.test(await t.locator(".pb-c1reg").innerText()), "le bloc « À régler » (exercices de classe) ne montre pas les exercices hors classe");
    await shot(t, "enseignant-375-amine");
    /* Lucas : un exercice, récompenses décochées */
    await kid(t, "Lucas");
    await give(t, [["Activité", "phono"], ["Son", "voy"]]);
    await box(t).locator(".hc-out-cb").uncheck(); await sleep(400);
    d = await dump(t);
    var LU = d.assign[2].student_id;
    ok(LU !== AM && d.students[LU] && d.students[LU].rewards === false && d.students[AM] === undefined, "Lucas : case décochée enregistrée pour lui seul (Amine reste sans choix = cochée)");
    await kid(t, "Amine");
    ok(await box(t).locator(".hc-out-cb").isChecked(), "retour sur Amine : sa case est toujours cochée");
    await kid(t, "Lucas");
    ok(!(await box(t).locator(".hc-out-cb").isChecked()), "retour sur Lucas : sa case est toujours décochée");
    await give(t, [["Activité", "write"], ["Son", "m"]]); await give(t, [["Activité", "tiles"]]);
    d = await dump(t);
    /* retirer : les deux derniers */
    await box(t).locator(".hc-out-rm").nth(2).click(); await sleep(350); await box(t).locator(".hc-out-rm").nth(1).click(); await sleep(350);
    d = await dump(t);
    ok(d.assign.filter(function (a) { return a.student_id === LU && !a.removed_at; }).length === 1 && d.assign.filter(function (a) { return a.student_id === LU; }).length === 3, "« Retirer » : l’exercice sort de la liste (gardé en mémoire côté serveur)");
    /* limite : dix exercices en tout (français et maths réunis) ; cas 0, 10 et 11 sur Inaya */
    await kid(t, "Inaya", true);
    ok((await vign(t)).count === "", "Inaya, 0 exercice : vignette sans compteur");
    await box(t).locator(".hc-out-tog").click(); await sleep(150);
    await give(t, [["Activité", "phono"], ["Son", "voy"]]);
    d = await dump(t);
    var IN = d.assign[d.assign.length - 1].student_id;
    await t.evaluate(function (id) { for (var i = 0; i < 9; i++) { if (i % 2) window.FauxMode.out.assign(id, "calcul", { activity: "addition", level: "a0" }); else window.FauxMode.out.assign(id, "lecture", { type: "listen", sons: ["m"] }); } }, IN);
    await t.evaluate(function () { window.ZooHorsClasse.__clear && window.ZooHorsClasse.__clear(); });
    await kid(t, "Amine", true); await kid(t, "Inaya", true); await sleep(300);
    v = await vign(t);
    ok(v.count === "0 sur 10 fait" && !v.open, "Inaya, 10 exercices (5 de français, 5 de maths) : « 0 sur 10 fait », toujours repliée");
    await box(t).locator(".hc-out-tog").click(); await sleep(150);
    await box(t).locator(".hc-out-add").click(); await sleep(250);
    s = await box(t).innerText(); d = await dump(t);
    ok(/Dix exercices hors classe au plus pour un élève, français et maths réunis/.test(s) && !(await box(t).locator(".hc-out-form").count()) && (await vign(t)).rows === 10 && d.assign.filter(function (a) { return a.student_id === IN && !a.removed_at; }).length === 10,
      "à 10 : « Attribuer » explique la limite (10 en tout, pas par matière), rien n’est ajouté ni retiré");
    var srvFull = await t.evaluate(function (id) { try { window.FauxMode.out.assign(id, "calcul", { activity: "addition", level: "a0" }); return "accepté"; } catch (e) { return e.message; } }, IN);
    ok(/Dix exercices/.test(srvFull), "serveur : le onzième est refusé aussi en appel direct (" + srvFull + ")");
    await shot(t, "enseignant-375-limite-10");
    /* dépassement déjà présent : 11 exercices */
    await t.evaluate(function (id) { window.FauxMode.outForce = true; window.FauxMode.out.assign(id, "lecture", { type: "write", sons: ["m"] }); window.FauxMode.outForce = false; }, IN);
    await kid(t, "Amine", true); await kid(t, "Inaya", true); await sleep(300);
    v = await vign(t);
    ok(v.count === "0 sur 11 fait", "dépassement déjà présent (11) : « 0 sur 11 fait »");
    await box(t).locator(".hc-out-tog").click(); await sleep(150);
    await box(t).locator(".hc-out-add").click(); await sleep(250);
    s = await box(t).innerText(); d = await dump(t);
    ok((await vign(t)).rows === 11 && /Dix exercices hors classe au plus/.test(s) && d.assign.filter(function (a) { return a.student_id === IN && !a.removed_at; }).length === 11, "à 11 : les onze restent listés (aucun ancien exercice supprimé), l’ajout explique la limite");
    await box(t).locator(".hc-out-rm").first().click(); await sleep(350); await box(t).locator(".hc-out-rm").first().click(); await sleep(350);
    await give(t, [["Activité", "compr"]]);
    d = await dump(t);
    ok(d.assign.filter(function (a) { return a.student_id === IN && !a.removed_at; }).length === 10 && (await vign(t)).count === "0 sur 10 fait", "après deux retraits (9) : un nouvel exercice est de nouveau accepté (10)");
    /* lea : exercice de maths */
    await kid(t, "lea");
    var labBefore = await t.evaluate(function () { return JSON.stringify(window.__lab ? window.__lab.assignments : null); });
    await box(t).locator(".hc-out-add").click(); await sleep(200);
    await pick(t, "Matière", "calcul"); await sleep(150); await pick(t, "Activité", "addition"); await sleep(150);
    var lv = await t.locator('.hc-out-f:has(span:text-is("Étape")) select').inputValue();
    await box(t).locator(".hc-out-ok").click(); await sleep(450);
    d = await dump(t);
    var LE = d.assign[d.assign.length - 1];
    ok(LE.subject === "calcul" && LE.spec.activity === "addition" && LE.spec.level === lv && /Pas encore fait/.test(await box(t).innerText()), "lea : exercice de maths hors classe (addition, étape " + lv + ")");
    ok((await t.evaluate(function () { return JSON.stringify(window.__lab ? window.__lab.assignments : null); })) === labBefore, "l’exercice de maths donné EN CLASSE ne change pas");
    await shot(t, "enseignant-375-lea");
    ok(await t.evaluate(function () { var c = document.querySelector(".hc-out-cb"), l = c.closest("label"); return !!l && /Récompenses hors classe/.test(l.textContent) && c.getBoundingClientRect().width >= 18 && document.documentElement.scrollWidth <= window.innerWidth + 1; }), "téléphone : la case a son libellé, rien ne dépasse de l’écran");
    if (await t.locator(".pb-fback").count()) await t.locator(".pb-fback").first().click();
    await sleep(300);
    var main1 = await mainView(t), tiles = main1.kids;
    ok(main1.kids === main0.kids && main1.hc === 0 && !main1.txt, "après les attributions : vue principale et lignes des élèves inchangées, toujours rien sur le hors classe");
    /* préférence gardée : page enseignant rechargée */
    await t.reload(); await sleep(2600); await t.waitForFunction(function () { return !!window.CalcTeacher && document.querySelectorAll(".pb-kid").length >= 14; });
    await kid(t, "Lucas");
    ok(!(await box(t).locator(".hc-out-cb").isChecked()) && (await vign(t)).count === "0 sur 1 fait", "page rechargée : la case de Lucas est restée décochée, son exercice est toujours là");
    await kid(t, "Amine");
    ok(await box(t).locator(".hc-out-cb").isChecked(), "page rechargée : la case d’Amine est toujours cochée");
    await t.locator(".pb-fback").first().click(); await sleep(300);
    /* le mode hors classe est activé pour la classe (horaires par défaut : jusqu’à 16 h 30) */
    await t.locator(".class-more .more-btn").first().click(); await sleep(350); await t.locator("[data-hc]").first().click(); await sleep(450);
    await t.check("#hc-on"); await sleep(350); await t.click(".hc-x"); await sleep(200);
    ok(t.errs.length === 0, "enseignant : aucune erreur (" + t.errs.join(" | ") + ")");
    /* serveur sans la migration 20261227 : pas d’encart, rien de cassé */
    var ko = await page(ctx, "enseignants-test.html?teacher=1&role=teacher&pedago=1&horsko=1", 2600);
    await ko.waitForFunction(function () { return document.querySelectorAll(".pb-kid").length >= 14; });
    await ko.locator(".pb-kid", { hasText: "Amine" }).first().click(); await ko.locator(".pb-c1reg").waitFor(); await sleep(700);
    ok(!(await ko.locator("[data-hc-student]").isVisible().catch(function () { return false; })) && ko.errs.length === 0, "base sans la migration : l’encart n’apparaît pas, aucune erreur (" + ko.errs.join(" | ") + ")");
    await ko.close();

    console.log("\n=== B. Amine, Zoo de Lecture (récompenses actives ; en classe il a aussi un exercice « J’écris » donné pour la classe) ===");
    var U = "zoo-test.html?lirecartes=1&classe=c1&remed=write&hcid=" + AM;
    var z = await page(ctx, U);
    var a = await zoo(z);
    ok(!a.out && /L’exercice de ton maître/.test(a.text) && /J’écris/.test(a.text) && !/J’entends/.test(a.text) && !a.panel && !a.play && a.games, "lundi 10 h, en classe : l’exercice de classe (J’écris), aucun exercice ni espace hors classe");
    var official = a.off;
    var fc = await z.evaluate(async function (id) {
      var cl = window.supabase.createClient("x", "y"), r1 = await cl.rpc("student_out_done", { p_token: "tok", p_id: id, p_stats: {} }), r2 = await cl.rpc("student_out_play", { p_token: "tok" });
      __t.outGames(); var g = document.querySelectorAll("#out-games .out-game").length; var o = document.getElementById("out-games"); if (o) o.remove();
      return [r1.error && r1.error.message, r2.data && r2.data.reason, g];
    }, d.assign[0].id);
    ok(/EN_CLASSE/.test(fc[0] || "") && fc[1] === "class" && fc[2] === 0, "en classe, appels directs : « fait hors classe » refusé (EN_CLASSE), partie refusée, aucun jeu hors classe");
    ok((await dump(t)).assign[0].done_count === 0, "rien n’est marqué fait");
    /* après la classe */
    await clock(t, "2026-12-07T17:00"); await z.reload(); await sleep(1300); await closeWelcome(z);
    a = await zoo(z);
    ok(a.out && /J’entends/.test(a.text) && !/J’écris/.test(a.text) && !a.games && !a.coins, "lundi 17 h, hors classe : seulement l’exercice attribué hors classe (J’entends) ; l’exercice de classe (J’écris) n’est pas proposé");
    ok(!a.play && a.credits === 0 && a.nst === 0, "au départ : ni autocollant, ni partie");
    await shot(z, "lecture-375-accueil");
    /* fin AVEC des erreurs (série ratée) */
    await z.click("#home-body .home-next"); await sleep(500);
    await endPhono(z, 6); await sleep(900);
    var end = await z.evaluate(function () { return document.getElementById("phono-body").innerText.replace(/\s+/g, " "); });
    a = await zoo(z); d = await dump(t);
    ok(/Exercice fait/.test(end) && !/pièce/i.test(end) && !/acquis|validé|médaille/i.test(end), "série terminée avec 6 erreurs : « Exercice fait », ni pièce ni validation (" + end.slice(0, 110) + ")");
    ok(d.assign[0].done_count === 1 && !!d.assign[0].done_at && d.gains.length === 1 && d.gains[0].assign_id === d.assign[0].id && !d.gains[0].played_at, "serveur : « fait hors classe » enregistré malgré les erreurs ; exactement un autocollant et une partie");
    ok(a.gain && a.credits === 1 && a.nst === 1 && /autocollant/i.test(end) && await z.locator("#out-play-now").isVisible() && await z.locator("#out-keep").isVisible(), "élève : autocollant gagné, choix « Jouer maintenant » ou « Garder ma partie »");
    ok(a.off === official && a.pra === null && a.claims === 0, "progression de classe, pièces et parties de classe inchangées ; aucun cadeau ni score réclamé");
    await shot(z, "lecture-375-gain");
    await z.click("#out-keep"); await sleep(600);
    a = await zoo(z);
    ok(a.home && a.play && a.stickers === 1 && /J’écoute/.test(a.text) && /Déjà faits/.test(a.text), "« Garder ma partie » : accueil, autocollant rangé, bouton de jeu (1 partie), exercice suivant (J’écoute)");
    await shot(z, "lecture-375-partie-gardee");
    /* répétition : refaire le même exercice */
    await z.locator(".out-panel button", { hasText: "Refaire" }).first().click(); await sleep(500);
    await endPhono(z, 0); await sleep(900);
    a = await zoo(z); d = await dump(t);
    ok(d.gains.length === 1 && a.credits === 1 && a.nst === 1 && !a.gain, "refaire l’exercice (réussi cette fois) : aucun nouvel autocollant, aucune nouvelle partie");
    /* envois répétés et simultanés (page trafiquée, double toucher) */
    var conc = await z.evaluate(async function (id) {
      var cl = window.supabase.createClient("x", "y"), all = [];
      for (var i = 0; i < 6; i++) all.push(cl.rpc("student_out_done", { p_token: "tok", p_id: id, p_stats: { ok: true } }));
      var r = await Promise.all(all); return r.filter(function (x) { return x.data && x.data.gain; }).length;
    }, d.assign[0].id);
    d = await dump(t);
    ok(conc === 0 && d.gains.length === 1, "six envois simultanés du même exercice : toujours un seul gain");
    /* actualisation */
    await z.reload(); await sleep(1300); await closeWelcome(z);
    a = await zoo(z);
    ok(a.out && a.play && a.credits === 1 && a.stickers === 1 && /J’écoute/.test(a.text), "actualisation : un autocollant, une partie, même exercice suivant");
    /* la partie : jouée une seule fois */
    ok(await z.evaluate(function () { __t.playGame("memory", "s-moi"); return !document.getElementById("v-home").hidden; }), "lancer un jeu sans passer par la partie gagnée : rien ne se passe");
    await z.click("#out-play"); await sleep(350);
    ok(await z.locator("#out-games").isVisible() && (await z.locator("#out-games .out-game").count()) === 8, "« Jouer ma partie » : fenêtre des jeux hors classe (les jeux du Zoo)");
    await shot(z, "lecture-375-jeux");
    await z.locator('#out-games .out-game[data-game="memory"]').click(); await sleep(900);
    a = await zoo(z); d = await dump(t);
    ok(!a.home && await z.evaluate(function () { return !document.getElementById("v-jeu").hidden; }) && a.credits === 0 && !!d.gains[0].played_at, "choisir un jeu : la partie est consommée par le serveur, le jeu démarre");
    await z.evaluate(function () { __t.finishScore("s-moi", document.getElementById("game-area"), "memory", 3); }); await sleep(700);
    a = await zoo(z);
    ok(a.off === official && a.claims === 0 && !/pièce d’or/.test(await z.evaluate(function () { return document.getElementById("v-jeu").innerText; })), "fin de partie : ni pièce, ni record, ni score envoyé, rien dans la progression de classe");
    await z.evaluate(function () { document.getElementById("game-back").click(); }); await sleep(600);
    a = await zoo(z);
    ok(a.home && !a.play && a.stickers === 1, "retour : accueil hors classe, plus de partie, l’autocollant reste");
    var again = await z.evaluate(async function () {
      var cl = window.supabase.createClient("x", "y"), r = await cl.rpc("student_out_play", { p_token: "tok" });
      __t.playGame("memory", "s-moi"); __t.show("jeux"); __t.show("jeu"); __t.show("boutique");
      return [r.data && r.data.reason, !document.getElementById("v-home").hidden];
    });
    ok(again[0] === "none" && again[1], "seconde partie demandée, liens directs vers les jeux et la boutique : refusés (une partie = une fois)");
    /* deuxième exercice : « Jouer maintenant » */
    await z.click("#home-body .home-next"); await sleep(500);
    ok(await z.evaluate(function () { return !document.getElementById("v-audition").hidden; }), "le gros bouton lance le deuxième exercice hors classe (J’écoute)");
    await z.evaluate(function () { __t.LS.run.failed = 0; __t.listenEnd(); }); await sleep(900);
    a = await zoo(z); d = await dump(t);
    ok(a.gain && d.gains.length === 2 && a.credits === 1 && a.nst === 2, "deuxième exercice fait : deuxième autocollant, une nouvelle partie");
    await z.click("#out-play-now"); await sleep(500);
    ok(await z.locator("#out-games").isVisible(), "« Jouer maintenant » : ouvre les jeux hors classe");
    await z.evaluate(function () { var o = document.getElementById("out-games"), x = o.querySelector(".secondary:not(.out-game)"); if (x) x.click(); else o.remove(); __t.show("home"); }); await sleep(500);
    a = await zoo(z);
    ok(a.credits === 1 && /Tu as fait tes exercices/.test(a.text), "fermer sans choisir de jeu : la partie est gardée ; tous les exercices sont faits");
    ok(a.off === official && a.pra === null, "toujours aucune trace dans la progression de classe");
    /* l’enseignant décoche la case d’Amine : plus de jeu ni de nouveau gain, les gains passés restent */
    await kid(t, "Amine", true);
    v = await vign(t);
    ok(v.count === "2 sur 2 faits" && !v.open, "fiche d’Amine, vignette repliée : « 2 sur 2 faits »");
    await box(t).locator(".hc-out-tog").click(); await sleep(150);
    s = (await box(t).innerText()).replace(/\s+/g, " ").replace(/Parties gagnées par exercice réussi/g, "");   /* libellé du réglage (20261228), pas un statut */
    ok(/Fait hors classe/.test(s) && !/Pas encore fait/.test(s) && /2 autocollants/.test(s) && /1 partie gardée/.test(s) && !/acquis|validé|réussi/i.test(s), "fiche d’Amine : « Fait hors classe » pour ses deux exercices, 2 autocollants, 1 partie gardée ; jamais « acquis » (" + s.slice(100, 300) + ")");
    await shot(t, "enseignant-375-amine-fait");
    await box(t).locator(".hc-out-cb").uncheck(); await sleep(400);
    await z.reload(); await sleep(1300); await closeWelcome(z);
    a = await zoo(z); d = await dump(t);
    var off = await z.evaluate(async function () { var cl = window.supabase.createClient("x", "y"), r = await cl.rpc("student_out_play", { p_token: "tok" }); __t.outGames(); var g = document.querySelectorAll("#out-games .out-game").length; var o = document.getElementById("out-games"); if (o) o.remove(); return [r.data && r.data.reason, g]; });
    ok(!a.play && off[0] === "off" && off[1] === 0 && a.stickers === 2 && d.gains.length === 2 && !d.gains[1].played_at, "case décochée : plus d’accès au jeu hors classe ; les autocollants et la partie gardée ne sont pas effacés");
    await box(t).locator(".hc-out-cb").check(); await sleep(400);
    await z.reload(); await sleep(1300); await closeWelcome(z);
    ok((await zoo(z)).play, "case recochée : la partie gardée est de nouveau jouable");
    /* le lendemain en classe */
    await clock(t, "2026-12-08T09:00"); await z.reload(); await sleep(1500);
    a = await zoo(z);
    var cls = await z.evaluate(async function () { var cl = window.supabase.createClient("x", "y"), r = await cl.rpc("student_out_play", { p_token: "tok" }); return r.data && r.data.reason; });
    ok(!a.out && !a.panel && !a.play && cls === "class" && a.games && /J’écris/.test(a.text), "mardi 9 h, en classe : ni autocollant ni partie hors classe, l’exercice de classe (J’écris) est toujours à faire");
    var po = JSON.parse(official), pn = JSON.parse(a.off);
    ok(pn.credits === po.credits && JSON.stringify(pn.phono || null) === JSON.stringify(po.phono || null) && JSON.stringify(pn.listen || null) === JSON.stringify(po.listen || null) && JSON.stringify(pn.remed || null) === JSON.stringify(po.remed || null) && (pn.results || []).length === (po.results || []).length,
      "en classe : parties de jeu, sons entendus / écoutés, lectures et exercice de classe comme avant le travail hors classe (rien n’est passé en classe)");
    ok(z.errs.length === 0, "Lecture : aucune erreur (" + z.errs.join(" | ") + ")");
    await z.close();

    console.log("\n=== C. Lucas, Zoo de Lecture (récompenses décochées) ===");
    await clock(t, "2026-12-08T17:00");
    var l = await page(ctx, "zoo-test.html?lirecartes=1&classe=c1&eleve=lucas&hcid=" + LU);
    await closeWelcome(l);
    a = await zoo(l);
    ok(a.out && /J’entends/.test(a.text) && !/J’écoute/.test(a.text), "hors classe : son exercice à lui seulement (pas ceux d’Amine)");
    official = a.off;
    await l.click("#home-body .home-next"); await sleep(500);
    await endPhono(l, 4); await sleep(900);
    end = await l.evaluate(function () { return document.getElementById("phono-body").innerText.replace(/\s+/g, " "); });
    a = await zoo(l); d = await dump(t);
    var mine = d.assign.filter(function (x) { return x.student_id === LU && !x.removed_at; })[0];
    ok(/Exercice fait/.test(end) && !a.gain && !/autocollant/i.test(end) && mine.done_count === 1 && !!mine.done_at && d.gains.filter(function (g) { return g.student_id === LU; }).length === 0,
      "exercice terminé avec 4 erreurs, case décochée : « Fait hors classe » enregistré, ni autocollant ni partie");
    await l.evaluate(function () { __t.show("home"); }); await sleep(600);
    a = await zoo(l);
    off = await l.evaluate(async function () { var cl = window.supabase.createClient("x", "y"), r = await cl.rpc("student_out_play", { p_token: "tok" }); return r.data && r.data.reason; });
    ok(!a.play && a.nst === 0 && off === "off" && a.off === official, "pas de bouton de jeu, partie refusée ; progression de classe inchangée");
    await shot(l, "lecture-375-lucas-sans-recompense");
    /* l’enseignant coche ensuite : pas de gain rétroactif */
    await kid(t, "Lucas");
    s = (await box(t).innerText()).replace(/\s+/g, " ");
    ok(/Fait hors classe/.test(s) && !/autocollant ·/.test(s.replace(/un autocollant et une partie/, "")), "fiche de Lucas : « Fait hors classe », aucun gain");
    await box(t).locator(".hc-out-cb").check(); await sleep(400);
    await l.reload(); await sleep(1300); await closeWelcome(l);
    await l.locator(".out-panel button", { hasText: "Refaire" }).first().click(); await sleep(500);
    await endPhono(l, 0); await sleep(900);
    a = await zoo(l); d = await dump(t);
    ok(!a.gain && a.credits === 0 && d.gains.filter(function (g) { return g.student_id === LU; }).length === 0, "case cochée après coup, exercice refait : pas de gain rétroactif (seul le premier achèvement compte)");
    ok(l.errs.length === 0, "Lucas : aucune erreur (" + l.errs.join(" | ") + ")");
    await l.close();

    console.log("\n=== D. lea, Zoo de Calcul (en classe elle a un exercice de soustraction donné pour la classe) ===");
    await clock(t, "2026-12-09T08:45");   /* mercredi : pas de classe, mais on vérifie d’abord un moment de classe : jeudi 10 h */
    await clock(t, "2026-12-10T10:00");
    var KU = "labo-calcul-test.html?classe=c1&assignment=1&hcid=" + LE.student_id;
    var k = await page(ctx, KU);
    var c = await calc(k);
    ok(!c.out && /Exercice donné par ton enseignant/.test(c.text) && /Soustraction/.test(c.text) && !c.play, "jeudi 10 h, en classe : l’exercice de classe (soustraction), rien du hors classe");
    await k.close();
    await clock(t, "2026-12-10T17:00");
    k = await page(ctx, KU);
    if (await k.locator(".home-welcome .go-next").count()) { await k.click(".home-welcome .go-next"); await sleep(200); }
    c = await calc(k);
    ok(c.out && /Addition/i.test(c.text) && !/Soustraction/.test(c.text) && !c.games && !c.play, "jeudi 17 h, hors classe : seulement l’exercice attribué hors classe (addition), pas celui de la classe (" + c.text.slice(0, 120) + ")");
    await shot(k, "calcul-375-accueil");
    var levels = c.levels, coins = c.coins, pending = c.pending;
    var forged = await k.evaluate(async function () {
      var cl = window.supabase.createClient("x", "y");
      var r1 = await cl.rpc("lab_student_submit_round", { p_token: "tok", p_round: "11111111-1111-4111-8111-111111111111", p_activity: "soustraction", p_level: "s0", p_correct: 10, p_total: 10, p_stats: {} });
      return r1.error && r1.error.message;
    });
    ok(/HORS_CLASSE/.test(forged || ""), "appel direct : la série de l’exercice de CLASSE est refusée hors classe (HORS_CLASSE)");
    await k.click("#view .home-next"); await sleep(400);
    await play(k, 3);
    c = await calc(k); d = await dump(t);
    var lea = d.assign.filter(function (x) { return x.id === LE.id; })[0], lg = d.gains.filter(function (g) { return g.assign_id === LE.id; });
    ok(/Exercice fait/.test(c.text) && !c.evo && !/pièce/.test(c.text) && lea.done_count === 1 && lg.length === 1, "série finie avec 3 erreurs : « Exercice fait », fait hors classe enregistré, un autocollant et une partie");
    ok(c.gain && await k.locator("#out-play-now").isVisible() && await k.locator("#out-keep").isVisible(), "choix « Jouer maintenant » ou « Garder ma partie »");
    ok(c.asg === false && c.levels === levels && c.coins === coins && c.pending === pending, "serveur du calcul : exercice de classe pas consommé, étapes, pièces et gains de classe inchangés");
    await shot(k, "calcul-375-gain");
    await k.click("#out-keep"); await sleep(500);
    c = await calc(k);
    ok(c.play && /Déjà faits/.test(c.text), "« Garder ma partie » : accueil, bouton « Mes jeux hors classe (1) », exercice rangé dans « Déjà faits »");
    /* refaire : pas de second gain */
    await k.locator("#view button", { hasText: "Refaire" }).first().click(); await sleep(400);
    await play(k, 0);
    d = await dump(t);
    ok(d.gains.filter(function (g) { return g.assign_id === LE.id; }).length === 1, "refaire l’exercice de maths : aucun nouveau gain");
    await k.evaluate(function () { document.querySelector('[data-go="home"]').click(); }); await sleep(400);
    /* la partie se joue dans les jeux du Zoo, en cadre isolé */
    await k.click("#out-play"); await sleep(1800);
    c = await calc(k);
    var fr = k.frames().filter(function (f) { return /vue=horsjeu/.test(f.url()); })[0];
    ok(c.frame && !!fr && await fr.locator("#out-games").isVisible() && (await fr.locator("#out-games .out-game").count()) === 8, "« Mes jeux hors classe » : les jeux du Zoo dans un cadre, sans boutique ni salle de jeux de classe");
    await shot(k, "calcul-375-jeux");
    await fr.locator('#out-games .out-game[data-game="memory"]').click(); await sleep(1000);
    d = await dump(t);
    ok(!!d.gains.filter(function (g) { return g.assign_id === LE.id; })[0].played_at && await fr.evaluate(function () { return !document.getElementById("v-jeu").hidden; }), "choisir un jeu : partie consommée une fois, le jeu démarre");
    ok(await fr.evaluate(function () { return window.__srv.calls.filter(function (x) { return /claim|submit_score/.test(x); }).length === 0; }), "dans le cadre : aucun cadeau ni score réclamé");
    await k.evaluate(function () { document.querySelector('[data-go="home"]').click(); }); await sleep(600);
    c = await calc(k);
    ok(!c.frame && !c.play && c.levels === levels && c.coins === coins, "retour à « Mes exercices » : plus de partie ; étapes et pièces du calcul inchangées");
    ok(k.errs.length === 0, "Calcul : aucune erreur (" + k.errs.join(" | ") + ")");
    await k.close();
    /* en classe le lendemain */
    await clock(t, "2026-12-11T10:00");
    k = await page(ctx, KU);
    c = await calc(k);
    ok(!c.out && !c.play && c.games && /Exercice donné par ton enseignant/.test(c.text) && /Soustraction/.test(c.text), "vendredi 10 h, en classe : l’exercice de classe est toujours là, rien du hors classe");
    await k.close();

    console.log("\n=== E. Enseignant : statut et compteurs ===");
    await kid(t, "lea");
    s = (await box(t).innerText()).replace(/\s+/g, " ");
    ok(/Fait hors classe/.test(s) && /1 autocollant/.test(s) && !/acquis|validé/i.test(s), "fiche de lea : « Fait hors classe », 1 autocollant (" + s.slice(100, 260) + ")");
    await t.locator(".pb-fback").first().click(); await sleep(300);
    await t.getByRole("button", { name: /Actualiser/ }).first().click(); await sleep(900);
    ok((await t.evaluate(function () { return [].map.call(document.querySelectorAll(".pb-kid"), function (x) { return x.innerText; }).join("#"); })) === tiles, "Ma classe : les tuiles des élèves (sons validés, étapes, alertes) sont les mêmes qu’avant le travail hors classe");
    ok(t.errs.length === 0, "enseignant : aucune erreur (" + t.errs.join(" | ") + ")");
  } catch (e) { bad++; console.log("ÉCHEC (arrêt) " + (e && e.stack || e)); }
  await b.close(); srv.kill();
  console.log(bad ? "\n=== " + bad + " ÉCHEC(S) sur " + n + " ===" : "\n=== EXERCICES HORS CLASSE : " + n + " CONTRÔLES PASSENT ===");
  process.exit(bad ? 1 : 0);
})();
