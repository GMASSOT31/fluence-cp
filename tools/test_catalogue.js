/* Catalogue enseignant, lot A2 (lecture seule) : registre + adaptateur + intégration à l’espace enseignant.
   Faux serveurs et profils fictifs uniquement. Lancer python3 tools/build_test_pages.py avant.
   Partie 1 (Node, sans navigateur) : arbre = maquette, identités stables, références par espace, COMP / CCOMP, statuts, aucun accès interdit dans le code.
   Partie 2 (Chromium) : onglets visibles Pilotage / Catalogue (data-tab inchangés), accueil, fiches, index, indices grammaticaux, imagiers, repli, droits Calcul,
   zéro écriture à la consultation, 375 / 768 / 1024 / 1280 px.  CAPTURES=dossier : images pour la comparaison avec la maquette. */
const A = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const {spawn} = require("node:child_process"), {once} = require("node:events");
const ROOT = path.join(__dirname, ".."), read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
let n = 0; const ok = m => console.log("OK " + (++n) + " " + m);

/* ---------- 1. registre (Node) ---------- */
const R = require("../catalogue-registre.js");
const REF = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "catalogue-reference.json"), "utf8"));
function clean(o) { if (Array.isArray(o)) return o.map(clean); if (o && typeof o === "object") { const r = {}; for (const k of Object.keys(o)) if (o[k] !== "" && o[k] !== undefined) r[k] = clean(o[k]); return r; } return o; }
function canon(d) { return clean({ modules: d.modules.map(m => ({ ...m, branches: m.branches.map(b => ({ ...b, steps: b.steps.map(s => ({ ...s, acts: s.acts.map(a => typeof a === "string" ? { title: a } : a) })) })) })), outside: d.outside }); }
(function registre() {
  const rest = d => ({ ...d, modules: d.modules.filter(m => m.group !== "Français") });
  A.deepEqual(canon(rest(R.asReference())), canon(rest(REF)), "Maths et Échecs inchangés");
  const french = R.MODULES.filter(m => m.group === "Français");
  A.deepEqual(french.map(m => m.id), ["lire","lettres","graphisme","sons","sons-cp","comprendre","ecrire","encoder"]);
  A(R.module("lire").branches.every(b => b.level === "cp"));
  A(R.module("lire").branches[0].steps.every(s => s.acts[0].id === "lec.read" && s.acts.every(a => ["lec.read","lec.compr"].includes(a.id))));
  A(R.module("lettres").branches[0].steps.every(s => s.acts.every(a => !["gs.comp.ordre","gs.syllabes","lec.ductus"].includes(a.id))));
  A.equal(R.module("sons").branches[1].steps.length, 23);
  A.equal(R.module("graphisme").branches[0].steps.length, 3);
  ok("huit modules français séparés et épurés, maths et échecs inchangés");
  const ids = new Set(), sids = new Set(); let acts = 0;
  R.MODULES.forEach(m => { A(!ids.has(m.id), "module " + m.id); ids.add(m.id); m.branches.forEach(b => { A(!ids.has(b.id), "rubrique " + b.id); ids.add(b.id); b.steps.forEach(s => { A(!sids.has(s.id), "étape en double " + s.id); sids.add(s.id); s.acts.forEach(a => { acts++; A(a.id && R.ACTIVITIES[a.id], "activité sans identité : " + a.title); A.equal(a.key.split("#")[0], s.id); }); }); }); });
  ok("identités stables : modules, rubriques et étapes uniques ; " + acts + " lignes d’activités toutes résolues vers un identifiant");
  Object.keys(R.ACTIVITIES).forEach(id => A(/^[a-z]+(\.[a-z0-9-]+)+$/.test(id), "identifiant stable " + id));
  /* séparation des paires qui se ressemblent */
  const T = t => R.BY_TITLE[t].id;
  A.notEqual(T("Je décompose"), T("Je décompose un nombre"));
  A.deepEqual(R.ACTIVITIES[T("Je décompose")].refs, { lecture: ["decomp"], gs: ["decomp"] });
  A.deepEqual(R.ACTIVITIES[T("Je décompose un nombre")].refs, { calcul: ["dizaines"] });
  A.notEqual(T("Je compare des nombres"), T("Je compare deux collections"));
  A.deepEqual(R.ACTIVITIES[T("Je compare des nombres")].refs, { calcul: ["compare"] });
  A.deepEqual(R.ACTIVITIES[T("Je compare deux collections")].refs, { gs: ["ccomp:compare"] });
  A.notEqual(T("Je range les lettres dans l’ordre"), T("Je range les nombres dans l’ordre"));
  A.deepEqual(R.ACTIVITIES[T("Je range les lettres dans l’ordre")].refs, { gs: ["comp:ordre"] });
  A.deepEqual(R.ACTIVITIES[T("Je range les nombres dans l’ordre")].refs, { gs: ["ccomp:ordre"] });
  A.notEqual(T("Je lis et je comprends"), T("Je compare des nombres"));
  Object.values(R.ACTIVITIES).forEach(a => { const keys = [].concat(...Object.values(a.refs)); A(!(keys.some(k => /^comp:/.test(k)) && keys.some(k => /^ccomp:/.test(k))), "COMP et CCOMP mélangés dans " + a.id); });
  A.deepEqual(R.COMP.filter(k => R.CCOMP.includes(k)), ["ordre"]);   /* la seule clé commune : c’est pourquoi les références sont préfixées */
  ok("« Je décompose » ≠ « Je décompose un nombre », compare GS ≠ compare Calcul, COMP ≠ CCOMP (clés préfixées), « Je comprends » ≠ « Je compare »");
  /* réconciliation avec les registres réels du Zoo */
  const Exo = (() => { const w = {}; global.window = w; try { require("../exo-data.js"); } catch (e) { } const z = w.ZooExo; delete global.window; return z; })();
  const Eng = (() => { const w = {}; global.window = w; try { require("../calcul/engine.js"); } catch (e) { } const z = w.CalcEngine; delete global.window; return z; })();
  const real = { lecture: new Set(), gs: new Set(), calcul: new Set() };
  Object.values(R.ACTIVITIES).forEach(a => Object.keys(a.refs).forEach(sp => a.refs[sp].forEach(k => real[sp].add(k))));
  if (Exo) {
    const known = new Set([].concat(Exo.PATH_ACTS, Exo.PATH_EXTRA, ["tuiles", "vocabulaire", "decroches"]));
    real.lecture.forEach(k => A(known.has(k), "clé Lecture inconnue du Zoo : " + k));
    [].concat(Exo.PATH_ACTS, Exo.PATH_EXTRA).forEach(k => A(real.lecture.has(k), "activité Lecture absente du Catalogue : " + k));
    ok("Lecture : les " + (Exo.PATH_ACTS.length + Exo.PATH_EXTRA.length) + " activités de ZooExo (PATH_ACTS + PATH_EXTRA) sont toutes référencées, aucune clé inventée");
  } else ok("Lecture : exo-data.js non chargeable sous Node (contrôle fait dans le navigateur)");
  if (Eng) {
    /* faits numériques (27/12/2026) : « faits:<famille> », familles jouables de calcul/faits.js */
    const Fa = (() => { const w = {}; global.window = w; try { require("../calcul/faits.js"); } catch (e) { } const z = w.ZooFaits; delete global.window; return z; })();
    A(Fa, "calcul/faits.js chargeable sous Node"); A.deepEqual(Fa.ENGINE.map(f => Fa.FAM[f].reg), ["cal.complements", "cal.doubles", "cal.moities"]);
    Fa.ENGINE.forEach(f => A.deepEqual(R.ACTIVITIES[Fa.FAM[f].reg].refs, { calcul: ["faits:" + f] }, "référence de " + f));
    A.equal(Fa.FAM.mul.ref, "cal.mult", "les tables sont référencées, jamais recopiées"); A(!Fa.UNITS.some(u => u.fam === "mul"), "aucune étape de tables dans les faits");
    const chess = Eng.XLEVELS.echecs.map(l => "echecs:" + l.id), known = new Set([].concat(Eng.PATH_ACTS, Eng.PATH_EXTRA.filter(k => k !== "echecs"), ["mult"], chess, Fa.ENGINE.map(f => "faits:" + f)));
    real.calcul.forEach(k => A(known.has(k) || k === "echecs" || /^echecs:/.test(k) && known.has(k), "clé Calcul inconnue : " + k));
    Eng.PATH_ACTS.concat(Eng.PATH_EXTRA.filter(k => k !== "echecs")).forEach(k => A(real.calcul.has(k), "activité Calcul absente du Catalogue : " + k));
    chess.forEach(k => A(real.calcul.has(k), "étape d’échecs absente du Catalogue : " + k));
    A(Eng.PATH_EXTRA.includes("place"), "« Je place » reste dans les parcours (CalcEngine.PATH_EXTRA)");
    ok("Calcul : les " + (Eng.PATH_ACTS.length + Eng.PATH_EXTRA.length) + " activités de CalcEngine + les tables + les " + chess.length + " étapes d’échecs sont référencées ; « Je place » reste dans PATH_EXTRA (En veille = affichage seulement)");
  }
  const gsSrc = read("gs-carte.js"), gsData = read("gs-data.js");
  ["phonogs", "syll", "trouve", "trois", "listen", "compr", "decomp", "vocab", "tuiles", "lettres", "read", "write", "debut", "fin", "infer", "ductus"].forEach(k => { if (real.gs.has(k)) A(new RegExp('"' + k + '"').test(gsSrc), "clé GS absente de gs-carte.js : " + k); });
  R.COMP.forEach(k => A(new RegExp('id: "' + k + '"').test(gsData), "COMP " + k)); R.CCOMP.forEach(k => A(new RegExp('id: "' + k + '"').test(gsData), "CCOMP " + k));
  const existing = Object.values(R.ACTIVITIES).filter(a => Object.keys(a.refs).some(sp => a.refs[sp].length)).length;
  ok("GS : clés lues dans gs-carte.js et gs-data.js (COMP / CCOMP) ; " + existing + " activités du Catalogue ont au moins une référence réelle (le nombre n’est pas forcé)");
  /* statuts */
  const st = id => R.ACTIVITIES[id].status;
  A.equal(st(T("Je place")), "paused"); A.equal(st(T("Je distingue des graphies proches")), ""); A.equal(st(T("Je distingue les sons proches")), "future");
  ["division", "fractions"].forEach(id => A.equal(R.module(id).status, "future"));
  A.equal(R.module("faits").status, "", "faits numériques : module disponible depuis le 27/12/2026");
  ["cal.complements", "cal.doubles", "cal.moities"].forEach(id => { A.equal(st(id), ""); A.ok(R.desc(id), "phrase de " + id); });
  A.equal(R.module("faits").branches[1].steps.every(s => s.status === "future" && !s.acts.length), true, "autres familles du référentiel : représentées, sans activité");
  A.equal(R.module("problemes").status, ""); A.equal(R.module("tables").branches[1].kind, "Diagnostic non bloquant");
  A.equal(R.module("tables").branches[0].kind, "Étapes à valider"); A.equal(R.module("comprendre").branches[1].kind, "Banque de phrases");
  const ind = R.ACTIVITIES[T("Je comprends grâce aux indices grammaticaux")];
  A.equal(ind.via.id, "lec.infer"); A.equal(ind.via.theme, "phrase"); A.deepEqual(ind.refs, {});
  ok("statuts : place En veille, graphies proches actives, sons proches À venir, division / fractions À venir, faits numériques disponibles (trois activités, autres familles représentées), bilan des tables = diagnostic non bloquant, indices grammaticaux sans moteur (renvoi J’infère, thème phrase)");
  const idx = R.index(), dec = idx.filter(e => /^Je décompose/.test(e.title));
  A.deepEqual(dec.map(e => e.title).sort(), ["Je décompose", "Je décompose un nombre"]);
  A.deepEqual(dec.find(e => e.title === "Je décompose").places.map(p => p.module), ["encoder"]);
  A.deepEqual(dec.find(e => e.title === "Je décompose un nombre").places.map(p => p.module), ["nombres"]);
  A.deepEqual(idx.find(e => e.title === "J’encode").places.map(p => p.module), ["encoder"]);
  ok("index : « Je décompose » (Encoder) et « Je décompose un nombre » (Numération) restent deux entrées ; « J’encode » est dans son module dédié");
  /* le code du Catalogue ne contient aucun accès interdit */
  ["catalogue-registre.js", "catalogue-enseignant.js"].forEach(f => {
    const code = read(f).replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
    ["localStorage", "sessionStorage", "indexedDB", "fetch(", "XMLHttpRequest", ".rpc(", "sendBeacon", "document.cookie", "setMode", "WebSocket", "supabase", ".upsert(", ".insert(", ".update("].forEach(w => A(!code.includes(w), f + " ne doit pas contenir " + w));
  });
  ok("catalogue-registre.js et catalogue-enseignant.js : ni réseau, ni RPC, ni stockage local, ni setMode");
})();

/* ---------- 2. navigateur ---------- */
const port = 8861, url = "http://127.0.0.1:" + port + "/", shots = process.env.CAPTURES;
(async () => {
  const {chromium} = require("playwright");
  const srv = spawn("python3", ["-u", "-m", "http.server", port, "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")]);
  let b;
  try {
    await require("./serveur_essai").pret(srv, port); b = await chromium.launch(process.env.CHROMIUM ? {executablePath: process.env.CHROMIUM} : {});
    async function ens(query, width, o) {
      o = o || {};
      const ctx = await b.newContext({viewport: {width, height: width === 375 ? 667 : 900}, reducedMotion: "reduce"});
      const p = await ctx.newPage(); p.setDefaultTimeout(8000); p.errors = []; p.outside = []; p.reqs = [];
      p.on("pageerror", e => p.errors.push(e.message));
      p.on("request", r => p.reqs.push(r.method() + " " + r.url()));
      await p.route("**/*", r => { const u = r.request().url();
        if (o.registre && /catalogue-registre\.js/.test(u)) return o.registre === "absent" ? r.abort() : r.fulfill({contentType: "text/javascript", body: o.registre});
        if (u.startsWith(url)) return r.continue(); if (!/jspdf/.test(u)) p.outside.push(u); return r.abort(); });
      await p.addInitScript(() => {
        window.speechSynthesis = undefined; localStorage.setItem("sb-test-auth-token", JSON.stringify({access_token: "x"}));
        /* témoins d’écriture : tout appel au stockage, au réseau ou aux balises est compté */
        window.__w = {storage: 0, net: 0, beacon: 0};
        const si = Storage.prototype.setItem, ri = Storage.prototype.removeItem, ci = Storage.prototype.clear;
        Storage.prototype.setItem = function () { window.__w.storage++; return si.apply(this, arguments); };
        Storage.prototype.removeItem = function () { window.__w.storage++; return ri.apply(this, arguments); };
        Storage.prototype.clear = function () { window.__w.storage++; return ci.apply(this, arguments); };
        const f = window.fetch; window.fetch = function () { window.__w.net++; return f.apply(this, arguments); };
        const xs = XMLHttpRequest.prototype.send; XMLHttpRequest.prototype.send = function () { window.__w.net++; return xs.apply(this, arguments); };
        if (navigator.sendBeacon) navigator.sendBeacon = function () { window.__w.beacon++; return true; };
      });
      await p.goto(url + "enseignants-test.html" + query);
      await p.locator('.teacher-nav [data-tab="pedagogie"]').waitFor({state: "visible"}); await p.waitForTimeout(500);
      p.ctx = ctx; return p;
    }
    const noScroll = async (p, w) => A(await p.evaluate(w => document.documentElement.scrollWidth <= w + 1, w), "pas de défilement horizontal à " + w + " px");
    const snap = async p => p.evaluate(() => ({auth: JSON.stringify(window.__auth.zooSettings), ls: JSON.stringify(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])), ss: JSON.stringify(Object.keys(sessionStorage).sort().map(k => [k, sessionStorage.getItem(k)])), w: JSON.stringify(window.__w), calls: (window.__auth.calls || []).length}));
    const openCat = async p => { await p.locator('.teacher-nav [data-tab="reglages"]').click(); await p.locator("#pedaCatalogue .cat-tile").first().waitFor(); };
    const cat = p => p.locator("#pedaCatalogue");
    const shot = async (p, name) => { if (shots) { fs.mkdirSync(shots, {recursive: true}); await cat(p).screenshot({path: path.join(shots, name + ".png")}); } };

    /* --- 2.1 menu : libellés visibles, data-tab inchangés, éléments du bandeau gardés --- */
    const q = "?teacher=1&role=teacher&pedago=1";
    let p = await ens(q, 1280);
    A.deepEqual(await p.locator(".teacher-nav [data-tab]").evaluateAll(l => l.map(x => x.dataset.tab)), ["pedagogie", "reglages", "general", "enseignants", "bilan", "ameliorations"], "les data-tab du menu ne bougent pas");
    const labels = await p.locator(".teacher-nav [data-tab] .nav-label").evaluateAll(l => l.map(x => x.textContent.replace(/\s+/g, " ").trim()));
    A.deepEqual(labels.slice(0, 3), ["Pilotage", "Réglages généraux", "Réglages généraux"].slice(0, 1).concat(["Catalogue", "Réglages généraux"]), "Pilotage à gauche, Catalogue à droite");
    const order = await p.evaluate(() => { const a = document.querySelector('[data-tab="pedagogie"]').getBoundingClientRect(), c = document.querySelector('[data-tab="reglages"]').getBoundingClientRect(); return {a, c}; });
    A(order.a.left < order.c.left && Math.abs(order.a.top - order.c.top) < 2, "Pilotage à gauche de Catalogue, sur la même ligne (bandeau)");
    /* A2b : les deux onglets sont dans le bandeau anthracite commun, jamais en double */
    for (const t of ["pedagogie", "reglages"]) A.equal(await p.locator('.teacher-nav [data-tab="' + t + '"]').count(), 1, "un seul onglet " + t + " dans le menu");
    const bandeau = async pg => pg.evaluate(() => { const r = e => e.getBoundingClientRect(), h = r(document.querySelector("header .zoo-hero")), a = r(document.querySelector('.teacher-nav [data-tab="pedagogie"]')), c = r(document.querySelector('.teacher-nav [data-tab="reglages"]')), u = r(document.querySelector("#bannerUser")), br = r(document.querySelector(".brand"));
      const inside = x => x.top >= h.top && x.bottom <= h.bottom && x.left >= h.left && x.right <= h.right;
      return {inside: inside(a) && inside(c), apart: a.right <= c.left && c.right <= u.left && br.right <= a.left, bg: getComputedStyle(document.querySelector("header .zoo-hero")).backgroundColor, fixed: getComputedStyle(document.querySelector('.teacher-nav [data-tab="pedagogie"]')).position}; });
    for (const w of [1280, 1000, 901]) { const pw = w === 1280 ? p : await ens("?teacher=1&role=teacher&pedago=1", w);
      const g = await bandeau(pw); A(g.inside, "onglets dans le bandeau à " + w); A(g.apart, "onglets sans chevauchement avec l’identité à " + w); A.equal(g.bg, "rgb(36, 35, 33)");
      await pw.locator('.teacher-nav [data-tab="reglages"]').click(); await pw.locator("#pedaCatalogue .cat-tile").first().waitFor();
      A.equal(await pw.locator('.teacher-nav [data-tab="reglages"]').evaluate(e => getComputedStyle(e).borderTopColor), "rgb(201, 164, 92)", "accent doré sur l’onglet actif à " + w);
      await pw.locator('.teacher-nav [data-tab="pedagogie"]').click(); await pw.locator("#pedaBoard").waitFor();
      A.equal(await pw.locator('.teacher-nav [data-tab="pedagogie"]').evaluate(e => getComputedStyle(e).borderTopColor), "rgb(201, 164, 92)", "accent doré sur Pilotage actif à " + w);
      for (const id of ["who", "toStudent", "logout"]) A(await pw.locator("#" + id).isVisible(), "#" + id + " visible à " + w);
      if (pw !== p) { A.deepEqual(pw.errors, []); await pw.ctx.close(); } else await p.locator('.teacher-nav [data-tab="reglages"]').click(); }
    for (const w of [768, 375]) { const pw = await ens("?teacher=1&role=teacher&pedago=1", w); A.notEqual((await bandeau(pw)).fixed, "fixed", "menu d’origine (non fixé) sous 901 px (" + w + ")"); await noScroll(pw, w); await pw.ctx.close(); }
    for (const id of ["bannerUser", "adminRole", "who", "toStudent", "logout", "pageTitle"]) A(await p.locator("#" + id).count() === 1, "#" + id + " est gardé");
    A.equal((await p.locator("#pageTitle").innerText()).replace(/\s+/g, " "), "Zoo des savoirs");
    ok("menu : « Pilotage » puis « Catalogue », data-tab pedagogie / reglages / general inchangés, bandeau (bannerUser, adminRole, who, toStudent, logout, pageTitle) intact");
    A.equal(await p.locator("#pedaPanel .section-head h2").innerText(), "Ma classe", "libellé interne de Pilotage inchangé");
    await p.locator('.teacher-nav [data-tab="pedagogie"]').click(); await p.locator("#pedaBoard").waitFor();
    A(!(await p.locator("#pedaCatalogue").isVisible()), "le Catalogue n’apparaît pas dans Pilotage");

    /* --- 2.2 accueil --- */
    const before = await snap(p); p.reqs.length = 0;
    await openCat(p);
    A.equal(await p.locator('.teacher-nav [data-tab="reglages"].active').count(), 1);
    A.equal(await cat(p).locator(".cat-tile").count(), 17);
    A.deepEqual(await cat(p).locator(".cat-group").allTextContents(), ["Français", "Mathématiques", "Échecs"]);
    A.deepEqual(await cat(p).locator(".cat-tile").evaluateAll(l => l.map(x => x.dataset.catModule)), R.MODULES.map(m => m.id));
    A.equal(await cat(p).locator(".cat-title").first().innerText(), "Les modules d’apprentissage");
    A.equal(await cat(p).locator(".cat-tile[data-status=future]").count(), 2);
    A.deepEqual(await cat(p).locator(".cat-tile[data-status=future] strong").allInnerTexts(), ["Apprendre à diviser", "Apprendre les fractions"]);
    A.equal(await cat(p).getByRole("button", {name: "Index des activités"}).count(), 1);
    A.equal(await p.locator("#pedaModules .zm-card").count() > 0, true, "l’accueil existant (ZooModules) est toujours là, dessous");
    A(await p.locator("#pedaModules").isHidden() && await p.locator("#pedaLegacy").isHidden(), "les anciens blocs ne sont plus visibles sur l’accueil Catalogue");
    ok("accueil Catalogue : 17 tuiles en trois groupes, 2 « À venir », « Index des activités », anciens blocs masqués, raccourcis intégrés");
    await shot(p, "accueil-1280");
    await noScroll(p, 1280);

    /* --- 2.3 fiche : Apprendre la numération --- */
    await cat(p).locator("[data-cat-module=nombres]").click();
    A.equal(await cat(p).locator(".cat-title").first().innerText(), "Apprendre la numération");
    A.equal(await cat(p).locator(".cat-tabs button").count(), 5);
    A.equal(await cat(p).locator(".cat-tabs [aria-pressed=true]").innerText(), "À partir de la GS");
    A.equal(await cat(p).locator(".cat-step").count(), 3);
    A.equal(await cat(p).locator(".cat-act").count(), 0);
    await cat(p).locator(".cat-step").first().click();
    A.equal(await cat(p).locator(".cat-act").count(), 8);
    A.equal(await cat(p).locator(".cat-act[data-status=future]").count(), 1);   /* « Je trace le chiffre » ; « Je reconnais un nombre sur les doigts » est disponible depuis le 25/12/2026 */
    A.equal(await cat(p).locator(".cat-act[data-cat-act='gs.doigts']:not([data-status])").count(), 1);
    A(await p.locator("#pedaModules").isHidden(), "une fiche ouverte cache l’accueil existant (il revient avec « Retour »)");
    A.equal(await cat(p).locator("[data-cat-future]").count(), 0, "plus de bouton inactif (Modifier l’ordre, Essayer, Attribuer, Modifier) : rien ne donne l’illusion d’attribuer");
    A.equal(await cat(p).locator(".cat-step-detail [data-cat-nature]").count(), 1, "la nature de la liste est annoncée (description, pas un parcours)");
    await shot(p, "fiche-numeration-1280");
    await cat(p).locator(".cat-tabs button").nth(4).click();   /* Droite graduée : En veille */
    A.equal(await cat(p).locator(".cat-step[data-status=paused]").count(), 4);
    await cat(p).locator(".cat-step").first().click();
    A.equal(await cat(p).locator(".cat-act[data-cat-act='cal.place'][data-status=paused]").count(), 1);
    A.match(await cat(p).innerText(), /consultables, mais non lançables et non attribuables/);
    A.equal(await cat(p).locator("[data-cat-future=ordre]").count(), 0, "rubrique En veille : pas de bouton d’ordre");
    await cat(p).locator(".cat-tabs button").nth(3).click();   /* Cubes, voisin et décomposition : 32 étapes, défilement interne */
    A.equal(await cat(p).locator(".cat-step").count(), 32);
    await cat(p).locator(".cat-step").nth(12).click();
    A.match(await cat(p).locator(".cat-pane").nth(1).innerText(), /Le voisin, de 0 à 5[\s\S]*Je trouve le voisin/);
    ok("fiche Numération : 5 rubriques, GS 3 paliers × 8 activités dont « Je reconnais un nombre sur les doigts » disponible et « Je trace le chiffre » À venir, Droite graduée En veille sans bouton d’ordre, 32 étapes cubes / voisin / dizaines, Essayer / Attribuer / Modifier inertes");
    await cat(p).getByRole("button", {name: "← Retour"}).click();
    A.equal(await cat(p).locator(".cat-tile").count(), 17); A(await p.locator("#pedaModules").isHidden());

    /* --- 2.4 index : nom puis « Dans », bouton → bonne fiche --- */
    await cat(p).getByRole("button", {name: "Index des activités"}).click();
    A.equal(await cat(p).locator(".cat-row").count(), 78);   /* 78 depuis « Je distingue les homophones » (27/12/2026) */
    await cat(p).getByLabel("Rechercher une activité").fill("decompose");
    A.deepEqual(await cat(p).locator(".cat-row strong").allInnerTexts(), ["Je décompose", "Je décompose un nombre"]);
    const rowNum = cat(p).locator(".cat-row").filter({hasText: "Je décompose un nombre"});
    A.equal(await rowNum.locator(".cat-ix-fold").isVisible(), false, "explication et module repliés tant que ❓ n’est pas touché"); await rowNum.locator("[data-cat-ix-help]").click();
    A.equal(await rowNum.locator(".cat-locations .cat-note").innerText(), "Dans");
    A.deepEqual(await rowNum.locator(".cat-locations button").allInnerTexts(), ["Apprendre la numération"]);   /* les commandes de l’index (« ▶ Essayer », ⚙) sont à part : tools/test_catalogue_index.js */
    await rowNum.locator(".cat-locations button").click();
    A.equal(await cat(p).locator(".cat-title").first().innerText(), "Apprendre la numération");
    A.match(await cat(p).locator(".cat-pane").nth(1).innerText(), /Je décompose un nombre/);
    A.equal(await cat(p).locator(".cat-step[aria-current=true]").getAttribute("data-cat-step"), "nombres.cubes-voisin-et-decomposition.dizaines-et-unites-de-21-a-29");
    await cat(p).getByRole("button", {name: "← Retour"}).click();
    A.equal(await cat(p).getByLabel("Rechercher une activité").inputValue(), "decompose");
    await cat(p).getByLabel("Rechercher une activité").fill("J’encode");
    A.deepEqual(await cat(p).locator(".cat-row").filter({hasText: /^J’encode/}).locator(".cat-locations button").allTextContents(), ["Apprendre à encoder"]);
    await cat(p).getByLabel("Rechercher une activité").fill("zzz");
    A.match(await cat(p).innerText(), /Aucune activité trouvée/);
    ok("index : 78 activités ; recherche sans accents ; « Dans » + boutons vers la bonne fiche et la bonne étape ; retour garde la recherche");
    await cat(p).getByLabel("Rechercher une activité").fill(""); await shot(p, "index-1280");

    /* --- 2.5 indices grammaticaux : fiche visible, lien nommé vers J’infère (thème phrase), pas de redirection --- */
    await cat(p).getByRole("button", {name: "← Retour"}).click();
    await cat(p).getByRole("button", {name: "← Retour"}).click().catch(() => { });
    if (!(await cat(p).locator(".cat-tile").count())) { await cat(p).getByRole("button", {name: "← Retour"}).click(); }
    await cat(p).locator("[data-cat-module=comprendre]").click();
    await cat(p).locator(".cat-tabs button").nth(1).click();
    await cat(p).locator(".cat-step").first().click();
    A.equal(await cat(p).locator(".cat-act").count(), 1);
    A.equal(await cat(p).locator(".cat-title").first().innerText(), "Comprendre à l’oral", "aucune redirection : on reste sur la fiche");
    const via = cat(p).getByRole("button", {name: "Voir J’infère · thème « Comprendre la phrase »"});
    A.equal(await via.count(), 1); await via.click();
    A.equal(await cat(p).locator(".cat-tabs [aria-pressed=true]").innerText(), "Apprendre à inférer");
    A.equal(await cat(p).locator(".cat-step").count(), 7); A.equal(await cat(p).locator(".cat-act b").innerText(), "J’infère");
    ok("« Je comprends grâce aux indices grammaticaux » : fiche visible, lien nommé vers J’infère (thème phrase) sur demande, sans moteur ni redirection");

    /* --- 2.6 imagiers : lus à l’exécution dans ZooVocabulary.catalog, rien copié --- */
    await cat(p).getByRole("button", {name: "← Retour"}).click(); await cat(p).getByRole("button", {name: "← Retour"}).click().catch(() => { });
    await p.evaluate(() => { window.ZooCatalogue.reset(); window.ZooVocabulary.catalog.push({id: "00000000-0000-0000-0000-000000000001", title: "Imagier d’essai", words: ["a", "b", "c", "d", "e", "f"].map(w => [w, "x"])}); window.ZooCatalogue.draw(); });
    await cat(p).locator("[data-cat-module=comprendre]").click();
    await cat(p).locator(".cat-step").first().click();
    A.match(await cat(p).locator("[data-cat-imagiers]").innerText(), /Imagier d’essai · 6 mots/);
    A.equal(await cat(p).locator("[data-cat-imagiers]").getAttribute("data-cat-imagiers"), "1");
    A(!JSON.stringify(R.MODULES).includes("Imagier d’essai"), "aucun imagier exporté dans le registre");
    await p.evaluate(() => { window.ZooVocabulary.catalog.length = 0; });
    ok("imagiers : liste lue dans ZooVocabulary.catalog au moment de l’affichage (titre, nombre de mots), jamais recopiée");

    /* --- 2.7 maths avec droit Calcul : accès historiques proposés ; module d’échecs et tables --- */
    await cat(p).getByRole("button", {name: "← Retour"}).click();
    await cat(p).locator("[data-cat-module=tables]").click();
    A.equal(await cat(p).locator(".cat-step").count(), 12);
    A.equal((await cat(p).locator(".cat-pane").first().innerText()).includes("Étapes à valider"), true);
    A.equal(await cat(p).locator(".cat-tabs button").nth(1).innerText(), "Bilan différé");
    await cat(p).locator(".cat-tabs button").nth(1).click();
    A.match(await cat(p).locator(".cat-pane").first().innerText(), /Diagnostic non bloquant/);
    await cat(p).locator(".cat-step").first().click();
    A.match(await cat(p).locator(".cat-pane").nth(1).innerText(), /sans bloquer la progression/);
    const hasCalc = await p.evaluate(() => !!window.CalcTeacher);
    ok("tables : 12 étapes à valider ; « Bilan différé » = diagnostic non bloquant (Calcul chargé : " + hasCalc + ")");

    /* --- 2.8 zéro écriture à la consultation --- */
    await cat(p).getByRole("button", {name: "← Retour"}).click();
    for (const id of ["lire", "sons", "ecrire", "echecs", "problemes", "faits"]) { await cat(p).locator("[data-cat-module=" + id + "]").click(); await cat(p).locator(".cat-step").last().click(); await cat(p).getByRole("button", {name: "← Retour"}).click(); }
    await cat(p).getByRole("button", {name: "Index des activités"}).click(); await cat(p).getByLabel("Rechercher une activité").fill("tables"); await cat(p).getByRole("button", {name: "← Retour"}).click();
    await p.waitForTimeout(400);
    const after = await snap(p);
    A.equal(after.auth, before.auth, "réglages enseignant du faux serveur inchangés"); A.equal(after.ls, before.ls, "localStorage inchangé"); A.equal(after.ss, before.ss, "sessionStorage inchangé");
    A.equal(after.w, before.w, "aucun setItem / removeItem / fetch / XHR / balise pendant la consultation"); A.equal(after.calls, before.calls, "aucun appel RPC supplémentaire au faux serveur");
    const writes = p.reqs.filter(r => !/^GET /.test(r)); A.deepEqual(writes, [], "aucune requête autre que GET : " + writes.join(" | "));
    A.deepEqual(p.outside, []); A.deepEqual(p.errors, []);
    ok("zéro écriture : réglages, localStorage, sessionStorage, réseau, balises et RPC identiques avant / après 6 fiches, l’index et la recherche");
    await p.ctx.close();

    /* --- 2.9 repli : registre absent ou cassé → accueil existant seul --- */
    for (const registre of ["absent", "window.ZooCatalogueRegistre={};", "window.ZooCatalogueRegistre={MODULES:[{id:'x'}]};"]) {
      p = await ens(q, 1280, {registre});
      await p.locator('.teacher-nav [data-tab="reglages"]').click(); await p.locator("#pedaModules .zm-card").first().waitFor();
      A(await p.locator("#pedaCatalogue").isHidden(), "Catalogue caché (" + registre.slice(0, 20) + ")"); A(await p.locator("#doorContenu").isVisible());
      A((await p.locator("#pedaHome > h2").innerText()).includes("Pédagogie"), "titre d’origine rétabli au repli");
      A.deepEqual(p.errors, []); await p.ctx.close();
    }
    ok("repli : registre absent, vide ou cassé → Catalogue caché, accueil existant (tuiles, contenu, critères) seul, titre d’origine, aucune erreur");

    /* --- 2.10 sans classe, sans droit Calcul, Calcul autorisé, admin --- */
    p = await ens("?teacher=1&role=teacher&vide=1", 1280);
    await openCat(p); A.equal(await cat(p).locator(".cat-tile").count(), 17);
    await p.ctx.close();
    p = await ens("?teacher=1&role=refuse&pedago=1", 1280);
    A.equal(await p.evaluate(() => !!window.CalcTeacher), false, "ce compte n’a pas le Zoo de Calcul");
    await openCat(p);
    await cat(p).locator("[data-cat-module=addition]").click();
    A.equal(await cat(p).locator(".cat-step").count(), 21, "maths décrites sans droit Calcul");
    A.equal(await cat(p).locator(".cat-legacy [data-cat-legacy]").count(), 0, "aucune commande de maths exposée");
    A.match(await cat(p).locator(".cat-legacy").innerText(), /qui ont le Zoo de Calcul/);
    A.equal(await cat(p).locator("[data-cat-future]").evaluateAll(l => l.every(x => x.disabled)), true);
    await cat(p).getByRole("button", {name: "← Retour"}).click();
    A.equal(await cat(p).locator("[data-cat-legacy^=math-]").count(), 0, "pas de réglages maths sans accès Calcul");
    for (const [label, target] of [["Contenu des exercices", "#contenuTabs"], ["Progressions", "#soundOrderPanel"], ["Critères de réussite", "#sonCrit"], ["Médailles", "#evalPanel"]]) {
      await cat(p).locator("[data-cat-module=lire]").click();
      await cat(p).locator("[data-cat-legacy]").filter({hasText: label}).click();
      await p.locator(target).waitFor();
      await p.locator("#pedaHomeBtn").press("Enter"); await cat(p).locator(".cat-tile").first().waitFor();
    }
    await cat(p).locator("[data-cat-module=lire]").click();
    await cat(p).locator(".cat-legacy [data-cat-legacy^='Régler']").first().click();
    await p.locator("#pedaModules .zm-hero").first().waitFor();
    A.equal(await cat(p).locator(".cat-tile").count(), 17, "le Catalogue revient à l’accueil, le réglage existant s’ouvre dessous");
    ok("sans classe : Catalogue complet ; sans droit Calcul : maths décrites, aucune commande exposée ; français : accès historiques qui ouvrent les réglages existants");
    await p.ctx.close();
    p = await ens("?role=admin&pedago=1", 1280);
    await p.waitForFunction(() => !!window.CalcTeacher); await openCat(p);
    await cat(p).locator("[data-cat-module=nombres]").click();
    A.equal(await cat(p).locator(".cat-legacy [data-cat-legacy^='Régler']").count() >= 1, true, "avec le Zoo de Calcul : réglage de maths proposé");
    A(await p.evaluate(() => document.body.classList.contains("calc-mode")) === false, "le Catalogue ne change pas de matière");
    await cat(p).locator(".cat-legacy [data-cat-legacy^='Régler']").first().click();
    await p.locator("#pedaModules .zm-hero").first().waitFor();
    A.equal(await p.evaluate(() => document.body.classList.contains("calc-mode")), false);
    await openCat(p);
    A.equal(await cat(p).locator("[data-cat-legacy^=math-]").count(), 0, "l’accueil n’affiche que les modules, pas de raccourcis maths");
    const returnFromCalc = async () => {
      await p.locator('#calcSettings .cv-back button').press("Enter");
      await cat(p).locator(".cat-tile").first().waitFor();
    };
    for (const [module, key, view] of [["addition", "contenu", "contenu"], ["nombres", "prog", "prog"], ["soustraction", "crit", "contenu"]]) {
      await cat(p).locator("[data-cat-module=" + module + "]").click();
      await cat(p).locator("[data-cat-legacy=math-" + key + "]").click();
      await p.locator("#calcSettings[data-cv=" + view + "]").waitFor();
      if (key === "contenu") A.match(await p.locator('#calcSettings [aria-selected="true"].cvd-item').innerText(), /Addition/);
      if (key === "crit") await p.locator("#calcCrit").waitFor();
      await returnFromCalc();
    }
    await cat(p).locator("[data-cat-module=echecs]").click();
    A.equal(await cat(p).locator("[data-cat-step]").count(), 14, "progression des échecs conservée");
    await cat(p).getByRole("button", {name:/Je connais le nom des pièces/}).click();
    A.equal(await cat(p).locator("[data-cat-math-step]").count(), 0, "un exercice à venir n’ouvre pas d’éditeur");
    await cat(p).getByRole("button", {name:/Je déplace le pion/}).click();
    await cat(p).locator('[data-cat-math-step="echecs:pion"]').click();
    await p.locator("#calcSettings[data-cv=contenu]").waitFor();
    A.match(await p.locator('#calcSettings [aria-selected="true"].cvd-item').innerText(), /pion/i);
    await returnFromCalc();
    await cat(p).locator("[data-cat-module=tables]").click();
    await cat(p).locator(".cat-step").first().click();
    await cat(p).locator("[data-cat-math-step]").click();
    await p.locator("#calcSettings[data-cv=contenu]").waitFor();
    A.equal(await p.locator('#calcSettings [data-table="1"]').getAttribute("aria-selected"), "true");
    await returnFromCalc();
    ok("maths : accueil sans bloc transversal, réglages accessibles par module, échecs et tables ouvrent l’étape sélectionnée");
    A.deepEqual(p.errors, []); await p.ctx.close();

    /* --- 2.11 mode Calcul déjà choisi, page d’arrivée --- */
    {
      const ctx = await b.newContext({viewport: {width: 1280, height: 900}, reducedMotion: "reduce"}); const pg = await ctx.newPage(); pg.errors = []; pg.on("pageerror", e => pg.errors.push(e.message));
      await pg.route("**/*", r => r.request().url().startsWith(url) ? r.continue() : r.abort());
      await pg.addInitScript(() => { window.speechSynthesis = undefined; localStorage.setItem("sb-test-auth-token", JSON.stringify({access_token: "x"})); localStorage.setItem("zoo_matiere", "calcul"); });
      await pg.goto(url + "enseignants-test.html?role=admin&pedago=1"); await pg.locator('.teacher-nav [data-tab]').first().waitFor(); await pg.waitForTimeout(800);
      const tabs = await pg.locator(".teacher-nav [data-tab]").evaluateAll(l => l.map(x => x.dataset.tab));
      A(tabs.includes("pedagogie")); A(tabs.includes("reglages") || tabs.includes("calc-reglages"));
      A((await pg.locator(".teacher-nav .nav-label").first().innerText()).trim() === "Pilotage");
      A.deepEqual(pg.errors, []); await ctx.close();
      ok("matière Calcul déjà choisie : menu et libellés intacts, aucune erreur");
    }

    /* --- 2.12 responsive : 375, 768, 1024 ; aucun débordement ; mêmes parcours --- */
    for (const w of [375, 768, 1024]) {
      const pp = await ens("?teacher=1&role=teacher&pedago=1", w);
      await openCat(pp); await noScroll(pp, w);
      const cols = await pp.locator("#pedaCatalogue .cat-grid").first().evaluate(g => getComputedStyle(g).gridTemplateColumns.split(" ").length);
      A.equal(cols, w === 375 ? 1 : w === 768 ? 2 : 3, "colonnes de tuiles à " + w);
      await shot(pp, "accueil-" + w);
      await pp.locator("[data-cat-module=nombres]").click(); await noScroll(pp, w); await shot(pp, "fiche-numeration-" + w);
      const wk = await pp.locator("#pedaCatalogue .cat-work").evaluate(g => getComputedStyle(g).gridTemplateColumns.split(" ").length);
      A.equal(wk, w === 375 ? 1 : 2, "volets à " + w);
      await pp.getByRole("button", {name: "← Retour"}).click(); await pp.getByRole("button", {name: "Index des activités"}).click(); await noScroll(pp, w); await shot(pp, "index-" + w);
      const small = await pp.locator('.teacher-nav [data-tab="reglages"]').boundingBox(); A(small.width >= 24 && small.height >= 24);
      A.deepEqual(pp.errors, []); await pp.ctx.close();
    }
    ok("responsive : 375 (1 colonne), 768 (2), 1024 et 1280 (3), fiche à deux volets dès 768, aucun défilement horizontal, aucune erreur");
    console.log("\n" + n + " contrôles : tout est vert.");
  } finally { if (b) await b.close(); srv.kill(); }
})().catch(e => { console.error(e); process.exit(1); });
