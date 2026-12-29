/* « Je distingue les homophones » : règles du moteur (homophones.js), avec une horloge de test.
   Règles pures, aucun navigateur, aucun serveur :   node tools/test_homophones_moteur.js

   M1  réglages : valeurs du Zoo, bornes, héritage clé par clé élève > classe > général, rien d’enregistré sans réglage ;
   M2  familles : ordre, familles éteintes, une famille n’en bloque jamais une autre ;
   M3  contenu : retirer, modifier, ajouter une phrase, par classe et par élève, rétablir les originaux ; validation du formulaire ;
   M4  banque trop petite : série raccourcie sans répétition, famille mise de côté sous 4 phrases, rien n’est perdu ;
   M5  série : 10 questions, formes équilibrées, phrases pas encore vues d’abord, deux séries de suite différentes ;
   M6  diagnostic : 4 questions par famille, sans mélange de notes, 4/4 à confirmer, 3/4 à consolider, 2/4 ou moins à travailler,
       non testé distinct, jamais d’acquis ni de moyenne globale ;
   M7  validation : 80 % sur deux séries distinctes (entraînement puis évaluation sans aide), 7/10 ne valide pas, seuils modifiables ;
   M8  4/4 au diagnostic : il ne compte JAMAIS comme une série réussie ; il fait seulement passer l’astuce (entrée directe sans aide) ;
       diagnostic parfait + première série réussie = pas encore acquis, deuxième série réussie = acquis ; réglages 1 et 3 séries respectés ;
       série ratée après un diagnostic parfait = retour à l’astuce ; le bilan d’un diagnostic n’est jamais une réussite (aucune récompense) ;
   M9  révisions espacées 3, 7, 21 jours (horloge de test), délais modifiables, révision ratée = famille à retravailler puis replanifiée ;
   M10 choix automatique : révision due > fragile ou en cours > à consolider > non testée > à confirmer ; jamais deux fois de suite la même
       famille s’il y a autre chose ; rien à faire = rien de proposé ;
   M11 famille choisie par l’enseignant (exercice donné) : travaillée tout de suite, sans diagnostic ;
   M12 reprise : série quittée reprise au même endroit, abandonnée après 12 heures ou si une phrase a disparu ;
   M13 mémoire : nettoyage des données abîmées, bornes de l’historique, suivi des 19 familles ;
   M14 phrase à écouter (sayGap) : sur les 456 phrases, ce qui est dit ne contient ni le trou ni la réponse ; trou en tête ou en fin de
       phrase, mot incomplet (« termin__ »), élision (« D’__ »), trait d’union, phrase de l’enseignant. */
"use strict";
const assert = require("node:assert/strict");
const path = require("node:path");
const H = require(path.join(__dirname, "..", "homophones.js"));

let fails = 0, n = 0;
function cas(id, label, fn) {
  n++;
  try { fn(); console.log("  ✓ " + id + " " + label); }
  catch (e) { fails++; console.log("  ✗ " + id + " " + label + "\n      " + String(e && e.stack || e).split("\n").slice(0, 7).join("\n      ")); }
}
const J = v => JSON.parse(JSON.stringify(v));
const DAY = 86400000, T0 = new Date(2027, 0, 11, 9, 0, 0).getTime();   // lundi 11 janvier 2027, 9 h (horloge de test)
function rnd(seed) { let s = seed || 7; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
// Joue la série proposée : good = nombre de premières réponses justes (ou fonction (question, i) → booléen).
function play(P, S, now, good, opt) {
  const p = H.pick(P, S, now, opt);
  if (!p) return null;
  const run = H.build(P, S, p, now, rnd(now % 9973 + 3));
  run.q.forEach((q, i) => H.answer(P, typeof good === "function" ? good(q, i) : i < good, now));
  const res = H.finish(P, S, now);
  res.plan = p; res.q = run.q;
  return res;
}
const blank = () => H.progressClean(null);
const S0 = H.scope(null);
const only = ids => H.scope(H.clean({ gen: { off: Object.fromEntries(H.IDS.filter(x => ids.indexOf(x) < 0).map(x => [x, 1])) } }));

console.log("« Je distingue les homophones » : moteur");
cas("M1", "réglages : valeurs du Zoo, bornes, héritage élève > classe > général", () => {
  assert.deepEqual([S0.n, S0.pct, S0.series, S0.rev, S0.reward], [10, 80, 2, [3, 7, 21], true]);
  assert.deepEqual(S0.order, H.IDS);
  assert.equal(H.out(null), undefined, "rien réglé = rien d’enregistré");
  assert.equal(H.out({ gen: { order: H.IDS.slice(), off: {} } }), undefined, "ordre habituel = rien d’enregistré");
  const cfg = H.clean({ gen: { n: 8, pct: 70 }, classes: { c1: { n: 12, rev: [2, 5] } }, students: { s1: { pct: 90, series: 3, reward: false } } });
  const g = H.scope(cfg), c = H.scope(cfg, "c1"), s = H.scope(cfg, "c1", "s1"), other = H.scope(cfg, "c2", "s9");
  assert.deepEqual([g.n, g.pct, g.series, g.rev], [8, 70, 2, [3, 7, 21]]);
  assert.deepEqual([c.n, c.pct, c.rev], [12, 70, [2, 5]]);
  assert.deepEqual([s.n, s.pct, s.series, s.rev, s.reward], [12, 90, 3, [2, 5], false]);
  assert.deepEqual([other.n, other.pct, other.reward], [8, 70, true], "une autre classe garde le réglage général");
  assert.deepEqual([s.from.n, s.from.pct, s.from.series, s.from.order], ["class", "student", "student", "zoo"]);
  const b = H.scope(H.clean({ gen: { n: 99, pct: 3, series: 0, rev: [0, 500, 7, 7, "x"] } }));
  assert.deepEqual([b.n, b.pct, b.series, b.rev], [20, 50, 1, [7, 180]]);
  assert.deepEqual(H.scope(H.clean({ gen: { rev: [] } })).rev, [], "aucune révision possible");
  assert.deepEqual(H.clean("n’importe quoi"), { v: 1, gen: {}, classes: {}, students: {} });
});
cas("M2", "familles : ordre, familles éteintes, indépendance", () => {
  const cfg = H.clean({ gen: { order: ["ou-ou", "a-a", "inconnue", "a-a"], off: { "et-est": 1, zzz: 1 } }, students: { s1: { off: {} }, s2: { order: H.IDS.slice() } } });
  const S = H.scope(cfg);
  assert.deepEqual(S.order.slice(0, 3), ["ou-ou", "a-a", "et-est"], "les familles oubliées sont remises à la suite");
  assert.equal(S.order.length, 19);
  assert.equal(H.active(S).length, 18); assert.ok(H.active(S).indexOf("et-est") < 0);
  assert.equal(H.active(H.scope(cfg, null, "s1")).length, 19, "un élève peut tout rallumer");
  assert.deepEqual(H.scope(cfg, null, "s2").order, H.IDS, "un élève peut retrouver l’ordre habituel");
  // indépendance : une famille en échec n’empêche pas les autres ; une famille éteinte garde sa mémoire
  const P = blank(); P.fam["ou-ou"] = { st: "work", w: 0, ri: 0, s: [{ id: 1, ok: 2, n: 10, k: "t", win: 0 }], seen: [] }; P.last = "ou-ou";
  assert.deepEqual(H.pick(P, S, T0).fams, ["a-a", "son-sont"], "les autres familles restent proposées");
  P.fam["et-est"] = { st: "ok", m: T0, w: 2, ri: 0, due: T0, s: [], seen: [] };
  assert.equal(H.rows(P, S, T0 + DAY).filter(r => r.id === "et-est")[0].off, true);
  assert.equal(H.rows(P, S, T0 + DAY).filter(r => r.id === "et-est")[0].st, "ok", "mémoire gardée");
  assert.ok(H.pick(P, S, T0 + 30 * DAY).fams.indexOf("et-est") < 0, "une famille éteinte n’est jamais proposée");
});
cas("M3", "contenu : retirer, modifier, ajouter, par classe et par élève, rétablir ; validation", () => {
  assert.equal(H.bank(S0, "et-est").length, 24);
  const add = H.newId("et-est");
  assert.match(add, /^et-est:x[a-z0-9]+$/);
  const cfg = H.clean({
    gen: { items: { "et-est": { drop: ["et-est:1", "et-est:999", "son-sont:1"], edit: { "et-est:2": ["Léa range ses feutres __ sa trousse.", 0], "et-est:3": ["sans trou.", 0] }, add: [[add, "Le lion __ le roi du zoo.", 1], ["mauvais", "Le lion __ là.", 1]] } } },
    classes: { c1: { items: { "et-est": { drop: ["et-est:5"] } } } },
    students: { s1: { items: { "a-a": { add: [[H.newId("a-a"), "Il __ soif.", 0]] } } } } });
  const g = H.bank(H.scope(cfg), "et-est");
  assert.equal(g.length, 24, "une retirée, une ajoutée");
  assert.ok(!g.some(q => q.id === "et-est:1"));
  assert.equal(g.filter(q => q.id === "et-est:2")[0].t, "Léa range ses feutres __ sa trousse.");
  assert.equal(g.filter(q => q.id === "et-est:3")[0].t, "Le chat dort __ le chien joue.", "une modification invalide est ignorée");
  assert.deepEqual(g.filter(q => q.own === 2).map(q => [q.id, q.a]), [[add, 1]]);
  const c = H.bank(H.scope(cfg, "c1"), "et-est");
  assert.equal(c.length, 23); assert.ok(c.some(q => q.id === "et-est:1"), "la classe a sa propre liste pour cette famille");
  const s = H.scope(cfg, "c1", "s1");
  assert.equal(H.bank(s, "a-a").length, 25); assert.equal(H.bank(s, "et-est").length, 23, "l’élève hérite de sa classe pour les autres familles");
  assert.deepEqual([s.itemsFrom["a-a"], s.itemsFrom["et-est"], s.itemsFrom["ou-ou"]], ["student", "class", "zoo"]);
  delete cfg.classes.c1.items;
  assert.equal(H.bank(H.scope(H.clean(cfg), "c1"), "et-est").length, 24, "rétablir = retirer sa liste : on retrouve celle du dessus");
  delete cfg.gen.items;
  assert.deepEqual(H.bank(H.scope(H.clean(cfg)), "et-est").map(q => q.t), H.fam("et-est").items.map(r => r[3]), "originaux retrouvés");
  // validation du formulaire
  assert.equal(H.check("et-est", "Le chat __ noir.", 1), "");
  assert.equal(H.check("et-est", "Le chat _ noir.", 1), "", "un seul tiret bas est accepté");
  assert.equal(H.norm("  L'ours  ___  dort. "), "L’ours __ dort.");
  assert.match(H.check("et-est", "", 0), /Écrivez/);
  assert.match(H.check("et-est", "Le chat est noir.", 1), /trou/);
  assert.match(H.check("et-est", "Le __ chat __ noir.", 1), /Un seul trou/);
  assert.match(H.check("et-est", "Le chat __ noir", 1), /point/);
  assert.match(H.check("et-est", "Le chat __ noir.", 2), /bonne réponse/);
  assert.match(H.check("et-est", "Le chat __ noir.", "1"), /bonne réponse/);
  assert.match(H.check("et-est", "__ .", 0), /trop courte/);
  assert.match(H.check("zzz", "Le chat __ noir.", 0), /inconnue/);
  // classe : « {} » pour une famille = les phrases du Zoo, même si le réglage général a les siennes (annuler le seul changement hérité)
  const k = H.clean({ gen: { items: { "ou-ou": { add: [["ou-ou:xa", "Tu viens __ pas ?", 0]] } } }, classes: { c1: { items: { "ou-ou": {} } } } });
  assert.deepEqual([H.bank(H.scope(k, null, null), "ou-ou").length, H.bank(H.scope(k, "c2", null), "ou-ou").length, H.bank(H.scope(k, "c1", null), "ou-ou").length, H.bank(H.scope(k, "c1", "e1"), "ou-ou").length], [25, 25, 24, 24]);
  assert.deepEqual(H.out(k).classes.c1.items, { "ou-ou": {} }, "gardé à l’enregistrement");
  assert.equal(H.clean({ gen: { items: { "ou-ou": {} } } }).gen.items, undefined, "sans objet au niveau général");
});
cas("M4", "banque trop petite : série raccourcie, famille mise de côté, rien n’est perdu", () => {
  const ids = H.fam("ou-ou").items.map(r => "ou-ou:" + r[0]);
  const few = H.scope(H.clean({ gen: { items: { "ou-ou": { drop: ids.slice(0, 18) } } } }));
  assert.deepEqual([H.bank(few, "ou-ou").length, H.bankInfo(few, "ou-ou").short, H.bankInfo(few, "ou-ou").dead], [6, true, false]);
  assert.deepEqual(H.bankInfo(few, "ou-ou").miss, ["ou"], "forme sans phrase signalée");
  const P = blank();
  const res = play(P, few, T0, 99, { fam: "ou-ou" });
  assert.equal(res.n, 6, "série de 6 : aucune phrase répétée");
  assert.equal(new Set(res.q.map(q => q[1])).size, 6);
  const dead = H.scope(H.clean({ gen: { items: { "ou-ou": { drop: ids.slice(0, 21) } } } }));
  assert.equal(H.bankInfo(dead, "ou-ou").dead, true);
  assert.equal(H.pick(P, dead, T0, { fam: "ou-ou" }), null, "famille mise de côté");
  const Q = blank(); Q.fam["ou-ou"] = J(P.fam["ou-ou"]);
  for (let i = 0; i < 40; i++) { const p = H.pick(Q, dead, T0 + i); if (!p) break; assert.ok(p.fams.indexOf("ou-ou") < 0); play(Q, dead, T0 + i, 99); }
  assert.deepEqual(Q.fam["ou-ou"], P.fam["ou-ou"], "la mémoire de la famille mise de côté n’est pas touchée");
  assert.equal(H.rows(Q, dead, T0).filter(r => r.id === "ou-ou")[0].dead, true);
  assert.equal(H.bank(S0, "ou-ou").length, 24, "les phrases du Zoo ne sont jamais modifiées");
});
cas("M5", "série : 10 questions, formes équilibrées, phrases nouvelles d’abord", () => {
  H.IDS.forEach(id => {
    const P = blank(), nf = H.fam(id).forms.length;
    const run = H.build(P, S0, { mode: "train", fams: [id] }, T0, rnd(11));
    assert.equal(run.q.length, 10, id);
    assert.equal(new Set(run.q.map(q => q[1])).size, 10, id + " : pas de répétition");
    const per = H.fam(id).forms.map(() => 0);
    run.q.forEach((q, i) => per[H.question(S0, run, i).it.a]++);
    assert.ok(Math.max.apply(null, per) - Math.min.apply(null, per) <= 1, id + " : " + per.join("/") + " (" + nf + " formes)");
    const lv = run.q.map((q, i) => H.question(S0, run, i).it.d);
    assert.deepEqual(lv, lv.slice().sort(), id + " : les plus simples d’abord");
  });
  const P = blank();
  const a = play(P, S0, T0, 10, { fam: "a-a" }), b = play(P, S0, T0 + 1000, 10, { fam: "a-a" });
  assert.equal(a.q.filter(q => b.q.some(x => x[1] === q[1])).length, 0, "deux séries de suite : vingt phrases différentes");
  const c = play(P, S0, T0 + 2000, 10, { fam: "a-a" });
  const old = a.q.slice(0, 6).map(q => q[1]);
  assert.ok(c.q.filter(q => a.q.concat(b.q).every(x => x[1] !== q[1])).length === 4, "les 4 dernières phrases jamais vues sont prises");
  assert.ok(old.length === 6);
});
cas("M6", "diagnostic : 4 questions par famille, statuts séparés, jamais d’acquis", () => {
  const P = blank();
  const p = H.pick(P, S0, T0);
  assert.deepEqual([p.mode, p.fams], ["diag", ["et-est", "son-sont"]], "les familles les plus courantes d’abord");
  const res = play(P, S0, T0, q => q[0] === "et-est");     // 4/4 sur la première, 0/4 sur la seconde
  assert.equal(res.n, 8);
  assert.deepEqual(res.fams.map(f => [f.id, f.ok, f.n, f.st, f.win]), [["et-est", 4, 4, "confirm", false], ["son-sont", 0, 4, "work", false]]);
  assert.equal(res.win, false, "un diagnostic n’est ni réussi ni raté");
  assert.equal(res.pct, undefined, "pas de moyenne globale");
  assert.equal(P.fam["et-est"].m, undefined, "4/4 n’est pas une maîtrise définitive");
  assert.equal(H.status(P, S0, "et-est", T0).label, "À confirmer");
  assert.equal(H.status(P, S0, "son-sont", T0).label, "Fragile");
  assert.equal(H.status(P, S0, "a-a", T0).label, "À découvrir", "non testé distinct");
  assert.equal(H.status(P, S0, "a-a", T0).d, null);
  const Q = blank(); let k = 0;
  play(Q, S0, T0, q => q[0] === "et-est" ? k++ < 3 : false);
  assert.deepEqual([Q.fam["et-est"].d.slice(0, 2), Q.fam["et-est"].st], [[3, 4], "consol"]);
  assert.equal(H.status(Q, S0, "et-est", T0).label, "À consolider");
  let j = 0; const R = blank();
  play(R, S0, T0, q => q[0] === "et-est" ? j++ < 2 : true);
  assert.equal(R.fam["et-est"].st, "work", "2/4 = à travailler");
  // chaque famille testée reçoit ses 4 questions, équilibrées entre ses formes
  const run = H.build(blank(), S0, { mode: "diag", fams: ["mes-mais", "on-ont"] }, T0, rnd(5));
  assert.equal(run.q.filter(q => q[0] === "mes-mais").length, 4); assert.equal(run.q.filter(q => q[0] === "on-ont").length, 4);
  assert.equal(new Set(run.q.filter(q => q[0] === "mes-mais").map((q) => H.bank(S0, "mes-mais").find(x => x.id === q[1]).a)).size, 4, "les 4 formes sont testées");
  // un diagnostic ne réécrit jamais une famille déjà travaillée
  const W = blank(); W.fam["et-est"] = { st: "work", w: 0, ri: 0, s: [{ id: 1, ok: 5, n: 10, k: "t", win: 0 }], seen: [] };
  W.run = { id: T0, m: "diag", f: ["et-est"], q: H.bank(S0, "et-est").slice(0, 4).map(x => ["et-est", x.id]), r: [1, 1, 1, 1], ts: T0 };
  H.finish(W, S0, T0);
  assert.equal(W.fam["et-est"].st, "work"); assert.equal(W.fam["et-est"].d, undefined);
});
cas("M7", "validation : 80 % sur deux séries distinctes ; seuils modifiables", () => {
  const S = only(["son-sont"]), P = blank();
  play(P, S, T0, 0);                                         // diagnostic 0/4
  assert.equal(H.pick(P, S, T0).mode, "train");
  let r = play(P, S, T0 + 1, 7);
  assert.deepEqual([r.win, r.fams[0].st], [false, "work"], "7/10 ne valide pas");
  r = play(P, S, T0 + 2, 8);
  assert.deepEqual([r.mode, r.win, r.fams[0].st], ["train", true, "confirm"], "8/10 : première série réussie");
  assert.deepEqual([H.status(P, S, "son-sont", T0).wins, H.status(P, S, "son-sont", T0).need], [1, 2]);
  assert.equal(P.fam["son-sont"].m, undefined, "une seule série ne valide pas");
  assert.equal(H.pick(P, S, T0 + 3).mode, "eval", "la deuxième est une évaluation sans aide");
  r = play(P, S, T0 + 3, 6);
  assert.deepEqual([r.mode, r.win, r.fams[0].st], ["eval", false, "work"]);
  assert.equal(H.pick(P, S, T0 + 4).mode, "train", "évaluation ratée : retour à l’entraînement");
  r = play(P, S, T0 + 4, 9); assert.equal(r.fams[0].st, "confirm");
  r = play(P, S, T0 + 5, 8);
  assert.deepEqual([r.mode, r.win, r.fams[0].st, r.fams[0].was], ["eval", true, "ok", "confirm"]);
  assert.equal(H.status(P, S, "son-sont", T0 + 5).label, "✓ Acquis");
  assert.deepEqual(P.fam["son-sont"].s.map(x => x.k + x.win), ["t0", "t1", "e0", "t1", "e1"], "historique des séries, première réponse seulement");
  assert.equal(new Set(P.fam["son-sont"].s.map(x => x.id)).size, 5, "séries distinctes");
  // seuils modifiables : 3 séries à 100 %
  const S3 = H.scope(H.clean({ gen: { series: 3, pct: 100, n: 6, off: only(["a-a"]).off } })), Q = blank();
  play(Q, S3, T0, 0);
  assert.equal(play(Q, S3, T0 + 1, 5).win, false, "5/6 ne suffit pas à 100 %");
  assert.equal(play(Q, S3, T0 + 2, 6).fams[0].st, "consol"); assert.equal(play(Q, S3, T0 + 3, 6).fams[0].st, "confirm");
  const last = play(Q, S3, T0 + 4, 6);
  assert.deepEqual([last.mode, last.n, last.fams[0].st], ["eval", 6, "ok"]);
  // une seule série demandée : un entraînement réussi suffit
  const S1 = H.scope(H.clean({ gen: { series: 1, off: only(["a-a"]).off } })), R = blank();
  play(R, S1, T0, 0); assert.equal(play(R, S1, T0 + 1, 8).fams[0].st, "ok");
});
cas("M8", "4/4 au diagnostic : jamais une série réussie ; deux séries réellement réussies restent demandées", () => {
  const S = only(["ou-ou"]), P = blank();
  let r = play(P, S, T0, 4);                                  // diagnostic parfait
  assert.deepEqual([r.mode, r.win, r.ok, r.n], ["diag", false, 4, 4], "un diagnostic n’est jamais une série gagnée (pas de récompense)");
  let st = H.status(P, S, "ou-ou", T0);
  assert.deepEqual([st.st, st.wins, st.need, st.label], ["confirm", 0, 2, "À confirmer"], "4/4 : présumé acquis, 0 série sur 2");
  assert.equal(P.fam["ou-ou"].s.length, 0, "le diagnostic n’est pas rangé dans les séries");
  assert.equal(H.pick(P, S, T0).mode, "eval", "point d’entrée : l’astuce est passée, série sans aide");
  r = play(P, S, T0 + 1, 9);                                  // première série réussie
  assert.deepEqual([r.mode, r.n, r.win, r.fams[0].st], ["eval", 10, true, "confirm"], "diagnostic parfait + UNE série réussie : pas encore acquis");
  st = H.status(P, S, "ou-ou", T0 + 1);
  assert.deepEqual([st.st, st.wins, st.need], ["confirm", 1, 2]); assert.equal(P.fam["ou-ou"].m, undefined);
  assert.equal(H.summary(P, S, T0 + 1).ok, 0);
  assert.equal(H.pick(P, S, T0 + 2).mode, "eval", "la deuxième série est encore sans aide");
  r = play(P, S, T0 + 2, 8);                                  // deuxième série réussie
  assert.deepEqual([r.mode, r.win, r.fams[0].st, r.fams[0].was], ["eval", true, "ok", "confirm"], "deuxième série réussie : acquis");
  assert.deepEqual(P.fam["ou-ou"].s.map(x => x.k + x.win + ":" + x.n), ["e1:10", "e1:10"], "deux séries de 10 réellement jouées");
  assert.equal(new Set(P.fam["ou-ou"].s.map(x => x.id)).size, 2, "deux séries distinctes");
  // sous le seuil (7/10) : la série ne compte pas, même après un diagnostic parfait
  const U = blank(); play(U, S, T0, 4);
  assert.deepEqual([play(U, S, T0 + 1, 7).win, H.status(U, S, "ou-ou", T0 + 1).wins], [false, 0]);
  // première série ratée après un diagnostic parfait : retour à l’astuce (entraînement), puis deux réussites
  const Q = blank(); play(Q, S, T0, 4);
  assert.equal(play(Q, S, T0 + 1, 5).fams[0].st, "work");
  assert.equal(H.pick(Q, S, T0 + 2).mode, "train");
  assert.equal(play(Q, S, T0 + 2, 10).fams[0].st, "confirm"); assert.equal(Q.fam["ou-ou"].m, undefined);
  assert.equal(play(Q, S, T0 + 3, 10).fams[0].st, "ok");
  // deuxième série ratée après une première réussie : la réussite est gardée, l’astuce revient, puis la dernière série
  const V = blank(); play(V, S, T0, 4); play(V, S, T0 + 1, 10);
  assert.equal(play(V, S, T0 + 2, 3).fams[0].st, "work");
  assert.deepEqual([H.pick(V, S, T0 + 3).mode, H.status(V, S, "ou-ou", T0 + 3).wins], ["train", 1]);
  assert.equal(play(V, S, T0 + 3, 9).fams[0].st, "confirm"); assert.equal(play(V, S, T0 + 4, 9).fams[0].st, "ok");
  // réglage « 3 séries » : trois séries réussies, même après un diagnostic parfait
  const S3 = H.scope(H.clean({ gen: { series: 3, off: S.off } })), W = blank();
  play(W, S3, T0, 4);
  assert.deepEqual([play(W, S3, T0 + 1, 10).fams[0].st, play(W, S3, T0 + 2, 10).fams[0].st], ["confirm", "confirm"]);
  assert.deepEqual([H.status(W, S3, "ou-ou", T0 + 2).wins, H.status(W, S3, "ou-ou", T0 + 2).need], [2, 3]);
  assert.equal(play(W, S3, T0 + 3, 10).fams[0].st, "ok");
  // réglage « 1 série » : une série réellement réussie reste demandée après un diagnostic parfait
  const S1 = H.scope(H.clean({ gen: { series: 1, off: S.off } })), X = blank();
  play(X, S1, T0, 4);
  assert.deepEqual([H.status(X, S1, "ou-ou", T0).st, H.status(X, S1, "ou-ou", T0).need], ["confirm", 1]); assert.equal(X.fam["ou-ou"].m, undefined);
  assert.equal(play(X, S1, T0 + 1, 8).fams[0].st, "ok");
  // seuil « 100 % » respecté après un diagnostic parfait
  const S100 = H.scope(H.clean({ gen: { pct: 100, off: S.off } })), Y = blank();
  play(Y, S100, T0, 4);
  assert.equal(play(Y, S100, T0 + 1, 9).win, false); assert.equal(H.status(Y, S100, "ou-ou", T0 + 1).wins, 0);
  // un diagnostic à 3/4 ou moins : astuce et entraînement d’abord, comme avant
  const C = blank(); play(C, S, T0, 3);
  assert.deepEqual([H.status(C, S, "ou-ou", T0).st, H.status(C, S, "ou-ou", T0).need, H.pick(C, S, T0).mode], ["consol", 2, "train"]);
});
cas("M9", "révisions espacées 3, 7, 21 jours ; délais modifiables ; révision ratée", () => {
  const S = only(["a-a"]), P = blank();
  play(P, S, T0, 4); play(P, S, T0 + 1, 10);
  assert.equal(P.fam["a-a"].due, undefined, "pas de révision prévue avant la deuxième série réussie");
  play(P, S, T0 + 2, 10);
  const day0 = new Date(T0); day0.setHours(0, 0, 0, 0);
  assert.equal(P.fam["a-a"].due, day0.getTime() + 3 * DAY, "première révision dans 3 jours");
  assert.equal(H.pick(P, S, T0 + 2 * DAY), null, "rien à faire avant la date");
  assert.match(H.dueText(H.status(P, S, "a-a", T0 + DAY), T0 + DAY), /^Révision le 14\/01$/);
  let p = H.pick(P, S, T0 + 3 * DAY);
  assert.deepEqual([p.mode, p.fams], ["rev", ["a-a"]]);
  assert.equal(H.status(P, S, "a-a", T0 + 3 * DAY).late, true);
  let r = play(P, S, T0 + 3 * DAY, 8);
  assert.deepEqual([r.mode, r.win, r.fams[0].st], ["rev", true, "ok"]);
  assert.equal(P.fam["a-a"].due, day0.getTime() + 10 * DAY, "puis 7 jours après");
  assert.equal(H.pick(P, S, T0 + 9 * DAY), null);
  r = play(P, S, T0 + 12 * DAY, 10);
  assert.equal(P.fam["a-a"].due, day0.getTime() + 33 * DAY, "puis 21 jours après la révision faite");
  r = play(P, S, T0 + 40 * DAY, 10);
  assert.deepEqual([P.fam["a-a"].due, H.status(P, S, "a-a", T0 + 99 * DAY).done], [0, true]);
  assert.equal(H.dueText(H.status(P, S, "a-a", T0 + 99 * DAY)), "Révisions terminées");
  assert.equal(H.pick(P, S, T0 + 400 * DAY), null, "plus de révision après la dernière");
  // révision ratée : la famille repart à l’entraînement, puis évaluation, puis révisions replanifiées depuis le début
  const Q = blank(); play(Q, S, T0, 4); play(Q, S, T0 + 1, 10); play(Q, S, T0 + 2, 10);
  r = play(Q, S, T0 + 5 * DAY, 4);
  assert.deepEqual([r.mode, r.win, r.fams[0].st, r.fams[0].was], ["rev", false, "work", "ok"]);
  assert.equal(Q.fam["a-a"].m, undefined); assert.equal(H.status(Q, S, "a-a", T0 + 5 * DAY).label, "Fragile");
  assert.equal(H.pick(Q, S, T0 + 5 * DAY + 1).mode, "train");
  play(Q, S, T0 + 5 * DAY + 1, 9); r = play(Q, S, T0 + 5 * DAY + 2, 9);
  assert.deepEqual([r.mode, r.fams[0].st, Q.fam["a-a"].due], ["eval", "ok", day0.getTime() + 8 * DAY]);
  // délais modifiables ; sans révision
  const S2 = H.scope(H.clean({ gen: { rev: [1, 2], off: S.off } })), R = blank();
  play(R, S2, T0, 4); play(R, S2, T0 + 1, 10); play(R, S2, T0 + 2, 10);
  assert.equal(R.fam["a-a"].due, day0.getTime() + DAY);
  play(R, S2, T0 + DAY, 10); assert.equal(R.fam["a-a"].due, day0.getTime() + 3 * DAY);
  play(R, S2, T0 + 3 * DAY, 10); assert.equal(R.fam["a-a"].due, 0);
  const S3 = H.scope(H.clean({ gen: { rev: [], off: S.off } })), N = blank();
  play(N, S3, T0, 4); play(N, S3, T0 + 1, 10); play(N, S3, T0 + 2, 10);
  assert.deepEqual([N.fam["a-a"].st, N.fam["a-a"].due, H.status(N, S3, "a-a", T0).done], ["ok", 0, true]);
});
cas("M10", "choix automatique : priorités, jamais deux fois de suite la même famille", () => {
  const S = only(["et-est", "son-sont", "a-a", "on-ont", "mes-mais"]), P = blank();
  const mk = (st, extra) => Object.assign({ st: st, w: 0, ri: 0, s: [], seen: [] }, extra || {});
  P.fam["et-est"] = mk("confirm", { d: [4, 4, T0] });
  P.fam["son-sont"] = mk("consol", { d: [3, 4, T0] });
  P.fam["a-a"] = mk("work", { d: [1, 4, T0] });
  P.fam["on-ont"] = mk("ok", { m: T0, w: 2, due: T0 + DAY });
  assert.deepEqual(H.pick(P, S, T0), { mode: "train", fams: ["a-a"] }, "fragile d’abord");
  assert.deepEqual(H.pick(P, S, T0 + 2 * DAY), { mode: "rev", fams: ["on-ont"] }, "révision due avant tout");
  P.last = "a-a";
  assert.deepEqual(H.pick(P, S, T0), { mode: "train", fams: ["son-sont"] }, "pas deux fois de suite la même : à consolider");
  P.fam["son-sont"] = mk("ok", { m: T0, w: 2, due: 0 });
  assert.deepEqual(H.pick(P, S, T0), { mode: "eval", fams: ["et-est"] }, "puis une famille à confirmer (elle sert aussi à l’alternance)");
  P.sd = 3;
  assert.deepEqual(H.pick(P, S, T0), { mode: "diag", fams: ["mes-mais"] }, "toutes les 3 séries : un diagnostic s’il reste une famille pas testée");
  delete P.sd;
  P.fam["et-est"] = mk("ok", { m: T0, w: 2, due: 0 });
  assert.deepEqual(H.pick(P, S, T0), { mode: "diag", fams: ["mes-mais"] }, "rien d’autre que la famille d’avant : une famille pas encore testée");
  P.fam["mes-mais"] = mk("ok", { m: T0, w: 2, due: 0 });
  assert.deepEqual(H.pick(P, S, T0), { mode: "train", fams: ["a-a"] }, "seule famille en cours : on la reprend");
  P.fam["a-a"] = mk("ok", { m: T0, w: 2, due: 0 });
  assert.equal(H.pick(P, S, T0), null, "tout est acquis, aucune révision due : rien n’est proposé");
  // deux révisions dues : la plus ancienne d’abord
  P.fam["a-a"].due = T0 - 2 * DAY; P.fam["et-est"].due = T0 - 5 * DAY;
  assert.deepEqual(H.pick(P, S, T0).fams, ["et-est"]);
  // parcours entier d’un élève qui répond toujours juste : les 19 familles sont acquises sans jamais choisir
  const A = blank(); let t = T0, steps = 0;
  while (H.pick(A, S0, t) && steps < 200) { play(A, S0, t, 99); t += 60000; steps++; }
  assert.equal(H.summary(A, S0, t).ok, 19); assert.equal(H.summary(A, S0, t).total, 19);
  assert.equal(steps, 10 + 2 * 19, "10 diagnostics puis DEUX séries réussies par famille (" + steps + " séries)");
  H.IDS.forEach(id => assert.deepEqual(A.fam[id].s.map(x => x.k + x.win), ["e1", "e1"], id + " : deux séries sans aide réussies, pas une"));
  // élève qui se trompe toujours : il n’est jamais enfermé sur une seule famille
  const Z = blank(); t = T0; const seenF = new Set(); let lastF = null, twice = 0;
  for (let i = 0; i < 60; i++) { const r = play(Z, S0, t, 0); t += 60000; if (r.mode !== "diag") { if (r.fams[0].id === lastF) twice++; lastF = r.fams[0].id; } r.fams.forEach(f => seenF.add(f.id)); }
  assert.equal(seenF.size, 19, "toutes les familles sont vues"); assert.equal(twice, 0, "jamais deux séries de suite sur la même famille");
  // élève qui rate toujours UNE famille et réussit tout le reste : les autres avancent, pas de diagnostics en rafale, jamais enfermé
  const Y = blank(); t = T0; let diags = 0, maxDiags = 0, same = 0, prev = null; const log = [];
  for (let i = 0; i < 80 && H.pick(Y, S0, t); i++) {
    const r = play(Y, S0, t, q => q[0] !== "ses-ces"); t += 60000;
    if (r.mode === "diag") { diags++; maxDiags = Math.max(maxDiags, diags); prev = null; }
    else { diags = 0; if (r.fams[0].id === prev && H.summary(Y, S0, t).ok < 18) same++; prev = r.fams[0].id; }
    log.push(r.mode + ":" + r.fams.map(f => f.id).join("+"));
  }
  assert.equal(H.summary(Y, S0, t).ok, 18, "les 18 autres familles sont acquises : " + log.slice(0, 30).join(" | "));
  assert.equal(same, 0, "jamais deux séries de suite sur la famille ratée tant qu’il reste autre chose");
  assert.ok(maxDiags <= 1, "pas de diagnostics en rafale tant qu’une famille est à confirmer (" + maxDiags + " de suite)");
  // une révision due passe avant un diagnostic, même sur la dernière famille travaillée
  const K = blank(); K.fam["et-est"] = mk("ok", { m: T0, w: 2, due: T0 - DAY }); K.last = "et-est";
  assert.deepEqual(H.pick(K, S0, T0), { mode: "rev", fams: ["et-est"] });
  // mémoire abîmée : un nom de propriété n’est pas une famille
  const bad = H.progressClean({ run: { m: "train", f: ["constructor"], q: [["constructor", "x:1"]], r: [] }, last: "toString" });
  assert.ok(!bad.run && !bad.last, "série et famille inconnues écartées");
  assert.equal(H.pick(blank(), S0, T0, { fam: "constructor" }), null);
  assert.equal(H.progressClean({ run: { m: "toString", f: ["et-est"], q: [["et-est", "et-est:1"]], r: [] } }).run, undefined, "mode inconnu écarté");
});
cas("M11", "famille choisie par l’enseignant : travaillée tout de suite", () => {
  const P = blank();
  let p = H.pick(P, S0, T0, { fam: "tout-tous" });
  assert.deepEqual([p.mode, p.fams, p.fx], ["train", ["tout-tous"], 1], "pas de diagnostic : découverte et entraînement");
  let r = play(P, S0, T0, 9, { fam: "tout-tous" });
  assert.equal(r.fams[0].st, "confirm");
  assert.equal(H.pick(P, S0, T0, { fam: "tout-tous" }).mode, "eval");
  r = play(P, S0, T0 + 1, 9, { fam: "tout-tous" }); assert.equal(r.fams[0].st, "ok");
  assert.equal(H.pick(P, S0, T0, { fam: "tout-tous" }).mode, "rev", "famille acquise : une révision");
  // donnée avant l’échéance et réussie : la révision prévue reste à sa date (elle n’est pas sautée) ; ratée : la famille repart au travail
  const due0 = P.fam["tout-tous"].due;
  r = play(P, S0, T0 + 2, 10, { fam: "tout-tous" });
  assert.deepEqual([r.mode, r.win, P.fam["tout-tous"].due, P.fam["tout-tous"].ri], ["rev", true, due0, 0]);
  r = play(P, S0, T0 + 3, 2, { fam: "tout-tous" });
  assert.deepEqual([r.win, r.fams[0].st], [false, "work"]);
  assert.equal(H.pick(P, S0, T0, { fam: "zzz" }), null);
  const off = H.scope(H.clean({ gen: { off: { "tout-tous": 1 } } }));
  assert.equal(H.pick(blank(), off, T0, { fam: "tout-tous" }).mode, "train", "l’enseignant peut donner une famille éteinte du parcours");
});
cas("M12", "reprise : série quittée reprise au même endroit", () => {
  const P = blank();
  const run = H.build(P, S0, H.pick(P, S0, T0), T0, rnd(3));
  H.answer(P, true, T0 + 1000); H.answer(P, false, T0 + 2000); H.answer(P, true, T0 + 3000);
  const saved = H.progressClean(J(P));                       // aller-retour par le serveur
  assert.deepEqual(saved.run, P.run);
  assert.equal(H.runOk(saved, S0, T0 + 3600 * 1000), true);
  assert.equal(saved.run.r.length, 3); assert.equal(H.question(S0, saved.run, 3).i, 3, "reprise à la 4e question");
  assert.equal(H.runOk(saved, S0, T0 + 13 * 3600 * 1000), false, "abandonnée après 12 heures");
  const gone = H.scope(H.clean({ gen: { items: { [run.q[5][0]]: { drop: [run.q[5][1]] } } } }));
  assert.equal(H.runOk(saved, gone, T0 + 1000), false, "une phrase retirée entre-temps : la série est refaite");
  for (let i = 0; i < 20; i++) H.answer(saved, true, T0 + 4000);
  assert.equal(saved.run.r.length, saved.run.q.length, "jamais plus de réponses que de questions");
  const res = H.finish(saved, S0, T0 + 5000);
  assert.equal(res.n, 8); assert.equal(saved.run, undefined); assert.equal(H.finish(saved, S0, T0), null, "une série ne se termine qu’une fois");
});
cas("M13", "mémoire : nettoyage, bornes, suivi des 19 familles", () => {
  const P = H.progressClean({ fam: { "et-est": { st: "zzz", w: 99, s: "x", d: [9] }, zzz: { st: "ok" }, "a-a": { st: "consol", d: [3, 4, T0], s: [{ id: 1, ok: 3, n: 0 }], seen: [1, "a-a:2"] } },
    last: "zzz", run: { m: "train", q: [], f: [] }, tries: -4, loop: { l: 5, x: 0 } });
  assert.deepEqual(Object.keys(P.fam), ["a-a"]); assert.deepEqual(P.fam["a-a"].seen, ["a-a:2"]); assert.deepEqual(P.fam["a-a"].s, []);
  assert.deepEqual([P.last, P.run, P.tries, P.loop], [undefined, undefined, 0, { l: 5 }]);
  assert.equal(H.started(P), true); assert.equal(H.started(blank()), false);
  const Q = blank();
  for (let i = 0; i < 30; i++) play(Q, S0, T0 + i, 0, { fam: "a-a" });
  assert.equal(Q.fam["a-a"].s.length, 12, "historique borné"); assert.ok(Q.fam["a-a"].seen.length <= 40);
  assert.deepEqual(H.progressClean(J(Q)).fam, Q.fam, "aller-retour par le serveur sans perte");
  const rows = H.rows(Q, S0, T0);
  assert.equal(rows.length, 19); assert.deepEqual(rows.map(r => r.id), H.IDS);
  assert.equal(rows.filter(r => r.st === "new").length, 18);
  assert.deepEqual([rows[2].id, rows[2].label, rows[2].last.ok, rows[2].last.n], ["a-a", "Fragile", 0, 10]);
  assert.deepEqual(H.summary(Q, S0, T0), { total: 19, ok: 0, due: 0, work: 1, tested: 1 });
  assert.equal(H.rows(null, S0, T0).length, 19, "élève qui n’a jamais commencé");
});
cas("M14", "phrase à écouter : jamais la réponse, sur les 456 phrases ; trou en tête, en fin, mot incomplet, élision", () => {
  const words = t => t.toLowerCase().split(/[^a-zà-ÿœ0-9’]+/).filter(Boolean);
  let total = 0, lead = 0, tail = 0, glued = 0;
  assert.equal(H.sayGap.length, 1, "la fonction ne reçoit que la phrase à trou : la réponse ne peut pas être dite");
  H.fams().forEach(f => f.items.forEach(it => {
    const t = it[3], s = H.sayGap(t), id = f.id + ":" + it[0], all = s.b + " | " + s.a;
    total++;
    assert.ok(s.b || s.a, id + " : il reste quelque chose à dire");
    assert.ok(!/_/.test(all), id + " : le trou n’est pas lu");
    assert.ok(!/[«»]/.test(all), id + " : pas de guillemets à lire");
    const own = words(t.replace(/[A-Za-zÀ-ÿœŒ’]*__[A-Za-zÀ-ÿœŒ’]*/, m => /^D’__/.test(m) ? " De " : " "));   // seul mot élidé de la banque : « D’__ » se dit « De »
    assert.deepEqual(words(all), own, id + " : exactement les mots de la phrase, sans le mot à trouver ni un morceau collé au trou");
    f.forms.forEach(fm => {
      const full = H.filled(t, fm.w);
      assert.ok(all.indexOf(full) < 0 && (s.b + " " + s.a) !== full && (s.b + s.a) !== full, id + " : la phrase complétée par « " + fm.w + " » n’est pas dite");
      if (/, /.test(H.spell(fm.w))) assert.ok(all.indexOf(H.spell(fm.w)) < 0, id + " : la forme n’est pas épelée");
    });
    if (!/[A-Za-zÀ-ÿ]/.test(t.split("__")[0])) lead++; if (!s.a) tail++; if (/[A-Za-zÀ-ÿ’]__|__[A-Za-zÀ-ÿ]/.test(t)) glued++;
  }));
  assert.deepEqual([total, lead > 50, tail > 0, glued >= 24], [456, true, true, true], "tous les cas de figure existent dans la banque : " + [total, lead, tail, glued]);
  assert.deepEqual(H.sayGap("Le chat __ noir."), { b: "Le chat", a: "noir." });
  assert.deepEqual(H.sayGap("__ a gagné le match !"), { b: "", a: "a gagné le match !" }, "trou en tête");
  assert.deepEqual(H.sayGap("Pose-le __."), { b: "Pose-le", a: "" }, "trou en fin : rien après");
  assert.deepEqual(H.sayGap("Il a termin__ son dessin."), { b: "Il a", a: "son dessin." }, "mot incomplet : ni « termin » ni sa fin");
  assert.deepEqual(H.sayGap("D’__ viens-tu ?"), { b: "De", a: "viens-tu ?" }, "petit mot élidé devant le trou : dit en entier, jamais épelé");
  assert.deepEqual(H.sayGap("Je crois qu’__ a raison."), { b: "Je crois que", a: "a raison." });
  assert.deepEqual(H.sayGap("Il l’__ vu hier."), { b: "Il", a: "vu hier." }, "« l’ » (le ou la) : pas dit");
  assert.deepEqual(H.sayGap("Ce jour-__, il neigeait."), { b: "Ce jour", a: "il neigeait." }, "trait d’union et virgule autour du trou");
  assert.deepEqual(H.sayGap("« Viens __ ! » dit Tom."), { b: "Viens", a: "dit Tom." }, "guillemets et ponctuation seule");
  assert.deepEqual(H.sayGap("Il dit __ viendra ___ demain."), { b: "", a: "" }, "phrase mal formée (deux trous) : rien n’est dit");
  // phrase de l’enseignant : même règle
  const S = H.scope(H.clean({ gen: { items: { "ou-ou": { add: [["ou-ou:xa1", "Sais-tu __ est rangé le ballon ?", 1]] } } } }));
  const mine = H.bank(S, "ou-ou").filter(x => x.own === 2)[0];
  assert.deepEqual(H.sayGap(mine.t), { b: "Sais-tu", a: "est rangé le ballon ?" });
});

cas("M15", "deux séries distinctes : une série finie ne compte qu’une fois ; la première réponse seule est notée", () => {
  const S = only(["et-est"]), P = blank();
  play(P, S, T0, 0);                                           // diagnostic raté : entraînement
  // série 1 : la question 1 est ratée d’abord ; y répondre de nouveau ne change pas la note
  const p1 = H.pick(P, S, T0 + 1), run1 = H.build(P, S, p1, T0 + 1, rnd(11)), id1 = run1.id;
  H.answer(P, false, T0 + 1);
  const len = P.run.r.length; H.answer(P, true, T0 + 1);       // la réponse suivante va à la question suivante, jamais à la première
  assert.equal(P.run.r[0], 0, "la première réponse (fausse) reste notée"); assert.equal(P.run.r.length, len + 1);
  for (let i = 2; i < run1.q.length; i++) H.answer(P, true, T0 + 1);
  const r1 = H.finish(P, S, T0 + 1);
  assert.deepEqual([r1.ok, r1.n, r1.win], [9, 10, true]);
  const w1 = H.status(P, S, "et-est", T0 + 1).wins;
  assert.equal(w1, 1);
  // la même série ne peut pas être finie deux fois (double appui, page rechargée, bilan réaffiché)
  assert.equal(H.finish(P, S, T0 + 1), null); assert.equal(H.finish(P, S, T0 + 2), null);
  assert.equal(H.status(P, S, "et-est", T0 + 2).wins, 1, "toujours une seule série comptée");
  assert.equal(P.fam["et-est"].m, undefined, "pas acquis avec une seule série");
  // série 2 : une AUTRE série (autre identifiant, questions retirées au sort de nouveau)
  const r2 = play(P, S, T0 + 3, 8);
  assert.notEqual(r2.id, id1, "deux séries, deux identifiants");
  assert.deepEqual([r2.win, r2.fams[0].st], [true, "ok"], "acquis à la deuxième série réellement réussie");
  const hist = P.fam["et-est"].s.filter(x => x.win);
  assert.equal(hist.length, 2); assert.notEqual(hist[0].id, hist[1].id, "les deux réussites viennent de deux séries différentes");
  assert.equal(H.finish(P, S, T0 + 4), null);
});

console.log(fails ? "\n" + fails + " ÉCHEC(S) sur " + n + " cas" : "\nTOUT EST BON : " + n + " cas");
process.exit(fails ? 1 : 0);
