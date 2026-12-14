/* « Ma mission » en CP Lecture : le gros bouton démarre l’activité (pas de changement fantôme de parcours GS/CP).
   Vrai navigateur, faux serveur uniquement : toute requête hors du serveur local est bloquée.
   python3 tools/build_test_pages.py avant, puis node tools/test_mission_cp_demarre.js */
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const path = require("node:path");
const port = 8798, url = "http://127.0.0.1:" + port + "/";

(async () => {
  const srv = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")], { stdio: "ignore" });
  let browser, blocked = [];
  try {
    await new Promise(r => setTimeout(r, 600));
    browser = await chromium.launch();
    async function open(query) {
      const p = await browser.newPage({ viewport: { width: 375, height: 667 }, reducedMotion: "reduce" });
      p.setDefaultTimeout(8000); p.errors = [];
      p.on("pageerror", e => p.errors.push(e.message));
      await p.route("**/*", r => { const u = r.request().url(); if (u.startsWith(url)) return r.continue(); blocked.push(u); return r.abort(); });
      await p.addInitScript(() => { window.speechSynthesis = undefined; });
      await p.goto(url + "zoo-test.html" + query);
      await p.locator("#home-body .home-hero").waitFor();
      return p;
    }
    const homeHidden = p => p.evaluate(() => document.getElementById("v-home").hidden);
    async function startsMission(query, label) {
      const p = await open(query);
      const go = p.locator("#home-body .home-hero .home-next").first();
      await go.waitFor();
      await go.click();
      await p.waitForFunction(() => document.getElementById("v-home").hidden, null, { timeout: 4000 }).catch(() => {});
      assert.equal(await homeHidden(p), true, label + " : le gros bouton doit ouvrir l’activité");
      assert.deepEqual(p.errors, [], label);
      return p;
    }
    // CP par défaut, exercice attribué, parcours réglé
    await (await startsMission("?sanscadeau=1", "CP par défaut")).close();
    await (await startsMission("?sanscadeau=1&remed=listen", "exercice attribué")).close();
    await (await startsMission("?sanscadeau=1&parcours=read,compr", "parcours de la classe")).close();
    await (await startsMission("?sanscadeau=1&parcours=listen&parcourseleve=read", "parcours de l’élève")).close();

    // Second démarrage après retour à l’accueil (redémarrage de mission) : toujours direct
    const again = await startsMission("?sanscadeau=1", "CP 1er démarrage");
    await again.evaluate(() => window.__t && window.__t.show ? window.__t.show("home") : document.querySelector('[data-go="home"]').click());
    await again.locator("#home-body .home-hero .home-next").first().waitFor();
    await again.locator("#home-body .home-hero .home-next").first().click();
    await again.waitForFunction(() => document.getElementById("v-home").hidden, null, { timeout: 4000 }).catch(() => {});
    assert.equal(await homeHidden(again), true, "CP 2e démarrage");
    await again.close();

    // Vraie transition CP → GS : l’enseignant passe l’élève en GS, le clic redessine l’accueil GS
    const t = await open("?sanscadeau=1");
    await t.evaluate(() => history.replaceState(null, "", location.pathname + location.search + "&gs=1"));
    await t.locator("#home-body .home-hero .home-next").first().click();
    await t.locator("#home-body .home-hero").getByRole("button", { name: /défi des lettres/i }).waitFor();
    assert.equal(await homeHidden(t), false, "CP → GS : accueil GS affiché");
    // GS → CP : retour au parcours CP, l’accueil CP revient avec sa mission
    await t.evaluate(() => history.replaceState(null, "", location.pathname + location.search.replace("&gs=1", "")));
    assert.equal(await t.evaluate(() => window.__t.refreshPhonemeOrder(true)), true, "GS → CP : vrai changement détecté");
    assert.equal(await t.evaluate(() => window.__t.refreshPhonemeOrder(true)), false, "CP : plus de changement fantôme ensuite");
    await t.evaluate(() => window.__t.show("home"));
    await t.locator("#home-body .home-hero .ms-title").waitFor();
    assert.match(await t.locator("#home-body .home-hero .ms-title").innerText(), /Ma mission/, "GS → CP : accueil CP revenu");
    assert.deepEqual(t.errors, []);
    await t.close();

    // GS : l’accueil GS reste celui du défi
    const gs = await open("?gs=1&sanscadeau=1");
    await gs.locator("#home-body .home-hero").getByRole("button", { name: /défi des lettres/i }).waitFor();
    assert.deepEqual(gs.errors, []); await gs.close();

    console.log("OK mission CP : démarrage direct (défaut, exercice, parcours), CP→GS ; requêtes distantes bloquées : " + blocked.length);
  } finally {
    if (browser) await browser.close();
    srv.kill();
  }
})().catch(e => { console.error(e); process.exit(1); });
