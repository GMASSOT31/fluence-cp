/* Recette mobile du mode Simple et des écrans élève qu’il ouvre (24/12/2026).
   Six tailles : iPhone 320, 375, 430 ; iPad portrait et paysage ; ordinateur. Chromium avec écran tactile simulé
   (ce n’est pas un vrai Safari : le contrôle sur un iPhone et un iPad physiques reste à faire à la main).
   Pour chaque taille : pas de débordement horizontal, zones tactiles d’au moins 44 px, saisie sans zoom (16 px),
   menus de l’Expert cachés en Simple, portes, tests de départ (pause, veille puis reprise, double toucher), consigne dite.
   node tools/test_recette_mobile.js            (CAPTURES=dossier : garde les captures d’écran) */
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const path = require("node:path");
const PORT = 8898, BASE = process.env.RECETTE_BASE || "http://127.0.0.1:" + PORT + "/";
const SHOTS = process.env.CAPTURES || "";
const sleep = ms => new Promise(r => setTimeout(r, ms));
const errors = [];
const SIZES = [
  { n: "iphone-320", w: 320, h: 568, touch: true }, { n: "iphone-375", w: 375, h: 667, touch: true }, { n: "iphone-430", w: 430, h: 932, touch: true },
  { n: "ipad-portrait", w: 768, h: 1024, touch: true }, { n: "ipad-paysage", w: 1024, h: 768, touch: true }, { n: "ordinateur", w: 1440, h: 900, touch: false }
];
const KEEP = { "iphone-375": 1, "ipad-portrait": 1, "ordinateur": 1 };   /* tailles dont on garde les captures */

/* Zone sensible d’un bouton : son cadre, agrandi par son ::after quand il déborde (zones tactiles élargies sans changer l’aspect) */
const SMALL = a => {
  const out = [], root = a[0], min = a[1];
  document.querySelectorAll(root + " button, " + root + " a[href], " + root + " input[type=checkbox], " + root + " select").forEach(b => {
    const r = b.getBoundingClientRect(), cs = getComputedStyle(b);
    if (!r.width || !r.height || cs.visibility === "hidden" || cs.display === "none" || b.disabled) return;
    let w = r.width, h = r.height; const a = getComputedStyle(b, "::after");
    if (a && a.content && a.content !== "none" && a.position === "absolute") { h = Math.max(h, r.height - parseFloat(a.top) - parseFloat(a.bottom)); w = Math.max(w, r.width - parseFloat(a.left) - parseFloat(a.right)); }
    if (b.type === "checkbox") { const l = b.closest("label"); if (l) { const q = l.getBoundingClientRect(); w = Math.max(w, q.width); h = Math.max(h, q.height); } }
    if (h < min - 0.5 || w < min - 0.5) out.push((b.className || b.tagName) + " « " + (b.innerText || b.getAttribute("aria-label") || "").trim().slice(0, 24) + " » " + Math.round(w) + "×" + Math.round(h));
  });
  return out;
};
const NOFLOW = () => document.documentElement.scrollWidth <= window.innerWidth + 1;
const SMALLFONT = root => [].filter.call(document.querySelectorAll(root + " input[type=text], " + root + " input:not([type]), " + root + " textarea, " + root + " select"), i => i.getBoundingClientRect().width && parseFloat(getComputedStyle(i).fontSize) < 16).map(i => i.id || i.className || i.tagName);

(async () => {
  const srv = process.env.RECETTE_BASE ? null : spawn("python3", ["-m", "http.server", String(PORT), "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")], { stdio: "ignore" });
  await sleep(900);
  const br = await chromium.launch();
  let checks = 0; const ok = t => { checks++; console.log("  ✓ " + t); };
  const shot = async (p, sz, name) => { if (SHOTS && KEEP[sz.n]) { await sleep(200); await p.screenshot({ path: path.join(SHOTS, "recette-" + sz.n + "-" + name + ".png"), fullPage: false }); } };
  const open = async (sz, url, fx) => {
    const cx = await br.newContext({ viewport: { width: sz.w, height: sz.h }, hasTouch: sz.touch, reducedMotion: "reduce", deviceScaleFactor: SHOTS ? 2 : 1 });
    const p = await cx.newPage(); p.on("pageerror", e => errors.push(sz.n + " " + url + " : " + e.message));
    await p.route("**/*", r => r.request().url().startsWith(BASE) ? r.continue() : r.abort());
    await p.addInitScript(f => {
      window.__said = [];
      const stub = { speaking: false, pending: false, getVoices() { return []; }, cancel() { }, pause() { }, resume() { }, addEventListener() { }, removeEventListener() { }, speak(u) { window.__said.push(u.text); setTimeout(() => { try { u.onend && u.onend({}); } catch (e) { } }, 30); } };
      try { Object.defineProperty(window, "speechSynthesis", { value: stub, configurable: true }); } catch (e) { }
      try { localStorage.setItem("sb-test-auth-token", JSON.stringify({ access_token: "x" })); } catch (e) { }
      if (f) { if (f.me) { window.__meFixture = f.me; delete f.me; } window.__teacherSettingsFixture = f; }
    }, fx || null);
    await p.goto(BASE + url); return p;
  };
  const tap = (p, sz, sel) => sz.touch ? p.locator(sel).first().tap() : p.locator(sel).first().click();
  const sleepWake = p => p.evaluate(() => {   /* mise en veille puis réveil de la tablette */
    const set = v => { Object.defineProperty(document, "visibilityState", { value: v, configurable: true }); Object.defineProperty(document, "hidden", { value: v === "hidden", configurable: true }); document.dispatchEvent(new Event("visibilitychange")); };
    set("hidden"); window.dispatchEvent(new Event("pagehide")); set("visible"); window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })); window.dispatchEvent(new Event("focus"));
  });
  const goals = (g, lv) => { const o = {}; g.forEach(k => { o[k] = 1700000000000; }); return { simple: { level: { "s-moi": lv || "cp" }, goals: { "s-moi": o } } }; };
  try {
    for (const sz of SIZES) {
      const tag = sz.n + " (" + sz.w + " × " + sz.h + ")";
      /* ---------- Enseignant, mode Simple ---------- */
      let p = await open(sz, "enseignants-test.html?teacher=1&pedago=1");
      await p.waitForFunction(() => window.__auth && window.ZooSimple && document.querySelector("#modeSwitch")); await sleep(1500);
      await tap(p, sz, '#modeSwitch [data-mode="simple"]');
      await p.locator("#simpleSpace .sm-table").waitFor(); await p.waitForFunction(() => document.querySelectorAll("#simpleSpace .sm-pct").length > 0, null, { timeout: 15000 }); await sleep(400);
      assert.ok(await p.evaluate(NOFLOW), tag + " : tableau Simple sans débordement");
      assert.deepEqual(await p.evaluate(SMALL, ["#simpleSpace", 44]), [], tag + " : tableau, zones tactiles ≥ 44 px");
      assert.deepEqual(await p.evaluate(SMALL, ["#modeSwitch", 44]), [], tag + " : sélecteur Simple | Expert ≥ 44 px");
      const sw = await p.locator("#modeSwitch").boundingBox(); assert.ok(sw.x >= 0 && sw.x + sw.width <= sz.w, tag + " : sélecteur entier dans le bandeau");
      assert.equal(await p.evaluate(() => [].filter.call(document.querySelectorAll("[data-tab]"), b => { const r = b.getBoundingClientRect(); return r.width && r.height && getComputedStyle(b).visibility !== "hidden"; }).length), 0, tag + " : menus de l’Expert cachés en Simple");
      assert.equal(await p.locator("#simpleSpace .sm-refresh").count(), 1, "« Actualiser » présent");
      await shot(p, sz, "enseignant-tableau");
      await tap(p, sz, "#simpleSpace .sm-table tbody tr .sm-name"); await p.locator(".sm-kid-head").waitFor(); await sleep(400);
      assert.ok(await p.evaluate(NOFLOW), tag + " : fiche sans débordement");
      assert.deepEqual(await p.evaluate(SMALL, ["#simpleSpace", 44]), [], tag + " : fiche, zones tactiles ≥ 44 px");
      await shot(p, sz, "enseignant-fiche");
      await tap(p, sz, ".sm-back"); await p.locator(".sm-table").waitFor();
      await tap(p, sz, ".sm-add"); await sleep(500);
      assert.ok(await p.evaluate(NOFLOW), tag + " : ajout d’élèves sans débordement");
      assert.deepEqual(await p.evaluate(SMALLFONT, "#simpleSpace"), [], tag + " : saisie des prénoms en 16 px au moins (pas de zoom automatique sur iPhone)");
      assert.deepEqual(await p.evaluate(SMALL, ["#simpleSpace", 44]), [], tag + " : ajout, zones tactiles ≥ 44 px");
      await p.locator("#simpleSpace input, #simpleSpace textarea").first().fill("Zoé"); await sleep(200);
      assert.ok(await p.evaluate(NOFLOW), tag + " : pas de débordement pendant la saisie");
      await shot(p, sz, "enseignant-ajout");
      await p.context().close();

      /* ---------- Élève : portes, puis le français ---------- */
      p = await open(sz, "zoo-test.html?labo=1&sanscadeau=1", goals(["lire", "nombres", "calcul"])); await p.locator(".zp-door").first().waitFor({ timeout: 20000 }); await sleep(1500);
      assert.ok(await p.evaluate(NOFLOW), tag + " : portes sans débordement");
      const dA = await p.locator(".zp-door.zp-fr").boundingBox(), dB = await p.locator(".zp-door.zp-math").boundingBox(), hp = await p.locator(".zp-card .home-say").boundingBox();
      assert.ok(dA.y >= 0 && dB.y + dB.height <= sz.h && hp.y + hp.height <= sz.h, tag + " : deux portes et haut-parleur visibles sans défiler");
      assert.ok(dA.height >= 44 && dB.height >= 44 && hp.width >= 44 && hp.height >= 44, tag + " : portes et haut-parleur faciles à toucher (" + [dA.height, dB.height, hp.width, hp.height].map(Math.round).join(", ") + ")");
      await tap(p, sz, ".zp-card .home-say"); await sleep(300);
      assert.ok((await p.evaluate(() => window.__said.join(" | "))).length > 10, tag + " : le haut-parleur dit la consigne des portes");
      await shot(p, sz, "eleve-portes");
      await tap(p, sz, ".zp-door.zp-fr"); await sleep(900);
      assert.equal(await p.locator(".zp-door").count(), 0, "porte Français ouverte");
      assert.ok(await p.evaluate(NOFLOW), tag + " : accueil du français sans débordement");
      const bk = await p.locator("#v-home .zp-back").boundingBox(); assert.ok(bk && bk.height >= 44, tag + " : « Retour au Zoo » ≥ 44 px (" + (bk && Math.round(bk.height)) + ")");
      /* test de lecture : exemples puis première question */
      await p.locator("#v-home .go-next").first().evaluate(b => b.click()); await p.locator(".po-go").waitFor({ timeout: 10000 });
      assert.ok(await p.evaluate(NOFLOW), tag + " : entrée du test de lecture sans débordement");
      await p.locator(".po-go").evaluate(b => b.click()); await p.locator(".po-card[data-item]").waitFor({ timeout: 10000 }); await sleep(400);
      assert.ok(await p.evaluate(NOFLOW), tag + " : question du test de lecture sans débordement");
      assert.deepEqual(await p.evaluate(SMALL, [".po-card", 44]), [], tag + " : test de lecture, zones tactiles ≥ 44 px");
      await shot(p, sz, "eleve-test-lecture");
      await sleepWake(p); await sleep(500);
      assert.equal(await p.locator(".po-card[data-item]").count(), 1, tag + " : après une veille, le test de lecture est toujours à l’écran");
      await p.context().close();

      /* ---------- Élève : test de départ des maths ---------- */
      p = await open(sz, "labo-calcul-test.html?simple=nombres_calcul"); await p.locator("#view .home-next").waitFor({ timeout: 20000 }); await sleep(900);
      assert.ok(await p.evaluate(NOFLOW), tag + " : accueil des maths sans débordement");
      const zb = await p.locator("#view .zp-back").boundingBox(); assert.ok(zb && zb.height >= 44, tag + " : « Retour au Zoo » (maths) ≥ 44 px");
      await tap(p, sz, "#view .home-next"); await p.locator(".place-card").waitFor(); await sleep(700);
      assert.ok(await p.evaluate(NOFLOW), tag + " : question du test de maths sans débordement");
      assert.deepEqual(await p.evaluate(SMALL, [".place-card", 44]), [], tag + " : test de maths, zones tactiles ≥ 44 px");
      const cd = await p.locator(".place-card .place-dk").boundingBox(); assert.ok(cd.y + cd.height <= sz.h + 1, tag + " : réponses et « Je ne sais pas » visibles sans défiler");
      assert.ok((await p.evaluate(() => window.__said.length)) > 0, tag + " : la question est dite à voix haute");
      await shot(p, sz, "eleve-test-maths");
      const qn = () => p.locator(".place-count").innerText();
      const q1 = await qn();
      await sleepWake(p); await sleep(600);
      assert.equal(await qn(), q1, tag + " : après une veille, même question");
      /* double toucher sur une réponse : une seule réponse comptée */
      const c0 = p.locator(".place-card .choice").first();
      if (sz.touch) { await c0.tap(); await c0.tap({ force: true }).catch(() => { }); } else await c0.dblclick();
      await sleep(900);
      assert.equal(parseInt((await qn()).replace(/\D/g, ""), 10), parseInt(q1.replace(/\D/g, ""), 10) + 1, tag + " : double toucher = une seule réponse (question suivante, pas deux)");
      await tap(p, sz, ".place-card .exo-quit"); await sleep(600);
      assert.match(await p.locator("#view").innerText(), /Je continue/, tag + " : pause, l’accueil propose de continuer");
      await p.reload(); await p.locator("#view .home-next").waitFor(); await sleep(800);
      assert.match(await p.locator("#view").innerText(), /Je continue/, tag + " : après fermeture, le test reprend");
      await tap(p, sz, "#view .home-next"); await p.locator(".place-card").waitFor(); await sleep(400);
      assert.equal(parseInt((await qn()).replace(/\D/g, ""), 10), parseInt(q1.replace(/\D/g, ""), 10) + 1, tag + " : reprise à la question où il s’était arrêté");
      await p.context().close();

      /* ---------- Élève de GS : défi des lettres ---------- */
      p = await open(sz, "zoo-test.html?labo=1&sanscadeau=1", Object.assign(goals(["lettres", "nombres"], "gs"), { tracks: { "s-moi": { lecture: "gs", calcul: "gs" } }, me: { id: "s-moi", progress: { coins: 0, credits: 0, results: [] } } })); await p.locator(".zp-door").first().waitFor({ timeout: 20000 }); await sleep(1200);
      await tap(p, sz, ".zp-door.zp-fr"); await sleep(900);
      await p.locator("#v-home .go-next").first().evaluate(b => b.click()); await p.locator("#gs-body .gs-let").first().waitFor({ timeout: 10000 }); await sleep(500);
      assert.ok(await p.evaluate(NOFLOW), tag + " : défi des lettres sans débordement");
      assert.deepEqual(await p.evaluate(SMALL, ["#gs-body", 44]), [], tag + " : défi des lettres, zones tactiles ≥ 44 px");
      await shot(p, sz, "eleve-defi-lettres");
      await p.context().close();
      ok(tag + " : enseignant (tableau, fiche, ajout) et élève (portes, test de lecture, test de maths avec veille, double toucher, pause et reprise, défi des lettres)");
    }
    assert.deepEqual(errors, [], "aucune erreur de page");
    console.log("OK · recette mobile : " + checks + " tailles d’écran");
  } finally { await br.close(); if (srv) srv.kill(); }
})().catch(e => { console.error("ECHEC :", e && e.stack || e); if (errors.length) console.error(errors.join("\n")); process.exit(1); });
