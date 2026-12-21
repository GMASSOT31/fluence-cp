/* Réglage des étapes : moteur générique (etapes.js) et adaptateur des lettres de GS (gs-data.js), sans navigateur.
   Lancer : node tools/test_etapes_moteur.js */
var E = require("../etapes.js").ZooEtapes, G = require("../gs-data.js").ZooGSData, A = require("assert"), n = 0;
function t(name, f) { f(); n++; console.log("ok " + n + " - " + name); }
function plans(key, plan) { var s = {}; s[key] = plan; return G.config({ lecture: { etapes: { steps: s } } }); }
function withIds(plan) { plan = JSON.parse(JSON.stringify(plan)); plan.items.forEach(function (x, i) { x.id = "e00" + i; }); return plan; }
var RECO = withIds(G.etapeReco("prenom")), cfg = plans("prenom", RECO), P = cfg.etapes.steps.prenom, AD = G.ETAPE;
function sst() { return { it: {} }; }
function sig(it) { return E.sigOf(it, AD); }
function play(s, it, ok, no, aid) { return E.record(s, it, sig(it), { ok: ok, aid: !!aid }, no, 1000 + no, { tg: "LEA" }); }

t("plan nettoyé : identifiants stables gardés, obligatoire / révision séparés, fréquence, questions et séries distincts", function () {
  A.deepStrictEqual(P.items.map(function (x) { return x.id + ":" + x.kind + ":" + x.act; }), ["e000:must:cap", "e001:must:cap", "e002:rev:script", "e003:rev:curs"]);
  A.deepStrictEqual([P.items[0].q, P.items[0].need, P.items[0].every], [8, 2, 1]);
  A.deepStrictEqual([P.items[2].q, P.items[2].need, P.items[2].every, P.items[2].after], [6, 1, 2, 1]);
});
t("plan sans passage obligatoire, activité inconnue, identifiant en double : refusés ou nettoyés", function () {
  A.strictEqual(E.planClean({ items: [{ id: "eaaa", act: "script", kind: "rev" }] }, AD), null);
  A.strictEqual(E.planClean({ items: [{ id: "eaaa", act: "zzz", kind: "must" }] }, AD), null);
  var two = E.plansClean({ steps: { prenom: { items: [{ id: "eaaa", act: "cap", kind: "must" }] }, AIORLS: { items: [{ id: "eaaa", act: "cap", kind: "must" }] } } }, AD);
  var ids = [].concat(two.steps.prenom.items, two.steps.AIORLS ? two.steps.AIORLS.items : []).map(function (x) { return x.id; });
  A.strictEqual(new Set(ids).size, ids.length, "un identifiant n’existe qu’une fois");
});
t("sans réglage d’étape : le parcours habituel est strictement le même", function () {
  var a = G.path(G.config(null), "Léa", null, null), b = G.path(G.config({ lecture: { etapes: { steps: {} } } }), "Léa", null, null);
  A.deepStrictEqual(b.map(function (x) { return x.comp + x.step.key; }), a.map(function (x) { return x.comp + x.step.key; }));
  A.strictEqual(a[0].step.key, "prenom-2");
});
t("étape réglée : seuls ses passages obligatoires entrent dans le parcours, clés par identité + empreinte (jamais le rang)", function () {
  var p = G.path(cfg, "Léa", null, null);
  A.deepStrictEqual(p.slice(0, 2).map(function (x) { return x.step.key; }), [E.keyOf(P.items[0], AD), E.keyOf(P.items[1], AD)]);
  A.ok(/^e_e000_/.test(p[0].step.key)); A.strictEqual(p[2].step.plan, undefined, "le groupe suivant garde ses paliers habituels");
  A.ok(!p.some(function (x) { return /^prenom-/.test(x.step.key); }), "les anciens paliers du prénom ne sont plus dans le parcours");
});
t("palier 1 : capitales, 2 choix, lettres du prénom ; palier 2 : d’autres lettres deviennent de VRAIES cibles", function () {
  var all = G.etapeAll(cfg, "Léa")[0], s1 = all.items[0].step, s2 = all.items[1].step;
  A.deepStrictEqual(s1.targets, ["L", "E", "A"]); A.strictEqual(s1.n, 2); A.strictEqual(s1.q, 8);
  A.strictEqual(s2.targets.length, 6); A.strictEqual(s2.extra, 3); A.deepStrictEqual(s2.targets.slice(0, 3), ["L", "E", "A"]);
  var asked = {}; for (var k = 0; k < 40; k++) G.buildSeries(s2, cfg, "cap", false).qs.forEach(function (q) { asked[q.t] = 1; A.strictEqual(q.opts.length, 3); });
  s2.targets.slice(3).forEach(function (L) { A.ok(asked[L], "la lettre ajoutée " + L + " est demandée comme cible"); });
  A.strictEqual(G.buildSeries(s1, cfg, "cap", false).qs.length, 8, "nombre de questions du réglage");
});
t("prénom court (Lou) : « compléter jusqu’à » ajoute des cibles, sans mode codé à part", function () {
  var c2 = plans("prenom", { items: [{ id: "eaaa", act: "cap", kind: "must", c: { n: 2, plus: { m: "upto", n: 6 } } }] });
  A.strictEqual(G.etapeAll(c2, "Lou")[0].items[0].step.targets.length, 6);
  A.strictEqual(G.etapeAll(c2, "Maximilien")[0].items[0].step.extra, 0, "prénom long : rien n’est ajouté");
});
t("acquis : `need` séries réussies DE SUITE ; une ratée remet à zéro ; trois états distincts", function () {
  var s = sst(), it = P.items[0];
  A.strictEqual(E.status(s, it, sig(it)), "nouveau");
  A.strictEqual(play(s, it, true, 1).validated, false); A.strictEqual(E.status(s, it, sig(it)), "revoir");
  play(s, it, false, 1); A.strictEqual(play(s, it, true, 2).validated, false, "la série ratée a remis le compteur à zéro");
  A.strictEqual(play(s, it, true, 2).validated, true); A.strictEqual(E.status(s, it, sig(it)), "acquis");
  A.strictEqual(E.status(s, P.items[1], sig(P.items[1])), "nouveau", "la réussite ne vaut que pour le palier joué");
  A.strictEqual(E.status(s, P.items[3], sig(P.items[3])), "nouveau", "… et pas pour la cursive");
});
t("aide : deux ratées de suite sur un obligatoire ; réussite aidée = aide retirée, rien de compté ; jamais d’aide en révision", function () {
  var s = sst(), it = P.items[0], rv = P.items[2];
  play(s, it, false, 1); A.strictEqual(play(s, it, false, 1).aidOn, true);
  var r = play(s, it, true, 1, true); A.strictEqual(r.aidOff, true); A.strictEqual(r.validated, false); A.strictEqual(E.itOf(s, it, sig(it)).ok, 0);
  play(s, rv, false, 2); A.strictEqual(play(s, rv, false, 4).aidOn, false);
});
t("sortie d’étape : quand les obligatoires sont acquis ; sortir ne valide rien ; révisions dues selon place et fréquence", function () {
  var s = sst(), a = P.items[0], b = P.items[1], sc = P.items[2], cu = P.items[3];
  A.strictEqual(E.mustNext(P, s, 1, AD).id, a.id);
  play(s, a, true, 1); play(s, a, true, 1); A.strictEqual(E.mustNext(P, s, 1, AD).id, b.id);
  play(s, b, true, 1); play(s, b, true, 1); A.strictEqual(E.mustDone(P, s, AD), true);
  A.deepStrictEqual(E.revDue(P, s, 1, AD), [], "pas de révision avant la sortie");
  E.leave(s, "ok", 1, 5000);
  A.strictEqual(E.status(s, cu, sig(cu)), "nouveau", "la cursive n’est pas déclarée acquise par la sortie");
  A.deepStrictEqual(E.revDue(P, s, 1, AD).map(function (x) { return x.id; }), [], "pas le jour de la sortie");
  A.deepStrictEqual(E.revDue(P, s, 2, AD).map(function (x) { return x.id; }), [sc.id], "script à la séance suivante");
  A.deepStrictEqual(E.revDue(P, s, 3, AD).map(function (x) { return x.id; }), [sc.id, cu.id], "cursive deux séances après");
  play(s, sc, false, 2);
  A.deepStrictEqual(E.revDue(P, s, 2, AD), [], "une seule fois par séance");
  A.deepStrictEqual(E.revDue(P, s, 3, AD).map(function (x) { return x.id; }), [cu.id], "script ratée : pas avant 2 séances");
  A.deepStrictEqual(E.revDue(P, s, 4, AD).map(function (x) { return x.id; }), [sc.id, cu.id], "la révision ratée est reproposée");
  play(s, cu, true, 4); A.strictEqual(E.status(s, cu, sig(cu)), "acquis");
  A.deepStrictEqual(E.revDue(P, s, 9, AD).map(function (x) { return x.id; }), [sc.id], "acquise = plus reproposée ; l’autre revient toujours");
});
t("changer la place ou la fréquence d’une révision : aucune reprise de données, même identité, mêmes acquis", function () {
  var s = sst(); P.items.slice(0, 2).forEach(function (it) { play(s, it, true, 1); play(s, it, true, 1); }); E.leave(s, "ok", 1, 1);
  var p2 = JSON.parse(JSON.stringify(RECO)); p2.items[3].after = 1; p2.items[3].every = 1; p2.items.splice(2, 0, p2.items.pop());
  var P2 = plans("prenom", p2).etapes.steps.prenom;
  A.deepStrictEqual(P2.items.map(function (x) { return x.id; }), ["e000", "e001", "e003", "e002"]);
  A.strictEqual(E.keyOf(P2.items[2], AD), E.keyOf(P.items[3], AD), "clé inchangée : fréquence et place n’entrent pas dans l’empreinte");
  A.deepStrictEqual(E.revDue(P2, s, 2, AD).map(function (x) { return x.id; }), ["e003", "e002"]);
  A.strictEqual(E.status(s, P2.items[0], sig(P2.items[0])), "acquis");
});
t("contenu changé : nouvelle clé, l’ancienne réussite reste dans l’historique et n’est PAS reportée", function () {
  var s = sst(), it = P.items[0]; play(s, it, true, 1); play(s, it, true, 1);
  var p2 = JSON.parse(JSON.stringify(RECO)); p2.items[0].c = { n: 4 };
  var it2 = plans("prenom", p2).etapes.steps.prenom.items[0];
  A.notStrictEqual(E.keyOf(it2, AD), E.keyOf(it, AD)); A.strictEqual(E.status(s, it2, sig(it2)), "nouveau");
  A.ok(s.it[it.id].val, "rien n’est effacé tant que l’élève n’a pas rejoué");
  play(s, it2, false, 2);
  A.strictEqual(s.old.length, 1); A.ok(s.old[0].val); A.strictEqual(E.status(s, it2, sig(it2)), "revoir");
  A.strictEqual(E.summary(plans("prenom", p2).etapes.steps.prenom, s, AD)[0].old, true);
});
t("réordonner ou changer les lettres d’un autre groupe ne déplace aucune réussite (clé = lettres du groupe, pas son rang)", function () {
  var g1 = G.config(null).groups[0], pl = { items: [{ id: "eg01", act: "cap", kind: "must", c: { n: 2 } }] }, c1 = plans(g1, pl);
  var k1 = G.etapeAll(c1, "Léa")[0];
  var raw = { lecture: { groups: G.config(null).groups.slice().reverse(), etapes: { steps: {} } } }; raw.lecture.etapes.steps[g1] = pl;
  var k2 = G.etapeAll(G.config(raw), "Léa")[0];
  A.strictEqual(k2.key, k1.key); A.strictEqual(k2.items[0].step.key, k1.items[0].step.key); A.notStrictEqual(k2.group, k1.group);
  A.deepStrictEqual(k2.letters, k1.letters, "le plan suit les mêmes lettres");
});
t("réglage changé pendant une série : la série ne correspond plus → rien ne lui est attribué", function () {
  var it = P.items[0], run = { step: "prenom", id: it.id, sig: sig(it), kind: "must", q: it.q };
  A.strictEqual(E.fits(run, P, AD), true);
  var p2 = JSON.parse(JSON.stringify(RECO)); p2.items[0].c = { n: 3 }; A.strictEqual(E.fits(run, plans("prenom", p2).etapes.steps.prenom, AD), false, "contenu changé");
  p2 = JSON.parse(JSON.stringify(RECO)); p2.items[0].q = 5; A.strictEqual(E.fits(run, plans("prenom", p2).etapes.steps.prenom, AD), false, "longueur changée");
  p2 = JSON.parse(JSON.stringify(RECO)); p2.items.shift(); A.strictEqual(E.fits(run, plans("prenom", p2).etapes.steps.prenom, AD), false, "palier retiré");
  p2 = JSON.parse(JSON.stringify(RECO)); p2.items[0].every = 3; p2.items[0].need = 3; A.strictEqual(E.fits(run, plans("prenom", p2).etapes.steps.prenom, AD), true, "fréquence et séries exigées : la série reste valable");
});
t("fréquence d’un passage obligatoire : « une séance sur deux » laisse passer le suivant, sans jamais bloquer", function () {
  var p2 = JSON.parse(JSON.stringify(RECO)); p2.items[0].every = 2; p2.items[0].need = 3;
  var Q = plans("prenom", p2).etapes.steps.prenom, s = sst();
  play(s, Q.items[0], true, 1);
  A.strictEqual(E.mustNext(Q, s, 1, AD).id, "e000", "même séance : on continue");
  A.strictEqual(E.mustNext(Q, s, 2, AD).id, "e001", "séance suivante : différé, le suivant passe");
  A.strictEqual(E.mustNext(Q, s, 3, AD).id, "e000");
  play(s, Q.items[1], true, 2); play(s, Q.items[1], true, 2);
  A.strictEqual(E.mustNext(Q, s, 2, AD).id, "e000", "seul restant : proposé quand même");
});
t("défi des lettres : capitales reconnues retirées des CAPITALES seulement ; palier vide = dispensé, jamais acquis", function () {
  var d = { done: true, answers: { L: 1, E: 1, A: 1 } }, all = G.etapeAll(cfg, "Léa")[0];
  var cap = { targets: all.items[0].step.targets.slice() }, cu = { targets: all.items[3].step.targets.slice() };
  A.strictEqual(G.diagStep("cap", cap, d), false); A.strictEqual(G.diagStep("curs", cu, d), true); A.deepStrictEqual(cu.targets, ["L", "E", "A"]);
  var p = G.path(cfg, "Léa", d, null);
  A.strictEqual(p[0].step.plan.id, "e001", "le palier 1 n’a plus rien à travailler ; le 2 garde les lettres ajoutées");
  A.deepStrictEqual(p[0].step.targets, all.items[1].step.targets.slice(3));
  var s = sst(); A.strictEqual(E.mustNext(P, s, 1, AD, function (it) { return it.id === "e000"; }).id, "e001");
  A.strictEqual(E.status(s, P.items[0], sig(P.items[0])), "nouveau", "dispensé ≠ acquis");
  var part = { done: false, answers: { L: 1 } }; A.strictEqual(G.path(cfg, "Léa", part, null)[0].step.plan.id, "e000", "défi pas terminé : rien n’est retiré");
});
t("parcours personnalisé (classe ou élève) : il passe avant le réglage d’étape", function () {
  var p = G.path(cfg, "Léa", null, ["cap", "script"]);
  A.ok(!p.some(function (x) { return x.step.plan; })); A.strictEqual(p[0].step.key, "prenom-2");
});
t("étape sortie : ses passages non validés quittent le parcours sans être validés ; les validés restent comptés", function () {
  var items = G.path(cfg, "Léa", null, null), k0 = items[0].step.key, lec = G.lecState(null);
  lec.cap.val[k0] = 1;
  var v = G.etapesView(items, { s: { n: 1, d: "" }, steps: { prenom: { out: 1, by: "passe", os: 1, it: {} } } }, lec);
  A.strictEqual(v.length, items.length - 1); A.strictEqual(v[0].step.key, k0); A.ok(!lec.cap.val[items[1].step.key]);
});
t("séances : une séance = un jour avec au moins une série terminée", function () {
  var st = E.stateClean(null);
  A.strictEqual(E.seance(st, "2026-01-05"), 1); A.strictEqual(E.tick(st, "2026-01-05"), 1); A.strictEqual(E.tick(st, "2026-01-05"), 1);
  A.strictEqual(E.seance(st, "2026-01-05"), 1); A.strictEqual(E.seance(st, "2026-01-06"), 2); A.strictEqual(E.tick(st, "2026-01-09"), 2);
});
t("état de l’élève nettoyé : rien d’inconnu, historique gardé (20 au plus)", function () {
  var st = E.stateClean({ s: { n: 3, d: "2026-01-05" }, steps: { prenom: { out: 5, by: "ok", os: 2, it: { e000: { sig: "abcd", n: 2, ok: 0, ko: 0, last: 2, val: 9, tg: "LEA" }, "bad id": {} }, old: [{ id: "e000", sig: "zzzz", val: 3, n: 4 }] }, "x y": {} } });
  A.strictEqual(st.s.n, 3); A.deepStrictEqual(Object.keys(st.steps), ["prenom"]); A.deepStrictEqual(Object.keys(st.steps.prenom.it), ["e000"]); A.strictEqual(st.steps.prenom.old.length, 1);
});
console.log("TOUS LES ESSAIS DU MOTEUR DES ÉTAPES PASSENT (" + n + ")");
