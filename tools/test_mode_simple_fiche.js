/* Mode Simple, lot 3 : tableau de pilotage avec barres, fiche d’un élève, « −1 / +1 », ajout d’un apprentissage, profil, encouragements.
   Lancer : python3 tools/build_test_pages.py && node tools/test_mode_simple_fiche.js      Faux serveurs seulement. */
const {chromium}=require("playwright"),A=require("assert"),{spawn}=require("child_process"),path=require("path");
const E=require(path.join(__dirname,"..","calcul","engine.js"));
const PORT=8896,BASE="http://127.0.0.1:"+PORT+"/enseignants-test.html";
let n=0;const ok=t=>console.log("  ✓ "+(++n)+" "+t);
(async()=>{
 const srv=spawn("python3",["-m","http.server",String(PORT),"--bind","127.0.0.1","--directory",path.join(__dirname,"test-site")],{stdio:"ignore"});
 await new Promise(r=>setTimeout(r,900));
 const br=await chromium.launch();
 const errors=[];
 const open=async(q,width,seed)=>{const cx=await br.newContext({viewport:{width:width||1280,height:900}});const p=await cx.newPage();p.on("pageerror",e=>errors.push(String(e)));
  await p.route("**/*",r=>r.request().url().startsWith("http://127.0.0.1:"+PORT+"/")?r.continue():r.abort());
  await p.addInitScript(()=>{try{localStorage.setItem("sb-test-auth-token",JSON.stringify({access_token:"x"}))}catch(e){}});
  await p.goto(BASE+q);await p.waitForFunction(()=>window.__auth&&window.ZooSimple&&document.querySelector("#modeSwitch"));await p.waitForTimeout(1500);
  if(seed)await p.evaluate(seed);
  await p.locator('#modeSwitch [data-mode="simple"]').click();
  await p.locator("#simpleSpace .sm-table").waitFor();await p.waitForFunction(()=>document.querySelectorAll("#simpleSpace .sm-pct").length>0,null,{timeout:15000});
  return p;};
 const saved=p=>p.evaluate(()=>JSON.parse(JSON.stringify(window.__auth.zooSettings.settings)));
 const sidOf=(p,nk)=>p.evaluate(k=>window.__auth.students.find(s=>s.nickname===k).id,nk);
 const kid=async(p,nk)=>{await p.locator("#simpleSpace .sm-table tbody tr",{hasText:nk}).first().locator(".sm-name").click();await p.locator(".sm-kid-head").waitFor();};
 const row=(p,g)=>p.locator(".sm-grow",{has:p.locator("strong",{hasText:g})});
 const stat=(p,sid,g)=>p.evaluate(([s,g])=>{const o=window.ZooSimple.stat(s,g);return{lock:o.lock,cur:o.cur,total:o.total,done:o.done,light:o.light,pct:o.pct,label:o.label,lock:o.lock,flags:o.flags.map(f=>f.t),keys:(o.lad||[]).map(x=>x.key),oks:(o.lad||[]).map(x=>!!x.ok),order:o.order||null,valid:o.r?Object.keys(o.r.valid).filter(k=>o.r.valid[k]):null}},[sid,g]);
 try{
  /* 1. enseignant réglé en Expert qui passe en Simple : colonnes tirées du parcours réel, pourcentages réels */
  let p=await open("?teacher=1&pedago=1");
  const lea=await sidOf(p,"lea"),amine=await sidOf(p,"Amine");
  A.equal(await p.locator("#simpleSpace .sm-table thead th").allInnerTexts().then(a=>a.join("|")),"Élève|Lettres|Lecture|Compter|Calcul");
  const sh=await p.evaluate(s=>window.ZooSimple.shown(s),lea);
  A.deepEqual(sh,{ids:["lire","nombres","calcul"],derived:true});
  const sN=await stat(p,lea,"nombres");
  A.equal(sN.total,E.ladder(E.gradeSteps("cp",{},null,null,[]),"nombres").length);A.equal(sN.done,sN.oks.filter(Boolean).length);A.equal(sN.pct,Math.round(sN.done*100/sN.total));
  A.equal(await p.locator("#simpleSpace .sm-table tbody tr",{hasText:"lea"}).first().locator("td").nth(2).locator(".sm-pct").innerText(),sN.pct+"%");
  A.ok(await p.locator("#simpleSpace .sm-table tbody tr",{hasText:"Amine"}).locator(".sm-flag").innerText().then(t=>/À aider/.test(t)));
  A.equal(await p.locator("#simpleSpace .sm-web, #simpleSpace svg.pb-web").count(),0,"pas de radar sur le tableau");
  ok("Expert → Simple : colonnes tirées du parcours réel, pourcentages = étapes réussies ÷ étapes du parcours, signal « À aider », pas de radar sur le tableau");

  /* 2. fiche : barres, étape de reprise, « −1 / +1 » bornés en maths */
  await kid(p,"lea");
  A.equal(await p.locator(".sm-grow").count(),3);
  A.match(await row(p,"Compter").locator(".sm-grow-step").innerText(),new RegExp("Étape "+(sN.cur+1)+" sur "+sN.total));
  A.equal(await row(p,"Compter").locator(".sm-mv").first().isDisabled(),sN.cur===0,"−1 grisé à la première étape");
  const before=await p.evaluate(()=>JSON.stringify(window.__auth.progress));
  await row(p,"Compter").locator(".sm-mv.plus").click();
  await p.waitForFunction(s=>{const z=window.__auth.zooSettings.settings.simple;return z&&z.start&&z.start[s]&&z.start[s].nombres},lea);
  let st=await saved(p),s2=await stat(p,lea,"nombres");
  A.equal(st.simple.start[lea].nombres.id,sN.keys[sN.cur+1].split(":")[1]);A.ok(!st.simple.start[lea].nombres.again);
  A.ok(s2.cur>sN.cur&&s2.done===sN.done&&s2.light===0,"+1 : une étape passée, ni validée ni comptée");
  A.equal(s2.pct,sN.pct,"le pourcentage ne bouge pas avec +1");
  A.match(await p.locator("#simpleMsg").innerText(),/sans être validée/);
  /* le Zoo de Calcul de l’élève applique ce départ : l’étape passée n’est plus proposée */
  const prog={};sN.keys.forEach((k,i)=>{if(sN.oks[i])prog[k]={ok:1}});
  const m1=E.mission({},prog,null,null,null,{nombres:st.simple.start[lea].nombres.id});
  A.ok(m1.skipped.indexOf(sN.keys[sN.cur])>=0,"étape passée chez l’élève");
  ok("fiche maths : « +1 » passe exactement une étape (jamais validée, pourcentage inchangé), le Zoo de l’élève la saute");
  /* −1 jusqu’à une étape déjà réussie : elle est à rejouer, la réussite reste */
  let guard=0,cur=s2;
  while(guard++<6){await row(p,"Compter").locator(".sm-mv").first().click();await p.waitForTimeout(250);const nx=await stat(p,lea,"nombres");const ag=await p.evaluate(s=>!!window.pedaSimple.start[s].nombres.again,lea);cur=nx;if(ag||nx.cur===0)break;}
  await p.waitForFunction(s=>{const z=window.__auth.zooSettings.settings.simple.start[s].nombres;return JSON.stringify(z)===JSON.stringify(window.pedaSimple.start[s].nombres)},lea);
  st=await saved(p);const again=st.simple.start[lea].nombres.again;
  A.ok(again,"« −1 » sur une étape réussie : à rejouer");
  const kAgain=Object.keys(again)[0];A.ok(sN.oks[sN.keys.indexOf(kAgain)],"l’étape à rejouer était réussie");
  A.equal(cur.done,sN.done,"la réussite reste comptée");A.match(await p.locator("#simpleMsg").innerText(),/rejouer.*réussite reste/);
  const prog2={};sN.keys.forEach((k,i)=>{if(sN.oks[i])prog2[k]={ok:again[kAgain]}});
  const red=E.gradeSteps("cp",{},null,null,[]).filter(x=>E.toRedo({again},prog2,x.act+":"+x.id)).map(x=>x.act+":"+x.id);
  A.deepEqual(red,[kAgain]);prog2[kAgain].ok++;A.equal(E.toRedo({again},prog2,kAgain),false,"une réussite de plus : l’étape n’est plus à rejouer");
  A.equal(await p.evaluate(()=>JSON.stringify(window.__auth.progress)),before,"aucune progression d’élève modifiée");
  ok("« −1 » sur une étape déjà réussie : à rejouer une fois (again), réussite conservée, aucune progression effacée");

  /* 3. lecture : « +1 » = étape de départ existante (settings.start) ; « −1 » sur un son validé = lecture redonnée */
  await p.locator(".sm-back").click();await kid(p,"Amine");
  const a0=await stat(p,amine,"lire");
  await row(p,"Lecture").locator(".sm-mv.plus").click();
  await p.waitForFunction(s=>{const z=window.__auth.zooSettings.settings.start;return z&&z[s]},amine);
  st=await saved(p);A.equal(st.start[amine].son,a0.order[a0.cur+1]);
  const a1=await stat(p,amine,"lire");A.equal(a1.cur,a0.cur+1);A.equal(a1.done,a0.done);
  await row(p,"Lecture").locator(".sm-mv").first().click();await p.waitForTimeout(300);
  const a2=await stat(p,amine,"lire");A.equal(a2.cur,a0.cur,"−1 revient d’exactement une étape");
  await row(p,"Lecture").locator(".sm-mv").first().click();await p.waitForTimeout(400);
  const msg3=await p.locator("#simpleMsg").innerText();
  await p.waitForTimeout(2500);
  st=await saved(p);const prev=a0.order[a0.cur-1];if(process.env.DEBUG)console.log(msg3,JSON.stringify(st.assign),JSON.stringify(st.start),prev,a0.valid);
  if(a0.valid.indexOf(prev)>=0){const asg=[].concat(st.assign[amine]||[]);A.ok(asg.some(x=>x.type==="read"&&x.sons.indexOf(prev)>=0),"lecture du son validé redonnée");A.equal((await stat(p,amine,"lire")).done,a0.done);}
  else A.equal(st.start[amine].son,prev);
  ok("fiche lecture : « +1 » pose l’étape de départ, « −1 » revient d’une étape ; sur un son validé, sa lecture est redonnée sans rien effacer");

  /* 4. encouragements : exactement +1 par action */
  const g0=await p.evaluate(()=>window.__auth.gifts.length);
  await p.locator(".sm-gift").first().click();await p.waitForFunction(g=>window.__auth.gifts.length===g+1,g0);
  A.deepEqual(await p.evaluate(()=>{const g=window.__auth.gifts[window.__auth.gifts.length-1];return[g.p_student,g.p_amount]}),[amine,1]);
  await p.waitForTimeout(300);A.match(await p.locator(".sm-gift").first().innerText(),/1 offerte/);
  await p.locator(".sm-gift").nth(1).click();await p.waitForTimeout(500);
  A.match(await p.locator(".sm-gift").nth(1).innerText(),/1 offerte/);
  ok("encouragements : « +1 pièce d’or » et « +1 partie » envoient exactement 1, avec retour visible");

  /* 5. profil : toiles existantes, limitées aux apprentissages de l’élève */
  await p.locator(".sm-web-btn").click();
  A.deepEqual(await p.locator(".sm-web-part h4").allInnerTexts(),["📖 Lecture"]);A.equal(await p.locator(".sm-web svg.pb-web").count(),1);
  await p.locator(".sm-back").click();await kid(p,"lea");await p.locator(".sm-web-btn").click();
  A.deepEqual(await p.locator(".sm-web-part h4").allInnerTexts(),["📖 Lecture","➕ Maths"]);
  ok("profil de compétences : toiles de l’Expert, seulement pour les apprentissages de l’élève");

  /* 6. « + » : ajouter un apprentissage sans toucher aux autres */
  await p.locator(".sm-plus-btn").click();
  A.deepEqual(await p.locator(".sm-plus-g").allInnerTexts().then(a=>a.map(t=>t.replace(/^\S+\s/,""))),["Découvrir les lettres"]);
  const tr0=JSON.stringify((await saved(p)).tracks||{});
  await p.locator(".sm-plus-g").click();
  await p.waitForFunction(s=>{const z=window.__auth.zooSettings.settings.simple;return z.goals[s]&&z.goals[s].lettres},lea);
  st=await saved(p);A.deepEqual(Object.keys(st.simple.goals[lea]).sort(),["calcul","lettres","lire","nombres"]);
  A.equal(JSON.stringify(st.tracks||{}),tr0,"les parcours ne changent pas (lecture reste en CP)");
  A.ok(st.simple.start[lea].nombres,"le point de reprise posé avant est gardé");
  ok("« + » : un apprentissage ajouté, les autres et leurs points de reprise inchangés");
  await p.context().close();

  /* 7. test de positionnement : étapes passées en teinte claire, comptées ; départ à confirmer ; « C’est bon » */
  p=await open("?teacher=1&pedago=1",1280,()=>{const pr=window.__auth.progress;const id=window.__auth.students.find(s=>s.nickname==="Jade").id;
   pr[id].progress={place:{lire:{res:{id:"m",i:8,n:46,sure:false,top:false,why:"ok",d:["wide"],q:12,ts:Date.now()-1000}}}};});
  const jade=await sidOf(p,"Jade"),j=await stat(p,jade,"lire");
  A.ok(j.light>0&&j.done===0,"étapes d’avant le départ : en teinte claire");A.equal(j.pct,Math.round(j.light*100/j.total));
  A.equal(j.order[j.cur],"m");A.deepEqual(j.flags,["confirm"]);
  A.match(await p.locator("#simpleSpace .sm-table tbody tr",{hasText:"Jade"}).locator(".sm-flag").innerText(),/À confirmer/);
  await kid(p,"Jade");
  A.match(await p.locator(".sm-grow-light").innerText(),/passées par le test/);
  A.ok(await p.locator(".sm-bar-light").first().evaluate(e=>parseFloat(e.style.width)>0));
  await p.locator(".sm-grow-flag .sm-link").click();
  await p.waitForFunction(s=>{const z=window.__auth.zooSettings.settings.start;return z&&z[s]&&z[s].son==="m"},jade);
  A.deepEqual((await stat(p,jade,"lire")).flags,[]);
  ok("test de positionnement : étapes passées en teinte claire et comptées, « à confirmer » signalé, « C’est bon » confirme le départ");
  await p.context().close();

  /* 7 bis. GS : « −1 / +1 » des lettres = placement manuel existant du parcours (settings.paths.gs.place), d’une étape (un groupe de lettres) */
  p=await open("?teacher=1&pedago=1&gs=1");
  const alya=await sidOf(p,"Alya"),L0=await stat(p,alya,"lettres");
  A.ok(!L0.lock&&L0.total>=3,"lettres réglables en GS ("+L0.total+" étapes)");
  await kid(p,"Alya");
  A.match(await row(p,"Lettres").locator(".sm-grow-step").innerText(),new RegExp("Étape "+(L0.cur+1)+" sur "+L0.total));
  const gp=()=>p.evaluate(s=>{const z=(window.__auth.zooSettings.settings.paths||{}).gs;return z&&z.place&&z.place.students&&z.place.students[s]&&z.place.students[s].path||null},alya);
  const prog0=await p.evaluate(()=>JSON.stringify(window.__auth.progress));
  await row(p,"Lettres").locator(".sm-mv.plus").click();await p.waitForFunction(s=>{const z=(window.__auth.zooSettings.settings.paths||{}).gs;return z&&z.place&&z.place.students&&z.place.students[s]},alya);
  const L1=await stat(p,alya,"lettres"),pl1=await gp();
  A.equal(L1.cur,L0.cur+1,"+1 : exactement une étape");A.equal(L1.done,L0.done,"aucune étape validée");A.equal(L1.pct,L0.pct,"pourcentage inchangé");A.ok(pl1&&pl1.at);
  A.match(await p.locator("#simpleMsg").innerText(),/sans être validée/);
  await row(p,"Lettres").locator(".sm-mv").first().click();await p.waitForTimeout(600);
  A.equal((await stat(p,alya,"lettres")).cur,L0.cur,"−1 : retour d’une étape");
  if(L0.cur>0){await row(p,"Lettres").locator(".sm-mv").first().click();await p.waitForTimeout(600);const L3=await stat(p,alya,"lettres");A.equal(L3.cur,L0.cur-1);A.match(await p.locator("#simpleMsg").innerText(),/reprend à l’étape/);
   if(L3.cur===0)A.ok(await row(p,"Lettres").locator(".sm-mv").first().isDisabled(),"−1 grisé à la première étape");}
  A.equal(await p.evaluate(()=>JSON.stringify(window.__auth.progress)),prog0,"aucune progression d’élève modifiée");
  ok("GS, lettres : « −1 / +1 » d’une étape par le placement existant du parcours, rien validé ni effacé");
  await p.context().close();

  /* 7 ter. GS, nombres : « −1 / +1 » d’une étape du parcours GS (settings.simple.start, lu par le Zoo de l’élève et par Ma classe) */
  p=await open("?teacher=1&pedago=1",1280,()=>{const id=window.__auth.students.find(s=>s.nickname==="lea").id;window.pedaTracks=window.pedaTracks||{};window.pedaTracks[id]=Object.assign({},window.pedaTracks[id],{calcul:"gs"});});
  const lea2=await sidOf(p,"lea");
  await p.waitForFunction(s=>{const o=window.ZooSimple.stat(s,"nombres");return o.ready&&o.gs},lea2,{timeout:15000});
  const n0=await stat(p,lea2,"nombres");
  A.ok(!n0.lock,"nombres réglables en GS");A.ok(n0.total>=20&&/^gs:/.test(n0.keys[0]),"étapes du parcours GS ("+n0.total+")");
  await kid(p,"lea");
  await row(p,"Compter").locator(".sm-mv.plus").click();
  await p.waitForFunction(s=>{const z=window.__auth.zooSettings.settings.simple;return z&&z.start&&z.start[s]&&z.start[s].nombres},lea2);
  const n1=await stat(p,lea2,"nombres"),sv=await saved(p);
  A.equal(n1.cur,n0.cur+1);A.equal(n1.done,n0.done,"aucune étape validée");A.equal(sv.simple.start[lea2].nombres.id,n0.keys[n0.cur+1].split(":")[1]);
  A.equal(await p.evaluate(s=>window.CalcTeacher.summary().then(m=>m[s].cur),lea2),n1.cur,"Ma classe (Expert) lit le même départ");
  ok("GS, nombres : « +1 » d’une étape du parcours GS, rien validé, départ lu aussi par l’Expert");
  await p.context().close();

  /* 7 quater. CE1, tables : « −1 / +1 » d’une étape des tables (settings.simple.start.calcul = « mult:… », lu par le Zoo de l’élève) */
  p=await open("?teacher=1&pedago=1",1280,()=>{const id=window.__auth.students.find(s=>s.nickname==="lea").id;window.pedaTracks=window.pedaTracks||{};window.pedaTracks[id]=Object.assign({},window.pedaTracks[id],{calcul:"ce1"});});
  const lea3=await sidOf(p,"lea");
  await p.waitForFunction(s=>{const o=window.ZooSimple.stat(s,"calcul");return o.ready&&o.total>0&&(o.lad||[]).every(x=>/^mult:/.test(x.key))},lea3,{timeout:15000});
  const t0=await stat(p,lea3,"calcul");
  A.ok(!t0.lock,"tables réglables au CE1");A.equal(t0.total,67);
  await kid(p,"lea");
  A.ok(!(await row(p,"Calcul").locator(".sm-mv.plus").isDisabled()),"+1 actif pour les tables");
  await row(p,"Calcul").locator(".sm-mv.plus").click();
  await p.waitForFunction(s=>{const z=window.__auth.zooSettings.settings.simple;return z&&z.start&&z.start[s]&&z.start[s].calcul},lea3);
  const t1=await stat(p,lea3,"calcul"),sv3=await saved(p);
  A.equal(t1.cur,t0.cur+1,"+1 : exactement une étape");A.equal(t1.done,t0.done,"aucune étape validée");A.equal(sv3.simple.start[lea3].calcul.id,t0.keys[t0.cur+1]);
  const NAT=E.ce1Steps({}),mm=E.gradeMission("ce1",{},{},null,null,NAT,{},null,{calcul:sv3.simple.start[lea3].calcul.id});
  A.ok(mm.skipped.indexOf(t0.keys[t0.cur])>=0,"étape passée chez l’élève");
  await row(p,"Calcul").locator(".sm-mv").first().click();await p.waitForTimeout(600);
  A.equal((await stat(p,lea3,"calcul")).cur,t0.cur,"−1 : retour d’une étape");
  ok("CE1, tables : « −1 / +1 » d’une étape des tables, rien validé, le Zoo de l’élève saute l’étape passée");
  await p.context().close();

  /* 8. téléphone 375 × 667 : fiche sans débordement, boutons de 44 px au moins */
  p=await open("?teacher=1&pedago=1",375);
  A.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),"tableau sans débordement");
  await kid(p,"lea");
  A.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),"fiche sans débordement");
  A.ok(await p.locator(".sm-mv").first().evaluate(b=>{const r=b.getBoundingClientRect();return r.width>=44&&r.height>=44}));
  ok("téléphone 375 px : tableau et fiche sans débordement, « −1 / +1 » de 44 px au moins");
  await p.context().close();
  A.deepEqual(errors,[]);
  console.log("OK · mode Simple, pilotage et fiche : "+n+" vérifications");
 }finally{await br.close();srv.kill();}
})().catch(e=>{console.error("ECHEC :",e.message||e);process.exit(1)});
