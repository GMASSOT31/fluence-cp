/* Les Explorateurs : règles du moteur, sans navigateur (node tools/test_explorateurs_moteur.js).
   Commandes des trois vues, diagonales, relâchement, murs, caméra, missions, et « jouabilité » de chaque carte du registre. */
const A = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
require("../explorateurs/formes.js"); require("../explorateurs/moteur.js");
const X = globalThis.ZooExplo, { verifie } = require("./explorateurs_verifie.js");
const dir = path.join(__dirname, "..", "explorateurs", "cartes"), lit = id => JSON.parse(fs.readFileSync(path.join(dir, id, "carte.json"), "utf8"));
let n = 0; function ok(t) { n++; console.log("OK " + t); }
const pres = (a, b, e) => Math.abs(a - b) <= (e || 1e-6);
function joueur(M, c) { const p = c.depart.p, l = (c.depart.cap || 0) * Math.PI / 180; return { x: p[0], z: p[1], lacet: l, cx: Math.sin(l), cz: -Math.cos(l), gl: 0 }; }
/* un terrain nu : une grande place sans rien, pour mesurer les commandes sans obstacle */
const NU = { id: "nu", limites: [-100, -100, 100, 100], depart: { p: [0, 0], cap: 0 }, noms: [], voies: [], batiments: [], arbres: [], reperes: [], zones: [{ t: "place", p: [[-90, -90], [90, -90], [90, 90], [-90, 90]] }], missions: { cachettes: [] } };
function marche(M, J, jx, jz, vue, s) { for (let i = 0; i < Math.round(s * 60); i++) X.avance(M, J, jx, jz, 1 / 60, vue); }

/* 1. vue du haut et vue de derrière : le joystick suit les axes du plan */
{
  const M = X.monde(NU);
  for (const vue of ["haut", "trois"]) {
    let J = joueur(M, NU); marche(M, J, 0, -1, vue, 1); A.ok(pres(J.x, 0) && J.z < -5, vue + " : haut = nord");
    J = joueur(M, NU); marche(M, J, 1, 0, vue, 1); A.ok(J.x > 5 && pres(J.z, 0), vue + " : droite = est");
    J = joueur(M, NU); marche(M, J, 0, 1, vue, 1); A.ok(pres(J.x, 0) && J.z > 5, vue + " : bas = sud");
    J = joueur(M, NU); marche(M, J, -1, 0, vue, 1); A.ok(J.x < -5 && pres(J.z, 0), vue + " : gauche = ouest");
    /* même après avoir tourné en vue « yeux », les axes du plan ne changent pas */
    J = joueur(M, NU); marche(M, J, 1, 0, "yeux", 1.2); const x0 = J.x, z0 = J.z; marche(M, J, 0, -1, vue, 1); A.ok(pres(J.x, x0) && J.z < z0 - 5, vue + " : nord après un demi-tour");
  }
  ok("vue du haut et vue de derrière : haut, bas, gauche, droite suivent toujours le plan");
}
/* 2. diagonales normalisées, vitesse progressive, zone morte */
{
  const M = X.monde(NU); let J = joueur(M, NU); marche(M, J, 0, -1, "haut", 1); const droit = Math.hypot(J.x, J.z);
  J = joueur(M, NU); marche(M, J, 1, -1, "haut", 1); const diag = Math.hypot(J.x, J.z);
  A.ok(pres(droit, diag, .01), "diagonale " + diag.toFixed(2) + " = tout droit " + droit.toFixed(2)); A.ok(pres(droit, X.K.VIT, .2));
  J = joueur(M, NU); marche(M, J, 0, -.5, "haut", 1); const demi = Math.hypot(J.x, J.z); A.ok(demi > 1 && demi < droit * .6, "demi-course plus lente : " + demi.toFixed(2));
  J = joueur(M, NU); marche(M, J, .08, -.08, "haut", 1); A.ok(J.x === 0 && J.z === 0, "zone morte");
  A.deepEqual(X.forme(0, 0), [0, 0]); A.ok(pres(Math.hypot.apply(null, X.forme(3, 4)), 1));
  ok("diagonales à la même vitesse que tout droit (" + droit.toFixed(2) + "), demi-course lente, zone morte au centre");
}
/* 3. vue « avec mes yeux » : devant = là où l’on regarde, après 90° et 180° ; rien ne bouge au relâchement */
{
  const M = X.monde(NU); let J = joueur(M, NU);
  marche(M, J, 0, -1, "yeux", 1); A.ok(pres(J.x, 0) && J.z < -5, "au départ, devant = nord");
  const tourne = cible => { let g = 0; while (Math.abs(J.lacet - cible) > .02 && g++ < 2000) X.avance(M, J, J.lacet < cible ? 1 : -1, 0, 1 / 240, "yeux"); };
  let x0 = J.x, z0 = J.z; tourne(Math.PI / 2); A.ok(pres(J.x, x0) && pres(J.z, z0), "tourner sur place ne déplace pas");
  marche(M, J, 0, -1, "yeux", 1); A.ok(J.x > x0 + 5 && pres(J.z, z0, .3), "après 90° à droite, devant = est");
  x0 = J.x; z0 = J.z; tourne(Math.PI); marche(M, J, 0, -1, "yeux", 1); A.ok(J.z > z0 + 5 && pres(J.x, x0, .3), "après 180°, devant = sud");
  x0 = J.x; z0 = J.z; marche(M, J, 0, 1, "yeux", 1); A.ok(J.z < z0 - 2 && J.z > z0 - X.K.VIT_YEUX, "reculer : vers l’arrière, moins vite");
  x0 = J.x; z0 = J.z; const l0 = J.lacet; marche(M, J, 0, 0, "yeux", 2); A.ok(J.x === x0 && J.z === z0 && J.lacet === l0, "aucune dérive au relâchement");
  const c = X.cameraCible("yeux", J); A.ok(pres(c.cib[0] - c.pos[0], J.cx * 10, 1e-6) && pres(c.cib[2] - c.pos[2], J.cz * 10, 1e-6), "la caméra regarde dans le sens de la marche");
  ok("vue « avec mes yeux » : devant suit le regard après 90° et 180°, aucune dérive au relâchement");
}
/* 4. murs : on ne traverse pas, on glisse, on contourne ; jamais dans un bâtiment */
{
  const c = lit("essai"), M = X.monde(c); let dedans = 0, pas = 0;
  let s = 7; const alea = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let e = 0; e < 40; e++) {
    const J = joueur(M, c), a = alea() * 6.283, vue = e % 2 ? "haut" : "trois";
    for (let i = 0; i < 900; i++) { const b = a + Math.sin(i / 40 + e) * 1.2; X.avance(M, J, Math.cos(b), Math.sin(b), 1 / 30, vue); pas++; if (M.dansBat(J.x, J.z) || !M.libre(J.x, J.z)) dedans++; }
  }
  A.equal(dedans, 0, "jamais hors des zones permises sur " + pas + " pas");
  /* contre un mur, de biais : on avance encore (glissade), on ne reste pas collé */
  const b = c.batiments[0], cx = b.p.reduce((t, p) => t + p[0], 0) / b.p.length, cz = b.p.reduce((t, p) => t + p[1], 0) / b.p.length;
  let J = null; for (let r = 4; r < 40 && !J; r += 1) for (let k = 0; k < 16 && !J; k++) { const x = cx + Math.cos(k * .3927) * r, z = cz + Math.sin(k * .3927) * r; if (M.libre(x, z)) J = { x, z, lacet: 0, cx: 0, cz: -1, gl: 0 }; }
  const d0 = Math.hypot(cx - J.x, cz - J.z), ux = (cx - J.x) / d0, uz = (cz - J.z) / d0; let bouge = 0, x1 = J.x, z1 = J.z;
  for (let i = 0; i < 240; i++) { if (X.avance(M, J, ux * .8 - uz * .6, uz * .8 + ux * .6, 1 / 30, "haut")) bouge++; A.equal(M.dansBat(J.x, J.z), null); }
  A.ok(bouge > 120 && Math.hypot(J.x - x1, J.z - z1) > 6, "glisse le long du mur (" + bouge + " pas sur 240)");
  ok("murs : " + pas + " pas au hasard sans jamais entrer dans un bâtiment ; de biais contre un mur, on glisse");
}
/* 5. caméra de derrière : jamais dans un bâtiment, se relève et se rapproche quand un bâtiment gêne */
{
  for (const id of ["essai", "paris", "buffon"]) {
    const c = lit(id), M = X.monde(c), R = X.joignables(M); let vus = 0, gene = 0, s = 11; const alea = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let e = 0; e < 4000 && vus < 600; e++) {
      const x = c.limites[0] + alea() * (c.limites[2] - c.limites[0]), z = c.limites[1] + alea() * (c.limites[3] - c.limites[1]);
      if (!M.libre(x, z) || !R.atteint([x, z], .5)) continue; vus++;
      const J = { x, z, cx: 0, cz: -1, lacet: 0, gl: 0 }, r = X.recul(M, J, false), cam = X.cameraCible("trois", J, r);
      A.ok(r.off >= 3 && r.off <= 15 && r.h > 2 && r.h <= 40, id + " : recul " + r.off + ", hauteur " + r.h);
      const b = M.dansBat(cam.pos[0], cam.pos[2]); if (b) A.ok(cam.pos[1] > b.h + .5, id + " : caméra au-dessus du toit, jamais dans le bâtiment");
      if (r.off < 15 || r.h > 12) gene++;
    }
    A.ok(vus >= 300, id + " : assez de points essayés"); A.ok(gene > 0, id + " : la caméra s’adapte quelque part");
  }
  const h = X.cameraCible("haut", { x: 3, z: 4, cx: 1, cz: 0 }); A.deepEqual(h.haut, [0, 0, -1]); A.deepEqual(h.pos, [3, X.K.HAUT_VUE, 4]);
  ok("caméra de derrière : toujours hors des bâtiments, se rapproche et se relève quand un bâtiment gêne ; vue du haut le nord en haut");
}
/* 6. chaque carte du registre est jouable, et ses missions tombent sur des endroits joignables */
{
  const reg = JSON.parse(fs.readFileSync(path.join(dir, "index.json"), "utf8")).cartes;
  A.deepEqual(reg.map(c => c.id + ":" + c.acces), ["paris:publique", "buffon:autorisee", "essai:publique"]); A.ok(reg[2].essai && !reg.some(c => c.acces === "privee"), "aucune carte privée au registre du site");
  for (const e of reg) {
    const r = verifie(e.id, false); A.ok(r.ok, e.id + " jouable : " + JSON.stringify(r.notes));
    const c = lit(e.id), M = X.monde(c), R = X.joignables(M);
    A.equal(c.id, e.id); A.ok(c.depart && M.libre(c.depart.p[0], c.depart.p[1]), e.id + " : départ libre");
    for (let g = 1; g <= 25; g++) {
      let s = g * 97; const ms = X.choisit(c, M, () => (s = (s * 16807) % 2147483647) / 2147483647);
      A.equal(ms.length, 3, e.id + " : trois missions"); A.deepEqual(ms.map(m => m.mode), ["plan", "yeux", "repere"]);
      ms.forEach(m => A.ok(R.atteint(m.p, 2), e.id + " : mission joignable à pied"));
      A.ok(ms[2].repere && M.reperes.indexOf(ms[2].repere) >= 0, e.id + " : la 3e mission s’appuie sur un repère");
      A.equal(new Set(ms.map(m => m.p.join())).size, 3, e.id + " : trois cachettes différentes");
    }
    if (e.id !== "essai") { A.match(c.source.attribution, /OpenStreetMap/); A.match(c.source.licence, /ODbL/); }
  }
  ok("les " + reg.length + " cartes sont jouables : départ libre, trois missions joignables à pied, un repère pour la troisième, source et licence écrites");
}
console.log(n + " parties réussies");
