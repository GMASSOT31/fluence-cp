/* Recette de « Je trace la lettre » (Ductus) : faux serveurs et profils fictifs uniquement, par les écrans que l’élève et l’enseignant utilisent.
   Lancer python3 tools/build_test_pages.py avant, puis node tools/test_ductus.js */
const A=require("node:assert/strict"),{chromium}=require("playwright"),{spawn}=require("node:child_process"),{once}=require("node:events"),path=require("node:path");
const port=8831,url="http://127.0.0.1:"+port+"/",SHOT=path.join(__dirname,"test-site");
const log=t=>console.log("OK   "+t);
(async()=>{
 const srv=spawn("python3",["-u","-m","http.server",port,"--bind","127.0.0.1","--directory",SHOT]);
 let b;
 try{
  await require("./serveur_essai").pret(srv, port);b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
  /* ---------- Zoo élève ---------- */
  async function zoo(query,o={}){
   const ctx=await b.newContext({viewport:o.phone?{width:375,height:667}:{width:1280,height:800},hasTouch:!!o.phone,isMobile:!!o.phone,reducedMotion:o.anim?"no-preference":"reduce"});
   const p=await ctx.newPage();p.setDefaultTimeout(15000);p.errors=[];p.on("pageerror",e=>p.errors.push(e.message));
   await p.route("**/*",r=>r.request().url().startsWith(url)?r.continue():r.abort());
   await p.addInitScript(()=>{window.__said=[];try{const S=window.speechSynthesis;if(S){const sp=S.speak.bind(S);S.speak=u=>{window.__said.push(u.text);return sp(u)}}}catch(e){}});
   await p.goto(url+"zoo-test.html?sanscadeau=1"+query);await p.waitForSelector(".home-hero .home-next");
   return p;
  }
  const ms=p=>p.evaluate(()=>{const t=window.__t,sid=t.ses.sid,m=t.mission(sid),b=t.missionBase(sid);return{kind:m.kind,sound:m.sound&&m.sound.id,steps:m.steps.map(x=>x.k+":"+x.st),base:b.kind,baseSound:b.sound&&b.sound.id,btn:((document.querySelector(".home-hero .home-next")||{}).textContent||"").replace(/\u00a0/g," ")}});
  const prog=p=>p.evaluate(()=>{const t=window.__t,sid=t.ses.sid,d=t.getData();return{du:JSON.parse(JSON.stringify(t.ductusMine(sid))),coins:t.coins(sid),wheels:t.pendingWheels(sid).length,results:d.results.filter(r=>r.sid===sid).length,remed:JSON.parse(JSON.stringify(d.remed[sid]||{})),listen:JSON.stringify(d.listen[sid]||{}),saved:JSON.stringify(window.__srv.me.progress.ductus||null),raw:JSON.stringify(window.__srv.me.progress)}});
  const geom=p=>p.evaluate(()=>{const g=window.ZooDuctus.last.geom();return g});
  const title=p=>p.locator(".du-card .dc-q").innerText();
  const fb=p=>p.locator(".du-card .dc-fb").innerText();
  const waitTrace=p=>p.waitForFunction(()=>{const q=document.querySelector(".du-card .dc-q");return q&&/À toi|Encore une fois/.test(q.textContent)&&window.ZooDuctus.last&&!window.ZooDuctus.last.geom().done},null,{timeout:30000});
  /* le geste : souris, ou doigt (événements tactiles du navigateur) */
  async function stroke(p,pts,touch,every=2){
   const list=pts.filter((_,i)=>i%every===0||i===pts.length-1);
   if(touch){
    const c=await p.context().newCDPSession(p),tp=q=>[{x:Math.round(q[0]),y:Math.round(q[1]),id:1}];
    await c.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:tp(list[0])});
    for(const q of list.slice(1))await c.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:tp(q)});
    await c.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});await c.detach();await p.waitForTimeout(120);
   }else{
    await p.mouse.move(list[0][0],list[0][1]);await p.mouse.down();
    for(const q of list.slice(1))await p.mouse.move(q[0],q[1]);
    await p.mouse.up();
   }
  }
  async function tap(p,q,touch){if(touch)await p.touchscreen.tap(q[0],q[1]);else await p.mouse.click(q[0],q[1])}
  /* trace correctement la lettre affichée (tous les traits dans l’ordre, puis le point) */
  async function traceLetter(p,touch){
   await waitTrace(p);await p.locator(".du-canvas").scrollIntoViewIfNeeded();
   let g=await geom(p);
   for(let i=g.stroke;i<g.strokes.length;i++){await stroke(p,g.strokes[i],touch);g=await geom(p)}
   if(g.point&&!g.done)await tap(p,g.point,touch);
   await p.waitForFunction(()=>window.ZooDuctus.last.geom().done);
  }
  async function traceSeries(p,letters,touch){
   for(const ch of letters)for(let k=0;k<2;k++){
    await waitTrace(p);A.equal(await title(p),k?"✍️ Encore une fois":"✍️ À toi !","tracé "+(k+1)+" de « "+ch+" »");
    await traceLetter(p,touch);
    await p.waitForFunction(()=>/✅/.test(document.querySelector(".du-card .dc-fb")?.textContent||"")||!document.querySelector(".du-card"));
   }
   await p.locator("#ductus-body h2",{hasText:"Bravo"}).waitFor({state:"attached"});
  }
  const go=p=>p.locator(".home-hero .home-next").click({force:true});

  /* 1. Étape voyelle dans la boucle, à la souris, modèle animé, récompenses habituelles */
  {
   const p=await zoo("&parcours=ductus,phono,listen,write,read,compr",{anim:true});
   let m=await ms(p);
   A.equal(m.kind,"ductus");A.equal(m.sound,"voy");A.equal(m.steps[0],"ductus:go");A.match(m.btn,/Je trace les lettres « a e i o u y »/);
   const before=await prog(p);
   await go(p);await p.locator(".du-canvas").waitFor();
   A.equal(await title(p),"👀 Regarde bien","le modèle animé passe d’abord");
   A.equal(await p.locator(".du-card").getByRole("button",{name:"Écouter la consigne"}).isVisible(),true,"consigne réécoutable");
   const said=await p.evaluate(()=>window.__said.join(" | "));
   if(said)A.match(said,/Regarde bien comment on trace la lettre a\. On part du point vert/);
   await p.screenshot({path:path.join(SHOT,"ductus-modele-1280.png")});
   await waitTrace(p);
   /* « Revoir le modèle » : la démonstration est rejouable, puis on revient au même tracé */
   await p.getByRole("button",{name:/Revoir le modèle/}).click();A.equal(await title(p),"👀 Regarde bien");await waitTrace(p);A.equal(await title(p),"✍️ À toi !");
   await p.screenshot({path:path.join(SHOT,"ductus-trace-1280.png")});
   await traceSeries(p,["a","e","i","o","u","y"],false);
   const after=await prog(p);
   A.deepEqual(Object.keys(after.du.done).sort(),["a","e","i","o","u","y"]);A.equal(after.du.loop.voy,1);
   A.equal(after.coins,before.coins+2,"2 pièces la première fois, comme les autres activités");A.equal(after.wheels,before.wheels+1,"un tour de roue la première fois");
   A.equal(after.results,before.results,"aucun résultat de lecture créé");
   await p.waitForFunction(()=>!!window.__srv.me.progress.ductus);
   const raw=(await prog(p)).raw;A.deepEqual(Object.keys(JSON.parse(raw).ductus).sort(),["done","loop","miss","tries"],"seuls des compteurs sont enregistrés");
   A.equal(/"ink"|"points"|"trace"|"stroke"/.test(raw),false,"aucun trait de l’élève n’est enregistré");
   await p.evaluate(()=>window.__t.show("home"));m=await ms(p);
   A.equal(m.sound,"voy");A.equal(m.kind,"phono","Ma mission reprend à l’activité suivante de la boucle");A.equal(m.steps[0],"ductus:done");
   /* revenir à l’accueil ne redonne rien */
   const again=await prog(p);A.equal(again.coins,after.coins);A.equal(again.wheels,after.wheels);
   A.deepEqual(p.errors,[]);log("étape voyelle : modèle animé, consigne, tracé à la souris des 6 voyelles, pièces et roue une seule fois, retour à Ma mission");await p.context().close();
  }
  /* 2. Étape consonne + ordre du parcours modifié */
  {
   let p=await zoo("&auson=l&parcours=phono,ductus,listen,write,read,compr");
   let m=await ms(p);A.equal(m.sound,"l");A.deepEqual(m.steps.map(x=>x.split(":")[0]).slice(0,3),["phono","ductus","listen"],"« Je trace » est à la place choisie dans la boucle");A.equal(m.kind,"phono");
   await p.context().close();
   p=await zoo("&auson=l&parcours=phono,listen,write,ductus,read,compr");
   m=await ms(p);A.equal(m.sound,"l");A.deepEqual(m.steps.map(x=>x.split(":")[0]).slice(0,4),["phono","listen","write","ductus"],"ordre modifié : la mission suit");
   await p.context().close();
   p=await zoo("&auson=l&parcours=ductus,read");
   m=await ms(p);A.equal(m.kind,"ductus");A.equal(m.sound,"l");A.match(m.btn,/Je trace la lettre « l »/);
   await go(p);await traceSeries(p,["l"],false);
   const pr=await prog(p);A.equal(pr.du.loop.l,1);A.equal(pr.du.loop.voy,undefined,"pas de rattrapage des sons déjà passés");
   await p.evaluate(()=>window.__t.show("home"));m=await ms(p);A.equal(m.sound,"l");A.equal(m.kind,"read");
   A.deepEqual(p.errors,[]);log("étape consonne « l » : tracée, puis la lecture du même son ; l’ordre du parcours réglé est respecté");await p.context().close();
  }
  /* 3. Étape sans lettre évidente : rien d’inventé, mission non bloquée ; choix explicite de l’enseignant */
  {
   let p=await zoo("&auson=ch&parcours=ductus,read");
   let m=await ms(p);A.equal(m.sound,"ch");A.equal(m.kind,"read","« ch » : pas de lettre évidente, l’étape est sautée et la mission continue");A.equal(m.steps.some(x=>/^ductus/.test(x)),false);
   await p.context().close();
   p=await zoo("&auson=ch&parcours=ductus,read&ductuslettres=ch:c.h");
   m=await ms(p);A.equal(m.kind,"ductus");A.match(m.btn,/Je trace les lettres « c h »/);
   await p.context().close();
   p=await zoo("&parcours=ductus,read&ductuslettres=voy:");
   m=await ms(p);A.equal(m.sound,"voy");A.equal(m.kind,"read","liste vidée par l’enseignant : pas de tracé à cette étape");
   await p.context().close();log("étape sans cible : sautée sans bloquer ; lettres choisies par l’enseignant prises en compte");
  }
  /* 4. Décroché : « Tracer le d » alors que l’élève est au g — téléphone simulé, au doigt ; contresens refusé */
  {
   const p=await zoo("&auson=g&remed=ductus",{phone:true});
   let m=await ms(p);const base={kind:m.base,sound:m.baseSound},before=await prog(p);
   A.equal(base.sound,"g","l’élève en est au son g");A.equal(m.kind,"remed");A.match(m.btn,/Je trace la lettre « d »/);
   await go(p);await waitTrace(p);
   A.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=376),true,"pas de défilement horizontal à 375 px");
   let g=await geom(p);const s0=g.strokes[0];
   const box=await p.locator(".du-canvas").boundingBox();A(box.y+box.height<=667+1&&box.y>=0,"la toile tient dans l’écran du téléphone");
   /* a) départ ailleurs que le point vert */
   await tap(p,s0[Math.floor(s0.length*0.2)],true);   // à gauche de l’ovale, loin du point vert
   A.match(await fb(p),/Pars du point vert/);
   /* b) sortie du chemin */
   const m0=await p.evaluate(()=>window.__t.DU.run.miss);
   await stroke(p,[s0[0],[s0[0][0]+90,s0[0][1]-10],[s0[0][0]+120,s0[0][1]-10]],true,1);
   A.match(await fb(p),/Reste sur le chemin|Dans l’autre sens/);
   A.equal(await p.evaluate(()=>window.__t.DU.run.miss),m0+1,"la sortie du chemin est comptée comme un essai");
   await p.waitForTimeout(600);
   /* c) contresens : le bon départ, mais on monte d’abord la hampe au lieu de tourner à gauche (fin du trait à l’envers) */
   const rev=s0.slice(Math.floor(s0.length*0.72)).reverse();   // la hampe du d parcourue à l’envers
   await stroke(p,[s0[0]].concat(rev.slice(Math.floor(rev.length*0.35))),true,1);
   A.match(await fb(p),/Dans l’autre sens/,"tracé à contresens refusé, avec une aide");
   g=await geom(p);A.equal(g.stroke,0,"le trait n’est pas validé");A.equal(g.done,false);
   /* d) trois essais ratés : le modèle est remontré tout seul, puis l’élève réessaie — jamais d’échec */
   await p.waitForFunction(()=>/Regarde bien/.test(document.querySelector(".du-card .dc-q").textContent),null,{timeout:6000});
   await p.screenshot({path:path.join(SHOT,"ductus-d-375.png")});
   await traceSeries(p,["d"],true);
   await p.locator(".remed-done").waitFor({state:"attached"});
   const after=await prog(p);
   A.equal(after.du.done.d,1);A.deepEqual(after.du.loop,{}, "la boucle de lecture n’a pas bougé");A(after.du.miss>=3,"les essais sont comptés, sans les traits");
   A.equal(after.results,before.results);A.equal(after.listen,before.listen);
   A(after.remed.hist.some(h=>h.type==="ductus"&&h.ok>0&&h.letters.join()==="d"),"exercice donné noté réussi");
   await p.evaluate(()=>window.__t.show("home"));m=await ms(p);
   A.equal(m.kind,base.kind,"retour à la même activité");A.equal(m.sound,"g","retour au même son, sans avancer ni reculer");
   A.deepEqual(p.errors,[]);log("décroché « d » au son g : téléphone 375 px au doigt, contresens et sortie refusés sans pénalité, réussite, retour à la même étape");await p.context().close();
  }
  /* 5. Récompenses désactivées : félicitations sans pièce ni roue ; lettre avec point (i) et deux traits (t) */
  {
   const p=await zoo("&auson=g");
   await p.evaluate(()=>{const t=window.__t;t.getData().reward=false;t.DU.pick={letters:["i","t"]};t.show("ductus")});
   const before=await prog(p);await traceSeries(p,["i","t"],false);const after=await prog(p);
   A.equal(after.coins,before.coins);A.equal(after.wheels,before.wheels);A.equal(await p.locator(".rw-overlay,.wheel-open").count(),0);
   A.deepEqual(p.errors,[]);log("récompenses désactivées : ni pièce ni roue ; « i » (point) et « t » (barre) tracés dans l’ordre");await p.context().close();
  }
  /* ---------- Espace enseignant ---------- */
  async function ens(query,width){
   const p=await b.newPage({viewport:{width,height:width===375?667:900},reducedMotion:"reduce"});p.setDefaultTimeout(9000);p.errors=[];
   p.on("pageerror",e=>p.errors.push(e.message));
   await p.route("**/*",r=>r.request().url().startsWith(url)?r.continue():r.abort());
   await p.addInitScript(()=>{window.speechSynthesis=undefined;localStorage.setItem("sb-test-auth-token",JSON.stringify({access_token:"x"}));});
   await p.goto(url+"enseignants-test.html"+query);return p;
  }
  const saved=p=>p.evaluate(()=>(window.__auth.zooSettings||{}).settings||null);
  /* Depuis #590, le Catalogue est l’entrée unique : la tuile reste montée mais cachée ; on l’ouvre par la fiche
     « Apprendre à écrire » du Catalogue › « Régler « Apprendre à écrire les lettres » » (chemin réel de l’enseignant). */
  async function viaCat(p){
   await p.locator('#pedaCatalogue [data-cat-module="ecrire"]').click();
   await p.locator("#pedaCatalogue [data-cat-legacy]").filter({hasText:"Régler « Apprendre à écrire les lettres »"}).click();
  }
  for(const w of [375,1280]){
   const p=await ens("?teacher=1&role=teacher&pedago=1",w);
   await p.locator('.teacher-nav [data-tab="reglages"]').waitFor();await p.waitForTimeout(300);
   await p.locator('.teacher-nav [data-tab="reglages"]').click();
   if(await p.locator("#pedaHomeBtn").isVisible())await p.locator("#pedaHomeBtn").click();
   const fr=p.locator("#pedaModules .zm-grid").first(),tile=fr.locator("[data-module=ductus]");
   await tile.waitFor({state:"attached"});
   A.equal((await tile.locator("b").textContent()).trim(),"Apprendre à écrire les lettres","nom exact de la tuile, dans Français");
   await viaCat(p);await p.locator("#ductusPanel .du-letters").waitFor();
   A.equal(await p.locator("#pedaWhere").innerText(),"✍️ Apprendre à écrire les lettres");
   A.match(await p.locator("#ductusPanel").innerText(),/« ✍️ Je trace la lettre »/,"le nom vu par l’élève est rappelé : une seule activité");
   A.equal(await p.locator("#ductusPanel .du-letters button").count(),28,"26 lettres + é + è");
   await p.locator('#ductusPanel .du-letters [data-letter="d"]').click();
   A.match(await p.locator("#ductusPanel .du-view p").innerText(),/Lettre « d »/);A.equal(await p.locator("#ductusPanel .du-view canvas").count(),1,"aperçu du modèle");
   const step=id=>p.locator('#ductusPanel .du-steps li[data-sound="'+id+'"]');
   A.match(await step("voy").innerText(),/a e i o u y/);A.match(await step("l").innerText(),/\bl\b/);A.match(await step("ch").innerText(),/pas de lettre évidente : étape sautée/);
   const order=await p.locator("#ductusPanel .du-steps li").evaluateAll(n=>n.map(x=>x.dataset.sound).slice(0,4));A.deepEqual(order,["voy","voy2","l","f"],"les étapes suivent l’ordre des sons du parcours");
   /* choix explicite pour « ch », puis retour au choix du Zoo */
   await step("ch").getByRole("button",{name:"Choisir…"}).click();
   await step("ch").getByRole("button",{name:"Lettre c",exact:true}).click();await step("ch").getByRole("button",{name:"Lettre h",exact:true}).click();
   await p.waitForFunction(()=>{const s=(window.__auth.zooSettings||{}).settings;return s&&s.ductus&&s.ductus.items.ch&&s.ductus.items.ch.join()==="c,h"});
   A.match(await step("ch").innerText(),/votre choix/);
   await step("ch").getByRole("button",{name:/Revenir au choix du Zoo/}).click();
   await p.waitForFunction(()=>{const s=(window.__auth.zooSettings||{}).settings;return s&&!s.ductus});
   A.equal(await p.evaluate(w=>document.documentElement.scrollWidth<=w+1,w),true,"pas de défilement horizontal à "+w+" px");
   await p.screenshot({path:path.join(SHOT,"ductus-tuile-"+w+".png"),fullPage:false});
   /* essai comme un élève : la vraie activité, dans la fenêtre d’aperçu, sans compte */
   await p.locator("#ductusPanel").getByRole("button",{name:/Essayer comme un élève/}).click();
   const frame=p.frameLocator("iframe").last();
   await frame.locator(".du-canvas").waitFor({timeout:15000});
   A.match(await frame.locator(".du-card .dc-top").innerText(),/Je trace la lettre/);
   A.deepEqual(p.errors,[]);await p.close();
  }
  log("tuile « Apprendre à écrire les lettres » : Français, 28 lettres, modèle, étapes dans l’ordre des sons, choix explicite enregistré puis rétabli, aperçu élève, 375 et 1280 px");
  /* parcours : ajouter, déplacer, enregistrer */
  {
   const p=await ens("?teacher=1&role=teacher&pedago=1",1280);
   await p.locator('.teacher-nav [data-tab="reglages"]').waitFor();await p.waitForTimeout(300);
   await p.locator('.teacher-nav [data-tab="reglages"]').click();
   if(await p.locator("#pedaHomeBtn").isVisible())await p.locator("#pedaHomeBtn").click();
   await viaCat(p);
   await p.locator("#ductusPathBtn").click();
   const add=p.locator('[data-add="ductus"]');await add.waitFor();A.match(await add.innerText(),/\+ ✍️ Je trace la ou les lettres/);
   await add.click();
   const card=p.locator('.path-flow-card[data-act="ductus"]');await card.waitFor();
   const acts=()=>p.locator(".path-flow-card").evaluateAll(n=>n.map(x=>x.dataset.act));
   A.equal((await acts()).at(-1),"ductus");
   await card.getByRole("button",{name:/Avancer « Je trace la ou les lettres »/}).click();
   await p.locator('.path-flow-card[data-act="ductus"]').getByRole("button",{name:/Avancer « Je trace la ou les lettres »/}).click();
   const now=await acts();A.equal(now.indexOf("ductus"),now.length-3,"déplaçable comme les autres activités");
   await p.waitForFunction(()=>{const s=(window.__auth.zooSettings||{}).settings,c=s&&s.paths&&s.paths.classes;return c&&Object.values(c).some(x=>x.steps.includes("ductus"))});
   const st=Object.values((await saved(p)).paths.classes).find(x=>x.steps.includes("ductus")).steps;A.deepEqual(st,now,"le parcours enregistré a l’ordre affiché");
   A.deepEqual(p.errors,[]);await p.close();log("parcours de la classe : « + ✍️ Je trace la lettre » ajoutée, déplacée, enregistrée ("+st.join(" › ")+")");
  }
  /* fiche élève : « Tracer le d » en exercice ponctuel */
  {
   const p=await ens("?teacher=1&role=teacher&pedago=1",1280);
   await p.locator(".pb-kid").first().waitFor();await p.waitForTimeout(400);
   const kid=p.locator(".pb-kid").first(),name=(await kid.innerText()).split("\n")[0].trim();await kid.click();
   await p.getByRole("button",{name:/Insérer un exercice/}).first().click();
   await p.waitForTimeout(400);{const fr=p.getByRole("button",{name:/Exercice de français/});if(await fr.count())await fr.click();}   // choix français / maths seulement si le Calcul est chargé
   await p.locator('.pb-assign .pb-tile[data-t="ductus"]').click();
   A.equal(await p.locator('.pb-assign [data-letter]').count(),28);
   await p.locator('.pb-assign [data-letter="d"]').click();
   await p.locator(".pb-assign").getByRole("button",{name:/Ajouter en position/}).click();
   await p.waitForFunction(()=>{const s=(window.__auth.zooSettings||{}).settings;return s&&s.assign&&Object.values(s.assign).some(a=>[].concat(a).some(x=>x.type==="ductus"&&x.letters.join()==="d"))});
   A.match(await p.locator("#pedaMsg").innerText(),/Je trace la ou les lettres · « d »/);
   A.deepEqual(p.errors,[]);await p.close();log("fiche élève ("+name+") : « ✍️ Je trace la lettre · d » inséré par le circuit des exercices donnés");
  }
  console.log("Recette Ductus : tout est passé.");
 }catch(e){console.error("ÉCHEC",e);process.exitCode=1}
 finally{if(b)await b.close();srv.kill()}
})();
