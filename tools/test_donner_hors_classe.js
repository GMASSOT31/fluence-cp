/* « 🏠 Donner hors classe » (Ma classe › ⋯ › Temps de classe, 18/12/2026) : un exercice hors classe donné à toute la classe ou à des élèves choisis.
   Faux serveurs seulement (tools/fake-auth.js + tools/fake-mode.js), profils fictifs ; rien ne sort de la machine.
   Usage : python3 tools/build_test_pages.py && node tools/test_donner_hors_classe.js   (captures : SHOTS=/dossier) */
var path = require("path"), cp = require("child_process"), pw = require("playwright");
var ROOT = path.join(__dirname, ".."), PORT = 8792, BASE = "http://127.0.0.1:" + PORT + "/", bad = 0, n = 0, SHOTS = process.env.SHOTS;
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function ok(c, t) { n++; if (!c) bad++; console.log((c ? "OK    " : "ÉCHEC ") + t); }
var shot = async function (p, name) { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, name + ".png"), fullPage: true }); };
async function page(ctx, url, wait) {
  var p = await ctx.newPage(); p.errs = [];
  p.on("pageerror", function (e) { p.errs.push(e.message); });
  p.on("dialog", function (d) { p.errs.push("alerte : " + d.message()); d.dismiss(); });
  await p.route("**/*", function (r) { return r.request().url().indexOf(BASE) === 0 ? r.continue() : r.abort(); });
  await p.addInitScript(function () {
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    Object.defineProperty(window, "speechSynthesis", { value: { speak: function (u) { if (u.onend) setTimeout(u.onend, 5); }, cancel: function () {}, getVoices: function () { return []; }, speaking: false, pending: false, addEventListener: function () {} }, configurable: true });
    try { localStorage.setItem("sb-test-auth-token", JSON.stringify({ access_token: "x" })); } catch (e) {}
  });
  await p.goto(BASE + url); await sleep(wait || 1300);
  return p;
}
var dump = function (p) { return p.evaluate(function () { return (JSON.parse(localStorage.getItem("zoo_faux_mode") || "{}").out) || { students: {}, assign: [], gains: [] }; }); };
var live = function (d, sid) { return d.assign.filter(function (a) { return a.student_id === sid && !a.removed_at; }); };
function key(a) { return a.subject + ":" + JSON.stringify(a.spec); }
async function openGive(p) {
  if (await p.locator(".pb-fback").count()) { await p.locator(".pb-fback").first().click(); await sleep(300); }
  await p.locator(".class-more .more-btn").first().click(); await sleep(400);
  await p.locator("[data-hc-give]").first().click(); await sleep(400);
  return p.locator(".hc-give");
}
var sel = function (p, label) { return p.locator('.hc-give .hc-out-f:has(span:text-is("' + label + '")) select'); };
/* choisir une cible par son libellé (les valeurs des cibles sont des numéros) */
async function pickText(p, label, re) {
  var opts = await sel(p, label).locator("option").evaluateAll(function (os) { return os.map(function (o) { return [o.value, o.textContent]; }); });
  var hit = opts.filter(function (o) { return re.test(o[1]); })[0]; if (!hit) throw new Error(label + " : aucune option " + re + " dans " + JSON.stringify(opts.slice(0, 8)));
  await sel(p, label).selectOption(hit[0]); return hit[1];
}
var dlgText = function (p) { return p.locator(".hc-give").innerText().then(function (t) { return t.replace(/\s+/g, " "); }); };

(async function () {
  var srv = cp.spawn("python3", ["-m", "http.server", String(PORT), "--bind", "127.0.0.1", "--directory", path.join(ROOT, "tools/test-site")], { stdio: "ignore" });
  await sleep(700);
  var b = await pw.chromium.launch();
  try {
    var ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce", locale: "fr-FR" });
    var t = await page(ctx, "enseignants-test.html?teacher=1&role=teacher&pedago=1", 2600);
    await t.waitForFunction(function () { return !!window.CalcTeacher && document.querySelectorAll(".pb-kid").length >= 14 && !!document.querySelector("[data-hc-give]"); }, null, { timeout: 20000 });
    await t.evaluate(function () { window.FauxMode.reset(); window.FauxMode.setNow("2026-12-19T10:00"); });
    var K = await t.evaluate(function () { var o = {}; window.ZooPeda.state.rows.forEach(function (r) { o[r.s.nickname] = r.s.id; }); return o; });
    var names = Object.keys(K), N = names.length, nKids = await t.locator(".pb-kid").count();
    ok(N === nKids && N >= 14, "élèves actifs de la classe : " + N + " (les mêmes que la liste de Ma classe)");
    var before = await t.evaluate(function () { return JSON.stringify([window.__auth.zooSettings && window.__auth.zooSettings.settings, window.__lab ? window.__lab.assignments : null]); });

    console.log("\n=== 1. Le vrai menu ===");
    await t.locator(".class-more .more-btn").first().click(); await sleep(400);
    var grp = (await t.locator(".class-panel .cp-group", { hasText: "Temps de classe" }).first().innerText()).replace(/\s+/g, " ");
    ok(/Donner hors classe/.test(grp) && /Régler le mode hors classe/.test(grp), "Ma classe › ⋯ › Temps de classe : « 🏠 Donner hors classe » à côté du réglage (" + grp + ")");
    await shot(t, "1-menu");
    await t.locator("[data-hc-give]").first().click(); await sleep(400);
    var g = await dlgText(t);
    ok(/Donner hors classe/.test(g) && /1\. L’exercice/.test(g) && /Toute la classe \(/.test(g) && /Choisir des élèves/.test(g), "la fenêtre s’ouvre : exercice, puis « Toute la classe (" + N + " élèves) » ou « Choisir des élèves »");
    var subs = await sel(t, "Matière").locator("option").allInnerTexts();
    ok(subs.join("|") === "📖 Français|➕ Maths", "matières proposées : " + subs.join(", "));
    /* annuler sans rien écrire */
    await t.locator(".hc-give-cancel").click(); await sleep(300);
    ok(!(await t.locator(".hc-give").count()) && !(await dump(t)).assign.length, "Annuler : la fenêtre se ferme, rien n’est attribué");
    /* annuler après le récapitulatif */
    await openGive(t); await t.locator(".hc-give-next").click(); await sleep(900);
    ok(/Récapitulatif/.test(await dlgText(t)), "Continuer : récapitulatif avant toute écriture");
    await t.locator(".hc-give-recap ~ .hc-row .hc-give-cancel").click(); await sleep(300);
    ok(!(await dump(t)).assign.length, "Annuler au récapitulatif : rien n’est attribué");

    console.log("\n=== 2. Français, toute la classe (avec des exercices déjà présents) ===");
    var AM = K.Amine, LU = K.Lucas, IN = K.Inaya;
    await t.evaluate(function (k) {
      var O = window.FauxMode.out;
      O.assign(k.AM, "lecture", { type: "listen", sons: ["m"] });                 /* Amine : un autre exercice déjà donné */
      O.assign(k.LU, "lecture", { type: "phono", sons: ["voy"] });                /* Lucas : le même exercice déjà donné */
      for (var i = 0; i < 10; i++) O.assign(k.IN, "lecture", { type: "write", sons: ["m"], n: i });   /* Inaya : 10 exercices (limite) */
    }, { AM: AM, LU: LU, IN: IN });
    var d0 = await dump(t), amineFirst = live(d0, AM)[0];
    await openGive(t);
    await sel(t, "Matière").selectOption("lecture"); await sleep(150);
    await sel(t, "Activité").selectOption("phono"); await sleep(150);
    await pickText(t, "Son", /^(a e i o u y|voyelles)/i); await sleep(150);
    await t.locator(".hc-give-next").click(); await sleep(1200);
    g = await dlgText(t);
    ok(new RegExp((N - 2) + " élèves recevront").test(g) && new RegExp("Recevront \\(" + (N - 2) + "\\)").test(g) && /Déjà présent \(1\) : Lucas/.test(g) && /Limite de 10 atteinte \(1\) : Inaya/.test(g), "récapitulatif : " + (N - 2) + " élèves recevront, déjà présent : Lucas, limite : Inaya (" + g.slice(g.indexOf("Récapitulatif"), g.indexOf("Récapitulatif") + 220) + ")");
    ok(!(await t.locator(".hc-give-ok").isDisabled()) && /Confirmer pour 14 élèves|Confirmer pour \d+ élèves/.test(await t.locator(".hc-give-ok").innerText()), "un seul bouton de confirmation : « " + (await t.locator(".hc-give-ok").innerText()) + " »");
    await shot(t, "2-recap");
    /* double clic sur la confirmation */
    await t.locator(".hc-give-ok").dblclick(); await sleep(2500);
    var d1 = await dump(t);
    var dupes = names.filter(function (nm) { var l = live(d1, K[nm]).map(key); return l.length !== new Set(l).size; });
    var got = names.filter(function (nm) { return live(d1, K[nm]).some(function (a) { return a.subject === "lecture" && a.spec.type === "phono" && a.spec.sons[0] === "voy" && !a.spec.n; }); });
    ok(got.length === N - 1 && dupes.length === 0, "double clic sur « Confirmer » : chaque élève l’a une seule fois (" + got.length + " sur " + N + ", Inaya exclue), aucun doublon");
    ok(live(d1, AM).length === 2 && live(d1, AM)[0].id === amineFirst.id && live(d1, IN).length === 10 && live(d1, LU).length === 1, "exercices déjà donnés conservés (Amine garde le sien et reçoit le nouveau ; Inaya reste à 10 ; Lucas inchangé)");
    g = await dlgText(t);
    ok(new RegExp("attribué à " + (N - 2) + " élèves").test(g) && /Déjà présent \(1\)/.test(g) && /Limite de 10 atteinte \(1\)/.test(g) && !/Échec/.test(g), "bilan : attribué à " + (N - 2) + ", déjà présent 1, limite 1, aucun échec");
    await shot(t, "2-bilan");
    await t.locator(".hc-give-close").click(); await sleep(300);
    /* même exercice à nouveau : aucun doublon */
    await openGive(t); await sel(t, "Activité").selectOption("phono"); await sleep(150); await pickText(t, "Son", /^(a e i o u y|voyelles)/i); await sleep(150);
    await t.locator(".hc-give-next").click(); await sleep(1200);
    g = await dlgText(t);
    ok(/Aucun élève ne recevra/.test(g) && new RegExp("Déjà présent \\(" + (N - 1) + "\\)").test(g), "redonner le même exercice : « Aucun élève ne recevra », " + (N - 1) + " déjà présents");
    await t.locator(".hc-give-ok").click(); await sleep(300);
    ok((await dump(t)).assign.length === d1.assign.length, "rien n’est écrit la seconde fois");

    console.log("\n=== 3. Maths, élèves choisis ===");
    var calcKids = await t.evaluate(function () { return window.ZooPeda.state.rows.filter(function (r) { try { return !!window.CalcTeacher.outKit(r.s.id); } catch (e) { return false; } }).map(function (r) { return r.s.nickname; }); });
    var noCalc = names.filter(function (nm) { return calcKids.indexOf(nm) < 0; })[0];
    ok(calcKids.indexOf("lea") >= 0 && !!noCalc, "élèves connus du Zoo de Calcul : " + calcKids.join(", ") + " ; sans maths : " + noCalc + "…");
    await openGive(t);
    await sel(t, "Matière").selectOption("calcul"); await sleep(150); await sel(t, "Activité").selectOption("addition"); await sleep(150);
    var lvl = await sel(t, "Étape").inputValue(), lvlText = await sel(t, "Étape").locator("option:checked").innerText();
    await t.locator('.hc-give input[value="some"]').check(); await sleep(200);
    ok(await t.locator(".hc-give-next").isDisabled(), "« Choisir des élèves » sans élève coché : Continuer désactivé");
    var row = function (nm) { return t.locator(".hc-give-list label", { hasText: nm }).first(); };
    ok(/indisponible/.test(await row(noCalc).innerText()), noCalc + " est marqué « indisponible pour cet exercice »");
    await row("lea").locator("input").check(); await row(noCalc).locator("input").check(); await sleep(150);
    await t.locator(".hc-give-next").click(); await sleep(1000);
    g = await dlgText(t);
    ok(/1 élève recevra/.test(g) && new RegExp("Indisponible pour cet élève \\(1\\) : " + noCalc).test(g), "récapitulatif : 1 élève recevra (lea), " + noCalc + " indisponible");
    await t.locator(".hc-give-ok").click(); await sleep(1200);
    var d2 = await dump(t), leaM = live(d2, K.lea).filter(function (a) { return a.subject === "calcul"; });
    ok(leaM.length === 1 && leaM[0].spec.activity === "addition" && /^[A-Za-z0-9_-]+$/.test(leaM[0].spec.level) && !live(d2, K[noCalc]).some(function (a) { return a.subject === "calcul"; }), "lea reçoit l’addition (" + lvlText + ") ; rien pour " + noCalc);
    await t.locator(".hc-give-close").click(); await sleep(300);

    console.log("\n=== 4. Échec partiel, réponse perdue, réessai sans doublon ===");
    var pickN = names.filter(function (nm) { return [AM, LU, IN].indexOf(K[nm]) < 0; }).slice(0, 4), F1 = K[pickN[0]], F2 = K[pickN[1]];
    await t.evaluate(function (k) {
      var O = window.FauxMode.out, real = O.assign; window.__realAssign = real;
      O.assign = function (sid, su, sp) {
        if (sid === k.F1) throw { message: "Failed to fetch" };                              /* le serveur ne répond pas */
        if (sid === k.F2) { real.apply(O, arguments); throw { message: "Failed to fetch" }; }   /* enregistré, mais la réponse se perd */
        return real.apply(O, arguments);
      };
    }, { F1: F1, F2: F2 });
    await openGive(t); await sel(t, "Matière").selectOption("lecture"); await sleep(150); await sel(t, "Activité").selectOption("listen"); await sleep(150); await pickText(t, "Son", /^(a e i o u y|voyelles)/i); await sleep(150);
    await t.locator('.hc-give input[value="some"]').check(); await sleep(150);
    for (var i = 0; i < pickN.length; i++) await t.locator(".hc-give-list label", { hasText: pickN[i] }).first().locator("input").check();
    await t.locator(".hc-give-next").click(); await sleep(1000); await t.locator(".hc-give-ok").click(); await sleep(1500);
    g = await dlgText(t);
    ok(/attribué à 2 élèves/.test(g) && /Échec \(2\)/.test(g) && /Réessayer pour 2 élèves/.test(g), "bilan partiel : 2 attribués, 2 en échec, bouton « Réessayer pour 2 élèves »");
    await shot(t, "4-partiel");
    await t.evaluate(function () { window.FauxMode.out.assign = window.__realAssign; });
    await t.locator(".hc-give-retry").click(); await sleep(1800);
    g = await dlgText(t);
    var d3 = await dump(t), cnt = function (sid) { return live(d3, sid).filter(function (a) { return a.spec.type === "listen" && a.spec.sons[0] === "voy"; }).length; };
    ok(pickN.every(function (nm) { return cnt(K[nm]) === 1; }), "après le réessai : chacun des 4 l’a exactement une fois (réponse perdue comprise)");
    ok(/attribué à 3 élèves/.test(g) && /Déjà présent \(1\) : / .test(g) && !/Échec/.test(g), "bilan final : 3 attribués, 1 déjà présent (celui dont la réponse s’était perdue), plus d’échec (" + g.slice(g.indexOf("✓"), g.indexOf("✓") + 160) + ")");
    await t.locator(".hc-give-close").click(); await sleep(300);

    console.log("\n=== 5. Accès, fiche, rien d’autre ===");
    var refused = await t.evaluate(async function () { var r = await window.supabase.createClient("x", "y").rpc("teacher_out_assign", { p_student: "s3", p_subject: "lecture", p_spec: { type: "phono", sons: ["voy"] } }); return r.error && r.error.message; });
    ok(!!refused, "élève d’une autre classe (s3) : le serveur refuse (« " + refused + " »), le droit n’est pas élargi");
    await t.locator(".pb-kid", { hasText: "Amine" }).first().click(); await t.locator("[data-hc-student]").waitFor(); await sleep(500);
    await t.locator("[data-hc-student] .hc-out-tog").click(); await sleep(200);
    var fiche = (await t.locator("[data-hc-student]").innerText()).replace(/\s+/g, " ");
    /* titres du registre (depuis #616) : « J’entends un son dans un mot » (phono) et « J’associe ce que j’entends à son écriture » (listen, l’ancien « J’écoute ») */
    ok(/J’entends un son dans un mot/.test(fiche) && /J’associe ce que j’entends à son écriture/.test(fiche) && /2 sur|0 sur 2|0 sur 3/.test(fiche) && /Pas encore fait/.test(fiche), "fiche d’Amine : les exercices donnés en groupe apparaissent dans sa vignette « Hors classe » (" + fiche.slice(0, 420) + ")");
    ok((await t.evaluate(function () { return JSON.stringify([window.__auth.zooSettings && window.__auth.zooSettings.settings, window.__lab ? window.__lab.assignments : null]); })) === before, "exercices de classe (français et maths), réglages et récompenses : inchangés");
    ok((await dump(t)).gains.length === 0, "aucun gain créé par l’attribution");
    ok(t.errs.length === 0, "enseignant : aucune erreur (" + t.errs.join(" | ") + ")");

    console.log("\n=== 6. Téléphone 375 × 667 ===");
    var ph = await b.newContext({ viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true, reducedMotion: "reduce", locale: "fr-FR" });
    var m = await page(ph, "enseignants-test.html?teacher=1&role=teacher&pedago=1", 2600);
    await m.waitForFunction(function () { return document.querySelectorAll(".pb-kid").length >= 14 && !!document.querySelector("[data-hc-give]"); }, null, { timeout: 20000 });
    await openGive(m);
    await m.locator('.hc-give input[value="some"]').check(); await sleep(200);
    var fit = await m.evaluate(function () { var c = document.querySelector(".hc-give").getBoundingClientRect(); return { w: Math.round(c.width), over: document.documentElement.scrollWidth > window.innerWidth + 1, rows: document.querySelectorAll(".hc-give-list label").length }; });
    ok(!fit.over && fit.w <= 375 && fit.rows === N, "téléphone : la fenêtre tient dans l’écran (" + fit.w + " px), liste des " + fit.rows + " élèves à cocher");
    await shot(m, "6-telephone");
    await m.locator(".hc-give-cancel").click(); await sleep(200);
    ok(m.errs.length === 0, "téléphone : aucune erreur (" + m.errs.join(" | ") + ")");
    await ph.close();

    console.log("\n=== 7. Ce que voient les élèves (hors classe) ===");
    await t.locator(".pb-fback").first().click().catch(function () {}); await sleep(300);
    await t.locator(".class-more .more-btn").first().click(); await sleep(400); await t.locator("[data-hc]").first().click(); await sleep(500);
    await t.check("#hc-on"); await sleep(400); await t.click(".hc-x"); await sleep(200);
    await t.evaluate(function () { window.FauxMode.setNow("2026-12-21T17:00"); });
    var z = await page(ctx, "zoo-test.html?lirecartes=1&classe=c1&hcid=" + AM);
    if (await z.locator(".home-welcome:not(.out-games) .go-next").count()) { await z.locator(".home-welcome:not(.out-games) .go-next").first().click(); await sleep(200); }
    var zt = await z.evaluate(function () { return [__t.getOut(), document.getElementById("home-body").innerText.replace(/\s+/g, " "), JSON.stringify(__t.getOutx())]; });
    ok(zt[0] && /J’écoute le son « m »/.test(zt[1]) && /"phono"/.test(zt[2]), "Amine (Lecture, lundi 17 h) : hors classe, d’abord l’exercice qu’il avait déjà, puis J’entends donné au groupe dans sa liste (" + zt[1].slice(0, 100) + ")");
    var k = await page(ctx, "labo-calcul-test.html?classe=c1&hcid=" + K.lea);
    if (await k.locator(".home-welcome .go-next").count()) { await k.click(".home-welcome .go-next"); await sleep(200); }
    var kt = (await k.locator("#view").innerText()).replace(/\s+/g, " ");
    ok(/Mes exercices/.test(kt) && /Addition/.test(kt), "lea (Maths) : « Mes exercices » montre l’addition donnée au groupe (" + kt.slice(0, 100) + ")");
    ok(z.errs.length + k.errs.length === 0, "élèves : aucune erreur (" + z.errs.concat(k.errs).join(" | ") + ")");
  } catch (e) { bad++; console.log("ÉCHEC (arrêt) " + (e && e.stack || e)); }
  await b.close(); srv.kill();
  console.log(bad ? "\n=== " + bad + " ÉCHEC(S) sur " + n + " ===" : "\n=== DONNER HORS CLASSE : " + n + " CONTRÔLES PASSENT ===");
  process.exit(bad ? 1 : 0);
})();
