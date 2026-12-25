/* « Je révise » en GS (25/12/2026) : vrais écrans élève (Ma mission, série adaptée, fin de série) et enseignant (fiche, Catalogue) sur les faux serveurs.
   Les règles pures sont dans tools/test_gs_revise_moteur.js. Profils fictifs seulement, rien n’est envoyé.
   Téléphone (320, 375, 430 px), tablette et ancien iPad : SIMULÉS dans Chromium (aucun appareil réel, pas de WebKit).
   Avant : python3 tools/build_test_pages.py     Lancer : node tools/test_gs_revise.js     (captures : CAPTURES=dossier) */
const assert = require("node:assert/strict");
const path = require("node:path"), fs = require("node:fs");
const { spawn } = require("node:child_process");
const D = require("../gs-data").ZooGSData;
const port = 8861, url = "http://127.0.0.1:" + port + "/", SHOTS = process.env.CAPTURES || null;
let n = 0;
function ok(name) { n++; console.log("OK  " + name); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
const cfg = D.config(null), DAY = 86400000, NOW = Date.now();
function lecture(name, keep) { const st = D.lecState(null), o = {}; D.path(cfg, name, null, null).forEach(x => { if (keep(x)) st[x.comp].val[x.step.key] = 7; }); Object.keys(st).forEach(c => { o[c] = { val: st[c].val }; }); return o; }
const ANS = {}; "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").forEach(L => { ANS[L] = 0; });
function gsProgress(name, keep, series, extra) { return Object.assign({ diagnostic: { done: true, answers: ANS }, rituel: { lecture: 1 }, lecture: lecture(name, keep), series: series || [{ id: "f1", c: "cap", k: "x", ok: true, ts: 1 }] }, extra || {}); }
const PRENOM = x => x.step.groupId === "prenom";
/* journal fictif : O raté puis réussi (encore fragile), M une erreur ancienne, I toujours juste */
const JOURNAL = [{ id: "f1", c: "cap", k: "x", q: 4, g: 2, ok: false, ts: NOW - 3 * DAY, a: "M M>N O>C I" }, { id: "f2", c: "cap", k: "x", q: 4, g: 4, ok: true, ts: NOW - 2 * DAY, a: "M O I M" }];
const SON = { phono: { done: { l: true }, passes: { l: 1 } }, stats: { snd: { l: { p: [6, 2] } } } };

(async () => {
  let chromium; try { chromium = require("playwright").chromium; } catch (e) { console.log("Playwright absent : écrans non essayés"); process.exit(1); }
  const srv = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")], { stdio: "ignore" });
  let browser;
  try {
    await sleep(700);
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
    const errors = [];
    async function page(ctxOpts, init, arg) {
      const ctx = await browser.newContext(Object.assign({ reducedMotion: "reduce", deviceScaleFactor: SHOTS ? 2 : 1 }, ctxOpts)), p = await ctx.newPage();
      p.setDefaultTimeout(10000); p.writes = [];
      p.on("pageerror", e => errors.push(e.message));
      await ctx.route("**/*", r => { const q = r.request(), u = q.url(); if (q.method() !== "GET" && !/rpc\/get_voice_overrides$/.test(u)) p.writes.push(q.method() + " " + u); return u.startsWith(url) ? r.continue() : r.abort(); });
      await ctx.addInitScript(init, arg);
      return p;
    }
    async function shot(p, name, sel) { if (!SHOTS) return; fs.mkdirSync(SHOTS, { recursive: true }); const t = sel ? p.locator(sel).first() : p; await t.screenshot({ path: path.join(SHOTS, name + ".png") }); }

    /* ================= élève : vrai Zoo ================= */
    const pupilInit = v => {
      window.speechSynthesis = undefined; if (v.def) window.__gsDefaut = true;
      window.__gsPathFixture = { inserts: v.inserts || undefined }; if (v.classe) window.__gsPathFixture.classe = v.classe;
      window.__progressFixture = v.progress;
      if (v.settings) window.__teacherSettingsFixture = v.settings;
      if (v.old) { try { delete window.PointerEvent; } catch (e) { window.PointerEvent = undefined; } }
    };
    async function pupil(progress, o) {
      o = o || {};
      const p = await page(o.ctx || { viewport: { width: 375, height: 667 }, hasTouch: true }, pupilInit, { progress, def: o.def !== false, inserts: o.inserts, classe: o.classe, old: o.old, settings: o.settings });
      await p.goto(url + "zoo-test.html?gs=1&sanscadeau=1" + (o.q || ""));
      await p.locator("#home-body .home-hero .go-next, #home-body .zp-door.zp-fr").first().waitFor();
      if (await p.locator("#home-body .zp-door.zp-fr").count()) await p.locator("#home-body .zp-door.zp-fr").click();
      await p.locator("#home-body .home-hero .go-next").waitFor();
      p.__c0 = await p.evaluate(() => __t.getData().coins[__t.getSes().sid] || 0);
      return p;
    }
    const hero = p => p.locator("#home-body .home-hero").innerText();
    const home = p => p.evaluate(() => { const d = __t.getData(); d.wheels = []; d.evos = []; document.querySelectorAll(".evo, .game-result").forEach(x => x.remove()); __t.show("home"); __t.renderHome(); }).then(() => hero(p));
    const prog = p => p.evaluate(() => { const d = __t.getData(), sid = __t.getSes().sid; return JSON.parse(JSON.stringify({ gs: ZooGS.clean(d.gs[sid]), coins: d.coins[sid] || 0, wheels: d.wheels.length, credits: (d.credits || {})[sid] || 0 })); });
    const go = p => p.locator("#home-body .home-hero .go-next").click();
    const runOf = p => p.evaluate(() => { const R = ZooGS._run(); return R ? { revise: !!R.revise, carte: R.carte, need: R.need, n: R.n, pv: !!R.pv, qs: R.qs.map(q => ({ key: q.key, fragile: !!q.fragile, son: q.son || null, choix: q.son ? q.item.opts.length : q.opts.length })) } : null; });
    /* répond à la question affichée par un vrai toucher ; good = bonne ou mauvaise réponse ; twice = deux touchers de suite sur le même bouton */
    async function answer(p, good, twice) {
      const k = await p.evaluate(() => ZooGS._run().n);
      const q = await p.evaluate(() => { const R = ZooGS._run(), Q = R.qs[R.n - 1]; return Q.son ? { son: true, right: Q.item.opts.indexOf(Q.item.good), nb: Q.item.opts.length } : { son: false, right: Q.opts.indexOf(Q.t), nb: Q.opts.length }; });
      const sel = q.son ? "#gs-body .ph-pic" : "#gs-body .gs-grid .gs-let", idx = good ? q.right : (q.right + 1) % q.nb, b = p.locator(sel).nth(idx);
      await p.waitForTimeout(380); await b.click(); if (twice) await b.click({ force: true }).catch(() => {});
      await p.waitForFunction(v => { const R = ZooGS._run(); return !R || R.n > v; }, k, { timeout: 9000 });
    }
    async function play(p, good) {   /* good : fonction (question, rang) → vrai / faux */
      const r = await runOf(p);
      for (let i = 0; i < r.qs.length; i++) await answer(p, good(r.qs[i], i), i === 0);
      await p.locator("#gs-body [data-rv-end]").waitFor({ state: "attached" });
      return r;
    }
    const noFlow = p => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

    /* --- 1. fin d’étape du parcours habituel : série adaptée, double toucher, réussite, roue, jamais d’attente --- */
    let p = await pupil(Object.assign({ gs: gsProgress("Moi", PRENOM, JOURNAL) }, SON));
    assert.match(await hero(p), /Ma mission :\s*je révise[\s\S]*🔄 Je révise/, "fin de l’étape du prénom : « Je révise » est proposé");
    assert.equal(await noFlow(p), true);
    await shot(p, "eleve-1-mission");
    const before = await prog(p);
    const worked = await p.evaluate(() => ZooGS.revTargets(__t.getSes().sid).map(t => t.key));
    assert.ok(worked.indexOf("cap:O") >= 0 && worked.indexOf("son:l") >= 0 && worked.every(k => /^(cap|script|curs|capscript|scriptcurs):[MOI]$|^son:l$/.test(k)), "cibles = seulement les lettres du prénom et le son travaillé : " + worked.join(" "));
    await p.locator("#home-body .home-hero .go-next").dblclick();   /* double toucher sur le gros bouton : une seule série */
    await p.locator("#v-gs").waitFor({ state: "visible" });
    let r = await runOf(p);
    assert.deepEqual([r.revise, r.carte, r.qs.length, r.need, r.n], [true, "gs:prenom:d5", 8, 6, 1], "une série de 8 questions, 6 bonnes réponses pour « Bravo »");
    assert.ok(r.qs.every(q => worked.indexOf(q.key) >= 0), "aucune notion jamais rencontrée");
    assert.ok(r.qs.some(q => q.key === "cap:O" && q.fragile), "la lettre ratée récemment (O en capitale) est dans la série");
    assert.equal(new Set(r.qs.map(q => q.key)).size, 8, "assez de cibles : aucune répétition");
    assert.equal(r.qs[0].fragile, false, "la série commence par une notion réussie");
    assert.equal(await p.locator("#gs-body .listen-count").innerText(), "1 sur 8");
    assert.equal(await p.locator("#gs-body button").evaluateAll(a => a.filter(b => /stat|score|%/i.test(b.textContent)).length), 0, "aucun écran de chiffres pour l’élève");
    await shot(p, "eleve-2-question-lettre");
    r = await play(p, () => true);
    let s = await prog(p);
    assert.equal(await p.locator("#gs-body [data-rv-end]").getAttribute("data-rv-end"), "1");
    assert.equal(s.gs.rev.runs.length, 1, "double toucher sur une réponse : une seule série rangée"); assert.deepEqual([s.gs.rev.runs[0].q, s.gs.rev.runs[0].g, s.gs.rev.runs[0].ok], [8, 8, 1]);
    assert.equal(r.qs.reduce((a, q) => a + s.gs.rev.t[q.key][4], 0), 8, "une réponse par question, rangée côté révision");
    assert.deepEqual(s.gs.lecture, before.gs.lecture, "aucun palier validé ni retiré par la révision"); assert.equal(s.gs.series.length, before.gs.series.length, "le journal des séries de lettres n’est pas touché");
    assert.equal(s.gs.carte.loop["gs:prenom:d5"], true, "le tour est fait"); assert.equal(s.coins, p.__c0, "aucune pièce");
    assert.equal(s.wheels, before.wheels + 1, "série réussie : un tour de roue, un seul");
    await shot(p, "eleve-4-fin");
    assert.doesNotMatch(await home(p), /je révise/i, "révision faite : la suite du parcours, sans attente");
    await p.context().close();
    ok("fin d’étape : série adaptée de 8 questions sur les seules notions travaillées, double toucher sans effet, réussite rangée à part, une roue, aucune pièce, la suite s’ouvre");

    /* --- 2. série ratée : comptée, jamais bloquante, ni roue ; les cibles ratées deviennent prioritaires --- */
    p = await pupil(Object.assign({ gs: gsProgress("Moi", PRENOM, JOURNAL) }, SON));
    await go(p); await p.locator("#v-gs").waitFor({ state: "visible" });
    r = await play(p, (q, i) => i >= 5);   /* 5 erreurs, 3 réussites */
    s = await prog(p);
    assert.equal(await p.locator("#gs-body [data-rv-end]").getAttribute("data-rv-end"), "0");
    assert.match(await p.locator("#gs-body [data-rv-end]").innerText(), /Presque ![\s\S]*Tu en as trouvé 3 sur 8\. On les reverra une autre fois\./);
    assert.deepEqual(await p.locator("#gs-body [data-rv-end] button").evaluateAll(a => a.map(b => b.textContent.trim())), ["Continuer ➜"], "un seul bouton de fin");
    assert.equal(s.wheels, 0, "ratée : pas de roue"); assert.equal(s.coins, p.__c0); assert.equal(s.gs.carte.loop["gs:prenom:d5"], true, "ratée : le tour est compté quand même");
    const failed = r.qs.slice(0, 5).map(q => q.key);
    const next = await p.evaluate(() => { const sid = __t.getSes().sid, all = ZooGS.revTargets(sid), P = ZooGSRevise.pick(all, { q: 8, day: ZooGSRevise.dayOf(Date.now()) }); return { frag: all.filter(t => t.fragile).map(t => t.key), list: P.list.map(t => t.key) }; });
    failed.forEach(k => { assert.ok(next.frag.indexOf(k) >= 0, k + " : à consolider après l’erreur"); assert.ok(next.list.indexOf(k) >= 0, k + " : dans la révision suivante"); });
    await p.locator("#gs-body [data-rv-end] button").click(); await p.locator("#home-body .home-hero .go-next").waitFor();
    assert.doesNotMatch(await hero(p), /je révise/i, "ratée : jamais de retour forcé ni de blocage");
    await p.context().close();
    ok("série ratée : « Presque », tour compté, ni roue ni pièce, la suite s’ouvre ; les 5 cibles ratées sont à consolider et reviennent à la révision suivante");

    /* --- 3. série quittée ou page rechargée : rien n’est gardé, la révision est reproposée --- */
    p = await pupil(Object.assign({ gs: gsProgress("Moi", PRENOM, JOURNAL) }, SON));
    await go(p); await p.locator("#v-gs").waitFor({ state: "visible" });
    await answer(p, true); await answer(p, false);
    await p.locator("#gs-body .listen-top button", { hasText: "Arrêter" }).click();
    await p.locator("#gs-body button", { hasText: "Oui, j’arrête" }).click();
    await p.locator("#home-body .home-hero .go-next").waitFor();
    s = await prog(p);
    assert.match(await hero(p), /je révise/i, "série quittée : la révision est reproposée");
    assert.equal(s.gs.rev.runs.length, 0); assert.ok(Object.keys(s.gs.rev.t).every(k => !s.gs.rev.t[k][4] && !s.gs.rev.t[k][5]), "série quittée : aucune réponse gardée");
    assert.ok(!((s.gs.carte || {}).loop || {})["gs:prenom:d5"]);
    const saved = await p.evaluate(() => { const d = __t.getData(), sid = __t.getSes().sid; return JSON.parse(JSON.stringify({ gs: d.gs[sid] })); });
    await p.context().close();
    p = await pupil(Object.assign(saved, SON));
    assert.match(await hero(p), /je révise/i, "après recharge : la révision est reproposée");
    await go(p); await p.locator("#v-gs").waitFor({ state: "visible" });
    assert.equal((await runOf(p)).qs.length, 8, "une série entière repart");
    await p.context().close();
    ok("reprise : série quittée (confirmation) ou page rechargée = rien de gardé, une série entière est reproposée");

    /* --- 4. débutant sans historique, données rares --- */
    p = await pupil({ gs: gsProgress("Moi", () => false, []) });
    assert.doesNotMatch(await hero(p), /je révise/i, "débutant : rien à réviser, l’activité n’est pas proposée");
    assert.equal(await p.evaluate(() => ZooGS.revTargets(__t.getSes().sid).length), 0, "débutant : aucune cible inventée");
    await p.context().close();
    const AT = [{ id: "aa", act: "lettres", at: "prenom", after: "cap", rep: 1 }];
    p = await pupil({ gs: gsProgress("Moi", () => false, []) }, { def: false, inserts: AT });
    assert.doesNotMatch(await hero(p), /je révise/i, "placée avant toute lettre travaillée : sautée, le parcours continue");
    await p.context().close();
    p = await pupil({ gs: gsProgress("Moi", x => x.comp === "cap" && PRENOM(x), []) }, { def: false, inserts: AT });
    assert.match(await hero(p), /je révise/i);
    await go(p); await p.locator("#v-gs").waitFor({ state: "visible" });
    r = await runOf(p);
    assert.equal(r.qs.length, 6, "3 lettres connues : série raccourcie à 6 questions");
    const cnt = {}; r.qs.forEach(q => { cnt[q.key] = (cnt[q.key] || 0) + 1; });
    assert.ok(Object.keys(cnt).length === 3 && Object.keys(cnt).every(k => cnt[k] === 2), "chaque lettre deux fois au plus");
    assert.ok(r.qs.every((q, i) => !i || q.key !== r.qs[i - 1].key), "jamais deux fois de suite la même");
    assert.ok(r.qs.every(q => !q.fragile), "sans réponse observée : aucune lettre déclarée fragile");
    await p.context().close();
    ok("débutant : rien n’est proposé sans notion travaillée ; données rares : 3 lettres = 6 questions, sans diagnostic arbitraire");

    /* --- 5. parcours personnalisés intacts --- */
    p = await pupil(Object.assign({ gs: gsProgress("Moi", PRENOM, JOURNAL) }, SON), { classe: { steps: ["cap", "capscript"] } });
    let list = await p.evaluate(() => ZooGSCtx().carte.list(__t.getSes().sid).map(x => x.id + ":" + x.act));
    assert.ok(list.indexOf("d5:lettres") < 0 && list.indexOf("d4:trois") >= 0, "parcours des lettres personnalisé : « Je révise » n’est pas ajouté (" + list.join(" ") + ")");
    assert.doesNotMatch(await hero(p), /je révise/i);
    await p.context().close();
    const MINE = [{ id: "zz", act: "debut", at: "prenom", after: "", rep: 1 }];
    p = await pupil(Object.assign({ gs: gsProgress("Moi", PRENOM, JOURNAL) }, SON), { inserts: MINE });
    list = await p.evaluate(() => ZooGSCtx().carte.list(__t.getSes().sid).map(x => x.id + ":" + x.act));
    assert.deepEqual(list, ["zz:debut"], "liste enregistrée pour l’élève : gardée telle quelle");
    await p.context().close();
    ok("parcours personnalisés : ni un parcours des lettres réglé ni une liste enregistrée ne reçoivent « Je révise »");

    /* --- 6. récompenses désactivées : la série se joue, aucune roue --- */
    p = await pupil(Object.assign({ gs: gsProgress("Moi", PRENOM, JOURNAL) }, SON), { settings: { reward: false, tracks: { "s-moi": { lecture: "gs" } } } });
    assert.match(await hero(p), /je révise/i);
    await go(p); await p.locator("#v-gs").waitFor({ state: "visible" });
    await play(p, () => true); s = await prog(p);
    assert.equal(s.wheels, 0, "récompenses désactivées : pas de roue"); assert.equal(s.coins, p.__c0); assert.equal(s.gs.rev.runs.length, 1, "la révision est rangée quand même");
    await p.locator("#gs-body [data-rv-end]").waitFor();   /* la carte de fin reste à l’écran (pas de roue) */
    await shot(p, "eleve-4-fin-bravo");
    await p.context().close();
    ok("récompenses désactivées : la série se joue et se range, aucune roue ni pièce");

    /* --- 7. tailles d’écran : question de lettre et question de son, sans débordement, cibles tactiles --- */
    const SIZES = [["320", { viewport: { width: 320, height: 568 }, hasTouch: true }], ["375", { viewport: { width: 375, height: 667 }, hasTouch: true }], ["430", { viewport: { width: 430, height: 932 }, hasTouch: true }], ["tablette", { viewport: { width: 768, height: 1024 }, hasTouch: true }], ["ancien-ipad", { viewport: { width: 1024, height: 768 }, hasTouch: true }]];
    for (const [name, ctx] of SIZES) {
      /* profil court (3 capitales, 2 sons fragiles) : la série contient toujours des lettres et des sons */
      p = await pupil({ gs: gsProgress("Moi", x => x.comp === "cap" && PRENOM(x), JOURNAL), phono: { done: { l: true, on: true }, passes: { l: 1, on: 1 } }, stats: { snd: { l: { p: [2, 4] }, on: { p: [3, 3] } } } }, { ctx, old: name === "ancien-ipad", def: false, inserts: AT });
      await go(p); await p.locator("#v-gs").waitFor({ state: "visible" });
      r = await runOf(p);
      let seenSon = false, seenLet = false;
      for (let i = 0; i < r.qs.length; i++) {
        const q = r.qs[i], sel = q.son ? "#gs-body .ph-pic" : "#gs-body .gs-grid .gs-let";
        assert.equal(await p.locator(sel).count(), q.choix, name + " : tous les choix affichés");
        const boxes = await p.locator(sel).evaluateAll(a => a.map(b => { const c = b.getBoundingClientRect(); return [c.left, c.right, c.width, c.height]; }));
        const W = ctx.viewport.width;
        boxes.forEach(b => { assert.ok(b[0] >= 0 && b[1] <= W + 1, name + " : un choix sort de l’écran"); assert.ok(b[2] >= 44 && b[3] >= 44, name + " : cible tactile de 44 px au moins (" + b[2] + " × " + b[3] + ")"); });
        assert.equal(await noFlow(p), true, name + " : pas de débordement horizontal");
        if (q.son && !seenSon) { seenSon = true; await shot(p, "eleve-3-question-son-" + name); assert.match(await p.locator("#gs-body .listen-msg").innerText(), /Touche l’image où tu entends/); }
        if (!q.son && !seenLet) { seenLet = true; await shot(p, "eleve-2-question-lettre-" + name); }
        await answer(p, true);
      }
      assert.ok(seenSon && seenLet, name + " : lettres et son dans la même série");
      await p.locator("#gs-body [data-rv-end]").waitFor({ state: "attached" });
      assert.equal(await noFlow(p), true); await shot(p, "eleve-4-fin-" + name);
      await p.context().close();
    }
    ok("écrans 320, 375, 430 px, tablette et ancien iPad simulé : lettres et sons jouables au doigt, cibles ≥ 44 px, aucun débordement");

    /* ================= enseignant ================= */
    const AJ = [{ id: "f1", c: "cap", k: "x", q: 4, g: 2, ok: false, ts: NOW - 3 * DAY, a: "A A>N L>C Y" }, { id: "f2", c: "cap", k: "x", q: 4, g: 3, ok: true, ts: NOW - 2 * DAY, a: "A L>E Y A" }, { id: "f3", c: "curs", k: "x", q: 3, g: 2, ok: true, ts: NOW - DAY, a: "A Y>J L" }];
    const TEACH = { gs: ["p4", "p5"], progress: {
      p4: { gs: gsProgress("Alya", PRENOM, AJ), phono: { done: { l: true } }, stats: { snd: { l: { p: [4, 5] } } } },
      p5: { gs: gsProgress("Karim", () => false, []) } } };
    const teacherInit = v => { window.speechSynthesis = undefined; if (window.top !== window) return; window.__gsDefaut = true; try { localStorage.setItem("sb-test-auth-token", JSON.stringify({ access_token: "x" })); } catch (e) {} window.__carteFixture = v; };
    async function teacher(opts) {
      const t = await page(opts, teacherInit, TEACH);
      await t.goto(url + "enseignants-test.html?teacher=1&pedago=1&gs=1");
      await t.locator(".teacher-nav [data-tab=pedagogie]").evaluate(el => el.click());
      await t.locator(".pb-kid").first().waitFor();
      await t.evaluate(() => { const a = window.__auth; let v = a.zooSettings; a.__saves = 0; Object.defineProperty(a, "zooSettings", { configurable: true, get: () => v, set: x => { a.__saves++; v = x; } }); });
      return t;
    }
    const saves = t => t.evaluate(() => window.__auth.__saves);
    async function kid(t, name) { if (await t.locator(".pb-fback").count()) await t.locator(".pb-fback").click(); await t.locator(".pb-kid", { hasText: name }).first().click(); await t.locator(".pb-c1reg").waitFor(); }

    /* --- 8. fiche de l’élève : cibles à consolider, faits observés --- */
    let t = await teacher({ viewport: { width: 1280, height: 900 } });
    await kid(t, "Alya");
    const rv = t.locator(".pb-rv");
    await rv.waitFor();
    assert.equal(await rv.count(), 1); assert.equal(await rv.getAttribute("data-rv"), "3");
    const rvTxt = (await rv.innerText()).replace(/\s+/g, " ");
    assert.match(rvTxt, /🔄 Je révise · 16 notions travaillées · 0 maîtrisée · 13 encore peu vues/, "travaillées et maîtrisées sont distinguées : " + rvTxt);
    assert.match(rvTxt, /À consolider \(3\) :/); assert.match(rvTxt, /Pas encore de révision faite\./);
    assert.deepEqual(await rv.locator(".pb-rv-c").evaluateAll(a => a.map(x => x.title)), ["L en capitale · 2 erreurs sur 2 réponses", "Y en cursive · 1 erreur sur 1 réponse", "son « l » · 5 erreurs sur 9 réponses"], "chaque cible porte le décompte observé");
    assert.equal(await rv.locator("button, a, input, select").count(), 0, "bloc de lecture seule, sans commande");
    assert.match((await t.locator(".gsx").first().innerText()).replace(/\s+/g, " "), /Parcours GS par défaut : .*« Je trouve le son », « Je révise » et l’évaluation « Les trois écritures »/);
    assert.match((await t.locator(".gsx").first().innerText()).replace(/\s+/g, " "), /🔄 Je révise/, "« Son parcours » montre la révision à la fin de l’étape");
    await rv.scrollIntoViewIfNeeded(); await shot(t, "enseignant-1-fiche");
    await kid(t, "Karim");
    assert.equal(await t.locator(".pb-rv").count(), 0, "élève sans notion travaillée : aucun bloc, aucun diagnostic");
    assert.equal(await saves(t), 0, "consulter la fiche n’enregistre rien"); assert.deepEqual(t.writes, []);
    /* mode Simple : pas de bloc en plus */
    await t.locator("#modeSwitch button", { hasText: "Simple" }).click(); await t.locator("#simpleSpace").waitFor({ state: "visible" });
    assert.equal(await t.locator(".pb-rv").evaluateAll(a => a.filter(x => x.getClientRects().length).length), 0, "mode Simple : rien d’ajouté");
    await t.context().close();
    /* téléphone : le bloc tient dans l’écran */
    t = await teacher({ viewport: { width: 375, height: 667 }, hasTouch: true });
    await kid(t, "Alya"); await t.locator(".pb-rv").waitFor(); await t.locator(".pb-rv").scrollIntoViewIfNeeded();
    const rb = await t.locator(".pb-rv").evaluate(x => { const c = x.getBoundingClientRect(); return [c.left, c.right]; });
    assert.ok(rb[0] >= 0 && rb[1] <= 376, "téléphone : le bloc ne déborde pas"); assert.equal(await noFlow(t), true);
    await shot(t, "enseignant-1-fiche-telephone");
    await t.context().close();
    ok("fiche : « À consolider » d’après les réponses observées (travaillées / maîtrisées / peu vues), rien pour un élève sans donnée, rien en mode Simple, téléphone sans débordement");

    /* --- 9. Catalogue : une seule ligne « Je révise », réglage standard, aperçu sans écriture --- */
    t = await teacher({ viewport: { width: 1280, height: 900 } });
    await t.locator('.teacher-nav [data-tab="reglages"]').click();
    await t.locator("#pedaCatalogue button", { hasText: "Index des activités" }).click();
    await t.locator("#pedaCatalogue .cat-row").first().waitFor();
    const lines = await t.evaluate(() => [...document.querySelectorAll("#pedaCatalogue .cat-row")].map(r => r.dataset.catAct + "|" + r.querySelector("strong").textContent).filter(x => /révis/i.test(x)));
    assert.deepEqual(lines, ["lec.revision|Je révise"], "une seule ligne, identité gardée, plus d’ancien intitulé");
    const row = t.locator('#pedaCatalogue .cat-row[data-cat-act="lec.revision"]');
    await row.scrollIntoViewIfNeeded(); await row.locator("[data-cat-ix-help]").click();
    assert.match((await row.innerText()).replace(/\s+/g, " "), /revoit des lettres et des sons qu’il a déjà travaillés.*Rien n’est bloqué\. Dans Je découvre les lettres · GS/);
    await shot(t, "enseignant-2-index");
    await row.locator("[data-cat-ix-gear]").click();
    const dlg = t.locator("dialog.cat-dialog"); await dlg.locator("[data-cat-ix-num]").waitFor();
    assert.match((await dlg.innerText()).replace(/\s+/g, " "), /Réglages généraux de « Je révise ».*Nombre de questions d’une série \(4 à 12\)/);
    assert.equal((await dlg.locator("[data-cat-ix-num-val]").innerText()).trim(), "8");
    await shot(t, "enseignant-3-reglage");
    assert.equal(await saves(t), 0, "ouvrir le réglage n’enregistre rien");
    await dlg.locator("[data-cat-ix-num] button", { hasText: "+" }).click();
    await t.waitForFunction(() => { const s = window.__auth.zooSettings; return s && s.settings && s.settings.gs && s.settings.gs.lecture && s.settings.gs.lecture.revise && s.settings.gs.lecture.revise.q === 9; });
    assert.equal((await dlg.locator("[data-cat-ix-num-val]").innerText()).trim(), "9");
    for (let i = 0; i < 6; i++) await dlg.locator("[data-cat-ix-num] button", { hasText: "+" }).click({ force: true }).catch(() => {});
    await sleep(600);
    assert.equal(await t.evaluate(() => window.__auth.zooSettings.settings.gs.lecture.revise.q), 12, "borné à 12");
    const keys = await t.evaluate(() => Object.keys(window.__auth.zooSettings.settings.gs.lecture));
    assert.ok(keys.indexOf("revise") >= 0, "réglage rangé dans les réglages des lettres de GS (aucun autre réglage créé)");
    await dlg.locator("button", { hasText: "Fermer" }).click();
    /* aperçu : vraie série sur un élève de démonstration fictif, rien n’est écrit */
    const s0 = await saves(t), w0 = t.writes.length;
    await row.locator("[data-cat-ix-try]").click();
    if (await t.locator("dialog.cat-dialog [data-cat-ix-go]").count()) await t.locator("dialog.cat-dialog [data-cat-ix-go]").click();
    await t.waitForFunction(() => { const f = document.querySelector("dialog.exercise-preview iframe"); return f && f.style.visibility !== "hidden"; }, null, { timeout: 12000 });
    const f = t.frames().find(x => /apercu=1/.test(x.url()));
    await f.waitForFunction(() => window.ZooGS && ZooGS._run && ZooGS._run() && ZooGS._run().revise);
    const pv = await f.evaluate(() => { const R = ZooGS._run(); return { pv: !!R.pv, n: R.qs.length, son: R.qs.some(q => q.son), frag: R.qs.filter(q => q.fragile).length }; });
    assert.deepEqual([pv.pv, pv.n], [true, 12], "aperçu : série au nombre de questions réglé (12)"); assert.ok(pv.son && pv.frag >= 1, "aperçu : lettres, sons et notions fragiles de l’élève de démonstration");
    await shot(t, "enseignant-4-apercu");
    for (let i = 0; i < pv.n; i++) {
      const k = await f.evaluate(() => ZooGS._run().n);
      const q = await f.evaluate(() => { const R = ZooGS._run(), Q = R.qs[R.n - 1]; return Q.son ? { son: true, right: Q.item.opts.indexOf(Q.item.good) } : { son: false, right: Q.opts.indexOf(Q.t) }; });
      await f.waitForTimeout(380); await f.locator(q.son ? "#gs-body .ph-pic" : "#gs-body .gs-grid .gs-let").nth(q.right).click();
      await f.waitForFunction(v => { const R = ZooGS._run(); return !R || R.n > v; }, k, { timeout: 9000 });
    }
    await f.locator("#gs-body [data-rv-end]").waitFor({ state: "attached" });
    assert.equal(await f.evaluate(() => { const d = __t.getData(); return (d.wheels || []).length; }).catch(() => 0), 0, "aperçu : aucune roue");
    assert.equal(await saves(t), s0, "aperçu : aucun réglage enregistré"); assert.equal(t.writes.length, w0, "aperçu : aucune écriture réseau");
    await t.context().close();
    ok("Catalogue : une seule ligne « Je révise » (même identité), nombre de questions réglable de 4 à 12 et enregistré, « ▶ Essayer » joue une vraie série sans rien écrire");

    assert.deepEqual(errors, [], "erreurs de page : " + errors.join(" | "));
    console.log("\n" + n + " parties réussies");
  } catch (e) { console.error(e); process.exitCode = 1; }
  finally { if (browser) await browser.close(); srv.kill(); }
})();
