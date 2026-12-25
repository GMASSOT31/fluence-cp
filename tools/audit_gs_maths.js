/* Audit des parcours de maths en GS (numération et premiers calculs) : node tools/audit_gs_maths.js [dossier du dépôt]
   Aucun navigateur, aucun serveur, aucun élève réel : des profils fictifs, les règles du code (gs-data.js, calcul/engine.js).
   Pour chaque profil : les étapes palier par palier, puis la mission jouée de bout en bout (chaque étape proposée est réussie),
   et le contrôle « aucun calcul écrit avant que ses nombres soient acquis ». Le dossier en argument permet de comparer avec une autre version
   du dépôt (avant / après) : node tools/audit_gs_maths.js /chemin/vers/main */
const path = require("node:path");
const R = path.resolve(process.argv[2] || path.join(__dirname, ".."));
global.window = global;
try { require(path.join(R, "etapes.js")); } catch (e) {}
const D = require(path.join(R, "gs-data.js")).ZooGSData || global.ZooGSData;
const E = require(path.join(R, "calcul", "engine.js"));
const cfg = D.calcConfig(null), its = D.calcPath(cfg);
const SPANS = [[1, 3], [1, 5], [0, 9]];
const lab = s => s.act === "gs" ? s.id : s.act + ":" + s.id;
const info = s => E.levelInfo(s.act, s.id) || {};
function native(st, loose) {
  const list = D.calcLive ? D.calcLive(st || {}, its, null, loose) : its;
  return list.map(it => { const o = { act: "gs", id: it.step.key, label: D.calcStepLabel(it.step), band: it.step.range - 1, lo: it.step.lo, hi: it.step.hi }; if (it.comp === "doigts") o.slot = "doigts"; return o; });
}
console.log("Dépôt : " + R);
console.log("\n=== Parcours GS habituel (aucun réglage) : " + its.length + " étapes ===");
SPANS.concat([[1, 5]]).forEach((r, i) => {
  const st = its.filter(x => x.step.range === i + 1);
  if (st.length) console.log("  palier " + (i + 1) + (i < 3 ? " (nombres " + r[0] + " à " + r[1] + ")" : " (« autant »)") + " : " + st.map(x => D.calcStepLabel(x.step)).join(" · "));
});
console.log("  calcul écrit (+, −) dans le parcours habituel : " + (its.some(x => /addition|soustraction/.test(x.comp)) ? "OUI" : "aucun"));

/* profils fictifs : parcours de la classe ou de l’élève, et ce que l’élève a déjà validé */
const PROFILS = [
  { nom: "Lina, GS, parcours habituel, débutante", paths: {} },
  { nom: "Noé, GS dans une classe GS-CP dont le parcours est « nombres, addition, soustraction, problèmes »", paths: { classes: { c1: { steps: ["nombres", "addition", "soustraction", "resous"] } } } },
  { nom: "Aya, GS, parcours à elle « nombres, addition »", paths: { students: { e1: { steps: ["nombres", "addition"] } } } },
  { nom: "Sam, GS, parcours à lui « nombres, doigts, cubes, voisin, compare »", paths: { students: { e1: { steps: ["nombres", "doigts", "cubes", "voisin", "compare"] } } } },
  { nom: "Zoé, GS, parcours habituel, déjà au palier 1 à 5 (palier 1 à 3 validé)", paths: {}, done: k => /-r1/.test(k) }
];
let bad = 0;
PROFILS.forEach(p => {
  const pa = E.pathFor(p.paths, "e1", "c1", false, "gs"), gs = {};
  if (p.done) its.forEach(x => { if (p.done(x.step.key)) gs[x.step.key] = { val: "2026-11-20" }; });
  console.log("\n=== " + p.nom + " ===");
  console.log("  parcours lu : " + (pa ? pa.join(", ") : "programme habituel de GS"));
  if (pa) E.gradeBands("gs", {}, pa, null, native(gs, !!pa && !pa.plain)).forEach((b, i) => { if (b.steps.length) console.log("  " + b.key + (i < 3 ? " (" + SPANS[i][0] + " à " + SPANS[i][1] + ")" : "") + " : " + b.steps.map(s => s.act === "gs" ? s.id : s.act + ":" + s.id + " « " + info(s).label + " »").join(" · ")); });
  /* la mission jouée : chaque étape proposée est réussie */
  const prog = {}, seq = []; let top = 0, zero = false;
  for (let n = 0; n < 200; n++) {
    const m = E.gradeMission("gs", {}, prog, pa, null, native(gs, !!pa && !pa.plain), gs, Date.now(), null), s = m.next;
    if (!s) break;
    if (s.act === "gs") { gs[s.id] = { val: "x" }; const it = its.find(x => x.step.key === s.id); if (it && !it.step.eq && it.comp !== "doigts") { top = Math.max(top, it.step.hi); if (it.step.lo === 0) zero = true; } }
    else {
      prog[s.act + ":" + s.id] = { ok: 1 };
      const lv = info(s), cap = lv.cap == null ? 0 : lv.cap, lo = lv.lo != null ? lv.lo : (lv.minChoice || 0);
      if ((s.act === "addition" || s.act === "soustraction") && (cap > Math.max(top, top === 9 ? 10 : 0) || (lo === 0 && !zero))) { bad++; seq.push("⚠️ " + lab(s) + " « " + lv.label + " » alors que l’élève connaît les nombres jusqu’à " + top + (zero ? "" : ", sans le zéro")); continue; }
    }
    seq.push(lab(s));
  }
  console.log("  mission jouée (" + seq.length + " étapes) : " + seq.slice(0, 60).join(" › ") + (seq.length > 60 ? " › …" : ""));
});
console.log("\n" + (bad ? "⚠️ " + bad + " calcul(s) écrit(s) proposé(s) avant que leurs nombres soient acquis" : "✓ aucun calcul écrit proposé avant que ses nombres soient acquis (profils ci-dessus)"));
