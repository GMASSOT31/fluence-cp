/* « Je place » (Zoo de Calcul) : gel signalé le 17/12/2026 sur un iPad, APRÈS une bonne réponse (2e ligne 0–20, flèche sur 16, six nombres :
   plus rien ne répond, même « Arrêter » ; après fermeture de l’appli et réouverture, même écran).
   SIMULATION dans Chromium, PAS un essai sur iPad : faux serveur (tools/test-site), élève fictif, aucune donnée réelle.
   Navigateur imité : iPad iOS 12 (agent), sans Pointer Events (touchers), voix imitée comme Safari (« speaking » encore vrai 400 ms après cancel()).
   Ce test ne reproduit pas le gel : il garde le comportement attendu (non-régression) :
   1. bonne réponse pendant la consigne, « Ligne suivante », réponse à la 2e ligne, « Arrêter » utilisable, jamais de calque sur l’écran ;
   2. retour au premier plan (pagehide/pageshow, visibilitychange, focus) en pleine série : même question, rien d’envoyé, réponse et « Arrêter » utilisables ;
   3. un vrai rechargement ramène à l’accueil (aucune série reprise) : revoir la même question après réouverture = page pas rechargée ;
   4. voix : consigne dite à la 1re ligne (onglet Safari), coupée une seule fois, jamais deux coupures de suite ; icône d’accueil iOS 12 : aucune voix (#513) ;
   5. score : 7 sur 8 avec une erreur, un seul envoi ;
   6. parcours réel jusqu’à la ligne de 0 à 20 (série de 0 à 10 réussie, éclosion, roue, mission) puis même trajet ;
   7. « Je résous » inchangé : problème lu, relu une fois, « Problème suivant », réponse après retour au premier plan.
   Avant : python3 tools/build_test_pages.py ; puis node tools/test_je_place_bonne_reponse.js */
const A = require("node:assert/strict");
const { chromium } = require("playwright"), { spawn } = require("node:child_process");
const { once } = require("node:events"), path = require("node:path");
const port = 8796, url = "http://127.0.0.1:" + port;
const IPAD12 = "Mozilla/5.0 (iPad; CPU OS 12_5_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.1.2 Mobile/15E148 Safari/604.1";

function initScript({ standalone }) {
  try { delete window.PointerEvent; } catch (e) {}   /* Safari 12 : pas de Pointer Events */
  Object.defineProperty(navigator, "standalone", { value: standalone, configurable: true });
  window.__said = []; window.__cuts = 0; window.__cut2 = 0;
  let talkUntil = 0, staleUntil = 0, lastCut = 0, spokeSince = true;
  const ss = {
    get speaking() { const t = Date.now(); return t < talkUntil || t < staleUntil; },
    get pending() { return false; },
    getVoices() { return []; },
    speak(u) { window.__said.push(u.text); spokeSince = true; talkUntil = Date.now() + 2500; setTimeout(() => { if (Date.now() >= talkUntil - 5 && u.onend) u.onend(); }, 2500); },
    cancel() {
      const t = Date.now(); window.__cuts++;
      if (!spokeSince && t - lastCut < 1000) window.__cut2++;   /* deux coupures sans parole entre les deux (#509) */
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
    await once(srv.stdout, "data");
    browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
    async function open(opts, parcours) {
      const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: false, userAgent: IPAD12 });
      const p = await ctx.newPage(); p.setDefaultTimeout(8000); p.errors = [];
      p.on("pageerror", e => p.errors.push(e.message));
      await p.route("**/*", r => r.request().url().startsWith(url + "/") ? r.continue() : r.abort());
      await p.addInitScript(initScript, opts);
      await p.goto(url + "/labo-calcul-test.html?parcours=" + parcours);
      return p;
    }
    const tap = (p, sel) => p.locator(sel).first().tap({ force: true });   /* boutons qui pulsent : jamais « stables » pour Playwright */
    const question = p => p.locator("#view .dots").getAttribute("aria-label");
    const sent = p => p.evaluate(() => window.__lab.calls.filter(c => c === "lab_student_submit_round").length);
    /* la bonne réponse, lue sur la ligne graduée (position de la flèche) ; renvoie son rang parmi les six nombres */
    const place = p => p.evaluate(() => {
      const svg = document.querySelector(".xa-line svg"), L = [...svg.querySelectorAll("line")];
      const xs = L.filter(l => l.getAttribute("stroke") === "#172447" && l.getAttribute("y1") !== "67").map(l => +l.getAttribute("x1"));
      const ax = +L.find(l => l.getAttribute("stroke") === "#e0704f").getAttribute("x1"), k = xs.findIndex(x => Math.abs(x - ax) < 0.5);
      const t = [...svg.querySelectorAll("text")].map(e => e.textContent).filter(x => /^\d+$/.test(x)), from = +t[0], to = +t[1];
      const ans = String(from + k * (to - from) / (xs.length - 1)), bs = [...document.querySelectorAll(".choices .choice")];
      return { good: bs.findIndex(b => b.textContent === ans), bad: bs.findIndex(b => b.textContent !== ans), to, n: bs.length };
    });
    /* rien ne recouvre les nombres ni « Arrêter » (un calque invisible bloquerait tous les touchers) */
    async function free(p) {
      const r = await p.evaluate(() => [".choices .choice", ".exo-quit"].map(s => [...document.querySelectorAll(s)].every(e => {
        const b = e.getBoundingClientRect(), h = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return h === e || e.contains(h);
      })));
      A.deepEqual(r, [true, true], "aucun calque sur les nombres ni sur « Arrêter »");
    }
    /* l’appli passe en arrière-plan (sélecteur d’applis) puis revient au premier plan, comme sur iPad */
    async function background(p) {
      await p.evaluate(() => {
        const vis = h => { Object.defineProperty(document, "hidden", { value: h, configurable: true }); Object.defineProperty(document, "visibilityState", { value: h ? "hidden" : "visible", configurable: true }); };
        vis(true); document.dispatchEvent(new Event("visibilitychange")); window.dispatchEvent(new Event("blur")); window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true }));
        window.__bgDone = new Promise(res => setTimeout(() => {
          vis(false); window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })); document.dispatchEvent(new Event("visibilitychange")); window.dispatchEvent(new Event("focus")); res();
        }, 400));
      });
      await p.evaluate(() => window.__bgDone);
    }
    /* « Arrêter » ouvre la fenêtre, « Continuer la série » la referme sans rien changer */
    async function stopThenStay(p) {
      const q = await question(p);
      await tap(p, ".exo-quit");
      await p.getByRole("button", { name: "Continuer la série" }).tap({ force: true });
      A.equal(await p.locator(".buy-confirm").count(), 0);
      A.equal(await question(p), q, "« Continuer la série » garde la même question");
    }
    /* trajet du signalement : bonne réponse à la 1re ligne pendant la consigne, « Ligne suivante », puis la 2e ligne */
    async function goodThenNext(p) {
      await p.locator(".xa-line svg").waitFor();
      A.match(await question(p), /^Question 1 sur \d+$/);
      A.equal((await place(p)).n, 6, "six nombres");
      await p.waitForTimeout(1200);   /* la consigne est en train d’être dite */
      await p.locator(".choices .choice").nth((await place(p)).good).tap({ force: true });
      await p.locator(".msg.good").waitFor();
      await p.waitForTimeout(1100);   /* au-delà de la fenêtre d’une seconde de calcul/voice.js */
      await tap(p, "#view .go-next");
      A.match(await question(p), /^Question 2 sur \d+$/, "la 2e ligne s’affiche");
      A.equal(await p.locator(".choices .choice:disabled").count(), 0, "la 2e ligne attend une réponse");
      await free(p);
    }

    for (const standalone of [false, true]) {
      const mode = standalone ? "icône d’accueil" : "onglet Safari";
      /* 1 à 5 : ligne de 0 à 10 */
      {
        const p = await open({ standalone }, "place");
        await tap(p, "#view .home-next.go-place");
        await goodThenNext(p);
        await stopThenStay(p);
        await background(p);
        A.match(await question(p), /^Question 2 sur \d+$/, "après le retour au premier plan : même question");
        await free(p);
        A.equal(await sent(p), 0, "rien n’est envoyé pendant la série");
        await p.locator(".choices .choice").nth((await place(p)).bad).tap({ force: true });   /* une erreur à la 2e ligne */
        await p.locator(".msg.bad").waitFor();
        await stopThenStay(p);
        const total = +(await question(p)).match(/sur (\d+)/)[1];
        for (let i = 3; i <= total; i++) {
          await tap(p, "#view .go-next");
          A.equal(await question(p), "Question " + i + " sur " + total);
          await p.locator(".choices .choice").nth((await place(p)).good).tap({ force: true });
          await p.locator(".msg.good").waitFor();
        }
        await tap(p, "#view .go-next");
        const score = p.getByText("Tu as trouvé " + (total - 1) + " nombres sur " + total);
        for (let k = 0; k < 20 && !(await score.count()); k++) {   /* éclosion et roue avant le bilan */
          const g = p.locator(".go-next:visible, #view button:visible, .game-result button:visible").first();
          if (await g.count()) await g.tap({ force: true }).catch(() => {});
          await p.waitForTimeout(900);
        }
        await score.first().waitFor();
        A.equal(await sent(p), 1, "un seul envoi");
        const said = await p.evaluate(() => window.__said);
        if (standalone) A.deepEqual(said.filter(t => /ligne|bonne réponse/i.test(t)), [], "iOS 12 sur l’écran d’accueil : pas de voix dans Je place (#513)");
        else {
          A.ok(said.some(t => /^Regarde la ligne/.test(t)), "la consigne de la 1re ligne est dite");
          A.ok(said.some(t => /^La bonne réponse était/.test(t)), "la correction est dite");
        }
        A.equal(await p.evaluate(() => window.__cut2), 0, "jamais deux coupures de voix de suite");
        A.deepEqual(p.errors, []);
        console.log("OK " + mode + " (0 à 10) : bonne réponse, ligne suivante, réponse, Arrêter, retour au premier plan, 7 sur 8, un envoi.");
        await p.context().close();
      }
      /* 3 : vrai rechargement en pleine série = accueil */
      {
        const p = await open({ standalone }, "place");
        await tap(p, "#view .home-next.go-place");
        await goodThenNext(p);
        await p.reload();
        await p.locator("#view .home-next").waitFor();
        A.equal(await p.locator(".xa-line").count(), 0, "après un rechargement, aucune série n’est reprise");
        A.equal(await sent(p), 0);
        console.log("OK " + mode + " : un rechargement ramène à l’accueil (revoir la même ligne = page pas rechargée).");
        await p.context().close();
      }
    }

    /* 6 : parcours réel jusqu’à la ligne de 0 à 20, puis le trajet du signalement */
    {
      const p = await open({ standalone: false }, "place");
      await tap(p, "#view .home-next.go-place");
      for (let i = 0; i < 8; i++) {
        await p.locator(".xa-line svg").waitFor();
        await p.locator(".choices .choice").nth((await place(p)).good).tap({ force: true });
        await tap(p, "#view .go-next");
      }
      for (let k = 0; k < 20 && !(await p.locator("#view .home-next.go-place").count()); k++) {   /* éclosion, roue, bilan */
        const g = p.locator(".go-next:visible, #view button:visible, .game-result button:visible").first();
        if (await g.count()) await g.tap({ force: true }).catch(() => {});
        await p.waitForTimeout(900);
      }
      await tap(p, "#view .home-next.go-place");
      await p.locator(".xa-line svg").waitFor();
      A.equal((await place(p)).to, 20, "le niveau suivant est la ligne de 0 à 20");
      await goodThenNext(p);
      A.equal((await place(p)).to, 20);
      await background(p);
      await free(p);
      await p.locator(".choices .choice").nth((await place(p)).good).tap({ force: true });
      await p.locator(".msg.good").waitFor();
      await tap(p, ".exo-quit");
      await p.getByRole("button", { name: "Quitter la série" }).tap({ force: true });
      await p.locator("#view .home-next").waitFor();
      A.equal(await p.evaluate(() => window.__cut2), 0);
      A.deepEqual(p.errors, []);
      console.log("OK ligne de 0 à 20 atteinte par le parcours : même trajet, puis « Arrêter » ramène à l’accueil.");
      await p.context().close();
    }

    /* 7 : « Je résous » inchangé */
    {
      const p = await open({ standalone: false }, "resous");
      await tap(p, "#view .home-next.go-resous");
      await p.locator(".xa-dots").waitFor();
      await p.waitForTimeout(3600);   /* problème lu, puis relu 700 ms après */
      const said = await p.evaluate(() => window.__said), text = said.find(t => /^Écoute bien le problème/.test(t));
      A.ok(text, "le problème est lu");
      A.equal(said.filter(t => t === text.replace(/^Écoute bien le problème\. /, "")).length, 1, "puis relu une fois");
      const ok = await p.evaluate(() => {
        const q = [...document.querySelectorAll(".choices .choice")]; return q.length;
      });
      A.equal(ok, 6);
      await p.locator(".choices .choice").first().tap({ force: true });
      await p.locator(".msg").filter({ hasText: /Bravo|bonne réponse/ }).waitFor();
      A.match(await p.locator("#view .go-next").textContent(), /Problème suivant/);
      await tap(p, "#view .go-next");
      A.match(await question(p), /^Question 2 sur \d+$/);
      await background(p);
      await free(p);
      await p.locator(".choices .choice").first().tap({ force: true });
      await p.locator(".choices .choice:disabled").first().waitFor();
      A.equal(await p.evaluate(() => window.__cut2), 0);
      A.deepEqual(p.errors, []);
      console.log("OK Je résous : problème lu et relu, problème suivant, réponse après retour au premier plan.");
      await p.context().close();
    }
    console.log("Tous les essais sont passés (simulation Chromium, pas un iPad : le gel signalé n’est pas reproduit).");
  } finally {
    if (browser) await browser.close();
    srv.kill();
  }
})().catch(e => { console.error(e); process.exit(1); });
