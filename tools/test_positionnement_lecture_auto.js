/* Positionnement en lecture proposé seul (modes Simple et Expert, lot 2) : python3 tools/build_test_pages.py && node tools/test_positionnement_lecture_auto.js
   Faux serveurs seulement. « Apprendre à lire » attribué (settings.simple.goals) à un élève de CP qui n’a rien fait : le test existant « Je montre ce que je sais lire »
   s’ouvre seul dans Ma mission ; à la fin, le départ est appliqué (progress.place.lire) : sons d’avant sautés, jamais validés. Ce que le Zoo de Calcul a rangé
   dans progress.place (nombres, calcul) est gardé. */
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const path = require("node:path");
const port = 8897, url = "http://127.0.0.1:" + port, TS = 1700000000000;
let checks = 0; function ok(l) { checks++; console.log("  ✓ " + l); }

(async () => {
  const server = spawn("python3", ["-u", "-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")]); require("./serveur_essai").suivre(server);   /* lire le journal du serveur : sinon il se fige quand le tuyau est plein */
  await new Promise(r => setTimeout(r, 700));
  const browser = await chromium.launch();
  try {
    async function student(settings, progress, vp) {
      const ctx = await browser.newContext({ viewport: vp || { width: 1024, height: 768 }, reducedMotion: "reduce" });
      const q = await ctx.newPage(); q.errors = [];
      q.on("pageerror", e => q.errors.push(e.message));
      await q.route("**/*", r => r.request().url().startsWith(url + "/") ? r.continue() : r.abort());
      await q.addInitScript(a => {
        window.__progressFixture = a.progress; window.__teacherSettingsFixture = a.settings;
        if (window.speechSynthesis) window.speechSynthesis.speak = function () {};
      }, { progress: progress || null, settings });
      await q.goto(url + "/zoo-test.html?sanscadeau=1");
      await q.waitForFunction(() => window.__t && window.__t.ses && window.__t.ses.sid);
      /* lot 4 : l’élève passe d’abord par la porte « Français » */
      await q.waitForTimeout(600);
      if (await q.locator(".zp-door.zp-fr:not(.zp-closed)").count()) { await q.locator(".zp-door.zp-fr").click(); await q.waitForTimeout(300); }
      return q;
    }
    const kindOf = q => q.evaluate(() => { const t = window.__t, ms = t.mission(t.ses.sid); return ms.kind + (ms.sound ? ":" + ms.sound.id : ""); });
    const prog = q => q.evaluate(() => JSON.parse(JSON.stringify(window.__srv.me.progress)));
    async function answer(q, upTo, how) {
      const info = await q.evaluate(a => {
        const c = document.querySelector(".po-card[data-item]"); if (!c) return null;
        const id = c.getAttribute("data-item"), Zp = window.ZooPosit, order = window.__t.positOrder();
        const it = Zp.byId(id) || Zp.EX.filter(e => e.id === id)[0], stage = Zp.byId(id) ? order.indexOf(Zp.stageOf(it, order)) : -1;
        const tiles = [].slice.call(c.querySelectorAll(".po-choices .if-choice"));
        const good = tiles.findIndex(b => it.f === "im" ? b.textContent === it.w : b.getAttribute("aria-label") === "Image : " + it.pic[1]);
        return { id, stage, good, lim: order.indexOf(a) };
      }, upTo);
      if (!info) return null;
      const mode = how || (info.stage <= info.lim ? "ok" : "ko");
      if (mode === "idk") await q.locator(".po-idk").evaluate(b => b.click());
      else await q.locator(".po-choices .if-choice").nth(mode === "ok" ? info.good : (info.good + 1) % 4).evaluate(b => b.click());
      await q.waitForFunction(id => { const c = document.querySelector(".po-card[data-item]"); return !c || c.getAttribute("data-item") !== id || document.querySelector(".po-end"); }, info.id, { timeout: 8000 }).catch(() => {});
      return info;
    }
    async function pass(q, upTo, how, max) {
      await q.locator("#v-home .go-next").first().evaluate(b => b.click());
      await q.locator(".po-go").waitFor(); await q.locator(".po-go").evaluate(b => b.click());
      await q.locator(".po-card[data-item]").waitFor();
      let n = 0;
      while (!(await q.locator(".po-end").count())) {
        const say = q.locator(".po-choices .if-choice.say");   /* exemple raté : la réponse entourée est à toucher */
        if (await say.count()) { await say.first().evaluate(b => b.click()); await q.waitForTimeout(300); continue; }
        const i = await answer(q, upTo, n < 2 ? "ok" : how); if (!i) { await q.waitForTimeout(200); }
        if (++n > (max || 40)) throw new Error("test trop long");
      }
      return n - 2;
    }
    const S = { simple: { goals: { "s-moi": { lire: TS } } } };

    /* 1. sans attribution : rien */
    let q = await student({});
    assert.ok(!/^posit/.test(await kindOf(q)));
    ok("sans « Apprendre à lire » attribué : aucun test"); await q.context().close();

    /* 2. test proposé seul, élève qui lit jusqu’à « r » ; le Zoo de Calcul a déjà rangé un départ en nombres */
    q = await student(S, { place: { nombres: { res: { id: "d20", i: 4, n: 16, sure: true, ts: 5 } } } });
    const first = await q.evaluate(() => window.__t.positOrder()[0]);
    assert.equal(await kindOf(q), "posit:" + first);
    assert.match(await q.locator("#v-home").textContent(), /Je montre ce que je sais lire/);
    ok("nouvel élève : « Je montre ce que je sais lire » en tête de Ma mission, sans attribution de l’enseignant");
    const nq = await pass(q, "r");
    assert.match(await q.locator(".po-end").textContent(), /Ton chemin est prêt/);
    await q.waitForFunction(() => { const p = window.__srv.me.progress; return p && p.place && p.place.lire && p.place.lire.res; }, null, { timeout: 15000 });
    let p = await prog(q); const res = p.place.lire.res, order = await q.evaluate(() => window.__t.positOrder());
    assert.ok(order.indexOf(res.id) > 0 && Math.abs(order.indexOf(res.id) - (order.indexOf("r") + 1)) <= 1, "départ près de la frontière : " + res.id);
    assert.deepEqual(p.place.nombres, { res: { id: "d20", i: 4, n: 16, sure: true, ts: 5 } }, "le départ des nombres (Zoo de Calcul) est gardé");
    assert.equal((p.results || []).length, 0); assert.ok(!p.listen || !Object.keys(p.listen.done || {}).length);
    ok("test en " + nq + " questions : départ au son « " + res.id + " »" + (res.sure ? ", fiable" : ", à confirmer") + " ; rien n’est validé ; le départ des nombres est conservé");
    await q.locator(".po-end .go-next").evaluate(b => b.click()); await q.waitForTimeout(500);
    const k = await kindOf(q);
    assert.ok(k.split(":")[1] === res.id && !/^posit/.test(k), "mission au son de départ : " + k);
    const skipped = await q.evaluate(([a]) => { const t = window.__t; return t.positOrder().filter(id => t.positOrder().indexOf(id) < t.positOrder().indexOf(a)).length; }, [res.id]);
    ok("Ma mission reprend au son « " + res.id + " » (" + skipped + " sons sautés, non validés)");
    assert.deepEqual(q.errors, []); await q.context().close();

    /* 3. autre appareil : le départ suit l’élève, le test ne revient pas */
    q = await student(S, { place: p.place, posit: p.posit });
    assert.equal((await kindOf(q)).split(":")[1], res.id); assert.ok(!/^posit/.test(await kindOf(q)));
    ok("autre appareil ou reconnexion : même départ, test non reproposé"); await q.context().close();

    /* 4. « Je ne sais pas » partout : arrêt rapide, départ au début, à confirmer */
    q = await student(S, null, { width: 375, height: 667 });
    const n4 = await pass(q, first, "idk");
    await q.waitForFunction(() => { const p = window.__srv.me.progress; return p && p.place && p.place.lire && p.place.lire.res; }, null, { timeout: 15000 });
    p = await prog(q);
    assert.equal(p.place.lire.res.id, first); assert.equal(p.place.lire.res.sure, false); assert.ok(n4 <= 12);
    await q.locator(".po-end .go-next").evaluate(b => b.click()); await q.waitForTimeout(500);
    assert.equal((await kindOf(q)).split(":")[1], first);
    ok("« Je ne sais pas » partout : arrêt en " + n4 + " questions, départ au début, signalé « à confirmer »"); await q.context().close();

    /* 5. départ posé par l’enseignant (« −1 / +1 ») : pas de test ; il gagne sur un test plus ancien */
    q = await student({ simple: { goals: S.simple.goals, start: { "s-moi": { lire: { id: order[3], ts: TS + 5 } } } } });
    assert.equal((await kindOf(q)).split(":")[1], order[3]); assert.ok(!/^posit/.test(await kindOf(q)));
    await q.context().close();
    q = await student({ simple: { goals: S.simple.goals, start: { "s-moi": { lire: { id: order[2], ts: Date.now() + 1e6 } } } } }, { place: { lire: { res: { id: order[6], ts: 10 } } } });
    assert.equal((await kindOf(q)).split(":")[1], order[2]);
    ok("départ posé par l’enseignant : aucun test, et il gagne sur un test plus ancien"); await q.context().close();

    /* 6. attribution de l’enseignant (mode Expert) : inchangée, elle passe avant le test proposé seul */
    q = await student({ simple: S.simple, posit: { "s-moi": { asg: { ts: 42, son: first, pos: 0 } } } });
    const asg = await q.evaluate(() => { const t = window.__t; return t.mission(t.ses.sid).posit; });
    assert.equal(asg.ts, 42); assert.ok(!asg.auto);
    ok("positionnement attribué par l’enseignant (Expert) : inchangé, prioritaire"); await q.context().close();

    console.log("OK · positionnement en lecture proposé seul : " + checks + " vérifications");
  } finally { await browser.close(); server.kill(); }
})().catch(e => { console.error("ECHEC :", e.message || e); process.exit(1); });
