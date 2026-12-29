/* python3 tools/build_test_pages.py
   node tools/test_safari_touch.js   (le serveur local du port 8774 est lancé par l’essai s’il ne tourne pas déjà ;
   CHROMIUM=/chemin/vers/chromium et ZOO_TEST_URL=adresse d’un autre faux site restent possibles) */
const assert = require("node:assert/strict");
const { chromium, devices } = require("playwright");
const base = process.env.ZOO_TEST_URL || "http://127.0.0.1:8774/";
(async () => {
  if (!process.env.ZOO_TEST_URL) await require("./serveur_essai").lancer(8774);   /* le faux site local est lancé par l’essai s’il ne répond pas déjà */
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM || undefined});
  try {
    for (const mobile of [true,false]) {
      const ctx = await browser.newContext(mobile ? devices["iPhone 13"] : {viewport:{width:1024,height:768}});
      await ctx.route("**/*", r => new URL(r.request().url()).origin === new URL(base).origin ? r.continue() : r.abort());
      await ctx.addInitScript(() => {
        // Observer le dessin réel, sans exposer de fonctions de test en production.
        const original = CanvasRenderingContext2D.prototype.fillText;
        CanvasRenderingContext2D.prototype.fillText = function(text,x,y) {
          if (this.canvas.classList.contains("safari-canvas") && this.font === "37px sans-serif") window.avatar = {x,y};
          return original.apply(this, arguments);
        };
        Element.prototype.requestFullscreen = undefined;
      });
      const page = await ctx.newPage();
      const errors = [];
      page.on("pageerror", e => errors.push(e.message));
      await page.goto(base+"zoo-connecte.html?demo=1");
      await page.locator("#v-home:not([hidden])").waitFor();
      await page.evaluate(() => window.zooDemoApp.goTo("jeux"));
      async function launch(id) {
        const card = page.locator('[data-game="'+id+'"]');
        await card.click();
        if (await page.locator(".buy-confirm").count()) {
          await page.locator(".buy-confirm .primary").click();
          await card.getByText("Jouer",{exact:true}).waitFor();
          await card.click();
        }
      }
      await launch("safari");
      const right = page.locator(".safari-control").nth(2);
      const left = page.locator(".safari-control").nth(0);
      const jump = page.locator(".safari-control").nth(1);
      await right.waitFor();
      await page.waitForFunction(() => window.avatar);
      const pos = () => page.evaluate(() => window.avatar);
      const pause = async () => {await page.waitForTimeout(120);};
      const touch = (element, type, id) => element.evaluate((el,{type,id}) => {
        const rect=el.getBoundingClientRect();
        const t=new Touch({identifier:id,target:el,clientX:rect.x+10,clientY:rect.y+10});
        el.dispatchEvent(new TouchEvent(type,{bubbles:true,cancelable:true,changedTouches:[t],touches:/end|cancel/.test(type)?[]:[t],targetTouches:/end|cancel/.test(type)?[]:[t]}));
      },{type,id});
      if (mobile) {
        const initial = await pos();
        // Direct touch input even when a browser supplies PointerEvent but drops its pointer stream.
        await touch(right,"touchstart",1); await pause();
        assert.ok((await pos()).x>initial.x+10,"touch-only navigation must start movement");
        await touch(right,"touchend",1); await pause();
        const stopped=await pos(); await pause();
        assert.equal((await pos()).x,stopped.x,"release stops movement");
        await touch(left,"touchstart",2); await pause();
        assert.ok((await pos()).x<stopped.x-10,"left movement");
        await touch(left,"touchcancel",2); await pause();
        const cancelled=await pos(); await pause();
        assert.equal((await pos()).x,cancelled.x,"cancelling stops movement");
        // Real CDP touchscreen stream (not a synthetic JS event), two simultaneous fingers.
        const cdp=await ctx.newCDPSession(page);
        const box=await right.boundingBox(), jb=await jump.boundingBox();
        const a={x:box.x+box.width/2,y:box.y+box.height/2,id:11};
        const b={x:jb.x+jb.width/2,y:jb.y+jb.height/2,id:12};
        const before=await pos();
        await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[a]}); await pause();
        await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[a,b]}); await pause();
        const during=await pos();
        assert.ok(during.x>before.x && during.y<before.y-10,"multitouch move + jump");
        await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
      } else {
        const initial=await pos();
        await page.keyboard.down("ArrowRight"); await pause(); await page.keyboard.up("ArrowRight");
        assert.ok((await pos()).x>initial.x+10,"desktop keyboard");
        const box=await left.boundingBox(), before=await pos();
        await page.mouse.move(box.x+box.width/2,box.y+box.height/2); await page.mouse.down(); await pause(); await page.mouse.up();
        assert.ok((await pos()).x<before.x-10,"desktop mouse hold");
      }
      await page.locator("#game-back").click();
      await launch("flap");
      await page.locator(".flap-btn").waitFor();
      await page.locator(".flap-btn").click();
      await page.locator("#game-back").click();
      await launch("memory");
      await page.locator(".mem-card").first().click();
      assert.equal(await page.locator(".mem-card.open").count(),1,"memory click still works");
      assert.deepEqual(errors,[]);
      console.log("OK",mobile?"iPhone touch emulation":"desktop","Safari navigation, Oiseau, Memory");
      await ctx.close();
    }
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exit(1);});
