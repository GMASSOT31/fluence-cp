/* Test de départ des tables de multiplication au CE1 (modes Simple et Expert) : python3 tools/build_test_pages.py && node tools/test_positionnement_tables.js
   Faux serveur seulement (tout accès hors de 127.0.0.1 est coupé). Un élève simulé connaît certaines tables ; on vérifie le départ trouvé,
   qu’aucune étape n’est validée, que les tables d’avant sont sautées, et les cas sans test. */
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const path = require("node:path");
const E = require(path.join(__dirname, "..", "calcul", "engine.js"));
const PORT = 8897, BASE = "http://127.0.0.1:" + PORT + "/";
const sleep = ms => new Promise(r => setTimeout(r, ms));
let checks = 0; function ok(l) { checks++; console.log("  ✓ " + l); }

async function page(ctx, url, seed, doc) {
  const p = await ctx.newPage(); p.errs = [];
  p.on("pageerror", e => p.errs.push(e.message));
  await p.route("**/*", r => r.request().url().startsWith(BASE) ? r.continue() : r.abort());
  await p.addInitScript(([lv, d]) => {
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    const stub = { speak(u) { if (u.onend) setTimeout(u.onend, 5); }, cancel() {}, getVoices() { return []; }, speaking: false, pending: false, addEventListener() {} };
    Object.defineProperty(window, "speechSynthesis", { value: stub, configurable: true });
    try { localStorage.setItem("sb-test-auth-token", JSON.stringify({ access_token: "x" })); } catch (e) {}
    window.__labSeed = function (lab) { if (lv) Object.keys(lv).forEach(k => { lab.me.levels[k] = lv[k]; }); if (d) Object.assign(lab.doc, d); };
  }, [seed || null, doc || null]);
  await p.goto(BASE + url); await sleep(1400);
  return p;
}
const text = p => p.evaluate(() => document.getElementById("view").innerText.replace(/\s+/g, " "));
const lab = p => p.evaluate(() => ({ levels: Object.keys(window.__lab.me.levels), place: (window.__lab.doc || {}).place || null, sent: (window.__lab.sent || []).length }));
async function answer(p, knows, seen) {
  const q = await p.evaluate(() => {
    const c = document.querySelector(".place-card"); if (!c) return null;
    return { eq: c.querySelector(".eq").textContent, choices: [].map.call(c.querySelectorAll(".choices .choice"), b => b.textContent) };
  });
  if (!q) return false;
  const m = /^(\d+)\s×\s(\d+)\s=\s…$/.exec(q.eq.trim()); assert.ok(m, "multiplication lisible : " + q.eq);
  const a = +m[1], b = +m[2], good = a * b; seen.push([a, b]);
  assert.ok(q.choices.map(Number).includes(good), "la bonne réponse est proposée");
  const k = knows(a, b);
  if (k === null) await p.click(".place-dk");
  else {
    const want = k ? good : q.choices.map(Number).find(n => n !== good);
    await p.evaluate(w => { [].find.call(document.querySelectorAll(".place-card .choices .choice"), x => x.textContent === String(w)).click(); }, want);
  }
  await sleep(950);
  return true;
}
async function runTest(p, knows, seen) { let n = 0; while (await answer(p, knows, seen)) { if (++n > 25) throw new Error("test trop long"); } return n; }

(async () => {
  const server = spawn("python3", ["-u", "-m", "http.server", String(PORT), "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")]); require("./serveur_essai").suivre(server);   /* lire le journal du serveur : sinon il se fige quand le tuyau est plein */
  await sleep(700);
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, reducedMotion: "reduce" });
    const NAT = E.ce1Steps({}), steps = E.gradeSteps("ce1", {}, null, null, NAT), LT = E.ladder(steps, "calcul");
    assert.ok(LT.length === 67 && LT.every(s => s.act === "mult"), "au CE1, l’échelle du calcul = les 67 étapes des tables");
    assert.equal(E.ladder(E.gradeSteps("cp", {}, null, null, []), "calcul").some(s => s.act === "mult"), false);
    ok("moteur : au CE1 l’échelle « calcul » est celle des tables ; au CP elle ne change pas");

    /* 1. élève de CE1 sans « calcul » attribué, ou qui a déjà joué une table : pas de test */
    let p = await page(ctx, "labo-calcul-test.html?ce1=1");
    assert.ok(!/Je montre ce que je sais/.test(await text(p))); await p.close();
    p = await page(ctx, "labo-calcul-test.html?ce1=1&simple=calcul", { "addition:x2a": { r: 1, ok: 0, q: 6, c: 2 } });
    assert.ok(!/Je montre ce que je sais/.test(await text(p)));
    ok("sans apprentissage attribué, ou table déjà commencée : aucun test"); await p.close();

    /* 2. nouvel élève : il sait les tables de 1, 2 et 10 */
    p = await page(ctx, "labo-calcul-test.html?ce1=1&simple=calcul");
    assert.ok(/Je montre ce que je sais/.test(await text(p)), "carte du test à l’accueil");
    await p.click(".home-hero .home-next"); await sleep(700);
    const seen = [], known = [1, 2, 10], knows = (a, b) => known.some(t => (a === t && b <= 12) || (b === t && a <= 12)) ? true : null;
    const nq = await runTest(p, knows, seen);
    assert.ok(/Ton chemin est prêt/.test(await text(p)));
    await sleep(700); let st = await lab(p);
    const r = st.place.calcul.res;
    assert.equal(r.id, "mult:x5a", "départ = première étape de la table de 5, trouvé " + r.id);
    assert.ok(r.sure && nq <= 20 && r.n === 12, "fiable, " + nq + " questions, 12 échelons");
    assert.equal(st.levels.length, 0); assert.equal(st.sent, 0);
    assert.ok(seen.every(([a, b]) => a <= 12 && b <= 12));
    ok("test en " + nq + " questions (une table par échelon) : départ à la table de 5, fiable, aucune étape validée, aucune série envoyée");

    /* 3. la mission saute les tables de 1, 2 et 10, sans les valider */
    const m = E.gradeMission("ce1", {}, {}, null, null, NAT, {}, null, { calcul: r.id });
    assert.deepEqual(m.skipped.slice().sort(), ["mult:x1"].concat(["a", "b", "c", "d", "e", "r"].map(k => "mult:x2" + k), ["a", "b", "c", "d", "e", "r"].map(k => "mult:x10" + k)).sort());
    const done = {}; steps.filter(s => s.act === "nombres").forEach(s => { done["nombres:" + s.id] = { ok: 1, r: 1 }; });
    const m2 = E.gradeMission("ce1", {}, done, null, null, NAT, {}, null, { calcul: r.id });
    assert.equal(m2.next.act + ":" + m2.next.id, "mult:x5a");
    ok("mission : 13 étapes sautées (tables de 1, 2 et 10), jamais validées ; la première table proposée est celle de 5");
    await p.click(".place-end .go-next"); await sleep(600);
    assert.ok(/Ma mission/.test(await text(p)) && !/Je montre/.test(await text(p)));
    await p.reload(); await sleep(1400);
    assert.ok(!/Je montre/.test(await text(p)));
    ok("après le test et après rechargement : Ma mission, le test n’est pas reproposé"); assert.deepEqual(p.errs, []); await p.close();

    /* 4. « Je ne sais pas » partout : arrêt rapide, départ au début ; téléphone 375 px */
    const ctx2 = await browser.newContext({ viewport: { width: 375, height: 667 }, reducedMotion: "reduce" });
    p = await page(ctx2, "labo-calcul-test.html?ce1=1&simple=calcul");
    await p.click(".home-hero .home-next"); await sleep(700);
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true, "pas de débordement à 375 px");
    const n0 = await runTest(p, () => null, []);
    await sleep(700); st = await lab(p);
    assert.ok(n0 <= 6 && st.place.calcul.res.id === "mult:x1" && st.place.calcul.res.sure, "arrêt rapide : " + n0 + " " + st.place.calcul.res.id);
    ok("élève qui ne sait pas : arrêt en " + n0 + " questions, départ à « Multiplier par 1 », 375 px sans débordement"); await p.close();

    /* 5. tables choisies par l’enseignant : seules ces tables sont sondées */
    const ctx3 = await browser.newContext({ viewport: { width: 1024, height: 768 }, reducedMotion: "reduce" });   /* autre appareil : pas de résultat gardé */
    p = await page(ctx3, "labo-calcul-test.html?ce1=1&simple=calcul&tables=2_5_10_3");
    await p.click(".home-hero .home-next"); await sleep(700);
    const seen5 = []; await runTest(p, (a, b) => [2, 10, 5].some(t => a === t || b === t) ? true : false, seen5);
    await sleep(700); st = await lab(p);
    assert.equal(st.place.calcul.res.id, "mult:x3a"); assert.equal(st.place.calcul.res.n, 4);
    assert.ok(seen5.every(([a, b]) => [2, 5, 10, 3].some(t => a === t || b === t)));
    ok("tables choisies (2, 5, 10, 3) : seules ces tables sont demandées, départ à la table de 3"); await p.close();
    console.log("OK (" + checks + " vérifications)");
  } finally { await browser.close(); server.kill(); }
})().catch(e => { console.error(e); process.exit(1); });
