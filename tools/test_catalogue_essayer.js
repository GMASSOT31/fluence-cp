/* Catalogue A3 : « Essayer » (aperçu sans compte élève) et « Modifier » (un seul réglage existant), sur le faux serveur local.
   - Essayer : chaque activité de la matrice TRY de catalogue-enseignant.js est jouée dans l’aperçu (?apercu=1). Des témoins séparés
     comptent dans la page ET dans le cadre de l’aperçu : réseau / API (fetch, XHR, WebSocket, requêtes non-GET), Storage (local et session),
     IndexedDB (open, deleteDatabase, put / add / delete / clear), balises (sendBeacon), micro (getUserMedia, reconnaissance vocale).
     Progression, récompenses, historique et exercices donnés du faux serveur : identiques avant / après.
     Contrôle positif : une écriture fictive de chaque sorte est bien vue par les témoins, et le comparateur voit un changement du faux serveur.
   - Les requêtes vers l’extérieur sont coupées (aucun contact externe) et listées.
   - Modifier : le seul réglage raccordé (Séries à réussir de J’écoute) : portée, bornes, annuler, confirmer (double clic), retour, perte réseau,
     rôles (enseignant, admin, réglages non chargés), acquis des élèves dans le moteur du Zoo (son validé, son commencé).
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
    async function page(query, w, legacy) {
      const ctx = await b.newContext({viewport: {width: w || 1280, height: 900}, reducedMotion: "reduce"});
      const p = await ctx.newPage(); p.setDefaultTimeout(10000); p.errors = []; p.outside = []; p.nonGet = [];
      p.on("pageerror", e => p.errors.push(e.message));
      ctx.on("request", r => { if (r.method() !== "GET") p.nonGet.push(r.method() + " " + r.url()); });
      await ctx.route("**/*", r => { const u = r.request().url(); if (u.startsWith(base)) return r.continue(); p.outside.push(r.request().method() + " " + u.replace(/\?.*/, "")); return r.abort(); });
      await ctx.addInitScript(witnesses);
      await ctx.addInitScript(() => { if (window.top !== window) return; try { localStorage.setItem("sb-test-auth-token", JSON.stringify({access_token: "x"})); } catch (e) {} });
      await p.goto(base + "enseignants-test.html" + query);
      await p.locator('.teacher-nav [data-tab="pedagogie"]').waitFor({state: "visible"}); await p.waitForTimeout(500);
      // Tester le Catalogue, distinctement des dépendances de l'écran historique au démarrage.
      if (legacy) await p.evaluate(() => {
        delete Element.prototype.replaceChildren;
        delete HTMLDialogElement.prototype.showModal;
      });
      p.ctx = ctx; return p;
    }
    const openStep = async (p, m, branch, no) => {
      await p.locator('.teacher-nav [data-tab="reglages"]').click();
      await p.locator('[data-cat-module="' + m + '"]').click();
      if (branch) await p.locator("[data-cat-branch]").filter({hasText: branch}).click();
      await p.locator(".cat-step").filter({hasText: new RegExp("^" + no)}).click();
    };
    const previewFrame = async p => { for (let i = 0; i < 40; i++) { const f = p.frames().find(x => /apercu=1/.test(x.url())); if (f) return f; await p.waitForTimeout(150); } throw new Error("cadre d’aperçu absent"); };

    const reading = await page("?teacher=1&role=teacher&pedago=1", 375);
    await openStep(reading, "lire", "CP", "03");
    const readingInitial = await serverSnap(reading);
    for (const [activity, focus] of [["lec.read","exo"],["lec.listen","exoecoute"],["lec.write","dictee"]]) {
      await reading.locator('[data-cat-reading-edit="' + activity + '"]').click();
      const dlg = reading.locator('dialog.cat-reading-dialog[open]');
      await dlg.waitFor();
      A(await reading.locator("#pedaCatalogue").isVisible() && await reading.locator("#pedaBack").isHidden());
      A(await reading.locator("#contenuTabs").isHidden(), "aucune navigation historique");
      A.equal(await dlg.locator("#sonMid .son-block:visible").count(), 1);
      A(await dlg.locator('#sonMid [data-focus="' + focus + '"]').isVisible());
      A.equal(await dlg.locator('#sonMid [data-focus="' + focus + '"]').evaluate(x=>getComputedStyle(x).backgroundColor), "rgb(41, 39, 34)");
      A.match(await dlg.getByRole("complementary").innerText(), /son « l »/);
      A(await dlg.evaluate(x=>x.scrollWidth <= x.clientWidth + 1), "pas de débordement à 375px");
      await dlg.getByRole("button",{name:"Retour à l’étape"}).click();
      await dlg.waitFor({state:"detached"});
      A.equal(await reading.locator("#sonPanel #sonMid").count(), 1, "éditeur récupéré à la fermeture");
      A(await reading.locator('[data-cat-reading-edit="' + activity + '"]').evaluate(x=>document.activeElement===x));
    }
    await reading.locator('.teacher-nav [data-tab="reglages"]').click();
    await reading.locator('[data-cat-module="encoder"]').click();
    await reading.getByRole("button",{name:/^.*Découper le mot entendu/}).click();
    await reading.locator('[data-cat-reading-edit="lec.decomp"]').click();
    const decomp=reading.locator('dialog.cat-reading-dialog[open]');
    A.equal(await decomp.locator("#sonMid").count(),0,"pas de contenu avant le choix explicite du son");
    await decomp.getByRole("combobox",{name:"Pour quel son ?"}).selectOption("r");
    A(await decomp.locator('[data-focus="decomp"]').isVisible());
    A.match(await decomp.getByRole("complementary").innerText(),/son « r »/);
    await decomp.getByRole("combobox",{name:"Pour quel son ?"}).selectOption("l");
    A.match(await decomp.getByRole("complementary").innerText(),/son « l »/);
    A.equal(await decomp.locator("#sonMid").count(),1,"un seul éditeur après changement de son");
    await decomp.getByRole("button",{name:"Retour à l’étape"}).click();
    A.equal(await reading.locator("#sonPanel #sonMid").count(),1);
    await reading.locator('.teacher-nav [data-tab="reglages"]').click();
    await reading.locator('[data-cat-module="lire"]').click();
    await reading.getByRole("button",{name:"À partir du CP",exact:true}).click();
    await reading.locator(".cat-step").filter({hasText:/un, yn/}).click();
    await reading.locator("[data-cat-cp-progression]").click();
    const progression=reading.locator("dialog.cat-progression-dialog[open]");
    await progression.waitFor();
    A(await progression.locator(".zm-row").first().isVisible());
    A.equal(await progression.getByRole("button",{name:"Contenu",exact:true}).count(),0);
    A(await reading.locator("#pedaBack").isHidden());
    await progression.getByRole("button",{name:"Retour à l’étape"}).click();
    A.match(await reading.locator('[aria-current="true"].cat-step').innerText(),/un, yn/);
    const readingAfter = await serverSnap(reading);
    A.equal(readingAfter.settings, readingInitial.settings); A.equal(readingAfter.upserts, readingInitial.upserts);
    A.deepEqual(reading.errors, []); await reading.ctx.close();
    ok("contenu Lecture intégré à 375px : une activité, son correct, thème noir, retour au Catalogue et aucune écriture à l’ouverture");

    const order = await page("?teacher=1&role=teacher&pedago=1", 375);
    await openStep(order, "lire", "CP", "03");
    const list = order.locator("#pedaCatalogue .cat-step");
    const startCount = await list.count();
    await order.locator("[data-cat-cp-up]").click();
    await order.getByRole("status").filter({hasText:/Position protégée/}).waitFor();
    await order.getByRole("textbox",{name:"Nom du nouveau son"}).fill("Son test CP");
    await order.getByRole("button",{name:"Ajouter un son",exact:true}).click();
    A.equal(await list.count(),startCount+1);
    A.match(await list.last().innerText(),/Son test CP/);
    A.equal(await list.last().getAttribute("aria-current"),"true");
    await order.getByRole("button",{name:"Retirer « Son test CP »"}).click();
    await order.getByRole("dialog").getByRole("button",{name:"Retirer",exact:true}).click();
    A.equal(await list.count(),startCount);
    await order.getByText(/^Sons retirés \(/).click();
    await order.getByRole("button",{name:"Réactiver « Son test CP »"}).click();
    A.equal(await list.count(),startCount+1);
    A.match(await list.last().innerText(),/Son test CP/);
    A(await order.locator("#pedaBack").isHidden());
    A.deepEqual(order.errors,[]);await order.ctx.close();
    ok("progression CP : déplacement protégé refusé, ajout en fin, retrait et réactivation au même rang");

    /* Simulation de deux API absentes, pas une recette Safari réelle. */
    const old = await page("?teacher=1&role=teacher&pedago=1", 768, true);
    await openStep(old, "lire", "CP", "03");
    A(await old.locator("#pedaCatalogue").isVisible(), "Catalogue visible sans replaceChildren");
    A(await old.locator('[data-cat-try="lec.listen"]').isDisabled(), "essai sans fenêtre native indisponible");
    A(await old.locator('[data-cat-edit="lec.listen"]').isDisabled(), "réglage sans fenêtre native indisponible");
    A(await old.locator("[data-cat-legacy]").first().isVisible(), "réglages historiques encore accessibles");
    A.deepEqual(old.errors, []); await old.ctx.close();
    ok("API anciennes simulées : Catalogue consultable, commandes modales désactivées, accès historiques conservés");

    /* ---------- 1. Essayer « J’écoute » (activité témoin) ---------- */
    const p = await page("?teacher=1&role=teacher&pedago=1");
    await openStep(p, "lire", "CP", "03");   /* étape « l » */
    const before = await serverSnap(p), storeBefore = await storeSnap(p.mainFrame()), wBefore = await p.evaluate(() => JSON.stringify(window.__w));
    A.equal(await p.locator('[data-cat-try="lec.listen"]').count(), 1, "un seul « Essayer » sur J’écoute");
    A.deepEqual(await p.locator("[data-cat-try]").evaluateAll(x => x.map(b => b.dataset.catTry).sort()), ["lec.listen", "lec.phono", "lec.write"], "étape « l » : seules J’écoute, J’entends et J’encode sont raccordées");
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

    /* ---------- 1b. même preuve pour J’entends (phono) et J’encode (dictée), séries jouées jusqu’au bout avec les bonnes réponses ---------- */
    for (const T of [
      {id: "lec.phono", body: "#phono-body", item: "#phono-body .ph-pic", name: "J’entends"},
      {id: "lec.write", body: "#dictee-body", item: "#dictee-body .dic-key", name: "J’encode"}]) {
      const q = await page("?teacher=1&role=teacher&pedago=1");
      await openStep(q, "lire", "CP", "03");
      const qb = await serverSnap(q), qs = await storeSnap(q.mainFrame()), qw = await q.evaluate(() => JSON.stringify(window.__w));
      await q.locator('[data-cat-try="' + T.id + '"]').click();
      A.equal(await q.locator("[data-cat-try-sound]").inputValue(), "l", T.name + " : son de l’étape présélectionné");
      await q.locator("[data-cat-try-go]").dblclick(); await q.waitForTimeout(400);
      A.equal(await q.locator("dialog.exercise-preview").count(), 1, T.name + " : double clic = un seul aperçu");
      const fr = await previewFrame(q);
      await fr.locator(T.item).first().waitFor({state: "visible"});
      A.equal(await fr.evaluate(() => document.body.classList.contains("exercise-preview-mode")), true);
      await fr.evaluate(() => { const o = window.ZooAudio.play; window.ZooAudio.play = function (k) { if (window.__said === null) window.__said = String(k); return o.apply(this, arguments); }; });
      let good = 0, tries = 0, gone = 0;
      for (let i = 0; i < 200 && gone < 8; i++) {
        if (!(await fr.locator(T.item).count())) { gone++; await q.waitForTimeout(300); continue; }
        gone = 0;
        if (T.id === "lec.phono") {
          if (!(await fr.locator("#phono-body .ph-pic:not([disabled])").count())) { await q.waitForTimeout(250); continue; }
          /* bonne image : celle dont le mot contient le son affiché (banque ZooExo, lecture seule) */
          const k = await fr.evaluate(() => { const show = document.querySelector("#phono-body .ph-son").textContent, X = window.ZooExo, codes = [];
            Object.keys(X.PHONO_SOUNDS).forEach(id => X.PHONO_SOUNDS[id].forEach(t => { if (t[2] === show) codes.push(t[0]); }));
            const bs = [...document.querySelectorAll("#phono-body .ph-pic")];
            return bs.findIndex(b => { const pic = X.PHONO_PICS.find(x => x[1] === b.getAttribute("aria-label")); return pic && codes.some(c => pic[2].indexOf(c) >= 0); }); });
          await fr.locator("#phono-body .ph-pic").nth(Math.max(0, k)).click({timeout: 1500}).catch(() => {}); tries++; if (k >= 0) good++;
          await q.waitForTimeout(400);
        } else {
          const okb = fr.locator("#dictee-body .dic-actions .primary");
          if (await okb.isDisabled().catch(() => true) && (await fr.locator("#dictee-body .dic-cell.on").count())) { await q.waitForTimeout(250); continue; }
          if (await fr.locator("#dictee-body .dic-cell.good, #dictee-body .dic-cell.bad").count()) { await q.waitForTimeout(250); continue; }
          await fr.evaluate(() => { window.__said = null; }); await fr.locator("#dictee-body .listen-play").click({timeout: 1500}).catch(() => {}); await q.waitForTimeout(150);
          const said = String(await fr.evaluate(() => window.__said) || "").replace(/^.*:/, "").toLowerCase(), len = await fr.locator("#dictee-body .dic-cell").count();
          const keys = await fr.locator("#dictee-body .dic-key").allTextContents();
          const word = said.length === len && [...said].every(c => keys.includes(c)) ? said : keys.slice(0, len).join("");
          if (word === said) good++;
          for (const c of word) await fr.locator("#dictee-body .dic-key").filter({hasText: new RegExp("^" + c + "$")}).first().click({timeout: 1500}).catch(() => {});
          await okb.click({timeout: 1500}).catch(() => {}); tries++;
          await q.waitForTimeout(500);
        }
      }
      A(tries >= 3, T.name + " : au moins trois réponses (" + tries + ")");
      A.equal(await fr.locator(T.item).count(), 0, T.name + " : série terminée (écran de fin)");
      const endT = (await fr.locator(T.body).innerText()).replace(/\s+/g, " ").slice(0, 70);
      await q.waitForTimeout(800);
      const wf = await fr.evaluate(() => window.__w), wp = await q.evaluate(() => JSON.stringify(window.__w));
      A.deepEqual([wf.storage, wf.idb, wf.beacon, wf.mic, wf.speech], [[], [], [], 0, 0], T.name + " : aucun Storage, IndexedDB, balise, micro ni reconnaissance " + JSON.stringify(wf));
      A.deepEqual(wf.net.filter(x => !/^(fetch|xhr) GET /.test(x) && !/^xhr POST \S+\/rest\/v1\/rpc\/get_voice_overrides$/.test(x)), [], T.name + " : aucune écriture réseau " + JSON.stringify(wf.net));
      A.equal(wp, qw, T.name + " : témoins de la page inchangés");
      A.deepEqual(q.nonGet.filter(x => !/get_voice_overrides/.test(x)), [], T.name + " : aucune requête non-GET");
      await q.locator("dialog.exercise-preview button", {hasText: "Fermer"}).click();
      const qa = await serverSnap(q);
      for (const k of ["progress", "settings", "upserts", "app", "students", "calls"]) A.equal(qa[k], qb[k], T.name + " : faux serveur inchangé : " + k);
      A.deepEqual(await storeSnap(q.mainFrame()), qs, T.name + " : stockage de la page inchangé");
      A.deepEqual(q.errors, []); await q.ctx.close();
      ok("Essayer « " + T.name + " » (son l) : série jouée jusqu’au bout (" + good + " bonnes réponses sur " + tries + " : « " + endT + " »), double clic = un seul aperçu ; aucun Storage, IndexedDB, balise, micro ni écriture réseau ; faux serveur et stockage identiques");
    }

    /* ---------- 4. « Modifier » : un seul réglage existant (Séries à réussir de J’écoute), portée, bornes, annuler, confirmer, retour ---------- */
    const passesOf = pg => pg.evaluate(() => { const z = window.__auth.zooSettings; return z && z.settings && z.settings.listenCfg ? z.settings.listenCfg.passes : undefined; });
    /* compteur des enregistrements de réglages : chaque écriture de window.__auth.zooSettings par le faux serveur (upsert de teacher_zoo_settings) */
    const countSaves = pg => pg.evaluate(() => { const a = window.__auth; let v = a.zooSettings; a.__saves = 0; Object.defineProperty(a, "zooSettings", {configurable: true, get: () => v, set: x => { a.__saves++; v = x; }}); });
    const ups = pg => pg.evaluate(() => window.__auth.__saves);
    const m = await page("?teacher=1&role=teacher&pedago=1");
    await openStep(m, "lire", "CP", "03"); await countSaves(m);
    const m0 = await serverSnap(m), u0 = await ups(m);
    A.equal(await m.locator('[data-cat-edit="lec.listen"]').count(), 1, "« Modifier » sur J’écoute seulement");
    A.equal(await m.locator("[data-cat-edit]").count(), 1);
    await m.locator('[data-cat-edit="lec.listen"]').click();
    const dlg = m.locator("dialog.cat-dialog");
    A(/Portée : vos classes qui suivent vos réglages/.test(await dlg.innerText()), "portée écrite");
    A(/de 1 à 10, 2 par défaut/.test(await dlg.innerText()), "bornes écrites");
    A(/Acquis gardés/.test(await dlg.innerText()), "acquis expliqués");
    const val = m.locator("[data-cat-edit-value]");
    A.equal(await val.inputValue(), "2"); A(await m.locator("[data-cat-edit-ok]").isDisabled(), "Confirmer inactif tant que rien ne change");
    /* bornes */
    await val.fill("0"); await val.dispatchEvent("change"); A.equal(await val.inputValue(), "1", "0 ramené à 1");
    A(await dlg.getByRole("button", {name: "Une série de moins"}).isDisabled(), "− inactif à 1");
    await val.fill("25"); await val.dispatchEvent("change"); A.equal(await val.inputValue(), "10", "25 ramené à 10");
    A(await dlg.getByRole("button", {name: "Une série de plus"}).isDisabled(), "+ inactif à 10");
    /* annuler : rien n’est écrit */
    await val.fill("4"); await val.dispatchEvent("change");
    await m.locator("[data-cat-edit-cancel]").click();
    A.equal(await dlg.count(), 0); await m.waitForTimeout(1600);
    A.equal(await ups(m), u0, "Annuler : aucun enregistrement"); A.equal(await m.locator("#lxPasses").inputValue(), "2", "Annuler : le champ existant n’a pas bougé");
    ok("Modifier (J’écoute) : portée, bornes 1 à 10 (0 → 1, 25 → 10, − / + bloqués aux bornes), « Annuler » n’écrit rien");
    /* confirmer en double clic : un seul enregistrement */
    await m.locator('[data-cat-edit="lec.listen"]').click();
    await dlg.getByRole("button", {name: "Une série de plus"}).click();
    A.equal(await val.inputValue(), "3");
    await m.locator("[data-cat-edit-ok]").dblclick();
    await m.locator("[data-cat-edit-msg]").filter({hasText: "✓ Enregistré"}).waitFor();
    A.equal(await ups(m), u0 + 1, "double clic : un seul enregistrement");
    A.equal(await passesOf(m), 3, "réglage du compte : 3 séries");
    A.equal(await m.locator("#lxPasses").inputValue(), "3", "même valeur dans Critères de réussite (champ existant)");
    const m1 = await serverSnap(m);
    for (const k of ["progress", "students", "app"]) A.equal(m1[k], m0[k], "inchangé après Confirmer : " + k);
    const s0 = JSON.parse(m0.settings).settings, s1 = JSON.parse(m1.settings).settings;
    A.deepEqual(s1.assign, s0.assign, "exercices donnés inchangés");
    const strip = o => { const x = JSON.parse(JSON.stringify(o)); if (x.listenCfg) delete x.listenCfg.passes; if (x.listenCfg && !Object.keys(x.listenCfg).length) delete x.listenCfg; return x; };
    /* clés déjà enregistrées : inchangées (sauf listenCfg.passes) ; le reste = ce qu’écrit déjà l’enregistrement automatique (vérifié plus bas contre le même geste fait à la main) */
    { const a = strip(s1), b = strip(s0); for (const k of Object.keys(b)) A.deepEqual(a[k], b[k], "clé déjà enregistrée inchangée : " + k); }
    /* retour à la valeur d’avant */
    await m.locator("[data-cat-edit-undo]").click();
    await m.locator("[data-cat-edit-msg]").filter({hasText: "✓ Enregistré : 2"}).waitFor();
    A.equal(await passesOf(m), 2, "↩ Revenir à 2"); A.equal(await ups(m), u0 + 2);
    await m.locator("[data-cat-edit-close]").click(); A.equal(await dlg.count(), 0);
    /* témoin : le même passage à 3 fait à la main dans le champ existant (Critères de réussite) écrit exactement la même chose */
    await m.evaluate(() => { const f = document.getElementById("lxPasses"); f.value = "3"; f.dispatchEvent(new Event("change")); });
    await m.waitForFunction(() => window.__auth.zooSettings.settings.listenCfg.passes === 3);
    await m.waitForTimeout(800);
    const vol = o => { const x = JSON.parse(JSON.stringify(o)); delete x.ts; delete x.updated_at; return x; };
    A.deepEqual(vol(JSON.parse((await serverSnap(m)).settings).settings), vol(s1), "Confirmer = même écriture que le champ existant");
    await m.evaluate(() => { const f = document.getElementById("lxPasses"); f.value = "2"; f.dispatchEvent(new Event("change")); });
    await m.waitForFunction(() => window.__auth.zooSettings.settings.listenCfg.passes === 2); await m.waitForTimeout(800);
    A.equal(await ups(m), u0 + 4);
    A.deepEqual(m.errors, []);
    ok("Confirmer (double clic) : un seul enregistrement, listenCfg.passes = 3, clés déjà enregistrées inchangées, même écriture que le champ existant fait à la main (progression, élèves, exercices donnés, modèle admin inchangés) ; « ↩ Revenir à 2 » rétablit");
    /* perte réseau : non enregistré, nouvel essai automatique ; « Annuler la modification » ramène la valeur d’avant */
    await m.evaluate(() => { window.__auth.zooFail = 1; });
    await m.locator('[data-cat-edit="lec.listen"]').click();
    await val.fill("5"); await val.dispatchEvent("change"); await m.locator("[data-cat-edit-ok]").click();
    await m.locator("[data-cat-edit-msg]").filter({hasText: "Non enregistré"}).waitFor();
    A.equal(await passesOf(m), 2, "rien d’écrit pendant la coupure");
    await m.locator("[data-cat-edit-revert]").click();
    await m.locator("[data-cat-edit-msg]").filter({hasText: "✓ Enregistré"}).waitFor({timeout: 15000});
    A.equal(await passesOf(m), 2, "valeur d’avant gardée");
    const afterCancelUpserts = await ups(m);
    await m.waitForTimeout(5600);
    A.equal(await passesOf(m), 2, "Valeur toujours inchangée après l’ancienne échéance");
    A.equal(await ups(m), afterCancelUpserts, "Pas de sauvegarde retardée après annulation");
    A.equal(await m.locator("#lxPasses").inputValue(), "2");
    await m.locator("[data-cat-edit-close]").click();
    /* coupure puis retour du réseau sans rien toucher : le nouvel essai automatique enregistre la valeur choisie */
    await m.evaluate(() => { window.__auth.zooFail = 1; });
    await m.locator('[data-cat-edit="lec.listen"]').click();
    await val.fill("3"); await val.dispatchEvent("change"); await m.locator("[data-cat-edit-ok]").click();
    await m.locator("[data-cat-edit-msg]").filter({hasText: "Non enregistré"}).waitFor();
    await m.locator("[data-cat-edit-msg]").filter({hasText: "nouvel essai : 3"}).waitFor({timeout: 15000});
    A.equal(await passesOf(m), 3, "nouvel essai réussi");
    await m.keyboard.press("Escape"); A.equal(await dlg.count(), 0, "Échap ferme la fenêtre après l’enregistrement");
    const mEnd = await serverSnap(m); A.equal(mEnd.progress, m0.progress, "progression jamais touchée");
    A.deepEqual(m.errors, []); await m.ctx.close();
    ok("perte réseau : « Non enregistré », rien d’écrit, « Annuler la modification » garde 2 ; sans geste, le nouvel essai automatique enregistre 3 et le dit");

    /* ---------- 5. rôles : admin (même champ, ses réglages seulement, jamais le modèle des nouveaux comptes) ; réglages non chargés = refus ---------- */
    const ad = await page("?role=admin&pedago=1");
    await openStep(ad, "lire", "CP", "03");
    const a0 = await serverSnap(ad);
    await ad.locator('[data-cat-edit="lec.listen"]').click();
    await ad.locator("dialog.cat-dialog").getByRole("button", {name: "Une série de plus"}).click();
    await ad.locator("[data-cat-edit-ok]").click();
    await ad.locator("[data-cat-edit-msg]").filter({hasText: "✓ Enregistré"}).waitFor();
    A.equal(await passesOf(ad), 3);
    A.equal((await serverSnap(ad)).app, a0.app, "admin : app_settings (modèle des nouveaux comptes) inchangé");
    A.deepEqual(ad.errors, []); await ad.ctx.close();
    const ko = await page("?teacher=1&role=teacher&pedago=1&reglagesko=1");
    await openStep(ko, "lire", "CP", "03"); await countSaves(ko);
    const kb = ko.locator('[data-cat-edit="lec.listen"]');
    A(await kb.isDisabled(), "réglages non chargés : « Modifier » refusé");
    A(/pas chargés/.test(await ko.locator('.cat-act[data-cat-act="lec.listen"]').innerText()), "raison affichée");
    await kb.click({force: true}).catch(() => {}); await ko.waitForTimeout(1500);
    A.equal(await ko.locator("dialog.cat-dialog").count(), 0, "aucune fenêtre ouverte"); A.equal(await ups(ko), 0, "aucun enregistrement");
    A.deepEqual(ko.errors, []); await ko.ctx.close();
    ok("rôles : l’admin a le même champ et n’écrit que ses réglages (modèle des nouveaux comptes inchangé) ; réglages non chargés (?reglagesko=1) = « Modifier » refusé avec la raison, aucune écriture");

    /* ---------- 6. acquis des élèves (moteur du Zoo, faux serveur élève) : son validé gardé, son commencé gardé ---------- */
    for (const [n, want] of [[3, {voy: true, l: false, lPasses: 1}], [1, {voy: true, l: true, lPasses: 1}], [2, {voy: true, l: false, lPasses: 1}]]) {
      const ctx = await b.newContext({reducedMotion: "reduce"}), z = await ctx.newPage(); z.errors = []; z.on("pageerror", e => z.errors.push(e.message));
      await ctx.route("**/*", r => r.request().url().startsWith(base) ? r.continue() : r.abort());
      await z.addInitScript(k => { window.speechSynthesis = undefined; window.__progressFixture = {listen: {passes: {voy: 2, voy2: 2, l: 1}, done: {voy: true, voy2: true}, tries: 5}}; window.__teacherSettingsFixture = {listenCfg: {passes: k}}; }, n);
      await z.goto(base + "zoo-test.html?sanscadeau=1"); await z.waitForFunction(k => window.__t && window.__t.data && window.__t.data.listenCfg && window.__t.data.listenCfg.passes === k && window.__t.data.sel && (window.__t.listenMine(window.__t.data.sel.sid).passes || {}).l === 1, n, {timeout: 15000}); await z.waitForTimeout(500);
      const got = await z.evaluate(() => { const t = window.__t, sid = t.data.sel.sid, L = t.listenMine(sid), d = id => !!L.done[id] || (L.passes[id] || 0) >= t.listenNeed(id); return {cfg: t.data.listenCfg.passes, voy: d("voy"), l: d("l"), lPasses: L.passes.l, ou: t.listenNeed("ou")}; });
      A.equal(got.cfg, n); A.equal(got.voy, want.voy, "son validé reste validé (" + n + ")"); A.equal(got.l, want.l, "son commencé (" + n + ")"); A.equal(got.lPasses, want.lPasses, "séries réussies gardées (" + n + ")");
      A.equal(got.ou, n + 1, "à partir de r : une série de plus");
      A.deepEqual(z.errors, []); await ctx.close();
    }
    ok("acquis (moteur du Zoo) : son « voy » validé reste validé à 3 séries ; son commencé « l » (1 série) garde sa série, validé seulement si on baisse à 1 ; « ou » (après r) = réglage + 1");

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
