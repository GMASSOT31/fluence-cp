/* Positionnement autonome en décodage CP (18/12/2026) : recette par Ma classe et Ma mission.
   Faux serveurs et élèves fictifs uniquement, tout accès hors de 127.0.0.1 coupé :
   python3 tools/build_test_pages.py && node tools/test_positionnement.js
   Vérifie : la banque (aucune piste par la position ou par l’image, pièges plausibles, plusieurs questions par étape) ; les règles (frontière confirmée,
   contradictions et réussite tardive isolée, « Je ne sais pas », données insuffisantes, plafond, jamais de temps) ; l’attribution seulement par le « + »
   de l’éditeur du parcours, à deux endroits différents, avec couleur et badge « Évaluation » ; ni raccourci « ⋯ », ni parcours de classe, ni hors classe ;
   l’élève seul dans Ma mission (exemples non notés, cible jamais lue, reprise après fermeture, une seule passation, réattribution, retour au parcours) ;
   Pilotage en direct : « Prénom · Positionnement à examiner » pour la bonne classe, plusieurs élèves qui finissent à des moments différents, sans doublon,
   rapport en un clic sans ouvrir la fiche, appliquer / autre étape / ignorer, rien d’automatique, rapport gardé ; diagnostic accompagné toujours là ;
   téléphone 375 × 667 et ancien iPad simulé ; syntaxe ES5 / ES2018 (si acorn est installé).
   CAPTURES=dossier enregistre des captures. */
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
let checks = 0;
function ok(label) { checks++; console.log("  ✓ " + label); }
const J = v => JSON.parse(JSON.stringify(v));
const ORDER10 = ["voy", "voy2", "l", "f", "ch", "s", "m", "r", "n", "v"];
/* progression fictive : les n premiers sons entièrement faits */
function progAt(n) {
  const ids = ORDER10.slice(0, n), readOnce = {}, done = {};
  ids.forEach(id => { done[id] = true; ["s", "m", "t"].forEach(k => { readOnce[id + ":" + k] = true; }); });
  const part = () => ({ passes: {}, done: Object.assign({}, done), tries: n });
  return { results: [], reviews: [], readOnce, listen: part(), dictee: part(), phono: part(), compr: part(), infer: { res: {}, loop: {}, tries: 0 }, xact: {}, ductus: {}, decomp: {}, pathPlan: null };
}

(async () => {
  /* ---------- 1. Banque et règles, sans navigateur ---------- */
  const sb = { window: {} }; vm.createContext(sb);
  ["exo-data.js", "positionnement-banque.js", "positionnement.js"].forEach(f => vm.runInContext(fs.readFileSync(path.join(root, f), "utf8"), sb));
  const Z = sb.window.ZooPosit, BANK = sb.window.ZooPositBank, X = sb.window.ZooExo;
  assert.ok(Z && Array.isArray(BANK) && BANK.length >= 150, "banque chargée : " + (BANK && BANK.length));
  assert.equal(X.PATH_EXTRA.indexOf("posit"), -1, "le positionnement n’est pas une activité du parcours (ni par défaut, ni classe, ni hors classe)");
  assert.equal(X.PATH_ACTS.indexOf("posit"), -1);
  const ORDER = J(sb.window.ZooPosit.steps ? vm.runInContext("(function(){var s=[];window.ZooPositBank.forEach(function(i){i.req.forEach(function(r){if(s.indexOf(r)<0)s.push(r)})});return s})()", sb) : []);
  /* ordre réel du Zoo : celui des sons par défaut de la page élève (lu plus bas dans le navigateur) ; ici, l’ordre des fiches */
  const DEF = ["voy", "voy2", "l", "f", "ch", "s", "m", "r", "n", "v", "j", "z", "p", "t", "c", "b", "d", "g", "ou", "au", "h", "on", "oi", "an", "en", "ai", "er", "fr", "fl", "in", "ain", "oin", "ian", "eu", "k", "gn", "ph", "gj", "cs", "es", "elle", "sz", "ill", "y", "ti", "w", "x", "un"];
  ORDER.forEach(s => assert.ok(DEF.indexOf(s) >= 0, "son de la banque connu de la progression : " + s));
  const ids = {};
  BANK.forEach(it => {
    assert.ok(!ids[it.id], "identifiant unique : " + it.id); ids[it.id] = 1;
    assert.ok(["sy", "mi", "im"].indexOf(it.f) >= 0 && it.traps.length === 3 && it.req.length >= 1, it.id);
    if (it.f === "im") {
      const all = [it.w].concat(it.traps);
      assert.equal(new Set(all).size, 4, "quatre écritures différentes : " + it.id);
      it.traps.forEach(t => assert.ok(Math.abs(t.length - it.w.length) <= 1 && t !== it.w, "piège de même longueur (à une lettre près) : " + it.id + " " + t));
    } else {
      const pics = [it.pic[0]].concat(it.traps.map(t => t[0])), names = [it.pic[1]].concat(it.traps.map(t => t[1]));
      assert.equal(new Set(pics).size, 4, "quatre images différentes : " + it.id);
      assert.equal(new Set(names).size, 4, "quatre noms différents : " + it.id);
      if (it.f === "sy") it.traps.forEach(t => assert.ok(t[1].toLowerCase().indexOf(it.w.toLowerCase()) !== 0, "aucune image piège ne commence comme la syllabe : " + it.id + " / " + t[1]));
      if (it.f === "mi" && !it.e) assert.ok(it.traps.filter(t => t[1].charAt(0) === it.w.charAt(0)).length >= 2, "question fine : au moins deux pièges commencent par la même lettre : " + it.id);
    }
  });
  const steps = Z.steps(DEF, 7);
  assert.ok(steps.length >= 40, "étapes vérifiables : " + steps.length);
  steps.forEach(s => { assert.ok(s.items.length >= 2 && s.items.some(i => Z.fine(i)), "au moins deux questions dont une fine pour « " + s.son + " »"); });
  ["voy", "voy2", "l", "f", "ch", "s", "m"].forEach(s => assert.ok(steps.some(x => x.son === s && x.items.length >= 2), "premières étapes : plusieurs questions pour « " + s + " »"));
  ok("banque : " + BANK.length + " questions, " + steps.length + " étapes vérifiables (dont les premières), pièges plausibles, images toutes différentes");
  /* la bonne réponse n’a pas de place préférée : sur 4 questions de suite, elle occupe les 4 places ; l’ordre change d’une passation à l’autre */
  const place = (it, n, seed) => Z.layout(it, n, seed).findIndex(c => c.ok);
  [11, 222, 3333].forEach(seed => { for (let b = 0; b < 5; b++) { const got = [0, 1, 2, 3].map(k => place(BANK[(b * 4 + k) % BANK.length], b * 4 + k, seed)); assert.deepEqual(got.slice().sort(), [0, 1, 2, 3], "places équilibrées par bloc de quatre"); } });
  const seqs = new Set([1, 2, 3, 4, 5, 6, 7, 8].map(seed => [0, 1, 2, 3, 4, 5, 6, 7].map(n => place(BANK[n], n, seed)).join("")));
  assert.ok(seqs.size >= 6, "l’ordre des choix varie d’une passation à l’autre");
  const cnt = [0, 0, 0, 0]; for (let seed = 1; seed <= 50; seed++) for (let n = 0; n < 16; n++) cnt[place(BANK[n], n, seed)]++;
  assert.deepEqual(cnt, [200, 200, 200, 200], "sur 800 questions, chaque place porte la bonne réponse autant que les autres");
  ok("aucune piste par la position : places équilibrées et ordre variable");

  /* passations simulées : answer(étape, question, n) → 1 | 0 | -1 */
  function sim(order, answer, opt) {
    const ans = [], seen = []; let nx, guard = 0;
    while ((nx = Z.next(order, ans, opt)) && guard++ < 60) { seen.push(nx.son); ans.push({ id: nx.item.id, r: answer(order.indexOf(nx.son), nx.item, ans.length) }); }
    return { ans, seen, res: Z.result(order, ans, { seed: opt.seed, cur: opt.cur, engaged: !!opt.cur }) };
  }
  const iT = DEF.indexOf("t");
  let tot = 0, maxN = 0;
  [3, 17, 4242, 99991].forEach(seed => {
    const a = sim(DEF, i => i <= iT ? 1 : 0, { seed, start: "voy" });
    assert.equal(a.res.enough, true); tot += a.ans.length; maxN = Math.max(maxN, a.ans.length);
    assert.ok(Math.abs(DEF.indexOf(a.res.rec) - (iT + 1)) <= 1, "élève qui lit jusqu’à « t » : étape proposée juste après (" + a.res.rec + ")");
    assert.ok(a.ans.length >= 8, "pas d’arrêt tant que la frontière n’est pas confirmée : " + a.ans.length + " questions");
    const lo = a.res.steps.filter(s => s.v === "pass" || s.v === "just").pop(), hi = a.res.steps.filter(s => s.v === "fail")[0];
    assert.ok(lo.items.length >= 3 && hi.items.length >= 3, "confirmation autour de la frontière : au moins trois questions de chaque côté");
    assert.equal(new Set(a.ans.map(x => x.id)).size, a.ans.length, "aucune question posée deux fois");
  });
  assert.ok(maxN <= Z.MAX_ITEMS + 1, "plafond de questions respecté : " + maxN);
  ok("frontière trouvée puis confirmée (élève fictif qui lit jusqu’à « t ») : " + Math.round(tot / 4) + " questions en moyenne, plafond " + Z.MAX_ITEMS);
  /* contradictions : « m » réussi, « r » raté, puis « t » réussi (réussite tardive isolée), « c » raté */
  const craft = (order, seed, spec) => { const S = Z.steps(order, seed), out = []; spec.forEach(x => { const its = S.filter(y => y.son === x[0])[0].items; x[1].forEach((r, k) => out.push({ id: its[k].id, r })); }); return out; };
  const ODD = [["m", [1, 1, 1]], ["r", [0, 0, 1]], ["t", [1, 1, 1]], ["c", [0, 0, 0]]];
  const odd = Z.result(DEF, craft(DEF, 5, ODD), { seed: 5, cur: "ch", engaged: true });
  assert.ok(odd.doubts.indexOf("odd") >= 0 && odd.odd.indexOf("t") >= 0, "réponses contradictoires signalées");
  assert.equal(odd.rec, "r", "la réussite tardive isolée ne déplace pas l’élève au-delà de la première étape ratée");
  ["n", "v", "j", "z", "p"].forEach(x => assert.equal(odd.status[x], undefined, "étape intermédiaire ni observée ni validée : " + x));
  const late = Z.result(DEF, craft(DEF, 8, [["voy", [0, 0, 0]], ["an", [1, 1, 1]]]), { seed: 8 });
  assert.equal(late.rec, "voy", "début raté, une étape lointaine réussie : proposition au début");
  assert.ok(late.doubts.indexOf("odd") >= 0);
  ok("contradictions et réussite tardive isolée : signalées, aucune étape intermédiaire validée");
  const idk = sim(DEF, () => -1, { seed: 9, start: "voy" });
  assert.ok(idk.res.doubts.indexOf("idk") >= 0 && idk.res.counts.idk === idk.ans.length, "« Je ne sais pas » compté à part");
  assert.equal(idk.res.enough, false, "que des « Je ne sais pas » : données insuffisantes, aucune proposition");
  assert.ok(idk.ans.length <= 12, "que des « Je ne sais pas » : la passation s’arrête vite (" + idk.ans.length + " questions)");
  assert.equal(Z.result(DEF, [], { seed: 1 }).enough, false, "aucune réponse : données insuffisantes");
  assert.equal(Z.result(DEF, [{ id: BANK[0].id, r: 1 }], { seed: 1 }).enough, false, "une seule réponse : données insuffisantes");
  const src = fs.readFileSync(path.join(root, "positionnement.js"), "utf8");
  assert.ok(!/Date\.now|performance\.now|getUserMedia|fetch\(|XMLHttpRequest/.test(src), "règles : ni temps mesuré, ni micro, ni envoi");
  assert.deepEqual(J(Z.ansClean([{ id: BANK[0].id, r: 1, ms: 900, t: 3 }])), [{ id: BANK[0].id, r: 1 }], "une réponse ne garde aucun temps");
  ok("« Je ne sais pas », données insuffisantes, aucune mesure du temps");
  /* nettoyage des données */
  assert.deepEqual(J(Z.cfgClean({ a: { asg: { ts: 5, son: "m", pos: 2, x: 1 }, decs: { 5: { t: "ok", son: "r", how: "start", at: 9 } } }, b: { asg: { ts: 0 } }, c: "x" })), { a: { asg: { ts: 5, son: "m", pos: 2 }, decs: { 5: { t: "ok", son: "r", how: "start", at: 9 } } } }, "réglage nettoyé");
  const pc = Z.progClean({ runs: [{ ts: 5, ans: [], done: true }, { ts: 5, ans: [], done: false }, { ts: 0 }] });
  assert.equal(pc.runs.length, 1, "passations : pas de doublon");
  assert.equal(Z.pending({ ts: 5, son: "m", pos: 0 }, pc), false, "attribution faite : ne revient pas");
  assert.equal(Z.pending({ ts: 6, son: "m", pos: 0 }, pc), true, "nouvelle attribution : à faire");
  ok("données : réglage et passations nettoyés, une passation par attribution");

  /* ---------- Syntaxe (anciens appareils) ---------- */
  let acorn = null; try { acorn = require("acorn"); } catch (e) {}
  if (acorn) {
    ["positionnement.js", "positionnement-banque.js"].forEach(f => acorn.parse(fs.readFileSync(path.join(root, f), "utf8"), { ecmaVersion: 5 }));
    const html = fs.readFileSync(path.join(root, "zoo-connecte.html"), "utf8"), re = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g; let m, n = 0;
    while ((m = re.exec(html))) { if (/type="application\/ld\+json"/.test(m[0])) continue; acorn.parse(m[1], { ecmaVersion: 2018 }); n++; }
    ok("syntaxe : positionnement.js et sa banque en ES5, les " + n + " scripts de zoo-connecte.html en ES2018");
  } else console.log("  (acorn absent : syntaxe non vérifiée ici)");

  const port = 8797, url = "http://127.0.0.1:" + port, shots = process.env.CAPTURES || "";
  const server = spawn("python3", ["-u", "-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")]);
  let browser;
  try {
    await require("./serveur_essai").pret(server, port);
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
    const shot = async (p, name) => { if (shots) await p.screenshot({ path: path.join(shots, name + ".png"), fullPage: true }); };
    const fixture = { gs: ["p3"], progress: { p0: progAt(6), p1: progAt(2), p2: progAt(4) } };

    async function teacher(vp, touch, query) {
      const ctx = await browser.newContext({ viewport: vp, reducedMotion: "reduce", hasTouch: !!touch });
      const p = await ctx.newPage(), errors = []; p.errors = errors;
      p.on("pageerror", e => errors.push(e.message));
      await p.route("**/*", r => r.request().url().startsWith(url + "/") ? r.continue() : r.abort());
      await p.addInitScript(f => { localStorage.setItem("sb-test-auth-token", JSON.stringify({ access_token: "x" })); window.__carteFixture = f; }, fixture);
      await p.goto(url + "/enseignants-test.html?" + (query || "role=teacher&teacher=1&pedago=1&deuxclasses=1"));
      await p.locator('.teacher-nav [data-tab="pedagogie"]').evaluate(el => el.click());
      await p.locator(".pb-kid").first().waitFor();
      return p;
    }
    async function kid(p, name) { await p.locator(".pb-kid", { hasText: name }).first().click(); await p.locator(".pb-c1sel").first().waitFor(); }
    const settingsOf = p => p.evaluate(() => JSON.parse(JSON.stringify(window.__auth.zooSettings.settings || {})));
    const cards = p => p.locator(".pv-card").evaluateAll(l => l.map(x => x.getAttribute("data-act")));
    const names = await (async () => { const p = await teacher({ width: 1300, height: 900 }); const n = await p.evaluate(() => window.__auth.students.filter(s => /^p[0-2]$/.test(s.id)).map(s => s.nickname)); await p.context().close(); return n; })();
    const [N0, N1, N2] = names;

    /* ---------- 2. Attribution : seulement par le « + » de l’éditeur du parcours ---------- */
    const p = await teacher({ width: 1300, height: 900 });
    assert.equal(await p.locator(".pb-posit").count(), 0, "Pilotage en direct : rien tant qu’aucune passation n’est terminée");
    const s0 = await settingsOf(p);
    await kid(p, N0);
    assert.equal(await p.locator(".pb-c1big", { hasText: "Diagnostic de lecture" }).count(), 1, "le diagnostic accompagné est toujours dans la fiche");
    /* pas de raccourci dans « ⋯ » de l’élève */
    await p.locator(".pb-fbar .more-btn, .pb-fbar button", { hasText: "⋯" }).first().click();
    const menu = await p.evaluate(() => document.body.innerText);
    assert.ok(/Renommer/.test(menu), "menu ⋯ ouvert");
    assert.ok(!/positionnement/i.test(menu), "aucune entrée de positionnement dans le menu ⋯ ni dans la fiche");
    await p.keyboard.press("Escape"); await p.mouse.click(5, 5);
    await p.locator('[data-pv="edit"]').first().click();
    await p.locator(".pv-card").first().waitFor();
    assert.deepEqual(await cards(p), ["phono", "listen", "write", "read", "compr"]);
    assert.equal(await p.locator(".pv-add").count(), 6, "un « + » à chaque emplacement, tout début compris");
    await p.locator(".pv-add").first().click();
    const opt = p.locator('.pv-pick [data-act="posit"]');
    assert.match(await opt.textContent(), /Diagnostic de positionnement/);
    assert.match(await opt.textContent(), /Évaluation/, "badge « Évaluation » écrit (pas seulement la couleur)");
    const col = await opt.evaluate(e => [getComputedStyle(e).borderTopColor, getComputedStyle(e).backgroundColor]);
    const col2 = await p.locator('.pv-pick [data-act="decomp"]').evaluate(e => [getComputedStyle(e).borderTopColor, getComputedStyle(e).backgroundColor]);
    assert.notDeepEqual(col, col2, "couleur distincte des activités");
    await opt.click();
    assert.deepEqual(await cards(p), ["posit", "phono", "listen", "write", "read", "compr"], "placé au tout début");
    assert.match(await p.locator('.pv-card[data-act="posit"]').textContent(), /Évaluation/);
    assert.ok(await p.locator('.pv-card[data-act="posit"]').evaluate(e => e.classList.contains("pv-eval")));
    assert.deepEqual(J((await settingsOf(p)).posit || null), null, "rien n’est enregistré avant « Enregistrer »");
    await shot(p, "01-editeur-debut");
    await p.locator(".pv-save").click();
    await p.waitForFunction(() => { const s = window.__auth.zooSettings.settings; return s.posit && s.posit.p0 && s.posit.p0.asg; });
    const s1 = await settingsOf(p);
    assert.equal(s1.posit.p0.asg.son, "m"); assert.equal(s1.posit.p0.asg.pos, 0);
    assert.deepEqual(Object.keys(s1.posit), ["p0"], "un seul élève concerné");
    assert.deepEqual((s1.paths || {}).bySound || null, (s0.paths || {}).bySound || null, "la boucle du son n’est pas changée : le positionnement n’est pas une activité du parcours");
    assert.deepEqual(s1.assign || {}, s0.assign || {}, "aucun exercice donné");
    ok(N0 + " : « Diagnostic de positionnement » ajouté par le « + » au tout début de l’étape « m », couleur et badge « Évaluation », enregistré pour lui seul");
    await p.locator(".pb-fback").click();
    /* un autre élève, un autre endroit : après J’écoute (2 activités avant) */
    await kid(p, N1);
    await p.locator('[data-pv="edit"]').first().click();
    await p.locator(".pv-card").first().waitFor();
    const before1 = await cards(p);
    await p.locator(".pv-add").nth(2).click();
    await p.locator('.pv-pick [data-act="posit"]').click();
    const after1 = await cards(p);
    assert.equal(after1.indexOf("posit"), 2, "placé au milieu de la boucle : " + after1.join(","));
    /* le déplacer : Monter puis Descendre */
    await p.locator('.pv-card[data-act="posit"] .pv-tool', { hasText: "Monter" }).click();
    assert.equal((await cards(p)).indexOf("posit"), 1);
    await p.locator('.pv-card[data-act="posit"] .pv-tool', { hasText: "Descendre" }).click();
    assert.equal((await cards(p)).indexOf("posit"), 2);
    await p.locator(".pv-save").click();
    await p.waitForFunction(() => { const s = window.__auth.zooSettings.settings; return s.posit && s.posit.p1 && s.posit.p1.asg; });
    const s2 = await settingsOf(p);
    assert.equal(s2.posit.p1.asg.pos, 2); assert.equal(s2.posit.p1.asg.son, "l");
    assert.deepEqual(s2.posit.p0, s1.posit.p0, "l’attribution du premier élève n’a pas bougé");
    ok(N1 + " : même entrée, autre endroit (après « " + before1[1] + " », étape « l »), déplaçable avec Monter / Descendre");
    await p.locator(".pb-fback").click();
    /* ni dans le parcours de la classe, ni dans le hors classe */
    const srcP = fs.readFileSync(path.join(root, "pedagogie.js"), "utf8"), srcH = fs.readFileSync(path.join(root, "hors-classe.js"), "utf8");
    assert.ok(!/ZooPosit|["']posit["']/.test(srcH), "hors-classe.js ne connaît pas le positionnement");
    assert.ok(!/ZooPosit|["']posit["']/.test(fs.readFileSync(path.join(root, "demo.js"), "utf8")), "la démo n’est pas touchée");
    assert.ok(/pvLec/.test(srcP));
    ok("ni raccourci « ⋯ », ni parcours de classe, ni hors classe, ni attribution par défaut");

    /* ---------- 3. L’élève, seul, dans Ma mission ---------- */
    const payOf = (id, name) => p.evaluate(a => { const r = window.__auth.progress[a.id].progress; return window.ZooPedaCtx().simPayload({ id: a.id, nickname: a.name, class_id: "c1" }, r); }, { id, name });
    async function student(pay, id, opt) {
      opt = opt || {};
      const ctx = await browser.newContext({ viewport: opt.vp || { width: 1024, height: 768 }, reducedMotion: "reduce", hasTouch: !!opt.touch });
      const q = await ctx.newPage(), errors = []; q.errors = errors; q.said = [];
      q.on("pageerror", e => errors.push(e.message));
      await q.route("**/*", r => r.request().url().startsWith(url + "/") ? r.continue() : r.abort());
      await q.exposeFunction("__said", t => { q.said.push(t); });
      await q.addInitScript(a => {
        window.__progressFixture = a.progress; window.__teacherSettingsFixture = a.settings;
        if (a.old) { try { delete window.PointerEvent; } catch (e) {} window.PointerEvent = undefined; }
        if (window.speechSynthesis) window.speechSynthesis.speak = function (u) { try { window.__said(String(u && u.text)); } catch (e) {} };
        window.__micro = 0; try { if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = function () { window.__micro++; return Promise.reject(new Error("non")); }; } catch (e) {}
      }, { progress: opt.progress || pay.progress, settings: JSON.parse(JSON.stringify(pay.settings).split('"' + id + '"').join('"s-moi"')), old: !!opt.old });
      await q.goto(url + "/zoo-test.html?sanscadeau=1" + (opt.query || ""));
      await q.waitForFunction(() => window.__t && window.__t.ses && window.__t.ses.sid);
      return q;
    }
    const kindOf = q => q.evaluate(() => { const t = window.__t, ms = t.mission(t.ses.sid); return ms.kind + (ms.sound ? ":" + ms.sound.id : ""); });
    const runsOf = q => q.evaluate(() => JSON.parse(JSON.stringify((window.__t.getData().posit || {})[window.__t.ses.sid] || { runs: [] })));
    /* répond à la question affichée comme un élève qui lit jusqu’au son « upTo » (compris) ; « how » : ok | ko | idk impose la réponse */
    async function answer(q, upTo, how) {
      const info = await q.evaluate(a => {
        const c = document.querySelector(".po-card[data-item]"), id = c.getAttribute("data-item"), Zp = window.ZooPosit, order = window.__t.positOrder();
        const it = Zp.byId(id) || Zp.EX.filter(e => e.id === id)[0], stage = Zp.byId(id) ? order.indexOf(Zp.stageOf(it, order)) : -1;
        const tiles = [].slice.call(c.querySelectorAll(".po-choices .if-choice"));
        const good = tiles.findIndex(b => it.f === "im" ? b.textContent === it.w : b.getAttribute("aria-label") === "Image : " + it.pic[1]);
        return { id, f: it.f, w: it.w, stage, good, n: tiles.length, lim: order.indexOf(a), top: document.querySelector(".po-card .dc-top").textContent, word: (document.querySelector(".po-word") || {}).textContent || "" };
      }, upTo);
      assert.ok(info.good >= 0 && info.n === 4, "quatre choix dont la bonne réponse : " + info.id);
      const mode = how || (info.stage <= info.lim ? "ok" : "ko");
      if (mode === "idk") await q.locator(".po-idk").evaluate(b => b.click());
      else await q.locator(".po-choices .if-choice").nth(mode === "ok" ? info.good : (info.good + 1) % 4).evaluate(b => b.click());
      await q.waitForFunction(id => { const c = document.querySelector(".po-card[data-item]"); return !c || c.getAttribute("data-item") !== id || document.querySelector(".po-end"); }, info.id, { timeout: 8000 }).catch(() => {});
      return info;
    }
    const pay0 = await payOf("p0", N0);
    assert.ok(pay0.settings.posit && pay0.settings.posit.p0, "les réglages envoyés au Zoo de l’élève portent l’attribution");
    const q = await student(pay0, "p0");
    assert.equal(await kindOf(q), "posit:m", "Ma mission : le positionnement d’abord (placé au tout début de l’étape « m »)");
    assert.match(await q.locator("#v-home").textContent(), /Je montre ce que je sais lire/);
    await shot(q, "02-eleve-mission");
    await q.locator("#v-home .go-next").first().evaluate(b => b.click());
    await q.locator(".po-go").waitFor();
    assert.match(await q.locator(".po-go").textContent(), /Je commence/);
    await q.locator(".po-go").evaluate(b => b.click());
    /* exemples : une erreur est montrée et corrigée, rien n’est noté */
    await q.locator(".po-card[data-item]").waitFor();
    assert.match(await q.locator(".po-card .dc-top").textContent(), /Exemple 1/);
    const ex = await q.evaluate(() => { const Zp = window.ZooPosit, it = Zp.EX[0]; const tiles = [].slice.call(document.querySelectorAll(".po-choices .if-choice")); return tiles.findIndex(b => b.getAttribute("aria-label") === "Image : " + it.pic[1]); });
    await q.locator(".po-choices .if-choice").nth((ex + 1) % 4).evaluate(b => b.click());
    await q.locator(".po-choices .if-choice.say").waitFor();
    assert.match(await q.locator(".po-card .dc-fb").textContent(), /réponse entourée/);
    assert.equal((await runsOf(q)).runs.length, 0, "exemple : rien n’est noté");
    await q.locator(".po-choices .if-choice.say").evaluate(b => b.click());
    await q.waitForFunction(() => /Exemple 2/.test((document.querySelector(".po-card .dc-top") || {}).textContent || ""), null, { timeout: 8000 });
    await answer(q, "t", "ok");
    await q.waitForFunction(() => /Question 1/.test((document.querySelector(".po-card .dc-top") || {}).textContent || ""), null, { timeout: 8000 });
    assert.equal((await runsOf(q)).runs.length, 0, "les deux exemples ne sont pas notés");
    ok("élève : Ma mission propose le positionnement à l’endroit choisi ; deux exemples guidés, non notés");
    /* la consigne se réécoute ; la cible écrite n’est jamais lue par la voix */
    q.said.length = 0;
    const seenWords = [], formats = {};
    for (let k = 0; k < 5; k++) {
      const st = await q.evaluate(() => ({ f: document.querySelector(".po-card").getAttribute("data-f"), w: (document.querySelector(".po-word") || {}).textContent || "", item: document.querySelector(".po-card").getAttribute("data-item") }));
      await q.locator(".po-hear").evaluate(b => b.click());
      await q.waitForTimeout(250);
      const it = await q.evaluate(id => window.ZooPosit.byId(id), st.item);
      seenWords.push(it.w); formats[st.f] = 1;
      if (st.f !== "im") { const nm = q.locator(".po-name").first(); if (await nm.count()) { await nm.evaluate(b => b.click()); await q.waitForTimeout(250); } }
      assert.equal(await q.locator(".po-card [data-ok], .po-card .good, .po-card .bad").count(), 0, "aucune marque de bonne ou mauvaise réponse dans la page");
      const i = await answer(q, "t");
      assert.match(i.top, new RegExp("Question " + (k + 1)));
    }
    assert.ok(q.said.length >= 5, "la consigne se réécoute (voix de la tablette) : " + q.said.length);
    const saidAll = " " + q.said.join(" | ").toLowerCase() + " ";
    const bank = await q.evaluate(() => window.ZooPositBank.map(i => ({ id: i.id, f: i.f, w: i.w })));
    seenWords.forEach((w, k) => { const it = bank.filter(b => b.w === w)[0]; if (it && it.f === "im") assert.ok(!new RegExp("[^a-zàâéèêëîïôùûç]" + w + "[^a-zàâéèêëîïôùûç]").test(saidAll), "image → mot : le mot à trouver n’est jamais dit (" + w + ")"); });
    assert.ok(!/\b(vrai|faux|bravo|non|erreur|juste)\b/.test(saidAll.replace(/ce n’est pas grave/g, "")), "pendant le test, la voix ne dit jamais si c’est juste : " + saidAll.slice(0, 160));
    assert.equal(await q.locator(".po-card .dc-fb").count() >= 0, true);
    assert.equal(await q.evaluate(() => window.__micro), 0, "aucun micro demandé");
    await shot(q, "03-eleve-question");
    ok("consigne rejouable, cible écrite jamais lue, aucun retour juste / faux, aucun micro");
    /* fermeture en plein test, puis reprise */
    await q.waitForFunction(() => { const pr = window.__srv.me.progress; return pr && pr.posit && pr.posit.runs && pr.posit.runs[0] && pr.posit.runs[0].ans.length === 5; }, null, { timeout: 15000 });
    const saved = await q.evaluate(() => JSON.parse(JSON.stringify(window.__srv.me.progress)));
    assert.equal(saved.posit.runs[0].done, false);
    assert.deepEqual(Object.keys(saved.posit.runs[0].ans[0]).sort(), ["id", "r"], "une réponse gardée = la question et juste / pas juste, sans temps");
    const nextId = await q.evaluate(() => document.querySelector(".po-card").getAttribute("data-item"));
    await q.context().close();
    const q2 = await student(pay0, "p0", { progress: saved });
    assert.equal(await kindOf(q2), "posit:m", "après fermeture : Ma mission propose de reprendre");
    await q2.locator("#v-home .go-next").first().evaluate(b => b.click());
    await q2.locator(".po-go").waitFor();
    assert.match(await q2.locator(".po-go").textContent(), /Je continue/);
    await q2.locator(".po-go").evaluate(b => b.click());
    await q2.locator(".po-card[data-item]").waitFor();
    assert.match(await q2.locator(".po-card .dc-top").textContent(), /Question 6/, "reprise à la question suivante, sans refaire les exemples");
    assert.equal(await q2.locator(".po-card").getAttribute("data-item"), nextId, "la même question qu’au moment de la fermeture");
    let guard = 0, idkUsed = false;
    while (!(await q2.locator(".po-end").count()) && guard++ < 40) {
      if (!(await q2.locator(".po-card[data-item]").count())) { await q2.waitForTimeout(150); continue; }
      const useIdk = !idkUsed && guard === 2; if (useIdk) idkUsed = true;
      await answer(q2, "t", useIdk ? "idk" : undefined);
    }
    await q2.locator(".po-end").waitFor();
    const txt = await q2.locator(".po-end").textContent();
    assert.ok(!/\d/.test(txt.replace(/👏/g, "")), "fin : ni score ni chiffre pour l’élève");
    const r2 = await runsOf(q2);
    assert.equal(r2.runs.length, 1, "une seule passation enregistrée (pas de doublon à la reprise)");
    assert.equal(r2.runs[0].done, true);
    const total = r2.runs[0].ans.length;
    assert.equal(await kindOf(q2), "phono:m", "ensuite, Ma mission reprend le parcours normal");
    assert.match(await q2.locator(".po-end .go-next").textContent(), /J’entends/);
    await q2.waitForFunction(() => { const pr = window.__srv.me.progress; return pr && pr.posit && pr.posit.runs[0] && pr.posit.runs[0].done; }, null, { timeout: 15000 });
    const done0 = await q2.evaluate(() => JSON.parse(JSON.stringify(window.__srv.me.progress)));
    const before = J(saved), keep = k => JSON.stringify(done0[k]) === JSON.stringify(before[k]);
    ["results", "readOnce", "listen", "dictee", "phono", "compr"].forEach(k => assert.ok(keep(k), "aucun progrès modifié par le test : " + k));
    assert.equal(done0.coins === undefined ? 0 : done0.coins, before.coins === undefined ? 0 : before.coins, "ni pièce ni récompense");
    await q2.context().close();
    ok("fermeture puis reprise à la même question ; " + total + " questions en tout ; une seule passation ; le parcours reprend (« J’entends » du son m) ; aucun progrès touché");
    /* une fois fait, il ne revient pas ; réattribué par l’enseignant, il revient une fois */
    const q3 = await student(pay0, "p0", { progress: done0 });
    assert.equal(await kindOf(q3), "phono:m", "déjà fait : le positionnement ne revient pas");
    await q3.context().close();
    const payRe = J(pay0); payRe.settings.posit.p0.asg.ts += 1000;
    const q4 = await student(payRe, "p0", { progress: done0 });
    assert.equal(await kindOf(q4), "posit:m", "réattribué : il revient une fois");
    await q4.context().close();
    /* Mode Maison : jamais proposé */
    const q5 = await student(pay0, "p0", { query: "&maison=1" });
    assert.ok(!/^posit/.test(await kindOf(q5)), "Mode Maison : pas de positionnement");
    await q5.context().close();
    ok("non récurrent : fait une fois, il ne revient pas ; réattribué, il revient ; jamais à la maison");
    /* deuxième élève : placé après J’écoute, il n’arrive qu’à ce moment-là */
    const pay1 = await payOf("p1", N1); delete pay1.settings.assign;   /* son exercice donné (prioritaire) est retiré pour cet essai */
    const qb = await student(pay1, "p1");
    assert.equal(await kindOf(qb), "phono:l", "placé plus loin : Ma mission commence par le parcours");
    await qb.evaluate(() => { const t = window.__t, sid = t.ses.sid; t.phonoStart(sid, "l"); t.PH.run.failed = 0; t.phonoEnd(); });
    let g2 = 0; while ((await kindOf(qb)) === "listen:l" && g2++ < 4) await qb.evaluate(() => { const t = window.__t, sid = t.ses.sid; t.listenStart(sid, "l"); t.LS.run.failed = 0; t.listenEnd(); });
    assert.equal(await kindOf(qb), "posit:l", "après « J’entends » et « J’écoute » : le positionnement, à l’endroit choisi");
    await qb.context().close();
    ok(N1 + " : le positionnement n’arrive qu’à l’endroit choisi (après « J’écoute »)");
    /* téléphone et ancien iPad simulé */
    const qm = await student(payRe, "p0", { progress: done0, vp: { width: 375, height: 667 }, touch: true, old: true });
    await qm.locator("#v-home .go-next").first().evaluate(b => b.click());
    await qm.locator(".po-go").evaluate(b => b.click());
    await qm.locator(".po-card[data-item]").waitFor();
    await qm.waitForTimeout(200);
    const fit = await qm.evaluate(() => { const c = document.querySelector(".po-card"), bs = [].slice.call(c.querySelectorAll(".po-choices .if-choice")); return { over: document.documentElement.scrollWidth - window.innerWidth, small: bs.filter(b => b.getBoundingClientRect().height < 44 || b.getBoundingClientRect().width < 44).length, n: bs.length, idk: document.querySelector(".po-idk") ? document.querySelector(".po-idk").getBoundingClientRect().height : 44 }; });
    assert.ok(fit.over <= 1, "téléphone 375 : pas de défilement horizontal (" + fit.over + ")");
    assert.equal(fit.small, 0, "téléphone : choix assez grands pour le doigt"); assert.equal(fit.n, 4); assert.ok(fit.idk >= 40);
    await qm.locator(".po-choices .if-choice").first().tap();
    await qm.waitForFunction(() => /Exemple 2|entourée/.test(document.querySelector(".po-card").textContent), null, { timeout: 8000 });
    await shot(qm, "04-eleve-telephone");
    assert.deepEqual(qm.errors, [], "ancien iPad simulé : aucune erreur");
    await qm.context().close();
    ok("téléphone 375 × 667 au doigt, sans PointerEvent (ancien iPad simulé) : lisible et utilisable");
    assert.deepEqual(q.errors.concat(q2.errors), [], "Zoo élève : aucune erreur");

    /* ---------- 4. Pilotage en direct : les passations terminées, à des moments différents ---------- */
    const order = await p.evaluate(() => window.ZooPedaCtx ? JSON.parse(JSON.stringify((window.__auth.zooSettings.settings.sounds || []).map(s => s.id || s))) : []);
    const teachOrder = order.length ? order : DEF;
    const sT = await settingsOf(p);
    const mkRun = (ts, upTo, end, fn) => { const lim = teachOrder.indexOf(upTo), a = sim(teachOrder, fn || (i => i <= lim ? 1 : 0), { seed: ts, start: "voy" }); return { ts, st: "voy", ans: a.ans, done: true, end }; };
    const now = Date.now();
    const inject = (id, runs) => p.evaluate(a => { window.__auth.progress[a.id].progress.posit = { runs: a.runs }; }, { id, runs });
    const refresh = async () => { await p.locator(".pb-refresh").first().click(); await p.waitForTimeout(700); await p.locator(".pb-kid").first().waitFor(); };
    const rowsOf = () => p.locator(".pb-posit > .pb-posrow").evaluateAll(l => l.map(x => x.getAttribute("data-sid") + "=" + x.textContent));
    /* a) l’élève n’a pas fini : rien */
    await inject("p0", [{ ts: sT.posit.p0.asg.ts, st: "m", ans: done0.posit.runs[0].ans.slice(0, 4), done: false }]);
    await refresh();
    assert.equal(await p.locator(".pb-posit").count(), 0, "passation en cours : rien à examiner");
    /* b) le premier finit */
    await inject("p0", [Object.assign({}, done0.posit.runs[0], { ts: sT.posit.p0.asg.ts })]);
    await refresh();
    assert.deepEqual(await rowsOf(), ["p0=" + N0 + " · Positionnement à examiner"], "un élément pour l’élève qui vient de finir");
    assert.match(await p.locator(".pb-posit h4").textContent(), /à examiner · 1/);
    /* c) plus tard, un deuxième, puis un troisième (réponses contradictoires) et une élève d’une autre classe */
    await inject("p1", [mkRun(sT.posit.p1.asg.ts, "ch", now + 60000)]);
    await refresh();
    assert.deepEqual((await rowsOf()).map(x => x.split("=")[0]), ["p0", "p1"], "le deuxième s’ajoute, dans l’ordre où ils ont fini");
    await refresh(); await refresh();
    assert.equal((await rowsOf()).length, 2, "actualiser plusieurs fois ne crée aucun doublon");
    const iT2 = teachOrder.indexOf("t");
    await p.evaluate(a => { window.pedaPosit.p2 = { asg: { ts: a, son: "ch", pos: 0 } }; }, now - 5000);
    await inject("p2", [{ ts: now - 5000, st: "ch", ans: craft(teachOrder, now - 5000, ODD), done: true, end: now + 120000 }]);
    const hasNina = await p.evaluate(() => { const P = window.__auth.progress; if (!P.s9 && window.__auth.students.some(x => x.id === "s9")) P.s9 = { student_id: "s9", updated_at: new Date().toISOString(), pending_coins: 0, given_vouchers: [], progress: { results: [], reviews: [] } }; return !!P.s9; });
    if (hasNina) { await p.evaluate(a => { window.pedaPosit.s9 = { asg: { ts: a, son: "voy", pos: 0 } }; }, now - 4000); await inject("s9", [mkRun(now - 4000, "l", now + 180000)]); }
    await refresh();
    assert.deepEqual((await rowsOf()).map(x => x.split("=")[0]), ["p0", "p1", "p2"], "trois élèves de CETTE classe, une ligne chacun" + (hasNina ? " ; l’élève de l’autre classe n’y est pas" : ""));
    assert.equal(await p.locator(".pb-fbar").count(), 0, "aucune fiche ouverte");
    await shot(p, "05-pilotage");
    ok("Pilotage en direct : « Prénom · Positionnement à examiner » dès qu’un élève finit ; trois élèves à des moments différents, sans doublon");
    /* ---------- 5. Le rapport, en un clic, sans la fiche ---------- */
    const progBefore = await p.evaluate(() => JSON.stringify(window.__auth.progress));
    await p.locator('.pb-posit > .pb-posrow[data-sid="p0"]').click();
    await p.locator(".pz-over .pz-result").waitFor();
    assert.equal(await p.locator(".pb-fbar").count(), 0, "le rapport s’ouvre par-dessus Pilotage, sans la fiche");
    const rep = await p.locator(".pz-over").textContent();
    assert.match(rep, /Source : positionnement autonome/, "source autonome distincte");
    assert.match(rep, /Étape suggérée|Fourchette/); assert.match(rep, /Les preuves/); assert.match(rep, /Limites/); assert.match(rep, /ni la vitesse, ni la fluence/);
    assert.match(rep, /Réussi/); assert.match(rep, /Non réussi/); assert.match(rep, /non observé/i);
    const rec0 = await p.locator(".pz-result").getAttribute("data-rec"), move0 = await p.locator(".pz-result").getAttribute("data-move");
    assert.ok(Math.abs(teachOrder.indexOf(rec0) - (teachOrder.indexOf("t") + 1)) <= 1, "proposition cohérente avec les réponses (lit jusqu’à « t ») : " + rec0);
    assert.equal(move0, "ahead");
    assert.equal(await p.locator(".pz-apply").count(), 1); assert.equal(await p.locator(".pz-other").count(), 1); assert.equal(await p.locator(".pz-ignore").count(), 1);
    assert.equal(await p.locator(".pz-decide").getAttribute("data-dec"), "", "aucune décision prise d’avance");
    const sOpen = await settingsOf(p);
    assert.deepEqual(sOpen.start || {}, sT.start || {}, "ouvrir le rapport ne change rien");
    assert.equal((sOpen.posit.p0.decs || null), null);
    await shot(p, "06-rapport");
    await p.locator(".pz-apply").click();
    await p.waitForFunction(() => { const d = document.querySelector(".pz-decide"); return d && d.getAttribute("data-save") === "ok"; }, null, { timeout: 15000 });
    assert.match(await p.locator(".pz-done").textContent(), /Étape enregistrée ✓ · rapport traité/, "confirmation claire");
    assert.match(await p.locator(".pz-done").textContent(), /Aucun son n’est validé, rien n’est effacé/);
    const sA = await settingsOf(p);
    assert.equal(sA.start.p0.son, rec0, "appliquer = étape de départ (réglage du diagnostic accompagné)");
    assert.equal(sA.posit.p0.decs[String(sT.posit.p0.asg.ts)].t, "ok");
    assert.equal(await p.evaluate(() => JSON.stringify(window.__auth.progress)), progBefore, "le compte de l’élève n’est pas modifié : aucun son validé, rien d’effacé");
    await shot(p, "07-rapport-applique");
    await p.locator(".pz-close").click();
    await p.locator(".pb-posit").waitFor();
    assert.deepEqual((await rowsOf()).map(x => x.split("=")[0]), ["p1", "p2"], "traité : l’élément sort de la liste");
    assert.match(await p.locator(".pb-posdone summary").textContent(), /déjà traités · 1/);
    await p.locator(".pb-posdone summary").click();
    await p.locator('.pb-posdone .pb-posrow[data-sid="p0"]').click();
    await p.locator(".pz-over .pz-result").waitFor();
    assert.match(await p.locator(".pz-done").textContent(), /rapport traité/, "le rapport traité reste consultable, avec la décision");
    assert.equal(await p.locator(".pz-apply").count(), 0, "pas de second « Appliquer » sur un rapport traité");
    await p.locator(".pz-close").click();
    ok(N0 + " : rapport en un clic (étape suggérée « " + rec0 + " », preuves, limites, source autonome) ; Appliquer → confirmation, étape de départ, rien de validé ni d’effacé ; l’élément sort, le rapport reste");
    /* choisir une autre étape */
    await p.locator('.pb-posit > .pb-posrow[data-sid="p1"]').click();
    await p.locator(".pz-over .pz-result").waitFor();
    const rec1 = await p.locator(".pz-result").getAttribute("data-rec");
    const other = teachOrder[teachOrder.indexOf(rec1) + 2];
    await p.locator(".pz-other").selectOption(other);
    await p.locator(".pz-confirm").click();
    await p.waitForFunction(() => { const d = document.querySelector(".pz-decide"); return d && d.getAttribute("data-save") === "ok"; }, null, { timeout: 15000 });
    const sB = await settingsOf(p);
    assert.equal(sB.posit.p1.decs[String(sT.posit.p1.asg.ts)].t, "other"); assert.equal(sB.start.p1.son, other, "l’étape choisie par l’enseignant, pas celle proposée");
    assert.equal(sB.start.p0.son, rec0, "la décision du premier élève n’a pas bougé");
    await p.locator(".pz-close").click();
    ok(N1 + " : « Choisir une autre étape » (« " + other + " » au lieu de « " + rec1 + " ») enregistré");
    /* réponses contradictoires : signalées ; ignorer ne change rien */
    await p.locator('.pb-posit > .pb-posrow[data-sid="p2"]').click();
    await p.locator(".pz-over .pz-result").waitFor();
    const rec2 = await p.locator(".pz-result").getAttribute("data-rec"), en2 = await p.locator(".pz-result").getAttribute("data-enough");
    assert.equal(await p.locator(".pz-d-odd").count(), 1, "réponses contradictoires écrites dans le rapport");
    assert.equal(en2, "true"); assert.ok(teachOrder.indexOf(rec2) < iT2, "la réussite tardive ne déplace pas l’élève : " + rec2);
    assert.equal(await p.locator('.pz-steps tr[data-son="t"]').getAttribute("data-v"), "pass", "la réussite isolée est montrée telle quelle, avec l’avertissement");
    await shot(p, "08-rapport-contradictions");
    const sC0 = await settingsOf(p);
    await p.locator(".pz-ignore").click();
    await p.waitForFunction(() => { const d = document.querySelector(".pz-decide"); return d && d.getAttribute("data-save") === "ok"; }, null, { timeout: 15000 });
    assert.match(await p.locator(".pz-done").textContent(), /Décision enregistrée ✓ · rapport traité/);
    const sC = await settingsOf(p);
    assert.deepEqual(sC.start, sC0.start, "ignorer : aucune étape de départ"); assert.deepEqual(sC.assign || {}, sC0.assign || {}, "ignorer : aucun exercice");
    assert.equal(sC.posit.p2.decs[String(now - 5000)].t, "ignore");
    await p.locator(".pz-close").click();
    await p.locator(".pb-posit").waitFor();
    assert.equal((await rowsOf()).length, 0, "tout est traité");
    assert.match(await p.locator(".pb-posit h4").textContent(), /à examiner · 0/);
    assert.match(await p.locator(".pb-posdone summary").textContent(), /déjà traités · 3/);
    assert.equal(await p.evaluate(() => JSON.stringify(window.__auth.progress)), progBefore, "aucun progrès d’élève modifié par les trois décisions");
    ok(N2 + " : contradictions signalées, proposition prudente ; « Ignorer » ne change rien ; les trois rapports restent consultables");
    /* l’autre classe : son élève n’apparaît que là */
    if (hasNina) {
      await p.locator(".pb-head select").first().selectOption({ label: "cpF" });
      await p.waitForFunction(() => { const r = document.querySelectorAll(".pb-posit > .pb-posrow"); return r.length === 1 && r[0].getAttribute("data-sid") === "s9"; }, null, { timeout: 15000 });
      ok("autre classe : seule son élève y apparaît (rien n’est montré d’une classe à l’autre)");
      await p.locator(".pb-head select").first().selectOption({ index: 0 });
      await p.locator(".pb-kid").first().waitFor();
    }
    /* réattribuer depuis l’éditeur : nouvelle passation, l’ancien rapport reste traité */
    await kid(p, N0);
    await p.locator(".pb-cpath .pb-cs").nth(6).click();   /* l’étape « m », là où il a été placé */
    await p.locator('.pb-c1main [data-fam="lcp"] [data-pv="edit"]').first().click();
    await p.locator('.pv-card[data-act="posit"]').waitFor();
    assert.match(await p.locator('.pv-card[data-act="posit"]').textContent(), /fait le .*Pilotage en direct/, "la carte dit que c’est fait et où est le rapport");
    await p.locator(".pv-redo").click();
    await p.waitForFunction(ts => { const s = window.__auth.zooSettings.settings; return s.posit.p0.asg.ts > ts; }, sT.posit.p0.asg.ts, { timeout: 15000 });
    const sR = await settingsOf(p);
    assert.ok(sR.posit.p0.decs[String(sT.posit.p0.asg.ts)], "réattribué : l’ancienne décision est gardée");
    assert.equal(sR.posit.p0.asg.pos, 0); assert.equal(sR.posit.p0.asg.son, "m");
    ok("réattribution par l’enseignant depuis l’éditeur : une nouvelle passation, l’ancien rapport gardé");
    assert.deepEqual(p.errors, [], "espace enseignant : aucune erreur");
    await p.context().close();

    /* ---------- 6. Un autre enseignant (admin) ne voit pas les rapports des élèves des autres ---------- */
    const pa = await teacher({ width: 1300, height: 900 }, false, "role=admin&pedago=1");
    await pa.evaluate(a => { Object.keys(window.__auth.progress).forEach(id => { window.__auth.progress[id].progress.posit = { runs: [a] }; }); }, mkRun(now - 9000, "l", now));
    const sel = pa.locator(".pb-head select:visible").first();
    const nOpt = await sel.count() ? (await sel.locator("option").allTextContents()).filter(t => !/Créer/.test(t)).length : 1;
    let foreign = 0, mine = 0;
    for (let k = 0; k < nOpt; k++) {
      if (await sel.count()) await sel.selectOption({ index: k });
      await pa.locator(".pb-refresh:visible").first().click(); await pa.waitForTimeout(700);
      const r = await pa.evaluate(() => { const me = window.ZooPedaCtx().currentUser.id, st = window.__auth.students; return [].slice.call(document.querySelectorAll(".pb-posit .pb-posrow")).map(b => { const s = st.filter(x => x.id === b.getAttribute("data-sid"))[0]; return s && s.teacher_id === me; }); });
      r.forEach(x => { if (x) mine++; else foreign++; });
    }
    assert.equal(foreign, 0, "aucun rapport d’un élève d’un autre enseignant");
    ok("détails réservés à l’enseignant de l’élève (" + mine + " ligne(s) à soi, 0 d’un autre, sur " + nOpt + " classe(s) vues en admin)");
    await pa.context().close();

    /* ---------- 7. Téléphone 375 × 667 : Pilotage et rapport ---------- */
    const pm = await teacher({ width: 375, height: 667 }, true);
    await pm.evaluate(a => { window.pedaPosit.p1 = { asg: { ts: a.ts, son: "l", pos: 0 } }; window.__auth.progress.p1.progress.posit = { runs: [a] }; }, mkRun(now - 7000, "s", now));
    await pm.locator(".pb-refresh:visible").first().evaluate(b => b.click()); await pm.waitForTimeout(700);
    const row = pm.locator('.pb-posit > .pb-posrow[data-sid="p1"]');
    await row.scrollIntoViewIfNeeded();
    assert.ok((await row.boundingBox()).height >= 44, "téléphone : ligne assez grande pour le doigt");
    await row.tap();
    await pm.locator(".pz-over .pz-result").waitFor();
    const fm = await pm.evaluate(() => { const o = document.querySelector(".pz-over"); return { over: o.scrollWidth - o.clientWidth, small: [].slice.call(o.querySelectorAll(".pz-acts button, .pz-acts select")).filter(b => b.getBoundingClientRect().height < 44).length }; });
    assert.ok(fm.over <= 1, "téléphone : le rapport tient dans la largeur (" + fm.over + ")"); assert.equal(fm.small, 0, "téléphone : boutons assez grands");
    await shot(pm, "09-rapport-telephone");
    await pm.locator(".pz-ignore").tap();
    await pm.waitForFunction(() => { const d = document.querySelector(".pz-decide"); return d && d.getAttribute("data-save") === "ok"; }, null, { timeout: 15000 });
    assert.deepEqual(pm.errors, [], "téléphone : aucune erreur");
    await pm.context().close();
    ok("téléphone 375 × 667 au doigt : ligne de Pilotage, rapport et décision utilisables");

    console.log("\n" + checks + " vérifications réussies.");
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
})().catch(e => { console.error("\nÉCHEC : " + (e && e.stack || e)); process.exit(1); });
