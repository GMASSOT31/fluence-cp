/* Parcours GS à la carte, lot « familles raccordées » (18/12/2026) : Je lis, J’écris, Maths, J’écoute, Je comprends, Je décompose,
   J’apprends des mots, Tuiles des sons, Je révise mes lettres. Règles pures (gs-carte.js), puis vrais écrans enseignant
   (Ma classe › fiche GS › Français › Son parcours) et élève (Ma mission, vrais exercices, vraies fins de série) sur les faux serveurs.
   Profils fictifs seulement, rien n’est envoyé. Téléphone, tablette et ancien iPad : SIMULÉS dans Chromium (aucun appareil réel).
   Avant : python3 tools/build_test_pages.py     Lancer : node tools/test_gs_familles.js     (captures : CAPTURES=dossier) */
const assert = require("node:assert/strict");
const path = require("node:path"), fs = require("node:fs");
const { spawn } = require("node:child_process");
const D = require("../gs-data").ZooGSData, K = require("../gs-carte").ZooGSCarte;
const port = 8827, url = "http://127.0.0.1:" + port + "/", SHOTS = process.env.CAPTURES || null;
let n = 0;
function ok(name) { n++; console.log("OK  " + name); }
const GEN = ["read", "write", "maths", "listen", "compr", "decomp", "vocab", "tuiles", "lettres"];

/* ---------- 1. règles pures ---------- */
const cfg = D.config(null);
function items(name) { return D.path(cfg, name, null, null); }
function stWith(name, keep) { const st = D.lecState(null); items(name).forEach(x => { if (keep(x)) st[x.comp].val[x.step.key] = 7; }); return st; }
function lecture(st) { const o = {}; Object.keys(st).forEach(c => { o[c] = { val: st[c].val }; }); return o; }
const U3 = done => ["a", "b", "c"].map((k, i) => ({ k, name: "unité " + k, done: i < done }));
{
  assert.deepEqual(K.GEN, GEN); GEN.forEach(a => { assert.ok(K.ACTS.indexOf(a) >= 0 && K.INFO[a] && K.HOW[a] && K.HOW[a].what.length > 20, a); });
  assert.deepEqual(K.ACTS.slice(0, 5), ["debut", "fin", "phono", "infer", "ductus"], "les cinq activités en ligne gardent leur place");
  assert.equal(K.FAMILIES.length, 9, "neuf familles inventoriées");
  K.FAMILIES.forEach(f => { assert.ok(f.in.length >= 1 && f.in.every(a => K.ACTS.indexOf(a) >= 0), f.id + " a au moins une entrée raccordée"); f.out.forEach(o => assert.ok(o.name.length > 5 && o.why.length > 20, f.id + " : chaque entrée restante a sa raison")); });
  assert.ok(K.FAMILIES.filter(f => f.out.length).length >= 5 && K.OFF.length === 0, "plus de famille exclue en bloc ; les entrées qui restent sont listées");
  const c = K.clean({ students: { a: GEN.map((act, i) => ({ id: "x" + i, act, at: "g1", after: "cap", rep: 1, n: 3 })).slice(0, 8) } });
  assert.equal(c.students.a.length, 8); assert.ok(c.students.a.every(x => x.n === 3));
  const pc = K.placeClean({ students: { a: { acts: { read: { k: "ch:m", ts: 4 }, vocab: { k: "00000000-0000-4000-8000-000000000001", ts: 5 }, tuiles: { k: "é_è", ts: 6 }, lettres: { k: "cap:g1-3", ts: 7 }, write: { k: "<b>", ts: 1 } } } } });
  assert.deepEqual(Object.keys(pc.students.a.acts).sort(), ["lettres", "read", "tuiles", "vocab"], "clés d’unité : son:niveau, imagier, paire, palier ; clé invalide écartée");
  ok("catalogue : 9 familles raccordées (14 activités dans le « + »), inventaire des entrées restantes motivé, réglages et placements nettoyés");
}
{
  const its = items("Alya"), ins = [{ id: "wr", act: "write", at: "prenom", after: "", rep: 1, n: 2 }, { id: "rd", act: "read", at: "prenom", after: "", rep: 1 }];
  const E = u => ({ units: u, why: { maths: "pas d’accès au Zoo de Calcul" } });
  let P = { carte: {} }, R = K.route(its, D.lecState(null), ins, P, {}, E({ write: U3(1), read: U3(0) })), x = R.seq[R.cur];
  assert.equal(x.ins.act, "write"); assert.equal(x.s.pal.next, 1, "reprend à sa propre unité (b)"); assert.equal(x.s.need, 2);
  /* exercice raté : compté dans le tour, l’unité reste à faire */
  P = { carte: { pass: { "gs:prenom:wr": 1 } } }; x = (R = K.route(its, D.lecState(null), ins, P, {}, E({ write: U3(1), read: U3(0) }))).seq[R.cur];
  assert.equal(x.ins.act, "write"); assert.equal(x.s.count, 1); assert.equal(x.s.pal.next, 1);
  P = { carte: { loop: { "gs:prenom:wr": true } } }; x = (R = K.route(its, D.lecState(null), ins, P, {}, E({ write: U3(1), read: U3(0) }))).seq[R.cur];
  assert.equal(x.ins.act, "read", "tour fait : l’activité suivante"); assert.equal(K.passM("read", P), P.carte, "tours rangés dans progress.gs.carte");
  /* activité terminée ou indisponible : sautée, jamais d’attente */
  R = K.route(its, D.lecState(null), ins, { carte: {} }, {}, E({ write: U3(3), read: [] }));
  assert.equal(R.seq[R.cur].t, "item", "terminée + indisponible : les lettres");
  const sk = K.insState({ id: "m", act: "maths", at: "prenom" }, "prenom", [], { carte: {} }, {}, E({ maths: [] }));
  assert.equal(sk.st, "skip"); assert.match(sk.why, /pas d’accès au Zoo de Calcul/, "la raison de l’indisponibilité est donnée");
  /* placement : en arrière (rejouée), en avant (sautées) */
  let pal = K.paliers("write", { carte: {} }, {}, E({ write: U3(2) }), { k: "a", redo: ["a", "b"] });
  assert.equal(pal.next, 0); assert.ok(pal.list[0].redo && pal.list[0].done, "réussite d’origine gardée, unité rejouée");
  pal = K.paliers("write", { carte: {} }, {}, E({ write: U3(0) }), { k: "c", redo: [] });
  assert.equal(pal.next, 2); assert.ok(pal.list[0].skip && !pal.list[0].done, "unités sautées : non faites");
  assert.deepEqual(K.unitRedo("write", "a", { carte: {} }, {}, E({ write: U3(2) })), ["a", "b"]);
  /* « à poursuivre » après GS : les progressions propres, pas les maths ni la révision */
  assert.equal(K.auto({ act: "maths" }), false); assert.equal(K.auto({ act: "lettres" }), false); assert.equal(K.auto({ act: "read" }), true);
  const S = K.suite([{ act: "maths" }, { act: "read" }, { act: "write" }], { carte: {} }, {}, E({ maths: U3(0), read: U3(1), write: U3(3) }), null, null);
  assert.deepEqual(S.map(o => o.act), ["read"]);
  /* révision des lettres : seulement les paliers déjà validés, dans l’ordre du parcours */
  const st = stWith("Alya", q => q.comp === "cap" && q.step.groupId === "prenom"), lu = K.lettresUnits(its, st, D.COMP, {});
  assert.ok(lu.length >= 1 && lu.every(u => /^cap:/.test(u.k) && !u.done)); assert.equal(K.lettresUnits(its, D.lecState(null), D.COMP, {}).length, 0, "rien de validé : rien à réviser");
  const lu2 = K.lettresUnits(its, st, D.COMP, { [lu[0].k]: 5 }); assert.equal(lu2[0].done, true);
  /* aperçu : unité, règle du moteur, branches, jamais d’attente */
  const env = { D, gcfg: cfg, st: D.lecState(null), P: { carte: {} }, cfg: {}, E: E({ write: U3(1), read: U3(0) }), list: ins, last: null, first: null, RP: null };
  const lines = K.ahead(K.route(its, D.lecState(null), ins, { carte: {} }, {}, env.E), 4, env);
  assert.match(lines[0].detail, /son 2 sur 3 : unité b · une dictée/); assert.match(lines[0].rule, /2 exercices à ce tour · Son gagné/); assert.match(lines[0].branches[2], /n’attend jamais/);
  assert.match(lines[1].detail, /lecture 1 sur 3/);
  ok("règles : unité propre à chaque activité, quantité par tour, raté = compté sans réussite, terminée ou indisponible = sautée, placement, à poursuivre, révision des lettres, aperçu");
}

/* ---------- 2. navigateur ---------- */
const ANS = {}; "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").forEach(L => { ANS[L] = 0; });
function gsProgress(name, keep, extra) { return Object.assign({ diagnostic: { done: true, answers: ANS }, rituel: { lecture: 1 }, lecture: lecture(stWith(name, keep)), series: [{ id: "f1", c: "cap", k: "x", ok: true, t: 1 }] }, extra || {}); }
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  let chromium; try { chromium = require("playwright").chromium; } catch (e) { console.log("Playwright absent : écrans non essayés"); process.exit(1); }
  const srv = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")], { stdio: "ignore" });
  let browser;
  try {
    await sleep(700);
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
    const errors = [];
    async function page(ctxOpts, init, arg) {
      const ctx = await browser.newContext(Object.assign({ reducedMotion: "reduce" }, ctxOpts)), p = await ctx.newPage();
      p.setDefaultTimeout(8000);
      p.on("pageerror", e => errors.push(e.message));
      await p.route("**/*", r => r.request().url().startsWith(url) ? r.continue() : r.abort());
      await p.addInitScript(init, arg);
      return p;
    }
    async function shot(p, name, sel) { if (!SHOTS) return; fs.mkdirSync(SHOTS, { recursive: true }); const t = sel ? p.locator(sel).first() : p; await t.screenshot({ path: path.join(SHOTS, name + ".png") }); }

    /* ================= enseignant ================= */
    const TEACH = { gs: ["p4", "p5"], progress: {
      p4: { gs: gsProgress("Alya", x => x.comp === "cap" && x.step.groupId === "prenom"), dictee: { done: { voy: true }, passes: { voy: 1 } }, readOnce: { "voy:s": true } },
      p5: { gs: gsProgress("Karim", () => false) } } };
    const teacherInit = v => { window.speechSynthesis = undefined; try { localStorage.setItem("sb-test-auth-token", JSON.stringify({ access_token: "x" })); } catch (e) {} window.__carteFixture = v; };
    async function teacher(opts, q) {
      const p = await page(opts, teacherInit, TEACH);
      await p.goto(url + "enseignants-test.html?" + (q || "teacher=1&pedago=1&gs=1"));
      await p.locator(".teacher-nav [data-tab=pedagogie]").evaluate(el => el.click());
      await p.locator(".pb-kid").first().waitFor();
      return p;
    }
    async function editOn(p) { const m = p.locator('.gsx [data-pv="edit"][aria-expanded="false"]'); if (await m.count()) await m.click(); }
    async function kid(p, name) { if (await p.locator(".pb-fback").count()) await p.locator(".pb-fback").click(); await p.locator(".pb-kid", { hasText: name }).first().click(); await p.locator(".pb-c1reg").waitFor(); await editOn(p); }
    const settings = p => p.evaluate(() => JSON.parse(JSON.stringify(window.__auth.zooSettings.settings)));
    const insOf = p => p.evaluate(() => { const s = window.__auth.zooSettings.settings.paths; return (s && s.gs && s.gs.inserts && s.gs.inserts.students.p4) || []; });

    const t = await teacher({ viewport: { width: 1280, height: 900 } });
    const before = await settings(t);
    await kid(t, "Alya");
    await t.locator(".gsx").waitFor();
    await t.locator('.gsx-add[data-pos="1"]').click();
    await t.locator(".gsx-ed").waitFor();
    assert.deepEqual(await t.locator(".gsx-acts [data-act]").evaluateAll(a => a.map(x => x.getAttribute("data-act"))), K.ACTS, "le vrai « + » propose les 14 activités");
    const cat = {};
    for (const a of GEN) cat[a] = { off: await t.locator('.gsx-acts [data-act="' + a + '"]').isDisabled(), txt: (await t.locator('.gsx-acts [data-act="' + a + '"]').innerText()).replace(/\s+/g, " ") };
    const lvl = x => { const m = /(\d+) sur (\d+)(?: · (\d+) faits?)?/.exec(x); return m ? [+m[1], +m[2], +(m[3] || 0)] : null; };
    const rl = lvl(cat.read.txt), wl = lvl(cat.write.txt);
    assert.ok(rl && rl[2] >= 1 && rl[0] > 1, "Je lis reprend à sa propre lecture, pas à la première : " + cat.read.txt);
    assert.ok(wl && wl[0] >= 1 && wl[1] > 10, "J’écris reprend à son propre son : " + cat.write.txt);
    assert.match(cat.listen.txt, /J’associe ce que j’entends à son écriture son \d+ sur \d+/); assert.match(cat.compr.txt, /Je lis et je comprends son \d+ sur \d+/); assert.match(cat.decomp.txt, /Je décompose son \d+ sur \d+/);
    assert.match(cat.tuiles.txt, /Je distingue des graphies proches paire \d+ sur 10/); assert.match(cat.lettres.txt, /Je révise révision \d+ sur \d+/);
    ["read", "write", "listen", "compr", "decomp", "tuiles", "lettres"].forEach(a => assert.equal(cat[a].off, false, a + " : bouton actif"));
    /* un bouton n’est jamais inopérant : désactivé avec la raison écrite quand l’activité n’a rien à proposer */
    assert.equal(cat.vocab.off, true); assert.match(cat.vocab.txt, /indisponible : aucun imagier dans la progression du vocabulaire/);
    assert.equal(cat.maths.off, true); assert.match(cat.maths.txt, /indisponible : pas d’accès au Zoo de Calcul/);
    const fam = t.locator(".gsx-off");
    assert.match(await fam.locator("summary").innerText(), /famille par famille \(\d+ entrées restantes\)/);
    await fam.locator("summary").click();
    assert.equal(await fam.locator("li[data-fam]").count(), 9); assert.equal(await fam.locator("li[data-rest]").count(), K.FAMILIES.reduce((s, f) => s + f.out.length, 0));
    assert.match(await fam.locator('li[data-fam="read"]').innerText(), /raccordé → « Je décode »[\s\S]*Reste : Lecture enregistrée pour la médaille/);
    assert.match(await fam.locator('li[data-fam="maths"]').innerText(), /Reste : Placement manuel dans les maths/);
    assert.equal(await fam.locator("button").count(), 0, "l’inventaire ne contient aucun bouton");
    await shot(t, "1-catalogue-familles", ".gsx-ed");
    ok("enseignant, vrai « + » : 14 activités, chaque famille reprend à son propre niveau, indisponible = désactivée avec sa raison, inventaire raccordé / reste");

    /* Je lis : 2 exercices par tour, à chaque étape ; aperçu avant enregistrement ; rien d’écrit avant « Enregistrer » */
    await t.locator('.gsx-acts [data-act="read"]').click();
    await t.locator(".gsx-pv").waitFor();
    await t.locator('.gsx-radio input[name^="gsxr"][value="1"]').check();
    await t.locator(".gsx-qtyed select").selectOption("2");
    let pv = await t.locator(".gsx-pv").innerText();
    assert.match(pv, /Je décode \(nouveau\) · lecture \d+ sur \d+ : son « .+ », .+ · une lecture d’une minute/); assert.match(pv, /2 exercices à ce tour · Lecture terminée = faite/); assert.match(pv, /n’attend jamais/);
    assert.deepEqual(await settings(t), before, "rien n’est enregistré avant « Enregistrer »");
    await t.getByRole("button", { name: /Enregistrer pour Alya/ }).click();
    await t.waitForFunction(() => { const s = window.__auth.zooSettings.settings.paths; return s && s.gs && s.gs.inserts && s.gs.inserts.students.p4; });
    let ins = await insOf(t);
    assert.deepEqual(Object.assign({}, ins[0], { id: "?" }), { id: "?", act: "read", at: "prenom", after: "cap", rep: 1, n: 2 });
    /* J’écris juste après, position choisie sur une autre flèche, quantité changée sur la carte */
    await t.locator('.gsx-add[data-pos="2"]').click();
    await t.locator('.gsx-acts [data-act="write"]').click();
    await t.locator('.gsx-radio input[name^="gsxr"][value="1"]').check();
    await t.getByRole("button", { name: /Enregistrer pour Alya/ }).click();
    await t.waitForFunction(() => window.__auth.zooSettings.settings.paths.gs.inserts.students.p4.length === 2);
    ins = await insOf(t);
    const wrId = ins.filter(x => x.act === "write")[0].id;
    await t.locator('.gsx-node.ins[data-ins="' + wrId + '"] .gsx-qty select').selectOption("3");
    await t.waitForFunction(id => window.__auth.zooSettings.settings.paths.gs.inserts.students.p4.some(x => x.id === id && x.n === 3), wrId);
    assert.match(await t.locator('.gsx-node.ins[data-ins="' + wrId + '"]').innerText(), new RegExp("J’encode[\\s\\S]*son " + wl[0] + " sur \\d+"));
    await shot(t, "2-boucle-je-lis-j-ecris", ".pb-c1main");
    ok("enseignant : « Je lis » (2 par tour) et « J’écris » (3 par tour) posés sur deux flèches, aperçu fidèle, enregistré pour cet élève seulement");

    /* placement manuel dans « J’écris » : en avant (son 5), puis retiré */
    const autoW = t.locator('.gsx-auto[data-auto="write"]');
    assert.match(await autoW.innerText(), new RegExp("J’encode\\s*" + wl[2] + " sur \\d+ sons"));
    await autoW.locator("[data-unit]").nth(wl[0] + 3).click();
    await t.locator(".gsx-placecf").waitFor();
    assert.match(await t.locator(".gsx-placecf").innerText(), new RegExp("Avancer à : son " + (wl[0] + 4) + " sur \\d+"));
    await t.locator(".gsx-placecf .gsx-placeok").click();
    await t.waitForFunction(() => { const s = window.__auth.zooSettings.settings.paths.gs; return s.place && s.place.students.p4 && s.place.students.p4.acts && s.place.students.p4.acts.write; });
    const st1 = await settings(t), wk = st1.paths.gs.place.students.p4.acts.write.k;
    assert.match(await t.locator('.gsx-node.ins[data-ins="' + wrId + '"]').innerText(), new RegExp("son " + (wl[0] + 4) + " sur \\d+"), "la boucle montre le nouveau départ");
    assert.equal(await t.locator('.gsx-auto[data-auto="maths"]').count(), 0);
    await shot(t, "3-placement-j-ecris", ".gsx-autos");
    ok("enseignant : placement manuel dans « J’écris » (4 sons plus loin), sans rien valider ni effacer (clé « " + wk + " »)");

    /* autres élèves et classe : rien ne change ; un autre élève n’a aucune insertion */
    const st2 = await settings(t);
    assert.deepEqual(Object.keys(st2.paths.gs.inserts.students), ["p4"]); assert.deepEqual(Object.keys(st2.paths.gs.place.students), ["p4"]);
    ["assign", "tracks", "paths.classes"].forEach(k => { const g = (o, kk) => kk.split(".").reduce((a, b) => a && a[b], o); assert.deepEqual(g(st2, k) || {}, g(before, k) || {}, k + " inchangé"); });
    await kid(t, "Karim");
    assert.equal(await t.locator(".gsx-node.ins").count(), 0, "Karim : aucune activité insérée");
    ok("enseignant : aucun effet sur la classe, les autres élèves, les exercices donnés ni les niveaux");

    /* Simuler : la vraie page de l’élève, pas à pas (Je lis ×2, J’écris, les lettres), rien d’écrit */
    await kid(t, "Alya");
    const sim = t.locator('.gsx [data-pv="sim"]');
    await sim.first().click();
    await t.waitForFunction(() => /Ma mission ·/.test((document.querySelector(".gsx") || {}).textContent || ""), null, { timeout: 15000 });
    await t.waitForTimeout(800);
    const simNow = async () => { const x = await t.locator(".gsx").innerText(); return x.slice(x.indexOf("Ma mission ·"), x.indexOf("✅ Série réussie")); };
    let seen = await simNow(), trail = [];
    for (let k = 0; k < 10; k++) { trail.push(seen.replace(/\s+/g, " ").slice(-260)); if (process.env.TRACE) console.log("SIM>", seen.replace(/\s+/g, " ")); if (/Je joue avec les lettres/.test(seen) && k > 0) break; await t.getByRole("button", { name: /Série réussie/ }).click(); await t.waitForTimeout(250); seen = await simNow(); }
    const tr = trail.join(" || ");
    assert.match(tr, /📖 Je lis[^|]*exercice 1 sur 2[\s\S]*📖 Je lis[^|]*exercice 2 sur 2/, "Simuler : 2 lectures : " + tr);
    assert.match(tr, /✏️ J’écris[^|]*exercice 1 sur 3/, "Simuler : puis J’écris : " + tr);
    await shot(t, "4-simuler", ".pb-c1main");
    assert.deepEqual(await settings(t), st2, "la simulation n’écrit rien");
    await t.context().close();
    ok("enseignant « Simuler » : la vraie page de l’élève déroule Je lis (2), J’écris (3), puis les lettres ; rien n’est écrit");

    /* avec le module Calcul et un imagier : Maths et J’apprends des mots deviennent insérables */
    {
      const tc = await teacher({ viewport: { width: 1280, height: 900 } }, "role=admin&pedago=1&gs=1&imagiers=1");
      await tc.waitForFunction(() => !!window.CalcTeacher, null, { timeout: 15000 }).catch(() => {});
      const hasCalc = await tc.evaluate(() => !!window.CalcTeacher);
      await kid(tc, "Alya");
      await tc.locator('.gsx-add[data-pos="1"]').click();
      await tc.locator(".gsx-ed").waitFor();
      const mt = (await tc.locator('.gsx-acts [data-act="maths"]').innerText()).replace(/\s+/g, " ");
      if (hasCalc) {
        assert.match(mt, /Maths la prochaine étape de sa mission de maths/); assert.equal(await tc.locator('.gsx-acts [data-act="maths"]').isDisabled(), false);
        await tc.locator('.gsx-acts [data-act="maths"]').click();
        assert.match(await tc.locator(".gsx-pv").innerText(), /Maths \(nouveau\) · l’élève part dans le Zoo de Calcul[\s\S]*revient ici/);
        await tc.getByRole("button", { name: /Enregistrer pour Alya/ }).click();
        await tc.waitForFunction(() => { const s = window.__auth.zooSettings.settings.paths; return s && s.gs && s.gs.inserts && s.gs.inserts.students.p4 && s.gs.inserts.students.p4.some(x => x.act === "maths"); });
        const am = tc.locator('.gsx-auto[data-auto="maths"]');
        assert.match(await am.innerText(), /progression tenue par le Zoo de Calcul/); assert.equal(await am.locator("[data-unit]").count(), 0, "pas de placement proposé dans les maths");
        await shot(tc, "5-maths-enseignant", ".pb-c1main");
        ok("enseignant avec le module Calcul : « Maths » insérable, aperçu honnête (aller-retour), pas de placement dans les maths");
      } else console.log("--  module Calcul absent du faux serveur enseignant : insertion « Maths » essayée côté règles et côté élève seulement");
      if (!(await tc.locator(".gsx-ed").count())) await tc.locator('.gsx-add[data-pos="1"]').click();
      await tc.locator(".gsx-ed").waitFor();
      const vt = (await tc.locator('.gsx-acts [data-act="vocab"]').innerText()).replace(/\s+/g, " ");
      if (!/indisponible/.test(vt)) {
        assert.equal(await tc.locator('.gsx-acts [data-act="vocab"]').isDisabled(), false);
        assert.match((await tc.locator('.gsx-acts [data-act="vocab"]').innerText()).replace(/\s+/g, " "), /J’apprends des mots imagier 1 sur \d+/);
        ok("enseignant avec des imagiers : « J’apprends des mots » insérable, à son propre imagier");
      } else console.log("--  aucun imagier dans le faux serveur enseignant : « J’apprends des mots » essayé côté élève");
      await tc.context().close();
    }

    /* téléphone 375 × 667 au doigt : le catalogue à 14 activités reste utilisable, rien ne dépasse */
    {
      const m = await teacher({ viewport: { width: 375, height: 667 }, hasTouch: true });
      await kid(m, "Alya");
      await m.locator('.gsx-add[data-pos="1"]').tap();
      await m.locator(".gsx-ed").waitFor();
      const w = await m.evaluate(() => document.documentElement.scrollWidth);
      assert.ok(w <= 376, "pas de défilement horizontal (" + w + ")");
      const small = await m.locator(".gsx-acts [data-act]").evaluateAll(a => a.filter(x => x.getBoundingClientRect().height < 40).length);
      assert.equal(small, 0, "boutons du catalogue d’au moins 40 px");
      await m.locator('.gsx-acts [data-act="compr"]').tap();
      await m.locator(".gsx-pv").waitFor();
      await shot(m, "6-catalogue-telephone", ".gsx-ed");
      await m.context().close();
      ok("enseignant téléphone 375 × 667 au doigt (simulé) : 14 activités touchables, aperçu lisible, rien ne dépasse");
    }

    /* ================= élève : vrai Zoo ================= */
    const pupilInit = v => { window.speechSynthesis = undefined; window.__gsPathFixture = { inserts: v.inserts, place: v.place }; window.__progressFixture = v.progress; if (v.calc) window.ZOO_CALC_OK = true; if (v.flag) { try { sessionStorage.setItem("zoo_gs_maths", JSON.stringify(v.flag)); } catch (e) {} } if (v.old) { try { delete window.PointerEvent; } catch (e) { window.PointerEvent = undefined; } } };
    async function pupil(inserts, progress, o) {
      o = o || {};
      const p = await page(o.ctx || { viewport: { width: 375, height: 667 }, hasTouch: true }, pupilInit, { inserts, progress, place: o.place, calc: o.calc, flag: o.flag, old: o.old });
      await p.goto(url + "zoo-test.html?gs=1&sanscadeau=1" + (o.q || ""));
      /* modes Simple et Expert, lot 4 : un élève qui a les maths passe d’abord par la porte « Français » */
      await p.locator("#home-body .home-hero .go-next, #home-body .zp-door.zp-fr").first().waitFor();
      if (await p.locator("#home-body .zp-door.zp-fr").count()) await p.locator("#home-body .zp-door.zp-fr").click();
      await p.locator("#home-body .home-hero .go-next").waitFor();
      p.__c0 = await p.evaluate(() => __t.getData().coins[__t.getSes().sid] || 0);
      return p;
    }
    const hero = p => p.locator("#home-body .home-hero").innerText();
    const home = p => p.evaluate(() => { const d = __t.getData(); d.wheels = []; d.evos = []; document.querySelectorAll(".evo, .game-result").forEach(x => x.remove()); __t.show("home"); __t.renderHome(); }).then(() => hero(p));
    const prog = p => p.evaluate(() => { const d = __t.getData(), sid = __t.getSes().sid; return JSON.parse(JSON.stringify({ gs: ZooGS.clean(d.gs[sid]), listen: d.listen[sid] || {}, dictee: d.dictee[sid] || {}, compr: d.compr[sid] || {}, decomp: d.decomp[sid] || {}, readOnce: d.readOnce[sid] || {}, remed: d.remed[sid] || {}, reviews: d.reviews.length, results: d.results.length, coins: d.coins[sid] || 0, wheels: d.wheels.length, assign: d.assign[sid] || null })); });
    const go = p => p.locator("#home-body .home-hero .go-next").click();
    const run = p => p.evaluate(() => __t.gsRun());
    const units = (p, a) => p.evaluate(x => (ZooGSCtx().carte.engines(__t.getSes().sid).units[x] || []), a);
    const lettersStep = (p, okk) => p.evaluate(v => ZooGS.simStep(__t.getSes().sid, v), okk);
    const CALC_INIT = () => { window.speechSynthesis = undefined; if (!/labo-calcul/.test(location.pathname)) return; try { sessionStorage.setItem("zoo_gs_maths", JSON.stringify({ sid: "s1", key: "gs:prenom:aa", ts: Date.now() })); } catch (e) {} };
    const one = a => [{ id: "aa", act: a, at: "prenom", after: "", rep: 1, n: 2 }];
    /* le bouton de fin : un seul, « Continuer », vers l’accueil GS ; aucune activité du CP proposée */
    async function endCard(p, sel, what, hid) {
      const names = await p.locator(sel + " button").evaluateAll((a, h) => a.filter(b => h || b.getClientRects().length).map(b => b.textContent.trim()), !!hid);
      assert.deepEqual(names, ["Continuer ➜"], what + " : un seul bouton de fin (" + names.join(" | ") + ")");
      assert.equal(await run(p), null, what + " : exercice du tour clos");
    }
    const back = async (p, sel) => { await p.locator(sel + " button", { hasText: "Continuer" }).click(); await p.locator("#home-body .home-hero .go-next").waitFor(); return hero(p); };

    /* --- J’écris : son 1, raté (compté, pas gagné), puis réussi ; retour à l’accueil GS ; reprise après recharge --- */
    let p = await pupil(one("write"), { gs: gsProgress("Moi", () => false) });
    let u = await units(p, "write");
    assert.match(await hero(p), /Ma mission : j’écris[\s\S]*✏️ J’écris/);
    await go(p); await p.locator("#v-dictee").waitFor({ state: "visible" });
    assert.deepEqual(await p.evaluate(() => [__t.DS.run.sound.id, __t.gsRun().key]), [u[0].k, "gs:prenom:aa"]);
    await shot(p, "7-eleve-j-ecris");
    await p.evaluate(() => { __t.DS.run.failed = 9; __t.dicteeEnd(); });
    await endCard(p, "#dictee-body", "J’écris raté");
    let s = await prog(p);
    assert.equal(s.gs.carte.pass["gs:prenom:aa"], 1, "raté : compté dans le tour"); assert.ok(!(s.dictee.done || {})[u[0].k], "raté : le son n’est pas gagné"); assert.equal(s.coins, p.__c0, "raté : aucune pièce");
    assert.match(await back(p, "#dictee-body"), /Ma mission : j’écris/, "retour à l’accueil GS, encore un exercice à ce tour");
    /* recharge : le tour en cours est repris (sauvegarde relue par une nouvelle page) */
    const saved1 = await p.evaluate(() => { const d = __t.getData(), sid = __t.getSes().sid; return JSON.parse(JSON.stringify({ gs: d.gs[sid], dictee: d.dictee[sid] })); });
    await p.context().close();
    p = await pupil(one("write"), saved1);
    s = await prog(p); assert.equal(s.gs.carte.pass["gs:prenom:aa"], 1, "après recharge : 1 exercice sur 2 gardé");
    await go(p); await p.locator("#v-dictee").waitFor({ state: "visible" });
    assert.equal(await p.evaluate(() => __t.DS.run.sound.id), u[0].k, "le même son revient (pas réussi)");
    const passesNeed = await p.evaluate(() => __t.getData().dicteeCfg.passes);
    await p.evaluate(() => { __t.DS.run.failed = 0; __t.dicteeEnd(); });
    s = await prog(p);
    assert.equal(s.gs.carte.loop["gs:prenom:aa"], true, "2 exercices terminés : tour fait"); assert.equal((s.dictee.passes || {})[u[0].k], 1, "réussite rangée par le moteur de la dictée");
    assert.equal(!!(s.dictee.done || {})[u[0].k], passesNeed <= 1, "son écrit selon la règle habituelle de « J’écris »");
    assert.match(await home(p), /Ma mission : les lettres capitales/, "tour fait : les lettres, aucun blocage");
    await p.context().close();
    ok("élève « J’écris » : son propre, raté = compté sans réussite ni pièce, un seul « Continuer » vers l’accueil GS, reprise après recharge, tour de 2 puis les lettres");

    /* --- Je lis : lecture en un passage (celle de la mission), terminée = faite, à mesurer par l’enseignant --- */
    p = await pupil(one("read"), { gs: gsProgress("Moi", () => false), readOnce: { "voy:s": true } });
    u = await units(p, "read");
    assert.equal(u[0].done, true); const r1 = u.filter(x => !x.done)[0];
    await go(p); await p.locator("#v-lecture").waitFor({ state: "visible" });
    assert.deepEqual(await p.evaluate(() => [__t.S.sound + ":" + __t.S.kind, __t.gsRun().act]), [r1.k, "read"], "reprend à sa propre lecture, pas à la première");
    await p.locator("#btn-start").waitFor({ state: "visible" });
    await shot(p, "8-eleve-je-lis");
    await p.locator("#btn-start").evaluate(b => b.click());
    await p.waitForFunction(() => __t.S.phase === "running");
    await p.evaluate(() => { __t.finishSingleReading(42); });
    s = await prog(p);
    assert.equal(s.readOnce[r1.k], true); assert.equal(s.reviews, 1, "une fluence à mesurer est créée pour l’enseignant (comme au CP)"); assert.equal(s.results, 0, "aucun score inventé"); assert.equal(s.coins, p.__c0);
    assert.equal(s.gs.carte.pass["gs:prenom:aa"], 1);
    assert.equal(await p.locator("#rec-done").isVisible(), true);
    await p.locator("#btn-rec-back").click(); await p.locator("#home-body .home-hero .go-next").waitFor();
    assert.match(await hero(p), /Ma mission : je lis/, "retour à l’accueil GS");
    /* quitter une lecture avant la fin : rien n’est compté */
    await go(p); await p.locator("#v-lecture").waitFor({ state: "visible" });
    assert.equal((await run(p)).unit, (await units(p, "read")).filter(x => !x.done)[0].k, "la lecture suivante");
    await home(p);
    assert.equal(await run(p), null); s = await prog(p); assert.equal(s.gs.carte.pass["gs:prenom:aa"], 1, "lecture quittée : pas comptée");
    await p.context().close();
    ok("élève « Je lis » : lecture en un passage à son propre niveau, terminée = faite (fluence à mesurer, aucun score inventé), quittée = pas comptée, retour à l’accueil GS");

    /* --- J’écoute, Je comprends, Je décompose : vrais moteurs, vraies fins de série --- */
    p = await pupil(one("listen"), { gs: gsProgress("Moi", () => false) });
    u = await units(p, "listen");
    await go(p); await p.locator("#v-audition").waitFor({ state: "visible" });
    assert.equal(await p.evaluate(() => __t.LS.run.sound.id), u[0].k);
    const need = await p.evaluate(id => __t.listenNeed(id), u[0].k);
    await p.evaluate(() => { __t.LS.run.failed = 0; __t.listenEnd(); });
    await endCard(p, "#audition-body", "J’écoute");
    s = await prog(p);
    assert.equal(s.listen.passes[u[0].k], 1, "une série réussie = une étoile du son (règle de « J’écoute »)"); assert.equal(!!s.listen.done[u[0].k], need <= 1);
    assert.match(await back(p, "#audition-body"), /Ma mission : j’écoute/);
    await go(p); await p.locator("#v-audition").waitFor({ state: "visible" });
    assert.equal(await p.evaluate(() => __t.LS.run.sound.id), need > 1 ? u[0].k : u[1].k, "le même son tant qu’il n’est pas validé");
    await p.context().close();
    p = await pupil(one("compr"), { gs: gsProgress("Moi", () => false) });
    u = await units(p, "compr");
    await go(p); await p.locator("#v-compr").waitFor({ state: "visible" });
    assert.equal(await p.evaluate(() => __t.CP.run.sound.id), u[0].k);
    await p.evaluate(() => { __t.CP.run.failed = 0; __t.comprEnd(); });
    await endCard(p, "#compr-body", "Je comprends");
    s = await prog(p); assert.equal(s.compr.done[u[0].k], true); assert.equal(s.gs.carte.pass["gs:prenom:aa"], 1);
    assert.match(await back(p, "#compr-body"), /Ma mission : je comprends/);
    await go(p); await p.locator("#v-compr").waitFor({ state: "visible" });
    assert.equal(await p.evaluate(() => __t.CP.run.sound.id), u[1].k, "le son suivant");
    await p.context().close();
    p = await pupil(one("decomp"), { gs: gsProgress("Moi", () => false) });
    u = await units(p, "decomp");
    await go(p); await p.locator("#v-decomp").waitFor({ state: "visible" });
    await p.waitForFunction(() => !!__t.DC.run);
    assert.equal(await p.evaluate(() => __t.DC.run.sound.id), u[0].k);
    await p.evaluate(() => { __t.decompEnd(); });
    await endCard(p, "#decomp-body", "Je décompose", true); /* la roue de la première réussite (récompense habituelle du moteur) passe devant */
    s = await prog(p); assert.equal(s.decomp.done[u[0].k], true);
    assert.match(await home(p), /Ma mission : je décompose/);
    await p.context().close();
    ok("élève « J’écoute », « Je comprends », « Je décompose » : vrai exercice du son propre, réussite rangée par le moteur, un seul « Continuer », retour à l’accueil GS");

    /* --- J’apprends des mots : un bloc de six d’un imagier, joué à la main (découverte puis test) --- */
    p = await pupil(one("vocab"), { gs: gsProgress("Moi", () => false) }, { q: "&imagiers=2&fileclasse=1" });
    u = await units(p, "vocab");
    assert.equal(u.length, 2);
    await go(p); await p.locator("#v-vocabulaire").waitFor({ state: "visible" });
    for (let k = 0; k < 6; k++) await p.locator("#vocabulaire-body .go-next").click();
    for (let k = 0; k < 6; k++) { await p.locator('#vocabulaire-body .vocab-answer[data-answer="yes"]').click(); await p.locator("#vocabulaire-body .go-next").click(); }
    await shot(p, "9-eleve-imagier-fin");
    s = await prog(p);
    assert.equal(s.gs.carte.pass["gs:prenom:aa"], 1); assert.equal(s.remed.vocabCompleted[u[0].k], 1, "imagier de 6 mots : terminé après son bloc");
    assert.equal(s.assign, null, "aucun exercice donné n’est créé");
    await p.evaluate(() => { document.querySelectorAll(".wheel-overlay, #v-roue").forEach(() => {}); });
    const vh = await home(p);
    assert.match(vh, /Ma mission : j’apprends des mots/);
    await go(p); await p.locator("#v-vocabulaire").waitFor({ state: "visible" });
    assert.equal((await run(p)).unit, u[1].k, "l’imagier suivant de la progression");
    await p.context().close();
    ok("élève « J’apprends des mots » : un bloc de six joué à la main, imagier terminé, imagier suivant ; aucun exercice donné créé, la file de la classe n’est pas touchée");

    /* --- Tuiles des sons : paire 1, moins de 20 = pas gagnée ; 20 = gagnée ; ni partie de jeu ni record --- */
    p = await pupil(one("tuiles"), { gs: gsProgress("Moi", () => false) });
    await go(p); await p.locator("#v-jeu").waitFor({ state: "visible" });
    assert.deepEqual(await run(p).then(r => [r.act, r.unit]), ["tuiles", "b_d"]);
    const cr0 = await p.evaluate(() => __t.credits(__t.getSes().sid));
    await p.evaluate(() => { __t.tilesRemedEnd(__t.getSes().sid, null, false, "12 bonnes tuiles."); });
    await endCard(p, ".game-result", "Tuiles ratées");
    s = await prog(p); assert.ok(!(s.gs.carte.did || {}).tuiles, "moins de 20 : paire pas gagnée"); assert.equal(s.gs.carte.pass["gs:prenom:aa"], 1);
    await p.locator(".game-result button").click(); await p.locator("#home-body .home-hero .go-next").waitFor();
    await go(p); await p.locator("#v-jeu").waitFor({ state: "visible" });
    assert.equal((await run(p)).unit, "b_d", "la même paire revient");
    await p.evaluate(() => { __t.tilesRemedEnd(__t.getSes().sid, null, true, "20 bonnes tuiles."); });
    s = await prog(p); assert.ok(s.gs.carte.did.tuiles.b_d > 0, "20 bonnes tuiles : paire gagnée"); assert.equal(s.gs.carte.loop["gs:prenom:aa"], true);
    assert.equal(await p.evaluate(() => __t.credits(__t.getSes().sid)), cr0, "aucune partie de jeu dépensée"); assert.equal(s.coins, p.__c0, "aucune pièce");
    await p.locator(".game-result button").click(); await p.locator("#home-body .home-hero .go-next").waitFor();
    assert.match(await hero(p), /Ma mission : les lettres capitales/);
    await p.context().close();
    ok("élève « Tuiles des sons » : paire propre, moins de 20 = comptée sans réussite, 20 = paire gagnée ; ni partie dépensée, ni pièce, retour à l’accueil GS");

    /* --- Je révise (25/12/2026, ancien « Je révise mes lettres ») : rien à réviser = sautée ; des lettres travaillées = série adaptée, rien de validé ni de retiré.
       Détail des règles et des écrans : tools/test_gs_revise_moteur.js et tools/test_gs_revise.js --- */
    p = await pupil(one("lettres"), { gs: gsProgress("Moi", () => false) });
    assert.match(await hero(p), /Ma mission : les lettres capitales/, "aucune lettre travaillée : la révision est sautée, les lettres arrivent");
    await p.context().close();
    const revIns = [{ id: "aa", act: "lettres", at: "prenom", after: "cap", rep: 1 }];
    p = await pupil(revIns, { gs: gsProgress("Moi", x => x.comp === "cap" && x.step.groupId === "prenom") });
    assert.match(await hero(p), /Ma mission : je révise/);
    const lec0 = await p.evaluate(() => JSON.stringify(__t.getData().gs[__t.getSes().sid].lecture));
    await go(p); await p.locator("#v-gs").waitFor({ state: "visible" });
    const rr = await p.evaluate(() => { const R = ZooGS._run(); return { free: R.free, carte: R.carte, revise: R.revise, n: R.qs.length }; });
    assert.deepEqual([rr.free, rr.carte, rr.revise, rr.n], [true, "gs:prenom:aa", true, 6], "3 lettres travaillées : série adaptée de 6 questions");
    await p.evaluate(() => { const R = ZooGS._run(); R.good = R.qs.length; R.n = R.qs.length; R.res = R.qs.map(() => true); ZooGS._end(); });
    const lnames = await p.locator("#gs-body button").evaluateAll(a => a.map(b => b.textContent.trim()));
    assert.deepEqual(lnames, ["Continuer ➜"]);
    s = await prog(p);
    assert.equal(s.gs.rev.runs.length, 1, "la révision est rangée à part"); assert.equal(s.gs.carte.loop["gs:prenom:aa"], true); assert.equal(s.wheels, 1, "série réussie : une roue, comme les autres activités GS"); assert.equal(s.coins, p.__c0, "aucune pièce");
    assert.equal(await p.evaluate(() => JSON.stringify(__t.getData().gs[__t.getSes().sid].lecture)), lec0, "le parcours des lettres n’est pas modifié");
    assert.doesNotMatch(await home(p), /je révise/, "révision faite : la suite du parcours");
    await p.context().close();
    ok("élève « Je révise » : sautée sans lettre travaillée ; sinon série adaptée, révision rangée à part, parcours des lettres intact, une roue, aucune pièce");

    /* --- Maths : aller au Zoo de Calcul, une série, retour à l’accueil GS ; sans accès = sautée --- */
    p = await pupil(one("maths"), { gs: gsProgress("Moi", () => false) });
    assert.match(await hero(p), /Ma mission : les lettres capitales/, "sans accès au Zoo de Calcul : l’activité est sautée, jamais de bouton inopérant");
    await p.context().close();
    p = await pupil(one("maths"), { gs: gsProgress("Moi", () => false) }, { calc: true });
    assert.match(await hero(p), /Ma mission : maths[\s\S]*➕ Maths/);
    await shot(p, "10-eleve-maths-accueil");
    let navTo = null;
    await p.route("**/labo-calcul.html", r => { navTo = r.request().url(); r.fulfill({ status: 200, contentType: "text/html", body: "<html><body>maths</body></html>" }); });
    const sidZ = await p.evaluate(() => __t.getSes().sid);
    await go(p);
    await p.waitForFunction(() => document.body.textContent === "maths");
    assert.match(navTo, /labo-calcul\.html$/);
    const flag = await p.evaluate(() => JSON.parse(sessionStorage.getItem("zoo_gs_maths")));
    assert.deepEqual([flag.sid, flag.key], [sidZ, "gs:prenom:aa"]);
    await p.context().close();
    /* côté Zoo de Calcul : bandeau de retour, une série de la vraie mission, puis retour automatique vers le Zoo de Lecture */
    {
      const c = await page({ viewport: { width: 1024, height: 768 }, hasTouch: true }, CALC_INIT);
      let backTo = null;
      await c.route(/\/zoo-(connecte|test)\.html/, r => { backTo = r.request().url(); r.fulfill({ status: 200, contentType: "text/html", body: "<html><body>lecture</body></html>" }); });
      await c.goto(url + "labo-calcul-test.html"); await sleep(1000);
      await c.locator("#gsb-back").waitFor();
      assert.match(await c.locator(".gsb-bar").innerText(), /Fais ta mission de maths[\s\S]*Retour à mes lettres/);
      await shot(c, "11-maths-bandeau-retour");
      await c.click("#view .home-next"); await sleep(500);
      for (let k = 0; k < 80; k++) {
        const stt = await c.evaluate(() => { const R = window.__R, bs = [].slice.call(document.querySelectorAll("#view .choice")); if (!bs.length || !R || !R.qs[R.i]) return "fin"; const a = String(R.qs[R.i].answer), g = bs.filter(x => x.textContent === a && !x.disabled)[0]; if (g) { g.click(); return "juste"; } return "attente"; });
        await sleep(stt === "fin" ? 250 : 90);
        if (stt === "fin" && k > 3 && !(await c.evaluate(() => /Je range ton résultat/.test(document.getElementById("view").innerText)))) break;
      }
      await sleep(500);
      const lv = await c.evaluate(() => Object.keys(__lab.me.levels).length);
      assert.ok(lv >= 1, "la série de maths est rangée par le serveur du calcul, comme d’habitude");
      /* le bilan, l’éclosion, la roue : comme d’habitude ; dès que l’accueil du calcul revient, retour au Zoo de Lecture */
      for (let k = 0; k < 12 && !backTo; k++) { await c.evaluate(() => { const b = document.querySelector(".evo .evo-acts .go-next") || document.querySelector(".evo .evo-stage") || document.querySelector("#view .go-next") || document.querySelector("#view .primary"); if (b) b.click(); }); await sleep(450); }
      assert.match(String(backTo), /zoo-(connecte|test)\.html$/, "retour automatique vers le Zoo de Lecture après la série");
      const f2 = await c.evaluate(() => JSON.parse(sessionStorage.getItem("zoo_gs_maths")));
      assert.equal(f2.done, 1); assert.equal(f2.key, "gs:prenom:aa");
      await c.context().close();
      /* « Retour à mes lettres » sans jouer : rien n’est compté */
      const c2 = await page({ viewport: { width: 375, height: 667 }, hasTouch: true }, CALC_INIT);
      let b2 = null; await c2.route(/\/zoo-(connecte|test)\.html/, r => { b2 = r.request().url(); r.fulfill({ status: 200, contentType: "text/html", body: "<html><body>lecture</body></html>" }); });
      await c2.goto(url + "labo-calcul-test.html"); await c2.locator("#gsb-back").waitFor();
      assert.ok(await c2.evaluate(() => document.documentElement.scrollWidth) <= 376, "bandeau de retour sans défilement horizontal au téléphone");
      await c2.locator("#gsb-back").tap(); await c2.waitForFunction(() => document.body.textContent === "lecture");
      assert.equal((await c2.evaluate(() => JSON.parse(sessionStorage.getItem("zoo_gs_maths")))).done, 0);
      await c2.context().close();
      /* hors classe ou rien à jouer : retour immédiat, noté « rien à jouer » */
      const c3 = await page({ viewport: { width: 1024, height: 768 } }, CALC_INIT);
      let b3 = null; await c3.route(/\/zoo-(connecte|test)\.html/, r => { b3 = r.request().url(); r.fulfill({ status: 200, contentType: "text/html", body: "<html><body>lecture</body></html>" }); });
      await c3.goto(url + "labo-calcul-test.html?maison=1"); await c3.waitForFunction(() => document.body.textContent === "lecture");
      assert.equal((await c3.evaluate(() => JSON.parse(sessionStorage.getItem("zoo_gs_maths")))).none, 1, "Mode Maison / hors classe : aucun impact, retour immédiat");
      await c3.context().close();
    }
    /* retour dans le Zoo de Lecture : la série terminée compte dans le tour ; « rien à jouer » = sautée pour aujourd’hui ; rien = rien */
    p = await pupil(one("maths"), { gs: gsProgress("Moi", () => false) }, { calc: true, flag: { sid: "s-moi", key: "gs:prenom:aa", ts: Date.now(), done: 1, none: 0 } });
    s = await prog(p); assert.equal(s.gs.carte.pass["gs:prenom:aa"], 1, "retour des maths : 1 exercice sur 2 compté");
    assert.match(await hero(p), /Ma mission : maths/); assert.equal(await p.evaluate(() => sessionStorage.getItem("zoo_gs_maths")), null);
    await p.context().close();
    p = await pupil(one("maths"), { gs: gsProgress("Moi", () => false) }, { calc: true, flag: { sid: "s-moi", key: "gs:prenom:aa", ts: Date.now(), done: 0, none: 1 } });
    assert.match(await hero(p), /Ma mission : les lettres capitales/, "rien à jouer en maths : l’activité est sautée aujourd’hui, le parcours continue");
    s = await prog(p); assert.match(s.gs.carte.mnone, /^\d{4}-\d\d-\d\d$/); assert.ok(!s.gs.carte.pass && !Object.keys(s.gs.carte.loop).length, "rien n’est compté");
    await p.context().close();
    p = await pupil(one("maths"), { gs: gsProgress("Moi", () => false) }, { calc: true, flag: { sid: "s-moi", key: "gs:prenom:aa", ts: Date.now(), done: 0, none: 0 } });
    s = await prog(p); assert.ok(!s.gs.carte, "retour sans série : rien n’est compté"); assert.match(await hero(p), /Ma mission : maths/);
    await p.context().close();
    ok("élève « Maths » : sans accès = sautée ; aller au Zoo de Calcul, vraie série de la mission, retour automatique à l’accueil GS, série comptée ; retour sans jouer = rien ; rien à jouer ou hors classe = sautée");

    /* --- plusieurs familles avec les activités déjà en ligne : ordre de la boucle, placement, pas de régression --- */
    const mix = [{ id: "ph", act: "phono", at: "prenom", after: "", rep: 1 }, { id: "wr", act: "write", at: "prenom", after: "", rep: 1 }, { id: "rd", act: "read", at: "prenom", after: "cap", rep: 1 }];
    p = await pupil(mix, { gs: gsProgress("Moi", () => false) });
    const wu = await units(p, "write");
    assert.match(await hero(p), /Ma mission : j’entends/, "l’activité déjà en ligne garde sa place");
    await go(p); await p.locator("#v-phono").waitFor({ state: "visible" });
    await p.evaluate(() => { const R = __t.PH.run; R.failed = 0; R.n = R.items.length; __t.phonoEnd(); });
    assert.match(await home(p), /Ma mission : j’écris/);
    await p.context().close();
    p = await pupil(mix, { gs: gsProgress("Moi", () => false) }, { place: { acts: { write: { k: wu[6].k, ts: 99 } } } });
    assert.match(await hero(p), /Ma mission : j’entends/);
    await p.evaluate(() => { __t.getData().gs[__t.getSes().sid].carte = { loop: { "gs:prenom:ph": true } }; });
    await home(p); await go(p); await p.locator("#v-dictee").waitFor({ state: "visible" });
    assert.equal(await p.evaluate(() => __t.DS.run.sound.id), wu[6].k, "placement de l’enseignant : « J’écris » reprend au son choisi");
    s = await prog(p); assert.equal(s.gs.place.acts.write.k, wu[6].k, "placement reçu et gardé"); assert.ok(!(s.dictee.done || {})[wu[0].k], "les sons d’avant ne sont pas validés à sa place");
    await p.context().close();
    ok("élève : familles et activités déjà en ligne mêlées dans l’ordre de la boucle ; placement manuel d’une famille appliqué sans rien valider");

    /* --- GS terminé : « À poursuivre » propose les progressions propres, jamais les maths ni la révision --- */
    p = await pupil([{ id: "m1", act: "maths", at: "prenom", after: "", rep: 1 }, { id: "w1", act: "write", at: "prenom", after: "", rep: 1 }, { id: "l1", act: "lettres", at: "prenom", after: "", rep: 1 }], { gs: gsProgress("Moi", () => true) }, { calc: true });
    const endH = await hero(p);
    assert.match(endH, /j’écris|J’écris/); assert.doesNotMatch(endH, /Maths|révise/);
    await p.context().close();
    ok("élève, parcours GS terminé : « À poursuivre » = J’écris ; ni maths ni révision des lettres (pas de fin propre)");

    /* --- tablette et ancien iPad SIMULÉS (aucun appareil réel) --- */
    p = await pupil(one("write"), { gs: gsProgress("Moi", () => false) }, { ctx: { viewport: { width: 1024, height: 768 }, hasTouch: true } });
    await go(p); await p.locator("#v-dictee").waitFor({ state: "visible" });
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth) <= 1025);
    await shot(p, "12-tablette-j-ecris");
    await p.context().close();
    p = await pupil(one("tuiles"), { gs: gsProgress("Moi", () => false) }, { ctx: { viewport: { width: 768, height: 1024 }, hasTouch: true }, old: true });
    assert.equal(await p.evaluate(() => typeof window.PointerEvent), "undefined");
    await p.locator("#home-body .home-hero .go-next").tap(); await p.locator("#v-jeu").waitFor({ state: "visible" });
    assert.equal((await run(p)).act, "tuiles");
    await p.context().close();
    const acorn = (() => { try { return require("acorn"); } catch (e) { try { return require("/opt/node-tools/node_modules/acorn"); } catch (e2) { return null; } } })();
    if (acorn) {
      const root = path.join(__dirname, "..");
      ["gs-carte.js", "progressions.js"].forEach(f => acorn.parse(fs.readFileSync(path.join(root, f), "utf8"), { ecmaVersion: 5 }));
      ["gs-lecture.js", "exo-data.js", "calcul/gs-calcul.js", "labo-switch.js"].forEach(f => acorn.parse(fs.readFileSync(path.join(root, f), "utf8"), { ecmaVersion: 2018 }));
      ["zoo-connecte.html", "labo-calcul.html"].forEach(f => { const h = fs.readFileSync(path.join(root, f), "utf8"), re = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g; let m; while ((m = re.exec(h))) { if (m[1].trim() && !/type="application\/ld\+json"/.test(m[0])) acorn.parse(m[1], { ecmaVersion: 2018 }); } });
      ok("tablette 1024 × 768 et ancien iPad simulés (sans PointerEvent) ; scripts élèves lisibles par Safari 12 (acorn ES2018), modules partagés en ES5");
    } else { console.log("--  acorn absent : lecture Safari 12 non vérifiée"); ok("tablette 1024 × 768 et ancien iPad simulés (sans PointerEvent)"); }

    assert.deepEqual(errors, [], "aucune erreur de page : " + errors.join(" | "));
    console.log("\n" + n + " contrôles réussis (parcours GS : familles raccordées)");
  } finally { if (browser) await browser.close(); srv.kill(); }
})().catch(e => { console.error(e); process.exit(1); });
