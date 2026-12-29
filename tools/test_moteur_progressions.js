/* Moteur commun des progressions indépendantes (lot 1, 18/12/2026) : pilotes « J’infère » (français) et tables de multiplication (maths).
   Faux serveurs et élèves fictifs uniquement ; tout accès hors de 127.0.0.1 est coupé. Rien n’est écrit ailleurs que dans les faux serveurs.

     python3 tools/build_test_pages.py && node tools/test_moteur_progressions.js

   Ce que l’essai prouve, par les écrans que l’élève et l’enseignant utilisent :
   - M… règles pures (progressions.js, inferences.js, calcul/engine.js) : héritage du quota, passages, carte, données anciennes, fusion ;
   - L… Zoo de Lecture de l’élève : quota de la classe et exception de l’élève, données historiques sans remise à zéro, changement de parcours
        au milieu d’un passage, pièces et progrès gardés ;
   - C… Zoo de Calcul de l’élève : tables en parallèle pour un élève de CP, séries jouées par les vrais boutons, passage noté et relu après
        rechargement, pièces jamais perdues, élève sans ce parcours inchangé ;
   - T… espace enseignant : carte « total et déjà validées », quota par passage, aperçu = même calcul que « Ma mission », rien d’écrit chez l’élève.
   Complète tools/test_parcours_personnalisables.js (recette du cahier, reprise telle quelle du brouillon #567). */
"use strict";
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.join(__dirname, "..");
const J = v => JSON.parse(JSON.stringify(v)), sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0, n = 0;
async function cas(id, label, fn) {
  n++;
  try { await fn(); console.log("  ✓ " + id + " " + label); }
  catch (e) { fails++; console.log("  ✗ " + id + " " + label + "\n      " + String(e && e.stack || e).split("\n").slice(0, 10).join("\n      ")); }
}

/* ---------- jeux d’essai fictifs (mêmes formes que tools/test_parcours_personnalisables.js) ---------- */
const ORDER = ["voy", "voy2", "l", "f", "ch", "s", "m", "r", "n", "v"];
function progAt(k, extra) {
  const ids = ORDER.slice(0, k), readOnce = {}, done = {};
  ids.forEach(id => { done[id] = true; ["s", "m", "t"].forEach(x => { readOnce[id + ":" + x] = true; }); });
  const part = () => ({ passes: {}, done: Object.assign({}, done), tries: k });
  return Object.assign({ results: [], reviews: [], readOnce, listen: part(), dictee: part(), phono: part(), compr: part(), infer: { res: {}, loop: {}, tries: 0 }, xact: {}, ductus: {}, decomp: {}, pathPlan: null }, extra || {});
}
const LOOP_INFER = ["phono", "listen", "write", "read", "infer", "compr"];
/* son « m » fait sauf J’infère, inséré pendant que l’élève était sur « m » */
function fxM() {
  const fx = progAt(6, { pathPlan: { steps: LOOP_INFER, from: { infer: "m" } } });
  fx.readOnce["m:s"] = fx.readOnce["m:m"] = fx.readOnce["m:t"] = true; ["listen", "dictee", "phono"].forEach(k => { fx[k].done.m = true; });
  return fx;
}
const lv = ok => ({ r: Math.max(1, ok), ok, q: 10, c: 9 });

(async () => {
  console.log("Moteur commun des progressions indépendantes : J’infère et les tables");
  /* ======================= 1. Règles pures ======================= */
  const Z = require(path.join(ROOT, "progressions.js")), E = require(path.join(ROOT, "calcul", "engine.js"));
  const sb = { window: {} }; vm.createContext(sb);
  ["exo-data.js", "inferences.js"].forEach(f => vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), sb));
  const INF = sb.window.ZooInfer;

  await cas("M1", "quota par passage : élève > classe > 1 ; valeurs hors 1–4 ignorées ; retirer l’exception rend la classe", () => {
    const raw = { classes: { c1: { infer: 2, mult: 9 } }, students: { a: { infer: 3 }, b: { infer: 0 } } };
    assert.equal(Z.quotaFor(raw, "a", "c1", "infer"), 3); assert.equal(Z.quotaOf(raw, "a", "c1", "infer").own, "student");
    assert.equal(Z.quotaFor(raw, "b", "c1", "infer"), 2, "exception invalide : la classe"); assert.equal(Z.quotaOf(raw, "b", "c1", "infer").own, "class");
    assert.equal(Z.quotaFor(raw, "z", "c9", "infer"), 1, "rien de réglé : 1"); assert.equal(Z.quotaFor(raw, "a", "c1", "mult"), 1, "9 n’est pas un quota");
    assert.equal(Z.quotaFor(null, "a", "c1", "infer"), 1);
    const back = Z.quotaSet(raw, "students", "a", "infer", null);
    assert.equal(Z.quotaFor(back, "a", "c1", "infer"), 2, "exception retirée : celle de la classe");
    assert.equal(Z.quotaFor(raw, "a", "c1", "infer"), 3, "quotaSet ne modifie pas l’objet reçu");
  });
  await cas("M2", "passage : compteur, fait au quota ou quand il n’y a plus rien, jamais refait ; suite = un exercice à la fois", () => {
    const M = {};
    assert.deepEqual(J(Z.passState(M, "m", 3, 10)), { done: false, count: 0, need: 3 });
    assert.equal(Z.passAdd(M, "m", 3, 9), false); assert.equal(Z.passAdd(M, "m", 3, 8), false);
    assert.deepEqual(J(Z.passState(M, "m", 3, 8)), { done: false, count: 2, need: 3 });
    assert.equal(Z.passAdd(M, "m", 3, 7), true); assert.equal(M.loop.m, true); assert.equal(M.pass.m, undefined, "compteur retiré une fois le passage fait");
    assert.equal(Z.passAdd(M, "m", 3, 7), true, "déjà fait : rien de plus"); assert.equal(Z.passState(M, "m", 3, 7).done, true);
    const K = {}; assert.equal(Z.passAdd(K, "r", 4, 0), true, "plus rien à proposer : passage fait dès le premier");
    assert.equal(Z.passState({}, "r", 4, 2).need, 2, "moins d’exercices restants que le quota : on n’en demande pas plus");
    const S = {}, key = Z.suiteKey("cp", 0); assert.ok(Z.isSuite(key)); assert.equal(Z.passAdd(S, key, 4, 9), true, "suite : un à la fois");
    const lowered = { pass: { m: 2 } }; assert.equal(Z.passState(lowered, "m", 1, 5).need, 3, "quota baissé en cours : on finit l’exercice suivant, rien n’est repris");
  });
  await cas("M3", "J’infère, données anciennes (réponses seules, sans compteur) : carte reconstruite, reprise à la bonne série, rien remis à zéro", () => {
    assert.equal(INF.card({}).total, 48); assert.equal(INF.ITEMS.length, 144);
    const old = { res: {}, loop: { m: true }, tries: 14 }; INF.ITEMS.slice(0, 36).forEach((x, i) => { old.res[x.id] = i < 30 ? 1 : 0; });
    const before = JSON.stringify(old), c = INF.card(old);
    assert.equal(JSON.stringify(old), before, "la carte ne modifie rien");
    assert.equal(c.seen, 12); assert.equal(c.next, 12, "reprise à la série 13"); assert.ok(c.done <= 12 && c.done >= 10, "séries réussies comptées sur les réponses (" + c.done + ")");
    const clean = INF.progressClean(Object.assign({}, old, { pass: { r: 2, m: 3, x: 0, y: "a" } }));
    assert.deepEqual(J(clean.pass), { r: 2 }, "compteur gardé pour un passage en cours, retiré pour un passage fait, valeurs invalides écartées");
    assert.equal(Object.keys(clean.res).length, 36); assert.equal(clean.loop.m, true);
    const all = {}; INF.ITEMS.forEach(x => { all[x.id] = 1; }); const full = INF.card({ res: all });
    assert.equal(full.done, 48); assert.equal(full.next, -1, "tout est fait : plus de reprise");
  });
  const CPP = { classes: { c1: { steps: ["nombres", "addition", "soustraction", "mult"] } }, students: { k: { steps: ["nombres", "mult", "addition", "soustraction"] } }, perPass: { classes: { c1: { mult: 2 } }, students: {} } };
  await cas("M4", "maths : tables d’une classe ignorées pour un élève de CP (inchangé) ; gardées dans SON parcours ; GS jamais ; CE1 inchangé", () => {
    const cls = E.pathFor(CPP, "autre", "c1", false, "cp");
    assert.equal(cls, null, "CP sans parcours à lui : le parcours habituel, sans tables");
    const own = E.pathFor(CPP, "k", "c1", false, "cp");
    assert.equal(own.join(), "nombres,mult,addition,soustraction"); assert.equal(own.cpMult, true); assert.equal(own.per, 2, "quota de la classe hérité");
    const gs = E.pathFor(CPP, "k", "c1", true, "gs"); assert.ok(!gs || gs.indexOf("mult") < 0, "GS : jamais de tables");
    const ce1 = E.pathFor(CPP, "k", "c1", true, "ce1"); assert.equal(ce1.join(), "nombres,mult,addition,soustraction"); assert.ok(!ce1.cpMult, "CE1 : programme du niveau, pas le mode parallèle");
    assert.equal(E.pathFor({ classes: {}, students: { k: { steps: ["mult"] } } }, "k", "c1", false, "cp"), null, "tables seules en CP : programme habituel");
    const plain = E.gradeSteps("cp", {}, null, null, []).length, withT = E.gradeSteps("cp", {}, own, null, []);
    assert.equal(withT.filter(s => !s.side).length, plain, "les étapes du CP sont les mêmes, une fois chacune");
    assert.equal(withT.filter(s => s.side).length, 67, "les 67 étapes des tables, une fois chacune");
    assert.equal(new Set(withT.map(s => s.act + ":" + s.id)).size, withT.length, "aucune étape en double");
  });
  await cas("M5", "maths : passage par palier, pas de rattrapage avant l’entrée, révision en attente passée, suite à la fin, progression jamais réécrite", () => {
    const p = E.pathFor(CPP, "k", "c1", false, "cp"), pals = E.paliers(), prog = {};
    pals[0].steps.forEach(s => { prog[s.act + ":" + s.id] = lv(1); }); prog["nombres:" + pals[1].id] = lv(1);
    assert.equal(E.multFrom({}, prog, p, null), pals[1].id, "entrée des tables : le palier où il en est");
    p.pp = { on: true, from: pals[1].id, pass: {}, loop: {} };
    const before = JSON.stringify(prog), seq = [];
    for (let i = 0; i < 9; i++) {
      const m = E.gradeMission("cp", {}, prog, p, null, [], null, Date.now()), s = m.next; seq.push(s.act + ":" + s.id + (s.pass ? "@" + s.pass.key + " " + s.pass.n + "/" + s.pass.of : ""));
      if (i === 0) assert.equal(JSON.stringify(prog), before, "la mission ne réécrit rien");
      prog[s.act + ":" + s.id] = Object.assign(lv(1), { last: new Date().toISOString() });
      if (s.pass) Z.passAdd(p.pp, s.pass.key, p.per, E.multSide(prog, p, Date.now()).left);
    }
    assert.equal(seq[0], "mult:x1@" + pals[1].id + " 1/2"); assert.equal(seq[1], "mult:x2a@" + pals[1].id + " 2/2");
    assert.ok(/^addition:/.test(seq[2]), "puis les calculs du palier : " + seq.join(" → "));
    assert.equal(seq.filter(x => /^mult:/.test(x) && x.indexOf("@" + pals[1].id) > 0).length, 2, "deux étapes à ce palier, pas une de plus");
    assert.ok(!seq.some(x => x.indexOf("@" + pals[0].id) > 0), "aucun rattrapage au palier déjà fait");
    /* tout le CP fait : les tables continuent seules ; une révision « pas encore l’heure » est passée */
    const all = {}; E.gradeSteps("cp", {}, null, null, []).forEach(s => { all[s.act + ":" + s.id] = lv(1); });
    ["x1", "x2a", "x2b", "x2c", "x2d"].forEach(id => { all["mult:" + id] = lv(1); }); all["mult:x2e"] = Object.assign(lv(1), { last: new Date().toISOString() });
    p.pp = null;   /* élève qui reçoit les tables alors que tout son CP est fait : entrée « après le dernier palier » */
    assert.equal(E.multFrom({}, all, p, null), "+");
    const end = E.gradeMission("cp", {}, all, p, null, [], null, Date.now());
    assert.equal(end.next.suite, true, "parcours du CP fini : « à poursuivre »"); assert.equal(end.next.id, "x10a", "la révision de la table de 2 attend 3 jours : la table suivante d’abord");
    const card = E.multCard(all, p, Date.now()); assert.equal(card.total, 67); assert.equal(card.done, 6);
    /* mémoire des tables : le suivi des passages traverse le nettoyage et la fusion ; une mémoire ancienne (sans suivi) est inchangée */
    const mem = E.multClean({ f: { "2x3": [3, 3, 0, 4, 0, 1] }, sc: 4, c: 7, pp: { on: true, from: "n1", pass: { n2: 1, bad: 99 }, loop: { n1: true } } });
    assert.deepEqual(J(mem.pp), { on: true, from: "n1", pass: { n2: 1 }, loop: { n1: true } }); assert.equal(mem.sc, 4); assert.equal(mem.f["2x3"][0], 3);
    assert.equal(E.multClean({ f: { "2x3": [3, 3, 0, 4, 0, 1] }, sc: 4 }).pp, undefined, "mémoire ancienne : aucun suivi ajouté");
    const merged = E.multMerge({ pp: { on: true, from: "n1", pass: { n2: 1 }, loop: { n1: true } } }, { pp: { on: true, from: "n1", pass: { n2: 2 }, loop: {} } });
    assert.deepEqual(J(merged.pp), { on: true, from: "n1", pass: { n2: 2 }, loop: { n1: true } }, "fusion : rien n’est défait, le compteur le plus avancé gagne");
  });

  /* ======================= 2. Navigateur (faux serveurs) ======================= */
  const port = 8821, url = "http://127.0.0.1:" + port;
  const server = spawn("python3", ["-u", "-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")], { stdio: ["ignore", "pipe", "ignore"] });
  let browser;
  try {
    await require("./serveur_essai").pret(server, port);
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
    const local = p => { p.out = []; return p.route("**/*", r => { const u = r.request().url(); if (u.startsWith(url + "/")) return r.continue(); if (/supabase\.co/.test(u)) p.out.push(u); return r.abort(); }); };

    /* ---------------- Zoo de Lecture de l’élève (élève fictif « s-moi », classe c1) ---------------- */
    async function eleve(fixture, settings, vp) {
      const p = await browser.newPage({ viewport: vp || { width: 1024, height: 768 }, reducedMotion: "reduce" });
      p.errs = []; p.on("pageerror", e => p.errs.push(e.message)); await local(p);
      await p.addInitScript(a => { window.__progressFixture = a.f; if (a.s) window.__teacherSettingsFixture = a.s; if (window.speechSynthesis) window.speechSynthesis.speak = function () {}; }, { f: fixture, s: settings || null });
      await p.goto(url + "/zoo-test.html?sanscadeau=1");
      await p.waitForFunction(() => window.__t && window.__t.ses && window.__t.ses.sid);
      return p;
    }
    const msOf = p => p.evaluate(() => { const t = window.__t, ms = t.mission(t.ses.sid); return { sound: ms.sound ? ms.sound.id : null, kind: ms.kind, suite: !!ms.suite, steps: ms.steps.map(x => x.k + ":" + x.st) }; });
    const tag = m => (m.suite ? "+" : m.sound) + "/" + m.kind;
    const playInfer = async (p, good) => {
      await p.evaluate(() => {
        const t = window.__t, ms = t.mission(t.ses.sid);
        if (ms.kind !== "infer") throw new Error("la mission ne propose pas J’infère : " + ms.kind);
        const b = Array.from(document.querySelectorAll("#v-home .go-next")).filter(x => x.offsetParent !== null && /infère/i.test(x.textContent))[0];   /* pas la roue gagnée à la série d’avant */
        if (!b) throw new Error("gros bouton de « Ma mission » introuvable");
        b.click();   /* le vrai gros bouton de « Ma mission » */
      });
      await p.waitForFunction(() => window.__t.IF.run && document.querySelector("#infer-body .if-choice"), null, { timeout: 10000 });
      return p.evaluate(good => {
      const t = window.__t;
      const ids = t.IF.run.list.map(x => x.id);
      for (let k = 0; t.IF.run && k < 10; k++) {
        const it = t.IF.run.list[t.IF.run.i], b = document.querySelectorAll("#infer-body .if-choice")[good ? it.ok : (it.ok + 1) % it.a.length];
        b.disabled = false; b.click(); document.querySelector("#infer-body .go-next").click();
      }
      return ids;
      }, good);
    };
    const inferOf = p => p.evaluate(() => JSON.parse(JSON.stringify(window.__t.data.infer[window.__t.ses.sid] || {})));
    const wallet = p => p.evaluate(() => [window.__t.coins(window.__t.ses.sid), window.__t.data.wheels.length]);
    const serverProgress = async p => { await p.waitForTimeout(450); return p.evaluate(() => JSON.parse(JSON.stringify(window.__srv.me.progress))); };
    const goHome = p => p.evaluate(() => { window.__t.show("home"); });
    const OWN = { paths: { students: { "s-moi": { steps: LOOP_INFER } } }, reward: true };
    const withQuota = (cls, kid) => { const s = J(OWN); s.paths.perPass = { classes: cls ? { c1: { infer: cls } } : {}, students: kid ? { "s-moi": { infer: kid } } : {} }; return s; };

    await cas("L1", "Ma mission : le quota de la classe s’applique (2), l’exception de l’élève gagne (3), sans réglage une seule série", async () => {
      for (const [cls, kid, want] of [[2, 0, 2], [2, 3, 3], [0, 0, 1]]) {
        const p = await eleve(fxM(), withQuota(cls, kid)); let played = 0; const seen = [];
        const txt = await p.locator("#v-home").innerText();
        if (want > 1) assert.match(txt, new RegExp("série 1 sur " + want), "l’accueil annonce « série 1 sur " + want + " »");
        while (tag(await msOf(p)) === "m/infer" && played < 6) { seen.push(...await playInfer(p, true)); played++; await goHome(p); }
        assert.equal(played, want, "classe " + cls + ", élève " + kid + " : " + want + " série(s) à ce passage (jouées : " + played + ")");
        assert.equal(new Set(seen).size, want * 3, "aucune histoire proposée deux fois");
        assert.equal(tag(await msOf(p)), "r/phono", "puis le son suivant");
        assert.deepEqual(p.errs, []); await p.close();
      }
    });
    await cas("L2", "données historiques : Je lis terminé partout, 12 séries déjà écoutées, aucun compteur → J’infère reprend à la série 13, rien n’est remis à zéro", async () => {
      const probe = await eleve(progAt(ORDER.length), OWN); const all = await probe.evaluate(() => window.__t.data.sounds.map(s => s.id)); await probe.close();
      const fx = progAt(0); all.forEach(id => { ["s", "m", "t"].forEach(k => { fx.readOnce[id + ":" + k] = true; }); ["listen", "dictee", "phono", "compr"].forEach(k => { fx[k].done[id] = true; }); });
      const served = [], tmp = {}; for (let k = 0; k < 14; k++) INF.next(tmp, 3).forEach(id => { served.push(id); tmp[id] = 1; });   /* l’ordre réel de service : série après série (2 histoires + 1 phrase) */
      served.slice(0, 36).forEach(id => { fx.infer.res[id] = 1; }); fx.infer.tries = 12;   /* ancien format : ni pathPlan, ni compteur, ni passage noté */
      const p = await eleve(fx, OWN), m = await msOf(p);
      assert.equal(m.kind, "infer", "il reste des histoires : J’infère continue (" + JSON.stringify(m) + ")"); assert.equal(m.suite, true);
      assert.ok(!m.steps.some(s => /^read:/.test(s)), "aucune lecture relancée");
      assert.match(await p.locator("#v-home").innerText(), /À poursuivre/, "accueil « À poursuivre »");
      const w0 = await wallet(p), d0 = await inferOf(p), snap0 = await p.evaluate(() => { const t = window.__t, sid = t.ses.sid; return JSON.stringify([t.data.readOnce && t.data.readOnce[sid], t.data.listen[sid], t.data.dictee[sid], t.data.phono[sid]]); });
      const ids = await playInfer(p, true);
      assert.deepEqual(ids, served.slice(36, 39), "série 13 : les trois histoires suivantes, pas les premières");
      const d1 = await inferOf(p), w1 = await wallet(p);
      assert.equal(Object.keys(d1.res).length, 39, "36 réponses gardées + 3"); Object.keys(d0.res).forEach(k => assert.equal(d1.res[k], d0.res[k], "réponse ancienne gardée"));
      assert.deepEqual([w1[0] - w0[0], w1[1] - w0[1]], [2, 1], "série réussie : 2 pièces et 1 tour de roue, comme en classe");
      assert.equal(await p.evaluate(() => { const t = window.__t, sid = t.ses.sid; return JSON.stringify([t.data.readOnce && t.data.readOnce[sid], t.data.listen[sid], t.data.dictee[sid], t.data.phono[sid]]); }), snap0, "lecture, écoute, dictée, phonologie : rien n’a bougé");
      const saved = await serverProgress(p); await p.close();
      const p2 = await eleve(saved, OWN), m2 = await msOf(p2);
      assert.equal(tag(m2), "+/infer", "après rechargement : toujours « à poursuivre »");
      const ids2 = await playInfer(p2, false);
      assert.deepEqual(ids2, served.slice(39, 42), "série 14 : pas de doublon après rechargement");
      const w2 = await wallet(p2); assert.ok(w2[0] >= w1[0], "série ratée : aucune pièce perdue");
      assert.deepEqual(p2.errs, []); await p2.close();
    });
    await cas("L3", "changement de parcours au milieu d’un passage : J’infère retiré puis remis → réponses, pièces et sons gardés, reprise à la série suivante", async () => {
      let p = await eleve(fxM(), withQuota(0, 3));
      const first = await playInfer(p, true); await goHome(p);
      assert.equal(tag(await msOf(p)), "m/infer", "quota 3 : le passage continue après une série");
      const w1 = await wallet(p), saved1 = await serverProgress(p); await p.close();
      const off = J(OWN); off.paths.students["s-moi"].steps = LOOP_INFER.filter(a => a !== "infer");
      p = await eleve(saved1, off);
      const mOff = await msOf(p); assert.notEqual(mOff.kind, "infer", "J’infère retiré : plus proposé");
      const dOff = await inferOf(p); assert.equal(Object.keys(dOff.res).length, 3, "ses réponses sont gardées");
      assert.deepEqual(await wallet(p), w1, "pièces et roues gardées");
      const saved2 = await serverProgress(p); await p.close();
      p = await eleve(saved2, withQuota(0, 2));
      /* règle existante gardée : une activité rallumée repart du son en cours (« r »), sans rattrapage sur « m » */
      const mOn = await msOf(p); assert.equal(mOn.sound, "r"); assert.ok(mOn.steps.indexOf("infer:wait") >= 0, "J’infère remis : de nouveau dans la boucle du son en cours (" + JSON.stringify(mOn) + ")");
      const dOn = await inferOf(p); assert.equal(Object.keys(dOn.res).length, 3); first.forEach(id => assert.equal(dOn.res[id], 1, "réponse gardée"));
      const nextIds = await p.evaluate(() => window.ZooInfer.next(window.__t.data.infer[window.__t.ses.sid].res, 3));
      assert.equal(nextIds.filter(id => first.indexOf(id) >= 0).length, 0, "il reprendra à la série suivante, jamais les histoires déjà faites");
      const cardNow = await p.evaluate(() => { const c = window.ZooInfer.card(window.__t.data.infer[window.__t.ses.sid]); return [c.seen, c.next, c.total]; });
      assert.deepEqual(cardNow, [1, 1, 48], "carte : 1 série faite sur 48, reprise à la série 2");
      assert.deepEqual(await wallet(p), w1, "pièces et roues gardées");
      assert.deepEqual(p.errs, []); await p.close();
    });
    await cas("L4", "téléphone 375 × 667 : l’accueil avec « série 1 sur 3 » tient dans l’écran, gros bouton visible", async () => {
      const p = await eleve(fxM(), withQuota(0, 3), { width: 375, height: 667 });
      const b = p.locator("#v-home .go-next").first(); await b.waitFor();
      const box = await b.boundingBox(), over = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert.ok(box && box.width > 150 && box.x >= 0 && box.x + box.width <= 376, "gros bouton dans l’écran"); assert.ok(over <= 1, "pas de défilement horizontal (" + over + ")");
      await p.close();
    });

    /* ---------------- Zoo de Calcul de l’élève (élève fictif « s1 », classe c1, en CP) ---------------- */
    const PALS = E.paliers(), P1 = PALS[1].id;
    const startLevels = () => { const o = {}; PALS[0].steps.forEach(s => { o[s.act + ":" + s.id] = lv(1); }); o["nombres:" + P1] = lv(1); return o; };
    const TEACH = (per) => ({ sfx: false, reward: true, calcPaths: { classes: {}, students: { s1: { steps: ["nombres", "mult", "addition", "soustraction"], all: ["nombres", "mult", "addition", "soustraction"] } }, perPass: per ? { students: { s1: { mult: per } } } : undefined } });
    async function calc(fx, doc, vp) {
      const ctx = await browser.newContext({ viewport: vp || { width: 1024, height: 768 }, reducedMotion: "reduce" });
      const p = await ctx.newPage(); p.errs = []; p.on("pageerror", e => p.errs.push(e.message)); await local(p);
      await p.addInitScript(a => {
        window.__labFixture = a.fx;
        window.SpeechSynthesisUtterance = function (t) { this.text = t; };
        try { Object.defineProperty(window, "speechSynthesis", { value: { speak: function (u) { if (u.onend) setTimeout(u.onend, 5); }, cancel: function () {}, getVoices: function () { return []; }, speaking: false, pending: false, addEventListener: function () {} }, configurable: true }); } catch (e) {}
        window.__labSeed = function (lab) { var d = a.doc || {}; lab.realWallet = { coins: d.coins || 0, credits: d.credits || 0 }; lab.doc = Object.assign({}, d); delete lab.doc.coins; delete lab.doc.credits; };   /* portefeuille de l’élève : pièces et parties de classe */
      }, { fx, doc: doc || null });
      await p.goto(url + "/labo-calcul-test.html?x=1");
      await p.locator(".home-next, .big-btn").first().waitFor({ timeout: 20000 });
      await sleep(400);
      return p;
    }
    const homeC = async p => {
      if (!(await p.locator(".home-next").first().isVisible().catch(() => false))) { await p.evaluate(() => { const b = document.querySelector('[data-go="home"]'); if (b) b.click(); }); await sleep(450); }
      await p.locator(".home-next").first().waitFor({ timeout: 15000 });
      return p.evaluate(() => { const b = document.querySelector(".home-next"), c = b.cloneNode(true), sm = c.querySelector("small"); if (sm) sm.remove(); const h = document.querySelector(".side-hint"), t = document.querySelector(".card h2"); return { btn: c.textContent.trim(), sub: b.querySelector("small") ? b.querySelector("small").textContent.trim() : "", hint: h ? h.textContent.trim() : "", title: t ? t.textContent.trim() : "" }; });
    };
    const curQ = p => p.evaluate(() => { const R = window.__R, q = R && R.qs && R.qs[R.i]; return q && document.querySelector(".mult-eq") ? JSON.parse(JSON.stringify({ i: R.i, lv: R.lv, type: q.type, a: q.a, b: q.b, answer: q.answer })) : null; });
    const tapN = (p, v) => p.locator(".choices .choice:not([disabled])", { hasText: new RegExp("^" + v + "$") }).first().click();
    /* une série de tables jouée par les vrais boutons, toutes les réponses justes, puis éclosion / roue jusqu’au bilan */
    async function playTables(p) {
      await p.locator(".home-next").first().click(); await sleep(300);
      if (await p.locator(".mult-demo").count()) { await p.locator(".mult-demo .go-next").first().click({ force: true }); await sleep(250); }
      let lvl = null;
      for (let g = 0; g < 20; g++) {
        let q = null; for (let w = 0; w < 50 && !(q = await curQ(p)); w++) await sleep(100);
        if (!q) break; lvl = q.lv;
        if (q.type === "pair") { await tapN(p, q.a); await sleep(60); await tapN(p, q.b); } else await tapN(p, q.answer);
        for (let w = 0; w < 60; w++) { await sleep(100); const nx = await curQ(p); if (!nx || nx.i !== q.i) break; }
      }
      for (let k = 0; k < 120; k++) {
        await sleep(150);
        const st = await p.evaluate(() => {
          const vis = x => !!x && !x.hidden && x.offsetParent !== null;
          const evo = document.querySelector(".evo"), go = evo && evo.querySelector(".evo-acts .go-next"), hub = document.querySelector(".reward-wheel-hub");
          let done = null; Array.from(document.querySelectorAll("#view button")).forEach(b => { if (b.textContent === "Continuer" && vis(b)) done = b; });
          if (document.querySelector(".bstars")) return "bilan";
          if (evo) { if (go && vis(go)) { go.click(); return "evo"; } const stg = evo.querySelector(".evo-stage"); if (stg) stg.click(); return "evo"; }
          if (done && hub) { done.click(); return "roue"; }
          if (hub && vis(hub) && !hub.disabled) { hub.click(); return "roue"; }
          return "attente";
        });
        if (st === "bilan") break;
      }
      await sleep(900);   /* envoi de la mémoire des tables et du suivi des passages */
      return lvl;
    }
    const labOf = p => p.evaluate(() => { const L = window.__lab; return JSON.parse(JSON.stringify({ me: L.me, doc: Object.assign({}, L.doc || {}, { coins: L.realWallet.coins, credits: L.realWallet.credits }), wallet: L.realWallet, pending: L.pending, drift: L.walletDrift })); });

    let afterTables = null;
    await cas("C1", "Zoo de Calcul, élève de CP : les tables arrivent à leur place dans le palier, 2 séries par passage jouées par les vrais boutons, puis le calcul du CP", async () => {
      const p = await calc({ me: { levels: startLevels(), hist: [], nums: {}, calcs: {} }, settings: {}, teacher: TEACH(2), assignments: {} }, { coins: 7, credits: 2 });
      const l0 = await labOf(p), h1 = await homeC(p);
      assert.match(h1.btn, /Multiplication|Tables?/i, "gros bouton : les tables (" + JSON.stringify(h1) + ")"); assert.match(h1.sub, /Multiplier par 1/); assert.equal(h1.hint, "Les tables : série 1 sur 2");
      assert.equal(await playTables(p), "x1");
      const h2 = await homeC(p); assert.match(h2.sub, /Table de 2/); assert.equal(h2.hint, "Les tables : série 2 sur 2");
      assert.equal(await playTables(p), "x2a");
      const h3 = await homeC(p);
      assert.match(h3.btn, /Addition/, "quota atteint : retour au calcul du CP (" + JSON.stringify(h3) + ")"); assert.equal(h3.hint, "");
      const l1 = await labOf(p);
      assert.ok(l1.me.levels["addition:x1"] && l1.me.levels["addition:x1"].ok >= 1 && l1.me.levels["addition:x2a"].ok >= 1, "séries rangées par le serveur comme les tables du CE1");
      Object.keys(l0.me.levels).forEach(k => assert.deepEqual(l1.me.levels[k], l0.me.levels[k], "progrès du CP inchangés : " + k));
      assert.ok(l1.doc && l1.doc.mult && l1.doc.mult.pp, "suivi des passages enregistré avec la mémoire des tables");
      assert.equal(l1.doc.mult.pp.from, P1); assert.equal(l1.doc.mult.pp.loop[P1], true, "passage du palier noté");
      assert.ok(Object.keys(l1.doc.mult.f).length >= 6, "mémoire des faits (puzzle) alimentée");
      assert.ok(l1.wallet.coins + l1.pending >= 7, "aucune pièce de classe perdue : " + JSON.stringify([l0.wallet, l1.wallet, l1.pending])); assert.ok(l1.wallet.credits >= 2, "parties gardées (la roue peut en ajouter)"); assert.equal(l1.drift, 0, "le portefeuille n’est jamais réécrit par la sauvegarde des tables");
      assert.deepEqual(p.errs, []); afterTables = l1; await p.context().close();
    });
    await cas("C2", "rechargement : le passage fait n’est pas reproposé, la mémoire des tables est relue ; au palier suivant, les tables reprennent à l’étape suivante", async () => {
      assert.ok(afterTables, "C1 d’abord");
      const p = await calc({ me: afterTables.me, settings: {}, teacher: TEACH(2), assignments: {} }, afterTables.doc);
      const h = await homeC(p); assert.match(h.btn, /Addition/, "après rechargement : pas de troisième série de tables (" + JSON.stringify(h) + ")");
      const st = await p.evaluate(() => { const E = window.CalcEngine; return E.multStats(JSON.parse(JSON.stringify(window.__lab.doc.mult))).seen; });
      assert.ok(st > 0, "puzzle : faits déjà vus relus");
      await p.context().close();
      /* palier suivant atteint (tout le palier en cours réussi) : les tables reviennent, à l’étape d’après */
      const me = J(afterTables.me); PALS[1].steps.forEach(s => { me.levels[s.act + ":" + s.id] = lv(1); }); me.levels["nombres:" + PALS[2].id] = lv(1);
      const q = await calc({ me, settings: {}, teacher: TEACH(2), assignments: {} }, afterTables.doc);
      const h2 = await homeC(q); assert.match(h2.sub, /Table de 2/); assert.equal(h2.hint, "Les tables : série 1 sur 2");
      await q.locator(".home-next").first().click(); let q1 = null; for (let w = 0; w < 60 && !(q1 = await curQ(q)); w++) { if (await q.locator(".mult-demo").count()) await q.locator(".mult-demo .go-next").first().click({ force: true }).catch(() => {}); await sleep(100); }
      assert.equal(q1 && q1.lv, "x2b", "au palier suivant : l’étape d’après (x2b), ni x1 ni x2a une seconde fois");
      await q.context().close();
    });
    await cas("C3", "non-régression : même élève sans ce parcours (ou tables seulement dans le parcours de la classe) → mission du CP, aucune table, rien d’écrit en plus", async () => {
      for (const teacher of [{ sfx: false }, { sfx: false, calcPaths: { classes: { c1: { steps: ["nombres", "addition", "soustraction", "mult"], all: ["nombres", "addition", "soustraction", "mult"] } }, students: {} } }]) {
        const p = await calc({ me: { levels: startLevels(), hist: [], nums: {}, calcs: {} }, settings: {}, teacher, assignments: {} }, { coins: 0, credits: 0 });
        const h = await homeC(p); assert.match(h.btn, /Addition/, JSON.stringify(h)); assert.equal(h.hint, "");
        const l = await labOf(p); assert.ok(!l.doc.mult || !l.doc.mult.pp, "aucun suivi de tables écrit pour lui");
        assert.deepEqual(p.errs, []); await p.context().close();
      }
    });
    await cas("C4", "téléphone 375 × 667 : l’accueil des tables en parallèle tient dans l’écran", async () => {
      const p = await calc({ me: { levels: startLevels(), hist: [], nums: {}, calcs: {} }, settings: {}, teacher: TEACH(3), assignments: {} }, { coins: 0, credits: 0 }, { width: 375, height: 667 });
      const h = await homeC(p); assert.equal(h.hint, "Les tables : série 1 sur 3");
      const over = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); assert.ok(over <= 1, "pas de défilement horizontal (" + over + ")");
      await p.context().close();
    });

    /* ---------------- Espace enseignant ---------------- */
    async function teacher(setup, arg) {
      const ctx = await browser.newContext({ viewport: { width: 1300, height: 950 }, reducedMotion: "reduce" });
      const p = await ctx.newPage(); p.errs = []; p.on("pageerror", e => p.errs.push(e.message)); await local(p);
      await p.addInitScript(f => { localStorage.setItem("sb-test-auth-token", JSON.stringify({ access_token: "x" })); if (f) window.__carteFixture = f; }, arg && arg.carte || null);
      await p.goto(url + "/enseignants-test.html?teacher=1&role=teacher&pedago=1" + (arg && arg.q || ""), { waitUntil: "domcontentloaded", timeout: 60000 });
      await p.waitForFunction(() => window.CalcTeacher && window.CalcTeacher.simKit && window.__lab);
      if (setup) await p.evaluate(setup, arg && arg.data || null);
      await p.locator('.teacher-nav [data-tab="pedagogie"]').evaluate(el => el.click());
      await p.locator(".pb-kid").first().waitFor();
      return p;
    }
    const kid = async (p, name) => { await p.locator(".pb-kid", { hasText: name }).first().click(); await p.locator(".pb-c1reg").waitFor(); };
    const settingsOf = p => p.evaluate(() => JSON.parse(JSON.stringify(window.__auth.zooSettings.settings || {})));
    const written = p => p.evaluate(() => JSON.stringify([window.__auth.progress, window.__lab.me, window.__lab.assignments, window.__lab.calls.filter(x => /submit|spin|assign$|claim|save/.test(x))]));
    const maths = p => p.locator(".pb-c1card", { hasText: "Maths" });
    const frameSim = p => p.evaluate(() => { const f = Array.from(document.querySelectorAll(".pv-frame")).filter(f => { try { return /labo-calcul/.test(f.contentWindow.location.pathname); } catch (e) { return false; } })[0]; return JSON.parse(JSON.stringify(f.contentWindow.ZooSim.state())); });

    await cas("T1", "fiche (français) : carte J’infère « 0 série réussie sur 48 », quota réglé pour l’élève seulement, aperçu « 2 séries », retour « comme la classe » ; aucun progrès touché", async () => {
      const p = await teacher(null, { carte: { gs: ["p3"], progress: { p0: progAt(6) } }, q: "&deuxclasses=1" });
      const g0 = await p.evaluate(() => JSON.stringify(window.__auth.progress));
      await p.locator(".pb-kid", { hasText: "Lucas" }).first().click(); await p.locator(".pb-c1sel").first().waitFor();
      await p.locator('[data-pv="edit"]').click(); await p.locator(".pv-seq").waitFor({ timeout: 30000 });
      await p.locator('.pv-add[data-pos="4"]').click(); await p.locator('.pv-opt[data-act="infer"]').click();
      const card = p.locator('.pv-card[data-act="infer"]');
      assert.match((await card.innerText()).replace(/\s+/g, " "), /0 série réussie sur 48/);
      await card.locator("select.pv-quota").selectOption("2");
      await p.waitForFunction(() => { const s = window.__auth.zooSettings.settings; return s.paths && s.paths.perPass && s.paths.perPass.students && s.paths.perPass.students.p0; }, null, { timeout: 15000 });
      const s1 = await settingsOf(p);
      assert.deepEqual([s1.paths.perPass.students, s1.paths.perPass.classes || {}], [{ p0: { infer: 2 } }, {}], "seulement Lucas, seulement J’infère");
      await p.waitForFunction(() => /2 séries/.test((document.querySelector('.pv-seq li[data-kind="infer"]') || {}).textContent || ""), null, { timeout: 30000 });
      assert.equal(await p.locator('.pv-seq li[data-kind="infer"]').count(), 1, "aperçu : les séries du passage sur une seule ligne");
      await p.locator('.pv-card[data-act="infer"] .pv-qback').click();
      await p.waitForFunction(() => { const s = window.__auth.zooSettings.settings; return !(s.paths && s.paths.perPass); }, null, { timeout: 15000 });
      assert.equal(await p.evaluate(() => JSON.stringify(window.__auth.progress)), g0, "aucun progrès modifié");
      assert.deepEqual(p.errs, []); await p.context().close();
    });

    await cas("T5", "parcours de la CLASSE (français) : J’infère ajouté, « 2 séries à chaque son » enregistré pour la classe ; l’exception d’un élève n’est pas touchée", async () => {
      const p = await teacher(() => { window.pedaPaths.perPass = { classes: {}, students: { p1: { infer: 4 } } }; }, { carte: { gs: ["p3"], progress: { p0: progAt(6) } }, q: "&deuxclasses=1" });
      const g0 = await p.evaluate(() => JSON.stringify(window.__auth.progress));
      await p.locator(".pb-view", { hasText: "Pilotage du parcours FRANÇAIS" }).click();
      const add = p.locator('#pathBody [data-add="infer"]'); await add.waitFor({ timeout: 15000 }); await add.click();
      const sel = p.locator("#pathBody select.path-quotasel"); await sel.waitFor({ timeout: 15000 });
      assert.equal(await sel.inputValue(), "1", "sans réglage : une série à chaque son");
      await sel.selectOption("2");
      await p.waitForFunction(() => { const s = window.__auth.zooSettings.settings, q = s.paths && s.paths.perPass; return q && Object.keys(q.classes || {}).length; }, null, { timeout: 15000 });
      const s1 = await settingsOf(p), cls = Object.keys(s1.paths.perPass.classes);
      assert.equal(cls.length, 1); assert.deepEqual(s1.paths.perPass.classes[cls[0]], { infer: 2 }); assert.deepEqual(s1.paths.perPass.students, { p1: { infer: 4 } }, "exception de l’élève gardée");
      assert.ok(s1.paths.classes[cls[0]].steps.indexOf("infer") >= 0, "J’infère dans le parcours de la classe");
      assert.equal(await p.evaluate(() => JSON.stringify(window.__auth.progress)), g0, "aucun progrès modifié");
      assert.deepEqual(p.errs, []); await p.context().close();
    });

    const mathSetup = d => {
      window.pedaCalcPaths = Object.assign(window.pedaCalcPaths || { classes: {}, students: {} }, { students: Object.assign({}, (window.pedaCalcPaths || {}).students, { s1: { steps: ["nombres", "mult", "addition", "soustraction"], all: ["nombres", "mult", "addition", "soustraction"] } }) });
      if (d.per) window.pedaCalcPaths.perPass = { students: { s1: { mult: d.per } } };
      window.__lab.teacherProgress = { s1: { levels: d.levels, hist: [], nums: {}, calcs: {} } };
    };
    await cas("T2", "fiche (maths), ▶️ Simuler : pas à pas, le simulateur propose la même chose que « Ma mission » de l’élève (tables 1/2, 2/2, puis addition) ; rien d’écrit", async () => {
      const p = await teacher(mathSetup, { data: { per: 2, levels: startLevels() } });
      await kid(p, "lea");
      const w0 = await written(p), sA = await settingsOf(p);
      await maths(p).locator('[data-pv="sim"]').click(); await p.locator(".pv-ms").waitFor({ timeout: 30000 });
      /* la vraie page de l’élève, partie du même état */
      const real = await calc({ me: { levels: startLevels(), hist: [], nums: {}, calcs: {} }, settings: {}, teacher: TEACH(2), assignments: {} }, { coins: 0, credits: 0 });
      const trace = [];
      for (let i = 0; i < 3; i++) {
        const a = await frameSim(p), b = await homeC(real);
        const simSub = String(a.sub || "").split(" · série ")[0], simHint = a.pass && a.pass.of > 1 ? "Les tables : série " + a.pass.n + " sur " + a.pass.of : "";
        assert.equal(a.btn.replace(/\s+/g, " ") + " | " + simSub, b.btn.replace(/\s+/g, " ") + " | " + b.sub, "pas " + i + " : même bouton, même étape");
        assert.equal(simHint, b.hint, "pas " + i + " : même repère de passage");
        trace.push(a.key);
        if (i < 2) { await playTables(real); await p.locator('[data-sim="ok"]').click(); await sleep(200); }
      }
      assert.deepEqual(trace.slice(0, 2), ["mult:x1", "mult:x2a"]); assert.match(trace[2], /^addition:/);
      assert.equal(await written(p), w0, "simulation : ni progression, ni série, ni roue, ni pièce"); assert.deepEqual(await settingsOf(p), sA, "simulation : aucun réglage écrit");
      assert.deepEqual(p.out, [], "aucun appel au serveur de données");
      assert.deepEqual(p.errs, []); await real.context().close(); await p.context().close();
    });
    await cas("T3", "fiche (maths), ✏️ Modifier un palier : carte des tables « 2 étapes validées sur 67 », quota par passage enregistré pour l’élève seulement ; progrès et pièces intacts", async () => {
      const lvls = startLevels(); lvls["mult:x1"] = lv(1); lvls["mult:x2a"] = lv(1);
      const wire = {}; Object.keys(lvls).forEach(k => { const a = k.split(":"), w = E.wire(a[0], a[1]); wire[w.activity + ":" + w.level] = lvls[k]; });
      const p = await teacher(mathSetup, { data: { per: 0, levels: wire } });
      await kid(p, "lea");
      const w0 = await written(p);
      await maths(p).locator('[data-pv="edit"]').click(); await p.locator(".pv-seq").waitFor({ timeout: 30000 });
      const card = p.locator('.pv-card[data-act="mult"]'); await card.waitFor({ timeout: 15000 });
      assert.match((await card.innerText()).replace(/\s+/g, " "), /2 étapes validées sur 67/, "carte : total et déjà validées");
      assert.equal(await card.locator("select.pv-quota").inputValue(), "1", "sans réglage : une étape par passage");
      await card.locator("select.pv-quota").selectOption("3");
      await p.waitForFunction(() => { const s = window.__auth.zooSettings.settings; return s.calcPaths && s.calcPaths.perPass && s.calcPaths.perPass.students && s.calcPaths.perPass.students.s1; }, null, { timeout: 15000 });
      const s1 = await settingsOf(p);
      assert.deepEqual([s1.calcPaths.perPass.students, s1.calcPaths.perPass.classes || {}], [{ s1: { mult: 3 } }, {}], "seulement cet élève, seulement les tables");
      assert.equal(await written(p), w0, "ni progression ni pièce touchées");
      assert.deepEqual(p.errs, []); await p.context().close();
    });
    await cas("T4", "« Changer son parcours » (maths) d’un élève de CP : « + Tables de multiplication (en parallèle) » proposé ; l’ajouter n’écrit que pour lui", async () => {
      const p = await teacher(d => { window.__lab.teacherProgress = { s1: { levels: d.levels, hist: [], nums: {}, calcs: {} } }; }, { data: { levels: startLevels() } });
      await kid(p, "lea");
      const w0 = await written(p);
      await p.locator(".pb-c1big.b2").click();
      const pick = p.locator(".pb-c1pick button", { hasText: /Maths/i }); if (await pick.count()) await pick.first().click();
      await p.locator(".pb-lockpath").waitFor({ timeout: 15000 });
      const add = p.locator('.pb-lockpath [data-add="mult"]'); await add.waitFor({ timeout: 15000 });
      assert.match(await add.innerText(), /en parallèle/);
      await add.click();
      await p.waitForFunction(() => { const s = window.__auth.zooSettings.settings; return s.calcPaths && s.calcPaths.students && s.calcPaths.students.s1 && s.calcPaths.students.s1.steps.indexOf("mult") >= 0; }, null, { timeout: 15000 });
      const s1 = await settingsOf(p);
      assert.deepEqual(Object.keys(s1.calcPaths.students), ["s1"], "seulement cet élève"); assert.deepEqual(s1.calcPaths.classes || {}, {}, "la classe n’est pas touchée");
      assert.ok(await p.locator('.pb-lockpath [data-act="mult"], .pb-lockpath .calc-flow-rail').count() > 0, "le bloc reste affiché dans son parcours");
      assert.equal(await written(p), w0, "aucun progrès modifié");
      assert.deepEqual(p.errs, []); await p.context().close();
    });
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
  console.log(fails ? "\n" + fails + " ÉCHEC(S) sur " + n + " cas" : "\nTOUT EST BON : " + n + " cas");
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
