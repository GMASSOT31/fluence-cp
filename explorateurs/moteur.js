/* Les Explorateurs — moteur commun (cartes, déplacements, collisions, caméras, missions).
   Aucune carte n’est écrite ici : tout vient du fichier de carte (voir docs/explorateurs/avancement.md).
   Cette partie ne dépend ni du navigateur ni de Three.js : elle se teste avec Node (tools/test_explorateurs_moteur.js).
   Syntaxe ES5 pour les anciens iPad. */
(function (root) {
  "use strict";
  var F = root.ZooExploFormes;
  var VIT = 11, VIT_YEUX = 10, VIT_RECUL = 6, TOURNE = 1.9, CORPS = .42, MARGE = .43, CASE = 12, PRES = 3.4, BORD = 1.6;
  var HAUT_VUE = 66, OEIL = 1.85, FOV = 62;

  var MURS = [0xf1dfc1, 0xe7d7bd, 0xf5ebd7, 0xf0cdac, 0xe0ded3, 0xf9e6d2], TOITS = [0xba7256, 0xc78262, 0x9d6550, 0x8e8477];
  function teinte(v) { return typeof v === "string" ? parseInt(v.replace("#", ""), 16) : v; }
  function largeur(t) { return /primary|secondary|tertiary|trunk/.test(t) ? 5.3 : /footway|path|steps|cycleway/.test(t) ? 1.2 : t === "service" ? 2.4 : t === "pedestrian" ? 3.2 : 3.9; }
  function pieton(t) { return /footway|path|steps|cycleway|pedestrian/.test(t); }
  function dansPoly(x, z, p) { var oui = false, i, j; for (i = 0, j = p.length - 1; i < p.length; j = i++) { var a = p[i], b = p[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) oui = !oui; } return oui; }
  function boiteDe(p) { var i, o = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity }; for (i = 0; i < p.length; i++) { o.minX = Math.min(o.minX, p[i][0]); o.maxX = Math.max(o.maxX, p[i][0]); o.minZ = Math.min(o.minZ, p[i][1]); o.maxZ = Math.max(o.maxZ, p[i][1]); } return o; }
  function distSeg(x, z, s) { var a = s.a, b = s.b, dx = b[0] - a[0], dz = b[1] - a[1], t = ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1); t = t < 0 ? 0 : t > 1 ? 1 : t; return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); }

  /* ---------- le monde : la carte préparée pour le jeu ---------- */
  function monde(carte) {
    var M = { carte: carte, noms: carte.noms || [], segs: [], bats: [], zones: [], reperes: [], arbres: carte.arbres || [], lim: carte.limites };
    var i, j, k;
    (carte.voies || []).forEach(function (v) {
      var w = v.l || largeur(v.t);
      for (i = 1; i < v.p.length; i++) { var a = v.p[i - 1], b = v.p[i]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) < .01) continue; M.segs.push({ a: a, b: b, w: w, t: v.t, n: v.n == null ? -1 : v.n, pied: pieton(v.t) }); }
    });
    (carte.batiments || []).forEach(function (b, n) {
      if (b.p.length < 3) return; var o = boiteDe(b.p), aire = 0;
      for (i = 0; i < b.p.length; i++) { j = (i + 1) % b.p.length; aire += b.p[i][0] * b.p[j][1] - b.p[j][0] * b.p[i][1]; }
      o.p = b.p; o.h = b.h; o.sens = aire > 0 ? 1 : -1; o.nom = b.nom; o.occ = true; o.vu = true;
      o.mur = b.mur != null ? teinte(b.mur) : MURS[(n * 7 + 3) % MURS.length]; o.toit = b.toit != null ? teinte(b.toit) : TOITS[(n * 5 + 1) % TOITS.length];
      M.bats.push(o);
    });
    (carte.zones || []).forEach(function (z) { if (z.p.length < 3) return; var o = boiteDe(z.p); o.p = z.p; o.t = z.t; o.marche = z.t !== "eau"; M.zones.push(o); });
    (carte.reperes || []).forEach(function (r) {
      var d = F.repere(r), ang = (r.angle || 0) * Math.PI / 180, c = Math.cos(ang), s = Math.sin(ang), e = r.echelle || 1;
      var R = { id: r.id, nom: r.nom, dit: r.dit || r.nom, type: r.type, x: r.p[0], z: r.p[1], angle: ang, echelle: e, formes: d.formes, icone: d.icone, haut: d.haut * e, rayon: d.rayon * e, lointain: !!d.lointain };
      M.reperes.push(R);
      (d.emprise || []).forEach(function (em) {
        var p = em.p.map(function (q) { return [R.x + (q[0] * c - q[1] * s) * e, R.z + (q[0] * s + q[1] * c) * e]; }), o = boiteDe(p);
        o.p = p; o.h = em.h * e; o.occ = false; o.vu = false; M.bats.push(o);
      });
    });
    // grille de recherche : évite de parcourir toute la carte à chaque image
    var L = M.lim, gx = Math.max(1, Math.ceil((L[2] - L[0]) / CASE)), gz = Math.max(1, Math.ceil((L[3] - L[1]) / CASE));
    var gs = new Array(gx * gz), gb = new Array(gx * gz);
    function cases(minX, minZ, maxX, maxZ, fn) {
      var x0 = Math.max(0, Math.floor((minX - L[0]) / CASE)), x1 = Math.min(gx - 1, Math.floor((maxX - L[0]) / CASE)), z0 = Math.max(0, Math.floor((minZ - L[1]) / CASE)), z1 = Math.min(gz - 1, Math.floor((maxZ - L[1]) / CASE)), x, z;
      for (z = z0; z <= z1; z++) for (x = x0; x <= x1; x++) fn(z * gx + x);
    }
    M.segs.forEach(function (s, n) { s.i = n; s.vu = 0; var m = s.w / 2 + MARGE + .1; cases(Math.min(s.a[0], s.b[0]) - m, Math.min(s.a[1], s.b[1]) - m, Math.max(s.a[0], s.b[0]) + m, Math.max(s.a[1], s.b[1]) + m, function (c) { (gs[c] || (gs[c] = [])).push(s); }); });
    M.bats.forEach(function (b) { b.vuN = 0; cases(b.minX, b.minZ, b.maxX, b.maxZ, function (c) { (gb[c] || (gb[c] = [])).push(b); }); });
    var tampon = 0;
    function caseDe(x, z) { var cx = Math.floor((x - L[0]) / CASE), cz = Math.floor((z - L[1]) / CASE); return cx < 0 || cz < 0 || cx >= gx || cz >= gz ? -1 : cz * gx + cx; }

    M.dansBat = function (x, z) { var c = caseDe(x, z), l = c < 0 ? null : gb[c], n; if (!l) return null; for (n = 0; n < l.length; n++) { var b = l[n]; if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ && dansPoly(x, z, b.p)) return b; } return null; };
    M.presVoie = function (x, z) { var c = caseDe(x, z), l = c < 0 ? null : gs[c], n; if (!l) return false; for (n = 0; n < l.length; n++) if (distSeg(x, z, l[n]) <= l[n].w / 2 + MARGE) return true; return false; };
    M.zone = function (x, z) { var n, t = null; for (n = 0; n < M.zones.length; n++) { var q = M.zones[n]; if (x >= q.minX && x <= q.maxX && z >= q.minZ && z <= q.maxZ && dansPoly(x, z, q.p)) { if (q.t === "eau") return "eau"; t = q.t; } } return t; };
    // Peut-on se tenir ici ? Sur une voie (un pont passe au-dessus de l’eau) ou dans un parc, une place ; jamais dans un mur.
    M.libre = function (x, z) {
      if (x < L[0] + 1 || x > L[2] - 1 || z < L[1] + 1 || z > L[3] - 1) return false;
      if (M.dansBat(x, z) || M.dansBat(x + CORPS, z) || M.dansBat(x - CORPS, z) || M.dansBat(x, z + CORPS) || M.dansBat(x, z - CORPS)) return false;
      if (M.presVoie(x, z)) return true;
      var t = M.zone(x, z); if (t) return t !== "eau";
      return M.bordZone(x, z);
    };
    // Entre le bord d’une rue et un parc ou une place, il reste souvent une bande étroite : on la laisse franchir.
    M.bordZone = function (x, z) {
      var n, k;
      for (n = 0; n < M.zones.length; n++) {
        var q = M.zones[n]; if (!q.marche || x < q.minX - BORD || x > q.maxX + BORD || z < q.minZ - BORD || z > q.maxZ + BORD) continue;
        for (k = 0; k < q.p.length; k++) if (distSeg(x, z, { a: q.p[k], b: q.p[(k + 1) % q.p.length] }) <= BORD) return true;
      }
      return false;
    };
    // Visite des éléments autour d’un point (radar, rendu de secours) sans doublon.
    M.autour = function (x, z, r, surSeg, surBat) {
      tampon++;
      cases(x - r, z - r, x + r, z + r, function (c) {
        var l, n;
        if (surSeg && (l = gs[c])) for (n = 0; n < l.length; n++) if (l[n].vu !== tampon) { l[n].vu = tampon; surSeg(l[n]); }
        if (surBat && (l = gb[c])) for (n = 0; n < l.length; n++) if (l[n].vuN !== tampon) { l[n].vuN = tampon; surBat(l[n]); }
      });
    };
    M.voieNom = function (x, z) { var best = null, d = 14; M.autour(x, z, 14, function (s) { if (s.n < 0) return; var q = distSeg(x, z, s); if (q < d) { d = q; best = s; } }); return best ? M.noms[best.n] : null; };
    // Point praticable le plus proche (départ ou cachette mal placés dans les données).
    M.proche = function (x, z, max) { if (M.libre(x, z)) return [x, z]; var r, a; for (r = .5; r <= (max || 40); r += .5) for (a = 0; a < 16; a++) { var px = x + Math.cos(a * Math.PI / 8) * r, pz = z + Math.sin(a * Math.PI / 8) * r; if (M.libre(px, pz)) return [px, pz]; } return null; };
    // Hauteur de caméra nécessaire pour voir l’explorateur depuis « derrière lui » (au sud), à la distance off.
    M.hauteurCam = function (x, z, off) {
      var pied = .3, besoin = 15.5, r;
      for (r = -1; r <= 1; r++) {
        var xr = x + r * .7;
        tampon++;
        cases(xr, z, xr, z + off, function (c) {
          var l = gb[c], n, i2; if (!l) return;
          for (n = 0; n < l.length; n++) {
            var b = l[n]; if (b.vuN === tampon) continue; b.vuN = tampon;
            if (!b.occ || b.h < pied || xr < b.minX || xr > b.maxX || b.maxZ < z || b.minZ > z + off) continue;
            var touche = Infinity;
            for (i2 = 0; i2 < b.p.length; i2++) { var p = b.p[i2], q = b.p[(i2 + 1) % b.p.length]; if ((p[0] <= xr && q[0] > xr) || (q[0] <= xr && p[0] > xr)) { var zz = p[1] + (xr - p[0]) * (q[1] - p[1]) / (q[0] - p[0]); if (zz > z + .03 && zz <= z + off) touche = Math.min(touche, zz - z); } }
            if (touche < Infinity) besoin = Math.max(besoin, pied + (b.h + .42 - pied) * off / touche);
          }
        });
      }
      return besoin;
    };
    // Un bâtiment cache-t-il l’explorateur vu depuis la caméra ?
    M.cache = function (cam, x, z) {
      var n, pas = 18, dx = cam[0] - x, dy = cam[1] - 1.6, dz = cam[2] - z;
      for (n = 1; n < pas; n++) { var t = n / pas, b = M.dansBat(x + dx * t, z + dz * t); if (b && b.occ && b.h > 1.6 + dy * t) return true; }
      return false;
    };
    return M;
  }

  /* ---------- commandes : du joystick au déplacement ---------- */
  // Le joystick donne (jx, jz) dans un disque de rayon 1 : une diagonale ne va donc jamais plus vite.
  function forme(jx, jz) {
    var m = Math.hypot(jx, jz); if (m > 1) { jx /= m; jz /= m; m = 1; }
    if (m < .12) return [0, 0];
    var k = (m - .12) / .88 / m; return [jx * k, jz * k];
  }
  function axe(v, mort) { var a = Math.abs(v); return a < mort ? 0 : (v < 0 ? -1 : 1) * (a - mort) / (1 - mort); }

  // Un pas de déplacement. J = {x, z, cx, cz (cap), lacet, gl}. Rend true si l’explorateur a bougé.
  function avance(M, J, jx, jz, dt, vue) {
    var e = forme(jx, jz), dx, dz;
    if (!e[0] && !e[1]) return false;
    if (vue === "yeux") {
      // Devant = là où l’on regarde, quel que soit le cap. Gauche / droite = tourner.
      var tour = axe(e[0], .16), marche = -axe(e[1], .1);
      J.lacet += tour * Math.abs(tour) * .35 * TOURNE * dt + tour * .65 * TOURNE * dt;
      J.cx = Math.sin(J.lacet); J.cz = -Math.cos(J.lacet);
      var v = marche > 0 ? VIT_YEUX : VIT_RECUL; dx = J.cx * marche * v * dt; dz = J.cz * marche * v * dt;
      if (!marche) return false;
    } else {
      // Vue du haut et vue 3D : le joystick suit les axes du plan (haut = nord), la caméra ne tourne pas.
      var m = Math.hypot(e[0], e[1]); J.cx = e[0] / m; J.cz = e[1] / m; J.lacet = Math.atan2(J.cx, -J.cz);
      dx = e[0] * VIT * dt; dz = e[1] * VIT * dt;
    }
    return glisse(M, J, dx, dz);
  }
  // Avance par petits pas ; contre un mur, glisse le long au lieu de rester collé.
  function glisse(M, J, dx, dz) {
    var n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .4)), sx = dx / n, sz = dz / n, l = Math.hypot(sx, sz), a0 = Math.atan2(sz, sx), bouge = false, i, k;
    var ANG = [.5, 1, 1.4];
    for (i = 0; i < n; i++) {
      var x = J.x + sx, z = J.z + sz;
      if (M.libre(x, z)) { J.x = x; J.z = z; bouge = true; continue; }
      var okx = Math.abs(sx) > 1e-6 && M.libre(x, J.z), okz = Math.abs(sz) > 1e-6 && M.libre(J.x, z);
      if (okx && (!okz || Math.abs(sx) >= Math.abs(sz))) { J.x = x; bouge = true; continue; }
      if (okz) { J.z = z; bouge = true; continue; }
      var fait = false;
      for (k = 0; k < ANG.length && !fait; k++) {
        var c = Math.cos(ANG[k]) * l, g = [J.x + Math.cos(a0 + ANG[k]) * c, J.z + Math.sin(a0 + ANG[k]) * c], d = [J.x + Math.cos(a0 - ANG[k]) * c, J.z + Math.sin(a0 - ANG[k]) * c];
        var og = M.libre(g[0], g[1]), od = M.libre(d[0], d[1]);
        if (og && od) { if (J.gl < 0) og = false; else od = false; }   // même côté que la dernière fois : pas de tremblement
        if (og) { J.x = g[0]; J.z = g[1]; J.gl = 1; fait = true; }
        else if (od) { J.x = d[0]; J.z = d[1]; J.gl = -1; fait = true; }
      }
      if (!fait) break;
      bouge = true;
    }
    return bouge;
  }

  /* ---------- caméras ---------- */
  function champ(aspect) { return aspect >= 1 ? FOV : Math.min(86, FOV + (1 - aspect) * 42); }
  // Où la caméra veut être, pour la vue demandée. c3 = {off, h} déjà adoucis pour la vue 3D.
  function cameraCible(vue, J, c3) {
    if (vue === "haut") return { pos: [J.x, HAUT_VUE, J.z], cib: [J.x, 0, J.z], haut: [0, 0, -1] };
    if (vue === "yeux") return { pos: [J.x, OEIL, J.z], cib: [J.x + J.cx * 10, OEIL - .05, J.z + J.cz * 10], haut: [0, 1, 0] };
    return { pos: [J.x, c3.h, J.z + c3.off], cib: [J.x, 1, J.z - 4], haut: [0, 1, 0] };
  }
  // Recul et hauteur voulus en vue 3D : si un bâtiment gêne, la caméra se rapproche et se relève.
  function recul(M, J, enMarche) {
    var off = 15, h, ax = enMarche ? J.x + J.cx * 1.8 : J.x, az = enMarche ? J.z + J.cz * 1.8 : J.z;
    for (;;) {
      h = Math.max(M.hauteurCam(J.x, J.z, off), enMarche ? M.hauteurCam(ax, az, off) : 0);
      if (h <= 21 || off <= 3) break;
      off = Math.max(3, off - 2);
    }
    h = Math.min(off <= 3 ? 30 : 23, h);
    // Socle d’un grand repère (pied de tour, clocher) : il ne cache pas la vue, mais la caméra ne s’y place jamais.
    var b = socle(M, J, off, h);
    while (b && off > 3) { off = Math.max(3, off - 2); h = Math.min(off <= 3 ? 30 : 23, Math.max(M.hauteurCam(J.x, J.z, off), enMarche ? M.hauteurCam(ax, az, off) : 0)); b = socle(M, J, off, h); }
    if (b) h = Math.min(40, b.h + 1.5);
    return { off: off, h: h };
  }
  function socle(M, J, off, h) { var b = M.dansBat(J.x, J.z + off); return b && !b.occ && b.h + .5 >= h ? b : null; }
  function vers(a, b, k) { return a + (b - a) * k; }
  function melange(A, B, k) { var o = { pos: [], cib: [], haut: [] }, i; for (i = 0; i < 3; i++) { o.pos[i] = vers(A.pos[i], B.pos[i], k); o.cib[i] = vers(A.cib[i], B.cib[i], k); o.haut[i] = vers(A.haut[i], B.haut[i], k); } return o; }

  // Repère de la caméra et projection à l’écran (rendu de secours, marqueur, essais).
  function repereCam(c) {
    var f = [c.cib[0] - c.pos[0], c.cib[1] - c.pos[1], c.cib[2] - c.pos[2]], l = Math.hypot(f[0], f[1], f[2]) || 1; f = [f[0] / l, f[1] / l, f[2] / l];
    var u = c.haut, r = [f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]]; l = Math.hypot(r[0], r[1], r[2]) || 1; r = [r[0] / l, r[1] / l, r[2] / l];
    return { p: c.pos, f: f, r: r, u: [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]] };
  }
  function versCam(B, x, y, z) { var a = x - B.p[0], b = y - B.p[1], c = z - B.p[2]; return [a * B.r[0] + b * B.r[1] + c * B.r[2], a * B.u[0] + b * B.u[1] + c * B.u[2], a * B.f[0] + b * B.f[1] + c * B.f[2]]; }

  /* ---------- missions ---------- */
  /* L’épreuve : trois animaux en deux minutes. Pour que deux temps se comparent (et que la partie soit toujours faisable), la marche
     totale à vol d’oiseau reste dans une même fourchette. Changer un de ces nombres change la difficulté : changer aussi REGLE
     (le Zoo et le serveur rangent les records par carte ET par règle). MINI : aucun parcours permis ne se fait plus vite, même en ligne droite. */
  var EPREUVE = { DUREE: 120000, ANIMAUX: 3, DIST: [320, 460], MINI: 25000, REGLE: "e1" };
  // Toutes les suites de trois cachettes permises : assez loin les unes des autres, la dernière près d’un repère.
  function trios(carte) {
    var C = (carte.missions || {}).cachettes || [], dep = carte.depart.p, fins = C.filter(function (c) { return c.repere; }), k, i, j, f, out;
    function d(p, q) { return Math.hypot(p[0] - q[0], p[1] - q[1]); }
    if (!fins.length) fins = C;
    for (k = 1; k >= 0; k -= .5) {                          // petite carte : on accepte des cachettes plus proches
      out = [];
      for (f = 0; f < fins.length; f++) for (i = 0; i < C.length; i++) {
        var c = fins[f], a = C[i], d1 = d(a.p, dep); if (a === c || d1 < 35 * k || d(a.p, c.p) < 30 * k) continue;
        for (j = 0; j < C.length; j++) {
          var b = C[j], d2, d3; if (b === a || b === c) continue;
          d2 = d(a.p, b.p); d3 = d(b.p, c.p); if (d2 < 35 * k || d3 < 30 * k) continue;
          out.push({ c: [a, b, c], dist: d1 + d2 + d3 });
        }
      }
      if (out.length) return out;
    }
    return out;
  }
  function epreuves(carte) {
    var T = trios(carte), D = EPREUVE.DIST, m = (D[0] + D[1]) / 2, ok = T.filter(function (t) { return t.dist >= D[0] && t.dist <= D[1]; });
    return ok.length ? ok : T.sort(function (a, b) { return Math.abs(a.dist - m) - Math.abs(b.dist - m); }).slice(0, 6);
  }
  // Trois animaux par partie : 1) sur le plan, 2) à hauteur d’yeux, 3) sans radar, près d’un repère visible de loin.
  function choisit(carte, M, alea) {
    var ms = carte.missions || {}, esp = (ms.animaux || ["lion", "girafe", "elephant"]).slice(), E = epreuves(carte), out, i;
    function tire(liste) { return liste.splice(Math.floor(alea() * liste.length), 1)[0]; }
    out = E.length ? tire(E).c.slice() : (ms.cachettes || []).slice(0, 3);
    var modes = ["plan", "yeux", "repere"];
    for (i = 0; i < out.length; i++) {
      var e = esp.length ? tire(esp) : "lion", info = F.especes[e] || F.especes.lion, rep = null;
      if (out[i].repere) M.reperes.forEach(function (r) { if (r.id === out[i].repere) rep = r; });
      out[i] = { espece: e, nom: info.nom, emoji: info.emoji, gout: info.gout, p: out[i].p, lieu: out[i].lieu || "", repere: rep, mode: modes[Math.min(i, 2)] };
    }
    return out;
  }
  // Toutes les cachettes et les repères sont-ils joignables à pied depuis le départ ? (vérification des cartes)
  function joignables(M) {
    var L = M.lim, pas = 1, gx = Math.ceil((L[2] - L[0]) / pas), gz = Math.ceil((L[3] - L[1]) / pas), vu = new Uint8Array(gx * gz), file = [], d = M.carte.depart.p, n = 0;
    function idx(x, z) { return Math.floor((z - L[1]) / pas) * gx + Math.floor((x - L[0]) / pas); }
    var s = M.proche(d[0], d[1], 10); if (!s) return { depart: false, vu: vu, n: 0, atteint: function () { return false; } };
    file.push(s[0], s[1]); vu[idx(s[0], s[1])] = 1;
    while (file.length) {
      var z = file.pop(), x = file.pop(), k; n++;
      for (k = 0; k < 4; k++) { var nx = x + (k === 0 ? pas : k === 1 ? -pas : 0), nz = z + (k === 2 ? pas : k === 3 ? -pas : 0); if (nx <= L[0] || nx >= L[2] || nz <= L[1] || nz >= L[3]) continue; var c = idx(nx, nz); if (vu[c] || !M.libre(nx, nz)) continue; vu[c] = 1; file.push(nx, nz); }
    }
    return { depart: true, n: n, atteint: function (p, r) { var a, b; r = r || 2; for (a = -r; a <= r; a += pas) for (b = -r; b <= r; b += pas) { var x2 = p[0] + a, z2 = p[1] + b; if (x2 > L[0] && x2 < L[2] && z2 > L[1] && z2 < L[3] && vu[idx(x2, z2)]) return true; } return false; } };
  }

  root.ZooExplo = {
    monde: monde, avance: avance, glisse: glisse, forme: forme, cameraCible: cameraCible, recul: recul, melange: melange, champ: champ,
    repereCam: repereCam, versCam: versCam, teinte: teinte, choisit: choisit, epreuves: epreuves, EPREUVE: EPREUVE, joignables: joignables, largeur: largeur, pieton: pieton, dansPoly: dansPoly, distSeg: distSeg,
    K: { VIT: VIT, VIT_YEUX: VIT_YEUX, VIT_RECUL: VIT_RECUL, TOURNE: TOURNE, PRES: PRES, HAUT_VUE: HAUT_VUE, OEIL: OEIL, FOV: FOV }
  };
})(typeof window !== "undefined" ? window : globalThis);
