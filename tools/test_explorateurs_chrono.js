/* Les Explorateurs : la partie de deux minutes. Compte à rebours en temps réel, défaite, victoire à la limite, pause, page cachée,
   changement d’heure de l’appareil, rotation, sortie, et une seule issue par partie. python3 tools/build_test_pages.py avant.
   Le temps est avancé par __saut (les deux horloges du navigateur) ; aucune commande d’essai n’existe dans le jeu lui-même.
   CAPTURES=dossier : images du chrono et de l’écran « Temps écoulé ». */
const A = require("node:assert/strict"), { chromium } = require("playwright"), { spawn } = require("node:child_process"), { once } = require("node:events"), path = require("node:path"), fs = require("node:fs");
const port = 8885, url = "http://127.0.0.1:" + port + "/explorateurs/", CAP = process.env.CAPTURES || "";
let n = 0; function ok(t) { n++; console.log("OK " + t); }
const HORLOGE = () => { window.__saut = 0; window.__sautPerf = 0; const d = Date.now.bind(Date), p = performance.now.bind(performance); Date.now = () => d() + window.__saut; performance.now = () => p() + window.__saut + window.__sautPerf; };
/* un parent qui note les messages, comme la salle de jeux */
const CADRE = "<!doctype html><meta charset=utf-8><style>html,body,iframe{margin:0;border:0;width:100%;height:100%;display:block}</style><script>window.recus=[];addEventListener('message',e=>recus.push(e.data))</script><iframe id=jeu src='index.html?carte=essai&v=2&integre=1&partie=essai&son=0&graine=5'></iframe>";
(async () => {
  const srv = spawn("python3", ["-u", "-m", "http.server", port, "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")]); let b;
  try {
    await require("./serveur_essai").pret(srv, port); if (CAP) fs.mkdirSync(CAP, { recursive: true });
    b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"], ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
    async function ouvre(w, h, o) {
      o = o || {};
      const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, reducedMotion: "reduce", deviceScaleFactor: CAP ? 2 : 1 }), p = await c.newPage(), errors = [];
      p.on("pageerror", e => errors.push(e.message)); p.setDefaultTimeout(20000); await p.addInitScript(HORLOGE);
      await p.route("**/*", r => r.request().url().startsWith("http://127.0.0.1:" + port + "/") ? r.continue() : r.abort());
      if (o.cadre) await p.route("**/cadre-chrono.html", r => r.fulfill({ contentType: "text/html", body: o.html || CADRE }));
      await p.goto(url + (o.cadre ? "cadre-chrono.html" : o.adresse || "index.html?carte=essai&graine=5&son=0"));
      await p.waitForFunction(() => true); let f = p; if (o.cadre) { await p.waitForFunction(() => recus.some(m => m.type === "pret")); f = p.frames().find(x => /index\.html/.test(x.url())); }
      await f.waitForFunction(() => window.ZooExploPartie && !document.getElementById("ex-jouer").disabled);
      return { p, f, c, errors, fin: async () => { A.deepEqual(errors, []); await c.close(); } };
    }
    const joue = f => f.locator("#ex-jouer").tap(), saute = (f, s) => f.evaluate(x => { window.__saut += x * 1000; }, s), lu = f => f.locator("#ex-chrono-t").textContent(), issue = f => f.evaluate(() => ZooExploPartie.E.issue);
    const vers = f => f.evaluate(() => { const E = ZooExploPartie.E, m = E.missions[E.i], q = E.M.proche(m.p[0] + 1.5, m.p[1], 6); E.J.x = q[0]; E.J.z = q[1]; });
    const attrape = async (f, i) => { await f.waitForFunction(k => ZooExploPartie.E.i === k && !ZooExploPartie.E.coup && ZooExploPartie.E.animal, i); await vers(f); await f.waitForFunction(() => ZooExploPartie.E.coup > 0); };
    const types = p => p.evaluate(() => recus.map(m => m.type).filter(t => t !== "actif"));

    /* 1. le temps part de « Jouer ! », descend en temps réel, ne repart pas à la rotation, change de couleur à la fin */
    {
      const { p, f, fin } = await ouvre(375, 667);
      A.match(await p.locator("#ex-accueil").innerText(), /2 minutes/); await saute(f, 60); await joue(f); A.match(await lu(f), /^0(2:00|1:59)$/, "le temps passé sur l’accueil ne compte pas");
      await p.waitForTimeout(2100); A.match(await lu(f), /^01:5[78]$/); await saute(f, 47); await p.waitForTimeout(300); const t = await lu(f); A.match(t, /^01:1[01]$/, t);
      if (CAP) await p.screenshot({ path: path.join(CAP, "chrono-iphone-portrait.png") });
      for (const [w, h, nom] of [[667, 375, "paysage"], [375, 667, "portrait"], [320, 568, "petit"], [1024, 768, "ipad"]]) {
        await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(500); const x = await lu(f); A.ok(x <= t && x > "01:00", nom + " : la rotation ne remet pas le temps à zéro (" + x + ")");
        const B = async s => p.locator(s).boundingBox(), T = await B("#ex-chrono"), R = await B("#ex-radar"), J = await B("#ex-manette"), Q = await B("#ex-pause"), taille = await p.locator("#ex-chrono-t").evaluate(e => parseFloat(getComputedStyle(e).fontSize));
        A.ok(T.x >= 0 && T.y >= 0 && T.x + T.width <= R.x && T.y + T.height <= J.y && taille >= 22, nom + " : chrono lisible, à l’écart du radar et du joystick"); A.ok(T.x + T.width <= Q.x || T.y + T.height <= Q.y || T.y >= Q.y + Q.height, nom + " : chrono à l’écart de la pause");
        if (CAP) await p.screenshot({ path: path.join(CAP, "chrono-" + nom + ".png") });
      }
      const cl = () => f.locator("#ex-chrono").getAttribute("class"); A.equal(await cl(), "ex-chrono"); const a_ = ms => f.evaluate(x => { window.__saut += x - ZooExploPartie.ecoule(); }, ms); await a_(95000); await p.waitForTimeout(300); A.match(await cl(), /ex-presse$/); await a_(112000); await p.waitForTimeout(300); A.match(await cl(), /ex-fini/);
      await fin(); ok("compte à rebours de 2 minutes en temps réel (02:00 → …) : part de « Jouer ! », lisible à toutes les tailles, jamais remis à zéro par une rotation");
    }
    /* 2. 00:00 sans les trois animaux : défaite simple, une seule fois, plus rien ne marche ensuite ; on peut recommencer */
    {
      const { p, f, fin } = await ouvre(375, 667); await joue(f); await attrape(f, 0); await f.waitForFunction(() => ZooExploPartie.E.i === 1 && !ZooExploPartie.E.coup);
      await f.evaluate(() => ZooExploPartie.entre(1, 0)); await saute(f, 121); await p.locator("#ex-perdu").waitFor(); A.equal(await lu(f), "00:00"); A.equal(await issue(f), "perdu");
      A.match(await p.locator("#ex-perdu").innerText(), /Temps écoulé[\s\S]*Tu as retrouvé 1 animal sur 3/); if (CAP) await p.screenshot({ path: path.join(CAP, "temps-ecoule.png") });
      const a = await f.evaluate(() => ZooExploPartie.position()); await vers(f).catch(() => 0); const z = await f.evaluate(() => ZooExploPartie.position()); await p.waitForTimeout(500);
      A.deepEqual(await f.evaluate(() => [ZooExploPartie.E.i, ZooExploPartie.E.issue, ZooExploPartie.E.joue]), [1, "perdu", false], "un animal rejoint après 00:00 ne compte pas"); A.deepEqual(await f.evaluate(() => ZooExploPartie.position()), z);
      await f.evaluate(() => { ZooExploPartie.pause(true); ZooExploPartie.pause(false); ZooExploPartie.debut(); }); A.equal(await p.locator("#ex-pause-ecran").isVisible(), false); A.equal(await p.locator("#ex-fin").isVisible(), false); A.equal(await issue(f), "perdu");
      await p.locator("#ex-rejouer").tap(); await p.waitForFunction(() => window.ZooExploPartie && !ZooExploPartie.E.issue && !document.getElementById("ex-jouer").disabled); await joue(f); A.match(await lu(f), /^0(2:00|1:59)$/, "nouvelle partie = deux minutes neuves");
      await fin(); ok("00:00 : « Temps écoulé », nombre trouvé, recommencer ou quitter ; un animal rejoint trop tard ne compte pas");
    }
    /* 3. victoire à la limite : le troisième animal rejoint à temps décide de la partie, même si l’animation dépasse 00:00 */
    {
      const { p, f, fin } = await ouvre(390, 844, { cadre: true }); await joue(f); await attrape(f, 0); await attrape(f, 1); await f.waitForFunction(() => ZooExploPartie.E.i === 2 && !ZooExploPartie.E.coup);
      await f.evaluate(() => { window.__saut += 119300 - ZooExploPartie.ecoule(); }); await vers(f); await f.waitForFunction(() => ZooExploPartie.E.issue); A.equal(await issue(f), "gagne", "rejoint à moins de 2 minutes");
      await saute(f, 30); await f.evaluate(() => { ZooExploPartie.pause(true); document.getElementById("ex-quitter").click(); }); A.equal(await f.locator("#ex-pause-ecran").isVisible(), false, "plus de pause ni de sortie une fois la partie gagnée");
      await p.waitForFunction(() => recus.some(m => m.type === "fin")); await p.waitForTimeout(400); A.deepEqual(await types(p), ["pret", "debut", "gagne", "fin"], "un seul résultat");
      const g = await p.evaluate(() => recus.find(m => m.type === "gagne")); A.ok(g.ms >= 119300 && g.ms < 120000 && g.ms % 100 === 0 && g.animaux === 3 && g.regle === "e1", JSON.stringify(g)); await fin();
      /* le même geste une seconde trop tard */
      const q = await ouvre(390, 844, { cadre: true }); await joue(q.f); await attrape(q.f, 0); await attrape(q.f, 1); await q.f.waitForFunction(() => ZooExploPartie.E.i === 2 && !ZooExploPartie.E.coup);
      await q.f.evaluate(() => { window.__saut += 120000 - ZooExploPartie.ecoule(); const E = ZooExploPartie.E, m = E.missions[2], x = E.M.proche(m.p[0] + 1.5, m.p[1], 6); E.J.x = x[0]; E.J.z = x[1]; });
      await q.p.waitForFunction(() => recus.some(m => m.type === "perdu")); await q.p.waitForTimeout(2500); A.deepEqual(await types(q.p), ["pret", "debut", "perdu"]); A.equal(await q.p.evaluate(() => recus.find(m => m.type === "perdu").animaux), 2); await q.fin();
      /* le temps finit pendant l’animation du deuxième animal : il compte comme retrouvé, la partie est perdue une seule fois */
      const r = await ouvre(390, 844, { cadre: true }); await joue(r.f); await attrape(r.f, 0); await attrape(r.f, 1); await saute(r.f, 121); await r.p.waitForFunction(() => recus.some(m => m.type === "perdu")); await r.p.waitForTimeout(2500);
      A.deepEqual(await types(r.p), ["pret", "debut", "perdu"]); A.equal(await r.p.evaluate(() => recus.find(m => m.type === "perdu").animaux), 2); await r.fin();
      ok("limite : rejoint à 119,3 s = gagné même si l’animation finit après ; à 120 s = perdu ; jamais deux résultats");
    }
    /* 4. pause, page cachée, veille, heure de l’appareil : le temps réel continue, aucun avantage */
    {
      const { p, f, fin } = await ouvre(375, 667); await joue(f); await p.locator("#ex-pause").tap(); A.match(await p.locator("#ex-pause-ecran").innerText(), /Le chrono continue/);
      await saute(f, 40); await p.waitForTimeout(400); A.match(await p.locator("#ex-pause-reste").textContent(), /^01:(1\d|20)$/); if (CAP) await p.screenshot({ path: path.join(CAP, "pause.png") }); await p.locator("#ex-reprendre").tap(); A.match(await lu(f), /^01:(1\d|20)$/);
      const cache = oui => f.evaluate(x => { Object.defineProperty(document, "hidden", { configurable: true, get: () => x }); document.dispatchEvent(new Event("visibilitychange")); }, oui);
      await cache(true); A.equal(await f.evaluate(() => ZooExploPartie.E.pause), true, "page cachée = pause"); await saute(f, 30); await cache(false); A.match(await lu(f), /^00:(4\d|50)$/, "au retour, le temps passé est compté tout de suite"); await p.locator("#ex-reprendre").tap();
      /* l’heure de l’appareil reculée d’une heure ne rend pas de temps ; une veille (performance figée, Date avance) non plus */
      const t = await lu(f); await f.evaluate(() => { window.__saut -= 3600000; window.__sautPerf += 3600000; }); await p.waitForTimeout(400); A.ok(await lu(f) <= t, "heure reculée"); await f.evaluate(() => { window.__saut += 3600000; window.__sautPerf -= 3600000; });
      await f.evaluate(() => { window.__saut += 20000; window.__sautPerf -= 20000; }); await p.waitForTimeout(400); A.match(await lu(f), /^00:([12]\d|30)$/, "veille comptée");
      await p.locator("#ex-pause").tap(); await saute(f, 60); await p.locator("#ex-perdu").waitFor(); A.equal(await p.locator("#ex-pause-ecran").isVisible(), false, "le temps finit aussi en pause : un seul écran");
      await fin(); ok("pause, page cachée, veille, heure de l’appareil reculée : le chrono compte toujours le temps réel");
    }
    /* 4 bis. page du Zoo restée ouverte depuis l’ancienne version : fin de partie dans l’ancien format, défaite = retour à la salle */
    {
      const vieux = CADRE.replace("&v=2", "");
      for (const s of [40, 121]) { const z = await ouvre(390, 844, { cadre: true, html: vieux }); await joue(z.f); await attrape(z.f, 0); await attrape(z.f, 1); await z.f.waitForFunction(() => ZooExploPartie.E.i === 2 && !ZooExploPartie.E.coup); await saute(z.f, s); if (s < 120) await attrape(z.f, 2); await z.p.waitForFunction(x => recus.some(m => m.type === x), s < 120 ? "fin" : "quitte"); if (s < 120) { const m = await z.p.evaluate(() => recus.find(m => m.type === "fin")); A.ok(m.animaux === 3 && m.secondes >= 40 && m.secondes < 60, JSON.stringify(m)); } else A.ok(!(await types(z.p)).includes("perdu")); await z.fin(); }
      ok("ancienne page du Zoo encore ouverte : la partie se termine normalement, sans bloquer l’élève");
    }
    /* 5. sortie et clics répétés : un seul départ, un seul message de sortie, chrono arrêté */
    {
      const { p, f, fin } = await ouvre(375, 667, { cadre: true }); await f.evaluate(() => { const j = document.getElementById("ex-jouer"); j.click(); j.click(); j.click(); }); await p.waitForTimeout(300);
      await f.locator("#ex-pause").tap(); await f.evaluate(() => { const q = document.getElementById("ex-quitter"); q.click(); q.click(); }); await saute(f, 200); await p.waitForTimeout(700); A.deepEqual(await types(p), ["pret", "debut", "quitte"], "quitter : ni défaite ni victoire ensuite");
      await p.evaluate(() => { document.getElementById("jeu").contentWindow.postMessage({ zooExplo: 1, type: "record", partie: "autre", texte: "faux" }, location.origin); }); await p.waitForTimeout(150); A.equal(await f.locator("#ex-record").textContent(), "");
      await p.evaluate(() => { document.getElementById("jeu").contentWindow.postMessage({ zooExplo: 1, type: "record", partie: "essai", texte: "👑 <b>x</b>" }, location.origin); }); await p.waitForTimeout(150); A.equal(await f.locator("#ex-record").textContent(), "👑 <b>x</b>", "texte, jamais du code");
      await fin(); ok("clics répétés et sortie : une seule issue, chrono arrêté, aucun résultat après coup");
    }
    console.log(n + " parties réussies");
  } finally { if (b) await b.close(); srv.kill(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
