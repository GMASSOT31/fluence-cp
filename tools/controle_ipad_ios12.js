/* Contrôle « iPad Safari iOS 12 » avant une mise en ligne qui touche l’expérience élève (15/12/2026).
   SIMULATION dans Chromium, PAS un essai sur iPad : faux serveurs de tools/test-site, élèves fictifs,
   tout accès hors de 127.0.0.1 coupé (aucune donnée réelle lue ni écrite).
   Scénario et ce qui reste à vérifier sur un vrai iPad : docs/controle-ipad-ios12.md.

   Usage (racine du dépôt) :
     node tools/controle_ipad_ios12.js
     node tools/controle_ipad_ios12.js --activite "zoo-test.html?parcours=decomp" --activite "labo-calcul-test.html?parcours=place"
     SHOTS=/un/dossier node tools/controle_ipad_ios12.js ...   (captures d’écran)
   Étapes :
     1. fabrique tools/test-site (build_test_pages.py) ;
     2. lit chaque script des pages élèves en ES2018 (syntaxe que Safari 12 comprend) ;
     3. iPad iOS 12 simulé (agent utilisateur, sans Pointer Events, écran tactile, 1024×768 et 768×1024) :
        « Ma mission » du Zoo de Lecture et du Zoo de Calcul s’ouvre, un toucher sur le gros bouton lance l’étape ;
     4. relance les essais #554 : erreur dans « Je place », « Ligne suivante » touchée pendant la correction ;
     5. pour chaque --activite : même entrée que l’élève (Ma mission, toucher), l’activité s’ouvre sans erreur.
   Code de sortie 1 si un contrôle échoue. Ce n’est pas branché dans une CI (choix : pas bloquant). */
const A = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const { spawn, spawnSync } = require("node:child_process");
const { once } = require("node:events");
const { chromium } = require("playwright");

const ROOT = path.join(__dirname, ".."), SITE = path.join(__dirname, "test-site");
const port = 8797, url = "http://127.0.0.1:" + port;
const IPAD12 = "Mozilla/5.0 (iPad; CPU OS 12_5_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.1.2 Mobile/15E148 Safari/604.1";
const SHOTS = process.env.SHOTS || "";
const PAGES = ["eleve.html", "zoo-connecte.html", "labo-calcul.html"];
/* bibliothèque moderne volontairement non lisible par Safari 12 : supabase-lite.js prend le relais */
const SKIP = ["vendor/supabase.js"];

const acts = [];
for (let i = 2; i < process.argv.length; i++) {
  if (process.argv[i] === "--activite" && process.argv[i + 1]) acts.push(process.argv[++i]);
  else if (process.argv[i].startsWith("--activite=")) acts.push(process.argv[i].slice(11));
  else { console.error("Argument inconnu : " + process.argv[i]); process.exit(2); }
}
const done = [], fails = [];
function ok(msg) { done.push(msg); console.log("OK " + msg); }
function ko(msg, e) { fails.push(msg); console.log("ÉCHEC " + msg + (e ? " : " + (e.message || e) : "")); }

/* 2. ES2018 */
function es2018() {
  let acorn;
  try { acorn = require("acorn"); } catch (e) {
    try { acorn = require("/opt/node-tools/node_modules/acorn"); } catch (e2) { return null; }
  }
  const files = new Set(), bad = [];
  for (const page of PAGES) {
    const html = fs.readFileSync(path.join(ROOT, page), "utf8");
    const inline = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1]);
    inline.forEach((code, i) => { try { acorn.parse(code, { ecmaVersion: 2018 }); } catch (e) { bad.push(page + " (script en ligne " + (i + 1) + ") : " + e.message); } });
    for (const m of html.matchAll(/<script[^>]*\bsrc="([^"?#]+)/g)) if (!/^https?:/.test(m[1])) files.add(m[1]);
  }
  for (const f of files) {
    if (SKIP.includes(f)) continue;
    try { acorn.parse(fs.readFileSync(path.join(ROOT, f), "utf8"), { ecmaVersion: 2018 }); }
    catch (e) { bad.push(f + " : " + e.message); }
  }
  return { n: files.size - SKIP.filter(f => files.has(f)).length + PAGES.length, bad };
}

function run(script) {
  const r = spawnSync(process.execPath, [path.join(__dirname, script)], { cwd: ROOT, encoding: "utf8", env: process.env });
  process.stdout.write((r.stdout || "").replace(/^/gm, "   "));
  if (r.status !== 0) process.stdout.write((r.stderr || "").replace(/^/gm, "   "));
  return r.status === 0;
}

(async () => {
  /* 1. pages de test */
  const b = spawnSync("python3", [path.join(__dirname, "build_test_pages.py")], { cwd: ROOT, encoding: "utf8" });
  if (b.status !== 0) { console.error(b.stderr); process.exit(1); }

  const es = es2018();
  if (!es) ko("syntaxe ES2018 : lecteur acorn introuvable, contrôle NON fait");
  else if (es.bad.length) ko("syntaxe ES2018 (Safari 12) : " + es.bad.join(" ; "));
  else ok("syntaxe ES2018 (Safari 12) : " + es.n + " pages et scripts élèves lisibles");

  const srv = spawn("python3", ["-u", "-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", SITE]);
  let browser;
  try {
    await once(srv.stdout, "data");
    browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
    if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

    async function open(page, vp) {
      const ctx = await browser.newContext({ viewport: vp, hasTouch: true, isMobile: false, userAgent: IPAD12 });
      const p = await ctx.newPage(); p.setDefaultTimeout(8000); p.errors = [];
      p.on("pageerror", e => p.errors.push(e.message));
      /* rien ne sort de la machine : ni la vraie base, ni un CDN */
      await p.route("**/*", r => r.request().url().startsWith(url + "/") ? r.continue() : r.abort());
      await p.addInitScript(() => { try { delete window.PointerEvent; } catch (e) {} });
      await p.goto(url + "/" + page);
      return p;
    }
    /* écran affiché : Lecture = vue visible (#v-…), Calcul = contenu de #view */
    const screen = p => p.evaluate(() => {
      const v = [...document.querySelectorAll("[id^='v-']")].find(e => e.offsetParent);
      if (v) return v.id;
      const w = document.getElementById("view");
      return w ? (w.querySelector(".home-next") ? "accueil" : "ex:" + (document.body.getAttribute("data-path") || "")) : "?";
    });
    /* « Ma mission » puis un toucher sur le gros bouton, comme l’élève */
    async function mission(page, vp, label) {
      const p = await open(page, vp);
      try {
        const go = p.locator(".home-next.go-next").first();
        await go.waitFor({ state: "visible" });
        const before = await screen(p), text = (await go.textContent()).trim();
        await p.waitForTimeout(300);
        await go.tap({ force: true });   /* le bouton pulse : jamais « stable » pour Playwright */
        await p.waitForFunction(b => {
          const v = [...document.querySelectorAll("[id^='v-']")].find(e => e.offsetParent);
          const s = v ? v.id : (document.querySelector("#view .home-next") ? "accueil" : "autre");
          return s !== b;
        }, before === "accueil" ? "accueil" : before);
        await p.waitForTimeout(600);
        const after = await screen(p);
        A.deepEqual(p.errors, [], "erreurs JavaScript");
        if (SHOTS) await p.screenshot({ path: path.join(SHOTS, label.replace(/[^\w-]+/g, "_") + ".png") });
        ok(label + " : « " + text.replace(/\s+/g, " ").slice(0, 60) + " » touché, " + before + " → " + after + ", aucune erreur");
      } catch (e) { ko(label, p.errors.length ? p.errors.join(" | ") : String(e.message).split("\n")[0]); }
      await p.context().close();
    }

    /* 3. Ma mission, iPad paysage et portrait */
    for (const vp of [{ width: 1024, height: 768 }, { width: 768, height: 1024 }]) {
      const tag = vp.width + "×" + vp.height;
      await mission("zoo-test.html?sanscadeau=1", vp, "Lecture, Ma mission " + tag);
      await mission("labo-calcul-test.html", vp, "Calcul, Ma mission " + tag);
    }

    /* 5. activité modifiée */
    for (const a of acts) {
      await mission(a, { width: 1024, height: 768 }, "Activité " + a + " 1024×768");
      await mission(a, { width: 768, height: 1024 }, "Activité " + a + " 768×1024");
    }
  } finally {
    if (browser) await browser.close();
    srv.kill();
  }

  /* 4. essais #554 (ils lancent leur propre serveur) */
  console.log("Essais #554 « Je place » (erreur, « Ligne suivante » pendant la correction) :");
  if (run("test_je_place_ligne_suivante.js")) ok("#554 Je place : Ligne suivante après une erreur"); else ko("#554 Je place : Ligne suivante après une erreur");
  if (run("test_je_place_voix_ipad.js")) ok("#554 voix de Je place sur icône d’accueil iOS 12 (lecture du code)"); else ko("#554 voix de Je place sur icône d’accueil iOS 12");

  console.log("\n" + done.length + " contrôle(s) réussi(s), " + fails.length + " échec(s).");
  console.log("Résultat SIMULÉ (Chromium déguisé en iPad iOS 12) : il ne remplace pas un essai sur un vrai iPad.");
  console.log("NON vérifié ici : rendu et moteur Safari 12 réels, son (voix, enregistrements, déverrouillage audio),");
  console.log("micro, icône d’accueil (mode plein écran réel), mémoire d’un vieil iPad. Voir docs/controle-ipad-ios12.md.");
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
