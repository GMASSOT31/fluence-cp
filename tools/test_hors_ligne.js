/* Coupure de réseau, puis application fermée et rouverte : rien n’est perdu, rien n’est compté deux fois, rien ne passe à un autre élève.
   Vraies pages, vraie bibliothèque, navigateur vraiment fermé puis rouvert ; serveur fictif (tools/hors_ligne_banc.js), élèves fictifs, rien ne sort.
   Usage (depuis la racine, sans fabriquer les pages de test) : node tools/test_hors_ligne.js [partie…]   (SITE=dossier : essayer une autre version ; CAPTURES=dossier) */
var H = require("./hors_ligne_banc.js"), dors = H.dors, bad = 0, CAP = process.env.CAPTURES;
function reessayer(p, n) { return p.evaluate(function (n) { var b = [].slice.call(document.querySelectorAll("#view button")).filter(function (x) { return x.textContent === "Réessayer"; })[0]; for (var i = 0; b && i < n; i++) b.click(); return !!b; }, n || 1); }
function garde(p) { return p.evaluate(function () { return new Promise(function (oui) { var r = indexedDB.open("zoo-garde", 1); r.onupgradeneeded = function () { r.transaction.abort(); }; r.onerror = function () { oui([]); }; r.onsuccess = function () { var q = r.result.transaction("gardes").objectStore("gardes").getAll(); q.onsuccess = function () { r.result.close(); oui(q.result.map(function (x) { return x.id; })); }; }; }); }); }
function bulle(p) { return p.evaluate(function () { return document.getElementById("toast").textContent; }); }
function nb(o) { return Object.keys(o).length; }
var P = {
  lecture: async function (B, ok) {
    await B.connecte("Lina"); await B.travail("avant"); await B.attend(function () { return B.recu("Lina") === "avant"; });
    ok((await garde(B.p)).length === 0, "réseau normal : rien n’est gardé sur l’appareil");
    await B.reseau("coupe");
    for (var i = 1; i <= 6; i++) { await B.travail("hl" + i); await dors(2000); }
    ok(B.recu("Lina") === "avant", "coupure : le serveur n’a rien reçu");
    await B.ferme(); await B.ouvre(); await B.reseau("ok"); await B.connecte("Lina");
    ok(B.recu("Lina") === "avant,hl1,hl2,hl3,hl4,hl5,hl6", "application rouverte : tout le travail hors ligne est au serveur, dans l’ordre");
    ok(await B.p.evaluate(function () { return __z.data.results.length; }) === 7, "l’élève retrouve son travail à l’écran");
    ok(/bien rangé/.test(await bulle(B.p)), "l’élève est rassuré par une phrase courte");
    ok((await garde(B.p)).length === 0, "la copie est effacée");
    var v = B.srv.eleves.Lina.version; await B.p.reload(); await dors(2500); await B.p.reload(); await dors(2500);
    ok(B.srv.eleves.Lina.version === v, "deux rechargements : rien n’est renvoyé une seconde fois");
    await B.travail("apres"); ok(await B.attend(function () { return /apres$/.test(B.recu("Lina")); }), "le travail suivant s’enregistre normalement");
  },
  deconnexion: async function (B, ok) {
    await B.connecte("Lina"); await B.reseau("coupe"); await B.travail("hl"); await B.p.evaluate(function () { __z.logout(); }); await dors(4500);
    await B.ferme(); await B.ouvre(); await B.reseau("ok"); await B.connecte("Lina");
    ok(B.recu("Lina") === "hl", "déconnexion pendant la coupure (bouton « Déconnexion ») : travail retrouvé à la connexion suivante");
  },
  reponseperdue: async function (B, ok) {
    await B.connecte("Lina"); await dors(1000); B.srv.perdre = 1; await B.travail("a"); await dors(1500); await B.travail("b");
    ok(await B.attend(function () { return B.recu("Lina") === "a,b"; }), "réponse perdue, sans fermer : la suite est enregistrée");
    ok(!(await B.p.evaluate(function () { return !!document.getElementById("sync-warning"); })), "aucun faux « Progression modifiée ailleurs »");
    ok(await B.attend(async function () { return !(await garde(B.p)).length; }), "copie effacée");
    B.srv.perdre = 1; await B.travail("c"); await B.attend(function () { return /c$/.test(B.recu("Lina")); }); await B.reseau("coupe"); await dors(9000); await B.travail("d"); await dors(1500);
    await B.ferme(); await B.ouvre(); await B.reseau("ok"); await B.connecte("Lina");
    ok(B.recu("Lina") === "a,b,c,d", "réponse perdue puis longue coupure puis fermeture : l’envoi arrivé est reconnu, la suite est rendue");
    B.srv.perdre = 1; await B.reseau("coupe"); await B.travail("e"); await dors(1500); await B.ferme(); await B.ouvre(); await B.reseau("ok"); await B.connecte("Lina");
    ok(B.recu("Lina") === "a,b,c,d,e" && !B.erreurs.length, "la réponse se perd pendant la reprise elle-même : reconnue, rien en double");
  },
  muet: async function (B, ok) {
    await B.connecte("Lina"); await dors(1000); await B.reseau("muet"); await B.travail("m1"); await dors(3200); await B.travail("m2"); await dors(800);
    await B.ferme(); await B.ouvre(); await B.reseau("ok"); await B.connecte("Lina");
    ok(B.recu("Lina") === "m1,m2", "réseau qui ne répond plus (sans erreur) puis fermeture : rien n’est perdu");
    B.srv.avaler = 1; await B.travail("n1"); await dors(3000); await B.travail("n2"); await dors(800); ok(/n1$/.test(B.recu("Lina")), "envoi arrivé au serveur, réponse jamais revenue");
    await B.ferme(); await B.ouvre(); await B.connecte("Lina"); ok(B.recu("Lina") === "m1,m2,n1,n2", "fermeture à ce moment-là : l’envoi arrivé est reconnu, la suite est rendue");
    await B.reseau("muet"); await B.travail("m3"); await dors(3000); await B.reseau("ok");
    ok(await B.attend(function () { return /n2,m3$/.test(B.recu("Lina")); }, 24000), "le réseau revient : la demande restée sans réponse est refaite d’elle-même en 25 s au plus");
  },
  conflit: async function (B, ok) {
    await B.connecte("Lina"); await B.reseau("coupe"); await B.travail("vieux"); await dors(1500); await B.ferme();
    var e = B.srv.eleves.Lina; e.progress.results = [{ id: "ailleurs", sid: e.id, sound: "l", k: "s", mclm: 60, ts: 1, src: "eval" }]; e.version++;   /* un autre appareil a enregistré */
    await B.ouvre(); await B.reseau("ok"); await B.connecte("Lina");
    ok(B.recu("Lina") === "ailleurs", "un autre appareil a enregistré entre-temps : le serveur gagne, rien n’est écrasé");
    ok(/autre appareil/.test(await bulle(B.p)), "l’élève est prévenu sans blocage"); ok(!(await garde(B.p)).length, "la vieille copie est effacée");
    await B.reseau("coupe"); await B.travail("refus"); await dors(1500); await B.ferme(); await B.ouvre(); await B.reseau("ok");
    B.srv.refuser = { nom: "student_save_progress_v2", fois: 1, message: "Progression invalide", code: "P0001" }; await B.connecte("Lina");
    ok(!(await garde(B.p)).length && B.recu("Lina") === "ailleurs", "refus net du serveur : pas d’envoi répété à chaque ouverture, le Zoo s’ouvre");
  },
  isolation: async function (B, ok) {
    await B.connecte("Lina"); await B.reseau("coupe"); await B.travail("travail-de-lina"); await dors(1500); await B.ferme();
    await B.ouvre(); await B.reseau("ok"); await B.connecte("Tom");
    ok(B.recu("Tom") === "" && await B.p.evaluate(function () { return __z.data.results.length; }) === 0 && !/bien rangé/.test(await bulle(B.p)), "Tom se connecte sur la même tablette : il ne voit ni ne reçoit rien de Lina");
    ok((await garde(B.p)).length === 1, "la copie de Lina l’attend");
    await B.reseau("coupe"); await B.travail("travail-de-tom"); await dors(1500); ok((await garde(B.p)).length === 2, "deux élèves hors ligne à la suite : deux copies séparées"); await B.ferme();
    await B.ouvre(); await B.reseau("ok"); await B.connecte("Lina");
    ok(B.recu("Lina") === "travail-de-lina" && B.recu("Tom") === "", "Lina revient : elle retrouve le sien, celui de Tom n’est pas envoyé");
    await B.p.evaluate(function () { __z.logout(); }); await B.p.waitForURL(/eleve/); await B.connecte("Tom");
    ok(B.recu("Tom") === "travail-de-tom" && B.recu("Lina") === "travail-de-lina", "Tom revient : le sien aussi");
    ok(B.srv.journal.every(function (j) { return !j.a || !j.a.p_progress || j.a.p_progress.results.every(function (r) { return r.sid === B.srv.jetons[j.a.p_token].e.id; }); }), "aucun envoi n’a jamais mélangé les deux élèves");
  },
  isolationcalcul: async function (B, ok) {
    await B.connecte("Lina", true); await B.serie(function () { return B.reseau("coupe"); }); await dors(1200); await B.ferme();
    await B.ouvre(); await B.reseau("ok"); await B.connecte("Tom", true); await dors(1000);
    ok(nb(B.srv.eleves.Tom.series) === 0 && B.srv.eleves.Tom.progress.coins === 5, "série de Lina en attente : Tom n’a ni série ni pièce");
    await B.ferme(); await B.ouvre(); await B.connecte("Lina");
    ok(nb(B.srv.eleves.Lina.series) === 1 && nb(B.srv.eleves.Tom.series) === 0, "Lina revient par la Lecture : sa série de calcul part aussi");
  },
  calcul: async function (B, ok) {
    await B.connecte("Lina", true); var id = await B.serie(function () { return B.reseau("coupe"); });
    ok(await B.attend(function () { return B.p.evaluate(function () { return /Réessayer/.test(document.getElementById("view").textContent); }); }), "série finie pendant la coupure : « Réessayer » s’affiche");
    ok(await B.attend(async function () { return (await garde(B.p)).length === 1; }), "la série est gardée"); await reessayer(B.p, 2); await dors(800);
    ok((await garde(B.p)).length === 1, "double toucher sur « Réessayer » : une seule copie");
    await B.ferme(); await B.ouvre(); await B.reseau("ok"); await B.connecte("Lina", true); await dors(1200);
    var e = B.srv.eleves.Lina, k = Object.keys(e.lab.levels);
    ok(e.series[id] && nb(e.series) === 1 && e.lab.levels[k[0]].ok === 1, "application rouverte : la série est comptée une fois");
    ok(e.progress.coins + e.pieces === 7, "deux pièces, une seule fois");
    ok(!(await garde(B.p)).length, "copie effacée");
    if (CAP) await B.p.screenshot({ path: CAP + "/calcul-reprise.png" });
    await B.p.reload(); await dors(2500); ok(nb(e.series) === 1 && e.lab.levels[k[0]].r === 1 && e.progress.coins + e.pieces === 7, "rechargement : toujours une fois");
  },
  calculperdu: async function (B, ok) {
    await B.connecte("Lina", true); await B.serie(async function () { B.srv.perdre = 1; }); await dors(1200);
    ok(nb(B.srv.eleves.Lina.series) === 1, "la série est arrivée mais la réponse s’est perdue"); await B.ferme(); await B.ouvre(); await B.connecte("Lina", true); await dors(1200);
    var e = B.srv.eleves.Lina, l = e.lab.levels[Object.keys(e.lab.levels)[0]];
    ok(l.r === 1 && e.progress.coins + e.pieces === 7 && !(await garde(B.p)).length, "réouverture : ni série ni pièce en double");
  },
  calculretour: async function (B, ok) {
    await B.connecte("Lina", true); await B.serie(function () { return B.reseau("coupe"); }); await dors(1200); await B.reseau("ok");
    ok(await B.attend(function () { return nb(B.srv.eleves.Lina.series) === 1; }, 4000), "le réseau revient sans fermer : la série part toute seule");
    ok(await B.attend(function () { return B.p.evaluate(function () { return /L’œuf éclot|Série terminée/.test(document.body.innerText); }); }), "l’élève voit son résultat"); await dors(500);
    ok(B.srv.eleves.Lina.lab.levels[Object.keys(B.srv.eleves.Lina.lab.levels)[0]].r === 1 && !(await garde(B.p)).length, "une seule série, copie effacée");
  },
  deuxonglets: async function (B, ok) {
    await B.connecte("Lina"); await B.reseau("coupe"); await B.travail("hl"); await dors(1500); await B.ferme(); await B.ouvre(); await B.reseau("ok");
    var q = await B.ctx.newPage(); B.suit(q); var un = B.p; await Promise.all([B.connecte("Lina"), (async function () {
      await q.goto(B.base + "eleve.html?code=demo&nom=Lina"); await q.fill("#code", "demo"); await q.fill("#nickname", "Lina"); await q.fill("#pin", "0000"); await q.click("#submit"); await q.waitForFunction(function () { return window.__z && __z.etat().sid; }); })()]);
    await dors(1500); ok(B.recu("Lina") === "hl" && !B.erreurs.length, "deux connexions en même temps : le travail arrive une fois, sans erreur"); ok(!(await garde(un)).length, "copie effacée");
  },
  clair: async function (B, ok) {
    await B.connecte("Lina"); await B.reseau("coupe"); await B.travail("SENTINELLE-7391"); await dors(1500);
    var x = await B.p.evaluate(function () { return new Promise(function (oui) { var r = indexedDB.open("zoo-garde", 1); r.onsuccess = function () { var t = r.result.transaction(["cles", "gardes"]), k = t.objectStore("cles").get("k"), g = t.objectStore("gardes").getAll(); t.oncomplete = function () { crypto.subtle.exportKey("raw", k.result).then(function () { return "exportée"; }, function () { return "refusée"; }).then(function (e) { oui({ e: e, ext: k.result.extractable, champs: Object.keys(g.result[0]).sort().join(), id: g.result[0].id }); }); }; }; }); });
    ok(x.ext === false && x.e === "refusée", "la clé ne peut pas être exportée"); ok(x.champs === "d,id,iv,t" && x.id.indexOf("11111111") < 0, "copie = empreinte, date, données chiffrées ; pas d’identifiant d’élève lisible");
    var jeton = await B.p.evaluate(function () { return sessionStorage.getItem("zoo_student_token"); }), ls = await B.p.evaluate(function () { return JSON.stringify(localStorage); });
    ok(ls.indexOf("SENTINELLE") < 0 && ls.indexOf(jeton) < 0, "localStorage : ni travail, ni jeton");
    await B.p.evaluate(function () { return new Promise(function (oui) { localStorage.setItem("temoin", "TEMOIN-LS-55"); var r = indexedDB.open("temoin", 1); r.onupgradeneeded = function () { r.result.createObjectStore("a"); }; r.onsuccess = function () { var t = r.result.transaction("a", "readwrite"); t.objectStore("a").put("TEMOIN-IDB-55", 1); t.oncomplete = oui; }; }); }).catch(function () {});
    await dors(1500); await B.ferme();
    function vu(m) { return B.disque().filter(function (f) { return !/Session Storage/.test(f[0]) && (f[1].includes(Buffer.from(m, "utf8")) || f[1].includes(Buffer.from(m, "utf16le"))); }).map(function (f) { return f[0]; }); }
    ok(vu("TEMOIN-LS-55").length > 0 && vu("TEMOIN-IDB-55").length > 0, "témoin : la recherche sur le disque trouve bien un texte en clair");
    ok(!vu("SENTINELLE-7391").length, "sur le disque, application fermée : le travail n’apparaît nulle part en clair " + vu("SENTINELLE-7391").join());
  },
  maison: async function (B, ok) {
    await B.connecte("Lina"); await B.reseau("coupe"); await B.travail("en-classe"); await dors(1500); await B.ferme();
    B.srv.mode = "home"; await B.ouvre(); await B.reseau("ok"); await B.connecte("Lina");
    ok(B.recu("Lina") === "" && !B.srv.eleves.Lina.practice && (await garde(B.p)).length === 1, "ouverte à la maison : le travail de classe attend, il ne va pas dans l’entraînement"); await B.ferme();
    B.srv.mode = "class"; await B.ouvre(); await B.connecte("Lina"); ok(B.recu("Lina") === "en-classe", "de retour en classe : il est rendu"); await B.ferme();
    B.srv.mode = "home"; await B.ouvre(); await B.connecte("Lina"); await B.reseau("coupe"); await B.travail("a-la-maison"); await dors(1500);
    ok(!(await garde(B.p)).length, "à la maison : rien n’est gardé (limite voulue)"); await B.ferme();
    B.srv.mode = "class"; await B.ouvre(); await B.reseau("ok"); await B.connecte("Tom", true); await B.serie(function () { return B.reseau("coupe"); }); await dors(1200); await B.ferme();
    B.srv.mode = "home"; await B.ouvre(); await B.reseau("ok"); await B.connecte("Tom", true); await dors(500); ok(!nb(B.srv.eleves.Tom.series), "série de classe : à la maison elle attend"); await B.ferme();
    B.srv.mode = "class"; await B.ouvre(); await B.connecte("Tom", true); await dors(500); ok(nb(B.srv.eleves.Tom.lab.levels) === 1, "de retour en classe : elle est comptée");
  },
  expire: async function (B, ok) {
    await B.connecte("Lina"); await B.reseau("coupe"); await B.travail("hl"); await dors(1500); await B.ferme(); await B.ouvre(); await B.reseau("ok");
    await B.ctx.addInitScript(function () { var n = Date.now; Date.now = function () { return n() + 8 * 86400000; }; }); await B.connecte("Tom");
    ok(!(await garde(B.p)).length && B.recu("Lina") === "" && B.recu("Tom") === "", "8 jours après : la copie est effacée, même si c’est un autre élève qui ouvre le Zoo");
  }
};
P.sansgarde = async function (B, ok) {
  await B.connecte("Lina"); await B.reseau("coupe"); await B.travail("a"); await dors(1500); await B.reseau("ok");
  ok(await B.attend(function () { return B.recu("Lina") === "a"; }), "appareil sans WebCrypto : l’envoi reprend comme avant au retour du réseau");
  await B.p.goto(B.base + "labo-calcul.html"); await B.p.waitForSelector("#view .go-next"); await B.serie(function () { return B.reseau("coupe"); }); await dors(1000); await B.reseau("ok");
  ok(await B.attend(function () { return nb(B.srv.eleves.Lina.series) === 1; }), "et la série de calcul aussi"); ok(!B.erreurs.length, "aucune erreur");
};
var OPT = { sansgarde: { init: function () { Object.defineProperty(window.crypto, "subtle", { get: function () { return undefined; } }); } }, calcul: { taille: { width: 375, height: 667 } }, lecture: { taille: { width: 375, height: 667 } } };
(async function () {
  var noms = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(P), file = noms.slice(), n = 0;
  async function ligne() {
    for (var nom; (nom = file.shift());) {
      var B = await H.banc(OPT[nom]), out = [];
      var ok = function (c, t) { n++; if (!c) bad++; out.push((c ? "OK    " : "ÉCHEC ") + t); };
      try { await B.ouvre(); await P[nom](B, ok); ok(!B.erreurs.length, "aucune erreur de page " + B.erreurs.join(" | ")); } catch (e) { bad++; out.push("ÉCHEC exception " + String(e && e.stack || e).slice(0, 500)); }
      await B.fin(); console.log("— " + nom + "\n" + out.join("\n"));
    }
  }
  await Promise.all([1, 2, 3, 4].map(ligne));
  console.log(bad ? "\n" + bad + " échec(s) sur " + n : "\nTout est bon (" + n + " contrôles)"); process.exit(bad ? 1 : 0);
})();
