const assert = require("node:assert/strict");
const E = require("../calcul/engine.js"), C = require("../calcul/echecs.js");
const ids = E.chessClean().filter(id=>id!=="traversee");
assert.equal(ids.at(-1), "cavalier");
assert.equal(C.label(0), "A1");
assert.equal(C.label(63), "H8");
assert.deepEqual(C.moves("cavalier", 0, {1:"ami", 8:"ami"}), [10, 17]);
assert(!C.moves("tour", 0, {8:"ami"}).includes(16));
assert(!C.moves("fou", 0, {9:"cible"}).includes(18));
assert(C.moves("fou", 0, {9:"cible"}).includes(9));
assert.deepEqual(C.moves("pion", 8, {}), [16, 24]);
assert.deepEqual(C.moves("pion", 8, {16:"ami",17:"cible"}), [17]);
assert(!C.moves("pion", 8, {16:"cible"}).includes(16));
assert.deepEqual(C.moves("roi", 0, {}), [1,8,9]);
let seed = 12;
const rng = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
for (let run = 0; run < 300; run++) for (const id of ids) for (let i = 0; i < 5; i++) {
  const q = C.make(id, i, rng);
  assert(q.goal >= 0 && q.goal < 64 && q.hints.length);
  if (q.piece) {
    for (const s of q.hints) {
      assert(C.moves(id, q.from, q.occupied).includes(s));
      if (q.steps === 2) assert(C.moves(id, s, q.occupied).includes(q.goal));
    }
    if (q.steps === 2) assert(!C.moves(id, q.from, q.occupied).includes(q.goal));
  }
}
const paths = { classes: {cp:{steps:["addition","echecs"],chess:["tour","cavalier"]}}, students:{bob:{steps:["echecs","addition"],chess:["fou"]}, amy:{steps:["addition"]}} };
assert.equal(E.pathFor(paths, "alex", "other"), null);
assert(!E.pathSteps(null).some(s => s.act === "echecs"));
const cp = E.pathFor(paths, "alex", "cp");
const onlyChess = path => E.pathSteps(path).filter(s=>s.act === "echecs").map(s=>s.id);
assert.deepEqual(onlyChess(cp), ["tour","cavalier"]);
const bob = E.pathFor(paths, "bob", "cp");
assert.deepEqual(onlyChess(bob), ["fou"]);
assert.deepEqual(onlyChess(E.pathFor(paths, "amy", "cp")), []);
assert.equal(E.mission({}, {}, cp, {}).next.act, "addition");
assert.deepEqual(E.mission({}, {}, bob, {}).next, {act:"echecs", id:"fou"});
assert(E.mission({}, {"echecs:fou":{ok:1}}, bob, {}).replay.some(s => s.act === "echecs" && s.id === "fou"));
console.log("12 000 exercices, règles des pièces, parcours classe/élève et reprises : OK");
