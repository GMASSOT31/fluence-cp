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
/* 7. l’épreuve de deux minutes : toutes les suites de trois animaux qui peuvent sortir sont faisables et comparables */
{
  const EP = X.EPREUVE, H = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]), bilan = [];
  A.equal(EP.DUREE, 120000); A.equal(EP.ANIMAUX, 3);
  for (const id of ["paris", "buffon", "essai"]) {
    const c = lit(id), M = X.monde(c), L = M.lim, gx = Math.ceil(L[2] - L[0]), gz = Math.ceil(L[3] - L[1]), lib = new Uint8Array(gx * gz);
    for (let z = 0; z < gz; z++) for (let x = 0; x < gx; x++) lib[z * gx + x] = M.libre(L[0] + x + .5, L[1] + z + .5) ? 1 : 0;
    /* plus court chemin à pied (cases d’une unité, diagonales comprises) depuis un point */
    const cache = {};
    const champ = p => { const D = new Float32Array(gx * gz).fill(1e9), B = [], put = (d, i) => { const k = Math.floor(d * 2); (B[k] || (B[k] = [])).push(i); }; let q = null; for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) { const x = Math.floor(p[0] - L[0]) + a, z = Math.floor(p[1] - L[1]) + b; if (x >= 0 && z >= 0 && x < gx && z < gz && lib[z * gx + x] && (!q || a * a + b * b < q[1])) q = [z * gx + x, a * a + b * b]; }
      D[q[0]] = 0; put(0, q[0]);
      for (let k = 0; k < B.length; k++) if (B[k]) for (let n = 0; n < B[k].length; n++) { const i = B[k][n], x = i % gx, z = (i - x) / gx, d = D[i]; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const u = x + a, v = z + b, j = v * gx + u; if ((!a && !b) || u < 0 || v < 0 || u >= gx || v >= gz || !lib[j]) continue; const nd = d + (a && b ? 1.4142 : 1); if (nd < D[j] - 1e-4) { D[j] = nd; put(nd, j); } } }
      return D; };
    const pied = (p, q) => { const D = cache[p.join()] || (cache[p.join()] = champ(p)); let m = 1e9; for (let u = -3; u <= 3; u++) for (let v = -3; v <= 3; v++) { const x = Math.floor(q[0] - L[0]) + u, z = Math.floor(q[1] - L[1]) + v; if (x >= 0 && z >= 0 && x < gx && z < gz) m = Math.min(m, D[z * gx + x]); } return m; };
    const T = X.epreuves(c), dep = c.depart.p; A.ok(T.length >= 20, id + " : assez de parties différentes (" + T.length + ")");
    let lent = 0, vite = 1e9;
    for (const t of T) {
      const [a, b, f] = t.c.map(q => q.p), s = pied(dep, a) + pied(a, b) + pied(b, f);
      A.ok(t.dist >= EP.DIST[0] && t.dist <= EP.DIST[1], id + " : marche dans la fourchette"); A.ok(H(a, dep) >= 35 && H(a, b) >= 35 && H(a, f) >= 30 && H(b, f) >= 30 && t.c[2].repere, id + " : cachettes espacées, repère pour la dernière");
      lent = Math.max(lent, s / X.K.VIT_YEUX + 2 * 1.9); vite = Math.min(vite, (t.dist - 5 * X.K.PRES) / X.K.VIT + 2 * 1.85);
    }
    A.ok(lent < 72, id + " : la partie la plus longue laisse au moins 48 s pour chercher (" + lent.toFixed(0) + " s de marche)");
    A.ok(vite * 1000 > EP.MINI, id + " : le minimum accepté par le serveur (" + EP.MINI / 1000 + " s) reste sous tout temps possible (" + vite.toFixed(1) + " s)");
    bilan.push(id + " " + T.length + " parties, marche " + vite.toFixed(0) + " à " + lent.toFixed(0) + " s");
  }
  /* le serveur connaît la même épreuve ; une carte modifiée doit changer de règle (les anciens records ne se comparent plus) */
  const sql = fs.readFileSync(path.join(__dirname, "..", "supabase", "migrations", "20270101_explorateurs_record_classe.sql"), "utf8");
  for (const [id, cl] of [["paris", "false"], ["buffon", "true"]]) A.ok(sql.includes("('" + id + "', '" + EP.REGLE + "', " + EP.MINI + ", " + cl + ")"), id + " : même règle et même minimum côté serveur");
  const empreinte = require("node:crypto").createHash("sha256").update(JSON.stringify([EP, X.K, ["paris", "buffon"].map(id => { const c = lit(id); return [c.depart, c.missions, c.voies, c.batiments, c.zones, c.limites]; })])).digest("hex").slice(0, 16);
  A.equal(EP.REGLE + ":" + empreinte, "e1:96f2efd9141e1588", "une carte, une vitesse ou l’épreuve a changé : donner une nouvelle REGLE (moteur.js + fonction zoo__explo_epreuve), puis mettre à jour cette empreinte");
  ok("épreuve de 2 minutes : toujours faisable, distances comparables, même règle côté serveur (" + bilan.join(" ; ") + ")");
}
console.log(n + " parties réussies");
