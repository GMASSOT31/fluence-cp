/* Essais du lionceau de l’accueil élève (« Le petit rugissement raté »).
   Préparer : python3 tools/build_test_pages.py (le serveur local du port 8766 est lancé par l’essai s’il ne tourne pas déjà)
   Lancer   : node tools/test_lionceau.js */
const { chromium, devices } = require("playwright");
const BASE = "http://127.0.0.1:8766/zoo-test.html";
let fails = 0;
function ok(name, cond, extra) { console.log((cond ? "OK   " : "ÉCHEC ") + name + (extra ? "  (" + extra + ")" : "")); if (!cond) fails++; }
const wait = ms => new Promise(r => setTimeout(r, ms));
/* place et taille dans la mise en page (le gros bouton a déjà une pulsation à lui : elle ne compte pas) */
const rect = sel => { let e = document.querySelector(sel); if (!e) return null; const w = e.offsetWidth, h = e.offsetHeight; let x = 0, y = 0; while (e) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; } return [x, y, w, h].join(","); };
async function open(ctx, q) {
  const page = await ctx.newPage(); const errors = []; page.on("pageerror", e => errors.push(String(e)));
  await page.goto(BASE + "?sanscadeau=1" + (q || "")); await page.waitForSelector(".home-hero .home-next", { timeout: 8000 });
  await page.waitForFunction(() => window.ZooCub && ZooCub.playing(), null, { timeout: 900 }).catch(() => {});   // l’animation part dès que le lionceau est visible
  return { page, errors };
}
const st = page => page.evaluate(() => ({ cub: !!document.querySelector(".cub"), play: !!(window.ZooCub && ZooCub.playing()), cls: (document.querySelector(".cub") || {}).className || "",
  home: !document.getElementById("v-home").hidden, focus: document.activeElement ? document.activeElement.tagName : "", mem: localStorage.getItem("zoo_lionceau") || "" }));

(async () => {
  await require("./serveur_essai").lancer(8766);   /* le faux site local est lancé par l’essai s’il ne répond pas déjà */
  const browser = await chromium.launch();
  let ctx, t, s;

  // 1. première connexion : animation, 3 s au plus, rien ne bouge
  ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  t = await open(ctx); const t0 = Date.now();
  s = await st(t.page);
  ok("1re connexion : le lionceau s’anime", s.cub && s.play && /cub-play/.test(s.cls));
  ok("le focus n’a pas bougé", s.focus === "BODY", s.focus);
  const a11y = await t.page.evaluate(() => { const c = document.querySelector(".cub"), k = document.querySelector(".cub-stars"); return { pe: getComputedStyle(c).pointerEvents, pk: getComputedStyle(k).pointerEvents, ah: c.getAttribute("aria-hidden"), text: c.textContent.trim(), btn: c.querySelectorAll("button,a,[tabindex]").length }; });
  ok("décoratif : aucun clic, pas annoncé, ni texte ni bouton", a11y.pe === "none" && a11y.pk === "none" && a11y.ah === "true" && a11y.text === "" && a11y.btn === 0, JSON.stringify(a11y));
  const geo = () => t.page.evaluate(r => { const f = eval(r); return [f(".home-next"), f(".home-say"), f(".home-hero"), f(".home-hero h2"), f(".ms-title")].join(" | "); }, "(" + rect.toString() + ")");
  const g0 = await geo(); const shots = [];
  let moved = false;
  while (Date.now() - t0 < 2700) { if ((await geo()) !== g0) moved = true; await wait(60); }
  s = await st(t.page); ok("encore en cours à 2,7 s (la scène est complète)", s.play);
  await wait(Math.max(0, 3150 - (Date.now() - t0))); s = await st(t.page);
  ok("terminée en 3 s au plus", !s.play && s.cls === "cub", ((Date.now() - t0) / 1000).toFixed(2) + " s au contrôle");
  ok("bouton, carte et titres : même place et même taille du début à la fin", !moved && (await geo()) === g0, g0);
  ok("mémoire : une empreinte, ni prénom ni identifiant en clair", /"ids":\["e[a-z0-9]+"\]/.test(s.mem) && s.mem.indexOf("moi") < 0 && s.mem.indexOf("Moi") < 0, s.mem);
  // navigation interne et rechargement
  await t.page.evaluate(() => { window.__t.show("cartes"); }); await wait(200); await t.page.evaluate(() => { window.__t.show("home"); }); await wait(200);
  s = await st(t.page); ok("navigation interne : vignette immobile, pas de relance", s.cub && !s.play);
  await t.page.reload(); await t.page.waitForSelector(".home-hero .home-next"); await wait(300);
  s = await st(t.page); ok("rechargement : vignette immobile, pas de relance", s.cub && !s.play);
  ok("aucune erreur", t.errors.length === 0, t.errors.join(" ; "));
  await t.page.close();
  // 4. deux élèves sur la même tablette
  t = await open(ctx, "&eleve=lina"); s = await st(t.page);
  ok("2e élève sur la même tablette : il découvre l’animation", s.play && JSON.parse(s.mem).ids.length === 2);
  await t.page.close();
  t = await open(ctx); s = await st(t.page);
  ok("retour du 1er élève : pas de relance", s.cub && !s.play);
  await t.page.close();
  t = await open(ctx, "&eleve=lina"); s = await st(t.page);
  ok("retour du 2e élève : pas de relance", s.cub && !s.play);
  // rejouer dans la preview sans toucher à la mémoire
  const m0 = s.mem; await t.page.close();
  t = await open(ctx, "&lionceau=1"); s = await st(t.page);
  ok("?lionceau=1 : rejoue sans changer la mémoire", s.play && s.mem === m0);
  await t.page.close(); await ctx.close();

  // accueil redessiné pendant l’animation (réglages de l’enseignant qui arrivent après la connexion) : elle reprend, sans repartir de zéro
  ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  t = await open(ctx); const r0 = Date.now();
  await wait(500); await t.page.evaluate(() => window.__t.show("home"));
  await wait(700); await t.page.evaluate(() => window.__t.show("home"));
  s = await st(t.page); const delay = await t.page.evaluate(() => document.querySelector(".cub .c-rise").style.animationDelay);
  ok("accueil redessiné deux fois pendant l’animation : elle continue au même instant", s.play && /^-1[0-9]{3}ms$/.test(delay), delay);
  await wait(Math.max(0, 3250 - (Date.now() - r0))); s = await st(t.page);
  ok("… et se termine quand même en 3 s", !s.play && s.cub);
  await t.page.evaluate(() => window.__t.show("home")); await wait(150); s = await st(t.page);
  ok("… puis ne repart plus", !s.play && s.cub);
  await ctx.close();
  // 3. clic sur l’action principale à mi-animation
  ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  t = await open(ctx); await wait(1400);
  await t.page.evaluate(() => { window.__views = []; const o = new MutationObserver(() => { const v = [].filter.call(document.querySelectorAll("main section, section[id^='v-']"), x => !x.hidden).map(x => x.id).join("+"); if (window.__views[window.__views.length - 1] !== v) window.__views.push(v); }); o.observe(document.body, { subtree: true, attributes: true, attributeFilter: ["hidden"] }); });
  const c0 = Date.now(); await t.page.click(".home-hero .home-next", { force: true }); await t.page.waitForFunction(() => document.getElementById("v-home").hidden, null, { timeout: 2000 }); const dt = Date.now() - c0;
  await wait(400); s = await st(t.page); const views = await t.page.evaluate(() => window.__views);
  ok("clic à mi-animation : l’activité s’ouvre tout de suite", !s.home && dt < 600, dt + " ms");
  ok("une seule fois, et l’animation est arrêtée", views.length === 1 && !s.play, views.join(" → "));
  ok("aucune erreur", t.errors.length === 0, t.errors.join(" ; "));
  await ctx.close();
  // clavier : Tab + Entrée atteignent l’action, la mascotte n’est pas dans l’ordre de tabulation
  ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }); t = await open(ctx);
  const order = []; for (let i = 0; i < 40; i++) { await t.page.keyboard.press("Tab"); const c = await t.page.evaluate(() => { const a = document.activeElement; return (a.className || a.tagName) + (a.closest && a.closest(".cub") ? " CUB" : ""); }); order.push(c); if (/home-next/.test(c)) break; }
  ok("clavier : le gros bouton se prend à la tabulation, jamais la mascotte", /home-next/.test(order[order.length - 1]) && !order.some(x => / CUB/.test(x)), order.length + " tabulations");
  await t.page.keyboard.press("Enter"); await wait(500); s = await st(t.page);
  ok("clavier : Entrée ouvre l’activité pendant l’animation", !s.home);
  await ctx.close();
  // 5. réduction des animations
  ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" }); t = await open(ctx); s = await st(t.page);
  ok("animations réduites : vignette immobile, rien de noté", s.cub && !s.play && s.mem === "");
  await ctx.close();
  // mémoire impossible
  ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript(() => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (k === "zoo_lionceau") throw new Error("plein"); return set.call(this, k, v); }; });
  t = await open(ctx); s = await st(t.page);
  ok("mémoire impossible : vignette immobile (pas de relance à chaque passage)", s.cub && !s.play);
  await ctx.close();
  // fichier en échec, puis lent
  ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }); await ctx.route(/lionceau\.js/, r => r.abort());
  t = await open(ctx); s = await st(t.page);
  ok("fichier du lionceau en échec : accueil normal, sans erreur", !s.cub && s.home && t.errors.length === 0, t.errors.join(" ; "));
  await t.page.click(".home-hero .home-next", { force: true }); await wait(500); ok("… et le gros bouton marche", !(await st(t.page)).home);
  await ctx.close();
  // iPhone en portrait (émulation)
  ctx = await browser.newContext(Object.assign({}, devices["iPhone 13"])); t = await open(ctx); await wait(1500);
  const ov = await t.page.evaluate(() => { const R = e => e.getBoundingClientRect(), hit = (a, b) => !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top);
    const c = R(document.querySelector(".cub")), k = R(document.querySelector(".cub-stars")), go = R(document.querySelector(".home-next")), card = R(document.querySelector(".home-hero"));
    const texts = [].map.call(document.querySelectorAll(".home-hero h2, .ms-title, .ms-step, .home-pet"), e => { const r = document.createRange(); r.selectNodeContents(e); return e.classList.contains("home-pet") ? R(e) : r.getBoundingClientRect(); });
    return { go: hit(c, go), txt: texts.some(x => hit(c, x)), inCard: c.left >= card.left && c.right <= card.right && c.top >= card.top, starsOnText: texts.some(x => hit(k, x)), w: Math.round(c.width) }; });
  ok("iPhone portrait : ne couvre ni le bouton ni les textes, reste dans la carte", !ov.go && !ov.txt && ov.inCard && !ov.starsOnText, JSON.stringify(ov));
  ok("aucune erreur", t.errors.length === 0, t.errors.join(" ; "));
  await ctx.close();
  // Réactions : joie, encouragement, coucou
  for (const [nom, opt] of [["ordinateur", { viewport: { width: 1280, height: 800 } }], ["iPhone", devices["iPhone 13"]]]) {
    ctx = await browser.newContext(opt); t = await open(ctx); await wait(3200);
    for (const [k, failed, cls] of [["encouragement après un exercice raté", 5, "cub-cheer"], ["joie après un exercice réussi", 0, "cub-joy"]]) {
      await t.page.evaluate(f => { const q = window.__t, sid = q.getData().sel.sid; q.show("phono"); q.phonoStart(sid, "voy"); q.PH.run.failed = f; q.phonoEnd(); }, failed);
      const g = () => t.page.evaluate(r => { const f = eval(r); return [f("#v-phono .go-next"), f("#v-phono .card"), f("#v-phono .card h2")].join(" | "); }, "(" + rect.toString() + ")");
      await wait(120); const g0 = await g(), c0 = await t.page.evaluate(() => (document.querySelector("#v-phono .cub") || {}).className || "");
      let moved = false; const t0 = Date.now(); while (Date.now() - t0 < 1500) { if ((await g()) !== g0) moved = true; await wait(80); }
      await wait(700);
      const e = await t.page.evaluate(() => { const c = document.querySelector("#v-phono .cub"), cr = c.getBoundingClientRect(); const over = [].slice.call(document.querySelectorAll("#v-phono .card > *")).filter(x => !/row/.test(x.className)).filter(x => { const r = document.createRange(); r.selectNodeContents(x); const q = r.getBoundingClientRect(); return q.bottom > cr.top + 4 && q.right > cr.left + 4 && q.left < cr.right && q.top < cr.bottom; }).length; return { cls: c.className, play: ZooCub.playing(), over, pe: getComputedStyle(c).pointerEvents, ah: c.getAttribute("aria-hidden") }; });
      ok(nom + " : " + k, c0.indexOf(cls) >= 0, c0);
      ok(nom + " : terminée en moins de 2,3 s, rien n’a bougé, aucun texte recouvert, aucun clic pris", !e.play && e.cls === "cub" && !moved && e.over === 0 && e.pe === "none" && e.ah === "true", JSON.stringify(e) + " " + moved);
      await t.page.evaluate(() => window.__t.show("home")); await wait(250);
    }
    // de retour après 4 jours : coucou, une seule fois
    await t.page.evaluate(() => { const d = JSON.parse(localStorage.getItem("zoo_lionceau")); d.last = {}; d.last[d.ids[0]] = Math.floor(Date.now() / 864e5) - 4; localStorage.setItem("zoo_lionceau", JSON.stringify(d)); });
    await t.page.reload(); await t.page.waitForSelector(".home-hero .home-next"); await wait(500);
    s = await st(t.page); ok(nom + " : de retour après 4 jours, il fait coucou", /cub-hello/.test(s.cls), s.cls);
    await wait(1700); s = await st(t.page); ok(nom + " : coucou terminé en 2 s", !s.play && s.cls === "cub");
    await t.page.reload(); await t.page.waitForSelector(".home-hero .home-next"); await wait(500);
    s = await st(t.page); ok(nom + " : le même jour, pas de nouveau coucou ; mémoire sans prénom", !s.play && s.cls === "cub" && s.mem.indexOf("oi") < 0, s.mem);
    ok(nom + " : aucune erreur", t.errors.length === 0, t.errors.join(" ; "));
    await ctx.close();
  }
  // animations réduites : aucune réaction
  ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" }); t = await open(ctx);
  await t.page.evaluate(() => { const q = window.__t, sid = q.getData().sel.sid; q.show("phono"); q.phonoStart(sid, "voy"); q.PH.run.failed = 0; q.phonoEnd(); }); await wait(500);
  ok("animations réduites : pas de lionceau sur l’écran de fin", await t.page.evaluate(() => !document.querySelector("#v-phono .cub")));
  await ctx.close();
  // anciens iPad : script lisible (ES5) et pas de lecteur d’introduction enseignant ici
  const fs = require("fs"), path = require("path"), root = path.join(__dirname, "..");
  const src = fs.readFileSync(path.join(root, "lionceau.js"), "utf8");
  ok("lionceau.js : syntaxe ancienne (ni let, const, =>, ?.)", !/\b(let|const)\s|=>|\?\.|`/.test(src));
  ok("pages élèves : toujours pas de lecteur d’introduction enseignant", fs.readFileSync(path.join(root, "zoo-connecte.html"), "utf8").indexOf("intro-cinematique") < 0);

  await browser.close();
  console.log(fails ? "\n" + fails + " échec(s)." : "\nTout est bon.");
  process.exit(fails ? 1 : 0);
})();
