/* Catalogue enseignant : parcours de base du français, sur un faux compte.
   python3 tools/build_test_pages.py avant ce test. */
const A = require("node:assert/strict");
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const path = require("node:path");
const port = 8882, url = "http://127.0.0.1:" + port + "/";
(async () => {
  const srv = spawn("python3", ["-u", "-m", "http.server", port, "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")]);
  let browser;
  try {
    await require("./serveur_essai").pret(srv, port);
    browser = await chromium.launch(process.env.CHROMIUM ? {executablePath: process.env.CHROMIUM} : {});
    for (const width of [375, 1024]) {
      const p = await browser.newPage({viewport: {width, height: 768}, reducedMotion: "reduce"});
      const errors = [];
      p.on("pageerror", e => errors.push(e.message));
      await p.route("**/*", r => r.request().url().startsWith(url) ? r.continue() : r.abort());
      await p.addInitScript(() => { localStorage.setItem("sb-test-auth-token", JSON.stringify({access_token: "x"})); });
      await p.goto(url + "enseignants-test.html?teacher=1&role=teacher&pedago=1");
      await p.locator('.teacher-nav [data-tab="reglages"]').click();
      const cat = p.locator("#pedaCatalogue");
      const snap = () => p.evaluate(() => JSON.stringify(window.__auth.zooSettings));
      const initial = await snap();
      const steps = cat.locator(".cat-step");
      const titles = () => cat.locator(".cat-step-detail .cat-act > b").evaluateAll(nodes => nodes.filter(n => !n.closest(".cat-cp-extras")).map(n => n.textContent));
      const open = async id => { await cat.locator('[data-cat-module="' + id + '"]').click(); };
      const back = async () => {
        if (await cat.locator("dialog.cat-step-sheet[open]").count()) await cat.locator("dialog.cat-step-sheet button").first().click();
        await cat.getByRole("button", {name: "← Retour"}).click();
      };
      A.deepEqual(await cat.locator(".cat-tile[data-cat-group=Français]").evaluateAll(ns => ns.map(n => n.dataset.catModule)),
        ["lire","lettres","graphisme","sons","sons-cp","comprendre","ecrire","encoder"]);
      await p.evaluate(() => {
        const c = window.ZooCatalogueCtx;
        window.ZooCatalogueCtx = () => ({ ...c(), readingStages: () => [
          { id: "l", label: "l", read: true, compr: true, phono: true },
          { id: "voy", label: "voyelles", read: true, compr: false, phono: true },
          { id: "r", label: "r", read: false, compr: false, phono: false }
        ] });
      });
      await open("lire"); A.equal(await steps.count(), 2);
      await steps.first().click();
      A.deepEqual(await titles(), ["Je décode","Je lis et je comprends"]);
      A.equal(await cat.locator("details.cat-cp-extras").getAttribute("open"), null);
      if (width === 375) await cat.locator("dialog.cat-step-sheet button").first().click();
      await steps.last().click();
      A.deepEqual(await titles(), ["Je décode"]);
      await back();
      await open("lettres"); await steps.nth(2).click();
      /* une seule liste : la vraie liste du groupe, avec les titres du registre, sans menu déroulant */
      A.equal((await titles()).length, 0);
      A.equal(await cat.locator("details:has([data-cat-etape])").count(), 0);
      A((await cat.locator(".cat-step-detail [data-cat-etape] [data-cat-etape-row]").count()) >= 6);
      await back();
      await open("sons"); await cat.locator(".cat-tabs button").nth(1).click();
      A.equal(await steps.count(), 23);
      await steps.first().click(); A.equal(await cat.locator("[data-cat-try]").count(), 0);
      await back();
      await open("sons-cp"); A.equal(await steps.count(), 2);
      await steps.first().click(); A.deepEqual(await titles(), ["J’entends un son dans un mot"]);
      await back();
      await open("comprendre"); await steps.first().click(); A.deepEqual(await titles(), ["J’apprends des mots"]);
      await back();
      await open("ecrire"); await steps.first().click(); A.deepEqual(await titles(), ["Je trace la ou les lettres"]);
      await back();
      await open("encoder"); await steps.filter({hasText:"Écrire"}).first().click(); A.deepEqual(await titles(), ["J’encode"]);
      await back();
      await open("graphisme"); A.equal(await steps.count(), 3); await steps.first().click();
      await cat.getByRole("button", {name: "▶ Essayer le tracé"}).click();
      await p.locator('dialog[open] canvas[aria-label^="Trace le motif"]').waitFor();
      A.match(await p.locator("dialog.cat-dialog[open]").innerText(), /Aperçu sans résultat enregistré/);
      await p.getByRole("button", {name: "Fermer l’aperçu"}).click();
      await back();
      await cat.getByRole("button", {name: "Index des activités"}).click();
      await cat.getByRole("button", {name: "Français", exact: true}).click();
      await cat.getByLabel("Rechercher une activité").fill("graphies proches");
      A.equal(await cat.locator(".cat-row").count(), 1);
      /* depuis #622, l’index a une ligne par activité : la mention ne se déplie qu’au toucher de ❓ */
      const row = cat.locator(".cat-row"), help = row.locator("[data-cat-ix-help]"), fold = row.locator(".cat-ix-fold");
      A.equal(await help.getAttribute("aria-expanded"), "false"); A.equal(await fold.isVisible(), false, "mention repliée tant que ❓ n’est pas touché");
      await help.click();
      A.equal(await help.getAttribute("aria-expanded"), "true"); A.equal(await fold.isVisible(), true);
      A.match(await fold.innerText(), /Activité complémentaire · non prévue par défaut/);
      A.equal(await snap(), initial, "aucune écriture à la consultation ou à l’aperçu");
      A.deepEqual(errors, []);
      await p.close();
      console.log("OK huit fiches, noyau Lecture CP selon l’ordre réel, activités conservées, aucune écriture à " + width + " px");
    }
  } finally { if (browser) await browser.close(); srv.kill(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
