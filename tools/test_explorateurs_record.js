/* Les Explorateurs dans la salle de jeux : partie perdue, record personnel par carte et record de la classe (migration 20270101, simulée par
   le faux serveur avec les mêmes règles ; les vraies règles SQL : sh tools/sql/run_explorateurs_record.sh). Vérifie aussi que tout marche
   quand la migration n’est pas appliquée. python3 tools/build_test_pages.py avant. Aucun compte réel. CAPTURES=dossier : images. */
const A = require("node:assert/strict"), { chromium } = require("playwright"), { spawn } = require("node:child_process"), { once } = require("node:events"), path = require("node:path"), fs = require("node:fs");
const port = 8886, url = "http://127.0.0.1:" + port + "/", CAP = process.env.CAPTURES || "", S = "s-moi";
let n = 0; function ok(t) { n++; console.log("OK " + t); }
/* une horloge commune à la page et au jeu : avance(…) fait passer le même temps pour la tablette et pour le faux serveur */
const HORLOGE = () => { window.__saut = 0; const d = Date.now.bind(Date), p = performance.now.bind(performance); Date.now = () => d() + window.__saut; performance.now = () => p() + window.__saut; };
(async () => {
  const srv = spawn("python3", ["-u", "-m", "http.server", port, "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")]); let b;
  try {
    await once(srv.stdout, "data"); if (CAP) fs.mkdirSync(CAP, { recursive: true });
    b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"], ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
    async function ouvre(o) {
      o = o || {};
      const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: "reduce", deviceScaleFactor: CAP ? 2 : 1 }), p = await c.newPage(), errors = [];
      p.on("pageerror", e => errors.push(e.message)); p.setDefaultTimeout(20000); await p.addInitScript(HORLOGE);
      await p.addInitScript(o => { window.__exploServeur = !!o.serveur; if (o.classe) window.__teacherSettingsFixture = { explo: { cartes: { buffon: { classes: ["c1"] } } } }; window.__meFixture = { progress: Object.assign({ coins: 20, credits: 9, arcadeUnlocked: ["explo", "memory"] }, o.progress || {}) }; }, o);
      await p.route("**/*", r => r.request().url().startsWith(url) ? r.continue() : r.abort());
      await p.goto(url + "zoo-test.html?sanscadeau=1" + (o.adresse || "")); await p.waitForFunction(() => window.__t && document.querySelector(".go-next, .porte")); await p.waitForTimeout(900);
      const etat = () => p.evaluate(s => { const d = __t.getData(); return { coins: __t.coins(s), credits: __t.credits(s), hi: (d.hi[s] || {}).explo || null, appels: __srv.calls.filter(x => /explo|submit_score/.test(x)), srv: __srv.me.progress.coins, best: __srv.explo ? Object.assign({}, __srv.explo.best) : null }; }, S);
      const cadre = () => p.frames().find(x => /explorateurs\/index\.html/.test(x.url()));
      const avance = async ms => { await p.evaluate(x => { window.__saut += x; }, ms); await cadre().evaluate(x => { window.__saut += x; }, ms); };
      async function lance(carte) {
        if (await p.locator(".game-result .go-next").count()) await p.locator(".game-result .go-next").click(); else { await p.evaluate(() => __t.show("jeux")); await p.locator('.arcade-tile[data-game="explo"]').click(); }
        await p.locator(".explo-frame").waitFor(); await p.waitForFunction(() => document.querySelector(".explo-wait").hidden);
        const f = p.frameLocator(".explo-frame"); if (carte) await f.locator(".ex-choix-carte", { hasText: carte }).click();
        await cadre().waitForFunction(() => window.ZooExploPartie && !document.getElementById("ex-jouer").disabled); await p.waitForTimeout(250);
        const record = await f.locator("#ex-record").isVisible() ? await f.locator("#ex-record").textContent() : ""; await f.locator("#ex-jouer").click(); await p.waitForTimeout(150); return record;
      }
      const attrape = async (i, s) => { const c = cadre(); await c.waitForFunction(k => { const E = ZooExploPartie.E; return E.i === k && E.animal && !E.coup; }, i); if (s) { const e = await c.evaluate(() => ZooExploPartie.ecoule()); await avance(s * 1000 - e); } await c.evaluate(() => { const E = ZooExploPartie.E; E.J.x = E.animal.x + 1.2; E.J.z = E.animal.z + 1.2; }); await c.waitForFunction(() => ZooExploPartie.E.coup > 0); };
      const gagne = async s => { await attrape(0); await attrape(1); await attrape(2, s); };
      const resultat = async () => { await p.locator(".game-result").waitFor(); return p.locator(".game-result").innerText(); };
      const photo = nom => CAP ? p.screenshot({ path: path.join(CAP, nom + ".png") }) : null;
      return { p, etat, lance, attrape, gagne, resultat, avance, cadre, photo, fin: async () => { A.deepEqual(errors, []); await c.close(); } };
    }

    async function perdu() {   /* défaite : ni pièce, ni record, ni appel de fin ; puis sortie, puis page quittée pendant une partie */
      const z = await ouvre({ serveur: true }); await z.lance(); await z.attrape(0); await z.attrape(1); await z.cadre().waitForFunction(() => ZooExploPartie.E.i === 2); await z.avance(121000);
      const t = await z.resultat(); A.match(t, /Temps écoulé/); A.match(t, /2 animaux sur 3/); A.match(t, /Rejouer/); A.match(t, /Retour aux jeux/); await z.photo("zoo-temps-ecoule");
      let e = await z.etat(); A.equal(e.coins, 20, "aucune pièce"); A.equal(e.hi.n, 1, "partie comptée"); A.equal(e.hi.cartes, undefined, "aucun record"); A.ok(!e.appels.includes("student_explo_finish")); A.deepEqual(e.best, { "s-lea|paris:e1": 70000 });
      await z.lance(); await z.attrape(0); await z.p.evaluate(() => __t.show("jeux")); await z.p.waitForTimeout(400); await z.p.evaluate(() => { window.__saut += 200000; }); await z.p.waitForTimeout(500);
      e = await z.etat(); A.equal(await z.p.locator(".explo-frame, .game-result").count(), 0); A.equal(e.coins, 20); A.equal(e.hi.n, 1, "partie quittée : aucun résultat après coup"); await z.fin();
      ok("partie perdue ou quittée : message simple, ni pièce, ni record, ni envoi au serveur ; rien après coup");
    }
    async function classe() {   /* record de la classe : affiché avant de jouer, pris à une camarade, puis battu */
      const z = await ouvre({ serveur: true, progress: { hi: { explo: { best: 4, last: 9, n: 6 }, memory: { best: 12, last: 12, n: 3 } } } });
      A.equal(await z.lance(), "👑 Record de la classe : 1 min 10,0 s, 🐼 Léa"); await z.photo("zoo-record-a-battre"); await z.gagne(80);
      let t = await z.resultat(), e = await z.etat(); A.match(t, /Premier score/); A.match(t, /1 min 20,\d s/); A.equal(e.coins, 21); A.equal(e.hi.best, 4, "ancien record gardé, sans servir de preuve"); A.equal(e.hi.n, 7); A.ok(e.best["s-moi|paris:e1"] >= 80000);
      A.match(await z.p.locator("#game-abs").textContent(), /Record de la classe : 1 min 10,0 s, 🐼 Léa/);
      await z.lance(); await z.gagne(60); t = await z.resultat(); await z.photo("zoo-record-de-la-classe"); e = await z.etat(); A.match(t, /Record absolu/i); A.match(t, /Tu prends le record de 🐼 Léa : 1 min 10,0 s/); A.match(t, /\+10 pièces d’or en tout/); A.equal(e.coins, 31, "10 en tout, pièce de l’objectif comprise");
      A.equal(await z.lance(), "👑 Record de la classe : 1 min 00,0 s, c’est toi !".replace("00,0", (await z.etat()).best["s-moi|paris:e1"] % 60000 / 1000 < 10 ? "0" + ((await z.etat()).best["s-moi|paris:e1"] % 60000 / 1000).toFixed(1).replace(".", ",") : "??"));
      await z.gagne(50); t = await z.resultat(); e = await z.etat(); A.match(t, /Tu améliores ton propre record/); A.equal(e.coins, 34, "3 pour son propre record"); 
      await z.lance(); await z.gagne(55); t = await z.resultat(); e = await z.etat(); A.match(t, /Ton score : 55,\d s\. Ton record : 50,\d s/); A.equal(e.coins, 35); A.equal(e.appels.filter(x => x === "student_explo_finish").length, 4); A.ok(!e.appels.includes("student_submit_score"));
      await z.p.waitForFunction(c => __srv.me.progress.coins === c, e.coins); A.deepEqual((await z.p.evaluate(() => __srv.me.progress.hi.memory)), { best: 12, last: 12, n: 3 }, "les autres jeux ne bougent pas"); await z.fin();
      ok("record de la classe : affiché avant de jouer, pris à Léa (+10), amélioré (+3), plus petit = meilleur ; ancien record personnel gardé mais jamais compté");
    }
    async function refus() {   /* temps incohérent, réseau absent, course entre la sortie et l’enregistrement */
      const z = await ouvre({ serveur: true }); await z.lance(); await z.p.waitForFunction(() => Object.keys(__srv.explo.runs).length === 1); await z.p.evaluate(() => { __srv.explo.tolerance = 500; window.__saut += 20000; });   /* pour le serveur, 20 s de plus ont passé */
      await z.gagne(60); let t = await z.resultat(), e = await z.etat(); A.match(t, /n’a pas pu être vérifié pour le record de la classe/); A.equal(e.best["s-moi|paris:e1"], undefined); A.equal(e.coins, 21); A.ok(e.hi.cartes["paris:e1"].best >= 60000, "record personnel gardé");
      await z.p.evaluate(() => { __srv.explo.tolerance = 5000; }); await z.lance(); await z.attrape(0); await z.attrape(1); await z.p.evaluate(() => { __srv.offline = true; }); await z.attrape(2, 58); t = await z.resultat(); await z.p.waitForTimeout(200); A.match(t, /Pas de réseau/); A.equal((await z.etat()).best["s-moi|paris:e1"], undefined);
      await z.p.evaluate(() => { __srv.offline = false; }); await z.p.waitForTimeout(300); await z.lance(); await z.gagne(52); await z.p.evaluate(() => __t.show("jeux"));   /* l’élève part pendant l’animation : le résultat est gardé, rien ne s’affiche ailleurs */
      await z.p.waitForFunction(() => __srv.explo.best["s-moi|paris:e1"] < 53000); await z.p.waitForTimeout(5000); A.equal(await z.p.locator(".game-result").count(), 0, "pas de fenêtre par-dessus un autre écran");
      e = await z.etat(); A.equal(e.appels.filter(x => x === "student_explo_reward").length, 1); await z.fin();
      ok("temps incohérent ou réseau coupé : record personnel seulement, dit à l’élève ; quitter pendant l’animation garde la victoire, une seule fois");
    }
    async function cartes() {   /* une carte ne pollue pas l’autre */
      const z = await ouvre({ serveur: true, classe: true }); A.equal(await z.lance("Quartier"), "👑 Record de la classe : à établir"); await z.gagne(45); A.match(await z.resultat(), /Premier score/);
      A.match(await z.lance("Paris"), /1 min 10,0 s, 🐼 Léa/); await z.gagne(90); let t = await z.resultat(); A.match(t, /Premier score/); const e = await z.etat(); A.deepEqual(Object.keys(e.hi.cartes).sort(), ["buffon:e1", "paris:e1"]); A.ok(e.hi.cartes["buffon:e1"].best < 46000 && e.hi.cartes["paris:e1"].best >= 90000); A.ok(e.best["s-moi|buffon:e1"] < 46000 && e.best["s-moi|paris:e1"] >= 90000);
      await z.fin(); ok("deux cartes, deux records (personnels et de la classe), jamais mêlés");
    }
    async function sansMigration() {   /* migration non appliquée : rien ne casse, un seul essai d’appel par page */
      const z = await ouvre({}); A.equal(await z.lance(), ""); await z.gagne(60); let t = await z.resultat(), e = await z.etat(); A.match(t, /Premier score/); A.doesNotMatch(t, /classe|réseau/); A.equal(e.coins, 21); A.deepEqual(e.appels, ["student_explo_records"], "fonction absente : jamais redemandée");
      A.match(await z.lance(), /^Ton record : 1 min 00,\d s$/); await z.gagne(50); t = await z.resultat(); e = await z.etat(); A.match(t, /Nouveau record/); A.equal(e.coins, 22); A.deepEqual(e.appels, ["student_explo_records"]); await z.fin();
      ok("migration non appliquée : le jeu et le record personnel marchent, sans erreur ni appel répété");
    }
    async function maison() {   /* Mode Maison : pour le plaisir */
      const z = await ouvre({ serveur: true, adresse: "&maison=1" }); await z.p.locator(".home-welcome .go-next").click(); await z.lance(); await z.gagne(40); const t = await z.resultat(), e = await z.etat(); A.doesNotMatch(t, /pièce|classe/); A.deepEqual(e.best, { "s-lea|paris:e1": 70000 }); A.deepEqual(e.appels, []); A.equal(e.hi, null, "rien dans les résultats officiels"); A.equal(e.srv, 20); await z.fin();
      ok("Mode Maison : la partie se joue, sans pièce, sans record officiel, sans aucun appel au serveur");
    }
    async function entreDeux() {   /* la situation change pendant la partie, ou entre la fin et le versement de la prime (+10 pris à Léa) */
      const CAS = { carte: () => { __teacherSettingsFixture.explo.cartes.buffon.classes = []; }, recompenses: () => { __teacherSettingsFixture.reward = false; }, maison: () => { __srv.mode = "home"; }, eleve: () => { __srv.explo.suspendu[__srv.me.id] = true; }, classe: () => { __srv.me.class_id = "c2"; } };
      const NORMAL = () => { __teacherSettingsFixture.explo.cartes.buffon.classes = ["c1"]; delete __teacherSettingsFixture.reward; __srv.mode = "legacy"; __srv.explo.suspendu = {}; __srv.me.class_id = "c1"; };
      await Promise.all([0, 1].map(async k => { for (const motif of Object.keys(CAS).filter((x, i) => i % 2 === k)) {
        const carte = motif === "carte" ? "Quartier" : "Paris", cle = (motif === "carte" ? "buffon" : "paris") + ":e1", z = await ouvre({ serveur: true, classe: true }), change = "(" + CAS[motif] + ")()", normal = "(" + NORMAL + ")()";
        await z.p.evaluate(([c, k]) => { __srv.explo.best = { ["s-lea|" + k]: 70000 }; const vrai = __api.student_explo_reward; window.__rep = []; __api.student_explo_reward = a => { if (__rep.length === 0) eval(c); const r = vrai(a); __rep.push([a.p_run, r]); return r; }; }, [change, cle]);
        await z.lance(carte); await z.gagne(50); const t = await z.resultat(); await z.p.waitForTimeout(300); let e = await z.etat(); const rep = await z.p.evaluate(() => __rep);
        A.deepEqual([rep.length, rep[0][1].gain, rep[0][1].reason], [1, 0, motif]); A.match(t, /Record absolu/); A.doesNotMatch(t, /\+10/, motif); A.equal(e.srv, 21, motif + " : seulement la pièce de l’objectif, gagnée avant"); A.equal(e.best["s-moi|" + cle] < 51000, true, "temps vérifié gardé");
        const apres = await z.p.evaluate(([n, run]) => { eval(n); return [1, 2].map(() => __api.student_explo_reward({ p_run: run, p_version: __srv.version }).gain).concat(__srv.me.progress.coins); }, [normal, rep[0][0]]); A.deepEqual(apres, [0, 0, 21], motif + " : retour à la normale, prime toujours refusée"); await z.fin();
      } }));
      const z = await ouvre({ serveur: true }); await z.lance(); await z.attrape(0); await z.attrape(1); await z.p.evaluate(() => { __srv.mode = "home"; }); await z.attrape(2, 50); const t = await z.resultat(); await z.p.waitForTimeout(1200); let e = await z.etat();
      A.match(t, /n’a pas pu être vérifié/); A.equal(e.srv, 20, "gel pendant la partie : aucune pièce officielle"); A.equal(e.best["s-moi|paris:e1"], undefined); A.ok(!e.appels.includes("student_explo_reward")); A.equal(await z.p.evaluate(() => (__srv.me.progress.hi || {}).explo), undefined);
      await z.p.evaluate(() => { __srv.mode = "class"; const d = __t.getData(); d.coins["s-moi"] = 99; __t.save && __t.save(); }); await z.p.waitForTimeout(1200); A.equal((await z.etat()).srv, 20, "dégel : la page ouverte pendant le gel ne rend rien"); await z.fin();
      ok("carte retirée, récompenses coupées, gel, suspension, classe changée entre la fin et le versement : pas de prime, même après retour à la normale ; gel pendant la partie : ni pièce ni record");
    }
    const LOTS = { entreDeux, perdu, classe, refus, cartes, sansMigration, maison }, choix = process.argv.slice(2), noms = Object.keys(LOTS).filter(x => !choix.length || choix.includes(x));
    /* trois lots à la fois : pages indépendantes, même navigateur */
    const file = noms.slice(); let echec = null; await Promise.all([0, 1, 2].map(async () => { while (file.length && !echec) { const x = file.shift(); try { await LOTS[x](); } catch (e) { echec = echec || e; console.error("lot " + x); } } })); if (echec) throw echec;
    console.log(n + " parties réussies");
  } finally { if (b) await b.close(); srv.kill(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
