/* Les Explorateurs, page de jeu des élèves : trois vues sur six tailles d’écran, doigt sur le joystick, changements de vue,
   pause, partie complète, rendu de secours, perte du rendu 3D, et refus d’accès (adresse, fichier, registre forgé).
   python3 tools/build_test_pages.py avant. CAPTURES=dossier : enregistre une image par vue (téléphone et tablette).
   Toutes les cartes utilisées sont Paris (données publiques) et la ville imaginaire des essais. */
const A = require("node:assert/strict"), { chromium } = require("playwright"), { spawn } = require("node:child_process"), { once } = require("node:events"), path = require("node:path"), fs = require("node:fs");
const port = 8898, url = "http://127.0.0.1:" + port + "/explorateurs/", CAP = process.env.CAPTURES || "";
let n = 0; function ok(t) { n++; console.log("OK " + t); }
const REGISTRE = { cartes: [
  { id: "paris", titre: "Paris", sousTitre: "autour de la tour Eiffel", emoji: "🗼", acces: "publique", fichier: "cartes/paris/carte.json", version: 1 },
  { id: "quartier-essai", titre: "Quartier d’essai", sousTitre: "carte de classe inventée", emoji: "🏫", acces: "autorisee", fichier: "cartes/essai/carte.json", version: 1 },
  { id: "famille-essai", titre: "Carte privée inventée", acces: "privee", fichier: "cartes/famille-essai/carte.json", version: 1 },
  { id: "essai", titre: "Ville des essais", acces: "publique", fichier: "cartes/essai/carte.json", version: 1, essai: true }] };
const TAILLES = [["iPhone SE", 320, 568], ["iPhone 8", 375, 667], ["iPhone Pro Max", 430, 932], ["iPad portrait", 768, 1024], ["iPad paysage", 1024, 768], ["ordinateur", 1280, 800]];
async function ouvre(b, w, h, adresse, o) {
  o = o || {};
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 1100, isMobile: w < 1100, reducedMotion: "reduce" }), p = await c.newPage(), errors = [], demandes = [];
  p.on("pageerror", e => errors.push(e.message)); p.setDefaultTimeout(25000);
  await p.route("**/*", r => { const u = r.request().url(); demandes.push(u); return u.startsWith("http://127.0.0.1:" + port + "/") ? r.continue() : r.abort(); });
  if (o.registre) await p.route("**/explorateurs/cartes/index.json*", r => r.fulfill({ contentType: "application/json", body: JSON.stringify(o.registre) }));
  if (o.init) await p.addInitScript(o.init);
  await p.goto(url + adresse);
  return { p, c, errors, demandes };
}
const pret = p => p.waitForFunction(() => window.ZooExploPartie && !document.getElementById("ex-jouer").disabled);
const boite = (p, s) => p.locator(s).boundingBox();
(async () => {
  const srv = spawn("python3", ["-u", "-m", "http.server", port, "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")]); let b;
  try {
    await require("./serveur_essai").pret(srv, port);
    b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"], ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
    if (CAP) fs.mkdirSync(CAP, { recursive: true });

    /* 1. trois vues, six tailles : rendu 3D, rien ne dépasse, commandes entières et séparées, zones tactiles de 44 px */
    for (const [nom, w, h] of TAILLES) {
      const { p, c, errors } = await ouvre(b, w, h, "index.html?carte=paris&graine=7&son=0");
      await pret(p);
      A.equal(await p.evaluate(() => ZooExploPartie.secours()), false, nom + " : rendu 3D");
      A.match(await p.locator("#ex-credit").textContent(), /OpenStreetMap/, nom + " : crédit de la carte visible");
      await p.locator("#ex-jouer").click();
      for (const v of ["haut", "trois", "yeux"]) {
        await p.locator("#ex-vue-" + v).click(); await p.waitForTimeout(700);
        A.equal(await p.locator("#ex-vue-" + v).getAttribute("aria-pressed"), "true");
        const m = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, w: innerWidth, h: innerHeight, y: scrollY, vue: ZooExploPartie.E.vue, cv: !!document.querySelector("#ex-monde canvas") }));
        A.ok(m.sw <= m.w && m.sh <= m.h && m.y === 0, nom + " " + v + " : la page ne défile pas (" + m.sw + "×" + m.sh + ")"); A.equal(m.vue, v); A.ok(m.cv);
        const J = await boite(p, "#ex-manette"), R = await boite(p, "#ex-radar"), Pz = await boite(p, "#ex-pause"), C = await boite(p, "#ex-credit"), T = await boite(p, "#ex-chrono");
        A.match(await p.locator("#ex-chrono-t").textContent(), /^0[012]:[0-5]\d$/); A.ok(T.x + T.width <= R.x && T.y + T.height <= J.y, nom + " " + v + " : le chrono ne touche ni le radar ni le joystick");
        for (const [q, B] of [["joystick", J], ["radar", R], ["pause", Pz], ["crédit", C], ["chrono", T]]) A.ok(B && B.x >= 0 && B.y >= 0 && B.x + B.width <= w + .5 && B.y + B.height <= h + .5, nom + " " + v + " : " + q + " entier à l’écran");
        A.ok(J.width >= 110 && Pz.width >= 44 && Pz.height >= 44, nom + " : joystick et pause assez grands");
        for (const k of ["haut", "trois", "yeux"]) { const V = await boite(p, "#ex-vue-" + k); A.ok(V.x >= 0 && V.x + V.width <= w + .5 && V.y + V.height <= h + .5 && V.height >= 44, nom + " : bouton de vue " + k + " entier, 44 px"); A.ok(V.x >= J.x + J.width || V.y >= J.y + J.height || V.y + V.height <= J.y || V.x + V.width <= J.x, nom + " : bouton de vue hors du joystick"); }
        if (CAP && (w === 375 || w === 768 || w === 1024)) await p.screenshot({ path: path.join(CAP, "paris-" + nom.replace(/ /g, "-").toLowerCase() + "-" + v + ".png") });
      }
      A.deepEqual(errors, [], nom); await c.close();
    }
    ok("trois vues sur six tailles (320 à 1280 px) : rendu 3D, aucune barre de défilement, commandes entières, séparées, 44 px au moins");

    /* 2. vrai doigt sur le joystick : suit les axes, s’arrête au lâcher, à l’annulation, au changement de vue, à la pause */
    {
      const { p, c, errors } = await ouvre(b, 375, 667, "index.html?carte=essai&graine=3&son=0");
      await pret(p); await p.locator("#ex-jouer").click();
      const cdp = await c.newCDPSession(p), J = await boite(p, "#ex-manette"), cx = J.x + J.width / 2, cy = J.y + J.height / 2;
      const doigt = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map((q, i) => ({ x: q[0], y: q[1], id: q[2] == null ? i : q[2] })) });
      const pos = () => p.evaluate(() => ZooExploPartie.position()), immobile = async t => { const a = await pos(); await p.waitForTimeout(400); A.deepEqual(await pos(), a, t); };
      await p.evaluate(() => ZooExploPartie.vue("haut", true));
      let a = await pos(); await doigt("touchStart", [[cx, cy]]); await doigt("touchMove", [[cx + 60, cy]]); await p.waitForTimeout(500); let z = await pos();
      A.ok(z[0] > a[0] + 1 && Math.abs(z[1] - a[1]) < 1.5, "vue du haut : doigt à droite = vers l’est");
      await doigt("touchEnd", [[cx + 60, cy, 0]]); await immobile("arrêt au lâcher");
      /* un second doigt ailleurs (bouton, radar) ne vole pas le joystick et ne le bloque pas */
      await doigt("touchStart", [[cx, cy, 1]]); await doigt("touchMove", [[cx, cy - 60, 1]]); await doigt("touchStart", [[cx, cy - 60, 1], [20, 20, 2]]); a = await pos(); await p.waitForTimeout(400); z = await pos();
      A.ok(z[1] < a[1] - .5, "le premier doigt garde le joystick");
      await doigt("touchEnd", [[20, 20, 2]]); a = await pos();   /* le second doigt se lève (la liste d’un « touchEnd » = les doigts levés) */ await p.waitForTimeout(400); z = await pos(); A.ok(z[1] < a[1] - .5, "lever l’autre doigt ne coupe pas la marche");
      await doigt("touchCancel", []); await immobile("arrêt à l’annulation du toucher (appel, notification)");
      /* changement de vue pendant la marche : arrêt net, pas de mouvement « resté appuyé » */
      await doigt("touchStart", [[cx, cy, 3]]); await doigt("touchMove", [[cx + 60, cy, 3]]); await p.waitForTimeout(200);
      await p.evaluate(() => ZooExploPartie.vue("yeux", true)); await immobile("arrêt au changement de vue");
      await doigt("touchEnd", [[cx + 60, cy, 3]]);
      /* vue « avec mes yeux » : doigt en haut = on avance là où l’on regarde */
      const cap = await p.evaluate(() => [ZooExploPartie.E.J.cx, ZooExploPartie.E.J.cz]); a = await pos();
      await doigt("touchStart", [[cx, cy, 4]]); await doigt("touchMove", [[cx, cy - 60, 4]]); await p.waitForTimeout(500); z = await pos();
      const av = (z[0] - a[0]) * cap[0] + (z[1] - a[1]) * cap[1], cote = Math.abs((z[0] - a[0]) * cap[1] - (z[1] - a[1]) * cap[0]);
      A.ok(av > 1 && cote < 1.2, "vue des yeux : doigt en haut = devant (" + av.toFixed(1) + ")");
      /* pause pendant la marche, perte de la fenêtre : arrêt ; reprise sans mouvement fantôme */
      await p.evaluate(() => ZooExploPartie.pause(true)); A.equal(await p.locator("#ex-pause-ecran").isVisible(), true); await immobile("arrêt en pause");
      await doigt("touchEnd", [[cx, cy - 60, 4]]); const t0 = await p.evaluate(() => ZooExploPartie.ecoule()); await p.waitForTimeout(400); A.ok(await p.evaluate(() => ZooExploPartie.ecoule()) >= t0 + 390, "le chrono continue en pause : aucun avantage");
      await p.locator("#ex-reprendre").click(); await immobile("pas de mouvement fantôme à la reprise");
      await p.evaluate(() => { ZooExploPartie.entre(1, 0); window.dispatchEvent(new Event("blur")); }); await immobile("arrêt quand la fenêtre perd la main");
      /* ni zoom ni défilement : la page l’interdit et le geste « pincer » est ignoré */
      const z0 = await p.evaluate(() => [document.querySelector("meta[name=viewport]").content, getComputedStyle(document.body).touchAction, getComputedStyle(document.documentElement).overflow]);
      A.match(z0[0], /user-scalable=no/); A.match(z0[0], /maximum-scale=1/); A.equal(z0[1], "none"); A.equal(z0[2], "hidden");
      A.deepEqual(errors, []); await c.close();
      ok("doigt sur le joystick : suit le plan, arrêt au lâcher, à l’annulation, au changement de vue, en pause et à la perte de la fenêtre ; ni zoom ni défilement");
    }

    /* 3. partie complète : plan, yeux, puis repère sans radar (aide « Voir le radar »), une seule fin */
    {
      const { p, c, errors } = await ouvre(b, 768, 1024, "index.html?carte=essai&graine=5&son=0");
      await pret(p); await p.locator("#ex-jouer").click();
      const modes = await p.evaluate(() => ZooExploPartie.E.missions.map(m => m.mode)); A.deepEqual(modes, ["plan", "yeux", "repere"]);
      const vues = [], radars = [];
      for (let i = 0; i < 3; i++) {
        await p.waitForFunction(k => ZooExploPartie.E.i === k && !ZooExploPartie.E.coup && ZooExploPartie.E.animal, i);
        vues.push(await p.evaluate(() => ZooExploPartie.E.vue)); radars.push(await p.evaluate(() => ZooExploPartie.E.radarVu));
        if (i === 2) {
          A.equal(await p.locator("#ex-aide").isVisible(), true, "aide proposée sans radar"); A.match(await p.locator("#ex-radar").getAttribute("class"), /ex-cache/);
          await p.locator("#ex-aide").click(); A.equal(await p.evaluate(() => ZooExploPartie.E.radarVu), true, "le radar revient un moment");
        }
        await p.evaluate(() => { const E = ZooExploPartie.E, m = E.missions[E.i], q = E.M.proche(m.p[0] + 1.5, m.p[1], 6); E.J.x = q[0]; E.J.z = q[1]; });   // l’explorateur arrive près de l’animal
      }
      await p.locator("#ex-fin").waitFor();
      A.deepEqual(vues, ["haut", "yeux", "trois"]); A.deepEqual(radars, [true, true, false]);
      A.equal(await p.evaluate(() => ZooExploPartie.E.fini && ZooExploPartie.E.i), 3); A.equal(await p.evaluate(() => ZooExploPartie.E.aides), 1);
      A.match(await p.locator("#ex-fin-temps").textContent(), /\d/); A.equal(await p.locator("#ex-continuer").textContent(), "Rejouer");
      A.deepEqual(errors, []); await c.close();
      ok("partie complète : sur le plan, avec les yeux, puis sans radar près d’un repère (aide comptée), écran de fin");
    }

    /* 4. rendu de secours (ancien appareil) et perte du rendu 3D en cours de partie */
    {
      for (const [nom, w, h] of [["iPhone 8", 375, 667], ["iPad paysage", 1024, 768]]) {
        const { p, c, errors } = await ouvre(b, w, h, "index.html?carte=paris&graine=7&son=0&rendu=canvas");
        await pret(p); A.equal(await p.evaluate(() => ZooExploPartie.secours()), true); await p.locator("#ex-jouer").click();
        for (const v of ["haut", "trois", "yeux"]) {
          await p.locator("#ex-vue-" + v).click(); await p.waitForTimeout(500);
          const plein = await p.evaluate(() => { const cv = document.querySelector("#ex-monde canvas"), g = cv.getContext("2d"), d = g.getImageData(0, 0, cv.width, cv.height).data, s = new Set(); for (let i = 0; i < d.length; i += 4 * 97) s.add(d[i] >> 4 << 8 | d[i + 1] >> 4 << 4 | d[i + 2] >> 4); return s.size; });
          A.ok(plein >= 6, nom + " " + v + " : le rendu de secours dessine la ville (" + plein + " teintes)");
          if (CAP && w === 375) await p.screenshot({ path: path.join(CAP, "paris-secours-" + v + ".png") });
        }
        const a = await p.evaluate(() => ZooExploPartie.position()); await p.evaluate(() => { ZooExploPartie.vue("haut", true); ZooExploPartie.entre(0, -1); }); await p.waitForTimeout(500);
        const z = await p.evaluate(() => { ZooExploPartie.entre(0, 0); return ZooExploPartie.position(); }); A.ok(Math.hypot(z[0] - a[0], z[1] - a[1]) > .5, nom + " : on marche aussi en rendu de secours");
        A.deepEqual(errors, []); await c.close();
      }
      const { p, c, errors } = await ouvre(b, 375, 667, "index.html?carte=essai&graine=3&son=0");
      await pret(p); await p.locator("#ex-jouer").click(); A.equal(await p.evaluate(() => ZooExploPartie.secours()), false);
      await p.evaluate(() => { const cv = document.querySelector("#ex-monde canvas"), e = new Event("webglcontextlost", { cancelable: true }); cv.dispatchEvent(e); });
      await p.waitForFunction(() => ZooExploPartie.secours()); await p.waitForTimeout(400);
      A.equal(await p.evaluate(() => ZooExploPartie.E.joue && !ZooExploPartie.E.fini), true, "la partie continue"); A.equal(await p.locator("#ex-erreur").isVisible(), false);
      A.deepEqual(errors, []); await c.close();
      /* module 3D illisible : le jeu démarre quand même en rendu de secours */
      const r = await b.newContext({ viewport: { width: 375, height: 667 } }), rp = await r.newPage(), re = []; rp.on("pageerror", e => re.push(e.message));
      await rp.route("**/vendor/three.module.min.js*", x => x.abort()); await rp.goto(url + "index.html?carte=essai&son=0");
      await pret(rp); A.equal(await rp.evaluate(() => ZooExploPartie.secours()), true, "sans le module 3D : rendu de secours"); await r.close();
      ok("rendu de secours : ville dessinée dans les trois vues, marche possible ; 3D perdue en cours de partie ou module 3D absent = le jeu continue");
    }

    /* 5. accès : seules les cartes permises s’ouvrent ; tout le reste est refusé avec un message clair */
    {
      const refus = async (adresse, motif, o) => {
        const { p, c, errors, demandes } = await ouvre(b, 375, 667, adresse, Object.assign({ registre: REGISTRE }, o || {}));
        await p.locator("#ex-erreur").waitFor(); A.match(await p.locator("#ex-erreur-texte").textContent(), motif, adresse);
        A.equal(await p.evaluate(() => !!window.ZooExploPartie), false, adresse + " : aucune partie"); A.deepEqual(errors, []);
        const lus = demandes.filter(u => /\/cartes\/.+\/carte\.json/.test(u)); await c.close(); return lus;
      };
      A.deepEqual(await refus("index.html?carte=famille-essai", /pas accès/), [], "carte privée : aucun fichier demandé");
      A.deepEqual(await refus("index.html?carte=famille-essai&permis=famille-essai", /pas accès/), [], "« permis » dans l’adresse ne donne rien pour une carte privée");
      A.deepEqual(await refus("index.html?carte=quartier-essai", /réservée/), [], "carte de classe sans autorisation");
      A.deepEqual(await refus("index.html?carte=quartier-essai&permis=quartier-essai", /réservée/), [], "« permis » tapé dans l’adresse, hors du Zoo : refusé");
      A.deepEqual(await refus("index.html?carte=inconnue", /n’existe pas/), []);
      A.deepEqual(await refus("index.html?carte=../../zoo-connecte", /n’existe pas/), []); A.deepEqual(await refus("index.html?carte=https%3A%2F%2Fexemple.invalid%2Fcarte.json", /n’existe pas/), []);
      /* le registre du site n’annonce aucune carte privée, et aucun fichier de carte privée n’existe sur le site */
      const reg = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "explorateurs", "cartes", "index.json"), "utf8")).cartes;
      A.ok(reg.every(x => x.acces === "publique" || x.acces === "autorisee")); A.deepEqual(fs.readdirSync(path.join(__dirname, "..", "explorateurs", "cartes")).sort(), ["buffon", "essai", "index.json", "paris"]);
      for (const f of ["cartes/famille-essai/carte.json", "cartes/famille/carte.json", "cartes/privee/carte.json", "reperes/photos.json", "map.json"]) { const r = await fetch(url + f); A.equal(r.status, 404, f + " absent du site"); }
      /* la vraie carte de quartier du site : refusée hors du Zoo ; ouverte dans le Zoo seulement pour une classe autorisée */
      {
        const q = await ouvre(b, 375, 667, "index.html?carte=buffon&permis=buffon&son=0");
        await q.p.locator("#ex-erreur").waitFor(); A.match(await q.p.locator("#ex-erreur-texte").textContent(), /réservée/);
        A.ok(!q.demandes.some(u => /cartes\/buffon\//.test(u)), "carte de quartier : aucun fichier demandé sans autorisation"); await q.c.close();
        const cadre = adr => "<!doctype html><meta charset=utf-8><style>html,body,iframe{margin:0;border:0;width:100%;height:100%;display:block}</style><iframe id=jeu src=\"" + adr + "\"></iframe>";
        for (const [permis, attendu] of [["", "refus"], ["buffon", "jeu"]]) {
          const c = await b.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true, reducedMotion: "reduce" }), p = await c.newPage(), errors = [], lus = [];
          p.on("pageerror", e => errors.push(e.message)); p.setDefaultTimeout(25000);
          await p.route("**/*", r => { const u = r.request().url(); lus.push(u); return u.startsWith("http://127.0.0.1:" + port + "/") ? r.continue() : r.abort(); });
          await p.route("**/explorateurs/cadre-essai.html", r => r.fulfill({ contentType: "text/html", body: cadre("index.html?carte=buffon&integre=1&partie=essai&son=0&graine=5" + (permis ? "&permis=" + permis : "")) }));
          await p.goto(url + "cadre-essai.html"); const f = p.frameLocator("#jeu"), fr = () => p.frames().find(x => /index\.html/.test(x.url()));
          if (attendu === "refus") { await f.locator("#ex-erreur").waitFor(); A.match(await f.locator("#ex-erreur-texte").textContent(), /réservée/); A.ok(!lus.some(u => /cartes\/buffon\//.test(u)), "classe non autorisée : carte non demandée"); }
          else {
            await fr().waitForFunction(() => window.ZooExploPartie && !document.getElementById("ex-jouer").disabled);
            A.equal(await fr().evaluate(() => ZooExploPartie.E.carte.id), "buffon"); A.equal(await fr().evaluate(() => ZooExploPartie.secours()), false, "carte de quartier : rendu 3D");
            A.match(await f.locator("#ex-credit").textContent(), /OpenStreetMap/, "carte de quartier : crédit visible"); await f.locator("#ex-jouer").click();
            for (const v of ["haut", "trois", "yeux"]) { await f.locator("#ex-vue-" + v).click(); await p.waitForTimeout(700); A.equal(await fr().evaluate(() => ZooExploPartie.E.vue), v); if (CAP) await p.screenshot({ path: path.join(CAP, "quartier-ipad-paysage-" + v + ".png") }); }
          }
          A.deepEqual(errors, []); await c.close();
        }
      }
      /* sans choix de carte : seules les cartes publiques sont proposées (ici Paris seul → ouvert directement) */
      const { p, c, errors, demandes } = await ouvre(b, 375, 667, "index.html?son=0", { registre: REGISTRE });
      await pret(p); A.equal(await p.evaluate(() => ZooExploPartie.E.carte.id), "paris"); A.equal(await p.locator("#ex-choix").isVisible(), false);
      A.ok(!demandes.some(u => /famille|quartier/.test(u)), "aucune autre carte demandée"); A.deepEqual(errors, []); await c.close();
      /* rien n’est gardé dans le navigateur : pas de service de cache, pas de stockage de carte */
      const g = await ouvre(b, 375, 667, "index.html?carte=paris&son=0"); await pret(g.p);
      const garde = await g.p.evaluate(async () => ({ sw: (await navigator.serviceWorker.getRegistrations()).length, caches: (await caches.keys()).length, ls: Object.keys(localStorage).length, ss: Object.keys(sessionStorage).length, idb: indexedDB.databases ? (await indexedDB.databases()).length : 0 }));
      A.deepEqual(garde, { sw: 0, caches: 0, ls: 0, ss: 0, idb: 0 }, "aucune carte gardée dans le navigateur"); await g.c.close();
      ok("accès : carte privée, carte de classe non autorisée, adresse forgée = refus sans lire aucun fichier ; carte du quartier jouable seulement dans le Zoo pour une classe autorisée ; aucune carte privée sur le site ; rien gardé dans le navigateur");
    }

    /* 6. la page des élèves : aucune commande d’adulte, lisible par un ancien iPad */
    {
      const { p, c } = await ouvre(b, 375, 667, "index.html?carte=essai&son=0"); await pret(p);
      A.equal(await p.locator("input[type=file], [id^=ph-]").count(), 0); A.equal(await p.evaluate(() => !!window.ZooExploPhoto || !!window.supabase), false);
      A.equal(await p.evaluate(() => /photographe/.test(document.body.className)), false); await c.close();
      let acorn = null; try { acorn = require("acorn"); } catch (e) { }
      if (acorn) for (const f of ["formes.js", "moteur.js", "rendu-canvas.js", "acces.js", "jeu.js", "page.js"]) acorn.parse(fs.readFileSync(path.join(__dirname, "..", "explorateurs", f), "utf8"), { ecmaVersion: 2018 });
      ok("page des élèves : aucune commande d’adulte" + (acorn ? " ; scripts lisibles par un ancien iPad (syntaxe de 2018)" : " ; (contrôle de syntaxe ancien iPad non fait : acorn absent)"));
    }
    console.log(n + " parties réussies");
  } finally { if (b) await b.close(); srv.kill(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
