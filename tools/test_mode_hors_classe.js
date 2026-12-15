/* Mode hors classe (docs/mode-hors-classe/) : joué dans un vrai navigateur, sur les faux serveurs, avec des profils fictifs.
   Le réglage est fait par les vrais gestes de l’enseignant (Ma classe › ⋯ › Régler le mode hors classe), puis les écrans élèves
   (Lecture et Calcul) sont ouverts sur la même classe (zoo-test.html?classe=c1) avec une horloge simulée (FauxMode.setNow).
   Usage (depuis la racine) : python3 tools/build_test_pages.py && node tools/test_mode_hors_classe.js
   Lance lui-même un petit serveur sur le port 8772 (tools/test-site), Chromium sans fenêtre, écran de téléphone 375 × 667. */
var path = require("path"), cp = require("child_process"), pw = require("playwright");
var ROOT = path.join(__dirname, ".."), PORT = 8772, BASE = "http://127.0.0.1:" + PORT + "/", bad = 0, n = 0;
var PHONE = { width: 375, height: 667 };
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function ok(c, t) { n++; if (!c) bad++; console.log((c ? "OK    " : "ÉCHEC ") + t); }
async function page(ctx, url, wait) {
  var p = await ctx.newPage(); p.errs = [];
  p.on("pageerror", function (e) { p.errs.push(e.message); });
  p.on("dialog", function (d) { p.errs.push("alerte : " + d.message()); d.dismiss(); });
  /* fausse voix : on note ce que la tablette dit à voix haute */
  await p.addInitScript(function () {
    window.__said = [];
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    var stub = { speak: function (u) { window.__said.push(String(u.text)); if (u.onend) setTimeout(u.onend, 5); }, cancel: function () {}, getVoices: function () { return []; }, speaking: false, pending: false, addEventListener: function () {} };
    Object.defineProperty(window, "speechSynthesis", { value: stub, configurable: true });
  });
  await p.goto(BASE + url); await sleep(wait || 1300);
  return p;
}
var vis = function (p, sel) { return p.evaluate(function (s) { var e = document.querySelector(s); return !!e && !e.hidden && getComputedStyle(e).display !== "none" && e.getClientRects().length > 0; }, sel); };
var clock = function (p, w) { return p.evaluate(function (x) { window.FauxMode.setNow(x); }, w); };
var hcText = function (p) { return p.evaluate(function () { var e = document.querySelector(".hc-now"); return e ? e.innerText.replace(/\s+/g, " ") : ""; }); };
var hcMsg = function (p) { return p.evaluate(function () { return document.querySelector(".hc-msg").textContent; }); };
async function openPanel(p) {
  await p.locator(".class-more .more-btn").first().click(); await sleep(350);
  await p.locator("[data-hc]").first().click(); await sleep(450);
}
/* Zoo de Lecture : état utile de l’accueil */
function zoo(p) {
  return p.evaluate(function () {
    function shown(s) { return [].slice.call(document.querySelectorAll(s)).some(function (e) { return !e.hidden && getComputedStyle(e).display !== "none" && e.getClientRects().length > 0; }); }
    var h = document.getElementById("home-body");
    return { out: __t.getOut(), home: !!__t.getHome(), badge: shown("#home-badge") ? document.getElementById("home-badge").textContent.trim() : "", text: h ? h.innerText.replace(/\s+/g, " ") : "",
      homeVisible: !document.getElementById("v-home").hidden, games: shown('[data-go="jeux"]'), shop: shown('[data-go="boutique"]'), cards: shown('[data-go="cartes"]'), prog: shown('[data-go="progres"]'),
      coins: shown("#top-coins"), welcome: shown(".home-welcome"), off: JSON.stringify(__srv.me.progress), pra: __srv.me.practice || null, v: __srv.version,
      claims: __srv.calls.filter(function (c) { return /claim|submit_score/.test(c); }).length, navHome: (document.querySelector('#bottom-nav [data-go="home"]') || {}).textContent };
  });
}
async function closeWelcome(p) { if (await vis(p, ".home-welcome")) { await p.click(".home-welcome .go-next"); await sleep(150); } }
/* Zoo de Calcul : joue la série en cours avec les bonnes réponses */
async function play(p) {
  for (var k = 0; k < 80; k++) {
    var st = await p.evaluate(function () {
      var R = window.__R, bs = [].slice.call(document.querySelectorAll("#view .choice")); if (!bs.length || !R || !R.qs || !R.qs[R.i]) return "fin";
      var a = String(R.qs[R.i].answer), good = bs.filter(function (x) { return x.textContent === a && !x.disabled; })[0];
      if (good) { good.click(); return "juste"; } return "attente";
    });
    await sleep(st === "fin" ? 250 : 90);
    if (st === "fin" && k > 3 && !(await p.evaluate(function () { return /Je range ton résultat/.test(document.getElementById("view").innerText); }))) break;
  }
  await sleep(500);
}
function calc(p) {
  return p.evaluate(function () {
    function shown(s) { return [].slice.call(document.querySelectorAll(s)).some(function (e) { return !e.hidden && getComputedStyle(e).display !== "none" && e.getClientRects().length > 0; }); }
    var L = window.__lab;
    return { text: document.getElementById("view").innerText.replace(/\s+/g, " "), out: document.body.classList.contains("mode-out"), badge: shown("#home-badge") ? document.getElementById("home-badge").textContent.trim() : "",
      games: shown('[data-go="jeux"]'), shop: shown('[data-go="boutique"]'), cards: shown('[data-go="cartes"]'), prog: shown('[data-go="progres"]'), frame: !!document.getElementById("zoo-frame"),
      welcome: shown(".home-welcome"), levels: JSON.stringify(L.me.levels), coins: L.me.coins, pending: L.pending, asg: L.assignments.s1 ? !!L.assignments.s1.done : null, refused: L.refused, homeRounds: L.homeRounds || 0, evo: shown(".evo") };
  });
}

(async function () {
  var srv = cp.spawn("python3", ["-m", "http.server", String(PORT), "--bind", "127.0.0.1", "--directory", path.join(ROOT, "tools/test-site")], { stdio: "ignore" });
  await sleep(700);
  var b = await pw.chromium.launch();
  try {
    /* Un seul « appareil » : le stockage du navigateur est partagé entre la page enseignant et les pages élèves (même faux serveur de mode) */
    var ctx = await b.newContext({ viewport: PHONE, reducedMotion: "reduce", locale: "fr-FR", hasTouch: true });

    console.log("\n=== A. Enseignant : réglage dans Ma classe (téléphone 375 × 667) ===");
    var t = await page(ctx, "enseignants-test.html?teacher=1&role=teacher&pedago=1", 2600);
    await t.evaluate(function () { window.FauxMode.reset(); window.FauxMode.setNow("2026-12-07T10:00"); });   /* lundi 7 décembre 2026, 10 h */
    await t.locator(".class-more .more-btn").first().click(); await sleep(400);
    ok(/Désactivé/.test(await t.evaluate(function () { return document.querySelector(".hc-chip").textContent; })), "panneau de la classe : « Désactivé » tant que rien n’est réglé");
    await t.locator("[data-hc]").first().click(); await sleep(450);
    ok(/Désactivé pour cette classe/.test(await hcText(t)) && !(await t.isChecked("#hc-on")), "réglage : désactivé pour une classe existante");
    ok(await t.evaluate(function () { var c = document.querySelector(".hc-card"); return c.getAttribute("role") === "dialog" && c.getAttribute("aria-modal") === "true" && !!document.getElementById(c.getAttribute("aria-labelledby")) && document.activeElement === document.getElementById("hc-title"); }), "accessibilité : fenêtre nommée, focus sur le titre");
    ok((await t.evaluate(function () { return window.FauxMode.calls.length; })) === 0 && (await t.evaluate(function () { return window.FauxMode.info("c1").mode; })) === "legacy", "ouvrir le réglage n’écrit rien");
    await t.check("#hc-on"); await sleep(350);
    var s = await hcText(t);
    ok(/mode classe/.test(s) && /heures de classe habituelles/.test(s) && /lundi 7 décembre à 16 h 30 → hors classe/.test(s), "activation à 10 h : mode classe, source « heures de classe », prochain changement 16 h 30 (" + s + ")");
    ok(await t.evaluate(function () { var c = window.FauxMode.calls[0].patch; return c.protection === "auto" && c.outside === true && !!c.schedule; }), "activation : hors classe demandé au serveur avec les horaires par défaut");
    /* plusieurs créneaux par jour : lundi matin + après-midi */
    await t.fill('[data-day="1"] input[aria-label="Lundi, créneau 1, fin"]', "11:30"); await t.dispatchEvent('[data-day="1"] input[aria-label="Lundi, créneau 1, fin"]', "change"); await sleep(300);
    await t.click('[data-day="1"] .hc-add'); await sleep(350);
    s = await hcText(t);
    ok((await t.evaluate(function () { return JSON.stringify(window.FauxMode.get("c1").schedule["1"]); })) === '[["08:30","11:30"],["13:30","16:30"]]' && /à 11 h 30 → hors classe/.test(s), "deux créneaux le lundi : 8 h 30–11 h 30 et 13 h 30–16 h 30, prochain changement 11 h 30");
    /* mercredi matin ajouté puis retiré */
    await t.click('[data-day="3"] .hc-add'); await sleep(300);
    ok((await t.evaluate(function () { return JSON.stringify(window.FauxMode.get("c1").schedule["3"]); })) === '[["08:30","16:30"]]', "mercredi : créneau ajouté");
    await t.click('[data-day="3"] .hc-del'); await sleep(300);
    ok(!(await t.evaluate(function () { return window.FauxMode.get("c1").schedule["3"]; })), "mercredi : créneau retiré, jour hors classe");
    /* créneau incorrect : refusé avec un message, rien d’enregistré */
    var before = await t.evaluate(function () { return JSON.stringify(window.FauxMode.get("c1").schedule); });
    await t.fill('[data-day="2"] input[aria-label="Mardi, créneau 1, fin"]', "07:00"); await t.dispatchEvent('[data-day="2"] input[aria-label="Mardi, créneau 1, fin"]', "change"); await sleep(300);
    ok(/finir après son début/.test(await hcMsg(t)) && (await t.evaluate(function () { return JSON.stringify(window.FauxMode.get("c1").schedule); })) === before, "créneau qui finit avant son début : message clair, rien d’enregistré");
    await t.fill('[data-day="2"] input[aria-label="Mardi, créneau 1, fin"]', "16:30"); await t.dispatchEvent('[data-day="2"] input[aria-label="Mardi, créneau 1, fin"]', "change"); await sleep(300);
    /* vacances datées */
    await t.click("#hc-hol-add"); await sleep(350);
    await t.fill('.hc-hol input[type="date"] >> nth=0', "2026-12-19"); await t.dispatchEvent('.hc-hol input[type="date"] >> nth=0', "change"); await sleep(300);
    await t.fill('.hc-hol input[type="date"] >> nth=1', "2027-01-03"); await t.dispatchEvent('.hc-hol input[type="date"] >> nth=1', "change"); await sleep(300);
    await t.fill('.hc-hol input[type="text"]', "Noël"); await t.dispatchEvent('.hc-hol input[type="text"]', "change"); await sleep(300);
    ok((await t.evaluate(function () { return JSON.stringify(window.FauxMode.get("c1").holidays); })) === '[{"from":"2026-12-19","to":"2027-01-03","label":"Noël"}]', "vacances de Noël enregistrées (19 décembre au 3 janvier)");
    ok(/mode classe/.test(await hcText(t)), "vacances à venir : toujours en mode classe aujourd’hui");
    /* exception du jour */
    await t.click("#hc-ov-home"); await sleep(350);
    s = await hcText(t);
    ok(/hors classe/.test(s) && /exception d’aujourd’hui/.test(s) && /mardi 8 décembre à 8 h 30 → mode classe/.test(s), "exception « hors classe jusqu’à ce soir » : mode, source et reprise affichés (" + s + ")");
    ok((await t.getAttribute("#hc-ov-home", "aria-pressed")) === "true" && await vis(t, "#hc-ov-none"), "exception : bouton marqué actif, annulation proposée");
    await t.click("#hc-ov-none"); await sleep(350);
    ok(/mode classe/.test(await hcText(t)) && !(await vis(t, "#hc-ov-none")), "exception annulée : retour aux horaires");
    ok(await t.evaluate(function () { return [].slice.call(document.querySelectorAll(".hc-card input, .hc-card button")).every(function (e) { return (e.getAttribute("aria-label") || e.textContent.trim() || (e.id && document.querySelector('label[for="' + e.id + '"]')) || e.closest("label")); }); }), "accessibilité : chaque champ et chaque bouton a un nom");
    ok(await t.evaluate(function () { var c = document.querySelector(".hc-card"); return [].slice.call(c.querySelectorAll("*")).every(function (e) { return e.getBoundingClientRect().right <= 376; }); }), "téléphone : rien ne dépasse de l’écran");
    ok(await t.evaluate(function () { return [].slice.call(document.querySelectorAll(".hc-card button")).filter(function (e) { return e.offsetParent; }).every(function (e) { return e.getBoundingClientRect().height >= 38; }); }), "téléphone : boutons assez grands pour le doigt");
    await t.keyboard.press("Escape"); await sleep(250);
    ok(!(await vis(t, ".hc-card")), "Échap ferme le réglage");
    /* le soir : le panneau montre hors classe et la reprise du lendemain */
    await clock(t, "2026-12-07T17:00");
    await openPanel(t);
    s = await hcText(t);
    ok(/hors classe/.test(s) && /en dehors des heures de classe/.test(s) && /mardi 8 décembre à 8 h 30/.test(s), "lundi 17 h : hors classe, source « en dehors des heures », reprise mardi 8 h 30");
    await t.click(".hc-x"); await sleep(200);
    /* deux classes indépendantes ; classe d’un autre enseignant refusée */
    var two = await t.evaluate(async function () {
      var c = window.ZooPedaCtx().client, other = await c.rpc("teacher_class_mode_get", { p_class: "c2" }), w = await c.rpc("teacher_class_mode_set", { p_class: "c2", p_patch: { outside: true } });
      return { c2: window.FauxMode.info("c2").mode, get: other.error && other.error.message, set: w.error && w.error.message };
    });
    ok(two.c2 === "legacy", "classe c2 : non réglée, fonctionnement historique pendant que c1 est hors classe");
    ok(/refusé/.test(two.get || "") && /refusé/.test(two.set || ""), "classe d’un autre enseignant : lecture et réglage refusés");
    ok(t.errs.length === 0, "enseignant : aucune erreur (" + t.errs.join(" | ") + ")");
    /* serveur sans la migration : rien de cassé, le bouton est neutralisé */
    var ko = await page(ctx, "enseignants-test.html?teacher=1&role=teacher&pedago=1&modeko=1", 2600);
    await ko.locator(".class-more .more-btn").first().click(); await sleep(500);
    ok(/pas encore disponible/.test(await ko.evaluate(function () { return document.querySelector(".hc-chip").textContent; })) && await ko.evaluate(function () { return document.querySelector("[data-hc]").disabled; }), "base sans la migration : « pas encore disponible », bouton neutralisé");
    ok(ko.errs.length === 0, "base sans la migration : aucune erreur (" + ko.errs.join(" | ") + ")");
    await ko.close();

    console.log("\n=== B. Élève, Zoo de Lecture (classe c1, exercice donné : J’entends, sons voyelles et m) ===");
    /* depuis la migration 20261227, seuls les exercices attribués HORS CLASSE sont proposés hors classe : on les pose ici (les gestes de l’enseignant sont joués dans tools/test_hors_classe_exercices.js) */
    await t.evaluate(function () {
      var o = window.FauxMode.out;
      o.assign("s-moi", "lecture", { type: "phono", sons: ["voy", "m"] });
      o.assign("multi", "lecture", { type: "phono", sons: ["voy"] }); o.assign("multi", "lecture", { type: "listen", sons: ["m"] }); o.assign("multi", "lecture", { type: "write", sons: ["m"] });
      o.assign("s1", "calcul", { activity: "soustraction", level: "s0" });
    });
    await clock(t, "2026-12-07T10:00");
    var z = await page(ctx, "zoo-test.html?lirecartes=1&classe=c1&remed=phono");
    var a = await zoo(z);
    ok(!a.out && !a.home && !a.badge && a.games && a.coins, "lundi 10 h (créneau) : mode classe, mission, jeux et pièces comme d’habitude");
    var official = a.off;
    /* pause de midi, tablette restée ouverte sur l’accueil : la vérification recharge en hors classe */
    await clock(t, "2026-12-07T11:30");
    await z.evaluate(function () { return __t.modeCheck(true); }); await sleep(1800);
    a = await zoo(z);
    ok(a.out && a.badge === "🏠 Hors classe", "11 h 30 (fin du créneau), tablette ouverte : passage en hors classe, pastille « Hors classe »");
    ok(a.welcome && await z.evaluate(function () { var d = document.querySelector(".home-welcome"); return d.getAttribute("role") === "dialog" && d.getAttribute("aria-modal") === "true" && /exercices donnés/.test(d.textContent); }), "message d’explication affiché au changement (fenêtre accessible)");
    await z.click(".home-welcome .secondary"); await sleep(250);
    ok(await z.evaluate(function () { return window.__said.some(function (x) { return /exercices donnés par ton maître/.test(x); }); }), "audio : le message d’explication est lu par 🔊");
    await closeWelcome(z);
    a = await zoo(z);
    ok(/L’exercice de ton maître/.test(a.text) && /J’entends/.test(a.text), "accueil : seulement l’exercice donné par l’enseignant");
    ok(!a.games && !a.shop && !a.cards && !a.prog && !a.coins, "mission, cartes, progression, jeux, boutique et pièces en pause (menus cachés)");
    ok(/Mes exercices/.test(a.navHome || ""), "le bouton « Ma mission » devient « Mes exercices »");
    ok(await z.evaluate(function () { return __t.mission("s-moi").kind === "remed" && __t.nextStep("s-moi") === null; }), "la mission du parcours n’est plus proposée");
    /* liens directs et écrans du parcours */
    var direct = await z.evaluate(function () {
      return ["jeux", "boutique", "cartes", "reconnues", "ecrites", "progres", "roue", "audition", "dictee", "lecture", "phono", "compr", "gs", "jeu", "vocabulaire"].filter(function (v) { __t.show(v); return document.getElementById("v-home").hidden; });
    });
    ok(direct.length === 0, "liens directs vers les écrans du parcours, des jeux et de la boutique : tous ramènent à l’accueil (" + direct.join(",") + ")");
    await z.click("#home-body .home-say"); await sleep(250);
    ok(await z.evaluate(function () { return window.__said.some(function (x) { return /exercice/i.test(x) && /gros bouton/.test(x); }); }), "audio : la consigne de l’exercice est lue par 🔊");
    /* l’exercice donné se joue par le gros bouton ; fin de série réussie */
    await z.click("#home-body .home-next"); await sleep(500);
    ok(await z.evaluate(function () { return !document.getElementById("v-phono").hidden && !!__t.PH.run; }), "le gros bouton lance l’exercice donné");
    await z.evaluate(function () { __t.PH.run.failed = 0; __t.phonoEnd(); }); await sleep(500);
    var end = await z.evaluate(function () { return { t: document.getElementById("phono-body").innerText, btns: [].slice.call(document.querySelectorAll("#phono-body button")).map(function (x) { return x.textContent; }).join(" | ") }; });
    ok(!/pièce/i.test(end.t) && !/Son suivant/.test(end.btns), "fin de série : ni pièce, ni roue, ni suite du parcours (" + end.btns.replace(/\s+/g, " ") + ")");
    await z.click("#phono-body .go-next"); await sleep(500);   /* étape suivante de l’exercice donné (son m) */
    ok(await z.evaluate(function () { return !document.getElementById("v-phono").hidden && !!__t.PH.run && __t.PH.run.sound.id === "m"; }), "suite : la deuxième étape du même exercice donné, pas le parcours");
    await z.evaluate(function () { __t.PH.run.failed = 0; __t.phonoEnd(); }); await sleep(400);
    await z.evaluate(function () { __t.show("home"); }); await sleep(1500);
    a = await zoo(z);
    ok(/Tu as fait tes exercices/.test(a.text) && /t’attend en classe/.test(a.text), "exercices faits : message, la mission attend en classe");
    ok(a.off === official && a.pra === null && a.claims === 0, "serveur : progression officielle, pièces et entraînement inchangés ; aucun cadeau ni score réclamé");
    /* tentative directe d’écrire une progression (comme une page trafiquée) */
    await z.evaluate(function () { var d = __t.getData(), sid = "s-moi"; d.coins[sid] = 999; d.credits[sid] = 99; __t.listenMine(sid).done.m = true; d.results.push({ id: "x1", sid: sid, sound: "m", k: "s", mclm: 90, ts: Date.now(), src: "eval" }); __t.save(); }); await sleep(1300);
    a = await zoo(z);
    ok(a.off === official && a.pra === null, "écriture directe (pièces, son validé, lecture évaluée) : rien n’est gardé par le serveur");
    /* actualisation : l’exercice donné n’est pas consommé */
    await z.reload(); await sleep(1300);
    a = await zoo(z);
    ok(a.out && /Tu as fait tes exercices/.test(a.text) && /Déjà faits/.test(a.text) && /Refaire/.test(a.text) && !a.welcome, "actualisation : toujours hors classe, l’exercice reste « déjà fait » (à refaire si l’élève veut), sans second message");
    /* lien direct vers les jeux */
    var d2 = await page(ctx, "zoo-test.html?lirecartes=1&classe=c1&remed=phono&vue=jeux");
    ok(await d2.evaluate(function () { return !document.getElementById("v-home").hidden && document.getElementById("v-jeux").hidden; }), "adresse directe ?vue=jeux : accueil hors classe, pas la salle de jeux");
    await d2.close();
    /* retour du créneau de l’après-midi : tout reprend, rien n’a bougé */
    await clock(t, "2026-12-07T13:30");
    await z.evaluate(function () { return __t.modeCheck(true); }); await sleep(1800);
    a = await zoo(z);
    ok(!a.out && !a.home && a.games && a.coins && JSON.parse(a.off).coins === JSON.parse(official).coins + 10 && JSON.stringify(JSON.parse(a.off).phono || null) === JSON.stringify(JSON.parse(official).phono || null) && !/"x1"/.test(a.off),
      "13 h 30 (second créneau) : retour en mode classe, jeux et pièces revenus, aucune trace du travail hors classe (son entendu, lecture, fausses pièces) ; le cadeau de 10 pièces de l’enseignant, resté en attente, est versé");
    official = a.off;   /* en classe, la tablette sauvegarde de nouveau normalement : nouveau repère */
    ok(/L’exercice de ton maître/.test(a.text) && await z.evaluate(function () { return __t.mission("s-moi").base && !!__t.mission("s-moi").base.sound; }), "en classe : l’exercice donné reste à faire, puis la mission du parcours");
    /* activité ouverte juste avant la fin du créneau, terminée après */
    await clock(t, "2026-12-07T16:29");
    await z.click("#home-body .home-next"); await sleep(500);
    await sleep(1300); official = (await zoo(z)).off;
    await clock(t, "2026-12-07T16:31");
    await z.evaluate(function () { __t.PH.run.failed = 0; __t.phonoEnd(); }); await sleep(1500);
    ok((await zoo(z)).off === official, "exercice commencé à 16 h 29, fini à 16 h 31 : le serveur ne garde rien");
    await z.evaluate(function () { __t.show("home"); return __t.modeCheck(true); }); await sleep(1800);
    a = await zoo(z);
    ok(a.out && a.welcome && a.off === official && z.errs.length === 0, "retour à l’accueil : rechargé en hors classe avec l’explication, sans message d’erreur (" + z.errs.join(" | ") + ")");
    await closeWelcome(z);
    /* tablette rouverte en classe alors qu’elle avait chargé hors classe : sauvegarde tardive refusée, rechargement */
    await clock(t, "2026-12-08T09:00");
    await z.evaluate(function () { __t.listenMine("s-moi").tries++; __t.save(); }); await sleep(2800);
    a = await zoo(z);
    ok(!a.out && !a.home && !(await vis(z, "#sync-warning")) && JSON.stringify(JSON.parse(a.off).phono || null) === JSON.stringify(JSON.parse(official).phono || null) && JSON.parse(a.off).coins < 100,
      "mardi 9 h, tablette restée ouverte : rechargée en mode classe, sans message d’erreur, aucune trace de la série finie hors classe");
    await z.evaluate(function () { __t.getData().coins["s-moi"] = 15; __t.save(); }); await sleep(1300);
    ok((await z.evaluate(function () { return __srv.me.progress.coins; })) === 15, "en classe : la sauvegarde officielle fonctionne de nouveau");
    official = (await zoo(z)).off;
    /* mercredi (jour sans créneau), week-end, vacances, reprise */
    var cases = [["2026-12-09T10:00", true, "mercredi 10 h (jour sans créneau)"], ["2026-12-12T10:00", true, "samedi 10 h"], ["2026-12-13T15:00", true, "dimanche 15 h"], ["2026-12-18T14:00", false, "vendredi 18 décembre 14 h (veille des vacances)"],
      ["2026-12-21T10:00", true, "lundi 21 décembre 10 h (vacances)"], ["2027-01-03T10:00", true, "dimanche 3 janvier (dernier jour des vacances)"], ["2027-01-04T07:45", true, "lundi 4 janvier 7 h 45 (avant le créneau)"], ["2027-01-04T10:00", false, "lundi 4 janvier 10 h (reprise automatique)"]];
    for (var i = 0; i < cases.length; i++) {
      await clock(t, cases[i][0]); await z.reload(); await sleep(1100);
      a = await zoo(z);
      ok(a.out === cases[i][1] && (!a.out || a.off === official), cases[i][2] + " : " + (cases[i][1] ? "hors classe, progression inchangée" : "mode classe"));
      await closeWelcome(z);
      if (!a.out) { await sleep(1300); official = (await zoo(z)).off; }
    }
    /* exception « mode classe » un samedi, puis expiration à minuit */
    await clock(t, "2026-12-12T10:00");
    await openPanel(t); await t.click("#hc-ov-class"); await sleep(350);
    s = await hcText(t);
    ok(/mode classe/.test(s) && /exception/.test(s) && /dimanche 13 décembre à 0 h → hors classe/.test(s), "enseignant, samedi : exception « mode classe jusqu’à ce soir », fin à minuit (" + s + ")");
    await t.click(".hc-x");
    await z.reload(); await sleep(1100);
    ok(!(await zoo(z)).out, "élève, samedi avec l’exception : mode classe");
    await clock(t, "2026-12-13T00:01"); await z.evaluate(function () { return __t.modeCheck(true); }); await sleep(1800);
    ok((await zoo(z)).out, "dimanche 0 h 01 : l’exception a expiré, hors classe sans rien faire");
    await closeWelcome(z);
    /* exception pendant les vacances */
    await clock(t, "2026-12-21T10:00");
    await openPanel(t);
    ok(/vacances « Noël »/.test(await hcText(t)), "enseignant, 21 décembre : source « vacances Noël »");
    await t.click("#hc-ov-class"); await sleep(350); await t.click(".hc-x");
    await z.reload(); await sleep(1100);
    ok(!(await zoo(z)).out, "exception pendant les vacances : elle gagne, mode classe");
    await openPanel(t); await t.click("#hc-ov-none"); await sleep(350); await t.click(".hc-x");
    ok(z.errs.length === 0, "Lecture : aucune erreur pendant tous ces changements (" + z.errs.join(" | ") + ")");
    await z.close();
    /* aucun exercice donné */
    await clock(t, "2026-12-09T10:00");
    var none = await page(ctx, "zoo-test.html?lirecartes=1&classe=c1&hcid=personne");
    await closeWelcome(none);
    a = await zoo(none);
    ok(a.out && /Pas d’exercice pour le moment/.test(a.text) && !a.games, "hors classe sans exercice donné : message clair, rien d’autre à faire");
    await none.click("#home-body .home-say"); await sleep(250);
    ok(await none.evaluate(function () { return window.__said.some(function (x) { return /Pas d’exercice pour le moment/.test(x); }); }), "audio : le message « pas d’exercice » est lu par 🔊");
    ok(none.errs.length === 0, "sans exercice : aucune erreur (" + none.errs.join(" | ") + ")");
    await none.close();
    /* un imagier donné à toute la classe (ancienne file) n’est pas un exercice donné à l’élève */
    var file = await page(ctx, "zoo-test.html?lirecartes=1&classe=c1&imagiers=3&fileclasse=1&hcid=personne");
    await closeWelcome(file);
    ok(/Pas d’exercice pour le moment/.test((await zoo(file)).text), "imagier donné à toute la classe : pas proposé hors classe (seuls les exercices donnés à l’élève)");
    await file.close();
    /* élève de GS : le parcours GS est en pause aussi */
    var gs = await page(ctx, "zoo-test.html?gs=1&sanscadeau=1&classe=c1&hcid=personne");
    await closeWelcome(gs);
    a = await zoo(gs);
    ok(a.out && /Pas d’exercice pour le moment/.test(a.text), "élève de GS hors classe : parcours GS en pause, message");
    await gs.close();
    /* trois exercices donnés (CP) : proposés dans l’ordre */
    var multi = await page(ctx, "zoo-test.html?lirecartes=1&classe=c1&remed=multi&hcid=multi");
    await closeWelcome(multi);
    a = await zoo(multi);
    ok(/J’entends/.test(a.text) && !/J’entends le début/.test(a.text), "plusieurs exercices hors classe : le premier est proposé, jamais ceux donnés pour la classe");
    await multi.close();
    /* autre classe, même heure : rien ne change */
    var c2 = await page(ctx, "zoo-test.html?lirecartes=1&classe=c2&remed=phono");
    a = await zoo(c2);
    ok(!a.out && !a.home && !a.badge && a.games, "élève de la classe c2 (non réglée), mercredi 10 h : Zoo habituel");
    await c2.close();
    /* réglage « récompenses désactivées » : indépendant, jamais écrit par le hors classe */
    ok(await t.evaluate(function () { return window.FauxMode.calls.every(function (c) { return !("reward" in c.patch); }) && !(window.__auth.zooSettings && window.__auth.zooSettings.settings && "reward" in window.__auth.zooSettings.settings); }), "le réglage « roue et récompenses » de l’enseignant n’est jamais modifié par le hors classe");

    console.log("\n=== C. Élève, Zoo de Calcul (classe c1) ===");
    await clock(t, "2026-12-07T10:00");
    var k = await page(ctx, "labo-calcul-test.html?classe=c1&assignment=1");
    var c = await calc(k);
    ok(!c.out && !c.badge && c.games && /Ma mission/.test(c.text), "lundi 10 h : mode classe, mission habituelle");
    await k.close();
    await clock(t, "2026-12-07T17:00");
    k = await page(ctx, "labo-calcul-test.html?classe=c1&assignment=1");
    c = await calc(k);
    ok(c.out && c.badge === "🏠 Hors classe" && c.welcome, "lundi 17 h : hors classe, pastille et explication");
    await k.click(".home-welcome .secondary"); await sleep(200);
    ok(await k.evaluate(function () { return window.__said.some(function (x) { return /exercices donnés par ton maître/.test(x); }); }), "audio : explication lue par 🔊");
    await k.click(".home-welcome .go-next"); await sleep(200);
    c = await calc(k);
    ok(/Mes exercices/.test(c.text) && /Exercice donné par ton enseignant/.test(c.text) && /Soustraction/.test(c.text), "accueil : seulement l’exercice donné");
    ok(!c.games && !c.shop && !c.cards && !c.prog, "mission, nombres, calculs, progression, jeux et boutique en pause");
    var levels = c.levels, coins = c.coins, pending = c.pending;
    await k.evaluate(function () { ["jeux", "boutique", "cartes", "reconnues", "progres"].forEach(function (v) { var e = document.querySelector('[data-go="' + v + '"]'); if (e) e.click(); }); var a = document.getElementById("pl-avatar-box"); if (a) a.click(); }); await sleep(300);
    c = await calc(k);
    ok(!c.frame && /Mes exercices/.test(c.text), "liens directs (jeux, boutique, cartes, progression, avatar) : on reste sur l’accueil");
    await k.click("#view .home-say"); await sleep(200);
    ok(await k.evaluate(function () { return window.__said.some(function (x) { return /t’a donné un exercice/.test(x); }); }), "audio : consigne de l’exercice lue par 🔊");
    /* écriture directe d’une série du parcours : refusée par le serveur */
    var forged = await k.evaluate(async function () {
      var cl = window.supabase.createClient("x", "y"), out = [];
      var r1 = await cl.rpc("lab_student_submit_round", { p_token: "tok", p_round: "11111111-1111-4111-8111-111111111111", p_activity: "addition", p_level: "a5", p_correct: 10, p_total: 10, p_stats: {} });
      var r2 = await cl.rpc("lab_student_spin_wheel", { p_token: "tok" });
      return [r1.error && r1.error.message, r2.error && r2.error.message];
    });
    ok(/HORS_CLASSE/.test(forged[0] || "") && !!forged[1], "appel direct : série du parcours refusée (HORS_CLASSE), roue refusée");
    /* l’exercice donné se joue ; il ne donne rien et n’est pas consommé */
    await k.click("#view .home-next"); await sleep(400);
    await play(k);
    c = await calc(k);
    ok(/Exercice fait/.test(c.text) && !c.evo && !/pièce/.test(c.text), "exercice hors classe terminé : « Exercice fait », ni étoile, ni éclosion, ni pièce");
    ok(c.asg === false && c.levels === levels && c.coins === coins && c.pending === pending && c.homeRounds === 1, "serveur : exercice donné pas consommé, progression, pièces et gains en attente inchangés");
    await k.click("#view .crow .go-next"); await sleep(400);
    c = await calc(k);
    ok(/Déjà faits/.test(c.text) && /Refaire/.test(c.text), "retour à l’accueil : l’exercice est rangé dans « Déjà faits », à refaire si l’élève veut");
    ok(k.errs.length === 0, "Calcul hors classe : aucune erreur (" + k.errs.join(" | ") + ")");
    await k.close();
    /* sans exercice donné */
    k = await page(ctx, "labo-calcul-test.html?classe=c1&hcid=personne");
    c = await calc(k);
    ok(c.out && /Pas d’exercice pour le moment/.test(c.text), "hors classe sans exercice donné : message clair");
    await k.click("#view .home-say"); await sleep(200);
    ok(await k.evaluate(function () { return window.__said.some(function (x) { return /Pas d’exercice pour le moment/.test(x); }); }), "audio : message « pas d’exercice » lu par 🔊");
    await k.close();
    /* élève de GS en calcul */
    k = await page(ctx, "labo-calcul-test.html?classe=c1&gs=1&hcid=personne");
    c = await calc(k);
    ok(c.out && /Pas d’exercice pour le moment/.test(c.text) && c.refused === 0, "élève de GS (calcul) hors classe : parcours GS en pause, aucune série envoyée");
    await k.close();
    /* série du parcours commencée en classe, finie après la fin du créneau : refusée proprement, puis accueil hors classe */
    await clock(t, "2026-12-07T16:29");
    k = await page(ctx, "labo-calcul-test.html?classe=c1");
    c = await calc(k); levels = c.levels;
    await k.click("#view .home-next"); await sleep(400);
    await clock(t, "2026-12-07T16:31");
    await play(k);
    c = await calc(k);
    ok(/La classe est finie/.test(c.text) && c.refused === 1 && c.levels === levels && !c.evo, "série commencée à 16 h 29, finie à 16 h 31 : message doux, rien n’est gardé");
    await k.click("#view .go-next"); await sleep(1500);
    c = await calc(k);
    ok(c.out && c.welcome && k.errs.length === 0, "puis accueil hors classe avec l’explication, sans erreur (" + k.errs.join(" | ") + ")");
    await k.click(".home-welcome .go-next"); await sleep(150);
    /* tablette restée ouverte jusqu’au lendemain matin : la vérification recharge en mode classe */
    await clock(t, "2026-12-08T09:00");
    await k.evaluate(function () { document.querySelector('[data-go="home"]').click(); }); await sleep(300);
    c = await calc(k);
    ok(c.out, "moins d’une minute après : pas de nouvelle vérification (une par minute au plus)");
    await k.close();
    k = await page(ctx, "labo-calcul-test.html?classe=c1&assignment=1");
    c = await calc(k);
    ok(!c.out && c.games && /Exercice donné par ton enseignant/.test(c.text), "mardi 9 h : mode classe, l’exercice donné est toujours là");
    await k.click("#view .home-next"); await sleep(400); await play(k);
    for (var e = 0; e < 6; e++) { var gone = await k.evaluate(function () { var x = document.querySelector(".evo .evo-acts .go-next") || document.querySelector(".evo .evo-stage"); if (x) { x.click(); return false; } return true; }); await sleep(350); if (gone) break; }
    c = await calc(k);
    ok(c.asg === true, "en classe : l’exercice donné réussi est terminé (consommé) et compte");
    await k.close();
    /* autre classe */
    await clock(t, "2026-12-07T17:00");
    k = await page(ctx, "labo-calcul-test.html?classe=c2");
    c = await calc(k);
    ok(!c.out && !c.badge && c.games, "élève de la classe c2 (non réglée), lundi 17 h : Zoo de Calcul habituel");
    await k.close();

    console.log("\n=== D. Désactivation ===");
    await openPanel(t); await t.uncheck("#hc-on"); await sleep(350);
    ok(/Désactivé pour cette classe/.test(await hcText(t)) && (await t.evaluate(function () { var g = window.FauxMode.get("c1"); return g.protection === "off" && g.now.mode === "legacy" && g.holidays.length === 1; })), "désactiver : fonctionnement historique tout de suite, horaires et vacances gardés pour plus tard");
    await t.click(".hc-x");
    z = await page(ctx, "zoo-test.html?lirecartes=1&classe=c1&remed=phono");
    a = await zoo(z);
    ok(!a.out && !a.home && a.games, "élève, lundi 17 h après désactivation : Zoo habituel");
    await z.close();
    ok(t.errs.length === 0, "enseignant : aucune erreur à la fin (" + t.errs.join(" | ") + ")");
    await t.evaluate(function () { window.FauxMode.reset(); });
  } catch (err) { bad++; console.log("ÉCHEC (exception) " + (err && err.stack || err)); }
  finally { await b.close(); srv.kill(); }
  console.log("\n" + (bad ? "=== " + bad + " ÉCHEC(S) sur " + n + " ===" : "=== MODE HORS CLASSE : " + n + " CONTRÔLES PASSENT ==="));
  process.exit(bad ? 1 : 0);
})();
