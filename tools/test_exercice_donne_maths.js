/* « Insérer un exercice de maths » avec les étapes du cahier de maths (19/12/2026, migration 20261229).
   Vrai point d’entrée, profils fictifs, faux serveurs : node tools/test_exercice_donne_maths.js   (après python3 tools/build_test_pages.py ; CAPTURES=dossier)
   Enseignant : Ma classe › fiche › 🎯 Insérer un exercice › ➕ Exercice de maths › Activité puis Exercice (étape).
   Élève : Zoo de Calcul, l’exercice reçu est exactement ce que le serveur a enregistré pour l’enseignant.
   Le faux serveur applique les mêmes listes que lab_teacher_assign ; ?sansmigration=1 = serveur d’avant la migration.
   Les règles du vrai serveur sont essayées à part : sh tools/sql/run_mode_maison_tests.sh (test_exercice_donne_cahier.sql). */
"use strict";
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const path = require("node:path");
const root = path.join(__dirname, "..");
const E = require(path.join(root, "calcul", "engine.js"));
const PORT = 8856, BASE = "http://127.0.0.1:" + PORT + "/", SHOTS = process.env.CAPTURES || "";
let checks = 0;
function ok(cond, label) { assert.ok(cond, label); checks++; console.log("  ✓ " + label); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
const done = ids => { const o = {}; ids.forEach(k => { o[k] = { r: 1, ok: 1, q: 10, c: 10 }; }); return o; };
const LBL = (a, id) => E.levelInfo(a, id).label;

async function page(ctx, url, o) {
  const p = await ctx.newPage(); p.errs = [];
  p.on("pageerror", e => p.errs.push(e.message));
  p.on("dialog", d => { p.errs.push("alerte : " + d.message()); d.dismiss(); });
  await p.route("**/*", r => r.request().url().startsWith(BASE) ? r.continue() : r.abort());
  await p.addInitScript(o => {
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    const stub = { speak(u) { if (u.onend) setTimeout(u.onend, 5); }, cancel() {}, getVoices() { return []; }, speaking: false, pending: false, addEventListener() {} };
    Object.defineProperty(window, "speechSynthesis", { value: stub, configurable: true });
    try { localStorage.setItem("sb-test-auth-token", JSON.stringify({ access_token: "x" })); } catch (e) {}
    if (o.calcul) try { localStorage.setItem("zoo_matiere", "calcul"); } catch (e) {}
    if (o.given) window.__labFixture = { assignments: { s1: o.given } };
    if (o.seed) window.__labSeed = function (lab) { Object.keys(o.seed).forEach(k => { lab.me.levels[k] = o.seed[k]; }); };
  }, o || {});
  await p.goto(BASE + url); await sleep(1300);
  return p;
}
const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, name + ".png") }); };
const home = p => p.evaluate(() => document.getElementById("view").innerText.replace(/\s+/g, " "));
const lab = p => p.evaluate(() => ({ levels: window.__lab.me.levels, sent: window.__lab.sent || [], given: window.__lab.assignments.s1 || null }));
const tap = (p, sel) => p.locator(sel).first().click({ force: true });
const start = async p => { await tap(p, "#view .home-next"); await sleep(450); };
const cur = p => p.evaluate(() => { const R = window.__R; return R && R.cm ? { act: R.act, lv: R.lv, n: R.qs.length, q: R.q, all: R.qs } : null; });
async function answer(p, good) {
  const c = await cur(p), q = c.q;
  if (c.act === "dizaines") {
    const right = q.choices.map((x, i) => x.ok ? i : -1).filter(i => i >= 0), wrong = q.choices.map((x, i) => x.ok ? -1 : i).filter(i => i >= 0);
    for (const i of (good ? right : [right[0], wrong[0]])) await tap(p, '.cm-choice[data-i="' + i + '"]');
  } else for (const ch of String(good ? q.ans : (q.ans + 1) % 100)) await tap(p, '.cm-digit[data-k="' + ch + '"]');
  await tap(p, ".cm-ok"); await sleep(60);
}
async function series(p, miss) {
  const n = (await cur(p)).n;
  for (let i = 0; i < n; i++) { await answer(p, !(miss || []).includes(i)); await tap(p, "#view .go-next"); await sleep(120); }
  for (let k = 0; k < 120; k++) {
    await sleep(150);
    const st = await p.evaluate(() => {
      const vis = n => !!n && !n.hidden && n.offsetParent !== null;
      const evo = document.querySelector(".evo"), go = evo && evo.querySelector(".evo-acts .go-next"), hub = document.querySelector(".reward-wheel-hub");
      let fin = null; Array.from(document.querySelectorAll("#view button")).forEach(b => { if (b.textContent === "Continuer" && vis(b)) fin = b; });
      if (document.querySelector(".bstars")) return "bilan";
      if (evo) { if (go && vis(go)) { go.click(); return "evo"; } const stg = evo.querySelector(".evo-stage"); if (stg) stg.click(); return "evo"; }
      if (fin && hub) { fin.click(); return "roue"; }
      if (hub && vis(hub) && !hub.disabled) { hub.click(); return "roue"; }
      return "attente";
    });
    if (st === "bilan") return;
  }
  throw new Error("bilan jamais affiché");
}
const goHome = async p => { await p.evaluate(() => { const b = document.querySelector('[data-go="home"]'); if (b) b.click(); }); await sleep(500); };
/* fiche d’un élève › 🎯 Insérer un exercice › ➕ Exercice de maths */
async function openForm(T, name) {
  if (await T.locator(".pb-fback").count()) { await T.locator(".pb-fback").first().click(); await sleep(300); }
  await T.locator(".pb-kid", { hasText: name }).first().click(); await T.locator(".pb-c1big.b1").waitFor(); await sleep(300);
  await T.locator(".pb-c1big.b1").click();
  await T.locator(".pb-c1pick button", { hasText: "Exercice de maths" }).click();
  const f = T.locator("form.pb-assign"); await f.waitFor(); return f;
}
const ACT = 'select[aria-label="Activité de calcul"]', LEV = 'select[aria-label="Étape de calcul"]';
const opts = (f, sel) => f.locator(sel + " option").evaluateAll(l => l.map(o => [o.value, o.textContent]));
const log = T => T.evaluate(() => (window.__lab.assignLog || []).slice());

(async () => {
  const server = spawn("python3", ["-u", "-m", "http.server", String(PORT), "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")]);
  let browser;
  try {
    await require("./serveur_essai").pret(server, PORT);
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
    const desk = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
    const tablet = await browser.newContext({ viewport: { width: 1024, height: 768 }, reducedMotion: "reduce" });

    console.log("\n=== 1. Enseignant : Activité puis Exercice (étape) ===");
    const T = await page(desk, "enseignants-test.html?teacher=1&role=teacher&pedago=1", { calcul: 1 }); await sleep(900);
    await T.locator('.teacher-nav [data-tab="pedagogie"]').evaluate(el => el.click()); await T.locator(".pb-kid").first().waitFor();
    let f = await openForm(T, "lea");
    const labels = await f.locator("label.pb-as-lab").evaluateAll(l => l.map(x => x.firstChild.textContent));
    ok(labels.join("|") === "Activité|Exercice (étape)", "deux choix avec leur libellé écrit : « Activité » puis « Exercice (étape) »");
    const acts = (await opts(f, ACT)).map(o => o[0]);
    ok(acts.join() === "nombres,addition,soustraction,cubes,voisin,dizaines,mult,echecs", "élève de CP : les activités d’avant, plus Je lis les cubes, Je trouve le voisin, Je décompose (" + acts.join(", ") + ")");
    for (const a of ["cubes", "voisin", "dizaines"]) {
      await f.locator(ACT).selectOption(a);
      const got = await opts(f, LEV), want = E.XLEVELS[a].map(l => [l.id, l.label]);
      ok(JSON.stringify(got) === JSON.stringify(want), a + " : seulement ses " + want.length + " étapes, avec leur nom (« " + got[0][1] + " » … « " + got[got.length - 1][1] + " »)");
    }
    await f.locator(ACT).selectOption("addition");
    ok(!(await opts(f, LEV)).some(o => /^[qx]/.test(o[0])), "addition : ses étapes d’avant, aucune étape du cahier ni table mêlée");
    await f.locator(ACT).selectOption("voisin"); await f.locator(LEV).selectOption("qv10");
    await shot(T, "enseignant-choix");
    await f.locator('button[type="submit"]').click();
    await T.locator(".pb-c1big.b1", { hasText: "maths : 1 en cours" }).waitFor({ timeout: 10000 });
    let L = await log(T);
    ok(L.length === 1 && L[0].student === "s1" && L[0].activity === "addition" && L[0].level === "qv10", "envoyé au serveur pour lea seulement, sous la forme qu’il vérifie (addition · qv10)");
    const given = await T.evaluate(() => window.__lab.assignments.s1);
    ok(Object.keys(await T.evaluate(() => window.__lab.assignments)).join() === "s1", "aucun autre élève n’a reçu d’exercice");
    f = await openForm(T, "lea");
    ok(await f.locator(ACT).inputValue() === "voisin" && await f.locator(LEV).inputValue() === "qv10", "confirmation : la fiche rouverte montre l’exercice en cours (Je trouve le voisin · " + LBL("voisin", "qv10") + ")");
    ok(await f.locator("button", { hasText: "Retirer l’exercice" }).count() === 1, "« Retirer l’exercice » proposé");
    await shot(T, "enseignant-en-cours");

    console.log("\n=== 2. Enseignant : attribution ordinaire inchangée, remplacement, retrait ===");
    await f.locator(ACT).selectOption("addition"); const a2 = (await opts(f, LEV))[2][0]; await f.locator(LEV).selectOption(a2);
    await f.locator('button[type="submit"]').click(); await sleep(900);
    L = await log(T);
    ok(L.length === 2 && L[1].activity === "addition" && L[1].level === a2 && (await T.evaluate(() => window.__lab.assignments.s1.level)) === a2, "une étape d’addition ordinaire (" + LBL("addition", a2) + ") se donne comme avant et remplace l’exercice (un seul par élève)");
    f = await openForm(T, "lea");
    await f.locator("button", { hasText: "Retirer l’exercice" }).click(); await sleep(900);
    ok((await T.evaluate(() => window.__lab.assignments.s1)) === undefined, "« Retirer l’exercice » : plus d’exercice donné");
    ok(!T.errs.length, "aucune erreur dans la page enseignant" + (T.errs.length ? " : " + T.errs.join(" | ") : ""));
    await T.close();

    console.log("\n=== 3. Serveur d’avant la migration : refus net, rien d’écrit ===");
    const T0 = await page(desk, "enseignants-test.html?teacher=1&role=teacher&pedago=1&sansmigration=1", { calcul: 1 }); await sleep(900);
    await T0.locator('.teacher-nav [data-tab="pedagogie"]').evaluate(el => el.click()); await T0.locator(".pb-kid").first().waitFor();
    f = await openForm(T0, "lea");
    await f.locator(ACT).selectOption("dizaines"); await f.locator(LEV).selectOption("qd49");
    await f.locator('button[type="submit"]').click(); await sleep(900);
    ok(/Impossible d’enregistrer/.test(await f.innerText()) && (await T0.evaluate(() => window.__lab.assignments.s1)) === undefined && !(await log(T0)).length, "le serveur refuse l’étape : message « Impossible d’enregistrer », aucun exercice créé (la validation n’est pas contournée)");
    await f.locator(ACT).selectOption("soustraction"); await f.locator('button[type="submit"]').click(); await sleep(900);
    ok((await T0.evaluate(() => (window.__lab.assignments.s1 || {}).activity)) === "soustraction", "sur ce même serveur, une étape d’avant se donne toujours");
    await T0.close();

    console.log("\n=== 4. Élève : il reçoit et joue la série choisie, pas la suivante du parcours ===");
    const seed = done(["nombres:n0", "addition:a0"]);
    const P0 = await page(tablet, "labo-calcul-test.html", { seed });
    const usual = await P0.evaluate(() => document.querySelector("#view .home-next").textContent.replace(/\s+/g, " ").trim());
    const before0 = JSON.stringify((await lab(P0)).levels);
    await P0.close();
    const P = await page(tablet, "labo-calcul-test.html", { seed, given });
    let h = await home(P);
    ok(h.indexOf(LBL("voisin", "qv10")) >= 0, "accueil : la mission est l’exercice donné, « " + LBL("voisin", "qv10") + " »");
    await shot(P, "eleve-mission");
    await start(P);
    let c = await cur(P);
    ok(c && c.act === "voisin" && c.lv === "qv10", "le gros bouton ouvre « Je trouve le voisin », étape de 0 à 10 (ni l’étape suivante du parcours, ni un autre domaine)");
    ok(c.all.every(q => q.n >= 0 && q.n <= 10 && q.ans >= 0 && q.ans <= 10), "toutes les questions restent entre 0 et 10");
    await shot(P, "eleve-serie");
    await series(P, [0, 1, 2, 3, 4]);
    let s = await lab(P);
    ok(s.sent.length === 1 && s.sent[0].p_activity === "addition" && s.sent[0].p_level === "qv10" && s.given.done === false, "série ratée : enregistrée (addition · qv10), l’exercice reste à faire");
    await goHome(P); h = await home(P);
    ok(h.indexOf(LBL("voisin", "qv10")) >= 0, "retour à l’accueil : le même exercice est reproposé");
    await start(P); c = await cur(P);
    ok(c.act === "voisin" && c.lv === "qv10", "il rejoue la même étape");
    await series(P, [0]);
    s = await lab(P);
    ok(s.sent.length === 2 && s.given.done === true, "série réussie : le serveur marque l’exercice terminé");
    ok(s.levels["addition:qv10"] && s.levels["addition:qv10"].ok === 1 && s.levels["addition:qv10"].r === 2, "la progression garde les deux séries et la réussite");
    const rest = Object.assign({}, s.levels); delete rest["addition:qv10"];
    ok(JSON.stringify(rest) === before0, "rien d’autre n’a changé dans la progression de l’élève");
    await goHome(P);
    const after = await P.evaluate(() => document.querySelector("#view .home-next").textContent.replace(/\s+/g, " ").trim());
    ok(after === usual, "ensuite le parcours reprend exactement où il en était (« " + usual + " »)");
    ok(!P.errs.length, "aucune erreur dans la page élève" + (P.errs.length ? " : " + P.errs.join(" | ") : ""));
    await P.close();

    console.log("\n=== 5. Élève : les deux autres activités, le CE1, un exercice d’avant ===");
    const at = "2026-12-19T08:00:00+00:00";
    const D = await page(tablet, "labo-calcul-test.html", { seed, given: { activity: "addition", level: "qd49", assigned_at: at, done: false } });
    await start(D); c = await cur(D);
    ok(c && c.act === "dizaines" && c.lv === "qd49" && c.all.every(q => q.n >= 41 && q.n <= 49), "« Je décompose » donné de 41 à 49 : la série ne sort pas de ce domaine");
    await D.close();
    const K = await page(tablet, "labo-calcul-test.html?ce1=1", { given: { activity: "addition", level: "qc20", assigned_at: at, done: false } });
    await start(K); c = await cur(K);
    ok(c && c.act === "cubes" && c.lv === "qc20" && c.all.every(q => q.n >= 17 && q.n <= 20), "élève de CE1 : « Je lis les cubes » donné de 17 à 20, joué tel quel");
    await series(K, []);
    ok((await lab(K)).given.done === true && !K.errs.length, "CE1 : série réussie, exercice terminé, aucune erreur");
    await K.close();
    const O = await page(tablet, "labo-calcul-test.html?assignment=1", { seed });
    h = await home(O);
    ok(h.indexOf(LBL("soustraction", "s0")) >= 0, "un exercice donné avant ce lot (soustraction) est toujours en tête de la mission");
    await O.close();
    const X = await page(tablet, "labo-calcul-test.html", { seed, given: { activity: "addition", level: "qv11", assigned_at: at, done: false } });
    const hx = await X.evaluate(() => document.querySelector("#view .home-next").textContent.replace(/\s+/g, " ").trim());
    ok(hx === usual && !X.errs.length, "une étape qui n’existe pas (qv11) n’est pas inventée : la mission habituelle s’affiche");
    await X.close();

    console.log("\nTOUS LES CONTRÔLES PASSENT (" + checks + ")");
  } finally { if (browser) await browser.close(); server.kill(); }
})().catch(e => { console.error("\nÉCHEC : " + (e && e.stack || e)); process.exit(1); });
