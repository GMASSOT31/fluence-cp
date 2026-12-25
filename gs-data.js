/* Parcours GS — définitions pédagogiques DÉCLARATIVES et moteur de progression (aucun accès réseau, aucun écran).
   Chargé par zoo-connecte.html (élève) et enseignants.html (suivi) ; testable sous Node (tools/test_gs.js). Syntaxe ES2018 (iPad iOS 12).
   Voir docs/parcours-gs/avancement.md : stockage progress.gs (élève) et settings.gs / settings.tracks (enseignant).

   Vocabulaire : compétence (ex. « cap » = nom des lettres en capitales) → paliers (groupe de lettres × nombre de propositions)
   → séries de questions. Un palier est validé après `series` séries réussies D'AFFILÉE (≥ `seuil` %) sans aide ;
   2 séries ratées d'affilée → mode aide (moins de propositions + démonstration) ; une série réussie avec aide fait
   revenir au niveau normal mais ne valide jamais. */
(function (root) {
  "use strict";
  /* Nom oral des lettres (texte donné à la voix de l'appareil ; écrit comme il se prononce) */
  var LETTER_SAY = { A: "a", B: "bé", C: "cé", D: "dé", E: "e", F: "èf", G: "jé", H: "ache", I: "i", J: "ji", K: "ka", L: "èl", M: "èm",
    N: "ènne", O: "o", P: "pé", Q: "ku", R: "èr", S: "èss", T: "té", U: "u", V: "vé", W: "double vé", X: "iks", Y: "i grec", Z: "zèd" };
  /* Lettres qui se confondent (forme ou nom) : jamais dans le même groupe au début, distracteurs « pertinents » à partir de 3 propositions */
  var CONFUS = { B: "DPR", D: "BPOT", P: "BDQR", Q: "PO", M: "NW", N: "MUH", U: "NV", V: "UY", W: "MV", E: "F", F: "EP", C: "GO", G: "CJ", O: "QCD",
    I: "JL", J: "IG", L: "I", T: "DI", K: "X", X: "K", Y: "V", H: "N", R: "PB", S: "Z", Z: "S", A: "" };
  /* Confusions VISUELLES propres à l'écriture affichée sur les boutons (18/12/2026) : prioritaires parmi les distracteurs dès 3 choix.
     Capitales (B/P/R, O/Q, E/F…), script (b/d, p/q, n/u, i/j/l…), cursive Marelle (e/l, n/m/u, a/o/d…). Lettres en capitales, comme le reste du moteur. */
  var VISUEL = {
    cap: { B: "PRD", P: "RBF", R: "PBK", D: "OB", O: "QCD", Q: "OG", C: "GO", G: "CO", E: "FL", F: "EP", L: "IE", I: "LJT", J: "I", T: "IY",
      M: "NW", N: "MHZ", W: "MV", V: "UYW", U: "VJ", H: "NA", A: "HV", K: "XR", X: "KY", Y: "VX", S: "Z", Z: "SN" },
    script: { B: "DPH", D: "BQA", P: "QBD", Q: "PDG", N: "UMH", U: "NV", M: "NW", H: "NB", I: "JL", J: "IG", L: "IT", T: "FL", F: "T",
      A: "OD", O: "AC", C: "EO", E: "CO", G: "QJ", V: "YW", W: "VM", Y: "VG", K: "HX", R: "N", S: "Z", Z: "S", X: "K" },
    curs: { E: "LI", L: "EB", B: "LF", F: "BL", A: "OD", O: "A", D: "A", N: "MU", M: "N", U: "NI", I: "UE", R: "S", S: "R", T: "L",
      H: "K", K: "H", P: "J", J: "PG", G: "J", Q: "G", V: "W", W: "V" }
  };
  /* Progression par défaut (choisie le 23/11/2026 d'après eduscol : partir des lettres du prénom, travailler nom/forme en aller-retour,
     séparer les lettres proches b/d/p/q, m/n, n/u, t/d ; lettres rares h k q w x y z en dernier). Modifiable par l'enseignant (settings.gs). */
  /* 24/11/2026, choisi par Gabriel (réglage « A ») : 2 puis 4 choix (le niveau « 3 choix » est sauté) → lettres 53 étapes, nombres 23 ; avant : 73 et 29 */
  var DEFAULTS = {
    lecture: {
      prenom: true,                      /* 1er groupe = lettres du prénom de l'élève (si au moins 2 lettres différentes) */
      groups: ["AIORLS", "EUMTFB", "PNCVJZ", "DGQKHYXW"],
      cap: { on: true, props: [2, 4], questions: 10, seuil: 80, series: 2 },
      capscript: { on: true, props: [2, 4], questions: 10, seuil: 80, series: 2 },
      script: { on: true, props: [2, 4], questions: 10, seuil: 80, series: 2 },
      scriptcurs: { on: true, props: [2, 4], questions: 10, seuil: 80, series: 2 },
      curs: { on: true, props: [2, 4], questions: 10, seuil: 80, series: 2 },
      ordre: { on: true, props: [3, 4, 5], questions: 6, seuil: 80, series: 2 }
    }
  };
  /* Compétences de la Lecture GS (cahier des charges 4.2 à 4.7), dans l'ordre du parcours de CHAQUE groupe de lettres (4.8) :
     capitales → capitale/script → script → script/cursive → cursive, puis l'ordre alphabétique (transversal, lettres déjà vues).
     act : « nom » = la voix dit une lettre, l'élève la touche dans l'écriture w ; « assoc » = une lettre écrite en a (ou b), la trouver en b (ou a) ;
     « ordre » = toucher les lettres dans l'ordre de l'alphabet. Écritures : cap = capitale, script = minuscule d'imprimerie (Andika), curs = cursive (Marelle). */
  var COMPS = {
    lecture: [
      { id: "cap", nom: "Les lettres capitales", court: "Capitales", act: "nom", w: "cap", mission: "les lettres capitales" },
      { id: "capscript", nom: "Capitales et minuscules", court: "Capitale ↔ script", act: "assoc", a: "cap", b: "script", mission: "les capitales et les minuscules" },
      { id: "script", nom: "Les lettres minuscules (script)", court: "Script", act: "nom", w: "script", mission: "les lettres minuscules" },
      { id: "scriptcurs", nom: "Minuscules et lettres attachées", court: "Script ↔ cursive", act: "assoc", a: "script", b: "curs", mission: "les minuscules et les lettres attachées" },
      { id: "curs", nom: "Les lettres attachées (cursive)", court: "Cursive", act: "nom", w: "curs", mission: "les lettres attachées" },
      { id: "ordre", nom: "L’ordre alphabétique", court: "Ordre alphabétique", act: "ordre", w: "cap", mission: "l’ordre des lettres" }
    ]
  };
  var COMP = {}; COMPS.lecture.forEach(function (c) { COMP[c.id] = c; });
  /* Réglage des étapes (etapes.js, 21/12/2026) : moteur générique ; ici, seulement l’ADAPTATEUR des lettres de GS (voir plus bas « etape… ») */
  var E = root.ZooEtapes || (typeof require === "function" ? require("./etapes").ZooEtapes : null);
  /* gs-carte.js (liste habituelle des activités GS) : lu au moment de l’appel, il peut être chargé après ce fichier */
  function carteK() { if (root.ZooGSCarte) return root.ZooGSCarte; try { return typeof require === "function" ? require("./gs-carte").ZooGSCarte : null; } catch (e) { return null; } }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function clampInt(v, a, b, d) { v = Math.round(Number(v)); return isFinite(v) && v >= a && v <= b ? v : d; }
  function letters(s) { var out = []; String(s || "").toUpperCase().normalize("NFD").replace(/[^A-Z]/g, "").split("").forEach(function (c) { if (out.indexOf(c) < 0) out.push(c); }); return out; }
  /* Réglages effectifs = défauts complétés par ceux de l'enseignant (settings.gs), valeurs hors limites ramenées aux défauts */
  function config(own) {
    var d = clone(DEFAULTS.lecture), o = own && own.lecture && typeof own.lecture === "object" ? own.lecture : {};
    if (typeof o.prenom === "boolean") d.prenom = o.prenom;
    if (Array.isArray(o.groups)) {
      var seen = {}, gs = o.groups.map(function (g) { return letters(g).filter(function (c) { if (seen[c]) return false; seen[c] = 1; return true; }).join(""); }).filter(function (g) { return g.length >= 2; });
      if (gs.length) d.groups = gs;
    }
    /* Identité STABLE des groupes (21/12/2026) : ids = { lettres: numéro }, jamais le rang. Sans ids enregistrés, numéro = rang (comme avant) ;
       un groupe aux lettres nouvelles reçoit un numéro jamais servi (nid) : aucune réussite n’est reportée vers d’autres lettres.
       retired = groupes retirés du parcours (lettres, numéro et réglage d’étape gardés) : leurs lettres ne reviennent pas dans le groupe de fin. */
    var rawIds = o.ids && typeof o.ids === "object" && !Array.isArray(o.ids) ? o.ids : null, ids = {}, taken = {}, nid = clampInt(o.nid, 1, 99, 1), act = d.groups.join("");
    d.retired = [];
    (Array.isArray(o.retired) ? o.retired : []).forEach(function (g) {
      g = letters(g).join("");
      if (g.length >= 2 && d.groups.indexOf(g) < 0 && d.retired.indexOf(g) < 0 && !g.split("").some(function (c) { return act.indexOf(c) >= 0 || d.retired.join("").indexOf(c) >= 0; })) d.retired.push(g);
    });
    d.groups.concat(d.retired).forEach(function (g, i) {
      var n = rawIds ? clampInt(rawIds[g], 1, 99, 0) : (i < d.groups.length ? i + 1 : 0);
      if (n && !taken[n]) { ids[g] = n; taken[n] = 1; nid = Math.max(nid, n + 1); }
    });
    d.groups.concat(d.retired).forEach(function (g) { if (!ids[g]) { while (taken[nid] && nid < 99) nid++; ids[g] = nid; taken[nid] = 1; nid = Math.min(99, nid + 1); } });
    d.ids = ids; d.nid = nid;
    COMPS.lecture.forEach(function (k) {
      var id = k.id, c = o[id] && typeof o[id] === "object" ? o[id] : {}, lo = k.act === "ordre" ? 3 : 2, hi = 8;   /* « Choix proposés » : de 2 à 8 depuis le 18/12/2026 (avant : 4) */
      if (typeof c.on === "boolean") d[id].on = c.on;
      if (Array.isArray(c.props)) { var p = c.props.map(function (n) { return clampInt(n, lo, hi, 0); }).filter(Boolean).sort(function (x, y) { return x - y; }); if (p.length) d[id].props = p.filter(function (n, i) { return p.indexOf(n) === i; }); }
      d[id].questions = clampInt(c.questions, 4, 20, d[id].questions);
      d[id].seuil = clampInt(c.seuil, 50, 100, d[id].seuil);
      d[id].series = clampInt(c.series, 1, 4, d[id].series);
    });
    if (!COMPS.lecture.some(function (k) { return d[k.id].on; })) d.cap.on = true;   /* au moins une activité */
    /* « Je révise » (gs-revise.js) : nombre de questions d’une série (4 à 12, 8 sans réglage) : settings.gs.lecture.revise = { q } */
    var rq = o.revise && typeof o.revise === "object" ? Math.round(Number(o.revise.q)) : 0;
    d.revise = { q: rq >= 4 && rq <= 12 ? rq : 8 };
    d.etapes = E ? E.plansClean(o.etapes, ETAPE) : { steps: {} };   /* plans d’étape (settings.gs.lecture.etapes) : gardés même si leur groupe n’existe plus */
    d.byGroup = {};
    d.groups.forEach(function (g) {
      var values = (o.byGroup || {})[g], out = [];
      if (Array.isArray(values)) values.forEach(function (id) { if (COMP[id] && out.indexOf(id) < 0) out.push(id); });
      if (out.length) d.byGroup[g] = out;
    });
    return d;
  }
  /* Groupes de l'élève : son prénom d'abord (lettres retirées des groupes suivants), puis les groupes du réglage ; toutes les lettres restantes à la fin */
  /* lettres réglées du groupe d’identifiant « gN » (null pour le prénom et la fin) */
  function groupKey(cfg, id) {
    var m = /^g([0-9]+)$/.exec(id || ""), n = m ? Number(m[1]) : 0, i;
    if (!n) return null;
    if (!cfg.ids) return cfg.groups[n - 1] || null;
    for (i = 0; i < cfg.groups.length; i++) if (cfg.ids[cfg.groups[i]] === n) return cfg.groups[i];
    return null;
  }
  function groupsFor(cfg, prenom) {
    var first = cfg.prenom ? letters(prenom) : [], out = [];
    if (first.length >= 2) out.push({ id: "prenom", letters: first });
    var used = first.slice();
    cfg.groups.forEach(function (g, i) { var l = letters(g).filter(function (c) { return used.indexOf(c) < 0; }); used = used.concat(l); if (l.length) out.push({ id: "g" + (cfg.ids && cfg.ids[g] || i + 1), letters: l }); });
    var gone = (cfg.retired || []).join("");   /* groupes retirés par l’enseignant : pas de retour automatique à la fin */
    var rest = Object.keys(LETTER_SAY).filter(function (c) { return used.indexOf(c) < 0 && gone.indexOf(c) < 0; });
    if (rest.length) { if (rest.length === 1 && out.length) out[out.length - 1].letters.push(rest[0]); else out.push({ id: "fin", letters: rest }); }
    return out;
  }
  /* Paliers d'une compétence : chaque groupe × chaque nombre de propositions. Les lettres des groupes déjà vus servent aussi de distracteurs. */
  function steps(comp, cfg, prenom) {
    var gs = groupsFor(cfg, prenom), c = cfg[comp], out = [], seen = [], lastO = 0;
    gs.forEach(function (g, gi) {
      seen = seen.concat(g.letters);
      if (COMP[comp].act === "ordre") {   /* un palier par groupe : 3 lettres au 1er groupe, 4 au 2e, 5 ensuite (props) ; toujours les lettres déjà vues */
        var o = Math.min(c.props[Math.min(gi, c.props.length - 1)], seen.length);
        if (o >= 3 && o !== lastO) { lastO = o; out.push({ key: g.id + "-" + o, group: gi + 1, groupId: g.id, targets: g.letters.slice(), pool: seen.slice(), n: o }); }
        return;
      }
      var lastN = 0;
      c.props.forEach(function (n) {
        /* La CLÉ garde l'ancien calcul (nombre plafonné aux lettres déjà vues) : les paliers validés des élèves restent reconnus et aucun palier
           n'apparaît ni ne disparaît. Depuis le 18/12/2026, le palier se JOUE avec le nombre de choix réglé (n) : les lettres pas encore
           étudiées complètent les distracteurs (jamais en cible). Petit groupe : un seul palier au-delà de sa taille, avec le plus petit nombre réglé. */
        var m = Math.min(n, seen.length);
        if (m === lastN) return;   /* petit groupe au début : pas deux paliers identiques */
        lastN = m;
        out.push({ key: g.id + "-" + m, group: gi + 1, groupId: g.id, targets: g.letters.slice(), pool: seen.slice(), n: Math.min(n, 26) });
      });
    });
    return out;
  }
  function shuffle(a, rnd) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  /* Une série : chaque lettre du groupe revient à peu près autant de fois, jamais deux fois de suite. aid = une proposition de moins.
     Distracteurs (18/12/2026) : la cible est toujours une lettre du groupe travaillé ; les autres propositions mêlent, dès 3 choix,
     des confusions visuelles de l'écriture affichée (VISUEL, puis CONFUS en secours), au moins une autre lettre du groupe et au moins
     une lettre pas encore étudiée (pour que la nouvelle lettre ne soit jamais « la seule inconnue »), puis des lettres au hasard,
     les moins utilisées de la série d'abord. Place de la bonne réponse tirée au hasard (jamais trois fois de suite la même place). */
  function buildSeries(step, cfg, comp, aid, rnd) {
    rnd = rnd || Math.random;
    var Q = step.q || cfg[comp].questions, nq = step.focused ? Math.min(Q, Math.max(4, step.targets.length * 2)) : Q, n = aid ? Math.max(2, step.n - 1) : step.n, targets = [], qs = [], K = COMP[comp] || COMP.cap;
    if (K.act === "ordre") return buildOrder(step, nq, aid ? Math.max(2, step.n - 1) : step.n, rnd, aid);
    var alphabet = Object.keys(LETTER_SAY), used = {}, places = [], d0 = rnd() < 0.5 ? 0 : 1;
    n = Math.min(n, alphabet.length);
    while (targets.length < nq) {
      var round = shuffle(step.targets.slice(), rnd);
      if (targets.length && round.length > 1 && round[0] === targets[targets.length - 1]) round.push(round.shift());
      targets = targets.concat(round);
    }
    targets = targets.slice(0, nq);
    function least(list) {   /* mélange, puis les lettres les moins utilisées comme distracteurs dans la série d'abord */
      return shuffle(list.slice(), rnd).sort(function (x, y) { return (used[x] || 0) - (used[y] || 0); });
    }
    targets.forEach(function (t, qi) {
      var dir = K.act === "assoc" ? (qi + d0) % 2 : null, w = K.act === "assoc" ? (dir ? K.a : K.b) : K.w;
      var others = alphabet.filter(function (c) { return c !== t; }), pick = [];
      function take(list, k) { least(list.filter(function (c) { return others.indexOf(c) >= 0 && pick.indexOf(c) < 0; })).slice(0, k).forEach(function (c) { pick.push(c); }); }
      if (n >= 3) {
        var vis = (((VISUEL[w] || {})[t]) || "").split(""), gen = (CONFUS[t] || "").split("").filter(function (c) { return vis.indexOf(c) < 0; });
        var k = Math.max(1, Math.floor((n - 1) / 2));
        take(vis, k);
        if (pick.length < k) take(gen, k - pick.length);
        var unseen = alphabet.filter(function (c) { return step.pool.indexOf(c) < 0; }), fresh = unseen.concat(step.targets);
        /* au moins une autre lettre « nouvelle » (du groupe ou pas encore étudiée), puis, s'il reste de la place, une pas encore étudiée */
        if (pick.length < n - 1 && !pick.some(function (c) { return fresh.indexOf(c) >= 0; })) take(fresh, 1);
        if (pick.length < n - 1 && !pick.some(function (c) { return unseen.indexOf(c) >= 0; })) take(unseen, 1);
      }
      take(others, n - 1 - pick.length);
      pick = pick.slice(0, n - 1);
      pick.forEach(function (c) { used[c] = (used[c] || 0) + 1; });
      var opts = shuffle(pick, rnd), pos = Math.floor(rnd() * n), L = places.length;
      if (L >= 2 && places[L - 1] === pos && places[L - 2] === pos) pos = (pos + 1 + Math.floor(rnd() * (n - 1))) % n;
      places.push(pos);
      opts.splice(pos, 0, t);
      var q = { t: t, opts: opts };
      if (dir !== null) q.dir = dir;   /* dir 0 : modèle en a, réponses en b ; 1 : l'inverse */
      qs.push(q);
    });
    return { n: n, aid: !!aid, qs: qs };
  }
  /* Ordre alphabétique : n lettres parmi celles déjà vues (au moins une du groupe en cours), présentées mélangées (jamais déjà rangées) */
  function buildOrder(step, nq, n, rnd, aid) {
    var qs = [], prev = "";
    for (var k = 0; k < nq; k++) {
      var seq, key, tries = 0;
      do {
        var t = step.targets[Math.floor(rnd() * step.targets.length)];
        seq = [t].concat(shuffle(step.pool.filter(function (c) { return c !== t; }), rnd).slice(0, n - 1)).sort();
        key = seq.join("");
      } while (key === prev && ++tries < 8);
      prev = key;
      var opts = shuffle(seq.slice(), rnd);
      if (opts.join("") === key) opts.push(opts.shift());
      qs.push({ t: key, seq: seq, opts: opts });
    }
    return { n: n, aid: !!aid, qs: qs };
  }
  /* Parcours complet de l'élève : pour chaque groupe, les paliers de chaque activité active dans l'ordre de COMPS (4.8).
     Chaque élément = { comp, step } ; le palier en cours est le premier non validé (validations rangées par activité). */
  var LECTURE_ACTS = COMPS.lecture.map(function (k) { return k.id; });
  function lectureDefaults(cfg) { return LECTURE_ACTS.filter(function (id) { return cfg[id].on; }); }
  function path(cfg, prenom, diagnostic, chosen) {
    var groups = groupsFor(cfg, prenom), lists = {}, out = [], defaults = lectureDefaults(cfg), order = Array.isArray(chosen) ? chosen : defaults;
    var templates = order.join() === defaults.join() ? (cfg.byGroup || {}) : {};
    order.concat.apply(order.slice(), Object.keys(templates).map(function (k) { return templates[k]; })).forEach(function (id) { if (COMP[id] && !lists[id]) lists[id] = steps(id, cfg, prenom); });
    var plans = Array.isArray(chosen) ? [] : etapeAll(cfg, prenom);   /* un parcours personnalisé (classe ou élève) passe avant le réglage d’étape */
    groups.forEach(function (group, i) {
      var key = groupKey(cfg, group.id);
      var planned = plans.filter(function (x) { return x.groupId === group.id; })[0];
      if (planned) { planned.items.forEach(function (x) { if (x.item.kind === "must") out.push({ comp: x.comp, step: x.step }); }); return; }   /* étape réglée : ses passages obligatoires remplacent la suite habituelle */
      var sequence = key && templates[key] || order;
      sequence.forEach(function (id) { (lists[id] || []).forEach(function (s) { if (s.group === i + 1) out.push({ comp:id, step:s }); }); });
    });
    return out.filter(function (item) { return diagStep(item.comp, item.step, diagnostic); });
  }
  /* Rôle du défi des lettres : une capitale reconnue au défi sort provisoirement des séries de CAPITALES (jamais des autres écritures).
     Renvoie faux si le palier n’a plus rien à faire travailler. */
  function diagStep(comp, step, diagnostic) {
    if (!diagnostic || !diagnostic.done || comp !== "cap") return true;
    var targets = step.targets.filter(function (L) { return !diagnostic.answers[L]; });
    if (targets.length !== step.targets.length) { step.focused = true; step.targets = targets; }
    return targets.length > 0;
  }
  /* ===================== RÉGLAGE DES ÉTAPES : adaptateur des lettres de GS (moteur : etapes.js) =====================
     Une étape = un groupe de lettres ; clé stable = « prenom », « fin » ou les lettres du groupe telles que réglées (« AIORLS »), jamais son rang.
     Contenu d’un élément : c = { n: choix proposés (longueur pour l’ordre), plus: lettres AJOUTÉES COMME CIBLES aux lettres de l’étape }
       plus.m = « upto » (compléter jusqu’à plus.n cibles : utile pour un prénom court), « add » (plus.n lettres de plus), « list » (plus.l, lettres précises).
     Les lettres ajoutées sont les suivantes de la progression (groupes d’après, puis d’avant) : toujours les mêmes pour un même élève.
     L’écriture jouée est celle de l’activité (cap, script, curs…) : elle fait partie de l’empreinte, comme les choix et les cibles. */
  /* Banque de français utilisable dans une étape réglée (21/12/2026, demandé par Gabriel) : les activités déjà lancées en GS par le « + » du
     parcours (gs-carte.js), sans les maths. Dans un plan d’étape, un élément de la banque n’est PAS un palier de lettres : il devient une insertion
     de cette étape seulement (etapeInserts), jouée par le vrai moteur de l’activité, avec sa progression et sa réussite à elle.
     « need » = nombre d’exercices à ce passage (1 à 4) ; questions, seuil et choix sont ceux du moteur de l’activité. */
  var BANK = ["syll", "phonogs", "trouve", "trois", "debut", "fin", "phono", "infer", "ductus", "read", "write", "listen", "compr", "decomp", "vocab", "tuiles", "lettres"];
  /* Activités de la banque dont UNE série se règle dans une étape (23/12/2026, demandé par Gabriel) : un mot (ou une image) = une question.
     n, err = règles du jeu sans réglage (inchangées) ; lo, hi = bornes du réglage ; what = ce que l’élève reçoit. Élément : c.words, c.good. */
  var SERIE = {
    syll: { n: 8, err: 1, lo: 4, hi: 12, what: "mots à écouter", one: "mot à écouter" },
    phonogs: { n: 8, err: 1, lo: 4, hi: 8, what: "images à écouter", one: "image à écouter" },
    trouve: { n: 6, err: 1, lo: 4, hi: 8, what: "mots à écouter", one: "mot à écouter" },
    /* « Je révise » : une question = une lettre ou un son déjà travaillé ; sans réglage de la ligne, le nombre de questions réglé pour l’activité (8) */
    lettres: { n: 8, err: 2, lo: 4, hi: 12, what: "lettres ou sons à retrouver", one: "lettre ou son à retrouver" }
  };
  var ETAPE = {
    bank: {},
    acts: {},
    def: function (act, kind) { return BANK.indexOf(act) >= 0 ? { q: 4, need: 1, seuil: 80 } : kind === "rev" ? { q: 6, need: 1, seuil: 80 } : { q: 8, need: 2, seuil: 80 }; },
    content: function (act, c) {
      c = c && typeof c === "object" ? c : {};
      if (BANK.indexOf(act) >= 0) {
        var bo = act === "trouve" ? { from: clampInt(c.from, 0, 23, 0) } : {}, S = SERIE[act];   /* « Je trouve le son » : étape de « J’entends un son dans un mot » à valider avant (0 = tout de suite) */
        /* longueur de la série et bonnes réponses exigées : gardées seulement si l’enseignant les a réglées (sinon les règles du jeu, inchangées) */
        if (S && c.words != null) {
          var bw = Math.round(Number(c.words)), bg = Math.round(Number(c.good));
          bo.words = Math.max(S.lo, Math.min(S.hi, bw >= 1 ? bw : S.n));
          bo.good = Math.min(bo.words, bg >= 1 ? bg : Math.max(1, bo.words - S.err));
        }
        return bo;
      }
      var ord = COMP[act].act === "ordre", o = { n: clampInt(c.n, ord ? 3 : 2, ord ? 6 : 8, ord ? 3 : 2) }, p = c.plus && typeof c.plus === "object" ? c.plus : null;
      if (ord || !p) return o;
      if (p.m === "upto") o.plus = { m: "upto", n: clampInt(p.n, 2, 12, 6) };
      else if (p.m === "add") o.plus = { m: "add", n: clampInt(p.n, 1, 8, 3) };
      else if (p.m === "list") { var l = letters(p.l).slice(0, 12).join(""); if (l) o.plus = { m: "list", l: l }; }
      return o;
    },
    sig: function (act, c) { return BANK.indexOf(act) >= 0 ? act : act + ":" + c.n + ":" + (c.plus ? c.plus.m + (c.plus.n || "") + (c.plus.l || "") : ""); }
  };
  COMPS.lecture.forEach(function (k) { ETAPE.acts[k.id] = true; });
  BANK.forEach(function (a) { ETAPE.acts[a] = true; ETAPE.bank[a] = true; });
  /* activités de la banque posées dans les étapes réglées → insertions au format de gs-carte.js, pour cette étape seulement (rep 0) :
     placées après l’activité de lettres qui les précède dans la liste de l’étape (« » = au départ) ; identité = celle de l’élément du plan.
     Une activité désactivée (off) ou « seulement en révision » (rev) n’est pas insérée : la révision est proposée par le Zoo après l’étape (gs-lecture.js). */
  function etapeInserts(cfg, prenom) {
    var out = [], steps = cfg && cfg.etapes && cfg.etapes.steps;
    if (!E || !steps || !Object.keys(steps).length) return out;
    groupsFor(cfg, prenom).forEach(function (g) {
      var plan = steps[etapeKey(cfg, g)], after = "";
      if (!plan) return;
      plan.items.forEach(function (it) {
        if (it.kind !== "must" || it.off) return;
        if (!ETAPE.bank[it.act]) { after = it.act; return; }
        var o = { id: it.id, act: it.act, at: g.id, after: after, rep: 0 };
        if (it.act === "ductus") o.mode = "etape"; else if (it.need > 1) o.n = it.need;
        if (it.act === "trouve") o.from = (it.c && it.c.from) || 0;
        if (SERIE[it.act] && it.c && it.c.words) { o.words = it.c.words; o.good = it.c.good; }
        out.push(o);
      });
    });
    return out;
  }
  /* Liste réellement jouée par un élève SANS parcours personnalisé (22/12/2026) : base = la liste habituelle (gs-carte.js › DEFAULT). Une étape réglée
     a sa propre liste : les activités habituelles répétées n’y sont plus ajoutées (not = étapes réglées), celles de son plan les remplacent. */
  function etapeList(cfg, prenom, base) {
    var steps = cfg && cfg.etapes && cfg.etapes.steps, planned = [];
    if (!E || !steps || !Object.keys(steps).length) return base || [];
    groupsFor(cfg, prenom).forEach(function (g) { if (steps[etapeKey(cfg, g)]) planned.push(g.id); });
    if (!planned.length) return base || [];
    return (base || []).map(function (x) { var o = clone(x); if (o.rep) o.not = planned.slice(); return o; }).filter(function (x) { return x.rep || planned.indexOf(x.at) < 0; }).concat(etapeInserts(cfg, prenom));
  }
  function etapeKey(cfg, group) { return /^g[0-9]+$/.test(group.id) ? groupKey(cfg, group.id) : group.id; }
  /* lettres cibles d’un élément : celles de l’étape (base) + les lettres ajoutées (extra) */
  function etapeTargets(groups, gi, c) {
    var base = groups[gi].letters.slice(), cand = [], extra = [], p = c && c.plus, i;
    for (i = gi + 1; i < groups.length; i++) cand = cand.concat(groups[i].letters);
    for (i = 0; i < gi; i++) cand = cand.concat(groups[i].letters);
    cand = cand.filter(function (L) { return base.indexOf(L) < 0; });
    if (p && p.m === "upto") extra = cand.slice(0, Math.max(0, p.n - base.length));
    else if (p && p.m === "add") extra = cand.slice(0, p.n);
    else if (p && p.m === "list") extra = letters(p.l).filter(function (L) { return base.indexOf(L) < 0; });
    return { base: base, extra: extra, targets: base.concat(extra) };
  }
  /* Étapes réglées de l’élève : [{ key, groupId, group, plan, items: [{ item, comp, step }] }] (obligatoires et révisions, dans l’ordre du plan).
     step est un palier jouable par buildSeries : sa clé de validation vient de l’identité de l’élément et de son empreinte (E.keyOf). */
  function etapeAll(cfg, prenom) {
    var out = [], steps = cfg && cfg.etapes && cfg.etapes.steps, groups, seen = [];
    if (!E || !steps || !Object.keys(steps).length) return out;
    groups = groupsFor(cfg, prenom);
    groups.forEach(function (g, gi) {
      seen = seen.concat(g.letters);
      var key = etapeKey(cfg, g), plan = steps[key]; if (!plan) return;
      var o = { key: key, groupId: g.id, group: gi + 1, plan: plan, letters: g.letters.slice(), items: [] };
      plan.items.forEach(function (it) {
        if (it.off) return;   /* activité désactivée par l’enseignant : gardée dans le plan, jamais proposée */
        if (ETAPE.bank[it.act]) return;   /* activité de la banque : jouée comme insertion de l’étape (etapeInserts), pas comme palier de lettres */
        var T = etapeTargets(groups, gi, it.c), pool = seen.slice(), ord = COMP[it.act].act === "ordre";
        T.targets.forEach(function (L) { if (pool.indexOf(L) < 0) pool.push(L); });
        if (ord && pool.length < 3) return;   /* pas assez de lettres vues pour les ranger : l’élément n’existe pas pour cet élève */
        o.items.push({ item: it, comp: it.act, step: { key: E.keyOf(it, ETAPE), group: gi + 1, groupId: g.id, targets: T.targets, pool: pool, n: ord ? Math.min(it.c.n, pool.length) : it.c.n,
          q: it.q, need: it.need, seuil: it.seuil, extra: T.extra.length, plan: { step: key, id: it.id, sig: E.sigOf(it, ETAPE), kind: it.kind, q: it.q,
            /* clé du même palier dans le parcours habituel (même activité, mêmes lettres, même nombre de choix) : sert une seule fois, à la réception du réglage */
            old: it.kind === "must" && !T.extra.length ? g.id + "-" + Math.min(it.c.n, seen.length) : "" } } });
      });
      out.push(o);
    });
    return out;
  }
  /* Sortie d’étape gardée (progress.gs.etapes) : une étape sortie ne garde dans le parcours que ses passages réellement validés ;
     ce qui n’est pas validé n’est plus imposé (et n’est jamais compté comme acquis). */
  function etapesView(items, et, lec) {
    if (!et || !et.steps) return items;
    return items.filter(function (x) {
      var p = x.step.plan, s = p && et.steps[p.step];
      return !(s && s.out) || !!(lec && lec[x.comp] && lec[x.comp].val[x.step.key]);
    });
  }
  /* réglage recommandé d’une étape (sans identifiants : l’éditeur les crée) : « Trouve la lettre » en capitales à deux choix, puis d’autres lettres
     comme vraies cibles ; les lettres de l’étape reviennent en script puis en cursive aux séances suivantes, sans bloquer la sortie. */
  function etapeReco(key) {
    return { items: [
      { act: "cap", kind: "must", every: 1, q: 8, need: 2, seuil: 80, c: { n: 2 } },
      { act: "cap", kind: "must", every: 1, q: 8, need: 2, seuil: 80, c: key === "prenom" ? { n: 3, plus: { m: "add", n: 3 } } : { n: 4 } },
      { act: "script", kind: "rev", every: 2, q: 6, need: 1, seuil: 80, after: 1, c: { n: 2 } },
      { act: "curs", kind: "rev", every: 2, q: 6, need: 1, seuil: 80, after: 2, c: { n: 2 } }
    ] };
  }
  /* Parcours HABITUEL d’une étape, écrit comme un plan (sans identifiants) : ce que l’étape fait tant qu’elle n’a pas de réglage à elle.
     Sert à afficher l’étape et à ouvrir l’éditeur sur l’existant ; rien n’est enregistré tant que l’enseignant n’enregistre pas. */
  function etapeLegacy(cfg, key, prenom) {
    var groups = groupsFor(cfg, prenom || "Léa"), g = groups.filter(function (x) { return etapeKey(cfg, x) === key; })[0], items = [];
    if (!g) return { items: items };
    var order = (cfg.byGroup || {})[key] || lectureDefaults(cfg), KC = carteK(), def = KC && KC.DEFAULT ? KC.listClean(KC.DEFAULT).filter(function (x) { return !!ETAPE.bank[x.act]; }) : [];
    function bank(x) { var d = ETAPE.def(x.act, "must"); return { act: x.act, kind: "must", every: 1, q: d.q, need: x.n || 1, seuil: d.seuil, c: ETAPE.content(x.act, { from: x.from }) }; }
    /* les activités habituelles du parcours GS (au départ de chaque étape, puis à la fin) font partie de la vraie liste de l’étape */
    def.forEach(function (x) { if (!x.after) items.push(bank(x)); });
    order.forEach(function (id) {
      steps(id, cfg, prenom || "Léa").forEach(function (st) {
        if (st.groupId === g.id) items.push({ act: id, kind: "must", every: 1, q: cfg[id].questions, need: cfg[id].series, seuil: cfg[id].seuil, c: { n: st.n } });
      });
    });
    def.forEach(function (x) { if (x.after) items.push(bank(x)); });
    return { items: items };
  }
  /* ---------- Groupes de lettres : ordre, retrait, remise, composition (Catalogue, 21/12/2026) ----------
     Chaque fonction part des réglages effectifs (config) et renvoie { cfg } à enregistrer tel quel dans settings.gs.lecture, ou { err }.
     Déplacer, retirer ou remettre ne change ni les lettres, ni le numéro, ni le réglage d’étape : aucune réussite ne change de groupe.
     Changer les lettres crée un groupe NOUVEAU (numéro jamais servi) : rien n’est reporté vers des lettres différentes. */
  function groupName(cfg, key) { var i = cfg.groups.indexOf(key); return i >= 0 ? "Groupe " + (i + 1) : "une étape retirée"; }
  function groupMove(cfg, key, dir) {
    var c = clone(cfg), i = c.groups.indexOf(key), j = i + dir;
    if (i < 0 || j < 0 || j >= c.groups.length) return { err: "Déplacement impossible." };
    c.groups[i] = c.groups[j]; c.groups[j] = key;
    return { cfg: c };
  }
  function groupRetire(cfg, key) {
    var c = clone(cfg), i = c.groups.indexOf(key);
    if (i < 0) return { err: "Groupe introuvable." };
    if (c.groups.length < 2) return { err: "Gardez au moins un groupe de lettres dans le parcours." };
    c.groups.splice(i, 1); c.retired = (c.retired || []).concat([key]);
    return { cfg: c };
  }
  function groupRestore(cfg, key) {
    var c = clone(cfg), i = (c.retired || []).indexOf(key);
    if (i < 0) return { err: "Étape introuvable." };
    c.retired.splice(i, 1); c.groups.push(key);
    return { cfg: c };
  }
  /* Saisie des lettres d’un groupe (key = lettres actuelles) ou d’un nouveau groupe (key = null). Mêmes règles que l’ancien écran : lettres sans
     accent, sans doublon, au moins 2. Une lettre déjà prise par un autre groupe (ou une étape retirée) est refusée, avec le nom du groupe.
     Renvoie { cfg, key, same, plan } : plan = vrai si l’étape avait un réglage (recopié avec de nouveaux identifiants : tout est à refaire). */
  function groupLetters(cfg, key, text) {
    var l = letters(text), c = clone(cfg), i = key ? c.groups.indexOf(key) : -1, taken = [], nk = l.join(""), had = false;
    if (key && i < 0) return { err: "Groupe introuvable." };
    if (l.length < 2) return { err: "Un groupe compte au moins 2 lettres." };
    if (key && l.length === key.length && l.every(function (x) { return key.indexOf(x) >= 0; })) return { cfg: c, key: key, same: true };
    c.groups.concat(c.retired || []).forEach(function (g) {
      if (g === key) return;
      var hit = l.filter(function (x) { return g.indexOf(x) >= 0; });
      if (hit.length) taken.push(hit.join(" ") + (hit.length > 1 ? " sont déjà dans " : " est déjà dans ") + (c.groups.indexOf(g) >= 0 ? "le " + groupName(c, g) : "une étape retirée") + " (" + g.split("").join(" ") + ")");
    });
    if (taken.length) return { err: taken.join(" ; ") + ". Retirez d’abord " + (taken.length > 1 || taken[0].indexOf(" sont ") > 0 ? "ces lettres" : "cette lettre") + " de l’autre groupe." };
    if (c.groups.length >= 12 && !key) return { err: "Douze groupes au plus." };
    if (key) {
      c.groups[i] = nk; delete c.ids[key];
      if (c.byGroup && c.byGroup[key]) { c.byGroup[nk] = c.byGroup[key]; delete c.byGroup[key]; }
      var old = c.etapes && c.etapes.steps[key];
      if (old && E && !c.etapes.steps[nk]) {   /* réglage recopié pour les nouvelles lettres, identifiants neufs : les réussites restent avec les anciennes lettres */
        had = true;
        var copy = clone(old);
        copy.items.forEach(function (it) { c.etapes.steps.zz = { items: copy.items }; it.id = E.newId(c.etapes); });
        delete c.etapes.steps.zz; c.etapes.steps[nk] = copy;
      } else if (old) had = true;
    } else c.groups.push(nk);
    return { cfg: config({ lecture: c }), key: nk, plan: had };
  }
  /* texte court d’un élément pour l’enseignant */
  function etapeLabel(it) {
    if (ETAPE.bank[it.act]) { var KI = carteK() && carteK().INFO[it.act]; return KI ? KI.icon + " " + KI.name : it.act; }
    var K = COMP[it.act], c = it.c || {}, p = c.plus;
    var plus = !p ? "" : p.m === "upto" ? ", complétées jusqu’à " + p.n + " lettres" : p.m === "add" ? " + " + p.n + " autre" + (p.n > 1 ? "s" : "") + " lettre" + (p.n > 1 ? "s" : "") : " + " + p.l.split("").join(" ");
    return K.court + " · " + (K.act === "ordre" ? c.n + " lettres à ranger" : c.n + " choix · lettres de l’étape" + plus);
  }
  /* Comme la boucle CP, une activité rallumée ne rouvre pas les groupes déjà passés. */
  function lecturePlanClean(raw) {
    var order = [], from = {}, i;
    if (!raw || typeof raw !== "object" || !Array.isArray(raw.steps)) return null;
    raw.steps.forEach(function (id) { if (LECTURE_ACTS.indexOf(id) >= 0 && order.indexOf(id) < 0) order.push(id); });
    if (!order.length) return null;
    for (i = 0; i < order.length; i++) {
      var key = raw.from && raw.from[order[i]];
      if (key === "*" || key === "prenom" || key === "fin" || /^g[1-9][0-9]?$/.test(key || "")) from[order[i]] = key;
    }
    return { steps: order, from: from };
  }
  function lecturePlanItems(items, from) {
    if (!from) return items;
    /* rang = place réelle du groupe dans le parcours de l’élève (step.group), jamais son numéro : un groupe déplacé garde ses règles */
    var place = {};
    items.forEach(function (x) { if (!(x.step.groupId in place)) place[x.step.groupId] = x.step.group; });
    function old(id) { return id === "prenom" ? 0 : id === "fin" ? 10000 : (Number(String(id).slice(1)) || 0); }
    return items.filter(function (x) {
      var f = from[x.comp];
      if (f === "*") return false;
      if (!f) return true;
      return f in place ? x.step.group >= place[f] : old(x.step.groupId) >= old(f);
    });
  }
  function lecturePlan(cfg, prenom, diagnostic, st, old, selected) {
    var order = selected || lectureDefaults(cfg), prev = old ? old.steps : lectureDefaults(cfg);
    if (JSON.stringify(prev) === JSON.stringify(order)) return old;
    var items = lecturePlanItems(path(cfg, prenom, diagnostic, prev), old && old.from), i = pathCurrent(st, items), from = {};
    var first = i < 0 ? (items.length ? "*" : null) : items[i].step.groupId;
    order.forEach(function (id) { if (prev.indexOf(id) < 0 && first) from[id] = first; else if (old && old.from[id]) from[id] = old.from[id]; });
    return { steps: order.slice(), from: from };
  }
  function diagnosticState(raw) {
    raw = raw && typeof raw === "object" ? raw : {};
    var answers = {};
    Object.keys(LETTER_SAY).forEach(function (letter) {
      var n = raw.answers && raw.answers[letter];
      if (n === 0 || n === 1 || n === 2) answers[letter] = n;
    });
    var done = raw.done === true && Object.keys(answers).length === Object.keys(LETTER_SAY).length;
    var earned = Math.floor(Object.keys(answers).filter(function (letter) { return answers[letter] > 0; }).length / 5);
    var claimed = Number.isInteger(raw.chests) ? Math.max(0, Math.min(5, raw.chests)) : (done ? earned : 0);
    return {answers:answers, done:done, check:done && raw.check === true, chests:claimed};
  }
  function diagnosticQuestion(letter) {
    var alphabet = Object.keys(LETTER_SAY);
    return buildSeries({n:4, targets:[letter], pool:alphabet}, {cap:{questions:1}}, "cap", false).qs[0];
  }
  function lecState(lec) { lec = lec && typeof lec === "object" ? lec : {}; var o = {}; COMPS.lecture.forEach(function (k) { o[k.id] = compState(lec[k.id]); }); return o; }
  function pathCurrent(st, items) { for (var i = 0; i < items.length; i++) if (!(st[items[i].comp] && st[items[i].comp].val[items[i].step.key])) return i; return -1; }
  /* Avancement global (enseignant) : étapes validées sur tout le parcours, étape en cours, statut */
  function pathSummary(st, items, series) {
    var done = items.filter(function (x) { return st[x.comp] && st[x.comp].val[x.step.key]; }).length, i = pathCurrent(st, items), last = (series || []).slice(-3), cur = i >= 0 ? items[i] : null;
    var status = done === 0 && !(series || []).length ? "nouveau" : (!cur ? "maitrise" : ((st[cur.comp] && st[cur.comp].aid) || (last.length >= 2 && last.every(function (x) { return !x.ok; }))) ? "difficulte" : "en_cours");
    return { done: done, total: items.length, pct: items.length ? Math.round(done * 100 / items.length) : 0, current: i, item: cur, status: status };
  }
  /* État d'une compétence dans progress.gs.lecture[comp] = { i, ok, ko, aid, val:{clé:ts} } */
  function compState(p) {
    p = p && typeof p === "object" ? p : {};
    var val = {};
    if (p.val && typeof p.val === "object") Object.keys(p.val).forEach(function (k) { if (typeof p.val[k] === "number") val[k] = p.val[k]; });
    return { i: clampInt(p.i, 0, 999, 0), ok: clampInt(p.ok, 0, 9, 0), ko: clampInt(p.ko, 0, 99, 0), aid: !!p.aid, val: val };
  }
  /* Palier en cours = le premier non validé (la liste des paliers peut changer si l'enseignant change les groupes : on se repère aux clés validées) */
  function current(st, list) { for (var i = 0; i < list.length; i++) if (!st.val[list[i].key]) return i; return -1; }
  /* Fin de série : applique la règle de validation et renvoie ce qui s'est passé */
  function record(st, list, cfg, comp, good, total, aid, now) {
    var c = cfg[comp], ok = total > 0 && good * 100 >= c.seuil * total, i = current(st, list), res = { ok: ok, validated: false, aidOn: false, aidOff: false, step: i };
    if (i < 0) return res;   /* tout est validé : série d'entraînement libre */
    if (st.i !== i) { st.i = i; st.ok = 0; st.ko = 0; st.aid = false; }
    if (aid) {
      if (ok) { st.aid = false; st.ko = 0; res.aidOff = true; }
      return res;   /* une série aidée ne valide jamais */
    }
    if (ok) {
      st.ko = 0; st.ok++;
      if (st.ok >= c.series) { st.val[list[i].key] = now; st.ok = 0; st.i = current(st, list); res.validated = true; }
    } else {
      st.ok = 0; st.ko++;
      if (st.ko >= 2) { st.aid = true; res.aidOn = true; }
    }
    return res;
  }
  /* Avancement pour l'enseignant : paliers validés / total (jamais 100 % pour une seule série), statut */
  function summary(st, list, series) {
    var done = list.filter(function (s) { return st.val[s.key]; }).length, i = current(st, list), last = (series || []).slice(-3);
    var status = done === 0 && !(series || []).length ? "nouveau" : (i < 0 ? "maitrise" : (st.aid || (last.length >= 2 && last.every(function (x) { return !x.ok; })) ? "difficulte" : "en_cours"));
    return { done: done, total: list.length, pct: list.length ? Math.round(done * 100 / list.length) : 0, current: i, status: status };
  }
  function stepLabel(s, comp) {
    var g = s.groupId === "prenom" ? "Lettres du prénom" : s.groupId === "fin" ? "Dernières lettres" : "Groupe " + s.group;
    if (s.plan && s.extra && comp && COMP[comp] && COMP[comp].act !== "ordre") return COMP[comp].court + " · " + g + " + " + s.extra + (s.extra > 1 ? " autres lettres" : " autre lettre") + " · " + s.n + " choix";
    if (comp && COMP[comp] && COMP[comp].act === "ordre") return COMP[comp].court + " · " + s.n + " lettres";
    return (comp && COMP[comp] ? COMP[comp].court + " · " : "") + g + " · " + s.n + " choix";
  }
  /* Toile d'araignée GS (cahier 10.2–10.3) : un axe par activité PROPOSÉE (les activités désactivées n'apparaissent pas, T12), dans l'ordre du cahier.
     v = étapes validées ÷ étapes attendues à cette date (frac = semaines d'école écoulées / 36 ; au moins 1 attendue) × 100 ; une série seule ne valide jamais une étape.
     status : nouveau (rien fait), en_cours, maitrise (toutes validées), difficulte (aide activée sur l'étape en cours de l'activité). */
  var WEB = [["cap", "Capitales"], ["ordre", "Alphabet"], ["capscript", "Capitales/script"], ["script", "Script"], ["scriptcurs", "Script/cursive"], ["curs", "Cursive"]];
  function radar(cfg, prenom, st, series, frac, diagnostic, chosen, from) {
    var items = lecturePlanItems(path(cfg, prenom, diagnostic, chosen), from), f = Math.max(0, Math.min(1, Number(frac) || 0)), ser = Array.isArray(series) ? series : [];
    return WEB.filter(function (w) { return (chosen || lectureDefaults(cfg)).indexOf(w[0]) >= 0; }).map(function (w) {
      var id = w[0], its = items.filter(function (x) { return x.comp === id; }), s = st[id] || compState(null);
      var done = its.filter(function (x) { return s.val[x.step.key]; }).length, total = its.length, exp = total ? Math.max(1, Math.min(total, Math.round(total * f))) : 0;
      var tried = ser.some(function (x) { return x && (x.c || "cap") === id; });
      var status = total && done >= total ? "maitrise" : s.aid ? "difficulte" : done || tried ? "en_cours" : "nouveau";
      return { k: id, name: w[1], nom: COMP[id].nom, done: done, total: total, exp: exp, v: exp ? Math.round(done * 100 / exp) : null, status: status };
    });
  }
  /* Une lettre dans une écriture (capitale, script, cursive) : le texte à afficher ; la police est donnée par la classe CSS w-<écriture> */
  function glyph(L, w) { return w === "cap" ? L : L.toLowerCase(); }
  /* ===================== GS CALCUL (cahier 5.1 à 5.6, étape E) =====================
     Même règle que les lettres : palier validé après `series` séries réussies D'AFFILÉE (≥ seuil %) sans aide ; 2 séries ratées d'affilée → aide ;
     une série aidée réussie fait revenir au niveau normal sans valider. Différence : l'état est rangé PAR PALIER et tenu par le SERVEUR
     (lab_student_submit_round, activité « gs », niveau = clé du palier « chiffres-r1-2 » ; migration 20261209), dans lab_calc_progress.progress :
     gs = { clé: {r, q, c, h, n, ok, ko, aid, val, last} } · gsh = 60 dernières séries · gsw = roues gagnées (une par série réussie) · gsr = date de la comptine.
     `calcRecord` reproduit exactement la règle du serveur (affichage immédiat, tests). Paliers numériques obligatoires : 1–3, 1–5, 0–9 (zéro au 3e). */
  var RANGES = [[1, 3], [1, 5], [0, 9]];
  DEFAULTS.calcul = {
    chiffres: { on: true, props: [2, 4], questions: 10, seuil: 80, series: 2 },
    ordre: { on: true, props: [3], questions: 6, seuil: 80, series: 2 },
    denombre: { on: true, props: [2, 4], questions: 10, seuil: 80, series: 2 },
    compare: { on: true, autant: true, questions: 8, seuil: 80, series: 2 },
    collec: { on: true, questions: 6, seuil: 80, series: 2 },
    /* « Je reconnais un nombre sur les doigts » (25/12/2026) : flash = étapes « coup d’œil » (les mains se cachent, « Revoir » sans pénalité).
       seuil et series NE SONT PAS lus ici : le serveur range ces étapes avec « Compter une collection » (clés « denombre-dg… »), sa règle s’applique (calcConfig). */
    doigts: { on: true, flash: true, questions: 10, seuil: 80, series: 2 }
  };
  /* act : « num » = la voix dit un nombre, toucher le chiffre ; « ordre » = toucher les nombres du plus petit au plus grand ; « compte » = combien d'animaux ?
     « compare » = où y en a-t-il le plus / le moins / autant ; « collec » = mettre n animaux dans l'enclos puis valider.
     « doigts » = des mains montrent un nombre : le reconnaître (chiffre), retrouver les mains d'un nombre dit, ou la collection qui en a autant.
     wire : nom sous lequel le serveur range les étapes (aucune migration : lab__gs_round ne connaît que les cinq premières activités) ;
     late : activité arrivée après coup, jamais de rattrapage derrière l'élève (calcSkips). */
  COMPS.calcul = [
    { id: "chiffres", nom: "Reconnaître les chiffres", court: "Chiffres", act: "num", mission: "les chiffres" },
    { id: "ordre", nom: "L’ordre des nombres", court: "Ordre numérique", act: "ordre", mission: "l’ordre des nombres" },
    { id: "denombre", nom: "Compter une collection", court: "Dénombrement", act: "compte", mission: "compter les animaux" },
    { id: "doigts", nom: "Reconnaître un nombre sur les doigts", court: "Doigts", act: "doigts", mission: "les nombres sur les doigts", wire: "denombre", late: true },
    { id: "compare", nom: "Comparer deux collections", court: "Comparaison", act: "compare", mission: "comparer les collections" },
    { id: "collec", nom: "Construire une collection", court: "Construction", act: "collec", mission: "remplir l’enclos" }
  ];
  var CCOMP = {}; COMPS.calcul.forEach(function (c) { CCOMP[c.id] = c; });
  var NUM_SAY = ["zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize", "dix-sept", "dix-huit", "dix-neuf", "vingt"];
  var CONFUS_NUM = { 6: [9], 9: [6], 1: [7], 7: [1], 2: [5], 5: [2], 3: [8], 8: [3, 0], 0: [8] };
  var CALC_ANIMALS = ["🐥", "🐸", "🐢", "🐞", "🐟", "🐰", "🦊", "🐼", "🐷", "🐮"];
  /* doigts : 1 à 3, 1 à 5, puis 1 à 10 (une main pleine et le reste) ; le zéro ne se montre pas sur les doigts */
  var DG_RANGES = [[1, 3], [1, 5], [1, 10]], DG_FLASH = [0, 2500, 3500];
  /* activité d'une étape d'après sa clé : « denombre-dg2f » est une étape des doigts rangée par le serveur avec le dénombrement */
  function calcKeyComp(key) { var k = String(key || ""); return /^denombre-dg[0-9]/.test(k) ? "doigts" : k.split("-")[0]; }
  function calcConfig(own) {
    var d = clone(DEFAULTS.calcul), o = own && own.calcul && typeof own.calcul === "object" ? own.calcul : {};
    COMPS.calcul.forEach(function (k) {
      var id = k.id, c = o[id] && typeof o[id] === "object" ? o[id] : {}, lo = k.act === "ordre" ? 3 : 2, hi = k.act === "ordre" ? 6 : 4;
      if (typeof c.on === "boolean") d[id].on = c.on;
      if (d[id].props && Array.isArray(c.props)) { var p = c.props.map(function (n) { return clampInt(n, lo, hi, 0); }).filter(Boolean).sort(function (x, y) { return x - y; }); if (p.length) d[id].props = p.filter(function (n, i) { return p.indexOf(n) === i; }); }
      if (id === "compare" && typeof c.autant === "boolean") d[id].autant = c.autant;
      d[id].questions = clampInt(c.questions, 4, 20, d[id].questions);
      d[id].seuil = clampInt(c.seuil, 50, 100, d[id].seuil);   /* mêmes bornes que le serveur */
      d[id].series = clampInt(c.series, 1, 4, d[id].series);
      if (id === "doigts" && typeof c.flash === "boolean") d[id].flash = c.flash;
    });
    /* une activité rangée par le serveur sous un autre nom suit sa règle de réussite (seuil, séries d'affilée) : la tablette affiche ce que le serveur décide */
    COMPS.calcul.forEach(function (k) { if (k.wire) { d[k.id].seuil = d[k.wire].seuil; d[k.id].series = d[k.wire].series; } });
    if (!COMPS.calcul.some(function (k) { return d[k.id].on; })) d.chiffres.on = true;
    return d;
  }
  function range(lo, hi) { var a = []; for (var i = lo; i <= hi; i++) a.push(i); return a; }
  /* Paliers d'une activité du calcul ; key = clé du serveur (comp + "-" + palier, au plus 20 caractères) */
  function calcSteps(comp, cfg) {
    var c = cfg[comp], act = CCOMP[comp].act, out = [];
    if (act === "doigts") {
      DG_RANGES.forEach(function (r, ri) {
        var pool = range(r[0], r[1]), base = { comp: comp, range: ri + 1, lo: r[0], hi: r[1], pool: pool, n: Math.min(4, pool.length) };
        function add(suffix, extra) { var s = { key: CCOMP[comp].wire + "-dg" + (ri + 1) + suffix }; for (var k in base) s[k] = base[k]; for (var e in extra || {}) s[e] = extra[e]; out.push(s); }
        add("", null);
        if (c.flash && DG_FLASH[ri]) add("f", { flash: DG_FLASH[ri] });   /* coup d'œil : à partir de 1 à 5 */
      });
      return out;
    }
    RANGES.forEach(function (r, ri) {
      var pool = range(r[0], r[1]), base = comp + "-r" + (ri + 1), last = 0;
      function add(suffix, n, extra) { var s = { key: base + suffix, comp: comp, range: ri + 1, lo: r[0], hi: r[1], pool: pool, n: n }; for (var k in extra || {}) s[k] = extra[k]; out.push(s); }
      if (act === "num" || act === "compte" || act === "ordre") {
        c.props.forEach(function (n) { var m = Math.min(n, pool.length); if (m === last) return; last = m; add("-" + m, m, act === "ordre" ? { consec: true } : null); });
        if (act === "ordre" && pool.length >= 6) add("-" + last + "x", last, { consec: false });   /* dernier palier : nombres non consécutifs */
      } else add("", 2, null);
    });
    if (comp === "compare" && c.autant) { var r3 = RANGES[1]; out.push({ key: "compare-eq", comp: comp, range: 4, lo: r3[0], hi: r3[1], pool: range(r3[0], r3[1]), n: 2, eq: true }); }   /* « autant » : seulement dans ce palier */
    return out;
  }
  /* Parcours du calcul : pour chaque intervalle 1–3, 1–5, 0–9 : chiffres → ordre → dénombrement → comparaison → construction */
  function calcPath(cfg) {
    var lists = {}, out = [];
    COMPS.calcul.forEach(function (k) { if (cfg[k.id].on) lists[k.id] = calcSteps(k.id, cfg); });
    for (var g = 1; g <= RANGES.length + 1; g++) COMPS.calcul.forEach(function (k) { (lists[k.id] || []).forEach(function (s) { if (s.range === g) out.push({ comp: k.id, step: s }); }); });
    return out;
  }
  /* État de progress.gs du calcul (venu du serveur) : { clé: {ok, ko, aid, val, r, n, …} } nettoyé */
  function calcState(p) {
    p = p && typeof p === "object" && !Array.isArray(p) ? p : {};
    var o = {};
    Object.keys(p).forEach(function (k) {
      var x = p[k]; if (!x || typeof x !== "object" || !/^[a-z]+-[a-z0-9-]{1,14}$/.test(k)) return;
      o[k] = { r: clampInt(x.r, 0, 1e6, 0), q: clampInt(x.q, 0, 1e7, 0), c: clampInt(x.c, 0, 1e7, 0), h: clampInt(x.h, 0, 1e6, 0), n: clampInt(x.n, 0, 1e6, 0),
        ok: clampInt(x.ok, 0, 9, 0), ko: clampInt(x.ko, 0, 99, 0), aid: x.aid === true, val: typeof x.val === "string" && x.val ? x.val : null, last: typeof x.last === "string" ? x.last : null };
    });
    return o;
  }
  function calcItem(st, key) { return st[key] || { r: 0, q: 0, c: 0, h: 0, n: 0, ok: 0, ko: 0, aid: false, val: null, last: null }; }
  /* from (facultatif) = clé de l’étape de départ (test de positionnement ou « −1 / +1 » de l’enseignant, modes Simple et Expert) : les étapes d’avant
     sont sautées, jamais validées ; une clé absente du parcours est ignorée. */
  function calcFrom(items, from) { if (from) for (var i = 0; i < items.length; i++) if (items[i].step.key === from) return i; return 0; }
  /* Pas de rattrapage pour une activité arrivée après coup (late : les doigts) : une de ses étapes non validée, d'un palier que l'élève a déjà fini,
     est derrière lui → sautée, jamais validée, hors du total. Palier fini = une étape d'un palier PLUS LOIN est validée, ou toutes les autres étapes
     de ce palier le sont. Dans le palier en cours, elle est proposée à sa place.
     loose (parcours réglé où le bloc « doigts » vient après les nombres du palier) : seul « un palier plus loin est commencé » compte.
     L'étape de départ posée par l'enseignant (« −1 / +1 ») n'est jamais sautée. */
  function calcSkips(st, items, from, loose) {
    var out = {}, top = 0, open = {};
    items.forEach(function (x) { var v = calcItem(st, x.step.key).val; if (v) top = Math.max(top, x.step.range); else if (!CCOMP[x.comp].late) open[x.step.range] = true; });
    items.forEach(function (x) { var k = x.step.key, r = x.step.range; if (CCOMP[x.comp].late && (r < top || (!loose && !open[r])) && k !== from && !calcItem(st, k).val) out[k] = true; });
    return out;
  }
  function calcLive(st, items, from, loose) { var sk = calcSkips(st, items, from, loose); return items.filter(function (x) { return !sk[x.step.key]; }); }
  function calcCurrent(st, items, from) { var sk = calcSkips(st, items, from); for (var i = calcFrom(items, from); i < items.length; i++) if (!sk[items[i].step.key] && !calcItem(st, items[i].step.key).val) return i; return -1; }
  /* Règle de fin de série (copie exacte de public.lab__gs_round) ; modifie st[key] et renvoie ce qui s'est passé */
  function calcRecord(st, key, c, good, total, aid, now, helps) {
    var x = st[key] = clone(calcItem(st, key)), ok = total > 0 && good * 100 >= c.seuil * total, wasAid = x.aid || !!aid, res = { ok: ok, validated: false, aidOn: false, aidOff: false, aid: wasAid };
    x.r++; x.q += total; x.c += good; x.h += helps || 0; if (ok) x.n++; x.last = now;
    if (!x.val) {
      if (wasAid) { if (ok) { x.aid = false; x.ko = 0; res.aidOff = true; } }
      else if (ok) { x.ko = 0; x.ok++; if (x.ok >= c.series) { x.val = now; x.ok = 0; res.validated = true; } }
      else { x.ok = 0; x.ko++; if (x.ko >= 2) { x.aid = true; res.aidOn = true; } }
    }
    return res;
  }
  function calcSummary(st, items, series, from) {
    var total = calcLive(st, items, from).length;
    var done = items.filter(function (x) { return calcItem(st, x.step.key).val; }).length, i = calcCurrent(st, items, from), cur = i >= 0 ? items[i] : null, last = (series || []).slice(-3);
    var status = done === 0 && !(series || []).length ? "nouveau" : (!cur ? "maitrise" : (calcItem(st, cur.step.key).aid || (last.length >= 2 && last.every(function (x) { return !x.ok; }))) ? "difficulte" : "en_cours");
    return { done: done, total: total, pct: total ? Math.round(done * 100 / total) : 0, current: i, item: cur, status: status };
  }
  function calcStepLabel(s) {
    var r = s.eq ? "autant" : s.lo + " à " + s.hi, k = CCOMP[s.comp];
    if (k.act === "ordre") return k.court + " · " + r + " · " + s.n + " nombres" + (s.consec ? "" : " dans le désordre");
    if (k.act === "num" || k.act === "compte") return k.court + " · " + r + " · " + s.n + " choix";
    if (k.act === "doigts") return k.court + " · " + r + (s.flash ? " · coup d’œil" : "");
    return k.court + " · " + r;
  }
  /* Choix : la bonne réponse + des nombres proches (voisins, 6/9…), place variable, jamais deux fois la même cible de suite */
  function numQs(step, nq, n, rnd) {
    var targets = [], qs = [], last = -1;
    while (targets.length < nq) { var round = shuffle(step.pool.slice(), rnd); if (targets.length && round.length > 1 && round[0] === targets[targets.length - 1]) round.push(round.shift()); targets = targets.concat(round); }
    targets = targets.slice(0, nq);
    if (step.lo === 0 && targets.indexOf(0) < 0) {   /* palier avec zéro : il est toujours demandé au moins une fois */
      for (var z = Math.floor(rnd() * targets.length), tries = 0; tries < targets.length; tries++, z = (z + 1) % targets.length) {
        if (targets[z - 1] !== 0 && targets[z + 1] !== 0 && targets[z] !== 0) { targets[z] = 0; break; }
      }
    }
    targets.forEach(function (t) {
      var others = step.pool.filter(function (x) { return x !== t; }), near = [t - 1, t + 1].concat(CONFUS_NUM[t] || []).filter(function (x) { return others.indexOf(x) >= 0; }), pick = [];
      if (n >= 3 && near.length) pick.push(near[Math.floor(rnd() * near.length)]);
      shuffle(others.filter(function (x) { return pick.indexOf(x) < 0; }), rnd).forEach(function (x) { if (pick.length < n - 1) pick.push(x); });
      var opts = shuffle(pick.concat([t]), rnd);
      if (last >= 0 && opts.indexOf(t) === last && opts.length > 1) { var j = (last + 1) % opts.length; opts[last] = opts[j]; opts[j] = t; }
      last = opts.indexOf(t);
      qs.push({ t: t, opts: opts });
    });
    return qs;
  }
  /* « Je reconnais un nombre sur les doigts » : une seule tâche par question, trois sortes de questions, groupées (pas de consigne qui change sans cesse) :
     « combien » = des mains montrent t doigts, toucher le nombre (chiffres) ; « montre » = la voix dit t, toucher les mains qui le montrent ;
     « autant » = des mains montrent t doigts, toucher la collection qui en a autant. Étape « coup d'œil » (flash) : seulement « combien »,
     les mains se cachent après flash ms (« Revoir » libre). Aide : moins de choix, pas de collection, mains toujours visibles.
     Pièges : un voisin (t − 1 ou t + 1) quand il existe, puis des nombres montrés avec le même nombre de mains (une main jusqu'à 5, deux ensuite),
     pour qu'on ne trouve pas la réponse au seul nombre de mains ; place de la bonne réponse variée. */
  function dgOpts(t, pool, m, rnd, last) {
    var others = pool.filter(function (x) { return x !== t; }), near = [t - 1, t + 1].filter(function (x) { return others.indexOf(x) >= 0; }), pick = [];
    if (near.length) pick.push(near[Math.floor(rnd() * near.length)]);
    var same = shuffle(others.filter(function (x) { return pick.indexOf(x) < 0 && (x > 5) === (t > 5); }), rnd), rest = shuffle(others.filter(function (x) { return pick.indexOf(x) < 0 && (x > 5) !== (t > 5); }), rnd);
    same.concat(rest).forEach(function (x) { if (pick.length < m - 1) pick.push(x); });
    var opts = shuffle(pick.concat([t]), rnd);
    if (last >= 0 && opts.indexOf(t) === last && opts.length > 1) { var j = (last + 1) % opts.length; opts[last] = opts[j]; opts[j] = t; }
    return opts;
  }
  function doigtsQs(step, nq, aid, rnd) {
    rnd = rnd || Math.random;
    var n = aid ? Math.max(2, step.n - 1) : step.n, m = Math.min(aid ? 2 : 3, step.pool.length), flash = step.flash && !aid ? step.flash : 0;
    var base = numQs(step, nq, n, rnd), nA = step.flash || aid ? 0 : Math.max(1, Math.round(nq * 0.2)), nM = step.flash ? 0 : Math.max(1, Math.round(nq * 0.3)), nC = nq - nM - nA, last = -1;
    return base.map(function (q, i) {
      var nums = q.opts.slice().sort(function (a, b) { return a - b; });   /* nombres proposés dans l'ordre : la place ne dit rien */
      if (i < nC) return flash ? { kind: "combien", t: q.t, opts: nums, flash: flash } : { kind: "combien", t: q.t, opts: nums };
      var opts = dgOpts(q.t, step.pool, m, rnd, last); last = opts.indexOf(q.t);
      if (i < nC + nM) return { kind: "montre", t: q.t, opts: opts };
      return { kind: "autant", t: q.t, opts: opts, e: CALC_ANIMALS[Math.floor(rnd() * CALC_ANIMALS.length)] };
    });
  }
  var LAYOUTS = ["ligne", "vrac", "serre", "espace", "de"];
  function buildCalcSeries(step, cfg, aid, rnd) {
    rnd = rnd || Math.random;
    var comp = step.comp, act = CCOMP[comp].act, nq = cfg[comp].questions, qs = [], n = aid ? Math.max(2, step.n - 1) : step.n, prev = "";
    function animal() { return CALC_ANIMALS[Math.floor(rnd() * CALC_ANIMALS.length)]; }
    if (act === "num" || act === "compte") {
      qs = numQs(step, nq, n, rnd);
      if (act === "compte") qs.forEach(function (q, i) { q.e = animal(); q.lay = aid ? "ligne" : LAYOUTS[(i + Math.floor(rnd() * LAYOUTS.length)) % LAYOUTS.length]; });
    } else if (act === "ordre") {
      var len = aid ? Math.max(2, step.n - 1) : step.n;
      for (var k = 0; k < nq; k++) {
        var seq, key, tries = 0;
        do {
          if (step.consec !== false) { var s0 = step.lo + Math.floor(rnd() * (step.hi - step.lo - len + 2)); seq = range(s0, s0 + len - 1); }
          else { seq = shuffle(step.pool.slice(), rnd).slice(0, len).sort(function (a, b) { return a - b; }); if (seq[len - 1] - seq[0] === len - 1) seq = null; }
          key = seq ? seq.join(",") : "";
        } while ((!seq || key === prev) && ++tries < 20);
        if (!seq) seq = [step.lo, step.lo + 2, step.hi].slice(0, len);
        prev = key;
        var opts = shuffle(seq.slice(), rnd); if (opts.join(",") === seq.join(",")) opts.push(opts.shift());
        qs.push({ t: seq.join(","), seq: seq, opts: opts });
      }
      n = len;
    } else if (act === "compare") {
      for (var m = 0; m < nq; m++) {
        var a, b, ask, t;
        if (step.eq) {   /* modèle + deux enclos : l'un en a autant, l'autre non */
          var mod = step.lo + Math.floor(rnd() * (step.hi - step.lo + 1)), other;
          do { other = step.lo + Math.floor(rnd() * (step.hi - step.lo + 1)); } while (other === mod);
          t = rnd() < 0.5 ? 0 : 1; a = t === 0 ? mod : other; b = t === 0 ? other : mod;
          qs.push({ ask: "autant", model: mod, a: a, b: b, t: t, e: animal(), lay: [LAYOUTS[Math.floor(rnd() * 4)], LAYOUTS[Math.floor(rnd() * 4)]] });
          continue;
        }
        var tries2 = 0;
        do { a = step.lo + Math.floor(rnd() * (step.hi - step.lo + 1)); b = step.lo + Math.floor(rnd() * (step.hi - step.lo + 1)); } while ((a === b || a + "," + b === prev) && ++tries2 < 30);
        if (a === b) b = a === step.hi ? a - 1 : a + 1;
        prev = a + "," + b;
        ask = rnd() < 0.5 ? "plus" : "moins";
        t = ask === "plus" ? (a > b ? 0 : 1) : (a < b ? 0 : 1);
        /* pas de réponse « à la surface » : la collection la plus nombreuse est souvent dessinée plus petite ou plus serrée */
        var bigSide = a > b ? 0 : 1, trick = rnd() < 0.6, sizes = [1, 1];
        if (!aid && trick) { sizes[bigSide] = 0.8; sizes[1 - bigSide] = 1.15; }
        qs.push({ ask: ask, a: a, b: b, t: t, e: animal(), sizes: sizes, lay: aid ? ["ligne", "ligne"] : [LAYOUTS[Math.floor(rnd() * 4)], LAYOUTS[Math.floor(rnd() * 4)]] });
      }
    } else if (act === "doigts") {
      qs = doigtsQs(step, nq, aid, rnd); n = aid ? Math.max(2, step.n - 1) : step.n;
    } else {   /* construction : chaque nombre de l'intervalle revient, zéro compris au 3e palier */
      qs = numQs(step, nq, 1, rnd).map(function (q) { return { t: q.t, e: animal() }; });
    }
    return { n: n, aid: !!aid, qs: qs };
  }
  var WEB_CALC = [["chiffres", "Chiffres"], ["ordre", "Ordre"], ["denombre", "Compter"], ["doigts", "Doigts"], ["compare", "Comparer"], ["collec", "Construire"]];
  /* Toile GS du calcul (cahier 10.2) : une branche par activité proposée, % des paliers attendus à cette date (frac = semaines / 36) */
  function calcRadar(cfg, st, series, frac) {
    var items = calcLive(st, calcPath(cfg)), f = Math.max(0, Math.min(1, Number(frac) || 0)), ser = Array.isArray(series) ? series : [];   /* sans les étapes sautées (pas de rattrapage) */
    return WEB_CALC.filter(function (w) { return cfg[w[0]] && cfg[w[0]].on; }).map(function (w) {
      var id = w[0], its = items.filter(function (x) { return x.comp === id; }), done = its.filter(function (x) { return calcItem(st, x.step.key).val; }).length, total = its.length;
      var exp = total ? Math.max(1, Math.min(total, Math.round(total * f))) : 0, tried = ser.some(function (x) { return x && calcKeyComp(x.k) === id; });
      var aidNow = its.some(function (x) { var s = calcItem(st, x.step.key); return s.aid && !s.val; });
      var status = total && done >= total ? "maitrise" : aidNow ? "difficulte" : done || tried ? "en_cours" : "nouveau";
      return { k: id, name: w[1], nom: CCOMP[id].nom, done: done, total: total, exp: exp, v: exp ? Math.round(done * 100 / exp) : null, status: status };
    }).filter(function (a) { return a.total || !CCOMP[a.k].late; });   /* activité arrivée après coup dont toutes les étapes sont derrière l'élève : pas de branche vide */
  }
  /* ----- Évaluation de fin de palier « Les trois écritures » (19/12/2026) -----
     Une passation = une grille par lettre du groupe : la lettre cible écrite dans chaque écriture (capitale, script, cursive) parmi des lettres
     qui lui ressemblent (VISUEL de la même écriture, puis CONFUS, puis au hasard), deux par écriture, toutes mélangées. L’élève doit toucher
     TOUTES les écritures de la lettre et aucune autre. sig = empreinte du tirage : avoid = empreinte du tirage précédent, jamais rejoué tel quel. */
  var EVAL_EXCL = { L: { cap: "I" }, I: { script: "L" } };   /* « I » capitale et « l » script se confondent à l’œil : jamais l’un en piège de l’autre */
  function evalWritings(comps) {
    var out = [];
    ["cap", "script", "curs"].forEach(function (w) { if ((comps || []).some(function (c) { var K = COMP[c]; return K && (K.w === w && K.act === "nom" || K.a === w || K.b === w); })) out.push(w); });
    return out;
  }
  function evalBuild(lettersIn, writings, rnd, avoid) {
    rnd = rnd || Math.random;
    var alphabet = Object.keys(LETTER_SAY), W = (writings || []).filter(function (w) { return w === "cap" || w === "script" || w === "curs"; }), tries = 0, out;
    var list = (lettersIn || []).filter(function (L) { return alphabet.indexOf(L) >= 0; });
    if (W.length < 2 || !list.length) return { qs: [], sig: "" };
    do {
      var order = shuffle(list.slice(), rnd).slice(0, 10), qs = order.map(function (L) {
        var tiles = [];
        W.forEach(function (w) {
          tiles.push({ L: L, w: w, t: true });
          var ex = ((EVAL_EXCL[L] || {})[w]) || "", cand = [], add = function (str) { String(str || "").split("").forEach(function (c) { if (c !== L && ex.indexOf(c) < 0 && cand.indexOf(c) < 0) cand.push(c); }); };
          add(shuffle((((VISUEL[w] || {})[L]) || "").split(""), rnd).join("")); add(shuffle((CONFUS[L] || "").split(""), rnd).join("")); add(shuffle(alphabet.slice(), rnd).join(""));
          cand.slice(0, 2).forEach(function (c) { tiles.push({ L: c, w: w, t: false }); });
        });
        return { L: L, tiles: shuffle(tiles, rnd), need: W.length };
      });
      out = { qs: qs, sig: qs.map(function (q) { return q.L + ":" + q.tiles.map(function (t) { return t.L + t.w.charAt(1); }).join(""); }).join("|") };
      tries++;
    } while (avoid && out.sig === avoid && tries < 20);
    return out;
  }
  /* réponse à une grille : juste seulement si toutes les écritures de la lettre sont touchées et aucune autre (picked = indices touchés) */
  function evalCheck(q, picked) {
    var miss = 0, extra = 0;
    q.tiles.forEach(function (t, i) { var on = picked.indexOf(i) >= 0; if (t.t && !on) miss++; if (!t.t && on) extra++; });
    return { ok: !miss && !extra, miss: miss, extra: extra };
  }
  var api = { evalBuild: evalBuild, evalCheck: evalCheck, evalWritings: evalWritings, LETTER_SAY: LETTER_SAY, NUM_SAY: NUM_SAY, RANGES: RANGES, CCOMP: CCOMP, WEB_CALC: WEB_CALC, calcConfig: calcConfig, calcSteps: calcSteps, calcPath: calcPath, calcState: calcState, calcItem: calcItem,
    calcCurrent: calcCurrent, calcSkips: calcSkips, calcLive: calcLive, calcKeyComp: calcKeyComp, doigtsQs: doigtsQs, DG_RANGES: DG_RANGES, calcRecord: calcRecord, calcSummary: calcSummary, calcStepLabel: calcStepLabel, buildCalcSeries: buildCalcSeries, calcRadar: calcRadar, CONFUS: CONFUS, VISUEL: VISUEL, DEFAULTS: DEFAULTS, COMPS: COMPS, TRACKS: ["gs", "cp", "ce1"], TRACK_READY: { lecture: { gs: true, cp: true, ce1: false }, calcul: { gs: true, cp: true, ce1: true } },   /* CE1 : calcul seulement (docs/parcours-ce1) */
    ETAPE: ETAPE, SERIE: SERIE, etapeKey: etapeKey, etapeTargets: etapeTargets, etapeAll: etapeAll, etapesView: etapesView, etapeReco: etapeReco, etapeLegacy: etapeLegacy, etapeInserts: etapeInserts, etapeList: etapeList, BANK: BANK, groupKey: groupKey, groupMove: groupMove, groupRetire: groupRetire, groupRestore: groupRestore, groupLetters: groupLetters, etapeLabel: etapeLabel, diagStep: diagStep,
    COMP: COMP, WEB: WEB, LECTURE_ACTS: LECTURE_ACTS, lectureDefaults: lectureDefaults, lecturePlan: lecturePlan, lecturePlanClean: lecturePlanClean, lecturePlanItems: lecturePlanItems, diagnosticState: diagnosticState, diagnosticQuestion: diagnosticQuestion, radar: radar, config: config, groupsFor: groupsFor, steps: steps, path: path, lecState: lecState, pathCurrent: pathCurrent, pathSummary: pathSummary, glyph: glyph, buildSeries: buildSeries, compState: compState, current: current, record: record, summary: summary, stepLabel: stepLabel, letters: letters };
  root.ZooGSData = api;
})(typeof window === "undefined" ? module.exports : window);
