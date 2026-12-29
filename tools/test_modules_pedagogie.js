/* Navigateur et profils fictifs. Lancer python3 tools/build_test_pages.py avant. */
const A=require("node:assert/strict"), {chromium}=require("playwright"), {spawn}=require("node:child_process"), {once}=require("node:events"), path=require("node:path");
const D=require("../gs-data").ZooGSData, G=D.config(null);
const G2=D.config({lecture:{...G,byGroup:{[G.groups[0]]:["script","cap"]}}});
A.equal(D.path(G2,"",null)[0].comp,"script");
A.equal(D.path(G2,"",null,["capscript"])[0].comp,"capscript");
const port=8827,url="http://127.0.0.1:"+port+"/";
(async()=>{
 const srv=spawn("python3",["-u","-m","http.server",port,"--bind","127.0.0.1","--directory",path.join(__dirname,"test-site")]);
 let b;
 try{
  await require("./serveur_essai").pret(srv, port);b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
  async function page(filename,query,width,fixture){
   const p=await b.newPage({viewport:{width,height:width===375?667:900},reducedMotion:"reduce"});p.setDefaultTimeout(7500);p.errors=[];
   p.on("pageerror",e=>p.errors.push(e.message));
   await p.route("**/*",r=>r.request().url().startsWith(url)?r.continue():r.abort());
   await p.addInitScript(f=>{window.__moduleSoundFixture=f;window.__moduleFreshFixture=true;window.speechSynthesis=undefined;localStorage.setItem("sb-test-auth-token",JSON.stringify({access_token:"x"}));},fixture);
   await p.goto(url+filename+"-test.html"+query);return p;
  }
  async function open(w){
   const p=await page("enseignants","?teacher=1&role=teacher&pedago=1",w);
   await p.locator('.teacher-nav [data-tab="reglages"]').click();
   await p.locator('#pedaModules [data-module=echecs]').waitFor({state:"attached"});return p;
  }
  /* Depuis #590, le Catalogue est l’entrée unique : les tuiles d’accueil des modules sont cachées, chaque module s’ouvre
     par sa fiche du Catalogue › « Régler « … » » (le chemin réel de l’enseignant). */
  const CAT={lire:"lire",echecs:"echecs",addition:"addition",resous:"problemes"};
  async function viaCat(p,id){
   await p.locator('.teacher-nav [data-tab="reglages"]').click();
   await p.locator('#pedaCatalogue [data-cat-module="'+CAT[id]+'"]').click();
   await p.locator("#pedaCatalogue [data-cat-legacy^='Régler']").first().click();
   await p.locator("#pedaModules").getByRole("button",{name:"1 · Module",exact:true}).waitFor();
  }
  const p=await open(375), pane=p.locator("#pedaModules");
  const button=n=>pane.getByRole("button",{name:n,exact:true});
  const mod=id=>viaCat(p,id);
  const compose=()=>button("Voir les activités de cette étape →").click();
  A.equal(await pane.locator("[data-module]").count(),10);   /* 10 modules depuis la tuile « Multiplication » (CE1, 16/12/2026) */
  A.equal(await pane.locator("[data-module=mult]").count(),1);
  A(await p.evaluate(()=>document.documentElement.scrollWidth <= 375+1));
  await mod("lire");await compose();
  const sound=await pane.locator('[role="option"][aria-selected=true]').getAttribute("data-id");
  const remove=button("Retirer J’entends"); await remove.click();
  await p.waitForFunction(id=>window.__auth.zooSettings.settings.paths?.moduleBySound?.[id]?.[0]==="listen",sound);
  await button("Un pas").click();A.match(await pane.locator(".zm-mission").innerText(),/Ma mission · J’écoute/);
  A.equal(await pane.locator(".zm-cub svg").count(),1);
  const reading=await p.evaluate(()=>window.__auth.zooSettings.settings.paths);
  const pupil=await page("zoo","",375,reading);
  await pupil.locator("#home-body .home-hero").getByRole("button",{name:/J’écoute le son/i}).waitFor();
  A.deepEqual(pupil.errors,[]);await pupil.close();
  const explicit=await page("zoo","?parcourseleve=read",375,reading);
  await explicit.locator("#home-body .home-hero").getByRole("button",{name:/Je lis le son/i}).waitFor();
  A.deepEqual(explicit.errors,[]);await explicit.close();
  await mod("lire"); await button("GS").click(); await compose();
  await button("Retirer Les lettres capitales").click();
  await p.waitForFunction(()=>Object.values(window.__auth.zooSettings.settings.gs?.lecture?.byGroup||{}).some(v=>!v.includes("cap")));
  await mod("echecs");
  const cls=pane.getByLabel("Classe du module d’échecs");await cls.selectOption({index:1});
  await button("Ajouter le module au parcours de cette classe").click();
  await p.waitForFunction(()=>Object.values(window.__auth.zooSettings.settings.calcPaths?.classes||{}).some(e=>e.chess?.[1]==="traversee"));
  await compose();await button("Un pas").click();
  A.match(await pane.locator(".zm-mission").innerText(),/Se repérer sur l’échiquier/);
  await button("Un pas").click();A.match(await pane.locator(".zm-mission").innerText(),/Fais traverser ton pion/);
  await mod("addition");await pane.getByRole("option").nth(1).click();await compose();
  await pane.locator(".zm-box:not(.tint)").getByText(/^Addition · /).first().waitFor();
  const eligible=pane.locator('.zm-box:not(.tint) .zm-row').filter({hasText:/^Addition · /}).filter({has:p.getByRole("button",{name:/^Retirer Addition/})}).first();
  A.equal(await eligible.count(),1);if(await eligible.count()){const id=await eligible.getAttribute("data-act");await eligible.getByRole("button",{name:/^Retirer Addition/}).click();await pane.getByText("Sélection enregistrée.").waitFor();A(await p.evaluate(id=>!window.__lab.settings.levels.addition.includes(id),id));}
  A.deepEqual(p.errors,[]);await p.close();
  const q=await open(1280);await viaCat(q,"resous");await q.locator("#pedaModules").getByRole("button",{name:"Voir les activités de cette étape →"}).click();
  await q.locator("#pedaModules").getByRole("button",{name:"Essayer",exact:true}).waitFor();
  A(await q.evaluate(()=>document.documentElement.scrollWidth<=1281));A.deepEqual(q.errors,[]);await q.close();
  console.log("OK modules : 10 tuiles, rails, progression, vrais réglages français GS/CP, priorité classe/élève, maths et échecs, aperçu lionceau sans écriture.");
 }finally{if(b)await b.close();srv.kill();}
})().catch(e=>{console.error(e);process.exitCode=1;});
