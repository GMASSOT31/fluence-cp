/* Grille des trois écritures, vrai écran élève sur serveur fictif.
   python3 tools/build_test_pages.py avant. */
const A = require("node:assert/strict"), { chromium } = require("playwright"), { spawn } = require("node:child_process"), { once } = require("node:events"), path = require("node:path");
const port=8891, url="http://127.0.0.1:"+port+"/";
(async()=>{
 const srv=spawn("python3",["-u","-m","http.server",port,"--bind","127.0.0.1","--directory",path.join(__dirname,"test-site")]);
 let b;
 try {
  await require("./serveur_essai").pret(srv, port); b=await chromium.launch(process.env.CHROMIUM ? {executablePath:process.env.CHROMIUM} : {});
  for(const w of [320,375,430,768,1024]){
  const p=await b.newPage({viewport:{width:w,height:820},hasTouch:true,reducedMotion:"reduce"}), errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  p.setDefaultTimeout(10000);
  await p.route("**/*",r=>r.request().url().startsWith(url)?r.continue():r.abort());
  await p.addInitScript(()=>{window.speechSynthesis=undefined;window.__gsDefaut=true;});
  await p.goto(url+"zoo-test.html?gs=1&sanscadeau=1");
  await p.locator("#home-body .home-hero .go-next").waitFor();
  await p.evaluate(()=>ZooGSCahierUI.start(__t.getSes().sid,"trois","prenom","prenom",{trois:{letters:["A"],writings:["cap","script","curs"]}}));
  const card=p.locator('#gs-body [data-gc="trois"]'), buttons=card.locator(".gs-let");
  await card.waitFor();
  A.equal(await card.getAttribute("data-letter"),"A");
  A.equal(await buttons.count(),9);
  const sizes=()=>buttons.evaluateAll(ns=>ns.map(n=>[n.getBoundingClientRect().width,n.getBoundingClientRect().height]));
  {
    const before=await sizes();
    A(before.every(x=>x[0]===before[0][0]&&x[1]===before[0][1]), "toutes les écritures ont la même case à "+w+" px : "+JSON.stringify(before));
    A(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
    await card.locator(".gs-let.w-script").first().evaluate(n=>n.click());
    A.deepEqual(await sizes(),before,"sélection : mêmes dimensions");
    await card.locator(".gs-let.w-script").first().evaluate(n=>n.click());
  }
  const targets=await p.evaluate(()=>ZooGSCahierUI.run.items[0].tiles.map((t,i)=>t.t?i:-1).filter(i=>i>=0));
  const before=await sizes();
  for(const i of targets) await buttons.nth(i).evaluate(n=>n.click());
  await card.locator("[data-gc-done]").click();
  A.match(await card.locator(".listen-msg").innerText(),/toutes les écritures/);
  A.deepEqual(await sizes(),before,"correction : mêmes dimensions");
  A.match(await card.locator(".gs-let.w-curs").first().evaluate(n=>getComputedStyle(n).fontFamily),/Marelle GS/);
  A.match(await card.locator(".gs-let.w-script").first().evaluate(n=>getComputedStyle(n).fontFamily),/Andika/);
  A.deepEqual(errors,[]);
  await p.close();
  }
  console.log("OK neuf cases identiques (320,375,430,768,1024), sélection et correction sans changement de dimensions ; polices préservées.");
 } finally { if(b)await b.close();srv.kill(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
