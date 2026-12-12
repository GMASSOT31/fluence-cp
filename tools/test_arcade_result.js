/* Régression : un score d’arcade qui arrive en retard ne doit pas recouvrir une partie quittée.
   Usage : node tools/test_arcade_result.js (sans réseau ni vrai élève). */
var fs = require("node:fs"), path = require("node:path"), vm = require("node:vm"), assert = require("node:assert/strict");
var html = fs.readFileSync(process.env.ZOO_TEST_HTML || path.join(__dirname, "..", "zoo-connecte.html"), "utf8");
function source(start, end) {
  var a = html.indexOf(start), b = html.indexOf(end, a);
  assert.ok(a >= 0 && b > a, "Code du Zoo introuvable : " + start);
  return html.slice(a, b);
}
var game = source("  function show(v) {", "  /* Sur les écrans « à côté »") +
  source("  async function finishScoreCloud(", "  function closeGameResult(");
function harness() {
  var els = {}, area = { appendChild: function () {} }, state = { scores: [], saved: 0, closedWait: 0 }, complete, reject;
  function nothing() {}
  var ctx = {
    LIVE_VIEW: "jeu", STUDENT_VIEWS: ["jeu", "jeux"], TEACHER_VIEWS: [], VIEWS: ["jeu", "jeux"], GO_GROUP: {},
    G: { timers: [], viewVersion: 0 }, S: { singleRun: null }, ses: { role: "student", sid: "élève-fictif" },
    document: { body: { classList: { toggle: nothing } }, querySelectorAll: function () { return []; } },
    $: function (id) { return els[id] || (els[id] = { hidden: id !== "v-jeu", querySelectorAll: function () { return []; } }); },
    el: function () { return { remove: function () { state.closedWait++; } }; },
    Music: { sync: nothing }, stopGame: nothing, gameFullscreen: nothing, closeGameResult: nothing, wheelCleanup: nothing, closeReviewMedia: nothing, listenStop: nothing, listenFocus: nothing, dicteeStop: nothing, phonoStop: nothing, decompStop: nothing, inferStop: nothing, xaStop: nothing, comprStop: nothing, vocabStop: nothing, renderPanels: nothing, addNextBar: nothing, renderJeux: nothing, settleCoins: nothing, window: {},
    cloudSubmitScore: function () { return new Promise(function (resolve, fail) { complete = function () { state.saved++; resolve({ prev: null, first: true }); }; reject = fail; }); },
    recordScore: function () { state.saved++; return { record: true, first: true, prev: null }; },
    showScoreResult: function (sid, a, id, value, shown) { state.scores.push({ id: id, offline: !!shown.offline }); }
  };
  vm.runInNewContext(game, ctx);
  var wait = ctx.finishScoreCloud(ctx.ses.sid, area, "safari", 5, false);
  return { ctx: ctx, state: state, complete: complete, reject: reject, wait: wait };
}
(async function () {
  var h = harness();
  h.complete(); await h.wait;
  assert.deepEqual(h.state.scores, [{ id: "safari", offline: false }], "Resté sur la partie : résultat visible");

  h = harness();
  h.ctx.show("jeux"); h.complete(); await h.wait;
  assert.equal(h.state.saved, 1, "Le score est toujours sauvegardé");
  assert.equal(h.state.closedWait, 1, "Le chargement est nettoyé");
  assert.deepEqual(h.state.scores, [], "Retour aux jeux : pas d’ancienne fenêtre");

  h = harness();
  h.ctx.show("jeux"); h.ctx.show("jeu"); h.complete(); await h.wait;
  assert.deepEqual(h.state.scores, [], "Même si une nouvelle partie est ouverte, pas d’ancienne fenêtre");

  h = harness();
  h.ctx.show("jeux"); h.reject(new Error("Réseau coupé")); await h.wait;
  assert.equal(h.state.saved, 1, "Le résultat utilisé hors ligne est conservé");
  assert.deepEqual(h.state.scores, [], "Pas de fenêtre tardive après un échec réseau");
  console.log("OK : résultat normal, retour, nouvelle partie et échec réseau.");
})().catch(function (e) { console.error(e); process.exitCode = 1; });
