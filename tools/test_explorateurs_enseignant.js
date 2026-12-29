/* Les Explorateurs côté enseignant : Réglages généraux › « Les Explorateurs ».
   Enseignant ordinaire : description, « Essayer », Paris ; ni carte de classe ni mode Photographe.
   Administrateur avec une carte de classe inventée au registre : une case par classe, enregistrée dans settings.explo,
   relue après rechargement, décochée = réglage retiré. python3 tools/build_test_pages.py avant. */
const A = require("node:assert/strict"), { chromium } = require("playwright"), { spawn } = require("node:child_process"), { once } = require("node:events"), path = require("node:path");
const port = 8899, url = "http://127.0.0.1:" + port + "/";
let n = 0; function ok(t) { n++; console.log("OK " + t); }
const REGISTRE = { cartes: [
  { id: "paris", titre: "Paris", sousTitre: "autour de la tour Eiffel", emoji: "🗼", acces: "publique", fichier: "cartes/paris/carte.json", version: 1 },
  { id: "quartier-essai", titre: "Quartier d’essai", sousTitre: "carte de classe inventée", emoji: "🏫", acces: "autorisee", fichier: "cartes/essai/carte.json", version: 1 },
  { id: "essai", titre: "Ville des essais", acces: "publique", fichier: "cartes/essai/carte.json", version: 1, essai: true }] };
async function ouvre(b, adresse, registre, deja) {
  const c = await b.newContext({ viewport: { width: 1100, height: 900 } }), p = await c.newPage(), errors = [];
  if (deja) await p.addInitScript(r => { window.__reglagesFixture = r; }, deja);
  p.on("pageerror", e => errors.push(e.message)); p.setDefaultTimeout(20000);
  await p.route("**/*", r => r.request().url().startsWith(url) ? r.continue() : r.abort());
  if (registre) await p.route("**/explorateurs/cartes/index.json*", r => r.fulfill({ contentType: "application/json", body: JSON.stringify(registre) }));
  const va = async () => { await p.goto(url + adresse); await p.waitForTimeout(2200); await p.evaluate(() => document.querySelector('[data-tab="general"]').click()); await p.locator('[data-sub-btn="explo"]').click(); await p.locator("#exploBox .explo-map").first().waitFor(); };
  await va();
  return { p, c, errors, va };
}
const reglage = p => p.evaluate(() => (window.__auth.zooSettings && window.__auth.zooSettings.settings && window.__auth.zooSettings.settings.explo) || null);
(async () => {
  const srv = spawn("python3", ["-u", "-m", "http.server", port, "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")]); let b;
  try {
    await require("./serveur_essai").pret(srv, port);
    b = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});

    /* 1. enseignant ordinaire, registre du site */
    {
      const { p, c, errors } = await ouvre(b, "enseignants-test.html?teacher=1");
      A.match(await p.locator("#exploPanel h2").textContent(), /Les Explorateurs/);
      const texte = await p.locator("#exploBox").innerText();
      A.match(texte, /Essayer le jeu/); A.match(texte, /Paris/); A.match(texte, /Proposée à tous les élèves/); A.match(texte, /OpenStreetMap contributors/);
      A.ok(!/Photographe/.test(texte), "pas de mode Photographe pour un enseignant"); A.ok(!/Ville des essais/.test(texte), "la carte d’essai n’est pas proposée");
      A.equal(await p.locator("#exploBox input[type=checkbox]").count(), 0); A.equal(await p.locator("#exploBox .explo-map").count(), 1);
      A.equal(await reglage(p), null, "ouvrir le panneau n’enregistre rien"); A.deepEqual(errors, []); await c.close();
      ok("enseignant : description, « Essayer », Paris pour tous ; ni carte de classe ni mode Photographe ; rien n’est enregistré");
    }
    /* 2. enseignant ordinaire, même si une carte de classe existe au registre : il ne la voit pas (premier lot = administrateur) */
    {
      const { p, c, errors } = await ouvre(b, "enseignants-test.html?teacher=1", REGISTRE);
      A.equal(await p.locator("#exploBox .explo-map").count(), 1); A.equal(await p.locator("#exploBox input[type=checkbox]").count(), 0); A.deepEqual(errors, []); await c.close();
      ok("enseignant : une carte de classe du registre ne lui est pas proposée");
    }
    /* 3. administrateur : une case par classe à lui, enregistrement automatique, relecture, retrait */
    {
      const { p, c, errors } = await ouvre(b, "enseignants-test.html", REGISTRE);
      A.match(await p.locator("#exploBox").innerText(), /Mode Photographe \(adulte\)/);
      A.deepEqual(await p.locator("#exploBox .explo-map strong").allTextContents(), ["🗼 Paris", "🏫 Quartier d’essai"]);
      const cases = p.locator('#exploBox input[data-explo-map="quartier-essai"]'), nb = await cases.count(); A.ok(nb >= 1, "au moins une classe");
      const miennes = await p.evaluate(() => [].map.call(document.querySelectorAll("#exploBox input[data-explo-class]"), x => x.dataset.exploClass));
      A.equal(await cases.first().isChecked(), false); await cases.first().check();
      await p.waitForFunction(() => /Enregistré/.test(document.getElementById("exploSave").textContent));
      A.deepEqual(await reglage(p), { cartes: { "quartier-essai": { classes: [miennes[0]] } } });
      const autres = await p.evaluate(() => Object.keys(window.__auth.zooSettings.settings).filter(k => k !== "explo").length); A.ok(autres >= 1, "les autres réglages sont gardés");
      A.deepEqual(errors, []); await c.close();
      /* réglage déjà enregistré (avec une classe qui n’existe plus et une carte au nom mal formé) : relu, nettoyé, puis retiré */
      const q = await ouvre(b, "enseignants-test.html", REGISTRE, { thr: { s: 20, m: 15, t: 30 }, explo: { cartes: { "quartier-essai": { classes: [miennes[0], "classe-disparue"] }, "Pas Propre": { classes: ["x"] } } } });
      A.equal(await q.p.locator('#exploBox input[data-explo-map="quartier-essai"]').first().isChecked(), true, "case relue au chargement");
      await q.p.locator('#exploBox input[data-explo-map="quartier-essai"]').first().uncheck();
      await q.p.waitForFunction(() => /Enregistré/.test(document.getElementById("exploSave").textContent));
      const fin = await reglage(q.p); A.deepEqual(Object.keys(fin.cartes), ["quartier-essai"], "nom de carte mal formé écarté"); A.deepEqual(fin.cartes["quartier-essai"].classes, ["classe-disparue"], "seule la case décochée est retirée");
      A.deepEqual(q.errors, []); await q.c.close();
      ok("administrateur : " + nb + " classe(s) à cocher pour la carte de classe ; enregistré dans settings.explo, relu, retiré ; mode Photographe proposé");
    }
    console.log(n + " parties réussies");
  } finally { if (b) await b.close(); srv.kill(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
