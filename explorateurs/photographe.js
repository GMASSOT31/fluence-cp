/* Les Explorateurs — mode Photographe, réservé à l’adulte.
   L’adulte se promène sur la carte, puis archive une photo avec deux points : où il était (point de vue) et ce qu’il a
   photographié (objet). La photo vient de sa photothèque ; elle est réduite, rangée dans le navigateur de cet appareil
   (IndexedDB) et ne part nulle part : seul un export choisi (partage ou fichier ZIP) la fait sortir.
   Accès : il faut une session d’administrateur de l’espace enseignant (vérifiée auprès du serveur). Sans elle, la page
   n’affiche rien d’autre qu’un refus. La page du jeu des élèves ne charge jamais ce fichier.
   Cette vérification protège une commande, pas un secret : la page ne contient aucune donnée privée. */
(function () {
  "use strict";
  function $(id) { return document.getElementById(id); }
  var BASE = "explorateurs-photos-v1", RANGEE = "records";
  var P = {}; location.search.replace(/[?&]([^=&]+)=([^&]*)/g, function (_, k, v) { P[k] = decodeURIComponent(v); });

  function refus(texte) { $("ex-accueil").hidden = true; $("ex-choix").hidden = true; $("ex-erreur-texte").textContent = texte; $("ex-erreur").hidden = false; }
  $("ex-retour").onclick = function () { location.href = "../enseignants.html"; };

  /* ---------- qui est là ? ---------- */
  function adulte() {
    if (!window.supabase || !window.supabase.createClient) return Promise.resolve(false);
    var client = window.supabase.createClient("https://pcxpazpflnlwmhyuozdx.supabase.co", "sb_publishable_j65mDpDNsuwwaL6uRjsMtA_U_OXQXlL");
    return client.auth.getSession().then(function (r) {
      var s = r && r.data && r.data.session;
      if (!s || !s.user) return false;
      return client.from("teachers").select("role,ghosted_at").eq("id", s.user.id).maybeSingle().then(function (p) {
        return !!(p && !p.error && p.data && !p.data.ghosted_at && p.data.role === "admin");
      });
    }).catch(function () { return false; });
  }

  /* ---------- archive locale ---------- */
  function ouvreBase() { return new Promise(function (ok, non) { var r = indexedDB.open(BASE, 1); r.onupgradeneeded = function () { r.result.createObjectStore(RANGEE, { keyPath: "id" }); }; r.onsuccess = function () { ok(r.result); }; r.onerror = function () { non(r.error); }; }); }
  function tx(db, mode, fn) { return new Promise(function (ok, non) { var t = db.transaction(RANGEE, mode), r = fn(t.objectStore(RANGEE)); t.oncomplete = function () { ok(r && r.result); }; t.onerror = function () { non(t.error || (r && r.error)); }; t.onabort = function () { non(t.error); }; }); }
  function arrondi(n) { return +n.toFixed(3); }
  function fiche(r) { var m = {}, k; for (k in r) if (k !== "blob") m[k] = r[k]; return m; }

  /* La photo est redessinée (1800 px au plus, JPEG) : cela l’allège et retire ses données cachées (lieu, appareil). */
  function prepare(file) {
    if (!file || (!(file.type || "").match(/^image\//) && !/\.(jpe?g|png|heic|heif|webp)$/i.test(file.name || ""))) return Promise.reject(new Error("Choisissez une image de votre photothèque."));
    var url = URL.createObjectURL(file);
    return new Promise(function (ok, non) {
      var im = new Image();
      im.onload = function () {
        var k = Math.min(1, 1800 / Math.max(im.naturalWidth, im.naturalHeight)), cv = document.createElement("canvas");
        cv.width = Math.max(1, Math.round(im.naturalWidth * k)); cv.height = Math.max(1, Math.round(im.naturalHeight * k));
        cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height);
        cv.toBlob(function (b) { URL.revokeObjectURL(url); if (b) ok(b); else non(new Error("Impossible de préparer la photo.")); }, "image/jpeg", .88);
      };
      im.onerror = function () { URL.revokeObjectURL(url); non(new Error("Cette image n’est pas lisible. Essayez une photo JPEG.")); };
      im.src = url;
    });
  }

  /* Petit fichier ZIP sans bibliothèque (entrées non compressées, CRC32), lisible par l’appli Fichiers d’un iPhone. */
  var TABLE = (function () { var t = new Uint32Array(256), i, k, c; for (i = 0; i < 256; i++) { c = i; for (k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; } return t; })();
  function crc32(o) { var c = 0xffffffff, i; for (i = 0; i < o.length; i++) c = TABLE[(c ^ o[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
  function entete(n) { var b = new Uint8Array(n), v = new DataView(b.buffer); return { b: b, u16: function (o, x) { v.setUint16(o, x, true); }, u32: function (o, x) { v.setUint32(o, x, true); } }; }
  function octets(blob) { return new Promise(function (ok, non) { var f = new FileReader(); f.onload = function () { ok(new Uint8Array(f.result)); }; f.onerror = function () { non(f.error); }; f.readAsArrayBuffer(blob); }); }
  function zip(liste) {
    var enc = new TextEncoder();
    return Promise.all(liste.map(function (r) { return octets(r.blob); })).then(function (photos) {
      var local = [], central = [], offset = 0, compte = 0, taille = 0;
      liste.forEach(function (r, i) {
        var dir = "repere-" + r.id;
        [[dir + "/coordonnees.json", enc.encode(JSON.stringify(fiche(r), null, 2))], [dir + "/photo.jpg", photos[i]]].forEach(function (e) {
          var nom = enc.encode(e[0]), data = e[1], crc = crc32(data), h = entete(30), c = entete(46);
          h.u32(0, 0x04034b50); h.u16(4, 20); h.u16(6, 0x800); h.u32(14, crc); h.u32(18, data.length); h.u32(22, data.length); h.u16(26, nom.length);
          local.push(h.b, nom, data);
          c.u32(0, 0x02014b50); c.u16(4, 20); c.u16(6, 20); c.u16(8, 0x800); c.u32(16, crc); c.u32(20, data.length); c.u32(24, data.length); c.u16(28, nom.length); c.u32(42, offset);
          central.push(c.b, nom); taille += c.b.length + nom.length; offset += h.b.length + nom.length + data.length; compte++;
        });
      });
      var fin = entete(22); fin.u32(0, 0x06054b50); fin.u16(8, compte); fin.u16(10, compte); fin.u32(12, taille); fin.u32(16, offset);
      return new File(local.concat(central, [fin.b]), "Explorateurs-photos-" + new Date().toISOString().slice(0, 10) + ".zip", { type: "application/zip" });
    });
  }
  /* Export voulu par l’adulte : feuille de partage de l’appareil si elle accepte un fichier, sinon téléchargement. */
  function livre(liste) {
    if (!liste.length) return Promise.resolve();
    return zip(liste).then(function (f) {
      if (navigator.canShare && navigator.canShare({ files: [f] })) return navigator.share({ files: [f], title: "Repères photographiques des Explorateurs" }).catch(function (e) { if (e && e.name === "AbortError") return; telecharge(f); });
      telecharge(f);
    });
  }
  function telecharge(f) { var u = URL.createObjectURL(f), a = document.createElement("a"); a.href = u; a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000); }

  /* ---------- la fiche d’archivage ---------- */
  function atelier(carte, jeu) {
    var M = jeu.M, db = null, items = [], sansBase = false, vue = null, objet = null, etape = 0, centre = [0, 0], ech = 5, photo = null, apercu = null, ouvert = false, adresses = [];
    var cv = $("ph-plan"), g = cv.getContext("2d"), T = 560;
    var pret = ouvreBase().then(function (d) { db = d; return tx(db, "readonly", function (s) { return s.getAll(); }); }).then(function (l) { items = (l || []).sort(function (a, b) { return b.createdAt < a.createdAt ? -1 : 1; }); }, function () { sansBase = true; }).then(compte);
    function compte() { $("ph-archives").textContent = "📁 Archives (" + items.length + ")"; }
    function dit(s) { $("ph-message").textContent = s; }
    function gps(p) { var o = carte.projection && carte.projection.origine, u = (carte.projection && carte.projection.unitesParMetre) || .45; if (!o) return null; return { latitude: +(o[0] - p[1] / (110574 * u)).toFixed(7), longitude: +(o[1] + p[0] / (111320 * u * Math.cos(o[0] * Math.PI / 180))).toFixed(7) }; }
    function batiment(p) { var i; for (i = 0; i < carte.batiments.length; i++) if (window.ZooExplo.dansPoly(p[0], p[1], carte.batiments[i].p)) return i; return -1; }
    function rue(p) { return M.voieNom(p[0], p[1]) || ""; }
    function maj() {
      $("ph-etape").textContent = etape === 0 ? "1. Où étiez-vous quand vous avez pris la photo ?" : etape === 1 ? "2. Quel objet ou quelle façade avez-vous photographié ?" : "3. Choisissez la photo correspondante";
      $("ph-ici").hidden = etape !== 0; $("ph-choisir").hidden = etape !== 2; $("ph-garder").hidden = !photo; $("ph-refaire").hidden = etape === 0; $("ph-apercu").hidden = !photo;
      dit(etape === 2 && !photo ? "Deux points placés. Choisissez une image." : etape === 0 ? "Touchez le plan, ou utilisez la position de l’avatar." : etape === 1 ? "Touchez le plan à l’endroit de l’objet." : "");
    }
    function px(p) { return [T / 2 + (p[0] - centre[0]) * ech, T / 2 + (p[1] - centre[1]) * ech]; }
    function pastille(p, couleur, texte) { if (!p) return; var a = px(p); g.fillStyle = couleur; g.beginPath(); g.arc(a[0], a[1], 11, 0, 2 * Math.PI); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 3; g.stroke(); g.fillStyle = "#15352f"; g.font = "bold 14px system-ui"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(texte, a[0], a[1]); }
    function dessine() {
      var demi = T / ech * .7, i, k, a;
      g.fillStyle = "#e6edda"; g.fillRect(0, 0, T, T);
      function pres(p) { return Math.abs(p[0] - centre[0]) < demi && Math.abs(p[1] - centre[1]) < demi; }
      (carte.zones || []).forEach(function (z) { if (!z.p.some(pres)) return; g.fillStyle = z.t === "eau" ? "#9fd0e6" : z.t === "parc" ? "#bcdc9f" : "#efe6cf"; g.beginPath(); z.p.forEach(function (p, n) { a = px(p); if (n) g.lineTo(a[0], a[1]); else g.moveTo(a[0], a[1]); }); g.closePath(); g.fill(); });
      g.strokeStyle = "#ab9e87"; g.lineWidth = .8;
      carte.batiments.forEach(function (b) { if (!b.p.some(pres)) return; g.fillStyle = "#cbbda3"; g.beginPath(); b.p.forEach(function (p, n) { a = px(p); if (n) g.lineTo(a[0], a[1]); else g.moveTo(a[0], a[1]); }); g.closePath(); g.fill(); g.stroke(); });
      g.strokeStyle = "#fff"; g.lineCap = "round"; g.lineJoin = "round";
      var noms = {};
      carte.voies.forEach(function (v) {
        if (!v.p.some(pres)) return;
        g.lineWidth = (v.l || window.ZooExplo.largeur(v.t)) * ech; g.beginPath(); v.p.forEach(function (p, n) { a = px(p); if (n) g.lineTo(a[0], a[1]); else g.moveTo(a[0], a[1]); }); g.stroke();
        if (v.n == null) return;
        var m = v.p[Math.floor(v.p.length / 2)], d = Math.hypot(m[0] - centre[0], m[1] - centre[1]), nom = carte.noms[v.n];
        if (!noms[nom] || d < noms[nom].d) noms[nom] = { p: m, d: d };
      });
      g.font = "bold 12px system-ui"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = 3;
      Object.keys(noms).sort(function (x, y) { return noms[x].d - noms[y].d; }).slice(0, 14).forEach(function (n) { a = px(noms[n].p); if (a[0] < 45 || a[0] > T - 45 || a[1] < 18 || a[1] > T - 18) return; g.strokeStyle = "#f6f7ef"; g.strokeText(n, a[0], a[1]); g.fillStyle = "#425c53"; g.fillText(n, a[0], a[1]); });
      pastille(jeu.position(), "#80b7ac", "•");
      if (vue && objet) { i = px(vue); k = px(objet); g.strokeStyle = "#147c8b"; g.lineWidth = 4; g.setLineDash([9, 4]); g.beginPath(); g.moveTo(i[0], i[1]); g.lineTo(k[0], k[1]); g.stroke(); g.setLineDash([]); }
      pastille(vue, "#68d7e1", "1"); pastille(objet, "#ffb866", "2");
      g.fillStyle = "#183b34"; g.font = "bold 16px system-ui"; g.textAlign = "left"; g.fillText("N ↑", 14, 23);
    }
    function vide() { vue = objet = photo = null; etape = 0; $("ph-fichier").value = ""; if (apercu) { URL.revokeObjectURL(apercu); apercu = null; } $("ph-apercu").removeAttribute("src"); maj(); dessine(); }
    function ouvre() { jeu.relache(); ouvert = true; centre = jeu.position().slice(); ech = 5; vide(); $("ph-liste").hidden = true; $("ph-fiche").hidden = false; }
    function ferme() { $("ph-fiche").hidden = true; $("ph-liste").hidden = true; ouvert = false; vide(); }
    $("ph-archiver").onclick = ouvre; $("ph-fermer").onclick = ferme; $("ph-liste-fermer").onclick = ferme; $("ph-refaire").onclick = vide;
    $("ph-plus").onclick = function () { ech = Math.min(18, ech * 1.45); dessine(); }; $("ph-moins").onclick = function () { ech = Math.max(2, ech / 1.45); dessine(); };
    function glisse(dx, dz) { centre[0] += dx * T / (ech * 3); centre[1] += dz * T / (ech * 3); dessine(); }
    $("ph-n").onclick = function () { glisse(0, -1); }; $("ph-s").onclick = function () { glisse(0, 1); }; $("ph-o").onclick = function () { glisse(-1, 0); }; $("ph-e").onclick = function () { glisse(1, 0); };
    function pointVue(p) { vue = p; etape = 1; maj(); dessine(); }
    $("ph-ici").onclick = function () { pointVue(jeu.position().map(arrondi)); };
    cv.addEventListener("click", function (e) {
      var r = cv.getBoundingClientRect(), p = [arrondi(centre[0] + ((e.clientX - r.left) * T / r.width - T / 2) / ech), arrondi(centre[1] + ((e.clientY - r.top) * T / r.height - T / 2) / ech)];
      if (etape === 0) pointVue(p);
      else if (etape === 1) { if (Math.hypot(p[0] - vue[0], p[1] - vue[1]) < .25) { dit("Choisissez un objet distinct du point de vue."); return; } objet = p; etape = 2; maj(); dessine(); }
    });
    $("ph-choisir").onclick = function () { $("ph-fichier").click(); };
    $("ph-fichier").onchange = function () {
      var f = $("ph-fichier").files; if (!f || !f.length) return;
      dit("Préparation de la photo…");
      prepare(f[0]).then(function (b) { photo = b; if (apercu) URL.revokeObjectURL(apercu); apercu = URL.createObjectURL(b); $("ph-apercu").src = apercu; maj(); dit("Vérifiez, puis archivez."); }, function (e) { dit(e.message || "Cette image n’est pas lisible."); });
    };
    $("ph-garder").onclick = function () {
      if (!photo || !vue || !objet) return;
      var b = $("ph-garder"); b.disabled = true;
      pret.then(function () {
        var id = (window.crypto && crypto.randomUUID ? crypto.randomUUID().slice(0, 12) : Date.now().toString(36));
        var r = { id: id, createdAt: new Date().toISOString(), map: carte.id, mapRevision: carte.version || 1, projection: "coordonnées du jeu (x,z) ; nord en haut",
          pointVue: { jeu: vue.map(arrondi), gpsApprox: gps(vue), rue: rue(vue) }, objet: { jeu: objet.map(arrondi), gpsApprox: gps(objet), rue: rue(objet), buildingIndex: batiment(objet) },
          angleDegres: arrondi((Math.atan2(objet[0] - vue[0], vue[1] - objet[1]) * 180 / Math.PI + 360) % 360), note: $("ph-note").value.trim(), blob: photo };
        return (db ? tx(db, "readwrite", function (s) { return s.put(r); }) : Promise.resolve()).then(function () { if (!db) sansBase = true; items.unshift(r); compte(); $("ph-note").value = ""; vide(); $("ph-fiche").hidden = true; liste(); });
      }).catch(function () { dit("L’archivage a échoué. Réessayez, ou choisissez une image plus légère."); }).then(function () { b.disabled = false; });
    };
    function liste() { jeu.relache(); ouvert = true; $("ph-fiche").hidden = true; $("ph-liste").hidden = false; pret.then(peint); }
    function peint() {
      adresses.forEach(function (u) { URL.revokeObjectURL(u); }); adresses = [];
      var box = $("ph-items"); box.innerHTML = "";
      $("ph-info").textContent = sansBase ? "Le rangement de cet appareil n’est pas disponible : exportez avant de fermer." : "Photos gardées sur cet appareil seulement. Rien n’est envoyé au Zoo : exportez-les pour les transmettre vous-même.";
      $("ph-tout").disabled = !items.length;
      if (!items.length) { var p = document.createElement("p"); p.textContent = "Aucun repère archivé pour le moment."; box.appendChild(p); return; }
      items.forEach(function (r) {
        var row = document.createElement("div"), im = document.createElement("img"), u = URL.createObjectURL(r.blob), t = document.createElement("div"), s = document.createElement("strong"), d = document.createElement("small"), ex = document.createElement("button"), su = document.createElement("button");
        row.className = "ph-item"; adresses.push(u); im.src = u; im.alt = "Photo du repère";
        s.textContent = r.note || (r.objet && r.objet.rue) || "Repère"; d.textContent = new Date(r.createdAt).toLocaleDateString("fr-FR") + " · angle " + Math.round(r.angleDegres) + "°"; t.appendChild(s); t.appendChild(d);
        ex.type = "button"; ex.textContent = "Exporter"; ex.onclick = function () { livre([r]).catch(function () { $("ph-info").textContent = "Export impossible, réessayez."; }); };
        su.type = "button"; su.className = "ph-suppr"; su.textContent = "Supprimer"; su.setAttribute("aria-label", "Supprimer cette photo de l’appareil");
        su.onclick = function () {
          if (su.dataset.sur !== "1") { su.dataset.sur = "1"; su.textContent = "Vraiment ?"; return; }
          (db ? tx(db, "readwrite", function (st) { return st.delete(r.id); }) : Promise.resolve()).then(function () { items = items.filter(function (x) { return x !== r; }); compte(); peint(); }, function () { $("ph-info").textContent = "Suppression impossible, réessayez."; });
        };
        row.appendChild(im); row.appendChild(t); row.appendChild(ex); row.appendChild(su); box.appendChild(row);
      });
    }
    $("ph-archives").onclick = liste;
    $("ph-tout").onclick = function () { livre(items).catch(function () { $("ph-info").textContent = "Export impossible, réessayez."; }); };
    return { ouvert: function () { return ouvert; }, items: function () { return items; }, pret: pret };
  }

  /* ---------- démarrage ---------- */
  function quand3D(fn) {
    var fait = false, t;
    function va() { if (fait) return; fait = true; clearTimeout(t); window.removeEventListener("error", va); fn(); }
    if (P.rendu === "canvas" || window.ZooExplo3D || window.ZooExplo3DEchec) return va();
    window.ZooExplo3DPret = va; window.addEventListener("error", va); t = setTimeout(va, 10000);
  }
  function ouvreCarte(id, permis) {
    $("ex-choix").hidden = true; $("ex-accueil").hidden = false;
    window.ZooExploAcces.charge(id, { autorise: permis }).then(function (carte) {
      $("ex-lieu").textContent = carte.titre + (carte.sousTitre ? " · " + carte.sousTitre : "");
      $("ex-mention").textContent = "Les photos restent sur cet appareil. Rien n’est envoyé.";
      quand3D(function () {
        var at = null;
        try {
          var jeu = window.ZooExploJeu.lance({ carte: carte, photographe: true, rendu: P.rendu, son: false, bloque: function () { return at && at.ouvert(); }, surQuitte: function () { location.href = "../enseignants.html"; } });
          at = atelier(carte, jeu); window.ZooExploPartie = jeu; window.ZooExploPhoto = at; $("ex-hud").hidden = false;   // les commandes n’apparaissent qu’une fois l’adulte reconnu
        } catch (e) { refus("Ce mode ne peut pas s’afficher sur cet appareil."); }
      });
    }, function () { refus("La carte n’a pas pu être chargée."); });
  }
  adulte().then(function (oui) {
    if (!oui) return refus("Le mode Photographe est réservé à l’administrateur du Zoo. Connectez-vous d’abord à l’espace enseignant avec ce compte, puis rouvrez cette page.");
    window.ZooExploAcces.liste().then(function (cartes) {
      var ok = cartes.filter(function (c) { return (!c.essai || P.carte === c.id) && (c.acces === "publique" || c.acces === "autorisee"); });
      var permis = ok.map(function (c) { return c.id; });
      if (P.carte && permis.indexOf(P.carte) >= 0) return ouvreCarte(P.carte, permis);
      ok = ok.filter(function (c) { return !c.essai; });
      if (!ok.length) return refus("Aucune carte n’est disponible.");
      if (ok.length === 1) return ouvreCarte(ok[0].id, permis);
      var boite = $("ex-choix-liste"); boite.innerHTML = "";
      ok.forEach(function (c) {
        var b = document.createElement("button"), e = document.createElement("span"), t = document.createElement("strong"), d = document.createElement("small");
        b.type = "button"; b.className = "ex-choix-carte"; e.textContent = c.emoji || "🗺"; t.textContent = c.titre; d.textContent = c.sousTitre || "";
        b.appendChild(e); b.appendChild(t); b.appendChild(d); b.onclick = function () { ouvreCarte(c.id, permis); }; boite.appendChild(b);
      });
      $("ex-accueil").hidden = true; $("ex-choix").hidden = false;
    }, function () { refus("La liste des cartes n’a pas pu être chargée."); });
  });
})();
