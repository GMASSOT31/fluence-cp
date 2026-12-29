/* Tuiles « Apprendre du vocabulaire » et « Apprendre à faire des inférences » de Pédagogie : faux serveur et profils fictifs uniquement.
   Lancer python3 tools/build_test_pages.py avant, puis node tools/test_tuile_vocabulaire.js */
const A=require("node:assert/strict"),{chromium}=require("playwright"),{spawn}=require("node:child_process"),{once}=require("node:events"),path=require("node:path");
const port=8829,url="http://127.0.0.1:"+port+"/";
(async()=>{
 const srv=spawn("python3",["-u","-m","http.server",port,"--bind","127.0.0.1","--directory",path.join(__dirname,"test-site")]);
 let b;
 try{
  await require("./serveur_essai").pret(srv, port);b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
  async function open(query,width){
   const p=await b.newPage({viewport:{width,height:width===375?667:900},reducedMotion:"reduce"});p.setDefaultTimeout(7500);p.errors=[];
   p.on("pageerror",e=>p.errors.push(e.message));
   await p.route("**/*",r=>r.request().url().startsWith(url)?r.continue():r.abort());
   await p.addInitScript(()=>{window.speechSynthesis=undefined;localStorage.setItem("sb-test-auth-token",JSON.stringify({access_token:"x"}));});
   await p.goto(url+"enseignants-test.html"+query);return p;
  }
  const saved=p=>p.evaluate(()=>JSON.stringify(window.__auth.zooSettings||null));
  const noScroll=async(p,w)=>A(await p.evaluate(w=>document.documentElement.scrollWidth<=w+1,w),"pas de défilement horizontal à "+w+" px");
  async function goTile(p,id="vocab",panel="#readingDetached"){
   await p.locator('.teacher-nav [data-tab="reglages"]').click();
   if(await p.locator("#pedaHomeBtn").isVisible())await p.locator("#pedaHomeBtn").click();
   const tiles=p.locator("#pedaModules .zm-grid").first().locator("[data-module]");
   await tiles.first().waitFor({state:"attached"});   /* depuis #590 : tuiles montées mais cachées sous le Catalogue */
   A.deepEqual(await tiles.evaluateAll(n=>n.map(x=>x.dataset.module)),["lire","vocab","infer","ductus"],"tuiles à côté d’« Apprendre à lire »");
   A.match(await tiles.nth(1).textContent(),/Apprendre du vocabulaire/);
   A.match(await tiles.nth(2).textContent(),/Apprendre à faire des inférences/);
   /* chemin réel de l’enseignant : fiche « Comprendre » du Catalogue › « Régler « … » » */
   await p.locator('#pedaCatalogue [data-cat-module="comprendre"]').click();
   await p.locator("#pedaCatalogue [data-cat-legacy]").filter({hasText:"Régler « "+(id==="infer"?"Apprendre à faire des inférences":"Apprendre du vocabulaire")+" »"}).click();
   await p.locator(panel).waitFor({state:"visible"});
  }
  for(const w of [375,1280]){
   /* Enseignante : la tuile ouvre directement le corpus existant, sans rien enregistrer */
   const p=await open("?teacher=1&role=teacher&pedago=1&imagiers=1",w);
   await p.locator('.teacher-nav [data-tab="reglages"]').waitFor();await p.waitForTimeout(300);
   const before=await saved(p);
   await goTile(p);
   A.equal(await p.locator("#pedaWhere").innerText(),"🗂️ Apprendre du vocabulaire");
   A.equal(await p.locator("#pedaModules").isVisible(),false,"la grille des modules est remplacée par le corpus");
   const pick=p.getByLabel("Imagier",{exact:true});
   await p.waitForFunction(()=>document.querySelector('#readingDetached select[aria-label="Imagier"]').options.length>0);
   A(await pick.locator("option").count()>=1,"les imagiers du corpus sont listés");
   A.equal(await p.locator("#readingDetached").getByRole("button",{name:"Visualiser"}).isEnabled(),true);
   A.equal(await p.locator("#vocabImport").isVisible(),false,"l’import reste réservé à l’admin");
   A.equal(await p.locator("#vocabPathBtn").isVisible(),true);
   await noScroll(p,w);
   if(w===375)await p.screenshot({path:path.join(__dirname,"test-site","tuile-vocab-375.png")});
   /* Retour vers l’accueil des modules */
   await p.getByRole("button",{name:"← Pédagogie"}).click();
   await p.locator("#pedaCatalogue .cat-tile").first().waitFor();
   A.equal(await p.locator("#readingDetached").isVisible(),false);
   /* L’accès historique au corpus reste en place (Catalogue › Apprendre à lire › Contenu des exercices › Corpus de mots) */
   await p.locator('#pedaCatalogue [data-cat-module="lire"]').click();
   await p.locator("#pedaCatalogue [data-cat-legacy]").filter({hasText:"Contenu des exercices"}).click();
   await p.locator('#contenuTabs [data-sub-btn=decroches]').click();await p.locator("#readingDetached").waitFor({state:"visible"});
   /* L’ordre des imagiers garde le module existant (pas d’éditeur en double) */
   await p.locator("#vocabOrderBtn").click();
   await p.locator("#pedaModules").getByText("Ordonner les étapes").waitFor();
   A(await p.locator('#pedaModules [role="option"]').count()>=1,"les imagiers sont les étapes du module");
   /* Inférences : l’éditeur existant de J’infère s’ouvre directement */
   await p.locator("#pedaModules").getByRole("button",{name:"1 · Module"}).click();
   await goTile(p,"infer","#inferPanel");
   A.equal(await p.locator("#pedaWhere").innerText(),"🧠 Apprendre à faire des inférences");
   A.equal(await p.locator("#pedaModules").isVisible(),false);
   const total=await p.evaluate(()=>window.ZooInfer.ITEMS.length);
   A.equal(await p.locator("#inferList .inf-item").count(),total,"toutes les histoires et phrases existantes");
   A.equal(await p.locator("#inferShortcuts").isVisible(),true);
   await p.locator("#inferList .inf-item").nth(3).click();
   A.match(await p.locator("#inferMid h2").innerText(),new RegExp(" 4 sur "+total));
   await noScroll(p,w);
   if(w===375)await p.screenshot({path:path.join(__dirname,"test-site","tuile-infer-375.png")});
   await p.getByRole("button",{name:"← Pédagogie"}).click();
   await p.locator("#pedaCatalogue .cat-tile").first().waitFor();
   A.equal(await p.locator("#inferPanel").isVisible(),false);
   A.equal(await saved(p),before,"ouvrir et naviguer n’enregistre rien");
   A.deepEqual(p.errors,[]);await p.close();
  }
  /* Admin, deuxième classe choisie dans Ma classe : la classe est gardée jusqu’au parcours */
  const q=await open("?pedago=1&imagiers=1",375);
  const sel=q.locator(".pb-head select.pb-select");await sel.waitFor();
  const other=await sel.locator("option").evaluateAll(o=>o.map(x=>x.value).filter(v=>v!=="__create"));
  A(other.length>=2,"le profil admin voit plusieurs classes");
  const chosen=other[other.length-1];await sel.selectOption(chosen);
  await goTile(q);
  A.equal(await q.locator("#vocabImport").isVisible(),true,"l’admin garde l’import");
  await q.locator("#vocabPathBtn").click();
  await q.locator(".pb-head select.pb-select").waitFor();
  A.equal(await q.locator(".pb-head select.pb-select").inputValue(),chosen,"même classe qu’avant");
  await q.locator("#pathPanel").waitFor({state:"visible"});
  A.match(await q.locator("#pathPanel").innerText(),/Imagier|J’apprends des mots/);
  await noScroll(q,375);
  await goTile(q,"infer","#inferPanel");
  await q.locator("#inferPathBtn").click();
  await q.locator("#pathPanel").waitFor({state:"visible"});
  A.equal(await q.locator(".pb-head select.pb-select").inputValue(),chosen,"même classe depuis J’infère");
  A.match(await q.locator("#pathPanel").innerText(),/J’infère/);
  A.deepEqual(q.errors,[]);await q.close();
  console.log("OK tuiles vocabulaire et inférences : à côté d’« Apprendre à lire », corpus direct, retour, accès historique, ordre par le module, classe gardée, 375 et 1280 px, rien d’enregistré.");
 }finally{if(b)await b.close();srv.kill();}
})().catch(e=>{console.error(e);process.exitCode=1;});
