/* Diagnostic de lecture (18/12/2026) : règles communes, sans écran. window.ZooDiag (ES5 : lu aussi par le Zoo de l’élève, iPad iOS 12).
   Un diagnostic par compétence ; première compétence : le décodage (COMPS.decod).
   Tout est calculé ici à partir des réponses : aucune intelligence artificielle, aucun appel à un serveur.
   Cadrage : docs/diagnostic-lecture/cadrage.md ; questions : diagnostic-banque.js (banque pilote, fabriquée, jamais réécrite).

   Vocabulaire : « ordre » = identifiants des sons actifs de la progression de l’enseignant, dans l’ordre (sons retirés exclus).
   Une réponse = { id: question, r: 1 juste | 0 faux | -1 « je ne sais pas » }.
   Le diagnostic RECOMMANDE une étape : rien n’est changé tant que l’enseignant n’a pas confirmé (settings.start, voir startClean). */
(function (root) {
  "use strict";
  var BANK = root.ZooDiagBank || (typeof require === "function" ? require("./diagnostic-banque.js") : []);
  var COMPS = { decod: { label: "Décodage", ico: "🔤", text: "Lire des syllabes et des mots : 3 à 5 minutes, avec un adulte." } };
  var MAX_ITEMS = 16;   /* 3 à 5 minutes : une quinzaine de questions */
  var MIN_STEP = 2;     /* une étape n’est vérifiable qu’avec au moins deux questions */
  var READ = { s: 1, p: 1, m: 1 };

  function byId(id) { for (var i = 0; i < BANK.length; i++) if (BANK[i].id === id) return BANK[i]; return null; }
  function ansClean(list) {
    var out = [], seen = {};
    (Array.isArray(list) ? list : []).forEach(function (a) {
      if (!a || typeof a.id !== "string" || seen[a.id] || !byId(a.id)) return;
      seen[a.id] = true; out.push({ id: a.id, r: Number(a.r) === 1 ? 1 : Number(a.r) === -1 ? -1 : 0 });
    });
    return out.slice(0, 40);
  }
  /* Une question sert à vérifier son étape seulement si toutes les étapes qu’elle demande sont actives
     et si son étape est la plus tardive d’entre elles dans l’ordre de l’enseignant (règle de la banque). */
  function usable(it, order) {
    var c = order.indexOf(it.c);
    if (c < 0) return false;
    return it.req.every(function (s) { var k = order.indexOf(s); return k >= 0 && k <= c; });
  }
  /* Étapes vérifiables, dans l’ordre de l’enseignant : [{ son, at (rang dans l’ordre), items }]. Les dictées n’en font pas partie.
     round = numéro du diagnostic de cet élève : un diagnostic refait commence par d’autres mots quand il y en a. */
  function steps(order, round) {
    var by = {}, out = [];
    BANK.forEach(function (it) { if (it.t !== "d" && usable(it, order)) (by[it.c] = by[it.c] || []).push(it); });
    order.forEach(function (son, at) {
      var list = by[son];
      if (!list || list.length < MIN_STEP) return;
      out.push({ son: son, at: at, items: pickOrder(list, Number(round) || 0) });
    });
    return out;
  }
  /* ordre des questions d’une étape : un mot à lire (pseudo-mot d’abord : décodage sans l’aide du sens), puis le mot → image, puis les autres */
  function pickOrder(list, round) {
    var rank = { p: 0, m: 1, s: 2 }, read = list.filter(function (it) { return READ[it.t]; }), img = list.filter(function (it) { return it.t === "i"; });
    read.sort(function (a, b) { return rank[a.t] - rank[b.t]; });
    if (read.length > 1) { var k = round % read.length; read = read.slice(k).concat(read.slice(0, k)); }
    var out = read.slice(0, 1).concat(img.slice(0, 1), read.slice(1), img.slice(1));
    return out;
  }
  /* Verdict d’une étape : deux questions ; une troisième seulement si l’élève en a réussi une sur deux.
     pass = nettement réussi (tout juste) · just = réussi de justesse (2 sur 3) · fail = raté · null = en cours */
  function verdict(n, ok, more) {
    if (n >= 2 && ok === n) return "pass";
    if (n === 2 && ok === 0) return "fail";
    if (n === 2 && ok === 1) return more ? null : "just";
    if (n >= 3) return ok >= 2 ? "just" : "fail";
    return null;
  }
  /* état d’une passation : étapes sondées (dans l’ordre où elles l’ont été), bornes, étape en cours */
  function trace(S, answers) {
    var A = ansClean(answers), at = {}, seq = [];
    S.forEach(function (st, i) { st.items.forEach(function (it) { at[it.id] = i; }); });
    var per = {};
    A.forEach(function (a) {
      var i = at[a.id];
      if (i === undefined) return;   /* question devenue inutilisable (ordre des sons changé entre-temps) : ignorée */
      if (!per[i]) { per[i] = { i: i, son: S[i].son, n: 0, ok: 0, list: [] }; seq.push(per[i]); }
      per[i].n++; if (a.r === 1) per[i].ok++; per[i].list.push({ id: a.id, r: a.r });
    });
    var lo = -1, hi = -1, open = null, count = 0;
    seq.forEach(function (p) {
      var left = S[p.i].items.filter(function (it) { return !p.list.some(function (x) { return x.id === it.id; }); });
      p.v = verdict(p.n, p.ok, left.length > 0);
      p.left = left; count += p.n;
      if (!p.v) open = p;
    });
    seq.forEach(function (p) { if (p.v === "fail" && (hi < 0 || p.i < hi)) hi = p.i; });
    seq.forEach(function (p) { if ((p.v === "pass" || p.v === "just") && (hi < 0 || p.i < hi) && p.i > lo) lo = p.i; });
    var odd = seq.some(function (p) { return (p.v === "pass" || p.v === "just") && hi >= 0 && p.i > hi; });
    return { seq: seq, per: per, lo: lo, hi: hi, open: open, count: count, odd: odd };
  }
  /* étape de départ : celle de l’élève (ou la dernière étape vérifiable avant elle) ; sans repère, le début */
  function startAt(S, order, son) {
    var k = son ? order.indexOf(son) : -1, out = 0;
    if (k < 0) return 0;
    S.forEach(function (st, i) { if (st.at <= k) out = i; });
    return out;
  }
  /* Question suivante, ou null quand le diagnostic est fini.
     Recherche par étapes : réussi → on avance de quelques étapes, raté → on recule ; dès qu’une réussite et un échec
     encadrent la zone, on coupe l’intervalle en deux (le pas se réduit) jusqu’à deux étapes voisines. */
  function next(order, answers, opt) {
    opt = opt || {};
    var S = steps(order, opt.round), T = trace(S, answers);
    if (!S.length) return null;
    if (T.open && T.count < MAX_ITEMS + 1) return { step: T.open.i, son: T.open.son, item: T.open.left[0], n: T.count };
    if (T.count >= MAX_ITEMS) return null;
    var top = S.length - 1, jump = Math.max(1, Math.ceil(S.length / 4)), to;
    if (!T.seq.length) to = startAt(S, order, opt.start);
    else if (T.hi < 0) { if (T.lo >= top) return null; to = Math.min(top, T.lo + jump); }
    else if (T.lo < 0) { if (T.hi <= 0) return null; to = Math.max(0, T.hi - jump); }
    else { if (T.hi - T.lo <= 1) return null; to = Math.floor((T.lo + T.hi) / 2); }
    if (T.per[to]) return null;   /* sécurité : jamais deux fois la même étape */
    return { step: to, son: S[to].son, item: S[to].items[0], n: T.count };
  }
  /* Résultat pour l’enseignant.
     ctx = { cur: son en cours de l’élève (ou null), engaged: a déjà travaillé dans la progression, round, dict: réponses de la mini-dictée }
     → { enough, rec (son recommandé ou null), move: "start"|"ahead"|"same"|"back"|"keep", zone: [sons], doubts: [codes],
         steps: [{ son, v, items: [{ id, w, t, r }] }], status: { son: "pass"|"just"|"fail" }, counts: { read: [ok, n], img: [ok, n], dict: [ok, n] }, n } */
  function result(order, answers, ctx) {
    ctx = ctx || {};
    var S = steps(order, ctx.round), T = trace(S, answers), out = { enough: false, rec: null, move: null, zone: [], doubts: [], steps: [], status: {}, counts: { read: [0, 0], img: [0, 0], dict: [0, 0] }, n: T.count, bank: S.map(function (s) { return s.son; }) };
    T.seq.forEach(function (p) {
      out.steps.push({ son: p.son, v: p.v, items: p.list.map(function (x) { var it = byId(x.id); var c = out.counts[it.t === "i" ? "img" : "read"]; c[1]++; if (x.r === 1) c[0]++; return { id: x.id, w: it.w, t: it.t, r: x.r }; }) });
      if (p.v) out.status[p.son] = p.v;
    });
    ansClean(ctx.dict).forEach(function (a) { out.counts.dict[1]++; if (a.r === 1) out.counts.dict[0]++; });
    out.steps.sort(function (a, b) { return order.indexOf(a.son) - order.indexOf(b.son); });
    var done = T.seq.filter(function (p) { return !!p.v; }), top = S.length - 1;
    var framed = (T.lo >= 0 && T.hi >= 0 && T.hi - T.lo <= 1) || (T.hi === 0) || (T.lo === top && top >= 0);
    if (!S.length) { out.doubts.push("nobank"); return out; }
    /* données insuffisantes : aucune étape terminée, ou une seule sans que la zone soit encadrée */
    if (!done.length || (!framed && done.length < 2)) { out.doubts.push("few"); return out; }
    out.enough = true;
    if (!framed) out.doubts.push("open");
    if (T.odd) out.doubts.push("odd");
    var rec, loSon = T.lo >= 0 ? S[T.lo].son : null, hiSon = T.hi >= 0 ? S[T.hi].son : null;
    if (T.lo < 0) rec = order[0];
    else if (T.per[T.lo].v === "just") { rec = loSon; out.doubts.push("just"); }
    else { rec = order[S[T.lo].at + 1] || loSon; if (!order[S[T.lo].at + 1]) out.doubts.push("end"); }
    if (T.lo === top && T.hi < 0 && order[S[top].at + 1]) out.doubts.push("beyond");   /* tout réussi : la banque ne sait pas vérifier plus loin */
    var a = order.indexOf(rec), b = hiSon ? order.indexOf(hiSon) : a;
    out.zone = order.slice(a, Math.max(a, b) + 1);
    if (out.zone.length > 3) out.doubts.push("wide");   /* plusieurs étapes entre la dernière réussie et la première ratée ne sont pas évaluées */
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
  /* Mini-dictée facultative : au plus cinq mots ou syllabes de la banque, sur les étapes les plus proches de la recommandation
     (jamais après elle). Elle éclaire la recommandation sans la changer. */
  function dictation(order, rec) {
    var r = order.indexOf(rec);
    if (r < 0) r = 0;
    var list = BANK.filter(function (it) { return it.t === "d" && usable(it, order) && order.indexOf(it.c) <= r; });
    list.sort(function (a, b) { return order.indexOf(b.c) - order.indexOf(a.c); });
    list = list.slice(0, 5);
    list.sort(function (a, b) { return order.indexOf(a.c) - order.indexOf(b.c); });
    return list;
  }
  /* lettres à toucher pour une dictée : les graphèmes du mot et trois pièges, toujours dans le même ordre pour une même question */
  function seedOf(t) { var h = 7; for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) % 1000003; return h; }
  function mix(list, seed) {
    var out = list.slice(), h = seed || 1;
    for (var i = out.length - 1; i > 0; i--) { h = (h * 1103 + 12345) % 1000003; var j = h % (i + 1), x = out[i]; out[i] = out[j]; out[j] = x; }
    return out;
  }
  function dictKeys(it) {
    var pool = ["a", "i", "o", "u", "e", "l", "m", "r", "t", "p", "n", "s", "ou", "on", "an", "in", "oi", "eu"], keys = (it.g || it.w.split("")).slice(), k = seedOf(it.id), add = 0;
    while (add < 3 && pool.length) { var c = pool.splice(k % pool.length, 1)[0]; k = k * 7 + 3; if (keys.indexOf(c) < 0) { keys.push(c); add++; } }
    return mix(keys, seedOf(it.id + "k"));
  }
  /* les quatre images d’une question mot → image, bonne réponse à une place qui dépend de la question et du diagnostic */
  function choices(it, round) {
    return mix([{ pic: it.pic[0], w: it.pic[1], ok: true }].concat(it.traps.map(function (t) { return { pic: t[0], w: t[1], ok: false }; })), seedOf(it.id + ":" + (Number(round) || 0)));
  }
  /* fiche gardée dans les réglages de l’enseignant : settings.diag[élève].decod */
  function recClean(x) {
    if (!x || typeof x !== "object") return null;
    var out = { ts: Number(x.ts) > 0 ? Number(x.ts) : 0, round: Math.max(0, Math.min(99, Math.floor(Number(x.round) || 0))), ans: ansClean(x.ans), done: x.done === true };
    if (typeof x.start === "string" && x.start.length < 20) out.start = x.start;
    if (Array.isArray(x.dict) && x.dict.length) out.dict = ansClean(x.dict);
    var d = x.dec;
    if (d && typeof d === "object" && ["ok", "other", "ignore"].indexOf(d.t) >= 0) {
      out.dec = { t: d.t, ts: Number(d.ts) > 0 ? Number(d.ts) : 0 };
      if (typeof d.son === "string" && d.son.length < 20) out.dec.son = d.son;
      if (["start", "exo", "none"].indexOf(d.how) >= 0) out.dec.how = d.how;
    }
    return out.ts ? out : null;
  }
  function diagClean(x) {
    var out = {};
    if (!x || typeof x !== "object" || Array.isArray(x)) return out;
    Object.keys(x).slice(0, 300).forEach(function (sid) {
      var one = x[sid], keep = {};
      if (!one || typeof one !== "object") return;
      Object.keys(COMPS).forEach(function (c) { var r = recClean(one[c]); if (r) keep[c] = r; });
      if (Object.keys(keep).length) out[sid] = keep;
    });
    return out;
  }
  /* Étape de départ confirmée par l’enseignant : settings.start = { élève: { son, ts } }.
     Les étapes d’avant ne sont plus proposées dans « Ma mission » ; elles ne sont NI validées NI effacées (ce qui était fait reste fait). */
  function startClean(x) {
    var out = {};
    if (!x || typeof x !== "object" || Array.isArray(x)) return out;
    Object.keys(x).slice(0, 300).forEach(function (sid) {
      var s = x[sid];
      if (s && typeof s.son === "string" && s.son.length > 0 && s.son.length < 20) out[sid] = { son: s.son, ts: Number(s.ts) > 0 ? Number(s.ts) : 0 };
    });
    return out;
  }
  /* ce son est-il avant l’étape de départ de l’élève ? (étape inconnue ou retirée de la progression : aucun effet) */
  function before(order, startSon, id) {
    var a = startSon ? order.indexOf(startSon) : -1, b = order.indexOf(id);
    return a > 0 && b >= 0 && b < a;
  }
  var api = { COMPS: COMPS, MAX_ITEMS: MAX_ITEMS, BANK: BANK, byId: byId, usable: usable, steps: steps, next: next, result: result, dictation: dictation, dictKeys: dictKeys, choices: choices,
    ansClean: ansClean, recClean: recClean, diagClean: diagClean, startClean: startClean, before: before };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ZooDiag = api;
})(typeof window !== "undefined" ? window : this);
