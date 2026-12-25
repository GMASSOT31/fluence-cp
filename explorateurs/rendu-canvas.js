/* Les Explorateurs — rendu de secours en Canvas 2D (quand la 3D n’est pas disponible ou tombe en panne).
   Même monde, mêmes caméras que le rendu 3D : seul le dessin change. Syntaxe ES5 pour les anciens iPad. */
(function () {
  "use strict";
  var X = window.ZooExplo, F = window.ZooExploFormes;
  function hex(c) { return "#" + ("000000" + (c >>> 0).toString(16)).slice(-6); }
  function ombre(c, k) { var r = Math.min(255, Math.round(((c >> 16) & 255) * k)), g = Math.min(255, Math.round(((c >> 8) & 255) * k)), b = Math.min(255, Math.round((c & 255) * k)); return "rgb(" + r + "," + g + "," + b + ")"; }
  var ZONE = { eau: "#6fb7d2", parc: "#7fb46f", place: "#d9cfb6", sable: "#e0d3a8" };

  function cree(conteneur, M, o) {
    var cv = document.createElement("canvas"), c = cv.getContext("2d");
    if (!c) throw new Error("canvas");
    var W = 1, H = 1, ech = o && o.petit ? .85 : 1, NIV = [1, .8, .62, .5], niveau = 0, lw = 1, lh = 1, PRES = .6;
    conteneur.innerHTML = ""; conteneur.appendChild(cv);
    var avatar = F.avatar(), bete = {}, friandise = F.friandise(), sol = hex(X.teinte(M.carte.sol || "#92be83"));
    var portee = 115;

    function taille(w, h) { lw = w; lh = h; var k = ech * NIV[niveau], lim = Math.min(1, 1400 / Math.max(w, h)); W = Math.max(1, Math.round(w * k * lim)); H = Math.max(1, Math.round(h * k * lim)); cv.width = W; cv.height = H; cv.style.width = w + "px"; cv.style.height = h + "px"; }
    function qualite(n) { niveau = Math.min(NIV.length - 1, n); portee = n >= 2 ? 80 : 100; taille(lw, lh); }

    function dessine(E) {
      var B = X.repereCam(E.cam), ty = Math.tan(E.fov * Math.PI / 360), tx = ty * W / H, J = E.J, file = [], i;
      function ecran(v) { return [W / 2 + v[0] / (v[2] * tx) * W / 2, H / 2 - v[1] / (v[2] * ty) * H / 2, v[2]]; }
      function proj(x, y, z) { var v = X.versCam(B, x, y, z); return v[2] < PRES ? null : ecran(v); }
      // polygone du monde, coupé proprement au ras de la caméra (rien ne disparaît sous les pieds)
      function poly(pts, coul) {
        var v = [], out = [], n = pts.length, k;
        for (k = 0; k < n; k++) v.push(X.versCam(B, pts[k][0], pts[k][1], pts[k][2]));
        for (k = 0; k < n; k++) { var a = v[k], b = v[(k + 1) % n], ia = a[2] >= PRES, ib = b[2] >= PRES; if (ia) out.push(a); if (ia !== ib) { var t = (PRES - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, PRES]); } }
        if (out.length < 3) return;
        c.fillStyle = coul; c.beginPath();
        for (k = 0; k < out.length; k++) { var e = ecran(out[k]); if (k) c.lineTo(e[0], e[1]); else c.moveTo(e[0], e[1]); }
        c.closePath(); c.fill();
      }
      function dist(x, z) { return Math.hypot(x - J.x, z - J.z); }

      // ciel et sol
      c.fillStyle = sol; c.fillRect(0, 0, W, H);
      var hx = B.f[0], hz = B.f[2], hl = Math.hypot(hx, hz);
      if (hl > .2) { var hv = X.versCam(B, B.p[0] + hx / hl * 1000, B.p[1], B.p[2] + hz / hl * 1000); if (hv[2] > 1) { var hy = H / 2 - hv[1] / (hv[2] * ty) * H / 2; if (hy > 0) { c.fillStyle = "#a6d7e5"; c.fillRect(0, 0, W, Math.min(H, hy)); } } }

      // zones au sol puis voies (bordure claire, chaussée)
      for (i = 0; i < M.zones.length; i++) { var q = M.zones[i]; if (q.maxX < J.x - portee || q.minX > J.x + portee || q.maxZ < J.z - portee || q.minZ > J.z + portee) continue; poly(q.p.map(function (p) { return [p[0], .01, p[1]]; }), ZONE[q.t] || ZONE.parc); }
      var segs = []; M.autour(J.x, J.z, portee, function (s) { segs.push(s); });
      [1, 0].forEach(function (bord) {
        for (i = 0; i < segs.length; i++) {
          var s = segs[i], a = s.a, b = s.b, dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), w = (s.w + (bord ? .9 : 0)) / 2, nx = -dz / l * w, nz = dx / l * w, ex = dx / l * .12, ez = dz / l * .12;
          poly([[a[0] + nx - ex, .02, a[1] + nz - ez], [b[0] + nx + ex, .02, b[1] + nz + ez], [b[0] - nx + ex, .02, b[1] - nz + ez], [a[0] - nx - ex, .02, a[1] - nz - ez]], bord ? "#e4dbbd" : s.pied ? "#c9ba99" : "#778484");
        }
      });

      // bâtiments : seuls les murs tournés vers la caméra, puis le toit
      M.autour(J.x, J.z, portee - 10, null, function (b) {
        if (!b.vu) return;
        var cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2, v = X.versCam(B, cx, 0, cz);
        if (v[2] < -20) return;
        file.push({ d: Math.hypot(cx - B.p[0], b.h / 2 - B.p[1], cz - B.p[2]), f: function () {
          var n = b.p.length, k;
          for (k = 0; k < n; k++) {
            var a = b.p[k], a2 = b.p[(k + 1) % n], ex = a2[0] - a[0], ez = a2[1] - a[1], nx = ez * b.sens, nz = -ex * b.sens;
            if ((B.p[0] - a[0]) * nx + (B.p[2] - a[1]) * nz <= 0) continue;
            var l = Math.hypot(nx, nz) || 1; poly([[a[0], 0, a[1]], [a2[0], 0, a2[1]], [a2[0], b.h, a2[1]], [a[0], b.h, a[1]]], ombre(b.mur, .86 + .14 * (nx / l * -.6 + nz / l * .5)));
          }
          if (B.p[1] > b.h) poly(b.p.map(function (p) { return [p[0], b.h, p[1]]; }), hex(b.toit));
        } });
      });

      // arbres
      for (i = 0; i < M.arbres.length; i++) {
        var t = M.arbres[i]; if (dist(t[0], t[1]) > Math.min(75, portee)) continue;
        (function (t) { var p = proj(t[0], 0, t[1]), q2 = proj(t[0], t[2] + .5, t[1]); if (!p || !q2) return; file.push({ d: Math.hypot(t[0] - B.p[0], B.p[1], t[1] - B.p[2]), f: function () { var r = H / (p[2] * ty) * .5; c.strokeStyle = "#795b44"; c.lineWidth = Math.max(1.5, r * .22); c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q2[0], q2[1]); c.stroke(); c.fillStyle = (Math.round(t[0] + t[1]) % 2 ? "#53965e" : "#65a969"); c.beginPath(); c.ellipse(q2[0], q2[1], Math.max(2, r * 1.1), Math.max(2, r * 1.35), 0, 0, Math.PI * 2); c.fill(); } }); })(t);
      }

      // formes simples (repères, explorateur, animaux)
      function formes(liste, T, d, detail) {
        file.push({ d: d, f: function () {
          var ordre = [], k;
          for (k = 0; k < liste.length; k++) {
            var f = liste[k], m = f.f === "tige" ? F.place(T, [(f.a[0] + f.b[0]) / 2, (f.a[1] + f.b[1]) / 2, (f.a[2] + f.b[2]) / 2]) : f.f === "poly" ? F.place(T, f.p[0]) : F.place(T, f.c);
            if (detail && f.f === "tige" && Math.max(f.ra, f.rb) * (T.ech || 1) < detail) continue;
            ordre.push({ f: f, d: Math.hypot(m[0] - B.p[0], m[1] - B.p[1], m[2] - B.p[2]) });
          }
          ordre.sort(function (a, b) { return b.d - a.d; });
          for (k = 0; k < ordre.length; k++) forme(ordre[k].f, T);
        } });
      }
      function forme(f, T) {
        var e = T.ech || 1, a, b, r;
        if (f.f === "tige") {
          a = F.place(T, f.a); b = F.place(T, f.b); var va = X.versCam(B, a[0], a[1], a[2]), vb = X.versCam(B, b[0], b[1], b[2]);
          if (va[2] < PRES && vb[2] < PRES) return;
          if (va[2] < PRES) { var ta = (PRES - va[2]) / (vb[2] - va[2]); va = [va[0] + (vb[0] - va[0]) * ta, va[1] + (vb[1] - va[1]) * ta, PRES]; }
          if (vb[2] < PRES) { var tb = (PRES - vb[2]) / (va[2] - vb[2]); vb = [vb[0] + (va[0] - vb[0]) * tb, vb[1] + (va[1] - vb[1]) * tb, PRES]; }
          var pa = ecran(va), pb = ecran(vb), wa = f.ra * e * H / (va[2] * ty), wb = f.rb * e * H / (vb[2] * ty), dx = pb[0] - pa[0], dy = pb[1] - pa[1], l = Math.hypot(dx, dy);
          c.fillStyle = hex(f.col);
          if (l < .5) { c.beginPath(); c.arc(pa[0], pa[1], Math.max(wa, wb) / 2, 0, Math.PI * 2); c.fill(); return; }
          var nx = -dy / l / 2, ny = dx / l / 2; wa = Math.max(wa, 1); wb = Math.max(wb, f.rb ? 1 : 0);
          c.beginPath(); c.moveTo(pa[0] + nx * wa, pa[1] + ny * wa); c.lineTo(pb[0] + nx * wb, pb[1] + ny * wb); c.lineTo(pb[0] - nx * wb, pb[1] - ny * wb); c.lineTo(pa[0] - nx * wa, pa[1] - ny * wa); c.closePath(); c.fill();
        } else if (f.f === "boule") {
          a = F.place(T, f.c); var p = proj(a[0], a[1], a[2]); if (!p) return; var s = f.s || [1, 1, 1], k = f.r * e * H / (p[2] * ty) / 2;
          c.fillStyle = hex(f.col); c.beginPath(); c.ellipse(p[0], p[1], Math.max(1, k * (s[0] + s[2]) / 2), Math.max(1, k * s[1]), 0, 0, Math.PI * 2); c.fill();
        } else {
          var fs = F.facettes(f), n;
          for (n = 0; n < fs.length; n++) {
            var fa = fs[n], p0 = F.place(T, fa.p[0]), ca = Math.cos(T.angle || 0), sa = Math.sin(T.angle || 0), nw = [fa.n[0] * ca - fa.n[2] * sa, fa.n[1], fa.n[0] * sa + fa.n[2] * ca];
            if (!fa.deux && (B.p[0] - p0[0]) * nw[0] + (B.p[1] - p0[1]) * nw[1] + (B.p[2] - p0[2]) * nw[2] <= 0) continue;
            poly(fa.p.map(function (q) { return F.place(T, q); }), ombre(fa.col, .8 + .2 * nw[1] + .1 * nw[2]));
          }
        }
      }
      for (i = 0; i < M.reperes.length; i++) {
        r = M.reperes[i]; var dr = dist(r.x, r.z); if (!r.lointain && dr > portee) continue;
        formes(r.formes, { x: r.x, z: r.z, angle: r.angle, ech: r.echelle }, Math.hypot(r.x - B.p[0], B.p[1], r.z - B.p[2]), dr > 60 ? .5 : dr > 25 ? .12 : 0);
      }
      var r;
      // anneau de la mission, balise de la vue du haut
      function anneau(x, z, rayon, coul, ep) { var k, pts = []; for (k = 0; k <= 20; k++) { var p = proj(x + Math.cos(k * Math.PI / 10) * rayon, .12, z + Math.sin(k * Math.PI / 10) * rayon); if (!p) return; pts.push(p); } c.strokeStyle = coul; c.lineWidth = Math.max(2, ep * H / (pts[0][2] * ty)); c.beginPath(); pts.forEach(function (p, k2) { if (k2) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.stroke(); }
      if (E.anneau) file.push({ d: 9999, f: function () { anneau(E.anneau.x, E.anneau.z, 2.4 * E.anneau.ech, "#f6d378", .18); } });
      if (E.vue === "haut") file.push({ d: 9998, f: function () { anneau(J.x, J.z, 3.4 + Math.sin(E.temps * 4) * .35, "#3ee8d7", .35); poly([[J.x + J.cx * 6.2, .14, J.z + J.cz * 6.2], [J.x + J.cx * 3.9 - J.cz * 1.5, .14, J.z + J.cz * 3.9 + J.cx * 1.5], [J.x + J.cx * 3.9 + J.cz * 1.5, .14, J.z + J.cz * 3.9 - J.cx * 1.5]], "#3ee8d7"); } });
      if (E.vue !== "yeux" || E.trans) formes(avatar, { x: J.x, y: J.saut, z: J.z, angle: J.lacet, ech: 1.25 }, Math.hypot(J.x - B.p[0], B.p[1] - 1, J.z - B.p[2]));
      if (E.animal) { var an = E.animal; bete[an.espece] = bete[an.espece] || F.animal(an.espece); formes(bete[an.espece], { x: an.x, y: an.y, z: an.z, angle: an.rot, ech: an.ech }, Math.hypot(an.x - B.p[0], B.p[1] - 1, an.z - B.p[2])); }
      if (E.friandise) formes(friandise, { x: E.friandise.x, y: E.friandise.y, z: E.friandise.z, angle: E.friandise.rot, ech: 1 }, Math.hypot(E.friandise.x - B.p[0], B.p[1] - 1, E.friandise.z - B.p[2]));

      file.sort(function (a, b) { return b.d - a.d; });
      for (i = 0; i < file.length; i++) file[i].f();
    }
    return { dessine: dessine, taille: taille, qualite: qualite, detruit: function () { if (cv.parentNode) cv.parentNode.removeChild(cv); }, type: "canvas" };
  }
  window.ZooExploCanvas = { cree: cree };
})();
