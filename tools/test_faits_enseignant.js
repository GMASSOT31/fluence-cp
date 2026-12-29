/* Faits numériques, côté enseignant (docs/faits-numeriques/avancement.md) : python3 tools/build_test_pages.py && node tools/test_faits_enseignant.js
   Faux serveurs et élèves fictifs seulement (tout accès hors de 127.0.0.1 est coupé).
   1) Catalogue : module disponible, trois activités avec ▶ et ⚙, autres familles « À venir », tables référencées et non recopiées.
   2) Page de réglages : faits retirés / remis, famille éteinte, plage, ordre, séries, récompenses, parcours, réglage d’une classe ; « ▶ Essayer » sans écriture.
   3) Mode Simple : niveaux CE2, CM1, CM2 ; « Faits » proposé du CE1 au CM2, jamais au CP ni en GS ; colonne seulement si un élève l’a.
   4) Positionnement : bilan par famille, proposition, décision de l’enseignant (descendre), niveau de classe et autres apprentissages inchangés.
   5) Fiche Expert : dans le parcours, exercice ponctuel, repositionnement, niveau des faits, suivi par famille et faits fragiles.
   6) Téléphone 375 × 667.          CAPTURES=dossier : enregistre aussi les captures d’écran. */
const { chromium } = require("playwright"), { spawn } = require("node:child_process"), path = require("node:path"), fs = require("node:fs"), A = require("node:assert/strict");
const F = require(path.join(__dirname, "..", "calcul", "faits.js"));
const PORT = 8934, BASE = "http://127.0.0.1:" + PORT + "/", sleep = ms => new Promise(r => setTimeout(r, ms));
const SHOTS = process.env.CAPTURES ? path.resolve(process.env.CAPTURES) : "";
let n = 0; const ok = t => console.log("  ✓ " + (++n) + " " + t);
const NOW = Date.now(), DAY = 864e5;
/* Lucas (p0) : positionnement fait au niveau CE1, doubles et moitiés du CP fragiles ; une série de compléments réussie, des doubles ratés */
const FIX = { gs: [], progress: { p0: {
  place: { faits: { res: { id: "cp", i: 0, n: 6, sure: true, top: false, why: "ok", q: 20, ts: NOW - 2 * DAY, lv: "ce1", prop: "down",
    fam: { fc1: { n: 4, ok: 4, dk: 0, st: "a" }, fd2: { n: 4, ok: 1, dk: 2, st: "f" }, fd1: { n: 4, ok: 2, dk: 1, st: "f" }, fm2: { n: 4, ok: 0, dk: 4, st: "f" }, fm1: { n: 4, ok: 3, dk: 0, st: "a" } } } } },
  faits: { v: 1, intro: { c10: 1, dbl: 1 }, day: "", dn: 0,
    u: { fc1: { r: 1, ok: 1, t: NOW - DAY, okT: NOW - DAY, rev: 0, rate: 9.5, diag: "a", diagT: NOW - 2 * DAY }, fd1: { r: 2, ok: 0, t: NOW - DAY, okT: 0, rev: 0, diag: "f", diagT: NOW - 2 * DAY },
      fd2: { r: 0, ok: 0, t: 0, okT: 0, rev: 0, diag: "f", diagT: NOW - 2 * DAY }, fm2: { r: 0, ok: 0, t: 0, okT: 0, rev: 0, diag: "f", diagT: NOW - 2 * DAY }, fm1: { r: 0, ok: 0, t: 0, okT: 0, rev: 0, diag: "a", diagT: NOW - 2 * DAY } },
    f: { "c:3": { n: 2, ok: 2, h: "11", t: NOW - DAY }, "d:7": { n: 3, ok: 0, h: "000", t: NOW - DAY }, "d:8": { n: 2, ok: 0, h: "00", t: NOW - DAY }, "d:9": { n: 2, ok: 1, h: "01", t: NOW - DAY }, "d:6": { n: 2, ok: 2, h: "11", t: NOW - DAY } } } } } };

(async () => {
  const srv = spawn("python3", ["-m", "http.server", String(PORT), "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")], { stdio: "ignore" });
  await sleep(800);
  const b = await chromium.launch();
  const shot = async (p, name, full) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, name + ".png"), fullPage: !!full }); } };
  async function teacher(w, h, fix) {
    const ctx = await b.newContext({ viewport: { width: w || 1280, height: h || 900 }, reducedMotion: "reduce", hasTouch: !!w && w < 600, deviceScaleFactor: SHOTS ? 2 : 1 });
    const p = await ctx.newPage(); p.setDefaultTimeout(15000); p.errors = []; p.writes = [];
    p.on("pageerror", e => p.errors.push(e.message));
    await ctx.route("**/*", r => { const q = r.request(), u = q.url(); if (q.method() !== "GET" && !/rpc\/get_voice_overrides$/.test(u)) p.writes.push(q.method() + " " + u); return u.startsWith(BASE) ? r.continue() : r.abort(); });
    await ctx.addInitScript(f => { window.speechSynthesis = undefined; if (window.top !== window) return; try { localStorage.setItem("sb-test-auth-token", JSON.stringify({ access_token: "x" })); } catch (e) {} if (f) window.__carteFixture = f; }, fix || null);
    await p.goto(BASE + "enseignants-test.html?teacher=1&role=teacher&pedago=1");
    await p.locator('.teacher-nav [data-tab="pedagogie"]').waitFor({ state: "visible" });
    await p.waitForFunction(() => window.CalcTeacher && window.ZooFaitsTeacher && window.ZooCatalogue); await sleep(900);
    await p.evaluate(() => { const a = window.__auth; let v = a.zooSettings; a.__saves = 0; Object.defineProperty(a, "zooSettings", { configurable: true, get: () => v, set: x => { a.__saves++; v = x; } }); });
    p.saves = () => p.evaluate(() => window.__auth.__saves);
    p.set = () => p.evaluate(() => JSON.parse(JSON.stringify((window.__auth.zooSettings || {}).settings || {})));
    p.until = (fn, arg) => p.waitForFunction(fn, arg === undefined ? null : arg, { timeout: 8000 });
    p.wide = () => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    p.cat = async () => { await p.locator('.teacher-nav [data-tab="reglages"]').click(); await p.locator("#pedaCatalogue .cat-tile").first().waitFor(); };
    return p;
  }
  const FA = s => (s.faits || { gen: {}, classes: {}, students: {} });
  try {
    /* ---------- 1. Catalogue : le module et ses trois activités ---------- */
    let p = await teacher(); await p.cat();
    const tile = p.locator('#pedaCatalogue [data-cat-module="faits"]');
    A.equal(await tile.evaluate(x => (x.closest(".cat-tile") || x).dataset.status || ""), "", "le module n’est plus « À venir »");
    await tile.click(); await p.locator("#pedaCatalogue .cat-step").first().waitFor();
    await p.locator("#pedaCatalogue .cat-step").first().click();   /* une étape choisie : ses activités et la nature de la fiche */
    A.match(await p.locator("#pedaCatalogue [data-cat-nature]").first().innerText(), /trois activités sont jouables/i);
    A.equal(await p.locator('#pedaCatalogue [data-cat-legacy="faits"]').count(), 1, "bouton « Régler les faits numériques » dans la fiche du module");
    A.equal(await p.locator("#pedaCatalogue [data-cat-future]").count(), 0, "aucun bouton inactif");
    await shot(p, "enseignant-01-catalogue-module");
    const reg = await p.evaluate(() => { const R = window.ZooCatalogueRegistre, m = R.module("faits"); return { st: m.status || "", acts: ["cal.complements", "cal.doubles", "cal.moities"].map(id => ({ id, st: R.ACTIVITIES[id].status, ref: R.ACTIVITIES[id].refs.calcul })), other: m.branches[1].steps.map(s => s.status), mult: R.ACTIVITIES["cal.mult"].refs.calcul }; });
    A.equal(reg.st, ""); reg.acts.forEach(a => { A.equal(a.st, ""); A.match(a.ref[0], /^faits:(c10|dbl|moi)$/); });
    A.ok(reg.other.length >= 4 && reg.other.every(s => s === "future"), "autres familles du référentiel : représentées, « À venir »"); A.deepEqual(reg.mult, ["mult"], "les tables gardent leur seule activité");
    A.ok(!F.UNITS.some(u => u.fam === "mul"), "aucune table recopiée dans les faits"); A.equal(F.FAM.mul.ref, "cal.mult");
    ok("Catalogue › Maths › Faits numériques : module disponible, trois activités du registre (faits:c10 / dbl / moi), autres familles « À venir », tables référencées sans copie");

    /* ---------- 2. page de réglages ---------- */
    const s0 = await p.saves();
    await p.locator('#pedaCatalogue [data-cat-legacy="faits"]').click(); await p.locator("#pedaCatalogue .fz-page").waitFor();
    A.equal(await p.locator("#pedaCatalogue").getAttribute("data-cat-page"), "faits");
    const refs = await p.locator("[data-fz-ref]").evaluateAll(l => l.map(x => x.dataset.fzRef));
    A.equal(refs.length, 12); A.equal(refs.filter(x => /:engine$/.test(x)).length, 3); A.deepEqual(refs.filter(x => /:existant$/.test(x)), ["mul:existant"]); A.equal(refs.filter(x => /:venir$/.test(x)).length, 8);
    A.equal(await p.locator('[data-fz-reflink="mul"]').count(), 1, "les tables renvoient vers leur module");
    A.match(await p.locator('[data-fz-ref^="frac"]').innerText(), /CM1/); A.match(await p.locator('[data-fz-ref^="pct"]').innerText(), /6e/);
    A.equal(await p.saves(), s0, "ouvrir la page n’écrit rien");
    await shot(p, "enseignant-02-reglages", true);
    /* un fait retiré puis remis */
    await p.locator('[data-fz-open="dbl"]').click();
    A.equal(await p.locator("[data-fz-fact]").count(), 14 + 14 + 8, "doubles : les faits des trois paliers");
    await p.locator('[data-fz-fact="d:7"]').click();
    await p.until(() => { const f = (window.__auth.zooSettings.settings || {}).faits; return f && f.gen && f.gen.off && f.gen.off["d:7"] === 1; });
    A.equal(await p.locator('[data-fz-fact="d:7"]').getAttribute("aria-pressed"), "false");
    A.equal(await p.locator('[data-fz-fact="d:7"]').innerText(), "double de 7 : 14"); A.equal(await p.locator('[data-fz-fact]').evaluateAll(l => l.filter(x => /×/.test(x.textContent)).length), 0, "aucune écriture multiplicative pour les doubles");
    A.notEqual(await p.locator('[data-fz-fact="d:6"]').evaluate(x => getComputedStyle(x).color), await p.locator('[data-fz-fact="d:6"]').evaluate(x => getComputedStyle(x).backgroundColor), "faits lisibles");
    A.ok(await p.locator('[data-fz-fact="d:6"]').evaluate(x => { const c = getComputedStyle(x).color.match(/\d+/g).map(Number); return c[0] + c[1] + c[2] < 300; }), "texte foncé sur pastille claire");
    A.equal(F.activeFacts(F.scope(FA(await p.set()), "c1", "p0"), "fd1").indexOf("d:7"), -1, "le fait retiré n’est plus proposé aux élèves");
    await p.locator('[data-fz-fact="d:7"]').evaluate(x => x.scrollIntoView({ block: "center" })); await shot(p, "enseignant-03-faits-retires");
    await p.locator('[data-fz-fact="d:7"]').click();
    await p.until(() => { const f = (window.__auth.zooSettings.settings || {}).faits; return !f || !f.gen.off || !f.gen.off["d:7"]; });
    /* famille, plage, ordre, séries, récompenses, parcours */
    await p.locator('[data-fz-famon="moi"]').click();
    await p.locator('[data-fz-lv]').selectOption("ce1");
    await p.locator('[data-fz-order="fixe"]').check();
    await p.locator('[data-fz-up="dbl"]').click();
    await p.locator('[data-fz-num="n"] button').last().click();
    await p.locator('[data-fz-num="need"] button').first().click();
    await p.locator('[data-fz-num="diag"] button').last().click();
    await p.locator("[data-fz-reward]").click();
    await p.locator("[data-fz-on]").click();
    await p.until(() => { const g = ((window.__auth.zooSettings.settings || {}).faits || {}).gen || {}; return g.on === true && g.reward === false && g.diag === 5; });
    let g = FA(await p.set()).gen;
    A.deepEqual(g.fam, { moi: false }); A.equal(g.lv, "ce1"); A.equal(g.order, "fixe"); A.deepEqual(g.ord, ["dbl", "c10", "moi"]); A.equal(g.n, 9); A.equal(g.need, 1); A.equal(g.diag, 5); A.equal(g.reward, false); A.equal(g.on, true);
    let eff = F.scope(FA(await p.set()), "c1", "p0");
    A.ok(!F.units(eff, "ce2").some(u => u.fam === "moi"), "famille éteinte : plus proposée"); A.ok(!F.units(eff, F.level(eff, "ce2")).some(u => u.lv === "ce2"), "plage : rien au-delà du CE1");
    A.equal(F.level(eff, "cp"), "cp", "plage « jusqu’au CE1 » : un plafond, un élève de CP reste au CP"); A.equal(await p.locator("[data-fz-lv]").inputValue(), "ce1", "la plage réglée est réaffichée");
    /* réglage d’une classe : la famille éteinte en général est rallumée pour elle seule */
    const cid = await p.evaluate(() => window.__auth.classes[0].id);
    await p.locator("[data-fz-scope]").selectOption("c:" + cid);
    await p.locator('[data-fz-famon="moi"]').click();
    await p.until(c => { const f = (window.__auth.zooSettings.settings || {}).faits; return f && f.classes && f.classes[c] && f.classes[c].fam && f.classes[c].fam.moi === true; }, cid);
    A.ok(F.units(F.scope(FA(await p.set()), cid, "p0"), "ce1").some(u => u.fam === "moi"), "la classe retrouve les moitiés"); A.ok(!F.units(F.scope(FA(await p.set()), "autre", "x"), "ce1").some(u => u.fam === "moi"), "pas les autres classes");
    await p.locator(".fz-reset").click();
    await p.until(c => { const f = (window.__auth.zooSettings.settings || {}).faits; return f && !f.classes[c]; }, cid);
    await p.locator("[data-fz-scope]").selectOption("gen");
    /* tout remettre comme au départ : les réglages redeviennent ceux du Zoo */
    await p.locator('[data-fz-famon="moi"]').click(); await p.locator('[data-fz-lv]').selectOption(""); await p.locator('[data-fz-order="libre"]').check();
    await p.locator('[data-fz-num="n"] button').first().click(); await p.locator('[data-fz-num="need"] button').last().click(); await p.locator('[data-fz-num="diag"] button').first().click();
    await p.locator("[data-fz-reward]").click(); await p.locator("[data-fz-on]").click();
    await p.until(() => { const g = ((window.__auth.zooSettings.settings || {}).faits || {}).gen || {}; return g.on === false && g.reward === undefined && !g.fam && !g.lv; });
    ok("réglages : fait retiré puis remis, famille éteinte, plage, ordre fixe ↑ ↓, questions, séries exigées, positionnement, récompenses, parcours ; réglage d’une classe à part puis retour au général");

    /* ---------- « ▶ Essayer » : la vraie activité en aperçu, sans rien écrire ---------- */
    const sv = await p.saves(), wr = p.writes.length;
    await p.locator('[data-fz-open="dbl"]').click().catch(() => {});
    if (!(await p.locator('[data-fz-try="fd1"]').count())) await p.locator('[data-fz-open="dbl"]').click();
    await p.locator('[data-fz-try="fd1"]').click();
    await p.until(() => { const f = document.querySelector("dialog.exercise-preview iframe"); return f && f.style.visibility !== "hidden"; });
    await sleep(1800);
    const fr = p.frames().find(x => /apercu=1/.test(x.url()));
    A.ok(fr, "aperçu ouvert"); A.equal(await fr.locator(".fj-intro").count(), 1, "l’aperçu commence par la découverte");
    A.match(await fr.evaluate(() => document.body.innerText), /Doubles/);
    await shot(p, "enseignant-04-essayer");
    await fr.evaluate(() => document.querySelector(".fj-intro .go-next").click()); await sleep(500);
    A.equal(await fr.locator(".fj-choice").count(), 4);
    /* la série est jouée jusqu’au bout dans l’aperçu : résultat affiché, rien de gardé (ni serveur, ni mémoire de l’appareil) */
    for (let k = 0; k < 14 && !(await fr.locator(".stage h2", { hasText: "Série terminée" }).count()); k++) {
      await fr.evaluate(() => { const t = document.querySelector(".fj-target"); if (!t) return; const g = Number(t.textContent.replace(/[^\d]/g, "")) * 2, b = document.querySelector('.fj-choice[data-n="' + g + '"]'); if (b) b.click(); });
      await sleep(850);
    }
    A.match(await fr.evaluate(() => document.body.innerText), /Série terminée/); A.match(await fr.evaluate(() => document.body.innerText), /du premier coup/);
    A.deepEqual(await fr.evaluate(() => Object.keys(localStorage).concat(Object.keys(sessionStorage)).filter(k => /zoo_faits|zoo_place/.test(k))), [], "aperçu : rien n’est gardé sur l’appareil");
    A.deepEqual(await p.evaluate(() => Object.keys(localStorage).filter(k => /zoo_faits/.test(k))), []);
    await p.evaluate(() => { document.querySelectorAll("dialog.exercise-preview button").forEach(x => { if (x.textContent === "Fermer") x.click(); }); });
    A.equal(await p.saves(), sv, "aperçu : aucun réglage enregistré"); A.equal(p.writes.filter(u => /lab_student_submit_round|student_save_progress/.test(u)).length, 0, "aperçu : aucun résultat écrit"); void wr;
    await p.locator("#pedaCatalogue .cat-back").click(); await p.locator("#pedaCatalogue .cat-step").first().waitFor();
    /* index : ▶ et ⚙ sur les trois lignes */
    await p.locator("#pedaCatalogue .cat-back").click(); await p.locator("#pedaCatalogue button", { hasText: "Index des activités" }).click(); await p.locator("#pedaCatalogue .cat-row").first().waitFor();
    for (const id of ["cal.complements", "cal.doubles", "cal.moities"]) {
      const row = p.locator('#pedaCatalogue .cat-row[data-cat-act="' + id + '"]');
      A.equal(await row.locator("[data-cat-ix-try]").count(), 1, "▶ : " + id); A.equal(await row.locator("[data-cat-ix-gear]").count(), 1, "⚙ : " + id); A.equal(await row.locator("[data-cat-status]").count(), 0, "plus « À venir » : " + id);
    }
    await p.locator('#pedaCatalogue .cat-row[data-cat-act="cal.moities"] [data-cat-ix-gear]').click(); await p.locator("#pedaCatalogue .fz-page").waitFor();
    A.ok(await p.locator('[data-fz-fact^="m:"]').count() > 0, "la roue crantée ouvre la page sur la famille de l’activité");
    A.deepEqual(p.errors, []);
    ok("« ▶ Essayer » ouvre la vraie activité (découverte, bulles, fin de série) sans rien enregistrer, ni sur le serveur ni sur l’appareil ; dans l’index, ▶ et ⚙ sur les trois activités, la roue ouvre la page de réglages");
    await p.context().close();

    /* ---------- 3. mode Simple : niveaux et apprentissage ---------- */
    p = await teacher(1280, 900, FIX);
    const base = await p.set();
    await p.locator('#modeSwitch [data-mode="simple"]').click();
    await p.locator("#simpleSpace .sm-table").waitFor(); await p.until(() => document.querySelectorAll("#simpleSpace .sm-pct").length > 0);
    A.equal(await p.locator("#simpleSpace .sm-table thead th").allInnerTexts().then(a => a.join("|")), "Élève|Lettres|Lecture|Compter|Calcul|Faits", "colonne « Faits » : un élève a un positionnement");
    A.match(await p.locator("#simpleSpace .sm-table tbody tr", { hasText: "Lucas" }).locator(".sm-flag").innerText(), /À confirmer/);
    /* Inaya passe au CE2 avec les faits numériques */
    await p.locator("#simpleSpace .sm-table tbody tr", { hasText: "Inaya" }).first().locator(".sm-name").click();
    await p.locator(".sm-kid-more .sm-link").first().click();
    A.deepEqual(await p.locator(".sm-level").evaluateAll(l => l.map(x => x.dataset.level)), ["gs", "cp", "ce1", "ce2", "cm1", "cm2"]);
    await shot(p, "simple-01-niveaux");
    await p.locator('.sm-level[data-level="cp"]').click();
    A.equal(await p.locator('.sm-goal[data-goal="faits"]').isDisabled(), true, "pas de proposition des faits au CP en mode Simple"); A.match(await p.locator('.sm-goal[data-goal="faits"]').innerText(), /À partir du CE1/);
    await p.evaluate(() => { const b = Array.from(document.querySelectorAll("#simpleSpace button")).find(x => /Retour|‹/.test(x.textContent)); if (b) b.click(); }); await sleep(300);
    if (!(await p.locator(".sm-level").count())) { await p.locator(".sm-kid-more .sm-link").first().click(); }
    await p.locator('.sm-level[data-level="ce2"]').click();
    A.equal(await p.locator('.sm-goal[data-goal="faits"]').isDisabled(), false); A.equal(await p.locator('.sm-goal[data-goal="calcul"]').isDisabled(), true); A.match(await p.locator('.sm-goal[data-goal="calcul"]').innerText(), /Jusqu’au CE1/);
    await p.locator('.sm-goal[data-goal="faits"]').click();
    await shot(p, "simple-02-apprentissages");
    await p.locator(".sm-launch").click(); await p.locator("#simpleSpace .sm-table").waitFor();
    await p.until(() => { const s = (window.__auth.zooSettings.settings || {}).simple; return s && s.level && s.level.p1 === "ce2"; });
    let st = await p.set();
    A.equal(st.simple.level.p1, "ce2"); A.deepEqual(Object.keys(st.simple.goals.p1), ["faits"]); A.deepEqual(st.tracks || {}, base.tracks || {}, "aucun parcours de niveau n’est touché");
    A.equal(F.active(FA(st), st.simple.goals.p1, "c1", "p1", null), "simple"); A.equal(F.level(F.scope(FA(st), "c1", "p1"), st.simple.level.p1), "ce2");
    for (const lv of ["ce1", "cm1", "cm2"]) A.ok(await p.evaluate(l => window.ZooSimple.GOALS.find(G => G.id === "faits").levels.indexOf(l) >= 0, lv));
    A.equal(await p.evaluate(() => window.ZooSimple.GOALS.find(G => G.id === "faits").levels.indexOf("cp")), -1);
    ok("mode Simple : six niveaux (GS à CM2), « Apprendre des faits numériques » du CE1 au CM2, fermé au CP (« À partir du CE1 »), seul ou avec d’autres apprentissages ; Inaya en CE2 avec les faits, parcours de niveau intacts");

    /* ---------- 4. positionnement : bilan par famille, proposition, décision ---------- */
    await p.locator("#simpleSpace .sm-table tbody tr", { hasText: "Lucas" }).first().locator(".sm-name").click(); await p.locator(".sm-kid-head").waitFor();
    const bil = p.locator('#simpleSpace [data-fz-bilan="pending"]');
    A.equal(await bil.count(), 1);
    A.deepEqual(await bil.locator("[data-fz-unit]").evaluateAll(l => l.map(x => x.dataset.fzUnit).sort()), ["fc1:a", "fd1:f", "fd2:f", "fm1:a", "fm2:f"], "bilan par famille, sans moyenne");
    A.match(await bil.locator(".fz-why").innerText(), /descendre au CP\./); A.match(await bil.locator(".fz-why").innerText(), /fragiles/);
    A.deepEqual(await bil.locator("[data-fz-dec]").evaluateAll(l => l.map(x => x.dataset.fzDec)), ["keep", "up", "down"], "trois choix : maintenir, monter, descendre");
    A.equal(await bil.locator('[data-fz-dec="down"]').evaluate(x => x.classList.contains("primary")), true, "le choix proposé est mis en avant");
    A.equal(FA(await p.set()).students.p0, undefined, "rien n’est appliqué avant la décision");
    await shot(p, "simple-03-bilan-positionnement");
    await bil.locator('[data-fz-dec="down"]').click();
    await p.until(() => { const f = (window.__auth.zooSettings.settings || {}).faits; return f && f.students && f.students.p0 && f.students.p0.dec; });
    st = await p.set();
    A.equal(st.faits.students.p0.lv, "cp"); A.equal(st.faits.students.p0.dec.what, "down"); A.deepEqual(st.faits.students.p0.plan, ["fd1"], "parcours personnalisé : les unités fragiles du palier retenu");
    A.equal((st.simple.level || {}).p0, (base.simple && base.simple.level || {}).p0, "niveau de l’élève inchangé"); A.deepEqual(st.tracks || {}, base.tracks || {}); A.deepEqual(st.paths, base.paths); A.deepEqual(st.calcPaths, base.calcPaths);
    A.equal(await p.locator('#simpleSpace [data-fz-bilan="done"]').count(), 1); A.match(await p.locator("#simpleSpace .fz-done").innerText(), /descendu au CP/);
    const eff0 = F.scope(FA(st), "c1", "p0"); A.equal(F.pick(FIX.progress.p0.faits, eff0, F.level(eff0, "cp"), Date.now()).id, "fd1", "chez l’élève : l’unité fragile du plan passe d’abord");
    /* « +1 » : un palier de faits en plus, rien d’autre */
    const rowF = p.locator(".sm-grow", { has: p.locator("strong", { hasText: "Faits" }) });
    A.equal(await rowF.locator(".sm-mv").first().isDisabled(), true, "−1 grisé au CP");
    await rowF.locator(".sm-mv.plus").click();
    await p.until(() => (window.__auth.zooSettings.settings.faits.students.p0 || {}).lv === "ce1");
    A.match(await p.locator("#simpleMsg").innerText(), /ne changent pas/);
    await shot(p, "simple-04-fiche");
    ok("positionnement : bilan par famille (acquis / fragile), proposition « descendre au CP » justifiée, rien avant la décision ; décision = niveau des faits et plan personnalisé seulement ; « −1 / +1 » change le palier des faits");

    /* ---------- 5. fiche Expert ---------- */
    await p.locator('#modeSwitch [data-mode="expert"]').click();
    await p.locator('.teacher-nav [data-tab="pedagogie"]').evaluate(x => x.click());
    await p.locator(".pb-kid", { hasText: "Lucas" }).first().click();
    const card = p.locator('[data-fz-suivi="p0"]'); await card.waitFor();
    A.match(await card.locator(".pb-c1h").innerText(), /niveau CE1/);
    A.deepEqual(await card.locator("[data-fz-famrow]").evaluateAll(l => l.map(x => x.dataset.fzFamrow)), ["c10", "dbl", "moi"], "suivi indépendant par famille");
    A.match(await card.locator('[data-fz-famrow="dbl"] [data-fz-fragile]').first().getAttribute("data-fz-fragile"), /d:7/, "faits fragiles nommés");
    A.match(await card.locator('[data-fz-famrow="c10"]').innerText(), /9,5 par minute \(repère : 8\)/);
    A.equal(await card.locator('[data-fz-bilan="done"]').count(), 1, "le bilan et la décision restent visibles");
    await card.evaluate(x => x.scrollIntoView({ block: "start" })); await p.evaluate(() => window.scrollBy(0, -150)); await shot(p, "expert-01-fiche-suivi");
    await card.locator('[data-fz-path="off"]').click();
    await p.until(() => window.__auth.zooSettings.settings.faits.students.p0.on === true);
    await p.locator('[data-fz-suivi="p0"] [data-fz-give-pick]').selectOption("fc1"); await p.locator('[data-fz-suivi="p0"] [data-fz-give]').click();
    await p.until(() => (window.__auth.zooSettings.settings.faits.students.p0.given || {}).u === "fc1");
    A.match(await p.locator('[data-fz-suivi="p0"] .fz-given').innerText(), /pas encore réussi/);
    A.equal(F.active(FA(await p.set()), {}, "c1", "p0", FIX.progress.p0.faits), "given");
    await p.locator('[data-fz-suivi="p0"] [data-fz-ungive]').click();
    await p.until(() => !window.__auth.zooSettings.settings.faits.students.p0.given);
    /* on ne peut donner que ce que l’élève peut jouer ; un exercice devenu injouable (niveau baissé ensuite) est signalé, jamais laissé « en attente » sans fin */
    A.deepEqual(await p.locator('[data-fz-suivi="p0"] [data-fz-give-pick] option').evaluateAll(l => l.map(o => o.value)), ["auto", "fc1", "fd1", "fm1", "fd2", "fm2"], "élève au CE1 : aucune étape du CE2 à donner");
    await p.locator('[data-fz-suivi="p0"] [data-fz-give-pick]').selectOption("fd2"); await p.locator('[data-fz-suivi="p0"] [data-fz-give]').click();
    await p.until(() => (window.__auth.zooSettings.settings.faits.students.p0.given || {}).u === "fd2");
    await p.locator('[data-fz-suivi="p0"] [data-fz-level]').selectOption("cp");
    await p.until(() => window.__auth.zooSettings.settings.faits.students.p0.lv === "cp");
    A.match(await p.locator('[data-fz-suivi="p0"] .fz-given').innerText(), /pas proposé à cet élève pour le moment/);
    await p.locator('[data-fz-suivi="p0"] [data-fz-ungive]').click();
    await p.until(() => !window.__auth.zooSettings.settings.faits.students.p0.given);
    A.deepEqual(await p.locator('[data-fz-suivi="p0"] [data-fz-give-pick] option').evaluateAll(l => l.map(o => o.value)), ["auto", "fc1", "fd1", "fm1"], "élève au CP qui a réussi des doubles : étapes du CP seulement");
    A.equal(F.active(FA(await p.set()), {}, "c1", "p0", FIX.progress.p0.faits), "path");
    await p.locator('[data-fz-suivi="p0"] [data-fz-redo]').click();
    await p.until(() => window.__auth.zooSettings.settings.faits.students.p0.redo > 0);
    A.equal(F.diagDue(FIX.progress.p0.place.faits, F.scope(FA(await p.set()), "c1", "p0"), FIX.progress.p0.faits, "path"), true, "réévaluer : le positionnement est reproposé à l’élève");
    await p.locator('[data-fz-suivi="p0"] [data-fz-level]').selectOption("ce2");
    await p.until(() => window.__auth.zooSettings.settings.faits.students.p0.lv === "ce2");
    st = await p.set(); A.deepEqual(st.tracks || {}, base.tracks || {}); A.deepEqual(st.paths, base.paths); A.deepEqual(st.assign, base.assign);
    /* un élève sans rien : carte courte, aucune écriture */
    await p.locator(".pb-fnav button", { hasText: "Classe" }).first().click(); await p.locator(".pb-kid", { hasText: "Amine" }).first().click();
    const c2 = p.locator("[data-fz-suivi]"); await c2.waitFor();
    A.match(await c2.innerText(), /pas donnés à cet élève/); A.equal(await c2.locator("[data-fz-bilan], [data-fz-famrow]").count(), 0);
    A.equal(FA(await p.set()).students[await c2.getAttribute("data-fz-suivi")], undefined, "afficher la fiche n’écrit rien");
    A.deepEqual(p.errors, []);
    ok("fiche Expert : suivi par famille, faits fragiles, repère de fluence, décision visible ; dans le parcours, exercice ponctuel donné puis retiré, repositionnement, niveau des faits ; le reste des réglages ne bouge pas");
    await p.context().close();

    /* ---------- 5 bis. bilan partiel : ni maîtrise d’ensemble, ni monter, ni descendre ; à refaire ---------- */
    /* Amine (p2) : test coupé par le temps après les compléments (4 sur 4), doubles entamés. Le résultat porte même une proposition « monter »
       glissée à tort : elle ne doit jamais être suivie. */
    const FIX2 = { gs: [], progress: { p2: {
      place: { faits: { res: { id: "ce2", i: 2, n: 6, sure: false, top: true, why: "temps", q: 7, dk: 0, ts: NOW - DAY, lv: "ce1", prop: "up", fam: { fc1: { n: 4, ok: 4, dk: 0, st: "a" } }, left: ["fd2", "fm2"] } } },
      faits: { v: 1, intro: {}, u: { fc1: { r: 0, ok: 0, t: 0, okT: 0, rev: 0, diag: "a", diagT: NOW - DAY } }, f: {} } } } };
    p = await teacher(1280, 900, FIX2);
    await p.locator('.teacher-nav [data-tab="pedagogie"]').evaluate(x => x.click());
    await p.locator(".pb-kid", { hasText: "Amine" }).first().click();
    let cp = p.locator('[data-fz-suivi="p2"]'); await cp.waitFor();
    /* les faits ne sont plus donnés à l’élève : « refaire » n’est pas proposé (il ne verrait jamais le test), ni « Refaire le positionnement » */
    A.deepEqual(await cp.locator("[data-fz-bilan] [data-fz-dec]").evaluateAll(l => l.map(x => x.dataset.fzDec)), ["keep"]); A.equal(await cp.locator("[data-fz-redo]").count(), 0);
    A.match(await cp.locator("[data-fz-bilan]").innerText(), /ne sont plus donnés à cet élève/);
    await cp.locator('[data-fz-path="off"]').click();
    await p.until(() => { const f = (window.__auth.zooSettings.settings || {}).faits; return f && f.students && f.students.p2 && f.students.p2.on === true; });
    cp = p.locator('[data-fz-suivi="p2"]');
    let pb = cp.locator("[data-fz-bilan]");
    A.equal(await pb.getAttribute("data-fz-partial"), "1", "bilan marqué partiel"); A.equal(await pb.getAttribute("data-fz-bilan"), "pending");
    A.match(await pb.locator("h4").innerText(), /bilan partiel, à refaire/);
    A.deepEqual(await pb.locator("[data-fz-unit]").evaluateAll(l => l.map(x => x.dataset.fzUnit).sort()), ["fc1:a", "fd2:n", "fm2:n"], "par famille : acquis / non testé");
    A.match(await pb.locator('[data-fz-unit="fd2:n"]').innerText(), /non testé/);
    let why = await pb.locator(".fz-why").innerText();
    A.match(why, /Bilan partiel/); A.match(why, /temps/); A.match(why, /Non testé : doubles, moitiés/); A.match(why, /refaire/);
    A.doesNotMatch(why, /Proposition|sont acquises|[Mm]onter au|[Dd]escendre au/, "ni proposition, ni maîtrise d’ensemble");
    A.deepEqual(await pb.locator("[data-fz-dec]").evaluateAll(l => l.map(x => x.dataset.fzDec)), ["redo", "keep"], "deux choix seulement : refaire, ou garder le niveau");
    A.equal(await pb.locator('[data-fz-dec="redo"]').evaluate(x => x.classList.contains("primary")), true, "« refaire » est mis en avant");
    A.equal(await p.evaluate(() => { const I = window.ZooFaitsTeacher.info("p2", "c1", window.__carteFixture.progress.p2); return [I.partial, I.bil.prop, I.bil.to, window.ZooFaitsTeacher.decide(I, "up"), window.ZooFaitsTeacher.decide(I, "down")].join(); }), "true,keep,ce1,false,false", "monter / descendre refusés même par un appel direct");
    A.deepEqual(FA(await p.set()).students.p2, { on: true }, "rien n’est écrit avant le choix (à part la mise dans le parcours)");
    await cp.evaluate(x => x.scrollIntoView({ block: "start" })); await p.evaluate(() => window.scrollBy(0, -150)); await shot(p, "expert-02-bilan-partiel");
    await pb.locator('[data-fz-dec="redo"]').click();
    await p.until(() => { const f = (window.__auth.zooSettings.settings || {}).faits; return f && f.students && f.students.p2 && f.students.p2.redo > 0; });
    let s2 = await p.set();
    A.equal(s2.faits.students.p2.lv, undefined, "refaire : le niveau des faits n’est pas touché"); A.equal(s2.faits.students.p2.dec, undefined);
    A.equal(F.diagDue(FIX2.progress.p2.place.faits, F.scope(FA(s2), "c1", "p2"), FIX2.progress.p2.faits, "path"), true, "le positionnement est reposé à l’élève");
    cp = p.locator('[data-fz-suivi="p2"]');
    A.match(await cp.locator("[data-fz-bilan] .fz-done").innerText(), /redemandé/); A.equal(await cp.locator("[data-fz-bilan] [data-fz-dec]").count(), 0, "déjà redemandé : plus de bouton");
    /* mode Simple : même bilan, signal « à refaire », aucun changement de palier proposé */
    await p.locator('#modeSwitch [data-mode="simple"]').click();
    await p.locator("#simpleSpace .sm-table").waitFor(); await p.until(() => document.querySelectorAll("#simpleSpace .sm-pct").length > 0);
    await p.locator("#simpleSpace .sm-table tbody tr", { hasText: "Amine" }).first().locator(".sm-name").click(); await p.locator(".sm-kid-head").waitFor();
    A.equal(await p.locator('#simpleSpace [data-fz-partial="1"]').count(), 1, "mode Simple : bilan partiel affiché");
    A.doesNotMatch(await p.locator("#simpleSpace [data-fz-bilan]").innerText(), /Proposition|[Mm]onter au|[Dd]escendre au/);
    await shot(p, "simple-05-bilan-partiel");
    A.deepEqual(p.errors, []);
    await p.context().close();
    /* avant toute demande : le tableau Simple signale l’élève ; « Garder le CE1 sans refaire » = niveau gardé, faits fragiles d’abord, rien d’autre */
    p = await teacher(1280, 900, FIX2);
    await p.locator('#modeSwitch [data-mode="simple"]').click();
    await p.locator("#simpleSpace .sm-table").waitFor(); await p.until(() => document.querySelectorAll("#simpleSpace .sm-pct").length > 0);
    A.match(await p.locator("#simpleSpace .sm-table tbody tr", { hasText: "Amine" }).first().locator(".sm-flag").innerText(), /À confirmer/, "tableau Simple : bilan partiel signalé");
    await p.locator("#simpleSpace .sm-table tbody tr", { hasText: "Amine" }).first().locator(".sm-name").click(); await p.locator(".sm-kid-head").waitFor();
    await p.locator('#simpleSpace [data-fz-dec="keep"]').click();
    await p.until(() => { const f = (window.__auth.zooSettings.settings || {}).faits; return f && f.students && f.students.p2 && f.students.p2.dec; });
    s2 = await p.set();
    A.equal(s2.faits.students.p2.lv, "ce1"); A.equal(s2.faits.students.p2.dec.what, "keep"); A.equal(s2.faits.students.p2.plan, undefined, "aucune famille jugée fragile : pas de plan");
    A.deepEqual(p.errors, []);
    ok("bilan partiel (Expert et Simple) : « acquis / non testé » par famille, cause dite, aucune proposition ni bouton pour monter ou descendre (refusé aussi par appel direct), « Faire refaire » repose le test sans toucher au niveau, « Garder sans refaire » possible");

    /* ---------- 5 ter. notion « partage en deux » : même règle dans le parcours et dans le positionnement, à tout niveau ---------- */
    await p.locator('#modeSwitch [data-mode="expert"]').click();
    await p.locator('.teacher-nav [data-tab="pedagogie"]').evaluate(x => x.click());
    await p.locator(".pb-kid", { hasText: "Inaya" }).first().click();
    const ci = () => p.locator('[data-fz-suivi="p1"]'); await ci().waitFor();
    await ci().locator("[data-fz-level]").selectOption("cp");
    await p.until(() => ((window.__auth.zooSettings.settings.faits || {}).students || {}).p1 && window.__auth.zooSettings.settings.faits.students.p1.lv === "cp");
    A.equal(await ci().locator('[data-fz-notion="partage"]').isChecked(), false, "CP : partage pas tenu pour compris par défaut");
    await ci().locator('[data-fz-notion="partage"]').evaluate(x => x.click());
    await p.until(() => (window.__auth.zooSettings.settings.faits.students.p1.notions || {}).partage === true);
    A.deepEqual(F.diagPlan(F.scope(FA(await p.set()), "c1", "p1"), "cp", null).first, ["fc1", "fd1", "fm1"], "CP, partage compris : moitiés testées");
    await ci().locator('[data-fz-notion="partage"]').evaluate(x => x.click());
    await p.until(() => window.__auth.zooSettings.settings.faits.students.p1.notions.partage === false);
    await ci().locator("[data-fz-level]").selectOption("ce1");
    await p.until(() => window.__auth.zooSettings.settings.faits.students.p1.lv === "ce1");
    let e1 = F.scope(FA(await p.set()), "c1", "p1");
    A.equal(e1.notions.partage, false);
    A.deepEqual(F.diagPlan(e1, "ce1", null).first, ["fc1", "fd2"], "CE1, « partage pas compris » : le positionnement ne teste pas les moitiés");
    A.equal(F.choices(null, e1, "ce1", Date.now()).some(c => c.fam === "moi"), false, "et le parcours ne les propose pas");
    A.equal(await ci().locator('[data-fz-notion="partage"]').count(), 1, "la case reste visible au CE1 pour pouvoir rouvrir les moitiés");
    A.match(await ci().locator(".fz-level.check").innerText(), /pas compris pour le moment/);
    await ci().locator('[data-fz-notion="partage"]').evaluate(x => x.click());
    await p.until(() => !window.__auth.zooSettings.settings.faits.students.p1.notions);
    e1 = F.scope(FA(await p.set()), "c1", "p1");
    A.deepEqual(F.diagPlan(e1, "ce1", null).first, ["fc1", "fd2", "fm2"], "case recochée au CE1 : retour à la règle du niveau, moitiés testées");
    A.equal(await ci().locator('[data-fz-notion="partage"]').count(), 0);
    A.deepEqual(p.errors, []);
    ok("notion « partage en deux » : réglée « pas comprise », elle retire les moitiés du parcours ET du positionnement, au CE1 comme au CP ; la case reste visible pour les rouvrir");
    await p.context().close();

    /* ---------- 6. téléphone ---------- */
    p = await teacher(375, 667, FIX); await p.cat();
    await p.locator('#pedaCatalogue [data-cat-module="faits"]').click(); await p.locator("#pedaCatalogue .cat-step").first().waitFor();
    await p.locator('#pedaCatalogue [data-cat-legacy="faits"]').click(); await p.locator("#pedaCatalogue .fz-page").waitFor();
    await p.locator('[data-fz-open="dbl"]').click(); A.ok(await p.wide(), "page de réglages à 375 px");
    A.ok(await p.locator(".fz-factchip").first().evaluate(x => x.getBoundingClientRect().height >= 40), "faits touchables");
    await shot(p, "telephone-01-reglages");
    await p.locator('#modeSwitch [data-mode="simple"]').click(); await p.locator("#simpleSpace .sm-table").waitFor(); await p.until(() => document.querySelectorAll("#simpleSpace .sm-pct").length > 0);
    A.ok(await p.wide(), "tableau Simple à cinq colonnes, 375 px"); await shot(p, "telephone-02-simple-tableau");
    await p.locator("#simpleSpace .sm-table tbody tr", { hasText: "Lucas" }).first().locator(".sm-name").click(); await p.locator('#simpleSpace [data-fz-bilan]').waitFor();
    A.ok(await p.wide(), "fiche Simple avec bilan, 375 px"); await shot(p, "telephone-03-simple-bilan", true);
    A.deepEqual(p.errors, []);
    ok("téléphone 375 × 667 : réglages, tableau Simple et bilan sans défilement horizontal");
    await p.context().close();

    console.log("OK · faits numériques, côté enseignant : " + n + " vérifications");
  } finally { await b.close(); srv.kill(); }
})().catch(e => { console.error(e); process.exit(1); });
