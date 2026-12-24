/* Deux portes « Français » et « Maths » à l’arrivée de l’élève (modes Simple et Expert, lot 4).
   Lancer : python3 tools/build_test_pages.py && node tools/test_portes_eleve.js      Faux serveurs seulement. */
const {chromium}=require("playwright"),A=require("assert"),{spawn}=require("child_process"),path=require("path");
const PORT=8897,BASE="http://127.0.0.1:"+PORT+"/";
let n=0;const ok=t=>console.log("  ✓ "+(++n)+" "+t);
(async()=>{
 const srv=spawn("python3",["-m","http.server",String(PORT),"--bind","127.0.0.1","--directory",path.join(__dirname,"test-site")],{stdio:"ignore"});
 await new Promise(r=>setTimeout(r,900));
 const br=await chromium.launch(),errors=[];
 const open=async(url,o)=>{o=o||{};const cx=await br.newContext({viewport:{width:o.w||390,height:o.h||844},reducedMotion:o.motion?"no-preference":"reduce"});const p=await cx.newPage();
  p.on("pageerror",e=>errors.push(String(e)));
  await p.route("**/*",r=>r.request().url().startsWith(BASE)?r.continue():r.abort());
  await p.addInitScript(fx=>{window.__said=[];
   const stub={speaking:false,pending:false,getVoices(){return[]},cancel(){},pause(){},resume(){},addEventListener(){},removeEventListener(){},speak(u){window.__said.push(u.text);setTimeout(()=>{try{u.onend&&u.onend({})}catch(e){}},30)}};
   try{Object.defineProperty(window,"speechSynthesis",{value:stub,configurable:true})}catch(e){}
   if(fx)window.__teacherSettingsFixture=fx;},o.settings||null);
  await p.goto(BASE+url);await p.waitForTimeout(o.wait||3200);return p;};
 const goals=g=>{const o={};g.forEach(k=>o[k]=1700000000000);return{simple:{level:{"s-moi":"cp"},goals:{"s-moi":o}}}};
 const said=p=>p.evaluate(()=>window.__said.join(" | "));
 const box=(p,sel)=>p.locator(sel).first().boundingBox();
 try{
  /* 1. élève qui a les deux matières : deux portes au centre, consigne « Choisis Français ou Maths », lionceau au haut-parleur */
  let p=await open("zoo-test.html?labo=1&sanscadeau=1");
  A.equal(await p.locator(".zp-door").count(),2);
  A.deepEqual(await p.locator(".zp-door .zp-name").allInnerTexts(),["Français","Maths"]);
  A.equal(await p.locator(".home-hero .big-btn").count(),0,"aucune mission lancée avant le choix");
  await p.locator(".zp-card .home-say").click();await p.waitForTimeout(300);
  A.match(await said(p),/Choisis Français ou Maths/);
  const cub=await box(p,".zp-card .cub"),hp=await box(p,".zp-card .home-say"),d1=await box(p,".zp-door.zp-fr"),d2=await box(p,".zp-door.zp-math");
  A.ok(cub&&hp,"lionceau et haut-parleur présents");
  A.ok(Math.abs((cub.x+cub.width/2)-(hp.x+hp.width/2))<60&&cub.y<hp.y+hp.height,"le lionceau est au haut-parleur");
  A.ok(cub.y+cub.height*0.45>d2.y+d2.height-30,"le lionceau ne cache pas les portes");
  A.ok(Math.abs(d1.width-d2.width)<2&&d1.height>=150,"deux grandes portes de même taille");
  ok("deux portes Français / Maths, aucune mission lancée, consigne « Choisis Français ou Maths », lionceau au haut-parleur sans gêner les portes");

  /* 2. Français : la mission reprend ; « Retour au Zoo » ramène aux portes ; rien n’est noté */
  const before=await p.evaluate(()=>JSON.stringify(window.__srv.me.progress));
  await p.locator(".zp-door.zp-fr").click();await p.waitForTimeout(500);
  A.equal(await p.locator(".zp-door").count(),0);A.equal(await p.locator(".home-hero .big-btn.home-next").count(),1,"la mission du français est proposée");
  A.match(await p.locator(".zp-back").innerText(),/Retour au Zoo/);
  const bb=await box(p,".zp-back");A.ok(bb.height>=44,"bouton de 44 px au moins");
  await p.locator('[data-go="home"]').first().click().catch(()=>{});await p.waitForTimeout(300);
  A.equal(await p.locator(".zp-door").count(),0,"« Ma mission » reste dans le français");
  await p.locator(".zp-back").click();await p.waitForTimeout(400);
  A.equal(await p.locator(".zp-door").count(),2,"retour aux deux portes");
  await p.locator(".zp-door.zp-fr").click();await p.waitForTimeout(300);await p.locator(".zp-back").click();await p.waitForTimeout(600);
  const after=await p.evaluate(()=>JSON.stringify(window.__srv.me.progress)),A0=JSON.parse(before),Z0=JSON.parse(after);
  /* la première sauvegarde habituelle peut ajouter des rubriques vides : on vérifie que rien de ce qui existait n’a bougé, et qu’aucune roue ni résultat n’est apparu */
  const changed=Object.keys(A0).filter(k=>JSON.stringify(A0[k])!==JSON.stringify(Z0[k]));
  A.equal((Z0.wheels||[]).length,(A0.wheels||[]).length);A.equal(JSON.stringify(Z0.results||[]),JSON.stringify(A0.results||[]));
  if(process.env.DEBUG)changed.forEach(k=>console.log(k,JSON.stringify(A0[k]),"=>",JSON.stringify(Z0[k])));
  A.deepEqual(changed.filter(k=>["liveAge","liveAct","sess","sessPrev"].indexOf(k)<0),[],"aucune pièce, aucun résultat écrit par les allers-retours (seule la présence est mise à jour)");
  ok("Français : la mission reprend, « Retour au Zoo » ramène aux portes, allers-retours sans rien écrire");

  /* 3. Maths : passage à la page des maths */
  await Promise.all([p.waitForURL(/labo-calcul\.html/),p.locator(".zp-door.zp-math").click()]);
  ok("Maths : la porte ouvre la page des maths");
  await p.context().close();

  /* 4. élève sans accès aux maths ni apprentissages choisis : accueil habituel */
  p=await open("zoo-test.html?sanscadeau=1");
  A.equal(await p.locator(".zp-door").count(),0);A.equal(await p.locator(".zp-back").count(),0);A.equal(await p.locator(".home-hero .big-btn.home-next").count(),1);
  ok("sans maths ni choix en mode Simple : accueil habituel, sans portes");
  await p.context().close();

  /* 5. apprentissages choisis en mode Simple : une matière sans apprentissage a sa porte fermée, rien ne se lance */
  p=await open("zoo-test.html?labo=1&sanscadeau=1",{settings:goals(["lire"])});
  A.ok(await p.locator(".zp-door.zp-math").evaluate(e=>e.classList.contains("zp-closed")));A.ok(!(await p.locator(".zp-door.zp-fr").evaluate(e=>e.classList.contains("zp-closed"))));
  A.match(await p.locator(".zp-door.zp-math").innerText(),/Pas pour le moment/);
  await p.locator(".zp-door.zp-math").click({force:true});await p.waitForTimeout(500);
  A.match(p.url(),/zoo-test\.html/,"porte fermée : on ne part pas en maths");A.match(await said(p),/maths, ce n’est pas pour le moment/);
  await p.waitForTimeout(1500);
  A.ok(await p.evaluate(()=>{const e=document.getElementById("labo-switch");return !e||getComputedStyle(e).display==="none"}),"la bascule du bandeau ne mène pas non plus aux maths");
  await p.context().close();
  p=await open("zoo-test.html?labo=1&sanscadeau=1",{settings:goals(["nombres","calcul"])});
  A.ok(await p.locator(".zp-door.zp-fr").evaluate(e=>e.classList.contains("zp-closed")));
  await p.locator(".zp-door.zp-fr").click({force:true});await p.waitForTimeout(400);
  A.equal(await p.locator(".zp-door").count(),2,"français fermé : la mission de lecture ne se lance pas");A.equal(await p.locator(".home-hero .big-btn").count(),0);
  A.match(await said(p),/français, ce n’est pas pour le moment/);
  ok("matière sans apprentissage attribué : porte fermée « Pas pour le moment », dite à voix haute, aucun parcours lancé");
  await p.context().close();

  /* 6. élève de GS : mêmes portes, puis son accueil de GS avec « Retour au Zoo » */
  p=await open("zoo-test.html?gs=1&labo=1&sanscadeau=1");
  A.equal(await p.locator(".zp-door").count(),2);
  await p.locator(".zp-door.zp-fr").click();await p.waitForTimeout(600);
  A.equal(await p.locator(".zp-back").count(),1);A.ok(await p.locator(".home-hero .go-next").count()>=1,"accueil de GS affiché");
  ok("élève de GS : portes, puis son accueil habituel avec « Retour au Zoo »");
  await p.context().close();

  /* 7. page des maths : « Retour au Zoo » ramène aux portes ; maths non attribuées = état clair, sans mission */
  p=await open("labo-calcul-test.html");
  await p.evaluate(()=>sessionStorage.setItem("zoo_porte","x"));
  A.equal(await p.locator("#view .zp-back").count(),1);A.equal(await p.locator("#view .home-next").count(),1);
  await Promise.all([p.waitForURL(/zoo-(connecte|test)\.html/),p.locator("#view .zp-back").click()]);
  A.equal(await p.evaluate(()=>sessionStorage.getItem("zoo_porte")),null,"on revient aux portes, pas dans le français");
  await p.context().close();
  p=await open("labo-calcul-test.html?simple=lire");
  A.match(await p.locator("#view").innerText(),/maths, ce n’est pas pour le moment/);A.equal(await p.locator("#view .home-next").count(),0,"aucune mission de maths");A.equal(await p.locator("#view .zp-back").count(),1);
  await p.context().close();
  p=await open("labo-calcul-test.html?simple=nombres_calcul");
  A.equal(await p.locator("#view .zp-back").count(),1);A.equal(await p.locator("#view .home-next").count(),1,"maths attribuées : la mission (ou son test) est proposée");
  ok("page des maths : « Retour au Zoo » ramène aux deux portes ; maths non attribuées = message clair, aucune mission");
  await p.context().close();

  /* 8. téléphone 375 × 667 et tablette 1024 × 768 : portes entières à l’écran, sans défilement, sans débordement */
  for(const [w,h] of [[375,667],[1024,768],[320,568]]){
   p=await open("zoo-test.html?labo=1&sanscadeau=1",{w,h,wait:2800});
   A.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),w+" : pas de débordement");
   const a=await box(p,".zp-door.zp-fr"),b=await box(p,".zp-door.zp-math"),s=await box(p,".zp-card .home-say");
   A.ok(a.y>=0&&b.y+b.height<=h&&s.y+s.height<=h,w+" : portes et haut-parleur visibles sans défiler");
   A.ok(a.x>=0&&b.x+b.width<=w&&a.x+a.width<=b.x+1,w+" : portes côte à côte");
   await p.context().close();}
  ok("375 × 667, 320 × 568 et 1024 × 768 : portes et haut-parleur entiers à l’écran, côte à côte, sans débordement");

  /* 9. animation du lionceau (mouvements permis) : elle part du haut-parleur de la carte des portes */
  p=await open("zoo-test.html?labo=1&sanscadeau=1&lionceau=1",{motion:true,wait:4500});
  A.equal(await p.locator(".zp-card .cub").count(),1);A.equal(await p.locator(".zp-door").count(),2);
  ok("lionceau : sa petite scène se joue sur la carte des portes");
  await p.context().close();
  A.deepEqual(errors,[]);
  console.log("OK · portes de l’élève : "+n+" vérifications");
 }finally{await br.close();srv.kill();}
})().catch(e=>{console.error("ECHEC :",e.message||e);process.exit(1)});
