/* Les Explorateurs — démarrage de la page élève.
   Adresse : explorateurs/index.html (choix parmi les cartes permises) ou ?carte=paris
     &integre=1&partie=<n>  ouvert par la salle de jeux du Zoo (le résultat lui est renvoyé une seule fois)
     &permis=a,b            cartes « autorisées » choisies par l’enseignant (transmises par le Zoo)
     &rendu=canvas          force le rendu de secours (essais)
     &son=0                 sans bruitages
   Messages envoyés au Zoo : pret {carte}, debut {carte, regle} (« Jouer ! »), gagne {ms…} (à l’instant du troisième animal), fin (animation finie),
   perdu {animaux}, quitte, ferme, erreur, actif. Message reçu du Zoo : record {texte}, affiché avant de jouer.
   Sans « integre », c’est un essai libre : aucune récompense, aucun enregistrement. Syntaxe ES5. */
(function () {
  "use strict";
  function $(id) { return document.getElementById(id); }
  var P = {}; location.search.replace(/[?&]([^=&]+)=([^&]*)/g, function (_, k, v) { P[k] = decodeURIComponent(v); });
  var integre = P.integre === "1" && window.parent && window.parent !== window, jeu = null, pret = false;

  function auZoo(type, plus) {
    if (!integre) return;
    var m = { zooExplo: 1, type: type, partie: P.partie || "" }, k; if (plus) for (k in plus) m[k] = plus[k];
    try { window.parent.postMessage(m, location.origin); } catch (e) { }
  }
  function erreur(texte) { $("ex-accueil").hidden = true; $("ex-erreur-texte").textContent = texte; $("ex-erreur").hidden = false; auZoo("erreur", { texte: texte }); }
  function sortie() { if (integre) auZoo("ferme"); else if (history.length > 1) history.back(); else location.href = "../eleve.html"; }
  $("ex-retour").onclick = sortie;
  $("ex-continuer").onclick = function () { if (integre) auZoo("ferme"); else location.reload(); };
  if (!integre) $("ex-continuer").textContent = "Rejouer";
  $("ex-rejouer").onclick = function () { location.reload(); };
  $("ex-partir").onclick = sortie;
  window.addEventListener("message", function (e) {
    var d = e.data; if (!integre || e.source !== window.parent || e.origin !== location.origin || !d || d.zooExplo !== 1 || d.partie !== (P.partie || "")) return;
    if (d.type === "record") { $("ex-record").textContent = String(d.texte || "").slice(0, 160); $("ex-record").hidden = !d.texte; }
  });

  // On attend le rendu 3D ; s’il ne vient pas (ancien appareil, fichier illisible), le rendu de secours prend la suite.
  function quand3D(fn) {
    var fait = false, t;
    function va() { if (fait) return; fait = true; clearTimeout(t); window.removeEventListener("error", va); fn(); }
    if (P.rendu === "canvas" || window.ZooExplo3D || window.ZooExplo3DEchec) return va();
    window.ZooExplo3DPret = va; window.addEventListener("error", va); t = setTimeout(va, 10000);
  }

  // Signes d’activité pour le Zoo (session de l’élève, pastille « sur le Zoo ») : au plus un message toutes les 5 s.
  var vu = 0;
  function actif() { var n = Date.now(); if (n - vu < 5000) return; vu = n; auZoo("actif"); }
  ["pointerdown", "touchstart", "keydown", "mousedown"].forEach(function (t) { document.addEventListener(t, actif, true); });

  var permis = integre && P.permis ? P.permis.split(",") : [];
  function ouvre(id) {
    $("ex-choix").hidden = true; $("ex-accueil").hidden = false;
    window.ZooExploAcces.charge(id, { autorise: permis }).then(function (carte) {
      $("ex-lieu").textContent = carte.titre + (carte.sousTitre ? " · " + carte.sousTitre : "");
      var cr = $("ex-credit"), a;
      if (carte.source && carte.source.attribution) { a = cr.getElementsByTagName("a")[0]; a.textContent = carte.source.attribution; if (carte.source.lien) a.href = carte.source.lien; }
      else cr.textContent = "Carte imaginaire · décor stylisé";
      $("ex-mention").textContent = carte.mention || "";
      quand3D(function () {
        try {
          jeu = window.ZooExploJeu.lance({
            carte: carte, integre: integre, rendu: P.rendu, son: P.son !== "0", graine: P.graine ? +P.graine : 0,
            surDebut: function (d) { auZoo("debut", d); }, surGagne: function (res) { auZoo("gagne", res); },
            surFin: function (res) { auZoo("fin", res); }, surPerdu: function (res) { auZoo("perdu", res); },
            surQuitte: function () { if (integre) auZoo("quitte"); else location.reload(); }
          });
          window.ZooExploPartie = jeu; pret = true; auZoo("pret", { rendu: jeu.secours() ? "canvas" : "3d", carte: carte.id, regle: window.ZooExplo.EPREUVE.REGLE });
        } catch (e) { erreur("Ce jeu ne peut pas s’afficher sur cet appareil."); }
      });
    }, function (e) { erreur(e && e.code ? e.message : "La carte n’a pas pu être chargée."); });
  }
  /* Quelle carte ? Une adresse qui nomme une carte l’ouvre (si elle est permise). Sinon : les cartes ouvertes à tous et celles que
     l’enseignant a choisies pour la classe ; une seule = on y va, plusieurs = l’élève choisit. Une carte d’essai ne se propose jamais. */
  if (P.carte) ouvre(P.carte);
  else window.ZooExploAcces.liste().then(function (cartes) {
    var ok = [], i, c;
    for (i = 0; i < cartes.length; i++) { c = cartes[i]; if (!c.essai && (c.acces === "publique" || (c.acces === "autorisee" && permis.indexOf(c.id) >= 0))) ok.push(c); }
    if (!ok.length) return erreur("Aucune carte n’est disponible pour le moment.");
    if (ok.length === 1) return ouvre(ok[0].id);
    var boite = $("ex-choix-liste"); boite.innerHTML = "";
    ok.forEach(function (c) {
      var b = document.createElement("button"), e = document.createElement("span"), t = document.createElement("strong"), d = document.createElement("small");
      b.type = "button"; b.className = "ex-choix-carte"; e.textContent = c.emoji || "🗺"; t.textContent = c.titre; d.textContent = c.sousTitre || "";
      b.appendChild(e); b.appendChild(t); b.appendChild(d); b.onclick = function () { ouvre(c.id); }; boite.appendChild(b);
    });
    $("ex-accueil").hidden = true; $("ex-choix").hidden = false; auZoo("pret", { rendu: "choix" });
  }, function () { erreur("La carte n’a pas pu être chargée. Vérifie la connexion."); });
})();
