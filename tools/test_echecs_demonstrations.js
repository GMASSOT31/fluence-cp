/* Navigateur, faux élèves et voix simulée. Construire tools/test-site avant de lancer. */
const A = require("node:assert/strict");
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const path = require("node:path");
const port = 8829, base = "http://127.0.0.1:" + port;
const levels = ["placement", "tour", "fou", "dame", "roi", "pion", "cavalier"];
(async () => {
  const server = spawn("python3", ["-u", "-m", "http.server", port, "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")]);
  let browser;
  try {
    await require("./serveur_essai").pret(server, port);
    browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
    async function exercise(level, width, assigned) {
      const page = await browser.newPage({ viewport: { width, height: width === 375 ? 667 : 768 }, colorScheme: "dark", reducedMotion: "reduce" });
      page.setDefaultTimeout(15000);
      const errors = [];
      page.on("pageerror", e => errors.push(e.message));
      try {
        await page.route("**/*", async r => {
          if (!r.request().url().startsWith(base + "/")) return r.abort();
          if (assigned && new URL(r.request().url()).pathname.endsWith("/fake-labo.js")) {
            const res = await r.fetch();
            return r.fulfill({ response: res, body: await res.text() + '\n__lab.assignments.s1={activity:"echecs",level:"tour",done:false,assigned_at:new Date().toISOString()};' });
          }
          return r.continue();
        });
        await page.addInitScript(() => {
          window.spoken = [];
          Object.defineProperty(window, "speechSynthesis", { value: {
            getVoices: () => [], speaking: false, pending: false, cancel() {},
            speak(u) { spoken.push(u.text); setTimeout(() => { if (u.onend) u.onend(); }, 180); }
          } });
          Object.defineProperty(window, "SpeechSynthesisUtterance", { value: function (text) { this.text = text; } });
        });
        await page.goto(base + "/labo-calcul-test.html?parcourseleve=echecs&echecs=" + (assigned ? "" : level));
        await page.locator(".home-next").click();
        const model = page.locator(".chess-model"), axes = () => page.locator(".chess-board .chess-axis").allTextContents();
        const labels = "8 7 6 5 4 3 2 1 A B C D E F G H".split(" ");
        await model.locator(".chess-square").first().waitFor();
        A.deepEqual(await axes(), labels);
        A.equal(await model.locator("button").count(), 0);
        const spoken = () => page.evaluate(() => window.spoken);
        A((await spoken()).length >= 1);
        if (level === "placement") {
          await page.getByRole("button", { name: "Rejouer l’exemple avec le son" }).click();
          A.equal((await spoken())[0], (await spoken())[1]);
        }
        await model.locator(".chess-hint").first().waitFor();
        await model.locator(".chess-correct").waitFor();
        A(await page.evaluate(() => !window.__R && !Object.keys(window.__lab.me.levels).length));
        await page.waitForFunction(() => window.__R?.list?.length === 5);
        A.equal(await page.evaluate(() => window.__R.lv),level);
        A.deepEqual(await axes(), labels);
        const square = n => page.locator(".chess-square[aria-label^='" + "ABCDEFGH"[n%8] + (1+Math.floor(n/8)) + "']");
        if (level === "placement") {
          const hear = page.getByRole("button", { name: "Réécouter la consigne" });
          const n = (await spoken()).length;
          await hear.click(); A.equal((await spoken()).length, n + 1);
        }
        for (let i=0; i<(level === "cavalier" || assigned ? 5 : 1);i++) {
          const q = await page.evaluate(j=>window.__R.list[j],i);
          if (i===0 && !assigned) {
            const wrong = Array.from({length:64},(_,s)=>s).find(s=>s!==q.from && !q.hints.includes(s));
            await square(wrong).click();
            A.equal(await page.evaluate(()=>window.__R.i),0);
            A(await page.locator(".chess-hint").count());
          }
          await square(q.hints[0]).click();
          if(q.steps === 2) {
            A.equal(await page.evaluate(()=>window.__R.i),i);
            await square(q.goal).click();
          }
          A.equal(await page.locator(".chess-square.chess-correct").count(),1);
          await page.locator(".chess-square.chess-correct").evaluate(e=>e.click());
          A.equal(await page.evaluate(()=>window.__R.res.length),i+1);
          if(i<4) await page.waitForFunction(j=>window.__R?.i===j,i+1);
        }
        A.equal(await page.getByRole("button",{name:"Question suivante",exact:true}).count(),0);
        if(level==="cavalier" || assigned) {
          await page.waitForFunction(k=>window.__lab.me.levels["echecs:"+k]?.ok===1,level);
          if(assigned) A(await page.evaluate(()=>__lab.assignments.s1.done));
        }
        A.deepEqual(errors,[]);
      } finally { await page.close(); }
    }
    for (const width of [375,1024]) {
      await Promise.all(levels.slice(0,4).map(l=>exercise(l,width,false)));
      await Promise.all(levels.slice(4).map(l=>exercise(l,width,false)).concat(exercise("tour",width,true)));
    }
    console.log("OK : 7 démonstrations automatiques sur téléphone et tablette, reprise, consigne réécoutable, erreurs, double appui, cavalier et exercice ponctuel.");
  } finally { if(browser) await browser.close(); server.kill(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
