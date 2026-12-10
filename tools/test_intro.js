/* Essais de l'introduction cinématique (espace enseignant).
   Préparer : python3 tools/build_test_pages.py ; python3 -m http.server 8766 --bind 127.0.0.1 --directory tools/test-site
   Lancer   : node tools/test_intro.js */
const { chromium, devices } = require("playwright");
const BASE = "http://127.0.0.1:8766/";
const MAIL = "prof@example.org";
let fails = 0;
function ok(name, cond, extra) { console.log((cond ? "OK   " : "ÉCHEC ") + name + (extra ? "  (" + extra + ")" : "")); if (!cond) fails++; }
const wait = ms => new Promise(r => setTimeout(r, ms));

async function open(browser, query, o) {
  o = o || {};
  const ctx = await browser.newContext(Object.assign({ viewport: { width: 1280, height: 800 } }, o.ctx || {}));
  const page = await ctx.newPage();
  const errors = []; page.on("pageerror", e => errors.push(String(e)));
  if (o.routes) await o.routes(page);
  await page.addInitScript(([store, mail]) => {
    if (store !== null && !sessionStorage.getItem("__seeded")) { sessionStorage.setItem("__seeded", "1"); localStorage.setItem("zoo_intro", store); }
    window.__mail = mail;
  }, [o.store === undefined ? JSON.stringify({ trial: 1, acc: {} }) : o.store, MAIL]);
  await page.goto(BASE + "enseignants-test.html" + query);
  await page.evaluate(m => { if (window.__auth && window.__auth.user) window.__auth.user.email = m; }, MAIL);
  return { ctx, page, errors };
}
async function login(page) {
  await page.waitForSelector("#authForm:not(.hidden) #email", { timeout: 5000 });
  await page.fill("#email", MAIL); await page.fill("#password", "motdepasse");
  await page.click("#signin");
}
const state = page => page.evaluate(() => { const b = document.getElementById("zooIntro"), v = b && b.querySelector("video"), i = b && b.querySelector("img");
  return { box: !!b, video: !!v, src: v ? v.currentSrc : "", time: v ? v.currentTime : 0, paused: v ? v.paused : null, muted: v ? v.muted : null, img: !!i, skip: !!(b && b.querySelector(".zi-skip")),
    space: !document.getElementById("space").classList.contains("hidden"), auth: !document.getElementById("auth").classList.contains("hidden"), store: JSON.parse(localStorage.getItem("zoo_intro") || "{}") }; });
const day = () => { const n = new Date(); return n.getFullYear() + "-" + ("0" + (n.getMonth() + 1)).slice(-2) + "-" + ("0" + n.getDate()).slice(-2); };
const seen = (d) => JSON.stringify({ trial: 1, acc: { [MAIL]: { first: 1, day: d } } });

(async () => {
  const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  let t, s;

  // 1. première connexion : version longue, données chargées dessous, fin propre
  t = await open(browser, "?teacher=1&out=1"); await login(t.page); await wait(900); s = await state(t.page);
  ok("1re connexion : film long lancé", s.box && /intro-longue/.test(s.src) && s.time > 0 && !s.paused, s.src.split("/").pop() + " t=" + s.time.toFixed(2));
  ok("1re connexion : bouton Passer présent", s.skip);
  ok("1re connexion : espace chargé sous le film", s.space && !s.auth);
  ok("1re connexion : historique noté", s.store.acc[MAIL] && s.store.acc[MAIL].first > 0 && s.store.acc[MAIL].day === day());
  await wait(6600); s = await state(t.page);
  ok("1re connexion : film terminé, voile retiré", !s.box && s.space);
  ok("1re connexion : aucune erreur de script", t.errors.length === 0, t.errors.join(" | "));
  // changement d'onglet, renouvellement de session : rien
  await t.page.click('[data-tab="reglages"]').catch(() => {}); await wait(300);
  await t.page.evaluate(() => window.__auth.listeners.forEach(f => f("TOKEN_REFRESHED"))); await wait(700); s = await state(t.page);
  ok("changement d'onglet + renouvellement de session : pas de film", !s.box);
  await t.page.evaluate(() => window.__auth.listeners.forEach(f => f("SIGNED_IN"))); await wait(700); s = await state(t.page);
  ok("événement de session sans connexion tapée : pas de film", !s.box);
  await t.ctx.close();

  // 2. deuxième connexion du jour : rien
  t = await open(browser, "?teacher=1&out=1", { store: seen(day()) }); await login(t.page); await wait(900); s = await state(t.page);
  ok("2e connexion du jour : pas de film", !s.box && s.space);
  await t.ctx.close();

  // 3. un autre jour : version courte, sans bouton Passer
  t = await open(browser, "?teacher=1&out=1", { store: seen("2026-01-01") }); await login(t.page); await wait(700); s = await state(t.page);
  ok("autre jour : film court lancé", s.box && /intro-courte/.test(s.src) && s.time > 0, s.src.split("/").pop());
  ok("autre jour : pas de bouton Passer", !s.skip);
  await wait(2600); s = await state(t.page);
  ok("autre jour : film court terminé", !s.box && s.store.acc[MAIL].day === day());
  await t.ctx.close();

  // 4. identifiants incorrects : rien, historique intact
  t = await open(browser, "?teacher=1&out=1&badpw=1"); await login(t.page); await wait(900); s = await state(t.page);
  ok("mauvais mot de passe : pas de film, pas d'historique", !s.box && s.auth && !s.store.acc[MAIL]);
  await t.ctx.close();

  // 5. rafraîchissement / retour sur la page (déjà connecté) : rien
  t = await open(browser, "?teacher=1"); await wait(1200); s = await state(t.page);
  ok("rechargement de page (session ouverte) : pas de film", !s.box && s.space && !s.store.acc[MAIL]);
  await t.ctx.close();

  // 6. interrupteur général éteint (aucun essai) : rien, rubrique cachée à l'enseignant
  t = await open(browser, "?teacher=1&out=1", { store: "{}" }); await login(t.page); await wait(900); s = await state(t.page);
  ok("fonction non activée : pas de film", !s.box && s.space);
  ok("fonction non activée : rubrique cachée à l'enseignant", await t.page.evaluate(() => document.getElementById("introTile").classList.contains("hidden")));
  await t.ctx.close();

  // 7. introduction désactivée par l'enseignant
  t = await open(browser, "?teacher=1&out=1", { store: JSON.stringify({ trial: 1, acc: { [MAIL]: { on: false } } }) }); await login(t.page); await wait(900); s = await state(t.page);
  ok("introduction désactivée : pas de film", !s.box && s.space);
  await t.ctx.close();

  // 8. réduction des animations demandée par l'appareil
  t = await open(browser, "?teacher=1&out=1", { ctx: { reducedMotion: "reduce" } }); await login(t.page); await wait(900); s = await state(t.page);
  ok("animations réduites : pas de film", !s.box && s.space);
  await t.ctx.close();

  // 9. clic sur Passer
  t = await open(browser, "?teacher=1&out=1"); await login(t.page); await wait(1100); await t.page.click("#zooIntro .zi-skip"); await wait(700); s = await state(t.page);
  ok("Passer : film retiré tout de suite", !s.box && s.space);
  await t.ctx.close();

  // 10. déconnexion pendant le film
  t = await open(browser, "?teacher=1&out=1"); await login(t.page); await wait(1000);
  await t.page.evaluate(() => { window.__auth.signedIn = false; window.__auth.listeners.forEach(f => f("SIGNED_OUT")); }); await wait(700); s = await state(t.page);
  ok("déconnexion pendant le film : film retiré, écran de connexion", !s.box && s.auth);
  await t.ctx.close();

  // 11. vidéo inaccessible : image de secours, puis entrée
  t = await open(browser, "?teacher=1&out=1", { routes: p => p.route(/intro\/.*\.(mp4|webm)/, r => r.abort()) }); await login(t.page); await wait(1100); s = await state(t.page);
  ok("vidéo inaccessible : image de secours affichée", s.box && s.img && !s.video);
  await wait(3600); s = await state(t.page);
  ok("vidéo inaccessible : entrée dans l'espace ensuite", !s.box && s.space);
  await t.ctx.close();

  // 12. rien d'accessible (ni vidéo ni image) : entrée directe
  t = await open(browser, "?teacher=1&out=1", { routes: p => p.route(/intro\//, r => r.abort()) }); await login(t.page); await wait(2200); s = await state(t.page);
  ok("vidéo et image inaccessibles : entrée directe", !s.box && s.space);
  await t.ctx.close();

  // 13. connexion lente : vidéo retenue 4 s -> image de secours sans attendre, jamais d'écran noir bloquant
  t = await open(browser, "?teacher=1&out=1", { routes: p => p.route(/intro\/.*\.(mp4|webm)/, async r => { await wait(4000); r.continue().catch(() => {}); }) }); await login(t.page); await wait(2300); s = await state(t.page);
  ok("connexion lente : image de secours après 1,6 s", s.box && s.img);
  await wait(3000); s = await state(t.page);
  ok("connexion lente : espace ouvert en moins de 6 s", !s.box && s.space);
  await t.ctx.close();

  // 14. données lentes (?lent) : le film se termine normalement, le chargement habituel prend la suite
  t = await open(browser, "?teacher=1&out=1&lent=300"); await login(t.page); await wait(7800); s = await state(t.page);
  ok("données lentes : film fini sans être prolongé", !s.box);
  await t.ctx.close();

  // 15. téléphone 375 x 667
  t = await open(browser, "?teacher=1&out=1", { ctx: Object.assign({}, devices["iPhone SE"]) }); await login(t.page); await wait(1500); s = await state(t.page);
  const geo = await t.page.evaluate(() => { const b = document.getElementById("zooIntro"), v = b.querySelector("video"), r = v.getBoundingClientRect(), o = b.getBoundingClientRect(); return { w: r.width, h: r.height, l: r.left, ow: o.width, oh: o.height, iw: innerWidth, ih: innerHeight, sw: document.documentElement.scrollWidth }; });
  ok("téléphone : film lancé, voile plein écran", s.box && s.time > 0 && geo.ow === geo.iw && geo.oh === geo.ih, JSON.stringify(geo));
  ok("téléphone : titre entier visible (71 % du film à l'écran), pas de décalage de page", geo.iw / geo.w > 0.70 && geo.sw <= geo.iw);
  await t.page.screenshot({ path: process.env.SHOT || "/dev/null" }).catch(() => {});
  await t.ctx.close();

  // 16. admin : rubrique, boutons d'essai, Revoir ne touche pas à l'historique
  t = await open(browser, "?out=1", { store: "{}" }); await login(t.page); await wait(900); s = await state(t.page);
  ok("admin, fonction non activée : pas de film à la connexion", !s.box);
  await t.page.click('[data-tab="general"]'); await t.page.click("#introTile"); await wait(200);
  const labels = await t.page.evaluate(() => [].map.call(document.querySelectorAll("#introBox button, #introBox label"), x => x.textContent.trim()));
  ok("admin : rubrique complète", ["Activer l’introduction", "Activer le son", "🎬 Revoir l’introduction", "▶ Version longue", "▶ Version courte", "🖼️ Image de secours", "↺ Remettre à zéro mon historique"].every(x => labels.indexOf(x) >= 0), labels.length + " commandes");
  await t.page.click("text=▶ Version courte"); await wait(600); s = await state(t.page);
  ok("admin : essai de la version courte", s.box && /intro-courte/.test(s.src));
  await wait(2400);
  await t.page.click("text=🖼️ Image de secours"); await wait(700); s = await state(t.page);
  ok("admin : essai de l'image de secours", s.box && s.img); await wait(3400);
  await t.page.click("text=🎬 Revoir l’introduction"); await wait(800); s = await state(t.page);
  ok("Revoir : film long, historique inchangé", s.box && /intro-longue/.test(s.src) && !(s.store.acc && s.store.acc[MAIL] && s.store.acc[MAIL].first));
  await t.page.keyboard.press("Escape"); await wait(600); s = await state(t.page);
  ok("Échap : film retiré", !s.box);
  ok("admin : aucune erreur de script", t.errors.length === 0, t.errors.join(" | "));
  await t.ctx.close();
  await browser.close();

  // 17. son bloqué par le navigateur : le film part quand même, en muet
  const b2 = await chromium.launch();
  t = await open(b2, "?teacher=1&out=1", { routes: p => p.addInitScript(() => { const real = HTMLMediaElement.prototype.play;   /* comme Safari : lecture avec son refusée */
    HTMLMediaElement.prototype.play = function () { if (!this.muted) return Promise.reject(new DOMException("son refusé", "NotAllowedError")); return real.call(this); }; }) });
  await login(t.page); await wait(1200); s = await state(t.page);
  ok("son bloqué : film lancé en muet, connexion non bloquée", s.box && s.time > 0 && s.muted === true && s.space, "muted=" + s.muted + " t=" + s.time.toFixed(2));
  await t.ctx.close(); await b2.close();

  console.log(fails ? fails + " échec(s)" : "Tout est bon.");
  process.exit(fails ? 1 : 0);
})();
