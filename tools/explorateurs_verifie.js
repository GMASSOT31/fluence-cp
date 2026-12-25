/* Les Explorateurs : vérifie une carte avec le vrai moteur du jeu.
     node tools/explorateurs_verifie.js paris            → contrôle seul (code de sortie 1 si la carte n’est pas jouable)
     node tools/explorateurs_verifie.js paris --ecrire   → pose le départ sur une voie et retire les cachettes injoignables
     node tools/explorateurs_verifie.js chemin/carte.json → même contrôle pour une carte rangée hors du dépôt
   Une carte est jouable si : le départ est libre, au moins 4 cachettes sont joignables à pied depuis le départ,
   dont une près d’un repère, et tous les repères annoncés existent. */
const fs = require("node:fs"), path = require("node:path");
require("../explorateurs/formes.js"); require("../explorateurs/moteur.js");
const X = globalThis.ZooExplo;
function verifie(id, ecrire) {
  const f = /\.json$/.test(id) ? path.resolve(id) : path.join(__dirname, "..", "explorateurs", "cartes", id, "carte.json"), carte = JSON.parse(fs.readFileSync(f, "utf8"));
  let M = X.monde(carte), notes = [];
  if (!M.libre(carte.depart.p[0], carte.depart.p[1])) {
    const p = M.proche(carte.depart.p[0], carte.depart.p[1], 40);
    if (!p) return { ok: false, notes: ["départ impossible à poser"] };
    notes.push("départ déplacé de " + Math.hypot(p[0] - carte.depart.p[0], p[1] - carte.depart.p[1]).toFixed(1) + " unités");
    carte.depart.p = [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100]; M = X.monde(carte);
  }
  const J = X.joignables(M), C = carte.missions.cachettes, ids = M.reperes.map(r => r.id);
  const bons = C.filter(c => J.atteint(c.p, 2) && (!c.repere || ids.indexOf(c.repere) >= 0)).map(c => {
    if (M.libre(c.p[0], c.p[1])) return c;
    const p = M.proche(c.p[0], c.p[1], 3); return p ? Object.assign({}, c, { p: [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100] }) : c;
  });
  if (bons.length < C.length) notes.push((C.length - bons.length) + " cachette(s) injoignable(s) retirée(s) : " + C.filter(c => !J.atteint(c.p, 2)).map(c => c.lieu).join(", "));
  const avecRepere = bons.filter(c => c.repere).length;
  const ok = J.depart && bons.length >= 4 && avecRepere >= 1;
  if (ecrire) { carte.missions.cachettes = bons; fs.writeFileSync(f, JSON.stringify(carte) + "\n"); }
  return { ok, notes, cases: J.n, cachettes: bons.length, avecRepere, reperes: ids.length, voies: carte.voies.length, batiments: carte.batiments.length, zones: carte.zones.length, arbres: carte.arbres.length, limites: carte.limites, depart: carte.depart };
}
module.exports = { verifie };
if (require.main === module) {
  const id = process.argv[2], r = verifie(id, process.argv.indexOf("--ecrire") > 0);
  console.log(id + " : " + (r.ok ? "jouable" : "NON JOUABLE") + " · " + JSON.stringify(r));
  process.exitCode = r.ok ? 0 : 1;
}
