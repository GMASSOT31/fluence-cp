/* Recette de la vraie démo publique, en local : visites courte et complète, réussite et échec, exploration libre,
   fiche de Léo côté enseignant, appareil partagé, jeux et navigation. Bureau et iPhone émulé (Chromium, pas Safari).
   Sans accès à un serveur de production, sans appareil audio ni micro.
   CAPTURES=dossier : garde des images des étapes « Le résultat » et « Le suivi ». */
const { chromium, devices } = require('playwright');
const { spawn } = require('child_process'), { once } = require('events'), path = require('path'), A = require('assert');
const port = 8892, base = 'http://127.0.0.1:' + port + '/';
const PHONE = devices['iPhone 13'], DESK = { viewport: { width: 1280, height: 900 } };
let browser;

async function open(device, url, init) {
  const ctx = await browser.newContext({ ...device, reducedMotion: 'reduce' });
  const out = [], errors = [];
  await ctx.route('**/*', route => {
    const q = route.request();
    if (q.url().startsWith(base)) return route.continue();
    // seule lecture publique tolérée : la liste des voix enregistrées (bloquée ici)
    if ((q.method() !== 'GET' || /supabase\.co/.test(q.url())) && !q.url().endsWith('/rpc/get_voice_overrides')) out.push(q.method() + ' ' + q.url());
    return route.abort();
  });
  await ctx.addInitScript(() => {
    window.__mic = 0;
    if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = () => { window.__mic++; throw new Error('Aucun micro'); };
    window.speechSynthesis = undefined;
  });
  if (init) await ctx.addInitScript(init);
  const p = await ctx.newPage(); p.setDefaultTimeout(20000); p.on('pageerror', e => errors.push(e.message));
  await p.goto(base + url);
  return { p, async close() {
    A.equal(await p.evaluate(() => window.__mic), 0, 'pas de micro');
    A.equal(await p.evaluate(() => !!(window.ZOO_DEMO || window.zooDemo)), true, 'toujours en démo');
    A.deepEqual(await p.evaluate(() => Object.keys(localStorage).filter(k => /leo|Léo|s-leo/.test(k + localStorage[k]))), [], 'résultat de Léo jamais dans la mémoire durable');
    A.deepEqual(out, [], 'aucun appel au vrai serveur'); A.deepEqual(errors, [], 'aucune erreur de page');
    await ctx.close();
  } };
}
const shot = (p, name) => process.env.CAPTURES ? p.screenshot({ path: path.join(process.env.CAPTURES, name + '.png') }) : null;
const btn = (p, name) => p.getByRole('button', { name, exact: true });
const title = (p, t) => p.locator('#tour-bubble h3', { hasText: t }).waitFor();
const saved = p => p.evaluate(() => { const r = JSON.parse(sessionStorage.zoo_demo_state).progress['s-leo'].progress.remed || {}; return { ok: r.ok > 0, tries: r.tries || 0 }; });

async function board(p) {
  await p.locator('#compr-body .cp-word').first().waitFor();
  A.equal(await p.locator('input[type=password]:visible').count(), 0, 'pas de code enseignant');
  A.equal(await p.locator('#compr-body .cp-word').count(), 4);
  A.equal(await p.locator('#compr-body .cp-pic').count(), 4);
}
/* Une réponse du visiteur, juste ou fausse, par les vrais boutons */
async function answer(p, good) {
  const word = p.locator('#compr-body .cp-word:not(:disabled)').first(), text = await word.innerText();
  const i = await p.locator('#compr-body .cp-pic').evaluateAll((l, [w, g]) => l.findIndex(b => !b.disabled && (b._pair[0] === w) === g), [text, good]);
  A(i >= 0); await word.click(); await p.locator('#compr-body .cp-pic').nth(i).click();
}
async function solveAll(p) {
  for (let n = 0; n < 2; n++) {
    await p.locator('#compr-body .listen-count', { hasText: 'Tableau ' + (n + 1) }).waitFor();
    while (await p.locator('#compr-body .cp-word:not(:disabled)').count()) await answer(p, true);
  }
  await p.locator('#compr-body h2').waitFor();
}
async function startTour(p, mode) {
  await p.locator('#tour-bubble').waitFor();
  if (mode === 'full') { await btn(p, 'Visite complète').click(); await title(p, 'Une seule chose à faire'); await btn(p, 'Suivant').click(); }
  await btn(p, 'Essayer la lecture').click();
  await title(p, 'Associez les mots aux images'); await board(p);
}
async function checkResult(p, ok) {
  await title(p, 'Le résultat');
  A.match(await p.locator('#compr-body h2').innerText(), ok ? /Bravo/ : /Presque/);
  const t = await p.locator('#tour-bubble').innerText();
  A(!/exercice réussi|sa réussite/i.test(t), 'la bulle n’annonce pas une réussite : ' + t);
}
/* « Exercices insérés » de la fiche de Léo dit la même chose que l'exercice */
async function checkSheet(p, ok, tries) {
  const c = p.locator('#pedaBoard .pd-remed'); await c.waitFor();
  const t = await c.innerText();
  A.match(t, ok ? /Réussi : .*✅ réussi le/ : new RegExp('À faire : .*pas encore réussi \\(' + tries + ' essai'), t);
  A.match(t, ok ? /1 exercice réussi/ : /0 exercice/);
  A.deepEqual(await saved(p), { ok, tries });
}
async function checkTourTeacher(p, ok, tries) {
  await p.waitForURL(/enseignants\.html/);
  await title(p, 'Le suivi'); await checkSheet(p, ok, tries);
  A.match(await p.locator('#tour-bubble p').innerText(), ok ? /Léo l'a réussi/ : /pas encore réussi/);
  // défilement et halo stabilisés autour de la carte
  await p.waitForFunction(() => {
    const s = document.querySelector('#tour-spot'), c = document.querySelector('#pedaBoard .pd-remed'); if (!s || !c) return false;
    const a = s.getBoundingClientRect(), b = c.getBoundingClientRect(), same = window.__y === b.top; window.__y = b.top;
    // rien (menu collé, bulle) ne recouvre le haut ni le bas de la carte
    const free = y => c.contains(document.elementFromPoint(b.left + b.width / 2, y));
    return same && Math.abs(a.top + 8 - b.top) < 3 && free(b.top + 6) && free(b.bottom - 6);
  }, null, { polling: 400 });
  const [s, c, b] = await Promise.all(['#tour-spot', '#pedaBoard .pd-remed', '#tour-bubble'].map(q => p.locator(q).boundingBox()));
  A(s && Math.abs(s.y + 8 - c.y) < 3, 'la carte « Exercices insérés » est éclairée');
  A(c.y >= 0 && c.y + c.height <= p.viewportSize().height, 'carte entière à l’écran');
  A(b.y >= c.y + c.height || b.y + b.height <= c.y || b.x >= c.x + c.width || b.x + b.width <= c.x, 'la bulle ne cache pas la carte');
}

const tests = {};
for (const [dn, dev] of [['mobile', PHONE], ['bureau', DESK]]) for (const mode of ['short', 'full']) for (const ok of [true, false])
  tests[`visite ${mode} ${dn} ${ok ? 'réussite' : 'échec'}`] = async () => {
    const { p, close } = await open(dev, 'zoo-connecte.html?demo=1&new=1' + (mode === 'short' ? '&tour=short' : ''));
    await startTour(p, mode);
    if (ok) await answer(p, true); else { await answer(p, false); await answer(p, false); }
    await btn(p, 'Voir le résultat').click();
    await checkResult(p, ok); await p.waitForTimeout(400); await shot(p, `resultat-${mode}-${dn}-${ok}`);
    await btn(p, 'Découvrir les jeux').click();
    await title(p, 'La salle de jeux'); A(await p.locator('.gallery-grid').isVisible());
    if (mode === 'short') await btn(p, "Voir l'espace enseignant").click();
    else {
      await btn(p, 'Suivant').click(); await title(p, 'La boutique');
      await btn(p, 'Suivant').click(); await title(p, 'À vous, côté enseignant');
      A(!/exercice réussi/.test(await p.locator('#tour-bubble').innerText()));
      await btn(p, "Ouvrir l'espace enseignant").click();
    }
    await checkTourTeacher(p, ok, 1); await shot(p, `suivi-${mode}-${dn}-${ok}`);
    // la visite va jusqu'au bout
    for (let i = 0; i < 3 && !(await btn(p, 'Continuer à explorer').count()); i++) {
      const before = await p.locator('#tour-bubble h3').innerText();
      await btn(p, 'Suivant').click();
      await p.waitForFunction(b => { const h = document.querySelector('#tour-bubble h3'); return h && h.textContent !== b; }, before);
    }
    await btn(p, 'Continuer à explorer').click(); A.equal(await p.locator('#tour-bubble').count(), 0);
    await close();
  };

tests['échec puis « Recommencer » : le nouveau résultat remplace l’ancien'] = async () => {
  const { p, close } = await open(PHONE, 'zoo-connecte.html?demo=1&new=1&tour=short');
  await startTour(p, 'short'); await answer(p, false); await answer(p, false);
  await btn(p, 'Voir le résultat').click(); await checkResult(p, false);
  await btn(p, 'Recommencer').click();
  await title(p, 'Associez les mots aux images'); await board(p);
  await btn(p, 'Voir le résultat').click(); await checkResult(p, true);
  await btn(p, 'Découvrir les jeux').click(); await btn(p, "Voir l'espace enseignant").click();
  await checkTourTeacher(p, true, 2); await close();
};
tests['exercice quitté : jamais de résultat sans exercice'] = async () => {
  const { p, close } = await open(DESK, 'zoo-connecte.html?demo=1&new=1&tour=short');
  await startTour(p, 'short'); await btn(p, 'Arrêter').click();
  await p.locator('.home-hero').waitFor();
  await btn(p, 'Voir le résultat').click(); await checkResult(p, true); await close();
};
for (const ok of [true, false]) tests[`mode libre ${ok ? 'réussite' : 'échec'}, accès enseignant immédiat, retour chez Léo`] = async () => {
  const { p, close } = await open(ok ? PHONE : DESK, 'zoo-connecte.html?demo=1&new=1');
  await btn(p, 'Explorer seul').click(); await p.locator('.home-next').first().click(); await board(p);
  if (!ok) { await answer(p, false); await answer(p, false); }
  await solveAll(p);
  A.match(await p.locator('#compr-body h2').innerText(), ok ? /Bravo/ : /Presque/);
  A.equal((await saved(p)).tries, 0, 'la sauvegarde est encore en attente : c’est le cas à essayer');
  // le lien du bandeau (masqué pendant l’exercice) touché avant la fin de la sauvegarde
  await p.evaluate(() => [...document.querySelectorAll('#demo-bar a')].find(a => /enseignant/.test(a.textContent)).click());
  await p.waitForURL(/enseignants\.html/); await p.locator('#pedaBoard .pb-kid', { hasText: 'Léo' }).click();
  A.equal(await p.locator('#tour-bubble').count(), 0);
  await p.locator('.pb-c1fold').click(); await p.getByText('Tous les résultats de français').click();
  await checkSheet(p, ok, 1);
  await p.evaluate(() => [...document.querySelectorAll('#demo-bar a')].find(a => /Zoo de Léo/.test(a.textContent)).click());
  await p.waitForURL(/zoo-connecte\.html/); await p.locator('.home-hero').waitFor();
  A.deepEqual(await saved(p), { ok, tries: 1 }); await close();
};
const PROFIL = () => { if (!localStorage.profiles) localStorage.profiles = JSON.stringify([{ id: 'x1', role: 'student', name: 'Test', avatar: '🐯', login: { code: 'TEST', nickname: 'Test' }, ts: 1 }]); };
tests['appareil partagé : choix classe ou démo gardé'] = async () => {
  const { p, close } = await open(PHONE, 'zoo-connecte.html?demo=1&new=1', PROFIL);
  await p.getByRole('alertdialog', { name: 'Tu es élève ?' }).waitFor(); await btn(p, '🎒 Retour à ma classe').waitFor();
  await btn(p, 'Je suis enseignant : voir la démo').click();
  await btn(p, 'Explorer seul').click(); await p.reload(); await p.locator('.home-hero').waitFor();
  A.equal(await p.getByRole('alertdialog').count(), 0, 'choix gardé pour la visite');
  await p.evaluate(() => sessionStorage.removeItem('zoo_demo_ok')); await p.reload();
  const profils = await p.evaluate(() => localStorage.profiles);
  await p.route('**/eleve.html', r => r.fulfill({ contentType: 'text/html', body: '<script>window.zooDemo=1</script>classe' }));
  await btn(p, '🎒 Retour à ma classe').click(); await p.waitForURL(/eleve\.html/);
  A.equal(await p.evaluate(() => localStorage.profiles), profils, 'profil intact'); await close();
};
tests['jeux et navigation'] = async () => {
  const { p, close } = await open(DESK, 'zoo-connecte.html?demo=1&new=1');
  await btn(p, 'Explorer seul').click();
  for (const [v, sel] of [['jeux', '.gallery-grid'], ['boutique', '#v-boutique'], ['home', '.home-hero'], ['jeux', '.gallery-grid']]) {
    await p.locator(`[data-go="${v}"]:visible`).first().click(); await p.locator(sel).first().waitFor();
  }
  await p.locator('.gallery-grid .arcade-tile[data-game="memory"]').click();
  await p.waitForFunction(() => document.body.classList.contains('playing'));
  await close();
};

(async () => {
  const srv = spawn('python3', ['-u', '-m', 'http.server', String(port), '--bind', '127.0.0.1', '--directory', path.join(__dirname, '..')], { stdio: ['ignore', 'pipe', 'ignore'] });
  await require("./serveur_essai").pret(srv, port);
  let bad = 0;
  try {
    browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
    const todo = Object.keys(tests).filter(n => !process.argv[2] || n.includes(process.argv[2]));
    // trois scénarios à la fois, chacun dans son navigateur isolé
    await Promise.all([1, 2, 3].map(async () => {
      for (let n; (n = todo.shift());) try { await tests[n](); console.log('OK ' + n); } catch (e) { bad++; console.log('ÉCHEC ' + n + '\n' + (e.stack || e)); }
    }));
  } finally { if (browser) await browser.close(); srv.kill(); }
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
