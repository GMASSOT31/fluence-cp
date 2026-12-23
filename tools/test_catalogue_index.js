/* Catalogue › Index des activités (22/12/2026) : phrase de description, « ▶ Essayer » et roue crantée des réglages généraux.
   Faux serveurs locaux, comptes fictifs, aucune écriture réelle.
   1) Chaque activité qui existe a sa phrase ; une activité à venir n’a ni phrase ni commande ; pas de bouton inactif.
   2) « ▶ Essayer » de chaque ligne ouvre le vrai exercice en aperçu (aucun « pas disponible »), sans enregistrer de réglage ni écrire au serveur.
   3) L’intitulé présélectionne son étape (« Je franchis la dizaine » = a7, « Produits dans le désordre » = table de 2, étape c).
   4) ⚙ : champs réels pour J’écoute (annuler n’écrit rien), sinon l’éditeur existant s’ouvre ; « rien à régler » le dit.
   5) Réglages particuliers : un élève au parcours personnel sans « J’encode » est signalé sur la ligne et dans la fenêtre.
   6) Téléphone 375 × 667 : pas de débordement.
   Lancer : python3 tools/build_test_pages.py && node tools/test_catalogue_index.js   (CAPTURES=dossier pour les images) */
const {chromium} = require("playwright"), {spawn} = require("child_process"), path = require("path"), fs = require("fs"), A = require("assert");
const port = 8893, base = "http://127.0.0.1:" + port + "/", sleep = ms => new Promise(r => setTimeout(r, ms));
let n = 0; const ok = t => console.log("OK " + (++n) + " " + t);
const SHOTS = process.env.CAPTURES || "";
const shot = async (p, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, {recursive: true}); await p.screenshot({path: path.join(SHOTS, name + ".png")}); } };

(async () => {
  const srv = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")], {stdio: "ignore"});
  await sleep(800);
  const b = await chromium.launch();
  try {
    async function teacher(w, h) {
      const ctx = await b.newContext({viewport: {width: w || 1280, height: h || 900}, reducedMotion: "reduce", hasTouch: !!w && w < 600});
      const p = await ctx.newPage(); p.setDefaultTimeout(12000); p.errors = []; p.writes = [];
      p.on("pageerror", e => p.errors.push(e.message));
      await ctx.route("**/*", r => { const q = r.request(), u = q.url(); if (q.method() !== "GET" && !/rpc\/get_voice_overrides$/.test(u)) p.writes.push(q.method() + " " + u); return u.startsWith(base) ? r.continue() : r.abort(); });
      await ctx.addInitScript(() => { window.speechSynthesis = undefined; if (window.top !== window) return; try { localStorage.setItem("sb-test-auth-token", JSON.stringify({access_token: "x"})); } catch (e) {} });
      await p.goto(base + "enseignants-test.html?teacher=1&pedago=1&imagiers=1");
      await p.locator('.teacher-nav [data-tab="pedagogie"]').waitFor({state: "visible"}); await sleep(700);
      await p.evaluate(() => { const a = window.__auth; let v = a.zooSettings; a.__saves = 0; Object.defineProperty(a, "zooSettings", {configurable: true, get: () => v, set: x => { a.__saves++; v = x; }}); });
      p.saves = () => p.evaluate(() => window.__auth.__saves);
      p.index = async () => {
        const seen = () => p.locator("#pedaCatalogue [data-cat-ix-desc]").first().isVisible().catch(() => false), home = p.locator("#pedaCatalogue button", {hasText: "Index des activités"});
        for (let k = 0; k < 4 && !(await seen()) && !(await home.isVisible()); k++) {   /* retour d’un éditeur (français ou maths) : « ← Pédagogie », sinon l’onglet Catalogue */
          const back = p.locator("#pedaHomeBtn, .cv-back button").locator("visible=true").first(), tab = p.locator('.teacher-nav [data-tab="reglages"]');
          if (await back.count()) await back.click(); else if (await tab.isVisible()) await tab.click();
          await sleep(400);
        }
        if (!(await seen())) { await home.click(); await sleep(400); }
      };
      p.row = title => p.locator("#pedaCatalogue .cat-row", {has: p.locator("strong", {hasText: new RegExp("^" + title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$")})});
      p.closeAll = () => p.evaluate(() => { document.querySelectorAll("dialog.exercise-preview button").forEach(x => { if (x.textContent === "Fermer") x.click(); }); const d = document.querySelector("dialog.cat-dialog"); if (d) { const c = [...d.querySelectorAll("button")].find(x => /Fermer|Annuler/.test(x.textContent)); if (c) c.click(); } });
      return p;
    }

    /* ---------- 1 : phrases et commandes ---------- */
    const p = await teacher(); await p.index();
    const rows = await p.evaluate(() => [...document.querySelectorAll("#pedaCatalogue .cat-row")].map(r => { const a = ZooCatalogueRegistre.ACTIVITIES[r.dataset.catAct] || {};
      return {id: r.dataset.catAct, title: r.querySelector("strong").textContent, status: a.status || "", desc: !!r.querySelector("[data-cat-ix-desc]"), tag: !!r.querySelector(".cat-row-name [data-cat-status]"), inline: !!r.querySelector(".cat-row-name [data-cat-ix-try], .cat-row-name [data-cat-ix-gear]") || !r.querySelector("[data-cat-ix-try], [data-cat-ix-gear]"), tr: !!r.querySelector("[data-cat-ix-try]"), gear: !!r.querySelector("[data-cat-ix-gear]"), off: !!r.querySelector("[data-cat-ix-off]"), dead: r.querySelectorAll("button:disabled").length}; }));
    A.ok(rows.length >= 70, "index complet");
    rows.forEach(r => {
      A.strictEqual(r.dead, 0, "pas de bouton inactif : " + r.title);
      if (r.status) A.ok(r.tag, "mention « À venir » ou « En veille » à côté du titre : " + r.title);
      A.ok(r.inline, "▶ et ⚙ sur la ligne du titre : " + r.title);
      if (r.status === "future") A.ok(!r.tr && !r.gear, "à venir sans commande : " + r.title);
      else A.ok(r.desc, "phrase : " + r.title);
      if (!r.status) A.ok(r.tr || r.off, "aperçu ou raison : " + r.title);
    });
    const tries = rows.filter(r => r.tr).length, gears = rows.filter(r => r.gear).length;
    A.ok(tries >= 55 && gears >= 55, "commandes : " + tries + " aperçus, " + gears + " roues");
    ok("phrases : " + rows.filter(r => r.desc).length + " ; « Essayer » : " + tries + " ; roues : " + gears + " ; sans aperçu (raison écrite) : " + rows.filter(r => !r.status && !r.tr).map(r => r.title).join(", "));
    await shot(p, "index-ordinateur");

    /* ---------- 2 : chaque aperçu démarre, rien n’est écrit ---------- */
    const count = await p.locator("[data-cat-ix-try]").count(); let started = 0;
    for (let i = 0; i < count; i++) {
      const t = p.locator("[data-cat-ix-try]").nth(i), title = await t.evaluate(x => x.closest(".cat-row").querySelector("strong").textContent);
      await t.click(); await sleep(200);
      if (await p.locator("dialog.cat-dialog [data-cat-ix-go]").count()) await p.locator("dialog.cat-dialog [data-cat-ix-go]").click();
      await p.waitForFunction(() => { const f = document.querySelector("dialog.exercise-preview iframe"); return (f && f.style.visibility !== "hidden") || document.querySelector("dialog.cat-dialog .cat-reading-body"); }, null, {timeout: 12000}).catch(() => { throw new Error("aperçu non démarré : " + title); });
      await sleep(500);
      const f = p.frames().find(x => /apercu=1/.test(x.url()));
      if (f) { const txt = await f.evaluate(() => (document.body.innerText || "").replace(/\s+/g, " ")); A.ok(txt.length > 20 && !/pas disponible|Aucun exercice/.test(txt), "aperçu jouable : " + title + " → " + txt.slice(0, 80)); }
      started++;
      await p.closeAll(); await sleep(150);
    }
    A.strictEqual(started, count);
    A.strictEqual(await p.saves(), 0, "aucun réglage enregistré par les aperçus");
    A.deepStrictEqual(p.writes, [], "aucune écriture réseau");
    ok(started + " aperçus ouverts et jouables, 0 réglage enregistré, 0 écriture");

    /* ---------- 3 : présélection selon l’intitulé ---------- */
    async function pre(title) { await p.row(title).locator("[data-cat-ix-try]").click(); await sleep(200); const v = await p.evaluate(() => [...document.querySelectorAll("dialog.cat-dialog select")].map(s => s.value)); await p.closeAll(); await sleep(100); return v; }
    A.deepStrictEqual(await pre("Je franchis la dizaine"), ["a7"]);
    A.deepStrictEqual(await pre("Je trouve l’écart"), ["s5"]);
    A.deepStrictEqual(await pre("Produits dans le désordre"), ["2", "x2c"]);
    A.deepStrictEqual(await pre("Bilan des tables travaillées"), ["2", "x2r"]);
    A.deepStrictEqual(await pre("Multiplier par 1"), ["1", "x1"]);
    /* changer de table garde le type d’étape */
    await p.row("Trouver un facteur").locator("[data-cat-ix-try]").click(); await sleep(200);
    await p.locator('dialog.cat-dialog [data-cat-ix-pick="0"]').selectOption("7"); await sleep(100);
    A.strictEqual(await p.locator('dialog.cat-dialog [data-cat-ix-pick="1"]').inputValue(), "x7d"); await p.closeAll();
    ok("l’intitulé présélectionne son étape (a7, s5, x2c, x2r, x1 ; table de 7 → x7d)");

    /* ---------- 4 : roue crantée ---------- */
    await p.row("J’associe ce que j’entends à son écriture").locator("[data-cat-ix-gear]").click(); await sleep(200);
    A.ok(await p.locator("dialog.cat-dialog [data-cat-edit-value]").count() >= 4, "champs réels de J’écoute");
    A.ok(/Aucun réglage particulier/.test(await p.locator("dialog.cat-dialog [data-cat-ix-spec]").textContent()));
    await p.locator("dialog.cat-dialog [data-cat-edit-cancel]").click(); await sleep(150);
    A.strictEqual(await p.saves(), 0, "annuler n’écrit rien");
    await p.row("J’entends un son dans un mot").locator("[data-cat-ix-gear]").click(); await sleep(150);
    A.ok(/Rien à régler/.test(await p.locator("dialog.cat-dialog").textContent())); A.strictEqual(await p.locator("dialog.cat-dialog [data-cat-ix-open]").count(), 0); await p.closeAll();
    const opened = [];
    for (const title of ["J’infère", "J’entends le début", "Je trace la ou les lettres", "Je distingue des graphies proches", "Je connais le nom des lettres capitales", "Je décompose", "J’apprends des mots", "J’additionne", "Je déplace la tour", "Multiplier par 1", "Je compte les syllabes"]) {
      await p.evaluate(() => document.querySelectorAll("dialog[open]").forEach(d => d.close()));
      if (process.env.DEBUG) console.log("  roue :", title, await p.evaluate(() => [document.body.className, document.body.dataset.peda, [...document.querySelectorAll("dialog")].map(d => d.className + (d.open ? ":ouvert" : "")).join(",")].join(" | ")));
      await p.index(); await sleep(150);
      await p.row(title).locator("[data-cat-ix-gear]").click(); await sleep(200);
      A.ok(/réglages généraux/.test(await p.locator("dialog.cat-dialog").textContent()), "portée dite : " + title);
      await p.locator('dialog.cat-dialog [data-cat-ix-open="0"]').click(); await sleep(700);
      const st = await p.evaluate(() => ({index: !!(document.querySelector("#pedaCatalogue [data-cat-ix-desc]") && document.querySelector("#pedaCatalogue [data-cat-ix-desc]").offsetParent), peda: document.body.dataset.peda || "", mod: !!document.querySelector("#pedaCatalogue [data-cat-etape], #pedaCatalogue .cat-step-line"), dlg: !!document.querySelector("dialog[open]"), tile: (document.querySelector("#pedaModules") || {dataset: {}}).dataset.view === "editor" && !!document.querySelector("#pedaModules").offsetParent, calc: document.body.classList.contains("calc-mode")}));
      A.ok(!st.index, "l’index laisse la place à l’éditeur : " + title);
      A.ok(st.peda !== "home" || st.mod || st.dlg || st.calc || st.tile, "un éditeur est affiché : " + title + " " + JSON.stringify(st));
      opened.push(title);
      await p.evaluate(() => { const d = document.querySelector("dialog[open]"); if (d) d.close(); });
    }
    A.strictEqual(await p.saves(), 0, "ouvrir un éditeur n’enregistre rien");
    ok("roue : champs réels (J’écoute), « rien à régler » (J’entends), éditeur existant ouvert pour " + opened.length + " activités, 0 enregistrement");
    A.deepStrictEqual(p.errors, [], "aucune erreur de page");

    /* ---------- 5 : réglages particuliers ---------- */
    const q = await teacher();
    const kid = await q.evaluate(() => { const c = window.ZooPedaCtx(), me = c.currentUser.id, cl = c.allClasses.find(x => x.teacher_id === me && !x.ghosted_at), s = c.allStudents.find(x => x.class_id === cl.id && !x.ghosted_at);
      window.pedaPaths = {classes: {}, students: {}}; window.pedaPaths.students[s.id] = {steps: ["phono", "listen", "read", "compr", "infer"], all: false}; return s.nickname || s.name || s.first_name || "un élève"; });
    await q.index();
    const use = await q.evaluate(() => [window.ZooCatalogueCtx().pathUse("write"), window.ZooCatalogueCtx().pathUse("infer"), window.ZooCatalogueCtx().pathUse("read")]);
    A.deepStrictEqual(use, [{cAdd: 0, cDrop: 0, sAdd: 0, sDrop: 1}, {cAdd: 0, cDrop: 0, sAdd: 1, sDrop: 0}, {cAdd: 0, cDrop: 0, sAdd: 0, sDrop: 0}]);
    A.ok(/retirée du parcours de 1 élève/.test(await q.row("J’encode").locator("[data-cat-ix-spec]").textContent()));
    A.ok(/ajoutée au parcours de 1 élève/.test(await q.row("J’infère").locator("[data-cat-ix-spec]").textContent()));
    A.strictEqual(await q.row("Je décode").locator("[data-cat-ix-spec]").count(), 0);
    await q.row("J’encode").locator("[data-cat-ix-gear]").click(); await sleep(200);
    A.ok(/gardent la priorité/.test(await q.locator("dialog.cat-dialog [data-cat-ix-spec]").textContent())); await q.closeAll();
    A.strictEqual(await q.saves(), 0);
    ok("réglage particulier de « " + kid + " » signalé sur la ligne et dans la fenêtre (retirée / ajoutée), rien sur une activité inchangée");
    await shot(q, "index-particuliers");

    /* ---------- 6 : téléphone ---------- */
    const m = await teacher(375, 667); await m.index();
    const over = await m.evaluate(() => ({w: document.documentElement.scrollWidth, rows: [...document.querySelectorAll("#pedaCatalogue .cat-row")].filter(r => r.getBoundingClientRect().right > innerWidth + 1).length, small: [...document.querySelectorAll("#pedaCatalogue .cat-ix-cmds button")].filter(x => x.getBoundingClientRect().height < 40).length}));
    A.ok(over.w <= 376 && !over.rows && !over.small, "téléphone : " + JSON.stringify(over));
    await m.row("J’encode").locator("[data-cat-ix-try]").click(); await sleep(200);
    A.ok(await m.evaluate(() => { const r = document.querySelector("dialog.cat-dialog").getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1; }));
    await shot(m, "index-telephone");
    ok("téléphone 375 × 667 : pas de débordement, boutons de 40 px au moins");
    console.log("\nTOUT EST BON (" + n + " contrôles)");
  } catch (e) { console.error("ÉCHEC : " + (e && e.stack || e)); process.exitCode = 1; }
  finally { await b.close(); srv.kill(); }
})();
