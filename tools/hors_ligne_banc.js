/* Banc d’essai « coupure de réseau puis fermeture de l’application » (tools/test_hors_ligne.js).
   Les VRAIES pages du dépôt (eleve.html, zoo-connecte.html, labo-calcul.html), la VRAIE bibliothèque Supabase, un navigateur à profil
   persistant que l’on ferme et rouvre pour de bon (la mémoire de l’onglet disparaît, comme pour l’application de l’écran d’accueil).
   Seul le serveur est fictif : en mémoire ici, avec les règles de version, de Mode Maison et de série unique des migrations 20261217 et 20261223.
   Deux élèves fictifs (Lina et Tom). Rien ne sort : toute autre adresse est refusée. */
var fs = require("fs"), os = require("os"), path = require("path"), http = require("http"), pw = require("playwright");
var RACINE = process.env.SITE || path.join(__dirname, "..");
var TYPES = { ".html": "text/html; charset=utf-8", ".js": "application/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml", ".mp3": "audio/mpeg", ".mp4": "video/mp4", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2" };
var SERVEUR = "https://pcxpazpflnlwmhyuozdx.supabase.co/rest/v1/rpc/";
function dors(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function copie(x) { return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }

function fauxServeur() {
  var s = { reseau: "ok", mode: "legacy", jetons: {}, journal: [], perdre: 0, avaler: 0, refuser: null, eleves: {} };
  [["11111111-aaaa-4aaa-8aaa-111111111111", "Lina"], ["22222222-bbbb-4bbb-8bbb-222222222222", "Tom"]].forEach(function (e) {
    s.eleves[e[1]] = { id: e[0], nom: e[1], version: 3, progress: { coins: 5, credits: 2, results: [] }, practice: null, pieces: 0, lab: { levels: {}, hist: [], nums: {}, calcs: {} }, series: {}, sessions: 0 };
  });
  function err(m, code) { throw { message: m, code: code || "P0001" }; }
  function moi(a) { var j = s.jetons[a.p_token]; if (!j) err("Session expirée"); return j; }
  s.rpc = {
    student_sign_in: function (a) { var e = s.eleves[a.p_nickname]; if (!e || a.p_pin !== "0000") return { ok: false, reason: "bad_pin" }; s.jetons[a.p_token] = { e: e, charge: null }; e.sessions++; return { ok: true, nickname: e.nom }; },
    student_session_profile: function (a) { var e = moi(a).e; return { student_id: e.id, nickname: e.nom, class_id: "c1" }; },
    student_get_progress_v2: function (a) { var j = moi(a); j.charge = s.mode; return { progress: j.e.progress, practice: s.mode === "home" ? j.e.practice : undefined, version: j.e.version, mode: s.mode }; },
    student_save_progress_v2: function (a) {
      var j = moi(a), e = j.e;
      if (!a.p_progress || typeof a.p_progress !== "object") err("Progression invalide");
      if (s.mode !== "home" && j.charge === "home") err("SYNC_CONFLICT");
      if (a.p_version !== e.version) err("SYNC_CONFLICT");
      if (s.mode === "home") { e.practice = a.p_progress; j.charge = "home"; } else e.progress = a.p_progress;
      return ++e.version;
    },
    student_claim_coins: function (a) { var e = moi(a).e; if (!e.pieces) return { claimed: 0, version: e.version }; if (a.p_version !== e.version) err("SYNC_CONFLICT"); var n = e.pieces; e.pieces = 0; e.progress.coins = (e.progress.coins || 0) + n; return { claimed: n, coins: e.progress.coins, version: ++e.version }; },
    student_claim_credits: function (a) { return { claimed: 0, version: moi(a).e.version }; },
    student_claim_vouchers: function (a) { return { claimed: 0, version: moi(a).e.version }; },
    student_claim_level: function (a) { return { claimed: 0, version: moi(a).e.version }; },
    student_get_teacher_settings: function () { return Object.assign({ sfx: false }, s.reglages); },
    student_mode: function () { return { mode: s.mode, out: false }; },
    student_get_class_records: function () { return { classSize: 2, records: {} }; },
    lab_my_access: function () { return { allowed: true, role: "student" }; },
    lab_student_state: function (a) { var e = moi(a).e; return { progress: e.lab, settings: { voice: false }, wheels: 0, mode: s.mode, test_coins: 0, test_credits: 0 }; },
    lab_student_submit_round: function (a) {
      var e = moi(a).e, k = a.p_activity + ":" + a.p_level, o, ok;
      if (e.series[a.p_round]) return { inserted: false, coins: 0 };
      if (s.mode === "home") { e.series[a.p_round] = "maison"; return { inserted: true, coins: 0, success: true, home: true, level: { r: 1, ok: 1 } }; }
      ok = a.p_correct * 100 >= 80 * a.p_total; e.series[a.p_round] = k; if (ok) e.pieces += 2;
      o = e.lab.levels[k] || { r: 0, ok: 0, q: 0, c: 0 }; o = { r: o.r + 1, ok: o.ok + (ok ? 1 : 0), q: o.q + a.p_total, c: o.c + a.p_correct }; e.lab.levels[k] = o;
      return { inserted: true, coins: ok ? 2 : 0, shared: true, success: ok, level: o };
    }
  };
  s.repond = async function (route) {
    var nom = route.request().url().slice(SERVEUR.length).split("?")[0], a = route.request().postDataJSON() || {}, r, st = 200;
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } });
    if (s.reseau === "coupe") return route.abort("internetdisconnected");
    if (s.reseau === "muet") return;   /* la demande part et rien ne revient jamais */
    try {
      if (s.refuser && s.refuser.nom === nom && s.refuser.fois-- > 0) throw { message: s.refuser.message, code: s.refuser.code };
      r = s.rpc[nom] ? copie(s.rpc[nom](a)) : null;
      if (/save_progress|submit_round/.test(nom)) s.journal.push({ nom: nom, ok: true, a: copie(a) });
    } catch (e) { if (!e.code) throw e; st = 400; r = e; s.journal.push({ nom: nom, ok: false, m: e.message }); }
    if (s.perdre > 0 && /save_progress|submit_round/.test(nom)) { s.perdre--; return route.abort("connectionreset"); }   /* arrivé au serveur, réponse perdue */
    if (s.avaler > 0 && /save_progress|submit_round/.test(nom)) { s.avaler--; return; }   /* arrivé au serveur, et plus aucune réponse */
    return route.fulfill({ status: st, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(r === undefined ? null : r) }).catch(function () {});
  };
  return s;
}

/* Accès aux fonctions internes, ajoutés à la volée (jamais dans le dépôt) : même endroit que tools/build_test_pages.py */
function prepare(nom, t) {
  if (nom === "zoo-connecte.html") return t.replace("  function bootExercisePreview(preview) {", "  window.__z={data:data,save:save,logout:logout,leave:sessLeave,etat:function(){return{busy:cloudBusy,dirty:cloudDirty,v:cloudVersion,conflit:cloudConflict,sid:cloudStudentId}}};\n  function bootExercisePreview(preview) {");
  if (nom === "labo-calcul.html") return t.replace("var ADVANCE_MS = 1100;", "var ADVANCE_MS = 40;").replace("R = { act: act, lv: id,", "R = window.__R = { act: act, lv: id,");
  return t;
}
async function banc(opt) {
  opt = opt || {};
  var srv = fauxServeur(), dossier = fs.mkdtempSync(path.join(os.tmpdir(), "zoo-hl-")), erreurs = [], sorties = [];
  var web = http.createServer(function (q, r) {
    var n = decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "") || "index.html", f = path.join(RACINE, n);
    if (f.indexOf(RACINE) !== 0 || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    var b = fs.readFileSync(f); if (/\.html$/.test(n)) b = prepare(n, b.toString("utf8"));
    r.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream", "cache-control": "no-store" }); r.end(b);
  });
  await new Promise(function (r) { web.listen(0, "127.0.0.1", r); });
  var base = "http://127.0.0.1:" + web.address().port + "/", B = { srv: srv, base: base, erreurs: erreurs, sorties: sorties, dossier: dossier, dors: dors };
  B.ouvre = async function () {   /* ouvre l’application (profil gardé d’une fois à l’autre) */
    B.ctx = await pw.chromium.launchPersistentContext(dossier, { viewport: opt.taille || { width: 1024, height: 768 }, reducedMotion: "reduce", hasTouch: true, serviceWorkers: "allow" });
    if (opt.init) await B.ctx.addInitScript(opt.init);
    await B.ctx.addInitScript(function () { window.speechSynthesis = undefined; });
    await B.ctx.route(function (u) { return u.href.indexOf(base) !== 0; }, function (route) {
      if (route.request().url().indexOf(SERVEUR) === 0) return srv.repond(route);
      sorties.push(route.request().url()); return route.abort();
    });
    B.p = B.ctx.pages()[0] || await B.ctx.newPage(); B.suit(B.p); return B.p;
  };
  B.suit = function (p) { p.on("pageerror", function (e) { erreurs.push(String(e)); }); p.on("dialog", function (d) { erreurs.push("alerte : " + d.message()); d.accept().catch(function () {}); }); };
  B.ferme = async function () { await B.ctx.close(); };   /* application fermée : l’onglet et sa mémoire disparaissent */
  B.reseau = async function (e) { srv.reseau = e; await B.ctx.setOffline(e === "coupe"); };
  B.connecte = async function (nom, calcul) {   /* par le vrai formulaire (code secret fictif) */
    await B.p.goto(base + "eleve.html?code=demo&nom=" + nom + (calcul ? "&vers=calcul" : ""));
    await B.p.fill("#code", "demo"); await B.p.fill("#nickname", nom); await B.p.fill("#pin", "0000"); await B.p.click("#submit");
    await B.p.waitForURL(calcul ? /labo-calcul/ : /zoo-connecte/);
    if (calcul) await B.p.waitForSelector("#view .go-next", { timeout: 15000 }); else await B.p.waitForFunction(function () { return window.__z && __z.etat().sid && document.getElementById("cloud-status"); }, null, { timeout: 15000 });
    await dors(300);
  };
  B.travail = function (id) { return B.p.evaluate(function (id) { var s = __z.etat().sid; __z.data.results.push({ id: id, sid: s, sound: "l", k: "s", mclm: 60, ts: Date.now(), src: "train" }); __z.save(); }, id); };
  B.recu = function (nom) { return (srv.eleves[nom].progress.results || []).map(function (r) { return r.id; }).join(); };
  B.attend = async function (f, ms) { var t = Date.now(); while (Date.now() - t < (ms || 8000)) { if (await f()) return true; await dors(100); } return false; };
  /* joue une vraie série de nombres jusqu’à la dernière question (bonnes réponses touchées à l’écran) */
  B.serie = async function (avantFin) {
    var p = B.p; await p.click("#view .go-next"); await p.waitForFunction(function () { return window.__R && __R.q; });
    for (var k = 0; k < 40; k++) {
      var e = await p.evaluate(function () { var r = window.__R; return { i: r.i, n: r.qs.length, a: r.q && r.q.answer, id: r.id }; });
      if (e.i === e.n - 1 && avantFin) { await avantFin(); avantFin = null; }
      await p.evaluate(function (a) { var b = [].slice.call(document.querySelectorAll("#view button")).filter(function (x) { return x.textContent.trim() === String(a) && !x.disabled; })[0]; if (b) b.click(); }, e.a);
      if (e.i === e.n - 1) return e.id;
      await p.waitForFunction(function (i) { return __R.i > i && __R.q; }, e.i);
      await dors(60);
    }
  };
  B.fin = async function () { try { await B.ctx.close(); } catch (e) {} web.close(); fs.rmSync(dossier, { recursive: true, force: true }); };
  /* tout ce que l’appareil garde (hors mémoire de l’onglet) : textes de localStorage + fichiers du profil, application fermée */
  B.disque = function () { var out = []; (function va(d) { fs.readdirSync(d, { withFileTypes: true }).forEach(function (f) { var c = path.join(d, f.name); if (f.isDirectory()) va(c); else if (f.isFile()) out.push([path.relative(dossier, c), fs.readFileSync(c)]); }); })(dossier); return out; };
  return B;
}
module.exports = { banc: banc, dors: dors };
