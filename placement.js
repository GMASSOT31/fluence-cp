/* Zoo des savoirs · moteur de positionnement commun aux quatre apprentissages (modes Simple et Expert, lot 2).
   Aucune question ici : l'appelant fournit une ÉCHELLE de n échelons (0 = le plus facile) et pose, pour l'échelon demandé,
   des questions distinctes. Le moteur cherche la frontière « réussi / pas encore » en peu de questions :
   - un échelon est sondé par 2 questions ; 2 justes = réussi, 2 fausses = pas encore, 1 et 1 = une 3e question tranche ;
   - départ à l'échelon plausible (niveau donné par l'enseignant), puis sauts de plus en plus grands vers le haut ou le bas,
     puis moitié de l'intervalle, jusqu'à deux échelons voisins : le plus haut réussi et le premier pas encore réussi ;
   - arrêt anticipé dès que la frontière est trouvée ; plafond de questions (maxQ) et de durée (maxMs) ;
   - l'état est un petit objet JSON : pause et reprise sans rien perdre (clean()).
   Résultat : { start, sure, top, why }. start = premier échelon à travailler ; sure = false si le test a été coupé ou si
   l'élève a trop hésité : l'appelant prend alors un départ prudent et prévient l'enseignant. Rien n'est validé ni effacé ici.
   Syntaxe ES5 (anciens iPad). Essai : node tools/test_placement_moteur.js */
(function (root) {
  "use strict";
  var MAXQ = 20, MAXMS = 240000;
  function int(v, lo, hi, d) { v = Math.floor(Number(v)); return isFinite(v) && v >= lo && v <= hi ? v : d; }
  function start(cfg) {
    cfg = cfg || {};
    var n = int(cfg.n, 1, 500, 1);
    return { v: 1, n: n, cur: int(cfg.from, 0, n - 1, 0), lo: -1, hi: n, step: Math.max(1, Math.round(n / 8)), r: [0, 0], q: 0, ms: 0, mix: 0, dk: 0, probes: 0,
      maxQ: int(cfg.maxQ, 4, 60, MAXQ), maxMs: int(cfg.maxMs, 30000, 900000, MAXMS), log: [], done: false, why: "" };
  }
  /* état relu depuis une sauvegarde : refusé s'il est incohérent (on recommence alors le test) */
  function clean(s) {
    if (!s || typeof s !== "object" || s.v !== 1) return null;
    var n = int(s.n, 1, 500, 0); if (!n) return null;
    var o = { v: 1, n: n, cur: int(s.cur, 0, n - 1, -1), lo: int(s.lo, -1, n - 1, -2), hi: int(s.hi, 0, n, -1), step: int(s.step, 1, 500, 1),
      r: [int((s.r || [])[0], 0, 2, 0), int((s.r || [])[1], 0, 2, 0)], q: int(s.q, 0, 60, 0), ms: int(s.ms, 0, 3600000, 0), mix: int(s.mix, 0, 60, 0), dk: int(s.dk, 0, 60, 0),
      probes: int(s.probes, 0, 60, 0), maxQ: int(s.maxQ, 4, 60, MAXQ), maxMs: int(s.maxMs, 30000, 900000, MAXMS), log: [], done: !!s.done, why: typeof s.why === "string" ? s.why.slice(0, 12) : "" };
    if (o.cur < 0 || o.lo < -1 || o.hi < 0 || o.lo >= o.hi) return null;
    if (!o.done && (o.cur <= o.lo || o.cur >= o.hi)) return null;
    (Array.isArray(s.log) ? s.log : []).slice(0, 60).forEach(function (x) { if (Array.isArray(x)) o.log.push([int(x[0], 0, n - 1, 0), x[1] ? 1 : 0]); });
    return o;
  }
  function finish(s, why) { s.done = true; s.why = why; return s; }
  /* question suivante : { rung, k } (k = rang de la question dans le sondage de l'échelon, pour ne pas reposer la même), ou null si le test est fini */
  function next(s) { return !s || s.done ? null : { rung: s.cur, k: s.r[0] + s.r[1], q: s.q }; }
  function answer(s, ok, ms, dontKnow) {
    if (!s || s.done) return s;
    s.q++; s.ms += Math.max(0, Math.min(120000, Number(ms) || 0));
    s.r[ok ? 0 : 1]++; if (dontKnow && !ok) s.dk++;
    if (s.log.length < 60) s.log.push([s.cur, ok ? 1 : 0]);
    var pass = s.r[0] >= 2, fail = s.r[1] >= 2;
    if (pass || fail) {
      s.probes++; if (s.r[0] && s.r[1]) s.mix++;
      s.r = [0, 0];
      if (pass) s.lo = Math.max(s.lo, s.cur); else s.hi = Math.min(s.hi, s.cur);
      if (s.hi - s.lo <= 1) return finish(s, "ok");
      if (s.lo >= 0 && s.hi < s.n) s.cur = Math.floor((s.lo + s.hi) / 2);
      else { s.cur = pass ? Math.min(s.n - 1, s.cur + s.step) : Math.max(0, s.cur - s.step); s.step *= 2; }
    }
    if (s.q >= s.maxQ) return finish(s, "court");
    if (s.ms >= s.maxMs) return finish(s, "temps");
    return s;
  }
  /* arrêt demandé (l'élève quitte pour de bon, l'enseignant coupe) : résultat prudent avec ce qui est connu */
  function stop(s) { return s && !s.done ? finish(s, "stop") : s; }
  function result(s) {
    if (!s || !s.done) return null;
    var st = Math.min(s.n - 1, s.lo + 1), closed = s.why === "ok", top = closed && s.lo >= s.n - 1;
    /* fiable : frontière trouvée et peu d'hésitations (au plus 2 échelons tranchés par la 3e question). Un départ tout en bas est toujours sûr. */
    var sure = closed && (st === 0 || s.mix <= 2);
    return { start: st, sure: sure, top: top, why: s.why, q: s.q, ms: s.ms, mix: s.mix, dk: s.dk, lo: s.lo, hi: s.hi };
  }
  /* ---------- Mode « familles » (27/12/2026, faits numériques : docs/faits-numeriques/avancement.md) ----------
     Une échelle donne UNE frontière ; des familles indépendantes demandent un bilan par famille, sans moyenne. Même moteur, mêmes conventions
     (état JSON, pause et reprise, plafonds, résultat prudent si le test est coupé) ; l'appelant fournit les unités et pose les questions.
       cfg = { units: [{id, prev, next}], first: [ids], per: questions par unité (4), maxQ, maxMs }
     Chaque unité de « first » reçoit « per » questions, première réponse seule. Unité fragile (moins de 3 justes sur 4) : remontée ciblée vers
     son « prev » (le prérequis). Tout est acquis : un coup de sonde vers les « next ». Résultat : { fam: {id: {n, ok, dk, st: "a"|"f"}}, sure, why, left: [unités prévues, pas jugées] }. */
  function famStart(cfg) {
    cfg = cfg || {};
    var units = {}, first = [];
    (Array.isArray(cfg.units) ? cfg.units : []).slice(0, 60).forEach(function (u) { if (u && typeof u.id === "string" && u.id.length < 24) units[u.id] = { prev: typeof u.prev === "string" ? u.prev : null, next: typeof u.next === "string" ? u.next : null }; });
    (Array.isArray(cfg.first) ? cfg.first : []).forEach(function (id) { if (units[id] && first.indexOf(id) < 0) first.push(id); });
    var s = { v: 1, mode: "fam", per: int(cfg.per, 2, 6, 4), maxQ: int(cfg.maxQ, 4, 60, 40), maxMs: int(cfg.maxMs, 30000, 900000, 300000), units: units, first: first.slice(),
      queue: first.slice(1), cur: first.length ? first[0] : null, k: 0, r: {}, q: 0, ms: 0, dk: 0, up: false, done: !first.length, why: first.length ? "" : "vide" };
    return s;
  }
  function famClean(s) {
    if (!s || typeof s !== "object" || s.v !== 1 || s.mode !== "fam" || !s.units || typeof s.units !== "object") return null;
    var o = famStart({ units: Object.keys(s.units).map(function (id) { var u = s.units[id] || {}; return { id: id, prev: u.prev, next: u.next }; }), first: s.first, per: s.per, maxQ: s.maxQ, maxMs: s.maxMs });
    if (!o.first.length) return null;
    o.queue = (Array.isArray(s.queue) ? s.queue : []).filter(function (id, i, a) { return o.units[id] && a.indexOf(id) === i; });
    o.cur = typeof s.cur === "string" && o.units[s.cur] ? s.cur : null; o.k = int(s.k, 0, o.per - 1, 0);
    Object.keys(s.r || {}).forEach(function (id) { var x = s.r[id]; if (o.units[id] && x && typeof x === "object") o.r[id] = { n: int(x.n, 0, 6, 0), ok: int(x.ok, 0, 6, 0), dk: int(x.dk, 0, 6, 0) }; });
    o.q = int(s.q, 0, 60, 0); o.ms = int(s.ms, 0, 3600000, 0); o.dk = int(s.dk, 0, 60, 0); o.up = !!s.up; o.done = !!s.done; o.why = typeof s.why === "string" ? s.why.slice(0, 12) : "";
    if (!o.done && (!o.cur || (o.r[o.cur] ? o.r[o.cur].n : 0) !== o.k)) return null;
    return o;
  }
  function famNext(s) { return !s || s.done || !s.cur ? null : { u: s.cur, k: s.k }; }
  function famStatus(s, id) { var x = s.r[id]; return !x || x.n < s.per ? "" : x.ok * 4 >= x.n * 3 ? "a" : "f"; }
  function famEnd(s, why) { s.done = true; s.why = why; s.cur = null; return s; }
  function famAnswer(s, ok, ms, dontKnow) {
    if (!s || s.done || !s.cur) return s;
    var x = s.r[s.cur] || (s.r[s.cur] = { n: 0, ok: 0, dk: 0 }), u = s.units[s.cur], st;
    s.q++; s.ms += Math.max(0, Math.min(120000, Number(ms) || 0));
    x.n++; if (ok) x.ok++; else if (dontKnow) { x.dk++; s.dk++; }
    s.k++;
    if (s.k >= s.per) {
      st = famStatus(s, s.cur);
      /* fragile : le prérequis passe en tête de file (remontée ciblée) */
      if (st === "f" && u.prev && s.units[u.prev] && !s.r[u.prev] && s.queue.indexOf(u.prev) < 0) s.queue.unshift(u.prev);
      if (!s.queue.length && !s.up) {
        s.up = true;
        if (Object.keys(s.r).every(function (id) { return famStatus(s, id) === "a"; })) s.first.forEach(function (id) { var nx = s.units[id].next; if (nx && s.units[nx] && !s.r[nx] && s.queue.indexOf(nx) < 0) s.queue.push(nx); });
      }
      s.k = 0; s.cur = s.queue.length ? s.queue.shift() : null;
      if (!s.cur) return famEnd(s, "ok");
    }
    if (s.q >= s.maxQ) return famEnd(s, "court");
    if (s.ms >= s.maxMs) return famEnd(s, "temps");
    return s;
  }
  function famStop(s) { return s && !s.done ? famEnd(s, "stop") : s; }
  function famResult(s) {
    if (!s || !s.done) return null;
    var fam = {}, closed = s.why === "ok", left = [];
    Object.keys(s.r).forEach(function (id) { var st = famStatus(s, id); if (st) fam[id] = { n: s.r[id].n, ok: s.r[id].ok, dk: s.r[id].dk, st: st }; });
    /* unités prévues mais pas jugées (test coupé) : celles du départ, la file d'attente, et celles entamées sans leurs « per » questions */
    s.first.concat(s.queue, Object.keys(s.r)).forEach(function (id) { if (s.units[id] && !fam[id] && left.indexOf(id) < 0) left.push(id); });
    /* fiable : test fait en entier (rien de prévu ne reste à juger) et moins d'une réponse sur deux « Je ne sais pas » */
    return { fam: fam, sure: closed && !left.length && s.dk * 2 <= s.q, why: s.why, q: s.q, ms: s.ms, dk: s.dk, left: left };
  }
  var api = { start: start, clean: clean, next: next, answer: answer, stop: stop, result: result, MAXQ: MAXQ, MAXMS: MAXMS,
    famStart: famStart, famClean: famClean, famNext: famNext, famAnswer: famAnswer, famStop: famStop, famResult: famResult };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.ZooPlace = api;
})(typeof window !== "undefined" ? window : this);
