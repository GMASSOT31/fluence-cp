/* Activités du cahier de maths (Je lis les cubes, Je trouve le voisin, Je décompose) : règles pures, sans navigateur.
   node tools/test_cahier_maths_moteur.js
   Vérifie sur TOUTES les étapes et sur des milliers de tirages : domaines et bornes, passages de dizaine, deux décompositions justes et distinctes,
   aucun distracteur équivalent ni écriture identique dans un autre ordre, positions variées, rangement serveur (wire / unwire), place dans les paliers,
   parcours par défaut inchangé. */
"use strict";
var E = require("../calcul/engine.js"), C = require("../calcul/cahier-maths.js"), fails = 0, checks = 0;
function ok(c, m) { checks++; if (!c) { fails++; console.log("ECHEC : " + m); } }
function rngOf(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
var ACTS = ["cubes", "voisin", "dizaines"];

/* --- étapes : identifiants, domaines, paliers --- */
ok(ACTS.every(function (a) { return E.PATH_EXTRA.indexOf(a) >= 0 && C.has(a); }), "les trois activités sont dans le catalogue des activités à ajouter");
ok(E.XLEVELS.cubes.length === 12 && E.XLEVELS.voisin.length === 12 && E.XLEVELS.dizaines.length === 8, "12 étapes de cubes, 12 de voisin, 8 de décompositions");
ACTS.forEach(function (a) {
  var ids = {};
  E.XLEVELS[a].forEach(function (lv) {
    ok(/^q[cvd]\d{1,2}$/.test(lv.id) && lv.id.length <= 20 && !ids[lv.id], a + " : identifiant " + lv.id); ids[lv.id] = 1;
    ok(lv.lo <= lv.hi && lv.hi <= 99 && lv.cap === lv.hi && lv.animal && lv.animal.e && lv.label, a + ":" + lv.id + " domaine et animal");
    var w = E.wire(a, lv.id), u = E.unwire(w.activity, w.level);
    ok(w.activity === "addition" && w.level === lv.id && u.act === a && u.id === lv.id, a + ":" + lv.id + " rangé avec l’addition et relu");
    ok(E.clientKey("addition:" + lv.id) === a + ":" + lv.id, "clé du serveur relue " + lv.id);
    /* l'étape est rangée dans le palier dont les nombres reconnus vont jusqu'à son plus grand nombre */
    var pi = E.palierOf(a, lv.id), pal = E.paliers()[pi], top = -1;
    E.paliers().slice(0, pi + 1).forEach(function (p) { top = Math.max(top, Math.max.apply(null, E.levelInfo("nombres", p.id).allowed)); });
    ok(pi >= 0 && top >= lv.hi, a + ":" + lv.id + " palier " + pal.id + " : nombres connus jusqu’à " + top);
  });
});
ok(E.unwire("addition", "a1").act === "addition" && E.unwire("addition", "ad10").act === "addition" && E.unwire("addition", "x2a").act === "mult", "les étapes d’addition et les tables ne changent pas");
ok(E.LEVELS.addition.every(function (l) { return !/^q/.test(l.id); }), "aucune étape d’addition ne commence par q");

/* --- parcours par défaut : jamais ces activités --- */
var m0 = E.mission({}, {}, null);
ok(E.pathSteps(null).every(function (s) { return ACTS.indexOf(s.act) < 0; }), "mission habituelle du CP : aucune des trois activités");
ok(ACTS.every(function (a) { return E.missionLevels(a, null, null).length === 0; }), "sans parcours réglé : rien de proposé");
ok(E.pathFor({}, "s1", "c1", false, "cp") === null && m0.next.act === "nombres", "sans réglage : parcours habituel");
/* dans un parcours : chaque étape à son palier, dans l'ordre choisi */
var path = E.pathClean(["nombres", "addition", "voisin", "cubes", "dizaines"]), steps = E.pathSteps(path);
ok(steps.slice(0, 4).map(function (s) { return s.act + ":" + s.id; }).join() === "nombres:n0,addition:a0,voisin:qv5,cubes:qc5", "palier 0 : Écouter, Addition, voisin 0–5, cubes 1–5");
ok(steps.filter(function (s) { return s.act === "dizaines"; }).length === 8 && steps.findIndex(function (s) { return s.act === "dizaines"; }) > steps.findIndex(function (s) { return s.act === "nombres" && s.id === "d20"; }), "décompositions : seulement à partir du palier 20–29");
var withV = E.pathSteps(E.pathClean(["nombres", "addition", "soustraction", "voisin"])).filter(function (s) { return s.act !== "voisin"; }).map(function (s) { return s.act + ":" + s.id; }).join();
var plain = E.pathSteps(E.pathClean(["nombres", "addition", "soustraction"])).map(function (s) { return s.act + ":" + s.id; }).join();
ok(withV === plain, "ajouter le voisin ne change ni l’ordre ni les étapes des autres activités");
/* progression : une étape réussie (clé du client) fait passer à la suivante, sans toucher à l'addition */
var prog = E.clientLevels({ "nombres:n0": { ok: 1 }, "addition:a0": { ok: 1 }, "addition:qv5": { ok: 1 } });
ok(prog["voisin:qv5"].ok === 1 && !prog["addition:qv5"], "réussite relue sous sa vraie activité");
var m1 = E.mission({}, prog, E.pathClean(["nombres", "addition", "voisin"]));
ok(m1.next && m1.next.act === "nombres" && m1.next.id === "n1", "après le voisin 0–5 : le palier suivant (" + JSON.stringify(m1.next) + ")");
/* GS et CE1 : l'activité se range dans les paliers du niveau sans erreur */
["gs", "ce1"].forEach(function (g) {
  var st = E.gradeSteps(g, {}, E.pathClean(["nombres", "voisin"]), null, [{ act: "nombres", id: "c100", band: 0 }]);
  ok(st.some(function (s) { return s.act === "voisin"; }), g + " : le voisin entre dans le parcours du niveau");
});

/* --- 🧊 cubes --- */
E.XLEVELS.cubes.forEach(function (lv) {
  var pool = C.cubesPool(lv);
  ok(pool.length === lv.hi - lv.lo + 1 && pool.every(function (q) { return q.n >= 1 && q.n >= lv.lo && q.n <= lv.hi && q.tens * 10 + q.units === q.n && q.ans === q.n; }), lv.id + " : tout le domaine, dizaines × 10 + unités = le nombre");
  ok(pool.every(function (q) { return lv.hi > 10 ? q.bars && q.units <= 9 && q.tens === Math.floor(q.n / 10) : !q.bars && q.tens === 0; }), lv.id + " : barres de dix seulement si le domaine dépasse 10");
  for (var s = 1; s <= 30; s++) {
    var qs = C.build("cubes", lv, 10, rngOf(s));
    ok(qs.length === 10 && qs.every(function (q, i) { return i === 0 || pool.length === 1 || q.n !== qs[i - 1].n; }), lv.id + " : 10 questions, jamais deux fois de suite le même nombre");
  }
});
ok(C.check("cubes", { ans: 45 }, 45) && C.check("cubes", { ans: 45 }, "45") && !C.check("cubes", { ans: 45 }, 54) && !C.check("cubes", { ans: 45 }, "") && !C.check("cubes", { ans: 0 }, ""), "cubes : seul le bon nombre est juste, rien d’écrit = faux");

/* --- 👫 voisin --- */
E.XLEVELS.voisin.forEach(function (lv) {
  var pool = C.voisinPool(lv), keys = {};
  pool.forEach(function (q) {
    keys[q.n + ":" + q.dir] = 1;
    ok(q.n >= lv.lo && q.n <= lv.hi && q.ans === q.n + q.dir && q.ans >= 0 && q.ans <= lv.hi, lv.id + " : " + q.n + (q.dir < 0 ? " avant" : " après") + " → " + q.ans + " dans les bornes");
  });
  ok(!keys[lv.hi + ":1"], lv.id + " : jamais « juste après " + lv.hi + " » (hors de l’étape)");
  ok(lv.lo > 0 ? !!keys[lv.lo + ":-1"] : !keys["0:-1"], lv.id + " : borne basse (" + (lv.lo > 0 ? "juste avant " + lv.lo + " demandé" : "jamais avant 0") + ")");
  for (var n = lv.lo; n <= lv.hi; n++) { if (n > 0) ok(keys[n + ":-1"], lv.id + " avant " + n); if (n < lv.hi) ok(keys[n + ":1"], lv.id + " après " + n); }
  var cross = pool.filter(C.crossing);
  for (var s = 1; s <= 40; s++) {
    var qs = C.build("voisin", lv, 10, rngOf(s));
    ok(qs.length === 10 && qs.every(function (q) { return keys[q.n + ":" + q.dir]; }), lv.id + " : 10 questions du domaine");
    ok(cross.every(function (c) { return qs.some(function (q) { return q.n === c.n && q.dir === c.dir; }); }), lv.id + " : chaque passage de dizaine du domaine est dans la série");
    ok(qs.some(function (q) { return q.dir < 0; }) && qs.some(function (q) { return q.dir > 0; }), lv.id + " : avant et après dans la même série");
  }
});
/* passages de dizaine attendus, un par un */
[["qv10", 9, 1, 10], ["qv10", 10, -1, 9], ["qv20", 19, 1, 20], ["qv20", 20, -1, 19], ["qv29", 20, -1, 19], ["qv39", 30, -1, 29], ["qv49", 40, -1, 39], ["qv59", 50, -1, 49], ["qv69", 60, -1, 59], ["qv79", 70, -1, 69], ["qv89", 80, -1, 79], ["qv99", 90, -1, 89]].forEach(function (t) {
  var p = C.voisinPool(E.levelInfo("voisin", t[0]));
  ok(p.some(function (q) { return q.n === t[1] && q.dir === t[2] && q.ans === t[3] && C.crossing(q); }), "passage de dizaine " + t[1] + (t[2] < 0 ? " → juste avant " : " → juste après ") + t[3]);
});
[["qv29", 29], ["qv39", 39], ["qv99", 99], ["qv5", 5], ["qv16", 16]].forEach(function (t) { ok(!C.voisinPool(E.levelInfo("voisin", t[0])).some(function (q) { return q.ans > t[1]; }), t[0] + " : jamais de réponse au-dessus de " + t[1]); });
ok(C.check("voisin", { ans: 29 }, 29) && !C.check("voisin", { ans: 29 }, 31) && C.check("voisin", { ans: 0 }, 0) && C.check("voisin", { ans: 0 }, "0") && !C.check("voisin", { ans: 0 }, ""), "voisin : 0 est une réponse possible, rien d’écrit = faux");

/* --- 🔟 décompositions --- */
var all = 0;
for (var n = 0; n <= 120; n++) {
  var okN = n >= 21 && n <= 99 && n % 10 !== 0;
  ok(C.decompOK(n) === okN, "décomposable de deux façons : " + n + " → " + okN);
  if (!okN) { ok(C.decompAnswers(n) === null && C.decompQuestion(n, rngOf(1)) === null, n + " : aucune question fabriquée"); continue; }
  var ans = C.decompAnswers(n), t = Math.floor(n / 10), u = n % 10;
  ok(ans.length === 2 && ans[0] === 10 * t + " + " + u && ans[1].split(" + ").length === t + 1 && ans[1].split(" + ").slice(0, t).every(function (x) { return x === "10"; }) && ans[1].split(" + ")[t] === String(u), n + " : " + ans.join(" et "));
  ok(ans[0] !== ans[1] && C.terms(ans[0]) !== C.terms(ans[1]) && C.sum(ans[0]) === n && C.sum(ans[1]) === n, n + " : deux écritures différentes, même quantité");
  for (var s = 1; s <= 60; s++) {
    var q = C.decompQuestion(n, rngOf(s * 977 + n)); all++;
    var txt = q.choices.map(function (c) { return c.t; }), good = q.choices.filter(function (c) { return c.ok; });
    ok(q.choices.length === 6 && good.length === 2, n + " : six choix, deux justes");
    ok(txt.filter(function (x, i) { return txt.indexOf(x) === i; }).length === 6, n + " : six écritures différentes");
    ok(txt.map(C.terms).filter(function (x, i, a) { return a.indexOf(x) === i; }).length === 6, n + " : aucune écriture identique dans un autre ordre");
    ok(q.choices.every(function (c) { return c.ok ? C.sum(c.t) === n : C.sum(c.t) !== n; }), n + " : aucun distracteur de même somme (" + txt.join(" | ") + ")");
    ok(good.map(function (c) { return c.t; }).sort().join("|") === ans.slice().sort().join("|"), n + " : les deux justes sont dizaines + unités et dix répété + unités");
    ok(txt.every(function (x) { return /^\d+( \+ \d+)+$/.test(x) && x.split(" + ").every(function (v) { return Number(v) >= 1; }); }), n + " : écritures lisibles, sans zéro");
    var idx = q.choices.map(function (c, i) { return c.ok ? i : -1; }).filter(function (i) { return i >= 0; });
    ok(C.check("dizaines", q, idx) && C.check("dizaines", q, idx.slice().reverse()), n + " : les deux justes choisies = réussi");
    ok(!C.check("dizaines", q, [idx[0]]) && !C.check("dizaines", q, []) && !C.check("dizaines", q, idx.concat([q.choices.findIndex(function (c) { return !c.ok; })])) && !C.check("dizaines", q, [idx[0], idx[0]])
      && !C.check("dizaines", q, [idx[0], q.choices.findIndex(function (c) { return !c.ok; })]), n + " : une seule, trois, deux fois la même ou une fausse = pas réussi");
  }
}
/* exemple de la consigne : 45 */
ok(C.decompAnswers(45).join(" ; ") === "40 + 5 ; 10 + 10 + 10 + 10 + 5", "45 = 40 + 5 et 10 + 10 + 10 + 10 + 5");
/* positions variées : sur beaucoup de tirages, chaque case porte une bonne réponse ; dans une série, deux questions de suite n'ont pas les mêmes places */
var seen = [0, 0, 0, 0, 0, 0], pairs = {};
for (var s2 = 1; s2 <= 600; s2++) { var q2 = C.decompQuestion(45, rngOf(s2)); var pp = []; q2.choices.forEach(function (c, i) { if (c.ok) { seen[i]++; pp.push(i); } }); pairs[pp.join("")] = 1; }
ok(seen.every(function (x) { return x > 120; }) && Object.keys(pairs).length === 15, "bonnes réponses dans les six cases, les 15 paires de places apparaissent (" + seen.join(",") + ")");
E.XLEVELS.dizaines.forEach(function (lv) {
  ok(C.decompPool(lv).length === 9 && C.decompPool(lv).every(function (x) { return x >= lv.lo && x <= lv.hi && x % 10 !== 0; }), lv.id + " : neuf nombres, sans la dizaine entière");
  for (var s = 1; s <= 30; s++) {
    var qs = C.build("dizaines", lv, 10, rngOf(s)), pos = qs.map(function (q) { return q.choices.map(function (c) { return c.ok ? 1 : 0; }).join(""); });
    ok(qs.length === 10 && pos.every(function (p, i) { return i === 0 || p !== pos[i - 1]; }) && qs.every(function (q, i) { return i === 0 || q.n !== qs[i - 1].n; }), lv.id + " : 10 questions, places et nombres qui changent");
  }
});
/* domaines sans deux écritures : rien n'est fabriqué */
[{ lo: 11, hi: 16 }, { lo: 17, hi: 20 }, { lo: 0, hi: 10 }, { lo: 20, hi: 20 }, { lo: 30, hi: 30 }].forEach(function (lv) { ok(C.build("dizaines", lv, 10, rngOf(3)).length === 0, "domaine " + lv.lo + "–" + lv.hi + " : aucune question de décomposition"); });
ok(!E.XLEVELS.dizaines.some(function (lv) { return lv.hi < 29; }), "aucune étape de décomposition avant 21");
ok(C.build("zzz", E.XLEVELS.cubes[0], 10).length === 0 && C.build("cubes", null, 10).length === 0, "activité ou étape inconnue : rien");
/* consignes et corrections */
ok(/juste avant 30/.test(C.ask("voisin", { n: 30, dir: -1 })) && /juste après 9 /.test(C.ask("voisin", { n: 9, dir: 1 })) && /qui font 45/.test(C.ask("dizaines", { n: 45 })), "consignes écrites");
ok(C.fix("cubes", { n: 45, bars: true, tens: 4, units: 5 }) === "Il y avait 45 cubes : 4 barres de dix et 5 cubes." && C.fix("cubes", { n: 20, bars: true, tens: 2, units: 0 }) === "Il y avait 20 cubes : 2 barres de dix." && C.fix("cubes", { n: 1, bars: false, tens: 0, units: 1 }) === "Il y avait 1 cube.", "corrections des cubes");

console.log(fails ? fails + " ECHEC(S) sur " + checks : "TOUS LES CONTRÔLES PASSENT (" + checks + ", dont " + all + " questions de décomposition)");
process.exit(fails ? 1 : 0);
