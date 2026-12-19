/* Session de l’élève (19/12/2026) : déconnexion après 5 minutes sans interaction réelle, durée maximale réglée par
   l’enseignant (Ma classe › ⏱️ Durée de session, settings.sessionMax[élève] en minutes ; absent = illimitée), relevé de la
   session pour « Pilotage en direct » (progress.sess / progress.sessPrev). Chargé par zoo-connecte.html et labo-calcul.html.

   Règles :
   - interaction réelle = toucher, clic ou touche du clavier ; une lecture chronométrée en cours compte aussi (l’élève lit à
     voix haute sans toucher) ; un son ou une voix joués par le Zoo ne comptent PAS (une tablette oubliée qui parle se ferme) ;
   - une session = une connexion (un jeton) ; passer de Français à Maths ou recharger la page la continue (même jeton :
     mémoire localStorage commune aux deux Zoo, jamais le jeton lui-même, seulement une empreinte) ;
   - l’inactivité se mesure à l’horloge : tablette en veille ou page en arrière-plan, au retour la session est fermée si
     5 minutes sont passées ; elle est indépendante de la durée maximale ; aucune limite par jour ;
   - mêmes règles en classe, à la maison et hors classe (la durée maximale est celle de l’élève, quel que soit le lieu) ;
   - 1 minute avant chaque coupure : un bandeau qui ne bloque rien (role=status, lu par les lecteurs d’écran, 🔊 pour l’entendre) ;
   - la coupure passe par host.leave(raison) : l’hôte enregistre ce qui attend (validations, séries rangées), puis quitte ;
     une série commencée et pas finie n’est pas gardée (comme « Arrêter »).
   ZooSession.start({ token, max (minutes ou 0), leave(raison), busy() → bool, embed }) ; embed = page dans un cadre (jeux,
   boutique du Zoo de Calcul) : elle signale seulement les touchers, la page qui la contient décide. */
(function () {
  "use strict";
  var KEY = "zoo_session", IDLE = 5 * 60000, WARN = 60000, TICK = 5000;
  var Z = { IDLE: IDLE, WARN: WARN, now: function () { return Date.now(); } };
  var opt = null, fp = "", ended = false, bar = null, shown = "", lastWrite = 0, timer = null;
  /* empreinte du jeton (jamais le jeton) : deux hachages FNV de 32 bits */
  function print(t) {
    var a = 0x811c9dc5, b = 0x01000193, i, c;
    for (i = 0; i < t.length; i++) { c = t.charCodeAt(i); a = Math.imul(a ^ c, 16777619) >>> 0; b = Math.imul(b ^ c, 2246822519) >>> 0; }
    return a.toString(36) + b.toString(36);
  }
  function read() { try { var r = JSON.parse(localStorage.getItem(KEY) || "null"); return r && typeof r === "object" ? r : null; } catch (e) { return null; } }
  function write(r) { try { localStorage.setItem(KEY, JSON.stringify(r)); } catch (e) {} }
  function rec() { var r = read(); return r && r.k === fp ? r : null; }
  function maxMs() { var m = opt && Number(opt.max); return m > 0 ? Math.round(m) * 60000 : 0; }
  /* minutes réglées pour un élève : nombre de 5 à 240, sinon 0 = illimitée */
  Z.maxOf = function (settings, sid) {
    var m = settings && settings.sessionMax && typeof settings.sessionMax === "object" ? Number(settings.sessionMax[sid]) : 0;
    return m >= 5 && m <= 240 ? Math.round(m) : 0;
  };
  Z.touch = function () {
    if (!fp || ended) return;
    var n = Z.now(), r = rec();
    if (!r) return;
    if (n - r.l < 1000 && n - lastWrite < 1000) return;
    r.l = n; lastWrite = n; write(r);
    if (shown === "idle") paint("");
  };
  /* ce que l’hôte range dans la progression : début et dernière interaction de la session en cours, et fin si elle est terminée */
  Z.record = function () { var r = rec(); return r ? { s: r.s, l: r.l, e: r.e ? 1 : undefined } : null; };
  /* session précédente terminée, à partir de ce que le serveur avait gardé (progress.sess / progress.sessPrev) */
  Z.prevFrom = function (oldSess, oldPrev) {
    var r = rec(), ok = function (x) { return x && typeof x === "object" && Number(x.s) > 0 && Number(x.l) >= Number(x.s); };
    if (ok(oldSess) && (!r || Number(oldSess.s) !== r.s)) return { s: Number(oldSess.s), l: Number(oldSess.l), e: 1 };
    return ok(oldPrev) ? { s: Number(oldPrev.s), l: Number(oldPrev.l), e: 1 } : undefined;
  };
  function say(t) {
    try { var u = new SpeechSynthesisUtterance(t); u.lang = "fr-FR"; u.rate = 0.9; window.speechSynthesis.cancel(); window.speechSynthesis.speak(u); } catch (e) {}
  }
  function style() {
    if (document.getElementById("zooSessStyle")) return;
    var s = document.createElement("style"); s.id = "zooSessStyle";
    s.textContent = ".zs-bar{position:fixed;left:8px;right:8px;top:10px;margin:0 auto;z-index:9000;max-width:560px;-webkit-box-sizing:border-box;box-sizing:border-box;" +
      "display:-webkit-box;display:-webkit-flex;display:flex;-webkit-align-items:center;align-items:center;background:#fff8e1;color:#3d2a00;border:3px solid #f2b705;" +
      "border-radius:18px;padding:10px 12px 10px 16px;font:700 1.1rem Fredoka,Figtree,system-ui,sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.22)}" +
      ".zs-bar[hidden]{display:none}.zs-bar span{-webkit-box-flex:1;-webkit-flex:1 1 auto;flex:1 1 auto;margin-right:10px}.zs-bar button{min-width:48px;min-height:48px;border-radius:14px;border:2px solid #f2b705;background:#fff;font-size:1.4rem;cursor:pointer}" +
      "@media(max-width:600px){.zs-bar{font-size:1rem;top:6px}}";
    document.head.appendChild(s);
  }
  var TEXT = { idle: "⏳ Tu es encore là ? Touche l’écran pour continuer.", max: "⏳ Bientôt fini : encore une minute de Zoo." };
  var VOICE = { idle: "Tu es encore là ? Touche l’écran pour continuer.", max: "C’est bientôt fini. Encore une minute." };
  function paint(kind) {
    if (kind === shown) return;
    shown = kind;
    if (!bar) {
      if (!kind || !document.body) return;
      style();
      bar = document.createElement("div"); bar.className = "zs-bar"; bar.setAttribute("role", "status"); bar.setAttribute("aria-live", "polite");
      bar.appendChild(document.createElement("span"));
      var b = document.createElement("button"); b.type = "button"; b.textContent = "🔊"; b.setAttribute("aria-label", "Écouter le message");
      b.onclick = function () { say(VOICE[shown] || ""); }; bar.appendChild(b);
      document.body.appendChild(bar);
    }
    bar.hidden = !kind; bar.setAttribute("data-kind", kind || "");
    bar.firstChild.textContent = kind ? TEXT[kind] : "";
  }
  function end(reason) {
    if (ended) return;
    ended = true; paint("");
    var r = rec(); if (r) { r.e = 1; write(r); }
    if (timer) clearInterval(timer);
    try { opt.leave(reason); } catch (e) {}
  }
  /* contrôle : au plus toutes les 5 s, et tout de suite au retour sur la page (veille, autre application) */
  function check() {
    if (!fp || ended || opt.embed) return;
    var n = Z.now(), r = rec();
    if (!r) return;
    if (opt.busy && opt.busy()) { r.l = n; write(r); }
    if (r.e) { end("pause"); return; }   /* fermée dans une autre page de la même session */
    var idle = n - r.l, mx = maxMs(), used = n - r.s;
    if (idle >= IDLE) { end("pause"); return; }
    if (mx && used >= mx) { end("fin"); return; }
    paint(idle >= IDLE - WARN ? "idle" : mx && used >= mx - WARN ? "max" : "");
  }
  Z.check = check;
  Z.start = function (o) {
    if (!o || !o.token || o.token === "demo") return;
    opt = o; fp = print(String(o.token)); ended = false;
    var n = Z.now(), r = rec();
    if (!o.embed) {
      /* même jeton (rechargement, passage Français ⇄ Maths) : la session continue, sauf si elle a dormi trop longtemps */
      if (!r) { r = { k: fp, s: n, l: n }; write(r); }
    }
    ["pointerdown", "touchstart", "keydown", "mousedown"].forEach(function (t) { document.addEventListener(t, Z.touch, true); });
    if (o.embed) return;
    document.addEventListener("visibilitychange", function () { if (!document.hidden) check(); });
    window.addEventListener("pageshow", check); window.addEventListener("focus", check);
    timer = setInterval(check, TICK);
    check();
  };
  /* « Me déconnecter » : la session est terminée tout de suite (l’hôte enregistre puis quitte, comme avant) */
  Z.finish = function () { if (!fp || ended) return; ended = true; paint(""); var r = rec(); if (r) { r.e = 1; write(r); } if (timer) clearInterval(timer); };
  Z.setMax = function (m) { if (opt) { opt.max = m; check(); } };
  Z.ended = function () { return ended; };
  window.ZooSession = Z;
})();
