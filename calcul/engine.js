/* Zoo de Calcul — moteur de questions (laboratoire privé). Pur : aucune page, aucun réseau ; testable sous Node (tools/test_calcul_engine.js).
   Fournit : nombre en lettres, distracteurs pédagogiques, niveaux de reconnaissance de nombres, d'additions et de soustractions. */
(function (root) {
  /* moteur commun des progressions indépendantes (progressions.js) : quota par passage, passages faits */
  var ZP = (root && root.ZooProg) || (typeof require === "function" ? require("../progressions.js") : null);
  "use strict";

  /* ===== Nombre en lettres (0 à 100), orthographe d'avant 1990 : « quatre-vingts », « soixante et onze » ===== */
  var UNITS = ["zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize", "dix-sept", "dix-huit", "dix-neuf"];
  var TENS = ["", "", "vingt", "trente", "quarante", "cinquante", "soixante"];
  function words(n) {
    if (n < 0 || n > 1000 || n !== Math.floor(n)) throw new Error("nombre hors 0–1000 : " + n);
    /* CE1 (jusqu'à 1 000) : « deux cents », « deux cent trois », « mille » */
    if (n === 1000) return "mille";
    if (n > 100) { var h = Math.floor(n / 100), r = n % 100, c = h === 1 ? "cent" : UNITS[h] + " cent" + (r ? "" : "s"); return r ? c + " " + words(r) : c; }
    if (n < 20) return UNITS[n];
    if (n === 100) return "cent";
    if (n === 80) return "quatre-vingts";
    if (n >= 80) return "quatre-vingt-" + UNITS[n - 80];
    if (n >= 70) return n === 71 ? "soixante et onze" : "soixante-" + UNITS[n - 60];
    var t = Math.floor(n / 10), u = n % 10;
    return u === 0 ? TENS[t] : u === 1 ? TENS[t] + " et un" : TENS[t] + "-" + UNITS[u];
  }

  /* ===== Hasard : générateur à graine (tests reproductibles) ou Math.random ===== */
  function seeded(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function rnd(rng) { return (rng || Math.random)(); }
  function pick(arr, rng) { return arr[Math.floor(rnd(rng) * arr.length)]; }
  function between(lo, hi, rng) { return lo + Math.floor(rnd(rng) * (hi - lo + 1)); }
  function shuffle(arr, rng) {
    var a = arr.slice(), i, j, t;
    for (i = a.length - 1; i > 0; i--) { j = Math.floor(rnd(rng) * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function range(lo, hi) { var r = [], i; for (i = lo; i <= hi; i++) r.push(i); return r; }
  function add(list, v, cap, not) { if (v >= 0 && v <= cap && v !== not && list.indexOf(v) < 0) list.push(v); }

  /* ===== Distracteurs : jamais au hasard, toujours une vraie confusion d'élève de CP =====
     g1 = ressemblances à l'oral ; g2 = structure du nombre (unités/dizaines) ; g3 = nombres voisins ; g4 = même chiffre des unités ; g5 = complément.
     Seuls les nombres de `allowed` (ceux que le niveau fait entendre) peuvent être proposés. */
  function numberDistractors(n, allowed, k, rng) {
    var cap = 100;
    var g1 = [], g2 = [], g3 = [], g4 = [], g5 = [], t = Math.floor(n / 10), u = n % 10, i;
    /* oral : -ze / -te (treize/trente…), soixante-dix-sept (17 dedans), quatre-vingt-quatre (quatre, vingt), quatre-vingt-dix-sept */
    if (n >= 13 && n <= 16) add(g1, (n - 10) * 10, cap, n);
    if (n === 30 || n === 40 || n === 50 || n === 60) add(g1, n / 10 + 10, cap, n);
    if (n >= 70 && n <= 79) { add(g1, n - 10, cap, n); add(g1, n - 60, cap, n); add(g1, n + 10, cap, n); }
    if (n >= 81 && n <= 89) { add(g1, 40 + u, cap, n); add(g1, 20 + u, cap, n); add(g1, n - 10, cap, n); }
    if (n === 80) { add(g1, 20, cap, n); add(g1, 60, cap, n); add(g1, 40, cap, n); }
    if (n >= 91 && n <= 99) { add(g1, n - 10, cap, n); add(g1, n - 20, cap, n); add(g1, n - 80, cap, n); }
    if (n === 90) { add(g1, 80, cap, n); add(g1, 70, cap, n); add(g1, 10, cap, n); }
    if (n === 100) { add(g1, 10, cap, n); add(g1, 90, cap, n); add(g1, 99, cap, n); }
    if (n === 99) { add(g1, 100, cap, n); add(g1, 90, cap, n); }
    if (n >= 11 && n <= 16) { add(g1, n + 10, cap, n); add(g1, n - 10, cap, n); }
    if (n >= 17 && n <= 19) { add(g1, n + 60, cap, n); add(g1, n + 70, cap, n); }
    /* structure : inversion unités/dizaines, dizaine voisine */
    if (n >= 10 && n < 100 && u !== 0 && u !== t) add(g2, u * 10 + t, cap, n);
    add(g2, n - 10, cap, n); add(g2, n + 10, cap, n);
    /* voisins */
    add(g3, n - 1, cap, n); add(g3, n + 1, cap, n); add(g3, n - 2, cap, n); add(g3, n + 2, cap, n);
    /* même chiffre des unités, autre dizaine */
    if (n >= 10) for (i = 0; i * 10 + u <= cap; i++) add(g4, i * 10 + u, cap, n);
    /* secours : tous les nombres du niveau */
    allowed.forEach(function (v) { add(g5, v, cap, n); });
    /* les propositions sont toujours prises parmi les nombres du niveau (l'intervalle testé), jamais en dehors */
    function inLevel(v) { return allowed.indexOf(v) >= 0; }
    var groups = [shuffle(g1.filter(inLevel), rng), shuffle(g2.filter(inLevel), rng), shuffle(g3.filter(inLevel), rng), shuffle(g4.filter(inLevel), rng), shuffle(g5, rng)];
    var order = [0, 1, 0, 2, 1, 3, 4], out = [], guard = 0;
    while (out.length < k && guard++ < 500) {
      var g = groups[order[guard % order.length]];
      while (g.length && out.indexOf(g[0]) >= 0) g.shift();
      if (g.length) out.push(g.shift());
    }
    return out;
  }

  /* ===== Niveaux : reconnaître un nombre entendu ===== */
  var NOMBRES = [
    { id: "n1", label: "0 à 10", emoji: "🔟", pool: range(0, 10) },
    { id: "n2", label: "11 à 16", emoji: "🧒", pool: range(11, 16) },
    { id: "n3", label: "17 à 20", emoji: "🖐️", pool: range(17, 20) },
    /* étapes intermédiaires (17/11/2026) : une dizaine à la fois avant la révision « 20 à 59 » (identifiants nouveaux, les anciens ne changent jamais) */
    { id: "d20", label: "20 à 29", emoji: "2️⃣", pool: range(20, 29) },
    { id: "d30", label: "30 à 39", emoji: "3️⃣", pool: range(30, 39) },
    { id: "d40", label: "40 à 49", emoji: "4️⃣", pool: range(40, 49) },
    { id: "d50", label: "50 à 59", emoji: "5️⃣", pool: range(50, 59) },
    { id: "n4", label: "20 à 59", emoji: "🔢", pool: range(20, 59) },
    { id: "n5", label: "13 ou 30 ? 14 ou 40 ?", emoji: "👂", pool: [13, 14, 15, 16, 30, 40, 50, 60] },
    { id: "n6", label: "60 à 69", emoji: "6️⃣", pool: range(60, 69) },
    { id: "n7", label: "70 à 79", emoji: "7️⃣", pool: range(70, 79) },
    { id: "n8", label: "80 à 89", emoji: "8️⃣", pool: range(80, 89) },
    { id: "n9", label: "90 à 99", emoji: "9️⃣", pool: range(90, 99) },
    { id: "n10", label: "Tous les nombres jusqu’à 99", emoji: "🌟", pool: range(0, 99) },
    { id: "n11", label: "Jusqu’à 100", emoji: "💯", pool: [89, 90, 91, 98, 99, 100, 99, 100, 100, 10, 90] }
  ];

  /* 6 propositions quand le niveau contient au moins 6 nombres différents (sinon tous les nombres du niveau), toutes prises dans le niveau */
  NOMBRES.forEach(function (lv) {
    lv.allowed = lv.pool.filter(function (v, i) { return lv.pool.indexOf(v) === i; }).sort(function (a, b) { return a - b; });
    lv.choices = Math.min(6, lv.allowed.length);
  });

  /* ===== CE1 : reconnaître un nombre entendu jusqu'à 1 000 (docs/parcours-ce1/plan.md) =====
     Programme de CE1 (BO n° 41 du 31/10/2024) : « La centaine est abordée dès le début de la période 1 » ; « L'élève sait écrire en chiffres un nombre dicté ».
     Propositions : erreurs de position (203 / 230 / 2003 impossible ici), ±100, ±10, ±1, même fin dans une autre centaine ; toujours prises dans l'étape. */
  function bigDistractors(n, allowed, k, rng) {
    var cap = 1000, h = Math.floor(n / 100), t = Math.floor(n / 10) % 10, u = n % 10, g1 = [], g2 = [], g3 = [], g4 = [], g5 = [], i;
    if (n < 1000) {
      add(g1, h * 100 + u * 10 + t, cap, n);               /* dizaines et unités inversées : 235 → 253 */
      add(g1, t * 100 + h * 10 + u, cap, n); add(g1, u * 100 + t * 10 + h, cap, n);   /* centaines déplacées */
      if (!t && u) add(g1, h * 100 + u * 10, cap, n);      /* deux cent trois → 230 */
      if (t && !u) add(g1, h * 100 + t, cap, n);           /* deux cent trente → 203 */
      if (t === 7 || t === 9) add(g1, n - 10, cap, n);     /* soixante-dix, quatre-vingt-dix */
    }
    add(g2, n - 100, cap, n); add(g2, n + 100, cap, n); add(g2, n - 10, cap, n); add(g2, n + 10, cap, n);
    add(g3, n - 1, cap, n); add(g3, n + 1, cap, n); add(g3, n - 2, cap, n); add(g3, n + 2, cap, n);
    for (i = 0; i <= 9; i++) add(g4, i * 100 + n % 100, cap, n);
    allowed.forEach(function (v) { add(g5, v, cap, n); });
    function inLevel(v) { return allowed.indexOf(v) >= 0; }
    var groups = [shuffle(g1.filter(inLevel), rng), shuffle(g2.filter(inLevel), rng), shuffle(g3.filter(inLevel), rng), shuffle(g4.filter(inLevel), rng), shuffle(g5, rng)];
    var order = [0, 1, 0, 2, 1, 3, 4], out = [], guard = 0;
    while (out.length < k && guard++ < 500) {
      var g = groups[order[guard % order.length]];
      while (g.length && out.indexOf(g[0]) >= 0) g.shift();
      if (g.length) out.push(g.shift());
    }
    return out;
  }
  /* Identifiants nouveaux (jamais renumérotés) ; l'activité reste « nombres » côté serveur (aucune migration) */
  var CE1_ANIMALS = [["🐨", "le koala"], ["🐼", "le panda"], ["🐒", "le singe"], ["🦜", "le perroquet"], ["🦚", "le paon"], ["🦝", "le raton laveur"],
    ["🦡", "le blaireau"], ["🐐", "la chèvre"], ["🐃", "le buffle"], ["🐅", "le tigre"], ["🦇", "la chauve-souris"], ["🐫", "le dromadaire"]];
  var CE1_NOMBRES = [{ id: "c100", label: "Les centaines : 100, 200… 1 000", pool: range(1, 10).map(function (i) { return i * 100; }) }];
  range(1, 9).forEach(function (h) { CE1_NOMBRES.push({ id: "c" + h, label: h * 100 + " à " + (h * 100 + 99), pool: range(h * 100, h * 100 + 99) }); });
  CE1_NOMBRES.push({ id: "cpos", label: "203 ou 230 ? 405 ou 450 ?", pool: [203, 230, 302, 320, 405, 450, 504, 540, 607, 670, 706, 760, 809, 890, 908, 980, 106, 160, 601, 610] });
  CE1_NOMBRES.push({ id: "c1000", label: "Tous les nombres jusqu’à 1 000", pool: range(0, 1000) });
  CE1_NOMBRES.forEach(function (lv, i) {
    lv.allowed = lv.pool.filter(function (v, j) { return lv.pool.indexOf(v) === j; }).sort(function (a, b) { return a - b; });
    lv.choices = Math.min(6, lv.allowed.length); lv.ce1 = true;
    lv.animal = { e: CE1_ANIMALS[i][0], nom: CE1_ANIMALS[i][1], kmh: null };
  });
  /* Mission CE1 : révision « tous les nombres jusqu'à 99 » (étape CP n10 : déjà réussie = pas refaite), puis les étapes CE1 cochées par l'enseignant
     (settings.ce1.calcul.nombres = liste d'identifiants ; absente ou vide = toutes). L'ordre reste toujours celui du programme. */
  var CE1_REVIEW = "n10";
  function ce1Levels(enabled) {
    var on = Array.isArray(enabled) ? enabled.filter(function (id) { return CE1_NOMBRES.some(function (l) { return l.id === id; }); }) : [];
    return [CE1_REVIEW].concat(CE1_NOMBRES.filter(function (l) { return !on.length || on.indexOf(l.id) >= 0; }).map(function (l) { return l.id; }));
  }
  function ce1Mission(enabled, progress) {
    progress = progress || {};
    var next = null, replay = [];
    ce1Levels(enabled).forEach(function (id) {
      var step = { act: "nombres", id: id };
      if ((progress["nombres:" + id] || {}).ok >= 1) replay.push(step); else if (!next) next = step;
    });
    return { next: next, replay: replay, blocked: false };
  }

  /* ===== CE1 : tables de multiplication et table de Pythagore (15/12/2026, docs/multiplication/avancement.md) =====
     Ordre validé par Gabriel : 1 (très bref : le sens de « × 1 »), 2, 10, 5, 3, 4, 8, 9, 6, 7, 11, 12 ; facteurs de 1 à 12.
     Quatre paliers par table : 1 = dans l'ordre (la table entière, en deux séries de six : a puis b), 2 = dans le désordre (c),
     3 = le nombre qui manque, d'un côté ou de l'autre (d), 4 = les deux nombres à partir du produit (e) ; r = « Je révise », une série mélangée
     proposée quelques jours après la table, jamais bloquante. Séries courtes : 6 questions comptées + 2 rappels au plus (jamais comptés).
     Côté serveur, ces étapes sont rangées sous l'activité « addition » (lab_student_submit_round n'accepte qu'une liste fixe d'activités ;
     leurs identifiants commencent par « x », ce qu'aucune étape d'addition ne fait) : wire() / unwire() traduisent aux frontières. Aucune migration.
     Mémoire des faits (maîtrise, puzzle) : progress.mult du Zoo de l'élève, voir multClean / multApply. */
  var MULT_ACT = "mult", MULT_MAX = 12, MULT_ORDER = [1, 2, 10, 5, 3, 4, 8, 9, 6, 7, 11, 12];
  var MULT_PALIER = { u: 1, a: 1, b: 1, c: 2, d: 3, e: 4, r: 5 }, MULT_BASE = 6, MULT_BONUS = 2, MULT_REVIEW = 8, MULT_REVIEW_DAYS = 3, MULT_SCENES = 15;
  var MX = " × ";
  /* un animal par étape (comme partout dans le Zoo de Calcul) */
  var MULT_ANIMALS = [["🐤", "le poussin"],
    ["🐰", "le lapereau"], ["🐹", "le hamster"], ["🐱", "le chaton"], ["🐶", "le chiot"], ["🐷", "le porcelet"], ["🐮", "le veau"],
    ["🐴", "le poulain"], ["🐵", "le ouistiti"], ["🐯", "le bébé tigre"], ["🦄", "la licorne"], ["🐩", "le caniche"], ["🐗", "le sanglier"],
    ["🐏", "le bélier"], ["🐂", "le bœuf"], ["🐁", "la souris blanche"], ["🐀", "le rat"], ["🦃", "le dindon"], ["🐔", "la poule rousse"],
    ["🐦", "le moineau"], ["🕊️", "la colombe"], ["🦎", "le lézard"], ["🐍", "le serpent"], ["🐲", "le dragon"], ["🐉", "le grand dragon"],
    ["🦕", "le diplodocus"], ["🦖", "le tyrannosaure"], ["🐡", "le poisson-globe"], ["🐚", "le bigorneau"], ["🦞", "le homard"], ["🦐", "la crevette"],
    ["🦑", "le calmar"], ["🦗", "le criquet"], ["🕷️", "l’araignée"], ["🦂", "le scorpion"], ["🐥", "le caneton"], ["🐭", "le souriceau"],
    ["🦔", "le hérisson"], ["🐿️", "l’écureuil"], ["🦝", "le raton laveur"], ["🦡", "le blaireau"], ["🦊", "le renard"], ["🐺", "le loup"],
    ["🦌", "le cerf"], ["🦙", "le lama"], ["🐪", "le dromadaire"], ["🐫", "le chameau"], ["🦓", "le zèbre"], ["🦒", "la girafe"],
    ["🐨", "le koala"], ["🐼", "le panda"], ["🦘", "le kangourou"], ["🐒", "le singe"], ["🦍", "le gorille"], ["🐘", "l’éléphant"],
    ["🐬", "le dauphin"], ["🐙", "la pieuvre"], ["🦈", "le requin"], ["🐋", "la baleine"], ["🦅", "l’aigle"], ["🦉", "le hibou"],
    ["🐆", "le léopard"], ["🐅", "le tigre"], ["🐻", "l’ours"], ["🦏", "le rhinocéros"], ["🦛", "l’hippopotame"], ["🦁", "le lion"]];
  var MULT_LEVELS = [], MULT_BY_ID = {};
  (function () {
    var n = 0;
    /* label = ce qui est écrit ; say = ce que dit la voix (jamais de signe « × » lu par la tablette) */
    function push(id, table, part, label, say) {
      var a = MULT_ANIMALS[n++], lv = { id: id, label: label, say: say, mult: true, table: table, part: part, palier: MULT_PALIER[part], animal: { e: a[0], nom: a[1], kmh: null } };
      MULT_LEVELS.push(lv); MULT_BY_ID[id] = lv;
    }
    MULT_ORDER.forEach(function (t) {
      var w = words(t);
      if (t === 1) { push("x1", 1, "u", "Multiplier par 1", "Multiplier par un."); return; }
      push("x" + t + "a", t, "a", "Table de " + t + " : de " + t + MX + "1 à " + t + MX + "6", "La table de " + w + ", de " + w + " fois un à " + w + " fois six.");
      push("x" + t + "b", t, "b", "Table de " + t + " : de " + t + MX + "7 à " + t + MX + "12", "La table de " + w + ", de " + w + " fois sept à " + w + " fois douze.");
      push("x" + t + "c", t, "c", "Table de " + t + " : dans le désordre", "La table de " + w + ", dans le désordre.");
      push("x" + t + "d", t, "d", "Table de " + t + " : le nombre qui manque", "La table de " + w + " : le nombre qui manque.");
      push("x" + t + "e", t, "e", "Table de " + t + " : les deux nombres", "La table de " + w + " : les deux nombres.");
      push("x" + t + "r", t, "r", "Table de " + t + " : je révise", "La table de " + w + " : je révise.");
    });
  })();
  /* tables proposées : réglage de l'enseignant settings.ce1.calcul.mult = {tables: [2, 5, 10…]} ; absent = toutes ; liste vide = aucune.
     L'ordre reste toujours l'ordre validé. */
  function multTables(cfg) {
    var t = cfg && typeof cfg === "object" && Array.isArray(cfg.tables) ? cfg.tables.map(Number) : null;
    return MULT_ORDER.filter(function (n) { return !t || t.indexOf(n) >= 0; });
  }
  function multStepsOf(table) { return MULT_LEVELS.filter(function (lv) { return lv.table === table; }).map(function (lv) { return lv.id; }); }
  function multLevels(cfg) { var on = multTables(cfg); return MULT_LEVELS.filter(function (lv) { return on.indexOf(lv.table) >= 0; }).map(function (lv) { return lv.id; }); }
  /* Programme du CE1 : la révision des nombres jusqu'à 99, puis à chaque étape de nombres sa table (une « bande » = une étape de nombres + une table).
     cfg = settings.ce1.calcul de l'enseignant : {nombres: [étapes cochées], mult: {tables: […]}}. */
  function ce1Steps(cfg) {
    cfg = cfg && typeof cfg === "object" && !Array.isArray(cfg) ? cfg : {};
    var nums = ce1Levels(cfg.nombres), tables = multTables(cfg.mult), out = [], k;
    nums.forEach(function (id, i) {
      out.push({ act: "nombres", id: id, band: i });
      if (i >= 1 && tables[i - 1] != null) multStepsOf(tables[i - 1]).forEach(function (sid) { out.push({ act: MULT_ACT, id: sid, band: i }); });
    });
    for (k = Math.max(0, nums.length - 1); k < tables.length; k++) multStepsOf(tables[k]).forEach(function (sid) { out.push({ act: MULT_ACT, id: sid, band: k + 1 }); });
    return out;
  }
  /* activité et niveau tels que le serveur les range, et retour */
  function wire(act, id) { return { activity: act === MULT_ACT || WIRED[act] || act === FAITS_ACT ? "addition" : act, level: id }; }
  /* faits numériques (calcul/faits.js, 27/12/2026) : une unité (fc1, fd1…) est rangée par le serveur comme une étape d’addition ; hors des parcours (pathFor) */
  var FAITS_ACT = "faits";
  /* activités du cahier de maths (cubes, voisin, dizaines) : rangées elles aussi sous « addition », identifiants « qc… », « qv… », « qd… » */
  var WIRED = { cubes: "c", voisin: "v", dizaines: "d", doigts: "g" }, UNWIRED = { c: "cubes", v: "voisin", d: "dizaines", g: "doigts" };
  function unwire(activity, level) {
    var m = activity === "addition" ? /^q([cvdg])\d/.exec(String(level)) : null;
    if (m) return { act: UNWIRED[m[1]], id: String(level) };
    if (activity === "addition" && /^f[cdm]\d$/.test(String(level))) return { act: FAITS_ACT, id: String(level) };
    return activity === "addition" && /^x\d/.test(String(level)) ? { act: MULT_ACT, id: String(level) } : { act: activity, id: level };
  }
  function clientKey(key) { var s = String(key), i = s.indexOf(":"), u; if (i < 0) return s; u = unwire(s.slice(0, i), s.slice(i + 1)); return u.act + ":" + u.id; }
  function clientLevels(levels) { var out = {}; Object.keys(levels || {}).forEach(function (k) { out[clientKey(k)] = levels[k]; }); return out; }
  /* heure d'une série rangée par le serveur (« 2026-11-18T10:00:00+00 » : Date.parse ne le lit pas partout) */
  function stamp(t) {
    var s = String(t || ""), m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d):(\d\d)(?:\.\d+)?(?:Z|([+-])(\d\d)(?::?(\d\d))?)?$/.exec(s);
    if (!m) return NaN;
    var ms = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]), off = m[7] ? (+m[8] * 60 + (+m[9] || 0)) * 60000 : 0;
    return m[7] === "-" ? ms + off : ms - off;
  }
  /* « Je révise » : "played" = déjà jouée une fois (elle ne retient jamais l'élève), "wait" = pas encore l'heure (palier 4 de la table pas réussi,
     ou dernière série de ce palier il y a moins de MULT_REVIEW_DAYS jours : rejouer le palier 4 repousse la révision), "due" = à proposer ; "" pour toute autre étape. */
  function multStepState(progress, id, now) {
    var lv = MULT_BY_ID[id]; if (!lv || lv.part !== "r") return "";
    progress = progress || {};
    if ((progress[MULT_ACT + ":" + id] || {}).r >= 1) return "played";
    var anchor = progress[MULT_ACT + ":x" + lv.table + "e"] || {};
    if (!(anchor.ok >= 1)) return "wait";
    var t = stamp(anchor.last);
    if (isNaN(t)) return "due";
    return (now == null ? Date.now() : now) - t >= MULT_REVIEW_DAYS * 86400000 ? "due" : "wait";
  }
  /* étape faite pour la mission : réussie une fois, ou (révision des tables) jouée une fois */
  function stepDone(progress, act, id) {
    return ((progress || {})[act + ":" + id] || {}).ok >= 1 || (act === MULT_ACT && multStepState(progress, id) === "played");
  }

  /* ----- Mémoire des faits : progress.mult = {v, f: {"3x4": [n, o, fr, k, e, d]}, sc, done, gd} -----
     Une seule entrée par paire mathématique (3 × 4 et 4 × 3 : clé "3x4") : n = séries DISTINCTES avec une réponse juste du premier coup et sans aide,
     o = sens réellement réussis (1 = petit × grand, 2 = grand × petit), fr = 1 si la dernière série a montré une erreur (à revoir),
     k = fois demandé, e = erreurs, d = jour de la dernière série. sc = scène du puzzle, done = dernières séries déjà comptées, gd = dernier exercice donné fait.
     Maîtrisé = n ≥ 2 et les deux sens réussis (un carré n'a qu'un sens) : c'est définitif pour le puzzle, même si le fait redevient fragile. */
  /* done garde les MULT_DONE dernières séries comptées (16 premiers caractères de leur identifiant) et c compte toutes les séries comptées depuis le début.
     Une série de la file de la tablette porte le compteur lu sur le serveur avant qu'elle soit jouée (seen) : si moins de MULT_DONE séries ont été comptées
     depuis, elle serait encore dans done si elle avait déjà été comptée, donc la reconnaître est sûr ; sinon elle n'est plus appliquée (elle a pu être comptée
     puis sortir du journal). Ainsi une série renvoyée après une réponse perdue n'est jamais comptée deux fois, quel que soit le délai. */
  var MULT_DONE = 100;
  function multRid(id) { return String(id).slice(0, 16); }
  function multKey(a, b) { return a <= b ? a + "x" + b : b + "x" + a; }
  function multBit(a, b) { return a <= b ? 1 : 2; }
  /* Tables en parallèle dans un parcours de CP (progression indépendante, progressions.js) : mem.pp = {on, from, pass, loop}.
     on = les tables sont dans le parcours ; from = palier du CP où elles y sont entrées (pas de rattrapage avant lui ; "+" = après le dernier palier) ;
     pass[palier] = séries déjà terminées à ce passage ; loop[palier] = passage fait. Absent tant que l'élève n'a jamais eu ce parcours. */
  function multPlanClean(pp) {
    if (!pp || typeof pp !== "object" || Array.isArray(pp)) return null;
    var out = { on: pp.on === true, from: typeof pp.from === "string" && pp.from.length <= 12 ? pp.from : "", pass: {}, loop: {} };
    if (pp.loop && typeof pp.loop === "object") Object.keys(pp.loop).slice(0, 80).forEach(function (k) { if (pp.loop[k] && k.length <= 40) out.loop[k] = true; });
    if (pp.pass && typeof pp.pass === "object") Object.keys(pp.pass).slice(0, 80).forEach(function (k) { var n = Math.floor(Number(pp.pass[k])); if (n >= 1 && n <= 9 && k.length <= 40 && !out.loop[k]) out.pass[k] = n; });
    return out;
  }
  /* fusion de deux copies : un passage fait le reste, le compteur le plus avancé gagne ; le point d'entrée est celui de la copie la plus récente (y) si elle en a un */
  function multPlanMerge(x, y) {
    x = multPlanClean(x); y = multPlanClean(y);
    if (!x || !y) return x || y;
    var out = { on: y.on, from: y.from || x.from, pass: {}, loop: {} };
    [x, y].forEach(function (o) { Object.keys(o.loop).forEach(function (k) { out.loop[k] = true; }); });
    [x, y].forEach(function (o) { Object.keys(o.pass).forEach(function (k) { if (!out.loop[k]) out.pass[k] = Math.max(out.pass[k] || 0, o.pass[k]); }); });
    return out;
  }
  function multClean(mem) {
    var out = { v: 1, f: {}, sc: null, done: [], gd: 0, c: 0 };
    if (!mem || typeof mem !== "object" || Array.isArray(mem)) return out;
    if (mem.f && typeof mem.f === "object") Object.keys(mem.f).forEach(function (k) {
      var m = /^(\d{1,2})x(\d{1,2})$/.exec(k), v = mem.f[k]; if (!m || !Array.isArray(v)) return;
      var a = +m[1], b = +m[2]; if (a < 1 || b > MULT_MAX || a > b) return;
      function num(i, cap) { var x = Math.floor(Number(v[i])); return x > 0 ? Math.min(cap, x) : 0; }
      out.f[k] = [num(0, 99), a === b ? num(1, 3) & 1 : num(1, 3), num(2, 1), num(3, 999), num(4, 999), num(5, 99999)];
    });
    if (typeof mem.sc === "number" && mem.sc >= 0 && mem.sc < MULT_SCENES && mem.sc === Math.floor(mem.sc)) out.sc = mem.sc;
    if (Array.isArray(mem.done)) mem.done.forEach(function (x) { if (typeof x === "string" && x && x.length <= 40 && out.done.indexOf(multRid(x)) < 0) out.done.push(multRid(x)); });
    out.done = out.done.slice(-MULT_DONE);
    if (typeof mem.gd === "number" && mem.gd > 0) out.gd = mem.gd;
    if (typeof mem.c === "number" && mem.c > 0) out.c = Math.min(1e9, Math.floor(mem.c));   /* séries comptées depuis le début */
    var pp = multPlanClean(mem.pp); if (pp) out.pp = pp;
    return out;
  }
  function multInfo(mem, a, b) {
    var f = (mem && mem.f && mem.f[multKey(a, b)]) || [0, 0, 0, 0, 0, 0], sq = a === b;
    return { n: f[0], o: f[1], fragile: !!f[2], asked: f[3], errors: f[4], day: f[5], seen: f[3] > 0,
      side: !!(f[1] & multBit(a, b)), mirror: sq ? !!(f[1] & 1) : !!(f[1] & (3 - multBit(a, b))),
      mastered: f[0] >= 2 && (sq ? true : f[1] === 3) };
  }
  /* état pour l'enseignant : "none" = pas travaillé, "ok" = maîtrisé, "review" = à revoir (vu sans être encore sûr, ou redevenu fragile) */
  function multState(mem, a, b) { var i = multInfo(mem, a, b); return !i.seen ? "none" : i.mastered && !i.fragile ? "ok" : "review"; }
  function multStats(mem) {
    var out = { pairs: 0, cells: 0, seen: 0, review: 0, total: MULT_MAX * MULT_MAX }, a, b, i;
    for (a = 1; a <= MULT_MAX; a++) for (b = a; b <= MULT_MAX; b++) {
      i = multInfo(mem, a, b);
      if (i.seen) out.seen += a === b ? 1 : 2;
      if (i.mastered) { out.pairs++; out.cells += a === b ? 1 : 2; }
      if (i.seen && (!i.mastered || i.fragile)) out.review += a === b ? 1 : 2;
    }
    return out;
  }
  /* Une série terminée : answers = [{a, b, ok, aid}] (a × b dans le sens affiché ou écrit ; ok = juste du premier coup ; aid = « Je m'aide » ouvert).
     Une série ne compte qu'une fois (roundId gardé dans done) ; plusieurs bonnes réponses au même fait dans la série ne comptent que pour une série.
     seen (série de la file de la tablette) = compteur c lu sur le serveur avant la série : MULT_DONE séries comptées depuis = impossible de savoir si elle
     l'a déjà été, elle n'est pas appliquée (old). Une série plus ancienne que la dernière série d'un fait l'ajoute aux comptes sans changer son jour ni sa fragilité.
     Renvoie {mem, fresh: paires maîtrisées par cette série, dup, old}. */
  function multApply(mem, roundId, answers, day, seen) {
    mem = multClean(mem);
    var rid = roundId ? multRid(roundId) : "";
    if (rid && mem.done.indexOf(rid) >= 0) return { mem: mem, fresh: [], dup: true };
    if (typeof seen === "number" && isFinite(seen) && mem.c - Math.max(0, Math.floor(seen)) >= MULT_DONE) return { mem: mem, fresh: [], dup: true, old: true };
    var dd = Math.max(0, Math.floor(Number(day) || 0));
    var agg = {}, fresh = [];
    (Array.isArray(answers) ? answers : []).forEach(function (x) {
      var a = Math.floor(Number(x && x.a)), b = Math.floor(Number(x && x.b));
      if (!(a >= 1 && a <= MULT_MAX && b >= 1 && b <= MULT_MAX)) return;
      var k = multKey(a, b), g = agg[k] || (agg[k] = { a: Math.min(a, b), b: Math.max(a, b), n: 0, e: 0, clean: 0, bits: 0 });
      g.n++;
      if (!x.ok) g.e++; else if (!x.aid) { g.clean = 1; g.bits |= multBit(a, b); }
    });
    Object.keys(agg).forEach(function (k) {
      var g = agg[k], f = (mem.f[k] || [0, 0, 0, 0, 0, 0]).slice(), was = multInfo(mem, g.a, g.b).mastered;
      f[3] = Math.min(999, f[3] + g.n); f[4] = Math.min(999, f[4] + g.e);
      if (g.clean) { f[0] = Math.min(99, f[0] + 1); f[1] |= g.bits; }
      if (dd >= f[5]) { if (g.e) f[2] = 1; else if (g.clean) f[2] = 0; f[5] = dd; }   /* série renvoyée en retard : ni le jour ni la fragilité ne reculent */
      mem.f[k] = f;
      if (!was && multInfo(mem, g.a, g.b).mastered) fresh.push(k);
    });
    if (rid) { mem.done.push(rid); if (mem.done.length > MULT_DONE) mem.done = mem.done.slice(-MULT_DONE); }
    mem.c = Math.min(1e9, mem.c + 1);
    return { mem: mem, fresh: fresh, dup: false };
  }
  /* Fusion de deux copies de la mémoire (copie gardée sur la tablette + copie du serveur) : rien n'est jamais perdu ni défait. */
  function multMerge(x, y) {
    x = multClean(x); y = multClean(y);
    var out = multClean(x);
    Object.keys(y.f).forEach(function (k) {
      var p = out.f[k], q = y.f[k];
      out.f[k] = !p ? q.slice() : [Math.max(p[0], q[0]), p[1] | q[1], p[5] > q[5] ? p[2] : q[5] > p[5] ? q[2] : Math.max(p[2], q[2]), Math.max(p[3], q[3]), Math.max(p[4], q[4]), Math.max(p[5], q[5])];
    });
    if (out.sc == null) out.sc = y.sc;
    y.done.forEach(function (id) { if (out.done.indexOf(id) < 0) out.done.push(id); });
    out.done = out.done.slice(-MULT_DONE); out.gd = Math.max(out.gd, y.gd); out.c = Math.max(out.c, y.c);
    var pp = multPlanMerge(x.pp, y.pp); if (pp) out.pp = pp; else delete out.pp;
    return out;
  }

  /* ----- Questions ----- */
  function multSay(a, b) { return (a === 1 ? "une" : words(a)) + " fois " + words(b); }
  /* propositions d'un produit : le voisin dans la table (le plus fréquent), l'addition à la place de la multiplication, « × 1 = 1 », ± 10, ± 1 */
  function multDistractors(a, b, k, rng) {
    var p = a * b, g1 = [], g2 = [], g3 = [], g4 = [], g5 = [], i;
    function ad(list, v) { if (v > 0 && v !== p && list.indexOf(v) < 0) list.push(v); }
    ad(g1, a * (b + 1)); ad(g1, a * (b - 1)); ad(g1, (a + 1) * b); ad(g1, (a - 1) * b);
    ad(g2, a + b); if (a === 1 || b === 1) ad(g2, 1);
    ad(g3, p + 10); ad(g3, p - 10); ad(g3, p + 1); ad(g3, p - 1); ad(g3, p + 2); ad(g3, p - 2);
    ad(g4, a * (b + 2)); ad(g4, a * (b - 2)); ad(g4, (a + 2) * b); ad(g4, (a - 2) * b);
    for (i = 1; i <= MULT_MAX; i++) { ad(g5, a * i); ad(g5, b * i); }
    var groups = [shuffle(g1, rng), shuffle(g2, rng), shuffle(g3, rng), shuffle(g4, rng), shuffle(g5, rng)], order = [0, 1, 0, 2, 3, 4], out = [], guard = 0;
    while (out.length < k && guard++ < 200) {
      var g = groups[order[guard % order.length]];
      while (g.length && out.indexOf(g[0]) >= 0) g.shift();
      if (g.length) out.push(g.shift());
    }
    return out;
  }
  function multProd(a, b, table, rng, bonus) {
    var p = a * b;
    return { type: "prod", a: a, b: b, p: p, table: table, answer: p, choices: shuffle([p].concat(multDistractors(a, b, 3, rng)), rng),
      text: a + MX + b + " = …", ask: "Touche le résultat.", say: multSay(a, b) + " ?", bonus: !!bonus, key: "p" + a + "x" + b };
  }
  /* le nombre qui manque : miss = "a" (… × b = p) ou "b" (a × … = p) */
  function multHole(a, b, miss, table, bonus) {
    var p = a * b, W = words;
    return { type: "hole", a: a, b: b, p: p, table: table, miss: miss, answer: miss === "a" ? a : b,
      text: (miss === "a" ? "…" : a) + MX + (miss === "b" ? "…" : b) + " = " + p, ask: "Touche le nombre qui manque.",
      say: miss === "b" ? (a === 1 ? "Une" : cap(W(a))) + " fois combien font " + W(p) + " ?" : "Combien de fois " + W(b) + " font " + W(p) + " ?",
      bonus: !!bonus, key: "h" + a + "x" + b + miss };
  }
  /* les deux nombres : pendant une table (table > 0), l'un des deux est celui de la table, et c'est dit ; en révision mélangée (table = 0), toute paire juste de 1 à 12 */
  function multPair(a, b, table, bonus) {
    var p = a * b, W = words;
    return { type: "pair", a: a, b: b, p: p, table: table, answer: null, text: "…" + MX + "… = " + p,
      ask: table ? "Touche les deux nombres. L’un des deux est " + table + "." : "Touche les deux nombres.",
      say: "Quelle multiplication fait " + W(p) + " ?" + (table ? " L’un des deux nombres est " + W(table) + "." : ""), bonus: !!bonus, key: "d" + p + "t" + table };
  }
  function cap(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  /* réponse à « les deux nombres » : ok = juste ; off = produit juste mais sans le nombre de la table (ni juste ni faux : on le dit gentiment) */
  function multCheck(q, x, y) {
    x = Math.floor(Number(x)); y = Math.floor(Number(y));
    var valid = x >= 1 && x <= MULT_MAX && y >= 1 && y <= MULT_MAX && x * y === q.p;
    var ok = valid && (!q.table || x === q.table || y === q.table);
    return { ok: ok, off: valid && !ok };
  }
  /* les n faits à demander d'abord : fragiles, puis jamais vus, puis vus sans être maîtrisés, puis les moins demandés (recall : les jamais vus passent en dernier) */
  function multPick(list, mem, n, rng, recall) {
    var scored = shuffle(list, rng).map(function (f, i) {
      var inf = multInfo(mem, f.a, f.b);
      return { f: f, i: i, k: inf.asked, r: inf.fragile ? 0 : !inf.seen ? (recall ? 7 : 1) : !inf.mastered ? 2 + Math.min(2, inf.n) : 6 };
    });
    scored.sort(function (x, y) { return x.r - y.r || x.k - y.k || x.i - y.i; });
    return scored.slice(0, n).map(function (x) { return x.f; });
  }
  /* sens à montrer pour le fait t × k : celui qui n'a pas encore été réussi ; sinon un sur deux */
  function multSide(mem, t, k, i) {
    if (t === k) return [t, k];
    var inf = multInfo(mem, t, k);
    if (inf.side && !inf.mirror) return [k, t];
    if (inf.mirror && !inf.side) return [t, k];
    return i % 2 ? [t, k] : [k, t];
  }
  /* Une série de l'étape `id` : mem = mémoire de l'élève (null en aperçu : tirage simple), cfg = settings.ce1.calcul.mult de l'enseignant.
     Les questions « bonus » (rappels) sont à la fin et ne comptent jamais dans le résultat de la série. */
  function multRound(id, mem, rng, cfg) {
    var lv = MULT_BY_ID[id]; if (!lv) throw new Error("niveau inconnu : mult:" + id);
    mem = multClean(mem);
    var T = lv.table, part = lv.part, qs = [], used = {}, on = multTables(cfg), before = on.slice(0, Math.max(0, on.indexOf(T)));
    if (on.indexOf(T) < 0) before = MULT_ORDER.slice(0, MULT_ORDER.indexOf(T)).filter(function (t) { return on.indexOf(t) >= 0; });
    function facts(tables) {
      var seen = {}, out = [];
      tables.forEach(function (t) { range(1, MULT_MAX).forEach(function (k) { var key = multKey(t, k); if (!seen[key] && !used[key]) { seen[key] = 1; out.push({ a: t, b: k }); } }); });
      return out;
    }
    function take(list) { list.forEach(function (f) { used[multKey(f.a, f.b)] = 1; }); return list; }
    if (part === "u") {
      shuffle(range(2, MULT_MAX), rng).slice(0, MULT_BASE).forEach(function (k, j) { qs.push(j % 2 ? multProd(k, 1, 1, rng) : multProd(1, k, 1, rng)); });
      return qs;
    }
    if (part === "a" || part === "b") {
      range(part === "a" ? 1 : 7, part === "a" ? 6 : 12).forEach(function (k) { qs.push(multProd(T, k, T, rng)); });
      return qs;
    }
    if (part === "r") {
      var mine = take(multPick(facts([T]), mem, 3, rng, true)), rest = take(multPick(facts(before.concat([T])), mem, MULT_REVIEW - mine.length, rng, true));
      var kinds = ["prod", "hole", "prod", "pair", "hole", "prod", "pair", "prod"], asked = {};
      shuffle(mine.concat(rest), rng).forEach(function (f, j) {
        var s = multSide(mem, f.a, f.b, j), kind = kinds[j % kinds.length];
        if (kind === "pair") { if (asked[f.a * f.b]) kind = "hole"; else asked[f.a * f.b] = 1; }   /* jamais deux fois « les deux nombres » pour le même produit */
        qs.push(kind === "prod" ? multProd(s[0], s[1], 0, rng) : kind === "hole" ? multHole(s[0], s[1], j % 4 < 2 ? "b" : "a", 0) : multPair(s[0], s[1], 0));
      });
      return qs;
    }
    shuffle(take(multPick(facts([T]), mem, MULT_BASE, rng)), rng).forEach(function (f, j) {
      var s = multSide(mem, T, f.b, j);
      qs.push(part === "c" ? multProd(s[0], s[1], T, rng) : part === "d" ? multHole(s[0], s[1], s[0] === T ? "b" : "a", T) : multPair(T, f.b, T));
    });
    /* rappels : les faits fragiles d'abord (toutes tables déjà vues), puis, au palier 2, des faits des tables d'avant */
    var fragile = [];
    Object.keys(mem.f).forEach(function (key) { var ab = key.split("x"); if (mem.f[key][2] && !used[key]) fragile.push({ a: +ab[0], b: +ab[1] }); });
    var bonus = take(shuffle(fragile, rng).slice(0, MULT_BONUS));
    if (part === "c" && bonus.length < MULT_BONUS) bonus = bonus.concat(take(multPick(facts(before), mem, MULT_BONUS - bonus.length, rng, true)));
    bonus.forEach(function (f, j) {
      var s = multSide(mem, f.a, f.b, j);
      qs.push(part === "c" ? multProd(s[0], s[1], 0, rng, true) : multHole(s[0], s[1], j % 2 ? "a" : "b", 0, true));
    });
    return qs;
  }
  /* ----- Scènes du puzzle : 15 illustrations ; chaque classe a son ordre au hasard, sans doublon tant qu'il en reste ----- */
  function multHash(s) { var h = 2166136261, i; s = String(s || ""); for (i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function sceneOk(n) { return typeof n === "number" && n >= 0 && n < MULT_SCENES && n === Math.floor(n); }
  /* scène d'un élève : celle qu'il a déjà (mémoire), sinon celle que l'enseignant lui a réservée, sinon une scène tirée de son identifiant */
  function multSceneOf(mem, reserved, sid) { return mem && sceneOk(mem.sc) ? mem.sc : sceneOk(reserved) ? reserved : multHash(sid) % MULT_SCENES; }
  function multSceneOrder(rng) { return shuffle(range(0, MULT_SCENES - 1), rng); }
  /* prochaine scène d'une classe : la première de son ordre parmi les moins utilisées (taken = scènes déjà prises, avec répétitions) */
  function multSceneNext(order, taken) {
    var ord = (Array.isArray(order) ? order : []).filter(sceneOk), count = {}, best = null;
    range(0, MULT_SCENES - 1).forEach(function (n) { if (ord.indexOf(n) < 0) ord.push(n); });
    (Array.isArray(taken) ? taken : []).forEach(function (n) { if (sceneOk(n)) count[n] = (count[n] || 0) + 1; });
    ord.forEach(function (n) { if (best == null || (count[n] || 0) < (count[best] || 0)) best = n; });
    return best;
  }
  /* exercice de multiplication donné par l'enseignant à un élève : settings.multGiven[élève] = {id, ts} ; fait quand la mémoire de l'élève le dit (gd ≥ ts) */
  function multGiven(all, sid, mem) {
    var g = all && typeof all === "object" && sid ? all[sid] : null;
    if (!g || typeof g !== "object" || !MULT_BY_ID[g.id] || !(Number(g.ts) > 0)) return null;
    return { id: g.id, ts: Number(g.ts), done: !!(mem && mem.gd >= Number(g.ts)) };
  }

  /* ===== Niveaux : calculer ===== */
  /* aid : see = les animaux sont dessinés · mental = il faut calculer dans sa tête (la bande des nombres reste disponible) */
  function nbSum(a, b) { return { a: a, b: b, answer: a + b }; }
  var ADDITION = [
    { id: "a1", label: "+1 et +2 (jusqu’à 10)", emoji: "🐣", aid: "see", cap: 10, gen: function (r) { var b = between(1, 2, r), a = between(0, 10 - b, r); return nbSum(a, b); } },
    { id: "a2", label: "Additions jusqu’à 10", emoji: "🐥", aid: "see", cap: 10, gen: function (r) { var total = between(6, 10, r), a = between(1, total - 1, r); return nbSum(a, total - a); } },
    { id: "a3", label: "Jusqu’à 10 dans ma tête", emoji: "🧠", aid: "mental", cap: 10, gen: function (r) { var a = between(0, 9, r), b = between(0, 10 - a, r); return nbSum(a, b); } },
    { id: "a4", label: "Pour arriver à 10", emoji: "🎯", aid: "see", cap: 10, hole: true, gen: function (r) { var a = between(0, 9, r); return { a: a, b: 10 - a, answer: 10 - a, total: 10 }; } },
    { id: "a5", label: "Les doubles", emoji: "👯", aid: "see", cap: 20, gen: function (r) { var a = between(1, 10, r); return nbSum(a, a); } },
    { id: "a6", label: "Jusqu’à 20, sans passer la dizaine", emoji: "🪜", aid: "mental", cap: 20, gen: function (r) { var a = between(10, 18, r), b = between(1, 9 - (a % 10), r); return nbSum(a, b); } },
    { id: "a7", label: "Passer la dizaine", emoji: "🌉", aid: "mental", cap: 20, gen: function (r) { var a = between(6, 9, r), b = between(11 - a, 9, r); return nbSum(a, b); } },
    { id: "a8", label: "Dizaines et unités", emoji: "🏔️", aid: "mental", cap: 100, gen: function (r) {
      var t = between(1, 8, r);
      if (rnd(r) < 0.5) return nbSum(t * 10, between(1, 10 - t, r) * 10);   /* dizaines entières : 20 + 30 */
      var u = between(1, 8, r);
      return nbSum(t * 10 + u, between(1, 9 - u, r)); } }   /* dizaines + unités sans retenue : 34 + 5 */
  ];
  function nbSub(a, b) { return { a: a, b: b, answer: a - b }; }
  var SOUSTRACTION = [
    { id: "s1", label: "−1 et −2 (jusqu’à 10)", emoji: "🐾", aid: "see", cap: 10, gen: function (r) { var b = between(1, 2, r), a = between(b, 10, r); return nbSub(a, b); } },
    { id: "s2", label: "Soustractions jusqu’à 10", emoji: "🦒", aid: "see", cap: 10, gen: function (r) { var a = between(6, 10, r), b = between(1, a - 1, r); return nbSub(a, b); } },
    { id: "s3", label: "Jusqu’à 20, sans passer la dizaine", emoji: "🪜", aid: "mental", cap: 20, gen: function (r) { var a = between(11, 19, r), b = between(1, a % 10, r); return nbSub(a, b); } },
    { id: "s4", label: "Passer la dizaine", emoji: "🌉", aid: "mental", cap: 20, gen: function (r) { var a = between(11, 18, r), b = between(a % 10 + 1, 9, r); return nbSub(a, b); } },
    { id: "s5", label: "Combien d’écart ?", emoji: "↔️", aid: "see", cap: 20, gen: function (r) { var d = between(1, 5, r), b = between(5, 15, r); return nbSub(b + d, b); } }
  ];

  var LEVELS = { nombres: NOMBRES, addition: ADDITION, soustraction: SOUSTRACTION };

  /* ===== Un animal par étape, du plus lent au plus rapide : plus l'étape validée est haute, plus l'animal court vite =====
     kmh = vitesse de course maximale approximative (arrondie), affichée « environ » sur la carte. */
  var ANIMAUX = {
    nombres: [
      ["🐌", "l’escargot", 0.05], ["🐢", "la tortue", 0.5], ["🦔", "le hérisson", 7], ["🐭", "la souris", 13], ["🐓", "la poule", 14], ["🐖", "le cochon", 17],
      ["🐄", "la vache", 25], ["🐕", "le chien", 30], ["🐑", "le mouton", 35], ["🐘", "l’éléphant", 40], ["🐻", "l’ours", 50], ["🐇", "le lapin", 56],
      ["🦒", "la girafe", 60], ["🐎", "le cheval", 88], ["🐆", "le guépard", 110]],
    addition: [
      ["🐜", "la fourmi", 1], ["🐿️", "l’écureuil", 20], ["🦛", "l’hippopotame", 30], ["🐈", "le chat", 48], ["🦊", "le renard", 50], ["🦓", "le zèbre", 65],
      ["🦘", "le kangourou", 70], ["🦁", "le lion", 80]],
    soustraction: [
      ["🐊", "le crocodile", 17], ["🦏", "le rhinocéros", 50], ["🐺", "le loup", 60], ["🐪", "le chameau", 65], ["🦌", "le cerf", 70]]
  };
  Object.keys(LEVELS).forEach(function (act) {
    LEVELS[act].forEach(function (lv, i) { var a = ANIMAUX[act][i]; lv.animal = { e: a[0], nom: a[1], kmh: a[2] }; });
  });
  /* Les identifiants historiques gardent leurs animaux et leurs résultats. */
  var smallNumbers = { id: "n0", label: "Nombres de 0 à 5", pool: range(0, 5), allowed: range(0, 5), choices: 6,
    animal: { e: "🐞", nom: "la coccinelle" } };
  var smallAddition = { id: "a0", label: "Additions jusqu’à 5", aid: "see", cap: 5,
    gen: function (r) { var a = between(0, 4, r); return nbSum(a, between(1, 5 - a, r)); },
    animal: { e: "🐛", nom: "la chenille" } };
  var smallSubtraction = { id: "s0", label: "Soustractions jusqu’à 5", aid: "see", cap: 5,
    gen: function (r) { var a = between(1, 5, r); return nbSub(a, between(1, a, r)); },
    animal: { e: "🐸", nom: "la grenouille" } };
  var earlyDoubles = { id: "ad10", label: "Les doubles jusqu’à 10", aid: "see", cap: 10,
    gen: function (r) { var a = between(1, 5, r); return nbSum(a, a); },
    animal: { e: "🦋", nom: "le papillon" } };
  NOMBRES.unshift(smallNumbers); ADDITION.unshift(smallAddition); ADDITION.push(earlyDoubles); SOUSTRACTION.unshift(smallSubtraction);

  var MISSION = ["n0", "a0", "n1", "a1", "a2", "ad10", "a3", "a4",
    "n2", "s0", "s1", "s2", "n3", "a6", "s3", "a5", "a7", "s4", "s5"];
  var decades = ["d20", "d30", "d40", "d50", "n6", "n7", "n8", "n9"];
  var sumAnimals = ["🐝", "🦆", "🦢", "🦙", "🦍", "🦧", "🦫", "🦅"];
  var subAnimals = ["🐟", "🐠", "🐙", "🦀", "🦭", "🐬", "🐋", "🦈"];
  decades.forEach(function (id, i) {
    var lo = 20 + i * 10, hi = lo + 9, aid = "ap" + lo, sid = "sp" + lo;
    if (i === 4) MISSION.push("n4", "n5");
    MISSION.push(id, aid, sid);
    ADDITION.push({ id: aid, label: "Ajouter de " + lo + " à " + hi + ", sans changer de dizaine", aid: "mental", cap: hi, minChoice: lo,
      gen: function (r) { var a = between(lo, hi - 1, r); return nbSum(a, between(1, hi - a, r)); },
      animal: { e: sumAnimals[i], nom: ["l’abeille", "le canard", "le cygne", "le lama", "le gorille", "l’orang-outan", "le léopard", "l’aigle"][i] } });
    SOUSTRACTION.push({ id: sid, label: "Enlever de " + lo + " à " + hi + ", sans changer de dizaine", aid: "mental", cap: hi, minChoice: lo,
      gen: function (r) { var a = between(lo + 1, hi, r); return nbSub(a, between(1, a - lo, r)); },
      animal: { e: subAnimals[i], nom: ["le poisson", "le poisson tropical", "la pieuvre", "le crabe", "le phoque", "le dauphin", "la baleine", "le requin"][i] } });
  });
  MISSION.splice(MISSION.indexOf("sp30") + 1, 0, "ac30", "sc30");
  ADDITION.push({ id: "ac30", label: "Passer de 20 à 30 en ajoutant", aid: "mental", cap: 39, minChoice: 20,
    gen: function (r) { var a = between(22, 29, r); return nbSum(a, between(31 - a, 9, r)); },
    animal: { e: "🦉", nom: "le hibou" } });
  SOUSTRACTION.push({ id: "sc30", label: "Repasser sous 30 en enlevant", aid: "mental", cap: 39, minChoice: 20,
    gen: function (r) { var a = between(31, 38, r); return nbSub(a, between(a - 29, 9, r)); },
    animal: { e: "🐧", nom: "le manchot" } });
  MISSION.push("n10", "n11", "a8");

  var REQUIRED = ["n0", "n2", "a0", "s0", "n1", "a2", "s2"];
  var MISSION_STEPS = MISSION.map(function (id) {
    var act = { n: "nombres", d: "nombres", a: "addition", s: "soustraction" }[id.charAt(0)];
    return { act: act, id: id };
  });

  /* Parcours des élèves du Calcul (docs/pedagogie-calcul, lot C) : « boucle par palier ». Un parcours = les activités allumées, dans l'ordre.
     Sans parcours (ou parcours égal à Écouter › Addition › Soustraction) : la mission ne change pas.
     « Écouter » reste en premier quand il est allumé : un calcul attend que ses nombres soient reconnus. */
  var PATH_ACTS = ["nombres", "addition", "soustraction"];
  /* Activités à ajouter dans la boucle (10/12/2026, demandé par Gabriel : entraînement au point d'étape de janvier, avant dans la Lecture) :
     🧩 Je résous, ⚖️ Je compare, 📏 Je place. Les questions et les règles (questions par série, erreurs permises) sont dans exo-data.js (ZooExo.XACTS, xaBuild, xaRule,
     réglage settings.xact) ; ici : un animal par niveau et le plus grand nombre utilisé (cap), qui range le niveau dans le premier palier dont les nombres vont jusque-là.
     Résultats rangés par le serveur comme les autres étapes : progress.levels["resous:ajout"] (migration 20261219). */
  var PATH_EXTRA = ["resous", "compare", "place", "echecs", "cubes", "voisin", "dizaines", "doigts"];
  /* Activités du cahier de maths (19/12/2026, docs/cahier-maths/avancement.md) : 🧊 Je lis les cubes, 👫 Je trouve le voisin, 🔟 Je décompose (un nombre).
     Une étape par domaine de nombres (celui d'un palier d'« Écouter ») : lo…hi = nombres montrés, cap = hi range l'étape dans le palier de ses nombres (xPalier).
     Questions et écrans : calcul/cahier-maths.js (CalcCahier). Jamais dans le parcours par défaut : l'enseignant les ajoute.
     Côté serveur, ces étapes sont rangées sous « addition » (comme les tables « x… ») : identifiants « qc… », « qv… », « qd… », wire() / unwire(). Aucune migration. */
  var CAHIER_ACTS = { cubes: "qc", voisin: "qv", dizaines: "qd" };
  var CAHIER_DOMS = [[0, 5], [0, 10], [11, 16], [17, 20], [20, 29], [30, 39], [40, 49], [50, 59], [60, 69], [70, 79], [80, 89], [90, 99]];
  var CAHIER_ANIMALS = {
    cubes: [["🐛", "la chenille"], ["🐝", "l’abeille"], ["🐸", "la grenouille"], ["🐥", "le poussin"], ["🦆", "le canard"], ["🦢", "le cygne"], ["🦉", "la chouette"], ["🦇", "la chauve-souris"], ["🐿️", "l’écureuil"], ["🦊", "le renard"], ["🐺", "le loup"], ["🦅", "l’aigle"]],
    voisin: [["🐠", "le poisson"], ["🐟", "la sardine"], ["🐡", "le poisson-globe"], ["🦐", "la crevette"], ["🦀", "le crabe"], ["🦞", "le homard"], ["🐙", "la pieuvre"], ["🦑", "le calmar"], ["🐬", "le dauphin"], ["🦈", "le requin"], ["🐳", "la baleine"], ["🐋", "le cachalot"]],
    dizaines: [["🐨", "le koala"], ["🐼", "le panda"], ["🦘", "le kangourou"], ["🦙", "le lama"], ["🦒", "la girafe"], ["🐘", "l’éléphant"], ["🦏", "le rhinocéros"], ["🦁", "le lion"]]
  };
  function cahierLevels(act) {
    var out = [];
    CAHIER_DOMS.forEach(function (d) {
      var lo = d[0], hi = d[1], label;
      if (act === "cubes") { lo = Math.max(1, lo); label = "Les cubes, de " + lo + " à " + hi; }   /* zéro cube ne se montre pas */
      else if (act === "voisin") label = "Le voisin, de " + lo + " à " + hi;
      else { if (hi < 29) return; lo = lo + 1; label = "Dizaines et unités, de " + lo + " à " + hi; }   /* deux écritures différentes : à partir de 21, sans les dizaines entières */
      var a = CAHIER_ANIMALS[act][out.length];
      out.push({ id: CAHIER_ACTS[act] + hi, label: label, lo: lo, hi: hi, cap: hi, cahier: act, animal: { e: a[0], nom: a[1] } });
    });
    return out;
  }
  var CHESS = [
    ["reperage", "Se repérer sur l’échiquier", "🦉", "la chouette"],
    ["traversee", "Fais traverser ton pion !", "🦦", "la loutre"], ["placement", "Placer les pièces", "🐿️", "l’écureuil"],
    ["tour", "La tour", "🦫", "le castor"], ["fou", "Le fou", "🦜", "le perroquet"],
    ["dame", "La dame", "🦁", "le lion"], ["roi", "Le roi", "🐻", "l’ours"],
    ["pion", "Le pion", "🐧", "le manchot"], ["cavalier", "Le cavalier", "🦓", "le zèbre"]
  ].map(function (v) { return { id: v[0], label: v[1], animal: { e: v[2], nom: v[3] } }; });
  function chessClean(list, explicit) {
    var ids = CHESS.map(function (v) { return v.id; }), keep = [];
    if (Array.isArray(list)) list.forEach(function (id) { if (ids.indexOf(id) >= 0 && keep.indexOf(id) < 0) keep.push(id); });
    if (!keep.length) return ids;
    // Le parcours complet enregistré avant la traversée reste un parcours complet.
    if (!explicit && keep.join() === ids.filter(function (id) { return id !== "traversee"; }).join()) return ids;
    return keep;
  }
  var XLEVELS = {
    echecs: CHESS,
    resous: [
      { id: "ajout", label: "Problèmes : on ajoute, jusqu’à 10", cap: 10, animal: { e: "🐒", nom: "le singe" } },
      { id: "retrait", label: "Problèmes : on enlève, jusqu’à 10", cap: 10, animal: { e: "🦝", nom: "le raton laveur" } },
      { id: "tout", label: "Problèmes : combien en tout ? jusqu’à 20", cap: 20, animal: { e: "🦜", nom: "le perroquet" } },
      { id: "manque", label: "Problèmes : combien en manque-t-il ?", cap: 20, animal: { e: "🐙", nom: "la pieuvre" } },
      { id: "ecart", label: "Problèmes : de plus, de moins", cap: 20, animal: { e: "🐬", nom: "le dauphin" } }],
    compare: [
      { id: "c10", label: "Le plus grand, jusqu’à 10", cap: 10, animal: { e: "🐞", nom: "la coccinelle" } },
      { id: "c20", label: "Le plus grand, jusqu’à 20", cap: 20, animal: { e: "🐝", nom: "l’abeille" } },
      { id: "c40", label: "Le plus grand, jusqu’à 40", cap: 39, animal: { e: "🦋", nom: "le papillon" } },
      { id: "c99", label: "Le plus grand : 13 ou 31 ? jusqu’à 99", cap: 99, animal: { e: "🦚", nom: "le paon" } }],
    place: [
      { id: "l10", label: "La ligne des nombres, de 0 à 10", cap: 10, animal: { e: "🐠", nom: "le poisson" } },
      { id: "l20", label: "La ligne des nombres, de 0 à 20", cap: 20, animal: { e: "🦀", nom: "le crabe" } },
      { id: "lx", label: "La ligne des nombres, de 10 à 50", cap: 50, animal: { e: "🦈", nom: "le requin" } },
      { id: "l100", label: "La ligne des nombres, de 10 en 10 jusqu’à 100", cap: 100, animal: { e: "🐳", nom: "la baleine" } }],
    cubes: cahierLevels("cubes"), voisin: cahierLevels("voisin"), dizaines: cahierLevels("dizaines"),
    /* 🖐️ Je reconnais un nombre sur les doigts (25/12/2026, docs/numeration-gs/avancement.md), version CP : quatre étapes rangées elles aussi sous
       « addition » (« qg5 », « qg5f », « qg10 », « qg10f » ; wire / unwire), jamais dans le parcours par défaut. flash = étape « coup d'œil » : les mains se
       cachent après ce délai (ms), « Revoir » libre. Questions : ZooGSData.doigtsQs ; écran : calcul/doigts.js. Pas dans CAHIER_ACTS : ces étapes ne sont
       pas un « exercice donné » (le serveur n'en connaît pas la liste, lab_teacher_assign). En GS, l'activité est une étape du parcours des nombres
       (gs-data.js) : dans un parcours GS réglé, le bloc « doigts » porte ces étapes-là (gradeBands), jamais les étapes « qg… ». */
    doigts: [
      { id: "qg5", label: "Les doigts, de 1 à 5", lo: 1, hi: 5, cap: 5, animal: { e: "🦎", nom: "le lézard" } },
      { id: "qg5f", label: "Les doigts, de 1 à 5, d’un coup d’œil", lo: 1, hi: 5, cap: 5, flash: 2500, animal: { e: "🦔", nom: "le hérisson" } },
      { id: "qg10", label: "Les doigts, de 1 à 10", lo: 1, hi: 10, cap: 10, animal: { e: "🦛", nom: "l’hippopotame" } },
      { id: "qg10f", label: "Les doigts, de 1 à 10, d’un coup d’œil", lo: 1, hi: 10, cap: 10, flash: 3500, animal: { e: "🐊", nom: "le crocodile" } }]
  };
  PATH_EXTRA.forEach(function (a) { XLEVELS[a].forEach(function (lv) { lv.x = true; lv.animal.kmh = null; }); });
  /* niveaux proposés d'une activité ajoutée : tous, sauf ceux que l'enseignant a éteints (settings.xact[act].off ; tout éteindre = tout rallumer, comme ZooExo.xaCfgClean) */
  function xLevels(activity, xcfg) {
    var list = XLEVELS[activity] || [], off = xcfg && xcfg[activity] && Array.isArray(xcfg[activity].off) ? xcfg[activity].off : [];
    var on = list.filter(function (lv) { return off.indexOf(lv.id) < 0; });
    return (on.length ? on : list).map(function (lv) { return lv.id; });
  }
  /* palier d'un niveau ajouté : le premier dont les nombres reconnus vont jusqu'à son plus grand nombre (sinon le dernier) */
  function xPalier(cap) {
    var pals = paliers(), top = -1;
    for (var i = 0; i < pals.length; i++) {
      var info = levelInfo("nombres", pals[i].id);
      if (info && info.allowed) top = Math.max(top, Math.max.apply(null, info.allowed));
      if (top >= cap) return i;
    }
    return pals.length - 1;
  }
  function pathClean(steps) {
    var out = [];
    (Array.isArray(steps) ? steps : []).forEach(function (a) { if ((PATH_ACTS.indexOf(a) >= 0 || PATH_EXTRA.indexOf(a) >= 0 || a === MULT_ACT) && out.indexOf(a) < 0) out.push(a); });
    if (!out.length) return null;
    var i = out.indexOf("nombres"); if (i > 0) { out.splice(i, 1); out.unshift("nombres"); }
    return out;
  }
  /* parcours d'un élève : le sien, sinon celui de sa classe ; null = mission habituelle */
  function pathFor(paths, studentId, classId, keepExplicitDefault, grade) {
    paths = paths && typeof paths === "object" ? paths : {};
    var e = (studentId && paths.students && paths.students[studentId]) || (classId && paths.classes && paths.classes[classId]) || null;
    var steps = e && pathClean(e.steps || e);
    /* les tables de multiplication sont du CE1 : pour un élève de CP ou de GS, le bloc est ignoré (un parcours « habituel + tables » reste le parcours habituel,
       dans l'ordre de la mission ; un parcours qui n'avait que les tables redevient le programme habituel de son niveau) */
    /* Exception (moteur des progressions indépendantes) : un élève de CP dont le parcours À LUI porte les tables les travaille en parallèle,
       à chaque palier de son parcours (cpMult). Les tables du parcours de sa classe restent ignorées pour lui (classe à plusieurs niveaux). */
    var own = !!(studentId && paths.students && paths.students[studentId]), cpMult = grade === "cp" && own && !!steps && steps.indexOf(MULT_ACT) >= 0 && steps.length > 1;
    if (steps && !cpMult && (grade ? grade !== "ce1" : !keepExplicitDefault) && steps.indexOf(MULT_ACT) >= 0) { steps = steps.filter(function (a) { return a !== MULT_ACT; }); if (!steps.length) steps = null; }
    if (cpMult) { steps.cpMult = true; steps.per = ZP ? ZP.quotaFor(paths.perPass, studentId, classId, MULT_ACT) : 1; }
    if (steps && steps.indexOf("echecs") >= 0) steps.chess = chessClean(e.chess, e.chessV === 2);
    var out = steps && (keepExplicitDefault || steps.join() !== PATH_ACTS.join()) ? steps : null;
    /* boucle propre à UN élève pour UN palier (fiche élève › « Modifier », CP seulement) : elle gagne pour ce palier, les autres ne changent pas */
    var by = grade === "cp" ? byStepFor(paths, studentId, out || PATH_ACTS) : null;
    if (by && !cpMult) Object.keys(by).forEach(function (k) { by[k] = by[k].filter(function (a) { return a !== MULT_ACT; }); if (!by[k].length) delete by[k]; });
    if (by && !Object.keys(by).length) by = null;
    if (by) { if (!out) { out = PATH_ACTS.slice(); out.plain = true; } out.by = by; }
    /* GS et CE1 : même réglage, par palier du niveau (clés "gs:r2", "ce1:c100") ; sans parcours réglé, les autres paliers gardent le programme du niveau
       (GS : les nombres ; CE1 : les nombres et les tables de multiplication) */
    var usual = grade === "ce1" ? ["nombres", MULT_ACT] : ["nombres"];
    var bb = grade === "gs" || grade === "ce1" ? bandLoopsFor(paths, studentId, grade, out || usual) : null;
    if (bb) { if (!out) { out = usual; out.plain = true; } out.byBand = bb; }
    return out;
  }
  /* settings.calcPaths.byStep = { students: { élève: { "cp:palier": [activités] } } } ; nettoyé ici pour l'élève et l'enseignant.
     Les échecs ne se règlent que dans le parcours complet (le serveur vérifie ce parcours) : ils gardent leur place dans le palier qui les porte. */
  function stepLoopClean(list, base) {
    var st = pathClean(list); if (!st) return null;
    var chess = (base || []).indexOf("echecs") >= 0;
    st = st.filter(function (a) { return a !== "echecs"; });
    if (chess) st.splice(Math.min(st.length, Math.max(0, (Array.isArray(list) ? list : []).indexOf("echecs"))), 0, "echecs");
    if ((base || []).indexOf("nombres") >= 0 && st.indexOf("nombres") < 0) st.unshift("nombres");   /* « Écouter » ouvre le palier : un calcul attend ses nombres */
    var i = st.indexOf("nombres"); if (i > 0) { st.splice(i, 1); st.unshift("nombres"); }
    return st.length ? st : null;
  }
  function bandLoopsFor(paths, studentId, grade, base) {
    var src = paths && paths.byStep && paths.byStep.students && studentId && paths.byStep.students[studentId], out = null;
    if (!src || typeof src !== "object") return null;
    Object.keys(src).forEach(function (k) {
      var m = /^(gs|ce1):([a-z0-9]{1,8})$/.exec(k), st = m && m[1] === grade && Array.isArray(src[k]) ? stepLoopClean(src[k], base) : null;
      if (st) { out = out || {}; out[m[2]] = st; }
    });
    return out;
  }
  function byStepFor(paths, studentId, base) {
    var src = paths && paths.byStep && paths.byStep.students && studentId && paths.byStep.students[studentId], out = null;
    if (!src || typeof src !== "object") return null;
    paliers().forEach(function (pal, pi) {
      var st = Array.isArray(src["cp:" + pal.id]) ? stepLoopClean(src["cp:" + pal.id], pi === 0 ? base : base.filter(function (a) { return a !== "echecs"; })) : null;
      if (st) { out = out || {}; out[pal.id] = st; }
    });
    return out;
  }
  /* activités d'un palier : la boucle propre à l'élève pour ce palier, sinon celles du parcours */
  function loopAt(path, pal) { return (path.by && path.by[pal.id]) || path; }
  function palierOf(act, id) {
    var pals = paliers();
    if (XLEVELS[act]) return act === "echecs" ? 0 : xPalier(levelInfo(act, id).cap);
    for (var i = 0; i < pals.length; i++) if (pals[i].steps.some(function (st) { return st.act === act && st.id === id; })) return i;
    return -1;
  }
  /* étapes de la mission dans l'ordre d'un parcours : palier après palier, activité après activité */
  function pathSteps(path) {
    if (!path) return MISSION_STEPS;
    var out = [];
    /* tables en parallèle (CP) : à la place du bloc dans chaque palier, les prochaines étapes des tables (quota par passage), puis le reste « à poursuivre ».
       C'est la répartition prévue pour un élève qui commence au premier palier ; la mission, elle, suit ses passages réels (multSide). */
    var mlv = path.cpMult ? multLevels(path.mcfg) : [], mi = 0, mq = path.cpMult ? Math.max(1, path.per || 1) : 0;
    paliers().forEach(function (pal, pi) {
      var own = path.by && path.by[pal.id];
      if (!own && path.plain) { pal.steps.forEach(function (st) { out.push(st); }); return; }   /* palier non modifié d'un parcours habituel : l'ordre de la mission */
      (own || path).forEach(function (a) {
        if (a === MULT_ACT) { for (var q = 0; q < mq && mi < mlv.length; q++, mi++) out.push({ act: a, id: mlv[mi], side: true, slot: pal.id }); }
        else if (a === "echecs") { if (pi === 0) chessClean(path.chess, true).forEach(function (id) { out.push({ act: a, id: id }); }); }
        else if (XLEVELS[a]) XLEVELS[a].forEach(function (lv) { if (xPalier(lv.cap) === pi) out.push({ act: a, id: lv.id }); });
        else pal.steps.forEach(function (st) { if (st.act === a) out.push(st); });
      });
    });
    for (; mi < mlv.length; mi++) out.push({ act: MULT_ACT, id: mlv[mi], side: true, suite: true });
    return out;
  }
  /* Tables en parallèle : où en est la progression propre de l'élève. next = prochaine étape à jouer (une révision « pas encore l'heure » est passée),
     left = étapes jouables maintenant, done / total = étapes faites sur les étapes proposées, wait = il ne reste que des révisions à attendre. */
  function multAside(progress, path, now) {
    var ids = multLevels(path && path.mcfg), out = { ids: ids, next: null, left: 0, done: 0, total: ids.length, wait: false };
    ids.forEach(function (id) {
      if (stepDone(progress, MULT_ACT, id)) { out.done++; return; }
      if (multStepState(progress, id, now) === "wait") return;
      out.left++; if (!out.next) out.next = id;
    });
    out.wait = !out.next && out.done < out.total;
    return out;
  }
  /* carte de progression des tables (même forme que les autres progressions indépendantes) */
  function multCard(progress, path, now) {
    var s = multAside(progress, path, now), seen = 0;
    s.ids.forEach(function (id) { if (((progress || {})[MULT_ACT + ":" + id] || {}).r >= 1 || stepDone(progress, MULT_ACT, id)) seen++; });
    return { total: s.total, done: s.done, seen: seen, next: s.next ? s.ids.indexOf(s.next) : -1, nextId: s.next, ready: s.total > 0, wait: s.wait, left: s.left };
  }
  /* palier d'entrée des tables pour un élève qui ne l'a pas encore : celui de sa première étape du CP pas encore réussie ("+" = tout est fait) */
  function multFrom(settings, progress, path, xcfg) {
    var from = "+", pals = paliers();
    if (!path || !path.cpMult) return from;
    settings = settings || {}; progress = progress || {};
    pathSteps(path).some(function (step) {
      if (step.act === MULT_ACT || missionLevels(step.act, settings[step.act], path, xcfg).indexOf(step.id) < 0) return false;
      if ((progress[step.act + ":" + step.id] || {}).ok >= 1) return false;
      var pi = palierOf(step.act, step.id); from = pals[Math.max(0, pi)].id; return true;
    });
    return from;
  }
  function missionLevels(activity, enabled, path, xcfg) {
    if (activity === MULT_ACT) return path && path.cpMult ? multLevels(path.mcfg) : [];   /* tables en parallèle d'un élève de CP ; au CE1, les étapes viennent du niveau (ce1Steps) */
    if (path && path.by) {   /* boucles par palier : une étape est proposée si son palier porte l'activité */
      var pals = paliers(), base = activity === "echecs" ? (path.indexOf("echecs") >= 0 ? chessClean(path.chess, true) : []) : XLEVELS[activity] ? xLevels(activity, xcfg) : missionLevels(activity, enabled, null, xcfg);
      return base.filter(function (id) { var pi = palierOf(activity, id); return pi >= 0 && loopAt(path, pals[pi]).indexOf(activity) >= 0; });
    }
    if (XLEVELS[activity]) return path && path.indexOf(activity) >= 0 ? (activity === "echecs" ? chessClean(path.chess, true) : xLevels(activity, xcfg)) : [];
    if (path && path.indexOf(activity) < 0) return [];
    var configured = Array.isArray(enabled) && enabled.length > 0;
    var selected = configured ? levelsOf(activity, enabled) : null;
    return MISSION_STEPS.filter(function (step) {
      return step.act === activity && (!selected || selected.indexOf(step.id) >= 0 || isRequired(step.id));
    }).map(function (step) { return step.id; });
  }
  function isRequired(id) { return REQUIRED.indexOf(id) >= 0; }
  /* Paliers de nombres : chaque étape d'écoute ouvre un palier, suivi des calculs placés après elle dans la mission (Pédagogie du Calcul, docs/pedagogie-calcul) */
  function paliers() {
    var out = [];
    MISSION_STEPS.forEach(function (step) {
      if (step.act === "nombres" || !out.length) out.push({ id: step.id, steps: [] });
      out[out.length - 1].steps.push({ act: step.act, id: step.id });
    });
    return out;
  }
  /* Point de départ (modes Simple et Expert, lot 2) : start = { nombres: "étape", calcul: "activité:étape" }, posé par le positionnement de l'élève
     ou par « −1 / +1 » de l'enseignant. Deux échelles lues dans l'ordre du parcours de l'élève : « nombres » (étapes d'écoute) et « calcul »
     (additions et soustractions). Les étapes d'une échelle placées AVANT son départ sont sautées : ni proposées, ni validées, ni effacées
     (une étape déjà réussie reste réussie et rejouable). Un départ inconnu du parcours est ignoré. */
  var LADDERS = { nombres: ["nombres"], calcul: ["addition", "soustraction"] };
  function ladder(steps, goal) {
    var acts = LADDERS[goal] || [], out = (steps || []).filter(function (st) { return acts.indexOf(st.act) >= 0; });
    /* CE1 : le parcours n'a ni addition ni soustraction, l'échelle « calcul » est celle des tables (clé « mult:x2a ») */
    if (goal === "calcul" && !out.length) out = (steps || []).filter(function (st) { return st.act === MULT_ACT; });
    return out;
  }
  function startSkips(steps, start) {
    var out = {};
    if (!start || typeof start !== "object") return out;
    Object.keys(LADDERS).forEach(function (goal) {
      var want = typeof start[goal] === "string" ? start[goal] : "", list = ladder(steps, goal), at = -1;
      if (!want) return;
      list.forEach(function (st, i) { if (at < 0 && (goal === "nombres" ? st.id === want : st.act + ":" + st.id === want)) at = i; });
      for (var i = 0; i < at; i++) out[list[i].act + ":" + list[i].id] = true;
    });
    return out;
  }
  /* « −1 » de l'enseignant sur une étape déjà réussie : start.again = { "act:id": réussites au moment du geste }.
     L'étape est à rejouer tant qu'elle n'a pas une réussite de plus ; l'ancienne réussite reste enregistrée (rien n'est effacé). */
  function toRedo(start, progress, key) {
    var a = start && start.again && typeof start.again === "object" ? start.again[key] : null;
    return typeof a === "number" && a >= 1 && (((progress || {})[key] || {}).ok || 0) <= a;
  }
  function mission(settings, progress, path, xcfg, now, start) {
    settings = settings || {}; progress = progress || {}; path = path || null;
    var offered = {};
    Object.keys(LEVELS).concat(PATH_EXTRA).concat([MULT_ACT]).forEach(function (act) { offered[act] = missionLevels(act, settings[act], path, xcfg); });
    var known = {};
    NOMBRES.forEach(function (level) {
      if ((progress["nombres:" + level.id] || {}).ok >= 1) level.allowed.forEach(function (n) { known[n] = true; });
    });
    var knowsTo16 = range(0, 16).every(function (n) { return known[n]; });
    function ready(step) {
      if (step.act === "nombres" || XLEVELS[step.act]) return true;   /* une activité ajoutée est déjà rangée dans le palier de ses nombres */
      if (path && (path.by ? !pathSteps(path).some(function (x) { return x.act === "nombres"; }) : path.indexOf("nombres") < 0)) return true;   /* « Écouter » éteint par l'enseignant : les calculs n'attendent plus les nombres */
      if (step.act === "soustraction" && !knowsTo16) return false;
      var level = levelInfo(step.act, step.id), low = level.minChoice || 0;
      var needed = range(low, level.cap);
      if (low) needed = range(0, 9).concat(needed);
      return needed.every(function (n) { return known[n]; });
    }
    var steps = pathSteps(path).filter(function (step) { return offered[step.act].indexOf(step.id) >= 0; });
    var skip = startSkips(steps, start);
    /* nombres des étapes d'écoute sautées par le point de départ : tenus pour connus, sinon les calculs suivants attendraient pour toujours */
    NOMBRES.forEach(function (level) { if (skip["nombres:" + level.id]) level.allowed.forEach(function (n) { known[n] = true; }); });
    knowsTo16 = range(0, 16).every(function (n) { return known[n]; });
    var next = null, blocked = false, replay = [];
    /* Tables en parallèle (progression indépendante) : à chaque palier, à la place du bloc, le passage du jour = les prochaines étapes des tables
       (quota par passage path.per). Un passage fait (pp.loop) n'est jamais reproposé ; rien n'est rattrapé avant le palier d'entrée (pp.from) ;
       quand tous les paliers sont faits, les tables se poursuivent seules (« à poursuivre »). La progression des tables n'est jamais réécrite ici. */
    var side = path && path.cpMult ? multAside(progress, path, now) : null, pals = side ? paliers() : [], pp = side ? multPlanClean(path.pp) || { on: false, from: "", pass: {}, loop: {} } : null;
    var from = -1, slots = {}, out;
    if (side) {
      var f = pp.on && pp.from ? pp.from : multFrom(settings, progress, path, xcfg);
      from = pals.length; pals.forEach(function (p, i) { if (p.id === f) from = i; });
      side.ids.forEach(function (id) { if (stepDone(progress, MULT_ACT, id)) replay.push({ act: MULT_ACT, id: id }); });
    }
    steps.forEach(function (step) {
      if (step.act === MULT_ACT) {
        if (!side || step.suite || slots[step.slot]) return;
        slots[step.slot] = true;
        var pi = -1; pals.forEach(function (p, i) { if (p.id === step.slot) pi = i; });
        if (pi < from || next || !side.next) return;
        var ps = ZP ? ZP.passState(pp, step.slot, path.per, side.left) : { done: !!pp.loop[step.slot], count: 0, need: 1 };
        if (!ps.done) next = { act: MULT_ACT, id: side.next, side: true, pass: { key: step.slot, n: ps.count + 1, of: ps.need, quota: Math.max(1, path.per || 1) } };
        return;
      }
      var done = (progress[step.act + ":" + step.id] || {}).ok >= 1 && !toRedo(start, progress, step.act + ":" + step.id);
      if (!done && skip[step.act + ":" + step.id]) return;   /* avant le point de départ : sautée, jamais validée */
      if (!ready(step)) { blocked = true; return; }
      if (done) replay.push(step);
      else if (!next) next = step;
    });
    if (side && !next && side.next) next = { act: MULT_ACT, id: side.next, side: true, suite: true };   /* le parcours du CP est fini (ou attend) : les tables continuent */
    out = { next: next, replay: replay, blocked: blocked, skipped: Object.keys(skip) };
    if (side) out.side = { act: MULT_ACT, done: side.done, total: side.total, left: side.left, wait: side.wait, from: from };
    return out;
  }

  /* Le parcours choisit la séquence ; le niveau fournit les étapes pour chaque activité.
     Les IDs et les règles de réussite des exercices restent ceux de leur catalogue d’origine. */
  function gradeSteps(grade, settings, path, xcfg, native) {
    if (grade !== "gs" && grade !== "ce1") return pathSteps(path).filter(function (step) { return missionLevels(step.act, (settings || {})[step.act], path, xcfg).indexOf(step.id) >= 0; });
    native = native || [];
    if (!path) return native.slice();
    var steps = [];
    gradeBands(grade, settings, path, xcfg, native).forEach(function (b) { steps = steps.concat(b.steps); });
    return steps;
  }
  /* paliers d'un parcours GS ou CE1 : [{ key, steps }] dans l'ordre ; key = "r2" (GS, nombres jusqu'à…) ou l'étape de nombres du CE1 ("c100").
     Un palier suit sa boucle propre (path.byBand[key], fiche élève › « Modifier ») sinon celle du parcours. */
  function gradeBands(grade, settings, path, xcfg, native) {
    native = native || [];
    var keys = {}, hasMult = false;   /* CE1 : un palier porte la clé de son étape de nombres ("c100") ; un palier qui n'a qu'une table, celle de sa table ("x7") */
    native.forEach(function (step, i) {
      var band = step.band == null ? i : step.band;
      if (step.act === MULT_ACT) { hasMult = true; if (keys[band] == null) keys[band] = { id: "x" + levelInfo(MULT_ACT, step.id).table, weak: true }; }
      else if (keys[band] == null || keys[band].weak) keys[band] = { id: step.id };
    });
    function keyOf(i) { return grade === "gs" ? "r" + (i + 1) : keys[i] ? keys[i].id : "b" + i; }
    var cpBands = paliers(), byBand = [], bands = 0, out = [], own = (path && path.byBand) || null;
    /* GS : dans un parcours RÉGLÉ (classe ou élève), les étapes « sur les doigts » forment leur propre bloc « doigts » : il ne les reçoit que s'il le porte.
       Programme habituel (aucun parcours, ou seulement une boucle propre à un palier) : elles restent à leur place parmi les nombres. */
    var split = grade === "gs" && !!path && !path.plain;
    if (!path) { path = hasMult ? ["nombres", MULT_ACT] : ["nombres"]; }
    var acts = path.slice();
    if (own) Object.keys(own).forEach(function (k) { own[k].forEach(function (a) { if (acts.indexOf(a) < 0) acts.push(a); }); });
    acts.chess = path.chess;   /* liste neutre (sans boucle par palier) pour lire les étapes de chaque activité */
    function loopOf(i) { return (own && own[keyOf(i)]) || path; }   /* boucle d'un palier : la sienne (fiche › « Modifier »), sinon le parcours */
    function add(band, act, step) {
      if (!byBand[band]) byBand[band] = {};
      if (!byBand[band][act]) byBand[band][act] = [];
      byBand[band][act].push(step); bands = Math.max(bands, band + 1);
    }
    /* étapes du niveau : les nombres (GS, CE1) dans le bloc « Écouter », les tables de multiplication du CE1 dans le bloc « Multiplication » */
    native.forEach(function (step, i) {
      var slot = step.act === MULT_ACT ? MULT_ACT : (split && step.slot) || "nombres";
      if (acts.indexOf(slot) >= 0) add(step.band == null ? i : step.band, slot, step);
    });
    acts.filter(function (act) { return act !== "nombres" && act !== MULT_ACT && !(grade === "gs" && act === "doigts"); }).forEach(function (act) {
      var ids = missionLevels(act, (settings || {})[act], acts, xcfg);
      ids.forEach(function (id) {
        var band = act === "echecs" ? 0 : XLEVELS[act] ? xPalier(levelInfo(act, id).cap) : cpBands.findIndex(function (p) { return p.steps.some(function (step) { return step.act === act && step.id === id; }); });
        /* Une étape est jouée si la boucle du palier où elle est rangée porte son activité.
           GS (25/12/2026) : une activité du parcours GÉNÉRAL (classe ou élève) est rangée au palier de ses nombres (gsBand), où elle attend ; la boucle
           de CE palier décide (l'enseignant l'y voit et peut l'y retirer ; modifier un autre palier n'y change rien).
           Une activité que seul un palier réglé à la main ajoute (fiche › « Modifier », pour un élève) reste dans ce palier, comme avant :
           c'est le choix explicite de l'enseignant, il en voit les étapes dans l'éditeur. */
        var asked = Math.max(0, band);
        bands = Math.max(bands, asked + 1);   /* même nombre de paliers qu'avant, étape jouée ou non */
        if (grade === "gs" && act !== "echecs" && path.indexOf(act) >= 0) band = Math.max(0, gsBand(levelInfo(act, id), asked)); else band = asked;
        if (loopOf(band).indexOf(act) >= 0) add(band, act, { act: act, id: id });
      });
    });
    for (var i = 0; i < bands; i++) {
      var b = { key: keyOf(i), steps: [] };
      loopOf(i).forEach(function (act) { if (byBand[i] && byBand[i][act]) b.steps = b.steps.concat(byBand[i][act]); });
      out.push(b);
    }
    return out;
  }
  /* GS (25/12/2026, docs/numeration-gs/avancement.md) : une étape du CP ajoutée au parcours d'un élève de GS est rangée dans le premier palier GS
     dont les nombres couvrent tous ceux qu'elle utilise, zéro compris (paliers 1–3, 1–5, puis 0–10 : le zéro n'arrive qu'au troisième).
     Avant, elle prenait le rang de son palier du CP : « Additions jusqu'à 5 » tombait au palier 1–3, les additions jusqu'à 10 au palier 1–5,
     « 9 − 2 » avant la fin des nombres jusqu'à 9. Une étape qui dépasse 10 reste après les paliers de GS, dans l'ordre du CP (rien n'est retiré). */
  var GS_SPANS = [[1, 3], [1, 5], [0, 10]];
  function gsBand(level, cpBand) {
    var lo = level && level.lo != null ? level.lo : (level && level.minChoice) || 0, hi = level && level.cap != null ? level.cap : 99;
    for (var i = 0; i < GS_SPANS.length; i++) if (lo >= GS_SPANS[i][0] && hi <= GS_SPANS[i][1]) return i;
    return Math.max(GS_SPANS.length, cpBand);
  }
  function gradeMission(grade, settings, progress, path, xcfg, native, gsProgress, now, start) {
    if (grade !== "gs" && grade !== "ce1") return mission(settings, progress, path, xcfg, now, start);
    progress = progress || {}; gsProgress = gsProgress || {};
    var next = null, replay = [], waited = false, all = [], bandOf = {};
    if (!path) all = (native || []).slice();
    else gradeBands(grade, settings, path, xcfg, native).forEach(function (b, i) { b.steps.forEach(function (st) { all.push(st); bandOf[st.act + ":" + st.id] = i; }); });
    var skip = startSkips(all, start);
    /* GS : un calcul écrit (addition, soustraction) attend que les nombres de son palier et des précédents soient acquis, comme au CP où un calcul
       attend ses nombres ; sans le bloc des nombres dans le parcours, il n'attend rien (choix de l'enseignant). Étape sautée par le départ = acquise.
       Au-delà de 10 (nombres que le parcours de GS ne travaille pas), il attend que l'élève ait réussi les étapes « Écouter » du CP qui couvrent ses nombres
       (élève venu du CP), sinon son passage au niveau CP : rien n'est retiré ni effacé, l'étape déjà réussie reste acquise. */
    var open = [], known = {};   /* open[i] = toutes les étapes de nombres des paliers 0…i sont validées (ou sautées par le départ) */
    if (grade === "gs" && path && all.some(function (st) { return st.act === "gs" && !st.slot; })) {
      var left = [];
      all.forEach(function (st) { if (st.act === "gs" && !st.slot && !(gsProgress[st.id] || {}).val && !skip["gs:" + st.id]) { var b = bandOf["gs:" + st.id] || 0; left[b] = (left[b] || 0) + 1; } });
      for (var k = 0, sum = 0; k < 40; k++) { sum += left[k] || 0; open[k] = sum === 0; }
      NOMBRES.forEach(function (level) { if ((progress["nombres:" + level.id] || {}).ok >= 1) level.allowed.forEach(function (n) { known[n] = true; }); });
    }
    function gsReady(step) {
      if (!open.length || (step.act !== "addition" && step.act !== "soustraction")) return true;
      var b = bandOf[step.act + ":" + step.id] || 0, lv = levelInfo(step.act, step.id) || {};
      if (!open[Math.min(b, GS_SPANS.length - 1)]) return false;
      return b < GS_SPANS.length || range(Math.max(11, lv.minChoice || 0), lv.cap == null ? 99 : lv.cap).every(function (n) { return known[n]; });
    }
    all.forEach(function (step) {
      if (step.act === "gs" ? (gsProgress[step.id] || {}).val : (progress[step.act + ":" + step.id] || {}).ok >= 1 && !toRedo(start, progress, step.act + ":" + step.id)) { replay.push(step); return; }
      if (skip[step.act + ":" + step.id]) return;   /* avant le point de départ : sautée, jamais validée */
      if (!gsReady(step)) { waited = true; return; }
      if (step.act === MULT_ACT) {
        /* « Je révise » : une série jouée suffit pour continuer (jamais de boucle bloquante) ; pas encore l'heure = la mission continue sans elle */
        var st = multStepState(progress, step.id, now);
        if (st === "played") { replay.push(step); return; }
        if (st === "wait") return;
      }
      if (!next) next = step;
    });
    return { next: next, replay: replay, blocked: !next && waited, skipped: Object.keys(skip) };
  }

  function animalOf(activity, id) { var l = levelInfo(activity, id); return l ? l.animal : null; }
  /* Étapes visibles pour l'élève : celles déjà réussies + la suivante (jamais les autres). enabled = ordre choisi par l'enseignant. */
  function visibleLevels(activity, enabled, levels) {
    var list = levelsOf(activity, enabled), out = [], i;
    var next = false;   /* toute étape réussie reste visible (même après un trou dans l'ordre), plus la première pas encore réussie */
    for (i = 0; i < list.length; i++) {
      if (((levels || {})[activity + ":" + list[i]] || {}).ok) out.push(list[i]);
      else if (!next) { out.push(list[i]); next = true; }
    }
    return out;
  }
  /* Animal le plus rapide déjà éclos (toutes activités confondues), ou null */
  function topAnimal(levels) {
    var best = null;
    Object.keys(LEVELS).forEach(function (act) {
      LEVELS[act].forEach(function (lv) { if (((levels || {})[act + ":" + lv.id] || {}).ok >= 1 && lv.animal.kmh != null && (!best || lv.animal.kmh > best.kmh)) best = lv.animal; });
    });
    return best;
  }
  /* Niveaux ouverts par défaut (l'enseignant les règle) : tout pour les nombres, le début de l'addition et de la soustraction */
  var DEFAULT_LEVELS = {
    nombres: NOMBRES.slice(1).map(function (l) { return l.id; }),
    addition: ["a1", "a2", "a3", "a4"],
    soustraction: ["s1", "s2"]
  };
  /* Étapes ajoutées après coup : un enseignant qui avait déjà réglé l'ordre (liste sans ces étapes) les reçoit à leur place,
     juste après `after` (comme withVoy2() du Zoo de Lecture). Le repère `mark` est enregistré avec la liste par l'espace enseignant :
     ensuite, ses choix (étapes décochées) sont respectés. */
  var ADDED = { nombres: [{ ids: ["d20", "d30", "d40", "d50"], after: "n3", before: "n4", mark: "v2" }] };
  function withAdded(activity, list) {
    var out = list.slice();
    (ADDED[activity] || []).forEach(function (a) {
      if (out.indexOf(a.mark) >= 0 || a.ids.some(function (id) { return out.indexOf(id) >= 0; })) return;
      var i = out.indexOf(a.after), j = out.indexOf(a.before);
      if (i >= 0) out.splice.apply(out, [i + 1, 0].concat(a.ids));
      else if (j >= 0) out.splice.apply(out, [j, 0].concat(a.ids));
    });
    return out;
  }
  function marks(activity) { return (ADDED[activity] || []).map(function (a) { return a.mark; }); }
  /* Étapes ouvertes : la liste de l'enseignant (complétée par les étapes ajoutées), sinon l'ordre par défaut ; identifiants inconnus retirés */
  function levelsOf(activity, enabled) {
    if (XLEVELS[activity]) return XLEVELS[activity].map(function (lv) { return lv.id; });
    return (enabled && enabled.length ? withAdded(activity, enabled) : DEFAULT_LEVELS[activity] || []).filter(function (id) { return levelInfo(activity, id); });
  }
  function levelInfo(activity, id) {
    var list = LEVELS[activity] || [], i;
    for (i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    if (activity === "nombres") for (i = 0; i < CE1_NOMBRES.length; i++) if (CE1_NOMBRES[i].id === id) return CE1_NOMBRES[i];
    if (activity === MULT_ACT) return MULT_BY_ID[id] || null;
    if (activity === FAITS_ACT) { var fu = root.ZooFaits && root.ZooFaits.UNIT[id]; return fu ? { id: id, label: fu.label, faits: true } : null; }
    list = XLEVELS[activity] || [];
    for (i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  /* Propositions d'un calcul : confusions fréquentes (mauvaise opération, ±1, un des deux nombres, ±10) */
  function calcDistractors(op, q, cap, k, rng, min) {
    min = min || 0;
    var g1 = [], g2 = [], g3 = [], g4 = [], g5 = [], ans = q.answer, i;
    if (op === "addition") { add(g1, Math.abs(q.a - q.b), cap, ans); } else { add(g1, q.a + q.b, cap, ans); }
    add(g2, ans - 1, cap, ans); add(g2, ans + 1, cap, ans);
    add(g3, q.a, cap, ans); add(g3, q.b, cap, ans);
    add(g4, ans - 2, cap, ans); add(g4, ans + 2, cap, ans); add(g4, ans - 10, cap, ans); add(g4, ans + 10, cap, ans);
    for (i = min; i <= cap; i++) add(g5, i, cap, ans);
    var groups = [g1, g2, g3, g4, g5].map(function (g) {
      return shuffle(g.filter(function (n) { return n >= min; }), rng);
    });
    var order = [1, 0, 2, 1, 3, 4], out = [], guard = 0;
    while (out.length < k && guard++ < 500) {
      var g = groups[order[guard % order.length]];
      while (g.length && out.indexOf(g[0]) >= 0) g.shift();
      if (g.length) out.push(g.shift());
    }
    return out;
  }

  /* ===== Questions ===== */
  function nombresQuestion(level, rng, avoid) {
    var n = pick(level.pool, rng), tries = 0;
    while (avoid && avoid.indexOf(n) >= 0 && tries++ < 20) n = pick(level.pool, rng);
    var choices = shuffle([n].concat((level.ce1 ? bigDistractors : numberDistractors)(n, level.allowed, level.choices - 1, rng)), rng);
    return { type: "nombres", level: level.id, answer: n, choices: choices, say: words(n), key: "n" + n };
  }
  function calcQuestion(op, level, rng, avoid) {
    var q = level.gen(rng), tries = 0, key = function (x) { return x.a + (op === "addition" ? "+" : "-") + x.b; };
    while (avoid && avoid.indexOf(key(q)) >= 0 && tries++ < 20) q = level.gen(rng);
    var sign = op === "addition" ? "+" : "−", sayOp = op === "addition" ? "plus" : "moins", text, say;
    if (level.hole) {
      text = q.a + " + ? = " + q.total; say = words(q.a) + " plus combien pour faire " + words(q.total) + " ?";
    } else {
      text = q.a + " " + sign + " " + q.b; say = words(q.a) + " " + sayOp + " " + words(q.b) + " ?";
    }
    var choices = shuffle([q.answer].concat(calcDistractors(op, q, level.cap, 3, rng, level.minChoice)), rng);
    return { type: op, level: level.id, a: q.a, b: q.b, total: q.total || null, hole: !!level.hole, answer: q.answer, choices: choices, text: text, say: say,
             aid: level.aid, key: key(q) };
  }
  /* Contenu d'une étape modifié par l'enseignant (Pédagogie du Calcul › Contenu des exercices, lot D) : settings.calcItems["activité:étape"] =
     {nums:[3, 7…]} pour Écouter, {calcs:["3+2", "9-4"…]} pour les calculs. Sans contenu : tirage habituel. */
  var ITEMS_MAX = 60;
  function parseCalc(activity, text) {
    var m = /^\s*(\d{1,3})\s*([+\-\u2212])\s*(\d{1,3})\s*$/.exec(String(text)); if (!m) return null;
    var a = +m[1], b = +m[3], plus = m[2] === "+";
    if (plus !== (activity === "addition")) return null;
    if (plus ? a + b > 200 : a < b) return null;
    return { a: a, b: b, key: a + (plus ? "+" : "-") + b };
  }
  function itemsClean(activity, levelId, items) {
    var level = levelInfo(activity, levelId); if (!level || !items || typeof items !== "object") return null;
    var out = [], seen = {};
    if (activity === "nombres") {
      (Array.isArray(items.nums) ? items.nums : []).forEach(function (v) {
        var n = typeof v === "number" ? v : /^\s*\d{1,4}\s*$/.test(String(v)) ? +v : NaN;
        if (n >= 0 && n <= (level.ce1 ? 1000 : 100) && n === Math.floor(n) && !seen[n] && out.length < ITEMS_MAX) { seen[n] = 1; out.push(n); }
      });
      return out.length ? { nums: out } : null;
    }
    (Array.isArray(items.calcs) ? items.calcs : []).forEach(function (t) { var c = parseCalc(activity, t); if (c && !seen[c.key] && out.length < ITEMS_MAX) { seen[c.key] = 1; out.push(c.key); } });
    return out.length ? { calcs: out } : null;
  }
  /* ce que le Zoo propose sans modification : tous les nombres de l'étape, ou les calculs possibles (60 au plus, toujours les mêmes) */
  function autoItems(activity, levelId) {
    var level = levelInfo(activity, levelId); if (!level) return null;
    if (activity === "nombres") return { nums: level.allowed.slice(0, ITEMS_MAX) };
    var r = seeded(7), seen = {}, list = [], i, q, k;
    for (i = 0; i < 600; i++) { q = level.gen(r); k = q.a + (activity === "addition" ? "+" : "-") + q.b; if (!seen[k]) { seen[k] = 1; list.push({ a: q.a, b: q.b, k: k }); } }
    list.sort(function (x, y) { return x.a - y.a || x.b - y.b; });
    if (list.length > ITEMS_MAX) { var step = list.length / ITEMS_MAX; list = range(0, ITEMS_MAX - 1).map(function (j) { return list[Math.floor(j * step)]; }); }
    return { calcs: list.map(function (x) { return x.k; }) };
  }
  function customLevel(activity, level, items) {
    var c = itemsClean(activity, level.id, items), lv = {}, k; if (!c) return level;
    for (k in level) if (Object.prototype.hasOwnProperty.call(level, k)) lv[k] = level[k];
    if (activity === "nombres") {
      lv.pool = c.nums; lv.allowed = level.allowed.concat(c.nums.filter(function (n) { return level.allowed.indexOf(n) < 0; })).sort(function (a, b) { return a - b; });
      return lv;
    }
    var list = c.calcs.map(function (t) { return parseCalc(activity, t); }), cap = level.cap, low = level.minChoice || 0;
    list.forEach(function (x) { var ans = level.hole ? x.b : activity === "addition" ? x.a + x.b : x.a - x.b; cap = Math.max(cap, x.a, x.b, x.a + (activity === "addition" ? x.b : 0)); if (ans < low) low = 0; });
    lv.cap = cap; lv.minChoice = low;
    lv.gen = function (r) { var x = pick(list, r); return level.hole ? { a: x.a, b: x.b, answer: x.b, total: x.a + x.b } : activity === "addition" ? nbSum(x.a, x.b) : nbSub(x.a, x.b); };
    return lv;
  }
  /* Une série : `count` questions, sans répéter la même question tant que le niveau le permet */
  function makeRound(activity, levelId, count, rng, items) {
    var level = levelInfo(activity, levelId);
    if (!level) throw new Error("niveau inconnu : " + activity + ":" + levelId);
    if (items) level = customLevel(activity, level, items);
    var out = [], used = [], i, q;
    for (i = 0; i < count; i++) {
      q = activity === "nombres" ? nombresQuestion(level, rng, used.map(function (k) { return +k.slice(1); })) : calcQuestion(activity, level, rng, used);
      used.push(q.key); out.push(q);
    }
    return out;
  }
  /* Niveau suggéré : le premier niveau ouvert qui n'est pas encore réussi (levels = progression serveur) */
  function suggestLevel(activity, enabled, levels) {
    var list = levelsOf(activity, enabled), i;
    for (i = 0; i < list.length; i++) if (!((levels || {})[activity + ":" + list[i]] || {}).ok) return list[i];
    return list[list.length - 1] || null;
  }
  /* Statut d'un niveau d'après le compteur serveur `ok` (séries réussies) : 0 = à travailler, 1 = réussi, 2+ = maîtrisé */
  function status(entry) {
    if (!entry || !entry.r) return "new";
    return entry.ok >= 2 ? "mastered" : entry.ok >= 1 ? "done" : "todo";
  }

  root.CalcEngine = {
    words: words, seeded: seeded, shuffle: shuffle, numberDistractors: numberDistractors, calcDistractors: calcDistractors,
    mission: mission, ladder: ladder, startSkips: startSkips, toRedo: toRedo, gradeSteps: gradeSteps, gradeBands: gradeBands, gsBand: gsBand, GS_SPANS: GS_SPANS, gradeMission: gradeMission, missionLevels: missionLevels, isRequired: isRequired, paliers: paliers, stepLoopClean: stepLoopClean, palierOf: palierOf, loopAt: loopAt, itemsClean: itemsClean, autoItems: autoItems, parseCalc: parseCalc, chessClean: chessClean, PATH_ACTS: PATH_ACTS, PATH_EXTRA: PATH_EXTRA, CAHIER_ACTS: CAHIER_ACTS, XLEVELS: XLEVELS, xLevels: xLevels, xPalier: xPalier, pathClean: pathClean, pathFor: pathFor, pathSteps: pathSteps,
    CE1: { nombres: CE1_NOMBRES, review: CE1_REVIEW }, ce1Levels: ce1Levels, ce1Mission: ce1Mission, bigDistractors: bigDistractors,
    MULT: { act: MULT_ACT, order: MULT_ORDER, max: MULT_MAX, levels: MULT_LEVELS, scenes: MULT_SCENES, base: MULT_BASE, reviewDays: MULT_REVIEW_DAYS },
    multTables: multTables, multStepsOf: multStepsOf, multLevels: multLevels, ce1Steps: ce1Steps, wire: wire, unwire: unwire, clientKey: clientKey, clientLevels: clientLevels, stamp: stamp,
    multSide: multAside, multCard: multCard, multFrom: multFrom, multPlanClean: multPlanClean, multPlanMerge: multPlanMerge, multStepState: multStepState, stepDone: stepDone, multKey: multKey, multClean: multClean, multInfo: multInfo, multState: multState, multStats: multStats, multApply: multApply, multMerge: multMerge,
    multRound: multRound, multCheck: multCheck, multDistractors: multDistractors, multSceneOf: multSceneOf, multSceneOrder: multSceneOrder, multSceneNext: multSceneNext, multGiven: multGiven,
    LEVELS: LEVELS, DEFAULT_LEVELS: DEFAULT_LEVELS, levelInfo: levelInfo, levelsOf: levelsOf, marks: marks, animalOf: animalOf, visibleLevels: visibleLevels, topAnimal: topAnimal, makeRound: makeRound, suggestLevel: suggestLevel, status: status
  };
  if (typeof module !== "undefined" && module.exports) module.exports = root.CalcEngine;
})(typeof window !== "undefined" ? window : this);
