/* Essai du moteur de positionnement (placement.js), sans navigateur : node tools/test_placement_moteur.js */
var P = require("../placement.js"), n = 0;
function ok(c, label) { n++; if (!c) { console.error("ECHEC : " + label); process.exit(1); } }
/* élève simulé : réussit tout échelon < level ; noise = probabilité d'une réponse inversée */
function run(nRungs, from, level, noise, seed, cfg) {
  var s = P.start(Object.assign({ n: nRungs, from: from }, cfg || {})), x = seed || 1, asked = {};
  function rnd() { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; }
  for (var q; (q = P.next(s));) {
    var key = q.rung + ":" + q.k; if (asked[key]) throw new Error("question reposée " + key); asked[key] = 1;
    var good = q.rung < level; if (noise && rnd() < noise) good = !good;
    P.answer(s, good, 8000);
  }
  return { s: s, r: P.result(s) };
}
var sizes = [1, 2, 3, 5, 12, 16, 23, 34, 52, 67], worst = 0;
sizes.forEach(function (N) {
  for (var from = 0; from < N; from += Math.max(1, Math.floor(N / 5))) for (var lv = 0; lv <= N; lv++) {
    var o = run(N, from, lv, 0, 1, { maxQ: 60, maxMs: 900000 });
    ok(o.r.why === "ok" && o.r.sure, "élève régulier : test conclu (" + N + "," + from + "," + lv + ")");
    ok(o.r.start === Math.min(N - 1, lv), "élève régulier : départ exact (" + N + "," + from + "," + lv + ") → " + o.r.start);
    ok(o.r.top === (lv >= N), "tout réussi signalé seulement en haut de l'échelle");
    worst = Math.max(worst, o.r.q);
  }
});
ok(worst <= 18, "au plus 18 questions pour un élève régulier jusqu'à 67 échelons (" + worst + ")");
/* plafonds par défaut */
var o = run(67, 0, 40, 0.5, 7);
ok(o.r.q <= P.MAXQ, "jamais plus de questions que le plafond");
var t = run(52, 10, 30, 0, 1, { maxMs: 30000 });
ok(t.r.why === "temps" && !t.r.sure && t.r.q <= 4, "durée dépassée : test coupé, résultat non fiable");
ok(t.r.start <= 30, "test coupé : départ prudent, jamais au-dessus du vrai niveau");
/* un test coupé ne place jamais plus haut que le plus haut échelon réellement réussi + 1 */
for (var seed = 1; seed <= 300; seed++) {
  var z = run(34, seed % 34, (seed * 7) % 35, 0.25, seed);
  var best = -1; z.s.log.forEach(function (l) { if (l[1]) best = Math.max(best, l[0]); });
  ok(z.r.start <= best + 1, "départ jamais au-dessus d'un échelon où l'élève a répondu juste (+1)");
  ok(z.r.start >= 0 && z.r.start < 34, "départ dans l'échelle");
  if (z.r.why !== "ok") ok(!z.r.sure, "test non conclu = non fiable");
}
/* hésitations : trois échelons tranchés à la 3e question = non fiable */
var s = P.start({ n: 40, from: 20 });
[1, 0, 1, 1, 0, 1, 0, 1, 1].forEach(function (a) { P.answer(s, !!a, 5000); });
ok(s.mix === 3, "trois sondages hésitants comptés");
while (P.next(s)) P.answer(s, false, 5000);
ok(P.result(s).why === "ok" && !P.result(s).sure, "trop d'hésitations : à confirmer par l'enseignant");
/* tout en bas : sûr même avec « je ne sais pas » */
s = P.start({ n: 20, from: 0 }); P.answer(s, false, 3000, true); P.answer(s, false, 3000, true);
ok(s.done && P.result(s).start === 0 && P.result(s).sure && P.result(s).dk === 2, "deux « je ne sais pas » au premier échelon : arrêt immédiat, départ au début");
/* pause et reprise */
s = P.start({ n: 34, from: 12 }); P.answer(s, true, 4000); P.answer(s, true, 4000); P.answer(s, false, 4000);
var copy = P.clean(JSON.parse(JSON.stringify(s)));
ok(copy && JSON.stringify(P.next(copy)) === JSON.stringify(P.next(s)), "reprise : même question qu'avant la pause");
while (P.next(s)) { P.answer(s, P.next(s).rung < 20, 4000); P.answer(copy, P.next(copy).rung < 20, 4000); }
ok(JSON.stringify(P.result(s)) === JSON.stringify(P.result(copy)) && P.result(s).start === 20, "reprise : même résultat");
ok(P.clean({ v: 1, n: 10, cur: 3, lo: 5, hi: 4 }) === null && P.clean(null) === null && P.clean({ v: 2 }) === null, "sauvegarde incohérente refusée");
ok(P.clean({ v: 1, n: 10, cur: 2, lo: 4, hi: 9 }) === null, "question hors de l'intervalle refusée");
/* arrêt demandé */
s = P.start({ n: 30, from: 10 }); P.answer(s, true, 1); P.answer(s, true, 1); P.stop(s);
ok(P.result(s).start === 11 && !P.result(s).sure && P.result(s).why === "stop", "arrêt demandé : départ juste après le dernier échelon réussi, à confirmer");
ok(P.result(P.start({ n: 5 })) === null, "pas de résultat avant la fin");
console.log("OK · moteur de positionnement : " + n + " vérifications");
