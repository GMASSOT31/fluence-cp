/* Graphisme en classe : faux serveur et élèves fictifs uniquement.
   python3 tools/build_test_pages.py && node tools/test_graphisme.js */
const A = require("node:assert/strict"), {chromium} = require("playwright"), {spawn} = require("node:child_process"), {once} = require("node:events"), path = require("node:path");
const port = 8841, base = "http://127.0.0.1:" + port + "/";
(async () => {
const server = spawn("python3", ["-u", "-m", "http.server", port, "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")]);
let b;
try {
 await require("./serveur_essai").pret(server, port);
 b = await chromium.launch(process.env.CHROMIUM ? {executablePath:process.env.CHROMIUM,args:["--no-sandbox"]} : {});
 for (const track of ["cp", "gs"]) {
 const p=await b.newPage({viewport:{width:375,height:720},hasTouch:true,isMobile:true,reducedMotion:"reduce"});p.setDefaultTimeout(7500);
 const errors=[]; p.on("pageerror",e=>errors.push(String(e)));
 await p.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());
 await p.addInitScript(track=>{window.__teacherSettingsFixture={assign:{"s-moi":{type:"graphisme",graph:0,ts:1763400000000}},tracks:{"s-moi":{lecture:track}}}},track);
 await p.goto(base+"zoo-test.html?sanscadeau=1&auson=g");
 await p.addStyleTag({content:"#zooIntro {display:none!important}"});
 const start=p.locator(".home-hero .go-next");
 await start.waitFor();
 A.match(await start.innerText(),/Je trace des motifs/);
 const snapshot=()=>p.evaluate(()=>{const t=window.__t,s=t.getSes().sid,d=t.getData(),m=t.missionBase(s), gs=ZooGS.track(s,"lecture")==="gs";return{duc:JSON.stringify(t.ductusMine(s)),kind:m.kind,sound:m.sound&&m.sound.id,results:JSON.stringify(d.results),gs:gs ? JSON.stringify(ZooGS._mine(s)) : null}});
 const before=await snapshot();
 A.equal(Boolean(before.gs),track==="gs");
 await start.evaluate(x=>x.click());
 const c=await p.context().newCDPSession(p);
 for(const label of ["Trait vertical","Trait horizontal","Trait oblique"]){
   await p.getByText(label,{exact:true}).waitFor();
   await p.locator(".du-canvas").scrollIntoViewIfNeeded();
   const all=await p.evaluate(()=>ZooDuctus.last.geom().strokes[0]);
   const pts=all.filter((x,i)=>i%3===0||i===all.length-1)
   const tp=q=>[{x:Math.round(q[0]),y:Math.round(q[1]),id:1}];
   if(label==="Trait vertical"){
     await c.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:tp(pts.at(-1))});
     await c.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
     A.match(await p.locator("#ductus-body [role=status]").innerText(),/Reprends/);
     A.equal(await p.locator(".remed-done").count(),0);
   }
   await c.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:tp(pts[0])});
   for(const q of pts.slice(1))await c.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:tp(q)});
   await c.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
   await p.locator(".remed-done").waitFor();
   if(label!=="Trait oblique")await p.locator(".du-card .go-next").click();
 }
 await p.waitForFunction(()=>window.__srv.me.progress.remed&&window.__srv.me.progress.remed.ok); const rec=await p.evaluate(()=>window.__srv.me.progress.remed);
 A.deepEqual(Object.keys(rec.done), ["0","1","2"]); A.equal(rec.hist[0].graph,0);A.equal(rec.hist[0].type,"graphisme");A.ok(rec.ok);
 A.deepEqual(await snapshot(),before);
 await p.locator(".du-card .row").getByRole("button",{name:"Arrêter"}).click();
 A.doesNotMatch(await start.innerText(),/Je trace des motifs/);
 A.deepEqual(errors,[]);await p.close();
 console.log("Graphisme élève "+track+" : contresens refusé, trois motifs terminés au doigt, reprise inchangée.");
 }
 const teacher=await b.newPage({reducedMotion:"reduce"});teacher.setDefaultTimeout(7500);
 await teacher.route("**/*",r=>r.request().url().startsWith(base)?r.continue():r.abort());
 await teacher.addInitScript(()=>localStorage.setItem("sb-test-auth-token",JSON.stringify({access_token:"x"})));
 await teacher.goto(base+"enseignants-test.html?teacher=1&role=teacher&pedago=1");
 await teacher.addStyleTag({content:"#zooIntro {display:none!important}"});
 await teacher.locator(".pb-kid").first().click();
 await teacher.getByRole("button",{name:/Insérer un exercice/}).first().click();
 {const fr=teacher.getByRole("button",{name:/Exercice de français/});if(await fr.count())await fr.click();}
 await teacher.locator('.pb-assign .pb-tile[data-t="graphisme"]').click();
 await teacher.locator(".pb-assign").getByRole("button",{name:"Motifs répétés et alternés"}).evaluate(x=>x.click());
 await teacher.locator(".pb-assign").getByRole("button",{name:/Ajouter en position/}).evaluate(x=>x.click());
 await teacher.waitForFunction(()=>Object.values((window.__auth.zooSettings.settings||{}).assign||{}).some(a=>[].concat(a).some(x=>x.type==="graphisme"&&x.graph===2)));
 console.log("Graphisme: attribution enseignant + refus contresens, 3 tracés tactiles réels, succès enregistré, parcours et lettres inchangés.");
 await teacher.close();
 } finally { if (b) await b.close(); server.kill(); }
})().catch(e=>{console.error(e);process.exit(1)});
