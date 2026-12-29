/* Contrat de fin de série : exécute les fonctions du Zoo avec un élève fictif, sans serveur. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const read = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const reward = read("zoo-connecte.html").match(/  function awardGSCahierWheel\([\s\S]*?\n  \}/)[0];
const end = read("gs-cahier-ui.js").match(/  function end\([\s\S]*?\n  \}/)[0];
const node = () => ({ setAttribute() {}, appendChild() {}, addEventListener() {} });
function run(act, failed, options = {}) {
  const wins = [], shows = [], saves = [];
  const c = { data: { reward: !options.disabled, wheels: [] }, previewMode: !!options.preview,
    HOME: options.home, OUT: options.out, ses: { role: options.role || "student", sid: "fictif" },
    RUN: { sid: options.sid || "fictif", act, key: "test", id: "run", items: [1, 2, 3], failed },
    H: { SYL: { err: 1 }, TROUVE: { err: 1 } }, clear() {}, audioStop() {},
    ZooGS: { carteEnd: (...args) => wins.push(args[3]) }, window: {},
    /* depuis #605, la fin de série lit l’adresse : l’aperçu de l’enseignant (« ?apercu=1 ») ne compte rien dans le parcours */
    location: { search: options.preview ? "?apercu=1&gsetape=1" : "" },
    pendingWheels: sid => c.data.wheels.filter(x => x.sid === sid) };
  c.window.ZooGS = c.ZooGS;
  c.ctx = () => ({ $: node, el: node, awardGSCahierWheel: c.awardGSCahierWheel,
    statDay() {}, statExercise() {}, save: () => saves.push(c.data.wheels.length), renderPanels() {},
    listenFocus() {}, showEarnedWheel: (sid, show) => { shows.push(show); return show; } });
  vm.runInNewContext(reward + "\n" + end + "\nend();", c);
  assert.equal(c.RUN, null, "la série est clôturée avant l’ouverture de la roue");
  const count = c.data.wheels.length;
  assert.equal(c.awardGSCahierWheel(c.ses.sid, "run", false), false);
  if (count) assert.equal(c.awardGSCahierWheel(c.ses.sid, "run", true), false, "pas de second tour pour la même série");
  assert.equal(c.data.wheels.length, count);
  return { wins, shows, saves };
}
for (const act of ["syll", "trouve", "trois"]) {
  const failed = act === "trois" ? 1 : 2;
  assert.deepEqual(run(act, 0), { wins: [true], shows: [true], saves: [1] });
  assert.deepEqual(run(act, failed), { wins: [false], shows: [false], saves: [0] });
  for (const opts of [{ disabled: true }, { home: true }, { out: true },
    { role: "teacher" }, { sid: "autre" }]) {
    assert.deepEqual(run(act, 0, opts), { wins: [true], shows: [false], saves: [0] });
  }
  /* aperçu de l’enseignant : ni tour de roue, ni étape comptée dans le parcours (série réussie ou ratée) */
  assert.deepEqual(run(act, 0, { preview: true }), { wins: [], shows: [false], saves: [0] });
  assert.deepEqual(run(act, failed, { preview: true }), { wins: [], shows: [false], saves: [0] });
}
console.log("OK récompenses GS : gain par défaut, échec, modes sans gain, aperçu (rien de compté), autre élève et doublon");
