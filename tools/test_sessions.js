/* Sessions des élèves (19/12/2026, session-eleve.js) : joué dans un vrai navigateur sur les faux serveurs, horloge accélérée
   (ZooSession.now décalé), élèves fictifs seulement, aucun appel réseau hors du serveur local.
   Usage (depuis la racine) : python3 tools/build_test_pages.py && node tools/test_sessions.js */
var path = require("path"), cp = require("child_process"), pw = require("playwright");
var ROOT = path.join(__dirname, ".."), PORT = 8772, BASE = "http://127.0.0.1:" + PORT + "/", bad = 0, MIN = 60000;
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function ok(c, t) { if (!c) bad++; console.log((c ? "OK    " : "ÉCHEC ") + t); }
async function ctxOf(b, vp) {
  var ctx = await b.newContext({ viewport: vp || { width: 1200, height: 800 }, reducedMotion: "reduce" });
  await ctx.route("**/*", function (r) { return r.request().url().indexOf(BASE) === 0 ? r.continue() : r.abort(); });   /* rien ne sort */
  return ctx;
}
async function page(ctx, url) {
  var p = await ctx.newPage(); p.errs = [];
  p.on("pageerror", function (e) { p.errs.push(e.message); });
  p.on("dialog", function (d) { d.dismiss(); });
  await p.addInitScript(function () { window.speechSynthesis = undefined; });
  await p.goto(BASE + url); await sleep(1200);
  return p;
}
/* horloge accélérée : ZooSession.now = vraie heure + décalage (minutes) ; check() = le contrôle des 5 s, joué tout de suite */
async function clock(p) { await p.evaluate(function () { var o = Date.now.bind(Date); window.__off = 0; window.ZooSession.now = function () { return o() + window.__off; }; }); }
async function at(p, min, touch) {
  await p.evaluate(function (a) { window.__off = a[0] * 60000; if (a[1]) document.dispatchEvent(new Event("pointerdown")); if (window.ZooSession) window.ZooSession.check(); }, [min, touch]);
  await sleep(150);
}
var bar = function (p) { return p.evaluate(function () { var b = document.querySelector(".zs-bar"); return b && !b.hidden ? { kind: b.getAttribute("data-kind"), text: b.textContent, role: b.getAttribute("role"), live: b.getAttribute("aria-live"), h: b.getBoundingClientRect().height, w: b.getBoundingClientRect().width } : null; }); };
var rec = function (p) { return p.evaluate(function () { return window.ZooSession.record(); }); };
async function waitUrl(p, re, ms) { for (var t = 0; t < (ms || 9000); t += 200) { if (re.test(p.url())) return true; await sleep(200); } return false; }

(async function () {
  var srv = cp.spawn("python3", ["-m", "http.server", String(PORT), "--bind", "127.0.0.1", "--directory", path.join(ROOT, "tools/test-site")], { stdio: "ignore" });
  await sleep(700);
  var b = await pw.chromium.launch();
  try {
    /* 1. Lecture, durée maximale 10 min : bandeaux, activité, coupure « fin », progression gardée */
    var ctx = await ctxOf(b), p = await page(ctx, "zoo-test.html?tk=jetonA&sessmax=10");
    await clock(p);
    var r0 = await rec(p), ls = await p.evaluate(function () { return localStorage.getItem("zoo_session"); });
    ok(r0 && r0.s > 0 && !r0.e, "lecture : session ouverte à la connexion");
    ok(ls.indexOf("jetonA") < 0, "lecture : le jeton n’est pas recopié dans la mémoire de l’appareil (empreinte seulement)");
    await p.evaluate(function () { window.__t.save(); }); await sleep(1500);
    ok(await p.evaluate(function (s) { var x = window.__srv.me.progress.sess; return !!x && x.s === s; }, r0.s), "lecture : début de session rangé dans la progression");
    ok(!(await bar(p)), "lecture : pas de bandeau au départ");
    await at(p, 3, true); await at(p, 6.5, false);
    ok(!(await bar(p)), "activité : toucher à 3 min repousse la coupure (rien à 6 min 30)");
    await at(p, 7.2, false);
    var bi = await bar(p);
    ok(bi && bi.kind === "idle" && bi.role === "status" && bi.live === "polite", "inactivité : bandeau « Tu es encore là ? » 1 min avant, lu par les lecteurs d’écran");
    ok(await p.evaluate(function () { var e = document.elementFromPoint(innerWidth / 2, innerHeight / 2); return !e || !e.closest(".zs-bar"); }), "bandeau non bloquant : le milieu de l’écran reste touchable");
    await at(p, 7.3, true);
    ok(!(await bar(p)), "un toucher fait disparaître le bandeau");
    await at(p, 9.1, true);
    var bm = await bar(p);
    ok(bm && bm.kind === "max" && /encore une minute/.test(bm.text), "durée maximale : bandeau « encore une minute » à 9 min");
    /* une réussite confirmée juste avant la coupure : elle doit partir au serveur, une seule fois */
    await p.evaluate(function () { var d = window.__t.getData(); d.results.push({ id: "rsess1", sid: "s-moi", sound: "voy", k: "s", mclm: 50, ts: Date.now(), src: "train" }); window.__t.save(); });
    var saved = null;
    await p.exposeFunction("__keep2", function (j) { saved = j; });
    await p.evaluate(function () { var m = window.__srv.me, v = m.progress; Object.defineProperty(m, "progress", { configurable: true, get: function () { return v; }, set: function (x) { v = x; window.__keep2(JSON.stringify(x)); } }); });
    await at(p, 10.05, false);
    ok(await waitUrl(p, /eleve\.html\?m=fin/), "durée atteinte : retour à la connexion avec le message de fin");
    var sv = saved ? JSON.parse(saved) : null;
    ok(sv && sv.results.filter(function (x) { return x.id === "rsess1"; }).length === 1, "progression conservée avant la coupure, sans doublon");
    ok(sv && sv.sess && sv.sess.e === 1 && sv.sess.s === r0.s, "fin de session enregistrée (début inchangé, fermée)");
    await sleep(500);
    ok(await p.evaluate(function () { return !sessionStorage.getItem("zoo_student_token"); }), "jeton retiré : pas de retour automatique dans le Zoo");
    var note = await p.evaluate(function () { var n = document.getElementById("sessNote"); return n && n.getAttribute("role") === "status" ? n.textContent : ""; });
    ok(/temps de Zoo est fini/.test(note), "page de connexion : « Le temps de Zoo est fini pour cette fois. »");
    ok(p.errs.length === 0, "lecture : aucune erreur (" + p.errs.join(" | ") + ")");
    await ctx.close();

    /* 2. illimitée, lecture à voix haute, rechargement, passage Français ⇄ Maths, retour d’arrière-plan */
    ctx = await ctxOf(b); p = await page(ctx, "zoo-test.html?tk=jetonB");
    await clock(p);
    var s0 = (await rec(p)).s, still = true;
    for (var m = 4; m <= 200; m += 4) { await p.evaluate(function (a) { window.__off = a * 60000; document.dispatchEvent(new Event("pointerdown")); window.ZooSession.check(); }, m); if (!/zoo-test/.test(p.url()) || (await p.evaluate(function () { return window.ZooSession.ended(); }))) { still = false; break; } }
    ok(still && !(await bar(p)), "illimitée : 3 h 20 d’activité sans coupure ni bandeau, aucune limite par jour");
    await p.evaluate(function () { window.__t.S.phase = "running"; });
    await at(p, 209, false);
    ok(!(await p.evaluate(function () { return window.ZooSession.ended(); })), "lecture chronométrée en cours : compte comme activité (9 min sans toucher)");
    await p.evaluate(function () { window.__t.S.phase = "idle"; });
    /* un son ou une voix joués par le Zoo ne comptent pas : seul un toucher repousse la coupure */
    var l0 = (await rec(p)).l;
    await p.evaluate(function () { window.__off = 211 * 60000; ["play", "playing", "ended", "timeupdate"].forEach(function (t) { document.dispatchEvent(new Event(t)); var a = document.createElement("audio"); document.body.appendChild(a); a.dispatchEvent(new Event(t)); a.remove(); }); });
    ok((await rec(p)).l === l0, "un son joué par le Zoo ne compte pas comme activité");
    await p.reload(); await sleep(1300); await clock(p);
    await p.evaluate(function () { window.__off = 211 * 60000; });
    ok((await rec(p)).s === s0, "rechargement : même session, la durée n’est pas remise à zéro");
    await p.goto(BASE + "labo-calcul-test.html?tk=jetonB"); await sleep(1800); await clock(p);
    await p.evaluate(function () { window.__off = 211 * 60000; });   /* même horloge accélérée qu’en Lecture */
    ok((await rec(p)).s === s0, "passage en Maths : même session (pas de remise à zéro)");
    var labDoc = null;
    await p.exposeFunction("__labKeep", function (j) { labDoc = JSON.parse(j); });
    await p.evaluate(function () { var L = window.__lab, v = L.doc; Object.defineProperty(L, "doc", { configurable: true, get: function () { return v; }, set: function (x) { v = x; window.__labKeep(JSON.stringify(x)); } }); });
    /* tablette en veille 6 minutes, puis l’élève revient : la session est fermée au retour, sans attendre */
    await p.evaluate(function () { window.__off += 6 * 60000; document.dispatchEvent(new Event("visibilitychange")); });
    ok(await waitUrl(p, /eleve\.html\?vers=calcul&m=pause/), "retour d’arrière-plan après 6 min : session fermée (message « pause »)");
    ok(labDoc && labDoc.sess && labDoc.sess.s === s0 && labDoc.sess.e === 1, "Maths : session fermée enregistrée avant de quitter (même début qu’en Lecture)");
    ok(/rien touché pendant 5 minutes/.test(await p.evaluate(function () { var n = document.getElementById("sessNote"); return n ? n.textContent : ""; })), "page de connexion : message d’inactivité");
    ok(await p.evaluate(function () { return !!document.querySelector("#profils, #login"); }), "la connexion reste utilisable sous le message");
    await ctx.close();

    /* 3. deux élèves sur la même tablette : sessions séparées */
    ctx = await ctxOf(b); p = await page(ctx, "zoo-test.html?tk=jetonC");
    await clock(p); var c1 = (await rec(p)).s;
    await at(p, 4.5, false);   /* l’élève C part sans se déconnecter… */
    var q = await page(ctx, "zoo-test.html?tk=jetonD&eleve=lina");
    var c2 = await rec(q);
    ok(c2 && c2.s > c1, "autre élève (autre connexion) : nouvelle session, rien n’est hérité");
    ok(!(await bar(q)) && !(await q.evaluate(function () { return window.ZooSession.ended(); })), "autre élève : pas coupé par l’inactivité du précédent");
    await ctx.close();

    /* 4. Calcul, réseau en panne au moment de la coupure : on quitte quand même (6 s au plus) */
    ctx = await ctxOf(b); p = await page(ctx, "labo-calcul-test.html?tk=jetonE&sessmax=5");
    await clock(p);
    await p.evaluate(function () { window.__lab.saveFail = 99; });
    var t0 = Date.now();
    await at(p, 5.1, true);
    ok(await waitUrl(p, /eleve\.html\?vers=calcul&m=fin/, 9000) && Date.now() - t0 < 9000, "maths, réseau en panne : coupure quand même, sans bloquer l’élève");
    await ctx.close();

    /* 4 bis. « Me déconnecter » (Maths puis Lecture) : la session est terminée et enregistrée */
    ctx = await ctxOf(b); p = await page(ctx, "labo-calcul-test.html?tk=jetonG");
    var saves0 = await p.evaluate(function () { return window.__lab.saves; });
    ok(saves0 === 0, "Maths : aucune sauvegarde ajoutée à l’ouverture (" + saves0 + ")");
    var gDoc = null; await p.exposeFunction("__gKeep", function (j) { gDoc = JSON.parse(j); });
    await p.evaluate(function () { var L = window.__lab, v = L.doc; Object.defineProperty(L, "doc", { configurable: true, get: function () { return v; }, set: function (x) { v = x; window.__gKeep(JSON.stringify(x)); } }); });
    await p.evaluate(function () { document.getElementById("btn-logout").click(); });
    ok(await waitUrl(p, /eleve\.html$/, 5000) && gDoc && gDoc.sess && gDoc.sess.e === 1, "Maths, « Me déconnecter » : session terminée enregistrée");
    await ctx.close();

    ctx = await ctxOf(b); p = await page(ctx, "zoo-test.html?tk=jetonH");
    var hDoc = null; await p.exposeFunction("__hKeep", function (j) { hDoc = JSON.parse(j); });
    await p.evaluate(function () { var m = window.__srv.me, v = m.progress; Object.defineProperty(m, "progress", { configurable: true, get: function () { return v; }, set: function (x) { v = x; window.__hKeep(JSON.stringify(x)); } }); });
    await p.evaluate(function () { document.getElementById("btn-logout").click(); });
    await waitUrl(p, /eleve\.html$/, 5000); await sleep(300);
    ok(hDoc && hDoc.sess && hDoc.sess.e === 1, "Lecture, « Me déconnecter » : session terminée envoyée avec la dernière sauvegarde");
    await ctx.close();

    /* 5. téléphone 375 × 667 : le bandeau tient dans l’écran */
    ctx = await ctxOf(b, { width: 375, height: 667 }); p = await page(ctx, "zoo-test.html?tk=jetonF");
    await clock(p); await at(p, 4.2, false);
    var bt = await bar(p);
    ok(bt && bt.w <= 375 && bt.h < 120, "téléphone : bandeau lisible dans l’écran (" + (bt && Math.round(bt.w)) + " × " + (bt && Math.round(bt.h)) + ")");
    await p.screenshot({ path: path.join(ROOT, "tools/test-site/session-bandeau-375.png") });
    await ctx.close();

    /* 6. enseignant : ligne de session à côté du prénom, réglage « Durée de session » */
    ctx = await ctxOf(b, { width: 1300, height: 900 });
    p = await ctx.newPage(); p.errs = []; p.on("pageerror", function (e) { p.errs.push(e.message); });
    await p.addInitScript(function () { localStorage.setItem("sb-test-auth-token", JSON.stringify({ access_token: "x" })); });
    await p.goto(BASE + "enseignants-test.html?role=teacher&teacher=1&pedago=1&sessions=1");
    await p.locator('.teacher-nav [data-tab="pedagogie"]').evaluate(function (el) { el.click(); });
    await p.locator(".pb-kid").first().waitFor(); await sleep(1200);
    var tiles = await p.evaluate(function () { var o = {}; document.querySelectorAll(".pb-kid").forEach(function (k) { o[k.querySelector(".pb-kname").textContent] = (k.querySelector(".pb-ksess") || {}).textContent; }); return o; });
    ok(/^🕒 \d\d\/\d\d · 9 h 05 · 25 min$/.test(tiles.Lucas || ""), "pilotage : session terminée = date, heure, durée (" + tiles.Lucas + ")");
    ok(/^🟢 En cours depuis /.test(tiles.Inaya || ""), "pilotage : session en cours distinguée (" + tiles.Inaya + ")");
    ok(tiles.Amine === "Session non mesurée", "pilotage : élève déjà venu sans relevé = « Session non mesurée » (rien d’inventé)");
    ok(tiles.Sacha === "Jamais connecté", "pilotage : « Jamais connecté »");
    var T = await p.evaluate(function () { var Z = window.ZooPeda, n = Date.now(); return [Z.sessText(Z.sessInfo({ p: { sess: { s: n - 40 * 60000, l: n - 39.7 * 60000 } } }, n), n), Z.sessText(Z.sessInfo({ p: { sess: { s: n - 3 * 60000, l: n - 2 * 60000 } } }, n), n)]; });
    ok(/aujourd’hui .* moins d’1 min$/.test(T[0]), "session fermée sans dernière sauvegarde : terminée après 5 min sans signe (" + T[0] + ")");
    ok(/^🟢 En cours/.test(T[1]), "session récente non fermée : en cours");
    await p.click(".pb-sessbtn"); await p.locator(".pb-sessbox").waitFor();
    ok(await p.evaluate(function () { return [].some.call(document.querySelectorAll(".pb-sessrow"), function (r) { return /Mostafa/.test(r.textContent) && r.querySelector("input").value === "15"; }); }), "durée de session : réglage existant relu (15 min)");
    var row = p.locator(".pb-sesslist .pb-sessrow", { hasText: "Lucas" }).locator("input");
    await row.fill("3"); await row.dispatchEvent("change"); await sleep(1500);
    var st1 = await p.evaluate(function () { return (window.__auth.zooSettings.settings || {}).sessionMax || {}; });
    ok(st1.p0 === 5 && st1.p3 === 15, "durée de session : 3 ramené à 5 min, enregistré pour cet élève seulement");
    ok(/✓/.test(await p.locator(".pb-sessmsg").textContent()), "durée de session : « ✓ » après l’enregistrement");
    await row.fill(""); await row.dispatchEvent("change"); await sleep(1500);
    st1 = await p.evaluate(function () { return (window.__auth.zooSettings.settings || {}).sessionMax || {}; });
    ok(st1.p0 === undefined, "durée de session : vide = illimitée (réglage retiré)");
    await p.locator(".pb-sessbox .pb-sessrow").first().locator("input").fill("30"); await p.click(".pb-sessbox .pb-sessrow button"); await sleep(1500);
    st1 = await p.evaluate(function () { return (window.__auth.zooSettings.settings || {}).sessionMax || {}; });
    ok(st1.p0 === 30 && st1.p11 === 30 && st1.p3 === 30, "durée de session : « Appliquer à tous »");
    ok(p.errs.length === 0, "enseignant : aucune erreur (" + p.errs.join(" | ") + ")");
    await p.setViewportSize({ width: 375, height: 667 }); await sleep(400);
    ok(await p.evaluate(function () { return document.documentElement.scrollWidth <= 380; }), "enseignant, téléphone : pas de défilement horizontal");
    await p.screenshot({ path: path.join(ROOT, "tools/test-site/session-enseignant-375.png") });
    await ctx.close();
  } catch (e) { bad++; console.log("ÉCHEC exception : " + (e && e.stack || e)); }
  await b.close(); srv.kill();
  console.log(bad ? bad + " échec(s)" : "Tout est bon.");
  process.exit(bad ? 1 : 0);
})();
