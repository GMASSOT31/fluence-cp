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
   E11 « 🔊 Écouter la phrase » (fausse voix de l’appareil qui note ce qui est dit) : entraînement, série sans aide et diagnostic ; la voix part
       dans le toucher ; le mot à trouver est un silence (trou allumé), jamais dit ni épelé ; trou en tête de phrase, mot incomplet
       (« termin__ ») ; répondre ou écouter la consigne arrête la lecture ; écouter ne compte pas comme une réponse et ne montre aucune aide
   E12 diagnostic parfait (4 sur 4) : aucune récompense, la famille n’est pas acquise ; première série réussie (sans aide, astuce passée) :
       pas encore acquise ; deuxième série réussie : acquise ; une récompense par série réellement réussie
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
      if (a.voice) {   /* fausse voix de l’appareil : note chaque texte demandé (et si le trou est allumé à ce moment-là), « finit » après __voiceMs */
        let cur = null; window.__said = []; window.__voiceMs = 30;
        const fake = { speaking: false, pending: false, getVoices: () => [],
          cancel() { window.__said.push({ k: "cancel", at: Date.now() }); if (cur) { const u = cur; cur = null; fake.speaking = false; clearTimeout(u.__tm); if (u.onerror) u.onerror({}); } },
          speak(u) { window.__said.push({ k: "say", t: u.text, at: Date.now(), lit: !!document.querySelector("#hm-sent .hm-gap.hm-now"), lang: u.lang }); cur = u; fake.speaking = true;
            u.__tm = setTimeout(() => { if (cur !== u) return; cur = null; fake.speaking = false; window.__said.push({ k: "end", at: Date.now() }); if (u.onend) u.onend({}); }, window.__voiceMs); } };
        Object.defineProperty(window, "speechSynthesis", { value: fake, configurable: true, writable: true });
        window.SpeechSynthesisUtterance = function (t) { this.text = t; };
      } else window.speechSynthesis = undefined;
      window.__homoFast = 1; window.__homoNow = a.now;
      window.__meFixture = { id: "s1", nickname: "Lina" };
      if (a.settings) window.__teacherSettingsFixture = a.settings;
      if (a.progress) window.__progressFixture = a.progress;
    }, { now: o.now || T0, settings: o.settings || null, progress: o.progress || null, voice: !!o.voice });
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
    /* « 🔊 Écouter la phrase » : touche le bouton, attend la fin de la lecture ; renvoie ce qui a été dit et ce qui était attendu */
    p.hear = async () => {
      const r = await p.evaluate(() => { const R = window.ZooHomoJeu.state, f = R.Q.fam, right = f.forms[R.Q.it.a];
        window.__said.length = 0; document.querySelector("#hm-hearsent").click();
        return { t: R.Q.it.t, exp: window.ZooHomo.sayGap(R.Q.it.t), filled: window.ZooHomo.filled(R.Q.it.t, right.w), forms: f.forms.map(x => x.w), tips: f.forms.map(x => x.tip).concat([f.rule]),
          inTap: window.__said.filter(x => x.k === "say").length, litInTap: !!document.querySelector("#hm-sent .hm-gap.hm-now") }; });
      const want = (r.exp.b ? 1 : 0) + (r.exp.a ? 1 : 0);
      await p.waitForFunction(k => window.__said.filter(x => x.k === "end").length >= k && !document.querySelector("#hm-sent .hm-gap.hm-now"), want);
      await sleep(60);
      r.log = await p.evaluate(() => window.__said.slice());
      r.said = r.log.filter(x => x.k === "say").map(x => x.t);
      return r;
    };
    /* ce qui est dit ne contient jamais la réponse : ni la phrase complétée, ni les lettres épelées, ni le trou, ni une astuce */
    p.silent = (r, label) => {
      A.deepStrictEqual(r.said, [r.exp.b, r.exp.a].filter(Boolean), label + " : avant le trou, puis après le trou (« " + r.t + " »)");
      const all = r.said.join(" | "), words = all.toLowerCase().split(/[^a-zà-ÿœ’]+/), own = r.t.replace(/[A-Za-zÀ-ÿœŒ’]*__[A-Za-zÀ-ÿœŒ’]*/, " ").toLowerCase().split(/[^a-zà-ÿœ’]+/);
      A.ok(!/__|blanc|accent|apostrophe/.test(all), label + " : ni trou lu, ni lettres épelées : " + all);
      A.ok(all.indexOf(r.filled) < 0, label + " : la phrase complétée n’est jamais dite");
      words.filter(Boolean).forEach(w => A.ok(own.indexOf(w) >= 0, label + " : « " + w + " » n’est pas dans la phrase à trou"));
      r.tips.forEach(tip => A.ok(all.indexOf(tip.replace(/[«»]/g, "").replace(/\s+/g, " ").slice(0, 18)) < 0, label + " : aucune astuce dite"));
    };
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
      A.ok(/Pas tout à fait\. Rappel pour « .+ » : .+ Vérifie, puis essaie encore\./.test(await p.locator("#homo-body .hm-fb").innerText()), "rappel de l’astuce du mot touché et invitation à réessayer");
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
        const box = await p.evaluate(() => [...document.querySelectorAll("#homo-body .hm-tile, #homo-body .hm-row button, #homo-body .hm-say, #homo-body .hm-hearsent")].map(t => { const r = t.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), Math.round(r.left), Math.round(r.right)]; }));
        A.strictEqual(box.filter(x => x[1] >= 60).length >= 4, true, "quatre tuiles (mes / mais / met / m’est)");
        box.forEach(x => { A.ok(x[1] >= 44 && x[0] >= 44, "cible d’au moins 44 px : " + x); A.ok(x[2] >= 0 && x[3] <= size[0], "dans l’écran : " + x); });
        if (size[0] < 520) { const cols = await p.evaluate(() => new Set([...document.querySelectorAll("#homo-body .hm-tile")].map(t => Math.round(t.getBoundingClientRect().left))).size); A.strictEqual(cols, 1, "une seule colonne sous 520 px"); }
        for (let i = 0; i < 10; i++) await p.answer(i > 3);
        await sleep(200);
        A.ok(/On continue à s’entraîner/.test(await p.text()), "bilan d’une série non réussie"); await p.noScroll("bilan " + size[0]); await p.shot("eleve-bilan-" + size[0]);
        await p.end();
      }
    });

    await cas("E11", "« 🔊 Écouter la phrase » : le mot à trouver est un silence, jamais dit ; entraînement, sans aide, diagnostic", async () => {
      /* entraînement */
      let p = await eleve({ settings: soloOne("et-est"), progress: work("et-est"), voice: true });
      await p.go(); await p.evaluate(() => document.querySelector("#homo-body .go-next").click()); await sleep(150);
      A.strictEqual(await p.locator("#hm-hearsent").innerText(), "🔊 Écouter la phrase");
      const bb = await p.locator("#hm-hearsent").boundingBox(); A.ok(bb.height >= 44 && bb.width >= 44, "cible d’au moins 44 px : " + JSON.stringify(bb));
      const m0 = await p.mem();
      await p.evaluate(() => { window.__homoFast = 0; });                  /* silence à sa vraie durée */
      let r = await p.hear();
      p.silent(r, "entraînement");
      A.ok(r.exp.b && r.exp.a, "phrase avec un trou au milieu : " + r.t);
      A.strictEqual(r.inTap, 1, "la voix part dans le toucher de l’élève (tablettes)");
      const says = r.log.filter(x => x.k === "say"), ends = r.log.filter(x => x.k === "end");
      A.ok(says[1].at - ends[0].at >= 800, "un vrai silence à la place du mot : " + (says[1].at - ends[0].at) + " ms");
      A.strictEqual(says[0].lang, "fr-FR", "voix française de l’appareil");
      A.strictEqual(says[1].lit, false, "le trou n’est plus allumé quand la voix reprend");
      /* pendant le silence, le trou est allumé */
      await p.evaluate(() => { window.__said.length = 0; document.querySelector("#hm-hearsent").click(); });
      await p.waitForFunction(() => window.__said.some(x => x.k === "end") && document.querySelector("#hm-sent .hm-gap.hm-now"));
      A.strictEqual(await p.evaluate(() => window.__said.filter(x => x.k === "say").length), 1, "trou allumé pendant le silence, avant la suite");
      await p.waitForFunction(() => window.__said.filter(x => x.k === "end").length >= 2 && !document.querySelector("#hm-sent .hm-gap.hm-now"));
      A.deepStrictEqual((await p.mem()).run.r, m0.run.r, "écouter n’est pas répondre");
      A.strictEqual(await p.locator("#homo-body .hm-fb").innerText(), "", "écouter ne montre aucun conseil");
      A.strictEqual(await p.locator("#homo-body .hm-tile[disabled], #homo-body .hm-good, #homo-body .hm-bad").count(), 0, "les tuiles ne changent pas");
      /* répondre arrête la lecture : la suite de la phrase n’est pas dite sur la question d’après */
      await p.evaluate(() => { window.__homoFast = 1; window.__voiceMs = 1500; window.__said.length = 0; document.querySelector("#hm-hearsent").click(); });
      await sleep(60); await p.tap(true); await sleep(400);
      let log = await p.evaluate(() => window.__said.slice());
      A.strictEqual(log.filter(x => x.k === "say").length, 1, "répondre arrête la lecture : " + JSON.stringify(log.map(x => x.k)));
      A.strictEqual(log[log.length - 1].k, "cancel", "la voix est coupée");
      /* écouter la consigne pendant la lecture : la consigne prend la suite, la phrase ne revient pas par-dessus */
      await p.waitForFunction(() => { const R = window.ZooHomoJeu.state; return R && R.run.r.length === 1 && document.querySelector("#homo-body .hm-tile:not([disabled])"); });
      await p.evaluate(() => { window.__voiceMs = 30; window.__said.length = 0; document.querySelector("#hm-hearsent").click(); document.querySelector("#homo-body .hm-say").click(); });
      await sleep(500);
      log = (await p.evaluate(() => window.__said.slice())).filter(x => x.k === "say").map(x => x.t);
      A.strictEqual(log.length, 2, "phrase commencée, puis consigne seule : " + JSON.stringify(log)); A.ok(/^Complète la phrase/.test(log[1]));
      await p.end();

      /* série sans aide (évaluation) */
      p = await eleve({ settings: soloOne("son-sont"), progress: work("son-sont", { st: "confirm", w: 1 }), voice: true });
      await p.go();
      A.strictEqual((await p.st()).m, "eval");
      r = await p.hear(); p.silent(r, "sans aide");
      A.ok(!/Réécouter l’astuce/.test(await p.text()), "sans aide : seulement la phrase à écouter");
      await p.shot("eleve-ecouter-la-phrase");
      await p.end();

      /* diagnostic : la phrase s’écoute, sans aide ni correction */
      p = await eleve({ settings: SOLO, voice: true });
      await p.go();
      A.strictEqual((await p.st()).m, "diag");
      A.strictEqual(await p.locator("#hm-hearsent").count(), 1, "bouton présent au diagnostic");
      r = await p.hear(); p.silent(r, "diagnostic");
      A.strictEqual((await p.st()).i, 0, "écouter ne fait pas avancer le diagnostic");
      A.ok(!/Réécouter l’astuce|L’astuce du Zoo/.test(await p.text()), "pas d’aide pédagogique au diagnostic");
      await p.shot("eleve-diagnostic-ecouter");
      await p.end();

      /* mot incomplet (« termin__ ») : ni le morceau ni sa fin ne sont dits */
      p = await eleve({ settings: soloOne("e-er"), progress: work("e-er"), voice: true });
      await p.go(); await p.evaluate(() => document.querySelector("#homo-body .go-next").click()); await sleep(150);
      r = await p.hear(); p.silent(r, "mot incomplet");
      const stem = /([A-Za-zÀ-ÿ]+)__/.exec(r.t)[1];
      A.ok(r.said.join(" ").toLowerCase().split(/[^a-zà-ÿ]+/).indexOf(stem.toLowerCase()) < 0, "le mot à compléter (« " + stem + "… ») n’est pas dit : " + r.said.join(" | "));
      await p.end();

      /* trou en tête de phrase : le trou s’allume tout de suite, la voix dit la suite */
      p = await eleve({ settings: soloOne("on-ont"), progress: work("on-ont"), voice: true });
      await p.go(); await p.evaluate(() => document.querySelector("#homo-body .go-next").click()); await sleep(150);
      let found = false;
      for (let i = 0; i < 10 && !found; i++) { if (/^__/.test((await p.st()).t)) found = true; else await p.answer(true); }
      A.ok(found, "une phrase qui commence par le trou");
      r = await p.hear(); p.silent(r, "trou en tête");
      A.strictEqual(r.exp.b, ""); A.strictEqual(r.said.length, 1); A.ok(r.inTap === 1 && r.litInTap, "la voix part dans le toucher, trou allumé");
      await p.end();
    });

    await cas("E12", "diagnostic parfait : ni récompense ni acquis ; 1re série réussie : pas acquis ; 2e série réussie : acquis", async () => {
      const p = await eleve({ settings: soloOne("ou-ou") });
      const before = await p.purse();
      await p.go();
      let s = await p.st();
      A.strictEqual(s.m, "diag"); A.strictEqual(s.n, 4, "une famille, 4 questions");
      for (let i = 0; i < 4; i++) await p.answer(true);
      await sleep(200);
      let t = await p.evaluate(() => document.querySelector("#homo-body").textContent);
      A.ok(/ou \/ où : 4 sur 4/.test(t) && /Tu le sais déjà bien/.test(t), "bilan du diagnostic : " + t);
      A.ok(!/Bravo|pièce|roue|acquis/i.test(t), "ni félicitations de série, ni récompense, ni « acquis » : " + t);
      A.deepStrictEqual(await p.purse(), before, "diagnostic parfait : aucune pièce, aucun tour de roue");
      A.ok(!/v-roue/.test(await p.view()), "la roue ne s’ouvre pas"); A.strictEqual(await p.locator("#homo-body .coin-win").count(), 0);
      let m = await p.mem();
      A.deepStrictEqual([m.fam["ou-ou"].st, m.fam["ou-ou"].w, m.fam["ou-ou"].m, m.fam["ou-ou"].s.length], ["confirm", 0, undefined, 0], "présumé acquis, 0 série réussie");
      A.strictEqual(await p.evaluate(() => { const S = window.__t.homoCfgOf("s1"), x = window.ZooHomo.status(window.__t.homoMine("s1"), S, "ou-ou", window.__homoNow); return x.wins + " sur " + x.need; }), "0 sur 2");
      await p.evaluate(() => document.querySelector("#homo-body .go-next").click()); await sleep(250);
      /* première série : entrée directe sans aide (l’astuce est passée), 10 questions */
      s = await p.st();
      A.deepStrictEqual([s.m, s.n, s.i], ["eval", 10, 0], "première série après un diagnostic parfait : sans aide, 10 questions");
      t = await p.text();
      A.ok(/Sans aide/.test(t) && !/L’astuce du Zoo|Réécouter l’astuce/.test(t), "l’astuce est passée : " + t.slice(0, 120));
      for (let i = 0; i < 10; i++) await p.answer(i !== 4);                 /* 9 sur 10 */
      await sleep(200);
      m = await p.mem(); let purse = await p.purse();
      A.deepStrictEqual([m.fam["ou-ou"].st, m.fam["ou-ou"].w, m.fam["ou-ou"].m], ["confirm", 1, undefined], "diagnostic parfait + une série réussie : PAS encore acquis");
      A.deepStrictEqual([purse.coins, purse.wheels], [before.coins + 2, before.wheels + 1], "la série réellement réussie est récompensée (2 pièces, un tour de roue)");
      t = await p.evaluate(() => document.querySelector("#homo-body").textContent);
      A.ok(/Série réussie ! Encore une série à réussir sans aide et c’est gagné\./.test(t) && !/Tu sais maintenant/.test(t), "bilan de la première série : " + t);
      await p.shot("eleve-diagnostic-parfait-premiere-serie");
      await p.evaluate(() => { window.__t.data.wheels.length = 0; window.__t.show("home"); }); await sleep(200);
      A.ok(/Ma mission : les homophones/.test(await p.homeText()), "la mission continue : il reste une série");
      await p.go();
      /* deuxième série */
      s = await p.st();
      A.deepStrictEqual([s.m, s.n, s.i], ["eval", 10, 0], "deuxième série : sans aide");
      for (let i = 0; i < 10; i++) await p.answer(i !== 2 && i !== 6);       /* 8 sur 10 = 80 % */
      await sleep(200);
      m = await p.mem(); purse = await p.purse();
      A.strictEqual(m.fam["ou-ou"].st, "ok", "deuxième série réussie : acquis"); A.ok(m.fam["ou-ou"].m > 0);
      A.deepStrictEqual(m.fam["ou-ou"].s.map(x => x.k + x.win + ":" + x.ok + "/" + x.n), ["e1:9/10", "e1:8/10"], "deux séries de 10 réellement réussies");
      A.strictEqual(purse.coins, before.coins + 4, "une récompense par série réussie, aucune pour le diagnostic");
      t = await p.evaluate(() => document.querySelector("#homo-body").textContent);
      A.ok(/Tu sais maintenant bien écrire « ou \/ où »/.test(t), "bilan : " + t);
      await p.end();
    });
    await cas("E13", "démo sans compte : pas d’homophones dans le Zoo de Léo, rien d’écrit sur les homophones, aucun envoi au serveur", async () => {
      const ctx = await b.newContext({ viewport: { width: 1024, height: 768 }, reducedMotion: "reduce" });
      const p = await ctx.newPage(), errs = [], out = []; p.setDefaultTimeout(10000);
      p.on("pageerror", e => errs.push(e.message));
      await ctx.route("**/*", r => { const u = r.request().url(); if (u.startsWith(base)) return r.continue(); out.push(u); return r.abort(); });
      await p.goto(base + "zoo-connecte.html?demo=1&new=1");
      await p.waitForFunction(() => document.querySelector("#home-body") && document.querySelector("#home-body").innerText.length > 10);
      await sleep(1200);
      A.strictEqual(await p.evaluate(() => typeof window.ZooHomo + "," + typeof window.ZooHomoJeu), "object,object", "le module est chargé dans la démo, sans y être proposé");
      A.ok(!/homophone/i.test(await p.evaluate(() => document.body.innerText)), "aucune mention des homophones dans la démo");
      A.strictEqual(await p.evaluate(() => { const v = document.getElementById("v-homo"); return !v || v.hidden; }), true, "écran des homophones fermé");
      const st = await p.evaluate(() => { let s = ""; for (let i = 0; i < sessionStorage.length; i++) s += sessionStorage.getItem(sessionStorage.key(i)); for (let i = 0; i < localStorage.length; i++) s += localStorage.getItem(localStorage.key(i)); return s; });
      A.ok(st.length > 50 && !/"homo"/.test(st), "mémoire de la démo sans clé « homo »");
      /* seule lecture connue de la démo, déjà sur main et sans compte : les voix enregistrées du Zoo (audio-lecture.js) ; rien d’autre ne part */
      A.deepStrictEqual(out.filter(u => /supabase\.co/.test(u) && !/\/rpc\/get_voice_overrides$/.test(u)), [], "aucun envoi au vrai serveur");
      A.deepStrictEqual(errs, [], "aucune erreur de page");
      await ctx.close();
    });
  } finally { await b.close(); srv.kill(); }
  console.log(bad ? "\n" + bad + " ÉCHEC(S) sur " + (n + bad) : "\nTOUT EST BON : " + n + " cas");
  process.exit(bad ? 1 : 0);
})();
