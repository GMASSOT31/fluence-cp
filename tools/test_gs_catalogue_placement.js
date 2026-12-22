/* Parcours GS à la carte, lot « catalogue, quantité, placement » (18/12/2026) : règles pures (gs-carte.js), puis vrais écrans
   enseignant (Ma classe › fiche GS › Son parcours) et élève (Ma mission) sur les faux serveurs. Profils fictifs seulement, rien n’est envoyé.
   Avant : python3 tools/build_test_pages.py     Lancer : node tools/test_gs_catalogue_placement.js     (captures : CAPTURES=dossier) */
const assert = require("node:assert/strict");
const path = require("node:path"), fs = require("node:fs");
const { spawn } = require("node:child_process");
const D = require("../gs-data").ZooGSData, K = require("../gs-carte").ZooGSCarte;
const port = 8823, url = "http://127.0.0.1:" + port + "/", SHOTS = process.env.CAPTURES || null;
let n = 0;
function ok(name) { n++; console.log("OK  " + name); }

/* ---------- 1. règles pures ---------- */
const cfg = D.config(null);
function items(name) { return D.path(cfg, name, null, null); }
function stWith(name, keep) { const st = D.lecState(null); items(name).forEach(x => { if (keep(x)) st[x.comp].val[x.step.key] = 7; }); return st; }
function lecture(st) { const o = {}; Object.keys(st).forEach(c => { o[c] = { val: st[c].val }; }); return o; }
const levels = k => Array.from({ length: k }, (_, i) => ({ k: "p" + (i + 1), name: "Palier fictif " + (i + 1) }));
const fakeExo = { XACTS: { debut: { levels: levels(40) }, fin: { levels: levels(3) } }, xaRule: () => ({ n: 6, err: 1 }) };
const fakeInfer = { PER: 3, ITEMS: Array.from({ length: 120 }, (_, i) => ({ id: "h" + i })), serie: i => [0, 1, 2].map(j => "h" + (i * 3 + j)) };
const fakeDuctus = { letters: () => "abcdefghijklmnopqrstuvwxyz".split("").concat(["é", "è"]), has: ch => /^[a-zéè]$/.test(ch) };
const SOUNDS = Array.from({ length: 40 }, (_, i) => ({ id: "s" + (i + 1), label: "son " + (i + 1) }));
const E = { exo: fakeExo, infer: fakeInfer, ductus: fakeDuctus, sounds: SOUNDS };
const ids = K.groupsOf(items("Alya")).map(g => g.id);
{
  const c = K.clean({ students: { a: [{ id: "x1", act: "phono", at: "g1", after: "", rep: 1, n: 2 }, { id: "x2", act: "infer", at: "g1", n: 9 }, { id: "x3", act: "ductus", at: "g1", mode: "etape", n: 3 }, { id: "x4", act: "ductus", at: "g1", mode: "complet", n: 4 }, { id: "x5", act: "inconnue", at: "g1" }] } });
  assert.deepEqual(c.students.a, [{ id: "x1", act: "phono", at: "g1", after: "", rep: 1, n: 2 }, { id: "x2", act: "infer", at: "g1", after: "", rep: 0 }, { id: "x3", act: "ductus", at: "g1", after: "", rep: 0, mode: "etape" }, { id: "x4", act: "ductus", at: "g1", after: "", rep: 0, mode: "complet", n: 4 }]);
  /* depuis le lot « familles raccordées » (tools/test_gs_familles.js) : plus d’exclusion en bloc, un inventaire par famille */
  assert.equal(K.OFF.length, 0); assert.ok(K.FAMILIES.length === 9 && K.FAMILIES.every(f => f.in.length && f.in.every(a => K.ACTS.indexOf(a) >= 0) && f.out.every(o => o.why.length > 20)), "chaque entrée restante a sa raison");
  const pc = K.placeClean({ students: { a: { path: { at: "g2", ts: 5 }, acts: { debut: { k: "p3", ts: 6 }, tiles: { k: "x", ts: 1 }, fin: { k: "<script>", ts: 1 } } }, b: { path: { at: "nulle", ts: 5 } } } });
  assert.deepEqual(pc, { students: { a: { path: { at: "g2", ts: 5 }, acts: { debut: { k: "p3", ts: 6 } } } } });
  ok("réglages nettoyés : quantité de 2 à 4 (pas pour « lettres de l’étape »), activité non branchée refusée, placement invalide écarté ; catalogue des exceptions motivé");
}
{
  /* « deux activités de phono et une inférence » à chaque étape */
  const its = items("Alya"), ins = [{ id: "ph", act: "phono", at: "prenom", after: "", rep: 1, n: 2 }, { id: "in", act: "infer", at: "prenom", after: "", rep: 1 }];
  const done12 = {}; SOUNDS.slice(0, 12).forEach(s => { done12[s.id] = true; });
  let P = { phono: { done: done12, passes: {} }, carte: {} };
  let R = K.route(its, D.lecState(null), ins, P, {}, E), x = R.seq[R.cur];
  assert.equal(x.ins.act, "phono"); assert.equal(x.s.pal.next, 12, "phonologie 12 sur 40 → son 13"); assert.equal(x.s.count, 0); assert.equal(x.s.need, 2);
  P = { phono: { done: Object.assign({ s13: true }, done12), passes: {} }, carte: { loop: {}, pass: { "gs:prenom:ph": 1 } } };
  x = (R = K.route(its, D.lecState(null), ins, P, {}, E)).seq[R.cur];
  assert.equal(x.ins.act, "phono", "tour pas fini : encore « J’entends »"); assert.equal(x.s.count, 1); assert.equal(x.s.pal.next, 13);
  P.carte = { loop: { "gs:prenom:ph": true } };
  x = (R = K.route(its, D.lecState(null), ins, P, {}, E)).seq[R.cur];
  assert.equal(x.ins.act, "infer", "tour de phono fait : l’inférence"); assert.equal(x.s.need, 1);
  P.infer = { res: {}, loop: { "gs:prenom:in": true } };
  x = (R = K.route(its, D.lecState(null), ins, P, {}, E)).seq[R.cur];
  assert.equal(x.t, "item", "puis les lettres");
  /* il reste moins d’unités que la quantité : le tour demande ce qui reste, jamais plus (aucun verrou au dernier tour) */
  const all39 = {}; SOUNDS.slice(0, 39).forEach(s => { all39[s.id] = true; });
  x = (R = K.route(its, D.lecState(null), ins, { phono: { done: all39, passes: {} }, carte: {} }, {}, E)).seq[R.cur];
  assert.equal(x.s.need, 1, "un seul son restant : un seul exercice demandé");
  const all40 = {}; SOUNDS.forEach(s => { all40[s.id] = true; });
  R = K.route(its, D.lecState(null), ins, { phono: { done: all40, passes: {} }, carte: {} }, {}, E);
  assert.equal(R.seq[R.cur].ins.act, "infer", "activité terminée : sautée, la suite arrive");
  ok("quantité par tour : 2 « J’entends » (son 13 puis 14) puis 1 « J’infère », reprise en cours de tour, moins s’il reste moins, activité finie sautée");
}
{
  /* placement en avant : étape 3 ; rien n’est validé à sa place */
  const its = items("Alya"), st = stWith("Alya", x => x.comp === "cap" && x.step.groupId === "prenom"), before = JSON.stringify(st);
  const RP = K.resolve({ path: { at: ids[2], ts: 10 } }, null, its, st, {}, {}, E);
  assert.deepEqual(RP.path.redo, {}, "rien à refaire");
  const R = K.route(its, st, [], {}, {}, E, RP);
  assert.equal(R.gid, ids[2]); assert.equal(R.seq[R.cur].item.step.groupId, ids[2]);
  assert.ok(R.groups[0].skip && R.groups[1].skip && !R.groups[2].skip);
  assert.equal(R.groups[1].done, 0, "étape sautée : toujours 0 validée");
  const V = K.pathView(its, st, RP.path);
  assert.ok(V.items.every(x => ids.indexOf(x.step.groupId) >= 2)); assert.equal(D.pathCurrent(V.st, V.items), 0);
  assert.equal(JSON.stringify(st), before, "l’historique n’est pas modifié");
  ok("placement en avant : mission à l’étape choisie, étapes d’avant sautées, ni validées ni effacées");
}
{
  /* placement en arrière : tout validé jusqu’à l’étape 4, retour à l’étape 2 */
  const its = items("Alya"), st = stWith("Alya", x => ids.indexOf(x.step.groupId) <= 3), before = JSON.stringify(st);
  const tp = { path: { at: ids[1], ts: 20 } };
  let S = K.sync(tp, null, its, st, {}, {}, E);
  assert.ok(S.changed);
  const nRedo = Object.keys(S.place.path.redo).reduce((a, c) => a + S.place.path.redo[c].length, 0);
  assert.equal(nRedo, its.filter(x => { const i = ids.indexOf(x.step.groupId); return i >= 1 && i <= 3; }).length, "à refaire : tout ce qui est validé à partir de l’étape 2");
  let RP = K.resolve(tp, S.place, its, st, {}, {}, E), R = K.route(its, st, [], {}, {}, E, RP);
  assert.equal(R.gid, ids[1], "mission à l’étape 2");
  assert.equal(R.groups[1].done, R.groups[1].total, "l’historique garde les validations");
  /* une série jouée sur la vue : règle habituelle (2 séries réussies), puis l’étape sort de la liste ; la date de validation d’origine reste */
  const V = K.pathView(its, st, RP.path), cur = V.items[D.pathCurrent(V.st, V.items)], comp = cur.comp, list = V.items.filter(x => x.comp === comp).map(x => x.step);
  let res = D.record(V.st[comp], list, cfg, comp, 10, 10, false, 999);
  assert.equal(res.validated, false); K.pathCommit(st, V.st, comp, S.place.path);
  const V2 = K.pathView(its, st, K.resolve(tp, S.place, its, st, {}, {}, E).path);
  res = D.record(V2.st[comp], list, cfg, comp, 10, 10, false, 999);
  assert.equal(res.validated, true);
  assert.equal(K.pathCommit(st, V2.st, comp, S.place.path), true, "revalidée : sortie de la liste");
  assert.equal(st[comp].val[cur.step.key], 7, "validation d’origine gardée (date d’origine)");
  assert.equal((S.place.path.redo[comp] || []).indexOf(cur.step.key), -1);
  const st0 = JSON.parse(before); Object.keys(st0).forEach(c => assert.deepEqual(Object.keys(st[c].val).sort(), Object.keys(st0[c].val).sort(), "aucune validation retirée"));
  /* la liste gardée par l’élève fait foi ; elle n’est jamais effacée par l’absence de réglage, seulement remplacée par un placement plus récent */
  RP = K.resolve(tp, S.place, its, st, {}, {}, E);
  assert.equal(Object.keys(RP.path.redo).reduce((a, c) => a + RP.path.redo[c].length, 0), nRedo - 1);
  assert.equal(K.sync(null, S.place, its, st, {}, {}, E).changed, false);
  assert.ok(K.sync({ path: { at: ids[1], ts: 21 } }, S.place, its, st, {}, {}, E).changed, "nouveau placement : liste refaite");
  ok("placement en arrière : étapes validées « à refaire » avec la règle habituelle, historique intact, liste tenue côté élève");
}
{
  /* placement dans une activité : en arrière (unités déjà faites rejouées), en avant (unités sautées, non validées) */
  const P = { xact: { debut: { lv: { p1: 1, p2: 1 }, loop: {} } } };
  assert.deepEqual(K.unitRedo("debut", "p1", P, {}, E), ["p1", "p2"]);
  let pal = K.paliers("debut", P, {}, E, { k: "p1", redo: ["p1", "p2"] });
  assert.equal(pal.next, 0); assert.equal(pal.done, 2, "historique : 2 paliers gagnés"); assert.ok(pal.list[0].redo);
  const ack = { acts: { debut: { k: "p1", ts: 1, redo: ["p1", "p2"] } } };
  assert.equal(K.unitCommit(ack, "debut", "p1"), true);
  pal = K.paliers("debut", P, {}, E, ack.acts.debut);
  assert.equal(pal.next, 1, "p1 rejoué : on passe à p2");
  pal = K.paliers("debut", P, {}, E, { k: "p10", redo: [] });
  assert.equal(pal.next, 9); assert.ok(pal.list[5].skip && !pal.list[5].done, "paliers sautés : non faits"); assert.equal(pal.done, 2);
  /* J’infère : série 13 imposée sans avoir écouté les 12 premières */
  pal = K.paliers("infer", { infer: { res: {} } }, {}, E, { k: "s13", redo: [] });
  assert.equal(pal.next, 12); assert.equal(pal.done, 0);
  /* placement sur une unité qui n’existe plus : ignoré */
  assert.deepEqual(K.resolve({ acts: { debut: { k: "zz", ts: 1 } } }, null, [], {}, P, {}, E).acts, {});
  assert.equal(K.paliers("debut", P, {}, E, null).next, 2, "sans placement : comme avant");
  ok("placement dans une activité : reprise à l’unité choisie, en arrière (rejouées) ou en avant (sautées), réussites d’origine gardées");
}

/* ---------- 2. navigateur ---------- */
const ANS = {}; "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").forEach(L => { ANS[L] = 0; });
function gsProgress(name, keep, extra) { return Object.assign({ diagnostic: { done: true, answers: ANS }, rituel: { lecture: 1 }, lecture: lecture(stWith(name, keep)), series: [{ id: "f1", c: "cap", k: "x", ok: true, t: 1 }] }, extra || {}); }
(async () => {
  const { chromium } = require("playwright");
  const srv = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")], { stdio: "ignore" });
  let browser;
  try {
    await new Promise(r => setTimeout(r, 600));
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
    const TEACH = { gs: ["p4", "p5"], progress: {
      p4: { gs: gsProgress("Alya", x => x.comp === "cap" && x.step.groupId === "prenom") },
      p5: { gs: gsProgress("Karim", x => ids.indexOf(x.step.groupId) <= 2), xact: { debut: { lv: { long: 1, bref: 1 }, loop: {}, tries: 3 }, fin: { lv: {}, loop: {}, tries: 0 } } } } };
    const teacherInit = v => { window.speechSynthesis = undefined; window.__carteFixture = v; };
    async function teacher(opts) {
      const p = await page(opts, teacherInit, TEACH);
      await p.goto(url + "enseignants-test.html?teacher=1&pedago=1&gs=1");
      await p.locator(".teacher-nav [data-tab=pedagogie]").evaluate(el => el.click());
      await p.locator(".pb-kid").first().waitFor();
      return p;
    }
    async function editOn(p) { const m = p.locator('.gsx [data-pv="edit"][aria-expanded="false"]'); if (await m.count()) await m.click(); }
    async function kid(p, name) { if (await p.locator(".pb-fback").count()) await p.locator(".pb-fback").click(); await p.locator(".pb-kid", { hasText: name }).first().click(); await p.locator(".pb-c1reg").waitFor(); await editOn(p); }
    const settings = p => p.evaluate(() => JSON.parse(JSON.stringify(window.__auth.zooSettings.settings)));
    const saved = (p, f) => p.waitForFunction(f);

    /* --- enseignant : catalogue, quantité --- */
    const t = await teacher({ viewport: { width: 1280, height: 900 } });
    const before = await settings(t);
    await kid(t, "Alya");
    await t.locator(".gsx").waitFor();
    await t.locator('.gsx-add[data-pos="2"]').click();
    await t.locator(".gsx-ed").waitFor();
    assert.deepEqual(await t.locator(".gsx-acts [data-act]").evaluateAll(a => a.map(x => x.getAttribute("data-act"))), K.ACTS, "menu = les activités branchées");
    assert.equal(await t.locator('.gsx-acts [data-act="phono"]').isDisabled(), false);
    assert.match(await t.locator('.gsx-acts [data-act="phono"]').innerText(), /J’entends[\s\S]*son 1 sur \d+/);
    const off = t.locator(".gsx-off");
    assert.match(await off.locator("summary").innerText(), /famille par famille \(\d+ entrées restantes\)/);
    await off.locator("summary").click();
    assert.equal(await off.locator("li[data-fam]").count(), K.FAMILIES.length);
    assert.match(await off.locator('li[data-fam="read"]').innerText(), /Reste : /);
    assert.match(await off.locator('li[data-fam="maths"]').innerText(), /Zoo de Calcul/);
    assert.equal(await off.locator("button").count(), 0, "aucun bouton inopérant pour les activités non branchées");
    ok("catalogue : « J’entends » s’ajoute aux 4 activités ; les 9 autres familles du Zoo sont listées avec leur raison, sans bouton");
    await t.locator('.gsx-acts [data-act="phono"]').click();
    await t.locator(".gsx-pv").waitFor();
    await t.locator('.gsx-radio input[name^="gsxr"][value="1"]').check();
    await t.locator(".gsx-qtyed select").selectOption("2");
    const pv = await t.locator(".gsx-pv").innerText();
    assert.match(pv, /J’entends un son dans un mot \(sons du CP\) \(nouveau\) · son 1 sur \d+/); assert.match(pv, /2 exercices à ce tour/);
    assert.deepEqual(await settings(t), before, "rien n’est enregistré avant « Enregistrer »");
    await shot(t, "1-catalogue-quantite", ".pb-c1main");
    await t.getByRole("button", { name: /Enregistrer pour Alya/ }).click();
    await saved(t, () => { const s = window.__auth.zooSettings.settings.paths; return s && s.gs && s.gs.inserts && s.gs.inserts.students.p4; });
    let st = await settings(t), ins = st.paths.gs.inserts.students.p4;
    assert.deepEqual(Object.assign({}, ins[0], { id: "?" }), { id: "?", act: "phono", at: "prenom", after: "capscript", rep: 1, n: 2 });
    /* une inférence juste après, puis la quantité de « J’entends » changée sur sa carte (3, puis retour à 2) */
    await t.locator('.gsx-add[data-pos="3"]').click();
    await t.locator('.gsx-acts [data-act="infer"]').click();
    await t.locator('.gsx-radio input[name^="gsxr"][value="1"]').check();
    await t.getByRole("button", { name: /Enregistrer pour Alya/ }).click();
    await saved(t, () => window.__auth.zooSettings.settings.paths.gs.inserts.students.p4.length === 2);
    const qsel = t.locator('.gsx-node.ins[data-ins="' + ins[0].id + '"] .gsx-qty select');
    await qsel.selectOption("3");
    await saved(t, () => window.__auth.zooSettings.settings.paths.gs.inserts.students.p4[0].n === 3);
    await t.locator('.gsx-node.ins[data-ins="' + ins[0].id + '"] .gsx-qty select').selectOption("2");
    await saved(t, () => window.__auth.zooSettings.settings.paths.gs.inserts.students.p4[0].n === 2);
    st = await settings(t); ins = st.paths.gs.inserts.students.p4;
    assert.deepEqual(ins.map(x => [x.act, x.n || 1, x.after]), [["phono", 2, "capscript"], ["infer", 1, "capscript"]]);
    assert.deepEqual(Object.keys(st.paths.gs.inserts.students), ["p4"], "aucun autre élève touché");
    assert.deepEqual(st.assign, before.assign); assert.deepEqual(st.tracks, before.tracks);
    assert.match(await t.locator('.gsx-auto[data-auto="phono"]').innerText(), /J’entends[\s\S]*0 sur \d+ sons/);
    ok("quantité : « 2 exercices de J’entends puis 1 J’infère » à chaque étape, réglée à l’insertion et modifiable sur la carte, pour Alya seulement");

    /* --- enseignant : placement manuel sur le parcours des lettres (en avant), sans diagnostic --- */
    await t.locator(".gsx .pb-cpath .pb-cs").nth(2).click();
    await t.locator(".gsx-placebtn").click();
    const cf = await t.locator(".gsx-placecf").innerText();
    assert.match(cf, /Avancer à l’étape 3/); assert.match(cf, /ne sont pas validées à sa place/); assert.match(cf, /Aucun diagnostic/);
    assert.equal((await settings(t)).paths.gs.place, undefined, "rien avant la confirmation");
    await t.locator(".gsx-placeok").click();
    await saved(t, () => { const g = window.__auth.zooSettings.settings.paths.gs; return g.place && g.place.students.p4 && g.place.students.p4.path; });
    st = await settings(t);
    assert.equal(st.paths.gs.place.students.p4.path.at, ids[2]);
    assert.deepEqual(Object.keys(st.paths.gs.place.students), ["p4"]);
    assert.match(await t.locator(".gsx-placed").first().innerText(), /Placé par vous à l’étape 3/);
    assert.deepEqual(await t.locator(".gsx .pb-cpath .pb-cs").evaluateAll(a => a.slice(0, 3).map(x => x.className.replace(/pb-cs| sel| exp/g, "").trim())), ["skip", "skip", "cur"], "frise : étapes 1 et 2 sautées, étape 3 en cours");
    assert.match(await t.locator(".pb-c1card").first().innerText(), /parcours GS · \d+ étapes sur/);
    await t.locator(".gsx .pb-cpath .pb-cs").nth(0).click();
    assert.match(await t.locator(".gsx .pb-c1sel").innerText(), /sautée par votre placement/);
    await shot(t, "2-placement-avant", ".pb-c1main");
    ok("placement en avant : étape touchée, « Placer ici » confirmé, frise mise à jour ; étapes d’avant « sautées », compteur d’étapes validées inchangé");

    /* --- enseignant : aperçu « Simuler » fidèle à Ma mission (vraie page de l’élève, rien d’écrit) --- */
    await t.locator(".gsx .pb-cpath .pb-cs").nth(2).click();
    const sim = t.locator('.gsx [data-pv="sim"]');
    assert.ok(await sim.count(), "bouton « Simuler » présent");
    {
      await sim.first().click();
      await t.waitForFunction(() => { const x = document.querySelector(".gsx .pv-sim, .gsx .pv-box, .gsx [data-pv-state]"); return x && /lettres|J’entends|Ma mission/.test(x.textContent); }, null, { timeout: 15000 }).catch(() => {});
      await t.waitForTimeout(1200);
      await shot(t, "2b-simuler", ".pb-c1main");
      const simText = await t.locator(".gsx").innerText();
      const simNow = async () => { const x = await t.locator(".gsx").innerText(); return x.slice(x.indexOf("Ma mission ·"), x.indexOf("✅ Série réussie")); };
      assert.match(await simNow(), /Je joue avec les lettres\s+Capitales · E U M/, "la simulation part de l’étape placée (lettres de l’étape 3), pas de l’étape du prénom");
      /* pas à pas avec le vrai calcul de « Ma mission » : après les lettres d’avant, 2 « J’entends » puis 1 « J’infère » */
      let seen = "";
      for (let k = 0; k < 12 && !/J’entends/.test(seen); k++) { await t.getByRole("button", { name: /Série réussie/ }).click(); await t.waitForTimeout(250); seen = await simNow(); }
      assert.match(seen, /🖼️ J’entends[\s\S]*exercice 1 sur 2/);
      await t.getByRole("button", { name: /Série réussie/ }).click(); await t.waitForTimeout(250);
      assert.match(await simNow(), /🖼️ J’entends[\s\S]*exercice 2 sur 2/);
      await t.getByRole("button", { name: /Série réussie/ }).click(); await t.waitForTimeout(250);
      assert.match(await simNow(), /🧠 J’infère/);
      await t.getByRole("button", { name: /Série réussie/ }).click(); await t.waitForTimeout(250);
      assert.match(await simNow(), /Je joue avec les lettres/, "puis les lettres : la simulation ne se bloque pas");
      ok("aperçu enseignant « Simuler » : la vraie page de l’élève reprend à l’étape placée, puis 2 « J’entends », 1 « J’infère », les lettres");
      await editOn(t);
    }
    const afterSim = await settings(t);
    assert.deepEqual(afterSim.paths.gs.place, st.paths.gs.place, "la simulation n’écrit rien");

    /* --- enseignant : placement dans une activité (J’entends, son 5), puis retrait des deux placements --- */
    await editOn(t);
    const dots = t.locator('.gsx-auto[data-auto="phono"] .gsx-dots button');
    const k5 = await dots.nth(4).getAttribute("data-unit");
    await dots.nth(4).click();
    assert.match(await t.locator('.gsx-auto[data-auto="phono"] .gsx-placecf').innerText(), /Avancer à : son 5 sur/);
    await t.locator('.gsx-auto[data-auto="phono"] .gsx-placeok').click();
    await saved(t, () => { const p = window.__auth.zooSettings.settings.paths.gs.place.students.p4; return p.acts && p.acts.phono; });
    st = await settings(t);
    assert.equal(st.paths.gs.place.students.p4.acts.phono.k, k5);
    assert.equal(st.paths.gs.place.students.p4.path.at, ids[2], "le placement du parcours est gardé");
    assert.deepEqual(await t.locator('.gsx-auto[data-auto="phono"] .gsx-dots button').evaluateAll(a => a.slice(0, 5).map(x => x.className.trim())), ["skip", "skip", "skip", "skip", "cur"]);
    assert.match(await t.locator('.gsx-auto[data-auto="phono"]').innerText(), /0 sur \d+ sons/, "sons sautés : non comptés comme réussis");
    await shot(t, "3-placement-activite", ".pb-c1main");
    await t.locator('.gsx-auto[data-auto="phono"] .gsx-placeoff').click();
    await saved(t, () => !window.__auth.zooSettings.settings.paths.gs.place.students.p4.acts);
    await t.locator(".gsx-place .gsx-placeoff").click();
    await saved(t, () => !window.__auth.zooSettings.settings.paths.gs.place);
    assert.equal(await t.locator(".gsx .pb-cpath .pb-cs.skip").count(), 0);
    ok("placement dans une activité : rond touché, confirmé, sons d’avant « sautés » (non réussis) ; retrait des placements = retour à l’état d’avant");

    /* --- enseignant : placement en arrière (Karim, 3 étapes validées), texte et enregistrement --- */
    await kid(t, "Karim");
    await t.locator(".gsx").waitFor();
    await t.locator(".gsx .pb-cpath .pb-cs").nth(1).click();
    await t.locator(".gsx-placebtn").click();
    const cfb = await t.locator(".gsx-placecf").innerText();
    assert.match(cfb, /Revenir à l’étape 2/); assert.match(cfb, /validations sont gardées/); assert.match(cfb, /\d+ paliers déjà validés seront à refaire/);
    await t.locator(".gsx-placeok").click();
    await saved(t, () => { const g = window.__auth.zooSettings.settings.paths.gs; return g.place && g.place.students.p5; });
    assert.deepEqual(await t.locator(".gsx .pb-cpath .pb-cs").evaluateAll(a => a.slice(0, 3).map(x => x.className.replace(/pb-cs| sel| exp/g, "").trim())), ["ok", "cur", "todo"], "étape 1 déjà validée : toujours « faite »");
    assert.match(await t.locator(".gsx .pb-c1sel").innerText(), /en cours · \d+ paliers validés sur \d+ · \d+ à refaire/);
    await shot(t, "4-placement-arriere", ".pb-c1main");
    ok("placement en arrière : « Revenir », validations gardées et comptées, étapes à refaire annoncées");
    await t.context().close();

    /* --- téléphone 375 × 667 au doigt --- */
    const m = await teacher({ viewport: { width: 375, height: 667 }, hasTouch: true });
    await kid(m, "Alya");
    await m.locator(".gsx").waitFor();
    await m.locator(".gsx .pb-cpath .pb-cs").nth(2).tap();
    await m.locator(".gsx-placebtn").tap();
    await m.locator(".gsx-placecf").waitFor();
    const wide = await m.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(wide <= 1, "pas de défilement horizontal (" + wide + " px)");
    const box = await m.locator(".gsx-placeok").boundingBox();
    assert.ok(box.height >= 36, "bouton assez grand au doigt");
    await shot(m, "5-placement-telephone", ".gsx");
    await m.context().close();
    ok("enseignant téléphone 375 × 667 au doigt : placement utilisable, rien ne dépasse");

    /* --- élève : vrai Zoo --- */
    const pupilInit = v => { window.speechSynthesis = undefined; window.__gsPathFixture = { inserts: v.inserts, place: v.place }; window.__progressFixture = v.progress; };
    async function pupil(inserts, progress, place, q) {
      const p = await page({ viewport: { width: 375, height: 667 }, hasTouch: true }, pupilInit, { inserts, progress, place });
      await p.goto(url + "zoo-test.html?" + (q == null ? "gs=1&" : q) + "sanscadeau=1");
      await p.locator("#home-body .home-hero .go-next").waitFor();
      return p;
    }
    const hero = p => p.locator("#home-body .home-hero").innerText();
    const home = p => p.evaluate(() => { const d = __t.getData(); d.wheels = []; __t.show("home"); __t.renderHome(); }).then(() => hero(p));
    const prog = p => p.evaluate(() => { const d = __t.getData(), sid = __t.getSes().sid; return JSON.parse(JSON.stringify({ gs: ZooGS.clean(d.gs[sid]), raw: d.gs[sid], xact: d.xact[sid], infer: d.infer[sid], phono: d.phono[sid] || {}, coins: d.coins[sid], wheels: d.wheels.length })); });
    const go = p => p.locator("#home-body .home-hero .go-next").click();
    const xaFinish = (p, pass) => p.evaluate(v => { const R = __t.XA.run; R.ok = v ? R.list.length : 0; R.i = R.list.length; __t.xaEnd(); }, pass);
    const phFinish = (p, pass) => p.evaluate(v => { const R = __t.PH.run; R.failed = v ? 0 : 5; R.n = R.items.length; __t.phonoEnd(); }, pass);
    const ifFinish = p => p.evaluate(() => { const R = __t.IF.run, M = __t.getData().infer[R.sid]; R.list.forEach(it => { if (M.res[it.id] == null) M.res[it.id] = 1; }); R.ok = R.list.length; __t.inferEnd(); });
    const lettersStep = (p, okk) => p.evaluate(v => ZooGS.simStep(__t.getSes().sid, v), okk);   /* une série de lettres terminée, par la vraie règle de validation */
    const mySounds = p => p.evaluate(() => ZooGSCtx().carte.engines().sounds.map(s => s.id));

    /* a) « deux J’entends et une inférence » : sons 1 et 2, puis J’infère, puis les lettres ; exercice raté = compté, son pas gagné */
    let p = await pupil([{ id: "ph", act: "phono", at: "prenom", after: "", rep: 1, n: 2 }, { id: "in", act: "infer", at: "prenom", after: "", rep: 1 }], { gs: gsProgress("Moi", () => false) });
    const snd = await mySounds(p);
    assert.ok(snd.length > 10, "les sons de la progression qui ont l’exercice");
    assert.match(await hero(p), /Ma mission : j’entends[\s\S]*🖼️ J’entends/);
    await go(p); await p.locator("#v-phono").waitFor({ state: "visible" });
    assert.deepEqual(await p.evaluate(() => [__t.PH.run.sound.id, __t.PH.run.gs]), [snd[0], "gs:prenom:ph"]);
    const c0 = (await prog(p)).coins;
    await phFinish(p, true);
    assert.equal(await p.locator("#phono-body").getByRole("button", { name: /J’écoute|Je lis|J’écris/ }).count(), 0, "aucune activité du CP proposée à un élève de GS");
    let s = await prog(p);
    assert.equal(s.phono.done[snd[0]], true); assert.equal(s.gs.carte.pass["gs:prenom:ph"], 1, "tour en cours : 1 exercice sur 2, gardé dans la sauvegarde");
    assert.equal(s.coins, c0 + 2, "récompense habituelle de « J’entends »");
    assert.match(await home(p), /Ma mission : j’entends/, "encore un exercice à ce tour");
    await go(p); await p.locator("#v-phono").waitFor({ state: "visible" });
    assert.equal(await p.evaluate(() => __t.PH.run.sound.id), snd[1], "le son suivant, là où il en est");
    await phFinish(p, false);
    s = await prog(p);
    assert.equal(s.phono.done[snd[1]], undefined, "exercice raté : le son n’est pas gagné");
    assert.equal(s.gs.carte.loop["gs:prenom:ph"], true); assert.equal(s.gs.carte.pass, undefined, "2 exercices terminés : tour fait");
    assert.match(await home(p), /Ma mission : j’infère/);
    await go(p); await p.locator("#v-infer").waitFor({ state: "visible" });
    await ifFinish(p);
    assert.match(await home(p), /Ma mission : les lettres capitales/, "puis les lettres : aucun blocage");
    /* étape suivante : le son raté revient (progression propre gardée) */
    await p.evaluate(() => { const d = __t.getData(), sid = __t.getSes().sid, G = d.gs[sid]; ZooGSData.path(ZooGSData.config(d.gsCfg), "Moi", null, null).forEach(x => { if (x.step.groupId === "prenom") G.lecture[x.comp].val[x.step.key] = 5; }); });
    assert.match(await home(p), /Ma mission : j’entends/);
    await go(p); await p.locator("#v-phono").waitFor({ state: "visible" });
    assert.deepEqual(await p.evaluate(() => [__t.PH.run.sound.id, __t.PH.run.gs]), [snd[1], "gs:g1:ph"]);
    await shot(p, "6-eleve-j-entends");
    ok("élève : 2 « J’entends » (son 1 réussi, son 2 raté) puis 1 « J’infère » puis les lettres ; à l’étape suivante le son raté revient");
    await p.context().close();

    /* b) dernier tour : il reste un seul palier, la quantité est 4 → un exercice, tour fait, pas de verrou ; activité finie = sautée */
    p = await pupil([{ id: "f1", act: "fin", at: "prenom", after: "", rep: 1, n: 4 }], { gs: gsProgress("Moi", () => false), xact: { debut: { lv: {}, loop: {} }, fin: { lv: { voy: 1, nas: 1 }, loop: {} } } });
    assert.match(await hero(p), /Ma mission : j’entends la fin/);
    await go(p); await p.locator("#v-xact").waitFor({ state: "visible" });
    await xaFinish(p, true);
    s = await prog(p);
    assert.equal(s.xact.fin.loop["gs:prenom:f1"], true, "plus rien à proposer : le tour est fait");
    assert.match(await home(p), /Ma mission : les lettres capitales/);
    ok("élève : aucun verrou au dernier tour (quantité 4, un seul palier restant)");
    await p.context().close();

    /* b2) reprise : la page est fermée après le 1er exercice sur 2 de « J’entends le début » → à la réouverture il en reste un seul */
    p = await pupil([{ id: "d1", act: "debut", at: "prenom", after: "", rep: 1, n: 2 }], { gs: gsProgress("Moi", () => false), xact: { debut: { lv: { long: 1 }, loop: {}, pass: { "gs:prenom:d1": 1 }, tries: 1 }, fin: { lv: {}, loop: {} } } });
    assert.match(await hero(p), /Ma mission : j’entends le début/);
    s = await prog(p);
    assert.equal(s.xact.debut.pass["gs:prenom:d1"], 1, "le compteur du tour est gardé par la sauvegarde");
    await go(p); await p.locator("#v-xact").waitFor({ state: "visible" });
    await xaFinish(p, true);
    s = await prog(p);
    assert.equal(s.xact.debut.loop["gs:prenom:d1"], true, "2e exercice joué : le tour est fait");
    assert.equal((s.xact.debut.pass || {})["gs:prenom:d1"], undefined);
    assert.match(await home(p), /Ma mission : les lettres capitales/);
    assert.deepEqual(await p.evaluate(() => ZooDuctus.progressClean({ done: {}, loop: { a: 1 }, pass: { "gs:g1:x": 1, a: 1, b: 0 } }).pass), { "gs:g1:x": 1 }, "Ductus : même garde");
    ok("élève : reprise après fermeture au bon exercice du tour (début / fin, Ductus)");
    await p.context().close();

    /* c) ancien tour déjà fait (sauvegarde d’avant ce lot) : toujours fait, même si la quantité est montée ensuite */
    p = await pupil([{ id: "r1", act: "debut", at: "prenom", after: "", rep: 0, n: 3 }], { gs: gsProgress("Moi", () => false), xact: { debut: { lv: { long: 1 }, loop: { "gs:prenom:r1": true }, tries: 1 }, fin: { lv: {}, loop: {} } } });
    assert.match(await hero(p), /Ma mission : les lettres capitales/);
    ok("données d’avant : un tour déjà fait le reste (aucun rejeu, aucune remise à zéro)");
    await p.context().close();

    /* d) placement en avant sur le parcours : Ma mission à l’étape 3, rien de validé à sa place */
    p = await pupil(null, { gs: gsProgress("Moi", () => false) }, { path: { at: ids[2], ts: 1000 } });
    const myIds = await p.evaluate(() => { const d = __t.getData(), out = []; ZooGSData.path(ZooGSData.config(d.gsCfg), "Moi", null, null).forEach(x => { if (out.indexOf(x.step.groupId) < 0) out.push(x.step.groupId); }); return out; });
    assert.equal(myIds[2], ids[2]);
    assert.match(await hero(p), /Ma mission : les lettres capitales[\s\S]*Je joue avec les lettres/);
    await go(p); await p.locator("#v-gs").waitFor({ state: "visible" });
    assert.equal(await p.evaluate(() => ZooGS._run().step.groupId), ids[2], "la série jouée est celle de l’étape 3");
    s = await prog(p);
    assert.equal(Object.keys(s.raw.lecture.cap.val).length, 0, "aucune étape validée à sa place");
    assert.deepEqual(s.gs.place.path, { at: ids[2], ts: 1000, redo: {} });
    await shot(p, "7-eleve-place-en-avant");
    ok("élève placé en avant : « Ma mission » joue l’étape 3 ; les étapes sautées ne sont ni validées ni proposées");
    await p.context().close();

    /* e) placement en arrière : 3 étapes validées, retour à l’étape 2 ; règle habituelle pour revalider ; l’historique garde tout */
    p = await pupil(null, { gs: gsProgress("Moi", x => ids.indexOf(x.step.groupId) <= 2) }, { path: { at: ids[1], ts: 2000 } });
    assert.match(await hero(p), /Ma mission : les lettres capitales/);
    s = await prog(p);
    const val0 = JSON.stringify(Object.keys(s.raw.lecture).map(c => Object.keys(s.raw.lecture[c].val).sort()));
    const redo0 = Object.keys(s.gs.place.path.redo).reduce((a, c) => a + s.gs.place.path.redo[c].length, 0);
    assert.ok(redo0 > 0);
    await go(p); await p.locator("#v-gs").waitFor({ state: "visible" });
    assert.deepEqual(await p.evaluate(() => { const R = ZooGS._run(); return [R.step.groupId, R.comp, R.free]; }), [ids[1], "cap", false], "série comptée (pas un entraînement libre) sur l’étape 2");
    await p.evaluate(() => { __t.show("home"); __t.renderHome(); });
    const first2 = await p.evaluate(() => { const o = ZooGS.simState(__t.getSes().sid); return o.comp + ":" + o.key; });
    await lettersStep(p, true);
    s = await prog(p);
    assert.equal(Object.keys(s.gs.place.path.redo).reduce((a, c) => a + s.gs.place.path.redo[c].length, 0), redo0, "une série réussie sur deux : pas encore revalidée");
    await lettersStep(p, true);
    s = await prog(p);
    assert.equal(Object.keys(s.gs.place.path.redo).reduce((a, c) => a + s.gs.place.path.redo[c].length, 0), redo0 - 1, "deux séries réussies : l’étape sort de la liste « à refaire »");
    assert.equal(JSON.stringify(Object.keys(s.raw.lecture).map(c => Object.keys(s.raw.lecture[c].val).sort())), val0, "aucune validation retirée ni ajoutée");
    assert.ok(Object.keys(s.raw.lecture.cap.val).every(k => s.raw.lecture.cap.val[k] === 7), "dates de validation d’origine gardées");
    const nx = await p.evaluate(() => { const o = ZooGS.simState(__t.getSes().sid); return [o.group, o.comp + ":" + o.key]; });
    assert.equal(nx[0], ids[1], "toujours à l’étape 2"); assert.notEqual(nx[1], first2, "puis le palier suivant de l’étape 2");
    ok("élève placé en arrière : l’étape 2 est rejouée et revalidée avec la règle habituelle ; son historique est intact");
    await p.context().close();

    /* f) placement dans une activité : « J’entends le début » ramené au palier 1 (déjà gagné), « J’infère » avancé à la série 13 */
    p = await pupil([{ id: "d1", act: "debut", at: "prenom", after: "", rep: 1 }, { id: "i1", act: "infer", at: "prenom", after: "", rep: 1 }],
      { gs: gsProgress("Moi", () => false), xact: { debut: { lv: { long: 1, bref: 1 }, loop: {}, tries: 2 }, fin: { lv: {}, loop: {} } } },
      { acts: { debut: { k: "long", ts: 3000 }, infer: { k: "s13", ts: 3001 } } });
    await go(p); await p.locator("#v-xact").waitFor({ state: "visible" });
    assert.deepEqual(await p.evaluate(() => [__t.XA.run.lvl, __t.XA.run.test, __t.XA.run.sound]), [0, false, "gs:prenom:d1"], "palier 1 rejoué, série comptée");
    s = await prog(p);
    assert.deepEqual(s.gs.place.acts.debut.redo, ["long", "bref"]);
    const cA = s.coins;
    await xaFinish(p, true);
    s = await prog(p);
    assert.deepEqual(s.gs.place.acts.debut.redo, ["bref"]); assert.deepEqual(Object.keys(s.xact.debut.lv).sort(), ["bref", "long"], "réussites d’origine gardées");
    assert.equal(s.coins, cA, "palier déjà gagné : pas de seconde récompense");
    assert.match(await home(p), /Ma mission : j’infère/);
    await go(p); await p.locator("#v-infer").waitFor({ state: "visible" });
    const serie13 = await p.evaluate(() => ZooInfer.serie(12));
    assert.deepEqual(await p.evaluate(() => [__t.IF.run.list.map(x => x.id), __t.IF.run.test, __t.IF.run.sound]), [serie13, false, "gs:prenom:i1"]);
    await ifFinish(p);
    s = await prog(p);
    assert.deepEqual(Object.keys(s.infer.res).sort(), serie13.slice().sort(), "seule la série 13 est écoutée : les 12 premières ne sont pas validées à sa place");
    assert.equal(s.infer.loop["gs:prenom:i1"], true);
    await shot(p, "8-eleve-place-activite");
    ok("élève : placement dans une activité, en arrière (palier 1 rejoué sans seconde récompense) et en avant (série 13 de J’infère, rien de validé avant)");
    await p.context().close();

    /* g) GS terminé : « À poursuivre » propose « J’entends » au bon son ; élève de CP : réglages GS sans effet */
    p = await pupil([{ id: "ph", act: "phono", at: "g1", after: "", rep: 1, n: 2 }], { gs: gsProgress("Moi", () => true), phono: { done: { [snd[0]]: true, [snd[1]]: true }, passes: {}, tries: 2 } });
    assert.match(await hero(p), /À poursuivre : j’entends/);
    await go(p); await p.locator("#v-phono").waitFor({ state: "visible" });
    assert.deepEqual(await p.evaluate(() => [__t.PH.run.sound.id, __t.PH.run.gs]), [snd[2], "gs:+:3"]);
    await p.context().close();
    p = await pupil([{ id: "c1", act: "phono", at: "prenom", after: "", rep: 1, n: 2 }], {}, { path: { at: ids[2], ts: 1 } }, "");
    assert.doesNotMatch(await hero(p), /J’entends$/m);
    assert.equal((await p.evaluate(() => { const d = __t.getData(); return d.gs && d.gs[__t.getSes().sid] && d.gs[__t.getSes().sid].place; })) || null, null, "élève de CP : aucun placement GS appliqué");
    await p.context().close();
    ok("GS terminé : « À poursuivre » reprend « J’entends » au son 3 ; élève de CP non concerné");

    assert.deepEqual(errors, [], "aucune erreur JavaScript dans les pages");
    console.log("\n" + n + " contrôles réussis.");
  } finally { if (browser) await browser.close(); srv.kill(); }
})().catch(e => { console.error("ÉCHEC", e); process.exit(1); });
