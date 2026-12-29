/* Garde du travail pas encore envoyé (docs/hors-ligne/avancement.md). Chargé par zoo-connecte.html et labo-calcul.html.
   Coupure de réseau puis application fermée : sans cette garde, ce qui n’était pas parti au serveur était perdu.

   Règles :
   - rien n’est gardé tant que tout va bien : seulement si un envoi échoue ou traîne, et effacé dès que le serveur a répondu oui ;
   - jamais en clair : AES-GCM 256, clé fabriquée sur l’appareil et non exportable, dans IndexedDB « zoo-garde ». Ni prénom, ni code
     secret, ni jeton ; l’élève n’y figure que par une empreinte. Sans WebCrypto ou IndexedDB : rien n’est gardé, le Zoo marche comme avant ;
   - rendu seulement à l’élève à qui c’est, après sa vraie connexion (l’identifiant vient du serveur) ; 7 jours au plus ;
   - une progression n’est renvoyée que si le serveur n’a pas avancé depuis (même version, ou une de plus avec EXACTEMENT ce que cet
     appareil venait d’envoyer) ; sinon le serveur gagne. Une série de Calcul porte son numéro : le serveur ne la compte qu’une fois ;
   - jamais en Mode Maison ni hors classe : la garde attend le retour en classe.
   ZooGarde.reprise(client, jeton) → { progression: "" | "rendue" | "ecartee" | "attend", series: n } ; ne lève jamais d’erreur. */
(function () {
  "use strict";
  var BASE = "zoo-garde", JOURS = 7 * 86400000, G = {}, file = Promise.resolve(), cle = null, bdd = null;
  function possible() { try { return !!(window.indexedDB && window.crypto && crypto.subtle && window.TextEncoder); } catch (e) { return false; } }
  function demande(rq) { return new Promise(function (oui, non) { rq.onsuccess = function () { oui(rq.result); }; rq.onerror = function () { non(rq.error); }; }); }
  function borne(p, ms) { return Promise.race([p, new Promise(function (oui, non) { setTimeout(function () { non(new Error("trop long")); }, ms); })]); }
  function ouvre() {
    if (!bdd) {
      bdd = new Promise(function (oui, non) {
        var rq = indexedDB.open(BASE, 1);
        rq.onupgradeneeded = function () { rq.result.createObjectStore("cles"); rq.result.createObjectStore("gardes", { keyPath: "id" }); };
        rq.onsuccess = function () { rq.result.onversionchange = function () { rq.result.close(); bdd = null; }; oui(rq.result); };
        rq.onerror = function () { non(rq.error); };
      });
      bdd.catch(function () { bdd = null; });
    }
    return bdd;
  }
  function boite(nom, mode) { return ouvre().then(function (b) { return b.transaction(nom, mode || "readonly").objectStore(nom); }); }
  /* une seule clé par appareil, même si deux onglets la fabriquent en même temps : la première rangée gagne */
  function laCle() {
    if (!cle) {
      cle = boite("cles").then(function (b) { return demande(b.get("k")); }).then(function (k) {
        if (k) return k;
        return crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]).then(function (neuve) {
          return boite("cles", "readwrite").then(function (b) { return demande(b.get("k")).then(function (deja) { return deja || demande(b.put(neuve, "k")).then(function () { return neuve; }); }); });
        });
      });
      cle.catch(function () { cle = null; });
    }
    return cle;
  }
  function hex(b) { return Array.from(new Uint8Array(b), function (x) { return ("0" + x.toString(16)).slice(-2); }).join(""); }
  function octets(t) { return new TextEncoder().encode(t); }
  function marque(sid) { return crypto.subtle.digest("SHA-256", octets("zoo-garde:" + sid)).then(function (h) { return hex(h).slice(0, 32); }); }
  function range(id, t, o) {
    var iv = crypto.getRandomValues(new Uint8Array(12));
    return laCle().then(function (k) { return crypto.subtle.encrypt({ name: "AES-GCM", iv: iv, additionalData: octets(id) }, k, octets(JSON.stringify(o))); })
      .then(function (d) { return boite("gardes", "readwrite").then(function (b) { return demande(b.put({ id: id, t: t, iv: iv, d: d })); }); });
  }
  function lit(r) {
    return laCle().then(function (k) { return crypto.subtle.decrypt({ name: "AES-GCM", iv: r.iv, additionalData: octets(r.id) }, k, r.d); })
      .then(function (d) { return JSON.parse(new TextDecoder().decode(d)); }).catch(function () { return null; });
  }
  function jette(id) { return boite("gardes", "readwrite").then(function (b) { return demande(b.delete(id)); }); }
  /* écritures et effacements l’un après l’autre, dans l’ordre demandé ; un échec (mémoire pleine…) n’arrête rien */
  function ensuite(f) { if (!possible()) return Promise.resolve(); file = file.then(f).catch(function () {}); return file; }
  /* même contenu = même empreinte, quel que soit l’ordre des clés (le serveur les range à sa façon) ; copie de cadreEmpreinte (zoo-connecte.html) */
  function texte(o) {
    if (Array.isArray(o)) return "[" + o.map(function (x) { return x === undefined ? "null" : texte(x); }).join() + "]";
    if (o && typeof o === "object") return "{" + Object.keys(o).filter(function (k) { return o[k] !== undefined; }).sort().map(function (k) { return JSON.stringify(k) + ":" + texte(o[k]); }).join() + "}";
    return JSON.stringify(o);
  }
  G.empreinte = function (o) {
    var t = texte(o), a = 0x811c9dc5, b = 0x01000193, i, c;
    for (i = 0; i < t.length; i++) { c = t.charCodeAt(i); a = Math.imul(a ^ c, 16777619) >>> 0; b = Math.imul(b ^ c, 2246822519) >>> 0; }
    return t.length + "." + a.toString(36) + "." + b.toString(36);
  };
  /* le serveur n’a pas dit non : panne, coupure, délai (une vraie réponse de la base porte un code) */
  G.panne = function (e) {
    var c = String(e && e.code || ""), m = String(e && e.message || "");
    if (/SYNC_CONFLICT|HORS_CLASSE/.test(m)) return false;
    return !(/^PGRST[1-3]/.test(c) || (/^[0-9A-Z]{5}$/.test(c) && !/^(08|57P)/.test(c)) || (e && e.status >= 400 && e.status < 500));
  };
  G.progression = function (sid, version, progress, envois) {
    var o = { sid: String(sid), v: Number(version), p: progress, e: envois || [] }, texteO; try { texteO = JSON.stringify(o); } catch (e) { return Promise.resolve(); }
    return ensuite(function () { return marque(o.sid).then(function (m) { return range(m + ":p", Date.now(), JSON.parse(texteO)); }); });
  };
  G.serie = function (sid, args) {
    var a = JSON.parse(JSON.stringify(args)); delete a.p_token;
    return ensuite(function () { return marque(String(sid)).then(function (m) { return range(m + ":s:" + a.p_round, Date.now(), { sid: String(sid), a: a }); }); });
  };
  G.oublie = function (sid, serie) { return ensuite(function () { return marque(String(sid)).then(function (m) { return jette(m + (serie ? ":s:" + serie : ":p")); }); }); };
  function liste() {
    return boite("gardes").then(function (b) { return demande(b.getAll()); }).then(function (l) {
      var n = Date.now(), vieux = l.filter(function (r) { return !(n - r.t < JOURS && r.t - n < 86400000); });
      return Promise.all(vieux.map(function (r) { return jette(r.id); })).then(function () { return l.filter(function (r) { return vieux.indexOf(r) < 0; }).sort(function (x, y) { return x.t - y.t; }); });
    });
  }
  function appel(client, nom, args) {
    return borne(Promise.resolve(client.rpc(nom, args)), 8000).then(function (r) { return r.error ? { err: r.error } : { ok: r.data }; }, function (e) { return { err: { message: String(e && e.message || e) } }; });
  }
  async function rendProgression(client, jeton, sid, brut) {
    var o = await lit(brut), i, r, v, s;
    if (!o || o.sid !== sid || !o.p) { await jette(brut.id); return ""; }
    for (i = 0; i < 2; i++) {
      r = await appel(client, "student_get_progress_v2", { p_token: jeton });
      if (r.err || !r.ok || r.ok.mode === "home") return "attend";
      v = Number(r.ok.version) || 0; s = G.empreinte(r.ok.progress || {});
      if (s === G.empreinte(o.p)) {   /* déjà au serveur (réponse perdue, reprise comprise) */ await jette(brut.id); return "rendue"; }
      if (v !== o.v && !(v === o.v + 1 && o.e.indexOf(s) >= 0)) { await jette(brut.id); return "ecartee"; }
      r = await appel(client, "student_save_progress_v2", { p_token: jeton, p_progress: o.p, p_version: v });
      if (!r.err) { await jette(brut.id); return "rendue"; }
      if (!G.panne(r.err) && !/SYNC_CONFLICT/.test(String(r.err.message))) { await jette(brut.id); return "ecartee"; }
    }
    return "attend";
  }
  async function reprend(client, jeton) {
    var bilan = { progression: "", series: 0 }, l = await borne(file.then(liste), 2000), r, sid, m, i, o;
    if (!l.length) return bilan;
    r = await appel(client, "student_session_profile", { p_token: jeton });
    if (r.err || !r.ok || !r.ok.student_id) return bilan;
    sid = String(r.ok.student_id); m = await marque(sid);
    l = l.filter(function (x) { return x.id.indexOf(m + ":") === 0; });
    if (!l.length) return bilan;
    r = await appel(client, "student_get_progress_v2", { p_token: jeton });
    if (r.err || !r.ok || r.ok.mode === "home") return bilan;
    for (i = 0; i < l.length; i++) if (l[i].id === m + ":p") bilan.progression = await rendProgression(client, jeton, sid, l[i]);
    for (i = 0; i < l.length; i++) {
      if (l[i].id === m + ":p") continue;
      o = await lit(l[i]);
      if (!o || o.sid !== sid) { await jette(l[i].id); continue; }
      r = await appel(client, "lab_student_submit_round", Object.assign({ p_token: jeton }, o.a));
      if (r.err && G.panne(r.err)) break;   /* toujours pas de réseau : la suite attend */
      if (r.err && /HORS_CLASSE/.test(String(r.err.message))) break;
      await jette(l[i].id);
      if (!r.err) bilan.series++;
    }
    return bilan;
  }
  G.reprise = function (client, jeton) { return possible() ? reprend(client, jeton).catch(function () { return { progression: "", series: 0 }; }) : Promise.resolve({ progression: "", series: 0 }); };
  G.message = function (b) {
    if (!b) return "";
    if (b.progression === "ecartee") return "Ton Zoo a continué sur un autre appareil : on garde le plus récent.";
    return b.progression === "rendue" || b.series ? "✅ Ton travail fait sans Internet est bien rangé." : "";
  };
  window.ZooGarde = G;
})();
