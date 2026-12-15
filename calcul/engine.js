/* Zoo de Calcul — moteur de questions (laboratoire privé). Pur : aucune page, aucun réseau ; testable sous Node (tools/test_calcul_engine.js).
   Fournit : nombre en lettres, distracteurs pédagogiques, niveaux de reconnaissance de nombres, d'additions et de soustractions. */
(function (root) {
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
  var PATH_EXTRA = ["resous", "compare", "place", "echecs"];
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
      { id: "l100", label: "La ligne des nombres, de 10 en 10 jusqu’à 100", cap: 100, animal: { e: "🐳", nom: "la baleine" } }]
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
    (Array.isArray(steps) ? steps : []).forEach(function (a) { if ((PATH_ACTS.indexOf(a) >= 0 || PATH_EXTRA.indexOf(a) >= 0) && out.indexOf(a) < 0) out.push(a); });
    if (!out.length) return null;
    var i = out.indexOf("nombres"); if (i > 0) { out.splice(i, 1); out.unshift("nombres"); }
    return out;
  }
  /* parcours d'un élève : le sien, sinon celui de sa classe ; null = mission habituelle */
  function pathFor(paths, studentId, classId, keepExplicitDefault, grade) {
    paths = paths && typeof paths === "object" ? paths : {};
    var e = (studentId && paths.students && paths.students[studentId]) || (classId && paths.classes && paths.classes[classId]) || null;
    var steps = e && pathClean(e.steps || e);
    if (steps && steps.indexOf("echecs") >= 0) steps.chess = chessClean(e.chess, e.chessV === 2);
    var out = steps && (keepExplicitDefault || steps.join() !== PATH_ACTS.join()) ? steps : null;
    /* boucle propre à UN élève pour UN palier (fiche élève › « Modifier », CP seulement) : elle gagne pour ce palier, les autres ne changent pas */
    var by = grade === "cp" ? byStepFor(paths, studentId, out || PATH_ACTS) : null;
    if (by) { if (!out) { out = PATH_ACTS.slice(); out.plain = true; } out.by = by; }
    /* GS et CE1 : même réglage, par palier du niveau (clés "gs:r2", "ce1:c100") ; sans parcours réglé, les autres paliers gardent les nombres du niveau */
    var bb = grade === "gs" || grade === "ce1" ? bandLoopsFor(paths, studentId, grade, out || ["nombres"]) : null;
    if (bb) { if (!out) { out = ["nombres"]; out.plain = true; } out.byBand = bb; }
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
    paliers().forEach(function (pal, pi) {
      var own = path.by && path.by[pal.id];
      if (!own && path.plain) { pal.steps.forEach(function (st) { out.push(st); }); return; }   /* palier non modifié d'un parcours habituel : l'ordre de la mission */
      (own || path).forEach(function (a) {
        if (a === "echecs") { if (pi === 0) chessClean(path.chess, true).forEach(function (id) { out.push({ act: a, id: id }); }); }
        else if (XLEVELS[a]) XLEVELS[a].forEach(function (lv) { if (xPalier(lv.cap) === pi) out.push({ act: a, id: lv.id }); });
        else pal.steps.forEach(function (st) { if (st.act === a) out.push(st); });
      });
    });
    return out;
  }
  function missionLevels(activity, enabled, path, xcfg) {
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
  function mission(settings, progress, path, xcfg) {
    settings = settings || {}; progress = progress || {}; path = path || null;
    var offered = {};
    Object.keys(LEVELS).concat(PATH_EXTRA).forEach(function (act) { offered[act] = missionLevels(act, settings[act], path, xcfg); });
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
    var next = null, blocked = false, replay = [];
    steps.forEach(function (step) {
      var done = (progress[step.act + ":" + step.id] || {}).ok >= 1;
      if (!ready(step)) { blocked = true; return; }
      if (done) replay.push(step);
      else if (!next) next = step;
    });
    return { next: next, replay: replay, blocked: blocked };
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
    function keyOf(i) { return grade === "gs" ? "r" + (i + 1) : native[i] ? native[i].id : "b" + i; }
    var cpBands = paliers(), byBand = [], bands = 0, out = [], own = (path && path.byBand) || null;
    if (!path) { path = ["nombres"]; }
    var acts = path.slice();
    if (own) Object.keys(own).forEach(function (k) { own[k].forEach(function (a) { if (acts.indexOf(a) < 0) acts.push(a); }); });
    acts.chess = path.chess;   /* liste neutre (sans boucle par palier) pour lire les étapes de chaque activité */
    function add(band, act, step) {
      if (!byBand[band]) byBand[band] = {};
      if (!byBand[band][act]) byBand[band][act] = [];
      byBand[band][act].push(step); bands = Math.max(bands, band + 1);
    }
    if (acts.indexOf("nombres") >= 0) native.forEach(function (step, i) { add(step.band == null ? i : step.band, "nombres", step); });
    acts.filter(function (act) { return act !== "nombres"; }).forEach(function (act) {
      var ids = missionLevels(act, (settings || {})[act], acts, xcfg);
      ids.forEach(function (id) {
        var band = act === "echecs" ? 0 : XLEVELS[act] ? xPalier(levelInfo(act, id).cap) : cpBands.findIndex(function (p) { return p.steps.some(function (step) { return step.act === act && step.id === id; }); });
        add(Math.max(0, band), act, { act: act, id: id });
      });
    });
    for (var i = 0; i < bands; i++) {
      var b = { key: keyOf(i), steps: [] };
      ((own && own[b.key]) || path).forEach(function (act) { if (byBand[i] && byBand[i][act]) b.steps = b.steps.concat(byBand[i][act]); });
      out.push(b);
    }
    return out;
  }
  function gradeMission(grade, settings, progress, path, xcfg, native, gsProgress) {
    if (grade !== "gs" && grade !== "ce1") return mission(settings, progress, path, xcfg);
    progress = progress || {}; gsProgress = gsProgress || {};
    var next = null, replay = [];
    gradeSteps(grade, settings, path, xcfg, native).forEach(function (step) {
      if (step.act === "gs" ? (gsProgress[step.id] || {}).val : (progress[step.act + ":" + step.id] || {}).ok >= 1) replay.push(step);
      else if (!next) next = step;
    });
    return { next: next, replay: replay, blocked: false };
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
    mission: mission, gradeSteps: gradeSteps, gradeBands: gradeBands, gradeMission: gradeMission, missionLevels: missionLevels, isRequired: isRequired, paliers: paliers, stepLoopClean: stepLoopClean, palierOf: palierOf, loopAt: loopAt, itemsClean: itemsClean, autoItems: autoItems, parseCalc: parseCalc, chessClean: chessClean, PATH_ACTS: PATH_ACTS, PATH_EXTRA: PATH_EXTRA, XLEVELS: XLEVELS, xLevels: xLevels, xPalier: xPalier, pathClean: pathClean, pathFor: pathFor, pathSteps: pathSteps,
    CE1: { nombres: CE1_NOMBRES, review: CE1_REVIEW }, ce1Levels: ce1Levels, ce1Mission: ce1Mission, bigDistractors: bigDistractors,
    LEVELS: LEVELS, DEFAULT_LEVELS: DEFAULT_LEVELS, levelInfo: levelInfo, levelsOf: levelsOf, marks: marks, animalOf: animalOf, visibleLevels: visibleLevels, topAnimal: topAnimal, makeRound: makeRound, suggestLevel: suggestLevel, status: status
  };
  if (typeof module !== "undefined" && module.exports) module.exports = root.CalcEngine;
})(typeof window !== "undefined" ? window : this);
