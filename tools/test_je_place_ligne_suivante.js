/* « Je place » (Zoo de Calcul) : le bouton « Ligne suivante ▶ » après une erreur (15/12/2026, iPad figé).
   SIMULATION dans Chromium, pas un essai sur iPad : faux serveur (tools/test-site), élève fictif, aucune donnée réelle.
   La voix est imitée comme Safari : juste après cancel(), « speaking » reste vrai 400 ms ; une deuxième coupure sans parole
   entre les deux (ce que #509 a vu bloquer les anciens iPad) est comptée dans window.__cut2.
   Avant : python3 tools/build_test_pages.py ; puis node tools/test_je_place_ligne_suivante.js */
const A = require("node:assert/strict");
const { chromium } = require("playwright"), { spawn } = require("node:child_process");
const { once } = require("node:events"), path = require("node:path");
const port = 8795, url = "http://127.0.0.1:" + port;
const IPAD12 = "Mozilla/5.0 (iPad; CPU OS 12_5_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.1.2 Mobile/15E148 Safari/604.1";

/* voix : "safari" (drapeau en retard), "none" (pas de voix), "throw" (la voix plante) */
function initScript({ voice, standalone }) {
  try { delete window.PointerEvent; } catch (e) {}   /* Safari 12 : pas de Pointer Events */
  Object.defineProperty(navigator, "standalone", { value: standalone, configurable: true });
  window.__cut2 = 0; window.__said = [];
  if (voice === "none") {
    Object.defineProperty(window, "speechSynthesis", { value: undefined, configurable: true });
    Object.defineProperty(window, "SpeechSynthesisUtterance", { value: undefined, configurable: true });
    return;
  }
  let talkUntil = 0, staleUntil = 0, lastCut = 0, spokeSince = true;
  const ss = {
    get speaking() { const t = Date.now(); return t < talkUntil || t < staleUntil; },
    get pending() { return false; },
    getVoices() { return []; },
    speak(u) {
      if (voice === "throw") throw new Error("voix en panne");
      window.__said.push(u.text); spokeSince = true; talkUntil = Date.now() + 2500;
      setTimeout(() => { if (Date.now() >= talkUntil - 5 && u.onend) u.onend(); }, 2500);
    },
    cancel() {
      if (voice === "throw") throw new Error("voix en panne");
      const t = Date.now();
      if (!spokeSince && t - lastCut < 1000) window.__cut2++;
      lastCut = t; spokeSince = false; talkUntil = 0; staleUntil = t + 400;
    }
  };
  Object.defineProperty(window, "speechSynthesis", { value: ss, configurable: true });
  Object.defineProperty(window, "SpeechSynthesisUtterance", { value: function (t) { this.text = t; }, configurable: true });
}

(async () => {
  const srv = spawn("python3", ["-u", "-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")]);
  let browser;
  try {
    await require("./serveur_essai").pret(srv, port);
    browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
    async function open(opts) {
      const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: false, userAgent: IPAD12 });
      const p = await ctx.newPage(); p.setDefaultTimeout(6000); p.errors = [];
      p.on("pageerror", e => p.errors.push(e.message));
      await p.route("**/*", r => r.request().url().startsWith(url + "/") ? r.continue() : r.abort());
      await p.addInitScript(initScript, opts);
      await p.goto(url + "/labo-calcul-test.html?parcours=place");
      await p.locator("#view .home-next.go-place").tap({ force: true });   /* même entrée que l’élève : « 📏 Je place » */
      await p.locator(".xa-line svg").waitFor();
      A.equal(await p.evaluate(() => document.body.getAttribute("data-path")), "place");
      return p;
    }
    const question = p => p.locator("#view .dots").getAttribute("aria-label");
    /* première réponse quelconque, au doigt */
    const answer = p => p.locator(".choices .choice").first().tap({ force: true });
    /* amène l’élève à la 2e ligne avec une 1re réponse quelconque, puis donne une réponse fausse à la 2e */
    async function wrongOnSecond(p) {
      await answer(p);
      await p.locator("#view .go-next").tap({ force: true });
      A.match(await question(p), /^Question 2 sur \d+$/);
      /* réponse fausse : la bonne réponse est retrouvée sur la ligne graduée (position de la flèche) */
      const idx = await p.evaluate(() => {
        /* lecture de la question en cours : la flèche est à la position « at » ; on retrouve la réponse avec le SVG */
        const svg = document.querySelector(".xa-line svg");
        const lines = [...svg.querySelectorAll("line")].filter(l => l.getAttribute("stroke") === "#172447" && l.getAttribute("y1") !== "67");
        const xs = lines.map(l => +l.getAttribute("x1"));
        const arrow = [...svg.querySelectorAll("line")].find(l => l.getAttribute("stroke") === "#e0704f");
        const k = xs.findIndex(x => Math.abs(x - +arrow.getAttribute("x1")) < 0.5);
        const t = [...svg.querySelectorAll("text")].map(e => e.textContent).filter(x => /^\d+$/.test(x));
        const from = +t[0], to = +t[1], step = (to - from) / (xs.length - 1);
        const ans = String(from + k * step);
        return [...document.querySelectorAll(".choices .choice")].findIndex(b => b.textContent !== ans);
      });
      await p.locator(".choices .choice").nth(idx).tap({ force: true });
      await p.locator(".choices .choice.bad").waitFor();
      await p.locator(".msg.bad").waitFor();
      await p.waitForTimeout(30);   /* la correction est dite (setTimeout 0) */
    }

    /* 1. Safari 12 (onglet) puis écran d’accueil : erreur, correction dite, « Ligne suivante » touchée pendant la voix */
    for (const standalone of [false, true]) {
      const p = await open({ voice: "safari", standalone });
      await wrongOnSecond(p);
      if (!standalone) A.ok((await p.evaluate(() => window.__said)).some(t => /La bonne réponse était/.test(t)), "la correction reste dite à voix haute");
      await p.locator("#view .go-next").tap({ force: true });
      A.match(await question(p), /^Question 3 sur \d+$/, "la ligne suivante s’affiche");
      await p.waitForTimeout(500);
      A.equal(await p.evaluate(() => window.__cut2), 0, "jamais deux coupures de voix de suite");
      A.deepEqual(p.errors, []);
      console.log("OK " + (standalone ? "écran d’accueil" : "Safari") + " : la ligne suivante s’ouvre après une erreur, une seule coupure de voix.");
      await p.context().close();
    }

    /* 2. Touchers répétés sur « Ligne suivante » : une seule ligne de plus */
    {
      const p = await open({ voice: "safari", standalone: false });
      await wrongOnSecond(p);
      await p.locator("#view .go-next").evaluate(b => { b.click(); b.click(); b.click(); });
      A.match(await question(p), /^Question 3 sur \d+$/, "trois touchers = une seule ligne");
      A.equal(await p.locator(".choices .choice:disabled").count(), 0, "la nouvelle ligne attend une réponse");
      A.deepEqual(p.errors, []);
      console.log("OK touchers répétés : une seule transition.");
      await p.context().close();
    }

    /* 3. Voix absente, puis voix qui plante : la série avance quand même ; le score suit les réponses */
    for (const voice of ["none", "throw"]) {
      const p = await open({ voice, standalone: true });
      await wrongOnSecond(p);
      await p.locator("#view .go-next").tap({ force: true });
      A.match(await question(p), /^Question 3 sur \d+$/);
      A.deepEqual(p.errors, []);
      console.log("OK voix " + (voice === "none" ? "absente" : "en panne") + " : la ligne suivante s’ouvre.");
      await p.context().close();
    }

    /* 4. « Arrêter » juste après une erreur : la fenêtre s’ouvre et « Quitter la série » ramène à l’accueil */
    {
      const p = await open({ voice: "safari", standalone: true });
      await wrongOnSecond(p);
      await p.locator(".exo-quit").tap({ force: true });
      await p.getByRole("button", { name: "Quitter la série" }).tap({ force: true });
      await p.locator("#view .home-next").waitFor();
      A.equal(await p.locator(".xa-line").count(), 0);
      A.equal(await p.evaluate(() => window.__cut2), 0);
      A.deepEqual(p.errors, []);
      console.log("OK « Arrêter » après une erreur : retour à l’accueil.");
      await p.context().close();
    }

    /* 5. Série complète avec une erreur : toutes les lignes, « Continuer » touché deux fois = un seul envoi, bilan */
    {
      const p = await open({ voice: "safari", standalone: true });
      await wrongOnSecond(p);
      const total = +(await question(p)).match(/sur (\d+)/)[1];
      for (let i = 3; i <= total; i++) {
        await p.locator("#view .go-next").tap({ force: true });
        A.equal(await question(p), "Question " + i + " sur " + total);
        await p.locator(".choices .choice").first().tap({ force: true });
        await p.locator("#view .go-next").waitFor();
      }
      A.equal(await p.locator("#view .go-next").textContent(), "Continuer");
      const before = await p.evaluate(() => window.__lab.calls.filter(c => c === "lab_student_submit_round").length);
      await p.locator("#view .go-next").evaluate(b => { b.click(); b.click(); });
      await p.getByText("Série terminée !").waitFor();
      const after = await p.evaluate(() => window.__lab.calls.filter(c => c === "lab_student_submit_round").length);
      A.equal(after - before, 1, "une seule série envoyée");
      A.deepEqual(p.errors, []);
      console.log("OK série complète : un seul envoi, bilan affiché.");
      await p.context().close();
    }
    console.log("Tous les essais « Ligne suivante » sont passés (simulation Chromium, pas un iPad).");
  } finally {
    if (browser) await browser.close();
    srv.kill();
  }
})().catch(e => { console.error(e); process.exit(1); });
