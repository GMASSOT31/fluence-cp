/* Zoo de Calcul, élève fictif (faux serveur tools/fake-labo.js) :
   1. récompenses coupées : les pièces d’une série ne sont jamais annoncées comme un « Cadeau » ; un vrai cadeau du maître(sse) reste annoncé ;
   2. échecs : après une erreur, seule l’aide est entourée (la case touchée ne garde pas de contour) ; le repère du clavier reste.
   Usage : python3 tools/build_test_pages.py && node tools/test_calcul_cadeau_contour.js */
const A=require("node:assert/strict"), {chromium}=require("playwright"), {spawn}=require("node:child_process"), {once}=require("node:events"), path=require("node:path");
const port=8831, base="http://127.0.0.1:"+port+"/", sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function play(p){
 for(let k=0;k<80;k++){
  const st=await p.evaluate(()=>{const R=window.__R,bs=[].slice.call(document.querySelectorAll("#view .choice"));if(!bs.length||!R||!R.qs[R.i])return "fin";
   const a=String(R.qs[R.i].answer),g=bs.filter(x=>x.textContent===a&&!x.disabled)[0];if(g){g.click();return "juste";}return "attente";});
  await sleep(st==="fin"?250:90);
  if(st==="fin"&&k>3&&!(await p.evaluate(()=>/Je range ton résultat/.test(document.getElementById("view").innerText))))break;
 }
 await sleep(500);
 for(let k=0;k<6;k++){const done=await p.evaluate(()=>{const b=document.querySelector(".evo .evo-acts .go-next")||document.querySelector(".evo .evo-stage");if(b){b.click();return false;}return true;});await sleep(350);if(done)break;}
}
(async()=>{
 const srv=spawn("python3",["-u","-m","http.server",port,"--bind","127.0.0.1","--directory",path.join(__dirname,"test-site")]);
 let b;
 try{
  await once(srv.stdout,"data");b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
  async function open(query,opts){
   const ctx=await b.newContext(Object.assign({viewport:{width:768,height:900},reducedMotion:"reduce"},opts||{})),p=await ctx.newPage();p.setDefaultTimeout(20000);p.errors=[];
   p.on("pageerror",e=>p.errors.push(e.message));
   await p.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await p.addInitScript(()=>{window.__gifts=[];window.spoken=[];
    Object.defineProperty(window,"speechSynthesis",{value:{getVoices:()=>[],speaking:false,pending:false,cancel(){},speak(u){spoken.push(u.text);setTimeout(()=>{if(u.onend)u.onend();},60);}}});
    Object.defineProperty(window,"SpeechSynthesisUtterance",{value:function(t){this.text=t;}});
    document.addEventListener("DOMContentLoaded",()=>new MutationObserver(m=>m.forEach(x=>x.addedNodes.forEach(n=>{if(n.id==="gift-banner")window.__gifts.push(n.innerText);}))).observe(document.body,{childList:true}));});
   await p.goto(base+"labo-calcul-test.html"+query);await p.locator("#view .home-next").waitFor();return p;
  }
  const nextScreen=async p=>{await p.evaluate(()=>{Date.now=(o=>()=>o()+11000)(Date.now);});await p.evaluate(()=>{(document.querySelector('[data-go="home"]')||document.querySelector('[data-go="progres"]')).click();});await sleep(900);};
  /* 1a. récompenses coupées : série réussie, écran suivant → aucun « Cadeau », les pièces sont rangées sans annonce */
  let p=await open("?sansrecompense=1");
  A(await p.evaluate(()=>document.body.classList.contains("no-reward")));
  await p.click("#view .home-next");await sleep(500);await play(p);
  await nextScreen(p);
  A.deepEqual(await p.evaluate(()=>window.__gifts),[],"récompenses coupées : pas de faux cadeau après une série");
  A.equal(await p.evaluate(()=>window.__lab.pending),0,"les pièces de la série ne restent pas en attente");
  A.equal(await p.evaluate(()=>window.__lab.realWallet.coins),15,"pièces comptées par le serveur comme avant (13 + 2)");
  A(!(await p.locator("#top-coins").isVisible()),"pièces toujours cachées");
  /* 1b. vrai cadeau du maître(sse), récompenses coupées : toujours annoncé */
  await p.evaluate(()=>{window.__lab.pending+=10;});await nextScreen(p);
  const gifts=await p.evaluate(()=>window.__gifts);A.equal(gifts.length,1);A.match(gifts[0],/\+10 pièces d’or/);
  A.deepEqual(p.errors,[]);await p.context().close();
  /* 1c. récompenses actives : inchangé (pièces reprises tout de suite, pas de cadeau) */
  p=await open("");await p.click("#view .home-next");await sleep(500);await play(p);await nextScreen(p);
  A.deepEqual(await p.evaluate(()=>window.__gifts),[]);A.equal(await p.evaluate(()=>window.__lab.realWallet.coins+window.__lab.pending),15);
  A.deepEqual(p.errors,[]);await p.context().close();
  /* 1d. à la maison : rien n’est réclamé */
  p=await open("?maison=1");if(await p.locator(".home-welcome .go-next").count())await p.click(".home-welcome .go-next");
  await p.click("#view .home-next");await sleep(500);await play(p);await nextScreen(p);
  A.deepEqual(await p.evaluate(()=>window.__gifts),[]);A.equal(await p.evaluate(()=>window.__lab.realWallet.coins),13,"maison : portefeuille intact");
  await p.context().close();

  /* 2. échecs : erreur au toucher puis à la souris, sur plusieurs étapes et largeurs */
  const ringed=p=>p.evaluate(()=>[].slice.call(document.querySelectorAll("button.chess-square")).filter(b=>{const c=getComputedStyle(b);return c.outlineStyle!=="none"&&parseFloat(c.outlineWidth)>0||c.boxShadow!=="none";}).map(b=>b.getAttribute("aria-label").split(",")[0]).sort());
  const name=n=>"ABCDEFGH"[n%8]+(1+Math.floor(n/8));
  for(const [level,width,touch] of [["tour",375,true],["pion",768,true],["placement",768,true],["cavalier",1280,false]]){
   p=await open("?parcourseleve=echecs&echecs="+level,{viewport:{width,height:width===375?667:900},hasTouch:touch});
   await p.click("#view .home-next");
   await p.waitForFunction(()=>window.__R&&window.__R.list&&window.__R.list.length===5,null,{timeout:60000});
   await p.locator("button.chess-square").first().waitFor();await sleep(300);
   const q=await p.evaluate(()=>{const q=window.__R.qs[window.__R.i];return {hints:q.hints,from:q.from,goal:q.goal,occ:Object.keys(q.occupied||{}).map(Number)};});
   let wrong=63;while(q.hints.includes(wrong)||wrong===q.from||wrong===q.goal||q.occ.includes(wrong))wrong--;
   const sq=p.locator("button.chess-square[aria-label^='"+name(wrong)+"']");
   A.deepEqual(await ringed(p),[],level+" : aucune case entourée avant l’erreur");
   if(touch)await sq.tap();else await sq.click();
   await p.locator(".chess-hint").first().waitFor();
   A.match(await p.locator(".chess-feedback").innerText(),/entouré/);
   A.deepEqual(await ringed(p),q.hints.map(name).sort(),level+" "+width+" px : seules les cases de l’aide sont entourées");
   A.equal(await p.evaluate(()=>window.__R.i),0,"l’élève réessaie sur le même plateau");
   /* clavier : le repère de navigation existe toujours, en pointillés */
   await p.keyboard.press("Tab");
   const focus=await p.evaluate(()=>{const e=document.activeElement,c=getComputedStyle(e);return e.matches("button.chess-square")?c.outlineStyle+" "+c.outlineWidth:"";});
   if(focus)A.equal(focus,"dashed 3px");
   A.deepEqual(p.errors,[]);await p.context().close();
  }
  console.log("OK Calcul : pas de faux cadeau quand les récompenses sont coupées (vrai cadeau gardé, maison intacte) ; échecs : après une erreur, seule l’aide est entourée (375, 768, 1280 px).");
 }finally{if(b)await b.close();srv.kill();}
})().catch(e=>{console.error(e);process.exitCode=1;});
