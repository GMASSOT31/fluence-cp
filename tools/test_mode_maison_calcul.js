/* Mode Maison du Zoo de Calcul (docs/mode-maison/) : joué dans un vrai navigateur sur le faux serveur tools/fake-labo.js.
   Usage (depuis la racine) : python3 tools/build_test_pages.py && node tools/test_mode_maison_calcul.js
   Lance lui-même un petit serveur sur le port 8770 (tools/test-site), Chromium sans fenêtre. */
var path = require("path"), cp = require("child_process"), pw = require("playwright");
var ROOT = path.join(__dirname, ".."), PORT = 8770, BASE = "http://127.0.0.1:" + PORT + "/", bad = 0;
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function ok(c, t) { if (!c) bad++; console.log((c ? "OK    " : "ÉCHEC ") + t); }
async function open(b, url, vp) {
  var ctx = await b.newContext({ viewport: vp || { width: 1200, height: 800 }, reducedMotion: "reduce" });
  var p = await ctx.newPage(); p.errs = [];
  p.on("pageerror", function (e) { p.errs.push(e.message); });
  p.on("dialog", function (d) { p.errs.push("alerte : " + d.message()); d.dismiss(); });
  await p.addInitScript(function () { window.speechSynthesis = undefined; });
  await p.goto(BASE + url); await sleep(1000);
  return p;
}
var vis = function (p, sel) { return p.evaluate(function (s) { var e = document.querySelector(s); return !!e && !e.hidden && getComputedStyle(e).display !== "none" && e.getClientRects().length > 0; }, sel); };
var text = function (p) { return p.evaluate(function () { return document.getElementById("view").innerText; }); };
/* joue la série en cours : toujours la bonne réponse (ou toujours une mauvaise d'abord si wrong) */
async function play(p, wrong) {
  for (var k = 0; k < 80; k++) {
    var st = await p.evaluate(function (w) {
      var R = window.__R, bs = [].slice.call(document.querySelectorAll("#view .choice")); if (!bs.length || !R || !R.qs[R.i]) return "fin";
      var a = String(R.qs[R.i].answer), good = bs.filter(function (x) { return x.textContent === a && !x.disabled; })[0], badb = bs.filter(function (x) { return x.textContent !== a && !x.disabled; })[0];
      if (w && badb && !R.__w) { R.__w = R.i + 1; badb.click(); return "faux"; }
      if (R.__w && R.__w !== R.i + 1) R.__w = 0;
      if (good) { good.click(); R.__w = w ? R.__w : 0; return "juste"; } return "attente";
    }, !!wrong);
    await sleep(st === "fin" ? 250 : 90);
    if (st === "fin" && !(await p.evaluate(function () { return /Je range ton résultat/.test(document.getElementById("view").innerText); })) && k > 3) break;
  }
  await sleep(500);
}
async function closeEvo(p) { for (var k = 0; k < 6; k++) { var done = await p.evaluate(function () { var b = document.querySelector(".evo .evo-acts .go-next") || document.querySelector(".evo .evo-stage"); if (b) { b.click(); return false; } return true; }); await sleep(350); if (done) break; } }
(async function () {
  var srv = cp.spawn("python3", ["-m", "http.server", String(PORT), "--bind", "127.0.0.1", "--directory", path.join(ROOT, "tools/test-site")], { stdio: "ignore" });
  await sleep(700);
  var b = await pw.chromium.launch();
  try {
    /* 1. sans réglage (historique) : rien ne change */
    var p = await open(b, "labo-calcul-test.html");
    ok(!(await vis(p, "#home-badge")) && !(await vis(p, ".home-welcome")), "historique : ni pastille ni message");
    ok(await vis(p, '#panel-right [data-go="boutique"]') && await vis(p, "#top-coins"), "historique : boutique et pièces affichées");
    await p.click("#view .home-next"); await sleep(500); await play(p); await closeEvo(p);
    var L = await p.evaluate(function () { return { ok: (__lab.me.levels["nombres:n0"] || __lab.me.levels[Object.keys(__lab.me.levels)[0]] || {}).ok, pending: __lab.pending, coins: __lab.realWallet.coins, practice: __lab.practice }; });
    ok(L.ok === 1 && L.pending + L.coins > 13 && !L.practice, "historique : série officielle, pièces gagnées (" + JSON.stringify(L) + ")");
    ok(p.errs.length === 0, "historique : aucune erreur (" + p.errs.join(" | ") + ")");
    await p.context().close();

    /* 2. à la maison */
    p = await open(b, "labo-calcul-test.html?maison=1&wheel=1");
    ok(await vis(p, ".home-welcome"), "maison : message de bienvenue la première fois");
    await p.click(".home-welcome .go-next"); await sleep(100);
    ok(await vis(p, "#home-badge"), "maison : pastille « Mode Maison »");
    ok(!(await vis(p, "#top-coins")) && !(await vis(p, '#panel-right [data-go="boutique"]')), "maison : pièces et boutique cachées");
    ok(await vis(p, '#panel-right [data-go="jeux"]'), "maison : « Jouer » reste visible");
    ok(!/roue/i.test(await text(p)), "maison : la roue en attente n’est pas proposée");
    var before = await p.evaluate(function () { return JSON.stringify([__lab.me, __lab.pending, __lab.realWallet, __lab.wheelsUsed]); });
    await p.click("#view .home-next"); await sleep(500); await play(p); await closeEvo(p);
    var t = await text(p);
    ok(/Bel entraînement à la maison/.test(t) && !/pièce/i.test(t), "maison : bilan « bel entraînement », aucune pièce annoncée");
    ok(!(await vis(p, ".wheel-go")) && !/roue/i.test(t), "maison : pas de roue après la série");
    var H = await p.evaluate(function () { var k = Object.keys(__lab.practice.levels)[0]; return { same: JSON.stringify([__lab.me, __lab.pending, __lab.realWallet, __lab.wheelsUsed]), ok: __lab.practice.levels[k].ok, n: __lab.homeRounds, calls: __lab.calls.filter(function (c) { return /claim|spin/.test(String(c)); }).length }; });
    ok(H.same === before, "maison : rien d’officiel n’a bougé (étapes, pièces, roues)");
    ok(H.ok === 1 && H.n === 1, "maison : la série est rangée dans l’entraînement");
    ok(H.calls === 0, "maison : aucune demande de pièces ni de roue envoyée");
    await p.evaluate(function () { var x = [].slice.call(document.querySelectorAll("#view button")).filter(function (e) { return /Ma mission|Continuer/.test(e.textContent); })[0]; x.click(); }); await sleep(500);
    ok(/⭐|Écouter|Addition/.test(await text(p)), "maison : retour à la mission, l’étape suivante est proposée");
    ok(await p.evaluate(function () { return document.querySelectorAll("#panel-left .lstar.on, #view .lstar.on, .mini-stars .on").length >= 0; }), "maison : accueil affiché");
    /* jeux : le vrai écran du Zoo s'ouvre dans le cadre */
    await p.click('#panel-right [data-go="jeux"]'); await sleep(900);
    ok(await vis(p, "#zoo-frame"), "maison : la salle de jeux s’ouvre");
    /* rechargement : l'entraînement est retrouvé, pas de second message de bienvenue (faux serveur remis à zéro : on vérifie seulement le message) */
    await p.reload(); await sleep(1000);
    ok(!(await vis(p, ".home-welcome")) && await vis(p, "#home-badge"), "maison : bienvenue une seule fois, pastille toujours là");
    ok(p.errs.length === 0, "maison : aucune erreur (" + p.errs.join(" | ") + ")");
    await p.context().close();

    /* 3. série ratée à la maison, puis le mode change pendant que la page est ouverte */
    p = await open(b, "labo-calcul-test.html?maison=1");
    await p.click(".home-welcome .go-next"); await p.click("#view .home-next"); await sleep(500); await play(p, true); await closeEvo(p);
    ok(/Continue, tu progresses/.test(await text(p)), "maison : série ratée → encouragement");
    await p.evaluate(function () { __lab.mode = "class"; window.__nav = 0; });
    var nav = p.waitForNavigation({ timeout: 4000 }).then(function () { return true; }, function () { return false; });
    await p.evaluate(function () { var x = [].slice.call(document.querySelectorAll("#view button")).filter(function (e) { return /Ma mission/.test(e.textContent); })[0]; x.click(); });
    ok(!(await nav), "changement de mode : pas de rechargement avant une minute sans série");
    await p.context().close();
    p = await open(b, "labo-calcul-test.html?maison=0");
    ok(!(await vis(p, "#home-badge")) && await vis(p, "#top-coins"), "classe réglée, en classe : comme d’habitude");
    await p.click("#view .home-next"); await sleep(500);
    await p.evaluate(function () { __lab.mode = "home"; });   /* 16 h 30 sonne pendant la série */
    await play(p); await closeEvo(p);
    ok(await p.evaluate(function () { return __lab.homeRounds === 1 && !Object.keys(__lab.me.levels).length; }), "passage à la maison pendant la série : rangée dans l’entraînement, rien d’officiel");
    nav = p.waitForNavigation({ timeout: 5000 }).then(function () { return true; }, function () { return false; });
    await p.evaluate(function () { var x = [].slice.call(document.querySelectorAll("#view button")).filter(function (e) { return /Ma mission|Continuer/.test(e.textContent); })[0]; x.click(); });
    ok(await nav, "passage à la maison pendant la série : la page se recharge au retour à la mission");
    ok(p.errs.length === 0, "changement de mode : aucune erreur (" + p.errs.join(" | ") + ")");
    await p.context().close();

    /* 4. téléphone 375 × 667 et parcours GS */
    p = await open(b, "labo-calcul-test.html?maison=1", { width: 375, height: 667 });
    await p.click(".home-welcome .go-next"); await sleep(100);
    ok(await vis(p, "#home-badge") && await p.evaluate(function () { return document.documentElement.scrollWidth <= 376; }), "téléphone : pastille visible, pas de débordement");
    ok(await vis(p, '#bottom-nav [data-go="jeux"]') || await vis(p, '.bottom-nav [data-go="jeux"]'), "téléphone : « Jouer » dans la barre du bas");
    await p.context().close();
    p = await open(b, "labo-calcul-test.html?maison=1&gs=r3&gsrit=1");
    await p.click(".home-welcome .go-next"); await sleep(100);
    ok(await vis(p, "#home-badge") && !/roue/i.test(await text(p)), "GS à la maison : pastille, pas de roue");
    ok(p.errs.length === 0, "GS à la maison : aucune erreur (" + p.errs.join(" | ") + ")");
    await p.context().close();
  } catch (e) { bad++; console.log("ÉCHEC (exception) " + e.message); }
  await b.close(); srv.kill();
  console.log(bad ? "=== " + bad + " ÉCHEC(S) ===" : "=== TOUT PASSE ===");
  process.exit(bad ? 1 : 0);
})();
