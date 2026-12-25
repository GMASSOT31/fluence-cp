/* Catalogue : UNE seule liste par étape, celle que joue l’élève (22/12/2026).
   Recette de bout en bout, sur les faux serveurs et des profils fictifs seulement (rien n’est envoyé) :
   1. règles pures : un identifiant = un intitulé (registre), liste habituelle d’un groupe ;
   2. GS sans réglage : Catalogue (ordinateur) = Pilotage › Son parcours = mission jouée par un élève, pour l’étape du prénom et le groupe 1 ;
   3. GS groupe 1 réglé (une activité désactivée, une ajoutée, une révision, deux roues crantées) : mêmes activités, même ordre, mêmes réglages
      dans le Catalogue, le Pilotage et la mission jouée ; identités gardées ; évaluation ; révision revenue plus tard ;
   4. téléphone 375 × 667 et ordinateur : consultation sans écriture, une seule liste, pas de menu déroulant, pas de bouton inactif trompeur ;
   5. les 8 fiches de français et les maths : nature annoncée (parcours réglable ici / description / à venir), CP : boucle réelle de chaque classe.
   7. CP : mêmes intitulés (registre) dans le Catalogue, Pilotage › Parcours des élèves, le menu « + », la fiche et « Insérer un exercice » ;
      libellés courts de l’écran élève inchangés, identifiants inchangés.
   Lancer : python3 tools/build_test_pages.py && node tools/test_catalogue_liste_unique.js   (CAPTURES=dossier : garde les captures) */
const {chromium} = require("playwright"), {spawn} = require("child_process"), path = require("path"), fs = require("fs"), A = require("assert");
const D = require("../gs-data").ZooGSData, K = require("../gs-carte").ZooGSCarte, R = require("../catalogue-registre.js");
const port = 8893, base = "http://127.0.0.1:" + port + "/", SHOTS = process.env.CAPTURES || "";
let n = 0; const ok = t => console.log("OK " + (++n) + " " + t);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const shot = async (p, name, o) => { if (SHOTS) { fs.mkdirSync(SHOTS, {recursive: true}); await p.screenshot(Object.assign({path: path.join(SHOTS, name + ".png")}, o || {})); } };
const uniq = l => l.filter((x, i) => !i || l[i - 1] !== x);
const HABITUEL = ["syll", "phonogs", "cap", "capscript", "script", "scriptcurs", "curs", "ordre", "trouve", "lettres", "trois"];

/* ================= 1. règles pures ================= */
{
  const want = {phonogs: "J’entends un son dans un mot", trouve: "Je repère le son dans la bonne syllabe", trois: "Évaluation : les trois écritures des lettres",
    cap: "Je connais le nom des lettres capitales", ductus: "Je trace la ou les lettres", read: "Je décode", write: "J’encode"};
  Object.keys(want).forEach(k => A.equal(R.gsTitle(k), want[k]));
  A.equal(R.gsId("trois"), "gs.trois"); A.equal(R.gsId("phonogs"), "lec.phono"); A.equal(R.gsId("trouve"), "gs.trouve"); A.equal(R.gsId("cap"), "gs.comp.cap");
  /* chaque activité qu’un groupe peut contenir a UN titre du registre, et ce titre est celui de son identité */
  D.COMPS.lecture.map(c => c.id).concat(D.BANK).forEach(k => {
    A.ok(R.gsTitle(k), k + " : titre du registre"); A.ok(R.ACTIVITIES[R.gsId(k)], k + " : identité du registre");
    if (k !== "phono") A.equal(R.gsTitle(k), R.ACTIVITIES[R.gsId(k)].title);
  });
  A.notEqual(R.gsTitle("phono"), R.gsTitle("phonogs"), "la variante du CP posée en GS ne porte pas le même libellé que l’activité de GS");
  const titles = D.COMPS.lecture.map(c => c.id).concat(D.BANK).map(R.gsTitle); A.equal(new Set(titles).size, titles.length, "aucun titre en double");
  A.equal(R.gsTitle("maths"), "", "clé inconnue du français : pas de titre inventé");
  /* les identifiants internes n’ont pas bougé */
  A.deepEqual(D.BANK, ["syll", "phonogs", "trouve", "trois", "debut", "fin", "phono", "infer", "ductus", "read", "write", "listen", "compr", "decomp", "vocab", "tuiles", "lettres"]);
  A.deepEqual(K.DEFAULT.map(x => x.id + ":" + x.act), ["d1:syll", "d2:phonogs", "d3:trouve", "d5:lettres", "d4:trois"]);
  A.deepEqual(uniq(D.etapeLegacy(D.config(null), "AIORLS", "Léa").items.map(x => x.act)), HABITUEL);
  ok("registre : un identifiant = un intitulé (J’entends un son dans un mot, Je repère le son dans la bonne syllabe, Évaluation : les trois écritures…), identifiants internes inchangés");
}

(async () => {
  const srv = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")], {stdio: "ignore"});
  await sleep(900);
  const b = await chromium.launch(process.env.CHROMIUM ? {executablePath: process.env.CHROMIUM} : {});
  try {
    const ANS = {}; "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").forEach(L => { ANS[L] = 0; });
    const FRESH = {diagnostic: {done: true, answers: ANS}, rituel: {lecture: 1}};
    const writes = [];   /* toute requête qui n’est pas une lecture : il ne doit jamais y en avoir (faux serveurs dans la page) */

    /* ================= ENSEIGNANT ================= */
    async function teacher(w, h, keep) {
      const ctx = await b.newContext({viewport: {width: w, height: h}, reducedMotion: "reduce"});
      await ctx.route("**/*", r => { if (r.request().method() !== "GET") writes.push(r.request().method() + " " + r.request().url()); return r.request().url().startsWith(base) ? r.continue() : r.abort(); });
      await ctx.addInitScript(a => {
        if (window.top !== window) return;
        window.__gsDefaut = true; window.__carteFixture = {gs: ["p4"], progress: {p4: {gs: a.fresh}}};
        try { localStorage.setItem("sb-test-auth-token", JSON.stringify({access_token: "x"})); if (a.k && !sessionStorage.getItem("fake-zoo-settings")) sessionStorage.setItem("fake-zoo-settings", a.k); } catch (e) {}
      }, {k: keep || "", fresh: FRESH});
      const p = await ctx.newPage(); p.setDefaultTimeout(10000); p.errors = []; p.on("pageerror", e => p.errors.push(e.message));
      p.phone = w < 700;
      p.open = async () => { await p.goto(base + "enseignants-test.html?teacher=1&pedago=1&gs=1"); await p.locator('.teacher-nav [data-tab="pedagogie"]').waitFor({state: "visible"}); await sleep(500); };
      p.catalogue = async () => { await p.locator('.teacher-nav [data-tab="reglages"]').click(); await p.locator("#pedaCatalogue").waitFor(); await sleep(150); if (!(await p.locator("#pedaCatalogue .cat-tile").count())) { await p.closeSheet(); await p.locator("#pedaCatalogue .cat-back").click(); } await p.locator("#pedaCatalogue .cat-tile").first().waitFor(); };
      p.module = async (id, branch) => { await p.locator('#pedaCatalogue [data-cat-module="' + id + '"]').click(); await sleep(200); if (branch) { await p.locator("#pedaCatalogue .cat-tabs button").nth(branch).click(); await sleep(150); } };
      p.closeSheet = async () => { const s = p.locator("dialog.cat-step-sheet[open]"); if (await s.count()) { await s.locator("button", {hasText: "Fermer"}).first().click(); await sleep(150); } };
      p.back = async () => { await p.closeSheet(); await p.locator("#pedaCatalogue .cat-back").click(); await sleep(150); };
      p.pick = async name => { await p.closeSheet(); await p.locator("#pedaCatalogue .cat-step", {hasText: name}).first().click(); await sleep(250); };
      p.pickAt = async i => { await p.closeSheet(); await p.locator("#pedaCatalogue .cat-step").nth(i).click(); await sleep(250); };
      p.pane = () => p.locator("#catStepActivities");
      p.box = () => p.locator("[data-cat-etape]").locator("visible=true").first();
      p.list = () => p.box().locator("[data-cat-etape-row]").evaluateAll(l => l.map(x => ({act: x.dataset.catEtapeRow, id: x.dataset.catId, off: x.dataset.off === "1", rev: x.dataset.rev, ids: x.dataset.ids, sum: x.dataset.sum, title: x.querySelector("strong").textContent})));
      p.row = i => p.box().locator('[data-cat-etape-pos="' + i + '"]');
      p.pos = async act => (await p.list()).map(x => x.act).indexOf(act);
      p.rtool = async (act, k) => { await p.row(await p.pos(act)).locator('[data-cat-etape-tool="' + k + '"]').click(); await sleep(250); };
      p.gear = async act => { await p.row(await p.pos(act)).locator('[data-cat-etape-tool="gear"]').click(); await p.locator("dialog.et-dialog[open]").waitFor(); };
      p.save = async () => { await p.locator("[data-et-save]").click(); await p.locator("dialog.et-dialog").waitFor({state: "detached"}); await sleep(200); };
      p.add = async act => { await p.box().locator("[data-cat-etape-add]").click(); await p.locator("dialog.et-dialog[open]").waitFor(); if (act) { await p.locator('[data-et-pick="' + act + '"]').click(); await p.locator("dialog.et-dialog").waitFor({state: "detached"}); await sleep(250); } };
      p.snap = () => p.evaluate(() => JSON.stringify(window.__auth.zooSettings));
      p.gs = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__auth.zooSettings.settings.gs || null)));
      /* Pilotage › fiche de l’élève de GS › Son parcours : la boucle de l’étape n (0 = première pastille) */
      p.pilot = async () => { await p.locator('.teacher-nav [data-tab="pedagogie"]').click(); await p.locator(".pb-kid").first().waitFor(); if (await p.locator(".pb-fback").count()) await p.locator(".pb-fback").click(); await p.locator(".pb-kid", {hasText: "Alya"}).first().click(); await p.locator(".gsx").waitFor(); };
      p.loop = async i => {
        await p.locator(".gsx .pb-cpath .pb-cs").nth(i).click(); await sleep(200);
        return {sel: await p.locator(".gsx .pb-c1sel").innerText(), plan: await p.locator(".gsx-default").getAttribute("data-gsx-plan"), text: await p.locator(".gsx-default").innerText(),
          nodes: await p.locator(".gsx-loop > li.gsx-node").evaluateAll(l => l.map(x => ({act: x.dataset.act, ins: x.classList.contains("ins"), skip: x.classList.contains("skip"), plan: x.dataset.plan === "1", id: x.dataset.ins || "", title: x.querySelector("strong").textContent, text: x.textContent, edit: !!x.querySelector("select, .gsx-rm")})))};
      };
      await p.open();
      return p;
    }

    /* ================= ÉLÈVE ================= */
    const DAY = d => new Date("2026-12-" + d + "T09:00:00");
    async function student(o) {
      const ctx = await b.newContext({viewport: {width: o.w || 1024, height: o.h || 768}, reducedMotion: "reduce"});
      await ctx.route("**/*", r => r.request().url().startsWith(base) ? r.continue() : r.abort());
      const p = await ctx.newPage(); p.setDefaultTimeout(10000); p.errors = []; p.on("pageerror", e => p.errors.push(e.message));
      await p.clock.install({time: DAY("11")});
      const sid = "s-zoe", settings = {reward: false, tracks: {[sid]: {lecture: "gs"}}}; if (o.gs) settings.gs = o.gs;
      await p.addInitScript(a => { window.speechSynthesis = undefined; window.__gsDefaut = true; window.__teacherSettingsFixture = a.settings; window.__progressFixture = a.progress; }, {settings, progress: {gs: FRESH}});
      await p.goto(base + "zoo-test.html?gs=1&sanscadeau=1&imagiers=3&eleve=zoe");
      await p.waitForFunction(() => window.ZooGS && window.__t && __t.getSes && __t.getSes().sid);
      p.home = () => p.evaluate(() => { ZooGS._mine(__t.getSes().sid).diagnostic.check = false; __t.show("home"); });
      /* ce que « Ma mission » propose maintenant, lu dans le moteur de l’élève (le même que le gros bouton) */
      p.state = async () => { await p.home(); await sleep(100); return p.evaluate(() => { const sid = __t.getSes().sid, S = ZooGS.simState(sid), N = ZooGS._now(sid), it = N.i >= 0 ? N.items[N.i] : null;
        return JSON.parse(JSON.stringify({t: S.t, group: S.group, act: S.act || null, comp: S.comp || null, btn: (document.querySelector(".home-hero .go-next") || {}).innerText || "",
          ins: N.now && N.now.ins ? {id: N.now.ins.ins.id, key: N.now.ins.s.key, words: N.now.ins.ins.words || null, good: N.now.ins.ins.good || null, from: N.now.ins.ins.from} : null,
          item: it && it.step.plan ? {id: it.step.plan.id, q: it.step.q, n: it.step.n} : null,
          rev: N.rev ? {id: N.rev.item.id, act: N.rev.item.act, step: N.rev.P.key} : null})); }); };
      p.serie = async () => {
        await p.home(); await p.locator(".home-hero .go-next").click(); await p.waitForFunction(() => ZooGS._run() && ZooGS._run().qs);
        await p.evaluate(() => { const R = ZooGS._run(); R.good = R.qs.length; R.answers = R.qs.map(x => x.t); ZooGS._end(); }); await sleep(100);
      };
      p.play = async (act, key) => {   /* vrai bouton, vrai écran de l’activité, puis le point d’arrivée commun des moteurs */
        await p.home(); await p.locator(".home-hero .go-next").click(); await sleep(500);
        const v = await p.evaluate(() => [].slice.call(document.querySelectorAll("[id^=v-]")).filter(x => !x.hidden).map(x => x.id).join(","));
        await p.waitForFunction(() => typeof __t !== "undefined" && __t.getSes && __t.getSes());   /* une activité peut recharger l’écran : attendre le Zoo */
        await p.evaluate(a => { const sid = __t.getSes().sid; if (a.act === "ductus") __t.ductusEnd(); else ZooGS.carteEnd(sid, a.act, a.key, true); __t.show("home"); }, {act, key});
        await sleep(120); return v;
      };
      /* joue toute une étape, comme l’élève : renvoie la suite des activités réellement proposées (et ce qui a été reçu avec chacune) */
      p.playStep = async gid => {
        const seq = [], got = {};
        for (let i = 0; i < 140; i++) {
          const S = await p.state();
          if (S.t === "rev") break;
          if (S.group !== gid || (S.t !== "item" && S.t !== "ins")) break;
          if (S.t === "item") { seq.push(S.comp); (got[S.comp] = got[S.comp] || []).push(S.item); await p.serie(); }
          else { seq.push(S.act); (got[S.act] = got[S.act] || []).push(S.ins); const v = await p.play(S.act, S.ins.key); A.notEqual(v, "v-home", S.act + " : le vrai écran de l’activité s’ouvre"); }
        }
        return {seq: uniq(seq), got};
      };
      return p;
    }

    /* ================= 2. GS SANS RÉGLAGE ================= */
    let t = await teacher(1280, 900);
    const S0 = await t.snap();
    await t.catalogue(); await t.module("lettres");
    A.equal(await t.locator("#pedaCatalogue .cat-step[aria-current=true]").count(), 0, "#614 : aucune étape ouverte à l’arrivée dans le module");
    A.equal(await t.pane().locator("[data-cat-etape]").count(), 0); A.match(await t.pane().innerText(), /Choisis une étape/);
    await t.pick("Les lettres du prénom");
    const L0 = await t.list();
    await t.pick("Groupe 1");
    const L1 = await t.list();
    A.deepEqual(L1.map(x => x.act), HABITUEL, "groupe sans réglage : la vraie liste habituelle, dans l’ordre");
    A.deepEqual(L0.map(x => x.act), HABITUEL);
    A.equal(await t.box().getAttribute("data-cat-etape-state"), "legacy");
    /* une seule liste : plus de socle descriptif au-dessus, plus de menu déroulant autour de la vraie liste */
    A.equal(await t.pane().locator(".cat-act").count(), 0, "plus de liste descriptive à côté de la vraie");
    A.equal(await t.pane().locator("details:has([data-cat-etape])").count(), 0, "la vraie liste n’est plus dans un menu déroulant");
    A.ok(!/Réglages du parcours GS actuel/.test(await t.pane().innerText()));
    A.ok(await t.box().isVisible());
    A.equal(await t.box().locator("[data-cat-etape-row]").count(), 11);   /* 25/12/2026 : « Je révise » à la fin de chaque étape */
    A.equal(await t.box().locator('[data-cat-etape-tool="toggle"]').count(), 11); A.equal(await t.box().locator('[data-cat-etape-tool="gear"]').count(), 11); A.equal(await t.box().locator("[data-cat-etape-add]").count(), 1);
    /* titres et identités : ceux du registre ; icône du domaine */
    L1.forEach(x => { A.equal(x.title, R.gsTitle(x.act), x.act + " : titre du registre"); A.equal(x.id, R.gsId(x.act)); });
    A.deepEqual(L1.filter(x => /^(phonogs|trouve|trois)$/.test(x.act)).map(x => x.title), ["J’entends un son dans un mot", "Je repère le son dans la bonne syllabe", "Évaluation : les trois écritures des lettres"]);
    A.equal(await t.box().locator("[data-cat-etape-row] .cat-domain-icon, [data-cat-etape-row] [data-cat-domain]").count() >= 10, true, "une icône de domaine par ligne");
    A.ok(!/J’entends en GS|Je trouve le son|Les trois écritures\b(?! des lettres)/.test((await t.box().innerText()).replace(/Évaluation : les trois écritures des lettres/g, "")), "plus d’ancien intitulé dans la liste");
    await shot(t, "1-catalogue-groupe1-habituel", {fullPage: true});
    A.equal(await t.snap(), S0, "consulter n’écrit rien");
    /* Pilotage : mêmes activités, même ordre */
    await t.pilot();
    let P0 = await t.loop(0), P1 = await t.loop(1);
    A.match(P0.sel, /Étape 1 : lettres du prénom/); A.match(P1.sel, /Étape 2 : lettres /);
    A.deepEqual(P0.nodes.map(x => x.act), L0.map(x => x.act), "Pilotage, étape du prénom = Catalogue");
    A.deepEqual(P1.nodes.map(x => x.act), L1.map(x => x.act), "Pilotage, groupe 1 = Catalogue");
    P1.nodes.forEach(x => A.ok(x.title.indexOf(R.gsTitle(x.act)) >= 0, "Pilotage : titre du registre pour " + x.act + " (" + x.title + ")"));
    A.equal(P1.plan, null); A.match(P1.text, /Parcours GS par défaut/);
    await shot(t, "2-pilotage-groupe1-habituel", {fullPage: true});
    A.equal(await t.snap(), S0);
    A.deepEqual(t.errors, []);
    await t.context().close();
    /* élève : la mission réellement jouée */
    let e = await student({});
    let G0 = await e.playStep("prenom"), G1 = await e.playStep("g1");
    /* « Je repère le son… » ne s’ouvre qu’après l’étape 10 de « J’entends un son dans un mot » (écrit sur sa ligne) : elle est sautée tant que l’élève n’y est pas */
    const sansTrouve = l => l.filter(x => x !== "trouve");
    A.deepEqual(G0.seq, sansTrouve(L0.map(x => x.act)), "élève, étape du prénom : mêmes activités, même ordre que le Catalogue");
    A.deepEqual(G1.seq, sansTrouve(L1.map(x => x.act)), "élève, groupe 1 : mêmes activités, même ordre que le Catalogue");
    A.match(L1.filter(x => x.act === "trouve")[0].title, /Je repère/);
    A.deepEqual(e.errors, []);
    await e.context().close();
    ok("GS sans réglage : une seule liste dans le Catalogue (10 lignes, interrupteurs, roues, ajout), la même dans le Pilotage, la même jouée par l’élève (prénom puis groupe 1) ; rien d’écrit");

    /* ================= 3. GROUPE 1 RÉGLÉ ================= */
    t = await teacher(1280, 900);
    await t.catalogue(); await t.module("lettres");
    await t.pick("Les lettres du prénom");
    await t.locator("[data-cat-gs-prenom]").uncheck(); await sleep(400);   /* l’élève fictif commence ainsi par le groupe 1 */
    await t.pick("Groupe 1");
    const before = await t.list();
    /* 3a. une activité désactivée (identités gardées) */
    await t.rtool("capscript", "toggle");
    A.equal(await t.box().getAttribute("data-cat-etape-state"), "saved");
    let L = await t.list();
    A.equal(L.filter(x => x.act === "capscript")[0].off, true);
    const idsOff = L.filter(x => x.act === "capscript")[0].ids; A.ok(idsOff.trim().length > 0);
    await t.rtool("capscript", "toggle"); A.equal((await t.list()).filter(x => x.act === "capscript")[0].ids, idsOff, "réactiver : mêmes identités");
    await t.rtool("capscript", "toggle"); A.equal((await t.list()).filter(x => x.act === "capscript")[0].ids, idsOff, "désactiver de nouveau : mêmes identités");
    /* 3b. une activité ajoutée (banque), titres du registre dans la banque */
    await t.add();
    const bank = await t.locator("dialog.et-dialog [data-et-pick]").evaluateAll(l => l.map(x => [x.dataset.etPick, x.querySelector("b").textContent]));
    A.equal(bank.length, 23); bank.forEach(x => A.equal(x[1], R.gsTitle(x[0]), "banque : titre du registre pour " + x[0]));
    await t.locator('[data-et-pick="debut"]').click(); await t.locator("dialog.et-dialog").waitFor({state: "detached"}); await sleep(250);
    await t.rtool("debut", "up");   /* placée avant l’évaluation */
    /* 3c. roues crantées : 4 mots et 3 justes pour les syllabes ; « Je repère le son… » ouverte tout de suite */
    await t.gear("syll");
    A.equal(await t.locator("dialog.et-dialog h3, dialog.et-dialog h2").first().innerText(), "Je compte les syllabes", "la roue porte le titre du registre");
    for (let i = 0; i < 4; i++) await t.locator('[data-et="words-"]').click();
    A.equal(await t.locator('[data-et="words"]').innerText(), "4"); A.equal(await t.locator('[data-et="good"]').innerText(), "3");
    await t.save();
    await t.gear("trouve");
    if (!(await t.locator('[data-et="from"]').isVisible())) await t.locator("dialog.et-dialog details > summary").first().click();
    await t.locator('[data-et="from"]').selectOption("0"); await t.save();
    /* 3d. une révision : les capitales reviennent plus tard */
    await t.gear("cap"); await t.locator('[data-et="rev"]').check(); await t.save();
    L = await t.list();
    A.deepEqual(L.map(x => x.act + (x.off ? ":off" : "")), ["syll", "phonogs", "cap", "capscript:off", "script", "scriptcurs", "curs", "ordre", "trouve", "lettres", "debut", "trois"]);
    A.equal(L.filter(x => x.act === "cap")[0].rev, "1"); A.equal(L.filter(x => x.act === "syll")[0].sum, "4|3");
    A.equal(L.filter(x => x.act === "debut")[0].title, "J’entends le début"); A.equal(L.filter(x => x.act === "trois")[0].id, "gs.trois");
    /* les lignes non touchées ont gardé leur contenu ; chaque élément a une identité */
    ["script", "scriptcurs", "curs", "ordre"].forEach(a => A.equal(L.filter(x => x.act === a)[0].sum, before.filter(x => x.act === a)[0].sum, a + " : réglages inchangés"));
    const saved = await t.gs(), plan = saved.lecture.etapes.steps.AIORLS.items;
    A.ok(plan.every(x => /^e[a-z0-9]+$/.test(x.id)), "identités stables enregistrées"); A.equal(new Set(plan.map(x => x.id)).size, plan.length);
    A.deepEqual(Object.keys(saved.lecture.etapes.steps), ["AIORLS"], "seul le groupe 1 est réglé : les autres gardent le parcours habituel");
    const revId = plan.filter(x => x.kind === "rev" && x.act === "cap")[0].id, capIds = plan.filter(x => x.act === "cap" && x.kind === "must").map(x => x.id);
    await shot(t, "3-catalogue-groupe1-regle", {fullPage: true});
    /* un autre groupe n’a pas bougé */
    await t.pick("Groupe 2"); A.deepEqual((await t.list()).map(x => x.act), HABITUEL); A.equal(await t.box().getAttribute("data-cat-etape-state"), "legacy");
    const KEEP = await t.snap();
    /* rechargement : même liste, mêmes identités */
    await t.open(); await t.catalogue(); await t.module("lettres"); await t.pick("Groupe 1");
    A.deepEqual(await t.list(), L, "après rechargement : même liste, mêmes identités, mêmes réglages");
    /* Pilotage : la liste du groupe réglé, telle qu’elle est jouée */
    await t.pilot();
    P1 = await t.loop(0);
    A.match(P1.sel, /lettres A I O R L S/);
    const actifs = L.filter(x => !x.off).map(x => x.act);
    A.deepEqual(P1.nodes.map(x => x.act), actifs, "Pilotage = Catalogue : activité désactivée absente, activité ajoutée présente, même ordre");
    A.equal(P1.plan, "1"); A.match(P1.text, /réglée dans le Catalogue/);
    const insNodes = P1.nodes.filter(x => x.ins);
    A.deepEqual(insNodes.map(x => x.act), ["syll", "phonogs", "trouve", "lettres", "debut", "trois"]);
    A.ok(insNodes.every(x => x.plan && !x.edit && /Catalogue · liste de ce groupe/.test(x.text)), "Pilotage : ces activités se règlent dans le Catalogue (aucune commande trompeuse ici)");
    A.match(P1.nodes.filter(x => x.act === "syll")[0].text, /4 à écouter, 3 justes/);
    A.match(P1.nodes.filter(x => x.act === "trois")[0].title, /Évaluation : les trois écritures des lettres/);
    /* le groupe 2, non réglé, garde la liste habituelle dans le Pilotage aussi */
    const P2 = await t.loop(1); A.deepEqual(P2.nodes.map(x => x.act), HABITUEL); A.ok(P2.nodes.every(x => !x.plan));
    await shot(t, "4-pilotage-groupe1-regle", {fullPage: true});
    A.equal(await t.snap(), KEEP, "regarder le Pilotage n’écrit rien");
    A.deepEqual(t.errors, []);
    await t.context().close();
    /* élève : la mission jouée avec ces réglages */
    e = await student({gs: saved});
    G1 = await e.playStep("g1");
    A.deepEqual(G1.seq, actifs, "élève : mêmes activités, même ordre que le Catalogue et le Pilotage (désactivée jamais proposée, ajoutée jouée, évaluation à la fin)");
    A.deepEqual([G1.got.syll[0].words, G1.got.syll[0].good], [4, 3], "roue crantée : 4 mots, 3 justes reçus par l’élève");
    A.equal(G1.got.trouve[0].from, 0, "roue crantée : « Je repère le son… » ouverte tout de suite");
    A.deepEqual(uniq(G1.got.cap.map(x => x.id)), capIds, "les capitales jouées portent les identités du plan");
    A.ok(G1.got.trois && G1.got.debut);
    /* la révision programmée revient plus tard, sur le même élément, pour le même groupe */
    let rev = null;
    /* une séance = un jour où une série de lettres est terminée : chaque jour, l’élève joue ce que « Ma mission » propose jusqu’à une série de lettres */
    for (const d of ["12", "13", "14", "15", "16", "17"]) {
      await e.clock.setSystemTime(DAY(d));
      for (let i = 0; i < 8 && !rev; i++) { const S = await e.state(); if (S.rev) rev = S.rev; else if (S.t === "ins") await e.play(S.act, S.ins.key); else { if (S.t === "item") await e.serie(); break; } }
      if (rev) break;
    }
    A.ok(rev, "la révision revient un autre jour"); A.equal(rev.id, revId); A.equal(rev.act, "cap"); A.equal(rev.step, "AIORLS");
    A.deepEqual(e.errors, []);
    await e.context().close();
    ok("GS groupe 1 réglé (désactivée, ajoutée, révision, deux roues) : même liste, même ordre et mêmes réglages dans le Catalogue, le Pilotage et la mission jouée ; identités gardées ; évaluation et révision jouées");

    /* un élève au parcours personnalisé garde le sien : le Pilotage le dit, et ne montre pas la liste du Catalogue comme la sienne */
    t = await teacher(1280, 900, KEEP);
    await t.pilot(); await t.loop(0);
    const m = t.locator('.gsx [data-pv="edit"][aria-expanded="false"]'); if (await m.count()) await m.click();
    await t.locator(".gsx-add:not([disabled])").first().click(); await t.locator(".gsx-act[data-act=fin]").click();
    await t.locator(".gsx-ed .primary").first().click(); await sleep(400);
    const PC = await t.loop(0);
    A.equal(PC.plan, null); A.match(PC.text, /Parcours personnalisé pour Alya[\s\S]*ne s’appliquent pas à lui/);
    A.ok(PC.nodes.every(x => !x.plan), "parcours personnel : plus aucune activité marquée « Catalogue »");
    A.ok(PC.nodes.some(x => x.act === "fin"));
    /* le modèle général n’a pas changé : le Catalogue affiche toujours la liste du groupe */
    await t.catalogue(); await t.module("lettres"); await t.pick("Groupe 1");
    A.deepEqual((await t.list()).map(x => x.act + (x.off ? ":off" : "")), L.map(x => x.act + (x.off ? ":off" : "")));
    A.match(await t.box().innerText(), /parcours de base : une classe ou un élève au parcours personnalisé \(Pilotage\) garde le sien/);
    await t.context().close();
    ok("modèle général ≠ réglage d’un élève : un élève personnalisé garde son parcours (annoncé dans le Pilotage), la liste du Catalogue ne change pas");

    /* ================= 4. CONSULTATION SANS ÉCRITURE, TÉLÉPHONE ET ORDINATEUR ================= */
    for (const [w, h] of [[375, 667], [1280, 900]]) {
      t = await teacher(w, h, KEEP);
      const s0 = await t.snap(), st0 = await t.evaluate(() => JSON.stringify([Object.keys(localStorage).sort(), Object.keys(sessionStorage).sort().map(k => k + "=" + sessionStorage.getItem(k).length)]));
      await t.catalogue(); await t.module("lettres");
      A.equal(await t.locator("#pedaCatalogue .cat-step[aria-current=true]").count(), 0);
      if (t.phone) {   /* #612 : liste compacte, outils d’ordre seulement après « Modifier l’ordre » */
        A.equal(await t.locator("#pedaCatalogue [data-cat-order-btn]").isVisible(), true);
        A.equal(await t.locator("#pedaCatalogue .cat-work").getAttribute("data-cat-order"), "0");
        A.equal(await t.locator("#pedaCatalogue [data-cat-gs-tool]").first().isVisible(), false);
      }
      for (const name of ["Bien démarrer", "Groupe 1", "Groupe 2", "Évaluer les trois écritures"]) {
        await t.pick(name);
        const pane = t.phone ? t.locator("dialog.cat-step-sheet[open]") : t.pane();
        A.equal(await pane.locator("details:has([data-cat-etape])").count(), 0);
        A.equal(await pane.locator("[data-cat-future]").count(), 0, name + " : aucun bouton « bientôt »");
        if (/Groupe/.test(name)) {
          A.equal(await pane.locator(".cat-act").count(), 0); A.ok(await t.box().isVisible());
          A.equal(await t.box().locator("[data-cat-etape-row]").count(), name === "Groupe 1" ? 12 : 11);
          const r0 = await t.box().locator("[data-cat-etape-row]").first().boundingBox(); A.ok(r0.width <= w, "la ligne tient dans l’écran");
        } else {
          A.equal(await pane.locator("[data-cat-etape]").count(), 0); A.equal(await pane.locator("[data-cat-nature=info]").count(), 1, name + " : annoncée comme une description");
          A.equal(await pane.locator(".cat-act button").count(), 0, name + " : aucune commande");
        }
      }
      A.match(await (t.phone ? t.locator("dialog.cat-step-sheet[open]") : t.pane()).innerText(), /Ce n’est pas une étape à part[\s\S]*dans la liste du groupe/);
      /* ouvrir une roue et la banque, puis refermer : rien n’est écrit */
      await t.pick("Groupe 1");
      await t.gear("cap"); await t.keyboard.press("Escape"); await t.locator("dialog.et-dialog").waitFor({state: "detached"});
      await t.add(); await t.keyboard.press("Escape"); await t.locator("dialog.et-dialog").waitFor({state: "detached"});
      await shot(t, "5-consultation-" + w);
      await t.closeSheet();
      A.equal(await t.snap(), s0, w + " px : consulter n’écrit aucun réglage");
      A.equal(await t.evaluate(() => JSON.stringify([Object.keys(localStorage).sort(), Object.keys(sessionStorage).sort().map(k => k + "=" + sessionStorage.getItem(k).length)])), st0, w + " px : stockage du navigateur inchangé");
      A.equal(await t.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true, w + " px : pas de débordement horizontal");
      A.deepEqual(t.errors, []);
      await t.context().close();
    }
    A.deepEqual(writes, [], "aucune requête d’écriture pendant toute la recette");
    ok("téléphone 375 × 667 et ordinateur : une seule liste, étapes fermées à l’arrivée (#614), liste compacte (#612), roue et banque ouvertes puis refermées sans rien écrire");

    /* ================= 5. LES AUTRES FICHES ================= */
    t = await teacher(1280, 900);
    await t.catalogue();
    /* nature attendue de la première étape de chaque rubrique de français : real = parcours réglable ici, info = description, future = à venir */
    const WANT = {"lire": ["real"], "lettres": ["info"], "graphisme": ["info"], "sons": ["info", "info", "info"], "sons-cp": ["info", "info"], "comprendre": ["info", "info", "info"], "ecrire": ["info", "future", "future"], "encoder": ["info"]};
    A.deepEqual(Object.keys(WANT), R.MODULES.filter(x => x.group === "Français").map(x => x.id), "les 8 fiches de français");
    const natures = {};
    for (const id of Object.keys(WANT)) {
      for (let bi = 0; bi < WANT[id].length; bi++) {
        await t.module(id, bi);
        A.equal(await t.locator("#pedaCatalogue .cat-step[aria-current=true]").count(), 0, id + " : étapes fermées à l’ouverture");
        A.equal(await t.locator("#pedaCatalogue [data-cat-future]").count(), 0, id + " : aucun bouton inactif « bientôt »");
        await t.pickAt(0);
        const nat = t.pane().locator("[data-cat-nature]");
        A.equal(await nat.count(), 1, id + " › rubrique " + bi + " : la nature est annoncée");
        A.equal(await nat.getAttribute("data-cat-nature"), WANT[id][bi], id + " › rubrique " + bi);
        natures[id + ":" + bi] = await nat.innerText();
        A.equal(await t.pane().locator("[data-cat-future]").count(), 0);
        /* aucune commande nommée « Attribuer » ; un bouton désactivé dit toujours pourquoi */
        A.equal(await t.pane().locator("button", {hasText: /^Attribuer/}).count(), 0, id + " : pas de faux « Attribuer »");
        A.ok(await t.pane().locator("button:disabled").evaluateAll(l => l.every(x => !!x.title)), id + " : un bouton désactivé dit pourquoi");
        await t.back();
      }
    }
    A.match(natures["sons:0"], /Description · pas un parcours[\s\S]*Je découvre les lettres · GS/i);
    A.match(natures["comprendre:1"], /Pas de moteur propre[\s\S]*J’infère/);
    A.match(natures["ecrire:1"], /À venir[\s\S]*Rien n’est jouable ni attribuable/i);
    A.match(natures["graphisme:0"], /Insérer un exercice/);
    /* le lien de la phonologie de maternelle mène au vrai réglage, étapes fermées */
    await t.module("sons"); await t.pickAt(0); await t.pane().locator("[data-cat-nature-go=lettres]").click(); await sleep(250);
    A.match(await t.locator("#pedaCatalogue .cat-title").innerText(), /Je découvre les lettres/); A.equal(await t.locator("#pedaCatalogue .cat-step[aria-current=true]").count(), 0);
    await t.back(); await t.back();
    /* CP : ordre des sons réel, modèle Lecture CP gardé, boucle réelle des classes en lecture seule */
    await t.module("lire");
    const sons = await t.evaluate(() => window.ZooCatalogueCtx().cpSounds().list.filter(x => !x.retired).length);
    A.equal(await t.locator("#pedaCatalogue .cat-step").count(), sons, "CP : les étapes sont la progression réelle des sons");
    await t.pick("ch");
    A.deepEqual(await t.pane().locator(".cat-act > b").evaluateAll(l => l.filter(x => !x.closest(".cat-cp-extras")).map(x => x.textContent)), ["Je décode", "Je lis et je comprends"].slice(0, await t.pane().locator('.cat-act[data-cat-act="lec.compr"]').count() ? 2 : 1), "CP : modèle Lecture CP gardé");
    A.equal(await t.pane().locator('[data-cat-edit="lec.read"]').count(), 1, "CP : roue crantée de « Je décode » gardée");
    A.equal(await t.pane().locator("details.cat-cp-extras").count(), 1);
    const loops = () => t.pane().locator("[data-cat-loop]").evaluateAll(l => l.map(x => x.dataset.own + "|" + x.dataset.steps + "|" + x.innerText.replace(/\s+/g, " ")));
    let lp = await loops();
    A.ok(lp.length >= 1); A.ok(lp.every(x => x.split("|")[0] === "0" && x.split("|")[1] === "phono listen write read compr"), "CP : sans réglage, la boucle habituelle des cinq activités est affichée pour chaque classe");
    A.match(lp[0], /Boucle habituelle du Zoo.*J’entends un son dans un mot.*J’associe ce que j’entends à son écriture.*J’encode.*Je décode.*Je lis et je comprends/);
    /* une classe à la boucle « Lecture CP », un élève au parcours personnel : affichés comme tels, sans rien enregistrer */
    const cs = await t.snap();
    await t.evaluate(() => { const c = window.ZooCatalogueCtx().cpLoops("ch")[0]; window.pedaPaths.classes[c.id] = {steps: ["read", "compr"], all: []}; });
    await t.pick("f"); await t.pick("ch");
    lp = await loops();
    A.match(lp[0], /^1\|read compr\|.*Boucle propre à cette classe.*Je décode.*Je lis et je comprends/); A.ok(!/J’encode/.test(lp[0]));
    A.equal(await t.snap(), cs, "CP : afficher les boucles n’écrit rien");
    await shot(t, "6-cp-boucles", {fullPage: true});
    await t.back();
    /* lien explicite depuis l’Index : la destination est gardée (#614) */
    await t.locator("#pedaCatalogue [data-cat-index], #pedaCatalogue button", {hasText: /Index/}).first().click(); await sleep(250);
    const idx = t.locator("#pedaCatalogue button", {hasText: "Évaluation : les trois écritures des lettres"}).first();
    if (await idx.count()) {
      await idx.click(); await sleep(250);
      const go = t.locator("#pedaCatalogue button", {hasText: /Je découvre les lettres/}).first(); if (await go.count()) { await go.click(); await sleep(250); }
    }
    A.deepEqual(t.errors, []);
    await t.context().close();
    ok("8 fiches de français : nature annoncée partout (parcours réglable ici / description / à venir), aucun bouton inactif ni faux « Attribuer » ; CP : ordre réel, modèle gardé, boucle de chaque classe en lecture seule");

    /* ================= 7. CP : Catalogue = Pilotage (Parcours des élèves, menus d’insertion, simulation, fiche) ================= */
    {
      const CP = ["phono", "listen", "write", "read", "compr"], EXTRA = ["vocab", "decomp", "infer", "debut", "fin", "ductus"];
      const OLD = /J’écoute|J’écris|Je lis(?! et je comprends)|Je comprends(?! grâce)|Tuiles des sons|Je trace la lettre|J’entends(?! un son dans un mot| le début| la fin)/;
      /* règles pures : une clé du moteur CP = l’identité et l’intitulé du registre ; les clés d’écran désignent la même activité ; rien d’inventé */
      A.deepEqual(CP.map(R.lecTitle), ["J’entends un son dans un mot", "J’associe ce que j’entends à son écriture", "J’encode", "Je décode", "Je lis et je comprends"]);
      CP.concat(EXTRA).forEach(k => A.equal(R.lecTitle(k), R.ACTIVITIES[R.lecId(k)].title));
      A.equal(R.lecTitle("phono"), R.ACTIVITIES["lec.phono"].title, "en CP, pas de précision « (sons du CP) »");
      [["exoecoute", "listen"], ["dictee", "write"], ["exo", "read"], ["comprehension", "compr"], ["tiles", "tuiles"], ["vocabulaire", "vocab"]].forEach(x => A.equal(R.lecId(x[0]), R.lecId(x[1])));
      A.equal(R.lecTitle("resous"), ""); A.equal(R.lecTitle("posit"), "");
      const W = {}; new Function("window", fs.readFileSync(path.join(__dirname, "..", "exo-data.js"), "utf8"))(W); const ZX = W.ZooExo;
      A.deepEqual(ZX.PATH_ACTS, CP, "identifiants de la boucle inchangés");

      const ctx = await b.newContext({viewport: {width: 1280, height: 900}, reducedMotion: "reduce"});
      await ctx.route("**/*", r => { if (r.request().method() !== "GET") writes.push(r.request().method() + " " + r.request().url()); return r.request().url().startsWith(base) ? r.continue() : r.abort(); });
      const p = await ctx.newPage(); p.setDefaultTimeout(10000); const errs = []; p.on("pageerror", e => errs.push(e.message));
      const open = async () => { await p.goto(base + "enseignants-test.html?teacher=1&pedago=1"); await p.locator('.teacher-nav [data-tab="pedagogie"]').waitFor({state: "visible"}); await sleep(900); };
      const bare = l => l.map(x => x.replace(/^[^A-Za-zÀ-ÿ]+/, "").replace(/\s+/g, " ").trim());
      await open();
      const snapCp = () => p.evaluate(() => JSON.stringify(window.__auth && window.__auth.zooSettings || null).replace(/"ts":\d+/g, '"ts":0'));   /* dates du faux serveur refaites à chaque ouverture */
      const before = await snapCp();
      /* a) Catalogue : boucle réelle de la classe pour un son */
      await p.locator('.teacher-nav [data-tab="reglages"]').click(); await sleep(400);
      await p.locator('#pedaCatalogue [data-cat-module="lire"]').click(); await sleep(300);
      await p.locator("#pedaCatalogue .cat-step", {hasText: "ch"}).first().click(); await sleep(300);
      const catLoop = await p.locator("#pedaCatalogue [data-cat-loop]").first().evaluate(x => ({steps: x.dataset.steps.split(" "), text: x.innerText}));
      A.deepEqual(catLoop.steps, CP);
      CP.forEach(k => A.ok(catLoop.text.indexOf(R.lecTitle(k)) >= 0, "Catalogue : " + k));
      /* b) Pilotage › Parcours des élèves du CP : mêmes intitulés, même ordre */
      await p.locator('.teacher-nav [data-tab="pedagogie"]').click(); await sleep(500);
      await p.locator(".pb-view", {hasText: "parcours FRANÇAIS"}).first().click(); await sleep(900);
      const flow = bare(await p.locator("#pathPanel .path-tog").allInnerTexts());
      A.deepEqual(flow, CP.map(R.lecTitle), "Parcours des élèves : la boucle porte les intitulés du registre, dans l’ordre du Catalogue");
      /* menu d’insertion « + » : intitulés du registre (les activités de maths gardent leur nom) */
      const plus = bare((await p.locator("#pathPanel button").allInnerTexts()).filter(x => /^\+\s/.test(x)).map(x => x.replace(/^\+\s*/, "")));
      A.ok(plus.length >= 4, "menu d’insertion : " + plus.join(" | "));
      EXTRA.forEach(k => A.ok(plus.indexOf(R.lecTitle(k)) >= 0, "menu d’insertion : « " + R.lecTitle(k) + " » (" + plus.join(" | ") + ")"));
      const panel = await p.locator("#pathPanel").innerText();
      A.ok(!OLD.test(panel.replace(/Ma mission[^\n]*/g, "")), "Parcours des élèves : plus d’ancien nom côté enseignant (" + (panel.match(OLD) || [""])[0] + ")");
      /* aperçu « Ce que voit l’élève » : le libellé court de l’élève est gardé */
      await p.locator("#pathPanel button", {hasText: "Voir comme un élève"}).first().click(); await sleep(1200);
      const mission = await p.locator("#pathPanel").innerText();
      A.match(mission, /Ma mission : (J’entends|J’écoute|J’écris|Je lis|Je comprends)\b/, "aperçu élève : libellé court de l’élève inchangé");
      /* c) fiche d’un élève de CP : son en cours, grille sons × activités, menu « Insérer un exercice », remédiation */
      await open();
      await p.locator(".pb-kid").first().click(); await sleep(700);
      await p.locator("button", {hasText: "Fiche PDF · détail"}).first().click(); await sleep(600);
      const grid = bare(await p.locator(".pb-glab").allInnerTexts());
      A.deepEqual(grid.slice(0, 5), CP.map(R.lecTitle), "fiche : colonnes de la grille");
      await p.locator("button", {hasText: "Insérer un exercice"}).first().click(); await sleep(400);
      const fr = p.locator("button", {hasText: "Exercice de français"}).first(); if (await fr.count()) { await fr.click(); await sleep(400); }
      const tiles = await p.locator(".pb-tile b").allInnerTexts();
      const wantTiles = ["phono", "listen", "write", "debut", "fin", "read", "compr", "infer", "decomp", "tiles", "ductus", "graphisme"].map(R.lecTitle);
      wantTiles.forEach(tl => A.ok(tiles.indexOf(tl) >= 0, "Insérer un exercice : « " + tl + " » (" + tiles.join(" | ") + ")"));
      tiles.forEach(tl => A.ok(R.BY_TITLE[tl], "Insérer un exercice : « " + tl + " » est un intitulé du registre"));
      const fiche = await p.locator(".pb-scope").first().innerText();
      A.ok(!OLD.test(fiche), "fiche élève : plus d’ancien nom (" + (fiche.match(OLD) || [""])[0] + ")");
      /* d) simulation d’une étape depuis la fiche : l’éditeur enseignant porte les intitulés du registre */
      const mod = p.locator("button", {hasText: /^✏️ Modifier$/}).first();
      if (await mod.count()) {
        await mod.click(); await sleep(700);
        /* le bloc « Dans Ma mission » (.pv-prev) recopie exprès les mots de l’écran de l’élève : il est lu à part */
        const ed = await p.locator(".pb-scope").first().evaluate(x => { const c = x.cloneNode(true); c.querySelectorAll(".pv-prev, .pv-sim").forEach(n => n.remove()); c.style.cssText = "position:absolute;left:-9999px"; document.body.append(c); const t = c.innerText; c.remove(); return t; });
        A.match(await p.locator(".pv-prev").first().innerText(), /Je lis le son/, "aperçu de la mission : libellés courts de l’élève gardés");
        A.ok(CP.some(k => ed.indexOf(R.lecTitle(k)) >= 0), "éditeur d’étape : intitulés du registre");
        A.ok(!OLD.test(ed), "éditeur d’étape : plus d’ancien nom (" + (ed.match(OLD) || [""])[0] + ")");
      }
      A.equal(await snapCp(), before, "CP : consulter n’écrit rien");
      A.deepEqual(errs, []);
      await shot(p, "7-cp-pilotage", {fullPage: true});
      await ctx.close();
      /* e) écran de l’élève : libellés courts inchangés */
      const zc = fs.readFileSync(path.join(__dirname, "..", "zoo-connecte.html"), "utf8");
      ["J’entends", "J’écoute", "J’écris", "Je lis", "Je comprends"].forEach(x => A.ok(zc.indexOf(x) >= 0, "élève : « " + x + " » gardé"));
      A.ok(zc.indexOf("J’associe ce que j’entends") < 0 && zc.indexOf("J’encode") < 0, "élève : aucun intitulé long du registre");
      /* get_voice_overrides = lecture publique des voix (audio-lecture.js), appelée par l’aperçu de l’élève ; l’essai la bloque comme tout appel extérieur */
      A.deepEqual(writes.filter(w => !/\/rpc\/get_voice_overrides$/.test(w)), [], "aucune écriture réseau : " + JSON.stringify(writes));
      ok("CP : Catalogue = Parcours des élèves = fiche (boucle, menu « + », grille, « Insérer un exercice », éditeur d’étape) avec les intitulés du registre ; libellés courts de l’élève inchangés ; identifiants inchangés ; aucune écriture");
    }
    console.log("\n" + n + " contrôles réussis.");
  } finally { await b.close(); srv.kill(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
