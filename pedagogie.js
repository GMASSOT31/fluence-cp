/* Espace « Pédagogie » de l'espace enseignant (enseignants.html) : tableau de bord d'une classe.
   Fiche élève PDF : toile d’araignée des 7 compétences (bouton « 📄 Fiche » de chaque ligne, « 📄 Fiches de suivi » pour la classe).
   Écran « Ma classe » : 1. À faire aujourd’hui (lectures à écouter, élèves bloqués, exercices donnés, confusions, absents)
   2. Mes élèves : une ligne par élève (filtres, 🌍, 🎯 Donner un exercice, 📄 Fiche), « Détails » ouvre ses cartes sous la ligne (studentDetail d’enseignants.html)
   3. La classe en chiffres (7 derniers jours). Tous les chiffres d’un élève viennent d’analyse().
   Données : student_progress.progress (résultats, écoute, dictée, stats = mesures du Zoo, voir zoo-connecte.html statsClean).
   Le grand script de enseignants.html est fermé (fonction) : il donne ce qu’il faut par window.ZooPedaCtx() (client, utilisateur, rôle, élèves, classes, sons, voy2Fix, pl, showTab, printLoginCards, queueSave). */
(function () {
  "use strict";
  var LATE = 3, AHEAD = 3, INACTIVE_DAYS = 7, DAY = 864e5;
  var state = { classId: null, filter: "all", rows: [], open: {}, folded: {}, seq: 0, flash: null, focus: null, content: null }, C = {};
  function $(id) { return document.getElementById(id); }
  window.pedaAllo = window.pedaAllo || [];
  /* lectures enregistrées validées ou à refaire depuis la fiche (24/11/2026, demandé par Gabriel) : settings.recDec = { idLecture: {sid, ok, c?, ts} },
     appliquées par le Zoo de l'élève à sa prochaine connexion (zoo-connecte.html applyRecDecisions), puis retirées ici quand la lecture n'est plus en attente */
  window.pedaRecDec = window.pedaRecDec || {};   /* élèves allophones (réglage enseignant « allo ») */

  function mk(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function webIcon() {
    var ns = "http://www.w3.org/2000/svg", icon = document.createElementNS(ns, "svg");
    icon.setAttribute("class", "pb-web-icon");
    icon.setAttribute("viewBox", "0 0 24 24");
    icon.setAttribute("aria-hidden", "true");
    icon.setAttribute("focusable", "false");
    var web = document.createElementNS(ns, "path");
    web.setAttribute("d", "M12 2 19 5 22 12 19 19 12 22 5 19 2 12 5 5Z M12 7 15.5 8.5 17 12 15.5 15.5 12 17 8.5 15.5 7 12 8.5 8.5Z M12 2V22 M2 12H22 M5 5 19 19 M5 19 19 5");
    icon.appendChild(web);
    return icon;
  }
  function plur(n, a, b) { return n + " " + (C.pl ? C.pl(n, a, b) : (n > 1 ? b : a)); }
  /* sons du parcours : sans h ni sz, ni les phonèmes retirés par l’enseignant (comme le Zoo de l’élève) */
  function soundsOrder() { return (C.cfgSounds || []).filter(function (x) { return x && x.id && x.id !== "h" && x.id !== "sz" && !x.retired; }); }
  var NAME_FIX = { voy: "voyelles", voy2: "é et è" };
  function soundName(id) { var x = (C.cfgSounds || []).find(function (z) { return z && z.id === id; }); return x ? (x.label || x.id) : (NAME_FIX[id] || id); }
  function thrOf() { return { s: Number($("thrS").value) || 25, m: Number($("thrM").value) || 20, t: Number($("thrT").value) || 15 }; }
  function dayKey(ts) { var d = new Date(ts); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function median(a) { if (!a.length) return 0; var s = a.slice().sort(function (x, y) { return x - y; }), m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
  /* « b|d » et « d|b » sont la même confusion */
  function pairKey(k) { var p = String(k).split("|"); if (p.length !== 2 || p[0] === "∅" || p[1] === "∅" || retiredPair(p)) return null; return p.slice().sort().join(" / "); }
  /* Une confusion dont une écriture n’appartient qu’à des sons retirés de la progression (ex. « é et è ») n’est ni signalée ni proposée */
  function retiredGraph(g) {
    var ids = {}, sounds = [], items = exo().LISTEN_ITEMS || [];
    if (!(C.cfgSounds || []).length) return false;
    (C.cfgSounds || []).forEach(function (x) { if (x && x.id && !x.retired) ids[x.id] = true; });
    items.forEach(function (it) { if (String(it[1]).split(",").indexOf(g) >= 0 && sounds.indexOf(it[0]) < 0) sounds.push(it[0]); });
    return sounds.length > 0 && !sounds.some(function (id) { return ids[id]; });
  }
  function retiredPair(p) { return retiredGraph(p[0]) || retiredGraph(p[1]); }

  /* Boucle d’activités d’un élève : réglages de l’enseignant connecté pour ses propres classes ;
     pour la classe d’un collègue (admin), la dernière boucle vue par le Zoo de l’élève */
  function pathOf(s, p) {
    var X = exo(), def = X.PATH_ACTS || ["phono", "listen", "write", "read", "compr"];
    if (!X.pathFor) return def;
    var cls = (C.allClasses || []).filter(function (c) { return c.id === s.class_id; })[0];
    if (cls && C.currentUser && cls.teacher_id !== C.currentUser.id) return (p && p.pathPlan && X.pathClean(p.pathPlan)) || def;
    return X.pathFor(window.pedaPaths, s.id, s.class_id);
  }
  /* Tout ce que le tableau sait d'un élève */
  function analyse(s, row) {
    var p = C.voy2Fix((row && row.progress) || {}, thrOf().s), thr = thrOf(), order = soundsOrder();
    var res = Array.isArray(p.results) ? p.results.filter(function (r) { return r && r.sound; }) : [];
    var cert = {}, readOn = {};
    res.forEach(function (r) {
      if (r.void || r.short || Number(r.fraud) > 0 || !thr[r.k]) return;
      readOn[r.sound] = (readOn[r.sound] || 0) + 1;
      if (r.src !== "train" && (r.src === "adj" || (Number(r.mclm) || 0) >= thr[r.k])) cert[r.sound] = true;
    });
    var completed = p.readOnce || {};
    /* Son validé (02/12/2026, demandé par Gabriel ; avant : seulement une lecture certifiée par l’enseignant) :
       les activités du parcours proposées pour ce son sont faites (J’entends, J’écoute, J’écris, Je lis, Je comprends),
       avec les mêmes équivalences que la mission de l’élève (missionBase de zoo-connecte.html). */
    var X = exo(), ids = order.map(function (x) { return x.id; }), ir = ids.indexOf("r"), lp = Number(C.listenPasses) || 2, dp = Number(C.dicteePasses) || 1;
    var comprCat = C.comprOverride || state.comprCatalog || {}, skipL = X.LISTEN_SKIP || {};
    function hit(o, id, need) { o = o && typeof o === "object" ? o : {}; return !!(o.done && o.done[id]) || (Number(o.passes && o.passes[id]) || 0) >= need; }
    function passed(id, k) {
      return !!completed[id + ":" + k] || res.some(function (r) {
        return r.sound === id && r.k === k && !r.void && !r.short && !(Number(r.fraud) > 0) && (r.src === "adj" || (Number(r.mclm) || 0) >= thr[k]);
      });
    }
    /* Parcours « boucle par son » (07/12/2026) : seules les activités allumées pour l’élève comptent, dans l’ordre choisi ;
       une activité rallumée ne compte qu’à partir du son noté par le Zoo de l’élève (progress.pathPlan.from). */
    var loop = pathOf(s, p), plan = p.pathPlan && typeof p.pathPlan === "object" ? p.pathPlan : null;
    var allIds = (C.cfgSounds || []).filter(function (x) { return x && x.id && !x.retired; }).map(function (x) { return x.id; });
    var classOwn = !C.currentUser || !(C.allClasses || []).some(function (c) { return c.id === s.class_id && c.teacher_id !== C.currentUser.id; });
    var moduleSteps = classOwn && X.pathBySoundFor ? X.pathBySoundFor(window.pedaPaths, s.id, s.class_id) : classOwn && X.defaultPathBySound ? X.defaultPathBySound(window.pedaPaths, s.id, s.class_id) : {};   /* module de la classe, puis boucle propre à l’élève pour un son (parcours visuel d’une étape) */
    function need(id, act) { return moduleSteps[id] ? moduleSteps[id].indexOf(act) >= 0 : X.pathNeeds ? X.pathNeeds(loop, plan, allIds, id, act) : true; }
    var phFirst = loop.indexOf("listen") < 0 || loop.indexOf("phono") < loop.indexOf("listen"), CODE = { phono: "P", listen: "L", write: "W", read: "R", compr: "C", vocab: "V", decomp: "D", infer: "I", debut: "B", fin: "F", resous: "X1", compare: "X2", place: "X3", ductus: "U", homo: "H" };
    /* « Je trace la lettre » dans la boucle : fait quand les lettres du son sont tracées (progress.ductus.loop) ; pas proposé pour un son sans lettre à tracer (ZooDuctus.forSound) */
    var duz = window.ZooDuctus, duLoop = p.ductus && p.ductus.loop && typeof p.ductus.loop === "object" ? p.ductus.loop : {};
    /* « J’infère » dans la boucle : trois histoires à chaque son (progress.infer.loop[son]), tant qu’il reste des histoires à écouter */
    /* homophones dans la boucle : une série par son (progress.homo.loop) ; l’étape n’est attendue que si le Zoo a une série à proposer.
       Parcours fait des seuls homophones : aucun son n’est jamais « validé » (le suivi est dans le bloc dédié de la fiche). */
    var hmz = window.ZooHomo, hmp = hmz ? hmz.progressClean(p.homo) : { loop: {} }, hmSolo = loop.length === 1 && loop[0] === "homo";
    var hmLeft = !!hmz && (hmSolo || !!hmz.pick(hmp, hmz.scope(window.pedaHomo, s.class_id, s.id), Date.now()));
    var ifz = window.ZooInfer, ifp = ifz ? ifz.progressClean(p.infer) : { res: {}, loop: {} }, ifLeft = !!ifz && ifz.next(ifp.res, 1).length > 0;
    /* « J’entends le début / la fin » dans la boucle : une série par son (progress.xact[act].loop[son]), tant qu’il reste un niveau à réussir */
    var XM = ["resous", "compare", "place"], xap = X.xaProgClean ? X.xaProgClean(p.xact) : { debut: { loop: {} }, fin: { loop: {} }, resous: { loop: {} }, compare: { loop: {} }, place: { loop: {} } }, xaLeft = function (a) { return !!X.xaLevel && X.xaLevel(a, xap, window.pedaXact) >= 0; };
    /* « Je décompose » dans la boucle : fait quand les deux mots du son sont écrits (progress.decomp.done) ; pas proposé pour un son sans mot transparent */
    var dcDone = p.decomp && p.decomp.done && typeof p.decomp.done === "object" ? p.decomp.done : {};
    /* « Mes mots » dans la boucle : un imagier de la progression du vocabulaire par son (progress.loopx.vocab), tant qu’il en reste à faire */
    var lxv = p.loopx && p.loopx.vocab && typeof p.loopx.vocab === "object" ? p.loopx.vocab : {}, vDone = p.remed && p.remed.vocabCompleted && typeof p.remed.vocabCompleted === "object" ? p.remed.vocabCompleted : {};
    var vLeft = (loop.indexOf("vocab") >= 0 || Object.keys(moduleSteps).some(function (id) { return moduleSteps[id].indexOf("vocab") >= 0; })) && window.ZooVocabulary && X.vocabOrderOf ? X.vocabOrderOf(window.ZooVocabulary.catalog.map(function (b) { return b.id; }), window.pedaVocabOrder, window.pedaVocabSkip).some(function (id) { return !vDone[id]; }) : false;
    var valid = {}, readDone = {}, next = null, grid = {};
    /* Étape de départ confirmée après un diagnostic (settings.start, diagnostic-lecture.js) : les sons d’avant ne sont plus proposés.
       Ils ne sont PAS comptés comme validés : « placed » = non évalué, ni fait ni raté. */
    var stRec = window.ZooDiag && window.pedaStart ? window.pedaStart[s.id] : null;
    /* départ trouvé par le test proposé seul (modes Simple et Expert, progress.place.lire) : même effet, tant que l’enseignant n’a pas confirmé un autre départ */
    if (window.ZooDiag && !stRec && p.place && p.place.lire && p.place.lire.res && typeof p.place.lire.res.id === "string") stRec = { son: p.place.lire.res.id, auto: true };
    var stSon = stRec && ids.indexOf(stRec.son) > 0 ? stRec.son : null, placed = {};
    /* Une activité allumée que le Zoo de l’élève n’a pas encore vue (il ne s’est pas reconnecté) : comme le fera le Zoo (applyPath),
       elle ne compte qu’à partir de son son en cours → premier passage avec l’ancienne boucle, puis le vrai passage. */
    var seen = plan && X.pathClean && X.pathClean(plan) ? X.pathClean(plan) : (X.PATH_ACTS || loop);
    if (X.pathPlanNext && loop.some(function (a) { return seen.indexOf(a) < 0; })) {
      var target = loop; loop = seen; phFirst = loop.indexOf("listen") < 0 || loop.indexOf("phono") < loop.indexOf("listen");
      order.forEach(walk);
      plan = X.pathPlanNext(plan, target, next ? next.id : null);
      loop = target; phFirst = loop.indexOf("listen") < 0 || loop.indexOf("phono") < loop.indexOf("listen");
      valid = {}; readDone = {}; next = null; grid = {}; placed = {};
    }
    order.forEach(walk);
    function walk(x, i) {
      var id = x.id, c = !!cert[id], inL = !skipL[id], heard = hit(p.listen, id, lp + (ir >= 0 && i >= ir ? 1 : 0));
      var hasL = inL && need(id, "listen"), hasW = inL && need(id, "write");
      var L = !hasL || c || heard, W = !hasW || c || hit(p.dictee, id, dp);
      var hasP = !!(inL && need(id, "phono") && X.phonoOffered && X.phonoOffered(id, order));
      var soundLoop = moduleSteps[id] || loop, soundPhFirst = soundLoop.indexOf("listen") < 0 || soundLoop.indexOf("phono") < soundLoop.indexOf("listen");
      var P = !hasP || hit(p.phono, id, 1) || (soundPhFirst && (c || heard));
      var kinds = ["s", "m", "t"].filter(function (k) { return C.hasReading(id, k); });
      var single = kinds.some(function (k) { return completed[id + ":" + k]; });
      var read = kinds.every(function (k) { return passed(id, k); }), hasR = kinds.length > 0 && need(id, "read"), R = !hasR || read;
      if (kinds.length && read) readDone[id] = true;
      var hasC = !!(kinds.length && need(id, "compr") && X.comprHas && X.comprHas(id, ids, comprCat));
      var Cd = !hasC || (!single && c) || hit(p.compr, id, 1);
      /* grille de la fiche : pour chaque activité du son, true = fait, false = à faire, null = pas proposée pour ce son */
      var Vd = !!lxv[id], hasV = need(id, "vocab") && (Vd || vLeft), V = !hasV || Vd;
      var hasD = !!(need(id, "decomp") && X.decompFor && X.decompFor(id, allIds, window.pedaDecomp).length), D = !hasD || !!dcDone[id];
      var Ido = !!ifp.loop[id], hasI = need(id, "infer") && (Ido || ifLeft), I = !hasI || Ido;
      var Bdo = !!xap.debut.loop[id], hasB = need(id, "debut") && (Bdo || xaLeft("debut")), B = !hasB || Bdo;
      var Fdo = !!xap.fin.loop[id], hasF = need(id, "fin") && (Fdo || xaLeft("fin")), F = !hasF || Fdo;
      grid[id] = [hasP ? P : null, hasL ? L : null, hasW ? W : null, hasR ? R : null, hasC ? Cd : null, hasV ? V : null, hasD ? D : null, hasI ? I : null, hasB ? B : null, hasF ? F : null];
      var mOK = {}, mAll = true; XM.forEach(function (a) { var dn = !!(xap[a] || { loop: {} }).loop[id], has = need(id, a) && (dn || xaLeft(a)); mOK[a] = !has || dn; grid[id].push(has ? dn : null); if (!mOK[a]) mAll = false; });
      var hasU = !!(need(id, "ductus") && duz && duz.forSound(id, window.pedaDuctus).length), U = !hasU || !!duLoop[id];
      grid[id].push(hasU ? U : null);
      var Hdo = !!hmp.loop[id], hasH = need(id, "homo") && (Hdo || hmLeft), Hh = !hasH || Hdo;
      grid[id].push(hasH ? Hdo : null);
      if (L && W && P && R && Cd && V && D && I && B && F && mAll && U && Hh) valid[id] = true;
      else if (stSon && window.ZooDiag.before(ids, stSon, id)) placed[id] = true;
      /* prochaine étape de l'élève (carte de Ma classe) : première activité qui manque au premier son non validé, dans l'ordre de sa boucle */
      else if (!next) { var miss = { phono: !P, listen: !L, write: !W, read: !R, compr: !Cd, vocab: !V, decomp: !D, infer: !I, debut: !B, fin: !F, resous: !mOK.resous, compare: !mOK.compare, place: !mOK.place, ductus: !U, homo: !Hh }; next = { id: id, act: CODE[soundLoop.filter(function (a) { return miss[a]; })[0]] || "C" }; }
    }
    var nValid = ids.filter(function (id) { return valid[id]; }).length, nRead = Object.keys(readDone).length;
    var curIdx = order.findIndex(function (x) {
      if (cert[x.id] || placed[x.id]) return false;
      var kinds = ["s", "m", "t"].filter(function (k) { return C.hasReading(x.id, k); });
      return !kinds.length || kinds.some(function (k) {
        return !completed[x.id + ":" + k] && !res.some(function (r) {
          return r.sound === x.id && r.k === k && r.src === "train" && !r.short && !r.void && !r.fraud && r.mclm >= thr[k];
        });
      });
    }), cur = curIdx >= 0 ? order[curIdx] : null;
    /* sans « Je lis » dans sa boucle, le son en cours est celui de sa prochaine étape */
    if (loop.indexOf("read") < 0) cur = next ? order.filter(function (x) { return x.id === next.id; })[0] || null : null;
    var st = p.stats && typeof p.stats === "object" ? p.stats : {}, days = st.days && typeof st.days === "object" ? st.days : {}, snd = st.snd && typeof st.snd === "object" ? st.snd : {};
    var now = Date.now(), week = [], secs = 0, exercises = 0, successes = 0, series = [0, 0, 0, 0];
    for (var i = 0; i < 7; i++) week.push(dayKey(now - i * DAY));
    week.forEach(function (k) { var d = days[k]; if (Array.isArray(d)) { secs += Number(d[0]) || 0; exercises += Number(d[6]) || 0; successes += Number(d[5]) || 0; for (var j = 1; j <= 4; j++) series[j - 1] += Number(d[j]) || 0; } });
    /* dernière activité : jours mesurés, lectures, parties, dernière sauvegarde */
    var saved = Date.parse((row && row.updated_at) || "") || 0, ts = [saved];
    /* présence : la tablette envoie depuis combien de temps l’élève est actif (liveAge, ms) → moment côté serveur */
    var liveAt = saved && typeof p.liveAge === "number" && p.liveAge >= 0 ? saved - p.liveAge : 0;
    res.forEach(function (r) { ts.push(Number(r.ts) || 0); });
    Object.keys(days).forEach(function (k) { var d = days[k]; if (Array.isArray(d) && d.some(function (v) { return Number(v) > 0; })) ts.push(Date.parse(k + "T12:00:00") || 0); });
    var last = Math.max.apply(null, ts.filter(function (x) { return x > 1e11; }).concat([0]));
    var idle = last ? Math.floor((now - last) / DAY) : null;
    /* son en cours : taux d’erreur à « J’entends », à l’écoute et en dictée, lectures sans réussite */
    var err = null, answers = 0, readTries = 0;
    if (cur) {
      var c = snd[cur.id] || {}, ok = 0, ko = 0;
      ["l", "w", "p", "c"].forEach(function (a) { if (Array.isArray(c[a])) { ok += Number(c[a][0]) || 0; ko += Number(c[a][1]) || 0; } });
      answers = ok + ko; err = answers ? Math.round(ko * 100 / answers) : null;
      readTries = readOn[cur.id] || 0;
    }
    /* lectures enregistrées pour la médaille, en attente d'écoute (jalon 4) : le son en cours n'est pas « bloqué » s'il attend l'écoute */
    var pending = pendingRecs(p).filter(function (x) { return !window.pedaRecDec[x.id]; });
    var recs = pending.filter(function (x) { return !x.single; });
    var fluChecks = pending.filter(function (x) { return x.single; });
    /* cadeaux de la boutique achetés par l'élève, pas encore remis (bons `progress.vouchers`, remis = `given_vouchers` en attente de l'élève) */
    var given = Array.isArray(row && row.given_vouchers) ? row.given_vouchers.map(String) : [];
    var gifts = (Array.isArray(p.vouchers) ? p.vouchers : []).filter(function (v) { return v && v.id != null && !v.done && given.indexOf(String(v.id)) < 0 && (!v.sid || v.sid === s.id); });
    var legacyFlu = null;
    if (!pending.length && trackOf(s.id) !== "gs") {
      var readings = res.filter(function (r) { return !r.void && !r.short && !r.fraud && r.src !== "adj"; });
      var lastMeasure = readings.reduce(function (last, r) {
        return r.src === "train" ? last : Math.max(last, Number(r.reviewedAt || r.ts) || 0);
      }, 0);
      var training = readings.filter(function (r) {
        return r.src === "train" && thr[r.k] && Number(r.ts) > lastMeasure && !(p.readOnce || {})[r.sound + ":" + r.k];
      });
      if (training.length >= 3) legacyFlu = training.reduce(function (last, r) { return Number(r.ts) >= Number(last.ts) ? r : last; });
    }
    var curSent = !!cur && recs.some(function (x) { return x.sound === cur.id; });
    var blocked = !!cur && !curSent && ((answers >= 6 && err >= 40) || readTries >= 3);
    /* son en cours réussi en entraînement (⭐) mais pas encore envoyé : l’élève peut s’enregistrer pour la médaille */
    var canRec = !!cur && !curSent && res.some(function (r) { return r.sound === cur.id && r.src === "train" && !r.void && !r.short && !(Number(r.fraud) > 0) && !(p.readOnce || {})[r.sound + ":" + r.k] && thr[r.k] && (Number(r.mclm) || 0) >= thr[r.k]; });
    var flu = res.filter(function (r) { return !r.void && !r.short && !(Number(r.fraud) > 0) && r.src !== "adj" && r.src !== "train" && Number(r.mclm) > 0; })
      .sort(function (a, b) { return (Number(b.ts) || 0) - (Number(a.ts) || 0); })[0] || null;
    /* « À poursuivre » (progressions.js) : tous les sons faits, J’infère est dans sa boucle et il reste des histoires : le Zoo continue cette progression */
    var suite = null;
    if (!next && ifz && ifz.card && window.ZooProg && (loop.indexOf("infer") >= 0 || Object.keys(moduleSteps).some(function (k) { return moduleSteps[k].indexOf("infer") >= 0; }))) {
      var sq = window.ZooProg.suite(["infer"], { infer: ifz.card(p.infer) }, null)[0];
      if (sq) suite = { act: sq.act, card: sq.card };
    }
    return { s: s, row: row || null, loop: loop, loopBy: moduleSteps, suite: suite, next: next, grid: grid, liveAct: typeof p.liveAct === "string" ? p.liveAct : null, lectAt: liveAt, saved: saved, liveAt: liveAt, canRec: canRec, p: p, certified: cert, valid: valid, placed: placed, start: stSon, nValid: nValid, nRead: nRead, total: order.length, cur: cur, err: err, answers: answers, readTries: readTries, blocked: blocked,
      fluChecks: fluChecks, legacyFlu: legacyFlu, gifts: gifts, recs: recs.length, recTabs: recs.map(function (x) { return Number(x.tab) || 0; }).filter(function (n, i, a) { return n && a.indexOf(n) === i; }).sort(function (a, b) { return a - b; }), curSent: curSent, secs: secs, exercises: exercises, successes: successes, series: series, idle: idle, flu: flu, conf: st.conf && typeof st.conf === "object" ? st.conf : {}, measured: Object.keys(days).length > 0,
      allo: window.pedaAllo.indexOf(s.id) >= 0, asgs: assignmentsOf(s.id), asg: currentAssignment(s.id, p.remed), remed: p.remed && typeof p.remed === "object" ? p.remed : null };
  }
  /* Élève du milieu : parmi les élèves de CP seulement. Un élève de GS n’apprend pas les sons du CP : jamais « en retard » ni « en avance » sur eux ;
     sa couleur vient de son parcours des lettres (même règle que classify de calcul/enseignant.js). */
  function classify(rows) {
    var med = median(rows.filter(function (r) { return trackOf(r.s.id) !== "gs"; }).map(function (r) { return r.nValid; }));
    rows.forEach(function (r) {
      if (trackOf(r.s.id) === "gs") {
        var g = null; try { g = gsSum(r); } catch (e) {}
        var gst = g ? g.sm.status : "";
        r.late = r.ahead = false; r.inactive = r.idle === null || r.idle >= INACTIVE_DAYS; r.gsHelp = gst === "difficulte";
        r.color = r.inactive ? "idle" : (r.gsHelp || r.blocked ? "red" : (gst === "maitrise" ? "green" : "yellow"));
        return;
      }
      r.late = med - r.nValid >= LATE; r.ahead = r.nValid - med >= AHEAD;
      r.inactive = r.idle === null || r.idle >= INACTIVE_DAYS;
      r.color = r.inactive ? "idle" : (r.late || r.blocked ? "red" : (r.ahead ? "green" : "yellow"));
    });
    return med;
  }

  /* 🎁 à côté du prénom (fiche de l'élève, Lecture et Calcul), à la place de l'ancien crayon : « Offrir une récompense »
     = la fenêtre de cadeau existante (giftStudent d'enseignants.html : pièces ou parties). Mêmes droits : ses élèves ; l'admin pour tous (action d'administration). */
  function giftBtn(st, own, done) {
    if (window.ZooPedaCtx) C = window.ZooPedaCtx();
    if (!C.giftStudent || !(own || C.currentRole === "admin")) return document.createTextNode("");
    var b = mk("button", "pb-rename pb-gift", "🎁"); b.type = "button"; b.title = "Offrir une récompense"; b.setAttribute("aria-label", "Offrir une récompense à " + st.nickname);
    if (!own) { b.setAttribute("data-admin-action", ""); b.title = "Offrir une récompense (réservé à l’administration)"; }
    b.onclick = function () { C.giftStudent(st, done); };
    return b;
  }
  function myClasses() {
    var own = (C.allClasses || []).filter(function (c) { return !c.ghosted_at && c.teacher_id === C.currentUser.id; });
    if (C.currentRole === "admin") own = own.concat((C.allClasses || []).filter(function (c) { return !c.ghosted_at && c.teacher_id !== C.currentUser.id; }));
    return own;
  }

  /* « En ligne » (01/12/2026, demandé par Gabriel ; fiabilisé le 02/12/2026) : tant que l’élève touche l’écran ou lit
     (chronomètre de lecture en marche), la tablette sauvegarde toutes les minutes avec `liveAge` = temps écoulé depuis
     son dernier signe d’activité (zoo-connecte.html). Une sauvegarde sans activité (page oubliée ouverte, réglages
     relus…) a un `liveAge` ancien : elle n’allume plus la pastille. Heure du serveur moins liveAge → pas d’écart d’horloge.
     Toutes les minutes, si Ma classe est affichée, seules ces deux valeurs sont relues et la liste repeinte. */
  var ONLINE_MS = 3 * 60000, LIVE = { rows: null, ids: [] };
  function online(r) { return !!r.liveAt && Date.now() - r.liveAt < ONLINE_MS; }
  /* Présence commune Lecture / Calcul / jeux (03/12/2026) : student_sessions.seen_at, envoyé par les deux Zoo
     au plus une fois par minute tant que l’élève touche l’écran ou lit (RPC student_here / teacher_students_seen). */
  function seenRead(ids) {
    var cl = C.client || (window.ZooPedaCtx && window.ZooPedaCtx().client);
    if (!cl || !ids.length) return Promise.resolve({});
    return Promise.resolve(cl.rpc("teacher_students_seen", { p_students: ids })).then(function (q) {
      var m = {}; ((q && q.data) || []).forEach(function (x) { m[x.student_id] = Date.parse(x.seen_at || "") || 0; }); return m;
    }, function () { return {}; });
  }
  function liveChip(r, short) {
    var c = mk("span", "pb-live", short ? "📱" : "📱 sur le Zoo"); c.title = r.s.nickname + " utilise le Zoo en ce moment"; c.setAttribute("aria-label", "sur le Zoo en ce moment"); return c;
  }
  setInterval(function () {
    var box = document.getElementById("pedaBoard");
    if (document.hidden || !box || !box.offsetParent || !LIVE.rows || !LIVE.ids.length || !C.client) return;
    Promise.all([Promise.resolve(C.client.from("student_progress").select("student_id,updated_at,liveAge:progress->liveAge,liveAct:progress->liveAct,sess:progress->sess,sessPrev:progress->sessPrev").in("student_id", LIVE.ids)), seenRead(LIVE.ids)]).then(function (both) {
      var q = both[0], seen = both[1];
      if (!q || q.error || !LIVE.rows) return;
      var map = {}, acts = {}, changed = false;
      (q.data || []).forEach(function (x) {
        var t = Date.parse(x.updated_at || "") || 0, age = x.liveAge != null ? Number(x.liveAge) : (x.progress && x.progress.liveAge);
        map[x.student_id] = t && typeof age === "number" && age >= 0 ? t - age : 0;
        acts[x.student_id] = [map[x.student_id], x.liveAct != null ? x.liveAct : (x.progress && x.progress.liveAct), x.sess, x.sessPrev];
      });
      Object.keys(seen).forEach(function (id) { if (seen[id] > (map[id] || 0)) map[id] = seen[id]; });
      LIVE.rows.forEach(function (r) {
        if (map[r.s.id] > (r.liveAt || 0)) r.liveAt = map[r.s.id];
        var la = acts[r.s.id];
        if (la && la[0]) { if (la[0] !== r.lectAt || (typeof la[1] === "string" && la[1] !== r.liveAct)) changed = changed || online(r); r.lectAt = la[0]; if (typeof la[1] === "string") r.liveAct = la[1]; }
        if (la && r.p) { if (la[2] !== undefined) r.p.sess = la[2]; if (la[3] !== undefined) r.p.sessPrev = la[3]; }
        if (online(r) !== !!r.liveShown) changed = true;   /* arrivé ou parti depuis le dernier affichage */
        if (r.sessShown != null && sessText(sessInfo(r)) !== r.sessShown) changed = true;   /* session commencée ou terminée */
      });
      if (changed && state.paint && !state.focus) state.paint();
    }, function () {});
  }, 60000);
  function hhmm(d) { return d.getHours() + " h " + ("0" + d.getMinutes()).slice(-2); }
  /* Dernière session (19/12/2026, session-eleve.js) : progress.sess = {s début, l dernière interaction, e fermée} et progress.sessPrev
     = la session terminée d’avant. Rien n’est inventé : sans relevé, « session non mesurée » (élève déjà venu) ou « jamais connecté ».
     Une session ni fermée ni touchée depuis 5 minutes est terminée (fermée sans dernière sauvegarde : fin = dernière interaction). */
  var SESS_IDLE = 5 * 60000;
  function sessOk(x) { return x && typeof x === "object" && Number(x.s) > 0 && Number(x.l) >= Number(x.s) ? x : null; }
  function sessInfo(r, now) {
    now = now || Date.now();
    var p = r.p || {}, cur = sessOk(p.sess), prev = sessOk(p.sessPrev);
    var running = cur && !cur.e && now - Number(cur.l) < SESS_IDLE;
    if (running || online(r)) return { kind: "live", s: running ? Number(cur.s) : 0 };
    var last = cur || prev;
    if (last) return { kind: "done", s: Number(last.s), d: Number(last.l) - Number(last.s) };
    return { kind: r.saved || r.liveAt ? "none" : "never" };
  }
  function durText(ms) {
    var m = Math.round(ms / 60000);
    if (ms < 60000) return "moins d’1 min";
    return m < 60 ? m + " min" : Math.floor(m / 60) + " h " + ("0" + (m % 60)).slice(-2);
  }
  function sessText(i, now) {
    now = new Date(now || Date.now());
    if (i.kind === "live") return "🟢 En cours" + (i.s ? " depuis " + hhmm(new Date(i.s)) : "");
    if (i.kind === "done") {
      var d = new Date(i.s), day = d.toDateString() === now.toDateString() ? "aujourd’hui" : ("0" + d.getDate()).slice(-2) + "/" + ("0" + (d.getMonth() + 1)).slice(-2);
      return "🕒 " + day + " · " + hhmm(d) + " · " + durText(i.d);
    }
    return i.kind === "none" ? "Session non mesurée" : "Jamais connecté";
  }
  function sessLine(r) {
    var i = sessInfo(r), e = mk("span", "pb-ksess s-" + i.kind, r.sessShown = sessText(i));
    e.title = i.kind === "done" ? "Dernière session terminée : début et durée" : i.kind === "none" ? "Aucune session mesurée (relevé en place depuis le 19/12/2026)" : "";
    return e;
  }
  /* ⏱️ Durée de session (19/12/2026) : minutes par élève, vide = illimitée ; settings.sessionMax du compte enseignant (lu par
     session-eleve.js à l’ouverture du Zoo). Aucune limite par jour. La fermeture après 5 minutes sans toucher reste toujours active. */
  function sessMaxOf(id) { var m = Number((window.pedaSessMax || {})[id]); return m >= 5 && m <= 240 ? Math.round(m) : 0; }
  function sessPanel(cls, studs) {
    var box = mk("section", "pb-sessbox"); box.setAttribute("aria-label", "Durée de session");
    box.append(mk("h3", null, "⏱️ Durée de session"), mk("p", "muted", "En minutes (5 à 240). Vide = illimitée. Pas de limite par jour. Le Zoo se ferme toujours après 5 minutes sans toucher l’écran."));
    var msg = mk("p", "pb-sessmsg"); msg.setAttribute("role", "status");
    var save = function (t) {
      msg.textContent = "Enregistrement…";
      if (C.saveWait) C.saveWait("pedaSave").then(function (r) { msg.textContent = r && r.ok === false ? "⚠️ " + (r.msg || "Non enregistré : réessayez.") : "✓ " + t; });
      else { if (C.queueSave) C.queueSave("pedaSave"); msg.textContent = "✓ " + t; }
    };
    var clean = function (v) { var m = Math.round(Number(v)); return v === "" || !(m > 0) ? 0 : Math.max(5, Math.min(240, m)); };
    var set = function (id, m) { window.pedaSessMax = window.pedaSessMax || {}; if (m) window.pedaSessMax[id] = m; else delete window.pedaSessMax[id]; };
    var field = function (label, val, id) {
      var l = mk("label", "pb-sessrow"), inp = mk("input"); inp.type = "number"; inp.min = "5"; inp.max = "240"; inp.step = "5"; inp.inputMode = "numeric";
      inp.placeholder = "illimitée"; inp.value = val ? String(val) : ""; if (id) inp.setAttribute("data-sid", id);
      l.append(mk("span", "pb-sessname", label), inp, mk("span", "muted", "min")); return { l: l, inp: inp };
    };
    var all = field("Toute la classe", 0), apply = mk("button", "secondary", "Appliquer à tous"); apply.type = "button";
    all.l.classList.add("pb-sessall"); all.l.append(apply); box.append(all.l);
    var list = mk("div", "pb-sesslist"), inputs = [];
    studs.slice().sort(function (a, b) { return String(a.nickname).localeCompare(b.nickname); }).forEach(function (st) {
      var f = field(st.nickname, sessMaxOf(st.id), st.id); inputs.push(f.inp);
      f.inp.onchange = function () { var m = clean(f.inp.value); f.inp.value = m ? String(m) : ""; set(st.id, m); save(st.nickname + " : " + (m ? m + " min" : "illimitée") + "."); };
      list.append(f.l);
    });
    apply.onclick = function () {
      var m = clean(all.inp.value); all.inp.value = m ? String(m) : "";
      studs.forEach(function (st) { set(st.id, m); }); inputs.forEach(function (i) { i.value = m ? String(m) : ""; });
      save("Toute la classe : " + (m ? m + " min" : "illimitée") + ".");
    };
    box.append(list, msg, mk("p", "muted", "Prise en compte à la prochaine ouverture du Zoo par l’élève."));
    return box;
  }
  /* Retour sur la page (autre onglet, tablette remise en marche…) : « Ma classe » visible et chargée il y a plus d'une minute → on recharge */
  document.addEventListener("visibilitychange", function () {
    var box = document.getElementById("pedaBoard");
    if (document.visibilityState !== "visible" || !box || !box.offsetParent || !state.loadedAt || Date.now() - state.loadedAt < 60000) return;
    render().catch(function () {});
  });
  async function render() {
    if (window.ZooPedaCtx) C = window.ZooPedaCtx();
    var box = $("pedaBoard");
    if (!box || !C.currentUser) return;
    var classes = myClasses();
    if (C.refreshVocabularyCatalog) await C.refreshVocabularyCatalog().catch(function () {});
    box.replaceChildren();
    box.classList.remove("pb-scope");
    if (!classes.length) {
      var empty = mk("div", "pb-empty");
      empty.append(mk("p", null, "Vos élèves apparaîtront ici dès que vous aurez créé votre classe et inscrit vos élèves."));
      var go = mk("button", "primary", "📚 Créer ma classe et mes élèves"); go.type = "button";
      go.onclick = function () { if (C.openClassForm) C.openClassForm("classes", null); else C.showTab("eleves"); };
      empty.append(go); box.append(empty); return;
    }
    if (!state.classId || !classes.some(function (c) { return c.id === state.classId; })) state.classId = classes[0].id;
    var cls = classes.find(function (c) { return c.id === state.classId; });
    var studs = C.allStudents.filter(function (s) { return s.class_id === cls.id && !s.ghosted_at; });

    /* En-tête : classe + actions */
    var head = mk("div", "pb-head"); box.classList.add("pb-scope");
    var left = mk("div", "pb-class");
    /* Sélecteur toujours affiché : « ＋ Créer une classe… » en dernier choix ; annuler ne change pas la classe active */
    var sel = mk("select", "pb-select"); sel.setAttribute("aria-label", "Classe");
    classes.forEach(function (c) { var o = mk("option", null, c.name + (c.teacher_id !== C.currentUser.id ? " (autre enseignant)" : "")); o.value = c.id; sel.append(o); });
    if (C.openClassForm) { var oc = mk("option", null, "＋ Créer une classe…"); oc.value = "__create"; sel.append(oc); }
    sel.value = cls.id;
    /* parcours d’un élève ouvert depuis sa fiche : pas de changement de classe tant qu’on y est */
    state.headSel = sel;
    sel.onchange = function () {
      state.lock = null; if (state.view === "parcours" || state.view === "parcoursmath") state.view = null;
      if (sel.value === "__create") { sel.value = cls.id; C.openClassForm("classes"); return; }
      state.classId = sel.value; state.open = {}; render();
    };
    left.append(mk("span", "pb-lbl", "Classe"), sel);
    head.append(left);
    var acts = mk("div", "pb-acts");
    var pr = null;
    if (studs.length && C.printLoginCards) {
      pr = mk("button", "secondary", "🖨️ QR codes"); pr.type = "button"; pr.title = "Fiches de connexion à donner aux familles";
      pr.onclick = function () { C.printLoginCards(cls, "pedaMsg", pr); };
    }
    /* Les résultats ne se rechargent pas tout seuls pendant qu'on reste sur l'écran : bouton « Actualiser » + heure de la dernière mise à jour
       (et rechargement automatique quand on revient sur la page, voir plus bas) */
    var rl = mk("button", "secondary pb-refresh", "↻"); rl.type = "button"; rl.title = "Actualiser les résultats"; rl.setAttribute("aria-label", rl.title);
    rl.onclick = function () { render(); };
    var when = mk("span", "pb-updated", ""); when.setAttribute("aria-live", "polite"); when.setAttribute("aria-label", "Heure de la dernière actualisation");
    var tools = mk("div", "pb-class-tools");
    tools.append(rl);
    /* QR codes et Araignées rangés dans « ⋯ » (plein écran du 07/12/2026) ; sans menu, ils restent dans l'en-tête */
    var menu = C.classMenu ? C.classMenu(cls) : null;
    var addAct = function (kind, subject, b) {
      if (menu && menu.setAction) menu.setAction(kind, subject, b); else acts.append(b);
    };
    var sessBox = null;
    if (studs.length && C.currentUser && cls.teacher_id === C.currentUser.id) {
      var sb = mk("button", "secondary pb-sessbtn", "⏱️"); sb.type = "button"; sb.setAttribute("aria-expanded", "false"); sb.title = "Durée de session des élèves";
      sb.append(mk("span", "pb-sesslbl", " Durée de session"));
      sb.onclick = function () {
        if (sessBox) { sessBox.remove(); sessBox = null; sb.setAttribute("aria-expanded", "false"); return; }
        sessBox = sessPanel(cls, studs); head.after(sessBox); sb.setAttribute("aria-expanded", "true");
        var f = sessBox.querySelector("input"); if (f) f.focus();
      };
      tools.append(sb);
    }
    if (menu) tools.append(menu);
    state.headMenu = menu;
    if (pr) addAct("qr", "fr", pr);
    left.append(tools);
    head.append(when);
    head.append(acts);
    box.append(head, mk("p", "msg", null));
    box.lastChild.id = "pedaMsg"; box.lastChild.setAttribute("role", "status");
    if (state.notice) { box.lastChild.textContent = state.notice; state.notice = null; }

    if (!studs.length) { when.textContent = ""; box.append(emptyClass(cls, menu)); return; }
    var wait = mk("p", "muted", "Chargement…"); box.append(wait);
    var seq = ++state.seq;
    var reads = await Promise.all([
      C.client.from("student_progress").select("student_id,progress,updated_at,pending_coins,given_vouchers").in("student_id", studs.map(function (s) { return s.id; })),
      Promise.resolve(C.client.rpc("teacher_class_vocabulary", { p_class: cls.id })).catch(function () { return {}; }),
      Promise.resolve(C.client.rpc("get_comprehension_exercises")).catch(function () { return {}; }),
      seenRead(studs.map(function (s) { return s.id; })),
      /* Lecture + Calcul réunis (lot 7) : si le module Calcul est chargé pour ce compte, son résumé par élève */
      window.CalcTeacher && window.CalcTeacher.summary ? Promise.resolve().then(function () { return window.CalcTeacher.summary(); }).catch(function () { return null; }) : Promise.resolve(null)
    ]);
    var q = reads[0];
    if (seq !== state.seq) return;   /* un chargement plus récent a pris la main */
    wait.remove();
    if (q.error) { box.append(mk("p", "msg err", "Impossible de charger les résultats : " + (q.error.message || ""))); return; }
    state.loadedAt = Date.now(); when.textContent = "À jour à " + hhmm(new Date());
    var map = {}; (q.data || []).forEach(function (r) { map[r.student_id] = r; });
    /* tables de multiplication : la mémoire des faits est rangée avec la progression du Zoo (progress.mult) ; le module Calcul en a besoin */
    if (window.CalcTeacher && window.CalcTeacher.multFeed) { try { window.CalcTeacher.multFeed(cls, studs, map); } catch (e) { if (window.console) console.warn("Tables de multiplication : mémoire non transmise", e); } }
    var rows = studs.map(function (s) { return analyse(s, map[s.id]); });
    rows.forEach(function (r) { var t = reads[3][r.s.id]; if (t > (r.liveAt || 0)) r.liveAt = t; });
    classify(rows);
    state.calc = reads[4] || null;
    rows.forEach(function (r) { var k = state.calc && state.calc[r.s.id]; r.calc = k && k.started ? k : null; });
    if (state.calc && window.CalcTeacher.classActions) window.CalcTeacher.classActions(cls).forEach(function (b) { addAct(b.dataset.act, "math", b); });
    state.rows = rows; state.cls = cls;
    /* « 🏠 Donner hors classe » (hors-classe.js classGive, 18/12/2026) : élèves actifs de cette classe, catalogues de la fiche élève (outKit) ; mêmes fonctions serveur */
    if (menu && menu.setOutGive && window.ZooHorsClasse && window.ZooHorsClasse.classGive && C.client && !window.ZOO_DEMO && (cls.teacher_id === C.currentUser.id || C.currentRole === "admin")) {
      var gb = mk("button", "secondary", "🏠 Donner hors classe"); gb.type = "button"; gb.dataset.hcGive = cls.id;
      gb.onclick = function () {
        window.ZooHorsClasse.classGive(C.client, { cls: cls, students: rows.map(function (r) {
          var k = null; try { k = window.CalcTeacher && window.CalcTeacher.outKit ? window.CalcTeacher.outKit(r.s.id) : null; } catch (e) {}
          var l = null; try { l = outKit(r); } catch (e) {}
          return { id: r.s.id, nickname: r.s.nickname, lecture: l, calcul: k };
        }) });
      };
      menu.setOutGive(gb);
    }
    /* décisions déjà prises en compte par le Zoo de l'élève (la lecture n'est plus en attente) : on les retire */
    Object.keys(window.pedaRecDec).forEach(function (id) {
      var d = window.pedaRecDec[id], row = rows.filter(function (x) { return x.s.id === d.sid; })[0];
      if (row && !pendingRecs(row.p || {}).some(function (v) { return v.id === id; })) delete window.pedaRecDec[id];
    });
    state.comprCatalog = reads[2].data || {};
    state.classVocab = Array.isArray(reads[1].data) ? reads[1].data : [];
    if (C.pdfMake) {
      var fa = mk("button", "secondary"); fa.append(webIcon(), document.createTextNode(" Araignées de suivi")); fa.type = "button"; fa.title = "Une fiche par élève, avec sa toile des 7 compétences";
      fa.onclick = function () { makeFiches(rows.slice().sort(function (a, b) { return String(a.s.nickname).localeCompare(b.s.nickname); }), cls, fa, "fiches-suivi-" + (C.pdfSlug(cls.name) || "classe")); };
      addAct("spider", "fr", fa);
    }
    state.content = mk("div", "pb-content"); box.append(state.content);
    draw();
  }
  /* Contenu sous l'en-tête : la fiche d'un élève (state.focus) ou la vue de la classe (chiffres, à faire, liste des élèves) */
  function draw() {
    var c = state.content, rows = state.rows || [];
    if (!c) return;
    c.replaceChildren();
    var r = state.focus && rows.find(function (x) { return x.s.id === state.focus; });
    var locked = !r && !!(state.lock && (state.view === "parcours" || state.view === "parcoursmath"));
    if (state.headSel) { state.headSel.disabled = locked; state.headSel.title = locked ? "Revenez à la fiche de l’élève pour changer de classe" : ""; }
    if (state.headMenu) state.headMenu.style.display = locked ? "none" : "";   /* actions de la classe (⋯) : pas depuis le parcours d’un élève */
    if (r) { if (state.lock) { state.lock = null; state.kid = null; if (state.view === "parcours" || state.view === "parcoursmath") state.view = null; } c.append(studentView(r, rows)); return; }
    state.focus = null;
    /* « Changer son parcours » depuis la fiche (15/12/2026) : contexte verrouillé sur cet élève, ni onglets de classe ni sélecteur */
    if (locked) { state.paint = null; c.append(lockedPath()); return; }
    state.lock = null;
    /* vues de la classe (lots 4 et 5 du 07/12/2026) : Pilotage (par défaut), Grand groupe */
    var tabs = mk("div", "pb-views"); tabs.setAttribute("role", "tablist");
    /* « Pilotage du parcours FRANÇAIS / MATH » (10/12/2026, demandé par Gabriel) : deux onglets de plus, comme les autres, qui affichent l'éditeur du parcours sous les onglets */
    var views = VIEWS.slice();
    if (C.pathMount) views.push(["parcours", "📖 Pilotage du parcours FRANÇAIS", "Régler les activités du parcours de lecture de la classe"]);
    if (window.CalcTeacher && window.CalcTeacher.mountPath) views.push(["parcoursmath", "➕ Pilotage du parcours MATH", "Régler les activités du parcours de calcul de la classe"]);
    views.forEach(function (v) {
      var b = mk("button", "pb-view" + ((state.view || "pilot") === v[0] ? " on" : ""), v[1]); b.type = "button"; b.title = v[2];
      b.setAttribute("role", "tab"); b.setAttribute("aria-selected", String((state.view || "pilot") === v[0]));
      b.onclick = function () { state.view = v[0]; state.kid = null; state.lock = null; if (v[0] === "parcours" && C.pathClassMode) C.pathClassMode(); draw(); }; tabs.append(b);
    });
    c.append(tabs);
    if (state.view === "parcours" && C.pathMount) { state.paint = null; c.append(C.pathMount(state.classId)); return; }
    if (state.view === "parcoursmath" && window.CalcTeacher && window.CalcTeacher.mountPath) { state.paint = null; c.append(window.CalcTeacher.mountPath(state.classId, state.kid)); return; }
    if (state.view === "groupe") { state.paint = null; c.append(groupView(rows)); return; }
    if (state.view === "diag") { state.paint = null; c.append(diagView(rows)); return; }
    var criteria = {};
    var alerts = todo(rows, criteria);
    /* tour de contrôle (lot 3 du 07/12/2026) : la liste, puis « Maintenant » (colonne de droite sur grand écran), puis le reste */
    var cols = mk("div", "pb-cols"), listSec = matrix(rows, criteria), side = mk("aside", "pb-side");
    side.setAttribute("aria-label", "Maintenant dans la classe");
    cols.append(listSec, side, alerts);
    /* « Corpus de la classe » retiré de Ma classe (08/12/2026, demandé par Gabriel) : les imagiers de la classe se règlent dans Pédagogie › Parcours des élèves (« + 🗂️ Imagier ») */
    cols.append(classSkills(rows), rhythm(rows));
    c.append(cols);
    var paintList = state.paint;
    state.paint = function () { paintList(); nowPanel(side, rows); };
    nowPanel(side, rows);
  }

  var VIEWS = [["pilot", "🧭 Pilotage en direct", "Qui fait quoi, à qui donner la tablette"], ["diag", "🩺 Remédiation individuelle", "Chaque élève, compétence par compétence, et les groupes de besoin"], ["groupe", "👥 Remédiation TBI", "Ce qu’il faut revoir avec toute la classe"]];
  /* « Diagnostic » (lot 4 du 07/12/2026) : tableau élèves × compétences en % de l'attendu à cette date (chiffres de la toile), puis groupes de besoin */
  var DIAG_LOW = 60, DIAG_OK = 90;
  function diagView(rows) {
    var w = mk("div", "pb-diag"), now = Date.now(), cp = rows.filter(function (r) { return trackOf(r.s.id) !== "gs"; });
    var data = cp.map(function (r) { var m = {}; axes(r, now).list.forEach(function (a) { m[a.k] = a; }); return { r: r, ax: m }; });
    var cols = []; data.forEach(function (d) { Object.keys(d.ax).forEach(function (k) { if (d.ax[k].v !== null && d.ax[k].v !== undefined && !cols.some(function (c) { return c.k === k; })) cols.push({ k: k, name: d.ax[k].name, tip: d.ax[k].tip || "" }); }); });
    var ORDER = ["phono", "ecoute", "dictee", "lecture", "compr", "vitesse", "vocabulaire", "infer"];
    cols.sort(function (a, b) { return ORDER.indexOf(a.k) - ORDER.indexOf(b.k); });
    /* Lecture + Calcul réunis : une colonne Calcul (moyenne des étapes Écouter / Addition / Soustraction, en % de l'attendu) */
    if (state.calc && data.some(function (d) { return d.r.calc && d.r.calc.avg !== null; })) {
      cols.push({ k: "calc", name: "➕ Calcul", tip: "Zoo de Calcul : étapes réussies par rapport à l’attendu" });
      data.forEach(function (d) { d.ax.calc = { name: "Calcul", v: d.r.calc ? d.r.calc.avg : null, txt: d.r.calc ? "prochaine étape : " + d.r.calc.where : "" }; });
    }
    var sec = section("🩺 Chaque élève, compétence par compétence", "100 % = attendu à cette date");
    if (!data.length || !cols.length) { sec.append(mk("p", "muted", "Pas encore assez de résultats pour ce tableau.")); w.append(sec); return w; }
    var sortK = state.diagSort || "need", wrap = mk("div", "pb-gridwrap"), t = mk("table", "pb-dtable");
    function val(d, k) { var a = d.ax[k]; return a && a.v !== null && a.v !== undefined ? a.v : null; }
    function need(d) { return cols.filter(function (c) { var v = val(d, c.k); return v !== null && v < DIAG_LOW; }).length + (d.r.color === "red" ? 10 : 0); }
    function paint() {
      t.replaceChildren();
      var hd = mk("tr"), h0 = mk("th"); var b0 = mk("button", "pb-dsort" + (sortK === "name" ? " on" : ""), "Élève"); b0.type = "button"; b0.onclick = function () { sortK = state.diagSort = sortK === "name" ? "need" : "name"; paint(); }; b0.title = "Trier par prénom, ou par besoin";
      h0.append(b0); hd.append(h0);
      cols.forEach(function (c) {
        var th = mk("th"), b = mk("button", "pb-dsort" + (sortK === c.k ? " on" : ""), c.name + (sortK === c.k ? " ▲" : "")); b.type = "button"; b.title = (c.tip ? c.tip + ". " : "") + "Toucher pour mettre les plus fragiles en haut.";
        b.onclick = function () { sortK = state.diagSort = sortK === c.k ? "need" : c.k; paint(); }; th.append(b); hd.append(th);
      });
      hd.append(mk("th", null, "Besoin repéré")); t.append(hd);
      data.slice().sort(function (a, b) {
        if (sortK === "name") return String(a.r.s.nickname).localeCompare(b.r.s.nickname);
        if (sortK === "need") return need(b) - need(a) || String(a.r.s.nickname).localeCompare(b.r.s.nickname);
        var x = val(a, sortK), y = val(b, sortK); return (x === null ? 9999 : x) - (y === null ? 9999 : y) || String(a.r.s.nickname).localeCompare(b.r.s.nickname);
      }).forEach(function (d) {
        var tr = mk("tr"), th = mk("th"), nb = mk("button", "pb-name", d.r.s.nickname); nb.type = "button"; nb.title = "Voir la fiche de " + d.r.s.nickname; nb.onclick = function () { openDetail(d.r.s.id); };
        th.append(mk("span", "pb-dot", { red: "🔴", yellow: "🟡", green: "🟢", idle: "⚪" }[d.r.color]), nb); tr.append(th);
        cols.forEach(function (c) {
          var v = val(d, c.k), td = mk("td", v === null ? "d-na" : v < DIAG_LOW ? "d-low" : v < DIAG_OK ? "d-mid" : "d-ok", v === null ? "—" : String(v));
          td.title = c.name + " : " + (v === null ? "pas encore mesuré" : v + " % de l’attendu" + (d.ax[c.k].txt ? " (" + d.ax[c.k].txt + ")" : "")); tr.append(td);
        });
        var al = (d.r.alerts || kidAlerts(d.r)).filter(function (x) { return ["block", "conf", "late", "idle", "asg"].indexOf(x[0]) >= 0; }).map(function (x) { return x[1]; });
        tr.append(mk("td", "d-need", al.slice(0, 2).join(" · "))); t.append(tr);
      });
    }
    paint(); wrap.append(t); sec.append(wrap);
    sec.append(mk("p", "muted pb-gnote", "Rouge : moins de " + DIAG_LOW + " % de l’attendu · orange : entre " + DIAG_LOW + " et " + DIAG_OK + " % · vert : " + DIAG_OK + " % ou plus · — : pas encore mesuré. Touchez un titre de colonne pour trier, un prénom pour ouvrir la fiche."));
    w.append(sec);
    /* groupes de besoin : même confusion, ou même compétence sous DIAG_LOW % ; un geste donne l'exercice à tout le groupe (un exercice par élève, comme dans la fiche) */
    var gs2 = section("🎯 Groupes de besoin", "un geste pour donner l’exercice au groupe"), cards = mk("div", "pb-gcards"); gs2.append(cards);
    var mine = function (r) { return C.currentUser && r.s.teacher_id === C.currentUser.id; }, busy = function (r) { return asgPending(r.s.id, r.remed).length >= ASG_MAX; };
    function group(title, text, list, make, label) {
      var c = mk("div", "pb-gcard"); c.append(mk("strong", null, title), mk("p", null, text), nameBtns(list));
      var can = list.filter(function (r) { return mine(r) && !busy(r) && make(r); }), skipped = list.length - can.length;
      if (can.length) {
        var b = mk("button", "primary", "🎯 " + label + " (" + plur(can.length, "élève", "élèves") + ")"); b.type = "button";
        b.onclick = function () {
          can.forEach(function (r) { addAssignment(r, make(r)); });
          if (C.queueSave) C.queueSave("pedaSave");
          state.notice2 = "🎯 Exercice donné à " + can.map(function (r) { return r.s.nickname; }).join(", ") + ". Il apparaîtra en tête de leur mission à leur prochaine connexion.";
          draw();
        };
        c.append(b);
      }
      if (skipped) c.append(mk("small", "muted", "Rien n’est changé pour " + plur(skipped, "élève", "élèves") + " (exercice déjà en cours, ou élève d’une autre classe)."));
      cards.append(c);
    }
    var activeN = cp.filter(function (r) { return !r.inactive; }).length, wide = [];
    var conf = {};
    cp.forEach(function (r) { if (r.inactive) return; studentConf(r).forEach(function (x) { (conf[x[0]] = conf[x[0]] || []).push(r); }); });
    Object.keys(conf).filter(function (k) { return conf[k].length >= 2; }).sort(function (a, b) { return conf[b].length - conf[a].length; }).slice(0, 3).forEach(function (k) {
      var pr = k.split(" / ");
      group("🔀 Confondent « " + pr[0] + " » et « " + pr[1] + " »", "Exercice proposé : « " + lecName("tiles", "Tuiles des sons") + " », 20 bonnes tuiles.", conf[k], function () { return { type: "tiles", pair: pr.slice(), ts: Date.now() }; }, "Donner l’exercice « " + k + " »");
    });
    [["phono", "phono", lecName("phono", "J’entends")], ["ecoute", "listen", lecName("listen", "J’écoute")], ["dictee", "write", lecName("write", "J’écris")]].forEach(function (g) {
      var list = data.filter(function (d) { var v = val(d, g[0]); return !d.r.inactive && v !== null && v < DIAG_LOW && d.r.next; }).map(function (d) { return d.r; });
      /* plus de la moitié de la classe : ce n'est plus un groupe de besoin, c'est à revoir en grand groupe */
      if (list.length < 2 || list.length > activeN / 2) { if (list.length >= 2) wide.push(g[2]); return; }
      var nm = (cols.filter(function (c) { return c.k === g[0]; })[0] || {}).name || g[2];
      group("📉 " + nm + " sous " + DIAG_LOW + " % de l’attendu", "Exercice proposé : « " + g[2] + " » sur le son de sa mission.", list, function (r) { return r.next ? { type: g[1], sons: [r.next.id], ts: Date.now() } : null; }, "Donner « " + g[2] + " »");
    });
    if (!cards.children.length) cards.append(mk("p", "muted", "Aucun groupe de besoin pour le moment."));
    if (wide.length) gs2.append(mk("p", "muted pb-gnote", "Plus de la moitié de la classe est sous " + DIAG_LOW + " % en « " + wide.join(" », « ") + " » : voir l’onglet « 👥 Grand groupe »."));
    if (state.notice2) { var nt = mk("p", "msg"); nt.setAttribute("role", "status"); nt.textContent = state.notice2; state.notice2 = null; gs2.insertBefore(nt, cards); }
    w.append(gs2);
    var ngs = rows.length - cp.length; if (ngs) w.append(mk("p", "muted pb-gnote", plur(ngs, "élève du parcours GS n’est pas dans ce tableau", "élèves du parcours GS ne sont pas dans ce tableau") + " : voir leur fiche."));
    return w;
  }

  /* « Grand groupe » : le son, la confusion et la compétence à revoir avec toute la classe, d'après les réponses des élèves */
  var GRP_ERR = 30, GRP_MIN = 6;
  function showOnBoard(label, type, sound) {
    var b = mk("button", "primary", "▶️ " + label); b.type = "button"; b.title = "Ouvre l’exercice ici, sans compte élève, pour le montrer à la classe. Rien n’est enregistré.";
    b.onclick = function () { if (window.ZooShowExercise) window.ZooShowExercise(type, sound); };
    return b;
  }
  function groupView(rows) {
    var w = mk("div", "pb-group"), act = rows.filter(function (r) { return !r.inactive && trackOf(r.s.id) !== "gs"; });
    function card(sec, title, text, list, btn) {
      var c = mk("div", "pb-gcard"); c.append(mk("strong", null, title), mk("p", null, text));
      if (list && list.length) c.append(nameBtns(list));
      if (btn) c.append(btn);
      sec.append(c);
    }
    /* 1. sons les plus ratés : élèves avec au moins GRP_MIN réponses et GRP_ERR % d'erreurs sur ce son */
    var AK = { p: [lecName("phono", "J’entends"), "phono"], l: [lecName("listen", "J’écoute"), "exoecoute"], w: [lecName("write", "J’écris"), "dictee"], c: [lecName("compr", "Je comprends"), "exoecoute"] }, bySound = {};
    act.forEach(function (r) {
      var snd = (r.p.stats && r.p.stats.snd) || {};
      Object.keys(snd).forEach(function (id) {
        var ok = 0, ko = 0, per = {};
        Object.keys(AK).forEach(function (a) { var v = snd[id][a]; if (Array.isArray(v)) { ok += Number(v[0]) || 0; ko += Number(v[1]) || 0; per[a] = Number(v[1]) || 0; } });
        if (ok + ko < GRP_MIN) return;
        var e = bySound[id] || (bySound[id] = { n: 0, bad: [], per: {} }); e.n++;
        if (ko * 100 / (ok + ko) >= GRP_ERR) { e.bad.push(r); Object.keys(per).forEach(function (a) { e.per[a] = (e.per[a] || 0) + per[a]; }); }
      });
    });
    var order = soundsOrder().map(function (x) { return x.id; });
    var s1 = section("🔤 Sons à revoir", "au moins " + GRP_ERR + " % d’erreurs");
    var worst = Object.keys(bySound).filter(function (id) { return bySound[id].bad.length >= 2 && order.indexOf(id) >= 0; })
      .sort(function (a, b) { return bySound[b].bad.length - bySound[a].bad.length || order.indexOf(a) - order.indexOf(b); }).slice(0, 3);
    var g1 = mk("div", "pb-gcards"); s1.append(g1);
    worst.forEach(function (id) {
      var e = bySound[id], top = Object.keys(e.per).sort(function (a, b) { return e.per[b] - e.per[a]; })[0] || "l";
      card(g1, "Son « " + soundName(id) + " »", plur(e.bad.length, "élève", "élèves") + " sur " + e.n + " en difficulté, surtout à « " + AK[top][0] + " ».", e.bad,
        showOnBoard("Montrer « " + AK[top === "c" ? "l" : top][0] + " » au tableau", AK[top][1], id));
    });
    if (!worst.length) g1.append(mk("p", "muted", "Aucun son ne pose de difficulté à plusieurs élèves pour le moment."));
    /* 2. confusions les plus répandues */
    var conf = {};
    act.forEach(function (r) { studentConf(r).forEach(function (c) { var e = conf[c[0]] || (conf[c[0]] = { who: [], total: 0 }); e.who.push(r); e.total += c[1]; }); });
    var s2 = section("🔀 Confusions à travailler", "au moins 2 fois par élève"), g2 = mk("div", "pb-gcards"); s2.append(g2);
    var pairs = Object.keys(conf).filter(function (k) { return conf[k].who.length >= 2; }).sort(function (a, b) { return conf[b].who.length - conf[a].who.length || conf[b].total - conf[a].total; }).slice(0, 3);
    pairs.forEach(function (k) {
      var e = conf[k], pr = k.split(" / ");
      card(g2, "« " + pr[0] + " » et « " + pr[1] + " »", plur(e.who.length, "élève les confond", "élèves les confondent") + " (" + e.total + " erreurs en tout).", e.who,
        showOnBoard("Tuiles « " + pr[0] + " / " + pr[1] + " » au tableau", "tiles", pr[0] + "|" + pr[1]));
    });
    if (!pairs.length) g2.append(mk("p", "muted", "Aucune confusion partagée par plusieurs élèves pour le moment."));
    w.append(s1, s2, mk("p", "muted pb-gnote", "Calculé sur les " + plur(act.length, "élève venu", "élèves venus") + " ces " + INACTIVE_DAYS + " derniers jours (parcours CP). « Au tableau » ouvre l’exercice sans compte élève : rien n’est enregistré."));
    return w;
  }

  /* « Maintenant » : qui est sur le Zoo et ce qu'il y fait, à qui donner une tablette libre, ce qui se règle en un geste */
  /* Intitulé d’une activité de la Lecture pour l’écran enseignant : celui du registre du Catalogue (un identifiant = un intitulé), lu au moment de
     l’affichage (le registre est chargé après ce fichier). Sans registre : l’ancien nom court. Les boutons de l’élève gardent leurs noms courts. */
  function lecName(key, fallback) { var R = window.ZooCatalogueRegistre; return (R && R.lecTitle && R.lecTitle(key)) || fallback; }
  /* dictionnaire { clé : [emoji, clé du registre, nom de repli] } → objet lu comme avant (« emoji titre »), ou [emoji, titre] avec pair */
  function lecDict(spec, pair) {
    var o = {}; Object.keys(spec).forEach(function (k) {
      var x = spec[k]; Object.defineProperty(o, k, { enumerable: true, get: function () { var n = x[1] ? lecName(x[1], x[2]) : x[2]; return pair ? [x[0], n] : (x[0] ? x[0] + " " : "") + n; } });
    }); return o;
  }
  var LIVE_ACT = lecDict({ phono: ["🖼️", "phono", "J’entends"], audition: ["👂", "listen", "J’écoute"], dictee: ["✏️", "write", "J’écris"], lecture: ["📖", "", "lit"], compr: ["🧩", "compr", "Je comprends"], vocabulaire: ["🖼️", "", "imagier"],
    jeux: ["🎮", "", "salle de jeux"], jeu: ["🎮", "", "joue"], boutique: ["🛍️", "", "boutique"], roue: ["🎡", "", "roue"], ecoute: ["🎧", "", "écoute avec vous"], home: ["🎯", "", "choisit sa mission"], gs: ["🔤", "", "les lettres"] });
  function liveWhat(r) {
    /* signal venu du Zoo de Lecture (sauvegarde avec liveAge) : on connaît l'écran ; sinon le signal commun vient du Calcul ou des jeux */
    if (r.lectAt && Date.now() - r.lectAt < ONLINE_MS) return LIVE_ACT[r.liveAct] || "sur le Zoo de Lecture";
    return "➕ Zoo de Calcul ou jeux";
  }
  function tabletPicks(rows) {
    var off = rows.filter(function (r) { return !online(r); });
    function why(r) {
      if (r.asg && !asgState(r.asg, r.remed).ok) return [0, "exercice donné à faire : " + asgLabel(r.asg)];
      if (r.blocked && !r.inactive) return [1, "bloqué sur « " + soundName(r.cur.id) + " »"];
      if (r.idle === null) return [2, "jamais venu"];
      if (r.inactive) return [2, "pas venu depuis " + r.idle + " jours"];
      if (r.late) return [3, "en retard sur la classe"];
      if (!r.secs) return [4, "pas travaillé cette semaine"];
      return [5, Math.round(r.secs / 60) + " min cette semaine"];
    }
    return off.map(function (r) { var w = why(r); return { r: r, k: w[0], why: w[1] }; })
      .sort(function (a, b) { return a.k - b.k || (b.r.idle === null ? 999 : b.r.idle) - (a.r.idle === null ? 999 : a.r.idle) || a.r.secs - b.r.secs || String(a.r.s.nickname).localeCompare(b.r.s.nickname); })
      .slice(0, 4);
  }
  function nowPanel(side, rows) {
    side.replaceChildren();
    poBox(side, rows);
    function box(title) { var b = mk("div", "pb-nowbox"); b.append(mk("h4", null, title)); side.append(b); return b; }
    function who(r, text) {
      var b = mk("button", "pb-nowrow"); b.type = "button"; b.title = "Voir la fiche de " + r.s.nickname;
      b.append(mk("strong", null, r.s.nickname), mk("span", null, text)); b.onclick = function () { openDetail(r.s.id); }; return b;
    }
    var live = rows.filter(online).sort(function (a, b) { return String(a.s.nickname).localeCompare(b.s.nickname); });
    var b1 = box("📱 Sur le Zoo · " + live.length);
    if (live.length) live.forEach(function (r) { b1.append(who(r, liveWhat(r))); });
    else b1.append(mk("p", "muted", "Personne pour le moment."));
    var picks = tabletPicks(rows);
    if (picks.length) {
      var b2 = box("Tablette libre ? Donnez-la à…");
      picks.forEach(function (x) { var w = who(x.r, x.why); w.append(mk("small", null, "En ouvrant le Zoo : " + whereText(x.r))); b2.append(w); });
    }
    var quick = [], more = 0;
    rows.forEach(function (r) {
      var own = C.currentUser && r.s.teacher_id === C.currentUser.id;
      pendingRecs(r.p || {}).filter(function (v) { return !v.single && !window.pedaRecDec[v.id]; }).forEach(function (v) { quick.push(function () { var li = recItem(r, v, own); li.firstChild.textContent = r.s.nickname + " · " + li.firstChild.textContent; return li; }); });
      r.gifts.forEach(function (v) { quick.push(function () { return giftItem(r, v, true); }); });
    });
    if (quick.length) {
      var b3 = box("À régler en un geste"), ul = mk("ul", "pb-now");
      quick.slice(0, 4).forEach(function (f) { ul.append(f()); });
      b3.append(ul); more = quick.length - 4;
      if (more > 0) b3.append(mk("p", "muted", "et " + more + " de plus dans « À faire aujourd’hui »."));
    }
  }

  /* Nom d’élève cliquable : ouvre son détail sous sa ligne */
  function nameBtns(list) {
    var w = mk("span", "pb-names");
    list.forEach(function (r) {
      var b = mk("button", "pb-name", r.s.nickname); b.type = "button"; b.title = "Voir les résultats de " + r.s.nickname;
      b.onclick = function () { openDetail(r.s.id); };
      w.append(b);
    });
    return w;
  }
  function scrollToStudent(line) {
    if (!line) return;
    var row = line.getBoundingClientRect(), offset = 0;
    document.querySelectorAll("header.hero, .teacher-header").forEach(function (header) {
      var bounds = header.getBoundingClientRect(), style = window.getComputedStyle(header);
      if (style.position === "sticky" && bounds.right > row.left && bounds.left < row.right) {
        offset = Math.max(offset, (parseFloat(style.top) || 0) + bounds.height);
      }
    });
    window.scrollTo({
      top: window.scrollY + row.top - offset - 12,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"
    });
  }
  function openDetail(id) {
    state.focus = id; draw();
    var top = document.getElementById("pedaBoard");
    if (top) scrollToStudent(top);
    return;
    state.open[id] = true;
    var r = (state.rows || []).find(function (x) { return x.s.id === id; });
    if (r && !keep(r, state.filter)) state.filter = "all";
    if (state.paint) state.paint();
    var students = document.querySelector("#pedaBoard .pb-students");
    if (students) students.open = true;
    var line = document.querySelector('#pedaBoard .pb-row[data-sid="' + id + '"]');
    scrollToStudent(line);
  }

  /* 1. À faire aujourd’hui : lectures à écouter, élèves bloqués, exercices donnés pas encore faits, confusions, inactifs */
  function todo(rows, criteria) {
    var sec = section("📌 À faire aujourd’hui", null);
    var grid = mk("div", "pb-alerts"), n = 0, groups = {};
    function card(cls, title, list, tip, btn) {
      var c = mk("div", "pb-alert " + cls); c.append(mk("strong", null, title), nameBtns(list));
      if (tip) c.append(mk("small", "pb-tip", tip));
      if (btn) c.append(btn);
      if (!groups[cls]) groups[cls] = [];
      groups[cls].push(c); n++;
      recordCriterion(criteria, cls, list);
    }
    /* cadeaux à remettre : plus de groupe ici (10/12/2026, demandé par Gabriel : déjà dans « À régler en un geste ») ; le filtre « Cadeaux à remettre » reste */
    var gifted = rows.filter(function (r) { return r.gifts.length; }), nG = 0;
    if (gifted.length) recordCriterion(criteria, "a-gift", gifted);
    /* lectures enregistrées à écouter */
    var recs = rows.filter(function (r) { return r.recs > 0; }), nRec = recs.reduce(function (a, r) { return a + r.recs; }, 0);
    if (nRec) {
      var byTab = {};
      recs.forEach(function (r) { (r.recTabs.length ? r.recTabs : [0]).forEach(function (t) { (byTab[t] = byTab[t] || []).push(r.s.nickname); }); });
      var where = Object.keys(byTab).sort(function (a, b) { return (Number(a) || 99) - (Number(b) || 99); }).map(function (t) { return (Number(t) ? "📱 Tablette " + t : "📱 Sans numéro") + " : " + byTab[t].join(", "); }).join(" · ");
      /* valider ou faire relire ici, sans ouvrir chaque fiche (24/11/2026, demandé par Gabriel) : mêmes lignes que dans la fiche (recItem) */
      var mine = recs.filter(function (r) { return C.currentUser && r.s.teacher_id === C.currentUser.id; }), panel = null;
      if (mine.length) {
        panel = mk("div", "pb-recpanel"); var tg = mk("button", "secondary", state.recOpen ? "▲ Masquer" : "✅ Valider ou faire relire ici"); tg.type = "button";
        tg.setAttribute("aria-expanded", String(!!state.recOpen));
        var ul = mk("ul", "pb-now"); ul.hidden = !state.recOpen;
        mine.forEach(function (r) {
          pendingRecs(r.p || {}).filter(function (v) { return !v.single && !window.pedaRecDec[v.id]; }).forEach(function (v) {
            var li = recItem(r, v, true); li.firstChild.textContent = "👤 " + r.s.nickname + " · " + li.firstChild.textContent.replace(/ — à écouter.*$/, ""); ul.append(li);
          });
        });
        tg.onclick = function () { state.recOpen = !state.recOpen; ul.hidden = !state.recOpen; tg.textContent = state.recOpen ? "▲ Masquer" : "✅ Valider ou faire relire ici"; tg.setAttribute("aria-expanded", String(state.recOpen)); };
        panel.append(tg, ul);
      }
      card("a-rec", "🎧 " + plur(nRec, "lecture à écouter", "lectures à écouter") + " pour la médaille", recs, where + " — sur la tablette de l’élève : « 🎧 Mon maître(sse) écoute »" + (mine.length ? ", ou décidez ici." : "."), panel);
    }
    var checks = rows.filter(function (r) { return r.fluChecks.length || r.legacyFlu; });
    if (checks.length) {
      var list = mk("ul", "pb-now");
      checks.forEach(function (r) {
        if (r.legacyFlu) list.append(mk("li", "pb-now-warn", r.s.nickname + " · " + legacyFluLabel(r)));
        fluItems(r, C.currentUser && r.s.teacher_id === C.currentUser.id, true).forEach(function (li) { list.append(li); });
      });
      card("a-flu", "⚡ Fluence à mesurer ou à vérifier", checks, "Ces élèves ont déjà pu avancer.", list);
    }
    /* élèves bloqués, regroupés par son */
    var bySound = {};
    rows.filter(function (r) { return r.blocked && !r.inactive; }).forEach(function (r) { (bySound[r.cur.id] = bySound[r.cur.id] || []).push(r); });
    Object.keys(bySound).sort(function (a, b) { return bySound[b].length - bySound[a].length; }).slice(0, 4).forEach(function (id) {
      var list = bySound[id];
      card("a-block", "⚠️ " + plur(list.length, "élève bloque", "élèves bloquent") + " sur le son « " + soundName(id) + " »", list,
        "Beaucoup d’erreurs, ou plusieurs lectures sans réussite. Vous pouvez lui donner un exercice (« Donner un exercice »).");
    });
    /* exercices donnés, pas encore réussis */
    var asg = rows.filter(function (r) { return r.asg && !asgState(r.asg, r.remed).ok; });
    recordCriterion(criteria, "a-asg", asg);
    /* confusions fréquentes dans la classe (écoute, dictée, tuiles) */
    var conf = {};
    rows.forEach(function (r) {
      Object.keys(r.conf).forEach(function (k) {
        var pk = pairKey(k), v = Number(r.conf[k]) || 0; if (!pk || !v) return;
        var c = conf[pk] || (conf[pk] = { total: 0, who: {} });
        c.total += v; c.who[r.s.id] = (c.who[r.s.id] || 0) + v;
      });
    });
    Object.keys(conf).map(function (k) {
      var who = rows.filter(function (r) { return (conf[k].who[r.s.id] || 0) >= 2; });
      return { k: k, total: conf[k].total, who: who };
    }).filter(function (c) { return c.who.length; }).sort(function (a, b) { return b.who.length - a.who.length || b.total - a.total; }).slice(0, 3).forEach(function (c) {
      card("a-conf", "🔀 Confondent « " + c.k.replace(" / ", " » et « ") + " »", c.who, "Au moins 2 fois. Un exercice « " + lecName("tiles", "Tuiles des sons") + " » peut aider (« Donner un exercice »).");
    });
    var reminders = vocabularyReminders(rows);
    if (reminders.length) {
      recordCriterion(criteria, "a-review", reminders.map(function (item) { return item.r; }));
      var review = compactDetails("🗓️ Vocabulaire à réviser · " + reminders.length, "pb-alert-group", state.classId + ":vocab-review", state.folded);
      reminders.forEach(function (reminder) { review.append(vocabularyReminderCard(reminder)); });
      grid.append(review); n++;
    }
    [["a-gift","cadeau à remettre","cadeaux à remettre"], ["a-conf","élève confond des sons","élèves confondent des sons"],
     ["a-rec","lecture à écouter","lectures à écouter"], ["a-flu","élève avec une fluence à suivre","élèves avec une fluence à suivre"], ["a-block","élève bloqué","élèves bloqués"]].forEach(function (group) {
      if (!groups[group[0]]) return;
      var key = state.classId + ":" + group[0];
      var count = group[0] === "a-rec" ? nRec : group[0] === "a-gift" ? nG : criteria[group[0]].size;
      var fold = compactDetails((group[0] === "a-gift" ? "🎁 " : "") + plur(count, group[1], group[2]), "pb-alert-group", key, state.folded);
      groups[group[0]].forEach(function (c) { fold.append(c); });
      grid.append(fold);
    });
    if (!n) grid.append(mk("p", "pb-calm", "✅ Rien d’urgent aujourd’hui."));
    sec.append(grid);
    if (!rows.some(function (r) { return r.measured; })) sec.append(mk("p", "muted pb-note", "Les erreurs, les confusions et le temps de travail sont mesurés depuis le 17 novembre 2026 : ces informations se rempliront au fil des séances."));
    return sec;
  }

  /* Compétences de la classe, en % de l'attendu à cette date (mêmes chiffres que la toile) : dans « Pilotage en direct », avant « La classe en chiffres » (09/12/2026, demandé par Gabriel ; avant : dans « Grand groupe ») */
  function classSkills(rows) {
    var act = rows.filter(function (r) { return !r.inactive && trackOf(r.s.id) !== "gs"; });
    var s3 = section("📊 Compétences de la classe", "100 % = attendu à cette date"), bars = mk("div", "pb-gbars"), now = Date.now(), sum = {};
    act.forEach(function (r) { axes(r, now).list.forEach(function (a) { if (a.v === null || a.v === undefined) return; var e = sum[a.k] || (sum[a.k] = { name: a.name, t: 0, n: 0, low: [] }); e.t += Math.min(150, a.v); e.n++; if (a.v < 60) e.low.push(r); }); });
    var keys = Object.keys(sum).filter(function (k) { return sum[k].n >= 2; }), low = keys.slice().sort(function (a, b) { return sum[a].t / sum[a].n - sum[b].t / sum[b].n; })[0];
    keys.forEach(function (k) {
      var e = sum[k], v = Math.round(e.t / e.n), row = mk("div", "pb-gbar" + (k === low ? " low" : "")), tr = mk("div", "pb-gtrack"), fill = mk("i");
      fill.style.width = Math.min(100, v * 100 / 150) + "%"; tr.append(fill, mk("u"));
      row.append(mk("span", null, e.name), tr, mk("b", null, v + " %"));
      bars.append(row);
    });
    if (keys.length) {
      s3.append(bars);
      if (sum[low].low.length) { var lw = mk("div", "pb-gcard"); lw.append(mk("strong", null, "La plus fragile : " + sum[low].name), mk("p", null, plur(sum[low].low.length, "élève est", "élèves sont") + " sous 60 % de l’attendu."), nameBtns(sum[low].low)); s3.append(lw); }
    } else s3.append(mk("p", "muted", "Pas encore assez de résultats pour comparer les compétences."));
    return s3;
  }

  /* 3. La classe en chiffres */
  function rhythm(rows) {
    var sec = section("📊 La classe en chiffres", "7 derniers jours");
    /* Lecture + temps du Zoo de Calcul (CalcTeacher.summary → r.calc.secs, 09/12/2026) */
    function secsOf(r) { return (r.secs || 0) + (r.calc && r.calc.secs ? r.calc.secs : 0); }
    var active = rows.filter(function (r) { return secsOf(r) > 0; });
    var weekMin = active.length ? active.reduce(function (a, r) { return a + secsOf(r); }, 0) / active.length / 60 : null; /* minutes par élève actif sur 7 jours */
    var avg = weekMin === null ? null : Math.round(10 * weekMin / 5) / 10; /* par jour de classe : 5 jours par semaine (demandé par Gabriel le 09/12/2026) */
    var part = weekMin === null ? null : Math.round(10 * 100 * weekMin / 1440) / 10; /* part du numérique : 24 h de classe par semaine = 1440 min */
    var series = [0, 0, 0, 0]; rows.forEach(function (r) { for (var i = 0; i < 4; i++) series[i] += r.series[i]; });
    var practising = rows.filter(function (r) { return r.secs > 0 || r.exercises > 0 || r.series.slice(0, 3).some(Boolean); });
    var mean = practising.some(function (r) { return r.exercises > 0; }) ? Math.round(10 * practising.reduce(function (a, r) { return a + r.successes; }, 0) / practising.length) / 10 : null;
    var tiles = mk("div", "pb-tgroups");
    [["⏱️", avg === null ? "—" : avg.toLocaleString("fr-FR") + " min", "Temps moyen par jour et par élève actif"],
     ["🏅", mean === null ? "—" : mean.toLocaleString("fr-FR"), "Exercices réussis en moyenne par élève actif"],
     ["💻", part === null ? "—" : part.toLocaleString("fr-FR") + " %", "Part du numérique sur le temps de classe"],
     ["📊", String(series[0] + series[1] + series[2]), "Exercices faits : 👂 " + series[0] + " écoute · ✏️ " + series[1] + " dictée · 📖 " + series[2] + " lecture"]
    ].forEach(function (t) { var d = mk("div", "pb-tile"); d.append(mk("span", "pb-ico", t[0]), mk("b", null, t[1]), mk("small", null, t[2])); tiles.append(d); });
    sec.append(tiles);
    return sec;
  }

  /* une barre de la tuile : remplissage = fait / total de l'année, petit trait = attendu à cette date ; vert = au niveau, orange = un peu en dessous, rouge = loin */
  /* Entraînement à cinq formats de janvier, pas une prédiction de l'évaluation. */
  var JAN = [["debut", "J’entends le début"], ["fin", "J’entends la fin"], ["resous", "Je résous"], ["compare", "Je compare"], ["place", "Je place"]];   /* noms lus par lecName à l’affichage */
  function janStatus(entry, mathHistory) {
    return JAN.map(function (item, i) {
      var act = item[0], row = entry && entry[act], defs = window.ZooExo && ZooExo.XACTS[act];
      var allowed = defs ? defs.levels.map(function (l) { return l.k; }) : [];
      var attempts = i < 2 ? (row && Array.isArray(row.hist) ? row.hist : []) : (Array.isArray(mathHistory) ? mathHistory : []);
      var seen = Object.create(null), ready = attempts.filter(function (h) {
        if (!h || typeof h.ok !== "boolean") return false;
        if (i < 2) return allowed.indexOf(h.k) >= 0 && typeof h.id === "string" && typeof h.t === "number";
        return typeof h.k === "string" && h.k.split(":")[0] === act && allowed.indexOf(h.k.split(":")[1]) >= 0 && typeof h.t === "string";
      }).slice().sort(function (a, b) {
        function ts(h) { return i < 2 ? h.t : (Date.parse(h.t.replace(/([+-]\d{2})$/, "$1:00")) || 0); }
        return ts(b) - ts(a);
      }).filter(function (h) {
        var id = h.k + ":" + (i < 2 ? h.id : h.t); if (seen[id]) return false; seen[id] = 1; return true;
      }).slice(0, 3);
      var ok = ready.filter(function (h) { return h.ok; }).length, color = ready.length < 2 ? "gray" : ok >= 2 ? "green" : "orange";
      var status = color === "green" ? "Réussite régulière" : color === "orange" ? "À consolider" :
        i >= 2 && mathHistory === null ? "Résultats maths non disponibles" : "Pas assez d’essais";
      return { label: i < 2 ? lecName(act, item[1]) : item[1], color: color, status: status, n: ready.length, ok: ok };
    });
  }
  function janFor(r) {
    var m = state.calc && state.calc[r.s.id];
    return janStatus((r.p || {}).xact, state.calc ? (m && m.row && m.row.p && m.row.p.hist) || [] : null);
  }
  function janLine(r) {
    var line = mk("span", "pb-jan"), scores = janFor(r);
    line.append(mk("span", "pb-jan-name", "Éval. janv."));
    [[0, 2, "FR", "Français"], [2, 5, "Maths", "Maths"]].forEach(function (g) {
      var wrap = mk("span", "pb-jan-group"), marks = mk("span", "pb-jan-segs");
      marks.setAttribute("role", "img");
      var info = scores.slice(g[0], g[1]); marks.setAttribute("aria-label", g[3] + " : " + info.map(function (v) { return v.label + " : " + v.status; }).join(" ; "));
      info.forEach(function (v) { var s = mk("span", "pb-jan-seg " + v.color); s.title = v.label + " : " + v.status; marks.append(s); });
      wrap.append(mk("span", null, g[2]), marks); line.append(wrap);
    });
    return line;
  }
  function janDetail(r, expanded) {
    var d = mk("details", "pb-jan-detail"), ls = mk("ul");
    d.open = !!expanded;
    janFor(r).forEach(function (v) {
      ls.append(mk("li", null, v.label + " : " + v.status + (v.n ? " (" + v.ok + " réussie" + (v.ok > 1 ? "s" : "") + " sur " + v.n + ")" : "")));
    });
    d.append(mk("summary", null, "Éval. janv. · détail de l’entraînement"), ls);
    return d;
  }
  function kbar(ico, label, done, total, exp, tip, unit) {
    var row = mk("span", "pb-kbar"), tr = mk("span", "pb-ktrack"), f = mk("span", "pb-kfill " + (!exp || done >= exp ? "ok" : done >= exp * 0.6 ? "mid" : "low"));
    f.style.width = (total ? Math.min(100, Math.round(done * 100 / total)) : 0) + "%"; tr.append(f);
    if (exp > 0 && total) { var m = mk("i", "pb-kexp"); m.style.left = Math.min(100, Math.round(exp * 100 / total)) + "%"; tr.append(m); }
    row.append(mk("span", "pb-kico", ico), tr, mk("span", "pb-knum", done + "/" + total));
    row.title = label + " : " + done + " " + unit + " sur " + total + (exp ? " · attendu à cette date : " + exp : "") + (tip ? "\n" + tip : "");
    row.setAttribute("role", "img"); row.setAttribute("aria-label", row.title);
    return row;
  }
  /* mots du catalogue d'imagiers appris par l'élève (même compte que l'axe Vocabulaire de la fiche) */
  function vocabCount(progress) {
    if (!window.ZooVocabulary || !ZooVocabulary.catalog) return { done: 0, total: 0 };
    var remed = progress.remed || {}, total = new Set(), ok = new Set();
    ZooVocabulary.catalog.forEach(function (book) {
      var words = remed.vocabWords && remed.vocabWords[book.id];
      book.words.forEach(function (card) {
        var key = ZooVocabulary.wordKey(card[0]); total.add(key);
        if (Array.isArray(words) ? words.indexOf(key) >= 0 : remed.vocabCompleted && remed.vocabCompleted[book.id]) ok.add(key);
      });
    });
    return { done: ok.size, total: total.size };
  }
  function classCorpus(cls) {
    var fold = compactDetails("📚 Corpus de la classe", "pb-class-corpus", cls.id + ":a-vocab", state.folded);
    fold.append(C.renderVocabularyAssignment(cls, function (id, assigned) {
      if (state.classId !== cls.id) return;
      state.classVocab = (state.classVocab || []).filter(function (book) { return book !== id; });
      if (assigned) state.classVocab.push(id);
    }));
    return fold;
  }
  function recordCriterion(criteria, key, rows) {
    var set = criteria[key] || (criteria[key] = new Set());
    rows.forEach(function (row) { set.add(row); });
  }
  function studentFilter(sec, rows, filters, current, keep, onChange) {
    var label = mk("label", "pb-filter-control", "Filtrer par"), select = mk("select");
    filters.forEach(function (f) {
      var n = rows.filter(function (r) { return keep(r, f[0]); }).length;
      select.append(new Option(f[1] + " (" + n + ")", f[0]));
    });
    select.value = current;
    select.onchange = function () { onChange(select.value); };
    label.append(select);
    sec.querySelector(".pb-h").append(label);
  }
  var FILTERS = [["all", "Tous les élèves"], ["late", "En difficulté"], ["ahead", "En avance"], ["idle", "Pas venus"], ["allo", "Apprennent le français"],
    ["a-gift", "Cadeaux à remettre"], ["a-asg", "Exercices donnés"], ["a-conf", "Confusions"], ["a-rec", "Lectures à écouter"], ["a-flu", "Fluence à mesurer ou à vérifier"], ["a-block", "Élèves bloqués"], ["a-review", "Vocabulaire à réviser"]];
  function keep(r, f) { return f === "all" || (f === "late" && r.color === "red") || (f === "ahead" && r.ahead && !r.inactive) || (f === "idle" && r.inactive) || (f === "allo" && r.allo); }
  /* Carte d'un élève (tour de contrôle, lot 2 du 07/12/2026) : où il en est, et la chose la plus importante qui l'attend */
  var ACT = lecDict({ P: ["🖼️", "phono", "J’entends"], L: ["👂", "listen", "J’écoute"], W: ["✏️", "write", "J’écris"], R: ["📖", "read", "Je lis"], C: ["🧩", "compr", "Je comprends"], V: ["🗂️", "vocab", "J’apprends des mots"], D: ["✂️", "decomp", "Je décompose"], I: ["🧠", "infer", "J’infère"], B: ["🚀", "debut", "J’entends le début"], F: ["🏁", "fin", "J’entends la fin"], X1: ["🧩", "", "Je résous"], X2: ["⚖️", "", "Je compare"], X3: ["📏", "", "Je place"], U: ["✍️", "ductus", "Je trace la lettre"], H: ["📝", "homo", "Je distingue les homophones"] });
  function whereText(r) {
    if (trackOf(r.s.id) === "gs") return "Parcours GS · les lettres";
    if (r.idle === null) return "Pas encore commencé";
    if (!r.next) return "Tous les sons validés 🎉" + (r.suite ? " · à poursuivre : " + ACT.I + " (série " + (r.suite.card.next + 1) + " sur " + r.suite.card.total + ")" : "");
    return "son « " + soundName(r.next.id) + " » · " + ACT[r.next.act];
  }
  function topConf(r) {
    var best = null;
    Object.keys(r.conf).forEach(function (k) { var pk = pairKey(k), v = Number(r.conf[k]) || 0; if (pk && v >= 2 && (!best || v > best.n)) best = { pk: pk, n: v }; });
    return best;
  }
  /* alertes d'un élève, de la plus urgente à la moins urgente : [classe, texte, précision] */
  function kidAlerts(r) {
    var a = [], cf = topConf(r);
    if (r.recs) a.push(["rec", "🎧 lecture à écouter" + (r.recTabs.length ? " · tablette " + r.recTabs.join(", ") : ""), "Une lecture enregistrée attend votre écoute"]);
    if (r.blocked && !r.inactive) a.push(["block", "⚠️ bloqué sur « " + soundName(r.cur.id) + " »", "Beaucoup d’erreurs, ou plusieurs lectures sans réussite"]);
    if (r.gsHelp && !r.inactive) a.push(["block", "⚠️ en difficulté dans les lettres", "Parcours GS : plusieurs séries sans réussite sur l’étape en cours"]);
    if (r.calc && r.calc.stuck && !r.calc.inactive) a.push(["cblock", "⚠️ bloqué en calcul", r.calc.stuck]);
    if (r.fluChecks.length || r.legacyFlu) a.push(["flu", "⚡ fluence à mesurer", "Une lecture d’une minute est à mesurer ou à vérifier"]);
    if (r.gifts.length) a.push(["gift", "🎁 " + plur(r.gifts.length, "cadeau à remettre", "cadeaux à remettre"), "Acheté dans la boutique du Zoo"]);
    if (cf) a.push(["conf", "🔀 confond " + cf.pk, cf.n + " fois"]);
    if (r.asg && !asgState(r.asg, r.remed).ok) a.push(["asg", "🎯 exercice donné à faire", asgLabel(r.asg)]);
    if (r.inactive) a.push(["idle", "💤 " + (r.idle === null ? "jamais venu" : "pas venu depuis " + r.idle + " jours"), ""]);
    else if (r.late && !r.blocked) a.push(["late", "🐢 en retard sur la classe", LATE + " sons de retard ou plus sur l’élève du milieu de la classe"]);
    return a;
  }
  /* « à voir d'abord » : en difficulté, puis un geste attend l'enseignant (écouter, mesurer, remettre), puis un besoin repéré (confusion, exercice donné), puis pas venus, puis les autres */
  function kidRank(r) {
    var has = function (list) { return (r.alerts || []).some(function (x) { return list.indexOf(x[0]) >= 0; }); };
    return r.color === "red" || has(["cblock"]) ? 0 : has(["rec", "flu", "gift"]) ? 1 : has(["conf", "asg"]) ? 2 : r.inactive ? 3 : r.color === "yellow" ? 4 : 5;
  }
  /* « À aider » : besoin pédagogique (en difficulté, confusion repérée, exercice donné pas encore réussi) */
  function needsHelp(r) { return r.color === "red" || (r.alerts || []).some(function (x) { return x[0] === "conf" || x[0] === "asg" || x[0] === "cblock"; }); }
  var QUICK = [["all", "Tous"], ["help", "À aider"], ["live", "Sur le Zoo"], ["idle", "Pas venus"]];
  function sortPref(v) {
    try { if (v) localStorage.setItem("zoo_classe_tri", v); return localStorage.getItem("zoo_classe_tri") === "az" ? "az" : "first"; } catch (e) { return v || "first"; }
  }
  function matrix(rows, criteria) {
    var sec = section("🧒 Les élèves · " + rows.length, null);
    sec.classList.add("pb-students");
    /* « Ajouter un élève » près du titre de la liste (avant : dans le menu ⋯ de la classe) */
    if (C.openClassForm && state.cls) {
      var addKid = mk("button", "secondary pb-addkid", "🧒 Ajouter un élève"); addKid.type = "button";
      addKid.onclick = function () { C.openClassForm("ajout", state.cls); };
      sec.firstChild.append(addKid);
    }
    rows.forEach(function (r) { r.alerts = kidAlerts(r); });
    function matches(r, f) { return f === "help" ? needsHelp(r) : f === "live" ? online(r) : keep(r, f) || (criteria[f] && criteria[f].has(r)); }
    var bar = mk("div", "pb-quick"), chips = mk("div", "pb-chips"), more = mk("select", "pb-more"), sort = mk("button", "pb-sort"); sort.type = "button";
    more.setAttribute("aria-label", "Autres filtres");
    function setFilter(v) { state.filter = v; paint(); }
    QUICK.forEach(function (f) {
      var b = mk("button", "pb-chip"); b.type = "button"; b.dataset.f = f[0]; b.onclick = function () { setFilter(f[0]); }; chips.append(b);
    });
    more.onchange = function () { if (more.value) setFilter(more.value); };
    sort.onclick = function () { sortPref(sortPref() === "az" ? "first" : "az"); paint(); };
    bar.append(chips, more, sort);
    var list = mk("div", "pb-kids");
    LIVE.rows = rows; LIVE.ids = rows.map(function (r) { return r.s.id; });
    function paint() {
      list.replaceChildren();
      var quick = QUICK.some(function (f) { return f[0] === state.filter; });
      Array.prototype.forEach.call(chips.children, function (b, i) {
        var f = QUICK[i]; b.textContent = f[1] + " " + rows.filter(function (r) { return matches(r, f[0]); }).length;
        b.classList.toggle("on", state.filter === f[0]); b.setAttribute("aria-pressed", String(state.filter === f[0]));
      });
      more.replaceChildren(new Option("Autres filtres…", ""));
      FILTERS.forEach(function (f) {
        if (f[0] === "all" || f[0] === "idle") return;
        more.append(new Option(f[1] + " (" + rows.filter(function (r) { return matches(r, f[0]); }).length + ")", f[0]));
      });
      more.value = quick ? "" : state.filter; more.classList.toggle("on", !quick);
      var az = sortPref() === "az";
      sort.textContent = az ? "Tri : A → Z" : "Tri : à voir d’abord"; sort.title = "Changer l’ordre des élèves";
      var shown = rows.filter(function (r) { return matches(r, state.filter); });
      shown.sort(function (a, b) { return (az ? 0 : kidRank(a) - kidRank(b)) || String(a.s.nickname).localeCompare(b.s.nickname); });
      if (!shown.length) list.append(mk("p", "muted", "Aucun élève dans ce filtre."));
      var dots = { red: "🔴", yellow: "🟡", green: "🟢", idle: "⚪" };
      shown.forEach(function (r) {
        var b = mk("button", "pb-kid c-" + r.color); b.type = "button"; b.title = "Voir la fiche de " + r.s.nickname;
        var top = mk("span", "pb-ktop"); top.append(mk("span", "pb-dot", dots[r.color]), mk("span", "pb-kname", r.s.nickname));
        if (trackOf(r.s.id) === "gs") { var tg = mk("span", "pb-gs", "GS"); tg.title = "Parcours de lecture : GS (les lettres)"; top.append(tg); }
        /* Tuile allégée (demandé par Gabriel le 08/12/2026) : trois barres de progression (Lecture, Calcul, Vocabulaire) au lieu des lignes de texte ;
           le détail (son et activité en cours, étape de calcul) est dans la bulle au survol et dans la fiche de l'élève. */
        b.append(top, sessLine(r));
        var kb = mk("span", "pb-kbars"), nowB = new Date();
        /* élève en GS : la barre mesure les étapes du parcours GS (14/12/2026, demandé par Gabriel) ; passé en CP, il retrouve la barre des sons */
        var gsb = trackOf(r.s.id) === "gs" ? gsSum(r) : null;
        if (gsb && gsb.sm.total) kb.append(kbar("📖", "Lecture (parcours GS)", gsb.sm.done, gsb.sm.total, expected(gsb.sm.total, nowB), gsb.sm.item ? "en cours : " + gsb.D.stepLabel(gsb.sm.item.step, gsb.sm.item.comp) : "toutes les lettres sont validées", "étapes des lettres validées"));
        else if (trackOf(r.s.id) === "gs") kb.append(mk("span", "pb-kwhere", "📖 Parcours GS · les lettres"));
        else kb.append(kbar("📖", "Lecture", r.nValid, r.total, expected(r.total, nowB), whereText(r), "sons validés"));
        if (r.calc) {
          if (r.calc.total) kb.append(kbar("➕", r.calc.gs ? "Calcul (parcours GS)" : "Calcul", r.calc.done, r.calc.total, typeof r.calc.exp === "number" ? r.calc.exp : expected(r.calc.total, nowB), "prochaine étape : " + r.calc.where, "étapes réussies"));
          else kb.append(mk("span", "pb-kwhere", "➕ " + r.calc.where));
        }
        var vc = vocabCount(r.p || {});
        if (vc.total) kb.append(kbar("🗂️", "Vocabulaire", vc.done, vc.total, expected(vc.total, nowB), "", "mots appris"));
        var isc = window.ZooInfer ? ZooInfer.score((r.p || {}).infer) : null;
        if (isc && isc.done) kb.append(kbar("🧠", "Inférences", isc.ok, isc.total, inferTarget(nowB), isc.done + " histoires écoutées", "histoires réussies"));
        if (trackOf(r.s.id) === "cp") kb.append(janLine(r));
        b.append(kb);
        if (r.alerts.length) {
          var al = mk("span", "pb-kalert k-" + r.alerts[0][0], r.alerts[0][1]);
          al.title = r.alerts.map(function (x) { return x[1] + (x[2] ? " (" + x[2] + ")" : ""); }).join("\n");
          if (r.alerts.length > 1) al.append(mk("b", "pb-kplus", "+" + (r.alerts.length - 1)));
          b.append(al);
        }
        r.liveShown = online(r);
        if (r.liveShown) { b.classList.add("is-live"); b.append(liveChip(r, true)); }
        b.onclick = function (e) { state.janOpen = e.target.closest(".pb-jan") ? r.s.id : null; openDetail(r.s.id); };
        list.append(b);
      });
    }
    state.paint = paint;
    var legend = mk("details", "pb-legend"); legend.append(mk("summary", "muted", "Que veulent dire les couleurs ?"),
      mk("p", "muted", "🔴 en difficulté (bloqué, ou " + LATE + " sons de retard sur l’élève du milieu de la classe) · 🟡 avance normalement · 🟢 en avance de " + AHEAD + " sons ou plus · ⚪ pas venu depuis " + INACTIVE_DAYS + " jours · 📱 en bleu : sur le Zoo en ce moment (mis à jour chaque minute). Sous le prénom, les barres : 📖 sons validés en Lecture, ➕ étapes réussies en Calcul, 🗂️ mots appris en Vocabulaire. Barre pleine = le programme de l’année ; le petit trait = ce qui est attendu aujourd’hui ; vert = au niveau, orange = un peu en dessous, rouge = loin. Puis ce qui vous attend pour lui. Touchez un élève pour voir le détail."));
    sec.append(bar, list, legend);
    /* « Changer le niveau de parcours de certains élèves » retiré (10/12/2026, demandé par Gabriel : doublon de Pédagogie › Parcours des élèves › Niveau) */
    paint();
    return sec;
  }
  function whenText(r) { return r.idle === null ? "jamais venu" : r.idle <= 0 ? "aujourd’hui" : r.idle === 1 ? "hier" : "il y a " + r.idle + " jours"; }
  function line(r, repaint) {
    var dot = { red: "🔴", yellow: "🟡", green: "🟢", idle: "⚪" }[r.color];
    var d = mk("div", "pb-row c-" + r.color); d.dataset.sid = r.s.id;
    var who = mk("div", "pb-who");
    who.append(mk("span", "pb-dot", dot), mk("strong", null, r.s.nickname));
    var al = mk("button", "pb-allo" + (r.allo ? " on" : ""), "🌍"); al.type = "button";
    al.title = r.allo ? "Élève qui apprend le français (toucher pour retirer)" : "Marquer : élève qui apprend le français";
    al.setAttribute("aria-label", al.title);
    al.setAttribute("aria-pressed", String(r.allo));
    al.onclick = function () {
      var i = window.pedaAllo.indexOf(r.s.id);
      if (i >= 0) window.pedaAllo.splice(i, 1); else window.pedaAllo.push(r.s.id);
      r.allo = i < 0;
      if (C.queueSave) C.queueSave("pedaSave");
      repaint();
    };
    who.append(al);
    if (trackOf(r.s.id) === "gs") { var gsP = mk("span", "pb-gs", "GS"); gsP.title = "Parcours de lecture : GS (les lettres)"; who.append(gsP); }
    var time = mk("div", "pb-time", r.secs ? Math.round(r.secs / 60) + " min" : "0 min"); time.title = "Temps de travail sur 7 jours";
    var prog = mk("div", "pb-prog");
    var pbar = mk("div", "pb-bar"), fill = document.createElement("i");
    fill.style.width = (r.total ? Math.round(r.nValid * 100 / r.total) : 0) + "%"; pbar.append(fill);
    pbar.setAttribute("role", "img"); pbar.setAttribute("aria-label", r.nValid + " sons validés sur " + r.total);
    var txt;
    if (r.idle === null) txt = "Pas encore commencé";
    else if (!r.cur) txt = "Tous les sons validés 🎉";
    else txt = "Son « " + soundName(r.cur.id) + " » · " + (r.blocked ? (r.err !== null && r.answers >= 6 ? "bloqué (" + r.err + " % d’erreurs)" : "bloqué (" + r.readTries + " lectures sans réussite)") : "en cours");
    prog.append(pbar, mk("small", null, r.nValid + " " + (r.nValid > 1 ? "sons validés" : "son validé") + " sur " + r.total + " · " + txt));
    /* pastilles : dernière venue, lectures à écouter, peut s’enregistrer, exercice donné */
    var chips = mk("div", "pb-tags");
    chips.append(mk("span", "pb-tag" + (r.inactive ? " warn" : ""), "🕒 " + whenText(r)));
    if (r.fluChecks.length || r.legacyFlu) chips.append(mk("span", "pb-tag alert", "⚡ Fluence à suivre"));
    if (r.recs) chips.append(mk("span", "pb-tag alert", "🎧 " + plur(r.recs, "lecture à écouter", "lectures à écouter") + (r.recTabs.length ? " · 📱 " + r.recTabs.join(", ") : "")));
    else if (r.canRec) { var cr = mk("span", "pb-tag next", "🎙 Peut enregistrer sa lecture"); cr.title = "Réussi en entraînement : " + r.s.nickname + " peut s’enregistrer (« 🎙 Je m’enregistre » dans son Zoo) pour gagner sa médaille 🏅."; chips.append(cr); }
    (r.asgs || []).forEach(function (a) { var ast = asgState(a, r.remed); chips.append(mk("span", "pb-tag " + (ast.ok ? "ok" : "asg"), "🎯 " + asgLabel(a) + " · " + asgStatusText(a, r.remed))); });
    prog.append(chips);
    var flu = mk("div", "pb-flu", r.flu ? Math.round(Number(r.flu.mclm)) + "/min" : "—");
    flu.title = r.flu ? "Dernière lecture validée : " + Math.round(Number(r.flu.mclm)) + " " + (r.flu.k === "s" ? "syllabes lues" : "mots lus") + " par minute (" + ({ s: "syllabes", m: "mots", t: "texte" }[r.flu.k] || "lecture") + ")" : "Aucune lecture validée pour l’instant";
    var open = !!state.open[r.s.id];
    var act = mk("button", "pb-see pb-detail-btn" + (open ? " on" : ""), open ? "▲ Masquer" : "▼ Détails"); act.type = "button"; act.title = "Résultats de " + r.s.nickname;
    act.setAttribute("aria-expanded", String(open));
    act.onclick = function () { if (state.open[r.s.id]) delete state.open[r.s.id]; else state.open[r.s.id] = true; repaint(); };
    var btns = mk("div", "pb-btns"); btns.append(act);
    /* « Donner un exercice » : seulement pour ses propres élèves (le réglage est celui de l’enseignant de la classe) */
    if (C.currentUser && r.s.teacher_id === C.currentUser.id) {
      var asb = mk("button", "secondary pb-see pb-asb", "🎯 Insérer un exercice précis"); asb.type = "button";
      asb.title = "Insérer un exercice précis dans la mission de " + r.s.nickname + " (en tête de sa mission jusqu’à réussite, 3 au plus)";
      asb.setAttribute("aria-expanded", "false");
      asb.onclick = function () {
        var nx = d.nextElementSibling;
        if (nx && nx.classList.contains("pb-assign")) { nx.remove(); asb.setAttribute("aria-expanded", "false"); return; }
        d.parentNode.insertBefore(assignEditor(r, repaint), d.nextSibling); asb.setAttribute("aria-expanded", "true");
      };
      btns.append(asb);
    }
    d.append(who, time, prog, flu, btns);
    return d;
  }
  /* Détail d’un élève, sous sa ligne : les cartes d’enseignants.html (studentDetail) */
  function detail(r) {
    var w = mk("div", "pb-detail"); w.dataset.sid = r.s.id;
    var m = mk("p", "msg pb-dmsg"); m.setAttribute("role", "status");
    if (state.flash && state.flash.id === r.s.id) { m.textContent = state.flash.text; m.classList.toggle("err", !!state.flash.err); state.flash = null; }
    w.append(m);
    var fa = mk("div", "pd-actions pb-dacts");
    if (C.pdfMake) {
      var fi = mk("button", "secondary pb-see", "📄 Fiche de suivi (PDF)"); fi.type = "button"; fi.title = "Fiche de suivi de " + r.s.nickname + " à imprimer : toile des 7 compétences";
      fi.onclick = function () { makeFiches([r], state.cls, fi, "fiche-suivi-" + (C.pdfSlug(r.s.nickname) || "eleve")); };
      fa.append(fi);
    }
    /* Un seul endroit par élève : renommer, suspendre, supprimer (et, pour l'admin, changer de classe) sont ici, dans « ⋯ » */
    if (C.studentActions && (C.currentRole === "admin" || r.s.teacher_id === C.currentUser.id)) {
      fa.append(C.studentActions(r.s, function (text, err) {
        if (err) { m.textContent = text; m.classList.add("err"); return; }
        if (window.ZooPedaCtx) C = window.ZooPedaCtx();
        var still = (C.allStudents || []).some(function (x) { return x.id === r.s.id && !x.ghosted_at && x.class_id === state.classId; });
        if (still) state.flash = { id: r.s.id, text: text, err: false }; else { delete state.open[r.s.id]; state.notice = text; }
        render();
      }));
    }
    if (fa.children.length) w.append(fa);
    w.append(trackBox(r));
    if (trackOf(r.s.id) === "gs" || (r.p && r.p.gs && r.p.gs.series && r.p.gs.series.length)) w.append(gsCard(r));
    if (!C.studentDetail) return w;
    w.append(C.studentDetail(r.s, r.row, function (text, err, reload) {
      if (reload) { state.flash = { id: r.s.id, text: text, err: err }; render(); return; }
      m.textContent = text; m.classList.toggle("err", !!err);
    }));
    return w;
  }
  /* ===== Parcours GS / CP / CE1 (docs/parcours-gs) : réglage settings.tracks[élève] = {lecture:"gs"|"cp"} ; absent = CP ===== */
  window.pedaTracks = window.pedaTracks || {};
  /* dom = "lecture" (défaut) ou "calcul" ; settings.tracks[élève] = {lecture:"gs", calcul:"gs"} ; absent = CP */
  /* parcours prêts par matière : le CE1 n'existe pour l'instant qu'en calcul (docs/parcours-ce1) */
  var READY = { lecture: { gs: true, cp: true }, calcul: { gs: true, cp: true, ce1: true } };
  function trackOf(sid, dom) { var t = window.pedaTracks[sid], v = t && t[dom || "lecture"]; return v && v !== "cp" && READY[dom || "lecture"][v] ? v : "cp"; }
  function trkCls(v) { return v === "cp" ? "pb-cp" : v === "ce1" ? "pb-gs pb-ce1" : "pb-gs"; }
  function calcOn() { return !!window.CalcTeacher; }   /* le Zoo de Calcul n'est proposé qu'aux comptes qui y ont accès */
  function setTrack(sid, dom, to) {
    var t = window.pedaTracks[sid] || {};
    if (to === "cp") delete t[dom]; else t[dom] = to;
    if (Object.keys(t).length) window.pedaTracks[sid] = t; else delete window.pedaTracks[sid];
  }
  var DOM_NAME = { lecture: "lecture", calcul: "calcul" };
  /* Choix du parcours d'un élève (fiche Lecture et fiche Calcul). after : redessin (sinon celui de Ma classe Lecture) ; doms : domaines montrés */
  function trackBox(r, after, doms) {
    if (window.ZooPedaCtx) C = window.ZooPedaCtx();
    var box = mk("div", "pb-track pb-track2"), own = C.currentUser && r.s.teacher_id === C.currentUser.id;
    (doms || (calcOn() ? ["lecture", "calcul"] : ["lecture"])).forEach(function (dom) {
      var line = mk("div", "pb-trkline"), cur = trackOf(r.s.id, dom);
      line.append(mk("strong", null, "Parcours de " + DOM_NAME[dom] + " : "));
      [["gs", "GS"], ["cp", "CP"], ["ce1", READY[dom].ce1 ? "CE1" : "CE1 · à venir"]].forEach(function (o) {
        var b = mk("button", "pb-trk" + (cur === o[0] ? " on" : ""), o[1]); b.type = "button";
        b.setAttribute("aria-pressed", String(cur === o[0]));
        if (!READY[dom][o[0]] || !own) b.disabled = true;
        if (!own) b.title = "Seul l’enseignant de la classe peut changer le parcours";
        b.onclick = function () {
          if (cur === o[0]) return;
          setTrack(r.s.id, dom, o[0]);
          if (C.queueSave) C.queueSave("pedaSave");
          var text = "Parcours de " + DOM_NAME[dom] + " de " + r.s.nickname + " : " + o[1] + ". Ses résultats sont tous gardés.";
          if (after) after(text); else { state.flash = { id: r.s.id, text: text, err: false }; render(); }
        };
        line.append(b);
      });
      box.append(line);
    });
    return box;
  }
  /* « Niveau du parcours » d’UNE matière, pour la fiche et le parcours verrouillé d’un élève : seulement les niveaux prêts
     de cette matière (pas de CE1 en français), seulement cet élève (settings.tracks[élève][matière], même enregistrement que trackBox) ;
     l’autre matière, les autres élèves, le réglage de la classe, les progrès et les parcours personnalisés ne sont pas touchés. */
  function levelPick(r, dom, after) {
    if (window.ZooPedaCtx) C = window.ZooPedaCtx();
    var own = C.currentUser && r.s.teacher_id === C.currentUser.id, cur = trackOf(r.s.id, dom), name = dom === "calcul" ? "maths" : "français";
    var box = mk("div", "pb-lvl"), lab = mk("span", "pb-lvl-l", "Niveau du parcours"), grp = mk("div", "pb-lvl-g");
    box.dataset.dom = dom; grp.setAttribute("role", "group"); grp.setAttribute("aria-label", "Niveau du parcours de " + name + " de " + r.s.nickname);
    [["gs", "GS"], ["cp", "CP"], ["ce1", "CE1"]].forEach(function (o) {
      if (!READY[dom][o[0]]) return;
      var b = mk("button", "pb-lvl-b" + (cur === o[0] ? " on" : ""), o[1]); b.type = "button"; b.dataset.level = o[0];
      b.setAttribute("aria-pressed", String(cur === o[0]));
      if (!own) { b.disabled = true; b.title = "Seul l’enseignant de la classe peut changer le niveau"; }
      b.onclick = function () {
        if (cur === o[0] || !own) return;
        setTrack(r.s.id, dom, o[0]);
        if (C.queueSave) C.queueSave("pedaSave");
        var text = "Niveau du parcours de " + name + " de " + r.s.nickname + " : " + o[1] + ". Ses résultats et son autre matière sont gardés.";
        if (after) after(text); else { state.flash = { id: r.s.id, text: text, err: false }; render(); }
      };
      grp.append(b);
    });
    box.append(lab, grp);
    return box;
  }
  function gsReadingRoute(r, g) {
    var D = window.ZooGSData, cfg = D.config(window.pedaGsCfg), diagnostic = D.diagnosticState(g.diagnostic), st = D.lecState(g.lecture);
    var paths = window.pedaPaths && window.pedaPaths.gs;
    var chosen = exo().pathFor(paths, r.s.id, r.s.class_id, D.LECTURE_ACTS, null);
    var plan = D.lecturePlan(cfg, r.s.nickname, diagnostic, st, D.lecturePlanClean(g.pathPlan), chosen), from = plan && plan.from;
    var E = window.ZooEtapes, et = E && D.etapesView ? E.stateClean(g.etapes) : null, items = D.lecturePlanItems(D.path(cfg, r.s.nickname, diagnostic, chosen), from);
    return { cfg: cfg, diagnostic: diagnostic, st: st, chosen: chosen, from: from, et: et, items: et ? D.etapesView(items, et, st) : items };
  }
  /* Étapes réglées (Catalogue › Régler cette étape) : pour chaque palier, « pas encore travaillé », « à revoir » ou « acquis » — une réussite ne vaut
     que pour le palier joué, dans l’écriture jouée ; sortir d’une étape ne valide rien. Rien si la classe ou l’élève a un parcours personnalisé. */
  function gsEtapesBox(r, route) {
    var D = window.ZooGSData, E = window.ZooEtapes;
    if (!E || !route.et || Array.isArray(route.chosen)) return null;
    var plans = D.etapeAll(route.cfg, r.s.nickname).filter(function (P) { return route.et.steps[P.key]; }); if (!plans.length) return null;
    var box = mk("div", "pb-gset"), no = route.et.s.n, LAB = { nouveau: "⚪ pas encore travaillé", revoir: "🟡 à revoir", acquis: "✅ acquis" };
    box.dataset.gsEtapes = "";
    box.append(mk("p", "muted", "Étapes réglées · " + plur(no, "séance faite", "séances faites")));
    plans.forEach(function (P) {
      var sst = route.et.steps[P.key], sum = E.summary(P.plan, sst, D.ETAPE), sec = mk("div", "pb-gset-step");
      sec.dataset.gsEtape = P.key;
      sec.append(mk("b", null, (P.key === "prenom" ? "Lettres du prénom" : /^g[0-9]+$/.test(P.groupId) ? "Groupe " + (route.cfg.groups.indexOf(P.key) + 1) : "Dernières lettres") + " (" + P.letters.join(" ") + ")"), mk("span", "muted", sst.out ? (sst.by === "passe" ? " · étape passée sans validation" : " · étape terminée") : " · étape en cours"));
      var ul = mk("ul");
      sum.forEach(function (x) {
        var it = x.item, li = mk("li"), st = x.status, t = (it.kind === "rev" ? "Révision · " : "Obligatoire · ") + D.etapeLabel(it) + " : ";
        var live = P.items.filter(function (y) { return y.item.id === it.id; })[0], usable = live && D.diagStep(live.comp, { key: live.step.key, targets: live.step.targets.slice(), group: live.step.group }, route.diagnostic);
        li.dataset.gsItem = it.id; li.dataset.status = st;
        if (D.ETAPE.bank && D.ETAPE.bank[it.act]) { li.dataset.status = "banque"; li.textContent = "Dans cette étape · " + D.etapeLabel(it) + " : activité à part, avec sa propre progression (détail dans la carte de l’activité)"; }
        else if (st !== "acquis" && it.kind === "must" && !usable) { li.dataset.status = "dispense"; li.textContent = t + "➖ lettres déjà reconnues au défi (rien à travailler)"; }
        else li.textContent = t + LAB[st] + (st === "acquis" ? " le " + new Date(x.val).toLocaleDateString("fr-FR") + (x.tg ? " (" + x.tg.split("").join(" ") + ")" : "")
          : (st === "revoir" ? " · " + plur(x.n, "série", "séries") + (x.ok ? ", " + x.ok + " réussie" + (x.ok > 1 ? "s" : "") + " sur " + it.need : "") + (x.aid ? " · 🤝 aide" : "") : "")
            + (it.kind === "rev" && x.at ? " · " + (x.at <= no + 1 ? "à la prochaine séance" : "prévue à la séance " + x.at) : it.kind === "rev" ? " · après la sortie de l’étape" : sst.out ? " · plus imposé" : ""));
        if (x.old) li.append(mk("small", "muted", " · une ancienne réussite (autre contenu) est gardée dans l’historique, pas reportée"));
        ul.append(li);
      });
      sec.append(ul); box.append(sec);
    });
    return box;
  }
  /* Suivi GS « Les lettres » : paliers validés, palier en cours, aide, dernières séries */
  function gsCard(r) {
    var D = window.ZooGSData, card = mk("div", "pb-gscard"), g = (r.p && r.p.gs) || {};
    if (!D) return card;
    var route = gsReadingRoute(r, g), diagnostic = route.diagnostic, items = route.items, st = route.st;
    var series = Array.isArray(g.series) ? g.series.filter(function (x) { return x && D.COMP[x.c || "cap"]; }) : [], sm = D.pathSummary(st, items, series), cur = sm.item;
    var label = { nouveau: "pas encore commencé", en_cours: "en cours", maitrise: "toutes les lettres sont validées", difficulte: "en difficulté" }[sm.status];
    card.append(mk("h4", null, "🔤 Les lettres (parcours GS)"));
    if (diagnostic.done) {
      var recognized = Object.keys(diagnostic.answers).filter(function (letter) { return diagnostic.answers[letter] > 0; });
      card.append(mk("p", "muted", "Défi terminé · " + plur(recognized.length, "majuscule repérée", "majuscules repérées")));
    }
    card.append(mk("p", null, sm.done + " étape" + (sm.done > 1 ? "s" : "") + " validée" + (sm.done > 1 ? "s" : "") + " sur " + sm.total + " · " + label));
    var bar = mk("div", "pb-bar"), fill = mk("i"); fill.style.width = sm.pct + "%"; bar.append(fill); card.append(bar);
    var eb = gsEtapesBox(r, route); if (eb) card.append(eb);
    if (cur && cur.step.plan) card.append(mk("p", "muted", "En cours : " + D.stepLabel(cur.step, cur.comp) + " (" + cur.step.targets.join(" ") + ")"));
    else if (cur) { var cs = st[cur.comp]; card.append(mk("p", "muted", "En cours : " + D.stepLabel(cur.step, cur.comp) + " (" + cur.step.targets.join(" ") + ")" + (cs.ok ? " · " + cs.ok + " série réussie sur " + route.cfg[cur.comp].series : "") + (cs.aid ? " · 🤝 aide activée" : ""))); }
    /* une ligne par activité : étapes validées / total */
    var acts = mk("ul", "pb-gsacts");
    D.COMPS.lecture.forEach(function (k) {
      var its = items.filter(function (x) { return x.comp === k.id; }); if (!its.length) return;
      var n = its.filter(function (x) { return st[k.id].val[x.step.key]; }).length;
      acts.append(mk("li", null, (n === its.length ? "✅ " : n ? "🟡 " : "⚪ ") + k.nom + " : " + n + " / " + its.length));
    });
    card.append(acts);
    var det = mk("details", "pb-gsdet"); det.append(mk("summary", null, "Voir le détail"));
    var vals = items.filter(function (x) { return st[x.comp].val[x.step.key]; });
    if (vals.length) { var ul = mk("ul"); /* séries terminées jusqu’à la validation : prouvé seulement si le journal des séries (60 dernières) n’a jamais été coupé et contient la série qui a validé */
      var whole = (Array.isArray(g.series) ? g.series.length : 0) < 60;
      vals.forEach(function (x) {
        var at = Number(st[x.comp].val[x.step.key]) || 0, mine = series.filter(function (z) { return (z.c || "cap") === x.comp && z.k === x.step.key; }), n = mine.filter(function (z) { return Number(z.ts) <= at; }).length;
        var okT = whole && at > 0 && mine.some(function (z) { return Number(z.ts) === at; });
        ul.append(mk("li", null, "✅ " + D.stepLabel(x.step, x.comp) + " (" + x.step.targets.join(" ") + ") — " + new Date(st[x.comp].val[x.step.key]).toLocaleDateString("fr-FR") + " · " + (okT ? "validée en " + n + " " + plw(n, "série", "séries") : "Historique incomplet")));
      }); det.append(ul); }
    var last = series.slice(-8).reverse();
    if (last.length) { var ul2 = mk("ul"); last.forEach(function (x) { ul2.append(mk("li", null, (x.ok ? "✓ " : "✗ ") + (D.COMP[x.c || "cap"] || {}).court + " · " + x.g + "/" + x.q + (x.aid ? " avec aide" : "") + " — " + new Date(x.ts).toLocaleDateString("fr-FR") + " " + new Date(x.ts).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }))); }); det.append(mk("p", "muted", "Dernières séries :"), ul2); }
    else det.append(mk("p", "muted", "Aucune série pour l’instant."));
    card.append(det);
    return card;
  }
  function gsSum(r) {
    var D = window.ZooGSData; if (!D) return null;
    var g = (r.p && r.p.gs) || {}, route = gsReadingRoute(r, g), items = route.items, st = route.st, series = Array.isArray(g.series) ? g.series : [];
    return { D: D, st: st, series: series, sm: D.pathSummary(st, items, series) };
  }
  /* ===== Changement de parcours de plusieurs élèves à la fois (cahier 3.2, étape D) : cases à cocher, parcours visé, confirmation.
     Seulement ses propres élèves ; les élèves non cochés ne changent pas ; aucun résultat effacé (progress.gs et les résultats CP restent). ===== */
  state.bulk = { sel: {}, to: "gs", scope: null };
  function trackBulk(rows, afterBulk, scope) {
    if (window.ZooPedaCtx) C = window.ZooPedaCtx();
    var own = (rows || []).filter(function (r) { return C.currentUser && r.s.teacher_id === C.currentUser.id; })
      .sort(function (a, b) { return String(a.s.nickname).localeCompare(b.s.nickname); });
    if (!own.length) return null;
    var B = state.bulk, key = scope || state.classId;
    if (B.scope !== key) { B.scope = key; B.sel = {}; }
    var box = compactDetails("🔀 Changer le niveau de parcours de certains élèves", "pb-bulk", key + ":bulk", state.folded);
    var body = mk("div", "pb-bulk-body"), msg = mk("p", "msg"); msg.setAttribute("role", "status");
    function paint() {
      body.replaceChildren();
      var doms = calcOn() ? ["lecture", "calcul"] : ["lecture"];
      function cellKey(r, d) { return r.s.id + ":" + d; }
      function selections() {
        var picked = [];
        own.forEach(function (r) {
          doms.forEach(function (d) { if (B.sel[cellKey(r, d)]) picked.push({ student: r, domain: d }); });
        });
        return picked;
      }
      var tools = mk("div", "pb-bulk-tools"), none = mk("button", "secondary", "Tout décocher");
      doms.forEach(function (d) {
        var all = mk("button", "secondary", "Tout cocher en " + DOM_NAME[d]); all.type = "button";
        all.onclick = function () { own.forEach(function (r) { B.sel[cellKey(r, d)] = true; }); paint(); };
        tools.append(all);
      });
      none.type = "button"; none.onclick = function () { B.sel = {}; paint(); };
      tools.append(none);
      body.append(mk("p", "muted", "Cochez " + (doms.length === 2 ? "Lecture ou Calcul pour chaque élève" : "les élèves") + ", puis choisissez le nouveau parcours. Les résultats sont conservés."), tools);
      var grid = mk("div", "pb-bulk-kids");
      own.forEach(function (r) {
        var card = mk("div", "pb-bulk-kid"), fields = mk("div", "pb-bulk-subjects");
        card.append(mk("strong", "pb-kname", r.s.nickname), fields);
        doms.forEach(function (d) {
          var lab = mk("label", "pb-bulk-subject"), cb = mk("input"), id = cellKey(r, d), track = trackOf(r.s.id, d);
          var subject = d === "lecture" ? "Lecture" : "Calcul";
          cb.type = "checkbox"; cb.checked = !!B.sel[id];
          cb.setAttribute("aria-label", subject + " — " + r.s.nickname);
          cb.onchange = function () { if (cb.checked) B.sel[id] = true; else delete B.sel[id]; count(); };
          lab.append(cb, mk("span", null, subject), mk("span", trkCls(track), track.toUpperCase()));
          fields.append(lab);
        });
        grid.append(card);
      });
      body.append(grid);
      var to = mk("div", "pb-track"), targets = {};
      to.append(mk("strong", null, "Nouveau parcours"));
      [["gs", "GS"], ["cp", "CP"], ["ce1", "CE1 · Calcul"]].forEach(function (o) {
        var b = mk("button", "pb-trk", o[1]); b.type = "button";
        b.onclick = function () { B.to = o[0]; count(); };
        targets[o[0]] = b; to.append(b);
      });
      body.append(to);
      var go = mk("button", "primary", ""); go.type = "button";
      var confirmBox = mk("div", "pb-bulk-confirm");
      function count() {
        var picked = selections(), eligible = picked.length ? picked.map(function (item) { return item.domain; }) : doms;
        if (!eligible.every(function (d) { return READY[d][B.to]; })) B.to = "cp";
        Object.keys(targets).forEach(function (level) {
          var button = targets[level], on = level === B.to;
          button.disabled = !eligible.every(function (d) { return READY[d][level]; });
          button.classList.toggle("on", on); button.setAttribute("aria-pressed", String(on));
        });
        var n = new Set(picked.map(function (item) { return item.student.s.id; })).size;
        go.textContent = "Passer " + plur(n, "élève", "élèves") + " en " + B.to.toUpperCase() + "…";
        go.disabled = !n; confirmBox.replaceChildren();
      }
      go.onclick = function () {
        var level = B.to, label = level.toUpperCase();
        var changes = selections().filter(function (item) { return trackOf(item.student.s.id, item.domain) !== level; });
        confirmBox.replaceChildren();
        if (!changes.length) { confirmBox.append(mk("p", "muted", "Les parcours cochés sont déjà en " + label + ".")); return; }
        var summary = doms.map(function (d) {
          var names = changes.filter(function (item) { return item.domain === d; }).map(function (item) { return item.student.s.nickname; });
          return names.length ? DOM_NAME[d] + " : " + names.join(", ") : "";
        }).filter(Boolean).join(" · ");
        confirmBox.append(mk("p", null, "Passer en " + label + " — " + summary + "."));
        var yes = mk("button", "primary", "✅ Oui, appliquer"), no = mk("button", "secondary", "Annuler"); yes.type = no.type = "button";
        no.onclick = function () { confirmBox.replaceChildren(); };
        yes.onclick = function () {
          changes.forEach(function (item) { setTrack(item.student.s.id, item.domain, level); });
          if (C.queueSave) C.queueSave("pedaSave");
          B.sel = {};
          state.bulkMsg = "✅ Parcours " + label + " appliqué — " + summary + ".";
          if (afterBulk) afterBulk(); else draw();
        };
        var row = mk("div", "pb-bulk-tools"); row.append(yes, no); confirmBox.append(row);
        yes.focus();
      };
      body.append(go, confirmBox);
      count();
    }
    paint();
    if (state.bulkMsg) { msg.textContent = state.bulkMsg; state.bulkMsg = null; box.open = true; }
    box.append(msg, body);
    return box;
  }
  /* ===== Réglages du parcours GS (Pédagogie › Les activités › Du parcours de GS) : settings.gs.lecture (gs-data.js config), enregistrés tout seuls.
     Rien n'est perdu quand on change : les validations restent rangées par activité et par étape (progress.gs). ===== */
  /* settings.gs = {lecture, calcul} : on ne remplace que la partie modifiée (la Lecture ne doit jamais effacer les réglages du Calcul, et inversement) */
  function gsPut(dom, val) {
    var g = window.pedaGsCfg && typeof window.pedaGsCfg === "object" ? JSON.parse(JSON.stringify(window.pedaGsCfg)) : {};
    if (val) g[dom] = val; else delete g[dom];
    window.pedaGsCfg = Object.keys(g).length ? g : undefined;
  }
  /* ===== Réglages du parcours GS du CALCUL (Pédagogie du Calcul › Les exercices › « Du parcours de GS ») : settings.gs.calcul, enregistrés tout seuls.
     Le serveur lit le seuil et le nombre de séries d'affilée de ces réglages (migration 20261209). ===== */
  function gsCalcSettings(host) {
    if (window.ZooPedaCtx) C = window.ZooPedaCtx();
    var D = window.ZooGSData; if (!host) return;
    host.replaceChildren();
    if (!D || !D.calcConfig) { host.append(mk("p", "muted", "Réglages indisponibles : actualisez la page.")); return; }
    var cfg = D.calcConfig(window.pedaGsCfg), msg = mk("p", "msg"); msg.setAttribute("role", "status");
    var save = mk("p", "save-state"); save.id = "gsCalcSave"; save.setAttribute("role", "status");
    function commit(text) { cfg = D.calcConfig({ calcul: cfg }); gsPut("calcul", JSON.parse(JSON.stringify(cfg))); if (C.queueSave) C.queueSave("gsCalcSave"); paint(); msg.textContent = text || ""; }
    function num(label, val, lo, hi, set) {
      var l = mk("div", "pb-gsnum"), i = mk("input"); i.type = "number"; i.min = lo; i.max = hi; i.value = val; i.inputMode = "numeric"; i.setAttribute("aria-label", label);
      i.onchange = function () { var v = Math.round(Number(i.value)); set(isFinite(v) && i.value !== "" ? Math.max(lo, Math.min(hi, v)) : val); commit(); };
      l.append(mk("span", null, label), i); return l;
    }
    function paint() {
      var keep = msg.textContent;
      host.replaceChildren();
      host.append(mk("p", "muted", "Pour les élèves en parcours GS de calcul. Les nombres arrivent par étapes : de 1 à 3, de 1 à 5, puis de 0 à 9 (le zéro est présenté avec un exemple). Pour chaque étape : les chiffres, l’ordre, compter, reconnaître un nombre sur les doigts (jusqu’à 10 au dernier palier), comparer, puis construire une collection. Une étape est validée après les séries réussies d’affilée demandées ; après deux séries ratées, l’aide s’active (une série aidée ne valide jamais)."));
      var acts = mk("div", "pb-gsacts-set");
      D.COMPS.calcul.forEach(function (k) {
        var c = cfg[k.id], card = mk("div", "pb-gsact" + (c.on ? "" : " off")), head = mk("label", "pb-gscheck"), cb = mk("input");
        cb.type = "checkbox"; cb.checked = c.on;
        cb.onchange = function () {
          var others = D.COMPS.calcul.some(function (o) { return o.id !== k.id && cfg[o.id].on; });
          if (!cb.checked && !others) { cb.checked = true; msg.textContent = "Gardez au moins une activité."; return; }
          c.on = cb.checked; commit();
        };
        head.append(cb, mk("strong", null, k.nom)); card.append(head);
        if (c.on) {
          var nums = mk("div", "pb-gsnums");
          if (c.props) {
            var ordre = k.act === "ordre", pi = mk("input"), pl2 = mk("div", "pb-gsnum"), lab = ordre ? "Nombres à ranger" : "Choix proposés";
            pi.type = "text"; pi.value = c.props.join(" "); pi.inputMode = "numeric"; pi.setAttribute("aria-label", lab);
            pi.onchange = function () { c.props = pi.value.split(/[^0-9]+/).filter(Boolean).map(Number); commit(); };
            pl2.title = ordre ? "Une étape par longueur (de 3 à 6 nombres)" : "Une étape par nombre de choix (de 2 à 4)";
            pl2.append(mk("span", null, lab), pi); nums.append(pl2);
          }
          /* activité rangée par le serveur avec une autre (k.wire : les doigts avec « Compter une collection ») : sa règle de réussite est celle de l’autre */
          if (k.wire) nums.append(num("Questions", c.questions, 4, 20, function (v) { c.questions = v; }));
          else nums.append(num("Questions", c.questions, 4, 20, function (v) { c.questions = v; }),
            num("Réussite (%)", c.seuil, 50, 100, function (v) { c.seuil = v; }),
            num("Séries d’affilée", c.series, 1, 4, function (v) { c.series = v; }));
          card.append(nums);
          if (k.wire) card.append(mk("p", "muted pb-gswire", "Réussite et séries d’affilée : celles de « " + D.CCOMP[k.wire].nom + " » (" + cfg[k.wire].seuil + " %, " + cfg[k.wire].series + " série" + (cfg[k.wire].series > 1 ? "s" : "") + ")."));
          if (k.id === "doigts") {
            var fl = mk("label", "pb-gscheck"), fc = mk("input"); fc.type = "checkbox"; fc.checked = c.flash;
            fc.onchange = function () { c.flash = fc.checked; commit(); };
            fl.append(fc, mk("span", null, "Ajouter les étapes « d’un coup d’œil » (les mains se cachent, l’élève peut les revoir sans pénalité)")); card.append(fl);
          }
          if (k.id === "compare") {
            var al = mk("label", "pb-gscheck"), ac = mk("input"); ac.type = "checkbox"; ac.checked = c.autant;
            ac.onchange = function () { c.autant = ac.checked; commit(); };
            al.append(ac, mk("span", null, "Ajouter une dernière étape « autant » (de 1 à 5)")); card.append(al);
          }
        }
        acts.append(card);
      });
      host.append(acts);
      var its = D.calcPath(cfg), ns = its.reduce(function (a, x) { return a + cfg[x.comp].series; }, 0);
      host.append(mk("p", "pb-gssum", "Avec ces réglages : " + its.length + " étapes, soit au moins " + ns + " séries réussies pour finir le parcours."));
      var pv = mk("div", "exercise-preview-actions"), sel = mk("select"); sel.setAttribute("aria-label", "Activité à visualiser");
      D.COMPS.calcul.filter(function (k) { return cfg[k.id].on; }).forEach(function (k) { sel.append(new Option(k.nom, k.id)); });
      var vb = mk("button", null, "Visualiser"); vb.type = "button";
      vb.onclick = function () { if (window.ZooExercisePreview) window.ZooExercisePreview("labo-calcul.html", { act: "gs", id: sel.value, settings: { gs: { calcul: JSON.parse(JSON.stringify(cfg)) } } }); };
      pv.append(sel, vb); host.append(pv);
      var rs = mk("button", "secondary", "↩️ Valeurs recommandées"); rs.type = "button";
      rs.onclick = function () { gsPut("calcul", null); cfg = D.calcConfig(null); if (C.queueSave) C.queueSave("gsCalcSave"); paint(); msg.textContent = "Valeurs recommandées rétablies. Les résultats des élèves sont gardés."; };
      host.append(rs, msg, save);
      msg.textContent = keep;
    }
    paint();
  }
  /* ===== Réglages du parcours CE1 du CALCUL (Pédagogie du Calcul › Les exercices › « Du parcours de CE1 ») : settings.ce1.calcul.nombres = étapes cochées
     (absent = toutes) ; la révision « jusqu'à 99 » est toujours proposée (déjà réussie au CP = pas refaite). Enregistré tout seul (docs/parcours-ce1).
     Tables de multiplication (16/12/2026) : settings.ce1.calcul.mult = {tables: [2, 5, 10…]} (absent = les douze ; liste vide = pas de multiplication) ;
     l’ordre reste toujours l’ordre validé (CalcEngine.MULT.order). Les deux réglages vivent côte à côte : changer l’un ne touche pas l’autre. ===== */
  function ce1CalcSettings(host) {
    if (window.ZooPedaCtx) C = window.ZooPedaCtx();
    var E = window.CalcEngine; if (!host) return;
    host.replaceChildren();
    if (!E || !E.CE1) { host.append(mk("p", "muted", "Réglages indisponibles : actualisez la page.")); return; }
    var all = E.CE1.nombres.map(function (l) { return l.id; }), msg = mk("p", "msg"), save = mk("p", "save-state"); msg.setAttribute("role", "status"); save.id = "ce1CalcSave"; save.setAttribute("role", "status");
    var allT = E.MULT ? E.MULT.order.slice() : [];
    function calc() { var c = window.pedaCe1Cfg && window.pedaCe1Cfg.calcul; return c && typeof c === "object" && !Array.isArray(c) ? c : {}; }
    function cur() { var c = calc().nombres; c = Array.isArray(c) ? c.filter(function (id) { return all.indexOf(id) >= 0; }) : []; return c.length ? c : all.slice(); }
    function curT() { return E.MULT ? E.multTables(calc().mult) : []; }   /* tables proposées, dans l’ordre validé */
    /* nums / tables : listes complètes, ou null = tout ; on ne garde que ce qui s’écarte du programme complet */
    function store(nums, tables) {
      var c = window.pedaCe1Cfg || {}, k = {};
      if (nums && nums.length !== all.length) k.nombres = nums;
      if (tables && tables.length !== allT.length) k.mult = { tables: tables };
      if (Object.keys(k).length) c.calcul = k; else delete c.calcul;
      window.pedaCe1Cfg = Object.keys(c).length ? c : undefined;
      if (C.queueSave) C.queueSave("ce1CalcSave");
    }
    function put(list) { store(list, curT()); }
    function putT(list) { store(cur(), list); }
    function paint() {
      var keep = msg.textContent, on = cur(), onT = curT();
      host.replaceChildren();
      host.append(mk("p", "muted", "Pour les élèves en parcours CE1 de calcul. 👂 Écouter jusqu’à 1 000 : la voix dit un nombre, l’élève touche son écriture en chiffres parmi 6. Programme de CE1 : « La centaine est abordée dès le début de la période 1 » ; « Au plus tard en période 2, les élèves travaillent avec des quantités et des nombres allant jusqu’à mille. » ✖️ Les tables de multiplication viennent à leur tour, une table après chaque étape de nombres. Les additions et soustractions du CE1 arrivent ensuite."));
      var ol = mk("ol", "calc-order"), rev = E.levelInfo("nombres", E.CE1.review), li0 = mk("li", "calc-step"), l0 = mk("label"), c0 = mk("input");
      c0.type = "checkbox"; c0.checked = true; c0.disabled = true; l0.append(c0, document.createTextNode(" " + rev.animal.e + " Révision : " + rev.label + " (toujours proposée, sautée si déjà réussie au CP)")); li0.append(l0); ol.append(li0);
      E.CE1.nombres.forEach(function (lv) {
        var li = mk("li", "calc-step"), lab = mk("label"), cb = mk("input"); cb.type = "checkbox"; cb.checked = on.indexOf(lv.id) >= 0;
        cb.onchange = function () {
          var next = all.filter(function (id) { return id === lv.id ? cb.checked : on.indexOf(id) >= 0; });
          if (!next.length) { cb.checked = true; msg.textContent = "Gardez au moins une étape."; return; }
          put(next); msg.textContent = ""; paint();
        };
        lab.append(cb, document.createTextNode(" " + lv.animal.e + " " + lv.label)); li.append(lab); ol.append(li);
      });
      host.append(mk("h4", null, "👂 Écouter jusqu’à 1 000 — étapes proposées"), ol);
      host.append(mk("p", "pb-gssum", "Avec ces réglages : " + (on.length + 1) + " étapes. Une étoile (une série réussie) ouvre l’étape suivante ; l’ordre suit toujours le programme."));
      var pv = mk("div", "exercise-preview-actions"), sel = mk("select"); sel.setAttribute("aria-label", "Étape à visualiser");
      on.forEach(function (id) { sel.append(new Option(E.levelInfo("nombres", id).label, id)); });
      var vb = mk("button", null, "Visualiser"); vb.type = "button";
      vb.onclick = function () { if (window.ZooExercisePreview) window.ZooExercisePreview("labo-calcul.html", { act: "nombres", id: sel.value, settings: { questions: 10, pass: 80, voice: true } }); };
      pv.append(sel, vb); host.append(pv);
      var rs = mk("button", "secondary", "↩️ Toutes les étapes"); rs.type = "button";
      rs.onclick = function () { put(null); paint(); msg.textContent = "Toutes les étapes sont proposées. Les résultats des élèves sont gardés."; };
      host.append(rs);
      /* ----- ✖️ Tables de multiplication : les tables proposées (ordre validé), l’aperçu d’une étape, le retour à toutes les tables ----- */
      if (E.MULT) {
        host.append(mk("h4", "ce1-mult-h", "✖️ Tables de multiplication — tables proposées"));
        host.append(mk("p", "muted", "Ordre des tables : × 1 (très court : multiplier par 1), puis 2, 10, 5, 3, 4, 8, 9, 6, 7, 11 et 12. Pour chaque table : la table dans l’ordre (en deux courtes séries), dans le désordre, le nombre qui manque, les deux nombres, puis une révision quelques jours plus tard. Séries de 6 à 8 questions, sans chronomètre ; une erreur revient plus tard dans la série. Chaque case du tableau de multiplication de l’élève se dévoile quand le calcul est su : deux réponses justes sans aide, dans deux séries différentes."));
        host.append(mk("p", "muted", "Sans parcours de maths réglé, les élèves de CE1 ont les tables. Si un parcours est réglé pour leur classe ou pour eux (Ma classe › Pilotage du parcours MATH), ajoutez-y le bloc « ✖️ Multiplication »."));
        var tl = mk("div", "ce1-tables"); tl.setAttribute("role", "group"); tl.setAttribute("aria-label", "Tables de multiplication proposées");
        allT.forEach(function (t) {
          var lab = mk("label", "ce1-table"), cb = mk("input"); cb.type = "checkbox"; cb.checked = onT.indexOf(t) >= 0; cb.setAttribute("data-table", String(t));
          cb.onchange = function () { putT(allT.filter(function (n) { return n === t ? cb.checked : onT.indexOf(n) >= 0; })); msg.textContent = ""; paint(); };
          lab.append(cb, document.createTextNode(" " + (t === 1 ? "× 1" : "Table de " + t))); tl.append(lab);
        });
        host.append(tl);
        var idsT = E.multLevels(calc().mult);
        host.append(mk("p", "pb-gssum", onT.length ? "Avec ces réglages : " + onT.length + " " + plw(onT.length, "table", "tables") + ", " + idsT.length + " étapes de multiplication. Les tables décochées ne sont plus proposées ; ce que les élèves ont déjà réussi est gardé." : "Aucune table cochée : pas de multiplication dans le parcours de CE1."));
        if (idsT.length) {
          var pvT = mk("div", "exercise-preview-actions"), selT = mk("select"); selT.setAttribute("aria-label", "Étape de multiplication à visualiser");
          onT.forEach(function (t) {
            var grp = document.createElement("optgroup"); grp.label = t === 1 ? "Multiplier par 1" : "Table de " + t;
            E.multStepsOf(t).forEach(function (id) { grp.append(new Option(E.levelInfo(E.MULT.act, id).label, id)); });
            selT.append(grp);
          });
          var vbT = mk("button", null, "Visualiser"); vbT.type = "button";
          vbT.onclick = function () { if (window.ZooExercisePreview) window.ZooExercisePreview("labo-calcul.html", { act: E.MULT.act, id: selT.value, mult: calc().mult || null, settings: { questions: 10, pass: 80, voice: true } }); };
          pvT.append(selT, vbT); host.append(pvT);
        }
        var rsT = mk("button", "secondary", "↩️ Toutes les tables"); rsT.type = "button";
        rsT.onclick = function () { putT(null); paint(); msg.textContent = "Toutes les tables sont proposées. Les résultats des élèves sont gardés."; };
        host.append(rsT);
      }
      host.append(msg, save);
      msg.textContent = keep;
    }
    paint();
  }
  function gsSettings(host) {
    if (window.ZooPedaCtx) C = window.ZooPedaCtx();
    var D = window.ZooGSData; if (!host) return;
    host.replaceChildren();
    if (!D) { host.append(mk("p", "muted", "Réglages indisponibles : actualisez la page.")); return; }
    var cfg = D.config(window.pedaGsCfg), msg = mk("p", "msg"); msg.setAttribute("role", "status");
    var save = mk("p", "save-state"); save.id = "gsSave"; save.setAttribute("role", "status");
    function commit(text) {
      cfg = D.config({ lecture: cfg });
      gsPut("lecture", JSON.parse(JSON.stringify(cfg)));
      if (C.queueSave) C.queueSave("gsSave");
      paint(); msg.textContent = text || "";
    }
    function num(label, val, lo, hi, set) {
      var l = mk("div", "pb-gsnum"), i = mk("input"); i.type = "number"; i.min = lo; i.max = hi; i.value = val; i.inputMode = "numeric"; i.setAttribute("aria-label", label);
      i.onchange = function () { var v = Math.round(Number(i.value)); set(isFinite(v) && i.value !== "" ? Math.max(lo, Math.min(hi, v)) : val); commit(); };
      l.append(mk("span", null, label), i); return l;
    }
    function paint() {
      var keep = msg.textContent;
      host.replaceChildren();
      host.append(mk("p", "muted", "Pour les élèves en parcours GS : ils reconnaissent les lettres, groupe par groupe, dans les activités cochées. Une étape est validée après les séries réussies d’affilée demandées."));
      /* 1. prénom */
      var pr = mk("label", "pb-gscheck"), pc = mk("input"); pc.type = "checkbox"; pc.checked = cfg.prenom;
      pc.onchange = function () { cfg.prenom = pc.checked; commit(); };
      pr.append(pc, mk("span", null, "Commencer par les lettres du prénom de l’élève")); host.append(pr);
      /* 2. groupes de lettres */
      host.append(mk("h3", null, "Groupes de lettres, dans l’ordre"));
      var gl = mk("ol", "pb-gsgroups");
      cfg.groups.forEach(function (g, i) {
        var li = mk("li"), inp = mk("input"); inp.type = "text"; inp.value = g; inp.maxLength = 26; inp.autocapitalize = "characters"; inp.spellcheck = false;
        inp.setAttribute("aria-label", "Groupe " + (i + 1));
        inp.onchange = function () {
          var l = D.letters(inp.value).join("");
          if (l.length < 2) { inp.value = g; msg.textContent = "Un groupe compte au moins 2 lettres."; return; }
          cfg.groups[i] = l;
          cfg.groups = cfg.groups.map(function (x, j) { if (j === i) return x; return D.letters(x).filter(function (c) { return l.indexOf(c) < 0; }).join(""); });
          commit("Groupe " + (i + 1) + " enregistré.");
        };
        var up = mk("button", "secondary", "↑"), dn = mk("button", "secondary", "↓"), del = mk("button", "secondary", "✕");
        up.type = dn.type = del.type = "button"; up.title = "Monter"; dn.title = "Descendre"; del.title = "Retirer ce groupe (ses lettres passent à la fin)";
        up.setAttribute("aria-label", "Monter le groupe " + (i + 1)); dn.setAttribute("aria-label", "Descendre le groupe " + (i + 1)); del.setAttribute("aria-label", "Retirer le groupe " + (i + 1));
        up.disabled = i === 0; dn.disabled = i === cfg.groups.length - 1; del.disabled = cfg.groups.length < 2;
        up.onclick = function () { var t = cfg.groups[i - 1]; cfg.groups[i - 1] = cfg.groups[i]; cfg.groups[i] = t; commit(); };
        dn.onclick = function () { var t = cfg.groups[i + 1]; cfg.groups[i + 1] = cfg.groups[i]; cfg.groups[i] = t; commit(); };
        del.onclick = function () { cfg.groups.splice(i, 1); commit(); };
        var line = mk("div"); line.append(inp, up, dn, del); li.append(line); gl.append(li);
      });
      host.append(gl);
      var used = cfg.groups.join(""), rest = Object.keys(D.LETTER_SAY).filter(function (c) { return used.indexOf(c) < 0; });
      var add = mk("button", "secondary", "+ Ajouter un groupe"); add.type = "button";
      add.disabled = rest.length < 2;
      add.onclick = function () { cfg.groups.push(rest.join("")); commit("Groupe ajouté avec les lettres restantes : modifiez-le si besoin."); };
      host.append(mk("p", "muted", rest.length ? "Lettres vues à la fin : " + rest.join(" ") : "Toutes les lettres sont dans un groupe."), add);
      /* 3. activités */
      host.append(mk("h3", null, "Activités"));
      var acts = mk("div", "pb-gsacts-set");
      D.COMPS.lecture.forEach(function (k) {
        var c = cfg[k.id], card = mk("div", "pb-gsact" + (c.on ? "" : " off")), head = mk("label", "pb-gscheck"), cb = mk("input");
        cb.type = "checkbox"; cb.checked = c.on;
        cb.onchange = function () {
          var others = D.COMPS.lecture.some(function (o) { return o.id !== k.id && cfg[o.id].on; });
          if (!cb.checked && !others) { cb.checked = true; msg.textContent = "Gardez au moins une activité."; return; }
          c.on = cb.checked; commit();
        };
        head.append(cb, mk("strong", null, k.nom)); card.append(head);
        if (c.on) {
          var nums = mk("div", "pb-gsnums"), ordre = k.act === "ordre";
          var pi = mk("input"); pi.type = "text"; pi.value = c.props.join(" "); pi.inputMode = "numeric";
          pi.onchange = function () { c.props = pi.value.split(/[^0-9]+/).filter(Boolean).map(Number); commit(); };
          var pl = mk("div", "pb-gsnum"); pi.setAttribute("aria-label", ordre ? "Lettres à ranger" : "Choix proposés"); pl.append(mk("span", null, ordre ? "Lettres à ranger" : "Choix proposés"), pi);
          pl.title = ordre ? "Nombre de lettres à ranger, un nombre par groupe (de 3 à 8)" : "Une étape par nombre de choix (de 2 à 8), par exemple 2 4 8 ou 2 3 5";
          nums.append(pl,
            num("Questions", c.questions, 4, 20, function (v) { c.questions = v; }),
            num("Réussite (%)", c.seuil, 50, 100, function (v) { c.seuil = v; }),
            num("Séries d’affilée", c.series, 1, 4, function (v) { c.series = v; }));
          card.append(nums);
        }
        acts.append(card);
      });
      host.append(acts);
      host.append(mk("p", "muted", "Les activités cochées ici servent de parcours par défaut. Pour changer le choix ou l’ordre d’une classe ou d’un élève, ouvrez Ma classe → Pilotage du parcours FRANÇAIS → GS · Lettres."));
      var its = D.path(cfg, ""), ns = its.reduce(function (a, x) { return a + cfg[x.comp].series; }, 0);
      host.append(mk("p", "pb-gssum", "Avec ces réglages : " + its.length + " étapes" + (cfg.prenom ? " (plus celles des lettres du prénom)" : "") + ", soit au moins " + ns + " séries réussies pour finir le parcours."));
      /* 4. aperçu + valeurs recommandées */
      var pv = mk("div", "exercise-preview-actions"), sel = mk("select"); sel.setAttribute("aria-label", "Activité à visualiser");
      D.COMPS.lecture.filter(function (k) { return cfg[k.id].on; }).forEach(function (k) { sel.append(new Option(k.nom, k.id)); });
      var vb = mk("button", null, "Visualiser"); vb.type = "button";
      vb.onclick = function () { if (window.ZooExercisePreview) window.ZooExercisePreview("zoo-connecte.html", { type: "gs", sound: sel.value, settings: { gs: { lecture: JSON.parse(JSON.stringify(cfg)) } } }); };
      pv.append(sel, vb); host.append(pv);
      var rs = mk("button", "secondary", "↩️ Valeurs recommandées"); rs.type = "button";
      rs.onclick = function () {
        /* les étapes réglées dans le Catalogue ne sont pas des « valeurs » de cet écran : elles sont gardées */
        var keepEt = cfg.etapes && Object.keys(cfg.etapes.steps).length ? { etapes: cfg.etapes } : null;
        gsPut("lecture", keepEt); cfg = D.config(keepEt ? { lecture: keepEt } : null);
        if (C.queueSave) C.queueSave("gsSave");
        paint(); msg.textContent = "Valeurs recommandées rétablies. Les résultats des élèves sont gardés.";
      };
      host.append(rs, msg, save);
      msg.textContent = keep;
    }
    paint();
  }
  /* ===== Fiche d'un élève (demandée par Gabriel le 23/11/2026) : tout l'écran pour lui, l'essentiel d'abord, le détail sur demande =====
     1 en-tête (statut, parcours, dernière venue) · 2 chiffres clés + toile · 3 « Pour lui maintenant » (lectures à écouter par tablette, alertes, exercice donné)
     · 4 actions regroupées · 5 tous les résultats (cartes de studentDetail, carte GS) repliés. Remplace l'onglet « À écouter ». */
  var STATUS = { red: ["🔴", "En difficulté"], yellow: ["🟡", "Avance normalement"], green: ["🟢", "En avance"], idle: ["⚪", "Pas venu depuis " + INACTIVE_DAYS + " jours ou plus"] };
  function pendingRecs(p) {
    var done = (Array.isArray(p.results) ? p.results : []).filter(function (x) { return x && (x.src === "rec" || x.reviewId); });
    return (Array.isArray(p.reviews) ? p.reviews : []).filter(function (v) {
      return v && v.sound && !done.some(function (x) { if (v.single && x.src === "auto") return false; return x.reviewId ? x.reviewId === v.id : x.sid === v.sid && x.ts === v.ts && x.sound === v.sound && x.k === v.kind; });
    }).sort(function (a, b) { return (Number(a.tab) || 99) - (Number(b.tab) || 99) || (a.ts || 0) - (b.ts || 0); });
  }
  /* Toile en SVG (même axes que la fiche PDF) : 100 % = attendu à cette date (cercle vert), bord = 150 % */
  function svgWeb(list, mini) {
    var NS = "http://www.w3.org/2000/svg", W = 380, cx = 190, cy = 130, R = 82, n = list.length;
    var svg = document.createElementNS(NS, "svg"); svg.setAttribute("viewBox", "0 0 " + W + " 260"); svg.setAttribute("class", "pb-web"); svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", list.map(function (a) { return a.name + " : " + (a.v === null ? "pas mesuré" : a.v + " %"); }).join(", "));
    function el(t, at) { var e = document.createElementNS(NS, t); Object.keys(at).forEach(function (k) { e.setAttribute(k, at[k]); }); svg.appendChild(e); return e; }
    function pt(i, f) { var ang = -Math.PI / 2 + i * 2 * Math.PI / n; return [cx + Math.cos(ang) * R * f, cy + Math.sin(ang) * R * f]; }
    function poly(f) { return list.map(function (a, i) { return pt(i, f(a)).join(","); }).join(" "); }
    [0.5, 1].forEach(function (f) { el("polygon", { points: poly(function () { return f; }), fill: "none", stroke: "#e3e7ef", "stroke-width": 1 }); });
    list.forEach(function (a, i) { var e = pt(i, 1); el("line", { x1: cx, y1: cy, x2: e[0], y2: e[1], stroke: "#e3e7ef" }); });
    el("polygon", { points: poly(function () { return 100 / WEB_MAX; }), fill: "none", stroke: "#2e9b6a", "stroke-width": 1.5, "stroke-dasharray": "4 3" });
    el("polygon", { points: poly(function (a) { return Math.min(WEB_MAX, a.v || 0) / WEB_MAX; }), fill: "rgba(112,70,206,.25)", stroke: "#7046ce", "stroke-width": 2 });
    list.forEach(function (a, i) {
      var e = pt(i, 1.2), t = el("text", { x: e[0], y: e[1], "text-anchor": Math.abs(e[0] - cx) < 8 ? "middle" : e[0] < cx ? "end" : "start", "dominant-baseline": "middle", "font-size": mini ? 17 : 11, "font-weight": mini ? 700 : 400, fill: a.v === null ? "#9aa3b2" : "#242044" });
      t.textContent = mini ? ({ "Du premier coup": "1er coup", "Compréhension de mots": "Compréh. mots", "Compréhension d’inférence": "Inférences", "Soustraction": "Soustract.", "Nombres jusqu’à 1 000": "Nombres" }[a.name] || (a.name.length > 11 ? a.name.slice(0, 9) + "." : a.name)) : a.name + (a.v === null ? "" : " " + a.v + " %");
    });
    return svg;
  }
  /* Une lecture en attente : à écouter sur la tablette, OU validée / à refaire directement ici (le Zoo de l'élève l'applique à sa prochaine connexion) */
  function legacyFluLabel(r) {
    return "Fluence à mesurer en direct · " + KN[r.legacyFlu.k] + " du son « " + soundName(r.legacyFlu.sound) + " »";
  }
  /* Un cadeau acheté à remettre : « ✅ Remis » (seulement pour ses propres élèves, `teacher_give_voucher`) ; le bon disparaît du Zoo de l'élève à sa prochaine connexion */
  function giftItem(r, v, withName) {
    var li = mk("li", "pb-now-gift"), own = C.currentUser && r.s.teacher_id === C.currentUser.id;
    var when = Number(v.ts) ? " · acheté le " + new Date(Number(v.ts)).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) : "";
    li.append(mk("span", null, (v.icon || "🎁") + " " + (withName ? r.s.nickname + " : " : "Cadeau à remettre : ") + (v.label || "cadeau") + when));
    if (own) {
      var b = mk("button", "primary", "✅ Remis"); b.type = "button"; b.title = "Le cadeau a été donné : le bon disparaît du Zoo de l’élève";
      b.onclick = function () {
        b.disabled = true;
        Promise.resolve(C.client.rpc("teacher_give_voucher", { p_student: r.s.id, p_voucher: String(v.id) })).then(function (res) {
          if (res && res.error) throw res.error;
          r.gifts = r.gifts.filter(function (x) { return x !== v; });
          if (r.row) r.row.given_vouchers = (Array.isArray(r.row.given_vouchers) ? r.row.given_vouchers : []).concat([String(v.id)]);
          if (window.refreshGiftBadge) window.refreshGiftBadge();
          draw();
        }).catch(function (e) { b.disabled = false; var m = $("pedaMsg"); if (m) { m.textContent = "Impossible d’enregistrer le cadeau remis : " + ((e && e.message) || ""); m.className = "msg err"; } });
      };
      li.append(b);
    }
    return li;
  }
  /* Fluences à mesurer d'un élève (07/12/2026, demandé par Gabriel) : avec plusieurs mesures en attente, un seul bloc qui fait mesurer
     la plus avancée dans la progression, puis propose d'appliquer ce score aux précédentes (ou de continuer à les mesurer une par une). */
  function fluRank(v) { var ids = soundsOrder().map(function (x) { return x.id; }), i = ids.indexOf(v.sound); return (i < 0 ? 999 : i) * 10 + ({ s: 0, m: 1, t: 2 }[v.kind] || 0); }
  function fluItems(r, own, withName) {
    var list = r.fluChecks.slice().sort(function (a, b) { return fluRank(a) - fluRank(b); });
    if (!own || list.length < 2) return list.map(function (v) { var li = recItem(r, v, own); if (withName) li.firstChild.textContent = r.s.nickname + " · " + li.firstChild.textContent; return li; });
    var last = list[list.length - 1], rest = list.slice(0, -1);
    var li = recItem(r, last, own, function (score) {
      /* la mesure la plus avancée est enregistrée : que faire des précédentes ? */
      var form = li.querySelector("form"), q = mk("div", "pb-fluask");
      if (form) form.remove();
      q.append(mk("p", null, "✅ " + score + " par minute enregistré pour " + what(last) + ". Il reste " + plur(rest.length, "mesure précédente", "mesures précédentes") + " : " + rest.map(what).join(", ") + "."));
      var yes = mk("button", "primary", "Appliquer " + score + " par minute " + (rest.length > 1 ? "aux " + rest.length + " précédentes" : "à la précédente")); yes.type = "button";
      yes.title = "On considère que l’élève lit au moins aussi vite sur les sons d’avant";
      yes.onclick = function () {
        rest.forEach(function (v) { window.pedaRecDec[v.id] = { sid: r.s.id, ok: true, mclm: score, ts: Date.now(), same: last.id }; });
        r.fluChecks = [];
        if (C.queueSave) C.queueSave("pedaSave");
        draw();
      };
      var no = mk("button", "secondary", "Non, je les mesure une par une"); no.type = "button"; no.onclick = function () { draw(); };
      var btns = mk("div", "pb-recdec"); btns.append(yes, no); q.append(btns); li.append(q);
    });
    function what(v) { return (KN[v.kind] || "lecture") + " du son « " + soundName(v.sound) + " »"; }
    li.classList.add("pb-flugroup");
    li.firstChild.textContent = (withName ? r.s.nickname + " · " : "") + list.length + " fluences à mesurer";
    var sub = mk("small", "pb-flulast", "On commence par la plus avancée : " + what(last) + "."); sub.title = "Aussi en attente : " + rest.map(what).join(", ");
    li.insertBefore(sub, li.children[1] || null);
    return [li];
  }
  function recItem(r, v, own, after) {
    var li = mk("li", "pb-now-rec"), d = window.pedaRecDec[v.id], unit = v.kind === "s" ? "syllabes" : "mots", thr = thrOf()[v.kind];
    if (v.single) {
      var status = v.auto ? "Score sous l’objectif · " + v.auto.mclm + " " + unit + "/min" : "Fluence à mesurer";
      li.append(mk("strong", null, status + " · " + (KN[v.kind] || "lecture") + " du son « " + soundName(v.sound) + " »"));
      if (!own) return li;
      if (d) {
        li.append(mk("small", "muted", " Score saisi (" + d.mclm + "/min), transmis à la prochaine connexion de l’élève."));
        return li;
      }
      var scoreForm = mk("form", "pb-recform"), score = mk("input"), action = mk("button", "primary", "Enregistrer la mesure");
      var label = mk("label", "pb-reclab", "Mesure en direct (" + unit + " bien lus par minute) ");
      if (v.kind === "s") label.textContent = "Mesure en direct (syllabes bien lues par minute) ";
      score.type = "number"; score.min = 0; score.max = 250; score.required = true; score.inputMode = "numeric";
      action.type = "submit"; label.append(score); scoreForm.append(label, action);
      /* ▶️ (03/12/2026, demandé par Gabriel) : l’élève lit sur l’ordinateur de l’enseignant, le score remplit la case */
      if (window.ZooReadingRun && C.hasReading(v.sound, v.kind)) {
        var play = mk("button", "secondary pb-playread", "▶️"), note = mk("small", "muted pb-playnote", "");
        play.type = "button"; play.title = "Faire lire " + (KN[v.kind] || "") + " du son « " + soundName(v.sound) + " » sur cet ordinateur (1 minute) : le score s’inscrit ici";
        play.setAttribute("aria-label", play.title);
        play.onclick = function () {
          window.ZooReadingRun(v.sound, v.kind, function (res) {
            if (!res || res.kind !== v.kind || res.sound !== v.sound) return;
            if (res.fraud || res.short) { note.textContent = " Lecture trop courte : score non reporté."; return; }
            score.value = res.mclm; note.textContent = " Score de l’ordinateur : " + res.mclm + " / min. Vérifiez puis enregistrez.";
            setTimeout(function () { try { action.focus(); action.scrollIntoView({ block: "center" }); } catch (e) {} }, 60);
          });
        };
        scoreForm.append(play, note);
      }
      li.append(scoreForm);
      scoreForm.onsubmit = function (ev) {
        ev.preventDefault();
        var val = Math.max(0, Math.min(250, Math.round(Number(score.value) || 0)));
        window.pedaRecDec[v.id] = { sid: r.s.id, ok: true, mclm: val, ts: Date.now() };
        r.fluChecks = r.fluChecks.filter(function (x) { return x.id !== v.id; });
        if (C.queueSave) C.queueSave("pedaSave");
        if (after) after(val); else draw();
      };
      return li;
    }
    li.append(mk("span", null, "🎧 " + (Number(v.tab) ? "📱 Tablette " + v.tab : "📱 Tablette sans numéro") + " · lecture des " + (KN[v.kind] || "syllabes") + " du son « " + soundName(v.sound) + " »" + (v.ts ? " · " + frDate(v.ts) : "") + (d ? "" : " — à écouter sur sa tablette (« 🎧 Mon maître(sse) écoute ») ou à décider ici")));
    if (!own) return li;
    var box = mk("div", "pb-recdec");
    function save(dec) {
      if (dec) window.pedaRecDec[v.id] = dec; else delete window.pedaRecDec[v.id];
      var left = pendingRecs(r.p || {}).filter(function (x) { return !x.single && !window.pedaRecDec[x.id]; });   /* compteurs « à écouter » à jour sans recharger */
      r.recs = left.length; r.recTabs = left.map(function (x) { return Number(x.tab) || 0; }).filter(function (n, i, a) { return n && a.indexOf(n) === i; }).sort(function (a, b) { return a - b; });
      if (C.queueSave) C.queueSave("pedaSave"); draw();
    }
    if (d) {
      box.append(mk("span", "pb-tag " + (d.ok ? "ok" : "warn"), d.ok ? "✅ Validée" + (typeof d.c === "number" ? " · " + d.c + " " + unit + (v.kind === "s" ? " bien lues" : " bien lus") : " sans score") : "↩️ À relire"),
        mk("small", "muted", " L’élève la verra à sa prochaine connexion. "));
      var undo = mk("button", "secondary", "Annuler"); undo.type = "button"; undo.onclick = function () { save(null); };
      box.append(undo); li.append(box); return li;
    }
    /* fluence calculée par la tablette après l'enregistrement (v.auto, aide-ecoute.js) : validation en un geste */
    var a = v.auto && typeof v.auto.c === "number" && v.auto.c >= 0 && v.auto.c <= 300 ? v.auto : null, quick = null;
    if (a) {
      var mpm = Number(a.mclm) || 0, secs = Number(v.secs) && v.secs < 60 ? v.secs + " s" : "1 minute";
      li.append(mk("div", "pb-recauto", "🤖 Calcul de la tablette : " + a.c + " " + unit + (v.kind === "s" ? " bien lues" : " bien lus") + " en " + secs + " → " + mpm + " par minute (objectif " + thr + "). " + (mpm >= thr ? "Médaille si vous validez." : "Objectif pas atteint.") + " Proposition à vérifier si la classe était bruyante."));
      quick = mk("button", "primary", "✅ Valider " + mpm + " par minute"); quick.type = "button";
      quick.onclick = function () { save({ sid: r.s.id, ok: true, c: a.c, auto: 1, ts: Date.now() }); };
    }
    var okb = mk("button", a ? "secondary" : "primary", a ? "✏️ Corriger" : "✅ Valider"), no = mk("button", "secondary", "↩️ Faire relire"), form = mk("div", "pb-recform");
    okb.type = no.type = "button"; form.hidden = true;
    no.title = "Cette lecture n’est pas la bonne : l’élève devra se réenregistrer";
    no.onclick = function () { save({ sid: r.s.id, ok: false, ts: Date.now() }); };
    var inp = mk("input"); inp.type = "number"; inp.min = 0; inp.max = 300; inp.inputMode = "numeric"; inp.id = "recn-" + v.id;
    if (a) inp.value = String(a.c);
    var lab = mk("label", null, (v.kind === "s" ? "Syllabes bien lues en " : "Mots bien lus en ") + (Number(v.secs) && v.secs < 60 ? v.secs + " s" : "1 minute") + " (facultatif) : "); lab.className = "pb-reclab"; lab.append(inp);   /* champ dans son titre (pas de « for ») : le titre reste visible sur téléphone */
    var go = mk("button", "primary", "Valider la lecture"), cancel = mk("button", "secondary", "Annuler"); go.type = cancel.type = "button";
    form.append(lab, go, cancel,
      mk("small", "muted pb-rechelp", "Avec un nombre, la fluence est calculée et ajoutée à sa courbe (objectif : " + thr + " " + unit + " par minute) ; la médaille est donnée si l’objectif est atteint. Sans nombre, la médaille est donnée sans score."));
    okb.onclick = function () { form.hidden = !form.hidden; if (!form.hidden) inp.focus(); };
    cancel.onclick = function () { form.hidden = true; };
    go.onclick = function () {
      var raw = String(inp.value).trim(), n = raw === "" ? null : Math.round(Number(raw));
      if (n !== null && !(n >= 0 && n <= 300)) { inp.setCustomValidity("Entre 0 et 300"); inp.reportValidity(); return; }
      save({ sid: r.s.id, ok: true, c: n === null ? undefined : n, ts: Date.now() });
    };
    if (quick) box.append(quick);
    box.append(okb, no); li.append(box, form); return li;
  }
  /* Fiche élève « le chemin de l'élève » (maquette C1 choisie par Gabriel le 10/12/2026 ; remplace la fiche à deux colonnes du lot 6) :
     à gauche une carte par matière (chemin de ronds : vert = fait, rouge = en cours, pointillés = attendu à cette date ; toucher un rond = ses activités ; petite toile à agrandir),
     à droite les deux actions (insérer un exercice, changer le parcours) et « À régler » ; tout le reste derrière « Fiche PDF · détail » */
  function plw(n, one, many) { return n > 1 ? many : one; }
  /* ===== Tentatives avant réussite (14/12/2026, demande Studioy #544) =====
     Pour une étape réussie : nombre de séries TERMINÉES jusqu’à la première réussite, celle-ci comprise. Ne comptent ni les réponses dans une série,
     ni les séries ouvertes puis quittées (jamais enregistrées), ni les séries rejouées après la réussite. Un rang n’est donné que s’il est prouvé
     par les données gardées ; sinon { unk: true } → « Historique incomplet ». Aucun critère de réussite n’est changé ici.
     - J’entends, J’écoute, J’écris, Je comprends : rang noté par le Zoo de l’élève (progress.<activité>.first[son], voir triesBegin de zoo-connecte.html).
       Avant ce compteur, seul le total de l’activité existait : le rang n’est repris que si ce total égale les séries réussies comptées
       (aucune série ratée ni rejouée) ; { eq: true } = activité comptée faite par équivalence (son médaillé, son écouté), sans série.
     - Je lis : un rang par niveau (syllabes, mots, texte), relu dans progress.results (toutes les lectures terminées y sont, jamais tronquées) ;
       { adj: true } = niveau validé par l’enseignant sans lecture. Seuil = objectif actuel (les anciens objectifs ne sont pas gardés). */
  function ordTxt(n) { return n === 1 ? "1er" : n + "e"; }
  function tryTxt(t) {
    if (!t) return "";
    if (t.unk) return "Historique incomplet";
    if (t.eq) return "Compté fait sans série";
    if (t.adj) return "Validé par l’enseignant";
    if (t.m > 1) return "Validé en " + t.n + " séries (" + t.m + " réussites demandées)";
    return t.n === 1 ? "Réussi du 1er coup" : "Réussi au " + ordTxt(t.n) + " essai";
  }
  function actTry(o, id, need) {
    o = o && typeof o === "object" ? o : {};
    var pa = o.passes && typeof o.passes === "object" ? o.passes : {}, own = Math.floor(Number(pa[id]) || 0), done = !!(o.done && o.done[id]) || own >= need;
    if (!done) return { eq: true };
    var f = o.cnt && o.first ? Math.floor(Number(o.first[id]) || 0) : 0;
    if (f >= 1) return { n: f, m: Math.max(1, Math.min(own || 1, f)) };
    if (!o.cnt && own >= need && own >= 1) {
      var sum = 0; Object.keys(pa).forEach(function (k) { sum += Math.floor(Number(pa[k]) || 0); });
      if (Math.floor(Number(o.tries) || 0) === sum) return { n: own, m: own };
    }
    return { unk: true };
  }
  function readTry(p, id, k, thr) {
    var all = (Array.isArray(p.results) ? p.results : []).filter(function (x) { return x && x.sound === id && x.k === k; });
    var once = !!(p.readOnce && p.readOnce[id + ":" + k]), T = 0, win = 0, adj = false;
    function isOne(x) { return x.reviewId != null && x.id === x.reviewId; }   /* mesure d’une lecture « en un passage » : même tentative que le passage */
    if (all.some(function (x) { return x.void; })) return { unk: true };     /* niveau retiré par l’enseignant : le critère a été rejoué */
    if (once) {
      (Array.isArray(p.reviews) ? p.reviews : []).forEach(function (v) { if (v && v.single && v.sound === id && v.kind === k && Number(v.ts) > 0 && (!T || v.ts < T)) T = Number(v.ts); });
      all.forEach(function (x) { if (isOne(x) && Number(x.ts) > 0 && (!T || x.ts < T)) T = Number(x.ts); });
    }
    all.forEach(function (x) {
      if (isOne(x) || x.short || Number(x.fraud) > 0 || !(x.src === "adj" || (Number(x.mclm) || 0) >= thr[k])) return;
      var t = Number(x.ts) || 0; if (!t) { win = -1; return; }
      if (win >= 0 && (!win || t < win)) { win = t; adj = x.src === "adj"; }
    });
    if (win < 0) return { unk: true };
    var at = T && win ? Math.min(T, win) : T || win;
    if (!at) return once && !all.length ? { n: 1 } : once ? { unk: true } : null;
    if (adj && at === win) return { adj: true };
    if (all.some(function (x) { return !isOne(x) && !(Number(x.ts) > 0); })) return { unk: true };
    return { n: all.filter(function (x) { return !isOne(x) && x.src !== "adj" && Number(x.ts) < at; }).length + 1 };
  }
  function triesFor(r, id) {
    var p = r.p || {}, order = soundsOrder(), ids = order.map(function (x) { return x.id; }), ir = ids.indexOf("r"), i = ids.indexOf(id), thr = thrOf();
    var lp = (Number(C.listenPasses) || 2) + (ir >= 0 && i >= ir ? 1 : 0), dp = Number(C.dicteePasses) || 1, out = { phono: actTry(p.phono, id, 1), listen: actTry(p.listen, id, lp), write: actTry(p.dictee, id, dp), compr: actTry(p.compr, id, 1), read: [] };
    [["s", "syllabes"], ["m", "mots"], ["t", "texte"]].forEach(function (k) { if (C.hasReading(id, k[0])) { var t = readTry(p, id, k[0], thr); if (t) out.read.push({ k: k[0], name: k[1], t: t }); } });
    return out;
  }
  /* une ligne de la fiche pour le rang d’une étape de maths (CalcTeacher.summary → steps[].tr) */
  function calcTryTxt(t) {
    if (!t) return "";
    if (t.unk) return "Historique incomplet";
    if (t.gs) return "Validée en " + t.n + " " + plw(t.n, "série", "séries");
    return t.n === 1 ? "Réussi du 1er coup" : "Réussi au " + ordTxt(t.n) + " essai";
  }
  /* ce que l’écran du diagnostic (diagnostic-ui.js) a besoin de savoir d’un élève ; il n’écrit que dans les réglages de l’enseignant */
  function diagKit(r) {
    var ids = soundsOrder().map(function (x) { return x.id; }), cur = r.next ? r.next.id : r.cur ? r.cur.id : null, X = exo();
    var worked = X.workedSounds ? Object.keys(X.workedSounds(r.p || {})).length > 0 : false;
    return { sid: r.s.id, name: r.s.nickname, order: ids, label: soundName, cur: cur, engaged: !!cur && (r.nValid > 0 || worked || !!r.start), valid: r.valid || {},
      kinds: function (id) { return ["s", "m", "t"].filter(function (k) { return C.hasReading(id, k); }); },
      addExo: function (a) { return addAssignment(r, a); },
      /* un exercice « Je lis » sur ce son, pas encore réussi, déjà donné : le diagnostic n’en ajoute pas un second */
      hasExo: function (son) { return assignmentsOf(r.s.id).some(function (a) { return a && a.type === "read" && [].concat(a.sons || []).indexOf(son) >= 0 && !asgState(a, r.remed).ok; }); },
      save: function () { if (C.queueSave) C.queueSave("pedaSave"); }, redraw: function () { render(); },
      /* promesse {ok, msg} : vrai seulement quand la sauvegarde existante a réussi (enseignants.html saveWait) */
      saveWait: C.saveWait ? function () { return C.saveWait("pedaSave"); } : null };
  }
  function pathRow(steps, sel, onSel) {
    var wrap = mk("div", "pb-cpath"), curEl = null;
    steps.forEach(function (s, i) {
      if (i) wrap.append(mk("i", "pb-cl"));
      var b = mk("button", "pb-cs " + s.st + (s.exp ? " exp" : "") + (i === sel ? " sel" : ""), s.txt); b.type = "button";
      b.title = s.title + (s.st === "ok" ? " · fait" : s.st === "cur" ? " · en cours" : s.st === "skip" ? " · non évalué (avant son étape de départ)" : " · à venir") + (s.exp ? " · attendu à cette date" : ""); b.setAttribute("aria-label", b.title); b.setAttribute("aria-pressed", String(i === sel));
      b.onclick = function () { onSel(i); };
      if (s.st === "cur") curEl = b;
      wrap.append(b);
    });
    if (curEl) setTimeout(function () { try { wrap.scrollLeft = Math.max(0, curEl.offsetLeft - wrap.clientWidth / 2); } catch (e) {} }, 0);
    return wrap;
  }
  function miniWeb(list, key) {
    var big = !!state.folded[key], b = mk("button", "pb-cweb" + (big ? " big" : "")); b.type = "button"; b.title = big ? "Réduire la toile" : "Agrandir la toile";
    b.append(svgWeb(list, !big), mk("small", "muted", big ? "Pointillés verts : attendu à cette date · toucher pour réduire" : "toucher pour agrandir"));
    b.onclick = function () { state.folded[key] = !big; draw(); };
    return b;
  }
  /* ===== Proposition de remédiation dans la fiche (14/12/2026, bloc « À régler ») =====
     Une proposition seulement si une difficulté précise est étayée par des erreurs répétées ET qu’un exercice existant la cible :
     - Français : deux écritures confondues REM_MIN fois ou plus (progress.stats.conf, les deux sens réunis) → « Tuiles des sons » sur cette paire.
       Rien si une écriture manque (oubli « ∅ »), si la paire appartient à un son retiré, si ces Tuiles sont déjà dans sa file ou déjà réussies
       (les confusions sont un compteur sans date : après une réussite, on ne sait pas si elles continuent), ni pour un élève en parcours GS.
     - Maths : CalcTeacher.remedy (calcul/enseignant.js).
     Rien n’est attribué sans le geste de l’enseignant ; un exercice en cours n’est jamais remplacé. */
  var REM_MIN = 3;
  function remedLecture(r) {
    if (trackOf(r.s.id) === "gs") return null;
    var sum = {}, given = assignmentsOf(r.s.id), hist = r.remed && Array.isArray(r.remed.hist) ? r.remed.hist : [], best = null;
    function keyOf(pair) { return pair.slice(0, 2).sort().join("|"); }
    function same(a, key) { return !!a && a.type === "tiles" && Array.isArray(a.pair) && a.pair.length >= 2 && keyOf(a.pair) === key; }
    Object.keys(r.conf || {}).forEach(function (k) {
      var p = String(k).split("|"), n = Number(r.conf[k]) || 0;
      if (p.length !== 2 || !p[0] || !p[1] || p[0] === "∅" || p[1] === "∅" || p[0] === p[1] || p[0].length > 4 || p[1].length > 4 || n < 1 || retiredPair(p)) return;
      var o = sum[keyOf(p)] || (sum[keyOf(p)] = { key: keyOf(p), n: 0, top: 0, pair: p });
      o.n += n; if (n > o.top) { o.top = n; o.pair = p; }   /* à toucher = l’écriture attendue du sens le plus fréquent */
    });
    Object.keys(sum).forEach(function (key) {
      var o = sum[key];
      if (o.n < REM_MIN || given.some(function (a) { return same(a, key); }) || hist.some(function (h) { return same(h, key) && Number(h.ok) > 0; })) return;
      if (!best || o.n > best.n) best = o;
    });
    if (!best) return null;
    var a = { type: "tiles", pair: best.pair.slice(0, 2) }, full = asgPending(r.s.id, r.remed).length >= ASG_MAX;
    return { key: "fr", subject: "Français", why: "A confondu " + q2(best.pair[0]) + " et " + q2(best.pair[1]) + " " + best.n + " fois dans ses réponses.", title: asgLabel(a),
      blocked: full ? "Déjà " + ASG_MAX + " exercices à faire : aucun n’est remplacé. Vous pourrez attribuer celui-ci quand l’un d’eux sera réussi." : null,
      give: function (done) {
        a.ts = Date.now();
        if (asgPending(r.s.id, r.remed).length >= ASG_MAX || assignmentsOf(r.s.id).some(function (x) { return same(x, best.key); }) || !addAssignment(r, a)) { done(false, "Rien n’a été ajouté : sa file d’exercices a changé."); return; }
        if (C.queueSave) C.queueSave("pedaSave");
        done(true, "🎯 Exercice attribué à " + r.s.nickname + " : " + asgLabel(a) + ". Il apparaîtra en tête de sa mission à sa prochaine connexion.", false);
      } };
  }
  function remedProps(r) {
    var out = [], fr = remedLecture(r), ma = null;
    try { ma = window.CalcTeacher && window.CalcTeacher.remedy ? window.CalcTeacher.remedy(r.s.id) : null; } catch (e) { ma = null; }
    if (fr) out.push(fr); if (ma) out.push(ma);
    return out;
  }
  function remedItem(r, pr) {
    var li = mk("li", "pb-now-rem"); li.setAttribute("data-rem", pr.key);
    li.append(mk("strong", null, "💡 Proposition de remédiation · " + pr.subject), mk("span", "pb-rem-why", pr.why), mk("span", "pb-rem-ex", "Exercice : " + pr.title));
    if (pr.blocked) { li.append(mk("small", "muted", pr.blocked)); return li; }
    var b = mk("button", "primary", "Attribuer cet exercice"), msg = mk("small", "pb-rem-msg"); b.type = "button"; msg.setAttribute("role", "status");
    b.onclick = function () {
      if (b.disabled) return;
      b.disabled = true;
      pr.give(function (ok, text, reload) {
        if (!ok) { msg.textContent = text; b.disabled = false; return; }
        state.flash = { id: r.s.id, text: text, err: false };
        if (reload) render(); else draw();
      });
    };
    li.append(b, msg);
    return li;
  }
  /* ===== Fiche d’un élève de GS › « Son parcours » (parcours GS à la carte, 15/12/2026, demandé par Gabriel ; règles : gs-carte.js) =====
     Frise des étapes (groupes de lettres) ; toucher une étape montre sa boucle : activités des lettres, flèches, retour au départ, sortie.
     Un « + » sur une flèche insère « J’entends le début », « J’entends la fin », « J’infère » ou « Je trace la lettre » à cet endroit précis,
     pour cet élève seulement (settings.paths.gs.inserts.students[id]) ; l’aperçu « Ce que cet élève verra ensuite » est calculé avec les règles du Zoo
     avant l’enregistrement. Sous la boucle : la progression propre de chaque activité insérée (ses vrais paliers), puis « À poursuivre » une fois GS terminé. */
  var GSX_REP = ["Cette étape seulement", "À chaque étape, au même endroit", "Une étape sur deux, au même endroit"];
  /* perso = parcours des lettres personnalisé (classe ou élève) : les ajouts du parcours classique (« Je révise » en fin d’étape) n’y entrent pas */
  function gsxList(sid, perso) { var K = window.ZooGSCarte, P = window.pedaPaths; return K ? K.listFor(P && P.gs && P.gs.inserts, sid, !!perso) : []; }
  /* « Je révise » (gs-revise.js) : cibles réellement travaillées par l’élève, lues dans sa progression brute avec les règles du Zoo (revInput de
     gs-lecture.js) ; rien n’est écrit. null = module absent. */
  function gsRevise(r, route) {
    var Rv = window.ZooGSRevise, D = window.ZooGSData, X = exo();
    if (!Rv || !D || !route) return null;
    var p = r.p || {}, g = p.gs || {}, order = soundsOrder(), ph = p.phono && typeof p.phono === "object" ? p.phono : {};
    var items = D.lecturePlanItems(D.path(route.cfg, r.s.nickname, null, route.chosen), route.from); if (route.et) items = D.etapesView(items, route.et, route.st);
    var sounds = order.filter(function (s) { return X.phonoOffered && X.phonoOffered(s.id, order) && (!X.phonoKey || X.phonoKey(s.id)); }).map(function (s) { return { id: s.id, label: s.label }; });
    return Rv.targets({ rev: Rv.stateOf(g, p.stats && p.stats.snd, Date.now()), items: items, st: route.st, diag: route.chosen ? null : route.diagnostic.answers, capN: route.cfg.cap.props[0], sounds: sounds, phono: ph });
  }
  /* Bloc compact de la fiche : notions travaillées, maîtrisées, à consolider (faits observés : erreurs sur réponses), dernière révision */
  function gsReviseBox(r, g, route) {
    var Rv = window.ZooGSRevise, all = gsRevise(r, route);
    if (!all || !all.length) return null;
    var S = Rv.summary(all), box = mk("div", "pb-rv"), runs = Rv.clean(g.rev).runs, last = runs[runs.length - 1];
    box.setAttribute("data-rv", String(S.frag.length));
    box.append(mk("p", "pb-rv-h", Rv.ICON + " " + Rv.NAME + " · " + S.worked + (S.worked > 1 ? " notions travaillées" : " notion travaillée") + " · " + S.mastered + (S.mastered > 1 ? " maîtrisées" : " maîtrisée") + (S.few ? " · " + S.few + " encore peu vues" : "")));
    if (S.frag.length) {
      var row = mk("div", "pb-rv-l"); row.append(mk("b", "", "À consolider (" + S.frag.length + ") : "));
      S.frag.slice(0, 6).forEach(function (t) { var c = mk("span", "pb-rv-c", t.label); c.title = Rv.fact(t); c.setAttribute("aria-label", Rv.fact(t)); row.append(c); });
      if (S.frag.length > 6) row.append(mk("span", "pb-rv-m", "+" + (S.frag.length - 6)));
      box.append(row);
    } else box.append(mk("p", "pb-rv-l", "Rien à consolider d’après ses réponses."));
    box.append(mk("p", "pb-rv-s", last ? "Dernière révision le " + shortDate(last.ts) + " : " + last.g + " sur " + last.q + (last.f ? " (" + last.f + (last.f > 1 ? " questions" : " question") + " sur des notions à consolider)" : "") + "." : "Pas encore de révision faite."));
    return box;
  }
  function gsxSave(sid, list) {
    var G = window.pedaPaths && window.pedaPaths.gs; if (!G) return;
    if (!G.inserts || !G.inserts.students) G.inserts = { students: {} };
    /* la liste enregistrée gagne sur le parcours GS par défaut, même vide (toutes les activités retirées) ; null = revenir au parcours par défaut */
    if (list) G.inserts.students[sid] = list; else delete G.inserts.students[sid];
    if (!Object.keys(G.inserts.students).length) delete G.inserts;
    if (C.queueSave) C.queueSave("pedaSave");
  }
  /* Liste AFFICHÉE dans « Son parcours » = celle que joue l’élève (même règle que zoo-connecte.html) : sans parcours personnalisé (classe ou élève),
     la liste d’un groupe réglé dans le Catalogue remplace, pour ce groupe, les activités habituelles. gsxList reste la liste ENREGISTRABLE de l’élève. */
  function gsxShown(r, route) {
    var K = window.ZooGSCarte, D = window.ZooGSData, base = gsxList(r.s.id, !!route.chosen), out = base;
    if (K && D && D.etapeList && !route.chosen && !gsxCustom(r.s.id)) { try { out = D.etapeList(route.cfg, r.s.nickname, base); } catch (e) { out = base; } }
    return { list: out, plan: out !== base && JSON.stringify(out) !== JSON.stringify(base) };
  }
  /* un identifiant = un intitulé : celui du registre du Catalogue (catalogue-registre.js › gsTitle) ; sans registre, le nom d’origine */
  function gsxTitle(act, fallback) { var R = window.ZooCatalogueRegistre; return (R && R.gsTitle && R.gsTitle(act)) || fallback; }
  /* fiche d’une activité GS pour l’écran enseignant : même icône et mêmes unités que le Zoo, intitulé du registre du Catalogue */
  function gsxInfo(a) { var I = window.ZooGSCarte.INFO[a], o = {}, k; for (k in I) o[k] = I[k]; o.name = gsxTitle(a, I.name); return o; }
  function gsxCustom(sid) { var K = window.ZooGSCarte, P = window.pedaPaths; return !!(K && K.custom && K.custom(P && P.gs && P.gs.inserts, sid)); }
  /* enregistrements des mots GS (audio/gs-mots.json) : chargés une fois ; les mots « activables » = enregistrés ET validés à l’écoute (gs-cahier.js) */
  var gsxAudio = { asked: false, map: null, again: null, el: null, timer: null };
  function gsxAudioLoad() {
    if (gsxAudio.asked || !window.ZooGSCahier) return; gsxAudio.asked = true;
    try {
      var x = new XMLHttpRequest(); x.open("GET", "audio/gs-mots.json?v=1");
      x.onload = function () { var j = null; if (x.status >= 200 && x.status < 300) { try { j = JSON.parse(x.responseText); } catch (e) {} } if (j) { gsxAudio.map = window.ZooGSCahier.audioClean(j); if (gsxAudio.again) { try { gsxAudio.again(); } catch (e) {} } } };
      x.send();
    } catch (e) {}
  }
  function gsxWordPlay(w, done) {
    var m = gsxAudio.map, sp = m && m.sprite[w]; if (!sp) return false;
    try {
      if (!gsxAudio.el) gsxAudio.el = new Audio(m.src);
      var a = gsxAudio.el; clearTimeout(gsxAudio.timer); a.pause(); a.currentTime = sp[0] / 1000;
      var pr = a.play(); if (pr && pr.catch) pr.catch(function () {});
      gsxAudio.timer = setTimeout(function () { a.pause(); if (done) done(); }, sp[1] + 120);
      return true;
    } catch (e) { return false; }
  }
  /* placement manuel (gs-carte.js) : settings.paths.gs.place.students[id] = { path: { at, ts }, acts: { act: { k, ts } } } ; fn modifie la fiche de l’élève */
  function gsxPlace(sid) { var K = window.ZooGSCarte, P = window.pedaPaths; return K && K.placeFor ? K.placeFor(P && P.gs && P.gs.place, sid) : null; }
  function gsxPlaceSave(sid, fn) {
    var G = window.pedaPaths && window.pedaPaths.gs; if (!G) return;
    if (!G.place || !G.place.students) G.place = { students: {} };
    var o = gsxPlace(sid) || {}; fn(o);
    if (o.acts && !Object.keys(o.acts).length) delete o.acts;
    if (o.path || o.acts) G.place.students[sid] = o; else delete G.place.students[sid];
    if (!Object.keys(G.place.students).length) delete G.place;
    if (C.queueSave) C.queueSave("pedaSave");
  }
  /* Mode Simple, « −1 / +1 » des lettres en GS : les étapes (groupes de lettres) et l’étape en cours, avec le placement manuel existant
     (mêmes calculs que « Son parcours » : K.resolve, K.route). simpleGsPlace pose ce placement : en avant, les étapes d’avant sont sautées
     (ni validées ni effacées) ; en arrière, ce qui était validé à partir de là est à refaire, l’historique reste. */
  function simpleGs(r) {
    try {
      var K = window.ZooGSCarte; if (!K || !window.ZooGSData) return null;
      var g = (r.p && r.p.gs) || {}, route = gsReadingRoute(r, g); if (!route.items.length) return null;
      var env = gsxEnv(r, route), shown = gsxShown(r, route), RP = K.resolve(gsxPlace(r.s.id), g.place, route.items, route.st, env.P, env.cfg, env.E);
      var R = K.route(route.items, route.st, shown.list, env.P, env.cfg, env.E, RP), cur = -1;
      R.groups.forEach(function (G, i) { if (G.id === R.gid) cur = i; });
      return { cur: R.cur < 0 || cur < 0 ? R.groups.length : cur, at: RP.path ? RP.path.at : null,
        groups: R.groups.map(function (G) { return { id: G.id, label: (G.id === "prenom" ? "lettres du prénom " : "lettres ") + G.letters.join(" "), done: G.done >= G.total && !G.again }; }) };
    } catch (e) { return null; }
  }
  function simpleGsPlace(sid, at) {
    if (window.ZooPedaCtx) C = window.ZooPedaCtx();
    window.pedaPaths = window.pedaPaths || {}; if (!window.pedaPaths.gs || typeof window.pedaPaths.gs !== "object") window.pedaPaths.gs = {};
    gsxPlaceSave(sid, function (o) { o.path = { at: at, ts: Date.now() }; });
    return true;
  }
  /* Familles raccordées (gs-carte.js › GEN) : les unités de chaque activité et ce qui est fait, lus dans la progression brute de l’élève
     avec les règles du Zoo (gsUnits de zoo-connecte.html) : même liste, même ordre, même « fait » des deux côtés. */
  function gsxUnits(r, route) {
    var X = exo(), K = window.ZooGSCarte, p = r.p || {}, order = soundsOrder(), ids = order.map(function (x) { return x.id; }), thr = thrOf(), U = {}, W = {};
    var skipL = X.LISTEN_SKIP || {}, ls = order.filter(function (x) { return !skipL[x.id]; }), ir = -1; ls.forEach(function (x, k) { if (x.id === "r") ir = k; });
    var lp = Number(C.listenPasses) || 2, dp = Number(C.dicteePasses) || 1, comprCat = C.comprOverride || state.comprCatalog || {};
    var res = Array.isArray(p.results) ? p.results : [], once = p.readOnce && typeof p.readOnce === "object" ? p.readOnce : {};
    function nm(x) { return "son « " + x.label + " »"; }
    function hit(o, id, need) { o = o && typeof o === "object" ? o : {}; return !!(o.done && o.done[id]) || (Number(o.passes && o.passes[id]) || 0) >= need; }
    function passed(id, k) { return !!once[id + ":" + k] || res.some(function (x) { return x && x.sound === id && x.k === k && !x.void && !x.short && !(Number(x.fraud) > 0) && (x.src === "adj" || (Number(x.mclm) || 0) >= thr[k]); }); }
    U.listen = ls.map(function (x, k) { return { k: x.id, name: nm(x), done: hit(p.listen, x.id, lp + (ir >= 0 && k >= ir ? 1 : 0)) }; });
    U.write = ls.map(function (x) { return { k: x.id, name: nm(x), done: hit(p.dictee, x.id, dp) }; });
    U.compr = order.filter(function (x) { return X.comprHas && X.comprHas(x.id, ids, comprCat); }).map(function (x) { return { k: x.id, name: nm(x), done: hit(p.compr, x.id, 1) }; });
    var dd = p.decomp && p.decomp.done && typeof p.decomp.done === "object" ? p.decomp.done : {};
    U.decomp = order.filter(function (x) { return X.decompFor && X.decompFor(x.id, ids, window.pedaDecomp).length > 0; }).map(function (x) { return { k: x.id, name: nm(x), done: !!dd[x.id] }; });
    U.read = [];
    order.forEach(function (x) { [["s", "syllabes"], ["m", "mots"], ["t", "texte"]].forEach(function (k) { if (C.hasReading && C.hasReading(x.id, k[0])) U.read.push({ k: x.id + ":" + k[0], name: nm(x) + ", " + k[1], done: passed(x.id, k[0]) }); }); });
    var V = window.ZooVocabulary, vc = (p.remed && p.remed.vocabCompleted) || {};
    U.vocab = V && V.catalog && X.vocabOrderOf ? X.vocabOrderOf(V.catalog.map(function (b) { return b.id; }), window.pedaVocabOrder, window.pedaVocabSkip)
      .filter(function (id) { var b = V.get(id); return !!b && V.blocks(b).length > 0; }).map(function (id) { return { k: id, name: "imagier « " + V.get(id).title + " »", done: !!vc[id] }; }) : [];
    var carte = p.gs && p.gs.carte && typeof p.gs.carte === "object" ? p.gs.carte : {}, did = carte.did && typeof carte.did === "object" ? carte.did : {};
    U.tuiles = X.tilePairs ? X.tilePairs().map(function (pr) { return { k: pr.k, name: pr.name, done: !!(did.tuiles && did.tuiles[pr.k]) }; }) : [];
    var calcOn = !!window.CalcTeacher, today = new Date().toISOString().slice(0, 10);
    U.maths = calcOn && carte.mnone !== today ? [{ k: "suite", name: "la prochaine étape de sa mission de maths", done: false }] : [];
    W.maths = !calcOn ? "pas d’accès au Zoo de Calcul" : "rien à jouer en maths aujourd’hui";
    W.listen = W.write = W.read = W.compr = W.decomp = "aucun son de la progression n’a cet exercice";
    W.vocab = "aucun imagier dans la progression du vocabulaire";
    var Rv = window.ZooGSRevise, rvT = Rv && route ? gsRevise(r, route) : null;
    if (rvT) { U.lettres = rvT.length >= Rv.MIN_T ? [{ k: "mix", name: "série adaptée (" + rvT.length + " notions travaillées)", done: false }] : []; W.lettres = "pas encore assez de lettres ou de sons travaillés à réviser"; }
    else { U.lettres = route && K && K.lettresUnits && window.ZooGSData ? K.lettresUnits(route.items, route.st, window.ZooGSData.COMP, did.lettres || {}) : []; W.lettres = "aucun palier de lettres validé à réviser pour le moment"; }
    /* activités GS du cahier (mêmes règles que gsUnits du Zoo de l’élève) */
    var H = window.ZooGSCahier;
    if (H) {
      var ph = p.phono && typeof p.phono === "object" ? p.phono : {}, act = gsxAudio.map ? H.active(window.pedaGsMots, gsxAudio.map) : {};
      U.phonogs = H.phonoUnits(order.filter(function (s0) { return X.phonoOffered && X.phonoOffered(s0.id, order) && (!X.phonoKey || X.phonoKey(s0.id)); }).map(function (s0) { return { id: s0.id, label: s0.label }; }), ph);
      U.syll = H.sylUnits(act, did.syll || {}); U.trouve = H.trouveUnits(act, did.trouve || {});
      W.phonogs = "aucun son de la progression n’a cet exercice";
      W.syll = W.trouve = "aucun mot validé à l’écoute par un adulte pour le moment";
      U.trois = route && K && K.troisUnits && window.ZooGSData ? K.troisUnits(route.items, route.st, window.ZooGSData, did.trois || {}) : [];
      W.trois = "aucun groupe de lettres terminé à évaluer pour le moment";
    }
    return { units: U, why: W };
  }
  function gsxEnv(r, route) {
    var gu = gsxUnits(r, route);
    var X = exo(), I = window.ZooInfer, U = window.ZooDuctus, p = r.p || {}, g = p.gs || {}, order = soundsOrder(), ph = p.phono && typeof p.phono === "object" ? p.phono : {};
    /* « J’entends » : une unité par son de la progression qui a l’exercice (même test que le Zoo de l’élève) */
    var sounds = order.filter(function (s) { return X.phonoOffered && X.phonoOffered(s.id, order) && (!X.phonoKey || X.phonoKey(s.id)); }).map(function (s) { return { id: s.id, label: s.label }; });
    return { P: { xact: X.xaProgClean ? X.xaProgClean(p.xact) : {}, infer: I ? I.progressClean(p.infer) : {}, ductus: U ? U.progressClean(p.ductus) : {},
        phono: { done: ph.done && typeof ph.done === "object" ? ph.done : {}, passes: ph.passes && typeof ph.passes === "object" ? ph.passes : {} }, carte: g.carte && typeof g.carte === "object" ? g.carte : {} },
      cfg: { xact: window.pedaXact || null }, E: { exo: X, infer: I, ductus: U, sounds: sounds, units: gu.units, why: gu.why, gate: window.ZooGSCahier ? window.ZooGSCahier.gate : null } };
  }
  /* « 🎧 Mots à écouter » : contrôle audio des mots de « Je compte les syllabes » et « Je trouve le son ». Un mot n’est proposé aux élèves
     qu’après l’écoute de SON enregistrement par l’enseignant (▶ jusqu’au bout, puis « ✅ Valider ») ; « ❌ Douteux » l’écarte. Réglage settings.gsMots. */
  function gsxMots(ui, own, again) {
    var H = window.ZooGSCahier, map = gsxAudio.map, conf = H.confClean(window.pedaGsMots), st = H.status(conf, map), n = H.counts(conf, map);
    var det = mk("details", "gsx-mots"), sum = mk("summary", null, "🎧 Mots à écouter : " + n.ok + " " + plw(n.ok, "validé", "validés") + " sur " + n.total + (n.ecouter ? " · " + n.ecouter + " à écouter" : "") + (n.sans ? " · " + n.sans + " sans enregistrement" : "") + (n.no ? " · " + n.no + " " + plw(n.no, "écarté", "écartés") : ""));
    det.open = !!ui.motsOpen; det.ontoggle = function () { ui.motsOpen = det.open; };
    det.setAttribute("data-mots-ok", String(n.ok)); det.setAttribute("data-mots-ecouter", String(n.ecouter)); det.setAttribute("data-mots-sans", String(n.sans));
    det.append(sum);
    det.append(mk("p", "gsx-help", "« Je compte les syllabes » et « Je trouve le son » ne proposent que des mots dont vous avez écouté l’enregistrement et que vous avez validés. Écoutez chaque mot jusqu’au bout (▶) : il doit être dit seul, naturellement, et avoir le nombre de syllabes indiqué. Au moindre doute, écartez-le (❌). La voix est une voix de synthèse : seule votre écoute vaut validation. Vos validations valent pour vos classes."));
    if (!map) det.append(mk("p", "msg gsx-nomots", "Aucun enregistrement des mots n’est publié pour le moment : les deux activités restent fermées pour les élèves (elles sont sautées, le parcours continue)."));
    ui.heard = ui.heard || {};
    function setW(w, v) {
      var c = H.confClean(window.pedaGsMots); delete c.ok[w]; delete c.no[w];
      if (v === "ok") c.ok[w] = map.emp[w]; else if (v === "no") c.no[w] = 1;
      window.pedaGsMots = c; if (C.queueSave) C.queueSave("pedaSave"); ui.focus = "mot:" + w; again();
    }
    [1, 2, 3, 4].forEach(function (k) {
      var ws = H.WORDS.filter(function (x) { return x.n === k; }), ul = mk("ul", "gsx-words");
      det.append(mk("h5", null, k + " " + plw(k, "syllabe", "syllabes") + " (" + ws.filter(function (x) { return st[x.w] === "ok"; }).length + " sur " + ws.length + " " + plw(ws.length, "validé", "validés") + ")"));
      ws.forEach(function (x) {
        var li = mk("li", "gsx-word " + st[x.w]); li.setAttribute("data-word", x.w); li.setAttribute("data-st", st[x.w]);
        var play = mk("button", "secondary gsx-wplay", "▶"); play.type = "button"; play.setAttribute("aria-label", "Écouter l’enregistrement du mot « " + x.w + " »");
        if (st[x.w] === "sans") play.disabled = true;
        play.onclick = function () { play.disabled = true; if (!gsxWordPlay(x.w, function () { ui.heard[x.w] = map.emp[x.w]; ui.focus = "ok:" + x.w; again(); })) play.disabled = false; };
        if (ui.focus === "mot:" + x.w) play.setAttribute("data-gsx-focus", "1");
        li.append(play, mk("strong", null, x.w), mk("span", "gsx-cut", x.cut.join(" · ") + " (" + k + ")"));
        li.append(mk("em", "gsx-wst", st[x.w] === "ok" ? "✅ validé à l’écoute" : st[x.w] === "no" ? "❌ écarté (douteux)" : st[x.w] === "sans" ? "pas d’enregistrement" : "🎧 à écouter"));
        if (own && st[x.w] !== "sans") {
          var heard = ui.heard[x.w] === map.emp[x.w];
          if (st[x.w] === "ecouter") {
            var ok = mk("button", "primary gsx-wok", "✅ Valider"); ok.type = "button"; ok.disabled = !heard; ok.title = heard ? "Valider ce mot" : "Écoutez d’abord le mot jusqu’au bout";
            ok.setAttribute("aria-label", "Valider le mot « " + x.w + " » (" + (heard ? "écouté" : "à écouter d’abord") + ")");
            if (ui.focus === "ok:" + x.w) ok.setAttribute("data-gsx-focus", "1");
            ok.onclick = function () { setW(x.w, "ok"); };
            var no = mk("button", "secondary gsx-wno", "❌ Douteux"); no.type = "button"; no.setAttribute("aria-label", "Écarter le mot « " + x.w + " »"); no.onclick = function () { setW(x.w, "no"); };
            li.append(ok, no);
          } else {
            var un = mk("button", "secondary gsx-wundo", st[x.w] === "ok" && H.OK_STATIC[x.w] === map.emp[x.w] && !conf.ok[x.w] ? "❌ Écarter" : "↩ Annuler"); un.type = "button";
            un.setAttribute("aria-label", (st[x.w] === "no" ? "Remettre à écouter le mot « " : "Retirer la validation du mot « ") + x.w + " »");
            un.onclick = function () { setW(x.w, st[x.w] === "ok" && H.OK_STATIC[x.w] === map.emp[x.w] && !conf.ok[x.w] ? "no" : ""); };
            li.append(un);
          }
        }
        ul.append(li);
      });
      det.append(ul);
    });
    var rf = mk("details", "gsx-refus"); rf.append(mk("summary", null, "Mots écartés d’office (" + H.REFUS.length + " exemples) : nombre de syllabes pas stable"));
    var rul = mk("ul", null); H.REFUS.forEach(function (x) { var l = mk("li", null); l.append(mk("strong", null, x[0]), mk("span", null, " : " + x[1])); rul.append(l); }); rf.append(rul); det.append(rf);
    return det;
  }
  function gsCarteView(r, g, route, own, again) {
    var K = window.ZooGSCarte, D = window.ZooGSData, box = mk("div", "gsx");
    if (!K || !route.items.length) return box;
    var sid = r.s.id, uiK = "gsx:" + sid, ui = state.folded[uiK] || (state.folded[uiK] = {}), env = gsxEnv(r, route), list = gsxList(sid, !!route.chosen), shown = gsxShown(r, route);
    var tp = gsxPlace(sid), RP = K.resolve(tp, g.place, route.items, route.st, env.P, env.cfg, env.E);
    var R = K.route(route.items, route.st, shown.list, env.P, env.cfg, env.E, RP), groups = R.groups, cfg = route.cfg, name = r.s.nickname;
    var series = Array.isArray(g.series) ? g.series : [], custom = !!route.chosen, diag = route.diagnostic || {};
    var first = custom ? null : (!diag.done && (Object.keys(diag.answers || {}).length || (!series.length && !(g.rituel && g.rituel.lecture))) ? "D’abord : le défi des lettres (26 lettres, une fois)" : !(g.rituel && g.rituel.lecture) ? "D’abord : la comptine des lettres (ou « Plus tard »)" : null);
    var lecView = RP.path ? K.pathView(route.items, route.st, RP.path).st : route.st;   /* compteurs de séries vus par la mission (placement : étapes à refaire) */
    function aheadOf(l, RR) { return K.ahead(RR, 6, { D: D, gcfg: cfg, st: lecView, P: env.P, cfg: env.cfg, E: env.E, list: l, last: g.suite, first: first, RP: RP }); }
    function gTitle(G, i) { return "Étape " + (i + 1) + " : " + (G.id === "prenom" ? "lettres du prénom " : "lettres ") + G.letters.join(" "); }
    var gi = -1; groups.forEach(function (G, i) { if (G.id === ui.step) gi = i; });
    if (gi < 0) groups.forEach(function (G, i) { if (G.id === R.gid) gi = i; });
    if (gi < 0) gi = groups.length - 1;
    var G = groups[gi], curG = R.gid, doneAll = R.cur < 0;
    box.append(mk("h4", "gsx-h", "🧭 Son parcours"));
    gsxAudio.again = again; gsxAudioLoad();
    /* parcours GS par défaut (gs-carte.js › DEFAULT) ou liste enregistrée pour cet élève */
    var isCustom = gsxCustom(sid), dp = mk("p", "gsx-default"); dp.setAttribute("data-gsx-default", isCustom ? "0" : "1");
    if (shown.plan) dp.setAttribute("data-gsx-plan", "1");
    dp.append(mk("span", null, isCustom ? "Parcours personnalisé pour " + name + " : ses activités insérées sont celles que vous avez enregistrées (les listes de groupes réglées dans le Catalogue ne s’appliquent pas à lui)." : shown.plan ? "Parcours de base de la classe : au moins un groupe a sa liste réglée dans le Catalogue (« Je découvre les lettres · GS »). Les activités marquées « Catalogue » se règlent là-bas, pour tous. Si vous ajoutez ou retirez une activité ici, le parcours de " + name + " devient personnalisé et ne suit plus ces listes." : "Parcours GS par défaut : « Je compte les syllabes », « J’entends un son dans un mot », « Je trouve le son »" + (custom ? "" : ", « Je révise »") + " et l’évaluation « Les trois écritures » sont dans la boucle. Dès que vous ajoutez ou retirez une activité, le parcours de " + name + " devient personnalisé."));
    if (isCustom && own) {
      var rb = mk("button", "secondary gsx-reset", "↩ Revenir au parcours GS par défaut"); rb.type = "button";
      rb.onclick = function () { gsxSave(sid, null); ui.draft = null; ui.note = name + " suit de nouveau le parcours GS par défaut. Sa progression dans chaque activité est gardée."; ui.focus = "note"; again(); };
      dp.append(document.createTextNode(" "), rb);
    }
    box.append(dp);
    /* frise générale : toutes les étapes, l’étape actuelle en rouge */
    box.append(pathRow(groups.map(function (x, i) { return { txt: x.letters.slice(0, 3).join(""), title: gTitle(x, i) + (x.again ? " · à refaire (placement)" : ""), st: x.id === curG ? "cur" : x.done >= x.total && !x.again ? "ok" : x.skip ? "skip" : "todo" }; }), gi, function (k) { ui.step = groups[k].id; ui.draft = null; ui.placing = null; ui.focus = "loop"; again(); }));
    var where = G.id === curG ? "en cours" : G.skip && G.done < G.total ? "sautée par votre placement (ni validée, ni proposée)" : G.done >= G.total && !G.again ? "terminée" : "à venir";
    box.append(mk("p", "pb-c1sel", gTitle(G, gi) + " · " + where + " · " + G.done + " " + plw(G.done, "palier validé", "paliers validés") + " sur " + G.total + (G.again ? " · " + G.again + " à refaire" : "")));
    /* placement manuel : « Ma mission » reprend à l’étape choisie, en avant ou en arrière, sans diagnostic ; rien n’est validé ni effacé */
    if (own) {
      var pz = mk("div", "gsx-place"), atI = -1; groups.forEach(function (x, i) { if (RP.path && x.id === RP.path.at) atI = i; });
      if (atI >= 0) {
        var nRedo = 0; Object.keys(RP.path.redo || {}).forEach(function (c) { nRedo += RP.path.redo[c].length; });
        var pl0 = mk("p", "gsx-placed"); pl0.setAttribute("data-placed", RP.path.at);
        pl0.append(mk("strong", null, "📍 Placé par vous à l’étape " + (atI + 1) + " le " + shortDate(RP.path.ts)), mk("span", null, " · " + (nRedo ? nRedo + " " + plw(nRedo, "palier déjà validé reste à refaire", "paliers déjà validés restent à refaire") : "rien à refaire") + ". Les étapes d’avant ne sont ni validées ni effacées."));
        var off = mk("button", "secondary gsx-placeoff", "Retirer le placement"); off.type = "button";
        off.onclick = function () { gsxPlaceSave(sid, function (o) { delete o.path; }); ui.placing = null; ui.note = "Le placement est retiré : " + name + " reprend à sa première étape non validée. Rien n’a été effacé."; ui.focus = "note"; again(); };
        pl0.append(off); pz.append(pl0);
      }
      if (G.id !== curG || G.again) {
        if (ui.placing !== G.id) {
          var pb = mk("button", "secondary gsx-placebtn", "📍 Placer " + name + " à cette étape"); pb.type = "button";
          pb.onclick = function () { ui.placing = G.id; ui.draft = null; ui.focus = "place"; again(); };
          pz.append(pb);
        } else {
          var ci0 = -1; groups.forEach(function (x, i) { if (x.id === curG) ci0 = i; });
          var back = ci0 < 0 || gi < ci0, will = K.pathRedo(route.items, route.st, G.id) || {}, nW = 0; Object.keys(will).forEach(function (c) { nW += will[c].length; });
          var cf = mk("div", "gsx-placecf"); cf.setAttribute("role", "group"); cf.setAttribute("aria-label", "Placer " + name + " à l’étape " + (gi + 1));
          cf.append(mk("strong", null, (back ? "↩ Revenir" : "⏩ Avancer") + " à l’étape " + (gi + 1) + " : « Ma mission » de " + name + " reprendra ici."));
          cf.append(mk("small", null, back ? "Ses validations sont gardées dans son historique. " + (nW ? nW + " " + plw(nW, "palier déjà validé sera à refaire", "paliers déjà validés seront à refaire") + " à partir de cette étape (même règle de réussite)." : "Rien n’est à refaire.") : "Les étapes d’avant ne sont pas validées à sa place : elles restent « non faites » dans son historique, simplement plus proposées." + (nW ? " " + nW + " " + plw(nW, "palier déjà validé sera à refaire", "paliers déjà validés seront à refaire") + "." : "")));
          cf.append(mk("small", null, "Aucun diagnostic n’est demandé. Vous pouvez retirer ou changer le placement à tout moment."));
          var okP = mk("button", "primary gsx-placeok", "✅ Placer ici"), noP = mk("button", "secondary", "Annuler"); okP.type = noP.type = "button";
          if (ui.focus === "place") okP.setAttribute("data-gsx-focus", "1");
          okP.onclick = function () { gsxPlaceSave(sid, function (o) { o.path = { at: G.id, ts: Date.now() }; }); ui.placing = null; ui.note = name + " est placé à l’étape " + (gi + 1) + ". Enregistré : sa mission reprendra ici à sa prochaine connexion."; ui.focus = "note"; again(); };
          noP.onclick = function () { ui.placing = null; again(); };
          var rowP = mk("div", "gsx-row"); rowP.append(okP, noP); cf.append(rowP); pz.append(cf);
        }
      }
      if (pz.childNodes.length) box.append(pz);
    }
    /* même paire d’actions que les autres parcours : « Modifier » montre les + de la boucle, « Simuler » déroule l’accueil GS pas à pas */
    var pvA = own ? pvGs(r, G, gi) : null, pvU = pvA ? pvUi(ui, "pv", pvA) : null, canEd0 = own && (!pvA || pvU.tool === "edit"), canEd = canEd0;
    if (pvA) box.append(pvTools(pvA, r, pvU, again));
    /* boucle de l’étape */
    var laterDone = groups.slice(gi + 1).some(function (x) { return x.done > 0; }), loop = G.loop, ring = mk("div", "gsx-ring"), ol = mk("ol", "gsx-loop");
    ol.setAttribute("aria-label", "Boucle de l’étape " + (gi + 1) + " : activités dans l’ordre");
    function compDone(c) { var n = 0, t = 0; G.items.forEach(function (it) { if (it.comp === c) { t++; if (route.st[c] && route.st[c].val[it.step.key]) n++; } }); return [n, t]; }
    function nodeName(n) { return n ? (n.t === "comp" ? gsxTitle(n.comp, D.COMP[n.comp].court) : gsxTitle(n.ins.act, gsxInfo(n.ins.act).name)) : null; }
    function fromPlan(ins) { return shown.plan && !list.some(function (x) { return x.id === ins.id; }); }   /* activité venue de la liste d’un groupe réglé dans le Catalogue */
    function passedAt(pos) {   /* un point d’insertion est dépassé si une activité des lettres placée après est déjà validée */
      if (laterDone) return true;
      for (var j = pos; j < loop.length; j++) if (loop[j].t === "comp" && compDone(loop[j].comp)[0] > 0) return true;
      return false;
    }
    function arrow(pos) {
      var li = mk("li", "gsx-arrow"), prev = loop[pos - 1] || null, next = loop[pos] || null, a = mk("span", "gsx-ar", "➜"); a.setAttribute("aria-hidden", "true"); li.append(a);
      if (!canEd) return li;
      var spot = "entre " + (prev ? "« " + nodeName(prev) + " »" : "le départ") + " et " + (next ? "« " + nodeName(next) + " »" : "la sortie"), b = mk("button", "gsx-add", "+"); b.type = "button";
      var after = "";   /* ancre = l’activité des lettres qui précède (« » = départ de la boucle) */
      for (var j = pos - 1; j >= 0; j--) {
        if (loop[j].t === "comp") { after = loop[j].comp; break; }
        if (!loop[j].ins.after) break;
        if (G.comps.indexOf(loop[j].ins.after) >= 0) { after = loop[j].ins.after; break; }
      }
      var gone = passedAt(pos), full = list.length >= K.MAX, on = ui.draft && ui.draft.pos === pos;
      b.setAttribute("data-pos", String(pos));
      if (gone || full) { b.disabled = true; b.title = gone ? "Endroit déjà dépassé par " + name + " : rien ne serait joué ici" : "Pas plus de " + K.MAX + " activités insérées par élève"; }
      else b.title = "Insérer une activité " + spot;
      b.setAttribute("aria-label", b.title); b.setAttribute("aria-expanded", String(!!on));
      if (on) { b.classList.add("on"); if (ui.focus === "add") b.setAttribute("data-gsx-focus", "1"); }
      b.onclick = function () {
        if (on) { ui.draft = null; ui.focus = "add"; again(); return; }
        ui.draft = { pos: pos, at: G.id, after: after, before: next && next.t === "ins" && (next.ins.after || "") === after ? next.ins.id : null, spot: spot, act: null, mode: "etape", rep: 0, n: 1 }; ui.placing = null; ui.focus = "ed"; again();
      };
      li.append(b);
      return li;
    }
    var start = mk("li", "gsx-start", "▶ Départ"); ol.append(start, arrow(0));
    loop.forEach(function (n, k) {
      var li = mk("li", "gsx-node " + n.t);
      if (n.t === "comp") {
        var dc = compDone(n.comp), cur = R.cur >= 0 && R.seq[R.cur].t === "item" && R.seq[R.cur].gid === G.id && R.seq[R.cur].item.comp === n.comp;
        li.classList.add(dc[0] >= dc[1] ? "ok" : cur ? "cur" : "todo");
        li.setAttribute("data-act", n.comp);
        li.append(mk("strong", null, "🔤 " + gsxTitle(n.comp, D.COMP[n.comp].court)), mk("small", null, dc[0] >= dc[1] ? "validée ✓" : (cur ? "en cours · " : "") + dc[0] + " sur " + dc[1] + " " + plw(dc[1], "palier", "paliers")));
      } else {
        var I0 = gsxInfo(n.ins.act), I = { icon: I0.icon, name: gsxTitle(n.ins.act, I0.name), unit: I0.unit, units: I0.units, badge: I0.badge }, s = n.s, here = R.cur >= 0 && R.seq[R.cur].t === "ins" && R.seq[R.cur].gid === G.id && R.seq[R.cur].ins.id === n.ins.id, txt;
        var cat = fromPlan(n.ins), edI = canEd0 && !cat;   /* réglée dans le Catalogue : affichée telle qu’elle est jouée, modifiable là-bas seulement */
        if (s.st === "done") txt = "faite ✓";
        else if (n.passed) txt = "déjà dépassée : pas jouée à cette étape";
        else if (s.st === "skip") txt = "sautée : " + s.why;
        else if (n.ins.act === "ductus" && n.ins.mode !== "complet") txt = (s.letters.length > 1 ? "lettres " : "lettre ") + s.letters.join(", ") + (s.more ? "…" : "");
        else txt = I.unit + " " + (s.pal.next + 1) + " sur " + s.pal.total + (s.need > 1 ? " · exercice " + (s.count + 1) + " sur " + s.need + " de ce tour" : "");
        li.classList.add(s.st === "done" ? "ok" : here ? "cur" : s.st === "skip" || n.passed ? "skip" : "todo");
        li.setAttribute("data-ins", n.ins.id); li.setAttribute("data-act", n.ins.act); if (cat) { li.setAttribute("data-plan", "1"); }
        li.append(mk("strong", null, I.icon + " " + I.name + (n.ins.act === "ductus" ? (n.ins.mode === "complet" ? " (parcours complet)" : " (lettres de l’étape)") : "")));
        if (I.badge) { li.classList.add("pv-eval"); li.append(mk("span", "pv-badge", "📋 " + I.badge)); }
        li.append(mk("small", null, (here ? "à faire maintenant · " : "") + txt));
        if (cat) li.append(mk("small", "gsx-rep", "Catalogue · liste de ce groupe" + (n.ins.words ? " · " + n.ins.words + " à écouter, " + n.ins.good + " justes" : "")));
        if (n.ins.act === "trouve") {   /* seuil d’ouverture : étape de « J’entends un son dans un mot » à valider avant (réglage de l’insertion, pas un réglage global) */
          var fromV = n.ins.from == null ? 10 : n.ins.from;
          if (edI) {
            var fl = mk("label", "gsx-qty"), fs0 = document.createElement("select"); fs0.setAttribute("aria-label", "« " + gsxTitle("trouve", "Je trouve le son") + " » s’ouvre après quelle étape de « J’entends un son dans un mot » ?"); fs0.setAttribute("data-from", "1");
            [0, 5, 10, 15, 23].concat([0, 5, 10, 15, 23].indexOf(fromV) < 0 ? [fromV] : []).sort(function (a, b) { return a - b; }).forEach(function (v) { var fo = document.createElement("option"); fo.value = String(v); fo.textContent = v ? "ouvert après l’étape " + v + " de « J’entends un son dans un mot »" : "ouvert tout de suite"; if (v === fromV) fo.selected = true; fs0.append(fo); });
            fs0.onchange = function () {
              var v = Number(fs0.value);
              gsxSave(sid, gsxList(sid, !!route.chosen).map(function (x) { if (x.id === n.ins.id) x.from = v; return x; }));
              ui.note = "« " + gsxTitle("trouve", "Je trouve le son") + " » : " + (v ? "ouvert après l’étape " + v + " de « J’entends un son dans un mot »" : "ouvert tout de suite") + " pour " + name + ". Enregistré."; ui.focus = "note"; again();
            };
            fl.append(fs0); li.append(fl);
          } else li.append(mk("small", "gsx-rep", fromV ? "ouvert après l’étape " + fromV + " de « J’entends un son dans un mot »" : "ouvert tout de suite"));
        }
        li.append(mk("small", "gsx-rep", n.ins.rep ? GSX_REP[n.ins.rep].toLowerCase() + (n.ins.at !== G.id ? " (depuis une étape précédente)" : "") : "cette étape seulement"));
        /* quantité : nombre d’exercices à chaque tour (pas pour « les lettres de l’étape », réglé par les lettres) */
        if (!(n.ins.act === "ductus" && n.ins.mode !== "complet")) {
          if (edI) {
            var ql = mk("label", "gsx-qty"), qs = document.createElement("select"); qs.setAttribute("aria-label", "Nombre d’exercices de « " + I.name + " » à chaque tour");
            for (var qn = 1; qn <= K.MAXN; qn++) { var qo = document.createElement("option"); qo.value = String(qn); qo.textContent = qn + " " + plw(qn, "exercice", "exercices") + " par tour"; if ((n.ins.n || 1) === qn) qo.selected = true; qs.append(qo); }
            qs.onchange = function () {
              var v = Number(qs.value);
              gsxSave(sid, gsxList(sid, !!route.chosen).map(function (x) { if (x.id === n.ins.id) { if (v > 1) x.n = v; else delete x.n; } return x; }));
              ui.note = "« " + I.name + " » : " + v + " " + plw(v, "exercice", "exercices") + " à chaque tour pour " + name + ". Enregistré. Sa progression dans l’activité est gardée."; ui.focus = "note"; again();
            };
            ql.append(qs); li.append(ql);
          } else if ((n.ins.n || 1) > 1) li.append(mk("small", "gsx-rep", n.ins.n + " exercices par tour"));
        }
        if (edI) {
          var rm = mk("button", "gsx-rm", "✕ Retirer"); rm.type = "button"; rm.setAttribute("aria-label", "Retirer « " + I.name + " » du parcours de " + name + (n.ins.rep ? " (toutes les étapes)" : ""));
          rm.onclick = function () {
            gsxSave(sid, list.filter(function (x) { return x.id !== n.ins.id; }));
            ui.draft = null; ui.note = "« " + I.name + " » est retirée du parcours de " + name + ". Sa progression dans cette activité est gardée."; ui.focus = "note"; again();
          };
          li.append(rm);
        }
      }
      ol.append(li, arrow(k + 1));
    });
    var nextG = groups[gi + 1], rules = G.comps.map(function (c) { return cfg[c].series + "|" + cfg[c].seuil; }), same = rules.every(function (x) { return x === rules[0]; }), c0 = cfg[G.comps[0]];
    var exit = mk("li", "gsx-exit"); exit.append(mk("strong", null, nextG ? "Sortie ➜ étape " + (gi + 2) : "Sortie ➜ fin du parcours GS"), mk("small", null, nextG ? "lettres " + nextG.letters.join(" ") : "puis « À poursuivre »"));
    ol.append(exit); ring.append(ol);
    var back = mk("div", "gsx-back"); back.append(mk("span", null, "↩ Retour au départ : tant qu’une activité des lettres n’est pas validée, « Ma mission » reprend à la première activité non validée de la boucle."));
    ring.append(back); box.append(ring);
    box.append(mk("p", "gsx-cond", "Condition de sortie : toutes les activités des lettres de l’étape sont validées (" + (same ? c0.series + " " + plw(c0.series, "série réussie", "séries réussies d’affilée") + " à " + c0.seuil + " % par palier, sans aide" : "selon le réglage de chaque activité") + "). Une activité insérée se joue une fois à son passage, réussie ou non ; terminée ou indisponible, elle est sautée : elle ne bloque jamais le parcours GS."));
    if (canEd) box.append(mk("small", "muted gsx-help", "Touchez un + sur une flèche pour insérer une activité à cet endroit. Un + grisé : endroit déjà dépassé par " + name + "."));
    if (ui.note) { var note = mk("p", "msg gsx-note", ui.note); note.setAttribute("role", "status"); note.tabIndex = -1; if (ui.focus === "note") note.setAttribute("data-gsx-focus", "1"); box.append(note); ui.note = null; }
    /* éditeur d’insertion : activité, portée, aperçu, puis enregistrement */
    function pvTitle(x) { return x.act ? gsxTitle(x.act, x.title) : x.comp ? gsxTitle(x.comp, x.title) : x.title; }
    function aheadList(lines, newId) {
      var wrapA = mk("div", "gsx-aheadbox"), olp = mk("ol", "gsx-ahead");
      wrapA.append(olp);
      lines.forEach(function (x) {
        if (x.pre || x.end) { var pe = mk("p", x.pre ? "gsx-pre" : "gsx-end"); pe.append(mk("strong", null, x.icon + " " + pvTitle(x))); if (x.detail) pe.append(mk("span", null, " · " + x.detail)); if (x.pre) wrapA.insertBefore(pe, olp); else wrapA.append(pe); return; }
        var li = mk("li", (x.skip ? "skip" : "") + (x.ins && x.ins === newId ? " new" : ""));
        li.append(mk("strong", null, x.icon + " " + pvTitle(x) + (x.ins && x.ins === newId ? " (nouveau)" : "")));
        if (x.detail) li.append(mk("span", null, " · " + x.detail));
        if (x.rule) li.append(mk("small", null, x.rule));
        (x.branches || []).forEach(function (b) { li.append(mk("small", "gsx-br", "↳ " + b)); });
        olp.append(li);
      });
      return wrapA;
    }
    var dr = canEd && ui.draft && ui.draft.at === G.id ? ui.draft : null;
    if (dr) {
      var ed = mk("section", "gsx-ed"); ed.setAttribute("role", "group"); ed.setAttribute("aria-label", "Insérer une activité " + dr.spot);
      ed.append(mk("h5", null, "Insérer " + dr.spot + " (étape " + (gi + 1) + ")"));
      var acts = mk("div", "gsx-acts"); acts.setAttribute("role", "group"); acts.setAttribute("aria-label", "Activité à insérer");
      K.ACTS.forEach(function (a, k) {
        var I = gsxInfo(a), pal = K.paliers(a, env.P, env.cfg, env.E, RP.acts[a]), b = mk("button", "gsx-act" + (dr.act === a ? " on" : "")); b.type = "button";
        b.setAttribute("aria-pressed", String(dr.act === a)); b.setAttribute("data-act", a);
        b.append(mk("strong", null, I.icon + " " + I.name)); if (I.badge) { b.classList.add("pv-eval"); b.append(mk("span", "pv-badge", "📋 " + I.badge)); }
        b.append(mk("small", null, !pal.ready ? "indisponible : " + (pal.why || "pour le moment") : a === "maths" ? "la prochaine étape de sa mission de maths" : pal.next < 0 ? "terminée : " + pal.seen + " sur " + pal.total : I.unit + " " + (pal.next + 1) + " sur " + pal.total + " · " + pal.seen + " " + plw(pal.seen, "fait", "faits")));
        if (!pal.ready || pal.next < 0) b.disabled = true;
        if (ui.focus === "ed" && (dr.act ? dr.act === a : !acts.querySelector("[data-gsx-focus]") && !b.disabled)) b.setAttribute("data-gsx-focus", "1");
        b.onclick = function () { dr.act = a; ui.focus = "ed"; again(); };
        acts.append(b);
      });
      ed.append(acts);
      /* inventaire par famille : ce qui est raccordé au « + » et ce qui reste (jamais de bouton inopérant, la raison est écrite) */
      var nOut = 0; K.FAMILIES.forEach(function (f) { nOut += f.out.length; });
      var offD = mk("details", "gsx-off"), offS = mk("summary", null, "Ce qui est raccordé et ce qui reste, famille par famille (" + nOut + " entrées restantes)"), offL = mk("ul", null);
      offD.open = !!ui.offOpen; offD.ontoggle = function () { ui.offOpen = offD.open; };
      K.FAMILIES.forEach(function (f) {
        var li0 = mk("li", null); li0.setAttribute("data-fam", f.id);
        li0.append(mk("strong", null, f.icon + " " + f.name), mk("span", null, " : raccordé → " + f.in.map(function (a) { return "« " + gsxInfo(a).name + " » (" + K.HOW[a].what + ")"; }).join(", ") + "."));
        if (f.out.length) { var ul0 = mk("ul", null); f.out.forEach(function (o) { var l1 = mk("li", null); l1.setAttribute("data-rest", f.id); l1.append(mk("em", null, "Reste : " + o.name), mk("span", null, " : " + o.why + ".")); ul0.append(l1); }); li0.append(ul0); }
        offL.append(li0);
      });
      offD.append(offS, offL); ed.append(offD);
      function radios(legend, nameK, opts, cur, set) {
        var fs = mk("fieldset", "gsx-fs"); fs.append(mk("legend", null, legend));
        opts.forEach(function (o) {
          var lab = mk("label", "gsx-radio"), inp = document.createElement("input"); inp.type = "radio"; inp.name = nameK + sid; inp.value = String(o[0]); inp.checked = cur === o[0];
          inp.onchange = function () { set(o[0]); ui.focus = nameK + ":" + o[0]; again(); };
          if (ui.focus === nameK + ":" + o[0]) inp.setAttribute("data-gsx-focus", "1");
          lab.append(inp, mk("span", null, o[1])); if (o[2]) lab.append(mk("small", null, o[2]));
          fs.append(lab);
        });
        return fs;
      }
      if (dr.act === "ductus") ed.append(radios("Quelles lettres tracer ?", "gsxm", [["etape", "Les lettres de l’étape", "au plus " + K.DU_PER + " lettres par série ; une étape dont les lettres sont déjà tracées est sautée"], ["complet", "Le parcours complet des lettres", "une lettre à chaque passage, dans l’ordre ; il continue après le parcours GS"]], dr.mode, function (v) { dr.mode = v; }));
      if (dr.act) {
        var all = dr.act === "ductus" && dr.mode === "etape" ? "Sur toutes les étapes avec une lettre, au même endroit" : GSX_REP[1];
        ed.append(radios("Où l’insérer ?", "gsxr", [[0, GSX_REP[0]], [1, all, "à partir de cette étape"], [2, GSX_REP[2], "à partir de cette étape : un rythme plus léger"]], dr.rep, function (v) { dr.rep = v; }));
        var qty = !(dr.act === "ductus" && dr.mode === "etape"), unitsN = gsxInfo(dr.act).units;
        if (qty) {
          var qf = mk("label", "gsx-fs gsx-qtyed"), qsel = document.createElement("select"); qsel.setAttribute("data-qty", "1");
          qf.append(mk("span", "gsx-qlab", "Combien d’exercices à chaque tour ?"));
          for (var qv = 1; qv <= K.MAXN; qv++) { var qop = document.createElement("option"); qop.value = String(qv); qop.textContent = qv === 1 ? "1 exercice (comme avant)" : qv + " exercices : " + qv + " " + unitsN + " à la suite, là où il en est"; if ((dr.n || 1) === qv) qop.selected = true; qsel.append(qop); }
          if (ui.focus === "gsxn") qsel.setAttribute("data-gsx-focus", "1");
          qsel.onchange = function () { dr.n = Number(qsel.value); ui.focus = "gsxn"; again(); };
          qf.append(qsel); ed.append(qf);
        }
        var neu = { id: "new", act: dr.act, at: dr.at, after: dr.after, rep: dr.rep }; if (dr.act === "ductus") neu.mode = dr.mode; if (qty && dr.n > 1) neu.n = dr.n;
        var l2 = list.slice(), bi = -1; l2.forEach(function (x, k) { if (x.id === dr.before) bi = k; }); if (bi >= 0) l2.splice(bi, 0, neu); else l2.push(neu);
        var R2 = K.route(route.items, route.st, l2, env.P, env.cfg, env.E, RP), lines = aheadOf(l2, R2), seen = lines.some(function (x) { return x.ins === "new"; });
        var pv = mk("div", "gsx-pv"); pv.setAttribute("role", "region"); pv.setAttribute("aria-live", "polite"); pv.setAttribute("aria-label", "Aperçu avant enregistrement");
        pv.append(mk("h5", null, "👀 Ce que cet élève verra ensuite"), aheadList(lines, "new"));
        if (!seen) pv.append(mk("p", "gsx-far", "L’activité insérée n’est pas dans ses " + lines.length + " prochaines étapes de travail : elle arrivera à l’étape " + (gi + 1) + ", à l’endroit choisi."));
        pv.append(mk("small", "muted", "Calculé avec ses résultats actuels et les règles du Zoo de l’élève. Une roue gagnée passe toujours avant. Les autres élèves ne changent pas."));
        ed.append(pv);
      }
      var row = mk("div", "gsx-row"), ok = mk("button", "primary", "✅ Enregistrer pour " + name), no = mk("button", "secondary", "Annuler"); ok.type = no.type = "button";
      ok.disabled = !dr.act;
      ok.onclick = function () {
        var fresh = gsxList(sid, !!route.chosen), item = { id: K.newId(fresh), act: dr.act, at: dr.at, after: dr.after, rep: dr.rep }, at = -1; if (dr.act === "ductus") item.mode = dr.mode;
        if (dr.n > 1 && !(dr.act === "ductus" && dr.mode === "etape")) item.n = dr.n;
        fresh.forEach(function (x, k) { if (x.id === dr.before) at = k; }); if (at >= 0) fresh.splice(at, 0, item); else fresh.push(item);
        gsxSave(sid, fresh);
        ui.note = "« " + gsxInfo(dr.act).name + " » est insérée dans le parcours de " + name + " (" + (dr.rep ? GSX_REP[dr.rep].toLowerCase() : "cette étape seulement") + (item.n ? ", " + item.n + " exercices par tour" : "") + "). Enregistré.";
        ui.draft = null; ui.focus = "note"; again();
      };
      no.onclick = function () { ui.draft = null; ui.focus = "add"; ui.back = dr.pos; again(); };
      row.append(ok, no); ed.append(row); box.append(ed);
    }
    /* ce que l’élève verra ensuite, sans rien changer (replié) */
    if (!dr) {
      if (window.ZooGSCahier) box.append(gsxMots(ui, own, again));
      var det = mk("details", "gsx-det"), sum = mk("summary", null, "👀 Ce que cet élève verra ensuite");
      det.open = !!ui.aheadOpen; det.ontoggle = function () { ui.aheadOpen = det.open; };
      det.append(sum, aheadList(aheadOf(list, R), null)); box.append(det);
    }
    /* progression propre de chaque activité insérée : ses vrais paliers, indépendants des étapes GS */
    var shown = []; list.forEach(function (x) { if (shown.indexOf(x.act) < 0) shown.push(x.act); });
    Object.keys(RP.acts).forEach(function (a) { if (shown.indexOf(a) < 0) shown.push(a); });
    if (shown.length) {
      var au = mk("div", "gsx-autos"); au.append(mk("h5", null, "Progressions propres (indépendantes des étapes GS)"));
      shown.forEach(function (a) {
        var I = gsxInfo(a), pal = K.paliers(a, env.P, env.cfg, env.E, RP.acts[a]), rowA = mk("div", "gsx-auto"); rowA.setAttribute("data-auto", a);
        var canPl = canEd && pal.ready && a !== "maths" && !(a === "ductus" && !list.some(function (x) { return x.act === "ductus" && x.mode === "complet"; }));   /* « lettres de l’étape » suit l’étape : pas de placement propre */
        var head = mk("p", null); head.append(mk("strong", null, I.icon + " " + I.name), mk("span", "gsx-count", a === "maths" ? (pal.ready ? "progression tenue par le Zoo de Calcul (carte Maths de la fiche)" : "indisponible : " + (pal.why || "pour le moment")) : pal.ready ? pal.done + " sur " + pal.total + " " + I.units + (a === "infer" ? " réussies" + (pal.seen > pal.done ? " · " + pal.seen + " écoutées" : "") : "") : "indisponible"));
        rowA.append(head);
        if (pal.ready && a !== "maths") {
          var dots = mk("div", "gsx-dots" + (pal.total > 12 ? " many" : "")); dots.setAttribute("role", "img");
          dots.setAttribute("aria-label", I.name + " : " + pal.done + " sur " + pal.total + " " + I.units + (a === "infer" ? " réussies" : "") + (pal.next >= 0 ? ", prochain : " + I.unit + " " + (pal.next + 1) : ", terminé"));
          if (canPl) { dots.removeAttribute("role"); dots.setAttribute("role", "group"); }
          pal.list.forEach(function (q, k) {
            var cls = (k === pal.next ? "cur" : q.done ? "ok" : q.skip ? "skip" : "") + (q.redo ? " redo" : ""), d = mk(canPl ? "button" : "i", cls, a === "ductus" ? q.k : String(k + 1));
            d.title = q.name + (q.redo ? " · à refaire (placement)" : q.done ? " · fait" : q.skip ? " · sauté par votre placement (ni fait, ni proposé)" : k === pal.next ? " · prochain" : "");
            if (canPl) {
              d.type = "button"; d.setAttribute("data-unit", q.k); d.setAttribute("aria-label", d.title + ". Placer " + name + " ici");
              if (ui.focus === "unit:" + a + ":" + q.k) d.setAttribute("data-gsx-focus", "1");
              d.onclick = function () { ui.unit = ui.unit && ui.unit.act === a && ui.unit.k === q.k ? null : { act: a, k: q.k, i: k }; ui.focus = "unitcf"; again(); };
            }
            dots.append(d);
          });
          rowA.append(dots, mk("small", "muted", pal.next >= 0 ? "Prochain : " + I.unit + " " + (pal.next + 1) + (a === "infer" || a === "ductus" ? "" : " · " + pal.list[pal.next].name) + (pal.list[pal.next].redo ? " (à refaire)" : "") : "Terminée : elle n’est plus proposée et ne retarde rien."));
          /* placement manuel dans l’activité : toucher une unité, confirmer ; rien n’est validé ni effacé */
          if (pal.placed) {
            var nR = pal.list.filter(function (q) { return q.redo; }).length, pa = mk("p", "gsx-placed"); pa.setAttribute("data-placed-act", a);
            pa.append(mk("strong", null, "📍 Placé par vous : " + I.unit + " " + (pal.from + 1)), mk("span", null, " · " + (nR ? nR + " à refaire" : "rien à refaire") + " · ce qui précède n’est ni validé ni effacé."));
            var offA = mk("button", "secondary gsx-placeoff", "Retirer le placement"); offA.type = "button";
            offA.onclick = function () { gsxPlaceSave(sid, function (o) { if (o.acts) delete o.acts[a]; }); ui.unit = null; ui.note = "« " + I.name + " » : placement retiré. " + name + " reprend à la première unité qu’il n’a pas faite."; ui.focus = "note"; again(); };
            pa.append(offA); rowA.append(pa);
          } else if (canPl) rowA.append(mk("small", "muted gsx-help", "Touchez un rond pour placer " + name + " à cet endroit de l’activité (en avant ou en arrière)."));
          if (canPl && ui.unit && ui.unit.act === a && pal.list[ui.unit.i] && pal.list[ui.unit.i].k === ui.unit.k) {
            var uq = pal.list[ui.unit.i], willU = (K.unitRedo(a, uq.k, env.P, env.cfg, env.E) || []).length, backU = pal.next < 0 || ui.unit.i < pal.next;
            var cu = mk("div", "gsx-placecf"); cu.setAttribute("role", "group"); cu.setAttribute("aria-label", "Placer " + name + " : " + uq.name);
            cu.append(mk("strong", null, (backU ? "↩ Revenir" : "⏩ Avancer") + " à : " + I.unit + " " + (ui.unit.i + 1) + " sur " + pal.total + " (" + uq.name + ")"));
            cu.append(mk("small", null, "« " + I.name + " » reprendra ici à son prochain tour. " + (willU ? willU + " " + plw(willU, "unité déjà faite sera rejouée", "unités déjà faites seront rejouées") + " (ses réussites restent dans son historique). " : "") + "Ce qui précède n’est pas validé à sa place."));
            var okU = mk("button", "primary gsx-placeok", "✅ Placer ici"), noU = mk("button", "secondary", "Annuler"); okU.type = noU.type = "button";
            if (ui.focus === "unitcf") okU.setAttribute("data-gsx-focus", "1");
            okU.onclick = function () { gsxPlaceSave(sid, function (o) { o.acts = o.acts || {}; o.acts[a] = { k: uq.k, ts: Date.now() }; }); ui.unit = null; ui.note = "« " + I.name + " » : " + name + " est placé à " + I.unit + " " + (pal.list.indexOf(uq) + 1) + ". Enregistré."; ui.focus = "note"; again(); };
            noU.onclick = function () { ui.unit = null; again(); };
            var rowU = mk("div", "gsx-row"); rowU.append(okU, noU); cu.append(rowU); rowA.append(cu);
          }
        }
        au.append(rowA);
      });
      box.append(au);
    }
    /* GS terminé : ce qui reste à poursuivre, à tour de rôle, sans rouvrir le parcours GS */
    if (doneAll && list.length) {
      var S = K.suite(list, env.P, env.cfg, env.E, g.suite, RP), su = mk("div", "gsx-suite");
      su.append(mk("h5", null, "🎯 À poursuivre (parcours GS terminé)"));
      if (!S.length) su.append(mk("p", null, "Tout est terminé : il ne reste rien à poursuivre."));
      else {
        var sl = mk("ol", null);
        S.forEach(function (o, k) { var I = gsxInfo(o.act); sl.append(mk("li", null, I.icon + " " + I.name + " : " + I.unit + " " + (o.pal.next + 1) + " sur " + o.pal.total + (k === 0 ? " · proposé en premier" : ""))); });
        su.append(sl, mk("small", "muted", "Proposées à tour de rôle sur son accueil. Les lettres restent en entraînement libre : le parcours GS n’est pas rouvert."));
      }
      box.append(su);
    }
    setTimeout(function () { if (!document.contains(box)) return;   /* vue déjà redessinée : le curseur revient à la nouvelle */
      try { var f = box.querySelector("[data-gsx-focus]") || (ui.focus === "add" && ui.back != null ? box.querySelector('.gsx-add[data-pos="' + ui.back + '"]') : null); if (f && ui.focus) f.focus(); ui.focus = null; ui.back = null; } catch (e) {} }, 0);
    return box;
  }
  /* ===== Parcours visuel universel et simulateur pas à pas (15/12/2026 ; d’abord une étape du CP, puis tous les parcours existants) =====
     Dans la fiche d’un élève, le détail d’une étape propose « Modifier » et « Simuler » : même écran pour chaque famille de parcours.
     Une famille = un ADAPTATEUR (pvLec : lecture CP, un son ; pvGs : lecture GS, une étape de lettres ; pvCalc : maths CP, un palier ; maths GS / CE1, une étape).
     L’adaptateur dit : quelle étape, quelles activités, comment nettoyer et enregistrer la boucle de CET élève pour CETTE étape, et quel moteur interroger.
     - Modifier : cartes reliées, « + » au point d’insertion, Monter / Descendre, aperçu avant un enregistrement explicite (une seule clé écrite).
     - Simuler : pas à pas, série réussie ou non, à partir de la progression du jour et des réglages enregistrés.
     Aucune règle n’est réécrite ici : un cadre invisible ouvre le vrai Zoo en aperçu (zoo-connecte.html ou labo-calcul.html ?apercu=1, ni compte ni sauvegarde),
     lui donne une copie de la progression et des réglages, et lit la vraie décision de l’accueil (window.ZooSim : load, state, step, avail).
     La simulation n’écrit rien : ni réglage, ni progression, ni score, ni pièce, ni récompense.
     Pour un nouveau niveau (CE1 lecture, CM1…) : écrire son adaptateur et, côté élève, exposer la décision de son accueil dans ZooSim. */
  var PV = { zoo: { frame: null, api: null, st: "idle", src: "zoo-connecte.html?apercu=1&version=2" }, calc: { frame: null, api: null, st: "idle", src: "labo-calcul.html?apercu=1" } };
  var PV_ACT = lecDict({ phono: ["🖼️", "phono", "J’entends"], listen: ["👂", "listen", "J’écoute"], write: ["✏️", "write", "J’écris"], read: ["📖", "read", "Je lis"], compr: ["🧩", "compr", "Je comprends"], vocab: ["🗂️", "vocab", "J’apprends des mots"], decomp: ["✂️", "decomp", "Je décompose"], infer: ["🧠", "infer", "J’infère"], debut: ["🚀", "debut", "J’entends le début"], fin: ["🏁", "fin", "J’entends la fin"], ductus: ["✍️", "ductus", "Je trace la lettre"], homo: ["📝", "homo", "Je distingue les homophones"], posit: ["📍", "", "Diagnostic de positionnement"] }, true);
  /* ===== Positionnement autonome en décodage (18/12/2026) : attribué par le « + » du parcours visuel d’une étape de lecture CP, jamais ailleurs.
     Réglage : window.pedaPosit[élève] = { asg: { ts, son, pos }, decs: { ts de la passation: décision } } (settings.posit, positionnement.js).
     Ce n’est pas une activité du parcours (absente de ZooExo.PATH_EXTRA) : ni par défaut, ni pour la classe, ni hors classe. ===== */
  var PO = "posit";
  function poStore() { if (!window.pedaPosit || typeof window.pedaPosit !== "object") window.pedaPosit = {}; return window.pedaPosit; }
  function poAsg(sid) { var o = poStore()[sid]; return o && o.asg ? o.asg : null; }
  function poRuns(r) { return window.ZooPosit ? window.ZooPosit.progClean((r.p || {}).posit) : { runs: [] }; }
  function poDay(ts) { var d = new Date(ts); return d.getDate() + "/" + (d.getMonth() + 1); }
  /* passation terminée que l’enseignant de l’élève n’a pas encore traitée (jamais montrée pour l’élève d’un autre) */
  function poReview(r) { return window.ZooPosit && window.ZooPositUI && pvMine(r) ? window.ZooPosit.toReview(poStore()[r.s.id], (r.p || {}).posit) : null; }
  function poTreated(r) { var Z = window.ZooPosit; if (!Z || !window.ZooPositUI || !pvMine(r)) return null; var run = Z.lastDone(poRuns(r)), o = poStore()[r.s.id]; return run && o && o.decs && o.decs[String(run.ts)] ? run : null; }
  function poKit(r, run) { var k = diagKit(r); k.run = run; k.store = poStore; return k; }
  function poOpen(r, run) { window.ZooPositUI.open(poKit(r, run)); }
  /* « Pilotage en direct » : un élément par élève dont la passation est terminée, puis les rapports déjà traités (repliés) */
  function poBox(side, rows) {
    var todo = [], seen = [];
    rows.forEach(function (r) { var a = poReview(r); if (a) todo.push([r, a]); else { var t = poTreated(r); if (t) seen.push([r, t]); } });
    if (!todo.length && !seen.length) return;
    var b = mk("div", "pb-nowbox pb-posit"); b.setAttribute("data-n", String(todo.length));
    b.append(mk("h4", null, "📍 Positionnements à examiner · " + todo.length));
    todo.sort(function (x, y) { return (x[1].end || 0) - (y[1].end || 0); }).forEach(function (x) {
      var bt = mk("button", "pb-nowrow pb-posrow"); bt.type = "button"; bt.setAttribute("data-sid", x[0].s.id); bt.title = "Ouvrir le rapport de " + x[0].s.nickname;
      bt.append(mk("strong", null, x[0].s.nickname), mk("span", null, " · Positionnement à examiner"));
      bt.onclick = function () { poOpen(x[0], x[1]); }; b.append(bt);
    });
    if (!todo.length) b.append(mk("p", "muted", "Rien à examiner pour le moment."));
    if (seen.length) {
      var d = document.createElement("details"); d.className = "pb-posdone"; d.append(mk("summary", null, "Rapports déjà traités · " + seen.length));
      seen.forEach(function (x) { var bt = mk("button", "pb-nowrow pb-posrow done"); bt.type = "button"; bt.setAttribute("data-sid", x[0].s.id); bt.append(mk("strong", null, x[0].s.nickname), mk("span", null, " · rapport du " + poDay(x[1].end || x[1].ts))); bt.onclick = function () { poOpen(x[0], x[1]); }; d.append(bt); });
      b.append(d);
    }
    side.append(b);
  }
  /* colonnes « sons × activités » de la fiche (même ordre que r.grid) : intitulés du registre */
  function gridNames() {
    return [["🖼️", "phono", "J’entends"], ["👂", "listen", "J’écoute"], ["✏️", "write", "J’écris"], ["📖", "read", "Je lis"], ["🧩", "compr", "Je comprends"], ["🗂️", "vocab", "J’apprends des mots"], ["✂️", "decomp", "Je décompose"], ["🧠", "infer", "J’infère"], ["🚀", "debut", "J’entends le début"], ["🏁", "fin", "J’entends la fin"], ["🧩", "", "Je résous"], ["⚖️", "", "Je compare"], ["📏", "", "Je place"], ["✍️", "ductus", "Je trace la lettre"], ["📝", "homo", "Je distingue les homophones"]]
      .map(function (x) { return x[0] + " " + (x[1] ? lecName(x[1], x[2]) : x[2]); });
  }
  function pvName(a) { var x = PV_ACT[a]; return x ? x[0] + " " + x[1] : a; }
  function pvMine(r) { return !!(C.simPayload && C.currentUser && r.s.teacher_id === C.currentUser.id); }
  function pvCopy(o) { return JSON.parse(JSON.stringify(o || {})); }
  /* ----- lecture CP : la boucle d’un élève pour un son (settings.paths.bySound.students[élève][son], ZooExo.pathBySoundFor) ----- */
  function pvPaths(sid, step, steps) {
    var P = pvCopy(window.pedaPaths);
    if (steps === undefined) return P;
    if (!P.bySound || !P.bySound.students) P.bySound = { students: {} };
    var m = P.bySound.students[sid] || (P.bySound.students[sid] = {});
    if (steps) m[step] = steps.slice(); else delete m[step];
    return P;
  }
  function pvContent(a, av) {
    if (!av) return "";
    var KW = { s: "syllabes", m: "mots", t: "texte" };
    if (av[a] === false) return "pas d’exercice pour ce son : étape sautée";
    if (a === "read") return av.kinds.map(function (k) { return KW[k]; }).join(" · ") + " (une lecture chacun)";
    if (a === "ductus") return (av.letters.length > 1 ? "lettres " : "lettre ") + av.letters.join(", ");
    if (a === "decomp") return av.words.length ? "mots : " + av.words.join(", ") : "";
    if (a === "listen") return av.need.listen + " " + plw(av.need.listen, "série à réussir", "séries à réussir");
    if (a === "write") return av.need.write + " " + plw(av.need.write, "série à réussir", "séries à réussir");
    if (a === "phono") return "images où l’on entend le son";
    if (a === "compr") return "mots du son et leurs images";
    if (a === "infer") return "3 histoires à écouter";
    if (a === "homo") return "une série d’homophones, la famille est choisie par le Zoo";
    if (a === "vocab") return "le prochain imagier de la progression";
    if (a === "debut" || a === "fin") return "une série, au niveau où il en est";
    return "";
  }
  /* après un enregistrement : la ligne de l’élève est recalculée avec sa nouvelle boucle (sans relire le serveur) */
  function pvRefresh(r) {
    var rows = state.rows || [], i = rows.indexOf(r); if (i < 0) return;
    var n = analyse(r.s, r.row); n.liveAt = Math.max(n.liveAt || 0, r.liveAt || 0); n.calc = r.calc || null;
    rows[i] = n; classify(rows);
  }
  function pvLec(r, step) {
    var X = exo(), sid = r.s.id, name = r.s.nickname, sn = soundName(step), ids = soundsOrder().map(function (x) { return x.id; });
    if (!(pvMine(r) && X.pathBySoundFor && C.stepPathSave && ids.indexOf(step) >= 0)) return null;
    var ACTS = ["phono", "listen", "write", "read", "compr", "vocab", "decomp", "infer", "debut", "fin", "resous", "compare", "place", "ductus", "homo"];
    /* « Diagnostic de positionnement » : une carte à part dans la boucle (jamais écrite dans settings.paths) ; sa place = le nombre d’activités avant elle */
    var Zp = window.ZooPosit;
    function stored() { var P = window.pedaPaths, m = P && P.bySound && P.bySound.students && P.bySound.students[sid]; return m && Array.isArray(m[step]) ? m[step].slice() : null; }
    function baseL() { var m = X.defaultPathBySound(window.pedaPaths, sid, r.s.class_id)[step]; return (m || X.pathFor(window.pedaPaths, sid, r.s.class_id)).slice(); }
    function poHere() { var a = Zp ? poAsg(sid) : null; return a && a.son === step ? a : null; }
    function poDone() { var a = poHere(), run = a ? Zp.runOf(poRuns(r), a.ts) : null; return run && run.done ? run : null; }
    function split(list) { return { k: list.indexOf(PO), plain: list.filter(function (x) { return x !== PO; }) }; }
    function poSet(k) {
      var S = poStore(), one = S[sid] || (S[sid] = {}), a = one.asg;
      if (k >= 0) { if (a && a.son === step) a.pos = k; else one.asg = { ts: Date.now(), son: step, pos: k }; }
      else if (a && a.son === step) delete one.asg;
      if (!one.asg && !one.decs) delete S[sid];
      if (C.queueSave) C.queueSave("pedaSave");
    }
    function poText() {
      var a = poHere(), run = a ? Zp.runOf(poRuns(r), a.ts) : null, other = Zp ? poAsg(sid) : null;
      if (run && run.done) return "fait le " + poDay(run.end || run.ts) + " · le rapport est dans « Pilotage en direct »";
      if (run && run.ans.length) return "commencé : " + name + " le reprendra où il s’est arrêté";
      return "seul, en lecture silencieuse · 4 à 6 minutes · une seule fois, à cet endroit de « Ma mission »" + (other && other.son !== step && Zp.pending(other, poRuns(r)) ? " · remplace celui prévu au son « " + soundName(other.son) + " »" : "");
    }
    return { eng: "zoo", fam: "lcp", id: step, title: "étape « " + sn + " »", the: "l’étape « " + sn + " »", to: "à l’étape « " + sn + " »", start: "▶ Départ de l’étape « " + sn + " »", exit: "🏁 Sortie ➜ son suivant",
      scope: "Seulement pour " + name + " et seulement pour le son « " + sn + " ». La classe, les autres élèves et les autres sons ne changent pas. Rien n’est enregistré avant « Enregistrer ».",
      own: function () { var m = stored(), a = poHere(); if (!a) return m; var l = m || baseL(); l.splice(Math.min(a.pos, l.length), 0, PO); return l; },
      base: baseL,
      name: pvName, plain: function (a) { return PV_ACT[a] ? PV_ACT[a][1] : a; },
      badge: function (a) { return a === PO ? "Évaluation" : ""; },
      rest: function (draft) { return X.PATH_ACTS.concat(X.PATH_EXTRA).filter(function (a) { return draft.indexOf(a) < 0 && PV_ACT[a]; }).concat(Zp && window.ZooPositUI && draft.indexOf(PO) < 0 ? [PO] : []); },
      clean: function (next) {
        var sp = split(next), c = X.pathClean(sp.plain), say = c && c.join() !== sp.plain.join() ? "« " + lecName("compr", "Je comprends") + " » reste après « " + lecName("read", "Je lis") + " » : l’élève retrouve les images des mots qu’il vient de lire." : "";
        if (c && sp.k >= 0) c.splice(Math.min(sp.k, c.length), 0, PO);
        return { list: c, say: say };
      },
      lock: function () { return null; },
      /* réattribuer : une nouvelle passation au même endroit (enregistré tout de suite) ; l’ancien rapport reste consultable */
      extra: function (a, after) {
        if (a !== PO || !poDone()) return null;
        var b = mk("button", "secondary pv-redo", "↻ Réattribuer (nouvelle passation)"); b.type = "button";
        b.onclick = function () { var one = poStore()[sid]; if (!one || !one.asg) return; one.asg = { ts: Date.now(), son: step, pos: one.asg.pos }; if (C.queueSave) C.queueSave("pedaSave"); after("✓ Nouveau diagnostic de positionnement attribué à " + name + " : il le fera une fois, au même endroit."); };
        return b;
      },
      payload: function (steps) {
        var sp = steps ? split(steps) : null, plain = steps === undefined ? undefined : sp && sp.plain.join() !== baseL().join() ? sp.plain : null;
        var pl = C.simPayload(r.s, r.p || {}, pvPaths(sid, step, plain)); if (!pl.settings.comprehension) pl.comprehension = pvCopy(state.comprCatalog);
        if (steps !== undefined && Zp) {   /* brouillon : l’aperçu place (ou retire) le positionnement comme il le sera une fois enregistré */
          var P = pvCopy(poStore()), one = P[sid] || (P[sid] = {}), a = poHere();
          if (sp && sp.k >= 0) one.asg = { ts: a ? a.ts : 1, son: step, pos: sp.k }; else if (one.asg && one.asg.son === step) delete one.asg;
          pl.settings.posit = P;
        }
        return pl;
      },
      avail: function (api) { return api.avail(step); },
      inStep: function (s) { return !!s.kind && !s.remed && !s.gs && !!s.sound && s.sound.id === step; },
      content: function (a, av) { return a === PO ? poText() : pvContent(a, av); }, off: function (a, av) { return a !== PO && !!av && av[a] === false; },
      /* progression indépendante (progressions.js) : sa carte (total, validées, reprise) et le quota par passage de CET élève (tous ses sons) */
      prog: function (a) {
        var Z = window.ZooProg, I = window.ZooInfer;
        if (a !== "infer" || !Z || !I || !I.card || !C.perPassSave) return null;
        return { card: I.card(r.p && r.p.infer), quota: Z.quotaOf(window.pedaPaths && window.pedaPaths.perPass, sid, r.s.class_id, a), all: "tous les sons de " + name,
          more: function (c) { return c.heard ? c.heard + " " + plw(c.heard, "histoire écoutée", "histoires écoutées") + ", " + c.right + " " + plw(c.right, "juste", "justes") : ""; },
          set: function (n) { return C.perPassSave("lecture", "students", sid, a, n); } };
      },
      done: function (a) { if (a === PO) return !!poDone(); var g = (r.grid && r.grid[step]) || []; return g[ACTS.indexOf(a)] === true; },
      whenNow: "Dès maintenant, pour le son « " + sn + " » :", whenLater: function (n) { return "Quand il arrivera au son « " + sn + " » (encore " + n + " " + plw(n, "série à réussir", "séries à réussir") + " avant) :"; },
      behind: function (walk) { return walk.before === 0 && walk.list.length && r.next && ids.indexOf(r.next.id) > ids.indexOf(step) ? "⚠️ " + name + " a déjà dépassé ce son : dès sa prochaine connexion, « Ma mission » le ramènera ici pour :" : ""; },
      skipWhy: function (a, av) { return av && av[a] === false ? " (pas d’exercice pour ce son)" : " (déjà fait ou compté comme fait)"; },
      stops: "« Ma mission » s’arrête avant ce son pour l’instant.", usual: "Remettre les activités habituelles de ce son (à enregistrer ensuite)",
      save: function (steps) {
        var sp = steps ? split(steps) : { k: -1, plain: null }, plain = sp.plain && sp.plain.join() !== baseL().join() ? sp.plain : null;
        if (!C.stepPathSave(sid, step, plain)) return false;
        if (Zp) poSet(sp.k);
        pvRefresh(r); return true;
      },
      saved: function (steps) {
        var po = steps && steps.indexOf(PO) >= 0 ? " 📍 Diagnostic de positionnement attribué : " + name + " le fera seul, une fois, à cet endroit de « Ma mission ». Son rapport arrivera dans « Pilotage en direct »." : "";
        return (steps && (steps.length > 1 || !po) ? "✓ Étape « " + sn + " » enregistrée pour " + name + " seulement." : po ? "✓ Enregistré pour " + name + " seulement." : "✓ " + name + " reprend le parcours habituel pour le son « " + sn + " ».") + po;
      } };
  }
  /* ----- lecture GS : une étape de lettres. « Modifier » = les + de la boucle (gsCarteView, réglage paths.gs.inserts) ; « Simuler » = l’accueil GS ----- */
  function pvGs(r, G, gi) {
    if (!(pvMine(r) && window.ZooGSCarte)) return null;
    return { eng: "zoo", fam: "lgs", id: G.id, inline: true, title: "étape " + (gi + 1) + " (lettres " + G.letters.join(" ") + ")", the: "l’étape " + (gi + 1), to: "à l’étape " + (gi + 1),
      payload: function () { return C.simPayload(r.s, r.p || {}, pvCopy(window.pedaPaths)); },
      inStep: function (s) { return !!s.kind && !!s.gs && s.step === G.id; } };
  }
  /* ----- maths : CP = la boucle d’un élève pour un palier (settings.calcPaths.byStep.students[élève]["cp:palier"], CalcEngine.pathFor) ;
     GS et CE1 = simulation seulement (leur parcours ne se règle qu’en entier : Pédagogie › Parcours des élèves) ----- */
  function pvCalc(r, cs) {
    var T = window.CalcTeacher, sid = r.s.id, name = r.s.nickname, kit = pvMine(r) && T && T.simKit ? T.simKit(sid) : null;
    if (!kit || !cs) return null;
    var K = C.calcStepSave && T.stepKit ? T.stepKit(sid) : null, g = kit.grade, pal = K && K.grade === g && cs.pal && K.pals.indexOf(cs.pal) >= 0 ? cs.pal : null;
    function paths(steps) {
      var P = pvCopy(window.pedaCalcPaths);
      if (!pal || steps === undefined) return P;
      if (!P.byStep || !P.byStep.students) P.byStep = { students: {} };
      var m = P.byStep.students[sid] || (P.byStep.students[sid] = {});
      if (steps) m[g + ":" + pal] = steps.slice(); else delete m[g + ":" + pal];
      return P;
    }
    var A = { eng: "calc", fam: "c" + kit.grade, maths: true,
      payload: function (steps) { var pl = C.simPayload(r.s, kit.progress || {}, null, paths(steps)); pl.lab = pvCopy(kit.lab); pl.assignment = kit.assignment ? pvCopy(kit.assignment) : null; pl.mult = kit.mult ? pvCopy(kit.mult) : null; return pl; } };
    if (!pal) {
      A.id = cs.key; A.title = "étape « " + cs.label + " »"; A.the = "l’" + A.title; A.to = "à l’" + A.title;
      A.inStep = function (s) { return !!s.kind && !s.assigned && s.step === cs.key; };
      A.noEdit = "Cette étape n’est rattachée à aucun palier : pas de modification ici. Le parcours de " + name + " se règle en entier dans Pédagogie › Parcours des élèves.";
      return A;
    }
    var pi = K.pals.indexOf(pal), pl = K.label(pal);
    function nm(a) { return g === "gs" && a === "nombres" ? "🔢 Les nombres du palier" : K.names[a] ? K.names[a].icon + " " + K.names[a].title : a; }
    A.id = pal; A.title = "palier « " + pl + " »"; A.the = "le " + A.title; A.to = "au " + A.title; A.start = "▶ Départ du palier « " + pl + " »"; A.exit = "🏁 Sortie ➜ palier suivant";
    A.scope = "Seulement pour " + name + " et seulement pour le palier « " + pl + " ». La classe, les autres élèves, les autres paliers et son parcours complet ne changent pas. Rien n’est enregistré avant « Enregistrer ».";
    if (g === "gs") A.scope += " Avec un palier modifié, l’accueil de " + name + " devient « Ma mission » : un seul bouton, les nombres du palier puis les activités ajoutées.";
    A.own = function () { return K.own(pal); }; A.base = function () { return K.base(pal); };
    A.name = nm; A.plain = function (a) { return g === "gs" && a === "nombres" ? "Les nombres du palier" : K.names[a] ? K.names[a].title : a; };
    A.rest = function (draft) { return K.acts.filter(function (a) { return draft.indexOf(a) < 0; }); };
    A.clean = function (next) { var c = K.clean(pal, next); return { list: c, say: c && c.join() !== next.join() ? (g === "gs" ? "Les nombres du palier restent en premier." : "« Écouter » reste en premier : un calcul attend que ses nombres soient reconnus.") : "" }; };
    A.lock = function (a) { return a === "nombres" ? { move: true, rm: true, why: g === "gs" ? "Les nombres ouvrent le palier : ils restent en premier" : "« Écouter » ouvre le palier : il reste en premier" } : a === "echecs" ? { rm: true, why: "Les échecs se règlent dans le parcours complet" } : null; };
    A.avail = function (api) { return api.avail(pal); };
    A.inStep = function (s) { return !!s.kind && !s.assigned && s.band === (g === "cp" ? pi : pal); };
    A.content = function (a, av) { var l = av && av.acts[a]; return !l ? "" : l.length ? l.map(function (x) { return x.label; }).join(" · ") : "pas d’étape dans ce palier : sautée"; };
    A.off = function (a, av) { return !!av && !(av.acts[a] || []).length; };
    A.done = function (a, av) { var l = (av && av.acts[a]) || []; return l.length > 0 && l.every(function (x) { return x.ok; }); };
    A.whenNow = "Dès maintenant, pour le palier « " + pl + " » :"; A.whenLater = function (n) { return "Quand il arrivera au palier « " + pl + " » (encore " + n + " " + plw(n, "série à réussir", "séries à réussir") + " avant) :"; };
    A.behind = function (walk, api) { var s = walk.start; return walk.before === 0 && walk.list.length && cs.past ? "⚠️ " + name + " a déjà dépassé ce palier : dès sa prochaine connexion, « Ma mission » le ramènera ici pour :" : ""; };
    A.skipWhy = function (a, av) { return av && !(av.acts[a] || []).length ? " (pas d’étape dans ce palier)" : " (déjà réussi)"; };
    A.stops = "« Ma mission » s’arrête avant ce palier pour l’instant (nombres à reconnaître d’abord)."; A.usual = "Remettre les activités habituelles de ce palier (à enregistrer ensuite)";
    A.prog = function (a) { return g === "cp" && T.progKit ? T.progKit(sid, a) : null; };   /* tables en parallèle : carte et quota par passage */
    A.save = function (steps) { return !!C.calcStepSave(sid, pal, steps, g); };
    A.reload = true;   /* le résumé du Calcul est relu après l’enregistrement */
    A.saved = function (steps) { return steps ? "✓ Palier « " + pl + " » enregistré pour " + name + " seulement." : "✓ " + name + " reprend le parcours habituel pour le palier « " + pl + " »."; };
    return A;
  }
  /* le moteur : rendu tout de suite s’il est prêt, sinon null (la fiche est redessinée quand il l’est) */
  function pvEngine(A, steps) {
    var E = PV[A.eng], first;
    if (E.api) { try { E.api.load(A.payload(steps)); return E.api; } catch (e) { E.api = null; E.st = "error"; if (E.frame) E.frame.remove(); E.frame = null; return null; } }
    if (E.st !== "idle") return null;
    E.st = "loading"; first = A.payload(steps);
    var f = document.createElement("iframe");
    f.className = "pv-frame"; f.title = "Moteur de simulation"; f.tabIndex = -1; f.setAttribute("aria-hidden", "true");
    f.style.cssText = "position:absolute;left:-9999px;top:0;width:320px;height:480px;border:0;visibility:hidden";
    var timer = setTimeout(function () { if (E.api) return; window.removeEventListener("message", rx); f.remove(); E.frame = null; E.st = "error"; draw(); }, 20000);
    function rx(ev) {
      if (ev.origin !== location.origin || ev.source !== f.contentWindow || !ev.data) return;
      if (ev.data.zooExercisePreviewReady === true) f.contentWindow.postMessage({ zooExercisePreview: first }, location.origin);
      else if (ev.data.zooSimReady === true) {
        clearTimeout(timer); window.removeEventListener("message", rx);
        try { E.api = f.contentWindow.ZooSim || null; } catch (e) { E.api = null; }
        E.st = E.api ? "ready" : "error"; draw();
      }
    }
    window.addEventListener("message", rx);
    f.src = E.src;
    document.body.append(f); E.frame = f;
    return null;
  }
  function pvWait(A, again) {
    var E = PV[A.eng], p = mk("p", "pv-wait", E.st === "error" ? "Le calcul n’a pas pu se charger. " : "Calcul avec les règles du Zoo…"); p.setAttribute("role", "status");
    if (E.st === "error") { var b = mk("button", "secondary", "Réessayer"); b.type = "button"; b.onclick = function () { E.st = "idle"; again(); }; p.append(b); }
    return p;
  }
  /* En réussissant tout : les séries avant l’étape, puis ce que « Ma mission » propose dans l’étape, puis la suite */
  function pvWalk(api, A) {
    var s = api.state(), start = s, n = 0, before = 0, list = [];
    while (s.kind && !A.inStep(s) && n++ < 500) { s = api.step(true); before++; }
    while (s.kind && A.inStep(s) && n++ < 600) {
      var last = list[list.length - 1];
      var ind = !!(window.ZooProg && window.ZooProg.INFO[s.kind]);   /* progression indépendante : les séries d’un même passage sur une seule ligne */
      if (last && last.kind === s.kind && (ind || last.sub === s.sub)) last.n++; else list.push({ kind: s.kind, btn: s.btn, sub: ind ? null : s.sub, n: 1, ind: ind });
      s = api.step(true);
    }
    return { start: start, before: before, list: list, after: s };
  }
  /* Carte d’une progression indépendante (progressions.js) : total et déjà validées, où l’élève reprend, et le quota par passage.
     Le quota est un réglage de l’élève (exception) : enregistré tout de suite, pour tous ses passages ; « comme la classe » retire l’exception. */
  function pvProg(a, pg, name, after, focus) {
    var Z = window.ZooProg, I = Z.INFO[a], c = pg.card, box = mk("div", "pv-prog"); box.setAttribute("data-prog", a);
    var more = pg.more ? pg.more(c) : "";
    box.append(mk("small", "pv-count", "📊 " + Z.countText(a, c) + " · " + Z.resumeText(a, c) + (more ? " (" + more + ")" : "")));
    var lab = mk("label", "pv-quotal", "À chaque passage : "), sel = document.createElement("select"); sel.className = "pv-quota"; sel.setAttribute("data-act", a);
    sel.setAttribute("aria-label", I.name + " : nombre de " + I.units + " à chaque " + I.spot + " pour " + name);
    var inherit = pg.quota.own !== "student";
    for (var n = 1; n <= Z.MAXQ; n++) { var o = document.createElement("option"); o.value = String(n); o.textContent = n + " " + (n > 1 ? I.units : I.unit); sel.append(o); }
    sel.value = String(pg.quota.n);
    if (focus) sel.setAttribute("data-pv-focus", "1");
    sel.onchange = function () {
      var v = Z.quotaN(sel.value); if (!v) return;
      if (!pg.set(v)) { after("Rien n’a été enregistré : ce réglage ne peut pas être modifié pour cet élève."); return; }
      after("✓ " + I.name + " : " + Z.quotaText(a, v) + ", pour " + pg.all + ". Enregistré.");
    };
    lab.append(sel); box.append(lab);
    box.append(mk("small", "muted pv-qwhy", inherit ? (pg.quota.own === "class" ? "Réglage de la classe. Le changer ici crée une exception pour " + name + "." : "Réglage habituel. Le changer ici ne concerne que " + name + ".") : "Exception de " + name + "."));
    if (!inherit) { var back = mk("button", "secondary pv-qback", "↩ Comme la classe"); back.type = "button"; back.onclick = function () { if (pg.set(null)) after("✓ " + name + " reprend le réglage de sa classe pour « " + I.name + " »."); }; box.append(back); }
    return box;
  }
  function pvFocus(box, ui) { setTimeout(function () { if (!document.contains(box)) return; try { var f = box.querySelector("[data-pv-focus]"); if (f && ui.focus) f.focus(); ui.focus = null; } catch (e) {} }, 0); }
  function pvEditor(A, r, ui, again) {
    var name = r.s.nickname, box = mk("section", "pv-ed");
    var own = A.own(), base = A.base(), saved = own || base, draft = ui.draft || (ui.draft = saved.slice()), dirty = draft.join() !== saved.join();
    box.setAttribute("role", "group"); box.setAttribute("aria-label", "Modifier " + A.the + " pour " + name);
    box.append(mk("h4", "pv-h", "✏️ Modifier " + A.the + " pour " + name));
    box.append(mk("p", "muted pv-scope", A.scope));
    var api = pvEngine(A, draft.join() === base.join() ? null : draft), av = null, walk = null;
    if (api) { av = A.avail(api); walk = pvWalk(api, A); }
    function set(next, focus, say) {
      var c = A.clean(next), clean = c.list || draft.slice();
      if (c.say) say = c.say;
      ui.draft = clean; ui.add = null; ui.note = say || ""; ui.err = false; ui.focus = focus; again();
    }
    var ol = mk("ol", "pv-flow"); ol.setAttribute("aria-label", "Activités de l’étape, dans l’ordre");
    ol.append(mk("li", "pv-start", A.start));
    var rest = A.rest(draft);
    function link(pos) {
      var li = mk("li", "pv-link"), on = ui.add === pos, b = mk("button", "pv-add" + (on ? " on" : ""), "+"); b.type = "button";
      var spot = pos === 0 ? "au début" : pos >= draft.length ? "à la fin" : "entre « " + A.plain(draft[pos - 1]) + " » et « " + A.plain(draft[pos]) + " »";
      b.title = rest.length ? "Ajouter une activité " + spot : "Toutes les activités sont déjà dans l’étape"; b.setAttribute("aria-label", b.title); b.setAttribute("aria-expanded", String(on)); b.setAttribute("data-pos", String(pos));
      if (!rest.length) b.disabled = true;
      if (ui.focus === "add:" + pos) b.setAttribute("data-pv-focus", "1");
      b.onclick = function () { ui.add = on ? null : pos; ui.note = ""; ui.err = false; ui.focus = on ? "add:" + pos : "pick"; again(); };
      if (pos === 0 && draft.length && (A.lock(draft[0]) || {}).move) { li.append(mk("span", "pv-line")); return li; }   /* rien ne se place avant une activité qui reste en premier */
      li.append(mk("span", "pv-line"), b, mk("span", "pv-line"));
      if (on) {
        var pick = mk("div", "pv-pick"); pick.setAttribute("role", "group"); pick.setAttribute("aria-label", "Activité à ajouter " + spot);
        pick.append(mk("strong", null, "Ajouter " + spot + " :"));
        rest.forEach(function (a) {
          var c = mk("button", "pv-opt"), no = A.off(a, av), bdg = A.badge ? A.badge(a) : ""; c.type = "button"; c.setAttribute("data-act", a);
          c.append(mk("b", null, A.name(a)), mk("small", null, A.content(a, av)));
          if (bdg) { c.classList.add("pv-eval"); c.firstChild.append(" ", mk("span", "pv-badge", "📋 " + bdg)); }
          if (no) c.disabled = true;
          if (ui.focus === "pick" && !pick.querySelector("[data-pv-focus]") && !no) c.setAttribute("data-pv-focus", "1");
          c.onclick = function () { var next = draft.slice(); next.splice(pos, 0, a); set(next, "card:" + a, "« " + A.plain(a) + " » est ajoutée " + spot + "."); };
          pick.append(c);
        });
        var cancel = mk("button", "secondary pv-optx", "Ne rien ajouter"); cancel.type = "button"; cancel.onclick = function () { ui.add = null; ui.focus = "add:" + pos; again(); };
        pick.append(cancel); li.append(pick);
      }
      return li;
    }
    ol.append(link(0));
    draft.forEach(function (a, i) {
      var done = A.done(a, av), lk = A.lock(a) || {}, li = mk("li", "pv-card" + (A.off(a, av) ? " off" : "") + (done ? " ok" : "")), txt = mk("div", "pv-ctxt"), tools = mk("div", "pv-tools");
      li.setAttribute("data-act", a);
      txt.append(mk("span", "pv-n", String(i + 1)), mk("strong", null, A.name(a)));
      var bdg2 = A.badge ? A.badge(a) : ""; if (bdg2) { li.classList.add("pv-eval"); txt.append(mk("span", "pv-badge", "📋 " + bdg2)); }
      var ct = A.content(a, av); if (ct) txt.append(mk("small", null, ct));
      var pg = A.prog ? A.prog(a, av) : null;
      if (pg) txt.append(pvProg(a, pg, name, function (say) { ui.note = say; ui.err = false; ui.focus = "quota:" + a; again(); }, ui.focus === "quota:" + a));
      if (done) txt.append(mk("small", "pv-okt", "✓ déjà fait par " + name));
      var ex2 = A.extra ? A.extra(a, function (say) { ui.note = say; ui.err = false; again(); }) : null; if (ex2) txt.append(ex2);
      if (lk.why) txt.append(mk("small", "pv-lock", "🔒 " + lk.why));
      function tool(label, title, key, off, fn) {
        var b = mk("button", "secondary pv-tool", label); b.type = "button"; b.title = title; b.setAttribute("aria-label", title); b.setAttribute("data-tool", key); b.disabled = !!off;
        if (ui.focus === key + ":" + a && !off) b.setAttribute("data-pv-focus", "1");
        b.onclick = fn; tools.append(b); return b;
      }
      function move(d) { var next = draft.slice(), j = i + d; next.splice(i, 1); next.splice(j, 0, a); set(next, (d < 0 ? "up:" : "down:") + a, "« " + A.plain(a) + " » est maintenant en position " + (j + 1) + " sur " + draft.length + "."); }
      var upOff = i === 0 || lk.move || !!(A.lock(draft[i - 1]) || {}).move, dnOff = i === draft.length - 1 || lk.move;
      var up = tool("⬆ Monter", lk.move ? lk.why : "Monter « " + A.plain(a) + " » d’un rang", "up", upOff, function () { move(-1); });
      var dn = tool("⬇ Descendre", lk.move ? lk.why : "Descendre « " + A.plain(a) + " » d’un rang", "down", dnOff, function () { move(1); });
      tool("✕ Retirer", lk.rm ? lk.why : draft.length < 2 ? "Une étape garde au moins une activité" : "Retirer « " + A.plain(a) + " » de cette étape", "rm", draft.length < 2 || lk.rm, function () { set(draft.filter(function (x) { return x !== a; }), "add:" + Math.min(i, draft.length - 1), "« " + A.plain(a) + " » est retirée de cette étape. Les résultats de " + name + " sont gardés."); });
      /* au bord de la liste, le focus passe à l’autre flèche plutôt que de se perdre */
      if (ui.focus === "up:" + a && upOff) dn.setAttribute("data-pv-focus", "1");
      if (ui.focus === "down:" + a && dnOff) up.setAttribute("data-pv-focus", "1");
      if (ui.focus === "card:" + a) (!upOff ? up : dn).setAttribute("data-pv-focus", "1");
      li.append(txt, tools); ol.append(li, link(i + 1));
    });
    ol.append(mk("li", "pv-exit", A.exit));
    box.append(ol);
    var note = mk("p", "msg pv-note" + (ui.err ? " err" : ""), ui.note || ""); note.setAttribute("role", "status"); box.append(note);
    /* aperçu : calculé par le Zoo avec la progression de l’élève et la boucle affichée */
    var pv = mk("div", "pv-prev"); pv.setAttribute("aria-live", "polite");
    pv.append(mk("h5", null, "👀 Ce que " + name + " verra dans « Ma mission »" + (dirty ? " (pas encore enregistré)" : "")));
    if (!walk) pv.append(pvWait(A, again));
    else {
      var behind = A.behind(walk);
      if (walk.list.length) {
        pv.append(mk("p", "pv-when" + (behind ? " warn" : ""), behind || (walk.before === 0 ? A.whenNow : A.whenLater(walk.before))));
        var pl = mk("ol", "pv-seq");
        walk.list.forEach(function (x) { var li = mk("li", null); li.setAttribute("data-kind", x.kind); li.append(mk("strong", null, x.btn || A.name(x.kind))); if (x.sub) li.append(mk("span", null, " · " + x.sub)); if (x.n > 1) li.append(mk("small", null, " · " + x.n + (x.ind ? " " + window.ZooProg.INFO[x.kind].pers + " à ce passage" : " séries à réussir"))); pl.append(li); });
        pv.append(pl);
      } else pv.append(mk("p", "pv-when", walk.after.kind || !walk.start.kind ? name + " a déjà fait (ou n’a pas à faire) les activités de cette étape : avec ce réglage, rien ne change pour lui." : A.stops));
      var seen = {}; walk.list.forEach(function (x) { seen[x.kind] = 1; });
      var skip = draft.filter(function (a) { return !seen[a]; });
      if (skip.length && walk.list.length) pv.append(mk("small", "muted pv-skip", "Pas proposé : " + skip.map(function (a) { return A.plain(a) + A.skipWhy(a, av); }).join(" · ")));
      pv.append(mk("p", "pv-next", "Ensuite : " + (walk.after.kind ? (walk.after.btn || "la suite du parcours") + (A.maths && walk.after.sub ? " · " + walk.after.sub : "") : "plus rien à faire seul pour l’instant")));
    }
    box.append(pv);
    var row = mk("div", "pv-row"), save = mk("button", "primary pv-save", "💾 Enregistrer pour " + name), cancel2 = mk("button", "secondary pv-cancel", "Annuler"); save.type = cancel2.type = "button";
    save.disabled = !dirty; if (!dirty) save.title = "Aucun changement à enregistrer";
    save.onclick = function () {
      var steps = draft.join() === base.join() ? null : draft.slice();
      if (!A.save(steps)) { ui.note = "Rien n’a été enregistré : cette étape ne peut pas être modifiée pour cet élève."; ui.err = true; again(); return; }
      ui.tool = null; ui.draft = null; ui.add = null; ui.note = "";
      ui.flash = A.saved(steps);
      if (A.reload) render(); else again();
    };
    cancel2.onclick = function () { ui.tool = null; ui.draft = null; ui.add = null; ui.note = ""; ui.flash = dirty ? "Modification annulée : rien n’a été enregistré." : ""; ui.focus = "open"; again(); };
    row.append(save, cancel2);
    if (draft.join() !== base.join()) { var back = mk("button", "secondary pv-usual", "↩ Parcours habituel"); back.type = "button"; back.title = A.usual; back.onclick = function () { set(base.slice(), "usual", "Les activités habituelles sont remises. Touchez « Enregistrer » pour valider."); }; if (ui.focus === "usual") save.setAttribute("data-pv-focus", "1"); row.append(back); }
    box.append(row);
    pvFocus(box, ui);
    return box;
  }
  /* ce qui se passe si la série n’est pas réussie : la règle du moteur, dite en clair */
  function pvFailText(s) {
    if (s.fail === "again") return s.grade ? "Si la série n’est pas réussie : la même étape revient. Il faut une série réussie pour avancer." : "Si la série n’est pas réussie : la même activité revient.";
    if (s.fail === "pass") return s.gs ? "Si la série n’est pas réussie : le passage compte quand même et l’élève continue (le même palier reviendra au passage suivant)." : "Si la série n’est pas réussie : le passage compte quand même et l’élève continue (le même niveau reviendra au son suivant).";
    if (s.fail === "gs") return "Si la série n’est pas réussie : les étoiles de l’étape repartent de zéro ; après deux séries de suite non réussies, la série suivante est aidée.";
    if (s.fail === "aid") return "Série avec aide : réussie, l’aide est retirée mais l’étape n’est pas encore validée ; non réussie, l’aide reste.";
    if (s.fail === "diag") return "Le défi se fait une seule fois, quel que soit le score. Ici : ✅ = toutes les lettres reconnues, ❌ = aucune lettre reconnue.";
    if (s.fail === "none") return "Rien à réussir ici : l’élève continue.";
    if (s.fail === "eval") return "Évaluation : rien à réussir ni à rater. Faite une fois, elle ne revient pas : ✅ et ❌ donnent la même suite.";
    return "Cette activité ne se rate pas : l’élève réessaie jusqu’au bout. « Non réussi » = il quitte avant la fin, et elle revient.";
  }
  function pvSim(A, r, ui, again) {
    var name = r.s.nickname, box = mk("section", "pv-sim"), log = ui.log || (ui.log = []);
    box.setAttribute("role", "group"); box.setAttribute("aria-label", "Simuler " + A.the + " pour " + name);
    box.append(mk("h4", "pv-h", "▶️ Simuler pour " + name + " · " + A.title));
    box.append(mk("p", "muted pv-scope", "Point de départ : la progression de " + name + " aujourd’hui et son parcours enregistré. C’est un essai : rien n’est enregistré, ni progression, ni score, ni pièces, ni récompense."));
    var api = pvEngine(A, undefined);
    if (!api) { box.append(pvWait(A, again)); return box; }
    var s = api.state(), hist = [];
    log.forEach(function (ok) { var b = s; s = api.step(ok); hist.push({ b: b, ok: ok, same: !!s.kind && s.kind === b.kind && s.level === b.level && (s.sound ? s.sound.id : s.step) === (b.sound ? b.sound.id : b.step) && s.btn === b.btn && s.sub === b.sub }); });
    function title(x) { return x.remed ? (x.remed.loop ? "🖼️ Mes mots" : "🎯 Exercice donné par l’enseignant") : x.assigned ? "🎯 Exercice donné par l’enseignant" : x.sound ? "Son « " + x.sound.label + " »" : x.title || "Ma mission"; }
    if (hist.length) {
      var hl = mk("ol", "pv-log"), from = Math.max(0, hist.length - 8); hl.setAttribute("aria-label", "Pas déjà simulés");
      if (from) hl.append(mk("li", "pv-more", "… " + from + " " + plw(from, "pas", "pas") + " avant"));
      hist.slice(from).forEach(function (h, k) {
        var li = mk("li", h.ok ? "ok" : "ko"); li.value = from + k + 1;
        li.append(mk("span", null, title(h.b) + " · " + (h.b.btn || A.name(h.b.kind)) + (h.b.sub ? " (" + h.b.sub + ")" : "")), mk("strong", null, h.b.fail === "none" ? " ➜ fait" : h.ok ? " ✅ réussi" : " ❌ non réussi"), mk("small", null, h.same ? " ↻ la même activité revient" : " ➜ suite"));
        hl.append(li);
      });
      box.append(hl);
    }
    var ms = mk("div", "pv-ms"); ms.setAttribute("aria-live", "polite"); ms.tabIndex = -1; if (ui.focus === "ms") ms.setAttribute("data-pv-focus", "1");
    var inStep = A.inStep(s);
    if (!s.kind) {
      ms.append(mk("p", "pv-mst", s.capped ? "⏸️ Plus rien à faire seul pour l’instant" : s.free ? "🎉 Toutes les étapes sont validées" : s.gs ? s.title : "🎉 " + (A.maths ? "Parcours terminé" : "Toutes les missions sont terminées")));
      ms.append(mk("p", "muted", s.blocked ? "« Ma mission » attend des nombres à reconnaître : l’accueil de " + name + " afficherait « Montre cet écran à ton enseignant »." : s.capped ? "« Ma mission » attend que la lecture des sons précédents soit faite." : s.free || s.gs ? "L’accueil de " + name + " proposerait seulement de s’entraîner encore." : A.maths ? "L’accueil de " + name + " afficherait : « Parcours terminé ! »" : "L’accueil de " + name + " afficherait : « Tu as terminé tes missions. Bravo ! »"));
    } else {
      ms.append(mk("p", "pv-mst", (s.remed || s.assigned ? title(s) : s.sound ? "Ma mission : le son « " + s.sound.label + " »" : s.title || "Ma mission") + (inStep ? " · étape choisie" : "")));
      var sl = mk("ol", "pv-steps");
      (s.steps && s.steps.length ? s.steps : [{ st: "go", label: s.btn }]).forEach(function (x, i) {
        var li = mk("li", "st-" + x.st), ic = x.st === "done" ? "✅" : x.st === "medal" ? "⭐" : x.st === "sent" ? "⏳" : x.st === "go" ? "👉" : x.st === "lock" ? "🔒" : String(i + 1);
        li.append(mk("span", "pv-si", ic), mk("span", null, x.st === "go" ? (s.btn || x.label) : x.label));
        if (x.st === "go" && s.sub) li.append(mk("small", null, s.sub));
        if (x.st === "go") li.append(mk("small", "pv-now", "à faire maintenant"));
        sl.append(li);
      });
      ms.append(sl);
      if (s.stars && !s.aid) ms.append(mk("small", "pv-stars", "★ " + s.stars.have + " sur " + s.stars.need + " : l’étape est validée après " + s.stars.need + " " + plw(s.stars.need, "série réussie", "séries réussies d’affilée") + " à " + s.stars.seuil + " %."));
      if (s.review) ms.append(mk("small", "muted pv-fail", "Avant cette série, le Zoo peut revérifier une lettre reconnue au défi : cette vérification n’est pas simulée."));
      ms.append(mk("small", "muted pv-fail", pvFailText(s)));
    }
    box.append(ms);
    var note = mk("p", "msg pv-note", ui.note || ""); note.setAttribute("role", "status"); box.append(note);
    var row = mk("div", "pv-row");
    function act(cls, label, key, off, fn) { var b = mk("button", cls, label); b.type = "button"; b.setAttribute("data-sim", key); b.disabled = !!off; if (ui.focus === key && !off) b.setAttribute("data-pv-focus", "1"); b.onclick = function () { ui.note = ""; fn(); }; row.append(b); return b; }
    if (s.kind && s.fail === "none") act("primary pv-ok", "➜ Continuer", "ok", false, function () { log.push(true); ui.focus = "ok"; again(); });
    else {
      act("primary pv-ok", "✅ Série réussie", "ok", !s.kind, function () { log.push(true); ui.focus = "ok"; again(); });
      act("secondary pv-ko", "❌ Essai non réussi", "ko", !s.kind, function () { log.push(false); ui.focus = "ko"; again(); });
    }
    box.append(row);
    row = mk("div", "pv-row pv-row2");
    if (s.kind && !inStep) act("secondary", "⏩ Aller " + A.to, "goto", false, function () {
      var n0 = log.length, n = 0, x = s;
      while (x.kind && !A.inStep(x) && n++ < 500) { log.push(true); x = api.step(true); }
      if (!(x.kind && A.inStep(x))) { log.length = n0; ui.note = name + " a déjà fait cette étape (ou elle ne lui est pas proposée) : « Ma mission » n’y revient pas."; }
      else ui.note = (log.length - n0) + " " + plw(log.length - n0, "série réussie", "séries réussies") + " pour arriver " + A.to + ".";
      ui.focus = "ok"; again();
    });
    act("secondary", "⤺ Pas précédent", "undo", !log.length, function () { log.pop(); ui.focus = log.length ? "undo" : "ok"; again(); });
    act("secondary", "↩ Recommencer", "reset", !log.length, function () { ui.log = []; ui.focus = "ok"; again(); });
    act("secondary", "Fermer", "close", false, function () { ui.tool = null; ui.log = []; ui.focus = "open"; again(); });
    box.append(row);
    pvFocus(box, ui);
    return box;
  }
  /* les deux actions de l’étape, sous son détail dans la fiche ; holder = l’objet qui garde l’état (remis à neuf quand l’étape change) */
  function pvUi(holder, key, A) { var k = A.fam + ":" + A.id, old = holder[key]; if (!old || old.k !== k) holder[key] = A.inline && old && old.tool === "edit" ? { k: k, tool: "edit" } : { k: k }; return holder[key]; }   /* GS : « Modifier » reste ouvert d’une étape à l’autre */
  function pvTools(A, r, ui, again) {
    var name = r.s.nickname, wrap = mk("div", "pv"), own = A.own ? A.own() : null, edit = !!(A.own || A.inline);
    wrap.setAttribute("data-fam", A.fam);
    if (own) wrap.append(mk("p", "pv-own", "✏️ Étape modifiée pour " + name + " : " + own.map(A.plain).join(" › ")));
    if (ui.flash) { var fl = mk("p", "msg pv-flash", ui.flash); fl.setAttribute("role", "status"); wrap.append(fl); }   /* gardé jusqu’à la prochaine action : un rafraîchissement de la fiche ne l’efface pas */
    var row = mk("div", "pv-row pv-open");
    (edit ? [["edit", "✏️ Modifier"], ["sim", "▶️ Simuler"]] : [["sim", "▶️ Simuler"]]).forEach(function (t) {
      var b = mk("button", (ui.tool === t[0] ? "primary" : "secondary") + " pv-btn", t[1]); b.type = "button"; b.setAttribute("data-pv", t[0]); b.setAttribute("aria-expanded", String(ui.tool === t[0]));
      b.title = t[0] === "edit" ? "Modifier les activités de cette étape pour " + name : "Voir pas à pas ce que " + name + " ferait";
      if (ui.focus === "open" && !row.querySelector("[data-pv-focus]")) b.setAttribute("data-pv-focus", "1");
      b.onclick = function () {
        if (A.own && ui.tool === "edit" && ui.draft && ui.draft.join() !== (own || A.base()).join() && t[0] !== "edit") { ui.note = "Enregistrez ou annulez d’abord la modification en cours."; ui.err = true; again(); return; }
        ui.tool = ui.tool === t[0] ? null : t[0]; ui.draft = null; ui.add = null; ui.log = []; ui.note = ""; ui.flash = ""; again();
      };
      row.append(b);
    });
    wrap.append(row);
    if (A.noEdit) wrap.append(mk("small", "muted pv-noedit", A.noEdit));
    if (ui.tool === "edit" && A.own) wrap.append(pvEditor(A, r, ui, again));
    else if (ui.tool === "sim") wrap.append(pvSim(A, r, ui, again));
    else pvFocus(wrap, ui);
    return wrap;
  }
  function studentView(r, rows) {
    var w = mk("div", "pb-fiche pb-c1f"), own = C.currentUser && r.s.teacher_id === C.currentUser.id, st = STATUS[r.color] || STATUS.yellow, gs = trackOf(r.s.id) === "gs", nowT = Date.now();
    function again() { draw(); }
    /* navigation : retour à la classe, élève précédent / suivant (ordre alphabétique) */
    var order = rows.slice().sort(function (a, b) { return String(a.s.nickname).localeCompare(b.s.nickname); }), i = order.indexOf(r);
    var nav = mk("div", "pb-fnav"), back = mk("button", "primary pb-fback", "⬅️ Classe"); back.type = "button"; back.title = "Revenir au pilotage de la classe";
    back.onclick = function () { state.focus = null; draw(); };
    nav.append(back);
    var pn = mk("span", "pb-fpn");
    [[-1, "‹"], [1, "›"]].forEach(function (d) {
      var o = order[(i + d[0] + order.length) % order.length], b = mk("button", "secondary", d[1]); b.type = "button"; b.title = (d[0] < 0 ? "Élève précédent : " : "Élève suivant : ") + o.s.nickname; b.setAttribute("aria-label", b.title);
      b.onclick = function () { state.focus = o.s.id; draw(); };
      if (order.length > 1) pn.append(b);
    });
    var bar = mk("div", "pb-fbar c-" + r.color); bar.append(nav); w.append(bar);
    var m = mk("p", "msg pb-dmsg"); m.setAttribute("role", "status");
    if (state.flash && state.flash.id === r.s.id) { m.textContent = state.flash.text; m.classList.toggle("err", !!state.flash.err); state.flash = null; }
    w.append(m);
    var head = mk("div", "pb-fhead c-" + r.color);
    var h = mk("h3", null); h.append(mk("span", "pb-dot", st[0]), document.createTextNode(" " + r.s.nickname));
    h.append(giftBtn(r.s, own, function (text, err) { if (err) { m.textContent = text; m.classList.add("err"); return; } state.flash = { id: r.s.id, text: text, err: false }; render(); }));
    var chips = mk("div", "pb-tags");
    if (online(r)) chips.append(liveChip(r));
    chips.append(mk("span", "pb-tag" + (r.inactive ? " warn" : ""), "🕒 " + whenText(r)));
    if (r.allo) chips.append(mk("span", "pb-tag", "🌍 Apprend le français"));
    head.append(h, chips); bar.append(head, pn);
    if (C.studentActions && (C.currentRole === "admin" || own)) {
      bar.append(C.studentActions(r.s, function (text, err) {
        if (err) { m.textContent = text; m.classList.add("err"); return; }
        if (window.ZooPedaCtx) C = window.ZooPedaCtx();
        var still = (C.allStudents || []).some(function (x) { return x.id === r.s.id && !x.ghosted_at && x.class_id === state.classId; });
        if (still) state.flash = { id: r.s.id, text: text, err: false }; else { state.focus = null; state.notice = text; }
        render();
      }));
    }
    var c1 = mk("div", "pb-c1"), main = mk("div", "pb-c1main"), side = mk("div", "pb-c1side"), edSlot = mk("div", "pb-c1ed"); c1.append(main, side); w.append(c1); main.append(edSlot);
    var selK = "sel:" + r.s.id, sel = state.folded[selK] || (state.folded[selK] = {});
    function card(title, sub) { var c = mk("section", "pb-c1card"), a = mk("div", "pb-c1a"), hh = mk("h3", "pb-c1h", title); if (sub) hh.append(mk("small", null, " · " + sub)); a.append(hh); c.append(a); c.body = a; return c; }
    function chip(txt, cls) { return mk("span", "pb-cact" + (cls ? " " + cls : ""), txt); }
    /* ----- Français ----- */
    var fr, wl = webAxes(r, nowT).list;
    if (gs && window.ZooGSData) {
      var D = window.ZooGSData, g = (r.p && r.p.gs) || {}, route = gsReadingRoute(r, g), gl = route.items, gst = route.st, sm = D.pathSummary(gst, gl, g.series || []), gc = sm.item;
      fr = card("📖 Français", "parcours GS · " + sm.done + " étapes sur " + sm.total);
      /* placement manuel (gs-carte.js) : « En cours » suit l’endroit choisi ; le compteur d’étapes validées reste celui de l’historique */
      if (window.ZooGSCarte && ZooGSCarte.resolve) { var tp0 = gsxPlace(r.s.id), rp0 = tp0 && tp0.path ? ZooGSCarte.resolve({ path: tp0.path }, g.place, gl, gst, {}, {}, {}) : null; if (rp0 && rp0.path) { var pv0 = ZooGSCarte.pathView(gl, gst, rp0.path); gst = pv0.st; gc = D.pathSummary(pv0.st, pv0.items, g.series || []).item; } }
      fr.body.append(mk("p", "pb-c1sel", gc ? "En cours : " + D.COMP[gc.comp].court + " · " + gc.step.targets.join(" ") + (gst[gc.comp].aid ? " (avec aide)" : "") : "🎉 Toutes les lettres sont faites"));
      var rvBox = gsReviseBox(r, g, route); if (rvBox) fr.body.append(rvBox);
      if (window.ZooGSCarte) fr.body.append(gsCarteView(r, g, route, own, again));
    } else {
      var so = soundsOrder(), ids = so.map(function (x) { return x.id; }), curId = r.next ? r.next.id : r.cur ? r.cur.id : null, ci = ids.indexOf(curId), ei = Math.min(ids.length - 1, expected(r.total, nowT));
      fr = card("📖 Français", r.nValid + " " + plw(r.nValid, "son", "sons") + " sur " + r.total + " · " + st[1].toLowerCase());
      var stop = Math.min(ids.length, Math.max(ci, ei, 0) + 3), fsel = ids.indexOf(sel.fr); if (fsel < 0 || fsel >= stop) fsel = ci >= 0 ? ci : Math.max(0, stop - 1);
      var fsteps = ids.slice(0, stop).map(function (id, k) { return { txt: soundName(id).length > 4 ? soundName(id).slice(0, 3) + "…" : soundName(id), title: "Son « " + soundName(id) + " »", st: r.valid[id] ? "ok" : r.placed && r.placed[id] ? "skip" : id === curId ? "cur" : "todo", exp: k === ei && !r.valid[id] && !(r.placed && r.placed[id]) }; });
      fr.body.append(pathRow(fsteps, fsel, function (k) { sel.fr = ids[k]; draw(); }));
      if (stop < ids.length) fr.body.append(mk("small", "muted pb-c1more", "… puis " + (ids.length - stop) + " autres sons"));
      if (r.start) {   /* étape de départ confirmée après un diagnostic : visible, et retirable (rien n’est effacé) */
        var stp = mk("p", "pb-c1start", "📍 Départ à l’étape « " + soundName(r.start) + " » (confirmé par vous) : les sons d’avant ne sont pas évalués. ");
        if (own && window.ZooDiagUI) { var stb = mk("button", "secondary pb-startoff", "Retirer"); stb.type = "button"; stb.title = "La mission revient à la première activité non faite ; rien n’est effacé"; stb.onclick = function () { window.ZooDiagUI.clearStart(diagKit(r)); }; stp.append(stb); }
        fr.body.append(stp);
      }
      var sid = ids[fsel], gg = (r.grid && r.grid[sid]) || [], ACTS = ["phono", "listen", "write", "read", "compr", "vocab", "decomp", "infer", "debut", "fin", "resous", "compare", "place", "ductus", "homo"];
      var NAMES = gridNames(), SK = { phono: "p", listen: "l", write: "w", compr: "c" };
      var snd = (((r.p || {}).stats || {}).snd || {})[sid] || {}, acts = mk("div", "pb-cacts"), tries = triesFor(r, sid), TK = { phono: "phono", listen: "listen", write: "write", compr: "compr" }, anyTry = false;
      ((r.loopBy && r.loopBy[sid]) || (r.loop && r.loop.length ? r.loop : ACTS.slice(0, 5))).forEach(function (a) {
        var c = ACTS.indexOf(a), v = gg[c]; if (c < 0 || (v !== true && v !== false)) return;
        var e = snd[SK[a]], bad = !v && e && e[0] + e[1] >= 4 && e[1] / (e[0] + e[1]) >= 0.3;
        var ch = chip(NAMES[c] + (v ? " ✓" : bad ? " ✗ " + Math.round(e[1] * 100 / (e[0] + e[1])) + " %" : ""), v ? "v" : bad ? "x" : "");
        /* tentatives avant réussite : une ligne sous l’activité réussie ; « Je lis » = un rang par niveau (jamais un rang unique inventé) */
        if (v && TK[a]) { var tt = tries[TK[a]]; if (tt) { ch.append(mk("small", "pb-ctry" + (tt.unk ? " unk" : ""), tryTxt(tt))); ch.setAttribute("data-try", a); anyTry = true; } }
        else if (a === "read") {
          var rl = tries.read.filter(function (x) { return v || !x.t.unk; });
          if (rl.length) { ch.append(mk("small", "pb-ctry", rl.map(function (x) { return x.name + " : " + tryTxt(x.t).replace(/^Réussi /, "").toLowerCase(); }).join(" · "))); ch.setAttribute("data-try", a); anyTry = true; }
        }
        acts.append(ch);
      });
      fr.body.append(mk("p", "pb-c1sel", "Son « " + soundName(sid) + " »" + (sid === curId ? " · en cours" : r.valid[sid] ? " · validé" : "")));
      if (acts.children.length) fr.body.append(acts);
      /* parcours visuel et simulateur : chaque étape (son) de la frise */
      var pvA = pvLec(r, sid);
      if (pvA) fr.body.append(pvTools(pvA, r, pvUi(sel, "pv", pvA), again));
      if (anyTry) fr.body.append(mk("small", "muted pb-c1more pb-ctryhelp", "Essais = séries terminées jusqu’à la première réussite, sans les séries quittées ni rejouées ensuite. Le son est validé quand toutes ses activités sont faites."));
      if (fsteps.some(function (s) { return s.exp; })) fr.body.append(mk("small", "muted pb-c1more", "Rond en pointillés : où il devrait être à cette date."));
    }
    if (trackOf(r.s.id) === "cp") {
      var jd = janDetail(r, state.janOpen === r.s.id);
      if (jd.open) main.append(jd); else fr.body.append(jd);
    }
    if (wl.length >= 3) fr.append(miniWeb(wl, "wfr:" + r.s.id));
    fr.body.insertBefore(levelPick(r, "lecture"), fr.body.children[1] || null);
    main.append(fr);
    /* « Suivi des homophones » : les 19 familles indépendantes (homophones-enseignant.js) ; seulement si l’activité concerne cet élève */
    if (window.ZooHomoTeacher) { var hmBox = ZooHomoTeacher.suivi(r, { mk: mk, folded: state.folded, redraw: again, nowT: nowT }); if (hmBox) main.append(hmBox); }
    /* ----- Maths (si le module Calcul connaît l'élève) ----- */
    var kc = state.calc && state.calc[r.s.id];
    if (kc && kc.gs && !(kc.frise && kc.frise.length)) { var mg = card("➕ Maths", "parcours GS"); mg.body.append(mk("p", "pb-c1sel", kc.started ? "A commencé son parcours de calcul." : "Pas encore commencé.")); mg.body.insertBefore(levelPick(r, "calcul"), mg.body.children[1] || null); main.append(mg); }
    else if (kc && ((kc.steps && kc.steps.length) || kc.gs)) {
      var ks = kc.gs ? kc.frise : kc.steps, kci = -1; ks.forEach(function (s, k) { if (kci < 0 && !s.ok && !s.wait) kci = k; }); if (kc.gs && typeof kc.cur === "number" && kc.cur >= 0) kci = kc.cur;   /* GS : départ du test ou du « −1 / +1 », étapes d’avant sautées */   /* une révision de table pas encore à l’heure (wait) n’est pas l’étape en cours */
      var kei = kc.gs ? -1 : Math.min(ks.length - 1, typeof kc.exp === "number" ? kc.exp : expected(kc.total, nowT)), kstop = Math.min(ks.length, Math.max(kci, kei, 0) + 3), ksel = typeof sel.ma === "number" && sel.ma < kstop ? sel.ma : kci >= 0 ? Math.min(kci, kstop - 1) : kstop - 1;
      var ma = card("➕ Maths", (kc.gs ? "parcours GS · " : "") + kc.done + " " + plw(kc.done, "étape", "étapes") + " sur " + kc.total + (kc.started ? " · " + ((STATUS[kc.color] || STATUS.yellow)[1]).toLowerCase() : " · pas commencé"));
      ma.body.append(pathRow(ks.slice(0, kstop).map(function (s, k) { return { txt: s.icon, title: s.label, st: s.ok ? "ok" : k === kci ? "cur" : "todo", exp: k === kei && !s.ok }; }), ksel, function (k) { sel.ma = k; draw(); }));
      if (kstop < ks.length) ma.body.append(mk("small", "muted pb-c1more", "… puis " + (ks.length - kstop) + " autres étapes"));
      var cs = ks[ksel], ca = mk("div", "pb-cacts");
      ma.body.append(mk("p", "pb-c1sel", cs.icon + " " + cs.label + (ksel === kci ? " · en cours" : "")));
      var okc = chip(cs.rev ? "Révision faite ✓" : cs.ok ? "Réussie ✓" : cs.wait ? "⏳ Proposée quelques jours après la table" : cs.q ? "Pas encore réussie" : "Pas commencée", cs.ok ? "v" : cs.q ? "x" : "");
      if (cs.ok && cs.tr) { okc.append(mk("small", "pb-ctry" + (cs.tr.unk ? " unk" : ""), calcTryTxt(cs.tr))); okc.setAttribute("data-try", "calc"); }
      ca.append(okc);
      if (cs.q) { ca.append(chip("Du premier coup : " + Math.round(cs.c * 100 / cs.q) + " %")); ca.append(chip(cs.h ? "Aides : " + cs.h : "Sans aide")); }
      ma.body.append(ca);
      /* parcours visuel et simulateur : l’étape choisie (CP : son palier) */
      cs.past = kci < 0 || ksel < kci;
      var pvM = pvCalc(r, cs);
      if (pvM) ma.body.append(pvTools(pvM, r, pvUi(sel, "pvm", pvM), again));
      if (cs.ok && cs.tr) ma.body.append(mk("small", "muted pb-c1more pb-ctryhelp", cs.tr.gs ? "Séries terminées jusqu’à la validation de l’étape (plusieurs réussites de suite demandées en GS)." : "Essais = séries terminées jusqu’à la première série réussie, sans les séries quittées ni rejouées ensuite."));
      /* table de Pythagore de l’élève, vue par l’enseignant : même grille, sans l’illustration (CalcTeacher.multCard) */
      var mc = window.CalcTeacher.multCard ? window.CalcTeacher.multCard(r.s.id) : null;
      if (mc) {
        var md = mk("details", "pb-fold pb-mult"), mfill = function () { if (md.open && md.children.length < 2) md.append(mc.node()); };
        md.append(mk("summary", null, "✖️ Table de multiplication · " + mc.stats.cells + " " + plw(mc.stats.cells, "case maîtrisée", "cases maîtrisées") + " sur " + mc.stats.total + (mc.stats.review ? " · " + mc.stats.review + " à revoir" : "")));
        md.open = !!state.folded["mp:" + r.s.id];
        md.addEventListener("toggle", function () { state.folded["mp:" + r.s.id] = md.open; mfill(); }); mfill();
        ma.body.append(md);
      }
      if (kc.axes && kc.axes.length >= 3) ma.append(miniWeb(kc.axes, "wma:" + r.s.id));
      ma.body.insertBefore(levelPick(r, "calcul"), ma.body.children[1] || null);
      main.append(ma);
    }
    else if (calcOn()) { var m0 = card("➕ Maths", "pas encore de résultats"); m0.body.append(levelPick(r, "calcul")); main.append(m0); }
    /* ----- Faits numériques (calcul/faits-enseignant.js, 27/12/2026) : attribution ponctuelle ou dans le parcours, positionnement, suivi par famille ----- */
    if (window.ZooFaitsTeacher && calcOn() && trackOf(r.s.id, "calcul") !== "gs") { try { main.append(window.ZooFaitsTeacher.suivi(r, { own: !!own || C.currentRole === "admin", redraw: again })); } catch (eF) { if (window.console) console.warn("faits numériques", eF); } }
    /* ----- colonne de droite : les deux actions ----- */
    function big(cls, ico, title, sub) { var b = mk("button", "pb-c1big " + cls); b.type = "button"; var t = mk("span", "pb-c1bt", title); if (sub) t.append(mk("small", null, sub)); b.append(mk("span", "pb-c1bi", ico), t); return b; }
    if (own) {
      var pend = asgPending(r.s.id, r.remed).length;
      var asb = big("b1", "🎯", "Insérer un exercice", pend ? pend + " en cours · " + Math.max(0, ASG_MAX - pend) + " " + plw(Math.max(0, ASG_MAX - pend), "place libre", "places libres") : "aucun en cours");
      /* exercice de maths (un seul, table du Calcul) : même bouton, choix Français / Maths */
      var mAsg = window.CalcTeacher && window.CalcTeacher.assign ? window.CalcTeacher.assign(r.s.id, function () { render(); }, function () { edSlot.replaceChildren(); }) : null, pick1 = mk("div", "pb-c1pick");
      if (mAsg) { var sm = asb.querySelector("small"); if (sm) sm.textContent = "français : " + sm.textContent + " · maths : " + (mAsg.cur && !mAsg.cur.done ? "1 en cours" : "aucun"); }
      function edOpen(node) { pick1.replaceChildren(); edSlot.replaceChildren(node); try { edSlot.scrollIntoView({ behavior: "smooth", block: "nearest" }); } catch (e) {} }
      asb.onclick = function () {
        if (edSlot.firstChild || pick1.firstChild) { edSlot.replaceChildren(); pick1.replaceChildren(); return; }
        if (!mAsg) { edOpen(assignEditor(r, again)); return; }
        [["📖 Exercice de français", function () { edOpen(assignEditor(r, again)); }], ["➕ Exercice de maths", function () { edOpen(mAsg.form()); }]].forEach(function (g) { var b = mk("button", "secondary", g[0]); b.type = "button"; b.onclick = g[1]; pick1.append(b); });
      };
      side.append(asb, pick1);
      var goes = [];
      if (C.pathMount && C.openStudentPath) goes.push(["📖 Parcours français", function () { C.openStudentPath(r.s.id); }]);
      if (window.CalcTeacher && window.CalcTeacher.mountPath) goes.push(["➕ Parcours maths", function () { openView("parcoursmath", r.s.class_id, r.s.id, true); draw(); window.scrollTo(0, 0); }]);
      if (goes.length) {
        var pb = big("b2", "🧭", "Changer son parcours", goes.length > 1 ? "français ou maths" : null), pick2 = mk("div", "pb-c1pick");
        pb.onclick = function () {
          if (goes.length === 1) { goes[0][1](); return; }
          if (pick2.firstChild) { pick2.replaceChildren(); return; }
          goes.forEach(function (g) { var b = mk("button", "secondary", g[0]); b.type = "button"; b.onclick = g[1]; pick2.append(b); });
        };
        side.append(pb, pick2);
      }
    }
    /* ----- Diagnostic de lecture (diagnostic-ui.js) : élève de CP en lecture, ses propres élèves ; rien ne change sans confirmation ----- */
    var dgK = own && !gs && window.ZooDiagUI && window.ZooDiag ? diagKit(r) : null;
    if (dgK) { var dgb = big("b3", "🩺", "Diagnostic de lecture", "décodage · 3 à 5 min avec vous"); dgb.onclick = function () { window.ZooDiagUI.open(dgK); }; side.append(dgb); }
    /* ----- À régler : seulement ce qui demande un geste ----- */
    var reg = mk("section", "pb-c1card pb-c1reg"), items = mk("ul", "pb-now"), conf = studentConf(r);
    reg.append(mk("h3", "pb-c1h", "⚠️ À régler"));
    function item(txt, cls) { items.append(mk("li", cls || null, txt)); }
    r.gifts.forEach(function (v) { items.append(giftItem(r, v, false)); });
    pendingRecs(r.p || {}).filter(function (v) { return !v.single; }).forEach(function (v) { items.append(recItem(r, v, own)); });
    fluItems(r, own, false).forEach(function (li) { items.append(li); });
    if (r.legacyFlu) item("⚡ " + legacyFluLabel(r), "pb-now-warn");
    if (r.blocked && r.cur) item("⚠️ Bloqué sur le son « " + soundName(r.cur.id) + " »", "pb-now-warn");
    if (r.gsHelp && !r.inactive) item("⚠️ En difficulté dans les lettres : plusieurs séries sans réussite sur l’étape en cours", "pb-now-warn");
    if (kc && kc.stuck && !kc.inactive) item("⚠️ Bloqué en calcul : " + kc.stuck, "pb-now-warn");
    if (conf.length) item("🔀 Confond « " + conf[0][0].replace(" / ", " » et « ") + " »");
    (r.asgs || []).forEach(function (a) { item("🎯 " + asgLabel(a) + " · " + asgStatusText(a, r.remed), asgState(a, r.remed).ok ? "pb-now-ok" : null); });
    if (own && mAsg && mAsg.cur && !mAsg.cur.done && mAsg.label) item("🎯 " + mAsg.label + " · ⏳ exercice de maths en cours");
    if (dgK) { var dgS = window.ZooDiagUI.summary(dgK); if (dgS) { var dli = mk("li", dgS.todo ? "pb-now-diag" : "pb-now-ok", dgS.text + " "); var dvb = mk("button", "secondary pb-diagsee", dgS.todo ? "Voir" : "Détail"); dvb.type = "button"; dvb.onclick = function () { window.ZooDiagUI.open(dgK); }; dli.append(dvb); items.append(dli); } }
    if (r.inactive) item("💤 Pas venu depuis " + (r.idle === null ? "le début" : r.idle + " jours"), "pb-now-warn");
    /* proposition de remédiation : seulement pour ses propres élèves, et seulement si elle est valide (sinon rien n’est affiché) */
    if (own) remedProps(r).forEach(function (pr) { items.append(remedItem(r, pr)); });
    if (!items.children.length) item("✅ Rien de particulier pour le moment.", "pb-now-ok");
    reg.append(items); side.append(reg);
    /* ----- Exercices hors classe (hors-classe.js, migration 20261227) : à part des exercices donnés en classe ; rien si le serveur ne les a pas ----- */
    if (window.ZooHorsClasse && window.ZooHorsClasse.studentBox && C.client && !window.ZOO_DEMO) {
      var hcK = null; try { hcK = window.CalcTeacher && window.CalcTeacher.outKit ? window.CalcTeacher.outKit(r.s.id) : null; } catch (e) {}
      side.append(window.ZooHorsClasse.studentBox(C.client, { student: { id: r.s.id, nickname: r.s.nickname }, calcul: hcK, lecture: outKit(r) }));
    }
    /* ----- tout le reste, sur demande ----- */
    var dk = "det:" + r.s.id, det = mk("div", "pb-c1det"), dbtn = mk("button", "pb-c1fold", (state.folded[dk] ? "▲ Fermer le détail" : "📄 Fiche PDF · détail")); dbtn.type = "button"; dbtn.setAttribute("aria-expanded", String(!!state.folded[dk]));
    dbtn.onclick = function () { state.folded[dk] = !state.folded[dk]; state.detGo = !!state.folded[dk]; draw(); };
    side.append(dbtn);
    if (state.folded[dk]) {
      var row = mk("div", "pb-factions");
      if (C.pdfMake) { var fi = mk("button", "secondary", "📄 Fiche de suivi (PDF)"); fi.type = "button"; fi.onclick = function () { makeFiches([r], state.cls, fi, "fiche-suivi-" + (C.pdfSlug(r.s.nickname) || "eleve")); }; row.append(fi); }
      if (own) {
        var al = mk("button", "secondary", r.allo ? "🌍 Ne plus marquer « apprend le français »" : "🌍 Apprend le français"); al.type = "button";
        al.onclick = function () { var k = window.pedaAllo.indexOf(r.s.id); if (k >= 0) window.pedaAllo.splice(k, 1); else window.pedaAllo.push(r.s.id); r.allo = k < 0; if (C.queueSave) C.queueSave("pedaSave"); draw(); };
        row.append(al);
      }
      det.append(row);
      var facts = mk("ul", "pb-now");
      facts.append(mk("li", null, "⏱️ " + Math.round(((r.secs || 0) + (kc && kc.secs ? kc.secs : 0)) / 60) + " min de travail sur 7 jours"));
      facts.append(mk("li", null, "⚡ " + (r.flu ? Math.round(Number(r.flu.mclm)) + " " + (KN[r.flu.k] || "mots") + " lus par minute" : "Pas encore de lecture validée")));
      if (r.blocked && r.cur) facts.append(mk("li", null, "Son « " + soundName(r.cur.id) + " » : " + (r.err !== null && r.answers >= 6 ? r.err + " % d’erreurs" : r.readTries + " lectures sans réussite")));
      conf.forEach(function (c) { facts.append(mk("li", null, "🔀 Confond « " + c[0].replace(" / ", " » et « ") + " » (" + c[1] + " fois)")); });
      det.append(facts);
      var gridSec = soundGrid(r); if (gridSec) det.append(gridSec);
      det.append(trackBox(r));
      var all = mk("details", "pb-fold pb-fall"); all.append(mk("summary", null, "📈 Tous les résultats de français"));
      all.open = !!state.folded["all:" + r.s.id];
      all.addEventListener("toggle", function () { state.folded["all:" + r.s.id] = all.open; });
      if (gs || (r.p && r.p.gs && r.p.gs.series && r.p.gs.series.length)) all.append(gsCard(r));
      if (C.studentDetail) all.append(C.studentDetail(r.s, r.row, function (text, err, reload) {
        if (reload) { state.flash = { id: r.s.id, text: text, err: err }; render(); return; }
        m.textContent = text; m.classList.toggle("err", !!err);
      }));
      det.append(all);
      if (kc && window.CalcTeacher.fiche) {
        var allc = mk("details", "pb-fold pb-fall"); allc.append(mk("summary", null, "➕ Tous les résultats de maths"));
        allc.open = !!state.folded["allc:" + r.s.id];
        var fill = function () { if (allc.open && allc.children.length < 2) { var cf = window.CalcTeacher.fiche(r.s.id, function () { render().catch(function () {}); }); if (cf) { cf.classList.add("pb-calcfiche"); allc.append(cf); } } };
        allc.addEventListener("toggle", function () { state.folded["allc:" + r.s.id] = allc.open; fill(); }); fill();
        det.append(allc);
      }
      w.append(det);
      if (state.detGo) { state.detGo = false; setTimeout(function () { try { det.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) {} }, 0); }
    }
    return w;
  }
  /* Grille « sons × activités » de la fiche : du premier son jusqu'à deux sons après celui en cours */
  function soundGrid(r) {
    if (trackOf(r.s.id) === "gs" || !r.grid) return null;
    var order = soundsOrder(), ids = order.map(function (x) { return x.id; });
    var last = -1; ids.forEach(function (id, i) { if ((r.grid[id] || []).some(function (v) { return v === true; })) last = i; });
    var stop = Math.min(ids.length, Math.max(last + 1, r.next ? ids.indexOf(r.next.id) + 1 : 0) + 2);
    if (!stop) return null;
    var sec = section("🧭 Où en est " + r.s.nickname + ", son par son", null), wrap = mk("div", "pb-gridwrap"), t = mk("table", "pb-grid");
    var hd = mk("tr"); hd.append(mk("th", null, "Son"));
    var ACTS = ["phono", "listen", "write", "read", "compr", "vocab", "decomp", "infer", "debut", "fin", "resous", "compare", "place", "ductus", "homo"], cols = (r.loop && r.loop.length ? r.loop : ACTS.slice(0, 14)).map(function (a) { return ACTS.indexOf(a); }).filter(function (c) { return c >= 0; });
    cols.map(function (c) { return gridNames()[c]; }).forEach(function (x) { var th = mk("th"); th.append(mk("span", "pb-gico", x.split(" ")[0]), mk("span", "pb-glab", x.slice(x.indexOf(" ") + 1))); hd.append(th); });
    t.append(hd);
    ids.slice(0, stop).forEach(function (id) {
      var g = r.grid[id] || [], tr = mk("tr", r.valid[id] ? "g-ok" : (r.next && r.next.id === id ? "g-cur" : null));
      tr.append(mk("th", null, soundName(id)));
      cols.map(function (c) { return g[c]; }).forEach(function (v) { var td = mk("td", v === true ? "g-yes" : v === false ? "g-no" : "g-na", v === true ? "✓" : v === false ? "·" : ""); td.title = v === true ? "fait" : v === false ? "à faire" : "pas proposé pour ce son"; tr.append(td); });
      t.append(tr);
    });
    wrap.append(t); sec.append(wrap);
    sec.append(mk("p", "muted pb-gnote", "✓ fait · point : à faire · case vide : activité pas proposée pour ce son. Ligne surlignée : le son de sa mission." + (stop < ids.length ? " Les " + (ids.length - stop) + " sons suivants ne sont pas commencés." : "")));
    return sec;
  }
  function compactDetails(title, cls, key, saved) {
    var details = mk("details", "pb-fold " + cls);
    details.append(mk("summary", null, title));
    details.open = !!saved[key];
    details.addEventListener("toggle", function () { saved[key] = details.open; });
    return details;
  }
  function section(title, sub) {
    var s = mk("section", "pb-sec");
    var h = mk("h3", "pb-h"); h.append(document.createTextNode(title));
    if (sub) h.append(mk("small", null, " · " + sub));
    s.append(h);
    return s;
  }

  /* ===== Fiche élève PDF (jalon 3) : toile d'araignée à 7 axes + points à travailler =====
     Chaque axe va de 0 à 100 %. Phonologie et compréhension : null tant que ces exercices n'existent pas dans le Zoo
     (progress.phono.done / progress.compr.done, mêmes clés que l'écoute et la dictée, seront lues automatiquement). */
  var KN = { s: "syllabes", m: "mots", t: "texte" };
  /* Semaines d’école depuis la rentrée (1er septembre), sur 36 : vacances approchées (Toussaint, Noël, hiver, printemps ; l’écart entre zones est d’une semaine au plus).
     La toile compare l’élève à ce qui est attendu à cette date (demandé par Gabriel le 18/11/2026) : 100 % = programme suivi au rythme de l’année. */
  var YEAR_WEEKS = 36, WEB_MAX = 150;
  function schoolWeeks(now) {
    var d = new Date(now || Date.now()), y = d.getMonth() >= 7 ? d.getFullYear() : d.getFullYear() - 1, n = 0;
    var off = [[new Date(y, 9, 17), new Date(y, 10, 2)], [new Date(y, 11, 19), new Date(y + 1, 0, 4)], [new Date(y + 1, 1, 13), new Date(y + 1, 2, 1)], [new Date(y + 1, 3, 10), new Date(y + 1, 3, 26)]];
    for (var t = new Date(y, 8, 1); t <= d; t.setDate(t.getDate() + 1)) {
      var wd = t.getDay(); if (wd === 0 || wd === 6) continue;
      if (off.some(function (o) { return t >= o[0] && t < o[1]; })) continue; n++;
    }
    return Math.max(1, Math.min(YEAR_WEEKS, n / 5));
  }
  function expected(total, now) { return total > 0 ? Math.max(1, Math.round(total * schoolWeeks(now) / YEAR_WEEKS)) : 0; }
  function doneCount(o, need) {
    o = o && typeof o === "object" ? o : {};
    var done = o.done && typeof o.done === "object" ? o.done : {}, passes = o.passes && typeof o.passes === "object" ? o.passes : {};
    var order = soundsOrder(), ir = order.findIndex(function (x) { return x.id === "r"; });
    return order.filter(function (x, i) { return done[x.id] || (need && (Number(passes[x.id]) || 0) >= need(i, ir)); }).length;
  }
  /* Axe « Inférences » : seulement pour un élève qui a écouté au moins une histoire de « J’infère ». Réponses justes du premier coup,
     rapportées au nombre d’histoires attendu à cette date (120 histoires × semaines d’école écoulées / 36). */
  /* rythme : 2 histoires réussies par semaine d’école (à la 12e semaine : 24 histoires = 100 %) */
  function inferTarget(now) { return Math.max(2, Math.round(2 * schoolWeeks(now))); }
  function inferAxis(progress, now, inLoop) {
    var Z = window.ZooInfer; if (!Z) return [];
    var sc = Z.score(progress.infer); if (!sc.done && !inLoop) return [];
    var target = inferTarget(now);
    return [{ k: "infer", name: "Compréhension d’inférence", v: Math.round(sc.ok * 100 / target),
      txt: sc.ok + " " + (sc.ok > 1 ? "histoires réussies" : "histoire réussie") + " · " + target + " attendues (2 par semaine)",
      tip: "Comprendre ce qu’une histoire écoutée ne dit pas directement : 2 histoires réussies par semaine = 100 % (activité « J’infère »)" }];
  }
  function vocabularyAxis(progress, now) {
    var remed = progress.remed || {}, total = new Set(), validated = new Set();
    ZooVocabulary.catalog.forEach(function (book) {
      var words = remed.vocabWords && remed.vocabWords[book.id];
      book.words.forEach(function (card) {
        var key = ZooVocabulary.wordKey(card[0]);
        total.add(key);
        if (Array.isArray(words) ? words.indexOf(key) >= 0 : remed.vocabCompleted && remed.vocabCompleted[book.id]) validated.add(key);
      });
    });
    var target = expected(total.size, now);
    return { k: "vocabulaire", name: "Vocabulaire", v: target ? Math.round(validated.size * 100 / target) : null,
      txt: target ? validated.size + " / " + target + " mots attendus" : "aucun mot disponible",
      tip: total.size ? total.size + " mots au catalogue" : "" };
  }
  function phonoAxis(r, now, lp) {
    var order = C.cfgSounds || [], X = exo(), p = r.p;
    var listening = p.listen || {}, phono = p.phono || {}, certified = r.certified || {};
    var rIndex = order.findIndex(function (sound) { return sound.id === "r"; });
    var offered = 0, cleared = 0;
    order.forEach(function (sound, index) {
      var id = sound.id;
      if (!X.phonoOffered(id, order)) return;
      offered++;
      var direct = (phono.done && phono.done[id]) || (phono.passes && Number(phono.passes[id]) >= 1);
      var heard = (listening.done && listening.done[id]) ||
        (listening.passes && Number(listening.passes[id]) >= lp + (rIndex >= 0 && index >= rIndex ? 1 : 0));
      if (direct || heard || certified[id]) cleared++;
    });
    var target = offered ? expected(offered, now) : 0;
    return { k: "phono", name: "Phonologie", v: target && (cleared || p.phono) ? Math.round(cleared * 100 / target) : null,
      txt: !target || (!cleared && !p.phono) ? "pas encore mesuré" : plur(cleared, "son", "sons") + " · " + target + " attendus",
      get tip() { return "Étapes « " + lecName("phono", "J’entends") + " » réussies ou considérées comme acquises dans le parcours"; } };
  }
  function comprehensionAxis(progress, now) {
    var order = (C.cfgSounds || []).map(function (sound) { return sound.id; });
    var catalog = C.comprOverride || state.comprCatalog || {};
    var offered = order.filter(function (id) { return exo().comprHas(id, order, catalog); });
    var target = expected(offered.length, now), result = progress.compr;
    var done = result && (result.done || result.passes) ? offered.filter(function (id) {
      return (result.done && result.done[id]) || (result.passes && Number(result.passes[id]) >= 1);
    }).length : null;
    return { k: "compr", name: "Compréhension de mots", v: target && done !== null ? Math.round(done * 100 / target) : null,
      txt: !target ? "aucun exercice disponible" : done === null ? "pas encore mesuré" : plur(done, "son", "sons") + " · " + target + " attendus",
      get tip() { return "Associer un mot lu à son image (activité « " + lecName("compr", "Je comprends") + " »)"; } };
  }
  function axes(r, now) {
    var p = r.p, tot = Math.max(1, r.total), thr = thrOf();
    var lp = Number(C.listenPasses) || 2, dp = Number(C.dicteePasses) || 1;
    var nL = doneCount(p.listen, function (i, ir) { return lp + (ir >= 0 && i >= ir ? 1 : 0); });
    var nD = doneCount(p.dictee, function () { return dp; });
    var flu = (Array.isArray(p.results) ? p.results : []).filter(function (x) { return x && !x.void && !x.short && !(Number(x.fraud) > 0) && x.src !== "adj" && x.src !== "train" && Number(x.mclm) > 0 && thr[x.k]; })
      .sort(function (a, b) { return (Number(b.ts) || 0) - (Number(a.ts) || 0); });
    var last3 = flu.slice(0, 3), sp = last3.length ? Math.round(last3.reduce(function (a, x) { return a + Math.min(1, Number(x.mclm) / thr[x.k]); }, 0) * 100 / last3.length) : null;
    var exp = expected(tot, now), pct = function (n) { return n === null ? null : Math.round(n * 100 / exp); };
    var sons = function (n) { return n === null ? "pas encore mesuré" : n + " " + (n > 1 ? "sons" : "son") + " · " + exp + " attendus"; };
    /* Parcours de l’élève : une activité éteinte dans sa boucle et jamais pratiquée n’est pas mesurée ; si l’élève l’a pratiquée, ses résultats restent sur la toile */
    var loop = r.loop || [], OFF = { phono: "phono", ecoute: "listen", dictee: "write", lecture: "read", compr: "compr" };
    return { flu: flu, exp: exp, list: [
      phonoAxis(r, now, lp),
      { k: "ecoute", name: "Écoute", v: pct(nL), txt: sons(nL), tip: "Reconnaître l'écriture d'un son entendu" },
      { k: "dictee", name: "Dictée", v: pct(nD), txt: sons(nD), tip: "Écrire un son, une syllabe, un mot entendus" },
      { k: "lecture", name: "Lecture", v: pct(r.nRead), txt: sons(r.nRead), tip: "Lectures faites dans le parcours" },
      comprehensionAxis(p, now),
      { k: "vitesse", name: "Vitesse", v: sp, txt: sp === null ? "pas encore de lecture" : sp + " % du seuil attendu", tip: "3 dernières lectures, par rapport au seuil de réussite de la classe" },
      vocabularyAxis(p, now)
    ].concat(inferAxis(p, now, loop.indexOf("infer") >= 0)).map(function (a) {
      var act = OFF[a.k];
      if (loop.length && act && loop.indexOf(act) < 0 && !a.v) { a.v = null; a.txt = "pas dans son parcours"; a.off = true; }
      return a;
    }) };
  }
  /* Toile du parcours GS (cahier 10.2) : une branche par activité des lettres proposée, en % des étapes attendues à cette date (gs-data.js radar) */
  var GS_TIP = { cap: "Reconnaître une capitale entendue", ordre: "Ranger des lettres dans l’ordre de l’alphabet", capscript: "Associer capitale et minuscule",
    script: "Reconnaître une minuscule entendue", scriptcurs: "Associer minuscule et lettre attachée", curs: "Reconnaître une lettre attachée entendue" };
  var GS_ST = { nouveau: "pas commencé", en_cours: "en cours", maitrise: "maîtrisé", difficulte: "en difficulté" };
  function gsAxes(r, now) {
    var D = window.ZooGSData, g = (r.p && r.p.gs) || {};
    if (!D) return { flu: [], exp: 0, list: [], gs: true };
    var route = gsReadingRoute(r, g), list = D.radar(route.cfg, r.s.nickname, route.st, Array.isArray(g.series) ? g.series : [], schoolWeeks(now) / YEAR_WEEKS, route.diagnostic, route.chosen, route.from);
    return { flu: [], exp: 0, gs: true, list: list.map(function (a) {
      return { k: a.k, name: a.name, v: a.v, txt: a.done + "/" + a.total + " étapes · attendu " + a.exp + " · " + GS_ST[a.status], tip: GS_TIP[a.k] || "" };
    }).concat(vocabularyAxis(r.p || {}, now)).concat(inferAxis(r.p || {}, now)) };
  }
  /* Toile de l'élève selon son parcours : GS (les lettres) ou CP (les sons) */
  function webAxes(r, now) { return trackOf(r.s.id) === "gs" ? gsAxes(r, now) : axes(r, now); }
  function studentConf(r) {
    var c = {};
    Object.keys(r.conf || {}).forEach(function (k) { var pk = pairKey(k), v = Number(r.conf[k]) || 0; if (pk && v) c[pk] = (c[pk] || 0) + v; });
    return Object.keys(c).map(function (k) { return [k, c[k]]; }).filter(function (x) { return x[1] >= 2; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 3);
  }
  function frDate(ts) { var d = new Date(ts); return ("0" + d.getDate()).slice(-2) + "/" + ("0" + (d.getMonth() + 1)).slice(-2) + "/" + d.getFullYear(); }

  /* Toile d’araignée (partagée avec la fiche du calcul) : list = [{ name, v }] avec v en % de l’attendu ; bord = 150 %, cercle vert = 100 % (attendu) */
  function drawWeb(doc, T, list, ref, cx, cy) {
    var R = 39, n = list.length, F = function (v) { return Math.max(0.03, Math.min(WEB_MAX, v || 0) / WEB_MAX); };
    function pt(i, f) { var a = -Math.PI / 2 + i * 2 * Math.PI / n; return [cx + Math.cos(a) * R * f, cy + Math.sin(a) * R * f]; }
    function poly(pts, style) { var d = []; for (var i = 1; i < pts.length; i++) d.push([pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]]); doc.lines(d, pts[0][0], pts[0][1], [1, 1], style, true); }
    doc.setLineWidth(0.2); doc.setDrawColor(200);
    [50, 150].forEach(function (v) { var ps = []; for (var i = 0; i < n; i++) ps.push(pt(i, v / WEB_MAX)); poly(ps, "S"); });
    for (var i = 0; i < n; i++) { var e = pt(i, 1); doc.line(cx, cy, e[0], e[1]); }
    /* surface de l’élève d’abord, en transparence : le cercle vert et les pointillés restent visibles par-dessus */
    var vals = []; list.forEach(function (a, i) { vals.push(pt(i, F(a.v))); });
    var gs = doc.GState ? function (o) { try { doc.setGState(new doc.GState({ opacity: o, "stroke-opacity": 1 })); } catch (e) {} } : function () {};
    gs(0.55); doc.setFillColor(190, 170, 245); poly(vals, "F"); gs(1);
    var att = []; for (var j = 0; j < n; j++) att.push(pt(j, 100 / WEB_MAX));
    doc.setDrawColor(46, 155, 100); doc.setLineWidth(0.7); poly(att, "S");
    doc.setFontSize(7); doc.setTextColor(150); doc.text("50", cx + 1, cy - R / 3 - 0.8); doc.text("150 %", cx + 1, cy - R - 0.8);
    doc.setTextColor(46, 125, 80); doc.text("attendu", cx + 1, cy - R * 2 / 3 - 0.8);
    if (ref) {
      var rp = []; ref.forEach(function (v, i) { rp.push(pt(i, F(v))); });
      doc.setDrawColor(150); doc.setLineWidth(0.4); doc.setLineDashPattern([1.2, 1.2], 0); poly(rp, "S"); doc.setLineDashPattern([], 0);
    }
    doc.setDrawColor(91, 33, 182); doc.setLineWidth(0.7); poly(vals, "S");
    list.forEach(function (a, i) {
      var p = vals[i]; if (a.v !== null) { doc.setFillColor(91, 33, 182); doc.circle(p[0], p[1], 1.1, "F"); }
      var l = pt(i, 1.17), al = Math.abs(l[0] - cx) < 2 ? "center" : (l[0] > cx ? "left" : "right");
      doc.setFont("helvetica", "bold"); doc.setFontSize(10.5); doc.setTextColor(a.v === null ? 160 : 30);
      doc.text(T(a.name), l[0], l[1] + (l[1] < cy - 5 ? -2 : (l[1] > cy + 5 ? 4 : 1)), { align: al });
      doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(a.v === null ? 160 : 90);
      doc.text(a.off ? "(éteint)" : a.v === null ? "(bientôt)" : a.v > WEB_MAX ? "> " + WEB_MAX + " %" : a.v + " %", l[0], l[1] + (l[1] < cy - 5 ? 2.2 : (l[1] > cy + 5 ? 8.2 : 5.2)), { align: al });
    });
  }

  /* Dessine une fiche (une page A4) */
  function drawFiche(doc, r, cls, ref, now) {
    var T = C.pdfText, gs = trackOf(r.s.id) === "gs", ax = webAxes(r, now), W = 210, M = 16;
    doc.setFillColor(55, 36, 101); doc.roundedRect(M, 12, W - 2 * M, 14, 3, 3, "F");
    doc.setTextColor(255); doc.setFont("helvetica", "bold"); doc.setFontSize(15); doc.text("Zoo de Lecture", M + 5, 21.4);
    doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.text(T("Fiche de suivi · " + frDate(now)), W - M - 5, 21.2, { align: "right" });
    doc.setTextColor(20); doc.setFont("helvetica", "bold"); doc.setFontSize(22); doc.text(T(r.s.nickname) || "?", M, 40);
    doc.setFont("helvetica", "normal"); doc.setFontSize(10.5); doc.setTextColor(80);
    doc.text(T("Classe : " + cls.name).slice(0, 70), M, 47);
    var gsm = gs ? gsSum(r) : null;
    if (gsm) doc.text(T("Parcours GS · " + gsm.sm.done + " " + (gsm.sm.done > 1 ? "étapes des lettres validées" : "étape des lettres validée") + " sur " + gsm.sm.total + (gsm.sm.item ? " · En cours : " + gsm.D.stepLabel(gsm.sm.item.step, gsm.sm.item.comp).replace(/ ↔ /g, "/") + " (" + gsm.sm.item.step.targets.join(" ") + ")" : " · Toutes les lettres sont validées")).slice(0, 110), M, 53);
    else {
      var cur = r.cur ? "Son en cours : « " + soundName(r.cur.id) + " »" : "Tous les sons sont validés";
      doc.text(T(r.nValid + " " + (r.nValid > 1 ? "sons validés" : "son validé") + " sur " + r.total + " · " + cur), M, 53);
    }

    /* Toile d'araignée */
    if (ax.list.length >= 3) drawWeb(doc, T, ax.list, ref, W / 2, 108);

    /* légende */
    doc.setLineWidth(0.7); doc.setDrawColor(91, 33, 182); doc.line(M, 61, M + 8, 61);
    doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(70); doc.text(T(r.s.nickname), M + 10, 62);
    if (ref) { doc.setLineWidth(0.4); doc.setDrawColor(150); doc.setLineDashPattern([1.2, 1.2], 0); doc.line(M, 66, M + 8, 66); doc.setLineDashPattern([], 0); doc.text(T("Élève moyen (sans absents ni extrêmes)"), M + 10, 67); }
    doc.setLineWidth(0.7); doc.setDrawColor(46, 155, 100); doc.line(M, 71, M + 8, 71); doc.setTextColor(70); doc.text(T("Attendu à cette date (semaine " + Math.round(schoolWeeks(now)) + " sur " + YEAR_WEEKS + ")"), M + 10, 72);

    /* Tableau des compétences */
    var y = 170;
    doc.setFont("helvetica", "bold"); doc.setFontSize(12); doc.setTextColor(30); doc.text("Les " + ax.list.length + " compétences", M, y); y += 2;
    ax.list.forEach(function (a, i) {
      y += 7;
      if (i % 2 === 0) { doc.setFillColor(244, 241, 252); doc.rect(M, y - 4.6, W - 2 * M, 7, "F"); }
      doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(a.v === null ? 150 : 30); doc.text(T(a.name), M + 2, y);
      doc.setFont("helvetica", "normal"); doc.text(T(a.txt), M + (gs ? 34 : 36), y);
      doc.setTextColor(120); doc.setFontSize(8.5); doc.text(T(a.tip), M + (gs ? 104 : 86), y);
    });

    /* À travailler + activité, en deux colonnes */
    y += 12; var colW = (W - 2 * M - 6) / 2, x2 = M + colW + 6, y0 = y;
    function box(x, title, lines) {
      var h = 9 + lines.length * 5.6 + 2;
      doc.setDrawColor(220); doc.setLineWidth(0.3); doc.roundedRect(x, y0 - 5, colW, h, 2.5, 2.5, "S");
      doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(55, 36, 101); doc.text(title, x + 4, y0 + 1);
      doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.setTextColor(50);
      lines.forEach(function (t, j) { doc.text(doc.splitTextToSize(T(t), colW - 8)[0], x + 4, y0 + 7.5 + j * 5.6); });
      return h;
    }
    var work = [];
    if (gsm) {
      if (gsm.sm.item) work.push(gsm.D.COMP[gsm.sm.item.comp].nom + " : " + gsm.sm.item.step.targets.join(" ") + (gsm.st[gsm.sm.item.comp].aid ? " (aide activée)" : ""));
      var lastKo = (gsm.series || []).slice(-3).filter(function (x) { return !x.ok; }).length;
      if (lastKo >= 2) work.push(lastKo + " séries ratées parmi les 3 dernières");
    } else if (r.cur) work.push("Son « " + soundName(r.cur.id) + " »" + (r.blocked ? " : difficulté" + (r.err !== null && r.answers >= 6 ? " (" + r.err + " % d'erreurs)" : " (" + r.readTries + " lectures sans réussite)") : " : en cours"));
    if (!gsm) studentConf(r).forEach(function (c) { work.push("Confond « " + c[0].replace(" / ", " » et « ") + " » (" + c[1] + " fois)"); });
    if (!work.length) work.push("Rien de particulier.");
    var days = r.series, act = [
      "Temps de travail : " + Math.round(r.secs / 60) + " min",
      gsm ? "Séries des lettres : " + days[0] : "Séries d'écoute : " + days[0] + " · de dictée : " + days[1],
      gsm ? "Parties de jeu : " + days[3] : "Lectures : " + days[2] + " · parties de jeu : " + days[3],
      r.idle === null ? "Pas encore d'activité" : "Dernière activité : " + (r.idle <= 0 ? "aujourd'hui" : r.idle === 1 ? "hier" : "il y a " + r.idle + " jours")
    ];
    var h1 = box(M, "À travailler", work), h2 = box(x2, "Activité (7 derniers jours)", act);
    y = y0 + Math.max(h1, h2) + 4;

    /* Lectures récentes */
    if (ax.flu.length && y < 270) {
      doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(30); doc.text("Lectures récentes", M, y + 2); y += 3;
      doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.setTextColor(60);
      ax.flu.slice(0, 5).forEach(function (x) {
        if (y > 280) return; y += 5.4;
        doc.text(T(frDate(Number(x.ts) || Date.now()) + "   Son « " + soundName(x.sound) + " » · " + (KN[x.k] || "lecture")), M + 2, y);
        doc.text(Math.round(Number(x.mclm)) + (x.k === "s" ? " syllabes / min" : " mots / min"), W - M - 2, y, { align: "right" });
      });
    }
    doc.setFontSize(7.5); doc.setTextColor(140);
    if (gsm) doc.text(T("zoodelecture.fr · 100 % = objectif du jour pour les lettres et le vocabulaire (semaine " + Math.round(schoolWeeks(now)) + " sur " + YEAR_WEEKS + "). Une étape = deux séries réussies."), M, 290);
    else doc.text(T("zoodelecture.fr · 100 % = attendu à cette date : " + ax.exp + " sons sur les " + r.total + " de l’année (semaine " + Math.round(schoolWeeks(now)) + " sur " + YEAR_WEEKS + "). Vitesse : 3 dernières lectures / seuil."), M, 290);
  }
  function makeFiches(list, cls, btn, file) {
    if (!C.pdfMake) return;
    var now = Date.now();
    C.pdfMake({ btn: btn, msgId: "pedaMsg", wait: "Création de la fiche…", file: file,
      title: list.length > 1 ? "Fiches de « " + cls.name + " »" : "Fiche de " + list[0].s.nickname,
      ok: "📄 " + (list.length > 1 ? list.length + " fiches de suivi pour « " + cls.name + " »" : "Fiche de suivi de " + list[0].s.nickname) + " : le PDF s’ouvre (sinon, regardez dans vos téléchargements).",
      build: async function (doc) {
        var catalog = await C.client.rpc("get_comprehension_exercises");
        if (catalog.error) throw catalog.error;
        state.comprCatalog = catalog.data || {};
        if (C.refreshVocabularyCatalog) await C.refreshVocabularyCatalog();
        var ref = classRef(now, false), refGs = classRef(now, true);
        list.forEach(function (r, i) { if (i) doc.addPage(); drawFiche(doc, r, cls, trackOf(r.s.id) === "gs" ? refGs : ref, now); });
      } });
  }
  /* Élève moyen de la classe (demandé par Gabriel le 18/11/2026) : sans les absents (pas venus depuis 7 jours ou jamais), puis, pour chaque axe,
     sans les 2 plus faibles ni les 2 plus forts (1 et 1 de 5 à 7 élèves) ; moyenne du reste. Au moins 3 élèves présents. Sert aussi au calcul. */
  function trimMean(v) {
    v = v.filter(function (x) { return x !== null && x !== undefined; }).sort(function (a, b) { return a - b; });
    if (!v.length) return null; var k = v.length >= 8 ? 2 : v.length >= 5 ? 1 : 0, w = v.slice(k, v.length - k);
    return Math.round(w.reduce(function (a, x) { return a + x; }, 0) / w.length);
  }
  function refOf(lists) {
    if (lists.length < 3) return null;
    return lists[0].map(function (a, i) { return trimMean(lists.map(function (l) { return l[i].v; })); });
  }
  /* élève moyen parmi ceux du même parcours (les toiles GS et CP n'ont pas les mêmes branches) */
  function classRef(now, gs) {
    return refOf((state.rows || []).filter(function (r) { return !r.inactive && (trackOf(r.s.id) === "gs") === !!gs; }).map(function (r) { return webAxes(r, now).list; }));
  }


  /* ===== Remédiation (jalon 7) : « Insérer un exercice précis » pour un élève =====
     Réglage enseignant settings.assign[élève] = un exercice { type, sons, pair, ts… } ou, depuis le 10/12/2026, une liste de 1 à 3 exercices
     (enregistré avec les autres réglages, aucune migration). Types : les activités du parcours (phono, listen, write, read + kind, compr, decomp,
     infer + theme, debut / fin + lvl), vocabulaire (+ corpus), tiles (+ pair) et ductus (+ letters : « Tracer le d », sans lien avec le son en cours).
     Le Zoo de l’élève les met en tête de sa mission, dans l’ordre, jusqu’à réussite et note le résultat dans progress.remed = { ts, done, ok, tries, hist }. */
  window.pedaAssign = window.pedaAssign || {};
  window.pedaVocabGiven = window.pedaVocabGiven || {};
  var ASG_MAX = 3;
  function rememberVocabulary(sid, assignment) {
    if (!assignment || assignment.type !== "vocabulaire" || !ZooVocabulary.get(assignment.corpus)) return;
    var before = window.pedaVocabGiven[sid];
    var given = Array.isArray(before) ? before : [];
    if (given.indexOf(assignment.corpus) < 0) window.pedaVocabGiven[sid] = given.concat(assignment.corpus);
  }
  /* les exercices insérés pour un élève (ancien réglage : un seul objet) */
  function assignmentsOf(id) {
    var x = (window.pedaAssign || {})[id];
    return (Array.isArray(x) ? x : x ? [x] : []).filter(function (a) { return a && typeof a === "object" && RT[a.type] && (a.type !== "vocabulaire" || ZooVocabulary.get(a.corpus)); }).slice(0, ASG_MAX);
  }
  function asgPending(id, rm) { return assignmentsOf(id).filter(function (a) { return !asgState(a, rm).ok; }); }
  function storeAssignments(sid, list) {
    assignmentsOf(sid).concat(list).forEach(function (a) { rememberVocabulary(sid, a); });
    if (!list.length) delete window.pedaAssign[sid]; else window.pedaAssign[sid] = list.length === 1 ? list[0] : list.slice(0, ASG_MAX);
  }
  /* ajoute un exercice à la suite ; s’il n’y a plus de place, les exercices déjà réussis sont retirés ; false = déjà trois exercices à faire */
  function addAssignment(r, a) {
    var list = assignmentsOf(r.s.id);
    while (list.length >= ASG_MAX) { var k = list.findIndex(function (x) { return asgState(x, r.remed).ok; }); if (k < 0) return false; list.splice(k, 1); }
    while (list.some(function (x) { return Number(x.ts) === Number(a.ts); })) a.ts = Number(a.ts) + 1;
    list.push(a); storeAssignments(r.s.id, list); syncRow(r);
    return true;
  }
  function removeAssignment(r, ts) { storeAssignments(r.s.id, assignmentsOf(r.s.id).filter(function (x) { return Number(x.ts) !== Number(ts); })); syncRow(r); }
  function syncRow(r) { r.asgs = assignmentsOf(r.s.id); r.asg = currentAssignment(r.s.id, r.remed); }
  function vocabularyStatus(r, book) {
    var p = r.remed || {}, given = window.pedaVocabGiven[r.s.id];
    if ((p.vocabCompleted && p.vocabCompleted[book.id]) || ZooVocabulary.reviewHistory(p)[book.id]) return "✓ Réussi";
    if (assignmentsOf(r.s.id).some(function (a) { return a.type === "vocabulaire" && a.corpus === book.id; })
        || (Array.isArray(given) && given.indexOf(book.id) >= 0)
        || (state.classVocab || []).indexOf(book.id) >= 0) return "↻ Déjà attribué";
    return "＋ Nouveau";
  }
  function vocabularyReminders(rows) {
    var now = Date.now(), found = [];
    rows.forEach(function (r) {
      if (r.s.teacher_id !== C.currentUser.id) return;
      var history = ZooVocabulary.reviewHistory(r.remed);
      var pend = asgPending(r.s.id, r.remed);
      ZooVocabulary.catalog.forEach(function (book) {
        var entry = history[book.id], due = ZooVocabulary.reviewDue(entry);
        if (due !== null && due <= now && !pend.some(function (a) { return a.type === "vocabulaire" && a.corpus === book.id; })) {
          found.push({ r: r, book: book, due: due, count: entry.count, blocked: pend.length >= ASG_MAX });
        }
      });
    });
    return found.sort(function (a, b) { return a.due - b.due || String(a.r.s.nickname).localeCompare(b.r.s.nickname); });
  }
  function vocabularyReminderCard(reminder) {
    var r = reminder.r, book = reminder.book, card = mk("div", "pb-alert a-asg");
    card.append(mk("strong", null, r.s.nickname + " · " + book.title));
    card.append(mk("small", "pb-tip", "Révision " + reminder.count + " sur 3 · prévue le " + frDate(reminder.due)));
    var assign = mk("button", "secondary", reminder.blocked ? "Déjà 3 exercices à faire" : "Attribuer la révision");
    assign.type = "button"; assign.disabled = !!reminder.blocked;
    assign.onclick = function () {
      assign.disabled = true;
      if (!addAssignment(r, { type: "vocabulaire", corpus: book.id, ts: Date.now() })) return;
      if (C.queueSave) C.queueSave("pedaSave");
      state.notice = "🎯 Révision « " + book.title + " » donnée à " + r.s.nickname + ".";
      render();
    };
    card.append(assign);
    return card;
  }

  /* l’exercice à faire maintenant (le premier pas encore réussi), sinon le dernier inséré */
  function currentAssignment(id, rm) {
    var list = assignmentsOf(id);
    return list.filter(function (a) { return !asgState(a, rm).ok; })[0] || list[list.length - 1] || null;
  }
  var RT = lecDict({ graphisme: ["✏️", "graphisme", "Je trace des motifs"], phono: ["🖼️", "phono", "J’entends"], listen: ["👂", "listen", "J’écoute"], write: ["✏️", "write", "J’écris"], read: ["📖", "read", "Je lis"], compr: ["🧩", "compr", "Je comprends"], vocabulaire: ["🗂️", "vocabulaire", "J’apprends des mots"], decomp: ["✂️", "decomp", "Je décompose"], infer: ["🧠", "infer", "J’infère"], debut: ["🚀", "debut", "J’entends le début"], fin: ["🏁", "fin", "J’entends la fin"], tiles: ["🎹", "tiles", "Tuiles des sons"], ductus: ["✍️", "ductus", "Je trace la lettre"], homo: ["📝", "homo", "Je distingue les homophones"] });
  var RT_HELP = { homo: "compléter des phrases à trou avec le bon mot : une série d’homophones (l’exercice est fait quand la série est réussie, ou le diagnostic terminé)", graphisme: "suivre le guide pour tracer des motifs au doigt, au stylet ou à la souris", ductus: "regarder le modèle animé de la lettre en écriture attachée, puis la tracer deux fois au doigt en partant du bon point et dans le bon sens", phono: "trouver les images où l’on entend le son", listen: "reconnaître le son entendu parmi des écritures", write: "écrire ce que dit la voix", read: "lire à voix haute, une fois, la série choisie", compr: "lire des mots et trouver leur image", decomp: "écouter deux mots du son et les découper en syllabes, en sons, puis en lettres", infer: "écouter trois petites histoires du thème choisi et répondre à une question (réussi avec la moitié de bonnes réponses)", debut: "écouter des mots et trouver l’image qui commence par le même son, au niveau choisi", fin: "écouter des mots et trouver l’image qui finit par le même son, au niveau choisi", tiles: "toucher une écriture et éviter celle qu’il confond (20 bonnes tuiles)", vocabulaire: "écouter et répéter les mots, puis reconnaître les images par blocs de six" };
  var RT_SHORT = { homo: "Choisir le bon mot", graphisme: "Tracer des formes sans lettres", ductus: "Tracer une lettre attachée", phono: "Trouver l’image du son", listen: "Reconnaître le son", write: "Écrire ce qu’on entend", debut: "Image qui commence pareil", fin: "Image qui finit pareil", read: "Lire à voix haute", compr: "Relier mots et images", vocabulaire: "Imagier à apprendre", infer: "Comprendre des histoires", decomp: "Découper un mot", tiles: "Corriger une confusion" };
  function asgSoon(pos) { return pos === 1 ? "tout de suite en tête de sa mission" : pos === 2 ? "fait après l’exercice déjà prévu" : "fait après les " + (pos - 1) + " exercices déjà prévus"; }
  var RT_KIND = { s: "syllabes", m: "mots", t: "texte" };
  var TILE_PAIRS = (window.ZooExo && window.ZooExo.TILE_PAIRS) || [["b", "d"], ["p", "q"], ["m", "n"], ["f", "v"], ["t", "d"], ["ou", "on"], ["on", "an"], ["an", "in"], ["ch", "j"], ["é", "è"]];   /* liste commune : exo-data.js */
  function exo() { return window.ZooExo || {}; }
  function sonTypes(t) { return ["phono", "listen", "write", "read", "compr", "decomp"].indexOf(t) >= 0; }
  function xaLevels(t) { var A = (exo().XACTS || {})[t]; return A ? A.levels : []; }
  function inferThemes() { return (window.ZooInfer && window.ZooInfer.THEMES) || []; }
  function remedCan(type, id, kind) {
    var X = exo(), skip = X.LISTEN_SKIP || {}, order = soundsOrder().map(function (x) { return x.id; });
    if (type === "read") return !C.hasReading || C.hasReading(id, kind || "s");
    if (type === "decomp") return !!(X.decompFor && X.decompFor(id, order, window.pedaDecomp).length);
    if (!sonTypes(type) || skip[id]) return false;
    if (type === "phono") return !!(X.phonoKey && X.phonoKey(id));
    if (type === "compr") return !!(X.comprHas && X.comprHas(id, order));
    return true;
  }
  function q2(t) { return "« " + t + " »"; }
  function asgLabel(a) {
    if (!a) return "";
    if (a.type === "vocabulaire") { var book = ZooVocabulary.get(a.corpus); return RT.vocabulaire + (book ? " · " + book.title : ""); }
    if (a.type === "tiles") return RT.tiles + " " + q2(a.pair[0]) + " et " + q2(a.pair[1]);
    if (a.type === "graphisme") return RT.graphisme + " · " + (ZooDuctus.graphLabels[a.graph] || "Graphisme");
    if (a.type === "ductus") return RT.ductus + " · " + (a.letters || []).map(q2).join(", ");
    if (a.type === "homo") { var hf = window.ZooHomo && ZooHomo.fam(a.fam); return RT.homo + " · " + (hf ? hf.name : "famille choisie par le Zoo"); }
    if (a.type === "infer") { var th = inferThemes().filter(function (t) { return t.id === a.theme; })[0]; return RT.infer + (th ? " · " + th.label : ""); }
    if (a.type === "debut" || a.type === "fin") { var li = xaLevels(a.type).findIndex(function (l) { return l.k === a.lvl; }); return RT[a.type] + (li >= 0 ? " · niveau " + (li + 1) : ""); }
    return RT[a.type] + (a.type === "read" && RT_KIND[a.kind] ? " (" + RT_KIND[a.kind] + ")" : "") + " · " + (a.sons || []).map(function (id) { return q2(soundName(id)); }).join(", ");
  }
  /* Une activité du registre RT existe-t-elle ici ? (tracés chargés, imagiers au catalogue, histoires, niveaux) */
  function rtOk(t) { return t === "graphisme" ? !!(window.ZooDuctus && ZooDuctus.graphSteps) : t === "ductus" ? !!(window.ZooDuctus && ZooDuctus.letters().length) : t === "vocabulaire" ? ZooVocabulary.catalog.length > 0 : t === "infer" ? inferThemes().length > 0 : t === "homo" ? !!window.ZooHomo : t === "debut" || t === "fin" ? xaLevels(t).length > 0 : true; }
  /* Catalogue des exercices HORS CLASSE du français (hors-classe.js, 15/12/2026) : le MÊME registre RT que « Insérer un exercice » (aucune liste à part),
     plus les lettres du parcours GS (ZooGSData.COMPS.lecture), qui n’existent pas en exercice de classe. Une cible précise par exercice :
     { acts: [{ id, title, opt: null | { label, list: [[valeur, nom]] }, targets(valeur) → { label, list: [{ value, label, spec }], none } }], label(spec) }.
     spec = ce que le Zoo de l’élève sait ouvrir (assignClean de zoo-connecte.html) ; les exercices déjà attribués gardent leur forme. */
  var RT_OUT = { gs: "🔤 Je joue avec les lettres (GS)" };
  function outKit(r) {
    var D = window.ZooGSData, gcfg = D ? D.config(window.pedaGsCfg) : null, name = r.s.nickname;
    function gsSteps(comp) { try { return D.steps(comp, gcfg, name); } catch (e) { return []; } }
    var T = {
      vocabulaire: function () { return { label: "Imagier", list: ZooVocabulary.catalog.map(function (b) { return { value: b.id, label: b.title + " (" + b.words.length + " mots)", spec: { type: "vocabulaire", corpus: b.id } }; }) }; },
      infer: function () { return { label: "Thème des histoires", list: inferThemes().map(function (t) { return { value: t.id, label: t.label, spec: { type: "infer", theme: t.id } }; }) }; },
      ductus: function () { return { label: "Lettre à tracer", list: ZooDuctus.letters().map(function (ch) { return { value: ch, label: ch, spec: { type: "ductus", letters: [ch] } }; }) }; },
      tiles: function () { return { label: "Écritures confondues", list: TILE_PAIRS.filter(function (p) { return !retiredPair(p); }).map(function (p, i) { return { value: String(i), label: p[0] + " / " + p[1], spec: { type: "tiles", pair: p.slice(0, 2) } }; }) }; }
    };
    T.debut = T.fin = function (o, t) { return { label: "Niveau", list: xaLevels(t).map(function (l, i) { return { value: l.k, label: "Niveau " + (i + 1) + " : " + l.name, spec: { type: t, lvl: l.k } }; }) }; };
    var acts = Object.keys(RT).filter(function (t) { return t !== "graphisme" && t !== "homo" && rtOk(t); })   /* homophones : pas encore hors classe */.map(function (t) {
      return { id: t, title: RT[t], opt: t === "read" ? { label: "Ce qu’il lit", list: Object.keys(RT_KIND).map(function (k) { return [k, RT_KIND[k]]; }) } : null,
        targets: function (o) {
          if (T[t]) return T[t](o, t);
          var kind = t === "read" ? o : undefined;
          return { label: "Son", none: "Aucun son n’a encore cet exercice.", list: soundsOrder().filter(function (x) { return remedCan(t, x.id, kind); }).map(function (x) { var a = { type: t, sons: [x.id] }; if (kind) a.kind = kind; return { value: x.id, label: x.label || x.id, spec: a }; }) };
        } };
    });
    if (D && D.COMPS && D.steps) acts.push({ id: "gs", title: RT_OUT.gs, opt: { label: "Activité des lettres", list: D.COMPS.lecture.map(function (c) { return [c.id, c.nom]; }) },
      targets: function (comp) { return { label: "Palier", none: "Cette activité n’a pas de palier avec vos réglages GS.", list: gsSteps(comp).map(function (s) { return { value: s.key, label: D.stepLabel(s, comp), spec: { type: "gs", comp: comp, step: s.key } }; }) }; } });
    return { acts: acts, label: function (spec) {
      if (spec && spec.type === "gs" && D && D.COMP[spec.comp]) { var st = gsSteps(spec.comp).filter(function (s) { return s.key === spec.step; })[0]; return "🔤 " + (st ? D.stepLabel(st, spec.comp) : D.COMP[spec.comp].nom); }
      return spec && RT[spec.type] ? asgLabel(spec) : "📖 Exercice de français";
    } };
  }
  /* État d’un exercice donné : réussi (date), commencé (étapes faites), pas encore */
  function asgState(a, rm) {
    rm = rm && typeof rm === "object" ? rm : {};
    var same = a && Number(rm.ts) === Number(a.ts), done = same && rm.done && typeof rm.done === "object" ? Object.keys(rm.done).length : 0;
    var past = a && Array.isArray(rm.hist) && rm.hist.find(function (h) { return h && Number(h.ts) === Number(a.ts) && Number(h.ok) > 0; });
    var book = a && a.type === "vocabulaire" && ZooVocabulary.get(a.corpus);
    return { ok: same && Number(rm.ok) > 0 ? Number(rm.ok) : past ? Number(past.ok) : 0, done: done, total: book ? ZooVocabulary.blocks(book).length : a ? (sonTypes(a.type) ? (a.sons || []).length : a.type === "ductus" ? (a.letters || []).length : a.type === "graphisme" && window.ZooDuctus && ZooDuctus.graphSteps ? (ZooDuctus.graphSteps(a.graph) || []).length : 1) : 0, tries: same ? Number(rm.tries) || 0 : 0 };
  }
  function shortDate(ts) { var d = new Date(ts); return ("0" + d.getDate()).slice(-2) + "/" + ("0" + (d.getMonth() + 1)).slice(-2); }
  function asgStatusText(a, rm) {
    var st = asgState(a, rm);
    if (st.ok) return "✅ réussi le " + shortDate(st.ok);
    if (st.done) return "⏳ commencé (" + st.done + "/" + st.total + ")";
    return st.tries ? "⏳ pas encore réussi (" + plur(st.tries, "essai", "essais") + ")" : "⏳ pas encore fait";
  }
  /* Proposition automatique : la confusion la plus fréquente (tuiles), sinon l’exercice où l’élève se trompe le plus sur son son en cours */
  function propose(r) {
    var best = null;
    Object.keys(r.conf || {}).forEach(function (k) {
      var p = String(k).split("|"), n = Number(r.conf[k]) || 0;
      if (p.length !== 2 || !p[0] || !p[1] || p[0] === "∅" || p[1] === "∅" || p[0] === p[1] || p[0].length > 4 || p[1].length > 4 || n < 2 || retiredPair(p)) return;
      if (!best || n > best.n) best = { n: n, pair: p };
    });
    if (best) return { a: { type: "tiles", pair: best.pair }, why: "confond " + q2(best.pair[0]) + " et " + q2(best.pair[1]) + " (" + plur(best.n, "fois", "fois") + ")" };
    var order = soundsOrder(), cur = r.cur || order[order.length - 1];
    if (!cur) return null;
    var c = (((r.p || {}).stats || {}).snd || {})[cur.id] || {}, top = null, NM = { p: "phono", l: "listen", w: "write", c: "compr" };
    ["p", "l", "w", "c"].forEach(function (k) {
      var v = Array.isArray(c[k]) ? c[k] : null, n = v ? (Number(v[0]) || 0) + (Number(v[1]) || 0) : 0, e = n >= 3 ? (Number(v[1]) || 0) / n : -1;
      if (e > 0 && remedCan(NM[k], cur.id) && (!top || e > top.e)) top = { e: e, t: NM[k] };
    });
    if (!top) return null;
    return { a: { type: top.t, sons: [cur.id] }, why: Math.round(top.e * 100) + " % d’erreurs à " + RT[top.t].slice(RT[top.t].indexOf(" ") + 1) + " sur le son " + q2(soundName(cur.id)) };
  }
  /* « Insérer un exercice précis » : la liste des exercices déjà insérés (3 au plus, faits dans l’ordre), puis le choix d’une activité et de son exercice précis */
  function assignEditor(r, repaint) {
    var box = mk("div", "pb-assign"), prop = propose(r), list = assignmentsOf(r.s.id), full = asgPending(r.s.id, r.remed).length >= ASG_MAX;
    var pick = prop ? JSON.parse(JSON.stringify(prop.a)) : { type: "listen", sons: [] };
    function saved(text) { if (C.queueSave) C.queueSave("pedaSave"); repaint(); var m = $("pedaMsg"); if (m && text) m.textContent = text; }
    var head = mk("div", "pb-as-head"), xb = mk("button", "secondary pb-as-x", "✕"); xb.type = "button"; xb.setAttribute("aria-label", "Fermer"); xb.onclick = function () { box.remove(); };
    head.append(mk("h4", null, "🎯 Insérer un exercice pour " + r.s.nickname), xb); box.append(head);
    /* ① Ce qui est déjà inséré : 3 emplacements, faits dans l’ordre */
    var pendN = asgPending(r.s.id, r.remed).length, pos = pendN + 1;
    box.append(mk("p", "pb-as-lbl", "Sa file d’exercices (" + pendN + " à faire sur " + ASG_MAX + ")"), mk("p", "muted pb-as-sub", "Ils passent en tête de sa mission, dans cet ordre, jusqu’à réussite."));
    var slots = mk("ol", "pb-slots"), nq = 0;
    for (var si = 0; si < ASG_MAX; si++) {
      var a0 = list[si], li = mk("li", "pb-slot");
      if (a0) {
        var st0 = asgState(a0, r.remed), rm = mk("button", "secondary pb-as-del", "Retirer"); rm.type = "button";
        li.classList.add(st0.ok ? "done" : st0.done || st0.tries ? "going" : "todo");
        if (!st0.ok) nq++;
        rm.setAttribute("aria-label", "Retirer l’exercice " + asgLabel(a0));
        rm.onclick = (function (ts) { return function () { removeAssignment(r, ts); saved(""); }; })(a0.ts);
        var tx = mk("div", "pb-slot-tx"); tx.append(mk("b", null, asgLabel(a0)), mk("small", null, asgStatusText(a0, r.remed)));
        li.append(mk("span", "pb-slot-n", st0.ok ? "✓" : String(nq)), tx, rm);
      } else { li.classList.add("free"); li.append(mk("span", "pb-slot-n", "+"), mk("div", "pb-slot-tx", "Emplacement libre")); }
      slots.append(li);
    }
    box.append(slots);
    if (full) {
      box.append(mk("p", "pb-as-full", "Les " + ASG_MAX + " emplacements sont pris : retirez un exercice ci-dessus pour en ajouter un autre."));
      return box;
    }
    box.append(mk("hr", "pb-as-hr"), mk("h5", "pb-as-h5", "➕ Ajouter un exercice"));
    var types = mk("div", "pb-tgroups"), what = mk("div", "pb-as-what"), help = mk("p", "pb-as-help");
    if (prop) {
      var tip = mk("div", "pb-as-tip"), use = mk("button", "secondary", "Utiliser ce conseil"); use.type = "button";
      var tt = mk("div", "pb-slot-tx"); tt.append(mk("b", null, "💡 Conseil : " + asgLabel(prop.a)), mk("small", null, prop.why));
      use.onclick = function () { pick = JSON.parse(JSON.stringify(prop.a)); paint(); try { what.scrollIntoView({ behavior: "smooth", block: "nearest" }); } catch (e) {} };
      tip.append(tt, use); box.append(tip);
    }
    box.append(mk("p", "pb-as-step", "① Choisissez l’activité"));
    var present = {}; list.forEach(function (x) { if (!asgState(x, r.remed).ok) present[x.type] = 1; });
    var GROUPS = [["👂 Entendre et écrire", ["phono", "listen", "write", "debut", "fin"]], ["📖 Lire et comprendre", ["read", "compr", "vocabulaire", "infer"]], ["🔍 Travailler un point précis", ["decomp", "tiles", "ductus", "graphisme"]], ["📝 Orthographe", ["homo"]]];
    var okType = rtOk;
    GROUPS.forEach(function (g) {
      var ts = g[1].filter(okType); if (!ts.length) return;
      var grp = mk("div", "pb-tgrp"); grp.append(mk("p", "pb-tgrp-t", g[0]));
      var grid = mk("div", "pb-tgrid");
      ts.forEach(function (t) {
        var b = mk("button", "pb-tile"); b.type = "button"; b.dataset.t = t;
        var sp = RT[t].indexOf(" ");
        b.append(mk("span", "pb-tile-i", RT[t].slice(0, sp)), mk("b", null, RT[t].slice(sp + 1)), mk("small", null, RT_SHORT[t]));
        if (present[t]) b.append(mk("em", "pb-tile-in", "déjà dans la file"));
        b.onclick = function () { if (pick.type === t) return; pick = fresh(t); paint(); };
        grid.append(b);
      });
      grp.append(grid); types.append(grp);
    });
    box.append(types, help, what);
    function fresh(t) {
      if (t === "vocabulaire") return { type: t, corpus: (ZooVocabulary.catalog.find(function (book) { return vocabularyStatus(r, book) === "＋ Nouveau"; }) || ZooVocabulary.catalog[0]).id };
      if (t === "tiles") return { type: t, pair: prop && prop.a.type === "tiles" ? prop.a.pair.slice() : ["b", "d"] };
      if (t === "infer") return { type: t, theme: inferThemes()[0].id };
      if (t === "homo") return { type: t, fam: "auto" };
      if (t === "graphisme") return { type: t, graph: 0 };
      if (t === "ductus") return { type: t, letters: [] };
      if (t === "debut" || t === "fin") return { type: t, lvl: xaLevels(t)[0].k };
      var kind = t === "read" ? "s" : undefined;
      return { type: t, kind: kind, sons: (pick.sons || []).filter(function (id) { return remedCan(t, id, kind); }) };
    }
    var msg = mk("p", "pb-as-msg"); msg.setAttribute("role", "status");
    function choice(label, on, fn) { var b = mk("button", "pb-chip" + (on ? " on" : ""), label); b.type = "button"; b.setAttribute("aria-pressed", String(!!on)); b.onclick = fn; return b; }
    var sum = mk("p", "pb-as-sum"), ok = mk("button", null, "✅ Ajouter en position " + pos); ok.type = "button";
    function paint() {
      Array.prototype.forEach.call(types.querySelectorAll(".pb-tile"), function (b) { var on = b.dataset.t === pick.type; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); });
      help.textContent = "L’élève va " + RT_HELP[pick.type] + ".";
      what.innerHTML = ""; msg.textContent = ""; what.append(mk("p", "pb-as-step", "② Précisez l’exercice"));
      var chips = mk("div", "pb-chips");
      if (pick.type === "vocabulaire") {
        var books = mk("select"); books.setAttribute("aria-label", "Imagier");
        ZooVocabulary.catalog.forEach(function (book) { var option = mk("option", null, vocabularyStatus(r, book) + " · " + book.title + " (" + book.words.length + " mots)"); option.value = book.id; books.append(option); });
        books.value = pick.corpus; books.onchange = function () { pick.corpus = books.value; };
        what.append(mk("p", "pb-as-lbl", "L’imagier"), books);
      } else if (pick.type === "homo") {
        what.append(mk("p", "pb-as-lbl", "La famille d’homophones"));
        chips.append(choice("Le Zoo choisit", pick.fam === "auto", function () { pick.fam = "auto"; paint(); }));
        ZooHomo.fams().forEach(function (f) { chips.append(choice(f.name, pick.fam === f.id, function () { pick.fam = f.id; paint(); })); });
        what.append(chips);
      } else if (pick.type === "infer") {
        what.append(mk("p", "pb-as-lbl", "Le thème des histoires"));
        inferThemes().forEach(function (t) { chips.append(choice(t.label, pick.theme === t.id, function () { pick.theme = t.id; paint(); })); });
        what.append(chips);
      } else if (pick.type === "debut" || pick.type === "fin") {
        what.append(mk("p", "pb-as-lbl", "Le niveau"));
        xaLevels(pick.type).forEach(function (l, i) { chips.append(choice("Niveau " + (i + 1) + " : " + l.name, pick.lvl === l.k, function () { pick.lvl = l.k; paint(); })); });
        what.append(chips);
      } else if (pick.type === "graphisme") {
        what.append(mk("p", "pb-as-lbl", "Les motifs à tracer"));
        ZooDuctus.graphLabels.forEach(function (label, i) {
          chips.append(choice(label, pick.graph === i, function () { pick.graph = i; paint(); }));
        });
        what.append(chips, mk("p", "muted", "Après l’exercice, l’élève reprend son parcours au même endroit."));
      } else if (pick.type === "ductus") {
        /* toutes les lettres qui ont un tracé, quel que soit le son en cours de l’élève : sa progression de lecture ne bouge pas */
        what.append(mk("p", "pb-as-lbl", "La ou les lettres à tracer (3 au plus)"));
        var dDone = (r.p && r.p.ductus && r.p.ductus.done) || {};
        ZooDuctus.letters().forEach(function (ch) {
          var on = (pick.letters || []).indexOf(ch) >= 0, b = choice(ch + (dDone[ch] ? " ✓" : ""), on, function () {
            var l = pick.letters || (pick.letters = []), k = l.indexOf(ch);
            if (k >= 0) l.splice(k, 1); else if (l.length >= 3) { msg.textContent = "3 lettres au plus : retirez-en une d’abord."; return; } else l.push(ch);
            paint();
          });
          b.dataset.letter = ch; if (dDone[ch]) b.title = "Déjà tracée par l’élève";
          chips.append(b);
        });
        what.append(chips, mk("p", "muted", "L’exercice passe en tête de sa mission, puis l’élève reprend son parcours à la même étape. ✓ = lettre déjà tracée."));
      } else if (pick.type === "tiles") {
        what.append(mk("p", "pb-as-lbl", "Les deux écritures confondues"));
        var pairs = [];
        Object.keys(r.conf || {}).sort(function (a, b) { return r.conf[b] - r.conf[a]; }).forEach(function (k) { var p = k.split("|"); if (p.length === 2 && p[0] && p[1] && p[0] !== "∅" && p[1] !== "∅" && p[0].length <= 4 && p[1].length <= 4 && p[0] !== p[1] && !retiredPair(p)) pairs.push(p); });
        TILE_PAIRS.forEach(function (p) { if (!retiredPair(p)) pairs.push(p); });
        var seen = {}, shown = 0;
        pairs.forEach(function (p) {
          var key = p.slice().sort().join("|"); if (seen[key] || shown >= 10) return; seen[key] = 1; shown++;
          var on = pick.pair && pick.pair.slice().sort().join("|") === key;
          chips.append(choice((on ? pick.pair : p).join(" / "), on, function () { pick.pair = on ? pick.pair : p.slice(); paint(); }));
        });
        what.append(chips);
        var sw = mk("div", "pb-as-swap"), sb = mk("button", "secondary", "⇄ Inverser"); sb.type = "button";
        sw.append(mk("span", null, "L’élève touche " + q2(pick.pair[0]) + " ; " + q2(pick.pair[1]) + " est le piège."), sb);
        sb.onclick = function () { pick.pair = [pick.pair[1], pick.pair[0]]; paint(); };
        what.append(sw);
      } else {
        if (pick.type === "read") {
          var kinds = mk("div", "pb-chips");
          Object.keys(RT_KIND).forEach(function (k) { kinds.append(choice(RT_KIND[k].charAt(0).toUpperCase() + RT_KIND[k].slice(1), pick.kind === k, function () { pick.kind = k; pick.sons = (pick.sons || []).filter(function (id) { return remedCan("read", id, k); }); paint(); })); });
          what.append(mk("p", "pb-as-lbl", "Ce qu’il lit"), kinds);
        }
        what.append(mk("p", "pb-as-lbl", "Le ou les sons (3 au plus)"));
        var order = soundsOrder(), ci = r.cur ? order.findIndex(function (x) { return x.id === r.cur.id; }) : order.length - 1;
        order.forEach(function (x, i) {
          if (!remedCan(pick.type, x.id, pick.kind)) return;
          var on = (pick.sons || []).indexOf(x.id) >= 0;
          if (i > ci + 1 && !on) return;   /* les sons déjà vus, le son en cours et le suivant */
          var b = choice(x.label || x.id, on, function () {
            var l = pick.sons || (pick.sons = []), k = l.indexOf(x.id);
            if (k >= 0) l.splice(k, 1); else if (l.length >= 3) { msg.textContent = "3 sons au plus : retirez-en un d’abord."; return; } else l.push(x.id);
            paint();
          });
          if (r.cur && x.id === r.cur.id) { b.classList.add("cur"); b.title = "Son en cours"; }
          chips.append(b);
        });
        if (!chips.children.length) what.append(mk("p", "muted", "Aucun son n’a encore cet exercice pour cet élève."));
        else what.append(chips);
      }
      var needL = pick.type === "ductus" && !(pick.letters || []).length, need = needL || (sonTypes(pick.type) && !(pick.sons || []).length);
      sum.textContent = needL ? "Choisissez au moins une lettre pour continuer." : need ? "Choisissez au moins un son pour continuer." : "Position " + pos + " : " + asgLabel(pick) + " — " + asgSoon(pos);
      sum.classList.toggle("warn", need); ok.disabled = need;
    }
    paint();
    var acts = mk("div", "pb-as-acts");
    ok.onclick = function () {
      var a = pick.type === "graphisme" ? { type: pick.type, graph: pick.graph } : pick.type === "vocabulaire" ? { type: pick.type, corpus: pick.corpus } : pick.type === "tiles" ? { type: "tiles", pair: pick.pair.slice(0, 2) }
        : pick.type === "infer" ? { type: "infer", theme: pick.theme } : pick.type === "homo" ? { type: "homo", fam: pick.fam } : pick.type === "ductus" ? { type: "ductus", letters: (pick.letters || []).slice(0, 3) } : pick.type === "debut" || pick.type === "fin" ? { type: pick.type, lvl: pick.lvl }
        : pick.type === "read" ? { type: "read", kind: pick.kind, sons: (pick.sons || []).slice(0, 3) } : { type: pick.type, sons: (pick.sons || []).slice(0, 3) };
      a.ts = Date.now();
      if (sonTypes(a.type) && !a.sons.length) { msg.textContent = "Choisissez au moins un son."; return; }
      if (a.type === "ductus" && !a.letters.length) { msg.textContent = "Choisissez au moins une lettre."; return; }
      if (!addAssignment(r, a)) { msg.textContent = ASG_MAX + " exercices au plus : retirez-en un d’abord."; return; }
      var n = asgPending(r.s.id, r.remed).length;
      saved("🎯 Exercice inséré pour " + r.s.nickname + " : " + asgLabel(a) + (n > 1 ? " (" + n + " exercices à faire, dans l’ordre)" : "") + ". Il apparaîtra en tête de sa mission à sa prochaine connexion.");
    };
    var no = mk("button", "secondary", "Annuler"); no.type = "button";
    no.onclick = function () { box.remove(); };
    acts.append(ok, no);
    box.append(sum, msg, acts);
    return box;
  }

  /* « Mes classes » › « Voir mes élèves » : ouvrir Ma classe sur cette classe */
  /* ouvre un onglet de la classe (ex. « parcours » depuis la fiche d\u2019un élève) ; l\u2019appelant affiche ensuite Ma classe */
  function openView(v, classId, kidId, lock) { pick(classId); state.view = v; state.kid = kidId || null; state.lock = lock && kidId ? kidId : null; state.focus = null; }
  /* Parcours d’UN élève, ouvert depuis sa fiche : tout reste sur lui (Français ⇄ Maths, actualisation, retour) ; l’éditeur reçoit l’élève verrouillé
     et refuse d’écrire ailleurs. Élève absent, suspendu, d’une autre classe ou d’un autre enseignant : rien d’affiché à modifier, pas de repli sur la classe. */
  function lockedPath() {
    var sid = state.lock, w = mk("div", "pb-lockpath"), st = (C.allStudents || []).find(function (s) { return s.id === sid; });
    var ok = !!(st && !st.ghosted_at && st.class_id === state.classId && C.currentUser && st.teacher_id === C.currentUser.id);
    var bar = mk("div", "pb-fbar pb-lockbar"), nav = mk("div", "pb-fnav");
    var back = mk("button", "primary pb-fback", ok ? "⬅️ Fiche de " + st.nickname : "⬅️ Classe"); back.type = "button";
    back.onclick = function () { state.view = null; state.kid = null; state.lock = null; state.focus = ok ? sid : null; draw(); window.scrollTo(0, 0); };
    nav.append(back); bar.append(nav); w.append(bar);
    if (!ok) {
      var m = mk("p", "msg err pb-lockmsg", "Cet élève n’est plus disponible ici (retiré, suspendu ou changé de classe) : son parcours ne peut pas être modifié depuis cette page."); m.setAttribute("role", "alert");
      w.append(m); return w;
    }
    w.append(mk("h3", "pb-c1h pb-lockh", "🧭 Parcours de " + st.nickname));
    var subj = [];
    if (C.pathMount) subj.push(["parcours", "📖 Français"]);
    if (window.CalcTeacher && window.CalcTeacher.mountPath) subj.push(["parcoursmath", "➕ Maths"]);
    var tabs = mk("div", "pb-views pb-locktabs"); tabs.setAttribute("role", "tablist"); tabs.setAttribute("aria-label", "Matière du parcours de " + st.nickname);
    subj.forEach(function (v) {
      var b = mk("button", "pb-view" + (state.view === v[0] ? " on" : ""), v[1]); b.type = "button"; b.setAttribute("role", "tab"); b.setAttribute("aria-selected", String(state.view === v[0])); b.dataset.subject = v[0];
      b.onclick = function () { state.view = v[0]; state.kid = sid; draw(); }; tabs.append(b);
    });
    if (subj.length > 1) w.append(tabs);
    if (!subj.some(function (v) { return v[0] === state.view; })) { w.append(mk("p", "msg pb-lockmsg", "Ce parcours n’est pas réglable pour " + st.nickname + ".")); return w; }
    /* niveau du parcours de la matière affichée, pour cet élève seulement ; l’éditeur se redessine au bon niveau */
    var lr = { s: st }, ld = state.view === "parcours" ? "lecture" : "calcul";
    w.append(levelPick(lr, ld, function (text) { state.lockMsg = text; draw(); }));
    if (state.lockMsg) { var lm = mk("p", "msg pb-lockmsg", state.lockMsg); lm.setAttribute("role", "status"); w.append(lm); state.lockMsg = null; }
    w.append(state.view === "parcours" ? C.pathMount(st.class_id, sid, true) : window.CalcTeacher.mountPath(st.class_id, sid, true));
    return w;
  }
  /* Classe sans élève (juste créée, ou vidée) : son code, son QR code et les actions utiles tout de suite.
     Tout vient de la liste des classes déjà chargée : aucune demande au serveur, rien d’enregistré. */
  function classLink(code) { return "https://zoodelecture.fr/eleve.html?code=" + encodeURIComponent(code); }
  function emptyClass(cls, menu) {
    var card = mk("section", "pb-newclass"), code = cls.access_code, mine = cls.teacher_id === C.currentUser.id;
    card.setAttribute("aria-label", "Classe sans élève");
    var paused = (C.allStudents || []).filter(function (x) { return x.class_id === cls.id && x.ghosted_at; }).length;
    card.append(mk("h3", null, paused ? "La classe « " + cls.name + " » n’a aucun élève actif" : "✅ La classe « " + cls.name + " » est prête"),
      mk("p", "muted", paused ? paused + " " + (paused > 1 ? "élèves suspendus" : "élève suspendu") + " : réactivez-" + (paused > 1 ? "les" : "le") + " avec « ⋯ Autres actions », ou ajoutez des élèves." : "Il ne manque que les élèves. Ils se connecteront avec le code de la classe, leur prénom et leur code secret."));
    var grid = mk("div", "pb-nc-grid");
    if (code) {
      var cb = mk("div", "pb-nc-box"), val = mk("strong", "pb-nc-code", code), cp = mk("button", "secondary", "📋 Copier le code"); cp.type = "button";
      cp.setAttribute("aria-label", "Copier le code de la classe");
      cp.onclick = function () {
        var done = function (ok) { cp.textContent = ok ? "✅ Code copié" : "Copie impossible : notez le code"; };
        try { navigator.clipboard.writeText(code).then(function () { done(true); }, function () { done(false); }); } catch (e) { done(false); }
      };
      cb.append(mk("span", "pb-nc-lbl", "Code de classe"), val, cp); grid.append(cb);
      var qb = mk("div", "pb-nc-box");
      try {
        var q = window.qrcode(0, "M"); q.addData(classLink(code)); q.make();
        var img = mk("img", "pb-nc-qr"); img.src = q.createDataURL(4, 8); img.width = 132; img.height = 132;
        img.alt = "QR code de connexion de la classe « " + cls.name + " »"; img.dataset.link = classLink(code);
        qb.append(mk("span", "pb-nc-lbl", "QR code de la classe"), img, mk("span", "pb-nc-hint", "À scanner avec la tablette : la connexion s’ouvre, le code est déjà rempli."));
        grid.append(qb);
      } catch (e) {}
    } else grid.append(mk("p", "muted", "Cette classe n’a pas encore de code : choisissez-en un avec « ⋯ Autres actions »."));
    card.append(grid);
    var acts = mk("div", "pb-nc-acts"), add = mk("button", "primary", "🧒 Ajouter des élèves"); add.type = "button";
    add.onclick = function () { if (C.openClassForm) C.openClassForm("ajout", cls); else C.showTab("eleves"); };
    acts.append(add);
    var more = menu && menu.querySelector(".more-btn");
    if (more) { var o = mk("button", "secondary", "⋯ Autres actions"); o.type = "button"; o.title = "Renommer la classe, changer son code, la suspendre ou la supprimer"; o.onclick = function () { more.scrollIntoView({ block: "nearest" }); more.click(); }; acts.append(o); }
    card.append(acts);
    card.append(mk("p", "pb-nc-hint", mine ? "Les fiches de connexion à imprimer (un QR code par élève) seront proposées dans « ⋯ » dès le premier élève ajouté." : "Classe d’un autre enseignant : les élèves ajoutés iront dans son compte."));
    return card;
  }
  function pick(id) { if (id && id !== state.classId) { state.classId = id; state.open = {}; state.filter = "all"; } }
  /* Mode Simple (mode-simple.js) : mêmes calculs que Ma classe, sans rien afficher. rows = [{ r (analyse), gs (parcours des lettres ou null) }] */
  function simpleRows(studs, map) {
    if (window.ZooPedaCtx) C = window.ZooPedaCtx();
    var rows = studs.map(function (st) { return analyse(st, map[st.id]); });
    classify(rows);
    return rows.map(function (r) { var g = null; if (trackOf(r.s.id) === "gs") { try { g = gsSum(r); } catch (e) { g = null; } } return { r: r, gs: g }; });
  }
  /* « −1 » sur un son déjà validé : la lecture du son est redonnée (exercice inséré), la validation reste. false = pas de place ou pas de lecture pour ce son. */
  function simpleReplay(r, son) {
    if (window.ZooPedaCtx) C = window.ZooPedaCtx();
    var kind = ["s", "m", "t"].filter(function (k) { return remedCan("read", son, k); })[0];
    if (!kind) return false;
    if (assignmentsOf(r.s.id).some(function (a) { return a && a.type === "read" && [].concat(a.sons || []).indexOf(son) >= 0 && !asgState(a, r.remed).ok; })) return true;
    return addAssignment(r, { type: "read", kind: kind, sons: [son], ts: Date.now() });
  }
  window.ZooPeda = { simpleGs: simpleGs, simpleGsPlace: simpleGsPlace, simpleRows: simpleRows, simpleReplay: simpleReplay, soundsOrder: soundsOrder, soundName: soundName, gsAxes: gsAxes, sessInfo: sessInfo, sessText: sessText, openView: openView, seenRead: seenRead, liveChip: liveChip, isLive: function (t) { return !!t && Date.now() - t < ONLINE_MS; }, giftBtn: giftBtn, svgWeb: svgWeb, webIcon: webIcon, gsSettings: gsSettings, gsCalcSettings: gsCalcSettings, ce1CalcSettings: ce1CalcSettings, trackBox: trackBox, trackBulk: trackBulk, GS_ST: GS_ST, gsAxes: gsAxes, trackOf: trackOf, compactDetails: compactDetails, studentFilter: studentFilter, recordCriterion: recordCriterion, pick: pick, asgLabel: asgLabel, asgState: asgState, assignmentsOf: assignmentsOf, asgStatusText: asgStatusText, render: render, openDetail: openDetail, scrollToStudent: scrollToStudent, tilePairs: TILE_PAIRS, analyse: analyse, classify: classify, axes: axes, drawFiche: drawFiche, drawWeb: drawWeb, refOf: refOf, schoolWeeks: schoolWeeks, expected: expected, YEAR_WEEKS: YEAR_WEEKS, state: state };
})();
