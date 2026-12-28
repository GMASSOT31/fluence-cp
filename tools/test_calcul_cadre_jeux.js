/* Zoo de Calcul, « Jouer » / « Boutique » ouverts dans le cadre (audit du 28/12/2026, A02) : un seul enregistreur à la fois.
   Le cadre et la page partagent ICI le même faux serveur (progression, version, cadeaux), comme dans la vraie vie ; élèves fictifs, rien ne sort.
   Usage (depuis la racine) : python3 tools/build_test_pages.py && node tools/test_calcul_cadre_jeux.js   (SITE=dossier : essayer une autre version) */
var path = require("path"), cp = require("child_process"), pw = require("playwright");
var SITE = process.env.SITE || path.join(__dirname, "test-site"), PORT = 8797, BASE = "http://127.0.0.1:" + PORT + "/", bad = 0, MIN = 60000;
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function ok(c, t) { if (!c) bad++; console.log((c ? "OK    " : "ÉCHEC ") + t); }

/* posé avant chaque page : relevé de session toutes les 1,5 s au lieu de 30 s ; dans le cadre, les fonctions de la progression passent par le serveur de la page */
function harness() {
  window.speechSynthesis = undefined;
  var si = window.setInterval; window.setInterval = function (f, ms) { return si.call(window, f, ms === 30000 ? 1500 : ms); };
  var embed = window.parent !== window, real;
  var SHARED = ["student_get_progress_v2", "student_save_progress_v2", "student_claim_coins", "student_claim_credits", "student_session_profile"];
  Object.defineProperty(window, "supabase", { configurable: true, get: function () { return real; }, set: function (v) {
    if (!v || !v.createClient) { real = v; return; }
    var make = v.createClient;
    real = { createClient: function () {
      var c = make.apply(v, arguments), rpc = c.rpc, top = window.parent;
      c.rpc = function (name, a) {
        var lab = top.__lab, target = embed && SHARED.indexOf(name) >= 0 ? function () { return top.__client.rpc(name, a); } : function () { return rpc.call(c, name, a); };
        var save = name === "student_save_progress_v2", lent = save && !embed && window.__lent || save && embed && window.__lentCadre || 0;
        return new Promise(function (r) { setTimeout(r, lent); }).then(target).then(function (r) {
          if (save) {
            top.__journal = (top.__journal || []).concat([{ de: embed ? "cadre" : "page", cadreOuvert: !!top.document.getElementById("zoo-frame"), refus: r.error ? String(r.error.message) : "" }]);
            if (!r.error && embed) { lab.realWallet = { coins: a.p_progress.coins, credits: a.p_progress.credits }; }
            if (!r.error && top.__garde) top.__garde(JSON.stringify(lab.doc));
          }
          return r;
        });
      };
      if (!embed && !window.__client) window.__client = { rpc: function (n, a) { return rpc.call(c, n, a); } };
      return c;
    } };
  } });
}
async function ouvre(b) {
  var ctx = await b.newContext({ viewport: { width: 1200, height: 800 }, reducedMotion: "reduce" });
  await ctx.route("**/*", function (r) { return r.request().url().indexOf(BASE) === 0 ? r.continue() : r.abort(); });
  var p = await ctx.newPage(); p.errs = []; p.docs = [];
  p.on("pageerror", function (e) { p.errs.push(e.message); }); p.on("dialog", function (d) { d.dismiss(); });
  await p.exposeFunction("__garde", function (j) { p.docs.push(JSON.parse(j)); });
  await p.addInitScript(harness);
  await p.goto(BASE + "labo-calcul-test.html?tk=jetonCadre"); await sleep(1500);
  await p.evaluate(function () { var o = Date.now.bind(Date); window.__off = 0; window.ZooSession.now = function () { return o() + window.__off; }; });
  return p;
}
var temps = function (p, min) { return p.evaluate(function (m) { window.__off = m * 60000; document.dispatchEvent(new Event("pointerdown")); }, min); };
var etat = function (p) { return p.evaluate(function () { return { j: window.__journal || [], v: __lab.version, doc: __lab.doc, wallet: __lab.realWallet, pending: __lab.pending, cadre: !!document.getElementById("zoo-frame") }; }); };
var cadre = function (p) { return p.frames().filter(function (f) { return /integre=1/.test(f.url()); })[0]; };
async function ouvrir(p, v) {
  await p.evaluate(function (x) { document.querySelector('[data-go="' + x + '"]').click(); }, v);
  for (var i = 0; i < 60; i++) { var f = cadre(p); if (f && await f.evaluate(function () { return !!window.__t && document.body.classList.contains("mode-student"); }).catch(function () { return false; })) break; await sleep(150); }
  await sleep(1200); return cadre(p);
}
var gagne = function (f, id) { return f.evaluate(function (k) { var d = __t.getData(), s = Object.keys(d.hi)[0] || "s1"; d.results.push({ id: k, sid: "s1", sound: "voy", k: "s", mclm: 41, ts: 5, src: "train" }); __t.save(); return s; }, id); };
var combien = function (doc, id) { return ((doc && doc.results) || []).filter(function (r) { return r.id === id; }).length; };
var bloque = async function (p) { var f = cadre(p); return !!f && await f.evaluate(function () { return !!document.getElementById("sync-warning"); }); };
var sortir = function (p) { return p.evaluate(function () { document.querySelector(".next-bar .go-next").click(); }); };
var refus = function (s) { return s.j.filter(function (x) { return x.refus; }).length; };

(async function () {
  var srv = cp.spawn("python3", ["-m", "http.server", String(PORT), "--bind", "127.0.0.1", "--directory", SITE], { stdio: "ignore" });
  await sleep(700);
  var b = await pw.chromium.launch();
  try {
    var p, f, s;
    for (var v of ["jeux", "boutique"]) {
      p = await ouvre(b); f = await ouvrir(p, v);
      ok(!!f, v + " : le cadre est ouvert sur la progression de la page");
      await temps(p, 4); await sleep(4000); s = await etat(p);
      ok(s.cadre && !s.j.some(function (x) { return x.de === "page" && x.cadreOuvert; }), v + " : 4 minutes de jeu, la page n’enregistre rien pendant que le cadre est ouvert");
      await gagne(f, "jeu1"); await sleep(1800); s = await etat(p);
      ok(!(await bloque(p)) && !refus(s), v + " : ce que l’élève gagne ensuite est enregistré, sans « Progression modifiée ailleurs »");
      ok(combien(s.doc, "jeu1") === 1, v + " : gagné une seule fois");
      await p.evaluate(function () { __lab.pending = 10; });
      await sleep(10500); await p.evaluate(function () { window.dispatchEvent(new Event("focus")); }); await sleep(800);
      s = await etat(p);
      ok(s.pending === 10, v + " : un cadeau du maître arrivé pendant le jeu attend la sortie");
      var avant = s.wallet.coins;
      await gagne(f, "jeu2"); await sleep(1500);
      ok(!(await bloque(p)), v + " : toujours pas d’écran bloquant après le retour sur la page");
      await gagne(f, "jeu3"); await sortir(p); await sleep(1500);   /* sortie tout de suite, avant l’envoi différé du cadre */
      s = await etat(p);
      ok(!s.cadre, v + " : « Mon étape suivante » ferme le cadre");
      ok(["jeu1", "jeu2", "jeu3"].every(function (k) { return combien(s.doc, k) === 1; }), v + " : sortie immédiate, rien de perdu ni en double");
      ok(s.pending === 0 && s.wallet.coins === avant + 10, v + " : le cadeau est versé une fois à la sortie");
      await temps(p, 9); await sleep(3500); s = await etat(p);
      var r = await p.evaluate(function () { return ZooSession.record(); });
      ok(s.j.some(function (x) { return x.de === "page" && !x.cadreOuvert && !x.refus; }) && s.doc.sess && s.doc.sess.l === r.l, v + " : après la sortie, la page reprend ses enregistrements (relevé de session à jour)");
      ok(["jeu1", "jeu2", "jeu3"].every(function (k) { return combien(s.doc, k) === 1; }) && !p.errs.length, v + " : la reprise garde tout, aucune erreur de page");
      await p.context().close();
    }

    /* hors jeu : la sauvegarde légitime continue, et le cadre ouvert pendant un envoi attend sa fin */
    p = await ouvre(b); await temps(p, 4); await sleep(2500); s = await etat(p);
    ok(s.j.length === 1 && s.j[0].de === "page" && !s.j[0].refus && s.doc.sess, "hors jeu : le relevé part comme avant");
    await p.evaluate(function () { window.__lent = 1200; }); await temps(p, 8); await sleep(1600);
    f = await ouvrir(p, "jeux"); await gagne(f, "jeu4"); await sleep(1800); s = await etat(p);
    ok(!(await bloque(p)) && !refus(s) && combien(s.doc, "jeu4") === 1, "envoi en cours au moment d’ouvrir « Jouer » : le cadre attend, aucun conflit");
    /* un VRAI autre appareil est toujours signalé */
    await p.evaluate(function () { __lab.version++; }); await gagne(f, "jeu5"); await sleep(1800);
    ok(await bloque(p), "progression réellement modifiée sur un autre appareil : l’avertissement reste affiché");
    await sortir(p); await sleep(600);
    ok(!(await etat(p)).cadre, "cadre en conflit : on peut toujours sortir");
    await p.context().close();

    /* sortie sans réseau : jamais coincé */
    p = await ouvre(b); f = await ouvrir(p, "jeux"); await f.evaluate(function () { window.__lentCadre = 60000; }); await gagne(f, "x"); await sortir(p); await sleep(2800);
    ok(!(await etat(p)).cadre, "le cadre ne répond pas : la sortie se fait quand même en moins de 3 s");
    await p.context().close();

    /* fins de session, cadre ouvert */
    for (var fin of ["logout", "pause"]) {
      p = await ouvre(b); f = await ouvrir(p, "jeux"); await temps(p, 4); await gagne(f, "fin1");
      if (fin === "logout") await p.evaluate(function () { document.getElementById("btn-logout").click(); });
      else await p.evaluate(function () { window.__off = 9.5 * 60000; ZooSession.check(); });
      for (var t = 0; t < 40 && !/eleve\.html/.test(p.url()); t++) await sleep(200);
      var d = p.docs[p.docs.length - 1];
      ok(/eleve\.html/.test(p.url()), fin + " pendant le jeu : retour à la connexion");
      ok(combien(d, "fin1") === 1 && d.sess && d.sess.e === 1, fin + " pendant le jeu : le dernier gain et la fin de session sont enregistrés");
      await p.context().close();
    }
  } catch (e) { bad++; console.log("ÉCHEC (exception) " + (e && e.stack || e)); }
  finally { await b.close(); srv.kill(); }
  console.log(bad ? "=== " + bad + " ÉCHEC(S) ===" : "=== TOUT PASSE ==="); process.exit(bad ? 1 : 0);
})();
