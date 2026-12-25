/* Visite guidée de la démo : une bulle « Étape 3 sur 13 » met en lumière un élément de la page.
   Côté élève (zoo-connecte.html) puis côté enseignant (enseignants.html). L'étape en cours est gardée
   dans sessionStorage pour passer d'une page à l'autre. Chargé seulement en démo, par demo.js. */
(function () {
  "use strict";
  var KEY = "zoo_demo_tour";
  var onTeacher = /enseignants\.html$/.test(location.pathname);
  var T = { on: false, step: 0 };
  try { T = JSON.parse(sessionStorage.getItem(KEY) || "null") || T; } catch (e) {}
  function save() { try { sessionStorage.setItem(KEY, JSON.stringify(T)); } catch (e) {} }
  function $(s) { return document.querySelector(s); }
  function visible(e) { return !!e && !!(e.offsetWidth || e.offsetHeight || e.getClientRects().length); }
  function wait(test, ms) {
    return new Promise(function (ok) {
      var t0 = Date.now();
      (function loop() { var r = test(); if (r || Date.now() - t0 > (ms || 4000)) ok(r); else setTimeout(loop, 120); })();
    });
  }
  function sleep(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
  function app() { return window.zooDemoApp; }
  function go(v) { if (app()) app().goTo(v); }
  function click(sel) { var e = typeof sel === "string" ? $(sel) : sel; if (e) e.click(); return e; }
  function tab(name) { click('[data-tab="' + name + '"]'); }

  /* Étapes communes aux deux parcours */
  async function openReading() {
    if (app()) app().openCompr();
    await wait(function () { return visible($("#compr-body .cp-word")); });
  }
  async function finishReading() {
    if (!app()) return;
    /* Exercice quitté ou page rechargée : on le rouvre, pour ne jamais annoncer un résultat qui n'existe pas */
    if (!visible($("#compr-body h2")) && !visible($("#compr-body .cp-word"))) await openReading();
    await wait(function () {
      if (visible($("#compr-body h2"))) return true;
      if (visible($("#compr-body .cp-word"))) app().finishCompr();
      return false;
    }, 6500);
  }
  var EXERCISE = { page: "zoo", target: "#compr-body .cp-words", dock: "top", title: "Associez les mots aux images",
    text: "Touchez un mot, lisez-le, puis touchez son image. Aucun micro ni son n’est nécessaire. Essayez librement ou regardez le résultat.",
    primary: "Voir le résultat", run: finishReading };
  var RESULT = { page: "zoo", target: "#compr-body .listen-card", title: "Le résultat", replay: "#compr-body .cp-word",
    text: "L'élève sait tout de suite s'il a réussi ou s'il doit recommencer. L'enseignant retrouve ce résultat dans la fiche de Léo.",
    primary: "Découvrir les jeux", run: function () { go("jeux"); } };
  var WELCOME = { page: "zoo", center: true, welcome: true, title: "Bienvenue dans la démo 👋",
    text: "Vous êtes Léo, élève de CP dans la classe « CP des Tigres ». Rien n'est enregistré." };
  var THE_END = { page: "teacher", center: true, title: "C'est tout ! 🎉",
    text: "Créez votre compte gratuit pour votre classe : 3 élèves pour commencer, davantage sur simple demande.",
    primary: "Créer mon compte", secondary: "Continuer à explorer", third: "Recommencer la démo",
    run: function () { T.on = false; save(); if (window.zooDemo) window.zooDemo.exit("enseignants.html#inscription"); return new Promise(function () {}); } };
  if (window.zooDemo && window.zooDemo.member) {   /* compte déjà créé : retour à son espace */
    THE_END.text = "Vous avez fait le tour du Zoo ! Retournez dans votre espace pour continuer à préparer votre classe.";
    THE_END.primary = "Retour à mon espace";
    THE_END.run = function () { T.on = false; save(); if (window.zooDemo) window.zooDemo.exit("enseignants.html"); return new Promise(function () {}); };
  }
  /* Fiche de Léo : « Fiche PDF · détail » › « Tous les résultats de français » › « Exercices insérés », là où l'exercice de la visite est noté */
  function leoCard() { var c = $("#pedaBoard .pd-remed"); return visible(c) ? c : null; }
  async function openLeoSheet() {
    tab("pedagogie");
    var kid = await wait(function () { return leoCard() || $("#pedaBoard .pb-c1fold") || Array.prototype.filter.call(document.querySelectorAll("#pedaBoard .pb-kid"), function (b) { return /Léo/.test(b.textContent); })[0]; }, 8000);
    if (!kid || leoCard()) return;
    if (kid.classList.contains("pb-kid")) kid.click();
    var fold = await wait(function () { return $("#pedaBoard .pb-c1fold"); });
    if (fold && fold.getAttribute("aria-expanded") !== "true") fold.click();
    var all = await wait(function () { return $("#pedaBoard .pb-c1det .pb-fall"); });
    if (all) all.open = true;
    await wait(leoCard);
  }
  /* Le texte suit ce que la démo a vraiment gardé pour Léo, jamais une réussite supposée */
  function leoText() {
    var row = window.zooDemo && window.zooDemo.state().progress["s-leo"], rm = (row && row.progress.remed) || {};
    return "Dans la fiche de Léo, « Tous les résultats de français » montre l'exercice que vous lui aviez inséré. " +
      (rm.ok ? "Léo l'a réussi : il est noté « réussi », avec sa date." :
        rm.tries ? "Léo ne l'a pas encore réussi : il reste « à faire », avec le nombre d'essais." :
          "Léo ne l'a pas encore terminé : il reste « à faire ».");
  }
  /* La sauvegarde (fictive) du résultat part quelques instants après l'exercice : on l'attend avant de changer de page */
  async function toTeacher() {
    if (app()) await app().settle();
    T.step++; save(); location.href = "enseignants.html?demo=1";
    return new Promise(function () {});
  }

  /* « Découvrir l'essentiel en 2 minutes » : 5 étapes */
  var SHORT = [
    WELCOME,
    { page: "zoo", stage: 1, enter: function () { go("home"); }, target: ".home-hero", title: "La prochaine activité",
      text: "Chaque jour, l'élève voit sa mission et un gros bouton pour commencer. Essayez un exercice de lecture en autonomie.",
      primary: "Essayer la lecture", run: openReading },
    Object.assign({ stage: 2 }, EXERCISE),
    Object.assign({ stage: 3 }, RESULT),
    { page: "zoo", stage: 3, enter: function () { go("jeux"); }, target: ".gallery-grid", title: "La salle de jeux",
      text: "Les pièces servent à débloquer des jeux et les parties permettent de jouer. Vous pouvez les essayer dans cette classe fictive.",
      primary: "Voir l'espace enseignant", run: toTeacher },
    { page: "teacher", stage: 4, enter: openLeoSheet, target: leoCard, title: "Le suivi enseignant",
      text: leoText },
    { page: "teacher", stage: 5, enter: function () { tab("eleves"); click('[data-sub-btn="classes"]'); }, target: "#classesSettings", title: "Créer votre classe",
      text: "Créez votre classe, ajoutez vos élèves (code secret de départ : 1234) et imprimez leurs fiches de connexion. Tout est prêt !" },
    THE_END
  ];

  /* Visite complète */
  var STEPS = [
    WELCOME,
    { page: "zoo", enter: function () { go("home"); }, target: ".home-hero", title: "Une seule chose à faire",
      text: "Chaque jour, l'élève voit sa prochaine action. Le bouton 🔊 lit la consigne à voix haute, pour ceux qui ne lisent pas encore." },
    { page: "zoo", target: ".home-hero", title: "Lire en autonomie",
      text: "Essayons une activité de lecture où l'élève associe des mots écrits à leurs images, et reçoit aussitôt sa réponse.",
      primary: "Essayer la lecture", run: openReading },
    EXERCISE,
    RESULT,
    { page: "zoo", enter: function () { go("jeux"); }, target: ".gallery-grid", title: "La salle de jeux",
      text: "Des jeux à découvrir en images. L’élève débloque chaque jeu une fois avec ses pièces, puis utilise une partie pour jouer." },
    { page: "zoo", enter: function () { go("boutique"); }, title: "La boutique",
      text: "Les pièces d’or s’échangent contre les récompenses que vous choisissez dans votre espace enseignant." },
    { page: "zoo", enter: function () { go("home"); }, center: true, title: "À vous, côté enseignant",
      text: "Voyons maintenant votre espace : la progression de Léo et le résultat de son exercice y sont déjà.",
      primary: "Ouvrir l'espace enseignant",
      run: toTeacher },
    { page: "teacher", enter: openLeoSheet, target: leoCard, title: "Le suivi de Léo",
      text: leoText },
    { page: "teacher", enter: function () { tab("eleves"); click('[data-sub-btn="ajout"]'); }, target: "#studentForm", title: "Ajouter vos élèves",
      text: "Un pseudo suffit : le code secret de départ est 1234. « Et maintenant ? » imprime les fiches de connexion à découper (PDF)." },
    { page: "teacher", enter: function () { tab("reglages"); }, target: '.sub-picker[data-section="reglages"]', title: "Votre pédagogie",
      text: "« Catalogue » : les modules d'apprentissage à consulter, puis les réglages actuels : les objectifs de lecture, l'ordre des sons (par défaut, la progression de la méthode PIANO CP), la médaille et les exercices à personnaliser. Les jeux, la boutique et les mots de passe sont dans « Réglages généraux »." },
    THE_END
  ];
  function list() { return T.mode === "short" ? SHORT : STEPS; }
  function lastIndex() { return list().length - 1; }
  function firstTeacher() { return list().map(function (x) { return x.page; }).indexOf("teacher"); }

  /* ---------- Affichage ---------- */
  var css = document.createElement("style");
  css.textContent =
    "#tour-dim{position:fixed;inset:0;z-index:60;background:rgba(10,8,25,.55)}" +
    "#tour-spot{position:fixed;z-index:60;border-radius:16px;box-shadow:0 0 0 4px #ffe37c,0 0 0 9999px rgba(10,8,25,.5);pointer-events:none;transition:all .3s ease}" +
    "#tour-bubble{position:fixed;z-index:61;width:min(380px,calc(100vw - 24px));background:#fff;color:#1b2433;border-radius:18px;padding:16px 18px;" +
    "box-shadow:0 14px 40px rgba(0,0,0,.35);font:15px/1.45 Figtree,system-ui,sans-serif;transition:top .3s ease,left .3s ease}" +
    "#tour-bubble.tb-glass{background:rgba(255,255,255,.62);box-shadow:0 10px 30px rgba(0,0,0,.25)}#tour-bubble.tb-glass:hover{background:rgba(255,255,255,.95)}" +
    "#tour-bubble .tb-step{font-size:12px;font-weight:800;color:#7960d4;text-transform:uppercase;letter-spacing:.04em}" +
    "#tour-bubble h3{margin:4px 0 6px;font-size:18px;color:#1b2433}#tour-bubble p{margin:0 0 12px}" +
    "#tour-bubble .tb-acts{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;align-items:center}" +
    "#tour-bubble button{font:inherit;font-weight:800;border-radius:999px;padding:8px 14px;cursor:pointer;min-height:0;box-shadow:none}" +
    "#tour-bubble .tb-main{background:#6d5dfc;color:#fff;border:0}#tour-bubble .tb-main:disabled{opacity:.6;cursor:wait}" +
    "#tour-bubble .tb-alt{background:#f1effa;color:#3a3360;border:0}#tour-bubble .tb-skip{background:none;border:0;color:#7a7f8f;font-weight:600;text-decoration:underline;margin-right:auto;padding:8px 4px}" +
    "@media(max-width:600px){#tour-bubble{left:12px!important;right:12px;top:auto!important;bottom:12px;width:auto}#tour-bubble.tb-top{top:12px!important;bottom:auto}}";
  document.head.appendChild(css);
  var dim = document.createElement("div"); dim.id = "tour-dim";
  var spot = document.createElement("div"); spot.id = "tour-spot";
  var bubble = document.createElement("div"); bubble.id = "tour-bubble"; bubble.setAttribute("role", "dialog"); bubble.setAttribute("aria-live", "polite");
  var current = null, busy = false;

  function targetOf(s) {
    if (!s.target) return null;
    if (typeof s.target === "function") return s.target();
    var list = s.target.split(",");
    for (var i = 0; i < list.length; i++) { var e = $(list[i].trim()); if (visible(e)) return e; }
    return null;
  }
  var running = false;
  /* Téléphone : un espace en bas de page permet de faire remonter l'élément éclairé au-dessus de la bulle */
  var room = document.createElement("div"); room.id = "tour-room"; room.style.cssText = "pointer-events:none;width:1px";
  function fitSpace(h) { room.style.height = h + "px"; if (!room.parentNode) document.body.appendChild(room); }
  function hide() { if (room.parentNode) room.parentNode.removeChild(room); [dim, spot, bubble].forEach(function (e) { if (e.parentNode) e.parentNode.removeChild(e); }); current = null; }
  /* Espace enseignant : bas du bandeau et du menu qui restent collés en haut, pour ne pas glisser l'élément éclairé dessous */
  function headBottom() {
    if (!onTeacher) return 0;
    return Array.prototype.reduce.call(document.querySelectorAll("header.hero, .teacher-header, .pb-fbar"), function (m, e) {
      var c = getComputedStyle(e);
      return c.position === "sticky" && visible(e) ? Math.max(m, (parseFloat(c.top) || 0) + e.offsetHeight) : m;
    }, 0);
  }
  function place() {
    if (!current || running) return;
    var s = list()[T.step], t = s.center ? null : targetOf(s);
    /* « Recommencer » touché sous la bulle du résultat : retour à l'étape de l'exercice, le nouveau résultat n'est pas encore connu */
    if (s === current && s.replay && visible($(s.replay))) { T.step--; save(); show(); return; }
    if (!t) {
      if (spot.parentNode) spot.parentNode.removeChild(spot);
      if (!dim.parentNode) document.body.appendChild(dim);
      bubble.classList.remove("tb-top");
      if (window.innerWidth > 600) { bubble.style.left = Math.max(12, (window.innerWidth - bubble.offsetWidth) / 2) + "px"; bubble.style.top = Math.max(12, (window.innerHeight - bubble.offsetHeight) / 2) + "px"; }
      return;
    }
    if (dim.parentNode) dim.parentNode.removeChild(dim);
    if (!spot.parentNode) document.body.appendChild(spot);
    var r = t.getBoundingClientRect(), pad = 8;
    if (r.top < 0 || r.bottom > window.innerHeight) { if (!t.__tourScrolled) { t.__tourScrolled = true; t.scrollIntoView({ block: "center", behavior: "smooth" }); } }
    spot.style.left = (r.left - pad) + "px"; spot.style.top = (r.top - pad) + "px";
    spot.style.width = (r.width + pad * 2) + "px"; spot.style.height = (r.height + pad * 2) + "px";
    if (window.innerWidth <= 600) {
      /* Téléphone : bulle en bas ; si elle recouvrirait l'élément éclairé, on la monte en haut (quand la place y est) */
      var pb = bubble.offsetHeight + 24;
      var hits = r.bottom + pad > window.innerHeight - pb, up = hits && r.top - pad > pb;
      bubble.classList.toggle("tb-top", up || s.dock === "top");   /* dock: "top" = en haut, pour ne pas cacher les boutons de la fenêtre expliquée */
      /* Élément trop grand pour tenir au-dessus ou en dessous : on le remonte en haut de l'écran, au-dessus de la bulle */
      var head = headBottom();
      if ((hits || r.top - pad < head) && !up && r.height + pad * 2 <= window.innerHeight - pb - 8 - head && !t.__tourFit) { t.__tourFit = true; fitSpace(pb); window.scrollBy(0, r.top - pad - 8 - head); }
      return;
    }
    var bw = bubble.offsetWidth, bh = bubble.offsetHeight, gap = 16;
    bubble.style.width = s.dock === "top" ? "min(640px, calc(100vw - 24px))" : "";
    bw = bubble.offsetWidth; bh = bubble.offsetHeight;
    if (s.dock === "top") { bubble.style.left = Math.max(12, (window.innerWidth - bw) / 2) + "px"; bubble.style.top = "12px"; return; }
    var top = r.bottom + gap + bh < window.innerHeight ? r.bottom + gap : (r.top - gap - bh > 0 ? r.top - gap - bh : window.innerHeight - bh - 12);
    var left = Math.min(window.innerWidth - bw - 12, Math.max(12, r.left + r.width / 2 - bw / 2));
    bubble.style.left = left + "px"; bubble.style.top = Math.max(12, top) + "px";
  }
  function button(cls, label, fn) { var b = document.createElement("button"); b.type = "button"; b.className = cls; b.textContent = label; b.addEventListener("click", fn); return b; }
  function stop() { T.on = false; save(); hide(); }
  async function show() {
    if (!T.on) { hide(); return; }
    var L = list(), s = L[T.step], LAST = lastIndex(), FIRST_TEACHER = firstTeacher();
    if (!s) { stop(); return; }
    var page = onTeacher ? "teacher" : "zoo";
    if (s.page !== page) {
      /* Arrivée côté enseignant en cours de visite : on reprend à la première étape enseignant ; et inversement */
      if (onTeacher && T.step < FIRST_TEACHER) T.step = FIRST_TEACHER;
      else if (!onTeacher && T.step >= FIRST_TEACHER) { hide(); return; }
      save(); s = L[T.step];
    }
    current = s; running = false;
    bubble.style.visibility = "";
    if (s.enter) { try { await s.enter(); } catch (e) {} }
    if (s.target && !s.center) await wait(function () { return targetOf(s); }, 3000);
    if (!T.on || current !== s) return;   /* visite quittée ou étape changée pendant l'attente */
    bubble.innerHTML = "";
    bubble.classList.toggle("tb-glass", !!s.glass);
    var st = document.createElement("div"); st.className = "tb-step";
    st.textContent = T.step === 0 ? "Visite guidée" : (T.mode === "short" ? (s.stage ? "L'essentiel · étape " + s.stage + " sur 5" : "L'essentiel") : "Étape " + T.step + " sur " + LAST);
    var h = document.createElement("h3"); h.textContent = s.title;
    var p = document.createElement("p"); p.textContent = typeof s.text === "function" ? s.text() : s.text;
    var acts = document.createElement("div"); acts.className = "tb-acts";
    if (T.step > 0 && T.step < LAST) acts.appendChild(button("tb-skip", "Quitter la visite", stop));
    if (s.welcome) {
      /* Bienvenue : choisir le parcours */
      acts.appendChild(button("tb-skip", "Explorer seul", stop));
      acts.appendChild(button("tb-alt", "Visite complète", function () { T.mode = "full"; T.step = 1; save(); show(); }));
      var quick = button("tb-main", "L'essentiel en 2 minutes", function () { T.mode = "short"; T.step = 1; save(); show(); });
      acts.appendChild(quick);
      bubble.appendChild(st); bubble.appendChild(h); bubble.appendChild(p); bubble.appendChild(acts);
      if (!bubble.parentNode) document.body.appendChild(bubble);
      place(); quick.focus({ preventScroll: true });
      return;
    }
    if (s.secondary) acts.appendChild(button("tb-alt", s.secondary, stop));
    if (s.third) acts.appendChild(button("tb-alt", s.third, function () { T.on = true; T.step = 0; T.mode = null; save(); if (window.zooDemo) window.zooDemo.restart(); }));
    var main = button("tb-main", s.primary || "Suivant", async function () {
      if (busy) return; busy = true; main.disabled = true;
      /* Pendant l'action (lecture, éclosion, roue…), la bulle s'efface pour laisser voir l'animation */
      if (s.run) { running = true; bubble.style.visibility = "hidden"; [dim, spot].forEach(function (e) { if (e.parentNode) e.parentNode.removeChild(e); }); }
      try { if (s.run) await s.run(); } catch (e) {}
      busy = false;
      if (T.step === list().indexOf(s)) { T.step++; save(); }
      if (T.step > lastIndex()) stop(); else show();
    });
    acts.appendChild(main);
    bubble.appendChild(st); bubble.appendChild(h); bubble.appendChild(p); bubble.appendChild(acts);
    if (!bubble.parentNode) document.body.appendChild(bubble);
    place();
    main.focus({ preventScroll: true });
  }
  setInterval(place, 300);
  window.addEventListener("resize", place);

  /* Bouton « Visite guidée » dans le bandeau de la démo */
  function addBarButton() {
    var bar = document.getElementById("demo-bar");
    if (!bar || document.getElementById("tour-restart")) return;
    var b = button("", "🧭 Visite guidée", function () { T.on = true; if (onTeacher) { T.mode = "full"; T.step = firstTeacher(); } else { T.mode = null; T.step = 0; } save(); show(); });
    b.id = "tour-restart";
    bar.insertBefore(b, bar.children[1] || null);
  }
  function start() {
    addBarButton();
    /* Côté élève, la visite attend que le Zoo de Léo soit chargé */
    if (!onTeacher) wait(function () { return !document.documentElement.classList.contains("booting") && visible($(".home-hero")); }, 8000).then(function () { setTimeout(show, 300); });
    else wait(function () { return visible($("#space")); }, 8000).then(function () { setTimeout(show, 300); });
  }
  window.zooTour = { start: function (step, mode) { T.on = true; T.step = step || 0; if (mode) T.mode = mode; save(); show(); }, stop: stop, state: function () { return T; } };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
