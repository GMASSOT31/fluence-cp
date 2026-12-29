/* Les pages d’essai (tools/test-site) ne parlent jamais à la base du vrai serveur, même quand un essai ne bloque pas le réseau.
   1 chaque page d’essai (Zoo élève, Zoo de Calcul, connexion élève, espace enseignant) s’ouvre sans aucune requête vers …supabase.co/rest/
   2 l’appel que le Zoo élève tentait (labo-switch.js › lab_my_access) est arrêté dans la page par tools/fake-mode.js et noté dans window.__dehors
   3 un port déjà pris fait ÉCHOUER un essai (tools/serveur_essai.js › pret) au lieu de le laisser sortir « réussi » sans rien contrôler
   Lancer : python3 tools/build_test_pages.py && node tools/test_pages_essai_local.js   (aucun compte, aucune base) */
const A = require("node:assert/strict"), { chromium } = require("playwright"), { spawn } = require("node:child_process"), path = require("node:path");
const S = require("./serveur_essai"), port = 8961, base = "http://127.0.0.1:" + port + "/";
(async () => {
  const srv = spawn("python3", ["-u", "-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")]); let b;
  try {
    await S.pret(srv, port); b = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
    const vus = {};
    for (const page of ["zoo-test.html?sanscadeau=1", "zoo-test.html?labo=1", "labo-calcul-test.html", "eleve-test.html", "enseignants-test.html?teacher=1&pedago=1", "enseignants-test.html?role=admin"]) {
      const ctx = await b.newContext({ reducedMotion: "reduce" }), p = await ctx.newPage(), base_rest = [], errors = [];
      p.on("pageerror", e => errors.push(e.message));
      /* filet de sécurité : rien ne sort de la machine pendant l’essai, et tout ce qui a essayé de sortir vers la base est compté */
      await ctx.route("**/*", r => { const u = r.request().url(); if (u.startsWith(base)) return r.continue(); if (/supabase\.co\/rest\//.test(u)) base_rest.push(r.request().method() + " " + u.split("?")[0]); return r.abort(); });
      if (/enseignants/.test(page)) await p.addInitScript(() => localStorage.setItem("sb-test-auth-token", JSON.stringify({ access_token: "x" })));
      await p.goto(base + page); await p.waitForTimeout(2500);
      A.deepEqual(base_rest, [], page + " : aucune requête vers la base du vrai serveur");
      A.deepEqual(errors, [], page + " : aucune erreur de page");
      vus[page] = await p.evaluate(() => window.__dehors);
      A.ok(Array.isArray(vus[page]), page + " : le garde-fou est en place");
      await ctx.close();
    }
    console.log("OK 1 six pages d’essai ouvertes : aucune requête vers la base du vrai serveur, aucune erreur");
    A.deepEqual(vus["zoo-test.html?sanscadeau=1"].map(u => u.replace(/^.*\/rest\//, "")), ["v1/rpc/lab_my_access"], "l’appel tenté par le Zoo élève est arrêté dans la page");
    console.log("OK 2 Zoo élève d’essai : l’appel « lab_my_access » est arrêté dans la page (" + vus["zoo-test.html?sanscadeau=1"].length + " noté), les autres pages n’en tentent aucun (" +
      Object.keys(vus).filter(k => !/^zoo-test/.test(k)).map(k => vus[k].length).join(", ") + ")");
    const double = spawn("python3", ["-u", "-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")]);
    await A.rejects(S.pret(double, port), /port 8961 s’est arrêté avant de répondre/, "un second serveur sur le même port doit faire échouer l’essai");
    A.equal((await S.lancer(port)).deja, true, "un serveur qui répond déjà est réutilisé par lancer()");
    console.log("OK 3 port déjà pris : l’essai échoue avec un message clair ; serveur déjà lancé : réutilisé");
  } finally { if (b) await b.close(); srv.kill(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
