/* Moteur commun des « progressions indépendantes » (18/12/2026, demandé par Gabriel), Français et Maths.
   Une progression indépendante est une activité qui avance à son propre rythme, à côté du parcours principal :
   elle a ses unités (séries d’histoires, étapes des tables), elle est insérée à un endroit de la boucle (un son, un palier) et,
   à chaque passage, l’élève en termine un petit nombre (« quota par passage »). Quand le parcours principal est fini, elle continue seule (« À poursuivre »).
   Pilotes : « infer » (J’infère, Zoo de Lecture) et « mult » (tables de multiplication, Zoo de Calcul).

   Ce fichier ne contient que les règles communes ; il ne lit ni la page ni le serveur (ES5, anciens iPad, lisible par Node pour les essais).
   Les unités de chaque activité restent dans leur moteur : ZooInfer.card (inferences.js), CalcEngine.multCard (calcul/engine.js).

   1) Quota par passage, réglage de l’enseignant, sans migration :
        settings.paths.perPass     = { classes: { idClasse: { infer: 2 } }, students: { idÉlève: { infer: 4 } } }   (Lecture)
        settings.calcPaths.perPass = { classes: { idClasse: { mult: 2 } },  students: { idÉlève: { mult: 1 } } }    (Calcul)
      L’élève gagne sur sa classe ; sans réglage : 1 (comportement d’avant). De 1 à 4.
   2) Passage : M = { loop: { clé: true }, pass: { clé: nombre déjà terminé } } dans la progression de l’activité (progress.infer, progress.mult.pp).
      clé = le son (Lecture CP), « gs:étape:id » (GS), le palier (Calcul). Le passage est fait quand le quota est atteint ou qu’il ne reste plus rien :
      alors loop[clé] = true et le compteur est retiré. Un passage fait n’est jamais rejoué, un passage commencé reprend où il en était.
   3) Carte de progression : { total, done (validées), seen (terminées), next (-1 = fini), ready }. Jamais remise à zéro : elle se lit dans les résultats.
   4) « À poursuivre » : parcours principal terminé, les progressions non finies continuent, à tour de rôle. */
(function (root) {
  "use strict";
  var MAXQ = 4, SUITE = ":+:";
  var INFO = {
    infer: { dom: "lecture", icon: "🧠", name: "J’infère", unit: "série", units: "séries", done1: "réussie", doneN: "réussies", per: "série à terminer", pers: "séries à terminer", spot: "son", at: "la série" },
    mult: { dom: "calcul", icon: "✖️", name: "Multiplication", unit: "étape", units: "étapes", done1: "validée", doneN: "validées", per: "étape à valider", pers: "étapes à valider", spot: "palier", at: "l’étape" }
  };
  var ACTS = Object.keys(INFO);
  function isObj(v) { return !!v && typeof v === "object" && !Array.isArray(v); }
  function quotaN(v) { var n = Math.floor(Number(v)); return n >= 1 && n <= MAXQ ? n : 0; }
  function mapClean(src) {
    var out = {};
    if (isObj(src)) Object.keys(src).slice(0, 600).forEach(function (id) {
      var o = null;
      if (isObj(src[id])) ACTS.forEach(function (a) { var n = quotaN(src[id][a]); if (n) { o = o || {}; o[a] = n; } });
      if (o) out[id] = o;
    });
    return out;
  }
  /* réglage nettoyé ; null s’il est vide (la clé n’est alors pas enregistrée) */
  function quotaClean(raw) {
    var out = { classes: mapClean(isObj(raw) ? raw.classes : null), students: mapClean(isObj(raw) ? raw.students : null) };
    return Object.keys(out.classes).length || Object.keys(out.students).length ? out : null;
  }
  /* quota d’un élève : le sien, sinon celui de sa classe, sinon 1 ; own = "student" | "class" | "" (d’où il vient) */
  function quotaOf(raw, sid, classId, act) {
    var c = quotaClean(raw) || { classes: {}, students: {} };
    var s = sid != null && c.students[sid] && c.students[sid][act], k = classId != null && c.classes[classId] && c.classes[classId][act];
    return s ? { n: s, own: "student" } : k ? { n: k, own: "class" } : { n: 1, own: "" };
  }
  function quotaFor(raw, sid, classId, act) { return quotaOf(raw, sid, classId, act).n; }
  /* nouveau réglage : n = 1 à 4, ou null pour retirer (l’élève reprend le quota de sa classe ; la classe reprend 1) */
  function quotaSet(raw, scope, id, act, n) {
    var c = quotaClean(raw) || { classes: {}, students: {} }, m = scope === "classes" ? c.classes : c.students, q = quotaN(n);
    if (ACTS.indexOf(act) < 0 || id == null) return quotaClean(c);
    if (q) { (m[id] = m[id] || {})[act] = q; }
    else if (m[id]) { delete m[id][act]; if (!Object.keys(m[id]).length) delete m[id]; }
    return quotaClean(c);
  }
  /* ----- passage ----- */
  function isSuite(key) { return typeof key === "string" && key.indexOf(SUITE) >= 0; }
  function suiteKey(prefix, n) { return prefix + SUITE + n; }
  function passClean(o) {
    var out = {};
    if (isObj(o)) Object.keys(o).slice(0, 60).forEach(function (k) { var n = Math.floor(Number(o[k])); if (n >= 1 && n <= 9 && k.length <= 40) out[k] = n; });
    return out;
  }
  function passCount(M, key) { return (M && M.pass && M.pass[key]) || 0; }
  function passDone(M, key) { return !!(M && M.loop && M.loop[key]); }
  /* où en est le passage : { done, count (déjà terminés), need (à terminer en tout à ce passage) } ; left = unités encore disponibles */
  function passState(M, key, n, left) {
    var c = passCount(M, key), q = isSuite(key) ? 1 : (quotaN(n) || 1);
    if (passDone(M, key)) return { done: true, count: q, need: q };
    return { done: false, count: c, need: Math.max(c + 1, Math.min(q, c + Math.max(0, left))) };
  }
  /* un exercice du passage vient d’être terminé ; leftAfter = unités encore disponibles après lui. Renvoie vrai si le passage est fait. */
  function passAdd(M, key, n, leftAfter) {
    if (!M || key == null || key === "") return false;
    if (!isObj(M.loop)) M.loop = {};
    if (M.loop[key]) return true;
    if (!isObj(M.pass)) M.pass = {};
    var q = isSuite(key) ? 1 : (quotaN(n) || 1), c = (M.pass[key] || 0) + 1;
    if (c >= q || !(leftAfter > 0)) { M.loop[key] = true; delete M.pass[key]; return true; }
    M.pass[key] = c;
    return false;
  }
  /* ----- carte de progression ----- */
  function cardClean(c) {
    c = isObj(c) ? c : {};
    var total = Math.max(0, Math.floor(Number(c.total) || 0)), done = Math.max(0, Math.min(total, Math.floor(Number(c.done) || 0)));
    var seen = Math.max(done, Math.min(total, Math.floor(Number(c.seen == null ? c.done : c.seen) || 0)));
    var next = typeof c.next === "number" && c.next >= 0 && c.next < total ? Math.floor(c.next) : -1;
    return { total: total, done: done, seen: seen, next: next, ready: total > 0 && c.ready !== false, wait: !!c.wait };
  }
  function pl(n, a, b) { return n + " " + (n > 1 ? b : a); }
  /* « 12 séries réussies sur 48 » ; court = « 12 sur 48 » */
  function countText(act, card, short) {
    var I = INFO[act], c = cardClean(card);
    if (!I || !c.ready) return "";
    return short ? c.done + " sur " + c.total : c.done + " " + (c.done > 1 ? I.units + " " + I.doneN : I.unit + " " + I.done1) + " sur " + c.total;
  }
  /* où il reprend : « reprend à la série 13 », « terminé », « en attente » (rien à proposer pour l’instant) */
  function resumeText(act, card) {
    var I = INFO[act], c = cardClean(card);
    if (!I || !c.ready) return "";
    if (c.next < 0) return c.wait ? "rien à proposer pour l’instant" : c.done >= c.total ? "terminé" : "tout a été proposé";
    return (c.seen || c.done ? "reprend à " : "commence à ") + I.at + " " + (c.next + 1);
  }
  function quotaText(act, n) { var I = INFO[act]; return I ? pl(quotaN(n) || 1, I.per, I.pers) + " à chaque " + I.spot : ""; }
  /* ----- « À poursuivre » : progressions non terminées, à tour de rôle (celle qui suit la dernière jouée d’abord) ----- */
  function suite(order, cards, last) {
    var list = [], out = [];
    (order || []).forEach(function (a) { if (INFO[a] && list.indexOf(a) < 0) list.push(a); });
    var k = list.indexOf(last);
    if (k >= 0) list = list.slice(k + 1).concat(list.slice(0, k + 1));
    list.forEach(function (a) { var c = cardClean(cards && cards[a]); if (c.ready && c.next >= 0) out.push({ act: a, card: c }); });
    return out;
  }
  var api = { MAXQ: MAXQ, INFO: INFO, ACTS: ACTS, quotaN: quotaN, quotaClean: quotaClean, quotaOf: quotaOf, quotaFor: quotaFor, quotaSet: quotaSet,
    isSuite: isSuite, suiteKey: suiteKey, passClean: passClean, passCount: passCount, passDone: passDone, passState: passState, passAdd: passAdd,
    cardClean: cardClean, countText: countText, resumeText: resumeText, quotaText: quotaText, suite: suite };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.ZooProg = api;
})(typeof window !== "undefined" ? window : null);
