/* Réglage des étapes, français GS : de l’enseignant (Catalogue) à l’élève (Zoo), sur les faux serveurs, ordinateur et téléphone.
   Lancer : python3 tools/build_test_pages.py && node tools/test_etapes_gs.js   (CAPTURES=dossier : garde les captures de la démonstration) */
const {chromium} = require("playwright"), {spawn} = require("child_process"), path = require("path"), fs = require("fs"), A = require("assert");
const port = 8873, base = "http://127.0.0.1:" + port + "/", SHOTS = process.env.CAPTURES || "";
let n = 0; const ok = t => console.log("OK " + (++n) + " " + t);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const shot = async (p, name, o) => { if (SHOTS) { fs.mkdirSync(SHOTS, {recursive: true}); await p.screenshot(Object.assign({path: path.join(SHOTS, name + ".png")}, o || {})); } };
const DAY = d => new Date("2027-01-" + d + "T09:00:00");

(async () => {
  const srv = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")]);
  await sleep(800);
  const b = await chromium.launch();
  try {
    /* ================= ENSEIGNANT : Catalogue › Apprendre à lire › À partir de la GS › une étape ================= */
    async function teacher(w, h, keep) {
      const ctx = await b.newContext({viewport: {width: w, height: h}, reducedMotion: "reduce"});
      await ctx.route("**/*", r => r.request().url().startsWith(base) ? r.continue() : r.abort());
      await ctx.addInitScript(k => { if (window.top !== window) return; window.__carteFixture = window.__carteFixture || {gs: ["p4"]}; try { localStorage.setItem("sb-test-auth-token", JSON.stringify({access_token: "x"})); if (k && !sessionStorage.getItem("fake-zoo-settings")) sessionStorage.setItem("fake-zoo-settings", k); } catch (e) {} }, keep || "");
      const p = await ctx.newPage(); p.setDefaultTimeout(10000); p.errors = []; p.on("pageerror", e => p.errors.push(e.message));
      p.open = async () => { await p.goto(base + "enseignants-test.html?teacher=1&pedago=1&gs=1"); await p.locator('.teacher-nav [data-tab="pedagogie"]').waitFor({state: "visible"}); await sleep(500); };
      p.step = async name => {
        await p.locator('.teacher-nav [data-tab="reglages"]').click(); await p.locator("#pedaCatalogue .cat-tile").first().waitFor();
        await p.locator("#pedaCatalogue [data-cat-module=lire]").click();
        await p.locator('#pedaCatalogue [data-cat-branch="lire.a-partir-de-la-gs"]').click();
        await p.locator("#pedaCatalogue .cat-step", {hasText: name}).first().click(); await sleep(250);
      };
      p.box = () => p.locator("[data-cat-etape]").locator("visible=true").first();
      p.edit = async () => { await p.box().locator("[data-cat-etape-edit]").click(); await p.locator("dialog.et-dialog[open]").waitFor(); };
      p.gs = () => p.evaluate(() => JSON.parse(JSON.stringify((window.__auth.zooSettings.settings.gs || {}))));
      p.cur = () => p.evaluate(() => { const c = document.querySelector("#pedaCatalogue .cat-step[aria-current=true]"); return c ? c.textContent : ""; });
      p.closed = async () => { await p.locator("dialog.et-dialog").waitFor({state: "detached"}); };
      await p.open();
      return p;
    }
    let p = await teacher(1280, 900);
    /* pose le réglage recommandé (rangé avec les révisions, réglages avancés) puis enregistre */
    p.reco = async () => { await p.locator("[data-et-rev-toggle]").click(); await p.locator("[data-et-reco]").click(); if (await p.locator("[data-et-reco]").innerText().then(t => /Confirmer/.test(t))) await p.locator("[data-et-reco]").click(); };
    p.cancel = async () => { await p.locator("[data-et-cancel], [data-et-cancel2]").locator("visible=true").first().click(); };
    await p.step("prénom");
    A.equal(await p.box().getAttribute("data-cat-etape"), "prenom"); A.equal(await p.box().getAttribute("data-cat-etape-state"), "legacy");
    A.match(await p.box().innerText(), /Parcours habituel du Zoo/);
    const url0 = p.url();
    await shot(p, "pc-1-catalogue-etape");
    ok("Catalogue : l’étape « Les lettres du prénom » affiche ses activités (parcours habituel tant que rien n’est réglé)");

    await p.edit();
    A.equal(await p.locator("[data-et-state]").getAttribute("data-et-state"), "legacy");
    await p.cancel(); await p.closed();
    A.match(await p.cur(), /prénom/); A.deepEqual(await p.gs(), {}); A.equal(p.url(), url0);
    ok("Annuler sans changement : éditeur fermé, même étape affichée, rien d’enregistré, aucun changement de page");

    await p.edit(); await p.reco();
    A.equal(await p.locator('[data-et-sec="must"] [data-et-row]').count(), 2); A.equal(await p.locator('[data-et-sec="rev"] [data-et-item]').count(), 2);
    const txt = await p.locator("dialog.et-dialog").innerText();
    for (const t of ["Questions par série", "Séries réussies d’affilée", "Choix proposés", "Réussite", "révisions programmées", "Avant le groupe suivant"]) A.ok(txt.includes(t), "éditeur : « " + t + " »");
    await shot(p, "pc-2-editeur-recommande");
    /* modifié puis abandonné : deux touchers, rien n’est gardé */
    await p.cancel(); A.equal(await p.locator("dialog.et-dialog[open]").count(), 1, "un premier toucher prévient");
    await p.cancel(); await p.closed(); A.deepEqual(await p.gs(), {});
    ok("éditeur : activités et révisions séparées, les quatre réglages nommés ; abandon d’un réglage modifié en deux touchers, rien d’enregistré");

    await p.edit(); await p.reco(); await p.locator("[data-et-save]").click(); await p.closed();
    A.equal(await p.box().getAttribute("data-cat-etape-state"), "saved"); A.match(await p.cur(), /prénom/); A.equal(p.url(), url0);
    A.match(await p.box().locator("[data-cat-etape-msg]").innerText(), /enregistré/i);
    let gs = await p.gs(), plan = gs.lecture.etapes.steps.prenom;
    A.deepEqual(plan.items.map(x => x.kind + ":" + x.act + ":" + x.c.n), ["must:cap:2", "must:cap:3", "rev:script:2", "rev:curs:2"]);
    A.deepEqual(plan.items[1].c.plus, {m: "add", n: 3}); A.equal(new Set(plan.items.map(x => x.id)).size, 4);
    const ids = plan.items.map(x => x.id);
    await shot(p, "pc-4-etape-reglee");
    ok("réglage recommandé enregistré : capitales 2 choix, puis d’autres lettres en cibles, script et cursive en révisions ; retour à la même étape");

    /* rouvert après rechargement de la page : rien n’est simplifié ni effacé à l’ouverture */
    await p.open(); await p.step("prénom");
    A.equal(await p.box().getAttribute("data-cat-etape-state"), "saved"); A.equal(await p.box().locator("[data-cat-etape-item]").count(), 2);
    await p.edit();
    A.equal(await p.locator("[data-et-state]").getAttribute("data-et-state"), "saved");
    A.deepEqual(await p.locator("[data-et-row]").evaluateAll(l => l.map(x => x.dataset.etItems)), [ids[0], ids[1]]);
    A.deepEqual(await p.locator('[data-et-sec="rev"] [data-et-item]').evaluateAll(l => l.map(x => x.dataset.etItem)), [ids[2], ids[3]]);
    A.equal(await p.locator("[data-et-save]").isDisabled(), true, "rien changé : rien à enregistrer");
    /* place et fréquence de la révision en cursive : sans toucher au contenu */
    await p.locator("[data-et-rev-toggle]").click();
    const curs = p.locator('[data-et-item="' + ids[3] + '"]');
    await curs.locator('[data-et="after"]').selectOption("1"); await curs.locator('[data-et="every"]').selectOption("1");
    A.equal(await p.locator("[data-et-warn]").locator("visible=true").count(), 0, "aucune alerte : le contenu n’a pas changé");
    await p.locator("[data-et-save]").click(); await p.closed();
    gs = await p.gs(); plan = gs.lecture.etapes.steps.prenom;
    A.deepEqual(plan.items.map(x => x.id), ids); A.deepEqual([plan.items[3].after, plan.items[3].every], [1, 1]);
    ok("réglage rouvert après rechargement : identique ; place et fréquence d’une révision changées, mêmes identifiants");

    /* contenu changé : l’éditeur prévient ; puis on remet le réglage pour la suite */
    await p.edit();
    const row0 = p.locator('[data-et-row="0"]');
    await row0.locator(".et-adv > summary").click(); await row0.locator('[data-et="plus"]').selectOption("add");
    A.equal(await p.locator('[data-et-row="0"] [data-et-warn]').isVisible(), true);
    A.match(await p.locator('[data-et-row="0"] [data-et-warn]').innerText(), /recommenc|refaire|repart/i);
    await p.cancel(); await p.cancel(); await p.closed();
    await p.edit(); await p.locator("[data-et-rev-toggle]").click();
    await p.locator('[data-et-item="' + ids[3] + '"] [data-et="after"]').selectOption("2"); await p.locator('[data-et-item="' + ids[3] + '"] [data-et="every"]').selectOption("2");
    await p.locator("[data-et-save]").click(); await p.closed();
    ok("contenu d’un palier changé : l’éditeur prévient que les élèves le referont ; abandonné, rien ne change");

    /* deuxième étape : Groupe 1 (clé = ses lettres) */
    await p.step("Groupe 1"); A.equal(await p.box().getAttribute("data-cat-etape"), "AIORLS"); A.equal(await p.box().getAttribute("data-cat-etape-state"), "legacy");
    await p.edit(); await p.reco(); await p.locator("[data-et-save]").click(); await p.closed();
    A.match(await p.cur(), /Groupe 1/);
    /* puis retour au parcours habituel d’une étape d’essai (Groupe 2) : rien ne reste */
    await p.step("Groupe 2"); await p.edit(); await p.reco(); await p.locator("[data-et-save]").click(); await p.closed();
    A.ok((await p.gs()).lecture.etapes.steps.EUMTFB);
    await p.edit(); await p.locator("[data-et-back]").click(); A.equal(await p.locator("dialog.et-dialog[open]").count(), 1); await p.locator("[data-et-back]").click(); await p.closed();
    gs = await p.gs();
    A.deepEqual(Object.keys(gs.lecture.etapes.steps).sort(), ["AIORLS", "prenom"]); A.equal(await p.box().getAttribute("data-cat-etape-state"), "legacy"); A.match(await p.cur(), /Groupe 2/);
    A.equal(new Set([].concat(gs.lecture.etapes.steps.prenom.items, gs.lecture.etapes.steps.AIORLS.items).map(x => x.id)).size, 8, "identifiants uniques dans tout le module");
    A.deepEqual(p.errors, []);
    ok("Groupe 1 réglé (clé « AIORLS ») ; « Revenir au parcours habituel » en deux touchers retire le réglage du Groupe 2 ; aucune erreur de page");
    const SETTINGS = await p.evaluate(() => JSON.stringify(window.__auth.zooSettings));
    const GS = gs, PRE = gs.lecture.etapes.steps.prenom.items, G1 = gs.lecture.etapes.steps.AIORLS.items;
    await p.context().close();

    /* téléphone 375 × 667 : plein écran, retour à la même étape */
    p = await teacher(375, 667, SETTINGS);
    p.cancel = async () => { await p.locator("[data-et-cancel], [data-et-cancel2]").locator("visible=true").first().click(); };
    await p.step("prénom"); await shot(p, "tel-1-catalogue-etape");
    A.equal(await p.box().getAttribute("data-cat-etape-state"), "saved");
    await p.edit();
    const r = await p.locator("dialog.et-dialog").evaluate(e => { const q = e.getBoundingClientRect(); return [Math.round(q.left), Math.round(q.top), Math.round(q.width), Math.round(q.height), document.documentElement.scrollWidth]; });
    A.deepEqual(r.slice(0, 4), [0, 0, 375, 667], "plein écran sur téléphone"); A.ok(r[4] <= 375, "pas de défilement horizontal");
    A.ok(await p.locator("dialog.et-dialog .et-body").evaluate(e => e.scrollWidth <= e.clientWidth + 1), "le contenu tient dans la largeur");
    await shot(p, "tel-2-editeur");
    await p.locator("[data-et-rev-toggle]").click();
    const q0 = await p.locator('[data-et-item="' + PRE[2].id + '"] output[data-et="q"]').innerText();
    await p.locator('[data-et-item="' + PRE[2].id + '"]').getByLabel("Questions par série : plus").click();
    await p.locator("[data-et-save]").click(); await p.closed();
    A.equal((await p.gs()).lecture.etapes.steps.prenom.items[2].q, Number(q0) + 1);
    A.equal(await p.box().getAttribute("data-cat-etape"), "prenom"); A.equal(await p.box().isVisible(), true);
    await p.edit(); await p.cancel(); await p.closed(); A.equal(await p.box().isVisible(), true);
    A.deepEqual(p.errors, []);
    await shot(p, "tel-5-etape-reglee");
    ok("téléphone 375 × 667 : éditeur en plein écran, sans défilement horizontal ; après enregistrement ou annulation, la même étape est affichée");
    await p.context().close();


    /* ================= ÉLÈVE : le Zoo reçoit ces réglages ================= */
    async function student(o) {
      o = o || {};
      const ctx = await b.newContext({viewport: {width: o.w || 1024, height: o.h || 768}, reducedMotion: "reduce"});
      await ctx.route("**/*", r => r.request().url().startsWith(base) ? r.continue() : r.abort());
      const p = await ctx.newPage(); p.setDefaultTimeout(10000); p.errors = []; p.on("pageerror", e => p.errors.push(e.message));
      await p.clock.install({time: DAY("11")});
      const name = o.name || "lea", sid = "s-" + name, settings = {reward: false, tracks: {[sid]: {lecture: "gs"}}, gs: o.gs === undefined ? GS : o.gs};
      if (o.paths) settings.paths = {gs: {classes: {}, students: {[sid]: {steps: o.paths}}}};
      await p.addInitScript(a => { window.speechSynthesis = undefined; window.__teacherSettingsFixture = a.settings; if (a.progress) window.__progressFixture = a.progress; }, {settings, progress: o.progress === null ? null : {gs: o.progress || {rituel: {lecture: 1}}}});
      await p.goto(base + "zoo-test.html?gs=1&sanscadeau=1&eleve=" + name); await p.waitForFunction(() => window.ZooGS && window.__t && __t.getSes().sid && document.querySelector(".home-hero .go-next")); await sleep(300);
      p.day = async d => { await p.clock.setSystemTime(DAY(d)); await p.evaluate(() => __t.show("home")); await sleep(150); };
      p.now = () => p.evaluate(() => { const sid = __t.getSes().sid, N = ZooGS._now(sid), G = ZooGS._mine(sid), it = N.i >= 0 ? N.items[N.i] : null;
        return JSON.parse(JSON.stringify({t: N.t, rev: N.rev ? {id: N.rev.item.id, comp: N.rev.comp, tg: N.rev.step.targets.join("")} : null,
          cur: it ? {key: it.step.key, comp: it.comp, id: it.step.plan ? it.step.plan.id : null, tg: it.step.targets.join(""), n: it.step.n} : null,
          et: G.etapes, val: {cap: G.lecture.cap.val, script: G.lecture.script.val, curs: G.lecture.curs.val}, series: G.series, home: (document.querySelector(".home-hero") || {}).innerText || ""})); });
      /* ouvre l’exercice proposé à l’accueil (vrai bouton) et renvoie ce qui va être joué */
      p.begin = async () => { await p.evaluate(() => { ZooGS._mine(__t.getSes().sid).diagnostic.check = false; __t.show("home"); });   /* la vérification ponctuelle du défi (une lettre) a ses propres essais : test_gs_recette */
        await p.locator(".home-hero .go-next").click(); await p.waitForFunction(() => ZooGS._run() && ZooGS._run().qs);
        return p.evaluate(() => { const R = ZooGS._run(); return JSON.parse(JSON.stringify({comp: R.comp, key: R.step.key, plan: R.plan || null, q: R.qs.length, n: R.step.n, aid: R.aid, tg: R.step.targets.join(""), asked: R.qs.map(x => x.t).join(""), opts: R.qs.map(x => x.opts.length)})); }); };
      /* termine la série en cours : toutes les réponses justes, ou toutes fausses (la règle du Zoo fait le reste) */
      p.finish = async good => { await p.evaluate(g => { const R = ZooGS._run(); R.good = g ? R.qs.length : 0; R.answers = R.qs.map(x => g ? x.t : "?"); ZooGS._end(); }, good); await sleep(120); };
      p.serie = async good => { const r = await p.begin(); await p.finish(good); return r; };
      /* une série jouée avec de vrais touchers */
      p.real = async () => {
        for (let i = 0; i < 40; i++) {
          const info = await p.evaluate(() => { const R = ZooGS._run(); if (!R) return null; if (!document.querySelector(".gs-grid .gs-let:not([disabled])")) return "wait"; const Q = R.qs[R.n - 1]; return {t: Q.t, w: R.K.w, n: R.n}; });
          if (info === null) break; if (info === "wait") { await p.clock.runFor(300); await sleep(30); continue; }
          await p.evaluate(a => { [].slice.call(document.querySelectorAll(".gs-grid .gs-let")).filter(x => x.textContent === ZooGSData.glyph(a.t, a.w))[0].click(); }, info);
          await p.clock.runFor(1700); await sleep(30);
        }
      };
      p.st = (key, id) => p.evaluate(a => { const G = ZooGS._mine(__t.getSes().sid), s = G.etapes.steps[a[0]], x = s && s.it[a[1]]; return x ? JSON.parse(JSON.stringify(x)) : null; }, [key, id]);
      return p;
    }
    const statusOf = x => x && x.val ? "acquis" : x && x.n > 0 ? "revoir" : "nouveau";

    /* ----- profil 1 : parcours neuf → le défi des lettres garde sa place ----- */
    p = await student({progress: null});
    let N = await p.now(); A.equal(N.t, "diag"); A.match(N.home, /défi des lettres/);
    await p.context().close();
    ok("parcours neuf : le défi des lettres passe toujours en premier (son rôle est gardé)");

    /* ----- profil 2 : démonstration complète, deux premiers groupes et révisions, sur plusieurs jours ----- */
    p = await student({});
    N = await p.now(); A.equal(N.t, "item"); A.equal(N.cur.id, PRE[0].id); A.equal(N.cur.comp, "cap"); A.equal(N.cur.n, 2); A.equal(N.cur.tg, "LEA");
    await shot(p, "eleve-pc-1-accueil");
    let R = await p.begin();
    A.equal(R.q, 8); A.ok(R.opts.every(x => x === 2)); A.ok(/^[LEA]+$/.test(R.asked)); A.equal(R.plan.kind, "must");
    await sleep(200); await shot(p, "eleve-pc-2-palier1-deux-choix");
    await p.real(); await sleep(200);
    A.equal(statusOf(await p.st("prenom", PRE[0].id)), "revoir", "1 série réussie sur 2 : pas encore acquis");
    await shot(p, "eleve-pc-3-fin-serie");
    await p.serie(true);
    A.equal(statusOf(await p.st("prenom", PRE[0].id)), "acquis");
    N = await p.now(); A.equal(N.cur.id, PRE[1].id); A.equal(N.cur.n, 3); A.equal(N.cur.tg.length, 6); A.ok(N.cur.tg.startsWith("LEA"));
    ok("palier 1 joué pour de vrai : capitales, 2 choix, 8 questions, lettres du prénom ; acquis après 2 séries réussies, pas avant");
    const extra = N.cur.tg.slice(3); let seen = "";
    R = await p.begin(); seen += R.asked; A.ok(R.opts.every(x => x === 3)); await sleep(200); await shot(p, "eleve-pc-4-palier2-autres-lettres"); await p.finish(true);
    R = await p.serie(true); seen += R.asked;
    A.ok(extra.split("").some(L => seen.includes(L)), "d’autres lettres (" + extra + ") sont demandées comme cibles");
    N = await p.now();
    A.equal(N.et.steps.prenom.by, "ok"); A.ok(N.et.steps.prenom.out);
    A.equal(statusOf(N.et.steps.prenom.it[PRE[2].id]), "nouveau"); A.equal(statusOf(N.et.steps.prenom.it[PRE[3].id]), "nouveau");
    A.deepEqual(Object.keys(N.val.curs), []); A.deepEqual(Object.keys(N.val.script), []); A.equal(Object.keys(N.val.cap).length, 2);
    A.equal(N.t, "item"); A.equal(N.cur.id, G1[0].id); A.equal(N.rev, null);
    ok("palier 2 : d’autres lettres deviennent de vraies cibles ; l’étape du prénom est sortie, script et cursive ne sont PAS déclarées acquises");

    await p.day("12");
    N = await p.now(); A.equal(N.t, "rev"); A.equal(N.rev.id, PRE[2].id); A.equal(N.rev.comp, "script"); A.equal(N.rev.tg, "LEA"); A.match(N.home, /revoir mes lettres/);
    await shot(p, "eleve-pc-5-jour2-revision");
    R = await p.begin(); A.equal(R.comp, "script"); A.equal(R.plan.kind, "rev"); A.equal(R.q, PRE[2].q + 0 || R.q); await sleep(200); await shot(p, "eleve-pc-6-revision-script");
    await p.finish(false);
    N = await p.now(); A.equal(N.t, "item", "révision ratée : la suite n’est pas bloquée"); A.equal(N.cur.id, G1[0].id);
    A.equal(statusOf(N.et.steps.prenom.it[PRE[2].id]), "revoir"); A.ok(!N.et.steps.prenom.it[PRE[2].id].aid, "jamais d’aide en révision");
    R = await p.serie(true); A.equal(R.plan.id, G1[0].id); A.equal(R.tg, "IORS", "Groupe 1 : ses lettres sans celles du prénom");
    ok("jour 2 : la révision en script des lettres du prénom revient toute seule, une fois ; ratée, elle ne bloque pas le Groupe 1");

    await p.day("13");
    N = await p.now(); A.equal(N.t, "rev"); A.equal(N.rev.id, PRE[3].id); A.equal(N.rev.comp, "curs", "cursive : deux séances après la sortie ; script ratée : pas avant 2 séances");
    R = await p.begin(); A.equal(R.comp, "curs"); await sleep(200); await shot(p, "eleve-pc-7-jour3-revision-cursive"); await p.finish(true);
    N = await p.now(); A.equal(statusOf(N.et.steps.prenom.it[PRE[3].id]), "acquis"); A.equal(statusOf(N.et.steps.prenom.it[PRE[2].id]), "revoir");
    A.equal(Object.keys(N.val.curs).length, 1); A.equal(Object.keys(N.val.script).length, 0, "la réussite vaut pour la cursive seulement");
    A.equal(N.t, "item");
    await p.day("14");
    N = await p.now(); A.equal(N.t, "rev"); A.equal(N.rev.id, PRE[2].id, "le script pas encore réussi est reproposé");
    await p.serie(true); N = await p.now(); A.equal(statusOf(N.et.steps.prenom.it[PRE[2].id]), "acquis"); A.equal(N.t, "item");
    await p.day("15"); N = await p.now(); A.equal(N.t, "item", "tout est acquis : plus de révision du prénom");
    const DEMO = N.et, DEMO_SERIES = N.series, DEMO_VAL = N.val;
    A.ok(N.series.some(x => x.r === 1 && x.e === "prenom") && N.series.some(x => !x.r && x.e === "AIORLS"));
    A.deepEqual(p.errors, []);
    await p.context().close();
    ok("jours 3 à 5 : cursive réussie = acquise pour la cursive seulement ; le script raté revient jusqu’à réussite, puis plus rien");

    /* ----- le réglage change la place des révisions : aucun changement du moteur, aucune reprise de données ----- */
    const GS2 = JSON.parse(JSON.stringify(GS)); GS2.lecture.etapes.steps.prenom.items.forEach(x => { if (x.kind === "rev") { x.after = x.act === "curs" ? 1 : 3; x.every = 1; } });
    p = await student({gs: GS2});
    await p.serie(true); await p.serie(true); await p.serie(true); await p.serie(true);
    await p.day("12"); N = await p.now(); A.equal(N.t, "rev"); A.equal(N.rev.comp, "curs", "cursive placée à la séance suivante");
    await p.serie(false); await p.day("13"); N = await p.now(); A.equal(N.rev.comp, "curs", "fréquence « à chaque séance »");
    await p.serie(true); await p.day("14"); N = await p.now(); A.equal(N.t, "rev"); A.equal(N.rev.comp, "script", "script placé trois séances après");
    await p.context().close();
    ok("place et fréquence des révisions changées dans le réglage : le Zoo suit, sans autre modification");

    /* ----- profil 3 : parcours déjà commencé (ancien fonctionnement), l’élève est plus loin que les étapes réglées ----- */
    const T0 = DAY("05").getTime(), oldVal = k => ({i: 0, ok: 0, ko: 0, val: k.reduce((o, x) => (o[x] = T0, o), {})});
    const legacyKeys = await (async () => { const q = await student({gs: null}); const r = await q.evaluate(() => { const o = {}; ZooGSData.path(ZooGSData.config(null), "Lea", null, null).forEach(x => { if (x.step.group <= 2) (o[x.comp] = o[x.comp] || []).push(x.step.key); }); return o; }); await q.context().close(); return r; })();
    const far = {rituel: {lecture: 1}, lecture: {}, series: [{id: "z1", c: "cap", k: "prenom-2", q: 10, g: 10, th: 80, aid: false, ts: T0, ok: true}]};
    Object.keys(legacyKeys).forEach(c => { far.lecture[c] = oldVal(legacyKeys[c]); });
    p = await student({progress: far});
    N = await p.now();
    A.equal(N.et.steps.prenom.by, "passe"); A.equal(N.et.steps.AIORLS.by, "passe"); A.deepEqual(N.et.steps.prenom.it, {});
    A.ok(N.val.cap["prenom-2"], "les anciennes validations sont gardées"); A.ok(!Object.keys(N.val.cap).some(k => /^e_/.test(k)), "rien n’est validé sur les nouveaux paliers");
    A.equal(N.t, "item"); A.equal(N.cur.id, null, "il continue son étape en cours (pas réglée)"); A.equal(N.rev, null);
    await p.serie(true); await p.day("12");
    N = await p.now(); A.equal(N.t, "rev"); A.equal(N.rev.comp, "script"); A.match(N.rev.tg, /^(LEA|IORS)$/);
    await p.serie(true); N = await p.now(); A.equal(N.t, "rev"); A.equal(N.rev.comp, "script", "la révision de l’autre étape passée");
    await p.serie(true); N = await p.now(); A.equal(N.t, "item", "deux révisions au plus par séance, puis il reprend là où il en était");
    await p.day("13"); N = await p.now(); A.equal(N.t, "rev"); A.equal(N.rev.comp, "curs");
    await p.serie(false); await p.serie(false); N = await p.now(); A.equal(N.t, "item", "révisions ratées : jamais plus de deux par séance, la mission reste ouverte");
    await p.context().close();
    ok("parcours déjà avancé : les étapes réglées sont passées sans rien valider ni effacer ; seules les révisions reviennent, sans bloquer");

    /* ----- profil 3 bis : élève au milieu de l’ancienne étape du prénom : il refait le palier réglé, l’ancienne réussite n’est ni reportée ni effacée ----- */
    p = await student({progress: {rituel: {lecture: 1}, lecture: {cap: {i: 1, ok: 1, ko: 0, val: {"prenom-2": T0}}}, series: far.series}});
    N = await p.now(); A.equal(N.cur.id, PRE[0].id); A.ok(N.val.cap["prenom-2"]); A.equal(N.et.steps.prenom ? !!N.et.steps.prenom.out : false, false);
    await p.context().close();
    ok("élève au milieu de l’étape au moment du réglage : il refait le palier réglé ; l’ancien historique reste, sans être attribué au nouveau palier");

    /* ----- profil 4 : série en cours, le réglage change ----- */
    p = await student({});
    R = await p.begin(); A.equal(R.n, 2);
    const GS3 = JSON.parse(JSON.stringify(GS)); GS3.lecture.etapes.steps.prenom.items[0].c.n = 3;
    await p.evaluate(g => { __t.getData().gsCfg = g; }, GS3);
    await p.finish(true);
    A.equal(await p.locator("[data-gs-changed]").count(), 1); A.match(await p.locator("[data-gs-changed]").innerText(), /On recommence/);
    await shot(p, "eleve-pc-8-reglage-change");
    N = await p.evaluate(() => { const G = ZooGS._mine(__t.getSes().sid); return JSON.parse(JSON.stringify({s: G.series.length, et: G.etapes, cap: G.lecture.cap.val})); });
    A.equal(N.s, 0); A.deepEqual(N.cap, {}); A.deepEqual((N.et.steps.prenom || {it: {}}).it, {}, "le résultat n’est attribué à aucun palier");
    await p.locator("[data-gs-changed] .go-next").click(); await p.waitForFunction(() => ZooGS._run() && ZooGS._run().qs);
    R = await p.evaluate(() => { const R = ZooGS._run(); return {n: R.step.n, id: R.plan.id, key: R.step.key}; });
    A.equal(R.n, 3); A.equal(R.id, PRE[0].id);
    await p.finish(true); A.equal((await p.st("prenom", PRE[0].id)).ok, 1);
    /* la série suivante ne change que la fréquence et les séries exigées : elle reste valable */
    await p.begin(); const GS4 = JSON.parse(JSON.stringify(GS3)); GS4.lecture.etapes.steps.prenom.items[0].need = 3; GS4.lecture.etapes.steps.prenom.items[0].every = 2;
    await p.evaluate(g => { __t.getData().gsCfg = g; }, GS4); await p.finish(true);
    A.equal(await p.locator("[data-gs-changed]").count(), 0); A.equal(statusOf(await p.st("prenom", PRE[0].id)), "revoir", "3 séries exigées maintenant : 2 ne suffisent plus");
    await p.context().close();
    ok("réglage changé pendant une série : « On recommence ! », rien n’est attribué ; un changement de fréquence seul ne fait pas recommencer");

    /* ----- contenu changé après un acquis : l’ancienne réussite n’est pas reportée sur le nouveau palier, ni effacée ----- */
    p = await student({});
    await p.serie(true); await p.serie(true); A.equal(statusOf(await p.st("prenom", PRE[0].id)), "acquis");
    await p.evaluate(g => { __t.getData().gsCfg = g; }, GS3);
    N = await p.now(); A.equal(N.cur.id, PRE[0].id); A.equal(N.cur.n, 3, "le palier changé est à refaire");
    A.equal(Object.keys(N.val.cap).length, 1, "l’ancienne validation reste dans l’historique");
    await p.serie(false);
    N = await p.now(); A.equal(N.et.steps.prenom.old.length, 1); A.ok(N.et.steps.prenom.old[0].val); A.equal(statusOf(N.et.steps.prenom.it[PRE[0].id]), "revoir");
    await p.context().close();
    ok("contenu d’un palier acquis changé : à refaire ; l’ancienne réussite reste dans l’historique, jamais reportée");

    /* ----- profil 5 : défi complet, les capitales du prénom reconnues ----- */
    const answers = {}; "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").forEach(L => { answers[L] = "LEA".includes(L) ? 1 : 0; });
    p = await student({progress: {rituel: {lecture: 1}, diagnostic: {done: true, answers}}});
    N = await p.now(); A.equal(N.t, "item"); A.equal(N.cur.id, PRE[1].id, "palier 1 : plus rien à travailler en capitales"); A.ok(!/[LEA]/.test(N.cur.tg), "palier 2 : seulement les lettres ajoutées");
    await p.serie(true); await p.serie(true);
    N = await p.now(); A.equal(N.et.steps.prenom.by, "ok");
    A.ok(!N.et.steps.prenom.it[PRE[0].id] || !N.et.steps.prenom.it[PRE[0].id].val, "dispensé au défi ≠ acquis");
    A.equal(statusOf(N.et.steps.prenom.it[PRE[3].id]), "nouveau");
    await p.day("12"); N = await p.now(); A.equal(N.t, "rev"); A.equal(N.rev.comp, "script"); A.equal(N.rev.tg, "LEA", "le défi ne dispense que des capitales");
    await p.serie(true); await p.day("13"); N = await p.now(); A.equal(N.rev.comp, "curs"); A.equal(N.rev.tg, "LEA");
    A.equal(statusOf(N.et.steps.prenom.it[PRE[3].id]), "nouveau", "cursive jamais travaillée : reproposée, pas acquise d’avance");
    await p.context().close();
    ok("défi complet (L, E, A reconnues en capitales) : dispense des capitales seulement ; script et cursive des lettres du prénom sont bien reproposées");

    /* ----- défi commencé, pas fini : il reprend d’abord, rien n’est retiré ----- */
    p = await student({progress: {diagnostic: {done: false, answers: {L: 1, E: 1, A: 1, B: 0}}}});
    N = await p.now(); A.equal(N.t, "diag"); A.equal(N.cur.id, PRE[0].id); A.equal(N.cur.tg, "LEA");
    await p.context().close();
    ok("défi partiel : il reprend d’abord ; tant qu’il n’est pas fini, aucune lettre n’est retirée du palier");

    /* ----- profil 6 : parcours personnalisé de l’élève : il passe avant le réglage d’étape ----- */
    p = await student({paths: ["cap", "script"]});
    N = await p.now(); A.equal(N.cur.key, "prenom-2"); A.equal(N.cur.id, null); A.deepEqual(N.et.steps, {});
    R = await p.serie(true); A.equal(R.plan, null); A.equal(R.q, 10);
    N = await p.now(); A.deepEqual(N.et.steps, {}); A.equal(N.rev, null);
    await p.context().close();
    ok("parcours personnalisé : ses activités habituelles, aucune étape réglée ni révision programmée");

    /* ----- prénom court : même réglage (aucun mode à part) ----- */
    p = await student({name: "lou"});
    N = await p.now(); A.equal(N.cur.tg, "LOU"); await p.serie(true); await p.serie(true);
    N = await p.now(); A.equal(N.cur.tg.length, 6); A.ok(N.cur.tg.startsWith("LOU"));
    await p.context().close();
    ok("prénom court (Lou) : même réglage, les lettres ajoutées en cibles font le travail");

    /* ----- sans réglage d’étape : rien ne change ----- */
    p = await student({gs: null});
    N = await p.now(); A.equal(N.cur.key, "prenom-2"); R = await p.serie(true); A.equal(R.plan, null); A.equal(R.q, 10);
    N = await p.now(); A.deepEqual(N.et.steps, {});
    await p.context().close();
    ok("classe sans réglage d’étape : parcours habituel inchangé");

    /* ----- téléphone 375 × 667 : accueil, palier, révision ----- */
    p = await student({w: 375, h: 667});
    await shot(p, "eleve-tel-1-accueil");
    await p.begin(); await sleep(200); await shot(p, "eleve-tel-2-palier1");
    A.ok(await p.evaluate(() => document.documentElement.scrollWidth <= 376), "pas de défilement horizontal");
    await p.finish(true); await p.serie(true); await p.serie(true); await p.serie(true); await p.day("12");
    await shot(p, "eleve-tel-3-revision-accueil");
    await p.begin(); await sleep(200); await shot(p, "eleve-tel-4-revision-script");
    A.deepEqual(p.errors, []);
    await p.context().close();
    ok("téléphone 375 × 667 : accueil, palier et révision jouables, sans défilement horizontal");

    /* ================= ENSEIGNANT : la fiche montre les trois états ================= */
    const KEEP = JSON.parse(SETTINGS); KEEP.settings.tracks = Object.assign({}, KEEP.settings.tracks, {p4: {lecture: "gs"}});
    const ctx = await b.newContext({viewport: {width: 1280, height: 900}, reducedMotion: "reduce"});
    await ctx.route("**/*", r => r.request().url().startsWith(base) ? r.continue() : r.abort());
    const half = JSON.parse(JSON.stringify(DEMO)); delete half.steps.prenom.it[PRE[3].id].val; half.steps.prenom.it[PRE[3].id].n = 0; delete half.steps.prenom.it[PRE[2].id].val;
    await ctx.addInitScript(a => { if (window.top !== window) return; window.__carteFixture = {gs: ["p4"], progress: {p4: {gs: a.gs}}}; try { localStorage.setItem("sb-test-auth-token", JSON.stringify({access_token: "x"})); sessionStorage.setItem("fake-zoo-settings", a.keep); } catch (e) {} },
      {keep: JSON.stringify(KEEP), gs: {rituel: {lecture: 1}, etapes: half, series: DEMO_SERIES, lecture: {cap: {i: 0, ok: 0, ko: 0, val: DEMO_VAL.cap}}}});
    p = await ctx.newPage(); p.setDefaultTimeout(10000); p.errors = []; p.on("pageerror", e => p.errors.push(e.message));
    await p.goto(base + "enseignants-test.html?teacher=1&pedago=1&gs=1"); await p.locator('.teacher-nav [data-tab="pedagogie"]').waitFor({state: "visible"}); await sleep(700);
    await p.locator(".pb-kid", {hasText: "Alya"}).first().click(); await p.getByRole("button", {name: /Fiche PDF · détail/}).click();
    await p.locator("summary", {hasText: "Tous les résultats de français"}).click();
    const zone = p.locator(".pb-gscard [data-gs-etapes]").locator("visible=true").first(); await zone.waitFor();
    const card = await zone.evaluate(e => { const o = {text: e.innerText}; e.querySelectorAll("[data-gs-item]").forEach(li => { o[li.dataset.gsItem] = li.dataset.status; }); return o; });
    await zone.scrollIntoViewIfNeeded(); await shot(p, "pc-5-fiche-eleve-etats");
    A.equal(card[PRE[0].id], "acquis"); A.equal(card[PRE[1].id], "acquis"); A.equal(card[PRE[2].id], "revoir"); A.equal(card[PRE[3].id], "nouveau");
    A.match(card.text, /pas encore travaillé/); A.match(card.text, /à revoir/); A.match(card.text, /acquis/); A.match(card.text, /étape terminée/);
    A.deepEqual(p.errors, []);
    await ctx.close();
    ok("fiche de l’élève (Pilotage) : chaque palier est « pas encore travaillé », « à revoir » ou « acquis » ; la cursive non travaillée n’est pas acquise");

    console.log("TOUS LES ESSAIS DU RÉGLAGE DES ÉTAPES GS PASSENT (" + n + ")");
  } finally { await b.close(); srv.kill(); }
})().catch(e => { console.error(e); process.exit(1); });
