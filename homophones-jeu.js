/* « Je distingue les homophones » : l’écran de l’élève (Zoo de Lecture). Règles dans homophones.js, phrases dans homophones-banque.js.
   L’élève ne choisit jamais de famille : la série est préparée par le moteur (diagnostic, entraînement, évaluation ou révision).

   Déroulé : · entraînement : « L’astuce du Zoo » (règle, astuces, exemples), puis une phrase à trou par écran ;
               bonne réponse = mot inséré, « ✓ », suite automatique ; erreur = on reste, conseil ambre, tuile grisée, on réessaie
               (seule la première réponse compte pour le score) ;
             · évaluation et révision : sans aide ; après une erreur la bonne réponse est montrée, puis suite automatique ;
             · diagnostic : sans aide ni correction (« C’est noté »), suite automatique même après une erreur, bilan par famille.
   « 🔊 Écouter la phrase » (tous les modes, diagnostic compris) : à la demande, la voix de l’appareil lit la phrase ; le mot à trouver est
   remplacé par un silence pendant lequel le trou s’allume. La réponse n’est jamais dite ni épelée (ZooHomo.sayGap ne la reçoit pas).
   Pas de bouton Valider ni Suivant ; un deuxième appui pendant la transition est ignoré ; la voix se coupe quand on quitte.
   Le pont window.ZooHomoCtx() (zoo-connecte.html) donne les outils du Zoo : voix, pièces, roue, sauvegarde, mission suivante.
   Syntaxe ES5 (anciens iPad). Essai : node tools/test_homophones.js */
(function () {
  "use strict";
  var H = window.ZooHomo;
  var J = { pick: null, run: null, timers: [], hear: 0, hearing: false };
  var SAY_Q = "Complète la phrase. Touche le bon mot.";
  var WAIT = { good: 950, goodAfter: 2400, diag: 650, shown: 3400, tap: 220, gap: 900 };
  function X() { return window.ZooHomoCtx(); }
  function later(fn, ms) { J.timers.push(setTimeout(fn, window.__homoFast ? Math.min(ms, 40) : ms)); }
  function clear() { J.timers.forEach(clearTimeout); J.timers = []; J.hear++; J.hearing = false; }
  function stop() { clear(); if (J.run) { try { X().stopVoice(); } catch (e) {} J.run = null; } document.removeEventListener("keydown", onKey); }
  function body() { return X().$("homo-body"); }
  function btn(cls, text, fn) { var b = X().el("button", cls, text); b.type = "button"; b.addEventListener("click", fn); return b; }

  /* ---------- Démarrage : reprise d’une série quittée, sinon nouvelle série choisie par le moteur ---------- */
  function render() {
    var c = X(), sid = c.sid(), o = J.pick || {};
    J.pick = null;
    stop();
    start(sid, o);
  }
  function start(sid, o) {
    var c = X(), now = c.now(), S = c.cfg(sid), P = o.test ? H.progressClean(null) : c.mine(sid), run = null, p;
    if (!o.test && H.runOk(P, S, now) && !!P.run.fx === !!o.fam && (!o.fam || P.run.f[0] === o.fam)) run = P.run;
    else {
      if (P.run) delete P.run;
      p = o.mode && o.fam ? { mode: o.mode, fams: [o.fam], fx: 1 } : H.pick(P, S, now, o.fam ? { fam: o.fam } : null);
      if (p && !H.playable(S, p.fams[0])) p = null;
      run = p ? H.build(P, S, p, now) : null;
      if (run && !o.test) c.save();
    }
    c.focus(true);
    if (!run) { nothing(sid, o); return; }
    J.run = { sid: sid, o: o, S: S, P: P, run: run, errs: 0, first: true, lock: false, t0: 0 };
    document.addEventListener("keydown", onKey);
    if (run.r.length >= run.q.length) { end(); return; }
    if (run.m === "train" && !run.r.length && !run.seenTip) tipScreen(); else question();
  }
  function nothing(sid, o) {
    var c = X(), b = body(), card = c.el("div", "card listen-card dc-card hm-card");
    b.innerHTML = "";
    card.appendChild(c.el("h2", "hm-h", "Bravo ! 🎉"));
    card.appendChild(c.el("p", "instruction", o.test ? "Aucune phrase à jouer pour cette famille." : "Tu as tout fait pour le moment. Reviens bientôt pour réviser !"));
    var row = c.el("div", "row");
    row.appendChild(btn("primary big-btn go-next", "Continuer", function () { c.focus(false); c.goTo("home"); }));
    card.appendChild(row); b.appendChild(card);
  }
  function quit() {
    var c = X(), R = J.run, card = body().querySelector(".hm-card");
    if (!R || !card) return;
    /* la série est gardée : elle sera reprise à la même question (pas d’avertissement « série perdue ») */
    stop(); c.focus(false); c.goTo("home");
  }

  /* ---------- En-tête commun : famille (discret), question n sur N, barre ---------- */
  function head(card, fam, i, n, mode) {
    var c = X(), top = c.el("div", "hm-top");
    top.appendChild(c.el("span", "hm-fam", fam.name));
    if (mode !== "train") top.appendChild(c.el("span", "hm-mode", mode === "diag" ? "Je montre ce que je sais" : "Sans aide"));
    top.appendChild(c.el("span", "hm-count", n ? "Question " + (i + 1) + " sur " + n : ""));
    card.appendChild(top);
    if (n) {
      var bar = c.el("div", "hm-bar"), fill = c.el("div", "hm-fill");
      bar.setAttribute("role", "progressbar"); bar.setAttribute("aria-valuemin", "0"); bar.setAttribute("aria-valuemax", String(n)); bar.setAttribute("aria-valuenow", String(i));
      bar.setAttribute("aria-label", "Avancement de la série");
      fill.style.width = Math.round(100 * i / n) + "%";
      bar.appendChild(fill); card.appendChild(bar);
    }
  }
  // Phrase avec son trou (ou le mot inséré), dans un élément donné.
  function sentence(c, t, w, cls) {
    var p = c.el("p", cls || "hm-sent"), q = H.parts(t, w), gap = c.el("span", "hm-gap" + (w == null ? "" : " hm-in"), w == null ? "\u00a0\u00a0\u00a0\u00a0\u00a0" : q.w);
    if (w == null) gap.setAttribute("aria-label", "mot à trouver");
    p.appendChild(document.createTextNode(q.b)); p.appendChild(gap); p.appendChild(document.createTextNode(q.a));
    return p;
  }

  /* ---------- « 🔊 Écouter la phrase » : avant le trou, un silence (le trou s’allume), après le trou ----------
     Démarre dans le toucher de l’élève (tablettes). Une autre voix du Zoo, une réponse ou un changement d’écran arrête la lecture. */
  function gapLit(on) {
    var g = body().querySelector("#hm-sent .hm-gap");
    if (g) g.className = g.className.replace(/ hm-now/g, "") + (on ? " hm-now" : "");
  }
  function hearStop() {
    J.hear++;
    if (J.hearing) { J.hearing = false; gapLit(false); try { X().stopVoice(); } catch (e) {} }
  }
  function idle() { try { var y = window.speechSynthesis; return !y || !(y.speaking || y.pending); } catch (e) { return true; } }
  function hearSentence() {
    var c = X(), R = J.run;
    if (!R || !R.Q || R.lock) return;
    var s = H.sayGap(R.Q.it.t), my = ++J.hear;
    function mine() { return J.hear === my && J.run === R; }
    /* dit un morceau, puis appelle next quand la voix a fini (ou, si la tablette ne le signale pas, après un délai large) */
    function part(text, next, now) {
      var want = c.voiceSeq + 1, done = false;
      function go() { if (done) return; done = true; if (mine() && c.voiceSeq === want) next(); }
      c.speak(text, go, now);
      J.timers.push(setTimeout(go, 2500 + 140 * text.length));
    }
    function over() { if (mine()) { J.hearing = false; gapLit(false); } }
    function after() { gapLit(false); if (s.a) part(s.a, over); else over(); }
    function gap() { gapLit(true); later(function () { if (mine()) after(); }, WAIT.gap); }
    J.hearing = true; gapLit(false);
    if (s.b) part(s.b, gap, idle());
    else if (s.a) { gapLit(true); later(function () { if (mine()) gapLit(false); }, WAIT.gap); part(s.a, over, idle()); }   /* trou en tête de phrase */
    else over();
  }

  /* ---------- Découverte : « L’astuce du Zoo » ---------- */
  function tipSay(fam) { return H.plain(fam.rule) + " " + H.sayRule(fam); }
  function tipScreen() {
    var c = X(), R = J.run, fam = H.fam(R.run.f[0]), b = body(), card = c.el("div", "card listen-card dc-card hm-card hm-tip");
    b.innerHTML = "";
    card.appendChild(c.el("h2", "hm-h", "🦁 L’astuce du Zoo"));
    var box = c.el("div", "hm-box");
    box.appendChild(c.el("p", "hm-famname", fam.name));
    box.appendChild(c.el("p", "hm-rule", "💡 " + fam.rule));
    var ul = c.el("div", "hm-forms");
    fam.forms.forEach(function (f) {
      var li = c.el("p", "hm-form");
      li.appendChild(c.el("b", "", H.formLabel(f))); li.appendChild(document.createTextNode(" " + f.tip));
      ul.appendChild(li);
    });
    box.appendChild(ul);
    box.appendChild(btn("secondary hm-hear", "🔊 Écouter l’astuce", function () { c.speak(tipSay(fam)); }));
    card.appendChild(box);
    var ex = c.el("div", "hm-exs");
    ex.appendChild(c.el("p", "hm-exh", "Des exemples"));
    fam.ex.forEach(function (e) { ex.appendChild(sentence(c, e[1], fam.forms[e[0]].w, "hm-ex")); });
    card.appendChild(ex);
    var row = c.el("div", "row");
    var go = btn("primary big-btn go-next write-go", "Je m’entraîne", function () {
      if (R.lock) return;
      R.lock = true; c.stopVoice();
      R.run.seenTip = 1; if (!R.o.test) c.save();
      R.lock = false; question();
    });
    row.appendChild(go);
    row.appendChild(btn("secondary big-btn", "Arrêter", quit));
    card.appendChild(row); b.appendChild(card);
    window.scrollTo(0, 0);
    c.speak("Voici l’astuce du Zoo. " + H.plain(fam.rule) + " Regarde les exemples, puis touche le bouton pour t’entraîner.");
  }

  /* ---------- Une phrase à trou ---------- */
  function question() {
    var c = X(), R = J.run, run = R.run, i = run.r.length, Q = H.question(R.S, run, i);
    clear();
    if (!Q) { end(); return; }
    var fam = Q.fam, b = body(), card = c.el("div", "card listen-card dc-card hm-card hm-q hm-" + run.m);
    R.Q = Q; R.errs = 0; R.first = true; R.lock = false; R.t0 = Date.now();
    b.innerHTML = "";
    head(card, fam, i, run.q.length, run.m);
    var th = c.el("div", "hm-title");
    th.appendChild(c.el("h2", "hm-h", "Complète la phrase"));
    var hear = btn("secondary hm-say", "🔊", function () { hearStop(); c.speak(SAY_Q); });
    hear.setAttribute("aria-label", "Écouter la consigne"); hear.title = "Écouter la consigne";
    th.appendChild(hear); card.appendChild(th);
    var sent = sentence(c, Q.it.t, null); sent.id = "hm-sent";
    card.appendChild(sent);
    var hs = btn("secondary hm-hear hm-hearsent", "🔊 Écouter la phrase", hearSentence);
    hs.id = "hm-hearsent"; hs.title = "Écouter la phrase (le mot à trouver n’est pas dit)";
    card.appendChild(hs);
    var fb = c.el("p", "hm-fb", ""); fb.id = "hm-fb"; fb.setAttribute("role", "status"); fb.setAttribute("aria-live", "polite");
    card.appendChild(fb);
    var tiles = c.el("div", "hm-tiles hm-n" + fam.forms.length);
    tiles.setAttribute("role", "group"); tiles.setAttribute("aria-label", "Choisis le bon mot");
    fam.forms.forEach(function (f, a) {
      var t = btn("hm-tile", H.formLabel(f), function () { choose(a, t); });
      t.setAttribute("data-a", String(a));
      tiles.appendChild(t);
    });
    card.appendChild(tiles);
    var row = c.el("div", "row hm-row");
    if (run.m === "train") row.appendChild(btn("secondary hm-hear", "🔊 Réécouter l’astuce", function () { hearStop(); c.speak(tipSay(fam)); }));
    row.appendChild(btn("secondary hm-stop", "Arrêter", quit));
    card.appendChild(row); b.appendChild(card);
    if (i === 0 || R.resumed === undefined) { R.resumed = false; c.speak(run.m === "diag" ? "Tu vas montrer ce que tu sais. " + SAY_Q + " Si tu ne sais pas, essaie quand même." : run.m === "train" ? SAY_Q : "Cette fois, tu réponds sans aide. " + SAY_Q); }
  }
  function onKey(e) {
    var R = J.run, k = e.key, n;
    if (!R || !R.Q || R.lock || e.ctrlKey || e.metaKey || e.altKey) return;
    n = k >= "1" && k <= "4" ? Number(k) - 1 : -1;
    if (n < 0 || n >= R.Q.fam.forms.length) return;
    var t = body().querySelector('.hm-tile[data-a="' + n + '"]');
    if (t && !t.disabled) { e.preventDefault(); choose(n, t); }
  }
  function feedback(cls, text) {
    var fb = X().$("hm-fb");
    if (!fb) return;
    fb.className = "hm-fb" + (cls ? " " + cls : ""); fb.textContent = text;
  }
  function fill(w, cls) {
    var c = X(), old = c.$("hm-sent"), nw;
    if (!old) return;
    nw = sentence(c, J.run.Q.it.t, w); nw.id = "hm-sent"; if (cls) nw.className += " " + cls;
    old.parentNode.replaceChild(nw, old);
  }
  function lockTiles() { [].forEach.call(body().querySelectorAll(".hm-tile"), function (t) { t.disabled = true; }); }
  function choose(a, tile) {
    var c = X(), R = J.run;
    if (!R || !R.Q || R.lock || tile.disabled) return;
    if (Date.now() - R.t0 < WAIT.tap && !window.__homoFast) return;      /* appui parti trop tôt : il visait l’écran d’avant */
    var Q = R.Q, fam = Q.fam, good = a === Q.it.a, mode = R.run.m, right = fam.forms[Q.it.a];
    hearStop();                                                          /* la lecture de la phrase s’arrête dès que l’élève répond */
    if (R.first) { H.answer(R.P, good, c.now()); R.first = false; if (!R.o.test) c.save(); }
    if (mode === "diag") {                                               /* ni aide ni correction : on note et on avance */
      R.lock = true; lockTiles(); tile.className += " hm-picked";
      feedback("hm-noted", "C’est noté.");
      later(question, WAIT.diag);
      return;
    }
    if (good) {
      R.lock = true; lockTiles(); tile.className += " hm-good";
      tile.appendChild(c.el("span", "hm-mark", " ✓"));
      fill(right.w, "hm-done");
      feedback("hm-ok", "✓ Bravo ! " + (R.errs ? right.tip : ""));
      if (c.sfx) c.sfxGood();
      later(question, R.errs ? WAIT.goodAfter : WAIT.good);
      return;
    }
    R.errs++;
    tile.disabled = true; tile.className += " hm-bad";
    tile.appendChild(c.el("span", "hm-mark", " ✗"));
    if (c.sfx) c.sfxBad();
    if (mode === "train") {                                              /* on reste sur la phrase : conseil, puis on réessaie */
      var wrong = fam.forms[a];
      var tip = R.errs === 1 ? "Pas tout à fait. Rappel pour « " + H.formLabel(wrong) + " » : " + lower(wrong.tip) + " Vérifie, puis essaie encore." : "Indice : " + hint(right.tip) + " Essaie encore.";
      feedback("hm-warn", "💡 " + tip);
      c.speak(H.plain(tip));
      return;
    }
    /* évaluation, révision : pas de deuxième essai ; la bonne réponse est montrée, puis on avance */
    R.lock = true; lockTiles();
    var ok = body().querySelector('.hm-tile[data-a="' + Q.it.a + '"]'); if (ok) ok.className += " hm-good";
    fill(right.w, "hm-shown");
    feedback("hm-warn", "La bonne réponse : « " + H.formLabel(right) + " ». " + right.tip);
    later(question, WAIT.shown);
  }
  function lower(t) { return t.charAt(0).toLowerCase() + t.slice(1); }
  /* l’indice ne nomme pas le mot à trouver : « Il est devant un verbe… » se lit « le mot est devant un verbe… » */
  function hint(t) { return lower(t).replace(/^il /, "le mot "); }

  /* ---------- Bilan ---------- */
  var DIAG_MSG = { confirm: "Tu le sais déjà bien.", consol: "Presque ! On va s’entraîner un peu.", work: "On va s’entraîner ensemble." };
  function end() {
    var c = X(), R = J.run, sid = R.sid, mode = R.run.m, res, out, b = body(), card, row;
    clear();
    document.removeEventListener("keydown", onKey);
    res = H.finish(R.P, R.S, c.now());
    var left = mode !== "diag" && res && res.fams[0] ? (function (st) { return st.need - st.wins; })(H.status(R.P, R.S, res.fams[0].id, c.now())) : 0;
    J.run = null;
    if (!res) { c.focus(false); c.goTo("home"); return; }
    out = c.end(sid, res, R.o);
    b.innerHTML = "";
    card = c.el("div", "card listen-card dc-card hm-card hm-end");
    if (mode === "diag") {
      card.appendChild(c.el("h2", "hm-h", "Merci ! C’est noté."));
      card.appendChild(c.el("p", "instruction", "Tu as montré ce que tu sais."));
      res.fams.forEach(function (f) {
        var line = c.el("p", "hm-line");
        line.appendChild(c.el("b", "", f.name)); line.appendChild(document.createTextNode(" : " + f.ok + " sur " + f.n + ". " + (DIAG_MSG[f.st] || "")));
        card.appendChild(line);
      });
    } else {
      var f = res.fams[0];
      card.appendChild(c.el("h2", "hm-h", res.win ? "Bravo ! 👏" : "On continue à s’entraîner"));
      card.appendChild(c.el("p", "hm-score", f.ok + " sur " + f.n));
      card.appendChild(c.el("p", "instruction", f.st === "ok" && f.was !== "ok" ? "✓ Tu sais maintenant bien écrire « " + f.name + " »." :
        f.st === "ok" ? "Révision réussie : tu n’as rien oublié." :
        res.win ? (left > 1 ? "Série réussie ! Encore " + left + " séries à réussir et c’est gagné." : "Série réussie ! Encore une série à réussir sans aide et c’est gagné.") :
        mode === "train" ? "Tu progresses. On reprendra cette astuce bientôt." : "On va revoir cette astuce ensemble."));
      if (out.gained) c.coinBox(card, out.gained);
      if (out.wheel) card.appendChild(c.el("p", "instruction", "🎡 Tu as gagné un tour de roue !"));
      if (res.win) { c.confetti(50, out.gained > 0); if (c.sfx) [523, 659, 784, 1047].forEach(function (fq, k) { c.tone(fq, k * 0.1, 0.26, "triangle", 0.15); }); }
    }
    row = c.el("div", "row");
    var follow = R.o.test || out.wheel ? null : c.follow(sid);
    if (follow) row.appendChild(btn("primary big-btn go-next " + c.actCls(follow), follow.btn, function () { c.stopVoice(); c.focus(false); follow.go(); }));
    else row.appendChild(btn("primary big-btn go-next", "Continuer", function () { c.stopVoice(); c.focus(false); c.goTo("home"); }));
    card.appendChild(row); b.appendChild(card);
    window.scrollTo(0, 0);
    if (out.rmd) c.remedShow(card, out.rmd, sid);
    else c.speak(mode === "diag" ? "Merci ! C’est noté." : res.win ? "Bravo ! " + res.fams[0].ok + " sur " + res.fams[0].n + "." : "On continue à s’entraîner. " + res.fams[0].ok + " sur " + res.fams[0].n + ".");
    c.showWheel(sid, out.wheel && !R.o.test, "Bravo pour tes homophones ! " + res.fams[0].ok + " sur " + res.fams[0].n + ".");
  }

  window.ZooHomoJeu = {
    render: render, stop: stop,
    pick: function (o) { J.pick = o || {}; },
    get running() { return !!J.run; },
    get state() { return J.run; }
  };
})();
