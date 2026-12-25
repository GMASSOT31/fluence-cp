/* Activités GS du cahier « Zoo des savoirs » (19/12/2026) : « J’entends un son dans un mot » (23 étapes), « Je compte les syllabes », « Je trouve le son »,
   évaluation « Les trois écritures », parcours GS par défaut. Règles pures (gs-cahier.js, gs-carte.js, gs-data.js), puis vrais écrans enseignant
   (Ma classe › fiche GS › Français › Son parcours) et élève (Ma mission, vrais boutons) sur les faux serveurs. Profils fictifs seulement.
   SON : si audio/gs-mots.json n’existe pas dans le dépôt, l’essai fabrique un FAUX enregistrement (bips) dans tools/test-site/audio : il sert à
   vérifier la mécanique (un mot non validé n’est jamais joué), PAS la qualité des mots, qui demande l’écoute d’un adulte.
   Téléphone et ancien iPad : SIMULÉS dans Chromium (aucun appareil réel).
   Avant : python3 tools/build_test_pages.py     Lancer : node tools/test_gs_cahier.js     (captures : CAPTURES=dossier) */
const assert = require("node:assert/strict");
const path = require("node:path"), fs = require("node:fs");
const { spawn, execFileSync } = require("node:child_process");
const D = require("../gs-data").ZooGSData, K = require("../gs-carte").ZooGSCarte, H = require("../gs-cahier").ZooGSCahier;
const port = 8853, url = "http://127.0.0.1:" + port + "/", SHOTS = process.env.CAPTURES || null;
let n = 0;
function ok(name) { n++; console.log("OK  " + name); }
const cfg = D.config(null);
function items(name) { return D.path(cfg, name, null, null); }
function stWith(name, keep) { const st = D.lecState(null); items(name).forEach(x => { if (keep(x)) st[x.comp].val[x.step.key] = 7; }); return st; }
function lecture(st) { const o = {}; Object.keys(st).forEach(c => { o[c] = { val: st[c].val }; }); return o; }
const ALL = {}; H.WORDS.forEach(x => { ALL[x.w] = true; });
/* 32 sons qui ont « J’entends » dans la progression par défaut (ordre vérifié dans le navigateur plus bas) */
const SOUNDS = "voy voy2 l f ch s m r n v j z p t c b d g ou au on oi an ai er fr fl in eu gn ill x".split(" ").map(id => ({ id, label: id }));
const phonoDone = k => { const o = { done: {}, passes: {} }; SOUNDS.slice(0, k).forEach(s => { o.done[s.id] = true; o.passes[s.id] = 1; }); return o; };

/* ---------- 1. règles pures ---------- */
{
  const by = {}; H.WORDS.forEach(x => { by[x.n] = (by[x.n] || 0) + 1; assert.equal(x.cut.length, x.n, x.w + " : découpage écrit = nombre de syllabes dit"); });
  assert.ok(by[1] >= 12 && by[2] >= 12 && by[3] >= 12 && by[4] >= 10, "assez de mots de 1, 2, 3 et 4 syllabes");
  const ex = w => H.word(w);
  assert.equal(ex("chat").n, 1); assert.equal(ex("vélo").n, 2); assert.equal(ex("domino").n, 3); assert.equal(ex("cactus").n, 2);
  ["biche", "hippopotame", "samedi"].forEach(w => { assert.equal(H.word(w), null, w + " n’est pas dans la banque"); assert.ok(H.REFUS.some(r => r[0] === w), w + " est dans les mots écartés, avec sa raison"); });
  /* aucun e qui peut se dire ou non : pas de mot fini par consonne + e(s), pas de « e » écrit seul entre deux consonnes */
  H.WORDS.forEach(x => { assert.ok(!/[^aeiouyéèêàâîôûù]es?$/.test(x.w), x.w + " : pas de e final"); assert.ok(!/[bcdfghjklmnpqrstvwxz]e[bcdfghjklmnpqrstvwxz][aeiouyéèêàâîôû]/.test(x.w), x.w + " : pas de e intérieur instable"); });
  /* Je trouve le son : bateau, son « a », première case ; le son n’est jamais dans deux syllabes ; 2 syllabes au moins */
  assert.equal(H.trouvePos(ex("bateau"), H.target("a")), 0);
  H.TARGETS.forEach(T => H.trouveWords(T, ALL).forEach(w => {
    const x = ex(w.w); assert.ok(x.n >= 2, w.w + " : 2 syllabes au moins");
    assert.equal(x.ph.filter(s => s.indexOf(T.code) >= 0).length, 1, w.w + " : « " + T.id + " » dans une seule syllabe");
    assert.ok(x.ph[w.pos].indexOf(T.code) >= 0); assert.ok(!(x.dbl && x.dbl === T.code), w.w + " : pas de consonne double à cheval sur deux syllabes");
  }));
  assert.equal(H.trouvePos(ex("ananas"), H.target("a")), -1, "ananas : « a » dans trois syllabes, refusé");
  assert.equal(H.trouvePos(ex("ballon"), H.target("l")), -1, "ballon : « l » double à la frontière, refusé");
  assert.equal(H.trouvePos(ex("pantalon"), H.target("a")), -1, "pantalon : « an » trop proche de « a », refusé");
  assert.equal(H.trouvePos(ex("chat"), H.target("a")), -1, "chat : une seule syllabe, refusé");
  ok("banque : chat 1, vélo 2, domino 3, cactus 2 ; biche, hippopotame, samedi écartés ; bateau « a » case 1 ; son présent dans une seule syllabe");
}
{
  /* contrôle audio : rien n’est activable sans enregistrement ET sans écoute d’un adulte */
  /* état livré : les 99 clips de audio/gs-mots.json ont été écoutés par Gabriel (19/12/2026) ; OK_STATIC porte exactement leurs empreintes */
  const REAL = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "audio", "gs-mots.json"), "utf8"));
  assert.equal(Object.keys(H.OK_STATIC).length, 99); assert.deepEqual(Object.keys(H.OK_STATIC).sort(), H.WORDS.map(x => x.w).sort());
  H.WORDS.forEach(x => { assert.ok(REAL.sprite[x.w] && REAL.sprite[x.w][1] > 200, x.w + " : clip livré"); assert.equal(H.OK_STATIC[x.w], REAL.emp[x.w], x.w + " : empreinte validée = empreinte du clip livré"); });
  assert.equal(Object.keys(H.active(null, REAL)).length, 99, "sans aucun réglage d’enseignant : les 99 mots sont activables");
  assert.deepEqual(H.sylUnits(H.active(null, REAL), {}).map(u => u.k), ["n2", "n3", "n4"]); assert.equal(H.trouveUnits(H.active(null, REAL), {}).length, 16);
  /* un clip refait (autre empreinte) redevient « à écouter » tout seul ; un enseignant peut écarter un mot validé */
  const redo = JSON.parse(JSON.stringify(REAL)); redo.emp.chat = "0000000000";
  assert.equal(H.status(null, redo).chat, "ecouter"); assert.equal(H.counts(null, redo).ok, 98); assert.ok(!H.active(null, redo).chat);
  assert.equal(H.status({ no: { chat: 1 } }, REAL).chat, "no"); assert.ok(!H.active({ no: { chat: 1 } }, REAL).chat);
  for (let i = 0; i < 30; i++) H.sylBuild("n2", H.active({ no: { chat: 1 } }, REAL)).forEach(q => assert.notEqual(q.w, "chat"));
  /* la suite rejoue l’état « personne n’a écouté » : liste vidée dans cet essai seulement */
  Object.keys(H.OK_STATIC).forEach(k => { delete H.OK_STATIC[k]; });
  assert.deepEqual(H.active(null, null), {}, "sans enregistrement : aucun mot activable");
  const audio = { src: "audio/gs-mots.mp3", sprite: {}, emp: {} }; H.WORDS.forEach((x, i) => { audio.sprite[x.w] = [i * 400, 300]; audio.emp[x.w] = (0xabc000 + i).toString(16); });
  assert.deepEqual(H.active(null, audio), {}, "enregistré mais pas écouté : aucun mot activable");
  assert.equal(H.counts(null, audio).ecouter, H.WORDS.length);
  const conf = { ok: { chat: audio.emp.chat, "vélo": "abc999", domino: audio.emp.domino, intrus: "abc000" }, no: { domino: 1, cactus: 1 } };
  const st = H.status(conf, audio);
  assert.equal(st.chat, "ok"); assert.equal(st["vélo"], "ecouter", "validation d’un autre fichier (son refait) : à réécouter"); assert.equal(st.domino, "no", "douteux gagne sur validé"); assert.equal(st.cactus, "no");
  assert.deepEqual(Object.keys(H.active(conf, audio)), ["chat"]);
  assert.deepEqual(H.sylUnits(H.active(conf, audio), {}), [], "trop peu de mots validés : aucun niveau proposé");
  /* seuls les mots validés entrent dans une série */
  const few = {}; ["chat", "lit", "nez", "vélo", "moto", "lapin", "bateau"].forEach(w => { few[w] = true; });
  assert.deepEqual(H.sylUnits(few, {}).map(u => u.k), ["n2"]);
  for (let i = 0; i < 30; i++) { const s = H.sylBuild("n2", few); assert.equal(s.length, 8); s.forEach(q => { assert.ok(few[q.w], q.w + " n’est pas validé"); assert.equal(q.n, H.word(q.w).n); }); }
  assert.deepEqual(H.sylBuild("n4", few), [], "niveau sans assez de mots validés : aucune série");
  for (let i = 0; i < 30; i++) H.trouveBuild("t-a", few).forEach(q => assert.ok(few[q.w]));
  const full = H.sylUnits(ALL, { n2: 5 }); assert.deepEqual(full.map(u => u.k + (u.done ? "*" : "")), ["n2*", "n3", "n4"]);
  const sa = H.trouveBuild("t-a", ALL); assert.equal(sa.length, 6); assert.ok(new Set(sa.map(q => q.pos)).size >= 2, "la bonne case change de place");
  ok("contrôle audio : sans enregistrement ou sans écoute, aucun mot activable ; validation liée au fichier écouté ; mot douteux exclu ; séries faites des seuls mots validés");
}
{
  /* J’entends un son dans un mot : 23 étapes, jamais la 24e */
  const u = H.phonoUnits(SOUNDS, phonoDone(0));
  assert.equal(u.length, 23); assert.equal(u[22].k, "an"); assert.ok(!u.some(x => x.k === "ai"), "la 24e étape (ai) n’existe pas dans J’entends un son dans un mot");
  const its = items("Moi"), st0 = D.lecState(null), list = [{ id: "aa", act: "phonogs", at: "prenom", after: "", rep: 1, n: 4 }];
  const E = (k, extra) => Object.assign({ units: { phonogs: H.phonoUnits(SOUNDS, phonoDone(k)) }, why: {}, gate: H.gate }, extra || {});
  let R = K.route(its, st0, list, { carte: {} }, {}, E(21));
  assert.equal(R.seq[R.cur].t, "ins"); assert.equal(R.seq[R.cur].s.pal.list[R.seq[R.cur].s.pal.next].k, "oi"); assert.equal(R.seq[R.cur].s.need, 2, "il reste 2 étapes : le tour de 4 se ferme à 2");
  R = K.route(its, st0, list, { carte: {} }, {}, E(23));
  assert.equal(R.seq[R.cur].t, "item", "23 étapes faites : l’activité est sautée, les lettres reprennent");
  assert.match(R.seq[0].s.why, /activité terminée \(23 sur 23\)/);
  assert.deepEqual(K.suite(list, { carte: {} }, {}, E(23), null), [], "GS terminé : J’entends un son dans un mot n’est pas « à poursuivre » au-delà de 23");
  /* la progression d’origine n’est pas touchée : « J’entends » garde tous ses sons */
  assert.equal(K.paliers("phono", { phono: phonoDone(23) }, {}, { sounds: SOUNDS }).total, 32); assert.equal(K.paliers("phono", { phono: phonoDone(23) }, {}, { sounds: SOUNDS }).next, 23);
  ok("J’entends un son dans un mot : 23 étapes (la 23e = « an »), terminée ensuite, jamais la 24e ; « J’entends » garde ses 32 sons");
  /* Je trouve le son : fermé avant l’étape 10, seuil réglable par insertion */
  const tl = from => [{ id: "bb", act: "trouve", at: "prenom", after: "", rep: 1, from }], TU = { trouve: H.trouveUnits(ALL, {}) };
  const Et = k => { const e = E(k); e.units.trouve = TU.trouve; return e; };
  R = K.route(its, st0, K.listClean(tl(10)), { carte: {} }, {}, Et(9));
  assert.equal(R.seq[0].s.st, "skip"); assert.match(R.seq[0].s.why, /disponible après l’étape 10 de « J’entends un son dans un mot »/); assert.equal(R.seq[R.cur].t, "item");
  R = K.route(its, st0, K.listClean(tl(10)), { carte: {} }, {}, Et(10));
  assert.equal(R.seq[R.cur].t, "ins"); assert.equal(R.seq[R.cur].ins.act, "trouve");
  assert.equal(K.route(its, st0, K.listClean(tl(0)), { carte: {} }, {}, Et(0)).seq[0].s.st, "todo", "seuil 0 : ouvert tout de suite");
  assert.equal(K.route(its, st0, K.listClean(tl(5)), { carte: {} }, {}, Et(5)).seq[0].s.st, "todo"); assert.equal(K.route(its, st0, K.listClean(tl(5)), { carte: {} }, {}, Et(4)).seq[0].s.st, "skip");
  assert.equal(K.listClean([{ id: "bb", act: "trouve", at: "prenom" }])[0].from, 10, "seuil absent = 10");
  assert.deepEqual(K.suite(K.listClean(tl(10)), { carte: {} }, {}, Et(3), null), [], "à poursuivre : fermé aussi tant que l’étape n’est pas validée");
  ok("Je trouve le son : fermé tant que l’étape 10 de « J’entends un son dans un mot » n’est pas validée ; seuil réglable (0, 5, 10…) par insertion");
}
{
  /* parcours GS par défaut et parcours personnalisés */
  const def = K.listFor(null, "x");
  assert.deepEqual(def.map(x => x.act), ["syll", "phonogs", "trouve", "lettres", "trois"]); assert.equal(def[2].from, 10);
  assert.deepEqual(K.listFor(null, "x", true).map(x => x.act), ["syll", "phonogs", "trouve", "trois"], "parcours des lettres personnalisé : « Je révise » (25/12/2026) n’est pas ajouté");
  assert.deepEqual(K.listFor({ students: { x: [] } }, "x"), [], "liste vide enregistrée : parcours personnalisé sans activité (le défaut ne revient pas)");
  const old = [{ id: "x1", act: "debut", at: "g1", after: "cap", rep: 1 }];
  assert.deepEqual(K.listFor({ students: { x: old } }, "x"), old, "une liste déjà enregistrée ne reçoit aucune activité par défaut");
  assert.equal(K.custom({ students: { x: [] } }, "x"), true); assert.equal(K.custom({ students: {} }, "x"), false);
  assert.deepEqual(K.clean({ students: { x: [], y: old } }).students, { x: [], y: old });
  /* boucle par défaut : syllabes et J’entends un son dans un mot au départ, Je trouve le son et l’évaluation à la fin */
  const its = items("Moi"), R = K.route(its, D.lecState(null), def, { carte: {} }, {}, { units: {}, why: {}, gate: H.gate });
  const loop = R.groups[0].loop.map(x => x.t === "ins" ? x.ins.act : x.comp);
  assert.deepEqual(loop.slice(0, 2), ["syll", "phonogs"]); assert.deepEqual(loop.slice(-3), ["trouve", "lettres", "trois"]);
  ok("parcours GS par défaut : les quatre activités du cahier et « Je révise » ; une liste enregistrée (même vide) gagne et reste inchangée");
}
{
  /* évaluation « Les trois écritures » */
  const b = D.evalBuild(["A", "L", "I", "B"], ["cap", "script", "curs"]);
  assert.equal(b.qs.length, 4);
  b.qs.forEach(q => {
    assert.equal(q.tiles.filter(t => t.t).length, 3, "la lettre cible dans ses trois écritures"); assert.equal(q.tiles.length, 9);
    assert.deepEqual(q.tiles.filter(t => t.t).map(t => t.w).sort(), ["cap", "curs", "script"]);
    ["cap", "script", "curs"].forEach(w => assert.equal(q.tiles.filter(t => t.w === w).length, 3, "trois lettres par écriture, mélangées"));
    assert.equal(new Set(q.tiles.map(t => t.L + t.w)).size, 9, "pas de case en double");
    assert.ok(q.tiles.filter(t => !t.t).every(t => t.L !== q.L), "aucun piège n’est la lettre cible");
    if (q.L === "L") assert.ok(!q.tiles.some(t => t.L === "I" && t.w === "cap"), "I capitale jamais en piège de l");
  });
  /* pièges plausibles : au moins un piège de confusion visuelle par grille */
  b.qs.forEach(q => assert.ok(q.tiles.some(t => !t.t && ((D.VISUEL[t.w][q.L] || "") + (D.CONFUS[q.L] || "")).indexOf(t.L) >= 0), q.L + " : pièges plausibles"));
  const q0 = b.qs[0], tg = q0.tiles.map((t, i) => t.t ? i : -1).filter(i => i >= 0), other = q0.tiles.findIndex(t => !t.t);
  assert.equal(D.evalCheck(q0, tg).ok, true); assert.equal(D.evalCheck(q0, tg.slice(0, 2)).ok, false, "une écriture oubliée : faux");
  assert.equal(D.evalCheck(q0, tg.concat([other])).ok, false, "une lettre en trop : faux"); assert.equal(D.evalCheck(q0, []).ok, false);
  /* jamais le même tirage : même hasard rejoué, tirage précédent refusé */
  const seq = seed => { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; };
  const a1 = D.evalBuild(["A", "L", "I"], ["cap", "script", "curs"], seq(42)), a2 = D.evalBuild(["A", "L", "I"], ["cap", "script", "curs"], seq(42), a1.sig);
  assert.equal(D.evalBuild(["A", "L", "I"], ["cap", "script", "curs"], seq(42)).sig, a1.sig); assert.notEqual(a2.sig, a1.sig, "le tirage précédent n’est jamais rejoué tel quel");
  assert.deepEqual(D.evalBuild(["A"], ["cap"]).qs, [], "une seule écriture : pas d’évaluation");
  assert.equal(D.evalBuild(["A"], ["cap", "curs"]).qs[0].tiles.length, 6, "deux écritures dans le parcours : l’évaluation les mêle");
  /* une unité par groupe de lettres entièrement validé */
  const its = items("Moi"), none = K.troisUnits(its, D.lecState(null), D, {});
  assert.deepEqual(none, []);
  const st1 = stWith("Moi", x => x.step.groupId === "prenom" && x.comp !== "ordre"), u1 = K.troisUnits(its, st1, D, {});
  assert.deepEqual(u1.map(u => u.k), ["prenom"]); assert.deepEqual(u1[0].writings, ["cap", "script", "curs"]); assert.deepEqual(u1[0].letters, ["M", "O", "I"]);
  const st2 = stWith("Moi", x => x.step.groupId === "prenom" && x.comp !== "ordre" && x.comp !== "curs");
  assert.deepEqual(K.troisUnits(its, st2, D, {}), [], "une écriture du groupe pas validée : pas d’évaluation");
  assert.equal(K.troisUnits(its, st1, D, { prenom: 5 })[0].done, true);
  assert.equal(K.INFO.trois.badge, "Évaluation");
  ok("Les trois écritures : capitale, script et cursive mêlées, pièges plausibles, oubli ou lettre en trop = faux, tirage jamais rejoué, un groupe validé = une évaluation");
}

/* ---------- 2. navigateur ---------- */
const ANS = {}; "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").forEach(L => { ANS[L] = 0; });
function gsProgress(name, keep, extra) { return Object.assign({ diagnostic: { done: true, answers: ANS }, rituel: { lecture: 1 }, lecture: lecture(stWith(name, keep)), series: [{ id: "f1", c: "cap", k: "x", ok: true, t: 1 }] }, extra || {}); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
/* enregistrement des mots : le vrai s’il est dans le dépôt, sinon un faux (bips) pour la mécanique */
function audioFor() {
  const site = path.join(__dirname, "test-site", "audio"), real = path.join(__dirname, "..", "audio", "gs-mots.json");
  if (fs.existsSync(real)) { ["gs-mots.json", "gs-mots.mp3"].forEach(f => fs.copyFileSync(path.join(__dirname, "..", "audio", f), path.join(site, f))); return { map: JSON.parse(fs.readFileSync(real, "utf8")), fake: false }; }
  const dur = 260, gap = 90, map = { src: "audio/gs-mots.mp3?v=essai", sprite: {}, emp: {} };
  H.WORDS.forEach((x, i) => { map.sprite[x.w] = [i * (dur + gap), dur]; map.emp[x.w] = (0xabc000 + i).toString(16); });
  execFileSync("ffmpeg", ["-y", "-f", "lavfi", "-i", "sine=frequency=440:duration=" + (H.WORDS.length * (dur + gap) / 1000 + 0.5), "-ac", "1", "-b:a", "32k", path.join(site, "gs-mots.mp3")], { stdio: "ignore" });
  fs.writeFileSync(path.join(site, "gs-mots.json"), JSON.stringify(map));
  return { map, fake: true };
}

(async () => {
  let chromium; try { chromium = require("playwright").chromium; } catch (e) { console.log("Playwright absent : écrans non essayés"); process.exit(1); }
  const AUD = audioFor(), EMP = AUD.map.emp;
  console.log(AUD.fake ? "(son : FAUX enregistrement d’essai, bips ; aucun enregistrement réel des mots dans le dépôt)" : "(son : enregistrement réel du dépôt, " + Object.keys(EMP).length + " mots)");
  const okAll = { ok: {}, no: {} }; Object.keys(EMP).forEach(w => { okAll.ok[w] = EMP[w]; });
  const srv = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")], { stdio: "ignore" });
  let browser;
  try {
    await sleep(700);
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ["--autoplay-policy=no-user-gesture-required"] });
    const errors = [];
    async function page(ctxOpts, init, arg) {
      const ctx = await browser.newContext(Object.assign({ reducedMotion: "reduce" }, ctxOpts)), p = await ctx.newPage();
      p.setDefaultTimeout(9000);
      p.on("pageerror", e => errors.push(e.message));
      await p.route("**/*", r => r.request().url().startsWith(url) ? r.continue() : r.abort());
      await p.addInitScript(init, arg);
      return p;
    }
    async function shot(p, name, sel) { if (!SHOTS) return; fs.mkdirSync(SHOTS, { recursive: true }); const t = sel ? p.locator(sel).first() : p; await t.screenshot({ path: path.join(SHOTS, name + ".png") }); }
    const noScroll = async (p, what) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), what + " : pas de défilement horizontal");

    /* ================= enseignant : Ma classe › fiche GS › Son parcours ================= */
    const TEACH = { gs: ["p4", "p5"], progress: {
      p4: { gs: gsProgress("Alya", x => x.step.groupId === "prenom" && x.comp !== "ordre"), phono: phonoDone(3) },
      p5: { gs: gsProgress("Karim", () => false) } } };
    const teacherInit = v => { window.speechSynthesis = undefined; window.__gsDefaut = true; window.__gsSansEcoute = !v.livre; try { localStorage.setItem("sb-test-auth-token", JSON.stringify({ access_token: "x" })); } catch (e) {} window.__carteFixture = v.fx; if (v.seed) { try { if (!sessionStorage.getItem("fake-zoo-settings")) sessionStorage.setItem("fake-zoo-settings", JSON.stringify(v.seed)); } catch (e) {} } };
    async function teacher(opts, seed, livre) {
      const p = await page(opts, teacherInit, { fx: TEACH, seed: seed || null, livre: !!livre });
      await p.goto(url + "enseignants-test.html?teacher=1&pedago=1&gs=1");
      await p.locator(".teacher-nav [data-tab=pedagogie]").evaluate(el => el.click());
      await p.locator(".pb-kid").first().waitFor();
      return p;
    }
    async function editOn(p) { const m = p.locator('.gsx [data-pv="edit"][aria-expanded="false"]'); if (await m.count()) await m.click(); }
    async function kid(p, name) { if (await p.locator(".pb-fback").count()) await p.locator(".pb-fback").click(); await p.locator(".pb-kid", { hasText: name }).first().click(); await p.locator(".pb-c1reg").waitFor(); await p.locator(".gsx").waitFor(); await editOn(p); }
    const settings = p => p.evaluate(() => JSON.parse(JSON.stringify(window.__auth.zooSettings.settings)));
    const nodes = p => p.locator(".gsx-loop li.gsx-node.ins").evaluateAll(a => a.map(x => x.innerText.replace(/\s+/g, " ")));

    let t = await teacher({ viewport: { width: 1280, height: 900 } });
    await kid(t, "Karim");
    assert.equal(await t.locator(".gsx-default").getAttribute("data-gsx-default"), "1");
    assert.match(await t.locator(".gsx-default").innerText(), /Parcours GS par défaut/);
    let ns = await nodes(t);
    assert.equal(ns.length, 5, "les quatre activités par défaut et « Je révise » sont dans la boucle : " + ns.join(" | "));
    assert.match(ns[0], /Je compte les syllabes.*sautée : aucun mot validé à l’écoute par un adulte/); assert.match(ns[1], /J’entends un son dans un mot.*étape 1 sur 23/);
    assert.match(ns[2], /Je repère le son dans la bonne syllabe.*sautée/); assert.match(ns[3], /Je révise/); assert.match(ns[4], /Évaluation : les trois écritures des lettres.*📋 Évaluation.*sautée : aucun groupe de lettres terminé à évaluer/);
    assert.equal((await settings(t)).paths && (await settings(t)).paths.gs && (await settings(t)).paths.gs.inserts, undefined, "afficher le parcours par défaut n’enregistre rien");
    await shot(t, "1-enseignant-parcours-defaut", ".gsx");
    /* 🎧 Mots à écouter : rien n’est validé ; « Valider » reste fermé tant que le mot n’a pas été écouté jusqu’au bout */
    const mots = t.locator(".gsx-mots");
    assert.match(await mots.locator(":scope > summary").innerText(), new RegExp("Mots à écouter : 0 validé sur " + H.WORDS.length + " · " + H.WORDS.length + " à écouter"));
    await mots.locator(":scope > summary").click();
    assert.match(await mots.innerText(), /voix de synthèse : seule votre écoute vaut validation/);
    const row = w => mots.locator('.gsx-word[data-word="' + w + '"]');
    assert.equal(await row("chat").getAttribute("data-st"), "ecouter"); assert.equal(await row("chat").locator(".gsx-wok").isDisabled(), true, "pas de validation sans écoute");
    await row("chat").locator(".gsx-wplay").click();
    await row("chat").locator(".gsx-wok:not([disabled])").waitFor();
    await row("chat").locator(".gsx-wok").click();
    await t.waitForFunction(w => window.__auth.zooSettings.settings.gsMots && window.__auth.zooSettings.settings.gsMots.ok[w], "chat");
    assert.equal((await settings(t)).gsMots.ok.chat, EMP.chat, "la validation garde l’empreinte du fichier écouté");
    assert.equal(await row("chat").getAttribute("data-st"), "ok");
    await row("lit").locator(".gsx-wno").click();
    await t.waitForFunction(() => window.__auth.zooSettings.settings.gsMots.no.lit === 1);
    assert.equal(await row("lit").getAttribute("data-st"), "no"); assert.match(await row("lit").innerText(), /écarté \(douteux\)/);
    await row("lit").locator(".gsx-wundo").click();
    await t.waitForFunction(() => !window.__auth.zooSettings.settings.gsMots.no.lit);
    assert.equal(await row("lit").getAttribute("data-st"), "ecouter");
    assert.match(await mots.locator(":scope > summary").innerText(), /Mots à écouter : 1 validé sur/);
    assert.equal(await mots.locator(".gsx-refus li").count(), H.REFUS.length);
    ns = await nodes(t); assert.match(ns[0], /Je compte les syllabes.*sautée/, "un seul mot validé : l’activité reste fermée");
    await shot(t, "2-enseignant-mots-a-ecouter", ".gsx-mots");
    ok("enseignant : parcours GS par défaut affiché sans rien enregistrer ; « Mots à écouter » : écoute obligatoire avant « Valider », empreinte gardée, mot douteux écarté puis remis");

    /* la suite avec tous les mots validés (posés dans les réglages comme le ferait l’écran, mot par mot) */
    const seedAll = await settings(t); seedAll.gsMots = okAll;
    await t.context().close();
    t = await teacher({ viewport: { width: 1280, height: 900 } }, { settings: seedAll });
    await kid(t, "Alya");
    ns = await nodes(t);
    assert.match(ns[0], /Je compte les syllabes/); assert.match(ns[1], /J’entends un son dans un mot/); assert.match(ns[3], /Je révise/); assert.match(ns[4], /Évaluation : les trois écritures des lettres.*📋 Évaluation/); assert.doesNotMatch(ns[3], /sautée/, "lettres du prénom validées : l’évaluation est à faire");
    /* étape 1 d’Alya terminée (lettres du prénom) : la boucle affichée est celle de l’étape en cours ; on regarde l’étape 1 */
    await t.locator(".gsx .pb-c1dot, .gsx [data-step]").first().waitFor({ state: "attached" }).catch(() => {});
    const cat0 = await t.evaluate(() => Array.prototype.map.call(document.querySelectorAll(".gsx-loop li.gsx-node.ins"), x => x.getAttribute("data-ins")));
    assert.deepEqual(cat0, ["d1", "d2", "d3", "d5", "d4"]);
    /* le vrai « + » : les quatre nouvelles entrées, l’évaluation reconnaissable par son texte */
    await t.locator(".gsx-add:not([disabled])").first().click();
    await t.locator(".gsx-ed").waitFor();
    const acts = await t.locator(".gsx-acts [data-act]").evaluateAll(a => a.map(x => x.getAttribute("data-act")));
    assert.deepEqual(acts, K.ACTS); ["phonogs", "syll", "trouve", "trois"].forEach(a => assert.ok(acts.indexOf(a) >= 0, a + " est dans le catalogue du +"));
    const txt = async a => (await t.locator('.gsx-acts [data-act="' + a + '"]').innerText()).replace(/\s+/g, " ");
    assert.match(await txt("phonogs"), /J’entends un son dans un mot étape 4 sur 23 · 3 faits/); assert.match(await txt("syll"), /Je compte les syllabes niveau 1 sur 3/);
    assert.match(await txt("trouve"), /Je repère le son dans la bonne syllabe son 1 sur \d+/); assert.match(await txt("trois"), /Évaluation : les trois écritures des lettres 📋 Évaluation groupe de lettres 1 sur 1/);
    assert.match(await txt("phono"), /J’entends un son dans un mot \(sons du CP\) son 4 sur 32/, "« J’entends » d’origine garde ses 32 sons");
    await shot(t, "3-enseignant-catalogue", ".gsx-ed");
    /* insérer « Je compte les syllabes » au départ de l’étape : le parcours devient personnalisé = les 4 par défaut + l’ajout */
    await t.locator('.gsx-acts [data-act="syll"]').click();
    await t.locator(".gsx-ed button.primary", { hasText: "Enregistrer" }).click();
    await t.waitForFunction(() => { const s = window.__auth.zooSettings.settings.paths; return s && s.gs && s.gs.inserts && Array.isArray(s.gs.inserts.students.p4); });
    let saved = (await settings(t)).paths.gs.inserts.students;
    assert.deepEqual(Object.keys(saved), ["p4"], "aucun autre élève touché"); assert.equal(saved.p4.length, 6); assert.deepEqual(saved.p4.filter(x => /^d\d$/.test(x.id)).map(x => x.act), ["syll", "phonogs", "trouve", "lettres", "trois"]);
    assert.equal(await t.locator(".gsx-default").getAttribute("data-gsx-default"), "0");
    /* seuil de « Je trouve le son » : réglage de l’insertion */
    await t.locator('li[data-ins="d3"] select[data-from]').selectOption("5");
    await t.waitForFunction(() => window.__auth.zooSettings.settings.paths.gs.inserts.students.p4.some(x => x.id === "d3" && x.from === 5));
    assert.match((await t.locator('li[data-ins="d3"]').innerText()).replace(/\s+/g, " "), /sautée : disponible après l’étape 5 de « J’entends un son dans un mot »/);
    await t.locator('li[data-ins="d3"] select[data-from]').selectOption("0");
    await t.waitForFunction(() => window.__auth.zooSettings.settings.paths.gs.inserts.students.p4.some(x => x.id === "d3" && x.from === 0));
    assert.doesNotMatch((await t.locator('li[data-ins="d3"]').innerText()).replace(/\s+/g, " "), /sautée : disponible après/);
    /* retirer une activité par défaut, puis revenir au parcours par défaut */
    await t.locator('li[data-ins="d1"] .gsx-rm').click();
    await t.waitForFunction(() => window.__auth.zooSettings.settings.paths.gs.inserts.students.p4.every(x => x.id !== "d1"));
    await t.locator(".gsx-reset").click();
    await t.waitForFunction(() => { const s = window.__auth.zooSettings.settings.paths; return !(s && s.gs && s.gs.inserts && s.gs.inserts.students && s.gs.inserts.students.p4); });
    assert.equal(await t.locator(".gsx-default").getAttribute("data-gsx-default"), "1"); assert.equal((await nodes(t)).length >= 2, true);
    ok("enseignant : le vrai « + » propose les 4 nouvelles entrées (évaluation marquée « Évaluation » en texte) ; ajout = parcours personnalisé ; seuil de « Je trouve le son » réglable ; retour au parcours par défaut");

    /* un parcours déjà personnalisé (lots précédents) ne reçoit rien */
    const seedOld = await settings(t); seedOld.paths = seedOld.paths || {}; seedOld.paths.gs = seedOld.paths.gs || { classes: {}, students: {} };
    seedOld.paths.gs.inserts = { students: { p5: [{ id: "x1", act: "debut", at: "prenom", after: "", rep: 1 }] } };
    await t.context().close();
    t = await teacher({ viewport: { width: 375, height: 667 }, hasTouch: true }, { settings: seedOld });
    await kid(t, "Karim");
    ns = await nodes(t);
    assert.equal(ns.length, 1); assert.match(ns[0], /J’entends le début/); assert.equal(await t.locator(".gsx-default").getAttribute("data-gsx-default"), "0");
    assert.deepEqual((await settings(t)).paths.gs.inserts.students.p5, seedOld.paths.gs.inserts.students.p5, "liste enregistrée inchangée");
    await t.locator(".gsx-mots > summary").click(); await noScroll(t, "téléphone 375 px, fiche GS et mots à écouter");
    await shot(t, "4-enseignant-telephone", ".gsx");
    await t.context().close();
    ok("enseignant : un parcours déjà personnalisé garde exactement sa liste ; téléphone 375 × 667 sans défilement horizontal");

    /* ================= élève : vrai Zoo ================= */
    const pupilInit = v => { window.speechSynthesis = undefined; window.__gsSansEcoute = !v.livre; if (v.def) window.__gsDefaut = true; window.__gsPathFixture = { inserts: v.inserts || undefined, place: v.place }; window.__progressFixture = v.progress; window.__gsMotsFixture = v.mots || undefined; if (v.old) { try { delete window.PointerEvent; } catch (e) { window.PointerEvent = undefined; } } };
    async function pupil(o) {
      const p = await page(o.ctx || { viewport: { width: 375, height: 667 }, hasTouch: true }, pupilInit, { def: o.def !== false, inserts: o.inserts, progress: o.progress, mots: o.mots, old: o.old, livre: !!o.livre });
      await p.goto(url + "zoo-test.html?gs=1&sanscadeau=1" + (o.noReward ? "&sansrecompense=1" : ""));
      await p.locator("#home-body .home-hero .go-next").waitFor();
      await p.waitForFunction(() => !!window.ZooGSCahierUI.audioMap());
      await p.waitForFunction(() => !document.querySelector("#v-home").hidden);
      await sleep(250);
      return p;
    }
    const hero = p => p.locator("#home-body .home-hero").innerText();
    const home = p => p.evaluate(() => { const d = __t.getData(); d.wheels = []; d.evos = []; document.querySelectorAll(".evo, .game-result").forEach(x => x.remove()); __t.show("home"); __t.renderHome(); }).then(() => hero(p));
    const prog = p => p.evaluate(() => { const d = __t.getData(), sid = __t.getSes().sid; return JSON.parse(JSON.stringify({ gs: ZooGS.clean(d.gs[sid]), phono: d.phono[sid] || {}, coins: d.coins[sid] || 0 })); });
    const go = p => p.locator("#home-body .home-hero .go-next").click();
    const units = (p, a) => p.evaluate(x => (ZooGSCtx().carte.engines(__t.getSes().sid).units[x] || []), a);
    const wheels = p => p.evaluate(() => ZooGSCtx().pendingWheels(__t.getSes().sid).map(w => w.id));
    const back = async (p, rewarded = false) => {
      assert.equal((await wheels(p)).length, rewarded ? 1 : 0, "un seul tour si la réussite est récompensée");
      if (rewarded) {
        assert.match((await wheels(p))[0], /^gs:cahier:/);
        await p.locator("#v-roue").waitFor();
        await p.locator("#btn-spin").click();
        await p.locator("#btn-wheel-done").click();
        assert.equal((await wheels(p)).length, 0, "le tour est consommé une seule fois");
      } else {
        const b = p.locator("#gs-body [data-gc-end] button");
        assert.deepEqual(await b.evaluateAll(a => a.map(x => x.textContent.trim())), ["Continuer ➜"]);
        await b.click();
      }
      await p.locator("#home-body .home-hero .go-next").waitFor();
      return hero(p);
    };
    const cur = p => p.evaluate(() => { const R = ZooGSCahierUI.run; return R ? JSON.parse(JSON.stringify({ act: R.act, n: R.n, total: R.items.length, it: R.items[R.n - 1], unit: R.unit, key: R.key, failed: R.failed })) : null; });
    const fresh = () => gsProgress("Moi", () => false);

    /* --- parcours par défaut, élève neuf, aucun mot validé : J’entends un son dans un mot étape 1, puis les lettres --- */
    let p = await pupil({ progress: { gs: fresh() } });
    assert.deepEqual((await units(p, "phonogs")).map(u => u.k), SOUNDS.slice(0, 23).map(s => s.id), "les 23 premières étapes de « J’entends », dans l’ordre de la progression");
    assert.deepEqual(await units(p, "syll"), [], "aucun mot validé : « Je compte les syllabes » n’a rien à proposer");
    assert.match(await hero(p), /J’entends un son dans un mot/);
    await go(p); await p.locator("#v-phono").waitFor({ state: "visible" });
    assert.deepEqual(await p.evaluate(() => [__t.PH.run.sound.id, __t.PH.run.gs, __t.PH.run.gsAct, __t.PH.run.items.length]), ["voy", "gs:prenom:d2", "phonogs", 8], "le moteur de « J’entends », étape 1, 8 images");
    await p.evaluate(() => { __t.PH.run.failed = 0; __t.PH.run.n = __t.PH.run.items.length; __t.phonoEnd(); });
    let s = await prog(p);
    assert.equal(s.phono.done.voy, true, "même réussite que « J’entends » (progress.phono)"); assert.ok(s.coins >= 2, "récompense en pièces de la première validation du son"); assert.equal(s.gs.carte.loop["gs:prenom:d2"], true);
    assert.match(await home(p), /Je joue avec les lettres/, "le tour est fait : les lettres reprennent");
    await p.context().close();
    ok("élève, parcours par défaut : « J’entends un son dans un mot » étape 1 par le vrai moteur de « J’entends » ; sans mot validé, « Je compte les syllabes » est sautée");

    /* --- 23 étapes, pas une de plus --- */
    p = await pupil({ progress: { gs: fresh(), phono: phonoDone(22) } });
    assert.match(await hero(p), /J’entends un son dans un mot/);
    await go(p); await p.locator("#v-phono").waitFor({ state: "visible" });
    assert.equal(await p.evaluate(() => __t.PH.run.sound.id), "an", "étape 23 = an");
    await p.evaluate(() => { __t.PH.run.failed = 0; __t.PH.run.n = __t.PH.run.items.length; __t.phonoEnd(); });
    assert.equal(await p.locator("#phono-body button", { hasText: /J’écoute|son suivant/i }).count(), 0, "aucune suite du CP proposée");
    assert.doesNotMatch(await home(p), /J’entends un son dans un mot/);
    await p.context().close();
    p = await pupil({ progress: { gs: fresh(), phono: phonoDone(23) } });
    assert.doesNotMatch(await hero(p), /J’entends/, "23 étapes faites : l’activité n’est plus proposée");
    assert.equal(await p.evaluate(() => { const sid = __t.getSes().sid; return [__t.gsPlay(sid, "phonogs", "gs:prenom:d2", "ai"), !!__t.PH.run, !!__t.PH.pick]; }).then(a => a.join()), "false,false,false", "la 24e étape (ai) ne peut pas être lancée par J’entends un son dans un mot");
    assert.equal((await prog(p)).phono.done.ai, undefined);
    /* GS terminé : pas de « à poursuivre » sur la 24e */
    await p.context().close();
    p = await pupil({ progress: { gs: gsProgress("Moi", () => true, { carte: { loop: {}, did: { trois: { prenom: 1, g1: 1, g2: 1, g3: 1, g4: 1, fin: 1 } } } }), phono: phonoDone(23) } });
    assert.doesNotMatch(await hero(p), /J’entends/, "parcours GS terminé : la 24e étape ne fuit pas dans « à poursuivre »");
    await p.context().close();
    ok("élève : « J’entends un son dans un mot » s’arrête à l’étape 23 (an) ; la 24e (ai) n’est ni proposée, ni lançable, ni « à poursuivre »");

    /* --- Je compte les syllabes : mots validés seulement, vrais boutons --- */
    p = await pupil({ progress: { gs: fresh() }, mots: okAll, noReward: true });
    assert.deepEqual((await units(p, "syll")).map(u => u.k), ["n2", "n3", "n4"]);
    assert.match(await hero(p), /Je compte les syllabes/);
    await go(p); await p.locator('#gs-body [data-gc="syll"]').waitFor();
    let c = await cur(p);
    assert.equal(c.act, "syll"); assert.equal(c.total, 8); assert.equal(c.unit, "n2");
    const sylSeen = [];
    for (let i = 0; i < 8; i++) {
      await p.locator('#gs-body [data-gc="syll"] .listen-count', { hasText: "Mot " + (i + 1) + " sur 8" }).waitFor();
      c = await cur(p); sylSeen.push(c.it.w);
      assert.ok([1, 2].indexOf(c.it.n) >= 0, "niveau 1 : mots de 1 ou 2 syllabes");
      /* le mot n’est écrit nulle part (ni texte, ni étiquette) ; quatre réponses 1 à 4 ; un bouton pour réécouter */
      const dom = await p.locator("#gs-body").evaluate(el => el.innerText + " " + Array.prototype.map.call(el.querySelectorAll("[aria-label],[title]"), x => (x.getAttribute("aria-label") || "") + (x.getAttribute("title") || "")).join(" "));
      assert.ok(dom.toLowerCase().indexOf(c.it.w) < 0, "le mot « " + c.it.w + " » n’apparaît pas à l’écran");
      assert.deepEqual(await p.locator("#gs-body .gc-num").evaluateAll(a => a.map(x => x.getAttribute("data-n"))), ["1", "2", "3", "4"]);
      assert.equal(await p.locator("#gs-body .listen-play").count(), 1);
      if (i === 0) { await shot(p, "5-eleve-syllabes"); await noScroll(p, "Je compte les syllabes, 375 px"); await p.locator("#gs-body .listen-play").click(); }
      if (i === 3) {   /* une erreur : signe ✗ et phrase (pas la couleur seule), la bonne réponse porte ✓ */
        await p.locator('#gs-body .gc-num[data-n="' + (c.it.n === 1 ? 2 : 1) + '"]').click();
        assert.match(await p.locator("#gs-body .listen-msg").innerText(), new RegExp("Ce mot a " + c.it.n + " syllabe"));
        assert.equal(await p.locator("#gs-body .gc-num.bad .gc-mark").innerText(), "✗"); assert.equal(await p.locator("#gs-body .gc-num.good .gc-mark").innerText(), "✓");
      } else await p.locator('#gs-body .gc-num[data-n="' + c.it.n + '"]').click();
    }
    await p.locator('#gs-body [data-gc-end="syll"]').waitFor({ state: "attached", timeout: 15000 });
    assert.equal(await p.locator("#gs-body [data-gc-end]").getAttribute("data-ok"), "1", "une erreur permise sur 8");
    sylSeen.forEach(w => assert.ok(okAll.ok[w], w));
    s = await prog(p);
    assert.ok(s.gs.carte.did.syll.n2 > 0, "niveau 1 gagné"); assert.equal(s.gs.carte.loop["gs:prenom:d1"], true);
    assert.match(await back(p), /J’entends un son dans un mot/, "retour à l’accueil GS : activité suivante de la boucle");
    await p.context().close();
    /* série ratée : comptée dans le tour, rien de gagné */
    p = await pupil({ progress: { gs: fresh() }, mots: okAll });
    await go(p); await p.locator('#gs-body [data-gc="syll"]').waitFor();
    for (let i = 0; i < 8; i++) {
      await p.locator('#gs-body [data-gc="syll"] .listen-count', { hasText: "Mot " + (i + 1) + " sur 8" }).waitFor({ timeout: 15000 });
      c = await cur(p);
      await p.locator('#gs-body .gc-num[data-n="' + (i < 2 ? (c.it.n === 1 ? 2 : 1) : c.it.n) + '"]').click();
    }
    await p.locator('#gs-body [data-gc-end="syll"]').waitFor({ state: "attached", timeout: 15000 });
    assert.equal(await p.locator("#gs-body [data-gc-end]").getAttribute("data-ok"), "0");
    s = await prog(p); assert.ok(!(s.gs.carte.did && s.gs.carte.did.syll), "deux erreurs : niveau pas gagné"); assert.equal(s.gs.carte.loop["gs:prenom:d1"], true, "exercice compté dans le tour");
    await back(p); await p.context().close();
    /* mots non validés isolés : seuls sept mots validés → seulement eux ; validation d’un autre fichier ignorée */
    const few = { ok: {}, no: {} }; ["chat", "lit", "nez", "vélo", "moto", "lapin", "bateau"].forEach(w => { few.ok[w] = EMP[w]; });
    p = await pupil({ progress: { gs: fresh() }, mots: few });
    assert.deepEqual((await units(p, "syll")).map(u => u.k), ["n2"]);
    await go(p); await p.locator('#gs-body [data-gc="syll"]').waitFor();
    const used = await p.evaluate(() => ZooGSCahierUI.run.items.map(x => x.w));
    used.forEach(w => assert.ok(few.ok[w], "« " + w + " » n’est pas validé et ne doit pas être joué"));
    await p.context().close();
    const stale = { ok: {}, no: {} }; Object.keys(EMP).forEach(w => { stale.ok[w] = "0123abcd"; });
    p = await pupil({ progress: { gs: fresh() }, mots: stale });
    assert.deepEqual(await units(p, "syll"), [], "validations d’un ancien fichier : plus aucun mot activable"); assert.doesNotMatch(await hero(p), /syllabes/);
    await p.context().close();
    ok("élève, Je compte les syllabes : mot seul jamais écrit, réécoutable, réponses 1 à 4, une erreur permise ; série ratée comptée sans rien gagner ; seuls les mots validés sur le fichier actuel sont joués");

    /* --- Je trouve le son : fermé avant l’étape 10 de J’entends un son dans un mot, puis joué --- */
    const onlyTrouve = from => [{ id: "tt", act: "trouve", at: "prenom", after: "", rep: 1, from }];
    p = await pupil({ def: false, inserts: onlyTrouve(10), progress: { gs: fresh(), phono: phonoDone(9) }, mots: okAll });
    assert.match(await hero(p), /Je joue avec les lettres/, "9 étapes validées : « Je trouve le son » est fermé");
    await p.context().close();
    p = await pupil({ def: false, inserts: onlyTrouve(0), progress: { gs: fresh() }, mots: okAll });
    assert.match(await hero(p), /Je trouve le son/, "seuil 0 : ouvert tout de suite");
    await p.context().close();
    p = await pupil({ def: false, inserts: onlyTrouve(10), progress: { gs: fresh(), phono: phonoDone(10) }, mots: okAll });
    assert.match(await hero(p), /Je trouve le son/, "étape 10 validée : ouvert");
    await go(p); await p.locator('#gs-body [data-gc="trouve"]').waitFor();
    c = await cur(p); assert.equal(c.unit, "t-a"); assert.equal(c.total, 6);
    for (let i = 0; i < 6; i++) {
      await p.locator('#gs-body [data-gc="trouve"] .listen-count', { hasText: "Mot " + (i + 1) + " sur 6" }).waitFor({ timeout: 15000 });
      c = await cur(p);
      const x = H.word(c.it.w);
      assert.ok(x.n >= 2 && x.ph.filter(sy => sy.indexOf("a") >= 0).length === 1 && x.ph[c.it.pos].indexOf("a") >= 0, c.it.w + " : « a » dans une seule syllabe, celle attendue");
      assert.equal(await p.locator("#gs-body .gc-box").count(), x.n, "une case par syllabe");
      const dom = await p.locator("#gs-body").evaluate(el => el.innerText + " " + Array.prototype.map.call(el.querySelectorAll("[aria-label],[title]"), y => (y.getAttribute("aria-label") || "") + (y.getAttribute("title") || "")).join(" "));
      assert.ok(dom.toLowerCase().indexOf(c.it.w) < 0, "le mot n’est pas écrit"); assert.doesNotMatch(dom, /« a »|lettre/i, "ni lettre ni graphème à l’écran : on cherche un son");
      assert.deepEqual(await p.locator("#gs-body .gc-hear button").evaluateAll(a => a.map(b => b.getAttribute("data-hear"))), ["son", "mot"], "le son et le mot se réécoutent");
      if (i === 0) { await shot(p, "6-eleve-trouve-le-son"); await noScroll(p, "Je trouve le son, 375 px"); await p.locator('#gs-body [data-hear="mot"]').click(); }
      if (i === 1) {
        await p.locator('#gs-body .gc-box[data-pos="' + (c.it.pos === 0 ? 2 : 1) + '"]').click();
        assert.match(await p.locator("#gs-body .listen-msg").innerText(), new RegExp("Le son est dans la case " + (c.it.pos + 1)));
        assert.equal(await p.locator("#gs-body .gc-box.bad .gc-mark").innerText(), "✗");
      } else await p.locator('#gs-body .gc-box[data-pos="' + (c.it.pos + 1) + '"]').click();
    }
    await p.locator('#gs-body [data-gc-end="trouve"]').waitFor({ state: "attached", timeout: 15000 });
    assert.equal(await p.locator("#gs-body [data-gc-end]").getAttribute("data-ok"), "1");
    s = await prog(p); assert.ok(s.gs.carte.did.trouve["t-a"] > 0, "son « a » gagné");
    await back(p, true); await p.context().close();
    ok("élève, Je trouve le son : fermé avant l’étape 10 de « J’entends un son dans un mot », ouvert après (ou tout de suite au seuil 0) ; une case par syllabe, mot jamais écrit, son et mot réécoutables, une erreur permise");

    /* --- Évaluation « Les trois écritures » : fin d’étape, 100 % exigé, autre tirage à chaque passation --- */
    /* « Je révise » (25/12/2026) précède l’évaluation à la fin de l’étape : ici elle est déjà faite (tools/test_gs_revise.js l’essaie à part) */
    const endOfStep1 = extra => Object.assign({ gs: gsProgress("Moi", x => x.step.groupId === "prenom", Object.assign({ carte: { loop: { "gs:prenom:d5": true } } }, extra)), phono: phonoDone(23) });
    p = await pupil({ progress: endOfStep1() });
    assert.match(await hero(p), /📋 Évaluation · Les trois écritures/, "l’évaluation se reconnaît à son texte");
    await shot(p, "7-eleve-accueil-evaluation");
    await go(p); await p.locator('#gs-body [data-gc="trois"]').waitFor();
    assert.match(await p.locator("#gs-body .gc-tag").innerText(), /Évaluation/);
    c = await cur(p); assert.equal(c.total, 3, "une grille par lettre du groupe (M, O, I)");
    const sig1 = await p.evaluate(() => ZooGSCahierUI.run.sig);
    const tiles = () => p.evaluate(() => { const R = ZooGSCahierUI.run; return R.items[R.n - 1].tiles.map(t => ({ L: t.L, w: t.w, t: t.t })); });
    const answer = async pick => {
      const ts = await tiles(), L = await p.locator('#gs-body [data-gc="trois"]').getAttribute("data-letter");
      assert.deepEqual(ts.filter(x => x.t).map(x => x.w).sort(), ["cap", "curs", "script"]); assert.ok(ts.filter(x => x.t).every(x => x.L === L));
      assert.equal(await p.locator("#gs-body .gs-let.w-cap").count(), 3); assert.equal(await p.locator("#gs-body .gs-let.w-script").count(), 3); assert.equal(await p.locator("#gs-body .gs-let.w-curs").count(), 3);
      assert.equal(await p.locator("#gs-body [data-gc-done]").isDisabled(), true, "rien de touché : « J’ai fini » fermé");
      const idx = pick(ts);
      for (const i of idx) await p.locator('#gs-body .gs-let[data-i="' + i + '"]').click();
      assert.equal(await p.locator('#gs-body .gs-let[aria-pressed="true"]').count(), idx.length);
      return ts;
    };
    const targets = ts => ts.map((x, i) => x.t ? i : -1).filter(i => i >= 0);
    /* 1re lettre : parfaite ; police des activités du Zoo (cursive Marelle) ; choix marqué par ✓ et un état « pressé », pas par la couleur seule */
    await answer(targets);
    assert.match(await p.locator("#gs-body .gs-let.w-curs").first().evaluate(el => getComputedStyle(el).fontFamily), /Marelle GS/);
    assert.match(await p.locator("#gs-body .gs-let.w-script").first().evaluate(el => getComputedStyle(el).fontFamily), /Andika/);
    assert.equal(await p.locator("#gs-body .gs-let.sel .gc-tick").first().innerText(), "✓");
    await shot(p, "8-eleve-trois-ecritures"); await noScroll(p, "Les trois écritures, 375 px");
    await p.locator("#gs-body [data-gc-done]").click();
    assert.match(await p.locator("#gs-body .listen-msg").innerText(), /toutes les écritures/);
    await p.locator("#gs-body .gc-done button").click();
    /* 2e lettre : une écriture oubliée */
    await p.locator('#gs-body .listen-count', { hasText: "Lettre 2 sur 3" }).waitFor();
    await answer(ts => targets(ts).slice(0, 2));
    await p.locator("#gs-body [data-gc-done]").click();
    assert.match(await p.locator("#gs-body .listen-msg").innerText(), /Il manquait 1 écriture/); assert.equal(await p.locator("#gs-body .gs-let.miss .gc-tick").innerText(), "!");
    await p.locator("#gs-body .gc-done button").click();
    /* 3e lettre : tout trouvé + une lettre en trop */
    await p.locator('#gs-body .listen-count', { hasText: "Lettre 3 sur 3" }).waitFor();
    await answer(ts => targets(ts).concat([ts.findIndex(x => !x.t)]));
    await p.locator("#gs-body [data-gc-done]").click();
    assert.match(await p.locator("#gs-body .listen-msg").innerText(), /1 lettre en trop/); assert.equal(await p.locator("#gs-body .gs-let.bad .gc-tick").innerText(), "✗");
    await p.locator("#gs-body .gc-done button").click();
    await p.locator('#gs-body [data-gc-end="trois"]').waitFor({ state: "attached" });
    assert.equal(await p.locator("#gs-body [data-gc-end]").getAttribute("data-ok"), "0", "un oubli et une lettre en trop : évaluation non réussie");
    s = await prog(p);
    assert.ok(!(s.gs.carte.did && s.gs.carte.did.trois), "le palier n’est pas validé"); assert.equal(s.gs.carte.ev.prenom.n, 1); assert.equal(s.gs.carte.ev.prenom.sig, sig1);
    const afterFail = await p.evaluate(() => { const d = __t.getData(), sid = __t.getSes().sid; return JSON.parse(JSON.stringify(d.gs[sid])); });
    /* 2 évaluations par tour : la même revient tout de suite, avec un AUTRE tirage ; ratée encore, le parcours n’attend pas */
    assert.match(await back(p), /📋 Évaluation · Les trois écritures/);
    await go(p); await p.locator('#gs-body [data-gc="trois"]').waitFor();
    assert.notEqual(await p.evaluate(() => ZooGSCahierUI.run.sig), sig1, "seconde passation : tirage différent");
    for (let i = 0; i < 3; i++) {
      await p.locator('#gs-body .listen-count', { hasText: "Lettre " + (i + 1) + " sur 3" }).waitFor();
      await answer(ts => targets(ts).slice(0, 1)); await p.locator("#gs-body [data-gc-done]").click(); await p.locator("#gs-body .gc-done button").click();
    }
    await p.locator('#gs-body [data-gc-end="trois"]').waitFor({ state: "attached" });
    assert.doesNotMatch(await back(p), /Évaluation/, "tour fini : le parcours n’attend pas, la suite arrive");
    assert.ok(!((await prog(p)).gs.carte.did || {}).trois, "toujours pas validé");
    await p.context().close();
    /* nouvelle passation (étape suivante terminée) : autre tirage, réussie à 100 % */
    const st2 = lecture(stWith("Moi", x => x.step.groupId === "prenom" || x.step.groupId === "g1"));
    p = await pupil({ progress: { gs: Object.assign({}, afterFail, { lecture: st2, carte: Object.assign({}, afterFail.carte, { loop: Object.assign({}, (afterFail.carte || {}).loop, { "gs:g1:d5": true }) }) }), phono: phonoDone(23) } });
    assert.match(await hero(p), /📋 Évaluation · Les trois écritures/);
    await go(p); await p.locator('#gs-body [data-gc="trois"]').waitFor();
    c = await cur(p); assert.equal(c.unit, "prenom", "l’évaluation ratée revient d’abord");
    const sig2 = await p.evaluate(() => ZooGSCahierUI.run.sig);
    assert.notEqual(sig2, sig1, "nouveau tirage (ordre des lettres, pièges, places)");
    for (let i = 0; i < c.total; i++) {
      await p.locator('#gs-body .listen-count', { hasText: "Lettre " + (i + 1) + " sur " + c.total }).waitFor();
      await answer(targets); await p.locator("#gs-body [data-gc-done]").click(); await p.locator("#gs-body .gc-done button").click();
    }
    await p.locator('#gs-body [data-gc-end="trois"]').waitFor({ state: "attached" });
    assert.equal(await p.locator("#gs-body [data-gc-end]").getAttribute("data-ok"), "1");
    s = await prog(p); assert.ok(s.gs.carte.did.trois.prenom > 0, "100 % : palier validé"); assert.ok(s.gs.carte.ev.prenom.n >= 2);
    assert.match(await back(p, true), /📋 Évaluation · Les trois écritures/, "2 évaluations par tour : celle du groupe suivant arrive ensuite");
    await go(p); await p.locator('#gs-body [data-gc="trois"]').waitFor();
    assert.equal((await cur(p)).unit, "g1");
    await p.context().close();
    ok("élève, Les trois écritures : capitale, script et cursive (polices du Zoo) mêlées ; un oubli ou une lettre en trop = non réussie, palier non validé ; passation suivante = autre tirage ; 100 % = validé");

    /* --- parcours déjà personnalisé, élève de CP, ancien iPad --- */
    p = await pupil({ def: true, inserts: [{ id: "c1", act: "debut", at: "prenom", after: "", rep: 1 }], progress: { gs: fresh() }, mots: okAll });
    assert.match(await hero(p), /J’entends le début/, "parcours personnalisé : son activité, sans les activités par défaut");
    assert.deepEqual(await p.evaluate(() => ZooGSCtx().carte.list(__t.getSes().sid).map(x => x.act)), ["debut"]);
    await p.context().close();
    p = await page({ viewport: { width: 375, height: 667 }, hasTouch: true }, pupilInit, { def: true, progress: {}, mots: okAll });
    await p.goto(url + "zoo-test.html?sanscadeau=1");
    await p.locator("#home-body .go-next").first().waitFor();
    assert.doesNotMatch(await p.locator("#home-body").innerText(), /syllabes|J’entends un son dans un mot|trois écritures/, "élève de CP : rien de nouveau");
    await p.context().close();
    p = await pupil({ progress: { gs: fresh() }, mots: okAll, old: true, ctx: { viewport: { width: 768, height: 1024 }, hasTouch: true } });
    assert.equal(await p.evaluate(() => typeof window.PointerEvent), "undefined");
    await go(p); await p.locator('#gs-body [data-gc="syll"]').waitFor();
    c = await cur(p); await p.locator('#gs-body .gc-num[data-n="' + c.it.n + '"]').tap();
    await p.locator('#gs-body .gc-num.good').waitFor();
    await p.context().close();

    /* ================= ÉTAT LIVRÉ : aucun réglage, aucune manipulation ; les 99 mots validés par Gabriel, le vrai son du dépôt ================= */
    assert.equal(AUD.fake, false, "l’enregistrement livré (audio/gs-mots.*) doit être dans le dépôt");
    /* le son du mot part vraiment : le lecteur a chargé audio/gs-mots.mp3 et joue le clip du mot en cours, à sa place dans le fichier */
    const sound = async (pg, w) => {
      await pg.waitForFunction(() => window.Howler && Howler._howls.some(h => /gs-mots\.mp3/.test(h._src) && h.state() === "loaded"));
      const r = await pg.evaluate(word => new Promise(res => {
        const h = Howler._howls.filter(x => /gs-mots\.mp3/.test(x._src))[0];
        h.once("play", id => { const s = h._soundById(id); res({ sprite: s._sprite, start: Math.round(s._start * 1000), dur: Math.round(h.duration()), ctx: Howler.ctx.state }); });
        if (!ZooGSCahierUI.playWord(word)) res(null);
      }), w);
      assert.ok(r, "« " + w + " » : le clip est joué");
      assert.equal(r.sprite, w); assert.equal(r.start, AUD.map.sprite[w][0], "« " + w + " » : début du clip dans le fichier livré"); assert.ok(r.dur > 60, "fichier entier chargé (" + r.dur + " s)"); assert.equal(r.ctx, "running");
    };
    /* enseignant : rien à valider ; il peut écarter un mot pour ses classes */
    t = await teacher({ viewport: { width: 1280, height: 900 } }, null, true);
    await kid(t, "Karim");
    ns = await nodes(t);
    assert.match(ns[0], /Je compte les syllabes/); assert.doesNotMatch(ns[0], /sautée/, "Je compte les syllabes est jouable sans manipulation");
    assert.match(await t.locator(".gsx-mots > summary").innerText(), /Mots à écouter : 99 validés sur 99$/);
    assert.equal((await settings(t)).gsMots, undefined, "aucun réglage d’enseignant n’a été nécessaire");
    await t.locator(".gsx-mots > summary").click();
    const rw = w => t.locator('.gsx-mots .gsx-word[data-word="' + w + '"]');
    assert.equal(await rw("chat").getAttribute("data-st"), "ok"); assert.equal((await rw("chat").locator(".gsx-wundo").innerText()).trim(), "❌ Écarter");
    await rw("chat").locator(".gsx-wundo").click();
    await t.waitForFunction(() => window.__auth.zooSettings.settings.gsMots && window.__auth.zooSettings.settings.gsMots.no.chat === 1);
    assert.equal(await rw("chat").getAttribute("data-st"), "no"); assert.match(await t.locator(".gsx-mots > summary").innerText(), /98 validés sur 99/);
    await rw("chat").locator(".gsx-wundo").click();
    await t.waitForFunction(() => { const g = window.__auth.zooSettings.settings.gsMots; return !(g && g.no && g.no.chat); });
    assert.equal(await rw("chat").getAttribute("data-st"), "ok", "remis : de nouveau validé (liste du dépôt)");
    await t.context().close();
    ok("état livré, enseignant : 99 mots validés sur 99 sans rien faire, « Je compte les syllabes » jouable ; un mot peut être écarté pour ses classes, puis remis");

    /* élève neuf, parcours par défaut, AUCUN réglage : Je compte les syllabes se joue en entier avec le vrai son */
    p = await pupil({ progress: { gs: fresh() }, livre: true });
    assert.equal(Object.keys(await p.evaluate(() => ZooGSCahierUI.active())).length, 99);
    assert.deepEqual((await units(p, "syll")).map(u => u.k), ["n2", "n3", "n4"]);
    assert.match(await hero(p), /Je compte les syllabes/);
    await go(p); await p.locator('#gs-body [data-gc="syll"]').waitFor();
    assert.ok(!(await p.evaluate(() => ZooGSCahierUI.run.wait)), "pas d’écran d’attente : le son est prêt");
    for (let i = 0; i < 8; i++) {
      await p.locator('#gs-body [data-gc="syll"] .listen-count', { hasText: "Mot " + (i + 1) + " sur 8" }).waitFor({ timeout: 15000 });
      c = await cur(p);
      assert.equal(H.word(c.it.w).n, c.it.n); await sound(p, c.it.w);
      await p.locator('#gs-body .gc-num[data-n="' + c.it.n + '"]').click();
    }
    await p.locator('#gs-body [data-gc-end="syll"]').waitFor({ state: "attached", timeout: 15000 });
    assert.equal(await p.locator("#gs-body [data-gc-end]").getAttribute("data-ok"), "1");
    s = await prog(p); assert.ok(s.gs.carte.did.syll.n2 > 0);
    await back(p, true); await p.context().close();
    /* Je trouve le son : après l’étape 10 de J’entends un son dans un mot (parcours par défaut), joué en entier avec le vrai son */
    p = await pupil({ progress: { gs: gsProgress("Moi", x => x.step.groupId === "prenom", { carte: { loop: { "gs:prenom:d1": true, "gs:prenom:d2": true }, did: {} } }), phono: phonoDone(10) }, livre: true });
    assert.match(await hero(p), /Je trouve le son/, "parcours par défaut, étape 10 validée, lettres de l’étape faites : Je trouve le son est proposé");
    await go(p); await p.locator('#gs-body [data-gc="trouve"]').waitFor();
    c = await cur(p);
    for (let i = 0; i < c.total; i++) {
      await p.locator('#gs-body [data-gc="trouve"] .listen-count', { hasText: "Mot " + (i + 1) + " sur " + c.total }).waitFor({ timeout: 15000 });
      const q = await cur(p); await sound(p, q.it.w);
      await p.locator('#gs-body .gc-box[data-pos="' + (q.it.pos + 1) + '"]').click();
    }
    await p.locator('#gs-body [data-gc-end="trouve"]').waitFor({ state: "attached", timeout: 15000 });
    assert.equal(await p.locator("#gs-body [data-gc-end]").getAttribute("data-ok"), "1");
    s = await prog(p); assert.ok(s.gs.carte.did.trouve["t-a"] > 0);
    await back(p, true); await p.context().close();
    /* un mot écarté par l’enseignant n’est jamais joué ; les 98 autres restent */
    p = await pupil({ progress: { gs: fresh() }, livre: true, mots: { ok: {}, no: { chat: 1 } } });
    const act = await p.evaluate(() => ZooGSCahierUI.active());
    assert.equal(Object.keys(act).length, 98); assert.ok(!act.chat);
    for (let i = 0; i < 20; i++) assert.ok((await p.evaluate(() => ZooGSCahier.sylBuild("n2", ZooGSCahierUI.active()).map(x => x.w))).indexOf("chat") < 0);
    await p.context().close();
    ok("état livré, élève : sans aucun réglage, « Je compte les syllabes » puis « Je trouve le son » se jouent en entier avec le vrai enregistrement (clip du mot joué à chaque question) ; un mot écarté par l’enseignant n’est jamais joué");
    const acorn = require("acorn");
    ["gs-cahier.js", "gs-cahier-ui.js", "gs-carte.js"].forEach(f => acorn.parse(fs.readFileSync(path.join(__dirname, "..", f), "utf8"), { ecmaVersion: 5 }));
    ["gs-data.js", "gs-lecture.js"].forEach(f => acorn.parse(fs.readFileSync(path.join(__dirname, "..", f), "utf8"), { ecmaVersion: 2018 }));
    ok("parcours déjà personnalisé inchangé ; élève de CP non concerné ; tablette et ancien iPad simulés (sans PointerEvent) ; modules en ES5 / ES2018");

    assert.deepEqual(errors, [], "aucune erreur de page : " + errors.join(" | "));
    console.log("\n" + n + " contrôles réussis (activités GS du cahier)" + (AUD.fake ? " — son : faux enregistrement d’essai" : ""));
  } finally {
    if (browser) await browser.close();
    srv.kill();
  }
})().catch(e => { console.error(e); process.exit(1); });
