/* Étapes GS réglées depuis le Catalogue (21/12/2026) : ordre, retrait et remise des groupes, saisie des lettres ; à droite UNE liste par groupe
   (↑ ↓, interrupteur, roue crantée, « Revoir plus tard », compteurs), « + Ajouter une activité » (banque de français), révisions des 17 activités. Règles pures (gs-data.js) puis vrais écrans enseignant
   (Catalogue › Je découvre les lettres · GS) et élève (Ma mission) sur les faux serveurs, ordinateur et téléphone 375 × 667.
   Profils fictifs seulement, rien n’est envoyé.   Lancer : python3 tools/build_test_pages.py && node tools/test_etapes_catalogue.js
   (CAPTURES=dossier : garde les captures) */
const {chromium} = require("playwright"), {spawn} = require("child_process"), path = require("path"), fs = require("fs"), A = require("assert");
const D = require("../gs-data").ZooGSData, E = require("../etapes").ZooEtapes, K = require("../gs-carte").ZooGSCarte, REG = require("../catalogue-registre.js");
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
  const let0 = leg.items.filter(x => !D.ETAPE.bank[x.act]);
  A.deepEqual(let0.map(x => x.act + x.c.n), ["cap2", "cap4", "capscript2", "capscript4", "script2", "script4", "scriptcurs2", "scriptcurs4", "curs2", "curs4", "ordre4"]);
  A.ok(let0.every(x => x.q === c0[x.act].questions && x.need === c0[x.act].series && x.seuil === c0[x.act].seuil), "mêmes réglages que le parcours habituel");
  /* la vraie liste du parcours habituel : ses activités de départ avant les lettres, celles de fin après (gs-carte.js › DEFAULT) */
  A.deepEqual(leg.items.map(x => x.act).filter((a, i, l) => l.indexOf(a) === i), ["syll", "phonogs", "cap", "capscript", "script", "scriptcurs", "curs", "ordre", "trouve", "lettres", "trois"]);
  A.equal(leg.items.filter(x => x.act === "trouve")[0].c.from, 10); A.equal(leg.items.filter(x => x.act === "trois")[0].need, 2);
  const big = {items: []}; for (let i = 0; i < 30; i++) big.items.push({id: "e" + ("00" + i).slice(-3), act: "cap", kind: "must", every: 1, q: 8, need: 1, seuil: 80, c: {n: 2}});
  A.equal(E.planClean(big, D.ETAPE).items.length, 24);
  /* banque de français : insertion de CETTE étape seulement, jamais un palier de lettres */
  A.equal(D.BANK.length, 17); A.ok(D.BANK.indexOf("maths") < 0 && D.BANK.every(a => K.ACTS.indexOf(a) >= 0 && K.INFO[a]), "17 activités du « + », sans les maths");
  const cb = D.config({lecture: {etapes: {steps: {AIORLS: {items: [
    {id: "eb01", act: "syll", kind: "must", every: 1, q: 4, need: 2, seuil: 80, c: {}},
    {id: "ec01", act: "cap", kind: "must", every: 1, q: 5, need: 1, seuil: 80, c: {n: 3}},
    {id: "eb02", act: "ductus", kind: "must", every: 1, q: 4, need: 3, seuil: 80, c: {}},
    {id: "eb03", act: "trouve", kind: "must", every: 1, q: 4, need: 1, seuil: 80, c: {from: 10}, off: true},
    {id: "er01", act: "ductus", kind: "rev", every: 1, after: 2, q: 4, need: 1, seuil: 80, c: {}}]}}}}});
  A.deepEqual(D.etapeInserts(cb, "Zoé"), [{id: "eb01", act: "syll", at: "g1", after: "", rep: 0, n: 2}, {id: "eb02", act: "ductus", at: "g1", after: "cap", rep: 0, mode: "etape"}]);
  const P = D.etapeAll(cb, "Zoé")[0]; A.deepEqual(P.items.map(x => x.item.id), ["ec01"], "seule l’activité de lettres est un palier du parcours");
  A.equal(K.listClean ? K.listClean(D.etapeInserts(cb, "Zoé")).length : 2, 2);
  const R = K.route(D.path(cb, "Zoé", null, null), D.lecState(null), D.etapeInserts(cb, "Zoé"), {carte: {}}, {}, {units: {syll: [{k: "a", name: "a", done: false}]}, why: {}});
  const ins = R.seq.filter(x => x.t === "ins"); A.deepEqual(ins.map(x => x.gid + ":" + x.ins.act), ["g1:syll", "g1:ductus"], "posée dans le groupe 1 seulement, pas dans les autres étapes");
  /* une étape réglée : sa liste fait foi (les activités habituelles n’y sont pas ajoutées une deuxième fois) ; les autres étapes gardent les leurs */
  const full = D.etapeList(cb, "Zoé", K.listClean(K.DEFAULT));
  A.deepEqual(full.filter(x => /^d\d/.test(x.id)).map(x => x.not.join()), ["g1", "g1", "g1", "g1", "g1"]); A.deepEqual(full.filter(x => !/^d\d/.test(x.id)).map(x => x.id), ["eb01", "eb02"], "désactivée ou révision : jamais une insertion du parcours");
  const U = n => { const l = []; for (let i = 0; i < n; i++) l.push({k: "u" + i, name: "u" + i, done: false}); return l; };
  const R2 = K.route(D.path(cb, "Zoé", null, null), D.lecState(null), full, {carte: {}}, {}, {units: {syll: U(8), phonogs: U(8)}, why: {}});
  const by = {}; R2.seq.filter(x => x.t === "ins").forEach(x => { (by[x.gid] = by[x.gid] || []).push(x.ins.id); });
  A.deepEqual(by.g1, ["eb01", "eb02"], "groupe réglé : seulement sa liste"); A.ok(by.prenom && by.prenom.indexOf("d1") >= 0 && by.g2 && by.g2.indexOf("d1") >= 0, "groupes au parcours habituel : leurs activités habituelles");
  /* désactiver puis réactiver : mêmes identités, mêmes réglages */
  const offp = E.planClean({items: [{id: "ec01", act: "cap", kind: "must", every: 2, q: 7, need: 3, seuil: 90, c: {n: 5}, off: true}, {id: "ec02", act: "script", kind: "must", every: 1, q: 8, need: 1, seuil: 80, c: {n: 2}}]}, D.ETAPE);
  A.equal(offp.items[0].off, true); A.deepEqual([offp.items[0].every, offp.items[0].q, offp.items[0].need, offp.items[0].seuil, offp.items[0].c.n], [2, 7, 3, 90, 5]);
  A.deepEqual(D.etapeAll(D.config({lecture: {etapes: {steps: {AIORLS: offp}}}}), "Zoé")[0].items.map(x => x.item.id), ["ec02"], "désactivée : pas un palier du parcours");
  ok("parcours habituel lisible comme sa vraie liste (24 paliers au plus) ; banque : 17 activités, posées dans l’étape choisie seulement ; étape réglée = sa liste fait foi ; désactiver garde les réglages");
}

(async () => {
  const srv = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")], {stdio: "ignore"});   /* journal du serveur ignoré : non lu, il finirait par bloquer le serveur */
  await sleep(800);
  const b = await chromium.launch(process.env.CHROMIUM ? {executablePath: process.env.CHROMIUM} : {});
  try {
    /* ================= 2. ENSEIGNANT ================= */
    async function teacher(w, h, keep, o) {
      o = o || {};
      const ctx = await b.newContext({viewport: {width: w, height: h}, reducedMotion: "reduce"});
      await ctx.route("**/*", r => r.request().url().startsWith(base) ? r.continue() : r.abort());
      await ctx.addInitScript(a => { if (window.top !== window) return; if (a.def) window.__gsDefaut = true; window.__carteFixture = window.__carteFixture || {gs: ["p4"]}; try { localStorage.setItem("sb-test-auth-token", JSON.stringify({access_token: "x"})); if (a.k && !sessionStorage.getItem("fake-zoo-settings")) sessionStorage.setItem("fake-zoo-settings", a.k); } catch (e) {} }, {k: keep || "", def: !!o.def});
      const p = await ctx.newPage(); p.setDefaultTimeout(10000); p.errors = []; p.on("pageerror", e => p.errors.push(e.message));
      p.phone = w < 700;
      p.open = async () => { await p.goto(base + "enseignants-test.html?teacher=1&pedago=1&gs=1"); await p.locator('.teacher-nav [data-tab="pedagogie"]').waitFor({state: "visible"}); await sleep(500); };
      p.gsTab = async () => {
        await p.locator('.teacher-nav [data-tab="reglages"]').click(); await p.locator("#pedaCatalogue .cat-tile").first().waitFor();
        await p.locator("#pedaCatalogue [data-cat-module=lettres]").click(); await sleep(250);
      };
      p.closeSheet = async () => { const s = p.locator("dialog.cat-step-sheet[open]"); if (await s.count()) { await s.locator("button", {hasText: "Fermer"}).first().click(); await sleep(150); } };
      p.pick = async name => { await p.closeSheet(); await p.locator("#pedaCatalogue .cat-step", {hasText: name}).first().click(); await sleep(250); const d=p.locator("details:has([data-cat-etape])").locator("visible=true").first(); if(await d.count() && await d.getAttribute("open") === null) await d.locator("summary").click(); };
      p.names = () => p.locator("#pedaCatalogue .cat-step").evaluateAll(l => l.map(x => x.textContent.replace(/^\d+/, "").replace("→", "").trim()));
      p.box = () => p.locator("[data-cat-etape]").locator("visible=true").first();
      p.rows = () => p.box().locator("[data-cat-etape-row]").evaluateAll(l => l.map(x => x.dataset.catEtapeRow + "|" + x.dataset.sum));
      p.acts = () => p.box().locator("[data-cat-etape-row]").evaluateAll(l => l.map(x => x.dataset.catEtapeRow + (x.dataset.off === "1" ? ":off" : "")));
      p.row = i => p.box().locator('[data-cat-etape-pos="' + i + '"]');
      p.pos = async act => (await p.acts()).map(x => x.split(":")[0]).indexOf(act);
      p.rtool = async (i, k) => { await p.row(i).locator('[data-cat-etape-tool="' + k + '"]').click(); await sleep(200); };
      p.gear = async i => { await p.row(i).locator('[data-cat-etape-tool="gear"]').click(); await p.locator("dialog.et-dialog[open]").waitFor(); };
      p.total = () => p.box().locator("[data-cat-etape-total]").evaluate(e => [Number(e.dataset.q), JSON.parse(e.dataset.units), 0, e.textContent]);
      p.mins = () => p.box().locator("[data-cat-etape-row]").evaluateAll(l => l.map(x => x.dataset.min));
      p.min = () => p.locator("[data-et-min]").evaluate(e => [e.dataset.n, e.dataset.unit, e.textContent]);
      p.save = async () => { await p.locator("[data-et-save]").click(); await p.locator("dialog.et-dialog").waitFor({state: "detached"}); await sleep(150); };
      p.cancel = async () => { await p.locator("[data-et-cancel2]").click(); if (await p.locator("dialog.et-dialog").count()) await p.locator("[data-et-cancel2]").click(); await p.locator("dialog.et-dialog").waitFor({state: "detached"}); };
      p.add = async act => { await p.box().locator("[data-cat-etape-add]").click(); await p.locator("dialog.et-dialog[open]").waitFor(); if (act) { await p.locator('[data-et-pick="' + act + '"]').click(); await p.locator("dialog.et-dialog").waitFor({state: "detached"}); await sleep(200); } };
      p.gs = () => p.evaluate(() => JSON.parse(JSON.stringify((window.__auth.zooSettings.settings.gs || {}))));
      p.items = async key => ((await p.gs()).lecture.etapes.steps[key] || {items: []}).items;
      p.snap = () => p.evaluate(() => JSON.stringify(window.__auth.zooSettings));
      p.cur = () => p.evaluate(() => { const c = document.querySelector("#pedaCatalogue .cat-step[aria-current=true]"); return c ? c.textContent : ""; });
      p.tool = async (key, t) => { await p.locator('#pedaCatalogue [data-cat-gs-tool="' + t + '"][data-cat-gs-key="' + key + '"]').click(); await sleep(350); };
      p.msg = () => p.box().locator("[data-cat-etape-msg]").innerText();
      await p.open();
      return p;
    }
    const bare = l => l.map(x => { const o = JSON.parse(JSON.stringify(x)); delete o.id; return o; });
    /* réglages déjà enregistrés par l’enseignant avant ce lot : ordre à lui, questions à lui, une étape réglée avec révisions */
    const REV = {items: [
      {id: "ep01", act: "cap", kind: "must", every: 1, q: 8, need: 2, seuil: 80, c: {n: 2}},
      {id: "ep02", act: "cap", kind: "must", every: 2, q: 8, need: 2, seuil: 80, c: {n: 3, plus: {m: "add", n: 3}}},
      {id: "ep03", act: "script", kind: "rev", every: 2, q: 6, need: 1, seuil: 80, after: 1, c: {n: 2}},
      {id: "ep04", act: "curs", kind: "rev", every: 3, q: 6, need: 1, seuil: 90, after: 2, c: {n: 2}}]};
    const START = JSON.stringify({settings: {gs: {lecture: {groups: ["EUMTFB", "AIORLS", "PNCVJZ", "DGQKHYXW"], cap: {questions: 6, series: 1, seuil: 70, props: [3]}, etapes: {steps: {prenom: REV}}}}}});
    const MOVED = JSON.parse(START).settings.gs; MOVED.lecture.groups = ["AIORLS", "EUMTFB", "DGQKHYXW", "PNCVJZ"];   /* l’ordre des groupes au moment du premier réglage */
    const LEG = bare(D.etapeLegacy(D.config(MOVED), "AIORLS", "Léa").items.filter(x => !D.ETAPE.bank[x.act]));
    let p = await teacher(1280, 900, START);
    await p.gsTab();
    A.deepEqual((await p.names()).slice(1, 6), ["Les lettres du prénom", "Groupe 1 · E U M T F B", "Groupe 2 · A I O R L S", "Groupe 3 · P N C V J Z", "Groupe 4 · D G Q K H Y X W"]);
    A.match((await p.names())[6], /Réviser à la fin de chaque groupe/); A.match((await p.names())[7], /Évaluer/);
    await p.pick("Groupe 2");
    A.equal(await p.box().getAttribute("data-cat-etape"), "AIORLS"); A.equal(await p.box().getAttribute("data-cat-etape-state"), "legacy");
    let rows = await p.rows();
    A.equal(rows[0], "cap|3|6|70 % (5 sur 6)|1", "capitales : les réglages de l’enseignant (3 choix, 6 questions, 70 %, 1 série)");
    A.deepEqual(await p.acts(), ["cap", "capscript", "script", "scriptcurs", "curs", "ordre"]);
    A.equal(await p.row(0).locator("strong").innerText(), "Je connais le nom des lettres capitales");
    A.equal(await p.box().locator('[data-cat-etape-row] [data-cat-etape-tool]').count(), 24, "chaque ligne : ↑ ↓, interrupteur, roue crantée");
    A.equal(await p.box().locator("[data-cat-etape-row] [data-cat-etape-try]").count(), 6, "chaque activité de lettres : « ▶ Essayer »");
    A.match(await p.row(0).locator("[data-cat-etape-load]").innerText(), /^6 questions minimum · Lettres du groupe$/, "sous le titre : la charge réelle puis la source");
    A.ok(!/Exercices? à ce passage|Contenu/.test(await p.box().locator(".cat-etape-rows").innerText()), "plus de résumés « Exercice à ce passage » ni « Contenu » dans la liste");
    A.equal(await p.locator("[data-cat-etape-edit]").count(), 0, "plus de gros bloc « Régler cette étape »");
    A.ok(!/prochaine version/i.test(await p.locator("#pedaCatalogue").innerText()), "plus d’encadré « prévues dans une prochaine version »");
    A.ok(await p.box().evaluate(e => { const l = e.querySelector(".cat-etape-rows"), a = e.querySelector("[data-cat-etape-add]"); return !!(l.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_FOLLOWING); }), "« + Ajouter une activité » en bas de la liste");
    A.equal((await p.box().locator("[data-cat-etape-add]").innerText()).trim(), "+ Ajouter une activité");
    let T = await p.total(); A.match(T[3], /Minimum avant le groupe suivant : 178 questions\./); A.equal(T[0], (await p.mins()).reduce((s, x) => s + Number(x), 0), "total = somme des activités obligatoires");
    A.equal(await p.locator("#pedaCatalogue .cat-acts, #pedaCatalogue [data-cat-activity]").locator("visible=true").count(), 0, "plus de liste d’activités générique à côté de celles de l’étape");
    A.ok(!/minute|durée/i.test(await p.box().innerText()), "aucune estimation de durée");
    await shot(p, "pc-1-liste-du-groupe", {fullPage: true});
    ok("Catalogue › À partir de la GS : à gauche les groupes dans l’ordre de l’enseignant ; à droite UNE liste d’activités avec ↑ ↓, interrupteur et roue crantée, total minimum en haut, « + Ajouter une activité » en bas");

    /* ----- monter / descendre un groupe : l’étape choisie reste choisie, rien d’autre ne s’ouvre ----- */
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
    ok("groupes ↑ ↓ : l’ordre change et s’enregistre, l’étape choisie reste la même, aucun panneau ne s’ouvre, numéros des groupes gardés");

    /* ----- la roue crantée : l’exemple des 20 questions ----- */
    await p.gear(0);
    A.equal(await p.locator("dialog.et-dialog").getAttribute("data-et-edit"), "cap");
    A.match(await p.locator("[data-et-scope]").innerText(), /ne changent que cette activité, dans ce groupe/);
    A.equal(await p.locator("[data-et-save]").isDisabled(), true, "ouvrir n’enregistre rien");
    for (const lab of ["Fréquence de passage", "Choix proposés", "Questions par série", "Seuil de réussite (%)", "Séries réussies d’affilée"]) A.ok((await p.locator("dialog.et-dialog .et-sec").first().innerText()).indexOf(lab) >= 0, "réglage « " + lab + " »");
    A.deepEqual(await p.locator('[data-et-level][aria-pressed="true"]').evaluateAll(l => l.map(x => x.dataset.etLevel)), ["3"]);
    await p.locator('[data-et-level="4"]').click();
    await p.locator('[data-et="q-"]').click();
    await p.locator('[data-et="need+"]').click();
    let M = await p.min(); A.equal(M[0], "20"); A.equal(M[1], "q"); A.match(M[2], /^20 questions minimum pour terminer cette activité\./); A.match(M[2], /5 questions par série × 2 séries réussies × 2 paliers/);
    A.equal(await p.locator('[data-et="eq"]').first().innerText(), "soit 4 sur 5");
    await p.locator('[data-et="need+"]').click(); A.equal((await p.min())[0], "30", "l’encadré se recalcule tout de suite"); await p.locator('[data-et="need-"]').click(); A.equal((await p.min())[0], "20");
    A.equal(await p.locator('[data-et="rev"]').isChecked(), false); A.equal(await p.locator("[data-et-revsum]").getAttribute("data-on"), "0");
    await shot(p, "pc-2-roue-crantee-20-questions");
    await p.save();
    A.match(await p.cur(), /A I O R L S/); A.equal(await p.box().getAttribute("data-cat-etape-state"), "saved");
    rows = await p.rows();
    A.equal(rows[0], "cap|3 puis 4|5|70 % (4 sur 5)|2"); A.equal((await p.mins())[0], "20"); A.match(await p.row(0).locator("[data-cat-etape-min]").innerText(), /^20 questions minimum/);
    A.deepEqual(await p.acts(), ["cap", "capscript", "script", "scriptcurs", "curs", "ordre"], "régler une ligne garde les autres");
    T = await p.total(); A.equal(T[0], 178 - 6 + 20);
    gs = await p.gs();
    A.deepEqual(Object.keys(gs.lecture.etapes.steps).sort(), ["AIORLS", "prenom"]); A.deepEqual(gs.lecture.etapes.steps.prenom, REV, "le réglage d’une autre étape n’est pas touché");
    let IT = gs.lecture.etapes.steps.AIORLS.items;
    A.deepEqual(IT.slice(0, 2).map(x => [x.act, x.kind, x.c.n, x.q, x.seuil, x.need].join(":")), ["cap:must:3:5:70:2", "cap:must:4:5:70:2"]);
    A.deepEqual(bare(IT.slice(2)), LEG.slice(1), "les autres activités du groupe : exactement celles du parcours habituel");
    A.equal(new Set(IT.map(x => x.id)).size, IT.length);
    A.deepEqual([gs.lecture.cap.questions, gs.lecture.cap.series, gs.lecture.cap.seuil], [6, 1, 70], "les réglages habituels des autres groupes ne changent pas");
    const EX = await p.snap();
    await p.pick("Groupe 2");
    A.equal(await p.box().getAttribute("data-cat-etape"), "EUMTFB"); A.equal(await p.box().getAttribute("data-cat-etape-state"), "legacy");
    rows = await p.rows(); A.equal(rows.length, 6); A.equal(rows[0], "cap|3|6|70 % (5 sur 6)|1", "« Lettres capitales » du groupe 2 : inchangée");
    ok("roue crantée : fréquence, choix, questions, seuil, séries ; « 20 questions minimum pour terminer cette activité » (5 questions × 2 séries × 2 paliers) recalculé tout de suite ; seule cette ligne de ce groupe change");

    /* ----- indépendance : « Capitales et minuscules » du groupe 2 ne touche ni le groupe 1 ni les autres activités du groupe 2 ----- */
    const G1_BEFORE = await p.items("AIORLS");
    await p.gear(1); A.equal(await p.locator("dialog.et-dialog").getAttribute("data-et-edit"), "capscript");
    await p.locator('[data-et="q+"]').click(); await p.locator('[data-et="q+"]').click(); await p.save();
    rows = await p.rows();
    A.equal(rows[1], "capscript|2 puis 4|12|80 % (10 sur 12)|2"); A.equal(rows[0], "cap|3|6|70 % (5 sur 6)|1"); A.equal(rows[2], "script|2 puis 4|10|80 % (8 sur 10)|2", "les autres activités du groupe 2 : inchangées");
    A.deepEqual(await p.items("AIORLS"), G1_BEFORE, "groupe 1 : rien n’a changé");
    await p.pick("Groupe 1"); A.equal((await p.rows())[1], "capscript|2 puis 4|10|80 % (8 sur 10)|2");
    ok("indépendance : régler « Capitales et minuscules » dans un groupe ne change ni l’autre groupe ni les autres activités du même groupe");

    /* ----- ↑ ↓ des activités, interrupteur ----- */
    for (let i = 4; i > 0; i--) await p.rtool(i, "up");
    A.deepEqual(await p.acts(), ["curs", "cap", "capscript", "script", "scriptcurs", "ordre"]);
    A.equal(await p.locator("dialog[open]").count(), 0); A.match(await p.msg(), /Ordre enregistré/);
    A.deepEqual((await p.items("AIORLS")).map(x => x.act).filter((a, i, l) => l.indexOf(a) === i), ["curs", "cap", "capscript", "script", "scriptcurs", "ordre"]);
    A.equal(await p.row(0).locator('[data-cat-etape-tool="up"]').isDisabled(), true); A.equal(await p.row(5).locator('[data-cat-etape-tool="down"]').isDisabled(), true);
    const ON = await p.items("AIORLS"), T_ON = (await p.total())[0];
    A.equal(await p.row(3).locator('[data-cat-etape-tool="toggle"]').getAttribute("aria-checked"), "true");
    await p.rtool(3, "toggle");
    A.deepEqual(await p.acts(), ["curs", "cap", "capscript", "script:off", "scriptcurs", "ordre"], "désactivée : elle reste dans la liste, à sa place");
    A.equal(await p.row(3).locator('[data-cat-etape-tool="toggle"]').getAttribute("aria-checked"), "false"); A.equal(await p.row(3).locator("[data-cat-etape-off]").innerText(), "Désactivée");
    A.equal((await p.total())[0], T_ON - 40, "désactivée : elle ne compte plus dans le minimum du groupe");
    let OFF = await p.items("AIORLS");
    A.deepEqual(OFF.map(x => { const o = Object.assign({}, x); delete o.off; return o; }), ON, "désactiver garde tous les réglages"); A.deepEqual(OFF.filter(x => x.off).map(x => x.act), ["script", "script"]);
    await p.open(); await p.gsTab(); await p.pick("Groupe 1");
    A.deepEqual(await p.acts(), ["curs", "cap", "capscript", "script:off", "scriptcurs", "ordre"], "ordre et désactivation gardés après rechargement");
    const ORD = await p.snap();
    await p.rtool(3, "toggle");
    A.deepEqual(await p.items("AIORLS"), ON, "réactiver : mêmes identités, mêmes réglages"); A.equal((await p.total())[0], T_ON);
    /* la dernière activité de lettres active ne se désactive pas */
    await p.pick("prénom");
    A.deepEqual(await p.box().locator("[data-cat-etape-row]").evaluateAll(l => l.map(x => x.dataset.catEtapeRow + ":" + x.dataset.rev)), ["cap:0", "cap:0", "script:only", "curs:only"]);
    await p.rtool(0, "toggle"); A.equal((await p.items("prenom"))[0].off, true);
    await p.rtool(1, "toggle");
    A.match(await p.msg(), /au moins une activité de lettres active/); A.equal(await p.row(1).locator('[data-cat-etape-tool="toggle"]').getAttribute("aria-checked"), "true"); A.ok(!(await p.items("prenom"))[1].off);
    await p.rtool(0, "toggle"); A.deepEqual((await p.gs()).lecture.etapes.steps.prenom, REV);
    A.deepEqual(p.errors, []);
    ok("activités ↑ ↓ : l’ordre s’enregistre tout de suite ; interrupteur : l’activité désactivée garde sa place et ses réglages, ne compte plus, se réactive à l’identique ; la dernière activité de lettres ne se désactive pas");

    /* ----- « Revoir plus tard » sur la même ligne ----- */
    await p.pick("Groupe 1");
    const T_REV = (await p.total())[0], N_REV = (await p.items("AIORLS")).length;
    await p.gear(0); A.equal(await p.locator("dialog.et-dialog").getAttribute("data-et-edit"), "curs");
    A.equal(await p.locator("[data-et-revmore]").count(), 0);
    await p.locator('[data-et="rev"]').check();
    A.equal(await p.locator("[data-et-revsum]").innerText(), "À faire dans ce groupe, puis à revoir dans 2 séances.");
    A.equal(await p.locator("[data-et-revmore]").evaluate(e => e.open), false, "délai, rythme et « Seulement en révision » : rangés, sans encombrer");
    A.equal(await p.locator('[data-et-revmore] [data-et="after"], [data-et-revmore] [data-et="revevery"], [data-et-revmore] [data-et="only"]').count(), 3);
    await p.locator("[data-et-revmore] > summary").click();
    await p.locator('[data-et="after"]').selectOption("3");
    A.equal(await p.locator("[data-et-revsum]").innerText(), "À faire dans ce groupe, puis à revoir dans 3 séances.");
    A.match(await p.locator("[data-et-revmore]").innerText(), /reprend les lettres de ce groupe/);
    await shot(p, "pc-3-revoir-plus-tard");
    await p.save();
    A.equal((await p.acts()).length, 6, "la révision n’ajoute pas une deuxième ligne"); A.equal(await p.row(0).getAttribute("data-rev"), "1");
    A.match(await p.row(0).locator("[data-cat-etape-rev]").innerText(), /À faire dans ce groupe, puis à revoir dans 3 séances/);
    IT = await p.items("AIORLS"); A.equal(IT.length, N_REV + 1);
    A.deepEqual(IT.slice(0, 3).map(x => x.act + ":" + x.kind + ":" + (x.after || 0)), ["curs:must:0", "curs:must:0", "curs:rev:3"]);
    A.equal((await p.total())[0], T_REV, "une révision ne compte pas dans le minimum du groupe");
    /* seulement en révision */
    const sc = await p.pos("scriptcurs");
    await p.gear(sc); await p.locator('[data-et="rev"]').check(); await p.locator("[data-et-revmore] > summary").click(); await p.locator('[data-et="only"]').check();
    A.match((await p.min())[2], /seulement en révision/); A.match(await p.locator("[data-et-revsum]").innerText(), /^Seulement en révision : 2 séances après ce groupe/);
    await p.save();
    A.equal(await p.row(sc).getAttribute("data-rev"), "only"); A.equal((await p.total())[0], T_REV - 40);
    IT = await p.items("AIORLS"); A.deepEqual(IT.filter(x => x.act === "scriptcurs").map(x => x.kind), ["rev"]);
    /* décocher : la révision part, l’activité reste */
    await p.gear(0); await p.locator('[data-et="rev"]').uncheck(); A.match(await p.locator("[data-et-revsum]").innerText(), /Pas de révision programmée/); await p.save();
    A.equal(await p.row(0).getAttribute("data-rev"), "0"); A.deepEqual((await p.items("AIORLS")).filter(x => x.act === "curs").map(x => x.kind), ["must", "must"]);
    /* réglages avancés et révisions déjà enregistrés : gardés tels quels */
    await p.pick("prénom");
    A.match(await p.row(1).locator("[data-cat-etape-adv]").innerText(), /une séance sur 2/); A.match(await p.row(1).locator("[data-cat-etape-src]").innerText(), /\+ 3 autres lettres/);
    await p.gear(0); await p.locator('[data-et="q+"]').click(); await p.save();
    const want = JSON.parse(JSON.stringify(REV)); want.items[0].q = 9;
    A.deepEqual((await p.gs()).lecture.etapes.steps.prenom, want, "une seule valeur changée : fréquence, lettres cibles et révisions gardées telles quelles");
    A.deepEqual(p.errors, []);
    ok("« Revoir plus tard » : sur la même ligne, résumé « À faire dans ce groupe, puis à revoir dans 2 séances », délai / rythme / « Seulement en révision » rangés ; la révision ne compte pas dans le minimum");

    /* ----- retirer / remettre un groupe, puis recharger ----- */
    await p.pick("Groupe 1");
    await p.tool("EUMTFB", "retire");
    A.deepEqual((await p.names()).slice(2, 5), ["Groupe 1 · A I O R L S", "Groupe 2 · D G Q K H Y X W", "Groupe 3 · P N C V J Z"]);
    A.ok(!(await p.names()).some(x => /Dernières lettres|E U M T F B/.test(x)), "retiré : ni dans la liste, ni en groupe de fin");
    A.match(await p.locator("[data-cat-gs-retired]").innerText(), /E U M T F B/); A.match(await p.cur(), /A I O R L S/);
    await p.open(); await p.gsTab();
    A.ok(!(await p.names()).some(x => /E U M T F B/.test(x)), "toujours retiré après rechargement"); A.equal(await p.locator("[data-cat-gs-restore]").count(), 1);
    gs = await p.gs(); A.deepEqual(gs.lecture.retired, ["EUMTFB"]); A.deepEqual(gs.lecture.groups, ["AIORLS", "DGQKHYXW", "PNCVJZ"]);
    const RETIRED = await p.snap();
    await p.locator('[data-cat-gs-restore="EUMTFB"]').click(); await sleep(350);
    A.equal((await p.names())[5], "Groupe 4 · E U M T F B"); A.equal(await p.locator("[data-cat-gs-retired]").count(), 0);
    gs = await p.gs(); A.equal(gs.lecture.ids.EUMTFB, 1, "remis avec son numéro : ses anciennes réussites sont les siennes"); A.deepEqual(gs.lecture.retired, []);
    A.equal(gs.lecture.etapes.steps.EUMTFB.items.filter(x => x.act === "capscript")[0].q, 12, "remis avec sa liste réglée");
    ok("groupe ✕ : il passe dans « Étapes retirées » sans rien supprimer, y reste après rechargement, ne revient pas en fin de parcours ; « Remettre » le rend avec son identité et sa liste");

    /* ----- saisie des lettres ----- */
    await p.pick("Groupe 1");
    const ROWS1 = await p.rows();
    await p.box().locator("[data-cat-gs-edit]").click();
    const inp = p.box().locator("[data-cat-gs-input]"), chk = p.box().locator("[data-cat-gs-check]"), okb = p.box().locator("[data-cat-gs-ok]");
    A.equal((await inp.inputValue()).replace(/\s/g, ""), "AIORLS");
    await inp.fill("A I O R L S E");
    A.equal(await chk.getAttribute("data-state"), "err"); A.match(await chk.innerText(), /E est déjà dans le Groupe 4 \(E U M T F B\)/); A.equal(await okb.isDisabled(), true);
    await inp.fill("A I O R");
    A.equal(await chk.getAttribute("data-state"), "ok"); A.equal(await chk.getAttribute("data-plan"), "1"); A.match(await chk.innerText(), /réglage/i);
    await okb.click(); await sleep(400);
    A.match(await p.cur(), /Groupe 1 · A I O R/); A.equal(await p.box().getAttribute("data-cat-etape"), "AIOR");
    gs = await p.gs();
    A.equal(gs.lecture.groups[0], "AIOR"); A.equal(gs.lecture.ids.AIOR, 5); A.ok(gs.lecture.etapes.steps.AIOR && gs.lecture.etapes.steps.AIORLS);
    const oldIds = gs.lecture.etapes.steps.AIORLS.items.map(x => x.id); A.ok(gs.lecture.etapes.steps.AIOR.items.every(x => oldIds.indexOf(x.id) < 0), "recopie du réglage avec de nouvelles identités");
    A.deepEqual((await p.rows()).map(x => x.split("|")[0]), ROWS1.map(x => x.split("|")[0]), "la liste du groupe est recopiée pour les nouvelles lettres");
    A.ok((await p.names()).some(x => /Dernières lettres|L S/.test(x)), "L et S, sans groupe, sont vues à la fin");
    await p.locator("[data-cat-gs-new]").click();
    const f = p.locator("[data-cat-gs-form]").locator("visible=true").first();
    await f.locator("[data-cat-gs-input]").fill("l s"); A.equal(await f.locator("[data-cat-gs-check]").getAttribute("data-state"), "ok");
    await f.locator("[data-cat-gs-ok]").click(); await sleep(400);
    gs = await p.gs(); A.equal(gs.lecture.groups[gs.lecture.groups.length - 1], "LS"); A.equal(gs.lecture.ids.LS, 6);
    A.ok((await p.names()).some(x => /Groupe 5 · L S/.test(x)));
    A.deepEqual(p.errors, []);
    const EDITED = await p.snap();
    ok("lettres : groupe modifié (A I O R) et groupe créé (L S) depuis le Catalogue ; lettre déjà prise refusée en nommant son groupe ; avertissement quand le groupe avait une liste réglée");

    /* ----- « + Ajouter une activité » : la banque de français ----- */
    await p.pick("prénom");
    await p.add();
    const picks = await p.locator("[data-et-pick]").evaluateAll(l => l.map(x => [x.dataset.etGroup, x.dataset.etPick]));
    A.deepEqual(picks.filter(x => x[0] === "Activités des lettres").map(x => x[1]), ["cap", "capscript", "script", "scriptcurs", "curs", "ordre"]);
    A.deepEqual(picks.filter(x => x[0] === "Autres activités de français").map(x => x[1]), D.BANK); A.equal(picks.length, 23);
    A.ok(!JSON.stringify(picks).match(/maths|chess|echec/i), "ni maths ni échecs à ajouter");
    const miss = await p.locator("[data-et-missing] li").allTextContents();
    A.ok(miss.length >= 8 && miss.some(x => /Maths/.test(x)) && miss.some(x => /médaille/.test(x)) && miss.every(x => x.length > 30), "activités pas utilisables ici : nommées, avec la raison");
    await shot(p, "pc-4-banque-de-francais");
    await p.locator("dialog.et-dialog [data-et-cancel]").click(); await p.locator("dialog.et-dialog").waitFor({state: "detached"});
    A.equal((await p.acts()).length, 4, "fermer la banque n’ajoute rien");
    const LOADS = {syll: "8 mots à écouter", phonogs: "8 images à écouter", trouve: "6 mots à écouter", trois: "les lettres du prénom à évaluer", debut: "1 série d’images", fin: "1 série d’images", phono: "8 images à écouter", infer: "1 série d’histoires",
      ductus: "les lettres du prénom à tracer", read: "1 lecture d’une minute", write: "1 dictée du son", listen: "1 série d’écoute", compr: "8 mots à relier à leur image", decomp: "2 mots à décomposer", vocab: "6 mots d’imagier", tuiles: "20 bonnes tuiles", lettres: "8 lettres ou sons à retrouver"};
    for (const act of D.BANK) {
      await p.add(act);
      const acts = await p.acts(), i = acts.length - 1;
      A.equal(acts[i], act, act + " : ajoutée à la fin de la liste"); A.equal(await p.row(i).getAttribute("data-kind"), "bank");
      A.ok(REG.gsTitle(act), act + " : un titre dans le registre"); A.equal(await p.row(i).locator("strong").innerText(), REG.gsTitle(act), act + " : le titre du registre, pas un autre nom");
      await p.gear(i);
      A.equal(await p.locator("[data-et-bank]").getAttribute("data-et-bank"), act);
      A.equal(await p.locator('[data-et-level], [data-et="q"], [data-et="seuil"]').count(), 0, act + " : ni « Choix proposés », ni questions, ni seuil (ce sont ceux de l’activité)");
      const serie = !!D.SERIE[act];
      A.equal(await p.locator('[data-et="need"]').count(), act === "ductus" || serie ? 0 : 1, act + " : quantité seulement si elle a un sens");
      A.equal(await p.locator('[data-et="words"], [data-et="good"]').count(), serie ? 2 : 0, act + " : longueur de série et bonnes réponses seulement si le jeu les applique");
      M = await p.min(); A.equal(M[1], act === "ductus" ? "tr" : "u", act + " : compteur dans son unité");
      A.ok(M[2].indexOf(LOADS[act] + " pour terminer cette activité") === 0, act + " : charge réelle « " + LOADS[act] + " », lu « " + M[2] + " »");
      A.ok(!/question/.test(M[2]), act + " : aucun nombre de questions inventé");
      A.equal(await p.locator('[data-et="rev"]').count(), 1, act + " : « Revoir plus tard » proposé");
      await p.cancel();
    }
    IT = await p.items("prenom"); A.equal(IT.length, 4 + 17); A.deepEqual(IT.slice(4).map(x => x.act + ":" + x.kind), D.BANK.map(a => a + ":must"));
    T = await p.total();
    A.deepEqual(T[1], {"mots à écouter": 14, "images à écouter": 16, "séries d’images": 2, "séries d’histoires": 1, "lectures d’une minute": 1, "dictées du son": 1, "séries d’écoute": 1, "mots à relier à leur image": 8, "mots à décomposer": 2, "mots d’imagier": 6, "bonnes tuiles": 20, "lettres ou sons à retrouver": 8}, "chaque activité comptée dans son unité");
    A.match(T[3], /questions · 14 mots à écouter · 16 images à écouter/); A.match(T[3], /les lettres du prénom à évaluer/); A.match(T[3], /les lettres du prénom à tracer/);
    /* quantité, révision et place d’une activité de la banque */
    let si = await p.pos("syll");
    await p.gear(si);
    A.equal(await p.locator('[data-et="words"]').innerText(), "8"); A.equal(await p.locator('[data-et="good"]').innerText(), "7", "par défaut : 8 mots, 7 bonnes réponses");
    for (let k = 0; k < 4; k++) await p.locator('[data-et="words-"]').click();
    A.equal(await p.locator('[data-et="words"]').innerText(), "4"); A.equal(await p.locator('[data-et="good"]').innerText(), "3", "4 mots : la même erreur permise, soit 3 bonnes réponses");
    A.equal(await p.locator('[data-et="words-"]').isDisabled(), true, "pas moins de 4 mots");
    M = await p.min(); A.equal(M[0], "4"); A.match(M[2], /^4 mots à écouter pour terminer cette activité/);
    A.match(await p.locator("[data-et-rule]").innerText(), /Niveau gagné avec 3 bonnes réponses sur 4/);
    await p.locator('[data-et="rev"]').check(); A.equal(await p.locator("[data-et-revsum]").innerText(), "À faire dans ce groupe, puis à revoir dans 2 séances.");
    await p.locator("[data-et-revmore] > summary").click(); A.match(await p.locator("[data-et-revmore]").innerText(), /Ce qui est revu : un exercice de plus de cette activité/);
    await p.save();
    A.equal(await p.row(si).getAttribute("data-rev"), "1"); A.equal((await p.acts()).length, 21); A.equal((await p.total())[1]["mots à écouter"], 10, "le compteur du groupe suit : 4 + 6 mots");
    A.match(await p.row(si).locator("[data-cat-etape-load]").innerText(), /^4 mots à écouter · Progression : propre à l’activité$/);
    IT = await p.items("prenom"); A.deepEqual(IT.filter(x => x.act === "syll").map(x => x.kind + ":" + x.need + ":" + JSON.stringify(x.c)), ['must:1:{"words":4,"good":3}', 'rev:1:{"words":4,"good":3}']);
    A.deepEqual(IT.filter(x => x.act === "trouve")[0].c, {from: 0}, "les autres activités gardent les règles du jeu : rien d’écrit pour elles");
    const di = await p.pos("ductus");
    await p.gear(di); await p.locator('[data-et="rev"]').check(); await p.locator("[data-et-revmore] > summary").click(); A.match(await p.locator("[data-et-revmore]").innerText(), /les lettres du prénom de l’élève, à retracer/); await p.save();
    while (await p.pos("syll") > 0) await p.rtool(await p.pos("syll"), "up");
    A.equal((await p.acts())[0], "syll"); A.equal((await p.items("prenom"))[0].act, "syll");
    await p.rtool(await p.pos("infer"), "toggle"); A.ok((await p.acts()).indexOf("infer:off") >= 0); A.equal((await p.total())[1]["séries d’histoires"], undefined, "désactivée : elle ne compte plus");
    /* 24 paliers au plus par groupe */
    await p.add("capscript");
    A.equal((await p.items("prenom")).length, 24);
    await p.add("scriptcurs");
    A.match(await p.msg(), /24 paliers/); A.equal((await p.items("prenom")).length, 24);
    const BANKED = await p.snap();
    /* le tracé dans un groupe : ses lettres, comptées en lettres à tracer */
    await p.pick("Groupe 4");
    A.equal(await p.box().getAttribute("data-cat-etape"), "EUMTFB");
    await p.add("ductus");
    const dj = await p.pos("ductus");
    A.equal(await p.row(dj).locator("[data-cat-etape-load]").innerText(), "6 lettres à tracer · Lettres du groupe");
    A.equal((await p.total())[1].tr, 6); A.match((await p.total())[3], /6 lettres à tracer/);
    await p.gear(dj); M = await p.min(); A.deepEqual(M.slice(0, 2), ["6", "tr"]); A.match(M[2], /^6 lettres à tracer pour terminer cette activité/); A.equal(await p.locator("[data-et-level]").count(), 0); await p.cancel();
    /* retirer une activité, revenir au parcours habituel */
    await p.gear(dj); await p.locator("[data-et-remove]").click(); await p.locator("[data-et-remove]").click(); await p.locator("dialog.et-dialog").waitFor({state: "detached"}); await sleep(200);
    A.equal(await p.pos("ductus"), -1);
    await p.box().locator("[data-cat-etape-reset]").click(); await p.box().locator("[data-cat-etape-reset]").click(); await sleep(300);
    A.equal(await p.box().getAttribute("data-cat-etape-state"), "legacy"); A.equal((await p.gs()).lecture.etapes.steps.EUMTFB, undefined); A.equal((await p.rows())[1], "capscript|2 puis 4|10|80 % (8 sur 10)|2");
    A.deepEqual(p.errors, []);
    A.equal(await p.locator("#gsPanel, #pedaContenu").locator("visible=true").count(), 0, "l’ancien écran « Lettres de GS » n’a jamais été ouvert");
    ok("« + Ajouter une activité » : 6 activités de lettres et les 17 autres activités de français (ni maths ni échecs), ajoutées une à une dans cette étape ; réglages adaptés à chacune, compteur dans son unité, 24 paliers au plus ; retrait et retour au parcours habituel");
    await p.context().close();

    /* ----- un groupe encore au parcours habituel : sa vraie liste, activités habituelles comprises ----- */
    p = await teacher(1280, 900, START, {def: true});
    await p.gsTab(); await p.pick("Groupe 2");
    A.equal(await p.box().getAttribute("data-cat-etape-state"), "legacy");
    A.deepEqual(await p.acts(), ["syll", "phonogs", "cap", "capscript", "script", "scriptcurs", "curs", "ordre", "trouve", "lettres", "trois"]);
    A.match(await p.row(8).locator("[data-cat-etape-adv]").innerText(), /après l’étape 10 de « J’entends un son dans un mot »/);
    await p.gear(2); await p.locator('[data-et="q+"]').click(); await p.save();
    IT = await p.items("AIORLS");
    A.deepEqual(IT.map(x => x.act).filter((a, i, l) => l.indexOf(a) === i), ["syll", "phonogs", "cap", "capscript", "script", "scriptcurs", "curs", "ordre", "trouve", "lettres", "trois"], "régler une ligne garde toute la liste habituelle");
    A.equal(IT.filter(x => x.act === "cap")[0].q, 7); A.equal(IT.filter(x => x.act === "trouve")[0].c.from, 10); A.equal(IT.filter(x => x.act === "trois")[0].need, 2);
    await p.gear(8); A.equal(await p.locator('[data-et="from"]').inputValue(), "10"); await p.cancel();
    const DEF = await p.snap();
    A.deepEqual(p.errors, []);
    await shot(p, "pc-5-parcours-habituel", {fullPage: true});
    await p.context().close();
    ok("groupe au parcours habituel : la liste montre ses vraies activités (syllabes, J’entends un son dans un mot, lettres, Je trouve le son, évaluation) ; régler une ligne les garde toutes");

    /* ----- téléphone 375 × 667 ----- */
    p = await teacher(375, 667, START);
    await p.gsTab();
    A.ok(await p.evaluate(() => document.documentElement.scrollWidth <= 375), "pas de défilement horizontal");
    A.equal(await p.locator("[data-cat-gs-tool]").first().isVisible(), false, "téléphone : ↑ ↓ ✕ rangés avant « Modifier l’ordre »");
    A.equal(await p.locator('[data-cat-fold="legende"]').evaluate(d => d.open), false, "téléphone : légende repliée");
    await p.locator("[data-cat-order-btn]").click();
    const tb = await p.locator('[data-cat-gs-tool="down"][data-cat-gs-key="EUMTFB"]').boundingBox(); A.ok(tb.width >= 44 && tb.height >= 44, "boutons d’au moins 44 px");
    await p.tool("EUMTFB", "down");
    A.equal(await p.locator("dialog[open]").count(), 0, "↓ n’ouvre pas le volet de l’étape");
    await p.pick("Groupe 2");
    /* téléphone : fenêtre de réglage compacte (nom du groupe seul, explications sous « À savoir », pas de résumé « pas de révision ») */
    await p.gear(0);
    const ed = p.locator("dialog.et-dialog[open]");
    A.equal((await ed.locator("[data-et-scope]").innerText()).trim(), "Groupe 2 · E U M T F B", "en-tête : le nom du groupe seulement");
    A.equal(await ed.locator("[data-et-revsum]").isVisible(), false, "pas de résumé quand aucune révision n’est programmée");
    const tip = ed.locator("[data-et-tip]").first();
    A.equal(await tip.evaluate(d => d.open), false, "explication repliée");
    await tip.locator("summary").click(); A.ok(await tip.locator(".cat-note").isVisible(), "explication dépliée à la demande");
    A.ok(await ed.evaluate(d => { const a = d.querySelector("[data-et-cancel2]").getBoundingClientRect(), b = d.querySelector("[data-et-save]").getBoundingClientRect(); return Math.abs(a.top - b.top) < 2 && a.height >= 44 && b.height >= 44 && b.right <= window.innerWidth; }), "Annuler et Enregistrer sur une ligne, assez grands");
    await p.cancel();
    A.equal(await p.box().getAttribute("data-cat-etape"), "EUMTFB");
    A.ok(await p.evaluate(() => document.documentElement.scrollWidth <= 375), "la liste tient en largeur");
    for (const k of ["up", "down", "gear"]) { const q = await p.row(1).locator('[data-cat-etape-tool="' + k + '"]').boundingBox(); A.ok(q.width >= 44 && q.height >= 44, k + " : 44 px"); }
    const sw = await p.row(1).locator('[data-cat-etape-tool="toggle"]').boundingBox(); A.ok(sw.width >= 44, "interrupteur assez large");
    A.ok(await p.box().evaluate(e => e.scrollWidth <= e.clientWidth + 1));
    await shot(p, "tel-1-liste-du-groupe");
    await p.rtool(1, "down"); A.deepEqual((await p.acts()).slice(0, 3), ["cap", "script", "capscript"]);
    await p.rtool(0, "toggle"); A.equal((await p.acts())[0], "cap:off");
    await p.gear(1);
    const r = await p.locator("dialog.et-dialog").evaluate(e => { const q = e.getBoundingClientRect(); return [Math.round(q.left), Math.round(q.top), Math.round(q.width), Math.round(q.height)]; });
    A.deepEqual(r, [0, 0, 375, 667], "réglages en plein écran"); A.ok(await p.locator("dialog.et-dialog .et-body").evaluate(e => e.scrollWidth <= e.clientWidth + 1 && e.clientHeight >= 250), "le contenu tient en largeur et garde de la place");
    A.equal(await p.locator("[data-et-save]").isVisible(), true);
    await p.locator('[data-et="q+"]').click(); await p.locator('[data-et="rev"]').check();
    await shot(p, "tel-2-roue-crantee");
    await p.save();
    A.equal(await p.box().getAttribute("data-cat-etape"), "EUMTFB"); A.equal(await p.box().isVisible(), true); A.equal(await p.box().getAttribute("data-cat-etape-state"), "saved");
    A.equal((await p.items("EUMTFB")).filter(x => x.act === "script" && x.kind === "must")[0].q, 11); A.equal(await p.row(1).getAttribute("data-rev"), "1");
    await p.add();
    A.ok(await p.locator("dialog.et-dialog .et-body").evaluate(e => e.scrollWidth <= e.clientWidth + 1)); A.equal(await p.locator("[data-et-pick]").count(), 23);
    await shot(p, "tel-3-banque");
    await p.locator('[data-et-pick="ductus"]').click(); await p.locator("dialog.et-dialog").waitFor({state: "detached"}); await sleep(200);
    A.equal((await p.acts()).pop(), "ductus"); A.ok(await p.evaluate(() => document.documentElement.scrollWidth <= 375));
    A.deepEqual(p.errors, []);
    ok("téléphone 375 × 667 : liste lisible sans défilement horizontal, ↑ ↓ ⚙ de 44 px, réglages et banque en plein écran, tout ramène au même groupe");
    await p.context().close();

    /* ================= 3. ÉLÈVE ================= */
    const ANS = {}; "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").forEach(L => { ANS[L] = 0; });
    const DAY = d => new Date("2026-12-" + d + "T09:00:00");
    async function student(o) {
      const ctx = await b.newContext({viewport: {width: o.w || 1024, height: o.h || 768}, reducedMotion: "reduce"});
      await ctx.route("**/*", r => r.request().url().startsWith(base) ? r.continue() : r.abort());
      const p = await ctx.newPage(); p.setDefaultTimeout(10000); p.errors = []; p.on("pageerror", e => p.errors.push(e.message));
      await p.clock.install({time: DAY("11")});
      const name = o.name || "zoe", sid = "s-" + name, settings = {reward: false, tracks: {[sid]: {lecture: "gs"}}, gs: o.gs};
      await p.addInitScript(a => { window.speechSynthesis = undefined; if (a.def) window.__gsDefaut = true; window.__teacherSettingsFixture = a.settings; window.__progressFixture = a.progress; }, {settings, def: !!o.def, progress: {gs: Object.assign({diagnostic: {done: true, answers: ANS}, rituel: {lecture: 1}}, o.progress || {})}});
      await p.goto(base + "zoo-test.html?gs=1&sanscadeau=1&imagiers=3&eleve=" + name);
      p.sid = sid;
      p.day = async d => { await p.clock.setSystemTime(DAY(d)); await p.evaluate(() => __t.show("home")); await sleep(150); };
      p.now = async () => { await p.evaluate(() => { ZooGS._mine(__t.getSes().sid).diagnostic.check = false; __t.show("home"); }); await sleep(120); return p.evaluate(() => { const sid = __t.getSes().sid, N = ZooGS._now(sid), G = ZooGS._mine(sid), it = N.i >= 0 ? N.items[N.i] : null, order = [];
        N.items.forEach(x => { const k = x.step.groupId; if (order.indexOf(k) < 0) order.push(k); });
        return JSON.parse(JSON.stringify({t: N.t, order, ins: N.now && N.now.ins ? {act: N.now.ins.ins.act, key: N.now.ins.s.key, letters: N.now.ins.s.letters || null, need: N.now.ins.s.need} : null,
          rev: N.rev ? {id: N.rev.item.id, act: N.rev.item.act, step: N.rev.P.key, bank: N.rev.bank ? {act: N.rev.bank.act, key: N.rev.bank.key, letters: N.rev.bank.letters || null, unit: N.rev.bank.unit || null, focus: N.rev.bank.focus || null} : null} : null,
          cur: it ? {gid: it.step.groupId, comp: it.comp, key: it.step.key, tg: it.step.targets.join(""), n: it.step.n, q: it.step.q, id: it.step.plan ? it.step.plan.id : null} : null,
          carte: G.carte || {}, et: G.etapes, val: G.lecture, btn: (document.querySelector(".home-hero .go-next") || {}).innerText || "", home: (document.querySelector(".home-hero") || {}).innerText || ""})); }); };
      p.view = () => p.evaluate(() => [].slice.call(document.querySelectorAll("[id^=v-]")).filter(x => !x.hidden).map(x => x.id).join(","));
      p.serie = async good => {
        await p.evaluate(() => { ZooGS._mine(__t.getSes().sid).diagnostic.check = false; __t.show("home"); });
        await p.locator(".home-hero .go-next").click(); await p.waitForFunction(() => ZooGS._run() && ZooGS._run().qs);
        const R = await p.evaluate(g => { const R = ZooGS._run(), o = {comp: R.comp, key: R.step.key, q: R.qs.length, opts: R.qs.map(x => x.opts.length), asked: R.qs.map(x => x.t).join("")}; R.good = g ? R.qs.length : 0; R.answers = R.qs.map(x => g ? x.t : "?"); ZooGS._end(); return o; }, good);
        await sleep(120); return R;
      };
      /* ouvre l’activité proposée (vrai bouton), vérifie le vrai écran, puis la termine par le point d’arrivée commun des moteurs */
      p.play = async (act, key, view, good) => {
        await p.evaluate(() => { ZooGS._mine(__t.getSes().sid).diagnostic.check = false; __t.show("home"); });
        await p.locator(".home-hero .go-next").click(); await sleep(600);
        const v = await p.view();
        await p.evaluate(a => { const sid = __t.getSes().sid; if (a.act === "ductus" && a.good) __t.ductusEnd(); else ZooGS.carteEnd(sid, a.act, a.key, a.good); __t.show("home"); }, {act, key, good: good !== false});
        await sleep(150); return v;
      };
      return p;
    }
    const lecOf = s => JSON.parse(s).settings.gs;
    const preDone = g => { const pre = {}; D.etapeAll(D.config(g), "zoe").filter(P => P.key === "prenom")[0].items.forEach(x => { if (x.item.kind === "must") pre[x.item.id] = {sig: x.step.plan.sig, n: 2, ok: 2, ko: 0, last: 1, val: 5}; }); return {etapes: {steps: {prenom: {it: pre}}}}; };

    /* ordre et présence des groupes */
    p = await student({gs: lecOf(RETIRED)});
    let N = await p.now();
    A.deepEqual(N.order, ["prenom", "g2", "g4", "g3"], "l’élève suit l’ordre de l’enseignant ; le groupe retiré n’est pas proposé, même à la fin");
    A.equal(N.cur.gid, "prenom"); A.equal(N.cur.id, "ep01");
    await p.context().close();
    ok("élève : l’ordre et la présence des groupes sont ceux du Catalogue (groupe retiré absent, pas de groupe de fin automatique)");

    /* l’exemple des 20 questions, joué */
    p = await student({gs: lecOf(EX), progress: preDone(lecOf(EX))});
    N = await p.now(); A.equal(N.cur.gid, "g2"); A.equal(N.cur.comp, "cap"); A.equal(N.cur.n, 3); A.equal(N.cur.q, 5); A.ok(/^[AIORLS]+$/.test(N.cur.tg));
    let asked = 0, R;
    for (const n of [3, 3, 4, 4]) { N = await p.now(); A.equal(N.cur.comp, "cap"); A.equal(N.cur.n, n); R = await p.serie(true); A.equal(R.comp, "cap"); A.equal(R.q, 5); A.ok(R.opts.every(x => x === n)); asked += R.q; }
    N = await p.now(); A.equal(asked, 20); A.equal(N.cur.comp, "capscript", "20 questions réussies : l’activité est terminée, la suivante de la liste commence"); A.equal(N.cur.gid, "g2"); A.equal(N.cur.q, 10);
    await p.context().close();
    ok("élève : « 20 questions minimum » se joue comme annoncé (2 paliers × 2 séries × 5 questions), puis l’activité suivante de la liste");

    /* l’ordre de la liste est l’ordre joué ; une activité désactivée n’est pas proposée */
    const gOrd = lecOf(ORD);
    p = await student({gs: gOrd, progress: preDone(gOrd)});
    const seen = [];
    for (let i = 0; i < 40; i++) { N = await p.now(); if (N.t !== "item" || N.cur.gid !== "g2") break; if (seen[seen.length - 1] !== N.cur.comp) seen.push(N.cur.comp); await p.serie(true); }
    A.deepEqual(seen, ["curs", "cap", "capscript", "scriptcurs", "ordre"], "ordre joué = ordre de la liste ; « script » désactivée : jamais proposée");
    N = await p.now(); A.equal(N.cur.gid, "g1", "groupe terminé sans l’activité désactivée : le groupe suivant"); A.equal(N.cur.comp, "cap"); A.equal(N.cur.q, 6, "le groupe suivant a ses propres réglages");
    A.deepEqual(p.errors, []);
    await p.context().close();
    /* réactivée : mêmes identités → ce que l’élève y avait déjà réussi est gardé */
    const idsOf = g => D.etapeAll(D.config(g), "zoe").filter(P => P.key === "AIORLS")[0].items.map(x => x.item.id), gOn = JSON.parse(JSON.stringify(gOrd));
    gOn.lecture.etapes.steps.AIORLS.items.forEach(x => { delete x.off; });
    A.equal(idsOf(gOn).length, idsOf(gOrd).length + 2); A.ok(idsOf(gOrd).every(x => idsOf(gOn).indexOf(x) >= 0));
    ok("élève : l’ordre des activités joué est celui de la liste du groupe ; une activité désactivée n’est pas proposée et ne bloque pas le groupe suivant");

    /* lettres modifiées : le groupe proposé est le nouveau, aucune réussite de l’ancien n’y est attribuée */
    const oldCfg = D.config(lecOf(START)), oldKeys = {cap: {val: {}}};
    D.path(oldCfg, "zoe", null, null).forEach(x => { if (x.comp === "cap" && x.step.groupId !== "prenom") oldKeys.cap.val[x.step.key] = 5; });
    p = await student({gs: lecOf(EDITED), progress: Object.assign({lecture: oldKeys}, preDone(lecOf(EDITED)))});
    N = await p.now();
    A.equal(N.order[1], "g5", "le groupe proposé à l’élève : A I O R (identité nouvelle)"); A.ok(N.order.indexOf("g6") >= 0, "le groupe créé (L S) est proposé");
    A.equal(N.cur.gid, "g5"); A.ok(/^[AIOR]+$/.test(N.cur.tg));
    A.ok(Object.keys(oldKeys.cap.val).indexOf(N.cur.key) < 0, "ses réussites sur A I O R L S ne valident pas A I O R");
    await p.context().close();
    ok("élève : après la saisie des lettres, le groupe A I O R est à travailler ; les réussites de l’ancien groupe ne sont pas reportées");

    /* ----- banque de français : chacune des 17 activités se lance depuis l’étape, puis revient en révision avec le contenu de l’étape d’origine ----- */
    const L3 = [["cap", "ec01"], ["script", "ec02"], ["curs", "ec03"]].map(x => ({id: x[1], act: x[0], kind: "must", every: 1, q: 8, need: 1, seuil: 80, c: {n: 2}}));
    const VIEW = {syll: "v-gs", phonogs: "v-phono", trouve: "v-gs", trois: "v-gs", debut: "v-xact", fin: "v-xact", phono: "v-phono", infer: "v-infer", ductus: "v-ductus", read: "v-lecture", write: "v-dictee", listen: "v-audition", compr: "v-compr", decomp: "v-decomp", vocab: "v-vocabulaire", tuiles: "v-jeu", lettres: "v-gs"};
    const played = [], revised = [];
    for (const act of D.BANK) {
      const late = act === "trois" || act === "lettres", bank = {id: "eb01", act, kind: "must", every: 1, q: 4, need: 1, seuil: 80, c: {}}, rev = {id: "er01", act, kind: "rev", every: 1, after: 1, q: 4, need: 1, seuil: 80, c: {}};
      const gsb = {lecture: {etapes: {steps: {prenom: {items: late ? L3.concat([bank, rev]) : [bank, rev].concat(L3)}}}}};
      if (process.env.SUIVI) console.log("… " + act);
      p = await student({gs: gsb});
      if (late) for (const c of ["cap", "script", "curs"]) { N = await p.now(); A.equal(N.t, "item", act + " : d’abord les lettres"); A.equal(N.cur.comp, c); await p.serie(true); }
      for (let i = 0; i < 40; i++) { N = await p.now(); if (N.t === "ins") break; await sleep(150); }   /* les mots et les sons de certaines activités finissent de se charger */
      A.equal(N.t, "ins", act + " : proposée à sa place dans la liste"); A.equal(N.ins.act, act); A.equal(N.ins.key, "gs:prenom:eb01", act + " : rattachée à cette étape et à cet élément");
      A.ok(N.btn.indexOf(K.INFO[act].name) >= 0, act + " : le bouton de « Ma mission » porte son nom (" + N.btn + " / " + K.INFO[act].name + ")");
      if (act === "ductus") A.deepEqual(N.ins.letters, ["z", "o", "e"], "tracé : par défaut les lettres du groupe où il est ajouté");
      let v = await p.play(act, N.ins.key, VIEW[act], true);
      A.ok(v.split(",").indexOf(VIEW[act]) >= 0, act + " : le vrai écran de l’activité s’ouvre (" + v + ")");
      N = await p.now();
      A.ok(!(N.ins && N.ins.key === "gs:prenom:eb01"), act + " : passage fait, elle n’est plus proposée ici");
      if (!late) for (const c of ["cap", "script", "curs"]) { N = await p.now(); A.equal(N.t, "item"); A.equal(N.cur.gid, "prenom"); A.equal(N.cur.comp, c, act + " : puis les lettres de la même étape"); await p.serie(true); }
      N = await p.now();
      A.ok(N.t === "item" && N.cur.gid === "g1", act + " : étape terminée, le groupe suivant (où rien n’a été ajouté)"); A.equal(N.rev, null, act + " : pas de révision le jour même");
      played.push(act);
      /* séance suivante : la révision programmée sur la même ligne */
      await p.day("12"); for (let i = 0; i < 40; i++) { N = await p.now(); if (N.t === "rev") break; await sleep(150); }
      A.equal(N.t, "rev", act + " : « à revoir » proposée à la séance suivante"); A.equal(N.rev.id, "er01"); A.equal(N.rev.step, "prenom"); A.equal(N.rev.bank.act, act); A.equal(N.rev.bank.key, "gs:prenom:er01");
      A.ok(N.btn.indexOf(K.INFO[act].name) >= 0 && /🔁/.test(N.btn), act + " : bouton de révision à son nom (" + N.btn + ")");
      if (act === "ductus") A.deepEqual(N.rev.bank.letters, ["z", "o", "e"], "tracé : la révision reprend les lettres du groupe d’origine");
      if (act === "trois") A.equal(N.rev.bank.unit, "prenom", "évaluation : celle du groupe d’origine");
      if (act === "lettres") { A.equal(N.rev.bank.unit, "mix", "« Je révise » : série adaptée"); A.deepEqual(N.rev.bank.focus, ["Z", "O", "E"], "« Je révise » : les lettres du groupe d’origine en avant"); }
      if (act === "syll") {   /* ratée : elle ne bloque pas la suite et revient à la séance d’après */
        v = await p.play(act, N.rev.bank.key, VIEW[act], false); N = await p.now();
        A.ok(!N.et.steps.prenom.it.er01.val); A.equal(N.t, "item"); A.equal(N.cur.gid, "g1", "révision ratée : la mission continue");
        await p.day("13"); N = await p.now(); A.equal(N.t, "rev", "révision pas réussie : reproposée à la séance suivante"); A.equal(N.rev.id, "er01");
      }
      const before = JSON.stringify(N.val);
      v = await p.play(act, N.rev.bank.key, VIEW[act], true);
      A.ok(v.split(",").indexOf(VIEW[act]) >= 0, act + " : la révision ouvre le vrai écran de l’activité (" + v + ")");
      N = await p.now();
      const st = N.et.steps.prenom.it.er01;
      A.ok(st && st.val && st.act === act, act + " : révision réussie, rangée sur cet élément de l’étape d’origine");
      A.deepEqual(Object.keys(N.et.steps).filter(k => k !== "prenom" && N.et.steps[k].it && N.et.steps[k].it.er01), [], act + " : rien n’est noté dans un autre groupe");
      A.equal(JSON.stringify(N.val), before, act + " : aucune réussite de lettres créée, ni pour ce groupe ni pour un autre");
      A.ok(N.t === "item" && N.cur.gid === "g1" && N.cur.comp === "cap", act + " : la révision faite, la mission reprend où elle en était (rien n’est bloqué)");
      A.equal(N.rev, null, act + " : révision acquise, elle ne revient plus");
      A.deepEqual(p.errors, [], act + " : aucune erreur de page");
      revised.push(act);
      await p.context().close();
    }
    A.equal(played.length, 17); A.equal(revised.length, 17);
    ok("banque de français : les 17 activités se lancent depuis l’étape (vrai écran), le tracé reçoit les lettres du groupe ; « à revoir » revient pour chacune des 17 à la séance prévue, avec le contenu du groupe d’origine, sans bloquer ni rien noter ailleurs");

    /* parcours habituel : une étape réglée joue SA liste (activités habituelles une seule fois), les autres étapes gardent le parcours habituel */
    const gDef = lecOf(DEF);
    p = await student({gs: gDef, def: true});
    N = await p.now();
    A.equal(N.t, "item"); A.equal(N.cur.gid, "prenom"); A.equal(N.cur.id, "ep01", "étape du prénom réglée (lettres seulement) : sa liste fait foi, aucune activité habituelle ajoutée");
    A.deepEqual(p.errors, []);
    await p.context().close();
    const U9 = []; for (let i = 0; i < 9; i++) U9.push({k: "u" + i, name: "u" + i, done: false});
    const seq = K.route(D.path(D.config(gDef), "zoe", null, null), D.lecState(null), D.etapeList(D.config(gDef), "zoe", K.listClean(K.DEFAULT)), {carte: {}}, {}, {units: {syll: U9, phonogs: U9}, why: {}}).seq.filter(x => x.t === "ins");
    const at = g => seq.filter(x => x.gid === g).map(x => x.ins.act + ":" + x.ins.id.charAt(0));
    A.deepEqual(at("g2").filter(x => /^(syll|phonogs)/.test(x)), ["syll:e", "phonogs:e"], "groupe réglé : ses activités habituelles viennent de sa liste, une seule fois");
    A.deepEqual(at("g1").filter(x => /^(syll|phonogs)/.test(x)), ["syll:d", "phonogs:d"], "groupe au parcours habituel : inchangé");
    ok("élève au parcours habituel : le groupe réglé joue sa liste (aucune activité en double), les autres groupes gardent le parcours habituel");

    console.log("TOUS LES ESSAIS DES ÉTAPES GS DU CATALOGUE PASSENT (" + n + ")");
  } finally { await b.close(); srv.kill(); }
})().catch(e => { console.error(e); process.exit(1); });
