/* Faux serveur et données fictives uniquement. Générer tools/test-site avant le test. */
const A = require("node:assert/strict"), C = require("../calcul/echecs");
const { chromium } = require("playwright"), { spawn } = require("node:child_process");
const { once } = require("node:events"), path = require("node:path");
A.equal(C.custom("reperage", "C3"), null);
A.equal(C.cleanItems("reperage", {chess:["A1","B4","D5","H8","a1"]}), null);
A.equal(C.custom("placement", "TOUR").question.hints.join(), "0,7");
A.equal(C.custom("tour", "a1 -> A4 ; A2"), null);
A.equal(C.custom("tour", "a1 x a4 ; B2").value, "A1 x A4 ; B2");
A.equal(C.custom("fou", "c1 -> f4").value, "C1 -> F4");
A.equal(C.custom("dame", "d1 x d5").question.occupied[35], "cible");
A.equal(C.custom("roi", "e1 -> e2").question.goal, 12);
A.equal(C.custom("pion", "e2 -> e4").question.goal, 28);
A.equal(C.custom("cavalier", "B1 >> D5").question.steps, 2);
A.equal(C.round("tour", {chess:["A1 x A4"]}).every(q => C.label(q.goal) === "A4"), true);
const port = 8794, url = "http://127.0.0.1:" + port;
(async () => {
  const srv = spawn("python3", ["-u","-m","http.server",port,"--bind","127.0.0.1","--directory",path.join(__dirname,"test-site")]);
  let browser;
  try {
    await require("./serveur_essai").pret(srv, port);
    browser = await chromium.launch(process.env.CHROMIUM ? {executablePath:process.env.CHROMIUM} : {});
    async function open(query, teacher, fixture) {
      const p = await browser.newPage({viewport:{width:375,height:667}, reducedMotion:"reduce"});
      p.setDefaultTimeout(7500); p.errors = [];
      p.on("pageerror", e => p.errors.push(e.message));
      await p.route("**/*", r => r.request().url().startsWith(url+"/") ? r.continue() : r.abort());
      await p.addInitScript(({teacher,fixture})=>{
        window.__chessContentFixture = fixture;
        if(teacher){localStorage.setItem("zoo_matiere","calcul");localStorage.setItem("sb-test-auth-token",JSON.stringify({access_token:"x"}));}
        Object.defineProperty(window,"speechSynthesis",{value:{speak(u){setTimeout(()=>u.onend && u.onend(),40)},cancel(){},getVoices(){return []}}});
        Object.defineProperty(window,"SpeechSynthesisUtterance",{value:function(t){this.text=t}});
      },{teacher,fixture});
      await p.goto(url + "/" + (teacher ? "enseignants" : "labo-calcul") + "-test.html" + query);
      return p;
    }
    const t = await open("?role=teacher&teacher=1&pedago=1", true);
    await t.waitForFunction(()=>window.CalcTeacher&&CalcTeacher.modulesReady());
    await t.locator('[data-tab="reglages"]').evaluate(el=>el.click());
    /* depuis #594, l’accueil du Catalogue n’a plus de bloc de maths : le contenu d’une étape des échecs s’ouvre depuis sa fiche
       (module › étape › « Modifier le contenu de cette étape »), une fois le module Calcul chargé ; l’éditeur arrive sur cette étape */
    await t.locator('#pedaCatalogue [data-cat-module="echecs"]').click();
    await t.locator("#pedaCatalogue .cat-step",{hasText:"Je me repère sur l’échiquier"}).click();
    await t.locator('#pedaCatalogue [data-cat-math-step="echecs:reperage"]').click();
    A.equal(await t.locator("dialog[open]").count(),0,"téléphone : la fiche d’étape (fenêtre modale) ne reste pas ouverte derrière l’éditeur, sinon plus rien ne répond au doigt");
    A.equal(await t.getByRole("option",{name:"Se repérer sur l’échiquier"}).getAttribute("aria-selected"),"true","l’éditeur s’ouvre sur l’étape choisie dans le Catalogue");
    const area = t.getByRole("textbox",{name:"Situations d’échecs"});
    const save = t.getByRole("button",{name:"Enregistrer les situations"});
    const cases = ["A1","B2","D4","E5","H8"];
    await area.fill("A1\nC3"); await save.click();
    await t.getByText(/Ligne 2 :/).waitFor();
    await area.fill(cases.join("\n")); await save.click();
    await t.waitForFunction(()=>window.__auth.zooSettings.settings.calcItems?.["echecs:reperage"]?.chess?.length===5);
    const setting = await t.evaluate(()=>window.__auth.zooSettings.settings.calcItems);
    A.deepEqual(setting["echecs:reperage"].chess,cases);
    A.equal(await t.locator(".chess-content-preview .chess-square").count(),64);
    await t.evaluate(()=>window.ZooExercisePreview=(page,payload)=>{window.__previewChess={page,payload};});
    await t.getByRole("button",{name:"Essayer l’exercice"}).click();
    A.deepEqual(await t.evaluate(()=>window.__previewChess.payload.items.chess),cases);
    const p = await open("?parcourseleve=echecs&echecs=reperage", false, setting);
    await p.locator(".home-next").click();
    await p.getByRole("heading",{name:"Où se cache le lionceau ?"}).waitFor();
    await p.locator(".chess-coordinate").waitFor();
    const actual = await p.evaluate(()=>__R.list.map(q=>ZooChess.label(q.goal)));
    A.deepEqual(actual.sort(), cases.slice().sort());
    await t.getByRole("button",{name:/Revenir au contenu du Zoo/}).click();
    await t.waitForFunction(()=>!window.__auth.zooSettings.settings.calcItems?.["echecs:reperage"]);
    await t.getByRole("option",{name:"Placer les pièces"}).click();
    await area.fill("tour"); await save.click();
    await t.waitForFunction(()=>window.__auth.zooSettings.settings.calcItems?.["echecs:placement"]?.chess?.[0]==="tour");
    await t.getByRole("option",{name:"La tour"}).click();
    await area.fill("A1 x A4 ; B2"); await save.click();
    await t.waitForFunction(()=>window.__auth.zooSettings.settings.calcItems?.["echecs:tour"]?.chess?.[0]==="A1 x A4 ; B2");
    const more = await t.evaluate(()=>window.__auth.zooSettings.settings.calcItems);
    for(const level of ["placement","tour"]){
      const pupil = await open("?parcourseleve=echecs&echecs="+level,false,more);
      await pupil.locator(".home-next").click();
      await pupil.waitForFunction(()=>window.__R?.list?.length===5);
      const generated = await pupil.evaluate(()=>__R.list);
      A.equal(generated.length,5);
      if(level==="placement") A(generated.every(q=>q.sample==="tour"&&q.hints.join()==="0,7"));
      else {
        A(generated.every(q=>q.from===0&&q.goal===24&&q.occupied[24]==="cible"&&q.occupied[9]==="ami"));
        for(let i=0;i<5;i++){
          await pupil.getByRole("button",{name:/^A4, pièce à prendre/}).click();
          if(i<4) await pupil.waitForFunction(j=>window.__R.i===j,i+1);
        }
        await pupil.waitForFunction(()=>__lab.me.levels["echecs:tour"]?.ok===1);
      }
      A.deepEqual(pupil.errors,[]);await pupil.close();
    }
    A.deepEqual(t.errors,[]); A.deepEqual(p.errors,[]);
    console.log("OK échecs : édition, validation, aperçu, transmission élève, restauration ; règles des huit étapes.");
  } finally { if(browser) await browser.close(); srv.kill(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
