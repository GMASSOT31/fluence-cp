/* Parcours visuel universel, français et maths (15/12/2026) : mêmes actions « Modifier » / « Simuler » sur chaque étape de chaque parcours existant.
   Faux serveurs et élèves fictifs uniquement, tout accès hors de 127.0.0.1 coupé :
   python3 tools/build_test_pages.py && node tools/test_parcours_universel.js
   Familles couvertes : Lecture CP (voir aussi test_parcours_cp_visuel.js), Lecture GS (voir aussi test_gs_carte.js), Maths CP, Maths GS, Maths CE1.
   Vérifie : règles du palier modifié (CalcEngine, sans navigateur) ; syntaxe ES2018 des écrans élèves touchés ; matrice des actions par famille ;
   simulateur de maths = vraie page de l’élève, pas à pas, réussite et échec (CP avec exercice donné et palier modifié, CE1, GS) ;
   simulateur de lecture GS = vrai accueil de l’élève et règle des deux séries ; éditeur du palier de maths CP : verrous, enregistrement
   pour un élève et un palier seulement, retour au parcours habituel ; rien n’est écrit par une simulation ; téléphone 375 au doigt ;
   écrans élèves en iPad ancien simulé. CAPTURES=dossier enregistre des captures. */
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const fs = require("node:fs");
const path = require("node:path");

let checks = 0;
function ok(label) { checks++; console.log("  ✓ " + label); }
const J = v => JSON.parse(JSON.stringify(v));

(async () => {
  const root = path.join(__dirname, "..");
  /* ---------- 1. Règles du palier modifié, sans navigateur ---------- */
  const E = require(path.join(root, "calcul", "engine.js"));
  const keys = l => l.map(s => s.act + ":" + s.id).join(" ");
  const P = { classes: {}, students: {}, byStep: { students: { s1: { "cp:n3": ["nombres", "soustraction", "addition"], "cp:<x>": ["nombres"], "cp:n2": "zz" }, s9: { "cp:n1": ["nombres"] } } } };
  const pa = E.pathFor(P, "s1", "c1", false, "cp");
  assert.deepEqual(J(pa.by), { n3: ["nombres", "soustraction", "addition"] }, "seules les clés et listes valides sont gardées");
  const usual = keys(E.pathSteps(E.pathFor({}, "s1", "c1", true, "cp") || Object.assign(["nombres", "addition", "soustraction"], { plain: true })));
  const mine = keys(E.pathSteps(pa));
  assert.match(mine, /nombres:n3 soustraction:s3 soustraction:s4 soustraction:s5 addition:a6 addition:a5 addition:a7/, "palier modifié : l’ordre choisi, étapes du palier seulement");
  assert.equal(mine.split(" nombres:n3")[0], "nombres:n0 addition:a0 nombres:n1 addition:a1 addition:a2 addition:ad10 addition:a3 addition:a4 nombres:n2 soustraction:s0 soustraction:s1 soustraction:s2", "les autres paliers gardent l’ordre habituel de la mission");
  assert.equal(mine.split(" ").sort().join(" "), usual.split(" ").sort().join(" "), "aucune étape perdue ni ajoutée par un simple changement d’ordre");
  assert.equal(E.pathFor(P, "s2", "c1", false, "cp"), null, "un autre élève n’hérite de rien");
  assert.equal((E.pathFor(P, "s1", "c1", false, "gs") || {}).by, undefined, "GS : pas de palier modifié");
  assert.equal((E.pathFor(P, "s1", "c1", false, "ce1") || {}).by, undefined, "CE1 : pas de palier modifié");
  assert.equal((E.pathFor(P, "s1", "c1") || {}).by, undefined, "sans niveau : rien (anciens appels inchangés)");
  assert.deepEqual(J(E.stepLoopClean(["addition", "echecs", "nombres", "zz", "addition"], ["nombres", "addition", "soustraction"])), ["nombres", "addition"], "« Écouter » reste en premier, échecs et inconnus refusés, pas de doublon");
  assert.deepEqual(J(E.stepLoopClean(["addition", "echecs"], ["nombres", "echecs", "addition"]).slice().sort()), ["addition", "echecs", "nombres"], "les échecs du parcours restent");
  const whole = { classes: { c1: { steps: ["nombres", "soustraction"] } }, students: {}, byStep: { students: { s1: { "cp:n2": ["nombres"] } } } };
  const pw = E.pathFor(whole, "s1", "c1", false, "cp");
  assert.deepEqual(J(pw), ["nombres", "soustraction"], "le parcours de la classe n’est pas changé");
  assert.ok(!/soustraction:s[012]\b/.test(keys(E.pathSteps(pw))) && /soustraction:s3/.test(keys(E.pathSteps(pw))), "palier modifié sur un parcours de classe : ce palier seulement");
  /* un palier modifié ne change rien AVANT ce palier : même prochaine étape que la mission habituelle, sur 4 000 progressions tirées au sort */
  {
    const ps = E.paliers(), lastPal = ps[ps.length - 1], all = E.pathSteps(null).map(s => s.act + ":" + s.id), cut = all.length - lastPal.steps.length;
    const far = E.pathFor({ byStep: { students: { a: { ["cp:" + lastPal.id]: ["nombres", "soustraction", "addition"] } } } }, "a", "c", false, "cp");
    assert.equal(keys(E.pathSteps(far)).split(" ").slice(0, cut).join(), all.slice(0, cut).join(), "ordre de la mission gardé avant le palier modifié");
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, nextOf = r => r.next ? r.next.act + ":" + r.next.id : "-" + !!r.blocked;
    for (let t = 0; t < 2000; t++) {
      const k = Math.floor(rnd() * cut), lv = {}; all.slice(0, k).forEach(x => { if (rnd() < 0.93) lv[x] = { ok: rnd() < 0.3 ? 2 : 1 }; });
      [undefined, E.DEFAULT_LEVELS].forEach(en => assert.equal(nextOf(E.mission(en, { levels: lv }, far)), nextOf(E.mission(en, { levels: lv }, null)), "même prochaine étape avant le palier modifié (tirage " + t + ")"));
    }
  }
  ok("règles partagées : palier de maths CP modifié pour un élève (CalcEngine)");
  /* GS et CE1 : même réglage, par palier du niveau */
  {
    global.window = global.window || {}; require(path.join(root, "gs-data.js")); const D = global.window.ZooGSData;
    const natG = D.calcPath(D.calcConfig(null)).map(it => ({ act: "gs", id: it.step.key, band: it.step.range - 1 })), natC = E.ce1Levels().map(id => ({ act: "nombres", id }));
    const Q = { classes: {}, students: {}, byStep: { students: { s1: { "gs:r2": ["compare", "nombres", "echecs"], "ce1:c100": ["nombres", "addition"], "cp:n3": ["nombres", "soustraction", "addition"], "gs:<x>": ["nombres"], "ce1:c2": "zz" } } } };
    const pg = E.pathFor(Q, "s1", "c1", true, "gs"), pc = E.pathFor(Q, "s1", "c1", true, "ce1");
    assert.deepEqual(J(pg.byBand), { r2: ["nombres", "compare"] }, "GS : seules les clés gs: valides, nombres en premier, échecs refusés hors parcours complet");
    assert.deepEqual(J(pc.byBand), { c100: ["nombres", "addition"] }, "CE1 : seules les clés ce1: valides");
    assert.equal(pg.by, undefined); assert.equal(E.pathFor(Q, "s1", "c1", false, "cp").byBand, undefined, "CP : ses propres clés seulement");
    assert.equal(E.pathFor(Q, "s2", "c1", true, "gs"), null, "GS : un autre élève n’hérite de rien"); assert.equal(E.pathFor(Q, "s2", "c1", true, "ce1"), null);
    const sg = keys(E.gradeSteps("gs", {}, pg, null, natG)).split(" "), sc = keys(E.gradeSteps("ce1", {}, pc, null, natC)).split(" ");
    assert.equal(sg.filter(k => /^gs:/.test(k)).join(" "), keys(natG), "GS : les étapes des nombres gardent leur ordre");
    assert.ok(sg.some(k => /^compare:/.test(k)) && sg.filter(k => !/^gs:/.test(k)).every(k => /^compare:/.test(k)), "GS : seule l’activité ajoutée arrive");
    const bg = E.gradeBands("gs", {}, pg, null, natG);
    assert.ok(bg.filter(b => b.key !== "r2").every(b => b.steps.every(s => s.act === "gs")), "GS : rien n’est ajouté dans les autres paliers");
    assert.equal(sc.filter(k => /^nombres:/.test(k)).join(" "), keys(natC), "CE1 : les étapes des nombres gardent leur ordre");
    const bc = E.gradeBands("ce1", {}, pc, null, natC);
    assert.ok(bc.filter(b => b.key !== "c100").every(b => b.steps.every(s => s.act === "nombres")) && bc.filter(b => b.key === "c100")[0].steps.some(s => s.act === "addition"), "CE1 : les additions dans le palier modifié seulement");
    /* parcours complet existant : inchangé hors du palier modifié, échecs gardés là où le parcours complet les met */
    const W = { students: { s1: { steps: ["nombres", "echecs", "addition"], chess: ["reperage"], chessV: 2 } }, byStep: { students: { s1: { "gs:r2": ["nombres"] } } } };
    const pwg = E.pathFor(W, "s1", "c1", true, "gs"), plainG = E.pathFor({ students: W.students }, "s1", "c1", true, "gs");
    assert.deepEqual(J(pwg), J(plainG), "GS : le parcours complet de l’élève n’est pas changé");
    const b1 = E.gradeBands("gs", {}, pwg, null, natG), b0 = E.gradeBands("gs", {}, plainG, null, natG);
    b0.forEach((b, i) => { if (b.key !== "r2") assert.equal(keys(b1[i].steps), keys(b.steps), "GS : palier " + b.key + " inchangé"); });
    assert.ok(b1[0].steps.some(s => s.act === "echecs"), "GS : les échecs du parcours complet restent proposés (le serveur lit ce parcours)");
    assert.ok(b1.filter(b => b.key === "r2")[0].steps.every(s => s.act === "gs"), "GS : palier modifié, nombres seulement");
    assert.equal(keys(E.gradeSteps("gs", {}, null, null, natG)), keys(natG), "GS sans réglage : étapes du niveau");
  }
  ok("règles partagées : palier modifié en maths GS et CE1 (un élève, un palier), échecs jamais ajoutés ni retirés par palier");

  /* ---------- Syntaxe ES2018 (Safari 12) des écrans élèves touchés ---------- */
  let acorn = null; try { acorn = require("acorn"); } catch (e) {}
  if (acorn) {
    ["calcul/engine.js", "calcul/gs-calcul.js", "gs-lecture.js", "gs-data.js", "gs-carte.js", "exo-data.js"].forEach(f => acorn.parse(fs.readFileSync(path.join(root, f), "utf8"), { ecmaVersion: 2018 }));
    let n = 0;
    ["labo-calcul.html", "zoo-connecte.html"].forEach(f => {
      const html = fs.readFileSync(path.join(root, f), "utf8"), re = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g; let m;
      while ((m = re.exec(html))) { if (/type="application\/ld\+json"/.test(m[0])) continue; acorn.parse(m[1], { ecmaVersion: 2018 }); n++; }
    });
    ok("syntaxe ES2018 : moteurs du calcul et de la GS, et les " + n + " scripts de labo-calcul.html et zoo-connecte.html");
  } else console.log("  (acorn absent : syntaxe ES2018 non vérifiée ici)");

  const port = 8797, url = "http://127.0.0.1:" + port, shots = process.env.CAPTURES || "";
  const server = spawn("python3", ["-u", "-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")], { stdio: ["ignore", "pipe", "ignore"] });   /* journal du serveur ignoré : sinon son tuyau se remplit et il se fige */
  let browser;
  try {
    await require("./serveur_essai").pret(server, port);
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
    /* tout accès hors de 127.0.0.1 est coupé ; les tentatives vers le serveur de données sont notées (il ne doit y en avoir aucune) */
    const local = p => { p.out = []; return p.route("**/*", r => { const u = r.request().url(); if (u.startsWith(url + "/")) return r.continue(); if (/supabase\.co/.test(u)) p.out.push(u); return r.abort(); }); };

    /* espace enseignant : lea (s1) est connue de la Lecture et du Calcul ; track = niveau de maths de lea ; tp = sa progression de maths */
    async function teacher(o) {
      o = o || {};
      const ctx = await browser.newContext({ viewport: o.vp || { width: 1300, height: 950 }, reducedMotion: "reduce", hasTouch: !!o.touch });
      const p = await ctx.newPage(); p.errors = [];
      p.on("pageerror", e => p.errors.push(e.message));
      await local(p);
      await p.addInitScript(() => { localStorage.setItem("sb-test-auth-token", JSON.stringify({ access_token: "x" })); });
      await p.goto(url + "/enseignants-test.html?teacher=1&role=teacher&pedago=1" + (o.gs ? "&gs=1" : ""), { waitUntil: "domcontentloaded", timeout: 60000 });
      await p.waitForFunction(() => window.CalcTeacher && window.CalcTeacher.simKit && window.__lab);
      await p.evaluate(o => {
        if (o.track) window.pedaTracks.s1 = { calcul: o.track };
        if (o.tp) window.__lab.teacherProgress = { s1: o.tp };
        if (o.asg) window.__lab.assignments = { s1: o.asg };
        if (o.byStep) window.pedaCalcPaths = Object.assign(window.pedaCalcPaths || {}, { byStep: { students: { s1: o.byStep } } });
      }, { track: o.track || "", tp: o.tp || null, asg: o.asg || null, byStep: o.byStep || null });
      await p.locator('.teacher-nav [data-tab="pedagogie"]').evaluate(el => el.click());
      await p.locator(".pb-kid").first().waitFor();
      return p;
    }
    const tap = (p, loc, touch) => touch ? loc.tap() : loc.click();
    async function kid(p, name, touch) { await tap(p, p.locator(".pb-kid", { hasText: name }).first(), touch); await p.locator(".pb-c1reg").waitFor(); }
    const maths = p => p.locator(".pb-c1card", { hasText: "Maths" });
    const settingsOf = p => p.evaluate(() => JSON.parse(JSON.stringify(window.__auth.zooSettings.settings || {})));
    const written = p => p.evaluate(() => JSON.stringify([window.__auth.progress, (window.__auth.upserts || []).length, window.__lab.me, window.__lab.assignments, window.__lab.calls.filter(n => /submit|spin|assign$|claim|save/.test(n))]));
    const frameSim = (p, fam) => p.evaluate(() => { const f = Array.from(document.querySelectorAll(".pv-frame")).filter(f => { try { return /labo-calcul/.test(f.contentWindow.location.pathname); } catch (e) { return false; } })[0]; return JSON.parse(JSON.stringify(f.contentWindow.ZooSim.state())); });
    const cards = p => p.locator(".pv-card").evaluateAll(l => l.map(x => x.getAttribute("data-act")));

    /* la vraie page de l’élève (Zoo de Calcul), dans l’état donné : ce que « Ma mission » propose */
    async function realHome(fx, legacy) {
      const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, reducedMotion: "reduce", hasTouch: !!legacy });
      const s = await ctx.newPage(), errs = []; s.on("pageerror", e => errs.push(e.message));
      await local(s);
      await s.addInitScript(a => { window.__labFixture = a.fx; if (a.legacy) { try { delete window.PointerEvent; } catch (e) {} window.PointerEvent = undefined; } if (window.speechSynthesis) window.speechSynthesis.speak = function () {}; }, { fx, legacy: !!legacy });
      await s.goto(url + "/labo-calcul-test.html");
      await s.locator(".home-next, .big-btn").first().waitFor({ timeout: 20000 });
      const b = s.locator(".home-next").first();
      const out = (await b.count()) ? { btn: await b.evaluate(el => { const c = el.cloneNode(true), sm = c.querySelector("small"); if (sm) sm.remove(); return c.textContent.trim(); }), sub: await b.evaluate(el => { const sm = el.querySelector("small"); return sm ? sm.textContent.trim() : ""; }) } : { btn: null, sub: "" };
      out.title = (await s.locator(".card h2").first().textContent()).trim();
      out.given = await s.locator(".card", { hasText: "Exercice donné par ton enseignant" }).count() > 0;
      /* accueil GS du calcul : le bouton ne nomme pas le palier ; on lit celui que ce même accueil va lancer (ZooGSCalc.now, utilisé par home()) */
      out.gs = await s.evaluate(() => { const G = window.ZooGSCalc; if (!G || !G.active || !G.active() || !document.querySelector(".gc-small, .go-nombres")) return null; const n = G.now(); return n && n.key ? { key: "gs:" + n.key, aid: !!n.aid } : null; });
            out.errs = errs; out.page = s;
      return out;
    }
    /* une vraie fin de série rangée par le (faux) serveur, comme le fait la page de l’élève */
    async function realPlay(s, key, good, aid, n) {
      const a = key.split(":"), gs = a[0] === "gs";
      return s.evaluate(async o => {
        const w = window.CalcEngine.wire(o.act, o.lv);   /* une table de multiplication est rangée comme une étape d’addition « x… », comme le fait la page */
        const r = await window.supabase.createClient().rpc("lab_student_submit_round", { p_token: "a".repeat(64), p_round: "essai-" + o.n, p_activity: w.activity, p_level: w.level, p_correct: o.good ? 10 : 0, p_total: 10, p_stats: { aid: o.aid } });
        if (r.error) throw new Error(r.error.message);
        return { me: JSON.parse(JSON.stringify(window.__lab.me)), assignments: JSON.parse(JSON.stringify(window.__lab.assignments)) };
      }, { act: gs ? "gs" : a[0], lv: a.slice(1).join(":"), good, aid: !!aid, n });
    }
    const norm = t => String(t || "").replace(/\s+/g, " ").trim();
    /* compare pas à pas le simulateur de la fiche et la vraie page de l’élève, sur le même scénario de réussites et d’échecs */
    async function compare(p, label, scenario, mission) {
      const kit = await p.evaluate(() => { const k = window.CalcTeacher.simKit("s1"), pl = window.ZooPedaCtx().simPayload({ id: "s1", nickname: "lea", class_id: "c1" }, k.progress || {}, null, JSON.parse(JSON.stringify(window.pedaCalcPaths || {}))); return JSON.parse(JSON.stringify({ k, teacher: pl.settings })); });
      const pr = kit.k.progress || {};
      let fx = { me: { levels: pr.levels || {}, hist: pr.hist || [], nums: pr.nums || {}, calcs: pr.calcs || {}, gs: pr.gs || {}, gsh: pr.gsh || [], gsw: pr.gsw || 0, gsr: pr.gsr || null }, settings: kit.k.lab || {}, teacher: kit.teacher, assignments: kit.k.assignment ? { s1: kit.k.assignment } : {} };
      const trace = [];
      for (let i = 0; i <= scenario.length; i++) {
        const a = await frameSim(p), b = await realHome(fx);
        assert.deepEqual(b.errs, [], label + " : la page de l’élève s’affiche sans erreur");
        if (process.env.DBG) console.log(i, JSON.stringify(a), JSON.stringify({ btn: b.btn, sub: b.sub, title: b.title, gs: b.gs }));
        if (a.grade === "gs" && mission && !b.gs) assert.equal(b.title, "🎯 Ma mission", label + ", pas " + i + " : accueil « Ma mission » chez l’élève");
        else if (a.grade === "gs") { assert.ok(b.gs, label + ", pas " + i + " : accueil GS chez l’élève"); b.sub = a.sub; assert.equal(a.key, b.gs.key, label + ", pas " + i + " : même palier GS"); assert.equal(!!a.aid, b.gs.aid, label + ", pas " + i + " : même aide"); }
                assert.equal(norm(a.btn) + " | " + norm(a.sub), norm(b.btn) + " | " + norm(b.sub), label + ", pas " + i + " : le simulateur et « Ma mission » de l’élève proposent la même chose");
        assert.equal(!!a.assigned, b.given, label + ", pas " + i + " : exercice donné annoncé des deux côtés");
        trace.push(a.key || "-");
        if (i < scenario.length) {
          if (a.kind === "rituel") { await b.page.context().close(); throw new Error("comptine non prévue dans ce scénario"); }
          const next = await realPlay(b.page, a.key, scenario[i], a.aid, i);
          fx = Object.assign({}, fx, { me: next.me, assignments: next.assignments });
          await p.locator(scenario[i] ? '[data-sim="ok"]' : '[data-sim="ko"]').click();
        }
        await b.page.context().close();
      }
      return trace;
    }
    async function openSim(p, touch) { await tap(p, maths(p).locator('[data-pv="sim"]'), touch); await p.locator(".pv-ms").waitFor({ timeout: 30000 }); }

    /* ---------- 2. Matrice : les mêmes actions sur chaque famille de parcours ---------- */
    let p = await teacher();
    await kid(p, "lea");
    assert.ok(await maths(p).locator(".pb-cs").count() >= 5, "Maths CP : la frise est toujours là");
    assert.equal(await maths(p).locator('.pv[data-fam="ccp"] [data-pv="edit"]').count(), 1, "Maths CP : Modifier");
    assert.equal(await maths(p).locator('.pv[data-fam="ccp"] [data-pv="sim"]').count(), 1, "Maths CP : Simuler");
    const lec = p.locator(".pb-c1card", { hasText: "Français" });
    if (await lec.count()) { assert.equal(await lec.locator('.pv[data-fam="lcp"] [data-pv]').count(), 2, "Lecture CP : Modifier et Simuler sur l’étape affichée"); await lec.locator(".pb-cs").nth(1).click(); assert.equal(await p.locator('.pb-c1card .pv[data-fam="lcp"] [data-pv]').count(), 2, "Lecture CP : une autre étape, mêmes actions"); }
    else assert.fail("carte Français absente");
    /* chaque étape de la frise de maths propose les deux actions */
    const nSteps = await maths(p).locator(".pb-cs").count();
    for (const i of [0, Math.min(3, nSteps - 1), nSteps - 1]) {
      await maths(p).locator(".pb-cs").nth(i).click();
      assert.equal(await maths(p).locator('.pv [data-pv="edit"]').count(), 1, "Maths CP, rond " + i + " : Modifier");
      assert.equal(await maths(p).locator('.pv [data-pv="sim"]').count(), 1, "Maths CP, rond " + i + " : Simuler");
    }
    ok("matrice : Lecture CP et Maths CP, « Modifier » et « Simuler » sur chaque étape");
    await p.context().close();

    for (const g of ["gs", "ce1"]) {
      p = await teacher({ track: g });
      await kid(p, "lea");
      const nb = await maths(p).locator(".pb-cs").count();
      assert.ok(nb >= 3, "Maths " + g + " : frise affichée");
      for (const i of [0, Math.min(2, nb - 1), nb - 1]) {
        await maths(p).locator(".pb-cs").nth(i).click();
        assert.equal(await maths(p).locator('.pv[data-fam="c' + g + '"] [data-pv="sim"]').count(), 1, "Maths " + g + ", rond " + i + " : Simuler");
        assert.equal(await maths(p).locator('.pv[data-fam="c' + g + '"] [data-pv="edit"]').count(), 1, "Maths " + g + ", rond " + i + " : Modifier");
        assert.equal(await maths(p).locator(".pv-noedit").count(), 0, "Maths " + g + " : plus de limite écrite");
      }
      await p.context().close();
    }
    ok("matrice : Maths GS et Maths CE1, « Modifier » et « Simuler » sur chaque étape");

    /* ---------- 3. Maths CP : simulateur = vraie page de l’élève (exercice donné en tête, palier modifié, réussites et échecs) ---------- */
    const lv = (ok, r) => ({ r: r || ok || 1, q: 10 * (r || ok || 1), c: 9 * (ok || 0), ok: ok || 0 });
    const tpCP = { levels: { "nombres:n0": lv(2), "addition:a0": lv(1), "nombres:n1": lv(1), "addition:a1": lv(1), "addition:a2": lv(1), "addition:ad10": lv(1), "addition:a3": lv(1), "addition:a4": lv(1), "nombres:n2": lv(1), "soustraction:s0": lv(1), "soustraction:s1": lv(1), "soustraction:s2": lv(0, 2) }, hist: [{ t: "2026-12-14T10:00:00+00", k: "soustraction:s2", c: 4, n: 10, ok: false }], nums: {}, calcs: {} };
    p = await teacher({ tp: tpCP, asg: { activity: "addition", level: "a2", assigned_at: "2026-12-14T07:00:00Z", done: false }, byStep: { "cp:n3": ["nombres", "soustraction", "addition"] } });
    const w0 = await written(p); const sA = await settingsOf(p);
    await kid(p, "lea");
    await openSim(p);
    const trCP = await compare(p, "Maths CP", [false, true, false, true, true, false, true, true, true, true, true, true, true, true]);
    assert.equal(trCP[0], "addition:a2", "l’exercice donné passe en tête");
    assert.equal(trCP[1], "addition:a2", "exercice donné non réussi : il revient");
    assert.equal(trCP[2], "soustraction:s2", "exercice donné réussi : la mission reprend où en est l’élève");
    assert.equal(trCP[3], "soustraction:s2", "étape non réussie : la même revient");
    assert.deepEqual(trCP.slice(4, 12), ["nombres:n3", "soustraction:s3", "soustraction:s3", "soustraction:s4", "soustraction:s5", "addition:a6", "addition:a5", "addition:a7"], "palier modifié pour lea : soustractions avant additions, dans ce palier");
    assert.match(await p.locator(".pv-log").innerText(), /réussi ➜ suite/, "le journal garde les derniers pas");
    await p.locator('[data-sim="undo"]').click();
    assert.equal((await frameSim(p)).key, trCP[trCP.length - 2], "« Pas précédent » revient d’un pas");
    await p.locator('[data-sim="reset"]').click();
    assert.equal((await frameSim(p)).key, "addition:a2", "« Recommencer » revient à la situation du jour");
    if (shots) await p.locator(".pv-sim").screenshot({ path: path.join(shots, "maths-cp-simuler.png") });
    await p.locator('[data-sim="close"]').click();
    await p.waitForTimeout(1300);
    assert.equal(await written(p), w0, "simulation de maths : ni progression, ni série, ni roue, ni pièce, ni exercice donné terminé");
    assert.deepEqual(await settingsOf(p), sA, "simulation de maths : aucun réglage écrit");
    assert.deepEqual(p.out, [], "simulation de maths : aucun appel au serveur de données (le cadre n’a ni jeton ni client)");
    assert.equal(await p.evaluate(() => sessionStorage.getItem("zoo_student_token")), null, "aucun jeton d’élève dans l’espace enseignant");
    ok("Maths CP : simulateur = vraie page de l’élève sur " + trCP.length + " pas (exercice donné, échecs, palier modifié), rien d’écrit");
    await p.context().close();

    /* ---------- 4. Maths CE1 et Maths GS : simulateur = vraie page de l’élève ---------- */
    p = await teacher({ track: "ce1", tp: { levels: { "nombres:n10": lv(1) }, hist: [], nums: {}, calcs: {} } });
    const w1 = await written(p);
    await kid(p, "lea"); await openSim(p);
    const trCE = await compare(p, "Maths CE1", [false, true, true, false, false, true, true]);
    assert.equal(trCE[0], trCE[1], "CE1 : étape non réussie, la même revient");
    assert.notEqual(trCE[1], trCE[2], "CE1 : étape réussie, la suivante");
    assert.ok(trCE.every(k => /^(nombres:c|mult:x)/.test(k)), "CE1 : les étapes « jusqu’à 1 000 » et les tables de multiplication du parcours de CE1");
    assert.ok(trCE.some(k => /^nombres:c/.test(k)) && trCE.some(k => /^mult:x/.test(k)), "CE1 : les nombres et les tables alternent");
    await p.locator('[data-sim="close"]').click(); await p.waitForTimeout(600);
    assert.equal(await written(p), w1, "simulation CE1 : rien d’écrit");
    ok("Maths CE1 : simulateur = vraie page de l’élève sur " + trCE.length + " pas, rien d’écrit");
    await p.context().close();

    p = await teacher({ track: "gs", tp: { levels: {}, hist: [], gs: {}, gsh: [], gsw: 0, gsr: "2026-12-10T08:00:00+00" } });
    const w2 = await written(p);
    await kid(p, "lea"); await openSim(p);
    const trGS = await compare(p, "Maths GS", [true, false, false, true, true, true, true, false, true, true]);
    assert.equal(trGS[0], trGS[1], "GS : une seule série réussie ne valide pas l’étape");
    assert.equal(trGS[3], trGS[0], "GS : deux séries non réussies, série aidée sur la même étape");
    assert.ok(new Set(trGS).size >= 2, "GS : l’étape est validée après deux séries réussies d’affilée, puis la suivante");
    await p.locator('[data-sim="close"]').click(); await p.waitForTimeout(600);
    assert.equal(await written(p), w2, "simulation GS : rien d’écrit");
    ok("Maths GS : simulateur = vraie page de l’élève sur " + trGS.length + " pas (deux séries d’affilée, aide après deux échecs), rien d’écrit");
    await p.context().close();

    /* comptine des nombres (GS) : un seul bouton « Continuer », puis les nombres */
    p = await teacher({ track: "gs", tp: { levels: {}, hist: [], gs: {}, gsh: [], gsw: 0 } });
    await kid(p, "lea"); await openSim(p);
    assert.equal((await frameSim(p)).kind, "rituel", "GS sans comptine vue : la comptine d’abord");
    assert.equal(await p.locator('[data-sim="ko"]').count(), 0, "comptine : rien à réussir, pas de bouton « non réussi »");
    await p.locator('[data-sim="ok"]').click();
    assert.equal((await frameSim(p)).kind, "gs", "après la comptine : les nombres");
    ok("Maths GS : la comptine d’abord, sans réussite ni échec");
    await p.context().close();

    /* ---------- 5. Maths CP : « Modifier » un palier, pour un élève et un palier seulement ---------- */
    p = await teacher({ tp: tpCP });
    await kid(p, "lea");
    const before = await settingsOf(p);
    await maths(p).locator('[data-pv="edit"]').click();
    await p.locator(".pv-seq").waitFor({ timeout: 30000 });
    assert.match(await p.locator(".pv-ed h4").first().innerText(), /Modifier le palier « .+ » pour lea/, "titre : le palier et l’élève");
    const c0 = await cards(p);
    assert.equal(c0[0], "nombres", "« Écouter » ouvre le palier");
    assert.equal(await p.locator('.pv-card[data-act="nombres"] [data-tool="rm"]').count() ? await p.locator('.pv-card[data-act="nombres"] [data-tool="rm"]').isDisabled() : true, true, "« Écouter » ne se retire pas");
    assert.match(await p.locator('.pv-card[data-act="nombres"] .pv-lock').innerText(), /🔒/, "la raison du verrou est écrite");
    assert.equal(await p.locator('.pv-add[data-pos="0"]').count(), 0, "rien ne s’insère avant « Écouter »");
    assert.equal(await p.locator(".pv-save").isDisabled(), true, "rien à enregistrer tant que rien ne change");
    assert.ok(c0.includes("addition") && c0.includes("soustraction"), "les activités du palier en cartes : " + c0.join(", "));
    const ia = c0.indexOf("addition"), is = c0.indexOf("soustraction");
    await p.locator('.pv-card[data-act="' + (ia < is ? "addition" : "soustraction") + '"] [data-tool="down"]').click();
    const c1 = await cards(p);
    assert.notDeepEqual(c1, c0, "Descendre change l’ordre");
    assert.equal(c1[0], "nombres");
    assert.equal(await p.locator(".pv-save").isDisabled(), false);
    if (shots) await p.locator(".pv-ed").screenshot({ path: path.join(shots, "maths-cp-modifier.png") });
    /* Annuler n’écrit rien */
    await p.locator(".pv-cancel").click(); await p.waitForTimeout(1300);
    assert.deepEqual(await settingsOf(p), before, "Annuler n’enregistre rien");
    /* Enregistrer : une seule clé, pour lea et ce palier */
    await maths(p).locator('[data-pv="edit"]').click(); await p.locator(".pv-seq").waitFor();
    await p.locator('.pv-card[data-act="' + (ia < is ? "addition" : "soustraction") + '"] [data-tool="down"]').click();
    const want = await cards(p);
    await p.locator(".pv-save").click();
    await p.waitForFunction(() => { const s = (window.__auth.zooSettings.settings || {}).calcPaths; return s && s.byStep && s.byStep.students && s.byStep.students.s1; }, null, { timeout: 15000 });
    const after = await settingsOf(p), by = after.calcPaths.byStep;
    assert.deepEqual(Object.keys(by.students), ["s1"], "écrit pour lea seulement");
    assert.equal(Object.keys(by.students.s1).length, 1, "un seul palier écrit");
    const pk = Object.keys(by.students.s1)[0];
    assert.match(pk, /^cp:[a-z0-9]+$/); assert.deepEqual(by.students.s1[pk], want, "la boucle enregistrée est celle affichée");
    const strip = s => { const c = J(s); if (c.calcPaths) { delete c.calcPaths.byStep; if (!Object.keys(c.calcPaths).length) delete c.calcPaths; } return c; };
    const b2 = strip(before); if (b2.calcPaths === undefined && strip(after).calcPaths) assert.deepEqual(Object.keys(strip(after).calcPaths).filter(k => { const v = strip(after).calcPaths[k]; return v && Object.keys(v).length; }), [], "aucun parcours de classe ni d’élève créé");
    ["paths", "assign", "tracks", "sounds", "calcItems"].forEach(k => assert.deepEqual(after[k] || {}, before[k] || {}, "réglage « " + k + " » intact"));
    assert.deepEqual((after.calcPaths || {}).classes || {}, (before.calcPaths || {}).classes || {}, "parcours des classes intacts");
    assert.deepEqual((after.calcPaths || {}).students || {}, (before.calcPaths || {}).students || {}, "parcours entiers des élèves intacts");
    assert.match(await p.locator(".pv-flash").innerText(), /lea/);
    ok("Maths CP : palier modifié enregistré pour lea et ce palier seulement (" + pk + "), le reste intact");
    /* le moteur de l’élève suit la boucle enregistrée ; un autre élève non */
    const palId = pk.slice(3), stepsOf = sid => keys(E.pathSteps(E.pathFor(after.calcPaths, sid, "c1", false, "cp") || Object.assign(["nombres", "addition", "soustraction"], { plain: true })));
    const pal = E.paliers().filter(x => x.id === palId)[0];
    const mineNow = stepsOf("s1").split(" ").filter(k => pal.steps.some(s => s.act + ":" + s.id === k)).map(k => k.split(":")[0]);
    assert.deepEqual(mineNow.filter((a, i) => mineNow.indexOf(a) === i), want.filter(a => mineNow.includes(a)), "Zoo de Calcul de lea : l’ordre enregistré dans ce palier");
    assert.equal(stepsOf("s2"), usual, "un autre élève garde la mission habituelle");
    /* retour au parcours habituel : la clé est retirée */
    await maths(p).locator('[data-pv="edit"]').click(); await p.locator(".pv-seq").waitFor();
    assert.deepEqual(await cards(p), want, "à la réouverture : la boucle enregistrée");
    await p.locator(".pv-usual").click();
    assert.deepEqual(await cards(p), c0, "« Parcours habituel » remet l’ordre de la mission");
    await p.locator(".pv-save").click();
    await p.waitForFunction(() => { const s = (window.__auth.zooSettings.settings || {}).calcPaths || {}; return !(s.byStep && s.byStep.students && s.byStep.students.s1); }, null, { timeout: 15000 });
    const end = await settingsOf(p);
    assert.ok(!(end.calcPaths && end.calcPaths.byStep && Object.keys(end.calcPaths.byStep.students || {}).length), "retour au parcours habituel : plus aucune trace");
    ["paths", "assign", "tracks", "sounds", "calcItems"].forEach(k => assert.deepEqual(end[k] || {}, before[k] || {}, "réglage « " + k + " » intact après le retour"));
    assert.deepEqual(p.errors, [], "aucune erreur dans l’espace enseignant");
    ok("Maths CP : retour au parcours habituel, la personnalisation est retirée");
    await p.context().close();

    /* ---------- 5 bis. Maths GS et CE1 : « Modifier » un palier (élève + palier), puis la vraie mission et le simulateur lisent le réglage ---------- */
    for (const g of [{ g: "gs", add: "addition", tp: { levels: {}, hist: [], gs: {}, gsh: [], gsw: 0, gsr: "2026-12-10T08:00:00+00" }, key: /^gs:r1$/, first: "Les nombres du palier", sc: [true, true, false, true, true, true, true, true, true, true, true, true, true, true, true, false, true, true] },
                     { g: "ce1", add: "addition", tp: { levels: { "nombres:n10": lv(1) }, hist: [], nums: {}, calcs: {} }, key: /^ce1:c100$/, first: "Écouter", sc: [false, true, true, false, true, true, true, true] }]) {
      p = await teacher({ track: g.g, tp: g.tp });
      await kid(p, "lea");
      /* CE1 : Ma classe réserve d’abord l’image du puzzle des tables de lea (réglage de l’enseignant, multScenes) ; on part de là */
      if (g.g === "ce1") await p.waitForFunction(() => { const s = ((window.__auth.zooSettings || {}).settings || {}).multScenes; return !!(s && s.s && s.s.s1 != null); }, null, { timeout: 15000 });
      const bf = await settingsOf(p), wr = await written(p);
      await maths(p).locator('[data-pv="edit"]').click();
      await p.locator(".pv-seq").waitFor({ timeout: 30000 });
      assert.match(await p.locator(".pv-ed h4").first().innerText(), /Modifier le palier « .+ » pour lea/, g.g + " : titre avec le palier et l’élève");
      const k0 = await cards(p);
      /* CE1 : la table de 1 (« Multiplier par 1 ») est dans le palier des centaines du parcours habituel (tables de multiplication, 16/12/2026) */
      const base = g.g === "ce1" ? ["nombres", "mult"] : ["nombres"], want2 = ["nombres", g.add].concat(base.slice(1));
      assert.deepEqual(k0, base, g.g + " : sans réglage, le palier a ses étapes habituelles (" + k0.join(", ") + ")");
      assert.match(await p.locator('.pv-card[data-act="nombres"]').innerText(), new RegExp(g.first), g.g + " : la carte des nombres est nommée");
      assert.equal(await p.locator('.pv-add[data-pos="0"]').count(), 0, g.g + " : rien ne s’insère avant les nombres");
      assert.equal(await p.locator('.pv-opt[data-act="echecs"]').count(), 0);
      await p.locator(".pv-add").first().click();
      assert.equal(await p.locator('.pv-opt[data-act="echecs"]').count(), 0, g.g + " : les échecs ne sont pas proposés par palier (le serveur les vérifie sur le parcours complet)");
      await p.locator('.pv-opt[data-act="' + g.add + '"]').click();
      assert.deepEqual(await cards(p), want2, g.g + " : activité ajoutée après les nombres");
      assert.doesNotMatch(await p.locator('.pv-card[data-act="' + g.add + '"]').innerText(), /sautée/, g.g + " : l’activité ajoutée a des étapes dans ce palier");
      /* Annuler n’écrit rien */
      await p.locator(".pv-cancel").click(); await p.waitForTimeout(1300);
      assert.deepEqual(await settingsOf(p), bf, g.g + " : Annuler n’enregistre rien");
      await maths(p).locator('[data-pv="edit"]').click(); await p.locator(".pv-seq").waitFor();
      await p.locator(".pv-add").first().click(); await p.locator('.pv-opt[data-act="' + g.add + '"]').click();
      await p.locator(".pv-save").click();
      await p.waitForFunction(() => { const s = (window.__auth.zooSettings.settings || {}).calcPaths; return s && s.byStep && s.byStep.students && s.byStep.students.s1; }, null, { timeout: 15000 });
      const af = await settingsOf(p), bs = af.calcPaths.byStep.students;
      assert.deepEqual(Object.keys(bs), ["s1"], g.g + " : écrit pour lea seulement");
      assert.equal(Object.keys(bs.s1).length, 1, g.g + " : un seul palier écrit");
      const gk = Object.keys(bs.s1)[0];
      assert.match(gk, g.key, g.g + " : clé élève + palier (" + gk + ")");
      assert.deepEqual(bs.s1[gk], want2);
      ["paths", "assign", "sounds", "calcItems", "gs", "ce1"].forEach(k => assert.deepEqual(af[k] || {}, bf[k] || {}, g.g + " : réglage « " + k + " » intact"));
      assert.deepEqual(Object.assign({}, af.tracks, { s1: undefined }), Object.assign({}, bf.tracks, { s1: undefined }), g.g + " : niveaux des autres élèves intacts");   /* le niveau de lea est posé en mémoire par l’essai */
      assert.deepEqual((af.calcPaths || {}).classes || {}, (bf.calcPaths || {}).classes || {}, g.g + " : parcours des classes intacts");
      assert.deepEqual((af.calcPaths || {}).students || {}, (bf.calcPaths || {}).students || {}, g.g + " : parcours entiers des élèves intacts (aucun parcours complet créé)");
      assert.equal(await written(p), wr, g.g + " : aucune progression touchée par l’enregistrement");
      /* un autre élève du même niveau garde son parcours : moteur seul, mêmes réglages */
      const nat = g.g === "ce1" ? E.ce1Levels().map(id => ({ act: "nombres", id })) : null;
      if (nat) {
        assert.equal(keys(E.gradeSteps("ce1", {}, E.pathFor(af.calcPaths, "s2", "c1", true, "ce1"), null, nat)), keys(nat), "ce1 : un autre élève garde les étapes du niveau");
        const mine = keys(E.gradeSteps("ce1", {}, E.pathFor(af.calcPaths, "s1", "c1", true, "ce1"), null, nat)).split(" ");
        assert.deepEqual(mine.filter(k => !/^addition:/.test(k)), keys(nat).split(" "), "ce1 : les nombres de lea ne changent pas, ni avant ni après le palier");
        assert.ok(mine.indexOf("nombres:c100") < mine.findIndex(k => /^addition:/.test(k)) && mine.findIndex(k => /^addition:/.test(k)) < mine.indexOf("nombres:c1"), "ce1 : les additions arrivent dans le palier modifié seulement");
      }
      /* le simulateur et la vraie page de l’élève lisent le réglage enregistré, pas à pas */
      await kid(p, "lea").catch(() => {});
      await openSim(p);
      const tr = await compare(p, "Maths " + g.g + " (palier modifié)", g.sc, true);
      const iAdd = tr.findIndex(k => k.indexOf(g.add + ":") === 0);
      assert.ok(iAdd > 0, g.g + " : l’activité ajoutée est proposée par la vraie mission et par le simulateur (" + tr.join(" → ") + ")");
      assert.ok(tr.slice(0, iAdd).every(k => /^(gs|nombres):/.test(k)), g.g + " : après les nombres du palier");
      await p.locator('[data-sim="close"]').click(); await p.waitForTimeout(800);
      assert.deepEqual(await settingsOf(p), af, g.g + " : la simulation n’écrit aucun réglage");
      assert.deepEqual(p.out, [], g.g + " : aucun appel au serveur de données");
      /* retour au parcours habituel : la clé est retirée */
      await maths(p).locator('[data-pv="edit"]').click(); await p.locator(".pv-seq").waitFor();
      assert.deepEqual(await cards(p), want2, g.g + " : à la réouverture, la boucle enregistrée");
      await p.locator(".pv-usual").click(); await p.locator(".pv-save").click();
      await p.waitForFunction(() => { const s = (window.__auth.zooSettings.settings || {}).calcPaths || {}; return !(s.byStep && s.byStep.students && s.byStep.students.s1); }, null, { timeout: 15000 });
      const en = await settingsOf(p);
      assert.ok(!(en.calcPaths && en.calcPaths.byStep), g.g + " : retour au parcours habituel, plus aucune trace");
      assert.deepEqual(p.errors, [], g.g + " : aucune erreur dans l’espace enseignant");
      ok("Maths " + g.g.toUpperCase() + " : palier modifié pour lea seulement (" + gk + "), lu par la vraie mission et par le simulateur sur " + tr.length + " pas, puis retiré");
      await p.context().close();
    }

    /* ---------- 6. Lecture GS : simulateur = accueil de l’élève, règle des deux séries, rien d’écrit ---------- */
    p = await teacher({ gs: true });
    const g0 = await written(p), gs0 = await settingsOf(p);
    await kid(p, "Alya");
    assert.equal(await p.locator('.gsx .pv[data-fam="lgs"] [data-pv]').count(), 2, "Lecture GS : Modifier et Simuler dans « Son parcours »");
    assert.equal(await p.locator(".gsx .gsx-add").count(), 0, "Lecture GS : les « + » n’apparaissent qu’après « Modifier »");
    await p.locator('.gsx [data-pv="sim"]').click();
    await p.locator(".pv-ms").waitFor({ timeout: 30000 });
    const zsim = () => p.evaluate(() => { const f = Array.from(document.querySelectorAll(".pv-frame")).filter(f => /zoo-connecte/.test(f.contentWindow.location.pathname))[0]; return JSON.parse(JSON.stringify(f.contentWindow.ZooSim.state())); });
    const seen = [];
    for (const good of [null, true, false, true, true, true, true]) {
      if (good !== null) { const b = p.locator(good ? '[data-sim="ok"]' : '[data-sim="ko"]'); await (await b.count() ? b : p.locator('[data-sim="ok"]')).click(); }
      const s = await zsim(); seen.push([s.kind, s.step || s.key || "", s.sub || ""].join("/"));
    }
    assert.ok(new Set(seen).size >= 3, "Lecture GS : la simulation avance (comptine, lettres, palier suivant) : " + seen.join(" → "));
    assert.match(await p.locator(".pv-log").innerText(), /non réussi/);
    await p.locator('[data-sim="close"]').click(); await p.waitForTimeout(1300);
    assert.equal(await written(p), g0, "simulation Lecture GS : rien d’écrit");
    assert.deepEqual(await settingsOf(p), gs0, "simulation Lecture GS : aucun réglage écrit");
    await p.locator('.gsx [data-pv="edit"]').click();
    assert.ok(await p.locator(".gsx .gsx-add").count() >= 1, "Lecture GS : « Modifier » montre les « + » entre les activités");
    assert.deepEqual(p.errors, [], "aucune erreur dans l’espace enseignant (GS)");
    ok("Lecture GS : mêmes actions, simulation par le vrai accueil GS (" + seen.length + " pas), rien d’écrit, « + » après « Modifier »");
    await p.context().close();

    /* ---------- 7. Téléphone 375 × 667, au doigt ---------- */
    p = await teacher({ vp: { width: 375, height: 667 }, touch: true, tp: tpCP });
    await kid(p, "lea", true);
    await openSim(p, true);
    await p.locator('[data-sim="ko"]').tap(); await p.locator('[data-sim="ok"]').tap();
    let box = await p.locator('[data-sim="ok"]').boundingBox();
    assert.ok(box.height >= 44, "téléphone : boutons de simulation d’au moins 44 px");
    let over = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(over <= 2, "téléphone, simulation : pas de défilement horizontal (" + over + " px)");
    if (shots) await p.screenshot({ path: path.join(shots, "maths-cp-simuler-telephone.png"), fullPage: true });
    await p.locator('[data-sim="close"]').tap();
    await maths(p).locator('[data-pv="edit"]').tap(); await p.locator(".pv-seq").waitFor({ timeout: 30000 });
    const m0 = await cards(p);
    await p.locator(".pv-card [data-tool=\"down\"]:not([disabled])").first().tap();
    assert.notDeepEqual(await cards(p), m0, "téléphone : déplacer avec le bouton, au doigt");
    box = await p.locator(".pv-tool").first().boundingBox();
    assert.ok(box.height >= 44 && box.width >= 44, "téléphone : boutons de déplacement d’au moins 44 px");
    over = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(over <= 2, "téléphone, éditeur : pas de défilement horizontal (" + over + " px)");
    if (shots) await p.screenshot({ path: path.join(shots, "maths-cp-modifier-telephone.png"), fullPage: true });
    await p.locator(".pv-cancel").tap();
    assert.deepEqual(p.errors, []);
    ok("téléphone 375 × 667 au doigt : simuler et modifier un palier de maths");
    await p.context().close();

    /* ---------- 8. Écrans élèves en iPad ancien simulé (sans PointerEvent) ---------- */
    for (const fx of [{ me: { levels: tpCP.levels }, teacher: { sfx: true, calcPaths: { byStep: { students: { s1: { "cp:n3": ["nombres", "soustraction", "addition"] } } } } } },
                      { me: { gs: {}, gsr: "2026-12-10T08:00:00+00" }, teacher: { sfx: true, tracks: { s1: { calcul: "gs" } } } },
                      { me: { gs: {}, gsr: "2026-12-10T08:00:00+00" }, teacher: { sfx: true, tracks: { s1: { calcul: "gs" } }, calcPaths: { byStep: { students: { s1: { "gs:r1": ["nombres", "addition"] } } } } } },
                      { me: { levels: { "nombres:n10": lv(1) } }, teacher: { sfx: true, tracks: { s1: { calcul: "ce1" } }, calcPaths: { byStep: { students: { s1: { "ce1:c100": ["nombres", "addition"] } } } } } },
                      { me: { levels: { "nombres:n10": lv(1) } }, teacher: { sfx: true, tracks: { s1: { calcul: "ce1" } } } }]) {
      const r = await realHome(fx, true);
      assert.deepEqual(r.errs, [], "Zoo de Calcul, iPad ancien simulé : aucune erreur");
      assert.ok(r.btn, "Zoo de Calcul, iPad ancien simulé : le bouton de mission est là (" + r.btn + ")");
      await r.page.context().close();
    }
    {
      const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, reducedMotion: "reduce", hasTouch: true });
      const s = await ctx.newPage(), errs = []; s.on("pageerror", e => errs.push(e.message)); await local(s);
      await s.addInitScript(() => { try { delete window.PointerEvent; } catch (e) {} window.PointerEvent = undefined; if (window.speechSynthesis) window.speechSynthesis.speak = function () {}; });
      await s.goto(url + "/zoo-test.html?gs=1&sanscadeau=1");
      await s.locator(".go-next").first().waitFor({ timeout: 20000 });
      assert.deepEqual(errs, [], "Zoo de Lecture GS, iPad ancien simulé : aucune erreur");
      await ctx.close();
    }
    ok("écrans élèves modifiés (Zoo de Calcul CP, GS, CE1 et accueil GS de la Lecture) en iPad ancien simulé");
  } finally { if (browser) await browser.close(); server.kill(); }
  console.log("\n" + checks + " contrôles réussis (parcours visuel universel).");
})().catch(e => { console.error(e); process.exit(1); });
