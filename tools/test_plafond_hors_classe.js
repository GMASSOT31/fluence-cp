/* Plafond d’exercices hors classe par élève, réglé par classe (10, 15 ou 20 ; migration 20261230).
   Faux serveurs seulement (tools/fake-auth.js + tools/fake-mode.js), profils fictifs ; rien ne sort de la machine.
   Téléphone 375 × 667 (enseignant et élève), puis ordinateur pour « Donner hors classe ».
   Usage : python3 tools/build_test_pages.py && node tools/test_plafond_hors_classe.js   (captures : SHOTS=/dossier) */
var path = require("path"), cp = require("child_process"), pw = require("playwright");
var ROOT = path.join(__dirname, ".."), PORT = 8794, BASE = "http://127.0.0.1:" + PORT + "/", bad = 0, n = 0, SHOTS = process.env.SHOTS;
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
/* depuis #616, l’enseignant lit partout le titre du registre : l’activité d’écoute (type « listen », « J’écoute » pour l’élève) s’appelle ainsi */
var LISTEN = /^\S* ?J’associe ce que j’entends à son écriture$/;
function ok(c, t) { n++; if (!c) bad++; console.log((c ? "OK    " : "ÉCHEC ") + t); }
var shot = async function (p, name) { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, name + ".png"), fullPage: false }); };
async function page(ctx, url, wait) {
  var p = await ctx.newPage(); p.errs = [];
  p.on("pageerror", function (e) { p.errs.push(e.message); });
  p.on("dialog", function (d) { p.errs.push("alerte : " + d.message()); d.dismiss(); });
  await p.route("**/*", function (r) { return r.request().url().indexOf(BASE) === 0 ? r.continue() : r.abort(); });
  await p.addInitScript(function () {
    window.__said = [];
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    Object.defineProperty(window, "speechSynthesis", { value: { speak: function (u) { window.__said.push(u.text); if (u.onend) setTimeout(u.onend, 5); }, cancel: function () {}, getVoices: function () { return []; }, speaking: false, pending: false, addEventListener: function () {} }, configurable: true });
    try { localStorage.setItem("sb-test-auth-token", JSON.stringify({ access_token: "x" })); } catch (e) {}
  });
  await p.goto(BASE + url); await sleep(wait || 1300);
  return p;
}
var dump = function (p) { return p.evaluate(function () { return (JSON.parse(localStorage.getItem("zoo_faux_mode") || "{}").out) || { students: {}, assign: [], gains: [] }; }); };
var live = function (d, sid) { return d.assign.filter(function (a) { return a.student_id === sid && !a.removed_at; }); };
var box = function (p) { return p.locator("[data-hc-student]"); };
async function kid(p, name) {
  if (await p.locator(".pb-fback").count()) { await p.locator(".pb-fback").first().click(); await sleep(300); }
  await p.locator(".pb-kid", { hasText: name }).first().click(); await box(p).waitFor(); await sleep(450);
  await box(p).locator(".hc-out-tog").click(); await sleep(150);
}
var fiche = function (p) { return box(p).locator(".hc-out-detail").innerText().then(function (t) { return t.replace(/\s+/g, " "); }); };
/* fenêtre « 🏠 Mode hors classe » de la classe : Ma classe › ⋯ › Temps de classe › Régler le mode hors classe */
async function openMode(p) {
  if (await p.locator(".pb-fback").count()) { await p.locator(".pb-fback").first().click(); await sleep(300); }
  await p.locator(".class-more .more-btn").first().click(); await sleep(400);
  await p.locator("button[data-hc]").first().click(); await sleep(700);
  return p.locator(".hc-card");
}
var capSel = function (p) { return p.locator(".hc-card .hc-cap select.hc-cap-sel"); };
var cardText = function (p) { return p.locator(".hc-card").first().innerText().then(function (t) { return t.replace(/\s+/g, " "); }); };
async function closeMode(p) { await p.locator(".hc-card .hc-x").first().click(); await sleep(300); }
/* remplit l’élève directement dans le faux serveur (comme d’anciens exercices déjà donnés), sans passer par le plafond */
var preset = function (p, sid, k, tag) { return p.evaluate(function (o) { window.FauxMode.outForce = true; for (var i = 0; i < o.k; i++) window.FauxMode.out.assign(o.sid, "lecture", { type: "write", sons: ["m"], n: o.tag + i }, "c1"); window.FauxMode.outForce = false; }, { sid: sid, k: k, tag: tag || "x" }); };
var sel = function (p, label) { return p.locator('.hc-give .hc-out-f:has(span:text-is("' + label + '")) select'); };
async function pickText(p, label, re) {
  var opts = await sel(p, label).locator("option").evaluateAll(function (os) { return os.map(function (o) { return [o.value, o.textContent]; }); });
  var hit = opts.filter(function (o) { return re.test(o[1]); })[0]; if (!hit) throw new Error(label + " : aucune option " + re);
  await sel(p, label).selectOption(hit[0]); return hit[1];
}
async function openGive(p) {
  if (await p.locator(".pb-fback").count()) { await p.locator(".pb-fback").first().click(); await sleep(300); }
  await p.locator(".class-more .more-btn").first().click(); await sleep(400);
  await p.locator("[data-hc-give]").first().click(); await sleep(400);
}
var dlg = function (p) { return p.locator(".hc-give").innerText().then(function (t) { return t.replace(/\s+/g, " "); }); };

(async function () {
  var srv = cp.spawn("python3", ["-m", "http.server", String(PORT), "--bind", "127.0.0.1", "--directory", path.join(ROOT, "tools/test-site")], { stdio: "ignore" });
  await sleep(700);
  var b = await pw.chromium.launch();
  try {
    var ctx = await b.newContext({ viewport: { width: 375, height: 667 }, reducedMotion: "reduce", locale: "fr-FR", hasTouch: true, deviceScaleFactor: SHOTS ? 2 : 1 });
    var t = await page(ctx, "enseignants-test.html?teacher=1&role=teacher&pedago=1", 2600);
    await t.waitForFunction(function () { return !!window.CalcTeacher && document.querySelectorAll(".pb-kid").length >= 14; }, null, { timeout: 20000 });
    await t.evaluate(function () { window.FauxMode.reset(); window.FauxMode.setNow("2026-12-19T10:00"); });
    var K = await t.evaluate(function () { var o = {}; window.ZooPeda.state.rows.forEach(function (r) { o[r.s.nickname] = r.s.id; }); return o; });
    var AM = K.Amine, LU = K.Lucas, IN = K.Inaya;
    var before = await t.evaluate(function () { return JSON.stringify([window.__auth.zooSettings && window.__auth.zooSettings.settings, window.__lab ? window.__lab.assignments : null]); });

    console.log("\n=== 1. Réglage absent : 10 (téléphone 375 × 667) ===");
    await openMode(t);
    var a = await t.evaluate(function () {
      var s = document.querySelector(".hc-card .hc-cap select"), h = s && document.getElementById(s.getAttribute("aria-describedby"));
      return { has: !!s, name: s && s.labels && s.labels[0] ? s.labels[0].innerText.replace(/\s+/g, " ").trim() : "", opts: s ? [].map.call(s.options, function (o) { return o.value; }).join(",") : "", val: s && s.value, hint: h ? h.textContent : "",
        h: s ? s.getBoundingClientRect().height : 0, wide: document.documentElement.scrollWidth > window.innerWidth + 1 };
    });
    ok(a.has && /Exercices hors classe par élève, au plus/.test(a.name), "fenêtre de la classe : sélecteur avec son libellé (« " + a.name + " »)");
    ok(a.opts === "10,15,20" && a.val === "10", "choix 10, 15 ou 20 ; 10 affiché sans réglage");
    ok(/10 par défaut/.test(a.hint) && /ne retire aucun exercice/.test(a.hint), "aide liée au sélecteur : « " + a.hint + " »");
    ok(a.h >= 40 && !a.wide, "téléphone : sélecteur de " + Math.round(a.h) + " px de haut, rien ne dépasse");
    ok(!(await dump(t)).max, "ouvrir la fenêtre n’écrit rien");
    await t.evaluate(function () { var c = document.querySelector(".hc-cap"); if (c) c.scrollIntoView({ block: "center" }); }); await shot(t, "1-classe-10");
    await closeMode(t);
    await kid(t, "Amine");
    ok(/0 sur 10 exercices hors classe au plus/.test(await fiche(t)), "fiche d’Amine : « 0 sur 10 »");

    console.log("\n=== 2. 15 : la fiche suit, le serveur décide ===");
    await openMode(t); await capSel(t).selectOption("15"); await sleep(400);
    var c = await cardText(t), d = await dump(t);
    ok(d.max && d.max.c1 === 15 && /15 exercices hors classe au plus par élève/.test(c), "15 enregistré pour la classe, message « ✓ 15 exercices hors classe au plus par élève »");
    ok((await capSel(t).inputValue()) === "15" && !/10 par défaut/.test(c), "fenêtre : 15 affiché");
    await shot(t, "2-classe-15");
    await closeMode(t);
    await preset(t, AM, 14, "a");
    await kid(t, "Amine");
    ok(/14 sur 15 exercices/.test(await fiche(t)), "Amine : « 14 sur 15 »");
    await box(t).locator(".hc-out-add").click(); await sleep(250);
    /* un autre onglet ajoute un exercice entre-temps : le serveur refuse le 16e, la fiche se met à jour */
    await preset(t, AM, 1, "b");
    await box(t).locator(".hc-out-ok").click(); await sleep(500);
    var f = await fiche(t);
    ok(live(await dump(t), AM).length === 15 && /Quinze exercices hors classe au plus/.test(f) && /15 sur 15/.test(f), "16e refusé par le serveur : « Quinze exercices… », fiche relue « 15 sur 15 »");
    await box(t).locator(".hc-out-add").click(); await sleep(250);
    ok(!(await box(t).locator(".hc-out-form").count()) && /Quinze exercices hors classe au plus/.test(await fiche(t)), "à 15 : le bouton explique la limite sans ouvrir le formulaire");

    console.log("\n=== 3. 20, double clic sur « Attribuer » ===");
    await openMode(t); await capSel(t).selectOption("20"); await sleep(400); await closeMode(t);
    await kid(t, "Amine");
    ok(/15 sur 20/.test(await fiche(t)), "Amine : « 15 sur 20 »");
    await box(t).locator(".hc-out-add").click(); await sleep(250);
    await box(t).locator(".hc-out-ok").evaluate(function (bt) { bt.click(); bt.click(); }); await sleep(500);
    ok(live(await dump(t), AM).length === 16 && /16 sur 20/.test(await fiche(t)), "double clic : un seul exercice ajouté (16 sur 20)");
    await shot(t, "3-fiche-20");

    console.log("\n=== 4. Baisse à 10 avec des exercices déjà donnés ===");
    var keep = JSON.stringify(live(await dump(t), AM));
    await openMode(t); await capSel(t).selectOption("10"); await sleep(400);
    c = await cardText(t);
    ok(/1 élève a déjà plus de 10 exercices hors classe : rien n’est retiré/.test(c), "fenêtre : « 1 élève a déjà plus de 10… rien n’est retiré »");
    await t.evaluate(function () { var c = document.querySelector(".hc-cap"); if (c) c.scrollIntoView({ block: "center" }); }); await shot(t, "4-classe-baisse");
    await closeMode(t);
    ok(JSON.stringify(live(await dump(t), AM)) === keep, "baisse : les 16 exercices d’Amine restent tels quels");
    await kid(t, "Amine"); f = await fiche(t);
    ok(/16 sur 10/.test(f) && /il faut en retirer 7 pour en ajouter un/.test(f) && (await box(t).locator(".hc-out-list li").count()) === 16, "fiche : 16 exercices affichés, « 16 sur 10… il faut en retirer 7 »");
    await box(t).locator(".hc-out-add").click(); await sleep(250);
    ok(!(await box(t).locator(".hc-out-form").count()) && /Dix exercices hors classe au plus/.test(await fiche(t)), "ajout bloqué");
    await box(t).locator(".hc-out-rm").first().click(); await sleep(400);
    ok(live(await dump(t), AM).length === 15 && /15 sur 10/.test(await fiche(t)), "un retiré : 15 (une place libérée, toujours au-dessus)");
    var r = await t.evaluate(async function (sid) { var x = await window.ZooPedaCtx().client.rpc("teacher_out_assign", { p_student: sid, p_subject: "lecture", p_spec: { type: "phono", sons: ["m"] } }); return x.error ? x.error.message : "accepté"; }, AM);
    ok(/Dix exercices/.test(r) && live(await dump(t), AM).length === 15, "appel direct au serveur à 15/10 : refusé (« " + r + " »)");

    console.log("\n=== 5. Réglage refusé : classe d’un collègue ; serveur sans la migration ===");
    var other = await t.evaluate(async function () {
      var cl = window.ZooPedaCtx ? window.ZooPedaCtx().client : null; if (!cl) return "pas de client";
      var x = await cl.rpc("teacher_out_max_set", { p_class: "c2", p_max: 20 }), y = await cl.rpc("teacher_out_max_get", { p_class: "c2" }), z = await cl.rpc("teacher_out_max_set", { p_class: "c1", p_max: 12 });
      return [x.error && x.error.message, y.error && y.error.message, z.error && z.error.message].join(" | ");
    });
    d = await dump(t);
    ok(/^Accès refusé \| Accès refusé \| Réglage inconnu$/.test(other) && !d.max.c2 && d.max.c1 === 10, "classe d’un collègue : lecture et réglage refusés ; 12 refusé (« " + other + " »)");
    var k = await page(ctx, "enseignants-test.html?teacher=1&role=teacher&pedago=1&plafondko=1", 2600);
    await k.waitForFunction(function () { return document.querySelectorAll(".pb-kid").length >= 14; }, null, { timeout: 20000 });
    await openMode(k);
    ok(!(await k.locator(".hc-card .hc-cap select").count()) && /Activer le mode hors classe/.test(await cardText(k)), "serveur sans la migration : pas de sélecteur, le reste de la fenêtre est là");
    ok(k.errs.length === 0, "aucune erreur (" + k.errs.join(" | ") + ")"); await k.close();

    console.log("\n=== 6. Double changement rapide du réglage ===");
    await openMode(t);
    var calls0 = await t.evaluate(function () { return window.FauxMode.outCalls.filter(function (x) { return x.max; }).length; });
    await capSel(t).evaluate(function (s) { s.value = "15"; s.dispatchEvent(new Event("change")); s.value = "20"; s.dispatchEvent(new Event("change")); });
    await sleep(500);
    var calls1 = await t.evaluate(function () { return window.FauxMode.outCalls.filter(function (x) { return x.max; }).length; });
    d = await dump(t);
    ok(calls1 - calls0 === 1 && d.max.c1 === 15 && (await capSel(t).inputValue()) === "15", "deux changements pendant l’envoi : un seul enregistré, l’écran montre ce qui est enregistré (15)");
    await capSel(t).selectOption("10"); await sleep(400);
    await t.check("#hc-on"); await sleep(400);   /* mode hors classe activé pour la classe : l’élève est hors classe à 17 h */
    ok((await capSel(t).inputValue()) === "10" && (await dump(t)).max.c1 === 10, "activer le mode hors classe ne touche pas au plafond (10)");
    await closeMode(t);

    console.log("\n=== 7. Élève au-dessus du plafond : il voit tous ses exercices hors classe ===");
    await t.evaluate(function () { window.FauxMode.setNow("2026-12-19T17:00"); });
    var z = await page(ctx, "zoo-test.html?lirecartes=1&classe=c1&hcid=" + AM);
    if (await z.locator(".home-welcome:not(.out-games) .go-next").count()) { await z.locator(".home-welcome:not(.out-games) .go-next").first().click(); await sleep(200); }
    var zs = await z.evaluate(function () { return { out: __t.getOut(), n: (__t.getOutx().raw || []).length, wide: document.documentElement.scrollWidth > window.innerWidth + 1 }; });
    ok(zs.out && zs.n === 15 && !zs.wide, "Amine (15 pour un plafond de 10), hors classe : ses 15 exercices, rien de retiré ; téléphone sans débordement");
    await shot(z, "7-eleve");
    ok(z.errs.length === 0, "élève : aucune erreur (" + z.errs.join(" | ") + ")"); await z.close();
    await t.evaluate(function () { window.FauxMode.setNow("2026-12-19T10:00"); });

    console.log("\n=== 8. Donner hors classe (ordinateur) : 10 puis 20 ===");
    await t.setViewportSize({ width: 1280, height: 900 });
    await preset(t, LU, 9, "l"); await preset(t, IN, 10, "i");
    await openGive(t);
    var ex = await pickText(t, "Activité", LISTEN); await sleep(150);
    await t.locator(".hc-give-next").click(); await sleep(1000);
    var g = await dlg(t);
    ok(/Limite de 10 atteinte \(2\) : Amine, Inaya/.test(g), "récapitulatif à 10 (« " + ex + " ») : « Limite de 10 atteinte (2) : Amine, Inaya »");
    ok(/Recevront \(\d+\) :[^]*Lucas/.test(g), "Lucas (9) recevra l’exercice");
    await shot(t, "8-give-10");
    await t.locator(".hc-give-ok").click(); await sleep(1200);
    d = await dump(t);
    ok(live(d, LU).length === 10 && live(d, IN).length === 10 && live(d, AM).length === 15, "après confirmation : Lucas 10, Inaya 10, Amine 15 (rien au-delà)");
    await t.locator(".hc-give-close").click(); await sleep(300);
    await openMode(t); await capSel(t).selectOption("20"); await sleep(400); await closeMode(t);
    await openGive(t);
    await pickText(t, "Activité", LISTEN); await sleep(150);
    await t.locator(".hc-give-next").click(); await sleep(1000);
    g = await dlg(t);
    ok(!/Limite de/.test(g) && /Recevront \(2\) : Amine, Inaya/.test(g) && /Déjà présent \(12\)/.test(g), "à 20 : plus personne à la limite ; Amine et Inaya recevront, les 12 autres l’ont déjà (pas de doublon)");
    await t.locator(".hc-give-ok").click(); await sleep(1200);
    d = await dump(t);
    var dup = d.assign.filter(function (x) { return x.student_id === LU && !x.removed_at && x.spec.type === "listen"; }).length;
    ok(live(d, AM).length === 16 && live(d, IN).length === 11 && dup === 1, "à 20 : Amine 16, Inaya 11, Lucas toujours une seule fois");
    await t.locator(".hc-give-close").click(); await sleep(300);

    console.log("\n=== 9. Rien d’autre ne change ===");
    d = await dump(t);
    var after = await t.evaluate(function () { return JSON.stringify([window.__auth.zooSettings && window.__auth.zooSettings.settings, window.__lab ? window.__lab.assignments : null]); });
    var noTs = function (s) { return String(s).replace(/"ts":\d+/g, '"ts":0'); };
    ok(noTs(after) === noTs(before), "réglages de la classe et exercices donnés en classe inchangés");
    ok(!d.gains.length && !Object.keys(d.students).length, "ni gain, ni case des récompenses, ni nombre de parties touchés");
    ok(t.errs.length === 0, "enseignant : aucune erreur (" + t.errs.join(" | ") + ")");
  } catch (e) { bad++; console.log("ÉCHEC (exception) " + (e && e.stack || e)); }
  finally { await b.close(); srv.kill(); }
  console.log("\n" + (n - bad) + " / " + n + " contrôles réussis");
  process.exit(bad ? 1 : 0);
})();
