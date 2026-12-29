/* Recette du cahier « Parcours personnalisables » (17/12/2026) — tests seulement, aucun code fonctionnel touché.
   Faux serveurs et élèves fictifs uniquement ; tout accès hors de 127.0.0.1 est coupé.

     python3 tools/build_test_pages.py && node tools/test_parcours_personnalisables.js            # [VERT]   doit réussir sur main
     ATTENDU=1     node tools/test_parcours_personnalisables.js                                   # + [ATTENDU]  comportements du cahier encore absents (échouent sur main)
     PREEXISTANT=1 node tools/test_parcours_personnalisables.js                                   # + [PRÉEXISTANT] échecs déjà présents sur main, reproduits

   Trois familles, jamais mélangées :
   - VERT : comportement actuel conforme au cahier (non-régression). Un échec ici = régression → code de sortie 1.
   - ATTENDU : ce que le cahier demande et que main ne fait pas encore. Assertions telles que le cahier les écrit (non édulcorées).
     Lancées seulement avec ATTENDU=1 (sinon simplement listées) : elles ne font pas échouer un lancement ordinaire.
   - PRÉEXISTANT : échecs constatés sur main avant ce lot (recette GS T03 et T13). Lancés seulement avec PREEXISTANT=1.
   Le seul endroit où un ATTENDU suppose une forme de données est la fonction poserExercicesParPassage (proposition, à adapter au contrat retenu
   par la personne qui implémente ; les assertions qui suivent ne dépendent que de « Ma mission »). */
"use strict";
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.join(__dirname, "..");
const RUN_ATTENDU = process.env.ATTENDU === "1", RUN_PRE = process.env.PREEXISTANT === "1";
const results = [];   /* [famille, id, ok|null, texte] */
async function cas(fam, id, label, fn) {
  if ((fam === "ATTENDU" && !RUN_ATTENDU) || (fam === "PRÉEXISTANT" && !RUN_PRE)) { results.push([fam, id, null, label]); console.log("  · [" + fam + "] " + id + " non lancé : " + label); return; }
  try { await fn(); results.push([fam, id, true, label]); console.log("  ✓ [" + fam + "] " + id + " " + label); }
  catch (e) { results.push([fam, id, false, label]); console.log("  ✗ [" + fam + "] " + id + " " + label + "\n      " + String(e && e.message || e).split("\n").slice(0, 8).join("\n      ")); }
}

/* ---------- jeux d’essai fictifs ---------- */
const ORDER = ["voy", "voy2", "l", "f", "ch", "s", "m", "r", "n", "v"];
/* les n premiers sons entièrement faits (même forme que tools/test_parcours_cp_visuel.js) */
function progAt(n, extra) {
  const ids = ORDER.slice(0, n), readOnce = {}, done = {};
  ids.forEach(id => { done[id] = true; ["s", "m", "t"].forEach(k => { readOnce[id + ":" + k] = true; }); });
  const part = () => ({ passes: {}, done: Object.assign({}, done), tries: n });
  return Object.assign({ results: [], reviews: [], readOnce, listen: part(), dictee: part(), phono: part(), compr: part(), infer: { res: {}, loop: {}, tries: 0 }, xact: {}, ductus: {}, decomp: {}, pathPlan: null }, extra || {});
}
/* boucle CP du cahier : J’infère inséré juste après « Je lis » */
const LOOP_INFER = ["phono", "listen", "write", "read", "infer", "compr"];
/* son « m » fait sauf J’infère, insertion posée pendant que l’élève était sur « m » (progress.pathPlan.from.infer = "m").
   Sans ce repère, le Zoo note l’ajout au son en cours au premier chargement (« r », puisque « m » est fini) et ne le fait pas rattraper sur « m ». */
function fxM() {
  const fx = progAt(6, { pathPlan: { steps: LOOP_INFER, from: { infer: "m" } } });
  fx.readOnce["m:s"] = fx.readOnce["m:m"] = fx.readOnce["m:t"] = true; ["listen", "dictee", "phono"].forEach(k => { fx[k].done.m = true; });
  return fx;
}
/* PROPOSITION de contrat (ATTENDU seulement) : nombre d’exercices de l’activité insérée à terminer à chaque passage, par élève.
   Ce n’est ni un quota de réussites ni un réglage de fréquence. À remplacer par la forme retenue ; ne pas toucher aux assertions. */
function poserExercicesParPassage(settings, eleve, act, n) {
  settings.paths = settings.paths || {};
  settings.paths.perPass = settings.paths.perPass || { students: {} };
  (settings.paths.perPass.students[eleve] = settings.paths.perPass.students[eleve] || {})[act] = n;
  return settings;
}

(async () => {
  console.log("Recette « Parcours personnalisables »" + (RUN_ATTENDU ? " + ATTENDU" : "") + (RUN_PRE ? " + PRÉEXISTANT" : ""));
  /* ======================= 1. Règles pures (sans navigateur) ======================= */
  const sb = { window: {} }; vm.createContext(sb);
  ["exo-data.js", "inferences.js"].forEach(f => vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), sb));
  const X = sb.window.ZooExo, INF = sb.window.ZooInfer, G = require(path.join(ROOT, "gs-carte.js")).ZooGSCarte || require(path.join(ROOT, "gs-carte.js"));
  const E = require(path.join(ROOT, "calcul", "engine.js")), J = v => JSON.parse(JSON.stringify(v));

  await cas("VERT", "R1", "héritage Lecture : élève > classe > habituel ; une boucle par son n’existe que pour son élève et son son", () => {
    const P = { classes: { c1: { steps: ["read", "compr"] } }, students: { a: { steps: LOOP_INFER } }, bySound: { students: { a: { m: ["read", "infer"] } } } };
    assert.deepEqual(J(X.pathFor(P, "a", "c1")), LOOP_INFER, "élève personnalisé : sa boucle");
    assert.deepEqual(J(X.pathFor(P, "b", "c1")), ["read", "compr"], "autre élève : hérite du modèle de la classe");
    assert.deepEqual(J(X.pathFor(P, "b", "c9")), J(X.PATH_ACTS), "classe sans modèle : parcours habituel");
    assert.deepEqual(J(X.pathBySoundFor(P, "a", "c1")), { m: ["read", "infer"] });
    assert.deepEqual(J(X.pathBySoundFor(P, "b", "c1")), {}, "rien ne déborde sur un autre élève");
    const P2 = J(P); P2.classes.c1.steps = ["listen", "read"];
    assert.deepEqual(J(X.pathFor(P2, "a", "c1")), LOOP_INFER, "changer le modèle de la classe ne touche pas l’élève personnalisé");
    assert.deepEqual(J(X.pathClean(["infer", "compr", "read"])), ["infer", "read", "compr"], "« Je comprends » reste après « Je lis », J’infère garde sa place");
  });
  await cas("VERT", "R2", "retirer / restaurer : une activité rallumée repart du son en cours, sans rattrapage ni perte", () => {
    const plan1 = X.pathPlanNext(null, ["phono", "listen", "write", "read"], "m");
    const plan2 = X.pathPlanNext(plan1, LOOP_INFER, "r");
    const ids = ORDER;
    assert.equal(plan2.from.infer, "r", "J’infère ajouté au son r : compte à partir de r");
    assert.equal(X.pathNeeds(LOOP_INFER, plan2, ids, "m", "infer"), false, "pas de rattrapage sur m");
    assert.equal(X.pathNeeds(LOOP_INFER, plan2, ids, "n", "infer"), true);
    assert.equal(X.pathNeeds(LOOP_INFER, plan2, ids, "m", "read"), true, "les activités déjà là ne changent pas");
  });
  await cas("VERT", "R3", "GS : anciens réglages de fréquence (rep 0 / 1 / 2) et cheminement Ductus conservés au nettoyage", () => {
    const raw = { students: { k: [{ id: "a1", act: "infer", at: "g1", after: "cap", rep: 0 }, { id: "a2", act: "debut", at: "g1", after: "", rep: 1 }, { id: "a3", act: "ductus", at: "g2", after: "cap", rep: 2, mode: "complet" }] } };
    const c = J(G.clean(raw));
    assert.deepEqual(c.students.k.map(x => x.rep), [0, 1, 2]);
    assert.equal(c.students.k[2].mode, "complet");
    const ids = ["prenom", "g1", "g2", "g3", "g4"];
    assert.deepEqual(ids.map(g => G.applies(c.students.k[0], ids, g)), [false, true, false, false, false], "rep 0 = cette étape");
    assert.deepEqual(ids.map(g => G.applies(c.students.k[1], ids, g)), [false, true, true, true, true], "rep 1 = chaque étape dès g1");
    assert.deepEqual(ids.map(g => G.applies(c.students.k[2], ids, g)), [false, false, true, false, true], "rep 2 = une étape sur deux");
  });
  await cas("VERT", "R4", "GS : passage fait = pas de doublon ; activité terminée = sautée ; « À poursuivre » reprend au palier suivant, à tour de rôle", () => {
    const Env = { exo: X, infer: INF }, ins = { id: "a1", act: "infer", at: "g1", after: "cap", rep: 0 };
    const P = { infer: { res: {}, loop: {} } };
    assert.equal(G.insState(ins, "g1", [], P, null, Env).st, "todo");
    P.infer.loop["gs:g1:a1"] = true;
    assert.equal(G.insState(ins, "g1", [], P, null, Env).st, "done", "passage fait : pas proposé une 2e fois");
    const all = {}; INF.ITEMS.forEach(x => { all[x.id] = 1; });
    assert.equal(G.insState(ins, "g2", [], { infer: { res: all, loop: {} } }, null, Env).st, "skip", "J’infère terminé : sauté");
    const res = {}; INF.ITEMS.slice(0, 36).forEach(x => { res[x.id] = 1; });   /* 12 séries faites */
    const s = G.suite([ins, { id: "a2", act: "debut", at: "g1", after: "", rep: 0 }], { infer: { res, loop: {} }, xact: {} }, null, Env, "infer");
    assert.deepEqual(s.map(x => x.act), ["debut", "infer"], "à tour de rôle : la suivante de la dernière jouée d’abord");
    assert.equal(s[1].pal.next, 12, "J’infère reprend à la série 13 (index 12), pas à zéro");
  });
  await cas("VERT", "R5", "Maths : héritage par élève sans débordement ; élève CE1 : un seul parcours de tables (aucune étape en double)", () => {
    const PW = { classes: { c: { steps: ["nombres", "mult"] } }, students: { a: { steps: ["nombres", "addition", "mult"] } } };
    assert.equal(E.pathFor(PW, "a", "c", true, "ce1").join(), "nombres,addition,mult");
    assert.equal(E.pathFor(PW, "b", "c", true, "ce1").join(), "nombres,mult", "autre élève : modèle de la classe");
    const native = E.ce1Steps(null);
    [null, E.pathFor(PW, "b", "c", true, "ce1"), E.pathClean(["nombres", "mult", "mult"])].forEach((p, i) => {
      const keys = E.gradeSteps("ce1", {}, p, null, native).map(s => s.act + ":" + s.id), mult = keys.filter(k => /^mult:/.test(k));
      assert.equal(new Set(keys).size, keys.length, "cas " + i + " : aucune étape en double");
      assert.equal(mult.length, 67, "cas " + i + " : les 67 étapes des tables, une seule fois (" + mult.length + ")");
    });
  });

  await cas("ATTENDU", "A6", "élève de CP avec les tables en parallèle : étapes de tables dans sa mission, progression et puzzle propres conservés", () => {
    const PW = { classes: {}, students: { k: { steps: ["nombres", "addition", "soustraction", "mult"] } } };
    const p = E.pathFor(PW, "k", "c", false, "cp");
    assert.ok(p && p.indexOf("mult") >= 0, "CP : le bloc des tables doit rester dans son parcours (aujourd’hui : " + JSON.stringify(p) + ", ignoré par pathFor)");
    const steps = E.gradeSteps("cp", {}, p, null, []).map(s => s.act);
    assert.ok(steps.indexOf("mult") >= 0 && steps.indexOf("addition") >= 0, "CP : tables ET calculs du CP dans la même mission");
    const prog = { "addition:x2a": { ok: 1, r: 1 }, mult: { mem: { f: { "2x3": [3, 0, 0, 0, 0, 1] } }, scene: 4 } }, before = JSON.stringify(prog);
    const m = E.gradeMission("cp", {}, prog, p, null, []);
    assert.equal(JSON.stringify(prog), before, "la mission ne réécrit ni la progression des tables ni le puzzle");
    assert.ok(m.next, "la mission propose une suite");
  });

  /* ======================= 2. Navigateur (faux serveurs) ======================= */
  const port = 8799, url = "http://127.0.0.1:" + port;
  const server = spawn("python3", ["-u", "-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")]);
  let browser;
  try {
    await require("./serveur_essai").pret(server, port);
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });

    /* ---- Zoo de l’élève (zoo-test.html, élève fictif « s-moi ») ---- */
    async function eleve(fixture, query, settings) {
      const p = await browser.newPage({ viewport: { width: 1024, height: 768 }, reducedMotion: "reduce" });
      p.errs = []; p.on("pageerror", e => p.errs.push(e.message));
      await p.route("**/*", r => r.request().url().startsWith(url + "/") ? r.continue() : r.abort());
      await p.addInitScript(a => { window.__progressFixture = a.f; if (a.s) window.__teacherSettingsFixture = a.s; if (window.speechSynthesis) window.speechSynthesis.speak = function () {}; }, { f: fixture, s: settings || null });
      await p.goto(url + "/zoo-test.html?sanscadeau=1" + (query || ""));
      await p.waitForFunction(() => window.__t && window.__t.ses && window.__t.ses.sid);
      return p;
    }
    const msOf = p => p.evaluate(() => { const t = window.__t, ms = t.mission(t.ses.sid); return { sound: ms.sound ? ms.sound.id : null, kind: ms.kind, level: ms.level || null, steps: ms.steps.map(x => x.k + ":" + x.st) }; });
    const tag = m => m.sound + "/" + m.kind + (m.kind === "read" ? "/" + m.level : "");
    /* une vraie fin de série par les fonctions de fin du Zoo ; J’infère : on répond aux histoires par les vraies tuiles */
    const play = (p, good) => p.evaluate(good => {
      const t = window.__t, sid = t.ses.sid, ms = t.mission(sid), id = ms.sound.id, k = ms.kind;
      if (k === "phono") { t.phonoStart(sid, id); t.PH.run.failed = good ? 0 : 9; t.phonoEnd(); }
      else if (k === "listen") { t.listenStart(sid, id); t.LS.run.failed = good ? 0 : 99; t.listenEnd(); }
      else if (k === "write") { t.dicteeStart(sid, id); t.DS.run.failed = good ? 0 : 99; t.dicteeEnd(); }
      else if (k === "compr") { t.comprStart(sid, id); t.CP.run.failed = good ? 0 : 99; t.comprEnd(); }
      else if (k === "read") { t.S.singleRun = {}; t.S.sid = sid; t.S.sound = id; t.S.kind = ms.level; t.S.words = []; t.finishSingleReading(30); }
      else if (k === "infer") {   /* les vraies tuiles de réponse puis le vrai bouton « Histoire suivante » / « Continuer » */
        t.show("infer"); t.inferStart(sid, id);
        for (let n = 0; t.IF.run && n < 10; n++) {
          const it = t.IF.run.list[t.IF.run.i], b = document.querySelectorAll("#infer-body .if-choice")[good ? it.ok : (it.ok + 1) % it.a.length];
          b.disabled = false; b.click(); document.querySelector("#infer-body .go-next").click();
        }
      }
      else throw new Error("activité non jouée dans l’essai : " + k);
      return k;
    }, good);
    /* « rechargement » : nouvelle page qui repart de ce que le faux serveur a reçu */
    const serverProgress = p => p.evaluate(() => JSON.parse(JSON.stringify(window.__srv.me.progress)));
    const loopQ = "&parcourseleve=" + LOOP_INFER.join(",");

    let realTrace = [];
    await cas("VERT", "E1", "Ma mission : J’infère inséré après Je lis vient juste après les trois lectures, puis le son suivant ; pas de doublon", async () => {
      const p = await eleve(progAt(6), loopQ);
      const m0 = await msOf(p);
      assert.deepEqual(m0.steps.map(s => s.split(":")[0]), ["phono", "listen", "write", "read", "infer"], "étapes de « m » dans l’ordre réglé (Je comprends : pas d’exercice pour « m »)");
      for (let i = 0; i < 20; i++) { const m = await msOf(p); realTrace.push(tag(m)); if (m.sound !== "m") break; await play(p, true); }
      assert.deepEqual(realTrace.slice(0, -1), ["m/phono", "m/listen", "m/listen", "m/write", "m/read/s", "m/read/m", "m/read/t", "m/infer"], "suite réelle : " + realTrace.join(" → "));
      assert.equal(realTrace[realTrace.length - 1], "r/phono", "J’infère fait une fois : le son suivant commence");
      const d = await p.evaluate(() => JSON.parse(JSON.stringify(window.__t.data.infer[window.__t.ses.sid])));
      assert.equal(d.loop.m, true, "passage de « m » noté");
      assert.equal(Object.keys(d.res).length, 3, "3 histoires écoutées, pas une de plus");
      assert.deepEqual(p.errs, []);
      await p.close();
    });
    await cas("VERT", "E2", "reprise après rechargement : la prochaine histoire de sa progression, réponses gardées, passage non compté deux fois", async () => {
      const fx = fxM();
      const p = await eleve(fx, loopQ);
      assert.equal(tag(await msOf(p)), "m/infer");
      const first = await p.evaluate(() => { const t = window.__t; t.show("infer"); t.inferStart(t.ses.sid, "m"); const it = t.IF.run.list[0], b = document.querySelectorAll("#infer-body .if-choice")[it.ok]; b.disabled = false; b.click(); return t.IF.run.list.map(x => x.id); });
      await p.waitForFunction(id => { const r = window.__srv.me.progress.infer; return r && r.res && r.res[id] != null; }, first[0]);
      const saved = await serverProgress(p); await p.close();
      const p2 = await eleve(saved, loopQ);
      assert.equal(tag(await msOf(p2)), "m/infer", "après rechargement : toujours J’infère sur « m » (série pas finie)");
      const nxt = await p2.evaluate(() => { const t = window.__t; return window.ZooInfer.next(t.data.infer[t.ses.sid].res, 3); });
      assert.equal(nxt[0], first[1], "la série reprend à l’histoire suivante, pas au début");
      assert.equal(saved.infer.res[first[0]], 1, "réponse déjà donnée gardée");
      await p2.close();
    });
    await cas("VERT", "E3", "J’infère déjà terminé (toutes les histoires écoutées) : étape sautée, rien en attente, aucune nouvelle série", async () => {
      const all = await (async () => { const o = {}; INF.ITEMS.forEach(x => { o[x.id] = 1; }); return o; })();
      const fx = progAt(6, { infer: { res: all, loop: {}, tries: 48 } });
      const p = await eleve(fx, loopQ);
      const m = await msOf(p);
      assert.ok(!m.steps.some(s => /^infer/.test(s)), "pas de carte J’infère dans la mission : " + m.steps.join(","));
      await p.close();
    });
    await cas("VERT", "E4", "récompenses de classe : premier passage réussi = 2 pièces + 1 tour de roue ; série ratée = rien", async () => {
      const fx = fxM();
      const p = await eleve(fx, loopQ);
      const c0 = await p.evaluate(() => [window.__t.coins(window.__t.ses.sid), window.__t.data.wheels.length]);
      await play(p, false);
      const c1 = await p.evaluate(() => [window.__t.coins(window.__t.ses.sid), window.__t.data.wheels.length]);
      assert.deepEqual(c1, c0, "série ratée : ni pièce ni roue");
      assert.notEqual(tag(await msOf(p)), "m/infer", "état actuel : une série terminée (même ratée) compte comme le passage");
      await p.close();
      const p2 = await eleve(fx, loopQ);
      const d0 = await p2.evaluate(() => [window.__t.coins(window.__t.ses.sid), window.__t.data.wheels.length]);
      await play(p2, true);
      const d1 = await p2.evaluate(() => [window.__t.coins(window.__t.ses.sid), window.__t.data.wheels.length]);
      assert.deepEqual([d1[0] - d0[0], d1[1] - d0[1]], [2, 1]);
      await p2.close();
    });

    await cas("ATTENDU", "A2", "1 puis 4 exercices terminés par passage ; compteur repris après rechargement ; pas de 5e ni de doublon", async () => {
      const fx = fxM();
      const base = { paths: { students: { "s-moi": { steps: LOOP_INFER } } }, reward: true };
      for (const n of [1, 4]) {
        const st = poserExercicesParPassage(J(base), "s-moi", "infer", n);
        let p = await eleve(fx, "", st), played = 0;
        while (tag(await msOf(p)) === "m/infer" && played < 8) {
          await play(p, played % 2 === 0);   /* réussi, raté, réussi… : c’est un nombre d’exercices terminés, pas de réussites */
          played++;
          if (n === 4 && played === 2) {   /* rechargement au milieu du passage */
            await p.waitForTimeout(400); const saved = await serverProgress(p); await p.close(); p = await eleve(saved, "", st);
            assert.equal(tag(await msOf(p)), "m/infer", "n=4, après rechargement : le passage continue (compteur gardé)");
          }
        }
        assert.equal(played, n, "n=" + n + " : exactement " + n + " exercice(s) J’infère terminés avant la suite (joués : " + played + ")");
        assert.notEqual(tag(await msOf(p)), "m/infer", "n=" + n + " : passage fini, pas de doublon");
        await p.close();
      }
    });
    await cas("ATTENDU", "A4", "« À poursuivre » en CP : boucle principale terminée, J’infère continue à la bonne étape sans relancer la lecture", async () => {
      const p = await eleve(progAt(ORDER.length), loopQ);
      const all = await p.evaluate(() => window.__t.data.sounds.map(s => s.id));
      await p.close();
      const fx = progAt(0, { pathPlan: { steps: LOOP_INFER, from: {} } }); all.forEach(id => { ["s", "m", "t"].forEach(k => { fx.readOnce[id + ":" + k] = true; }); ["listen", "dictee", "phono", "compr"].forEach(k => { fx[k].done[id] = true; }); fx.infer.loop[id] = true; });
      const p2 = await eleve(fx, loopQ);
      const m = await msOf(p2);
      assert.equal(m.kind, "infer", "tous les sons faits, histoires restantes : J’infère continue (aujourd’hui : " + JSON.stringify(m) + ")");
      assert.ok(!m.steps.some(s => /^read:(go|wait)/.test(s)), "aucune lecture relancée");
      await p2.close();
    });

    /* ---- Espace enseignant (enseignants-test.html, enseignant fictif, Lucas = p0 de la classe c1) ---- */
    async function enseignant(fixture) {
      const ctx = await browser.newContext({ viewport: { width: 1300, height: 900 }, reducedMotion: "reduce" });
      const p = await ctx.newPage(); p.errs = []; p.on("pageerror", e => p.errs.push(e.message));
      await p.route("**/*", r => r.request().url().startsWith(url + "/") ? r.continue() : r.abort());
      await p.addInitScript(f => { localStorage.setItem("sb-test-auth-token", JSON.stringify({ access_token: "x" })); window.__carteFixture = f; }, fixture);
      await p.goto(url + "/enseignants-test.html?role=teacher&teacher=1&pedago=1&deuxclasses=1");
      await p.locator('.teacher-nav [data-tab="pedagogie"]').evaluate(el => el.click());
      await p.locator(".pb-kid").first().waitFor();
      return p;
    }
    const kid = async (p, name) => { await p.locator(".pb-kid", { hasText: name }).first().click(); await p.locator(".pb-c1sel").first().waitFor(); };
    const settingsOf = p => p.evaluate(() => JSON.parse(JSON.stringify(window.__auth.zooSettings.settings || {})));
    const progressOf = p => p.evaluate(() => JSON.stringify(window.__auth.progress));
    const cards = p => p.locator(".pv-card").evaluateAll(l => l.map(x => x.getAttribute("data-act")));
    const seqKinds = p => p.locator(".pv-seq li").evaluateAll(l => l.map(x => { const k = x.getAttribute("data-kind"); return k !== "read" ? k : k + "/" + (/syllabes/.test(x.textContent) ? "s" : /mots/.test(x.textContent) ? "m" : /texte/.test(x.textContent) ? "t" : "?"); }));
    /* chaque cas enseignant repart de la liste de la classe, même si le précédent a échoué en plein éditeur */
    const home = async p => { if (await p.locator(".pv-optx").count()) await p.locator(".pv-optx").first().click(); if (await p.locator(".pv-cancel").count()) await p.locator(".pv-cancel").first().click(); if (await p.locator(".pb-fback").count()) await p.locator(".pb-fback").first().click(); await p.locator(".pb-kid").first().waitFor(); };
    const T = await enseignant({ gs: ["p3"], progress: { p0: progAt(6) } });
    const s0 = await settingsOf(T), g0 = await progressOf(T);

    await cas("VERT", "P1", "catalogue complet quel que soit le modèle de la classe (« Lecture seule ») : toutes les activités dans « + »", async () => {
      await home(T);
      await T.evaluate(() => { window.pedaPaths.classes.c1 = { steps: ["read", "compr"] }; });
      await kid(T, "Lucas");
      await T.locator('[data-pv="edit"]').click(); await T.locator(".pv-seq").waitFor({ timeout: 30000 });
      assert.deepEqual(await cards(T), ["read", "compr"], "l’élève hérite du modèle de sa classe");
      await T.locator('.pv-add[data-pos="1"]').click();
      const opts = await T.locator(".pv-opt").evaluateAll(l => l.map(x => x.getAttribute("data-act")));
      const want = J(X.PATH_ACTS.concat(X.PATH_EXTRA)).filter(a => a !== "read" && a !== "compr").concat(["posit"]);   /* + l’évaluation « Diagnostic de positionnement » (18/12/2026), qui n’est pas une activité du parcours */
      assert.deepEqual(opts.slice().sort(), want.slice().sort(), "toutes les activités du catalogue proposées");
      await T.locator(".pv-optx").click(); await T.locator(".pv-cancel").click();
      await T.evaluate(() => { delete window.pedaPaths.classes.c1; });
      await T.locator(".pb-fback").click();
    });
    let previewTrace = [];
    await cas("VERT", "P2", "« + » à l’emplacement réel (après Je lis) ; aperçu = ordre réel de « Ma mission » (mêmes données fictives)", async () => {
      await home(T);
      await kid(T, "Lucas");
      await T.locator('[data-pv="edit"]').click(); await T.locator(".pv-seq").waitFor({ timeout: 30000 });
      assert.deepEqual(await cards(T), ["phono", "listen", "write", "read", "compr"]);
      await T.locator('.pv-add[data-pos="4"]').click(); await T.locator('.pv-opt[data-act="infer"]').click();
      assert.deepEqual(await cards(T), LOOP_INFER, "carte posée juste après Je lis");
      await T.waitForFunction(() => document.querySelectorAll(".pv-seq li").length >= 7, null, { timeout: 30000 });
      previewTrace = await seqKinds(T);
      const real = realTrace.slice(0, -1).filter((x, i, a) => !i || x !== a[i - 1]);   /* l’aperçu montre « J’écoute · 2 séries » en une ligne */
      assert.deepEqual(previewTrace, real.map(x => x.replace(/^m\//, "")), "aperçu " + previewTrace.join(",") + " / réel " + real.join(","));
    });
    await cas("VERT", "P3", "enregistrer : seulement Lucas, seulement « m » ; l’autre matière, la classe, les autres élèves et les progrès intacts", async () => {
      await T.locator(".pv-save").click();
      await T.waitForFunction(() => { const s = window.__auth.zooSettings.settings; return s.paths && s.paths.bySound; });
      const s1 = await settingsOf(T);
      assert.deepEqual(s1.paths.bySound, { students: { p0: { m: LOOP_INFER } } });
      assert.deepEqual(s1.calcPaths, s0.calcPaths, "parcours de maths inchangé");
      assert.deepEqual([s1.paths.classes || {}, s1.paths.students || {}], [(s0.paths || {}).classes || {}, (s0.paths || {}).students || {}]);
      Object.keys(s0).filter(k => k !== "paths").forEach(k => assert.deepEqual(s1[k], s0[k], "réglage « " + k + " » inchangé"));
      assert.equal(await progressOf(T), g0, "aucun progrès modifié");
    });
    await cas("VERT", "P4", "▶️ Simuler avec J’infère : n’écrit ni réglage, ni progrès, ni pièce, ni récompense", async () => {
      const sA = await settingsOf(T);
      await T.locator('[data-pv="sim"]').click(); await T.locator(".pv-ms").waitFor({ timeout: 30000 });
      for (let i = 0; i < 9; i++) await T.locator('[data-sim="ok"]').click();
      await T.locator('[data-sim="close"]').click(); await T.waitForTimeout(1500);
      assert.deepEqual(await settingsOf(T), sA);
      assert.equal(await progressOf(T), g0);
      assert.equal(await T.evaluate(() => (window.__auth.upserts || []).length || 0), 0, "aucun envoi");
    });
    await cas("VERT", "P5", "retour au parcours habituel : la clé disparaît, aucun acquis perdu, autre élève jamais touché", async () => {
      await T.locator('[data-pv="edit"]').click(); await T.locator(".pv-seq").waitFor({ timeout: 30000 });
      assert.deepEqual(await cards(T), LOOP_INFER, "boucle enregistrée relue");
      await T.locator(".pv-usual").click();
      await T.waitForFunction(() => document.querySelectorAll(".pv-card").length === 5, null, { timeout: 10000 });
      await T.locator(".pv-save").click();
      await T.waitForFunction(() => { const s = window.__auth.zooSettings.settings; return !(s.paths && s.paths.bySound); });
      assert.equal(await progressOf(T), g0, "progrès identiques");
      await T.locator(".pb-fback").click(); await kid(T, "Amine");
      await T.locator('[data-pv="edit"]').click(); await T.locator(".pv-seq").waitFor({ timeout: 30000 });
      assert.deepEqual(await cards(T), ["phono", "listen", "write", "read", "compr"]);
      await T.locator(".pv-cancel").click(); await T.locator(".pb-fback").click();
      assert.deepEqual(T.errs, []);
    });
    await cas("ATTENDU", "A3a", "« Son parcours » CP : compteur réussies / total sur la carte J’infère", async () => {
      await home(T);
      await kid(T, "Lucas");
      await T.locator('[data-pv="edit"]').click(); await T.locator(".pv-seq").waitFor({ timeout: 30000 });
      await T.locator('.pv-add[data-pos="4"]').click(); await T.locator('.pv-opt[data-act="infer"]').click();
      const txt = await T.locator('.pv-card[data-act="infer"]').innerText();
      await T.locator(".pv-cancel").click(); await T.locator(".pb-fback").click();
      assert.match(txt, /\b0\s*(réussies?|série réussie|séries réussies)?\s*(sur|\/)\s*48\b/, "carte J’infère : « 0 sur 48 » attendu ; aujourd’hui : « " + txt.replace(/\s+/g, " ") + " »");
    });
    await cas("ATTENDU", "A3b", "GS « Son parcours » : le compteur J’infère compte les séries réussies, pas les séries écoutées", async () => {
      const res = {}; INF.next({}, 3).forEach(id => { res[id] = 0; });   /* 3 histoires écoutées, toutes fausses */
      const pal = G.paliers("infer", { infer: { res } }, null, { infer: INF });
      assert.equal(pal.done, 0, "GS : une série ratée n’est pas une série réussie (aujourd’hui : " + pal.done + ")");
    });
    await cas("ATTENDU", "A1", "création de classe : choix du modèle, parcours français et maths prêts pour la nouvelle classe", async () => {
      const form = await T.evaluate(() => { const f = document.getElementById("classForm"); return f ? f.innerText + " " + [].slice.call(f.querySelectorAll("select,input")).map(x => (x.id || x.name) + ":" + (x.getAttribute("aria-label") || "")).join(" ") : ""; });
      assert.match(form, /mod[eè]le|parcours/i, "le formulaire « Créer une classe » propose un modèle (aujourd’hui : nom et code seulement)");
    });
    await T.close();

    /* ---- Échecs préexistants de la recette GS (tools/test_gs_recette.js), reproduits sur main ---- */
    await cas("PRÉEXISTANT", "T03", "recette GS : volet « Changer le niveau de parcours de certains élèves » (.pb-bulk) dans Ma classe Lecture", async () => {
      const e = await browser.newPage({ viewport: { width: 1200, height: 900 } });
      await e.route("**/*", r => r.request().url().startsWith(url + "/") ? r.continue() : r.abort());
      await e.goto(url + "/enseignants-test.html?teacher=1&pedago=1&gs=1"); await e.waitForTimeout(2500);
      const n = await e.evaluate(() => document.querySelectorAll(".pb-bulk .pb-bulk-kid").length);
      await e.close();
      assert.ok(n > 0, "aucun volet .pb-bulk dans Ma classe : trackBulk n’est plus appelé que par l’ancienne page du calcul");
    });
    await cas("PRÉEXISTANT", "T13", "recette GS : onglet [data-tab=\"calc-reglages\"] cherché par T13 (le test s’arrête alors en « Script »)", async () => {
      const c = await browser.newPage({ viewport: { width: 1200, height: 900 } });
      await c.route("**/*", r => r.request().url().startsWith(url + "/") ? r.continue() : r.abort());
      await c.goto(url + "/enseignants-test.html?role=teacher&teacher=1&pedago=1&gs=1"); await c.waitForTimeout(2500);
      const n = await c.evaluate(() => document.querySelectorAll('[data-tab="calc-reglages"]').length);
      await c.close();
      assert.ok(n > 0, "plus d’onglet calc-reglages (page Pédagogie unique du 10/12)");
    });
  } finally {
    if (browser) await browser.close();
    server.kill();
  }

  const fam = f => results.filter(r => r[0] === f);
  const sum = f => { const l = fam(f); return l.filter(r => r[2] === true).length + " réussis, " + l.filter(r => r[2] === false).length + " en échec, " + l.filter(r => r[2] === null).length + " non lancés"; };
  console.log("\nVERT : " + sum("VERT") + "\nATTENDU : " + sum("ATTENDU") + "\nPRÉEXISTANT : " + sum("PRÉEXISTANT"));
  const bad = results.filter(r => r[2] === false);
  process.exit(bad.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
