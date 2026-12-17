/* Recette « fiche de connexion → Français → bascule Maths » (17/12/2026, complément de la PR #566).
   Trajet réel d'un élève fictif pendant les vacances (mode hors classe), dans un navigateur de téléphone neuf :
   1. l'espace enseignant de TEST (faux serveur enseignant) règle les vacances, attribue UN exercice hors classe de Maths à « lea »
      et fabrique la vraie fiche PDF « Français » (Ma classe › ⋯ › Imprimer les QR codes › Français) ; le PDF est lu (pdftotext) et
      son QR code décodé (pdftoppm + jsQR) ;
   2. côté élève, les VRAIES pages du site (index.html, eleve.html, zoo-connecte.html, labo-calcul.html, vendor/supabase.js, sans
      modification) servies localement sous l'adresse https://zoodelecture.fr (interceptée, rien ne sort de la machine) :
      a) saisie à la main d'après la fiche (zoodelecture.fr › Se connecter › Élève, code, pseudo, code secret) ;
      b) QR code de la fiche (adresse décodée du PDF) ;
      puis côté Français, puis toucher la bascule « ➕ Maths » (pas de lien direct) et « Mes exercices ».
   Serveur : les appels de ces pages vers l'adresse Supabase sont interceptés par un serveur de « staging » fictif local :
   student_sign_in vérifie code / pseudo / code secret de la fiche et enregistre LE jeton créé par eleve.html ; tout appel ensuite
   doit porter ce jeton (sinon « Session expirée »). Les réponses viennent des faux serveurs du dépôt (tools/fake-supabase.js,
   tools/fake-labo.js, tools/fake-mode.js), chargés dans des pages « serveur » du navigateur enseignant, qui partagent avec lui
   les réglages et l'exercice attribué. Aucune identité n'est injectée dans les pages élèves.
   Ce qui reste simulé : la base de données (faux serveurs), l'impression papier et l'appareil photo (le QR est décodé de l'image du PDF),
   le téléphone (Chromium au format téléphone, pas un vrai iPhone / iPad).
   Usage : python3 tools/build_test_pages.py && JSPDF=…/jspdf.umd.min.js JSQR=…/jsQR.js node tools/recette_fiche_connexion_maths.js
   (jsPDF 2.5.1 et jsQR 1.4.0 : `npm pack jspdf@2.5.1 jsqr@1.4.0` puis extraire ; captures : SHOTS=/dossier) */
var path = require("path"), fs = require("fs"), cp = require("child_process"), pw = require("playwright");
var ROOT = path.join(__dirname, ".."), PORT = 8791, LOCAL = "http://127.0.0.1:" + PORT + "/", SITE = "https://zoodelecture.fr/", TS = LOCAL + "tools/test-site/";
var SUPA = "https://pcxpazpflnlwmhyuozdx.supabase.co/", SHOTS = process.env.SHOTS, TMP = process.env.TMPDIR_RECETTE || require("os").tmpdir();
var JSPDF = process.env.JSPDF, JSQR = process.env.JSQR, bad = 0, n = 0, blocked = [], calls = [];
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function ok(c, t) { n++; if (!c) bad++; console.log((c ? "OK    " : "ÉCHEC ") + t); }
var shot = async function (p, name) { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, name + ".png"), fullPage: false }); };
var BACKEND = {
  a: '<!doctype html><meta charset="utf-8"><title>serveur fictif lecture</title><script src="fake-mode.js"></script><script src="fake-supabase.js"></script>',
  b: '<!doctype html><meta charset="utf-8"><title>serveur fictif calcul</title><script src="fake-mode.js"></script><script src="fake-labo.js"></script>'
};

(async function () {
  if (!JSPDF || !fs.existsSync(JSPDF) || !JSQR || !fs.existsSync(JSQR)) { console.log("ÉCHEC JSPDF / JSQR introuvables (voir l'en-tête du script)"); process.exit(1); }
  var srv = cp.spawn("python3", ["-m", "http.server", String(PORT), "--bind", "127.0.0.1", "--directory", ROOT], { stdio: "ignore" });
  await sleep(800);
  var b = await pw.chromium.launch();
  try {
    console.log("\n=== 1. Enseignant fictif (espace de test) : vacances, un exercice de Maths pour lea, fiche PDF Français ===");
    var T = await b.newContext({ viewport: { width: 1280, height: 900 }, locale: "fr-FR", timezoneId: "Europe/Paris", reducedMotion: "reduce" });
    await T.route("**/*", function (r) {
      var u = r.request().url();
      if (u === "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js") return r.fulfill({ status: 200, contentType: "application/javascript", body: fs.readFileSync(JSPDF) });   /* même version, copie locale */
      var m = /\/tools\/test-site\/__backend_([ab])\.html/.exec(u);
      if (m) return r.fulfill({ status: 200, contentType: "text/html", body: BACKEND[m[1]] });
      if (u.indexOf(LOCAL) === 0 || u.indexOf("blob:") === 0) return r.continue();
      blocked.push("enseignant " + u.slice(0, 90)); return r.abort();
    });
    await T.addInitScript(function () {
      try { localStorage.setItem("sb-test-auth-token", JSON.stringify({ access_token: "x" })); } catch (e) {}
      var mk = URL.createObjectURL; URL.createObjectURL = function (o) { if (o && o.type === "application/pdf") window.__pdfBlob = o; return mk.apply(URL, arguments); };
    });
    var t = await T.newPage(); t.errs = []; t.on("pageerror", function (e) { t.errs.push(e.message); });
    await t.goto(TS + "enseignants-test.html?teacher=1&role=teacher"); await sleep(2600);
    await t.waitForFunction(function () { return !!window.CalcTeacher && [].some.call(document.querySelectorAll(".pb-kid"), function (x) { return /lea/.test(x.innerText); }); }, null, { timeout: 15000 });
    await t.evaluate(function () { window.FauxMode.reset(); window.FauxMode.setNow("2026-12-19T10:00"); });   /* samedi 19/12, 10 h, heure de Paris */
    /* vacances par l'interface : Ma classe › ⋯ › Temps de classe */
    await t.locator(".class-more .more-btn").first().click(); await sleep(400);
    await t.locator("[data-hc]").first().click(); await sleep(500);
    await t.check("#hc-on"); await sleep(400); await t.click("#hc-hol-add"); await sleep(500);
    for (var j = 0; j < 2; j++) { var inp = t.locator(".hc-hol").first().locator("input[type=date]").nth(j); await inp.fill(j ? "2027-01-03" : "2026-12-19"); await inp.dispatchEvent("change"); await sleep(400); }
    await t.click(".hc-x"); await sleep(300);
    var mode = await t.evaluate(function () { return window.FauxMode.info("c1"); });
    ok(mode.mode === "home" && mode.out === true && mode.why === "holiday", "samedi 19/12 : classe hors classe (vacances) — " + JSON.stringify(mode));
    /* un seul exercice hors classe, en Maths, pour lea */
    await t.locator(".pb-kid", { hasText: "lea" }).first().click(); await t.locator("[data-hc-student]").waitFor(); await sleep(400);
    await t.locator("[data-hc-student] .hc-out-tog").click(); await sleep(200);
    await t.locator("[data-hc-student] .hc-out-add").click(); await sleep(200);
    await t.locator('.hc-out-f:has(span:text-is("Matière")) select').selectOption("calcul"); await sleep(150);
    await t.locator('.hc-out-f:has(span:text-is("Activité")) select').selectOption("addition"); await sleep(150);
    await t.locator("[data-hc-student] .hc-out-ok").click(); await sleep(500);
    var out = await t.evaluate(function () { return JSON.parse(localStorage.getItem("zoo_faux_mode")).out; });
    var mine = out.assign.filter(function (x) { return !x.removed_at; });
    ok(mine.length === 1 && mine[0].student_id === "s1" && mine[0].subject === "calcul" && mine[0].spec.activity === "addition", "un seul exercice hors classe attribué, en Maths, à lea (élève s1) : " + JSON.stringify(mine.map(function (x) { return [x.student_id, x.subject, x.spec]; })));
    await t.locator(".pb-fback").first().click(); await sleep(400);
    /* fiche PDF Français : Ma classe › ⋯ › Imprimer les QR codes › 📖 Français */
    await t.locator(".class-more .more-btn").first().click(); await sleep(400);
    var pop = t.waitForEvent("popup", { timeout: 15000 });
    await t.locator('.class-panel .cp-row:has-text("Imprimer les QR codes") .cp-choice[data-subject="fr"]').first().click();
    await pop; await t.waitForFunction(function () { return !!window.__pdfBlob; }, null, { timeout: 15000 });
    ok(/2 fiches pour « cpE » : le PDF s’ouvre/.test(await t.locator("#pedaMsg").innerText()), "message de l’espace enseignant : « " + (await t.locator("#pedaMsg").innerText()).slice(0, 70) + "… »");
    /* Chromium sans écran n'affiche pas le PDF dans l'onglet ouvert : on relit le fichier que la page a fabriqué (URL.createObjectURL observé, non modifié) */
    var b64 = await t.evaluate(async function () { var buf = new Uint8Array(await window.__pdfBlob.arrayBuffer()), s = ""; for (var i = 0; i < buf.length; i++) s += String.fromCharCode(buf[i]); return btoa(s); });
    var PDF = path.join(TMP, "fiches-connexion-recette.pdf"); fs.writeFileSync(PDF, Buffer.from(b64, "base64"));
    ok(fs.statSync(PDF).size > 2000 && Buffer.from(b64, "base64").slice(0, 5).toString() === "%PDF-", "le bouton « Français » produit un vrai PDF (" + fs.statSync(PDF).size + " octets, " + PDF + ")");
    var txt = cp.execFileSync("pdftotext", ["-layout", PDF, "-"]).toString();
    var card = { site: (/Va sur le site\s*:\s*(\S+)/.exec(txt) || [])[1], code: (/Code de classe\s*:\s*(\S+)/.exec(txt) || [])[1], pseudo: (/Mon pseudo\s*:\s*(\S+)/.exec(txt) || [])[1], pin: (/Mon code secret\s*:\s*(\S+)/.exec(txt) || [])[1] };
    ok(card.site === "zoodelecture.fr" && /^[A-Z0-9]{3,20}$/.test(card.code || "") && card.pseudo === "lea" && /^\d{4,8}$/.test(card.pin || "") && /Zoo de Lecture/.test(txt),
      "texte de la 1re carte (Zoo de Lecture) : site « " + card.site + " », code « " + card.code + " », pseudo « " + card.pseudo + " », code secret « " + card.pin + " »");
    /* QR de la 1re carte : image du PDF (200 ppp), quart en haut à gauche, décodé par jsQR */
    var PNG = path.join(TMP, "fiches-recette"); cp.execFileSync("pdftoppm", ["-r", "200", "-f", "1", "-l", "1", "-png", PDF, PNG]);
    var png = fs.readdirSync(TMP).filter(function (f) { return /^fiches-recette.*\.png$/.test(f); }).map(function (f) { return path.join(TMP, f); })[0];
    var q = await b.newPage(); await q.addScriptTag({ content: fs.readFileSync(JSQR, "utf8") });
    var qrUrl = await q.evaluate(async function (src) {
      var img = new Image(); img.src = src; await img.decode();
      var c = document.createElement("canvas"), w = Math.round(img.width / 2), h = Math.round(img.height / 4); c.width = w; c.height = h;
      var g = c.getContext("2d"); g.drawImage(img, 0, 0, w, h, 0, 0, w, h);
      var r = window.jsQR(g.getImageData(0, 0, w, h).data, w, h); return r ? r.data : null;
    }, "data:image/png;base64," + fs.readFileSync(png).toString("base64"));
    await q.close();
    ok(qrUrl === "https://zoodelecture.fr/eleve.html?code=" + card.code + "&nom=" + card.pseudo, "QR code de la 1re carte décodé depuis l'image du PDF : " + qrUrl);
    ok(t.errs.length === 0, "espace enseignant : aucune erreur (" + t.errs.join(" | ") + ")");

    /* serveur de « staging » fictif : deux pages serveur dans le navigateur enseignant (mêmes réglages et exercice attribué) */
    var A = await T.newPage(); await A.goto(TS + "__backend_a.html?classe=c1&hcid=s1&eleve=lea"); await sleep(300);
    var B = await T.newPage(); await B.goto(TS + "__backend_b.html?classe=c1&hcid=s1"); await sleep(300);
    var STAGE = { code: card.code, nick: "lea", pin: card.pin, sid: "s1" }, tokens = {};
    async function api(route) {
      var req = route.request(), u = req.url(), name = (/\/rest\/v1\/rpc\/([a-z0-9_]+)/.exec(u) || [])[1], frame = req.frame() ? req.frame().url() : "";
      var page = (/[^/]*\.html/.exec(frame.split("?")[0]) || [""])[0] || "?";
      if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "POST, GET, OPTIONS" } });
      var hdr = { "access-control-allow-origin": "*", "content-type": "application/json" };
      var send = function (st, body) { return route.fulfill({ status: st, headers: hdr, body: JSON.stringify(body) }); };
      if (!name) { calls.push({ page: page, name: "(REST " + req.method() + " " + u.replace(SUPA, "").slice(0, 60) + ")" }); return send(404, { message: "non disponible dans la recette" }); }
      var a = {}; try { a = JSON.parse(req.postData() || "{}"); } catch (e) {}
      var rec = { page: page, name: name, token: a.p_token || null }; calls.push(rec);
      if (name === "student_sign_in") {
        var good = String(a.p_code || "").trim().toUpperCase() === STAGE.code && String(a.p_nickname || "").trim().toLowerCase() === STAGE.nick && a.p_pin === STAGE.pin && /^[0-9a-f]{64}$/.test(a.p_token || "");
        if (!good) return send(200, { ok: false, reason: "bad_pin" });
        tokens[a.p_token] = STAGE.sid; return send(200, { ok: true, student_id: STAGE.sid, nickname: STAGE.nick });
      }
      if ("p_token" in a && !tokens[a.p_token]) { rec.refused = 1; return send(400, { code: "42501", message: "Session expirée" }); }
      if (name === "lab_my_access") return send(200, tokens[a.p_token] ? { allowed: true, role: "student" } : { allowed: false });
      if (name === "student_session_profile") return send(200, { student_id: STAGE.sid, nickname: STAGE.nick, class_id: "c1" });
      var host = /labo-calcul/.test(page) ? B : A;
      var res = await host.evaluate(async function (x) { var r = await window.supabase.createClient("x", "y").rpc(x[0], x[1]); return { data: r.data === undefined ? null : r.data, error: r.error ? { message: r.error.message || String(r.error), code: r.error.code || "P0001" } : null }; }, [name, a]);
      if (res.error) { rec.error = res.error.message; return send(400, res.error); }
      return send(200, res.data);
    }
    async function student(label) {
      var S = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: "fr-FR", timezoneId: "Europe/Paris", reducedMotion: "reduce",
        userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1" });
      await S.route("**/*", async function (r) {
        var u = r.request().url();
        if (u.indexOf(SUPA) === 0) return api(r);
        if (u.indexOf(SITE) === 0) { var resp = await r.fetch({ url: LOCAL + u.slice(SITE.length).split("#")[0] }); return r.fulfill({ response: resp }); }   /* le site, servi par la copie locale du dépôt */
        blocked.push(label + " " + u.slice(0, 90)); return r.abort();
      });
      var p = await S.newPage(); p.errs = []; p.on("pageerror", function (e) { p.errs.push(e.message); }); p.on("dialog", function (d) { p.errs.push("alerte : " + d.message()); d.dismiss(); });
      return { S: S, p: p };
    }
    /* Français puis bascule Maths, pour une session déjà connectée */
    async function frenchThenMaths(p, label) {
      await p.waitForURL(/zoo-connecte\.html/, { timeout: 15000 }); await sleep(3500);
      for (var k = 0; k < 3; k++) { var sk = p.locator('button:has-text("Passer"), .home-welcome .go-next'); if (await sk.count() && await sk.first().isVisible()) { await sk.first().click(); await sleep(500); } }
      var fr = await p.evaluate(function () { var h = document.getElementById("home-body"); return { text: h ? h.innerText.replace(/\s+/g, " ") : "", url: location.href.replace(/#zt=[0-9a-f]+/, "#zt=…"), hash: location.hash, tok: sessionStorage.getItem("zoo_student_token"), sw: !!document.querySelector('#labo-switch a[href="labo-calcul.html"]') }; });
      ok(/^https:\/\/zoodelecture\.fr\/zoo-connecte\.html/.test(fr.url) && /^[0-9a-f]{64}$/.test(fr.tok || "") && !!tokens[fr.tok], label + " : connecté au Zoo (Français) avec le jeton créé par eleve.html (" + fr.url + ")");
      ok(/Pas d’exercice pour le moment/.test(fr.text) && !/Ma mission/.test(fr.text), label + " : côté Français, « Pas d’exercice pour le moment » (aucun devoir de français), Ma mission en pause (" + fr.text.slice(0, 110) + ")");
      ok(/lea/i.test(await p.evaluate(function () { return document.body.innerText; })), label + " : le prénom affiché est celui de la fiche (lea)");
      await shot(p, label + "-francais");
      ok(fr.sw, label + " : la bascule « ➕ Maths » est affichée dans le bandeau");
      if (!fr.sw) return;
      var nCalls = calls.length;
      await p.locator('#labo-switch a[href="labo-calcul.html"]').click();
      await p.waitForURL(/labo-calcul\.html/, { timeout: 15000 }); await sleep(3500);
      for (var k2 = 0; k2 < 3; k2++) { var sk2 = p.locator('button:has-text("Passer"), .home-welcome .go-next'); if (await sk2.count() && await sk2.first().isVisible()) { await sk2.first().click(); await sleep(500); } }
      var ma = await p.evaluate(function () { var v = document.getElementById("view"); return { url: location.href, text: v ? v.innerText.replace(/\s+/g, " ") : "", out: document.body.classList.contains("mode-out"), tok: sessionStorage.getItem("zoo_student_token"), body: document.body.innerText }; });
      ok(ma.url === SITE + "labo-calcul.html", label + " : la bascule mène à " + ma.url + " (adresse de la bascule, pas un lien direct de la recette)");
      ok(ma.tok === fr.tok, label + " : même jeton de session côté Maths (aucune nouvelle connexion)");
      ok(ma.out && /Mes exercices/.test(ma.text) && /Addition/i.test(ma.text), label + " : Maths hors classe, « Mes exercices » montre l'exercice d'addition attribué (" + ma.text.slice(0, 140) + ")");
      /* constat : l'accueil Maths hors classe n'affiche pas de prénom sur téléphone ; on regarde le panneau « Moi » sans en faire un contrôle */
      var moi = p.locator('nav button:has-text("Moi"), .bottom-nav button:has-text("Moi"), [data-go="moi"]').first(), moiTxt = "";
      if (await moi.count()) { await moi.click().catch(function () {}); await sleep(600); moiTxt = (await p.locator("body").innerText()).replace(/\s+/g, " "); await shot(p, label + "-maths-moi"); await p.keyboard.press("Escape").catch(function () {}); }
      console.log("  constat " + label + " : prénom « lea » visible côté Maths : " + (/\blea\b/i.test(ma.body) ? "sur l'accueil" : /\blea\b/i.test(moiTxt) ? "dans « Moi »" : "non (l'identité est vérifiée par le jeton)"));
      var after = calls.slice(nCalls).filter(function (c) { return c.page === "labo-calcul.html"; });
      ok(after.length > 0 && after.every(function (c) { return c.token === null || c.token === fr.tok; }) && !after.some(function (c) { return c.refused; }), label + " : les " + after.length + " appels serveur de la page Maths portent tous ce jeton, aucun refus");
      await shot(p, label + "-maths");
    }

    console.log("\n=== 2. Élève fictif, téléphone neuf : saisie à la main d'après la fiche ===");
    var s1 = await student("saisie"), p = s1.p;
    await p.goto(SITE); await sleep(1500);
    ok(/Zoo des savoirs/i.test(await p.title()) || /Zoo des savoirs/i.test(await p.locator("body").innerText()), "zoodelecture.fr (copie locale de index.html) s'ouvre");
    await p.locator("#loginMenu summary").click(); await sleep(300);
    var links = await p.locator("#loginMenu a").evaluateAll(function (as) { return as.map(function (a) { return a.textContent.replace(/\s+/g, " ").trim() + " → " + a.getAttribute("href"); }); });
    var eleveLink = p.locator('#loginMenu a[href*="eleve"]').first();
    ok(await eleveLink.isVisible(), "« Se connecter » ouvre le menu : " + links.join(" | "));
    await eleveLink.click(); await p.waitForURL(/eleve\.html/); await sleep(1200);
    ok(await p.locator("#code").isVisible() && (await p.locator("#code").inputValue()) === "", "page de connexion élève, champs vides (navigateur neuf, aucun profil mémorisé)");
    await p.fill("#code", card.code.toLowerCase()); await p.fill("#nickname", "Lea"); await p.fill("#pin", "0000"); await p.click("#submit"); await sleep(1500);
    ok(/eleve\.html/.test(p.url()) && /Code incorrect/.test(await p.locator("#error").innerText()), "mauvais code secret : refusé, on reste sur la connexion");
    await p.fill("#pin", card.pin); await p.click("#submit");
    await frenchThenMaths(p, "saisie");
    ok(p.errs.length === 0, "saisie : aucune erreur de page (" + p.errs.join(" | ") + ")");
    await s1.S.close();

    console.log("\n=== 3. Élève fictif, autre téléphone neuf : QR code de la fiche ===");
    var s2 = await student("qr"); p = s2.p;
    await p.goto(qrUrl); await sleep(1200);
    var pre = await p.evaluate(function () { return [document.getElementById("code").value, document.getElementById("nickname").value, document.activeElement && document.activeElement.id]; });
    ok(pre[0] === card.code && pre[1] === "lea" && pre[2] === "pin", "adresse du QR : code et pseudo déjà remplis, curseur sur le code secret (" + pre.join(" | ") + ")");
    await p.fill("#pin", card.pin); await p.click("#submit");
    await frenchThenMaths(p, "qr");
    ok(p.errs.length === 0, "QR : aucune erreur de page (" + p.errs.join(" | ") + ")");
    await s2.S.close();

    console.log("\n=== 4. Serveur fictif et réseau ===");
    var toks = Object.keys(tokens), refused = calls.filter(function (c) { return c.refused; }), names = {};
    calls.forEach(function (c) { names[c.page + ":" + c.name] = (names[c.page + ":" + c.name] || 0) + 1; });
    ok(toks.length === 2 && refused.length === 0, "deux connexions (saisie, QR) = deux jetons ; aucun appel avec un jeton inconnu (" + refused.length + ")");
    console.log("  appels serveur (page:fonction) : " + JSON.stringify(names));
    var errs = calls.filter(function (c) { return c.error; }).map(function (c) { return c.page + ":" + c.name + " → " + c.error; });
    console.log("  réponses d'erreur du serveur fictif : " + (errs.length ? errs.join(" | ") : "aucune"));
    var hosts = {}; blocked.forEach(function (x) { var h = /https?:\/\/([^/]+)/.exec(x); if (h) hosts[h[1]] = (hosts[h[1]] || 0) + 1; });
    ok(!Object.keys(hosts).some(function (h) { return /supabase|zoodelecture/.test(h); }), "rien n'est parti vers le vrai serveur ni le vrai site ; autres requêtes coupées : " + JSON.stringify(hosts));
  } catch (e) { bad++; console.log("ÉCHEC (arrêt) " + (e && e.stack || e)); }
  await b.close(); srv.kill();
  console.log(bad ? "\n=== " + bad + " ÉCHEC(S) sur " + n + " ===" : "\n=== FICHE → FRANÇAIS → MATHS : " + n + " CONTRÔLES PASSENT ===");
  process.exit(bad ? 1 : 0);
})();
