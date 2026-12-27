/* Les Explorateurs — écran de jeu : joystick, clavier, radar, missions, pause, fin de partie.
   S’appuie sur moteur.js (règles) et sur un rendu (rendu-3d.js, sinon rendu-canvas.js).
   Syntaxe ES5 pour les anciens iPad. */
(function () {
  "use strict";
  var X = window.ZooExplo, F = window.ZooExploFormes, K = X.K;
  function $(id) { return document.getElementById(id); }
  function montre(id, oui) { var e = $(id); if (e) e.hidden = !oui; }

  /* opts : {carte, integre, partie, photographe, son, rendu:"canvas"|"", graine, surDebut(), surGagne(res), surFin(res), surPerdu(res), surQuitte(), surEtat(e)}
     surGagne : à l’instant où le troisième animal est retrouvé (le temps est figé) ; surFin : quand l’animation est finie.
     Une partie a une seule issue (E.issue : "gagne", "perdu" ou "quitte"), la première décidée ; plus rien ne la change ensuite. */
  function lance(opts) {
    var carte = opts.carte, M = X.monde(carte), dep = M.proche(carte.depart.p[0], carte.depart.p[1], 40) || carte.depart.p;
    var cap0 = (carte.depart.cap || 0) * Math.PI / 180;
    var E = {
      M: M, carte: carte, J: { x: dep[0], z: dep[1], cx: Math.sin(cap0), cz: -Math.cos(cap0), lacet: cap0, gl: 1, saut: 0 },
      vue: "trois", cam: null, c3: { off: 15, h: 15.5 }, suivi: [dep[0], dep[1]], trans: null, fov: K.FOV,
      joue: false, pause: false, fini: false, issue: "", ms: 0, temps: 0, photo: !!opts.photographe,
      missions: [], i: 0, aides: 0, animal: null, anneau: null, friandise: null, radarVu: true, coup: 0, cache: false, qualite: 0
    };
    var monde = $("ex-monde"), rendu = null, secours = false, petit = false;
    try { petit = window.matchMedia("(pointer:coarse)").matches || window.innerWidth < 700; } catch (e) { }
    var alea = opts.graine ? F.suite(opts.graine) : Math.random;

    /* ---------- rendu : 3D si possible, sinon Canvas ---------- */
    function rendCanvas() { secours = true; if (rendu && rendu.detruit) rendu.detruit(); rendu = window.ZooExploCanvas.cree(monde, M, { petit: petit }); taille(); document.body.className += " ex-secours"; }
    function rend3D() {
      if (opts.rendu === "canvas" || !window.ZooExplo3D) return false;
      try { rendu = window.ZooExplo3D.cree(monde, M, { petit: petit, perdu: function () { rendCanvas(); } }); return !!rendu; } catch (e) { rendu = null; return false; }
    }
    function taille() { var w = monde.clientWidth || window.innerWidth, h = monde.clientHeight || window.innerHeight; E.fov = X.champ(w / Math.max(1, h)); if (rendu) rendu.taille(w, h); }
    if (!rend3D()) rendCanvas(); else taille();
    window.addEventListener("resize", taille); window.addEventListener("orientationchange", function () { setTimeout(taille, 250); });

    /* ---------- voix et sons ---------- */
    var voixN = 0, derniereConsigne = "";
    function tais() { voixN++; try { window.speechSynthesis.cancel(); } catch (e) { } }
    function dit(texte) {
      derniereConsigne = texte; if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
      var n = ++voixN, parlait = false; try { parlait = window.speechSynthesis.speaking; window.speechSynthesis.cancel(); } catch (e) { }
      setTimeout(function () { if (n !== voixN) return; try { var u = new window.SpeechSynthesisUtterance(texte); u.lang = "fr-FR"; u.rate = .95; window.speechSynthesis.speak(u); } catch (e) { } }, parlait ? 90 : 0);   // Safari 12 : pause après une coupure
    }
    var ctxSon = null;
    function carillon() {
      if (opts.son === false) return;
      try {
        var A = window.AudioContext || window.webkitAudioContext; if (!A) return; ctxSon = ctxSon || new A(); if (ctxSon.state === "suspended" && ctxSon.resume) ctxSon.resume();
        [523, 659, 784, 1047].forEach(function (f, k) { var o = ctxSon.createOscillator(), g = ctxSon.createGain(), t = ctxSon.currentTime + k * .11; o.type = "triangle"; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.16, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .32); o.connect(g); g.connect(ctxSon.destination); o.start(t); o.stop(t + .34); });
      } catch (e) { }
    }

    /* ---------- commandes ---------- */
    var tenues = {}, TOUCHES = { ArrowUp: "h", ArrowDown: "b", ArrowLeft: "g", ArrowRight: "d", Up: "h", Down: "b", Left: "g", Right: "d", z: "h", w: "h", s: "b", q: "g", a: "g", d: "d", Z: "h", W: "h", S: "b", Q: "g", A: "g", D: "d" };
    var manette = $("ex-manette"), pouce = $("ex-pouce"), joyID = null, joyX = 0, joyZ = 0;
    function joyBouge(e) {
      var r = manette.getBoundingClientRect(), rx = e.clientX - r.left - r.width / 2, rz = e.clientY - r.top - r.height / 2, lim = Math.max(1, (r.width - pouce.offsetWidth) / 2), m = Math.hypot(rx, rz), k = Math.min(1, lim / (m || 1)), nx = rx * k, nz = rz * k;
      pouce.style.transform = pouce.style.webkitTransform = "translate(" + nx + "px," + nz + "px)";
      if (m < 5) { joyX = 0; joyZ = 0; } else { joyX = nx / lim; joyZ = nz / lim; }
    }
    function joyStop() { joyID = null; joyX = joyZ = 0; pouce.style.transform = pouce.style.webkitTransform = "translate(0,0)"; }
    function relache() { tenues = {}; joyStop(); }
    function chaqueDoigt(e, fn) { var i; for (i = 0; i < e.changedTouches.length; i++) fn(e.changedTouches[i]); }
    // Doigts : chacun a son identifiant ; le joystick garde le sien jusqu’au relâchement, même hors de la zone.
    manette.addEventListener("touchstart", function (e) { e.preventDefault(); chaqueDoigt(e, function (t) { if (joyID === null) { joyID = "t" + t.identifier; joyBouge(t); } }); }, { passive: false });
    window.addEventListener("touchmove", function (e) { chaqueDoigt(e, function (t) { if (joyID === "t" + t.identifier) { e.preventDefault(); joyBouge(t); } }); }, { passive: false });
    ["touchend", "touchcancel"].forEach(function (nom) {
      window.addEventListener(nom, function (e) {
        chaqueDoigt(e, function (t) { if (joyID === "t" + t.identifier) joyStop(); });
        if (joyID && joyID.charAt(0) === "t") { var i, la = false; for (i = 0; i < e.touches.length; i++) if ("t" + e.touches[i].identifier === joyID) la = true; if (!la) joyStop(); }
      }, { passive: false });
    });
    // Souris ou stylet (les doigts passent par les événements ci-dessus).
    if (window.PointerEvent) {
      manette.addEventListener("pointerdown", function (e) { if (e.pointerType === "touch" || joyID !== null) return; e.preventDefault(); joyID = "p" + e.pointerId; joyBouge(e); try { manette.setPointerCapture(e.pointerId); } catch (x) { } });
      window.addEventListener("pointermove", function (e) { if (joyID === "p" + e.pointerId) { e.preventDefault(); joyBouge(e); } });
      ["pointerup", "pointercancel"].forEach(function (nom) { window.addEventListener(nom, function (e) { if (joyID === "p" + e.pointerId) joyStop(); }); });
    } else {
      manette.addEventListener("mousedown", function (e) { if (joyID !== null) return; e.preventDefault(); joyID = "m"; joyBouge(e); });
      window.addEventListener("mousemove", function (e) { if (joyID === "m") joyBouge(e); });
      window.addEventListener("mouseup", function () { if (joyID === "m") joyStop(); });
    }
    window.addEventListener("keydown", function (e) { var k = TOUCHES[e.key]; if (k) { e.preventDefault(); tenues[k] = 1; } else if (e.key === "Escape" && E.joue) pause(!E.pause); });
    window.addEventListener("keyup", function (e) { var k = TOUCHES[e.key]; if (k) delete tenues[k]; });
    window.addEventListener("blur", relache); window.addEventListener("pagehide", function () { relache(); tais(); });
    document.addEventListener("visibilitychange", function () { if (document.hidden) { relache(); if (!E.photo) pause(true); } else bat(); });
    // Pas de défilement, de zoom ni de menu pendant le jeu.
    document.addEventListener("gesturestart", function (e) { e.preventDefault(); });
    document.addEventListener("contextmenu", function (e) { if (!/INPUT|TEXTAREA/.test(e.target.tagName)) e.preventDefault(); });
    document.addEventListener("touchmove", function (e) { var n = e.target; while (n && n !== document.body) { if (n.className && /ex-defile/.test(n.className)) return; n = n.parentNode; } e.preventDefault(); }, { passive: false });

    /* ---------- vues ---------- */
    var VUES = ["yeux", "trois", "haut"];
    function vue(v, sansVoix) {
      if (VUES.indexOf(v) < 0) return;
      relache();                                           // jamais de mouvement « resté appuyé » d’une vue à l’autre
      if (v !== E.vue && E.cam) E.trans = { t: 0, d: .38, de: { pos: E.cam.pos.slice(), cib: E.cam.cib.slice(), haut: E.cam.haut.slice() } };
      E.vue = v;
      $("ex-manette-aide").textContent = v === "yeux" ? "↑ Avancer · ↓ Reculer · ↔ Tourner" : "Glisse le pouce pour marcher";
      VUES.forEach(function (n) { var b = $("ex-vue-" + n); if (!b) return; b.className = "ex-vue" + (n === v ? " ex-choisie" : ""); b.setAttribute("aria-pressed", String(n === v)); });
      if (!sansVoix && E.joue) dit(v === "yeux" ? "Tu regardes avec tes yeux." : v === "haut" ? "Tu regardes le plan, vu du haut." : "Tu te vois de derrière.");
      if (opts.surEtat) opts.surEtat(E);
    }
    VUES.forEach(function (n) { var b = $("ex-vue-" + n); if (b) b.onclick = function () { vue(n); }; });

    /* ---------- missions ---------- */
    function pips() { var l = document.querySelectorAll(".ex-pip"), i; for (i = 0; i < l.length; i++) l[i].className = "ex-pip" + (i < E.i ? " ex-ok" : ""); $("ex-compte").textContent = E.i + " / " + E.missions.length + " au Zoo"; }
    function radarVisible(oui) { E.radarVu = oui; $("ex-radar").className = "ex-radar" + (oui ? "" : " ex-cache") + (radarGrand ? " ex-grand" : ""); photoVisible(!oui); }
    /* Carte privée avec photos (opts.photos = [{objet:[x,z], url, note}]) : la photo prise le plus près du repère remplace le radar caché. */
    function photoDe(m) { var c = m && m.mode === "repere" && (m.repere && m.repere.x != null ? [m.repere.x, m.repere.z] : m.p), b = null, k, i, l = opts.photos || []; for (i = 0; c && i < l.length; i++) { k = Math.hypot(l[i].objet[0] - c[0], l[i].objet[1] - c[1]); if (k <= 25 && (!b || k < b[1])) b = [l[i], k]; } return b && b[0]; }
    function photoVisible(oui) { var b = $("ex-photo"), f = oui && b ? photoDe(E.missions[E.i]) : null; if (!b) return; b.hidden = !f; b.className = "ex-photo"; if (f) { b.firstChild.src = f.url; b.firstChild.alt = f.note || "Photo du repère"; } }
    if ($("ex-photo")) $("ex-photo").onclick = function () { this.className = this.className === "ex-photo" ? "ex-photo ex-grand" : "ex-photo"; };
    function consigne(m) {
      if (m.mode === "plan") return "Regarde le plan, vu du haut. Suis le point jaune du radar pour retrouver " + m.nom + ".";
      if (m.mode === "yeux") return "Maintenant, tu regardes avec tes yeux. Retrouve " + m.nom + ". Le radar t’aide.";
      return "Dernière mission, sans le radar ! " + maj(m.nom) + " t’attend près de " + (m.repere ? m.repere.dit : "son coin") + ". Cherche ce repère et marche vers lui.";
    }
    function maj(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
    function mission() {
      var m = E.missions[E.i];
      E.animal = null; E.anneau = null; E.friandise = null; E.coup = 0; montre("ex-aide", false);
      if (!m) return;
      E.animal = { espece: m.espece, x: m.p[0], y: 0, z: m.p[1], rot: 0, ech: 1 }; E.anneau = { x: m.p[0], z: m.p[1], ech: 1 };
      $("ex-etape").textContent = "Mission " + (E.i + 1) + " / " + E.missions.length;
      $("ex-but").textContent = m.emoji + " Retrouve " + m.nom;
      $("ex-ou").textContent = m.mode === "plan" ? "Regarde le plan · suis le radar" : m.mode === "yeux" ? "Avec tes yeux · suis le radar" : "Sans radar · près de " + (m.repere ? m.repere.dit : m.lieu);
      radarVisible(m.mode !== "repere"); montre("ex-aide", m.mode === "repere");
      vue(m.mode === "plan" ? "haut" : m.mode === "yeux" ? "yeux" : "trois", true);
      pips(); dit(consigne(m));
    }

    /* ---------- le chrono : 2 minutes de temps réel ----------
       Il part de « Jouer ! » et ne s’arrête ni en pause, ni quand la page est cachée ou la tablette en veille : une pause ne fait jamais gagner
       de temps. Deux horloges : Date avance pendant la veille, performance ne recule pas si l’heure de l’appareil change ; la plus avancée gagne. */
    var EP = X.EPREUVE, dep1 = 0, dep2 = 0, tic = 0, alerte = false;
    function perf() { return window.performance && performance.now ? performance.now() : 0; }
    function ecoule() { return dep1 ? Math.max(Date.now() - dep1, perf() - dep2, 0) : 0; }
    function mmss(ms) { var s = Math.ceil(Math.max(0, ms) / 1000), m = Math.floor(s / 60); s %= 60; return (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s; }
    function affiche(ms) {
      var reste = Math.max(0, EP.DUREE - ms), c = $("ex-chrono"), t = mmss(reste); if (!c) return;
      if ($("ex-chrono-t").textContent !== t) { $("ex-chrono-t").textContent = t; $("ex-pause-reste").textContent = t; }
      $("ex-chrono-b").style.width = (reste / EP.DUREE * 100) + "%";
      c.className = "ex-chrono" + (reste <= 10000 ? " ex-presse ex-fini" : reste <= 30000 ? " ex-presse" : "");
      if (!alerte && !E.issue && !E.pause && !E.coup && reste <= 30000 && reste > 24000) { alerte = true; dit("Plus que trente secondes !"); }
    }
    function lanceChrono() { dep1 = Date.now(); dep2 = perf(); affiche(0); clearInterval(tic); tic = setInterval(bat, 200); }
    function stopChrono() { clearInterval(tic); tic = 0; }
    // Vrai si la partie continue. Appelé toutes les 200 ms, au retour sur la page et avant chaque animal retrouvé.
    function bat() {
      if (!E.joue || E.issue || E.photo) return !E.issue;
      var ms = ecoule(); affiche(ms); if (ms < EP.DUREE) return true;
      perdu(); return false;
    }
    var aideFin = 0;
    $("ex-aide").onclick = function () { if (E.radarVu) return; E.aides++; aideFin = E.temps + 6; radarVisible(true); dit("Voilà le radar, pour un petit moment."); };
    function collecte() {
      var m = E.missions[E.i]; if (!m || E.coup || !bat()) return;
      if (E.i === E.missions.length - 1) gagne();            // le troisième animal décide de la partie tout de suite, avant l’animation
      E.coup = E.temps || .001; E.de = [E.animal.x, E.animal.z]; relache(); carillon();
      $("ex-fete").textContent = m.gout; $("ex-fete").className = "ex-montre";
    }
    function animeCollecte() {
      var t = E.temps - E.coup, m = E.missions[E.i], f = Math.min(1, t / .85), dx = E.J.x - E.de[0], dz = E.J.z - E.de[1], l = Math.hypot(dx, dz) || 1;
      var bx = E.J.x - dx / l * 1.6, bz = E.J.z - dz / l * 1.6;
      E.animal.x = E.de[0] + (bx - E.de[0]) * f; E.animal.z = E.de[1] + (bz - E.de[1]) * f; E.animal.y = Math.sin(f * Math.PI) * .2; E.animal.rot = Math.atan2(dx, -dz);
      E.animal.ech = t > 1.25 ? Math.max(.05, 1 - (t - 1.25) * 1.8) : 1; E.anneau = null;
      E.friandise = t < 1.3 ? { x: bx + (E.J.x - bx) * .48, y: 1.1 + Math.sin(t * 7) * .12, z: bz + (E.J.z - bz) * .48, rot: t * 3 } : null;
      if (t > .95) $("ex-fete").textContent = "✨ " + m.emoji + " ✨";
      if (t > 1.85) {
        $("ex-fete").className = ""; E.i++; E.coup = 0; pips();
        if (E.i >= E.missions.length) fin(); else { bravo(m.emoji, "Super ! " + maj(m.nom) + " rentre au Zoo."); mission(); }
      }
    }
    var bravoT = null;
    function bravo(emoji, texte) { var b = $("ex-bravo"); b.innerHTML = ""; var s = document.createElement("span"); s.textContent = emoji; b.appendChild(s); b.appendChild(document.createTextNode(texte)); b.className = "ex-montre"; clearTimeout(bravoT); bravoT = setTimeout(function () { b.className = ""; }, 1900); }

    /* ---------- pause, fin, démarrage ---------- */
    function pause(oui) { if (E.issue || !E.joue || !bat()) return; E.pause = oui; relache(); montre("ex-pause-ecran", oui); if (oui) tais(); if (opts.surEtat) opts.surEtat(E); }
    $("ex-pause").onclick = function () { pause(true); };
    $("ex-reprendre").onclick = function () { pause(false); };
    $("ex-quitter").onclick = function () { if (E.issue && !E.photo) return; E.issue = "quitte"; E.joue = false; stopChrono(); tais(); if (opts.surQuitte) opts.surQuitte(); };
    $("ex-voix").onclick = function () { if (derniereConsigne) dit(derniereConsigne); };
    function resultat(n) { return { carte: carte.id, regle: EP.REGLE, animaux: n, aides: E.aides, ms: E.ms }; }
    function gagne() {
      E.ms = Math.floor(ecoule() / 100) * 100; E.issue = "gagne"; stopChrono(); affiche(E.ms); montre("ex-aide", false);
      if (opts.surGagne) opts.surGagne(resultat(E.missions.length));
    }
    function range() { E.fini = true; E.joue = false; E.pause = false; E.coup = 0; relache(); E.animal = null; E.anneau = null; E.friandise = null; montre("ex-aide", false); montre("ex-pause-ecran", false); $("ex-fete").className = ""; $("ex-bravo").className = ""; }
    function fin() {
      if (E.fini) return; range(); radarVisible(true);
      // Dans la salle de jeux, c’est le Zoo qui affiche la fin de partie (record, pièce, Rejouer) : pas de second écran ici.
      if (!opts.integre) { $("ex-fin-temps").textContent = duree(E.ms); montre("ex-fin", true); carillon(); dit("Bravo ! Les trois animaux sont rentrés au Zoo."); }
      if (opts.surFin) opts.surFin(resultat(E.missions.length));
    }
    function perdu() {
      var n = E.i + (E.coup ? 1 : 0);                         // un animal déjà retrouvé compte, même si son animation n’est pas finie
      E.ms = EP.DUREE; E.issue = "perdu"; stopChrono(); affiche(EP.DUREE); E.i = n; pips(); range(); tais();
      if (!opts.integre) { $("ex-perdu-n").textContent = trouves(n); montre("ex-perdu", true); dit("Le temps est écoulé. " + trouves(n)); }
      if (opts.surPerdu) opts.surPerdu(resultat(n));
    }
    function trouves(n) { return n ? "Tu as retrouvé " + n + (n > 1 ? " animaux" : " animal") + " sur 3." : "Les trois animaux courent encore !"; }
    function debut() {
      if (E.joue || E.fini) return;
      E.joue = true; montre("ex-accueil", false);
      if (E.photo) { $("ex-etape").textContent = "Mode adulte"; $("ex-but").textContent = "📸 Photographe"; $("ex-ou").textContent = "Place-toi près du repère"; radarVisible(true); vue("trois", true); return; }
      E.missions = X.choisit(carte, M, alea); E.i = 0; E.aides = 0; mission(); lanceChrono();
      if (opts.surDebut) opts.surDebut({ carte: carte.id, regle: EP.REGLE });
    }
    $("ex-jouer").disabled = false; $("ex-jouer").textContent = E.photo ? "Commencer" : "Jouer !"; $("ex-jouer").onclick = debut;
    if (E.photo) document.body.className += " ex-photographe";

    /* ---------- radar : plan toujours orienté nord en haut ---------- */
    var plan = $("ex-plan"), pc = plan.getContext("2d"), TP = 360, radarGrand = false;
    $("ex-radar").onclick = function () { radarGrand = !radarGrand; radarVisible(E.radarVu); };
    var COUL_ZONE = { eau: "#3f7f95", parc: "#356a4d", place: "#5d6e62", sable: "#77745a" };
    function radar() {
      var ech = radarGrand ? 1.0 : 1.1, J = E.J, n;
      function px(x) { return 180 + (x - J.x) * ech; } function pz(z) { return 180 + (z - J.z) * ech; }
      pc.fillStyle = "#263f3e"; pc.fillRect(0, 0, TP, TP);
      for (n = 0; n < M.zones.length; n++) { var q = M.zones[n]; if (q.maxX < J.x - 170 || q.minX > J.x + 170 || q.maxZ < J.z - 170 || q.minZ > J.z + 170) continue; pc.fillStyle = COUL_ZONE[q.t] || "#356a4d"; pc.beginPath(); q.p.forEach(function (p, k) { if (k) pc.lineTo(px(p[0]), pz(p[1])); else pc.moveTo(px(p[0]), pz(p[1])); }); pc.closePath(); pc.fill(); }
      pc.strokeStyle = "#9fb0a2"; pc.lineCap = "round";
      M.autour(J.x, J.z, 170, function (s) { pc.lineWidth = s.w * ech; pc.beginPath(); pc.moveTo(px(s.a[0]), pz(s.a[1])); pc.lineTo(px(s.b[0]), pz(s.b[1])); pc.stroke(); });
      pc.strokeStyle = "rgba(200,234,160,.27)"; pc.lineWidth = 1; [55, 110, 165].forEach(function (a) { pc.beginPath(); pc.arc(180, 180, a, 0, Math.PI * 2); pc.stroke(); });
      pc.textAlign = "center"; pc.textBaseline = "middle";
      M.reperes.forEach(function (r) { var x = px(r.x), y = pz(r.z); if (x < 14 || x > 346 || y < 14 || y > 346) return; pc.font = "24px sans-serif"; pc.fillText(r.icone, x, y); });
      var m = E.missions[E.i];
      if (m && E.animal && !E.photo) { var dx = px(m.p[0]) - 180, dy = pz(m.p[1]) - 180, d = Math.hypot(dx, dy), k = Math.min(1, 148 / (d || 1)), x = 180 + dx * k, y = 180 + dy * k; pc.fillStyle = "#f9d56d"; pc.beginPath(); pc.arc(x, y, 12 + 4 * Math.sin(E.temps * 5), 0, Math.PI * 2); pc.fill(); pc.font = "27px sans-serif"; pc.fillText(m.emoji, x, y); }
      // l’explorateur : un rond et une flèche qui montre où il regarde
      pc.fillStyle = "#3ee8d7"; pc.strokeStyle = "#fff"; pc.lineWidth = 3;
      pc.beginPath(); pc.moveTo(180 + J.cx * 21, 180 + J.cz * 21); pc.lineTo(180 - J.cx * 3 - J.cz * 9, 180 - J.cz * 3 + J.cx * 9); pc.lineTo(180 - J.cx * 3 + J.cz * 9, 180 - J.cz * 3 - J.cx * 9); pc.closePath(); pc.fill(); pc.stroke();
      pc.beginPath(); pc.arc(180, 180, 8, 0, Math.PI * 2); pc.fill(); pc.stroke();
    }

    /* ---------- boucle ---------- */
    var avant = 0, dernierRadar = -1, derniereRue = -1, lent = 0, images = 0, ici = $("ex-ici"), raf = 0, arret = false;
    function entree() {
      var x = joyX || ((tenues.d ? 1 : 0) - (tenues.g ? 1 : 0)), z = joyZ || ((tenues.b ? 1 : 0) - (tenues.h ? 1 : 0));
      return [x, z];
    }
    function image(ms) {
      if (arret) return;
      raf = window.requestAnimationFrame(image);
      if (document.hidden || (petit && ms - avant < 30)) return;
      var dt = Math.min(.08, (ms - avant) / 1000 || .016); avant = ms; E.temps = ms / 1000;
      bat();                                               // le temps d’abord : à 00:00, plus aucun pas ni aucun animal ne compte
      var J = E.J, marche = false, libre = E.joue && !E.pause && !E.coup && !E.issue && !(opts.bloque && opts.bloque());
      if (libre) { var e = entree(); if (e[0] || e[1]) marche = X.avance(M, J, e[0], e[1], dt, E.vue); }   // joystick relâché : rien ne bouge
      J.saut = marche ? Math.abs(Math.sin(E.temps * 14)) * .07 : 0;
      if (E.coup) animeCollecte();
      else if (E.animal) { E.animal.rot = Math.sin(E.temps * .65) * .3; if (E.anneau) E.anneau.ech = 1 + Math.sin(E.temps * 4) * .08; var m = E.missions[E.i]; if (libre && m && Math.hypot(m.p[0] - J.x, m.p[1] - J.z) < K.PRES) collecte(); }
      if (aideFin && E.temps > aideFin) { aideFin = 0; if (E.missions[E.i] && E.missions[E.i].mode === "repere") radarVisible(false); }

      // caméra
      var r = X.recul(M, J, marche), k;
      k = 1 - Math.exp(-dt * (r.off < E.c3.off || r.h > E.c3.h ? 14 : 3.5));          // vite quand un mur gêne, doucement au retour
      E.c3.off += (r.off - E.c3.off) * k; E.c3.h += (r.h - E.c3.h) * k;
      k = 1 - Math.exp(-dt * 9); E.suivi[0] += (J.x - E.suivi[0]) * k; E.suivi[1] += (J.z - E.suivi[1]) * k;
      var cible = X.cameraCible(E.vue, J, E.c3);
      if (E.vue === "trois") { cible.pos[0] = E.suivi[0]; cible.cib[0] = E.suivi[0]; cible.pos[2] = E.suivi[1] + E.c3.off; cible.cib[2] = E.suivi[1] - 4; }
      if (E.trans) { E.trans.t += dt; var q = Math.min(1, E.trans.t / E.trans.d); q = q * q * (3 - 2 * q); cible = X.melange(E.trans.de, cible, q); if (q >= 1) E.trans = null; }
      E.cam = cible;

      // dernier recours : un point montre l’explorateur si un bâtiment le cache encore
      E.cache = E.vue === "trois" && E.joue && M.cache(E.cam.pos, J.x, J.z);
      if (E.cache) { var w = monde.clientWidth, h = monde.clientHeight, B = X.repereCam(E.cam), c = X.versCam(B, J.x, 2.1, J.z), ty = Math.tan(E.fov * Math.PI / 360); if (c[2] > .1) { ici.style.left = (w / 2 + c[0] / (c[2] * ty * w / h) * w / 2) + "px"; ici.style.top = (h / 2 - c[1] / (c[2] * ty) * h / 2) + "px"; } }
      ici.hidden = !E.cache;

      var t0 = Date.now();
      try { rendu.dessine(E); } catch (err) { if (!secours) rendCanvas(); else { arret = true; erreur("Ce jeu ne peut pas s’afficher sur cet appareil."); return; } }
      // appareil en difficulté : moins de détails, plutôt qu’un jeu saccadé
      lent += Date.now() - t0; images++;
      if (images >= 45) { if (lent / images > 34 && E.qualite < 3 && rendu.qualite) { E.qualite++; rendu.qualite(E.qualite); } lent = 0; images = 0; }
      if (E.temps - dernierRadar > .18) { radar(); dernierRadar = E.temps; }
      if (E.temps - derniereRue > .45) { $("ex-rue").textContent = M.voieNom(J.x, J.z) || carte.lieu || carte.titre; derniereRue = E.temps; }
    }
    function erreur(texte) { $("ex-erreur-texte").textContent = texte; montre("ex-erreur", true); }
    vue("trois", true);
    raf = window.requestAnimationFrame(image);

    return {
      E: E, M: M, vue: vue, pause: pause, debut: debut, relache: relache, taille: taille, dit: dit,
      ecoule: ecoule, position: function () { return [E.J.x, E.J.z]; }, secours: function () { return secours; },
      entre: function (x, z) { joyX = x; joyZ = z; }      // essais : simule le joystick
    };
  }

  // 47,3 s · 1 min 07,3 s : au dixième, comme le temps comparé pour les records
  function duree(ms) { var d = Math.floor(ms / 100), m = Math.floor(d / 600), r = d % 600, s = Math.floor(r / 10) + "," + (r % 10) + " s"; return m ? m + " min " + (r < 100 ? "0" : "") + s : s; }
  window.ZooExploJeu = { lance: lance, duree: duree };
})();
