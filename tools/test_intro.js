/* Essais de l'introduction cinématique (espace enseignant).
   Préparer : python3 tools/build_test_pages.py ; python3 -m http.server 8766 --bind 127.0.0.1 --directory tools/test-site
   Lancer   : node tools/test_intro.js */
const { chromium, devices } = require("playwright");
const BASE = "http://127.0.0.1:8766/";
const MAIL = "maitresse@test.invalid";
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
const state = page => page.evaluate(() => { const b = document.getElementById("zooIntro"), v = b && b.querySelector("video");
  return { box: !!b, video: !!v, src: v ? v.currentSrc : "", time: v ? v.currentTime : 0, paused: v ? v.paused : null, muted: v ? v.muted : null,
    op: b ? +getComputedStyle(b).opacity : -1, bg: b ? getComputedStyle(b).backgroundColor : "", fit: v ? getComputedStyle(v).objectFit : "",
    vw: v ? v.getBoundingClientRect().width : 0, vh: v ? v.getBoundingClientRect().height : 0,
    btns: b ? Array.prototype.map.call(b.querySelectorAll("button"), x => x.textContent) : [], focus: document.activeElement ? (document.activeElement.id || document.activeElement.textContent) : "",
    space: !document.getElementById("space").classList.contains("hidden"), kids: document.querySelectorAll(".pb-kid").length,
    store: JSON.parse(localStorage.getItem("zoo_intro") || "{}") }; });
const seenOf = st => { const k = Object.keys(st.store.acc || {}); return k.length ? st.store.acc[k[0]].seen || "" : ""; };
const films = page => { const l = []; page.on("request", r => { if (/intro\/.*\.(mp4|webm)/.test(r.url())) l.push(r.url()); }); return l; };

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ["--autoplay-policy=no-user-gesture-required"] });
  let t, s, reqs;

  // 1. première connexion (ordinateur) : film V2, muet, boutons, fondu à 4,65 s, espace utilisable à la fin
  t = await open(browser, "?out=1&teacher=1&pedago=1"); reqs = films(t.page);
  await login(t.page); const t0 = Date.now();
  await t.page.waitForFunction(() => { const v = document.querySelector("#zooIntro video"); return v && v.currentTime > 0.3; }, null, { timeout: 5000 });
  s = await state(t.page);
  ok("1re connexion : film V2 lancé", s.video && /intro-v2\.mp4/.test(s.src) && !s.paused, s.src);
  ok("son coupé au départ", s.muted === true);
  ok("boutons « Activer le son » et « Passer » dès le début", s.btns.length === 2 && /Activer le son/.test(s.btns[0]) && s.btns[1] === "Passer", s.btns.join(" | "));
  ok("« Passer » a le focus clavier", s.focus === "Passer", s.focus);
  ok("fond anthracite, film entier (contain)", s.bg === "rgb(36, 35, 33)" && s.fit === "contain", s.bg + " " + s.fit);
  ok("espace chargé derrière le film", s.space && s.kids > 0, s.kids + " élèves");
  ok("pas encore noté « vu » pendant le film", seenOf(s) === "");
  const t1 = await t.page.evaluate(() => { const v = document.querySelector("#zooIntro video"), t = v.currentTime; document.querySelectorAll("#zooIntro button")[0].click(); return { t, muted: v.muted, t2: v.currentTime }; });
  ok("« Activer le son » : son remis sans rejouer le film", t1.muted === false && t1.t2 >= t1.t, t1.t.toFixed(2) + " → " + t1.t2.toFixed(2));
  const samples = [];
  while (Date.now() - t0 < 8000) { const x = await state(t.page); samples.push(x); if (!x.box) break; await wait(30); }
  const full = samples.filter(x => x.box && x.op > 0.98), fade = samples.filter(x => x.box && x.time >= 4.65 && x.op <= 0.98);
  ok("voile opaque jusqu’à 4,65 s", full.length && Math.max.apply(null, full.map(x => x.time)) < 4.75 && Math.max.apply(null, full.map(x => x.time)) > 4.4, "dernier instant opaque " + Math.max.apply(null, full.map(x => x.time)).toFixed(2) + " s");
  ok("fondu commencé à 4,65 s", fade.length > 0 && fade[0].time >= 4.65 && fade[0].time < 4.85, fade.length ? "1er instant en fondu " + fade[0].time.toFixed(2) + " s" : "");
  ok("pendant le fondu, le film n’a pas disparu (pas de coupure noire)", fade.every(x => x.video));
  s = await state(t.page);
  ok("voile retiré à la fin", !s.box, ((Date.now() - t0) / 1000).toFixed(1) + " s après le clic");
  ok("focus sur le titre de la page", s.focus === "pageTitle", s.focus);
  ok("noté « vu » (v2), sans adresse en clair", seenOf(s) === "v2" && JSON.stringify(s.store).indexOf("@") < 0, JSON.stringify(s.store));
  await t.page.click(".teacher-nav button[data-tab='reglages']").catch(() => {});
  await wait(300); ok("espace utilisable après le film (menu cliquable)", !(await state(t.page)).box && t.errors.length === 0, t.errors.join(" ; "));
  ok("un seul film demandé", reqs.length >= 1 && reqs.every(u => /intro-v2\.mp4/.test(u)), reqs.length + " demande(s)");
  // Une nouvelle ouverture relance le film ; pas la navigation interne
  const n0 = reqs.length;
  await t.page.goto(BASE + "enseignants-test.html?teacher=1&pedago=1");
  await t.page.getByRole("button",{name:"Passer l’introduction",exact:true}).click();
  s = await state(t.page);
  ok("nouvelle ouverture avec session gardée : intro et Passer", !s.box && s.space);
  for (const tab of ["pedagogie", "general", "pedagogie"]) { await t.page.click(".teacher-nav button[data-tab='" + tab + "']").catch(() => {}); await wait(250); }
  const sel = await t.page.$("select.pb-pick, .pb-head select");
  if (sel) { const vals = await sel.$$eval("option", o => o.map(x => x.value)); if (vals.length > 1) { await sel.selectOption(vals[1]); await wait(600); } }
  s = await state(t.page);
  ok("changement de page" + (sel ? " et de classe" : "") + " : pas d’introduction", !s.box);
  // reconnexion
  await t.page.goto(BASE + "enseignants-test.html?out=1&teacher=1&pedago=1");   // déconnecté (le faux serveur ne gère pas le bouton Déconnexion) : nouvelle connexion tapée
  await t.page.waitForSelector(".zp-tile, #authForm:not(.hidden) #email", { timeout: 5000 });
  if (await t.page.$(".zp-tile")) await t.page.click(".zp-btn.zp-secondary");   // « Autre profil » : même adresse que la 1re connexion
  await login(t.page);
  await t.page.getByRole("button",{name:"Passer l’introduction",exact:true}).click();
  s = await state(t.page);
  ok("reconnexion : le film démarre à nouveau", !s.box && s.space && reqs.length > n0, (reqs.length - n0) + " demande(s)");
  await t.ctx.close();

  // 2. Passer
  t = await open(browser, "?out=1&teacher=1"); await login(t.page);
  await t.page.waitForSelector("#zooIntro video"); await wait(500);
  await t.page.keyboard.press("Enter"); await wait(80); s = await state(t.page);
  ok("« Passer » au clavier (Entrée) : voile retiré tout de suite, noté vu, focus sur le titre", !s.box && seenOf(s) === "v2" && s.focus === "pageTitle" && s.space);
  ok("plus aucune vidéo ni son dans la page", await t.page.evaluate(() => document.querySelectorAll("video").length === 0));
  await t.ctx.close();
  // 3. Échap
  t = await open(browser, "?out=1&teacher=1"); await login(t.page);
  await t.page.waitForSelector("#zooIntro video"); await wait(500);
  await t.page.keyboard.press("Escape"); await wait(80); s = await state(t.page);
  ok("Échap : voile retiré tout de suite, noté vu", !s.box && seenOf(s) === "v2" && s.space);
  await t.ctx.close();
  // 4. réduction des animations
  t = await open(browser, "?out=1&teacher=1", { ctx: { reducedMotion: "reduce" } }); reqs = films(t.page);
  await login(t.page); await wait(1500); s = await state(t.page);
  ok("animations réduites : accès direct, film non téléchargé", !s.box && s.space && reqs.length === 0);
  await t.ctx.close();
  // 5. activée pour tous : un compte sans réglage d’essai voit l’introduction
  t = await open(browser, "?out=1&teacher=1", { store: "{}" }); reqs = films(t.page);
  await login(t.page); await wait(1500); s = await state(t.page);
  ok("activée pour tous : sans essai, le film est demandé et le voile affiché", !!s.box && reqs.length > 0);
  await t.ctx.close();
  // 6. vidéo indisponible
  t = await open(browser, "?out=1&teacher=1", { routes: p => p.route(/intro\/.*\.mp4/, r => r.abort()) });
  await login(t.page); await wait(1200); s = await state(t.page);
  ok("vidéo indisponible : espace affiché directement, pas noté vu", !s.box && s.space && seenOf(s) === "");
  await t.ctx.close();
  // 7. réseau lent (le film n’arrive qu’après 6 s)
  t = await open(browser, "?out=1&teacher=1", { routes: p => p.route(/intro\/.*\.mp4/, async r => { await wait(6000); r.continue().catch(() => {}); }) });
  await login(t.page); await wait(900); s = await state(t.page);
  ok("réseau lent : l’espace reste visible sous le lecteur", s.box && s.op === 0 && s.space);
  await wait(3000); s = await state(t.page);
  ok("réseau lent : espace affiché en moins de 4 s, sans film", !s.box && s.space);
  await t.ctx.close();
  // L’image s'arrête pendant la lecture : ne jamais garder le voile ni avaler Retour.
  t = await open(browser, "?teacher=1");
  await t.page.waitForFunction(() => document.querySelector("#zooIntro video")?.currentTime > 0.3);
  await t.page.locator("#zooIntro video").evaluate(v => v.pause());
  await t.page.locator("#zooIntro").waitFor({state:"detached",timeout:2800});
  ok("film figé : espace utilisable en moins de 3 s", (await state(t.page)).space);
  await t.page.reload();
  await t.page.getByRole("button",{name:"Passer l’introduction",exact:true}).waitFor();
  await t.page.evaluate(() => { history.pushState({test:true},"","#retour"); history.back(); });
  await t.page.waitForFunction(() => !document.getElementById("zooIntro") && !location.hash);
  ok("Retour navigateur : navigation conservée, voile retiré", (await state(t.page)).space);
  await t.ctx.close();
  // 7 bis. Une session enregistrée relance l’intro ; aucun raccourci permanent.
  t = await open(browser, "?teacher=1&pedago=1", { store: JSON.stringify({ acc: {} }) }); reqs = films(t.page);
  const skip = t.page.getByRole("button",{name:"Passer l’introduction",exact:true});
  await skip.click();
  await t.page.reload();
  await skip.click();
  ok("session gardée : l’intro revient même après l’avoir passée", !(await state(t.page)).box);
  ok("aucun bouton Revoir dans le bandeau", await t.page.locator("#introReplay").count() === 0);
  await t.page.locator(".teacher-nav button[data-tab='general']").click();
  await t.page.locator("#introTile").click();
  await t.page.getByRole("checkbox",{name:"Activer l’introduction",exact:true}).uncheck();
  await t.page.reload();
  await t.page.waitForSelector("#space:not(.hidden)");
  ok("désactivation explicite : pas de film", !(await state(t.page)).box);
  await t.ctx.close();
  // 8. données lentes : le film se termine, l’espace montre son chargement normal
  t = await open(browser, "?out=1&teacher=1&pedago=1&lent=300"); await login(t.page);
  await wait(8500); s = await state(t.page);
  ok("serveur lent : jamais coincé sur le lion", !s.box);
  await t.ctx.close();
  // 9. mauvais mot de passe
  t = await open(browser, "?out=1&teacher=1&badpw"); await login(t.page); await wait(1200); s = await state(t.page);
  ok("mauvais mot de passe : rien", !s.box && !s.space);
  await t.ctx.close();
  // 10. lecture refusée par le navigateur
  t = await open(browser, "?out=1&teacher=1");
  await t.page.addInitScript(() => { HTMLMediaElement.prototype.play = function () { return Promise.reject(new Error("NotAllowedError")); }; });
  await t.page.reload(); await login(t.page); await wait(1200); s = await state(t.page);
  ok("lecture refusée : espace affiché directement", !s.box && s.space);
  await t.ctx.close();
  // 11. ancienne mémoire (adresse en clair) : nettoyée
  t = await open(browser, "?out=1&teacher=1", { store: JSON.stringify({ trial: 1, acc: { [MAIL]: { first: 1, day: "2026-12-09" } } }) });
  await login(t.page); await t.page.waitForSelector("#zooIntro video"); s = await state(t.page);
  ok("ancienne mémoire : adresse retirée, la V2 démarre", JSON.stringify(s.store).indexOf("@") < 0);
  await t.ctx.close();
  // 12. iPhone en portrait (émulation Chromium, pas le vrai Safari)
  t = await open(browser, "?out=1&teacher=1&pedago=1", { ctx: Object.assign({}, devices["iPhone 13"]) });
  await login(t.page); await t.page.waitForFunction(() => { const v = document.querySelector("#zooIntro video"); return v && v.currentTime > 2; }, null, { timeout: 6000 });
  s = await state(t.page);
  ok("iPhone : le MP4 H.264 Baseline allégé est utilisé", /intro-v2-tablette\.mp4/.test(s.src), s.src);
  const vp = t.page.viewportSize();
  const br = await t.page.evaluate(() => Array.prototype.map.call(document.querySelectorAll("#zooIntro button"), b => { const r = b.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom, r.height]; }));
  ok("iPhone portrait : film entier dans l’écran (non rogné)", Math.round(s.vw) <= vp.width && Math.round(s.vh) <= vp.height && s.fit === "contain", Math.round(s.vw) + "×" + Math.round(s.vh) + " dans " + vp.width + "×" + vp.height);
  ok("iPhone portrait : boutons visibles et assez grands", br.length === 2 && br.every(r => r[0] >= 0 && r[2] <= vp.width && r[3] <= vp.height && r[4] >= 44), JSON.stringify(br.map(r => r.map(Math.round))));
  await t.page.waitForFunction(() => { const v = document.querySelector("#zooIntro video"); return v && v.currentTime > 3.6; }, null, { timeout: 6000 });
  const top = await t.page.evaluate(() => Array.prototype.every.call(document.querySelectorAll("#zooIntro button"), b => { const r = b.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return e === b; }));
  ok("iPhone portrait : rien ne recouvre les boutons (carte « Installer » comprise)", top && !!(await t.page.$(".zi-bar")));
  await t.page.screenshot({ path: process.env.SHOTS ? process.env.SHOTS + "/iphone-film.png" : "/dev/null" }).catch(() => {});
  await t.page.waitForFunction(() => !document.getElementById("zooIntro"), null, { timeout: 6000 });
  s = await state(t.page); ok("iPhone portrait : fin propre, espace affiché", !s.box && s.space && t.errors.length === 0, t.errors.join(" ; "));
  await t.ctx.close();
  // iPadOS en mode site de bureau, où l’UA seule ne suffit pas.
  t = await open(browser, "?teacher=1", {ctx:{userAgent:"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15",hasTouch:true,viewport:{width:1024,height:768}}});
  await t.page.addInitScript(() => {Object.defineProperty(navigator,"platform",{get:()=> "MacIntel"});Object.defineProperty(navigator,"maxTouchPoints",{get:()=>5});});
  await t.page.reload();
  await t.page.waitForFunction(() => {const v=document.querySelector("#zooIntro video");return v && v.currentTime>0.2;});
  ok("iPadOS en mode bureau : le MP4 compatible est choisi", /intro-v2-tablette\.mp4/.test((await state(t.page)).src));
  await t.page.getByRole("button",{name:"Passer l’introduction",exact:true}).click();
  await t.ctx.close();
  // 13. pages élèves : le lecteur n’y est pas
  const fs = require("fs"), path = require("path"), root = path.join(__dirname, "..");
  ok("pages élèves : aucun lecteur d’introduction", ["eleve.html", "zoo-connecte.html", "labo-calcul.html", "index.html"].every(f => fs.readFileSync(path.join(root, f), "utf8").indexOf("intro-cinematique") < 0));
  ok("interrupteur général ouvert dans le code (activée pour tous)", /var GLOBAL_ON=true;/.test(fs.readFileSync(path.join(root, "intro-cinematique.js"), "utf8")));

  await browser.close();
  console.log(fails ? "\n" + fails + " échec(s)." : "\nTout est bon.");
  process.exit(fails ? 1 : 0);
})();
