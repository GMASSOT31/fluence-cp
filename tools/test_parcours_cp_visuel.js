/* Parcours CP visuel et simulateur pas à pas (15/12/2026) : fiche élève › étape « m » › « Modifier » et « Simuler ».
   Faux serveurs et élèves fictifs uniquement, tout accès hors de 127.0.0.1 coupé :
   python3 tools/build_test_pages.py && node tools/test_parcours_cp_visuel.js
   Vérifie : règles partagées (ZooExo.pathBySoundFor) ; frise gardée, actions seulement sur l’étape pilote et pas en GS ;
   simulateur = vrai « Ma mission » (comparaison pas à pas avec le Zoo de l’élève, réussite et échec) ; la simulation n’écrit rien ;
   éditeur : contenu selon l’étape, « + », Monter / Descendre, règle « Je comprends après Je lis », aperçu, annuler, enregistrer, recharger ;
   portée : un élève, un son ; retour au parcours habituel ; téléphone 375 au doigt ; Zoo élève en iPad ancien simulé ; syntaxe ES2018 (si acorn est installé).
   CAPTURES=dossier enregistre des captures. */
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ORDER = ["voy", "voy2", "l", "f", "ch", "s", "m", "r", "n", "v"];
/* progression fictive : les n premiers sons entièrement faits (lecture en un passage, écoute, dictée, phonologie, compréhension) */
function progAt(n) {
  const ids = ORDER.slice(0, n), readOnce = {}, done = {};
  ids.forEach(id => { done[id] = true; ["s", "m", "t"].forEach(k => { readOnce[id + ":" + k] = true; }); });
  const part = () => ({ passes: {}, done: Object.assign({}, done), tries: n });
  return { results: [], reviews: [], readOnce, listen: part(), dictee: part(), phono: part(), compr: part(), infer: { res: {}, loop: {}, tries: 0 }, xact: {}, ductus: {}, decomp: {}, pathPlan: null };
}
let checks = 0;
function ok(label) { checks++; console.log("  ✓ " + label); }

(async () => {
  /* ---------- 1. Règles partagées, sans navigateur ---------- */
  const sandbox = { window: {} }; vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "exo-data.js"), "utf8"), sandbox);
  const X = sandbox.window.ZooExo, J = v => JSON.parse(JSON.stringify(v));
  const P0 = { classes: { c1: { steps: ["read", "compr"] } }, students: { a: { steps: ["listen", "read"] } }, bySound: { students: { a: { m: ["ductus", "phono", "compr", "read", "zzz"] }, b: { "<x>": ["read"], r: [] } } } };
  assert.deepEqual(J(X.pathBySoundFor(P0, "a", "c1")), { m: ["ductus", "phono", "read", "compr"] }, "boucle de l’élève pour le son : nettoyée, « Je comprends » après « Je lis »");
  assert.deepEqual(J(X.pathBySoundFor(P0, "b", "c1")), {}, "clé ou liste invalide ignorée");
  assert.deepEqual(J(X.pathBySoundFor(P0, "c", "c1")), {}, "un autre élève n’hérite de rien");
  assert.deepEqual(J(X.pathFor(P0, "a", "c1")), ["listen", "read"], "la boucle générale de l’élève n’est pas changée");
  assert.deepEqual(J(X.pathBySoundFor({ moduleBySound: { m: ["listen"] , r: ["read"] }, bySound: { students: { a: { m: ["read"] } } } }, "a", "c1")), { m: ["read"], r: ["read"] }, "la boucle de l’élève gagne sur le module, pour ce son seulement");
  assert.deepEqual(J(X.pathBySoundFor(null, "a", "c1")), {}, "sans réglage : rien");
  ok("règles partagées : ZooExo.pathBySoundFor");

  /* ---------- Syntaxe ES2018 (Safari 12) des scripts élèves touchés ---------- */
  let acorn = null; try { acorn = require("acorn"); } catch (e) {}
  if (acorn) {
    const root = path.join(__dirname, "..");
    acorn.parse(fs.readFileSync(path.join(root, "exo-data.js"), "utf8"), { ecmaVersion: 2018 });
    const html = fs.readFileSync(path.join(root, "zoo-connecte.html"), "utf8"), re = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g; let m, n = 0;
    while ((m = re.exec(html))) { if (/type="application\/ld\+json"/.test(m[0])) continue; acorn.parse(m[1], { ecmaVersion: 2018 }); n++; }
    ok("syntaxe ES2018 : exo-data.js et les " + n + " scripts de zoo-connecte.html");
  } else console.log("  (acorn absent : syntaxe ES2018 non vérifiée ici)");

  const port = 8798, url = "http://127.0.0.1:" + port, shots = process.env.CAPTURES || "";
  const server = spawn("python3", ["-u", "-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")]);
  let browser;
  try {
    await require("./serveur_essai").pret(server, port);
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
    const fixture = { gs: ["p3"], progress: { p0: progAt(6) } };

    async function teacher(vp, touch) {
      const ctx = await browser.newContext({ viewport: vp, reducedMotion: "reduce", hasTouch: !!touch });
      const p = await ctx.newPage(), errors = []; p.errors = errors;
      p.on("pageerror", e => errors.push(e.message));
      await p.route("**/*", r => r.request().url().startsWith(url + "/") ? r.continue() : r.abort());
      await p.addInitScript(f => { localStorage.setItem("sb-test-auth-token", JSON.stringify({ access_token: "x" })); window.__carteFixture = f; }, fixture);
      await p.goto(url + "/enseignants-test.html?role=teacher&teacher=1&pedago=1&deuxclasses=1");
      await p.locator('.teacher-nav [data-tab="pedagogie"]').evaluate(el => el.click());
      await p.locator(".pb-kid").first().waitFor();
      return p;
    }
    const tap = (p, loc, touch) => touch ? loc.tap() : loc.click();
    async function kid(p, name) { await p.locator(".pb-kid", { hasText: name }).first().click(); await p.locator(".pb-c1sel").first().waitFor(); }
    const settingsOf = p => p.evaluate(() => JSON.parse(JSON.stringify(window.__auth.zooSettings.settings || {})));
    const progressOf = p => p.evaluate(() => JSON.stringify(window.__auth.progress));
    const simState = p => p.evaluate(() => JSON.parse(JSON.stringify(document.querySelector(".pv-frame").contentWindow.ZooSim.state())));
    const keyOf = s => [s.sound ? s.sound.id : "-", s.kind || "-", s.level || "-", s.steps.map(x => (x.k || "?") + ":" + x.st).join(",")].join(" | ");
    const cards = p => p.locator(".pv-card").evaluateAll(l => l.map(x => x.getAttribute("data-act")));
    const seq = p => p.locator(".pv-seq li").evaluateAll(l => l.map(x => x.getAttribute("data-kind")));

    /* ---------- 2. Fiche : frise gardée, actions sur l’étape pilote seulement ---------- */
    const p = await teacher({ width: 1300, height: 900 });
    const s0 = await settingsOf(p), g0 = await progressOf(p);
    await kid(p, "Lucas");
    assert.ok(await p.locator(".pb-cpath .pb-cs").count() >= 7, "la frise CP est toujours là");
    assert.match(await p.locator(".pb-c1sel").first().textContent(), /Son « m » · en cours/);
    assert.equal(await p.locator('[data-pv="edit"]').count(), 1, "« Modifier » sur l’étape m");
    assert.equal(await p.locator('[data-pv="sim"]').count(), 1, "« Simuler » sur l’étape m");
    await p.locator(".pb-cpath .pb-cs").nth(2).click();
    assert.equal(await p.locator('.pb-c1main [data-fam="lcp"] [data-pv="edit"], .pb-c1main [data-fam="lcp"] [data-pv="sim"]').count(), 2, "mêmes actions sur une autre étape (parcours visuel universel)");
    assert.equal(await p.locator(".pv-hint").count(), 0, "plus de lien vers une étape pilote");
    await p.locator(".pb-cpath .pb-cs").nth(6).click();
    await p.locator('[data-pv="sim"]').first().waitFor();
    ok("fiche : frise gardée, « Modifier » et « Simuler » dans le détail de chaque étape");
    await p.locator(".pb-fback").click();
    await kid(p, "Mostafa");   /* p3, en GS dans ce jeu d’essai */
    assert.equal(await p.locator('.pv[data-fam="lcp"]').count(), 0, "élève de GS : pas l’éditeur du CP");
    assert.ok(await p.locator(".gsx").count() >= 1, "élève de GS : « Son parcours » GS toujours là");
    assert.equal(await p.locator('.gsx .pv[data-fam="lgs"] [data-pv]').count(), 2, "élève de GS : Modifier et Simuler dans « Son parcours »");
    ok("GS : « Son parcours » gardé, avec les deux mêmes actions");
    await p.locator(".pb-fback").click();

    /* ---------- 3. Simuler = le vrai « Ma mission » (comparaison pas à pas avec le Zoo de l’élève) ---------- */
    await kid(p, "Lucas");
    /* boucle d’essai pour l’étape m, posée directement dans les réglages en mémoire (l’éditeur est essayé plus bas) */
    await p.evaluate(() => { window.pedaPaths.bySound = { students: { p0: { m: ["ductus", "phono", "listen", "write", "read", "debut"] } } }; });
    await p.locator('[data-pv="sim"]').click();
    await p.locator(".pv-ms").waitFor({ timeout: 30000 });
    assert.equal(await p.evaluate(() => typeof document.querySelector(".pv-frame").contentWindow.supabase), "undefined", "le cadre de simulation n’a aucun client du serveur");
    const pay = await p.evaluate(() => { const r = window.__auth.progress.p0.progress; return window.ZooPedaCtx().simPayload({ id: "p0", nickname: "Lucas", class_id: "c1" }, r); });
    const text = JSON.stringify(pay.settings).replace(/"p0"/g, '"s-moi"');
    const stu = await browser.newPage({ viewport: { width: 1024, height: 768 }, reducedMotion: "reduce" });
    const stuErr = []; stu.on("pageerror", e => stuErr.push(e.message));
    await stu.route("**/*", r => r.request().url().startsWith(url + "/") ? r.continue() : r.abort());
    await stu.addInitScript(a => { window.__progressFixture = a.progress; window.__teacherSettingsFixture = a.settings; window.speechSynthesis && (window.speechSynthesis.speak = function () {}); }, { progress: pay.progress, settings: JSON.parse(text) });
    await stu.goto(url + "/zoo-test.html?sanscadeau=1");
    await stu.waitForFunction(() => window.__t && window.__t.ses && window.__t.ses.sid);
    const realState = () => stu.evaluate(() => { const t = window.__t, ms = t.mission(t.ses.sid); return { sound: ms.sound ? { id: ms.sound.id } : null, kind: ms.kind, level: ms.level, steps: ms.steps.map(x => ({ k: x.k || null, st: x.st })) }; });
    /* une vraie fin de série dans le Zoo de l’élève (réussie ou non), par les vraies fonctions de fin */
    const realPlay = good => stu.evaluate(good => {
      const t = window.__t, sid = t.ses.sid, ms = t.mission(sid), id = ms.sound.id, k = ms.kind;
      if (k === "phono") { t.phonoStart(sid, id); t.PH.run.failed = good ? 0 : 9; t.phonoEnd(); }
      else if (k === "listen") { t.listenStart(sid, id); t.LS.run.failed = good ? 0 : 99; t.listenEnd(); }
      else if (k === "write") { t.dicteeStart(sid, id); t.DS.run.failed = good ? 0 : 99; t.dicteeEnd(); }
      else if (k === "compr") { t.comprStart(sid, id); t.CP.run.failed = good ? 0 : 99; t.comprEnd(); }
      else if (k === "ductus") { if (good) { t.ductusStart(sid, id, t.ductusLetters(id)); t.ductusEnd(); } }
      else if (k === "decomp") { if (good) { t.decompStart(sid, id); t.decompEnd(); } }
      else if (k === "read") { if (good) { t.S.singleRun = {}; t.S.sid = sid; t.S.sound = id; t.S.kind = ms.level; t.S.words = []; t.finishSingleReading(30); } }
      else if (k === "debut" || k === "fin") { t.xaStart(sid, k, id); t.XA.run.ok = good ? t.XA.run.list.length : 0; t.xaEnd(); }
      else throw new Error("activité non jouée dans l’essai : " + k);
      return k;
    }, good);
    const coins0 = await stu.evaluate(() => window.__t.coins(window.__t.ses.sid));
    const scenario = [true, false, true, false, true, true, true, false, true, true, true, false, true, false, true];
    const trace = [];
    for (let i = 0; i <= scenario.length; i++) {
      const a = await simState(p), b = await realState();
      assert.equal(keyOf(a), keyOf(b), "pas " + i + " : le simulateur et « Ma mission » de l’élève proposent la même chose");
      trace.push(a.sound ? a.sound.id + "/" + a.kind + (a.kind === "read" ? "/" + a.level : "") : "-");
      if (i === scenario.length) break;
      await p.locator(scenario[i] ? '[data-sim="ok"]' : '[data-sim="ko"]').click();
      await realPlay(scenario[i]);
    }
    assert.deepEqual(stuErr, [], "Zoo élève : aucune erreur");
    assert.equal(trace[0], "m/ductus", "la boucle de l’étape m commence par le tracé");
    assert.ok(trace.includes("m/listen") && trace.includes("m/read/s") && trace.includes("m/read/t") && trace.includes("m/debut"), "toutes les activités de l’étape sont passées : " + trace.join(" → "));
    assert.equal(trace[trace.length - 1].split("/")[0], "r", "après l’étape m, le son suivant (boucle habituelle) : " + trace[trace.length - 1]);
    assert.ok(await stu.evaluate(() => window.__t.coins(window.__t.ses.sid)) > coins0, "contrôle : dans le vrai Zoo, les séries réussies donnent des pièces");
    ok("simulateur = « Ma mission » sur " + (scenario.length + 1) + " pas, réussites et échecs : " + trace.join(" → "));
    assert.deepEqual(await stu.evaluate(() => [window.__t.pathSteps(window.__t.ses.sid, "m"), window.__t.pathSteps(window.__t.ses.sid, "r")]), [["ductus", "phono", "listen", "write", "read", "debut"], ["phono", "listen", "write", "read", "compr"]], "Zoo élève : la boucle modifiée ne vaut que pour le son m");
    ok("Zoo élève : seule l’étape m suit la boucle modifiée");
    await stu.close();
    /* échec : même activité ; journal ; pas précédent ; recommencer */
    assert.match(await p.locator(".pv-log").innerText(), /non réussi/);
    await p.locator('[data-sim="undo"]').click();
    await p.locator('[data-sim="reset"]').click();
    assert.equal(keyOf(await simState(p)).split(" | ")[1], "ductus", "« Recommencer » revient à la progression du jour");
    await p.locator('[data-sim="ko"]').click();
    assert.equal(keyOf(await simState(p)).split(" | ")[1], "ductus", "essai non réussi : la même activité revient");
    assert.match(await p.locator(".pv-log").innerText(), /la même activité revient/);
    await p.locator('[data-sim="ok"]').click();
    assert.equal(keyOf(await simState(p)).split(" | ")[1], "phono", "série réussie : activité suivante");
    if (shots) await p.locator(".pv-sim").screenshot({ path: path.join(shots, "simuler-ordinateur.png") });
    await p.locator('[data-sim="close"]').click();
    /* la simulation n’a rien écrit : ni réglage, ni progression (pièces, récompenses, scores compris) */
    await p.evaluate(() => { delete window.pedaPaths.bySound; });
    await p.waitForTimeout(1500);
    assert.deepEqual(await settingsOf(p), s0, "simulation : aucun réglage écrit");
    assert.equal(await progressOf(p), g0, "simulation : aucune progression, pièce, score ni récompense écrits");
    assert.equal(await p.evaluate(() => (window.__auth.upserts || []).length || 0), 0, "simulation : aucun envoi au serveur");
    ok("la simulation n’écrit rien (réglages, progression, pièces, scores, récompenses)");

    /* « Aller à l’étape » : Inaya n’est pas encore au son m et a un exercice donné en tête */
    await p.locator(".pb-fback").click(); await kid(p, "Inaya");
    if (await p.locator(".pv-hint").count()) await p.locator(".pv-hint").click();
    await p.locator('[data-pv="sim"]').click(); await p.locator(".pv-ms").waitFor();
    const first = await simState(p);
    assert.equal(first.kind, "remed", "Inaya : l’exercice donné par l’enseignant passe en tête, comme dans son Zoo");
    await p.locator('[data-sim="ok"]').click();
    assert.notEqual((await simState(p)).kind, "remed", "exercice donné réussi : la mission du parcours reprend");
    ok("exercice donné en tête de la simulation, puis reprise du parcours");
    await p.locator('[data-sim="close"]').click();
    await p.locator(".pb-fback").click();

    /* ---------- 4. Modifier : cartes, contenu selon l’étape, « + », déplacement, aperçu, annuler ---------- */
    async function editorChecks(p, touch, label) {
      const before = await settingsOf(p);
      await kid(p, "Lucas");
      await tap(p, p.locator('[data-pv="edit"]'), touch);
      await p.locator(".pv-seq").waitFor({ timeout: 30000 });
      assert.deepEqual(await cards(p), ["phono", "listen", "write", "read", "compr"], label + " : les cinq activités habituelles, en cartes");
      assert.match(await p.locator('.pv-card[data-act="read"]').innerText(), /syllabes · mots · texte/, "contenu de « Je lis » pour ce son");
      assert.match(await p.locator('.pv-card[data-act="listen"]').innerText(), /séries? à réussir/);
      assert.equal(await p.locator(".pv-save").isDisabled(), true, "rien à enregistrer tant que rien ne change");
      assert.deepEqual(await seq(p), ["phono", "listen", "write", "read", "read", "read"].slice(0, (await seq(p)).length), "aperçu de départ");
      /* + au début : le contenu dépend de l’étape (la lettre du son m) */
      await tap(p, p.locator('.pv-add[data-pos="0"]'), touch);
      assert.match(await p.locator('.pv-opt[data-act="ductus"]').innerText(), /lettre m/, "« Je trace la lettre » : la lettre de l’étape");
      await tap(p, p.locator('.pv-opt[data-act="ductus"]'), touch);
      assert.deepEqual(await cards(p), ["ductus", "phono", "listen", "write", "read", "compr"], label + " : insertion à l’endroit du +");
      assert.equal((await seq(p))[0], "ductus", "aperçu mis à jour : le tracé d’abord");
      assert.equal(await p.locator(".pv-save").isDisabled(), false);
      /* + entre deux cartes */
      await tap(p, p.locator('.pv-add[data-pos="3"]'), touch);
      await tap(p, p.locator('.pv-opt[data-act="debut"]'), touch);
      assert.deepEqual(await cards(p), ["ductus", "phono", "listen", "debut", "write", "read", "compr"], label + " : insertion entre deux cartes");
      /* Descendre / Monter */
      await tap(p, p.locator('.pv-card[data-act="ductus"] [data-tool="down"]'), touch);
      assert.deepEqual((await cards(p)).slice(0, 2), ["phono", "ductus"], label + " : Descendre");
      assert.deepEqual((await seq(p)).slice(0, 2), ["phono", "ductus"], "aperçu : nouvel ordre");
      assert.equal(await p.evaluate(() => document.activeElement && document.activeElement.getAttribute("data-tool")), "down", "le bouton garde le focus après le déplacement");
      assert.match(await p.locator(".pv-note").textContent(), /position 2 sur 7/);
      await tap(p, p.locator('.pv-card[data-act="ductus"] [data-tool="up"]'), touch);
      assert.equal((await cards(p))[0], "ductus", label + " : Monter");
      assert.equal(await p.locator('.pv-card[data-act="ductus"] [data-tool="up"]').isDisabled(), true, "première carte : Monter grisé");
      /* règle du Zoo : « Je comprends » reste après « Je lis » */
      await tap(p, p.locator('.pv-card[data-act="compr"] [data-tool="up"]'), touch);
      assert.deepEqual((await cards(p)).slice(-2), ["read", "compr"], "« Je comprends » reste après « Je lis »");
      assert.match(await p.locator(".pv-note").textContent(), /« Je lis et je comprends » reste après « Je décode »/);
      /* Retirer */
      await tap(p, p.locator('.pv-card[data-act="write"] [data-tool="rm"]'), touch);
      assert.ok(!(await cards(p)).includes("write") && !(await seq(p)).includes("write"), label + " : Retirer, aperçu sans « J’écris »");
      const box = await p.locator(".pv-tool").first().boundingBox();
      assert.ok(box.height >= 44 && box.width >= 44, "boutons d’au moins 44 px (doigt)");
      const over = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert.ok(over <= 2, label + " : pas de défilement horizontal (" + over + " px)");
      if (shots) await p.locator(".pv-ed").screenshot({ path: path.join(shots, "modifier-" + label + ".png") });
      /* Annuler : rien n’est enregistré, le brouillon est abandonné */
      await tap(p, p.locator(".pv-cancel"), touch);
      await p.waitForTimeout(1300);
      assert.deepEqual(await settingsOf(p), before, label + " : Annuler n’enregistre rien");
      assert.match(await p.locator(".pv-flash").textContent(), /annulée/);
      await tap(p, p.locator('[data-pv="edit"]'), touch);
      await p.locator(".pv-seq").waitFor();
      assert.deepEqual(await cards(p), ["phono", "listen", "write", "read", "compr"], label + " : après Annuler, la boucle habituelle");
      await tap(p, p.locator(".pv-cancel"), touch);
      ok(label + " : cartes, contenu selon l’étape, +, Monter / Descendre, règle « Je comprends », aperçu réactif, Annuler");
      await p.locator(".pb-fback").click();
    }
    await editorChecks(p, false, "ordinateur");

    /* ---------- 5. Enregistrer pour l’élève seulement, recharger ---------- */
    await kid(p, "Lucas");
    await p.locator('[data-pv="edit"]').click(); await p.locator(".pv-seq").waitFor();
    await p.locator('.pv-add[data-pos="0"]').click(); await p.locator('.pv-opt[data-act="ductus"]').click();
    await p.locator('.pv-card[data-act="compr"] [data-tool="rm"]').click();
    await p.locator(".pv-save").click();
    await p.waitForFunction(() => { const s = window.__auth.zooSettings.settings; return s.paths && s.paths.bySound; });
    const s1 = await settingsOf(p), want = ["ductus", "phono", "listen", "write", "read"];
    assert.deepEqual(s1.paths.bySound, { students: { p0: { m: want } } }, "enregistré : un élève, un son");
    assert.deepEqual(s1.paths.classes || {}, (s0.paths || {}).classes || {}, "parcours des classes inchangés");
    assert.deepEqual(s1.paths.students || {}, (s0.paths || {}).students || {}, "parcours des élèves inchangés (verrou de #558 non concerné)");
    const rest = o => { const c = JSON.parse(JSON.stringify(o)); delete c.paths; return c; };
    /* le premier enregistrement d’un compte écrit aussi ses réglages par défaut : on vérifie que rien de ce qui existait n’a changé */
    Object.keys(s0).filter(k => k !== "paths").forEach(k => assert.deepEqual(s1[k], s0[k], "réglage « " + k + " » inchangé"));
    assert.equal(await progressOf(p), g0, "aucune progression modifiée");
    assert.match(await p.locator(".pv-flash").textContent(), /enregistrée pour Lucas seulement/);
    assert.match(await p.locator(".pv-own").textContent(), /Je trace la ou les lettres › J’entends un son dans un mot/);
    assert.match(await p.locator(".pb-cacts").innerText(), /Je trace/, "le détail de l’étape montre la nouvelle activité");
    ok("Enregistrer : seulement Lucas, seulement le son m ; classe, autres élèves et autres réglages intacts");
    await p.reload();
    await p.locator('.teacher-nav [data-tab="pedagogie"]').evaluate(el => el.click());
    await p.locator(".pb-kid").first().waitFor();
    await kid(p, "Lucas");
    assert.match(await p.locator(".pv-own").textContent(), /Je trace la ou les lettres/, "après rechargement : étape toujours modifiée");
    await p.locator('[data-pv="edit"]').click(); await p.locator(".pv-seq").waitFor({ timeout: 30000 });
    assert.deepEqual(await cards(p), want, "après rechargement : l’éditeur montre la boucle enregistrée");
    await p.locator(".pv-cancel").click();
    await p.locator('[data-pv="sim"]').click(); await p.locator(".pv-ms").waitFor();
    /* (le jeu d’essai redate l’exercice donné à Lucas à chaque chargement : on regarde la boucle de l’étape, pas le premier pas) */
    assert.deepEqual(await p.evaluate(() => { const z = document.querySelector(".pv-frame").contentWindow.ZooSim; return [z.loopOf("m"), z.loopOf("r")]; }), [want, ["phono", "listen", "write", "read", "compr"]], "après rechargement : la simulation part de la boucle enregistrée, pour ce son seulement");
    await p.locator('[data-sim="close"]').click();
    await p.locator(".pb-fback").click();
    await kid(p, "Amine");   /* un autre élève de la même classe */
    if (await p.locator(".pv-hint").count()) await p.locator(".pv-hint").click();
    assert.equal(await p.locator(".pv-own").count(), 0, "autre élève : étape non modifiée");
    await p.locator('[data-pv="edit"]').click(); await p.locator(".pv-prev").waitFor();
    assert.deepEqual(await cards(p), ["phono", "listen", "write", "read", "compr"], "autre élève : boucle habituelle");
    await p.locator(".pv-cancel").click();
    await p.locator(".pb-fback").click();
    ok("rechargement : boucle gardée pour Lucas ; un autre élève garde la boucle habituelle");

    /* ---------- 6. Retour au parcours habituel : la clé disparaît ---------- */
    await kid(p, "Lucas");
    await p.locator('[data-pv="edit"]').click(); await p.locator(".pv-seq").waitFor();
    await p.locator(".pv-usual").click();
    assert.deepEqual(await cards(p), ["phono", "listen", "write", "read", "compr"]);
    await p.locator(".pv-save").click();
    await p.waitForFunction(() => { const s = window.__auth.zooSettings.settings; return !(s.paths && s.paths.bySound); });
    const s2 = await settingsOf(p);
    assert.ok(!s2.paths || !s2.paths.bySound, "retour au parcours habituel : plus de boucle propre dans les réglages");
    assert.deepEqual(rest(s2), rest(s1), "retour au parcours habituel : aucun autre réglage modifié");
    assert.deepEqual([(s2.paths || {}).classes || {}, (s2.paths || {}).students || {}], [(s0.paths || {}).classes || {}, (s0.paths || {}).students || {}], "parcours des classes et des élèves comme au départ");
    assert.equal(await p.locator(".pv-own").count(), 0);
    ok("retour au parcours habituel : modification réversible, plus aucune trace dans les réglages");
    assert.deepEqual(p.errors, [], "espace enseignant : aucune erreur");
    await p.close();

    /* ---------- 7. Téléphone 375 × 667, au doigt ---------- */
    const ph = await teacher({ width: 375, height: 667 }, true);
    await editorChecks(ph, true, "téléphone");
    await kid(ph, "Lucas");
    await ph.locator('[data-pv="sim"]').tap(); await ph.locator(".pv-ms").waitFor({ timeout: 30000 });
    await ph.locator('[data-sim="ok"]').tap();
    assert.equal((await simState(ph)).kind, "listen");
    assert.ok((await ph.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 2, "téléphone : simulation sans défilement horizontal");
    if (shots) await ph.locator(".pv-sim").screenshot({ path: path.join(shots, "simuler-telephone.png") });
    assert.deepEqual(ph.errors, [], "téléphone : aucune erreur");
    ok("téléphone 375 au doigt : Modifier et Simuler utilisables");
    await ph.close();

    /* ---------- 8. Zoo de l’élève sur un iPad ancien simulé (iOS 12 : agent utilisateur, pas de Pointer Events, tactile) ---------- */
    const old = await browser.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true, reducedMotion: "reduce", userAgent: "Mozilla/5.0 (iPad; CPU OS 12_5_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.1.2 Mobile/15E148 Safari/604.1" });
    const op = await old.newPage(), oerr = []; op.on("pageerror", e => oerr.push(e.message));
    await op.route("**/*", r => r.request().url().startsWith(url + "/") ? r.continue() : r.abort());
    const oldSettings = JSON.parse(text); oldSettings.paths = { bySound: { students: { "s-moi": { m: ["ductus", "phono", "read"] } } } };
    await op.addInitScript(a => { delete window.PointerEvent; window.__progressFixture = a.progress; window.__teacherSettingsFixture = a.settings; }, { progress: pay.progress, settings: oldSettings });
    await op.goto(url + "/zoo-test.html?sanscadeau=1");
    await op.waitForFunction(() => window.__t && window.__t.ses && window.__t.ses.sid);
    assert.equal(await op.evaluate(() => { const t = window.__t, ms = t.mission(t.ses.sid); return ms.sound.id + "/" + ms.kind + "/" + ms.steps.map(x => x.k).join(","); }), "m/ductus/ductus,phono,read", "iPad ancien : la mission suit la boucle de l’étape");
    await op.locator(".go-next").first().tap();
    await op.waitForFunction(() => window.__t.DU.run && window.__t.DU.run.sound === "m");
    assert.deepEqual(oerr, [], "iPad ancien : aucune erreur");
    ok("Zoo élève, iPad ancien simulé : « Ma mission » ouvre l’étape modifiée au doigt");
    await old.close();

    console.log("\nParcours CP visuel et simulateur : " + checks + " contrôles réussis.");
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
})().catch(e => { console.error("\nÉCHEC : " + (e && e.stack || e)); process.exit(1); });
