/* Le module ouvre sa liste sans sélectionner automatiquement une étape.
   Un raccourci de l’Index conserve en revanche sa destination explicite. */
const A=require("node:assert/strict"), {chromium}=require("playwright"), {spawn}=require("node:child_process"), {once}=require("node:events"), path=require("node:path");
const port=8893,url="http://127.0.0.1:"+port+"/";
(async()=>{
 const srv=spawn("python3",["-u","-m","http.server",port,"--bind","127.0.0.1","--directory",path.join(__dirname,"test-site")]); let b;
 try{
  await require("./serveur_essai").pret(srv, port); b=await chromium.launch(process.env.CHROMIUM ? {executablePath:process.env.CHROMIUM} : {});
  for(const width of [375,1280]){
   const p=await b.newPage({viewport:{width,height:820},reducedMotion:"reduce"}),errors=[];
   p.on("pageerror",e=>errors.push(e.message)); p.setDefaultTimeout(10000);
   await p.route("**/*",r=>r.request().url().startsWith(url)?r.continue():r.abort());
   await p.addInitScript(()=>localStorage.setItem("sb-test-auth-token",JSON.stringify({access_token:"x"})));
   await p.goto(url+"enseignants-test.html?teacher=1&role=teacher&pedago=1&gs=1");
   await p.locator('.teacher-nav [data-tab="reglages"]').click();
   const cat=p.locator("#pedaCatalogue"),ids=await cat.locator(".cat-tile").evaluateAll(ns=>ns.map(n=>n.dataset.catModule));
   const snapshot=()=>p.evaluate(()=>JSON.stringify(window.__auth.zooSettings));
   const before=await snapshot();
   for(const id of ids){
    await cat.locator('[data-cat-module="'+id+'"]').click();
    A.equal(await cat.locator(".cat-step[aria-expanded=true]").count(),0,id+" : aucune sélection au départ");
    A.equal(await cat.locator(".cat-step[aria-current=true]").count(),0,id+" : aucune sélection au départ");
    A.equal(await cat.locator(".cat-act,[data-cat-etape],.cat-step-sheet[open]").count(),0,id+" : aucune activité déployée");
    await cat.locator(".cat-step").first().click();
    A.equal(await cat.locator(".cat-step[aria-expanded=true]").count(),1,id+" : étape ouverte au clic");
    A.notEqual(await cat.locator("#catStepHeading").textContent(),"Choisis une étape",id+" : fiche affichée");
    if(id!=="fractions") A.ok(await cat.locator(".cat-step-detail .cat-act,[data-cat-etape]").count()>0,id+" : activités affichées");
    if(await cat.locator("dialog.cat-step-sheet[open]").count()) await cat.locator("dialog.cat-step-sheet button").first().click();
    await cat.getByRole("button",{name:"← Retour"}).click();
   }
   await cat.getByRole("button",{name:"Index des activités"}).click();
   await cat.getByLabel("Rechercher une activité").fill("Je décompose un nombre");
   await cat.locator(".cat-row [data-cat-ix-help]").first().click();
   await cat.locator(".cat-row [data-cat-go=nombres]").click();
   A.equal(await cat.locator(".cat-step[aria-expanded=true]").count(),1,"raccourci : l’étape ciblée est ouverte");
   A.match(await cat.locator(".cat-step-detail").innerText(),/Je décompose un nombre/);
   A.equal(await snapshot(),before,"consultation seule : réglages inchangés");
   A.deepEqual(errors,[]);
   console.log("OK "+ids.length+" modules : aucune étape ouverte sans clic ; accès Index conservé, "+width+" px");
   await p.close();
  }
 }finally{if(b)await b.close();srv.kill();}
})().catch(e=>{console.error(e);process.exitCode=1;});
