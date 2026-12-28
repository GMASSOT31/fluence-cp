/* Faits numériques, côté élève (docs/faits-numeriques/avancement.md) : python3 tools/build_test_pages.py && node tools/test_faits.js
   Faux serveur seulement (tout accès hors de 127.0.0.1 est coupé), élève fictif « Léa ». On vérifie le point d’entrée de l’élève :
   positionnement (même écran que les autres tests de départ, sans aide ni récompense, jamais compté comme une série), remontée ciblée,
   mission, découverte, bulles, aide à l’erreur, première réponse seule comptée, fin de série, récompenses, gel, sauvegarde, non-régression.
   CAPTURES=dossier : enregistre aussi les captures d’écran (téléphone 375 × 667, tablette 1024 × 768). */
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const path = require("node:path");
const fs = require("node:fs");
const F = require(path.join(__dirname, "..", "calcul", "faits.js"));
const PORT = 8932, BASE = "http://127.0.0.1:" + PORT + "/";
const SHOTS = process.env.CAPTURES ? path.resolve(process.env.CAPTURES) : "";
const sleep = ms => new Promise(r => setTimeout(r, ms));
let checks = 0; function ok(l) { checks++; console.log("  ✓ " + l); }
const SIMPLE = lv => ({ simple: { level: { s1: lv }, goals: { s1: { faits: 1700000000000 } } } });

async function page(ctx, url, extra, doc, levels, seed) {
  const p = await ctx.newPage(); p.errs = [];
  p.on("pageerror", e => p.errs.push(e.message));
  await p.route("**/*", r => r.request().url().startsWith(BASE) ? r.continue() : r.abort());
  await p.addInitScript(([ex, d, lv, sd]) => {
    window.__said = [];
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    const stub = { speak(u) { window.__said.push(u.text); if (u.onend) setTimeout(u.onend, 5); }, cancel() {}, getVoices() { return []; }, speaking: false, pending: false, addEventListener() {} };
    Object.defineProperty(window, "speechSynthesis", { value: stub, configurable: true });
    window.__labSeed = function (lab) { if (ex) lab.teacherExtra = ex; if (d) Object.assign(lab.doc, d); if (lv) Object.assign(lab.me.levels, lv); if (sd) Object.assign(lab, sd); };
    /* horloge de l’essai : __skip(ms) avance l’heure (temps de réponse simulé) et signale un toucher, pour que la session ne se croie pas inactive */
    const real = Date.now.bind(Date); let off = 0; Date.now = () => real() + off;
    window.__skip = ms => { off += ms; document.dispatchEvent(new Event("pointerdown")); };
  }, [extra || null, doc || null, levels || null, seed || null]);
  await p.goto(BASE + url); await sleep(1400);
  return p;
}
const text = p => p.evaluate(() => document.getElementById("view").innerText.replace(/\s+/g, " "));
const lab = p => p.evaluate(() => ({ saves: window.__lab.saves || 0, faits: window.__lab.doc.faits || null, place: (window.__lab.doc.place || {}).faits || null, sent: JSON.parse(JSON.stringify(window.__lab.sent || [])), coins: window.__lab.realWallet.coins }));
const click = (p, sel) => p.evaluate(s => { const b = document.querySelector(s); if (!b) throw new Error("absent : " + s); b.click(); }, sel);
const wide = p => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
async function shot(p, name) { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, name + ".png") }); } }
const num = s => Number(String(s).replace(/[^\d]/g, ""));
/* une question du positionnement : répond selon knows(unité) ; false quand le test est fini */
async function answer(p, knows, dontKnow) {
  const q = await p.evaluate(() => { const c = document.querySelector(".place-card"); if (!c) return null; const eq = c.querySelector(".eq"); return { eq: eq ? eq.textContent : "", aid: !!c.querySelector(".fj-aid, .help-btn, [data-help]"), idk: !!Array.from(c.querySelectorAll("button")).find(b => /Je ne sais pas/.test(b.textContent)) }; });
  if (!q) return false;
  let m, good, f;
  if ((m = /^([\d\s  ]+) \+ … = 10$/.exec(q.eq))) { good = 10 - num(m[1]); f = "c:" + Math.min(num(m[1]), good); }
  else if ((m = /^double de (.+) = …$/.exec(q.eq))) { good = 2 * num(m[1]); f = "d:" + num(m[1]); }
  else if ((m = /^moitié de (.+) = …$/.exec(q.eq))) { good = num(m[1]) / 2; f = "m:" + num(m[1]); }
  else throw new Error("question inconnue : " + q.eq);
  assert.equal(q.aid, false, "positionnement : aucune aide"); assert.equal(q.idk, true, "« Je ne sais pas » proposé");
  const u = F.unitOf(f); assert.ok(u, "fait du référentiel : " + f);
  const know = knows(u);
  await p.evaluate(([g, k, dk]) => {
    const bs = Array.from(document.querySelectorAll(".place-card .choice")), n = b => Number(b.textContent.replace(/[^\d]/g, ""));
    if (!k && dk) { Array.from(document.querySelectorAll(".place-card button")).find(b => /Je ne sais pas/.test(b.textContent)).click(); return; }
    (k ? bs.find(b => n(b) === g) : bs.find(b => n(b) !== g)).click();
  }, [good, know, !!dontKnow]);
  await sleep(480);
  return true;
}
async function placement(p, knows, dontKnow) {
  await click(p, ".home-next"); await sleep(700);
  let n = 0; while (await answer(p, knows, dontKnow)) { n++; if (n > 60) throw new Error("positionnement sans fin"); }
  await saved(p);
  return n;
}
/* le résultat du positionnement est rangé dans la progression (lecture puis écriture avec contrôle de version) : on attend qu’il y soit */
async function saved(p) { for (let k = 0; k < 40; k++) { if (await p.evaluate(() => !!((window.__lab.doc.place || {}).faits || {}).res)) return; await sleep(100); } throw new Error("résultat du positionnement jamais sauvegardé"); }
/* une question d’une série : la bonne bulle, ou d’abord une mauvaise (wrong = nombre d’erreurs avant la bonne) */
async function bubble(p, wrong, after) {
  const q = await p.evaluate(() => { const t = document.querySelector(".fj-target"), l = document.querySelector(".fj-link"); return t ? { show: Number(t.textContent.replace(/[^\d]/g, "")), link: l.textContent } : null; });
  assert.ok(q, "une question est affichée");
  const good = /= 10/.test(q.link) ? 10 - q.show : /double/.test(q.link) ? q.show * 2 : q.show / 2;
  for (let i = 0; i < (wrong || 0); i++) { await p.evaluate(g => { Array.from(document.querySelectorAll(".fj-choice")).find(b => Number(b.dataset.n) !== g && !b.disabled).click(); }, good); await sleep(250); }
  const st = await p.evaluate(() => ({ aid: !!document.querySelector(".fj-aid"), fb: document.querySelector(".fj-fb").textContent, bad: document.querySelectorAll(".fj-choice.fj-bad").length, hint: !!document.querySelector(".fj-choice.fj-hint") }));
  if (after) await after();
  await p.evaluate(g => { const b = document.querySelector('.fj-choice[data-n="' + g + '"]'); b.click(); b.click(); }, good);   /* double appui : compté une seule fois */
  await sleep(wrong ? 1750 : 850);
  return { q, good, st };
}
/* après la dernière bulle : roue éventuelle, jusqu’au bilan ; renvoie ce qui a été traversé */
async function toEnd(p) {
  const seen = {};
  for (let k = 0; k < 140; k++) {
    await sleep(150);
    const st = await p.evaluate(() => {
      const vis = n => !!n && !n.hidden && n.offsetParent !== null, hub = document.querySelector(".reward-wheel-hub");
      if (document.querySelector(".fj-end")) return "bilan";
      let done = null; Array.from(document.querySelectorAll("#view button")).forEach(b => { if (b.textContent === "Continuer" && vis(b)) done = b; });
      if (done && hub) { done.click(); return "roue"; }
      if (hub && vis(hub) && !hub.disabled) { hub.click(); return "roue"; }
      return "attente";
    });
    seen[st] = true; if (st === "bilan") return seen;
  }
  throw new Error("bilan jamais affiché");
}
async function serie(p, errors) {   /* errors : rangs (0…) des questions ratées au premier essai */
  const n = await p.evaluate(() => document.querySelectorAll(".dots .dot").length);
  for (let i = 0; i < n; i++) await bubble(p, (errors || []).indexOf(i) >= 0 ? 1 : 0);
  return { n, seen: await toEnd(p) };
}

(async () => {
  const srv = spawn("python3", ["-m", "http.server", String(PORT), "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")], { stdio: "ignore" });
  await sleep(700);
  const b = await chromium.launch();
  try {
    /* un contexte neuf par scénario : la copie locale des faits (zoo_faits:<élève>) est gardée par appareil, comme sur une vraie tablette */
    const fresh = () => b.newContext({ viewport: { width: 375, height: 667 }, hasTouch: true, reducedMotion: "reduce", deviceScaleFactor: SHOTS ? 2 : 1 });
    let phone = await fresh();
    /* ----- 1. mode Simple, CE1, faits seuls : positionnement par l’écran existant ----- */
    let p = await page(phone, "labo-calcul-test.html", SIMPLE("ce1"));
    let t = await text(p);
    assert.match(t, /Je montre ce que je sais/); assert.match(t, /Je commence/); assert.match(t, /si tu ne sais pas, ce n’est pas grave/);
    assert.equal(await p.locator(".fj-home, .fj-side").count(), 0, "pas de série avant le positionnement");
    assert.ok(await wide(p)); await shot(p, "eleve-01-positionnement-accueil");
    const before = await lab(p);
    /* Léa sait les compléments à 10, les doubles et moitiés du CP, pas ceux du CE1 */
    const KNOW = { fc1: 1, fd1: 1, fm1: 1 };
    await click(p, ".home-next"); await sleep(700);
    assert.match(await text(p), /Question 1/); await shot(p, "eleve-02-positionnement-question");
    let nq = 1; await answer(p, u => !!KNOW[u]); while (await answer(p, u => !!KNOW[u])) nq++;
    await saved(p);
    let L = await lab(p);
    assert.ok(L.place && L.place.res, "résultat rangé dans la progression de l’élève (place.faits)");
    const fam = L.place.res.fam;
    assert.deepEqual(Object.keys(fam).sort(), ["fc1", "fd1", "fd2", "fm1", "fm2"], "familles du niveau, puis remontée vers le palier d’avant");
    assert.equal(fam.fc1.st, "a"); assert.equal(fam.fd2.st, "f"); assert.equal(fam.fd1.st, "a"); assert.equal(fam.fm2.st, "f"); assert.equal(fam.fm1.st, "a");
    Object.keys(fam).forEach(u => assert.equal(fam[u].n, 4, "quatre questions par famille : " + u));
    assert.equal(nq, 20); assert.equal(L.place.res.prop, "keep"); assert.equal(L.place.res.lv, "ce1"); assert.equal(L.place.res.sure, true);
    assert.equal(L.sent.length, 0, "aucune série envoyée au serveur"); assert.equal(L.coins, before.coins, "aucune pièce");
    Object.keys(L.faits.u).forEach(u => { assert.equal(L.faits.u[u].ok || 0, 0, "le positionnement ne compte pas comme une série : " + u); assert.equal(L.faits.u[u].r || 0, 0); });
    assert.equal(L.faits.u.fd2.diag, "f"); assert.equal(L.faits.u.fd1.diag, "a");
    ok("positionnement CE1 (écran existant) : 5 unités × 4 questions, premier essai, sans aide, remontée ciblée vers le CP, bilan par famille « maintenir », ni série ni pièce");

    /* ----- 2. la mission : les faits fragiles d’abord, les autres familles à portée ----- */
    t = await text(p); assert.match(t, /Merci/);
    await click(p, ".go-next"); await sleep(700);
    t = await text(p); assert.match(t, /Ma mission : les faits numériques/); assert.match(t, /0 sur 5 étapes apprises/);
    const first = await p.evaluate(() => document.querySelector(".fj-home .home-next").getAttribute("data-fj"));
    assert.ok(first === "fd2" || first === "fm2", "l’unité fragile du niveau est proposée d’abord : " + first);
    assert.ok(await p.locator(".fj-chip").count() >= 2, "les autres familles restent à portée (libre dans le palier)");
    assert.equal(await p.locator(".go-next").count(), 1, "un seul bouton vert qui pulse");
    assert.ok(await wide(p)); await shot(p, "eleve-03-mission");
    await p.reload(); await sleep(1400);
    assert.match(await text(p), /Ma mission : les faits numériques/, "après rechargement : le positionnement n’est pas reproposé");
    ok("mission des faits : unité fragile en premier, autres familles en choix, un seul bouton vert ; rechargement : pas de second positionnement");

    /* ----- 3. découverte avec exemple, consigne réécoutable, bulles, aide à l’erreur ----- */
    await click(p, ".fj-home .home-next"); await sleep(1500);
    assert.equal(await p.locator(".fj-intro").count(), 1, "première fois : la découverte");
    assert.ok(await p.evaluate(() => window.__said.some(s => /Par exemple/.test(s))), "l’exemple est dit à voix haute");
    assert.equal(await p.locator(".fj-intro .fj-choice:not([disabled])").count(), 0, "exemple : les bulles ne se touchent pas");
    assert.ok(await wide(p)); await shot(p, "eleve-04-decouverte");
    await click(p, ".fj-intro .go-next"); await sleep(500);
    assert.equal(await p.locator(".fj-choice").count(), 4);
    let said = await p.evaluate(() => window.__said.length); await click(p, ".fj-say"); await sleep(150);
    assert.ok(await p.evaluate(n => window.__said.length > n, said), "🔊 : la consigne se réécoute");
    await shot(p, "eleve-05-bulles");
    const r1 = await bubble(p, 1, async () => { assert.ok(await wide(p)); await shot(p, "eleve-06-aide"); });
    assert.equal(r1.st.aid, true, "erreur : l’aide apparaît"); assert.match(r1.st.fb, /Pas encore/); assert.equal(r1.st.bad, 1); assert.equal(r1.st.hint, false, "la réponse n’est pas donnée");
    assert.equal(await p.evaluate(() => document.querySelector(".dots .dot").className.indexOf("miss") >= 0), true, "la question ratée au premier essai reste comptée ratée, même réussie ensuite");
    const dots = await p.evaluate(() => document.querySelectorAll(".dots .dot").length); assert.equal(dots, 8, "huit questions par défaut");
    await bubble(p, 0);
    assert.ok(await wide(p));
    const r3 = await bubble(p, 2);   /* deux erreurs : la bonne bulle est montrée, avec l’explication */
    assert.equal(r3.st.hint, true); assert.equal(r3.st.bad, 2);
    for (let i = 3; i < 8; i++) await bubble(p, 0);
    let seen = await toEnd(p);
    ok("découverte animée dite à voix haute, 🔊 réécoutable, 8 bulles, erreur = aide puis nouvel essai, deuxième erreur = bonne bulle montrée");

    /* ----- 4. série ratée (6 sur 8) : rien n’est validé, pas de roue ----- */
    L = await lab(p);
    assert.equal(L.sent.length, 1); assert.equal(L.sent[0].p_activity, "addition"); assert.equal(L.sent[0].p_level, first); assert.equal(L.sent[0].p_correct, 6); assert.equal(L.sent[0].p_total, 8);
    assert.equal(seen.roue, undefined, "pas de roue pour une série non réussie");
    t = await text(p); assert.match(t, /Tu as trouvé 6 bulles du premier coup sur 8/); assert.match(t, /Je réessaie/); assert.match(t, /À revoir/);
    assert.equal(L.faits.u[first].r, 1); assert.equal(L.faits.u[first].ok || 0, 0); assert.equal(L.coins, before.coins);
    assert.equal(await p.locator(".fj-stars .on").count(), 0);
    assert.ok(await wide(p)); await shot(p, "eleve-07-fin-a-reprendre");
    ok("seule la première réponse compte : 6 sur 8 envoyé au serveur (étape « addition:" + first + " »), série non réussie, ni étoile, ni pièce, ni roue, faits à revoir affichés");

    /* ----- 5. deux séries réussies : étoile, roue, pièces, puis validation et révision programmée ----- */
    await click(p, ".fj-end .go-next"); await sleep(600);
    assert.equal(await p.locator(".fj-intro").count(), 0, "la découverte n’est montrée qu’une fois par famille");
    let s = await serie(p, [2]);
    L = await lab(p);
    assert.equal(L.sent.length, 2); assert.equal(L.sent[1].p_correct, 7); assert.equal(s.seen.roue, true, "première réussite de l’étape : une roue"); assert.equal(L.sent[1].p_total, 8, "double appui sur la bonne bulle : toujours huit questions, une seule série envoyée");
    assert.equal(L.faits.u[first].ok, 1); assert.ok(L.coins > before.coins, "pièces de la série réussie");
    assert.equal(await p.locator(".fj-stars .on").count(), 1); assert.match(await text(p), /Encore une série réussie pour les valider/);
    await shot(p, "eleve-08-fin-reussie");
    const coins1 = L.coins;
    await p.evaluate(() => { Array.from(document.querySelectorAll(".fj-end button")).find(x => /Rejouer/.test(x.textContent)).click(); }); await sleep(600);
    s = await serie(p, []);
    L = await lab(p);
    assert.equal(L.faits.u[first].ok, 2); assert.ok(L.faits.u[first].due > Date.now() + 3 * 86400000 && L.faits.u[first].due < Date.now() + 5 * 86400000, "révision dans quatre jours");
    assert.equal(s.seen.roue, true, "deuxième réussite : la deuxième étoile et sa roue"); assert.ok(L.coins >= coins1);
    assert.match(await text(p), /Tu connais ces faits/); assert.equal(await p.locator(".fj-stars .on").count(), 2);
    assert.equal(F.unitState(L.faits, F.scope({}, "c1", "s1"), first, Date.now()), "ok");
    await click(p, ".fj-end .go-next"); await sleep(600);
    t = await text(p); assert.match(t, /1 sur 5 étapes apprises/);
    assert.notEqual(await p.evaluate(() => document.querySelector(".fj-home .home-next").getAttribute("data-fj")), first, "l’étape validée laisse la place à une autre");
    /* troisième série du même jour sur la même étape : rien de plus n’est validé ni récompensé d’une roue */
    assert.deepEqual(p.errs, []);
    ok("deux séries réussies distinctes : étoile et roue à chacune, pièces, étape validée, révision programmée à 4 jours, la mission passe à une autre étape");
    await p.close();

    /* ----- 6. remontée ciblée et propositions fiables : descendre, monter ----- */
    phone = await fresh(); p = await page(phone, "labo-calcul-test.html", SIMPLE("ce1"));
    await placement(p, u => u === "fc1");   /* ne sait que les compléments à 10 ; répond (faux) ailleurs : test complet et fiable */
    await sleep(400); L = await lab(p);
    assert.equal(L.place.res.sure, true); assert.equal(L.place.res.prop, "down"); assert.equal(L.place.res.id, "cp"); assert.equal(L.place.res.fam.fd1.st, "f"); assert.equal(L.place.res.fam.fm1.st, "f");
    assert.deepEqual(L.place.res.left, []); assert.equal(L.sent.length, 0);
    await p.close();
    phone = await fresh(); p = await page(phone, "labo-calcul-test.html", SIMPLE("ce1"));
    await placement(p, () => true);
    await sleep(400); L = await lab(p);
    assert.equal(L.place.res.prop, "up"); assert.equal(L.place.res.id, "ce2"); assert.equal(L.place.res.sure, true); assert.equal(L.place.res.fam.fd3.st, "a", "tout acquis : coup de sonde au palier suivant");
    await click(p, ".go-next"); await sleep(600);
    t = await text(p); assert.match(t, /Ma mission : les faits numériques/);
    assert.ok(/^f[cdm]\d$/.test(await p.evaluate(() => document.querySelector(".fj-home .home-next").getAttribute("data-fj"))), "le niveau ne change pas sans l’enseignant : une étape de son niveau est proposée");
    assert.deepEqual(p.errs, []); await p.close();
    ok("propositions du positionnement (test complet) : « descendre au CP » si les prérequis sont fragiles, « monter au CE2 » si tout est acquis jusqu’au palier suivant ; rien n’est appliqué sans l’enseignant");

    /* ----- 6 bis. test pas fiable : jamais de maîtrise d’ensemble, jamais monter ni descendre ----- */
    /* a) « Je ne sais pas » partout sauf aux compléments : le test va au bout, mais plus d’une réponse sur deux est « Je ne sais pas » */
    phone = await fresh(); p = await page(phone, "labo-calcul-test.html", SIMPLE("ce1"));
    await placement(p, u => u === "fc1", true);
    await sleep(400); L = await lab(p);
    assert.equal(L.place.res.sure, false, "majorité de « Je ne sais pas » : pas fiable"); assert.equal(L.place.res.prop, "keep", "aucune descente proposée sur des « Je ne sais pas »"); assert.equal(L.place.res.id, "ce1"); assert.equal(L.place.res.top, false);
    assert.equal(L.place.res.fam.fc1.st, "a"); assert.equal(L.place.res.fam.fd2.st, "f", "« Je ne sais pas » ne vaut jamais « acquis »");
    let bl = F.bilan(L.place.res, F.scope({}, "c1", "s1"), "ce1");
    assert.equal(bl.partial, true); assert.equal(bl.prop, "keep"); assert.match(bl.why, /Je ne sais pas/); assert.doesNotMatch(bl.why, /sont acquises/);
    Object.keys(L.faits.u).forEach(u => { assert.equal(L.faits.u[u].ok || 0, 0); assert.equal(L.faits.u[u].r || 0, 0); });
    await click(p, ".go-next"); await sleep(600);
    assert.match(await text(p), /Ma mission : les faits numériques/, "l’élève peut s’entraîner en attendant ; le test n’est pas reposé sans l’enseignant");
    assert.deepEqual(p.errs, []); await p.close();
    /* b) le cas signalé : compléments 4 sur 4, deuxième famille entamée, pause, reprise, puis le temps du test s’écoule */
    phone = await fresh(); p = await page(phone, "labo-calcul-test.html", SIMPLE("ce1"));
    await click(p, ".home-next"); await sleep(700);
    for (let i = 0; i < 4; i++) assert.ok(await answer(p, () => true));
    await p.evaluate(() => window.__skip(121000)); assert.ok(await answer(p, () => true));   /* deuxième famille : une question, lentement */
    await click(p, ".exo-quit"); await sleep(300);   /* ⏸ Pause */
    for (let k = 0; k < 40 && !(await lab(p)).place; k++) await sleep(100);
    L = await lab(p);
    assert.ok(L.place && L.place.st && !L.place.res, "pause : le test en cours est gardé, aucun résultat n’est conclu");
    assert.ok(!L.faits || !Object.keys(L.faits.u || {}).length, "pause : rien n’est noté comme acquis");
    assert.match(await text(p), /Je continue/); assert.equal(await p.locator(".fj-home, .fj-side").count(), 0, "pas de série tant que le test n’est pas fini");
    await click(p, ".home-next"); await sleep(700);
    assert.match(await text(p), /Question 6/, "reprise à la question où l’élève s’était arrêté");
    await p.evaluate(() => window.__skip(121000)); assert.ok(await answer(p, () => true));
    await p.evaluate(() => window.__skip(121000)); await answer(p, () => true);   /* plus de 5 minutes de réponses : le test s’arrête */
    assert.equal(await answer(p, () => true), false, "temps écoulé : le test est terminé");
    await saved(p); L = await lab(p);
    assert.equal(L.place.res.why, "temps"); assert.equal(L.place.res.sure, false); assert.equal(L.place.res.prop, "keep"); assert.equal(L.place.res.id, "ce1"); assert.equal(L.place.res.top, false);
    assert.deepEqual(Object.keys(L.place.res.fam), ["fc1"], "seule la famille posée en entier est jugée (la deuxième, entamée, ne l’est pas)");
    assert.deepEqual(L.place.res.left.slice().sort(), ["fd2", "fm2"], "les familles restantes sont notées « non testées »");
    bl = F.bilan(L.place.res, F.scope({}, "c1", "s1"), "ce1");
    assert.equal(bl.partial, true); assert.equal(bl.prop, "keep"); assert.equal(bl.to, "ce1"); assert.doesNotMatch(bl.why, /sont acquises|Toutes les familles/); assert.match(bl.why, /Non testé : doubles, moitiés/); assert.match(bl.why, /refaire/);
    assert.equal(L.faits.u.fc1.diag, "a"); assert.ok(!L.faits.u.fd2 || !L.faits.u.fd2.diag, "la famille entamée n’est ni acquise ni fragile");
    assert.equal(Object.keys(L.faits.f).filter(k => /^c:/.test(k) && L.faits.f[k].n === 1 && L.faits.f[k].h === "1").length, 4, "les quatre réponses données AVANT la pause sont notées, fait par fait");
    assert.equal(L.sent.length, 0);
    assert.match(await text(p), /Merci/); await click(p, ".go-next"); await sleep(600);
    assert.match(await text(p), /Ma mission : les faits numériques/);
    await p.reload(); await sleep(1400);
    assert.match(await text(p), /Ma mission : les faits numériques/, "bilan partiel : le test n’est pas reposé tout seul (l’enseignant le redemande)");
    assert.deepEqual(p.errs, []); await p.close();
    /* c) l’enseignant le redemande : l’élève le refait en entier */
    const redo = SIMPLE("ce1"); redo.faits = { students: { s1: { redo: Date.now() + 3600000 } } };
    phone = await fresh(); p = await page(phone, "labo-calcul-test.html", redo, { place: { faits: { res: { id: "ce1", sure: false, why: "temps", q: 7, ts: Date.now() - 1000, fam: { fc1: { n: 4, ok: 4, st: "a" } }, left: ["fd2", "fm2"], lv: "ce1", prop: "up" } } } });
    assert.match(await text(p), /Je montre ce que je sais/, "positionnement redemandé par l’enseignant : reposé à l’élève");
    nq = await placement(p, () => true); L = await lab(p);
    assert.equal(nq, 20); assert.equal(L.place.res.sure, true); assert.equal(L.place.res.prop, "up");
    assert.deepEqual(p.errs, []); await p.close();
    /* d) réglage de l’enseignant « partage en deux pas compris », élève de CE1 : aucune question de moitié, aucune moitié dans la mission */
    const noHalf = SIMPLE("ce1"); noHalf.faits = { students: { s1: { notions: { partage: false } } } };
    phone = await fresh(); p = await page(phone, "labo-calcul-test.html", noHalf);
    nq = await placement(p, () => true); L = await lab(p);
    assert.deepEqual(Object.keys(L.place.res.fam).sort(), ["fc1", "fd2", "fd3"], "CE1, partage pas compris : compléments et doubles seulement (ni départ, ni sonde en moitiés)");
    assert.equal(nq, 12); assert.equal(L.place.res.sure, true);
    await click(p, ".go-next"); await sleep(600);
    assert.equal(await p.evaluate(() => Array.from(document.querySelectorAll("[data-fj]")).some(x => /^fm/.test(x.getAttribute("data-fj")))), false, "aucune moitié proposée dans la mission");
    assert.deepEqual(p.errs, []); await p.close();
    ok("test pas fiable : majorité de « Je ne sais pas » ou temps écoulé = bilan partiel par famille, niveau gardé, ni monter ni descendre ; pause = rien de conclu, reprise à la même question ; refait seulement sur demande de l’enseignant ; « partage pas compris » au CE1 = aucune moitié testée");

    /* ----- 6 ter. première réponse : revoir l’exemple après une erreur ne la remet pas à zéro ----- */
    const SEED = { faits: { v: 1, intro: { c10: 1, dbl: 1, moi: 1 }, u: { fc1: { r: 1, ok: 0, t: 5 } }, f: {} }, place: { faits: { res: { id: "ce1", sure: true, why: "ok", ts: 5, fam: {}, lv: "ce1", prop: "keep" } } } };
    phone = await fresh(); p = await page(phone, "labo-calcul-test.html", SIMPLE("ce1"), SEED);
    await click(p, ".fj-home .home-next"); await sleep(700);
    const q1 = await p.evaluate(() => { const t = document.querySelector(".fj-target"), l = document.querySelector(".fj-link"); return { show: Number(t.textContent.replace(/[^\d]/g, "")), link: l.textContent }; });
    const g1 = /= 10/.test(q1.link) ? 10 - q1.show : /double/.test(q1.link) ? q1.show * 2 : q1.show / 2;
    await p.evaluate(g => { Array.from(document.querySelectorAll(".fj-choice")).find(x => Number(x.dataset.n) !== g).click(); }, g1); await sleep(250);
    await click(p, ".fj-help"); await sleep(400); assert.equal(await p.locator(".fj-intro").count(), 1, "❓ : l’exemple est remontré");
    await click(p, ".fj-intro .go-next"); await sleep(400);
    assert.equal(await p.locator(".fj-aid").count(), 1, "retour sur la question ratée : l’aide reste affichée");
    await bubble(p, 0); await sleep(1000);   /* bonne bulle au second essai, après l’exemple (la question suivante arrive après l’explication) */
    assert.equal(await p.evaluate(() => document.querySelector(".dots .dot").className.indexOf("miss") >= 0), true, "la question reste comptée ratée (première réponse)");
    /* exemple revu AVANT de répondre : ce n’est pas une erreur ; ❓ touché après la bonne réponse : ignoré, pas de question sautée */
    await click(p, ".fj-help"); await sleep(400); await click(p, ".fj-intro .go-next"); await sleep(400);
    const g2 = await p.evaluate(() => { const t = document.querySelector(".fj-target"), l = document.querySelector(".fj-link"), n = Number(t.textContent.replace(/[^\d]/g, "")); return /= 10/.test(l.textContent) ? 10 - n : /double/.test(l.textContent) ? n * 2 : n / 2; });
    await p.evaluate(g => { document.querySelector('.fj-choice[data-n="' + g + '"]').click(); document.querySelector(".fj-help").click(); }, g2); await sleep(900);
    assert.equal(await p.locator(".fj-intro").count(), 0, "❓ après la réponse : ignoré");
    assert.equal(await p.evaluate(() => document.querySelectorAll(".dots .dot.good").length), 1); assert.equal(await p.evaluate(() => document.querySelectorAll(".dots .dot.miss").length), 1);
    for (let i = 2; i < 8; i++) await bubble(p, 0);
    await toEnd(p); L = await lab(p);
    assert.equal(L.sent.length, 1); assert.equal(L.sent[0].p_correct, 7, "7 premières réponses justes sur 8 : l’erreur n’a pas été effacée par l’exemple"); assert.equal(L.sent[0].p_total, 8);
    assert.equal(L.sent[0].p_stats.helps, 1); assert.ok(L.sent[0].p_stats.replays >= 2);
    const uPlayed = L.sent[0].p_level, fx = L.faits.f; assert.equal(Object.keys(fx).filter(k => fx[k].h.indexOf("0") >= 0).length, 1, "un seul fait noté raté dans la mémoire");
    assert.equal(L.faits.u[uPlayed].r, uPlayed === "fc1" ? 2 : 1, "la série n’entre qu’une fois dans la mémoire");
    assert.deepEqual(p.errs, []); await p.close();
    ok("première réponse seule comptée : une erreur suivie de « ❓ Revoir l’exemple » reste une erreur (7 sur 8 envoyé), l’exemple vu avant de répondre n’en est pas une, aucune question sautée ni comptée deux fois");

    /* ----- 7. récompenses gelées et récompenses des faits coupées ----- */
    phone = await fresh(); p = await page(phone, "labo-calcul-test.html?sansrecompense=1", SIMPLE("ce1"), { faits: { v: 1, intro: { c10: 1, dbl: 1, moi: 1 }, u: { fc1: { r: 1, ok: 0, t: 5 } }, f: {} }, place: { faits: { res: { id: "ce1", ts: 5, fam: {}, lv: "ce1", prop: "keep" } } } });
    let c0 = (await lab(p)).coins;
    await click(p, ".fj-home .home-next"); await sleep(700);
    s = await serie(p, []);
    L = await lab(p); t = await text(p);
    assert.equal(s.seen.roue, undefined, "récompenses du Zoo coupées : pas de roue"); assert.doesNotMatch(t, /pièce/); assert.equal(L.coins, c0);
    assert.match(t, /Réussi/); assert.ok(Object.keys(L.faits.u).some(u => L.faits.u[u].ok === 1), "la réussite est gardée");
    await p.close();
    const noRw = SIMPLE("ce1"); noRw.faits = { gen: { reward: false } };
    phone = await fresh(); p = await page(phone, "labo-calcul-test.html", noRw, { faits: { v: 1, intro: { c10: 1, dbl: 1, moi: 1 }, u: { fc1: { r: 1, ok: 0, t: 5 } }, f: {} }, place: { faits: { res: { id: "ce1", ts: 5, fam: {}, lv: "ce1", prop: "keep" } } } });
    c0 = (await lab(p)).coins;
    await click(p, ".fj-home .home-next"); await sleep(700);
    s = await serie(p, []);
    L = await lab(p); t = await text(p);
    assert.equal(L.sent.length, 0, "récompenses des faits coupées : aucune série envoyée au serveur, donc ni pièce ni roue"); assert.equal(s.seen.roue, undefined); assert.equal(L.coins, c0); assert.doesNotMatch(t, /pièce/);
    assert.ok(Object.keys(L.faits.u).some(u => L.faits.u[u].ok === 1));
    assert.deepEqual(p.errs, []); await p.close();
    ok("gel : récompenses du Zoo coupées = ni roue ni pièce annoncée ; récompenses des faits coupées = rien d’envoyé au serveur ; la réussite reste enregistrée dans les deux cas");

    /* ----- 7 bis. conservation des progrès : sauvegarde manquée, autre tablette ----- */
    /* a) récompenses des faits coupées ET sauvegarde en panne : la série reste sur la tablette, puis repart à l’ouverture suivante */
    phone = await fresh(); p = await page(phone, "labo-calcul-test.html", noRw, SEED);
    await click(p, ".fj-home .home-next"); await sleep(700);
    await p.evaluate(() => { window.__lab.saveFail = 9; });
    s = await serie(p, []);
    L = await lab(p);
    assert.equal(L.sent.length, 0); assert.ok(!Object.keys((L.faits || {}).u || {}).some(u => L.faits.u[u].ok >= 1), "panne : le serveur n’a pas reçu la réussite");
    assert.match(await text(p), /Réussi/, "l’élève voit quand même sa réussite");
    const kept = await p.evaluate(() => JSON.parse(localStorage.getItem("zoo_faits:s1")).mem.u);
    assert.ok(Object.keys(kept).some(u => kept[u].ok === 1), "la réussite est gardée sur la tablette");
    await p.reload(); await sleep(1800);   /* nouvelle ouverture : le faux serveur repart de l’état d’avant, sans panne */
    L = await lab(p);
    assert.ok(Object.keys(L.faits.u).some(u => L.faits.u[u].ok === 1), "à l’ouverture suivante, la copie de la tablette est renvoyée au serveur");
    assert.equal(L.sent.length, 0); assert.deepEqual(p.errs, []); await p.close();
    /* b) série acceptée par le serveur mais mémoire jamais rangée (autre tablette) : le compte du serveur est repris */
    phone = await fresh(); p = await page(phone, "labo-calcul-test.html", SIMPLE("ce1"), { faits: { v: 1, intro: {}, u: {}, f: {} }, place: SEED.place }, { "addition:fc1": { r: 3, q: 24, c: 22, ok: 2 } });
    t = await text(p); assert.match(t, /1 sur 5 étapes apprises/, "deux séries réussies connues du serveur : l’étape est apprise");
    for (let k = 0; k < 30 && !((await lab(p)).faits.u.fc1); k++) await sleep(100);
    L = await lab(p); assert.equal(L.faits.u.fc1.ok, 2); assert.equal(L.faits.u.fc1.r, 3); assert.ok(L.faits.u.fc1.due > Date.now(), "révision programmée");
    assert.notEqual(await p.evaluate(() => document.querySelector(".fj-home .home-next").getAttribute("data-fj")), "fc1");
    assert.deepEqual(p.errs, []); await p.close();
    /* c) rien à renvoyer : aucune écriture à l’ouverture */
    phone = await fresh(); p = await page(phone, "labo-calcul-test.html", SIMPLE("ce1"), SEED);
    await sleep(600); L = await lab(p);
    assert.deepEqual(L.faits, SEED.faits, "mémoire à jour : rien n’est réécrit à l’ouverture");
    assert.deepEqual(p.errs, []); await p.close();
    ok("conservation : récompenses coupées et sauvegarde en panne = réussite gardée sur la tablette puis renvoyée à l’ouverture suivante ; série connue du serveur seul = compte repris ; mémoire à jour = aucune écriture");

    /* ----- 7 ter. fiabilité : lecture en panne, exercice donné injouable, plage, plan changé pendant une pause, exemple, écran quitté ----- */
    /* a) la progression n’a pas pu être lue au démarrage : rien n’est montré, rien n’est écrit, la vraie mémoire du serveur reste intacte */
    const RICH = { faits: { v: 1, intro: { c10: 1, dbl: 1, moi: 1 }, u: { fc1: { r: 3, ok: 2, t: 900, okT: 900, rev: 1, due: Date.now() + 5 * 864e5, rate: 30 }, fd1: { r: 1, ok: 1, t: 800, okT: 800, rev: 0 } },
      f: { "c:0": { n: 3, ok: 3, h: "111", t: 900 }, "c:3": { n: 3, ok: 2, h: "101", t: 900 }, "d:7": { n: 1, ok: 0, h: "0", t: 800 } } }, place: SEED.place };
    phone = await fresh(); p = await page(phone, "labo-calcul-test.html", SIMPLE("ce1"), RICH, { "addition:fc1": { r: 3, q: 24, c: 22, ok: 2 }, "addition:fd1": { r: 1, q: 8, c: 7, ok: 1 } }, { progressFail: 1 });
    await sleep(900); L = await lab(p);
    assert.equal(await p.locator(".fj-home, .fj-side").count(), 0, "lecture en panne : les faits ne sont pas montrés pendant cette visite");
    assert.doesNotMatch(await text(p), /Je montre ce que je sais/, "lecture en panne : le positionnement n’est pas reposé");
    assert.deepEqual(L.faits, RICH.faits, "lecture en panne : la mémoire du serveur n’est pas écrasée"); assert.equal(L.saves, 0, "aucune écriture");
    assert.equal(await p.evaluate(() => localStorage.getItem("zoo_faits:s1")), null, "rien n’est gardé sur la tablette non plus");
    assert.deepEqual(p.errs, []); await p.close();
    p = await page(phone, "labo-calcul-test.html", SIMPLE("ce1"), RICH, { "addition:fc1": { r: 3, q: 24, c: 22, ok: 2 }, "addition:fd1": { r: 1, q: 8, c: 7, ok: 1 } });
    await sleep(600); L = await lab(p);
    assert.match(await text(p), /Ma mission : les faits numériques/); assert.deepEqual(L.faits, RICH.faits, "visite suivante : tout est là, rien n’est réécrit");
    assert.deepEqual(p.errs, []); await p.close();
    /* b) exercice donné que l’élève ne peut pas jouer (étape du CE2 pour un élève de CE1) : jamais une autre étape sous son nom */
    const GIVE = u => ({ faits: { students: { s1: { on: true, lv: "ce1", given: { u, ts: Date.now() - 1000 } } } } });
    phone = await fresh(); p = await page(phone, "labo-calcul-test.html", GIVE("fd3"), SEED);
    t = await text(p);
    assert.doesNotMatch(t, /Exercice donné par ton enseignant/, "étape hors de sa plage : pas annoncée comme exercice donné");
    assert.match(t, /Ma mission : les faits numériques/, "dans son parcours : la série du jour est proposée normalement");
    assert.notEqual(await p.evaluate(() => document.querySelector(".fj-home .home-next").getAttribute("data-fj")), "fd3");
    assert.deepEqual(p.errs, []); await p.close();
    phone = await fresh(); p = await page(phone, "labo-calcul-test.html", { faits: { students: { s1: { lv: "ce1", given: { u: "fd3", ts: Date.now() - 1000 } } } } }, SEED);
    assert.equal(await p.locator(".fj-home, .fj-side").count(), 0, "seul un exercice injouable est donné : la mission de maths n’est pas détournée");
    assert.deepEqual(p.errs, []); await p.close();
    phone = await fresh(); p = await page(phone, "labo-calcul-test.html", GIVE("fd2"), SEED);
    assert.match(await text(p), /Exercice donné par ton enseignant/); assert.equal(await p.evaluate(() => document.querySelector(".fj-home .home-next").getAttribute("data-fj")), "fd2", "étape jouable : c’est bien elle qui est proposée");
    assert.deepEqual(p.errs, []); await p.close();
    /* c) plage générale « jusqu’au CE2 », élève de CP : un plafond, pas un niveau imposé */
    phone = await fresh(); p = await page(phone, "labo-calcul-test.html", { faits: { gen: { on: true, lv: "ce2" } } }, { faits: { v: 1, intro: {}, u: {}, f: {} } });
    assert.match(await text(p), /Ma mission : les faits numériques/);
    assert.deepEqual(await p.evaluate(() => Array.from(document.querySelectorAll("[data-fj]")).map(x => x.getAttribute("data-fj")).sort()), ["fc1", "fd1"], "élève de CP : compléments et doubles du CP seulement, ni CE2 ni moitiés");
    assert.match(await text(p), /sur 3 étapes/, "les trois étapes du CP (les moitiés s’ouvriront après les doubles), aucune du CE1 ni du CE2");
    assert.deepEqual(p.errs, []); await p.close();
    /* d) test en pause, puis l’enseignant retire tous les doubles du CP : à la reprise le test repart sur le plan du jour, sans rester figé */
    phone = await fresh(); p = await page(phone, "labo-calcul-test.html", SIMPLE("ce1"));
    await click(p, ".home-next"); await sleep(700);
    for (let i = 0; i < 4; i++) assert.ok(await answer(p, () => true));
    for (let i = 0; i < 3; i++) assert.ok(await answer(p, () => false));   /* doubles du CE1 ratés : la remontée vers les doubles du CP se prépare */
    await click(p, ".exo-quit"); await sleep(400);
    assert.ok(await p.evaluate(() => !!JSON.parse(localStorage.getItem("zoo_faits:s1")).place.st), "test en pause gardé sur la tablette");
    await p.close();
    const cut = SIMPLE("ce1"); cut.faits = { gen: { off: {} } }; F.UNIT.fd1.facts.forEach(f => { cut.faits.gen.off[f] = 1; });
    p = await page(phone, "labo-calcul-test.html", cut);
    assert.match(await text(p), /Je continue/);
    await click(p, ".home-next"); await sleep(700);
    assert.match(await text(p), /Question 1/, "plan changé pendant la pause : le test repart du début");
    nq = 0; while (await answer(p, u => u === "fc1")) { nq++; if (nq > 40) throw new Error("positionnement sans fin"); }
    await saved(p); L = await lab(p);
    assert.equal(nq, 16); assert.deepEqual(Object.keys(L.place.res.fam).sort(), ["fc1", "fd2", "fm1", "fm2"], "l’étape vidée (doubles du CP) n’est jamais posée"); assert.equal(L.place.res.sure, true);
    assert.deepEqual(p.errs, []); await p.close();
    /* e) « ❓ Revoir l’exemple » ne montre jamais la réponse de la question en cours ; écran quitté juste après une réponse : rien ne se redessine */
    phone = await fresh(); p = await page(phone, "labo-calcul-test.html", SIMPLE("ce1"), SEED);
    await click(p, ".fj-home .home-next"); await sleep(700);
    let sawAlt = 0, sawStd = 0;
    for (let i = 0; i < 8; i++) {
      const cur = await p.evaluate(() => Number(document.querySelector(".fj-target").textContent.replace(/[^\d]/g, "")));
      if ((cur === 3 || cur === 7) ? !sawAlt : !sawStd) {
        await click(p, ".fj-help"); await sleep(300);
        const ex = await p.evaluate(() => ({ show: Number(document.querySelector(".fj-intro .fj-target").textContent.replace(/[^\d]/g, "")), ex: document.querySelector(".fj-intro .fj-ex").textContent }));
        if (cur === 3 || cur === 7) { assert.equal(ex.show, 4, "question sur 3 et 7 : l’exemple montre une autre paire"); assert.match(ex.ex, /4 et 6/); sawAlt++; }
        else { assert.equal(ex.show, 3); assert.match(ex.ex, /3 et 7/); sawStd++; }
        await click(p, ".fj-intro .go-next"); await sleep(300);
      }
      await bubble(p, 0);
    }
    assert.ok(sawAlt === 1 && sawStd === 1, "les deux exemples ont été vus");
    await toEnd(p); L = await lab(p); assert.equal(L.sent[0].p_level, "fc1"); assert.equal(L.sent[0].p_correct, 8);
    await click(p, ".fj-end .secondary"); await sleep(700);   /* Rejouer : question 1, bonne bulle, puis « Arrêter » aussitôt */
    const g0 = await p.evaluate(() => { const t = document.querySelector(".fj-target"), n = Number(t.textContent.replace(/[^\d]/g, "")); return 10 - n; });
    await p.evaluate(g => { document.querySelector('.fj-choice[data-n="' + g + '"]').click(); document.querySelector(".exo-quit").click(); }, g0);
    await sleep(1900);
    assert.equal(await p.locator(".fj-card.exo").count(), 0, "écran quitté : la question suivante ne se dessine pas par-dessus l’accueil");
    assert.match(await text(p), /Ma mission/);
    assert.deepEqual(p.errs, []); await p.close();
    ok("fiabilité : lecture en panne = rien montré ni écrit, mémoire intacte ; exercice donné injouable jamais présenté sous un autre contenu ; plage = plafond ; plan changé pendant une pause = test repris du début ; l’exemple ne donne pas la réponse ; rien ne se redessine après « Arrêter »");

    /* ----- 8. Expert : rien sans attribution ; exercice ponctuel ; dans le parcours ----- */
    phone = await fresh(); p = await page(phone, "labo-calcul-test.html");
    assert.equal(await p.locator(".fj-home, .fj-side").count(), 0, "élève de CP sans attribution : aucun changement");
    assert.doesNotMatch(await text(p), /faits numériques/i); assert.deepEqual(p.errs, []); await p.close();
    phone = await fresh(); p = await page(phone, "labo-calcul-test.html", { faits: { students: { s1: { given: { u: "fc1", ts: Date.now() - 1000 } } } } });
    t = await text(p); assert.match(t, /Exercice donné par ton enseignant/);
    assert.ok(await p.evaluate(() => { const c = document.querySelector(".cub"), s = document.querySelector(".fj-sub"); if (!c || !s) return true; const r = document.createRange(); r.selectNodeContents(s); const a = c.getBoundingClientRect(); return Array.from(r.getClientRects()).every(b => b.right <= a.left + 2 || b.bottom <= a.top + 2 || b.top >= a.bottom - 2); }), "le texte ne passe pas sous le lionceau");
    assert.equal(await p.evaluate(() => document.querySelector(".fj-home .home-next").getAttribute("data-fj")), "fc1");
    assert.doesNotMatch(t, /Je montre ce que je sais/, "Expert : pas de positionnement sans demande de l’enseignant");
    await shot(p, "eleve-09-exercice-donne");
    await click(p, ".fj-home .home-next"); await sleep(1500); await click(p, ".fj-intro .go-next"); await sleep(500);
    s = await serie(p, []);
    L = await lab(p); assert.equal(L.sent[0].p_level, "fc1"); assert.ok(L.faits.given && L.faits.given.ts > 0, "exercice donné : réussi");
    await click(p, ".fj-end .go-next"); await sleep(700);
    assert.equal(await p.locator(".fj-home").count(), 0, "l’exercice ponctuel réussi, la mission habituelle revient");
    assert.deepEqual(p.errs, []); await p.close();
    phone = await fresh(); p = await page(phone, "labo-calcul-test.html", { faits: { classes: { c1: { on: true } } } });
    t = await text(p); assert.match(t, /Ma mission : les faits numériques/);
    assert.equal(await p.evaluate(() => document.querySelector(".fj-home .home-next").getAttribute("data-fj")), "fc1", "CP : premier palier, compléments à 10");
    assert.equal(await p.evaluate(() => !!Array.from(document.querySelectorAll(".fj-chip")).find(x => /Moitiés/.test(x.textContent))), false, "CP : pas de moitiés tant que le partage en deux n’est pas compris");
    await click(p, ".fj-home .home-next"); await sleep(1500); await click(p, ".fj-intro .go-next"); await sleep(500);
    await serie(p, []);
    await click(p, ".fj-end .go-next"); await sleep(700);
    assert.equal(await p.locator(".fj-home").count(), 0, "dans le parcours : une série de faits par jour, puis la mission habituelle");
    assert.equal(await p.locator(".fj-side [data-fj-side]").count(), 1, "les faits restent accessibles sous la mission");
    assert.equal(await p.locator(".go-next").count(), 1, "toujours un seul bouton vert");
    await shot(p, "eleve-10-mission-et-faits");
    assert.deepEqual(p.errs, []); await p.close();
    ok("Expert : CP sans attribution inchangé ; exercice ponctuel en tête de mission puis retour à la mission ; dans le parcours = une série par jour, puis petite porte « Mes faits numériques »");

    /* ----- 9. mode Maison et parcours GS : rien ----- */
    phone = await fresh(); p = await page(phone, "labo-calcul-test.html?maison=1", SIMPLE("ce1"));
    assert.equal(await p.locator(".fj-home, .fj-side").count(), 0); assert.doesNotMatch(await text(p), /Je montre ce que je sais/);
    assert.deepEqual(p.errs, []); await p.close();
    ok("mode Maison : ni positionnement ni série de faits (rien n’est écrit à la maison)");

    /* ----- anciens iPad : syntaxe et styles (pas un vrai appareil) ----- */
    const root = path.join(__dirname, ".."), css = fs.readFileSync(path.join(root, "calcul/faits.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    assert.ok(css.length > 500 && !/\bgap\s*:|aspect-ratio|inset\s*:|clamp\(|:has\(|position:\s*sticky/.test(css), "styles élève sans gap, aspect-ratio, inset, clamp, :has");
    let acorn = null; try { acorn = require("acorn"); } catch (e) {}
    if (acorn) {
      ["calcul/faits.js", "calcul/faits-jeu.js", "placement.js"].forEach(f => acorn.parse(fs.readFileSync(path.join(root, f), "utf8"), { ecmaVersion: 5 }));
      ["calcul/engine.js", "labo-switch.js"].forEach(f => acorn.parse(fs.readFileSync(path.join(root, f), "utf8"), { ecmaVersion: 2018 }));
      ["labo-calcul.html", "zoo-connecte.html"].forEach(f => fs.readFileSync(path.join(root, f), "utf8").replace(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g, (m, js) => { acorn.parse(js, { ecmaVersion: 2018 }); return m; }));
      ok("anciens iPad : faits.js, faits-jeu.js et placement.js en ES5, pages élèves en ES2018, styles sans gap ni aspect-ratio (syntaxe seulement, aucun appareil réel)");
    } else ok("styles élève sans gap, aspect-ratio, inset, clamp (acorn absent : syntaxe ES5 / ES2018 non contrôlée ici)");

    /* ----- 10. tablette ----- */
    const tablet = await b.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true, reducedMotion: "reduce", deviceScaleFactor: SHOTS ? 2 : 1 });
    p = await page(tablet, "labo-calcul-test.html", SIMPLE("ce2"), { faits: { v: 1, intro: {}, u: {}, f: {} }, place: { faits: { res: { id: "ce2", ts: 5, fam: {}, lv: "ce2", prop: "keep" } } } });
    t = await text(p); assert.match(t, /Ma mission : les faits numériques/); assert.ok(await wide(p)); await shot(p, "tablette-01-mission");
    await click(p, ".fj-home .home-next"); await sleep(1500); await shot(p, "tablette-02-decouverte");
    await click(p, ".fj-intro .go-next"); await sleep(500); assert.ok(await wide(p)); await shot(p, "tablette-03-bulles");
    await bubble(p, 1); assert.ok(await wide(p));
    assert.deepEqual(p.errs, []); await p.close();
    ok("tablette 1024 × 768 et téléphone 375 × 667 : aucun défilement horizontal, aucune erreur de page");

    console.log("OK · faits numériques, côté élève : " + checks + " vérifications");
  } finally { await b.close(); srv.kill(); }
})().catch(e => { console.error(e); process.exit(1); });
