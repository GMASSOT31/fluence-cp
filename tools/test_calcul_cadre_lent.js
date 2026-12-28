/* Zoo de Calcul et cadre des jeux, RÉSEAU LENT (audit A02, suite) : une réponse tardive ne crée jamais un faux « Progression modifiée ailleurs » et ne perd pas de gain.
   Page et cadre partagent le même faux serveur ; élèves fictifs, rien ne sort.
   ENVOI=session|cadeau|tables|positionnement : un seul envoi (lots normal, lent, coupe, tard).
   Usage (depuis la racine) : python3 tools/build_test_pages.py && node tools/test_calcul_cadre_lent.js [lot…]   (SITE=dossier : essayer une autre version) */
var path = require("path"), cp = require("child_process"), pw = require("playwright");
var SITE = process.env.SITE || path.join(__dirname, "test-site"), PORT = Number(process.env.PORT) || 8811, BASE = "http://127.0.0.1:" + PORT + "/", bad = 0;
var MODULE = require("fs").existsSync(path.join(SITE, "calcul/faits-jeu.js"));   /* faits numériques (PR #635) présents dans la version essayée ? */
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function ok(c, t) { if (!c) bad++; console.log((c ? "OK    " : "ÉCHEC ") + t); }

/* __regle = [{ de, nom, fois, avant, apres, coupe, refus }] : pour les `fois` prochains appels de `nom` venant de `de` (page | cadre) :
   avant = la demande arrive au serveur après ce délai ; apres = la réponse revient après ce délai ;
   porte = la demande n’arrive au serveur qu’à __porte() (aussi tard qu’on veut) ; perdu = elle n’y arrive jamais ;
   coupe = la page reçoit « Failed to fetch » après ce délai, alors que la demande arrive quand même au serveur (après « avant ») ; refus = refus net du serveur */
function harness() {
  window.speechSynthesis = undefined;
  var si = window.setInterval; window.setInterval = function (f, ms) { if (ms === 30000 && !window.__tic) window.__tic = f; return si.call(window, f, ms); };   /* __tic : le relevé de session des 30 s, tout de suite */
  var embed = window.parent !== window, real, top = window.parent, qui = embed ? "cadre" : "page";
  var SHARED = ["student_get_progress_v2", "student_save_progress_v2", "student_claim_coins", "student_claim_credits", "student_claim_vouchers", "student_claim_level", "student_submit_score", "student_session_profile"];
  if (!embed) { window.__regle = window.__regles || []; window.__journal = []; window.__fantomes = []; window.__portes = []; window.__porte = function () { window.__portes.splice(0).forEach(function (f) { f(); }); }; window.__vol = 0; window.__volOuvert = 0; }
  function dors(ms) { return new Promise(function (r) { top.setTimeout(r, ms || 0); }); }
  Object.defineProperty(window, "supabase", { configurable: true, get: function () { return real; }, set: function (v) {
    if (!v || !v.createClient) { real = v; return; }
    var make = v.createClient;
    real = { createClient: function () {
      var c = make.apply(v, arguments), rpc = c.rpc;
      if (!embed && !window.__client) window.__client = { rpc: function (n, a) {
        if (n === "student_claim_vouchers" || n === "student_claim_level") return Promise.resolve({ data: { claimed: 0, version: __lab.version }, error: null });
        if (n === "student_submit_score") {   /* règle du serveur : version contrôlée, record battu = 3 pièces */
          if (a.p_version !== __lab.version) return Promise.resolve({ data: null, error: { code: "P0001", message: "SYNC_CONFLICT" } });
          __lab.realWallet.coins += 3; __lab.version++; __lab.scores = (__lab.scores || 0) + 1; __lab.doc.hi = __lab.doc.hi || {}; __lab.doc.hi[a.p_game] = { best: a.p_value, last: a.p_value, n: 1 };
          return Promise.resolve({ data: { record: true, first: false, prev: 1, absolute: false, gain: 3, coins: __lab.realWallet.coins, entry: __lab.doc.hi[a.p_game], version: __lab.version, prevAbs: null }, error: null });
        }
        return rpc.call(c, n, a);
      } };
      c.rpc = function (name, a) {
        var ecrit = /^student_(save_progress_v2|claim_coins|claim_credits|submit_score)$/.test(name), regle = null;
        a = a && JSON.parse(JSON.stringify(a));
        top.__regle.some(function (r) { if (r.fois > 0 && r.de === qui && r.nom === name) { r.fois--; regle = r; return true; } return false; }); regle = regle || {};
        var vrai = function () {
          if (regle.refus) return Promise.resolve({ data: null, error: { code: "P0001", message: regle.refus } });
          return (embed && SHARED.indexOf(name) >= 0 ? top.__client.rpc(name, a) : Promise.resolve(rpc.call(c, name, a))).then(function (r) {
            if (ecrit) {
              top.__journal.push({ de: qui, nom: name, v: a.p_version, cadreOuvert: !!top.document.getElementById("zoo-frame"), refus: r.error ? String(r.error.message) : "" });
              if (!r.error && top.__garde) top.__garde(JSON.stringify(top.__lab.doc));
              if (!r.error && embed && name === "student_save_progress_v2") top.__lab.realWallet = { coins: a.p_progress.coins, credits: a.p_progress.credits };
            }
            return r;
          });
        };
        if (ecrit && !embed) window.__vol++;
        var arrive = regle.perdu ? new Promise(function () {}) : (regle.porte ? new Promise(function (r) { top.__portes.push(r); }) : dors(regle.avant)).then(vrai), rep = arrive.then(function (r) { return regle.apres ? dors(regle.apres).then(function () { return r; }) : r; });
        if (regle.porte) arrive.then(function (r) { top.__fantomes.push(r.error ? r.error.message : "ACCEPTÉ"); });
        arrive.then(function () { if (ecrit && !embed) window.__vol--; });
        return regle.coupe !== undefined ? dors(regle.coupe).then(function () { return { data: null, error: regle.erreur || { code: "", message: "TypeError: Failed to fetch" } }; }) : rep;
      };
      return c;
    } };
  } });
  /* témoin : le cadre a-t-il existé alors qu’un envoi de la page pouvait encore arriver au serveur ? */
  if (!embed) setInterval(function () { if (window.__vol > 0 && document.getElementById("zoo-frame")) window.__volOuvert++; }, 40);
}
async function ouvre(b, url, seed) {
  var ctx = await b.newContext({ viewport: { width: 1200, height: 800 }, reducedMotion: "reduce" });
  await ctx.route("**/*", function (r) { return r.request().url().indexOf(BASE) === 0 ? r.continue() : r.abort(); });
  var p = await ctx.newPage(); p.errs = [];
  p.on("pageerror", function (e) { p.errs.push(e.message); }); p.on("dialog", function (d) { d.dismiss(); });
  if (seed) await p.addInitScript(seed);
  await p.addInitScript(harness);
  await p.goto(BASE + (url || "labo-calcul-test.html?tk=jetonLent")); await sleep(1500);
  return p;
}
var regle = function (p, r) { return p.evaluate(function (x) { window.__regle.push(x); }, r); };
var etat = function (p) { return p.evaluate(function () { return { j: window.__journal, vol: window.__vol, volOuvert: window.__volOuvert, v: __lab.version, doc: JSON.parse(JSON.stringify(__lab.doc)), wallet: Object.assign({}, __lab.realWallet), pending: __lab.pending, scores: __lab.scores || 0,
  cadre: !!document.getElementById("zoo-frame"), carte: (document.querySelector(".frame-wait") || {}).innerText || "", alerte: !!document.getElementById("sync-warning"), home: !!document.querySelector(".home-hero") }; }); };
var cadre = async function (p) { var h = await p.$("#zoo-frame"); return h && h.contentFrame(); };   /* celui de l’écran, pas un cadre quitté qui finit d’envoyer */
var toucher = function (p, v) { return p.evaluate(function (x) { document.querySelector('[data-go="' + x + '"]').click(); }, v); };
async function pret(p, ms) {
  for (var t = 0; t < (ms || 9000); t += 150) { var f = await cadre(p); if (f && await f.evaluate(function () { return !!window.__t && document.body.classList.contains("mode-student"); }).catch(function () { return false; })) { await sleep(1000); return f; } await sleep(150); }
  return null;
}
var gagne = function (f, id) { return f.evaluate(function (k) { __t.getData().results.push({ id: k, sid: "s1", sound: "voy", k: "s", mclm: 41, ts: 5, src: "train" }); __t.save(); }, id); };
var combien = function (doc, id) { return ((doc && doc.results) || []).filter(function (r) { return r.id === id; }).length; };
var bloque = async function (p) { var f = await cadre(p); return !!f && await f.evaluate(function () { return !!document.getElementById("sync-warning"); }).catch(function () { return false; }); };
var sortir = function (p) { return p.evaluate(function () { document.querySelector(".next-bar .go-next").click(); }); };
var focus = function (p) { return p.evaluate(function () { window.dispatchEvent(new Event("focus")); }); };
/* les quatre envois de la page : comment les faire partir (comme l’élève), l’appel retardé, et ce que le serveur doit garder à la fin */
var SAVE = "student_save_progress_v2", ENVOIS = {
  session: { nom: SAVE, part: function (p) { return p.evaluate(function () { var o = Date.now.bind(Date); window.ZooSession.now = function () { return o() + 4 * 60000; }; document.dispatchEvent(new Event("pointerdown")); window.__tic(); }); },
    vu: function (s) { return !!s.doc.sess; } },
  cadeau: { nom: "student_claim_coins", part: async function (p) { await sleep(9500); await p.evaluate(function () { __lab.pending = 10; window.dispatchEvent(new Event("focus")); }); }, vu: function (s) { return s.pending === 0; }, gain: 10 },
  tables: { nom: SAVE, url: "labo-calcul-test.html?tk=jetonLent&ce1=1", avant: true, seed: function () { localStorage.setItem("zoo_mult_file_s1", JSON.stringify([{ id: "lent-1", a: [{ a: 2, b: 3, ok: 1 }], d: Math.floor(Date.now() / 86400000), c: 0, gd: 0, sc: 0 }])); },
    vu: function (s) { return !!s.doc.mult && s.doc.mult.c === 1; } },
  positionnement: { nom: SAVE, url: "labo-calcul-test.html?tk=jetonLent&simple=nombres", part: async function (p) { await p.click(".place-go, .home-hero .go-next"); await sleep(500); await p.click(".place-dk"); await sleep(900); await p.click(".exo-quit"); },
    vu: function (s) { return !!(s.doc.place && s.doc.place.nombres); } }
};
/* ouvre la page et fait partir l’envoi avec la règle donnée ; renvoie la page, l’envoi étant en route */
async function enRoute(b, nom, r) {
  var E = ENVOIS[nom], R = Object.assign({ de: "page", nom: E.nom, fois: 1 }, r), p;
  if (E.avant) p = await ouvre(b, E.url, "(" + E.seed + ")(); window.__regles = " + JSON.stringify([R]) + ";");
  else { p = await ouvre(b, E.url); await regle(p, R); await E.part(p); await sleep(150); }
  return p;
}
async function suite(p, f, nom, E, w0) {   /* deux sauvegardes du cadre après l’ouverture : aucune ne doit être refusée, rien de perdu ni doublé */
  var s0 = await etat(p);   /* avant les sauvegardes du cadre : le relevé de session y devient celui du cadre (aucun toucher dans le cadre pendant l’essai) */
  await gagne(f, "g1"); await sleep(1500); await gagne(f, "g2"); await sleep(1500);
  var s = await etat(p), n = s.j.filter(function (x) { return x.de === "cadre" && x.refus; }).length;
  ok(!(await bloque(p)) && n === 0, nom + " : aucun faux « Progression modifiée ailleurs »");
  ok(combien(s.doc, "g1") === 1 && combien(s.doc, "g2") === 1, nom + " : les gains du cadre sont enregistrés, une fois chacun");
  ok(E.vu(E.nom === SAVE ? s0 : s) && s.wallet.coins === w0.coins + (E.gain || 0) && s.wallet.credits === w0.credits, nom + " : l’envoi de la page est bien arrivé, une seule fois");
}

var LOTS = {
  /* 1. réponse normale : ouverture sans carte */
  normal: async function (b) {
    for (var nom in ENVOIS) {
      if (process.env.ENVOI && process.env.ENVOI !== nom) continue;
      var p = await enRoute(b, nom, { avant: 300 }), t0 = Date.now(), w0 = (await etat(p)).wallet; if (ENVOIS[nom].gain && (await etat(p)).pending === 0) w0.coins -= ENVOIS[nom].gain;
      await toucher(p, "jeux"); var f = await pret(p);
      ok(!!f && Date.now() - t0 < 6500 && !(await etat(p)).carte, nom + ", réponse normale : le cadre s’ouvre, sans carte d’attente");
      if (f) await suite(p, f, nom + ", réponse normale", ENVOIS[nom], w0);
      ok(!p.errs.length, nom + ", réponse normale : aucune erreur " + p.errs.join()); await p.context().close();
    }
  },
  /* 2. réponse de plus de 8 s : carte, jamais de cadre pendant l’envoi, ouverture toute seule */
  lent: async function (b) {
    for (var nom in ENVOIS) {
      if (process.env.ENVOI && process.env.ENVOI !== nom) continue;
      var p = await enRoute(b, nom, { avant: 11500 }), w0 = (await etat(p)).wallet; await toucher(p, "jeux"); await sleep(9300);
      var s = await etat(p);
      ok(!s.cadre && s.vol > 0, nom + ", plus de 8 s sans réponse : le cadre reste fermé");
      ok(/s’enregistre encore/.test(s.carte) && /Réessayer/.test(s.carte), nom + " : carte d’attente avec « Réessayer »");
      if (s.carte) { await p.click(".frame-wait button"); await sleep(200); ok(/Pas encore/.test((await etat(p)).carte) && !(await etat(p)).cadre, nom + " : « Réessayer » pendant l’envoi ne l’ouvre pas et ne renvoie rien"); }
      var f = await pret(p, 12000); s = await etat(p);
      ok(!!f && !s.carte && s.volOuvert === 0, nom + " : réponse arrivée, le cadre s’ouvre tout seul ; il n’a jamais coexisté avec l’envoi");
      if (f) await suite(p, f, nom + ", réponse lente", ENVOIS[nom], w0);
      ok(!p.errs.length, nom + " : aucune erreur " + p.errs.join()); await p.context().close();
    }
  },
  /* 3. le serveur refuse (il a répondu) : pas de doute, le cadre s’ouvre */
  refus: async function (b) {
    var p = await enRoute(b, "session", { avant: 1500, refus: "Progression invalide" }); await toucher(p, "boutique");
    var f = await pret(p); ok(!!f && !(await etat(p)).carte, "refus net du serveur : la boutique s’ouvre, sans attendre");
    await gagne(f, "r1"); await sleep(1500); ok(!(await bloque(p)) && combien((await etat(p)).doc, "r1") === 1, "refus net : la boutique enregistre normalement"); await p.context().close();
  },
  /* 4. réseau coupé alors que l’envoi arrive QUAND MÊME, plus tard, au serveur */
  coupe: async function (b) {
    for (var nom in ENVOIS) {
      if (process.env.ENVOI && process.env.ENVOI !== nom) continue;
      var p = await enRoute(b, nom, { coupe: 1200, avant: 7500 }), w0 = (await etat(p)).wallet; await toucher(p, "jeux");
      var f = await pret(p, 15000); await sleep(4500); ok(!!f, nom + ", réseau coupé puis revenu : le cadre finit par s’ouvrir");
      if (f) await suite(p, f, nom + ", envoi fantôme", ENVOIS[nom], w0);
      await p.context().close();
    }
  },
  /* 4 bis. l’envoi arrive au serveur PLUS D’UNE MINUTE après la coupure (horloge avancée) : le temps ne prouve rien, seul le serveur lève le doute */
  tard: async function (b) {
    var avance = function (p) { return p.evaluate(function () { var o = Date.now.bind(Date); Date.now = function () { return o() + 65000; }; }); };
    var fantome = function (p) { return p.evaluate(function () { window.__porte(); return new Promise(function (r) { setTimeout(function () { r(window.__fantomes.join()); }, 300); }); }); };
    for (var nom of ["session", "positionnement"]) {
      if (process.env.ENVOI && process.env.ENVOI !== nom) continue;
      /* réseau de la page coupé longtemps : lectures et écritures échouent toutes */
      var p = await enRoute(b, nom, { coupe: 900, porte: true }), f, s, w0 = (await etat(p)).wallet;
      await sleep(200); for (var n of ["student_get_progress_v2", SAVE, "student_claim_coins"]) await regle(p, { de: "page", nom: n, fois: 9999, coupe: 100, perdu: true });
      await toucher(p, "jeux"); await sleep(4800); await avance(p); await sleep(2500); s = await etat(p);
      ok(!s.cadre, nom + ", réseau coupé depuis plus de 60 s : le cadre reste fermé, rien ne prouve que l’envoi est perdu");
      ok(/Le réseau ne répond pas/.test(s.carte) && /Je ne sais pas encore si tout est enregistré/.test(s.carte) && !/rien n’est perdu|est gardé/.test(s.carte), nom + " : la carte le dit, sans rien promettre");
      if (s.carte) await p.click(".frame-wait button"); await sleep(1500); ok(/Toujours pas de réponse|Je réessaie/.test((await etat(p)).carte) && !(await etat(p)).cadre, nom + " : « Réessayer » sans réseau n’ouvre rien");
      await sortir(p); await sleep(700); s = await etat(p); ok((s.home || nom === "positionnement" && await p.locator(".home-hero, .home-next").count() > 0) && !s.cadre && !s.carte, nom + " : la mission reste accessible");
      await toucher(p, "boutique"); await sleep(4700); ok(!(await etat(p)).cadre && /réseau ne répond pas/.test((await etat(p)).carte), nom + " : « Boutique » ensuite, même réponse");
      /* le réseau revient */
      await p.evaluate(function () { window.__regle = []; }); f = await pret(p, 12000); ok(!!f, nom + ", réseau revenu : la boutique s’ouvre toute seule");
      if (f) { var r = await fantome(p); ok(/SYNC_CONFLICT/.test(r), nom + " : l’envoi arrivé après plus de 60 s est refusé par le serveur (" + r + ")"); await suite(p, f, nom + ", envoi de plus de 60 s", ENVOIS[nom], w0);
        await p.evaluate(function () { __lab.version++; }); await gagne(f, "vrai"); await sleep(1800); ok(await bloque(p), nom + " : ensuite, un vrai autre appareil est toujours signalé"); }
      await p.context().close();
    }
  },
  tardif: async function (b) {
    var avance = function (p) { return p.evaluate(function () { var o = Date.now.bind(Date); Date.now = function () { return o() + 65000; }; }); }, p, f, s, w0, n, r;
    var fantome = function (p) { return p.evaluate(function () { window.__porte(); return new Promise(function (r) { setTimeout(function () { r(window.__fantomes.join()); }, 300); }); }); };
    /* même coupure, mais seul le réseau de la page manque et l’envoi en retard arrive une fois le cadre ouvert par l’ancien délai */
    p = await enRoute(b, "session", { coupe: 900, porte: true }); await sleep(200); for (n of ["student_get_progress_v2", SAVE, "student_claim_coins"]) await regle(p, { de: "page", nom: n, fois: 9999, coupe: 100, perdu: true });
    await toucher(p, "jeux"); await sleep(4800); await avance(p); f = await pret(p, 5000); await fantome(p); if (f) { await gagne(f, "t1"); await sleep(1500); }
    ok(!f && !(await bloque(p)), "envoi exécuté après 60 s pendant la coupure : aucun cadre ouvert, donc aucun faux conflit"); s = await etat(p); ok(!!s.doc.sess, "il est bien arrivé");
    await p.evaluate(function () { window.__regle = []; }); f = f || await pret(p, 12000); await gagne(f, "t2"); await sleep(1500); ok(!(await bloque(p)) && combien((await etat(p)).doc, "t2") === 1, "réseau revenu : le cadre s’ouvre à la bonne version, gain enregistré une fois"); await p.context().close();
    /* cadeau : rien d’autre à renvoyer (pas de relevé de session) ; la barrière fait refuser l’ancienne demande, le cadeau n’est versé qu’une fois */
    p = await enRoute(b, "cadeau", { coupe: 900, porte: true }); await p.evaluate(function () { ZooSession.record = function () { return null; }; }); w0 = (await etat(p)).wallet; var d0 = JSON.stringify((await etat(p)).doc.results);
    await toucher(p, "jeux"); await sleep(4800); await avance(p); f = await pret(p, 12000); ok(!!f, "cadeau incertain, rien d’autre à renvoyer : le cadre s’ouvre");
    r = await fantome(p); ok(!/ACCEPTÉ/.test(r) || (await etat(p)).pending === 0, "cadeau : l’ancienne demande ne change plus rien (" + r + ")"); ok(JSON.stringify((await etat(p)).doc.results) === d0, "cadeau : la progression renvoyée par la barrière est intacte");
    await suite(p, f, "cadeau, demande de plus de 60 s", ENVOIS.cadeau, w0); await p.context().close();
    /* panne de passerelle : une erreur avec un numéro n’est pas une réponse de la base */
    p = await enRoute(b, "session", { coupe: 900, porte: true, erreur: { code: "504", message: "Gateway Timeout" } }); await toucher(p, "jeux"); f = await pret(p, 12000); r = await fantome(p); ok(/SYNC_CONFLICT/.test(r), "panne de passerelle : envoi traité comme incertain, puis refusé (" + r + ")"); await suite(p, f, "panne de passerelle", ENVOIS.session, (await etat(p)).wallet); await p.context().close();
    /* déconnexion pendant une coupure longue */
    p = await enRoute(b, "session", { coupe: 900, porte: true }); await sleep(200); for (n of ["student_get_progress_v2", SAVE]) await regle(p, { de: "page", nom: n, fois: 9999, perdu: true, avant: 0 });
    await toucher(p, "jeux"); await sleep(4800); await avance(p); var t0 = Date.now(); await p.evaluate(function () { document.getElementById("btn-logout").click(); });
    while (!/eleve\.html/.test(p.url()) && Date.now() - t0 < 9000) await sleep(100); ok(/eleve\.html/.test(p.url()) && Date.now() - t0 < 7500, "coupure longue : la déconnexion se fait quand même (" + (Date.now() - t0) + " ms)"); await p.context().close();
  },
  /* 5. jamais de réponse : la mission reste accessible ; après 20 s l’envoi repart et le cadre s’ouvre */
  muet: async function (b) {
    var p = await enRoute(b, "session", { avant: 600000 }); await toucher(p, "jeux"); await sleep(4600);
    ok(/s’enregistre encore/.test((await etat(p)).carte), "aucune réponse : carte d’attente"); await sortir(p); await sleep(600);
    var s = await etat(p); ok(s.home && !s.cadre && !s.carte, "retour à la mission : l’accueil est utilisable, plus de carte"); await sleep(1500); ok(!(await etat(p)).cadre, "rien ne s’ouvre dans le dos de l’élève");
    await toucher(p, "jeux"); await sleep(400); await toucher(p, "boutique"); await sleep(400); await toucher(p, "jeux"); await sleep(4700); ok(await p.locator(".fj-wait").count() === 1, "plusieurs touchers : une seule carte d’attente"); var f = await pret(p, 26000);
    ok(!!f && /vue=jeux/.test(f.url()) && await p.locator("#zoo-frame").count() === 1, "toujours aucune réponse après 20 s : l’envoi repart, un seul cadre s’ouvre (dernier choix)");
    ok(!!(await etat(p)).doc.sess, "le relevé de session est arrivé");
    await gagne(f, "m1"); await sleep(1500); s = await etat(p); ok(!(await bloque(p)) && combien(s.doc, "m1") === 1, "aucun faux conflit, gain enregistré"); await p.context().close();
  },
  /* 6. sortie du jeu alors que le dernier gain n’est pas encore arrivé */
  sortie: async function (b) {
    var p, f, s, t0;
    /* 6 a. sauvegarde du cadre lente (9 s) ; pendant ce temps la page a des cadeaux et une session à écrire */
    p = await ouvre(b); await toucher(p, "jeux"); f = await pret(p); await regle(p, { de: "cadre", nom: SAVE, fois: 1, avant: 9000 }); await gagne(f, "s1"); await sleep(900);
    await p.evaluate(function () { __lab.pending = 7; }); var c0 = (await etat(p)).wallet.coins; t0 = Date.now(); await sortir(p); await p.waitForSelector(".home-hero", { timeout: 9000 }).catch(function () {});
    ok(Date.now() - t0 < 1500 && !(await etat(p)).cadre, "gain encore en route : la sortie est immédiate (" + (Date.now() - t0) + " ms)");
    await ENVOIS.session.part(p); await sleep(300); await toucher(p, "jeux"); await sleep(4600); s = await etat(p);
    ok(!s.cadre && /Ta partie s’enregistre encore/.test(s.carte), "« Jouer » retouché aussitôt : carte d’attente, pas de deuxième cadre");
    f = await pret(p, 14000); var ses = (await etat(p)).doc.sess; await sleep(1200); s = await etat(p);
    ok(combien(s.doc, "s1") === 1, "le dernier gain est enregistré, une fois"); ok(!!ses && s.pending === 0 && s.wallet.coins === c0 + 7, "puis la page reprend ses envois : session et cadeau, une seule fois");
    ok(!!f && !(await bloque(p)) && !s.alerte && !p.errs.length && await p.locator("iframe").count() === 1, "le cadre se rouvre après, sans conflit ; l’ancien est retiré " + p.errs.join()); await p.context().close();
    /* 6 b. score lent : les pièces du record arrivent */
    p = await ouvre(b); await toucher(p, "jeux"); f = await pret(p); await regle(p, { de: "cadre", nom: "student_submit_score", fois: 1, avant: 6000 });
    c0 = (await etat(p)).wallet.coins; await f.evaluate(function () { var a = document.createElement("div"); document.body.appendChild(a); __t.finishScore("s1", a, "snake", 9, false); }); await sleep(900);
    await p.evaluate(function () { __lab.pending = 5; }); await sortir(p); await sleep(300); await ENVOIS.session.part(p); await sleep(9000); await p.evaluate(function () { window.dispatchEvent(new Event("focus")); }); await sleep(1200); s = await etat(p);
    ok(s.scores === 1 && s.wallet.coins === c0 + 3 + 5 && s.j.every(function (x) { return x.nom !== "student_submit_score" || !x.refus; }), "score envoyé juste avant la sortie : compté une fois, 3 pièces gardées, cadeau en plus (" + (s.wallet.coins - c0) + ")");
    ok(await p.evaluate(function () { return parseInt(document.getElementById("top-coins").textContent, 10); }) === s.wallet.coins, "le compteur de pièces de l’accueil est juste"); ok(!s.alerte && await p.locator("iframe").count() === 0, "aucun avertissement, cadre retiré"); await p.context().close();
    /* 6 c. la réponse se perd après l’enregistrement, cadre ouvert : pas un autre appareil */
    p = await ouvre(b); await toucher(p, "jeux"); f = await pret(p); await regle(p, { de: "cadre", nom: SAVE, fois: 1, coupe: 1000, avant: 0 }); await gagne(f, "p1"); await sleep(5500); await gagne(f, "p2"); await sleep(1500); s = await etat(p);
    ok(!(await bloque(p)) && combien(s.doc, "p1") === 1 && combien(s.doc, "p2") === 1, "réponse perdue après l’enregistrement : aucun faux conflit, gains une fois chacun"); await p.context().close();
  },
  /* 7. vrai autre appareil : toujours signalé */
  autre: async function (b) {
    var p = await enRoute(b, "session", { avant: 9500 }); await toucher(p, "jeux"); var f = await pret(p, 15000);
    await p.evaluate(function () { __lab.version++; }); await gagne(f, "a1"); await sleep(1800); ok(await bloque(p), "autre appareil pendant le jeu (après une attente) : signalé");
    await sortir(p); await sleep(700); ok((await etat(p)).home && !(await etat(p)).cadre, "cadre en conflit : on sort"); await p.context().close();
    p = await ouvre(b); await toucher(p, "jeux"); f = await pret(p); await regle(p, { de: "cadre", nom: SAVE, fois: 1, avant: 4000 }); await gagne(f, "a2"); await sleep(900); await sortir(p); await sleep(500);
    await p.evaluate(function () { __lab.version++; }); await sleep(5000); var s = await etat(p);
    ok(s.alerte && combien(s.doc, "a2") === 0, "autre appareil pendant que le dernier gain finit de partir : signalé sur l’accueil"); await p.context().close();
    /* réponse perdue ET vrai autre appareil : le contenu diffère, donc signalé */
    p = await ouvre(b); await toucher(p, "jeux"); f = await pret(p); await regle(p, { de: "cadre", nom: SAVE, fois: 1, coupe: 500, avant: 600000 }); await gagne(f, "a3"); await sleep(900);
    await p.evaluate(function () { __lab.version++; __lab.doc.results = [{ id: "ailleurs", sid: "s1" }]; }); await sleep(5000); ok(await bloque(p), "réseau coupé puis autre appareil : signalé, rien d’écrasé"); ok(combien((await etat(p)).doc, "ailleurs") === 1, "la partie de l’autre appareil est intacte"); await p.context().close();
  },
  /* 8. quitter la page, dernier gain en route */
  quitter: async function (b) {
    for (var fin of ["logout", "pause", "francais"]) {
      var p = await ouvre(b), docs = [], url = "eleve.html"; await p.exposeFunction("__garde", function (j) { docs.push(JSON.parse(j)); });
      await toucher(p, "jeux"); var f = await pret(p); await regle(p, { de: "cadre", nom: SAVE, fois: 1, avant: 3600 }); await gagne(f, "q1"); await sleep(850); var t0 = Date.now();
      if (fin === "logout") await p.evaluate(function () { document.getElementById("btn-logout").click(); });
      else if (fin === "pause") await p.evaluate(function () { var o = Date.now.bind(Date); window.ZooSession.now = function () { return o() + 9.5 * 60000; }; ZooSession.check(); });
      else { url = "mentions-legales.html"; await p.evaluate(function () { var a = document.createElement("a"); a.href = "mentions-legales.html"; document.querySelector("header").appendChild(a); a.click(); }); }
      while (p.url().indexOf(url) < 0 && Date.now() - t0 < 9000) await sleep(100);
      ok(p.url().indexOf(url) >= 0 && Date.now() - t0 < 7500, fin + " : la page est quittée (" + (Date.now() - t0) + " ms)"); ok(docs.some(function (d) { return combien(d, "q1") === 1; }), fin + " : le dernier gain est parti avant"); await p.context().close();
    }
    var p2 = await ouvre(b); await toucher(p2, "jeux"); var f2 = await pret(p2); await regle(p2, { de: "cadre", nom: SAVE, fois: 9, avant: 600000 }); await gagne(f2, "q2"); await sleep(850); var t1 = Date.now(); await p2.evaluate(function () { document.getElementById("btn-logout").click(); });
    while (!/eleve\.html/.test(p2.url()) && Date.now() - t1 < 9000) await sleep(100);
    ok(/eleve\.html/.test(p2.url()) && Date.now() - t1 < 7500, "réseau durablement coupé : la déconnexion se fait quand même (" + (Date.now() - t1) + " ms)"); await p2.context().close();
  },
  /* 8 bis. le doute est levé par un AUTRE envoi que celui qui s’est perdu : le perdu repart quand même avant l’ouverture */
  reste: async function (b) {
    var p = await enRoute(b, "positionnement", { coupe: 900, perdu: true }), f, s, w0 = (await etat(p)).wallet; await sleep(1000); await regle(p, { de: "page", nom: SAVE, fois: 1, coupe: 0, perdu: true }); await regle(p, { de: "page", nom: SAVE, fois: 9, avant: 900 });
    await p.evaluate(function () { var o = Date.now.bind(Date); window.ZooSession.now = function () { return o() + 4 * 60000; }; document.dispatchEvent(new Event("pointerdown")); });   /* relevé de session à envoyer aussi */
    await toucher(p, "jeux"); f = await pret(p, 14000); s = await etat(p); ok(!!f && ENVOIS.positionnement.vu(s) && !s.j.some(function (x) { return x.de === "page" && x.cadreOuvert; }), "positionnement perdu deux fois pendant que le relevé de session passe : rangé avant l’ouverture"); if (f) await suite(p, f, "positionnement perdu deux fois", ENVOIS.positionnement, w0); await p.context().close();
  },
  /* 8 ter. faits numériques (module calcul/faits-jeu.js de la PR #635, absent tant qu’elle n’est pas réunie) : le contrat seul, avec un faux module.
     flush() = « range ce qui ne l’est pas encore » : sans danger s’il n’y a rien ; jamais appelé à la maison ; une panne chez lui ne bloque pas les jeux */
  faitscontrat: async function (b) {
    var faux = function (casse) { return "window.__flush = 0; Object.defineProperty(window, 'ZooFaitsJeu', { configurable: true, get: function () { return window.__fjm; }, set: function () {} }); window.__fjm = { init: function () { return null; }, flush: function () { window.__flush++; window.__flushV = __lab.version; " + (casse ? "throw new Error('panne');" : "") + " } };"; };
    var n = function (p) { return p.evaluate(function () { return window.__flush; }); };
    if (MODULE) { ok(true, "module réel présent : voir le lot faits"); return; }
    var p = await ouvre(b), f; await toucher(p, "jeux"); f = await pret(p); ok(!!f && !p.errs.length, "sans le module : le cadre s’ouvre, aucune erreur"); await p.context().close();
    p = await ouvre(b, "", faux()); ok(await n(p) === 0, "module présent : rien à l’arrivée"); await toucher(p, "jeux"); f = await pret(p); ok(!!f && await n(p) === 1, "ouverture : ce qui reste est envoyé une fois avant le cadre"); await p.context().close();
    p = await ouvre(b, "", faux()); await regle(p, { de: "page", nom: SAVE, fois: 1, coupe: 900, perdu: true }); await ENVOIS.session.part(p); await toucher(p, "jeux"); f = await pret(p, 12000); ok(!!f && await n(p) === 1 && await p.evaluate(function () { return window.__flushV; }) > 1, "envoi incertain : envoyé une fois le doute levé, avant le cadre (" + await n(p) + ")"); await p.context().close();
    p = await ouvre(b, "", faux(true)); await toucher(p, "jeux"); f = await pret(p); ok(!!f && !p.errs.length, "module en panne : le cadre s’ouvre quand même"); await p.context().close();
    p = await ouvre(b, "labo-calcul-test.html?tk=jetonLent&maison=1", faux()); await toucher(p, "jeux"); await sleep(1500); ok(await n(p) === 0 && !p.errs.length, "Mode Maison : jamais appelé"); await p.context().close();
  },
  /* 8 quater. avec le vrai module : une série de faits gardée sur la tablette mais pas sur le serveur est rangée AVANT l’ouverture du cadre */
  faits: async function (b) {
    if (!MODULE) { console.log("      (calcul/faits-jeu.js absent de cette version : lot sans objet)"); return; }
    var LOCAL = function () { if (!sessionStorage.getItem("fait")) { sessionStorage.setItem("fait", "1"); localStorage.setItem("zoo_faits:s1", JSON.stringify({ mem: { v: 1, intro: { c10: 1 }, f: { "c:3": { n: 1, ok: 1, h: "1", t: 1700000000000 } }, u: { fc1: { r: 1, ok: 1, t: 1700000000000, okT: 1700000000000, rev: 0 } } }, place: null })); } };
    var part = function (r, url) { return ouvre(b, url, "(" + LOCAL + ")(); window.__regles = " + JSON.stringify((r || []).map(function (x) { return Object.assign({ de: "page", nom: SAVE, fois: 1 }, x); })) + ";"); };
    var u = function (s) { var x = s.doc.faits && s.doc.faits.u && s.doc.faits.u.fc1; return x ? x.r + "/" + x.ok : "0/0"; }, p, f, s, r, pages = function (s) { return s.j.filter(function (x) { return x.de === "page" && x.nom === SAVE && !x.refus; }).length; };
    var porte = function (p) { return p.evaluate(function () { window.__porte(); return new Promise(function (r) { setTimeout(function () { r(window.__fantomes.join()); }, 300); }); }); };
    var bon = async function (nom, attente) {
      var f = await pret(p, attente || 14000), s = await etat(p); ok(!!f, nom + " : le cadre s’ouvre"); if (!f) return null;
      ok(u(s) === "1/1", nom + " : la série est sur le serveur à l’ouverture, une seule fois (" + u(s) + ")"); ok(!s.j.some(function (x) { return x.de === "page" && x.cadreOuvert && !x.refus; }), nom + " : la page n’a rien écrit, cadre ouvert"); return f;
    };
    var fin = async function (f, nom) { if (!f) return; await gagne(f, "f1"); await sleep(1500); var s = await etat(p); ok(!(await bloque(p)) && combien(s.doc, "f1") === 1 && u(s) === "1/1" && !p.errs.length, nom + " : ni faux conflit, ni gain perdu, ni série comptée deux fois"); };
    var lot = process.env.FAITS || "";
    if (!lot || lot === "a") {
      p = await part([{ perdu: true }]); await toucher(p, "jeux"); await sleep(5000); s = await etat(p); ok(!s.cadre && !!s.carte, "20 s sans réponse : carte d’attente, cadre fermé"); await sortir(p); await sleep(500); ok((await etat(p)).home || await p.locator(".home-next").count() > 0, "20 s sans réponse : la mission reste accessible"); await toucher(p, "jeux");
      f = await bon("20 s sans réponse puis retour du réseau", 32000); await fin(f, "20 s sans réponse"); await p.context().close();
    }
    if (!lot || lot === "b") {
      p = await part([{ coupe: 900, porte: true }]); await toucher(p, "boutique"); f = await bon("réseau coupé puis revenu"); r = await porte(p); ok(/SYNC_CONFLICT/.test(r), "l’envoi d’avant, arrivé après l’ouverture, est refusé (" + r + ")"); await fin(f, "réseau coupé"); if (f) { await p.evaluate(function () { __lab.version++; }); await gagne(f, "vrai"); await sleep(1800); ok(await bloque(p), "vrai autre appareil : toujours signalé"); } await p.context().close();
      p = await part([{ coupe: 900, avant: 2500 }]); await toucher(p, "jeux"); f = await bon("envoi arrivé en retard, avant le renvoi"); await fin(f, "arrivé en retard"); await p.context().close();
    }
    if (!lot || lot === "c") {
      p = await part([{ coupe: 900, perdu: true }, { coupe: 900, perdu: true }, { coupe: 900, perdu: true }]); await toucher(p, "jeux"); f = await bon("plusieurs essais coupés de suite", 25000); await fin(f, "plusieurs essais"); await p.context().close();
      p = await part([{ refus: "Progression invalide" }]); await sleep(300); await toucher(p, "jeux"); f = await bon("échec net du serveur (aucun doute), puis ouverture"); await fin(f, "échec net"); await p.context().close();
      p = await part([{ refus: "Progression invalide" }, { coupe: 0, perdu: true }]); await sleep(300); await toucher(p, "jeux"); f = await bon("l’envoi fait juste avant d’ouvrir se perd à son tour"); await fin(f, "dernier envoi perdu"); await p.context().close();
      p = await part([{ coupe: 900, perdu: true }]); await sleep(1200); await ENVOIS.session.part(p); await sleep(1200); await toucher(p, "jeux"); f = await bon("doute déjà levé par un autre envoi, puis ouverture"); await fin(f, "doute levé ailleurs"); await p.context().close();
    }
    if (!lot || lot === "d") {
      p = await part([{ refus: "Progression invalide", fois: 99 }]); await toucher(p, "jeux"); f = await pret(p, 14000); s = await etat(p); ok(!!f && u(s) === "0/0" && await p.evaluate(function () { return JSON.parse(localStorage.getItem("zoo_faits:s1")).mem.u.fc1.r; }) === 1, "serveur qui refuse toujours : le cadre s’ouvre, la série reste sur la tablette"); await p.context().close();
      p = await part([]); await sleep(500); var n0 = pages(await etat(p)); await toucher(p, "jeux"); f = await pret(p); s = await etat(p); ok(!!f && u(s) === "1/1" && pages(s) === n0, "tout est déjà rangé : aucune écriture de plus à l’ouverture"); await sortir(p); await sleep(700); await toucher(p, "boutique"); f = await pret(p); s = await etat(p); ok(!!f && u(s) === "1/1" && pages(s) === n0, "réouverture : toujours aucune écriture de plus (" + !!f + ", " + n0 + " → " + pages(s) + ")"); await p.context().close();
      p = await part([], "labo-calcul-test.html?tk=jetonLent&maison=1"); await toucher(p, "jeux"); await sleep(2500); s = await etat(p); ok(pages(s) === 0 && u(s) === "0/0" && !p.errs.length, "Mode Maison : rien n’est écrit"); await p.context().close();
      p = await part([{ coupe: 900, perdu: true, fois: 999 }]); await regle(p, { de: "page", nom: "student_get_progress_v2", fois: 999, coupe: 100, perdu: true }); await toucher(p, "jeux"); await sleep(5500); var t0 = Date.now(); await p.evaluate(function () { document.getElementById("btn-logout").click(); }); while (!/eleve\.html/.test(p.url()) && Date.now() - t0 < 9000) await sleep(100); ok(/eleve\.html/.test(p.url()) && Date.now() - t0 < 7500, "réseau toujours coupé : la déconnexion se fait (" + (Date.now() - t0) + " ms)"); await p.context().close();
    }
  },
  /* 9. téléphone : la carte tient à l’écran */
  mobile: async function (b) {
    var p = await enRoute(b, "session", { avant: 600000 }); await p.setViewportSize({ width: 375, height: 667 }); await toucher(p, "jeux"); await sleep(4700);
    var r = await p.evaluate(function () { var c = document.querySelector(".frame-wait"), b = c && c.querySelector("button"); return c && { bas: b.getBoundingClientRect().bottom, nav: document.getElementById("bottom-nav").getBoundingClientRect().top || innerHeight, h: b.getBoundingClientRect().height, large: document.documentElement.scrollWidth <= innerWidth }; });
    ok(!!r && r.large && r.bas < r.nav && r.h >= 44, "375 × 667 : carte et bouton entiers, sans défilement en largeur " + JSON.stringify(r)); if (process.env.PHOTO) await p.screenshot({ path: process.env.PHOTO }); await p.context().close();
  }
};
(async function () {
  var srv = cp.spawn("python3", ["-m", "http.server", String(PORT), "--bind", "127.0.0.1", "--directory", SITE], { stdio: "ignore" }); await sleep(700);
  var b = await pw.chromium.launch(), noms = process.argv.slice(2); if (!noms.length) noms = Object.keys(LOTS);
  for (var n of noms) { console.log("— " + n); try { await LOTS[n](b); } catch (e) { bad++; console.log("ÉCHEC (exception, " + n + ") " + String(e && e.stack || e).slice(0, 400)); } }
  await b.close(); srv.kill(); console.log(bad ? "=== " + bad + " ÉCHEC(S) ===" : "=== TOUT PASSE ==="); process.exit(bad ? 1 : 0);
})();
