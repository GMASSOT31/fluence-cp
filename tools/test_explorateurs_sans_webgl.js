/* Les Explorateurs sur un vieil iPad (iOS 12) SIMULÉ : aucun contexte WebGL, puis module 3D illisible ; le jeu doit passer au rendu de secours 2D.
   Pour chaque cas : ville dessinée, chrono, vrais gestes au doigt, pause, défaite et victoire, seul puis dans la salle de jeux. On retire aussi ce que
   Safari 12 n’a pas (PointerEvent, AudioContext sans préfixe, roundRect, matchAll, allSettled…). CE N’EST PAS UN VRAI APPAREIL : le moteur reste
   Chromium ; même simulation dans WebKit : node tools/test_explorateurs_webkit.js sanswebgl. python3 tools/build_test_pages.py avant. CAPTURES=dossier. */
const A = require("node:assert/strict"), { chromium } = require("playwright"), { spawn } = require("node:child_process"), { once } = require("node:events"), path = require("node:path"), fs = require("node:fs");
const port = 8889, url = "http://127.0.0.1:" + port + "/", CAP = process.env.CAPTURES || "", S = "s-moi";
let n = 0; function ok(t) { n++; console.log("OK " + t); }
const VIEUX = () => {
  window.__gl = []; const vrai = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (t) { if (/webgl/i.test(t)) { window.__gl.push(t); return null; } return vrai.apply(this, arguments); };
  delete window.WebGLRenderingContext; delete window.WebGL2RenderingContext; delete window.OffscreenCanvas;
  window.webkitAudioContext = window.AudioContext; delete window.AudioContext;
  ["PointerEvent", "ResizeObserver", "structuredClone", "queueMicrotask"].forEach(x => { delete window[x]; });
  delete CanvasRenderingContext2D.prototype.roundRect; delete String.prototype.matchAll; delete String.prototype.replaceAll; delete Array.prototype.at; delete Promise.allSettled; delete Object.fromEntries;
  delete Element.prototype.requestFullscreen; delete MediaQueryList.prototype.addEventListener;
  window.__saut = 0; const d = Date.now.bind(Date), p = performance.now.bind(performance); Date.now = () => d() + window.__saut; performance.now = () => p() + window.__saut;
};
const CAS = { "WebGL refusé": null, "module 3D illisible": "syntaxe" };
(async () => {
  const srv = spawn("python3", ["-u", "-m", "http.server", port, "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")]); let b;
  try {
    await require("./serveur_essai").pret(srv, port); if (CAP) fs.mkdirSync(CAP, { recursive: true });
    b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"], ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });   /* WebGL marcherait : c’est bien l’essai qui l’enlève */
    async function ouvre(cas, taille, adresse) {
      const c = await b.newContext({ viewport: { width: taille[0], height: taille[1] }, hasTouch: true, isMobile: true, deviceScaleFactor: CAP ? 2 : 1 }), p = await c.newPage(), errors = []; p.setDefaultTimeout(20000);
      p.on("pageerror", e => { if (!(CAS[cas] && /Unexpected token/.test(e.message))) errors.push(e.message); });
      await p.addInitScript(VIEUX); await p.addInitScript(() => { window.__exploServeur = true; window.__meFixture = { progress: { coins: 20, credits: 9, arcadeUnlocked: ["explo"] } }; });
      await p.route("**/*", r => !r.request().url().startsWith(url) ? r.abort() : CAS[cas] && /rendu-3d\.js/.test(r.request().url()) ? r.fulfill({ contentType: "text/javascript", body: "var a = ;" }) : r.continue());
      const cdp = await c.newCDPSession(p), t0 = Date.now(); await p.goto(url + adresse);
      const jeu = () => p.frames().find(f => /explorateurs\/index\.html/.test(f.url()));
      const pret = async () => { await p.waitForFunction(() => { const f = document.querySelector(".explo-frame"); const w = f ? f.contentWindow : window; return w.ZooExploPartie && !w.document.getElementById("ex-jouer").disabled; }); };
      const avance = async ms => { await p.evaluate(x => { window.__saut += x; }, ms); if (jeu() !== p.mainFrame()) await jeu().evaluate(x => { window.__saut += x; }, ms); };
      const lu = () => jeu().evaluate(() => { const t = document.getElementById("ex-chrono-t").textContent; return +t.slice(0, 2) * 60 + +t.slice(3); }), lieu = () => jeu().evaluate(() => ZooExploPartie.position());
      const boite = sel => jeu().locator(sel).boundingBox();   /* déjà donnée par rapport à la page du haut */
      /* vrai doigt : évènements tactiles fabriqués par le navigateur, pas par la page */
      const doigt = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: Math.round(x), y: Math.round(y) }] });
      const touche = async sel => { const r = await boite(sel); await doigt("touchStart", r.x + r.width / 2, r.y + r.height / 2); await doigt("touchEnd"); };
      const marche = async () => { const m = await boite("#ex-manette"), cx = m.x + m.width / 2, cy = m.y + m.height / 2; let loin = 0; for (const [x, y] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) { const a = await lieu(); await doigt("touchStart", cx, cy); await doigt("touchMove", cx + x * m.width * .32, cy + y * m.height * .32); await p.waitForTimeout(350); await doigt("touchEnd"); const z = await lieu(); loin = Math.max(loin, Math.hypot(z[0] - a[0], z[1] - a[1])); } await p.waitForTimeout(80); const a = await lieu(); await p.waitForTimeout(250); const z = await lieu(); return [loin, Math.hypot(z[0] - a[0], z[1] - a[1])]; };
      const attrape = async (i, s) => { const f = jeu(); await f.waitForFunction(k => { const E = ZooExploPartie.E; return E.i === k && E.animal && !E.coup; }, i); if (s) await avance(s * 1000 - await f.evaluate(() => ZooExploPartie.ecoule())); await f.evaluate(() => { const E = ZooExploPartie.E; E.J.x = E.animal.x + 1.2; E.J.z = E.animal.z + 1.2; }); await f.waitForFunction(k => { const E = ZooExploPartie.E; return E.i > k || E.coup > 0; }, i); };
      const secours = async () => { const x = await jeu().evaluate(() => { const cv = document.querySelector("#ex-monde canvas"), d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data, s = new Set(); for (let i = 0; i < d.length; i += 4 * 97) s.add(d[i] >> 4 << 8 | d[i + 1] >> 4 << 4 | d[i + 2] >> 4); return { secours: ZooExploPartie.secours(), teintes: s.size, gl: window.__gl }; }); A.equal(x.secours, true); A.ok(x.teintes >= 6, "ville non dessinée " + x.teintes); if (!CAS[cas]) A.ok(x.gl.length > 0, "le contexte WebGL a bien été demandé, et refusé"); return x; };
      return { p, jeu, pret, avance, lu, touche, marche, attrape, secours, t0, photo: nom => CAP ? p.screenshot({ path: path.join(CAP, nom + ".png") }) : null, fin: async () => { A.deepEqual(errors, []); await c.close(); } };
    }
    async function seul(cas, taille) {
      const nom = cas + " " + taille.join(" × "), z = await ouvre(cas, taille, "explorateurs/index.html?carte=paris&son=1&graine=5"); await z.pret(); const mis = Date.now() - z.t0; A.ok(mis < 7000, nom + " : « Jouer ! » trop long à venir, " + mis + " ms");
      await z.touche("#ex-jouer"); await z.p.waitForFunction(() => ZooExploPartie.E.joue); const t = Date.now(), d = await z.lu(); A.ok(d >= 119 && d <= 120, "départ " + d); await z.secours();
      const [loin, arret] = await z.marche(); A.ok(loin > .5, nom + " : le doigt ne fait pas marcher " + loin); A.ok(arret < .05, nom + " : ne s’arrête pas au lever du doigt"); await z.photo("vieil-ipad-" + (CAS[cas] ? "module" : "webgl") + "-" + taille[0]);
      const juste = async (deja, quoi) => { const r = await z.lu(), v = 120 - deja - (Date.now() - t) / 1000; A.ok(Math.abs(r - v) < 2.5, nom + " " + quoi + " : " + r + " au lieu de " + v); }; await juste(0, "chrono");
      await z.touche("#ex-pause"); await z.p.waitForFunction(() => !document.getElementById("ex-pause-ecran").hidden); await z.avance(20000); await z.touche("#ex-reprendre"); await z.p.waitForFunction(() => document.getElementById("ex-pause-ecran").hidden); await z.p.waitForTimeout(300); await juste(20, "après la pause");
      await z.attrape(0); await z.attrape(1); await z.p.waitForFunction(() => ZooExploPartie.E.i === 2); await z.avance(121000 - await z.p.evaluate(() => ZooExploPartie.ecoule())); await z.p.waitForFunction(() => !document.getElementById("ex-perdu").hidden); A.equal(await z.lu(), 0); A.match(await z.p.locator("#ex-perdu").innerText(), /2 animaux sur 3/); await z.fin();
      ok(nom + " : rendu 2D prêt en " + (mis / 1000).toFixed(1) + " s, chrono, doigt, pause, temps écoulé");
    }
    async function zoo(cas, taille) {   /* dans la salle de jeux, avec le serveur du record : gagner, puis perdre */
      const nom = cas + " " + taille.join(" × "), z = await ouvre(cas, taille, "zoo-test.html?sanscadeau=1"), p = z.p; await p.waitForFunction(() => window.__t && document.querySelector(".go-next, .porte")); await p.waitForTimeout(700);
      const lance = async () => { await p.evaluate(() => { const r = document.querySelector(".game-result"); if (r) r.remove(); __t.show("jeux"); }); await p.locator('.arcade-tile[data-game="explo"]').tap(); await p.locator(".explo-frame").waitFor(); await z.pret(); await p.waitForTimeout(250); await z.touche("#ex-jouer"); await z.jeu().waitForFunction(() => ZooExploPartie.E.joue); await z.secours(); };
      await lance(); const [loin] = await z.marche(); A.ok(loin > .5, nom + " : doigt sans effet dans le cadre"); await z.attrape(0); await z.attrape(1); await z.attrape(2, 60); await p.locator(".game-result").waitFor(); let t = await p.locator(".game-result").innerText(); A.match(t, /Record absolu/i); A.match(t, /\+10 pièces d’or en tout/); await z.photo("vieil-ipad-zoo-gagne");
      await p.waitForFunction(() => __srv.me.progress.coins === 30); A.equal(await p.evaluate(s => __t.coins(s), S), 30);
      await lance(); await z.attrape(0); await z.avance(121000); await p.locator(".game-result").waitFor(); t = await p.locator(".game-result").innerText(); A.match(t, /Temps écoulé/); A.match(t, /1 animal sur 3/); A.doesNotMatch(t, /pièce/); await z.photo("vieil-ipad-zoo-perdu"); await p.waitForTimeout(900); A.equal(await p.evaluate(() => __srv.me.progress.coins), 30); await z.fin();
      ok(nom + ", salle de jeux : gagné (+10, une fois), puis perdu sans pièce, en rendu 2D");
    }
    const travaux = [() => seul("WebGL refusé", [768, 1024]), () => seul("WebGL refusé", [1024, 768]), () => seul("module 3D illisible", [768, 1024]), () => zoo("WebGL refusé", [1024, 768]), () => zoo("module 3D illisible", [768, 1024])]; let echec = null;
    await Promise.all([0, 1].map(async () => { while (travaux.length && !echec) await travaux.shift()().catch(e => { echec = echec || e; }); })); if (echec) throw echec;
    console.log(n + " parties réussies");
  } finally { if (b) await b.close(); srv.kill(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
