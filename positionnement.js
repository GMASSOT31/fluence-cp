/* Positionnement autonome en décodage (CP, 18/12/2026) : règles communes, sans écran. window.ZooPosit (ES5 : lu aussi par le Zoo de l’élève, iPad iOS 12).
   L’élève répond SEUL, en lecture silencieuse : l’appli ne lit jamais ce qui est écrit, n’écoute rien (aucun micro) et ne mesure aucun temps.
   Ce n’est ni un test de vitesse, ni de fluence, ni d’écriture. Le diagnostic accompagné (diagnostic-lecture.js) reste à part et inchangé.
   Tout est calculé ici à partir des réponses : aucune intelligence artificielle, aucun appel à un serveur.
   Questions : positionnement-banque.js (fabriquée par tools/positionnement_banque.js).

   Vocabulaire : « ordre » = identifiants des sons actifs de la progression de l’enseignant, dans l’ordre.
   Une réponse = { id: question, r: 1 juste | 0 faux | -1 « je ne sais pas » }.
   Attribution (réglages de l’enseignant) : settings.posit[élève] = { asg: { ts, son, pos }, decs: { ts de la passation: décision } }.
   Passation (progression de l’élève) : progress.posit = { runs: [{ ts, st, ans, done, end }] } (les trois dernières).
   Le positionnement PROPOSE une étape : rien n’est changé tant que l’enseignant n’a pas décidé. */
(function (root) {
  "use strict";
  var BANK = root.ZooPositBank || (typeof require === "function" ? require("./positionnement-banque.js") : []);
  var MAX_ITEMS = 24;   /* plafond : une vingtaine de questions, 4 à 6 minutes à titre indicatif (aucun chronomètre, aucun arrêt au temps) */
  var MIN_STEP = 2;     /* une étape n’est vérifiable qu’avec au moins deux questions, dont une « fine » */
  var CONFIRM = 3;      /* autour de la frontière, chaque étape est confirmée par une troisième question quand la banque en a une */
  var ACT = { id: "posit", ico: "📍", name: "Diagnostic de positionnement", badge: "Évaluation" };
  var EX = [   /* exemples d’interface : jamais notés, jamais enregistrés */
    { id: "ex-1", f: "sy", w: "a", pic: ["✈️", "avion"], traps: [["🌙", "lune"], ["🐟", "poisson"], ["🚲", "vélo"]] },
    { id: "ex-2", f: "im", w: "papa", pic: ["👨", "papa"], traps: ["pipo", "tapa", "papo"] }
  ];

  function byId(id) { for (var i = 0; i < BANK.length; i++) if (BANK[i].id === id) return BANK[i]; return null; }
  function seedOf(t) { t = String(t); var h = 7; for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) % 1000003; return h; }
  function mix(list, seed) {
    var out = list.slice(), h = seed || 1;
    for (var i = out.length - 1; i > 0; i--) { h = (h * 1103 + 12345) % 1000003; var j = h % (i + 1), x = out[i]; out[i] = out[j]; out[j] = x; }
    return out;
  }
  function ansClean(list) {
    var out = [], seen = {};
    (Array.isArray(list) ? list : []).forEach(function (a) {
      if (!a || typeof a.id !== "string" || seen[a.id] || !byId(a.id)) return;
      seen[a.id] = true; out.push({ id: a.id, r: Number(a.r) === 1 ? 1 : Number(a.r) === -1 ? -1 : 0 });
    });
    return out.slice(0, 40);
  }
  /* question « fine » : elle ne se réussit pas en regardant seulement la première lettre (syllabe → image, image → mot parmi des écritures voisines,
     mot → image quand au moins deux images commencent comme le mot). Un mot facile à reconnaître ne suffit pas à valider une étape. */
  function fine(it) { return it.f !== "mi" || !it.e; }
  /* étape d’une question dans l’ordre de l’enseignant : le plus tardif des sons qu’elle demande ; null si l’un d’eux n’est pas dans la progression */
  function stageOf(it, order) {
    var m = -1;
    for (var i = 0; i < it.req.length; i++) { var k = order.indexOf(it.req[i]); if (k < 0) return null; if (k > m) m = k; }
    return m < 0 ? null : order[m];
  }
  /* Étapes vérifiables, dans l’ordre de l’enseignant : [{ son, at, items }]. seed (l’heure de l’attribution) : une nouvelle attribution
     commence par d’autres questions quand il y en a. Dans une étape, les formats alternent et une question fine vient en premier. */
  function steps(order, seed) {
    var by = {}, out = [], sd = Number(seed) || 0;
    BANK.forEach(function (it) { var s = stageOf(it, order); if (s) (by[s] = by[s] || []).push(it); });
    order.forEach(function (son, at) {
      var list = by[son];
      if (!list || list.length < MIN_STEP || !list.some(fine)) return;
      var q = { sy: [], im: [], mi: [], ez: [] };
      mix(list, seedOf(son + ":" + sd)).forEach(function (it) { q[fine(it) ? it.f : "ez"].push(it); });
      var turn = (sd % 2 ? ["im", "sy", "mi"] : ["sy", "im", "mi"]), items = [], left = true;
      while (left) { left = false; turn.forEach(function (f) { if (q[f].length) { items.push(q[f].shift()); left = true; } }); }
      out.push({ son: son, at: at, items: items.concat(q.ez) });
    });
    return out;
  }
  /* Verdict d’une étape (n questions, ok justes, okFine justes parmi les fines, more = il reste des questions) :
     pass = réussi (au moins 2 justes, 3 sur 4 au moins, dont une question fine) · just = fragile (au moins 2 justes, plus de la moitié)
     fail = non réussi · null = en cours. Avec 4 choix, deux réponses au hasard ne sont justes ensemble qu’une fois sur seize. */
  function verdict(n, ok, okFine, more) {
    if (n < 2) return null;
    if (n === 2 && ok === 1 && more) return null;
    if (ok >= 2 && ok * 4 >= n * 3 && okFine >= 1) return "pass";
    if (ok >= 2 && ok * 2 > n) return "just";
    return "fail";
  }
  /* État d’une passation. lo = la plus haute étape réussie (ou fragile) SOUS la première étape ratée ; hi = la première étape ratée.
     Une réussite au-dessus d’une étape ratée (odd) est signalée : elle ne valide ni elle-même ni les étapes intermédiaires. */
  function trace(S, answers) {
    var A = ansClean(answers), at = {}, seq = [], per = {}, words = {};
    S.forEach(function (st, i) { st.items.forEach(function (it) { at[it.id] = i; }); });
    A.forEach(function (a) {
      var i = at[a.id], it = byId(a.id);
      if (i === undefined) return;   /* question devenue inutilisable (ordre des sons changé entre-temps) : ignorée */
      if (!per[i]) { per[i] = { i: i, son: S[i].son, n: 0, ok: 0, okFine: 0, idk: 0, list: [] }; seq.push(per[i]); }
      per[i].n++; if (a.r === 1) { per[i].ok++; if (fine(it)) per[i].okFine++; } if (a.r === -1) per[i].idk++;
      per[i].list.push({ id: a.id, r: a.r }); words[it.pic[1]] = true;
    });
    var lo = -1, hi = -1, open = null, count = 0;
    seq.forEach(function (p) {
      p.left = S[p.i].items.filter(function (it) { return !p.list.some(function (x) { return x.id === it.id; }); });
      p.v = verdict(p.n, p.ok, p.okFine, p.left.length > 0);
      count += p.n;
      if (!p.v) open = p;
    });
    seq.forEach(function (p) { if (p.v === "fail" && (hi < 0 || p.i < hi)) hi = p.i; });
    seq.forEach(function (p) { if ((p.v === "pass" || p.v === "just") && (hi < 0 || p.i < hi) && p.i > lo) lo = p.i; });
    var odd = seq.filter(function (p) { return (p.v === "pass" || p.v === "just") && hi >= 0 && p.i > hi; }).map(function (p) { return p.son; });
    return { seq: seq, per: per, lo: lo, hi: hi, open: open, count: count, odd: odd, words: words };
  }
  function startAt(S, order, son) {
    var k = son ? order.indexOf(son) : -1, out = 0;
    if (k < 0) return 0;
    S.forEach(function (st, i) { if (st.at <= k) out = i; });
    return out;
  }
  function framedOf(S, T) { var top = S.length - 1; return (T.lo >= 0 && T.hi >= 0 && T.hi - T.lo <= 1) || T.hi === 0 || (T.lo === top && top >= 0); }
  /* une question de l’étape p : de préférence une image que l’élève n’a pas encore vue dans cette passation */
  function pickItem(p, T, S) {
    var left = p ? p.left : S.items;
    for (var i = 0; i < left.length; i++) if (!T.words[left[i].pic[1]]) return left[i];
    return left[0];
  }
  /* Question suivante, ou null quand le positionnement est fini.
     1) recherche : réussi → on avance de quelques étapes, raté → on recule ; dès qu’une réussite et un échec encadrent la zone, on coupe en deux ;
     2) confirmation : les deux étapes de la frontière reçoivent une troisième question. Si elle change un verdict, la recherche reprend ;
     3) le palier juste sous la frontière est observé lui aussi.
     Aucun arrêt au temps : on s’arrête quand la frontière est confirmée, ou au plafond de questions. */
  function next(order, answers, opt) {
    opt = opt || {};
    var S = steps(order, opt.seed), T = trace(S, answers);
    if (!S.length) return null;
    if (T.open && T.count < MAX_ITEMS + 1) return { step: T.open.i, son: T.open.son, item: pickItem(T.open, T), n: T.count, phase: "search" };
    if (T.count >= MAX_ITEMS) return null;
    var top = S.length - 1, jump = Math.max(1, Math.ceil(S.length / 4)), to = -1;
    if (!T.seq.length) to = startAt(S, order, opt.start);
    else if (!framedOf(S, T)) {
      if (T.hi < 0) to = Math.min(top, T.lo + jump);
      else if (T.lo < 0) to = Math.max(0, T.hi - jump);
      else to = Math.floor((T.lo + T.hi) / 2);
      /* étape déjà sondée (verdict fragile au milieu, par exemple) : la plus proche étape pas encore vue dans l’intervalle */
      var a = T.lo < 0 ? 0 : T.lo + 1, b = T.hi < 0 ? top : T.hi - 1, best = -1;
      for (var k = a; k <= b; k++) if (!T.per[k] && (best < 0 || Math.abs(k - to) < Math.abs(best - to))) best = k;
      to = best;
    }
    if (to >= 0) return { step: to, son: S[to].son, item: pickItem(null, T, S[to]), n: T.count, phase: "search" };
    var edge = [T.lo, T.hi];
    for (var e = 0; e < edge.length; e++) {
      var p = edge[e] >= 0 ? T.per[edge[e]] : null;
      /* une étape réussie qui rate sa confirmation (2 sur 3) reçoit une quatrième question : 2 sur 4 n’est plus une réussite */
      if (p && p.left.length && (p.n < CONFIRM || (e === 0 && p.n === CONFIRM && p.ok < p.n))) return { step: p.i, son: p.son, item: pickItem(p, T), n: T.count, phase: "confirm" };
    }
    /* 3) palier juste sous la frontière : une réussite atteinte par un saut ne suffit pas, l’étape d’en dessous doit aussi avoir été observée.
          Si elle est ratée, la réussite du dessus devient une « réussite isolée » et la recherche reprend plus bas. */
    if (T.lo >= 1 && !T.per[T.lo - 1] && !T.per[T.lo - 2 < 0 ? T.lo - 1 : T.lo - 2]) return { step: T.lo - 1, son: S[T.lo - 1].son, item: pickItem(null, T, S[T.lo - 1]), n: T.count, phase: "below" };
    return null;
  }
  /* Rapport pour l’enseignant.
     ctx = { seed, cur: son en cours de l’élève (ou null), engaged: a déjà travaillé dans la progression }
     → { enough, rec (son proposé ou null), move, zone: [sons] (fourchette), doubts: [codes], steps: [{ son, v, items }], status: { son: verdict },
         counts: { sy, mi, im: [justes, posées], idk }, frag: [sons fragiles sous la proposition], n, bank: [sons vérifiables] }
     Une étape absente de « status » n’a PAS été observée : ni réussie, ni ratée. */
  function result(order, answers, ctx) {
    ctx = ctx || {};
    var S = steps(order, ctx.seed), T = trace(S, answers);
    var out = { enough: false, rec: null, move: null, zone: [], doubts: [], steps: [], status: {}, counts: { sy: [0, 0], mi: [0, 0], im: [0, 0], idk: 0 }, frag: [], odd: T.odd, n: T.count, bank: S.map(function (s) { return s.son; }) };
    T.seq.forEach(function (p) {
      out.steps.push({ son: p.son, v: p.v, items: p.list.map(function (x) { var it = byId(x.id), c = out.counts[it.f]; c[1]++; if (x.r === 1) c[0]++; if (x.r === -1) out.counts.idk++; return { id: x.id, w: it.w, f: it.f, pic: it.pic[0], r: x.r }; }) });
      if (p.v) out.status[p.son] = p.v;
    });
    out.steps.sort(function (a, b) { return order.indexOf(a.son) - order.indexOf(b.son); });
    var done = T.seq.filter(function (p) { return !!p.v; }), top = S.length - 1, framed = framedOf(S, T);
    if (!S.length) { out.doubts.push("nobank"); return out; }
    if (out.counts.idk * 2 >= T.count && T.count >= 3) out.doubts.push("idk");
    /* que des « Je ne sais pas » et aucune étape réussie : on ne sait pas s’il ne lit pas ou s’il n’a pas essayé */
    if (out.doubts.indexOf("idk") >= 0 && T.lo < 0) { out.doubts.push("few"); return out; }
    /* données insuffisantes : aucune étape terminée, ou une seule sans que la zone soit encadrée */
    if (!done.length || (!framed && done.length < 2)) { out.doubts.push("few"); return out; }
    out.enough = true;
    if (!framed) out.doubts.push(T.count >= MAX_ITEMS ? "cap" : "open");
    if (T.odd.length) out.doubts.push("odd");
    var rec, loSon = T.lo >= 0 ? S[T.lo].son : null, hiSon = T.hi >= 0 ? S[T.hi].son : null;
    if (T.lo < 0) rec = order[0];
    else if (T.per[T.lo].v === "just") { rec = loSon; out.doubts.push("just"); }
    else { rec = order[S[T.lo].at + 1] || loSon; if (!order[S[T.lo].at + 1]) out.doubts.push("end"); }
    if (T.lo === top && T.hi < 0 && order[S[top].at + 1]) out.doubts.push("beyond");
    var a = order.indexOf(rec), b = hiSon ? order.indexOf(hiSon) : a;
    out.zone = order.slice(a, Math.max(a, b) + 1);
    if (out.zone.length > 3) out.doubts.push("wide");
    /* étapes réussies de justesse sous la proposition : à consolider (suggestion ciblée, jamais appliquée seule) */
    T.seq.forEach(function (p) { if (p.v === "just" && order.indexOf(p.son) < a) out.frag.push(p.son); });
    /* élève déjà engagé : jamais de recul sur un simple doute */
    var cur = ctx.engaged && ctx.cur ? order.indexOf(ctx.cur) : -1;
    out.move = cur < 0 ? "start" : a > cur ? "ahead" : a === cur ? "same" : "back";
    if (out.move === "back") {
      var fails = done.filter(function (p) { return p.v === "fail" && S[p.i].at <= cur; }).length;
      if (fails < 2) { out.move = "keep"; out.found = rec; rec = ctx.cur; out.doubts.push("behind"); }
    }
    out.rec = rec;
    return out;
  }
  /* Les quatre choix d’une question, dans l’ordre d’affichage. n = rang de la question dans la passation.
     La place de la bonne réponse est équilibrée : sur quatre questions de suite, elle occupe une fois chaque place, dans un ordre
     qui change à chaque bloc et à chaque attribution. Les pièges sont mélangés à part : aucune régularité de place à apprendre. */
  function layout(it, n, seed) {
    n = Math.max(0, Number(n) || 0);
    var block = Math.floor(n / 4), at = mix([0, 1, 2, 3], seedOf(String(seed || 0) + ":b" + block))[n % 4];
    var traps = mix(it.traps, seedOf(it.id + ":" + (seed || 0))).map(function (t) { return it.f === "im" ? { t: t, ok: false } : { pic: t[0], w: t[1], ok: false }; });
    var good = it.f === "im" ? { t: it.w, ok: true } : { pic: it.pic[0], w: it.pic[1], ok: true };
    traps.splice(at, 0, good);
    return traps;
  }
  /* ----- réglages de l’enseignant : settings.posit ----- */
  function sonOk(s) { return typeof s === "string" && s.length > 0 && s.length < 20; }
  function oneClean(x) {
    if (!x || typeof x !== "object") return null;
    var out = {}, a = x.asg, d = x.decs;
    if (a && typeof a === "object" && Number(a.ts) > 0 && sonOk(a.son)) out.asg = { ts: Number(a.ts), son: a.son, pos: Math.max(0, Math.min(20, Math.floor(Number(a.pos) || 0))) };
    if (d && typeof d === "object" && !Array.isArray(d)) {
      var keep = {};
      Object.keys(d).sort(function (p, q) { return Number(q) - Number(p); }).slice(0, 3).forEach(function (ts) {
        var v = d[ts];
        if (!(Number(ts) > 0) || !v || typeof v !== "object" || ["ok", "other", "ignore"].indexOf(v.t) < 0) return;
        var o = { t: v.t, at: Number(v.at) > 0 ? Number(v.at) : 0 };
        if (sonOk(v.son)) o.son = v.son;
        if (["start", "exo", "none"].indexOf(v.how) >= 0) o.how = v.how;
        keep[ts] = o;
      });
      if (Object.keys(keep).length) out.decs = keep;
    }
    return out.asg || out.decs ? out : null;
  }
  function cfgClean(x) {
    var out = {};
    if (!x || typeof x !== "object" || Array.isArray(x)) return out;
    Object.keys(x).slice(0, 300).forEach(function (sid) { var o = oneClean(x[sid]); if (o) out[sid] = o; });
    return out;
  }
  /* ----- progression de l’élève : progress.posit ----- */
  function progClean(x) {
    var out = { runs: [] };
    if (!x || typeof x !== "object" || !Array.isArray(x.runs)) return out;
    x.runs.forEach(function (r) {
      if (!r || !(Number(r.ts) > 0) || out.runs.some(function (o) { return o.ts === Number(r.ts); })) return;
      var o = { ts: Number(r.ts), ans: ansClean(r.ans), done: r.done === true };
      if (sonOk(r.st)) o.st = r.st;
      if (Number(r.end) > 0) o.end = Number(r.end);
      out.runs.push(o);
    });
    out.runs.sort(function (a, b) { return a.ts - b.ts; });
    out.runs = out.runs.slice(-3);
    return out;
  }
  function runOf(prog, ts) { var R = prog && Array.isArray(prog.runs) ? prog.runs : []; for (var i = 0; i < R.length; i++) if (R[i].ts === ts) return R[i]; return null; }
  /* attribution encore à faire par l’élève (une passation par attribution : faite une fois, elle ne revient pas) */
  function pending(asg, prog) { if (!asg) return false; var r = runOf(prog, asg.ts); return !(r && r.done); }
  /* dernière passation terminée de l’élève */
  function lastDone(prog) { var R = prog && Array.isArray(prog.runs) ? prog.runs : [], out = null; R.forEach(function (r) { if (r.done && (!out || r.ts > out.ts)) out = r; }); return out; }
  /* à examiner par l’enseignant : dernière passation terminée, sans décision */
  function toReview(one, prog) { var r = lastDone(progClean(prog)); if (!r) return null; return one && one.decs && one.decs[String(r.ts)] ? null : r; }

  var api = { ACT: ACT, EX: EX, MAX_ITEMS: MAX_ITEMS, BANK: BANK, byId: byId, fine: fine, stageOf: stageOf, steps: steps, verdict: verdict, next: next, result: result, layout: layout,
    ansClean: ansClean, cfgClean: cfgClean, progClean: progClean, runOf: runOf, pending: pending, lastDone: lastDone, toReview: toReview };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ZooPosit = api;
})(typeof window !== "undefined" ? window : this);
