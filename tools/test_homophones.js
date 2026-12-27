/* « Je distingue les homophones » : l’écran de l’élève, de bout en bout (27/12/2026).
   Faux serveur local, élève fictif, aucune écriture réelle. Horloge de test : window.__homoNow ; transitions courtes : window.__homoFast.
   E1  mission « homophones seuls » (mode Simple) : pas de liste de familles ni de bouton de démo ; diagnostic de 2 familles × 4 questions,
       sans aide ni correction, suite automatique même après une erreur, bilan par famille sans moyenne, aucune récompense
   E2  entraînement : astuce du Zoo, 10 questions, une erreur = on reste, conseil, tuile grisée, on réessaie ; la première réponse compte
   E3  série réussie = 2 pièces et un tour de roue, une seule fois ; puis série sans aide ; famille acquise ; révision proposée 3 jours après
   E4  double appui et clavier : une seule réponse comptée ; touches 1 et 2
   E5  « Arrêter » garde la série : reprise à la même question ; la série quittée est sur le serveur
   E6  dans la boucle du parcours (une série par son) et « une série par jour » avant la lecture (mode Simple : homophones + lecture)
   E6b parcours modifié pendant les homophones : l’activité ajoutée part du son en cours
   E6c contenu modifié par l’enseignant : il arrive dans le jeu de l’élève ; rétabli = phrases du Zoo
   E7  exercice donné par l’enseignant sur une famille précise : entraînement de cette famille, exercice réussi à la série réussie
   E8  récompenses coupées (réglage général ou case de l’activité) : ni pièce ni roue
   E8b mode Maison : la série se joue sans pièce ni roue, rien d’officiel n’est écrit
   E9  sans réglage d’homophones, rien ne change (mission de lecture, rien d’écrit)
   E10 téléphone 320 et 375 px, ordinateur : pas de défilement horizontal, tuiles d’au moins 44 px
   Lancer : python3 tools/build_test_pages.py && node tools/test_homophones.js   (CAPTURES=dossier pour les images) */
const { chromium } = require("playwright"), { spawn } = require("child_process"), path = require("path"), fs = require("fs"), A = require("assert");
const port = 8886, base = "http://127.0.0.1:" + port + "/", sleep = ms => new Promise(r => setTimeout(r, ms));
const SHOTS = process.env.CAPTURES || "", T0 = new Date(2027, 0, 11, 9, 0, 0).getTime(), DAY = 86400000;
const IDS = ["et-est", "son-sont", "a-a", "on-ont", "mes-mais", "ou-ou", "ses-ces", "ce-se", "e-er", "la-la", "dont-donc", "si-sy", "ni-ny", "sans-sen", "peu-peut", "quel-quelle", "leur-leurs", "tout-tous", "quand-quant"];
const only = id => { const off = {}; IDS.forEach(x => { if (x !== id) off[x] = 1; }); return off; };
let n = 0, bad = 0;

(async () => {
  const srv = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")], { stdio: "ignore" });
  await sleep(800);
  const b = await chromium.launch();
  async function eleve(o) {
    o = o || {};
    const ctx = await b.newContext({ viewport: { width: o.w || 1024, height: o.h || 768 }, reducedMotion: "reduce", hasTouch: (o.w || 1024) < 600 });
    const p = await ctx.newPage(); p.setDefaultTimeout(10000); p.errors = [];
    p.on("pageerror", e => p.errors.push(e.message));
    await ctx.route("**/*", r => r.request().url().startsWith(base) ? r.continue() : r.abort());
    await ctx.addInitScript(a => {
      window.speechSynthesis = undefined; window.__homoFast = 1; window.__homoNow = a.now;
      window.__meFixture = { id: "s1", nickname: "Lina" };
      if (a.settings) window.__teacherSettingsFixture = a.settings;
      if (a.progress) window.__progressFixture = a.progress;
    }, { now: o.now || T0, settings: o.settings || null, progress: o.progress || null });
    await p.goto(base + "zoo-test.html?sanscadeau=1" + (o.query || ""));
    await p.waitForFunction(() => window.__t && window.__t.ses && window.__t.ses.sid && document.querySelector("#home-body"));
    await sleep(500);
    if (await p.locator(".zp-doors").count()) { await p.evaluate(() => document.querySelector(".zp-doors button").click()); await sleep(300); }
    p.go = async () => { await p.evaluate(() => document.querySelector("#home-body .go-next").click()); await sleep(250); };
    p.homeText = () => p.locator("#home-body").innerText();
    p.text = () => p.locator("#homo-body").innerText();
    p.st = () => p.evaluate(() => { const R = window.ZooHomoJeu.state; return R ? { m: R.run.m, f: R.run.f, i: R.run.r.length, n: R.run.q.length, a: R.Q ? R.Q.it.a : -1, forms: R.Q ? R.Q.fam.forms.length : 0, t: R.Q ? R.Q.it.t : "" } : null; });
    p.tap = async good => { const s = await p.st(); const a = good ? s.a : (s.a + 1) % s.forms; await p.evaluate(k => document.querySelector('#homo-body .hm-tile[data-a="' + k + '"]').click(), a); await sleep(30); return s; };
    p.answer = async good => { const s = await p.tap(good); if (!good && s.m === "train") { await sleep(30); await p.evaluate(k => document.querySelector('#homo-body .hm-tile[data-a="' + k + '"]').click(), s.a); } await p.waitForFunction(i => { const R = window.ZooHomoJeu.state; return !R || R.run.r.length > i && (!R.Q || R.run.r.length >= R.run.q.length || document.querySelector("#homo-body .hm-tile:not([disabled])")); }, s.i).catch(() => {}); await sleep(90); };
    p.mem = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__t.homoMine("s1"))));
    p.purse = () => p.evaluate(() => ({ coins: window.__t.coins("s1"), wheels: window.__t.data.wheels.length }));
    p.view = () => p.evaluate(() => { const v = [...document.querySelectorAll("section[id^='v-']")].filter(x => !x.hidden).map(x => x.id); return v.join(","); });
    p.shot = async name => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, name + ".png"), fullPage: true }); } };
    p.noScroll = async label => { const w = await p.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]); A.ok(w[0] <= w[1] + 1, "pas de défilement horizontal (" + label + ") : " + w.join(" > ")); };
    p.end = async () => { A.deepStrictEqual(p.errors, [], "aucune erreur de page"); await ctx.close(); };
    return p;
  }
  async function cas(id, label, fn) {
    try { await fn(); n++; console.log("  ✓ " + id + " " + label); }
    catch (e) { bad++; console.log("  ✗ " + id + " " + label + "\n      " + (e && e.message || e)); }
  }
  const SOLO = { simple: { level: { s1: "ce1" }, goals: { s1: { homophones: T0 } } } };
  const work = (id, extra) => { const fam = {}; fam[id] = Object.assign({ st: "work", d: [2, 4, T0 - DAY], w: 0, s: [], seen: [] }, extra || {}); return { homo: { v: 1, fam: fam } }; };
  const soloOne = id => ({ simple: SOLO.simple, homo: { gen: { off: only(id) } } });

  try {
    await cas("E1", "homophones seuls : diagnostic sans aide, bilan par famille, aucune récompense", async () => {
      const p = await eleve({ settings: SOLO });
      const home = await p.homeText();
      A.ok(/Ma mission : les homophones/.test(home), "titre de la mission : " + home.slice(0, 120));
      A.ok(!/Mes familles|Autre famille|Démarrer le diagnostic/.test(home), "aucun contrôle de démo à l’accueil");
      const before = await p.purse();
      await p.go();
      let s = await p.st();
      A.strictEqual(s.m, "diag"); A.strictEqual(s.n, 8, "2 familles × 4 questions"); A.deepStrictEqual(s.f, ["et-est", "son-sont"]);
      let t = await p.text();
      A.ok(/Question 1 sur 8/.test(t) && /Complète la phrase/.test(t), "écran de question : " + t.slice(0, 100));
      A.ok(!/Réécouter l’astuce|Mes familles|Autre famille|Démarrer le diagnostic|Valider|Suivant/.test(t), "ni aide ni bouton de démo, ni Valider ni Suivant");
      await p.shot("eleve-diagnostic");
      const seen = await p.evaluate(() => { const R = window.ZooHomoJeu.state, a = (R.Q.it.a + 1) % R.Q.fam.forms.length; document.querySelector('#homo-body .hm-tile[data-a="' + a + '"]').click();
        return { fb: document.querySelector("#homo-body .hm-fb").textContent, shown: document.querySelectorAll("#homo-body .hm-good, #homo-body .hm-bad, #homo-body .hm-done, #homo-body .hm-shown").length }; });
      A.ok(/C’est noté/.test(seen.fb), "réponse notée, sans correction : " + seen.fb);
      A.strictEqual(seen.shown, 0, "la bonne réponse n’est pas montrée");
      await sleep(120);
      A.strictEqual((await p.st()).i, 1, "suite automatique après une erreur");
      for (let i = 1; i < 8; i++) await p.answer(i !== 5);
      await sleep(150);
      t = await p.text();
      A.ok(/et \/ est : 3 sur 4/.test(t) && /son \/ sont : 3 sur 4/.test(t), "bilan par famille : " + t);
      A.ok(!/sur 8|%|moyenne/i.test(t), "pas de moyenne globale");
      await p.shot("eleve-bilan-diagnostic");
      const m = await p.mem();
      A.deepStrictEqual(m.fam["et-est"].d.slice(0, 2), [3, 4]); A.strictEqual(m.fam["et-est"].st, "consol"); A.ok(!m.run, "série terminée");
      A.deepStrictEqual(await p.purse(), before, "aucune récompense pour un diagnostic");
      A.ok(/Je distingue les homophones/.test(await p.locator("#homo-body .go-next").innerText()), "bouton : la suite de la mission");
      await p.end();
    });

    await cas("E2", "entraînement : astuce, erreur = on reste avec un conseil, la première réponse compte", async () => {
      const p = await eleve({ settings: soloOne("et-est"), progress: work("et-est") });
      await p.go();
      let t = await p.text();
      A.ok(/L’astuce du Zoo/.test(t) && /et \/ est/.test(t) && /Écouter l’astuce/.test(t) && /Des exemples/.test(t) && /Je m’entraîne/.test(t), "écran de l’astuce : " + t.slice(0, 160));
      await p.shot("eleve-astuce");
      await p.evaluate(() => document.querySelector("#homo-body .go-next").click()); await sleep(120);
      let s = await p.st();
      A.strictEqual(s.m, "train"); A.strictEqual(s.n, 10, "10 questions"); A.strictEqual(s.i, 0);
      A.ok(/Réécouter l’astuce/.test(await p.text()), "l’astuce se réécoute pendant l’entraînement");
      await p.tap(false); await sleep(60);
      const after = await p.st();
      A.strictEqual(after.t, s.t, "on reste sur la même phrase"); A.strictEqual(after.i, 1, "la première réponse est notée");
      A.strictEqual(await p.locator("#homo-body .hm-fb.hm-warn").count(), 1, "conseil affiché");
      A.ok(/Essaie encore/.test(await p.locator("#homo-body .hm-fb").innerText()), "invitation à réessayer");
      A.strictEqual(await p.locator("#homo-body .hm-tile.hm-bad[disabled]").count(), 1, "la tuile fausse est grisée");
      await p.shot("eleve-erreur");
      await p.evaluate(a => document.querySelector('#homo-body .hm-tile[data-a="' + a + '"]').click(), s.a); await sleep(20);
      A.ok(/✓/.test(await p.locator("#homo-body .hm-fb").innerText()), "retour positif écrit (pas seulement une couleur)");
      A.strictEqual(await p.locator("#homo-body .hm-sent .hm-gap.hm-in").count(), 1, "le mot est inséré dans la phrase");
      await p.shot("eleve-bonne-reponse");
      await p.waitForFunction(() => { const R = window.ZooHomoJeu.state; return R && R.Q && R.run.r.length === 1 && document.querySelector("#homo-body .hm-tile:not([disabled])") && /Question 2/.test(document.querySelector("#homo-body").innerText); });
      const m = await p.mem();
      A.deepStrictEqual(m.run.r, [0], "score : la première réponse (fausse) reste comptée après la correction");
      await p.end();
    });

    await cas("E3", "80 % sur deux séries : récompense une fois par série, série sans aide, acquis, révision à 3 jours", async () => {
      const p = await eleve({ settings: soloOne("et-est"), progress: work("et-est") });
      const before = await p.purse();
      await p.go(); await p.evaluate(() => document.querySelector("#homo-body .go-next").click()); await sleep(120);
      for (let i = 0; i < 10; i++) await p.answer(i !== 3 && i !== 7);   /* 8 sur 10 = 80 % */
      await sleep(200);
      let m = await p.mem(), purse = await p.purse();
      A.strictEqual(m.fam["et-est"].st, "confirm", "première série réussie : à confirmer"); A.strictEqual(m.fam["et-est"].w, 1);
      A.strictEqual(purse.coins, before.coins + 2, "2 pièces"); A.strictEqual(purse.wheels, before.wheels + 1, "un tour de roue");
      A.ok(/v-roue/.test(await p.view()), "la roue s’ouvre après la série réussie");
      await p.evaluate(() => window.__t.show("home")); await sleep(200);
      A.deepStrictEqual(await p.purse(), purse, "revenir à l’accueil ne redonne rien");
      await p.evaluate(() => { window.__t.data.wheels.length = 0; window.__t.show("home"); }); await sleep(200);   /* la roue gagnée passe avant la mission : on la met de côté */
      await p.go();
      let s = await p.st();
      A.strictEqual(s.m, "eval", "deuxième série : sans aide"); A.strictEqual(s.i, 0);
      let t = await p.text();
      A.ok(/Sans aide/.test(t) && !/Réécouter l’astuce|L’astuce du Zoo/.test(t), "ni astuce ni aide : " + t.slice(0, 120));
      const fbE = await p.evaluate(() => { const R = window.ZooHomoJeu.state, a = (R.Q.it.a + 1) % R.Q.fam.forms.length; document.querySelector('#homo-body .hm-tile[data-a="' + a + '"]').click();
        return { fb: document.querySelector("#homo-body .hm-fb").textContent, open: document.querySelectorAll("#homo-body .hm-tile:not([disabled])").length }; });
      A.ok(/La bonne réponse/.test(fbE.fb), "après une erreur : la correction est montrée : " + fbE.fb); A.strictEqual(fbE.open, 0, "pas de deuxième essai");
      await p.waitForFunction(() => { const R = window.ZooHomoJeu.state; return R && R.run.r.length === 1 && document.querySelector("#homo-body .hm-tile:not([disabled])"); });
      for (let i = 1; i < 10; i++) await p.answer(true);
      await sleep(200);
      m = await p.mem();
      A.strictEqual(m.fam["et-est"].st, "ok", "famille acquise"); A.strictEqual(m.fam["et-est"].due, new Date(2027, 0, 14).getTime(), "révision dans 3 jours (dès le matin du jour dû)");
      A.strictEqual((await p.purse()).coins, before.coins + 4, "deuxième série récompensée une fois");
      await p.evaluate(() => { window.__t.data.wheels.length = 0; window.__t.show("home"); }); await sleep(200);
      A.ok(/Reviens bientôt pour réviser/.test(await p.homeText()), "rien à faire avant la révision : " + (await p.homeText()).slice(0, 300));
      A.strictEqual(await p.locator("#home-body .go-next").count(), 0, "pas de bouton tant que rien n’est dû");
      await p.evaluate(d => { window.__homoNow += d; window.__t.show("home"); }, 3 * DAY + 3600000); await sleep(200);
      await p.go();
      A.strictEqual((await p.st()).m, "rev", "révision proposée à l’échéance");
      await p.end();
    });

    await cas("E4", "double appui : une seule réponse ; clavier : touches 1 et 2", async () => {
      const p = await eleve({ settings: soloOne("ou-ou"), progress: work("ou-ou") });
      await p.go(); await p.evaluate(() => document.querySelector("#homo-body .go-next").click()); await sleep(120);
      const s = await p.st();
      await p.evaluate(a => { const t = document.querySelector('#homo-body .hm-tile[data-a="' + a + '"]'); t.click(); t.click(); t.click(); }, s.a);
      await sleep(150);
      A.strictEqual((await p.mem()).run.r.length, 1, "trois appuis = une réponse");
      A.strictEqual((await p.st()).i, 1, "une seule question passée");
      const s2 = await p.st();
      await p.keyboard.press(String(s2.a + 1)); await sleep(150);
      const m = await p.mem();
      A.deepStrictEqual(m.run.r, [1, 1], "la touche du clavier répond");
      A.strictEqual(await p.evaluate(() => [...document.querySelectorAll("#homo-body .hm-tile")].every(t => t.tagName === "BUTTON" && t.tabIndex >= 0)), true, "tuiles atteignables au clavier");
      A.strictEqual(await p.locator('#homo-body [role="status"][aria-live="polite"]').count(), 1, "retour annoncé aux lecteurs d’écran");
      await p.end();
    });

    await cas("E5", "« Arrêter » garde la série : reprise à la même question", async () => {
      const p = await eleve({ settings: soloOne("a-a"), progress: work("a-a") });
      await p.go(); await p.evaluate(() => document.querySelector("#homo-body .go-next").click()); await sleep(120);
      for (let i = 0; i < 3; i++) await p.answer(true);
      const s = await p.st();
      await p.evaluate(() => [...document.querySelectorAll("#homo-body button")].filter(x => x.textContent === "Arrêter")[0].click()); await sleep(300);
      A.ok(/v-home/.test(await p.view()), "retour à l’accueil");
      await p.evaluate(() => window.__t.saveNow && window.__t.saveNow()); await sleep(1500);
      const saved = await p.evaluate(() => window.__srv.me.progress.homo);
      A.ok(saved && saved.run && saved.run.r.length === 3, "la série quittée est sur le serveur : " + JSON.stringify(saved && saved.run && saved.run.r));
      await p.go();
      const s2 = await p.st();
      A.strictEqual(s2.i, 3, "reprise à la question 4"); A.strictEqual(s2.t, s.t, "même phrase");
      A.ok(/Question 4 sur 10/.test(await p.text()) && !/L’astuce du Zoo/.test(await p.text()), "pas de retour à l’astuce");
      await p.end();
    });

    await cas("E6", "dans la boucle du parcours (une série par son) ; une série par jour avant la lecture", async () => {
      let p = await eleve({ query: "&parcours=homo,read" });
      A.strictEqual(await p.evaluate(() => window.__t.homoWhere("s1")), "loop");
      let ms = await p.evaluate(() => { const m = window.__t.mission("s1"); return { kind: m.kind, sound: m.sound && m.sound.id, steps: m.steps.map(x => x.k + ":" + x.st) }; });
      A.strictEqual(ms.kind, "homo", "première étape du son : les homophones"); A.ok(ms.steps.indexOf("homo:go") >= 0 && ms.steps.some(x => /^read/.test(x)), "étapes : " + ms.steps);
      A.ok(/le son/.test(await p.homeText()), "la mission reste celle du son");
      A.ok(/^les homophones/.test(await p.evaluate(() => document.getElementById("pr-next").textContent)), "panneau de droite : " + await p.evaluate(() => document.getElementById("pr-next").textContent));
      await p.go();
      for (let i = 0; i < 8; i++) await p.answer(true);
      await sleep(200);
      const ms2 = await p.evaluate(() => { const m = window.__t.mission("s1"); return { kind: m.kind, sound: m.sound && m.sound.id, steps: m.steps.map(x => x.k + ":" + x.st) }; });
      A.strictEqual(ms2.sound, ms.sound, "même son"); A.notStrictEqual(ms2.kind, "homo", "une seule série par son"); A.ok(ms2.steps.indexOf("homo:done") >= 0, "étape faite : " + ms2.steps);
      await p.end();
      p = await eleve({ settings: { simple: { level: { s1: "ce1" }, goals: { s1: { homophones: T0, lire: T0 } } }, start: { s1: { son: "voy", ts: T0 } } } });   /* départ de lecture déjà posé : pas de test de positionnement */
      A.strictEqual(await p.evaluate(() => window.__t.homoWhere("s1")), "day");
      A.strictEqual(await p.evaluate(() => document.getElementById("pr-next").textContent), "les homophones", "panneau de droite sans « undefined »");
      A.ok(/Ma mission : les homophones/.test(await p.homeText()), "d’abord la série du jour : " + (await p.homeText()).slice(0, 200) + " / " + await p.evaluate(() => window.__t.mission("s1").kind));
      await p.go();
      for (let i = 0; i < 8; i++) await p.answer(true);
      await sleep(200);
      const k = await p.evaluate(() => window.__t.mission("s1").kind);
      A.ok(k && k !== "homo", "ensuite la lecture : " + k);
      const k2 = await p.evaluate(d => { window.__homoNow += d; return window.__t.mission("s1").kind; }, DAY);
      A.strictEqual(k2, "homo", "le lendemain : une nouvelle série");
      await p.end();
    });
    await cas("E6b", "parcours modifié pendant les homophones : l’activité ajoutée part du son en cours, jamais du premier son ni de « jamais »", async () => {
      const goals = { simple: { level: { s1: "ce1" }, goals: { s1: { homophones: T0, lire: T0 } } }, start: { s1: { son: "l", ts: T0 } } };
      let p = await eleve({ settings: Object.assign({ paths: { students: { s1: { steps: ["phono", "listen", "write", "read", "compr", "decomp"] } } } }, goals) });
      A.strictEqual(await p.evaluate(() => window.__t.mission("s1").kind), "homo", "la série du jour attend");
      A.deepStrictEqual(await p.evaluate(() => window.__t.data.pathPlan.s1.from), { decomp: "l" }, "« Je décompose » compte à partir du son en cours");
      await p.end();
      /* parcours qui n’avait que les homophones, élève au repos : les activités de lecture rallumées sont bien proposées */
      p = await eleve({ settings: { paths: { students: { s1: { steps: ["read", "compr"] } } } },
        progress: { pathPlan: { steps: ["homo"], from: {} } } });
      const st = await p.evaluate(() => ({ from: window.__t.data.pathPlan.s1.from, first: window.__t.data.sounds[0].id, kind: window.__t.mission("s1").kind }));
      A.strictEqual(st.from.read, st.first, "« Je lis » part du premier son : " + JSON.stringify(st.from)); A.strictEqual(st.kind, "read", "la lecture est proposée");
      await p.end();
    });

    await cas("E6c", "contenu de l’enseignant : phrase modifiée et phrase ajoutée arrivent dans le jeu, phrases retirées absentes ; rétabli = phrases du Zoo", async () => {
      const HM = require(path.join(__dirname, "..", "homophones.js")), bank = HM.bank(HM.scope(null), "ou-ou");   /* les 24 phrases du Zoo : { id, t, a } */
      const ids = bank.map(it => it.id), old = bank[0].t;
      const items = { "ou-ou": { drop: ids.slice(4), edit: {}, add: [["ou-ou:xa", "Dis-moi __ tu ranges tes billes.", 1]] } };
      items["ou-ou"].edit[ids[0]] = ["Tu veux un thé __ un café ?", 0];
      let p = await eleve({ settings: { simple: SOLO.simple, homo: { gen: { off: only("ou-ou"), items: items } } }, progress: work("ou-ou") });
      await p.go(); await p.evaluate(() => document.querySelector("#homo-body .go-next").click()); await sleep(120);
      const seen = [];
      for (let i = 0; i < 12; i++) { const s = await p.st(); if (!s) break; seen.push(s.t); await p.answer(true); }
      A.strictEqual(seen.length, 5, "série raccourcie aux 5 phrases restantes : " + seen.length);
      A.ok(seen.indexOf("Tu veux un thé __ un café ?") >= 0, "la phrase modifiée est jouée"); A.ok(seen.indexOf("Dis-moi __ tu ranges tes billes.") >= 0, "la phrase ajoutée est jouée");
      A.ok(seen.indexOf(old) < 0, "l’ancien texte n’est plus proposé"); A.ok(bank.slice(4).every(it => seen.indexOf(it.t) < 0), "les phrases retirées sont absentes");
      await p.end();
      /* réglage rétabli (plus de contenu propre) : les phrases du Zoo reviennent */
      p = await eleve({ settings: soloOne("ou-ou"), progress: work("ou-ou") });
      await p.go(); await p.evaluate(() => document.querySelector("#homo-body .go-next").click()); await sleep(120);
      const zoo = bank.map(it => it.t), back = [];
      for (let i = 0; i < 12; i++) { const s = await p.st(); if (!s) break; back.push(s.t); await p.answer(true); }
      A.strictEqual(back.length, 10); A.ok(back.every(t => zoo.indexOf(t) >= 0), "seulement des phrases du Zoo");
      await p.end();
    });

    await cas("E7", "exercice donné sur une famille précise", async () => {
      const p = await eleve({ settings: { assign: { s1: { type: "homo", fam: "ce-se", ts: T0 } } } });
      const ms = await p.evaluate(() => { const m = window.__t.mission("s1"); return { kind: m.kind, rk: m.remed && m.remed.a.type }; });
      A.strictEqual(ms.kind, "remed"); A.strictEqual(ms.rk, "homo");
      await p.go();
      A.ok(/L’astuce du Zoo/.test(await p.text()) && /ce \/ se/.test(await p.text()), "entraînement de la famille choisie par l’enseignant");
      await p.evaluate(() => document.querySelector("#homo-body .go-next").click()); await sleep(120);
      A.deepStrictEqual((await p.st()).f, ["ce-se"]);
      for (let i = 0; i < 10; i++) await p.answer(true);
      await sleep(250);
      const r = await p.evaluate(() => { const R = window.__t.data.remed.s1 || {}; return { ok: R.ok, hist: (R.hist || []).length, kind: window.__t.mission("s1").kind }; });
      A.ok(r.ok > 0 || r.hist > 0, "exercice donné réussi : " + JSON.stringify(r)); A.notStrictEqual(r.kind, "remed", "il n’est plus proposé");
      await p.end();
    });

    await cas("E8", "récompenses coupées : ni pièce ni roue", async () => {
      for (const st of [{ simple: SOLO.simple, reward: false, homo: { gen: { off: only("et-est") } } }, { simple: SOLO.simple, homo: { gen: { off: only("et-est"), reward: false } } }]) {
        const p = await eleve({ settings: st, progress: work("et-est") });
        const before = await p.purse();
        await p.go(); await p.evaluate(() => document.querySelector("#homo-body .go-next").click()); await sleep(120);
        for (let i = 0; i < 10; i++) await p.answer(true);
        await sleep(200);
        A.strictEqual((await p.mem()).fam["et-est"].st, "confirm", "la série est bien réussie");
        A.deepStrictEqual(await p.purse(), before, "aucune récompense (" + (st.reward === false ? "réglage général" : "case de l’activité") + ")");
        A.ok(/Bravo/.test(await p.text()) && !/tour de roue|pièce/.test(await p.text()), "bilan sans récompense");
        await p.end();
      }
    });

    await cas("E8b", "mode Maison : la série se joue, sans pièce ni roue, rien d’officiel n’est écrit", async () => {
      const p = await eleve({ query: "&maison=1", settings: soloOne("et-est"), progress: work("et-est") });
      const before = await p.purse(), official = await p.evaluate(() => JSON.stringify(window.__srv.me.progress.homo || null));
      await p.go(); await p.evaluate(() => document.querySelector("#homo-body .go-next").click()); await sleep(120);
      for (let i = 0; i < 10; i++) await p.answer(true);
      await sleep(200);
      A.ok(/Bravo/.test(await p.text()) && !/tour de roue|pièce/.test(await p.text()), "bilan sans récompense");
      A.deepStrictEqual(await p.purse(), before, "ni pièce ni roue à la maison");
      await p.evaluate(() => window.__t.saveNow && window.__t.saveNow()); await sleep(1500);
      A.strictEqual(await p.evaluate(() => JSON.stringify(window.__srv.me.progress.homo || null)), official, "les résultats officiels ne changent pas");
      await p.end();
    });

    await cas("E9", "sans réglage d’homophones : rien ne change", async () => {
      const p = await eleve({});
      const r = await p.evaluate(() => ({ where: window.__t.homoWhere("s1"), kind: window.__t.mission("s1").kind, steps: window.__t.mission("s1").steps.map(x => x.k) }));
      A.strictEqual(r.where, null); A.ok(r.kind && r.kind !== "homo" && r.steps.indexOf("homo") < 0, "mission de lecture habituelle : " + JSON.stringify(r));
      A.ok(!/homophones/i.test(await p.homeText()), "accueil inchangé");
      await p.evaluate(() => window.__t.saveNow && window.__t.saveNow()); await sleep(1200);
      A.strictEqual(await p.evaluate(() => window.__srv.me.progress.homo), undefined, "rien d’écrit pour les homophones");
      await p.end();
    });

    await cas("E10", "téléphone 320 et 375 px, ordinateur 1280 px : pas de débordement, cibles de 44 px", async () => {
      for (const size of [[320, 568], [375, 667], [1280, 800]]) {
        const p = await eleve({ w: size[0], h: size[1], settings: soloOne("mes-mais"), progress: work("mes-mais") });
        await p.noScroll("accueil " + size[0]);
        await p.go(); await p.noScroll("astuce " + size[0]); await p.shot("eleve-astuce-" + size[0]);
        await p.evaluate(() => document.querySelector("#homo-body .go-next").click()); await sleep(120);
        await p.noScroll("question " + size[0]); await p.shot("eleve-question-" + size[0]);
        const box = await p.evaluate(() => [...document.querySelectorAll("#homo-body .hm-tile, #homo-body .hm-row button, #homo-body .hm-say")].map(t => { const r = t.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), Math.round(r.left), Math.round(r.right)]; }));
        A.strictEqual(box.filter(x => x[1] >= 60).length >= 4, true, "quatre tuiles (mes / mais / met / m’est)");
        box.forEach(x => { A.ok(x[1] >= 44 && x[0] >= 44, "cible d’au moins 44 px : " + x); A.ok(x[2] >= 0 && x[3] <= size[0], "dans l’écran : " + x); });
        if (size[0] < 520) { const cols = await p.evaluate(() => new Set([...document.querySelectorAll("#homo-body .hm-tile")].map(t => Math.round(t.getBoundingClientRect().left))).size); A.strictEqual(cols, 1, "une seule colonne sous 520 px"); }
        for (let i = 0; i < 10; i++) await p.answer(i > 3);
        await sleep(200);
        A.ok(/On continue à s’entraîner/.test(await p.text()), "bilan d’une série non réussie"); await p.noScroll("bilan " + size[0]); await p.shot("eleve-bilan-" + size[0]);
        await p.end();
      }
    });
  } finally { await b.close(); srv.kill(); }
  console.log(bad ? "\n" + bad + " ÉCHEC(S) sur " + (n + bad) : "\nTOUT EST BON : " + n + " cas");
  process.exit(bad ? 1 : 0);
})();
