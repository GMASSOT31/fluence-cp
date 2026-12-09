/* Mode Maison côté élève (étape 3, docs/mode-maison/) : joué dans un vrai navigateur sur le faux serveur.
   Usage (depuis la racine) : python3 tools/build_test_pages.py && node tools/test_mode_maison.js
   Lance lui-même un petit serveur sur le port 8768 (tools/test-site), Chromium sans fenêtre. */
var path = require("path"), cp = require("child_process"), pw = require("playwright");
var ROOT = path.join(__dirname, ".."), PORT = 8768, BASE = "http://127.0.0.1:" + PORT + "/", bad = 0;
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function ok(c, t) { if (!c) bad++; console.log((c ? "OK    " : "ÉCHEC ") + t); }
async function open(b, url, vp) {
  var ctx = await b.newContext({ viewport: vp || { width: 1200, height: 800 }, reducedMotion: "reduce" });
  var p = await ctx.newPage(); p.errs = [];
  p.on("pageerror", function (e) { p.errs.push(e.message); });
  p.on("dialog", function (d) { p.errs.push("alerte : " + d.message()); d.dismiss(); });
  await p.addInitScript(function () { window.speechSynthesis = undefined; });
  await p.goto(BASE + url); await sleep(900);
  return p;
}
var vis = function (p, sel) { return p.evaluate(function (s) { var e = document.querySelector(s); return !!e && !e.hidden && getComputedStyle(e).display !== "none" && e.getClientRects().length > 0; }, sel); };
(async function () {
  var srv = cp.spawn("python3", ["-m", "http.server", String(PORT), "--bind", "127.0.0.1", "--directory", path.join(ROOT, "tools/test-site")], { stdio: "ignore" });
  await sleep(700);
  var b = await pw.chromium.launch();
  try {
    /* 1. sans réglage (legacy) : rien ne change */
    var p = await open(b, "zoo-test.html?lirecartes=1");
    ok(!(await p.evaluate(function () { return __t.getHome(); })), "historique : pas de Mode Maison");
    ok(!(await vis(p, "#home-badge")), "historique : pas de pastille");
    ok(await vis(p, "#top-coins"), "historique : pièces affichées");
    ok(!(await p.evaluate(function () { return document.body.classList.contains("mode-home"); })), "historique : pas de classe mode-home");
    ok(p.errs.length === 0, "historique : aucune erreur (" + p.errs.join(" | ") + ")");
    await p.context().close();

    /* 2. à la maison */
    p = await open(b, "zoo-test.html?lirecartes=1&maison=1");
    ok(await p.evaluate(function () { return !!__t.getHome(); }), "maison : Mode Maison actif");
    ok(await vis(p, ".home-welcome"), "maison : message de bienvenue la première fois");
    await p.click(".home-welcome .go-next"); await sleep(100);
    ok(!(await vis(p, ".home-welcome")), "maison : bienvenue fermée");
    ok(await vis(p, "#home-badge"), "maison : pastille « Mode Maison »");
    ok(!(await vis(p, "#top-coins")) && !(await vis(p, "#st-coins")) && !(await vis(p, '#panel-right [data-go="boutique"]')), "maison : pièces et boutique cachées");
    ok(await vis(p, '#panel-right [data-go="jeux"]'), "maison : « Jouer » reste visible");
    ok((await p.evaluate(function () { return __srv.calls.filter(function (c) { return /claim|submit_score/.test(c); }).length; })) === 0, "maison : aucun cadeau réclamé");
    var before = await p.evaluate(function () { return { valid: __t.isValid("s-moi", "voy", "s"), pet: __t.petState("s-moi", "l").got, off: JSON.stringify(__srv.me.progress), v: __srv.version }; });
    ok(before.valid, "maison : les médailles officielles restent");
    /* un exercice d'écoute réussi, une lecture « évaluée » et des pièces ajoutées à la main (comme le ferait une page trafiquée) */
    await p.evaluate(function () {
      var d = __t.getData(), sid = "s-moi";
      __t.listenMine(sid).done.m = true; __t.listenMine(sid).passes.m = 3;
      d.results.push({ id: "rh1", sid: sid, sound: "m", k: "s", mclm: 90, ts: Date.now(), src: "eval" });
      d.results.push({ id: "rh2", sid: sid, sound: "m", k: "s", mclm: 70, ts: Date.now(), src: "train" });
      d.coins[sid] = 999; d.credits[sid] = 99;
      __t.save();
    });
    await sleep(1200);
    var after = await p.evaluate(function () { return { off: JSON.stringify(__srv.me.progress), v: __srv.version, pra: __srv.me.practice, valid: __t.isValid("s-moi", "m", "s") }; });
    ok(after.off === before.off, "maison : la progression officielle n’a pas bougé");
    ok(after.v > before.v && after.pra && after.pra.listen.done.m === true, "maison : l’entraînement est enregistré à part");
    ok(after.pra.coins === undefined && after.pra.credits === undefined, "maison : ni pièces ni parties dans l’entraînement");
    ok(!after.valid, "maison : une lecture faite à la maison ne donne pas de médaille");
    /* jeux : débloqué = jouable sans partie ; score à part */
    var g = await p.evaluate(function () {
      var d = __t.getData(), sid = "s-moi"; d.coins[sid] = 13; d.credits[sid] = 20;
      d.students[0].arcadeUnlocked = ["memory"];
      __t.show("jeux");
      var tiles = [].slice.call(document.querySelectorAll(".arcade-tile"));
      var mem = tiles.filter(function (t) { return t.dataset.game === "memory"; })[0], sn = tiles.filter(function (t) { return t.dataset.game === "snake"; })[0];
      return { mem: !mem.disabled, sn: sn.disabled, snTxt: sn.textContent, hint: document.querySelector(".gallery-hint").textContent };
    });
    ok(g.mem && g.sn && /En classe/.test(g.snTxt), "maison : jeu débloqué jouable, jeu verrouillé « En classe »");
    await p.evaluate(function () { __t.playGame("memory", "s-moi"); }); await sleep(200);
    var g2 = await p.evaluate(function () { var area = document.createElement("div"); document.body.appendChild(area); __t.finishScore("s-moi", area, "memory", 12); return { cr: __t.credits("s-moi"), hi: JSON.stringify(__t.getData().hi["s-moi"] || {}), home: __t.getHome().hi.memory.best, calls: __srv.calls.filter(function (c) { return c === "student_submit_score"; }).length, txt: (document.querySelector(".game-result") || {}).textContent || "" }; });
    ok(g2.cr === 20, "maison : jouer ne dépense pas de partie");
    ok(g2.home === 12 && g2.calls === 0 && !/memory/.test(g2.hi), "maison : score gardé à part, rien d’envoyé au classement");
    ok(!/pièce/.test(g2.txt), "maison : aucune pièce annoncée en fin de partie (" + g2.txt + ")");
    await p.evaluate(function () { __t.show("boutique"); });
    ok(/t’attend en classe/.test(await p.textContent("#boutique-body")), "maison : boutique fermée avec un message doux");
    await sleep(900);
    ok(p.errs.length === 0, "maison : aucune erreur (" + p.errs.join(" | ") + ")");

    /* 3. reconnexion à la maison : l'entraînement est retrouvé, pas de second message */
    await p.reload(); await sleep(900);
    var again = await p.evaluate(function () { return { done: __t.listenMine("s-moi").done.m === true, n: __t.getData().results.filter(function (r) { return r.id === "rh2" && r.home === 1; }).length, welcome: !!document.querySelector(".home-welcome"), coins: __t.coins("s-moi"), rec: __t.getHome().hi.memory && __t.getHome().hi.memory.best }; });
    ok(again.done && again.n === 1, "maison : entraînement retrouvé le lendemain");
    ok(!again.welcome, "maison : le message de bienvenue ne revient pas");
    ok(again.coins === 13 && again.rec === 12, "maison : pièces officielles inchangées, score de la maison retrouvé");

    /* 4. retour en classe pendant que la page est ouverte : une sauvegarde est refusée → rechargement sans message */
    await p.evaluate(function () { __srv.mode = "class"; __t.listenMine("s-moi").tries++; __t.save(); });
    await sleep(2600);
    var back = await p.evaluate(function () { return { home: !!__t.getHome(), warn: !!document.getElementById("sync-warning"), done: !!__t.listenMine("s-moi").done.m, coinsShown: !document.body.classList.contains("no-reward"), off: __srv.me.progress.listen && __srv.me.progress.listen.done && __srv.me.progress.listen.done.m }; });
    ok(!back.home && !back.warn, "retour en classe : rechargé sans message d’erreur");
    ok(!back.done && !back.off, "retour en classe : la progression officielle est celle d’avant la maison");
    ok(back.coinsShown, "retour en classe : pièces de nouveau affichées");
    /* en classe, on sauvegarde normalement */
    await p.evaluate(function () { __t.getData().coins["s-moi"] = 15; __t.save(); }); await sleep(1200);
    ok((await p.evaluate(function () { return __srv.me.progress.coins; })) === 15, "classe : la sauvegarde officielle fonctionne");

    /* 5. passage à la maison pendant que la page est ouverte : vérification à l'accueil → rechargement */
    await p.evaluate(function () { __srv.mode = "home"; return __t.modeCheck(true); });
    await sleep(1800);
    var home2 = await p.evaluate(function () { return { home: !!__t.getHome(), done: !!__t.listenMine("s-moi").done.m, coins: __t.coins("s-moi") }; });
    ok(home2.home && home2.done && home2.coins === 15, "classe → maison : rechargé en Mode Maison, entraînement retrouvé, pièces officielles");
    ok(p.errs.length === 0, "changements de mode : aucune erreur (" + p.errs.join(" | ") + ")");
    await p.context().close();

    /* 6. fusion : jamais moins que l'officiel */
    p = await open(b, "zoo-test.html?maison=1");
    var m = await p.evaluate(function () {
      return __t.homeMerge(
        { coins: 5, listen: { passes: { a: 3 }, done: { a: true }, tries: 9 }, results: [{ id: "o1", src: "eval" }], stats: { days: { "2026-12-01": [10, 1, 0, 0, 0, 0, 0] } }, remed: { ts: 20, done: { x: 1 }, vocabCompleted: { A: 1 } }, reviews: [{ id: "v1" }] },
        { coins: 500, listen: { passes: { a: 1, b: 2 }, done: { b: true }, tries: 4 }, results: [{ id: "o1", src: "eval", mclm: 999 }, { id: "h1", src: "eval" }], stats: { days: { "2026-12-01": [5, 2, 0, 0, 0, 0, 0] } }, remed: { ts: 10, done: { y: 1 }, vocabCompleted: { B: 1 } }, reviews: [{ id: "v2" }] });
    });
    ok(m.coins === 5 && m.reviews.length === 1, "fusion : pièces et lectures en attente = officiel");
    ok(m.listen.passes.a === 3 && m.listen.passes.b === 2 && m.listen.done.a && m.listen.done.b && m.listen.tries === 9, "fusion : écoute réunie, jamais moins que l’officiel");
    ok(m.results.length === 2 && m.results[0].mclm === undefined && m.results[1].home === 1, "fusion : résultats officiels intacts, ceux de la maison marqués");
    ok(m.stats.days["2026-12-01"].join() === "10,2,0,0,0,0,0", "fusion : mesures au plus haut");
    ok(m.remed.ts === 20 && m.remed.done.x === 1 && !m.remed.done.y && m.remed.vocabCompleted.A && m.remed.vocabCompleted.B, "fusion : exercice donné le plus récent, vocabulaire réuni");
    await p.context().close();

    /* 7. téléphone */
    p = await open(b, "zoo-test.html?lirecartes=1&maison=1", { width: 375, height: 667 });
    ok(await vis(p, ".home-welcome"), "téléphone : bienvenue");
    await p.screenshot({ path: path.join(ROOT, "tools/test-site/maison-bienvenue.png") });
    await p.click(".home-welcome .go-next"); await sleep(200);
    var over = await p.evaluate(function () { return document.documentElement.scrollWidth > window.innerWidth + 1; });
    ok(!over && await vis(p, "#home-badge"), "téléphone : pastille visible, pas de débordement");
    await p.screenshot({ path: path.join(ROOT, "tools/test-site/maison-accueil.png") });
    await p.context().close();
  } catch (e) { bad++; console.log("ÉCHEC (exception) " + (e.stack || e)); }
  await b.close(); srv.kill();
  console.log(bad ? "\n" + bad + " échec(s)" : "\nTout est bon.");
  process.exit(bad ? 1 : 0);
})();
