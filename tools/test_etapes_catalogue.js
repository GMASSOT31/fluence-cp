/* Étapes GS réglées depuis le Catalogue (21/12/2026) : ordre, retrait et remise des groupes, saisie des lettres, activités propres à chaque
   étape, résumé avant « Enregistrer », banque de français dans une étape. Règles pures (gs-data.js) puis vrais écrans enseignant
   (Catalogue › Apprendre à lire › À partir de la GS) et élève (Ma mission) sur les faux serveurs, ordinateur et téléphone 375 × 667.
   Profils fictifs seulement, rien n’est envoyé.   Lancer : python3 tools/build_test_pages.py && node tools/test_etapes_catalogue.js
   (CAPTURES=dossier : garde les captures) */
const {chromium} = require("playwright"), {spawn} = require("child_process"), path = require("path"), fs = require("fs"), A = require("assert");
const D = require("../gs-data").ZooGSData, E = require("../etapes").ZooEtapes, K = require("../gs-carte").ZooGSCarte;
const port = 8876, base = "http://127.0.0.1:" + port + "/", SHOTS = process.env.CAPTURES || "";
let n = 0; const ok = t => console.log("OK " + (++n) + " " + t);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const shot = async (p, name, o) => { if (SHOTS) { fs.mkdirSync(SHOTS, {recursive: true}); await p.screenshot(Object.assign({path: path.join(SHOTS, name + ".png")}, o || {})); } };
const keysOf = (cfg, name) => { const o = {}; D.path(cfg, name, null, null).forEach(x => { (o[x.step.targets.join("")] = o[x.step.targets.join("")] || []).push(x.comp + ":" + x.step.key); }); return o; };

/* ================= 1. règles pures ================= */
{
  const c0 = D.config(null);
  A.deepEqual(c0.groups, ["AIORLS", "EUMTFB", "PNCVJZ", "DGQKHYXW"]); A.deepEqual(c0.ids, {AIORLS: 1, EUMTFB: 2, PNCVJZ: 3, DGQKHYXW: 4}); A.equal(c0.nid, 5); A.deepEqual(c0.retired, []);
  /* anciens réglages (sans numéros enregistrés) : numéro = rang, comme avant → aucune clé de réussite ne change */
  const old = D.config({lecture: {groups: ["EUMTFB", "AIORLS", "PNCVJZ", "DGQKHYXW"]}});
  A.deepEqual(old.ids, {EUMTFB: 1, AIORLS: 2, PNCVJZ: 3, DGQKHYXW: 4});
  const before = keysOf(c0, "Zoé"), m = D.groupMove(c0, "AIORLS", 1); A.ok(m.cfg);
  const c1 = D.config({lecture: m.cfg}), after = keysOf(c1, "Zoé");
  A.deepEqual(c1.groups, ["EUMTFB", "AIORLS", "PNCVJZ", "DGQKHYXW"]); A.deepEqual(c1.ids, c0.ids, "déplacer ne change aucun numéro");
  /* « L’ordre alphabétique » range les lettres déjà vues : son palier dépend de la place du groupe (série à rejouer, jamais attribuée à un autre groupe) */
  const noOrd = l => l.filter(k => !/^ordre:/.test(k)), gidOf = l => Array.from(new Set(l.map(k => k.split(":")[1].split("-")[0]))).join();
  Object.keys(before).forEach(L => { if (!after[L]) return; A.deepEqual(noOrd(after[L]), noOrd(before[L]), "mêmes clés de réussite pour les mêmes lettres (" + L + ")"); A.equal(gidOf(after[L]), gidOf(before[L]), "même groupe pour les mêmes lettres"); });
  const order = []; D.path(c1, "Zoé", null, null).forEach(x => { if (order.indexOf(x.step.groupId) < 0) order.push(x.step.groupId); });
  A.deepEqual(order, ["prenom", "g2", "g1", "g3", "g4"], "le parcours de l’élève suit le nouvel ordre, chaque groupe garde son identité");
  A.ok(D.groupMove(c0, "AIORLS", -1).err);
  ok("groupes : numéro stable ; monter ou descendre change l’ordre de l’élève sans changer une seule clé de réussite");
}
{
  const c0 = D.config({lecture: {etapes: {steps: {EUMTFB: {items: [{id: "ea01", act: "cap", kind: "must", every: 1, q: 5, need: 1, seuil: 80, c: {n: 3}}]}}}}});
  const r = D.groupRetire(c0, "EUMTFB"), c1 = D.config({lecture: r.cfg});
  A.deepEqual(c1.groups, ["AIORLS", "PNCVJZ", "DGQKHYXW"]); A.deepEqual(c1.retired, ["EUMTFB"]); A.ok(c1.etapes.steps.EUMTFB, "le réglage de l’étape retirée est gardé");
  const ids = D.groupsFor(c1, "Zoé").map(g => g.id);
  A.deepEqual(ids, ["prenom", "g1", "g3", "g4"], "retiré : ni groupe, ni « dernières lettres » de fin");
  A.ok(!D.path(c1, "Zoé", null, null).some(x => /[UMTFB]/.test(x.step.targets.join("")) && x.step.groupId !== "prenom"), "les lettres retirées ne sont plus demandées");
  const c2 = D.config({lecture: D.groupRestore(c1, "EUMTFB").cfg});
  A.deepEqual(c2.groups, ["AIORLS", "PNCVJZ", "DGQKHYXW", "EUMTFB"]); A.equal(c2.ids.EUMTFB, 2, "remis avec son numéro"); A.deepEqual(c2.retired, []);
  A.equal(c2.etapes.steps.EUMTFB.items[0].id, "ea01", "remis avec son réglage"); A.equal(D.etapeAll(c2, "Zoé").filter(P => P.key === "EUMTFB")[0].groupId, "g2");
  let one = c0; ["EUMTFB", "PNCVJZ", "DGQKHYXW"].forEach(k => { one = D.config({lecture: D.groupRetire(one, k).cfg}); });
  A.ok(D.groupRetire(one, "AIORLS").err, "le dernier groupe ne se retire pas");
  ok("retirer : rien n’est supprimé, pas de groupe de fin automatique ; remettre : mêmes lettres, même numéro, même réglage, placé à la fin");
}
{
  const c0 = D.config({lecture: {etapes: {steps: {AIORLS: {items: [{id: "ea01", act: "cap", kind: "must", every: 1, q: 5, need: 1, seuil: 80, c: {n: 3}}]}}}}});
  const bad = D.groupLetters(c0, "AIORLS", "A I O E"); A.match(bad.err, /E est déjà dans le Groupe 2/);
  A.match(D.groupLetters(c0, "AIORLS", "A").err, /au moins 2 lettres/);
  A.ok(D.groupLetters(c0, "AIORLS", "s l r o i a").same, "mêmes lettres dans un autre ordre : rien à changer");
  const r = D.groupLetters(c0, "AIORLS", "A I O R"); A.ok(r.cfg && r.plan, "un réglage d’étape existait : signalé");
  const c1 = D.config({lecture: r.cfg});
  A.equal(c1.groups[0], "AIOR"); A.equal(c1.ids.AIOR, 5, "lettres changées : numéro jamais servi"); A.equal(c1.nid, 6); A.equal(c1.ids.AIORLS, undefined);
  A.ok(c1.etapes.steps.AIORLS && c1.etapes.steps.AIOR, "ancien réglage gardé sous ses lettres, recopié pour les nouvelles");
  A.notEqual(c1.etapes.steps.AIOR.items[0].id, "ea01", "recopie avec de nouvelles identités : aucune réussite reportée");
  const k0 = [].concat.apply([], Object.values(keysOf(c0, "Zoé"))), k1 = D.path(c1, "Zoé", null, null).filter(x => x.step.groupId === "g5").map(x => x.comp + ":" + x.step.key);
  A.ok(k1.length && k1.every(k => k0.indexOf(k) < 0), "aucune clé de réussite des anciennes lettres ne sert aux nouvelles");
  /* revenir aux anciennes lettres ne réutilise pas non plus le numéro 5 pour autre chose */
  const c2 = D.config({lecture: D.groupLetters(c1, "AIOR", "A I O R L S").cfg}); A.equal(c2.ids.AIORLS, 6); A.equal(c2.nid, 7);
  const nw = D.groupLetters(c1, null, "L S"); A.ok(nw.cfg); const c3 = D.config({lecture: nw.cfg});
  A.equal(c3.groups[c3.groups.length - 1], "LS"); A.equal(c3.ids.LS, 6);
  ok("lettres : une lettre déjà prise est refusée en nommant son groupe ; des lettres différentes = un groupe nouveau, jamais une réussite reportée");
}
{
  const c0 = D.config(null), leg = D.etapeLegacy(c0, "AIORLS", "Léa");
  A.deepEqual(leg.items.map(x => x.act + x.c.n), ["cap2", "cap4", "capscript2", "capscript4", "script2", "script4", "scriptcurs2", "scriptcurs4", "curs2", "curs4", "ordre4"]);
  A.ok(leg.items.every(x => x.q === c0[x.act].questions && x.need === c0[x.act].series && x.seuil === c0[x.act].seuil), "mêmes réglages que le parcours habituel");
  const big = {items: []}; for (let i = 0; i < 30; i++) big.items.push({id: "e" + ("00" + i).slice(-3), act: "cap", kind: "must", every: 1, q: 8, need: 1, seuil: 80, c: {n: 2}});
  A.equal(E.planClean(big, D.ETAPE).items.length, 24);
  /* banque de français : insertion de CETTE étape seulement, jamais un palier de lettres */
  A.equal(D.BANK.length, 17); A.ok(D.BANK.indexOf("maths") < 0 && D.BANK.every(a => K.ACTS.indexOf(a) >= 0 && K.INFO[a]), "17 activités du « + », sans les maths");
  const cb = D.config({lecture: {etapes: {steps: {AIORLS: {items: [
    {id: "eb01", act: "syll", kind: "must", every: 1, q: 4, need: 2, seuil: 80, c: {}},
    {id: "ec01", act: "cap", kind: "must", every: 1, q: 5, need: 1, seuil: 80, c: {n: 3}},
    {id: "eb02", act: "ductus", kind: "must", every: 1, q: 4, need: 3, seuil: 80, c: {}}]}}}}});
  A.deepEqual(D.etapeInserts(cb, "Zoé"), [{id: "eb01", act: "syll", at: "g1", after: "", rep: 0, n: 2}, {id: "eb02", act: "ductus", at: "g1", after: "cap", rep: 0, mode: "etape"}]);
  const P = D.etapeAll(cb, "Zoé")[0]; A.deepEqual(P.items.map(x => x.item.id), ["ec01"], "seule l’activité de lettres est un palier du parcours");
  A.equal(K.listClean ? K.listClean(D.etapeInserts(cb, "Zoé")).length : 2, 2);
  const R = K.route(D.path(cb, "Zoé", null, null), D.lecState(null), D.etapeInserts(cb, "Zoé"), {carte: {}}, {}, {units: {syll: [{k: "a", name: "a", done: false}]}, why: {}});
  const ins = R.seq.filter(x => x.t === "ins"); A.deepEqual(ins.map(x => x.gid + ":" + x.ins.act), ["g1:syll", "g1:ductus"], "posée dans le groupe 1 seulement, pas dans les autres étapes");
  ok("parcours habituel lisible comme une liste d’activités (24 paliers au plus) ; banque de français : 17 activités, posées dans l’étape choisie seulement");
}

(async () => {
  const srv = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")]);
  await sleep(800);
  const b = await chromium.launch();
  try {
    /* ================= 2. ENSEIGNANT ================= */
    async function teacher(w, h, keep) {
      const ctx = await b.newContext({viewport: {width: w, height: h}, reducedMotion: "reduce"});
      await ctx.route("**/*", r => r.request().url().startsWith(base) ? r.continue() : r.abort());
      await ctx.addInitScript(k => { if (window.top !== window) return; window.__carteFixture = window.__carteFixture || {gs: ["p4"]}; try { localStorage.setItem("sb-test-auth-token", JSON.stringify({access_token: "x"})); if (k && !sessionStorage.getItem("fake-zoo-settings")) sessionStorage.setItem("fake-zoo-settings", k); } catch (e) {} }, keep || "");
      const p = await ctx.newPage(); p.setDefaultTimeout(10000); p.errors = []; p.on("pageerror", e => p.errors.push(e.message));
      p.phone = w < 700;
      p.open = async () => { await p.goto(base + "enseignants-test.html?teacher=1&pedago=1&gs=1"); await p.locator('.teacher-nav [data-tab="pedagogie"]').waitFor({state: "visible"}); await sleep(500); };
      p.gsTab = async () => {
        await p.locator('.teacher-nav [data-tab="reglages"]').click(); await p.locator("#pedaCatalogue .cat-tile").first().waitFor();
        await p.locator("#pedaCatalogue [data-cat-module=lire]").click();
        await p.locator('#pedaCatalogue [data-cat-branch="lire.a-partir-de-la-gs"]').click(); await sleep(250);
      };
      p.closeSheet = async () => { const s = p.locator("dialog.cat-step-sheet[open]"); if (await s.count()) { await s.locator("button", {hasText: "Fermer"}).first().click(); await sleep(150); } };
      p.pick = async name => { await p.closeSheet(); await p.locator("#pedaCatalogue .cat-step", {hasText: name}).first().click(); await sleep(250); };
      p.step = async name => { await p.gsTab(); await p.pick(name); };
      p.names = () => p.locator("#pedaCatalogue .cat-step").evaluateAll(l => l.map(x => x.textContent.replace(/^\d+/, "").replace("→", "").trim()));
      p.box = () => p.locator("[data-cat-etape]").locator("visible=true").first();
      p.rows = () => p.box().locator("[data-cat-etape-row]").evaluateAll(l => l.map(x => x.dataset.catEtapeRow + "|" + [].slice.call(x.querySelectorAll("[data-cell] b")).map(y => y.textContent).join("|")));
      p.edit = async () => { await p.box().locator("[data-cat-etape-edit]").click(); await p.locator("dialog.et-dialog[open]").waitFor(); };
      p.save = async () => { await p.locator("[data-et-save]").click(); await p.locator("dialog.et-dialog").waitFor({state: "detached"}); await sleep(150); };
      p.cancel = async () => { await p.locator("[data-et-cancel], [data-et-cancel2]").locator("visible=true").first().click(); };
      p.gs = () => p.evaluate(() => JSON.parse(JSON.stringify((window.__auth.zooSettings.settings.gs || {}))));
      p.cur = () => p.evaluate(() => { const c = document.querySelector("#pedaCatalogue .cat-step[aria-current=true]"); return c ? c.textContent : ""; });
      p.tool = async (key, t) => { await p.locator('#pedaCatalogue [data-cat-gs-tool="' + t + '"][data-cat-gs-key="' + key + '"]').click(); await sleep(350); };
      p.sum = () => p.locator("[data-et-sum-main]").evaluate(e => [Number(e.dataset.series), Number(e.dataset.questions), e.textContent]);
      await p.open();
      return p;
    }
    /* réglages déjà enregistrés par l’enseignant avant ce lot (ancien écran « Lettres de GS ») : ordre à lui, questions à lui, une étape réglée avec révisions */
    const REV = {items: [
      {id: "ep01", act: "cap", kind: "must", every: 1, q: 8, need: 2, seuil: 80, c: {n: 2}},
      {id: "ep02", act: "cap", kind: "must", every: 2, q: 8, need: 2, seuil: 80, c: {n: 3, plus: {m: "add", n: 3}}},
      {id: "ep03", act: "script", kind: "rev", every: 2, q: 6, need: 1, seuil: 80, after: 1, c: {n: 2}},
      {id: "ep04", act: "curs", kind: "rev", every: 3, q: 6, need: 1, seuil: 90, after: 2, c: {n: 2}}]};
    const START = JSON.stringify({settings: {gs: {lecture: {groups: ["EUMTFB", "AIORLS", "PNCVJZ", "DGQKHYXW"], cap: {questions: 6, series: 1, seuil: 70, props: [3]}, etapes: {steps: {prenom: REV}}}}}});
    let p = await teacher(1280, 900, START);
    await p.gsTab();
    A.deepEqual((await p.names()).slice(1, 6), ["Les lettres du prénom", "Groupe 1 · E U M T F B", "Groupe 2 · A I O R L S", "Groupe 3 · P N C V J Z", "Groupe 4 · D G Q K H Y X W"]);
    A.match((await p.names())[6], /Évaluer/);
    await p.pick("Groupe 2");
    A.equal(await p.box().getAttribute("data-cat-etape"), "AIORLS"); A.equal(await p.box().getAttribute("data-cat-etape-state"), "legacy");
    let rows = await p.rows();
    A.equal(rows[0], "cap|3|6|70 % (5 sur 6)|1", "capitales : les réglages de l’enseignant (3 choix, 6 questions, 70 %, 1 série)");
    A.equal(rows.length, 6); A.match(rows[5], /^ordre\|/);
    A.equal(await p.box().locator("[data-cat-etape-row]").first().locator("strong").innerText(), "Les lettres capitales");
    A.equal(await p.locator("#pedaCatalogue .cat-acts, #pedaCatalogue [data-cat-activity]").locator("visible=true").count(), 0, "plus de liste d’activités générique à côté de celles de l’étape");
    await shot(p, "pc-1-etapes-et-activites", {fullPage: true});
    ok("Catalogue › À partir de la GS : les groupes de l’enseignant dans son ordre, étapes spéciales gardées ; à droite les activités de l’étape avec ses vrais réglages");

    /* ----- monter / descendre : l’étape choisie reste choisie, rien d’autre ne s’ouvre ----- */
    const url0 = p.url();
    await p.tool("AIORLS", "up");
    A.deepEqual((await p.names()).slice(2, 4), ["Groupe 1 · A I O R L S", "Groupe 2 · E U M T F B"]);
    A.match(await p.cur(), /A I O R L S/); A.equal(await p.box().getAttribute("data-cat-etape"), "AIORLS"); A.equal(p.url(), url0); A.equal(await p.locator("dialog[open]").count(), 0);
    let gs = await p.gs();
    A.deepEqual(gs.lecture.groups, ["AIORLS", "EUMTFB", "PNCVJZ", "DGQKHYXW"]); A.deepEqual(gs.lecture.ids, {EUMTFB: 1, AIORLS: 2, PNCVJZ: 3, DGQKHYXW: 4}, "numéros gardés : aucune réussite ne change de groupe");
    A.deepEqual(gs.lecture.etapes.steps.prenom, REV, "le réglage du prénom n’a pas bougé");
    A.equal(await p.locator('[data-cat-gs-tool="up"][data-cat-gs-key="AIORLS"]').isDisabled(), true); A.equal(await p.locator('[data-cat-gs-tool="down"][data-cat-gs-key="DGQKHYXW"]').isDisabled(), true);
    await p.tool("PNCVJZ", "down");
    A.deepEqual((await p.names()).slice(4, 6), ["Groupe 3 · D G Q K H Y X W", "Groupe 4 · P N C V J Z"]); A.match(await p.cur(), /A I O R L S/, "déplacer une autre étape ne change pas l’étape choisie");
    ok("↑ ↓ : l’ordre change et s’enregistre, l’étape choisie reste la même, aucun panneau ne s’ouvre, numéros des groupes gardés");

    /* ----- réglage d’UNE étape : exemple des 10 questions ----- */
    await p.edit();
    A.match(await p.locator("[data-et-scope]").innerText(), /seulement cette étape/);
    A.equal(await p.locator("[data-et-state]").getAttribute("data-et-state"), "legacy");
    A.equal(await p.locator("[data-et-row]").count(), 6, "l’éditeur s’ouvre sur les activités actuelles de l’étape, rien n’est effacé");
    A.equal(await p.locator("[data-et-save]").isDisabled(), true, "ouvrir n’enregistre rien");
    A.equal(await p.locator("details.et-revs").evaluate(e => e.open), false, "révisions : rangées dans les réglages avancés");
    A.equal(await p.locator('[data-et-row="0"] .et-adv').evaluate(e => e.open), false);
    while (await p.locator("[data-et-row]").count() > 2) await p.locator("[data-et-row]").last().locator('[data-et="del"]').click();
    A.deepEqual(await p.locator("[data-et-row]").evaluateAll(l => l.map(x => x.dataset.etAct)), ["cap", "capscript"]);
    for (const i of [0, 1]) {
      const row = () => p.locator('[data-et-row="' + i + '"]');
      if (await row().locator('[data-et-level="3"]').getAttribute("aria-pressed") !== "true") await row().locator('[data-et-level="3"]').click();
      for (const v of [2, 4]) if (await row().locator('[data-et-level="' + v + '"]').getAttribute("aria-pressed") === "true") await row().locator('[data-et-level="' + v + '"]').click();
      A.deepEqual(await row().locator('[data-et-level][aria-pressed="true"]').evaluateAll(l => l.map(x => x.dataset.etLevel)), ["3"]);
      while (Number(await row().locator('output[data-et="q"]').innerText()) > 5) await row().getByLabel("Questions par série : moins").click();
      while (Number(await row().locator('output[data-et="q"]').innerText()) < 5) await row().getByLabel("Questions par série : plus").click();
      await row().locator('select[data-et="seuil"]').selectOption("80");
      while (Number(await row().locator('output[data-et="need"]').innerText()) > 1) await row().getByLabel("Séries réussies d’affilée : moins").click();
      A.equal(await row().locator('[data-et="eq"]').innerText(), "soit 4 sur 5");
    }
    let S = await p.sum(); A.deepEqual(S.slice(0, 2), [2, 10]); A.equal(S[2], "Avant le groupe suivant : 2 séries réussies, 10 questions minimum.");
    A.equal(await p.locator("[data-et-sum-rev]").innerText(), "Aucune révision programmée plus tard.");
    A.ok(await p.locator("[data-et-sum]").evaluate(e => !!e.closest("footer") && !!e.closest("footer").querySelector("[data-et-save]")), "le résumé est juste au-dessus de « Enregistrer »");
    await shot(p, "pc-2-editeur-exemple-10-questions");
    await p.save();
    A.match(await p.cur(), /A I O R L S/); A.equal(await p.box().getAttribute("data-cat-etape-state"), "saved");
    A.deepEqual(await p.rows(), ["cap|3|5|80 % (4 sur 5)|1", "capscript|3|5|80 % (4 sur 5)|1"]); A.equal(await p.box().locator("[data-cat-etape-sum]").getAttribute("data-cat-etape-sum"), "2:10");
    gs = await p.gs();
    A.deepEqual(Object.keys(gs.lecture.etapes.steps).sort(), ["AIORLS", "prenom"]); A.deepEqual(gs.lecture.etapes.steps.prenom, REV, "l’exemple n’écrase pas le réglage d’une autre étape");
    A.deepEqual(gs.lecture.etapes.steps.AIORLS.items.map(x => [x.act, x.kind, x.c.n, x.q, x.seuil, x.need].join(":")), ["cap:must:3:5:80:1", "capscript:must:3:5:80:1"]);
    A.deepEqual([gs.lecture.cap.questions, gs.lecture.cap.series, gs.lecture.cap.seuil], [6, 1, 70], "les réglages habituels des autres étapes ne changent pas");
    /* le groupe suivant garde ses activités et ses réglages */
    await p.pick("Groupe 2");
    A.equal(await p.box().getAttribute("data-cat-etape"), "EUMTFB"); A.equal(await p.box().getAttribute("data-cat-etape-state"), "legacy");
    rows = await p.rows(); A.equal(rows.length, 6); A.equal(rows[0], "cap|3|6|70 % (5 sur 6)|1", "« Lettres capitales » du groupe 2 : inchangée");
    ok("exemple : capitales puis capitales / minuscules, 3 choix, 5 questions, 80 %, 1 série = « 2 séries réussies, 10 questions minimum » ; seul le groupe 1 change");

    /* ----- révisions et réglages avancés conservés ----- */
    await p.pick("prénom");
    A.equal(await p.box().getAttribute("data-cat-etape-state"), "saved"); A.equal(await p.box().locator('[data-cat-etape-item][data-kind="rev"]').count(), 2);
    A.match(await p.box().locator("[data-cat-etape-adv]").first().innerText(), /une séance sur 2.*\+ 3 autres lettres/);
    await p.edit();
    A.deepEqual(await p.locator("[data-et-row]").evaluateAll(l => l.map(x => x.dataset.etItems)), ["ep01", "ep02"]);
    A.equal(await p.locator('[data-et-row="1"] [data-et-advtag]').count(), 1, "réglage avancé présent : signalé sur la ligne sans l’ouvrir");
    A.match(await p.locator("[data-et-rev-toggle]").innerText(), /révisions programmées plus tard \(2\)/);
    A.match(await p.locator("[data-et-sum-rev]").innerText(), /Révisions plus tard, sans bloquer la suite/);
    S = await p.sum(); A.deepEqual(S.slice(0, 2), [4, 32]);
    await p.locator('[data-et-row="0"]').getByLabel("Questions par série : plus").click();
    S = await p.sum(); A.deepEqual(S.slice(0, 2), [4, 34], "le résumé suit chaque changement");
    await p.save();
    gs = await p.gs();
    const want = JSON.parse(JSON.stringify(REV)); want.items[0].q = 9;
    A.deepEqual(gs.lecture.etapes.steps.prenom, want, "une seule valeur changée : fréquence, lettres cibles et révisions gardées telles quelles");
    A.match(await p.cur(), /prénom/);
    ok("réglages avancés et révisions : affichés, jamais simplifiés ; modifier une ligne les garde à l’identique");

    /* ----- retirer / remettre, puis recharger ----- */
    await p.pick("Groupe 1");
    await p.tool("EUMTFB", "retire");
    A.deepEqual((await p.names()).slice(2, 5), ["Groupe 1 · A I O R L S", "Groupe 2 · D G Q K H Y X W", "Groupe 3 · P N C V J Z"]);
    A.ok(!(await p.names()).some(x => /Dernières lettres|E U M T F B/.test(x)), "retiré : ni dans la liste, ni en groupe de fin");
    A.match(await p.locator("[data-cat-gs-retired]").innerText(), /E U M T F B/); A.match(await p.cur(), /A I O R L S/);
    await p.open(); await p.gsTab();
    A.ok(!(await p.names()).some(x => /E U M T F B/.test(x)), "toujours retiré après rechargement"); A.equal(await p.locator("[data-cat-gs-restore]").count(), 1);
    gs = await p.gs(); A.deepEqual(gs.lecture.retired, ["EUMTFB"]); A.deepEqual(gs.lecture.groups, ["AIORLS", "DGQKHYXW", "PNCVJZ"]);
    const RETIRED = await p.evaluate(() => JSON.stringify(window.__auth.zooSettings));
    await p.locator('[data-cat-gs-restore="EUMTFB"]').click(); await sleep(350);
    A.equal((await p.names())[5], "Groupe 4 · E U M T F B"); A.equal(await p.locator("[data-cat-gs-retired]").count(), 0);
    gs = await p.gs(); A.equal(gs.lecture.ids.EUMTFB, 1, "remis avec son numéro : ses anciennes réussites sont les siennes"); A.deepEqual(gs.lecture.retired, []);
    ok("✕ : l’étape passe dans « Étapes retirées » sans rien supprimer, y reste après rechargement, ne revient pas en fin de parcours ; « Remettre » la rend avec son identité");

    /* ----- saisie des lettres ----- */
    await p.pick("Groupe 1");
    await p.box().locator("[data-cat-gs-edit]").click();
    const inp = p.box().locator("[data-cat-gs-input]"), chk = p.box().locator("[data-cat-gs-check]"), okb = p.box().locator("[data-cat-gs-ok]");
    A.equal((await inp.inputValue()).replace(/\s/g, ""), "AIORLS");
    await inp.fill("A I O R L S E");
    A.equal(await chk.getAttribute("data-state"), "err"); A.match(await chk.innerText(), /E est déjà dans le Groupe 4 \(E U M T F B\)/); A.equal(await okb.isDisabled(), true);
    await inp.fill("A I O R");
    A.equal(await chk.getAttribute("data-state"), "ok"); A.equal(await chk.getAttribute("data-plan"), "1"); A.match(await chk.innerText(), /réglage/i);
    A.match(await chk.innerText(), /aucun|jamais|pas report/i);
    await shot(p, "pc-3-saisie-des-lettres");
    await okb.click(); await sleep(400);
    A.match(await p.cur(), /Groupe 1 · A I O R/); A.equal(await p.box().getAttribute("data-cat-etape"), "AIOR");
    gs = await p.gs();
    A.equal(gs.lecture.groups[0], "AIOR"); A.equal(gs.lecture.ids.AIOR, 5); A.ok(gs.lecture.etapes.steps.AIOR && gs.lecture.etapes.steps.AIORLS);
    const oldIds = gs.lecture.etapes.steps.AIORLS.items.map(x => x.id); A.ok(gs.lecture.etapes.steps.AIOR.items.every(x => oldIds.indexOf(x.id) < 0), "recopie du réglage avec de nouvelles identités");
    A.deepEqual(await p.rows(), ["cap|3|5|80 % (4 sur 5)|1", "capscript|3|5|80 % (4 sur 5)|1"], "les activités de l’étape sont recopiées pour les nouvelles lettres");
    A.ok((await p.names()).some(x => /Dernières lettres|L S/.test(x)), "L et S, sans groupe, sont vues à la fin");
    /* créer un groupe */
    await p.locator("[data-cat-gs-new]").click();
    const f = p.locator("[data-cat-gs-form]").locator("visible=true").first();
    await f.locator("[data-cat-gs-input]").fill("l s"); A.equal(await f.locator("[data-cat-gs-check]").getAttribute("data-state"), "ok");
    await f.locator("[data-cat-gs-ok]").click(); await sleep(400);
    gs = await p.gs(); A.equal(gs.lecture.groups[gs.lecture.groups.length - 1], "LS"); A.equal(gs.lecture.ids.LS, 6);
    A.ok((await p.names()).some(x => /Groupe 5 · L S/.test(x)));
    A.deepEqual(p.errors, []);
    const EDITED = await p.evaluate(() => JSON.stringify(window.__auth.zooSettings));
    ok("lettres : groupe modifié (A I O R) et groupe créé (L S) depuis le Catalogue ; lettre déjà prise refusée en nommant son groupe ; avertissement quand l’étape avait un réglage");

    /* ----- banque de français dans « + Ajouter une activité » ----- */
    await p.pick("Groupe 4");
    A.equal(await p.box().getAttribute("data-cat-etape"), "EUMTFB");
    await p.edit();
    const opts = await p.locator('[data-et-row="0"] select[data-et="act"] optgroup').evaluateAll(l => l.map(g => [g.label, [].slice.call(g.children).map(o => o.value)]));
    A.equal(opts[0][0], "Activités des lettres"); A.equal(opts[1][0], "Autres activités de français"); A.deepEqual(opts[1][1], D.BANK);
    A.ok(!JSON.stringify(opts).match(/maths|chess|echec/i), "ni maths ni échecs");
    A.equal(await p.locator("[data-et-bank-help]").getAttribute("data-et-bank-help"), "17");
    const miss = await p.locator("[data-et-missing] li").allTextContents();
    A.ok(miss.length >= 8 && miss.some(x => /Maths/.test(x)) && miss.some(x => /médaille/.test(x)) && miss.every(x => x.length > 30), "activités pas encore utilisables : nommées, avec ce qui manque");
    const n0 = await p.locator("[data-et-row]").count();
    await p.locator('[data-et-add="must"]').click();
    const last = () => p.locator("[data-et-row]").last();
    await last().locator('select[data-et="act"]').selectOption("syll");
    A.equal(await last().locator("[data-et-bank]").getAttribute("data-et-bank"), "syll"); A.equal(await last().locator("[data-et-level]").count(), 0, "pas de choix / questions / seuil : ce sont ceux de l’activité");
    A.match(await last().innerText(), /Exercices à ce passage/); A.match(await last().innerText(), /8 mots à écouter/);
    await last().getByLabel("Exercices à ce passage : plus").click();
    while (await p.locator('[data-et-act="syll"] [data-et="up"]').isEnabled()) await p.locator('[data-et-act="syll"] [data-et="up"]').click();
    A.equal(await p.locator("[data-et-row]").first().getAttribute("data-et-act"), "syll");
    A.equal(await p.locator("[data-et-sum-other]").getAttribute("data-et-sum-other"), "2");
    await p.locator('[data-et-add="must"]').click(); await last().locator('select[data-et="act"]').selectOption("ductus");
    A.equal(await last().locator('output[data-et="need"]').count(), 0, "tracé : les lettres de l’étape, pas de quantité");
    await shot(p, "pc-4-banque-de-francais");
    await p.save();
    gs = await p.gs();
    const pl = gs.lecture.etapes.steps.EUMTFB.items;
    A.equal(pl[0].act, "syll"); A.equal(pl[0].need, 2); A.equal(pl[pl.length - 1].act, "ductus"); A.equal(pl.length, D.etapeLegacy(D.config(gs), "EUMTFB", "Léa").items.length + 2, "les paliers de lettres de l’étape sont gardés"); A.ok(n0 >= 5);
    A.deepEqual(Object.keys(gs.lecture.etapes.steps).sort(), ["AIOR", "AIORLS", "EUMTFB", "prenom"]);
    rows = await p.rows(); A.equal(rows[0], "syll|2"); A.equal(rows[rows.length - 1], "ductus|1");
    A.equal(await p.box().locator('[data-cat-etape-row][data-kind="bank"]').count(), 2);
    /* une étape sans activité de lettres ne s’enregistre pas */
    await p.edit();
    while (await p.locator('[data-et-row]:not([data-et-act="syll"]):not([data-et-act="ductus"])').count()) await p.locator('[data-et-row]:not([data-et-act="syll"]):not([data-et-act="ductus"])').first().locator('[data-et="del"]').click();
    A.equal(await p.locator("[data-et-save]").isDisabled(), true); A.match((await p.sum())[2], /au moins une activité de lettres/);
    await p.cancel(); await p.cancel(); await p.locator("dialog.et-dialog").waitFor({state: "detached"});
    A.deepEqual(p.errors, []);
    const BANKED = await p.evaluate(() => JSON.stringify(window.__auth.zooSettings));
    ok("« + Ajouter une activité » : les activités des lettres et 17 autres activités de français (sans maths ni échecs), posées dans cette étape seulement ; les non raccordées sont listées avec ce qui manque");
    /* tout le parcours s’est fait dans le Catalogue */
    A.equal(await p.locator("#gsPanel, #pedaContenu").locator("visible=true").count(), 0, "l’ancien écran « Lettres de GS » n’a jamais été ouvert");
    await p.context().close();

    /* ----- téléphone 375 × 667 ----- */
    p = await teacher(375, 667, START);
    await p.gsTab();
    A.ok(await p.evaluate(() => document.documentElement.scrollWidth <= 375), "pas de défilement horizontal");
    const tb = await p.locator('[data-cat-gs-tool="down"][data-cat-gs-key="EUMTFB"]').boundingBox(); A.ok(tb.width >= 44 && tb.height >= 44, "boutons d’au moins 44 px");
    await p.tool("EUMTFB", "down");
    A.equal(await p.locator("dialog[open]").count(), 0, "↓ n’ouvre pas le volet de l’étape");
    A.deepEqual((await p.names()).slice(2, 4), ["Groupe 1 · A I O R L S", "Groupe 2 · E U M T F B"]);
    await shot(p, "tel-1-etapes", {fullPage: true});
    await p.pick("Groupe 2");
    A.equal(await p.box().getAttribute("data-cat-etape"), "EUMTFB"); await shot(p, "tel-2-activites-de-l-etape");
    await p.edit();
    const r = await p.locator("dialog.et-dialog").evaluate(e => { const q = e.getBoundingClientRect(); return [Math.round(q.left), Math.round(q.top), Math.round(q.width), Math.round(q.height)]; });
    A.deepEqual(r, [0, 0, 375, 667], "éditeur en plein écran"); A.ok(await p.locator("dialog.et-dialog .et-body").evaluate(e => e.scrollWidth <= e.clientWidth + 1 && e.clientHeight >= 250), "le contenu tient en largeur et garde de la place");
    A.equal(await p.locator("[data-et-sum-main]").isVisible(), true); A.equal(await p.locator("[data-et-save]").isVisible(), true);
    await shot(p, "tel-3-editeur");
    await p.cancel(); await p.locator("dialog.et-dialog").waitFor({state: "detached"});
    A.equal(await p.box().getAttribute("data-cat-etape"), "EUMTFB"); A.equal(await p.box().isVisible(), true);
    await p.edit(); await p.locator('[data-et-row="0"]').getByLabel("Questions par série : plus").click(); await p.save();
    A.equal(await p.box().getAttribute("data-cat-etape"), "EUMTFB"); A.equal(await p.box().isVisible(), true); A.equal(await p.box().getAttribute("data-cat-etape-state"), "saved");
    A.equal((await p.gs()).lecture.etapes.steps.EUMTFB.items[0].q, 7);
    A.deepEqual(p.errors, []);
    ok("téléphone 375 × 667 : ↑ ↓ ✕ de 44 px sans ouvrir le volet, éditeur plein écran, « Enregistrer » et « Annuler » ramènent à la même étape");
    await p.context().close();

    /* ================= 3. ÉLÈVE ================= */
    const ANS = {}; "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").forEach(L => { ANS[L] = 0; });
    async function student(o) {
      const ctx = await b.newContext({viewport: {width: o.w || 1024, height: o.h || 768}, reducedMotion: "reduce"});
      await ctx.route("**/*", r => r.request().url().startsWith(base) ? r.continue() : r.abort());
      const p = await ctx.newPage(); p.setDefaultTimeout(10000); p.errors = []; p.on("pageerror", e => p.errors.push(e.message));
      const name = o.name || "zoe", sid = "s-" + name, settings = {reward: false, tracks: {[sid]: {lecture: "gs"}}, gs: o.gs, paths: {gs: {inserts: {students: {[sid]: []}}}}};
      if (o.defaults) delete settings.paths;
      await p.addInitScript(a => { window.speechSynthesis = undefined; window.__teacherSettingsFixture = a.settings; window.__progressFixture = a.progress; }, {settings, progress: {gs: Object.assign({diagnostic: {done: true, answers: ANS}, rituel: {lecture: 1}}, o.progress || {})}});
      await p.goto(base + "zoo-test.html?gs=1&sanscadeau=1&imagiers=3&eleve=" + name); await p.waitForFunction(() => window.ZooGS && window.__t && __t.getSes().sid && document.querySelector(".home-hero .go-next")); await sleep(300);
      p.sid = sid;
      p.now = () => p.evaluate(() => { const sid = __t.getSes().sid, N = ZooGS._now(sid), G = ZooGS._mine(sid), it = N.i >= 0 ? N.items[N.i] : null, order = [];
        N.items.forEach(x => { const k = x.step.groupId; if (order.indexOf(k) < 0) order.push(k); });
        return JSON.parse(JSON.stringify({t: N.t, order, ins: N.now && N.now.ins ? {act: N.now.ins.ins.act, key: N.now.ins.s.key, letters: N.now.ins.s.letters || null, need: N.now.ins.s.need} : null,
          cur: it ? {gid: it.step.groupId, comp: it.comp, key: it.step.key, tg: it.step.targets.join(""), n: it.step.n, q: it.step.q, id: it.step.plan ? it.step.plan.id : null} : null,
          carte: G.carte || {}, val: G.lecture.cap.val, btn: (document.querySelector(".home-hero .go-next") || {}).innerText || ""})); });
      p.view = () => p.evaluate(() => [].slice.call(document.querySelectorAll("[id^=v-]")).filter(x => !x.hidden).map(x => x.id).join(","));
      p.serie = async good => {
        await p.evaluate(() => { ZooGS._mine(__t.getSes().sid).diagnostic.check = false; __t.show("home"); });
        await p.locator(".home-hero .go-next").click(); await p.waitForFunction(() => ZooGS._run() && ZooGS._run().qs);
        const R = await p.evaluate(g => { const R = ZooGS._run(), o = {comp: R.comp, key: R.step.key, q: R.qs.length, opts: R.qs.map(x => x.opts.length), asked: R.qs.map(x => x.t).join("")}; R.good = g ? R.qs.length : 0; R.answers = R.qs.map(x => g ? x.t : "?"); ZooGS._end(); return o; }, good);
        await sleep(120); return R;
      };
      return p;
    }
    const lecOf = s => JSON.parse(s).settings.gs;

    /* ordre et présence : réglages après « retirer E U M T F B » (ordre A I O R L S, D G Q…, P N C…) */
    p = await student({gs: lecOf(RETIRED)});
    let N = await p.now();
    A.deepEqual(N.order, ["prenom", "g2", "g4", "g3"], "l’élève suit l’ordre de l’enseignant ; le groupe retiré n’est pas proposé, même à la fin");
    A.ok(!N.order.some(x => /^(g1|fin)$/.test(x)));
    A.equal(N.cur.gid, "prenom"); A.equal(N.cur.id, "ep01");
    await p.context().close();
    ok("élève : l’ordre et la présence des groupes sont ceux du Catalogue (groupe retiré absent, pas de groupe de fin automatique)");

    /* exemple des 10 questions, joué : 2 séries de 5 questions à 3 choix puis le groupe suivant ; un acquis reste à son groupe quand l’ordre change */
    const g1 = lecOf(RETIRED), pre = {}; D.etapeAll(D.config(g1), "zoe").filter(P => P.key === "prenom")[0].items.forEach(x => { if (x.item.kind === "must") pre[x.item.id] = {sig: x.step.plan.sig, n: 2, ok: 2, ko: 0, last: 1, val: 5}; });
    p = await student({gs: g1, progress: {etapes: {no: 1, day: "2026-12-01", steps: {prenom: {it: pre}}}}});
    N = await p.now(); A.equal(N.cur.gid, "g2"); A.equal(N.cur.comp, "cap"); A.equal(N.cur.n, 3); A.equal(N.cur.q, 5); A.ok(/^[AIORLS]+$/.test(N.cur.tg));
    let R = await p.serie(true); A.equal(R.comp, "cap"); A.equal(R.q, 5); A.ok(R.opts.every(x => x === 3));
    N = await p.now(); A.equal(N.cur.comp, "capscript"); A.equal(N.cur.gid, "g2");
    R = await p.serie(true); A.equal(R.comp, "capscript"); A.equal(R.q, 5);
    N = await p.now(); A.equal(N.cur.gid, "g4", "2 séries réussies, 10 questions : le groupe suivant (D G Q K H Y X W)"); A.ok(/^[DGQKHYXW]+$/.test(N.cur.tg));
    await p.context().close();
    /* même élève, groupes remis dans un autre ordre : sa réussite du groupe A I O R L S reste à ce groupe */
    const moved = JSON.parse(JSON.stringify(g1)); moved.lecture.groups = ["DGQKHYXW", "AIORLS", "PNCVJZ"];
    A.equal(D.etapeAll(D.config(moved), "zoe").filter(P => P.key === "AIORLS")[0].groupId, "g2", "le groupe déplacé garde son identité");
    ok("élève : l’exemple se joue comme annoncé (2 séries de 5 questions à 3 choix, puis le groupe suivant) ; identité du groupe gardée quand il change de place");

    /* lettres modifiées : le groupe proposé est le nouveau, aucune réussite de l’ancien n’y est attribuée */
    const oldCfg = D.config(lecOf(START)), oldKeys = {cap: {val: {}}};
    D.path(oldCfg, "zoe", null, null).forEach(x => { if (x.comp === "cap" && x.step.groupId !== "prenom") oldKeys.cap.val[x.step.key] = 5; });
    p = await student({gs: lecOf(EDITED), progress: {lecture: oldKeys, etapes: {no: 1, day: "2026-12-01", steps: {prenom: {it: pre}}}}});
    N = await p.now();
    A.equal(N.order[1], "g5", "le groupe proposé à l’élève : A I O R (identité nouvelle)"); A.ok(N.order.indexOf("g6") >= 0, "le groupe créé (L S) est proposé");
    A.equal(N.cur.gid, "g5"); A.equal(N.cur.comp, "cap"); A.ok(/^[AIOR]+$/.test(N.cur.tg)); A.equal(N.cur.q, 5);
    A.ok(Object.keys(oldKeys.cap.val).indexOf(N.cur.key) < 0, "ses réussites sur A I O R L S ne valident pas A I O R");
    await p.context().close();
    ok("élève : après la saisie des lettres, le groupe A I O R est à travailler ; les réussites de l’ancien groupe ne sont pas reportées");

    /* ----- banque de français : chaque activité se lance depuis l’étape, avec le bon contenu, et range son résultat au bon endroit ----- */
    const L3 = [["cap", "ec01"], ["script", "ec02"], ["curs", "ec03"]].map(x => ({id: x[1], act: x[0], kind: "must", every: 1, q: 8, need: 1, seuil: 80, c: {n: 2}}));
    const VIEW = {syll: "v-gs", phonogs: "v-phono", trouve: "v-gs", trois: "v-gs", debut: "v-xact", fin: "v-xact", phono: "v-phono", infer: "v-infer", ductus: "v-ductus", read: "v-lecture", write: "v-dictee", listen: "v-audition", compr: "v-compr", decomp: "v-decomp", vocab: "v-vocabulaire", tuiles: "v-jeu", lettres: "v-gs"};
    const played = [];
    for (const act of D.BANK) {
      const late = act === "trois" || act === "lettres", bank = {id: "eb01", act, kind: "must", every: 1, q: 4, need: 1, seuil: 80, c: {}};
      const gsb = {lecture: {etapes: {steps: {prenom: {items: late ? L3.concat([bank]) : [bank].concat(L3)}}}}}, lec = {}, it = {};
      if (late) D.etapeAll(D.config(gsb), "zoe")[0].items.forEach(x => { (lec[x.comp] = lec[x.comp] || {val: {}}).val[x.step.key] = 5; it[x.item.id] = {sig: x.step.plan.sig, n: 1, ok: 1, ko: 0, last: 1, val: 5}; });
      p = await student({gs: gsb, progress: late ? {lecture: lec, etapes: {no: 1, day: "2026-12-01", steps: {prenom: {it}}}} : null});
      N = await p.now();
      A.equal(N.t, "ins", act + " : proposée à sa place dans l’étape"); A.equal(N.ins.act, act); A.equal(N.ins.key, "gs:prenom:eb01", act + " : rattachée à cette étape et à cet élément");
      A.ok(N.btn.indexOf(K.INFO[act].name) >= 0, act + " : le bouton de « Ma mission » porte son nom");
      if (act === "ductus") A.deepEqual(N.ins.letters, ["z", "o", "e"], "tracé : les lettres de l’étape");
      await p.locator(".home-hero .go-next").click(); await sleep(600);
      A.ok((await p.view()).split(",").indexOf(VIEW[act]) >= 0, act + " : le vrai écran de l’activité s’ouvre (" + (await p.view()) + ")");
      /* fin de l’exercice : le point d’arrivée commun des moteurs range le passage sous la clé de l’étape */
      const st = await p.evaluate(a => { const sid = __t.getSes().sid; if (a.act === "ductus") __t.ductusEnd(); /* tracé : la vraie fin de l’exercice (toutes les lettres de l’étape) */ else ZooGS.carteEnd(sid, a.act, a.key, true); __t.show("home"); const G = ZooGS._mine(sid), d = __t.getData().progress ? __t.getData().progress[sid] : null; return JSON.stringify({carte: G.carte || {}, all: JSON.stringify(d || __t.getData()).indexOf(a.key) >= 0}); }, {act, key: N.ins.key});
      A.ok(JSON.parse(st).all || JSON.stringify(JSON.parse(st).carte).indexOf("gs:prenom:eb01") >= 0, act + " : passage rangé sous « gs:prenom:eb01 »");
      const N2 = await p.now();
      A.ok(!(N2.ins && N2.ins.key === "gs:prenom:eb01"), act + " : passage fait, elle n’est plus proposée ici");
      if (!late) { A.equal(N2.t, "item"); A.equal(N2.cur.gid, "prenom"); A.equal(N2.cur.comp, "cap", act + " : puis les lettres de la même étape"); }
      else A.ok(N2.t === "item" && N2.cur.gid === "g1", act + " : puis le groupe suivant, où rien n’a été ajouté");
      A.deepEqual(p.errors, [], act + " : aucune erreur de page");
      played.push(act);
      await p.context().close();
    }
    A.equal(played.length, 17);
    ok("banque de français : les 17 activités se lancent depuis l’étape (vrai écran), le tracé reçoit les lettres de l’étape, le passage est rangé sous la clé de l’étape, les autres étapes ne reçoivent rien");

    /* une activité de la banque posée dans une étape n’existe pas dans les autres ; le parcours GS habituel d’un élève garde ses activités */
    p = await student({gs: lecOf(BANKED), defaults: true, name: "zoe"});
    N = await p.now();
    A.ok(N.t === "ins" || N.t === "item"); A.deepEqual(p.errors, []);
    await p.context().close();
    ok("élève sans parcours à lui : son parcours GS habituel fonctionne toujours avec une étape qui contient des activités de la banque");

    console.log("TOUS LES ESSAIS DES ÉTAPES GS DU CATALOGUE PASSENT (" + n + ")");
  } finally { await b.close(); srv.kill(); }
})().catch(e => { console.error(e); process.exit(1); });
