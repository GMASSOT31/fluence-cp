/* Tentatives avant réussite dans la fiche élève de Ma classe (demande Studioy #544), Lecture et Calcul.
   Navigateur et profils fictifs (faux serveurs) : rien ne sort de la machine. Lancer python3 tools/build_test_pages.py avant.
   Captures : SHOTS=/dossier node tools/test_tentatives_fiche.js */
const A=require("node:assert/strict"), {chromium}=require("playwright"), {spawn}=require("node:child_process"), {once}=require("node:events"), path=require("node:path");
const port=8834, url="http://127.0.0.1:"+port+"/", SHOTS=process.env.SHOTS;
(async()=>{
 const srv=spawn("python3",["-u","-m","http.server",port,"--bind","127.0.0.1","--directory",path.join(__dirname,"test-site")]);
 let b;
 try{
  await require("./serveur_essai").pret(srv, port); b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
  async function page(width){
   const p=await b.newPage({viewport:{width,height:width===375?667:900},reducedMotion:"reduce",deviceScaleFactor:SHOTS?2:1}); p.setDefaultTimeout(7500); p.errors=[];
   p.on("pageerror",e=>p.errors.push(e.message));
   await p.route("**/*",r=>r.request().url().startsWith(url)?r.continue():r.abort());
   await p.addInitScript(()=>{window.speechSynthesis=undefined;localStorage.setItem("sb-test-auth-token",JSON.stringify({access_token:"x"}));});
   return p;
  }
  async function open(query,width){
   const p=await page(width);
   await p.goto(url+"enseignants-test.html?teacher=1&role=teacher&pedago=1"+(query||""));
   await p.locator(".pb-kid").first().waitFor();
   await p.waitForFunction(()=>!!window.CalcTeacher&&document.querySelectorAll(".pb-kid").length>=14);
   return p;
  }
  async function kid(p,name){ if(await p.locator(".pb-fback").count()) await p.locator(".pb-fback").click(); await p.locator(".pb-kid",{hasText:name}).first().click(); await p.locator(".pb-c1reg").waitFor(); }
  async function refresh(p){ if(await p.locator(".pb-fback").count()) await p.locator(".pb-fback").click(); await p.getByRole("button",{name:/Actualiser/}).first().click(); await p.waitForTimeout(400); await p.locator(".pb-kid").first().waitFor(); }
  const card=(p,t)=>p.locator(".pb-c1card",{hasText:t}).first();
  /* touche le rond d’une étape (titre) et rend { activité: texte du rang } de la carte */
  async function step(p,subject,title){
   const c=card(p,subject); await c.locator('.pb-cs[title^="'+title+'"]').first().click();
   return card(p,subject).locator(".pb-cact").evaluateAll(a=>{var o={};a.forEach(x=>{var s=x.querySelector(".pb-ctry");o[x.firstChild.textContent.replace(/[^A-Za-zÀ-ÿ’ ]/g,"").trim()]=s?s.textContent:null;});return o;});
  }
  const shot=async(p,name)=>{ if(SHOTS) await p.screenshot({path:path.join(SHOTS,name+".png"),fullPage:true}); };

  /* ===== profils fictifs ===== */
  const setup=()=>{
   var now=Date.now(), H=3600e3, P=window.__auth.progress.p0.progress, n=0;
   function res(sound,k,src,mclm,ago,x){ return Object.assign({id:"t"+(++n),sound:sound,k:k,src:src,mclm:mclm,ts:now-ago*H},x||{}); }
   /* Lucas (Français). Compteur du Zoo (cnt) : J’écoute « l » validé en 2 séries, « f » en 5 séries, « ch » en 30 ; J’écris « l » du 1er coup, « f » au 4e essai (tries gonflé par des séries rejouées) */
   P.listen={cnt:1,passes:{l:2,f:2,ch:2},done:{l:true,f:true,ch:true},first:{l:2,f:5,ch:30},att:{s:3},unk:{},tries:60};
   P.dictee={cnt:1,passes:{l:1,f:1,ch:1},done:{l:true,f:true,ch:true},first:{l:1,f:4},att:{},unk:{},tries:19};          /* « ch » : validé avant le compteur, sans preuve */
   /* J’entends : ancien élève, total = réussites → rang prouvé sans compteur ; Je comprends : ancien élève avec 3 séries de trop → incomplet */
   P.phono={passes:{l:1,f:1,ch:1},done:{l:true,f:true,ch:true},tries:3};
   P.compr={passes:{l:1},done:{l:true},tries:4};
   /* Je lis « l » : syllabes = 2 échecs, 1 lecture trop courte, réussite (4e), puis 2 lectures rejouées ; mots = lecture en un passage ; texte = validé par l’enseignant
      « f » : syllabes réussies du 1er coup, mots = 30e lecture réussie, texte = niveau retiré par l’enseignant (void) */
   P.results=P.results.filter(function(r){return r.sound!=="l"&&r.sound!=="f"&&r.sound!=="ch";}).concat([
    res("l","s","train",5,90),res("l","s","train",8,80),res("l","s","train",40,70,{short:true}),res("l","s","train",40,60),res("l","s","train",3,50),res("l","s","train",45,40),
    res("l","t","adj",30,30,{adj:true}),
    res("f","s","train",40,29)]);
   for(var i=0;i<29;i++) P.results.push(res("f","m","train",2,28-i*0.5));
   P.results.push(res("f","m","train",60,10),res("f","m","train",1,9),res("f","t","eval",50,8,{void:true}),res("f","t","train",50,7));
   P.readOnce={"l:m":true}; P.reviews=(P.reviews||[]).concat([{id:"one1",sid:"p0",sound:"l",kind:"m",single:true,ts:now-20*H}]);
   /* lea (Maths) */
   function pg(ms){ return new Date(ms).toISOString().slice(0,19)+"+00"; }
   var hist=[], t0=now-200*H, k=0; function h(key,ok){ hist.push({t:pg(t0+(++k)*H),k:key,c:ok?9:4,n:10,ok:ok}); }
   h("nombres:n0",true);                                                         /* 1er coup */
   h("addition:a0",false);h("addition:a0",false);h("addition:a0",false);h("addition:a0",true);h("addition:a0",false);h("addition:a0",true);   /* 4e essai, puis 2 séries rejouées */
   h("addition:a1",false);h("addition:a1",true);                                 /* fin des 30 séries de « +1 et +2 » : 28 échecs sortis du journal */
   h("nombres:n1",true);                                                         /* « 0 à 10 » : 5 séries, 2 réussites, une seule dans le journal */
   h("soustraction:s0",false);h("soustraction:s0",false);                        /* jamais réussie */
   window.__lab.teacherProgress={s1:{levels:{
     "nombres:n0":{r:1,q:10,c:9,ok:1},"addition:a0":{r:6,q:60,c:40,ok:2},"addition:a1":{r:30,q:300,c:140,ok:1},
     "nombres:n1":{r:5,q:50,c:30,ok:2},"addition:a2":{r:3,q:30,c:28,ok:3},"soustraction:s0":{r:2,q:20,c:8,ok:0}},hist:hist}};
  };

  /* ===== Ma classe → élève → fiche (ordinateur) ===== */
  let p=await open("",1280);
  await p.evaluate(setup); await refresh(p);
  await kid(p,"Lucas");
  let t=await step(p,"Français","Son « l »");
  A.equal(t["J’entends un son dans un mot"],"Réussi du 1er coup");                    /* ancien élève, prouvé par les totaux */
  A.equal(t["J’associe ce que j’entends à son écriture"],"Validé en 2 séries (2 réussites demandées)");
  A.equal(t["J’encode"],"Réussi du 1er coup");
  A.equal(t["Je décode"],"syllabes : au 4e essai · mots : du 1er coup · texte : validé par l’enseignant");   /* un rang par niveau, lecture trop courte comptée, lectures rejouées non comptées */
  A.equal(t["Je lis et je comprends"],undefined);                             /* pas de « Je comprends » pour ce son : rien d’affiché */
  A.match(await card(p,"Français").innerText(),/Essais = séries terminées jusqu’à la première réussite/);
  await shot(p,"fiche-1280-francais-l");
  t=await step(p,"Français","Son « f »");
  A.equal(t["J’associe ce que j’entends à son écriture"],"Validé en 5 séries (2 réussites demandées)");
  A.equal(t["J’encode"],"Réussi au 4e essai");                     /* les 15 séries rejouées ensuite (tries) ne changent rien */
  A.equal(t["Je décode"],"syllabes : du 1er coup · mots : au 30e essai · texte : historique incomplet");
  await shot(p,"fiche-1280-francais-f");
  t=await step(p,"Français","Son « ch »");
  A.equal(t["J’associe ce que j’entends à son écriture"],"Validé en 30 séries (2 réussites demandées)");
  A.equal(t["J’encode"],"Historique incomplet");
  t=await step(p,"Français","Son « s »");
  A.equal(t["J’associe ce que j’entends à son écriture"],null);                                    /* 3 séries terminées, pas encore réussi : aucun rang */
  /* autre élève, données d’origine du faux serveur (avant le compteur) : rien d’inventé */
  await kid(p,"Inaya"); t=await step(p,"Français","Son « l »");
  A.equal(t["J’associe ce que j’entends à son écriture"],"Historique incomplet"); A.equal(t["J’entends un son dans un mot"],"Compté fait sans série");
  /* Maths : tentatives distinctes de celles du Français */
  await kid(p,"lea");
  t=await step(p,"Maths","Nombres de 0 à 5"); A.equal(t["Réussie"],"Réussi du 1er coup");
  t=await step(p,"Maths","Additions jusqu’à 5"); A.equal(t["Réussie"],"Réussi au 4e essai");
  A.match(await card(p,"Maths").innerText(),/Essais = séries terminées jusqu’à la première série réussie/);
  await shot(p,"fiche-1280-maths-4e");
  t=await step(p,"Maths","+1 et +2"); A.equal(t["Réussie"],"Réussi au 30e essai");
  t=await step(p,"Maths","0 à 10"); A.equal(t["Réussie"],"Historique incomplet");
  await shot(p,"fiche-1280-maths-incomplet");
  t=await step(p,"Maths","Additions jusqu’à 10"); A.equal(t["Réussie"],"Réussi du 1er coup");   /* 3 séries, 3 réussites */
  t=await step(p,"Maths","Soustractions jusqu’à 5"); A.equal(t["Pas encore réussie"],null); A.equal(Object.keys(t).some(k=>/Réussi/.test(k)),false);
  /* actualisation : une série rejouée et ratée après la réussite ne change pas le rang ; une première réussite au 3e essai apparaît */
  await p.evaluate(()=>{ var q=window.__lab.teacherProgress.s1, now=new Date().toISOString().slice(0,19)+"+00";
   q.levels["addition:a0"].r=7; q.hist.push({t:now,k:"addition:a0",c:2,n:10,ok:false});
   q.levels["soustraction:s0"]={r:3,q:30,c:17,ok:1}; q.hist.push({t:now,k:"soustraction:s0",c:9,n:10,ok:true});
   var L=window.__auth.progress.p0.progress.listen; L.first.s=4; L.passes.s=2; L.done.s=true; delete L.att.s; L.tries=70; });
  await refresh(p); await kid(p,"lea");
  t=await step(p,"Maths","Additions jusqu’à 5"); A.equal(t["Réussie"],"Réussi au 4e essai");
  t=await step(p,"Maths","Soustractions jusqu’à 5"); A.equal(t["Réussie"],"Réussi au 3e essai");
  await kid(p,"Lucas"); t=await step(p,"Français","Son « s »"); A.equal(t["J’associe ce que j’entends à son écriture"],"Validé en 4 séries (2 réussites demandées)");
  A.deepEqual(p.errors,[]); await p.close();

  /* ===== téléphone 375 × 667 ===== */
  p=await open("",375); await p.evaluate(setup); await refresh(p);
  await kid(p,"Lucas"); t=await step(p,"Français","Son « l »"); A.equal(t["Je décode"],"syllabes : au 4e essai · mots : du 1er coup · texte : validé par l’enseignant");
  A.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),true);   /* pas de défilement horizontal de la page */
  await shot(p,"fiche-375-francais");
  await kid(p,"lea"); t=await step(p,"Maths","+1 et +2"); A.equal(t["Réussie"],"Réussi au 30e essai");
  A.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),true);
  await shot(p,"fiche-375-maths");
  A.deepEqual(p.errors,[]); await p.close();

  /* ===== parcours GS : séries jusqu’à la validation, dans le détail (pas d’étapes dans la carte) ===== */
  p=await open("&gs=1",1280); await kid(p,"Alya");
  await p.getByRole("button",{name:/Fiche PDF · détail/}).click();
  const gsT=await p.locator(".pb-gscard").first().evaluate(c=>{return c.textContent;});
  A.match(gsT,/validée en 2 séries/);
  A.deepEqual(p.errors,[]); await p.close();

  /* ===== Zoo de l’élève : le compteur (séries terminées seulement, arrêt à la réussite) ===== */
  p=await page(1024);
  await p.goto(url+"zoo-test.html?sanscadeau=1"); await p.waitForSelector(".home-hero .home-next");
  const run=(fail,quit)=>p.evaluate(([f,q])=>{ const z=window.__t, sid=z.getData().sel.sid; z.show("phono"); z.phonoStart(sid,"voy"); if(q){ z.show("home"); return null; } z.PH.run.failed=f; z.phonoEnd(); const X=z.getData().phono[sid]; return JSON.parse(JSON.stringify(X)); },[fail,!!quit]);
  let X=await run(5); A.equal(X.cnt,1); A.equal(X.att.voy,1); A.equal(X.first.voy,undefined);      /* série ratée terminée */
  A.equal(await run(0,true),null);                                                                /* série ouverte puis quittée : rien */
  X=await run(5); A.equal(X.att.voy,2);
  X=await run(0); A.equal(X.first.voy,3); A.equal(X.att.voy,undefined); A.equal(X.tries,3);       /* réussie au 3e essai */
  X=await run(0); X=await run(5); A.equal(X.first.voy,3); A.equal(X.att.voy,undefined); A.equal(X.tries,5);   /* rejouée après la réussite : rang inchangé */
  /* le rang survit à l’enregistrement et au rechargement (nettoyage listenClean) */
  X=await p.evaluate(async()=>{ const z=window.__t, d=z.getData(), sid=d.sel.sid, c=JSON.parse(JSON.stringify(d.phono[sid])); c.first.zz=5000; c.inconnu=1; return z.listenClean(c); });
  A.equal(X.first.voy,3); A.equal(X.first.zz,undefined); A.equal(X.inconnu,undefined); A.equal(X.cnt,1);
  A.equal((await p.evaluate(()=>window.__t.listenClean({passes:{a:1},done:{a:true},tries:1,first:{a:1}}))).first,undefined);   /* sans comptage commencé : rien n’est gardé */
  /* ancien élève avec des séries ratées non rattachées à un son : rien n’est inventé pour les sons qu’il a pu essayer, les sons lointains seront comptés */
  X=await p.evaluate(()=>{ const z=window.__t, d=z.getData(), sid=d.sel.sid; d.phono[sid]={passes:{},done:{},tries:2}; z.show("phono"); z.phonoStart(sid,"voy"); z.PH.run.failed=0; z.phonoEnd(); var o=JSON.parse(JSON.stringify(d.phono[sid])); o.far=d.sounds[d.sounds.length-1].id; return o; });
  A.equal(X.cnt,1); A.equal(X.first.voy,undefined); A.equal(X.unk[X.far],undefined);
  A.deepEqual(p.errors,[]); await p.close();
  console.log("OK tentatives avant réussite : fiche Français, Maths, GS, actualisation, téléphone, compteur du Zoo");
 } finally { if(b) await b.close(); srv.kill(); }
})().catch(e=>{console.error(e);process.exit(1);});
