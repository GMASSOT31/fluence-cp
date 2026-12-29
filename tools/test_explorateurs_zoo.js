/* Les Explorateurs dans la salle de jeux du Zoo : tuile, achat, partie dépensée, fin de partie acceptée une seule fois,
   messages falsifiés refusés, record personnel sans appel au serveur des scores, carte de classe transmise.
   python3 tools/build_test_pages.py avant. Faux serveur, carte imaginaire, aucun compte réel. */
const A = require("node:assert/strict"), { chromium } = require("playwright"), { spawn } = require("node:child_process"), { once } = require("node:events"), path = require("node:path");
const port = 8896, url = "http://127.0.0.1:" + port + "/";
const REG = { cartes: [
  { id: "essai", titre: "Ville des essais", emoji: "🏙", acces: "publique", fichier: "cartes/essai/carte.json", version: 1 },
  { id: "quartier-essai", titre: "Quartier d’essai", emoji: "🏫", acces: "autorisee", fichier: "cartes/essai/carte.json", version: 1 }
] };
let n = 0;
function ok(t) { n++; console.log("OK " + t); }

async function ouvre(b, init) {
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: "reduce" }), errors = [];
  p.on("pageerror", e => errors.push(e.message)); p.setDefaultTimeout(20000);
  await p.route("**/*", r => r.request().url().startsWith(url) ? r.continue() : r.abort());
  await p.route("**/explorateurs/cartes/index.json*", r => r.fulfill({ json: REG }));
  if (init) await p.addInitScript(init);
  await p.goto(url + "zoo-test.html?sanscadeau=1");
  await p.waitForFunction(() => window.__t && document.querySelector(".go-next"));
  await p.waitForTimeout(1200);
  await p.evaluate(() => __t.show("jeux"));
  await p.locator('.arcade-tile[data-game="explo"]').waitFor();
  return { p, errors };
}
const etat = p => p.evaluate(() => { const d = __t.getData(), s = "s-moi"; return { coins: __t.coins(s), credits: __t.credits(s), hi: (d.hi[s] || {}).explo || null, calls: __srv.calls.slice() }; });
async function lance(p) {
  await p.locator('.arcade-tile[data-game="explo"]').click();
  await p.locator(".explo-frame").waitFor();
  const src = await p.locator(".explo-frame").getAttribute("src");
  const f = p.frameLocator(".explo-frame");
  return { src, f, cadre: () => p.frames().find(x => /explorateurs\/index\.html/.test(x.url())) };
}
/* fait gagner la partie : l’avatar est posé à côté de chaque animal, le jeu le ramène tout seul */
async function gagne(p, cadre) {
  await cadre.waitForFunction(() => window.ZooExploPartie);
  await cadre.evaluate(() => document.getElementById("ex-jouer").click());
  for (let i = 0; i < 3; i++) {
    await cadre.waitForFunction(k => { const E = ZooExploPartie.E; return E.joue && E.i === k && E.animal && !E.coup; }, i);
    await cadre.evaluate(() => { const E = ZooExploPartie.E; E.J.x = E.animal.x + 1.2; E.J.z = E.animal.z + 1.2; });
  }
}

(async () => {
  const srv = spawn("python3", ["-u", "-m", "http.server", port, "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")]); let b;
  try {
    await require("./serveur_essai").pret(srv, port);
    b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"], ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });

    /* 1. tuile fermée, achat avec les pièces, comme les autres jeux */
    let { p, errors } = await ouvre(b);
    const tuile = p.locator('.arcade-tile[data-game="explo"]');
    A.match(await tuile.textContent(), /Les Explorateurs/); A.match(await tuile.textContent(), /🔒/);
    A.equal(await tuile.locator("img").evaluate(i => i.complete && i.naturalWidth), 480, "image de la tuile 480 px");
    const avant = await etat(p);
    await tuile.click();
    await p.getByRole("button", { name: /Oui, j’achète/ }).click();
    await p.waitForFunction(() => /Jouer/.test(document.querySelector('.arcade-tile[data-game="explo"]').textContent));
    let e = await etat(p);
    A.equal(e.coins, avant.coins - 3, "le jeu coûte le prix habituel");
    ok("tuile « Les Explorateurs » : fermée, puis débloquée pour 3 pièces");

    /* 2. une partie dépensée, le jeu s’ouvre dans son cadre, sans carte de classe */
    let j = await lance(p);
    A.match(j.src, /^explorateurs\/index\.html\?v=2&integre=1&partie=e1x[a-z0-9]+$/, "adresse du cadre : " + j.src);
    e = await etat(p); A.equal(e.credits, avant.credits - 1, "une partie dépensée");
    await p.waitForFunction(() => document.querySelector(".explo-wait").hidden);
    A.equal(await p.evaluate(() => document.body.classList.contains("playing")), true);
    ok("partie lancée : 1 partie dépensée, cadre prêt, aucune carte de classe transmise");

    /* 3. messages falsifiés : mauvaise partie, autre fenêtre → rien */
    const cle = j.src.match(/partie=([^&]+)/)[1];
    await p.evaluate(k => { window.postMessage({ zooExplo: 1, type: "gagne", partie: k, animaux: 3, ms: 40000 }, location.origin); }, cle);   /* bonne clé, mais pas envoyé par le cadre */
    await j.cadre().evaluate(() => { parent.postMessage({ zooExplo: 1, type: "gagne", partie: "autre", animaux: 3, ms: 40000 }, location.origin); });
    const envoie = (c, k, l) => c.evaluate(([k, l]) => { l.forEach(m => parent.postMessage(Object.assign({ zooExplo: 1, partie: k }, m), location.origin)); }, [k, l]);
    await envoie(j.cadre(), cle, [{ type: "gagne", animaux: 3, ms: 40000 }, { type: "fin" }, { type: "perdu", animaux: 1 }]);   /* partie jamais commencée */
    await p.waitForTimeout(400);
    e = await etat(p); A.equal(e.coins, avant.coins - 3); A.equal(e.hi, null); A.equal(await p.locator(".explo-frame").count(), 1);
    ok("messages falsifiés (autre fenêtre, autre partie, partie pas commencée) : ignorés");

    /* 4. vraie fin de partie : une pièce, un record personnel, aucun envoi au serveur des scores ; un second message ne redonne rien */
    await gagne(p, j.cadre());
    await p.locator(".game-result").waitFor();
    A.equal(await p.locator(".explo-frame").count(), 0, "le cadre est retiré à la fin");
    e = await etat(p);
    A.equal(e.coins, avant.coins - 3 + 1, "une seule pièce d’objectif");
    const rec = e.hi && e.hi.cartes && e.hi.cartes["essai:e1"]; A.ok(rec && e.hi.n === 1 && rec.n === 1 && rec.best > 3000 && rec.best < 120000 && rec.best % 100 === 0 && rec.best === rec.last, "record personnel : " + JSON.stringify(e.hi));
    A.equal(e.calls.indexOf("student_submit_score"), -1, "aucun appel au serveur des scores");
    A.match(await p.locator(".game-result").textContent(), /Premier score/);
    A.match(await p.locator(".game-result").textContent(), /pièce d’or/);
    ok("fin de partie : +1 pièce, premier record (" + rec.best / 1000 + " s), serveur des scores jamais appelé");

    /* 5. rejouer : seconde partie, deux messages de fin envoyés par le cadre → une seule récompense */
    await p.locator(".game-result .go-next").click();
    await p.locator(".explo-frame").waitFor();
    await p.waitForFunction(() => document.querySelector(".explo-wait").hidden);
    const src2 = await p.locator(".explo-frame").getAttribute("src"), cle2 = src2.match(/partie=([^&]+)/)[1];
    A.notEqual(cle2, cle, "chaque partie a sa clé");
    const c2 = p.frames().find(x => /explorateurs\/index\.html/.test(x.url()) && x.url().indexOf(cle2) > 0);
    const ep = { carte: "essai", regle: "e1" }, g7 = { type: "gagne", animaux: 3, ms: 70000 };
    await envoie(c2, cle2, [Object.assign({ type: "debut" }, ep), { type: "gagne", animaux: 3, ms: 120000 }, { type: "gagne", animaux: 3, ms: -5 }, { type: "gagne", animaux: 3, ms: "40000" }, { type: "gagne", animaux: 3, ms: 40050 }, { type: "gagne", animaux: 2, ms: 40000 }]);
    await p.waitForTimeout(300); A.equal((await etat(p)).hi.n, 1, "temps hors bornes, texte, ou deux animaux seulement : ignorés");
    await envoie(c2, cle2, [g7, g7, { type: "perdu", animaux: 2 }, { type: "quitte" }, { type: "fin" }, { type: "fin" }, g7]);
    await p.locator(".game-result").waitFor(); await p.waitForTimeout(400); A.equal(await p.locator(".game-result").count(), 1);
    e = await etat(p);
    A.equal(e.coins, avant.coins - 3 + 2, "une pièce par partie, pas par message");
    A.equal(e.hi.n, 2); A.equal(e.credits, avant.credits - 2);
    A.match(await p.locator(".game-result").textContent(), /1 min 10,0 s/);
    ok("messages de fin répétés ou contradictoires pour une partie : une seule récompense, un seul score");

    /* 6. quitter par la pause : retour aux jeux, la partie reste dépensée, rien de gagné */
    await p.locator(".game-result .secondary", { hasText: "Retour aux jeux" }).click();
    j = await lance(p);
    await p.waitForFunction(() => document.querySelector(".explo-wait").hidden);
    const c3 = j.cadre();
    await c3.evaluate(() => document.getElementById("ex-jouer").click());
    await j.f.locator("#ex-pause").click();
    await j.f.locator("#ex-quitter").click();
    await p.locator('.arcade-tile[data-game="explo"]').waitFor();
    e = await etat(p);
    A.equal(await p.locator(".explo-frame").count(), 0); A.equal(e.coins, avant.coins - 3 + 2); A.equal(e.credits, avant.credits - 3); A.equal(e.hi.n, 2);
    A.equal(await p.evaluate(() => document.body.classList.contains("playing")), false);
    A.deepEqual(errors, []);
    ok("pause › quitter : retour à la salle de jeux, rien de gagné");
    await p.close();

    /* 7. carte choisie pour la classe de l’élève : transmise au jeu, qui propose le choix ; une autre classe ne reçoit rien */
    ({ p, errors } = await ouvre(b, () => { window.__teacherSettingsFixture = { explo: { cartes: { "quartier-essai": { classes: ["c1"] }, "Pas Propre": { classes: ["c1"] }, "ailleurs": { classes: ["c9"] } } } }; window.__meFixture = { progress: { coins: 13, credits: 5, arcadeUnlocked: ["explo"] } }; }));
    j = await lance(p);
    A.match(j.src, /&permis=quartier-essai$/, "seule la carte de sa classe est transmise : " + j.src);
    await j.f.locator(".ex-choix-carte").first().waitFor();
    A.deepEqual(await j.f.locator(".ex-choix-carte strong").allTextContents(), ["Ville des essais", "Quartier d’essai"]);
    await j.f.locator(".ex-choix-carte", { hasText: "Quartier d’essai" }).click();
    await j.cadre().waitForFunction(() => window.ZooExploPartie && !document.getElementById("ex-jouer").disabled);
    A.deepEqual(errors, []);
    ok("carte de classe : transmise à la classe choisie seulement, l’élève choisit entre deux cartes");
    await p.close();

    /* 8. le jeu ne s’ouvre pas (fichier absent) : message clair et partie rendue */
    ({ p, errors } = await ouvre(b, () => { window.__meFixture = { progress: { coins: 13, credits: 5, arcadeUnlocked: ["explo"] } }; }));
    await p.route("**/explorateurs/cartes/index.json*", r => r.fulfill({ status: 404, body: "" }));
    await p.locator('.arcade-tile[data-game="explo"]').click();
    await p.waitForFunction(() => /Ta partie t’est rendue/.test(document.getElementById("game-msg").textContent));
    e = await etat(p);
    A.equal(e.credits, 5, "partie rendue"); A.equal(await p.locator(".explo-frame").count(), 0);
    ok("carte introuvable : message clair, partie rendue");
    await p.close();
    console.log(n + " parties réussies");
  } finally { if (b) await b.close(); srv.kill(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
