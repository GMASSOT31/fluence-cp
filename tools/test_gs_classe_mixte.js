/* Classe GS-CP dans Ma classe (audit du 28/12/2026, A01) : un élève de GS n’est jamais comparé aux sons du CP ; les vrais retards de CP restent signalés.
   Classe fictive du faux serveur (?pedago=1), rien ne sort. Usage : python3 tools/build_test_pages.py && node tools/test_gs_classe_mixte.js   (SITE=dossier : autre version) */
var path = require("path"), cp = require("child_process"), pw = require("playwright");
var SITE = process.env.SITE || path.join(__dirname, "test-site"), PORT = 8798, BASE = "http://127.0.0.1:" + PORT + "/", bad = 0, DAY = 864e5;
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function ok(c, t) { if (!c) bad++; console.log((c ? "OK    " : "ÉCHEC ") + t); }
/* Lucas (p0) : CP à 3 sons. Autres CP : Inaya et Mostafa 12, Alya 13, Teninke et Andrei 12, Sacha 18. GS : Amine et Jade (débutent), Karim (absent depuis 12 jours),
   Noah (en aide : deux séries ratées), Lina (avance). __gs / __sons changent la composition ; chaque élève a tout fait pour ses n premiers sons. */
function fixture() {
  var now = Date.now(), DAY = 864e5, IDS = ["voy", "voy2", "l", "f", "ch", "s", "m", "r", "n", "v", "j", "z", "p", "t", "c", "b", "d", "g"], N = window.__sons || [3, 12, 0, 12, 13, 0, 12, 12, 0, 0, 0, 18], progress = {};
  function gs(aid) { return { lecture: { cap: { i: 1, ok: 0, ko: aid ? 2 : 0, aid: aid, val: { "prenom-2": now - 3 * DAY } } }, series: [{ id: "a1", c: "cap", k: "prenom-2", q: 10, g: 10, th: 80, aid: false, ts: now - 3 * DAY, ok: true }]
    .concat(aid ? [1, 2].map(function (i) { return { id: "b" + i, c: "cap", k: "prenom-3", q: 10, g: 5, th: 80, aid: false, ts: now - DAY + i, ok: false }; }) : [{ id: "c1", c: "cap", k: "prenom-3", q: 10, g: 9, th: 80, aid: false, ts: now - DAY, ok: true }]) }; }
  N.forEach(function (n, i) {
    var d = {}, ro = {}; IDS.slice(0, n).forEach(function (id) { d[id] = true; ["s", "m", "t"].forEach(function (k) { ro[id + ":" + k] = true; }); });
    progress["p" + i] = { results: [], reviews: [], readOnce: ro, stats: {}, phono: { done: d }, listen: { done: d }, dictee: { done: d }, compr: { done: d } };
  });
  progress.p10.gs = gs(false); progress.p9.gs = gs(true);
  window.__carteFixture = { gs: window.__gs || ["p2", "p5", "p8", "p9", "p10"], progress: progress };
}
async function ouvre(b, avant, url) {
  var ctx = await b.newContext({ viewport: { width: 1300, height: 900 }, reducedMotion: "reduce" });
  await ctx.route("**/*", function (r) { return r.request().url().indexOf(BASE) === 0 ? r.continue() : r.abort(); });
  var p = await ctx.newPage(); p.errs = []; p.on("pageerror", function (e) { p.errs.push(e.message); });
  if (avant) await p.addInitScript(avant);
  await p.addInitScript(fixture);
  await p.goto(BASE + (url || "enseignants-test.html?teacher=1&pedago=1")); await p.waitForSelector(".pb-kid", { timeout: 20000 }); await sleep(500); return p;
}
/* { prénom: { c: couleur, a: alertes } } d’après les cartes affichées */
var cartes = function (p) { return p.evaluate(function () { var o = {}; document.querySelectorAll(".pb-kid").forEach(function (k) { var al = k.querySelector(".pb-kalert"); o[k.querySelector(".pb-kname").textContent] = { c: (/c-(\w+)/.exec(k.className) || [])[1], a: al ? al.title || al.textContent : "" }; }); return o; }); };
var filtre = async function (p, nom) { await p.locator(".pb-quick button", { hasText: nom }).first().click(); await sleep(300); return Object.keys(await cartes(p)); };

(async function () {
  var srv = cp.spawn("python3", ["-m", "http.server", String(PORT), "--bind", "127.0.0.1", "--directory", SITE], { stdio: "ignore" });
  await sleep(700);
  var b = await pw.chromium.launch();
  try {
    var p = await ouvre(b), k = await cartes(p);
    ok(Object.keys(k).length === 14, "classe mixte affichée en entier");
    ok(["Amine", "Karim", "Jade", "Noah", "Lina"].every(function (n) { return !/en retard/.test(k[n].a); }), "aucun GS « en retard sur la classe »");
    ok(["Amine", "Jade", "Lina"].every(function (n) { return k[n].c !== "red" && k[n].c !== "green"; }), "GS qui débute ou qui avance : ni rouge, ni « en avance » (" + ["Amine", "Jade", "Lina"].map(function (n) { return k[n].c; }).join(", ") + ")");
    ok(k.Karim.c === "idle", "GS pas venu depuis 12 jours : « pas venu », rien d’autre");
    ok(k.Noah.c === "red" && /difficulté dans les lettres/.test(k.Noah.a), "GS en aide après deux séries ratées : rouge, avec sa raison sur la carte");
    ok(k.Lucas.c === "red" && /en retard|bloqué/.test(k.Lucas.a), "CP à 3 sons : toujours signalé");
    ok(k.Mostafa.c !== "red" && k.Alya.c === "yellow" && k.Sacha.c === "green", "CP au niveau du milieu : jaune ; CP en avance : vert");
    var aider = await filtre(p, "À aider");
    ok(aider.indexOf("Noah") >= 0 && aider.indexOf("Lucas") >= 0 && !["Jade", "Lina", "Karim"].some(function (n) { return aider.indexOf(n) >= 0; }), "filtre « À aider » : le GS en difficulté et le CP en retard, pas les autres GS (" + aider.join(", ") + ")");
    var idle = await filtre(p, "Pas venus");
    ok(idle.indexOf("Karim") >= 0 && !["Amine", "Jade", "Noah", "Lina", "Lucas"].some(function (n) { return idle.indexOf(n) >= 0; }), "filtre « Pas venus » inchangé (" + idle.join(", ") + ")");
    ok((await filtre(p, "Tous")).length === 14, "filtre « Tous » : toute la classe");
    ok(await p.evaluate(function () { var a = ["late", "ahead"].map(function (v) { var s = [].filter.call(document.querySelectorAll(".pb-students select"), function (x) { return [].some.call(x.options, function (o) { return o.value === "late"; }); })[0]; if (!s) return null; s.value = v; s.dispatchEvent(new Event("change")); return [].map.call(document.querySelectorAll(".pb-kid .pb-kname"), function (n) { return n.textContent; }); });
      window.__f = a; return a[0] && a[0].indexOf("Noah") >= 0 && a[0].indexOf("Jade") < 0 && a[1].join() === "Sacha" && !["Amine", "Jade", "Noah", "Lina"].some(function (n) { return a[1].indexOf(n) >= 0; }); }), "« Autres filtres » : « En difficulté » et « En avance » sans faux GS (" + JSON.stringify(await p.evaluate(function () { return window.__f; })) + ")");
    await filtre(p, "Tous"); await p.locator(".pb-kid", { hasText: "Noah" }).click(); await sleep(500);
    ok(/difficulté dans les lettres/i.test(await p.locator(".pb-c1reg").innerText()), "fiche du GS en difficulté : la raison est dans « À régler »");
    ok(!p.errs.length, "aucune erreur de page " + p.errs.join(" | "));
    await p.context().close();

    /* le cas de l’audit : quelques GS dans une classe de CP avancés */
    p = await ouvre(b, function () { window.__gs = ["p2", "p9"]; window.__sons = [3, 15, 0, 15, 16, 15, 15, 15, 15, 0, 15, 18]; }); k = await cartes(p);
    ok(!/en retard/.test(k.Amine.a) && k.Amine.c === "yellow" && !/en retard/.test(k.Noah.a) && k.Noah.c === "red", "2 GS parmi des CP à 15 sons : pas « en retard » (Amine " + k.Amine.c + " « " + k.Amine.a + " »)");
    ok(/en retard/.test(k.Lucas.a) && k.Lucas.c === "red" && k.Sacha.c === "green", "même classe : le CP à 3 sons est en retard, le CP à 18 sons en avance");
    await p.context().close();

    /* vrai retard de CP masqué quand les GS tiraient le milieu de la classe vers le bas */
    p = await ouvre(b, function () { window.__gs = ["p2", "p5", "p6", "p7", "p8", "p9", "p10"]; window.__sons = [3, 12, 0, 12, 13, 0, 0, 0, 0, 0, 0, 12]; });
    k = await cartes(p);
    ok(/en retard/.test(k.Lucas.a) && k.Lucas.c === "red" && k.Sacha.c === "yellow", "GS plus nombreux que les CP : le vrai retard de CP est signalé, et un CP au milieu n’est plus « en avance » à tort");
    await p.context().close();

    p = await ouvre(b, function () { window.__gs = "0 1 2 3 4 5 6 7 8 9 10 11".split(" ").map(function (i) { return "p" + i; }).concat("leo", "lea"); }); k = await cartes(p);
    ok(!Object.keys(k).some(function (n) { return /en retard/.test(k[n].a); }) && !p.errs.length, "classe entière de GS : aucun « en retard », aucune erreur");
    await p.context().close();

    p = await ouvre(b, function () { window.__gs = []; window.__sons = [3, 12, 8, 12, 13, 12, 12, 12, 12, 12, 12, 18]; }); k = await cartes(p);
    ok(["Lucas", "Amine"].every(function (n) { return /en retard/.test(k[n].a) && k[n].c === "red"; }) && k.Sacha.c === "green" && k.Alya.c === "yellow", "classe de CP seuls : retards, milieu et avance inchangés");
    await p.context().close();
  } catch (e) { bad++; console.log("ÉCHEC (exception) " + (e && e.stack || e)); }
  finally { await b.close(); srv.kill(); }
  console.log(bad ? "=== " + bad + " ÉCHEC(S) ===" : "=== TOUT PASSE ==="); process.exit(bad ? 1 : 0);
})();
