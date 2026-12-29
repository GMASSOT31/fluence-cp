/* Faits numériques puis « Jouer » / « Boutique » (28/12/2026) : une série de faits vient de finir, sa mémoire est en cours d’envoi, l’élève ouvre aussitôt
   la salle de jeux ou la boutique (cadre du Zoo de Lecture, qui charge puis enregistre lui-même la progression).
   Vérifie : le cadre attend la fin de l’envoi ; aucun « Progression modifiée ailleurs » ; ni série, ni étoile, ni pièce, ni partie perdue ou comptée deux fois ;
   la série suivante, après le jeu, s’enregistre normalement ; réponse lente (plus de 8 s) : carte d’attente au lieu du cadre, jamais de faux conflit,
   alors qu’une vraie modification sur un autre appareil reste signalée ; envoi sans réponse : rien de perdu.
   La page et le cadre partagent ICI le même faux serveur (progression, version, pièces), comme dans la vraie vie ; élève fictif, rien ne sort.
   Usage (depuis la racine) : python3 tools/build_test_pages.py && node tools/test_faits_cadre.js   (SITE=dossier : essayer une autre version) */
const path = require("path"), assert = require("assert"), { spawn } = require("child_process"), { chromium } = require("playwright");
const SITE = process.env.SITE || path.join(__dirname, "test-site"), PORT = 8936, BASE = "http://127.0.0.1:" + PORT + "/";
const sleep = ms => new Promise(r => setTimeout(r, ms));
let checks = 0; function ok(l) { checks++; console.log("  ✓ " + l); }
const SIMPLE = { simple: { level: { s1: "ce1" }, goals: { s1: { faits: 1700000000000 } } } };
const SEED = { faits: { v: 1, intro: { c10: 1, dbl: 1, moi: 1 }, u: {}, f: {} }, place: { faits: { res: { id: "ce1", sure: true, why: "ok", q: 20, dk: 0, ts: 5, fam: {}, left: [], lv: "ce1", prop: "keep" } } } };

/* posé avant chaque page (et dans le cadre) : voix muette ; dans le cadre, les fonctions de la progression passent par le faux serveur de la page ;
   __tenir() retient les enregistrements de la PAGE jusqu’à __lacher() ; chaque enregistrement est noté dans __journal */
function harness([extra, doc]) {
  window.SpeechSynthesisUtterance = function (t) { this.text = t; };
  Object.defineProperty(window, "speechSynthesis", { value: { speak(u) { if (u.onend) setTimeout(u.onend, 5); }, cancel() {}, getVoices() { return []; }, speaking: false, pending: false, addEventListener() {} }, configurable: true });
  window.__labSeed = function (lab) { lab.teacherExtra = extra; Object.assign(lab.doc, doc); };
  var embed = window.parent !== window, real, gate = null, open = null;
  window.__tenir = function () { gate = new Promise(function (r) { open = r; }); };
  window.__lacher = function () { if (open) open(); gate = null; open = null; };
  var SHARED = ["student_get_progress_v2", "student_save_progress_v2", "student_claim_coins", "student_claim_credits", "student_session_profile"];
  Object.defineProperty(window, "supabase", { configurable: true, get: function () { return real; }, set: function (v) {
    if (!v || !v.createClient) { real = v; return; }
    var make = v.createClient;
    real = { createClient: function () {
      var c = make.apply(v, arguments), rpc = c.rpc, top = window.parent;
      c.rpc = function (name, a) {
        var lab = top.__lab, save = name === "student_save_progress_v2";
        var target = embed && SHARED.indexOf(name) >= 0 ? function () { return top.__client.rpc(name, a); } : function () { return rpc.call(c, name, a); };
        if (save && !embed) top.__enVol = (top.__enVol || 0) + 1;
        return Promise.resolve(save && !embed && gate ? gate : null).then(target).then(function (r) {
          if (save) {
            if (!embed) top.__enVol--;
            top.__journal = (top.__journal || []).concat([{ de: embed ? "cadre" : "page", cadreOuvert: !!top.document.getElementById("zoo-frame"), refus: r.error ? String(r.error.message) : "" }]);
            if (!r.error && embed) lab.realWallet = { coins: a.p_progress.coins, credits: a.p_progress.credits };
          }
          return r;
        });
      };
      if (!embed && !window.__client) window.__client = { rpc: function (n, a) { return rpc.call(c, n, a); } };
      return c;
    } };
  } });
}
async function ouvre(b) {
  const ctx = await b.newContext({ viewport: { width: 1200, height: 800 }, reducedMotion: "reduce" });
  await ctx.route("**/*", r => r.request().url().startsWith(BASE) ? r.continue() : r.abort());
  const p = await ctx.newPage(); p.errs = [];
  p.on("pageerror", e => p.errs.push(e.message)); p.on("dialog", d => d.dismiss());
  await p.addInitScript(harness, [SIMPLE, SEED]);
  await p.goto(BASE + "labo-calcul-test.html?tk=jetonCadre"); await sleep(1500);
  return p;
}
const etat = p => p.evaluate(() => ({ j: window.__journal || [], vol: window.__enVol || 0, v: __lab.version, doc: JSON.parse(JSON.stringify(__lab.doc)), wallet: Object.assign({}, __lab.realWallet), pending: __lab.pending, pendingCredits: __lab.pendingCredits || 0,
  sent: (__lab.sent || []).length, cadre: !!document.getElementById("zoo-frame"), vue: (document.getElementById("zoo-frame") || {}).src || "", drift: __lab.walletDrift || 0 }));
const cadre = p => p.frames().filter(f => /integre=1/.test(f.url()))[0];
const toucher = (p, v) => p.evaluate(x => { document.querySelector('[data-go="' + x + '"]').click(); }, v);
async function pret(p, max) {
  for (let i = 0; i < (max || 60); i++) { const f = cadre(p); if (f && await f.evaluate(() => !!window.__t && document.body.classList.contains("mode-student")).catch(() => false)) { await sleep(900); return f; } await sleep(150); }
  return null;
}
const gagne = (f, id) => f.evaluate(k => { const d = __t.getData(); d.results.push({ id: k, sid: "s1", sound: "voy", k: "s", mclm: 41, ts: 5, src: "train" }); __t.save(); }, id);
const combien = (doc, id) => ((doc && doc.results) || []).filter(r => r.id === id).length;
const bloque = async p => { const f = cadre(p); return !!f && await f.evaluate(() => !!document.getElementById("sync-warning")); };
const sortir = p => p.evaluate(() => { document.querySelector(".next-bar .go-next").click(); });
const refus = (s, from) => s.j.slice(from || 0).filter(x => x.refus).map(x => x.de + " : " + x.refus);

/* une série de faits, toutes les bulles justes du premier coup, jusqu’au bilan (roue comprise) */
async function serie(p) {
  await p.evaluate(() => { document.querySelector(".fj-home .home-next").click(); }); await sleep(800);
  if (await p.locator(".fj-intro .go-next").count()) { await p.evaluate(() => document.querySelector(".fj-intro .go-next").click()); await sleep(500); }
  const n = await p.evaluate(() => document.querySelectorAll(".dots .dot").length);
  for (let i = 0; i < n; i++) {
    await p.evaluate(() => { const t = document.querySelector(".fj-target"), l = document.querySelector(".fj-link").textContent, s = Number(t.textContent.replace(/[^\d]/g, ""));
      const g = /= 10/.test(l) ? 10 - s : /double/.test(l) ? s * 2 : s / 2; document.querySelector('.fj-choice[data-n="' + g + '"]').click(); });
    await sleep(850);
  }
  for (let k = 0; k < 140; k++) {
    await sleep(150);
    const st = await p.evaluate(() => {
      const vis = n => !!n && !n.hidden && n.offsetParent !== null, hub = document.querySelector(".reward-wheel-hub");
      if (document.querySelector(".fj-end")) return "bilan";
      let done = null; Array.from(document.querySelectorAll("#view button")).forEach(b => { if (b.textContent === "Continuer" && vis(b)) done = b; });
      if (done && hub) { done.click(); return "roue"; }
      if (hub && vis(hub) && !hub.disabled) { hub.click(); return "roue"; }
      return "attente";
    });
    if (st === "bilan") return n;
  }
  throw new Error("bilan jamais affiché");
}

(async () => {
  const srv = spawn("python3", ["-m", "http.server", String(PORT), "--bind", "127.0.0.1", "--directory", SITE], { stdio: "ignore" });
  await sleep(700);
  const b = await chromium.launch();
  try {
    let p, f, s, s0, unit, w;
    for (const v of ["jeux", "boutique"]) {
      const nom = v === "jeux" ? "Jouer" : "Boutique";
      p = await ouvre(b);
      unit = await p.evaluate(() => document.querySelector(".fj-home .home-next").getAttribute("data-fj"));
      assert.ok(/^f[cdm][1-3]$/.test(unit), "la mission propose une étape des faits");
      s0 = await etat(p);
      /* 1. la série se termine ; l’enregistrement de sa mémoire est retenu (réseau lent) ; l’élève touche le menu AUSSITÔT, au bilan */
      await p.evaluate(() => window.__tenir());
      await serie(p); await sleep(900);   /* pièces et roue de la série reprises */
      s = await etat(p);
      assert.equal(s.vol, 1, "l’envoi de la mémoire des faits est en route au moment du toucher"); assert.equal(s.j.length, 0);
      assert.equal(s.sent, 1, "une seule série envoyée au serveur");
      w = s.wallet; assert.ok(w.coins > s0.wallet.coins, "pièces de la série reçues"); assert.equal(s.pending, 0);
      await toucher(p, v); await sleep(1300);
      s = await etat(p);
      assert.equal(s.cadre, false, nom + " touché pendant l’envoi : le cadre n’est pas encore ouvert");
      assert.equal(s.vol, 1);
      await p.evaluate(() => window.__lacher());
      f = await pret(p); assert.ok(f, nom + " : le cadre s’ouvre dès que l’envoi est fini");
      s = await etat(p);
      /* pendant l’envoi retenu, les pièces et la roue de la série ont changé la version : l’envoi est refusé une fois puis refait (contrôle de version) ; le cadre attend aussi ce second essai */
      assert.ok(s.j.length >= 1 && s.j.every(x => x.de === "page" && !x.cadreOuvert), "tous les enregistrements de la page sont faits AVANT l’ouverture du cadre : " + JSON.stringify(s.j));
      assert.equal(s.j[s.j.length - 1].refus, "", "le dernier est accepté"); assert.ok(s.j.slice(0, -1).every(x => /SYNC_CONFLICT/.test(x.refus)), "avant lui, seulement des refus de version, refaits tout seuls");
      const n0 = s.j.length;
      assert.equal(s.doc.faits.u[unit].r, 1); assert.equal(s.doc.faits.u[unit].ok, 1, "la série réussie est dans la progression du serveur");
      const faits1 = JSON.stringify(s.doc.faits), place1 = JSON.stringify(s.doc.place.faits);
      ok(nom + " touché à la fin d’une série de faits : le cadre attend la fin de l’envoi, la série est enregistrée avant son ouverture");

      /* 2. l’élève joue ou achète : le cadre enregistre toute la progression ; rien n’est refusé, les faits restent intacts, le portefeuille ne bouge pas tout seul */
      await gagne(f, "jeu1"); await sleep(1800);
      await gagne(f, "jeu2"); await sleep(1800);
      s = await etat(p);
      assert.equal(await bloque(p), false, "aucun « Progression modifiée ailleurs »"); assert.deepEqual(refus(s, n0), [], "aucun enregistrement refusé depuis l’ouverture du cadre");
      assert.ok(s.j.filter(x => x.de === "cadre").length >= 2, "le cadre a bien enregistré");
      assert.equal(s.j.filter(x => x.de === "page" && x.cadreOuvert).length, 0, "la page n’écrit rien pendant que le cadre est ouvert");
      assert.equal(combien(s.doc, "jeu1"), 1); assert.equal(combien(s.doc, "jeu2"), 1);
      assert.equal(JSON.stringify(s.doc.faits), faits1, "mémoire des faits inchangée par les enregistrements du cadre");
      assert.equal(JSON.stringify(s.doc.place.faits), place1, "résultat du positionnement inchangé");
      assert.deepEqual(s.wallet, w, "pièces et parties : ni perdues ni doublées"); assert.equal(s.pending, 0); assert.equal(s.pendingCredits, 0); assert.equal(s.sent, 1);
      ok(nom + " : deux enregistrements du cadre acceptés, mémoire des faits et positionnement intacts, gains ni perdus ni doublés");

      /* 3. retour à la mission, deuxième série : elle valide l’étape et s’enregistre par-dessus ce que le cadre a écrit */
      await sortir(p); await sleep(1500);
      assert.equal((await etat(p)).cadre, false, "« Mon étape suivante » ferme le cadre");
      await serie(p); await sleep(1500);
      s = await etat(p);
      assert.deepEqual(refus(s, n0), [], "aucun refus après le retour"); assert.equal(s.sent, 2, "deux séries envoyées, pas une de plus");
      assert.equal(s.doc.faits.u[unit].r, 2); assert.equal(s.doc.faits.u[unit].ok, 2, "deux séries réussies distinctes : étape validée");
      assert.equal(combien(s.doc, "jeu1"), 1); assert.equal(combien(s.doc, "jeu2"), 1, "ce que le cadre a enregistré est toujours là");
      assert.ok(s.wallet.coins >= w.coins && s.pending === 0, "pièces de la deuxième série ajoutées, rien en attente");
      assert.equal(s.drift, 0, "le portefeuille n’a jamais été modifié par un enregistrement de la page");
      assert.deepEqual(p.errs, []);
      ok(nom + " puis retour : la série suivante s’enregistre sans conflit, étape validée, rien d’effacé");
      await p.context().close();
    }

    /* 4. deux touchers pendant l’attente (Jouer puis Boutique) : un seul cadre, le dernier choix */
    p = await ouvre(b);
    await p.evaluate(() => window.__tenir()); await serie(p); await sleep(900);
    await toucher(p, "jeux"); await sleep(300); await toucher(p, "boutique"); await sleep(700);
    assert.equal((await etat(p)).cadre, false);
    await p.evaluate(() => window.__lacher());
    f = await pret(p); s = await etat(p); const n4 = s.j.length;
    assert.ok(f && /vue=boutique/.test(s.vue), "c’est la boutique qui s’ouvre"); assert.equal(await p.locator("#zoo-frame").count(), 1, "un seul cadre");
    await gagne(f, "achat"); await sleep(1800); s = await etat(p);
    assert.equal(await bloque(p), false); assert.deepEqual(refus(s, n4), []); assert.equal(combien(s.doc, "achat"), 1);
    assert.deepEqual(p.errs, []);
    ok("Jouer puis Boutique touchés pendant l’attente : un seul cadre (le dernier choix), aucun conflit");
    await p.context().close();

    /* 5. réponse LENTE (plus de 8 s) : le cadre ne s’ouvre pas tant que l’envoi est incertain ; carte d’attente, retour à la mission possible, rien de perdu ;
          quand la réponse arrive enfin, tout est enregistré AVANT l’ouverture du cadre : aucun faux « Progression modifiée ailleurs » */
    for (const cas of ["attend", "revient"]) {
      p = await ouvre(b);
      unit = await p.evaluate(() => document.querySelector(".fj-home .home-next").getAttribute("data-fj"));
      await p.evaluate(() => window.__tenir()); await serie(p); await sleep(900);
      const t0 = Date.now(); await toucher(p, "jeux");
      let carte = false; for (let i = 0; i < 70 && !carte; i++) { await sleep(200); carte = await p.locator(".fj-wait").count() > 0; }
      const dt = Date.now() - t0;
      assert.ok(carte, "à l’échéance, une carte d’attente remplace le cadre"); assert.ok(dt < 13000, "échéance bornée (" + dt + " ms)");
      await sleep(Math.max(0, 9500 - (Date.now() - t0)));   /* plus de 8 s après le toucher : l’envoi n’a toujours pas répondu */
      s = await etat(p);
      assert.equal(s.cadre, false, "plus de 8 s sans réponse : le cadre n’est toujours pas ouvert"); assert.equal(s.vol, 1, "l’envoi est toujours en route"); assert.equal(s.j.length, 0);
      assert.match(await p.locator(".fj-wait").innerText(), /Ta série s’enregistre encore/); /* depuis l’intégration avec l’audit A02 (#636), c’est la carte commune de la page qui s’affiche : elle ne promet plus « rien n’est perdu » tant que le serveur
         n’a pas répondu. La garantie réelle (série gardée sur la tablette) est contrôlée plus bas, par l’état et non par le texte. */
      assert.equal(await p.locator(".fj-wait").count(), 1, "une seule carte d’attente"); assert.equal(await p.locator(".fj-wait.frame-wait").count(), 1, "la carte commune de la page");
      assert.ok(!/rien n’est perdu|est gardé/.test(await p.locator(".fj-wait").innerText()), "la carte ne promet rien tant que le serveur n’a pas répondu");
      assert.equal(await p.locator(".next-bar .go-next").count(), 1, "le retour à la mission reste proposé"); assert.equal(await p.locator("#sync-warning").count(), 0);
      await p.locator(".fj-wait .fj-retry").click(); await sleep(300);
      assert.equal((await etat(p)).cadre, false, "« Réessayer » pendant l’envoi : toujours pas de cadre"); assert.match(await p.locator(".fj-wait-msg").innerText(), /Pas encore/);
      assert.equal(await p.evaluate(u => JSON.parse(localStorage.getItem("zoo_faits:s1")).mem.u[u].ok, unit), 1, "la série est gardée sur la tablette");
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true);
      if (cas === "attend") {
        /* l’élève attend sur la carte : la réponse arrive, le cadre s’ouvre tout seul */
        await p.evaluate(() => window.__lacher());
        f = await pret(p); assert.ok(f, "réponse arrivée : le cadre s’ouvre tout seul"); assert.equal(await p.locator(".fj-wait").count(), 0);
      } else {
        /* l’élève retourne à sa mission (rien ne le bloque), la réponse arrive pendant qu’il est à l’accueil, puis il rouvre « Jouer » */
        await sortir(p); await sleep(700);
        assert.equal(await p.locator(".fj-home .home-next").count(), 1, "retour à la mission : l’accueil est utilisable"); assert.equal((await etat(p)).cadre, false);
        await p.evaluate(() => window.__lacher()); await sleep(1200);
        assert.equal((await etat(p)).cadre, false, "la réponse arrive à l’accueil : aucun cadre ne s’ouvre dans le dos de l’élève");
        await toucher(p, "jeux"); f = await pret(p); assert.ok(f, "« Jouer » rouvert après l’envoi : le cadre s’ouvre");
      }
      s = await etat(p); const n5 = s.j.length;
      assert.ok(n5 >= 1 && s.j.every(x => x.de === "page" && !x.cadreOuvert) && !s.j[n5 - 1].refus, "réponse lente : la série est enregistrée avant l’ouverture du cadre : " + JSON.stringify(s.j));
      assert.equal(s.doc.faits.u[unit].ok, 1, "la série est bien sur le serveur, une seule fois"); assert.equal(s.doc.faits.u[unit].r, 1); assert.equal(s.sent, 1);
      w = s.wallet;
      await gagne(f, "lent1"); await sleep(1800); await gagne(f, "lent2"); await sleep(1800);
      s = await etat(p);
      assert.equal(await bloque(p), false, "réponse lente : AUCUN « Progression modifiée ailleurs »"); assert.deepEqual(refus(s, n5), []);
      assert.equal(combien(s.doc, "lent1"), 1); assert.equal(combien(s.doc, "lent2"), 1); assert.equal(s.doc.faits.u[unit].ok, 1); assert.deepEqual(s.wallet, w);
      if (cas === "attend") {
        /* à ne pas confondre : une VRAIE modification sur un autre appareil est toujours signalée */
        await p.evaluate(() => { __lab.version++; }); await gagne(f, "autre"); await sleep(1800);
        assert.equal(await bloque(p), true, "progression réellement modifiée sur un autre appareil : l’avertissement reste affiché");
        await sortir(p); await sleep(3200); assert.equal((await etat(p)).cadre, false, "cadre en conflit réel : on peut toujours sortir");
      }
      assert.deepEqual(p.errs, []);
      ok(cas === "attend" ? "réponse lente (plus de 8 s) : carte d’attente (" + Math.round(dt / 100) / 10 + " s), jamais de cadre pendant l’envoi, ouverture toute seule à la réponse, aucun faux conflit ; un vrai autre appareil reste signalé"
        : "réponse lente puis retour à la mission : accueil utilisable, rien ne s’ouvre dans le dos de l’élève, « Jouer » rouvert ensuite sans conflit, série ni perdue ni doublée");
      await p.context().close();
    }

    /* 6. l’envoi ne répond JAMAIS : l’élève n’est pas coincé (mission accessible), le cadre reste fermé, la série reste sur la tablette et repart à l’ouverture suivante */
    p = await ouvre(b);
    unit = await p.evaluate(() => document.querySelector(".fj-home .home-next").getAttribute("data-fj"));
    await p.evaluate(() => window.__tenir()); await serie(p); await sleep(900);
    await toucher(p, "boutique");
    for (let i = 0; i < 70 && !(await p.locator(".fj-wait").count()); i++) await sleep(200);
    assert.match(await p.locator(".fj-wait").innerText(), /La boutique s’ouvrira dès que c’est fini/);
    await sortir(p); await sleep(700);
    assert.equal(await p.locator(".fj-home .home-next").count(), 1, "mission accessible");
    const ctx6 = p.context(); await p.close();
    p = await ctx6.newPage(); p.errs = []; p.on("pageerror", e => p.errs.push(e.message));
    await p.goto(BASE + "labo-calcul-test.html?tk=jetonCadre"); await sleep(2200);   /* nouvelle visite sur la même tablette : faux serveur neuf (la série n’y est pas), copie locale gardée */
    s = await etat(p);
    assert.equal(s.doc.faits.u[unit].ok, 1, "à l’ouverture suivante, la série gardée sur la tablette est renvoyée"); assert.equal(s.doc.faits.u[unit].r, 1);
    assert.deepEqual(p.errs, []);
    ok("envoi sans réponse : carte d’attente, mission accessible, cadre jamais ouvert ; la série gardée sur la tablette est renvoyée à l’ouverture suivante");
    await ctx6.close();

    console.log("OK · faits numériques puis Jouer / Boutique : " + checks + " vérifications");
  } catch (e) { console.log(e && e.stack || e); process.exitCode = 1; }
  finally { await b.close(); srv.kill(); }
})();
