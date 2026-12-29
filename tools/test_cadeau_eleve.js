/* « 🎁 Offrir une récompense » : bouton 🎁 à la place du crayon ✏️ à côté du prénom de la fiche (Lecture et Calcul), plus d’entrée dans ⋯.
   Faux serveur et élèves fictifs uniquement :
   python3 tools/build_test_pages.py && node tools/test_cadeau_eleve.js
   Vérifie : bouton 🎁 au même endroit que l’ancien crayon (libellé, infobulle), plus de cadeau dans ⋯ (une seule entrée Renommer, Suspendre, Supprimer gardés), fenêtre « Offrir une récompense », rien d’envoyé à l’ouverture ni en annulant,
   défauts 10 pièces / 1 partie, bornes 1–100 et 1–20, saisie non entière refusée, un seul envoi même en double toucher,
   anciens boutons retirés de « Tous les résultats », admin : entrée marquée administration pour l’élève d’un autre compte. */
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const path = require("node:path");
(async () => {
  const port = 8798, url = "http://127.0.0.1:" + port;
  const server = spawn("python3", ["-u", "-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", path.join(__dirname, "test-site")]);
  let browser;
  try {
    await require("./serveur_essai").pret(server, port);
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
    for (const vp of [{ width: 1300, height: 900 }, { width: 375, height: 667 }]) {
      const p = await browser.newPage({ viewport: vp, reducedMotion: "reduce" });
      const errors = []; p.on("pageerror", e => errors.push(e.message));
      await p.route("**/*", r => r.request().url().startsWith(url + "/") ? r.continue() : r.abort());
      await p.addInitScript(() => { localStorage.setItem("sb-test-auth-token", JSON.stringify({ access_token: "x" })); });
      await p.goto(url + "/enseignants-test.html?role=teacher&teacher=1&pedago=1");
      await p.locator('.teacher-nav [data-tab="pedagogie"]').evaluate(el => el.click());
      await p.locator(".pb-kid").first().waitFor();
      /* Compte les appels aux deux fonctions de cadeau */
      await p.evaluate(() => { const c = window.__auth; window.__giftCalls = []; const C = window.ZooPedaCtx().client; const rpc = C.rpc.bind(C);
        C.rpc = (n, a) => { if (/^teacher_give_(coins|credits)$/.test(n)) window.__giftCalls.push([n, a]); return rpc(n, a); }; });
      const MORE = ".more-btn[title^='Autres actions pour']:not([title*='classe']):visible", box = p.locator(".gift-box");
      /* L’écran peut se redessiner quand des données arrivent (calcul, présence) : on rouvre le menu si besoin */
      async function openGift() { for (let k = 0; k < 5; k++) { try { await p.locator(".pb-fhead h3 .pb-gift").click({ timeout: 3000 }); await box.waitFor({ timeout: 3000 }); return; } catch (e) { await p.waitForTimeout(500); } } throw new Error("bouton cadeau introuvable"); }
      const calls = () => p.evaluate(() => window.__giftCalls.slice());
      const kid = p.locator(".pb-kid").first(); const name = (await kid.locator(".pb-kname, b, strong").first().textContent().catch(() => null)) || "";
      await kid.click(); await p.locator(".pb-c1reg").waitFor();
      const nick = await p.evaluate(() => { const h = document.querySelector(".pb-fhead h3"); return h ? h.textContent.replace(/🎁/g, "").trim().replace(/^\S+\s+/, "") : ""; });
      /* Anciens boutons retirés */
      await p.locator(".pb-c1fold").click(); await p.locator("summary", { hasText: "Tous les résultats de français" }).click();
      await p.locator(".pd-details, .pb-fall .pd-card, .pb-fall *").first().waitFor();
      assert.equal(await p.locator(".pd-gift").count(), 0, "plus de boutons « Donner 10 pièces / des parties » dans Tous les résultats");
      assert.equal(await p.locator("text=Donner 10 pièces d’or").count(), 0);
      /* Menu ⋯ */
      await p.waitForTimeout(1500); const more = p.locator(MORE).first();
      await more.click();
      const items = await p.locator(".more-pop:not(.hidden) button").allTextContents();
      assert.equal(items.filter(t => /cadeau|récompense/i.test(t)).length, 0, "plus de cadeau dans ⋯ : " + items.join(" | "));
      assert.equal(items.filter(t => /Renommer/.test(t)).length, 1, "une seule entrée Renommer");
      assert.ok(items.some(t => /Renommer/.test(t)) && items.some(t => /Suspendre/.test(t)) && items.some(t => /Supprimer/.test(t)), "autres actions gardées");
      const g = p.locator(".pb-fhead h3 .pb-gift");
      assert.equal(await g.count(), 1, "un seul bouton 🎁"); assert.equal(await p.locator(".pb-fhead h3 .pb-rename:not(.pb-gift)").count(), 0, "plus de crayon");
      assert.equal(await g.getAttribute("title"), "Offrir une récompense"); assert.equal(await g.getAttribute("aria-label"), "Offrir une récompense à " + nick);
      assert.equal(await g.textContent(), "🎁");
      const gb = await g.boundingBox(), hb = await p.locator(".pb-fhead h3").boundingBox(); assert.ok(gb.width < 60 && gb.height < 50, "petit bouton, pas une tuile : " + JSON.stringify(gb)); assert.ok(gb.x > hb.x && gb.x + gb.width <= hb.x + hb.width + 2, "dans le titre, à côté du prénom");
      assert.equal(await p.locator(".pb-fhead h3 .pb-gift[data-admin-action]").count(), 0, "son propre élève : pas marqué administration");
      await p.keyboard.press("Escape"); await p.waitForTimeout(1500); await openGift();
      assert.equal(await p.locator(".dlg-ov[role=dialog]").getAttribute("aria-label"), "Offrir une récompense à " + nick, "nom de la fenêtre");
      assert.match(await box.locator(".dlg-text").textContent(), new RegExp("Offrir une récompense à " + nick));
      assert.deepEqual(await calls(), [], "rien envoyé à l’ouverture");
      const ok = box.locator(".dlg-row button").first(), inp = box.locator("input");
      assert.equal(await inp.inputValue(), "10"); assert.equal(await ok.textContent(), "Donner 10 pièces d’or à " + nick);
      await box.locator("button[aria-label='Un de plus']").click(); assert.equal(await ok.textContent(), "Donner 11 pièces d’or à " + nick);
      await inp.fill("100"); assert.equal(await box.locator("button[aria-label='Un de plus']").isDisabled(), true, "plafond 100 pièces");
      await inp.fill("101"); assert.equal(await ok.isDisabled(), true, "101 refusé");
      await inp.fill("2.5"); assert.equal(await ok.isDisabled(), true, "nombre non entier refusé");
      await inp.fill("0"); assert.equal(await ok.isDisabled(), true, "0 refusé");
      await inp.fill("1"); assert.equal(await box.locator("button[aria-label='Un de moins']").isDisabled(), true, "plancher 1");
      assert.equal(await ok.textContent(), "Donner 1 pièce d’or à " + nick);
      /* Parties : défaut 1, plafond 20 */
      await box.locator(".gift-kind", { hasText: "Parties" }).click();
      assert.equal(await inp.inputValue(), "1"); assert.equal(await ok.textContent(), "Donner 1 partie à " + nick);
      await inp.fill("21"); assert.equal(await ok.isDisabled(), true, "21 parties refusé");
      await inp.fill("20"); assert.equal(await ok.isDisabled(), false);
      /* Annuler : rien d’envoyé */
      await box.locator("button", { hasText: "Annuler" }).click(); await box.waitFor({ state: "detached" });
      assert.deepEqual(await calls(), [], "rien envoyé en annulant");
      /* Envoi de 3 parties, double toucher = un seul envoi */
      await openGift();
      assert.equal(await inp.inputValue(), "10", "la fenêtre se rouvre sur 10 pièces");
      await box.locator(".gift-kind", { hasText: "Parties" }).click(); await inp.fill("3");
      await ok.evaluate(b => { b.click(); b.click(); });
      await box.waitFor({ state: "detached" });
      let c = await calls(); assert.equal(c.length, 1, "un seul envoi : " + JSON.stringify(c));
      assert.equal(c[0][0], "teacher_give_credits"); assert.equal(c[0][1].p_amount, 3);
      await p.locator(".msg", { hasText: "3 parties envoyées à " + nick }).first().waitFor();
      /* Envoi de 10 pièces au clavier (Entrée) */
      await openGift();
      await inp.press("Enter"); await box.waitFor({ state: "detached" });
      c = await calls(); assert.equal(c.length, 2); assert.deepEqual([c[1][0], c[1][1].p_amount], ["teacher_give_coins", 10]);
      await p.locator(".msg", { hasText: "10 pièces d’or envoyées à " + nick }).first().waitFor();
      assert.equal(await p.evaluate(() => window.__auth.gifts.length), 1, "faux serveur : un seul don de pièces");
      assert.deepEqual(errors, [], "aucune erreur de page");
      console.log(vp.width + " px · enseignant : OK (" + nick + ")");
      await p.close();
    }
    /* Admin : entrée présente, marquée « administration » pour l’élève d’un autre compte */
    const p = await browser.newPage({ viewport: { width: 1300, height: 900 }, reducedMotion: "reduce" });
    const errors = []; p.on("pageerror", e => errors.push(e.message));
    await p.route("**/*", r => r.request().url().startsWith(url + "/") ? r.continue() : r.abort());
    await p.addInitScript(() => { localStorage.setItem("sb-test-auth-token", JSON.stringify({ access_token: "x" })); });
    await p.goto(url + "/enseignants-test.html?pedago=1");
    await p.locator('.teacher-nav [data-tab="pedagogie"]').evaluate(el => el.click());
    await p.locator(".pb-kid").first().waitFor(); await p.locator(".pb-kid").first().click(); await p.locator(".pb-c1reg").waitFor();
    const gbtn = p.locator(".pb-fhead h3 .pb-gift"); await gbtn.waitFor();
    await p.locator(".more-btn[title^='Autres actions pour']:not([title*='classe']):visible").first().click();
    const its = await p.locator(".more-pop:not(.hidden) button").allTextContents(); assert.equal(its.filter(t => /cadeau|récompense/i.test(t)).length, 0); assert.equal(its.filter(t => /Renommer/.test(t)).length, 1); await p.keyboard.press("Escape");
    const info = await p.evaluate(() => { const C = window.ZooPedaCtx(); return { me: C.currentUser.id, ids: C.allStudents.map(s => s.teacher_id) }; });
    const adm = await gbtn.getAttribute("data-admin-action");
    const other = await p.evaluate(() => { const C = window.ZooPedaCtx(); const b = window.ZooPeda.giftBtn({ id: "zz", nickname: "Zoé", teacher_id: "autre-compte", class_id: "c9" }, false, () => {}); return { l: b.getAttribute("aria-label"), adm: b.hasAttribute("data-admin-action") }; });
    assert.deepEqual(other, { l: "Offrir une récompense à Zoé", adm: true }, "admin : élève d’un autre compte = action d’administration");
    await gbtn.click(); await p.locator(".gift-box").waitFor();
    assert.equal(await p.locator(".gift-box[data-admin-surface]").count(), 0, "son propre élève : pas de bandeau Administration");
    await p.locator(".gift-box button", { hasText: "Annuler" }).click();
    console.log("admin : élève d’un autre compte → entrée marquée administration");
    console.log("admin : bouton présent" + (adm !== null ? ", marquée administration" : " (élève de l’admin)") + " · " + JSON.stringify(info.me));
    assert.deepEqual(errors, []);
    await p.close();
    /* Enseignant : jamais d’entrée cadeau pour l’élève d’un autre compte */
    const q = await browser.newPage({ viewport: { width: 1300, height: 900 } });
    await q.route("**/*", r => r.request().url().startsWith(url + "/") ? r.continue() : r.abort());
    await q.addInitScript(() => { localStorage.setItem("sb-test-auth-token", JSON.stringify({ access_token: "x" })); });
    await q.goto(url + "/enseignants-test.html?role=teacher&teacher=1&pedago=1");
    await q.locator('.teacher-nav [data-tab="pedagogie"]').evaluate(el => el.click()); await q.locator(".pb-kid").first().waitFor();
    const none = await q.evaluate(() => { const C = window.ZooPedaCtx(), n = window.ZooPeda.giftBtn({ id: "zz", nickname: "Zoé", teacher_id: "autre-compte", class_id: "c9" }, false, () => {}); const m = C.studentActions({ id: "zz", nickname: "Zoé", teacher_id: "autre-compte", class_id: "c9" }, () => {}); return { btn: n.nodeType === 1, menu: [...m.querySelectorAll(".more-pop button")].map(b => b.textContent) }; });
    assert.equal(none.btn, false, "enseignant : pas de bouton 🎁 pour un élève d’un autre compte");
    assert.ok(!none.menu.some(t => /cadeau|récompense/i.test(t)), "enseignant : pas de cadeau dans ⋯ : " + none.menu.join(" | "));
    console.log("enseignant : aucun cadeau proposé pour l’élève d’un autre compte");
    console.log("Tout est bon.");
  } finally { if (browser) await browser.close(); server.kill(); }
})().catch(e => { console.error(e); process.exit(1); });
