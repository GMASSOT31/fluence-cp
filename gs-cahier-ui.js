/* Activités GS du cahier « Zoo des savoirs » (19/12/2026) : écrans de l’élève. Règles et banque : gs-cahier.js ; lettres : gs-data.js (evalBuild).
   Trois écrans, joués dans l’écran GS (v-gs, comme les lettres) et lancés par un tour de la boucle GS (gs-carte.js) :
     « syll »   Je compte les syllabes : un mot enregistré, seul, réécoutable ; quatre boutons 1 à 4 (chiffre + points).
     « trouve » Je trouve le son : un son puis un mot enregistré ; une case par syllabe ; toucher la case où l’on entend le son.
     « trois »  Évaluation « Les trois écritures » : toucher toutes les écritures de la lettre dite ; réussie seulement à 100 %.
   Les mots ne sont JAMAIS dits par la voix de l’appareil : seul l’enregistrement validé (audio/gs-mots.json) est joué ; s’il ne peut pas être
   joué, l’exercice ne démarre pas. Rien n’est écrit du mot. Les réponses justes / fausses sont dites par un signe (✓ ✗) et une phrase, pas par
   la couleur seule. ES5 (anciens iPad) ; fin de série = ZooGS.carteEnd (le tour compte, réussi ou non) puis un seul bouton « Continuer ». */
(function () {
  "use strict";
  var H = window.ZooGSCahier, D = window.ZooGSData, X = null, RUN = null, timers = [], AUDIO_V = "1";
  var AU = { asked: false, map: null, howl: null, ok: false, failed: false, cbs: [], cur: null };
  function ctx() { if (!X) X = window.ZooGSCtx(); return X; }
  function clear() { timers.forEach(clearTimeout); timers = []; }
  function later(f, ms) { timers.push(setTimeout(f, ms)); }
  function css() {
    if (document.getElementById("gcStyle")) return;
    var s = document.createElement("style"); s.id = "gcStyle";
    s.textContent = ".gc-nums,.gc-boxes{display:flex;flex-wrap:wrap;justify-content:center;margin:14px -6px}" +
      ".gc-num{font-family:Andika,Figtree,sans-serif;font-weight:700;width:112px;height:128px;margin:6px;border-radius:22px;border:3px solid var(--line);background:var(--card);color:var(--ink);cursor:pointer;line-height:1.1}" +
      ".gc-num b{display:block;font-size:3rem}.gc-num i{display:block;font-style:normal;font-size:1.15rem;letter-spacing:3px;color:#5b6472}" +
      ".gc-box{position:relative;width:120px;height:120px;margin:6px;border-radius:22px;border:4px solid #5b6472;background:var(--card);color:var(--ink);cursor:pointer;font-size:2.6rem;font-weight:700;line-height:1}" +
      ".gc-box small{position:absolute;left:0;right:0;bottom:6px;font-size:.95rem;font-weight:600;color:#5b6472}" +
      ".gc-num.good,.gc-box.good{background:#dff3e8;border-color:#1d6b45}.gc-num.bad,.gc-box.bad{background:#fde3e3;border-color:#c62f4a}" +
      ".gc-mark{display:block;font-size:1.5rem;line-height:1;height:1.5rem}.gc-box .gc-mark{font-size:2.6rem;height:auto}" +
      ".gc-hear{display:flex;flex-wrap:wrap;justify-content:center;margin:6px -4px}.gc-hear button{margin:4px}" +
      ".gc-tag{display:inline-block;background:#9a3d00;color:#fff;font-weight:700;font-size:.95rem;border-radius:999px;padding:3px 12px;margin:0 0 6px}" +
      ".gs-let.sel{border-width:6px;border-color:#1d4ed8;background:#e8effe}.gs-let{position:relative}.gs-let .gc-tick{position:absolute;top:2px;right:6px;font-family:Figtree,sans-serif;font-size:1.3rem;line-height:1.2;color:#1d4ed8}" +
      ".gs-let.good .gc-tick{color:#1d6b45}.gs-let.bad .gc-tick,.gs-let.miss .gc-tick{color:#c62f4a}.gs-let.miss{border-style:dashed;border-width:5px;border-color:#c62f4a}.gs-let.bad:after{content:''}" +
      /* Les trois polices ont des proportions différentes. Garder la hauteur prévue
         pour la cursive sur TOUTES les cases de cette grille, sans indice visuel. */
      '[data-gc="trois"] .gs-grid.many .gs-let{height:122px;box-sizing:border-box}' +
      '@media(max-width:600px){[data-gc="trois"] .gs-grid.many .gs-let{height:108px}}' +
      '@media(max-width:359px){[data-gc="trois"] .gs-grid.many .gs-let{height:88px}}' +
      ".gc-done{display:flex;justify-content:center;margin-top:8px}" +
      "@media (max-width:600px){.gc-num{width:68px;height:104px;margin:4px;border-radius:16px}.gc-num b{font-size:2.3rem}.gc-num i{font-size:.8rem;letter-spacing:1px}.gc-box{width:72px;height:84px;margin:4px;border-radius:16px}.gc-box small{font-size:.8rem;bottom:3px}.gc-box .gc-mark{font-size:1.9rem}}";
    document.head.appendChild(s);
  }
  /* ---------- enregistrements des mots (audio/gs-mots.json) ---------- */
  function load(cb) {
    if (cb) { if (AU.map || AU.failed) { cb(); } else AU.cbs.push(cb); }
    if (AU.asked) return;
    AU.asked = true;
    function fin() { var l = AU.cbs; AU.cbs = []; l.forEach(function (f) { try { f(); } catch (e) {} }); }
    if (!H || !window.XMLHttpRequest) { AU.failed = true; fin(); return; }
    try {
      var x = new XMLHttpRequest();
      x.open("GET", "audio/gs-mots.json?v=" + AUDIO_V);
      x.onload = function () {
        var j = null;
        if (x.status >= 200 && x.status < 300) { try { j = JSON.parse(x.responseText); } catch (e) { j = null; } }
        if (!j) { AU.failed = true; fin(); return; }
        AU.map = H.audioClean(j);
        if (window.Howl && AU.map.src) AU.howl = new window.Howl({ src: [AU.map.src], sprite: AU.map.sprite, preload: true, html5: false, onload: function () { AU.ok = true; }, onloaderror: function () { AU.ok = false; } });
        fin();
      };
      x.onerror = function () { AU.failed = true; fin(); };
      x.send();
    } catch (e) { AU.failed = true; fin(); }
  }
  function audioMap() { return AU.map; }
  function audioStop() { try { if (AU.howl) AU.howl.stop(); } catch (e) {} AU.cur = null; }
  /* joue l’enregistrement du mot (jamais la voix de l’appareil) ; renvoie faux s’il ne peut pas être joué */
  function playWord(w, done) {
    if (!AU.ok || !AU.howl || !AU.map.sprite[w]) return false;
    try {
      if (window.Howler && Howler.ctx && Howler.ctx.state && Howler.ctx.state !== "running") { var r = Howler.ctx.resume(); if (r && r.catch) r.catch(function () {}); }
      ctx().listenStopVoice(); audioStop();
      var id = AU.howl.play(w), fin = false, end = function () { if (fin) return; fin = true; if (done) done(); };
      AU.cur = id; AU.howl.once("end", end, id); AU.howl.once("stop", end, id);
      return true;
    } catch (e) { return false; }
  }
  /* un son seul (« a », « leu »…) : enregistrement du Zoo, sinon la voix de l’appareil (comme « J’entends ») */
  function playSound(t, done) { if (window.ZooAudio && ZooAudio.play(t, done)) return; ctx().listenSpeak(t, done); }
  function active() { var C = ctx(); return H && AU.map ? H.active(C.gsMots ? C.gsMots() : null, AU.map) : {}; }
  /* ---------- lancement ---------- */
  function start(sid, act, key, unit, extra) {
    var C = ctx(), items = [], ev = null, wn = extra && extra.words >= 1 ? Math.floor(extra.words) : 0, need = 0;
    if (!H || !D) return false;
    /* série réglée dans une étape du Catalogue : extra.words mots, extra.good bonnes réponses ; sans réglage, les règles du jeu */
    if (act === "syll") items = H.sylBuild(unit, active(), null, wn);
    else if (act === "trouve") items = H.trouveBuild(unit, active(), null, wn);
    else if (act === "trois") {
      var u = extra && extra.trois; if (!u) return false;
      ev = D.evalBuild(u.letters, u.writings, null, extra.ev && extra.ev.sig); items = ev.qs;
    }
    if (!items.length) { C.goTo("home"); return false; }
    if (wn && act !== "trois" && extra.good >= 1) need = Math.min(items.length, Math.floor(extra.good));
    if (act !== "trois" && !AU.ok) {   /* le son n’est pas encore chargé : l’exercice ne démarre pas (jamais de voix de l’appareil pour un mot) */
      RUN = { sid: sid, act: act, key: key, unit: unit, items: items, n: 0, failed: 0, q: null, wait: true, need: need };
      C.goTo("gs"); return true;
    }
    if (ev && window.ZooGS && ZooGS.evalMark) { ZooGS.evalMark(sid, unit, ev.sig); C.save(); }
    RUN = { sid: sid, act: act, key: key, unit: unit, items: items, n: 0, failed: 0, q: null, id: C.uid(), sig: ev ? ev.sig : "", need: need };
    if (window.ZooGS && ZooGS.audioLoad) ZooGS.audioLoad();
    C.goTo("gs"); return true;
  }
  function running() { return !!RUN; }
  function stop() { clear(); audioStop(); RUN = null; }
  function quitRow(card, label) {
    var C = ctx(), R = RUN, top = C.el("div", "listen-top");
    top.appendChild(C.el("span", "listen-count", label + " " + R.n + " sur " + R.items.length));
    var quit = C.el("button", "secondary", "Arrêter"); quit.type = "button";
    quit.addEventListener("click", function () { C.quitAsk(card, R.n > 1, function () { stop(); C.listenStopVoice(); C.listenFocus(false); C.goTo("home"); }); });
    top.appendChild(quit); card.appendChild(top);
    var bar = C.el("div", "listen-dots"); bar.setAttribute("aria-hidden", "true");
    for (var i = 0; i < R.items.length; i++) bar.appendChild(C.el("span", i < R.n - 1 ? "done" : (i === R.n - 1 ? "now" : ""), ""));
    card.appendChild(bar);
  }
  function render() {
    var C = ctx(), R = RUN; clear(); css(); if (window.ZooGS && ZooGS.css) ZooGS.css();
    if (!R) { C.goTo("home"); return; }
    C.listenFocus(true);
    if (R.wait) { waitCard(); return; }
    if (R.n >= R.items.length) { end(); return; }
    R.n++;
    if (R.act === "syll") sylQuestion(); else if (R.act === "trouve") trouveQuestion(); else troisQuestion();
  }
  /* son pas encore prêt : on attend un peu, puis on rend la main (rien n’est compté) */
  function waitCard() {
    var C = ctx(), R = RUN, body = C.$("gs-body"), card = C.el("div", "card listen-card"), n = 0;
    body.innerHTML = "";
    card.appendChild(C.el("h2", "", "🔊 Un instant…"));
    var p = C.el("p", "instruction", "Les mots se préparent."); p.setAttribute("role", "status"); card.appendChild(p);
    body.appendChild(card);
    (function tick() {
      if (RUN !== R) return;
      if (AU.ok) { R.wait = false; render(); return; }
      if (++n > 16) {
        p.textContent = "Le son des mots n’est pas disponible pour le moment.";
        var b = C.el("button", "primary big-btn go-next", "Continuer ➜"); b.type = "button";
        b.addEventListener("click", function () { stop(); C.listenFocus(false); C.goTo("home"); }); card.appendChild(b);
        return;
      }
      later(tick, 250);
    })();
  }
  function mark(el, good) { var m = el.querySelector(".gc-mark"); if (m) m.textContent = good ? "✓" : "✗"; el.classList.add(good ? "good" : "bad"); }
  /* ---------- Je compte les syllabes ---------- */
  function sylQuestion() {
    var C = ctx(), R = RUN, it = R.items[R.n - 1], body = C.$("gs-body"), Q = { over: false, btns: [] };
    R.q = Q; body.innerHTML = "";
    var card = C.el("div", "card listen-card"); card.setAttribute("data-gc", "syll");
    quitRow(card, "Mot");
    var again = C.el("button", "listen-play", "🔊 Écouter le mot"); again.type = "button";
    again.addEventListener("click", function () { if (!Q.over) playWord(it.w); });
    card.appendChild(again);
    var msg = C.el("p", "instruction listen-msg", "Combien de syllabes ?"); msg.setAttribute("role", "status"); card.appendChild(msg);
    var row = C.el("div", "gc-nums"); row.setAttribute("role", "group"); row.setAttribute("aria-label", "Nombre de syllabes");
    for (var k = 1; k <= 4; k++) (function (k) {
      var b = C.el("button", "gc-num", ""); b.type = "button"; b.setAttribute("aria-label", k + (k > 1 ? " syllabes" : " syllabe")); b.setAttribute("data-n", String(k));
      b.appendChild(C.el("span", "gc-mark", "")); b.appendChild(C.el("b", "", String(k))); b.appendChild(C.el("i", "", "●●●●".slice(0, k)));
      b.addEventListener("click", function () {
        if (RUN !== R || R.q !== Q || Q.over) return;
        Q.over = true; clear(); C.listenStopVoice();
        var good = k === it.n;
        Q.btns.forEach(function (x) { x.disabled = true; });
        mark(Q.btns[it.n - 1], true);
        if (good) { C.sfxGood(); msg.textContent = "Bravo ! " + it.n + (it.n > 1 ? " syllabes." : " syllabe."); later(function () { if (RUN === R) render(); }, 1200); }
        else {
          R.failed++; C.sfxBad(); mark(b, false);
          msg.textContent = "Ce mot a " + it.n + (it.n > 1 ? " syllabes." : " syllabe.") + " Écoute encore.";
          var went = false, go = function () { if (went) return; went = true; later(function () { if (RUN === R && R.q === Q) render(); }, 900); };
          later(function () { if (RUN !== R) return; if (!playWord(it.w, go)) go(); }, 500); later(go, 4500);
        }
      });
      Q.btns.push(b); row.appendChild(b);
    })(k);
    card.appendChild(row); body.appendChild(card);
    if (window.innerWidth <= 880 && card.scrollIntoView) card.scrollIntoView({ block: "start" });
    later(function () {
      if (RUN !== R || R.q !== Q || Q.over) return;
      if (R.n === 1) C.listenSpeak("Écoute le mot. Combien de syllabes ?", function () { later(function () { if (RUN === R && R.q === Q && !Q.over) playWord(it.w); }, 250); });
      else playWord(it.w);
    }, 350);
  }
  /* ---------- Je trouve le son ---------- */
  function trouveQuestion() {
    var C = ctx(), R = RUN, it = R.items[R.n - 1], body = C.$("gs-body"), Q = { over: false, btns: [], tok: 0 };
    R.q = Q; body.innerHTML = "";
    var card = C.el("div", "card listen-card"); card.setAttribute("data-gc", "trouve");
    quitRow(card, "Mot");
    function speak(full) {
      var tok = ++Q.tok;
      function alive() { return RUN === R && R.q === Q && !Q.over && Q.tok === tok; }
      function word() { if (alive()) playWord(it.w); }
      function son() { if (alive()) playSound(it.say, function () { later(word, 450); }); }
      if (full) C.listenSpeak("Écoute le son, puis le mot. Touche la case où tu entends le son.", function () { later(son, 300); }); else son();
    }
    var hear = C.el("div", "gc-hear"), b1 = C.el("button", "listen-play", "🔊 Le son"), b2 = C.el("button", "listen-play", "🔊 Le mot"); b1.type = b2.type = "button";
    b1.setAttribute("data-hear", "son"); b2.setAttribute("data-hear", "mot");
    b1.addEventListener("click", function () { if (!Q.over) { Q.tok++; audioStop(); C.listenStopVoice(); playSound(it.say); } });
    b2.addEventListener("click", function () { if (!Q.over) { Q.tok++; playWord(it.w); } });
    hear.appendChild(b1); hear.appendChild(b2); card.appendChild(hear);
    var msg = C.el("p", "instruction listen-msg", "Dans quelle case entends-tu le son ?"); msg.setAttribute("role", "status"); card.appendChild(msg);
    var row = C.el("div", "gc-boxes"); row.setAttribute("role", "group"); row.setAttribute("aria-label", "Une case par syllabe du mot");
    for (var k = 0; k < it.n; k++) (function (k) {
      var b = C.el("button", "gc-box", ""); b.type = "button"; b.setAttribute("aria-label", "Case " + (k + 1) + " sur " + it.n); b.setAttribute("data-pos", String(k + 1));
      b.appendChild(C.el("span", "gc-mark", "")); b.appendChild(C.el("small", "", String(k + 1)));
      b.addEventListener("click", function () {
        if (RUN !== R || R.q !== Q || Q.over) return;
        Q.over = true; clear(); C.listenStopVoice(); audioStop();
        var good = k === it.pos;
        Q.btns.forEach(function (x) { x.disabled = true; });
        mark(Q.btns[it.pos], true);
        if (good) { C.sfxGood(); msg.textContent = "Bravo ! Le son est dans la case " + (it.pos + 1) + "."; later(function () { if (RUN === R) render(); }, 1200); }
        else {
          R.failed++; C.sfxBad(); mark(b, false);
          msg.textContent = "Le son est dans la case " + (it.pos + 1) + ". Écoute encore.";
          var went = false, go = function () { if (went) return; went = true; later(function () { if (RUN === R && R.q === Q) render(); }, 900); };
          later(function () { if (RUN !== R) return; if (!playWord(it.w, go)) go(); }, 500); later(go, 4500);
        }
      });
      Q.btns.push(b); row.appendChild(b);
    })(k);
    card.appendChild(row); body.appendChild(card);
    if (window.innerWidth <= 880 && card.scrollIntoView) card.scrollIntoView({ block: "start" });
    later(function () { if (RUN === R && R.q === Q && !Q.over) speak(R.n === 1); }, 350);
  }
  /* ---------- Évaluation « Les trois écritures » ---------- */
  function troisQuestion() {
    var C = ctx(), R = RUN, q = R.items[R.n - 1], body = C.$("gs-body"), Q = { over: false, btns: [], sel: [] }, name = D.LETTER_SAY[q.L];
    R.q = Q; body.innerHTML = "";
    var card = C.el("div", "card listen-card"); card.setAttribute("data-gc", "trois"); card.setAttribute("data-letter", q.L);
    quitRow(card, "Lettre");
    card.appendChild(C.el("div", "gc-tag", "📋 Évaluation"));
    function sayIt() { C.listenSpeak("Touche toutes les écritures de la lettre", function () { later(function () { if (RUN === R && R.q === Q && !Q.over && window.ZooGS && ZooGS.say) ZooGS.say("L:" + q.L, name); }, 200); }); }
    var again = C.el("button", "listen-play", "🔊 Écouter la lettre"); again.type = "button";
    again.addEventListener("click", function () { if (!Q.over) sayIt(); });
    card.appendChild(again);
    var msg = C.el("p", "instruction listen-msg", "Touche toutes les écritures de la lettre, puis « J’ai fini »."); msg.setAttribute("role", "status"); card.appendChild(msg);
    var grid = C.el("div", "gs-grid many");
    q.tiles.forEach(function (t, i) {
      var b = window.ZooGS.letBtn(t.L, t.w); b.setAttribute("aria-pressed", "false"); b.setAttribute("data-i", String(i)); b.setAttribute("data-w", t.w);
      b.setAttribute("aria-label", (t.w === "cap" ? "capitale" : t.w === "script" ? "minuscule" : "lettre attachée") + ", case " + (i + 1));   /* le nom de la lettre n’est pas donné : c’est la question */
      var tick = C.el("span", "gc-tick", ""); tick.setAttribute("aria-hidden", "true"); b.appendChild(tick);
      b.addEventListener("click", function () {
        if (RUN !== R || R.q !== Q || Q.over) return;
        var k = Q.sel.indexOf(i); if (k >= 0) Q.sel.splice(k, 1); else Q.sel.push(i);
        b.classList.toggle("sel", k < 0); b.setAttribute("aria-pressed", String(k < 0)); tick.textContent = k < 0 ? "✓" : "";
        done.disabled = !Q.sel.length;
      });
      Q.btns.push(b); grid.appendChild(b);
    });
    card.appendChild(grid);
    var dr = C.el("div", "gc-done"), done = C.el("button", "primary big-btn", "✅ J’ai fini"); done.type = "button"; done.disabled = true; done.setAttribute("data-gc-done", "1");
    done.addEventListener("click", function () {
      if (RUN !== R || R.q !== Q || Q.over) return;
      Q.over = true; clear(); C.listenStopVoice();
      var res = D.evalCheck(q, Q.sel);
      Q.btns.forEach(function (b, i) {
        var t = q.tiles[i], on = Q.sel.indexOf(i) >= 0, tick = b.querySelector(".gc-tick"); b.disabled = true; b.classList.remove("sel");
        if (t.t && on) { b.classList.add("good"); tick.textContent = "✓"; } else if (t.t) { b.classList.add("miss"); tick.textContent = "!"; } else if (on) { b.classList.add("bad"); tick.textContent = "✗"; } else tick.textContent = "";
      });
      if (res.ok) { C.sfxGood(); msg.textContent = "Bravo, tu as trouvé toutes les écritures !"; }
      else { R.failed++; C.sfxBad(); msg.textContent = (res.miss ? "Il manquait " + res.miss + (res.miss > 1 ? " écritures (!)." : " écriture (!).") : "") + (res.miss && res.extra ? " " : "") + (res.extra ? res.extra + (res.extra > 1 ? " lettres en trop (✗)." : " lettre en trop (✗).") : ""); }
      done.textContent = "Continuer ➜"; done.className = "primary big-btn go-next"; done.disabled = false;
      var nx = done.cloneNode(true); done.parentNode.replaceChild(nx, done);
      nx.addEventListener("click", function () { if (RUN === R) render(); });
    });
    dr.appendChild(done); card.appendChild(dr); body.appendChild(card);
    if (window.innerWidth <= 880 && card.scrollIntoView) card.scrollIntoView({ block: "start" });
    later(function () { if (RUN === R && R.q === Q && !Q.over) sayIt(); }, 350);
  }
  /* ---------- fin de série ---------- */
  function end() {
    var C = ctx(), R = RUN, body = C.$("gs-body"), n = R.items.length, right = n - R.failed;
    var ok = R.act === "trois" ? R.failed === 0 : R.need ? right >= R.need : R.failed <= (R.act === "syll" ? H.SYL.err : H.TROUVE.err);
    RUN = null; clear(); audioStop();
    if (window.ZooGS && ZooGS.carteEnd && !/[?&]apercu=1(&|$)/.test(location.search)) ZooGS.carteEnd(R.sid, R.act, R.key, ok);   /* aperçu de l’enseignant : rien n’est compté */
    var wheel = C.awardGSCahierWheel(R.sid, R.id, ok);
    C.statDay(R.sid, 1); C.statExercise(R.sid, ok); C.save(); C.renderPanels();
    C.listenFocus(false); body.innerHTML = "";
    var card = C.el("div", "card listen-card"); card.setAttribute("data-gc-end", R.act); card.setAttribute("data-ok", ok ? "1" : "0");
    card.appendChild(C.el("h2", "", ok ? "Bravo ! 👏" : "Presque !"));
    if (R.act === "trois") {
      card.appendChild(C.el("div", "gc-tag", "📋 Évaluation"));
      card.appendChild(C.el("p", "instruction", ok ? "Tu as retrouvé toutes les écritures des " + n + " lettres. Évaluation réussie !" : "Tu as tout trouvé pour " + right + " " + (right > 1 ? "lettres" : "lettre") + " sur " + n + ". Il faut tout trouver, sans lettre en trop : tu réessaieras une autre fois."));
    } else card.appendChild(C.el("p", "instruction", "Tu as trouvé " + right + " " + (right > 1 ? "mots" : "mot") + " sur " + n + "." + (ok ? "" : " Tu réessaieras une autre fois.")));
    var row = C.el("div", "row"), b = C.el("button", "primary big-btn go-next", "Continuer ➜"); b.type = "button";
    b.addEventListener("click", function () { C.listenStopVoice(); C.goTo("home"); });
    row.appendChild(b); card.appendChild(row); body.appendChild(card);
    if (C.showEarnedWheel(R.sid, wheel, R.act === "trois" ? "Bravo, évaluation réussie !" : "Bravo, série réussie !")) return;
    if (ok && C.confetti) C.confetti(40, false);
    if (window.ZooGS && ZooGS.say) ZooGS.say(ok ? "c:bravo" : "c:presque", ok ? "Bravo !" : "Presque !");
  }
  window.ZooGSCahierUI = { load: load, audioMap: audioMap, active: active, start: start, running: running, render: render, stop: stop, playWord: playWord,
    get run() { return RUN; } };
})();
