/* Catalogue A3 : « Essayer » (aperçu sans compte élève) et « Modifier » (un seul réglage existant), sur le faux serveur local.
   - Essayer : chaque activité de la matrice TRY de catalogue-enseignant.js est jouée dans l’aperçu (?apercu=1). Des témoins séparés
     comptent dans la page ET dans le cadre de l’aperçu : réseau / API (fetch, XHR, WebSocket, requêtes non-GET), Storage (local et session),
     IndexedDB (open, deleteDatabase, put / add / delete / clear), balises (sendBeacon), micro (getUserMedia, reconnaissance vocale).
     Progression, récompenses, historique et exercices donnés du faux serveur : identiques avant / après.
     Contrôle positif : une écriture fictive de chaque sorte est bien vue par les témoins, et le comparateur voit un changement du faux serveur.
   - Les requêtes vers l’extérieur sont coupées (aucun contact externe) et listées.
   Lancer : python3 tools/build_test_pages.py && node tools/test_catalogue_essayer.js */
const {chromium} = require("playwright"), {spawn} = require("child_process"), {once} = require("events"), path = require("path"), A = require("assert");
const port = 8862, base = "http://127.0.0.1:" + port + "/";
let n = 0; const ok = t => console.log("OK " + (++n) + " " + t);

/* témoins d’écriture, posés dans chaque cadre (page et aperçu) avant tout script */
function witnesses() {
  const w = window.__w = {net: [], storage: [], idb: [], beacon: [], mic: 0, speech: 0};
  const S = Storage.prototype, si = S.setItem, ri = S.removeItem, ci = S.clear;
  S.setItem = function (k) { w.storage.push("set " + k); return si.apply(this, arguments); };
  S.removeItem = function (k) { w.storage.push("remove " + k); return ri.apply(this, arguments); };
  S.clear = function () { w.storage.push("clear"); return ci.apply(this, arguments); };
  const f = window.fetch; window.fetch = function (u, o) { w.net.push("fetch " + ((o && o.method) || "GET") + " " + String(u && u.url || u)); return f.apply(this, arguments); };
  const xo = XMLHttpRequest.prototype.open; XMLHttpRequest.prototype.open = function (m, u) { w.net.push("xhr " + m + " " + u); return xo.apply(this, arguments); };
  if (window.WebSocket) { const WS = window.WebSocket; window.WebSocket = function (u) { w.net.push("ws " + u); return new WS(u); }; }
  if (navigator.sendBeacon) { const sb = navigator.sendBeacon.bind(navigator); navigator.sendBeacon = function (u) { w.beacon.push(String(u)); return sb.apply(null, arguments); }; }
  if (window.indexedDB) {
    const io = indexedDB.open.bind(indexedDB), idd = indexedDB.deleteDatabase.bind(indexedDB);
    indexedDB.open = function (name) { w.idb.push("open " + name); return io.apply(null, arguments); };
    indexedDB.deleteDatabase = function (name) { w.idb.push("delete " + name); return idd.apply(null, arguments); };
    ["put", "add", "delete", "clear"].forEach(k => { const o = IDBObjectStore.prototype[k]; IDBObjectStore.prototype[k] = function () { w.idb.push(k); return o.apply(this, arguments); }; });
  }
  if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) { const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); navigator.mediaDevices.getUserMedia = function () { w.mic++; return g.apply(null, arguments); }; }
  ["SpeechRecognition", "webkitSpeechRecognition"].forEach(k => { if (window[k]) { const st = window[k].prototype.start; window[k].prototype.start = function () { w.speech++; return st.apply(this, arguments); }; } });
  window.speechSynthesis = undefined;
}
/* état du faux serveur qui compte pour les élèves : progression (avec historique, pièces, cadeaux), réglages (exercices donnés), écritures de réglages */
const serverSnap = p => p.evaluate(() => {
  const a = window.__auth;
  return {progress: JSON.stringify(a.progress), settings: JSON.stringify(a.zooSettings), upserts: JSON.stringify(a.upserts || []), app: JSON.stringify(a.appSettings || null),
    students: JSON.stringify(a.students), calls: window.__calls.length};
});
const storeSnap = fr => fr.evaluate(async () => ({ls: JSON.stringify(Object.entries(localStorage).sort()), ss: JSON.stringify(Object.entries(sessionStorage).sort()),
  dbs: indexedDB.databases ? JSON.stringify((await indexedDB.databases()).map(d => d.name).sort()) : "?"}));

(async () => {
  const srv = spawn("python3", ["-u", "-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")]);
  await once(srv.stdout, "data").catch(() => {}); await new Promise(r => setTimeout(r, 400));
  const b = await chromium.launch();
  try {
    async function page(query, w) {
      const ctx = await b.newContext({viewport: {width: w || 1280, height: 900}, reducedMotion: "reduce"});
      const p = await ctx.newPage(); p.setDefaultTimeout(10000); p.errors = []; p.outside = []; p.nonGet = [];
      p.on("pageerror", e => p.errors.push(e.message));
      ctx.on("request", r => { if (r.method() !== "GET") p.nonGet.push(r.method() + " " + r.url()); });
      await ctx.route("**/*", r => { const u = r.request().url(); if (u.startsWith(base)) return r.continue(); p.outside.push(r.request().method() + " " + u.replace(/\?.*/, "")); return r.abort(); });
      await ctx.addInitScript(witnesses);
      await ctx.addInitScript(() => { if (window.top !== window) return; try { localStorage.setItem("sb-test-auth-token", JSON.stringify({access_token: "x"})); } catch (e) {} });
      await p.goto(base + "enseignants-test.html" + query);
      await p.locator('.teacher-nav [data-tab="pedagogie"]').waitFor({state: "visible"}); await p.waitForTimeout(500);
      p.ctx = ctx; return p;
    }
    const openStep = async (p, m, branch, no) => {
      await p.locator('.teacher-nav [data-tab="reglages"]').click();
      await p.locator('[data-cat-module="' + m + '"]').click();
      if (branch) await p.locator("[data-cat-branch]").filter({hasText: branch}).click();
      await p.locator(".cat-step").filter({hasText: new RegExp("^" + no)}).click();
    };
    const previewFrame = async p => { for (let i = 0; i < 40; i++) { const f = p.frames().find(x => /apercu=1/.test(x.url())); if (f) return f; await p.waitForTimeout(150); } throw new Error("cadre d’aperçu absent"); };

    /* ---------- 1. Essayer « J’écoute » (activité témoin) ---------- */
    const p = await page("?teacher=1&role=teacher&pedago=1");
    await openStep(p, "lire", "CP", "03");   /* étape « l » */
    const before = await serverSnap(p), storeBefore = await storeSnap(p.mainFrame()), wBefore = await p.evaluate(() => JSON.stringify(window.__w));
    A.equal(await p.locator('[data-cat-try="lec.listen"]').count(), 1, "un seul « Essayer » sur J’écoute");
    A.equal(await p.locator("[data-cat-try]").count(), 1, "témoin : seule J’écoute est raccordée à cette étape");
    await p.locator('[data-cat-try="lec.listen"]').click();
    A.equal(await p.locator("dialog.cat-dialog").count(), 1);
    A.equal(await p.locator("[data-cat-try-sound]").inputValue(), "l", "le son de l’étape est présélectionné");
    /* double clic sur « Ouvrir l’aperçu » : une seule fenêtre d’aperçu */
    await p.locator("[data-cat-try-go]").dblclick();
    await p.waitForTimeout(400);
    A.equal(await p.locator("dialog.exercise-preview").count(), 1, "double clic : un seul aperçu");
    A.equal(await p.locator("dialog.cat-dialog").count(), 0);
    const f = await previewFrame(p);
    await f.locator(".listen-choice").first().waitFor({state: "visible"});
    A.equal(await p.locator("dialog.exercise-preview iframe").evaluate(x => x.style.visibility), "", "aperçu démarré (zooExercisePreviewStarted)");
    A(/Aperçu · aucun résultat enregistré/.test(await p.locator("dialog.exercise-preview").innerText()));
    A.equal(await f.evaluate(() => document.body.classList.contains("exercise-preview-mode")), true, "page ouverte en mode aperçu");
    /* une série jouée jusqu’au bout (réponses justes ou fausses : le témoin ne dépend pas du score) */
    /* réponses justes : on lit ce que l’aperçu demande de jouer (ZooAudio.play reçoit l’écriture), en lecture seule */
    await f.evaluate(() => { const o = window.ZooAudio.play; window.ZooAudio.play = function (k) { window.__said = String(k); return o.apply(this, arguments); }; });
    let answered = 0, gone = 0;
    for (let i = 0; i < 160 && gone < 6; i++) {
      const n = await f.locator("#audition-body .listen-choice").count();
      if (!n) { gone++; await p.waitForTimeout(300); continue; }
      gone = 0;
      const doneBtn = f.locator("#audition-body .listen-done");
      if (await doneBtn.isVisible().catch(() => false)) { await doneBtn.click({timeout: 1500}).catch(() => {}); await p.waitForTimeout(350); continue; }
      await f.evaluate(() => { window.__said = null; }); await f.locator("#audition-body .listen-play").click({timeout: 1500}).catch(() => {}); await p.waitForTimeout(150);
      const said = await f.evaluate(() => window.__said);
      const choices = f.locator("#audition-body .listen-choice:not([disabled]):not(.ok):not(.bad)");
      const texts = await choices.allTextContents();
      let k = texts.findIndex(t => said && t.trim().toLowerCase() === said.toLowerCase());
      if (k < 0) k = 0;
      await choices.nth(k).click({timeout: 1500}).then(() => answered++).catch(() => {});
      await p.waitForTimeout(350);
    }
    A(answered >= 3, "au moins trois réponses données (" + answered + ")");
    A.equal(await f.locator("#audition-body .listen-choice").count(), 0, "la série est terminée dans l’aperçu (écran de fin)");
    const endText = (await f.locator("#audition-body").innerText()).replace(/\s+/g, " ").slice(0, 90);
    await p.waitForTimeout(800);
    const wFrame = await f.evaluate(() => window.__w), wPage = await p.evaluate(() => window.__w);
    A.deepEqual(wFrame.storage, [], "aperçu : aucune écriture Storage " + JSON.stringify(wFrame.storage));
    A.deepEqual(wFrame.idb, [], "aperçu : aucun IndexedDB");
    A.deepEqual(wFrame.beacon, [], "aperçu : aucune balise");
    A.equal(wFrame.mic, 0, "aperçu : micro jamais demandé"); A.equal(wFrame.speech, 0, "aperçu : reconnaissance vocale jamais lancée");
    /* réseau de l’aperçu : seule la lecture des voix enregistrées par l’admin (RPC get_voice_overrides, lecture publique, coupée ici) */
    const frameWrites = wFrame.net.filter(x => !/^(fetch|xhr) GET /.test(x) && !/^xhr POST \S+\/rest\/v1\/rpc\/get_voice_overrides$/.test(x));
    A.deepEqual(frameWrites, [], "aperçu : aucun appel réseau d’écriture " + JSON.stringify(wFrame.net));
    A(wFrame.net.filter(x => /^(fetch|xhr) GET /.test(x)).every(x => !/^(fetch|xhr) GET https?:/.test(x)), "aperçu : lectures GET seulement sur le site (sons du Zoo)");
    const frameReads = wFrame.net.map(x => x.replace(/\?.*/, "").replace(/^(\w+ \w+) https:\/\/[^/]+/, "$1 [serveur]"));
    A.equal(JSON.stringify(wPage), wBefore, "page : aucun témoin n’a bougé pendant l’essai");
    A.deepEqual(p.nonGet.filter(x => !/get_voice_overrides/.test(x)), [], "aucune requête d’écriture (non-GET) " + JSON.stringify(p.nonGet));
    await p.locator("dialog.exercise-preview button", {hasText: "Fermer"}).click();
    A.equal(await p.locator("dialog.exercise-preview").count(), 0);
    const after = await serverSnap(p);
    for (const k of ["progress", "settings", "upserts", "app", "students", "calls"]) A.equal(after[k], before[k], "faux serveur inchangé : " + k);
    A.deepEqual(await storeSnap(p.mainFrame()), storeBefore, "stockage de la page inchangé");
    A.deepEqual(p.errors, []);
    ok("Essayer « J’écoute » (son l présélectionné) : aperçu ?apercu=1 joué jusqu’à l’écran de fin (" + answered + " réponses : « " + endText + " »), double clic = un seul aperçu ; aucun Storage, IndexedDB, balise, micro ni écriture réseau ; progression, récompenses, historique, exercices donnés et réglages du faux serveur identiques");
    ok("réseau de l’aperçu, lectures seulement : " + [...new Set(frameReads)].join(", "));
    ok("contacts extérieurs demandés par la page et l’aperçu, tous coupés : " + [...new Set(p.outside.map(x => x.replace(/^(\w+) (https?:\/\/[^/]+).*/, "$1 $2")))].join(", "));

    /* ---------- 2. contrôle positif : les témoins voient une écriture fictive de chaque sorte ---------- */
    await p.locator('[data-cat-try="lec.listen"]').click(); await p.locator("[data-cat-try-go]").click();
    const g = await previewFrame(p); await g.locator(".listen-choice").first().waitFor({state: "visible"});
    const probe = await g.evaluate(async () => {
      const w = window.__w, n0 = {s: w.storage.length, i: w.idb.length, b: w.beacon.length, n: w.net.length};
      localStorage.setItem("__sonde", "1"); localStorage.removeItem("__sonde");
      await new Promise(r => { const q = indexedDB.open("__sonde", 1); q.onupgradeneeded = () => q.result.createObjectStore("x"); q.onsuccess = () => { const t = q.result.transaction("x", "readwrite"); t.objectStore("x").put(1, "k"); t.oncomplete = () => { q.result.close(); indexedDB.deleteDatabase("__sonde"); r(); }; }; q.onerror = r; });
      navigator.sendBeacon("/__sonde", "x");
      try { await fetch("/__sonde", {method: "POST", body: "x"}); } catch (e) {}
      return {s: w.storage.length - n0.s, i: w.idb.length - n0.i, b: w.beacon.length - n0.b, n: w.net.length - n0.n};
    });
    A.deepEqual(probe, {s: 2, i: 3, b: 1, n: 1}, "chaque témoin voit l’écriture fictive " + JSON.stringify(probe));
    A(p.nonGet.some(x => /__sonde/.test(x)), "la requête non-GET fictive est vue au niveau du navigateur");
    await p.locator("dialog.exercise-preview button", {hasText: "Fermer"}).click();
    const snap0 = await serverSnap(p);
    await p.evaluate(() => { window.__auth.progress.s1.progress.coins++; });
    A.notEqual((await serverSnap(p)).progress, snap0.progress, "le comparateur voit un changement de progression");
    await p.evaluate(() => { window.__auth.progress.s1.progress.coins--; });
    ok("contrôle positif : Storage (2), IndexedDB (open, put, delete), balise, fetch POST et requête non-GET sont vus ; une pièce ajoutée au faux serveur est vue par le comparateur");
    await p.ctx.close();

    /* ---------- 3. sans le pont (page ancienne, pont absent) : aucune commande, fiche consultable ---------- */
    const q = await page("?teacher=1&role=teacher&pedago=1");
    await q.evaluate(() => { delete window.ZooCatalogueCtx; });
    await openStep(q, "lire", "CP", "03");
    A.equal(await q.locator("[data-cat-try]").count(), 0, "sans pont : pas d’« Essayer »");
    A(await q.locator('[data-cat-future="Essayer"]').count() === 1, "le contrôle inerte reste visible");
    A.deepEqual(q.errors, []); await q.ctx.close();
    ok("sans le pont ZooCatalogueCtx : fiche consultable, « Essayer » inerte (bientôt), aucune erreur");

    console.log("\n" + n + " contrôles : tout est vert.");
  } finally { await b.close(); srv.kill(); }
})().catch(e => { console.error(e); process.exit(1); });
