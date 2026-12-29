/* Exercices : données partagées entre le Zoo élève (zoo-connecte.html) et l'espace enseignant (enseignants.html).
   Source unique : sons à reconnaître, syllabes, mots, textes que la voix lit mal, et exoAuto() = la liste « automatique » d'un son
   (ce que le Zoo propose tant que l'enseignant n'a rien choisi). Syntaxe ES2018 pour rester lisible par Safari 12 (iPad iOS 12). */
(function () {
  /* Graphèmes à reconnaître et à prononcer, par son : [id, "graphèmes séparés par des virgules", texte à dire]
     (les voix de synthèse disent souvent le nom de la lettre : on leur donne une syllabe proche du son) */
  var LISTEN_ITEMS = [
    ["voy", "a", "a"], ["voy", "e", "euh"], ["voy", "i", "i"], ["voy", "o", "o"], ["voy", "u", "u"], ["voy2", "é", "et"], ["voy2", "è", "est"],
    ["l", "l", "leu"], ["f", "f", "feu"], ["ch", "ch", "cheu"], ["s", "s", "seu"], ["m", "m", "meu"], ["r", "r", "reu"], ["n", "n", "neu"],
    ["v", "v", "veu"], ["j", "j", "jeu"], ["z", "z", "zeu"], ["p", "p", "peu"], ["t", "t", "teu"], ["c", "c", "keu"], ["b", "b", "beu"],
    ["d", "d", "deu"], ["g", "g", "gueu"], ["ou", "ou", "ou"], ["au", "au,eau", "o"], ["on", "on,om", "on"], ["oi", "oi", "oua"],
    ["an", "an,am", "an"], ["en", "en,em", "an"], ["ai", "ai,ei,ê,et", "est"], ["er", "er,ez,es", "et"], ["fr", "fr", "freu"], ["fr", "pr", "preu"],
    ["fl", "fl", "fleu"], ["fl", "pl", "pleu"], ["in", "in,im", "hein"], ["ain", "ain,ein", "hein"], ["oin", "oin", "ouin"], ["ian", "ian", "iant"],
    ["eu", "eu,oeu", "euh"], ["k", "k,qu", "keu"], ["gn", "gn", "gneu"], ["ph", "ph", "feu"], ["gj", "ge,gi", "jeu"], ["cs", "ce,ci", "seu"],
    ["es", "es,el,ec", "est"], ["elle", "elle,ette", "elle"], ["ill", "ill", "ille"], ["y", "y,ii", "i"], ["ti", "ti", "scie"], ["w", "w", "ouais"],
    ["x", "x", "ksse"], ["un", "un,yn", "un"]
  ];
  var LISTEN_SKIP = { h: 1, sz: 1 };   /* « h » est muet, « s qui se lit z » ne se reconnaît pas à l’oreille seule */

  /* ---------- Écouter : syllabes, à partir de la première consonne ---------- */
  /* Voyelles simples : écrit → texte dit après la consonne (« lai » se prononce comme « lè ») */
  var SYL_VOWELS = { a: "a", e: "e", i: "i", o: "o", u: "u", "é": "é", "è": "ai" };
  var SYL_E_WORDS = { l: 1, m: 1, n: 1, s: 1, t: 1, d: 1, j: 1 };   /* « le, me, ne… » sont des mots : la voix les lit bien */
  /* Sons-consonnes : [graphie, ce que la voix dit, voyelles permises] (c et g restent durs : seulement a et o) */
  var LISTEN_SYL_CONS = {
    l: [["l", "l"]], f: [["f", "f"]], ch: [["ch", "ch"]], s: [["s", "s"]], m: [["m", "m"]], r: [["r", "r"]], n: [["n", "n"]], v: [["v", "v"]],
    j: [["j", "j"]], z: [["z", "z"]], p: [["p", "p"]], t: [["t", "t"]], b: [["b", "b"]], d: [["d", "d"]],
    c: [["c", "k", "a o"]], g: [["g", "g", "a o"]], k: [["k", "k", "a i o u é"]], gn: [["gn", "gn", "a e i o"]], ph: [["ph", "f"]],
    fr: [["fr", "fr"], ["pr", "pr"]], fl: [["fl", "fl"], ["pl", "pl"]]
  };
  /* Sons-voyelles arrivant après les consonnes : [graphie, ce que la voix dit après la consonne] */
  var LISTEN_SYL_VOW = {
    ou: [["ou", "ou"]], au: [["au", "o"], ["eau", "o"]], on: [["on", "on"]], oi: [["oi", "oi"]], an: [["an", "an"]], en: [["en", "an"]],
    ai: [["ai", "ai"], ["ei", "ai"]], in: [["in", "in"]], ain: [["ain", "in"]], oin: [["oin", "oin"]], eu: [["eu", "eu"]], un: [["un", "un"]]
  };
  var SYL_NO_INVERSE = { fr: 1, pr: 1, fl: 1, pl: 1, gn: 1, ph: 1, j: 1, ch: 1 };
  function sylConsAll() { var out = []; Object.keys(LISTEN_SYL_CONS).forEach(function (id) { LISTEN_SYL_CONS[id].forEach(function (e) { out.push({ id: id, g: e[0], say: e[1], vow: e[2] ? e[2].split(" ") : null }); }); }); return out; }
  function sylConsByG(g) { return sylConsAll().filter(function (c) { return c.g === g; })[0] || null; }
  /* c et g restent durs : devant e, i, é, è, ei, eau, in, eu… ils changeraient de son */
  function sylOK(cg, v) {
    var c = sylConsByG(cg);
    if (!c) return false;
    if (c.vow) return SYL_VOWELS[v] !== undefined ? c.vow.indexOf(v) >= 0 : (cg !== "c" && cg !== "g") || /^[aou]/.test(v);
    return true;
  }
  function sylVowSay(v) {
    if (SYL_VOWELS[v] !== undefined) return SYL_VOWELS[v];
    var out = null;
    Object.keys(LISTEN_SYL_VOW).forEach(function (id) { LISTEN_SYL_VOW[id].forEach(function (e) { if (e[0] === v) out = e[1]; }); });
    return out || v;
  }
  /* Textes que la voix lit mal (épelés, lus comme une abréviation ou en anglais), mesurés sur une voix française :
     on les remplace par un mot qui se prononce pareil */
  var SYL_SAY_FIX = { lo: "l’eau", chu: "chue", "ché": "chez", /* « è » : « tai », « pai »… étaient épelés (« té, a, i ») par la voix du téléphone → vrais mots qui se disent pareil */ tai: "taie", pai: "paie", bai: "baie", lai: "lait", fai: "fait", sai: "sais", vai: "vais", nai: "nais", jai: "jais", rai: "raie", dai: "dais", kai: "quai", zi: "zie", za: "zat", zo: "zot", vo: "vos", ba: "bas", jon: "jont", rain: "rin", zain: "zin", jain: "geint" };
  function sylSay(cg, v) {
    var c = sylConsByG(cg), cs = c ? c.say : cg;
    if (v === "e") return SYL_E_WORDS[cg] ? cg + "e" : cs + "eu";
    var vs = sylVowSay(v);
    if (vs === "an") vs = cs === "k" ? "an" : "ant";             /* « fan », « man », « van » étaient lus en anglais */
    else if (vs === "in" || vs === "un") vs = "ain";             /* « min » était lu « minute », « fun » en anglais */
    var t = cs + vs;
    return SYL_SAY_FIX[t] || t;
  }

  /*MOTS-DEBUT*/
  /* ---------- Mots de la dictée et de l'écoute ----------
     Chaque mot est donné DÉCOMPOSÉ en graphèmes (« j-o-l-i », « r-ou-e ») ; GRAPH_SOUND dit quel son enseigne chaque graphème.
     Un mot n'est proposé pour un son que si TOUS ses graphèmes sont enseignés au plus tard par ce son, dans l'ordre de l'enseignant
     (wordsFor). Généré par tools/exo_mots.py : ne pas modifier à la main, ajouter les mots dans ce script. */
  var GRAPH_SOUND = { "a": "voy", "e": "voy", "i": "voy", "o": "voy", "u": "voy", "y": "voy", "è": "voy2", "é": "voy2", "l": "l", "f": "f", "ch": "ch", "s": "s", "m": "m", "r": "r", "n": "n", "v": "v", "j": "j", "z": "z", "p": "p", "t": "t", "c": "c", "b": "b", "d": "d", "g": "g", "ou": "ou", "au": "au", "eau": "au", "h": "h", "om": "on", "on": "on", "oi": "oi", "am": "an", "an": "an", "em": "en", "en": "en", "ai": "ai", "ei": "ai", "et": "ai", "ê": "ai", "er": "er", "es/e": "er", "ez": "er", "br": "fr", "cr": "fr", "dr": "fr", "fr": "fr", "gr": "fr", "pr": "fr", "tr": "fr", "vr": "fr", "bl": "fl", "cl": "fl", "fl": "fl", "gl": "fl", "pl": "fl", "im": "in", "in": "in", "ain": "ain", "ein": "ain", "oin": "oin", "ian": "ian", "ien": "ian", "ieu": "ian", "ion": "ian", "eu": "eu", "œu": "eu", "k": "k", "qu": "k", "gn": "gn", "ph": "ph", "ge": "gj", "gi": "gj", "gy": "gj", "ce": "cs", "ci": "cs", "cy": "cs", "ec": "es", "el": "es", "er/c": "es", "es": "es", "bb": "elle", "cc": "elle", "dd": "elle", "elle": "elle", "ette": "elle", "ff": "elle", "gg": "elle", "ll": "elle", "mm": "elle", "nn": "elle", "pp": "elle", "rr": "elle", "ss": "elle", "tt": "elle", "zz": "elle", "s/z": "sz", "ill": "ill", "ii": "y", "y/j": "y", "ti": "ti", "w": "w", "x": "x", "un": "un", "yn": "un" };
  var WORD_POOL = [
    "r-a-m-e", "r-i-r-e", "l-i-r-e", "m-a-r-e", "r-i-ch-e", "r-a-f-a-l-e", "r-u-e", "r-u-ch-e",
    "r-i-m-e", "r-a-r-e", "m-u-r", "s-u-r", "l-u-n-e", "f-i-n-e", "m-i-n-e", "n-a-r-i-n-e",
    "f-a-r-i-n-e", "m-e-n-u", "u-n-e", "r-u-n-e", "n-u-l", "m-i-n-i", "f-a-n-é", "v-é-l-o",
    "v-a-ch-e", "l-a-v-e", "n-a-v-i-r-e", "o-l-i-v-e", "r-i-v-e", "v-i-f", "r-a-v-i", "s-a-l-i-v-e",
    "v-e-n-u", "f-è-v-e", "a-v-a-l-e", "j-o-l-i", "j-o-l-i-e", "j-u-r-e", "j-u-r-é", "j-e",
    "z-é-r-o", "z-o-o", "z-è-l-e", "a-z-u-r", "z-o-n-e", "z-o-z-o", "p-a-p-a", "p-i-l-e",
    "p-u-r-é-e", "p-i-p-e", "p-u-r", "p-e-l-u-r-e", "é-p-i", "é-p-é-e", "p-a-r-i", "p-a-p-i",
    "p-i-p-i", "p-u-m-a", "o-p-é-r-a", "p-y-j-a-m-a", "t-o-m-a-t-e", "t-o-r-t-u-e", "p-a-t-a-t-e", "m-o-t-o",
    "t-u", "t-é-l-é", "t-a-r-t-e", "v-i-t-e", "m-i-t-e", "t-u-l-i-p-e", "m-i-n-u-t-e", "s-t-y-l-o",
    "c-a-f-é", "é-c-o-l-e", "c-o-c-o", "c-a-m-é-r-a", "c-a-r-a-f-e", "c-u-r-e", "c-o-l-a", "c-a-l-m-e",
    "c-a-v-a-l-e", "b-é-b-é", "r-o-b-e", "b-o-b-o", "t-u-b-a", "c-u-b-e", "b-o-l", "b-a-r",
    "d-o-d-o", "d-a-m-e", "m-a-l-a-d-e", "s-a-l-a-d-e", "d-o-m-i-n-o", "d-é", "d-u-r", "i-d-é-e",
    "d-a-t-e", "r-a-d-a-r", "r-i-d-e", "d-u-n-e", "g-a-r-e", "l-é-g-u-m-e", "f-i-g-u-r-e", "g-a-l-a",
    "g-a-r-d-e", "r-e-g-a-r-d-e", "g-a-l-è-r-e", "r-ou-e", "p-ou-l-e", "m-ou-ch-e", "s-ou-p-e", "b-ou-ch-e",
    "c-ou", "f-ou", "s-ou", "m-ou", "f-ou-r", "j-ou-r", "b-i-j-ou", "l-ou-p-e",
    "b-ou-l-e", "f-ou-l-e", "j-ou-e", "r-ou-t-e", "au-t-o", "t-au-p-e", "b-a-t-eau", "g-au-ch-e",
    "j-au-n-e", "c-a-d-eau", "v-eau", "s-eau", "p-eau", "b-eau", "f-au-v-e", "é-p-au-l-e",
    "h-a-ch-e", "h-i-b-ou", "h-a-b-i-l-e", "h-u-r-l-e", "m-ou-t-on", "b-on-b-on", "s-a-v-on", "m-e-l-on",
    "s-a-l-on", "b-on", "s-on", "t-on", "n-on", "m-on", "p-ou-m-on", "ch-a-t-on",
    "r-a-t-on", "r-oi", "m-oi", "é-t-oi-l-e", "v-oi-t-u-r-e", "l-oi", "f-oi", "p-oi-r-e",
    "m-oi-n-e", "n-oi-r", "s-oi-r", "v-oi-r", "p-oi-l", "v-oi-l-e", "t-oi-l-e", "b-oi-r-e",
    "m-a-m-an", "r-u-b-an", "t-an-t-e", "p-an-t-a-l-on", "l-am-p-e", "j-am-b-e", "d-an-s-e", "ch-an-s-on",
    "t-am-b-ou-r", "m-an-t-e", "r-am-p-e", "t-en-t-e", "m-en-t-on", "l-en-t-e", "r-en-t-e", "v-en-t-e",
    "en-c-o-r-e", "em-p-o-r-t-e", "s-en-t-i-r", "m-en-t-i-r", "p-en-t-e", "b-a-l-ai", "r-ei-n-e", "p-ai-r-e",
    "ai-l-e", "f-ai-r-e", "ai-r", "m-ai-r-e", "t-ê-t-e", "f-ê-t-e", "p-ê-ch-e", "m-ê-m-e",
    "r-ê-v-e", "n-a-v-et", "j-ou-et", "f-i-l-et", "p-ou-l-et", "v-o-l-et", "r-o-b-i-n-et", "s-u-j-et",
    "r-o-ch-er", "p-a-n-i-er", "ch-an-t-er", "d-an-s-er", "ch-ez", "n-ez", "j-ou-er", "ai-m-er",
    "p-o-r-t-er", "s-au-t-er", "l-a-v-er", "m-on-t-er", "m-a-r-ch-er", "c-a-h-i-er", "t-om-b-er", "r-e-g-a-r-d-er",
    "fr-i-t-e", "fr-i-r-e", "pr-u-n-e", "cr-a-b-e", "tr-ou", "vr-ai", "l-i-vr-e", "a-r-br-e",
    "br-a-v-o", "cr-a-v-a-t-e", "t-i-gr-e", "c-a-dr-e", "p-au-vr-e", "om-br-e", "s-u-cr-e", "pl-u-m-e",
    "pl-a-n-è-t-e", "t-a-bl-e", "cl-é", "fl-è-ch-e", "pl-i", "pl-an", "bl-é", "cl-ou",
    "pl-an-t-e", "s-a-bl-e", "f-a-bl-e", "l-a-p-in", "s-a-p-in", "m-a-t-in", "j-a-r-d-in", "d-in-d-on",
    "t-im-br-e", "m-ou-l-in", "f-in", "v-in", "p-in", "b-am-b-in", "ch-e-m-in", "p-ain",
    "m-ain", "b-ain", "tr-ain", "p-ein-t-u-r-e", "pl-ein", "c-o-p-ain", "d-e-m-ain", "n-ain",
    "gr-ain", "fr-ein", "s-ain", "v-i-l-ain", "l-oin", "c-oin", "f-oin", "p-oin-t-u",
    "t-é-m-oin", "l-oin-t-ain", "v-ian-d-e", "tr-ian-gl-e", "ch-ien", "l-ien", "b-ien", "r-ien",
    "l-ion", "a-v-ion", "p-ion", "f-eu", "j-eu", "bl-eu", "ch-e-v-eu", "n-e-v-eu",
    "p-eu", "p-eu-r", "fl-eu-r", "h-eu-r-e", "c-œu-r", "s-œu-r", "j-eu-n-e", "v-o-l-eu-r",
    "ch-an-t-eu-r", "fl-eu-v-e", "k-i-l-o", "k-i-m-o-n-o", "k-a-r-a-t-é", "qu-a-tr-e", "b-ou-qu-et", "m-a-s-qu-e",
    "b-an-qu-e", "d-i-s-qu-e", "m-a-r-qu-e", "c-a-s-qu-e", "l-i-gn-e", "v-i-gn-e", "m-on-t-a-gn-e", "p-ei-gn-e",
    "a-gn-eau", "s-i-gn-e", "g-a-gn-er", "c-am-p-a-gn-e", "ch-am-p-i-gn-on", "ph-a-r-e", "ph-o-t-o", "d-au-ph-in",
    "ph-o-qu-e", "a-l-ph-a-b-et", "t-é-l-é-ph-o-n-e", "o-r-ph-e-l-in", "gi-r-a-f-e", "ge-n-ou", "p-a-ge", "b-ou-gi-e",
    "m-a-n-è-ge", "gi-l-et", "i-m-a-ge", "o-r-a-ge", "n-u-a-ge", "pl-a-ge", "r-ou-ge", "c-a-ge",
    "m-a-gi-e", "fr-o-m-a-ge", "g-a-r-a-ge", "m-é-l-an-ge", "p-i-ge-on", "ci-tr-on", "gl-a-ce", "p-o-l-i-ce",
    "r-a-ci-n-e", "ci-n-é-m-a", "ci-r-qu-e", "ci-g-a-r-e", "f-a-ce", "pl-a-ce", "f-a-r-ce", "cy-cl-i-s-t-e",
    "v-es-t-e", "b-ec", "s-el", "m-er/c-ci", "es-c-a-l-i-er", "p-er/c-l-e", "m-er/c", "f-er/c",
    "v-er/c", "ci-el", "m-i-el", "s-ec", "a-v-ec", "r-es-t-e", "v-er/c-t-e", "v-ai-ss-elle",
    "é-ch-elle", "ch-au-ss-ette", "p-ou-b-elle", "l-u-n-ette", "b-elle", "p-o-mm-e", "g-o-mm-e", "c-a-r-o-tt-e",
    "b-u-ll-e", "b-a-ll-on", "s-a-ll-e", "b-a-ll-e", "p-a-ss-e", "ch-a-tt-e", "c-a-ss-ette", "a-ll-u-m-ette",
    "o-m-e-l-ette", "b-i-cy-cl-ette", "r-o-s/z-e", "v-a-s/z-e", "m-ai-s/z-on", "ch-ai-s/z-e", "ce-r-i-s/z-e", "v-a-l-i-s/z-e",
    "oi-s/z-eau", "fr-ai-s/z-e", "p-oi-s/z-on", "u-s/z-i-n-e", "v-i-s/z-a-ge", "m-u-s/z-i-qu-e", "r-ai-s/z-in", "b-i-s/z-e",
    "é-gl-i-s/z-e", "f-ill-e", "b-ill-e", "f-eu-ill-e", "p-a-p-ill-on", "gr-e-n-ou-ill-e", "f-a-m-ill-e", "c-o-qu-ill-e",
    "ch-e-n-ill-e", "a-b-e-ill-e", "b-ou-t-e-ill-e", "v-a-n-ill-e", "p-a-ill-e", "m-é-d-a-ill-e", "y/j-o-y/j-o", "y/j-o-g-a",
    "cr-a-y/j-on", "p-o-ti-on", "a-dd-i-ti-on", "n-a-t-a-ti-on", "r-é-cr-é-a-ti-on", "o-p-é-r-a-ti-on", "é-m-o-ti-on", "k-i-w-i",
    "w-a-p-i-t-i", "w-a-g-on", "w-i-f-i", "t-a-x-i", "b-o-x-e", "s-a-x-o", "l-u-x-e", "t-a-x-e",
    "m-i-x-er", "b-o-x-er", "m-a-x-i", "l-un-d-i", "br-un", "ch-a-c-un", "au-c-un", "un"
  ];
  /*MOTS-FIN*/

  /* Mots qu'un élève sait ÉCRIRE : tous leurs graphèmes sont enseignés par ce son ou par un son placé avant lui (ordre de l'enseignant),
     et ce son est le dernier qui manquait au mot. Les graphèmes dont le son n'est pas dans l'ordre rendent le mot inutilisable. */
  /* Le tri de toute la banque ne dépend que de l’ordre des sons : il est fait une fois par ordre puis réutilisé
     (Ma classe l’appelait des milliers de fois : 2 s de calcul sur ordinateur, 10 s sur tablette, mesuré le 04/12/2026) */
  var WORDS_CACHE = [];
  function wordsByRank(ids) {
    var key = ids.join(","), hit = WORDS_CACHE.filter(function (c) { return c.key === key; })[0];
    if (hit) return hit;
    var pos = {}, byRank = {};
    ids.forEach(function (id, k) { if (!(id in pos)) pos[id] = k; });
    WORD_POOL.forEach(function (w) {
      var gs = w.split("-"), last = -1, ok = true;
      gs.forEach(function (g) {
        var sd = GRAPH_SOUND[g], k = sd in pos ? pos[sd] : -1;
        if (sd === undefined || k < 0) ok = false; else if (k > last) last = k;
      });
      if (ok) (byRank[last] = byRank[last] || []).push(gs.map(function (g) { return g.split("/")[0]; }).join(""));
    });
    hit = { key: key, pos: pos, byRank: byRank };
    WORDS_CACHE.unshift(hit); WORDS_CACHE.length = Math.min(WORDS_CACHE.length, 6);
    return hit;
  }
  function wordsFor(soundId, order) {
    var ids = order && order.length ? order : DEFAULT_ORDER, c = wordsByRank(ids);
    if (!(soundId in c.pos)) return [];
    return (c.byRank[c.pos[soundId]] || []).slice();
  }
  /* Ordre de progression d'origine (pour les listes « par défaut ») */
  var DEFAULT_ORDER = ["voy", "voy2", "l", "f", "ch", "s", "m", "r", "n", "v", "j", "z", "p", "t", "c", "b", "d", "g", "ou", "au", "h", "on", "oi", "an", "en", "ai", "er",
    "fr", "fl", "in", "ain", "oin", "ian", "eu", "k", "gn", "ph", "gj", "cs", "es", "elle", "sz", "ill", "y", "ti", "w", "x", "un"];
  var LISTEN_WORDS = {};
  DEFAULT_ORDER.forEach(function (id) { var w = wordsFor(id, DEFAULT_ORDER); if (w.length) LISTEN_WORDS[id] = w; });

  /* Liste « automatique » d'un son : { syl : syllabes (ou sons seuls s'il n'y a pas de syllabes), words : mots }.
     order = identifiants des sons dans l'ordre de l'enseignant (pour un son-voyelle, les consonnes viennent des sons placés avant lui) ;
     label = étiquette du son (pour un son ajouté par l'enseignant, les graphèmes sont déduits de l'étiquette) */
  function exoAuto(soundId, order, label) {
    var syl = [];
    if (LISTEN_SYL_CONS[soundId]) {
      LISTEN_SYL_CONS[soundId].forEach(function (e) {
        Object.keys(SYL_VOWELS).forEach(function (v) { if (sylOK(e[0], v)) syl.push(e[0] + v); });
      });
    } else if (LISTEN_SYL_VOW[soundId]) {
      var known = [], ids = order || [], idx = ids.indexOf(soundId);
      ids.forEach(function (id, k) {
        if (idx >= 0 && k > idx) return;
        (LISTEN_SYL_CONS[id] || []).forEach(function (e) { if (known.indexOf(e[0]) < 0) known.push(e[0]); });
      });
      LISTEN_SYL_VOW[soundId].forEach(function (e) {
        known.forEach(function (cg) { if (sylOK(cg, e[0]) && syl.length < 40) syl.push(cg + e[0]); });
      });
    }
    if (!syl.length) {
      LISTEN_ITEMS.forEach(function (r) { if (r[0] === soundId) syl.push(r[1].split(",")[0]); });
    }
    if (!syl.length && label) {
      String(label).split(",").forEach(function (x) { x = x.replace(/…/g, "").trim(); if (x && x.indexOf(" ") < 0) syl.push(x); });
    }
    return { syl: syl, words: wordsFor(soundId, order) };
  }

  /* ---------- Phonologie (1re étape d’un son) : « Touche l’image où tu entends [on] » ----------
     Exercice oral : les mots n’ont pas besoin d’être déchiffrables. Images emoji d’Unicode 11 au plus (lisibles sur iPad iOS 12).
     [image, mot dit par la voix, sons entendus] ; codes des sons : a i o y=u U=ou e=é E=è @=e 2=eu A=an O=on I=in/un
     j=ill (yod) w (oi = wa) Y=u de « nuage » S=ch Z=j N=gn, consonnes l f s m r n v z p t k b d g. */
  var PHONO_PICS = [
    ["🐱", "chat", "Sa"], ["🐶", "chien", "SjI"], ["🐭", "souris", "sUri"], ["🦊", "renard", "r@nar"], ["🐻", "ours", "Urs"],
    ["🐼", "panda", "pAda"], ["🐷", "cochon", "koSO"], ["🐮", "vache", "vaS"], ["🐴", "cheval", "S@val"], ["🦁", "lion", "ljO"],
    ["🐯", "tigre", "tigr"], ["🐸", "grenouille", "gr@nUj"], ["🐵", "singe", "sIZ"], ["🐔", "poule", "pUl"],
    ["🐦", "oiseau", "wazo"], ["🦆", "canard", "kanar"], ["🦉", "hibou", "ibU"], ["🐝", "abeille", "abEj"], ["🐛", "chenille", "S@nij"],
    ["🦋", "papillon", "papijO"], ["🐌", "escargot", "Eskargo"], ["🐞", "coccinelle", "koksinEl"], ["🐢", "tortue", "torty"], ["🐍", "serpent", "sErpA"],
    ["🐙", "pieuvre", "pj2vr"], ["🐟", "poisson", "pwasO"], ["🐬", "dauphin", "dofI"], ["🐳", "baleine", "balEn"], ["🦀", "crabe", "krab"],
    ["🐘", "éléphant", "elefA"], ["🦒", "girafe", "Ziraf"], ["🦓", "zèbre", "zEbr"], ["🐊", "crocodile", "krokodil"], ["🐑", "mouton", "mUtO"],
    ["🐐", "chèvre", "SEvr"], ["🦔", "hérisson", "erisO"], ["🐺", "loup", "lU"], ["🦄", "licorne", "likorn"], ["🐲", "dragon", "dragO"],
    ["🦖", "dinosaure", "dinozor"], ["🐓", "coq", "kok"], ["🐤", "poussin", "pUsI"], ["🦈", "requin", "r@kI"], ["🦏", "rhinocéros", "rinoseros"],
    ["🦍", "gorille", "gorij"], ["🐫", "chameau", "Samo"], ["🐀", "rat", "ra"], ["🦐", "crevette", "kr@vEt"], ["🐚", "coquillage", "kokijaZ"],
    ["🐜", "fourmi", "fUrmi"], ["🐿️", "écureuil", "ekyr2j"], ["🦅", "aigle", "Egl"], ["🕷️", "araignée", "areNe"],
    ["🍎", "pomme", "pom"], ["🍐", "poire", "pwar"], ["🍊", "orange", "orAZ"], ["🍋", "citron", "sitrO"], ["🍌", "banane", "banan"],
    ["🍉", "pastèque", "pastEk"], ["🍇", "raisin", "rEzI"], ["🍓", "fraise", "frEz"], ["🍒", "cerise", "s@riz"], ["🍑", "pêche", "pES"],
    ["🍍", "ananas", "anana"], ["🥕", "carotte", "karot"], ["🌽", "maïs", "mais"], ["🍄", "champignon", "SApiNO"], ["🥦", "brocoli", "brokoli"],
    ["🍅", "tomate", "tomat"], ["🥝", "kiwi", "kiwi"], ["🍞", "pain", "pI"], ["🥐", "croissant", "krwasA"], ["🧀", "fromage", "fromaZ"],
    ["🥚", "œuf", "2f"], ["🍕", "pizza", "pidza"], ["🍟", "frites", "frit"], ["🍰", "gâteau", "gato"], ["🍫", "chocolat", "Sokola"],
    ["🍬", "bonbon", "bObO"], ["🍭", "sucette", "sysEt"], ["🍯", "miel", "mjEl"], ["🥛", "lait", "lE"], ["🍦", "glace", "glas"],
    ["🍪", "biscuit", "biskYi"], ["🥖", "baguette", "bagEt"], ["🍆", "aubergine", "obErZin"], ["🥒", "concombre", "kOkObr"], ["🌶️", "piment", "pimA"],
    ["🍼", "biberon", "bib@rO"], ["🥣", "bol", "bol"], ["🍵", "thé", "te"], ["🥄", "cuillère", "kYijEr"], ["🔪", "couteau", "kUto"],
    ["🏠", "maison", "mEzO"], ["🚗", "voiture", "vwatyr"], ["🚌", "bus", "bys"], ["🚲", "vélo", "velo"], ["✈️", "avion", "avjO"],
    ["🚀", "fusée", "fyze"], ["⛵", "bateau", "bato"], ["🚂", "train", "trI"], ["🚁", "hélicoptère", "elikoptEr"], ["🚚", "camion", "kamjO"],
    ["🛴", "trottinette", "trotinEt"], ["🚜", "tracteur", "trakt2r"], ["🚕", "taxi", "taksi"], ["⚽", "ballon", "balO"], ["🎁", "cadeau", "kado"],
    ["📖", "livre", "livr"], ["✏️", "crayon", "krEjO"], ["✂️", "ciseaux", "sizo"], ["🔑", "clé", "kle"], ["📞", "téléphone", "telefon"],
    ["⏰", "réveil", "revEj"], ["💡", "lampe", "lAp"], ["🎸", "guitare", "gitar"], ["🥁", "tambour", "tAbUr"], ["🎺", "trompette", "trOpEt"],
    ["🎹", "piano", "pjano"], ["🎻", "violon", "vjolO"], ["🎷", "saxophone", "saksofon"], ["🎤", "micro", "mikro"], ["🔔", "cloche", "kloS"],
    ["⌚", "montre", "mOtr"], ["🔨", "marteau", "marto"], ["🎒", "cartable", "kartabl"], ["👓", "lunettes", "lynEt"], ["👑", "couronne", "kUron"],
    ["🎩", "chapeau", "Sapo"], ["👗", "robe", "rob"], ["👖", "pantalon", "pAtalO"], ["🧦", "chaussettes", "SosEt"], ["🧤", "gants", "gA"],
    ["🧣", "écharpe", "eSarp"], ["🧥", "manteau", "mAto"], ["☂️", "parapluie", "paraplYi"], ["🛏️", "lit", "li"], ["🚪", "porte", "port"],
    ["🛁", "baignoire", "bENwar"], ["🎲", "dé", "de"], ["🎀", "nœud", "n2"], ["💎", "diamant", "djamA"], ["🎯", "cible", "sibl"],
    ["☀️", "soleil", "solEj"], ["🌙", "lune", "lyn"], ["⭐", "étoile", "etwal"], ["☁️", "nuage", "nYaZ"], ["🌧️", "pluie", "plYi"],
    ["❄️", "neige", "nEZ"], ["🌈", "arc-en-ciel", "arkAsjEl"], ["🔥", "feu", "f2"], ["🌊", "vague", "vag"], ["🌳", "arbre", "arbr"],
    ["🌲", "sapin", "sapI"], ["🌴", "palmier", "palmje"], ["🌵", "cactus", "kaktys"], ["🌸", "fleur", "fl2r"], ["🌹", "rose", "roz"],
    ["🍁", "feuille", "f2j"], ["🍀", "trèfle", "trEfl"], ["💐", "bouquet", "bUkE"], ["⛰️", "montagne", "mOtaN"], ["🌋", "volcan", "volkA"],
    ["🏖️", "plage", "plaZ"], ["⛪", "église", "egliz"], ["🏰", "château", "Sato"], ["⛺", "tente", "tAt"], ["⚓", "ancre", "Akr"],
    ["🛷", "luge", "lyZ"], ["⛄", "bonhomme", "bonom"], ["👂", "oreille", "orEj"], ["👃", "nez", "ne"], ["👄", "bouche", "bUS"],
    ["✋", "main", "mI"], ["👶", "bébé", "bebe"], ["👧", "fille", "fij"], ["👦", "garçon", "garsO"], ["👸", "princesse", "prIsEs"],
    ["🤴", "prince", "prIs"], ["👻", "fantôme", "fAtom"], ["🤖", "robot", "robo"], ["🎃", "citrouille", "sitrUj"]
  ];
  /* Pour chaque son du programme : [code entendu, ce que dit la voix, ce qui est écrit à l’écran]. Un son absent n’a pas d’étape « J’entends ».
     Les sons qui reprennent un son déjà entendu (en après an, ph après f…) n’en ont pas non plus : voir phonoKey dans le Zoo. */
  var PHONO_SOUNDS = {
    voy: [["a", "a", "a"], ["i", "i", "i"], ["o", "o", "o"], ["y", "u", "u"]], voy2: [["e", "et", "é"], ["E", "est", "è"]],
    l: [["l", "leu", "l"]], f: [["f", "feu", "f"]], ch: [["S", "cheu", "ch"]], s: [["s", "seu", "s"]], m: [["m", "meu", "m"]], r: [["r", "reu", "r"]],
    n: [["n", "neu", "n"]], v: [["v", "veu", "v"]], j: [["Z", "jeu", "j"]], z: [["z", "zeu", "z"]], p: [["p", "peu", "p"]], t: [["t", "teu", "t"]],
    c: [["k", "keu", "c"]], b: [["b", "beu", "b"]], d: [["d", "deu", "d"]], g: [["g", "gueu", "g"]], ou: [["U", "ou", "ou"]], au: [["o", "o", "o"]],
    on: [["O", "on", "on"]], oi: [["wa", "oua", "oi"]], an: [["A", "an", "an"]], en: [["A", "an", "an"]], ai: [["E", "est", "è"]], er: [["e", "et", "é"]],
    fr: [["fr", "freu", "fr"], ["pr", "preu", "pr"], ["tr", "treu", "tr"], ["kr", "kreu", "cr"], ["gr", "greu", "gr"], ["br", "breu", "br"], ["dr", "dreu", "dr"], ["vr", "vreu", "vr"]],
    fl: [["fl", "fleu", "fl"], ["pl", "pleu", "pl"], ["kl", "kleu", "cl"], ["gl", "gleu", "gl"], ["bl", "bleu", "bl"]],
    in: [["I", "hein", "in"]], ain: [["I", "hein", "in"]], un: [["I", "hein", "in"]], eu: [["2", "euh", "eu"]], k: [["k", "keu", "k"]], gn: [["N", "gneu", "gn"]],
    ph: [["f", "feu", "f"]], gj: [["Z", "jeu", "j"]], cs: [["s", "seu", "s"]], ill: [["j", "ille", "ill"]], x: [["ks", "ksse", "x"]]
  };
  var PHONO_NEAR = { y: "Y", i: "j", U: "w", "2": "@", a: "A", o: "O" };   /* sons trop proches : jamais dans une image piège (chien pour i, oiseau pour ou…) */
  var PHONO_SOLO = { voy: 1 };   /* voyelles : l’image piège n’exclut que la voyelle demandée */
  function phonoKey(id) { var t = PHONO_SOUNDS[id]; return t ? t.map(function (x) { return x[0]; }).join(",") : ""; }
  function phonoShuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function phonoOffered(id, order) {
    var key = phonoKey(id);
    if (!key || LISTEN_SKIP[id]) return false;
    for (var i = 0; i < order.length; i++) {
      if (order[i].id === id) return true;
      if (phonoKey(order[i].id) === key) return false;
    }
    return true;
  }
  function phonoHas(p, code) { return p[2].indexOf(code) >= 0; }
  /* n questions pour un son : { code, say, show, good: [image, mot, sons], opts: 3 images mélangées } */
  function phonoBuild(id, n) {
    var T = PHONO_SOUNDS[id];
    if (!T) return [];
    var targets = T.filter(function (t) { return PHONO_PICS.some(function (p) { return phonoHas(p, t[0]); }); });
    if (!targets.length) return [];
    var out = [], used = {}, lastT = null;
    for (var q = 0; q < n; q++) {
      var cand = targets.length > 1 ? targets.filter(function (t) { return t !== lastT; }) : targets, t = phonoShuffle(cand)[0];
      lastT = t;
      var goods = PHONO_PICS.filter(function (p) { return phonoHas(p, t[0]); });
      var fresh = goods.filter(function (p) { return !used[p[1]]; });
      if (!fresh.length) { goods.forEach(function (p) { used[p[1]] = 0; }); fresh = goods; }
      var good = phonoShuffle(fresh)[0];
      used[good[1]] = 1;
      var bad = (PHONO_SOLO[id] ? [t] : T).map(function (x) { return x[0]; });
      bad.slice().forEach(function (c) { if (PHONO_NEAR[c]) bad.push(PHONO_NEAR[c]); });
      var traps = phonoShuffle(PHONO_PICS.filter(function (p) { return p[0] !== good[0] && !bad.some(function (c) { return phonoHas(p, c); }); })).slice(0, 2);
      if (traps.length < 2) return out;
      out.push({ code: t[0], say: t[1], show: t[2], good: good, opts: phonoShuffle([good].concat(traps)) });
    }
    return out;
  }

  /* ---------- Compréhension (dernière étape d’un son) : « Lis le mot, touche son image » ----------
     Exercice de LECTURE (pas de voix) : seulement des mots de WORD_POOL que l’élève sait déjà déchiffrer (wordsFor, ordre de l’enseignant).
     COMPR_PICS = mot → image emoji (Unicode 11 au plus, lisible sur iPad iOS 12). Un mot sans image n’est jamais proposé.
     COMPR_APART : mots dont les images se ressemblent trop, jamais dans le même tableau. */
  var COMPR_PICS = {
    "rire": "😂", "mur": "🧱", "lune": "🌙", "vélo": "🚲", "vache": "🐮", "navire": "🚢", "zéro": "0️⃣", "pile": "🔋",
    "épée": "🗡️", "tomate": "🍅", "tortue": "🐢", "patate": "🥔", "moto": "🏍️", "télé": "📺", "tarte": "🥧", "tulipe": "🌷",
    "stylo": "🖊️", "café": "☕", "école": "🏫", "coco": "🥥", "caméra": "🎥", "robe": "👗", "bébé": "👶", "bol": "🥣",
    "dodo": "😴", "malade": "🤒", "salade": "🥗", "dé": "🎲", "gare": "🚉", "poule": "🐔", "soupe": "🍲", "bouche": "👄",
    "bijou": "💍", "loupe": "🔍", "route": "🛣️", "bateau": "⛵", "cadeau": "🎁", "hibou": "🦉", "mouton": "🐑", "bonbon": "🍬",
    "savon": "🧼", "melon": "🍈", "roi": "👑", "étoile": "⭐", "voiture": "🚗", "poire": "🍐", "toile": "🕸️", "ruban": "🎀",
    "pantalon": "👖", "lampe": "💡", "jambe": "🦵", "danse": "💃", "chanson": "🎵", "tambour": "🥁", "tente": "⛺", "balai": "🧹",
    "reine": "👸", "fête": "🎉", "pêche": "🍑", "jouet": "🧸", "poulet": "🍗", "panier": "🧺", "nez": "👃", "frite": "🍟",
    "crabe": "🦀", "trou": "🕳️", "livre": "📖", "arbre": "🌳", "cravate": "👔", "tigre": "🐯", "cadre": "🖼️", "clé": "🔑",
    "blé": "🌾", "plante": "🌱", "lapin": "🐰", "sapin": "🌲", "dindon": "🦃", "pain": "🍞", "main": "✋", "bain": "🛁",
    "train": "🚂", "chien": "🐶", "lion": "🦁", "avion": "✈️", "feu": "🔥", "jeu": "🎮", "fleur": "🌸", "cœur": "❤️",
    "kimono": "👘", "karaté": "🥋", "quatre": "4️⃣", "bouquet": "💐", "masque": "🎭", "casque": "⛑️", "montagne": "⛰️", "champignon": "🍄",
    "photo": "📷", "dauphin": "🐬", "téléphone": "📞", "girafe": "🦒", "page": "📄", "bougie": "🕯️", "manège": "🎠", "orage": "⛈️",
    "nuage": "☁️", "plage": "🏖️", "fromage": "🧀", "citron": "🍋", "glace": "🍦", "police": "👮", "cinéma": "🎬", "cirque": "🎪",
    "cycliste": "🚴", "sel": "🧂", "miel": "🍯", "chaussette": "🧦", "poubelle": "🗑️", "pomme": "🍎", "carotte": "🥕", "ballon": "⚽",
    "balle": "🎾", "omelette": "🍳", "rose": "🌹", "vase": "🏺", "maison": "🏠", "cerise": "🍒", "valise": "🧳", "oiseau": "🐦",
    "fraise": "🍓", "usine": "🏭", "raisin": "🍇", "église": "⛪", "fille": "👧", "feuille": "🍁", "papillon": "🦋", "grenouille": "🐸",
    "coquille": "🐚", "chenille": "🐛", "abeille": "🐝", "bouteille": "🍾", "médaille": "🏅", "yoga": "🧘", "crayon": "✏️", "kiwi": "🥝",
    "wagon": "🚃", "taxi": "🚕", "boxe": "🥊", "saxo": "🎷", "lunette": "👓"
  };
  var COMPR_APART = [["voiture", "taxi"], ["stylo", "crayon"], ["balle", "ballon"], ["vélo", "cycliste"], ["poule", "poulet"]];
  /* Mots illustrés d’un son : own = ceux qui font lire ce son (nouveaux), prev = ceux des sons placés avant lui */
  function comprWords(soundId, order, custom) {
    var ids = order && order.length ? order : DEFAULT_ORDER, k = ids.indexOf(soundId), own = [], prev = [];
    var pics = Object.create(null);
    ids.slice(0, k + 1).forEach(function (id, i) {
      var list = i === k ? own : prev;
      wordsFor(id, ids).forEach(function (w) {
        if (COMPR_PICS[w] && !pics[w]) { list.push(w); pics[w] = COMPR_PICS[w]; }
      });
      var additions = custom && custom[id];
      if (!Array.isArray(additions)) return;
      additions.forEach(function (entry) {
        if (!entry || typeof entry.word !== "string" || !entry.word || typeof entry.path !== "string" || !/^[a-z0-9-]{16,60}\.jpg$/.test(entry.path)) return;
        if (list.indexOf(entry.word) < 0) list.push(entry.word);
        pics[entry.word] = entry.path;
      });
    });
    return { own: own, prev: prev.filter(function (w) { return own.indexOf(w) < 0; }), pics: pics };
  }
  /* Un son doit faire lire au moins un mot illustré et permettre un tableau de quatre mots. */
  function comprHas(soundId, order, custom) {
    var W = comprWords(soundId, order, custom);
    return W.own.length >= 1 && W.own.length + W.prev.length >= 4;
  }
  function comprApart(a, b) { return COMPR_APART.some(function (p) { return (p[0] === a && p[1] === b) || (p[0] === b && p[1] === a); }); }
  /* boards tableaux de size mots : dans chaque tableau, jusqu’à 2 mots du son, le reste pris dans les sons d’avant ; [ [mot, image]… ] */
  function comprBuild(soundId, order, boards, size, custom) {
    var W = comprWords(soundId, order, custom), out = [], used = Object.create(null), oi = 0;
    var ownQ = phonoShuffle(W.own.filter(function (word) { return /\.jpg$/.test(W.pics[word]); }))
      .concat(phonoShuffle(W.own.filter(function (word) { return !/\.jpg$/.test(W.pics[word]); })));
    if (!W.own.length || W.own.length + W.prev.length < size) return out;
    for (var b = 0; b < boards; b++) {
      var board = [];
      var ok = function (w) { return board.every(function (x) { return x[0] !== w && x[1] !== W.pics[w] && !comprApart(x[0], w); }); };
      var add = function (w) { board.push([w, W.pics[w]]); used[w] = 1; };
      for (var n = 0; n < Math.min(2, W.own.length); n++) { var w = ownQ[oi++ % ownQ.length]; if (ok(w)) add(w); }
      var rest = phonoShuffle(W.prev.concat(W.own)), fresh = rest.filter(function (w) { return !used[w]; }), again = rest.filter(function (w) { return used[w]; });
      fresh.concat(again).forEach(function (w) { if (board.length < size && ok(w)) add(w); });
      if (board.length < size) return out;
      out.push(phonoShuffle(board));
    }
    return out;
  }

  /* Traces pédagogiques antérieures au réglage, y compris tentative ratée. */
  function workedSounds(progress) {
    var p = progress || {}, worked = Object.create(null);
    (Array.isArray(p.results) ? p.results : []).forEach(function (r) { if (r && r.sound && !r.void) worked[r.sound] = true; });
    (Array.isArray(p.reviews) ? p.reviews : []).forEach(function (r) { if (r && r.sound) worked[r.sound] = true; });
    ["listen", "dictee", "phono", "compr"].forEach(function (kind) {
      var state = p[kind] || {};
      ["done", "passes"].forEach(function (key) {
        Object.keys(state[key] || {}).forEach(function (id) { if (state[key][id]) worked[id] = true; });
      });
    });
    var stats = (p.stats || {}).snd || {};
    Object.keys(stats).forEach(function (id) { if (Object.keys(stats[id] || {}).length) worked[id] = true; });
    Object.keys(p.readOnce || {}).forEach(function (key) { if (p.readOnce[key]) worked[key.split(":")[0]] = true; });
    Object.keys(p.phonemeStarted || {}).forEach(function (id) { if (p.phonemeStarted[id]) worked[id] = true; });
    return worked;
  }
  /* ---------- Parcours « boucle par son » (07/12/2026, choix de Gabriel) ----------
     settings.paths = { classes: { idClasse: { steps: [...] } }, students: { idÉlève: { steps: [...] } } } (réglages de l’enseignant, aucune migration).
     La boucle = activités allumées, dans l’ordre ; elle recommence à chaque son. Sans réglage : les cinq activités dans l’ordre habituel.
     « Je comprends » reste après « Je lis » quand les deux sont allumés (les mots doivent avoir été lus). */
  var PATH_ACTS = ["phono", "listen", "write", "read", "compr"];
  /* Activités à glisser en plus dans la boucle (08/12/2026) : « vocab » = le prochain imagier de la progression du vocabulaire, un par son */
  /* « ductus » = « Je trace la lettre » (15/12/2026) : la ou les lettres du son, règle dans ductus.js (ZooDuctus.forSound) */
  /* « homo » = « Je distingue les homophones » (27/12/2026) : une série par son, la famille est choisie par le moteur (homophones.js) */
  var PATH_EXTRA = ["vocab", "decomp", "infer", "debut", "fin", "ductus", "homo"];
  /* « Je résous », « Je compare », « Je place » sont des activités du Zoo de Calcul (10/12/2026, demandé par Gabriel) : elles ne s’ajoutent plus dans la boucle de la Lecture
     (un ancien parcours qui les contient les perd : pathClean) ; elles s’ajoutent dans Pédagogie du Calcul › Parcours des élèves (CalcEngine.PATH_EXTRA). */
  /* ===== « J’entends le début » / « J’entends la fin » (09/12/2026, entraînement au point d’étape de janvier : exercices 4, 9 et 1) =====
     La voix dit un mot puis nomme 4 images : toucher celle qui commence (ou finit) par le même son. Dernier niveau de « début » : 5 lettres au lieu d’images.
     Questions fabriquées avec PHONO_PICS (sons codés, un caractère par son). Réglage : settings.xact = { debut: { n, err, off:[niveaux éteints] }, fin: {…} }.
     Progression : progress.xact = { debut: { lv:{clé:1}, loop:{son:true}, tries }, fin: {…} } (aucune migration). */
  var XA_LONG = "fsSvlrmZzn", XA_BREF = "ptkbdg", XA_NEARC = { p: "b", b: "p", t: "d", d: "t", k: "g", g: "k", f: "v", v: "f", s: "z", z: "s", S: "Z", Z: "S", m: "n", n: "m" };
  var XA_NEARV = { o: "O", O: "o", a: "A", A: "a", y: "U", U: "y", I: "e", i: "j", j: "i" };
  var XA_LET = { f: "f", s: "s", v: "v", l: "l", r: "r", m: "m", Z: "j", z: "z", n: "n", p: "p", t: "t", b: "b", d: "d", g: "g", k: "c" };
  var XACTS = {
    debut: { icon: "🚀", name: "J’entends le début", n: 6, err: 1, levels: [
      { k: "long", name: "Sons qui durent (f, s, ch, v, l, r, m, j)", set: XA_LONG },
      { k: "bref", name: "Sons brefs (p, t, c, b, d, g)", set: XA_BREF },
      { k: "proche", name: "Sons proches en piège (p / b, t / d, f / v, c / g)", set: XA_LONG + XA_BREF, near: true },
      { k: "lettre", name: "Avec les lettres, comme à l’évaluation", set: XA_LONG + XA_BREF, letters: true, n: 10, err: 2 }] },
    fin: { icon: "🏁", name: "J’entends la fin", n: 6, err: 1, levels: [
      { k: "voy", name: "Voyelle à la fin (a, i, o, u, é)", set: "aioye" },
      { k: "nas", name: "On, an, in, ou à la fin", set: "OAIU" },
      { k: "cons", name: "Consonne à la fin (r, l, t, ch…)", set: "rltSkpbdgmnfvszZj" }] },
    /* Mathématiques du point d’étape de janvier (exercices 7 et 15, 8, 14). Depuis le 10/12/2026 : activités du Zoo de Calcul (labo-calcul.html, CalcEngine.XLEVELS) ; questions fabriquées ici. */
    resous: { icon: "🧩", name: "Je résous", math: "prob", unit: "problèmes", n: 3, err: 1, levels: [
      { k: "ajout", name: "On ajoute, jusqu’à 10 (il en gagne…)" },
      { k: "retrait", name: "On enlève, jusqu’à 10 (il en donne, il recule…)" },
      { k: "tout", name: "Deux collections, jusqu’à 20 (combien en tout ?)" },
      { k: "manque", name: "Ce qui manque (combien de cassés ?)" },
      { k: "ecart", name: "De plus, de moins (hier, j’en avais 5 de moins)" }] },
    compare: { icon: "⚖️", name: "Je compare", math: "cmp", unit: "bonnes réponses en 1 minute", n: 15, err: 2, levels: [
      { k: "c10", name: "Nombres jusqu’à 10", max: 9 },
      { k: "c20", name: "Nombres jusqu’à 20", max: 20 },
      { k: "c40", name: "Nombres jusqu’à 40", max: 39 },
      { k: "c99", name: "Chiffres inversés (13 et 31), jusqu’à 99", max: 99, flip: true }] },
    place: { icon: "📏", name: "Je place", math: "line", unit: "lignes", n: 8, err: 2, levels: [
      { k: "l10", name: "Ligne de 0 à 10", from: [0], len: 10, step: 1 },
      { k: "l20", name: "Ligne de 0 à 20", from: [0], len: 20, step: 1 },
      { k: "lx", name: "Lignes qui ne partent pas de 0 (10 à 20, 20 à 30…)", from: [10, 20, 30, 40], len: 10, step: 1 },
      { k: "l100", name: "De 10 en 10, jusqu’à 100", from: [0], len: 100, step: 10 }] }
  };
  function xaInt(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function xaChoices(ans, near, st) {
    var out = [ans]; st = st || 1;
    near.concat([ans + st, ans - st, ans + 2 * st, ans - 2 * st, ans + 3 * st, ans + 10, ans - 3 * st, ans + 4 * st, ans + 5 * st]).forEach(function (v) { if (out.length < 6 && v >= 0 && out.indexOf(v) < 0) out.push(v); });
    return phonoShuffle(out);
  }
  var XA_WHO = [["Pierre", "Il", "il"], ["Sophie", "Elle", "elle"], ["Hugo", "Il", "il"], ["Lina", "Elle", "elle"], ["Tom", "Il", "il"], ["Inès", "Elle", "elle"]];
  var XA_OBJ = ["billes", "images", "cartes", "bonbons", "perles", "crayons"];
  function xaProblem(k) {
    var w = XA_WHO[xaInt(0, XA_WHO.length - 1)], o = XA_OBJ[xaInt(0, XA_OBJ.length - 1)], a, b, ans, t;
    if (k === "ajout") { a = xaInt(1, 6); b = xaInt(1, Math.min(5, 10 - a)); ans = a + b;
      t = xaInt(0, 1) ? w[0] + " a " + a + " " + o + ". " + w[1] + " en gagne " + b + " à la récréation. Combien en a-t-" + w[2] + " maintenant ?"
        : w[0] + " est sur la case " + a + ". " + w[1] + " avance de " + b + (b > 1 ? " cases" : " case") + ". Sur quelle case va-t-" + w[2] + " arriver ?"; }
    else if (k === "retrait") { a = xaInt(4, 10); b = xaInt(1, a - 1); ans = a - b;
      t = xaInt(0, 1) ? w[0] + " joue au jeu de l’oie. " + w[1] + " est sur la case " + a + ". " + w[1] + " doit reculer de " + b + (b > 1 ? " cases" : " case") + ". Sur quelle case va-t-" + w[2] + " arriver ?"
        : w[0] + " a " + a + " " + o + ". " + w[1] + " en donne " + b + ". Combien lui en reste-t-il ?"; }
    else if (k === "tout") { a = xaInt(6, 9); b = xaInt(Math.max(3, 11 - a), 9); ans = a + b;
      t = xaInt(0, 1) ? "Dans la classe, il y a " + a + " chaises blanches et " + b + " chaises rouges. Combien y a-t-il de chaises en tout dans la classe ?"
        : "Dans le panier, il y a " + a + " pommes rouges et " + b + " pommes vertes. Combien y a-t-il de pommes en tout dans le panier ?"; }
    else if (k === "manque") { a = xaInt(6, 10); b = xaInt(2, a - 2); ans = a - b;
      t = xaInt(0, 1) ? "Il y avait " + a + " verres dans la cuisine. Il n’en reste plus que " + b + ". Combien y en a-t-il eu de cassés ?"
        : w[0] + " avait " + a + " " + o + ". Maintenant, " + w[2] + " en a seulement " + b + ". Combien en a-t-" + w[2] + " perdu ?"; }
    else { a = xaInt(6, 10); b = xaInt(2, a - 2);
      if (xaInt(0, 1)) { ans = a - b; t = "Aujourd’hui, j’ai " + a + " copains avec moi dans la cour. Hier, j’en avais " + b + " de moins. Avec combien de copains je jouais hier ?"; }
      else { ans = a + b; t = w[0] + " a " + a + " " + o + ". Son ami en a " + b + " de plus. Combien de " + o + " a son ami ?"; } }
    return { math: "prob", text: t, choices: xaChoices(ans, [a, b, a + b, Math.abs(a - b)]), ans: ans };
  }
  function xaPairs(L, n) {
    var out = [], seen = Object.create(null);
    for (var guard = 0; out.length < n && guard < 2000; guard++) {
      var a, b;
      if (L.flip && out.length % 2 === 0) { var d = xaInt(1, 8), u = xaInt(d + 1, 9); a = d * 10 + u; b = u * 10 + d; if (xaInt(0, 1)) { var t = a; a = b; b = t; } }
      else { a = xaInt(L.max > 20 ? 10 : 1, L.max); b = L.max > 20 ? Math.max(10, Math.min(L.max, a + (xaInt(0, 1) ? 1 : -1) * xaInt(1, 9))) : xaInt(1, L.max); }
      if (a === b || seen[a + "," + b]) continue;
      seen[a + "," + b] = 1; out.push({ a: a, b: b });
    }
    return out;
  }
  function xaLine(L) {
    var from = L.from[xaInt(0, L.from.length - 1)], ticks = L.len / L.step, i = xaInt(1, ticks - 1), at = from + i * L.step;
    return { math: "line", from: from, to: from + L.len, step: L.step, at: at, ans: at,
      choices: xaChoices(at, [at + L.step, at - L.step, at + 2 * L.step, at - 2 * L.step, at + 3 * L.step, at - 3 * L.step].filter(function (v) { return v >= from && v <= from + L.len; }), L.step) };
  }
  function xaKey(act, code) { var c = act === "fin" ? code.charAt(code.length - 1) : code.charAt(0); return c === "E" ? "e" : c; }
  function xaNear(a, b) { return XA_NEARC[a] === b || XA_NEARV[a] === b || XA_NEARV[b] === a; }
  function xaNum(v, def, lo, hi) { v = Math.round(Number(v)); return v >= lo && v <= hi ? v : def; }
  function xaCfgClean(c) {
    var out = {};
    Object.keys(XACTS).forEach(function (act) {
      var x = c && c[act] && typeof c[act] === "object" ? c[act] : {}, A = XACTS[act];
      out[act] = { n: xaNum(x.n, 0, 3, A.math === "cmp" ? 40 : 12), err: x.err == null ? -1 : xaNum(x.err, -1, 0, 5),
        off: (Array.isArray(x.off) ? x.off : []).filter(function (k) { return A.levels.some(function (l) { return l.k === k; }); }) };
      if (out[act].off.length >= A.levels.length) out[act].off = [];   /* tout éteindre = tout rallumer (éteindre l’activité se fait dans le parcours) */
    });
    return out;
  }
  function xaRule(act, lvl, cfg) {
    var A = XACTS[act], L = A.levels[lvl] || {}, c = (cfg && cfg[act]) || {};
    return { n: c.n || L.n || A.n, err: c.err >= 0 ? c.err : (L.err != null ? L.err : A.err) };
  }
  /* Empreinte du contenu, indépendante de l'ordre des questions et des réponses. */
  function xaSeriesId(list) {
    var text = JSON.stringify(list.map(function (q) {
      return JSON.stringify([q.say, q.choices.map(function (c) { return Array.isArray(c) ? c[1] : c; }).sort()]);
    }).sort()), h = 2166136261;
    for (var i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    return (h >>> 0).toString(16);
  }
  function xaRecent(hist) {
    var seen = Object.create(null);
    return (Array.isArray(hist) ? hist.slice(-20) : []).filter(function (h) {
      return h && typeof h.id === "string" && /^[a-f0-9]{1,8}$/.test(h.id) && typeof h.k === "string" &&
        typeof h.t === "number" && Number.isFinite(h.t) && h.t > 0 && typeof h.ok === "boolean";
    }).sort(function (a, b) { return b.t - a.t; }).filter(function (h) {
      var key = h.k + ":" + h.id; if (seen[key]) return false; seen[key] = 1; return true;
    }).slice(0, 3).reverse().map(function (h) { return { id: h.id, k: h.k, t: h.t, ok: h.ok }; });
  }
  function xaProgClean(p) {
    var out = {};
    Object.keys(XACTS).forEach(function (act) {
      var x = p && p[act] && typeof p[act] === "object" ? p[act] : {}, lv = {}, loop = {};
      Object.keys(x.lv && typeof x.lv === "object" ? x.lv : {}).slice(0, 20).forEach(function (k) { if (x.lv[k]) lv[k] = 1; });
      Object.keys(x.loop && typeof x.loop === "object" ? x.loop : {}).slice(0, 200).forEach(function (k) { if (x.loop[k]) loop[k] = true; });
      out[act] = { lv: lv, loop: loop, tries: xaNum(x.tries, 0, 0, 100000) };
      /* tour en cours d’une insertion à plusieurs exercices (parcours GS à la carte) : exercices déjà joués, par clé de passage */
      var pass = {}, np = 0;
      Object.keys(x.pass && typeof x.pass === "object" ? x.pass : {}).slice(0, 40).forEach(function (k) { var c = Math.floor(Number(x.pass[k]) || 0); if (c > 0 && c < 10 && k.length <= 40 && !loop[k]) { pass[k] = c; np++; } });
      if (np) out[act].pass = pass;
      if (act === "debut" || act === "fin") {
        var recent = xaRecent(x.hist);
        if (recent.length) out[act].hist = recent;
      }
    });
    return out;
  }
  /* niveau à faire : le premier niveau allumé pas encore réussi ; -1 = tout est réussi */
  function xaLevel(act, prog, cfg) {
    var A = XACTS[act], off = ((cfg && cfg[act]) || {}).off || [], lv = ((prog && prog[act]) || {}).lv || {};
    for (var i = 0; i < A.levels.length; i++) if (off.indexOf(A.levels[i].k) < 0 && !lv[A.levels[i].k]) return i;
    return -1;
  }
  /* n questions : { say: mot dit, key: son, choices: [[emoji, mot]…], ok: rang } ; niveau « lettres » : choices = lettres */
  function xaBuild(act, lvl, n) {
    var A = XACTS[act], L = A && A.levels[lvl]; if (!L) return [];
    if (A.math === "prob") { var probs = [], told = Object.create(null); for (var pq = 0; probs.length < n && pq < 100; pq++) { var pb = xaProblem(L.k); if (!told[pb.text]) { told[pb.text] = 1; probs.push(pb); } } return probs; }
    if (A.math === "cmp") return xaPairs(L, 60);
    if (A.math === "line") { var lines = [], had = Object.create(null); for (var lq = 0; lines.length < n && lq < 200; lq++) { var ln = xaLine(L); if (!had[ln.from + ":" + ln.at]) { had[ln.from + ":" + ln.at] = 1; lines.push(ln); } } return lines; }
    var by = Object.create(null), LETTERS = "bcdfgjlmnprstvz".split("");
    PHONO_PICS.forEach(function (p) {
      var k = xaKey(act, p[2]); if (L.set.indexOf(k) < 0) return;
      if (L.letters && p[1].charAt(0) !== XA_LET[k]) return;   /* « cerise », « girafe », « kiwi » : la première lettre ne fait pas le son habituel */
      (by[k] = by[k] || []).push(p);
    });
    var keys = phonoShuffle(Object.keys(by).filter(function (k) { return by[k].length >= (L.letters ? 1 : 2) && (!L.near || XA_NEARC[k]); })), out = [], used = Object.create(null);
    if (!keys.length) return out;
    for (var q = 0; q < n; q++) {
      var k = keys[q % keys.length], pool = phonoShuffle(by[k]).sort(function (a, b) { return (used[a[1]] || 0) - (used[b[1]] || 0); }), target = pool[0];
      used[target[1]] = (used[target[1]] || 0) + 1;
      if (L.letters) {
        var good = XA_LET[k], near = XA_LET[XA_NEARC[k]], rest = phonoShuffle(LETTERS.filter(function (x) { return x !== good && x !== near; })), ch = [good];
        if (near && near !== good) ch.push(near);
        while (ch.length < 5) ch.push(rest.shift());
        ch = phonoShuffle(ch);
        out.push({ say: target[1], key: k, letters: true, choices: ch, ok: ch.indexOf(good) });
        continue;
      }
      var goodPic = pool[1]; used[goodPic[1]] = (used[goodPic[1]] || 0) + 1;
      var others = phonoShuffle(PHONO_PICS.filter(function (p) { var o = xaKey(act, p[2]); return o !== k && p[1] !== target[1] && (L.near || !xaNear(k, o)); })), traps = [], seen = Object.create(null);
      if (L.near) { var nearPic = others.filter(function (p) { return xaKey(act, p[2]) === XA_NEARC[k]; })[0]; if (nearPic) { traps.push(nearPic); seen[XA_NEARC[k]] = 1; } }
      others.forEach(function (p) { var o = xaKey(act, p[2]); if (traps.length < 3 && !seen[o] && traps.indexOf(p) < 0) { traps.push(p); seen[o] = 1; } });
      if (traps.length < 3) continue;
      var list = phonoShuffle([goodPic].concat(traps));
      out.push({ say: target[1], key: k, choices: list.map(function (p) { return [p[0], p[1]]; }), ok: list.indexOf(goodPic) });
    }
    return out;
  }
  /* ===== « Je décompose » (demandé par Gabriel le 08/12/2026) : l'élève entend un mot transparent et le découpe en syllabes, puis en sons, puis choisit les lettres.
     Deux mots par son. Réglage de l'enseignant : settings.decomp.items[son] = [{w:"riche", cut:"r i / ch e", traps:["j","s","a"]}, …] (au plus 2) ; sans réglage, mots choisis ici. ===== */
  var DECOMP_VOW = /^[aeiouyéèêàâîôûù]/, DECOMP_MAX = 2;
  /* graphèmes « transparents » : une lettre = un son (ni h muet, ni x = deux sons), ou un graphème simple appris tel quel */
  var DECOMP_OK = /^([a-gi-wyzéèê]|ch|ou|on|an|oi|au|in|eu|ai|en|un|gn|ph|ain|oin)$/;
  var DECOMP_NEAR = [["b", "d", "p", "q"], ["m", "n"], ["f", "v"], ["s", "z", "ch", "j"], ["t", "d"], ["c", "g", "k"], ["a", "o", "e"], ["i", "u", "y"], ["é", "è", "e"], ["ou", "on", "oi"], ["an", "on", "in"], ["l", "r"], ["au", "ou", "eu"]];
  /* syllabes d'une suite de graphèmes : une voyelle par syllabe ; une consonne entre deux voyelles va avec la suivante ; deux consonnes se partagent, sauf « consonne + l / r » */
  function decompSyl(gs) {
    var vow = [], out = [], i;
    gs.forEach(function (g, k) { if (DECOMP_VOW.test(g)) vow.push(k); });
    if (!vow.length) return null;
    var start = 0;
    for (i = 0; i < vow.length; i++) {
      var end;
      if (i === vow.length - 1) end = gs.length;
      else {
        var n = vow[i + 1] - vow[i] - 1, last = gs[vow[i + 1] - 1], prev = gs[vow[i + 1] - 2];
        end = n <= 1 ? vow[i] + 1 : (/^[lr]$/.test(last) && n >= 2 && !/^[lrmn]$/.test(prev) ? vow[i + 1] - 2 : vow[i + 1] - 1);
      }
      out.push(gs.slice(start, end)); start = end;
    }
    return out;
  }
  function decompTraps(gs) {
    var out = [];
    gs.forEach(function (g) { DECOMP_NEAR.forEach(function (grp) { if (grp.indexOf(g) >= 0) grp.forEach(function (x) { if (gs.indexOf(x) < 0 && out.indexOf(x) < 0) out.push(x); }); }); });
    ["a", "s", "m"].forEach(function (x) { if (out.length < 3 && gs.indexOf(x) < 0 && out.indexOf(x) < 0) out.push(x); });
    return out.slice(0, 4);
  }
  /* « r i / ch e » → [["r","i"],["ch","e"]] */
  function decompCut(text) {
    var syl = String(text || "").toLowerCase().split("/").map(function (p) { return p.trim().split(/[\s,;-]+/).filter(Boolean); }).filter(function (a) { return a.length; });
    return syl.length ? syl : null;
  }
  /* proposition de découpage pour un mot tapé par l'enseignant : graphèmes simples les plus longs d'abord, puis syllabes */
  function decompGuess(word) {
    var w = String(word || "").toLowerCase().trim(), gs = [], i = 0, D = ["ain", "oin", "ch", "ou", "on", "an", "oi", "au", "in", "eu", "ai", "en", "un", "gn", "ph", "qu"];
    if (!w || /[^a-zàâéèêëîïôûùç]/.test(w)) return null;
    while (i < w.length) {
      var hit = D.filter(function (d) { return w.substr(i, d.length) === d && !(/^(on|an|in|en|un|ain|oin)$/.test(d) && DECOMP_VOW.test(w.charAt(i + d.length))); })[0] || w.charAt(i);
      gs.push(hit); i += hit.length;
    }
    return decompSyl(gs);
  }
  function decompCutText(syl) { return syl.map(function (a) { return a.join(" "); }).join(" / "); }
  /* un mot réglé par l'enseignant : le découpage doit redonner le mot, 5 syllabes et 4 sons par syllabe au plus */
  function decompItem(x) {
    if (!x || typeof x !== "object") return null;
    var w = String(x.w || "").toLowerCase().trim(), syl = Array.isArray(x.syl) ? x.syl : decompCut(x.cut);
    if (!w || w.length > 24 || !syl || syl.length > 5) return null;
    syl = syl.map(function (a) { return (Array.isArray(a) ? a : []).map(function (g) { return String(g).toLowerCase().trim(); }).filter(function (g) { return g && g.length <= 4; }); });
    if (syl.some(function (a) { return !a.length || a.length > 4; })) return null;
    if (syl.map(function (a) { return a.join(""); }).join("") !== w) return null;
    var gs = [].concat.apply([], syl), traps = [];
    (Array.isArray(x.traps) ? x.traps : []).forEach(function (t) { t = String(t).toLowerCase().trim(); if (t && t.length <= 4 && gs.indexOf(t) < 0 && traps.indexOf(t) < 0 && traps.length < 6) traps.push(t); });
    return { w: w, syl: syl, traps: traps.length ? traps : decompTraps(gs) };
  }
  function decompCfgClean(c) {
    var out = { items: {} }, src = c && c.items && typeof c.items === "object" && !Array.isArray(c.items) ? c.items : {};
    Object.keys(src).slice(0, 80).forEach(function (id) {
      var list = (Array.isArray(src[id]) ? src[id] : []).map(decompItem).filter(Boolean).slice(0, DECOMP_MAX);
      if (list.length) out.items[id] = list;
    });
    return out;
  }
  /* mots du Zoo pour un son : transparents (une lettre ou un graphème appris par son, pas de lettre doublée), 2 ou 3 syllabes de préférence, qui contiennent une écriture du son */
  /* la banque de mots commence au son « r » : quelques mots transparents pour les premiers sons */
  var DECOMP_EXTRA = ["l-i-l-a", "é-l-u", "f-i-l", "e-l-f-e", "f-i-ch-e", "l-è-ch-e", "s-a-l-e", "s-o-l-o", "l-a-m-e", "a-m-i", "r-i-ch-e"];
  var DECOMP_CACHE = {};
  function decompAuto(soundId, order) {
    var ids = order && order.length ? order : DEFAULT_ORDER, key = soundId + "|" + ids.join(","), pos = {};
    if (DECOMP_CACHE[key]) return DECOMP_CACHE[key];
    ids.forEach(function (id, k) { if (!(id in pos)) pos[id] = k; });
    if (!(soundId in pos)) return [];
    var cand = [];
    var seen = {};
    DECOMP_EXTRA.concat(WORD_POOL).forEach(function (w) {
      if (w.indexOf("/") >= 0 || seen[w]) return;
      seen[w] = 1;
      var gs = w.split("-"), has = false, ok = true, last = -1;
      gs.forEach(function (g, k) {
        var sd = GRAPH_SOUND[g], r = sd in pos ? pos[sd] : -1;
        if (sd === undefined || r < 0 || r > pos[soundId]) ok = false;
        if (sd === soundId) has = true;
        if (k && g === gs[k - 1]) ok = false;
        if (!DECOMP_OK.test(g)) ok = false;
        if (k && DECOMP_VOW.test(g) && DECOMP_VOW.test(gs[k - 1])) ok = false;   /* deux voyelles qui se suivent (« rue ») : découpage peu sûr pour un CP */
        if (r > last) last = r;
      });
      if (!ok || !has || gs.length < 2 || gs.length > 7) return;
      var syl = decompSyl(gs); if (!syl || syl.length > 4 || syl.some(function (a) { return a.length > 3; })) return;
      cand.push({ w: gs.join(""), syl: syl, traps: decompTraps(gs), score: (syl.length === 2 ? 0 : syl.length === 3 ? 1 : syl.length === 1 ? 3 : 2) + (GRAPH_SOUND[gs[0]] === soundId ? 0 : 0.5) + (gs.length < 3 ? 2 : 0) });
    });
    cand.sort(function (a, b) { return a.score - b.score || a.w.length - b.w.length || (a.w < b.w ? -1 : 1); });
    if (cand.length > 1 && cand[1].w.slice(0, 2) === cand[0].w.slice(0, 2)) { var alt = cand.filter(function (c) { return c.w.slice(0, 2) !== cand[0].w.slice(0, 2); })[0]; if (alt) { cand.splice(cand.indexOf(alt), 1); cand.splice(1, 0, alt); } }
    var out = cand.slice(0, DECOMP_MAX).map(function (c) { return { w: c.w, syl: c.syl, traps: c.traps }; });
    DECOMP_CACHE[key] = out;
    return out;
  }
  function decompFor(soundId, order, cfg) { var mine = cfg && cfg.items && cfg.items[soundId]; return mine && mine.length ? mine : decompAuto(soundId, order); }
  /* ce que dit la voix pour un son isolé (« ch » → « cheu ») */
  function decompSay(g) {
    var hit = LISTEN_ITEMS.filter(function (e) { return String(e[1]).split(",").indexOf(g) >= 0; })[0];
    return hit ? hit[2] : (SYL_SAY_FIX[g] || g);
  }
  /* Progression du vocabulaire : l’ordre choisi par l’enseignant (settings.vocabOrder), puis les imagiers qu’il n’a pas encore rangés, sans ceux qu’il a retirés (settings.vocabSkip) */
  function vocabOrderOf(catalogIds, order, skip) {
    var out = [], off = Array.isArray(skip) ? skip : [];
    (Array.isArray(order) ? order : []).concat(catalogIds || []).forEach(function (id) { if ((catalogIds || []).indexOf(id) >= 0 && out.indexOf(id) < 0 && off.indexOf(id) < 0) out.push(id); });
    return out;
  }
  function pathClean(x, catalog) {
    var list = Array.isArray(x) ? x : (x && Array.isArray(x.steps) ? x.steps : null), out = [];
    if (!list) return null;
    list.forEach(function (a) { if ((catalog ? catalog.indexOf(a) >= 0 : (PATH_ACTS.indexOf(a) >= 0 || PATH_EXTRA.indexOf(a) >= 0)) && out.indexOf(a) < 0) out.push(a); });
    if (!out.length) return null;
    var r = out.indexOf("read"), c = out.indexOf("compr");
    if (r >= 0 && c >= 0 && c < r) { out.splice(c, 1); out.splice(out.indexOf("read") + 1, 0, "compr"); }
    return out;
  }
  /* boucle d’un élève : la sienne, sinon celle de sa classe, sinon l’ordre habituel */
  function pathFor(paths, studentId, classId, catalog, defaults) {
    var P = paths && typeof paths === "object" ? paths : {}, S = P.students && typeof P.students === "object" ? P.students : {}, K = P.classes && typeof P.classes === "object" ? P.classes : {};
    return pathClean(studentId && S[studentId], catalog) || pathClean(classId && K[classId], catalog) || (defaults === null ? null : (defaults || PATH_ACTS).slice());
  }
  // Réglage facultatif du module Lecture CP ; une boucle personnalisée dans Ma classe garde la priorité.
  function pathBySoundClean(raw) {
    var out = {};
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
    Object.keys(raw).slice(0, 100).forEach(function (id) {
      if (!/^[a-z0-9éèêëàçîôùûï_-]{1,20}$/i.test(id)) return;
      var steps = pathClean(raw[id]);
      if (steps && steps.join() !== PATH_ACTS.join()) out[id] = steps;
    });
    return out;
  }
  function defaultPathBySound(paths, studentId, classId) {
    if (!paths || (paths.students && paths.students[studentId]) || (paths.classes && paths.classes[classId])) return {};
    return pathBySoundClean(paths.moduleBySound);
  }
  /* Parcours visuel d’une étape (15/12/2026) : boucle propre à UN élève pour UN son,
     paths.bySound = { students: { idÉlève: { son: [activités] } } }. Elle gagne sur tout le reste pour ce son seulement ;
     les autres sons, les autres élèves et la classe ne sont pas touchés. */
  function pathStepsClean(raw) {
    var out = {};
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
    Object.keys(raw).slice(0, 100).forEach(function (id) {
      if (!/^[a-z0-9éèêëàçîôùûï_-]{1,20}$/i.test(id)) return;
      var steps = pathClean(raw[id]);
      if (steps) out[id] = steps;
    });
    return out;
  }
  function pathBySoundFor(paths, studentId, classId) {
    var out = defaultPathBySound(paths, studentId, classId), all = paths && paths.bySound && paths.bySound.students;
    var mine = pathStepsClean(all && typeof all === "object" && studentId ? all[studentId] : null);
    Object.keys(mine).forEach(function (id) { out[id] = mine[id]; });
    return out;
  }
  /* Une activité rallumée ne fait pas revenir en arrière : plan.from[activité] = premier son où elle compte (« * » = aucun) */
  function pathNeeds(steps, plan, ids, id, act) {
    if (steps.indexOf(act) < 0) return false;
    var f = plan && plan.from ? plan.from[act] : null;
    if (!f) return true;
    if (f === "*") return false;
    var a = ids.indexOf(f);
    return a < 0 || ids.indexOf(id) >= a;
  }
  /* À appeler quand la boucle change : note, pour chaque activité qui vient d’être allumée, le son en cours de l’élève */
  function pathPlanNext(plan, steps, currentId) {
    var old = plan && Array.isArray(plan.steps) ? plan.steps : PATH_ACTS, from = {}, prev = plan && plan.from && typeof plan.from === "object" ? plan.from : {};
    steps.forEach(function (a) { if (old.indexOf(a) < 0) from[a] = currentId || "*"; else if (prev[a]) from[a] = prev[a]; });
    return { steps: steps.slice(), from: from };
  }
  function pathPlanClean(x) {
    var out = { steps: pathClean(x) || PATH_ACTS.slice(), from: {} };
    if (x && x.from && typeof x.from === "object") PATH_ACTS.concat(PATH_EXTRA).forEach(function (a) { if (typeof x.from[a] === "string" && x.from[a].length < 20) out.from[a] = x.from[a]; });
    return out;
  }
  /* Tuiles des sons : les paires d’écritures qui se ressemblent (à toucher, piège). Une seule liste pour l’exercice donné (pedagogie.js)
     et pour le tour « Tuiles des sons » de la boucle GS (gs-carte.js : clé « b_d »). */
  var TILE_PAIRS = [["b", "d"], ["p", "q"], ["m", "n"], ["f", "v"], ["t", "d"], ["ou", "on"], ["on", "an"], ["an", "in"], ["ch", "j"], ["é", "è"]];
  function tilePairs() { return TILE_PAIRS.map(function (pr) { return { k: pr.join("_"), pair: pr.slice(), name: "« " + pr[0] + " » à toucher, « " + pr[1] + " » en piège" }; }); }
  window.ZooExo = {
    TILE_PAIRS: TILE_PAIRS, tilePairs: tilePairs,
    XACTS: XACTS, xaCfgClean: xaCfgClean, xaRule: xaRule, xaProgClean: xaProgClean, xaRecent: xaRecent, xaSeriesId: xaSeriesId, xaLevel: xaLevel, xaBuild: xaBuild,
    decompGuess: decompGuess, decompSyl: decompSyl, decompTraps: decompTraps, decompCut: decompCut, decompCutText: decompCutText, decompItem: decompItem, decompCfgClean: decompCfgClean, decompAuto: decompAuto, decompFor: decompFor, decompSay: decompSay,
    PATH_ACTS: PATH_ACTS, PATH_EXTRA: PATH_EXTRA, vocabOrderOf: vocabOrderOf, pathClean: pathClean, pathFor: pathFor, pathBySoundClean:pathBySoundClean, defaultPathBySound:defaultPathBySound, pathStepsClean: pathStepsClean, pathBySoundFor: pathBySoundFor, pathNeeds: pathNeeds, pathPlanNext: pathPlanNext, pathPlanClean: pathPlanClean,
    workedSounds: workedSounds, LISTEN_ITEMS: LISTEN_ITEMS, LISTEN_SKIP: LISTEN_SKIP, SYL_VOWELS: SYL_VOWELS, SYL_E_WORDS: SYL_E_WORDS, LISTEN_SYL_CONS: LISTEN_SYL_CONS,
    LISTEN_SYL_VOW: LISTEN_SYL_VOW, SYL_NO_INVERSE: SYL_NO_INVERSE, SYL_SAY_FIX: SYL_SAY_FIX, LISTEN_WORDS: LISTEN_WORDS,
    wordsFor: wordsFor, sylConsAll: sylConsAll, sylConsByG: sylConsByG, sylOK: sylOK, sylVowSay: sylVowSay, sylSay: sylSay, exoAuto: exoAuto,
    PHONO_PICS: PHONO_PICS, PHONO_SOUNDS: PHONO_SOUNDS, phonoKey: phonoKey, phonoOffered: phonoOffered, phonoBuild: phonoBuild,
    COMPR_PICS: COMPR_PICS, comprWords: comprWords, comprHas: comprHas, comprBuild: comprBuild
  };
})();
