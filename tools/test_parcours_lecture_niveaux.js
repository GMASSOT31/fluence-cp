/* Vrai navigateur, faux serveur uniquement. python3 tools/build_test_pages.py avant. */
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const path = require("node:path");
const port = 8799, url = "http://127.0.0.1:" + port + "/";
const D = require("../gs-data").ZooGSData;
const march = D.config(null), old = D.lecState(null), its = D.path(march, "Alya");
const first = its[0].step.group;
its.filter(x => x.step.group === first).forEach(x => old[x.comp].val[x.step.key] = 123);
let plan = D.lecturePlan(march, "Alya", null, old, {steps:["cap"],from:{}}, ["curs", "cap"]);
assert.equal(plan.from.curs, its.find(x => x.step.group > first).step.groupId, "pas de rattrapage pour les activités rallumées");
assert.equal(D.lecturePlanItems(D.path(march, "Alya", null, ["curs", "cap"]), plan.from).some(x => x.comp === "curs" && x.step.group === first), false);
assert(old.cap.val[its[0].step.key], "les réussites ne sont pas modifiées");

(async () => {
  const srv = spawn("python3", ["-m","http.server",String(port),"--bind","127.0.0.1","--directory",path.join(__dirname,"test-site")], {stdio:"ignore"});
  let browser;
  try {
    await new Promise(r=>setTimeout(r,500));
    browser = await chromium.launch({executablePath:process.env.CHROMIUM || process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined});
    async function open(query, fixture, teacher = false) {
      const p = await browser.newPage({viewport:{width:375,height:667}, reducedMotion:"reduce"});
      p.setDefaultTimeout(7500); p.errors = [];
      p.on("pageerror", e => p.errors.push(e.message));
      await p.route("**/*", r => r.request().url().startsWith(url) ? r.continue() : r.abort());
      await p.addInitScript(value => { window.speechSynthesis = undefined; window.__gsPathFixture = value; }, fixture);
      await p.goto(url + (teacher ? "enseignants" : "zoo") + "-test.html" + query);
      return p;
    }
    const mission = p => p.locator("#home-body .home-hero");
    const untouched = await open("?gs=1", null);
    await mission(untouched).getByRole("button", {name:/défi des lettres/i}).waitFor();
    assert.deepEqual(untouched.errors, []); await untouched.close();
    const cp = await open("?parcours=listen&parcourseleve=read", {classe:{steps:["curs"]}});
    await mission(cp).getByRole("button", {name:/Je lis le son/}).waitFor();
    assert.deepEqual(cp.errors, []); await cp.close();

    const t = await open("?teacher=1&pedago=1&gs=1", null, true);
    await t.locator(".teacher-nav [data-tab=pedagogie]").evaluate(el=>el.click());
    await t.getByText("Pilotage du parcours FRANÇAIS",{exact:false}).first().click();
    const add = a => t.locator(`[data-add="${a}"]`);
    const anyCard = a => t.locator(`[data-act="${a}"].path-flow-card`);
    const remove = a => anyCard(a).getByRole("button",{name:/^Retirer/});
    const step = () => t.getByRole("button",{name:"Un pas",exact:true}).click();
    // CP : les activités de départ et les ajouts quittent tous la frise.
    await t.getByRole("button",{name:"Modèle Lecture seule",exact:true}).click();
    assert.equal(await anyCard("listen").count(),0);
    assert.equal(await add("listen").count(),1);
    await add("vocab").click();
    assert.equal(await anyCard("vocab").count(),1);
    await remove("vocab").click();
    assert.equal(await add("vocab").count(),1);
    await step();
    assert.match(await t.locator(".path-kid").innerText(),/Ma mission : Je lis/);
    await step();
    assert.match(await t.locator(".path-kid").innerText(),/Ma mission : Je comprends/);
    await step();
    assert.match(await t.locator(".path-kid").innerText(),/Ma mission : Je lis/);
    assert.equal(await t.locator(".path-now .path-flow-cub svg").count(),1);
    await t.locator('[data-act="read"] .path-tog').click();
    await t.getByRole("button",{name:"Régler les exercices de ce son"}).click();
    await t.locator("#sonPanel").waitFor();
    await t.locator(".teacher-nav [data-tab=pedagogie]").evaluate(el=>el.click());
    await t.getByText("Pilotage du parcours FRANÇAIS",{exact:false}).first().click();

    await t.getByRole("button",{name:"GS · Lettres",exact:true}).click();
    if(await add("curs").count()) await add("curs").click();
    for(const a of D.LECTURE_ACTS.filter(a=>a!=="curs")) if(await anyCard(a).count()) await remove(a).click();
    await t.waitForFunction(()=>Object.values(window.__auth.zooSettings.settings.paths?.gs?.classes || {}).some(e=>e.steps.join()==="curs"));
    await step();
    assert.match(await t.locator(".path-kid").innerText(),/Ma mission : les lettres attachées/);
    const choice = t.getByLabel("Régler le parcours d’un élève");
    await choice.selectOption({label:"Alya · GS"});
    await add("script").click();
    await remove("curs").click();
    await t.waitForFunction(()=>window.__auth.zooSettings.settings.paths?.gs?.students?.p4?.steps?.join()==="script");
    await step();
    assert.match(await t.locator(".path-kid").innerText(),/Ma mission : les lettres minuscules/);
    const paths = await t.evaluate(()=>window.__auth.zooSettings.settings.paths.gs);
    const fixture = {classe:Object.values(paths.classes)[0], eleve:paths.students.p4};
    assert.deepEqual(t.errors, []);
    const gs = await open("?gs=1", fixture);
    await mission(gs).getByText("Ma mission : les lettres minuscules",{exact:true}).waitFor();
    await mission(gs).getByRole("button", {name:/Je joue avec les lettres/i}).click();
    await gs.waitForFunction(()=>ZooGS._run()?.comp==="script");
    assert.deepEqual(gs.errors, []); await gs.close();
    const inherited = await open("?gs=1", {classe:fixture.classe});
    await mission(inherited).getByText("Ma mission : les lettres attachées",{exact:true}).waitFor();
    await inherited.evaluate(async () => {
      const t = window.__t, sid = t.getSes().sid, g = t.getData().gs[sid];
      g.lecture.cap.val["prenom-2"] = 123;          // réussite antérieure, hors parcours actuel
      window.__gsPathFixture.classe = {steps:["capscript","curs"]};
      await t.refreshPhonemeOrder(true); t.renderHome();
    });
    await mission(inherited).getByText("Ma mission : les capitales et les minuscules",{exact:true}).waitFor();
    assert.equal(await inherited.evaluate(()=>__t.getData().gs[__t.getSes().sid].lecture.cap.val["prenom-2"]),123);
    assert.deepEqual(inherited.errors, []); await inherited.close();
    await t.getByRole("button",{name:"↩ Revenir au parcours de la classe"}).click();
    await t.waitForFunction(()=>!window.__auth.zooSettings.settings.paths?.gs?.students?.p4);
    await t.close();
    console.log("OK parcours Lecture : réglage classe GS, personnalisation élève, aperçu et vrai lancement élève, retour au parcours classe, anciens parcours GS/CP inchangés.");
  } finally { if(browser) await browser.close(); srv.kill(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
