/* Diagnostic adaptatif de lecture, compétence « décodage » (lot 2, 18/12/2026).
   Faux serveurs et élèves fictifs uniquement ; tout accès hors de 127.0.0.1 est coupé.

     python3 tools/build_test_pages.py && node tools/test_diagnostic_lecture.js

   Ce que l’essai prouve :
   - R… règles pures (diagnostic-lecture.js) : banque pilote reprise telle quelle, progression réelle de l’enseignant, recherche adaptative,
        recommandation prudente, données insuffisantes, jamais de recul sur un simple doute, résultat toujours le même pour les mêmes réponses ;
   - T… espace enseignant, par les vrais boutons de la fiche élève : passation, résultat (testé / non évalué), rien de changé avant la confirmation,
        confirmer / choisir une autre étape / ignorer, pause et reprise, mini-dictée, téléphone, élève de GS ;
   - E… Zoo de Lecture de l’élève, avec les réglages que l’espace enseignant vient d’enregistrer : ce que « Ma mission » propose réellement
        après une confirmation, un refus, un recul, un retrait ; progrès et pièces jamais touchés. */
"use strict";
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const J = v => JSON.parse(JSON.stringify(v));
let fails = 0, n = 0;
async function cas(id, label, fn) {
  n++;
  try { await fn(); console.log("  ✓ " + id + " " + label); }
  catch (e) { fails++; console.log("  ✗ " + id + " " + label + "\n      " + String(e && e.stack || e).split("\n").slice(0, 10).join("\n      ")); }
}
const D = require(path.join(ROOT, "diagnostic-lecture.js"));
const ORDER = ["voy", "voy2", "l", "f", "ch", "s", "m", "r", "n", "v", "j", "z", "p", "t", "c", "b", "d", "g", "ou", "au", "on", "oi", "an", "en", "ai", "er", "fr", "fl", "in", "ain", "oin", "ian", "eu", "k", "gn", "ph", "gj", "cs", "es", "elle", "ill", "y", "ti", "w", "x", "un"];
const upto = (son, order) => it => (order || ORDER).indexOf(it.c) <= (order || ORDER).indexOf(son);
function run(knows, ctx, order) {
  const ans = []; let q;
  while ((q = D.next(order || ORDER, ans, ctx))) ans.push({ id: q.item.id, r: knows(q.item) ? 1 : 0 });
  return { ans, res: D.result(order || ORDER, ans, ctx) };
}
/* élève fictif : les k premiers sons faits (même forme que les autres essais) */
function progAt(k, extra) {
  const ids = ORDER.slice(0, k), readOnce = {}, done = {};
  ids.forEach(id => { done[id] = true; ["s", "m", "t"].forEach(x => { readOnce[id + ":" + x] = true; }); });
  const part = () => ({ passes: {}, done: Object.assign({}, done), tries: k });
  return Object.assign({ coins: 13, credits: 20, results: [], reviews: [], readOnce, listen: part(), dictee: part(), phono: part(), compr: part(), infer: { res: {}, loop: {}, tries: 0 }, xact: {}, ductus: {}, decomp: {}, pathPlan: null }, extra || {});
}

(async () => {
  console.log("Diagnostic de lecture : décodage");
  /* ======================= 1. Règles pures ======================= */
  await cas("R1", "banque pilote : les 71 questions et les 15 étapes du brouillon, reprises sans réécriture", () => {
    const src = JSON.parse(fs.readFileSync(path.join(ROOT, "docs", "diagnostic-lecture", "banque-pilote.json"), "utf8"));
    assert.equal(src.items.length, 71); assert.equal(D.BANK.length, 71);
    assert.equal(new Set(D.BANK.map(i => i.c)).size, 15);
    src.items.forEach((it, k) => { const b = D.BANK[k]; assert.equal(b.id, it.id); assert.equal(b.w, it.ecrit, it.id); assert.equal(b.c, it.cible); assert.deepEqual(b.req, it.etapes_requises); });
    const img = D.BANK.filter(i => i.t === "i"); assert.equal(img.length, 11);
    img.forEach(i => { assert.equal(i.traps.length, 3); assert.equal(D.choices(i, 0).filter(c => c.ok).length, 1); assert.equal(D.choices(i, 0).length, 4); });
    assert.equal(D.BANK.filter(i => i.t === "d").length, 12, "dictées : à part, jamais dans la recherche");
  });
  await cas("R2", "progression réelle : seules les étapes actives et dans le bon ordre sont sondées ; une étape à une seule question ne l’est pas", () => {
    assert.equal(D.steps(ORDER).map(s => s.son).join(" "), "voy voy2 l m r v t ou on oi an in eu", "13 étapes vérifiables ; « b » et « ill » n’ont qu’une question");
    assert.ok(D.steps(ORDER).every(s => s.items.every(i => i.t !== "d")));
    const sansM = ORDER.filter(x => x !== "m");   /* « m » retiré par l’enseignant */
    assert.ok(!D.steps(sansM).some(s => s.son === "m")); assert.ok(D.steps(sansM).every(s => s.items.every(i => i.req.indexOf("m") < 0)), "aucun mot avec « m »");
    const rAvant = ["voy", "voy2", "l", "r", "f", "ch", "s", "m"].concat(ORDER.slice(8));   /* « r » enseigné avant « m » */
    const r = D.steps(rAvant).filter(s => s.son === "r")[0];
    assert.ok(!r || r.items.every(i => i.req.indexOf("m") < 0), "étape « r » : aucun mot qui demande « m »");
    const m = D.steps(rAvant).filter(s => s.son === "m")[0]; assert.ok(m && m.items.length >= 2);
    assert.equal(D.steps(["x", "w"]).length, 0); assert.equal(D.next(["x", "w"], [], {}), null);
    assert.equal(D.result(["x", "w"], [], {}).doubts.join(), "nobank");
  });
  await cas("R3", "recherche adaptative : 16 questions au plus, zone encadrée, étape juste après la dernière nettement réussie", () => {
    const a = run(upto("m"), {}); assert.equal(a.res.rec, "r"); assert.equal(a.res.enough, true); assert.equal(a.res.move, "start"); assert.equal(a.res.doubts.length, 0);
    assert.equal(a.res.status.m, "pass"); assert.equal(a.res.status.r, "fail"); assert.equal(a.res.status.f, undefined, "« f » : non évalué");
    const b = run(upto("t"), { start: "m", cur: "m", engaged: true }); assert.equal(b.res.rec, "c"); assert.equal(b.res.move, "ahead");
    assert.ok(b.res.doubts.indexOf("wide") >= 0, "entre « t » réussi et « ou » raté, quatre étapes non évaluées : signalé"); assert.equal(b.res.zone.join(" "), "c b d g ou");
    const c = run(() => false, {}); assert.equal(c.res.rec, "voy"); assert.equal(c.ans.length, 2);
    const d = run(() => true, {}); assert.equal(d.res.rec, "k"); assert.ok(d.res.doubts.indexOf("beyond") >= 0, "tout réussi : la suite n’est pas évaluée");
    ORDER.forEach(son => { const x = run(upto(son), {}); assert.ok(x.ans.length <= D.MAX_ITEMS, son + " : " + x.ans.length + " questions"); assert.equal(new Set(x.ans.map(q => q.id)).size, x.ans.length, "jamais deux fois la même question"); });
    ORDER.forEach(son => ["voy", "r", "ou", "eu"].forEach(st => { const x = run(upto(son), { start: st }); assert.ok(x.ans.length <= D.MAX_ITEMS); assert.ok(x.res.enough, son + " depuis " + st); assert.ok(ORDER.indexOf(x.res.rec) <= ORDER.indexOf(son) + 1, "jamais plus loin que ce que l’élève sait : " + son + " → " + x.res.rec); }));
  });
  await cas("R4", "réussite de justesse (2 sur 3) : troisième question, puis l’étape basse de la zone et le doute signalé", () => {
    let k = 0; const mixed = it => it.c === "voy" ? (k++ !== 1) : false;   /* voy : juste, faux, juste */
    const a = run(mixed, {});
    assert.equal(a.res.steps[0].items.length, 3); assert.equal(a.res.status.voy, "just"); assert.equal(a.res.rec, "voy"); assert.ok(a.res.doubts.indexOf("just") >= 0);
    let j = 0; const one = it => it.c === "voy" ? (j++ === 0) : false;   /* 1 sur 3 : raté */
    assert.equal(run(one, {}).res.status.voy, "fail");
  });
  await cas("R5", "élève engagé : jamais de recul sur un simple doute ; recul proposé seulement sur deux étapes nettement ratées", () => {
    const ctx = { start: "ou", cur: "ou", engaged: true };
    const doubt = run(it => it.c !== "ou" && ORDER.indexOf(it.c) < ORDER.indexOf("ou"), ctx);   /* rate seulement son étape en cours */
    assert.equal(doubt.res.move, "keep"); assert.equal(doubt.res.rec, "ou"); assert.ok(doubt.res.doubts.indexOf("behind") >= 0); assert.ok(doubt.res.found, "l’étape trouvée reste visible");
    const net = run(upto("l"), ctx);
    assert.equal(net.res.move, "back"); assert.equal(net.res.rec, "f"); assert.ok(net.res.steps.filter(s => s.v === "fail").length >= 2);
    const g = run(upto("g"), ctx);   /* une seule étape ratée (la sienne), les étapes entre « t » et « ou » ne sont pas évaluées : on ne le recule pas */
    assert.equal(g.res.move, "keep"); assert.equal(g.res.rec, "ou"); assert.equal(g.res.found, "c");
    const same = run(upto("m"), { start: "r", cur: "r", engaged: true }); assert.equal(same.res.move, "same"); assert.equal(same.res.rec, "r");
    assert.equal(run(upto("l"), { start: "ou" }).res.move, "start", "élève pas engagé : simple proposition de départ");
  });
  await cas("R6", "données insuffisantes : pas de recommandation ; « je ne sais pas » compte comme non lu ; arrêt en cours = recommandation prudente signalée", () => {
    const q = D.next(ORDER, [], { start: "ou" });
    const one = D.result(ORDER, [{ id: q.item.id, r: 1 }], {}); assert.equal(one.enough, false); assert.equal(one.rec, null); assert.equal(one.doubts.join(), "few");
    assert.equal(D.result(ORDER, [], {}).enough, false);
    const idk = []; let x; while ((x = D.next(ORDER, idk, {}))) idk.push({ id: x.item.id, r: -1 });
    assert.equal(D.result(ORDER, idk, {}).rec, "voy");
    const part = run(upto("eu"), {}).ans.slice(0, 4), r = D.result(ORDER, part, {});   /* arrêté après deux étapes réussies */
    assert.equal(r.enough, true); assert.ok(r.doubts.indexOf("open") >= 0, "zone non encadrée : signalé"); assert.equal(r.rec, "n");
  });
  await cas("R7", "règles déterministes : mêmes réponses, même résultat ; un diagnostic refait commence par d’autres mots", () => {
    const a = run(upto("on"), { start: "r" }), b = run(upto("on"), { start: "r" });
    assert.deepEqual(a.ans, b.ans); assert.deepEqual(J(a.res), J(b.res));
    assert.notEqual(D.next(ORDER, [], { start: "m", round: 0 }).item.id, D.next(ORDER, [], { start: "m", round: 1 }).item.id);
    assert.equal(run(upto("on"), { start: "r", round: 1 }).res.rec, a.res.rec);
    const src = fs.readFileSync(path.join(ROOT, "diagnostic-lecture.js"), "utf8") + fs.readFileSync(path.join(ROOT, "diagnostic-ui.js"), "utf8");
    assert.ok(!/fetch\(|XMLHttpRequest|anthropic|openai|Math\.random/i.test(src), "ni appel réseau, ni IA, ni hasard");
    let acorn = null; try { acorn = require("acorn"); } catch (e) {}
    if (acorn) ["diagnostic-lecture.js", "diagnostic-banque.js"].forEach(f => acorn.parse(fs.readFileSync(path.join(ROOT, f), "utf8"), { ecmaVersion: 5 }));
  });
  await cas("R8", "étape de départ et fiche : nettoyage, sons d’avant seulement, étape inconnue sans effet ; mini-dictée proche de la recommandation", () => {
    assert.deepEqual(J(D.startClean({ a: { son: "r", ts: 5 }, b: { son: "" }, c: null, d: "r" })), { a: { son: "r", ts: 5 } });
    assert.equal(D.before(ORDER, "r", "m"), true); assert.equal(D.before(ORDER, "r", "r"), false); assert.equal(D.before(ORDER, "r", "n"), false);
    assert.equal(D.before(ORDER, "zz", "m"), false); assert.equal(D.before(ORDER, "voy", "voy"), false); assert.equal(D.before(ORDER, null, "m"), false);
    const rec = D.recClean({ ts: 9, round: 2, start: "r", ans: [{ id: "syl-voy-a", r: 1 }, { id: "inconnu", r: 1 }, { id: "syl-voy-a", r: 0 }], done: true, dec: { t: "ok", son: "r", ts: 10, how: "start" }, autre: 1 });
    assert.deepEqual(J(rec), { ts: 9, round: 2, ans: [{ id: "syl-voy-a", r: 1 }], done: true, start: "r", dec: { t: "ok", ts: 10, son: "r", how: "start" } });
    assert.deepEqual(J(D.diagClean({ p0: { decod: rec, autre: {} }, p1: { decod: { ts: 0 } } })), { p0: { decod: J(rec) } });
    const dl = D.dictation(ORDER, "ou"); assert.ok(dl.length >= 4 && dl.length <= 5); assert.ok(dl.every(i => i.t === "d" && ORDER.indexOf(i.c) <= ORDER.indexOf("ou")));
    dl.forEach(i => { const keys = D.dictKeys(i); i.g.forEach(g => assert.ok(keys.indexOf(g) >= 0, i.w + " : lettre " + g)); assert.deepEqual(keys, D.dictKeys(i)); });
  });

  /* ======================= 2. Navigateur (faux serveurs) ======================= */
  const port = 8822, url = "http://127.0.0.1:" + port;
  const server = spawn("python3", ["-u", "-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")], { stdio: ["ignore", "pipe", "ignore"] });
  let browser;
  try {
    await require("./serveur_essai").pret(server, port);
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
    const local = p => { p.out = []; return p.route("**/*", r => { const u = r.request().url(); if (u.startsWith(url + "/")) return r.continue(); if (/supabase\.co/.test(u)) p.out.push(u); return r.abort(); }); };
    async function teacher(arg) {
      const ctx = await browser.newContext({ viewport: (arg && arg.vp) || { width: 1300, height: 950 }, reducedMotion: "reduce" });
      const p = await ctx.newPage(); p.errs = []; p.on("pageerror", e => p.errs.push(e.message)); await local(p);
      await p.addInitScript(f => { localStorage.setItem("sb-test-auth-token", JSON.stringify({ access_token: "x" })); if (f) window.__carteFixture = f; if (window.speechSynthesis) window.speechSynthesis.speak = function () {}; }, arg && arg.carte || null);
      await p.goto(url + "/enseignants-test.html?teacher=1&role=teacher&pedago=1", { waitUntil: "domcontentloaded", timeout: 60000 });
      await p.waitForFunction(() => window.ZooPeda && window.ZooDiagUI && window.__auth);
      await p.locator('.teacher-nav [data-tab="pedagogie"]').evaluate(el => el.click());
      await p.locator(".pb-kid").first().waitFor();
      return p;
    }
    const kid = async (p, name) => { await p.locator(".pb-kid", { hasText: name }).first().click(); await p.locator(".pb-c1reg").waitFor(); };
    const settingsOf = p => p.evaluate(() => JSON.parse(JSON.stringify((window.__auth.zooSettings && window.__auth.zooSettings.settings) || {})));
    const progressOf = p => p.evaluate(() => JSON.stringify(window.__auth.progress));
    /* attend l’enregistrement (différé d’une seconde) ; tant que la clé n’existe pas encore côté serveur, on attend au lieu d’échouer */
    const saved = (p, fn) => p.waitForFunction("(function(){try{return (" + fn.toString() + ")()}catch(e){return false}})()", null, { timeout: 15000 });
    const openDiag = async p => { await p.locator(".pb-c1big.b3").click(); await p.locator(".dg-over").waitFor(); };
    /* répond aux questions par les vrais boutons, comme un élève qui sait lire jusqu’au son « son » (max = nombre de réponses, sinon jusqu’au bout) */
    const answer = (p, son, max) => p.evaluate(a => {
      var Z = window.ZooDiag, k = a.order.indexOf(a.son), count = 0;
      while (document.querySelector(".dg-word") && (!a.max || count < a.max)) {
        var w = document.querySelector(".dg-word").textContent, img = !!document.querySelector(".dg-pics");
        var it = Z.BANK.filter(function (x) { return x.w === w && (x.t === "i") === img && x.t !== "d"; })[0];
        if (!it) throw new Error("question inconnue de la banque : " + w);
        var ok = a.order.indexOf(it.c) <= k;
        if (img) { var bs = Array.prototype.slice.call(document.querySelectorAll(".dg-pics button")); (ok ? bs.filter(function (b) { return b.getAttribute("data-ok"); })[0] : bs.filter(function (b) { return !b.getAttribute("data-ok"); })[0]).click(); }
        else document.querySelector(ok ? ".dg-adult .ok" : ".dg-adult .ko").click();
        count++;
      }
      return count;
    }, { son, max: max || 0, order: ORDER });
    const resultOf = p => p.locator(".dg-result").evaluate(el => ({ rec: el.getAttribute("data-rec"), move: el.getAttribute("data-move"), enough: el.getAttribute("data-enough"), text: el.parentNode.innerText.replace(/\s+/g, " ") }));
    /* Zoo de Lecture de l’élève fictif « s-moi » : mêmes progrès que l’élève de la fiche, et les réglages que l’enseignant vient d’enregistrer */
    const forPupil = (settings, from) => { const s = J(settings); ["start", "diag"].forEach(k => { if (s[k] && s[k][from]) { s[k]["s-moi"] = s[k][from]; delete s[k][from]; } }); /* exercices donnés : seulement ceux que le diagnostic a ajoutés (« Je lis ») ; l’exercice de Tuiles du jeu d’essai de Lucas n’a rien à voir */
      const mine = [].concat((s.assign && s.assign[from]) || []).filter(a => a && a.type === "read"); if (mine.length) s.assign = { "s-moi": mine }; else delete s.assign; return s; };
    async function eleve(fixture, settings, vp) {
      const p = await browser.newPage({ viewport: vp || { width: 1024, height: 768 }, reducedMotion: "reduce" });
      p.errs = []; p.on("pageerror", e => p.errs.push(e.message)); await local(p);
      await p.addInitScript(a => { window.__progressFixture = a.f; if (a.s) window.__teacherSettingsFixture = a.s; if (window.speechSynthesis) window.speechSynthesis.speak = function () {}; }, { f: fixture, s: settings || null });
      await p.goto(url + "/zoo-test.html?sanscadeau=1");
      await p.waitForFunction(() => window.__t && window.__t.ses && window.__t.ses.sid);
      return p;
    }
    const msOf = p => p.evaluate(() => { const t = window.__t, ms = t.mission(t.ses.sid); return { sound: ms.sound ? ms.sound.id : null, kind: ms.kind, title: (document.querySelector("#v-home .ms-title") || document.querySelector("#v-home h2") || document.body).textContent.replace(/\s+/g, " "), home: document.querySelector("#v-home").innerText.replace(/\s+/g, " ") }; });
    const walletOf = p => p.evaluate(() => { const g = window.__srv.me.progress; return JSON.stringify([g.coins, g.credits, g.results, g.readOnce, g.listen, g.dictee, g.phono, g.compr]); });

    let keptAhead = null, keptIgnore = null, keptBack = null;
    await cas("T1", "fiche : passation par les vrais boutons, résultat « testé / non évalué » ; RIEN de changé avant la confirmation", async () => {
      const p = await teacher({ carte: { gs: ["p3"], progress: { p0: progAt(7) } } });   /* Lucas : 7 sons faits, en cours sur « r » */
      const g0 = await progressOf(p);
      await kid(p, "Lucas"); await openDiag(p);
      assert.match(await p.locator(".dg-over").innerText(), /Rien ne change dans le parcours de Lucas tant que vous n’avez pas confirmé/);
      assert.equal(await p.locator(".dg-startsel").inputValue(), "r", "départ du sondage : son étape en cours");
      await p.locator(".dg-go").click(); await p.locator(".dg-word").waitFor();
      assert.equal(await p.locator(".dg-adult .ok").count(), 1, "mot à lire : boutons de l’adulte");
      const nq = await answer(p, "t");   /* il sait lire jusqu’à « t » */
      assert.ok(nq >= 4 && nq <= 16, nq + " questions");
      const r = await resultOf(p);
      assert.equal(r.enough, "true"); assert.equal(r.rec, "c"); assert.equal(r.move, "ahead");
      assert.match(r.text, /Recommandation : Avancer à l’étape « c »/); assert.match(r.text, /Lecture à voix haute \(notée par l’adulte\) : \d+ sur \d+/); assert.match(r.text, /Mot → image \(touché par l’élève\) : \d+ sur \d+/);
      assert.match(r.text, /acquis \(testé\)/); assert.match(r.text, /non acquis \(testé\)/); assert.match(r.text, /« Non évalué » ne veut dire ni acquis ni raté/);
      assert.equal(await p.locator('.dg-chain .dg-tag.none').count() > 0, true, "des étapes grises : non évaluées");
      await saved(p, () => { const s = window.__auth.zooSettings.settings; return s.diag && s.diag.p0 && s.diag.p0.decod && s.diag.p0.decod.done; });
      const s = await settingsOf(p);
      assert.equal(s.start, undefined, "aucune étape de départ avant la confirmation"); assert.equal(s.diag.p0.decod.dec, undefined);
      assert.equal(JSON.stringify(s.paths || null), "null", "le parcours n’est pas touché");
      assert.equal(await progressOf(p), g0, "aucun progrès d’élève modifié"); assert.deepEqual(p.out, []); assert.deepEqual(p.errs, []);
      /* l’élève, à ce moment : sa mission est toujours « r » */
      const e = await eleve(progAt(7), forPupil(s, "p0")); assert.equal((await msOf(e)).sound, "r", "avant confirmation : mission inchangée"); await e.close();
      /* confirmer */
      await p.locator(".dg-confirm").click();
      await saved(p, () => { const s = window.__auth.zooSettings.settings; return s.start && s.start.p0 && s.start.p0.son === "c"; });
      keptAhead = await settingsOf(p);
      assert.equal(keptAhead.diag.p0.decod.dec.how, "start"); assert.equal(keptAhead.diag.p0.decod.dec.t, "ok");
      assert.match(await p.locator(".dg-done").innerText(), /Étape enregistrée ✓[\s\S]*Ma mission commencera au son « c »/);
      await p.locator(".dg-close").click(); await p.locator(".pb-c1start").waitFor({ timeout: 15000 });
      assert.match(await p.locator(".pb-c1start").innerText(), /Départ à l’étape « c »/);
      assert.ok(await p.locator(".pb-cs.skip").count() >= 5, "sons d’avant : non évalués, pas « faits »");
      assert.match(await p.locator(".pb-c1card").first().innerText(), /7 sons sur/, "aucun son validé de plus : toujours 7");
      assert.match(await p.locator(".pb-c1reg").innerText(), /étape « c » confirmée/);
      assert.equal(await progressOf(p), g0, "aucun progrès d’élève modifié par la confirmation"); assert.deepEqual(p.errs, []);
      await p.context().close();
    });
    await cas("E1", "élève : après confirmation, « Ma mission » propose réellement le son « c » ; rien n’est validé ni perdu ; sans confirmation rien ne bouge", async () => {
      assert.ok(keptAhead, "réglages de T1");
      const e = await eleve(progAt(7), forPupil(keptAhead, "p0")), w0 = await walletOf(e), m = await msOf(e);
      assert.equal(m.sound, "c");
      const g = await e.evaluate(() => { const p = window.__srv.me.progress; return ["r", "n", "v", "p", "t"].filter(id => p.listen.done[id] || p.dictee.done[id] || p.readOnce[id + ":s"]); });
      assert.deepEqual(g, [], "les sons sautés ne sont ni validés ni marqués faits");
      /* il démarre vraiment l’activité du son « c » par le gros bouton de « Ma mission » */
      assert.match(m.home, /Ma mission : le son « c »/);
      const big = await e.evaluate(() => { const b = Array.from(document.querySelectorAll("#v-home .go-next")).filter(x => x.offsetParent !== null)[0]; const t = b.textContent; b.click(); return t; });
      assert.match(big, /le son «\s*c\s*»/);
      await e.waitForFunction(() => { const h = document.querySelector("#v-home"); return !h || h.offsetParent === null; }, null, { timeout: 10000 });
      assert.equal(await walletOf(e), w0, "pièces et progrès inchangés"); assert.deepEqual(e.errs, []); assert.deepEqual(e.out, []);
      await e.close();
      const plain = await eleve(progAt(7), null); assert.equal((await msOf(plain)).sound, "r", "sans étape de départ : comme avant"); await plain.close();
      /* téléphone 375 × 667 */
      const ph = await eleve(progAt(7), forPupil(keptAhead, "p0"), { width: 375, height: 667 });
      assert.equal((await msOf(ph)).sound, "c"); assert.ok(await ph.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), "pas de débordement"); await ph.close();
    });
    await cas("T2", "refus : « Ignorer » ne change rien, ni dans les réglages du parcours ni chez l’élève", async () => {
      const p = await teacher({ carte: { progress: { p0: progAt(7) } } }), g0 = await progressOf(p);
      await kid(p, "Lucas"); await openDiag(p); await p.locator(".dg-go").click(); await p.locator(".dg-word").waitFor(); await answer(p, "t");
      await p.locator(".dg-ignore").click();
      await saved(p, () => { const s = window.__auth.zooSettings.settings; return s.diag && s.diag.p0 && s.diag.p0.decod.dec && s.diag.p0.decod.dec.t === "ignore"; });
      keptIgnore = await settingsOf(p);
      assert.equal(keptIgnore.start, undefined); assert.equal(await p.locator(".pb-c1start").count(), 0); assert.equal(await p.locator(".pb-cs.skip").count(), 0);
      assert.equal(await progressOf(p), g0);
      const e = await eleve(progAt(7), forPupil(keptIgnore, "p0")); assert.equal((await msOf(e)).sound, "r", "élève : mission inchangée après un refus"); await e.close();
      await p.context().close();
    });
    await cas("T3", "l’enseignant ajuste : « Choisir une autre étape », puis retire le départ ; l’élève suit à chaque fois, sans rien perdre", async () => {
      const p = await teacher({ carte: { progress: { p0: progAt(7) } } }), g0 = await progressOf(p);
      await kid(p, "Lucas"); await openDiag(p); await p.locator(".dg-go").click(); await p.locator(".dg-word").waitFor(); await answer(p, "t");
      await p.locator(".dg-other").selectOption("v");
      assert.match(await p.locator(".dg-confirm").innerText(), /Confirmer : étape « v »/);
      await p.locator(".dg-confirm").click();
      await saved(p, () => { const s = window.__auth.zooSettings.settings; return s.start && s.start.p0 && s.start.p0.son === "v"; });
      const s1 = await settingsOf(p); assert.equal(s1.diag.p0.decod.dec.t, "other");
      const e1 = await eleve(progAt(7), forPupil(s1, "p0")); assert.equal((await msOf(e1)).sound, "v"); await e1.close();
      await p.locator(".dg-close").click(); await p.locator(".pb-startoff").click();
      await saved(p, () => !window.__auth.zooSettings.settings.start);
      const s2 = await settingsOf(p);
      const e2 = await eleve(progAt(7), forPupil(s2, "p0")); assert.equal((await msOf(e2)).sound, "r", "départ retiré : la mission revient à la première activité non faite"); await e2.close();
      assert.equal(await progressOf(p), g0); assert.deepEqual(p.errs, []);
      await p.context().close();
    });
    await cas("T4", "recul net sur un son déjà validé : rien n’est effacé, un exercice « Je lis » est ajouté en tête de la mission de l’élève", async () => {
      const p = await teacher({ carte: { progress: { p0: progAt(18) } } }), g0 = await progressOf(p);   /* 18 sons faits, en cours sur « ou » */
      await kid(p, "Lucas"); await openDiag(p);
      assert.equal(await p.locator(".dg-startsel").inputValue(), "ou");
      await p.locator(".dg-go").click(); await p.locator(".dg-word").waitFor(); await answer(p, "l");
      const r = await resultOf(p); assert.equal(r.move, "back"); assert.equal(r.rec, "f"); assert.match(r.text, /Recul proposé/);
      await p.locator(".dg-confirm").click();
      await saved(p, () => { const s = window.__auth.zooSettings.settings; return s.diag && s.diag.p0 && s.diag.p0.decod.dec && s.diag.p0.decod.dec.how === "exo"; });
      keptBack = await settingsOf(p);
      assert.equal(keptBack.start, undefined, "pas d’étape de départ : ses 18 sons restent validés");
      const asg = [].concat(keptBack.assign.p0).filter(a => a.type === "read"); assert.equal(asg.length, 1); assert.deepEqual(asg[0].sons, ["f"]);
      assert.equal(await progressOf(p), g0, "aucun progrès effacé");
      const e = await eleve(progAt(18), forPupil(keptBack, "p0")), m = await msOf(e), w0 = await walletOf(e);
      assert.equal(m.kind, "remed", "l’élève voit l’exercice de son maître(sse) en premier"); assert.match(m.home, /exercice de ton maître/i); assert.match(m.home, /Je lis/, "c’est bien une lecture : " + m.home.slice(0, 160));
      assert.equal(await walletOf(e), w0); await e.close();
      await p.context().close();
    });
    await cas("T5", "données insuffisantes : pas de recommandation, signalé ; pause et reprise sans perte ; mini-dictée sans effet sur la recommandation", async () => {
      const p = await teacher({ carte: { progress: { p0: progAt(7) } } });
      await kid(p, "Lucas"); await openDiag(p); await p.locator(".dg-go").click(); await p.locator(".dg-word").waitFor();
      assert.equal(await answer(p, "t", 1), 1);
      await p.locator(".dg-stop").click();
      const r = await resultOf(p); assert.equal(r.enough, "false"); assert.equal(r.rec, ""); assert.match(r.text, /Pas de recommandation/); assert.match(r.text, /Données insuffisantes/);
      await p.locator(".dg-close").click(); await p.locator(".pb-c1reg").waitFor();
      assert.match(await p.locator(".pb-c1reg").innerText(), /données insuffisantes, aucune recommandation/);
      /* refaire, s’arrêter en pause après 3 réponses, reprendre */
      await p.locator(".pb-diagsee").click(); await p.locator(".dg-redo").click(); await p.locator(".dg-go").click(); await p.locator(".dg-word").waitFor();
      await answer(p, "t", 3); await p.locator(".dg-pause").click(); await p.locator(".pb-c1reg").waitFor();
      await saved(p, () => { const d = window.__auth.zooSettings.settings.diag.p0.decod; return d.ans.length === 3 && !d.done; });
      assert.match(await p.locator(".pb-c1reg").innerText(), /en pause \(3 réponses\)/);
      assert.equal((await settingsOf(p)).diag.p0.decod.round, 1, "diagnostic refait : d’autres mots d’abord");
      await p.locator(".pb-diagsee").click(); await p.locator(".dg-resume").click(); await p.locator(".dg-word").waitFor();
      assert.match(await p.locator(".dg-n").first().innerText(), /Question 4/);
      await answer(p, "t");
      const r2 = await resultOf(p); assert.equal(r2.rec, "c");
      /* mini-dictée : l’élève touche les lettres ; la recommandation ne change pas */
      await p.locator(".dg-dict").click(); await p.locator(".dg-keys").waitFor();
      const nd = await p.evaluate(() => {
        var Z = window.ZooDiag, k = 0;
        while (document.querySelector(".dg-keys") && k < 9) {
          var w = /« (.+) »/.exec(document.querySelector(".dg-n").textContent)[1], it = Z.BANK.filter(function (x) { return x.t === "d" && x.w === w; })[0];
          if (k === 0) it.g.forEach(function (g) { Array.prototype.slice.call(document.querySelectorAll(".dg-keys button")).filter(function (b) { return b.textContent === g; })[0].click(); });
          document.querySelector(".dg-dok").click(); k++;
        }
        return k;
      });
      assert.ok(nd >= 4 && nd <= 5, nd + " mots dictés");
      const r3 = await resultOf(p); assert.equal(r3.rec, "c", "la mini-dictée ne change pas la recommandation"); assert.match(r3.text, /Mini-dictée : 1 sur \d \(n’entre pas dans la recommandation\)/);
      assert.equal((await settingsOf(p)).start, undefined); assert.deepEqual(p.errs, []);
      await p.context().close();
    });
    await cas("T6", "élève qui n’a rien commencé : départ proposé ; élève de GS : pas de diagnostic ; téléphone 375 × 667 sans débordement", async () => {
      const p = await teacher({ carte: { gs: ["p3"], progress: { p0: progAt(0, { stats: {} }) } }, vp: { width: 375, height: 667 } });
      await kid(p, "Lucas"); await openDiag(p);
      assert.equal(await p.locator(".dg-startsel").inputValue(), "voy");
      await p.locator(".dg-go").click(); await p.locator(".dg-word").waitFor();
      assert.ok(await p.evaluate(() => document.querySelector(".dg-over").scrollWidth <= window.innerWidth + 1), "question : pas de débordement");
      const box = await p.locator(".dg-adult .ok").boundingBox(); assert.ok(box && box.height >= 44 && box.y + box.height <= 667 + 200, "bouton de l’adulte assez grand");
      await answer(p, "m");
      const r = await resultOf(p); assert.equal(r.move, "start"); assert.equal(r.rec, "r"); assert.match(r.text, /Démarrer à l’étape « r »/);
      assert.ok(await p.evaluate(() => document.querySelector(".dg-over").scrollWidth <= window.innerWidth + 1), "résultat : pas de débordement");
      await p.locator(".dg-confirm").click();
      await saved(p, () => { const s = window.__auth.zooSettings.settings; return s.start && s.start.p0 && s.start.p0.son === "r"; });
      const s = await settingsOf(p);
      const e = await eleve(progAt(0), forPupil(s, "p0"), { width: 375, height: 667 }); assert.equal((await msOf(e)).sound, "r", "nouvel élève : sa première mission est le son « r »"); await e.close();
      await p.locator(".dg-close").click(); await p.locator(".pb-c1reg").waitFor();
      /* élève de GS : le diagnostic de décodage n’est pas proposé */
      const gsName = await p.evaluate(() => { const c = window.ZooPedaCtx(); return c.allStudents.filter(x => x.id === "p3")[0].nickname; });
      await p.evaluate(() => { const b = document.querySelector(".pb-fbar button, .pb-back"); if (b) b.click(); });
      await p.locator(".pb-kid").first().waitFor(); await kid(p, gsName);
      assert.equal(await p.locator(".pb-c1big.b3").count(), 0, "GS : pas de bouton de diagnostic");
      assert.deepEqual(p.errs, []);
      await p.context().close();
    });
    await cas("T7", "aperçu enseignant : les réglages envoyés à l’aperçu contiennent l’étape de départ (même calcul que « Ma mission »)", async () => {
      const p = await teacher({ carte: { progress: { p0: progAt(7) } } });
      await kid(p, "Lucas"); await openDiag(p); await p.locator(".dg-go").click(); await p.locator(".dg-word").waitFor(); await answer(p, "t");
      await p.locator(".dg-confirm").click();
      await saved(p, () => { const s = window.__auth.zooSettings.settings; return s.start && s.start.p0; });
      const pl = await p.evaluate(() => { const c = window.ZooPedaCtx(), st = c.allStudents.filter(x => x.id === "p0")[0]; return c.simPayload(st, {}, null).settings.start; });
      assert.equal(pl.p0.son, "c");
      /* « ▶️ Simuler » de la fiche : la vraie page de l’élève, en aperçu, part bien du son « c » ; rien n’est écrit */
      const g0 = await progressOf(p);
      await p.locator(".dg-close").click(); await p.locator(".pb-c1start").waitFor({ timeout: 15000 });
      await p.locator('[data-pv="sim"]').click();
      await p.waitForFunction(() => Array.from(document.querySelectorAll(".pv-frame")).some(f => { try { return /zoo-connecte/.test(f.contentWindow.location.pathname) && f.contentWindow.ZooSim && f.contentWindow.ZooSim.state().sound; } catch (e) { return false; } }), null, { timeout: 30000 });
      const sim = await p.evaluate(() => { const f = Array.from(document.querySelectorAll(".pv-frame")).filter(f => { try { return /zoo-connecte/.test(f.contentWindow.location.pathname); } catch (e) { return false; } })[0]; return JSON.parse(JSON.stringify(f.contentWindow.ZooSim.state())); });
      assert.equal(sim.sound.id, "c", "aperçu : même prochaine action que « Ma mission »");
      assert.equal(await progressOf(p), g0, "aperçu : aucun progrès écrit");
      assert.deepEqual(p.out.filter(u => !/get_voice_overrides/.test(u)), [], "aperçu : seule la liste publique des voix est demandée (lecture seule, coupée ici)");
      await p.context().close();
    });

    /* ======================= 3. « Votre décision » : état de l’enregistrement (18/12/2026) ======================= */
    const decOf = p => p.locator(".dg-decide").evaluate(el => ({ save: el.getAttribute("data-save"), busy: el.getAttribute("aria-busy"), text: el.innerText.replace(/\s+/g, " "),
      status: !!el.querySelector('[role="status"][aria-live="polite"] .dg-done'), disabled: Array.from(el.querySelectorAll("button,select")).every(b => b.disabled) }));
    const readAsg = s => [].concat((s.assign && s.assign.p0) || []).filter(a => a && a.type === "read");
    const toResult = async (p, prog, knows) => { await kid(p, "Lucas"); await openDiag(p); await p.locator(".dg-go").click(); await p.locator(".dg-word").waitFor(); await answer(p, knows); await p.locator(".dg-result").waitFor(); };
    await cas("T8", "recul : double clic = un seul exercice « Je lis » ; « Enregistrement… » puis « Étape enregistrée ✓ » seulement après la sauvegarde ; effet réel affiché, date en second", async () => {
      const p = await teacher({ carte: { progress: { p0: progAt(18) } } });
      await toResult(p, 18, "l");
      await p.evaluate(() => { window.__auth.zooHold = new Promise(ok => { window.__release = ok; }); });
      await p.locator(".dg-confirm").evaluate(b => { b.click(); b.click(); });   /* deux touchers dans le même instant */
      const d1 = await decOf(p);
      assert.equal(d1.save, "saving"); assert.equal(d1.busy, "true"); assert.match(d1.text, /Enregistrement…/); assert.doesNotMatch(d1.text, /enregistrée ✓/); assert.ok(d1.disabled, "tout est bloqué pendant l’enregistrement");
      await p.locator(".dg-edit").click({ force: true, timeout: 2000 }).catch(() => {});
      assert.equal(await p.locator(".dg-confirm").count(), 0, "pendant l’enregistrement, « Modifier » ne rouvre rien");
      const local1 = await p.evaluate(() => [].concat((window.pedaAssign || {}).p0 || []).filter(a => a.type === "read").length);
      assert.equal(local1, 1, "un seul exercice ajouté malgré le double clic");
      await p.evaluate(() => { window.__auth.zooHold = null; window.__release(); });
      await p.waitForFunction(() => document.querySelector(".dg-decide").getAttribute("data-save") === "ok", null, { timeout: 15000 });
      const d2 = await decOf(p);
      assert.ok(d2.status, "état annoncé (role=status, aria-live)"); assert.match(d2.text, /Étape enregistrée ✓/);
      assert.match(d2.text, /Exercice « Je décode » sur le son « f » ajouté en tête de sa mission/); assert.match(d2.text, /Confirmée le \d+\/\d+\/\d{4}/);
      assert.ok(d2.text.indexOf("Étape enregistrée ✓") < d2.text.indexOf("Exercice « Je décode »") && d2.text.indexOf("Exercice « Je décode »") < d2.text.indexOf("Confirmée le"), "état, puis effet, puis date");
      const s = await settingsOf(p); assert.equal(readAsg(s).length, 1, "serveur : un seul exercice"); assert.equal(s.diag.p0.decod.dec.how, "exo");
      /* même choix redonné après « Modifier » : rien de plus */
      await p.locator(".dg-edit").click(); assert.match((await decOf(p)).text, /Étape enregistrée ✓/, "la décision actuelle reste affichée pendant la modification");
      await p.locator(".dg-other").selectOption("f"); await p.locator(".dg-confirm").click();
      await p.waitForTimeout(1500);
      assert.equal(readAsg(await settingsOf(p)).length, 1, "même choix : aucun exercice en double");
      assert.equal(await p.evaluate(() => [].concat((window.pedaAssign || {}).p0 || []).filter(a => a.type === "read").length), 1);
      /* fermer, rouvrir : l’état enregistré revient tel quel */
      await p.locator(".dg-close").click(); await p.locator(".pb-diagsee").click(); await p.locator(".dg-see").click();
      const d3 = await decOf(p); assert.match(d3.text, /Étape enregistrée ✓/); assert.match(d3.text, /Exercice « Je décode » sur le son « f »/);
      assert.deepEqual(p.errs, []); await p.context().close();
    });
    await cas("T9", "échec de la sauvegarde : « Pas encore enregistré » + « Réessayer » ; le réessai n’ajoute rien ; succès seulement quand le serveur l’a", async () => {
      const p = await teacher({ carte: { progress: { p0: progAt(7) } } });
      await toResult(p, 7, "t");
      await p.evaluate(() => { window.__auth.zooFail = 1; });
      await p.locator(".dg-confirm").click();
      await p.waitForFunction(() => document.querySelector(".dg-decide").getAttribute("data-save") === "err", null, { timeout: 15000 });
      const d1 = await decOf(p);
      assert.match(d1.text, /Pas encore enregistré/); assert.doesNotMatch(d1.text, /enregistrée ✓/); assert.match(d1.text, /Réessayer/); assert.match(d1.text, /Ma mission commencera au son « c »/);
      const before = await settingsOf(p); assert.ok(!before.start || !before.start.p0, "rien sur le serveur : pas de succès affiché");
      await p.evaluate(() => { window.__auth.zooFail = 1; }); await p.locator(".dg-retry").click();
      await p.waitForFunction(() => document.querySelector(".dg-decide").getAttribute("data-save") === "err", null, { timeout: 15000 });
      await p.locator(".dg-retry").click();
      await p.waitForFunction(() => document.querySelector(".dg-decide").getAttribute("data-save") === "ok", null, { timeout: 15000 });
      const s = await settingsOf(p); assert.equal(s.start.p0.son, "c"); assert.equal(s.diag.p0.decod.dec.how, "start"); assert.equal(readAsg(s).length, 0);
      assert.match((await decOf(p)).text, /Étape enregistrée ✓/);
      assert.deepEqual(p.errs, []); await p.context().close();
    });
    await cas("T10", "« Modifier la décision » : la décision reste tant que rien n’est confirmé ; Annuler la garde ; un nouveau choix la remplace ; trois effets (départ, même étape, recul)", async () => {
      const p = await teacher({ carte: { progress: { p0: progAt(18) } } });   /* en cours sur « ou » */
      await toResult(p, 18, "eu");
      await p.locator(".dg-other").selectOption("on"); await p.locator(".dg-confirm").click();
      await p.waitForFunction(() => document.querySelector(".dg-decide").getAttribute("data-save") === "ok", null, { timeout: 15000 });
      assert.match((await decOf(p)).text, /Ma mission commencera au son « on, om »/);
      await p.locator(".dg-edit").click();
      assert.equal(await p.locator(".dg-other").inputValue(), "on", "le choix rouvert part de la décision actuelle");
      assert.equal(await p.locator(".dg-ignore").count(), 0, "« Ignorer » n’annule pas en douce une étape confirmée");
      await p.locator(".dg-keep").click();
      assert.equal(await p.locator(".dg-confirm").count(), 0); assert.equal((await settingsOf(p)).start.p0.son, "on", "annuler : décision gardée");
      /* même étape que son étape en cours : parcours inchangé, l’étape de départ posée juste avant ne reste pas */
      await p.locator(".dg-edit").click(); await p.locator(".dg-other").selectOption("ou"); await p.locator(".dg-confirm").click();
      await saved(p, () => { const s = window.__auth.zooSettings.settings; return s.diag.p0.decod.dec.son === "ou" && !(s.start && s.start.p0); });
      await p.waitForFunction(() => document.querySelector(".dg-decide").getAttribute("data-save") === "ok");
      assert.match((await decOf(p)).text, /Parcours inchangé : « ou » est déjà son étape en cours/);
      /* recul */
      await p.locator(".dg-edit").click(); await p.locator(".dg-other").selectOption("l"); await p.locator(".dg-confirm").click();
      await saved(p, () => window.__auth.zooSettings.settings.diag.p0.decod.dec.son === "l");
      await p.waitForFunction(() => document.querySelector(".dg-decide").getAttribute("data-save") === "ok");
      assert.match((await decOf(p)).text, /Exercice « Je décode » sur le son « l » ajouté/);
      const s = await settingsOf(p); assert.equal(readAsg(s).length, 1); assert.ok(!s.start || !s.start.p0);
      /* ce que voit l’élève : l’exercice de son maître(sse), ses 18 sons gardés */
      const e = await eleve(progAt(18), forPupil(s, "p0")); assert.equal((await msOf(e)).kind, "remed"); await e.close();
      assert.deepEqual(p.errs, []); await p.context().close();
    });
    await cas("T11", "téléphone 375 × 667 : état, effet et boutons de la décision lisibles, sans débordement ; « Ignorer » enregistré une seule fois", async () => {
      const p = await teacher({ carte: { progress: { p0: progAt(7) } }, vp: { width: 375, height: 667 } });
      await toResult(p, 7, "t");
      await p.locator(".dg-decide").scrollIntoViewIfNeeded();
      const b = await p.locator(".dg-confirm").boundingBox(); assert.ok(b.height >= 44 && b.x >= 0 && b.x + b.width <= 375, JSON.stringify(b));
      await p.locator(".dg-ignore").evaluate(x => { x.click(); x.click(); });
      await p.waitForFunction(() => document.querySelector(".dg-decide").getAttribute("data-save") === "ok", null, { timeout: 15000 });
      const d = await decOf(p); assert.match(d.text, /Décision enregistrée ✓/); assert.match(d.text, /Parcours inchangé : la recommandation a été ignorée/);
      assert.ok(await p.evaluate(() => document.querySelector(".dg-over").scrollWidth <= window.innerWidth + 1), "pas de débordement");
      const e2 = await p.locator(".dg-edit").boundingBox(); assert.ok(e2.height >= 40 && e2.x + e2.width <= 375);
      const fs2 = await p.locator(".dg-done strong").evaluate(el => parseFloat(getComputedStyle(el).fontSize)); assert.ok(fs2 >= 16);
      const s = await settingsOf(p); assert.equal(s.diag.p0.decod.dec.t, "ignore"); assert.ok(!s.start || !s.start.p0);
      if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + "/decision-375.png", fullPage: false });
      assert.deepEqual(p.errs, []); await p.context().close();
    });
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
  console.log(fails ? "\n" + fails + " cas en échec sur " + n : "\nDiagnostic de lecture : " + n + " cas, tous réussis.");
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
