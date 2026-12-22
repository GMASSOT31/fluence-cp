/* Recette de la vraie démo publique, en local : visite courte + complète et exploration libre.
   Sans accès à un serveur de production, sans appareil audio ni micro. */
const { chromium, devices } = require('playwright');
const { spawn } = require('child_process'), { once } = require('events'), path = require('path'), A = require('assert');
const port = 8892, base = 'http://127.0.0.1:' + port + '/';
(async () => {
  const srv = spawn('python3', ['-u', '-m', 'http.server', String(port), '--bind', '127.0.0.1', '--directory', path.join(__dirname, '..')]);
  await once(srv.stdout, 'data');
  let browser;
  try {
    browser = await chromium.launch({executablePath: process.env.CHROMIUM || undefined});
    for (const [mode, viewport] of [['short', devices['iPhone 13']], ['full', {viewport:{width:1280,height:900}}], ['free', devices['iPhone 13']]]) {
      const ctx = await browser.newContext({...viewport,reducedMotion:"reduce"});
      let externalWrites=[]; let errors=[];
      await ctx.route('**/*', route => {
        if (route.request().url().startsWith(base)) return route.continue();
        if (route.request().method() !== 'GET' && !route.request().url().endsWith('/rpc/get_voice_overrides')) externalWrites.push(route.request().url());
        return route.abort();
      });
      await ctx.addInitScript(() => {
        window.__mic = 0;
        if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = () => { window.__mic++; throw new Error('Aucun micro'); };
        window.speechSynthesis = undefined;
      });
      const p=await ctx.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', e=>errors.push(e.message));
      await p.goto(base+'zoo-connecte.html?demo=1&new=1'+ (mode==='short' ? '&tour=short' : ''));
      await p.locator('#tour-bubble').waitFor({state:'visible'});
      if(mode==='free') {
        await p.getByRole('button',{name:'Explorer seul',exact:true}).click();
        await p.locator('.home-next').first().click();
      } else {
        if(mode==='full') {
          await p.getByRole('button',{name:'Visite complète',exact:true}).click();
          await p.locator('#tour-bubble .tb-main').click();
        }
        await p.getByRole('button',{name:'Essayer la lecture',exact:true}).click();
      }
      await p.locator('#compr-body .cp-word').first().waitFor({state:'visible'});
      A.equal(await p.locator('input[type=password]:visible').count(),0,'pas de code enseignant');
      A.equal(await p.locator('#compr-body .cp-word').count(),4);
      A.equal(await p.locator('#compr-body .cp-pic').count(),4);
      // Une réponse saisie manuellement : vraie paire correspondante.
      const word=p.locator('#compr-body .cp-word').first(); const text=await word.innerText();
      const pic=await p.locator('#compr-body .cp-pic').evaluateAll((buttons,w)=>buttons.findIndex(b=>b._pair[0]===w),text);
      A(pic>=0); await word.click(); await p.locator('#compr-body .cp-pic').nth(pic).click();
      A(await word.isDisabled());
      if(mode==='free') {
        for(let board=0;board<2;board++) {
          await p.evaluate(()=>{ document.querySelectorAll('#compr-body .cp-word:not(:disabled)').forEach(w=>{ const b=[...document.querySelectorAll('#compr-body .cp-pic')].find(x=>x._pair[0]===w.textContent); w.click(); b.click(); }); });
          await p.waitForTimeout(1400);
        }
      } else { await p.getByRole('button',{name:'Voir le résultat',exact:true}).click(); }
      await p.locator('#compr-body h2').waitFor({state:'visible'});
      A.match(await p.locator('#compr-body h2').innerText(),/Bravo/);
      A.equal(await p.evaluate(()=>window.__mic),0);
      A.deepEqual(externalWrites,[]);
      A.deepEqual(errors,[]);
      if(mode!=='free') {
        await p.getByRole('button',{name:'Découvrir les jeux',exact:true}).click();
        await p.locator('.gallery-grid').waitFor({state:'visible'});
      }
      console.log('OK '+mode+' : mot-image réel, réussite sans son, micro, code ni écriture réseau');
      await ctx.close();
    }
  } finally { if(browser) await browser.close(); srv.kill(); }
})().catch(e=>{console.error(e);process.exit(1);});
