/* Étapes GS du Catalogue, lot « réglages joués et ▶ Essayer » (23/12/2026) : faux serveurs locaux, aucun compte réel.
   1) Règles : réglage de série (mots à écouter, bonnes réponses) nettoyé, transmis à l’insertion de l’étape, jamais déduit d’un ancien réglage.
   2) Élève : « Je compte les syllabes » réglé à 4 mots / 3 bonnes réponses se joue ainsi (réussi à 3, raté à 2) ; sans réglage : 8 mots, 7 ;
      un ancien « 2 exercices » reste 2 passages de 8 mots ; réglage indépendant entre groupes ; la révision reprend le réglage du groupe ;
      « J’entends un son dans un mot » : même mécanisme avec SES règles (images, 8 au plus).
   3) Enseignant (ordinateur et 375 × 667) : lignes allégées (charge réelle, source), « ▶ Essayer » sur chaque activité essayable : vrai écran, réglages
      de la ligne, retour au même groupe ; témoins : aucune écriture (réseau non-GET, Storage, IndexedDB), faux serveur identique avant / après ;
      activités non essayables : la raison est écrite, pas de bouton.
   Lancer : python3 tools/build_test_pages.py && node tools/test_etapes_essayer.js   (CAPTURES=dossier pour les images) */
const {chromium} = require("playwright"), {spawn} = require("child_process"), path = require("path"), fs = require("fs"), A = require("assert");
const D = require("../gs-data").ZooGSData, K = require("../gs-carte").ZooGSCarte, H = require("../gs-cahier").ZooGSCahier;
const port = 8877, base = "http://127.0.0.1:" + port + "/", sleep = ms => new Promise(r => setTimeout(r, ms));
let n = 0; const ok = t => console.log("OK " + (++n) + " " + t);
const SHOTS = process.env.CAPTURES || "";
const shot = async (p, name, o) => { if (SHOTS) { fs.mkdirSync(SHOTS, {recursive: true}); await p.screenshot(Object.assign({path: path.join(SHOTS, name + ".png")}, o || {})); } };
const DAY = d => new Date("2026-12-" + d + "T09:00:00");
const ANS = {}; "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").forEach(L => { ANS[L] = 0; });

/* ================= 1. RÈGLES ================= */
{
  A.deepEqual(D.ETAPE.content("syll", {}), {}, "sans réglage : rien d’écrit, les règles du jeu");
  A.deepEqual(D.ETAPE.content("syll", {words: 4, good: 3}), {words: 4, good: 3});
  A.deepEqual(D.ETAPE.content("syll", {words: 4}), {words: 4, good: 3}, "bonnes réponses par défaut : une erreur permise");
  A.deepEqual(D.ETAPE.content("syll", {words: 2, good: 9}), {words: 4, good: 4}, "bornes : 4 à 12 mots, jamais plus de bonnes réponses que de mots");
  A.deepEqual(D.ETAPE.content("syll", {words: 40, good: 0}), {words: 12, good: 11});
  A.deepEqual(D.ETAPE.content("phonogs", {words: 12, good: 12}), {words: 8, good: 8}, "J’entends un son dans un mot : 8 images au plus (ses règles, pas celles des syllabes)");
  A.deepEqual(D.ETAPE.content("trouve", {from: 10, words: 5, good: 4}), {from: 10, words: 5, good: 4});
  A.deepEqual(D.ETAPE.content("infer", {words: 4, good: 3}), {}, "une activité sans série réglable n’en reçoit pas");
  A.deepEqual([H.SYL.n, H.SYL.err, D.SERIE.syll.n, D.SERIE.syll.err], [8, 1, 8, 1], "par défaut : 8 mots, 7 bonnes réponses");
  const cfg = D.config({lecture: {etapes: {steps: {
    AIORLS: {items: [{id: "eb01", act: "syll", kind: "must", every: 1, q: 4, need: 1, seuil: 80, c: {words: 4, good: 3}}, {id: "ec01", act: "cap", kind: "must", every: 1, q: 5, need: 1, seuil: 80, c: {n: 3}}]},
    EUMTFB: {items: [{id: "eb02", act: "syll", kind: "must", every: 1, q: 4, need: 2, seuil: 80, c: {}}, {id: "ec02", act: "cap", kind: "must", every: 1, q: 5, need: 1, seuil: 80, c: {n: 3}}]}}}}});
  const ins = K.listClean(D.etapeInserts(cfg, "Zoé"));
  A.deepEqual(ins, [{id: "eb01", act: "syll", at: "g1", after: "", rep: 0, words: 4, good: 3}, {id: "eb02", act: "syll", at: "g2", after: "", rep: 0, n: 2}], "le réglage voyage avec l’insertion du groupe ; un ancien « 2 exercices » reste 2 exercices de 8 mots");
  const act = {}; H.WORDS.forEach(x => { act[x.w] = true; });
  A.equal(H.sylBuild("n2", act).length, 8); A.equal(H.sylBuild("n2", act, null, 4).length, 4); A.equal(H.sylBuild("n4", act, null, 12).length, 12);
  A.ok(H.sylBuild("n2", act, null, 4).every(x => x.n <= 2), "les mots viennent toujours du niveau de l’activité");
  A.equal(H.trouveBuild("t-a", act).length, 6); A.equal(H.trouveBuild("t-a", act, null, 4).length, 4);
  ok("règles : série réglée (mots, bonnes réponses) bornée, écrite seulement si l’enseignant la règle, transmise au groupe ; anciens réglages non réinterprétés");
}

(async () => {
  const srv = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")], {stdio: "ignore"});
  await sleep(800);
  const b = await chromium.launch();
  try {
    /* ================= 2. ÉLÈVE ================= */
    async function student(o) {
      const ctx = await b.newContext({viewport: {width: o.w || 1024, height: o.h || 768}, reducedMotion: "reduce"});
      await ctx.route("**/*", r => r.request().url().startsWith(base) ? r.continue() : r.abort());
      const p = await ctx.newPage(); p.setDefaultTimeout(12000); p.errors = []; p.on("pageerror", e => p.errors.push(e.message));
      await p.clock.install({time: DAY("11")});
      const name = o.name || "zoe", sid = "s-" + name, settings = {reward: false, tracks: {[sid]: {lecture: "gs"}}, gs: o.gs};
      await p.addInitScript(a => { window.speechSynthesis = undefined; window.__teacherSettingsFixture = a.settings; window.__progressFixture = a.progress; }, {settings, progress: {gs: Object.assign({diagnostic: {done: true, answers: ANS}, rituel: {lecture: 1}}, o.progress || {})}});
      await p.goto(base + "zoo-test.html?gs=1&sanscadeau=1&imagiers=3&eleve=" + name);
      p.day = async d => { await p.clock.setSystemTime(DAY(d)); await p.evaluate(() => __t.show("home")); await sleep(150); };
      p.now = async () => { await p.evaluate(() => { ZooGS._mine(__t.getSes().sid).diagnostic.check = false; __t.show("home"); }); await sleep(120); return p.evaluate(() => { const sid = __t.getSes().sid, N = ZooGS._now(sid), G = ZooGS._mine(sid), it = N.i >= 0 ? N.items[N.i] : null;
        return JSON.parse(JSON.stringify({t: N.t, ins: N.now && N.now.ins ? {act: N.now.ins.ins.act, key: N.now.ins.s.key, need: N.now.ins.s.need, count: N.now.ins.s.count || 0} : null,
          rev: N.rev ? {id: N.rev.item.id, bank: N.rev.bank ? {act: N.rev.bank.act, words: N.rev.bank.words || 0, good: N.rev.bank.good || 0} : null} : null,
          cur: it ? {gid: it.step.groupId, comp: it.comp} : null, carte: G.carte || {}, et: G.etapes})); }); };
      p.wait = async t => { let N; for (let i = 0; i < 50; i++) { N = await p.now(); if (N.t === t) return N; await sleep(150); } return N; };
      p.serie = async () => {
        await p.evaluate(() => { ZooGS._mine(__t.getSes().sid).diagnostic.check = false; __t.show("home"); });
        await p.locator(".home-hero .go-next").click(); await p.waitForFunction(() => ZooGS._run() && ZooGS._run().qs);
        await p.evaluate(() => { const R = ZooGS._run(); R.good = R.qs.length; R.answers = R.qs.map(x => x.t); ZooGS._end(); }); await sleep(120);
      };
      /* ouvre l’activité proposée par le vrai bouton ; renvoie le nombre de mots de la série du cahier */
      p.openCahier = async () => {
        await p.evaluate(() => { ZooGS._mine(__t.getSes().sid).diagnostic.check = false; __t.show("home"); });
        await p.locator(".home-hero .go-next").click();
        await p.locator("[data-gc]").first().waitFor({timeout: 15000});
        return p.evaluate(() => ({n: ZooGSCahierUI.run.items.length, need: ZooGSCahierUI.run.need, act: ZooGSCahierUI.run.act, unit: ZooGSCahierUI.run.unit, max: Math.max.apply(null, ZooGSCahierUI.run.items.map(x => x.n))}));
      };
      /* joue la série en touchant les vrais boutons : bad = nombre de mauvaises réponses (les premières) */
      p.playSyll = async bad => {
        const total = await p.evaluate(() => ZooGSCahierUI.run.items.length);
        for (let i = 1; i <= total; i++) {
          await p.waitForFunction(k => ZooGSCahierUI.run && ZooGSCahierUI.run.n === k && document.querySelector('[data-gc="syll"] .gc-num:not([disabled])'), i, {timeout: 15000});
          const good = await p.evaluate(() => ZooGSCahierUI.run.items[ZooGSCahierUI.run.n - 1].n);
          await p.locator('[data-gc="syll"] .gc-num[data-n="' + (i <= bad ? (good % 4) + 1 : good) + '"]').click();
        }
        await p.locator("[data-gc-end]").waitFor({timeout: 15000});
        return p.evaluate(() => { const c = document.querySelector("[data-gc-end]"); return {ok: c.dataset.ok, text: c.innerText}; });
      };
      return p;
    }
    const L1 = [{id: "ec01", act: "cap", kind: "must", every: 1, q: 8, need: 1, seuil: 80, c: {n: 2}}];
    const syl = (id, c, need, kind) => Object.assign({id, act: "syll", kind: kind || "must", every: 1, q: 4, need: need || 1, seuil: 80, c: c || {}}, kind === "rev" ? {after: 1} : {});
    const gsOf = (prenom, g1) => ({lecture: {etapes: {steps: Object.assign({prenom: {items: prenom}}, g1 ? {AIORLS: {items: g1}} : {})}}});

    /* 4 mots, 3 bonnes réponses : réussi à 3 sur 4 */
    let p = await student({gs: gsOf([syl("eb01", {words: 4, good: 3})].concat(L1))});
    let N = await p.wait("ins"); A.equal(N.t, "ins"); A.equal(N.ins.act, "syll");
    let R = await p.openCahier();
    A.deepEqual([R.n, R.need, R.act, R.unit], [4, 3, "syll", "n2"], "4 mots à écouter, 3 bonnes réponses, premier niveau de la progression de l’activité");
    A.equal(await p.locator('[data-gc="syll"] .listen-dots span').count(), 4, "l’élève voit 4 mots à faire");
    await shot(p, "eleve-1-syllabes-4-mots");
    let E = await p.playSyll(1);
    A.equal(E.ok, "1", "3 sur 4 : réussi"); A.match(E.text, /Tu as trouvé 3 mots sur 4\./);
    N = await p.now(); A.ok(N.carte.did && N.carte.did.syll && N.carte.did.syll.n2, "niveau gagné, rangé dans la progression de l’activité"); A.ok(!(N.ins && N.ins.act === "syll"), "passage fait : la liste continue");
    A.deepEqual(p.errors, []); await p.context().close();
    /* même réglage, 2 sur 4 : raté, le niveau reviendra */
    p = await student({gs: gsOf([syl("eb01", {words: 4, good: 3})].concat(L1))});
    await p.wait("ins"); await p.openCahier(); E = await p.playSyll(2);
    A.equal(E.ok, "0", "2 sur 4 : pas réussi"); A.match(E.text, /Tu as trouvé 2 mots sur 4\. Tu réessaieras une autre fois\./);
    N = await p.now(); A.ok(!(N.carte.did && N.carte.did.syll && N.carte.did.syll.n2), "niveau pas gagné");
    A.deepEqual(p.errors, []); await p.context().close();
    ok("élève : « Je compte les syllabes » réglé à 4 mots et 3 bonnes réponses se joue ainsi sur le vrai écran (3 sur 4 réussi, 2 sur 4 raté), mots de la progression de l’activité");

    /* sans réglage : 8 mots, 7 bonnes réponses (inchangé) */
    p = await student({gs: gsOf([syl("eb01", {})].concat(L1))});
    await p.wait("ins"); R = await p.openCahier();
    A.deepEqual([R.n, R.need], [8, 0], "défaut inchangé : 8 mots, règle du jeu (une erreur permise)");
    E = await p.playSyll(1); A.equal(E.ok, "1"); A.match(E.text, /7 mots sur 8/);
    await p.context().close();
    p = await student({gs: gsOf([syl("eb01", {})].concat(L1))});
    await p.wait("ins"); await p.openCahier(); E = await p.playSyll(2); A.equal(E.ok, "0", "6 sur 8 : pas réussi, comme avant");
    await p.context().close();
    /* ancien réglage « 2 exercices » : toujours 2 passages de 8 mots, jamais lu comme un nombre de mots */
    p = await student({gs: gsOf([syl("eb01", {}, 2)].concat(L1))});
    N = await p.wait("ins"); A.equal(N.ins.need, 2); R = await p.openCahier(); A.deepEqual([R.n, R.need], [8, 0], "ancien « 2 exercices » : 8 mots par passage");
    await p.context().close();
    ok("élève : sans réglage, 8 mots et 7 bonnes réponses comme avant ; un ancien réglage « 2 exercices » reste 2 passages de 8 mots");

    /* indépendance entre groupes + révision */
    p = await student({gs: gsOf([syl("eb01", {words: 4, good: 3}), syl("er01", {words: 4, good: 3}, 1, "rev")].concat(L1), [syl("eb02", {})].concat([{id: "ec02", act: "cap", kind: "must", every: 1, q: 8, need: 1, seuil: 80, c: {n: 2}}]))});
    await p.wait("ins"); R = await p.openCahier(); A.equal(R.n, 4, "groupe du prénom : 4 mots");
    E = await p.playSyll(0); A.equal(E.ok, "1");
    N = await p.now(); A.equal(N.t, "item"); A.equal(N.cur.gid, "prenom"); await p.serie();
    N = await p.wait("ins"); A.equal(N.ins.key, "gs:g1:eb02", "groupe suivant : sa propre ligne");
    R = await p.openCahier(); A.deepEqual([R.n, R.need, R.unit], [8, 0, "n3"], "l’autre groupe garde 8 mots, au niveau suivant de l’activité");
    await p.evaluate(() => { ZooGSCahierUI.stop(); __t.show("home"); });
    await p.day("12"); N = await p.wait("rev");
    A.equal(N.t, "rev"); A.equal(N.rev.id, "er01"); A.deepEqual([N.rev.bank.words, N.rev.bank.good], [4, 3], "« Revoir plus tard » : la révision reprend le réglage de son groupe");
    R = await p.openCahier(); A.deepEqual([R.n, R.need], [4, 3]);
    E = await p.playSyll(1); A.equal(E.ok, "1");
    N = await p.now(); A.ok(N.et.steps.prenom.it.er01 && N.et.steps.prenom.it.er01.val, "révision réussie rangée sur la ligne du groupe d’origine");
    A.deepEqual(p.errors, []); await p.context().close();
    ok("élève : réglage indépendant entre groupes (4 mots ici, 8 là) ; la révision programmée reprend 4 mots et 3 bonnes réponses, rangée sur son groupe");

    /* le même mécanisme pour « J’entends un son dans un mot », avec ses règles (images) */
    const pg = (c) => gsOf([{id: "eb01", act: "phonogs", kind: "must", every: 1, q: 4, need: 1, seuil: 80, c: c}].concat(L1));
    p = await student({gs: pg({words: 6, good: 6})});
    await p.wait("ins");
    await p.evaluate(() => { ZooGS._mine(__t.getSes().sid).diagnostic.check = false; __t.show("home"); }); await p.locator(".home-hero .go-next").click();
    await p.waitForFunction(() => __t.PH.run && __t.PH.run.items);
    A.deepEqual(await p.evaluate(() => [__t.PH.run.items.length, __t.PH.run.err, __t.PH.run.gsAct]), [6, 0, "phonogs"], "6 images, 6 bonnes réponses nécessaires");
    await p.evaluate(() => { __t.PH.run.n = __t.PH.run.items.length; __t.PH.run.failed = 1; __t.phonoEnd(); });
    A.match(await p.locator("#phono-body").innerText(), /5 images sur 6/); A.match(await p.locator("#phono-body").innerText(), /sans erreur/);
    A.equal(await p.evaluate(() => __t.phonoDone(__t.getSes().sid, __t.PH.run ? "" : Object.keys(__t.getData().phono[__t.getSes().sid].done || {})[0] || "x")), false, "une erreur : étape pas gagnée");
    await p.context().close();
    p = await student({gs: pg({})});
    await p.wait("ins");
    await p.evaluate(() => { ZooGS._mine(__t.getSes().sid).diagnostic.check = false; __t.show("home"); }); await p.locator(".home-hero .go-next").click();
    await p.waitForFunction(() => __t.PH.run && __t.PH.run.items);
    A.deepEqual(await p.evaluate(() => [__t.PH.run.items.length, __t.PH.run.err]), [8, 1], "sans réglage : 8 images, une erreur permise (inchangé)");
    await p.context().close();
    ok("« J’entends un son dans un mot » : même réglage de série, avec ses règles à lui (images, 8 au plus) ; sans réglage, inchangé");

    /* ================= 3. ENSEIGNANT ================= */
    function witnesses() {
      const w = window.__w = {storage: [], idb: [], net: []};
      const S = Storage.prototype, si = S.setItem, ri = S.removeItem;
      S.setItem = function (k) { w.storage.push("set " + k); return si.apply(this, arguments); };
      S.removeItem = function (k) { w.storage.push("remove " + k); return ri.apply(this, arguments); };
      const f = window.fetch; window.fetch = function (u, o) { if (o && o.method && o.method !== "GET") w.net.push("fetch " + o.method); return f.apply(this, arguments); };
      const xo = XMLHttpRequest.prototype.open; XMLHttpRequest.prototype.open = function (m, u) { if (m !== "GET" && !/\/rpc\/get_voice_overrides$/.test(String(u))) w.net.push("xhr " + m + " " + u); return xo.apply(this, arguments); };   /* seule lecture tolérée : les voix enregistrées par l’admin (RPC en lecture seule, coupée ici) */
      if (window.indexedDB) ["put", "add", "delete", "clear"].forEach(k => { const o = IDBObjectStore.prototype[k]; IDBObjectStore.prototype[k] = function () { w.idb.push(k); return o.apply(this, arguments); }; });
      window.speechSynthesis = undefined;
    }
    async function teacher(w, h, keep) {
      const ctx = await b.newContext({viewport: {width: w, height: h}, reducedMotion: "reduce"});
      const p = await ctx.newPage(); p.setDefaultTimeout(12000); p.errors = []; p.nonGet = []; p.on("pageerror", e => p.errors.push(e.message));
      ctx.on("request", r => { if (r.method() !== "GET" && !/\/rpc\/get_voice_overrides$/.test(r.url())) p.nonGet.push(r.method() + " " + r.url()); });
      await ctx.route("**/*", r => r.request().url().startsWith(base) ? r.continue() : r.abort());
      await ctx.addInitScript(witnesses);
      await ctx.addInitScript(a => { if (window.top !== window) return; window.__carteFixture = window.__carteFixture || {gs: ["p4"]}; try { localStorage.setItem("sb-test-auth-token", JSON.stringify({access_token: "x"})); if (a.k && !sessionStorage.getItem("fake-zoo-settings")) sessionStorage.setItem("fake-zoo-settings", a.k); } catch (e) {} }, {k: keep || ""});
      await p.goto(base + "enseignants-test.html?teacher=1&pedago=1");
      await p.locator('.teacher-nav [data-tab="pedagogie"]').waitFor({state: "visible"}); await sleep(500);
      await p.locator('.teacher-nav [data-tab="reglages"]').click();
      await p.locator('#pedaCatalogue [data-cat-module="lettres"]').click(); await sleep(250);
      p.closeSheet = async () => { const s = p.locator("dialog.cat-step-sheet[open]"); if (await s.count()) { await s.locator("button", {hasText: "Fermer"}).first().click(); await sleep(150); } };
      p.pick = async name => { await p.closeSheet(); await p.locator("#pedaCatalogue .cat-step", {hasText: name}).first().click(); await sleep(250); const d = p.locator("details:has([data-cat-etape])").locator("visible=true").first(); if (await d.count() && await d.getAttribute("open") === null) await d.locator("summary").click(); };
      p.box = () => p.locator("[data-cat-etape]").locator("visible=true").first();
      p.acts = () => p.box().locator("[data-cat-etape-row]").evaluateAll(l => l.map(x => x.dataset.catEtapeRow));
      p.rowOf = act => p.box().locator('[data-cat-etape-row="' + act + '"]').first();
      p.snap = () => p.evaluate(() => JSON.stringify({s: window.__auth.zooSettings, p: window.__auth.progress, u: window.__auth.upserts || [], st: window.__auth.students, calls: window.__calls.length}));
      p.frame = async () => { for (let i = 0; i < 60; i++) { const f = p.frames().find(x => /apercu=1/.test(x.url())); if (f) return f; await sleep(150); } throw new Error("cadre d’aperçu absent"); };
      p.tryIt = async act => { await p.rowOf(act).locator("[data-cat-etape-try]").click(); await p.locator("dialog.exercise-preview").waitFor(); const f = await p.frame(); await p.locator("dialog.exercise-preview iframe").evaluate(e => new Promise(r => { (function t() { if (e.style.visibility !== "hidden") r(); else setTimeout(t, 100); })(); })); return f; };
      p.closeTry = async () => { await p.locator("dialog.exercise-preview button", {hasText: "Fermer"}).click(); await p.locator("dialog.exercise-preview").waitFor({state: "detached"}); await sleep(150); };
      p.view = f => f.evaluate(() => [].slice.call(document.querySelectorAll("[id^=v-]")).filter(x => !x.hidden).map(x => x.id).join(","));
      return p;
    }
    /* un groupe réglé avec toute la banque : syllabes à 4 mots / 3, capitales à 3 choix, 5 questions */
    const items = [{id: "ec01", act: "cap", kind: "must", every: 1, q: 5, need: 1, seuil: 80, c: {n: 3}}, {id: "ec02", act: "script", kind: "must", every: 1, q: 8, need: 2, seuil: 80, c: {n: 2}}];
    D.BANK.forEach((a, i) => items.push({id: "eb" + ("0" + i).slice(-2), act: a, kind: "must", every: 1, q: 4, need: 1, seuil: 80, c: a === "syll" ? {words: 4, good: 3} : {}}));
    const START = JSON.stringify({settings: {gs: {lecture: {groups: ["EUMTFB", "AIORLS", "PNCVJZ", "DGQKHYXW"], etapes: {steps: {AIORLS: {items}}}}}}});
    const NOTRY = ["read", "compr", "vocab", "tuiles"],   TRYABLE = ["cap", "script"].concat(D.BANK.filter(a => NOTRY.indexOf(a) < 0));
    const VIEW = {cap: "v-gs", script: "v-gs", lettres: "v-gs", syll: "v-gs", trouve: "v-gs", trois: "v-gs", phonogs: "v-phono", phono: "v-phono", debut: "v-xact", fin: "v-xact", infer: "v-infer", ductus: "v-ductus", write: "v-dictee", listen: "v-audition", decomp: "v-decomp"};
    p = await teacher(1280, 900, START);
    await p.pick("Groupe 2");
    A.equal(await p.box().getAttribute("data-cat-etape"), "AIORLS");
    A.deepEqual(await p.box().locator("[data-cat-etape-try]").evaluateAll(l => l.map(x => x.dataset.catEtapeTry)), TRYABLE, "« ▶ Essayer » sur chaque activité essayable");
    A.deepEqual(await p.box().locator("[data-cat-etape-notry]").evaluateAll(l => l.map(x => x.dataset.catEtapeNotry)), NOTRY, "les autres : la raison est écrite, pas de bouton inopérant");
    A.match(await p.rowOf("read").locator("[data-cat-etape-notry]").innerText(), /Pas encore essayable ici : la lecture d’une minute utilise le micro/);
    A.equal(await p.rowOf("syll").locator("[data-cat-etape-load]").innerText(), "4 mots à écouter · Progression : propre à l’activité");
    A.equal(await p.rowOf("cap").locator("[data-cat-etape-load]").innerText(), "5 questions minimum · Lettres du groupe");
    A.equal(await p.rowOf("script").locator("[data-cat-etape-load]").innerText(), "16 questions minimum · Lettres du groupe");
    A.equal(await p.rowOf("ductus").locator("[data-cat-etape-load]").innerText(), "6 lettres à tracer · Lettres du groupe");
    A.equal(await p.rowOf("trois").locator("[data-cat-etape-load]").innerText(), "6 lettres à évaluer · Lettres du groupe");
    A.equal(await p.rowOf("infer").locator("[data-cat-etape-load]").innerText(), "1 série d’histoires · Progression : propre à l’activité");
    A.ok(!/Exercices? à ce passage|Contenu/.test(await p.box().locator(".cat-etape-rows").innerText()), "plus de résumés « Exercice à ce passage » ni « Contenu »");
    const tot = await p.box().locator("[data-cat-etape-total]").evaluate(e => [e.dataset.q, JSON.parse(e.dataset.units), e.textContent]);
    A.equal(tot[0], "21"); A.equal(tot[1]["mots à écouter"], 10, "compteur du groupe : 4 mots (syllabes réglées) + 6 mots"); A.ok(!/exercice/.test(tot[2]), "aucun « exercice » converti en nombre inventé");
    await shot(p, "pc-1-lignes-allegees", {fullPage: true});
    ok("enseignant : lignes allégées (charge réelle puis source), compteur du groupe dans les vraies unités, « ▶ Essayer » ou la raison écrite");

    const before = await p.snap();
    /* syllabes : l’aperçu joue bien 4 mots, 3 bonnes réponses */
    let f = await p.tryIt("syll");
    A.match(await p.locator("[data-cat-preview-note]").innerText(), /Niveau de démonstration \(le premier de l’activité, pas celui d’un élève\) · 4 mots, 3 bonnes réponses nécessaires\. Aucun résultat, aucune progression, aucune récompense\./);
    await f.locator('[data-gc="syll"]').waitFor({timeout: 15000});
    A.deepEqual(await f.evaluate(() => [ZooGSCahierUI.run.items.length, ZooGSCahierUI.run.need, ZooGSCahierUI.run.unit, ZooGSCahierUI.run.sid]), [4, 3, "n2", "apercu"], "aperçu : 4 mots, niveau de démonstration, aucun élève");
    await shot(p, "pc-2-essayer-syllabes");
    for (let i = 1; i <= 4; i++) {
      await f.waitForFunction(k => ZooGSCahierUI.run && ZooGSCahierUI.run.n === k && document.querySelector('[data-gc="syll"] .gc-num:not([disabled])'), i, {timeout: 15000});
      const g = await f.evaluate(() => ZooGSCahierUI.run.items[ZooGSCahierUI.run.n - 1].n);
      await f.locator('.gc-num[data-n="' + (i === 1 ? (g % 4) + 1 : g) + '"]').click();
    }
    await f.locator("[data-gc-end]").waitFor({timeout: 15000});
    A.equal(await f.locator("[data-gc-end]").getAttribute("data-ok"), "1"); A.match(await f.locator("[data-gc-end]").innerText(), /3 mots sur 4/);
    await f.locator("[data-gc-end] .go-next").click(); await sleep(300);
    A.match(await f.locator("#home-body").innerText(), /Aperçu terminé/);
    if (process.env.SUIVI) console.log(JSON.stringify(await f.evaluate(() => window.__w)));
    A.deepEqual(await f.evaluate(() => window.__w), {storage: [], idb: [], net: []}, "aperçu : aucune écriture (Storage, IndexedDB, réseau)");
    await p.closeTry();
    A.equal(await p.box().getAttribute("data-cat-etape"), "AIORLS", "en fermant : le même groupe"); A.equal(await p.box().isVisible(), true);
    A.ok(await p.rowOf("syll").locator("[data-cat-etape-try]").evaluate(e => document.activeElement === e), "le curseur revient sur « ▶ Essayer »");
    ok("« ▶ Essayer » des syllabes réglées à 4 mots : l’aperçu en joue 4 (3 sur 4 réussi), sans élève ni écriture ; en fermant, le même groupe");

    /* lettres : le palier de la ligne (3 choix, 5 questions, lettres du groupe) */
    f = await p.tryIt("cap");
    A.match(await p.locator("[data-cat-preview-note]").innerText(), /Lettres A I O R L S · 3 choix · 5 questions, réussite à 80 %/);
    await f.waitForFunction(() => window.ZooGS && ZooGS.previewItem && document.querySelector("#v-gs:not([hidden]) .gs-let, #v-gs:not([hidden]) button"));
    A.equal(await p.view(f), "v-gs");
    const qs = await f.locator("#gs-body .gs-let").count(); A.equal(qs, 3, "3 choix proposés, comme la ligne");
    A.ok((await f.locator("#gs-body .gs-let").evaluateAll(l => l.map(x => x.textContent.trim().charAt(0)))).some(L => "AIORLS".indexOf(L) >= 0), "lettres du groupe");
    await p.closeTry();
    /* chaque autre activité essayable ouvre son vrai écran */
    for (const act of TRYABLE.filter(a => a !== "syll" && a !== "cap")) {
      if (process.env.SUIVI) console.log("… " + act);
      f = await p.tryIt(act);
      let v = ""; for (let i = 0; i < 60; i++) { v = await p.view(f); if (v.split(",").indexOf(VIEW[act]) >= 0) break; await sleep(150); }
      A.ok(v.split(",").indexOf(VIEW[act]) >= 0, act + " : le vrai écran s’ouvre en aperçu (" + v + " : " + (await f.locator("#home-body").innerText().catch(() => "")) + ")");
      if (act === "trouve") A.equal(await f.evaluate(() => ZooGSCahierUI.run.items.length), 6);
      if (act === "trois") A.deepEqual(await f.evaluate(() => ZooGSCahierUI.run.items.map(x => x.L).sort().join("")), "AILORS", "évaluation : les lettres du groupe");
      if (act === "ductus") A.deepEqual(await f.evaluate(() => (window.__dul = [].slice.call(document.querySelectorAll("#v-ductus")).length) && 1), 1);
      A.deepEqual(await f.evaluate(() => window.__w), {storage: [], idb: [], net: []}, act + " : aucune écriture dans l’aperçu");
      await p.closeTry();
      A.equal(await p.box().getAttribute("data-cat-etape"), "AIORLS", act + " : retour au même groupe");
    }
    A.equal(await p.snap(), before, "faux serveur identique : ni réglage, ni progression, ni récompense, aucun appel");
    A.deepEqual(p.nonGet, [], "aucune requête d’écriture"); A.deepEqual(await p.evaluate(() => window.__w.idb.concat(window.__w.net)), []);
    A.deepEqual(p.errors, []);
    ok("« ▶ Essayer » : " + TRYABLE.length + " activités ouvrent leur vrai écran en aperçu (lettres du groupe ou niveau de démonstration), sans aucune écriture ; retour au même groupe");

    /* la roue crantée des syllabes : réglages lus, compteur, portée */
    await p.rowOf("syll").locator('[data-cat-etape-tool="gear"]').click(); await p.locator("dialog.et-dialog[open]").waitFor();
    A.equal(await p.locator('[data-et="words"]').innerText(), "4"); A.equal(await p.locator('[data-et="good"]').innerText(), "3");
    A.ok((await p.locator("dialog.et-dialog").innerText()).indexOf("Nombre de mots à écouter") >= 0 && (await p.locator("dialog.et-dialog").innerText()).indexOf("Bonnes réponses nécessaires") >= 0);
    A.equal(await p.locator('[data-et="need"]').count(), 0, "plus de « nombre d’exercices » pour les syllabes");
    A.equal(await p.locator('[data-et="good+"]').isEnabled(), true); await p.locator('[data-et="good+"]').click(); A.equal(await p.locator('[data-et="good"]').innerText(), "4"); A.equal(await p.locator('[data-et="good+"]').isDisabled(), true, "jamais plus de bonnes réponses que de mots");
    await p.locator('[data-et="words+"]').click(); A.equal(await p.locator('[data-et="words"]').innerText(), "5"); A.equal(await p.locator('[data-et="good"]').innerText(), "5");
    A.match(await p.locator("[data-et-min]").innerText(), /^5 mots à écouter pour terminer cette activité/);
    await p.locator("[data-et-cancel2]").click(); if (await p.locator("dialog.et-dialog").count()) await p.locator("[data-et-cancel2]").click(); await p.locator("dialog.et-dialog").waitFor({state: "detached"});
    A.equal(await p.snap(), before, "annuler : rien n’est enregistré");
    await p.rowOf("phonogs").locator('[data-cat-etape-tool="gear"]').click(); await p.locator("dialog.et-dialog[open]").waitFor();
    A.ok((await p.locator("dialog.et-dialog").innerText()).indexOf("Nombre d’images à écouter") >= 0); A.equal(await p.locator('[data-et="words"]').innerText(), "8"); A.equal(await p.locator('[data-et="words+"]').isDisabled(), true, "8 images au plus");
    await p.locator("[data-et-cancel2]").click(); await p.locator("dialog.et-dialog").waitFor({state: "detached"});
    await p.rowOf("infer").locator('[data-cat-etape-tool="gear"]').click(); await p.locator("dialog.et-dialog[open]").waitFor();
    A.equal(await p.locator('[data-et="words"], [data-et="good"], [data-et="q"], [data-et="seuil"]').count(), 0, "activité non raccordée : aucun champ sans effet");
    await p.locator("[data-et-cancel2]").click(); await p.locator("dialog.et-dialog").waitFor({state: "detached"});
    await p.context().close();
    ok("roue crantée : « Nombre de mots à écouter » et « Bonnes réponses nécessaires » pour les syllabes, images pour « J’entends un son dans un mot », aucun champ sans effet ailleurs");

    /* étape du prénom et groupe au parcours habituel : aperçu sans rien enregistrer */
    p = await teacher(1280, 900, START);
    await p.pick("Groupe 1");
    A.equal(await p.box().getAttribute("data-cat-etape-state"), "legacy");
    const b2 = await p.snap();
    f = await p.tryIt("cap"); for (let i = 0; i < 60 && (await p.view(f)) !== "v-gs"; i++) await sleep(150);
    A.equal(await p.view(f), "v-gs", "groupe au parcours habituel : essayable sans l’enregistrer"); await p.closeTry();
    A.equal(await p.snap(), b2); A.equal(await p.box().getAttribute("data-cat-etape-state"), "legacy", "l’aperçu n’a pas réglé le groupe");
    await p.pick("Les lettres du prénom");
    f = await p.tryIt("cap"); A.match(await p.locator("[data-cat-preview-note]").innerText(), /Prénom de démonstration : Léa \(lettres L E A\)/);
    for (let i = 0; i < 60 && (await p.view(f)) !== "v-gs"; i++) await sleep(150);
    A.equal(await p.view(f), "v-gs"); await p.closeTry(); A.equal(await p.snap(), b2);
    A.deepEqual(p.errors, []); await p.context().close();
    ok("aperçu d’un groupe encore au parcours habituel et de l’étape du prénom (prénom de démonstration annoncé) : rien n’est enregistré");

    /* téléphone 375 × 667 */
    p = await teacher(375, 667, START);
    await p.pick("Groupe 2");
    A.ok(await p.evaluate(() => document.documentElement.scrollWidth <= 375), "pas de défilement horizontal");
    A.ok(await p.box().evaluate(e => e.scrollWidth <= e.clientWidth + 1));
    const tb = await p.rowOf("syll").locator("[data-cat-etape-try]").boundingBox(); A.ok(tb.height >= 44, "« ▶ Essayer » d’au moins 44 px de haut");
    for (const k of ["up", "down", "gear", "toggle"]) { const q = await p.rowOf("syll").locator('[data-cat-etape-tool="' + k + '"]').boundingBox(); A.ok(q.width >= 44 && q.height >= 24, k); }
    await shot(p, "tel-1-lignes-allegees");
    f = await p.tryIt("syll"); await f.locator('[data-gc="syll"]').waitFor({timeout: 15000});
    A.equal(await f.evaluate(() => ZooGSCahierUI.run.items.length), 4);
    await shot(p, "tel-2-essayer-syllabes");
    await p.closeTry(); A.equal(await p.box().getAttribute("data-cat-etape"), "AIORLS");
    A.deepEqual(p.errors, []); await p.context().close();
    ok("téléphone 375 × 667 : lignes lisibles sans défilement horizontal, « ▶ Essayer » joue 4 mots, retour au même groupe");

    console.log("TOUS LES ESSAIS « RÉGLAGES JOUÉS ET ESSAYER » PASSENT (" + n + ")");
  } finally { await b.close(); srv.kill(); }
})().catch(e => { console.error(e); process.exit(1); });
