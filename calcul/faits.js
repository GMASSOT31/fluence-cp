/* Zoo des savoirs : « Apprendre des faits numériques » (27/12/2026, docs/faits-numeriques/avancement.md).
   Règles pures, sans écran ni serveur (chargé par labo-calcul.html, enseignants.html et par Node pour les essais). Syntaxe ES5 (iPad iOS 12).

   Référentiel : familles de faits du CP à la 6e (FAMILIES). Trois familles ont un moteur : compléments à 10 (c10), doubles (dbl), moitiés des nombres
   pairs (moi). Les autres sont seulement représentées : « existant » (tables de multiplication = activité « mult » du Zoo, jamais recopiée ici)
   ou « à venir » (fractions, décimaux, pourcentages…).
   Unité = une famille à un palier (fc1, fd1…fd3, fm1…fm3) ; elle ne porte que les faits NOUVEAUX de ce palier (aucun fait compté deux fois).
   Le serveur range une série sous « addition » avec l’identifiant de l’unité (CalcEngine.wire, comme les tables) : aucune migration.

   Réglages de l’enseignant : settings.faits = { gen:{…}, classes:{id:{…}}, students:{id:{…}} }, élève › classe › général › défaut.
     on      dans le parcours (progression à part, à côté de la mission)
     fam     {c10|dbl|moi: false} famille retirée            off  {"d:7": 1} fait retiré (se réactive en enlevant la clé)
     lv      plage : palier le plus haut proposé (cp…6e)      order "libre" | "fixe" (+ ord : familles dans l’ordre)
     n       questions par série (5 à 12, 8)                  need séries réussies pour valider une unité (1 à 3, 2)
     diag    questions par famille au positionnement (2 à 6, 4)   reward false = ni pièce ni roue pour ces séries
     élève seulement : given {u, ts} exercice ponctuel · notions {partage: true|false} · redo date (refaire le positionnement)
                       dec {ts, what, lv, res} décision de l’enseignant après le positionnement · plan [unités à travailler d’abord]
   Mémoire de l’élève : progress.faits = { v, f:{fait:{n, ok, h, t}}, u:{unité:{r, ok, t, okT, rev, due, rate, diag}}, intro:{famille:1}, given:{ts}, day, dn } */
(function (root) {
  "use strict";
  var DAY = 86400000;
  var LEVELS = ["cp", "ce1", "ce2", "cm1", "cm2", "6e"];
  var LEVEL_NAMES = { cp: "CP", ce1: "CE1", ce2: "CE2", cm1: "CM1", cm2: "CM2", "6e": "6e" };
  /* notions de support : une famille ne s’ouvre que si la notion est comprise (ordre partiel, pas de maîtrise exhaustive du palier d’avant) */
  var NOTIONS = {
    addition: "Sens de l’addition", partage: "Partage en deux", multiplication: "Sens de la multiplication (groupements égaux)",
    fractions: "Fractions simples", decimaux: "Fractions décimales et nombres décimaux", pourcentages: "Pourcentages"
  };
  function range(a, b, step) { var o = [], i; for (i = a; i <= b; i += step || 1) o.push(i); return o; }
  /* listes complètes par palier (programmes 2025 des cycles 2 et 3) ; les unités n’en gardent que les nouveautés */
  var DBL = {
    cp: range(1, 10).concat([20, 30, 40, 50]),
    ce1: range(1, 15).concat([20, 25, 30, 35, 40, 45, 50, 100, 150, 200, 250, 300, 500]),
    ce2: range(1, 20).concat([25, 30, 35, 40, 45, 50, 60, 75, 100, 150, 200, 250, 300, 400, 500, 600])
  };
  var MOI = {
    cp: range(2, 20, 2).concat([40, 60, 80, 100]),
    ce1: range(2, 30, 2).concat([40, 50, 60, 70, 80, 90, 100, 200, 300, 400, 500, 600, 1000]),
    ce2: range(2, 40, 2).concat([50, 60, 70, 80, 90, 100, 120, 150, 200, 300, 400, 500, 600, 800, 1000, 1200])
  };
  /* repères de fluence (faits restitués par minute), affichés à l’enseignant, jamais à l’élève */
  var REPERES = { cp: { add: 8, dm: 8 }, ce1: { add: 12, mul: 8 }, ce2: { add: 15, mul: 12 } };
  var FAMILIES = [
    { id: "c10", reg: "cal.complements", icon: "🔟", title: "Compléments à 10", short: "Compléments", notion: "addition", from: "cp", engine: true, rep: "add",
      say: "Trouve le nombre qui va avec, pour faire dix.", ex: "3 et 7, ça fait 10." },
    { id: "dbl", reg: "cal.doubles", icon: "👯", title: "Doubles", short: "Doubles", notion: "addition", from: "cp", engine: true, rep: "dm",
      say: "Trouve le double du nombre.", ex: "Le double de 4, c’est 4 plus 4 : 8." },
    { id: "moi", reg: "cal.moities", icon: "🍰", title: "Moitiés des nombres pairs", short: "Moitiés", notion: "partage", from: "cp", engine: true, rep: "dm",
      say: "Trouve la moitié du nombre.", ex: "La moitié de 8, c’est 4 : 4 et 4, ça fait 8." },
    { id: "add", icon: "➕", title: "Additions de deux nombres de 0 à 10", notion: "addition", from: "cp", status: "venir",
      note: "Résultat ou terme manquant, dans les deux sens de l’égalité. Les compléments à 10 en font partie et ne sont pas comptés deux fois." },
    { id: "mul", icon: "✖️", title: "Tables de multiplication (facteurs de 0 à 10)", notion: "multiplication", from: "ce1", status: "existant", ref: "cal.mult",
      note: "Déjà dans le Zoo : activité « Tables de multiplication » et son puzzle. Les acquis restent rangés là-bas, rien n’est recopié ici." },
    { id: "m25", icon: "🪙", title: "Multiples de 25 jusqu’à 100", notion: "multiplication", from: "ce1", status: "venir", note: "25, 50, 75, 100." },
    { id: "d60", icon: "🕐", title: "Décompositions de 60", notion: "multiplication", from: "ce2", status: "venir",
      note: "1 × 60, 2 × 30, 3 × 20, 4 × 15, 5 × 12, 6 × 10 (dans les deux sens : un seul fait)." },
    { id: "frac", icon: "🍕", title: "Liens entre un quart, un demi et un", notion: "fractions", from: "cm1", status: "venir",
      note: "1/4 + 1/4 = 1/2 ; 1/2 − 1/4 = 1/4 ; 1 − 1/2 = 1/2 ; 1/2 = 2/4 ; 1 = 4/4. Trois quarts au CM2." },
    { id: "dec", icon: "🔢", title: "Dixièmes, centièmes, millièmes et écritures à virgule", notion: "decimaux", from: "cm1", status: "venir",
      note: "1/10 = 10/100 ; 1 = 10/10 = 100/100 ; 1/10 = 0,1 ; 1/100 = 0,01. Millièmes au CM2 (1/1000 = 0,001)." },
    { id: "equ", icon: "🟰", title: "Fractions usuelles et nombres décimaux", notion: "decimaux", from: "cm2", status: "venir",
      note: "1/4 = 25/100 = 0,25 ; 1/2 = 5/10 = 0,5 ; 3/4 = 75/100 = 0,75 ; 3/2 = 1,5 ; 4/2 = 2 ; 5/2 = 2,5." },
    { id: "imp", icon: "🍰", title: "Moitiés des nombres impairs de 1 à 15", notion: "decimaux", from: "cm2", status: "venir", note: "De 0,5 à 7,5." },
    { id: "pct", icon: "％", title: "Fractions usuelles et pourcentages", notion: "pourcentages", from: "6e", status: "venir",
      note: "1/2 = 50 % ; 1/4 = 25 % ; 3/4 = 75 %, une fois la notion comprise." }
  ];
  var FAM = {}; FAMILIES.forEach(function (F) { FAM[F.id] = F; });
  var ENGINE = FAMILIES.filter(function (F) { return F.engine; }).map(function (F) { return F.id; });
  var UNITS = [], UNIT = {};
  function addUnit(id, fam, lv, facts, prev, label) { var u = { id: id, fam: fam, lv: lv, facts: facts, prev: prev || null, next: null, label: label }; if (prev) UNIT[prev].next = id; UNITS.push(u); UNIT[id] = u; }
  function news(table, pre, lv, before) { return table[lv].filter(function (x) { return !before || table[before].indexOf(x) < 0; }).map(function (x) { return pre + ":" + x; }); }
  addUnit("fc1", "c10", "cp", range(0, 5).map(function (a) { return "c:" + a; }), null, "Les paires qui font 10");
  addUnit("fd1", "dbl", "cp", news(DBL, "d", "cp"), null, "Doubles jusqu’à 10, et des dizaines");
  addUnit("fd2", "dbl", "ce1", news(DBL, "d", "ce1", "cp"), "fd1", "Doubles jusqu’à 15, de 25 à 500");
  addUnit("fd3", "dbl", "ce2", news(DBL, "d", "ce2", "ce1"), "fd2", "Doubles jusqu’à 20, de 60 à 600");
  addUnit("fm1", "moi", "cp", news(MOI, "m", "cp"), null, "Moitiés jusqu’à 20, et des dizaines");
  addUnit("fm2", "moi", "ce1", news(MOI, "m", "ce1", "cp"), "fm1", "Moitiés jusqu’à 30, de 50 à 1 000");
  addUnit("fm3", "moi", "ce2", news(MOI, "m", "ce2", "ce1"), "fm2", "Moitiés jusqu’à 40, de 120 à 1 200");
  var FACT_UNIT = {}; UNITS.forEach(function (u) { u.facts.forEach(function (f) { FACT_UNIT[f] = u.id; }); });

  function isObj(x) { return !!x && typeof x === "object" && !Array.isArray(x); }
  function rank(lv) { var i = LEVELS.indexOf(lv); return i < 0 ? -1 : i; }
  function levelOk(lv) { return rank(lv) >= 0; }
  function int(v, a, b, d) { v = Math.round(Number(v)); return isFinite(v) ? Math.max(a, Math.min(b, v)) : d; }
  function fr(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " "); }   /* 1 000 : espace insécable des milliers */

  /* Un fait : c:3 = la paire 3 et 7 ; d:7 = le double de 7 ; m:14 = la moitié de 14 */
  function fact(id) {
    var m = /^([cdm]):(\d{1,4})$/.exec(String(id)), a; if (!m || !FACT_UNIT[id]) return null;
    a = Number(m[2]);
    if (m[1] === "c") return { id: id, fam: "c10", a: a, b: 10 - a, text: a + " et " + (10 - a) };
    if (m[1] === "d") return { id: id, fam: "dbl", a: a, b: a * 2, text: "double de " + fr(a) + " : " + fr(a * 2) };
    return { id: id, fam: "moi", a: a, b: a / 2, text: "moitié de " + fr(a) + " : " + fr(a / 2) };
  }
  function shuffle(list, rnd) { var a = list.slice(), i, j, t; for (i = a.length - 1; i > 0; i--) { j = Math.floor((rnd || Math.random)() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  /* Une question : la bulle montrée, la bulle attendue, trois bulles pièges plausibles (confusions : ±1, ±2, ±10, le nombre lui-même, l’autre opération) */
  function question(id, rnd, flip) {
    var f = fact(id), show, ans, pool = [], out = [], step, say, why; if (!f) return null;
    rnd = rnd || Math.random;
    if (f.fam === "c10") {
      if (flip == null) flip = rnd() < 0.5;
      show = flip ? f.b : f.a; ans = 10 - show; say = show + " et combien, pour faire dix ?"; why = show + " et " + ans + ", ça fait 10.";
      pool = [ans - 1, ans + 1, ans - 2, ans + 2, show, 10 - ans + 1, 10];
    } else if (f.fam === "dbl") {
      show = f.a; ans = f.b; step = show >= 100 ? 100 : show >= 20 ? 10 : 1; say = "Quel est le double de " + show + " ?"; why = "Le double de " + fr(show) + ", c’est " + fr(show) + " plus " + fr(show) + " : " + fr(ans) + ".";
      pool = [ans - step, ans + step, ans - 2 * step, ans + 2 * step, show + step, show + 2, show * 3, ans + 10, ans - 10, Math.round(show / 2)];
    } else {
      show = f.a; ans = f.b; step = ans >= 100 ? 100 : ans >= 20 ? 10 : 1; say = "Quelle est la moitié de " + show + " ?"; why = "La moitié de " + fr(show) + ", c’est " + fr(ans) + " : " + fr(ans) + " et " + fr(ans) + ", ça fait " + fr(show) + ".";
      pool = [ans - step, ans + step, ans - 2 * step, ans + 2 * step, show - step, show * 2, ans + 5, ans + 10, ans - 5, show - 2];
    }
    shuffle(pool.slice(0, 4), rnd).concat(pool.slice(4)).forEach(function (x) { if (out.length < 3 && x >= 0 && x !== ans && x === Math.round(x) && out.indexOf(x) < 0 && !(f.fam !== "c10" && x === show)) out.push(x); });
    for (step = 3; out.length < 3; step++) if (out.indexOf(ans + step) < 0) out.push(ans + step);
    return { f: id, fam: f.fam, show: show, ans: ans, choices: shuffle(out.concat([ans]), rnd), say: say, why: why, flip: !!flip };
  }

  /* ---------- réglages ---------- */
  var DEF = { on: false, fam: {}, off: {}, lv: "", cap: "", order: "libre", ord: ENGINE.slice(), n: 8, need: 2, diag: 4, reward: true };
  function cleanScope(v, student) {
    var o = {}; if (!isObj(v)) return o;
    if (typeof v.on === "boolean") o.on = v.on;
    if (isObj(v.fam)) { o.fam = {}; ENGINE.forEach(function (f) { if (v.fam[f] === false) o.fam[f] = false; else if (v.fam[f] === true) o.fam[f] = true; }); if (!Object.keys(o.fam).length) delete o.fam; }
    if (isObj(v.off)) { o.off = {}; Object.keys(v.off).slice(0, 300).forEach(function (k) { if (FACT_UNIT[k] && (v.off[k] === 1 || v.off[k] === 0)) o.off[k] = v.off[k]; }); if (!Object.keys(o.off).length) delete o.off; }
    if (levelOk(v.lv)) o.lv = v.lv;
    if (v.order === "libre" || v.order === "fixe") o.order = v.order;
    if (Array.isArray(v.ord)) { o.ord = v.ord.filter(function (f, i) { return ENGINE.indexOf(f) >= 0 && v.ord.indexOf(f) === i; }); ENGINE.forEach(function (f) { if (o.ord.indexOf(f) < 0) o.ord.push(f); }); }
    if (v.n != null) o.n = int(v.n, 5, 12, 8);
    if (v.need != null) o.need = int(v.need, 1, 3, 2);
    if (v.diag != null) o.diag = int(v.diag, 2, 6, 4);
    if (typeof v.reward === "boolean") o.reward = v.reward;
    if (student) {
      if (isObj(v.given) && (v.given.u === "auto" || UNIT[v.given.u]) && Number(v.given.ts) > 0) o.given = { u: v.given.u, ts: Number(v.given.ts) };
      if (isObj(v.notions) && typeof v.notions.partage === "boolean") o.notions = { partage: v.notions.partage };
      if (Number(v.redo) > 0) o.redo = Number(v.redo);
      if (isObj(v.dec) && /^(keep|up|down)$/.test(v.dec.what) && levelOk(v.dec.lv)) o.dec = { ts: Number(v.dec.ts) || 0, what: v.dec.what, lv: v.dec.lv, res: Number(v.dec.res) || 0 };
      if (Array.isArray(v.plan)) { o.plan = v.plan.filter(function (u, i) { return UNIT[u] && v.plan.indexOf(u) === i; }).slice(0, UNITS.length); if (!o.plan.length) delete o.plan; }
    }
    return o;
  }
  function clean(v) {
    var out = { gen: {}, classes: {}, students: {} }; if (!isObj(v)) return out;
    out.gen = cleanScope(v.gen, false);
    ["classes", "students"].forEach(function (k) {
      if (isObj(v[k])) Object.keys(v[k]).slice(0, 600).forEach(function (id) { if (id.length < 80) { var s = cleanScope(v[k][id], k === "students"); if (Object.keys(s).length) out[k][id] = s; } });
    });
    return out;
  }
  /* réglages effectifs d’un élève : élève › classe › général › défaut ; un fait retiré plus haut se réactive plus bas avec off[fait] = 0.
     Plage : le « lv » du réglage général ou d’une classe est un PLAFOND (cap : « jusqu’au … »), jamais un niveau imposé ; seul le « lv » de
     l’élève (fiche, décision après le positionnement) fixe son niveau des faits. */
  function scope(settings, classId, sid) {
    var s = clean(settings), parts = [s.gen, s.classes[classId] || {}, s.students[sid] || {}], o = {}, k;
    for (k in DEF) if (Object.prototype.hasOwnProperty.call(DEF, k)) o[k] = isObj(DEF[k]) ? {} : Array.isArray(DEF[k]) ? DEF[k].slice() : DEF[k];
    parts.forEach(function (p, i) {
      Object.keys(p).forEach(function (key) {
        if (key === "fam" || key === "off") Object.keys(p[key]).forEach(function (x) { o[key][x] = p[key][x]; });
        else if (key === "lv" && i < 2) o.cap = p.lv;
        else o[key] = p[key];
      });
    });
    Object.keys(o.off).forEach(function (f) { if (!o.off[f]) delete o.off[f]; });
    Object.keys(o.fam).forEach(function (f) { if (o.fam[f] !== false) delete o.fam[f]; });
    return o;
  }
  /* niveau des faits d’un élève : celui que l’enseignant lui a réglé ; sinon son niveau individuel (GS = CP), sans dépasser le plafond
     de sa classe ou du réglage général (un plafond ne fait jamais monter un élève au-dessus de son niveau) */
  function level(cfg, base) {
    var b = levelOk(base) ? base : base === "gs" ? "cp" : "ce1";
    if (cfg && levelOk(cfg.lv)) return cfg.lv;
    return cfg && levelOk(cfg.cap) && rank(cfg.cap) < rank(b) ? cfg.cap : b;
  }
  function activeFacts(cfg, uid) { var u = UNIT[uid]; return u ? u.facts.filter(function (f) { return !(cfg && cfg.off && cfg.off[f]); }) : []; }
  /* unités proposées : famille allumée, palier dans la plage, au moins un fait gardé ; dans l’ordre palier puis famille */
  function units(cfg, lv) {
    var ord = cfg && cfg.ord && cfg.ord.length ? cfg.ord : ENGINE, r = rank(lv);
    return UNITS.filter(function (u) { return rank(u.lv) <= r && !(cfg && cfg.fam && cfg.fam[u.fam] === false) && activeFacts(cfg, u.id).length; })
      .sort(function (a, b) { return rank(a.lv) - rank(b.lv) || ord.indexOf(a.fam) - ord.indexOf(b.fam); });
  }

  /* ---------- mémoire de l’élève ---------- */
  function progressClean(v) {
    var out = { v: 1, f: {}, u: {}, intro: {} }; if (!isObj(v)) return out;
    if (isObj(v.f)) Object.keys(v.f).forEach(function (k) {
      var x = v.f[k]; if (!FACT_UNIT[k] || !isObj(x)) return;
      out.f[k] = { n: int(x.n, 0, 9999, 0), ok: int(x.ok, 0, 9999, 0), h: String(x.h || "").replace(/[^01]/g, "").slice(-6), t: Number(x.t) || 0 };
    });
    if (isObj(v.u)) Object.keys(v.u).forEach(function (k) {
      var x = v.u[k], o; if (!UNIT[k] || !isObj(x)) return;
      o = { r: int(x.r, 0, 9999, 0), ok: int(x.ok, 0, 9999, 0), t: Number(x.t) || 0, okT: Number(x.okT) || 0, rev: int(x.rev, 0, 3, 0) };
      if (Number(x.due) > 0) o.due = Number(x.due);
      if (Number(x.rate) > 0) o.rate = Math.round(Number(x.rate) * 10) / 10;
      if (x.diag === "a" || x.diag === "f") { o.diag = x.diag; o.diagT = Number(x.diagT) || 0; if (x.imp && x.diag === "a") o.imp = 1; }
      out.u[k] = o;
    });
    if (isObj(v.intro)) ENGINE.forEach(function (f) { if (v.intro[f]) out.intro[f] = 1; });
    if (isObj(v.given) && Number(v.given.ts) > 0) { out.given = { ts: Number(v.given.ts) }; if (Number(v.given.g) > 0) out.given.g = Number(v.given.g); }
    if (typeof v.day === "string" && /^\d{4}-\d\d-\d\d$/.test(v.day)) { out.day = v.day; out.dn = int(v.dn, 0, 99, 0); }
    return out;
  }
  function started(mem) { mem = progressClean(mem); return Object.keys(mem.u).some(function (k) { return mem.u[k].r > 0; }); }
  function fragile(x) { var h = x && x.h ? x.h.slice(-4) : ""; return !!h && (h.slice(-1) === "0" || h.replace(/1/g, "").length >= 2); }
  function known(x) { return !!x && x.n > 0 && !fragile(x); }
  var REV = [4 * DAY, 8 * DAY, 30 * DAY];   /* révisions espacées : même rythme que le vocabulaire du Zoo (4 jours, 8 jours, un mois) */
  /* état d’une unité : new (jamais jouée) · work (jouée, pas encore validée) · ok (validée) · due (révision à faire) · done (révisions finies) */
  function unitState(mem, cfg, uid, now) {
    var x = mem.u[uid], need = (cfg && cfg.need) || 2;
    if (!x || !x.r) return x && x.diag === "a" ? "seen" : "new";
    if (x.ok < need) return "work";
    if (x.rev >= REV.length) return "done";
    /* échéance absente (nombre de séries exigées abaissé après coup) : comptée depuis la dernière réussite, pour que la révision ne se perde pas */
    return now >= (x.due || (x.okT ? x.okT + REV[x.rev] : 0) || Infinity) ? "due" : "ok";
  }
  function mastered(st) { return st === "ok" || st === "due" || st === "done"; }
  /* notion de support comprise ? addition : toujours (le Zoo de Calcul l’installe dès le CP) ; partage en deux : réglage de l’enseignant, sinon à
     partir du CE1, ou dès qu’une série de doubles est réussie, ou si le positionnement a trouvé les moitiés acquises */
  function notionOk(mem, cfg, lv, notion) {
    if (notion === "addition") return true;
    if (notion === "partage") {
      if (cfg && cfg.notions && typeof cfg.notions.partage === "boolean") return cfg.notions.partage;
      return rank(lv) >= 1 || !!(mem.u.fd1 && (mem.u.fd1.ok >= 1 || mem.u.fd1.diag === "a")) || !!(mem.u.fm1 && mem.u.fm1.diag === "a");
    }
    return false;
  }
  /* Ordre partiel : la première unité d’une famille s’ouvre avec sa notion ; la suivante dès UNE série réussie au palier d’avant
     (ou palier trouvé acquis au positionnement, ou unité mise au programme par l’enseignant) : jamais de maîtrise exhaustive exigée. */
  function isOpen(mem, cfg, lv, uid) {
    var u = UNIT[uid], p; if (!u || !notionOk(mem, cfg, lv, FAM[u.fam].notion)) return false;
    if (!u.prev || (cfg && cfg.plan && cfg.plan.indexOf(uid) >= 0)) return true;
    if (cfg && cfg.given && cfg.given.u === uid) return true;
    /* le palier d’avant = le plus proche qui a encore des faits proposés (un palier vidé par l’enseignant ne bloque ni n’ouvre rien) */
    for (p = u.prev; p && !activeFacts(cfg, p).length; p = UNIT[p].prev) { /* on remonte */ }
    if (!p) return true;
    p = mem.u[p];
    return !!p && (p.ok >= 1 || p.diag === "a");
  }
  /* palier passé par le positionnement : trouvé acquis (ou tenu pour tel), jamais joué, et le palier suivant de la famille est proposé */
  function skipped(mem, cfg, lv, uid) {
    var u = UNIT[uid], x = mem.u[uid], nx;
    for (nx = u.next; nx && !activeFacts(cfg, nx).length; nx = UNIT[nx].next) { /* palier suivant le plus proche encore proposé */ }
    return !!(x && !x.r && x.diag === "a" && nx && rank(UNIT[nx].lv) <= rank(lv) && !(cfg && cfg.fam && cfg.fam[u.fam] === false));
  }
  /* exercice ponctuel donné par l’enseignant : en attente tant qu’aucune série réussie ne l’a suivi. La réussite note à quel exercice elle
     répond (g = heure de l’exercice, à l’horloge de l’enseignant) : une tablette mal réglée ne le fait ni rester en attente, ni passer pour fait. */
  function givenPending(mem, cfg) {
    var g = mem && mem.given;
    return !!(cfg && cfg.given && !(g && (g.g ? g.g >= cfg.given.ts : g.ts >= cfg.given.ts)));
  }
  /* l’exercice donné est-il jouable par cet élève ? « auto » : s’il reste une série à proposer ; une étape précise : si elle fait partie de ce
     qu’il peut jouer (plage, famille allumée, faits gardés, notion comprise). Sinon l’exercice n’est jamais présenté sous un autre contenu. */
  function givenLive(mem, cfg, lv, now) {
    mem = progressClean(mem);
    if (!givenPending(mem, cfg)) return false;
    if (cfg.given.u === "auto") return !!pick(mem, cfg, lv, now);
    return choices(mem, cfg, lv, now).some(function (c) { return c.id === cfg.given.u; });
  }
  /* étapes qu’on peut donner en exercice ponctuel à cet élève : celles de sa plage dont la notion de support est comprise */
  function givable(mem, cfg, lv) { mem = progressClean(mem); return units(cfg, lv).filter(function (u) { return notionOk(mem, cfg, lv, FAM[u.fam].notion); }); }
  /* Unités jouables, la première = celle que le Zoo propose : exercice donné › programme de l’enseignant › révision due › en cours › nouvelle.
     Ordre « libre » : dans un même rang, la moins récemment jouée d’abord (les familles alternent) ; « fixe » : l’ordre des familles. */
  function choices(mem, cfg, lv, now) {
    mem = progressClean(mem);
    var list = units(cfg, lv).filter(function (u) { return isOpen(mem, cfg, lv, u.id); }), plan = (cfg && cfg.plan) || [], gv = givenPending(mem, cfg) ? cfg.given.u : null;
    var out = list.map(function (u, i) {
      var st = unitState(mem, cfg, u.id, now), x = mem.u[u.id] || {}, p;
      p = gv === u.id ? 0 : plan.indexOf(u.id) >= 0 && !mastered(st) ? 1 : st === "due" ? 2 : st === "work" ? 3 : st === "new" ? (x.diag === "f" ? 3.5 : 4) : st === "seen" ? 5 : st === "ok" ? 6 : 7;   /* fragile au positionnement d’abord ; acquis au positionnement (à valider par de vraies séries) ensuite */
      if (p > 3 && p < 6 && skipped(mem, cfg, lv, u.id)) p = 6;   /* palier passé par le positionnement : rejouable, plus proposé */
      return { id: u.id, fam: u.fam, lv: u.lv, state: st, p: p, t: x.t || 0, i: i };
    });
    /* programme de l’enseignant (p = 1) et unités jamais jouées : le palier le plus bas d’abord (un prérequis fragile passe avant le palier du dessus) */
    out.sort(function (a, b) { return a.p - b.p || (cfg && cfg.order === "fixe" ? a.i - b.i : (a.p === 1 || (a.p > 3 && a.p < 6) ? rank(a.lv) - rank(b.lv) : 0) || a.t - b.t || a.i - b.i); });
    return out;
  }
  function pick(mem, cfg, lv, now) { var c = choices(mem, cfg, lv, now)[0]; return c && c.p < 6 ? c : null; }
  /* Une série : les faits de l’unité, fragiles d’abord (la moitié au plus), puis jamais vus, puis les plus anciens ; liste trop courte = on repasse
     dans un autre ordre, sans deux fois de suite le même fait. Compléments à 10 : le sens (3 + ? ou 7 + ?) est tiré au hasard au premier
     passage et inversé au suivant, pour que les deux sens soient travaillés même dans une série courte (les deux sens = un seul fait). */
  function series(mem, cfg, uid, n, rnd) {
    mem = progressClean(mem); rnd = rnd || Math.random;
    var facts = activeFacts(cfg, uid), frag, fresh, old, base, out = [], turn = 0, last = null, dir = {};
    if (!facts.length) return [];
    n = int(n, 1, 20, 8);
    frag = shuffle(facts.filter(function (f) { return fragile(mem.f[f]); }), rnd).slice(0, Math.ceil(n / 2));
    fresh = shuffle(facts.filter(function (f) { return !mem.f[f] || !mem.f[f].n; }), rnd);
    old = shuffle(facts.filter(function (f) { return frag.indexOf(f) < 0 && fresh.indexOf(f) < 0; }), rnd).sort(function (a, b) { return (mem.f[a].t || 0) - (mem.f[b].t || 0); });
    base = frag.concat(fresh, old);
    while (out.length < n) {
      var lot = turn ? shuffle(base, rnd) : base, i;
      if (lot.length > 1 && lot[0] === last) lot.push(lot.shift());
      for (i = 0; i < lot.length && out.length < n; i++) {
        if (dir[lot[i]] == null) dir[lot[i]] = rnd() < 0.5;
        out.push({ f: lot[i], flip: turn % 2 === 1 ? !dir[lot[i]] : dir[lot[i]] }); last = lot[i];
      }
      turn++;
    }
    return turn > 1 || out.length < 2 ? out : shuffle(out, rnd);
  }
  function dayKey(now) { var d = new Date(now); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function playedToday(mem, now) { mem = progressClean(mem); return mem.day === dayKey(now) ? mem.dn || 0 : 0; }
  /* Fin d’une série : answers = [{f, ok (première réponse seulement), ms}] ; success = décision du serveur (ou 80 % sans serveur).
     opts.diag : positionnement = les faits sont notés, l’unité reçoit « acquise / fragile », mais ce n’est PAS une série. */
  function record(mem, cfg, uid, answers, success, now, opts) {
    mem = progressClean(mem); opts = opts || {};
    var u = UNIT[uid], x, need = (cfg && cfg.need) || 2, ms = 0, n = 0, was;
    if (!u) return mem;
    (answers || []).forEach(function (a) {
      if (!a || FACT_UNIT[a.f] !== uid) return;
      var e = mem.f[a.f] || { n: 0, ok: 0, h: "", t: 0 };
      e.n++; if (a.ok) e.ok++; e.h = (e.h + (a.ok ? "1" : "0")).slice(-6); e.t = now; mem.f[a.f] = e;
      n++; ms += Math.max(0, Number(a.ms) || 0);
    });
    x = mem.u[uid] || { r: 0, ok: 0, t: 0, okT: 0, rev: 0 };
    if (opts.diag) {
      x.diag = success ? "a" : "f"; x.diagT = now; mem.u[uid] = x;
      /* palier trouvé acquis : les paliers d’avant de la même famille, non testés, sont tenus pour acquis eux aussi (jamais validés) */
      for (was = success ? u.prev : null; was; was = UNIT[was].prev) { var px = mem.u[was] || { r: 0, ok: 0, t: 0, okT: 0, rev: 0 }; if (!px.diag || px.diagT < now) { if (px.diag !== "f" || px.diagT < now) { px.diag = "a"; px.diagT = now; px.imp = 1; } } mem.u[was] = px; }
      return mem;
    }
    was = unitState(mem, cfg, uid, now);
    x.r++; x.t = now;
    if (success) {
      if (was === "due") x.rev = Math.min(REV.length, x.rev + 1);
      x.ok++; x.okT = now;
      if (n && ms > 0) x.rate = Math.round(n * 600000 / ms) / 10;
      if (x.ok >= need && x.rev < REV.length) x.due = now + REV[x.rev]; else delete x.due;
      if (cfg && cfg.given && (cfg.given.u === uid || cfg.given.u === "auto")) mem.given = { ts: now, g: cfg.given.ts };
    }
    mem.u[uid] = x;
    if (mem.day !== dayKey(now)) { mem.day = dayKey(now); mem.dn = 0; }
    mem.dn = (mem.dn || 0) + 1;
    return mem;
  }
  /* Le serveur connaît plus de séries réussies que la mémoire (mémoire pas rangée après une série acceptée) : on reprend son compte.
     Jamais l’inverse (récompenses des faits coupées : les séries ne sont pas envoyées au serveur, la mémoire fait foi). */
  function adopt(mem, cfg, uid, okSrv, rSrv, now) {
    mem = progressClean(mem);
    var x = mem.u[uid] || { r: 0, ok: 0, t: 0, okT: 0, rev: 0 }, need = (cfg && cfg.need) || 2;
    okSrv = int(okSrv, 0, 9999, 0); rSrv = int(rSrv, 0, 9999, 0);
    if (!UNIT[uid] || okSrv <= x.ok) return mem;
    x.ok = okSrv; x.r = Math.max(x.r, rSrv, okSrv); x.t = Math.max(x.t || 0, now); if (!x.okT) x.okT = now;   /* t = maintenant : la mémoire corrigée est la plus récente, elle sera rangée */
    if (x.ok >= need && x.rev < REV.length && !x.due) x.due = x.okT + REV[x.rev];
    mem.u[uid] = x; return mem;
  }
  /* Résumé pour l’enseignant : par famille (jamais de moyenne entre familles), faits fragiles, prochaine unité */
  function summary(mem, cfg, lv, now) {
    mem = progressClean(mem);
    var us = units(cfg, lv), o = { total: us.length, ok: 0, light: 0, work: 0, due: 0, tested: 0, fragile: [], fams: [], next: null, started: started(mem), lv: lv }, nx = pick(mem, cfg, lv, now), by = {};
    us.forEach(function (u) {
      var st = unitState(mem, cfg, u.id, now), x = mem.u[u.id] || {}, facts = activeFacts(cfg, u.id), kn = 0, fg = [], row;
      facts.forEach(function (f) { if (known(mem.f[f])) kn++; else if (fragile(mem.f[f])) fg.push(f); });
      if (mastered(st)) o.ok++; else if (st === "work") o.work++; else if (skipped(mem, cfg, lv, u.id)) { o.light++; st = "skip"; }
      if (st === "due") o.due++;
      if (x.r || x.diag) o.tested++;
      o.fragile = o.fragile.concat(fg);
      row = { id: u.id, lv: u.lv, label: u.label, state: st, open: isOpen(mem, cfg, lv, u.id), r: x.r || 0, ok: x.ok || 0, rate: x.rate || 0, diag: x.diag || "", facts: facts.length, known: kn, fragile: fg, due: x.due || 0 };
      if (!by[u.fam]) { by[u.fam] = { id: u.fam, title: FAM[u.fam].title, icon: FAM[u.fam].icon, units: [] }; o.fams.push(by[u.fam]); }
      by[u.fam].units.push(row);
    });
    o.next = nx ? nx.id : null;
    return o;
  }
  function repere(fam, lv) { var r = REPERES[lv] || REPERES.ce2, k = (FAM[fam] || {}).rep; return rank(lv) > 2 ? REPERES.ce2[k] || 0 : (r && r[k]) || 0; }

  /* ---------- positionnement (le déroulé est celui de ZooPlace, mode familles : placement.js) ---------- */
  /* Échantillon : pour chaque famille allumée ET dont la notion de support est comprise (même règle que le parcours : notionOk, donc le réglage
     de l’enseignant « partage en deux pas encore compris » retire les moitiés à tout niveau), l’unité la plus haute de la plage.
     prev = remontée ciblée vers le palier d’avant le plus proche encore proposé, si l’unité est fragile ; next = coup de sonde au palier
     d’après, un seul palier au-dessus de la plage au plus, si tout est acquis. Une unité éteinte, vidée de ses faits ou dont la notion
     n’est pas comprise n’entre jamais dans le plan, ni comme départ, ni comme prev, ni comme next. */
  function diagPlan(cfg, lv, mem) {
    mem = progressClean(mem); cfg = cfg || {};
    var r = rank(lv), top = {}, first = [], list, per = cfg.diag || 4;
    function live(id) { var u = UNIT[id]; return !!u && rank(u.lv) <= r + 1 && activeFacts(cfg, id).length > 0 && !(cfg.fam && cfg.fam[u.fam] === false) && notionOk(mem, cfg, lv, FAM[u.fam].notion); }
    function near(id, way) { for (id = UNIT[id][way]; id; id = UNIT[id][way]) if (live(id)) return id; return null; }
    units(cfg, lv).forEach(function (u) { if (live(u.id)) { if (!top[u.fam]) first.push(u.fam); top[u.fam] = u.id; } });
    list = UNITS.filter(function (u) { return live(u.id); });
    return {
      per: per, maxQ: Math.max(8, Math.min(60, per * list.length)), maxMs: 300000,   /* chaque unité est posée une fois au plus : le plafond de questions ne coupe jamais un test normal */
      units: list.map(function (u) { return { id: u.id, prev: near(u.id, "prev"), next: near(u.id, "next") }; }),
      first: first.map(function (f) { return top[f]; })
    };
  }
  /* la k-ième question d’une unité au positionnement : des faits différents, tirés dans toute l’unité */
  function diagFacts(cfg, uid, per, rnd) { var f = shuffle(activeFacts(cfg, uid), rnd); while (f.length && f.length < per) f = f.concat(f); return f.slice(0, per); }
  var CAUSES = { temps: "le temps du test (5 minutes) est écoulé", court: "le nombre maximal de questions est atteint", stop: "le test a été arrêté avant la fin", dk: "plus d’une réponse sur deux est « Je ne sais pas »" };
  /* Bilan : familles acquises ou fragiles, sans moyenne ; proposition maintenir / monter / descendre avec sa justification.
     res = résultat de ZooPlace.famResult : fam = {unité: {n, ok, st: "a"|"f"}}, sure, why, left = [unités prévues, pas jugées].
     Test PAS fiable (res.sure faux : coupé, temps écoulé, plafond, majorité de « Je ne sais pas », ou résultat sans cette indication) :
     bilan PARTIEL. Les familles jugées gardent leur état, les autres sont dites « non testées », jamais de maîtrise d’ensemble,
     jamais de proposition de monter ni de descendre : seulement « à refaire ». L’enseignant décide ; rien n’est appliqué ici. */
  function bilan(res, cfg, lv) {
    var fam = (res && res.fam) || {}, sure = !!(res && res.sure), rows = [], by = {}, lowFrag = null, lowOk = false, atFrag = [], atOk = [], upOk = [], upFrag = [], plan = [], left = [], r = rank(lv), o, cause;
    ((res && res.left) || []).forEach(function (id) { if (UNIT[id] && !fam[id] && left.indexOf(id) < 0) left.push(id); });
    UNITS.forEach(function (u) {
      var x = fam[u.id], miss = !x && left.indexOf(u.id) >= 0; if (!x && !miss) return;
      if (!by[u.fam]) { by[u.fam] = { fam: u.fam, title: FAM[u.fam].title, icon: FAM[u.fam].icon, units: [] }; rows.push(by[u.fam]); }
      if (miss) { by[u.fam].units.push({ id: u.id, lv: u.lv, label: u.label, st: "", ok: 0, n: 0 }); return; }
      by[u.fam].units.push({ id: u.id, lv: u.lv, label: u.label, st: x.st, ok: x.ok, n: x.n });
      if (x.st === "f") plan.push(u.id);
      if (rank(u.lv) > r) { (x.st === "a" ? upOk : upFrag).push(u); return; }
      /* « au niveau » = l’unité la plus haute de la famille dans la plage ; en dessous = un prérequis */
      var top = !u.next || rank(UNIT[u.next].lv) > r || !fam[u.next] && !activeFacts(cfg, u.next).length;
      if (top) (x.st === "a" ? atOk : atFrag).push(u);
      else if (x.st === "a") lowOk = true;
      else if (lowFrag == null || rank(u.lv) < rank(lowFrag)) lowFrag = u.lv;
    });
    function names(list) { return list.map(function (u) { return FAM[u.fam].short.toLowerCase(); }).filter(function (x, i, a) { return a.indexOf(x) === i; }).join(", "); }
    function tested(st) { return UNITS.filter(function (u) { return fam[u.id] && fam[u.id].st === st; }); }
    o = { fams: rows, plan: plan, lv: lv, prop: "keep", to: lv, why: "", partial: !sure, left: left };
    if (!sure) {
      cause = res && res.why && res.why !== "ok" ? CAUSES[res.why] || "le test n’a pas été fait en entier" : res && res.dk > 0 && res.dk * 2 > (res.q || 0) ? CAUSES.dk : "le test n’a pas été fait en entier";
      o.cause = cause; o.none = !tested("a").length && !tested("f").length;
      o.why = "Bilan partiel : " + cause + "." + (tested("a").length ? " Acquis au test : " + names(tested("a")) + "." : "") + (tested("f").length ? " Fragile : " + names(tested("f")) + "." : "")
        + (left.length ? " Non testé : " + names(left.map(function (id) { return UNIT[id]; })) + "." : "") + " Aucun changement de niveau n’est proposé : faites refaire le positionnement pour un bilan complet.";
      return o;
    }
    if (!rows.length) { o.why = "Le test n’a pas pu être fait en entier."; o.none = true; o.partial = true; return o; }
    if (lowFrag != null && rank(lowFrag) < r) {
      o.prop = "down"; o.to = lowFrag;
      o.why = "Des faits du " + LEVEL_NAMES[lowFrag] + " sont encore fragiles : reprendre à ce palier (" + names(UNITS.filter(function (u) { return fam[u.id] && fam[u.id].st === "f" && rank(u.lv) < r; })) + ").";
    } else if (!atFrag.length && atOk.length && upOk.length && !upFrag.length && r < LEVELS.length - 1) {
      o.prop = "up"; o.to = LEVELS[r + 1];
      o.why = "Toutes les familles testées sont acquises, y compris au palier suivant (" + names(upOk) + ").";
    } else if (atFrag.length) {
      o.why = "À travailler à son niveau : " + names(atFrag) + "." + (atOk.length ? " Déjà acquis : " + names(atOk) + "." : "") + (lowOk ? " Les faits du palier d’avant qui ont été testés sont en place." : "");
    } else {
      o.why = "Les familles de son niveau sont acquises" + (upFrag.length ? " ; celles du palier suivant sont à apprendre (" + names(upFrag) + ")." : ".");
    }
    return o;
  }
  /* L’enseignant a-t-il redemandé le positionnement après ce résultat ? Le résultat note la demande à laquelle il répond (res.redo, à l’horloge
     de l’enseignant) ; un ancien résultat sans cette note est comparé par son heure. */
  function redoDue(res, cfg) {
    var redo = (cfg && cfg.redo) || 0;
    if (!redo) return false;
    if (!res) return true;
    return res.redo != null ? redo > res.redo : redo > (res.ts || 0);
  }
  /* Le positionnement est-il à faire ? test en cours ; redemandé par l’enseignant ; ou, en mode Simple seulement, jamais fait et rien de joué.
     C’est la règle que suit l’écran de l’élève (calcul/faits-jeu.js). */
  function diagDue(place, cfg, mem, mode) {
    var res = place && place.res;
    if (place && place.st) return true;
    if (redoDue(res, cfg)) return true;
    return mode === "simple" && !res && !started(mem);
  }
  /* L’activité est-elle donnée à cet élève ? Simple : apprentissage « faits » ; Expert : dans le parcours, ou exercice ponctuel en attente */
  function active(settings, simpleGoals, classId, sid, mem) {
    var cfg = scope(settings, classId, sid);
    if (simpleGoals && simpleGoals.faits) return "simple";
    if (givenPending(progressClean(mem), cfg)) return "given";
    return cfg.on ? "path" : "";
  }

  root.ZooFaits = {
    LEVELS: LEVELS, LEVEL_NAMES: LEVEL_NAMES, NOTIONS: NOTIONS, FAMILIES: FAMILIES, FAM: FAM, ENGINE: ENGINE, UNITS: UNITS, UNIT: UNIT, DBL: DBL, MOI: MOI, REPERES: REPERES, REV: REV, DEF: DEF,
    rank: rank, fr: fr, fact: fact, question: question, shuffle: shuffle, clean: clean, cleanScope: cleanScope, scope: scope, level: level, activeFacts: activeFacts, units: units,
    progressClean: progressClean, started: started, fragile: fragile, known: known, unitState: unitState, mastered: mastered, notionOk: notionOk, isOpen: isOpen,
    givenPending: givenPending, givenLive: givenLive, givable: givable, redoDue: redoDue, choices: choices, pick: pick, series: series, record: record, adopt: adopt, summary: summary, repere: repere, playedToday: playedToday, dayKey: dayKey,
    skipped: skipped, diagPlan: diagPlan, diagFacts: diagFacts, bilan: bilan, diagDue: diagDue, active: active,
    unitOf: function (f) { return FACT_UNIT[f] || null; }
  };
  if (typeof module !== "undefined" && module.exports) module.exports = root.ZooFaits;
})(typeof window !== "undefined" ? window : this);
