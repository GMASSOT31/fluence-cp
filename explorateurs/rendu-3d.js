/* Les Explorateurs — rendu 3D (Three.js, copie locale dans vendor/, licence MIT).
   Module chargé à part : si un ancien appareil ne sait pas le lire, le jeu passe tout seul au rendu de secours.
   Tout le décor fixe est fondu en quelques gros blocs colorés par sommet : très peu d’appels de dessin. */
import * as T from '../vendor/three.module.min.js';

const X = window.ZooExplo, F = window.ZooExploFormes;
const BLOC = 96;

class Lot {
  constructor() { this.p = []; this.n = []; this.c = []; }
  tri(a, b, c, n, col) {
    // sens des sommets remis d’accord avec la normale
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    if ((uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] < 0) { const t = b; b = c; c = t; }
    this.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    this.n.push(n[0], n[1], n[2], n[0], n[1], n[2], n[0], n[1], n[2]);
    const r = ((col >> 16) & 255) / 255, g = ((col >> 8) & 255) / 255, bl = (col & 255) / 255;
    // couleurs écrites en sRGB dans les données : converties en linéaire pour l’éclairage
    const R = Math.pow(r, 2.2), G = Math.pow(g, 2.2), B = Math.pow(bl, 2.2);
    this.c.push(R, G, B, R, G, B, R, G, B);
  }
  face(pts, n, col) { for (let i = 1; i < pts.length - 1; i++) this.tri(pts[0], pts[i], pts[i + 1], n, col); }
  formes(liste, Tr) {
    const ca = Math.cos(Tr.angle || 0), sa = Math.sin(Tr.angle || 0);
    for (const f of liste) for (const fa of F.facettes(f)) {
      const n = [fa.n[0] * ca - fa.n[2] * sa, fa.n[1], fa.n[0] * sa + fa.n[2] * ca];
      this.face(fa.p.map(q => F.place(Tr, q)), n, fa.col);
    }
  }
  maille(mat) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere();
    this.p = this.n = this.c = null;
    return new T.Mesh(g, mat);
  }
}

function cree(conteneur, M, o) {
  o = o || {};
  const cv = document.createElement('canvas');
  const rendu = new T.WebGLRenderer({ canvas: cv, antialias: !o.petit, powerPreference: 'default' });
  rendu.outputColorSpace = T.SRGBColorSpace;
  const ciel = 0xa6d7e5, scene = new T.Scene();
  scene.background = new T.Color(ciel); scene.fog = new T.Fog(ciel, 90, 210);
  const cam = new T.PerspectiveCamera(X.K.FOV, 1, .3, 1200);
  scene.add(new T.HemisphereLight(0xfff4db, 0x597c70, 2.3));
  const soleil = new T.DirectionalLight(0xffe6bd, 1.9); soleil.position.set(-80, 120, 40); scene.add(soleil);
  const mat = new T.MeshLambertMaterial({ vertexColors: true }), matLoin = new T.MeshLambertMaterial({ vertexColors: true, fog: false });
  conteneur.innerHTML = ''; conteneur.appendChild(cv);

  /* ---------- décor fixe, par blocs ---------- */
  const lots = new Map(), L = M.lim;
  const lot = (x, z) => { const k = Math.floor((x - L[0]) / BLOC) + ',' + Math.floor((z - L[1]) / BLOC); let l = lots.get(k); if (!l) lots.set(k, l = new Lot()); return l; };
  const HAUT = [0, 1, 0];
  const teinte = v => X.teinte(v);
  // sol : un grand rectangle qui déborde de la carte (le brouillard cache le bord)
  { const l = new Lot(), m = 260, sol = teinte(M.carte.sol || '#92be83'); l.face([[L[0] - m, -.02, L[1] - m], [L[0] - m, -.02, L[3] + m], [L[2] + m, -.02, L[3] + m], [L[2] + m, -.02, L[1] - m]], HAUT, sol); const s = l.maille(new T.MeshLambertMaterial({ vertexColors: true })); s.frustumCulled = false; scene.add(s); }
  const ZONE = { eau: 0x6fb7d2, parc: 0x7fb46f, place: 0xd9cfb6, sable: 0xe0d3a8 };
  function plat(poly, y, col) {
    const contour = poly.map(p => new T.Vector2(p[0], p[1]));
    if (contour.length > 3 && contour[0].equals(contour[contour.length - 1])) contour.pop();
    let tris; try { tris = T.ShapeUtils.triangulateShape(contour, []); } catch (e) { return; }
    for (const t of tris) { const a = contour[t[0]], b = contour[t[1]], c = contour[t[2]]; lot((a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3).tri([a.x, y, a.y], [b.x, y, b.y], [c.x, y, c.y], HAUT, col); }
  }
  for (const z of M.zones) plat(z.p, z.t === 'eau' ? .012 : .02, ZONE[z.t] || ZONE.parc);
  // voies : une bordure claire, la chaussée par-dessus, un rond à chaque angle pour fermer les coudes
  function ruban(a, b, w, y, col, l) {
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz), nx = -dz / len * w / 2, nz = dx / len * w / 2;
    l.face([[a[0] + nx, y, a[1] + nz], [b[0] + nx, y, b[1] + nz], [b[0] - nx, y, b[1] - nz], [a[0] - nx, y, a[1] - nz]], HAUT, col);
    const pts = []; for (let k = 0; k < 6; k++) pts.push([a[0] + Math.cos(k * Math.PI / 3) * w / 2, y, a[1] + Math.sin(k * Math.PI / 3) * w / 2]);
    l.face(pts, HAUT, col);
  }
  for (const s of M.segs) { const l = lot((s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2); ruban(s.a, s.b, s.w + .9, .035, 0xeee3cf, l); ruban(s.a, s.b, s.w, s.pied ? .06 : .085, s.pied ? 0xcec0a3 : 0x7d8988, l); }
  // bâtiments : murs droits et toit plat
  for (const b of M.bats) {
    if (!b.vu) continue;
    const l = lot((b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2), n = b.p.length;
    for (let i = 0; i < n; i++) { const a = b.p[i], c = b.p[(i + 1) % n], ex = c[0] - a[0], ez = c[1] - a[1], len = Math.hypot(ex, ez); if (len < .01) continue; l.face([[a[0], 0, a[1]], [c[0], 0, c[1]], [c[0], b.h, c[1]], [a[0], b.h, a[1]]], [ez * b.sens / len, 0, -ex * b.sens / len], b.mur); }
    const contour = b.p.map(p => new T.Vector2(p[0], p[1])); let tris = []; try { tris = T.ShapeUtils.triangulateShape(contour, []); } catch (e) { }
    for (const t of tris) l.tri([contour[t[0]].x, b.h, contour[t[0]].y], [contour[t[1]].x, b.h, contour[t[1]].y], [contour[t[2]].x, b.h, contour[t[2]].y], HAUT, b.toit);
  }
  // arbres : un tronc et un feuillage à facettes (peu de triangles)
  const VERTS = [0x4e985e, 0x65a969, 0x7aaf63];
  M.arbres.forEach((a, i) => {
    const l = lot(a[0], a[1]), h = a[2], r = .95 + ((i * 37) % 10) / 15;
    l.formes([{ f: 'tige', a: [0, 0, 0], b: [0, h, 0], ra: .21, rb: .13, n: 5, col: 0x806244 }, { f: 'tige', a: [0, h - .4, 0], b: [0, h + .6, 0], ra: r * .55, rb: r, n: 6, col: VERTS[i % 3] }, { f: 'tige', a: [0, h + .6, 0], b: [0, h + 1.9, 0], ra: r, rb: r * .25, n: 6, col: VERTS[(i + 1) % 3] }], { x: a[0], z: a[1] });
  });
  // repères : ceux qu’on doit voir de loin échappent au brouillard
  const loin = new Lot(); let aLoin = false;
  for (const r of M.reperes) { const Tr = { x: r.x, z: r.z, angle: r.angle, ech: r.echelle }; if (r.lointain) { loin.formes(r.formes, Tr); aLoin = true; } else lot(r.x, r.z).formes(r.formes, Tr); }
  const blocs = [];
  for (const l of lots.values()) { if (!l.p.length) continue; const m = l.maille(mat); scene.add(m); blocs.push(m); }
  if (aLoin) { const m = loin.maille(matLoin); m.frustumCulled = true; scene.add(m); }

  /* ---------- ce qui bouge ---------- */
  function objet(liste) { const l = new Lot(); l.formes(liste, { x: 0, z: 0 }); const g = new T.Group(); g.add(l.maille(mat)); scene.add(g); return g; }
  function pose(g, x, y, z, angle, ech) { g.position.set(x, y, z); g.rotation.y = -angle; g.scale.setScalar(ech); }
  const joueur = objet(F.avatar()), betes = {}, friandise = objet(F.friandise());
  const tache = new T.Mesh(new T.CircleGeometry(.8, 14), new T.MeshBasicMaterial({ color: 0x1d2b25, transparent: true, opacity: .28, depthWrite: false })); tache.rotation.x = -Math.PI / 2; scene.add(tache);
  const anneau = new T.Mesh(new T.TorusGeometry(2.4, .1, 6, 30), new T.MeshBasicMaterial({ color: 0xf6d378 })); anneau.rotation.x = -Math.PI / 2; scene.add(anneau);
  const balise = new T.Group(), matBalise = new T.MeshBasicMaterial({ color: 0x3ee8d7 });
  { const a = new T.Mesh(new T.TorusGeometry(3.4, .2, 6, 30), matBalise); a.rotation.x = -Math.PI / 2; balise.add(a); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([0, 0, -6.2, 1.5, 0, -3.9, -1.5, 0, -3.9], 3)); const f = new T.Mesh(g, new T.MeshBasicMaterial({ color: 0x3ee8d7, side: T.DoubleSide })); balise.add(f); scene.add(balise); }
  friandise.visible = false;

  let larg = 1, haut = 1, niveau = 0;
  const RATIO = [1, .8, .62, .5], BRUME = [[90, 210], [80, 180], [70, 150], [60, 125]];
  function taille(w, h) { larg = w; haut = h; rendu.setPixelRatio(Math.min(window.devicePixelRatio || 1, o.petit ? 1.15 : 1.65) * RATIO[niveau]); rendu.setSize(w, h); cam.aspect = w / Math.max(1, h); cam.updateProjectionMatrix(); }
  function qualite(n) { niveau = Math.min(RATIO.length - 1, n); scene.fog.near = BRUME[niveau][0]; scene.fog.far = BRUME[niveau][1]; taille(larg, haut); }

  function dessine(E) {
    const J = E.J, c = E.cam;
    if (cam.fov !== E.fov) { cam.fov = E.fov; cam.updateProjectionMatrix(); }
    cam.position.set(c.pos[0], c.pos[1], c.pos[2]); cam.up.set(c.haut[0], c.haut[1], c.haut[2]); cam.lookAt(c.cib[0], c.cib[1], c.cib[2]);
    const voit = E.vue !== 'yeux' || !!E.trans;
    joueur.visible = voit; tache.visible = voit; pose(joueur, J.x, J.saut + .09, J.z, J.lacet, 1.25); tache.position.set(J.x, .11, J.z);
    for (const k in betes) betes[k].visible = false;
    if (E.animal) { const a = E.animal, g = betes[a.espece] || (betes[a.espece] = objet(F.animal(a.espece))); g.visible = true; pose(g, a.x, a.y + .09, a.z, a.rot, a.ech); }
    friandise.visible = !!E.friandise; if (E.friandise) pose(friandise, E.friandise.x, E.friandise.y, E.friandise.z, E.friandise.rot, 1);
    anneau.visible = !!E.anneau; if (E.anneau) { anneau.position.set(E.anneau.x, .16, E.anneau.z); anneau.scale.setScalar(E.anneau.ech); }
    balise.visible = E.vue === 'haut'; if (balise.visible) { balise.position.set(J.x, .2, J.z); balise.rotation.y = -J.lacet; balise.children[0].scale.setScalar(1 + Math.sin(E.temps * 4) * .1); }
    // un bloc trop loin dans le brouillard n’est pas dessiné du tout
    const lim = scene.fog.far + 20;
    for (const b of blocs) { const s = b.geometry.boundingSphere; b.visible = Math.hypot(s.center.x - c.pos[0], s.center.z - c.pos[2]) - s.radius < lim; }
    rendu.render(scene, cam);
  }
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); if (o.perdu) o.perdu(); });
  return {
    dessine, taille, qualite, type: '3d',
    detruit() { try { rendu.dispose(); } catch (e) { } if (cv.parentNode) cv.parentNode.removeChild(cv); },
    info() { return { appels: rendu.info.render.calls, triangles: rendu.info.render.triangles, blocs: blocs.length }; }
  };
}

window.ZooExplo3D = { cree };
if (window.ZooExplo3DPret) window.ZooExplo3DPret();
