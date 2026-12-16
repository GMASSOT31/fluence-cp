/* node render.js <fichier.svg> <sortie.png> [taille=600]
   Rend le SVG comme le fera le puzzle : en image de fond CSS d'un carré (fond magenta derrière : toute zone transparente se voit). */
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const [svg, png, size = '600'] = process.argv.slice(2);
  if (!svg || !png) { console.error('usage: node render.js in.svg out.png [taille]'); process.exit(2); }
  const s = parseInt(size, 10), uri = 'data:image/svg+xml;base64,' + fs.readFileSync(svg).toString('base64');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: s, height: s }, deviceScaleFactor: 1 });
  await page.setContent('<body style="margin:0;background:#ff00ff"><div style="width:' + s + 'px;height:' + s + 'px;background:url(\'' + uri + '\') 0 0/100% 100% no-repeat"></div>');
  const ok = await page.evaluate((u) => new Promise((res) => { const i = new Image(); i.onload = () => res(i.naturalWidth > 0); i.onerror = () => res(false); i.src = u; }), uri);
  await page.waitForTimeout(150);
  await page.screenshot({ path: png });
  await browser.close();
  if (!ok) { console.error('ECHEC : le navigateur ne sait pas lire ce SVG'); process.exit(1); }
})();
