/* Tables de multiplication du CE1 : règles du moteur (calcul/engine.js), sans navigateur.
   node tools/test_multiplication_moteur.js */
"use strict";
var E = require("../calcul/engine.js"), fails = 0, checks = 0;
function ok(c, m) { checks++; if (!c) { fails++; console.log("ECHEC : " + m); } }
function txt(q) { return q.text.replace(/ /g, " "); }
var ORDER = [1, 2, 10, 5, 3, 4, 8, 9, 6, 7, 11, 12];

/* 1. Ordre validé, étapes, animaux */
ok(E.MULT.order.join() === ORDER.join(), "ordre validé des tables : " + E.MULT.order);
ok(E.MULT.levels.length === 67, "1 étape pour la table de 1 + 6 par table : " + E.MULT.levels.length);
ok(E.multStepsOf(1).join() === "x1", "table de 1 : une seule étape, très brève");
ok(E.multStepsOf(7).join() === "x7a,x7b,x7c,x7d,x7e,x7r", "table de 7 : " + E.multStepsOf(7));
ok(new Set(E.MULT.levels.map(function (l) { return l.animal.e; })).size === 67, "un animal différent par étape");
ok(E.MULT.levels.every(function (l) { return /^x\d/.test(l.id) && /^[a-z0-9_-]{1,20}$/.test(l.id); }), "identifiants acceptés par le serveur");
ok(E.LEVELS.addition.every(function (l) { return !/^x/.test(l.id); }), "aucune étape d’addition ne commence par x");
ok(E.levelInfo("mult", "x7c").label === "Table de 7 : dans le désordre" && E.levelInfo("mult", "x7c").palier === 2, "libellé et palier");
ok(E.levelInfo("mult", "zz") === null && E.levelInfo("addition", "x7c") === null, "étape inconnue = null ; pas une addition");

/* 2. Rangement côté serveur */
ok(JSON.stringify(E.wire("mult", "x7c")) === '{"activity":"addition","level":"x7c"}', "wire mult");
ok(JSON.stringify(E.wire("addition", "a3")) === '{"activity":"addition","level":"a3"}', "wire addition inchangé");
ok(E.clientKey("addition:x7c") === "mult:x7c" && E.clientKey("addition:a3") === "addition:a3" && E.clientKey("nombres:c100") === "nombres:c100", "clientKey");
ok(E.clientKey("place:lx") === "place:lx", "« Je place » (lx) n’est pas une table");
var cl = E.clientLevels({ "addition:x2a": { ok: 1 }, "addition:a1": { ok: 2 }, "nombres:n10": { ok: 1 } });
ok(cl["mult:x2a"].ok === 1 && cl["addition:a1"].ok === 2 && !cl["addition:x2a"], "clientLevels");

/* 3. Tables choisies par l’enseignant */
ok(E.multTables(null).join() === ORDER.join(), "sans réglage : toutes les tables");
ok(E.multTables({ tables: [10, 2, 5] }).join() === "2,10,5", "tables choisies, toujours dans l’ordre validé");
ok(E.multTables({ tables: [] }).length === 0, "liste vide = aucune table");
ok(E.multLevels({ tables: [1, 2] }).join() === "x1,x2a,x2b,x2c,x2d,x2e,x2r", "étapes des tables choisies");

/* 4. Programme du CE1 : nombres et tables en alternance ; numération inchangée */
var all = E.ce1Steps(null), nums = all.filter(function (s) { return s.act === "nombres"; }).map(function (s) { return s.id; });
ok(nums.join() === E.ce1Levels(null).join(), "les étapes de nombres du CE1 sont inchangées");
ok(all.slice(0, 5).map(function (s) { return s.act + ":" + s.id; }).join() === "nombres:n10,nombres:c100,mult:x1,nombres:c1,mult:x2a", "début du programme : " + all.slice(0, 5).map(function (s) { return s.id; }));
ok(all.length === 13 + 67, "13 étapes de nombres + 67 de tables");
ok(all.every(function (s, i) { return !i || s.band >= all[i - 1].band; }), "bandes croissantes");
ok(E.ce1Steps({ mult: { tables: [] } }).length === 13, "aucune table cochée : seulement les nombres");
ok(E.ce1Steps({ nombres: ["c100"], mult: { tables: [2, 5] } }).map(function (s) { return s.id; }).join() === "n10,c100,x2a,x2b,x2c,x2d,x2e,x2r,x5a,x5b,x5c,x5d,x5e,x5r", "peu d’étapes de nombres : les tables restantes suivent");
ok(E.ce1Steps(["c100"]).length === 80, "ancien appel avec une liste : ignoré sans erreur");
/* sans parcours réglé : le programme ; avec un parcours : la multiplication seulement si son bloc est allumé */
var native = E.ce1Steps(null);
ok(E.gradeSteps("ce1", {}, null, null, native).length === 80, "CE1 sans parcours : tout le programme");
var pNum = E.pathClean(["nombres"]), pBoth = E.pathClean(["mult", "nombres"]), pOld = E.pathClean(["nombres", "addition"]);
ok(pBoth.join() === "nombres,mult", "« Écouter » reste en premier dans un parcours");
ok(E.gradeSteps("ce1", {}, pNum, null, native).every(function (s) { return s.act === "nombres"; }) && E.gradeSteps("ce1", {}, pNum, null, native).length === 13, "parcours « Écouter » seul : pas de tables");
ok(E.gradeSteps("ce1", {}, pBoth, null, native).length === 80, "parcours Écouter + Multiplication");
ok(!E.gradeSteps("ce1", {}, pOld, null, native).some(function (s) { return s.act === "mult"; }), "ancien parcours sans le bloc : aucune table ajoutée");
ok(E.gradeSteps("ce1", {}, E.pathClean(["mult"]), null, native).length === 67, "parcours Multiplication seule");
/* CP et GS : rien ne change */
ok(!E.gradeSteps("cp", {}, null, null, []).some(function (s) { return s.act === "mult"; }), "CP : aucune table dans la mission habituelle");
ok(!E.gradeSteps("cp", {}, E.pathClean(["nombres", "mult", "addition"]), null, []).some(function (s) { return s.act === "mult"; }), "CP : un bloc Multiplication dans le parcours est sans effet");
ok(E.mission({}, {}, E.pathClean(["nombres", "mult"])).next.id === "n0", "CP : la mission démarre comme avant");

/* 5. Mission : dans l’ordre, la révision n’est jamais bloquante */
var DAY = 86400000, now = Date.UTC(2026, 11, 15, 10, 0, 0);
function ts(ms) { return new Date(ms).toISOString().slice(0, 19) + "+00"; }
ok(E.stamp("2026-12-15T10:00:00+00") === now && E.stamp("2026-12-15T12:00:00+02") === now && E.stamp("2026-12-15T10:00:00Z") === now && isNaN(E.stamp("hier")), "heure du serveur lue");
function prog(ids, extra) { var p = {}; ids.forEach(function (id) { p[(/^x/.test(id) ? "mult:" : "nombres:") + id] = { ok: 1, r: 1, last: ts(now - 10 * DAY) }; }); Object.keys(extra || {}).forEach(function (k) { p[k] = extra[k]; }); return p; }
var m0 = E.gradeMission("ce1", {}, {}, null, null, native, null, now);
ok(m0.next.id === "n10", "CE1 : d’abord la révision des nombres");
var m1 = E.gradeMission("ce1", {}, prog(["n10", "c100"]), null, null, native, null, now);
ok(m1.next.act === "mult" && m1.next.id === "x1", "après les centaines : multiplier par 1");
var done2 = ["n10", "c100", "x1", "c1", "x2a", "x2b", "x2c", "x2d"];
var m2 = E.gradeMission("ce1", {}, prog(done2, { "mult:x2e": { ok: 1, r: 1, last: ts(now - 1 * DAY) } }), null, null, native, null, now);
ok(m2.next.id === "c2", "révision de la table de 2 pas encore proposée (1 jour) : la mission continue (" + m2.next.id + ")");
ok(!m2.replay.some(function (s) { return s.id === "x2r"; }), "révision pas encore ouverte : ni à faire ni à rejouer");
var m3 = E.gradeMission("ce1", {}, prog(done2, { "mult:x2e": { ok: 1, r: 1, last: ts(now - 3 * DAY) } }), null, null, native, null, now);
ok(m3.next.id === "x2r", "3 jours après : « Je révise » passe en tête (" + m3.next.id + ")");
var m4 = E.gradeMission("ce1", {}, prog(done2, { "mult:x2e": { ok: 1, r: 1, last: ts(now - 3 * DAY) }, "mult:x2r": { ok: 0, r: 1, last: ts(now) } }), null, null, native, null, now);
ok(m4.next.id === "c2" && m4.replay.some(function (s) { return s.id === "x2r"; }), "révision jouée une fois, même ratée : elle ne retient pas l’élève et reste rejouable");
ok(E.multStepState({ "mult:x2e": { ok: 1, last: "?" } }, "x2r", now) === "due" && E.multStepState({}, "x2r", now) === "wait" && E.multStepState({}, "x2c", now) === "", "états de la révision");
ok(E.stepDone({ "mult:x2r": { ok: 0, r: 2 } }, "mult", "x2r") && !E.stepDone({ "mult:x2c": { ok: 0, r: 2 } }, "mult", "x2c") && E.stepDone({ "nombres:c1": { ok: 1 } }, "nombres", "c1"), "stepDone");

/* 6. Séries : 6 questions comptées, 2 rappels au plus, quatre paliers */
var R = E.seeded(11);
var u = E.multRound("x1", null, R, null);
ok(u.length === 6 && u.every(function (q) { return q.type === "prod" && (q.a === 1 || q.b === 1) && !q.bonus; }), "table de 1 : 6 questions avec × 1");
ok(u.some(function (q) { return q.a === 1; }) && u.some(function (q) { return q.b === 1; }), "table de 1 : les deux sens (1 × n et n × 1)");
var a = E.multRound("x7a", null, R, null), b = E.multRound("x7b", null, R, null);
ok(a.map(txt).join(";") === "7 × 1 = …;7 × 2 = …;7 × 3 = …;7 × 4 = …;7 × 5 = …;7 × 6 = …", "palier 1 : dans l’ordre, première moitié : " + a.map(txt));
ok(b.map(function (q) { return q.b; }).join() === "7,8,9,10,11,12", "palier 1 : seconde moitié, dans l’ordre");
for (var s = 0; s < 300; s++) {
  var rng = E.seeded(s * 7 + 1), T = ORDER[1 + s % 11];
  ["c", "d", "e", "r"].forEach(function (part) {
    var qs = E.multRound("x" + T + part, null, rng, null), base = qs.filter(function (q) { return !q.bonus; }), bonus = qs.filter(function (q) { return q.bonus; });
    ok(base.length === (part === "r" ? 8 : 6), "x" + T + part + " : questions comptées " + base.length);
    ok(bonus.length <= 2 && qs.length >= 6 && qs.length <= 8, "x" + T + part + " : 6 à 8 questions, 2 rappels au plus (" + qs.length + ")");
    ok(qs.slice(base.length).every(function (q) { return q.bonus; }), "rappels à la fin");
    qs.forEach(function (q) {
      ok(q.a >= 1 && q.a <= 12 && q.b >= 1 && q.b <= 12 && q.p === q.a * q.b, "facteurs de 1 à 12 : " + txt(q));
      if (q.type === "prod") { ok(q.choices.length === 4 && new Set(q.choices).size === 4 && q.choices.indexOf(q.p) >= 0 && q.choices.every(function (c) { return c > 0; }), "propositions de " + txt(q) + " : " + q.choices); }
      if (q.type === "hole") ok(q.answer === (q.miss === "a" ? q.a : q.b) && txt(q).indexOf("…") >= 0, "nombre qui manque : " + txt(q));
      if (part !== "r" && !q.bonus) ok(q.a === T || q.b === T, "pendant une table, un des deux nombres est celui de la table : " + txt(q));
      if (part === "d" && !q.bonus) ok(q.type === "hole" && (q.miss === "a" ? q.b : q.a) === T, "palier 3 : c’est l’autre nombre qui manque : " + txt(q));
      if (part === "e" && !q.bonus) ok(q.type === "pair" && q.table === T && /L’un des deux est/.test(q.ask), "palier 4 : consigne sans ambiguïté");
      if (part === "c") ok(q.type === "prod", "palier 2 : des produits");
      ok(typeof q.say === "string" && q.say.length > 3 && typeof q.ask === "string", "consigne dite et écrite");
    });
    ok(new Set(base.map(function (q) { return E.multKey(q.a, q.b); })).size === base.length, "x" + T + part + " : pas deux fois le même fait");
    if (part === "r") { var prods = qs.filter(function (q) { return q.type === "pair"; }).map(function (q) { return q.p; }); ok(new Set(prods).size === prods.length, "révision : jamais deux fois le même produit à décomposer"); }
  });
}
/* palier 3 : le nombre manque d’un côté puis de l’autre */
var sides = {}; for (s = 0; s < 40; s++) E.multRound("x4d", null, E.seeded(s), null).forEach(function (q) { if (!q.bonus && q.a !== q.b) sides[q.miss] = 1; });
ok(sides.a && sides.b, "palier 3 : le nombre manque à gauche et à droite");
/* palier 2 : les deux sens sont montrés */
var or = {}; for (s = 0; s < 40; s++) E.multRound("x4c", null, E.seeded(s), null).forEach(function (q) { if (!q.bonus && q.a !== q.b) or[q.a === 4 ? "t" : "k"] = 1; });
ok(or.t && or.k, "palier 2 : 4 × n et n × 4");
/* paroles */
ok(E.multRound("x1", null, E.seeded(1), null).some(function (q) { return /^une fois /.test(q.say); }), "« une fois sept », pas « un fois »");
/* les deux nombres : commutatif, carrés, paire juste d’une autre table */
var q12 = { type: "pair", p: 12, table: 4 }, q16 = { type: "pair", p: 16, table: 4 }, qm = { type: "pair", p: 12, table: 0 };
ok(E.multCheck(q12, 3, 4).ok && E.multCheck(q12, 4, 3).ok, "4 × 3 et 3 × 4 acceptés");
ok(E.multCheck(q16, 4, 4).ok, "carré accepté");
ok(!E.multCheck(q12, 2, 6).ok && E.multCheck(q12, 2, 6).off, "2 × 6 = 12 pendant la table de 4 : ni juste ni faux");
ok(!E.multCheck(q12, 2, 5).ok && !E.multCheck(q12, 2, 5).off && !E.multCheck(q12, 1, 13).off && !E.multCheck(q12, 0, 0).ok, "faux ou hors bornes");
ok(E.multCheck(qm, 2, 6).ok && E.multCheck(qm, 12, 1).ok && E.multCheck(qm, 4, 3).ok, "révision mélangée : toute paire juste de 1 à 12, dans les deux sens");

/* 7. Maîtrise : deux réponses justes sans aide dans deux séries distinctes, les deux sens pour les cases miroir */
var mem = null, r1;
r1 = E.multApply(mem, "s1", [{ a: 3, b: 4, ok: true }], 100); mem = r1.mem;
ok(!E.multInfo(mem, 3, 4).mastered && E.multInfo(mem, 3, 4).seen && r1.fresh.length === 0, "une série : déjà vu, pas maîtrisé");
ok(E.multState(mem, 3, 4) === "review" && E.multState(mem, 5, 5) === "none", "états enseignant : à revoir / pas travaillé");
r1 = E.multApply(mem, "s2", [{ a: 3, b: 4, ok: true }], 101); mem = r1.mem;
ok(!E.multInfo(mem, 3, 4).mastered, "deux séries dans le même sens : pas encore (il manque 4 × 3)");
r1 = E.multApply(mem, "s3", [{ a: 4, b: 3, ok: true }], 102); mem = r1.mem;
ok(E.multInfo(mem, 3, 4).mastered && E.multInfo(mem, 4, 3).mastered && r1.fresh.join() === "3x4", "les deux sens réussis : la paire est maîtrisée, les deux cases miroir ensemble");
ok(E.multState(mem, 4, 3) === "ok", "état enseignant : maîtrisé");
/* même série : deux bonnes réponses au même fait ne font qu’une série */
var m = E.multApply(null, "a", [{ a: 3, b: 4, ok: true }, { a: 4, b: 3, ok: true }, { a: 3, b: 4, ok: true }], 1).mem;
ok(!E.multInfo(m, 3, 4).mastered && E.multInfo(m, 3, 4).n === 1 && E.multInfo(m, 3, 4).o === 3, "répétition dans la même série : une seule série comptée");
m = E.multApply(m, "b", [{ a: 3, b: 4, ok: true }], 2).mem;
ok(E.multInfo(m, 3, 4).mastered, "seconde série distincte : maîtrisé");
/* carré */
m = E.multApply(null, "a", [{ a: 5, b: 5, ok: true }], 1).mem; ok(!E.multInfo(m, 5, 5).mastered, "carré : une série ne suffit pas");
m = E.multApply(m, "b", [{ a: 5, b: 5, ok: true }], 2).mem; ok(E.multInfo(m, 5, 5).mastered, "carré : deux séries, un seul sens");
/* aide : ne compte pas pour la maîtrise, n’est pas une erreur */
m = E.multApply(null, "a", [{ a: 6, b: 7, ok: true, aid: true }], 1).mem; m = E.multApply(m, "b", [{ a: 7, b: 6, ok: true, aid: true }], 2).mem;
ok(E.multInfo(m, 6, 7).n === 0 && !E.multInfo(m, 6, 7).mastered && !E.multInfo(m, 6, 7).fragile && E.multInfo(m, 6, 7).seen, "avec « Je m’aide » : vu, jamais dévoilé");
/* erreur : fragile ; un fait maîtrisé qui redevient fragile reste dévoilé */
m = E.multApply(mem, "s4", [{ a: 3, b: 4, ok: false }], 103).mem;
ok(E.multInfo(m, 3, 4).mastered && E.multInfo(m, 3, 4).fragile && E.multState(m, 3, 4) === "review", "erreur après la maîtrise : à revoir pour l’enseignant, toujours dévoilé pour l’élève");
ok(E.multStats(m).cells === 2 && E.multStats(m).review === 2, "cases dévoilées inchangées");
m = E.multApply(m, "s5", [{ a: 3, b: 4, ok: true }], 104).mem;
ok(!E.multInfo(m, 3, 4).fragile && E.multState(m, 3, 4) === "ok", "réussi de nouveau : plus fragile");
/* idempotence : la même série ne compte qu’une fois */
var d1 = E.multApply(mem, "s3", [{ a: 3, b: 4, ok: true }, { a: 9, b: 9, ok: true }], 110);
ok(d1.dup && JSON.stringify(d1.mem) === JSON.stringify(E.multClean(mem)), "série déjà comptée : rien ne change");
/* réponses invalides ignorées, mémoire nettoyée */
ok(Object.keys(E.multApply(null, "z", [{ a: 0, b: 4, ok: true }, { a: 13, b: 2, ok: true }, null, { a: "x" }], 1).mem.f).length === 0, "facteurs hors 1–12 ignorés");
var dirty = E.multClean({ f: { "3x4": [5, 3, 0, 9, 1, 50], "4x3": [9, 3, 0, 1, 0, 1], "0x1": [1], "3x13": [1, 1, 0, 1, 0, 1], bad: 3, "2x2": [3, 3, 1, 2, 0, 9] }, sc: 99, done: [1, "a"], gd: "x" });
ok(Object.keys(dirty.f).join() === "3x4,2x2" && dirty.f["2x2"][1] === 1 && dirty.sc === null && dirty.done.join() === "a" && dirty.gd === 0 && dirty.c === 0, "mémoire nettoyée : " + JSON.stringify(dirty));
ok(JSON.stringify(E.multClean(null)) === '{"v":1,"f":{},"sc":null,"done":[],"gd":0,"c":0}' && JSON.stringify(E.multClean([1])) === JSON.stringify(E.multClean("x")), "mémoire vide");
ok(E.multClean({ c: -5 }).c === 0 && E.multClean({ c: 3.7 }).c === 3 && E.multClean({ c: "12" }).c === 0 && E.multClean({ c: 2e12 }).c === 1e9 && E.multClean({ c: NaN }).c === 0, "compteur des séries nettoyé");
/* fusion : rien n’est jamais perdu */
var mg = E.multMerge({ f: { "3x4": [2, 1, 0, 3, 0, 10] }, sc: 4, done: ["a"] }, { f: { "3x4": [1, 2, 1, 2, 1, 12], "2x2": [1, 1, 0, 1, 0, 3] }, sc: 9, done: ["b"], gd: 5 });
ok(mg.f["3x4"].join() === "2,3,1,3,1,12" && mg.f["2x2"] && mg.sc === 4 && mg.done.join() === "a,b" && mg.gd === 5, "fusion : " + JSON.stringify(mg));
ok(E.multMerge({ c: 7 }, { c: 3 }).c === 7 && E.multMerge({ c: 2 }, { c: 9 }).c === 9, "fusion : le compteur des séries ne recule jamais");
/* priorité aux faits fragiles et nouveaux dans les séries, rappels des fragiles */
var memF = E.multApply(null, "a", [{ a: 7, b: 8, ok: false }, { a: 3, b: 9, ok: false }, { a: 7, b: 2, ok: true }], 1).mem, hit = 0, rec = 0;
for (s = 0; s < 60; s++) {
  var qs7 = E.multRound("x7c", memF, E.seeded(s), null);
  if (qs7.some(function (q) { return !q.bonus && E.multKey(q.a, q.b) === "7x8"; })) hit++;
  if (qs7.some(function (q) { return q.bonus && E.multKey(q.a, q.b) === "3x9"; })) rec++;
}
ok(hit === 60, "le fait fragile de la table est toujours redemandé (" + hit + "/60)");
ok(rec === 60, "le fait fragile d’une autre table revient en rappel (" + rec + "/60)");
var qd = E.multRound("x7d", memF, E.seeded(5), null).filter(function (q) { return q.bonus; });
ok(qd.length === 1 && qd[0].type === "hole" && E.multKey(qd[0].a, qd[0].b) === "3x9", "paliers 3 et 4 : rappel seulement s’il y a un fait fragile");
ok(E.multRound("x7d", null, E.seeded(5), null).every(function (q) { return !q.bonus; }), "sans fait fragile : 6 questions, pas de rappel");
/* sens montré : celui qui manque */
var mo = E.multApply(null, "a", [{ a: 7, b: 3, ok: true }], 1).mem, seenSide = {};
for (s = 0; s < 30; s++) E.multRound("x7c", mo, E.seeded(s), null).forEach(function (q) { if (E.multKey(q.a, q.b) === "3x7") seenSide[q.a + "x" + q.b] = 1; });
ok(Object.keys(seenSide).join() === "3x7", "7 × 3 déjà réussi : c’est 3 × 7 qui est montré (" + Object.keys(seenSide) + ")");
/* parcours complet simulé : toutes les réponses justes → la table de 2 se dévoile, puis tout le puzzle */
var memAll = null, n = 0;
E.MULT.levels.forEach(function (lv) {
  var qs = E.multRound(lv.id, memAll, E.seeded(++n), null);
  memAll = E.multApply(memAll, "r" + n, qs.map(function (q) { return { a: q.a, b: q.b, ok: true }; }), n).mem;
  if (lv.id === "x2e") ok(E.multStats(memAll).cells >= 20, "après la table de 2 sans erreur : sa ligne et sa colonne sont presque dévoilées (" + E.multStats(memAll).cells + " cases)");
});
var st = E.multStats(memAll);
ok(st.pairs >= 70, "programme entier sans erreur : presque toutes les paires maîtrisées (" + st.pairs + "/78)");
ok(JSON.stringify({ mult: memAll }).length < 4000, "mémoire légère (" + JSON.stringify({ mult: memAll }).length + " octets)");

/* 8. Scènes du puzzle */
var order = E.multSceneOrder(E.seeded(4));
ok(order.length === 15 && new Set(order).size === 15, "ordre des 15 scènes d’une classe, sans doublon");
var taken = []; for (s = 0; s < 15; s++) taken.push(E.multSceneNext(order, taken));
ok(taken.join() === order.join(), "15 élèves : 15 scènes différentes, dans l’ordre de la classe");
var n16 = E.multSceneNext(order, taken); ok(n16 === order[0], "16e élève : on réutilise, en repartant du début");
ok(E.multSceneNext(order, [order[0], order[2]]) === order[1], "scènes déjà prises par des élèves : sautées");
ok(E.multSceneNext(null, []) === 0 && E.multSceneNext([3, 99, "x"], []) === 3, "ordre abîmé : complété");
ok(E.multSceneOf({ sc: 7 }, 3, "abc") === 7 && E.multSceneOf({ sc: null }, 3, "abc") === 3, "scène déjà choisie > scène réservée");
var fb = E.multSceneOf(null, null, "élève-1"); ok(fb >= 0 && fb < 15 && fb === E.multSceneOf(null, undefined, "élève-1"), "sans réservation : scène stable tirée de l’identifiant");

/* 9. Exercice donné */
ok(E.multGiven({ s1: { id: "x7c", ts: 50 } }, "s1", { gd: 0 }).done === false && E.multGiven({ s1: { id: "x7c", ts: 50 } }, "s1", { gd: 50 }).done === true, "exercice donné : fait quand la mémoire le dit");
ok(E.multGiven({ s1: { id: "a3", ts: 50 } }, "s1", null) === null && E.multGiven(null, "s1", null) === null && E.multGiven({ s1: { id: "x7c" } }, "s1", null) === null, "exercice donné invalide ignoré");

/* 10. Séries déjà comptées : les 100 dernières (16 premiers caractères de l'identifiant) ; la tablette n'en garde que 20 au plus, 30 jours au plus */
function rid(i) { return ("0000000" + i).slice(-8) + "-e29b-41d4-a716-446655440000"; }   /* comme crypto.randomUUID() */
var memW = null, i;
for (i = 0; i < 101; i++) memW = E.multApply(memW, rid(i), [{ a: 2, b: 3, ok: true }], 200 + i).mem;
ok(memW.done.length === 100 && memW.done.every(function (x) { return x.length === 16; }), "journal : 100 séries, identifiants courts (" + memW.done.length + ")");
ok(memW.f["2x3"][3] === 101, "101 séries différentes : 101 comptées (fois demandé)");
var dupW = E.multApply(memW, rid(1), [{ a: 2, b: 3, ok: true }], 400);
ok(dupW.dup && dupW.mem.f["2x3"][3] === 101, "série renvoyée parmi les 100 dernières : pas comptée deux fois");
ok(!E.multApply(memW, rid(0), [{ a: 2, b: 3, ok: true }], 400).dup, "série sortie du journal (la plus ancienne) : n'est plus reconnue");
/* la file de la tablette (20 séries) renvoyée après 80 autres séries venues d'une autre tablette : rien n'est compté deux fois */
var memQ = null, queue = [];
for (i = 0; i < 20; i++) { queue.push(rid(1000 + i)); memQ = E.multApply(memQ, rid(1000 + i), [{ a: 4, b: 5, ok: true }], 300).mem; }
for (i = 0; i < 80; i++) memQ = E.multApply(memQ, rid(2000 + i), [{ a: 6, b: 7, ok: true }], 301).mem;
var before = memQ.f["4x5"][0];
queue.forEach(function (id) { memQ = E.multApply(memQ, id, [{ a: 4, b: 5, ok: true }], 302).mem; });
ok(before === 20 && memQ.f["4x5"][0] === 20, "20 séries de la file renvoyées après 80 autres : aucune comptée deux fois (" + memQ.f["4x5"][0] + ")");
/* anciens identifiants entiers (36 caractères) : reconnus par leurs 16 premiers caractères */
var legacy = E.multClean({ f: { "2x2": [1, 1, 0, 1, 0, 5] }, done: [rid(7), rid(7), "x".repeat(41), 3] });
ok(legacy.done.length === 1 && legacy.done[0] === rid(7).slice(0, 16) && E.multApply(legacy, rid(7), [{ a: 2, b: 2, ok: true }], 9).dup, "ancien identifiant entier : raccourci, doublons et intrus retirés, série reconnue");
var mgW = E.multMerge(memW, { done: [rid(5000)] });
ok(mgW.done.length === 100 && mgW.done[99] === rid(5000).slice(0, 16), "fusion : le journal reste à 100 séries");
/* compteur des séries comptées (c) : +1 par série comptée, rien pour une série reconnue */
ok(memW.c === 101 && dupW.mem.c === 101, "compteur : 101 séries comptées, la série reconnue ne compte pas (" + memW.c + ")");
ok(E.multApply(null, "", [{ a: 2, b: 3, ok: true }], 1).mem.c === 1, "série sans identifiant : comptée une fois");
/* série de la file portant le compteur lu avant elle (seen) */
var oldW = E.multApply(memW, rid(6000), [{ a: 2, b: 3, ok: true }], 400, 1);
ok(oldW.dup && oldW.old && JSON.stringify(oldW.mem) === JSON.stringify(E.multClean(memW)), "100 séries comptées depuis la série : plus appliquée, mémoire inchangée");
var okW = E.multApply(memW, rid(6001), [{ a: 2, b: 3, ok: true }], 400, 2);
ok(!okW.dup && okW.mem.c === 102 && okW.mem.f["2x3"][3] === 102, "99 séries comptées depuis : appliquée (elle serait encore dans le journal si elle avait été comptée)");
ok(!E.multApply(memW, rid(6002), [{ a: 2, b: 3, ok: true }], 400, 500).dup, "compteur lu plus grand que celui de la mémoire (mémoire remise à zéro) : appliquée");
ok(E.multApply(memW, rid(6002), [{ a: 2, b: 3, ok: true }], 400, -3).old && !E.multApply(memW, rid(6002), [{ a: 2, b: 3, ok: true }], 400).dup, "compteur négatif = 0 (prudence) ; sans compteur : seul le journal décide");
/* le cas de la relecture : une série comptée par le serveur dont la réponse s'est perdue, renvoyée après 100 autres séries (autre tablette) */
var memR = E.multApply(null, rid(10), [{ a: 8, b: 9, ok: true }], 300).mem, seenR = 0;   /* la tablette A avait lu c = 0 avant de jouer la série */
memR = E.multApply(memR, rid(77), [{ a: 8, b: 9, ok: true }], 300, seenR).mem;   /* série X : comptée, réponse perdue */
for (i = 0; i < 100; i++) memR = E.multApply(memR, rid(3000 + i), [{ a: 2, b: 5, ok: true }], 305).mem;   /* tablette B */
var nR = memR.f["8x9"][0], againR = E.multApply(memR, rid(77), [{ a: 8, b: 9, ok: true }], 300, seenR);
ok(memR.done.indexOf(rid(77).slice(0, 16)) < 0 && againR.dup && againR.old && againR.mem.f["8x9"][0] === nR, "série X sortie du journal puis renvoyée : reconnue par le compteur, pas comptée deux fois");
/* série en retard jamais comptée, dans la fenêtre : appliquée sans faire reculer le jour ni la fragilité */
var memL = E.multApply(null, rid(20), [{ a: 3, b: 4, ok: true }], 110).mem, seenL = memL.c;
memL = E.multApply(memL, rid(21), [{ a: 3, b: 4, ok: true }], 112).mem;   /* série du jour 112, autre tablette */
var lateL = E.multApply(memL, rid(22), [{ a: 3, b: 4, ok: false }, { a: 6, b: 6, ok: true }], 111, seenL);   /* série du jour 111, restée sur la tablette */
ok(!lateL.dup && lateL.mem.f["3x4"][3] === 3 && lateL.mem.f["3x4"][4] === 1 && lateL.mem.f["3x4"][2] === 0 && lateL.mem.f["3x4"][5] === 112, "série en retard : comptée (demandé 3, 1 erreur) sans rendre fragile un fait réussi après, jour gardé (" + lateL.mem.f["3x4"] + ")");
ok(lateL.mem.f["6x6"][5] === 111 && lateL.mem.f["6x6"][0] === 1, "série en retard : un fait jamais vu prend son jour");
var sameL = E.multApply(memL, rid(23), [{ a: 3, b: 4, ok: false }], 112, seenL).mem;
ok(sameL.f["3x4"][2] === 1, "même jour : l'erreur rend le fait fragile");

/* 11. Bloc des tables dans le parcours d'un élève de CP : ignoré (la mission du CP ne change pas, ordre compris) */
var PW = { classes: { c: { steps: ["nombres", "addition", "soustraction", "mult"] }, d: { steps: ["nombres", "addition", "mult", "soustraction", "echecs"], chess: ["tour", "roi"], chessV: 2 }, t: { steps: ["mult"] } }, students: {} };
ok(E.pathFor(PW, "k", "c", false, "cp") === null, "CP : parcours habituel + tables = parcours habituel");
ok(E.pathFor(PW, "k", "c", false) === null, "CP (aperçu de l'éditeur, sans niveau) : idem");
ok(E.pathFor(PW, "k", "c", true, "ce1").join() === "nombres,addition,soustraction,mult", "CE1 : le bloc des tables reste");
var pd = E.pathFor(PW, "k", "d", false, "cp");
ok(pd && pd.join() === "nombres,addition,soustraction,echecs" && pd.chess.join() === "tour,roi", "CP : bloc retiré, ordre et échecs gardés (" + (pd && pd.join()) + ")");
ok(E.pathFor(PW, "k", "t", false, "cp") === null, "CP : parcours « tables seules » = mission habituelle");
function seqOf(path) { var res = {}, out = [], nx; for (var k = 0; k < 500; k++) { nx = E.mission({}, res, path).next; if (!nx) break; out.push(nx.act + ":" + nx.id); res[nx.act + ":" + nx.id] = { ok: 1, r: 1 }; } return out; }
var sq0 = seqOf(null), sq1 = seqOf(E.pathFor(PW, "k", "c", false, "cp"));
ok(sq0.length > 20 && sq1.join() === sq0.join(), "CP : même suite d'étapes qu'avec le parcours habituel (" + sq0.length + " étapes)");
ok(sq0.every(function (k) { return k.indexOf("mult:") !== 0; }), "CP : aucune table dans la mission");
/* GS : même règle (relecture) ; un parcours qui n'avait que les tables redevient le programme habituel de la GS, au lieu d'un parcours vide */
var PG = { classes: { c: { steps: ["nombres", "addition", "mult", "soustraction"] } }, students: { g: { steps: ["mult"] }, h: { steps: ["nombres", "mult", "echecs"], chess: ["tour"], chessV: 2 } } };
ok(E.pathFor(PG, "g", "c", true, "gs") === null, "GS : parcours « tables seules » = programme habituel de la GS");
var pg = E.pathFor(PG, "k", "c", true, "gs");
ok(pg && pg.join() === "nombres,addition,soustraction", "GS : bloc des tables retiré du parcours de la classe, le reste gardé (" + (pg && pg.join()) + ")");
var ph = E.pathFor(PG, "h", "c", true, "gs");
ok(ph && ph.join() === "nombres,echecs" && ph.chess.join() === "tour", "GS : échecs et leur ordre gardés (" + (ph && ph.join()) + ")");
ok(E.pathFor(PG, "g", "c", true, "ce1").join() === "mult", "CE1 : un parcours « tables seules » reste tel quel");
ok(E.pathFor(PG, "g", "c", true) .join() === "mult", "sans niveau, aperçu GS ou CE1 (keepExplicitDefault) : le bloc reste ; l'éditeur le retire lui-même pour la GS");

console.log(fails ? fails + " ECHEC(S) sur " + checks : "TOUS LES CONTRÔLES PASSENT (" + checks + ")");
process.exit(fails ? 1 : 0);
