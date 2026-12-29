/* Les Explorateurs, mode Photographe (adulte) : refus sans session d’administrateur, aucune commande photo dans la page des
   élèves, archivage d’une photo d’essai avec ses deux points, rangement local, export ZIP, suppression, aucun envoi réseau.
   python3 tools/build_test_pages.py avant. La bibliothèque de connexion est remplacée par un faux client ; photo fabriquée ici. */
const A = require("node:assert/strict"), { chromium } = require("playwright"), { spawn } = require("node:child_process"), { once } = require("node:events"), path = require("node:path"), fs = require("node:fs"), zlib = require("node:zlib");
const port = 8897, url = "http://127.0.0.1:" + port + "/";
let n = 0; function ok(t) { n++; console.log("OK " + t); }
const FAUX = "window.supabase={createClient:function(){return{auth:{getSession:function(){return Promise.resolve({data:{session:window.__session||null}})}},from:function(t){window.__tables=(window.__tables||[]).concat(t);return{select:function(){return{eq:function(){return{maybeSingle:function(){return Promise.resolve({data:window.__profil||null,error:null})}}}}}}}}}};";
/* registre d’essai : Paris, une carte de classe inventée (« autorisée ») et la ville des essais */
const REGISTRE = { cartes: [
  { id: "paris", titre: "Paris", sousTitre: "autour de la tour Eiffel", emoji: "🗼", acces: "publique", fichier: "cartes/paris/carte.json", version: 1 },
  { id: "quartier-essai", titre: "Quartier d’essai", sousTitre: "carte de classe inventée", emoji: "🏫", acces: "autorisee", fichier: "cartes/essai/carte.json", version: 1 },
  { id: "essai", titre: "Ville des essais", acces: "publique", fichier: "cartes/essai/carte.json", version: 1, essai: true }] };
/* une petite image PNG unie de 64 × 48, fabriquée sans fichier */
function png(w, h) {
  const crcT = []; for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[i] = c >>> 0; }
  const crc = b => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const bloc = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]), c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = 200; raw[o + 1] = 120 + x; raw[o + 2] = 60 + y; }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloc("IHDR", ih), bloc("IDAT", zlib.deflateSync(raw)), bloc("IEND", Buffer.alloc(0))]);
}
async function page(b, init) {
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, acceptDownloads: true }), errors = [], dehors = [], ecrits = [];
  p.on("pageerror", e => errors.push(e.message)); p.setDefaultTimeout(20000);
  await p.route("**/*", r => { const q = r.request(); if (!q.url().startsWith(url)) { dehors.push(q.url()); return r.abort(); } if (q.method() !== "GET") ecrits.push(q.method() + " " + q.url()); return r.continue(); });
  await p.route("**/vendor/supabase.js*", r => r.fulfill({ contentType: "text/javascript", body: FAUX }));
  await p.route("**/explorateurs/cartes/index.json*", r => r.fulfill({ contentType: "application/json", body: JSON.stringify(REGISTRE) }));
  if (init) await p.addInitScript(init);
  return { p, errors, dehors, ecrits };
}
(async () => {
  const srv = spawn("python3", ["-u", "-m", "http.server", port, "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")]); let b;
  try {
    await require("./serveur_essai").pret(srv, port);
    b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"], ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });

    /* 1. la page des élèves ne contient aucune commande photo */
    const eleve = fs.readFileSync(path.join(__dirname, "..", "explorateurs", "index.html"), "utf8");
    A.ok(!/photographe|type="file"|id="ph-|supabase/i.test(eleve), "index.html sans commande photo ni connexion");
    for (const f of ["jeu.js", "page.js", "acces.js", "moteur.js", "formes.js", "rendu-canvas.js", "rendu-3d.js"]) A.ok(!/indexedDB|type\s*=\s*"file"|FileReader|navigator\.share/.test(fs.readFileSync(path.join(__dirname, "..", "explorateurs", f), "utf8")), f + " sans archive ni import de photo");
    ok("page et scripts des élèves : aucune commande photo, aucun import, aucune archive");

    /* 2. sans session, puis avec une session d’enseignant ordinaire : refus, rien d’autre */
    for (const [nom, init] of [["sans session", null], ["enseignant non administrateur", () => { window.__session = { user: { id: "u1" } }; window.__profil = { role: "teacher", ghosted_at: null }; }], ["administrateur suspendu", () => { window.__session = { user: { id: "u1" } }; window.__profil = { role: "admin", ghosted_at: "2026-01-01" }; }]]) {
      const { p, errors } = await page(b, init);
      await p.goto(url + "explorateurs/photographe.html?carte=essai");
      await p.locator("#ex-erreur").waitFor();
      A.match(await p.locator("#ex-erreur-texte").textContent(), /réservé à l’administrateur/);
      A.equal(await p.evaluate(() => !!window.ZooExploPartie || !!window.ZooExploPhoto), false, "aucune carte ouverte");
      A.equal(await p.locator("#ph-fiche").isVisible(), false); A.equal(await p.locator("#ph-archiver").isVisible(), false);
      A.deepEqual(errors, []); await p.close();
      ok("accès refusé : " + nom);
    }

    /* 3. administrateur : choix de la carte, puis archivage complet */
    const { p, errors, dehors, ecrits } = await page(b, () => { window.__session = { user: { id: "u1" } }; window.__profil = { role: "admin", ghosted_at: null }; });
    await p.goto(url + "explorateurs/photographe.html");
    await p.locator(".ex-choix-carte").first().waitFor();
    A.deepEqual(await p.locator(".ex-choix-carte strong").allTextContents(), ["Paris", "Quartier d’essai"]);
    ok("administrateur : choix entre les cartes (la carte de classe comprise, jamais la carte d’essai)");
    await p.goto(url + "explorateurs/photographe.html?carte=essai");
    await p.waitForFunction(() => window.ZooExploPartie && window.ZooExploPhoto && !document.getElementById("ex-jouer").disabled);
    await p.locator("#ex-jouer").click();
    A.equal(await p.evaluate(() => ZooExploPartie.E.missions.length), 0, "aucune mission en mode adulte");
    await p.locator("#ph-archiver").click();
    A.match(await p.locator("#ph-etape").textContent(), /^1\./);
    await p.locator("#ph-ici").click();
    A.match(await p.locator("#ph-etape").textContent(), /^2\./);
    const cv = await p.locator("#ph-plan").boundingBox();
    await p.mouse.click(cv.x + cv.width * .5, cv.y + cv.height * .5);   /* même point que la vue : refusé */
    A.match(await p.locator("#ph-message").textContent(), /distinct/);
    await p.mouse.click(cv.x + cv.width * .75, cv.y + cv.height * .25);   /* au nord-est du point de vue */
    A.match(await p.locator("#ph-etape").textContent(), /^3\./);
    A.equal(await p.locator("#ph-garder").isVisible(), false, "pas d’archivage sans photo");
    await p.locator("#ph-fichier").setInputFiles({ name: "essai.png", mimeType: "image/png", buffer: png(64, 48) });
    await p.locator("#ph-garder").waitFor();
    await p.locator("#ph-note").fill("Fontaine d’essai");
    await p.locator("#ph-garder").click();
    await p.locator("#ph-items .ph-item").waitFor();
    const r = await p.evaluate(() => new Promise(done => { const q = indexedDB.open("explorateurs-photos-v1", 1); q.onsuccess = () => { const g = q.result.transaction("records").objectStore("records").getAll(); g.onsuccess = () => done(g.result.map(x => ({ ...x, blob: { type: x.blob.type, size: x.blob.size } }))); }; }));
    A.equal(r.length, 1);
    const f = r[0];
    A.equal(f.map, "essai"); A.equal(f.note, "Fontaine d’essai"); A.equal(f.blob.type, "image/jpeg"); A.ok(f.blob.size > 100);
    A.ok(f.pointVue.jeu.length === 2 && f.objet.jeu.length === 2 && f.objet.jeu[0] > f.pointVue.jeu[0] && f.objet.jeu[1] < f.pointVue.jeu[1], "objet au nord-est du point de vue");
    A.ok(f.angleDegres > 20 && f.angleDegres < 70, "angle vers le nord-est : " + f.angleDegres);
    A.equal(typeof f.objet.buildingIndex, "number"); A.equal(f.pointVue.gpsApprox, null, "carte imaginaire : pas de position terrestre");
    A.match(await p.locator("#ph-archives").textContent(), /\(1\)/);
    ok("photo archivée : deux points, angle " + Math.round(f.angleDegres) + "°, image redessinée en JPEG, rangée sur l’appareil");

    /* 4. export ZIP voulu : fiche + photo, lisible */
    const [dl] = await Promise.all([p.waitForEvent("download"), p.locator("#ph-tout").click()]);
    const z = fs.readFileSync(await dl.path());
    A.match(dl.suggestedFilename(), /^Explorateurs-photos-\d{4}-\d{2}-\d{2}\.zip$/);
    A.equal(z.readUInt32LE(0), 0x04034b50, "en-tête ZIP");
    A.ok(z.includes(Buffer.from("repere-" + f.id + "/coordonnees.json")) && z.includes(Buffer.from("repere-" + f.id + "/photo.jpg")));
    A.ok(z.includes(Buffer.from('"angleDegres"')) && z.includes(Buffer.from([0xff, 0xd8, 0xff])), "fiche lisible et photo JPEG dans le ZIP");
    A.equal(z.readUInt32LE(z.length - 22), 0x06054b50, "fin de ZIP"); A.equal(z.readUInt16LE(z.length - 12), 2, "deux fichiers");
    const lu = await require("../explorateurs/import-prive.js").photos(new Uint8Array(z), { id: "paris", limites: [-5000, -5000, 5000, 5000] }, "essai"), lu2 = lu.bonnes[0] || {};
    A.equal(lu.bonnes.length, 1, "le vrai export est repris par l’import de la carte privée : " + JSON.stringify(lu.ecartees)); A.equal(lu2.jpeg[0], 0xff);
    ok("export ZIP : coordonnees.json + photo.jpg (" + z.length + " octets)");

    /* 5. l’archive survit au rechargement, puis se supprime ; rien n’est parti sur le réseau */
    await p.reload();
    await p.waitForFunction(() => window.ZooExploPhoto && /\(1\)/.test(document.getElementById("ph-archives").textContent));
    await p.locator("#ex-jouer").click(); await p.locator("#ph-archives").click();
    await p.locator(".ph-suppr").click(); await p.locator(".ph-suppr").click();
    await p.waitForFunction(() => /\(0\)/.test(document.getElementById("ph-archives").textContent));
    A.deepEqual(ecrits, [], "aucun envoi"); A.deepEqual(dehors.filter(u => !/fonts\.(googleapis|gstatic)\.com/.test(u)), [], "aucun autre site contacté");
    A.deepEqual(errors, []);
    ok("archive gardée après rechargement, supprimée à la demande ; aucun envoi réseau");
    await p.close();
    console.log(n + " parties réussies");
  } finally { if (b) await b.close(); srv.kill(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
