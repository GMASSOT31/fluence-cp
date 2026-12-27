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
  ok(F.bilan(res, cfg, "ce1").none, "bilan vide signalé");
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
  eq([F.diagDue(null, cfg, null), F.diagDue({ res: { ts: 5 } }, cfg, null), F.diagDue({ res: { ts: 5 } }, { redo: 9 }, null), F.diagDue({ st: {} }, cfg, null), F.diagDue(null, cfg, { u: { fc1: { r: 1 } } })], [true, false, true, true, false], "positionnement à faire");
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

console.log(fails ? "✗ " + fails + " échec(s)" : "✓ moteur des faits numériques : 6 parties");
process.exit(fails ? 1 : 0);
