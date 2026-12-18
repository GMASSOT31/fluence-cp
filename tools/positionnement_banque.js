/* Banque du positionnement autonome en décodage (CP) : fabrique positionnement-banque.js.
     node tools/positionnement_banque.js            → résumé (questions par étape de la progression habituelle), rien n’est écrit
     node tools/positionnement_banque.js --ecrire   → écrit positionnement-banque.js
   Source : exo-data.js (mots décomposés WORD_POOL, images COMPR_PICS et PHONO_PICS) + les images ajoutées ici (PLUS).
   Trois formats, tous en lecture silencieuse (l’appli ne lit jamais ce qui est écrit) :
     sy  une syllabe (ou une voyelle) écrite → l’image dont le nom commence pareil (4 images, que l’élève peut se faire nommer) ;
     mi  un mot écrit → son image (4 images dont le nom commence comme le mot, que l’élève peut se faire nommer) ;
     im  une image (jamais nommée) → son mot écrit parmi 4 écritures voisines (un seul graphème change, à des places différentes).
   Chaque question porte « req » : les sons que l’élève doit connaître pour y répondre (mot ET pièges). Son étape = le plus tardif
   de ces sons dans l’ordre de l’enseignant (calculé à l’exécution : positionnement.js). Aucun hasard ici : même entrée, même banque. */
var fs = require("fs"), path = require("path");
var ROOT = path.join(__dirname, ".."), SRC = fs.readFileSync(path.join(ROOT, "exo-data.js"), "utf8");
global.window = {};
eval(SRC);
var Z = window.ZooExo;
var POOL = SRC.match(/var WORD_POOL = \[([\s\S]*?)\];/)[1].match(/"[^"]+"/g).map(function (x) { return x.slice(1, -1); });
var GS = JSON.parse(SRC.match(/var GRAPH_SOUND = (\{[^}]*\});/)[1]);
var ORDER = ["voy", "voy2", "l", "f", "ch", "s", "m", "r", "n", "v", "j", "z", "p", "t", "c", "b", "d", "g", "ou", "au", "h", "on", "oi", "an", "en", "ai", "er", "fr", "fl", "in", "ain", "oin", "ian", "eu", "k", "gn", "ph", "gj", "cs", "es", "elle", "sz", "ill", "y", "ti", "w", "x", "un"];

function hash(t) { var h = 7; for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) % 1000003; return h; }
function uniq(list) { var out = []; list.forEach(function (x) { if (out.indexOf(x) < 0) out.push(x); }); return out; }
function rank(s) { return ORDER.indexOf(s); }
function stage(req) { var m = -1; req.forEach(function (s) { m = Math.max(m, rank(s)); }); return ORDER[m]; }

/* ----- images : [emoji, nom, sons entendus] (mêmes codes que PHONO_PICS) ----- */
var PLUS = [
  ["🐰", "lapin", "lapI"], ["🦙", "lama", "lama"], ["🦎", "lézard", "lezar"], ["🧚", "fée", "fe"], ["🧵", "fil", "fil"], ["👵", "mamie", "mami"],
  ["🏍️", "moto", "moto"], ["🍈", "melon", "m@lO"], ["🧱", "mur", "myr"], ["🥗", "salade", "salad"], ["🧼", "savon", "savO"], ["👔", "chemise", "S@miz"],
  ["🥔", "patate", "patat"], ["📺", "télé", "tele"], ["🌷", "tulipe", "tylip"], ["🔋", "pile", "pil"], ["🧹", "balai", "balE"], ["🚢", "navire", "navir"],
  ["🧺", "panier", "panje"], ["🕯️", "bougie", "bUZi"], ["🧳", "valise", "valiz"], ["🗑️", "poubelle", "pUbEl"], ["🏅", "médaille", "medaj"],
  ["🦃", "dindon", "dIdO"], ["🍗", "poulet", "pUlE"], ["🦷", "dent", "dA"], ["🍲", "soupe", "sUp"], ["🛣️", "route", "rUt"], ["🔍", "loupe", "lUp"],
  ["🚿", "douche", "dUS"], ["👢", "botte", "bot"], ["🍚", "riz", "ri"], ["🧜", "sirène", "sirEn"], ["👅", "langue", "lAg"], ["🐧", "pingouin", "pIgwI"],
  ["🏭", "usine", "yzin"], ["🏫", "école", "ekol"], ["🗡️", "épée", "epe"], ["🫒", "olive", "oliv"], ["🧙", "sorcier", "sorsje"], ["🚒", "pompier", "pOpje"],
  ["🦘", "kangourou", "kAgUrU"], ["🐨", "koala", "koala"], ["🥧", "tarte", "tart"], ["☕", "café", "kafe"], ["🥥", "coco", "koko"], ["🎥", "caméra", "kamera"],
  ["💍", "bague", "bag"], ["🦵", "jambe", "ZAb"], ["🧸", "nounours", "nUnUrs"], ["🔢", "numéro", "nymero"], ["🏡", "jardin", "ZardI"], ["🥤", "jus", "Zy"], ["🎠", "manège", "manEZ"], ["🖊️", "stylo", "stilo"], ["🦀", "crabe", "krab"]
].filter(function (p) { return p[0] !== "🫒"; });   /* olive : image trop récente pour les anciens iPad */
var SKIP_PIC = { "cible": 1, "nœud": 1, "bonhomme": 1, "prince": 1, "princesse": 1, "garçon": 1, "arc-en-ciel": 1, "bouquet": 1, "œuf": 1, "thé": 1, "pieuvre": 1, "aigle": 1, "rat": 1, "gants": 1, "ciseaux": 1, "lunettes": 1, "chaussettes": 1, "frites": 1, "trottinette": 1, "biscuit": 1 };
var PICS = [], byWord = {}, byEmoji = {};
function addPic(e, w, code) { if (byWord[w] || SKIP_PIC[w]) return; if (byEmoji[e]) return; var p = { e: e, w: w, code: code || null }; PICS.push(p); byWord[w] = p; byEmoji[e] = p; }
Z.PHONO_PICS.forEach(function (p) { addPic(p[0], p[1], p[2]); });
PLUS.forEach(function (p) { addPic(p[0], p[1], p[2]); });
Object.keys(Z.COMPR_PICS).forEach(function (w) { addPic(Z.COMPR_PICS[w], w, null); });
/* images qui se ressemblent ou qui portent deux noms : jamais dans la même question */
var APART = [["poule", "poulet", "poussin", "coq", "dindon"], ["voiture", "taxi", "camion", "bus"], ["bateau", "navire"], ["sapin", "arbre", "palmier"], ["rose", "fleur", "tulipe"],
  ["stylo", "crayon"], ["balle", "ballon"], ["vélo", "cycliste"], ["lune", "étoile", "soleil"], ["chat", "tigre", "lion"], ["souris", "rat"], ["mouton", "chèvre"], ["cheval", "licorne", "zèbre", "manège"],
  ["bonbon", "sucette"], ["gâteau", "tarte"], ["maison", "église", "château", "école", "usine"], ["montagne", "volcan"], ["nuage", "pluie", "neige", "orage"], ["bol", "soupe"], ["pain", "baguette", "croissant"],
  ["chapeau", "couronne", "roi", "reine"], ["robe", "danse"], ["lapin", "kangourou"], ["poisson", "dauphin", "baleine", "requin"], ["télé", "caméra", "cinéma", "photo"], ["bébé", "fille", "mamie"],
  ["fée", "sirène", "sorcier"], ["lampe", "bougie", "feu"], ["train", "wagon", "tracteur"], ["panier", "valise", "cartable", "poubelle"], ["pomme", "pêche", "tomate", "orange", "poire", "melon", "cerise"],
  ["chemise", "cravate", "manteau"], ["botte", "chaussette"], ["lézard", "crocodile", "dragon", "dinosaure", "serpent"], ["canard", "oiseau", "pingouin", "hibou"], ["bague", "bijou", "diamant"], ["café", "thé"],
  ["papillon", "abeille", "coccinelle", "fourmi", "chenille", "araignée"], ["piano", "guitare", "violon"], ["moto", "vélo"], ["salade", "brocoli"], ["tambour", "trompette"], ["ours", "panda", "koala", "nounours"]];
function apart(a, b) { return APART.some(function (g) { return g.indexOf(a) >= 0 && g.indexOf(b) >= 0; }); }

/* ----- mots déchiffrables qui ont une image ----- */
function parts(entry) { return entry.split("-"); }
function shown(g) { return g.split("/")[0]; }
var WORDS = {};
POOL.forEach(function (entry) { var g = parts(entry), w = g.map(shown).join(""); if (!WORDS[w]) WORDS[w] = { w: w, g: g, req: uniq(g.map(function (x) { return GS[x]; })) }; });
Object.keys(WORDS).forEach(function (w) { if (WORDS[w].req.some(function (s) { return !s || rank(s) < 0; })) delete WORDS[w]; });
/* images assez claires pour être reconnues sans être nommées (format « im ») */
var CLEAR = "lune vélo vache tomate tortue moto télé tulipe école robe bébé bol salade poule bouche bateau cadeau hibou mouton bonbon savon melon étoile voiture poire pantalon lampe tambour tente balai panier nez crabe livre arbre tigre clé lapin sapin pain main train chien lion avion feu fleur cœur montagne champignon dauphin téléphone girafe bougie nuage fromage citron glace cerise valise oiseau fraise raisin papillon grenouille abeille médaille crayon kiwi taxi ballon pomme carotte rose maison poubelle".split(" ");

/* ----- format mi : pièges = images dont le nom commence comme le mot ----- */
function common(a, b) { var n = 0; while (n < a.length && n < b.length && a[n] === b[n]) n++; return n; }
function miTraps(w) {
  var e = byWord[w].e, cand = PICS.filter(function (p) { return p.w !== w && p.e !== e && !apart(p.w, w) && p.w.indexOf(w) !== 0 && w.indexOf(p.w) !== 0; });
  cand.sort(function (a, b) { return common(b.w, w) - common(a.w, w) || Math.abs(a.w.length - w.length) - Math.abs(b.w.length - w.length) || hash(a.w + w) - hash(b.w + w); });
  var out = [];
  cand.forEach(function (p) { if (out.length < 3 && !out.some(function (o) { return apart(o.w, p.w); })) out.push(p); });
  return out.map(function (p) { return [p.e, p.w]; });
}

/* ----- format im : pièges = le mot avec UN graphème changé (autre son, déjà enseigné), à trois places différentes ----- */
var SUBV = ["a", "i", "o", "u", "é", "ou", "on", "an", "oi"], SUBC = ["l", "r", "m", "p", "t", "b", "d", "f", "v", "ch", "n"];
var BAD = ["nigr", "mofo", "rote", "salap", "salop", "lol", "cul", "caca", "pipi", "con", "bite", "pute", "nul", "mort", "tue", "pet", "pue"];
var REAL = {}; Object.keys(WORDS).forEach(function (w) { REAL[w] = 1; }); PICS.forEach(function (p) { REAL[p.w] = 1; });
function isV(g) { return /^[aeiouyéèêàâîôûœ]/.test(g); }
function imTraps(W) {
  var g = W.g.map(shown), top = rank(stage(W.req)), spots = [];
  g.forEach(function (x, i) {
    var v = SUBV.indexOf(x) >= 0, c = SUBC.indexOf(x) >= 0;
    if (!v && !c) return;
    var prev = g[i - 1] || "", next = g[i + 1] || "";
    if (v && (isV(prev) || isV(next) || prev === "c" || prev === "g" || prev === "ce" || prev === "ge")) return;   /* pas de voyelle changée à côté d’une voyelle, ni après c ou g */
    if (v && /^[nm]/.test(next) && !isV(g[i + 2] || "")) return;                                                   /* ne pas fabriquer « an », « on » par accident */
    if (c && (prev === "h" || next === "h" || next === "" )) return;
    spots.push(i);
  });
  if (spots.length < 2) return null;
  /* trois places bien réparties : début, milieu, fin */
  var pick = uniq([spots[0], spots[Math.floor(spots.length / 2)], spots[spots.length - 1]]);
  if (pick.length < 3 && spots.length >= 3) pick = spots.slice(0, 3);
  var out = [], req = W.req.slice(), n = 0;
  while (out.length < 3 && n < 12) {
    var i = pick[n % pick.length], x = g[i], list = (SUBV.indexOf(x) >= 0 ? SUBV : SUBC).filter(function (s) {
      if (s === x || rank(GS[s]) > top) return false;
      if ((s === "n" || s === "m") && i > 0) return false;                 /* n, m seulement en début de mot (sinon voyelle nasale) */
      if (s === "on" || s === "an" || s === "ou" || s === "oi") { if (isV(g[i + 1] || "") || /^[nm]/.test(g[i + 1] || "")) return false; }
      if ((s === "i") && (g[i + 1] || "").indexOf("ll") === 0) return false;
      if (s.charAt(s.length - 1) === (g[i + 1] || "").charAt(0) || s.charAt(0) === (g[i - 1] || "").slice(-1)) return false;   /* pas de lettre doublée */
      return true;
    });
    n++;
    if (!list.length) continue;
    var s = list[(hash(W.w + ":" + i + ":" + n)) % list.length], t = g.slice(); t[i] = s; t = t.join("");
    if (REAL[t] || BAD.some(function (b) { return t.indexOf(b) >= 0; }) || out.indexOf(t) >= 0 || t === W.w) continue;
    out.push(t); if (req.indexOf(GS[s]) < 0) req.push(GS[s]);
  }
  return out.length === 3 ? { traps: out, req: req } : null;
}

/* ----- format sy : la syllabe écrite au début du nom de l’image ----- */
var CONS = { l: ["l"], f: ["f"], S: ["ch"], s: ["s"], m: ["m"], r: ["r"], n: ["n"], v: ["v"], Z: ["j"], z: ["z"], p: ["p"], t: ["t"], k: ["c", "k"], b: ["b"], d: ["d"], g: ["g"] };
var VOW = { a: ["a"], i: ["i"], o: ["o", "au"], y: ["u"], U: ["ou"], e: ["é"], O: ["on", "om"], A: ["an", "am", "en", "em"], I: ["in", "im"], E: ["ai", "è", "ê"], "@": ["e"], "2": ["eu"] };
function sylOf(p) {
  if (!p.code) return null;
  var c0 = p.code.charAt(0), c1 = p.code.charAt(1), c2 = p.code.charAt(2), out = null;
  if (VOW[c0] && (c0 === "a" || c0 === "o" || c0 === "y" || c0 === "e" || c0 === "i")) {   /* une voyelle seule */
    VOW[c0].slice(0, 1).forEach(function (v) { if (p.w.indexOf(v) === 0 && !(v === "o" && /^o[uni]/.test(p.w)) && !(v === "a" && /^a[uni]/.test(p.w)) && !(v === "i" && /^i[nm]/.test(p.w))) out = { syl: v, c: "", v: c0, req: [GS[v]] }; });
    return out;
  }
  if (!CONS[c0]) return null;
  var vs = c1 === "w" && c2 === "a" ? ["oi"] : VOW[c1];
  if (!vs) return null;
  CONS[c0].forEach(function (c) { vs.forEach(function (v) {
    if (out || p.w.indexOf(c + v) !== 0) return;
    if ((c === "c" || c === "g") && /^[eéèêiy]/.test(v)) return;
    var after = p.w.charAt((c + v).length);
    if (/^[aiouyé]$/.test(v) && /[nm]/.test(after) && !/[aeiouyéèê]/.test(p.w.charAt((c + v).length + 1) || "") && !(after === p.w.charAt((c + v).length + 1))) return;   /* « lan… » ne commence pas par « la » */
    if (v === "o" && /^[uin]/.test(after)) return; if (v === "a" && /^[uin]/.test(after)) return; if (v === "e" && /^[uaint]/.test(after)) return;
    out = { syl: c + v, c: c0, v: c1 === "w" ? "wa" : c1, req: uniq([GS[c], GS[v]]) };
  }); });
  return out;
}
var SY_NO = { "coq": 1, "kiwi": 1, "taxi": 1, "micro": 1, "panda": 1, "robot": 1, "licorne": 1, "saxophone": 1, "luge": 1, "pizza": 1, "bus": 1, "tambour": 1, "tente": 1, "pantalon": 1, "manteau": 1, "fantôme": 1, "langue": 1, "dent": 1, "danse": 1, "jambe": 1, "vague": 1, "volcan": 1, "sorcier": 1, "sirène": 1, "pompier": 1, "kangourou": 1, "koala": 1, "dindon": 1, "pingouin": 1, "riz": 1, "bol": 1, "botte": 1, "porte": 1, "tortue": 1, "dragon": 1, "garçon": 1, "piment": 1, "biberon": 1, "couronne": 1, "couteau": 1, "cactus": 1, "cartable": 1, "caméra": 1, "coco": 1, "nez": 1, "dé": 1, "lit": 1, "fil": 1, "mur": 1, "rhinocéros": 1, "requin": 1, "renard": 1 };
function syTraps(p, S) {
  function start(q) { return q.code ? q.code.slice(0, S.v === "wa" ? 3 : 2) : ""; }
  var ok = PICS.filter(function (q) {
    if (!q.code || q.w === p.w || apart(q.w, p.w) || q.w.indexOf(S.syl) === 0 || SKIP_PIC[q.w]) return false;
    if (S.c === "") return q.code.charAt(0) !== S.v && q.w.charAt(0) !== S.syl.charAt(0) && q.w.charAt(0) !== "h";
    return !(q.code.charAt(0) === S.c && q.code.slice(1, 1 + S.v.length) === S.v);
  });
  function by(fn, salt) { var l = ok.filter(fn); l.sort(function (a, b) { return hash(a.w + S.syl + salt) - hash(b.w + S.syl + salt); }); return l; }
  var out = [];
  function take(list) { for (var i = 0; i < list.length; i++) { var q = list[i]; if (out.indexOf(q) < 0 && !out.some(function (o) { return apart(o.w, q.w) || start(o) === start(q); })) { out.push(q); return; } } }
  if (S.c === "") { take(by(function (q) { return VOW[q.code.charAt(0)] && "aoyei".indexOf(q.code.charAt(0)) >= 0; }, 1)); take(by(function (q) { return VOW[q.code.charAt(0)] && "aoyei".indexOf(q.code.charAt(0)) >= 0; }, 2)); take(by(function () { return true; }, 3)); }
  else {
    take(by(function (q) { return q.code.charAt(0) === S.c; }, 1));                                   /* même consonne, autre voyelle */
    take(by(function (q) { return q.code.charAt(0) !== S.c && q.code.slice(1, 1 + S.v.length) === S.v && CONS[q.code.charAt(0)]; }, 2));   /* même voyelle, autre consonne */
    take(by(function (q) { return q.code.charAt(0) === S.c; }, 3));
  }
  var k = 4; while (out.length < 3 && k < 9) take(by(function () { return true; }, k++));
  return out.length === 3 ? out.map(function (q) { return [q.e, q.w]; }) : null;
}

/* ===== fabrication ===== */
var BANK = [];
/* mots imagés : im quand l’image est claire et que trois écritures voisines existent, sinon mi ; un mot ne sert qu’à un format */
var perStage = {};
var USED = {};
PICS.map(function (p) { return p.w; }).filter(function (w) { return Z.COMPR_PICS[w] || WORDS[w]; }).sort(function (a, b) { return (Z.COMPR_PICS[b] ? 1 : 0) - (Z.COMPR_PICS[a] ? 1 : 0); }).forEach(function (w) {
  var W = WORDS[w]; if (!W || !byWord[w] || (Z.COMPR_PICS[w] && byWord[w].e !== Z.COMPR_PICS[w])) return;
  var st = stage(W.req), n = perStage[st] = (perStage[st] || 0) + 1, im = CLEAR.indexOf(w) >= 0 && n % 2 === 1 ? imTraps(W) : null;
  if (!im && CLEAR.indexOf(w) >= 0 && n % 2 === 0) { /* un sur deux reste en mot → image, pour que chaque étape ait les deux formats */ }
  if (im) { USED[w] = st; BANK.push({ id: "im-" + w, f: "im", w: w, req: im.req, pic: [byWord[w].e, w], traps: im.traps }); }
  else {
    var t = miTraps(w); if (t.length !== 3) return;
    /* « facile » (e) : moins de deux images commencent par la même lettre que le mot : la première lettre suffirait presque */
    var same = t.filter(function (x) { return x[1].charAt(0) === w.charAt(0); }).length, it = { id: "mi-" + w, f: "mi", w: w, req: W.req, pic: [byWord[w].e, w], traps: t };
    if (same < 2) it.e = 1;
    USED[w] = st; BANK.push(it);
  }
});
/* sy : une question par syllabe (deux images au plus pour une voyelle seule) */
var bySyl = {};
PICS.forEach(function (p) { if (SY_NO[p.w]) return; var S = sylOf(p); if (S) (bySyl[S.syl] = bySyl[S.syl] || []).push({ p: p, S: S }); });
Object.keys(bySyl).sort().forEach(function (syl) {
  var list = bySyl[syl].slice().sort(function (a, b) { return (USED[a.p.w] ? 1 : 0) - (USED[b.p.w] ? 1 : 0) || (CLEAR.indexOf(b.p.w) >= 0) - (CLEAR.indexOf(a.p.w) >= 0) || a.p.w.length - b.p.w.length || (a.p.w < b.p.w ? -1 : 1); });
  list = list.filter(function (x) { return USED[x.p.w] !== stage(x.S.req); });   /* jamais la même image que pour un mot de la même étape */
  if (!list.length) return;
  list.slice(0, list[0].S.c === "" ? 2 : 1).forEach(function (x, k) {
    var traps = syTraps(x.p, x.S); if (!traps) return;
    BANK.push({ id: "sy-" + syl + (k ? k + 1 : ""), f: "sy", w: syl, req: x.S.req, pic: [x.p.e, x.p.w], traps: traps });
  });
});
BANK.sort(function (a, b) { return rank(stage(a.req)) - rank(stage(b.req)) || (a.id < b.id ? -1 : 1); });

var head = "/* Banque du positionnement autonome en décodage (CP). FABRIQUÉ par tools/positionnement_banque.js : ne pas modifier à la main.\n" +
  "   " + BANK.length + " questions ; f = sy (syllabe écrite → image qui commence pareil) | mi (mot écrit → image) | im (image → mot écrit parmi 4 écritures).\n" +
  "   req = sons à connaître (mot et pièges) ; l’étape d’une question = le plus tardif de ces sons dans l’ordre de l’enseignant. */\n";
var body = "(function (root) {\n  var B = [\n" + BANK.map(function (it) { return "    " + JSON.stringify(it); }).join(",\n") + "\n  ];\n  if (typeof module !== \"undefined\" && module.exports) module.exports = B; else root.ZooPositBank = B;\n})(typeof window !== \"undefined\" ? window : this);\n";
if (process.argv.indexOf("--ecrire") >= 0) { fs.writeFileSync(path.join(ROOT, "positionnement-banque.js"), head + body); console.log("positionnement-banque.js écrit : " + BANK.length + " questions"); }
var sum = {};
BANK.forEach(function (it) { var s = stage(it.req); (sum[s] = sum[s] || []).push(it.f + (it.e ? "~" : "") + ":" + it.w + (process.argv.indexOf("--detail") >= 0 ? "[" + (it.f === "im" ? it.traps.join(",") : it.pic[1] + "|" + it.traps.map(function (t) { return t[1]; }).join(",")) + "]" : "")); });
ORDER.forEach(function (s) { console.log((s + "      ").slice(0, 6) + (sum[s] ? sum[s].length + "  " + sum[s].join(" ") : "0")); });
