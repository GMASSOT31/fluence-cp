/* Catalogue seulement : domaines et ordre inchangé sur données fictives.
   python3 tools/build_test_pages.py avant. */
const A = require("node:assert/strict"), { chromium } = require("playwright"), { spawn } = require("node:child_process"), { once } = require("node:events"), path = require("node:path");
const R = require("../catalogue-registre.js"), port = 8884, url = "http://127.0.0.1:" + port + "/";
const counts = Object.create(null);
for (const e of R.index()) { const key = R.domain(e.id); A(key && R.DOMAINS[key], e.title); counts[key] = (counts[key] || 0) + 1; }
A.deepEqual({...counts}, {phonologie:6,lettres:12,decodage:2,encodage:3,oral:3,ecrit:1,orthographe:1,evaluation:1,numeration:12,calcul:22,problemes:1,echecs:14});
const expectedGs = {syll:"phonologie",phonogs:"phonologie",trouve:"phonologie",trois:"lettres",cap:"lettres",capscript:"lettres",script:"lettres",scriptcurs:"lettres",curs:"lettres",ordre:"lettres",debut:"phonologie",fin:"phonologie",phono:"phonologie",infer:"oral",ductus:"lettres",read:"decodage",write:"encodage",maths:"maths",listen:"encodage",compr:"ecrit",decomp:"encodage",vocab:"oral",tuiles:"decodage",lettres:"lettres"};
for (const [k,v] of Object.entries(expectedGs)) A.equal(R.gsDomain(k),v,k);
(async () => {
  const srv = spawn("python3", ["-u","-m","http.server",port,"--bind","127.0.0.1","--directory",path.join(__dirname,"test-site")]); let b;
  try {
    await require("./serveur_essai").pret(srv, port); b=await chromium.launch(process.env.CHROMIUM ? {executablePath:process.env.CHROMIUM} : {});
    for (const width of [375,1280]) {
      const p=await b.newPage({viewport:{width,height:800},reducedMotion:"reduce"}), errors=[];
      p.on("pageerror", e=>errors.push(e.message));
      await p.route("**/*",r=>r.request().url().startsWith(url)?r.continue():r.abort());
      await p.addInitScript(()=>{window.__gsDefaut=true;localStorage.setItem("sb-test-auth-token",JSON.stringify({access_token:"x"}));});
      await p.goto(url+"enseignants-test.html?teacher=1&role=teacher&pedago=1&gs=1");
      await p.locator('.teacher-nav [data-tab="reglages"]').click();
      const cat=p.locator("#pedaCatalogue"), initial=await p.evaluate(()=>JSON.stringify(window.__auth.zooSettings));
      await cat.getByRole("button",{name:"Index des activités"}).click();
      A.equal(await cat.locator(".cat-row").count(),78);
      await cat.getByRole("button",{name:"Français",exact:true}).click();
      A.equal(await cat.locator("[data-cat-domain-block]").count(),8);   /* sept domaines + Orthographe (« Je distingue les homophones ») */
      A.equal(await cat.locator(".cat-row").count(),29);
      await cat.getByRole("button",{name:"Phonologie",exact:true}).click();
      A.equal(await cat.locator(".cat-row").count(),6);
      A.equal(await cat.locator("[data-cat-domain-block=phonologie]").count(),1);
      const svg = await cat.locator("[data-cat-domain-filter=phonologie] svg path").getAttribute("d");
      for(const d of await cat.locator("[data-cat-domain-block=phonologie] [data-cat-icon=phonologie] svg path").evaluateAll(l=>l.map(x=>x.getAttribute("d")))) A.equal(d,svg);
      await cat.getByRole("button",{name:"Tout le français",exact:true}).click();
      await cat.getByLabel("Rechercher une activité").fill("graphies proches"); A.equal(await cat.locator("[data-cat-domain-block=decodage] .cat-row").count(),1);
      await cat.getByLabel("Rechercher une activité").fill("");
      await cat.getByRole("button",{name:"Mathématiques",exact:true}).click();
      A.equal(await cat.locator(".cat-row").count(),35);
      await cat.getByRole("button",{name:"Numération",exact:true}).click(); A.equal(await cat.locator(".cat-row").count(),12);
      await cat.getByRole("button",{name:"Calcul",exact:true}).click(); A.equal(await cat.locator(".cat-row").count(),22);
      await cat.getByRole("button",{name:"Échecs",exact:true}).click();
      A(await cat.locator(".cat-domain-filters").isHidden());
      A.equal(await cat.locator(".cat-row [data-cat-icon=echecs]").count(),14);
      await cat.getByRole("button",{name:"← Retour"}).click();
      await cat.locator("[data-cat-module=lettres]").click();
      await cat.locator(".cat-step").filter({hasText:"Groupe 1"}).first().click();
      A.equal(await cat.locator(".cat-step-detail .cat-act").count(),0);   /* une seule liste : la vraie */
      const advanced=cat.locator(".cat-step-detail [data-cat-etape]");
      const keys=await advanced.locator("[data-cat-etape-row]").evaluateAll(ns=>ns.map(n=>[n.dataset.catEtapeRow,n.querySelector("[data-cat-icon]").dataset.catIcon]));
      A(keys.length>=5); for(const [k,v] of keys) A.equal(v,expectedGs[k]);
      A.equal(await advanced.locator("[data-cat-etape-row] [data-cat-icon=phonologie] svg path").first().getAttribute("d"),svg);
      const order=keys.map(([k])=>k); A(order.indexOf("syll")<order.indexOf("cap")); A(order.indexOf("cap")<order.indexOf("capscript"));
      A(await p.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth+1));
      A.equal(await p.evaluate(()=>JSON.stringify(window.__auth.zooSettings)),initial);
      A.deepEqual(errors,[]); await p.close(); console.log("OK domaines, icônes identiques, ordre GS et réglages intacts à "+width+" px");
    }
  } finally { if(b) await b.close(); srv.kill(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
