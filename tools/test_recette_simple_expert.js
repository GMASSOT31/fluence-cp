/* Modes Simple et Expert, lot 5 : recette de bout en bout (compléments des essais de chaque lot).
   Lancer : python3 tools/build_test_pages.py && node tools/test_recette_simple_expert.js      Faux serveurs seulement. */
const {chromium}=require("playwright"),A=require("assert"),{spawn}=require("child_process"),path=require("path");
const PORT=8898,BASE="http://127.0.0.1:"+PORT+"/";
let n=0;const ok=t=>console.log("  ✓ "+(++n)+" "+t);
(async()=>{
 const srv=spawn("python3",["-m","http.server",String(PORT),"--bind","127.0.0.1","--directory",path.join(__dirname,"test-site")],{stdio:"ignore"});
 await new Promise(r=>setTimeout(r,900));
 const br=await chromium.launch(),errors=[];
 const ctx=async(w,h)=>{const cx=await br.newContext({viewport:{width:w,height:h},reducedMotion:"reduce"});
  /* dans le site d’essai, les deux pages élève s’appellent zoo-test.html et labo-calcul-test.html */
  await cx.route("**/*",r=>{const u=r.request().url();if(!u.startsWith(BASE))return r.abort();
   if(/\/labo-calcul\.html/.test(u))return r.fulfill({status:302,headers:{location:BASE+"labo-calcul-test.html"}});
   if(/\/zoo-test\.html$/.test(u))return r.fulfill({status:302,headers:{location:BASE+"zoo-test.html?labo=1&sanscadeau=1&tk="+"a".repeat(64)}});   /* mêmes options du faux serveur au retour (sans faux cadeau de l’enseignant), même jeton fictif que la page des maths, comme en vrai */
   return r.continue();});
  await cx.addInitScript(()=>{try{localStorage.setItem("sb-test-auth-token",JSON.stringify({access_token:"x"}))}catch(e){}});
  return cx;};
 const noflow=p=>p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1);
 try{
  /* 1. élève : Français ↔ Retour au Zoo ↔ Maths ↔ Retour, sans perte ni récompense en double, aucune page morte */
  let cx=await ctx(390,844),p=await cx.newPage();p.on("pageerror",e=>errors.push(String(e)));
  await p.goto(BASE+"zoo-test.html?labo=1&sanscadeau=1&tk="+"a".repeat(64));await p.locator(".zp-door.zp-fr").waitFor();await p.waitForTimeout(800);
  const coins0=await p.evaluate(()=>{const t=window.__t;return t.getData().coins[t.getSes().sid]||0});
  await p.locator(".zp-door.zp-fr").click();await p.locator(".home-hero .big-btn.home-next").waitFor();
  const step0=await p.locator(".home-hero .big-btn.home-next").innerText();
  /* les repères du Zoo restent là : jeux, boutique, menu « Moi » (cartes, progression, avatar) */
  for(const go of ["jeux","boutique"]){const b=p.locator('[data-go="'+go+'"]:visible').first();A.ok(await b.count(),"bouton "+go);await b.click();await p.waitForTimeout(400);
   A.equal(await p.locator("#v-home").isHidden(),true,go+" s’ouvre");await p.locator('[data-go="home"]:visible').first().click();await p.waitForTimeout(400);
   A.equal(await p.locator(".home-hero .big-btn.home-next").count(),1,"retour à la mission du français après "+go);}
  await p.locator(".zp-back").click();await p.locator(".zp-door.zp-math").waitFor();
  await p.locator(".zp-door.zp-math").click();await p.waitForURL(/labo-calcul-test\.html/);
  await p.locator("#view .home-next").waitFor({timeout:15000});
  const m0=await p.locator("#view .home-next").innerText();
  A.equal(await p.locator("#view .zp-back").count(),1);
  await p.locator("#view .zp-back").click();await p.waitForURL(/zoo-test\.html/);
  await p.locator(".zp-door.zp-fr").waitFor({timeout:15000});
  A.equal(await p.locator(".zp-door").count(),2,"retour aux deux portes depuis les maths");
  await p.locator(".zp-door.zp-fr").click();await p.locator(".home-hero .big-btn.home-next").waitFor();
  A.equal(await p.locator(".home-hero .big-btn.home-next").innerText(),step0,"la mission du français reprend à la même étape");
  A.equal(await p.evaluate(()=>{const t=window.__t;return t.getData().coins[t.getSes().sid]||0}),coins0,"aucune pièce en plus");
  await p.locator(".zp-back").click();await p.locator(".zp-door.zp-math").click();await p.waitForURL(/labo-calcul-test\.html/);await p.locator("#view .home-next").waitFor({timeout:15000});
  A.equal(await p.locator("#view .home-next").innerText(),m0,"la mission des maths reprend à la même étape");
  /* la bascule « Français » du bandeau mène droit au français */
  await p.locator("#labo-switch a").click();await p.waitForURL(/zoo-test\.html/);await p.locator(".home-hero .big-btn.home-next, .zp-door").first().waitFor({timeout:15000});
  A.equal(await p.locator(".zp-door").count(),0,"bascule du bandeau : français direct");A.equal(await p.locator(".zp-back").count(),1);
  ok("élève : Français ↔ Retour au Zoo ↔ Maths ↔ Retour, missions reprises à la même étape, aucune pièce en plus, jeux et boutique accessibles, aucune page morte");
  await cx.close();

  /* 2. enseignant : tableau et fiche du mode Simple en téléphone, tablette portrait et paysage, ordinateur */
  for(const [w,h] of [[390,844],[768,1024],[1024,768],[1440,900]]){
   cx=await ctx(w,h);p=await cx.newPage();p.on("pageerror",e=>errors.push(String(e)));
   await p.goto(BASE+"enseignants-test.html?teacher=1&pedago=1");await p.waitForFunction(()=>window.__auth&&window.ZooSimple&&document.querySelector("#modeSwitch"));await p.waitForTimeout(1500);
   await p.locator('#modeSwitch [data-mode="simple"]').click();await p.waitForFunction(()=>document.querySelectorAll("#simpleSpace .sm-pct").length>0,null,{timeout:15000});
   A.ok(await noflow(p),w+" px : tableau sans débordement");
   A.equal(await p.locator("#simpleSpace .sm-table thead th").count(),5,"prénom + quatre apprentissages au plus");
   await p.locator("#simpleSpace .sm-table tbody tr .sm-name").first().click();await p.locator(".sm-kid-head").waitFor();
   A.ok(await noflow(p),w+" px : fiche sans débordement");A.ok(await p.locator(".sm-grow").count()<=4);
   await cx.close();}
  ok("enseignant : tableau (quatre apprentissages au plus) et fiche sans débordement à 390, 768, 1024 et 1440 px");

  /* 3. effectif réaliste : 30 élèves, tableau affiché vite, une ligne par élève */
  cx=await ctx(1280,900);p=await cx.newPage();p.on("pageerror",e=>errors.push(String(e)));
  await p.goto(BASE+"enseignants-test.html?teacher=1&pedago=1");await p.waitForFunction(()=>window.__auth&&window.ZooSimple&&document.querySelector("#modeSwitch"));await p.waitForTimeout(1500);
  const added=await p.evaluate(async()=>{const a=window.__auth,cls=a.students[0].class_id,mine=a.students.filter(s=>s.class_id===cls),base=mine[0];let k=0;
   for(let i=mine.length;i<30;i++){a.students.push(Object.assign({},base,{id:"zz"+i,nickname:"Eleve"+i}));k++}
   await window.ZooSimpleCtx().refresh();return k});
  await p.waitForTimeout(1200);A.ok(added>0);
  const t0=Date.now();await p.locator('#modeSwitch [data-mode="simple"]').click();await p.waitForFunction(()=>document.querySelectorAll("#simpleSpace .sm-pct").length>0,null,{timeout:15000});const dt=Date.now()-t0;
  const rows=await p.locator("#simpleSpace .sm-table tbody tr").count();
  A.ok(rows>=30,"30 élèves affichés ("+rows+")");A.ok(dt<4000,"tableau affiché en "+dt+" ms");A.ok(await noflow(p));
  ok("effectif réaliste : "+rows+" lignes, tableau affiché en "+dt+" ms");

  /* 4. Simple ↔ Expert : mêmes élèves, réglages intacts après un aller-retour sans geste */
  const snap=()=>p.evaluate(()=>JSON.stringify((window.__auth.zooSettings||{}).settings||{},(k,v)=>k==="ui"?undefined:v));
  await p.waitForTimeout(2500);   /* le premier enregistrement habituel des réglages est passé */
  const s0=await snap();
  await p.locator('#modeSwitch [data-mode="expert"]').click();await p.waitForTimeout(800);
  A.equal(await p.evaluate(()=>document.body.classList.contains("mode-simple")),false);
  await p.locator('#modeSwitch [data-mode="simple"]').click();await p.waitForTimeout(2500);
  A.equal(await snap(),s0,"aucun réglage pédagogique changé par le changement de mode");
  A.equal(await p.locator("#simpleSpace .sm-table tbody tr").count(),rows);
  ok("Simple ↔ Expert : mêmes élèves, aucun réglage pédagogique modifié par le changement de mode");
  await cx.close();

  /* 5. Ma classe (Expert), maths : la « prochaine étape » tient compte du départ trouvé par le test de positionnement */
  cx=await ctx(1280,900);p=await cx.newPage();p.on("pageerror",e=>errors.push(String(e)));
  await p.goto(BASE+"enseignants-test.html?teacher=1&pedago=1");await p.waitForFunction(()=>window.__auth&&window.CalcTeacher&&window.CalcEngine&&document.querySelector("#modeSwitch"));await p.waitForTimeout(2500);
  const r5=await p.evaluate(async()=>{const a=window.__auth,E=window.CalcEngine,lea=a.students.find(s=>s.nickname==="lea").id;
   const before=(await window.CalcTeacher.summary())[lea],where0=before.where,done0=before.done;const lad=E.ladder(E.gradeSteps("cp",{},null,null,[]),"nombres");
   const cal=E.ladder(E.gradeSteps("cp",{},null,null,[]),"calcul");
   const okKey=k=>before.steps.some(y=>y.key===k&&y.ok);
   const ci=cal.findIndex(x=>!okKey(x.act+":"+x.id)),tc=cal[Math.min(cal.length-1,ci+2)];
   /* test passé : nombres jusqu’au bout de l’échelle, calcul deux étapes plus loin que la première non réussie */
   a.progress[lea].progress=Object.assign({},a.progress[lea].progress,{place:{nombres:{res:{id:lad[lad.length-1].id,i:lad.length-1,n:lad.length,sure:true,top:true,q:8,ts:Date.now()}},calcul:{res:{id:tc.act+":"+tc.id,i:ci+2,n:cal.length,sure:true,top:false,q:8,ts:Date.now()}}}});
   window.CalcTeacher.multFeed(null,[{id:lea}],a.progress);
   const after=(await window.CalcTeacher.summary())[lea];
   return{before:where0,after:after.where,label:E.levelInfo(tc.act,tc.id).label,done0:done0,done1:after.done,dbg:[ci,tc.act+':'+tc.id,cal.slice(0,6).map(x=>x.act+':'+x.id+(okKey(x.act+':'+x.id)?'✓':'')).join(' ')]}});
  if(process.env.DEBUG)console.log(r5);
  A.notEqual(r5.before,r5.after);A.ok(r5.after.indexOf(r5.label)>=0,"prochaine étape = départ du test ("+r5.after+")");A.equal(r5.done1,r5.done0,"aucune étape validée par le test");
  ok("Ma classe (Expert), maths : la prochaine étape affichée part du départ trouvé par le test, sans rien valider");
  await cx.close();
  A.deepEqual(errors,[]);
  console.log("OK · recette des modes Simple et Expert : "+n+" vérifications");
 }finally{await br.close();srv.kill();}
})().catch(e=>{console.error("ECHEC :",e.message||e);process.exit(1)});
