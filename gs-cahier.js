/* Activités de grande section du cahier « Zoo des savoirs » (19/12/2026, demandé par Gabriel) : banque de mots et règles, sans écran.
   Chargé par zoo-connecte.html (élève), enseignants.html (fiche, écoute des mots) et les essais (tools/test_gs_cahier.js). ES5 (anciens iPad).

   1) « Je compte les syllabes » : l’enfant entend UN mot seul (sans article, sans texte, sans découpage audio) et répond 1, 2, 3 ou 4.
   2) « Je trouve le son » : il entend un son puis un mot ; une case par syllabe ; il touche la case où il entend le son (le phonème entendu,
      jamais la lettre écrite). Mots de 2 syllabes ou plus, où le son n’est présent que dans UNE syllabe.

   Banque (BANK) : [mot, découpage écrit utilisé en classe, sons de chaque syllabe (codes de exo-data.js : A = an, O = on, I = in, U = ou, y = u,
   e = é, E = è, 2 = eu, S = ch, Z = j, N = gn, j = ill, w = ou de « oi »), consonne double à la frontière de deux syllabes écrites].
   Critères d’entrée : nombre de syllabes identique à l’oral dans les prononciations usuelles (y compris du Sud) et dans le découpage écrit ;
   donc AUCUN mot avec un e final ou intérieur qui peut se dire ou non (biche, samedi, hippopotame, tomate), ni de voyelles qui se suivent et
   peuvent se dire en une ou deux syllabes (lion, avion, piano, panier, radiateur).

   CONTRÔLE AUDIO : un mot n’est « activable » que si
     a) son enregistrement existe dans audio/gs-mots.json (clip + empreinte du fichier final, fabriqués par tools/build_gs_mots_audio.py), ET
     b) un adulte a écouté CE fichier et l’a validé : OK_STATIC ci-dessous (liste du dépôt) ou réglage de l’enseignant
        settings.gsMots = { ok: { mot: empreinte }, no: { mot: 1 } } (Ma classe › fiche GS › Son parcours › « 🎧 Mots à écouter »).
   Une validation est liée à l’empreinte : si le son d’un mot est refait, il redevient « à écouter ». Un mot marqué douteux (no) est exclu.
   La voix de synthèse et les contrôles automatiques ne valent PAS validation : OK_STATIC ne reçoit que des clips écoutés par un adulte. */
(function (root) {
  "use strict";
  var BANK = [
    /* 1 syllabe */
    ["chat", "chat", "Sa"], ["lit", "lit", "li"], ["nez", "nez", "ne"], ["pont", "pont", "pO"], ["rat", "rat", "ra"], ["loup", "loup", "lU"],
    ["main", "main", "mI"], ["pain", "pain", "pI"], ["dos", "dos", "do"], ["feu", "feu", "f2"], ["roi", "roi", "rwa"], ["chou", "chou", "SU"],
    ["riz", "riz", "ri"], ["banc", "banc", "bA"], ["sac", "sac", "sak"], ["bol", "bol", "bol"], ["bus", "bus", "bys"], ["seau", "seau", "so"],
    ["vent", "vent", "vA"], ["nid", "nid", "ni"],
    /* 2 syllabes */
    ["vélo", "vé-lo", "ve-lo"], ["cactus", "cac-tus", "kak-tys"], ["lapin", "la-pin", "la-pI"], ["bateau", "ba-teau", "ba-to"], ["moto", "mo-to", "mo-to"],
    ["ballon", "bal-lon", "ba-lO", "l"], ["mouton", "mou-ton", "mU-tO"], ["cadeau", "ca-deau", "ka-do"], ["robot", "ro-bot", "ro-bo"], ["tapis", "ta-pis", "ta-pi"],
    ["souris", "sou-ris", "sU-ri"], ["cochon", "co-chon", "ko-SO"], ["radis", "ra-dis", "ra-di"], ["gâteau", "gâ-teau", "ga-to"], ["château", "châ-teau", "Sa-to"],
    ["panda", "pan-da", "pA-da"], ["bébé", "bé-bé", "be-be"], ["canard", "ca-nard", "ka-nar"], ["poussin", "pous-sin", "pU-sI", "s"], ["marteau", "mar-teau", "mar-to"],
    ["chapeau", "cha-peau", "Sa-po"], ["bijou", "bi-jou", "bi-ZU"], ["hibou", "hi-bou", "i-bU"], ["judo", "ju-do", "Zy-do"], ["bonbon", "bon-bon", "bO-bO"],
    ["sapin", "sa-pin", "sa-pI"], ["jardin", "jar-din", "Zar-dI"], ["rideau", "ri-deau", "ri-do"], ["lama", "la-ma", "la-ma"], ["ruban", "ru-ban", "ry-bA"],
    ["citron", "ci-tron", "si-trO"], ["matin", "ma-tin", "ma-tI"], ["balai", "ba-lai", "ba-lE"], ["tutu", "tu-tu", "ty-ty"], ["pinceau", "pin-ceau", "pI-so"],
    ["manteau", "man-teau", "mA-to"], ["toucan", "tou-can", "tU-kA"], ["fourmi", "four-mi", "fUr-mi"], ["bureau", "bu-reau", "by-ro"],
    /* 3 syllabes */
    ["domino", "do-mi-no", "do-mi-no"], ["lavabo", "la-va-bo", "la-va-bo"], ["pantalon", "pan-ta-lon", "pA-ta-lO"], ["kangourou", "kan-gou-rou", "kA-gU-rU"],
    ["chocolat", "cho-co-lat", "So-ko-la"], ["éléphant", "é-lé-phant", "e-le-fA"], ["perroquet", "per-ro-quet", "pE-ro-kE", "r"], ["papillon", "pa-pil-lon", "pa-pi-jO", "j"],
    ["toboggan", "to-bog-gan", "to-bo-gA", "g"], ["pyjama", "py-ja-ma", "pi-Za-ma"], ["cinéma", "ci-né-ma", "si-ne-ma"], ["ananas", "a-na-nas", "a-na-nas"],
    ["animal", "a-ni-mal", "a-ni-mal"], ["canapé", "ca-na-pé", "ka-na-pe"], ["caméra", "ca-mé-ra", "ka-me-ra"], ["escargot", "es-car-got", "Es-kar-go"],
    ["champignon", "cham-pi-gnon", "SA-pi-NO"], ["parasol", "pa-ra-sol", "pa-ra-sol"], ["abricot", "a-bri-cot", "a-bri-ko"], ["kimono", "ki-mo-no", "ki-mo-no"],
    ["pélican", "pé-li-can", "pe-li-kA"], ["haricot", "ha-ri-cot", "a-ri-ko"], ["numéro", "nu-mé-ro", "ny-me-ro"], ["potiron", "po-ti-ron", "po-ti-rO"],
    ["macaron", "ma-ca-ron", "ma-ka-rO"], ["salami", "sa-la-mi", "sa-la-mi"], ["artichaut", "ar-ti-chaut", "ar-ti-So"],
    /* 4 syllabes */
    ["rhinocéros", "rhi-no-cé-ros", "ri-no-se-ros"], ["ordinateur", "or-di-na-teur", "or-di-na-t2r"], ["aspirateur", "as-pi-ra-teur", "as-pi-ra-t2r"],
    ["macaroni", "ma-ca-ro-ni", "ma-ka-ro-ni"], ["alligator", "al-li-ga-tor", "a-li-ga-tor", "l"], ["ventilateur", "ven-ti-la-teur", "vA-ti-la-t2r"],
    ["escalator", "es-ca-la-tor", "Es-ka-la-tor"], ["supermarché", "su-per-mar-ché", "sy-pEr-mar-Se"], ["anaconda", "a-na-con-da", "a-na-kO-da"],
    ["harmonica", "har-mo-ni-ca", "ar-mo-ni-ka"], ["panorama", "pa-no-ra-ma", "pa-no-ra-ma"], ["catamaran", "ca-ta-ma-ran", "ka-ta-ma-rA"],
    ["éléphanteau", "é-lé-phan-teau", "e-le-fA-to"]
  ];
  /* Mots volontairement ÉCARTÉS (montrés à l’enseignant, jamais proposés) : la raison est celle du critère. */
  var REFUS = [
    ["biche", "e final : « bich » ou « bi-che »"], ["hippopotame", "e final : 4 ou 5 syllabes"], ["samedi", "e intérieur : « sam-di » ou « sa-me-di »"],
    ["tomate", "e final"], ["tortue", "e final après voyelle"], ["girafe", "e final"], ["lion", "« lion » ou « li-on »"], ["avion", "« a-vion » ou « a-vi-on »"],
    ["piano", "« pia-no » ou « pi-a-no »"], ["panier", "« pa-nier » ou « pa-ni-er »"], ["melon", "e intérieur : « mlon » ou « me-lon »"],
    ["cheval", "e intérieur : « chval » ou « che-val »"], ["fenêtre", "e intérieur et e final"], ["hélicoptère", "e final : 4 ou 5 syllabes"],
    ["taxi", "frontière de syllabe différente à l’oral (tak-si) et à l’écrit (ta-xi)"], ["koala", "voyelles qui se suivent"]
  ];
  /* Liste du dépôt des mots écoutés et validés par un adulte : { mot: empreinte du clip écouté }.
     VALIDATION HUMAINE du 19/12/2026 (05 h 57, Paris) : Gabriel a écouté les 99 clips de audio/gs-mots.mp3 du commit 855115c (fichier de
     vérification fait des mêmes clips, silences ajoutés, 2 min 32) : « Ça semble correct », aucun mot signalé. Les empreintes ci-dessous
     sont celles de audio/gs-mots.json de ce commit. Si un clip est refait, son empreinte change : le mot redevient « à écouter » tout seul.
     Ne jamais ajouter ici une empreinte que personne n’a écoutée. Un enseignant peut toujours écarter un mot pour ses classes (settings.gsMots.no). */
  var OK_STATIC = {
    "chat": "6b0ca7d08f", "lit": "3d9da680e4", "nez": "f74f0d9724", "pont": "4a971fd0a5", "rat": "edd6c9c6c4", "loup": "b206025566",
    "main": "0be5b49207", "pain": "98af0d7771", "dos": "5eac50c892", "feu": "6e99872285", "roi": "3c6dd8753a", "chou": "d309f68b5a",
    "riz": "653894d112", "banc": "b7c5c5e963", "sac": "e2b9832562", "bol": "bcc28e4d7e", "bus": "a6dd67f62f", "seau": "683cbe75c9",
    "vent": "053190a91a", "nid": "2766af925b", "vélo": "bba1410ac0", "cactus": "dfb1920222", "lapin": "429a0b1350", "bateau": "8dad1d56ca",
    "moto": "8a7a1e4646", "ballon": "19748483a7", "mouton": "ae96a5e18f", "cadeau": "85a777482f", "robot": "63a0c8b57a", "tapis": "3e0c6afd6f",
    "souris": "9c34d74e00", "cochon": "33ac81cb49", "radis": "2988d7a204", "gâteau": "77efa15f03", "château": "b2729d3938", "panda": "0b2e3acc70",
    "bébé": "65c3626af2", "canard": "169241d90e", "poussin": "c6e7ce1460", "marteau": "76778595a9", "chapeau": "7e05d1e393", "bijou": "df55ba0241",
    "hibou": "287ee81c1b", "judo": "9652e5b108", "bonbon": "8ca61a6697", "sapin": "18863c5aad", "jardin": "c41236fdf0", "rideau": "32769d0de4",
    "lama": "8f69f40c03", "ruban": "e6efbd34b0", "citron": "b5e82457e8", "matin": "11c289df91", "balai": "f0f94c360b", "tutu": "fba60ce35a",
    "pinceau": "e7bf22e3da", "manteau": "b85b1999e3", "toucan": "84ef378360", "fourmi": "721d83df4e", "bureau": "332638713b", "domino": "d7fb8d7f50",
    "lavabo": "77a74b8506", "pantalon": "69ce76fe1c", "kangourou": "67409d377f", "chocolat": "27f2b6374b", "éléphant": "9e551acc06", "perroquet": "8aa9ebe9b3",
    "papillon": "28c6ad0867", "toboggan": "61152f87a8", "pyjama": "b1f73c88ea", "cinéma": "7b35d79d67", "ananas": "1a9917f5d5", "animal": "3c58439a50",
    "canapé": "46fcb14e3c", "caméra": "a2433dac4b", "escargot": "aebe81a339", "champignon": "4af8174944", "parasol": "608f61ebb9", "abricot": "99131dc091",
    "kimono": "d4da03dd16", "pélican": "7d1d2078dc", "haricot": "d1d0fe3383", "numéro": "f19e1ae12d", "potiron": "042917bf8e", "macaron": "c122e76e97",
    "salami": "3b0059ac4e", "artichaut": "6b73e26dc3", "rhinocéros": "78a2b8c943", "ordinateur": "eb36aa575c", "aspirateur": "dc6ba0f64f", "macaroni": "13d698c6df",
    "alligator": "cf4d367a87", "ventilateur": "b73f95607a", "escalator": "a371e2ee37", "supermarché": "e0a9f99f44", "anaconda": "597042b4fc", "harmonica": "705ea4e371",
    "panorama": "c2a9b4ff78", "catamaran": "206209bcf9", "éléphanteau": "67726f9979"
  };
  /* « Je trouve le son » : sons cibles dans l’ordre de « J’entends » ; say = ce qui est dit (enregistrement du Zoo), near = sons trop proches :
     un mot qui en contient un n’est pas proposé pour ce son. Pas de « é / è » (prononciation différente selon les régions). */
  var TARGETS = [
    { id: "a", code: "a", say: "a", near: "Aw" }, { id: "i", code: "i", say: "i", near: "jY" }, { id: "o", code: "o", say: "o", near: "O" }, { id: "u", code: "y", say: "u", near: "Y" },
    { id: "l", code: "l", say: "leu", near: "" }, { id: "f", code: "f", say: "feu", near: "v" }, { id: "ch", code: "S", say: "cheu", near: "Zs" }, { id: "s", code: "s", say: "seu", near: "zS" },
    { id: "m", code: "m", say: "meu", near: "n" }, { id: "r", code: "r", say: "reu", near: "" }, { id: "n", code: "n", say: "neu", near: "mN" }, { id: "v", code: "v", say: "veu", near: "f" },
    { id: "p", code: "p", say: "peu", near: "b" }, { id: "t", code: "t", say: "teu", near: "d" }, { id: "c", code: "k", say: "keu", near: "g" }, { id: "b", code: "b", say: "beu", near: "p" },
    { id: "d", code: "d", say: "deu", near: "t" }, { id: "ou", code: "U", say: "ou", near: "w" }
  ];
  var SYL = { n: 8, err: 1, levels: [{ k: "n2", counts: [1, 2], name: "mots de 1 ou 2 syllabes" }, { k: "n3", counts: [1, 2, 3], name: "mots de 1 à 3 syllabes" }, { k: "n4", counts: [1, 2, 3, 4], name: "mots de 1 à 4 syllabes" }], min: 2 };
  var TROUVE = { n: 6, err: 1, min: 4 };
  var PHONO_MAX = 23, TROUVE_FROM = 10;   /* « J’entends un son dans un mot » : 23 étapes, pas une de plus ; « Je trouve le son » : après l’étape 10 par défaut */
  var WORDS = BANK.map(function (b) { var ph = b[2].split("-"); return { w: b[0], cut: b[1].split("-"), ph: ph, n: ph.length, dbl: b[3] || "" }; });
  var BY = {}; WORDS.forEach(function (x) { BY[x.w] = x; });
  function isObj(v) { return !!v && typeof v === "object" && !Array.isArray(v); }
  function empOK(e) { return typeof e === "string" && /^[0-9a-f]{6,16}$/.test(e); }
  /* réglage de l’enseignant nettoyé : seulement des mots de la banque */
  function confClean(raw) {
    var out = { ok: {}, no: {} };
    if (!isObj(raw)) return out;
    if (isObj(raw.ok)) Object.keys(raw.ok).forEach(function (w) { if (BY[w] && empOK(raw.ok[w])) out.ok[w] = raw.ok[w]; });
    if (isObj(raw.no)) Object.keys(raw.no).forEach(function (w) { if (BY[w] && raw.no[w]) { out.no[w] = 1; delete out.ok[w]; } });
    return out;
  }
  function confEmpty(c) { return !c || (!Object.keys(c.ok || {}).length && !Object.keys(c.no || {}).length); }
  /* audio = contenu de audio/gs-mots.json : { src, sprite: { mot: [début, durée] }, emp: { mot: empreinte } } ; null = pas d’enregistrement */
  function audioClean(a) {
    var out = { src: "", sprite: {}, emp: {} };
    if (!isObj(a) || typeof a.src !== "string" || !isObj(a.sprite) || !isObj(a.emp)) return out;
    out.src = a.src;
    Object.keys(a.sprite).forEach(function (w) { var s = a.sprite[w]; if (BY[w] && Array.isArray(s) && s[1] > 0 && empOK(a.emp[w])) { out.sprite[w] = [Number(s[0]), Number(s[1])]; out.emp[w] = a.emp[w]; } });
    return out;
  }
  /* état de chaque mot : « ok » (activable), « no » (marqué douteux), « ecouter » (enregistré, pas encore validé), « sans » (pas d’enregistrement) */
  function status(conf, audio) {
    var c = confClean(conf), a = audioClean(audio), out = {};
    WORDS.forEach(function (x) {
      var e = a.emp[x.w];
      out[x.w] = !e ? "sans" : c.no[x.w] ? "no" : (OK_STATIC[x.w] === e || c.ok[x.w] === e) ? "ok" : "ecouter";
    });
    return out;
  }
  function active(conf, audio) { var st = status(conf, audio), out = {}; Object.keys(st).forEach(function (w) { if (st[w] === "ok") out[w] = true; }); return out; }
  function counts(conf, audio) { var st = status(conf, audio), o = { ok: 0, no: 0, ecouter: 0, sans: 0, total: WORDS.length }; Object.keys(st).forEach(function (w) { o[st[w]]++; }); return o; }
  function shuffle(a, rnd) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  /* ----- Je compte les syllabes ----- */
  function sylWords(level, act) { return WORDS.filter(function (x) { return act[x.w] && level.counts.indexOf(x.n) >= 0; }); }
  function sylReady(level, act) {
    var ws = sylWords(level, act);
    return ws.length >= 6 && level.counts.every(function (c) { return ws.filter(function (x) { return x.n === c; }).length >= SYL.min; });
  }
  /* unités proposées (niveaux qui ont assez de mots validés), dans l’ordre ; did = { clé: date } */
  function sylUnits(act, did) {
    return SYL.levels.filter(function (L) { return sylReady(L, act); }).map(function (L) { return { k: L.k, name: L.name, done: !!(did && did[L.k]) }; });
  }
  /* une série : chaque nombre de syllabes revient à peu près autant, jamais le même mot deux fois tant qu’il en reste */
  function sylBuild(k, act, rnd, n) {
    rnd = rnd || Math.random; n = n >= 1 ? Math.floor(n) : SYL.n;   /* n = nombre de mots réglé dans une étape (sinon 8) */
    var L = null; SYL.levels.forEach(function (x) { if (x.k === k) L = x; });
    if (!L || !sylReady(L, act)) return [];
    var by = {}, out = [], order = [], last = null;
    L.counts.forEach(function (c) { by[c] = shuffle(sylWords(L, act).filter(function (x) { return x.n === c; }), rnd); });
    while (order.length < n) order = order.concat(shuffle(L.counts, rnd));
    order = order.slice(0, n);
    order.forEach(function (c, i) {
      var pool = by[c], x = pool.shift(); pool.push(x);
      if (last && x.w === last.w && pool.length > 1) { x = pool.shift(); pool.push(x); }
      last = x; out.push({ w: x.w, n: x.n, max: Math.max.apply(null, SYL.levels[SYL.levels.length - 1].counts), i: i });
    });
    return out;
  }
  /* ----- Je trouve le son ----- */
  function hasCode(s, codes) { for (var i = 0; i < codes.length; i++) if (s.indexOf(codes.charAt(i)) >= 0) return true; return false; }
  /* place (0…) de la seule syllabe où l’on entend le son ; -1 = mot refusé pour ce son */
  function trouvePos(x, T) {
    if (x.n < 2 || (x.dbl && x.dbl === T.code)) return -1;
    var pos = -1, k;
    for (k = 0; k < x.ph.length; k++) if (x.ph[k].indexOf(T.code) >= 0) { if (pos >= 0) return -1; pos = k; }
    if (pos < 0) return -1;
    if (T.near && hasCode(x.ph.join(""), T.near)) return -1;
    return pos;
  }
  function target(id) { for (var i = 0; i < TARGETS.length; i++) if (TARGETS[i].id === id) return TARGETS[i]; return null; }
  function trouveWords(T, act) { var out = []; WORDS.forEach(function (x) { var p = act[x.w] ? trouvePos(x, T) : -1; if (p >= 0) out.push({ w: x.w, n: x.n, pos: p }); }); return out; }
  function trouveUnits(act, did) {
    var out = [];
    TARGETS.forEach(function (T) { if (trouveWords(T, act).length >= TROUVE.min) out.push({ k: "t-" + T.id, name: "son « " + T.id + " »", done: !!(did && did["t-" + T.id]) }); });
    return out;
  }
  function trouveBuild(k, act, rnd, n) {
    rnd = rnd || Math.random; n = n >= 1 ? Math.floor(n) : TROUVE.n;
    var T = target(String(k).replace(/^t-/, "")); if (!T) return [];
    var all = shuffle(trouveWords(T, act), rnd); if (all.length < TROUVE.min) return [];
    /* les places de la bonne case varient : un mot de chaque place à tour de rôle */
    var by = {}, keys = [], ws = [], out = [], i = 0, k;
    all.forEach(function (x) { if (!by[x.pos]) { by[x.pos] = []; keys.push(x.pos); } by[x.pos].push(x); });
    keys = shuffle(keys, rnd);
    while (ws.length < all.length) for (k = 0; k < keys.length; k++) if (by[keys[k]].length) ws.push(by[keys[k]].shift());
    while (out.length < n && i < 60) { var x = ws[i % ws.length]; i++; if (out.length && out[out.length - 1].w === x.w) continue; out.push({ w: x.w, n: x.n, pos: x.pos, say: T.say, id: T.id }); }
    return out;
  }
  /* ----- J’entends un son dans un mot : les N premières étapes de « J’entends » (sons de la progression qui ont l’exercice), jamais la suivante -----
     sounds = [{ id, label }] dans l’ordre de l’enseignant ; phono = progress.phono (la même réussite que « J’entends » : rien n’est copié). */
  function phonoUnits(sounds, phono) {
    var pd = (phono && phono.done) || {}, pp = (phono && phono.passes) || {};
    return (sounds || []).slice(0, PHONO_MAX).map(function (s, i) { return { k: s.id, name: "étape " + (i + 1) + " : son « " + (s.label || s.id) + " »", done: !!pd[s.id] || (pp[s.id] || 0) >= 1 }; });
  }
  /* « Je trouve le son » s’ouvre quand l’étape `from` de « J’entends un son dans un mot » est validée (0 = tout de suite) ; renvoie "" ou la raison */
  function gate(from, units) {
    from = Math.floor(Number(from)) || 0;
    if (from < 1 || !units || !units.length) return "";
    var u = units[Math.min(from, units.length) - 1];
    return u && u.done ? "" : "disponible après l’étape " + Math.min(from, units.length) + " de « J’entends un son dans un mot » (pas encore validée)";
  }
  var api = { BANK: BANK, WORDS: WORDS, REFUS: REFUS, OK_STATIC: OK_STATIC, TARGETS: TARGETS, SYL: SYL, TROUVE: TROUVE, PHONO_MAX: PHONO_MAX, TROUVE_FROM: TROUVE_FROM,
    word: function (w) { return BY[w] || null; }, confClean: confClean, confEmpty: confEmpty, audioClean: audioClean, status: status, active: active, counts: counts,
    sylUnits: sylUnits, sylBuild: sylBuild, sylReady: sylReady, trouvePos: trouvePos, trouveWords: trouveWords, trouveUnits: trouveUnits, trouveBuild: trouveBuild, target: target,
    phonoUnits: phonoUnits, gate: gate };
  root.ZooGSCahier = api;
})(typeof window === "undefined" ? module.exports : window);
