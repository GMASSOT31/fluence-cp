/* Pièce à prendre aux échecs : anneau rouge sur la cible seulement, jamais sur l'obstacle,
   cases jamais déformées par la pièce. Vraie page labo-calcul-test.html, profils fictifs.
   Lancer python3 tools/build_test_pages.py avant. Captures dans tools/test-site/echecs-cible-*.png */
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const path = require("node:path");
const port = 8797, url = "http://127.0.0.1:" + port;
const SQ = l => "ABCDEFGH".indexOf(l[0].toUpperCase()) + (Number(l[1]) - 1) * 8;
/* Position de la photo : fou G8, pion obstacle G7, cible E6 ; puis cible sur case sombre, puis sans cible. */
const ITEMS = ["g8 x e6 ; g7", "c1 x e3 ; d1", "c1 -> e3", "g8 x e6 ; g7", "b2 x e5"];
(async () => {
  const srv = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")], { stdio: "ignore" });
  let browser;
  try {
    await new Promise(r => setTimeout(r, 700));
    browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
    for (const [name, vp] of [["telephone", { width: 375, height: 667 }], ["tablette", { width: 820, height: 1180 }]]) {
      const p = await browser.newPage({ viewport: vp, reducedMotion: "reduce" });
      p.setDefaultTimeout(9000);
      const errs = []; p.on("pageerror", e => errs.push(e.message));
      await p.route("**/*", r => r.request().url().startsWith(url + "/") ? r.continue() : r.abort());
      await p.addInitScript(() => { window.speechSynthesis = undefined; });
      await p.goto(url + "/labo-calcul-test.html?parcours=echecs_addition&echecs=fou");
      await p.waitForFunction(() => window.ZooChess);
      await p.evaluate(items => { const C = window.ZooChess; C.round = () => items.map(v => C.custom("fou", v).question); }, ITEMS);
      await p.locator(".home-next").click();
      await p.waitForFunction(() => window.__R && window.__R.act === "echecs" && document.querySelector("button.chess-square"));
      const sq = l => p.locator(".chess-square[aria-label^='" + l + "']");
      const heights = () => p.$$eval("button.chess-square", bs => bs.map(b => Math.round(b.getBoundingClientRect().height * 10) / 10));
      const ring = l => sq(l).evaluate(b => { const c = getComputedStyle(b.firstChild, "::before"); return { content: c.content, color: c.borderTopColor, w: c.borderTopWidth, pe: getComputedStyle(b.firstChild).pointerEvents }; });

      /* 1) Position de la photo : cible E6 (case claire) entourée, obstacle G7 sans repère. */
      assert.match(await p.locator(".chess-seek h3").textContent(), /prendre la pièce entourée en rouge/);
      assert.equal((await sq("G8").textContent()).trim(), "♝");
      assert.equal(await sq("E6").evaluate(b => b.classList.contains("chess-capture") && !b.classList.contains("dark")), true);
      assert.equal(await sq("G7").evaluate(b => b.classList.contains("chess-capture")), false);
      assert.equal(await p.locator(".chess-capture").count(), 1);
      const r = await ring("E6");
      assert.equal(r.color, "rgb(209, 19, 47)"); assert.equal(r.w, "3px"); assert.equal(r.pe, "none");
      assert.equal(await ring("G7").then(x => x.content), "none");
      assert.match(await sq("E6").getAttribute("aria-label"), /pièce à prendre, entourée en rouge/);
      assert.match(await sq("G7").getAttribute("aria-label"), /pièce amie/);
      /* Le pion est affiché en glyphe texte (U+FE0E) pour qu'il ne passe pas en emoji noir. */
      assert.equal(await sq("E6").evaluate(b => b.firstChild.textContent), "♟︎");
      let h = await heights(); assert.equal(new Set(h).size, 1, "cases de même hauteur : " + h);
      /* Même une pièce démesurée (comme un emoji plus haut) ne déforme pas la case. */
      await p.addStyleTag({ content: ".chess-square > span{font-size:5rem !important;line-height:2 !important}" });
      const h2 = await heights(); assert.deepEqual(h2, h);
      await p.evaluate(() => document.querySelectorAll("style").forEach(s => { if (s.textContent.indexOf("5rem") >= 0) s.remove(); }));
      await p.screenshot({ path: path.join(__dirname, "test-site", "echecs-cible-" + name + "-1.png") });
      /* Mauvaise case : l'aide (carré bleu) apparaît, l'anneau reste. */
      await sq("A1").click();
      await p.locator(".chess-board .chess-hint").first().waitFor();
      assert.equal(await sq("E6").evaluate(b => b.classList.contains("chess-capture") && b.classList.contains("chess-hint")), true);
      assert.equal(await sq("G7").evaluate(b => b.classList.contains("chess-hint") || b.classList.contains("chess-capture")), false);
      /* Toucher le centre de l'anneau : la prise marche (l'anneau ne capte rien), l'anneau disparaît. */
      const box = await sq("E6").boundingBox();
      await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await p.locator(".chess-correct").waitFor();
      assert.equal(await p.locator(".chess-capture").count(), 0);
      assert.equal((await sq("E6").textContent()).trim(), "♝");
      /* La largeur du plateau peut changer avec le message (barre de défilement) : toutes les cases restent égales. */
      h = await heights(); assert.equal(new Set(h).size, 1, "cases égales après la prise : " + h);
      await p.waitForFunction(() => window.__R.i === 1);

      /* 2) Cible sur case sombre (E3), obstacle D1. */
      await p.waitForFunction(() => document.querySelector(".chess-capture"));
      assert.equal(await sq("E3").evaluate(b => b.classList.contains("chess-capture") && b.classList.contains("dark")), true);
      assert.equal(await sq("D1").evaluate(b => b.classList.contains("chess-capture")), false);
      assert.equal((await ring("E3")).color, "rgb(209, 19, 47)");
      await p.screenshot({ path: path.join(__dirname, "test-site", "echecs-cible-" + name + "-2.png") });
      await sq("E3").click();
      await p.locator(".chess-correct").waitFor();
      await p.waitForFunction(() => window.__R.i === 2);

      /* 3) Sans cible : drapeau, aucun anneau. */
      await p.waitForFunction(() => document.querySelector(".chess-seek h3") && /drapeau/.test(document.querySelector(".chess-seek h3").textContent));
      assert.equal(await p.locator(".chess-capture").count(), 0);
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
      assert.deepEqual(errs, []);
      await p.close();
    }
    /* Prise de pion (bataille de pions) : la cible est entourée ; le pion qui bloque ne l'est pas. */
    const C = require("../calcul/echecs.js");
    assert.match(C.custom("traversee", "D4 x E5").question.text, /entouré en rouge/);
    const swap = C.custom("traversee", "A4 | C4").question;
    assert.notEqual(Object.keys(swap.occupied).map(Number)[0], swap.goal);
    /* CSS du repère sans syntaxe inconnue de Safari 12. */
    const css = require("node:fs").readFileSync(path.join(__dirname, "..", "calcul", "echecs.css"), "utf8");
    const added = css.slice(css.indexOf("La pièce ne décide jamais"));
    assert(!/\binset\s*:|clamp\(|aspect-ratio|:has\(|\bgap\s*:/.test(added));
    console.log("OK échecs : anneau rouge sur la cible (cases claire et sombre), rien sur l'obstacle, aide et prise, sans cible, cases non déformées, téléphone et tablette.");
  } finally {
    if (browser) await browser.close();
    srv.kill();
  }
})().catch(e => { console.error(e); process.exit(1); });
