/* Faux serveurs uniquement. python3 tools/build_test_pages.py
   node tools/test_mascotte_saisons.js   (le serveur local du port 8768 est lancé par l’essai s’il ne tourne pas déjà ;
   CHROMIUM_EXECUTABLE=/chemin/vers/chromium reste possible) */
const assert=require("node:assert/strict");
const { chromium, devices } = require("playwright");
const base="http://127.0.0.1:8768/";
(async()=>{
 await require("./serveur_essai").lancer(8768);   /* le faux site local est lancé par l’essai s’il ne répond pas déjà */
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE,args:["--no-sandbox"]});
 try{
  const ctx=await browser.newContext({...devices["iPhone SE"],viewport:{width:375,height:667}, reducedMotion:"reduce"});
  await ctx.route("**/*",route=>route.request().url().startsWith(base) ? route.continue() : route.abort());
  const page=await ctx.newPage(),errors=[];
  page.on("pageerror", e=>errors.push(String(e)));
  const admin=async(role)=>{
   await page.goto(base+"enseignants-test.html?role="+role);
   await page.locator('[data-tab="general"]').click({timeout:8000});
   if(role==="admin")await page.locator('[data-sub-btn="mascotte"]').click({timeout:8000});
  };
  await admin("admin");
  const select=page.locator("#cubOutfitSelect"),save=page.locator("#cubOutfitSave"),preview=page.locator("#cubOutfitPreview .c-outfit");
  assert.equal(await select.inputValue(),"auto");
  assert.deepEqual(await page.evaluate(()=>[0,1,3,6,8,9,10,11].map(m=>ZooCub.season(new Date(2026,m,27)))),["hiver","carnaval","printemps","ete","rentree","halloween","none","noel"]);
  const outfits=["noel","hiver","carnaval","printemps","ete","rentree","halloween","none"];
  for(const outfit of outfits){
   await select.selectOption(outfit);
   assert.equal(await preview.getAttribute("data-cub-outfit"),outfit);
   assert.equal(await preview.locator("path,circle").count()>0,outfit!=="none");
  }
  await select.selectOption("halloween");
  assert.equal(await page.evaluate(()=>localStorage.getItem("fake-cub-outfit")),null);
  if(process.env.ZOO_SCREENSHOTS)await page.screenshot({path:process.env.ZOO_SCREENSHOTS+"/admin-mascotte.png"});
  await save.click();
  await page.waitForFunction(()=>document.querySelector("#cubOutfitStatus").textContent.startsWith("Enregistré."));
  assert.equal(await page.evaluate(()=>localStorage.getItem("fake-cub-outfit")),"halloween");
  await admin("admin");
  await page.waitForFunction(()=>document.querySelector("#cubOutfitSelect").value==="halloween");
  await admin("teacher");
  assert.equal(await page.locator('[data-sub-btn="mascotte"]').isVisible(),false);
  for(const uri of ["zoo-test.html?sanscadeau=1","labo-calcul-test.html?who=ok"]){
   await page.goto(base+uri);
   await page.locator('.cub .c-outfit[data-cub-outfit="halloween"]').first().waitFor({state:"attached",timeout:8000});
   assert.equal(await page.locator(".cub").first().evaluate(n=>getComputedStyle(n).pointerEvents),"none");
   assert.equal(await page.locator(".cub").first().getAttribute("aria-hidden"),"true");
  }
  await admin("admin");
  await select.selectOption("none"); await save.click();
  await page.waitForFunction(()=>document.querySelector("#cubOutfitStatus").textContent.startsWith("Enregistré."));
  await page.goto(base+"zoo-test.html?sanscadeau=1");
  const none=page.locator('.cub .c-outfit[data-cub-outfit="none"]').first();
  await none.waitFor({state:"attached",timeout:8000});
  assert.equal(await none.locator("path,circle").count(),0);
  assert.deepEqual(errors,[]);
  console.log("OK : 375 × 667, accès admin, 7 aperçus, mode auto, enregistrement et relecture, lecture + calcul, retrait, non bloquant.");
 }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
