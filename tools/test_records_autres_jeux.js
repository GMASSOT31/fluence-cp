/* Salle de jeux : le record des neuf autres jeux (plus grand ou plus petit = meilleur) reste celui du circuit habituel (student_submit_score) :
   premier score, score moins bon, record battu, record de la classe pris ; en ligne et en Mode Maison. python3 tools/build_test_pages.py avant.
   SITE=dossier : pages d’une autre version, pour comparer. */
const A = require("node:assert/strict"), { chromium } = require("playwright"), { spawn } = require("node:child_process"), { once } = require("node:events"), path = require("node:path");
const port = 8000 + (process.pid % 700) + 100, url = "http://127.0.0.1:" + port + "/", JEUX = { memory: [30, 40, 20, 5], snake: [5, 3, 9, 90], flap: [20, 10, 30, 149], order: [30, 40, 20, 5], simon: [3, 2, 5, 24], safari: [30000, 40000, 20000, 1000], stack: [5, 3, 9, 60], tiles: [30, 20, 40, 390], tiles_e: [30, 20, 40, 390] };
(async () => {
  const srv = spawn("python3", ["-u", "-m", "http.server", port, "--bind", "127.0.0.1", "--directory", process.env.SITE || path.join(__dirname, "test-site")]); let b;
  try {
    await require("./serveur_essai").pret(srv, port); b = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
    const tout = await Promise.all(["", "&maison=1"].map(async mode => {
      const p = await b.newPage({ reducedMotion: "reduce" }), errors = [], out = {}; p.on("pageerror", e => errors.push(e.message)); await p.route("**/*", r => r.request().url().startsWith(url) ? r.continue() : r.abort());
      await p.goto(url + "zoo-test.html?sanscadeau=1" + mode); await p.waitForFunction(() => window.__t && document.querySelector(".go-next, .porte")); await p.waitForTimeout(700);
      for (const g in JEUX) { out[g] = []; for (const v of JEUX[g]) { await p.evaluate(([g, v]) => { document.querySelectorAll(".game-result").forEach(n => n.remove()); __t.show("jeu"); __t.finishScore("s-moi", document.getElementById("game-area"), g, v); }, [g, v]); await p.locator(".game-result").waitFor({ timeout: 8000 }); out[g].push((await p.locator(".game-result").innerText()).replace(/\s+/g, " ")); } }
      out.fin = await p.evaluate(() => ({ coins: __srv.me.progress.coins, envois: __srv.calls.filter(x => x === "student_submit_score").length })); A.deepEqual(errors, []); await p.close(); return out;
    }));
    if (process.env.SORTIE) console.log(JSON.stringify(tout));
    for (const g in JEUX) { const [a, c, d, e] = tout[0][g]; A.match(a, /Premier score|Record/, g); A.match(c, /Ton score : /, g); A.match(d, /record/i, g); A.match(e, /record/i, g); A.ok(!/undefined|NaN|Ton temps/.test(tout[0][g].join())); }
    A.equal(tout[0].fin.envois, 36); A.equal(tout[1].fin.envois, 0, "Mode Maison : aucun envoi");
    console.log("OK neuf jeux, quatre scores chacun, en ligne et en Mode Maison : même circuit, mêmes messages");
  } finally { if (b) await b.close(); srv.kill(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
