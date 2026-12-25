/* Les Explorateurs — formes simples partagées par les deux rendus (3D et secours Canvas).
   Aucune dépendance : tout est décrit par quatre formes.
     boite : {f:"boite", c:[x,y,z] centre, d:[largeur,hauteur,profondeur], ry: angle, col}
     boule : {f:"boule", c:[x,y,z], r, s:[sx,sy,sz], col}
     tige  : {f:"tige", a:[x,y,z], b:[x,y,z], ra, rb, n: côtés, col}   (poutre, tronc, cône si rb = 0)
     poly  : {f:"poly", p:[[x,y,z]…], col}                              (plaque plane)
   Repère local : y vers le haut, « devant » = −z. Syntaxe ES5 (anciens iPad). */
(function (root) {
  "use strict";
  var PI = Math.PI;

  function boite(l, x, y, z, w, h, d, col, ry) { l.push({ f: "boite", c: [x, y, z], d: [w, h, d], col: col, ry: ry || 0 }); }
  function boule(l, x, y, z, r, col, s) { l.push({ f: "boule", c: [x, y, z], r: r, s: s || [1, 1, 1], col: col }); }
  function tige(l, a, b, ra, rb, n, col) { l.push({ f: "tige", a: a, b: b, ra: ra, rb: rb, n: n || 6, col: col }); }
  function suite(graine) { var s = graine >>> 0; return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
  if (!Math.imul) Math.imul = function (a, b) { var ah = (a >>> 16) & 0xffff, al = a & 0xffff, bh = (b >>> 16) & 0xffff, bl = b & 0xffff; return (al * bl + (((ah * bl + al * bh) << 16) >>> 0)) | 0; };

  /* ---------- l'explorateur (avatar générique) ---------- */
  function avatar() {
    var l = [], k;
    boule(l, 0, 1.59, 0, .44, 0xffd0a6);                       // tête
    boule(l, 0, 1.78, .1, .46, 0x564331, [1, .65, 1]);         // cheveux
    boite(l, 0, 2.02, -.02, 1.1, .08, 1.1, 0xd9b46a);          // bord du chapeau
    boite(l, 0, 2.16, .02, .62, .26, .62, 0xc79c4e);           // chapeau
    boule(l, 0, .92, 0, .65, 0x2d8192, [.72, .88, .53]);       // corps
    for (k = -1; k <= 1; k += 2) {
      boite(l, k * .23, .37, 0, .28, .65, .3, 0x314b68);       // jambes
      boite(l, k * .23, .08, -.09, .33, .19, .53, 0x423e31);   // chaussures
      boule(l, k * .46, .9, 0, .18, 0xffd0a6);                 // mains
    }
    boite(l, 0, .97, .36, .65, .66, .23, 0xe8a95c);            // sac à dos
    boule(l, -.15, 1.65, -.39, .052, 0x252c29); boule(l, .15, 1.65, -.39, .052, 0x252c29);
    return l;
  }

  /* ---------- les animaux à ramener ---------- */
  var ESPECES = {
    lion: { nom: "le lion", emoji: "🦁", gout: "🍖" },
    girafe: { nom: "la girafe", emoji: "🦒", gout: "🌿" },
    elephant: { nom: "l’éléphant", emoji: "🐘", gout: "🍎" },
    zebre: { nom: "le zèbre", emoji: "🦓", gout: "🌾" },
    singe: { nom: "le singe", emoji: "🐒", gout: "🍌" }
  };
  function animal(espece) {
    var l = [], lion = espece === "lion", gir = espece === "girafe", ele = espece === "elephant", zeb = espece === "zebre";
    var c = lion ? 0xe9a64a : gir ? 0xf0c66c : ele ? 0xc2b0a5 : zeb ? 0xf2f0ea : 0x9a6a44, h = gir ? 1.8 : 1, x, z, j;
    boule(l, 0, h, 0, .72, c, [.7, .78, 1.18]);
    for (x = -1; x <= 1; x += 2) for (z = -1; z <= 1; z += 2) boite(l, x * .38, h / 2, z * .47, .25, h, .25, c);
    if (gir) {
      boite(l, 0, 2.48, -.55, .32, 1.7, .37, c); boule(l, 0, 3.35, -.67, .32, c, [.71, .7, 1.3]);
      for (j = 0; j < 7; j++) boule(l, j % 2 ? .46 : -.46, 1.65 + (j % 3) * .14, -.38 + j * .12, .15, 0x855b36, [.3, 1, 1]);
    } else {
      if (lion) boule(l, 0, 1.55, -.71, .78, 0xb86b26, [.9, .96, .8]);
      boule(l, 0, 1.62, -.91, .48, c);
      for (x = -1; x <= 1; x += 2) boule(l, x * .28, 1.99, -.92, .16, c);
      boule(l, 0, 1.42, -1.23, .25, 0xfbe9c0, [1, .7, .5]); boule(l, 0, 1.5, -1.43, .08, 0x332a24);
      if (ele) { for (x = -1; x <= 1; x += 2) boule(l, x * .51, 1.63, -.88, .46, 0xb49b98, [.4, 1, .75]); tige(l, [0, 1.42, -1.3], [0, .8, -1.56], .2, .13, 7, c); }
      if (zeb) for (j = 0; j < 5; j++) boite(l, 0, 1.02, -.6 + j * .3, 1.04, 1.0, .09, 0x3a3a3a);
    }
    return l;
  }
  function friandise() { var l = []; tige(l, [0, .31, 0], [0, -.31, 0], .22, 0, 8, 0xf4ad3f); boite(l, 0, .37, 0, .10, .22, .11, 0x65a969); return l; }

  /* ---------- repères : chaque type rend {formes, emprise, icone, haut} ----------
     emprise = polygones au sol infranchissables ([[x,z]…] en repère local), haut = hauteur totale. */
  var TYPES = {};

  // Grande tour en treillis de fer (silhouette stylisée, formes originales).
  TYPES["tour-treillis"] = function (o) {
    var H = o.taille || 148, b = o.base || H * .19, l = [], col = o.col || 0x8a6a4a, fonce = 0x6f553c, k, m;
    var h1 = H * .173, h2 = H * .35, h3 = H * .836, w1 = b * .52, w2 = b * .29, w3 = b * .07;
    var coins = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
    for (k = 0; k < 4; k++) {
      var sx = coins[k][0], sz = coins[k][1], nx = coins[(k + 1) % 4][0], nz = coins[(k + 1) % 4][1];
      tige(l, [sx * b, 0, sz * b], [sx * w1, h1, sz * w1], b * .15, b * .115, 4, col);                 // pieds
      tige(l, [sx * w1, h1, sz * w1], [sx * w2, h2, sz * w2], b * .10, b * .075, 4, col);
      tige(l, [sx * w2, h2, sz * w2], [sx * w3, h3, sz * w3], b * .07, b * .03, 4, col);
      // grande arche entre deux pieds voisins
      var ax = (sx + nx) / 2, az = (sz + nz) / 2, y0 = h1 * .50, y1 = h1 * .86;
      tige(l, [sx * b * .86, y0, sz * b * .86], [(sx * .55 + ax * .45) * b * .78, y1, (sz * .55 + az * .45) * b * .78], b * .045, b * .045, 4, fonce);
      tige(l, [(sx * .55 + ax * .45) * b * .78, y1, (sz * .55 + az * .45) * b * .78], [(nx * .55 + ax * .45) * b * .78, y1, (nz * .55 + az * .45) * b * .78], b * .045, b * .045, 4, fonce);
      tige(l, [(nx * .55 + ax * .45) * b * .78, y1, (nz * .55 + az * .45) * b * .78], [nx * b * .86, y0, nz * b * .86], b * .045, b * .045, 4, fonce);
      // croisillons des deux premiers étages
      tige(l, [sx * w1, h1, sz * w1], [nx * (w1 + w2) / 2, (h1 + h2) / 2, nz * (w1 + w2) / 2], b * .028, b * .028, 4, fonce);
      tige(l, [nx * w1, h1, nz * w1], [sx * (w1 + w2) / 2, (h1 + h2) / 2, sz * (w1 + w2) / 2], b * .028, b * .028, 4, fonce);
      tige(l, [sx * (w1 + w2) / 2, (h1 + h2) / 2, sz * (w1 + w2) / 2], [nx * w2, h2, nz * w2], b * .024, b * .024, 4, fonce);
      tige(l, [nx * (w1 + w2) / 2, (h1 + h2) / 2, nz * (w1 + w2) / 2], [sx * w2, h2, sz * w2], b * .024, b * .024, 4, fonce);
      for (m = 1; m <= 4; m++) {                                                                        // ceintures du fût
        var t = m / 5, y = h2 + (h3 - h2) * t, w = w2 + (w3 - w2) * t;
        tige(l, [sx * w, y, sz * w], [nx * w, y, nz * w], b * .016, b * .016, 4, fonce);
      }
    }
    boite(l, 0, h1, 0, w1 * 2.5, H * .016, w1 * 2.5, fonce);            // 1er étage
    boite(l, 0, h2, 0, w2 * 2.6, H * .014, w2 * 2.6, fonce);            // 2e étage
    boite(l, 0, h3, 0, w3 * 3.6, H * .014, w3 * 3.6, fonce);            // 3e étage
    boite(l, 0, h3 + H * .03, 0, w3 * 2.0, H * .045, w3 * 2.0, col);    // lanterne
    tige(l, [0, h3 + H * .05, 0], [0, H, 0], b * .03, b * .006, 4, col); // flèche
    var e = b * .22, emp = [];
    for (k = 0; k < 4; k++) { var cx = coins[k][0] * b, cz = coins[k][1] * b; emp.push({ p: [[cx - e, cz - e], [cx + e, cz - e], [cx + e, cz + e], [cx - e, cz + e]], h: h1 }); }
    return { formes: l, emprise: emp, icone: "🗼", haut: H, rayon: b * 1.5, lointain: true };
  };

  // Grand arbre remarquable : tronc trapu, fourche basse, large houppier. Procédural, sans photographie.
  TYPES["grand-arbre"] = function (o) {
    var alea = suite(o.graine || 2024274), bruit = function (n) { return (alea() - .5) * 2 * n; }, l = [], e = o.taille ? o.taille / 17 : 1;
    var ecorce = 0x5e5449, branche = 0x6a6056, verts = [0x4e985e, 0x65a969, 0x7aaf63];
    function membre(p, r, bout, rFin, courbe, pas, prof) {
      var chemin = [p], i, prec = p;
      for (i = 1; i <= pas; i++) {
        var t = i / pas, s = Math.sin(t * PI), v = [p[0] + (bout[0] - p[0]) * t + courbe[0] * s, p[1] + (bout[1] - p[1]) * t + courbe[1] * s, p[2] + (bout[2] - p[2]) * t + courbe[2] * s];
        var r0 = rFin + (r - rFin) * Math.pow(1 - (i - 1) / pas, 1.3), r1 = rFin + (r - rFin) * Math.pow(1 - t, 1.3);
        tige(l, [prec[0] * e, prec[1] * e, prec[2] * e], [v[0] * e, v[1] * e, v[2] * e], r0 * e, r1 * e, prof < 1 ? 8 : prof < 2 ? 6 : 4, prof < 2 ? ecorce : branche);
        chemin.push(v); prec = v;
      }
      return chemin;
    }
    membre([0, 0, 0], .76, [.18, 4.35, -.10], .55, [.12, 0, .1], 3, 0);
    var prim = [{ a: -2.75, rad: 6.7, h: 10.4, r: .37 }, { a: -1.85, rad: 4.7, h: 13.6, r: .32 }, { a: -.86, rad: 3.3, h: 15.1, r: .29 }, { a: .12, rad: 6.5, h: 10.7, r: .39 }, { a: .92, rad: 4.2, h: 14.5, r: .30 }, { a: 1.75, rad: 3.0, h: 14.9, r: .26 }, { a: 2.55, rad: 5.8, h: 12.1, r: .33 }], i, j, k;
    for (k = 0; k < 6; k++) { var ar = k * PI / 3 + bruit(.14); membre([0, .42, 0], .31, [Math.cos(ar) * 1.12, .025, Math.sin(ar) * 1.12], .06, [0, .15, 0], 2, 0); }
    for (i = 0; i < prim.length; i++) {
      var m = prim[i], dir = [Math.cos(m.a), 0, Math.sin(m.a)], pied = [.14 + bruit(.12), 3.12 + bruit(.46), -.1 + bruit(.1)];
      var bout = [dir[0] * m.rad, m.h, dir[2] * m.rad], courbe = [-dir[0] * m.rad * .19, .62, -dir[2] * m.rad * .19];
      var ch = membre(pied, m.r, bout, .03, courbe, 6, 1);
      for (j = 2; j <= 5; j++) {
        var t = j / 6, org = ch[j], cote = j % 2 ? 1 : -1, az = m.a + cote * (.55 + alea() * .65) + bruit(.25);
        var loin = (1 - t) * 4.5 + 1.15, haut = 1.6 + alea() * 2.9, fin = [org[0] + Math.cos(az) * loin, Math.min(16.5, org[1] + haut), org[2] + Math.sin(az) * loin];
        var rr = Math.hypot(fin[0], fin[2]); if (rr > 8.2) { fin[0] *= 8.2 / rr; fin[2] *= 8.2 / rr; }
        membre(org, m.r * (.28 + (.8 - t) * .18), fin, .03, [dir[0] * .22, .4, dir[2] * .22], 2, 2);
        if (o.feuilles !== false) boule(l, fin[0] * e, fin[1] * e, fin[2] * e, (1.5 + alea() * 1.1) * e, verts[(i + j) % 3], [1.25, .85, 1.25]);
      }
      if (o.feuilles !== false) boule(l, bout[0] * e, bout[1] * e, bout[2] * e, (1.9 + alea()) * e, verts[i % 3], [1.2, .9, 1.2]);
    }
    if (o.feuilles !== false) boule(l, 0, 13.6 * e, 0, 4.2 * e, verts[1], [1.3, .8, 1.3]);
    if (o.panneau) {                                                     // poteau à flèches d’un parcours de promenade
      var px = -2.25, pz = 1.15, sp = [[2.83, 1.68, .32], [2.37, 1.45, .44], [1.79, 2.08, .40], [1.27, .89, .27], [.83, 1.05, .38]];
      tige(l, [px, 0, pz], [px, 3.2, pz], .078, .055, 6, 0x96948b);
      for (k = 0; k < sp.length; k++) boite(l, px + sp[k][1] * .22, sp[k][0], pz, sp[k][1], sp[k][2], .05, k < 3 ? 0xa4a69e : 0xf0e3c9);
    }
    var q = .7 * e;
    return { formes: l, emprise: [{ p: [[-q, -q], [q, -q], [q, q], [-q, q]], h: 4 * e }], icone: "🌳", haut: 17 * e, rayon: 9 * e };
  };

  // Clocher : tour carrée coiffée d’un toit pointu. À poser sur ou contre une église.
  TYPES.clocher = function (o) {
    var H = o.taille || 13, w = o.base || 2.6, l = [], mur = o.col || 0xb8785a;
    boite(l, 0, H * .39, 0, w * 2, H * .78, w * 2, mur);
    boite(l, 0, H * .79, 0, w * 2.18, H * .03, w * 2.18, 0x9f7958);
    tige(l, [0, H * .80, 0], [0, H, 0], w * 1.42, 0, 4, 0x8e5a48);
    boite(l, 0, H * .62, -w - .02, w * .5, H * .12, .06, 0x4a3b33);      // abat-son
    return { formes: l, emprise: o.pose ? [] : [{ p: [[-w, -w], [w, -w], [w, w], [-w, w]], h: H }], icone: "⛪", haut: H, rayon: w * 2, lointain: true };
  };

  TYPES.fontaine = function (o) {
    var r = o.base || 2.4, l = [];
    tige(l, [0, 0, 0], [0, .55, 0], r, r, 12, 0xcfc8b8); tige(l, [0, .56, 0], [0, .57, 0], r * .86, r * .86, 12, 0x6fc3dc);
    tige(l, [0, .5, 0], [0, 1.9, 0], r * .16, r * .11, 8, 0xcfc8b8); tige(l, [0, 1.9, 0], [0, 2.02, 0], r * .42, r * .5, 10, 0xcfc8b8);
    boule(l, 0, 2.35, 0, r * .22, 0x9bdcec, [1, 1.5, 1]);
    return { formes: l, emprise: [{ p: cercle(r, 8), h: .6 }], icone: "⛲", haut: 2.6, rayon: r + 1 };
  };

  // Mât et drapeau tricolore : devant une école ou une mairie.
  TYPES["mat-drapeau"] = function (o) {
    var H = o.taille || 6, l = [];
    tige(l, [0, 0, 0], [0, H, 0], .11, .07, 6, 0xd8d8d2); boule(l, 0, H + .1, 0, .16, 0xe6c15a);
    boite(l, .35, H - .55, 0, .5, .9, .05, 0x2f55a4); boite(l, .85, H - .55, 0, .5, .9, .05, 0xf4f4f0); boite(l, 1.35, H - .55, 0, .5, .9, .05, 0xd0403a);
    return { formes: l, emprise: [], icone: "🚩", haut: H, rayon: 1.5 };
  };

  // Arche ou portail : deux piliers et un cintre.
  TYPES.arche = function (o) {
    var w = o.base || 2.2, H = o.taille || 4.6, l = [], col = o.col || 0xb5694f, k;
    for (k = -1; k <= 1; k += 2) boite(l, k * w, H * .36, 0, .9, H * .72, .9, col);
    tige(l, [-w, H * .72, 0], [-w * .45, H * .96, 0], .42, .42, 4, col); tige(l, [-w * .45, H * .96, 0], [w * .45, H * .96, 0], .42, .42, 4, col); tige(l, [w * .45, H * .96, 0], [w, H * .72, 0], .42, .42, 4, col);
    return { formes: l, emprise: [{ p: [[-w - .5, -.5], [-w + .5, -.5], [-w + .5, .5], [-w - .5, .5]], h: H }, { p: [[w - .5, -.5], [w + .5, -.5], [w + .5, .5], [w - .5, .5]], h: H }], icone: "🚪", haut: H, rayon: w + 1 };
  };

  TYPES.manege = function (o) {
    var r = o.base || 3.2, l = [], k, c = [0xd0403a, 0xf2d06b, 0x3e8fb5, 0xf4f4f0];
    tige(l, [0, 0, 0], [0, .3, 0], r, r, 12, 0xb9a27a);
    for (k = 0; k < 8; k++) { var a = k * PI / 4; tige(l, [Math.cos(a) * r * .8, .3, Math.sin(a) * r * .8], [Math.cos(a) * r * .8, 2.7, Math.sin(a) * r * .8], .07, .07, 5, 0xe6c15a); boule(l, Math.cos(a) * r * .8, 1.1, Math.sin(a) * r * .8, .34, c[k % 4], [.6, .8, 1.3]); }
    tige(l, [0, 2.7, 0], [0, 3.0, 0], r * 1.05, r * 1.05, 12, 0xd0403a); tige(l, [0, 3.0, 0], [0, 4.3, 0], r * 1.05, 0, 12, 0xf2d06b); boule(l, 0, 4.4, 0, .22, 0xd0403a);
    return { formes: l, emprise: [{ p: cercle(r, 8), h: 3 }], icone: "🎠", haut: 4.6, rayon: r + 1 };
  };

  TYPES.statue = function (o) {
    var H = o.taille || 5, l = [];
    boite(l, 0, H * .2, 0, 1.6, H * .4, 1.6, 0xcfc8b8); boite(l, 0, H * .42, 0, 1.9, H * .04, 1.9, 0xb9b2a2);
    boule(l, 0, H * .66, 0, .62, 0x7d9a8c, [.8, 1.5, .7]); boule(l, 0, H * .92, 0, .36, 0x7d9a8c);
    return { formes: l, emprise: [{ p: [[-.9, -.9], [.9, -.9], [.9, .9], [-.9, .9]], h: H }], icone: "🗿", haut: H, rayon: 2 };
  };

  function cercle(r, n) { var p = [], i; for (i = 0; i < n; i++) p.push([Math.cos(i * 2 * PI / n) * r, Math.sin(i * 2 * PI / n) * r]); return p; }

  // Un repère peut aussi fournir directement ses formes : {type:"formes", formes:[…], emprise:[…]}.
  function repere(o) {
    var r;
    if (o.type === "formes" || !TYPES[o.type]) r = { formes: o.formes || [], emprise: o.emprise || [], icone: "📍", haut: o.taille || 4, rayon: o.rayon || 2 };
    else r = TYPES[o.type](o);
    if (o.icone) r.icone = o.icone;
    return r;
  }

  /* ---------- des formes aux facettes (pour le rendu 3D et les boîtes du rendu de secours) ----------
     Rend une liste de facettes {p:[[x,y,z]…] (3 ou 4 sommets, sens direct vu de dehors), n:[nx,ny,nz], col}. */
  function norme(v) { var l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  function croix(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function facettes(f, out) {
    out = out || []; var i, j;
    if (f.f === "boite") {
      var c = Math.cos(f.ry || 0), s = Math.sin(f.ry || 0), w = f.d[0] / 2, h = f.d[1] / 2, d = f.d[2] / 2;
      var P = function (x, y, z) { return [f.c[0] + x * c - z * s, f.c[1] + y, f.c[2] + x * s + z * c]; }, N = function (x, y, z) { return [x * c - z * s, y, x * s + z * c]; };
      out.push({ p: [P(-w, h, -d), P(-w, h, d), P(w, h, d), P(w, h, -d)], n: [0, 1, 0], col: f.col }, { p: [P(-w, -h, -d), P(w, -h, -d), P(w, -h, d), P(-w, -h, d)], n: [0, -1, 0], col: f.col },
        { p: [P(w, -h, -d), P(w, h, -d), P(w, h, d), P(w, -h, d)], n: N(1, 0, 0), col: f.col }, { p: [P(-w, -h, d), P(-w, h, d), P(-w, h, -d), P(-w, -h, -d)], n: N(-1, 0, 0), col: f.col },
        { p: [P(-w, -h, -d), P(-w, h, -d), P(w, h, -d), P(w, -h, -d)], n: N(0, 0, -1), col: f.col }, { p: [P(w, -h, d), P(w, h, d), P(-w, h, d), P(-w, -h, d)], n: N(0, 0, 1), col: f.col });
    } else if (f.f === "tige") {
      var ax = norme([f.b[0] - f.a[0], f.b[1] - f.a[1], f.b[2] - f.a[2]]), u = norme(croix(ax, Math.abs(ax[1]) > .86 ? [0, 0, 1] : [0, 1, 0])), v = croix(ax, u), n = f.n || 6, A = [], B = [];
      for (i = 0; i < n; i++) { var t = PI / n + i * 2 * PI / n, ct = Math.cos(t), st = Math.sin(t), dir = [u[0] * ct + v[0] * st, u[1] * ct + v[1] * st, u[2] * ct + v[2] * st]; A.push([f.a[0] + dir[0] * f.ra, f.a[1] + dir[1] * f.ra, f.a[2] + dir[2] * f.ra]); B.push([f.b[0] + dir[0] * f.rb, f.b[1] + dir[1] * f.rb, f.b[2] + dir[2] * f.rb]); }
      for (i = 0; i < n; i++) {
        j = (i + 1) % n; var tm = PI / n + (i + .5) * 2 * PI / n, nm = [u[0] * Math.cos(tm) + v[0] * Math.sin(tm), u[1] * Math.cos(tm) + v[1] * Math.sin(tm), u[2] * Math.cos(tm) + v[2] * Math.sin(tm)];
        if (f.rb > 0 && f.ra > 0) out.push({ p: [A[i], B[i], B[j], A[j]], n: nm, col: f.col });
        else if (f.ra > 0) out.push({ p: [A[i], B[i], A[j]], n: nm, col: f.col });
        else out.push({ p: [A[i], B[i], B[j]], n: nm, col: f.col });
      }
      if (f.rb > .05 && n <= 12) for (i = 1; i < n - 1; i++) out.push({ p: [B[0], B[i + 1], B[i]], n: ax, col: f.col });
      if (f.ra > .05 && n <= 12) for (i = 1; i < n - 1; i++) out.push({ p: [A[0], A[i], A[i + 1]], n: [-ax[0], -ax[1], -ax[2]], col: f.col });
    } else if (f.f === "boule") {
      var LA = 5, LO = 8, S = f.s || [1, 1, 1], pt = function (a, b) { var y = Math.cos(a * PI / LA), r = Math.sin(a * PI / LA), th = b * 2 * PI / LO; return [r * Math.cos(th), y, r * Math.sin(th)]; };
      var Q = function (q) { return [f.c[0] + q[0] * f.r * S[0], f.c[1] + q[1] * f.r * S[1], f.c[2] + q[2] * f.r * S[2]]; };
      for (i = 0; i < LA; i++) for (j = 0; j < LO; j++) {
        var q1 = pt(i, j), q2 = pt(i + 1, j), q3 = pt(i + 1, j + 1), q4 = pt(i, j + 1), m = norme([(q1[0] + q3[0]) / S[0], (q1[1] + q3[1]) / S[1], (q1[2] + q3[2]) / S[2]]);
        if (i === 0) out.push({ p: [Q(q1), Q(q3), Q(q2)], n: m, col: f.col }); else if (i === LA - 1) out.push({ p: [Q(q1), Q(q4), Q(q2)], n: m, col: f.col }); else out.push({ p: [Q(q1), Q(q4), Q(q3), Q(q2)], n: m, col: f.col });
      }
    } else if (f.f === "poly") {
      out.push({ p: f.p, n: norme(croix([f.p[1][0] - f.p[0][0], f.p[1][1] - f.p[0][1], f.p[1][2] - f.p[0][2]], [f.p[2][0] - f.p[0][0], f.p[2][1] - f.p[0][1], f.p[2][2] - f.p[0][2]])), col: f.col, deux: true });
    }
    return out;
  }
  // Place un point local dans le monde : T = {x, y, z, angle, ech}. Devant (−z local) pointe vers (sin angle, −cos angle).
  function place(T, p) { var c = Math.cos(T.angle || 0), s = Math.sin(T.angle || 0), e = T.ech || 1; return [T.x + (p[0] * c - p[2] * s) * e, (T.y || 0) + p[1] * e, T.z + (p[0] * s + p[2] * c) * e]; }

  root.ZooExploFormes = { facettes: facettes, place: place, avatar: avatar, animal: animal, friandise: friandise, repere: repere, types: TYPES, especes: ESPECES, suite: suite };
})(typeof window !== "undefined" ? window : globalThis);
