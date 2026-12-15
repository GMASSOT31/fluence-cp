/* Zoo de Calcul — voix. Même solution que le Zoo de Lecture (listenSpeak dans zoo-connecte.html) : synthèse vocale du navigateur,
   gratuite, en français de France, un peu lente pour les enfants. Aucun service payant ni fichier audio.
   (Copie volontaire d'une quinzaine de lignes pour ne pas toucher à la page de lecture ; à mutualiser plus tard.) */
(function (root) {
  "use strict";
  /* En plein écran sur iPad iOS 12, Je place reste utilisable sans appeler
     la synthèse vocale native : la consigne et le retour sont déjà affichés.
     Les autres exercices et la consigne à la demande sur l'accueil gardent la voix. */
  function oldStandalonePlace() {
    var n = root.navigator, body = root.document && root.document.body;
    return !!(n && n.standalone && /iPad;[^)]*OS 12[_\.]/.test(n.userAgent || "") &&
      body && body.getAttribute("data-path") === "place" && body.classList.contains("listen-focus"));
  }
  function ok() { return !!(root.speechSynthesis && root.SpeechSynthesisUtterance); }
  function pickVoice() {
    var voices = root.speechSynthesis.getVoices ? root.speechSynthesis.getVoices() : [];
    var frs = voices.filter(function (v) { return /^fr/i.test(v.lang); });
    var frFR = frs.filter(function (v) { return /^fr[-_]FR/i.test(v.lang); });
    /* Voix de France d'abord (Thomas sur Mac et iPad, puis toute voix fr-FR) ; une voix canadienne seulement à défaut */
    return frFR.filter(function (v) { return /thomas|audrey|aurélie|marie|google/i.test(v.name); })[0] || frFR[0] || frs[0] || null;
  }
  /* Anciens iPad (Safari 12, constaté le 11/12/2026 dans « Je place » : écran figé) : couper la voix plusieurs fois de suite, ou parler
     juste après une coupure, bloque le navigateur. On ne coupe donc que si la voix parle vraiment, et on attend 90 ms avant de reparler
     (comme listenSpeak du Zoo de Lecture) ; seule la dernière demande est dite. */
  var seq = 0;
  function busy() { try { return !!(root.speechSynthesis.speaking || root.speechSynthesis.pending); } catch (e) { return false; } }
  /* Une seule coupure entre deux paroles (15/12/2026, « Je place » figé après une erreur) : juste après cancel(), Safari annonce encore
     « speaking » un instant ; le deuxième stop() de « Ligne suivante » (bouton puis nouvelle question) recoupait alors la voix
     deux fois de suite, ce que #509 a vu bloquer les anciens iPad. Après une coupure, on ne recoupe pas tant qu'aucune parole
     n'est repartie (1 s au plus, au cas où une autre voix parlerait vraiment). */
  var cutAt = 0;
  function cut() {
    var now = Date.now ? Date.now() : new Date().getTime();
    if (cutAt && now - cutAt < 1000) return;
    cutAt = now; root.speechSynthesis.cancel();
  }
  function say(u) { cutAt = 0; root.speechSynthesis.speak(u); }
  function stop() { seq++; try { if (!oldStandalonePlace() && ok() && busy()) cut(); } catch (e) {} }
  function speak(text, onend) {
    try {
      if (oldStandalonePlace() || !ok()) return false;
      var mine = ++seq, u = new root.SpeechSynthesisUtterance(text);
      u.lang = "fr-FR"; u.rate = 0.8; u.pitch = 1; u.volume = 1;
      var v = pickVoice(); if (v) u.voice = v;
      if (onend) { u.onend = onend; u.onerror = onend; }
      if (busy()) {
        cut();
        root.setTimeout(function () { if (mine !== seq) return; try { say(u); } catch (e) {} }, 90);
      } else say(u);
      return true;
    } catch (e) { return false; }
  }
  root.CalcVoice = { available: ok, speak: speak, stop: stop };
})(typeof window !== "undefined" ? window : this);
