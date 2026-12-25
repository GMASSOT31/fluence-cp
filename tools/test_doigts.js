/* « Je reconnais un nombre sur les doigts » : les vrais écrans, avec les faux serveurs (aucun élève réel, tout accès hors de 127.0.0.1 est coupé).
   Lancer : python3 tools/build_test_pages.py && node tools/test_doigts.js     (CAPTURES=dossier pour garder les images)
   1) GS, parcours habituel : la mission propose l’étape à sa place, démonstration, série de 1 à 3, consigne dite, réponse jamais écrite ni dite,
      deux séries réussies = étape validée (règle de « compter »), une roue par série réussie, aucune pièce ;
   2) erreurs : croix rouge, bonne réponse en vert, explication avec les mains, voix encourageante ; double toucher sans effet ;
      série quittée = rien d’écrit ; deux séries ratées = aide (un choix de moins, mains toujours visibles) ; de 1 à 10 : toutes les
      configurations sont montrées (1 et 10 compris), images chargées ;
   3) « d’un coup d’œil » : les mains se cachent sans chronomètre, « Revoir » sans pénalité ;
   4) pas de rattrapage, parcours réglé (avec et sans l’activité), départ du test de positionnement, récompenses coupées ;
   5) CP : l’activité ajoutée au parcours, série rangée avec l’addition, « Suivant » après une erreur ;
   6) tailles 320, 375, 430 px et tablette : rien ne dépasse, mains grandes, boutons d’au moins 44 px ;
   7) enseignant : Catalogue (ligne unique, « ▶ Essayer » GS et CP sans écriture, roue), réglages de GS, fiche d’un élève, mode Simple. */
const A = require("node:assert/strict"), { chromium } = require("playwright"), { spawn } = require("node:child_process"), path = require("node:path"), fs = require("node:fs");
const PORT = 8899, BASE = "http://127.0.0.1:" + PORT + "/", sleep = ms => new Promise(r => setTimeout(r, ms));
const SHOTS = process.env.CAPTURES || "";
let n = 0; const ok = t => console.log("OK " + (++n) + " " + t);
const shot = async (p, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, name + ".png") }); } };
const NUMS = ["zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix"];
const GSKEYS = ["chiffres-r1-2", "chiffres-r1-3", "ordre-r1-3", "denombre-r1-2", "denombre-r1-3"];
const VAL = { r: 2, q: 20, c: 19, n: 2, ok: 0, ko: 0, aid: false, val: "2026-11-20T08:00:00+00" };
const gsDone = keys => { const o = {}; keys.forEach(k => { o[k] = VAL; }); return o; };
const GS_TEACHER = { sfx: true, tracks: { s1: { calcul: "gs" } } };

async function student(b, url, o) {
  o = o || {};
  const ctx = await b.newContext({ viewport: { width: o.w || 1024, height: o.h || 768 }, deviceScaleFactor: 1, hasTouch: (o.w || 1024) < 900, reducedMotion: "reduce" });
  const p = await ctx.newPage(); p.errs = []; p.setDefaultTimeout(12000);
  p.on("pageerror", e => p.errs.push(e.message));
  await p.route("**/*", r => r.request().url().startsWith(BASE) ? r.continue() : r.abort());
  await p.addInitScript(fx => {
    window.__said = [];
    if (fx) window.__labFixture = fx;
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    const stub = { speak(u) { window.__said.push(u.text); if (u.onend) setTimeout(u.onend, 20); }, cancel() {}, getVoices() { return []; }, speaking: false, pending: false, addEventListener() {} };
    Object.defineProperty(window, "speechSynthesis", { value: stub, configurable: true });
  }, o.fx || null);
  await p.goto(BASE + url); await sleep(1500);
  /* les nombres sont dits par les enregistrements du Zoo (audio/gs.*) : on note aussi les clips joués */
  await p.evaluate(() => { if (!window.Howl) return; const o = window.Howl.prototype.play; window.Howl.prototype.play = function (k) { if (typeof k === "string") window.__said.push("clip " + k); return o.apply(this, arguments); }; });
  p.close2 = () => ctx.close();
  return p;
}
const view = p => p.evaluate(() => document.getElementById("view").innerText.replace(/\s+/g, " "));
const sent = p => p.evaluate(() => (window.__lab.sent || []).map(x => [x.p_activity, x.p_level, x.p_correct, x.p_total, x.p_stats || null]));
const labGs = p => p.evaluate(() => JSON.parse(JSON.stringify(window.__lab.me.gs || {})));

/* une série GS jouée question par question ; pick(q, i) → true = bonne réponse, false = erreur ; each(p, état) = contrôles sur chaque question */
async function playGs(p, pick, each) {
  const log = []; let fresh = 0;
  for (let i = 0; i < 400; i++) {
    await sleep(250);
    const st = await p.evaluate(() => {
      const R = window.ZooGSCalc._run(); if (!R || !R.qs) return { end: true };
      const go = [].find.call(document.querySelectorAll("#view button"), x => /À moi de jouer/.test(x.textContent));
      if (go && !R.n) { if (go.disabled) return { wait: 1 }; const t = document.getElementById("view").innerText.replace(/\s+/g, " "); go.click(); return { demo: t }; }
      const q = R.qs[R.n - 1], bs = [].slice.call(document.querySelectorAll("#view .dg-pick, #view .dg-mark"));
      if (!q || !bs.length || bs.some(x => x.disabled || x.getAttribute("aria-disabled") === "true")) return { wait: 1 };
      const stage = document.querySelector("#view .dg-stage"), card = document.querySelector("#view .gc-card");
      return { n: R.n, q: q, good: R.good, aid: !!R.aid, hid: !!(stage && stage.classList.contains("hid")), peek: !!document.querySelector("#view .dg-peek"),
        imgs: [].map.call(document.querySelectorAll("#view img"), im => ({ src: im.getAttribute("src"), alt: im.getAttribute("alt"), hidden: im.getAttribute("aria-hidden"), w: im.naturalWidth, shown: im.getBoundingClientRect().height })),
        labels: [].map.call(document.querySelectorAll("#view [aria-label]"), x => x.getAttribute("aria-label")), stageText: stage ? stage.innerText : "", cardText: card ? card.innerText.replace(/\s+/g, " ") : "",
        choices: bs.map(x => x.textContent), said: window.__said.slice(-4), timer: !!document.querySelector("#view [class*=timer], #view [class*=chrono], #view progress") };
    });
    if (st.end) break;
    if (st.demo) { log.demo = st.demo; continue; }
    if (st.wait || (log.length && log[log.length - 1].n === st.n)) continue;
    if (!fresh || fresh !== st.n) { fresh = st.n; await sleep(450); i--; continue; }   /* la voix parle juste après l’affichage : on relit l’écran une fois la consigne dite */
    if (each) await each(p, st);
    const right = pick(st.q, log.length) !== false;
    st.right = right; log.push(st);
    await p.evaluate(([q, right]) => { const bs = [].slice.call(document.querySelectorAll("#view .dg-pick, #view .dg-mark")), i = q.opts.findIndex(v => right ? v === q.t : v !== q.t); bs[i].click(); }, [st.q, right]);
    if (!right && pick.after) await pick.after(p, st);
  }
  await sleep(700);
  return log;
}
/* contrôles communs à toute question : image chargée, texte de remplacement vide, la réponse n’est écrite nulle part hors des choix */
function checkQ(st) {
  const q = st.q;
  A.ok(st.imgs.length >= 1 || q.kind === "autant", "des mains sont montrées"); A.ok(!st.timer, "aucun chronomètre visible");
  st.imgs.forEach(im => { A.match(im.src, /^img\/doigts\/doigts-(10|[1-9])\.png\?v=\d+$/); A.equal(im.alt, "", "texte de remplacement vide (la réponse n’y est pas)"); A.equal(im.hidden, "true"); A.ok(im.w > 100, "image chargée : " + im.src); });
  st.labels.forEach(l => A.ok(/^(Nombre \d+|Choix [1-4]|Des mains qui montrent des doigts levés|Revoir les mains|Écouter la consigne|Réécouter)$/.test(l) || !/\d/.test(l), "nom accessible sans la réponse : " + l));
  if (q.kind === "combien") {
    A.deepEqual(st.choices, q.opts.map(String)); A.ok(!/\d/.test(st.stageText), "aucun nombre écrit près des mains");
    A.deepEqual(st.imgs.map(im => im.src.replace(/\?.*/, "")), ["img/doigts/doigts-" + q.t + ".png"]);
  } else if (q.kind === "montre") {
    A.deepEqual(st.imgs.map(im => im.src.replace(/\?.*/, "")), q.opts.map(v => "img/doigts/doigts-" + v + ".png"));
    A.deepEqual(st.labels.filter(l => /^Choix/.test(l)), q.opts.map((v, i) => "Choix " + (i + 1)), "les choix sont nommés par leur place, pas par leur nombre");
    A.ok(!/\d/.test(st.cardText.replace(/\d+ sur \d+/g, "")), "GS : le nombre demandé est dit, pas écrit");
  } else {
    A.deepEqual(st.imgs.map(im => im.src.replace(/\?.*/, "")), ["img/doigts/doigts-" + q.t + ".png"]); A.ok(!/\d/.test(st.cardText.replace(/\d+ sur \d+/g, "")), "aucun nombre écrit");
  }
  const spoken = st.said.join(" | ");
  if (q.kind === "combien") { A.match(spoken, /Combien de doigts sont levés/); A.ok(!new RegExp("\\b" + NUMS[q.t] + "\\b").test(st.said[st.said.length - 1]) && !/\d/.test(st.said[st.said.length - 1]), "la consigne ne dit pas la réponse"); }
  if (q.kind === "montre") { A.match(spoken, /Touche les mains qui montrent/); A.ok(new RegExp("(^|\\D)" + q.t + "(\\D|$)|" + NUMS[q.t]).test(spoken), "le nombre demandé est dit : " + spoken); }
  if (q.kind === "autant") A.match(spoken, /autant d’animaux que de doigts levés/);
}

(async () => {
  const srv = spawn("python3", ["-m", "http.server", String(PORT), "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")], { stdio: "ignore" });
  await sleep(800);
  const b = await chromium.launch();
  try {
    /* ---------- 1 : GS, parcours habituel, étape de 1 à 3 ---------- */
    let p = await student(b, "labo-calcul-test.html?gs=1&gsrit=1", { fx: { me: { gs: gsDone(GSKEYS) }, teacher: GS_TEACHER } });
    A.match(await view(p), /Ma mission : les nombres sur les doigts/);
    A.equal(await p.locator("#view .home-next").count(), 1, "un seul gros bouton"); await shot(p, "gs-mission");
    await p.locator("#view .home-next").click();
    const seenHands = {}, kinds = {};
    let log = await playGs(p, () => true, async (pp, st) => { checkQ(st); st.imgs.forEach(im => { seenHands[im.src.replace(/\D+(\d+)\.png.*/, "$1")] = 1; }); kinds[st.q.kind] = 1; });
    A.match(log.demo || "", /Regarde et écoute/, "démonstration la première fois");
    A.equal(log.length, 10); A.deepEqual(Object.keys(seenHands).sort(), ["1", "2", "3"], "de 1 à 3 seulement"); A.deepEqual(Object.keys(kinds).sort(), ["autant", "combien", "montre"]);
    log.forEach(st => A.ok(st.q.t >= 1 && st.q.t <= 3));
    let S = await sent(p); A.deepEqual(S.map(x => x.slice(0, 4)), [["gs", "denombre-dg1", 10, 10]], "série rangée par le serveur avec « compter »");
    let G = await labGs(p); A.ok(G["denombre-dg1"] && !G["denombre-dg1"].val && G["denombre-dg1"].ok === 1, "une série réussie ne suffit pas (règle des deux séries)");
    A.match(await view(p), /roue/i, "une roue par série réussie"); A.equal(await p.evaluate(() => window.__lab.me.gsw), 1);
    A.ok(!S[0][4] || !S[0][4].coins, "aucune pièce demandée pour la série (la roue garde son tirage habituel)");
    await p.evaluate(() => window.ZooGSCalc.start()); await sleep(400);   /* la mission relance la même étape */
    log = await playGs(p, () => true, async (pp, st) => checkQ(st));
    A.ok(!log.demo, "démonstration une seule fois"); A.equal(log.length, 10);
    G = await labGs(p); A.ok(G["denombre-dg1"].val, "deux séries réussies d’affilée : étape validée");
    A.equal(await p.evaluate(() => { const N = window.ZooGSCalc.now(); return N.its[N.i].step.key; }), "compare-r1", "puis la suite du palier");
    A.deepEqual(p.errs, []); await p.close2();
    ok("GS, de 1 à 3 : mission, démonstration, trois sortes de questions, réponse jamais écrite ni dite, validation en deux séries, roue sans pièce");

    /* ---------- 2 : erreurs, double toucher, série quittée, aide ---------- */
    p = await student(b, "labo-calcul-test.html?gs=1&gsrit=1", { w: 375, h: 667, fx: { me: { gs: gsDone(GSKEYS) }, teacher: GS_TEACHER } });
    await p.evaluate(() => window.ZooGSCalc.start(null, "denombre-dg3")); await sleep(400);
    const wrong = {}, seen10 = {}; let shots2 = {};
    const pick = (q, i) => i >= 6;   /* six erreurs puis quatre réussites : 4 sur 10 */
    pick.after = async (pp, st) => {
      const k = st.q.kind; await sleep(350);
      const s = await pp.evaluate(() => { const bs = [].slice.call(document.querySelectorAll("#view .dg-pick, #view .dg-mark")), w = document.querySelector("#view .dg-why");
        return { bad: bs.filter(x => x.classList.contains("bad")).length, good: bs.filter(x => x.classList.contains("good")).map(x => bs.indexOf(x)), off: bs.filter(x => x.classList.contains("off")).length,
          why: w ? w.innerText.replace(/\s+/g, " ") : "", whyImgs: w ? [].map.call(w.querySelectorAll("img"), im => im.getAttribute("src").replace(/\?.*/, "")) : [], said: window.__said.slice(-1)[0], n: window.ZooGSCalc._run().n, g: window.ZooGSCalc._run().good }; });
      A.equal(s.bad, 1, "le choix touché est barré"); A.deepEqual(s.good, [st.q.opts.indexOf(st.q.t)], "la bonne réponse est montrée");
      A.ok(new RegExp("(^|\\D)" + st.q.t + "(\\D|$)").test(s.why), "l’explication écrit le nombre : " + s.why);
      if (st.q.t > 5) A.match(s.why, new RegExp("5 et " + (st.q.t - 5)));
      if (k !== "montre") A.deepEqual(s.whyImgs, ["img/doigts/doigts-" + st.q.t + ".png"], "l’explication remontre les mains"); else A.equal(s.off, st.q.opts.length - 2, "les autres choix s’effacent");
      A.match(s.said, /^Presque ! Regarde : /, "voix encourageante"); A.match(s.said, new RegExp(NUMS[st.q.t]));
      if (!shots2[k]) { shots2[k] = 1; await shot(pp, "gs-erreur-" + k + "-375"); }
      /* double toucher pendant l’explication : rien ne bouge */
      await pp.evaluate(() => { [].forEach.call(document.querySelectorAll("#view .dg-pick, #view .dg-mark"), x => { x.click(); x.click(); }); });
      const s2 = await pp.evaluate(() => ({ n: window.ZooGSCalc._run().n, g: window.ZooGSCalc._run().good }));
      A.deepEqual(s2, { n: s.n, g: s.g }, "un second toucher ne compte pas"); wrong[k] = 1;
    };
    log = await playGs(p, pick, async (pp, st) => { checkQ(st); st.imgs.forEach(im => { seen10[im.src.replace(/\D+(\d+)\.png.*/, "$1")] = 1; }); if (st.q.t === 1 || st.q.t === 10 || [3, 4, 6, 8, 9].includes(st.q.t)) await shot(pp, "gs-" + st.q.kind + "-" + st.q.t + "-375"); });
    A.equal(log.length, 10); A.ok(wrong.combien, "erreur vue sur « combien »");
    for (let v = 1; v <= 10; v++) A.ok(seen10[String(v)], "configuration montrée : " + v);
    S = await sent(p); A.deepEqual(S[0].slice(0, 4), ["gs", "denombre-dg3", 4, 10]); A.match(await view(p), /Presque/); A.ok(!/roue/i.test(await view(p)), "série ratée : pas de roue");
    /* série quittée : rien d’écrit */
    await p.evaluate(() => window.ZooGSCalc.start(null, "denombre-dg3")); await sleep(600);
    for (let i = 0; i < 30 && !(await p.evaluate(() => { const R = window.ZooGSCalc._run(); return R && R.n >= 1; })); i++) { await p.evaluate(() => { const go = [].find.call(document.querySelectorAll("#view button"), x => /À moi de jouer/.test(x.textContent)); if (go && !go.disabled) go.click(); }); await sleep(300); }
    await p.locator("#view .exo-quit").click(); await sleep(300);
    const qb = p.locator("#view .gc-quit button", { hasText: /arrête/i }); if (await qb.count()) { await qb.first().click(); await sleep(500); }
    A.equal((await sent(p)).length, 1, "série quittée : rien n’est envoyé");
    /* deuxième série ratée → l’aide s’active */
    await p.evaluate(() => window.ZooGSCalc.start(null, "denombre-dg3")); await sleep(400);
    await playGs(p, (q, i) => i >= 7);
    G = await labGs(p); A.ok(G["denombre-dg3"].aid, "deux séries ratées : aide activée (comme les autres activités de GS)");
    await p.evaluate(() => window.ZooGSCalc.start(null, "denombre-dg3")); await sleep(400);
    log = await playGs(p, () => true, async (pp, st) => { A.ok(st.aid); A.ok(st.q.opts.length <= 3, "aide : un choix de moins"); A.ok(!st.q.flash && !st.peek); });
    S = await sent(p); A.equal(S[S.length - 1][4].aid, true, "série aidée signalée au serveur"); G = await labGs(p); A.ok(!G["denombre-dg3"].val, "une série aidée ne valide jamais");
    A.deepEqual(p.errs, []); await p.close2();
    ok("erreurs : croix, bonne réponse en vert, mains et nombre expliqués, « Presque ! Regarde… » ; double toucher sans effet ; série quittée non gardée ; aide après deux séries ratées ; 1 à 10 montrés");

    /* ---------- 3 : d’un coup d’œil ---------- */
    p = await student(b, "labo-calcul-test.html?gs=1&gsrit=1", { w: 430, h: 932, fx: { me: { gs: gsDone(GSKEYS) }, teacher: GS_TEACHER } });
    await p.evaluate(() => window.ZooGSCalc.start(null, "denombre-dg2f")); await sleep(400);
    let hidSeen = 0, peeked = 0;
    log = await playGs(p, () => true, async (pp, st) => {
      checkQ(st); A.equal(st.q.kind, "combien"); A.equal(st.q.flash, 2500); A.ok(st.peek, "bouton « Revoir »");
      if (st.n <= 2) {
        if (st.n === 1) { A.ok(st.said.some(t => /les mains vont se cacher/.test(t)), "la première consigne prévient l’élève"); await shot(pp, "gs-coupdoeil-visible-430"); }
        for (let k = 0; k < 40 && !(await pp.evaluate(() => document.querySelector("#view .dg-stage").classList.contains("hid"))); k++) await sleep(200);
        A.ok(await pp.evaluate(() => document.querySelector("#view .dg-stage").classList.contains("hid")), "les mains se cachent"); hidSeen++;
        A.equal(await pp.evaluate(() => getComputedStyle(document.querySelector("#view .dg-stage img")).visibility === "hidden" || getComputedStyle(document.querySelector("#view .dg-stage img")).opacity === "0" || document.querySelector("#view .dg-stage img").getBoundingClientRect().height === 0 || getComputedStyle(document.querySelector("#view .dg-stage img")).display === "none"), true, "mains vraiment invisibles");
        if (st.n === 1) await shot(pp, "gs-coupdoeil-cache-430");
        if (st.n === 2) { await pp.locator("#view .dg-peek").click(); await sleep(150); A.ok(!(await pp.evaluate(() => document.querySelector("#view .dg-stage").classList.contains("hid"))), "« Revoir » remontre les mains"); peeked++; }
      }
    });
    A.equal(log.length, 10); A.equal(hidSeen, 2); A.equal(peeked, 1);
    S = await sent(p); A.deepEqual(S[0].slice(0, 4), ["gs", "denombre-dg2f", 10, 10], "revoir les mains ne pénalise pas");
    A.deepEqual(p.errs, []); await p.close2();
    ok("d’un coup d’œil : annonce, mains cachées après quelques secondes sans chronomètre, « Revoir » libre et sans pénalité");

    /* ---------- 4 : pas de rattrapage, parcours réglés, départ, récompenses coupées ---------- */
    const r1 = await (async () => { const q = await student(b, "labo-calcul-test.html?gs=1&gsrit=1"); const k = await q.evaluate(() => { const D = window.ZooGSData; return D.calcPath(D.calcConfig(null)).filter(x => x.step.range === 1 && x.comp !== "doigts").map(x => x.step.key); }); await q.close2(); return k; })();
    p = await student(b, "labo-calcul-test.html?gs=1&gsrit=1", { fx: { me: { gs: gsDone(r1) }, teacher: GS_TEACHER } });
    A.equal(await p.evaluate(() => { const N = window.ZooGSCalc.now(); return N.its[N.i].step.key; }), "chiffres-r2-2", "palier 1 à 3 déjà fini : ses doigts ne sont pas rattrapés");
    A.ok(!(await p.evaluate(() => window.ZooGSCalc.live().some(x => x.step.key === "denombre-dg1"))) && (await p.evaluate(() => window.ZooGSCalc.live().some(x => x.step.key === "denombre-dg2"))));
    await p.close2();
    p = await student(b, "labo-calcul-test.html?gs=1&gsrit=1", { fx: { me: { gs: gsDone(r1) }, teacher: { sfx: true, tracks: { s1: { calcul: "gs" } }, calcPaths: { students: { s1: { steps: ["nombres", "addition"] } } } } } });
    let seq = await p.evaluate(() => window.__t && window.__t.missionSeq ? window.__t.missionSeq() : null);
    const mission = async pp => pp.evaluate(() => document.getElementById("view").innerText.replace(/\s+/g, " "));
    A.ok(!/doigts/i.test(await mission(p)), "parcours de l’élève sans l’activité : elle n’est pas imposée");
    await p.close2();
    p = await student(b, "labo-calcul-test.html?gs=1&gsrit=1", { fx: { me: { gs: gsDone(r1) }, teacher: { sfx: true, tracks: { s1: { calcul: "gs" } }, calcPaths: { students: { s1: { steps: ["nombres", "doigts"] } } } } } });
    A.match(await mission(p), /doigts/i, "parcours de l’élève avec l’activité : son bloc est proposé après les nombres du palier");
    await shot(p, "gs-parcours-regle-mission");
    await p.close2();
    p = await student(b, "labo-calcul-test.html?gs=1&gsrit=1&simple=nombres&departn=chiffres_r2_2");
    A.equal(await p.evaluate(() => { const N = window.ZooGSCalc.now(); return N.its[N.i].step.key; }), "chiffres-r2-2", "départ du positionnement respecté");
    A.ok(!(await p.evaluate(() => { const N = window.ZooGSCalc.now(); return N.its.slice(N.i).some(x => x.step.key === "denombre-dg1"); })), "les doigts d’avant le départ ne reviennent pas");
    await p.close2();
    p = await student(b, "labo-calcul-test.html?gs=1&gsrit=1&sansrecompense=1", { fx: { me: { gs: gsDone(GSKEYS) }, teacher: { sfx: true, reward: false, tracks: { s1: { calcul: "gs" } } } } });
    await p.locator("#view .home-next").click(); await playGs(p, () => true);
    A.ok(!/roue/i.test(await view(p)), "récompenses coupées : pas de roue"); A.deepEqual(p.errs, []); await p.close2();
    ok("pas de rattrapage ; parcours réglé sans l’activité = non imposée, avec = proposée ; départ du positionnement respecté ; récompenses coupées respectées");

    /* ---------- 5 : CP ---------- */
    p = await student(b, "labo-calcul-test.html?parcours=nombres_doigts_addition", { w: 375, h: 667, fx: { me: { levels: { "nombres:n0": { ok: 1, r: 1 } } } } });
    A.match(await view(p), /Je reconnais un nombre sur les doigts/); await shot(p, "cp-mission-375");
    await p.locator("#view .go-next").first().click(); await sleep(1000);
    let cpN = 0, cpWrong = 0, cpSaid = -1;
    for (let i = 0; i < 200; i++) {
      await sleep(250);
      const st = await p.evaluate(() => {
        const c = document.querySelector("#view .cm-card"); if (!c) return { end: 1 };
        const nx = [].find.call(c.querySelectorAll("button"), x => /Suivant|Continuer/.test(x.textContent)); if (nx) { nx.click(); return { next: 1 }; }
        const bs = [].slice.call(c.querySelectorAll(".dg-pick, .dg-mark")); if (!bs.length || bs.some(x => x.disabled || x.getAttribute("aria-disabled") === "true")) return { wait: 1 };
        const stage = c.querySelector(".dg-stage"), img = stage && stage.querySelector("img"), t = img ? Number(img.getAttribute("src").replace(/\D+(\d+)\.png.*/, "$1")) : null;
        return { kind: c.querySelector(".dg-mark") ? "combien" : stage ? "autant" : "montre", t: t, texts: bs.map(x => x.textContent), counts: bs.map(x => x.querySelectorAll("i").length), srcs: bs.map(x => { const im = x.querySelector("img"); return im ? Number(im.getAttribute("src").replace(/\D+(\d+)\.png.*/, "$1")) : 0; }),
          said: window.__said.slice(-1)[0] || "", nsaid: window.__said.length, alts: [].map.call(c.querySelectorAll("img"), im => im.getAttribute("alt")) };
      });
      if (st.end) break; if (st.next) { cpSaid = -1; continue; } if (st.wait) continue;
      if (cpSaid < 0) { cpSaid = st.nsaid; await sleep(500); continue; }   /* on laisse la voix dire la consigne, puis on relit */
      st.alts.forEach(a => A.equal(a, "")); cpN++;
      if (st.kind !== "montre") A.ok(!/\d/.test(st.said) && !NUMS.slice(1).some(w => new RegExp("\\b" + w + "\\b").test(st.said.replace(/\bun (animal|nombre)/g, ""))), "la consigne ne dit pas la réponse : " + st.said);
      const makeWrong = cpN === 2;
      let idx;
      if (st.kind === "combien") idx = st.texts.findIndex(x => (Number(x) === st.t) !== makeWrong);
      else if (st.kind === "autant") idx = st.counts.findIndex(c => (c === st.t) !== makeWrong);
      else { A.match(st.said, /^Touche les mains qui montrent /); const want = NUMS.findIndex((w, k) => k && new RegExp("montrent " + w + "\\.").test(st.said)); A.ok(want >= 1, "nombre demandé dit : " + st.said); idx = st.srcs.findIndex(v => (v === want) !== makeWrong); }
      A.ok(idx >= 0, "choix trouvé (" + st.kind + ")");
      await p.evaluate(k => document.querySelectorAll("#view .cm-card .dg-pick, #view .cm-card .dg-mark")[k].click(), idx);
      if (makeWrong) { await sleep(300); cpWrong++; A.equal(await p.locator("#view .cm-card .dg-why").count(), 1, "explication après l’erreur"); A.ok(await p.locator("#view .cm-card button", { hasText: "Suivant" }).count(), "« Suivant » : l’élève avance quand il est prêt"); await shot(p, "cp-erreur-375"); }
    }
    A.equal(cpN, 10); A.equal(cpWrong, 1);
    S = await sent(p); A.deepEqual(S[0].slice(0, 4), ["addition", "qg5", 9, 10], "série rangée par le serveur avec l’addition");
    A.ok(await p.evaluate(() => !!window.__lab.me.levels["addition:qg5"]));
    A.deepEqual(p.errs, []); await p.close2();
    p = await student(b, "labo-calcul-test.html", { fx: { me: { levels: { "nombres:n0": { ok: 1, r: 1 } } } } });
    A.ok(!/doigts/i.test(await view(p)), "parcours CP habituel : l’activité n’est pas ajoutée d’office"); await p.close2();
    ok("CP : activité ajoutée au parcours, 10 questions, une erreur expliquée puis « Suivant », série rangée « addition:qg5 » ; parcours habituel inchangé");

    /* ---------- 6 : tailles d’écran ---------- */
    for (const [w, h, tag] of [[320, 568, "320"], [375, 667, "375"], [430, 932, "430"], [768, 1024, "ipad"], [1024, 768, "ipad-paysage"]]) {
      p = await student(b, "labo-calcul-test.html?gs=1&gsrit=1", { w, h, fx: { me: { gs: gsDone(GSKEYS) }, teacher: GS_TEACHER } });
      await p.evaluate(() => window.ZooGSCalc.start(null, "denombre-dg3")); await sleep(400);
      const done = {};
      await playGs(p, () => true, async (pp, st) => {
        const k = st.q.kind + (st.q.t > 5 ? "2" : "1"); if (done[k]) return; done[k] = 1;
        const m = await pp.evaluate(() => { const v = document.getElementById("view"), bs = [].slice.call(v.querySelectorAll(".dg-pick, .dg-mark")), imgs = [].slice.call(v.querySelectorAll(".dg-stage img, .dg-pick img")), box = x => { const r = x.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height }; };
          return { over: document.documentElement.scrollWidth - window.innerWidth, bs: bs.map(box), imgs: imgs.map(box), W: window.innerWidth, H: window.innerHeight, sh: document.documentElement.scrollHeight }; });
        A.ok(m.over <= 1, "rien ne dépasse en largeur (" + tag + ", " + k + ")");
        m.bs.forEach(r => { A.ok(r.l >= -1 && r.r <= m.W + 1, "choix dans l’écran"); A.ok(r.w >= 44 && r.h >= 44, "zone tactile d’au moins 44 px (" + Math.round(r.w) + " × " + Math.round(r.h) + ")"); });
        m.imgs.forEach(r => A.ok(r.l >= -1 && r.r <= m.W + 1 && r.h >= (st.q.kind === "montre" ? 54 : 110), "mains entières et grandes (" + tag + ", " + k + " : " + Math.round(r.h) + " px)"));
        if (st.q.kind !== "montre") A.ok(m.imgs[0].b <= m.H + 1, "mains visibles sans faire défiler (" + tag + ")");
        await shot(pp, "tailles-" + tag + "-" + k);
      });
      A.deepEqual(p.errs, []); await p.close2();
    }
    ok("320, 375, 430 px, tablette debout et couchée : rien ne dépasse, mains grandes et entières, boutons d’au moins 44 px");

    /* ---------- 7 : enseignant ---------- */
    {
      const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
      const t = await ctx.newPage(); t.setDefaultTimeout(12000); const errs = [], writes = [];
      t.on("pageerror", e => errs.push(e.message));
      await ctx.route("**/*", r => { const q = r.request(), u = q.url(); if (q.method() !== "GET" && !/rpc\/get_voice_overrides$/.test(u)) writes.push(q.method() + " " + u); return u.startsWith(BASE) ? r.continue() : r.abort(); });
      await ctx.addInitScript(() => { window.speechSynthesis = undefined; if (window.top !== window) return; try { localStorage.setItem("sb-test-auth-token", JSON.stringify({ access_token: "x" })); } catch (e) {} });
      await t.goto(BASE + "enseignants-test.html?role=teacher&teacher=1&pedago=1&gs=1");
      await t.locator('.teacher-nav [data-tab="pedagogie"]').waitFor({ state: "visible" }); await sleep(2000);
      await t.evaluate(() => { const a = window.__auth; let v = a.zooSettings; a.__saves = 0; Object.defineProperty(a, "zooSettings", { configurable: true, get: () => v, set: x => { a.__saves++; v = x; } }); });
      /* fiche et tuile d’un élève de GS : mêmes étapes que sur sa tablette */
      const sum = await t.evaluate(async () => { window.pedaTracks = window.pedaTracks || {}; window.pedaTracks.x0 = { calcul: "gs" }; const s = await Promise.resolve(window.CalcTeacher.summary()), o = s.x0, D = window.ZooGSData;
        return { done: o.done, total: o.total, gs: o.gs, n: o.row.gs.items.length, dg: o.row.gs.items.filter(x => x.comp === "doigts").length, axes: D.calcRadar(D.calcConfig(window.pedaGsCfg), o.row.gs.st, o.row.gs.gsh, 0.5).map(a => a.k) }; });
      A.equal(sum.gs, true); A.equal(sum.total, 28); A.equal(sum.n, 28); A.equal(sum.dg, 5); A.ok(sum.done >= 1 && sum.done < 28); A.deepEqual(sum.axes, ["chiffres", "ordre", "denombre", "doigts", "compare", "collec"]);
      /* Catalogue : une seule ligne, disponible */
      await t.locator('.teacher-nav [data-tab="reglages"]').click(); await sleep(500);
      await t.locator("#pedaCatalogue button", { hasText: "Index des activités" }).click(); await sleep(500);
      const row = t.locator('#pedaCatalogue .cat-row[data-cat-act="gs.doigts"]');
      A.equal(await row.count(), 1, "une seule ligne dans l’index"); A.equal(await row.locator("[data-cat-status]").count(), 0, "plus de mention « À venir »");
      A.equal(await t.locator("#pedaCatalogue .cat-row strong", { hasText: /^Je reconnais un nombre sur les doigts$/ }).count(), 1);
      await row.scrollIntoViewIfNeeded(); await shot(t, "catalogue-index");
      const dlg = t.locator("dialog.cat-dialog");
      for (const [v, re] of [["gs:denombre-dg3", /Regarde et écoute|sur 10/], ["gs:denombre-dg2f", /Regarde et écoute|sur 10/], ["qg10f", /Écouter/]]) {
        await row.locator("[data-cat-ix-try]").click(); await sleep(400);
        if (v === "gs:denombre-dg3") { const opts = await dlg.locator("select option").allInnerTexts(); A.equal(opts.length, 9, "cinq étapes de GS et quatre de CP : " + opts.join(" | ")); A.ok(opts.filter(x => /^GS · /.test(x)).length === 5 && opts.filter(x => /^CP · /.test(x)).length === 4); await shot(t, "catalogue-essayer"); }
        await dlg.locator("select").first().selectOption(v);
        await dlg.locator("button", { hasText: /Essayer|Lancer|▶/ }).first().click(); await sleep(2500);
        const fr = t.frames().find(f => /labo-calcul/.test(f.url())); A.ok(fr, "aperçu ouvert : " + v);
        A.match((await fr.locator("body").innerText()).replace(/\s+/g, " "), re);
        A.ok(await fr.locator('img[src*="img/doigts/doigts-"]').count() >= 1, "les mains sont montrées dans l’aperçu : " + v);
        A.equal(await fr.evaluate(() => (window.__lab && window.__lab.sent || []).length), 0);
        if (v !== "gs:denombre-dg2f") await shot(t, "catalogue-apercu-" + v.replace(/\W/g, ""));
        await t.evaluate(() => { document.querySelectorAll("dialog.exercise-preview button").forEach(x => { if (x.textContent === "Fermer") x.click(); }); const d = document.querySelector("dialog.cat-dialog"); if (d) { const c = [...d.querySelectorAll("button")].find(x => /Fermer|Annuler/.test(x.textContent)); if (c) c.click(); } }); await sleep(400);
      }
      A.deepEqual(writes, [], "« Essayer » n’écrit rien"); A.equal(await t.evaluate(() => window.__auth.__saves), 0, "ni réglage enregistré");
      /* la fiche du module : dans chaque palier de GS, sans « À venir » */
      await t.locator("#pedaCatalogue").getByRole("button", { name: /Retour|Catalogue/ }).first().click().catch(() => {}); await sleep(300);
      /* roue : les réglages réels de la progression de GS */
      await t.locator("#pedaCatalogue button", { hasText: "Index des activités" }).click().catch(() => {}); await sleep(400);
      await row.locator("[data-cat-ix-gear]").click(); await sleep(400);
      A.match(await dlg.innerText(), /progression de GS/); await shot(t, "catalogue-roue");
      await dlg.locator("button", { hasText: "Progression de GS en maths" }).click(); await sleep(900);
      const card = t.locator(".gs-set .pb-gsact", { hasText: "Reconnaître un nombre sur les doigts" });
      A.equal(await card.count(), 1);
      A.deepEqual(await card.locator("input").evaluateAll(l => l.map(i => i.getAttribute("aria-label") || i.type)), ["checkbox", "Questions", "checkbox"], "ni seuil ni séries propres : ceux de « Compter »");
      A.match(await card.innerText(), /celles de « Compter une collection » \(80 %, 2 séries\)/);
      A.match(await t.locator(".gs-set .pb-gssum").innerText(), /28 étapes/);
      await card.scrollIntoViewIfNeeded(); await shot(t, "reglages-gs");
      await card.locator("label", { hasText: "coup d’œil" }).locator("input").click(); await sleep(1500);
      A.equal(await t.evaluate(() => window.__auth.zooSettings.settings.gs.calcul.doigts.flash), false, "réglage enregistré tout seul");
      A.match(await t.locator(".gs-set .pb-gssum").innerText(), /26 étapes/);
      await card.locator("input[type=checkbox]").first().click(); await sleep(1500);
      A.equal(await t.evaluate(() => window.__auth.zooSettings.settings.gs.calcul.doigts.on), false); A.match(await t.locator(".gs-set .pb-gssum").innerText(), /23 étapes/, "activité éteinte : le parcours d’avant");
      await t.locator(".gs-set button", { hasText: "Valeurs recommandées" }).click(); await sleep(1500);
      A.ok(await t.evaluate(() => { const g = window.__auth.zooSettings.settings.gs; return !g || !g.calcul; })); A.match(await t.locator(".gs-set .pb-gssum").innerText(), /28 étapes/);
      /* mode Simple : la bascule ne casse rien, l’élève de GS est lu avec les mêmes étapes */
      const sw = t.locator("#modeSwitch button", { hasText: "Simple" });
      if (await sw.count()) { await sw.first().click(); await sleep(1200); A.ok(await t.locator("#simpleSpace").isVisible(), "mode Simple affiché"); await t.locator("#modeSwitch button", { hasText: "Expert" }).first().click(); await sleep(600); }
      A.deepEqual(errs, []); await ctx.close();
    }
    ok("enseignant : Catalogue (ligne unique, disponible, 9 étapes à essayer sans écriture, roue), réglages de GS (questions, coup d’œil, activité éteinte = 23 étapes), fiche de GS à 28 étapes, mode Simple");
  } finally { await b.close(); srv.kill(); }
  console.log("\n" + n + " parties réussies");
})().catch(e => { console.error(e); process.exit(1); });
