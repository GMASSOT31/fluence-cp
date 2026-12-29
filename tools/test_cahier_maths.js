/* Activités du cahier de maths : 🧊 Je lis les cubes, 👫 Je trouve le voisin, 🔟 Je décompose (19/12/2026, docs/cahier-maths/avancement.md).
   Recette au vrai point d'entrée, avec des élèves et un enseignant fictifs (faux serveurs seulement, rien hors de 127.0.0.1) :
     python3 tools/build_test_pages.py && node tools/test_cahier_maths.js        (CAPTURES=dossier : captures d'écran)
   Élève (labo-calcul-test.html) : parcours habituel sans ces activités ; parcours réglé : « Ma mission » les propose à leur palier ; séries jouées
   au doigt jusqu'au bout (pavé numérique, effacer, valider ; cases à cocher) ; ce que le serveur reçoit ; réussite, échec, progression des autres
   activités intacte ; aperçu sans compte ; GS et CE1 ; hors classe ; téléphone 375 × 667 ; ancien iPad simulé ; syntaxe.
   Enseignant (enseignants-test.html) : Pilotage du parcours MATH (bouton « + »), enregistrement, parcours des autres classes intact ; catalogue hors classe. */
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const E = require(path.join(root, "calcul", "engine.js")), C = require(path.join(root, "calcul", "cahier-maths.js"));
const PORT = 8855, BASE = "http://127.0.0.1:" + PORT + "/", SHOTS = process.env.CAPTURES || "";
let checks = 0;
function ok(cond, label) { assert.ok(cond, label); checks++; console.log("  ✓ " + label); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
const done = ids => { const o = {}; ids.forEach(k => { o[k] = { r: 1, ok: 1, q: 10, c: 10 }; }); return o; };

async function page(ctx, url, seed, opt) {
  const p = await ctx.newPage(); p.errs = [];
  p.on("pageerror", e => p.errs.push(e.message));
  p.on("dialog", d => { p.errs.push("alerte : " + d.message()); d.dismiss(); });
  await p.route("**/*", r => r.request().url().startsWith(BASE) ? r.continue() : r.abort());
  await p.addInitScript(([lv, o]) => {
    window.__said = [];
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    const stub = { speak(u) { window.__said.push(u.text); if (u.onend) setTimeout(u.onend, 5); }, cancel() {}, getVoices() { return []; }, speaking: false, pending: false, addEventListener() {} };
    Object.defineProperty(window, "speechSynthesis", { value: stub, configurable: true });
    try { localStorage.setItem("sb-test-auth-token", JSON.stringify({ access_token: "x" })); } catch (e) {}
    if (o && o.calcul) try { localStorage.setItem("zoo_matiere", "calcul"); } catch (e) {}
    if (o && o.oldIpad) { try { delete window.PointerEvent; } catch (e) {} window.PointerEvent = undefined; }
    if (lv) window.__labSeed = function (lab) { Object.keys(lv).forEach(k => { lab.me.levels[k] = lv[k]; }); };
  }, [seed || null, opt || null]);
  await p.goto(BASE + url); await sleep(1300);
  return p;
}
const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, name + ".png") }); };
const home = p => p.evaluate(() => document.getElementById("view").innerText.replace(/\s+/g, " "));
const lab = p => p.evaluate(() => ({ levels: JSON.stringify(window.__lab.me.levels), sent: window.__lab.sent || [], calls: window.__lab.calls.slice() }));
const start = async p => { await p.locator("#view .home-next").click({ force: true }); await sleep(450); };
const tap = (p, sel) => p.locator(sel).first().click({ force: true });
async function type(p, n) { for (const ch of String(n)) await tap(p, '.cm-digit[data-k="' + ch + '"]'); }
const cur = p => p.evaluate(() => { const R = window.__R; return R && R.cm ? { act: R.act, lv: R.lv, i: R.i, n: R.qs.length, q: R.q } : null; });
/* une question jouée au doigt ; good = false : une réponse fausse */
async function answer(p, good) {
  const c = await cur(p), q = c.q;
  if (c.act === "dizaines") {
    const right = q.choices.map((x, i) => x.ok ? i : -1).filter(i => i >= 0), wrong = q.choices.map((x, i) => x.ok ? -1 : i).filter(i => i >= 0);
    for (const i of (good ? right : [right[0], wrong[0]])) await tap(p, '.cm-choice[data-i="' + i + '"]');
  } else await type(p, good ? q.ans : (q.ans + 1) % 100);
  await tap(p, ".cm-ok"); await sleep(60);
}
const next = async p => { await tap(p, "#view .go-next"); await sleep(120); };
/* une série entière : miss = numéros des questions ratées ; check(question, écran) appelé avant chaque réponse */
async function series(p, miss, check, after) {
  const first = await cur(p);
  for (let i = 0; i < first.n; i++) {
    if (check) await check(await cur(p), i);
    await answer(p, !(miss || []).includes(i)); if (after) await after(i); await next(p);
  }
  await toBilan(p);
}
/* après la dernière question : éclosion, roue, jusqu'au bilan (comme tools/test_multiplication.js) */
async function toBilan(p) {
  for (let k = 0; k < 120; k++) {
    await sleep(150);
    const st = await p.evaluate(() => {
      const vis = n => !!n && !n.hidden && n.offsetParent !== null;
      const evo = document.querySelector(".evo"), go = evo && evo.querySelector(".evo-acts .go-next"), hub = document.querySelector(".reward-wheel-hub");
      let done = null; Array.from(document.querySelectorAll("#view button")).forEach(b => { if (b.textContent === "Continuer" && vis(b)) done = b; });
      if (document.querySelector(".bstars")) return "bilan";
      if (evo) { if (go && vis(go)) { go.click(); return "evo"; } const stg = evo.querySelector(".evo-stage"); if (stg) stg.click(); return "evo"; }
      if (done && hub) { done.click(); return "roue"; }
      if (hub && vis(hub) && !hub.disabled) { hub.click(); return "roue"; }
      return "attente";
    });
    if (st === "bilan") return st;
  }
  throw new Error("bilan jamais affiché");
}
const goHome = async p => { await p.evaluate(() => { const b = document.querySelector('[data-go="home"]'); if (b) b.click(); }); await sleep(450); };

(async () => {
  const server = spawn("python3", ["-u", "-m", "http.server", String(PORT), "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")]);
  let browser;
  try {
    await require("./serveur_essai").pret(server, PORT);
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
    const tablet = await browser.newContext({ viewport: { width: 1024, height: 768 }, reducedMotion: "reduce" });

    console.log("\n=== 0. Syntaxe (anciens iPad) ===");
    let acorn = null; try { acorn = require("acorn"); } catch (e) {}
    if (acorn) {
      acorn.parse(fs.readFileSync(path.join(root, "calcul/cahier-maths.js"), "utf8"), { ecmaVersion: 5 });
      acorn.parse(fs.readFileSync(path.join(root, "calcul/engine.js"), "utf8"), { ecmaVersion: 2018 });
      let n = 0; fs.readFileSync(path.join(root, "labo-calcul.html"), "utf8").replace(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g, (m, js) => { acorn.parse(js, { ecmaVersion: 2018 }); n++; return m; });
      ok(n >= 2, "calcul/cahier-maths.js en ES5, calcul/engine.js et les " + n + " scripts de labo-calcul.html en ES2018");
      const css = fs.readFileSync(path.join(root, "labo-calcul.html"), "utf8").split("\n").filter(l => /^\s*\.cm-|@media.*\.cm-/.test(l)).join("\n");
      ok(css.length > 500 && !/\bgap\s*:|aspect-ratio|inset\s*:|clamp\(|:has\(/.test(css), "styles des trois activités sans gap, aspect-ratio, inset, clamp ni :has (Safari 12)");
    } else console.log("  (acorn absent : syntaxe non vérifiée)");

    console.log("\n=== 1. Élève au parcours habituel : rien ne change ===");
    let p = await page(tablet, "labo-calcul-test.html");
    let h = await home(p);
    ok(/Écouter|Nombres de 0 à 5/.test(h) && !/cubes|voisin|décompose/i.test(h), "sans réglage : la mission habituelle (Écouter), aucune des trois activités");
    let seen = "";
    for (const v of ["cartes", "reconnues", "progres"]) { await p.evaluate(x => { const b = document.querySelector('[data-go="' + x + '"]'); if (b) b.click(); }, v); await sleep(350); seen += await p.evaluate(() => document.body.innerText); }
    ok(!/Je lis les cubes|Je trouve le voisin|Je décompose/.test(seen) && !p.errs.length, "ni dans les cartes, ni dans « Ma progression » d’un élève qui ne les a pas");
    await p.close();

    console.log("\n=== 2. Parcours réglé par l’enseignant : 👫 Je trouve le voisin, à son palier ===");
    const PATH = "labo-calcul-test.html?parcours=nombres_addition_voisin_cubes_dizaines";
    const base0 = done(["nombres:n0", "addition:a0"]);
    p = await page(tablet, PATH, base0);
    h = await home(p);
    ok(/Je trouve le voisin/.test(h) && /Le voisin, de 0 à 5/.test(h), "« Ma mission » propose le voisin de 0 à 5 après Écouter et Addition du premier palier");
    const before = JSON.parse((await lab(p)).levels);
    await start(p);
    let c = await cur(p);
    ok(c && c.act === "voisin" && c.lv === "qv5" && c.n === 10, "la série s’ouvre : 10 questions (réglage commun de la classe)");
    /* pavé : vide = pas de validation ; effacer ; deux chiffres au plus */
    ok(await p.locator(".cm-ok").isDisabled() && await p.locator(".cm-del").isDisabled(), "rien d’écrit : « Valider » et « Effacer » éteints");
    await type(p, 7); await tap(p, ".cm-del");
    ok((await p.locator(".cm-hole").innerText()) === "?" && await p.locator(".cm-ok").isDisabled(), "« Effacer » retire le chiffre, la case redevient vide");
    await type(p, 123);
    ok((await p.locator(".cm-hole").innerText()) === "12", "deux chiffres au plus dans la case");
    await tap(p, ".cm-del"); await tap(p, ".cm-del");
    const seenQ = [];
    await series(p, [], async (q) => {
      const dom = await p.evaluate(() => ({ dir: document.querySelector(".cm-voisin").getAttribute("data-dir"), known: document.querySelector(".cm-known").textContent, tag: document.querySelector(".cm-tag:not(.cm-tag0)").textContent, ask: document.querySelector(".cm-ask").textContent,
        first: document.querySelector(".cm-voisin .cm-cell").querySelector(".cm-hole") ? "hole" : "known" }));
      seenQ.push(q.q.n + ":" + q.q.dir);
      assert.ok(q.q.n >= 0 && q.q.n <= 5 && q.q.ans >= 0 && q.q.ans <= 5, "bornes " + JSON.stringify(q.q));
      assert.equal(dom.known, String(q.q.n)); assert.equal(dom.dir, q.q.dir < 0 ? "avant" : "apres");
      assert.equal(dom.tag, q.q.dir < 0 ? "juste avant" : "juste après"); assert.equal(dom.first, q.q.dir < 0 ? "hole" : "known");
      assert.ok(dom.ask.includes(q.q.dir < 0 ? "juste avant " + q.q.n : "juste après " + q.q.n));
    });
    ok(seenQ.length === 10 && !seenQ.includes("0:-1") && !seenQ.includes("5:1"), "10 questions entre 0 et 5 : jamais « avant 0 » ni « après 5 » ; la case vide est à gauche (avant) ou à droite (après), avec le mot écrit");
    let L = await lab(p), s = L.sent[L.sent.length - 1];
    ok(L.sent.length === 1 && s.p_activity === "addition" && s.p_level === "qv5" && s.p_total === 10 && s.p_correct === 10, "le serveur reçoit une étape rangée avec l’addition (qv5), 10 sur 10, une seule fois");
    let after = JSON.parse(L.levels);
    ok(after["addition:qv5"].ok === 1 && JSON.stringify(after["nombres:n0"]) === JSON.stringify(before["nombres:n0"]) && JSON.stringify(after["addition:a0"]) === JSON.stringify(before["addition:a0"]) && Object.keys(after).length === Object.keys(before).length + 1,
      "étape réussie enregistrée ; les réussites d’Écouter et d’Addition ne bougent pas");
    h = await home(p);
    ok(/Série terminée/.test(h) && /10 bonnes réponses sur 10/.test(h), "bilan : « Tu as 10 bonnes réponses sur 10 »");
    await goHome(p); h = await home(p);
    ok(/Je lis les cubes/.test(h) && /Les cubes, de 1 à 5/.test(h), "la mission continue dans le même palier : les cubes de 1 à 5");

    console.log("\n=== 3. 🧊 Je lis les cubes : cubes seuls jusqu’à 10 ===");
    await start(p);
    await series(p, [2], async (q) => {
      const d = await p.evaluate(() => ({ tens: document.querySelectorAll(".cm-cubes .cm-ten").length, units: document.querySelectorAll(".cm-cubes .cm-unit").length, bars: document.querySelectorAll(".cm-cubes .cm-bar").length,
        label: document.querySelector(".cm-cubes svg").getAttribute("aria-label"), text: document.querySelector(".cm-cubes").textContent }));
      assert.equal(d.units, q.q.n); assert.equal(d.tens, 0); assert.equal(d.bars, 0);
      assert.ok(q.q.n >= 1 && q.q.n <= 5); assert.ok(!/\d/.test(d.label + d.text), "le dessin ne dit pas le nombre");
    });
    L = await lab(p); s = L.sent[L.sent.length - 1];
    ok(s.p_level === "qc5" && s.p_activity === "addition" && s.p_correct === 9 && s.p_total === 10, "de 1 à 5 : autant de cubes dessinés que le nombre, sans barre ; une erreur comptée (9 sur 10)");
    ok(JSON.parse(L.levels)["addition:qc5"].ok === 1, "9 sur 10 : série réussie au seuil de la classe (80 %)");
    await p.close();

    console.log("\n=== 4. 🧊 Barres de dix dès que le domaine dépasse 10 ===");
    const upTo = (act, id) => { const o = []; for (const l of E.XLEVELS[act]) { if (l.id === id) break; o.push("addition:" + l.id); } return o; };
    p = await page(tablet, "labo-calcul-test.html?parcours=cubes", done(upTo("cubes", "qc49")));
    ok(/Les cubes, de 40 à 49/.test(await home(p)), "élève qui a réussi les étapes d’avant : cubes de 40 à 49");
    await start(p); await shot(p, "cubes-tablette");
    const fit = await p.evaluate(() => ({ bottom: document.querySelector(".cm-acts").getBoundingClientRect().bottom, h: innerHeight, sw: document.documentElement.scrollWidth, w: innerWidth }));
    ok(fit.bottom <= fit.h && fit.sw <= fit.w, "tablette 1024 × 768 : dessin, pavé et « Valider » visibles sans faire défiler");
    let wrongSeen = "";
    await series(p, [0, 1, 2], async (q, i) => {
      const d = await p.evaluate(() => ({ bars: [].map.call(document.querySelectorAll(".cm-cubes .cm-bar"), g => g.querySelectorAll(".cm-ten").length), units: document.querySelectorAll(".cm-cubes .cm-unit").length }));
      assert.equal(d.bars.length, 4); assert.ok(d.bars.every(x => x === 10)); assert.equal(d.bars.length * 10 + d.units, q.q.n); assert.ok(q.q.n >= 40 && q.q.n <= 49);
    }, async (i) => {
      if (i === 1) { wrongSeen = await p.evaluate(() => document.querySelector(".msg").textContent + " | " + document.querySelector(".cm-out").textContent + " | " + getComputedStyle(document.querySelector(".cm-keys")).display); await shot(p, "cubes-erreur"); }
    });
    ok(/Pas tout à fait\. Il y avait 4\d cubes : 4 barres de dix/.test(wrongSeen) && /✗/.test(wrongSeen) && /none$/.test(wrongSeen), "erreur : « ✗ » devant la réponse, la correction est écrite (barres de dix et cubes), le pavé laisse la place à « Suivant »");
    L = await lab(p); s = L.sent[L.sent.length - 1];
    ok(s.p_level === "qc49" && s.p_correct === 7 && !JSON.parse(L.levels)["addition:qc49"].ok, "4 barres de 10 cubes + les unités = le nombre, à chaque question ; 7 sur 10 : série non réussie, l’étape reste à faire");
    h = await home(p);
    ok(/refaire cette série/.test(h) && /Je réessaie/.test(h), "bilan : « Tu peux refaire cette série », bouton « Je réessaie »");
    await goHome(p);
    ok(/Les cubes, de 40 à 49/.test(await home(p)) && !p.errs.length, "la mission repropose la même étape");
    await p.close();

    console.log("\n=== 5. 👫 Passage de dizaine (30 à 39) ===");
    p = await page(tablet, "labo-calcul-test.html?parcours=voisin", done(upTo("voisin", "qv39")));
    await start(p); await shot(p, "voisin-tablette");
    const qs39 = [];
    await series(p, [], async (q) => { qs39.push(q.q); });
    ok(qs39.some(q => q.n === 30 && q.dir === -1 && q.ans === 29) && qs39.every(q => q.n >= 30 && q.n <= 39 && q.ans <= 39 && q.ans >= 29) && !qs39.some(q => q.n === 39 && q.dir === 1),
      "série 30–39 jouée : « juste avant 30 » (29) est demandé, jamais « juste après 39 »");
    ok((await lab(p)).sent[0].p_level === "qv39" && !p.errs.length, "série rangée (qv39)");
    await p.close();

    console.log("\n=== 6. 🔟 Je décompose (41 à 49) ===");
    p = await page(tablet, "labo-calcul-test.html?parcours=dizaines", done(upTo("dizaines", "qd49")));
    ok(/Je décompose/.test(await home(p)) && /Dizaines et unités, de 41 à 49/.test(await home(p)), "mission : Je décompose, de 41 à 49");
    await start(p); await shot(p, "decompose-tablette");
    c = await cur(p);
    let st = await p.evaluate(() => ({ n: document.querySelectorAll(".cm-choice").length, txt: [].map.call(document.querySelectorAll(".cm-choice .cm-txt"), e => e.textContent), okOff: document.querySelector(".cm-ok").disabled, num: document.querySelector(".cm-num").textContent }));
    ok(st.n === 6 && new Set(st.txt).size === 6 && st.okOff && st.num === String(c.q.n), "six écritures différentes sous le nombre, « Valider » éteint tant que rien n’est choisi");
    const R6 = c.q.choices.map((x, i) => x.ok ? i : -1).filter(i => i >= 0), W6 = c.q.choices.map((x, i) => x.ok ? -1 : i).filter(i => i >= 0);
    await tap(p, '.cm-choice[data-i="' + R6[0] + '"]');
    ok(await p.locator(".cm-ok").isDisabled() && /1 écriture choisie sur 2/.test(await p.locator(".cm-count").innerText()), "une seule écriture choisie : pas de validation possible");
    await tap(p, '.cm-choice[data-i="' + W6[0] + '"]'); await tap(p, '.cm-choice[data-i="' + R6[1] + '"]');
    st = await p.evaluate(() => ({ on: [].filter.call(document.querySelectorAll(".cm-choice"), b => b.getAttribute("aria-pressed") === "true").length, count: document.querySelector(".cm-count").textContent, marks: [].map.call(document.querySelectorAll('.cm-choice[aria-pressed="true"] .cm-mark'), e => e.textContent).join("") }));
    ok(st.on === 2 && /déjà choisi deux/.test(st.count) && st.marks === "✓✓", "une troisième écriture n’est pas prise (message), les deux choisies sont cochées « ✓ » (pas seulement une couleur)");
    await tap(p, '.cm-choice[data-i="' + W6[0] + '"]'); await tap(p, '.cm-choice[data-i="' + R6[1] + '"]');   /* on enlève la fausse, on prend la bonne */
    await tap(p, ".cm-ok"); await sleep(80);
    st = await p.evaluate(() => ({ msg: document.querySelector(".msg").textContent, juste: document.querySelectorAll(".cm-choice.right").length, off: [].every.call(document.querySelectorAll(".cm-choice"), b => b.disabled) }));
    ok(/Bravo/.test(st.msg) && st.juste === 2 && st.off, "les deux bonnes écritures : « Bravo », marquées « ✓ juste », plus rien à toucher");
    await next(p);
    /* une fausse + une juste */
    await answer(p, false);
    st = await p.evaluate(() => ({ msg: document.querySelector(".msg").textContent, right: [].map.call(document.querySelectorAll(".cm-choice.right .cm-mark"), e => e.textContent), wrong: [].map.call(document.querySelectorAll(".cm-choice.wrong .cm-mark"), e => e.textContent) }));
    ok(/Pas tout à fait/.test(st.msg) && /c’est \d0 \+ \d, et c’est aussi 10 \+ 10/.test(st.msg) && st.right.join() === "✓ juste,✓ juste" && st.wrong.join() === "✗ faux", "une fausse choisie : question ratée, les deux justes sont montrées « ✓ juste », la fausse « ✗ faux », la correction est écrite");
    await shot(p, "decompose-erreur");
    await next(p);
    const all6 = [];
    for (let i = 2; i < 10; i++) {
      const q = (await cur(p)).q; all6.push(q);
      const g = q.choices.filter(x => x.ok).map(x => x.t).sort().join("|"), t = Math.floor(q.n / 10), u = q.n % 10;
      assert.equal(g, [10 * t + " + " + u, Array(t).fill(10).concat([u]).join(" + ")].sort().join("|"));
      assert.ok(q.choices.every(x => x.ok === (C.sum(x.t) === q.n)));
      await answer(p, true); await next(p);
    }
    const places = all6.map(q => q.choices.map(x => x.ok ? 1 : 0).join(""));
    ok(new Set(places).size >= 4 && places.every((x, i) => i === 0 || x !== places[i - 1]), "8 autres questions : toujours exactement deux écritures justes (dizaines + unités, dix répété + unités), aucune fausse de même somme, places qui changent (" + new Set(places).size + " dispositions)");
    await toBilan(p);
    L = await lab(p); s = L.sent[0];
    ok(s.p_level === "qd49" && s.p_correct === 9 && s.p_total === 10 && JSON.parse(L.levels)["addition:qd49"].ok === 1 && !p.errs.length, "série rangée (qd49), 9 sur 10, réussie");
    await p.close();

    console.log("\n=== 7. Les réussites se relisent après rechargement ; cartes de l’élève ===");
    p = await page(tablet, PATH, Object.assign(done(["nombres:n0", "addition:a0", "addition:qv5", "addition:qc5", "nombres:n1"]), {}));
    h = await home(p);
    ok(!/0 à 5|1 à 5/.test(h), "étapes du premier palier déjà réussies : la mission est plus loin (" + h.slice(0, 60) + ")");
    await p.evaluate(() => { const b = document.querySelector('[data-go="progres"]'); if (b) b.click(); }); await sleep(400);
    const prog = await p.evaluate(() => document.getElementById("view").innerText);
    ok(/Je trouve le voisin/.test(prog) && /Je lis les cubes/.test(prog) && !/qv5|qc5/.test(prog), "« Ma progression » montre les deux activités avec leurs étapes (jamais un identifiant technique)");
    await p.evaluate(() => { const b = document.querySelector('[data-go="cartes"]'); if (b) b.click(); }); await sleep(400);
    const cards = await p.evaluate(() => document.getElementById("view").innerText);
    ok(!p.errs.length && !/undefined|qv5|qc5/.test(cards), "cartes d’animaux sans erreur");
    await p.close();

    console.log("\n=== 8. Aperçu de l’enseignant (sans compte élève), GS et CE1 ===");
    p = await page(tablet, "index.html");
    await p.evaluate(base => new Promise(res => {
      const f = document.createElement("iframe"); f.id = "pv"; f.style.cssText = "position:fixed;left:0;top:0;width:1000px;height:740px;z-index:99999;background:#fff";
      window.addEventListener("message", e => { if (e.data && e.data.zooExercisePreviewReady) { f.contentWindow.postMessage({ zooExercisePreview: { act: "dizaines", id: "qd29", settings: { questions: 5 } } }, location.origin); } if (e.data && e.data.zooExercisePreviewStarted) res(); });
      f.src = base + "labo-calcul-test.html?apercu=1"; document.body.appendChild(f);
    }), BASE);
    await sleep(600);
    const fr = p.frameLocator("#pv");
    ok(await fr.locator(".cm-choice").count() === 6, "aperçu : l’exercice « Je décompose » s’ouvre dans le cadre, sans connexion");
    for (let i = 0; i < 5; i++) {
      const ids = await p.frames()[1].evaluate(() => window.__R.q.choices.map((x, k) => x.ok ? k : -1).filter(k => k >= 0));
      for (const k of ids) await fr.locator('.cm-choice[data-i="' + k + '"]').click({ force: true });
      await fr.locator(".cm-ok").click({ force: true }); await sleep(60); await fr.locator(".go-next").click({ force: true }); await sleep(120);
    }
    await sleep(300);
    const pv = await p.frames()[1].evaluate(() => ({ text: document.getElementById("view").innerText, calls: (window.__lab && window.__lab.calls || []).filter(x => /submit|save/.test(x)).length }));
    ok(/Série terminée/.test(pv.text) && /Série réussie/.test(pv.text) && pv.calls === 0, "aperçu joué jusqu’au bout : « Série réussie », rien n’est envoyé ni enregistré");
    await p.close();
    for (const g of [["gs=1", "GS"], ["ce1=1", "CE1"]]) {
      p = await page(tablet, "labo-calcul-test.html?" + g[0] + "&parcourseleve=nombres_voisin");
      const t = await home(p);
      ok(!p.errs.length && t.length > 20, "élève de " + g[1] + " avec le voisin dans son parcours : l’accueil s’affiche sans erreur (" + t.slice(0, 50).trim() + "…)");
      await p.close();
    }

    console.log("\n=== 9. Téléphone 375 × 667 et ancien iPad simulé ===");
    const phone = await browser.newContext({ viewport: { width: 375, height: 667 }, hasTouch: true, reducedMotion: "reduce" });
    for (const t of [["cubes", "qc99"], ["voisin", "qv99"], ["dizaines", "qd99"]]) {
      p = await page(phone, "labo-calcul-test.html?parcours=" + t[0], done(upTo(t[0], t[1])), { oldIpad: true });
      await p.locator("#view .home-next").tap({ force: true }); await sleep(450); await shot(p, t[0] + "-telephone");
      const m = await p.evaluate(() => {
        const r = s => [].map.call(document.querySelectorAll(s), e => e.getBoundingClientRect());
        const t = r(".cm-key, .cm-choice");
        return { sw: document.documentElement.scrollWidth, w: innerWidth, minH: Math.min.apply(null, t.map(x => x.height)), minW: Math.min.apply(null, t.map(x => x.width)), n: t.length, out: t.some(x => x.left < 0 || x.right > innerWidth + 1), pe: typeof window.PointerEvent };
      });
      ok(m.sw <= m.w && !m.out && m.n >= 7 && m.minH >= 44 && m.minW >= 44, t[0] + " (" + t[1] + ") : pas de débordement en largeur, " + m.n + " boutons d’au moins 44 px (plus petit : " + Math.round(m.minW) + " × " + Math.round(m.minH) + ")");
      /* une question au doigt, sans PointerEvent (anciens iPad) */
      const q = (await cur(p)).q;
      if (t[0] === "dizaines") { for (const i of q.choices.map((x, k) => x.ok ? k : -1).filter(k => k >= 0)) await p.locator('.cm-choice[data-i="' + i + '"]').tap({ force: true }); }
      else for (const ch of String(q.ans)) await p.locator('.cm-digit[data-k="' + ch + '"]').tap({ force: true });
      await p.locator(".cm-ok").tap({ force: true }); await sleep(100);
      const nx = await p.evaluate(() => { const b = document.querySelector("#view .go-next"), r = b.getBoundingClientRect(); return { msg: document.querySelector(".msg").textContent, vis: r.top >= 0 && r.bottom <= innerHeight + 1 }; });
      ok(/Bravo/.test(nx.msg) && nx.vis && m.pe === "undefined" && !p.errs.length, t[0] + " : réponse au doigt sans PointerEvent, « Suivant » visible à l’écran après la réponse");
      await p.close();
    }

    console.log("\n=== 10. Enseignant : Pilotage du parcours MATH, bouton « + » ===");
    const tctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
    const t = await page(tctx, "enseignants-test.html?role=teacher&teacher=1&pedago=1", null, { calcul: true });
    await t.locator('.teacher-nav [data-tab="pedagogie"]').evaluate(el => el.click()); await sleep(600);
    await t.getByText("Pilotage du parcours MATH", { exact: false }).first().click(); await sleep(600);
    const flow = t.locator(".calc-flow");
    const saved = () => t.evaluate(() => JSON.stringify((window.__auth.zooSettings.settings || {}).calcPaths || null));
    const s0 = await saved();
    let rail = await flow.locator(".calc-flow-rail [data-act]").evaluateAll(els => els.map(e => e.dataset.act));
    ok(rail.join() === "nombres,addition,soustraction" && await flow.locator("[data-add=cubes]").count() === 1 && await flow.locator("[data-add=voisin]").count() === 1 && await flow.locator("[data-add=dizaines]").count() === 1,
      "parcours habituel inchangé (Écouter, Addition, Soustraction) ; les trois activités sont dans « à ajouter », pas dans le parcours");
    ok(/Je lis les cubes/.test(await flow.locator("[data-add=cubes]").innerText()) && /Je trouve le voisin/.test(await flow.locator("[data-add=voisin]").innerText()) && /Je décompose/.test(await flow.locator("[data-add=dizaines]").innerText()), "boutons « + » nommés comme chez l’élève");
    await flow.locator("[data-add=voisin]").click(); await sleep(300);
    await t.waitForFunction(() => Object.values(((window.__auth.zooSettings.settings || {}).calcPaths || {}).classes || {}).some(e => e.steps.includes("voisin")));
    const s1 = JSON.parse(await saved()), cls = Object.keys(s1.classes);
    ok(cls.length === 1 && s1.classes[cls[0]].steps.join() === "nombres,addition,soustraction,voisin" && Object.keys(s1.students || {}).length === 0, "« + Je trouve le voisin » : enregistré pour CETTE classe seulement, à la suite, les autres activités gardent leur place (" + s0 + " → " + s1.classes[cls[0]].steps.join(" › ") + ")");
    await shot(t, "enseignant-parcours");
    await flow.getByRole("button", { name: "Voir les exercices de « Je trouve le voisin »" }).click(); await sleep(300);
    const det = await flow.innerText();
    ok(/Le voisin, de 0 à 5/.test(det), "toucher la carte : les étapes du voisin pour le palier affiché (Le voisin, de 0 à 5)");
    await flow.getByRole("button", { name: "▶ Essayer l’exercice" }).click(); await sleep(1500);
    const pf = t.frames().find(f => /labo-calcul/.test(f.url()));
    let tried = false;
    if (pf) { try { await pf.locator(".cm-voisin").first().waitFor({ timeout: 8000 }); tried = true; } catch (e) { } }
    ok(tried, "« ▶ Essayer l’exercice » : la vraie série du voisin s’ouvre dans la fenêtre d’aperçu, sans compte élève" + (pf ? "" : " (aucune fenêtre d’aperçu trouvée)"));
    await shot(t, "enseignant-essayer");
    await t.evaluate(() => { const x = document.querySelector("dialog.exercise-preview button"); if (x) x.click(); }); await sleep(300);
    await flow.getByRole("button", { name: "Retirer « Je trouve le voisin » du parcours" }).click(); await sleep(400);
    rail = await flow.locator(".calc-flow-rail [data-act]").evaluateAll(els => els.map(e => e.dataset.act));
    ok(rail.join() === "nombres,addition,soustraction" && await flow.locator("[data-add=voisin]").count() === 1, "« × » la retire : retour au parcours habituel");
    ok(!t.errs.length, "aucune erreur dans la page enseignant");

    await t.close();

    console.log("\n=== 11. Hors classe : l’enseignant attribue, l’élève joue (vrai formulaire, vraie série) ===");
    const hctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
    const te = await page(hctx, "enseignants-test.html?teacher=1&role=teacher&pedago=1&gs=1"); await sleep(1300);
    await te.waitForFunction(() => !!window.CalcTeacher && document.querySelectorAll(".pb-kid").length >= 12);
    await te.evaluate(() => { window.FauxMode.reset(); window.FauxMode.setNow("2026-12-07T10:00"); });   /* lundi 10 h */
    const box = te.locator("[data-hc-student]");
    const pick = (label, value) => te.locator('.hc-out-f:has(span:text-is("' + label + '")) select').selectOption(value);
    const opts = label => te.locator('.hc-out-f:has(span:text-is("' + label + '")) select option').evaluateAll(l => l.map(o => o.value));
    const dump = () => te.evaluate(() => (JSON.parse(localStorage.getItem("zoo_faux_mode") || "{}").out) || { students: {}, assign: [], gains: [] });
    await te.locator(".pb-kid", { hasText: "lea" }).first().click(); await box.waitFor(); await sleep(450);
    await box.locator(".hc-out-tog").click(); await sleep(150); await box.locator(".hc-out-add").click(); await sleep(200);
    await pick("Matière", "calcul"); await sleep(150);
    const acts = await opts("Activité");
    ok(["cubes", "voisin", "dizaines"].every(a => acts.includes(a)), "formulaire hors classe › Maths : Je lis les cubes, Je trouve le voisin et Je décompose sont proposés");
    await pick("Activité", "dizaines"); await sleep(100); const od = await opts("Étape");
    await pick("Activité", "cubes"); await sleep(100); const oc = await opts("Étape");
    await pick("Activité", "voisin"); await sleep(100); const ov = await opts("Étape");
    ok(oc.join() === E.XLEVELS.cubes.map(l => l.id).join() && ov.join() === E.XLEVELS.voisin.map(l => l.id).join() && od.join() === E.XLEVELS.dizaines.map(l => l.id).join(), "étapes proposées = celles du moteur (12, 12 et 8)");
    await pick("Étape", "qv10"); await sleep(100); await box.locator(".hc-out-ok").click(); await sleep(400);
    let d = await dump(); const mine = d.assign[d.assign.length - 1], LE = mine.student_id;
    ok(mine.subject === "calcul" && mine.spec.activity === "addition" && mine.spec.level === "qv10" && /Le voisin, de 0 à 10/.test(await box.innerText()), "attribué : rangé comme le serveur l’attend (addition, qv10) et relu « Le voisin, de 0 à 10 » dans la fiche");
    /* la classe passe en mode hors classe (heures par défaut : jusqu'à 16 h 30) */
    await te.locator(".pb-fback").first().click(); await sleep(300);
    await te.locator(".class-more .more-btn").first().click(); await sleep(350); await te.locator("[data-hc]").first().click(); await sleep(450);
    await te.check("#hc-on"); await sleep(350); await te.click(".hc-x"); await sleep(200);
    await te.evaluate(() => window.FauxMode.setNow("2026-12-08T17:00"));   /* mardi 17 h */
    const k = await page(hctx, "labo-calcul-test.html?classe=c1&hcid=" + LE);
    if (await k.locator(".home-welcome:not(.out-games) .go-next").count()) { await k.locator(".home-welcome:not(.out-games) .go-next").first().click({ force: true }); await sleep(200); }
    h = await home(k); const lev0 = (await lab(k)).levels;
    ok(/Je trouve le voisin/.test(h) && /Le voisin, de 0 à 10/.test(h) && await k.evaluate(() => document.body.classList.contains("mode-out")), "mardi 17 h, hors classe : l’élève voit « Je trouve le voisin · de 0 à 10 »");
    await start(k);
    c = await cur(k);
    ok(c && c.act === "voisin" && c.lv === "qv10", "le bouton ouvre la vraie série du voisin");
    const first = await cur(k);
    for (let i = 0; i < first.n; i++) { await answer(k, true); await next(k); }
    await sleep(1200);
    d = await dump(); const mine2 = d.assign.filter(x => x.id === mine.id)[0]; h = await home(k);
    const kl = await k.evaluate(() => ({ refused: window.__lab.refused, levels: JSON.stringify(window.__lab.me.levels) }));
    ok(mine2.done_count === 1 && !!mine2.done_at && /Exercice fait/.test(h) && kl.refused === 0, "série jouée jusqu’au bout : acceptée par le serveur, « Fait hors classe » une fois");
    ok(kl.levels === lev0 && !k.errs.length && !te.errs.length, "la progression de classe de l’élève n’a pas bougé ; aucune erreur");
    await k.close(); await te.close();

    console.log("\nTOUS LES CONTRÔLES PASSENT (" + checks + ")");
  } finally { if (browser) await browser.close(); server.kill(); }
})().catch(e => { console.error("\nECHEC : " + (e && e.stack || e)); process.exit(1); });
