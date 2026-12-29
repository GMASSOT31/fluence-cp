/* Tables de multiplication du CE1 et puzzle de Pythagore (16/12/2026) : recette de bout en bout avec deux élèves fictifs (lea = s1, leo = s2).
   python3 tools/build_test_pages.py && node tools/test_multiplication.js        (CAPTURES=dossier : captures d’écran)
   Faux serveurs seulement : tout accès hors de 127.0.0.1 est coupé, aucune donnée réelle. Le test tient lui-même le rôle de la base :
   réglages de l’enseignant (teacher_zoo_settings), progression du Zoo de chaque élève (student_progress, avec la mémoire des tables)
   et séries du Calcul (lab_calc_progress) ; chaque page est rechargée à partir de cet état, comme le ferait le serveur.
   Vérifie : enseignant (tables choisies, image réservée pour chaque élève de CE1 de SA classe, table donnée à un élève, grille sans illustration,
   rien chez un collègue) ; élève : les 4 paliers d’une table par « Ma mission », séries rangées comme étapes d’addition « x… », règle du puzzle
   recalculée à part (deux séries distinctes sans aide, les deux sens), révision après le délai, table donnée en tête puis faite ;
   persistance (rechargement), file de la tablette (réseau coupé, deux élèves sur la même tablette), réponse perdue sans double compte ;
   Simuler, Mode Maison et hors classe sans effet sur la mémoire ni sur le puzzle ; téléphone 375 × 667 ; ancien iPad simulé ; ES2018. */
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const fs = require("node:fs");
const path = require("node:path");

let checks = 0;
function ok(label) { checks++; console.log("  ✓ " + label); }
const J = v => JSON.parse(JSON.stringify(v));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const root = path.join(__dirname, "..");
const E = require(path.join(root, "calcul", "engine.js"));
const DAY = 864e5;

/* ---------- la règle du puzzle, recalculée à part (sans le code du moteur) ---------- */
function model() {
  const f = {};
  return {
    f,
    series(facts) {   /* facts = [{a, b, clean}] d’UNE série : une paire compte au plus une fois par série */
      const agg = {};
      facts.forEach(x => {
        const k = Math.min(x.a, x.b) + "x" + Math.max(x.a, x.b), g = agg[k] || (agg[k] = { clean: false, o: 0 });
        if (x.clean) { g.clean = true; g.o |= x.a <= x.b ? 1 : 2; }
      });
      Object.keys(agg).forEach(k => { const m = f[k] || (f[k] = { n: 0, o: 0 }); if (agg[k].clean) { m.n++; m.o |= agg[k].o; } });
    },
    mastered(k) { const m = f[k], ab = k.split("x"); return !!m && m.n >= 2 && (ab[0] === ab[1] || m.o === 3); },
    cells() { return Object.keys(f).filter(k => this.mastered(k)).reduce((s, k) => { const ab = k.split("x"); return s + (ab[0] === ab[1] ? 1 : 2); }, 0); }
  };
}

(async () => {
  /* ---------- 0. Syntaxe : écrans élèves lisibles par Safari 12 (ES2018), puzzle en ES5 ---------- */
  let acorn = null; try { acorn = require("acorn"); } catch (e) {}
  if (acorn) {
    acorn.parse(fs.readFileSync(path.join(root, "calcul/engine.js"), "utf8"), { ecmaVersion: 2018 });
    acorn.parse(fs.readFileSync(path.join(root, "calcul/mult.js"), "utf8"), { ecmaVersion: 5 });
    let n = 0;
    ["labo-calcul.html", "zoo-connecte.html"].forEach(f => {
      const html = fs.readFileSync(path.join(root, f), "utf8"), re = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g; let m;
      while ((m = re.exec(html))) { if (/type="application\/ld\+json"/.test(m[0])) continue; acorn.parse(m[1], { ecmaVersion: 2018 }); n++; }
    });
    ok("syntaxe : calcul/engine.js et les " + n + " scripts de labo-calcul.html et zoo-connecte.html en ES2018, calcul/mult.js en ES5");
  } else console.log("  (acorn absent : syntaxe ES2018 non vérifiée ici)");
  /* rangement côté serveur : la table est une étape d’addition « x… » (aucune migration) */
  assert.deepEqual(J(E.wire("mult", "x7c")), { activity: "addition", level: "x7c" });
  assert.deepEqual(J(E.unwire("addition", "x7c")), { act: "mult", id: "x7c" });
  assert.deepEqual(J(E.unwire("addition", "a7")), { act: "addition", id: "a7" });
  assert.ok(E.MULT.levels.every(l => /^[a-z0-9_-]{1,20}$/.test(l.id)), "chaque étape passe le contrôle du serveur (lab_student_submit_round)");
  ok("rangement : une étape de table voyage comme une étape d’addition « x… » et revient en étape de multiplication");

  const port = 8853, url = "http://127.0.0.1:" + port, shots = process.env.CAPTURES || "";
  const server = spawn("python3", ["-u", "-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")], { stdio: ["ignore", "pipe", "ignore"] });
  let browser;
  try {
    await require("./serveur_essai").pret(server, port);
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
    const local = p => { p.out = []; return p.route("**/*", r => { const u = r.request().url(); if (u.startsWith(url + "/")) return r.continue(); p.out.push(r.request().method() + " " + u); return r.abort(); }); };   /* rien ne sort du site de test (tout appel extérieur est coupé et noté) */
    const shot = async (p, name) => { if (shots) await p.screenshot({ path: path.join(shots, name + ".png"), fullPage: false }); };

    /* =============================== la « base » tenue par le test =============================== */
    const DB = {
      settings: null,   /* teacher_zoo_settings.settings de t1 */
      doc: {},          /* student_progress.progress de chaque élève (mémoire des tables : doc.mult) */
      lab: {}           /* lab_calc_progress de chaque élève (format du serveur : addition:x…) */
    };
    const lv = ok => ({ r: 1, q: 10, c: 9, ok: ok == null ? 1 : ok, last: "2026-12-01T10:00:00+00" });
    ["s1", "s2"].forEach(sid => {
      DB.doc[sid] = { avatar: sid === "s1" ? "🦊" : "🐼", results: [{ sid: "l", lv: 1, mclm: 22 }], listen: { done: ["voy"] } };
      DB.lab[sid] = { levels: { "nombres:n10": lv(), "nombres:c100": lv(), "nombres:c1": lv() }, hist: [], nums: {}, calcs: {} };
    });

    /* =============================== espace enseignant =============================== */
    async function teacher(o) {
      o = o || {};
      const ctx = await browser.newContext({ viewport: o.vp || { width: 1300, height: 950 }, reducedMotion: "reduce", hasTouch: !!o.touch });
      const p = await ctx.newPage(); p.errors = [];
      p.on("pageerror", e => p.errors.push(e.message));
      await local(p);
      await p.addInitScript(a => {
        localStorage.setItem("sb-test-auth-token", JSON.stringify({ access_token: "x" }));
        if (a.settings) { window.__carteFixture = { gs: [], progress: {} }; sessionStorage.setItem("fake-zoo-settings", JSON.stringify({ settings: a.settings })); }
      }, { settings: o.settings || null });
      await p.goto(url + "/enseignants-test.html?" + (o.role === "admin" ? "" : "teacher=1&") + "role=" + (o.role || "teacher") + "&pedago=1", { waitUntil: "domcontentloaded", timeout: 60000 });   /* « teacher » dans l’adresse = compte enseignant (faux serveur) */
      await p.waitForFunction(() => window.CalcTeacher && window.CalcTeacher.multCard && window.__lab && window.pedaTracks);
      await p.evaluate(a => {
        Object.keys(a.tracks || {}).forEach(id => { window.pedaTracks[id] = { calcul: a.tracks[id] }; });
        Object.keys(a.docs || {}).forEach(id => { window.__auth.progress[id] = { student_id: id, progress: JSON.parse(JSON.stringify(a.docs[id])), updated_at: "2026-12-16T08:00:00Z", pending_coins: 0, given_vouchers: [] }; });
        if (a.labs) window.__lab.teacherProgress = JSON.parse(JSON.stringify(a.labs));
      }, { tracks: o.tracks || {}, docs: o.docs || null, labs: o.labs || null });
      await p.locator('.teacher-nav [data-tab="pedagogie"]').evaluate(el => el.click());
      await p.locator(".pb-kid").first().waitFor();
      return p;
    }
    const settingsOf = p => p.evaluate(() => JSON.parse(JSON.stringify((window.__auth.zooSettings || {}).settings || {})));
    async function settingsWhen(p, test, label) {
      for (let k = 0; k < 60; k++) { const s = await settingsOf(p); if (test(s)) return s; await sleep(150); }
      throw new Error("réglages jamais enregistrés : " + label);
    }
    async function kid(p, name) { await p.locator(".pb-kid", { hasText: name }).first().click(); await p.locator(".pb-c1reg").waitFor(); }
    const maths = p => p.locator(".pb-c1card", { hasText: "Maths" });

    console.log("\n=== A. Enseignant : images réservées, tables choisies, table donnée ===");
    let T = await teacher({ tracks: { s1: "ce1", s2: "ce1" } });
    let S1 = await settingsWhen(T, s => s.multScenes && s.multScenes.s && s.multScenes.s.s1 != null && s.multScenes.s.s2 != null, "images réservées");
    const ord = S1.multScenes.o.c1, scA = S1.multScenes.s.s1, scB = S1.multScenes.s.s2;
    assert.deepEqual(ord.slice().sort((a, b) => a - b), Array.from({ length: 15 }, (x, i) => i), "ordre des 15 images de la classe : chacune une fois");
    assert.notEqual(scA, scB, "deux élèves de la classe : deux images différentes");
    assert.deepEqual(Object.keys(S1.multScenes.s).sort(), ["s1", "s2"], "seuls les élèves de CE1 de la classe ont une image réservée");
    assert.deepEqual(Object.keys(S1.multScenes.o), ["c1"], "ordre tiré pour cette classe seulement");
    assert.equal(S1.tracks.s1.calcul, "ce1"); assert.equal(S1.tracks.s2.calcul, "ce1");
    ok("Ma classe : une image du lionceau réservée à chaque élève de CE1 (lea : " + (scA + 1) + ", leo : " + (scB + 1) + "), sans doublon, ordre tiré au hasard pour la classe");

    /* tables proposées : Pédagogie › Maths › niveau CE1 (même entrée que la tuile « Apprendre les tables de multiplication ») */
    await T.evaluate(() => window.CalcTeacher.moduleOpen("prog-ce1"));
    await T.locator('input[data-table="12"]').waitFor();
    assert.equal(await T.locator("input[data-table]").count(), 12, "12 tables proposées au choix");
    assert.deepEqual(await T.locator("input[data-table]").evaluateAll(l => l.map(x => +x.getAttribute("data-table"))), [1, 2, 10, 5, 3, 4, 8, 9, 6, 7, 11, 12], "dans l’ordre validé");
    await T.locator('input[data-table="12"]').click();
    let S2 = await settingsWhen(T, s => s.ce1 && s.ce1.calcul && s.ce1.calcul.mult, "table de 12 décochée");
    assert.deepEqual(S2.ce1.calcul.mult.tables, [1, 2, 10, 5, 3, 4, 8, 9, 6, 7, 11]);
    await T.locator("button", { hasText: "↩️ Toutes les tables" }).click();
    S2 = await settingsWhen(T, s => !s.ce1 || !s.ce1.calcul || !s.ce1.calcul.mult, "retour à toutes les tables");
    await T.locator('input[data-table="11"]').click(); await T.locator('input[data-table="12"]').click();
    S2 = await settingsWhen(T, s => s.ce1 && s.ce1.calcul && s.ce1.calcul.mult && s.ce1.calcul.mult.tables.length === 10, "tables de 11 et 12 décochées");
    assert.deepEqual(S2.ce1.calcul.mult.tables, [1, 2, 10, 5, 3, 4, 8, 9, 6, 7]);
    assert.match(await T.locator(".pb-gssum").last().innerText(), /10 tables, 55 étapes de multiplication/);
    assert.deepEqual(J(S2.multScenes), J(S1.multScenes), "choisir les tables ne change pas les images");
    ok("tables proposées : décocher, « ↩️ Toutes les tables », puis sans 11 ni 12 (10 tables, 55 étapes) ; réglage de la classe gardé");
    /* Visualiser une étape : la vraie page de l’élève en aperçu, sans compte ni écriture */
    await T.locator('select[aria-label="Étape de multiplication à visualiser"]').selectOption("x3d");
    await T.locator(".exercise-preview-actions", { has: T.locator('select[aria-label="Étape de multiplication à visualiser"]') }).locator("button", { hasText: "Visualiser" }).click();
    const pf = T.frameLocator("dialog.exercise-preview iframe");
    await pf.locator(".mult-eq, .mult-demo").first().waitFor({ timeout: 20000 });
    const prevTxt = (await pf.locator("#view").innerText()).replace(/\s+/g, " ");
    assert.match(prevTxt, /Regarde l’exemple|×/, "aperçu : l’exemple ou la question de la table de 3");
    await T.locator("dialog.exercise-preview button", { hasText: "Fermer" }).click();
    assert.equal(await T.evaluate(() => Object.keys(localStorage).filter(k => /^zoo_mult_file_/.test(k)).length), 0, "aperçu : rien sur la tablette");
    ok("Visualiser « Table de 3 : le nombre qui manque » : la page de l’élève en aperçu, rien d’enregistré");
    /* Contenu des exercices : la table et une série possible */
    await T.evaluate(() => window.CalcTeacher.moduleOpen("contenu", "mult", "x5c"));
    await T.locator("text=Proposer cette table aux élèves du parcours CE1").first().waitFor({ timeout: 10000 });
    const cont = (await T.locator("#calcSettings").innerText()).replace(/\s+/g, " ");
    assert.match(cont, /Table de 5/); assert.match(cont, /Ce que voit l’élève/);
    ok("Contenu des exercices : la table de 5, ses étapes, une série possible et ce que voit l’élève");

    /* table donnée à leo : fiche › 🎯 Insérer un exercice › ➕ Exercice de maths */
    await T.locator('.teacher-nav [data-tab="pedagogie"]').evaluate(el => el.click());
    await T.locator(".pb-kid").first().waitFor();
    await kid(T, "leo");
    await T.locator(".pb-c1big.b1").click();
    await T.locator(".pb-c1pick button", { hasText: "Exercice de maths" }).click();
    const form = T.locator("form.pb-assign");
    assert.deepEqual(await form.locator('select[aria-label="Activité de calcul"] option').evaluateAll(l => l.map(o => o.value)), ["cubes", "voisin", "dizaines", "mult", "echecs"], "élève de CE1 : les activités du cahier de maths, la multiplication (et les échecs)");
    await form.locator('select[aria-label="Activité de calcul"]').selectOption("mult");
    assert.equal(await form.locator('select[aria-label="Étape de calcul"] optgroup').count(), 12, "une liste par table");
    await form.locator('select[aria-label="Étape de calcul"]').selectOption("x5c");
    const callsBefore = await T.evaluate(() => window.__lab.calls.length);
    await form.locator('button[type="submit"]').click();
    let S3 = await settingsWhen(T, s => s.multGiven && s.multGiven.s2, "table donnée à leo");
    await T.locator(".pb-c1big.b1", { hasText: "maths : 1 en cours" }).waitFor({ timeout: 10000 });   /* la fiche annonce l’exercice de maths en cours */
    assert.equal(S3.multGiven.s2.id, "x5c"); assert.ok(S3.multGiven.s2.ts > 0);
    assert.ok(!(await T.evaluate(n => window.__lab.calls.slice(n), callsBefore)).includes("lab_teacher_assign"), "aucun exercice écrit au serveur du Calcul (sa liste n’accepte que les étapes du CP)");
    assert.deepEqual(J(S3.multScenes), J(S1.multScenes), "donner une table ne change pas les images");
    assert.equal(S3.multGiven.s1, undefined, "rien pour lea");
    ok("table donnée à leo (Table de 5 : dans le désordre), gardée dans les réglages de l’enseignant, rien d’autre de changé");
    assert.deepEqual(T.errors, [], "enseignant : aucune erreur");
    DB.settings = S3;
    await T.context().close();

    /* collègue : un admin qui ouvre la classe d’un autre enseignant ne lui réserve rien et ne touche pas ses réglages */
    const AD = await teacher({ role: "admin", tracks: { s1: "ce1", s2: "ce1", s3: "ce1" } });
    await settingsWhen(AD, s => s.multScenes && s.multScenes.s && s.multScenes.s.s1 != null, "images de sa propre classe");
    const pickSel = AD.locator(".pb-head select").first();
    if (await pickSel.count()) {
      const val = await pickSel.evaluate(s => { const o = Array.from(s.options).find(x => /Autre/.test(x.textContent)); return o ? o.value : null; });
      assert.ok(val, "la classe du collègue est dans la liste de l’admin");
      await pickSel.selectOption(val); await sleep(1500);
      assert.match((await AD.locator(".pb-scope").innerText()), /Zoé/, "classe du collègue affichée");
    } else assert.fail("liste des classes absente pour l’admin");
    const SA = await settingsOf(AD);
    assert.ok(!SA.multScenes.o.c2 && SA.multScenes.s.s3 == null, "aucune image réservée dans la classe d’un collègue");
    assert.ok(!(await AD.evaluate(() => (window.__auth.upserts || []).some(u => JSON.stringify(u).indexOf('"c2"') >= 0 || JSON.stringify(u).indexOf("s3") >= 0))), "aucun enregistrement pour la classe ou l’élève du collègue");
    assert.deepEqual(AD.errors, [], "admin : aucune erreur");
    ok("collègue : ouvrir sa classe (admin) ne réserve rien et n’écrit rien pour elle");
    await AD.context().close();

    /* =============================== élèves (même tablette pour les deux) =============================== */
    const tablet = await browser.newContext({ viewport: { width: 1024, height: 768 }, reducedMotion: "reduce" });
    async function pupil(sid, o) {
      o = o || {};
      const p = await (o.ctx || tablet).newPage(); p.errs = [];
      p.on("pageerror", e => p.errs.push(e.message));
      await local(p);
      await p.addInitScript(a => {
        window.SpeechSynthesisUtterance = function (t) { this.text = t; };
        let stub = { speak: function (u) { if (u.onend) setTimeout(u.onend, 5); }, cancel: function () {}, getVoices: function () { return []; }, speaking: false, pending: false, addEventListener: function () {} };
        if (a.voice) {   /* voix « réaliste » : chaque phrase dure 1,5 s et se note (__said) ; couper la voix se note aussi (__cut) */
          let cur = null, tm = 0; window.__said = []; window.__cut = 0;
          stub = { speaking: false, pending: false, getVoices: function () { return []; }, addEventListener: function () {},
            speak: function (u) { window.__said.push(String(u.text)); clearTimeout(tm); stub.speaking = true; cur = u; tm = setTimeout(function () { stub.speaking = false; const c = cur; cur = null; if (c && c.onend) c.onend(); }, 1500); },
            cancel: function () { window.__cut++; clearTimeout(tm); const c = cur; cur = null; stub.speaking = false; if (c) setTimeout(function () { if (c.onerror) c.onerror({ error: "interrupted" }); else if (c.onend) c.onend(); }, 0); } };
        }
        try { Object.defineProperty(window, "speechSynthesis", { value: stub, configurable: true }); } catch (e) {}
        if (a.legacy) { try { delete window.PointerEvent; } catch (e) {} window.PointerEvent = undefined; }
        if (a.queue) localStorage.setItem("zoo_mult_file_" + a.sid, JSON.stringify(a.queue));   /* séries restées sur la tablette */
        window.__labSeed = function (lab) {
          const me = { student_id: a.sid, class_id: "c1", nickname: a.name };
          window.__labApi.student_session_profile = function () { return me; };
          lab.teacherFx = a.settings; lab.doc = a.doc; lab.version = a.version || 5;
          lab.me.levels = a.lab.levels; lab.me.hist = a.lab.hist; lab.me.nums = a.lab.nums || {}; lab.me.calcs = a.lab.calcs || {};
          if (a.saveFail) lab.saveFail = a.saveFail;
          if (a.saveLost) lab.saveLost = a.saveLost;
          lab.realWallet = { coins: 0, credits: 0 }; lab.doc.coins = 0; lab.doc.credits = 0;
        };
      }, { sid, name: sid === "s1" ? "lea" : "leo", settings: o.settings || DB.settings, doc: J(o.doc || DB.doc[sid]), lab: J(o.lab || DB.lab[sid]), legacy: !!o.legacy, saveFail: o.saveFail || 0, saveLost: o.saveLost || 0, queue: o.queue || null, voice: !!o.voice });
      await p.goto(url + "/labo-calcul-test.html?" + (o.q || "x=1"));
      await p.locator(".home-next, .big-btn").first().waitFor({ timeout: 20000 });
      await sleep(400);
      if (await p.locator(".home-welcome .go-next").count()) { await p.locator(".home-welcome .go-next").first().click(); await sleep(200); }
      return p;
    }
    /* l’état « serveur » de la page, rangé dans la base du test */
    async function serverOf(p) { return p.evaluate(() => { const L = window.__lab; return JSON.parse(JSON.stringify({ levels: L.me.levels, hist: L.me.hist, nums: L.me.nums, calcs: L.me.calcs, doc: L.doc, saves: L.saves, version: L.version, practice: L.practice, practiceDoc: L.practiceDoc, refused: L.refused, calls: L.calls })); }); }
    async function keep(p, sid) { const s = await serverOf(p); DB.doc[sid] = s.doc; DB.lab[sid] = { levels: s.levels, hist: s.hist, nums: s.nums, calcs: s.calcs }; delete DB.doc[sid].coins; delete DB.doc[sid].credits; return s; }
    const home = async p => {   /* le gros bouton de « Ma mission » (revient d’abord à l’accueil si besoin) */
      if (!(await p.locator(".home-next").first().isVisible().catch(() => false))) await goHome(p);
      await p.locator(".home-next").first().waitFor({ timeout: 15000 });
      return (await p.locator(".home-next").first().innerText()).replace(/\s+/g, " ");
    };
    /* la question affichée, lue dans la série en cours (window.__R du site de test) */
    const cur = p => p.evaluate(() => { const R = window.__R, q = R && R.qs && R.qs[R.i]; return q && document.querySelector(".mult-eq") ? JSON.parse(JSON.stringify({ i: R.i, n: R.qs.length, lv: R.lv, type: q.type, a: q.a, b: q.b, p: q.p, answer: q.answer, bonus: !!q.bonus, table: q.table })) : null; });
    async function tapN(p, v, tap) { const b = p.locator(".choices .choice:not([disabled])", { hasText: new RegExp("^" + v + "$") }).first(); if (tap) await b.tap(); else await b.click(); }
    async function wrongTap(p, good) { await p.evaluate(g => { const b = Array.from(document.querySelectorAll(".choices .choice")).filter(x => !x.disabled && x.textContent !== String(g))[0]; b.click(); }, good); await sleep(120); }
    /* joue la série affichée jusqu’au bout ; plan(q) → {help, wrong, swap} ; renvoie les faits comme les compte la règle (clean = juste du 1er coup, sans aide) */
    async function playSeries(p, plan, tap) {
      if (await p.locator(".mult-demo").count()) { await p.locator(".mult-demo .go-next").first().click({ force: true }); await sleep(250); }
      const facts = [], log = [];
      for (let guard = 0; guard < 20; guard++) {
        let q = null; for (let w = 0; w < 50 && !(q = await cur(p)); w++) await sleep(100);
        if (!q) break;
        const how = (plan && plan(q)) || {};
        if (how.help) { await p.locator(".exo-tool", { hasText: "Je m’aide" }).click(); await sleep(80); }
        let x = q.a, y = q.b;
        if (q.type === "pair") {
          if (how.wrong) { await tapN(p, q.a, tap); await tapN(p, q.b === 12 ? 11 : q.b + 1, tap); await sleep(1100); }
          if (how.swap) { x = q.b; y = q.a; }
          await tapN(p, x, tap); await sleep(60); if (x === y) await sleep(40); await tapN(p, y, tap);
        } else {
          if (how.wrong) await wrongTap(p, q.answer);
          await tapN(p, q.answer, tap);
        }
        facts.push({ a: x, b: y, clean: !how.help && !how.wrong }); log.push(q);
        for (let w = 0; w < 60; w++) { await sleep(100); const n = await cur(p); if (!n || n.i !== q.i) break; }
      }
      return { facts, log };
    }
    /* après la dernière question : éclosion, roue, jusqu’au bilan */
    async function toBilan(p) {   /* p.seen : les écrans traversés avant le bilan (« evo » = éclosion, « roue ») */
      p.seen = [];
      for (let k = 0; k < 120; k++) {
        await sleep(150);
        const st = await p.evaluate(() => {
          const vis = n => !!n && !n.hidden && n.offsetParent !== null;
          const evo = document.querySelector(".evo"), go = evo && evo.querySelector(".evo-acts .go-next"), hub = document.querySelector(".reward-wheel-hub");
          let done = null; Array.from(document.querySelectorAll("#view button")).forEach(b => { if (b.textContent === "Continuer" && vis(b)) done = b; });
          if (document.querySelector(".bstars")) return "bilan";
          if (evo) { if (go && vis(go)) { go.click(); return "evo"; } const stg = evo.querySelector(".evo-stage"); if (stg) stg.click(); return "evo"; }
          if (done && hub) { done.click(); return "roue"; }
          if (hub && vis(hub) && !hub.disabled) { hub.click(); return "roue"; }
          if (Array.from(document.querySelectorAll("#view button")).some(b => b.textContent === "Réessayer")) return "réessayer";
          return "attente";
        });
        if (st === "evo" || st === "roue") p.seen.push(st);
        if (st === "bilan" || st === "réessayer") return st;
      }
      return "perdu";
    }
    async function bilanText(p) { await sleep(500); return (await p.locator("#view").innerText()).replace(/\s+/g, " "); }
    async function goHome(p) { await p.evaluate(() => { const b = document.querySelector('[data-go="home"]'); if (b) b.click(); }); await sleep(450); }
    async function puzzle(p) {
      await p.evaluate(() => document.querySelector('[data-go="reconnues"]').click());
      await p.locator(".mp:not(.mp-compact) .mp-sq").first().waitFor();
      return p.evaluate(() => { const g = document.querySelector(".mp:not(.mp-compact)"); return { op: g.querySelectorAll(".mp-c.op").length, v1: g.querySelectorAll(".mp-c.v1").length, v0: g.querySelectorAll(".mp-c.v0").length, pic: g.querySelector(".mp-pic").style.backgroundImage, head: g.querySelector(".mp-head").textContent }; });
    }
    const sceneOfPic = s => { const m = /scene-(\d\d)\.svg/.exec(s || ""); return m ? +m[1] - 1 : null; };
    function sameMastery(mem, M, label) {
      for (let a = 1; a <= 12; a++) for (let b = a; b <= 12; b++) assert.equal(E.multInfo(mem, a, b).mastered, M.mastered(a + "x" + b), label + " : " + a + " × " + b);
    }

    console.log("\n=== B. lea (s1) : les 4 paliers de la table de 2 par « Ma mission », le puzzle ===");
    const Ma = model(), Mb = model();
    let A = await pupil("s1");
    assert.match(await home(A), /Multiplier par 1/, "après les nombres jusqu’à 199 : × 1, très court");
    assert.equal(await A.locator(".card", { hasText: "Exercice donné par ton enseignant" }).count(), 0, "pas de table donnée à lea");
    await shot(A, "mult-1024-accueil");
    const plans = {
      x1: null,
      x2a: q => q.i === 0 ? { help: true } : q.i === 1 ? { wrong: true } : null,      /* une aide, une erreur : ces deux calculs ne comptent pas cette fois */
      x2b: null, x2c: null, x2d: null,
      x2e: q => (q.i % 2 ? { swap: true } : null)                                     /* les deux nombres, écrits dans un sens ou dans l’autre */
    };
    const order = ["x1", "x2a", "x2b", "x2c", "x2d", "x2e"];
    let saves = 0;
    for (const id of order) {
      const before = await serverOf(A);
      await A.locator(".home-next").first().click({ force: true }); await sleep(400);
      const r = await playSeries(A, plans[id]);
      assert.ok(r.log.length >= 6 && r.log.length <= 8, id + " : série de 6 à 8 questions (" + r.log.length + ")");
      assert.ok(r.log.every(q => q.lv === id), id + " : la mission a lancé cette étape");
      const info = E.levelInfo("mult", id);
      if (info.part === "a" || info.part === "b") assert.ok(r.log.every(q => q.type === "prod" && q.a === 2 && !q.bonus) && r.log.map(q => q.b).join() === (info.part === "a" ? "1,2,3,4,5,6" : "7,8,9,10,11,12"), id + " : la table dans l’ordre");
      if (info.part === "c") { const base = r.log.filter(q => !q.bonus); assert.ok(base.length === 6 && base.every(q => q.type === "prod" && (q.a === 2 || q.b === 2)), id + " : 6 produits de la table, dans le désordre, + rappels"); }
      if (info.part === "d") { assert.ok(r.log.every(q => q.type === "hole"), id + " : le nombre qui manque"); }
      if (info.part === "e") { assert.ok(r.log.every(q => q.type === "pair"), id + " : les deux nombres"); }
      const st = await toBilan(A);
      assert.equal(st, "bilan", id + " : bilan atteint");
      const txt = await bilanText(A);
      Ma.series(r.facts);
      const s = await serverOf(A);
      saves++;
      assert.equal(s.saves, saves, id + " : une seule sauvegarde de la mémoire par série (" + s.saves + ")");
      assert.ok(s.levels["addition:" + id] && !s.levels["mult:" + id], id + " : rangée par le serveur comme étape d’addition « " + id + " »");
      assert.ok((s.levels["addition:" + id].ok || 0) >= 1, id + " : série réussie");
      assert.equal(s.doc.mult.sc, scA, id + " : image de lea = celle réservée par l’enseignant");
      sameMastery(s.doc.mult, Ma, id);
      ["avatar", "results", "listen"].forEach(k => assert.deepEqual(s.doc[k], before.doc[k], id + " : la progression de lecture (« " + k + " ») revient telle quelle"));
      if (Ma.cells() > E.multStats(before.doc.mult).cells) assert.match(txt, /Regarde ton image : \d+ nouvelles? cases?/, id + " : les cases gagnées sont annoncées");
      console.log("    " + id + " : " + r.log.length + " questions, " + E.multStats(s.doc.mult).cells + " cases dévoilées");
      await goHome(A);
    }
    await keep(A, "s1");
    const pz = await puzzle(A);
    assert.equal(pz.op, Ma.cells(), "le puzzle de lea montre exactement les cases maîtrisées selon la règle (" + pz.op + ")");
    assert.equal(sceneOfPic(pz.pic), scA, "derrière le tableau : l’image réservée à lea");
    assert.ok(Ma.cells() > 0, "des cases sont dévoilées");
    assert.equal(Ma.mastered("2x2"), true, "2 × 2 : carré réussi sans aide dans deux séries");
    /* 2 × 7 : vu dans l’ordre (x2b), le désordre (x2c), le nombre qui manque (x2d) : dévoilé seulement si 7 × 2 a aussi été réussi */
    const i27 = E.multInfo(DB.doc.s1.mult, 2, 7);
    assert.equal(i27.mastered, i27.n >= 2 && i27.o === 3, "2 × 7 : les deux sens sont exigés");
    await shot(A, "mult-1024-puzzle-lea");
    ok("lea : × 1, table de 2 en ordre (2 séries), désordre + rappels, nombre qui manque, les deux nombres ; chaque série rangée « addition:x… », une sauvegarde par série ; puzzle = règle recalculée (" + Ma.cells() + " cases)");
    /* une aide ou une erreur ne compte pas ; la répétition dans une même série non plus : vérifié sur la règle recalculée */
    const firstA = (await serverOf(A)).doc.mult.f;
    assert.ok(Object.keys(firstA).every(k => firstA[k][0] <= order.length), "jamais plus d’un compte par série");
    ok("règle du puzzle : deux séries distinctes sans aide ET les deux sens (carré : un seul), sinon la case reste sous l’ardoise");
    assert.match(await home(A), /200 à 299/, "la révision de la table de 2 attend : la mission passe aux nombres suivants");
    assert.deepEqual(A.errs, [], "lea : aucune erreur de page");
    await A.close();

    console.log("\n=== C. leo (s2), même tablette : table donnée en tête, son image à lui ===");
    let B = await pupil("s2");
    assert.equal(await B.locator(".card", { hasText: "Exercice donné par ton enseignant" }).count(), 1, "la table donnée est annoncée");
    assert.match(await home(B), /Table de 5/, "la table donnée passe en tête de « Ma mission »");
    await B.locator(".home-next").first().click({ force: true }); await sleep(400);
    let rb = await playSeries(B, null);
    assert.ok(rb.log.every(q => q.lv === "x5c"), "leo joue « Table de 5 : dans le désordre »");
    assert.equal(await toBilan(B), "bilan");
    Mb.series(rb.facts);
    await goHome(B);
    let sb = await keep(B, "s2");
    assert.equal(sb.doc.mult.gd >= DB.settings.multGiven.s2.ts, true, "table donnée faite (gd)");
    assert.equal(sb.doc.mult.sc, scB, "image de leo = celle réservée pour lui");
    assert.notEqual(sb.doc.mult.sc, DB.doc.s1.mult.sc, "lea et leo : deux images différentes");
    assert.equal(await B.locator(".card", { hasText: "Exercice donné par ton enseignant" }).count(), 0, "table faite : plus annoncée");
    assert.match(await home(B), /Multiplier par 1/, "puis sa mission reprend où il en est");
    const pzb = await puzzle(B);
    assert.equal(sceneOfPic(pzb.pic), scB, "le puzzle de leo montre son image à lui");
    assert.equal(pzb.op, Mb.cells(), "puzzle de leo : sa règle à lui (" + pzb.op + ")");
    const leoKeys = new Set(rb.facts.map(x => Math.min(x.a, x.b) + "x" + Math.max(x.a, x.b)));
    assert.ok(Object.keys(sb.doc.mult.f).every(k => leoKeys.has(k)), "mémoire de leo = ses réponses seulement (rien de lea)");
    assert.equal(await B.evaluate(() => localStorage.getItem("zoo_mult_file_s1")), null, "rien en attente pour lea sur la tablette");
    await shot(B, "mult-1024-puzzle-leo");
    assert.deepEqual(B.errs, [], "leo : aucune erreur de page");
    ok("leo : table donnée en tête de mission, faite à la première série réussie, puis la mission normale ; image à lui, mémoire à lui");
    await B.close();

    console.log("\n=== D. Persistance, révision après le délai, file de la tablette, idempotence ===");
    A = await pupil("s1");
    const pz2 = await puzzle(A);
    assert.equal(pz2.op, pz.op, "lea revient : mêmes cases dévoilées");
    assert.equal(sceneOfPic(pz2.pic), scA, "même image");
    assert.equal((await serverOf(A)).saves, 0, "ouvrir la page n’écrit rien");
    await A.close();
    /* l’enseignant change la réservation : l’image déjà fixée de lea ne change jamais */
    const moved = J(DB.settings); moved.multScenes.s.s1 = (scA + 1) % 15 === scB ? (scA + 2) % 15 : (scA + 1) % 15;
    A = await pupil("s1", { settings: moved });
    assert.equal(sceneOfPic((await puzzle(A)).pic), scA, "réservation changée ensuite : l’image de lea reste la même (fixée à sa première série)");
    await A.close();
    /* quatre jours plus tard : la révision de la table de 2 est proposée, avant les nombres */
    const old = new Date(Date.now() - 4 * DAY).toISOString().slice(0, 19) + "+00";
    Object.keys(DB.lab.s1.levels).forEach(k => { if (/^addition:x/.test(k)) DB.lab.s1.levels[k].last = old; });
    A = await pupil("s1");
    assert.match(await home(A), /révise|Je révise/i, "4 jours après : « Je révise » la table de 2");
    await A.locator(".home-next").first().click({ force: true }); await sleep(400);
    let rr = await playSeries(A, null);
    assert.ok(rr.log.length === 8 && rr.log.every(q => q.lv === "x2r"), "révision : 8 questions");
    assert.equal(await toBilan(A), "bilan");
    Ma.series(rr.facts);
    await goHome(A);
    let sa = await keep(A, "s1");
    sameMastery(sa.doc.mult, Ma, "après la révision");
    assert.doesNotMatch(await home(A), /révise/i, "révision faite : la mission continue");
    ok("rechargement : mêmes cases, même image ; réservation changée ensuite sans effet ; révision proposée après le délai puis faite");
    /* réseau coupé pendant la sauvegarde : la série reste sur la tablette, puis part une seule fois (étape « 200 à 299 » déjà faite : la suite est la table de 10) */
    await A.close();
    DB.lab.s1.levels["nombres:c2"] = lv();
    A = await pupil("s1", { saveFail: 99 });
    await A.locator(".home-next").first().click({ force: true }); await sleep(400);
    const stepQ = (await cur(A)) || {};
    const rq = await playSeries(A, null);
    assert.equal(await toBilan(A), "bilan");
    await sleep(600);
    const sq = await serverOf(A);
    const queued = await A.evaluate(() => JSON.parse(localStorage.getItem("zoo_mult_file_s1") || "[]"));
    assert.equal(queued.length, 1, "série en attente sur la tablette (réseau coupé)");
    assert.deepEqual(J(sq.doc.mult), J(DB.doc.s1.mult), "rien d’écrit dans la mémoire du serveur");
    await keep(A, "s1");   /* le serveur a rangé la série (étape), pas la mémoire */
    await A.close();
    /* leo prend la tablette entre-temps : la série de lea ne part pas chez lui */
    B = await pupil("s2");
    await sleep(800);
    const sb2 = await serverOf(B);
    assert.equal(sb2.saves, 0, "leo : rien d’envoyé (la file de lea n’est pas la sienne)");
    assert.equal(await B.evaluate(() => JSON.parse(localStorage.getItem("zoo_mult_file_s1") || "[]").length), 1, "la série de lea attend toujours");
    assert.deepEqual(J((await puzzle(B)).op), J(pzb.op), "le puzzle de leo n’a pas bougé");
    await B.close();
    /* lea revient : la série en attente part, une seule fois */
    A = await pupil("s1");
    await sleep(1200);
    let s5 = await serverOf(A);
    Ma.series(rq.facts);
    assert.equal(s5.saves, 1, "la série en attente est envoyée à l’ouverture");
    assert.equal(await A.evaluate(() => localStorage.getItem("zoo_mult_file_s1")), null, "file vidée");
    sameMastery(s5.doc.mult, Ma, "file envoyée");
    await keep(A, "s1");
    await A.close();
    A = await pupil("s1");
    await sleep(1000);
    s5 = await serverOf(A);
    assert.equal(s5.saves, 0, "rouvrir : rien n’est renvoyé");
    sameMastery(s5.doc.mult, Ma, "rouvrir");
    ok("réseau coupé : la série attend sur la tablette (" + (stepQ.lv || "?") + "), ne part pas chez leo, part une seule fois au retour de lea");
    /* réponse du serveur perdue : « Réessayer » ne compte pas la série deux fois */
    await A.evaluate(() => { window.__lab.lostOnce = true; });
    await A.locator(".home-next").first().click({ force: true }); await sleep(400);
    const rl = await playSeries(A, null);
    let st6 = await toBilan(A);
    if (st6 === "réessayer") { await A.locator("#view button", { hasText: "Réessayer" }).click(); st6 = await toBilan(A); }
    assert.equal(st6, "bilan", "après « Réessayer », le bilan");
    Ma.series(rl.facts);
    await goHome(A); await sleep(500);
    const s6 = await serverOf(A);
    sameMastery(s6.doc.mult, Ma, "réponse perdue");
    const k0 = Object.keys(s6.doc.mult.f)[0];
    assert.ok(s6.doc.mult.done.length <= 100 && s6.doc.mult.done.every(x => x.length === 16), "journal des séries comptées borné (100 identifiants courts)");
    ok("réponse du serveur perdue puis « Réessayer » : la série est comptée une fois (" + rl.log[0].lv + ", clé " + k0 + ")");
    await keep(A, "s1");
    assert.deepEqual(A.errs, [], "lea : aucune erreur");
    await A.close();

    console.log("\n=== E. Mode Maison et hors classe : jamais la mémoire ni le puzzle de la classe ===");
    const before = J(DB.doc.s1.mult), levelsBefore = J(DB.lab.s1.levels);
    A = await pupil("s1", { q: "maison=1" });
    await A.locator(".home-next").first().click({ force: true }); await sleep(400);
    const playedM = await playSeries(A, null); assert.equal(await toBilan(A), "bilan"); await sleep(600);
    assert.ok(playedM.log.length >= 6, "Maison : une série entière est jouée");
    assert.ok(!A.seen.includes("roue"), "Maison : pas de roue (l’animal de la copie d’entraînement peut éclore, comme pour les autres activités : décision du 09/12/2026)");
    let sm = await serverOf(A);
    assert.equal(sm.saves, 0, "Maison : aucune sauvegarde de la mémoire");
    assert.deepEqual(J(sm.doc.mult), before, "Maison : mémoire des tables intacte");
    assert.deepEqual(J(sm.levels), levelsBefore, "Maison : étapes de la classe intactes (copie d’entraînement)");
    assert.equal(await A.evaluate(() => localStorage.getItem("zoo_mult_file_s1")), null, "Maison : rien en attente sur la tablette");
    assert.equal(await A.locator(".mult-new .mp").count(), 0, "Maison : pas de puzzle dans le bilan");
    await A.close();
    ok("Mode Maison : la série est jouée, rien n’entre dans la mémoire des tables ni dans les étapes de la classe");
    /* hors classe : l’enseignant attribue une table (catalogue, spec du serveur) ; elle est jouable et marquée faite, sans toucher au puzzle */
    T = await teacher({ tracks: { s1: "ce1", s2: "ce1" }, settings: DB.settings, docs: { s1: DB.doc.s1, s2: DB.doc.s2 }, labs: { s1: DB.lab.s1, s2: DB.lab.s2 } });
    await settingsWhen(T, s => s.multScenes && s.multScenes.s && s.multScenes.s.s1 === scA, "réglages rechargés");
    const outSpec = await T.evaluate(() => { const k = window.CalcTeacher.outKit("s1"), a = k && k.acts.filter(x => x.id === "mult")[0]; if (!a) return null; const tg = a.targets(), t = tg.list.filter(x => x.value === "x3c")[0]; return t ? { spec: t.spec, label: k.label(t.spec), n: tg.list.length, note: tg.note } : null; });
    assert.ok(outSpec && outSpec.spec, "catalogue Hors classe : « ✖️ Multiplication (tables) » propose la table de 3 (" + JSON.stringify(outSpec) + ")");
    assert.deepEqual(outSpec.spec, { activity: "addition", level: "x3c" }, "rangée comme le serveur l’accepte (teacher_out_assign, lab__outside_guard)");
    assert.equal(outSpec.n, E.MULT.levels.length, "toutes les étapes des tables"); assert.match(outSpec.label, /Table de 3/);
    await T.context().close();
    const outCtx = await browser.newContext({ viewport: { width: 1024, height: 768 }, reducedMotion: "reduce" });
    /* la classe c1 passe en mode hors classe (réglage de Ma classe, faux serveur tools/fake-mode.js) : lundi 19 h, hors des heures de classe */
    A = await pupil("s1", { ctx: outCtx, q: "classe=c1&hcid=s1" });
    await A.evaluate(spec => { const F = window.FauxMode; F.set("c1", { protection: "auto", outside: true }); F.setNow("2026-12-07T19:00"); F.out.assign("s1", "calcul", spec); }, outSpec.spec);
    assert.deepEqual(await A.evaluate(() => { const i = window.FauxMode.info("c1"); return { mode: i.mode, out: !!i.out }; }), { mode: "home", out: true }, "la classe est hors classe (lundi 19 h)");
    await A.close();
    A = await pupil("s1", { ctx: outCtx, q: "classe=c1&hcid=s1" });
    assert.match((await A.locator("#view").innerText()).replace(/\s+/g, " "), /Table de 3/, "hors classe : la table attribuée est proposée");
    await A.locator("#view .home-next").first().click({ force: true }); await sleep(500);
    const ro = await playSeries(A, null);
    assert.ok(ro.log.length && ro.log.every(q => q.lv === "x3c"), "hors classe : on joue la table de 3");
    await toBilan(A); const tOut = await bilanText(A);
    assert.match(tOut, /Exercice fait/, "hors classe : « Exercice fait »");
    const so = await serverOf(A);
    assert.equal(so.refused, 0, "la série est acceptée par le serveur (exercice attribué hors classe)");
    assert.equal(so.saves, 0, "hors classe : aucune sauvegarde de la mémoire des tables");
    assert.deepEqual(J(so.doc.mult), before, "hors classe : mémoire et puzzle de la classe intacts");
    assert.deepEqual(J(so.levels), levelsBefore, "hors classe : étapes officielles intactes");
    assert.equal(await A.locator(".mult-new .mp").count(), 0, "hors classe : rien ne se dévoile");
    assert.equal(await A.evaluate(() => localStorage.getItem("zoo_mult_file_s1")), null, "hors classe : rien en attente");
    let outDone = null;
    for (let w = 0; w < 30 && !(outDone && outDone.done_at); w++) { outDone = await A.evaluate(() => window.FauxMode.out.view("s1").list.filter(a => a.spec.level === "x3c")[0]); if (!(outDone && outDone.done_at)) await sleep(100); }
    assert.ok(outDone && outDone.done_at, "l’enseignant verra « Fait hors classe »");
    assert.deepEqual(A.errs, [], "hors classe : aucune erreur");
    await shot(A, "mult-1024-hors-classe");
    await A.close(); await outCtx.close();
    ok("hors classe : la table attribuée est jouée et marquée faite ; ni mémoire, ni puzzle, ni étape de la classe ne bougent");

    console.log("\n=== F. Enseignant : suivi, grille sans illustration, Simuler sans effet ===");
    T = await teacher({ tracks: { s1: "ce1", s2: "ce1" }, settings: DB.settings, docs: { s1: DB.doc.s1, s2: DB.doc.s2 }, labs: { s1: DB.lab.s1, s2: DB.lab.s2 } });
    await settingsWhen(T, s => s.multScenes && s.multScenes.s && s.multScenes.s.s1 === scA, "réglages rechargés");
    await kid(T, "lea");
    const st = E.multStats(DB.doc.s1.mult);
    const fold = maths(T).locator("details.pb-mult");
    assert.equal(await fold.count(), 1, "fiche de lea : la table de multiplication");
    assert.match(await fold.locator("summary").innerText(), new RegExp(st.cells + " cases? maîtrisées? sur 144"));
    await fold.locator("summary").click();
    await fold.locator(".mp-teacher .mp-sq").waitFor();
    const tg = await fold.evaluate(d => {
      const g = d.querySelector(".mp-teacher"), pic = g.querySelector(".mp-pic"), c1 = g.querySelector(".mp-c.t1");
      return { t2: g.querySelectorAll(".mp-c.t2").length, t1: g.querySelectorAll(".mp-c.t1").length, t0: g.querySelectorAll(".mp-c.t0").length, bg: pic.style.backgroundImage, shown: getComputedStyle(pic).display !== "none",
        legend: g.querySelector(".mp-legend").textContent, labels: Array.from(g.querySelectorAll(".mp-c")).map(c => c.getAttribute("aria-label")).join("|"),
        c1bg: c1 ? getComputedStyle(c1).backgroundColor : "", list: g.querySelector(".mp-list").textContent };
    });
    let mOk = 0, mRev = 0; for (let a = 1; a <= 12; a++) for (let b = 1; b <= 12; b++) { const s = E.multState(DB.doc.s1.mult, a, b); if (s === "ok") mOk++; else if (s === "review") mRev++; }
    assert.equal(tg.t2, mOk, "maîtrisé : même nombre de cases"); assert.equal(tg.t1, mRev, "à revoir : même nombre de cases");
    assert.equal(tg.bg, "", "aucune illustration côté enseignant"); assert.equal(tg.shown, false);
    assert.match(tg.legend, /Maîtrisé/); assert.match(tg.legend, /À revoir/); assert.match(tg.legend, /Pas travaillé/);
    assert.match(tg.labels, /maîtrisé/); assert.match(tg.labels, /pas travaillé/);
    if (tg.c1bg) { const m = /rgb\((\d+), (\d+), (\d+)/.exec(tg.c1bg); assert.ok(!(+m[1] > 170 && +m[2] < 110 && +m[3] < 110), "« à revoir » n’est pas rouge (" + tg.c1bg + ")"); }
    ok("fiche de lea : tableau 12 × 12 sans illustration, " + mOk + " maîtrisées, " + mRev + " à revoir, états écrits et repères (pas de rouge)");
    /* la frise de maths de lea : étapes de nombres et de tables, la révision faite */
    const titles = await maths(T).locator(".pb-cs").evaluateAll(l => l.map(b => b.title));
    assert.ok(titles.some(t => /Table de 2/.test(t)) && titles.some(t => /Écouter|jusqu’à/.test(t)), "frise : nombres et tables");
    /* Simuler l’étape en cours : la vraie page de l’élève, rien d’écrit nulle part */
    const w0 = await T.evaluate(() => JSON.stringify([window.__auth.progress, (window.__auth.upserts || []).length, window.__lab.me, window.__lab.assignments, window.__lab.calls.filter(n => /submit|spin|assign$|claim|save/.test(n))]));
    const set0 = await settingsOf(T), out0 = T.out.length;
    const curI = await maths(T).locator(".pb-cs").evaluateAll(l => l.findIndex(b => / · en cours/.test(b.title)));
    const mi = titles.findIndex((t, i) => i >= Math.max(0, curI) && /Table de/.test(t));
    if (mi >= 0) await maths(T).locator(".pb-cs").nth(mi).click();
    await maths(T).locator('[data-pv="sim"]').click();
    await T.locator(".pv-ms").waitFor({ timeout: 30000 });
    const simKey = async () => T.evaluate(() => { const f = Array.from(document.querySelectorAll(".pv-frame")).filter(f => { try { return /labo-calcul/.test(f.contentWindow.location.pathname); } catch (e) { return false; } })[0]; return JSON.parse(JSON.stringify(f.contentWindow.ZooSim.state())); });
    const sim1 = await simKey();
    for (let i = 0; i < 5; i++) { await T.locator('[data-sim="ok"]').click(); await sleep(150); }
    const sim2 = await simKey();
    assert.ok([sim1.key, sim2.key].some(k => /^mult:x/.test(k)), "le simulateur parcourt les tables (" + sim1.key + " → " + sim2.key + ")");
    await T.locator('[data-sim="close"]').click(); await sleep(1300);
    assert.equal(await T.evaluate(() => JSON.stringify([window.__auth.progress, (window.__auth.upserts || []).length, window.__lab.me, window.__lab.assignments, window.__lab.calls.filter(n => /submit|spin|assign$|claim|save/.test(n))])), w0, "simulation : ni progression, ni série, ni mémoire");
    assert.deepEqual(await settingsOf(T), set0, "simulation : aucun réglage écrit");
    /* pendant la simulation : aucun appel vers un serveur (les polices et la bibliothèque PDF de la page, simples lectures, ne comptent pas) */
    assert.deepEqual(T.out.slice(out0).filter(x => !/^GET https:\/\/(fonts\.(googleapis|gstatic)\.com|cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net)\//.test(x)), [], "simulation : aucun appel hors du site de test");
    assert.equal(await T.evaluate(() => Object.keys(localStorage).filter(k => /^zoo_mult_file_/.test(k)).length), 0, "simulation : rien sur la tablette");
    ok("Simuler (fiche de lea) : la vraie page de l’élève parcourt les tables (" + sim1.key + " → " + sim2.key + "), rien n’est écrit");
    /* leo : table donnée faite */
    await T.locator(".pb-fback").first().click(); await T.locator(".pb-kid").first().waitFor();   /* « ⬅️ Classe » de la fiche */
    await kid(T, "leo");
    const fl = (await T.locator(".pb-c1big.b1").innerText()).replace(/\s+/g, " ");   /* « Insérer un exercice · français : … · maths : … » */
    assert.match(fl, /maths : aucun/, "leo : plus d’exercice de maths en cours (" + fl.slice(0, 160) + ")");
    const leoFold = maths(T).locator("details.pb-mult summary");
    assert.match(await leoFold.innerText(), new RegExp(E.multStats(DB.doc.s2.mult).cells + " cases? maîtrisées? sur 144"));
    assert.deepEqual(T.errors, [], "enseignant : aucune erreur");
    ok("fiche de leo : table donnée faite, sa propre grille");
    /* charte : le bloc « ✖️ Multiplication » dans le parcours de la classe (Pilotage du parcours MATH) : visible, retiré, remis, déplacé, jusqu’à « Ma mission ».
       Un parcours de classe enregistré vaut pour tous ses élèves (docs/parcours-communs) : classe CP-CE1 = blocs du CP + tables ; classe de CE1 seule = nombres + tables. */
    const savedSettings = J(DB.settings);
    async function missionWith(st) { const q = await pupil("s1", { settings: st }); const h = await home(q); assert.deepEqual(q.errs, []); await q.close(); return h; }
    const classPath = P => P.evaluate(() => { const s = ((window.__auth.zooSettings || {}).settings || {}).calcPaths; return s && s.classes && s.classes.c1 ? JSON.parse(JSON.stringify(s.classes.c1.steps)) : null; });
    const pathSaved = (P, yes) => P.waitForFunction(y => { const s = ((window.__auth.zooSettings || {}).settings || {}).calcPaths; return !!(s && s.classes && s.classes.c1) === y; }, yes, { timeout: 15000 });
    const blocksOn = P => P.locator("#calcSettings .path-block.on").evaluateAll(l => l.map(b => b.dataset.act));
    async function openClassPath(P) { await P.locator(".pb-fback").first().click({ timeout: 3000 }).catch(() => {}); await P.locator(".pb-view", { hasText: "Pilotage du parcours MATH" }).click(); await P.locator('#calcSettings .path-block.on[data-act="nombres"]').waitFor({ timeout: 15000 }); }
    const c1kids = await T.evaluate(() => window.ZooPedaCtx().allStudents.filter(x => x.class_id === "c1" && !x.ghosted_at).map(x => x.id));
    assert.ok(c1kids.length > 2, "la classe c1 a aussi des élèves de CP (" + c1kids.length + " élèves)");
    /* 1. classe CP-CE1 (lea et leo en CE1, les autres en CP) */
    await openClassPath(T);
    assert.deepEqual(await blocksOn(T), ["nombres", "addition", "soustraction", "mult"], "classe CP-CE1, rien d’enregistré : les blocs du CP et celui des tables");
    assert.equal(await classPath(T), null, "parcours habituel : rien d’enregistré pour la classe");
    assert.match(await missionWith(await settingsOf(T)), /Table de 10/, "parcours habituel : la table en cours de lea");
    await T.locator("#calcSettings").getByRole("button", { name: "Retirer « Multiplication » du parcours" }).click();
    await pathSaved(T, true);
    assert.deepEqual(await classPath(T), ["nombres", "addition", "soustraction"], "bloc retiré : la classe a un parcours sans tables");
    { const h = await missionWith(await settingsOf(T)); assert.doesNotMatch(h, /Table de/, "bloc retiré : plus de table dans « Ma mission » de lea (" + h + ")"); assert.match(h, /Addition/, "classe CP-CE1 : le parcours enregistré de la classe vaut pour lea (" + h + ")"); }
    /* page rechargée : le parcours sans tables est relu tel quel, et la sauvegarde suivante le garde (avant : oublié au chargement, puis effacé) */
    {
      const T3 = await teacher({ tracks: { s1: "ce1", s2: "ce1" }, settings: await settingsOf(T), docs: { s1: DB.doc.s1, s2: DB.doc.s2 }, labs: { s1: DB.lab.s1, s2: DB.lab.s2 } });
      assert.deepEqual(await T3.evaluate(() => { const c = window.pedaCalcPaths.classes.c1; return c ? JSON.parse(JSON.stringify(c.steps)) : null; }), ["nombres", "addition", "soustraction"], "page rechargée : le parcours de la classe sans tables est relu");
      await openClassPath(T3);
      assert.deepEqual(await blocksOn(T3), ["nombres", "addition", "soustraction"], "page rechargée : l’éditeur montre la classe sans tables");
      await T3.evaluate(() => { window.__auth.zooSettings.__avant = 1; window.ZooPedaCtx().queueSave("pedaSave"); });   /* une sauvegarde de tous les réglages (le faux serveur remplace l’objet) */
      await T3.waitForFunction(() => window.__auth.zooSettings && !window.__auth.zooSettings.__avant, null, { timeout: 15000 });
      assert.deepEqual(await classPath(T3), ["nombres", "addition", "soustraction"], "sauvegarde suivante : la classe reste sans tables");
      assert.match(await missionWith(await settingsOf(T3)), /Addition/, "page rechargée : lea suit toujours le parcours de la classe, sans table");
      assert.deepEqual(T3.errors, [], "enseignant (page rechargée) : aucune erreur");
      await T3.context().close();
      ok("classe CP-CE1 sans tables : relue après rechargement de la page, gardée par la sauvegarde suivante");
    }
    /* les élèves de CE1 de la classe repassent en CP, un autre est en GS : « nombres, addition, soustraction » redevient le parcours habituel de la classe,
       retiré à la sauvegarde suivante comme avant les tables (sinon l’élève de GS suivrait le CP) */
    {
      const gsKid = c1kids.find(id => id !== "s1" && id !== "s2"), tr = { s1: "cp", s2: "cp" }; tr[gsKid] = "gs";
      const T5 = await teacher({ tracks: tr, settings: await settingsOf(T), docs: { s1: DB.doc.s1, s2: DB.doc.s2 }, labs: { s1: DB.lab.s1, s2: DB.lab.s2 } });
      assert.deepEqual(await T5.evaluate(() => { const c = window.pedaCalcPaths.classes.c1; return c ? JSON.parse(JSON.stringify(c.steps)) : null; }), ["nombres", "addition", "soustraction"], "classe sans CE1 : le parcours enregistré est d’abord relu tel quel");
      await T5.evaluate(() => { window.__auth.zooSettings.__avant = 1; window.ZooPedaCtx().queueSave("pedaSave"); });
      await T5.waitForFunction(() => window.__auth.zooSettings && !window.__auth.zooSettings.__avant, null, { timeout: 15000 });
      assert.equal(await classPath(T5), null, "classe sans élève de CE1 : « nombres, addition, soustraction » retiré à la sauvegarde (parcours habituel)");
      assert.equal(((await settingsOf(T5)).tracks || {})[gsKid] && (await settingsOf(T5)).tracks[gsKid].calcul, "gs", "l’élève de GS est bien enregistré en GS");
      assert.deepEqual(T5.errors, [], "enseignant (classe sans CE1) : aucune erreur");
      await T5.context().close();
      ok("classe redevenue sans CE1 (élève " + gsKid + " en GS) : le parcours « nombres, addition, soustraction » est retiré à la sauvegarde suivante, comme avant les tables");
    }
    await T.locator('#calcSettings [data-add="mult"]').click();
    await pathSaved(T, false);
    assert.match(await missionWith(await settingsOf(T)), /Table de 10/, "bloc remis : retour au parcours habituel, les tables reviennent");
    await T.locator("#calcSettings").getByRole("button", { name: "Avancer « Multiplication » dans le parcours" }).click();
    await pathSaved(T, true);
    assert.deepEqual(await classPath(T), ["nombres", "addition", "mult", "soustraction"], "bloc déplacé : ordre enregistré");
    { const h = await missionWith(await settingsOf(T)); assert.match(h, /Addition|Table de/, "bloc déplacé : « Ma mission » suit l’ordre enregistré (" + h + ")"); }
    /* un élève de CP de cette classe : le bloc des tables ne le concerne pas (ni montré, ni proposé) ; ses choix ne lui créent pas de parcours à lui pour rien */
    {
      const cpKid = await T.evaluate(() => window.ZooPedaCtx().allStudents.filter(x => x.class_id === "c1" && !x.ghosted_at && x.id !== "s1" && x.id !== "s2").map(x => x.id)[0]);
      const kidPath = () => T.evaluate(id => { const s = ((window.__auth.zooSettings || {}).settings || {}).calcPaths; return s && s.students && s.students[id] ? JSON.parse(JSON.stringify(s.students[id].steps)) : null; }, cpKid);
      const kidSaved = yes => T.waitForFunction(a => { const s = ((window.__auth.zooSettings || {}).settings || {}).calcPaths; return !!(s && s.students && s.students[a.id]) === a.yes; }, { id: cpKid, yes }, { timeout: 15000 });
      const sel = T.locator('#calcSettings select[aria-label="Régler le parcours d’un élève"]');
      await sel.selectOption(cpKid); await T.locator("#calcSettings .path-who").waitFor();
      assert.deepEqual(await blocksOn(T), ["nombres", "addition", "soustraction"], "élève de CP : le parcours de sa classe, sans le bloc des tables");
      /* depuis les progressions indépendantes (18/12/2026) : le bloc du CE1 n’est toujours pas montré à un élève de CP ; seule l’option
         « tables en parallèle » lui est proposée, pour lui seul, et rien ne change tant qu’on ne la touche pas (tools/test_moteur_progressions.js, T4) */
      assert.equal(await T.locator('#calcSettings [data-add="mult"]').count(), 1, "élève de CP : une seule entrée pour les tables");
      assert.match(await T.locator('#calcSettings [data-add="mult"]').innerText(), /en parallèle/, "élève de CP : seulement « tables en parallèle », pas le bloc du CE1");
      assert.equal(await T.locator("#calcSettings .path-chip", { hasText: "Nombres et tables" }).count(), 0, "élève de CP : pas de modèle « Nombres et tables (CE1) »");
      await T.locator("#calcSettings .path-chip", { hasText: "Sans soustraction" }).click();
      await kidSaved(true);
      assert.deepEqual(await kidPath(), ["nombres", "addition"], "élève de CP : un vrai choix est enregistré pour lui, sans tables");
      await T.locator("#calcSettings .path-chip", { hasText: "Complet" }).click();
      await kidSaved(false);
      assert.equal(await kidPath(), null, "élève de CP : « Complet » = le parcours de sa classe, plus de parcours à lui (sans ★)");
      await sel.selectOption(""); await T.locator("#calcSettings .path-who").waitFor({ state: "detached" });
      assert.deepEqual(await blocksOn(T), ["nombres", "addition", "mult", "soustraction"], "retour à la classe : son parcours n’a pas bougé");
      ok("élève de CP d’une classe CP-CE1 : ni bloc ni modèle des tables ; « Sans soustraction » enregistré pour lui, « Complet » le rend à sa classe");
    }
    /* relecture : un élève de GS dont le parcours n’avait que les tables suit, chez lui comme dans l’éditeur, le programme habituel de la GS (avant : parcours vide côté élève,
       « Complet » côté éditeur) ; un élève de CE1 sans tables n’est pas étiqueté « Complet » (au CE1, « Complet » comprend les tables) ; la classe CP-CE1 a sa note */
    {
      const others = c1kids.filter(id => id !== "s1" && id !== "s2"), gsKid = others[others.length - 1];
      const st0 = await settingsOf(T); st0.calcPaths = J(st0.calcPaths || { classes: {}, students: {} }); st0.calcPaths.students = Object.assign({}, st0.calcPaths.students || {}, {
        [gsKid]: { steps: ["mult"], all: ["mult", "nombres", "addition", "soustraction"] }, s2: { steps: ["nombres", "addition", "soustraction"], all: ["nombres", "addition", "soustraction", "mult"] } });
      const T4 = await teacher({ tracks: { s1: "ce1", s2: "ce1", [gsKid]: "gs" }, settings: st0, docs: { s1: DB.doc.s1, s2: DB.doc.s2 }, labs: { s1: DB.lab.s1, s2: DB.lab.s2 } });
      assert.equal(await T4.evaluate(id => window.CalcEngine.pathFor(window.pedaCalcPaths, id, "c1", true, "gs"), gsKid), null, "élève de GS, parcours « tables seules » : programme habituel de la GS chez lui");
      await openClassPath(T4);
      assert.equal(await T4.locator("#calcSettings .path-all").count(), 1, "classe CP-CE1 : la note « Ce parcours vaut pour tous les élèves de la classe » est affichée");
      const names = await T4.evaluate(ids => ids.map(id => window.ZooPedaCtx().allStudents.filter(x => x.id === id)[0].nickname), [gsKid, "s2"]);
      const labelOf = async n => (await T4.locator("#calcSettings .cvp-list li").filter({ has: T4.getByRole("button", { name: n, exact: true }) }).innerText()).replace(/\s+/g, " ");
      assert.match(await labelOf(names[0]), /programme habituel de son niveau/, "élève de GS : son parcours « tables seules » est nommé « programme habituel »");
      const leoLab = await labelOf(names[1]);
      assert.match(leoLab, /sans Multiplication/, "élève de CE1 sans tables : « sans Multiplication » (" + leoLab + ")"); assert.doesNotMatch(leoLab, /Complet/, "élève de CE1 sans tables : pas « Complet »");
      const sel4 = T4.locator('#calcSettings select[aria-label="Régler le parcours d’un élève"]');
      await sel4.selectOption(gsKid); await T4.locator("#calcSettings .path-who").waitFor();
      assert.deepEqual(await blocksOn(T4), ["nombres"], "élève de GS : l’éditeur montre les nombres seuls, comme chez lui");
      assert.equal(await T4.locator('#calcSettings [data-add="mult"]').count(), 0, "élève de GS : « Multiplication » n’est pas proposée");
      assert.equal(await T4.locator("#calcSettings .path-all").count(), 0, "élève choisi : pas de note de classe");
      assert.doesNotMatch(await T4.locator("#calcSettings .calc-flow").innerText(), /Table de|Multiplier/, "élève de GS : l’aperçu ne passe par aucune table");
      const pal4 = T4.locator('#calcSettings select[aria-label="Palier à simuler"]'), palOpts = await pal4.locator("option").allInnerTexts();
      assert.ok(!(await pal4.isDisabled()) && palOpts.length >= 1 && palOpts.every(t => /^GS · Palier/.test(t)), "élève de GS : les paliers de la GS à simuler (" + palOpts.join(" | ") + ")");
      assert.equal(await T4.locator("#calcSettings").getByRole("button", { name: /Voir comme un élève/ }).isDisabled(), false, "élève de GS : la simulation peut démarrer");
      assert.match(await T4.locator("#calcSettings .calc-flow-progression").innerText(), /Sans personnalisation, cet aperçu suit la progression de nombres du GS/, "élève de GS : l’aperçu suit la progression habituelle de la GS");
      await sel4.selectOption("s2"); await T4.locator("#calcSettings .path-who", { hasText: names[1] }).waitFor();
      assert.deepEqual(await blocksOn(T4), ["nombres", "addition", "soustraction"], "élève de CE1 sans tables : ses blocs");
      assert.equal(await T4.locator("#calcSettings .path-chip", { hasText: "Complet" }).getAttribute("aria-pressed"), "false", "élève de CE1 sans tables : « Complet » n’est pas allumé");
      assert.equal(await T4.locator('#calcSettings [data-add="mult"]').count(), 1, "élève de CE1 : « Multiplication » peut être remise");
      assert.deepEqual(T4.errors, [], "enseignant (GS et CE1) : aucune erreur");
      await T4.context().close();
      ok("élève de GS au parcours « tables seules » : programme habituel de la GS (chez lui et dans l’éditeur) ; élève de CE1 sans tables : « sans Multiplication », pas « Complet » ; note de la classe CP-CE1");
    }
    await T.locator("#calcSettings .path-chip", { hasText: "Complet" }).click();
    await pathSaved(T, false);
    let after = await settingsOf(T);
    assert.deepEqual(J(after.multScenes), J(savedSettings.multScenes), "parcours modifié : les images ne bougent pas");
    assert.deepEqual(J(after.multGiven), J(savedSettings.multGiven), "parcours modifié : la table donnée ne bouge pas");
    assert.deepEqual(T.errors, [], "enseignant : aucune erreur");
    await T.context().close();
    /* 2. classe de CE1 seule : nombres + tables ; sans les tables, lea reprend les nombres */
    T = await teacher({ tracks: Object.fromEntries(c1kids.map(id => [id, "ce1"])), settings: DB.settings, docs: { s1: DB.doc.s1, s2: DB.doc.s2 }, labs: { s1: DB.lab.s1, s2: DB.lab.s2 } });
    await openClassPath(T);
    assert.deepEqual(await blocksOn(T), ["nombres", "mult"], "classe de CE1 seule, rien d’enregistré : les nombres et les tables");
    await T.locator("#calcSettings").getByRole("button", { name: "Retirer « Multiplication » du parcours" }).click();
    await pathSaved(T, true);
    assert.deepEqual(await classPath(T), ["nombres"], "classe de CE1 : bloc retiré, les nombres seuls");
    { const st = await settingsOf(T); st.tracks = Object.assign({}, st.tracks || {}); const h = await missionWith(st); assert.match(h, /300 à 399/, "classe de CE1, bloc retiré : lea reprend les nombres (" + h + ")"); }
    await T.locator('#calcSettings [data-add="mult"]').click();
    await pathSaved(T, false);
    assert.match(await missionWith(await settingsOf(T)), /Table de 10/, "classe de CE1, bloc remis : les tables reviennent");
    after = await settingsOf(T);
    assert.equal(after.multScenes.s.s1, savedSettings.multScenes.s.s1, "l’image de lea ne bouge pas"); assert.equal(after.multScenes.s.s2, savedSettings.multScenes.s.s2, "l’image de leo ne bouge pas");
    assert.deepEqual(T.errors, [], "enseignant : aucune erreur");
    ok("parcours de la classe : bloc « ✖️ Multiplication » visible (classe CP-CE1 et classe de CE1), retiré, remis, déplacé ; vérifié dans « Ma mission » de lea");
    await T.context().close();
    /* 3. module « J’apprends les échecs » (Pédagogie, tuiles) ajouté à une classe CP-CE1 sans parcours enregistré : il part du parcours habituel de la classe,
       tables comprises (relecture : avant, du parcours du CP seul, et les élèves de CE1 perdaient leurs tables) */
    {
      const T5 = await teacher({ tracks: { s1: "ce1", s2: "ce1" }, settings: DB.settings, docs: { s1: DB.doc.s1, s2: DB.doc.s2 }, labs: { s1: DB.lab.s1, s2: DB.lab.s2 } });
      assert.equal(await classPath(T5), null, "classe CP-CE1 : aucun parcours enregistré au départ");
      await T5.locator('.teacher-nav [data-tab="reglages"]').click();
      const pane = T5.locator("#pedaModules");
      /* depuis #590 : la tuile est cachée sous le Catalogue ; chemin réel = fiche « J’apprends les échecs » › « Régler « J’apprends les échecs » » */
      await T5.locator('#pedaCatalogue [data-cat-module="echecs"]').click();
      await T5.locator("#pedaCatalogue [data-cat-legacy]").filter({ hasText: "Régler « J’apprends les échecs »" }).click();
      await pane.getByLabel("Classe du module d’échecs").selectOption("c1");
      await pane.getByRole("button", { name: "Ajouter le module au parcours de cette classe", exact: true }).click();
      await T5.waitForFunction(() => { const c = ((((window.__auth.zooSettings || {}).settings || {}).calcPaths) || {}).classes; return !!(c && c.c1 && c.c1.steps.indexOf("echecs") >= 0); }, null, { timeout: 15000 });
      assert.deepEqual(await classPath(T5), ["nombres", "addition", "soustraction", "mult", "echecs"], "échecs ajoutés : le parcours habituel de la classe CP-CE1, tables comprises");
      assert.deepEqual(await T5.evaluate(() => JSON.parse(JSON.stringify(window.CalcEngine.pathFor(window.pedaCalcPaths, "s1", "c1", true, "ce1")))), ["nombres", "addition", "soustraction", "mult", "echecs"], "lea (CE1) garde ses tables");
      assert.match(await missionWith(await settingsOf(T5)), /Addition|Table de/, "échecs ajoutés : « Ma mission » de lea suit le parcours de la classe");
      /* classe de CE1 seule : le parcours habituel que le module reprendrait = les nombres et les tables */
      assert.deepEqual(await T5.evaluate(() => { window.ZooPedaCtx().allStudents.filter(x => x.class_id === "c1").forEach(x => { window.pedaTracks[x.id] = { calcul: "ce1" }; }); return window.CalcTeacher.classUsual("c1"); }), ["nombres", "mult"], "classe de CE1 seule : parcours habituel = nombres et tables");
      assert.deepEqual(T5.errors, [], "enseignant (module des échecs) : aucune erreur");
      await T5.context().close();
      ok("module des échecs ajouté à une classe CP-CE1 : les tables du CE1 restent dans le parcours (classe de CE1 seule : nombres et tables)");
    }

    console.log("\n=== G. Téléphone 375 × 667 et ancien iPad (sans PointerEvent, au doigt) ===");
    const phone = await browser.newContext({ viewport: { width: 375, height: 667 }, reducedMotion: "reduce", hasTouch: true, isMobile: true });
    A = await pupil("s1", { ctx: phone, voice: true });
    const g0 = await serverOf(A);
    await A.locator(".home-next").first().tap({ force: true }); await sleep(500);
    if (await A.locator(".mult-demo").count()) { await A.locator(".mult-demo .go-next").first().tap({ force: true }); await sleep(250); }
    let qg = null; for (let w = 0; w < 50 && !(qg = await cur(A)); w++) await sleep(100);
    const ov = await A.evaluate(() => ({ w: document.documentElement.scrollWidth, eq: document.querySelector(".mult-eq").getBoundingClientRect().right }));
    assert.ok(ov.w <= 376 && ov.eq <= 376, "téléphone : la question tient dans la largeur (" + JSON.stringify(ov) + ")");
    await shot(A, "mult-375-question");
    /* charte : la consigne et le calcul sont dits, et se réécoutent */
    const sayOf = () => A.evaluate(() => window.__R.q.say);
    await A.waitForFunction(() => window.__said.some(t => t.indexOf(window.__R.q.say) >= 0), null, { timeout: 5000 });
    const n0 = await A.evaluate(() => window.__said.length);
    await A.locator(".exo-tool", { hasText: "Réécouter" }).tap();
    await A.waitForFunction(n => window.__said.length > n && window.__said[window.__said.length - 1].indexOf(window.__R.q.say) >= 0, n0, { timeout: 5000 });
    /* charte : une bonne réponse touchée deux fois de suite ne compte qu’une fois et n’avance que d’une question */
    if (qg.type !== "pair") {
      const st0 = await A.evaluate(() => ({ i: window.__R.i, f: window.__R.facts.length }));
      await A.evaluate(v => { const b = Array.from(document.querySelectorAll(".choices .choice")).filter(x => x.textContent === String(v))[0]; b.click(); b.click(); }, qg.answer);
      await A.waitForFunction(i => window.__R && window.__R.i === i + 1 && document.querySelector(".mult-eq"), st0.i, { timeout: 5000 }); await sleep(900);
      const st1 = await A.evaluate(() => ({ i: window.__R.i, f: window.__R.facts.length }));
      assert.deepEqual(st1, { i: st0.i + 1, f: st0.f + 1 }, "double appui : une seule réponse comptée, une seule question de plus");
      console.log("    double appui vérifié sur " + qg.lv + " (" + qg.type + ")");
    }
    /* charte : « Arrêter » demande confirmation, coupe la voix et n’enregistre rien */
    await A.waitForFunction(() => window.speechSynthesis.speaking, null, { timeout: 5000 });
    const cut0 = await A.evaluate(() => window.__cut);
    await A.evaluate(() => document.querySelector(".exo-quit").click()); await sleep(300);
    if (await A.locator(".buy-confirm").count()) await A.locator(".buy-confirm button", { hasText: "Quitter" }).click();
    await sleep(300);
    assert.ok(await A.evaluate(c => window.__cut > c && !window.speechSynthesis.speaking, cut0), "Arrêter : la voix est coupée");
    const g1 = await serverOf(A);
    assert.equal(g1.saves, g0.saves, "Arrêter : rien d’enregistré"); assert.deepEqual(J(g1.levels), J(g0.levels), "Arrêter : aucune série gardée");
    assert.ok(!(g1.calls || []).slice((g0.calls || []).length).some(n => /submit_round/.test(n)), "Arrêter : aucune série envoyée");
    const pzp = await puzzle(A);
    const pw = await A.evaluate(() => ({ w: document.documentElement.scrollWidth, sq: document.querySelector(".mp:not(.mp-compact) .mp-sq").getBoundingClientRect().width }));
    assert.ok(pw.w <= 376 && pw.sq >= 300, "téléphone : le puzzle 12 × 12 tient dans l’écran (" + JSON.stringify(pw) + ")");
    assert.equal(pzp.op, E.multStats(DB.doc.s1.mult).cells, "téléphone : mêmes cases");
    await shot(A, "mult-375-puzzle");
    assert.deepEqual(A.errs, []);
    await A.close(); await phone.close();
    const ipad = await browser.newContext({ viewport: { width: 1024, height: 768 }, reducedMotion: "reduce", hasTouch: true });
    A = await pupil("s1", { ctx: ipad, legacy: true });
    assert.equal(await A.evaluate(() => typeof window.PointerEvent), "undefined", "ancien iPad simulé : pas de PointerEvent");
    await A.locator(".home-next").first().tap({ force: true }); await sleep(500);
    const ri = await playSeries(A, null, true);
    assert.ok(ri.log.length >= 6, "ancien iPad : une série entière au doigt");
    assert.equal(await toBilan(A), "bilan");
    /* charte : une série ratée (toujours une erreur avant la bonne réponse) n’a ni éclosion ni roue, et ne dévoile rien */
    await goHome(A);
    const fz0 = await serverOf(A), cells0 = E.multStats(fz0.doc.mult).cells;
    await A.locator(".home-next").first().tap({ force: true }); await sleep(500);
    const rf = await playSeries(A, () => ({ wrong: true }), true);
    assert.ok(rf.log.length >= 6, "série ratée jouée jusqu’au bout");
    assert.equal(await toBilan(A), "bilan");
    assert.deepEqual(A.seen, [], "série ratée : ni éclosion ni roue");
    assert.match(await bilanText(A), /Je réessaie/, "série ratée : « Je réessaie » proposé");
    const fz1 = await serverOf(A);
    assert.ok(E.multStats(fz1.doc.mult).cells <= cells0, "série ratée : aucune case dévoilée en plus");
    assert.equal(await A.locator(".mult-new .mp").count(), 0, "série ratée : pas de nouvelles cases annoncées");
    assert.deepEqual(A.errs, [], "ancien iPad : aucune erreur");
    await A.close(); await ipad.close();
    ok("téléphone 375 × 667 : consigne dite et réécoutée, double appui sans effet, « Arrêter » coupe la voix sans rien garder, question et puzzle sans débordement ; ancien iPad simulé : une série au doigt jusqu’au bilan, puis une série ratée sans roue ni case dévoilée");

    console.log("\n=== H. Zoo de Lecture : sa sauvegarde garde la mémoire des tables ===");
    {
      const ctxL = await browser.newContext({ viewport: { width: 1024, height: 768 }, reducedMotion: "reduce" });
      const L = await ctxL.newPage(); L.errs = []; L.on("pageerror", e => L.errs.push(e.message)); await local(L);
      const memL = J(DB.doc.s1.mult);
      assert.ok(memL && memL.f && Object.keys(memL.f).length, "mémoire des tables de lea non vide");
      await L.addInitScript(m => { window.__progressFixture = { mult: m }; }, memL);
      await L.goto(url + "/zoo-test.html?sanscadeau=1", { waitUntil: "domcontentloaded" });
      await L.waitForFunction(() => window.__t && window.__srv && document.querySelector(".home-hero"), null, { timeout: 30000 });
      const v0 = await L.evaluate(() => window.__srv.version);
      await L.evaluate(() => window.__t.save());
      await L.waitForFunction(v => window.__srv.version > v, v0, { timeout: 10000 });
      assert.deepEqual(await L.evaluate(() => JSON.parse(JSON.stringify(window.__srv.me.progress.mult || null))), memL, "sauvegarde du Zoo de Lecture : mémoire des tables gardée telle quelle");
      assert.deepEqual(L.errs, [], "Zoo de Lecture : aucune erreur");
      await ctxL.close();
      ok("Zoo de Lecture : une sauvegarde de la Lecture garde la mémoire des tables (et donc le puzzle) telle quelle");
    }

    console.log("\n=== I. Tables choisies par l’enseignant : ce qui arrive dans « Ma mission » de l’élève ===");
    {
      /* leo (CE1) a fini les nombres et les dix tables proposées (réglage de A : sans 11 ni 12) ; on lit son « Ma mission » sur une autre tablette */
      const ten = [1, 2, 10, 5, 3, 4, 8, 9, 6, 7], lvI = {}, doneI = { ok: 1, r: 1, q: 6, c: 6, last: "2026-11-02T10:00:00+00" };
      assert.deepEqual(DB.settings.ce1.calcul.mult.tables, ten, "réglage de l’enseignant : dix tables");
      E.ce1Steps({ mult: { tables: ten } }).forEach(st => { const w = E.wire(st.act, st.id); lvI[w.activity + ":" + w.level] = J(doneI); });
      const labI = { levels: lvI, hist: [], nums: {}, calcs: {} }, allT = J(DB.settings); delete allT.ce1.calcul.mult;
      async function missionI(settings) {
        const cI = await browser.newContext({ viewport: { width: 1024, height: 768 }, reducedMotion: "reduce" });
        const P = await pupil("s2", { ctx: cI, settings, lab: labI });
        const txt = (await P.locator("#view .home-hero").innerText()).replace(/\s+/g, " ");
        assert.deepEqual(P.errs, [], "Ma mission : aucune erreur");
        await cI.close(); return txt;
      }
      const m10 = await missionI(DB.settings);
      assert.match(m10, /Parcours terminé/, "dix tables faites : parcours terminé (" + m10.slice(0, 80) + ")");
      assert.doesNotMatch(m10, /Table de 1[12]/, "ni table de 11 ni table de 12");
      const m12 = await missionI(allT);
      assert.match(m12, /Table de 11 : de 11 × 1 à 11 × 6/, "toutes les tables rétablies : la table de 11 arrive (" + m12.slice(0, 80) + ")");
      ok("tables choisies : sans 11 ni 12, « Ma mission » de leo s’arrête après la table de 7 ; toutes les tables rétablies, la table de 11 arrive");
    }

    console.log("\n=== J. Élève de CP : une table donnée par l’enseignant, puis sa mission de CP ===");
    {
      /* leo passe en CP (réglages copiés, sans sa table ni son image) : rien de réservé tant qu’il n’a pas de table ; la table donnée passe en tête, puis le CP reprend */
      const stCP = J(DB.settings); delete stCP.tracks.s2; delete stCP.multGiven.s2; delete stCP.multScenes.s.s2;
      const docCP = { avatar: "🐼", results: [{ sid: "l", lv: 1, mclm: 22 }], listen: { done: ["voy"] } }, labCP = { levels: {}, hist: [], nums: {}, calcs: {} };
      const T2 = await teacher({ tracks: { s1: "ce1" }, settings: stCP, docs: { s1: DB.doc.s1, s2: docCP }, labs: { s1: DB.lab.s1, s2: labCP } });
      await sleep(1500);
      assert.equal((await settingsOf(T2)).multScenes.s.s2, undefined, "élève de CP sans table : aucune image réservée");
      await kid(T2, "leo");
      await T2.locator(".pb-c1big.b1").click();
      await T2.locator(".pb-c1pick button", { hasText: "Exercice de maths" }).click();
      const f2 = T2.locator("form.pb-assign");
      assert.deepEqual(await f2.locator('select[aria-label="Activité de calcul"] option').evaluateAll(l => l.map(o => o.value)), ["nombres", "addition", "soustraction", "cubes", "voisin", "dizaines", "mult", "echecs"], "élève de CP : les activités du CP, celles du cahier de maths et la multiplication");
      await f2.locator('select[aria-label="Activité de calcul"]').selectOption("mult");
      await f2.locator('select[aria-label="Étape de calcul"]').selectOption("x2a");
      await f2.locator('button[type="submit"]').click();
      const S4 = await settingsWhen(T2, s => s.multGiven && s.multGiven.s2 && s.multGiven.s2.id === "x2a" && s.multScenes.s.s2 != null, "table donnée à leo (CP)");
      assert.notEqual(S4.multScenes.s.s2, S4.multScenes.s.s1, "image de leo (CP) différente de celle de lea");
      assert.equal(S4.multScenes.s.s1, DB.settings.multScenes.s.s1, "l’image de lea ne change pas");
      assert.deepEqual(T2.errors, [], "enseignant : aucune erreur");
      await T2.context().close();
      const cJ = await browser.newContext({ viewport: { width: 1024, height: 768 }, reducedMotion: "reduce" });
      const P = await pupil("s2", { ctx: cJ, settings: S4, doc: docCP, lab: labCP });
      assert.equal(await P.locator(".card", { hasText: "Exercice donné par ton enseignant" }).count(), 1, "CP : la table donnée est annoncée");
      assert.match(await home(P), /Table de 2/, "CP : la table donnée passe en tête de « Ma mission »");
      await P.locator(".home-next").first().click({ force: true }); await sleep(400);
      const rj = await playSeries(P, null);
      assert.ok(rj.log.length === 6 && rj.log.every(q => q.lv === "x2a"), "CP : « Table de 2 : de 2 × 1 à 2 × 6 » jouée");
      assert.equal(await toBilan(P), "bilan");
      await goHome(P); await sleep(600);
      const sj = await serverOf(P);
      assert.ok(sj.levels["addition:x2a"] && sj.levels["addition:x2a"].ok >= 1, "CP : la série est rangée « addition:x2a »");
      assert.ok(sj.doc.mult && sj.doc.mult.gd >= S4.multGiven.s2.ts, "CP : table donnée faite");
      assert.equal(sj.doc.mult.sc, S4.multScenes.s.s2, "CP : son image est celle réservée pour lui");
      assert.equal(await P.locator(".card", { hasText: "Exercice donné par ton enseignant" }).count(), 0, "CP : table faite, plus annoncée");
      const hj = await home(P);
      assert.doesNotMatch(hj, /Table de|Multiplier/, "CP : sa mission de CP reprend, sans table (" + hj + ")");
      assert.match(hj, /Écouter|jusqu’à/, "CP : « Ma mission » du CP (" + hj + ")");
      assert.deepEqual(P.errs, [], "CP : aucune erreur de page");
      await cJ.close();
      ok("élève de CP : table donnée depuis sa fiche (image réservée à ce moment-là), jouée en tête de mission, rangée et faite ; puis sa mission de CP, sans table");
    }

    console.log("\n=== K. File de la tablette : réponse perdue après l’écriture, série trop ancienne ===");
    {
      /* une table donnée à lea passe en tête de « Ma mission » : sa série est une série de multiplication */
      const stK = J(DB.settings); stK.multGiven = Object.assign({}, stK.multGiven, { s1: { id: "x3b", ts: Date.now() } });
      const f0 = J(DB.doc.s1.mult.f), c0 = DB.doc.s1.mult.c || 0;
      let K = await pupil("s1", { settings: stK, saveLost: 1 });
      assert.match(await home(K), /Table de 3/, "table donnée à lea en tête");
      await K.locator(".home-next").first().click({ force: true }); await sleep(400);
      const rk = await playSeries(K, null);
      assert.ok(rk.log.length >= 6 && rk.log.every(q => q.lv === "x3b"), "série de la table de 3 jouée");
      assert.equal(await toBilan(K), "bilan");
      await sleep(900);
      const sk1 = await serverOf(K);
      const qk = await K.evaluate(() => JSON.parse(localStorage.getItem("zoo_mult_file_s1") || "[]"));
      assert.equal(qk.length, 1, "réponse perdue : la série attend encore sur la tablette");
      assert.ok(sk1.doc.mult.done.indexOf(qk[0].id.slice(0, 16)) >= 0, "… alors que le serveur l’a déjà rangée");
      assert.equal(qk[0].c, c0, "la série garde le compteur des séries lu sur le serveur avant elle (" + qk[0].c + " / " + c0 + ")");
      assert.equal(sk1.doc.mult.c, c0 + 1, "serveur : une série de plus au compteur");
      const asked = {}; rk.log.forEach(q => { const k = Math.min(q.a, q.b) + "x" + Math.max(q.a, q.b); asked[k] = (asked[k] || 0) + 1; });
      Object.keys(asked).forEach(k => assert.equal(sk1.doc.mult.f[k][3], (f0[k] ? f0[k][3] : 0) + asked[k], "série rangée une fois : " + k));
      Ma.series(rk.facts);
      await keep(K, "s1"); await K.close();
      /* lea revient : la série en attente repart, le serveur la reconnaît, rien n’est compté deux fois */
      K = await pupil("s1", { settings: stK });
      await sleep(1500);
      const sk2 = await serverOf(K);
      assert.equal(await K.evaluate(() => localStorage.getItem("zoo_mult_file_s1")), null, "file vidée");
      assert.deepEqual(J(sk2.doc.mult.f), J(sk1.doc.mult.f), "série renvoyée après une réponse perdue : rien n’est compté deux fois");
      assert.equal(sk2.doc.mult.c, sk1.doc.mult.c, "série renvoyée : le compteur ne bouge pas");
      sameMastery(sk2.doc.mult, Ma, "réponse perdue puis renvoi");
      await keep(K, "s1"); await K.close();
      ok("sauvegarde faite mais réponse perdue : la série reste sur la tablette, repart au retour de lea et n’est comptée qu’une fois");
      /* séries restées sur la tablette : celle d’il y a 40 jours n’est plus envoyée (au-delà de 30 jours), celle d’il y a 2 jours part une fois ;
         celle d’hier, jouée avant 120 des séries comptées depuis (lea a beaucoup joué sur une autre tablette : compteur du serveur avancé de 150),
         n’est plus appliquée : elle a pu être comptée puis sortir du journal des 100 dernières séries */
      const day = Math.floor(Date.now() / DAY), f1 = J(DB.doc.s1.mult.f), askedOf = (f, k) => (f[k] ? f[k][3] : 0);
      const docBig = J(DB.doc.s1), cBig = (docBig.mult.c || 0) + 150; docBig.mult.c = cBig;
      K = await pupil("s1", { settings: stK, doc: docBig, queue: [
        { id: "11111111-aaaa-4aaa-8aaa-000000000001", a: [{ a: 7, b: 8, ok: true }, { a: 8, b: 7, ok: true }], d: day - 40, c: cBig, gd: 0, sc: null },
        { id: "22222222-bbbb-4bbb-8bbb-000000000002", a: [{ a: 9, b: 11, ok: true }], d: day - 2, c: cBig - 3, gd: 0, sc: null },
        { id: "33333333-cccc-4ccc-8ccc-000000000003", a: [{ a: 5, b: 12, ok: true }, { a: 12, b: 5, ok: true }], d: day - 1, c: cBig - 120, gd: 0, sc: null }] });
      await sleep(1500);
      const sk3 = await serverOf(K);
      assert.equal(await K.evaluate(() => localStorage.getItem("zoo_mult_file_s1")), null, "file vidée");
      assert.equal(askedOf(sk3.doc.mult.f, "7x8"), askedOf(f1, "7x8"), "série de plus de 30 jours : pas envoyée");
      assert.equal(askedOf(sk3.doc.mult.f, "9x11"), askedOf(f1, "9x11") + 1, "série d’il y a 2 jours : envoyée une fois");
      assert.equal(askedOf(sk3.doc.mult.f, "5x12"), askedOf(f1, "5x12"), "série jouée avant 120 séries comptées depuis : plus appliquée");
      assert.equal(sk3.doc.mult.c, cBig + 1, "compteur : une seule série de la file comptée");
      Ma.series([{ a: 9, b: 11, clean: true }]);
      sameMastery(sk3.doc.mult, Ma, "file de la tablette");
      const pz3 = await puzzle(K);
      assert.equal(pz3.op, Ma.cells(), "puzzle de la tablette : la série écartée ne dévoile rien (" + pz3.op + " cases)");
      assert.deepEqual(K.errs, [], "lea : aucune erreur");
      await keep(K, "s1"); await K.close();
      ok("série restée 40 jours sur la tablette : abandonnée ; série de 2 jours : envoyée une fois ; série jouée avant 120 séries comptées depuis : écartée (compteur)");
      /* relecture : la classe passe en mode Maison entre la lecture et l’écriture de la mémoire des tables (le serveur range alors la sauvegarde à part,
         sans erreur ; avant, la file était vidée et la série perdue pour le puzzle) : la série reste sur la tablette, puis part une seule fois au retour en classe */
      const stH = J(stK); stH.multGiven = Object.assign({}, stH.multGiven, { s1: { id: "x3c", ts: Date.now() } });
      stH.reward = false;   /* sans roue : à la maison, le serveur refuse de la tourner (comportement antérieur, hors de cet essai) */
      const cH = DB.doc.s1.mult.c || 0;
      K = await pupil("s1", { settings: stH });
      assert.match(await home(K), /Table de 3/, "table donnée à lea en tête");
      await K.locator(".home-next").first().click({ force: true }); await sleep(400);
      await K.evaluate(() => { window.__lab.homeAtSave = 1; });
      const rh = await playSeries(K, null);
      assert.equal(await toBilan(K), "bilan");
      await sleep(1500);
      let skH = await serverOf(K);
      assert.ok(skH.practiceDoc && skH.practiceDoc.mult && skH.practiceDoc.mult.c === cH + 1, "la sauvegarde a été rangée à part par le serveur (mode Maison)");
      assert.equal(skH.doc.mult.c, cH, "progression officielle : la série n’y est pas");
      assert.equal(await K.evaluate(() => JSON.parse(localStorage.getItem("zoo_mult_file_s1") || "[]").length), 1, "la série attend sur la tablette");
      await K.evaluate(() => { window.__lab.mode = "legacy"; });
      await goHome(K); await sleep(1500);
      skH = await serverOf(K);
      assert.equal(await K.evaluate(() => localStorage.getItem("zoo_mult_file_s1")), null, "retour en classe : file vidée");
      assert.equal(skH.doc.mult.c, cH + 1, "retour en classe : la série est comptée une fois");
      Ma.series(rh.facts); sameMastery(skH.doc.mult, Ma, "mode Maison entre lecture et écriture");
      assert.deepEqual(K.errs, [], "lea : aucune erreur");
      await keep(K, "s1"); await K.close();
      ok("classe passée en mode Maison pendant l’envoi de la mémoire : la série reste sur la tablette, puis part une seule fois au retour en classe");
      /* relecture : la classe passe en mode Maison pendant la série et la réponse du serveur se perd ; après « Réessayer », la série (rangée à part)
         n’entre pas dans le puzzle et aucune roue n’est proposée */
      const stL = J(stK); stL.multGiven = Object.assign({}, stL.multGiven, { s1: { id: "x3d", ts: Date.now() } });
      const docL = J(DB.doc.s1), cL = docL.mult.c || 0;
      K = await pupil("s1", { settings: stL });
      assert.match(await home(K), /Table de 3/, "table donnée à lea en tête");
      await K.locator(".home-next").first().click({ force: true }); await sleep(400);
      await K.evaluate(() => { window.__lab.mode = "home"; window.__lab.lostOnce = true; });
      await playSeries(K, null);
      let stL6 = await toBilan(K);
      assert.equal(stL6, "réessayer", "réponse perdue : « Réessayer »");
      await K.locator("#view button", { hasText: "Réessayer" }).click(); stL6 = await toBilan(K);
      assert.equal(stL6, "bilan", "après « Réessayer », le bilan");
      await sleep(1200);
      const skL = await serverOf(K);
      assert.ok(skL.practice && skL.practice.levels && skL.practice.levels["addition:x3d"], "la série est rangée à part (copie d’entraînement)");
      assert.ok(!skL.levels["addition:x3d"], "progression officielle : la série n’y est pas");
      assert.equal(skL.doc.mult.c, cL, "mémoire des tables : inchangée");
      assert.equal(await K.evaluate(() => localStorage.getItem("zoo_mult_file_s1")), null, "rien en attente sur la tablette");
      assert.ok(!K.seen.includes("roue") && (await K.evaluate(() => document.body.classList.contains("no-reward"))), "ni roue ni pièce : la classe est à la maison");
      assert.equal(await K.locator("#view .mult-new .msg.good, #view .mult-new .mp-compact").count(), 0, "aucune case nouvelle annoncée au bilan");
      assert.deepEqual(K.errs, [], "lea : aucune erreur");
      await K.close();
      ok("mode Maison pendant la série et réponse perdue : après « Réessayer », la série rangée à part n’entre pas dans le puzzle, ni roue ni pièce");
      /* récompenses gelées par l’enseignant (« Activer la roue et les récompenses » décochée) : la série compte, sans roue ni pièce */
      const stR = J(stK); stR.reward = false; stR.multGiven = Object.assign({}, stR.multGiven, { s1: { id: "x4a", ts: Date.now() } });
      K = await pupil("s1", { settings: stR });
      assert.equal(await K.evaluate(() => document.body.classList.contains("no-reward")), true, "récompenses gelées : pièces et jeux cachés");
      assert.match(await home(K), /Table de 4/, "table donnée en tête");
      await K.locator(".home-next").first().click({ force: true }); await sleep(400);
      const rr4 = await playSeries(K, null);
      assert.ok(rr4.log.length === 6 && rr4.log.every(q => q.lv === "x4a"), "série de la table de 4 jouée");
      assert.equal(await toBilan(K), "bilan");
      await sleep(700);
      assert.ok(!K.seen.includes("roue"), "récompenses gelées : pas de roue (" + K.seen.join(",") + ")");
      assert.doesNotMatch(await K.locator("#view").innerText(), /pièce/i, "récompenses gelées : aucune pièce annoncée au bilan");
      /* relecture : la reprise des cadeaux (à chaque écran, au plus toutes les 10 s) réclamait les pièces de la série restées sur le serveur
         et annonçait « Ton maître(sse) t’a donné … pièces » ; on attend la fin du délai et on revient à l’accueil */
      await sleep(10500); await goHome(K); await sleep(1200);
      await K.evaluate(() => window.dispatchEvent(new Event("focus"))); await sleep(800);
      const sk4 = await serverOf(K);
      assert.ok(sk4.levels["addition:x4a"] && sk4.levels["addition:x4a"].ok >= 1, "récompenses gelées : la série est rangée");
      assert.ok(sk4.calls.includes("lab_student_submit_round") && !sk4.calls.some(n => /spin|claim_coins|claim_credits/.test(n)), "récompenses gelées : ni roue tournée ni pièce ni partie réclamée de toute la visite (" + sk4.calls.filter(n => /spin|claim/.test(n)).join(",") + ")");
      assert.equal(await K.locator("#gift-banner").count(), 0, "récompenses gelées : aucune annonce de cadeau");
      assert.ok((await K.evaluate(() => window.__lab.pending)) > 0, "récompenses gelées : les pièces de la série attendent sur le serveur (case à recocher)");
      Ma.series(rr4.facts); sameMastery(sk4.doc.mult, Ma, "récompenses gelées");
      assert.deepEqual(K.errs, [], "lea : aucune erreur");
      await keep(K, "s1"); await K.close();
      ok("récompenses gelées : la série est rangée et le puzzle à jour, sans roue ni pièce, même après 10 s et un retour à l’accueil (les pièces restent sur le serveur)");
    }

    await tablet.close();
    console.log("\n" + checks + " contrôles réussis.");
  } catch (e) {
    console.error("ÉCHEC :", e && e.stack || e);
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
})();
