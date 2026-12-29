/* Navigateur avec données fictives uniquement : python3 tools/build_test_pages.py avant. */
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const path = require("node:path");
(async () => {
  const port = 8796, url = "http://127.0.0.1:" + port;
  const server = spawn("python3", ["-u","-m","http.server",String(port),"--bind","127.0.0.1","--directory",path.join(__dirname,"test-site")]);
  let browser;
  try {
    await require("./serveur_essai").pret(server, port);
    browser = await chromium.launch({executablePath:process.env.CHROMIUM || undefined});
    const p = await browser.newPage({viewport:{width:375,height:667}, reducedMotion:"reduce"});
    const errors = []; p.on("pageerror", e => errors.push(e.message));
    await p.route("**/*",r=>r.request().url().startsWith(url+"/")?r.continue():r.abort());
    await p.addInitScript(()=>{localStorage.setItem("zoo_matiere","calcul");localStorage.setItem("sb-test-auth-token",JSON.stringify({access_token:"x"}));});
    await p.goto(url+"/enseignants-test.html?role=teacher&teacher=1&pedago=1");
    await p.locator('[data-tab="reglages"]').evaluate(el=>el.click());
    
    const mathDoors = p.locator("#pedaMath .peda-door");
    await mathDoors.first().waitFor({state:"attached"});   /* depuis #590 : portes montées mais cachées sous le Catalogue */
    assert.equal(await mathDoors.count(),2);
    assert.equal(await mathDoors.filter({hasText:"Parcours des élèves"}).count(),0);
    await p.locator('.teacher-nav [data-tab="pedagogie"]').evaluate(el=>el.click());
    await p.getByText("Pilotage du parcours MATH",{exact:false}).first().click();
    const flow=p.locator(".calc-flow"), marker=flow.locator(".calc-flow-cub"), mission=flow.locator(".path-kid");
    const save=()=>p.evaluate(()=>JSON.stringify(window.__auth.zooSettings.settings.calcPaths));
    const before=await save();
    await flow.getByRole("button",{name:/Voir comme un élève/}).click();
    await marker.locator("svg").waitFor();
    assert.match(await mission.innerText(), /Nombres/);
    await flow.getByRole("button",{name:/Pause/}).click();
    await flow.getByRole("button",{name:"Un pas",exact:true}).click();
    assert.match(await mission.innerText(), /Addition/);
    assert.equal(await save(),before,"l’aperçu n’écrit aucun réglage");
    assert(await p.evaluate(()=>document.documentElement.scrollWidth <= 375),"pas de débordement horizontal");
    await flow.getByRole("button",{name:"Voir les exercices de « Addition »"}).click();
    await flow.getByRole("button",{name:/Régler · Addition/}).click();
    await p.locator(".cvd-mid").getByRole("heading",{name:/Addition/}).waitFor();
    await p.getByRole("button",{name:"← Revenir au parcours"}).click();
    await flow.getByRole("button",{name:"Retirer « Addition » du parcours"}).click();
    assert.equal(await flow.locator('[data-act=addition]').count(),0);
    await flow.locator('[data-add=addition]').waitFor();
    await flow.locator('[data-add=echecs]').click();
    await flow.getByRole("button",{name:"Voir les exercices de « J’apprends les échecs »"}).click();
    await flow.getByRole("checkbox",{name:"Se repérer sur l’échiquier"}).uncheck();
    await flow.getByRole("checkbox",{name:"Placer les pièces"}).uncheck();
    await p.waitForFunction(()=>Object.values(window.__auth.zooSettings.settings.calcPaths?.classes||{}).some(e=>e.steps.includes("echecs")&&!e.chess.includes("reperage")&&!e.chess.includes("placement")));
    await flow.getByRole("button",{name:"Retirer « J’apprends les échecs » du parcours"}).click();
    assert.equal(await flow.locator('[data-act=echecs]').count(),0);
    await flow.locator('[data-add=echecs]').waitFor();
    await flow.locator('[data-add=addition]').click();
    const order=await flow.locator(".calc-flow-rail [data-act]").evaluateAll(els=>els.map(e=>e.dataset.act));
    assert.deepEqual(order,["nombres","addition","soustraction"]);
    for (const grade of ["GS","CE1"]) {
      await flow.getByRole("button",{name:grade,exact:true}).click();
      await flow.getByRole("button",{name:"Un pas",exact:true}).click();
      assert.match(await mission.innerText(), grade==="GS" ? /comptine/i : /nombres|cent/i);
      await marker.locator("svg").waitFor();
    }
    assert.deepEqual(errors,[]);
    console.log("OK aperçu, édition, conservation d’ordre, étapes échecs, GS/CP/CE1, largeur 375 px.");
  } finally { if(browser) await browser.close(); server.kill(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
