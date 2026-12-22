/* Catalogue › Apprendre à lire › À partir du CP (lot 2, 21/12/2026) : faux serveurs locaux, comptes fictifs, aucune écriture réelle.
   1) À gauche : la progression des sons de l’enseignant (pas la liste de référence) ; un son retiré n’est pas dans la liste active
      (cas signalé : « er, ez, es » qui réapparaissait), il est dans « Étapes retirées ».
   2) ↑ ↓ : ordre enregistré dans settings.sounds, place protégée (🔒) pour un son déjà commencé par un élève, son retiré qui garde son rang.
   3) ✕ / ↩ Remettre : rien n’est supprimé (son, contenu, résultats), le son retrouve sa place.
   4) À droite : roue crantée (réglages réels, portée « tous les sons »), « ▶ Essayer » et « Modifier le contenu » sur le son choisi.
   5) Élève : suit le nouvel ordre, saute les sons retirés, réussites attachées au bon son après déplacement, retrait et remise.
   6) Téléphone 375 × 667.
   Lancer : python3 tools/build_test_pages.py && node tools/test_catalogue_cp.js   (CAPTURES=dossier pour les images) */
const {chromium} = require("playwright"), {spawn} = require("child_process"), path = require("path"), fs = require("fs"), A = require("assert");
const port = 8879, base = "http://127.0.0.1:" + port + "/", sleep = ms => new Promise(r => setTimeout(r, ms));
let n = 0; const ok = t => console.log("OK " + (++n) + " " + t);
const SHOTS = process.env.CAPTURES || "";
const shot = async (p, name, o) => { if (SHOTS) { fs.mkdirSync(SHOTS, {recursive: true}); await p.screenshot(Object.assign({path: path.join(SHOTS, name + ".png")}, o || {})); } };

(async () => {
  const srv = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")], {stdio: "ignore"});
  await sleep(800);
  const b = await chromium.launch();
  try {
    async function teacher(query, w, h) {
      const ctx = await b.newContext({viewport: {width: w || 1280, height: h || 900}, reducedMotion: "reduce", hasTouch: !!w && w < 600});
      const p = await ctx.newPage(); p.setDefaultTimeout(10000); p.errors = []; p.outside = [];
      p.on("pageerror", e => p.errors.push(e.message));
      await ctx.route("**/*", r => { const u = r.request().url(); if (u.startsWith(base)) return r.continue(); p.outside.push(r.request().method() + " " + u.replace(/\?.*/, "")); return r.abort(); });
      await ctx.addInitScript(() => { if (window.top !== window) return; try { localStorage.setItem("sb-test-auth-token", JSON.stringify({access_token: "x"})); } catch (e) {} });
      await p.goto(base + "enseignants-test.html" + query);
      await p.locator('.teacher-nav [data-tab="pedagogie"]').waitFor({state: "visible"}); await sleep(500);
      /* compteur des enregistrements de réglages (upsert de teacher_zoo_settings par le faux serveur) */
      await p.evaluate(() => { const a = window.__auth; let v = a.zooSettings; a.__saves = 0; Object.defineProperty(a, "zooSettings", {configurable: true, get: () => v, set: x => { a.__saves++; v = x; }}); });
      p.saves = () => p.evaluate(() => window.__auth.__saves);
      p.sounds = () => p.evaluate(() => { const z = window.__auth.zooSettings; return z && z.settings && z.settings.sounds ? JSON.parse(JSON.stringify(z.settings.sounds)) : null; });
      p.settings = () => p.evaluate(() => JSON.parse(JSON.stringify(window.__auth.zooSettings.settings)));
      p.snap = () => p.evaluate(() => ({progress: JSON.stringify(window.__auth.progress), students: JSON.stringify(window.__auth.students), app: JSON.stringify(window.__auth.appSettings || null)}));
      p.cp = async () => {
        await p.locator('.teacher-nav [data-tab="reglages"]').click();
        await p.locator('[data-cat-module="lire"]').click();
        await p.locator(".cat-step-line").first().waitFor();
        await p.waitForFunction(() => window.ZooCatalogueCtx().cpSounds().known); await sleep(250);
      };
      /* la liste de gauche : [identifiant du son, numéro affiché, libellé, cadenas, ↑ ↓ ✕ utilisables] */
      p.list = () => p.evaluate(() => [...document.querySelectorAll("#pedaCatalogue .cat-scroller > *")].map(l => { const s = l.matches(".cat-step") ? l : l.querySelector(".cat-step"), t = k => { const x = l.querySelector('[data-cat-cp-tool="' + k + '"]'); return x ? !x.disabled : null; };
        return {id: s.dataset.catStep.replace(/^.*\./, ""), no: s.querySelector(".cat-no").textContent, name: s.children[1].textContent, lock: !!s.dataset.locked, up: t("up"), down: t("down"), retire: t("retire")}; }));
      /* J’écoute, J’entends et J’encode sont rangés dans « Activités complémentaires » : on l’ouvre */
      p.extras = async () => { const d = p.locator("details.cat-cp-extras").locator("visible=true").first(); if (await d.count() && (await d.getAttribute("open")) === null) { await d.locator("summary").click(); await sleep(150); } };
      p.ids = async () => (await p.list()).map(x => x.id);
      p.retired = () => p.evaluate(() => [...document.querySelectorAll("[data-cat-cp-restore]")].map(x => x.dataset.catCpRestore));
      p.tool = async (kind, id) => { await p.locator('[data-cat-cp-tool="' + kind + '"][data-cat-cp-key="' + id + '"]').click(); await p.waitForFunction(() => !/Vérification/.test(document.querySelector("[data-cat-cp-msg]").textContent)); await sleep(150); return p.locator("[data-cat-cp-msg]").innerText(); };
      p.restore = async id => { await p.locator('[data-cat-cp-restore="' + id + '"]').click(); await p.waitForFunction(() => !/Vérification/.test(document.querySelector("[data-cat-cp-msg]").textContent)); await sleep(150); return p.locator("[data-cat-cp-msg]").innerText(); };
      return p;
    }
    async function student(settings, progress, name) {
      const ctx = await b.newContext({viewport: {width: 1024, height: 768}, reducedMotion: "reduce"});
      await ctx.route("**/*", r => r.request().url().startsWith(base) ? r.continue() : r.abort());
      const p = await ctx.newPage(); p.setDefaultTimeout(12000); p.errors = []; p.on("pageerror", e => p.errors.push(e.message));
      await p.addInitScript(a => { window.speechSynthesis = undefined; window.__teacherSettingsFixture = a.settings; window.__progressFixture = a.progress; }, {settings, progress: progress || {}});
      await p.goto(base + "zoo-test.html?sanscadeau=1&eleve=" + (name || "lina"));
      await p.waitForFunction(() => window.__t && __t.getSes() && __t.getSes().sid && __t.getData().sounds && document.querySelector(".go-next"));
      await sleep(300);
      p.state = () => p.evaluate(() => { const sid = __t.getSes().sid, D = __t.getData(), M = __t.mission(sid);
        return {order: D.sounds.map(x => x.id), catalog: D.phonemeCatalog.map(x => x.id + (x.retired ? "-" : "")), mission: M.sound ? M.sound.id : null, kind: M.kind,
          done: id => 0, heard: D.sounds.concat(D.phonemeCatalog.filter(x => x.retired)).filter(x => __t.phonoDone(sid, x.id)).map(x => x.id), title: (document.querySelector(".ms-title") || document.querySelector(".home-hero") || document.body).innerText.slice(0, 120)}; });
      return p;
    }

    /* ================= 1. LISTE RÉELLE ================= */
    const REF = await (async () => { const p = await teacher("?teacher=1&role=teacher&pedago=1"); const r = await p.evaluate(() => window.ZooCatalogueRegistre.module("lire").branches.filter(x => x.level === "cp")[0].steps.map(x => x.name)); await p.context().close(); return r; })();
    A.equal(REF.length, 48); A.ok(REF.includes("er, ez, es") && REF.includes("é et è"), "la liste de référence (figée) contient toujours les 48 sons");
    const t = await teacher("?teacher=1&role=teacher&pedago=1&retirevoy2=1");
    await t.cp();
    let L = await t.list();
    const saved0 = await t.sounds();
    A.deepEqual(L.map(x => x.id), saved0.filter(x => !x.retired).map(x => x.id), "à gauche : exactement les sons actifs des réglages de l’enseignant, dans leur ordre");
    A.equal(L.length, 47); A.ok(!L.some(x => x.id === "voy2" || x.name === "é et è"), "un son retiré du parcours n’est pas dans la liste active");
    A.deepEqual(await t.retired(), ["voy2"], "il est rangé dans « Étapes retirées »");
    A.deepEqual(L.map(x => x.no), L.map((x, i) => String(i + 1).padStart(2, "0")), "numéros continus, sans trou");
    A.ok(/47 entrées/.test(await t.locator(".cat-pane").first().innerText()));
    A.equal(await t.locator('[data-cat-future="ordre"]').count(), 0, "plus de « Modifier l’ordre · bientôt »");
    const snap0 = await t.snap(), saves0 = await t.saves();
    ok("liste de gauche = progression réelle de l’enseignant (47 sons actifs, « é et è » retiré absent de la liste et rangé dans « Étapes retirées ») ; la liste de référence figée (48) n’est plus affichée");

    /* ================= 2. ORDRE ================= */
    const locked = L.filter(x => x.lock).map(x => x.id);
    A.ok(locked.length >= 3 && locked.includes("l"), "sons déjà commencés par des élèves fictifs : 🔒 (" + locked.join(" ") + ")");
    L.filter(x => x.lock).forEach(x => A.deepEqual([x.up, x.down], [false, false], "🔒 " + x.id + " : ↑ ↓ inactifs"));
    const firstFree = L.find(x => !x.lock);
    A.equal(firstFree.up, false, "le premier son libre ne peut pas passer devant un son protégé");
    A.ok(/déjà été commencé par un élève/.test(await t.locator('[data-cat-cp-tool="up"][data-cat-cp-key="' + firstFree.id + '"]').getAttribute("title")), "la raison est écrite");
    /* refus côté pont même si le bouton est forcé : rien n’est écrit */
    const forced = await t.evaluate(() => window.ZooCatalogueCtx().cpMove("l", 1));
    A.equal(forced.ok, false); A.ok(forced.locked && /Place protégée/.test(forced.msg)); A.equal(await t.saves(), saves0, "refus : aucun enregistrement");
    A.deepEqual(await t.ids(), L.map(x => x.id), "refus : ordre inchangé");
    /* monter « ou » : d, g, ou → d, ou, g ; l’étape choisie reste choisie */
    await t.locator('[data-cat-step$=".ou"]').click();
    A.equal(await t.locator("#catStepHeading").innerText(), "ou");
    let msg = await t.tool("up", "ou");
    A.ok(/^✓ Son monté/.test(msg), msg);
    let ids = await t.ids(), at = ids.indexOf("ou");
    A.deepEqual(ids.slice(at - 1, at + 2), ["d", "ou", "g"], "ou est monté d’un rang");
    A.equal(await t.locator("#catStepHeading").innerText(), "ou", "l’étape choisie est suivie par son son, pas par son rang");
    A.equal(await t.locator('.cat-step[aria-current="true"]').getAttribute("data-cat-step"), "lire.a-partir-du-cp.ou");
    A.equal(await t.saves(), saves0 + 1, "un seul enregistrement");
    let saved = await t.sounds();
    A.deepEqual(saved.filter(x => !x.retired).map(x => x.id), ids, "settings.sounds suit l’ordre affiché");
    A.deepEqual(saved.map(x => x.id).sort(), saved0.map(x => x.id).sort(), "aucun son ajouté ni perdu");
    A.ok(saved.find(x => x.id === "voy2").retired, "le son retiré reste retiré");
    A.equal(await t.locator("#soundOrderList .sound-chip").evaluateAll(l => l.map(x => x.dataset.id).join(" ")), saved.map(x => x.id).join(" "), "l’ancien écran « Progression des sons » montre le même ordre");
    msg = await t.tool("down", "ou"); A.ok(/^✓ Son descendu/.test(msg), msg);
    A.deepEqual(await t.ids(), L.map(x => x.id), "↓ ramène l’ordre de départ");
    msg = await t.tool("up", "ou"); A.ok(/^✓/.test(msg));
    ok("↑ ↓ : « ou » monté (d, ou, g), un seul enregistrement dans settings.sounds, étape choisie conservée ; son déjà commencé par un élève = place protégée 🔒 (boutons inactifs avec la raison, refus du pont sans écriture)");

    /* ================= 3. RETRAIT / REMISE ================= */
    const before = await t.settings();
    msg = await t.tool("retire", "er");
    A.ok(/retiré du parcours/.test(msg) && /gardés/.test(msg), msg);
    ids = await t.ids();
    A.ok(!ids.includes("er"), "« er, ez, es » retiré : plus dans la liste active"); A.equal(ids.length, 46);
    A.deepEqual((await t.retired()).sort(), ["er", "voy2"]);
    saved = await t.sounds();
    A.equal(saved.find(x => x.id === "er").retired, true); A.equal(saved.find(x => x.id === "er").label, "er, ez, es", "le son n’est pas supprimé");
    A.equal(saved.findIndex(x => x.id === "er"), before.sounds.findIndex(x => x.id === "er"), "il garde son rang");
    let now = await t.settings();
    for (const k of Object.keys(before)) if (k !== "sounds") A.deepEqual(now[k], before[k], "retrait : réglage inchangé : " + k);
    let s1 = await t.snap(); A.equal(s1.progress, snap0.progress, "retrait : résultats des élèves inchangés"); A.equal(s1.students, snap0.students);
    /* il ne revient pas : autre rubrique, retour, accueil du Catalogue, recherche */
    await t.locator('.teacher-nav [data-tab="pedagogie"]').click(); await t.cp();
    A.ok(!(await t.ids()).includes("er"), "retour dans la rubrique : toujours absent");
    await t.cp();
    A.ok(!(await t.ids()).includes("er"), "Catalogue rouvert : toujours absent"); A.ok(!(await t.locator(".cat-scroller").innerText()).includes("er, ez, es"));
    /* un son voisin franchit le son retiré, qui garde son rang */
    msg = await t.tool("up", "fr"); A.ok(/^✓/.test(msg), msg);
    saved = await t.sounds(); at = saved.findIndex(x => x.id === "er");
    A.deepEqual(saved.slice(at - 1, at + 2).map(x => x.id + (x.retired ? "-" : "")), ["fr", "er-", "ai"], "« fr » passe devant « ai » ; « er » (retiré) n’a pas bougé");
    /* remise */
    msg = await t.restore("er");
    A.ok(/remis dans le parcours, à sa place/.test(msg), msg);
    ids = await t.ids(); at = ids.indexOf("er");
    A.deepEqual(ids.slice(at - 1, at + 2), ["fr", "er", "ai"], "remis : il retrouve sa place"); A.equal(ids.length, 47);
    A.deepEqual(await t.retired(), ["voy2"]);
    saved = await t.sounds(); A.ok(!saved.find(x => x.id === "er").retired && saved.find(x => x.id === "er").since > 0, "remis : actif, date de remise notée (pas de rattrapage automatique)");
    s1 = await t.snap(); A.equal(s1.progress, snap0.progress, "remise : résultats des élèves inchangés"); A.equal(s1.app, snap0.app, "modèle des nouveaux comptes inchangé");
    /* le contenu du son n’a pas été touché : « Modifier le contenu » l’ouvre toujours */
    await t.locator('[data-cat-step$=".er"]').click();
    await t.locator('[data-cat-reading-edit="lec.read"]').click();
    let dlg = t.locator("dialog.cat-reading-dialog");
    A.ok(/Son « er, ez, es »/.test(await dlg.innerText()), "contenu du son remis");
    await dlg.getByRole("button", {name: "Retour à l’étape"}).click();
    await shot(t, "cp-liste-ordinateur");
    ok("✕ retire « er, ez, es » sans rien supprimer (rang, libellé, autres réglages et résultats gardés), il ne revient pas dans la liste active ; un voisin le franchit sans le déplacer ; « ↩ Remettre » le replace au même endroit");

    /* ================= 4. COLONNE DE DROITE ================= */
    await t.locator('[data-cat-step$=".ou"]').click(); await t.extras();
    A.deepEqual(await t.locator("[data-cat-edit]").evaluateAll(l => l.map(x => x.dataset.catEdit + ":" + x.textContent).sort()), ["lec.listen:⚙", "lec.read:⚙", "lec.write:⚙"], "roue crantée sur les activités qui ont de vrais réglages");
    A.equal(await t.locator('.cat-act[data-cat-act="lec.phono"] [data-cat-edit], .cat-act[data-cat-act="lec.compr"] [data-cat-edit]').count(), 0, "pas de roue sans réglage (J’entends, Je comprends)");
    A.equal(await t.locator(".cat-act button").filter({hasText: /^✏️ Modifier$/}).count(), 0, "plus de bouton générique « Modifier »");
    A.deepEqual(await t.locator("[data-cat-try]").evaluateAll(l => l.map(x => x.dataset.catTry).sort()), ["lec.listen", "lec.phono", "lec.write"], "« ▶ Essayer » gardé là où il fonctionne");
    A.deepEqual(await t.locator("[data-cat-reading-edit]").evaluateAll(l => l.map(x => x.dataset.catReadingEdit).sort()), ["lec.listen", "lec.read", "lec.write"], "« Modifier le contenu » gardé, distinct de la roue");
    /* roue de J’encode : portée, écriture au même endroit que « Critères de réussite » */
    const sv = await t.saves();
    await t.locator('[data-cat-edit="lec.write"]').click();
    dlg = t.locator("dialog.cat-dialog");
    A.ok(/Portée : tous les sons de votre progression/.test(await dlg.innerText()) && /pas propres à l’étape « ou »/.test(await dlg.innerText()), "portée : tous les sons, pas l’étape");
    A.deepEqual(await dlg.locator("[data-cat-edit-value]").evaluateAll(l => l.map(x => x.dataset.catEditValue + "=" + x.value)), ["syl=" + (await t.locator("#dicSylN").inputValue()), "words=" + (await t.locator("#dicWordN").inputValue()), "maxErrors=0", "passes=1", "coins=2"], "valeurs réelles des champs existants");
    A.ok(await dlg.locator("[data-cat-edit-ok]").isDisabled(), "Confirmer inactif tant que rien ne change");
    await dlg.getByRole("button", {name: "Erreurs permises par série : un de plus"}).click();
    await shot(t, "cp-roue-ordinateur");
    await dlg.locator("[data-cat-edit-ok]").click();
    await dlg.locator("[data-cat-edit-msg]").filter({hasText: "✓ Enregistré : 1 erreur permise"}).waitFor();
    A.equal((await t.settings()).dictee.maxErrors, 1, "settings.dictee.maxErrors = 1 (réglage commun)"); A.equal(await t.locator("#dicErr").inputValue(), "1", "même champ que « Critères de réussite »");
    A.equal(await t.saves(), sv + 1);
    await dlg.locator("[data-cat-edit-undo]").click();
    await dlg.locator("[data-cat-edit-msg]").filter({hasText: "✓ Enregistré : 0 erreur permise"}).waitFor();
    A.equal((await t.settings()).dictee.maxErrors, 0, "↩ revient à 0");
    await dlg.locator("[data-cat-edit-close]").click();
    /* roue de Je décode : objectifs de vitesse */
    await t.locator('[data-cat-edit="lec.read"]').click();
    A.deepEqual(await dlg.locator("[data-cat-edit-value]").evaluateAll(l => l.map(x => x.dataset.catEditValue)), ["s", "m", "t"]);
    const thrM = Number(await t.locator("#thrM").inputValue());
    await dlg.getByRole("button", {name: "Mots lus par minute pour réussir : un de plus", exact: true}).click();
    await dlg.locator("[data-cat-edit-ok]").click();
    await dlg.locator("[data-cat-edit-msg]").filter({hasText: "✓ Enregistré : " + (thrM + 1) + " mots par minute"}).waitFor();
    A.equal((await t.settings()).thr.m, thrM + 1, "settings.thr.m"); A.equal(await t.locator("#thrM").inputValue(), String(thrM + 1));
    await dlg.locator("[data-cat-edit-undo]").click(); await dlg.locator("[data-cat-edit-msg]").filter({hasText: "✓ Enregistré : " + thrM + " mots"}).waitFor();
    await dlg.locator("[data-cat-edit-cancel], [data-cat-edit-close]").first().click();
    /* « Modifier le contenu » et « ▶ Essayer » : toujours le son choisi, même déplacé */
    for (const [act, focus] of [["lec.read", "exo"], ["lec.listen", "exoecoute"], ["lec.write", "dictee"]]) {
      await t.locator('[data-cat-reading-edit="' + act + '"]').click();
      const rd = t.locator("dialog.cat-reading-dialog");
      A.ok(/Son « ou »/.test(await rd.innerText()), act + " : contenu du son « ou »");
      A.equal(await rd.locator(".cat-reading-body").getAttribute("data-reading-focus"), focus);
      await rd.getByRole("button", {name: "Retour à l’étape"}).click();
      A.equal(await t.locator("#catStepHeading").innerText(), "ou", "retour à la même étape");
    }
    await t.locator('[data-cat-try="lec.phono"]').click();
    A.equal(await t.locator("[data-cat-try-sound]").inputValue(), "ou", "Essayer : le son de l’étape est présélectionné");
    A.ok(!(await t.locator("[data-cat-try-sound] option").evaluateAll(l => l.map(x => x.value))).includes("voy2"), "Essayer : pas de son retiré dans le choix");
    const progB = (await t.snap()).progress;
    await t.locator("[data-cat-try-go]").click();
    await t.locator("dialog.exercise-preview iframe").waitFor();
    const fr = await (async () => { for (let i = 0; i < 40; i++) { const f = t.frames().find(x => /apercu=1/.test(x.url())); if (f) return f; await sleep(150); } throw new Error("cadre d’aperçu absent"); })();
    await fr.locator("body").waitFor(); await sleep(800);
    await t.locator("dialog.exercise-preview button", {hasText: "Fermer"}).click();
    A.equal((await t.snap()).progress, progB, "Essayer : aucun résultat écrit"); A.equal(await t.locator("#catStepHeading").innerText(), "ou");
    /* « h » : pas d’écoute, mais sa lecture et sa dictée s’ouvrent bien sur « h » */
    await t.locator('[data-cat-step$=".h"]').click();
    A.deepEqual(await t.locator("[data-cat-reading-edit]").evaluateAll(l => l.map(x => x.dataset.catReadingEdit).sort()), ["lec.read"]);
    await t.locator('[data-cat-reading-edit="lec.read"]').click();
    A.ok(/Son « h »/.test(await t.locator("dialog.cat-reading-dialog").innerText()));
    await t.locator("dialog.cat-reading-dialog").getByRole("button", {name: "Retour à l’étape"}).click();
    A.deepEqual(t.errors, []); A.deepEqual(t.outside.filter(x => !/^GET /.test(x) && !/\/rpc\/get_voice_overrides$/.test(x)), [], "aucune écriture hors du faux serveur (seule la lecture publique des voix part de l’aperçu, coupée ici) " + JSON.stringify(t.outside.filter(x => !/^GET /.test(x))));
    ok("à droite : roue crantée sur J’écoute, J’encode et Je décode seulement (réglages existants, portée « tous les sons » écrite, même enregistrement que « Critères de réussite », retour possible) ; « ▶ Essayer » et « Modifier le contenu » ouvrent le son choisi (« ou » déplacé, « h »)");

    /* ================= 5. ÉLÈVE ================= */
    /* réglages réellement enregistrés par l’enseignant : « ou » avant « g », « fr » avant « er » avant « ai », « é et è » retiré */
    const S1 = {sounds: await t.sounds(), reward: false};
    const act1 = S1.sounds.filter(x => !x.retired).map(x => x.id);
    const P = {phono: {passes: {}, done: {g: 1, er: 1}, tries: {}}};
    let e = await student(S1, P), st = await e.state();
    A.deepEqual(st.order, act1, "élève : même ordre que l’enseignant");
    A.ok(st.order.indexOf("ou") < st.order.indexOf("g") && st.order.indexOf("fr") < st.order.indexOf("er"), "élève : nouvel ordre suivi");
    A.ok(!st.order.includes("voy2"), "élève : son retiré sauté"); A.equal(st.mission, "voy", "mission : premier son du parcours");
    A.deepEqual(st.heard.sort(), ["er", "g"], "réussites attachées à « g » et « er », pas au son qui a pris leur rang (« ou », « fr »)");
    A.deepEqual(e.errors, []); await e.context().close();
    /* l’enseignant retire aussi « voyelles » et « er » : l’élève commence au son suivant, ses réussites restent */
    msg = await t.tool("retire", "voy"); A.ok(/retiré du parcours/.test(msg), msg);
    msg = await t.tool("retire", "er"); A.ok(/retiré du parcours/.test(msg), msg);
    const S2 = {sounds: await t.sounds(), reward: false};
    e = await student(S2, P, "noe"); st = await e.state();
    A.ok(!st.order.includes("voy") && !st.order.includes("voy2") && !st.order.includes("er"), "élève : les trois sons retirés ne sont plus proposés");
    A.equal(st.mission, "l", "mission : le premier son encore au parcours (voyelles et « é et è » sautés)");
    A.ok(st.catalog.includes("er-") && st.catalog.includes("voy-"), "rien n’est supprimé côté élève : les sons retirés restent connus");
    A.deepEqual(st.heard.sort(), ["er", "g"], "la réussite sur « er » est gardée pendant le retrait");
    await shot(e, "cp-eleve-apres-retrait");
    A.deepEqual(e.errors, []); await e.context().close();
    /* remise : le son revient à sa place, avec sa réussite */
    msg = await t.restore("er"); A.ok(/remis/.test(msg), msg);
    msg = await t.restore("voy"); A.ok(/remis/.test(msg), msg);
    const S3 = {sounds: await t.sounds(), reward: false};
    e = await student(S3, P, "noe"); st = await e.state();
    A.deepEqual(st.order, S3.sounds.filter(x => !x.retired).map(x => x.id)); A.deepEqual(st.order, act1, "après remise : même parcours qu’avant le retrait");
    A.deepEqual(st.heard.sort(), ["er", "g"], "après remise : la réussite est toujours sur « er »");
    A.deepEqual(e.errors, []); await e.context().close();
    A.equal((await t.snap()).progress, snap0.progress, "résultats des élèves de la classe jamais modifiés par ces réglages");
    A.deepEqual(t.errors, []); await t.context().close();
    ok("élève fictif : suit le nouvel ordre, saute les sons retirés (mission au son suivant), garde ses réussites sur le bon son après déplacement, retrait et remise");

    /* ================= 6. TÉLÉPHONE ================= */
    const m = await teacher("?teacher=1&role=teacher&pedago=1&retirevoy2=1", 375, 667);
    await m.cp();
    A.ok(await m.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), "pas de défilement horizontal");
    /* téléphone compact : note du module, légende et étapes retirées repliées (toujours disponibles), nombre d’entrées visible, ↑ ↓ ✕ seulement après « Modifier l’ordre » */
    A.deepEqual(await m.evaluate(() => [...document.querySelectorAll("#pedaCatalogue [data-cat-fold]")].map(d => d.dataset.catFold + ":" + d.open + ":" + d.querySelector("summary").textContent)), ["note:false:Choisis une étape pour voir ses activités.", "legende:false:Légende", "retirees:false:Étapes retirées (1)"]);
    A.ok(await m.locator("#pedaCatalogue .cat-count").getByText("47 entrées").isVisible(), "nombre d’entrées visible");
    A.equal(await m.locator("[data-cat-cp-tool]").first().isVisible(), false, "↑ ↓ ✕ rangés tant qu’on ne modifie pas l’ordre");
    A.ok(await m.evaluate(() => [...document.querySelectorAll("#pedaCatalogue .cat-step-line")].slice(0, 6).every(x => x.getBoundingClientRect().height <= 50)), "une ligne fine par étape");
    await m.locator('[data-cat-fold="legende"] > summary').click(); A.ok(await m.getByText("Votre progression des sons, dans l’ordre proposé aux élèves.", {exact: false}).isVisible(), "légende dépliée à la demande");
    await m.locator('[data-cat-fold="note"] > summary').click(); A.ok(await m.locator('[data-cat-fold="note"] .cat-notebox').isVisible());
    await m.locator("[data-cat-order-btn]").click(); A.equal(await m.locator("[data-cat-order-btn]").innerText(), "✓ Terminé");
    A.equal(await m.locator('[data-cat-fold="legende"]').evaluate(d => d.open), true, "un bloc déplié le reste quand la liste est redessinée");
    A.ok(await m.evaluate(() => [...document.querySelectorAll('[data-cat-cp-tool]')].slice(0, 60).every(x => { const r = x.getBoundingClientRect(); return r.width >= 40 && r.height >= 40 && r.right <= window.innerWidth + 1; })), "boutons ↑ ↓ ✕ assez grands et dans l’écran");
    msg = await m.tool("up", "ou"); A.ok(/^✓ Son monté/.test(msg), msg);
    msg = await m.tool("retire", "er"); A.ok(/retiré/.test(msg), msg);
    A.deepEqual((await m.retired()).sort(), ["er", "voy2"]);
    await m.locator('[data-cat-fold="retirees"] > summary').click();
    await m.locator('[data-cat-cp-restore="er"]').scrollIntoViewIfNeeded(); await shot(m, "cp-liste-telephone");
    msg = await m.restore("er"); A.ok(/remis/.test(msg), msg);
    await m.locator('[data-cat-step$=".ou"]').click();
    const sheet = m.locator("dialog.cat-step-sheet[open]"); await sheet.waitFor(); await m.extras();
    A.equal(await sheet.locator("[data-cat-edit]").count(), 3, "feuille de l’étape : roues crantées");
    await sheet.locator('[data-cat-edit="lec.listen"]').click();
    const md = m.locator("dialog.cat-dialog"); await md.waitFor();
    /* téléphone : explications repliées sous « À savoir », l’essentiel reste dans le titre, les champs sont visibles tout de suite */
    const help = md.locator("[data-cat-edit-help]");
    A.equal(await help.evaluate(d => d.open), false, "explications repliées");
    A.ok(/À savoir · vaut pour tous les sons/.test(await help.locator("summary").innerText()));
    A.equal(await md.locator("[data-cat-edit-scope]").isVisible(), false);
    A.ok(await md.locator("input").first().isVisible(), "champs visibles sans dérouler les explications");
    await help.locator("summary").click();
    A.ok(/Portée : tous les sons/.test(await md.innerText()), "explications dépliées à la demande");
    await shot(m, "cp-reglages-telephone");
    A.ok(await md.evaluate(d => { const r = d.getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth + 1 && d.scrollWidth <= d.clientWidth + 1; }), "fenêtre de réglage dans l’écran");
    await shot(m, "cp-roue-telephone");
    await md.locator("[data-cat-edit-cancel]").click();
    A.deepEqual(m.errors, []); await m.context().close();
    ok("téléphone 375 × 667 : liste sans défilement horizontal, ↑ ↓ ✕ et « ↩ Remettre » utilisables, roue crantée dans la feuille de l’étape");

    console.log("TOUS LES ESSAIS « À PARTIR DU CP » DU CATALOGUE PASSENT (" + n + ")");
  } finally { await b.close(); srv.kill(); }
})().catch(e => { console.error(e); process.exit(1); });
