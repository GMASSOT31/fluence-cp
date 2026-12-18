/* « Parties gagnées par exercice réussi » (fiche élève › 🏠 Hors classe, sous « Récompenses hors classe » ; migration 20261228) :
   1 par défaut, 2 ou 3 élève par élève ; gardé si la case est décochée ; seul le premier achèvement d’un exercice attribué rapporte,
   le nombre réglé à ce moment ; parties jouables hors classe à hauteur du solde.
   Faux serveurs seulement (tools/fake-auth.js, fake-mode.js, fake-supabase.js, fake-labo.js), profils fictifs, horloge simulée ; rien ne sort de la machine.
   Écran de téléphone 375 × 667 (enseignant et élèves).
   Usage : python3 tools/build_test_pages.py && node tools/test_parties_hors_classe.js   (captures : SHOTS=/dossier) */
var path = require("path"), cp = require("child_process"), pw = require("playwright");
var ROOT = path.join(__dirname, ".."), PORT = 8793, BASE = "http://127.0.0.1:" + PORT + "/", bad = 0, n = 0, SHOTS = process.env.SHOTS;
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function ok(c, t) { n++; if (!c) bad++; console.log((c ? "OK    " : "ÉCHEC ") + t); }
async function page(ctx, url, wait) {
  var p = await ctx.newPage(); p.errs = [];
  p.on("pageerror", function (e) { p.errs.push(e.message); });
  p.on("dialog", function (d) { p.errs.push("alerte : " + d.message()); d.dismiss(); });
  await p.route("**/*", function (r) { return r.request().url().indexOf(BASE) === 0 ? r.continue() : r.abort(); });
  await p.addInitScript(function () {
    window.__said = [];
    window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    Object.defineProperty(window, "speechSynthesis", { value: { speak: function (u) { window.__said.push(String(u.text)); if (u.onend) setTimeout(u.onend, 5); }, cancel: function () {}, getVoices: function () { return []; }, speaking: false, pending: false, addEventListener: function () {} }, configurable: true });
    try { localStorage.setItem("sb-test-auth-token", JSON.stringify({ access_token: "x" })); } catch (e) {}
  });
  await p.goto(BASE + url); await sleep(wait || 1300);
  return p;
}
var shot = async function (p, name) { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, name + ".png"), fullPage: true }); };
var clock = function (p, w) { return p.evaluate(function (x) { window.FauxMode.setNow(x); }, w); };
var dump = function (p) { return p.evaluate(function () { return (JSON.parse(localStorage.getItem("zoo_faux_mode") || "{}").out) || { students: {}, assign: [], gains: [] }; }); };
var box = function (p) { return p.locator("[data-hc-student]"); };
var gsel = function (p) { return box(p).locator("select.hc-out-gsel"); };
async function kid(p, name) {
  if (await p.locator(".pb-fback").count()) await p.locator(".pb-fback").first().click();
  await p.locator(".pb-kid", { hasText: name }).first().click(); await box(p).waitFor(); await sleep(450);
  await box(p).locator(".hc-out-tog").click(); await sleep(150);
}
var gains = function (d, sid) { return d.gains.filter(function (g) { return g.student_id === sid; }); };
var left = function (d, sid) { return gains(d, sid).reduce(function (s, g) { return s + (g.played_at ? 0 : (g.games || 1) - (g.played || 0)); }, 0); };
function zoo(p) {
  return p.evaluate(function () {
    function shown(s) { return [].slice.call(document.querySelectorAll(s)).some(function (e) { return !e.hidden && getComputedStyle(e).display !== "none" && e.getClientRects().length > 0; }); }
    var h = document.getElementById("home-body"), x = __t.getOutx(), g = document.querySelector(".out-gain");
    return { out: __t.getOut(), text: h ? h.innerText.replace(/\s+/g, " ") : "", home: !document.getElementById("v-home").hidden, off: JSON.stringify(__srv.me.progress),
      play: shown("#out-play"), playTxt: (document.getElementById("out-play") || {}).textContent || "", credits: x.credits, nst: x.stickers.length, gain: shown(".out-gain"), gainTxt: g ? g.innerText.replace(/\s+/g, " ") : "",
      said: window.__said.join(" | "), claims: __srv.calls.filter(function (c) { return /claim|submit_score/.test(c); }).length, wide: document.documentElement.scrollWidth > window.innerWidth + 1 };
  });
}
async function closeWelcome(p) { if (await p.locator(".home-welcome:not(.out-games) .go-next").count()) { await p.locator(".home-welcome:not(.out-games) .go-next").first().click(); await sleep(200); } }
var endPhono = function (p, errs) { return p.evaluate(function (e) { __t.PH.run.failed = e; __t.phonoEnd(); }, errs); };
/* une partie jouée par l’élève, par l’écran : « Jouer ma partie » → un jeu → fin → retour */
async function playOne(z) {
  await z.click("#out-play"); await sleep(350);
  await z.locator('#out-games .out-game[data-game="memory"]').click(); await sleep(800);
  var started = await z.evaluate(function () { return !document.getElementById("v-jeu").hidden; });
  await z.evaluate(function () { __t.finishScore("s-moi", document.getElementById("game-area"), "memory", 3); }); await sleep(500);
  await z.evaluate(function () { document.getElementById("game-back").click(); }); await sleep(600);
  return started;
}
async function play(p, wrong) {   /* Zoo de Calcul : joue la série */
  var missed = {};
  for (var k = 0; k < 120; k++) {
    var st = await p.evaluate(function (o) {
      var R = window.__R, bs = [].slice.call(document.querySelectorAll("#view .choice")); if (!bs.length || !R || !R.qs || !R.qs[R.i]) return "fin";
      var a = String(R.qs[R.i].answer), good = bs.filter(function (x) { return x.textContent === a && !x.disabled; })[0];
      if (R.i < o.wrong && !o.missed[R.i]) { var w = bs.filter(function (x) { return x.textContent !== a && !x.disabled; })[0]; if (w) { w.click(); return "faux:" + R.i; } }
      if (good) { good.click(); return "juste"; } return "attente";
    }, { wrong: wrong || 0, missed: missed });
    if (/^faux:/.test(st)) missed[st.slice(5)] = 1;
    await sleep(st === "fin" ? 250 : 90);
    if (st === "fin" && k > 3 && !(await p.evaluate(function () { return /Je range ton résultat/.test(document.getElementById("view").innerText); }))) break;
  }
  await sleep(600);
}

(async function () {
  var srv = cp.spawn("python3", ["-m", "http.server", String(PORT), "--bind", "127.0.0.1", "--directory", path.join(ROOT, "tools/test-site")], { stdio: "ignore" });
  await sleep(700);
  var b = await pw.chromium.launch();
  try {
    var ctx = await b.newContext({ viewport: { width: 375, height: 667 }, reducedMotion: "reduce", locale: "fr-FR", hasTouch: true, deviceScaleFactor: SHOTS ? 2 : 1 });

    console.log("\n=== A. Enseignant, fiche élève (téléphone 375 × 667) ===");
    var t = await page(ctx, "enseignants-test.html?teacher=1&role=teacher&pedago=1", 2600);
    await t.waitForFunction(function () { return !!window.CalcTeacher && document.querySelectorAll(".pb-kid").length >= 14; });
    await t.evaluate(function () { window.FauxMode.reset(); window.FauxMode.setNow("2026-12-07T10:00"); });
    var K = await t.evaluate(function () { var o = {}; window.ZooPeda.state.rows.forEach(function (r) { o[r.s.nickname] = r.s.id; }); return o; });
    var AM = K.Amine, LU = K.Lucas, IN = K.Inaya, LE = K.lea;
    var settings0 = await t.evaluate(function () { return JSON.stringify([window.__auth.zooSettings && window.__auth.zooSettings.settings, window.__lab ? window.__lab.assignments : null]); });
    await kid(t, "Amine");
    var a11y = await t.evaluate(function () {
      var s = document.querySelector("[data-hc-student] select.hc-out-gsel"), l = s && s.closest("label"), h = s && document.getElementById(s.getAttribute("aria-describedby")), cb = document.querySelector("[data-hc-student] .hc-out-cb");
      var cbRow = cb.closest("label"), all = [].slice.call(document.querySelectorAll("[data-hc-student] .hc-out-detail *"));
      return { has: !!s, label: l ? l.innerText.replace(/\s+/g, " ").trim() : "", opts: s ? [].map.call(s.options, function (o) { return o.value; }).join(",") : "", val: s && s.value, dis: s && s.disabled,
        hint: h ? h.textContent : "", after: all.indexOf(s) > all.indexOf(cbRow), name: s ? (s.labels && s.labels[0] ? s.labels[0].innerText : "") : "", h: s ? s.getBoundingClientRect().height : 0, wide: document.documentElement.scrollWidth > window.innerWidth + 1 };
    });
    ok(a11y.has && a11y.after && /Parties gagnées par exercice réussi/.test(a11y.label) && /Parties gagnées par exercice réussi/.test(a11y.name), "sous la case « Récompenses hors classe » : sélecteur avec son libellé « Parties gagnées par exercice réussi » (nom accessible)");
    ok(a11y.opts === "1,2,3" && a11y.val === "1" && a11y.dis === false, "choix 1, 2 ou 3 ; 1 par défaut pour un profil sans réglage");
    ok(/une partie de jeu/.test(a11y.hint) && a11y.h >= 40 && !a11y.wide, "aide reliée au sélecteur (« " + a11y.hint.slice(0, 60) + "… ») ; cible tactile " + Math.round(a11y.h) + " px ; rien ne dépasse");
    ok(!Object.keys((await dump(t)).students).length, "ouvrir la fiche n’écrit rien");
    await gsel(t).selectOption("3"); await sleep(450);
    var d = await dump(t), msg = await box(t).locator(".hc-msg").innerText();
    ok(d.students[AM] && d.students[AM].games === 3 && d.students[AM].rewards === true && /3 parties par exercice réussi pour Amine/.test(msg), "Amine : 3 enregistré (« " + msg + " »), case toujours cochée");
    ok(/3 parties de jeu/.test(await box(t).locator(".hc-out-hint").innerText()), "l’aide annonce « un autocollant et 3 parties »");
    await shot(t, "1-fiche-amine-3"); if (SHOTS) await box(t).screenshot({ path: path.join(SHOTS, "1-encart-amine.png") });
    await kid(t, "Lucas");
    ok((await gsel(t).inputValue()) === "1", "Lucas : 1 (profils distincts)");
    await kid(t, "lea"); await gsel(t).selectOption("2"); await sleep(400);
    await kid(t, "Inaya"); await gsel(t).selectOption("3"); await sleep(400);
    await box(t).locator(".hc-out-cb").uncheck(); await sleep(450);
    var un = await t.evaluate(function () { var s = document.querySelector("[data-hc-student] select.hc-out-gsel"); return { v: s.value, dis: s.disabled, hint: document.querySelector("[data-hc-student] .hc-out-hint").textContent }; });
    d = await dump(t);
    ok(un.v === "3" && un.dis && /aucune récompense/.test(un.hint) && d.students[IN].games === 3 && d.students[IN].rewards === false, "Inaya : case décochée → sélecteur grisé, 3 gardé (« " + un.hint + " »)");
    await box(t).locator(".hc-out-cb").check(); await sleep(450);
    ok((await gsel(t).inputValue()) === "3" && !(await gsel(t).isDisabled()), "case recochée : 3 retrouvé");
    await box(t).locator(".hc-out-cb").uncheck(); await sleep(450);   /* Inaya reste décochée pour la suite */
    /* page rechargée : réglages relus du serveur */
    await t.reload(); await sleep(2600); await t.waitForFunction(function () { return !!window.CalcTeacher && document.querySelectorAll(".pb-kid").length >= 14; });
    await kid(t, "Amine"); var vA = await gsel(t).inputValue();
    await kid(t, "lea"); var vL = await gsel(t).inputValue();
    await kid(t, "Inaya"); var vI = await gsel(t).inputValue(), dI = await gsel(t).isDisabled();
    await kid(t, "Lucas"); var vU = await gsel(t).inputValue();
    ok(vA === "3" && vL === "2" && vI === "3" && dI && vU === "1", "page rechargée : Amine 3, lea 2, Inaya 3 (case décochée, grisé), Lucas 1");
    var settings1 = await t.evaluate(function () { return JSON.stringify([window.__auth.zooSettings && window.__auth.zooSettings.settings, window.__lab ? window.__lab.assignments : null]); });
    var noTs = function (x) { return x.replace(/"ts":\d+/g, '"ts":0'); };   /* le faux serveur refait ses dates à chaque chargement */
    ok(noTs(settings1) === noTs(settings0), "réglages de la classe et exercices donnés en classe inchangés");
    /* mode hors classe de la classe */
    await t.locator(".pb-fback").first().click(); await sleep(300);
    await t.locator(".class-more .more-btn").first().click(); await sleep(350); await t.locator("[data-hc]").first().click(); await sleep(450);
    await t.check("#hc-on"); await sleep(350); await t.click(".hc-x"); await sleep(200);

    console.log("\n=== B. Un même exercice donné au groupe (Donner hors classe) : Amine 3, Lucas 1, Inaya case décochée ===");
    await t.locator(".class-more .more-btn").first().click(); await sleep(400);
    await t.locator("[data-hc-give]").first().click(); await sleep(400);
    var gs = function (label) { return t.locator('.hc-give .hc-out-f:has(span:text-is("' + label + '")) select'); };
    await gs("Matière").selectOption("lecture"); await sleep(150); await gs("Activité").selectOption("phono"); await sleep(150);
    var opts = await gs("Son").locator("option").evaluateAll(function (os) { return os.map(function (o) { return [o.value, o.textContent]; }); });
    await gs("Son").selectOption(opts.filter(function (o) { return /^(a e i o u y|voyelles)/i.test(o[1]); })[0][0]); await sleep(150);
    await t.locator('.hc-give input[value="some"]').check(); await sleep(150);
    for (var nm of ["Amine", "Lucas", "Inaya"]) await t.locator(".hc-give-list label", { hasText: nm }).first().locator("input").check();
    await t.locator(".hc-give-next").click(); await sleep(1000);
    await t.locator(".hc-give-ok").click(); await sleep(1200);
    d = await dump(t);
    var same = [AM, LU, IN].map(function (s) { return d.assign.filter(function (x) { return x.student_id === s && x.spec.type === "phono"; }).length; });
    ok(same.join() === "1,1,1" && !d.gains.length, "attribution groupée : une fois chacun, aucun gain avant d’avoir fait l’exercice");
    await t.locator(".hc-give-close").click(); await sleep(200);
    await clock(t, "2026-12-07T17:00");

    console.log("\n=== C. Amine (3 parties), Zoo de Lecture ===");
    var z = await page(ctx, "zoo-test.html?lirecartes=1&classe=c1&hcid=" + AM); await closeWelcome(z);
    var a = await zoo(z), official = a.off;
    ok(a.out && !a.play && a.credits === 0, "hors classe : l’exercice attribué, aucune partie au départ");
    await z.click("#home-body .home-next"); await sleep(500);
    await endPhono(z, 0); await sleep(900);
    a = await zoo(z); d = await dump(t);
    ok(a.gain && /un autocollant et 3 parties de jeu/.test(a.gainTxt) && /Garder mes parties/.test(a.gainTxt) && /3 parties de jeu/.test(a.said), "exercice réussi : « Tu gagnes un autocollant et 3 parties de jeu ! » (écrit et dit) ; « Garder mes parties »");
    ok(a.credits === 3 && a.nst === 1 && gains(d, AM).length === 1 && gains(d, AM)[0].games === 3, "serveur : un seul gain de 3 parties, un autocollant");
    ok(!a.wide, "téléphone : rien ne dépasse de l’écran");
    await shot(z, "2-amine-gain");
    await z.click("#out-keep"); await sleep(600);
    a = await zoo(z);
    ok(a.play && /\(3\)/.test(a.playTxt), "accueil : « " + a.playTxt.trim() + " »");
    /* refaire, double envoi, rechargement : rien de plus */
    await z.locator(".out-panel button", { hasText: "Refaire" }).first().click(); await sleep(500);
    await endPhono(z, 0); await sleep(900);
    var conc = await z.evaluate(async function (id) { var cl = window.supabase.createClient("x", "y"), all = []; for (var i = 0; i < 5; i++) all.push(cl.rpc("student_out_done", { p_token: "tok", p_id: id, p_stats: { ok: true } })); return (await Promise.all(all)).filter(function (x) { return x.data && x.data.gain; }).length; }, d.assign.filter(function (x) { return x.student_id === AM; })[0].id);
    await z.reload(); await sleep(1300); await closeWelcome(z);
    a = await zoo(z); d = await dump(t);
    ok(conc === 0 && a.credits === 3 && a.nst === 1 && gains(d, AM).length === 1 && !a.gain, "refaire, cinq envois simultanés, rechargement : toujours 3 parties et 1 autocollant");
    /* jouer à hauteur du solde */
    var st1 = await playOne(z); a = await zoo(z); var c1 = a.credits, t1 = a.playTxt;
    var st2 = await playOne(z); a = await zoo(z); var c2 = a.credits;
    var st3 = await playOne(z); a = await zoo(z); var c3 = a.credits;
    ok(st1 && st2 && st3 && c1 === 2 && /\(2\)/.test(t1) && c2 === 1 && c3 === 0 && !a.play, "trois parties jouées l’une après l’autre (3 → 2 → 1 → 0), puis plus de bouton de jeu");
    var more = await z.evaluate(async function () { var cl = window.supabase.createClient("x", "y"), r = await cl.rpc("student_out_play", { p_token: "tok" }); return r.data && r.data.reason; });
    d = await dump(t);
    ok(more === "none" && left(d, AM) === 0 && gains(d, AM)[0].played === 3, "quatrième partie demandée : refusée");
    ok(a.off === official && a.claims === 0, "progression de classe, pièces, scores : inchangés");
    ok(z.errs.length === 0, "Amine : aucune erreur (" + z.errs.join(" | ") + ")");
    await z.close();

    console.log("\n=== D. Lucas (1 partie, défaut) et Inaya (case décochée) ===");
    var l = await page(ctx, "zoo-test.html?lirecartes=1&classe=c1&eleve=lucas&hcid=" + LU); await closeWelcome(l);
    await l.click("#home-body .home-next"); await sleep(500); await endPhono(l, 2); await sleep(900);
    a = await zoo(l); d = await dump(t);
    ok(a.gain && /un autocollant et une partie de jeu/.test(a.gainTxt) && /Garder ma partie/.test(a.gainTxt) && a.credits === 1 && gains(d, LU)[0].games === 1, "Lucas, même exercice, réglage 1 : « un autocollant et une partie », 1 partie");
    ok(l.errs.length === 0, "Lucas : aucune erreur"); await l.close();
    var i = await page(ctx, "zoo-test.html?lirecartes=1&classe=c1&hcid=" + IN); await closeWelcome(i);
    await i.click("#home-body .home-next"); await sleep(500); await endPhono(i, 0); await sleep(900);
    a = await zoo(i); d = await dump(t);
    ok(!a.gain && a.credits === 0 && !gains(d, IN).length && d.assign.filter(function (x) { return x.student_id === IN; })[0].done_count === 1, "Inaya, case décochée (3 choisi) : exercice fait, aucune partie ni autocollant");
    ok(i.errs.length === 0, "Inaya : aucune erreur"); await i.close();

    console.log("\n=== E. lea (2 parties), Zoo de Calcul ===");
    await t.evaluate(function (s) { window.FauxMode.out.assign(s, "calcul", { activity: "addition", level: "a5" }); }, LE);
    var k = await page(ctx, "labo-calcul-test.html?classe=c1&hcid=" + LE);
    if (await k.locator(".home-welcome .go-next").count()) { await k.click(".home-welcome .go-next"); await sleep(200); }
    await k.click("#view .home-next"); await sleep(400); await play(k, 1);
    var ktx = await k.evaluate(function () { var g = document.querySelector(".out-gain"); return g ? g.innerText.replace(/\s+/g, " ") : ""; });
    d = await dump(t);
    ok(/un autocollant et 2 parties de jeu/.test(ktx) && /Garder mes parties/.test(ktx) && left(d, LE) === 2, "lea, réglage 2 : « un autocollant et 2 parties », 2 parties au serveur");
    await k.click("#out-keep"); await sleep(500);
    ok(/\(2\)/.test(await k.locator("#out-play").innerText()), "accueil du Calcul : « " + (await k.locator("#out-play").innerText()).trim() + " »");
    await shot(k, "3-lea-calcul");
    ok(k.errs.length === 0, "lea : aucune erreur (" + k.errs.join(" | ") + ")"); await k.close();

    console.log("\n=== F. Plus de rétroactivité ; mode classe inchangé ===");
    await t.evaluate(function () { window.FauxMode.setNow("2026-12-07T17:00"); });
    await kid(t, "lea"); await gsel(t).selectOption("1"); await sleep(400);
    d = await dump(t);
    ok(left(d, LE) === 2 && /2 parties gardées/.test(await box(t).innerText()), "lea passe à 1 : ses 2 parties déjà gagnées restent (« 2 parties gardées »)");
    await clock(t, "2026-12-08T10:00");
    z = await page(ctx, "zoo-test.html?lirecartes=1&classe=c1&eleve=lucas&hcid=" + LU);
    a = await zoo(z);
    var cls = await z.evaluate(async function () { var cl = window.supabase.createClient("x", "y"), r = await cl.rpc("student_out_play", { p_token: "tok" }); return r.data && r.data.reason; });
    ok(!a.out && !a.play && cls === "class" && left(await dump(t), LU) === 1, "mardi 10 h, en classe : rien du hors classe, partie gardée non jouable (« class »), toujours 1 partie");
    ok(z.errs.length === 0 && t.errs.length === 0, "aucune erreur (" + z.errs.concat(t.errs).join(" | ") + ")");
    await z.close();
  } catch (e) { bad++; console.log("ÉCHEC (exception) " + (e && e.stack || e)); }
  await b.close(); srv.kill();
  console.log("\n=== PARTIES HORS CLASSE : " + (bad ? bad + " ÉCHEC(S) SUR " + n : n + " CONTRÔLES PASSENT") + " ===");
  process.exit(bad ? 1 : 0);
})();
