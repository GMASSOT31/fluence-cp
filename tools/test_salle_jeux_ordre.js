/* Salle de jeux : les favoris sont les deux premières tuiles dans la vraie démo.
   python3 tools/build_test_pages.py avant. Aucun compte réel. */
const A=require("node:assert/strict"), {chromium}=require("playwright"), {spawn}=require("node:child_process"), {once}=require("node:events"), path=require("node:path");
const port=8895,url="http://127.0.0.1:"+port+"/";
(async()=>{
 const srv=spawn("python3",["-u","-m","http.server",port,"--bind","127.0.0.1","--directory",path.join(__dirname,"test-site")]); let b;
 try{
  await require("./serveur_essai").pret(srv, port); b=await chromium.launch(process.env.CHROMIUM ? {executablePath:process.env.CHROMIUM} : {});
  for(const width of [375,1280]){
   const p=await b.newPage({viewport:{width,height:820},hasTouch:width===375,reducedMotion:"reduce"}),errors=[];
   p.on("pageerror",e=>errors.push(e.message)); p.setDefaultTimeout(15000);
   await p.route("**/*",r=>r.request().url().startsWith(url)?r.continue():r.abort());
   await p.goto(url+"zoo-connecte.html?demo=1&new=1&tour=short");
   await p.waitForFunction(()=>window.zooTour&&window.zooDemoApp&&document.querySelector(".home-hero"));
   await p.evaluate(()=>{zooTour.stop();zooDemoApp.goTo("jeux")});
   const tiles=p.locator(".gallery-grid .arcade-tile");
   await tiles.first().waitFor();
   const items=await tiles.evaluateAll(ns=>ns.map(n=>({id:n.dataset.game,left:n.getBoundingClientRect().left,top:n.getBoundingClientRect().top})));
   A.deepEqual(items.map(x=>x.id),["flap","memory","safari","tiles","tiles_e","snake","order","simon","stack","explo"]);
   A(items[0].top===items[1].top&&items[0].left<items[1].left,"les deux favoris côte à côte");
   A(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
   A.deepEqual(errors,[]);
   console.log("OK galerie démo : Oiseau puis Memory côte à côte à "+width+" px");
   await p.close();
  }
 }finally{if(b)await b.close();srv.kill();}
})().catch(e=>{console.error(e);process.exitCode=1;});
