/* Essai du moteur des faits numériques (calcul/faits.js) et du mode « familles » du positionnement (placement.js), sans navigateur.
   node tools/test_faits_moteur.js */
var path = require("path"), F = require(path.join(__dirname, "..", "calcul", "faits.js")), P = require(path.join(__dirname, "..", "placement.js"));
var fails = 0, part = "";
function ok(c, m) { if (!c) { fails++; console.log("  ÉCHEC [" + part + "] " + m); } }
function eq(a, b, m) { ok(JSON.stringify(a) === JSON.stringify(b), m + " : " + JSON.stringify(a) + " ≠ " + JSON.stringify(b)); }
function rng(seed) { var s = seed; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
var NOW = Date.UTC(2026, 11, 27, 9, 0, 0), DAY = 86400000;

part = "1 référentiel";
(function () {
  eq(F.LEVELS, ["cp", "ce1", "ce2", "cm1", "cm2", "6e"], "niveaux");
  eq(F.ENGINE, ["c10", "dbl", "moi"], "trois familles avec moteur");
  /* listes du cahier, par palier */
  eq(F.DBL.cp, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 30, 40, 50], "doubles CP");
  eq(F.DBL.ce1.slice(15), [20, 25, 30, 35, 40, 45, 50, 100, 150, 200, 250, 300, 500], "doubles CE1, grands nombres");
  eq(F.DBL.ce2.slice(20), [25, 30, 35, 40, 45, 50, 60, 75, 100, 150, 200, 250, 300, 400, 500, 600], "doubles CE2, grands nombres");
  eq(F.MOI.cp, [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 40, 60, 80, 100], "moitiés CP");
  eq(F.MOI.ce1.slice(15), [40, 50, 60, 70, 80, 90, 100, 200, 300, 400, 500, 600, 1000], "moitiés CE1, grands nombres");
  eq(F.MOI.ce2.slice(20), [50, 60, 70, 80, 90, 100, 120, 150, 200, 300, 400, 500, 600, 800, 1000, 1200], "moitiés CE2, grands nombres");
  /* aucun fait compté deux fois : chaque fait n’appartient qu’à une unité, et les unités d’une famille recouvrent exactement la liste du palier */
  var seen = {};
  F.UNITS.forEach(function (u) { u.facts.forEach(function (f) { ok(!seen[f], "fait en double : " + f); seen[f] = u.id; ok(F.unitOf(f) === u.id, "unité du fait " + f); }); ok(/^f[cdm][1-3]$/.test(u.id), "identifiant rangé sous l’addition : " + u.id); });
  function cumul(fam, lv) { var o = []; F.UNITS.forEach(function (u) { if (u.fam === fam && F.rank(u.lv) <= F.rank(lv)) o = o.concat(u.facts.map(function (f) { return Number(f.split(":")[1]); })); }); return o.sort(function (a, b) { return a - b; }); }
  ["cp", "ce1", "ce2"].forEach(function (lv) { eq(cumul("dbl", lv), F.DBL[lv].slice().sort(function (a, b) { return a - b; }), "doubles cumulés " + lv); eq(cumul("moi", lv), F.MOI[lv].slice().sort(function (a, b) { return a - b; }), "moitiés cumulées " + lv); });
  eq(F.UNIT.fc1.facts, ["c:0", "c:1", "c:2", "c:3", "c:4", "c:5"], "compléments : six paires, 3 et 7 = 7 et 3");
  /* exactitude de chaque fait et de chaque question */
  Object.keys(seen).forEach(function (f) {
    var x = F.fact(f), r = rng(7 + f.length), q, i;
    if (x.fam === "c10") ok(x.a + x.b === 10, f); else if (x.fam === "dbl") ok(x.b === 2 * x.a, f); else ok(x.b * 2 === x.a && x.a % 2 === 0, f);
    for (i = 0; i < 6; i++) {
      q = F.question(f, r);
      ok(q.choices.length === 4 && q.choices.indexOf(q.ans) >= 0, "quatre bulles dont la bonne : " + f);
      ok(q.choices.filter(function (c, k, a) { return a.indexOf(c) === k; }).length === 4, "bulles toutes différentes : " + f + " " + q.choices);
      ok(q.choices.every(function (c) { return c >= 0 && c === Math.round(c); }), "bulles entières et positives : " + f);
      if (x.fam === "c10") ok(q.show + q.ans === 10, "complément juste " + f); else if (x.fam === "dbl") ok(q.ans === q.show * 2, "double juste " + f); else ok(q.ans * 2 === q.show, "moitié juste " + f);
    }
  });
  /* les tables ne sont pas recopiées : la famille renvoie à l’activité existante ; les autres familles sont représentées sans moteur */
  ok(F.FAM.mul.status === "existant" && F.FAM.mul.ref === "cal.mult" && !F.FAM.mul.engine, "tables = activité existante");
  ok(!F.UNITS.some(function (u) { return u.fam === "mul"; }), "aucune unité de multiplication");
  ["add", "m25", "d60", "frac", "dec", "equ", "imp", "pct"].forEach(function (f) { ok(F.FAM[f].status === "venir" && !F.FAM[f].engine, "famille représentée : " + f); });
  eq([F.FAM.frac.from, F.FAM.equ.from, F.FAM.pct.from, F.FAM.mul.from], ["cm1", "cm2", "6e", "ce1"], "paliers d’arrivée ; pas de multiplication au CP");
  eq([F.repere("c10", "cp"), F.repere("c10", "ce1"), F.repere("c10", "ce2"), F.repere("dbl", "cp")], [8, 12, 15, 8], "repères par minute");
})();

part = "2 réglages";
(function () {
  var s = F.clean({ gen: { n: 99, need: 0, diag: 9, fam: { moi: false, zzz: false }, off: { "d:7": 1, "x:1": 1 }, lv: "cm3", order: "fixe", ord: ["moi", "moi", "truc"], given: { u: "fd1", ts: 5 } },
    classes: { c1: { on: true } }, students: { s1: { given: { u: "fd1", ts: 5 }, off: { "d:7": 0 }, notions: { partage: false }, lv: "cp", plan: ["fd1", "fd1", "zz"], dec: { what: "down", lv: "cp", ts: 3, res: 2 }, redo: 9 } } });
  eq(s.gen, { fam: { moi: false }, off: { "d:7": 1 }, order: "fixe", ord: ["moi", "c10", "dbl"], n: 12, need: 1, diag: 6 }, "général nettoyé (exercice donné : élève seulement)");
  eq(s.students.s1.plan, ["fd1"], "programme sans doublon");
  var c = F.scope(s, "c1", "s1");
  ok(c.on === true && c.fam.moi === false && c.lv === "cp" && !c.off["d:7"], "élève › classe › général ; fait réactivé pour l’élève");
  ok(F.scope(s, "c1", "s2").off["d:7"] === 1 && F.activeFacts(F.scope(s, "c1", "s2"), "fd1").indexOf("d:7") < 0, "fait retiré pour les autres");
  eq(F.units(F.scope({}, "", ""), "cp").map(function (u) { return u.id; }), ["fc1", "fd1", "fm1"], "plage CP");
  eq(F.units(F.scope({}, "", ""), "cm2").map(function (u) { return u.id; }), ["fc1", "fd1", "fm1", "fd2", "fm2", "fd3", "fm3"], "plage CM2 = paliers jusqu’au CE2 (consolidation)");
  eq(F.units(c, "ce2").map(function (u) { return u.id; }), ["fc1", "fd1", "fd2", "fd3"], "famille retirée");
  eq([F.level({}, "gs"), F.level({}, "cm1"), F.level({ lv: "cp" }, "ce2"), F.level({}, "")], ["cp", "cm1", "cp", "ce1"], "niveau des faits");
})();

part = "3 ordre partiel";
(function () {
  var cfg = F.scope({}, "", ""), mem = F.progressClean(null);
  /* CP : addition comprise, partage en deux pas encore : pas de moitiés ; pas de multiplication supposée */
  eq(F.choices(mem, cfg, "cp", NOW).map(function (c) { return c.id; }), ["fc1", "fd1"], "CP : compléments et doubles");
  ok(!F.notionOk(mem, cfg, "cp", "multiplication") && !F.notionOk(mem, cfg, "ce2", "fractions"), "notions sans moteur jamais supposées");
  /* une série de doubles réussie = partage en deux tenu pour compris ; le réglage de l’enseignant gagne */
  mem = F.record(mem, cfg, "fd1", [{ f: "d:3", ok: true, ms: 3000 }], true, NOW);
  ok(F.isOpen(mem, cfg, "cp", "fm1"), "moitiés ouvertes après une série de doubles réussie");
  ok(!F.isOpen(mem, F.scope({ students: { s: { notions: { partage: false } } } }, "", "s"), "cp", "fm1"), "notion refusée par l’enseignant");
  ok(F.isOpen(F.progressClean(null), F.scope({ students: { s: { notions: { partage: true } } } }, "", "s"), "cp", "fm1"), "notion accordée par l’enseignant");
  /* CE1 : palier suivant ouvert dès UNE série réussie au palier d’avant, sans validation complète */
  ok(F.unitState(mem, cfg, "fd1", NOW) === "work" && F.isOpen(mem, cfg, "ce1", "fd2"), "fd2 ouvert alors que fd1 n’est pas validé");
  ok(!F.isOpen(mem, cfg, "ce1", "fm2"), "fm2 fermé tant que fm1 n’a aucune réussite");
  /* libre dans un palier : la moins récemment jouée d’abord */
  var m2 = F.progressClean(null);
  m2 = F.record(m2, cfg, "fc1", [], false, NOW - 3000); m2 = F.record(m2, cfg, "fd1", [], false, NOW - 2000);
  eq(F.choices(m2, cfg, "ce1", NOW).map(function (c) { return c.id; }), ["fc1", "fd1", "fm1"], "en cours : la plus ancienne d’abord");
  eq(F.choices(m2, F.scope({ gen: { order: "fixe", ord: ["moi", "dbl", "c10"] } }, "", ""), "ce1", NOW).map(function (c) { return c.id; }), ["fd1", "fc1", "fm1"], "ordre fixe : familles dans l’ordre, en cours avant nouvelle");
})();

part = "4 séries, validation, révisions";
(function () {
  var cfg = F.scope({}, "", ""), mem = F.progressClean(null), r = rng(11), s;
  s = F.series(mem, cfg, "fc1", 8, r);
  ok(s.length === 8 && s.every(function (x) { return F.unitOf(x.f) === "fc1"; }), "série de 8 sur 6 paires");
  ok(s.every(function (x, i) { return !i || x.f !== s[i - 1].f; }), "jamais deux fois de suite le même fait");
  s = F.series(mem, F.scope({ gen: { off: { "d:1": 1, "d:2": 1 } } }, "", ""), "fd1", 8, r);
  ok(s.every(function (x) { return x.f !== "d:1" && x.f !== "d:2"; }), "faits retirés jamais proposés");
  eq(F.series(mem, F.scope({ gen: { off: { "c:0": 1, "c:1": 1, "c:2": 1, "c:3": 1, "c:4": 1, "c:5": 1 } } }, "", ""), "fc1", 8, r), [], "unité vidée = pas de série");
  /* fragiles d’abord */
  mem = F.record(mem, cfg, "fd1", [{ f: "d:7", ok: false, ms: 4000 }, { f: "d:8", ok: true, ms: 2000 }, { f: "d:9", ok: false, ms: 4000 }], false, NOW);
  ok(F.fragile(mem.f["d:7"]) && !F.fragile(mem.f["d:8"]) && F.known(mem.f["d:8"]), "fait raté = fragile");
  s = F.series(mem, cfg, "fd1", 8, r).map(function (x) { return x.f; });
  ok(s.indexOf("d:7") >= 0 && s.indexOf("d:9") >= 0, "les faits fragiles reviennent");
  eq([mem.u.fd1.r, mem.u.fd1.ok], [1, 0], "série ratée comptée, pas réussie");
  /* deux séries réussies = unité validée ; une seule ne suffit pas */
  mem = F.record(mem, cfg, "fd1", [{ f: "d:7", ok: true, ms: 3000 }], true, NOW + 1000);
  ok(F.unitState(mem, cfg, "fd1", NOW + 2000) === "work", "une réussite : pas encore validée");
  mem = F.record(mem, cfg, "fd1", [{ f: "d:7", ok: true, ms: 3000 }, { f: "d:9", ok: true, ms: 3000 }], true, NOW + 5000);
  ok(F.unitState(mem, cfg, "fd1", NOW + 6000) === "ok" && mem.u.fd1.rate === 20, "deux réussites : validée ; 20 faits par minute");
  
  /* révisions espacées : 4 jours, 8 jours, un mois, puis terminé */
  ok(F.unitState(mem, cfg, "fd1", NOW + 3 * DAY) === "ok" && F.unitState(mem, cfg, "fd1", NOW + 5 * DAY) === "due", "révision due après 4 jours");
  var t = NOW + 5 * DAY; mem = F.record(mem, cfg, "fd1", [], true, t);
  ok(F.unitState(mem, cfg, "fd1", t + 7 * DAY) === "ok" && F.unitState(mem, cfg, "fd1", t + 9 * DAY) === "due", "puis 8 jours");
  t += 9 * DAY; mem = F.record(mem, cfg, "fd1", [], false, t);
  ok(F.unitState(mem, cfg, "fd1", t + 1) === "due", "révision ratée : toujours due");
  mem = F.record(mem, cfg, "fd1", [], true, t + 2);
  ok(F.unitState(mem, cfg, "fd1", t + 29 * DAY) === "ok" && F.unitState(mem, cfg, "fd1", t + 31 * DAY) === "due", "puis un mois");
  mem = F.record(mem, cfg, "fd1", [], true, t + 31 * DAY);
  ok(F.unitState(mem, cfg, "fd1", t + 400 * DAY) === "done", "cycle terminé");
  /* révision due avant une unité en cours ; exercice ponctuel avant tout ; programme de l’enseignant ensuite */
  var m = F.progressClean(null); m = F.record(m, cfg, "fc1", [], true, NOW); m = F.record(m, cfg, "fc1", [], true, NOW + 1); m = F.record(m, cfg, "fd1", [], false, NOW + 2);
  eq(F.pick(m, cfg, "cp", NOW + 5 * DAY).id, "fc1", "révision due d’abord");
  var g = F.scope({ students: { s: { given: { u: "fm1", ts: NOW + 10 }, notions: { partage: true } } } }, "", "s");
  eq(F.pick(m, g, "cp", NOW + 5 * DAY).id, "fm1", "exercice donné en tête");
  ok(F.givenPending(m, g), "exercice donné en attente");
  m = F.record(m, g, "fm1", [], false, NOW + 20); ok(F.givenPending(m, g), "série ratée : toujours en attente");
  m = F.record(m, g, "fm1", [], true, NOW + 30); ok(!F.givenPending(m, g), "série réussie : exercice fait");
  ok(F.active({ students: { s: { given: { u: "fm1", ts: NOW + 10 } } } }, null, "", "s", m) === "", "exercice fait : plus d’activité donnée");
  eq([F.active({}, { faits: "x" }, "", "s", null), F.active({ classes: { c: { on: true } } }, null, "c", "s", null), F.active({}, { calcul: "x" }, "c", "s", null)], ["simple", "path", ""], "trois façons de donner l’activité");
  eq(F.playedToday(m, NOW + 40), 5, "séries du jour");
  /* nettoyage de la mémoire */
  var c = F.progressClean({ f: { "d:7": { n: 3, ok: 2, h: "1x01" }, "z:1": { n: 1 } }, u: { fd1: { r: 2, ok: 9, rev: 7 }, zz: { r: 1 } }, intro: { dbl: 1, zz: 1 }, day: "hier" });
  eq(c, { v: 1, f: { "d:7": { n: 3, ok: 2, h: "101", t: 0 } }, u: { fd1: { r: 2, ok: 9, t: 0, okT: 0, rev: 3 } }, intro: { dbl: 1 } }, "mémoire nettoyée");
})();

part = "5 positionnement par familles";
(function () {
  var cfg = F.scope({}, "", ""), plan = F.diagPlan(cfg, "ce1", null), st, n, q = 0, res, b, mem;
  eq(plan.first, ["fc1", "fd2", "fm2"], "CE1 : une unité par famille, la plus haute de la plage");
  eq(F.diagPlan(cfg, "cp", null).first, ["fc1", "fd1"], "CP : pas de moitiés sans la notion");
  eq(F.diagPlan(cfg, "cm2", null).first, ["fc1", "fd3", "fm3"], "CM2 : paliers de consolidation");
  eq(F.diagPlan(F.scope({ gen: { diag: 3, fam: { c10: false } } }, "", ""), "ce1", null).per, 3, "questions par famille réglables");
  eq(F.diagFacts(cfg, "fc1", 4, rng(3)).length, 4, "quatre faits");
  ok(F.diagFacts(cfg, "fd2", 4, rng(3)).filter(function (f, i, a) { return a.indexOf(f) === i; }).length === 4, "faits distincts");
  /* a) tout acquis, y compris le coup de sonde au palier suivant : monter */
  st = P.famStart(plan); while ((n = P.famNext(st))) { q++; P.famAnswer(st, true, 2500); }
  res = P.famResult(st); b = F.bilan(res, cfg, "ce1");
  eq(Object.keys(res.fam).sort(), ["fc1", "fd2", "fd3", "fm2", "fm3"], "sonde des paliers suivants");
  ok(q === 20 && res.sure && b.prop === "up" && b.to === "ce2", "monter au CE2 : " + b.prop);
  /* b) doubles fragiles au CE1 mais en place au CP : maintenir, programme = doubles */
  st = P.famStart(plan); while ((n = P.famNext(st))) P.famAnswer(st, n.u !== "fd2", 2500);
  res = P.famResult(st); b = F.bilan(res, cfg, "ce1");
  eq(Object.keys(res.fam).sort(), ["fc1", "fd1", "fd2", "fm2"], "remontée ciblée : seulement le prérequis de la famille fragile");
  ok(b.prop === "keep" && b.to === "ce1" && b.plan.join() === "fd2" && /doubles/.test(b.why), "maintenir : " + b.why);
  ok(b.fams.length === 3 && !("moy" in b) && !("score" in b), "bilan par famille, sans moyenne");
  /* c) doubles fragiles aussi au CP : descendre au CP (remédiation) */
  st = P.famStart(plan); while ((n = P.famNext(st))) P.famAnswer(st, n.u !== "fd2" && n.u !== "fd1", 2500);
  res = P.famResult(st); b = F.bilan(res, cfg, "ce1");
  ok(b.prop === "down" && b.to === "cp" && b.plan.join() === "fd1,fd2", "descendre au CP : " + b.why);
  /* 3 justes sur 4 = acquise ; 2 sur 4 = fragile ; « Je ne sais pas » compte comme une erreur, sans pénalité de plus */
  st = P.famStart({ units: [{ id: "a" }], first: ["a"], per: 4 }); [1, 1, 1, 0].forEach(function (x) { P.famAnswer(st, !!x, 1000); });
  eq(P.famResult(st).fam.a.st, "a", "3 sur 4");
  st = P.famStart({ units: [{ id: "a" }], first: ["a"], per: 4 }); [1, 1, 0, 0].forEach(function (x) { P.famAnswer(st, !!x, 1000, !x); });
  res = P.famResult(st); ok(res.fam.a.st === "f" && res.dk === 2 && res.sure, "2 sur 4");
  /* pause et reprise ; arrêt = résultat prudent, unité incomplète non jugée */
  st = P.famStart(plan); P.famAnswer(st, true, 1000); P.famAnswer(st, true, 1000);
  var back = P.famClean(JSON.parse(JSON.stringify(st)));
  eq(P.famNext(back), { u: "fc1", k: 2 }, "reprise à la même question");
  ok(P.famClean({ v: 1, mode: "fam", units: {}, first: [] }) === null && P.famClean({ v: 1, n: 5 }) === null, "état incohérent refusé");
  P.famStop(back); res = P.famResult(back); ok(!res.sure && res.why === "stop" && !res.fam.fc1, "arrêt : pas sûr, unité incomplète ignorée");
  eq(res.left, ["fc1", "fd2", "fm2"], "arrêt : les unités prévues et pas jugées sont listées");
  b = F.bilan(res, cfg, "ce1"); ok(b.none && b.partial && b.prop === "keep" && b.to === "ce1", "bilan vide signalé, partiel, sans proposition");
  /* plafond de questions */
  st = P.famStart({ units: plan.units, first: plan.first, per: 4, maxQ: 6 }); while ((n = P.famNext(st))) P.famAnswer(st, true, 1000);
  ok(P.famResult(st).why === "court" && P.famResult(st).q === 6, "plafond de questions");
  /* l’ancien mode (échelle) n’a pas changé */
  var s0 = P.start({ n: 8, from: 3 }); ok(P.next(s0).rung === 3 && !s0.mode, "échelle inchangée");
  /* le diagnostic ne compte pas comme une série, n’ouvre pas de récompense, mais note les faits et ouvre le palier */
  mem = F.record(null, cfg, "fd2", [{ f: "d:12", ok: true, ms: 2000 }], true, NOW, { diag: true });
  eq([mem.u.fd2.r, mem.u.fd2.ok, mem.u.fd2.diag, mem.u.fd1.diag, mem.f["d:12"].n], [0, 0, "a", "a", 1], "diagnostic : aucune série");
  ok(!F.started(mem) && F.unitState(mem, cfg, "fd2", NOW) === "seen" && F.isOpen(mem, cfg, "ce1", "fd2"), "palier acquis ouvert, pas validé");
  ok(F.skipped(mem, cfg, "ce1", "fd1") && !F.skipped(mem, cfg, "cp", "fd1"), "palier d’avant passé par le test (seulement si le suivant est dans la plage)");
  eq(F.choices(mem, cfg, "ce1", NOW).filter(function (c) { return c.p < 6; }).map(function (c) { return c.id; }), ["fc1", "fm1", "fd2"], "le palier passé n’est plus proposé");
  var sm = F.summary(mem, cfg, "ce1", NOW); eq([sm.total, sm.ok, sm.light, sm.tested], [5, 0, 1, 2], "résumé : passé par le test = teinte claire");
  /* à refaire : jamais commencé, test en cours, ou redemandé par l’enseignant */
  /* la règle que suit l’écran de l’élève : d’office en Simple seulement (jamais fait, rien de joué), sinon test en cours ou redemandé */
  eq([F.diagDue(null, cfg, null, "simple"), F.diagDue(null, cfg, null, "path"), F.diagDue(null, cfg, null, "given"), F.diagDue({ res: { ts: 5 } }, cfg, null, "simple"), F.diagDue({ res: { ts: 5 } }, { redo: 9 }, null, "path"),
    F.diagDue({ st: {} }, cfg, null, "path"), F.diagDue(null, cfg, { u: { fc1: { r: 1 } } }, "simple"), F.diagDue(null, { redo: 9 }, null, "path")], [true, false, false, false, true, true, false, true], "positionnement à faire");
  /* horloges : le résultat note la demande à laquelle il répond ; tablette en avance ou en retard, la demande suivante est bien vue, la même n’est pas reposée */
  eq([F.redoDue({ ts: 99999, redo: 9 }, { redo: 20 }), F.redoDue({ ts: 1, redo: 20 }, { redo: 20 }), F.redoDue({ ts: 30 }, { redo: 20 }), F.redoDue({ ts: 10 }, { redo: 20 }), F.redoDue({ ts: 10, redo: 0 }, {})], [true, false, false, true, false], "redemande du positionnement et horloges");
})();

part = "6 résumé enseignant";
(function () {
  var cfg = F.scope({}, "", ""), mem = F.progressClean(null), sm;
  mem = F.record(mem, cfg, "fc1", [{ f: "c:3", ok: false, ms: 5000 }, { f: "c:4", ok: true, ms: 2000 }], false, NOW);
  sm = F.summary(mem, cfg, "ce1", NOW + 10);
  eq([sm.total, sm.ok, sm.work, sm.started, sm.next], [5, 0, 1, true, "fc1"], "résumé");
  eq(sm.fragile, ["c:3"], "faits fragiles");
  eq(sm.fams.map(function (f) { return f.id + ":" + f.units.length; }), ["c10:1", "dbl:2", "moi:2"], "une ligne par famille");
  ok(sm.fams[0].units[0].known === 1 && sm.fams[0].units[0].facts === 6, "faits connus de l’unité");
})();

part = "7 plan du positionnement : cohérence à tous les niveaux";
(function () {
  /* toutes les combinaisons : niveau × notion « partage » (non réglée, comprise, pas comprise) × familles éteintes × paliers vidés × mémoire */
  var notions = [undefined, true, false], fams = [{}, { c10: false }, { dbl: false }, { moi: false }, { c10: false, dbl: false }, { c10: false, dbl: false, moi: false }];
  var empties = [[], ["fd2"], ["fd1"], ["fm2", "fm3"], ["fd1", "fd2", "fd3"], ["fc1"]];
  var mems = [null, { u: { fd1: { r: 2, ok: 1 } } }, { u: { fm1: { diag: "a", diagT: 5 } } }], n = 0;
  F.LEVELS.forEach(function (lv) {
    notions.forEach(function (nt) { fams.forEach(function (fm) { empties.forEach(function (em) { mems.forEach(function (mm) {
      var off = {}, st = {}, cfg, plan, mem = F.progressClean(mm), byId = {}, r = F.rank(lv), tag;
      em.forEach(function (u) { F.UNIT[u].facts.forEach(function (f) { off[f] = 1; }); });
      if (nt !== undefined) st.notions = { partage: nt };
      cfg = F.scope({ gen: { fam: fm, off: off }, students: { s: st } }, "", "s"); plan = F.diagPlan(cfg, lv, mem); n++;
      tag = lv + " notion=" + nt + " fam=" + JSON.stringify(fm) + " vidés=" + em.join("+") + " mem=" + JSON.stringify(mm) + " : ";
      plan.units.forEach(function (u) { byId[u.id] = u; });
      /* 1. aucune unité éteinte, vidée, hors notion ou plus d’un palier au-dessus n’entre dans le plan */
      plan.units.forEach(function (u) {
        var U = F.UNIT[u.id];
        ok(F.activeFacts(cfg, u.id).length > 0, tag + "unité vidée dans le plan " + u.id);
        ok(cfg.fam[U.fam] !== false, tag + "famille éteinte dans le plan " + u.id);
        ok(F.notionOk(mem, cfg, lv, F.FAM[U.fam].notion), tag + "notion pas comprise dans le plan " + u.id);
        ok(F.rank(U.lv) <= r + 1, tag + "plus d’un palier au-dessus " + u.id);
        /* 2. prev / next : dans le plan, même famille, palier strictement avant / après, le plus proche */
        if (u.prev) ok(byId[u.prev] && F.UNIT[u.prev].fam === U.fam && F.rank(F.UNIT[u.prev].lv) < F.rank(U.lv), tag + "prev incohérent " + u.id + "→" + u.prev);
        if (u.next) ok(byId[u.next] && F.UNIT[u.next].fam === U.fam && F.rank(F.UNIT[u.next].lv) > F.rank(U.lv), tag + "next incohérent " + u.id + "→" + u.next);
        if (u.prev) ok(byId[u.prev].next === u.id, tag + "prev / next pas symétriques " + u.id);
      });
      /* 3. départ : une unité par famille, la plus haute de la plage ; exactement les familles que le parcours peut proposer */
      var famsFirst = plan.first.map(function (id) { return F.UNIT[id].fam; });
      ok(famsFirst.filter(function (f, i, a) { return a.indexOf(f) === i; }).length === famsFirst.length, tag + "deux départs pour une famille");
      plan.first.forEach(function (id) {
        ok(byId[id] && F.rank(F.UNIT[id].lv) <= r, tag + "départ hors plage " + id);
        ok(!byId[id].next || F.rank(F.UNIT[byId[id].next].lv) > r, tag + "le départ n’est pas le plus haut de la plage " + id);
      });
      var open = F.units(cfg, lv).filter(function (u) { return F.notionOk(mem, cfg, lv, F.FAM[u.fam].notion); }).map(function (u) { return u.fam; }).filter(function (f, i, a) { return a.indexOf(f) === i; }).sort();
      eq(famsFirst.slice().sort(), open, tag + "familles testées = familles que le parcours propose");
      /* 4. réglage de l’enseignant « partage pas compris » : jamais de moitié, à aucun niveau (défaut corrigé le 28/12/2026) */
      if (nt === false) ok(!plan.units.some(function (u) { return F.UNIT[u.id].fam === "moi"; }), tag + "moitiés imposées malgré le réglage");
      if (nt === true && fm.moi !== false && em.indexOf("fm2") < 0) ok(famsFirst.indexOf("moi") >= 0, tag + "moitiés absentes alors que la notion est comprise");
      /* 5. plafond de questions : jamais atteint par un test normal (chaque unité posée une fois au plus) */
      ok(plan.maxQ >= plan.per * plan.units.length || plan.maxQ === 60, tag + "plafond trop bas");
      /* 6. trois élèves types jusqu’au bout : tout juste, tout faux, tout « je ne sais pas » */
      [[true, false], [false, false], [false, true]].forEach(function (kind) {
        var s = P.famStart(plan), q, res, b, guard = 0;
        while ((q = P.famNext(s)) && guard++ < 200) P.famAnswer(s, kind[0], 2000, kind[1]);
        res = P.famResult(s); if (!plan.first.length) { ok(res && res.why === "vide", tag + "plan vide"); return; }
        ok(res.why === "ok" && !res.left.length, tag + "test complet non terminé (" + res.why + ")");
        b = F.bilan(res, cfg, lv);
        Object.keys(res.fam).forEach(function (id) { ok(byId[id], tag + "unité jugée hors plan " + id); });
        if (kind[0]) ok(res.sure && !b.partial && b.prop !== "down", tag + "tout juste : " + b.prop);
        if (!kind[0] && !kind[1]) ok(res.sure && !b.partial && b.prop !== "up" && (b.prop !== "down" || F.rank(b.to) < r), tag + "tout faux : " + b.prop + " " + b.to);
        if (kind[1]) ok(!res.sure && b.partial && b.prop === "keep" && b.to === lv && !/acquises/.test(b.why), tag + "tout « je ne sais pas » : " + b.prop);
        ok(F.rank(b.to) >= 0 && F.rank(b.to) <= Math.min(F.LEVELS.length - 1, r + 1), tag + "niveau proposé hors bornes " + b.to);
      });
    }); }); }); });
  });
  ok(n === 6 * 3 * 6 * 6 * 3, "combinaisons parcourues : " + n);
  /* le cas signalé : CE1, « partage pas compris » → ni moitié au départ, ni en remontée, ni en sonde ; le parcours dit la même chose */
  var cfgN = F.scope({ students: { s: { notions: { partage: false } } } }, "", "s"), pl = F.diagPlan(cfgN, "ce1", null);
  eq(pl.first, ["fc1", "fd2"], "CE1, partage pas compris : compléments et doubles seulement");
  eq(pl.units.map(function (u) { return u.id; }), ["fc1", "fd1", "fd2", "fd3"], "aucune moitié dans le plan");
  ok(!F.choices(null, cfgN, "ce1", NOW).some(function (c) { return c.fam === "moi"; }), "le parcours ne propose pas les moitiés non plus");
  eq(F.diagPlan(F.scope({}, "", "s"), "ce1", null).first, ["fc1", "fd2", "fm2"], "CE1 sans réglage : moitiés testées (notion tenue pour comprise dès le CE1)");
  eq(F.diagPlan(F.scope({ students: { s: { notions: { partage: true } } } }, "", "s"), "cp", null).first, ["fc1", "fd1", "fm1"], "CP, partage compris : moitiés testées");
  /* palier vidé : la remontée et la sonde passent au palier le plus proche encore proposé ; l’ouverture du parcours suit la même règle */
  var offD = {}; F.UNIT.fd2.facts.forEach(function (f) { offD[f] = 1; });
  var cfgE = F.scope({ gen: { off: offD } }, "", ""), plE = F.diagPlan(cfgE, "ce2", null), fd3 = plE.units.filter(function (u) { return u.id === "fd3"; })[0];
  ok(fd3 && fd3.prev === "fd1" && !plE.units.some(function (u) { return u.id === "fd2"; }), "CE2, doubles CE1 vidés : remontée de fd3 vers fd1");
  ok(!F.isOpen(F.progressClean(null), cfgE, "ce2", "fd3") && F.isOpen(F.progressClean({ u: { fd1: { r: 1, ok: 1 } } }), cfgE, "ce2", "fd3"), "fd3 s’ouvre après une série réussie au palier proposé le plus proche (fd1)");
  /* sonde : un seul palier au-dessus de la plage */
  ok(F.diagPlan(F.scope({}, "", ""), "cp", null).units.every(function (u) { return F.rank(F.UNIT[u.id].lv) <= 1; }), "CP : la sonde ne dépasse pas le CE1");
})();

part = "8 bilan partiel : jamais de maîtrise d’ensemble ni de montée / descente sur un test pas fiable";
(function () {
  var cfg = F.scope({}, "", ""), plan = F.diagPlan(cfg, "ce1", null), st, res, b, n, k;
  function run(fn, cut) { var s = P.famStart(plan), q, i = 0; while ((q = P.famNext(s))) { if (cut && cut(s, q, i)) break; var a = fn(q, i); P.famAnswer(s, a[0], a[1] || 2500, a[2]); i++; } return s; }
  /* a) le cas signalé : fc1 4 sur 4, puis la deuxième famille entamée, puis coupé */
  st = run(function () { return [true]; }, function (s, q, i) { return i === 6; }); P.famStop(st);
  res = P.famResult(st); b = F.bilan(res, cfg, "ce1");
  eq(Object.keys(res.fam), ["fc1"], "seule la famille finie est jugée");
  eq(res.left, ["fd2", "fm2"], "les deux autres restent à tester");
  ok(!res.sure && b.partial && !b.none, "bilan partiel");
  ok(b.prop === "keep" && b.to === "ce1", "aucune proposition de changement : " + b.prop + " " + b.to);
  ok(!/sont acquises|Toutes les familles/.test(b.why) && /Bilan partiel/.test(b.why) && /refaire/.test(b.why), "jamais « les familles de son niveau sont acquises » : " + b.why);
  ok(/Acquis au test : compléments/.test(b.why) && /Non testé : doubles, moitiés/.test(b.why), "bilan par famille : acquis / non testé : " + b.why);
  eq(b.fams.map(function (f) { return f.fam + ":" + f.units.map(function (u) { return u.id + "=" + (u.st || "n"); }).join(","); }), ["c10:fc1=a", "dbl:fd2=n", "moi:fm2=n"], "lignes par famille, avec les non testées");
  /* b) temps écoulé au milieu (5 minutes de réponses) */
  st = run(function () { return [true, 100000]; });
  res = P.famResult(st); b = F.bilan(res, cfg, "ce1");
  ok(res.why === "temps" && !res.sure && b.partial && b.prop === "keep" && /temps/.test(b.why), "temps écoulé : partiel, " + b.why);
  ok(res.left.length > 0 && !/acquises/.test(b.why), "temps écoulé : des familles restent à tester");
  /* c) temps écoulé alors que tout ce qui est jugé est fragile, prérequis compris : jamais « descendre » */
  st = run(function () { return [false, 70000]; });
  res = P.famResult(st); b = F.bilan(res, cfg, "ce1");
  ok(res.why === "temps" && b.partial && b.prop === "keep" && b.to === "ce1", "temps écoulé et tout fragile : pas de descente (" + b.prop + ")");
  /* d) test fait en entier mais plus d’une réponse sur deux « je ne sais pas » : ni maîtrise, ni descente */
  st = run(function () { return [false, 2000, true]; });
  res = P.famResult(st); b = F.bilan(res, cfg, "ce1");
  ok(res.why === "ok" && !res.sure && b.partial && b.prop === "keep" && /Je ne sais pas/.test(b.why), "majorité de « je ne sais pas » : " + b.why);
  /* e) quelques « je ne sais pas » (moins de la moitié), test complet : le bilan reste fiable et une unité « je ne sais pas » n’est jamais acquise */
  st = run(function (q, i) { return q.u === "fd2" ? [false, 2000, true] : [true]; });
  res = P.famResult(st); b = F.bilan(res, cfg, "ce1");
  ok(res.sure && !b.partial && res.fam.fd2.st === "f" && b.prop === "keep" && b.plan.join() === "fd2", "peu de « je ne sais pas » : fiable, doubles fragiles, maintenir");
  /* f) plafond de questions atteint (réglage anormal) : partiel */
  st = P.famStart({ units: plan.units, first: plan.first, per: 4, maxQ: 6 }); while ((n = P.famNext(st))) P.famAnswer(st, true, 1000);
  res = P.famResult(st); b = F.bilan(res, cfg, "ce1");
  ok(res.why === "court" && b.partial && b.prop === "keep" && res.left.join() === "fd2,fm2", "plafond : partiel, " + res.left);
  /* g) résultat ancien ou abîmé, sans l’indication « sûr » : traité comme partiel (prudence) */
  b = F.bilan({ fam: { fc1: { n: 4, ok: 4, st: "a" }, fd2: { n: 4, ok: 4, st: "a" }, fm2: { n: 4, ok: 4, st: "a" }, fd3: { n: 4, ok: 4, st: "a" }, fm3: { n: 4, ok: 4, st: "a" } } }, cfg, "ce1");
  ok(b.partial && b.prop === "keep", "sans « sûr » : aucune montée");
  /* h) le même résultat, fiable : la montée est proposée (la règle des tests complets n’a pas changé) */
  b = F.bilan({ sure: true, why: "ok", fam: { fc1: { n: 4, ok: 4, st: "a" }, fd2: { n: 4, ok: 4, st: "a" }, fm2: { n: 4, ok: 4, st: "a" }, fd3: { n: 4, ok: 4, st: "a" }, fm3: { n: 4, ok: 4, st: "a" } } }, cfg, "ce1");
  ok(!b.partial && b.prop === "up" && b.to === "ce2", "fiable : monter au CE2");
  /* i) un test coupé laisse quand même l’élève s’entraîner : fragile d’abord, rien de validé */
  var mem = F.record(null, cfg, "fd2", [], false, NOW, { diag: true });
  ok(!F.started(mem) && !!F.pick(mem, cfg, "ce1", NOW) && F.pick(mem, cfg, "ce1", NOW).id !== "fd2", "entraînement possible ; le palier fragile attend son prérequis (pas encore testé)");
  mem = F.record(mem, cfg, "fd1", [], true, NOW, { diag: true });
  eq(F.pick(mem, cfg, "ce1", NOW).id, "fd2", "prérequis acquis au test : le palier fragile passe d’abord");
  eq([F.unitState(mem, cfg, "fd2", NOW), mem.u.fd2.r, mem.u.fd2.ok], ["new", 0, 0], "test : aucune série comptée");
})();

part = "9 séries : première réponse, deux séries distinctes, compte du serveur";
(function () {
  var cfg = F.scope({}, "", ""), mem = F.progressClean(null), k;
  /* deux séries réussies distinctes valident ; une série ratée entre les deux ne retire rien ; une seule ne suffit pas */
  mem = F.record(mem, cfg, "fc1", [{ f: "c:3", ok: true, ms: 2000 }], true, NOW);
  eq([F.unitState(mem, cfg, "fc1", NOW), mem.u.fc1.r, mem.u.fc1.ok], ["work", 1, 1], "une série réussie : pas encore validée");
  mem = F.record(mem, cfg, "fc1", [{ f: "c:3", ok: false, ms: 2000 }], false, NOW + 1000);
  eq([F.unitState(mem, cfg, "fc1", NOW), mem.u.fc1.r, mem.u.fc1.ok], ["work", 2, 1], "série ratée : comptée comme jouée, rien de retiré");
  mem = F.record(mem, cfg, "fc1", [{ f: "c:3", ok: true, ms: 2000 }], true, NOW + 2000);
  eq([F.unitState(mem, cfg, "fc1", NOW + 2000), mem.u.fc1.r, mem.u.fc1.ok], ["ok", 3, 2], "deuxième série réussie : validée");
  eq(mem.f["c:3"].h, "101", "première réponse de chaque série, dans l’ordre");
  /* le positionnement ne compte jamais comme une série, même acquis */
  var m2 = F.record(null, cfg, "fc1", [{ f: "c:3", ok: true }], true, NOW, { diag: true }); m2 = F.record(m2, cfg, "fc1", [{ f: "c:3", ok: true }], true, NOW + 5, { diag: true });
  eq([m2.u.fc1.r, m2.u.fc1.ok, F.unitState(m2, cfg, "fc1", NOW)], [0, 0, "seen"], "deux positionnements acquis : toujours aucune série");
  /* compte du serveur repris quand la mémoire a manqué une série ; jamais l’inverse */
  var m3 = F.adopt(null, cfg, "fd1", 1, 2, NOW); eq([m3.u.fd1.ok, m3.u.fd1.r, F.unitState(m3, cfg, "fd1", NOW)], [1, 2, "work"], "une série connue du serveur reprise");
  m3 = F.adopt(m3, cfg, "fd1", 2, 3, NOW + 10); ok(F.unitState(m3, cfg, "fd1", NOW + 10) === "ok" && m3.u.fd1.due > NOW, "deux séries connues du serveur : validée, révision programmée");
  var m4 = F.adopt(mem, cfg, "fc1", 0, 0, NOW); eq([m4.u.fc1.ok, m4.u.fc1.r], [2, 3], "serveur en retard (récompenses coupées) : la mémoire fait foi");
  ok(JSON.stringify(F.adopt(mem, cfg, "zz", 5, 5, NOW)) === JSON.stringify(F.progressClean(mem)), "unité inconnue ignorée");
})();

part = "10 fiabilité : plafond de plage, exercice donné, révisions, sens des compléments, horloges";
(function () {
  var cfg, mem, lv, c, k, r, list, seen;
  /* « Plage : jusqu’au … » (général ou classe) = un plafond, jamais un niveau imposé : il ne fait pas monter un élève */
  cfg = F.scope({ gen: { lv: "ce2" } }, "c1", "s1");
  eq([F.level(cfg, "cp"), F.level(cfg, "ce1"), F.level(cfg, "cm1"), F.level(cfg, "gs")], ["cp", "ce1", "ce2", "cp"], "plafond général au CE2");
  lv = F.level(cfg, "cp");
  ok(!F.units(cfg, lv).some(function (u) { return u.lv !== "cp"; }), "élève de CP, plage « jusqu’au CE2 » : seulement les étapes du CP");
  eq(F.diagPlan(cfg, lv, null).first, ["fc1", "fd1"], "élève de CP, plage « jusqu’au CE2 » : ni moitiés ni étapes du CE2 au positionnement");
  ok(!F.choices(null, cfg, lv, NOW).some(function (x) { return x.fam === "moi"; }), "le partage en deux n’est pas tenu pour compris à cause de la plage");
  cfg = F.scope({ gen: { lv: "ce2" }, classes: { c1: { lv: "ce1" } } }, "c1", "s1");
  eq([F.level(cfg, "cp"), F.level(cfg, "ce2"), F.level(cfg, "6e")], ["cp", "ce1", "ce1"], "plafond de la classe (CP-CE1 réglée « jusqu’au CE1 ») : les CP restent au CP");
  cfg = F.scope({ gen: { lv: "cp" }, students: { s1: { lv: "ce2" } } }, "c1", "s1");
  eq([F.level(cfg, "ce1"), cfg.cap, cfg.lv], ["ce2", "cp", "ce2"], "le niveau réglé pour l’élève (fiche, décision) gagne sur le plafond");
  eq(F.level(F.scope({ gen: { lv: "cp" } }, "c1", "s1"), "ce2"), "cp", "plafond plus bas que le niveau : appliqué");

  /* exercice ponctuel : jouable ou non ; jamais présenté sous un autre contenu */
  cfg = F.scope({ students: { s1: { given: { u: "fd3", ts: 50 } } } }, "c1", "s1");
  eq([F.givenPending(F.progressClean(null), cfg), F.givenLive(null, cfg, "ce1", NOW), F.givenLive(null, cfg, "ce2", NOW)], [true, false, true], "étape du CE2 donnée : pas jouable par un élève de CE1, jouable au CE2 (l’exercice donné ouvre l’étape)");
  ok(F.pick(null, cfg, "ce2", NOW).id === "fd3", "jouable : l’exercice donné passe en tête");
  ok(F.pick(null, cfg, "ce1", NOW).id !== "fd3", "pas jouable : ce n’est jamais l’étape proposée");
  cfg = F.scope({ students: { s1: { given: { u: "fm1", ts: 50 } } } }, "c1", "s1");
  eq([F.givenLive(null, cfg, "cp", NOW), F.givenLive(null, cfg, "ce1", NOW)], [false, true], "moitiés données : pas jouables au CP tant que le partage n’est pas compris");
  eq(F.givable(null, F.scope({}, "c1", "s1"), "cp").map(function (u) { return u.id; }), ["fc1", "fd1"], "étapes qu’on peut donner à un élève de CP");
  eq(F.givable(null, F.scope({ students: { s1: { notions: { partage: true } } } }, "c1", "s1"), "cp").map(function (u) { return u.id; }), ["fc1", "fd1", "fm1"], "CP, partage compris : les moitiés peuvent être données");
  eq(F.givable(null, F.scope({ gen: { fam: { dbl: false } } }, "c1", "s1"), "ce1").map(function (u) { return u.id; }), ["fc1", "fm1", "fm2"], "famille éteinte : pas donnable");
  cfg = F.scope({ students: { s1: { given: { u: "auto", ts: 50 } } } }, "c1", "s1");
  ok(F.givenLive(null, cfg, "cp", NOW), "« le Zoo choisit » : jouable tant qu’il reste une série à proposer");
  /* horloges : la réussite note l’exercice auquel elle répond */
  mem = F.record(null, cfg, "fc1", [], true, 10);   /* tablette très en retard (heure 10, exercice donné à 50) */
  eq([mem.given.g, F.givenPending(mem, cfg)], [50, false], "tablette en retard : l’exercice réussi n’est plus en attente");
  cfg = F.scope({ students: { s1: { given: { u: "auto", ts: 60 } } } }, "c1", "s1");
  mem.given.ts = 999999;   /* tablette très en avance */
  ok(F.givenPending(mem, cfg), "tablette en avance : un nouvel exercice donné est bien en attente");
  ok(!F.givenPending(F.progressClean({ given: { ts: 70 } }), cfg) && F.givenPending(F.progressClean({ given: { ts: 55 } }), cfg), "ancienne mémoire sans repère : comparée par son heure");

  /* nombre de séries exigées abaissé après coup : l’étape devient « apprise » ET sa révision reste programmée */
  cfg = F.scope({ gen: { need: 3 } }, "", ""); mem = F.record(null, cfg, "fc1", [], true, NOW); mem = F.record(mem, cfg, "fc1", [], true, NOW + 1000);
  ok(!mem.u.fc1.due && F.unitState(mem, cfg, "fc1", NOW + 2000) === "work", "trois séries exigées : deux réussites = en cours, pas d’échéance");
  cfg = F.scope({ gen: { need: 2 } }, "", "");
  eq([F.unitState(mem, cfg, "fc1", NOW + 2000), F.unitState(mem, cfg, "fc1", NOW + 1000 + 4 * DAY + 1)], ["ok", "due"], "exigence abaissée à deux : apprise, puis révision due 4 jours après la dernière réussite");
  ok(F.pick(mem, cfg, "cp", NOW + 5 * DAY).id === "fc1", "la révision est bien proposée");

  /* plan personnalisé : le prérequis fragile passe avant le palier du dessus, même après une série ratée */
  cfg = F.scope({ students: { s1: { plan: ["fd1", "fd2"] } } }, "c1", "s1");
  mem = F.record(null, cfg, "fd1", [{ f: "d:7", ok: false }], false, NOW);
  eq(F.pick(mem, cfg, "ce1", NOW + 1000).id, "fd1", "plan fd1 + fd2, fd1 raté : fd1 encore proposé d’abord");
  mem = F.record(mem, cfg, "fd1", [], true, NOW + 2000); mem = F.record(mem, cfg, "fd1", [], true, NOW + 3000);
  eq(F.pick(mem, cfg, "ce1", NOW + 4000).id, "fd2", "fd1 validé : fd2 passe");

  /* compléments à 10 : les deux sens sont travaillés même dans une série courte ; au second passage, l’autre sens */
  cfg = F.scope({ gen: { n: 5 } }, "", ""); seen = { a: 0, b: 0 };
  for (k = 1; k <= 60; k++) F.series(null, cfg, "fc1", 5, rng(k)).forEach(function (it) { seen[it.flip ? "b" : "a"]++; });
  ok(seen.a > 60 && seen.b > 60, "série de 5 : les deux sens apparaissent (" + seen.a + " / " + seen.b + ")");
  for (k = 1; k <= 30; k++) {
    list = F.series(null, F.scope({}, "", ""), "fc1", 12, rng(k)); r = {};
    list.forEach(function (it, i) { if (r[it.f] == null) r[it.f] = it.flip; else ok(r[it.f] !== it.flip, "second passage dans l’autre sens : " + it.f); ok(!i || list[i - 1].f !== it.f, "jamais deux fois de suite le même fait"); });
    eq(Object.keys(r).length, 6, "les six paires sont posées");
  }
  F.series(null, cfg, "fd1", 8, rng(3)).forEach(function (it) { var q = F.question(it.f, rng(1), null); ok(q.ans === 2 * q.show, "doubles : question inchangée"); });

  /* compte du serveur repris : la mémoire corrigée devient la plus récente (elle sera rangée une fois, puis plus rien à corriger) */
  mem = F.record(null, F.scope({}, "", ""), "fc1", [], true, NOW);
  c = F.adopt(mem, F.scope({}, "", ""), "fc1", 2, 2, NOW + 5000);
  eq([c.u.fc1.ok, c.u.fc1.t], [2, NOW + 5000], "reprise : heure de la mémoire avancée");
  ok(JSON.stringify(F.adopt(c, F.scope({}, "", ""), "fc1", 2, 2, NOW + 9000)) === JSON.stringify(c), "rien à reprendre ensuite : mémoire inchangée");

  /* bilan : « le palier d’avant est en place » n’est dit que s’il a été testé acquis */
  c = F.scope({}, "", "");
  r = F.bilan({ sure: true, why: "ok", q: 8, dk: 0, fam: { fc1: { n: 4, ok: 0, st: "f" }, fd1: { n: 4, ok: 1, st: "f" } }, left: [] }, c, "cp");
  ok(r.prop === "keep" && !/palier d’avant/.test(r.why), "élève de CP, tout fragile : aucune phrase sur un palier d’avant (" + r.why + ")");
  r = F.bilan({ sure: true, why: "ok", q: 12, dk: 0, fam: { fc1: { n: 4, ok: 1, st: "f" }, fd2: { n: 4, ok: 4, st: "a" }, fm2: { n: 4, ok: 4, st: "a" } }, left: [] }, c, "ce1");
  ok(r.prop === "keep" && !/palier d’avant/.test(r.why), "CE1, seuls les compléments fragiles : le palier d’avant n’a pas été testé, rien n’est affirmé");
  r = F.bilan({ sure: true, why: "ok", q: 16, dk: 0, fam: { fc1: { n: 4, ok: 4, st: "a" }, fd2: { n: 4, ok: 1, st: "f" }, fd1: { n: 4, ok: 4, st: "a" }, fm2: { n: 4, ok: 4, st: "a" } }, left: [] }, c, "ce1");
  ok(r.prop === "keep" && /palier d’avant qui ont été testés sont en place/.test(r.why), "prérequis testé acquis : dit, et seulement pour ce qui a été testé");

  /* état de test abîmé : nettoyé sans erreur */
  eq([P.famClean({ v: 1, mode: "fam", units: { fc1: {} }, first: "fc1" }), P.famClean({ v: 1, mode: "fam", units: { fc1: {} }, first: { 0: "fc1" } }), P.famClean({ v: 1, mode: "fam", units: [], first: ["fc1"] })], [null, null, null], "état abîmé refusé");
})();

console.log(fails ? "✗ " + fails + " échec(s)" : "✓ moteur des faits numériques : 10 parties");
process.exit(fails ? 1 : 0);
