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
  var api = { start: start, clean: clean, next: next, answer: answer, stop: stop, result: result, MAXQ: MAXQ, MAXMS: MAXMS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.ZooPlace = api;
})(typeof window !== "undefined" ? window : this);
