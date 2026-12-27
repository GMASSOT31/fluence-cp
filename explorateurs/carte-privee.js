/* Les Explorateurs — écran « Carte privée » (administrateur). Vérifie une carte et un export du mode Photographe sur l’appareil, puis, SI le
   serveur a été préparé et allumé (docs/explorateurs/acces-prive.md), les dépose dans l’espace privé et choisit les élèves un par un.
   Serveur absent ou éteint (état actuel) : la vérification marche, rien ne s’envoie, « Déposer » reste fermé.
   Aucun journal, aucun stockage local ; les images sont redessinées, ce qui retire leurs données cachées. */
(function () {
  "use strict";
  function $(id) { return document.getElementById(id); }
  function mk(t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }
  var A = window.ZooExploAdulte, I = window.ZooExploImport, ESPACE = "explorateurs-prive";
  var client = null, actif = false, cartes = [], carte = null, neuve = false, zip = null, bonnes = [], urls = [], eleves = null, occupe = false;
  function pl(n, a, b) { return n + " " + (n > 1 ? b : a); }
  async function rpc(nom, args) { var r = await client.rpc(nom, args || {}); if (r.error) throw r.error; return r.data; }

  async function etat() {
    try { var e = await rpc("admin_explo_state"); actif = e.actif === true; cartes = e.cartes || []; } catch (x) { actif = false; cartes = []; }
    $("cp-etat").className = "etat" + (actif ? " ok" : "");
    $("cp-etat").textContent = actif ? "Le dépôt est ouvert. Une carte déposée n’est visible par personne tant que vous n’avez pas choisi d’élève." : "Pas encore activée. Vous pouvez vérifier vos fichiers ici : rien n’est envoyé.";
    peintCartes(); maj();
  }
  function maj() {
    $("cp-zip-b").disabled = !carte || occupe; $("cp-carte-b").disabled = occupe;
    $("cp-depose").disabled = occupe || !actif || !carte || !(neuve || bonnes.length);
    $("cp-depose").textContent = !carte ? "Déposer" : neuve && bonnes.length ? "Déposer la carte et " + pl(bonnes.length, "photo", "photos") : bonnes.length ? "Déposer " + pl(bonnes.length, "photo", "photos") : "Déposer la carte";
  }
  function peintCartes() {
    var box = $("cp-liste"); box.innerHTML = ""; $("cp-mes").hidden = !cartes.length;
    cartes.forEach(function (c) {
      var l = mk("div", "ligne"), b = mk("button", "second", "Ouvrir"), s = mk("button", "danger", "Supprimer"); b.type = s.type = "button";
      l.appendChild(mk("span", "", c.titre + " · " + pl(c.photos, "photo", "photos") + " · " + (c.eleves.length ? pl(c.eleves.length, "élève", "élèves") : "personne")));
      b.onclick = function () { carte = { id: c.id, titre: c.titre, limites: c.limites }; neuve = false; $("cp-carte-m").textContent = "Carte ouverte : " + c.titre; videPhotos(); maj(); qui(c); };
      s.onclick = function () { if (s.dataset.sur !== "1") { s.dataset.sur = "1"; s.textContent = "Vraiment ?"; return; } supprime(c); };
      l.appendChild(b); l.appendChild(s); box.appendChild(l);
    });
  }
  function videPhotos() { urls.forEach(function (u) { URL.revokeObjectURL(u); }); urls = []; bonnes = []; zip = null; $("cp-photos").innerHTML = ""; $("cp-zip-m").textContent = ""; $("cp-autre").hidden = true; }

  /* ---------- 1. la carte ---------- */
  $("cp-carte-b").onclick = function () { $("cp-carte").click(); };
  $("cp-carte").onchange = async function () {
    var f = this.files[0]; this.value = ""; if (!f) return; videPhotos(); $("cp-qui").hidden = true;
    try { var r = I.carte(await f.text(), window.ZooExplo); carte = r.carte; neuve = true; $("cp-carte-m").textContent = "✅ " + carte.titre + " : jouable."; }
    catch (e) { carte = null; neuve = false; $("cp-carte-m").textContent = "⚠️ " + (e.clair ? e.message : "Ce fichier n’a pas pu être lu."); }
    maj();
  };
  /* ---------- 2. les photos ---------- */
  function redessine(o) {
    return new Promise(function (ok, non) {
      var u = URL.createObjectURL(new Blob([o], { type: "image/jpeg" })), im = new Image();
      im.onload = function () { var k = Math.min(1, 1200 / Math.max(im.naturalWidth, im.naturalHeight)), cv = document.createElement("canvas"); cv.width = Math.max(1, Math.round(im.naturalWidth * k)); cv.height = Math.max(1, Math.round(im.naturalHeight * k)); cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height); cv.toBlob(function (b) { URL.revokeObjectURL(u); if (b && b.size <= 1500000) ok(b); else non(new Error("image")); }, "image/jpeg", .8); };
      im.onerror = function () { URL.revokeObjectURL(u); non(new Error("image")); }; im.src = u;
    });
  }
  async function lis(autre) {
    var z = zip; videPhotos(); zip = z; occupe = true; maj(); $("cp-zip-m").textContent = "Vérification…";
    try {
      var r = await I.photos(z, carte, autre), ec = r.ecartees;
      for (var i = 0; i < r.bonnes.length; i++) {
        var p = r.bonnes[i]; try { p.blob = await redessine(p.jpeg); delete p.jpeg; } catch (e) { ec.push({ id: p.id, raison: "image illisible" }); continue; }
        bonnes.push(p); var u = URL.createObjectURL(p.blob), fg = mk("figure"), im = mk("img"); urls.push(u); im.src = u; im.alt = ""; fg.appendChild(im); fg.appendChild(mk("figcaption", "", p.note || "Repère")); $("cp-photos").appendChild(fg);
      }
      var raisons = {}; ec.forEach(function (e) { raisons[e.raison] = (raisons[e.raison] || 0) + 1; });
      $("cp-zip-m").textContent = (bonnes.length ? "✅ " + pl(bonnes.length, "photo prête", "photos prêtes") + "." : "Aucune photo utilisable.") + (ec.length ? " ⚠️ " + pl(ec.length, "écartée", "écartées") + " : " + Object.keys(raisons).map(function (k) { return k + (raisons[k] > 1 ? " (" + raisons[k] + ")" : ""); }).join(", ") + "." : "");
      /* toutes les photos portent le même autre nom de carte (carte renommée entre-temps) : l’adulte peut confirmer */
      var noms = {}; ec.forEach(function (e) { noms[e.carte || ""] = 1; }); noms = Object.keys(noms);
      if (!bonnes.length && !autre && noms.length === 1 && noms[0]) { $("cp-autre").textContent = "C’est bien la même carte, ancien nom « " + noms[0] + " »"; $("cp-autre").hidden = false; $("cp-autre").onclick = function () { lis(noms[0]); }; }
    } catch (e) { $("cp-zip-m").textContent = "⚠️ " + (e.clair ? e.message : "Ce fichier n’a pas pu être lu."); }
    occupe = false; maj();
  }
  $("cp-zip-b").onclick = function () { $("cp-zip").click(); };
  $("cp-zip").onchange = async function () { var f = this.files[0]; this.value = ""; if (!f || !carte) return; if (f.size > I.MAX.zip) { $("cp-zip-m").textContent = "⚠️ Ce fichier est trop gros (400 Mo au plus)."; return; } zip = new Uint8Array(await f.arrayBuffer()); lis(); };

  /* ---------- déposer ---------- */
  function uuid() { if (crypto.randomUUID) return crypto.randomUUID(); var b = crypto.getRandomValues(new Uint8Array(16)), h = ""; b.forEach(function (x) { h += (x + 256).toString(16).slice(1); }); return h.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5"); }
  $("cp-depose").onclick = async function () {
    if (occupe || !actif || !carte) return; occupe = true; maj(); var m = $("cp-depose-m"), reste = bonnes.slice(), st = client.storage.from(ESPACE), n = 0;
    try {
      if (neuve) { m.textContent = "Dépôt de la carte…"; await rpc("admin_explo_map_put", { p_id: carte.id, p_title: carte.titre, p_data: carte }); neuve = false; }
      while (reste.length) {
        var p = reste[0], nom = uuid() + ".jpg"; m.textContent = "Photo " + (n + 1) + " sur " + (n + reste.length) + "…";
        var up = await st.upload(nom, p.blob, { contentType: "image/jpeg", cacheControl: "0", upsert: false }); if (up.error) throw up.error;
        var vieux; try { vieux = await rpc("admin_explo_photo_put", { p_map: carte.id, p_photo: { id: p.id, path: nom, vue: p.vue, objet: p.objet, angle: p.angle, note: p.note } }); } catch (e) { await st.remove([nom]); throw e; }
        if (vieux) await st.remove([vieux]);
        reste.shift(); n++;
      }
      videPhotos(); m.textContent = "✅ Déposé. Choisissez maintenant les élèves.";
    } catch (e) { bonnes = reste; m.textContent = "⚠️ Le dépôt s’est arrêté" + (n ? " après " + pl(n, "photo", "photos") : "") + ". Touchez « Déposer » pour reprendre : rien ne sera en double."; }
    occupe = false; await etat(); var c = cartes.filter(function (x) { return carte && x.id === carte.id; })[0]; if (c) qui(c);
  };
  async function supprime(c) {
    var m = $("cp-depose-m"); occupe = true; maj();
    try {
      var l = await rpc("admin_explo_photos", { p_map: c.id }), noms = l.map(function (p) { return p.path; });
      if (noms.length) { var r = await client.storage.from(ESPACE).remove(noms); if (r.error) throw r.error; }
      await rpc("admin_explo_map_delete", { p_map: c.id }); if (carte && carte.id === c.id) { carte = null; $("cp-qui").hidden = true; $("cp-carte-m").textContent = ""; videPhotos(); } m.textContent = "Carte et photos supprimées.";
    } catch (e) { m.textContent = "⚠️ Suppression incomplète. Réessayez."; }
    occupe = false; await etat();
  }

  /* ---------- 3. qui peut la voir ? un élève à la fois, jamais une classe entière ---------- */
  async function qui(c) {
    $("cp-qui").hidden = false; $("cp-qui-m").textContent = "";
    if (!eleves) {
      var k = await client.from("classes").select("id,name,teacher_id,ghosted_at").eq("teacher_id", A.moi()), e = await client.from("students").select("id,nickname,class_id,teacher_id,ghosted_at").eq("teacher_id", A.moi());
      if (k.error || e.error) { $("cp-qui-m").textContent = "⚠️ La liste des élèves n’a pas pu être lue."; return; }
      eleves = { classes: k.data.filter(function (x) { return !x.ghosted_at; }), tous: e.data.filter(function (x) { return !x.ghosted_at; }) };
    }
    var on = {}; c.eleves.forEach(function (id) { on[id] = 1; });
    function compte() { var n = Object.keys(on).length; $("cp-qui-t").textContent = n ? pl(n, "élève autorisé", "élèves autorisés") + "." : "Personne pour le moment."; }
    compte(); var box = $("cp-eleves"); box.innerHTML = "";
    eleves.classes.forEach(function (k) {
      var l = eleves.tous.filter(function (s) { return s.class_id === k.id; }).sort(function (a, b) { return a.nickname.localeCompare(b.nickname, "fr"); }); if (!l.length) return;
      var d = mk("details"); d.appendChild(mk("summary", "", k.name)); d.open = l.some(function (s) { return on[s.id]; });
      l.forEach(function (s) {
        var lab = mk("label"), cb = mk("input"); cb.type = "checkbox"; cb.checked = !!on[s.id]; cb.dataset.eleve = s.id;
        cb.onchange = async function () {
          var v = cb.checked; cb.disabled = true;
          try { var r = await rpc(v ? "admin_explo_grant" : "admin_explo_revoke", { p_map: c.id, p_student: s.id }); if (v && r !== true) throw 0; if (v) on[s.id] = 1; else delete on[s.id]; $("cp-qui-m").textContent = v ? s.nickname + " peut ouvrir cette carte." : s.nickname + " n’y a plus accès."; }
          catch (e) { cb.checked = !v; $("cp-qui-m").textContent = "⚠️ Rien n’a changé pour " + s.nickname + ". Réessayez."; }
          cb.disabled = false; compte(); c.eleves = Object.keys(on); peintCartes();
        };
        lab.appendChild(cb); lab.appendChild(document.createTextNode(s.nickname)); d.appendChild(lab);
      });
      box.appendChild(d);
    });
  }

  A.verifie().then(function (oui) { if (!oui) { $("cp-refus").textContent = "Cette page est réservée à l’administrateur. Connectez-vous d’abord à l’espace enseignant."; $("cp-refus").hidden = false; return; } client = A.client(); $("cp-tout").hidden = false; return etat(); });
})();
