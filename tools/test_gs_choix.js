/* GS Lecture : « Choix proposés » de 2 à 8 et distracteurs des lettres (18/12/2026). Données fictives seulement.
   Usage (depuis la racine) : node tools/test_gs_choix.js            → moteur seul (gs-data.js)
                              python3 tools/build_test_pages.py && node tools/test_gs_choix.js --page   → + affichage de 8 boutons (iPad, téléphone)
   Option : GS_BASE=<chemin d’un gs-data.js d’avant> compare aussi les paliers à ce fichier (clés, groupes, ordre alphabétique, calcul). */
var G = require("../gs-data.js").ZooGSData, assert = require("assert"), path = require("path"), n = 0, fails = 0;
function t(name, f) { try { f(); n++; console.log("ok - " + name); } catch (e) { fails++; console.log("not ok - " + name + "\n   " + (e && e.message)); } }
function seeded(s) { return function () { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; }; }
var ALPHA = Object.keys(G.LETTER_SAY), LETTERS = ["cap", "capscript", "script", "scriptcurs", "curs"];
function cfgWith(props) { var l = {}; LETTERS.forEach(function (id) { l[id] = { props: props }; }); return G.config({ lecture: l }); }
/* Calcul des CLÉS d’avant (nombre de choix plafonné aux lettres déjà vues, paliers égaux sautés) : la référence de l’historique des élèves */
function legacyKeys(comp, cfg, prenom) {
  var out = [], seen = [];
  G.groupsFor(cfg, prenom).forEach(function (g) {
    seen = seen.concat(g.letters); var last = 0;
    cfg[comp].props.forEach(function (k) { var m = Math.min(k, seen.length); if (m === last) return; last = m; out.push(g.id + "-" + m); });
  });
  return out;
}
var PRENOMS = ["Léo", "Lina", "Al", "Ziyed", "Marie-Ève", "Bo", "Jean", "Aa"];

t("réglage : 2 à 8 acceptés (listes 2 3 5 et 2 4 8), hors bornes ignoré, doublons retirés, ordre croissant", function () {
  assert.deepStrictEqual(cfgWith([2, 3, 5]).cap.props, [2, 3, 5]);
  assert.deepStrictEqual(cfgWith([8, 2, 4]).script.props, [2, 4, 8]);
  assert.deepStrictEqual(cfgWith([1, 9, 6, 6, 7]).curs.props, [6, 7]);
  assert.deepStrictEqual(cfgWith([0, 99]).capscript.props, [2, 4]);   /* rien de valable : valeur recommandée */
});
t("valeurs recommandées inchangées (2 puis 4 choix, ordre alphabétique 3 4 5)", function () {
  var d = G.config(null);
  LETTERS.forEach(function (id) { assert.deepStrictEqual(d[id].props, [2, 4]); assert.strictEqual(d[id].questions, 10); assert.strictEqual(d[id].seuil, 80); assert.strictEqual(d[id].series, 2); });
  assert.deepStrictEqual(d.ordre.props, [3, 4, 5]);
});
t("historique : clés et nombre de paliers identiques à l’ancien calcul (réglages possibles avant, 2 à 4)", function () {
  [[2, 4], [2, 3, 4], [2], [3, 4], [4]].forEach(function (p) {
    var cfg = cfgWith(p);
    PRENOMS.forEach(function (pr) { LETTERS.forEach(function (c) { assert.deepStrictEqual(G.steps(c, cfg, pr).map(function (s) { return s.key; }), legacyKeys(c, cfg, pr), p + " " + pr + " " + c); }); });
  });
});
t("palier joué = nombre de choix réglé (2 4 8 : 2, 4 puis 8 boutons dès que le groupe le permet) ; étiquette concordante", function () {
  var cfg = cfgWith([2, 4, 8]), list = G.steps("cap", cfg, "Léo");
  list.forEach(function (s) {
    var srs = G.buildSeries(s, cfg, "cap", false, seeded(7));
    assert.strictEqual(srs.n, s.n); srs.qs.forEach(function (q) { assert.strictEqual(q.opts.length, s.n); });
    assert.ok(G.stepLabel(s, "cap").indexOf(s.n + " choix") > 0);
  });
  assert.deepStrictEqual(list.filter(function (s) { return s.groupId === "g1"; }).map(function (s) { return s.n; }), [2, 4, 8]);
  /* prénom de 3 lettres : clé « prenom-3 » (comme avant), jouée avec 4 choix ; pas de palier « 8 » ajouté pour ce petit groupe */
  assert.deepStrictEqual(list.filter(function (s) { return s.groupId === "prenom"; }).map(function (s) { return s.key + ":" + s.n; }), ["prenom-2:2", "prenom-3:4"]);
});
t("aide : une proposition de moins (8 → 7, 2 reste 2), toujours avec la bonne lettre", function () {
  var cfg = cfgWith([2, 4, 8]), s8 = G.steps("cap", cfg, "Léo").filter(function (s) { return s.n === 8; })[0], s2 = G.steps("cap", cfg, "Léo")[0];
  var a = G.buildSeries(s8, cfg, "cap", true, seeded(3)); assert.strictEqual(a.n, 7); a.qs.forEach(function (q) { assert.strictEqual(q.opts.length, 7); assert.ok(q.opts.indexOf(q.t) >= 0); });
  assert.strictEqual(G.buildSeries(s2, cfg, "cap", true, seeded(3)).n, 2);
});
t("cibles : seulement les lettres du groupe travaillé ; propositions distinctes, bonne lettre présente une fois", function () {
  [[2, 3, 5], [2, 4, 8]].forEach(function (p) {
    var cfg = cfgWith(p);
    PRENOMS.forEach(function (pr) { LETTERS.forEach(function (c) { G.steps(c, cfg, pr).forEach(function (s, si) {
      for (var k = 0; k < 3; k++) G.buildSeries(s, cfg, c, k === 2, seeded(si * 31 + k + 1)).qs.forEach(function (q) {
        assert.ok(s.targets.indexOf(q.t) >= 0, "cible hors groupe " + q.t);
        assert.strictEqual(new Set(q.opts).size, q.opts.length); assert.strictEqual(q.opts.filter(function (x) { return x === q.t; }).length, 1);
        q.opts.forEach(function (x) { assert.ok(ALPHA.indexOf(x) >= 0); });
      });
    }); }); });
  });
});
t("la nouvelle lettre n’est jamais « la seule inconnue » : dès 3 choix, une autre lettre nouvelle (groupe ou pas encore étudiée) ; une pas encore étudiée dès 4 choix", function () {
  var cfg = cfgWith([3, 4, 8]);
  PRENOMS.forEach(function (pr) { LETTERS.forEach(function (c) { G.steps(c, cfg, pr).forEach(function (s, si) {
    var unseen = ALPHA.filter(function (x) { return s.pool.indexOf(x) < 0; });
    G.buildSeries(s, cfg, c, false, seeded(si + 11)).qs.forEach(function (q) {
      var d = q.opts.filter(function (x) { return x !== q.t; }), fresh = unseen.concat(s.targets);
      if (fresh.filter(function (x) { return x !== q.t; }).length) assert.ok(d.some(function (x) { return fresh.indexOf(x) >= 0; }), pr + " " + c + " " + s.key + " " + q.opts);
      if (q.opts.length >= 4 && unseen.length) assert.ok(d.some(function (x) { return unseen.indexOf(x) >= 0; }), "pas de lettre non étudiée " + s.key + " " + q.opts);
    });
  }); }); });
});
t("confusions visuelles de l’écriture affichée en priorité (capitales B/P/R, O/Q, E/F ; script b/d, p/q ; cursive)", function () {
  var all = { pool: ALPHA.slice(), n: 4 }, cfg = cfgWith([4]);
  function nearRate(comp, L, list, dirWanted) {
    var hit = 0, tot = 0;
    for (var k = 0; k < 40; k++) G.buildSeries({ targets: [L], pool: all.pool, n: 4 }, cfg, comp, false, seeded(k + 5)).qs.forEach(function (q) {
      if (dirWanted !== undefined && q.dir !== dirWanted) return;
      tot++; if (q.opts.some(function (x) { return x !== L && list.indexOf(x) >= 0; })) hit++;
    });
    return tot ? hit / tot : 1;
  }
  assert.strictEqual(nearRate("cap", "B", "PRD"), 1); assert.strictEqual(nearRate("cap", "P", "RBF"), 1); assert.strictEqual(nearRate("cap", "O", "QCD"), 1); assert.strictEqual(nearRate("cap", "E", "FL"), 1);
  assert.strictEqual(nearRate("script", "B", "DPH"), 1); assert.strictEqual(nearRate("script", "P", "QBD"), 1); assert.strictEqual(nearRate("script", "N", "UMH"), 1);
  assert.strictEqual(nearRate("curs", "E", "LI"), 1);
  /* association : la confusion suit l’écriture des BOUTONS (dir 0 = réponses en b, dir 1 = en a) */
  assert.strictEqual(nearRate("capscript", "B", G.VISUEL.script.B, 0), 1); assert.strictEqual(nearRate("capscript", "B", G.VISUEL.cap.B, 1), 1);
  /* et elles varient : plusieurs distracteurs proches différents pour B en capitales */
  var seen = {}; for (var k = 0; k < 30; k++) G.buildSeries({ targets: ["B"], pool: ALPHA, n: 4 }, cfg, "cap", false, seeded(k + 99)).qs.forEach(function (q) { q.opts.forEach(function (x) { if ("PRD".indexOf(x) >= 0) seen[x] = 1; }); });
  assert.ok(Object.keys(seen).length >= 2);
});
t("place de la bonne réponse : variée, sans alternance fixe, jamais trois fois de suite au même endroit", function () {
  var cfg = cfgWith([2, 4, 8]);
  [2, 4, 8].forEach(function (k) {
    var s = G.steps("cap", cfg, "Léo").filter(function (x) { return x.n === k; }).pop(), places = {}, pattern = {}, altN = 0;
    for (var r = 0; r < 60; r++) {
      var qs = G.buildSeries(s, cfg, "cap", false, seeded(r * 7 + k)).qs, pos = qs.map(function (q) { return q.opts.indexOf(q.t); });
      pos.forEach(function (p, i) { places[p] = 1; if (i >= 2) assert.ok(!(p === pos[i - 1] && p === pos[i - 2]), "3 fois la place " + p); });
      pattern[pos.join("")] = 1;
      var alt = pos.every(function (p, i) { return !i || p !== pos[i - 1]; }) && k === 2; if (alt) altN = (altN || 0) + 1;
    }
    assert.strictEqual(Object.keys(places).length, k, "toutes les places servent (" + k + " choix)");
    assert.ok(altN < 20, "alternance gauche-droite trop fréquente : " + altN + " séries sur 60");
    assert.ok(Object.keys(pattern).length > 30, "pas de schéma répété");
  });
});
t("distracteurs variés dans une série de 8 choix (pas toujours les mêmes lettres)", function () {
  var cfg = cfgWith([8]), s = G.steps("cap", cfg, "").filter(function (x) { return x.groupId === "g2"; })[0], used = {};
  G.buildSeries(s, cfg, "cap", false, seeded(42)).qs.forEach(function (q) { q.opts.forEach(function (x) { if (x !== q.t) used[x] = 1; }); });
  assert.ok(Object.keys(used).length >= 14, Object.keys(used).length + " lettres différentes");
});
t("ordre alphabétique et défi des capitales inchangés", function () {
  var cfg = cfgWith([2, 4, 8]);
  assert.deepStrictEqual(G.steps("ordre", cfg, "Léo").map(function (s) { return s.key + ":" + s.n; }), G.steps("ordre", G.config(null), "Léo").map(function (s) { return s.key + ":" + s.n; }));
  G.buildSeries(G.steps("ordre", cfg, "Léo")[1], cfg, "ordre", false).qs.forEach(function (q) { assert.deepStrictEqual(q.seq.slice().sort(), q.seq); });
  for (var k = 0; k < 26; k++) { var q = G.diagnosticQuestion(ALPHA[k]); assert.strictEqual(q.opts.length, 4); assert.strictEqual(q.t, ALPHA[k]); assert.strictEqual(new Set(q.opts).size, 4); }
});
if (process.env.GS_BASE) t("comparaison au fichier d’avant (" + process.env.GS_BASE + ") : clés, groupes, cibles, ordre alphabétique, calcul", function () {
  var B = require(path.resolve(process.env.GS_BASE)).ZooGSData;
  [null, { lecture: { cap: { props: [2, 3, 4] }, groups: ["ABC", "DEF"] } }].forEach(function (own) {
    var a = G.config(own), b = B.config(own);
    PRENOMS.forEach(function (pr) {
      ["cap", "capscript", "script", "scriptcurs", "curs", "ordre"].forEach(function (c) {
        var x = G.steps(c, a, pr).map(function (s) { return [s.key, s.group, s.groupId, s.targets.join(""), s.pool.join("")]; }), y = B.steps(c, b, pr).map(function (s) { return [s.key, s.group, s.groupId, s.targets.join(""), s.pool.join("")]; });
        assert.deepStrictEqual(x, y, pr + " " + c);
      });
      assert.deepStrictEqual(G.path(a, pr).map(function (i) { return i.comp + ":" + i.step.key; }), B.path(b, pr).map(function (i) { return i.comp + ":" + i.step.key; }));
    });
    assert.deepStrictEqual(G.steps("ordre", a, "Léo"), B.steps("ordre", b, "Léo"));
  });
  assert.deepStrictEqual(G.calcConfig(null), B.calcConfig(null));
  assert.deepStrictEqual(G.calcPath(G.calcConfig(null)), B.calcPath(B.calcConfig(null)));
  var o1 = G.steps("ordre", G.config(null), "Léo")[1], o2 = B.steps("ordre", B.config(null), "Léo")[1];
  assert.deepStrictEqual(G.buildSeries(o1, G.config(null), "ordre", false, seeded(5)), B.buildSeries(o2, B.config(null), "ordre", false, seeded(5)));
});

async function page() {
  var http = require("http"), fs = require("fs"), pw = require("playwright"), ROOT = path.join(__dirname, "test-site"), PORT = 8769;
  var srv = http.createServer(function (q, r) { var f = path.join(ROOT, decodeURIComponent(q.url.split("?")[0])); fs.readFile(f, function (e, d) { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { "Content-Type": /\.html$/.test(f) ? "text/html; charset=utf-8" : /\.js$/.test(f) ? "text/javascript; charset=utf-8" : /\.css$/.test(f) ? "text/css" : "application/octet-stream" }); r.end(d); }); }).listen(PORT);
  var b = await pw.chromium.launch();
  var CASES = [["iPad paysage", { viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true }], ["iPad portrait", { viewport: { width: 768, height: 1024 }, hasTouch: true, isMobile: true }], ["téléphone", { viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true }], ["petit téléphone", { viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true }]];
  try {
    for (var ci = 0; ci < CASES.length; ci++) for (var comp of ["cap", "scriptcurs", "curs"]) {
      var ctx = await b.newContext(Object.assign({ reducedMotion: "reduce" }, CASES[ci][1])), p = await ctx.newPage(), errs = [];
      await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, function (r) { r.abort(); });
      p.on("pageerror", function (e) { errs.push(e.message); });
      await p.addInitScript(function () { delete window.PointerEvent; });   /* ancien iPad : pas de Pointer Events */
      await p.goto("http://127.0.0.1:" + PORT + "/zoo-test.html?gs=1&sanscadeau=1", { waitUntil: "load" });
      await p.waitForTimeout(1500);
      var key = await p.evaluate(function (c) {
        var l = {}; ["cap", "capscript", "script", "scriptcurs", "curs"].forEach(function (id) { l[id] = { props: [2, 4, 8] }; });
        ZooGSCtx().data.gsCfg = { lecture: l };
        var sid = __t.ses.sid, st = ZooGSData.steps(c, ZooGSData.config({ lecture: l }), ZooGSCtx().studentById(sid).name).filter(function (s) { return s.n === 8; })[0];
        ZooGS.out(sid, c, st.key); return st.key;
      }, comp);
      await p.waitForTimeout(800);
      var m = await p.evaluate(function () {
        var bs = [].slice.call(document.querySelectorAll("#gs-body .gs-grid .gs-let")), vw = document.documentElement.clientWidth, R = ZooGS._run();
        return { n: bs.length, step: R && R.step.n, opts: R && R.qs[R.n - 1].opts.length, many: !!document.querySelector(".gs-grid.many"),
          boxes: bs.map(function (x) { var r = x.getBoundingClientRect(), cs = getComputedStyle(x); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height, f: parseFloat(cs.fontSize), vis: cs.visibility !== "hidden" && !x.disabled }; }),
          vw: vw, vh: window.innerHeight, sw: document.documentElement.scrollWidth, labels: bs.map(function (x) { return x.getAttribute("aria-label") || ""; }) };
      });
      var label = CASES[ci][0] + " · " + comp + " (" + key + ")";
      t("page " + label + " : 8 boutons, palier de 8 choix, lisibles (≥ 52 px de côté, police ≥ 26 px), tous visibles dans l’écran sans défiler, sans erreur", function () {
        assert.strictEqual(m.n, 8); assert.strictEqual(m.step, 8); assert.strictEqual(m.opts, 8); assert.ok(m.many);
        assert.ok(m.sw <= m.vw + 1, "défilement horizontal " + m.sw + " > " + m.vw);
        m.boxes.forEach(function (x) { assert.ok(x.vis && x.w >= 52 && x.h >= 52 && x.f >= 26, JSON.stringify(x)); assert.ok(x.l >= 0 && x.r <= m.vw + 1 && x.b <= m.vh + 1, "hors écran " + JSON.stringify(x)); });
        for (var i = 0; i < m.boxes.length; i++) for (var j = i + 1; j < m.boxes.length; j++) { var A = m.boxes[i], B2 = m.boxes[j]; assert.ok(A.r <= B2.l + 1 || B2.r <= A.l + 1 || A.b <= B2.t + 1 || B2.b <= A.t + 1, "boutons superposés"); }
        assert.ok(m.labels.every(function (x) { return x.length > 0; }), "nom accessible manquant");
        assert.deepStrictEqual(errs, []);
      });
      if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, "gs8-" + ci + "-" + comp + ".png"), fullPage: true });
      /* on touche la bonne lettre : la série continue (toucher sans Pointer Events) */
      var ok = await p.evaluate(function () { var R = ZooGS._run(), Q = R.qs[R.n - 1], w = R.K.act === "assoc" ? (Q.dir ? R.K.a : R.K.b) : R.K.w, g = ZooGSData.glyph(Q.t, w); var bt = [].slice.call(document.querySelectorAll(".gs-grid .gs-let")).filter(function (x) { return x.textContent === g; })[0]; bt.click(); return bt.classList.contains("good") && R.good === 1; });
      t("page " + label + " : toucher la bonne lettre parmi 8 la compte juste", function () { assert.ok(ok); });
      await ctx.close();
    }
    /* Espace enseignant : saisie « 2, 4, 8 » puis « 2 3 5 » dans Pédagogie › Parcours de GS : les lettres, puis valeurs recommandées */
    var ec = await b.newContext({ viewport: { width: 1200, height: 900 }, reducedMotion: "reduce" }), e = await ec.newPage(), eerr = [];
    await e.route(/^https?:\/\/(?!127\.0\.0\.1)/, function (r) { r.abort(); });
    e.on("pageerror", function (x) { eerr.push(x.message); });
    await e.goto("http://127.0.0.1:" + PORT + "/enseignants-test.html?teacher=1&pedago=1&gs=1", { waitUntil: "load" });
    await e.waitForTimeout(2500);
    var r = await e.evaluate(async function () {
      var host = document.createElement("div"); document.body.appendChild(host); window.ZooPeda.gsSettings(host);
      function input() { return [].slice.call(host.querySelectorAll(".pb-gsact")).filter(function (c) { return /capitales$/.test(c.querySelector("strong").textContent); })[0].querySelector("input[aria-label='Choix proposés']"); }
      function put(v) { var i = input(); i.value = v; i.dispatchEvent(new Event("change")); }
      function sum() { var m = (host.querySelector(".pb-gssum") || {}).textContent || ""; return Number((m.match(/(\d+) étapes/) || [])[1]); }
      var out = { title: input().closest(".pb-gsnum").title };
      put("2, 4, 8"); out.a = window.ZooGSData.config(window.pedaGsCfg).cap.props; out.va = input().value; out.sa = sum(); out.pa = window.ZooGSData.path(window.ZooGSData.config(window.pedaGsCfg), "").length;
      put("2 3 5"); out.b = window.ZooGSData.config(window.pedaGsCfg).cap.props; out.sb = sum(); out.pb = window.ZooGSData.path(window.ZooGSData.config(window.pedaGsCfg), "").length;
      put("1 9 12"); out.c = window.ZooGSData.config(window.pedaGsCfg).cap.props;
      [].slice.call(host.querySelectorAll("button")).filter(function (x) { return /Valeurs recommandées/.test(x.textContent); })[0].click();
      out.d = window.ZooGSData.config(window.pedaGsCfg).cap.props; out.ordre = window.ZooGSData.config(window.pedaGsCfg).ordre.props;
      return out;
    });
    t("enseignant : « 2, 4, 8 » et « 2 3 5 » enregistrés tels quels, étapes annoncées = parcours ; hors bornes = valeurs recommandées ; valeurs recommandées 2 4 (ordre 3 4 5)", function () {
      assert.ok(/de 2 à 8/.test(r.title), r.title);
      assert.deepStrictEqual(r.a, [2, 4, 8]); assert.strictEqual(r.va, "2 4 8"); assert.strictEqual(r.sa, r.pa);
      assert.deepStrictEqual(r.b, [2, 3, 5]); assert.strictEqual(r.sb, r.pb);
      assert.deepStrictEqual(r.c, [2, 4]);   /* aucun nombre de 2 à 8 : valeurs recommandées (comme avant) */
      assert.deepStrictEqual(r.d, [2, 4]); assert.deepStrictEqual(r.ordre, [3, 4, 5]);
      assert.deepStrictEqual(eerr, []);
    });
    await ec.close();
  } finally { await b.close(); srv.close(); }
}
(async function () {
  if (process.argv.indexOf("--page") >= 0) await page();
  console.log(fails ? fails + " ÉCHEC(S) sur " + (n + fails) : "TOUS LES TESTS « CHOIX PROPOSÉS » PASSENT (" + n + ")");
  process.exit(fails ? 1 : 0);
})();
