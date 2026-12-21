/* Navigateur réel, profils fictifs uniquement. Lancer build_test_pages.py avant ce test. */
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const path = require("node:path");
const port = 8792;
const url = "http://127.0.0.1:" + port;
const btn = (p, name) => p.getByRole("button", { name, exact:true });
(async () => {
  const srv = spawn("python3", ["-m","http.server",String(port),"--bind","127.0.0.1","--directory",path.join(__dirname,"test-site")], {stdio:"ignore"});
  let browser;
  try {
    await new Promise(r=>setTimeout(r,700));
    browser = await chromium.launch(process.env.CHROMIUM ? {executablePath:process.env.CHROMIUM} : {});
    async function open(query, teacher) {
      const p = await browser.newPage({viewport:{width:375,height:667}, reducedMotion:"reduce"});
      p.setDefaultTimeout(7500);
      p.errs = [];
      p.on("pageerror", e => p.errs.push(e.message));
      await p.route("**/*", r => r.request().url().startsWith(url + "/") ? r.continue() : r.abort());
      await p.addInitScript(t => {
        window.speechSynthesis = undefined;
        if(t){ localStorage.setItem("zoo_matiere","calcul"); localStorage.setItem("sb-test-auth-token",JSON.stringify({access_token:"x"})); }
      }, teacher);
      await p.goto(url + "/" + (teacher ? "enseignants" : "labo-calcul") + "-test.html" + query);
      return p;
    }
    const p = await open("?parcours=echecs_addition&echecs=tour,cavalier");
    await p.locator(".home-next").click();
    await p.locator(".chess-model .chess-hint").first().waitFor();
    assert.equal(await p.locator(".chess-square").count(),64);
    assert(await p.locator(".chess-hint").count() > 0);
    assert.equal(await p.evaluate(() => Object.keys(__lab.me.levels).length), 0);
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= 375));
    async function series(p, misses) {
      await p.locator("button.chess-square").first().waitFor();
      await p.waitForFunction(() => window.__R?.list?.length === 5);
      for (let i=0; i<5; i++) {
        const q = await p.evaluate(i => { const r = window.__R; return r.list[i]; }, i);
        const touch = async s => {
          const label = "ABCDEFGH"[s%8] + (1+Math.floor(s/8));
          await p.locator(".chess-square[aria-label^='" + label + "']").click();
        };
        if(i < misses) {
          await touch(Array.from({length:64},(_,k)=>k).find(s=>s!==q.from && !q.hints.includes(s)));
          await p.locator(".chess-board .chess-hint").first().waitFor();
          assert.equal(await p.evaluate(()=>window.__R.i),i);
        }
        await touch(q.hints[0]); if(q.steps===2) await touch(q.goal);
        await p.locator(".chess-correct").waitFor();
        if (i<4) await p.waitForFunction(j=>window.__R.i===j,i+1);
      }
    }
    await series(p,2);
    await btn(p,"Je réessaie").waitFor();
    assert.equal(await p.evaluate(() => __lab.me.levels["echecs:tour"].ok),0);
    await btn(p,"Je réessaie").click();
    await series(p,1);
    await p.waitForFunction(() => __lab.me.levels["echecs:tour"].ok === 1);
    await p.locator(".evo .go-next").click();
    await btn(p,"Tourner la roue").waitFor();
    assert(await p.evaluate(() => __lab.pending + __lab.realWallet.coins > 13));
    assert.deepEqual(p.errs, []);
    await p.close();

    const h = await open("?parcours=echecs&echecs=cavalier&maison=1");
    await h.locator(".home-welcome .go-next").click();
    await h.locator(".home-next").click();
    await h.waitForFunction(() => window.__R?.list?.length === 5);
    await h.locator(".exo-quit").click();
    await h.locator(".home-next").click();
    await series(h,0);
    await h.waitForFunction(() => __lab.practice && __lab.practice.levels["echecs:cavalier"]);
    assert.equal(await h.evaluate(() => __lab.practice.levels["echecs:cavalier"].ok),1);
    assert(await h.evaluate(() => !__lab.me.levels["echecs:cavalier"] && __lab.realWallet.coins === 13 && __lab.pending === 0));
    await h.locator(".evo .go-next").click();
    await h.getByText("🏠 Bravo ! Bel entraînement à la maison.",{exact:true}).waitFor();
    assert.equal(await btn(h,"Tourner la roue").count(),0);
    assert.deepEqual(h.errs,[]);
    await h.close();

    const t = await open("?role=teacher&teacher=1&pedago=1", true);
    await t.locator('[data-tab="reglages"]').evaluate(el=>el.click());
    
    const mathDoors = t.locator("#pedaMath .peda-door");
    await mathDoors.first().waitFor({state:"attached"});   /* depuis #590 : portes montées mais cachées sous le Catalogue */
    assert.equal(await mathDoors.count(),2);
    assert.equal(await mathDoors.filter({hasText:"Parcours des élèves"}).count(),0);
    await t.locator('.teacher-nav [data-tab="pedagogie"]').evaluate(el=>el.click());
    await t.getByText("Pilotage du parcours MATH",{exact:false}).first().click();
    await t.locator("[data-add=echecs]").click();
    await t.getByRole("button",{name:"Voir les exercices de « J’apprends les échecs »"}).click();
    const rep = t.getByRole("checkbox",{name:"Se repérer sur l’échiquier"});
    await rep.uncheck();
    await t.waitForFunction(() => window.pedaCalcPaths && Object.values(window.pedaCalcPaths.classes).some(e=>e.steps.includes("echecs") && !e.chess.includes("reperage")));
    assert.equal(await rep.isChecked(),false);
    await t.waitForFunction(() => window.__auth.zooSettings && Object.values(window.__auth.zooSettings.settings.calcPaths?.classes || {}).some(e=>e.steps.includes("echecs") && !e.chess.includes("reperage")));
    const sel = t.getByLabel("Régler le parcours d’un élève");
    await sel.selectOption({index:1});
    await t.getByRole("button",{name:"Voir les exercices de « J’apprends les échecs »"}).click();
    await t.getByRole("checkbox",{name:"Placer les pièces"}).uncheck();
    await t.waitForFunction(() => {
      const paths = window.__auth.zooSettings.settings.calcPaths;
      return Object.values(paths.students).some(e=>e.steps.includes("echecs") && !e.chess.includes("placement")) &&
        Object.values(paths.classes).some(e=>e.steps.includes("echecs") && e.chess.includes("placement"));
    });
    assert.deepEqual(t.errs,[]);
    await t.close();
    console.log("Navigateur mobile : parcours enseignant, seuil, roue, sortie et Mode Maison OK");
  } finally { if(browser) await browser.close(); srv.kill(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
