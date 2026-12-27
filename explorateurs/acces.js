/* Les Explorateurs — quelles cartes peut-on ouvrir ?
   Trois sortes de cartes (registre cartes/index.json) :
     publique  : fichier du site, ouvert à tous (Paris) ;
     autorisee : fichier du site fait de données publiques, proposé seulement aux classes choisies par l’enseignant
                 (c’est un choix d’affichage : le fichier reste lisible par qui connaît son adresse, il ne contient donc rien de privé) ;
     privee    : jamais un fichier du site. Le contenu ne peut venir que du serveur, après vérification des droits.
                 Sans fournisseur serveur (ctx.serveur), l’accès est refusé. Voir docs/explorateurs/acces-prive.md.
   Tout ce qui n’est pas explicitement permis est refusé. Syntaxe ES5. */
(function () {
  "use strict";
  var registre = null;
  function refus(code, texte) { var e = new Error(texte); e.code = code; return e; }
  function lit(url) {
    return fetch(url, { cache: "no-cache", credentials: "same-origin" }).then(function (r) { if (!r.ok) throw refus("reseau", "La carte n’a pas pu être chargée."); return r.json(); }, function () { throw refus("reseau", "La carte n’a pas pu être chargée. Vérifie la connexion."); });
  }
  function liste(base) { if (!registre) registre = lit((base || "") + "cartes/index.json").then(function (j) { return j.cartes || []; }); return registre; }
  function propre(id) { return typeof id === "string" && /^[a-z0-9][a-z0-9-]{0,39}$/.test(id); }

  function duServeur(id, ctx) { if (typeof ctx.serveur !== "function") return Promise.reject(refus("refusee", "Tu n’as pas accès à cette carte.")); return ctx.serveur(id).then(function (carte) { if (!carte || carte.id !== id) throw 0; return carte; }).catch(function () { throw refus("refusee", "Tu n’as pas accès à cette carte."); }); }

  /* ctx : {base, autorise: [ids permis par l’enseignant], serveur: function(id) → Promise(carte)} */
  function charge(id, ctx) {
    ctx = ctx || {};
    if (!propre(id)) return Promise.reject(refus("inconnue", "Cette carte n’existe pas."));
    /* carte privée annoncée par le Zoo : on ne lit même pas le registre du site */
    if (ctx.prives && ctx.prives.indexOf(id) >= 0) return duServeur(id, ctx);
    return liste(ctx.base).then(function (cartes) {
      var c = null, i; for (i = 0; i < cartes.length; i++) if (cartes[i].id === id) c = cartes[i];
      if (!c) {
        // Carte absente du registre public : seul le serveur peut la donner, s’il reconnaît la personne.
        if (typeof ctx.serveur === "function") return duServeur(id, ctx);
        throw refus("inconnue", "Cette carte n’existe pas.");
      }
      if (c.acces === "publique") return lit((ctx.base || "") + c.fichier + "?v=" + (c.version || 1));
      if (c.acces === "autorisee") {
        if (!ctx.autorise || ctx.autorise.indexOf(id) < 0) throw refus("reservee", "Cette carte est réservée aux classes choisies par l’enseignant.");
        return lit((ctx.base || "") + c.fichier + "?v=" + (c.version || 1));
      }
      throw refus("refusee", "Tu n’as pas accès à cette carte.");
    });
  }
  window.ZooExploAcces = { charge: charge, liste: liste, propre: propre };
})();
