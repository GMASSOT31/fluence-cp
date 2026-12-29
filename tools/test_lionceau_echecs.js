/* Profils et voix fictifs, aucune requête réseau vers le Zoo. */
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const path = require("node:path");
const port = 8796, url = "http://127.0.0.1:" + port;
(async () => {
  const server = spawn("python3", ["-u", "-m", "http.server", port, "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")]);
  let browser;
  try {
    await require("./serveur_essai").pret(server, port);
    browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
    for (const width of [375, 768]) {
      const page = await browser.newPage({ viewport: { width, height: width === 375 ? 667 : 1024 }, reducedMotion: "reduce" });
      const errs = []; page.on("pageerror", e => errs.push(String(e)));
      await page.route("**/*", r => r.request().url().startsWith(url + "/") ? r.continue() : r.abort());
      await page.addInitScript(() => {
        window.__spoken = [];
        Object.defineProperty(window, "speechSynthesis", { value: {
          getVoices: () => [], speaking: false, pending: false, cancel() {},
          speak(u) { window.__spoken.push(u.text); setTimeout(() => { if (u.onend) u.onend(); }, 230); }
        } });
        Object.defineProperty(window, "SpeechSynthesisUtterance", { value: function (text) { this.text = text; } });
      });
      const q = page.locator(".chess-coordinate"), model = page.locator(".chess-model");
      const square = label => page.getByRole("button", { name: label, exact: true });
      const axes = async () => assert.deepEqual(await page.locator(".chess-board .chess-axis").allTextContents(), ["8","7","6","5","4","3","2","1","A","B","C","D","E","F","G","H"]);
      const contrast = () => page.locator(".chess-axis").evaluateAll(axes => {
        const lum = c => {
          const values = c.match(/[\d.]+/g).map(Number);
          if (values.length > 3 && values[3] < 1) return NaN; // fond opaque requis
          const rgb = values.slice(0, 3).map(v => v / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
          return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
        };
        return axes.every(n => {
          const css = getComputedStyle(n), a = lum(css.color), b = lum(css.backgroundColor);
          return (Math.max(a,b) + 0.05) / (Math.min(a,b) + 0.05) >= 7;
        });
      });
      await page.goto(url + "/labo-calcul-test.html?parcourseleve=echecs&echecs=reperage");
      await page.locator(".home-next").click();
      await page.getByRole("heading", { name:"Où se cache le lionceau ?" }).waitFor();
      await axes();
      assert(await contrast(), "Coordonnées opaques et lisibles sur fond sombre (contraste ≥ 7:1)");
      assert.equal(await model.locator(".chess-square").count(), 64);
      assert.equal(await model.locator("button").count(), 0);
      await model.locator(".chess-column").first().waitFor();
      await model.locator(".chess-rank").first().waitFor();
      await model.locator(".chess-found .chess-cub svg").waitFor();
      if (process.env.ZOO_CAPTURE && width === 375) await page.screenshot({path:"/tmp/zoo-lionceau-demo.png"});
      assert(await page.evaluate(() => Object.keys(__lab.me.levels).length === 0));
      await q.waitFor(); // La démo lance la partie sans appui.
      await axes();
      assert(await contrast(), "Coordonnées opaques et lisibles sur fond sombre (contraste ≥ 7:1)");
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      const first = (await q.innerText()).trim().slice(0,2);
      const wrong = first === "A1" ? "B1" : "A1";
      await square(wrong).click();
      assert.equal(await page.locator(".chess-column").count(), 8);
      assert(await contrast(), "Le repère surligné conserve le contraste");
      assert.equal(await page.locator(".chess-rank,.chess-found").count(), 0);
      if (process.env.ZOO_CAPTURE && width === 375) await page.screenshot({path:"/tmp/zoo-lionceau-aide.png"});
      assert((await q.innerText()).trim().startsWith(first));
      await page.getByRole("button", { name:"Réécouter la consigne" }).click();
      assert(await page.evaluate(() => __spoken.some(t => /Suis la colonne/.test(t))));
      await square(first).click();
      await page.locator(".chess-found .chess-cub svg").waitFor();
      assert.equal(await page.getByRole("button",{name:"Question suivante"}).count(),0);
      const seen = new Set([first]);
      for(let i=1;i<5;i++){
        await page.waitForFunction(vals => { const q = document.querySelector(".chess-coordinate"); return q && !vals.includes(q.innerText.trim().slice(0,2)); }, [...seen]);
        const target = (await q.innerText()).trim().slice(0,2);
        seen.add(target);
        await square(target).click();
      }
      await page.waitForFunction(() => __lab.me.levels["echecs:reperage"]?.ok === 1);
      assert.equal(await page.evaluate(() => __lab.me.levels["echecs:reperage"].c), 4);
      assert.deepEqual(errs, []);
      await page.close();
    }
    console.log("Repérage : audio, démo animée, repères, erreur guidée, enchaînement automatique et résultat 4/5 ; téléphone + tablette : OK.");
  } finally { if(browser) await browser.close(); server.kill(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
