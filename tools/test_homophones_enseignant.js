/* « Je distingue les homophones » : côté enseignant (27/12/2026). Faux serveurs locaux, comptes fictifs, aucune écriture réelle.
   T1  Catalogue › Index › Français › Orthographe : la ligne, son icône « A + coche », ▶ et ⚙, pas de mention « À venir »
   T2  ▶ Essayer : choix d’une famille, le vrai écran s’ouvre en aperçu (astuce du Zoo), rien n’est enregistré
   T3  ⚙ : page de réglage ; 19 familles ; désactiver, déplacer : enregistré dans les réglages généraux
   T4  contenu d’une famille : phrase invalide ou en double refusée (message, rien d’enregistré, saisie gardée), modification, ajout, suppression, rétablir
   T5  réglages d’une classe puis d’un élève : ne changent pas les réglages généraux ; « Revenir aux réglages… » les efface
   T6  série et réussite : questions, seuil, séries, révisions, récompense (bornes respectées)
   T7  mode Simple : six niveaux ; « Apprendre les homophones » du CE1 au CM2, pas en GS ni au CP ; seul au CE2, sans parcours de lecture
   T8  fiche › Insérer un exercice : « Je distingue les homophones » sur une famille ; parcours : activité proposée dans la boucle
   T8b parcours de la classe : l’activité s’ajoute à la boucle par le « + » et s’enregistre
   T9  fiche : « Suivi des homophones », 19 familles, diagnostic, séries, état, échéance, filtres
   T10 téléphone 375 × 667 : page de réglage sans défilement horizontal, cibles de 44 px
   Lancer : python3 tools/build_test_pages.py && node tools/test_homophones_enseignant.js   (CAPTURES=dossier pour les images) */
const { chromium } = require("playwright"), { spawn } = require("child_process"), path = require("path"), fs = require("fs"), A = require("assert");
const port = 8887, base = "http://127.0.0.1:" + port + "/", sleep = ms => new Promise(r => setTimeout(r, ms));
const SHOTS = process.env.CAPTURES || "";
let n = 0, bad = 0;

(async () => {
  const srv = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")], { stdio: "ignore" });
  await sleep(800);
  const b = await chromium.launch();
  async function teacher(w, h, query) {
    const ctx = await b.newContext({ viewport: { width: w || 1280, height: h || 900 }, reducedMotion: "reduce", hasTouch: !!w && w < 600 });
    const p = await ctx.newPage(); p.setDefaultTimeout(12000); p.errors = [];
    p.on("pageerror", e => p.errors.push(e.message));
    await ctx.route("**/*", r => r.request().url().startsWith(base) ? r.continue() : r.abort());
    await ctx.addInitScript(() => { window.speechSynthesis = undefined; window.__homoFast = 1; if (window.top !== window) return; try { localStorage.setItem("sb-test-auth-token", JSON.stringify({ access_token: "x" })); } catch (e) {} });
    await p.goto(base + "enseignants-test.html?teacher=1&pedago=1" + (query || ""));
    await p.locator('.teacher-nav [data-tab="pedagogie"]').waitFor({ state: "visible" }); await sleep(700);
    p.homo = () => p.evaluate(() => { const s = window.__auth.zooSettings && window.__auth.zooSettings.settings; return s && s.homo ? JSON.parse(JSON.stringify(s.homo)) : null; });
    p.saved = async () => { await p.waitForFunction(() => /Enregistré/.test((document.querySelector("[data-hmt-status]") || {}).textContent || "")); await sleep(60); };
    p.index = async () => { await p.locator('.teacher-nav [data-tab="reglages"]').click(); await sleep(400); await p.locator("#pedaCatalogue button", { hasText: "Index des activités" }).click(); await sleep(400); };
    p.row = () => p.locator('#pedaCatalogue .cat-row[data-cat-act="ort.homophones"]');
    p.gear = async () => { await p.index(); await p.row().locator("[data-cat-ix-gear]").click(); await p.locator(".hmt").waitFor(); await sleep(200); };
    p.shot = async name => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, name + ".png"), fullPage: true }); } };
    p.end = async () => { A.deepStrictEqual(p.errors, [], "aucune erreur de page"); await ctx.close(); };
    return p;
  }
  async function cas(id, label, fn) {
    try { await fn(); n++; console.log("  ✓ " + id + " " + label); }
    catch (e) { bad++; console.log("  ✗ " + id + " " + label + "\n      " + (e && e.message || e)); }
  }
  const setField = async (p, sel, v) => { const f = p.locator(sel); await f.fill(String(v)); await f.blur(); };   /* quitter le champ = l’événement « change » du navigateur */

  try {
    await cas("T1", "index : Français › Orthographe, icône, ▶ et ⚙, pas de mention « À venir »", async () => {
      const p = await teacher(); await p.index();
      A.strictEqual(await p.row().count(), 1, "une seule ligne");
      const r = await p.row().evaluate(row => ({ title: row.querySelector("strong").textContent, tag: !!row.querySelector("[data-cat-status]"), tr: !!row.querySelector("[data-cat-ix-try]"), gear: !!row.querySelector("[data-cat-ix-gear]"),
        desc: (row.querySelector("[data-cat-ix-desc]") || {}).textContent || "", off: row.querySelectorAll("[data-cat-ix-off]").length }));
      A.strictEqual(r.title, "Je distingue les homophones"); A.ok(!r.tag, "pas de mention « À venir »"); A.ok(r.tr && r.gear, "▶ Essayer et ⚙ Réglages"); A.ok(/phrase à trou/.test(r.desc), "phrase d’explication"); A.strictEqual(r.off, 0, "aucune commande refusée");
      await p.locator("#pedaCatalogue .cat-index-filters button", { hasText: "Français" }).click(); await sleep(200);
      const dom = p.locator('#pedaCatalogue [data-cat-domain-filter="orthographe"]');
      A.strictEqual((await dom.innerText()).trim(), "Orthographe", "sous-catégorie Orthographe");
      A.strictEqual(await dom.locator("svg path").getAttribute("d"), "M3 13l4-9 4 9m-6-3h4m4 5 3 3 5-6", "icône « A + coche »");
      await dom.click(); await sleep(200);
      const block = p.locator('#pedaCatalogue [data-cat-domain-block="orthographe"]');
      A.strictEqual(await block.locator(".cat-row").count(), 1, "l’activité est rangée dans Orthographe");
      A.strictEqual(await p.locator("#pedaCatalogue [data-cat-domain-block]").count(), 1, "le filtre ne montre que l’Orthographe");
      const box = await block.locator('.cat-domain-title [data-cat-icon="orthographe"]').boundingBox();
      A.ok(Math.round(box.width) === 30 && Math.round(box.height) === 30, "carré de 30 px : " + box.width + " × " + box.height);
      await p.shot("enseignant-index");
      A.strictEqual(await p.evaluate(() => ZooCatalogueRegistre.lecTitle("homo")), "Je distingue les homophones", "même titre dans les parcours");
      await p.end();
    });

    await cas("T2", "▶ Essayer : le vrai écran en aperçu, rien d’enregistré", async () => {
      const p = await teacher(); await p.index();
      const before = await p.evaluate(() => JSON.stringify(window.__auth.zooSettings || null));
      await p.row().locator("[data-cat-ix-try]").click();
      const dlg = p.locator("dialog.cat-dialog"); await dlg.waitFor();
      const opts = await dlg.locator("select option").allInnerTexts();
      A.strictEqual(opts.length, 19, "19 familles au choix"); A.strictEqual(opts[0], "et / est");
      await dlg.locator("select").selectOption("ou-ou");
      await dlg.locator("button", { hasText: /Essayer|Ouvrir|▶/ }).last().click();
      const fr = p.frameLocator("dialog.exercise-preview iframe");
      await fr.locator("#homo-body .hm-tip").waitFor();
      const t = await fr.locator("#homo-body").innerText();
      A.ok(/L’astuce du Zoo/.test(t) && /ou \/ où/.test(t), "astuce de la famille choisie : " + t.slice(0, 80));
      await fr.locator("#homo-body .go-next").click({ force: true });
      await fr.locator("#homo-body .hm-tile").first().waitFor();
      A.ok(/Question 1 sur 10/.test(await fr.locator("#homo-body").innerText()), "série de 10 questions");
      A.strictEqual(await fr.locator("#hm-hearsent").innerText(), "🔊 Écouter la phrase", "la phrase s’écoute aussi dans l’aperçu");
      await fr.locator("#hm-hearsent").click({ force: true }); await sleep(150);
      A.strictEqual(await fr.locator("#homo-body .hm-tile:not([disabled])").count(), 2, "écouter ne répond pas à la place de l’enseignant");
      if (SHOTS) await p.locator("dialog.exercise-preview").screenshot({ path: path.join(SHOTS, "enseignant-apercu-ecouter.png") });
      /* une série entière gagnée dans l’aperçu : ni pièce, ni roue, rien d’écrit (ni sur l’appareil, ni dans les réglages) */
      const f = p.frames().find(x => /apercu=1/.test(x.url()));
      A.ok(f, "cadre de l’aperçu");
      const store = () => f.evaluate(() => JSON.stringify([Object.keys(localStorage).sort().map(k => k + "=" + String(localStorage.getItem(k)).length), Object.keys(sessionStorage).sort()]));
      const s0 = await store();
      await f.evaluate(() => { window.__homoFast = 1; });
      for (let i = 0; i < 10; i++) {
        await f.waitForFunction(k => { const R = window.ZooHomoJeu.state; return R && R.Q && R.run.r.length === k && !R.lock && document.querySelector("#homo-body .hm-tile:not([disabled])"); }, i);
        await f.evaluate(() => { const R = window.ZooHomoJeu.state; document.querySelector('#homo-body .hm-tile[data-a="' + R.Q.it.a + '"]').click(); });
      }
      await f.waitForFunction(() => /10 sur 10/.test(document.querySelector("#homo-body").innerText));
      const fin = await fr.locator("#homo-body").innerText();
      A.ok(/Bravo/.test(fin) && !/pièce|roue|🎡|🪙/i.test(fin), "série gagnée dans l’aperçu : aucune récompense annoncée : " + fin.replace(/\s+/g, " ").slice(0, 160));
      A.strictEqual(await f.evaluate(() => document.querySelector("#wheel-overlay:not([hidden]), .wheel-modal:not([hidden])") ? 1 : 0), 0, "pas de roue dans l’aperçu");
      A.strictEqual(await store(), s0, "rien d’écrit sur l’appareil par l’aperçu");
      A.strictEqual(await p.evaluate(() => JSON.stringify(window.__auth.zooSettings || null)), before, "aucun réglage enregistré par l’aperçu");
      await p.end();
    });

    await cas("T3", "⚙ : 19 familles, désactiver et déplacer, enregistré dans les réglages généraux", async () => {
      const p = await teacher(); await p.gear();
      A.ok(/Catalogue › Index › Français › Orthographe/.test(await p.locator("#pedaCatalogue .cat-crumbs").innerText()), "fil d’Ariane");
      A.strictEqual(await p.locator("#pedaCatalogue h2").first().innerText(), "Je distingue les homophones");
      A.strictEqual(await p.locator(".hmt-fam").count(), 19, "19 familles");
      A.deepStrictEqual(await p.locator(".hmt-h").allInnerTexts(), ["Familles et ordre du parcours", "Contenu : et / est", "Série et réussite"]);
      A.strictEqual(await p.locator("[data-hmt-active]").getAttribute("data-hmt-active"), "19");
      A.strictEqual(await p.homo(), null, "rien d’enregistré avant un changement");
      await p.locator('.hmt-fam[data-hmt-fam="son-sont"] input[type=checkbox]').uncheck(); await p.saved();
      A.deepStrictEqual((await p.homo()).gen.off, { "son-sont": 1 }, "famille désactivée");
      A.strictEqual(await p.locator("[data-hmt-active]").getAttribute("data-hmt-active"), "18");
      await p.locator('[data-hmt-down="et-est"]').click(); await p.saved();
      let h = await p.homo();
      A.deepStrictEqual(h.gen.order.slice(0, 3), ["son-sont", "et-est", "a-a"], "ordre enregistré"); A.strictEqual(h.gen.order.length, 19);
      A.strictEqual(await p.locator(".hmt-fam").first().getAttribute("data-hmt-fam"), "son-sont");
      await p.locator('[data-hmt-up="et-est"]').click(); await p.saved();
      await p.locator('.hmt-fam[data-hmt-fam="son-sont"] input[type=checkbox]').check(); await p.saved();
      A.strictEqual(await p.homo(), null, "revenu aux valeurs du Zoo : plus rien d’enregistré");
      await p.shot("enseignant-reglage");
      await p.end();
    });

    await cas("T4", "contenu : phrase invalide refusée, modification, ajout, suppression, rétablir", async () => {
      const p = await teacher(); await p.gear();
      await p.locator('[data-hmt-edit="ou-ou"]').click(); await sleep(150);
      A.strictEqual((await p.locator(".hmt-h").allInnerTexts())[1], "Contenu : ou / où");
      A.strictEqual(await p.locator(".hmt-item").count(), 24, "24 phrases du Zoo");
      const first = p.locator(".hmt-item").first(), id = await first.getAttribute("data-hmt-item"), old = await first.locator("input").inputValue();
      await setField(p, '.hmt-item[data-hmt-item="' + id + '"] input', "Tu veux une pomme une poire ?"); await sleep(150);
      A.ok(/deux tirets bas/.test(await first.locator(".hmt-err").innerText()), "message : il manque le trou");
      A.strictEqual(await first.locator("input").inputValue(), "Tu veux une pomme une poire ?", "la saisie reste à l’écran");
      A.strictEqual(await p.homo(), null, "une phrase invalide n’est pas enregistrée");
      const second = await p.locator(".hmt-item").nth(1).locator("input").inputValue();
      await setField(p, '.hmt-item[data-hmt-item="' + id + '"] input', second); await sleep(150);
      A.ok(/déjà dans la famille/.test(await first.locator(".hmt-err").innerText()), "une phrase en double est refusée");
      A.strictEqual(await p.homo(), null, "le doublon n’est pas enregistré");
      await setField(p, '.hmt-item[data-hmt-item="' + id + '"] input', "Tu veux un thé __ un café ?"); await p.saved();
      let h = await p.homo();
      A.deepStrictEqual(h.gen.items["ou-ou"].edit[id], ["Tu veux un thé __ un café ?", 0], "phrase modifiée, bonne réponse gardée");
      A.ok(/→ Tu veux un thé ou un café \?/.test(await first.locator(".hmt-prev").innerText()), "aperçu de la phrase complétée");
      await p.locator("[data-hmt-add]").click(); await sleep(100);
      const draft = p.locator('.hmt-item[data-hmt-item="nouveau"]');
      await setField(p, '.hmt-item[data-hmt-item="nouveau"] input', "Dis-moi __ tu ranges tes billes."); await sleep(100);
      A.ok(/bonne réponse/i.test(await draft.locator(".hmt-err").innerText()), "il faut choisir la bonne réponse");
      A.strictEqual((await p.homo()).gen.items["ou-ou"].add, undefined, "pas encore enregistrée");
      await draft.locator("select").selectOption("1"); await p.saved();
      h = await p.homo();
      A.strictEqual(h.gen.items["ou-ou"].add.length, 1); A.deepStrictEqual(h.gen.items["ou-ou"].add[0].slice(1), ["Dis-moi __ tu ranges tes billes.", 1], "phrase ajoutée avec sa réponse");
      A.strictEqual(await p.locator(".hmt-item").count(), 25);
      await p.locator(".hmt-item").nth(3).locator(".hmt-del").click(); await p.saved();
      h = await p.homo();
      A.strictEqual(h.gen.items["ou-ou"].drop.length, 1, "phrase supprimée"); A.strictEqual(await p.locator(".hmt-item").count(), 24);
      A.ok(/24 phrases/.test(await p.locator("[data-hmt-sum]").innerText()), "compte à jour");
      await p.shot("enseignant-contenu");
      await p.locator('[data-hmt-ask="items"]').click(); await p.locator('[data-hmt-yes="items"]').click(); await p.saved();
      A.strictEqual(await p.homo(), null, "phrases du Zoo rétablies");
      A.strictEqual(await p.locator(".hmt-item").first().locator("input").inputValue(), old, "la phrase d’origine est revenue");
      /* banque trop petite : signalée, sans perte */
      for (let i = 0; i < 21; i++) { await p.locator(".hmt-item").first().locator(".hmt-del").click(); await sleep(40); }
      await p.saved();
      A.ok(/il faut au moins 4 phrases/.test(await p.locator("[data-hmt-sum]").innerText()), "banque trop petite signalée");
      A.ok(/il en faut 4/.test(await p.locator('.hmt-fam[data-hmt-fam="ou-ou"] .hmt-bank').innerText()), "signalée aussi dans la liste");
      await p.locator('[data-hmt-ask="items"]').click(); await p.locator('[data-hmt-yes="items"]').click(); await p.saved();
      A.strictEqual(await p.locator(".hmt-item").count(), 24, "tout est revenu");
      await p.end();
    });

    await cas("T5", "réglages d’une classe et d’un élève, sans toucher aux réglages généraux", async () => {
      const p = await teacher(); await p.gear();
      const ids = await p.evaluate(() => { const o = [...document.querySelectorAll("[data-hmt-scope] option")].map(x => x.value); return { cls: o.filter(v => /^class:/.test(v))[0], kid: o.filter(v => /^student:/.test(v))[0] }; });
      A.ok(ids.cls && ids.kid, "une classe et un élève au choix");
      await p.locator("[data-hmt-scope]").selectOption(ids.cls); await sleep(150);
      A.strictEqual(await p.locator("[data-hmt-scope-note]").getAttribute("data-hmt-scope-note"), "herite");
      await setField(p, '[data-hmt-num="n"]', 8); await p.saved();
      await p.locator('.hmt-fam[data-hmt-fam="quand-quant"] input[type=checkbox]').uncheck(); await p.saved();
      let h = await p.homo(), cid = ids.cls.split(":")[1], sid = ids.kid.split(":")[1];
      A.deepStrictEqual(h.gen, {}, "réglages généraux intacts"); A.strictEqual(h.classes[cid].n, 8); A.deepStrictEqual(h.classes[cid].off, { "quand-quant": 1 });
      A.strictEqual(await p.locator("[data-hmt-scope-note]").getAttribute("data-hmt-scope-note"), "own");
      await p.locator("[data-hmt-scope]").selectOption(ids.kid); await sleep(150);
      A.strictEqual(await p.locator('[data-hmt-num="n"]').inputValue(), "8", "l’élève suit sa classe");
      await setField(p, '[data-hmt-num="n"]', 6); await p.saved();
      h = await p.homo();
      A.strictEqual(h.students[sid].n, 6); A.strictEqual(h.classes[cid].n, 8, "la classe ne change pas");
      const eff = await p.evaluate(a => { const S = ZooHomo.scope(window.pedaHomo, a.cid, a.sid); return { n: S.n, off: Object.keys(S.off), other: ZooHomo.scope(window.pedaHomo, a.cid, "autre").n, gen: ZooHomo.scope(window.pedaHomo, null, null).n }; }, { cid, sid });
      A.deepStrictEqual(eff, { n: 6, off: ["quand-quant"], other: 8, gen: 10 }, "héritage élève › classe › général");
      await p.locator('[data-hmt-ask="level"]').click(); await p.locator('[data-hmt-yes="level"]').click(); await p.saved();
      h = await p.homo();
      A.strictEqual(h.students[sid], undefined, "réglages de l’élève effacés"); A.strictEqual(h.classes[cid].n, 8);
      await p.locator("[data-hmt-scope]").selectOption(ids.cls); await sleep(150);
      await p.locator('[data-hmt-ask="level"]').click(); await p.locator('[data-hmt-yes="level"]').click(); await p.saved();
      A.strictEqual(await p.homo(), null, "réglages de la classe effacés : plus rien d’enregistré");
      /* une phrase ajoutée pour tous, supprimée pour une seule classe : la classe revient aux phrases du Zoo, les autres gardent l’ajout */
      await p.locator("[data-hmt-scope]").selectOption("gen:"); await sleep(150);
      await p.locator('[data-hmt-edit="ou-ou"]').click(); await sleep(150);
      await p.locator("[data-hmt-add]").click(); await sleep(100);
      await setField(p, '.hmt-item[data-hmt-item="nouveau"] input', "Range ton cartable __ ton manteau."); await sleep(100);
      await p.locator('.hmt-item[data-hmt-item="nouveau"] select').selectOption("0"); await p.saved();
      A.strictEqual(await p.locator(".hmt-item").count(), 25);
      await p.locator("[data-hmt-scope]").selectOption(ids.cls); await sleep(150);
      if (!(await p.locator(".hmt-item").count())) { await p.locator('[data-hmt-edit="ou-ou"]').click(); await sleep(150); }
      A.strictEqual(await p.locator(".hmt-item").count(), 25, "la classe hérite de la phrase ajoutée");
      const mine = await p.locator(".hmt-item input[type=text], .hmt-item input:not([type])").evaluateAll(l => l.map(x => x.value).indexOf("Range ton cartable __ ton manteau."));
      A.ok(mine >= 0, "la phrase ajoutée est dans la liste de la classe");
      await p.locator(".hmt-item").nth(mine).locator(".hmt-del").click(); await p.saved();
      h = await p.homo();
      A.strictEqual(await p.locator(".hmt-item").count(), 24, "supprimée pour la classe");
      A.deepStrictEqual(h.classes[cid].items, { "ou-ou": {} }, "la classe garde « les phrases du Zoo »");
      A.strictEqual(h.gen.items["ou-ou"].add.length, 1, "le réglage général n’a pas bougé");
      await p.locator("[data-hmt-scope]").selectOption("gen:"); await sleep(150);
      if (!(await p.locator(".hmt-item").count())) { await p.locator('[data-hmt-edit="ou-ou"]').click(); await sleep(150); }
      A.strictEqual(await p.locator(".hmt-item").count(), 25, "les autres élèves gardent la phrase");
      await p.end();
    });

    await cas("T6", "série et réussite : valeurs enregistrées, bornes respectées", async () => {
      const p = await teacher(); await p.gear();
      await setField(p, '[data-hmt-num="n"]', 99); await p.saved();
      A.strictEqual(await p.locator('[data-hmt-num="n"]').inputValue(), "20", "20 questions au plus");
      await setField(p, '[data-hmt-num="pct"]', 90); await p.saved();
      await setField(p, '[data-hmt-num="series"]', 3); await p.saved();
      await setField(p, "[data-hmt-rev]", "2, 10, 30"); await p.saved();
      /* saisie illisible ou hors bornes : message, rien d’enregistré (les révisions ne sont pas effacées en silence) */
      for (const v of ["abc", "0", "3, 999"]) {
        await setField(p, "[data-hmt-rev]", v); await sleep(150);
        A.ok(/non enregistré/.test(await p.locator("[data-hmt-rev-err]").innerText()), "message pour « " + v + " »");
        A.deepStrictEqual((await p.homo()).gen.rev, [2, 10, 30], "révisions gardées après « " + v + " »");
      }
      await setField(p, "[data-hmt-rev]", "2, 10, 30"); await sleep(150);
      A.strictEqual(await p.locator("[data-hmt-rev-err]").innerText(), "", "message effacé");
      await p.locator("[data-hmt-reward]").uncheck(); await p.saved();
      const g = (await p.homo()).gen;
      A.deepStrictEqual({ n: g.n, pct: g.pct, series: g.series, rev: g.rev, reward: g.reward }, { n: 20, pct: 90, series: 3, rev: [2, 10, 30], reward: false });
      await p.shot("enseignant-serie");
      await p.locator('[data-hmt-ask="level"]').click(); await p.locator('[data-hmt-yes="level"]').click(); await p.saved();
      A.strictEqual(await p.homo(), null, "« Rétablir tous les réglages du Zoo »");
      A.strictEqual(await p.locator('[data-hmt-num="n"]').inputValue(), "10");
      await p.end();
    });

    await cas("T7", "mode Simple : six niveaux, homophones du CE1 au CM2, seuls au CE2", async () => {
      const p = await teacher();
      A.deepStrictEqual(await p.evaluate(() => ZooSimple.LEVELS.map(l => l.id)), ["gs", "cp", "ce1", "ce2", "cm1", "cm2"]);
      A.deepStrictEqual(await p.evaluate(() => ZooSimple.GOALS.filter(g => g.id === "homophones").map(g => [g.name, g.dom, g.levels.join()])[0]), ["Apprendre les homophones", "fr", "ce1,ce2,cm1,cm2"]);
      /* Les quatre apprentissages d’avant gardent exactement leurs niveaux et leur ordre : les homophones n’ouvrent rien d’autre au-delà du CE1.
         Un apprentissage de plus n’est toléré que s’il est nommé ici (AUTRES) : « faits » = « Apprendre des faits numériques » de la PR #635,
         avec ses propres essais (tools/test_faits_enseignant.js). Tout autre apprentissage inconnu, ou un niveau ajouté à l’un des quatre, fait échouer. */
      const AVANT = ["lettres:gs,cp,ce1", "lire:gs,cp,ce1", "nombres:gs,cp,ce1", "calcul:cp,ce1"], AUTRES = ["faits"];
      const goals = await p.evaluate(() => ZooSimple.GOALS.map(g => g.id + ":" + g.levels.join()));
      A.deepStrictEqual(goals.filter(g => AVANT.some(a => a.split(":")[0] === g.split(":")[0])), AVANT, "aucun autre contenu inventé pour le CE2, le CM1 ou le CM2");
      A.deepStrictEqual(goals.map(g => g.split(":")[0]).filter(id => id !== "homophones" && !AVANT.some(a => a.split(":")[0] === id) && AUTRES.indexOf(id) < 0), [], "apprentissage inconnu dans le mode Simple");
      A.strictEqual(goals.filter(g => g.split(":")[0] === "homophones").length, 1, "un seul apprentissage « homophones »");
      await p.locator('#modeSwitch [data-mode="simple"]').click(); await sleep(300);
      A.strictEqual(await p.locator("#simpleSpace .sm-table thead th", { hasText: "Homophones" }).count(), 0, "pas de colonne tant qu’aucun élève n’a les homophones");
      const first = p.locator("#simpleSpace .sm-table tbody tr").first(), nick = await first.locator(".sm-nick").innerText();
      await first.locator(".sm-name").click(); await p.locator(".sm-kid-more .sm-link").first().click();
      A.deepStrictEqual(await p.locator(".sm-level").evaluateAll(l => l.map(x => x.dataset.level)), ["gs", "cp", "ce1", "ce2", "cm1", "cm2"], "Quel niveau ? GS à CM2");
      await p.shot("simple-niveaux");
      for (const lv of ["gs", "cp"]) {
        await p.locator('.sm-level[data-level="' + lv + '"]').click();
        A.strictEqual(await p.locator('.sm-goal[data-goal="homophones"]').isDisabled(), true, "pas d’homophones en " + lv);
        A.ok(/À partir du CE1/.test(await p.locator('.sm-goal[data-goal="homophones"]').innerText()), "raison écrite");
        await p.locator("#simpleSpace .sm-back").click(); await sleep(150);
      }
      await p.locator('.sm-level[data-level="ce1"]').click();
      A.strictEqual(await p.locator('.sm-goal[data-goal="homophones"]').isDisabled(), false, "proposé au CE1");
      A.strictEqual(await p.locator('.sm-goal[data-goal="lire"]').isDisabled(), false, "avec les autres apprentissages du CE1");
      await p.locator("#simpleSpace .sm-back").click(); await sleep(150);
      await p.locator('.sm-level[data-level="ce2"]').click();
      A.strictEqual(await p.locator('.sm-goal[data-goal="lire"]').isDisabled(), true, "lecture du CP non proposée au CE2");
      A.ok(/Jusqu’au CE1/.test(await p.locator('.sm-goal[data-goal="lire"]').innerText()), "raison écrite");
      await p.locator('.sm-goal[data-goal="homophones"]').click();
      A.strictEqual(await p.locator('.sm-goal[data-goal="homophones"]').getAttribute("aria-pressed"), "true");
      await p.shot("simple-apprentissages");
      await p.locator(".sm-launch").click();
      await p.waitForFunction(() => { const s = window.__auth.zooSettings && window.__auth.zooSettings.settings; return s && s.simple && Object.keys(s.simple.goals).some(k => s.simple.goals[k].homophones); });
      const st = await p.evaluate(() => { const s = window.__auth.zooSettings.settings, k = Object.keys(s.simple.goals).filter(x => s.simple.goals[x].homophones)[0]; return { level: s.simple.level[k], goals: Object.keys(s.simple.goals[k]), track: (s.tracks || {})[k] || null, path: s.paths && s.paths.students && s.paths.students[k] || null }; });
      A.strictEqual(st.level, "ce2"); A.deepStrictEqual(st.goals, ["homophones"], "homophones seuls");
      A.ok(!st.path, "aucun parcours de lecture imposé");
      await sleep(400);
      void nick;
      await p.end();
    });

    await cas("T8", "exercice donné sur une famille ; activité proposée dans la boucle du parcours", async () => {
      const p = await teacher();
      await p.locator(".pb-kid").first().waitFor(); await sleep(2500);   /* la page d’essai se rafraîchit une fois juste après l’ouverture : on attend qu’elle soit stable */
      await p.locator(".pb-kid").first().click();
      await p.getByRole("button", { name: /Insérer un exercice/ }).first().click(); await sleep(400);
      { const fr = p.getByRole("button", { name: /Exercice de français/ }); if (await fr.count()) await fr.click(); }
      const tile = p.locator('.pb-assign .pb-tile[data-t="homo"]');
      A.ok(/Je distingue les homophones/.test(await tile.innerText()), "tuile de l’activité");
      await tile.click();
      const chips = await p.locator(".pb-assign .pb-chips .pb-chip").allInnerTexts();
      A.strictEqual(chips.length, 20, "« Le Zoo choisit » + 19 familles"); A.strictEqual(chips[0], "Le Zoo choisit");
      await p.locator(".pb-assign .pb-chips .pb-chip", { hasText: /^a \/ à$/ }).click();
      await p.locator(".pb-assign").getByRole("button", { name: /Ajouter en position/ }).click();
      await p.waitForFunction(() => { const s = (window.__auth.zooSettings || {}).settings; return s && s.assign && Object.values(s.assign).some(a => [].concat(a).some(x => x.type === "homo" && x.fam === "a-a")); });
      A.ok(/Je distingue les homophones · a \/ à/.test(await p.locator("body").innerText()), "exercice affiché dans la fiche");
      A.ok(await p.evaluate(() => ZooExo.PATH_EXTRA.indexOf("homo") >= 0 && ZooExo.pathClean(["homo", "read"]).join() === "homo,read"), "activité acceptée dans la boucle d’un parcours");
      await p.end();
    });

    await cas("T8b", "parcours de la classe : « + 📝 Je distingue les homophones » ajoutée à la boucle et enregistrée", async () => {
      const p = await teacher();
      await p.locator(".pb-kid").first().waitFor(); await sleep(2500);
      await p.locator(".pb-view", { hasText: "Pilotage du parcours FRANÇAIS" }).click();
      const add = p.locator('#pathBody [data-add="homo"]'); await add.waitFor({ timeout: 15000 });
      A.strictEqual((await add.innerText()).trim(), "+ 📝 Je distingue les homophones");
      await add.click();
      await p.locator('#pathBody .path-flow-card[data-act="homo"]').waitFor();
      await p.waitForFunction(() => { const s = (window.__auth.zooSettings || {}).settings, c = s && s.paths && s.paths.classes; return c && Object.keys(c).some(k => c[k].steps.indexOf("homo") === c[k].steps.length - 1); });
      const st = await p.evaluate(() => { const c = window.__auth.zooSettings.settings.paths.classes; return c[Object.keys(c)[0]].steps; });
      A.deepStrictEqual(st, ["phono", "listen", "write", "read", "compr", "homo"], "les autres activités du parcours ne bougent pas");
      /* l’aperçu animé du parcours nomme l’activité ; la fiche d’un élève de cette classe s’ouvre, détail compris (colonne des homophones dans la grille) */
      A.ok(!/undefined/.test(await p.locator("#pathBody").innerText()), "aucun « undefined » dans l’éditeur du parcours");
      await p.locator(".pb-view", { hasText: "Pilotage en direct" }).click(); await sleep(500);
      await p.locator(".pb-refresh").first().click(); await sleep(1200);
      await p.locator(".pb-kid").first().click(); await sleep(400);
      await p.locator(".pb-c1fold").click(); await sleep(500);
      const heads = await p.locator(".pb-grid th").allInnerTexts();
      A.ok(heads.some(x => /Je distingue les homophones/.test(x)), "colonne des homophones dans la grille : " + heads.join(" | "));
      A.ok(!/undefined/.test(await p.locator(".pb-c1det").innerText()), "aucun « undefined » dans le détail de la fiche");
      await p.end();
    });

    await cas("T9", "fiche : « Suivi des homophones », 19 familles, filtres", async () => {
      const p = await teacher();
      await p.locator(".pb-kid").first().waitFor(); await sleep(2500);
      const now = Date.now(), DAY = 86400000;
      await p.evaluate(a => {
        const P = { v: 1, tries: 5, fam: {
          "et-est": { st: "ok", m: a.now - 5 * a.DAY, due: a.now - a.DAY, d: [3, 4, a.now - 9 * a.DAY], w: 2, ri: 0, s: [{ id: 1, ok: 9, n: 10, k: "t", win: 1 }, { id: 2, ok: 10, n: 10, k: "e", win: 1 }], seen: [] },
          "son-sont": { st: "work", d: [1, 4, a.now - 9 * a.DAY], w: 0, s: [{ id: 3, ok: 5, n: 10, k: "t", win: 0 }], seen: [] },
          "a-a": { st: "confirm", d: [4, 4, a.now - 2 * a.DAY], w: 0, s: [], seen: [] },
          "on-ont": { st: "consol", d: [3, 4, a.now - 2 * a.DAY], w: 0, s: [], seen: [] } } };
        Object.keys(window.__auth.progress).forEach(k => { window.__auth.progress[k].progress = Object.assign({}, window.__auth.progress[k].progress, { homo: P }); });
      }, { now, DAY });
      await p.locator(".pb-refresh").first().click(); await sleep(1200);
      await p.locator(".pb-kid").first().click(); await sleep(300);
      const box = p.locator("[data-hmt-suivi]");
      A.ok(/Suivi des homophones/.test(await box.locator("h3").innerText()) && /Familles indépendantes/.test(await box.locator("h3").innerText()));
      A.strictEqual(await box.locator("[data-hmt-row]").count(), 19, "les 19 familles sont visibles");
      const cells = id => box.locator('[data-hmt-row="' + id + '"] td').allInnerTexts();
      let c = await cells("et-est");
      A.strictEqual(c[0], "3 sur 4"); A.strictEqual(c[1], "2 sur 2"); A.ok(/✓ Acquis/.test(c[2]) && /10\/10/.test(c[2]), "état et dernière série : " + c[2]); A.strictEqual(c[3], "Révision à faire");
      c = await cells("son-sont"); A.strictEqual(c[0], "1 sur 4"); A.strictEqual(c[1], "0 sur 2"); A.ok(/Fragile/.test(c[2]));
      c = await cells("a-a"); A.strictEqual(c[0], "4 sur 4"); A.strictEqual(c[1], "0 sur 2", "4 sur 4 au diagnostic : il reste DEUX séries à réussir, le diagnostic n’en compte aucune"); A.ok(/À confirmer/.test(c[2]));
      c = await cells("on-ont"); A.ok(/À consolider/.test(c[2]));
      c = await cells("ou-ou"); A.strictEqual(c[0], "non testé"); A.ok(/À découvrir/.test(c[2]));
      A.ok(/1 famille acquise sur 19/.test(await box.locator("[data-hmt-sum]").innerText()) && !/moyenne|%/.test(await box.locator("[data-hmt-sum]").innerText()), "résumé sans moyenne");
      await p.shot("enseignant-suivi");
      await box.locator('[data-hmt-filter="new"]').click(); await sleep(200);
      A.strictEqual(await p.locator("[data-hmt-suivi] [data-hmt-row]").count(), 15, "filtre « Non testées »");
      await p.locator('[data-hmt-suivi] [data-hmt-filter="due"]').click(); await sleep(200);
      A.deepStrictEqual(await p.locator("[data-hmt-suivi] [data-hmt-row]").evaluateAll(l => l.map(x => x.dataset.hmtRow)), ["et-est"], "filtre « Révision due »");
      await p.locator('[data-hmt-suivi] [data-hmt-filter="todo"]').click(); await sleep(200);
      A.strictEqual(await p.locator("[data-hmt-suivi] [data-hmt-row]").count(), 3, "filtre « À travailler »");
      await p.end();
    });

    await cas("T10", "téléphone 375 × 667 : page de réglage sans débordement, cibles de 44 px", async () => {
      const p = await teacher(375, 667); await p.gear();
      const w = await p.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
      A.ok(w[0] <= w[1] + 1, "pas de défilement horizontal : " + w.join(" > "));
      const small = await p.evaluate(() => [...document.querySelectorAll(".hmt button, .hmt select, .hmt input[type=text], .hmt input[type=number]")].map(x => { const r = x.getBoundingClientRect(); return [x.className || x.tagName, Math.round(r.width), Math.round(r.height)]; }).filter(x => x[2] < 44 || x[1] < 44));
      A.deepStrictEqual(small, [], "cibles tactiles d’au moins 44 px");
      await p.locator('[data-hmt-edit="ses-ces"]').click(); await sleep(150);
      const w2 = await p.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
      A.ok(w2[0] <= w2[1] + 1, "contenu sans défilement horizontal : " + w2.join(" > "));
      await p.shot("enseignant-telephone");
      await p.end();
    });
  } finally { await b.close(); srv.kill(); }
  console.log(bad ? "\n" + bad + " ÉCHEC(S) sur " + (n + bad) : "\nTOUT EST BON : " + n + " cas");
  process.exit(bad ? 1 : 0);
})();
