/* « Niveau du parcours » dans la fiche d’un élève (Ma classe › Pilotage en direct › fiche) : français (GS / CP) et maths (GS / CP / CE1).
   Faux serveur et élèves fictifs uniquement :
   python3 tools/build_test_pages.py && node tools/test_niveau_parcours_fiche.js
   Vérifie : Lucas (CP) passe en maths CE1 seulement puis « Son parcours » maths montre les tables et s’enregistre pour lui seul ;
   Jade (CP) passe en français GS seulement ; l’autre matière, les autres élèves, la classe, les progrès et les parcours gardés ;
   pas de CE1 en français ; changement d’onglet Français ⇄ Maths ; rechargement ; aucun réglage « toute la classe » ; téléphone 375 px. */
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const path = require("node:path");
(async () => {
  const port = 8799, url = "http://127.0.0.1:" + port;
  const server = spawn("python3", ["-u", "-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")]);
  let browser;
  try {
    await require("./serveur_essai").pret(server, port);
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
    for (const vp of [{ width: 1300, height: 900 }, { width: 375, height: 667 }]) {
      const ctx = await browser.newContext({ viewport: vp, reducedMotion: "reduce" });
      const p = await ctx.newPage();
      const errors = []; p.on("pageerror", e => errors.push(e.message));
      await p.route("**/*", r => r.request().url().startsWith(url + "/") ? r.continue() : r.abort());
      /* réglages enregistrés gardés d’un rechargement à l’autre (sessionStorage du faux serveur) */
      await p.addInitScript(() => { localStorage.setItem("sb-test-auth-token", JSON.stringify({ access_token: "x" })); window.__carteFixture = { gs: [], progress: {} }; });
      const S = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__auth.zooSettings.settings || {})));
      const PROG = () => p.evaluate(() => JSON.stringify(window.__auth.progress || window.__auth.students));
      const fiche = async name => {
        await p.locator(".pb-kid", { hasText: name }).first().click();
        await p.locator(".pb-c1reg").waitFor();
        await p.locator('.pb-lvl[data-dom="lecture"]').waitFor();
      };
      const open = async () => {
        await p.goto(url + "/enseignants-test.html?role=teacher&teacher=1&pedago=1&gs=1&deuxclasses=1");
        await p.locator('.teacher-nav [data-tab="pedagogie"]').evaluate(el => el.click());
        await p.locator(".pb-kid").first().waitFor();
        await p.waitForFunction(() => window.CalcTeacher && window.CalcTeacher.mountPath);
      };
      const on = dom => p.locator('.pb-lvl[data-dom="' + dom + '"] .pb-lvl-b.on').first().innerText();
      async function noClassControls(where) {
        assert.equal(await p.locator("text=/toute la classe/i").filter({ visible: true }).count(), 0, where + " : aucun réglage « toute la classe »");
        assert.equal(await p.locator(".pb-track2").filter({ visible: true }).count(), 0, where + " : pas de l’ancien choix groupé");
      }
      await open();
      const s0 = await S(), prog0 = await PROG();
      const keep = s => JSON.stringify({ fr: (s.paths || {}).classes || {}, gs: (s.paths || {}).gs || {}, ma: (s.calcPaths || {}).classes || {}, ce1: s.ce1 || null });

      /* ---------- Lucas : maths CE1 seulement ---------- */
      await fiche("Lucas");
      assert.deepEqual(await p.locator('.pb-lvl[data-dom="lecture"] .pb-lvl-b').allInnerTexts(), ["GS", "CP"], "français : pas de CE1 inventé");
      assert.deepEqual(await p.locator('.pb-lvl[data-dom="calcul"] .pb-lvl-b').allInnerTexts(), ["GS", "CP", "CE1"], "maths : GS, CP, CE1");
      assert.match(await p.locator('.pb-lvl[data-dom="lecture"]').innerText(), /Niveau du parcours/);
      assert.equal(await on("lecture"), "CP"); assert.equal(await on("calcul"), "CP");
      await noClassControls("fiche de Lucas");
      if (vp.width < 600) {   /* téléphone : rien ne déborde, boutons assez grands pour le doigt */
        const box = await p.locator('.pb-lvl[data-dom="calcul"]').boundingBox(), bt = await p.locator('.pb-lvl[data-dom="calcul"] .pb-lvl-b').first().boundingBox();
        assert.ok(box.x >= 0 && box.x + box.width <= vp.width + 1, "375 px : le choix tient dans l’écran");
        assert.ok(bt.height >= 36 && bt.width >= 44, "375 px : boutons d’au moins 44 × 36 px");
      }
      await p.locator('.pb-lvl[data-dom="calcul"] [data-level="ce1"]').click();
      await p.waitForFunction(() => { const t = window.__auth.zooSettings.settings.tracks; return t && t.p0 && t.p0.calcul === "ce1"; });
      await p.locator('.pb-lvl[data-dom="calcul"] .pb-lvl-b.on', { hasText: "CE1" }).waitFor();
      let s1 = await S();
      assert.deepEqual(s1.tracks.p0, { calcul: "ce1" }, "Lucas : maths CE1, français toujours CP");
      assert.deepEqual(s1.tracks.p4, (s0.tracks || {}).p4, "Alya : niveau inchangé");
      assert.equal(Object.keys(s1.tracks).sort().join(), "p0,p4", "aucun autre élève touché");
      assert.equal(keep(s1), keep(s0), "parcours de la classe et réglages CE1 gardés");
      assert.match(await p.locator(".pb-dmsg").innerText(), /maths de Lucas : CE1/);
      assert.equal(await on("lecture"), "CP", "le français reste en CP");
      /* Son parcours › maths : niveau CE1 et ses tables, pour Lucas seulement */
      await p.locator(".pb-c1big.b2").click();
      await p.locator(".pb-c1pick button", { hasText: "Parcours maths" }).click();
      const lock = p.locator(".pb-lockpath"); await lock.waitFor();
      await lock.locator("text=Niveau de l’élève : CE1").waitFor();
      assert.equal(await lock.locator('.pb-lvl[data-dom="calcul"] .pb-lvl-b.on').innerText(), "CE1", "parcours maths : niveau visible");
      assert.ok(await lock.locator("text=/table de 3/").count() > 0, "parcours maths : les tables du CE1 sont proposées");
      await noClassControls("parcours maths de Lucas");
      await lock.locator('[aria-label^="Retirer « Écouter »"]').click();   /* garder seulement les tables dans sa boucle */
      await p.waitForFunction(() => { const c = window.__auth.zooSettings.settings.calcPaths; return c && c.students && c.students.p0; });
      let s2 = await S();
      assert.deepEqual(Object.keys(s2.calcPaths.students), ["p0"], "parcours maths enregistré pour Lucas seul");
      assert.ok(JSON.stringify(s2.calcPaths.students.p0).indexOf("mult") >= 0, "les tables sont dans son parcours");
      assert.equal(keep(s2), keep(s0), "classe intacte après le choix des tables");
      assert.deepEqual(s2.tracks.p0, { calcul: "ce1" });
      /* Français ⇄ Maths : même élève, chaque matière son niveau */
      await lock.locator('[data-subject="parcours"]').click();
      await lock.locator('.pb-lvl[data-dom="lecture"]').waitFor();
      assert.equal(await lock.locator('.pb-lvl[data-dom="lecture"] .pb-lvl-b.on').innerText(), "CP");
      assert.equal(await lock.locator('.pb-lvl[data-dom="lecture"] .pb-lvl-b').count(), 2, "onglet français : GS et CP seulement");
      await lock.locator('[data-subject="parcoursmath"]').click();
      await lock.locator("text=Niveau de l’élève : CE1").waitFor();
      console.log(vp.width + " · Lucas : maths CE1, tables choisies dans Son parcours, français en CP");

      /* ---------- Jade : français GS seulement (depuis l’onglet du parcours verrouillé) ---------- */
      await lock.locator(".pb-fback").click();
      await p.locator(".pb-fback", { hasText: "Classe" }).click();
      await fiche("Jade");
      await p.locator('.pb-lvl[data-dom="lecture"] [data-level="gs"]').click();
      await p.waitForFunction(() => { const t = window.__auth.zooSettings.settings.tracks; return t && t.p8 && t.p8.lecture === "gs"; });
      await p.locator('.pb-lvl[data-dom="lecture"] .pb-lvl-b.on', { hasText: "GS" }).waitFor();
      let s3 = await S();
      assert.deepEqual(s3.tracks.p8, { lecture: "gs" }, "Jade : français GS, maths toujours CP");
      assert.deepEqual(s3.tracks.p0, { calcul: "ce1" }, "Lucas inchangé");
      assert.equal(await on("calcul"), "CP", "les maths de Jade restent en CP");
      assert.equal(keep(s3), keep(s0), "classe intacte");
      await p.locator(".pb-c1big.b2").click();
      await p.locator(".pb-c1pick button", { hasText: "Parcours français" }).click();
      await lock.waitFor();
      assert.equal(await lock.locator('.pb-lvl[data-dom="lecture"] .pb-lvl-b.on').innerText(), "GS", "onglet français : GS");
      await lock.locator('[data-subject="parcoursmath"]').click();
      await lock.locator('.pb-lvl[data-dom="calcul"]').waitFor();
      assert.equal(await lock.locator('.pb-lvl[data-dom="calcul"] .pb-lvl-b.on').innerText(), "CP", "onglet maths : CP");
      await noClassControls("parcours de Jade");
      console.log(vp.width + " · Jade : français GS, maths CP, onglets Français ⇄ Maths");

      assert.equal(await PROG(), prog0, "progrès des élèves non touchés (le faux serveur refait ses dates au rechargement)");
      /* ---------- rechargement : tout est gardé ---------- */
      await p.waitForTimeout(800);
      await open();
      await fiche("Lucas");
      assert.equal(await on("calcul"), "CE1"); assert.equal(await on("lecture"), "CP");
      await p.locator(".pb-fback", { hasText: "Classe" }).click();
      await fiche("Jade");
      assert.equal(await on("lecture"), "GS"); assert.equal(await on("calcul"), "CP");
      await p.locator(".pb-fback", { hasText: "Classe" }).click();
      const s4 = await S();
      assert.deepEqual(s4.tracks, { p4: (s0.tracks || {}).p4, p0: { calcul: "ce1" }, p8: { lecture: "gs" } }, "après rechargement : niveaux gardés, rien d’autre");
      assert.equal(keep(s4), keep(s0));
      assert.deepEqual(errors, [], "aucune erreur JavaScript");
      console.log(vp.width + " · rechargement : niveaux gardés, classe intacte");
      await ctx.close();
    }
    console.log("OK test_niveau_parcours_fiche");
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
})().catch(e => { console.error(e); process.exit(1); });
