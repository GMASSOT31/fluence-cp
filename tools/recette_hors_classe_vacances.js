/* Recette « Exercices hors classe » avant les vacances de Noël (17/12/2026) : peut-on distribuer les codes aux familles ?
   Complète test_mode_hors_classe.js, test_hors_classe_exercices.js et test_hors_classe_catalogue.js (qui restent la référence)
   sur ce qu'ils ne couvrent pas : où trouver le code / QR, vacances réglées par l'interface, connexion par eleve.html depuis un
   navigateur neuf (lien du QR, mauvais code, retour au lien, rafraîchissement), bornes des vacances, interruption, deux profils isolés.
   Faux serveurs seulement (tools/fake-*.js), profils fictifs, aucune requête hors de 127.0.0.1 (tout le reste est coupé).
   Le « serveur » fictif est le localStorage « zoo_faux_mode » : il est recopié d'un navigateur à l'autre (sync), comme le ferait la vraie base.
   Limite : la connexion fictive ne sait pas quel élève s'est connecté ; après la redirection, le Zoo de test joue l'élève choisi (&hcid=).
   Usage : python3 tools/build_test_pages.py && node tools/recette_hors_classe_vacances.js   (captures : SHOTS=/dossier) */
var path = require("path"), cp = require("child_process"), pw = require("playwright");
var ROOT = path.join(__dirname, ".."), PORT = 8781, BASE = "http://127.0.0.1:" + PORT + "/", bad = 0, n = 0, SHOTS = process.env.SHOTS, KEY = "zoo_faux_mode";
var CODE = "D2E0FC0B45", PIN = "4321";   /* code de classe et code secret du faux serveur (tools/fake-auth.js), jamais réels */
var blocked = [];
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function ok(c, t) { n++; if (!c) bad++; console.log((c ? "OK    " : "ÉCHEC ") + t); }
var shot = async function (p, name) { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, name + ".png"), fullPage: true }); };

/* un navigateur « neuf » (aucune session, aucun stockage) ; zoo = URL de test du Zoo vers laquelle la redirection de eleve.html est servie */
async function fresh(b, opt) {
  var ctx = await b.newContext(Object.assign({ locale: "fr-FR", timezoneId: "Europe/Paris", reducedMotion: "reduce", deviceScaleFactor: SHOTS ? 2 : 1 }, opt || {}));
  ctx.redirectTo = {};
  await ctx.route("**/*", function (r) {
    var u = r.request().url();
    if (u.indexOf(BASE) !== 0) { blocked.push(u.slice(0, 120)); return r.abort(); }   /* rien ne sort : vrai serveur, polices et bibliothèques des CDN coupés */
    var m = /\/(zoo-connecte|labo-calcul)\.html(\?.*)?$/.exec(u.split("#")[0]);
    if (m && ctx.redirectTo[m[1]] && !/apercu|integre/.test(u)) { ctx.lastRedirect = u; return r.fulfill({ status: 302, headers: { location: BASE + ctx.redirectTo[m[1]] } }); }
    return r.continue();
  });
  await ctx.addInitScript(function () {
    window.__said = [];
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    Object.defineProperty(window, "speechSynthesis", { value: { speak: function (u) { window.__said.push(String(u.text)); if (u.onend) setTimeout(u.onend, 5); }, cancel: function () {}, getVoices: function () { return []; }, speaking: false, pending: false, addEventListener: function () {} }, configurable: true });
  });
  return ctx;
}
async function open(ctx, url, wait) {
  var p = await ctx.newPage(); p.errs = [];
  p.on("pageerror", function (e) { p.errs.push(e.message); });
  p.on("dialog", function (d) { p.errs.push("alerte : " + d.message()); d.dismiss(); });
  if (url) { await p.goto(BASE + url); await sleep(wait || 1300); }
  return p;
}
/* « serveur » fictif partagé : lire dans un navigateur, écrire dans un autre (avant chargement : addInitScript ; après : setItem) */
var getSrv = function (p) { return p.evaluate(function (k) { return localStorage.getItem(k); }, KEY); };
async function putSrv(ctx, p, s) {
  if (!ctx.seeded) { ctx.seeded = 1; await ctx.addInitScript(function (a) { if (!localStorage.getItem(a[0])) localStorage.setItem(a[0], a[1]); }, [KEY, s]); }
  if (p) await p.evaluate(function (a) { localStorage.setItem(a[0], a[1]); }, [KEY, s]);
}
var clock = function (p, w) { return p.evaluate(function (x) { window.FauxMode.setNow(x); }, w); };
var dump = function (p) { return p.evaluate(function (k) { return (JSON.parse(localStorage.getItem(k) || "{}").out) || { students: {}, assign: [], gains: [] }; }, KEY); };
var info = function (p) { return p.evaluate(function () { return window.FauxMode.info("c1"); }); };

/* enseignant : fiche d'un élève, vignette « Hors classe » ouverte */
var box = function (p) { return p.locator("[data-hc-student]"); };
async function kid(p, name) {
  if (await p.locator(".pb-fback").count()) await p.locator(".pb-fback").first().click();
  await p.locator(".pb-kid", { hasText: name }).first().click(); await box(p).waitFor(); await sleep(450);
  if ((await box(p).locator(".hc-out-tog").getAttribute("aria-expanded")) !== "true") { await box(p).locator(".hc-out-tog").click(); await sleep(150); }
}
var pick = function (p, label, value) { return p.locator('.hc-out-f:has(span:text-is("' + label + '")) select').selectOption(value); };
async function give(p, steps) {
  await box(p).locator(".hc-out-add").click(); await sleep(200);
  for (var i = 0; i < steps.length; i++) { await pick(p, steps[i][0], steps[i][1]); await sleep(150); }
  await box(p).locator(".hc-out-ok").click(); await sleep(450);
}
/* élève, Zoo de Lecture */
function zoo(p) {
  return p.evaluate(function () {
    function shown(s) { return [].slice.call(document.querySelectorAll(s)).some(function (e) { return !e.hidden && getComputedStyle(e).display !== "none" && e.getClientRects().length > 0; }); }
    var h = document.getElementById("home-body"), x = __t.getOutx();
    return { out: __t.getOut(), text: h ? h.innerText.replace(/\s+/g, " ") : "", off: JSON.stringify(__srv.me.progress), credits: x.credits, nst: x.stickers.length,
      mission: /Ma mission/.test(h ? h.innerText : ""), games: shown('[data-go="jeux"]'), shop: shown('[data-go="boutique"]'), coins: shown("#top-coins"), panel: shown(".out-panel"),
      claims: __srv.calls.filter(function (c) { return /claim|submit_score/.test(c); }).length };
  });
}
async function closeWelcome(p) { for (var i = 0; i < 2; i++) if (await p.locator(".home-welcome:not(.out-games) .go-next").count()) { await p.locator(".home-welcome:not(.out-games) .go-next").first().click(); await sleep(250); } }
/* connexion par eleve.html (formulaire réel, faux serveur) ; renvoie l'adresse demandée après connexion */
async function login(ctx, p, url, nick, pin) {
  await p.goto(BASE + url); await sleep(900);
  if (nick != null) await p.fill("#nickname", nick);
  await p.fill("#pin", pin); await p.click("#submit"); await sleep(1800);
  return p.url();
}

(async function () {
  var srv = cp.spawn("python3", ["-m", "http.server", String(PORT), "--bind", "127.0.0.1", "--directory", path.join(ROOT, "tools/test-site")], { stdio: "ignore" });
  await sleep(700);
  var b = await pw.chromium.launch();
  var PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1" };
  try {
    console.log("\n=== 1. Enseignant fictif (ordinateur) : code, QR, vacances, devoirs ===");
    var T = await fresh(b, { viewport: { width: 1280, height: 900 } });
    await T.addInitScript(function () { try { localStorage.setItem("sb-test-auth-token", JSON.stringify({ access_token: "x" })); } catch (e) {} });
    var t = await open(T, "enseignants-test.html?teacher=1&role=teacher&pedago=1", 2600);
    await t.waitForFunction(function () { return !!window.CalcTeacher && document.querySelectorAll(".pb-kid").length >= 14; });
    await t.evaluate(function () { window.FauxMode.reset(); window.FauxMode.setNow("2026-12-17T10:00"); });   /* jeudi 17/12, 10 h, heure de Paris */
    ok((await info(t)).mode === "legacy", "au départ : mode hors classe désactivé pour la classe (rien ne change pour les élèves)");
    /* code et QR : Ma classe › ⋯ (Actions de la classe) › Connexion des élèves */
    await t.locator(".class-more .more-btn").first().click(); await sleep(400);
    var pan = (await t.locator(".class-panel").first().innerText()).replace(/\s+/g, " ");
    ok(/Connexion des élèves/i.test(pan) && pan.indexOf("Code de classe " + CODE) >= 0 && /Copier/.test(pan), "Ma classe › « ⋯ » › Connexion des élèves : « Code de classe " + CODE + " » + Copier");
    var qr = await t.locator(".class-panel .cp-row", { hasText: "Imprimer les QR codes" }).first();
    ok(await qr.isVisible() && /Français/.test(await qr.innerText()) && /Maths/.test(await qr.innerText()), "même panneau : « Imprimer les QR codes » › 📖 Français / ➕ Maths (" + (await qr.innerText()).replace(/\s+/g, " ") + ")");
    ok(/Temps de classe/i.test(pan), "même panneau : rubrique « Temps de classe » (réglage du hors classe)");
    await shot(t, "1-panneau-classe");
    /* vacances : Temps de classe › Régler › activer + vacances du 19/12 au 03/01 */
    await t.locator("[data-hc]").first().click(); await sleep(500);
    await t.check("#hc-on"); await sleep(500);
    await t.click("#hc-hol-add"); await sleep(500);
    var hol = t.locator(".hc-hol").first();
    await hol.locator('input[type=date]').nth(0).fill("2026-12-19"); await hol.locator('input[type=date]').nth(0).dispatchEvent("change"); await sleep(400);
    hol = t.locator(".hc-hol").first();
    await hol.locator('input[type=date]').nth(1).fill("2027-01-03"); await hol.locator('input[type=date]').nth(1).dispatchEvent("change"); await sleep(400);
    hol = t.locator(".hc-hol").first();
    await hol.locator('input[type=text]').fill("Noël"); await hol.locator('input[type=text]').dispatchEvent("change"); await sleep(500);
    var row = await t.evaluate(function (k) { return JSON.parse(localStorage.getItem(k)).classes.c1; }, KEY);
    ok(row && row.outside === true && row.holidays.length === 1 && row.holidays[0].from === "2026-12-19" && row.holidays[0].to === "2027-01-03" && row.holidays[0].label === "Noël",
      "réglage enregistré : hors classe activé, vacances « Noël » du 19/12/2026 au 03/01/2027 (" + JSON.stringify(row && row.holidays) + ")");
    var dlg = (await t.locator(".hc-x").first().evaluate(function (x) { var d = x.closest("[role=dialog]") || x.parentNode.parentNode; return d.innerText; })).replace(/\s+/g, " ");
    ok(/Mode classe|classe en ce moment/i.test(dlg), "jeudi 10 h : la fenêtre annonce le mode classe en ce moment (" + dlg.slice(0, 160) + ")");
    await shot(t, "1-temps-de-classe");
    await t.click(".hc-x"); await sleep(300);
    /* devoirs : Amine (français, récompenses), Lucas (français, récompenses décochées), lea (maths) ; Inaya : rien */
    await kid(t, "Amine"); await give(t, [["Activité", "phono"], ["Son", "voy"]]);
    await kid(t, "Lucas"); await give(t, [["Activité", "listen"], ["Son", "m"]]); await box(t).locator(".hc-out-cb").uncheck(); await sleep(400);
    await kid(t, "lea");
    await box(t).locator(".hc-out-add").click(); await sleep(200); await pick(t, "Matière", "calcul"); await sleep(150); await pick(t, "Activité", "addition"); await sleep(150);
    await box(t).locator(".hc-out-ok").click(); await sleep(450);
    await kid(t, "Inaya");
    ok(/Aucun exercice hors classe pour Inaya/.test(await box(t).innerText()), "Inaya : aucun exercice hors classe (cas « sans devoir »)");
    var d = await dump(t), AM = d.assign[0].student_id, LU = d.assign[1].student_id, LE = d.assign[2].student_id;
    ok(d.assign.length === 3 && AM !== LU && LU !== LE && d.assign[0].spec.type === "phono" && d.assign[1].spec.type === "listen" && d.assign[2].subject === "calcul" && d.students[LU] && d.students[LU].rewards === false,
      "trois devoirs pour trois profils fictifs distincts (Amine J’entends, Lucas J’écoute sans récompenses, lea addition)");
    await shot(t, "1-fiche-inaya");
    var SRV = await getSrv(t);

    console.log("\n=== 2. Amine, téléphone neuf sans session, samedi 19/12 (vacances) ===");
    await clock(t, "2026-12-19T10:00"); SRV = await getSrv(t);
    var i1 = await info(t);
    ok(i1.mode === "home" && i1.out === true && i1.why === "holiday", "samedi 19/12 10 h : hors classe, raison = vacances (" + JSON.stringify(i1) + ")");
    var A = await fresh(b, PHONE); await putSrv(A, null, SRV);
    A.redirectTo["zoo-connecte"] = "zoo-test.html?lirecartes=1&classe=c1&hcid=" + AM;
    var a = await open(A);
    /* lien du QR (eleve.html?code=…&nom=…) : code et prénom remplis */
    await a.goto(BASE + "eleve-test.html?code=" + CODE + "&nom=Amine"); await sleep(900);
    var pre = await a.evaluate(function () { return [document.getElementById("code").value, document.getElementById("nickname").value, document.activeElement && document.activeElement.id, !document.getElementById("login").hidden]; });
    ok(pre[0] === CODE && pre[1] === "Amine" && pre[3], "lien du QR ouvert : formulaire affiché, code de classe et prénom déjà remplis (" + pre.join(" | ") + ")");
    ok(pre[2] === "pin", "le curseur est sur le code secret");
    await shot(a, "2-eleve-qr");
    var u0 = await login(A, a, "eleve-test.html?code=" + CODE + "&nom=Amine", null, "1234");
    var err = await a.locator("#error").innerText();
    ok(/eleve-test/.test(u0) && /Code incorrect/.test(err), "mauvais code secret : message « " + err + " », on reste sur la connexion");
    var u1 = await login(A, a, "eleve-test.html?code=" + CODE + "&nom=Amine", null, PIN);
    ok(/zoo-connecte\.html#zt=[0-9a-f]{64}$/.test(A.lastRedirect || "") || /#zt=[0-9a-f]{64}/.test(u1), "bon code secret : redirection vers zoo-connecte.html avec un jeton (" + (A.lastRedirect || "").replace(/#zt=.*/, "#zt=…") + ")");
    await sleep(800); await closeWelcome(a);
    var z = await zoo(a);
    ok(z.out && /J’entends/.test(z.text) && !z.mission && !z.games && !z.shop && !z.coins, "Zoo d’Amine : seulement son devoir (J’entends) ; Ma mission, jeux, boutique et pièces en pause (" + z.text.slice(0, 140) + ")");
    var official = z.off;
    await shot(a, "2-amine-accueil");
    /* rafraîchir */
    await a.reload(); await sleep(1500); await closeWelcome(a); z = await zoo(a);
    ok(z.out && /J’entends/.test(z.text) && !z.mission, "rafraîchir la page : même écran hors classe");
    /* retour au lien (sans ?code) : la session gardée renvoie au Zoo */
    A.lastRedirect = null;
    await a.goto(BASE + "eleve-test.html"); await sleep(2000); await closeWelcome(a);
    ok(/zoo-connecte\.html/.test(A.lastRedirect || "") && /zoo-test\.html/.test(a.url()), "rouvrir eleve.html (signet) avec la session gardée : retour direct au Zoo, sans retaper le code (" + (A.lastRedirect || "aucune redirection") + ")");
    /* rouvrir le lien du QR : formulaire (choix du site : un QR ouvre toujours la connexion) */
    await a.goto(BASE + "eleve-test.html?code=" + CODE + "&nom=Amine"); await sleep(900);
    ok(!(await a.locator("#login").isHidden()), "rouvrir le lien du QR : le formulaire réapparaît (code et prénom remplis, il faut le code secret)");
    await a.goto(BASE + "eleve-test.html"); await sleep(2000); await closeWelcome(a);
    /* interruption : exercice commencé puis page fermée / rechargée */
    await a.click("#home-body .home-next"); await sleep(600);
    ok(await a.evaluate(function () { return !document.getElementById("v-phono").hidden; }), "le gros bouton ouvre le devoir J’entends");
    await a.reload(); await sleep(1500); await closeWelcome(a);
    SRV = await getSrv(a); d = JSON.parse(SRV).out;
    z = await zoo(a);
    ok(d.assign[0].done_count === 0 && !d.gains.length && z.out && /J’entends/.test(z.text) && !/Déjà faits/.test(z.text), "interruption (rechargement en plein exercice) : rien d’écrit, le devoir est toujours « à faire »");
    /* terminer (avec 3 erreurs), refaire, rouvrir */
    await a.click("#home-body .home-next"); await sleep(600);
    await a.evaluate(function () { __t.PH.run.failed = 3; __t.phonoEnd(); }); await sleep(1000);
    var end = await a.evaluate(function () { return document.getElementById("phono-body").innerText.replace(/\s+/g, " "); });
    d = await dump(a); z = await zoo(a);
    ok(/Exercice fait/.test(end) && !/pièce/i.test(end) && d.assign[0].done_count === 1 && d.gains.length === 1, "fin avec 3 erreurs : « Exercice fait », noté fait hors classe, 1 autocollant + 1 partie, aucune pièce");
    ok(z.off === official && z.claims === 0, "progression de classe (sons, pièces, parties de classe) inchangée, rien réclamé");
    await shot(a, "2-amine-fait");
    if (await a.locator("#out-keep").count()) { await a.click("#out-keep"); await sleep(600); }
    await a.locator(".out-panel button", { hasText: "Refaire" }).first().click(); await sleep(10500);   /* plus de 10 s après : sinon le serveur le prend pour un double envoi */
    await a.evaluate(function () { __t.PH.run.failed = 0; __t.phonoEnd(); }); await sleep(1000);
    d = await dump(a);
    ok(d.assign[0].done_count === 2 && d.gains.length === 1, "refaire : compté une 2e fois, toujours un seul autocollant et une seule partie");
    await a.reload(); await sleep(1500); await closeWelcome(a); z = await zoo(a);
    ok(/Déjà faits/.test(z.text) && z.credits === 1 && z.nst === 1, "rouvrir : devoir rangé dans « Déjà faits », 1 autocollant, 1 partie gardée");
    ok(a.errs.length === 0, "Amine : aucune erreur de page (" + a.errs.join(" | ") + ")");
    SRV = await getSrv(a);

    console.log("\n=== 3. Autres profils sur d’autres appareils neufs (isolement) ===");
    /* Inaya : aucun devoir */
    var I = await fresh(b, PHONE); await putSrv(I, null, SRV);
    I.redirectTo["zoo-connecte"] = "zoo-test.html?lirecartes=1&classe=c1&eleve=inaya&hcid=p-inaya-sans-devoir";
    var ii = await open(I); await login(I, ii, "eleve-test.html?code=" + CODE + "&nom=Inaya", null, PIN); await sleep(800); await closeWelcome(ii);
    z = await zoo(ii);
    ok(z.out && /Pas d’exercice|Ta mission t’attend en classe|pas d’exercice/i.test(z.text) && !/J’entends|J’écoute/.test(z.text) && !z.mission && !z.games, "profil sans devoir : message « pas d’exercice », rien des autres, mission en pause (" + z.text.slice(0, 120) + ")");
    await shot(ii, "3-sans-devoir");
    /* Lucas : son devoir seulement, récompenses décochées */
    var L = await fresh(b, PHONE); await putSrv(L, null, SRV);
    L.redirectTo["zoo-connecte"] = "zoo-test.html?lirecartes=1&classe=c1&eleve=lucas&hcid=" + LU;
    var l = await open(L); await login(L, l, "eleve-test.html?code=" + CODE + "&nom=Lucas", null, PIN); await sleep(800); await closeWelcome(l);
    z = await zoo(l);
    ok(z.out && /J’écoute/.test(z.text) && !/J’entends/.test(z.text) && z.nst === 0 && z.credits === 0, "Lucas : son devoir (J’écoute) seulement, ni le devoir ni l’autocollant d’Amine");
    await l.click("#home-body .home-next"); await sleep(600);
    await l.evaluate(function () { __t.LS.run.failed = 1; __t.listenEnd(); }); await sleep(1000);
    d = await dump(l); z = await zoo(l);
    var lu = d.assign.filter(function (x) { return x.student_id === LU; })[0];
    ok(lu.done_count === 1 && !d.gains.some(function (g) { return g.student_id === LU; }) && z.credits === 0, "Lucas (récompenses désactivées) : fait hors classe noté, aucun autocollant ni partie");
    ok(d.assign[0].done_count === 2 && d.gains.length === 1, "le devoir et le gain d’Amine ne bougent pas");
    SRV = await getSrv(l);
    /* lea : maths, par le lien « calcul » */
    var K = await fresh(b, PHONE); await putSrv(K, null, SRV);
    K.redirectTo["labo-calcul"] = "labo-calcul-test.html?classe=c1&hcid=" + LE;
    var k = await open(K); await login(K, k, "eleve-test.html?vers=calcul&code=" + CODE + "&nom=lea", null, PIN); await sleep(1500);
    if (await k.locator(".home-welcome .go-next").count()) { await k.click(".home-welcome .go-next"); await sleep(250); }
    var ktxt = (await k.locator("#view").innerText()).replace(/\s+/g, " ");
    ok(/labo-calcul\.html/.test(K.lastRedirect || "") && await k.evaluate(function () { return document.body.classList.contains("mode-out"); }) && /Addition/i.test(ktxt) && !/J’entends|J’écoute/.test(ktxt), "lea (maths, lien du Zoo de Calcul) : hors classe, son devoir d’addition seulement (" + ktxt.slice(0, 110) + ")");
    var lev0 = await k.evaluate(function () { return JSON.stringify([window.__lab.me.levels, window.__lab.me.coins]); });
    await k.click("#view .home-next"); await sleep(400);
    for (var q = 0; q < 120; q++) {
      var st = await k.evaluate(function () { var R = window.__R, bs = [].slice.call(document.querySelectorAll("#view .choice")); if (!bs.length || !R || !R.qs || !R.qs[R.i]) return "fin"; var g = bs.filter(function (x) { return x.textContent === String(R.qs[R.i].answer) && !x.disabled; })[0]; if (g) { g.click(); return "ok"; } return "att"; });
      await sleep(st === "fin" ? 250 : 90);
      if (st === "fin" && q > 3 && !(await k.evaluate(function () { return /Je range ton résultat/.test(document.getElementById("view").innerText); }))) break;
    }
    await sleep(600);
    ktxt = (await k.locator("#view").innerText()).replace(/\s+/g, " "); d = await dump(k);
    var le = d.assign.filter(function (x) { return x.student_id === LE; })[0];
    ok(/Exercice fait/.test(ktxt) && le.done_count === 1 && (await k.evaluate(function () { return JSON.stringify([window.__lab.me.levels, window.__lab.me.coins]); })) === lev0, "lea : « Exercice fait », noté fait hors classe ; étapes et pièces du calcul inchangées");
    await shot(k, "3-lea-fait");
    ok(ii.errs.length + l.errs.length + k.errs.length === 0, "Inaya, Lucas, lea : aucune erreur de page (" + ii.errs.concat(l.errs, k.errs).join(" | ") + ")");
    SRV = await getSrv(k);

    console.log("\n=== 4. Ce que voit l’enseignant ===");
    await putSrv(T, t, SRV); await t.reload(); await sleep(2600); await t.waitForFunction(function () { return document.querySelectorAll(".pb-kid").length >= 14; });
    await kid(t, "Amine"); var s = (await box(t).innerText()).replace(/\s+/g, " ");
    ok(/Fait hors classe/.test(s) && /2 fois/.test(s) && /1 autocollant/.test(s) && !/acquis|validé/i.test(s), "Amine : « Fait hors classe … 2 fois », 1 autocollant, jamais « acquis » (" + s.slice(0, 200) + ")");
    await kid(t, "Lucas"); s = (await box(t).innerText()).replace(/\s+/g, " ");
    ok(/Fait hors classe/.test(s) && !/autocollant/.test(s.replace(/un autocollant et une partie/g, "")), "Lucas : « Fait hors classe », aucun gain");
    await kid(t, "lea"); s = (await box(t).innerText()).replace(/\s+/g, " ");
    ok(/Fait hors classe/.test(s), "lea : « Fait hors classe » (maths)");
    await shot(t, "4-fiche-lea");

    console.log("\n=== 5. Bornes de la période et reprise de la classe ===");
    var at = async function (w) { await clock(t, w); return info(t); };
    var B = [["2026-12-18T16:29", "class"], ["2026-12-18T16:30", "home"], ["2026-12-22T10:00", "home"], ["2027-01-03T23:59", "home"], ["2027-01-04T08:29", "home"], ["2027-01-04T08:30", "class"], ["2027-01-06T10:00", "home"]];
    var res = [];
    for (var j = 0; j < B.length; j++) { var r = await at(B[j][0]); res.push(B[j][0] + "=" + r.mode + "/" + r.why); ok(r.mode === B[j][1] && (r.mode !== "home" || r.out === true), B[j][0] + " (heure de Paris) : " + (B[j][1] === "class" ? "mode classe" : "hors classe") + " (" + r.why + ")"); }
    /* reprise vue par Amine le lundi 4 janvier à 9 h */
    await clock(t, "2027-01-04T09:00"); SRV = await getSrv(t); await putSrv(A, a, SRV);
    await a.reload(); await sleep(1800);
    z = await zoo(a);
    ok(!z.out && !z.panel && z.games && !/Déjà faits/.test(z.text), "lundi 4/01 9 h : retour en classe, Ma mission et les jeux reviennent, plus rien du hors classe (" + z.text.slice(0, 120) + ")");
    var cls = await a.evaluate(async function () { var cl = window.supabase.createClient("x", "y"), r = await cl.rpc("student_out_play", { p_token: "tok" }); return r.data && r.data.reason; });
    ok(cls === "class", "en classe : la partie gagnée hors classe n’est pas utilisable (elle attend le prochain hors classe)");
    await shot(a, "5-amine-reprise");
    /* désactivation : plus rien hors classe, même un mercredi */
    await t.locator(".pb-fback").first().click().catch(function () {}); await sleep(300);
    await t.locator(".class-more .more-btn").first().click(); await sleep(400); await t.locator("[data-hc]").first().click(); await sleep(500);
    await t.uncheck("#hc-on"); await sleep(500); await t.click(".hc-x"); await sleep(200);
    await clock(t, "2027-01-06T10:00");
    var off = await info(t);
    ok(off.mode !== "home" || off.out !== true, "mode hors classe désactivé : le mercredi n’est plus « hors classe » (" + JSON.stringify(off) + ")");
    ok(t.errs.length === 0, "enseignant : aucune erreur de page (" + t.errs.join(" | ") + ")");
    var hosts = {}; blocked.forEach(function (u) { var h = /^https?:\/\/([^/]+)/.exec(u); if (h) hosts[h[1]] = (hosts[h[1]] || 0) + 1; });
    /* constat (17/12/2026) : dans les pages de test du Zoo, labo-switch.js interroge encore le vrai serveur (lab_my_access, lecture seule) ;
       ici ces appels sont coupés avant de partir. Le contrôle vérifie qu'aucun autre appel au vrai serveur n'a été tenté. */
    var sb = blocked.filter(function (u) { return /supabase/.test(u); }), other = sb.filter(function (u) { return !/rpc\/lab_my_access$/.test(u); });
    ok(other.length === 0, "vrai serveur : rien n’est parti (tout coupé) ; seuls " + sb.length + " appels lab_my_access de labo-switch.js ont été tentés par les pages de test ; autres requêtes coupées : " + JSON.stringify(hosts));
  } catch (e) { bad++; console.log("ÉCHEC (arrêt) " + (e && e.stack || e)); }
  await b.close(); srv.kill();
  console.log(bad ? "\n=== " + bad + " ÉCHEC(S) sur " + n + " ===" : "\n=== RECETTE HORS CLASSE / VACANCES : " + n + " CONTRÔLES PASSENT ===");
  process.exit(bad ? 1 : 0);
})();
