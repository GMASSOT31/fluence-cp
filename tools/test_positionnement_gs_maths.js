/* Test de départ des nombres en GS (modes Simple et Expert) : python3 tools/build_test_pages.py && node tools/test_positionnement_gs_maths.js
   Faux serveurs seulement (tout accès hors de 127.0.0.1 est coupé). Un élève simulé connaît les nombres jusqu’à K ; on vérifie le départ trouvé,
   qu’aucune étape n’est validée, que la suite part de la bonne étape, le départ posé par l’enseignant, et les cas sans test. */
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const path = require("node:path");
const PORT = 8893, BASE = "http://127.0.0.1:" + PORT + "/";
const sleep = ms => new Promise(r => setTimeout(r, ms));
let checks = 0; function ok(l) { checks++; console.log("  ✓ " + l); }

async function page(ctx, url) {
  const p = await ctx.newPage(); p.errs = [];
  p.on("pageerror", e => p.errs.push(e.message));
  await p.route("**/*", r => r.request().url().startsWith(BASE) ? r.continue() : r.abort());
  await p.addInitScript(() => {
    window.__said = [];
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    const stub = { speak(u) { window.__said.push(u.text); if (u.onend) setTimeout(u.onend, 5); }, cancel() {}, getVoices() { return []; }, speaking: false, pending: false, addEventListener() {} };
    Object.defineProperty(window, "speechSynthesis", { value: stub, configurable: true });
  });
  await p.goto(BASE + url); await sleep(1500);
  return p;
}
const text = p => p.evaluate(() => document.getElementById("view").innerText.replace(/\s+/g, " "));
const lab = p => p.evaluate(() => ({ gs: JSON.stringify(window.__lab.me.gs || {}), place: (window.__lab.doc || {}).place || null }));
const keys = p => p.evaluate(() => { const D = window.ZooGSData; return D.calcPath(D.calcConfig(null)).map(x => ({ key: x.step.key, range: x.step.range, eq: !!x.step.eq })); });
/* l’élève simulé : répond juste si le nombre demandé est ≤ K, sinon « Je ne sais pas » */
async function run(p, K) {
  let n = 0;
  for (; n < 40; n++) {
    await sleep(950);
    const st = await p.evaluate(() => {
      const c = document.querySelector(".place-card"); if (!c) return null;
      const pen = c.querySelector(".place-pen"), said = window.__said[window.__said.length - 1] || "", m = /Touche le (\d+)/.exec(said);
      return { ans: pen ? pen.children.length : m ? Number(m[1]) : null, choices: [].map.call(c.querySelectorAll(".choice"), b => b.textContent) };
    });
    if (!st) break;
    assert.ok(st.ans !== null, "question lisible"); assert.ok(st.choices.includes(String(st.ans)), "la bonne réponse est proposée");
    await p.evaluate(([a, k]) => { const c = document.querySelector(".place-card"); (a <= k ? [].find.call(c.querySelectorAll(".choice"), b => b.textContent === String(a)) : c.querySelector(".place-dk")).click(); }, [st.ans, K]);
  }
  return n;
}
(async () => {
  const srv = spawn("python3", ["-m", "http.server", String(PORT), "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")], { stdio: "ignore" });
  await sleep(800);
  const b = await chromium.launch();
  try {
    const ctx = await b.newContext({ viewport: { width: 1024, height: 768 }, reducedMotion: "reduce" });
    const U = "labo-calcul-test.html?gs=1&gsrit=1&simple=nombres";
    /* 1. élève qui connaît les nombres jusqu’à 5 : départ à l’intervalle 0–9 */
    let p = await page(ctx, U);
    const K = await keys(p), first = r => K.filter(x => x.range === r && !x.eq)[0].key;
    assert.match(await text(p), /Je montre ce que je sais/);
    await p.locator(".home-next").click();
    const n1 = await run(p, 5); assert.ok(n1 >= 3 && n1 <= 14, "test court (" + n1 + " questions)");
    assert.match(await text(p), /Ton chemin est prêt/);
    let L = await lab(p);
    assert.equal(L.place.nombres.res.id, first(3)); assert.equal(L.gs, "{}", "aucune étape validée ni commencée");
    await p.locator(".go-next").click(); await sleep(700);
    assert.equal(await p.evaluate(() => { const n = window.ZooGSCalc.now(); return n.its[n.i].step.key; }), first(3));
    ok("GS : élève qui connaît 1 à 5 → départ à l’intervalle 0–9 (" + n1 + " questions), rien validé, l’accueil propose cette étape");
    /* 2. élève qui ne connaît rien : départ au début */
    const ctx2 = await b.newContext({ viewport: { width: 375, height: 667 }, reducedMotion: "reduce" });
    p = await page(ctx2, U);
    await p.locator(".home-next").click();
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true, "pas de débordement à 375 px");
    await run(p, 0); L = await lab(p);
    assert.equal(L.place.nombres.res.id, first(1)); assert.equal(L.gs, "{}");
    await p.locator(".go-next").click(); await sleep(700);
    assert.equal(await p.evaluate(() => { const n = window.ZooGSCalc.now(); return n.its[n.i].step.key; }), K[0].key);
    ok("GS : élève qui ne sait pas → départ au début ; téléphone 375 px sans débordement");
    /* 3. élève qui connaît tout : départ au dernier intervalle, signalé « réussi jusqu’au bout » */
    p = await page(await b.newContext({ reducedMotion: "reduce" }), U);
    await p.locator(".home-next").click(); await run(p, 99); L = await lab(p);
    assert.equal(L.place.nombres.res.id, first(3)); assert.equal(L.place.nombres.res.top, true);
    ok("GS : élève qui sait tout → dernier intervalle, signalé à l’enseignant");
    /* 4. départ posé par l’enseignant (« −1 / +1 ») : pas de test, l’accueil part de cette étape */
    p = await page(await b.newContext({ reducedMotion: "reduce" }), U + "&departn=" + K[9].key.replace(/-/g, "_"));
    assert.doesNotMatch(await text(p), /Je montre ce que je sais/);
    assert.equal(await p.evaluate(() => { const n = window.ZooGSCalc.now(); return n.its[n.i].step.key; }), K[9].key);
    ok("GS : départ posé par l’enseignant → pas de test, reprise à cette étape");
    /* 5. pas de test : sans objectif « nombres », ou élève qui a déjà commencé ; rien ne change pour eux */
    p = await page(await b.newContext({ reducedMotion: "reduce" }), "labo-calcul-test.html?gs=1&gsrit=1");
    assert.doesNotMatch(await text(p), /Je montre ce que je sais/);
    assert.equal(await p.evaluate(() => window.ZooGSCalc.now().i), 0);
    p = await page(await b.newContext({ reducedMotion: "reduce" }), "labo-calcul-test.html?gs=r3&simple=nombres");
    assert.doesNotMatch(await text(p), /Je montre ce que je sais/);
    assert.equal(await p.evaluate(() => { const n = window.ZooGSCalc.now(); return n.its[n.i].step.range; }), 3);
    ok("GS : sans objectif Simple ou déjà commencé → pas de test, parcours inchangé");
    console.log("OK · test de départ des nombres en GS : " + checks + " vérifications");
  } catch (e) { console.log("ECHEC : " + (e && e.message)); process.exitCode = 1; }
  finally { await b.close(); srv.kill(); }
})();
