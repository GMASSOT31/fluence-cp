/* Les Explorateurs — qui est là ? Pages réservées à l’adulte (Photographe, Carte privée) : il faut une session d’administrateur de l’espace
   enseignant, vérifiée auprès du serveur. Cela protège une commande, pas un secret : les vrais contrôles sont côté serveur.
   La page du jeu des élèves ne charge jamais ce fichier. */
(function () {
  "use strict";
  var client = null, moi = null;
  function connexion() { if (!client && window.supabase && window.supabase.createClient) client = window.supabase.createClient("https://pcxpazpflnlwmhyuozdx.supabase.co", "sb_publishable_j65mDpDNsuwwaL6uRjsMtA_U_OXQXlL"); return client; }
  function verifie() {
    if (!connexion()) return Promise.resolve(false);
    return client.auth.getSession().then(function (r) {
      var s = r && r.data && r.data.session;
      if (!s || !s.user) return false;
      return client.from("teachers").select("role,ghosted_at").eq("id", s.user.id).maybeSingle().then(function (p) {
        var ok = !!(p && !p.error && p.data && !p.data.ghosted_at && p.data.role === "admin"); moi = ok ? s.user.id : null; return ok;
      });
    }).catch(function () { return false; });
  }
  window.ZooExploAdulte = { verifie: verifie, client: connexion, moi: function () { return moi; } };
})();
