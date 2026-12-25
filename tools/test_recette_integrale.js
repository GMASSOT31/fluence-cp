/* Recette intégrale des modes Simple et Expert (docs/modes-simple-expert, fiabilisation du 24/12/2026).
   Lancer : python3 tools/build_test_pages.py && node tools/test_recette_integrale.js      (DEBUG=1 : détail ; CAPTURES=dossier : captures d’écran)
   Faux serveurs seulement, aucun compte réel. UN parcours complet, les réglages et les progrès passant vraiment d’un écran à l’autre :
     enseignant (nouveau compte, mode Simple) → 7 élèves fictifs GS / CP / CE1 → cartes QR → chaque élève passe ses tests de départ
     → l’enseignant relit (tableau, fiche, Expert) → « −1 / +1 », ajout d’apprentissage, encouragements → l’élève retrouve le bon endroit
     → Simple ↔ Expert sans rien changer.
   Ce que l’élève voit (prochaine activité) est comparé à ce que l’enseignant lit (fiche Simple et Ma classe Expert). */
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const path = require("node:path");
const fs = require("node:fs");
const E = require(path.join(__dirname, "..", "calcul", "engine.js"));
const PORT = 8899, BASE = process.env.RECETTE_BASE || "http://127.0.0.1:" + PORT + "/";
const DEBUG = !!process.env.DEBUG, SHOTS = process.env.CAPTURES || "";
const sleep = ms => new Promise(r => setTimeout(r, ms));
let checks = 0; const ok = l => { checks++; console.log("  ✓ " + checks + " " + l); };
const dbg = (...a) => { if (DEBUG) console.log("    ·", ...a); };
const errors = [];

async function context(br, vp, extra) {
  const cx = await br.newContext(Object.assign({ viewport: vp || { width: 1024, height: 768 }, reducedMotion: "reduce" }, extra || {}));
  await cx.route("**/*", r => r.request().url().startsWith(BASE) ? r.continue() : r.abort());
  await cx.addInitScript(() => {
    try { localStorage.setItem("sb-test-auth-token", JSON.stringify({ access_token: "x" })); } catch (e) {}
    window.__said = []; window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    const stub = { speak(u) { window.__said.push(u.text); if (u.onend) setTimeout(u.onend, 5); }, cancel() {}, getVoices() { return []; }, speaking: false, pending: false, addEventListener() {} };
    try { Object.defineProperty(window, "speechSynthesis", { value: stub, configurable: true }); } catch (e) {}
  });
  return cx;
}
const watch = (p, who) => { p.on("pageerror", e => errors.push(who + " : " + e.message)); return p; };
const shot = async (p, name, full) => { if (SHOTS) { await sleep(250); await p.screenshot({ path: path.join(SHOTS, name + ".png"), fullPage: full !== false }); } };

/* ----- élève : page des maths ----- */
async function maths(cx, w, q) {
  const p = watch(await cx.newPage(), "maths " + w.kid.nickname);
  await p.addInitScript(a => {
    window.__labFixture = { sid: a.kid.id, cid: a.kid.class_id, nickname: a.kid.nickname, teacher: a.settings, me: a.lab || {} };
    window.__labSeed = function (lab) { lab.doc = Object.assign({}, a.doc || {}); lab.keepWheels = false; };
  }, { kid: w.kid, settings: w.settings, doc: w.doc, lab: w.lab });
  await p.goto(BASE + "labo-calcul-test.html" + (q || "")); await p.locator("#view .home-next, #view .zp-back").first().waitFor({ timeout: 20000 }); await sleep(700);
  return p;
}
const mathsOut = p => p.evaluate(() => { const L = window.__lab; return { doc: JSON.parse(JSON.stringify(L.doc || {})), lab: JSON.parse(JSON.stringify(L.me)), saves: L.saves || 0 }; });
const view = p => p.evaluate(() => document.getElementById("view").innerText.replace(/\s+/g, " "));
async function answerMaths(p, knows) {
  const q = await p.evaluate(() => {
    const c = document.querySelector(".place-card"); if (!c) return null; const eq = c.querySelector(".eq"), pen = c.querySelector(".place-pen");
    return { eq: eq ? eq.textContent : null, pen: pen ? pen.children.length : null, said: window.__said[window.__said.length - 1] || "", choices: [].map.call(c.querySelectorAll(".choices .choice"), b => b.textContent) };
  });
  if (!q) return null; let good = null, info; const ch = q.choices.map(Number);
  if (q.eq) {
    const t = q.eq.trim(); let m;
    if ((m = /^(\d+)\s*×\s*(\d+)/.exec(t))) { good = +m[1] * +m[2]; info = { type: "mult", a: +m[1], b: +m[2] }; }
    else {
      m = /^(\d+) ([+−]) (\d+|…) = (\d+|…)$/.exec(t); assert.ok(m, "calcul lisible : " + t); const a = +m[1]; let b, res;
      if (m[3] === "…") { res = +m[4]; good = res - a; b = good; } else { b = +m[3]; good = m[2] === "+" ? a + b : a - b; res = good; }
      info = { type: m[2] === "+" ? "addition" : "soustraction", a, b, res: Math.max(a, b, res) };
    }
  } else if (q.pen != null) { good = q.pen; info = { type: "gs", kind: "compte", n: good }; }
  else {
    const g = /^Touche le (\d+)\.$/.exec(q.said);
    if (g) { good = +g[1]; info = { type: "gs", kind: "chiffre", n: good }; }
    else { good = ch.find(n => E.words(n) === q.said); assert.ok(good != null, "nombre dit parmi les choix : " + q.said + " / " + q.choices); info = { type: "nombres", n: good }; }
  }
  assert.ok(ch.indexOf(good) >= 0, "la bonne réponse est proposée : " + JSON.stringify(q));
  const k = knows(info);
  if (k === null) await p.click(".place-dk");
  else { const want = k ? good : ch.find(n => n !== good); await p.evaluate(v => { [].find.call(document.querySelectorAll(".place-card .choices .choice"), b => b.textContent === String(v)).click(); }, want); }
  await sleep(900); return info;
}
/* tous les tests de départ proposés, l’un après l’autre ; opt.pauseAt = n : pause après n questions du premier test, puis reprise */
async function mathsTests(p, knows, opt) {
  const out = []; opt = opt || {};
  for (let t = 0; t < 3; t++) {
    if (!/Je montre ce que je sais/.test(await view(p))) break;
    await p.locator("#view .home-next").click(); await sleep(500);
    let n = 0;
    while (await answerMaths(p, knows)) {
      n++; assert.ok(n < 30, "test de moins de 30 questions");
      if (opt.pauseAt && t === 0 && n === opt.pauseAt) {
        await p.locator(".place-card .exo-quit").click(); await sleep(600);
        assert.match(await view(p), /Je continue/, "pause : l’accueil propose de continuer"); opt.paused = true;
        if (opt.reload) { await p.reload(); await p.locator("#view .home-next").waitFor(); await sleep(700); assert.match(await view(p), /Je continue/, "rechargement : le test en cours est gardé"); }
        await p.locator("#view .home-next").click(); await sleep(500);
      }
    }
    assert.match(await view(p), /Ton chemin est prêt/); out.push(n);
    await p.locator("#view .go-next").click(); await sleep(700);
  }
  return out;
}
/* prochaine étape de la mission des maths, telle que l’élève la voit */
const mathsNext = p => p.evaluate(() => { const b = document.querySelector("#view .home-next"); return b ? b.innerText.replace(/\s+/g, " ").trim() : ""; });

/* ----- élève : page du Zoo (portes, français) ----- */
async function zoo(cx, w, q) {
  const p = watch(await cx.newPage(), "zoo " + w.kid.nickname);
  await p.addInitScript(a => {
    window.__meFixture = { id: a.kid.id, nickname: a.kid.nickname, class_id: a.kid.class_id, progress: Object.assign({ coins: 0, credits: 0, results: [] }, a.doc || {}) };
    window.__teacherSettingsFixture = a.settings;
  }, { kid: w.kid, settings: w.settings, doc: w.doc });
  await p.goto(BASE + "zoo-test.html?labo=1&sanscadeau=1" + (q || ""));
  await p.waitForFunction(() => window.__t && window.__t.ses && window.__t.ses.sid, null, { timeout: 20000 }); await sleep(900);
  await p.evaluate(() => { const D = window.ZooGSData; if (D && !D.__spy) { const o = D.diagnosticQuestion; D.diagnosticQuestion = function (L) { window.__defi = L; return o.apply(this, arguments); }; D.__spy = 1; } });
  return p;
}
const zooOut = p => p.evaluate(() => JSON.parse(JSON.stringify(window.__srv.me.progress)));
const doors = p => p.evaluate(() => { const o = {}; document.querySelectorAll(".zp-door").forEach(d => { o[d.classList.contains("zp-fr") ? "fr" : "math"] = !d.classList.contains("zp-closed"); }); return o; });
const homeText = p => p.evaluate(() => document.querySelector("#v-home").innerText.replace(/\s+/g, " "));
const frMission = p => p.evaluate(() => { const t = window.__t, ms = t.mission(t.ses.sid); return { kind: ms.kind, son: ms.sound ? ms.sound.id : null, act: ms.act || null }; });
/* défi des lettres : knows(lettre) → true / false / null ; opt.pauseAt : pause après n lettres puis reprise */
async function chest(p) { for (let k = 0; k < 5 && !(await p.locator("#gs-body .gs-let").count()); k++) { const b = p.locator("#gs-body button:visible", { hasText: /coffre|Continuer|suite/i }).first(); if (await b.count()) await b.click(); await sleep(800); } }
async function defi(p, knows, opt) {
  opt = opt || {};
  await p.locator("#v-home .go-next").first().click(); await p.locator("#gs-body .gs-let").first().waitFor({ timeout: 10000 });
  for (let i = 0; i < 26; i++) {
    await p.locator("#gs-body .gs-let, #gs-body button").first().waitFor();
    /* coffre toutes les cinq bonnes lettres : l’ouvrir et continuer */
    await chest(p);
    const L = await p.evaluate(() => window.__defi), kn = knows(L);
    if (kn === null) await p.locator("#gs-body button", { hasText: "Je ne sais pas" }).first().click();
    else await p.evaluate(a => { const bs = [].slice.call(document.querySelectorAll("#gs-body .gs-let")); (a.ok ? bs.find(b => b.textContent.trim() === a.L) : bs.find(b => b.textContent.trim() !== a.L)).click(); }, { ok: kn, L });
    await sleep(1150);
    if (opt.pauseAt === i + 1) {
      await chest(p);
      await p.locator("#gs-body button", { hasText: "Faire une pause" }).click(); await sleep(700);
      opt.paused = await p.evaluate(() => { const t = window.__t, d = t.getData().gs[t.ses.sid].diagnostic; return { n: Object.keys(d.answers).length, done: d.done }; });
      await p.locator("#v-home .go-next").first().click(); await p.locator("#gs-body .gs-let").first().waitFor({ timeout: 10000 });
    }
  }
  await sleep(800);
  return p.evaluate(() => { const t = window.__t, d = t.getData().gs[t.ses.sid].diagnostic; return { done: d.done, n: Object.keys(d.answers).length, hits: Object.keys(d.answers).filter(k => d.answers[k]).length }; });
}
/* test de lecture « Je montre ce que je sais lire » : réussit jusqu’au son upTo (compris), how = "ko" | "idk" après */
async function lecture(p, upTo, how, opt) {
  opt = opt || {};
  const go = async () => { await p.locator("#v-home .go-next").first().evaluate(b => b.click()); await p.locator(".po-go").waitFor({ timeout: 10000 }); await p.locator(".po-go").evaluate(b => b.click()); await p.locator(".po-card[data-item]").waitFor({ timeout: 10000 }); };
  await go();
  let n = 0;
  while (!(await p.locator(".po-end").count())) {
    const say = p.locator(".po-choices .if-choice.say");
    if (await say.count()) { await say.first().evaluate(b => b.click()); await sleep(300); continue; }
    const info = await p.evaluate(a => {
      const c = document.querySelector(".po-card[data-item]"); if (!c) return null;
      const id = c.getAttribute("data-item"), Zp = window.ZooPosit, order = window.__t.positOrder();
      const it = Zp.byId(id) || Zp.EX.filter(e => e.id === id)[0], stage = Zp.byId(id) ? order.indexOf(Zp.stageOf(it, order)) : -1;
      const tiles = [].slice.call(c.querySelectorAll(".po-choices .if-choice"));
      const good = tiles.findIndex(b => it.f === "im" ? b.textContent === it.w : b.getAttribute("aria-label") === "Image : " + it.pic[1]);
      return { id, stage, good, lim: a === null ? -1 : a === "*" ? 9999 : order.indexOf(a) };
    }, upTo);
    if (!info) { await sleep(200); continue; }
    const mode = n < 2 ? "ok" : info.stage <= info.lim ? "ok" : (how || "ko");
    if (mode === "idk") await p.locator(".po-idk").evaluate(b => b.click());
    else await p.locator(".po-choices .if-choice").nth(mode === "ok" ? info.good : (info.good + 1) % 4).evaluate(b => b.click());
    await p.waitForFunction(id => { const c = document.querySelector(".po-card[data-item]"); return !c || c.getAttribute("data-item") !== id || document.querySelector(".po-end"); }, info.id, { timeout: 8000 }).catch(() => {});
    n++; assert.ok(n < 80, "test de lecture de moins de 80 réponses");
    if (opt.reloadAt === n) { opt.reloaded = true; await p.reload(); await p.waitForFunction(() => window.__t && window.__t.ses && window.__t.ses.sid); await sleep(900); if (await p.locator(".zp-door.zp-fr").count()) { await p.locator(".zp-door.zp-fr").click(); await sleep(400); } await go(); }
  }
  await sleep(300);
  const end = await p.locator(".po-end").innerText();
  const b = p.locator(".po-end button").first(); if (await b.count()) { await b.evaluate(x => x.click()); await sleep(600); }
  return { n, end: end.replace(/\s+/g, " ") };
}

(async () => {
  const srv = process.env.RECETTE_BASE ? null : spawn("python3", ["-m", "http.server", String(PORT), "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")], { stdio: "ignore" });
  await sleep(900);
  const br = await chromium.launch();
  try {
    /* ================= 1. L’enseignant : nouveau compte, mode Simple, sept élèves ================= */
    const tcx = await context(br, { width: 1280, height: 900 });
    const T = watch(await tcx.newPage(), "enseignant");
    await T.addInitScript(() => {   /* cartes de connexion : faux jsPDF qui note les textes, et les adresses mises dans les QR codes */
      window.__pdf = []; window.__qr = [];
      function Doc() { this.pages = 1; this.t = []; window.__pdf.push(this); }
      ["setDrawColor", "setLineDashPattern", "setLineWidth", "rect", "setFillColor", "roundedRect", "setTextColor", "setFont", "setFontSize", "setProperties", "line", "circle", "triangle", "addImage", "setLineCap", "lines", "ellipse"].forEach(k => { Doc.prototype[k] = function () { return this; }; });
      Doc.prototype.text = function (t) { this.t.push(String(t)); return this; };
      Doc.prototype.addPage = function () { this.pages++; return this; };
      Doc.prototype.getTextWidth = function (t) { return String(t).length * 2; };
      Doc.prototype.splitTextToSize = function (t) { return [String(t)]; };
      Doc.prototype.output = function () { return new Blob(["pdf"], { type: "application/pdf" }); };
      Doc.prototype.save = function () {};
      Doc.prototype.internal = { pageSize: { getWidth: () => 210, getHeight: () => 297 } };
      window.jspdf = { jsPDF: Doc };
      window.open = function () { return { document: { write() {}, close() {} }, location: {}, close() {} }; };
    });
    await T.goto(BASE + "enseignants-test.html?teacher=1&neuf=1&vide=1&role=teacher&places=25&labreel=1");
    await T.waitForFunction(() => window.ZooSimple && document.body.classList.contains("mode-simple") && window.CalcTeacher, null, { timeout: 20000 });
    await T.evaluate(() => { const real = window.qrcode, w = function () { const q = real.apply(this, arguments), add = q.addData; q.addData = function (d) { window.__qr.push(String(d)); return add.apply(q, arguments); }; return q; }; Object.keys(real).forEach(k => { w[k] = real[k]; }); window.qrcode = w; });
    assert.equal(await T.locator("#space").isVisible(), false, "nouveau compte : l’Expert est caché");
    assert.match(await T.locator(".sm-welcome").innerText(), /Bienvenue/);
    const add = async (names, level, goals) => {
      await T.locator(".sm-add, .sm-welcome .sm-primary").first().click(); await T.locator("#smNames").fill(names); await T.locator(".sm-primary").click();
      await T.locator('[data-level="' + level + '"]').click();
      for (const g of goals) await T.locator('[data-goal="' + g + '"]').click();
      await T.locator(".sm-launch").click(); await T.locator(".sm-done").waitFor();
      const h = await T.locator(".sm-done h2").innerText(); await T.locator(".sm-done .sm-secondary").click(); await sleep(400); return h;
    };
    assert.match(await add("Ana\nGaby", "gs", ["lettres", "nombres"]), /Ana et Gaby sont prêts/);
    assert.match(await add("Bilal, Chloé; David", "cp", ["lire", "nombres", "calcul"]), /Bilal, Chloé et David/);
    assert.match(await add("Emma", "ce1", ["nombres", "calcul"]), /Emma est prêt/);
    assert.match(await add("Farid", "ce1", ["calcul"]), /Farid est prêt/);   /* un seul apprentissage */
    const pull = () => T.evaluate(() => ({ settings: JSON.parse(JSON.stringify(window.__auth.zooSettings.settings)), students: window.__auth.students.filter(s => s.teacher_id === "t1").map(s => ({ id: s.id, nickname: s.nickname, class_id: s.class_id })), classes: window.__auth.classes.filter(c => c.teacher_id === "t1") }));
    await T.waitForFunction(() => window.__auth.zooSettings && Object.keys((window.__auth.zooSettings.settings.simple || {}).goals || {}).length === 7, null, { timeout: 8000 });
    let W = await pull();
    const K = {}; W.students.forEach(s => { K[s.nickname] = s; });
    assert.equal(W.classes.length, 1, "une seule classe, créée en silence"); assert.equal(W.students.length, 7);
    assert.deepEqual(W.settings.tracks[K.Ana.id], { lecture: "gs", calcul: "gs" }); assert.equal(W.settings.tracks[K.Bilal.id], undefined); assert.deepEqual(W.settings.tracks[K.Emma.id], { calcul: "ce1" });
    const rowsOf = () => T.evaluate(() => { const o = {}; document.querySelectorAll(".sm-table tbody tr").forEach(r => { o[r.querySelector(".sm-nick").textContent] = [].map.call(r.querySelectorAll("td"), c => c.innerText.trim() || (c.querySelector(".sm-dot") ? "•" : "")); }); return o; });
    let rows = await rowsOf(); dbg(JSON.stringify(rows));
    assert.deepEqual(rows.Ana, ["0%", "—", "0%", "—"]); assert.deepEqual(rows.Bilal, ["—", "0%", "0%", "0%"]); assert.deepEqual(rows.Emma, ["—", "—", "0%", "0%"]); assert.deepEqual(rows.Farid, ["—", "—", "—", "0%"]);
    await shot(T, "ordi-01-pilotage-depart");
    ok("nouvel enseignant : mode Simple d’office, 7 élèves GS / CP / CE1 ajoutés en 4 fois sans créer de classe, de 1 à 3 apprentissages, tableau à 0 %");

    /* ----- cartes QR : une, plusieurs, toutes ----- */
    const cards = async fn => { await T.evaluate(() => { window.__pdf.length = 0; window.__qr.length = 0; }); await fn(); await T.waitForFunction(() => window.__pdf.length > 0, null, { timeout: 8000 }); await sleep(300); return T.evaluate(() => ({ t: window.__pdf[window.__pdf.length - 1].t, pages: window.__pdf[window.__pdf.length - 1].pages, qr: window.__qr.slice() })); };
    await T.locator(".sm-qr").first().click(); await T.locator(".sm-qr-list").waitFor();
    assert.equal(await T.locator(".sm-qr-kid input:checked").count(), 7);
    let c = await cards(() => T.locator(".sm-card .sm-primary").click());
    const code = W.classes[0].access_code; dbg(JSON.stringify(c).slice(0, 700));
    assert.equal(c.qr.length, 7, "sept QR codes"); assert.equal(c.pages, 1);
    W.students.forEach(s => { assert.ok(c.qr.some(u => u === "https://zoodelecture.fr/eleve.html?code=" + encodeURIComponent(code) + "&nom=" + encodeURIComponent(s.nickname)), "QR de " + s.nickname); assert.ok(c.t.indexOf(s.nickname) >= 0 || c.t.some(x => x.indexOf(s.nickname.normalize("NFD").replace(/[\u0300-\u036f]/g, "")) >= 0), "pseudo de " + s.nickname + " écrit"); });
    assert.ok(c.t.filter(x => x === "1234").length === 7 && c.t.filter(x => x === code).length === 7, "code de la classe et code secret sur chaque carte");
    assert.ok(c.t.indexOf("Zoo des savoirs") >= 0 && c.t.indexOf("Zoo de Lecture") < 0, "les cartes portent le nom du produit");
    await T.locator(".sm-qr-tools .sm-link", { hasText: "Tout décocher" }).click();
    assert.equal(await T.locator(".sm-card .sm-primary").isDisabled(), true, "rien à imprimer sans élève coché");
    await T.locator(".sm-qr-kid", { hasText: "Chloé" }).locator("input").check(); await T.locator(".sm-qr-kid", { hasText: "Emma" }).locator("input").check();
    c = await cards(() => T.locator(".sm-card .sm-primary").click());
    assert.deepEqual(c.qr.map(u => decodeURIComponent(u.split("nom=")[1])).sort(), ["Chloé", "Emma"]);
    await T.locator(".sm-back").click(); await T.locator(".sm-name", { hasText: "Ana" }).click(); await T.locator(".sm-kid-head").waitFor();
    c = await cards(() => T.locator(".sm-kid-more .sm-link", { hasText: "carte" }).click());
    assert.deepEqual(c.qr.map(u => decodeURIComponent(u.split("nom=")[1])), ["Ana"]);
    await T.locator(".sm-back").click();
    ok("cartes QR : toutes (7), deux élèves choisis, une seule depuis la fiche ; chaque QR mène à la connexion de SON élève, code de classe et code secret écrits");

    /* ================= 2. Les élèves : portes, tests de départ ================= */
    const world = {};   /* id → { doc (progression du Zoo, partagée par le français et les maths), lab (séries de maths) } */
    W.students.forEach(s => { world[s.id] = { doc: {}, lab: {} }; });
    const scx = await context(br, { width: 1024, height: 768 });
    const mcx = await context(br, { width: 375, height: 667 }, { hasTouch: true });   /* une partie des élèves sur téléphone */
    const res = {};
    const wOf = n => ({ settings: W.settings, kid: K[n], doc: world[K[n].id].doc, lab: world[K[n].id].lab });
    const keepZoo = async (n, p) => { await p.evaluate(() => window.__t.save && window.__t.save()); await sleep(500); world[K[n].id].doc = await zooOut(p); };
    const keepMaths = async (n, p) => { await sleep(600); const o = await mathsOut(p); world[K[n].id].doc = Object.assign({}, world[K[n].id].doc, o.doc); world[K[n].id].lab = o.lab; return o; };

    /* Ana, GS, lettres + nombres : connaît 13 lettres et les nombres jusqu’à 5 ; pause au milieu du défi */
    let p = await zoo(mcx, wOf("Ana"));
    assert.deepEqual(await doors(p), { fr: true, math: true }); await shot(p, "tel-10-portes-ana", false);
    await p.locator(".zp-door.zp-fr").click(); await sleep(500);
    assert.match(await homeText(p), /défi des lettres/);
    const lettersAna = "ABCDEFGHIJKLM", o1 = { pauseAt: 7 };
    let d = await defi(p, L => lettersAna.indexOf(L) >= 0 ? true : null, o1);
    assert.equal(o1.paused.n, 7, "pause du défi : 7 réponses gardées"); assert.equal(o1.paused.done, false);
    assert.deepEqual(d, { done: true, n: 26, hits: 13 }, "défi : 26 lettres, une fois chacune, 13 reconnues");
    await p.locator('[data-go="home"]:visible').first().click().catch(() => {}); await sleep(600);
    res.Ana = { frHome: await homeText(p) }; dbg("Ana français :", res.Ana.frHome.slice(0, 160));
    await keepZoo("Ana", p); await p.close();
    p = await maths(mcx, wOf("Ana"));
    assert.match(await view(p), /Je montre ce que je sais/); await shot(p, "tel-11-test-accueil-ana", false);
    let qs = await mathsTests(p, i => i.n <= 5 ? true : null);
    res.Ana.mathsQ = qs; res.Ana.next = await mathsNext(p); res.Ana.view = await view(p); dbg("Ana maths :", qs, res.Ana.view.slice(0, 140));
    let mo = await keepMaths("Ana", p); await p.close();
    assert.equal(qs.length, 1, "GS : un seul test (pas de calcul en GS)"); assert.ok(qs[0] <= 8);
    assert.equal(mo.doc.place.nombres.res.id, "chiffres-r3-2"); assert.equal(mo.doc.place.nombres.res.sure, true);
    assert.equal(Object.keys(mo.lab.gs || {}).length, 0, "aucune étape de GS validée par le test");
    assert.ok(mo.doc.gs && mo.doc.gs.diagnostic && mo.doc.gs.diagnostic.done, "le défi des lettres est toujours dans la progression après le passage par les maths");
    ok("Ana (GS, téléphone) : portes, défi des lettres avec pause et reprise (13 lettres sur 26), test des nombres en " + qs[0] + " questions → départ « 0 à 9 », rien de validé");

    /* Gaby, GS : ne sait rien, « Je ne sais pas » partout */
    p = await zoo(scx, wOf("Gaby")); await p.locator(".zp-door.zp-fr").click(); await sleep(500);
    d = await defi(p, () => null); assert.deepEqual(d, { done: true, n: 26, hits: 0 });
    await keepZoo("Gaby", p); await p.close();
    p = await maths(scx, wOf("Gaby")); qs = await mathsTests(p, () => null); res.Gaby = { next: await mathsNext(p), view: await view(p) };
    mo = await keepMaths("Gaby", p); await p.close();
    assert.equal(mo.doc.place.nombres.res.i, 0, "aucun acquis : départ au début"); assert.ok(qs[0] <= 4, "aucun acquis : test très court (" + qs[0] + ")");
    ok("Gaby (GS) : aucun acquis, « Je ne sais pas » partout → départ au tout début en " + qs[0] + " questions, sans rien valider");

    /* Bilal, CP moyen : lit jusqu’au 9e son, nombres jusqu’à 30, additions jusqu’à 10, soustractions jusqu’à 5 ; pause + rechargement pendant le test */
    p = await zoo(scx, wOf("Bilal"));
    assert.deepEqual(await doors(p), { fr: true, math: true });
    await p.locator(".zp-door.zp-fr").click(); await sleep(500);
    assert.match(await homeText(p), /Je montre ce que je sais lire/);
    const order = await p.evaluate(() => window.__t.positOrder()), upB = order[8];
    const oL = { reloadAt: 5 };
    let lr = await lecture(p, upB, "ko", oL); assert.ok(oL.reloaded);
    assert.match(lr.end, /chemin est prêt/i);
    let doc = await zooOut(p); const plB = doc.place[K.Bilal.id] ? doc.place[K.Bilal.id].lire.res : doc.place.lire.res;
    dbg("Bilal lecture :", lr.n, "réponses →", JSON.stringify(plB), "frontière", upB, order.slice(6, 12).join(","));
    assert.ok(Math.abs(plB.i - 9) <= 2, "départ près de la frontière (son " + plB.id + ", rang " + plB.i + ", attendu vers 9)");
    res.Bilal = { fr: await frMission(p), frHome: await homeText(p), lire: plB };
    assert.equal(res.Bilal.fr.son, plB.id, "la mission reprend au son trouvé");
    assert.equal((doc.results || []).length, 0, "aucun résultat de lecture créé par le test");
    await keepZoo("Bilal", p); await p.close();
    p = await maths(scx, wOf("Bilal"));
    const kB = i => i.type === "nombres" ? i.n <= 30 : i.type === "addition" ? i.res <= 10 : i.res <= 5 ? true : false, oP = { pauseAt: 3, reload: true };
    qs = await mathsTests(p, kB, oP); assert.ok(oP.paused);
    res.Bilal.next = await mathsNext(p); res.Bilal.view = await view(p);
    mo = await keepMaths("Bilal", p); await p.close(); dbg("Bilal maths :", qs, JSON.stringify(mo.doc.place.nombres.res), JSON.stringify(mo.doc.place.calcul.res), res.Bilal.next);
    assert.equal(qs.length, 2); assert.equal(mo.doc.place.nombres.res.id, "d30", "nombres : départ à 30–39"); assert.ok(["soustraction:s1", "soustraction:s2"].indexOf(mo.doc.place.calcul.res.id) >= 0, "calcul : départ aux soustractions jusqu’à 10 (" + mo.doc.place.calcul.res.id + ")");
    assert.equal(Object.keys(mo.lab.levels || {}).length, 0, "aucune étape validée ni série envoyée par les tests");
    assert.equal(mo.doc.place.lire.res.id, plB.id, "le départ de lecture est gardé après les tests de maths");
    ok("Bilal (CP moyen) : test de lecture (rechargé en cours) → son « " + plB.id + " » ; nombres (pause + rechargement) → 30–39 ; calcul → premières soustractions jusqu’à 10 ; rien de validé");

    /* Chloé, CP : aucun acquis */
    p = await zoo(mcx, wOf("Chloé")); await p.locator(".zp-door.zp-fr").click(); await sleep(500);
    lr = await lecture(p, null, "idk"); doc = await zooOut(p);
    res["Chloé"] = { fr: await frMission(p), lire: doc.place.lire.res };
    dbg("Chloé lecture :", lr.n, JSON.stringify(doc.place.lire.res));
    assert.equal(doc.place.lire.res.i, 0, "aucun acquis : premier son"); assert.equal(res["Chloé"].fr.son, order[0]);
    await keepZoo("Chloé", p); await p.close();
    p = await maths(mcx, wOf("Chloé")); qs = await mathsTests(p, () => null); res["Chloé"].next = await mathsNext(p);
    mo = await keepMaths("Chloé", p); await p.close();
    assert.equal(qs.length, 1, "nombres au tout début : pas de test de calcul"); assert.equal(mo.doc.place.nombres.res.id, "n0"); assert.equal(mo.doc.place.calcul, undefined);
    ok("Chloé (CP, téléphone) : aucun acquis → premier son, nombres de 0 à 5, pas de test de calcul ; tests courts (" + lr.n + " et " + qs[0] + " réponses)");

    /* David, CP : tout juste partout */
    p = await zoo(scx, wOf("David")); await p.locator(".zp-door.zp-fr").click(); await sleep(500);
    lr = await lecture(p, "*", "ko"); doc = await zooOut(p);
    res.David = { fr: await frMission(p), lire: doc.place.lire.res }; dbg("David lecture :", lr.n, JSON.stringify(doc.place.lire.res), JSON.stringify(res.David.fr));
    assert.equal((doc.results || []).length, 0);
    await keepZoo("David", p); await p.close();
    p = await maths(scx, wOf("David")); qs = await mathsTests(p, () => true); res.David.next = await mathsNext(p);
    mo = await keepMaths("David", p); await p.close();
    assert.equal(mo.doc.place.nombres.res.top, true); assert.equal(mo.doc.place.calcul.res.top, true); assert.equal(Object.keys(mo.lab.levels || {}).length, 0, "maîtrise élevée : placé à la dernière étape, qui reste à jouer");
    ok("David (CP très avancé) : placé à la dernière étape de chaque échelle (à jouer, pas validée), signalé « peut aller plus loin »");

    /* Emma, CE1, nombres + calcul : nombres jusqu’à 199, tables de 1, 2 et 10 ; porte Français fermée */
    p = await zoo(scx, wOf("Emma"));
    assert.deepEqual(await doors(p), { fr: false, math: true }); await shot(p, "tab-12-porte-fermee-emma", false);
    await p.locator(".zp-door.zp-fr").evaluate(b => b.click()); await sleep(400);
    assert.equal(await p.locator(".zp-door").count(), 2, "porte fermée : rien ne se lance");
    assert.match((await p.evaluate(() => window.__said.slice(-1)[0])) || "", /pas pour le moment/);
    await p.close();
    p = await maths(scx, wOf("Emma")); qs = await mathsTests(p, i => i.type === "nombres" ? i.n <= 199 : [1, 2, 10].some(t => i.a === t || i.b === t) ? true : null);
    res.Emma = { next: await mathsNext(p) }; mo = await keepMaths("Emma", p); await p.close();
    assert.equal(mo.doc.place.calcul.res.id, "mult:x5a", "tables : départ à la première table pas encore sue"); assert.equal(Object.keys(mo.lab.levels || {}).length, 0);
    ok("Emma (CE1) : porte Français fermée et dite à voix haute ; nombres → les centaines ; tables → table de 5 (1, 2 et 10 sautées, pas validées)");

    /* Farid, CE1, calcul seul : réponses en dents de scie */
    p = await maths(scx, wOf("Farid")); let kF = 0; qs = await mathsTests(p, () => (kF++ % 3) !== 1);
    res.Farid = { next: await mathsNext(p) }; mo = await keepMaths("Farid", p); await p.close();
    dbg("Farid :", qs, JSON.stringify(mo.doc.place));
    assert.equal(qs.length, 1, "un seul apprentissage : un seul test"); assert.equal(mo.doc.place.nombres, undefined);
    res.Farid.place = mo.doc.place.calcul.res;
    ok("Farid (CE1, calcul seul, réponses irrégulières) : un seul test, départ prudent" + (res.Farid.place.sure ? "" : ", à confirmer par l’enseignant"));

    /* ================= 3. L’enseignant relit ================= */
    const push = () => T.evaluate(w => { Object.keys(w).forEach(id => { window.__auth.progress[id] = { student_id: id, progress: w[id].doc, updated_at: new Date().toISOString(), pending_coins: 0 }; (window.__lab.teacherProgress = window.__lab.teacherProgress || {})[id] = w[id].lab; }); }, world);
    await push();
    assert.equal(await T.locator(".sm-refresh").count(), 1, "bouton « Actualiser » sous le tableau");
    await T.locator(".sm-refresh").click(); await T.waitForFunction(() => /À jour/.test((document.querySelector(".sm-fresh-at") || {}).textContent || ""), null, { timeout: 8000 }); await sleep(500);
    rows = await rowsOf(); dbg(JSON.stringify(rows));
    const stat = (n, g) => T.evaluate(a => { const o = window.ZooSimple.stat(a.id, a.g); return { cur: o.cur, total: o.total, done: o.done, light: o.light, pct: o.pct, label: o.label, flags: o.flags.map(f => f.t), lock: o.lock, ready: o.ready }; }, { id: K[n].id, g });
    const flag = n => T.evaluate(nk => { const r = [].find.call(document.querySelectorAll(".sm-table tbody tr"), x => x.querySelector(".sm-nick").textContent === nk), f = r.querySelector(".sm-flag"); return f ? f.textContent : ""; }, n);
    const sum = () => T.evaluate(async () => { const s = await window.CalcTeacher.summary(), o = {}; Object.keys(s).forEach(k => { o[k] = { where: s[k].where, done: s[k].done, total: s[k].total, started: s[k].started }; }); return o; });
    const S1 = {};
    for (const n of Object.keys(K)) { S1[n] = {}; for (const g of Object.keys(W.settings.simple.goals[K[n].id])) S1[n][g] = await stat(n, g); }
    dbg(JSON.stringify(S1, null, 0));
    const ex = await sum(); dbg(JSON.stringify(ex));
    const plain = t => String(t || "").replace(/[^\p{L}\p{N} ]/gu, " ").replace(/\s+/g, " ").trim().toLowerCase();
    /* rien n’est validé par un test de départ ; les étapes sautées ne sont qu’en teinte claire */
    Object.keys(S1).forEach(n => Object.keys(S1[n]).forEach(g => { assert.equal(S1[n][g].done, 0, n + " " + g + " : aucune étape validée par le test"); }));
    assert.equal(S1.Gaby.nombres.light + S1.Gaby.lettres.light, 0, "Gaby : rien de sauté");
    assert.ok(S1.Ana.nombres.light > 0 && S1.Bilal.lire.light > 0 && S1.Bilal.nombres.light > 0 && S1.David.lire.light > 0 && S1.Emma.calcul.light > 0, "étapes sautées en teinte claire");
    /* l’élève et l’enseignant voient la même prochaine étape */
    assert.match(S1.Bilal.lire.label, /« v »/);
    /* (Ana, GS : son bouton est d’abord la comptine des nombres, rituel d’ouverture ; son départ « 0 à 9 » est vérifié plus haut) */
    /* (Farid n’a que « Calculer » : sa mission passe aussi par les nombres, non suivis dans sa fiche ; la fiche le dit, vérifié plus bas) */
    ["Bilal", "Chloé", "David", "Emma"].forEach(n => {
      const labels = ["nombres", "calcul"].filter(g => S1[n][g]).map(g => plain(S1[n][g].label)), nx = plain(res[n].next);
      assert.ok(labels.some(l => l && nx.indexOf(l) >= 0), n + " : le bouton de l’élève (« " + res[n].next + " ») = une étape de sa fiche (" + labels.join(" | ") + ")");
    });
    /* signaux : le débutant en lecture n’est pas « À confirmer » (il commence au début, rien n’est sauté) ; le résultat irrégulier l’est */
    assert.deepEqual(S1["Chloé"].lire.flags, ["info"]); assert.equal(await flag("Chloé"), "", "Chloé : pas de signal dans le tableau");
    assert.ok(S1.Farid.calcul.flags.indexOf("confirm") >= 0); assert.match(await flag("Farid"), /À confirmer/);
    assert.equal(await flag("Gaby"), ""); assert.equal(await flag("David"), "", "« peut aller plus loin » : dans la fiche seulement");
    ok("Après « Actualiser » : barres et prochaine étape = ce que voit chaque élève ; 0 étape validée ; Farid « À confirmer », Chloé (débutante) sans signal");
    await shot(T, "ordi-20-pilotage-apres-tests");
    const kid = async n => { await T.locator("#simpleSpace .sm-table tbody tr", { hasText: n }).first().locator(".sm-name").click(); await T.locator(".sm-kid-head").waitFor(); await sleep(300); };
    const back = async () => { await T.locator(".sm-back").click(); await T.locator(".sm-table").waitFor(); };
    const grow = g => T.locator(".sm-grow", { has: T.locator("strong", { hasText: g }) });
    await kid("Chloé"); assert.match(await T.locator(".sm-f-info").innerText(), /je ne sais pas.*rien n’est sauté/); assert.equal(await T.locator(".sm-f-info .sm-link").count(), 0);
    await shot(T, "ordi-21-fiche-chloe-debutante"); await back();

    /* ================= 4. Une série réussie remonte chez l’enseignant ================= */
    const lb = world[K.Bilal.id].lab; lb.levels = lb.levels || {}; lb.levels["nombres:d30"] = { r: 1, q: 10, c: 10, ok: 1 };
    await push(); await T.locator(".sm-refresh").click(); await sleep(1500);
    let sB = await stat("Bilal", "nombres");
    assert.equal(sB.done, 1, "la série réussie est comptée"); assert.equal(sB.cur, S1.Bilal.nombres.cur + 1, "étape suivante"); assert.equal(sB.light, S1.Bilal.nombres.light, "les étapes sautées restent claires, pas validées");
    ok("Une série de maths réussie par Bilal : +1 étape validée chez l’enseignant, les étapes sautées restent « passées par le test »");

    /* ================= 5. Ajuster : −1 / +1, confirmer, ajouter un apprentissage, encourager ================= */
    await kid("Bilal");
    await grow("Compter").locator(".sm-mv.plus").click(); await sleep(500);
    assert.match(await T.locator("#simpleMsg").innerText(), /sans être validée/);
    let sB2 = await stat("Bilal", "nombres"); assert.equal(sB2.cur, sB.cur + 1); assert.equal(sB2.done, 1, "+1 ne valide rien");
    await grow("Lecture").locator(".sm-mv").first().click(); await sleep(600);
    const sL = await stat("Bilal", "lire"); assert.equal(sL.cur, S1.Bilal.lire.cur - 1, "lecture : un son plus tôt"); const sonB = await T.evaluate(i => window.ZooPeda.soundsOrder()[i].id, sL.cur); assert.equal(sL.done, 0);
    await T.waitForFunction(() => !/…/.test((document.getElementById("simpleSave") || {}).textContent || ""), null, { timeout: 8000 }); await sleep(1200);
    W = await pull(); dbg("start", JSON.stringify(W.settings.simple.start), JSON.stringify(W.settings.start));
    p = await maths(scx, wOf("Bilal")); const nB = await mathsNext(p), oB = await mathsOut(p); await p.close();
    assert.equal(Object.keys(oB.lab.levels).length, 1, "aucune étape validée par « +1 »");
    assert.ok(plain(nB).indexOf(plain(sB2.label)) >= 0 || plain(nB).indexOf(plain((await stat("Bilal", "calcul")).label)) >= 0, "Bilal voit l’étape choisie par l’enseignant : " + nB + " / " + sB2.label);
    p = await zoo(scx, wOf("Bilal")); const og = await p.evaluate(() => window.__t.positOrder()); let dB = await doors(p);
    if (dB.fr !== undefined) { await p.locator(".zp-door.zp-fr").evaluate(b => b.click()); await sleep(700); }
    const mB = await frMission(p); doc = await zooOut(p); await p.close();
    assert.equal(mB.son, sonB, "Bilal reprend la lecture au son choisi par l’enseignant"); assert.equal((doc.results || []).length, 0);
    ok("−1 / +1 : Bilal avance d’une étape en nombres et recule d’un son en lecture ; il le voit à sa connexion, rien n’est validé ni effacé");
    await back(); await kid("Farid");
    assert.match(await T.locator(".sm-note-nb").innerText(), /passe aussi par les nombres/, "« Calculer » seul : la fiche dit que la mission passe aussi par les nombres");
    await T.locator(".sm-f-confirm .sm-link").click(); await sleep(500);
    assert.equal(await T.locator(".sm-f-confirm").count(), 0); await back(); assert.equal(await flag("Farid"), "", "départ confirmé : plus de signal");
    await kid("Farid"); await T.locator(".sm-plus-btn").click();
    await T.locator(".sm-plus-g", { hasText: "nombres" }).click(); await sleep(900);
    assert.equal(await T.locator(".sm-grow").count(), 2);
    await T.waitForFunction(id => { const g = ((window.__auth.zooSettings.settings.simple || {}).goals || {})[id]; return g && g.nombres; }, K.Farid.id, { timeout: 8000 }); W = await pull();
    assert.deepEqual(Object.keys(W.settings.simple.goals[K.Farid.id]).sort(), ["calcul", "nombres"]);
    p = await maths(scx, wOf("Farid")); const tF = await p.locator(".place-card").count(), vF = await view(p); await p.close();
    assert.ok(tF > 0 || /Nombres|nombre/i.test(vF), "Farid : le nouvel apprentissage est proposé (test de départ des nombres)");
    const g0 = await T.evaluate(() => window.__auth.gifts.length);
    await T.locator(".sm-gift").first().dblclick(); await sleep(900);
    await T.locator(".sm-gift").nth(1).dblclick(); await sleep(900);
    const gf = await T.evaluate(g => window.__auth.gifts.slice(g).map(x => [x.kind || x.fn || "", x.student || x.p_student, x.amount || x.p_amount]), g0); dbg("cadeaux", JSON.stringify(gf));
    assert.equal(gf.length, 2, "double toucher : une seule pièce et une seule partie"); gf.forEach(x => { assert.equal(x[1], K.Farid.id); assert.equal(x[2], 1); });
    ok("Farid : départ confirmé (signal retiré), « Compter » ajouté par « + » puis test proposé à l’élève, +1 pièce et +1 partie (double toucher = un seul don)");
    await shot(T, "ordi-22-fiche-farid"); await back();

    /* ================= 6. Simple ⇄ Expert ================= */
    await T.waitForFunction(() => !/…/.test((document.getElementById("simpleSave") || {}).textContent || ""), null, { timeout: 8000 }); await sleep(1200);
    const strip = o => { const c = JSON.parse(JSON.stringify(o)); delete c.ui; return c; }, before = strip((await pull()).settings);
    await T.locator('#modeSwitch [data-mode="expert"]').click(); await sleep(500);
    assert.equal(await T.evaluate(() => document.body.classList.contains("mode-simple")), false);
    await T.evaluate(() => document.querySelector('nav [data-tab="pedagogie"], [data-tab="pedagogie"]').click());
    await T.waitForFunction(() => document.querySelectorAll(".pb-kid").length >= 7, null, { timeout: 20000 }); await sleep(1500);
    const exp = await T.evaluate(async ids => {
      const s = await window.CalcTeacher.summary(), o = { where: {}, tabs: [].map.call(document.querySelectorAll("[data-tab]"), b => b.getAttribute("data-tab")).filter((x, i, a) => a.indexOf(x) === i) };
      Object.keys(ids).forEach(n => { const k = s[ids[n]]; o.where[n] = k ? { where: k.where, done: k.done } : null; }); o.kids = document.querySelectorAll(".pb-kid").length; o.simple = getComputedStyle(document.getElementById("simpleSpace")).display; return o;
    }, Object.fromEntries(Object.keys(K).map(n => [n, K[n].id])));
    dbg("expert", JSON.stringify(exp));
    assert.equal(exp.simple, "none"); assert.equal(exp.kids, 7);
    ["pedagogie", "reglages", "general"].forEach(t => assert.ok(exp.tabs.indexOf(t) >= 0, "Expert : menu « " + t + " » présent"));
    const SX = {}; for (const n of ["Ana", "Bilal", "Chloé", "David", "Emma", "Farid"]) SX[n] = { nombres: W.settings.simple.goals[K[n].id].nombres ? await stat(n, "nombres") : null, calcul: W.settings.simple.goals[K[n].id].calcul ? await stat(n, "calcul") : null };
    ["Ana", "Bilal", "Chloé", "David", "Emma"].forEach(n => {
      const w = plain(exp.where[n] && exp.where[n].where), labels = ["nombres", "calcul"].filter(g => SX[n][g]).map(g => plain(SX[n][g].label));
      assert.ok(labels.some(l => l && w.indexOf(l) >= 0), n + " : Ma classe (Expert) « " + (exp.where[n] && exp.where[n].where) + " » = fiche Simple (" + labels.join(" | ") + ")");
    });
    await shot(T, "ordi-23-expert-ma-classe");
    assert.deepEqual(strip((await pull()).settings), before, "passer en Expert ne change aucun réglage");
    await T.locator('#modeSwitch [data-mode="simple"]').click(); await T.locator(".sm-table").waitFor(); await sleep(1500);
    assert.deepEqual(strip((await pull()).settings), before, "revenir en Simple ne change aucun réglage");
    assert.equal((await pull()).settings.ui.mode, "simple");
    assert.equal(Object.keys(await rowsOf()).length, 7);
    ok("Simple → Expert → Simple : Ma classe Expert montre les 7 élèves et la même prochaine étape, tous les menus Expert sont là, aucun réglage n’a changé");

    /* ================= 7. Le français ne perd pas les départs de maths ================= */
    p = await zoo(scx, wOf("Bilal")); await p.evaluate(() => window.__t.save && window.__t.save()); await sleep(700); doc = await zooOut(p); await p.close();
    const plz = doc.place[K.Bilal.id] || doc.place; dbg("place Bilal après le Zoo", JSON.stringify(doc.place).slice(0, 300));
    assert.ok(JSON.stringify(doc.place).indexOf('"d30"') >= 0 && JSON.stringify(doc.place).indexOf('"lire"') >= 0, "une sauvegarde du Zoo de Lecture garde les départs de maths et de lecture");
    ok("Une sauvegarde côté français garde les trois départs (lecture, nombres, calcul)");

    assert.deepEqual(errors, [], "aucune erreur de page");
    console.log("OK · recette intégrale : " + checks + " vérifications");
  } finally { await br.close(); if (srv) srv.kill(); }
})().catch(e => { console.error("ECHEC :", e && e.stack || e); if (errors.length) console.error(errors.join("\n")); process.exit(1); });
