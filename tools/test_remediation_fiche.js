/* Proposition de remédiation dans la fiche élève de Ma classe (bloc « À régler »), Lecture et Calcul.
   Navigateur et profils fictifs (faux serveurs). Lancer python3 tools/build_test_pages.py avant.
   Captures : SHOTS=/dossier node tools/test_remediation_fiche.js */
const A=require("node:assert/strict"), {chromium}=require("playwright"), {spawn}=require("node:child_process"), {once}=require("node:events"), path=require("node:path");
const port=8833, url="http://127.0.0.1:"+port+"/", SHOTS=process.env.SHOTS;
(async()=>{
 const srv=spawn("python3",["-u","-m","http.server",port,"--bind","127.0.0.1","--directory",path.join(__dirname,"test-site")]);
 let b;
 try{
  await require("./serveur_essai").pret(srv, port); b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
  async function open(query,width,init){
   const p=await b.newPage({viewport:{width,height:width===375?667:900},reducedMotion:"reduce",deviceScaleFactor:SHOTS?2:1}); p.setDefaultTimeout(7500); p.errors=[];
   p.on("pageerror",e=>p.errors.push(e.message));
   await p.route("**/*",r=>r.request().url().startsWith(url)?r.continue():r.abort());   /* rien ne sort de la machine */
   await p.addInitScript(()=>{window.speechSynthesis=undefined;localStorage.setItem("sb-test-auth-token",JSON.stringify({access_token:"x"}));});
   if(init) await p.addInitScript(init);
   await p.goto(url+"enseignants-test.html?teacher=1&role=teacher&pedago=1"+query);
   await p.locator(".pb-kid").first().waitFor();
   await p.waitForFunction(()=>!!window.CalcTeacher&&document.querySelectorAll(".pb-kid").length>=14);
   return p;
  }
  const reg=p=>p.locator(".pb-c1reg"), rem=(p,k)=>p.locator('.pb-c1reg li.pb-now-rem'+(k?'[data-rem="'+k+'"]':""));
  async function kid(p,name){ if(await p.locator(".pb-fback").count()) await p.locator(".pb-fback").click(); await p.locator(".pb-kid",{hasText:name}).first().click(); await reg(p).waitFor(); }
  async function refresh(p){ if(await p.locator(".pb-fback").count()) await p.locator(".pb-fback").click(); await p.getByRole("button",{name:/Actualiser/}).first().click(); await p.waitForTimeout(400); await p.locator(".pb-kid").first().waitFor(); }
  const assign=(p,id)=>p.evaluate(id=>{var x=window.__auth.zooSettings.settings.assign||{};return x[id]===undefined?null:x[id];},id);
  const shot=async(p,name)=>{ if(SHOTS) await p.screenshot({path:path.join(SHOTS,name+".png"),fullPage:true}); };

  /* ===== Français ===== */
  let p=await open("",1280);
  /* cas positif : Amine a confondu « b » et « d » 3 fois, aucun exercice en cours */
  await kid(p,"Amine");
  A.equal(await rem(p).count(),1);
  let t=await rem(p,"fr").innerText();
  A.match(t,/Proposition de remédiation · Français/); A.match(t,/A confondu « b » et « d » 3 fois/); A.match(t,/Exercice : 🎹 Je distingue des graphies proches « b » et « d »/);
  A.equal(await rem(p,"fr").getByRole("button",{name:"Attribuer cet exercice"}).count(),1);
  A.equal(await assign(p,"p2"),null);   /* rien n’est attribué tant que l’enseignant n’a pas touché le bouton */
  await shot(p,"francais-1280-avant");
  await rem(p,"fr").getByRole("button",{name:"Attribuer cet exercice"}).click();
  await p.waitForFunction(()=>{var a=(window.__auth.zooSettings.settings.assign||{}).p2;return a&&a.type==="tiles";});
  let a=await assign(p,"p2");
  A(!Array.isArray(a)); A.deepEqual(a.pair,["b","d"]); A(a.ts>0);
  A.equal(await rem(p).count(),0);   /* plus de proposition : pas de doublon possible */
  A.match(await reg(p).innerText(),/🎯 🎹 Je distingue des graphies proches « b » et « d » · ⏳ pas encore fait/);
  A.match(await p.locator(".pb-dmsg").innerText(),/Exercice attribué à Amine/);
  await shot(p,"francais-1280-apres");
  /* le bon élève seulement : les autres réglages d’exercices sont intacts */
  A.deepEqual(Object.keys(await p.evaluate(()=>window.__auth.zooSettings.settings.assign)).sort(),["p0","p1","p2"]);
  await refresh(p); await kid(p,"Amine"); A.equal(await rem(p).count(),0);
  /* mission en cours : Inaya a déjà « J’écoute m » à faire → la proposition s’ajoute derrière, rien n’est remplacé */
  await kid(p,"Inaya");
  A.match(await rem(p,"fr").innerText(),/A confondu « on » et « an » 3 fois/);
  const before=await assign(p,"p1");
  await rem(p,"fr").getByRole("button",{name:"Attribuer cet exercice"}).click();
  await p.waitForFunction(()=>Array.isArray(window.__auth.zooSettings.settings.assign.p1));
  a=await assign(p,"p1");
  A.equal(a.length,2); A.deepEqual(a[0],before); A.equal(a[1].type,"tiles"); A.deepEqual(a[1].pair,["on","an"]);
  A.equal(await rem(p).count(),0);
  /* déjà réussi : Lucas a 7 confusions b / d mais a déjà réussi ces Tuiles → rien */
  await kid(p,"Lucas"); A.equal(await rem(p).count(),0);
  /* signal insuffisant : 2 confusions (Mostafa, Noah) ; erreur isolée : 1 confusion (Alya) ; aucune erreur (Jade) */
  await p.evaluate(()=>{window.__auth.progress.p4.progress.stats.conf={"b|d":1};});
  await refresh(p);
  for(const n of ["Mostafa","Noah","Alya","Jade"]){ await kid(p,n); A.equal(await rem(p).count(),0,n); }
  A.match(await (await kid(p,"Mostafa"),reg(p)).innerText(),/Confond « on » et « ou »/);   /* l’alerte existante reste, sans proposition */
  /* pas d’exercice compatible : une lettre oubliée (pas de paire pour les Tuiles), même 5 fois */
  await p.evaluate(()=>{window.__auth.progress.p4.progress.stats.conf={"r|∅":5,"∅|l":4};});
  await refresh(p); await kid(p,"Alya"); A.equal(await rem(p).count(),0);
  /* trois exercices déjà à faire : proposition affichée sans bouton, rien n’est remplacé */
  await p.evaluate(()=>{var T=Date.now();window.pedaAssign.p7=[{type:"listen",sons:["l"],ts:T-3},{type:"write",sons:["l"],ts:T-2},{type:"phono",sons:["l"],ts:T-1}];});
  await refresh(p); await kid(p,"Andrei");
  t=await rem(p,"fr").innerText();
  A.match(t,/A confondu « f » et « v » 3 fois/); A.match(t,/Déjà 3 exercices à faire : aucun n’est remplacé/);
  A.equal(await rem(p,"fr").getByRole("button").count(),0);
  A.equal(await p.evaluate(()=>window.pedaAssign.p7.length),3);
  /* élève en parcours GS : rien (Teninke a 4 confusions d / b : proposition en CP, aucune en GS) */
  await kid(p,"Teninke"); A.match(await rem(p,"fr").innerText(),/A confondu « d » et « b » 4 fois/);
  await p.evaluate(()=>{window.pedaTracks.p6={lecture:"gs"};});
  await refresh(p); await kid(p,"Teninke"); A.equal(await rem(p).count(),0);
  A.deepEqual(p.errors,[]); await p.close();
  /* son retiré de la progression : « è / é » 4 fois → proposé ; « é et è » retiré → rien */
  for(const [q,n] of [["",1],["&retirevoy2=1",0]]){
   p=await open(q,1280,()=>{});
   await p.evaluate(()=>{window.__auth.progress.p4.progress.stats.conf={"è|é":4};});
   await refresh(p); await kid(p,"Alya"); A.equal(await rem(p).count(),n,"retiré "+q);
   A.deepEqual(p.errors,[]); await p.close();
  }

  /* ===== Maths ===== */
  const lab=p=>p.evaluate(()=>JSON.parse(JSON.stringify(window.__lab.assignments)));
  /* cas positif : « Pour arriver à 10 » réussie une fois puis ratée 3 fois de suite ; la mission propose une autre étape */
  p=await open("&remedcalc=1",1280);
  await kid(p,"lea");
  t=await rem(p,"ma").innerText();
  A.match(t,/Proposition de remédiation · Maths/); A.match(t,/3 séries de suite sans réussite à « Pour arriver à 10 », une étape déjà réussie : 12 réponses justes sur 30/); A.match(t,/Exercice : ➕ Pour arriver à 10/);
  A.deepEqual(await lab(p),{});
  await shot(p,"maths-1280-avant");
  await rem(p,"ma").getByRole("button",{name:"Attribuer cet exercice"}).click();
  await p.waitForFunction(()=>!!window.__lab.assignments.s1);
  let la=await lab(p);
  A.deepEqual(Object.keys(la),["s1"]); A.equal(la.s1.activity,"addition"); A.equal(la.s1.level,"a4");   /* bon élève, bonne matière */
  await p.locator(".pb-dmsg",{hasText:"Exercice attribué à lea"}).waitFor();
  await reg(p).getByText(/Pour arriver à 10 · ⏳ exercice de maths en cours/).waitFor();
  A.equal(await rem(p).count(),0);   /* pas de doublon */
  A.equal(await assign(p,"s1"),null);   /* rien dans les exercices de français */
  await shot(p,"maths-1280-apres");
  A.deepEqual(p.errors,[]); await p.close();
  /* signal insuffisant (2 séries ratées) ; étape de la mission ratée 3 fois (la mission propose déjà cette série : pas de doublon) */
  for(const q of ["&remedcalc=2","&remedcalc=mission",""]){
   p=await open(q,1280); await kid(p,"lea"); A.equal(await rem(p).count(),0,q);
   if(q==="&remedcalc=mission") A.match(await reg(p).innerText(),/Bloqué en calcul/);
   A.deepEqual(await lab(p),{}); A.deepEqual(p.errors,[]); await p.close();
  }
  /* exercice de maths déjà en cours : proposition sans bouton, exercice intact */
  p=await open("&remedcalc=1",1280);
  await p.evaluate(()=>{window.__lab.assignments.s1={activity:"addition",level:"a1",assigned_at:new Date().toISOString(),done:false};});
  await refresh(p); await kid(p,"lea");
  t=await rem(p,"ma").innerText();
  A.match(t,/Un exercice de maths est déjà en cours .* : il n’est pas remplacé/); A.equal(await rem(p,"ma").getByRole("button").count(),0);
  A.equal((await lab(p)).s1.level,"a1");
  /* exercice donné ailleurs entre l’affichage et le toucher : rien n’est remplacé */
  await p.evaluate(()=>{delete window.__lab.assignments.s1;});
  await refresh(p); await kid(p,"lea");
  await p.evaluate(()=>{window.__lab.assignments.s1={activity:"nombres",level:"n1",assigned_at:new Date().toISOString(),done:false};});
  await rem(p,"ma").getByRole("button",{name:"Attribuer cet exercice"}).click();
  await p.locator(".pb-dmsg",{hasText:"rien n’a été remplacé"}).waitFor();
  A.equal((await lab(p)).s1.level,"n1");
  /* CE1 en calcul : aucune série de calcul à donner → rien */
  await p.evaluate(()=>{delete window.__lab.assignments.s1;window.pedaTracks.s1={calcul:"ce1"};});
  await refresh(p); await kid(p,"lea"); A.equal(await rem(p).count(),0);
  A.deepEqual(p.errors,[]); await p.close();

  /* ===== largeur téléphone et tablette ===== */
  for(const w of [375,768]){
   p=await open("&remedcalc=1",w);
   for(const [n,k] of [["Amine","fr"],["lea","ma"]]){
    await kid(p,n);
    const btn=rem(p,k).getByRole("button",{name:"Attribuer cet exercice"});
    await btn.scrollIntoViewIfNeeded();
    const box=await btn.boundingBox(), li=await rem(p,k).boundingBox();
    A(box.x>=0&&box.x+box.width<=w+1,"bouton dans l’écran "+w); A(box.height>=44,"bouton assez haut "+w);
    A(li.x>=0&&li.x+li.width<=w+1,"bloc dans l’écran "+w);
    A(await p.evaluate(w=>document.documentElement.scrollWidth<=w+1,w),"pas de défilement horizontal "+w);
    A(await rem(p,k).evaluate(e=>[...e.children].every(c=>c.scrollWidth<=c.clientWidth+1)),"texte non coupé "+w);
    await shot(p,(k==="fr"?"francais-":"maths-")+w);
   }
   A.deepEqual(p.errors,[]); await p.close();
  }
  console.log("OK proposition de remédiation (Français, Maths, 375 / 768 / 1280 px)");
 } finally { if(b) await b.close(); srv.kill(); }
})().catch(e=>{console.error(e);process.exit(1);});
