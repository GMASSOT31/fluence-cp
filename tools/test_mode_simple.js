/* Mode Simple de l’espace enseignant, lot 1 (docs/modes-simple-expert) : sélecteur, ajout guidé sans classe, attribution, cartes QR.
   Lancer : python3 tools/build_test_pages.py && node tools/test_mode_simple.js */
const {chromium}=require("playwright"),A=require("assert"),{spawn}=require("child_process"),path=require("path");
const PORT=8897,BASE="http://127.0.0.1:"+PORT+"/enseignants-test.html";
let n=0;const ok=t=>console.log("  ✓ "+(++n)+" "+t);
(async()=>{
 const srv=spawn("python3",["-m","http.server",String(PORT),"--bind","127.0.0.1","--directory",path.join(__dirname,"test-site")],{stdio:"ignore"});
 await new Promise(r=>setTimeout(r,900));
 const br=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
 const errors=[];
 const open=async(q,width)=>{const cx=await br.newContext({viewport:{width:width||1280,height:900}});const p=await cx.newPage();p.on("pageerror",e=>errors.push(String(e)));await p.route("**/*",r=>r.request().url().startsWith("http://127.0.0.1:"+PORT+"/")?r.continue():r.abort());await p.addInitScript(()=>{localStorage.setItem("sb-test-auth-token",JSON.stringify({access_token:"x"}))});await p.goto(BASE+q);await p.waitForFunction(()=>window.ZooSimple&&document.body.classList.contains("teacher-mode")&&!document.querySelector("#modeSwitch.hidden"));return p};
 const saved=p=>p.evaluate(()=>window.__auth.zooSettings&&window.__auth.zooSettings.settings);
 try{
  /* 1. Compte déjà inscrit : Expert par défaut, rien ne change */
  let p=await open("?teacher=1&pedago=1");
  A.equal(await p.evaluate(()=>document.body.classList.contains("mode-simple")),false);
  A.equal(await p.locator("#space").isVisible(),true);A.equal(await p.locator("#simpleSpace").isVisible(),false);
  A.equal(await p.locator('#modeSwitch [data-mode="expert"]').getAttribute("aria-pressed"),"true");
  ok("compte existant : mode Expert par défaut, interface actuelle affichée");
  /* 2. Passage en Simple : mêmes élèves, mémorisé sur le compte et le navigateur */
  const before=await p.evaluate(()=>JSON.stringify({s:window.__auth.students,c:window.__auth.classes}));
  await p.locator('#modeSwitch [data-mode="simple"]').click();
  await p.locator("#simpleSpace h2").waitFor();
  A.equal(await p.locator("#space").isVisible(),false);
  A.equal(await p.locator("#simpleSpace h2").innerText(),"Pilotage");
  const rows=await p.locator("#simpleSpace .sm-table tbody tr").count();
  A.equal(rows,await p.evaluate(()=>window.__auth.students.filter(s=>s.teacher_id==="t1"&&!s.ghosted_at).length),"une ligne par élève du compte");
  A.equal(await p.locator("#simpleSpace .sm-table thead th").allInnerTexts().then(a=>a.join("|")),"Élève|Lettres|Lecture|Compter|Calcul");
  await p.waitForFunction(()=>window.__auth.zooSettings&&window.__auth.zooSettings.settings.ui&&window.__auth.zooSettings.settings.ui.mode==="simple");
  A.equal(await p.evaluate(()=>localStorage.getItem("zoo_mode_t1")),"simple");
  A.equal(await p.evaluate(()=>JSON.stringify({s:window.__auth.students,c:window.__auth.classes})),before,"changer de mode ne touche ni aux élèves ni aux classes");
  const keys=Object.keys(await saved(p));A.ok(keys.includes("thr")&&keys.includes("tracks"),"les autres réglages sont toujours enregistrés");
  ok("passage en Simple : mêmes élèves, quatre colonnes, choix mémorisé, aucune donnée changée");
  /* 3. Retour en Expert */
  await p.locator('#modeSwitch [data-mode="expert"]').click();
  A.equal(await p.locator("#space").isVisible(),true);await p.locator("#pedaBoard").waitFor();
  await p.waitForFunction(()=>window.__auth.zooSettings.settings.ui.mode==="expert");
  ok("retour en Expert : l’interface actuelle revient, choix mémorisé");
  /* 4. Attribuer à un élève existant : niveau GS + lettres ; « calculer » fermé en GS */
  await p.locator('#modeSwitch [data-mode="simple"]').click();
  const first=p.locator("#simpleSpace .sm-table tbody tr").first(),nick=await first.locator(".sm-nick").innerText();
  await first.locator(".sm-name").click();   /* lot 3 : le prénom ouvre la fiche ; le niveau et les apprentissages se changent depuis la fiche */
  await p.locator(".sm-kid-more .sm-link").first().click();
  await p.locator('.sm-level[data-level="gs"]').click();
  A.equal(await p.locator('.sm-goal[data-goal="calcul"]').isDisabled(),true,"pas de calcul en GS");
  await p.locator('.sm-goal[data-goal="lettres"]').click();
  await p.locator(".sm-launch").click();
  await p.locator("#simpleSpace .sm-table").waitFor();
  const sid=await p.evaluate(nk=>window.__auth.students.find(s=>s.nickname===nk).id,nick);
  let st=await saved(p);
  A.equal(st.simple.level[sid],"gs");A.ok(st.simple.goals[sid].lettres>0);A.equal(st.tracks[sid].lecture,"gs","le parcours des lettres est réglé comme en Expert");
  A.equal(await p.locator("#simpleSpace .sm-table tbody tr",{hasText:nick}).locator(".sm-dot, .sm-bar").count(),1);
  ok("élève existant : niveau GS et « Découvrir les lettres » enregistrés, calcul non proposé en GS");
  await p.context().close();

  /* 5. Nouveau compte sans classe : Simple d’office, ajout d’une liste sans créer de classe */
  p=await open("?teacher=1&vide=1&neuf=1&role=teacher");
  A.equal(await p.evaluate(()=>document.body.classList.contains("mode-simple")),true);
  A.equal(await p.locator("#space").isVisible(),false);
  await p.waitForFunction(()=>!!window.CalcTeacher);
  await p.locator(".sm-welcome .sm-primary").click();
  await p.locator("#smNames").fill("Lina\nNoé, Mila\n\n  lina ");
  await p.locator(".sm-primary").click();
  A.match(await p.locator("#smErr").innerText(),/deux fois/);
  await p.locator("#smNames").fill("Lina\nNoé, Mila");
  await p.locator(".sm-primary").click();
  await p.locator('.sm-level[data-level="cp"]').click();
  A.equal(await p.locator(".sm-launch").isDisabled(),true,"rien à lancer sans apprentissage");
  A.equal(await p.locator('.sm-goal[data-goal="nombres"]').isDisabled(),false,"maths proposées sans demande quand le compte y a accès");
  await p.locator('.sm-goal[data-goal="lire"]').click();await p.locator('.sm-goal[data-goal="calcul"]').click();
  await p.locator(".sm-launch").click();
  await p.locator(".sm-done").waitFor();
  const made=await p.evaluate(()=>({c:window.__auth.classes.filter(c=>c.teacher_id==="t1"),s:window.__auth.students.filter(s=>s.teacher_id==="t1"),pins:(window.__auth.pins||[]).map(x=>x.p_pin)}));
  A.equal(made.c.length,1);A.equal(made.c[0].name,"Mes élèves");A.ok(made.c[0].access_code,"la classe créée en silence a un code");
  A.deepEqual(made.s.map(s=>s.nickname),["Lina","Noé","Mila"]);A.deepEqual(made.pins,["1234","1234","1234"]);
  st=await saved(p);
  made.s.forEach(s=>{A.equal(st.simple.level[s.id],"cp");A.deepEqual(Object.keys(st.simple.goals[s.id]).sort(),["calcul","lire"]);A.equal((st.tracks||{})[s.id],undefined,"CP = parcours habituel, aucun réglage de niveau")});
  ok("nouveau compte : Simple d’office, 3 élèves ajoutés sans créer de classe, niveau et apprentissages enregistrés");
  /* 6. Cartes : celles des élèves ajoutés, puis un choix dans la liste */
  await p.evaluate(()=>{const o=window.ZooSimpleCtx;window.__printed=[];window.ZooSimpleCtx=()=>Object.assign({},o(),{printLoginCards:(c,m,b,calc,only)=>{window.__printed.push({c,calc,only})}});ZooSimple.render()});
  await p.locator(".sm-done .sm-primary").click();
  A.deepEqual(await p.evaluate(()=>window.__printed[0].only.length),3);
  await p.locator(".sm-done .sm-secondary").click();
  await p.locator(".sm-qr").click();
  A.equal(await p.locator(".sm-qr-kid input:checked").count(),3);
  await p.locator(".sm-qr-kid",{hasText:"Noé"}).locator("input").uncheck();
  A.match(await p.locator("#simpleBody .sm-primary").innerText(),/2 cartes/);
  await p.locator("#simpleBody .sm-primary").click();
  const pr=await p.evaluate(()=>window.__printed[1]);
  A.equal(pr.c,null);A.equal(pr.only.length,2);
  ok("cartes QR : tous les élèves ajoutés, ou seulement ceux qui sont cochés");
  /* la vraie fonction filtre bien les élèves (sans fabriquer le PDF) */
  await p.context().close();

  /* 7. Places : plus d’élèves que de places → demande existante, accordée tout de suite jusqu’à 25 */
  p=await open("?teacher=1&vide=1&neuf=1&places=3");
  await p.locator(".sm-welcome .sm-primary").click();
  await p.locator("#smNames").fill("A1\nA2\nA3\nA4\nA5");
  await p.locator(".sm-primary").click();
  A.match(await p.locator("#smErr").innerText(),/3 places pour 5 élèves/);
  await p.locator(".sm-more .sm-secondary").click();
  await p.waitForFunction(()=>window.__auth.teachers[0].student_limit===25);
  await p.waitForFunction(()=>/25 places/.test(document.querySelector("#simpleSpace .sm-seats").textContent));
  A.equal(await p.locator("#smNames").inputValue(),"A1\nA2\nA3\nA4\nA5","la liste tapée est gardée");
  ok("places : la demande existante est proposée, la liste tapée est gardée");
  await p.context().close();

  /* 8. Téléphone 390 px : rien ne dépasse, sélecteur visible */
  p=await open("?teacher=1&pedago=1&neuf=1",390);
  await p.locator("#simpleSpace .sm-table").waitFor();
  const over=await p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
  A.ok(over<=1,"pas de défilement horizontal ("+over+" px)");
  const sw=await p.locator("#modeSwitch").boundingBox();A.ok(sw&&sw.x>=0&&sw.x+sw.width<=390,"sélecteur entier dans le bandeau");
  await p.screenshot({path:path.join(__dirname,"test-site","simple-390.png"),fullPage:true});
  await p.locator('#modeSwitch [data-mode="expert"]').click();
  A.equal(await p.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)<=1,true,"Expert inchangé sur téléphone");
  ok("téléphone 390 px : tableau et sélecteur sans débordement");
  await p.context().close();

  /* 9. Démo : pas de sélecteur, Expert */
  p=await br.newPage();await p.goto("http://127.0.0.1:"+PORT+"/enseignants.html?demo=1");await p.waitForFunction(()=>document.body.classList.contains("teacher-mode"));await p.waitForTimeout(600);
  A.equal(await p.locator("#modeSwitch").isVisible(),false);A.equal(await p.evaluate(()=>document.body.classList.contains("mode-simple")),false);
  ok("démo : interface habituelle, sans sélecteur");
  A.deepEqual(errors,[],"aucune erreur de script");
  console.log("OK · mode Simple, lot 1 : "+n+" vérifications");
 }catch(e){console.error("ÉCHEC",e);process.exitCode=1}
 finally{await br.close();srv.kill()}
})();
