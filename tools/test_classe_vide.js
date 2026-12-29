/* Classe sans élève dans Ma classe : code, QR code et actions utiles dès la création.
   Navigateur et données fictives (faux serveur). Lancer python3 tools/build_test_pages.py avant. */
const A=require("node:assert/strict"), {chromium}=require("playwright"), {spawn}=require("node:child_process"), {once}=require("node:events"), path=require("node:path");
const port=8829,url="http://127.0.0.1:"+port+"/";
(async()=>{
 const srv=spawn("python3",["-u","-m","http.server",port,"--bind","127.0.0.1","--directory",path.join(__dirname,"test-site")]);
 let b;
 try{
  await require("./serveur_essai").pret(srv, port);b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
  for(const width of [375,768,1280]){
   const ctx=await b.newContext({viewport:{width,height:width===375?667:900},reducedMotion:"reduce",permissions:["clipboard-read","clipboard-write"]});
   const p=await ctx.newPage();p.setDefaultTimeout(7500);
   const errors=[],outside=[];p.on("pageerror",e=>errors.push(e.message));
   await p.route("**/*",r=>{const u=r.request().url();if(u.startsWith(url))return r.continue();const req=r.request(), preview=req.frame().url().includes("zoo-connecte.html?apercu=1");
     const readOnly=preview&&((req.method()==="GET"&&u.startsWith("https://fonts.googleapis.com/"))||
      (req.method()==="POST"&&u.endsWith("/rest/v1/rpc/get_voice_overrides")));
     if(!/jspdf/.test(u)&&!readOnly)outside.push(u);return r.abort();});
   await p.addInitScript(()=>{window.speechSynthesis=undefined;localStorage.setItem("sb-test-auth-token",JSON.stringify({access_token:"x"}));});
   await p.goto(url+"enseignants-test.html?teacher=1&role=teacher&vide=1");
   const board=p.locator("#pedaBoard");
   /* sans classe : l’invitation à créer la classe reste */
   await board.getByRole("button",{name:"📚 Créer ma classe et mes élèves"}).click();
   await p.locator("#className").fill("CP fictif");
   if(width!==768)await p.locator("#classModel").selectOption("lecture-cp");
   await p.locator("#classForm .actions button").click();
   await p.locator("#classCreated:not(.hidden)").waitFor();
   if(width!==768)await p.waitForFunction(()=>{const c=window.__auth.classes.find(c=>c.name==="CP fictif"),p=window.__auth.zooSettings?.settings?.paths;return c&&p&&p.classes&&p.classes[c.id]});
   const lecture=await p.evaluate(()=>{
     const c=window.__auth.classes.find(c=>c.name==="CP fictif"),p=window.__auth.zooSettings?.settings?.paths;
     return {newClass:ZooExo.pathFor(p,"nouvel-eleve",c.id),oldClass:ZooExo.pathFor(p,"eleve-existant","autre-classe"),habitual:ZooExo.PATH_ACTS};
   });
   A.deepEqual(lecture.newClass,width===768?lecture.habitual:["read","compr"],"la classe reçoit le modèle choisi");
   A.deepEqual(lecture.oldClass,lecture.habitual,"aucun changement hors de la nouvelle classe");
   if(width===1280){
    const missions=await p.evaluate(async()=>{
     const c=window.__auth.classes.find(c=>c.name==="CP fictif"), settings=window.__auth.zooSettings.settings;
     const f=document.createElement("iframe");f.hidden=true;
     const ready=new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(new Error("Le simulateur de mission n’a pas répondu")),7000);
      function receive(ev){
       if(ev.origin!==location.origin||ev.source!==f.contentWindow)return;
       if(ev.data?.zooExercisePreviewReady)f.contentWindow.postMessage({zooExercisePreview:{type:"sim",student:{id:"fictif",name:"Fictif",class_id:c.id},settings}},location.origin);
       if(ev.data?.zooSimReady){removeEventListener("message",receive);clearTimeout(timer);resolve();}
      }
      addEventListener("message",receive);
     });
     f.src="zoo-connecte.html?apercu=1";document.body.append(f);await ready;
     const z=f.contentWindow.ZooSim, first=z.state(), loop=z.loopOf(first.step);f.remove();
     return {first:first.kind,loop};
    });
    A.equal(missions.first,"read","la mission élève commence directement par le décodage");
    A.deepEqual(missions.loop,["read","compr"],"la mission élève utilise le parcours enregistré");
   }


   const code=await p.evaluate(()=>window.__auth.classes.find(c=>c.name==="CP fictif").access_code);
   await p.getByRole("button",{name:"🎯 Voir la classe : code et QR code"}).click();
   const card=board.locator(".pb-newclass");await card.waitFor();
   A.match(await card.locator("h3").innerText(),/La classe « CP fictif » est prête/);
   A.equal(await card.locator(".pb-nc-code").innerText(),code);
   const qr=card.locator("img.pb-nc-qr");
   A.equal(await qr.getAttribute("data-link"),"https://zoodelecture.fr/eleve.html?code="+encodeURIComponent(code));
   A(await qr.evaluate(i=>i.complete&&i.naturalWidth>50&&i.src.startsWith("data:image/")),"QR code dessiné sur place");
   A.equal(await board.locator(".pb-select").inputValue(),await p.evaluate(()=>window.__auth.classes.find(c=>c.name==="CP fictif").id));
   /* Copier le code : le presse-papiers reçoit exactement le code */
   const cp=card.getByRole("button",{name:"Copier le code de la classe"});await cp.click();
   await p.waitForFunction(b=>b.textContent==="✅ Code copié",await cp.elementHandle());
   A.equal(await p.evaluate(()=>navigator.clipboard.readText()),code);
   A(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),"pas de défilement de côté à "+width+" px");
   /* ⋯ Autres actions ouvre le panneau de la classe (code, renommer, changer le code…) */
   await card.getByRole("button",{name:"⋯ Autres actions"}).click();
   const panel=p.locator(".class-panel:not(.hidden)");await panel.waitFor();
   A.match(await panel.innerText(),new RegExp(code));
   await panel.getByRole("button",{name:"Fermer"}).click();
   /* voir la classe n’a rien écrit : toujours une seule classe, aucun élève */
   A.equal(await p.evaluate(()=>window.__auth.classes.filter(c=>c.teacher_id==="t1").length),1);
   A.equal(await p.evaluate(()=>window.__auth.students.filter(s=>s.teacher_id==="t1").length),0);
   /* Ajouter des élèves : formulaire d’ajout, classe déjà choisie */
   await card.getByRole("button",{name:"🧒 Ajouter des élèves"}).click();
   await p.locator("#nickname").waitFor();
   A.equal(await p.locator("#classSelect").inputValue(),await p.evaluate(()=>window.__auth.classes.find(c=>c.name==="CP fictif").id));
   A.deepEqual(errors,[]);A.deepEqual(outside,[]);await ctx.close();
  }
  /* classe avec élèves : pas de carte « classe prête », la liste habituelle */
  const q=await b.newPage({viewport:{width:375,height:667},reducedMotion:"reduce"});q.setDefaultTimeout(7500);
  await q.route("**/*",r=>r.request().url().startsWith(url)?r.continue():r.abort());
  await q.addInitScript(()=>{window.speechSynthesis=undefined;localStorage.setItem("sb-test-auth-token",JSON.stringify({access_token:"x"}));});
  await q.goto(url+"enseignants-test.html?teacher=1&role=teacher&pedago=1");
  await q.locator("#pedaBoard .pb-kid").first().waitFor();
  A.equal(await q.locator("#pedaBoard .pb-newclass").count(),0);await q.close();
  /* classe dont tous les élèves sont suspendus : la carte le dit (réactiver par « ⋯ ») */
  const r=await b.newPage({viewport:{width:1280,height:900},reducedMotion:"reduce"});r.setDefaultTimeout(7500);
  await r.route("**/*",x=>x.request().url().startsWith(url)?x.continue():x.abort());
  await r.addInitScript(()=>{window.speechSynthesis=undefined;localStorage.setItem("sb-test-auth-token",JSON.stringify({access_token:"x"}));});
  /* les deux élèves fictifs de la classe cpE sont suspendus dès le chargement du faux serveur */
  await r.addInitScript(()=>{let v;Object.defineProperty(window,"__auth",{configurable:true,get:()=>v,set:x=>{x.students.forEach(s=>{if(s.class_id==="c1")s.ghosted_at="2026-12-01T09:00:00Z";});v=x;}});});
  await r.goto(url+"enseignants-test.html?teacher=1&role=teacher");
  const c2=r.locator("#pedaBoard .pb-newclass");await c2.waitFor();
  A.match(await c2.innerText(),/aucun élève actif[\s\S]*2 élèves suspendus/);await r.close();
  console.log("OK classe vide : modèle Lecture CP appliqué à la nouvelle classe, mission élève de décodage, classe existante inchangée ; code, QR local et actions (375, 768, 1280 px).");
 }finally{if(b)await b.close();srv.kill();}
})().catch(e=>{console.error(e);process.exitCode=1;});
