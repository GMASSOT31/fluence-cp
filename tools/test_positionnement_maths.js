/* Positionnement en maths (modes Simple et Expert, lot 2) : python3 tools/build_test_pages.py && node tools/test_positionnement_maths.js
   Faux serveurs seulement (tout accès hors de 127.0.0.1 est coupé). Un élève simulé répond selon ce qu’il « sait » ; on vérifie le départ trouvé,
   qu’aucune étape n’est validée, la pause et la reprise, la persistance, le départ posé par l’enseignant, et les cas sans test. */
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const path = require("node:path");
const E = require(path.join(__dirname, "..", "calcul", "engine.js"));
const PORT = 8898, BASE = "http://127.0.0.1:" + PORT + "/";
const sleep = ms => new Promise(r => setTimeout(r, ms));
let checks = 0; function ok(l) { checks++; console.log("  ✓ " + l); }

async function page(ctx, url, seed, doc) {
  const p = await ctx.newPage(); p.errs = [];
  p.on("pageerror", e => p.errs.push(e.message));
  await p.route("**/*", r => r.request().url().startsWith(BASE) ? r.continue() : r.abort());
  await p.addInitScript(([lv, d]) => {
    window.__said = [];
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    const stub = { speak(u) { window.__said.push(u.text); if (u.onend) setTimeout(u.onend, 5); }, cancel() {}, getVoices() { return []; }, speaking: false, pending: false, addEventListener() {} };
    Object.defineProperty(window, "speechSynthesis", { value: stub, configurable: true });
    try { localStorage.setItem("sb-test-auth-token", JSON.stringify({ access_token: "x" })); } catch (e) {}
    window.__labSeed = function (lab) { if (lv) Object.keys(lv).forEach(k => { lab.me.levels[k] = lv[k]; }); if (d) Object.assign(lab.doc, d); };
  }, [seed || null, doc || null]);
  await p.goto(BASE + url); await sleep(1400);
  return p;
}
const text = p => p.evaluate(() => document.getElementById("view").innerText.replace(/\s+/g, " "));
const lab = p => p.evaluate(() => ({ levels: Object.keys(window.__lab.me.levels), place: (window.__lab.doc || {}).place || null, sent: (window.__lab.sent || []).length }));
/* une question du test : lit l’écran, répond selon knows(question) ; renvoie false si le test est fini */
async function answer(p, knows) {
  const q = await p.evaluate(() => {
    const c = document.querySelector(".place-card"); if (!c) return null;
    const eq = c.querySelector(".eq");
    return { eq: eq ? eq.textContent : null, said: window.__said[window.__said.length - 1] || "", choices: [].map.call(c.querySelectorAll(".choices .choice"), b => b.textContent), n: c.querySelector(".place-count").textContent };
  });
  if (!q) return false;
  let good = null, info;
  if (q.eq) {
    const m = /^(\d+) ([+−]) (\d+|…) = (\d+|…)$/.exec(q.eq.trim()); assert.ok(m, "calcul lisible : " + q.eq);
    const a = +m[1]; let b, res;
    if (m[3] === "…") { res = +m[4]; good = res - a; b = good; } else { b = +m[3]; good = m[2] === "+" ? a + b : a - b; res = good; }
    info = { type: m[2] === "+" ? "addition" : "soustraction", a, b, res: Math.max(a, b, res) };
  } else {
    good = q.choices.map(Number).find(n => E.words(n) === q.said); assert.ok(good != null, "nombre dit parmi les choix : " + q.said);
    info = { type: "nombres", n: good };
  }
  assert.ok(q.choices.map(Number).indexOf(good) >= 0, "la bonne réponse est proposée");
  const k = knows(info);
  if (k === null) await p.click(".place-dk");
  else {
    const want = k ? good : q.choices.map(Number).find(n => n !== good);
    await p.evaluate(w => { [].find.call(document.querySelectorAll(".place-card .choices .choice"), b => b.textContent === String(w)).click(); }, want);
  }
  await sleep(900);
  return true;
}
async function runTest(p, knows, max) { let n = 0; while (await answer(p, knows)) { if (++n > (max || 25)) throw new Error("test trop long"); } return n; }

(async () => {
  const server = spawn("python3", ["-u", "-m", "http.server", String(PORT), "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")]); require("./serveur_essai").suivre(server);   /* lire le journal du serveur : sinon il se fige quand le tuyau est plein */
  await sleep(700);
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, reducedMotion: "reduce" });
    const steps = E.gradeSteps("cp", {}, null, null, []), LN = E.ladder(steps, "nombres"), LC = E.ladder(steps, "calcul");

    /* 1. sans apprentissage attribué : rien ne change */
    let p = await page(ctx, "labo-calcul-test.html");
    assert.ok(/Ma mission/.test(await text(p)) && !/Je montre ce que je sais/.test(await text(p)));
    ok("élève sans apprentissage attribué : mission habituelle, aucun test"); await p.close();

    /* 2. élève qui a déjà commencé : pas de test */
    p = await page(ctx, "labo-calcul-test.html?simple=nombres_calcul", { "nombres:n0": { r: 1, ok: 1, q: 10, c: 10 }, "addition:a0": { r: 1, ok: 0, q: 10, c: 3 } });
    assert.ok(!/Je montre ce que je sais/.test(await text(p)));
    ok("élève qui a déjà joué : il continue où il en est, aucun test"); await p.close();

    /* 3. nouvel élève : test des nombres ; il connaît les nombres jusqu’à 39 */
    p = await page(ctx, "labo-calcul-test.html?simple=nombres_calcul");
    assert.ok(/Je montre ce que je sais/.test(await text(p)), "carte du test à l’accueil");
    assert.equal(await p.locator(".home-hero .home-next").count(), 1); assert.equal(await p.locator(".home-hero .home-say").count(), 1);
    ok("nouvel élève avec « nombres » : carte « Je montre ce que je sais », gros bouton et haut-parleur");
    await p.click(".home-hero .home-next"); await sleep(700);
    const knowsN = i => i.type === "nombres" ? i.n <= 39 : false;
    await answer(p, knowsN); await answer(p, knowsN); await answer(p, knowsN);
    await p.click(".exo-quit"); await sleep(900);   /* pause */
    assert.ok(/Je continue/.test(await text(p)), "reprise proposée après la pause");
    let st = await lab(p); assert.ok(st.place && st.place.nombres && st.place.nombres.st && st.place.nombres.st.q === 3, "test en cours enregistré");
    ok("pause après 3 questions : état enregistré, « Je continue » à l’accueil");
    await p.reload(); await sleep(1400);
    await p.click(".home-hero .home-next"); await sleep(700);
    assert.equal(await p.evaluate(() => document.querySelector(".place-count").textContent), "Question 4");
    ok("rechargement de la page : le test reprend à la question 4");
    const nq = 3 + await runTest(p, knowsN);
    assert.ok(/Ton chemin est prêt/.test(await text(p)));
    await sleep(700); st = await lab(p);
    const rn = st.place.nombres.res; assert.ok(rn && !st.place.nombres.st);
    const want = LN.findIndex(s => E.levelInfo("nombres", s.id).pool.some(n => n > 39));
    assert.equal(rn.id, LN[want].id, "départ = première étape avec des nombres inconnus (" + LN[want].id + "), trouvé " + rn.id);
    assert.ok(rn.sure && nq <= 20 && rn.n === LN.length);
    assert.equal(st.levels.length, 0); assert.equal(st.sent, 0);
    ok("test des nombres en " + nq + " questions : départ à « " + E.levelInfo("nombres", rn.id).label + " », fiable, aucune étape validée, aucune série envoyée");

    /* 4. le calcul : test tout de suite après ; il sait additionner jusqu’à 10 */
    await p.click(".place-end .go-next"); await sleep(600);
    assert.ok(/Quelques calculs\./.test(await text(p)), "test du calcul proposé ensuite");
    await p.click(".home-hero .home-next"); await sleep(700);
    const knowsC = i => i.type === "addition" && i.res <= 10 ? true : i.type === "addition" ? false : null;
    const cq = await runTest(p, knowsC);
    await sleep(700); st = await lab(p);
    const rc = st.place.calcul.res; assert.ok(rc && LC.some(s => s.act + ":" + s.id === rc.id));
    assert.equal(st.levels.length, 0);
    ok("test du calcul en " + cq + " questions : départ « " + rc.id + " »" + (rc.sure ? "" : " (à confirmer)") + ", aucune étape validée");
    await p.click(".place-end .go-next"); await sleep(600);
    const m = E.mission({}, {}, null, null, null, { nombres: rn.id, calcul: rc.id });
    const info = E.levelInfo(m.next.act, m.next.id);
    assert.ok((await text(p)).indexOf(info.label) >= 0, "mission = " + m.next.act + ":" + m.next.id);
    assert.ok(m.skipped.length > 0 && m.skipped.every(k => !st.levels.includes(k)));
    ok("Ma mission reprend à « " + info.label + " » : " + m.skipped.length + " étapes sautées, jamais validées");
    await p.reload(); await sleep(1400);
    assert.ok((await text(p)).indexOf(info.label) >= 0 && !/Je montre/.test(await text(p)));
    ok("après rechargement : même mission, le test n’est pas reproposé"); assert.deepEqual(p.errs, []); await p.close();

    /* 5. autre tablette : le résultat vient du serveur (progression), pas de la tablette */
    const ctx2 = await browser.newContext({ viewport: { width: 375, height: 667 }, reducedMotion: "reduce" });
    p = await page(ctx2, "labo-calcul-test.html?simple=nombres_calcul", null, { place: st.place });
    assert.ok((await text(p)).indexOf(info.label) >= 0);
    ok("autre appareil : le départ suit l’élève (lu dans sa progression)"); await p.close();

    /* 6. élève qui ne sait rien : arrêt en 2 questions, départ au début, calcul sans test */
    p = await page(ctx2, "labo-calcul-test.html?simple=nombres_calcul");
    await p.click(".home-hero .home-next"); await sleep(700);
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true, "pas de débordement à 375 px");
    const n0 = await runTest(p, () => null);
    await sleep(700); st = await lab(p);
    assert.ok(n0 <= 4 && st.place.nombres.res.i === 0 && st.place.nombres.res.sure, "arrêt rapide : " + n0);
    await p.click(".place-end .go-next"); await sleep(600);
    assert.ok(/Ma mission/.test(await text(p)) && !/Je montre/.test(await text(p)));
    ok("« Je ne sais pas » partout : arrêt en " + n0 + " questions, départ au début, pas de test de calcul, téléphone 375 px sans débordement"); await p.close();

    /* 7. départ posé par l’enseignant : pas de test, mission au départ choisi */
    const ctx3 = await browser.newContext({ viewport: { width: 1024, height: 768 }, reducedMotion: "reduce" });   /* tablette neuve : rien en mémoire */
    p = await page(ctx3, "labo-calcul-test.html?simple=nombres&departn=" + LN[5].id);
    assert.ok(!/Je montre/.test(await text(p)));
    const m7 = E.mission({}, {}, null, null, null, { nombres: LN[5].id });
    assert.ok((await text(p)).indexOf(E.levelInfo(m7.next.act, m7.next.id).label) >= 0);
    ok("départ posé par l’enseignant : aucun test, mission à l’étape choisie"); await p.close();

    /* 8. CE1 : test des nombres jusqu’à 1 000 */
    const ctx4 = await browser.newContext({ viewport: { width: 1024, height: 768 }, reducedMotion: "reduce" });
    p = await page(ctx4, "labo-calcul-test.html?ce1=1&simple=nombres_calcul");
    assert.ok(/Je montre ce que je sais/.test(await text(p)));
    await p.click(".home-hero .home-next"); await sleep(700);
    const n8 = await runTest(p, i => i.n <= 399);
    await sleep(700); st = await lab(p);
    assert.ok(st.place.nombres.res && n8 <= 20 && !st.place.calcul);
    await p.click(".place-end .go-next"); await sleep(600);
    assert.ok(/Je montre/.test(await text(p)) && /Quelques calculs\./.test(await text(p)), "au CE1, le test des tables est proposé ensuite (voir test_positionnement_tables.js)");
    ok("CE1 : test des nombres en " + n8 + " questions, départ « " + st.place.nombres.res.id + " », puis test des tables proposé"); assert.deepEqual(p.errs, []); await p.close();

    console.log("OK · positionnement en maths : " + checks + " vérifications");
  } finally { await browser.close(); server.kill(); }
})().catch(e => { console.error("ECHEC :", e.message || e); process.exit(1); });
