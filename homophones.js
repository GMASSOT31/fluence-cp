/* « Je distingue les homophones » : le MOTEUR (règles pures, sans page ni serveur ; le contenu est dans homophones-banque.js).
   Une seule activité, 19 familles indépendantes : aucune famille n’en ouvre ou n’en ferme une autre.

   RÉGLAGES de l’enseignant, settings.homo = { v, gen:{…}, classes:{idClasse:{…}}, students:{idÉlève:{…}} } ; chaque niveau peut porter :
     order  : familles dans l’ordre proposé          off    : { famille: 1 } familles éteintes
     n      : questions par série (10)                pct    : réussite demandée en % (80)
     series : séries réussies demandées (2)           rev    : révisions espacées en jours ([3, 7, 21])
     reward : false = pas de récompense pour cette activité
     items  : { famille: { drop:[ids retirés], edit:{ id:[phrase, bonne forme] }, add:[[id, phrase, bonne forme]] } }
   Héritage clé par clé : élève > classe > réglage général > valeurs du Zoo. Rien n’est demandé à l’élève.

   MÉMOIRE de l’élève, progress.homo = { v, fam:{ famille:{ st, d:[justes, questions, date], w, ag, m, ri, due, s:[séries], seen:[phrases vues] } },
                                         run (série en cours, pour reprendre), last (dernière famille travaillée), tries, loop:{ son: date } }
     st : "work" (fragile, à travailler) · "consol" (à consolider) · "confirm" (à confirmer) · "ok" (acquis) ; pas de fiche = « à découvrir ».
   Parcours d’une famille : diagnostic (4 questions, sans aide) → découverte + entraînement (aide, la 1re réponse compte)
     → évaluation sans aide → acquis → révisions espacées (sans aide) ; une révision ratée la redonne à travailler.
   Le diagnostic ne choisit que le POINT D’ENTRÉE, il ne compte jamais comme une série réussie (et ne donne aucune récompense) :
     4/4 = présumé acquis : l’astuce est passée, l’élève entre directement dans les séries sans aide ; 3/4 = à consolider ; 2/4 ou moins = à travailler.
   Dans tous les cas, il faut « series » séries (2 par défaut) réellement jouées et réussies à « pct » % pour que la famille soit acquise.

   Syntaxe ES5 (anciens iPad), lisible par Node : node tools/test_homophones_moteur.js */
(function (root) {
  "use strict";
  var BANK = root && root.ZooHomoBank ? root.ZooHomoBank : (typeof require === "function" ? require("./homophones-banque.js") : null);
  var FAMS = BANK ? BANK.FAMILIES : [], BY = Object.create(null), IDS = [];   // table sans prototype : « constructor » n’est pas une famille
  FAMS.forEach(function (f) { BY[f.id] = f; IDS.push(f.id); });

  var DIAG = 4;          // questions de diagnostic par famille
  var DIAG_FAMS = 2;     // familles testées par passage de diagnostic
  var DIAG_EVERY = 3;    // séries entre deux diagnostics tant qu’il reste des familles pas encore testées
  var MIN_BANK = 4;      // en dessous, la famille n’est plus proposée à l’élève (signalé à l’enseignant)
  var SEEN_MAX = 40, HIST_MAX = 12, ADD_MAX = 60;
  var RUN_AGE = 12 * 3600 * 1000;   // une série quittée se reprend pendant 12 heures
  var DEF = { n: 10, pct: 80, series: 2, rev: [3, 7, 21], reward: true };
  var LIM = { n: [4, 20], pct: [50, 100], series: [1, 4], rev: [1, 180] };
  var LABELS = { "new": "À découvrir", work: "Fragile", consol: "À consolider", confirm: "À confirmer", ok: "✓ Acquis" };
  var MODE_NAMES = { diag: "Diagnostic", train: "Entraînement", "eval": "Évaluation", rev: "Révision" };

  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function obj(o) { return !!o && typeof o === "object" && !Array.isArray(o); }
  function int(v, lo, hi, d) { v = Number(v); if (!isFinite(v)) return d; v = Math.round(v); return v < lo ? lo : v > hi ? hi : v; }

  /* ---------- Texte d’une phrase ---------- */
  function norm(t) {
    return String(t == null ? "" : t).replace(/['‘`´]/g, "’").replace(/_+/g, "__").replace(/\s+/g, " ").replace(/^ | $/g, "");
  }
  // Phrase valide pour cette famille ? Renvoie "" ou le message à montrer à l’enseignant.
  function check(fam, t, a) {
    var f = typeof fam === "string" ? BY[fam] : fam;
    if (!f) return "Famille inconnue.";
    t = norm(t);
    if (!t) return "Écrivez la phrase.";
    if (t.length > 160) return "La phrase est trop longue (160 caractères au plus).";
    var p = t.split("__");
    if (p.length < 2) return "Marquez le trou avec deux tirets bas : __";
    if (p.length > 2) return "Un seul trou par phrase.";
    if (!/[A-Za-zÀ-ÿ]{2}/.test(p[0] + " " + p[1])) return "La phrase est trop courte.";
    if (!/[.!?…]$/.test(t)) return "Terminez la phrase par un point.";
    if (typeof a !== "number" || a % 1 || a < 0 || a >= f.forms.length) return "Choisissez la bonne réponse.";
    return "";
  }
  // Les morceaux d’une phrase : avant le trou, la forme (avec sa majuscule en début de phrase), après le trou.
  function parts(t, w) {
    var p = norm(t).split("__"), b = p[0] || "", a = p[1] || "";
    var cap = !b.replace(/\s+$/, "") || /[.!?…]\s*$/.test(b);
    if (w != null) {
      w = String(w);
      if (cap) w = w.charAt(0).toUpperCase() + w.slice(1);
      if (/’$/.test(w)) a = a.replace(/^\s+/, "");
    }
    return { b: b, a: a, w: w == null ? "" : w, cap: cap };
  }
  function filled(t, w) { var p = parts(t, w); return p.b + p.w + p.a; }
  function formLabel(f) { return f.lab || f.w; }
  // Pour la voix : les lettres d’une forme (les homophones se prononcent pareil, on les épelle).
  var SPELL = { "é": "e accent aigu", "è": "e accent grave", "à": "a accent grave", "ù": "u accent grave", "’": "apostrophe", " ": "" };
  function spell(w) {
    return String(w).split("").map(function (c) { return has(SPELL, c) ? SPELL[c] : c; }).filter(Boolean).join(", ");
  }
  function plain(t) { return String(t).replace(/[«»]/g, "").replace(/\s+/g, " "); }
  function sayForm(f) { return spell(f.w) + ". " + plain(f.tip); }
  // Pour la voix : la phrase à trou SANS le mot à trouver = ce qui se dit avant le trou (b) et après (a) ; le trou est un silence, fait par l’écran.
  // La réponse n’entre pas dans cette fonction : elle ne peut être ni dite ni épelée. Un morceau de mot collé au trou (« termin__ »)
  // n’est pas dit non plus : la voix le lirait de travers, et sa fin ferait entendre une partie de la réponse.
  // Un petit mot élidé devant le trou (« D’__ viens-tu ? ») est dit en entier (« De »), sinon la voix l’épellerait.
  var ELIDED = { d: 1, n: 1, s: 1, j: 1, m: 1, t: 1, c: 1, qu: 1, jusqu: 1, lorsqu: 1, puisqu: 1 };
  function sayGap(t) {
    var p = norm(t).split("__"), b = p[0] || "", a = p[1] || "";
    if (p.length !== 2) return { b: "", a: "" };   // pas exactement un trou : rien n’est dit
    function say(x) { x = plain(x).replace(/^[\s,;:!?.…\-–]+/, "").replace(/[\s\-–]+$/, ""); return /[A-Za-zÀ-ÿ0-9]/.test(x) ? x : ""; }
    b = b.replace(/[A-Za-zÀ-ÿœŒ’]+$/, function (w) { var k = w.slice(0, -1); return /’$/.test(w) && has(ELIDED, k.toLowerCase()) ? k + "e" : ""; });
    return { b: say(b), a: say(a.replace(/^[A-Za-zÀ-ÿœŒ’]+/, "")) };
  }
  function sayRule(fam) {
    var f = typeof fam === "string" ? BY[fam] : fam;
    return f ? f.forms.map(sayForm).join(" ") : "";
  }

  /* ---------- Réglages ---------- */
  function orderClean(a) {
    if (!Array.isArray(a)) return null;
    var out = [], seen = {};
    a.forEach(function (id) { if (BY[id] && !seen[id]) { seen[id] = 1; out.push(id); } });
    if (!out.length) return null;
    IDS.forEach(function (id) { if (!seen[id]) out.push(id); });
    return out;
  }
  function offClean(o) {
    if (!obj(o)) return null;
    var out = {};
    IDS.forEach(function (id) { if (o[id]) out[id] = 1; });
    return out;
  }
  function revClean(a) {
    if (!Array.isArray(a)) return null;
    var out = [], seen = {};
    a.forEach(function (v) { v = Number(v); if (!isFinite(v) || v < LIM.rev[0]) return; v = int(v, LIM.rev[0], LIM.rev[1], 0); if (!seen[v]) { seen[v] = 1; out.push(v); } });
    return out.sort(function (x, y) { return x - y; }).slice(0, 5);
  }
  // keep (classe, élève) : une famille écrite « {} » est gardée = « les phrases du Zoo, pas celles du niveau au-dessus »
  function itemsClean(o, keep) {
    if (!obj(o)) return null;
    var out = {}, any = false;
    IDS.forEach(function (id) {
      var r = o[id], f = BY[id], base = {}, e = {}, got = false;
      if (!obj(r)) return;
      f.items.forEach(function (it) { base[id + ":" + it[0]] = 1; });
      if (Array.isArray(r.drop)) {
        var d = r.drop.filter(function (x, i) { return base[x] && r.drop.indexOf(x) === i; });
        if (d.length) { e.drop = d; got = true; }
      }
      if (obj(r.edit)) {
        var ed = {}, n = 0;
        Object.keys(r.edit).forEach(function (k) {
          var v = r.edit[k];
          if (base[k] && Array.isArray(v) && !check(f, v[0], v[1])) { ed[k] = [norm(v[0]), v[1]]; n++; }
        });
        if (n) { e.edit = ed; got = true; }
      }
      if (Array.isArray(r.add)) {
        var seen = {}, ad = [];
        r.add.forEach(function (v) {
          if (!Array.isArray(v) || typeof v[0] !== "string" || v[0].indexOf(id + ":x") !== 0 || !/^x[a-z0-9]{1,14}$/.test(v[0].slice(id.length + 1))) return;
          if (seen[v[0]] || check(f, v[1], v[2]) || ad.length >= ADD_MAX) return;
          seen[v[0]] = 1; ad.push([v[0], norm(v[1]), v[2]]);
        });
        if (ad.length) { e.add = ad; got = true; }
      }
      if (got || keep) { out[id] = e; any = true; }
    });
    return any ? out : null;
  }
  function levelClean(o) {
    if (!obj(o)) return null;
    var out = {}, v;
    v = orderClean(o.order); if (v && v.join() !== IDS.join()) out.order = v;
    v = offClean(o.off); if (v && Object.keys(v).length) out.off = v;
    if (has(o, "n") && o.n != null) out.n = int(o.n, LIM.n[0], LIM.n[1], DEF.n);
    if (has(o, "pct") && o.pct != null) out.pct = int(o.pct, LIM.pct[0], LIM.pct[1], DEF.pct);
    if (has(o, "series") && o.series != null) out.series = int(o.series, LIM.series[0], LIM.series[1], DEF.series);
    v = revClean(o.rev); if (v) out.rev = v;
    if (o.reward === false || o.reward === true) out.reward = o.reward;
    v = itemsClean(o.items); if (v) out.items = v;
    return out;
  }
  // Niveau « classe » ou « élève » : une clé présente gagne sur le niveau du dessus, même si elle vaut la valeur du Zoo
  // (un élève peut retrouver l’ordre habituel ou rallumer toutes les familles alors que sa classe a changé).
  function subClean(o) {
    var out = levelClean(o);
    if (!out) return null;
    if (Array.isArray(o.order) && !out.order && orderClean(o.order)) out.order = IDS.slice();
    if (obj(o.off) && !out.off) out.off = {};
    var it = itemsClean(o.items, true); if (it) out.items = it;
    return out;
  }
  function mapClean(m) {
    var out = {};
    if (obj(m)) Object.keys(m).forEach(function (k) { var v = subClean(m[k]); if (v && Object.keys(v).length) out[k] = v; });
    return out;
  }
  function clean(raw) {
    raw = obj(raw) ? raw : {};
    return { v: 1, gen: levelClean(raw.gen) || {}, classes: mapClean(raw.classes), students: mapClean(raw.students) };
  }
  // Ce qui part au serveur : rien si l’enseignant n’a rien réglé.
  function out(cfg) {
    var c = clean(cfg);
    if (!Object.keys(c.gen).length && !Object.keys(c.classes).length && !Object.keys(c.students).length) return undefined;
    return c;
  }
  function levelOf(cfg, kind, id) {
    if (!cfg) return null;
    if (kind === "gen") return cfg.gen || null;
    var m = kind === "class" ? cfg.classes : cfg.students;
    return m && id != null && m[id] ? m[id] : null;
  }
  // Réglages effectifs d’un élève (ou d’une classe si sid est absent, ou généraux si rien).
  function scope(cfg, cid, sid) {
    cfg = cfg || {};
    var L = [levelOf(cfg, "student", sid), levelOf(cfg, "class", cid), cfg.gen || null], NAMES = ["student", "class", "gen"];
    var from = {};
    function get(k) {
      for (var i = 0; i < L.length; i++) if (L[i] && L[i][k] !== undefined) { from[k] = NAMES[i]; return L[i][k]; }
      from[k] = "zoo"; return undefined;
    }
    var S = { order: orderClean(get("order")) || IDS.slice(), off: get("off") || {}, items: {}, itemsFrom: {}, from: from };
    S.n = int(get("n"), LIM.n[0], LIM.n[1], DEF.n);
    S.pct = int(get("pct"), LIM.pct[0], LIM.pct[1], DEF.pct);
    S.series = int(get("series"), LIM.series[0], LIM.series[1], DEF.series);
    S.rev = revClean(get("rev")) || DEF.rev.slice();
    S.reward = get("reward") !== false;
    IDS.forEach(function (id) {
      for (var i = 0; i < L.length; i++) if (L[i] && L[i].items && L[i].items[id]) { S.items[id] = L[i].items[id]; S.itemsFrom[id] = NAMES[i]; return; }
      S.itemsFrom[id] = "zoo";
    });
    return S;
  }
  function active(S) { return S.order.filter(function (id) { return !S.off[id]; }); }

  /* ---------- Contenu d’une famille (phrases du Zoo + changements de l’enseignant) ---------- */
  function bank(S, id) {
    var f = BY[id];
    if (!f) return [];
    var it = S && S.items && S.items[id] || {}, drop = {}, list = [];
    (it.drop || []).forEach(function (x) { drop[x] = 1; });
    f.items.forEach(function (r) {
      var iid = id + ":" + r[0], e = it.edit && it.edit[iid];
      if (drop[iid]) return;
      list.push(e ? { id: iid, t: e[0], a: e[1], d: r[2], own: 1 } : { id: iid, t: r[3], a: r[1], d: r[2] });
    });
    (it.add || []).forEach(function (r) { list.push({ id: r[0], t: r[1], a: r[2], d: 2, own: 2 }); });
    return list.filter(function (q) { return !check(f, q.t, q.a); });
  }
  // État de la banque d’une famille, pour prévenir l’enseignant.
  function bankInfo(S, id) {
    var f = BY[id], b = bank(S, id), per = f.forms.map(function () { return 0; });
    b.forEach(function (q) { per[q.a]++; });
    return { n: b.length, per: per, dead: b.length < MIN_BANK, "short": b.length < S.n,
      miss: per.map(function (c, i) { return c ? null : formLabel(f.forms[i]); }).filter(Boolean) };
  }
  function playable(S, id) { return bank(S, id).length >= MIN_BANK; }
  function newId(fam, used) {
    var k = "x" + Date.now().toString(36), i = 0, id = fam + ":" + k;
    while (used && used[id]) { i++; id = fam + ":" + k + i; }
    return id;
  }

  /* ---------- Mémoire de l’élève ---------- */
  function famClean(r) {
    if (!obj(r)) return null;
    var o = { w: int(r.w, 0, 9, 0), ri: int(r.ri, 0, 9, 0), s: [], seen: [] };
    if (r.st === "work" || r.st === "consol" || r.st === "confirm" || r.st === "ok") o.st = r.st;
    if (Array.isArray(r.d) && r.d.length >= 2 && Number(r.d[1]) > 0) o.d = [int(r.d[0], 0, 99, 0), int(r.d[1], 1, 99, DIAG), Number(r.d[2]) || 0];
    if (r.ag) o.ag = 1;
    if (Number(r.m) > 0) { o.m = Number(r.m); o.st = "ok"; }
    if (Number(r.due) > 0) o.due = Number(r.due);
    if (Array.isArray(r.s)) r.s.forEach(function (x) {
      if (!obj(x) || !(Number(x.n) > 0)) return;
      o.s.push({ id: Number(x.id) || 0, ok: int(x.ok, 0, 99, 0), n: int(x.n, 1, 99, 1), k: x.k === "e" || x.k === "r" ? x.k : "t", win: x.win ? 1 : 0 });
    });
    o.s = o.s.slice(-HIST_MAX);
    if (Array.isArray(r.seen)) o.seen = r.seen.filter(function (x) { return typeof x === "string"; }).slice(-SEEN_MAX);
    return o.st || o.d || o.s.length ? o : null;
  }
  function runClean(r) {
    if (!obj(r) || typeof r.m !== "string" || !has(MODE_NAMES, r.m) || !Array.isArray(r.q) || !r.q.length || r.q.length > 60 || !Array.isArray(r.f)) return null;
    var f = r.f.filter(function (id) { return !!BY[id]; });
    var q = r.q.filter(function (x) { return Array.isArray(x) && BY[x[0]] && typeof x[1] === "string"; }).map(function (x) { return [x[0], x[1]]; });
    if (!f.length || q.length !== r.q.length) return null;
    var a = Array.isArray(r.r) ? r.r.slice(0, q.length).map(function (x) { return x ? 1 : 0; }) : [];
    var o = { id: Number(r.id) || 0, m: r.m, f: f, q: q, r: a, ts: Number(r.ts) || 0 };
    if (r.fx) o.fx = 1;
    if (r.seenTip) o.seenTip = 1;
    return o;
  }
  function progressClean(raw) {
    raw = obj(raw) ? raw : {};
    var P = { v: 1, fam: {}, tries: int(raw.tries, 0, 99999, 0), loop: {} }, run;
    if (obj(raw.fam)) IDS.forEach(function (id) { var r = famClean(raw.fam[id]); if (r) P.fam[id] = r; });
    if (BY[raw.last]) P.last = raw.last;
    if (int(raw.sd, 0, 99, 0)) P.sd = int(raw.sd, 0, 99, 0);
    run = runClean(raw.run); if (run) P.run = run;
    if (obj(raw.loop)) Object.keys(raw.loop).slice(0, 200).forEach(function (k) { if (raw.loop[k]) P.loop[k] = Number(raw.loop[k]) || 1; });
    return P;
  }
  function started(P) { return !!P && (Object.keys(P.fam).length > 0 || !!P.run); }

  /* ---------- État d’une famille ---------- */
  // Séries réussies demandées : toujours le réglage (2 par défaut). Le diagnostic n’en épargne aucune, même à 4/4.
  function need(S) { return S.series; }
  // Prochaine série d’une famille pas encore acquise : entraînement (astuce, aide) ou évaluation (sans aide).
  // « À confirmer » (st = "confirm") : l’astuce est passée = après un diagnostic sans faute, ou quand il ne reste que la dernière série.
  function modeOf(S, r) {
    var w = r ? r.w || 0 : 0;
    return S.series >= 2 && !(r && r.ag) && (w >= need(S) - 1 || (r && r.st === "confirm")) ? "eval" : "train";
  }
  function dueAt(now, days) { var d = new Date(now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + days); return d.getTime(); }
  function status(P, S, id, now) {
    var r = P && P.fam[id] || null, nd = need(S);
    var o = { id: id, st: "new", label: LABELS["new"], d: null, wins: 0, need: nd, due: 0, late: false, done: false, last: null, mode: "diag", ri: 0 };
    if (!r) return o;
    if (r.d) o.d = { ok: r.d[0], n: r.d[1], ts: r.d[2] };
    if (r.s.length) o.last = r.s[r.s.length - 1];
    o.ri = r.ri || 0;
    if (r.m) {
      o.st = "ok"; o.wins = nd; o.mode = "rev";
      if (r.due) { o.due = r.due; o.late = now >= r.due; } else o.done = true;
    } else {
      o.st = r.st || "work"; o.wins = Math.min(r.w || 0, nd); o.mode = modeOf(S, r);
    }
    o.label = LABELS[o.st];
    return o;
  }

  /* ---------- Quelle série maintenant ? (l’élève ne choisit jamais) ----------
     1. une révision arrivée à sa date (la plus ancienne d’abord) ;
     2. toutes les 3 séries, un diagnostic s’il reste des familles pas encore testées ;
     3. une famille en travail, autre que celle de la série précédente : fragile ou en cours (la moins récemment travaillée d’abord),
        puis à consolider, puis à confirmer ;
     4. sinon un diagnostic des familles pas encore testées ; 5. sinon la seule famille en travail qui reste.
     Jamais deux séries de suite sur la même famille s’il y a autre chose à faire (une autre famille, ou un diagnostic) : les deux réussites
     demandées sont deux séries séparées, et un élève en difficulté sur une famille n’y est jamais enfermé. */
  function plan(P, S, id) {
    var r = P.fam[id];
    return { mode: !r ? "diag" : r.m ? "rev" : modeOf(S, r), fams: [id] };
  }
  function pick(P, S, now, o) {
    o = o || {};
    if (o.fam) {
      if (!BY[o.fam] || !playable(S, o.fam)) return null;
      var p = plan(P, S, o.fam);
      if (p.mode === "diag") p.mode = "train";   // famille choisie par l’enseignant : on la travaille tout de suite
      p.fx = 1;
      return p;
    }
    var T = [[], [], [], [], []];
    active(S).forEach(function (id) {
      if (!playable(S, id)) return;
      var r = P.fam[id];
      if (!r) T[3].push(id);
      else if (r.m) { if (r.due && now >= r.due) T[0].push(id); }
      else if (r.st === "work" || r.s.length) T[1].push(id);
      else if (r.st === "consol") T[2].push(id);
      else T[4].push(id);
    });
    T[0].sort(function (a, b) { return P.fam[a].due - P.fam[b].due; });
    T[1] = stable(T[1], function (id) { var s = P.fam[id].s; return s.length ? s[s.length - 1].id : 0; });
    if (T[0].length) return plan(P, S, T[0][0]);
    if (T[3].length && (P.sd || 0) >= DIAG_EVERY) return { mode: "diag", fams: T[3].slice(0, DIAG_FAMS) };
    var cur = T[1].concat(T[2], T[4]), other = cur.filter(function (id) { return id !== P.last; });
    if (other.length) return plan(P, S, other[0]);
    if (T[3].length) return { mode: "diag", fams: T[3].slice(0, DIAG_FAMS) };
    return cur.length ? plan(P, S, cur[0]) : null;
  }

  /* ---------- Fabriquer une série ---------- */
  function shuffle(a, rnd) {
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function stable(a, key) {
    return a.map(function (x, i) { return [x, i]; }).sort(function (p, q) { return key(p[0]) - key(q[0]) || p[1] - q[1]; }).map(function (p) { return p[0]; });
  }
  // n phrases, équilibrées entre les formes, les phrases pas encore vues d’abord, les plus simples en premier.
  function choose(b, nf, n, seen, rnd) {
    var rank = {}, G = [], outp = [], a, k, start = Math.floor(rnd() * nf), left = true;
    (seen || []).forEach(function (id, i) { rank[id] = i + 1; });
    for (a = 0; a < nf; a++) G[a] = stable(shuffle(b.filter(function (x) { return x.a === a; }), rnd), function (x) { return rank[x.id] || 0; });
    while (outp.length < n && left) {
      left = false;
      for (k = 0; k < nf && outp.length < n; k++) {
        a = (k + start) % nf;
        if (G[a].length) { outp.push(G[a].shift()); left = true; }
      }
    }
    return stable(shuffle(outp, rnd), function (x) { return x.d || 1; });
  }
  function build(P, S, p, now, rnd) {
    rnd = rnd || Math.random;
    var q = [];
    p.fams.forEach(function (id) {
      var b = bank(S, id), n = p.mode === "diag" ? DIAG : S.n, r = P.fam[id];
      choose(b, BY[id].forms.length, Math.min(n, b.length), r ? r.seen : null, rnd).forEach(function (it) { q.push([id, it.id]); });
    });
    if (!q.length) return null;
    var run = { id: now, m: p.mode, f: p.fams.slice(), q: q, r: [], ts: now };
    if (p.fx) run.fx = 1;
    P.run = run;
    return run;
  }
  function question(S, run, i) {
    var q = run && run.q[i], f, it = null;
    if (!q) return null;
    f = BY[q[0]];
    bank(S, q[0]).some(function (x) { if (x.id === q[1]) { it = x; return true; } return false; });
    return it ? { fam: f, it: it, i: i, n: run.q.length } : null;
  }
  // Une série quittée se reprend si elle est récente et si toutes ses phrases existent encore.
  function runOk(P, S, now) {
    var run = P && P.run, i;
    if (!run || now - run.ts > RUN_AGE || now < run.ts - 60000) return false;
    for (i = 0; i < run.q.length; i++) if (!question(S, run, i)) return false;
    return true;
  }
  function answer(P, ok, now) { if (P.run && P.run.r.length < P.run.q.length) { P.run.r.push(ok ? 1 : 0); if (now) P.run.ts = now; } }

  /* ---------- Fin d’une série : mise à jour de la mémoire ---------- */
  function master(r, S, now, nd) {
    r.m = now; r.st = "ok"; r.w = nd; r.ri = 0; delete r.ag;
    r.due = S.rev.length ? dueAt(now, S.rev[0]) : 0;
  }
  function finish(P, S, now) {
    var run = P.run, per = {}, res;
    if (!run) return null;
    run.f.forEach(function (id) { per[id] = { ok: 0, n: 0, ids: [] }; });
    run.q.forEach(function (q, i) { var c = per[q[0]]; if (!c || i >= run.r.length) return; c.n++; c.ok += run.r[i]; c.ids.push(q[1]); });
    res = { id: run.id, mode: run.m, fams: [], win: false, n: 0, ok: 0 };
    run.f.forEach(function (id) {
      var c = per[id], r = P.fam[id] || (P.fam[id] = { w: 0, ri: 0, s: [], seen: [] });
      var was = r.m ? "ok" : (r.st || "new"), win = false, nd;
      if (!c.n) return;
      r.seen = r.seen.filter(function (x) { return c.ids.indexOf(x) < 0; }).concat(c.ids).slice(-SEEN_MAX);
      if (run.m === "diag") {
        if (!r.st && !r.m && !r.s.length) {
          r.d = [c.ok, c.n, now];
          r.st = c.ok >= c.n ? "confirm" : c.ok >= c.n - 1 ? "consol" : "work";
        }
      } else {
        win = 100 * c.ok >= S.pct * c.n;
        r.s.push({ id: run.id, ok: c.ok, n: c.n, k: run.m === "train" ? "t" : run.m === "rev" ? "r" : "e", win: win ? 1 : 0 });
        r.s = r.s.slice(-HIST_MAX);
        nd = need(S);
        if (run.m === "train") {
          if (!win) r.st = "work";
          else if (S.series < 2) master(r, S, now, nd);
          else {
            if (r.ag) delete r.ag; else r.w = Math.min((r.w || 0) + 1, nd - 1);
            r.st = r.w >= nd - 1 ? "confirm" : "consol";
          }
        } else if (run.m === "eval") {
          if (!win) { if ((r.w || 0) >= nd - 1) r.ag = 1; r.st = "work"; }   // ratée : retour à l’astuce ; la dernière série se regagne
          else if ((r.w || 0) + 1 >= nd) master(r, S, now, nd);
          else { r.w = (r.w || 0) + 1; r.st = "confirm"; }                  // entrée directe après un diagnostic sans faute : une série de faite
        } else if (r.m) {              // révision d’une famille acquise
          if (win) {   // série donnée par l’enseignant avant l’échéance : une réussite de plus, la révision prévue reste à sa date
            if (!(run.fx && r.due && now < r.due)) { r.ri = (r.ri || 0) + 1; r.due = r.ri < S.rev.length ? dueAt(now, S.rev[r.ri]) : 0; }
          }
          else { delete r.m; r.ri = 0; r.due = 0; r.st = "work"; r.w = S.series >= 2 ? Math.max(nd - 1, 0) : 0; if (S.series >= 2) r.ag = 1; }
        }
      }
      res.n += c.n; res.ok += c.ok;
      res.fams.push({ id: id, name: BY[id].name, ok: c.ok, n: c.n, win: win, was: was, st: r.m ? "ok" : r.st, due: r.due || 0 });
    });
    if (run.m !== "diag" && res.fams.length) { res.win = res.fams[0].win; P.last = run.f[0]; P.sd = (P.sd || 0) + 1; }
    else if (run.m === "diag") { delete P.sd; delete P.last; }   // après un diagnostic, la famille d’avant peut revenir
    P.tries = (P.tries || 0) + 1;
    delete P.run;
    return res;
  }

  /* ---------- Suivi (enseignant, tableau Simple) ---------- */
  function rows(P, S, now) {
    P = P || progressClean(null);
    return S.order.map(function (id) {
      var o = status(P, S, id, now), f = BY[id], info = bankInfo(S, id);
      o.name = f.name; o.lvl = f.lvl; o.off = !!S.off[id]; o.dead = info.dead;
      return o;
    });
  }
  function summary(P, S, now) {
    var o = { total: 0, ok: 0, due: 0, work: 0, tested: 0 };
    rows(P, S, now).forEach(function (r) {
      if (r.off || r.dead) return;
      o.total++;
      if (r.st === "ok") { o.ok++; if (r.late) o.due++; }
      if (r.st === "work") o.work++;
      if (r.st !== "new") o.tested++;
    });
    return o;
  }
  function dateText(ts) {
    var d = new Date(ts);
    return (d.getDate() < 10 ? "0" : "") + d.getDate() + "/" + (d.getMonth() < 9 ? "0" : "") + (d.getMonth() + 1);
  }
  // Petit texte « prochaine échéance » d’une ligne de suivi.
  function dueText(o, now) {
    if (o.st !== "ok") return "";
    if (o.done) return "Révisions terminées";
    if (o.late) return "Révision à faire";
    return "Révision le " + dateText(o.due);
  }

  var api = {
    V: 1, DIAG: DIAG, DIAG_FAMS: DIAG_FAMS, MIN_BANK: MIN_BANK, ADD_MAX: ADD_MAX, DEF: DEF, LIM: LIM, LABELS: LABELS, MODE_NAMES: MODE_NAMES, IDS: IDS,
    TITLE: "Je distingue les homophones", EMOJI: "📝",
    fam: function (id) { return BY[id] || null; }, fams: function () { return FAMS; },
    norm: norm, check: check, parts: parts, filled: filled, formLabel: formLabel, spell: spell, sayForm: sayForm, sayRule: sayRule, sayGap: sayGap, plain: plain,
    clean: clean, out: out, levelClean: levelClean, levelOf: levelOf, scope: scope, active: active,
    bank: bank, bankInfo: bankInfo, playable: playable, newId: newId,
    progressClean: progressClean, started: started, need: need, status: status, pick: pick, build: build, question: question,
    runOk: runOk, answer: answer, finish: finish, rows: rows, summary: summary, dueText: dueText, dateText: dateText, dueAt: dueAt
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.ZooHomo = api;
})(typeof window !== "undefined" ? window : null);
