/* Comptes et voix fictifs uniquement. Construire tools/test-site avant le test. */
const A = require("node:assert/strict");
const E = require("../calcul/engine"), C = require("../calcul/echecs");
const { chromium } = require("playwright"), { spawn } = require("node:child_process");
const { once } = require("node:events"), path = require("node:path");
const port = 8831, url = "http://127.0.0.1:" + port, title = "Fais traverser ton pion !";
const legacy=E.chessClean().filter(id=>id!=="traversee");
A.equal(E.chessClean()[1],"traversee");
A.equal(E.chessClean(legacy)[1],"traversee");
A(!E.chessClean(legacy,true).includes("traversee"));
A.deepEqual(E.chessClean(["tour"]),["tour"]);
A.deepEqual(E.XLEVELS.echecs.slice(0,3).map(x=>x.id), ["reperage","traversee","placement"]);
A.deepEqual(E.chessClean(["reperage","traversee"]),["reperage","traversee"]);
const lines = ["A3 -> A4","A4 | C4","D4 x E5","G6 >> G8"];
A.equal(C.custom("traversee","A2 -> A4"),null);
A.equal(C.custom("traversee","A4 x A5"),null);
A.equal(C.custom("traversee","A4 | A4"),null);
const list = C.round("traversee",{chess:lines});
A.deepEqual(list.map(q=>q.from),[16,24,27,16,46]);
A.equal(list[1].pickPawn,26); A.equal(list[1].goal,34); A.equal(list[1].occupied[32],"cible");
A.equal(list[2].occupied[36],"cible"); A.equal(list[4].steps,2); A.equal(list[4].goal,62);
(async()=>{
  const server=spawn("python3",["-u","-m","http.server",port,"--bind","127.0.0.1","--directory",path.join(__dirname,"test-site")]);
  let browser;
  try {
    await require("./serveur_essai").pret(server, port);
    browser=await chromium.launch(process.env.CHROMIUM ? {executablePath:process.env.CHROMIUM} : {});
    async function open(query,width,teacher,settings){
      const p=await browser.newPage({viewport:{width,height:width===375?667:768},colorScheme:"dark",reducedMotion:"reduce"});
      p.setDefaultTimeout(22000); p.errors=[];p.on("pageerror",e=>p.errors.push(e.message));
      await p.route("**/*",r=>r.request().url().startsWith(url+"/")?r.continue():r.abort());
      await p.addInitScript(({teacher,settings})=>{
        window.__chessContentFixture=settings;window.spoken=[];
        if(teacher){localStorage.setItem("zoo_matiere","calcul");localStorage.setItem("sb-test-auth-token",JSON.stringify({access_token:"x"}));}
        Object.defineProperty(window,"speechSynthesis",{value:{speak(u){window.spoken.push(u.text);setTimeout(()=>u.onend&&u.onend(),100)},cancel(){},getVoices(){return []}}});
        Object.defineProperty(window,"SpeechSynthesisUtterance",{value:function(t){this.text=t}});
      },{teacher,settings});
      await p.goto(url+"/"+(teacher?"enseignants":"labo-calcul")+"-test.html"+query);
      return p;
    }
    const t=await open("?role=teacher&teacher=1&pedago=1",375,true);
    await t.waitForFunction(()=>window.CalcTeacher&&CalcTeacher.modulesReady());
    await t.locator('[data-tab="reglages"]').evaluate(el=>el.click());
    /* depuis #594, l’accueil du Catalogue n’a plus de bloc de maths : le contenu d’une étape des échecs s’ouvre depuis sa fiche
       (module › étape › « Modifier le contenu de cette étape »), une fois le module Calcul chargé ; l’éditeur arrive sur cette étape */
    await t.locator('#pedaCatalogue [data-cat-module="echecs"]').click();
    await t.locator("#pedaCatalogue .cat-step",{hasText:"Je relève les défis du pion"}).click();
    await t.locator('#pedaCatalogue [data-cat-math-step="echecs:traversee"]').click();
    A.equal(await t.locator("dialog[open]").count(),0,"téléphone : la fiche d’étape (fenêtre modale) ne reste pas ouverte derrière l’éditeur, sinon plus rien ne répond au doigt");
    A.equal(await t.getByRole("option",{name:title}).getAttribute("aria-selected"),"true","l’éditeur s’ouvre sur l’étape choisie dans le Catalogue");
    const area=t.getByRole("textbox",{name:"Situations d’échecs"});
    await area.fill("A2 -> A4"); await t.getByRole("button",{name:"Enregistrer les situations"}).click();
    await t.getByText(/Ligne 1 :/).waitFor();
    await area.fill(lines.join("\n")); await t.getByRole("button",{name:"Enregistrer les situations"}).click();
    await t.waitForFunction(()=>window.__auth.zooSettings.settings.calcItems?.["echecs:traversee"]?.chess?.length===4);
    const settings=await t.evaluate(()=>window.__auth.zooSettings.settings.calcItems);
    await t.getByRole("button",{name:/Revenir au contenu du Zoo/}).click();
    await t.waitForFunction(()=>!window.__auth.zooSettings.settings.calcItems?.["echecs:traversee"]);
    await t.locator('.teacher-nav [data-tab="pedagogie"]').evaluate(e=>e.click());
    await t.getByText("Pilotage du parcours MATH",{exact:false}).first().click();
    await t.locator("[data-add=echecs]").click();
    await t.getByRole("button",{name:"Voir les exercices de « J’apprends les échecs »"}).click();
    const step=t.getByRole("checkbox",{name:title});
    A.equal(await step.isChecked(),true);
    await step.uncheck();
    await t.waitForFunction(()=>Object.values(window.__auth.zooSettings.settings.calcPaths?.classes||{}).some(e=>e.chessV===2&&!e.chess.includes("traversee")));
    await step.check();
    await t.waitForFunction(()=>Object.values(window.__auth.zooSettings.settings.calcPaths?.classes||{}).some(e=>e.chess?.slice(0,3).join(",")==="reperage,traversee,placement"));
    A.deepEqual(t.errors,[]);
    await t.close();
    async function play(query,width,home,given){
      const p=await open(query,width,false,settings);
      if(home)await p.locator(".home-welcome .go-next").click();
      await p.locator(".home-next").filter({hasText:title}).click();
      const model=p.locator(".chess-model");
      await model.locator(".chess-square").first().waitFor();
      A.equal(await model.locator(".chess-axis").count(),16);
      await model.locator(".chess-correct").first().waitFor();
      await p.waitForFunction(()=>window.__R?.list?.length===5);
      A.equal(await p.evaluate(()=>window.__R.lv),"traversee");
      A.deepEqual(await p.evaluate(()=>window.__R.list.map(q=>q.from)),list.map(q=>q.from));
      A(await p.evaluate(()=>window.spoken.some(t=>t.includes("bataille de pions")) && window.spoken.some(t=>t.includes("diagonale"))));
      const square=s=>p.locator(".chess-square[aria-label^='"+C.label(s)+"']");
      for(let i=0;i<5;i++){
        const q=list[i];
        if(i===1){await square(q.from).click();await p.locator(".chess-hint").waitFor();A.equal(await p.evaluate(()=>window.__R.i),1);}
        await square(q.hints[0]).click();
        if(q.steps===2){A.equal(await p.evaluate(()=>window.__R.i),4);await square(q.goal).click();}
        await p.locator(".chess-correct").waitFor();
        await p.locator(".chess-correct").evaluate(e=>e.click());
        A.equal(await p.evaluate(()=>window.__R.res.length),i+1);
        if(i<4) await p.waitForFunction(j=>window.__R.i===j,i+1);
      }
      A.equal(await p.getByRole("button",{name:"Question suivante"}).count(),0);
      await p.waitForFunction(home=>(home?window.__lab.practice:window.__lab.me)?.levels["echecs:traversee"]?.ok===1,home);
      if(given) A(await p.evaluate(()=>window.__lab.assignments.s1.done));
      await p.locator(".evo .go-next").click();
      if(home){
        await p.getByText(/Bel entraînement à la maison/).waitFor();
        A.equal(await p.getByRole("button",{name:"Tourner la roue"}).count(),0);
        A.equal(await p.evaluate(()=>window.__lab.pending),0);
      }else await p.getByRole("button",{name:"Tourner la roue"}).waitFor();
      A.deepEqual(p.errors,[]);await p.close();
    }
    await Promise.all([play("?parcourseleve=echecs&echecs=traversee",375,false,false),
      play("?traverseeDonnee=1",1024,false,true),play("?parcourseleve=echecs&echecs=traversee&maison=1",375,true,false)]);
    console.log("OK traversée : opt-in, contenu éditable, voix et exemple automatiques, déplacement, blocage, prise, deux coups, roue, Maison et exercice donné.");
  }finally{if(browser)await browser.close();server.kill();}
})().catch(err=>{console.error(err);process.exitCode=1;});
