/* Recette complète : lance toutes les suites tools/test_*.js, avec les faux serveurs locaux (aucun compte, aucune base).

   node tools/recette.js                 toutes les suites, deux à la fois
   node tools/recette.js -j 1            une seule à la fois (machine lente)
   node tools/recette.js catalogue gs_   seulement les suites dont le nom contient un de ces mots
   node tools/recette.js --sql           aussi les essais SQL sur une base PostgreSQL LOCALE jetable (tools/sql/run_*.sh ; jamais Supabase)
   Options : --delai 1500 (secondes par suite), --journaux dossier (un journal par suite ; par défaut un dossier temporaire)

   Ce que fait le lanceur, et pourquoi :
   - il refait les pages d’essai (python3 tools/build_test_pages.py) avant de commencer ;
   - beaucoup de suites partagent un port (8797, 8897…) : deux suites du même port ne tournent jamais en même temps
     (sinon l’une échoue, ou lit le site de l’autre) ;
   - une suite en échec pendant que d’autres tournaient est relancée SEULE une fois : si elle passe, elle est notée
     « OK seule » (échec dû à la charge de la machine), sinon « ÉCHEC ». Rien n’est jamais sauté ni compté réussi sans avoir tourné ;
   - test_explorateurs_prive_fonction ne se lance pas seule : elle a besoin de la base locale de son script
     (sh tools/sql/run_explorateurs_acces.sh), lancé avec --sql. Sans --sql elle est notée « À PART ».
   Code de sortie : 0 si tout ce qui a tourné a réussi, 1 sinon. */
const { spawn, spawnSync } = require("node:child_process"), fs = require("node:fs"), path = require("node:path"), os = require("node:os");
const ROOT = path.join(__dirname, ".."), args = process.argv.slice(2);
function opt(nom, def) { const i = args.indexOf(nom); if (i < 0) return def; const v = args[i + 1]; args.splice(i, 2); return v; }
const J = Math.max(1, +opt("-j", 2) || 2), DELAI = (+opt("--delai", 1500) || 1500) * 1000, SQL = args.indexOf("--sql") >= 0;
const LOGS = path.resolve(opt("--journaux", path.join(os.tmpdir(), "zoo-recette-" + new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19))));
const mots = args.filter(a => a !== "--sql");
const A_PART = { test_explorateurs_prive_fonction: "sh tools/sql/run_explorateurs_acces.sh" };

function portsDe(src) {
  const out = {}, s = fs.readFileSync(src, "utf8");
  [/\b(?:port|PORT)\s*=\s*(?:\+?process\.env\.\w+\s*\|\|\s*)?(\d{4,5})\b/g, /127\.0\.0\.1:(\d{4,5})/g, /lancer\((\d{4,5})\)/g].forEach(re => { let m; while ((m = re.exec(s))) out[m[1]] = 1; });
  return Object.keys(out);
}
function lance(t, seule) {
  return new Promise(fin => {
    const journal = path.join(LOGS, t.nom + (seule ? ".seule" : "") + ".log"), sortie = fs.openSync(journal, "w"), t0 = Date.now();
    const p = spawn(t.cmd[0], t.cmd.slice(1), { cwd: ROOT, stdio: ["ignore", sortie, sortie], env: Object.assign({ ATTENDU: "1" }, process.env), detached: true });
    const garde = setTimeout(() => { try { process.kill(-p.pid, "SIGKILL"); } catch (e) {} }, DELAI);
    p.on("error", e => { clearTimeout(garde); fs.closeSync(sortie); fin({ ok: false, code: String(e.message), s: 0, journal }); });
    p.on("exit", (code, signal) => { clearTimeout(garde); fs.closeSync(sortie); fin({ ok: code === 0, code: signal ? "arrêtée après " + DELAI / 1000 + " s" : code, s: Math.round((Date.now() - t0) / 1000), journal }); });
  });
}

(async () => {
  fs.mkdirSync(LOGS, { recursive: true });
  const b = spawnSync("python3", ["tools/build_test_pages.py"], { cwd: ROOT, encoding: "utf8" });
  if (b.status !== 0) { console.error("ÉCHEC : pages d’essai non fabriquées\n" + (b.stderr || b.stdout)); process.exit(1); }
  let liste = fs.readdirSync(__dirname).filter(f => /^test_.*\.js$/.test(f)).sort().map(f => ({ nom: f.slice(0, -3), cmd: ["node", "tools/" + f], ports: portsDe(path.join(__dirname, f)) }));
  if (SQL) fs.readdirSync(path.join(__dirname, "sql")).filter(f => /^run_.*\.sh$/.test(f)).sort().forEach(f => liste.push({ nom: "sql_" + f.slice(4, -3), cmd: ["sh", "tools/sql/" + f], ports: ["sql"] }));
  if (mots.length) liste = liste.filter(t => mots.some(m => t.nom.indexOf(m) >= 0));
  const aPart = liste.filter(t => A_PART[t.nom]); liste = liste.filter(t => !A_PART[t.nom]);
  console.log(liste.length + " suites, " + J + " à la fois, journaux dans " + LOGS + "\n");
  const res = {}, attente = liste.slice(), encours = new Set(), pris = {};
  await new Promise(tout => {
    function suite() {
      if (!attente.length && !encours.size) return tout();
      for (let i = 0; i < attente.length && encours.size < J; i++) {
        const t = attente[i]; if (t.ports.some(p => pris[p])) continue;
        attente.splice(i--, 1); encours.add(t); t.ports.forEach(p => { pris[p] = 1; }); t.accompagnee = encours.size > 1;
        encours.forEach(x => { x.accompagnee = x.accompagnee || encours.size > 1; });
        lance(t).then(r => { res[t.nom] = r; encours.delete(t); t.ports.forEach(p => { delete pris[p]; }); console.log((r.ok ? "OK      " : "échec   ") + t.nom + "  (" + r.s + " s" + (r.ok ? "" : ", code " + r.code) + ")"); suite(); });
      }
    }
    suite();
  });
  const refaire = liste.filter(t => !res[t.nom].ok && t.accompagnee);
  if (refaire.length) console.log("\nRelance, seule, de " + refaire.length + " suite(s) en échec pendant que d’autres tournaient :");
  for (const t of refaire) { const r = await lance(t, true); res[t.nom] = Object.assign(r, { seule: true, avant: res[t.nom] }); console.log((r.ok ? "OK seule " : "ÉCHEC   ") + t.nom + "  (" + r.s + " s" + (r.ok ? "" : ", code " + r.code) + ")"); }
  const ok = liste.filter(t => res[t.nom].ok), ko = liste.filter(t => !res[t.nom].ok), seules = ok.filter(t => res[t.nom].seule);
  console.log("\n=== RECETTE : " + ok.length + " suites réussies sur " + liste.length + (seules.length ? " (dont " + seules.length + " seulement une fois relancée seule : " + seules.map(t => t.nom).join(", ") + ")" : "") + " ===");
  ko.forEach(t => console.log("ÉCHEC   " + t.nom + " : " + res[t.nom].journal));
  aPart.forEach(t => console.log("À PART  " + t.nom + " : se lance par « " + A_PART[t.nom] + " » (base locale jetable ; ajouter --sql)"));
  fs.writeFileSync(path.join(LOGS, "resume.txt"), liste.map(t => (res[t.nom].ok ? (res[t.nom].seule ? "OK-seule " : "OK ") : "KO ") + t.nom).join("\n") + "\n");
  process.exit(ko.length ? 1 : 0);
})();
