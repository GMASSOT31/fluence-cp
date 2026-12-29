/* « Changer son parcours » depuis la fiche d’un élève : tout reste verrouillé sur cet élève (15/12/2026).
   Faux serveur et élèves fictifs uniquement :
   python3 tools/build_test_pages.py && node tools/test_parcours_eleve_verrouille.js
   Vérifie : pas de sélecteur de classe ni d’élève, écriture seulement pour l’élève (français et maths), Français ⇄ Maths garde l’élève,
   retour à la fiche puis réouverture, élève de GS, élève disparu (aucun repli sur la classe), entrée « Pilotage du parcours » de la classe intacte. */
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const path = require("node:path");
(async () => {
  const port = 8797, url = "http://127.0.0.1:" + port;
  const server = spawn("python3", ["-u", "-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")]);
  let browser;
  try {
    await require("./serveur_essai").pret(server, port);
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
    for (const vp of [{ width: 1300, height: 900 }, { width: 375, height: 667 }]) {
      const p = await browser.newPage({ viewport: vp, reducedMotion: "reduce" });
      const errors = []; p.on("pageerror", e => errors.push(e.message));
      await p.route("**/*", r => r.request().url().startsWith(url + "/") ? r.continue() : r.abort());
      await p.addInitScript(() => { localStorage.setItem("sb-test-auth-token", JSON.stringify({ access_token: "x" })); });
      await p.goto(url + "/enseignants-test.html?role=teacher&teacher=1&pedago=1&gs=1&deuxclasses=1");
      await p.locator('.teacher-nav [data-tab="pedagogie"]').evaluate(el => el.click());
      await p.locator(".pb-kid").first().waitFor();
      await p.waitForFunction(() => window.CalcTeacher && window.CalcTeacher.mountPath);
      const S = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__auth.zooSettings.settings || {})));
      const snap = s => JSON.stringify({ fr: (s.paths || {}).classes || {}, frs: (s.paths || {}).students || {}, gs: (s.paths || {}).gs || {}, ma: (s.calcPaths || {}).classes || {}, mas: (s.calcPaths || {}).students || {} });
      const lock = p.locator(".pb-lockpath");
      async function kid(name) { await p.locator(".pb-kid", { hasText: name }).first().click(); await p.locator(".pb-c1reg").waitFor(); }
      async function openSubject(label) {   /* fiche › « Changer son parcours » › français ou maths */
        await p.locator(".pb-c1big.b2").click();
        const pick = p.locator(".pb-c1pick button", { hasText: label });
        if (await pick.count()) await pick.click();
        await lock.waitFor();
      }
      async function noClassControls(where) {
        assert.equal(await p.locator(".pb-views:not(.pb-locktabs)").count(), 0, where + " : pas d’onglets de la classe");
        assert.equal(await p.locator("#pathKid:visible, #calcSettings .path-kidsel:not([aria-label='Palier à simuler']):visible").count(), 0, where + " : pas de sélecteur d’élève");
        assert.equal(await lock.locator(".path-chip", { hasText: /^Classe / }).count(), 0, where + " : pas de bouton de classe");
        assert.equal(await lock.locator("text=/toute la classe/i").count(), 0, where + " : pas de réglage pour toute la classe");
        assert.ok(await lock.locator(".pb-lvl").count() <= 1, where + " : un seul niveau, celui de l’élève");
        assert.equal(await lock.locator("text=Élèves avec un parcours à eux").count(), 0, where + " : pas de liste des autres élèves");
        assert.equal(await p.locator(".pb-select").isDisabled(), true, where + " : classe non modifiable");
        assert.equal(await p.locator(".pb-class-tools .class-more").filter({ visible: true }).count(), 0, where + " : pas d’actions de la classe (⋯)");
      }

      /* ---------- Français : Lucas (CP) ---------- */
      const s0 = await S();
      await kid("Lucas");
      await openSubject("Parcours français");
      await lock.locator(".path-who", { hasText: "Parcours de Lucas" }).waitFor();
      await noClassControls("français");
      const rm = lock.locator(".path-flow-remove").first(); const rmName = await rm.getAttribute("aria-label");
      await rm.click();
      await p.waitForFunction(() => { const s = window.__auth.zooSettings.settings; return s.paths && s.paths.students && s.paths.students.p0; });
      let s1 = await S();
      assert.deepEqual(Object.keys(s1.paths.students), ["p0"], "français : seul Lucas a un parcours à lui");
      assert.deepEqual(s1.paths.classes || {}, (s0.paths || {}).classes || {}, "français : parcours de la classe inchangé");
      console.log(vp.width + " · français : " + rmName + " pour Lucas seulement");

      /* ---------- Français → Maths → Français : toujours Lucas ---------- */
      await lock.locator("[data-subject=parcoursmath]").click();
      await lock.locator(".calc-flow").waitFor();
      await lock.locator(".path-who", { hasText: "Parcours de Lucas" }).waitFor();
      await noClassControls("maths");
      assert.equal(await lock.getByRole("button", { name: /^Régler/ }).count(), 0, "maths : pas de réglages communs depuis la fiche");
      await lock.getByRole("button", { name: "Retirer « Soustraction » du parcours" }).click();
      await p.waitForFunction(() => { const s = window.__auth.zooSettings.settings; return s.calcPaths && s.calcPaths.students && s.calcPaths.students.p0; });
      s1 = await S();
      assert.deepEqual(Object.keys(s1.calcPaths.students), ["p0"], "maths : seul Lucas a un parcours à lui");
      assert.deepEqual(s1.calcPaths.classes || {}, (s0.calcPaths || {}).classes || {}, "maths : parcours de la classe inchangé");
      assert.ok(!s1.calcPaths.students.p0.steps.includes("soustraction"));
      console.log(vp.width + " · maths : soustraction retirée pour Lucas seulement");
      await lock.locator("[data-subject=parcours]").click();
      await lock.locator(".path-who", { hasText: "Parcours de Lucas" }).waitFor();
      await lock.locator("[data-subject=parcoursmath]").click();
      await lock.locator("#calcSettings .path-who", { hasText: "Parcours de Lucas" }).waitFor();

      /* actualisation (retour sur la page) : toujours Lucas */
      await p.evaluate(() => window.ZooPeda.render());
      await lock.locator(".path-who", { hasText: "Parcours de Lucas" }).waitFor();

      /* ---------- retour à la fiche puis réouverture ---------- */
      await p.locator(".pb-lockbar .pb-fback", { hasText: "Fiche de Lucas" }).click();
      await p.locator(".pb-c1reg").waitFor();
      assert.equal(await lock.count(), 0);
      await openSubject("Parcours français");
      await lock.locator(".path-who", { hasText: "Parcours de Lucas" }).waitFor();
      assert.match(await lock.locator(".path-who").innerText(), /un parcours à lui/);
      await p.locator(".pb-lockbar .pb-fback").click();
      await p.locator(".pb-c1reg").waitFor();
      await openSubject("Parcours maths");
      await lock.locator("#calcSettings .path-who", { hasText: "Parcours de Lucas" }).waitFor();
      await p.locator(".pb-lockbar .pb-fback").click();
      await p.locator(".pb-fback", { hasText: /Classe/ }).first().click();

      /* ---------- élève de GS (Alya) : Son parcours dans la fiche et parcours français verrouillé ---------- */
      await kid("Alya");
      await p.locator(".gsx-h", { hasText: "Son parcours" }).waitFor();
      await openSubject("Parcours français");   /* GS en lecture, CP en calcul */
      await lock.locator(".path-who", { hasText: "Parcours de Alya" }).waitFor();
      assert.match(await lock.innerText(), /Niveau de l’élève : GS/);
      await noClassControls("GS");
      await lock.locator(".path-flow-remove").first().click();
      await p.waitForFunction(() => { const g = (window.__auth.zooSettings.settings.paths || {}).gs; return g && g.students && g.students.p4; });
      const s2 = await S();
      assert.deepEqual(Object.keys(s2.paths.gs.students), ["p4"], "GS : seule Alya");
      assert.deepEqual(s2.paths.gs.classes || {}, ((s1.paths || {}).gs || {}).classes || {}, "GS : parcours GS de la classe inchangé");
      assert.deepEqual(s2.paths.students, s1.paths.students, "GS : parcours CP de Lucas inchangé");
      console.log(vp.width + " · GS : parcours d’Alya seulement");
      await lock.locator("[data-subject=parcoursmath]").click();
      await lock.locator("#calcSettings .path-who", { hasText: "Parcours de Alya" }).waitFor();
      await noClassControls("GS maths");
      await lock.locator("[data-subject=parcours]").click();
      await lock.locator(".path-who", { hasText: "Parcours de Alya" }).waitFor();
      assert.match(await lock.innerText(), /Niveau de l’élève : GS/);
      await p.locator(".pb-lockbar .pb-fback").click();
      await p.locator(".pb-fback", { hasText: /Classe/ }).first().click();

      /* ---------- élève disparu pendant qu’on est dans son parcours : rien à modifier, aucun repli sur la classe ---------- */
      await kid("Jade");
      await openSubject("Parcours français");
      await lock.locator(".path-who", { hasText: "Parcours de Jade" }).waitFor();
      const before = snap(await S());
      await p.evaluate(() => { const C = window.ZooPedaCtx(); const st = C.allStudents.find(x => x.id === "p8"); st.ghosted_at = new Date().toISOString(); window.ZooPeda.render(); });
      await lock.locator(".pb-lockmsg, .msg.err").first().waitFor();
      assert.equal(await lock.locator(".path-flow-remove, .path-who, #pathKid").count(), 0, "élève disparu : aucun éditeur, ni classe ni élève");
      /* même si l’éditeur français est rendu à nouveau (réglages relus), il ne retombe pas sur la classe */
      assert.equal(await p.locator("#pathPanel .path-flow-remove:visible").count(), 0);
      assert.equal(snap(await S()), before, "élève disparu : rien d’écrit");
      await p.evaluate(() => { const C = window.ZooPedaCtx(); delete C.allStudents.find(x => x.id === "p8").ghosted_at; });
      await p.locator(".pb-lockbar .pb-fback").click();

      /* ---------- deuxième classe : rien n’a changé ---------- */
      const sF = await S();
      assert.equal(((sF.paths || {}).classes || {}).c3, undefined); assert.equal(((sF.calcPaths || {}).classes || {}).c3, undefined);
      assert.equal(((sF.paths || {}).classes || {}).c1, ((s0.paths || {}).classes || {}).c1);

      /* ---------- entrée classe « Pilotage du parcours FRANÇAIS / MATH » : gestion de classe inchangée ---------- */
      if (await p.locator(".pb-fback", { hasText: /Classe/ }).count()) await p.locator(".pb-fback", { hasText: /Classe/ }).first().click();
      await p.locator(".pb-view", { hasText: "Pilotage du parcours FRANÇAIS" }).click();
      await p.locator("#pathPanel .path-chip", { hasText: "Classe cpE" }).waitFor();
      assert.equal(await p.locator("#pathKid").count(), 1, "entrée classe : sélecteur d’élève présent");
      assert.equal(await p.locator("#pathPanel .path-who").count(), 0, "entrée classe : réglage de la classe, pas de Lucas");
      assert.equal(await p.locator(".pb-select").isDisabled(), false);
      await p.locator("#pathPanel .path-flow-remove").first().click();
      await p.waitForFunction(() => { const s = window.__auth.zooSettings.settings; return s.paths && s.paths.classes && s.paths.classes.c1; });
      await p.locator("#pathPanel .path-chip", { hasText: "Classe cpF" }).click();
      await p.locator("#pathPanel .path-chip[aria-pressed=true]", { hasText: "Classe cpF" }).waitFor();
      await p.locator(".pb-view", { hasText: "Pilotage du parcours MATH" }).click();
      await p.locator("#calcSettings .path-chip", { hasText: "Classe cpE" }).waitFor();
      assert.equal(await p.locator("#calcSettings .path-who").count(), 0, "entrée classe maths : réglage de la classe");
      await p.locator("#calcSettings").getByRole("button", { name: "Retirer « Soustraction » du parcours" }).click();
      await p.waitForFunction(() => { const s = window.__auth.zooSettings.settings; return s.calcPaths && s.calcPaths.classes && s.calcPaths.classes.c1; });
      console.log(vp.width + " · entrée classe : français et maths réglés pour la classe");
      if (vp.width === 375) assert(await p.evaluate(() => document.documentElement.scrollWidth <= 380), "pas de débordement horizontal");
      assert.deepEqual(errors, [], "aucune erreur de page");
      await p.close();
    }
    console.log("OK : parcours individuel verrouillé sur l’élève");
  } finally { if (browser) await browser.close(); server.kill(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
