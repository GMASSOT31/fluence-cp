/* Les Explorateurs — lire un export du mode Photographe (ZIP) et une carte privée, sans rien envoyer.
   Règles pures (aucun écran, aucun réseau) : essayées par node tools/test_explorateurs_import.js.
   L’export attendu : repere-<id>/coordonnees.json + repere-<id>/photo.jpg. Tout ce qui ne correspond pas est écarté et expliqué.
   Ce qui est gardé d’une fiche : les deux points du plan du jeu, l’angle, la note. Les coordonnées GPS, le nom de la rue, la date et
   l’identifiant de l’appareil ne sortent jamais de l’appareil de l’adulte. */
(function (racine) {
  "use strict";
  var MAX = { zip: 400e6, entrees: 900, fiche: 20000, photo: 15e6, photos: 200, carte: 3e6 };
  function err(t) { var e = new Error(t); e.clair = true; return e; }
  var TABLE = (function () { var t = new Uint32Array(256), i, k, c; for (i = 0; i < 256; i++) { c = i; for (k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; } return t; })();
  function crc32(o) { var c = 0xffffffff, i; for (i = 0; i < o.length; i++) c = TABLE[(c ^ o[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
  /* contenu compressé (archive refaite par un ordinateur) : lu par le navigateur, arrêté dès qu’il dépasse la taille annoncée */
  async function gonfle(o, taille) {
    if (typeof DecompressionStream === "undefined") throw err("Cette archive a été compressée par un autre logiciel. Utilisez le fichier d’export d’origine.");
    var l = new Blob([o]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader(), out = new Uint8Array(taille), n = 0, r;
    for (;;) { r = await l.read(); if (r.done) break; if (n + r.value.length > taille) { l.cancel(); throw err("taille annoncée fausse"); } out.set(r.value, n); n += r.value.length; }
    if (n !== taille) throw err("taille annoncée fausse"); return out;
  }
  /* Liste des fichiers du ZIP : [{nom, taille, lit()}]. Pas de ZIP64, ni chiffrement, ni nom qui sort du dossier. */
  function lisZip(oct) {
    if (oct.length > MAX.zip) throw err("Ce fichier est trop gros (400 Mo au plus).");
    var v = new DataView(oct.buffer, oct.byteOffset, oct.byteLength), i, fin = -1;
    for (i = oct.length - 22; i >= 0 && i > oct.length - 66000; i--) if (v.getUint32(i, true) === 0x06054b50) { fin = i; break; }
    if (fin < 0) throw err("Ce fichier n’est pas une archive ZIP complète.");
    var n = v.getUint16(fin + 10, true), p = v.getUint32(fin + 16, true), out = [], vus = {};
    if (n > MAX.entrees || n === 65535 || p >= oct.length) throw err("Archive illisible ou trop grande.");
    for (i = 0; i < n; i++) (function () {
      if (p + 46 > fin || v.getUint32(p, true) !== 0x02014b50) throw err("Archive abîmée.");
      var dr = v.getUint16(p + 8, true), met = v.getUint16(p + 10, true), crc = v.getUint32(p + 16, true), tc = v.getUint32(p + 20, true), t = v.getUint32(p + 24, true), ln = v.getUint16(p + 28, true), lx = v.getUint16(p + 30, true), lc = v.getUint16(p + 32, true), o = v.getUint32(p + 42, true);
      var nom = new TextDecoder().decode(oct.subarray(p + 46, p + 46 + ln)); p += 46 + ln + lx + lc;
      if (/\/$/.test(nom) || /(^|\/)(__MACOSX|\.DS_Store|\._[^/]*)(\/|$)/.test(nom)) return;
      if (/^\/|\\|(^|\/)\.\.(\/|$)/.test(nom) || vus[nom]) throw err("Archive refusée : nom de fichier anormal."); vus[nom] = 1;
      if (dr & 1) throw err("Archive protégée par un mot de passe : utilisez le fichier d’export d’origine.");
      out.push({ nom: nom, taille: t, lit: async function () {
        if (o + 30 > oct.length || v.getUint32(o, true) !== 0x04034b50) throw err("fichier abîmé");
        var d = o + 30 + v.getUint16(o + 26, true) + v.getUint16(o + 28, true); if (d + tc > oct.length) throw err("fichier abîmé");
        var b = oct.subarray(d, d + tc); if (met === 8) b = await gonfle(b, t); else if (met !== 0 || tc !== t) throw err("compression inconnue");
        if (crc32(b) !== crc) throw err("fichier abîmé"); return b;
      } });
    })();
    return out;
  }
  function point(p, L) { return Array.isArray(p) && p.length === 2 && p.every(function (x) { return typeof x === "number" && isFinite(x); }) && p[0] >= L[0] && p[1] >= L[1] && p[0] <= L[2] && p[1] <= L[3] ? [+p[0].toFixed(2), +p[1].toFixed(2)] : null; }
  /* Une fiche → ce qui sera envoyé, ou une erreur en clair. carte = {id, limites} ; autre = nom de carte accepté à la place (choix de l’adulte). */
  function fiche(f, id, carte, autre) {
    if (!f || typeof f !== "object" || f.id !== id) throw err("fiche illisible");
    if (f.map !== carte.id && f.map !== autre) { var e = err("prise sur une autre carte (« " + String(f.map).slice(0, 40) + " »)"); e.carte = String(f.map).slice(0, 40); throw e; }
    var vue = point(f.pointVue && f.pointVue.jeu, carte.limites), objet = point(f.objet && f.objet.jeu, carte.limites);
    if (!vue || !objet) throw err("point en dehors de cette carte");
    return { id: id, vue: vue, objet: objet, angle: +((Math.atan2(objet[0] - vue[0], vue[1] - objet[1]) * 180 / Math.PI + 360) % 360).toFixed(1), note: typeof f.note === "string" ? f.note.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 120) : "" };
  }
  /* → {bonnes: [{id, vue, objet, angle, note, jpeg}], ecartees: [{id, raison, carte?}], autres: noms de fichiers ignorés (nombre)} */
  async function photos(oct, carte, autre) {
    var liste = lisZip(oct), par = {}, autres = 0, bonnes = [], ecartees = [];
    liste.forEach(function (e) { var m = e.nom.match(/^(?:[^/]+\/)?repere-([A-Za-z0-9-]{1,40})\/(coordonnees\.json|photo\.jpg)$/); if (!m) { autres++; return; } (par[m[1]] || (par[m[1]] = {}))[m[2]] = e; });
    var ids = Object.keys(par); if (!ids.length) throw err("Aucune photo du mode Photographe dans cette archive."); if (ids.length > MAX.photos) throw err("Trop de photos : " + MAX.photos + " au plus par carte.");
    for (var i = 0; i < ids.length; i++) {
      var id = ids[i], q = par[id];
      try {
        if (!q["coordonnees.json"] || !q["photo.jpg"]) throw err(q["photo.jpg"] ? "fiche absente" : "photo absente");
        if (q["coordonnees.json"].taille > MAX.fiche || q["photo.jpg"].taille > MAX.photo) throw err("fichier trop gros");
        var j; try { j = JSON.parse(new TextDecoder().decode(await q["coordonnees.json"].lit())); } catch (e) { throw e.clair ? e : err("fiche illisible"); }
        var b = fiche(j, id, carte, autre), im = await q["photo.jpg"].lit();
        if (im[0] !== 0xff || im[1] !== 0xd8 || im[2] !== 0xff) throw err("ce n’est pas une image JPEG");
        b.jpeg = im; bonnes.push(b);
      } catch (e) { ecartees.push({ id: id, raison: e.clair ? e.message : "fichier abîmé", carte: e.carte }); }
    }
    return { bonnes: bonnes, ecartees: ecartees, autres: autres };
  }
  /* Une carte privée : même format que les cartes du site (docs/explorateurs), jouable par le vrai moteur. X = ZooExplo. */
  function carte(texte, X) {
    if (texte.length > MAX.carte) throw err("Ce fichier de carte est trop gros.");
    var c, n, bon = function (x) { return typeof x === "number" && isFinite(x) && Math.abs(x) < 20000; };
    try { c = JSON.parse(texte); } catch (e) { throw err("Ce fichier n’est pas une carte."); }
    if (!c || typeof c !== "object" || typeof c.id !== "string" || !/^[a-z0-9][a-z0-9-]{0,39}$/.test(c.id)) throw err("Cette carte n’a pas d’identifiant valable (lettres minuscules, chiffres, tirets).");
    if (["paris", "buffon", "essai"].indexOf(c.id) >= 0) throw err("Cet identifiant est déjà celui d’une carte du site.");
    if (typeof c.titre !== "string" || !c.titre.trim() || c.titre.length > 80) throw err("Cette carte n’a pas de titre.");
    if (!Array.isArray(c.limites) || c.limites.length !== 4 || !c.limites.every(bon) || c.limites[0] >= c.limites[2] || c.limites[1] >= c.limites[3]) throw err("Les limites de cette carte sont illisibles.");
    if (c.source && c.source.lien && !/^https:\/\//.test(c.source.lien)) throw err("Le lien de la source n’est pas une adresse https.");
    try { ["noms", "voies", "batiments", "arbres", "reperes", "zones"].forEach(function (k) { if (!Array.isArray(c[k])) throw 0; }); X.monde(c); n = X.epreuves(c).length; } catch (e) { throw err("Il manque des éléments à cette carte : le jeu ne peut pas l’ouvrir."); }
    if (!n) throw err("Cette carte n’est pas jouable : il faut au moins trois cachettes, dont une près d’un repère.");
    return { carte: c, parties: n };
  }
  var api = { MAX: MAX, crc32: crc32, lisZip: lisZip, fiche: fiche, photos: photos, carte: carte };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else racine.ZooExploImport = api;
})(typeof window !== "undefined" ? window : globalThis);
