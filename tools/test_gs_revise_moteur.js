/* « Je révise » (25/12/2026) : règles pures du rebrassage adaptatif des lettres et des sons en GS (gs-revise.js), sans navigateur.
   Profils FICTIFS seulement. Lancer : node tools/test_gs_revise_moteur.js      (EXEMPLES=1 : affiche trois séries d’exemple) */
const assert = require("node:assert/strict");
const D = require("../gs-data").ZooGSData, K = require("../gs-carte").ZooGSCarte, Rv = require("../gs-revise").ZooGSRevise;
global.window = {}; require("../exo-data"); const X = window.ZooExo;
let n = 0; function ok(name) { n++; console.log("OK  " + name); }
function rng(seed) { let a = seed >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const DAY = 86400000, J0 = 20000, cfg = D.config(null), SOUNDS = [{ id: "l", label: "l" }, { id: "on", label: "on" }, { id: "ou", label: "ou" }, { id: "ch", label: "ch" }];
const items = name => D.path(cfg, name, null, null);
/* profil fictif : paliers validés (les « upto » premiers du parcours), journal de séries, cumul de « J’entends » */
function profil(name, upto, series, snd, phono, diag) {
  const its = items(name), st = D.lecState(null);
  its.slice(0, upto).forEach(x => { st[x.comp].val[x.step.key] = 1; });
  return { name, items: its, st, gs: { series: series || [] }, snd: snd || {}, phono: phono || {}, diag: diag || null };
}
function cibles(P, now, rev) { return Rv.targets({ rev: rev || Rv.stateOf(P.gs, P.snd, now), items: P.items, st: P.st, diag: P.diag, capN: cfg.cap.props[0], sounds: SOUNDS, phono: P.phono }); }
const S = (c, day, a, i) => ({ id: "s" + c + day + (i || ""), c, k: "x", ts: day * DAY + (i || 0), a });
const keys = l => l.map(t => t.key);

/* 1. débutant sans historique : rien à réviser, jamais de série inventée */
{
  const P = profil("Léa", 0), T = cibles(P, J0 * DAY);
  assert.equal(T.length, 0); assert.equal(Rv.pick(T, { q: 8 }).list.length, 0);
  ok("débutant sans historique : aucune cible, aucune série");
}
/* 2. seules les notions réellement travaillées sont des cibles */
{
  const P = profil("Léa", 2, [S("cap", J0, "L E A L E A L E A L")]), T = cibles(P, (J0 + 1) * DAY), ks = keys(T);
  assert.deepEqual(ks.sort(), ["cap:A", "cap:E", "cap:L"], "les capitales du prénom validées, rien d’autre");
  /* une réponse observée sans palier validé compte (notion rencontrée) ; une notion jamais vue ne compte pas */
  const P2 = profil("Léa", 2, [S("cap", J0, "L E A"), S("capscript", J0 + 1, "L>E E A")]), k2 = keys(cibles(P2, (J0 + 2) * DAY));
  assert.ok(k2.indexOf("capscript:L") >= 0 && k2.indexOf("script:L") < 0 && k2.indexOf("cap:I") < 0);
  /* son : travaillé s’il a des réponses ou s’il est validé ; un son jamais joué n’est pas une cible */
  const P3 = profil("Léa", 2, [], { on: { p: [5, 3] } }, { done: { l: 1 } }), k3 = keys(cibles(P3, J0 * DAY));
  assert.ok(k3.indexOf("son:on") >= 0 && k3.indexOf("son:l") >= 0 && k3.indexOf("son:ou") < 0 && k3.indexOf("son:ch") < 0);
  /* capitale reconnue au défi (dispensée de ses séries) : cible ; capitale ratée au défi et jamais travaillée : pas une cible */
  const P4 = profil("Léa", 2, [], {}, {}, { M: 1, Z: 0, T: 2 }), k4 = keys(cibles(P4, J0 * DAY));
  assert.ok(k4.indexOf("cap:M") >= 0 && k4.indexOf("cap:T") >= 0 && k4.indexOf("cap:Z") < 0);
  /* l’ordre alphabétique n’est jamais une cible */
  const P5 = profil("Léa", 11, [{ id: "o", c: "ordre", k: "x", ts: J0 * DAY, a: "AEL AEL!" }]);
  assert.ok(keys(cibles(P5, J0 * DAY)).every(k => !/^ordre/.test(k)));
  ok("cibles = notions travaillées (réponse observée, palier validé, défi réussi) ; jamais une notion à venir ; pas l’ordre alphabétique");
}
/* 3. fragilité : faits observés */
{
  const f = h => Rv.grade({ ok: h.split("1").length - 1, ko: h.split("0").length - 1, h }).cls;
  assert.equal(f("1"), "few"); assert.equal(f("11"), "few"); assert.equal(f("111"), "ok");
  assert.equal(f("0"), "frag"); assert.equal(f("10"), "frag"); assert.equal(f("01"), "frag"); assert.equal(f("011"), "frag");
  assert.equal(f("0111"), "ok", "une erreur s’efface après trois réussites de suite");
  assert.equal(f("0011"), "frag"); assert.equal(f("00111"), "ok");
  assert.equal(f("111110"), "frag", "la dernière réponse fausse suffit");
  /* sans ordre connu (sons avant toute révision) : au moins 3 réponses et 30 % d’erreurs */
  assert.equal(Rv.grade({ ok: 5, ko: 3, h: "" }).cls, "frag"); assert.equal(Rv.grade({ ok: 7, ko: 1, h: "" }).cls, "ok"); assert.equal(Rv.grade({ ok: 1, ko: 1, h: "" }).cls, "few");
  assert.equal(Rv.grade({ ok: 0, ko: 0, h: "" }).cls, "few", "palier validé sans détail : ni fragile ni maîtrisé");
  ok("fragile / maîtrisée / pas assez de réponses : règles tenues");
}
/* 4. élève en difficulté sur quelques lettres : elles sont toutes dans la série, le reste est ancien et réussi */
const DIFF = profil("Léa", 14, [
  S("cap", J0, "L E A L E A L E A L"), S("cap", J0 + 1, "L E A L E A L E A L"),
  S("script", J0 + 3, "L>E E A L>A E A L>E E A L"), S("script", J0 + 4, "L E A L>E E A L E A L"),
  S("curs", J0 + 8, "L E>A A L E>L A L E A L"), S("capscript", J0 + 2, "L E A L E A L E A L"), S("scriptcurs", J0 + 6, "L E A L E A L E A L"),
  S("cap", J0 + 10, "I O R S I O R S I O"), S("cap", J0 + 11, "I O R>P S I O R>B S I O")], { on: { p: [9, 7] }, l: { p: [15, 1] } }, { done: { l: 1, on: 1 } });
{
  const now = (J0 + 12) * DAY, T = cibles(DIFF, now), frag = T.filter(t => t.fragile).map(t => t.key).sort();
  assert.deepEqual(frag, ["cap:R", "curs:E", "son:on"], "fragiles = erreurs récentes non effacées (script:L s’est rattrapé avec 3 réussites)");
  for (let s = 1; s <= 30; s++) {
    const P = Rv.pick(T, { q: 8, day: J0 + 12, rnd: rng(s) }), ks = keys(P.list);
    assert.equal(ks.length, 8); assert.equal(new Set(ks).size, 8, "cibles distinctes");
    frag.forEach(k => assert.ok(ks.indexOf(k) >= 0, "la cible fragile " + k + " est dans la série"));
    assert.equal(P.frag, 3); assert.equal(P.acq, 5);
    assert.ok(!P.list[0].fragile, "la série commence par une notion réussie");
    for (let i = 1; i < 8; i++) assert.notEqual(P.list[i].unit, P.list[i - 1].unit, "jamais deux fois de suite la même lettre");
  }
  ok("élève en difficulté : ses 3 cibles fragiles sont toujours présentes, complétées par des notions réussies, sans répétition");
}
/* 5. équilibre 70 / 30 quand il y a assez des deux */
{
  const T = [];
  "ABCDEFGHIJ".split("").forEach((L, i) => { T.push(Rv.grade({ key: "cap:" + L, kind: "nom", comp: "cap", L, unit: L, n: 4, pool: [], ok: 2, ko: 2, h: "1010", last: J0 + i, rlast: 0 })); });
  "KLMNOPQRST".split("").forEach((L, i) => { T.push(Rv.grade({ key: "script:" + L, kind: "nom", comp: "script", L, unit: L, n: 4, pool: [], ok: 4, ko: 0, h: "1111", last: J0 + i, rlast: 0 })); });
  [[8, 6, 2], [10, 7, 3], [4, 3, 1], [12, 8, 4], [6, 4, 2]].forEach(([q, f, a]) => {
    const P = Rv.pick(T, { q, day: J0 + 30, rnd: rng(q) });
    assert.equal(P.list.length, q); assert.equal(P.frag, f, q + " questions : " + f + " fragiles"); assert.equal(P.acq, a);
  });
  /* mémorisation ancienne : parmi les réussies, les plus anciennement rencontrées d’abord */
  let old = 0; for (let s = 1; s <= 40; s++) { const P = Rv.pick(T, { q: 8, day: J0 + 120, rnd: rng(s) }); P.list.filter(t => !t.fragile).forEach(t => { if ("KLMN".indexOf(t.L) >= 0) old++; }); }
  assert.ok(old >= 70, "les notions réussies les plus anciennes reviennent en priorité (" + old + " sur 80)");
  /* aucune fragile : sélection raisonnable parmi les notions travaillées, sans diagnostic */
  const A = T.filter(t => !t.fragile), PA = Rv.pick(A, { q: 8, day: J0 + 30, rnd: rng(3) });
  assert.equal(PA.frag, 0); assert.equal(PA.list.length, 8); assert.equal(new Set(keys(PA.list)).size, 8);
  /* que des fragiles : la série est faite de fragiles, sans doublon */
  const F = T.filter(t => t.fragile), PF = Rv.pick(F, { q: 8, day: J0 + 30, rnd: rng(4) });
  assert.equal(PF.frag, 8); assert.equal(new Set(keys(PF.list)).size, 8);
  ok("équilibre 70 % / 30 % (8 → 6 + 2, 10 → 7 + 3), anciennes d’abord, repli quand une des deux parts manque");
}
/* 6. données rares : moins de 3 cibles = rien ; 3 cibles = série raccourcie, chaque cible deux fois au plus */
{
  const two = [0, 1].map(i => Rv.grade({ key: "cap:" + "AB"[i], kind: "nom", comp: "cap", L: "AB"[i], unit: "AB"[i], n: 2, pool: [], ok: 1, ko: 0, h: "1", last: 0, rlast: 0 }));
  assert.equal(Rv.pick(two, { q: 8 }).list.length, 0, "deux cibles : pas de série");
  const P = profil("Léa", 2), T = cibles(P, J0 * DAY), R3 = Rv.pick(T, { q: 8, rnd: rng(1) });
  assert.equal(T.length, 3); assert.ok(T.every(t => t.cls === "few" && !t.fragile), "palier validé sans détail : aucun élève « diagnostiqué »");
  assert.equal(R3.list.length, 6); assert.ok(R3.short);
  const cnt = {}; R3.list.forEach(t => { cnt[t.key] = (cnt[t.key] || 0) + 1; }); assert.ok(Object.keys(cnt).every(k => cnt[k] === 2));
  for (let i = 1; i < 6; i++) assert.notEqual(R3.list[i].key, R3.list[i - 1].key, "pas deux fois de suite la même cible");
  ok("données rares : pas de série sous 3 cibles ; 3 cibles = 6 questions, deux fois chacune au plus, jamais de suite");
}
/* 7. mémoire : journal compté une seule fois, gardé quand le journal oublie, révisions rangées à part */
{
  const rev = Rv.clean(null), ser = [S("cap", J0, "A B>C A")];
  assert.ok(Rv.absorb(rev, ser, null, J0 * DAY)); assert.deepEqual(rev.t["cap:A"].slice(0, 4), [2, 0, J0, "11"]); assert.deepEqual(rev.t["cap:B"].slice(0, 4), [0, 1, J0, "0"]);
  assert.ok(!Rv.absorb(rev, ser, null, J0 * DAY), "rien n’est compté deux fois");
  ser.push(S("cap", J0 + 1, "B B")); Rv.absorb(rev, ser.slice(-1), null, (J0 + 1) * DAY);   /* le journal a oublié la première série */
  assert.deepEqual(rev.t["cap:B"].slice(0, 4), [2, 1, J0 + 1, "011"]); assert.equal(rev.t["cap:A"][0], 2, "la mémoire garde ce que le journal a oublié");
  /* révision : comptée à part, jamais dans les réponses du parcours */
  const r = Rv.record(rev, [{ key: "cap:A", fragile: false }, { key: "cap:B", fragile: true }, { key: "son:on", fragile: true }], [true, false, true], (J0 + 2) * DAY, 0);
  assert.deepEqual(rev.t["cap:A"], [2, 0, J0, "111", 1, 0, J0 + 2]); assert.deepEqual(rev.t["cap:B"], [2, 1, J0 + 1, "0110", 0, 1, J0 + 2]); assert.deepEqual(rev.t["son:on"], [0, 0, 0, "1", 1, 0, J0 + 2]);
  assert.deepEqual(rev.runs, [{ ts: (J0 + 2) * DAY, q: 3, g: 2, f: 2, ok: 0 }]); assert.equal(r.good, 2); assert.equal(r.ok, false, "2 sur 3 : sous 75 %");
  /* sons : cumul de « J’entends » repris sans date au premier passage, daté ensuite quand il bouge */
  const r2 = Rv.clean(null); Rv.absorb(r2, [], { on: { p: [5, 3] } }, J0 * DAY); assert.deepEqual(r2.t["son:on"].slice(0, 3), [5, 3, 0]);
  Rv.absorb(r2, [], { on: { p: [6, 3] } }, (J0 + 5) * DAY); assert.deepEqual(r2.t["son:on"].slice(0, 3), [6, 3, J0 + 5]);
  /* nettoyage : clés et valeurs douteuses écartées */
  const c = Rv.clean({ at: "x", t: { "cap:A": [1, 2, 3, "10x1", 0, 0, 0], "<b>": [1], "ordre:A": [1, 0, 0, "", 0, 0, 0], "son:on": "x" }, runs: [{ ts: 5, q: 8, g: 99 }, null] });
  assert.deepEqual(Object.keys(c.t), ["cap:A"]); assert.equal(c.t["cap:A"][3], "101"); assert.equal(c.at, 0); assert.equal(c.runs.length, 1); assert.equal(c.runs[0].g, 40);
  assert.deepEqual(Rv.clean(JSON.parse(JSON.stringify(rev))), rev, "la mémoire survit telle quelle à un enregistrement");
  ok("mémoire par cible : sans doublon, plus longue que le journal, révisions à part, nettoyage");
}
/* 8. erreurs puis réussites ; échec en révision = prioritaire à la suivante ; une bonne révision ne valide rien */
{
  const P = profil("Léa", 10, [S("cap", J0, "L E A L E A"), S("script", J0 + 1, "L E A L E A"), S("curs", J0 + 2, "L E A L E A"), S("capscript", J0 + 3, "L E A L E A"), S("scriptcurs", J0 + 4, "L E A L E A")]);
  const rev = Rv.stateOf(P.gs, null, (J0 + 5) * DAY), stAvant = JSON.stringify(P.st);
  assert.equal(cibles(P, 0, rev).filter(t => t.fragile).length, 0);
  Rv.record(rev, [{ key: "script:E", fragile: false }], [false], (J0 + 6) * DAY, 0);
  let T = cibles(P, 0, rev); assert.deepEqual(T.filter(t => t.fragile).map(t => t.key), ["script:E"], "ratée en révision : fragile");
  for (let s = 1; s <= 20; s++) { const pk = Rv.pick(T, { q: 4, day: J0 + 6, rnd: rng(s) }); assert.ok(keys(pk.list).indexOf("script:E") >= 0, "elle revient à la révision suivante"); }
  Rv.record(rev, [{ key: "script:E", fragile: true }], [true], (J0 + 7) * DAY, 0);
  assert.ok(cibles(P, 0, rev).filter(t => t.key === "script:E")[0].fragile, "une réussite après l’erreur : encore à consolider");
  Rv.record(rev, [{ key: "script:E", fragile: true }], [true], (J0 + 8) * DAY, 0);
  const e2 = cibles(P, 0, rev).filter(t => t.key === "script:E")[0]; assert.ok(!e2.fragile && !e2.mastered, "deux réussites (après des réussites plus anciennes) : plus fragile, pas encore maîtrisée");
  Rv.record(rev, [{ key: "script:E", fragile: true }], [true], (J0 + 9) * DAY, 0);
  const e = cibles(P, 0, rev).filter(t => t.key === "script:E")[0]; assert.ok(!e.fragile && e.mastered, "trois réussites de suite : consolidée");
  assert.equal(JSON.stringify(P.st), stAvant, "une révision ne valide ni ne retire aucun palier");
  /* une notion pas encore validée, réussie en révision : elle n’apparaît pas comme validée */
  assert.ok(Object.keys(rev.t).every(k => rev.t[k].length === 7));
  ok("erreurs puis réussites, échec prioritaire à la révision suivante, aucun acquis accordé par une révision");
}
/* 9. revue hier ou aujourd’hui avec succès : passe en dernier parmi les réussies (pas la même série deux fois) */
{
  const P = profil("Léa", 10, [S("cap", J0, "L E A L E A"), S("script", J0, "L E A L E A"), S("curs", J0, "L E A L E A"), S("capscript", J0, "L E A L E A"), S("scriptcurs", J0, "L E A L E A")]);
  const rev = Rv.stateOf(P.gs, null, (J0 + 1) * DAY), T1 = cibles(P, 0, rev), P1 = Rv.pick(T1, { q: 6, day: J0 + 10, rnd: rng(7) });
  Rv.record(rev, P1.list.map(t => ({ key: t.key, fragile: false })), P1.list.map(() => true), (J0 + 10) * DAY, 0);
  const P2 = Rv.pick(cibles(P, 0, rev), { q: 6, day: J0 + 10, rnd: rng(8) }), common = keys(P2.list).filter(k => keys(P1.list).indexOf(k) >= 0);
  assert.equal(common.length, 0, "15 cibles réussies : la deuxième série du jour prend les 6 suivantes, pas les mêmes");
  ok("deux révisions le même jour : pas la même série");
}
/* 10. questions : distracteurs et consignes des activités existantes */
{
  const T = cibles(DIFF, (J0 + 12) * DAY);
  for (let s = 1; s <= 25; s++) {
    const P = Rv.pick(T, { q: 8, day: J0 + 12, rnd: rng(s) }), qs = Rv.build(P.list, D, cfg, X, rng(s + 100));
    assert.equal(qs.length, 8);
    qs.forEach(q => {
      assert.ok(Rv.clean({ t: { [q.key]: [0, 0, 0, "", 0, 0, 0] } }).t[q.key], "clé de cible valide");
      if (q.son) {
        const code = X.PHONO_SOUNDS[q.son].map(x => x[0]);
        assert.equal(q.item.opts.length, 3); assert.ok(q.item.opts.indexOf(q.item.good) >= 0);
        q.item.opts.forEach(o => { if (o !== q.item.good) assert.ok(!code.some(c => o[2].indexOf(c) >= 0), "image piège sans le son"); });
      } else {
        const t = T.filter(x => x.key === q.key)[0];
        assert.ok(D.COMP[q.comp] && q.opts.indexOf(q.t) >= 0); assert.equal(new Set(q.opts).size, q.opts.length); assert.equal(q.opts.length, t.n, "nombre de choix du palier validé le plus haut");
        if (D.COMP[q.comp].act === "assoc") assert.ok(q.dir === 0 || q.dir === 1);
      }
    });
    const pl = qs.filter(q => !q.son).map(q => q.opts.indexOf(q.t));
    for (let i = 2; i < pl.length; i++) assert.ok(!(pl[i] === pl[i - 1] && pl[i] === pl[i - 2]), "jamais trois fois la bonne réponse à la même place");
  }
  /* un son sans image disponible est retiré, jamais remplacé par une question inventée */
  assert.equal(Rv.build([{ key: "son:zz", kind: "son", son: "zz" }], D, cfg, X).length, 0);
  ok("questions jouables : mêmes distracteurs que les séries de lettres et que « J’entends », nombre de choix du palier");
}
/* 11. révision programmée d’un groupe : ses lettres seulement, si elles suffisent */
{
  const T = cibles(DIFF, (J0 + 12) * DAY), P = Rv.pick(T, { q: 6, day: J0 + 12, focus: ["I", "O", "R", "S"], rnd: rng(2) });
  assert.ok(P.list.length === 6 && P.list.every(t => "IORS".indexOf(t.L) >= 0));
  assert.ok(Rv.pick(T, { q: 6, focus: ["Z"], rnd: rng(2) }).list.some(t => t.L !== "Z"), "lettres du groupe jamais travaillées : série sur tout ce qui est travaillé");
  ok("révision programmée : lettres du groupe d’origine");
}
/* 12. réglages et intégration au parcours */
{
  assert.equal(cfg.revise.q, 8); assert.equal(D.config({ lecture: { revise: { q: 10 } } }).revise.q, 10); assert.equal(D.config({ lecture: { revise: { q: 99 } } }).revise.q, 8);
  assert.equal(D.config({ lecture: D.config({ lecture: { revise: { q: 5 } } }) }).revise.q, 5, "le réglage survit à un enregistrement");
  assert.equal(Rv.needOf(8, 0), 6); assert.equal(Rv.needOf(8, 7), 7); assert.equal(Rv.needOf(6, 9), 5); assert.equal(Rv.qClean(3), 8);
  assert.equal(K.INFO.lettres.name, "Je révise"); assert.ok(K.ACTS.indexOf("lettres") >= 0, "même identifiant d’activité qu’avant");
  const d5 = K.DEFAULT.filter(x => x.act === "lettres"); assert.equal(d5.length, 1); assert.deepEqual(d5[0], { id: "d5", act: "lettres", at: "prenom", after: "zfin", rep: 1, std: 1 });
  assert.ok(K.listFor(null, "e1").some(x => x.act === "lettres"), "parcours classique : « Je révise » à la fin de chaque étape");
  assert.ok(!K.listFor(null, "e1", true).some(x => x.act === "lettres"), "parcours des lettres personnalisé : rien n’est ajouté");
  const perso = { students: { e1: [{ id: "x1", act: "syll", at: "g1", after: "", rep: 0 }] } };
  assert.deepEqual(K.listFor(perso, "e1").map(x => x.act), ["syll"], "liste enregistrée pour l’élève : inchangée");
  assert.deepEqual(K.listFor({ students: { e1: [] } }, "e1"), [], "liste vide enregistrée : reste vide");
  const c = K.insClean({ id: "ab", act: "lettres", at: "g1", after: "zfin", rep: 0, words: 10, good: 8 }); assert.equal(c.words, 10); assert.equal(c.good, 8);
  assert.deepEqual(D.ETAPE.content("lettres", { words: 30, good: 2 }), { words: 12, good: 2 });
  /* à la fin de chaque étape, après les lettres et juste avant l’évaluation ; ne bloque jamais : sans cible, l’insertion est « sautée » */
  const its = items("Léa"), st = D.lecState(null), ids = K.groupsOf(its).map(g => g.id), list = K.listFor(null, "e1");
  const loop = K.loopOf(K.groupsOf(its)[0], list, ids); assert.deepEqual(loop.slice(-2).map(x => x.ins.act), ["lettres", "trois"], "fin de l’étape : la révision, puis l’évaluation");
  assert.equal(K.insState(d5[0], "prenom", [], { carte: {} }, {}, { units: { lettres: [] }, why: { lettres: "rien" } }).st, "skip");
  assert.equal(K.insState(d5[0], "prenom", [], { carte: {} }, {}, { units: { lettres: [{ k: "mix", name: "x", done: false }] } }).st, "todo");
  assert.equal(K.insState(d5[0], "prenom", [], { carte: { loop: { "gs:prenom:d5": true } } }, {}, { units: { lettres: [{ k: "mix", name: "x", done: false }] } }).st, "done", "tour fait : pas reproposé à cette étape");
  void st;
  ok("réglages (8 questions, 4 à 12), identité gardée, insertion par défaut en fin d’étape, parcours personnalisés intacts");
}
/* 13. résumé pour l’enseignant : faits seulement */
{
  const T = cibles(DIFF, (J0 + 12) * DAY), S0 = Rv.summary(T);
  assert.equal(S0.worked, T.length); assert.equal(S0.frag.length, 3); assert.equal(S0.mastered + S0.few + S0.frag.length, S0.worked);
  assert.equal(S0.frag[0].key, "cap:R", "la plus fragile d’abord (erreurs les plus récentes)"); assert.equal(Rv.fact(S0.frag.filter(t => t.key === "son:on")[0]), "son « on » · 7 erreurs sur 16 réponses");
  assert.ok(/^R en capitale · 2 erreurs sur \d+ réponses$/.test(Rv.fact(S0.frag.filter(t => t.key === "cap:R")[0])));
  ok("résumé enseignant : travaillées, maîtrisées, à consolider avec le décompte observé");
}
if (process.env.EXEMPLES) {
  const show = (titre, P, now, q) => {
    const T = cibles(P, now), S0 = Rv.summary(T), pk = Rv.pick(T, { q: q || 8, day: Rv.dayOf(now), rnd: rng(11) }), qs = Rv.build(pk.list, D, cfg, X, rng(12));
    console.log("\n" + titre + "\n  " + S0.worked + " notions travaillées · " + S0.mastered + " maîtrisées · " + S0.few + " peu vues · à consolider : " + (S0.frag.map(Rv.fact).join(" ; ") || "aucune"));
    console.log("  série (" + qs.length + " questions, " + pk.frag + " à consolider + " + pk.acq + " réussies) :");
    qs.forEach((q0, i) => console.log("   " + (i + 1) + ". " + (q0.fragile ? "⚠ " : "  ") + T.filter(t => t.key === q0.key)[0].label + "  →  " + (q0.son ? q0.item.opts.map(o => o[1] + (o === q0.item.good ? "*" : "")).join(" / ") : q0.opts.map(L => L + (L === q0.t ? "*" : "")).join(" "))));
  };
  show("PROFIL 1 — Noé, début de GS (lettres du prénom validées en capitale, aucun détail de réponse)", profil("Noé", 2), J0 * DAY);
  show("PROFIL 2 — Léa, en difficulté sur quelques lettres et un son", DIFF, (J0 + 12) * DAY);
  const AV = profil("Inès", 34, ["cap", "capscript", "script", "scriptcurs", "curs"].map((c, i) => S(c, J0 + i * 3, "I N E S I N E S A O R L A O")).concat([S("curs", J0 + 40, "U M T>F F B U M T F B"), S("script", J0 + 41, "U M T F B>D U M T F B")]),
    { l: { p: [16, 0] }, ou: { p: [15, 1] }, on: { p: [14, 2] }, ch: { p: [8, 0] } }, { done: { l: 1, ou: 1, on: 1, ch: 1 } });
  show("PROFIL 3 — Inès, élève avancée (deux erreurs isolées)", AV, (J0 + 45) * DAY);
}
console.log("\n" + n + " parties réussies");
