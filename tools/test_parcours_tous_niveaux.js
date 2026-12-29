/* Recette de « Ma mission » avec profils fictifs et serveur local uniquement.
   python3 tools/build_test_pages.py && CHROMIUM=/tmp/chromium node tools/test_parcours_tous_niveaux.js */
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const path = require("node:path");
const port = 8794, url = "http://127.0.0.1:" + port;
(async () => {
  const server = spawn("python3", ["-u", "-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")]);
  let browser;
  try {
    await require("./serveur_essai").pret(server, port);
    browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
    const page = await browser.newPage({ viewport: { width: 375, height: 667 }, reducedMotion: "reduce" });
    await page.route("**/*", r => r.request().url().startsWith(url + "/") ? r.continue() : r.abort());
    const checks = [
      ["CP et dérogation individuelle", "parcours=nombres_addition&parcourseleve=echecs&echecs=tour", /tour/i],
      ["CE1 et progression habituelle", "ce1=c6", /Multiplier par 1/],   /* depuis le 16/12/2026, les tables sont dans le parcours habituel du CE1 : aucune table faite = la table de 1 d’abord */
      ["CE1 et nombres seuls pour la classe", "ce1=c6&parcours=nombres", /600/],
      ["CE1 et dérogation individuelle", "ce1=c6&parcours=nombres_addition&parcourseleve=echecs&echecs=tour", /tour/i],
      ["GS et dérogation individuelle", "gs=1&parcours=nombres_addition&parcourseleve=echecs&echecs=tour", /tour/i],
      ["GS sans personnalisation", "gs=1", /comptine/i],
      ["CE1 et parcours de classe", "ce1=c6&parcours=echecs&echecs=tour", /tour/i],
      ["CE1 et reprise par les nombres", "ce1=c6&parcours=echecs&parcourseleve=nombres&echecs=tour", /600/],
    ];
    const failures = [];
    for (const [label, query, expected] of checks) {
      await page.goto(url + "/labo-calcul-test.html?" + query);
      const mission = page.locator(".home-next, #v-home .gc-head .primary, .gc-hero .primary").first();
      let actual = "";
      try { actual = await mission.innerText({ timeout: 5000 }); } catch { actual = (await page.locator("body").innerText()).slice(0, 360); }
      console.log(label + " : " + actual.replace(/\s+/g, " "));
      if (!expected.test(actual)) failures.push(label + " : " + actual);
    }
    assert.deepEqual(failures, [], "Ma mission doit respecter la sélection de l’enseignant");
    for (const level of ["gs=1", "ce1=c6"]) {
      await page.goto(url + "/labo-calcul-test.html?parcourseleve=echecs&echecs=tour&" + level);
      await page.locator(".home-next").click();
      await page.locator(".chess-model .chess-square").first().waitFor();
      await page.waitForFunction(() => window.__R?.list?.length === 5);
      for (let i = 0; i < 5; i++) {
        const q = await page.evaluate(i => window.__R.list[i], i);
        const label = "ABCDEFGH"[q.hints[0] % 8] + (1 + Math.floor(q.hints[0] / 8));
        await page.locator(".chess-square[aria-label^='" + label + "']").click();
        if (i < 4) await page.waitForFunction(j => window.__R.i === j, i + 1);
      }
      await page.waitForFunction(() => window.__lab.me.levels["echecs:tour"]?.ok === 1);
      if (level.startsWith("ce1")) assert.equal(await page.evaluate(() => window.__lab.me.levels["nombres:c5"].ok), 2);
      console.log(level + " : série d’échecs enregistrée");
    }
  } finally { if (browser) await browser.close(); server.kill(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
