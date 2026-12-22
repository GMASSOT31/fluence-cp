/* Recette du parcours GS « à la carte » (gs-carte.js) : règles pures, puis vrai navigateur sur les faux serveurs (profils fictifs seulement).
   Avant : python3 tools/build_test_pages.py     Lancer : node tools/test_gs_carte.js     (captures : CAPTURES=dossier) */
const assert = require("node:assert/strict");
const path = require("node:path"), fs = require("node:fs");
const { spawn } = require("node:child_process");
const D = require("../gs-data").ZooGSData, K = require("../gs-carte").ZooGSCarte;
const REG = require("../catalogue-registre.js"), LET = ["cap", "capscript", "script", "scriptcurs", "curs", "ordre"].map(REG.gsTitle);   /* intitulés du registre du Catalogue, les mêmes dans « Son parcours » */
const port = 8797, url = "http://127.0.0.1:" + port + "/", SHOTS = process.env.CAPTURES || null;
let n = 0;
function ok(name) { n++; console.log("OK  " + name); }

/* ---------- 1. règles pures ---------- */
const cfg = D.config(null);
function items(name) { return D.path(cfg, name, null, null); }
function stWith(name, keep) { const st = D.lecState(null); items(name).forEach(x => { if (keep(x)) st[x.comp].val[x.step.key] = 1; }); return st; }
function lecture(st) { const o = {}; Object.keys(st).forEach(c => { o[c] = { val: st[c].val }; }); return o; }
const levels = k => Array.from({ length: k }, (_, i) => ({ k: "p" + (i + 1), name: "Palier fictif " + (i + 1) }));
const fakeExo = { XACTS: { debut: { levels: levels(40) }, fin: { levels: levels(3) } }, xaRule: () => ({ n: 6, err: 1 }) };
const fakeInfer = { PER: 3, ITEMS: Array.from({ length: 120 }, (_, i) => ({ id: "h" + i })) };
const fakeDuctus = { letters: () => "abcdefghijklmnopqrstuvwxyz".split("").concat(["é", "è"]), has: ch => /^[a-zéè]$/.test(ch) };
const E = { exo: fakeExo, infer: fakeInfer, ductus: fakeDuctus };
{
  const c = K.clean({ students: { a: [{ id: "x1", act: "debut", at: "g1", after: "cap", rep: 1 }, { id: "x1", act: "fin", at: "g1" }, { id: "zz", act: "tiles", at: "g1" }, { id: "x2", act: "ductus", at: "nulle", after: "cap" }, { id: "x3", act: "ductus", at: "prenom", mode: "complet", rep: 7 }], b: [] } });
  assert.deepEqual(c, { students: { a: [{ id: "x1", act: "debut", at: "g1", after: "cap", rep: 1 }, { id: "x3", act: "ductus", at: "prenom", after: "", rep: 0, mode: "complet" }], b: [] } });   /* liste vide gardée depuis le 19/12/2026 : parcours personnalisé sans activité */
  assert.equal(K.listClean(Array.from({ length: 12 }, (_, i) => ({ id: "y" + i, act: "fin", at: "g1" }))).length, K.MAX);
  ok("réglage nettoyé : activités inconnues, doublons et étapes invalides écartés, 8 insertions au plus");
}
{
  const its = items("Alya"), ins = [{ id: "x1", act: "debut", at: "prenom", after: "cap", rep: 0 }];
  let R = K.route(its, D.lecState(null), ins, {}, {}, E);
  assert.equal(R.seq[R.cur].t, "item"); assert.equal(R.seq[R.cur].item.comp, "cap");
  const loop = R.groups[0].loop.map(x => x.t === "comp" ? x.comp : "+" + x.ins.act);
  assert.deepEqual(loop.slice(0, 3), ["cap", "+debut", "capscript"]);
  R = K.route(its, stWith("Alya", x => x.comp === "cap" && x.step.groupId === "prenom"), ins, {}, {}, E);
  assert.equal(R.seq[R.cur].t, "ins"); assert.equal(R.seq[R.cur].s.key, "gs:prenom:x1"); assert.equal(R.seq[R.cur].s.pal.next, 0);
  /* passage fait (réussi ou non) : la suite est « Capitale ↔ script » */
  R = K.route(its, stWith("Alya", x => x.comp === "cap" && x.step.groupId === "prenom"), ins, { xact: { debut: { lv: {}, loop: { "gs:prenom:x1": true } } } }, {}, E);
  assert.equal(R.seq[R.cur].item.comp, "capscript");
  /* endroit dépassé : « Capitale ↔ script » déjà validée → pas de retour en arrière */
  R = K.route(its, stWith("Alya", x => (x.comp === "cap" || x.comp === "capscript") && x.step.groupId === "prenom"), ins, {}, {}, E);
  assert.equal(R.seq[R.cur].item.comp, "script");
  assert.equal(R.groups[0].loop[1].passed, true);
  ok("insertion exacte entre deux activités ; passage fait = on continue ; endroit dépassé = pas de rattrapage");
}
{
  const its = items("Alya"), ids = K.groupsOf(its).map(g => g.id);
  const one = { id: "a", act: "fin", at: ids[1], after: "", rep: 0 }, all = { id: "b", act: "fin", at: ids[1], after: "", rep: 1 }, half = { id: "c", act: "fin", at: ids[1], after: "", rep: 2 };
  assert.deepEqual(ids.map(g => K.applies(one, ids, g)), ids.map((g, i) => i === 1));
  assert.deepEqual(ids.map(g => K.applies(all, ids, g)), ids.map((g, i) => i >= 1));
  assert.deepEqual(ids.map(g => K.applies(half, ids, g)), ids.map((g, i) => i >= 1 && (i - 1) % 2 === 0));
  ok("portée : cette étape seulement, à chaque étape à partir d’ici, une étape sur deux");
}
{
  const its = items("Alya"), ins = [{ id: "x1", act: "fin", at: "prenom", after: "", rep: 1 }];
  let R = K.route(its, D.lecState(null), ins, { xact: { fin: { lv: { p1: 1, p2: 1, p3: 1 }, loop: {} } } }, {}, E);
  assert.equal(R.seq[R.cur].t, "item", "activité terminée : sautée");
  assert.match(R.groups[0].loop[0].s.why, /terminée \(3 sur 3\)/);
  R = K.route(its, D.lecState(null), ins, {}, {}, {});
  assert.equal(R.seq[R.cur].t, "item", "moteur absent : sautée");
  assert.match(R.groups[0].loop[0].s.why, /indisponible/);
  ok("activité terminée ou indisponible : sautée, le parcours GS n’attend pas");
}
{
  /* GS 100 % validé, phonologie fictive à 12 paliers sur 40 : palier 13 proposé, sans rouvrir GS */
  const its = items("Alya"), st = stWith("Alya", () => true), lv = {}; for (let i = 1; i <= 12; i++) lv["p" + i] = 1;
  const ins = [{ id: "x1", act: "debut", at: "g1", after: "cap", rep: 1 }, { id: "x2", act: "infer", at: "g2", after: "", rep: 0 }, { id: "x3", act: "ductus", at: "g1", after: "cap", rep: 1, mode: "etape" }];
  const P = { xact: { debut: { lv, loop: {} } }, infer: { res: {}, loop: {} }, ductus: { done: {}, loop: {} } };
  const R = K.route(its, st, ins, P, {}, E);
  assert.equal(R.cur, -1, "aucun palier des lettres ni insertion à refaire");
  const pal = K.paliers("debut", P, {}, E); assert.equal(pal.done, 12); assert.equal(pal.total, 40); assert.equal(pal.next, 12);
  let S = K.suite(ins, P, {}, E, null);
  assert.deepEqual(S.map(o => [o.act, o.pal.next + 1]), [["debut", 13], ["infer", 1]], "Ductus « lettres de l’étape » n’est pas une progression autonome");
  S = K.suite(ins, P, {}, E, "debut"); assert.equal(S[0].act, "infer", "à tour de rôle");
  S = K.suite(ins, P, {}, E, "infer"); assert.equal(S[0].act, "debut");
  const lines = K.ahead(R, 6, { D, gcfg: cfg, st, P, cfg: {}, E, list: ins, last: null });
  assert.equal(lines.length, 1); assert.match(lines[0].detail, /palier 13 sur 40/); assert.match(lines[0].detail, /n’est pas rouvert/);
  ok("GS terminé + phonologie fictive 12/40 : palier 13 « à poursuivre », à tour de rôle, GS non rouvert");
}
{
  const its = items("Alya"), g1 = K.groupsOf(its)[1];
  const etape = [{ id: "d1", act: "ductus", at: g1.id, after: "", rep: 0, mode: "etape" }], complet = [{ id: "d2", act: "ductus", at: g1.id, after: "", rep: 0, mode: "complet" }];
  const st = stWith("Alya", x => x.step.groupId === "prenom");
  let R = K.route(its, st, etape, { ductus: { done: {}, loop: {} } }, {}, E), node = R.seq[R.cur];
  assert.equal(node.t, "ins"); assert.deepEqual(node.s.letters, g1.letters.slice(0, 3).map(x => x.toLowerCase()));
  const done = {}; g1.letters.forEach(L => { done[L.toLowerCase()] = 1; });
  R = K.route(its, st, etape, { ductus: { done, loop: {} } }, {}, E);
  assert.equal(R.seq[R.cur].t, "item", "lettres de l’étape déjà tracées : aucun détour");
  R = K.route(its, st, complet, { ductus: { done: { a: 1, b: 1 }, loop: {} } }, {}, E); node = R.seq[R.cur];
  assert.deepEqual(node.s.letters, ["c"]); assert.equal(node.s.pal.total, 28);
  ok("Ductus : lettres de l’étape (sautée si déjà tracées) ou parcours complet (lettre suivante des 28)");
}

/* ---------- 2. navigateur : vrais points d’entrée enseignant et élève, faux serveurs ---------- */
const NOW = Date.now(), ANS = {}; "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").forEach(L => { ANS[L] = 0; });
function gsProgress(name, keep, extra) { return Object.assign({ diagnostic: { done: true, answers: ANS }, rituel: { lecture: 1 }, lecture: lecture(stWith(name, keep)), series: [{ id: "f1", c: "cap", k: "prenom-2", q: 10, g: 9, th: 80, aid: false, ts: NOW - 9e7, ok: true }] }, extra || {}); }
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
    /* profils fictifs de l’enseignant : Alya (p4) et Karim (p5) en GS ; Lina (p10) en GS, parcours des lettres terminé */
    const TEACH = { gs: ["p4", "p5", "p10"], progress: {
      p4: { gs: gsProgress("Alya", x => x.comp === "cap" && x.step.groupId === "prenom") },
      p5: { gs: gsProgress("Karim", () => false) },
      p10: { gs: gsProgress("Lina", () => true), xact: { debut: { lv: { long: 1, bref: 1 }, loop: {}, tries: 3 }, fin: { lv: {}, loop: {}, tries: 0 } } } } };
    const teacherInit = v => { window.speechSynthesis = undefined; window.__carteFixture = v; };
    async function teacher(opts) {
      const p = await page(opts, teacherInit, TEACH);
      await p.goto(url + "enseignants-test.html?teacher=1&pedago=1&gs=1");
      await p.locator(".teacher-nav [data-tab=pedagogie]").evaluate(el => el.click());
      await p.locator(".pb-kid").first().waitFor();
      return p;
    }
    async function kid(p, name) { if (await p.locator(".pb-fback").count()) await p.locator(".pb-fback").click(); await p.locator(".pb-kid", { hasText: name }).first().click(); await p.locator(".pb-c1reg").waitFor(); await editOn(p); }
    /* parcours visuel universel : les + de la boucle GS s’affichent après « Modifier » (même paire d’actions que les autres parcours) */
    async function editOn(p) { const m = p.locator('.gsx [data-pv="edit"][aria-expanded="false"]'); if (await m.count()) await m.click(); }
    const settings = p => p.evaluate(() => JSON.parse(JSON.stringify(window.__auth.zooSettings.settings)));
    const loopText = p => p.locator(".gsx-loop > li.gsx-node").evaluateAll(a => a.map(x => (x.classList.contains("ins") ? "+" : "") + x.querySelector("strong").textContent.replace(/^\S+\s/, "")));

    /* --- enseignant, ordinateur --- */
    const t = await teacher({ viewport: { width: 1280, height: 900 } });
    assert.equal(await t.locator(".gsx").count(), 0, "rien dans Pilotage en direct");
    const before = await settings(t);
    await kid(t, "Alya");
    await t.locator(".gsx").waitFor();
    assert.equal(await t.locator(".gsx .pb-cpath .pb-cs").count(), K.groupsOf(items("Alya")).length, "une pastille par étape");
    assert.equal(await t.locator(".gsx .pb-cpath .pb-cs.cur").count(), 1, "étape actuelle mise en évidence");
    assert.match(await t.locator(".gsx .pb-c1sel").innerText(), /Étape 1 : lettres du prénom A L Y · en cours/);
    assert.deepEqual(await loopText(t), LET);
    assert.match(await t.locator(".gsx-back").innerText(), /Retour au départ/);
    assert.match(await t.locator(".gsx-exit").innerText(), /Sortie ➜ étape 2/);
    assert.match(await t.locator(".gsx-cond").innerText(), /2 séries réussies d’affilée à 80 %/);
    assert.equal(await t.locator('.gsx-add[data-pos="0"]').isDisabled(), true, "endroit déjà dépassé : + grisé");
    ok("fiche GS › Son parcours : frise des étapes, étape actuelle, boucle avec retour au départ et sortie conditionnée ; rien dans Pilotage en direct");
    await shot(t, "1-son-parcours-ordinateur", ".pb-c1main");
    /* toucher une autre étape montre sa boucle */
    await t.locator(".gsx .pb-cpath .pb-cs").nth(1).click();
    assert.match(await t.locator(".gsx .pb-c1sel").innerText(), /Étape 2 : .* à venir/);
    await t.locator(".gsx .pb-cpath .pb-cs").nth(0).click();
    /* clavier : + entre « Capitale ↔ script » et « Script », choix de l’activité, aperçu AVANT enregistrement */
    await t.locator('.gsx-add[data-pos="2"]').focus();
    await t.keyboard.press("Enter");
    await t.locator(".gsx-ed").waitFor();
    assert.match(await t.locator(".gsx-ed h5").first().innerText(), /entre « J’associe lettres capitales et lettres minuscules » et « Je connais le nom des lettres minuscules »/);
    assert.equal(await t.evaluate(() => document.activeElement.getAttribute("data-act")), "debut", "le clavier arrive dans l’éditeur");
    await t.keyboard.press("Enter");
    await t.locator(".gsx-pv").waitFor();
    assert.equal(await t.locator('.gsx-radio input[value="0"]').isChecked(), true, "par défaut : cette étape seulement");
    const pv = await t.locator(".gsx-pv").innerText();
    assert.match(pv, /Ce que cet élève verra ensuite/);
    assert.match(pv, /J’entends le début \(nouveau\) · palier 1 sur 4/);
    assert.match(pv, /Série réussie : palier 1 gagné/); assert.match(pv, /Série pas réussie : le palier 1 reviendra/);
    assert.ok(pv.indexOf(LET[1]) < pv.indexOf("(nouveau)") && pv.indexOf("(nouveau)") < pv.indexOf(LET[2]), "aperçu : à l’endroit choisi");
    assert.deepEqual(await settings(t), before, "rien n’est enregistré avant « Enregistrer »");
    ok("insertion au clavier : + sur la flèche, activité, « Cette étape seulement » par défaut, aperçu avec branches avant enregistrement");
    await shot(t, "2-insertion-apercu-ordinateur", ".pb-c1main");
    await t.getByRole("button", { name: /Enregistrer pour Alya/ }).click();
    await t.waitForFunction(() => { const s = window.__auth.zooSettings.settings.paths; return s && s.gs && s.gs.inserts && s.gs.inserts.students.p4; });
    const after = await settings(t), saved = after.paths.gs.inserts.students.p4;
    assert.equal(saved.length, 1);
    assert.deepEqual(Object.assign({}, saved[0], { id: "?" }), { id: "?", act: "debut", at: "prenom", after: "capscript", rep: 0 });
    assert.deepEqual(Object.keys(after.paths.gs.inserts.students), ["p4"], "aucun autre élève touché");
    assert.deepEqual(after.assign, before.assign, "exercices donnés ponctuels inchangés");
    assert.deepEqual(after.tracks, before.tracks);
    assert.deepEqual(after.paths.gs.students || {}, (before.paths && before.paths.gs && before.paths.gs.students) || {}, "parcours des autres élèves inchangés");
    assert.deepEqual(await loopText(t), [LET[0], LET[1], "+J’entends le début"].concat(LET.slice(2)));
    assert.match(await t.locator(".gsx-auto[data-auto=debut]").innerText(), /0 sur 4 paliers/);
    ok("enregistrement : insertion exacte, pour Alya seulement ; exercices donnés et autres élèves inchangés");
    /* rechargement : l’insertion est relue ; Karim n’a rien */
    await t.reload();
    await t.locator(".teacher-nav [data-tab=pedagogie]").evaluate(el => el.click());
    await t.locator(".pb-kid").first().waitFor();
    await kid(t, "Alya");
    assert.deepEqual(await loopText(t), [LET[0], LET[1], "+J’entends le début"].concat(LET.slice(2)));
    await kid(t, "Karim");
    await t.locator(".gsx").waitFor();
    assert.equal(await t.locator(".gsx-node.ins").count(), 0, "Karim : aucune insertion");
    ok("sauvegarde et rechargement : insertion retrouvée chez Alya, rien chez Karim");
    /* Ductus : les deux cheminements sont proposés ; libellé de répétition propre à Ductus */
    await kid(t, "Alya");
    await t.locator('.gsx-add[data-pos="1"]').click();
    await t.locator(".gsx-act[data-act=ductus]").click();
    assert.match(await t.locator(".gsx-ed").innerText(), /Les lettres de l’étape[\s\S]*Le parcours complet des lettres/);
    assert.match(await t.locator(".gsx-ed").innerText(), /Sur toutes les étapes avec une lettre/);
    assert.match(await t.locator(".gsx-pv").innerText(), /Je trace la ou les lettres \(nouveau\) · lettres a, l, y en écriture attachée/);
    await t.locator('.gsx-radio input[value="complet"]').check();
    assert.match(await t.locator(".gsx-pv").innerText(), /Je trace la ou les lettres \(nouveau\) · lettre 1 sur 28 : lettre a/);
    await t.locator('.gsx-radio input[value="1"]').check();
    await shot(t, "3-ductus-deux-cheminements", ".gsx-ed");
    await t.getByRole("button", { name: "Annuler" }).click();
    assert.equal((await settings(t)).paths.gs.inserts.students.p4.length, 1, "« Annuler » n’enregistre rien");
    ok("Ductus : choix « lettres de l’étape » ou « parcours complet », répétition « sur toutes les étapes avec une lettre », Annuler sans effet");
    /* GS terminé : « À poursuivre » */
    await kid(t, "Lina");
    await t.locator(".gsx").waitFor();
    assert.equal(await t.locator(".gsx-suite").count(), 0, "sans activité insérée : pas de bloc « À poursuivre »");
    await t.evaluate(() => { const P = window.pedaPaths.gs; P.inserts = P.inserts || { students: {} }; P.inserts.students.p10 = [{ id: "s1", act: "debut", at: "g1", after: "cap", rep: 1 }, { id: "s2", act: "infer", at: "g1", after: "", rep: 1 }]; });
    await kid(t, "Lina");
    const suite = await t.locator(".gsx-suite").innerText();
    assert.match(suite, /À poursuivre \(parcours GS terminé\)/); assert.match(suite, /J’entends le début : palier 3 sur 4 · proposé en premier/); assert.match(suite, /J’infère : série 1 sur 48/);
    assert.match(await t.locator(".gsx-auto[data-auto=debut]").innerText(), /2 sur 4 paliers/);
    await shot(t, "4-a-poursuivre-enseignant", ".pb-c1main");
    ok("enseignant : GS terminé → « À poursuivre » avec les paliers réels (début 3 sur 4, J’infère 1 sur 48) et les compteurs");
    await t.context().close();

    /* --- enseignant, téléphone et tablette au doigt --- */
    for (const [name, vp] of [["telephone", { width: 375, height: 667 }], ["tablette", { width: 768, height: 1024 }]]) {
      const m = await teacher({ viewport: vp, hasTouch: true, isMobile: name === "telephone" });
      await kid(m, "Alya");
      await m.locator(".gsx").waitFor();
      const add = m.locator('.gsx-add[data-pos="2"]');
      await add.scrollIntoViewIfNeeded();
      const box = await add.boundingBox();
      assert.ok(box.width >= (name === "telephone" ? 44 : 36) && box.height >= (name === "telephone" ? 44 : 36), "bouton + assez grand au doigt");
      await add.tap();
      await m.locator('.gsx-act[data-act="fin"]').tap();
      await m.locator(".gsx-pv").waitFor();
      const wide = await m.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok(wide <= 1, "pas de défilement horizontal (" + wide + " px)");
      const over = await m.locator(".gsx").evaluate(el => Array.from(el.querySelectorAll("*")).filter(x => x.getBoundingClientRect().right > el.getBoundingClientRect().right + 1 && !x.closest(".pb-cpath")).length);
      assert.equal(over, 0, "rien ne dépasse du bloc");
      await shot(m, "5-insertion-" + name, ".gsx");
      await m.context().close();
      ok("enseignant " + name + " " + vp.width + " × " + vp.height + " au doigt : + utilisable, aperçu visible, rien ne dépasse");
    }

    /* --- élève : vrai Zoo, réglage tel qu’enregistré par l’enseignant --- */
    const pupilInit = v => { window.speechSynthesis = undefined; window.__gsPathFixture = { inserts: v.inserts }; window.__progressFixture = v.progress; };
    async function pupil(inserts, progress, opts) {
      const p = await page(Object.assign({ viewport: { width: 375, height: 667 }, hasTouch: true }, opts || {}), pupilInit, { inserts, progress });
      await p.goto(url + "zoo-test.html?gs=1&sanscadeau=1");
      await p.locator("#home-body .home-hero .go-next").waitFor();
      return p;
    }
    const hero = p => p.locator("#home-body .home-hero").innerText();
    /* retour à l’accueil sans la roue gagnée (la roue passe toujours avant : règle inchangée, vérifiée à part) */
    const home = p => p.evaluate(() => { const d = __t.getData(); d.wheels = []; __t.show("home"); __t.renderHome(); }).then(() => hero(p));
    const prog = p => p.evaluate(() => { const d = __t.getData(), sid = __t.getSes().sid; return JSON.parse(JSON.stringify({ gs: d.gs[sid], xact: d.xact[sid], infer: d.infer[sid], ductus: d.ductus[sid], coins: d.coins[sid], wheels: d.wheels.length })); });
    const validate = (p, groupId) => p.evaluate(g => { const d = __t.getData(), sid = __t.getSes().sid, G = d.gs[sid]; ZooGSData.path(ZooGSData.config(d.gsCfg), "Moi", null, null).forEach(x => { if (x.step.groupId === g) G.lecture[x.comp].val[x.step.key] = 5; }); }, groupId);
    const go = p => p.locator("#home-body .home-hero .go-next").click();
    const xaFinish = (p, pass) => p.evaluate(v => { const R = __t.XA.run; R.ok = v ? R.list.length : 0; R.i = R.list.length; __t.xaEnd(); }, pass);

    /* a) l’insertion enregistrée pour Alya (après « Capitale ↔ script », étape du prénom), jouée par un élève fictif au même point */
    let p = await pupil(saved, { gs: gsProgress("Moi", x => x.comp === "cap" && x.step.groupId === "prenom") });
    assert.match(await hero(p), /Ma mission : les capitales et les minuscules/, "avant le point d’insertion : les lettres");
    await validate(p, "__none__");
    await p.evaluate(() => { const d = __t.getData(), sid = __t.getSes().sid; ZooGSData.path(ZooGSData.config(d.gsCfg), "Moi", null, null).forEach(x => { if (x.step.groupId === "prenom" && x.comp === "capscript") d.gs[sid].lecture.capscript.val[x.step.key] = 5; }); });
    assert.match(await home(p), /Ma mission : j’entends le début[\s\S]*🚀 J’entends le début/);
    await shot(p, "6-eleve-activite-inseree");
    const c0 = (await prog(p)).coins;
    await go(p);
    await p.locator("#v-xact").waitFor({ state: "visible" });
    assert.deepEqual(await p.evaluate(() => [__t.XA.run.act, __t.XA.run.sound, __t.XA.run.lvl]), ["debut", "gs:prenom:" + saved[0].id, 0]);
    await xaFinish(p, true);
    let s = await prog(p);
    assert.equal(s.xact.debut.lv.long, 1); assert.equal(s.xact.debut.loop["gs:prenom:" + saved[0].id], true);
    assert.equal(s.coins, c0 + 2, "récompense habituelle de l’activité (2 pièces la première fois)"); assert.equal(s.wheels, 1);
    assert.equal(await p.locator("#xact-body").getByRole("button", { name: /Je lis|J’écoute|J’entends le son/ }).count(), 0, "aucune activité du CP proposée à un élève de GS");
    assert.match(await home(p), /Ma mission : les lettres minuscules/, "puis l’activité des lettres suivante");
    ok("élève : activité insérée jouée exactement entre « Capitale ↔ script » et « Script », par le moteur existant, puis GS continue");
    await p.context().close();

    /* b) série ratée : GS n’attend pas ; le même palier revient à l’étape suivante ; la progression se garde d’étape en étape */
    p = await pupil([{ id: "r1", act: "debut", at: "prenom", after: "", rep: 1 }], { gs: gsProgress("Moi", () => false) });
    assert.match(await hero(p), /Ma mission : j’entends le début/);
    await go(p); await p.locator("#v-xact").waitFor({ state: "visible" });
    await xaFinish(p, false);
    s = await prog(p);
    assert.deepEqual(s.xact.debut.lv, {}); assert.equal(s.xact.debut.loop["gs:prenom:r1"], true);
    assert.match(await home(p), /Ma mission : les lettres capitales/, "série ratée : le parcours GS continue");
    await validate(p, "prenom");
    assert.match(await home(p), /Ma mission : j’entends le début/);
    await go(p); await p.locator("#v-xact").waitFor({ state: "visible" });
    assert.equal(await p.evaluate(() => __t.XA.run.lvl), 0, "étape suivante : même palier, pas encore gagné");
    await xaFinish(p, true);
    await validate(p, "g1");
    assert.match(await home(p), /Ma mission : j’entends le début/);
    await go(p); await p.locator("#v-xact").waitFor({ state: "visible" });
    assert.equal(await p.evaluate(() => __t.XA.run.lvl), 1, "étape d’après : palier 2, la progression propre est gardée");
    await xaFinish(p, true);
    s = await prog(p);
    assert.deepEqual(Object.keys(s.xact.debut.lv).sort(), ["bref", "long"]);
    ok("élève : série ratée sans blocage ; répétition à chaque étape ; palier 1 puis 2 gardés d’une étape à l’autre");
    await p.context().close();

    /* c) activité terminée : sautée, aucun détour */
    p = await pupil([{ id: "f1", act: "fin", at: "prenom", after: "", rep: 1 }], { gs: gsProgress("Moi", () => false), xact: { debut: { lv: {}, loop: {} }, fin: { lv: { voy: 1, nas: 1, cons: 1 }, loop: {} } } });
    assert.match(await hero(p), /Ma mission : les lettres capitales/);
    ok("élève : activité déjà terminée → sautée, « Ma mission » reste sur les lettres");
    await p.context().close();

    /* d) Ductus, premier cheminement : les lettres de l’étape ; étape déjà tracée = aucun détour */
    p = await pupil([{ id: "d1", act: "ductus", at: "prenom", after: "", rep: 1, mode: "etape" }], { gs: gsProgress("Moi", () => false) });
    assert.match(await hero(p), /✍️ Je trace la lettre/);
    await go(p); await p.locator("#v-ductus").waitFor({ state: "visible" });
    assert.deepEqual(await p.evaluate(() => __t.DU.run.letters), ["m", "o", "i"]);
    await shot(p, "7-eleve-ductus-lettres-de-l-etape");
    await p.evaluate(() => __t.ductusEnd());
    assert.match(await home(p), /Ma mission : les lettres capitales/);
    await validate(p, "prenom");
    await p.evaluate(() => { const d = __t.getData(), M = d.ductus[__t.getSes().sid]; "arls".split("").forEach(ch => { M.done[ch] = 1; }); });   /* étape 2 = A I O R L S moins M O I du prénom → A R L S déjà tracées */
    assert.match(await home(p), /Ma mission : les lettres capitales/, "lettres de l’étape déjà tracées : étape sans détour");
    ok("élève, Ductus « lettres de l’étape » : m, o, i tracées à l’étape du prénom ; étape déjà tracée sautée");
    await p.context().close();
    /* e) Ductus, second cheminement : parcours complet, une lettre par passage, indépendant de l’étape */
    p = await pupil([{ id: "d2", act: "ductus", at: "prenom", after: "", rep: 1, mode: "complet" }], { gs: gsProgress("Moi", () => false) });
    await go(p); await p.locator("#v-ductus").waitFor({ state: "visible" });
    assert.deepEqual(await p.evaluate(() => __t.DU.run.letters), ["a"]);
    await p.evaluate(() => __t.ductusEnd());
    await validate(p, "prenom");
    assert.match(await home(p), /✍️ Je trace la lettre/);
    await go(p); await p.locator("#v-ductus").waitFor({ state: "visible" });
    assert.deepEqual(await p.evaluate(() => __t.DU.run.letters), ["b"]);
    await p.evaluate(() => __t.ductusEnd());
    ok("élève, Ductus « parcours complet » : a à la première étape, b à la suivante");
    await p.context().close();

    /* f) GS terminé : « À poursuivre », à tour de rôle, sans rouvrir GS (J’infère : 12 séries faites → série 13 ; début : palier 3) */
    p = await pupil([{ id: "i1", act: "infer", at: "g1", after: "", rep: 1 }, { id: "s1", act: "debut", at: "g1", after: "cap", rep: 1 }, { id: "f9", act: "fin", at: "g2", after: "", rep: 0 }],
      { gs: gsProgress("Moi", () => true), xact: { debut: { lv: { long: 1, bref: 1 }, loop: {} }, fin: { lv: { voy: 1, nas: 1, cons: 1 }, loop: {} } } });
    await p.evaluate(() => { const d = __t.getData(), M = d.infer[__t.getSes().sid]; let k = 0; while (k < 36) { ZooInfer.next(M.res, 3).forEach(id => { M.res[id] = 1; k++; }); } });
    const gs0 = JSON.stringify((await prog(p)).gs.lecture);
    let h = await home(p);
    assert.match(h, /À poursuivre : j’infère/); assert.match(h, /Ensuite : 🚀 J’entends le début/); assert.doesNotMatch(h, /J’entends la fin/, "activité terminée : plus proposée");
    assert.match(h, /Je m’entraîne avec les lettres/, "les lettres restent en entraînement libre");
    await shot(p, "8-eleve-a-poursuivre");
    await go(p); await p.locator("#v-infer").waitFor({ state: "visible" });
    assert.equal(await p.evaluate(() => __t.IF.run.sound), "gs:+:13", "série 13 de J’infère");
    await p.evaluate(() => { const R = __t.IF.run, M = __t.getData().infer[R.sid]; R.list.forEach(it => { M.res[it.id] = 1; }); R.ok = R.list.length; __t.inferEnd(); });
    h = await home(p);
    assert.match(h, /À poursuivre : j’entends le début/, "à tour de rôle : la suivante");
    await go(p); await p.locator("#v-xact").waitFor({ state: "visible" });
    assert.deepEqual(await p.evaluate(() => [__t.XA.run.lvl, __t.XA.run.sound]), [2, "gs:+:3"]);
    await xaFinish(p, true);
    h = await home(p);
    assert.match(h, /À poursuivre : j’infère/);
    s = await prog(p);
    assert.equal(JSON.stringify(s.gs.lecture), gs0, "le parcours GS n’est ni rouvert ni modifié");
    assert.equal(s.gs.series.length, 1, "aucune série de lettres ajoutée");
    ok("élève, GS terminé : J’infère série 13 puis « J’entends le début » palier 3, à tour de rôle ; activité finie retirée ; GS intact");
    await p.context().close();

    /* g) sans insertion : accueil GS strictement comme avant ; élève de CP : rien ne change */
    p = await pupil(null, { gs: gsProgress("Moi", () => false) });
    assert.match(await hero(p), /Ma mission : les lettres capitales[\s\S]*Je joue avec les lettres/);
    await p.context().close();
    p = await page({ viewport: { width: 375, height: 667 } }, pupilInit, { inserts: [{ id: "c1", act: "debut", at: "prenom", after: "", rep: 1 }], progress: {} });
    await p.goto(url + "zoo-test.html?sanscadeau=1");
    await p.locator("#home-body .home-hero .go-next").waitFor();
    assert.doesNotMatch(await hero(p), /J’entends le début/, "élève de CP : le réglage GS ne s’applique pas");
    await p.context().close();
    ok("sans insertion : accueil GS inchangé ; élève de CP non concerné");

    assert.deepEqual(errors, [], "aucune erreur JavaScript dans les pages");
    console.log("\n" + n + " contrôles réussis.");
  } finally { if (browser) await browser.close(); srv.kill(); }
})().catch(e => { console.error("ÉCHEC", e); process.exit(1); });
