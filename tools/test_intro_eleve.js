/* python3 tools/build_test_pages.py
   python3 -m http.server 8765 --bind 127.0.0.1 --directory tools/test-site
   node tools/test_intro_eleve.js */
const assert = require("node:assert/strict");
const { chromium, devices } = require("playwright");
const base = "http://127.0.0.1:8765/";
(async function () {
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM || undefined});
  const newPage = async (options) => {
    const ctx = await browser.newContext({viewport:{width:1024,height:768}, ...options});
    await ctx.route("**/*", async r => {
      const url = new URL(r.request().url());
      if (url.origin !== new URL(base).origin) return r.abort();
      if (url.pathname === "/zoo-connecte.html" && !url.searchParams.has("demo")) return r.fulfill({ path: "tools/test-site/zoo-test.html", contentType: "text/html" });
      if (url.pathname === "/labo-calcul.html") return r.fulfill({ path: "tools/test-site/labo-calcul-test.html", contentType: "text/html" });
      if (url.pathname === "/eleve.html") return r.fulfill({ path: "tools/test-site/eleve-test.html", contentType: "text/html" });
      return r.continue();
    });
    const page = await ctx.newPage();
    return {ctx,page};
  };
  const entry = async (page, calc = false, pin = "4321", query = "") => {
    await page.goto(base + "eleve.html?code=D2E0FC0B45&nom=Camille" + (calc ? "&vers=calcul" : "") + query);
    await page.locator("#pin").fill(pin);
    await page.locator("#submit").click();
  };
  const visible = page => page.getByRole("button", {name:"Passer", exact:true});
  const waitHome = page => page.locator("#v-home:not([hidden])").waitFor();
  let {ctx,page} = await newPage();
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await entry(page);
  await waitHome(page);
  await visible(page).waitFor({timeout:3000});
  assert.equal(await page.locator("#zoo-portail video").evaluate(v=>v.playsInline), true);
  await visible(page).click();
  await page.locator("#zoo-portail").waitFor({state:"detached"});
  await page.evaluate(() => { window.__t.show("jeux"); window.__t.show("home"); });
  assert.equal(await page.locator("#zoo-portail").count(),0);
  await page.reload(); await waitHome(page);
  assert.equal(await page.locator("#zoo-portail").count(),0);
  await entry(page); await visible(page).waitFor({timeout:3000}); await page.keyboard.press("Escape");
  assert.equal(await page.locator("#zoo-portail").count(),0);
  assert.deepEqual(errors,[]);
  await ctx.close();
  console.log("OK Lecture : connexion, Passer, retour d'activité, rechargement et nouvelle connexion");

  ({ctx,page} = await newPage());
  await page.addInitScript(() => {
    const raw = HTMLMediaElement.prototype.play;
    let first = true;
    HTMLMediaElement.prototype.play = function() {
      if (this.getAttribute("src")?.includes("portail-eleve") && !this.muted && first) { first = false; return Promise.reject(new Error("autoplay audio blocked")); }
      return raw.call(this);
    };
  });
  await entry(page,true);
  await visible(page).waitFor({timeout:3000});
  assert.equal(await page.locator("#zoo-portail video").evaluate(v=>v.muted),true);
  await page.getByRole("button",{name:"Activer le son"}).click();
  assert.equal(await page.locator("#zoo-portail video").evaluate(v=>v.muted),false);
  await page.locator("#zoo-portail").waitFor({state:"detached",timeout:8500});
  assert.match(await page.locator("#view").innerText(),/Ma mission/i);
  await ctx.close();
  console.log("OK Calcul : repli muet, activation sonore et raccord en fin de film");

  for (const kind of ["slow","error","reduced","wrongPin","demo"]) {
    ({ctx,page} = await newPage(kind==="reduced" ? {reducedMotion:"reduce"} : {}));
    let videoRequests=0;
    await page.route(/portail-eleve-(?:v1|tablette)\.mp4/,async r => {
      videoRequests++;
      if(kind==="slow") await new Promise(resolve=>setTimeout(resolve,2000));
      await (kind==="error" ? r.abort() : r.fallback()).catch(()=>{});
    });
    if (kind==="demo") await page.goto(base+"zoo-connecte.html?demo=1&new=1");
    else await entry(page,false,kind==="wrongPin"?"1111":"4321");
    if (["slow","error","reduced"].includes(kind)) await waitHome(page);
    if (kind==="wrongPin") await page.locator("#error").getByText(/Code incorrect/).waitFor();
    await page.waitForTimeout(1100);
    assert.equal(await page.locator("#zoo-portail").count(),0);
    assert.equal(videoRequests,["slow","error"].includes(kind)?1:0);
    if (kind==="slow" || kind==="error") await page.getByRole("button",{name:"Voir l’intro"}).waitFor({timeout:1500});
    if(kind==="slow") {
      await page.waitForTimeout(1250);
      assert.equal(await page.locator("#zoo-portail").count(),0);
    }
    await ctx.close();
    console.log("OK",kind);
  }
  ({ctx,page} = await newPage(devices["iPad Mini"]));
  await entry(page);
  await visible(page).waitFor({timeout:3000});
  assert.equal(await page.locator("#zoo-portail video").evaluate(v=>v.muted),true);
  assert.match(await page.locator("#zoo-portail video").getAttribute("src"),/tablette/);
  await visible(page).click();
  assert.equal(await page.locator(".zoo-portail-replay").count(),0);
  await ctx.close();
  console.log("OK iPad : fichier léger et démarrage muet");

  ({ctx,page} = await newPage(devices["iPad Mini"]));
  await page.addInitScript(() => {
    const raw = HTMLMediaElement.prototype.play;
    let attempts = 0;
    HTMLMediaElement.prototype.play = function() {
      if (this.getAttribute("src")?.includes("portail-eleve") && ++attempts === 1) return Promise.reject(new Error("autoplay blocked"));
      return raw.call(this);
    };
  });
  await entry(page);
  await waitHome(page);
  const retry = page.getByRole("button",{name:"Voir l’intro"});
  await retry.click();
  await visible(page).waitFor({timeout:3000});
  await visible(page).click();
  await ctx.close();
  console.log("OK iPad : lecture manuelle si Safari bloque l’automatique");
  for (const method of ["pause", "load"]) {
    ({ctx,page} = await newPage(devices["iPad Mini"]));
    await page.addInitScript((name) => {
      const original = HTMLMediaElement.prototype[name];
      HTMLMediaElement.prototype[name] = function () {
        if (this.hasAttribute("playsinline")) throw new Error("Échec du nettoyage vidéo simulé");
        return original.call(this);
      };
    }, method);
    await entry(page, true);
    await visible(page).click();
    await page.locator("#zoo-portail").waitFor({state:"detached"});
    assert.equal(await page.locator("#view").evaluate(e => e.closest("[inert]") !== null), false);
    const next = page.locator(".home-next");
    assert.equal(await next.evaluate(e => { const r = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); }), true);
    await next.tap({ force: true });
    await page.locator("#view .exo").waitFor();
    await ctx.close();
    console.log("OK Calcul : les activités restent interactives après une erreur de vidéo (" + method + ")");
  }
  for (const calc of [false,true]) {
    ({ctx,page} = await newPage({
      ...devices["iPad Mini"],
      userAgent:"Mozilla/5.0 (iPad; CPU OS 12_5_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.1.2 Mobile/15E148 Safari/604.1"
    }));
    await entry(page,calc);
    await visible(page).waitFor({timeout:3000});
    await page.waitForFunction(() => document.querySelector("#zoo-portail video")?.currentTime > 0.35);
    await page.locator("#zoo-portail video").evaluate(v=>v.pause());
    await page.locator("#zoo-portail").waitFor({state:"detached",timeout:3000});
    const retry=page.getByRole("button",{name:"Voir l’intro"});
    await retry.waitFor();
    if(calc){
      const nav = page.locator("[data-go='progres']").first();
      await nav.evaluate(b=>b.click());
      assert.equal(await retry.count(),0);
      await page.locator("[data-go='home']").first().evaluate(b=>b.click());
      await retry.waitFor();
    }
    await retry.click();
    await visible(page).waitFor({timeout:3000});
    const startHash = await page.evaluate(() => location.hash);
    await page.evaluate(() => { history.pushState({test:true},"","#retour"); history.back(); });
    await page.waitForFunction(original=>location.hash===original && !document.getElementById("zoo-portail"),startHash,{timeout:3500});
    assert.equal(await page.locator(calc?"#view":"#v-home").evaluate(e=>e.closest("[inert]")!==null),false);
    await ctx.close();
    console.log("OK Safari 12 simulé, "+(calc?"Calcul":"Lecture")+" : film figé, lecture de secours, Retour");
  }
  await browser.close();
})().catch(err => { console.error(err); process.exit(1); });
