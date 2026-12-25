/* « Je révise » (25/12/2026, demandé par Gabriel) : rebrassage adaptatif des lettres et des sons déjà travaillés en GS.
   Règles pures, sans écran ni serveur : chargé par zoo-connecte.html (élève, gs-lecture.js), enseignants.html (fiche, pedagogie.js) et les essais
   (tools/test_gs_revise_moteur.js). ES5 (anciens iPad). L’activité garde son identité : « lettres » dans gs-carte.js, « lec.revision » au Catalogue.

   1) CIBLE = une notion réellement travaillée par CET élève, jamais une notion à venir :
        « cap:A », « script:A », « curs:A »       le nom de la lettre dans une écriture (la voix dit la lettre, l’élève la touche)
        « capscript:A », « scriptcurs:A »         la même lettre d’une écriture à l’autre
        « son:on »                                 un son de « J’entends un son dans un mot » (l’image où l’on entend le son)
      Travaillée = au moins une réponse observée (journal des séries du parcours, réponses de « J’entends »), ou palier validé qui contient la
      lettre, ou capitale reconnue au défi des lettres (elle a été dispensée de ses séries : la réviser est le seul moyen de la revoir).
      L’ordre alphabétique n’est pas une cible (une question porte sur une suite, pas sur une notion).

   2) MÉMOIRE par cible, sans migration : progress.gs.rev = { at, t: { cible: [okP, koP, jourP, h, okR, koR, jourR] }, runs: [...] }
        okP, koP, jourP : réponses observées dans le PARCOURS (lettres : journal des séries ; sons : cumul de « J’entends ») et jour de la dernière
        okR, koR, jourR : réponses observées en RÉVISION, rangées à part (une révision ne valide jamais un palier ni un son)
        h : les 6 dernières réponses dans l’ordre (« 1 » juste, « 0 » faux), parcours et révisions mêlés
        at : date de la dernière série du journal déjà comptée (rien n’est compté deux fois) ; jour = 0 : date inconnue (jamais inventée)
        runs : les 12 dernières révisions { ts, q, g, f, ok } (f = nombre de questions sur des cibles fragiles)
      Le journal du Zoo ne garde que 60 séries : cette mémoire est nourrie à chaque série, et reprend au premier passage ce que le journal a encore.

   3) FRAGILE (faits observés seulement) : la dernière réponse est fausse, OU les erreurs pèsent au moins 25 % des 6 dernières réponses
      (la plus récente compte 1, puis 0,8 · 0,6 · 0,45 · 0,3 · 0,2 : une erreur s’efface après deux ou trois réussites de suite, selon ce qui la précède), OU, sans ordre connu
      (sons avant toute révision), au moins 3 réponses dont 30 % d’erreurs. MAÎTRISÉE = pas fragile, au moins 3 réponses, les 3 dernières justes
      (sans ordre connu : 15 % d’erreurs au plus). Le reste = travaillée, pas assez de réponses pour conclure (jamais « en difficulté »).

   4) SÉRIE de q questions (8 par défaut) : environ 70 % de cibles fragiles (les plus fragiles d’abord, les plus anciennes à égalité) et 30 % de
      cibles non fragiles (les plus anciennement rencontrées d’abord, celles revues hier ou aujourd’hui en dernier). Pas assez de fragiles : complété
      par des non fragiles, et inversement. Cibles toutes distinctes tant qu’il y en a assez ; sinon chaque cible revient au plus deux fois et la
      série est raccourcie (2 × nombre de cibles). Moins de 3 cibles : rien à réviser, l’activité est sautée. Diversité : une lettre déjà prise dans
      une écriture, ou une compétence déjà très présente, passe après les autres. La série commence par une cible non fragile quand il y en a une.

   5) QUESTIONS : celles des activités existantes, sans nouveau contenu : ZooGSData.buildSeries (confusions visuelles, lettres du même groupe,
      nombre de choix du palier le plus haut validé) et ZooExo.phonoBuild (images pièges sans le son ni un son proche). */
(function (root) {
  "use strict";
  var NAME = "Je révise", ICON = "🔄", Q_DEF = 8, Q_MIN = 4, Q_MAX = 12, SHARE = 0.7, H_MAX = 6, MIN_T = 3, RUNS = 12, PASS = 75;
  var W = [1, 0.8, 0.6, 0.45, 0.3, 0.2], DAY = 86400000;
  var COMPS = ["cap", "capscript", "script", "scriptcurs", "curs"];
  var WHAT = { cap: "en capitale", script: "en script", curs: "en cursive", capscript: "capitale ↔ script", scriptcurs: "script ↔ cursive" };
  function isObj(v) { return !!v && typeof v === "object" && !Array.isArray(v); }
  function int(v, a, b) { v = Math.floor(Number(v)); return isFinite(v) && v >= a ? Math.min(b, v) : a; }
  function dayOf(ts) { return ts > 0 ? Math.floor(ts / DAY) : 0; }
  function keyOK(k) { return typeof k === "string" && (/^(cap|capscript|script|scriptcurs|curs):[A-Z]$/.test(k) || /^son:[a-z0-9]{1,8}$/.test(k)); }
  function qClean(v) { v = Math.round(Number(v)); return v >= Q_MIN && v <= Q_MAX ? v : Q_DEF; }
  /* bonnes réponses demandées pour dire « Bravo » (75 % par défaut) : ne sert qu’au message et à la récompense, jamais à bloquer */
  function needOf(q, good) { good = Math.floor(Number(good)); return good >= 1 && good <= q ? good : Math.ceil(q * PASS / 100); }
  function clean(raw) {
    var out = { at: 0, t: {}, runs: [] }, n = 0;
    if (!isObj(raw)) return out;
    out.at = Number(raw.at) > 0 ? Number(raw.at) : 0;
    if (isObj(raw.t)) Object.keys(raw.t).forEach(function (k) {
      var v = raw.t[k];
      if (!keyOK(k) || !Array.isArray(v) || n >= 400) return;
      n++;
      out.t[k] = [int(v[0], 0, 9999), int(v[1], 0, 9999), int(v[2], 0, 99999), String(v[3] || "").replace(/[^01]/g, "").slice(-H_MAX), int(v[4], 0, 9999), int(v[5], 0, 9999), int(v[6], 0, 99999)];
    });
    if (Array.isArray(raw.runs)) raw.runs.slice(-RUNS).forEach(function (r) {
      if (isObj(r) && Number(r.ts) > 0) out.runs.push({ ts: Number(r.ts), q: int(r.q, 0, 40), g: int(r.g, 0, 40), f: int(r.f, 0, 40), ok: r.ok ? 1 : 0 });
    });
    return out;
  }
  function slot(rev, key) { return rev.t[key] || (rev.t[key] = [0, 0, 0, "", 0, 0, 0]); }
  /* une réponse observée : src « p » = parcours, « r » = révision */
  function note(rev, key, good, day, src) {
    if (!keyOK(key)) return;
    var s = slot(rev, key), o = src === "r" ? 4 : 0;
    s[o + (good ? 0 : 1)]++; if (day > 0) s[o + 2] = Math.max(s[o + 2], day);
    s[3] = (s[3] + (good ? "1" : "0")).slice(-H_MAX);
  }
  /* Reprend ce qui n’a pas encore été compté : les séries du journal plus récentes que rev.at (réponses « A » juste, « A>B » faux) et, pour les
     sons, le cumul de « J’entends » (snd = { son: [justes, fausses] }) : s’il a bougé depuis le dernier passage, la rencontre est datée d’aujourd’hui ;
     au tout premier passage sa date reste inconnue. Renvoie vrai si la mémoire a changé. */
  function absorb(rev, series, snd, now) {
    var changed = false, top = rev.at, first = !rev.at && !Object.keys(rev.t).length;
    (Array.isArray(series) ? series : []).forEach(function (x) {
      if (!x || !(x.ts > rev.at) || COMPS.indexOf(x.c) < 0 || typeof x.a !== "string") return;
      x.a.split(" ").forEach(function (a) { var L = a.charAt(0); if (/^[A-Z]$/.test(L) && (a.length === 1 || a.charAt(1) === ">")) { note(rev, x.c + ":" + L, a.length === 1, dayOf(x.ts), "p"); changed = true; } });
      if (x.ts > top) top = x.ts;
    });
    if (top > rev.at) { rev.at = top; changed = true; }
    if (isObj(snd)) Object.keys(snd).forEach(function (id) {
      var p = snd[id] && snd[id].p, k = "son:" + id;
      if (!Array.isArray(p) || !keyOK(k)) return;
      var ok = int(p[0], 0, 9999), ko = int(p[1], 0, 9999), s = rev.t[k];
      if (!(ok + ko) || (s && s[0] === ok && s[1] === ko)) return;
      s = slot(rev, k); s[0] = ok; s[1] = ko; if (!first) s[2] = dayOf(now);
      changed = true;
    });
    if (first && changed && !rev.at) rev.at = 1;   /* premier passage fait (même sans série datée) : les rencontres suivantes des sons seront datées */
    return changed;
  }
  /* mémoire à jour SANS rien écrire (fiche enseignant, calcul des unités) */
  function stateOf(gs, snd, now) { var rev = clean(gs && gs.rev); absorb(rev, gs && gs.series, snd, now); return rev; }
  function errRecent(h) { var s = 0, w = 0, n = h.length, i; for (i = 0; i < n && i < W.length; i++) { w += W[i]; if (h.charAt(n - 1 - i) === "0") s += W[i]; } return w ? s / w : 0; }
  function grade(t) {
    var n = t.ok + t.ko, h = t.h;
    t.err = h.length >= 2 ? errRecent(h) : n ? t.ko / n : 0;
    t.fragile = !!n && (h.slice(-1) === "0" || (h.length >= 2 ? t.err >= 0.25 : n >= 3 && t.ko / n >= 0.3));
    t.mastered = !t.fragile && n >= 3 && (h.length >= 3 ? h.slice(-3) === "111" : t.ko / n <= 0.15);
    t.cls = t.fragile ? "frag" : t.mastered ? "ok" : "few";
    return t;
  }
  function mk(key, s) {
    s = s || [0, 0, 0, "", 0, 0, 0];
    return { key: key, ok: s[0] + s[4], ko: s[1] + s[5], h: s[3], last: Math.max(s[2], s[6]), rlast: s[6], rok: s[4], rko: s[5] };
  }
  /* Cibles travaillées par l’élève. I = { rev (mémoire à jour), items (parcours des lettres de l’élève : [{ comp, step }]), st (état des lettres :
     st[comp].val), diag (réponses du défi des lettres), sounds ([{ id, label }] : sons qui ont l’exercice, dans l’ordre), phono ({ done, passes }) } */
  function targets(I) {
    var rev = I.rev || clean(null), out = [], seen = {}, st = I.st || {}, diag = isObj(I.diag) ? I.diag : {}, by = {};
    (I.items || []).forEach(function (it) {
      var c = it.comp, stp = it.step;
      if (COMPS.indexOf(c) < 0 || !stp || !Array.isArray(stp.targets)) return;
      var val = !!(st[c] && st[c].val && st[c].val[stp.key]);
      stp.targets.forEach(function (L) {
        var k = c + ":" + L, b = by[k] || (by[k] = { val: false, n: 0, lo: 99, pool: [] });
        if (val) { b.val = true; b.n = Math.max(b.n, stp.n || 2); }
        b.lo = Math.min(b.lo, stp.n || 2);
        (stp.pool || stp.targets).forEach(function (x) { if (b.pool.indexOf(x) < 0) b.pool.push(x); });
      });
    });
    /* capitale reconnue au défi : dispensée de ses séries, donc absente du parcours ; la question reprend le plus petit nombre de choix réglé */
    Object.keys(diag).forEach(function (L) {
      var k = "cap:" + L;
      if (!/^[A-Z]$/.test(L) || !(diag[L] >= 1)) return;
      var b = by[k] || (by[k] = { val: false, n: 0, lo: I.capN || 2, pool: [] });
      b.val = true; b.diag = true; if (!b.n) b.n = b.lo === 99 ? 2 : b.lo;
    });
    Object.keys(by).forEach(function (k) {
      var b = by[k], s = rev.t[k], p = k.split(":"), seenIt = !!(s && (s[0] + s[1] + s[4] + s[5]));
      if (!b.val && !seenIt) return;   /* ni validée ni rencontrée : ce n’est pas une révision */
      var t = mk(k, s);
      t.kind = p[0] === "capscript" || p[0] === "scriptcurs" ? "assoc" : "nom"; t.comp = p[0]; t.L = p[1]; t.unit = p[1];
      t.n = b.n || (b.lo === 99 ? 2 : b.lo); t.pool = b.pool; t.val = b.val; t.label = p[1] + " " + WHAT[p[0]];
      if (b.diag && !(t.ok + t.ko)) { t.ok = 1; t.h = "1"; t.diag = true; }   /* seule observation : la bonne réponse du défi (date non gardée par le défi) */
      seen[k] = 1; out.push(grade(t));
    });
    /* pour les distracteurs : les lettres réellement travaillées dans la même écriture complètent le groupe d’origine */
    var worked = {}; out.forEach(function (t) { (worked[t.comp] = worked[t.comp] || []).push(t.L); });
    out.forEach(function (t) { worked[t.comp].forEach(function (x) { if (t.pool.indexOf(x) < 0) t.pool.push(x); }); });
    var ph = isObj(I.phono) ? I.phono : {}, pd = ph.done || {}, pp = ph.passes || {};
    (I.sounds || []).forEach(function (s0) {
      var k = "son:" + (s0 && s0.id), s = rev.t[k];
      if (!s0 || !keyOK(k) || seen[k]) return;
      if (!(s && (s[0] + s[1] + s[4] + s[5])) && !pd[s0.id] && !(pp[s0.id] >= 1)) return;
      var t = mk(k, s);
      t.kind = "son"; t.comp = "son"; t.son = s0.id; t.unit = "~" + s0.id; t.val = !!pd[s0.id] || pp[s0.id] >= 1; t.label = "son « " + (s0.label || s0.id) + " »";
      seen[k] = 1; out.push(grade(t));
    });
    return out;
  }
  function shuffle(a, rnd) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
  /* Choix des cibles d’une série. opt = { q, rnd, day, focus: lettres d’un groupe (révision programmée d’une étape : ses lettres seulement, si elles
     suffisent) }. Renvoie { list: cibles dans l’ordre des questions, frag, acq, q, short } ; liste vide = rien à réviser. */
  function pick(all, opt) {
    opt = opt || {};
    var rnd = opt.rnd || Math.random, day = opt.day || 0, q = qClean(opt.q), T = all.slice(), res = { list: [], frag: 0, acq: 0, q: q, short: false };
    if (Array.isArray(opt.focus) && opt.focus.length) { var F0 = T.filter(function (t) { return t.L && opt.focus.indexOf(t.L) >= 0; }); if (F0.length >= MIN_T) T = F0; }
    if (T.length < MIN_T) return res;
    function age(t) { return t.last > 0 && day > 0 ? Math.max(0, day - t.last) : -1; }
    T.forEach(function (t) {
      var a = age(t);
      if (t.fragile) t.pr = t.err + (t.h.slice(-1) === "0" ? 0.5 : 0) + (a < 0 ? 0.1 : Math.min(a, 30) / 150) + rnd() * 0.02;
      /* non fragile : la plus ancienne rencontre d’abord (date inconnue = ancienne) ; revue en révision hier ou aujourd’hui = en dernier */
      else t.pr = 0;
    });
    /* rang d’ancienneté des non fragiles (date inconnue = la plus ancienne), avec un peu de hasard entre voisines pour varier les séries */
    var olds = T.filter(function (t) { return !t.fragile; }).map(function (t) { var a = age(t); return { t: t, a: a < 0 ? 1e6 : a, r: rnd() }; }).sort(function (x, y) { return y.a - x.a || x.r - y.r; });
    olds.forEach(function (o, i) { o.t.pr = 1 - (i + rnd() * 1.5) / olds.length - (o.t.rlast > 0 && day > 0 && day - o.t.rlast <= 1 ? 1 : 0); });
    var F = T.filter(function (t) { return t.fragile; }), A = T.filter(function (t) { return !t.fragile; }), chosen = [], nc = {}, nu = {};
    function take(pool, k) {
      var got = 0;
      while (got < k) {
        var best = null, bs = -1e9;
        pool.forEach(function (t) {
          if (chosen.indexOf(t) >= 0) return;
          var s = t.pr - 0.06 * (nc[t.comp] || 0) - 0.2 * (nu[t.unit] || 0);
          if (s > bs) { bs = s; best = t; }
        });
        if (!best) break;
        chosen.push(best); nc[best.comp] = (nc[best.comp] || 0) + 1; nu[best.unit] = (nu[best.unit] || 0) + 1; got++;
      }
      return got;
    }
    var wantF = Math.min(F.length, Math.round(q * SHARE)), wantA = Math.min(A.length, q - wantF);
    res.frag = take(F, wantF); res.acq = take(A, wantA);
    if (chosen.length < q) res.frag += take(F, q - chosen.length);
    if (chosen.length < q) res.acq += take(A, q - chosen.length);
    var list = chosen.slice();
    if (list.length < q) {   /* trop peu de cibles : chacune au plus deux fois, les fragiles d’abord, série raccourcie */
      res.short = true;
      chosen.filter(function (t) { return t.fragile; }).concat(chosen.filter(function (t) { return !t.fragile; })).forEach(function (t) { if (list.length < q) { list.push(t); if (t.fragile) res.frag++; else res.acq++; } });
    }
    /* ordre : une cible non fragile d’abord (mise en confiance), jamais deux fois de suite la même lettre ou le même son si c’est possible */
    var bestL = null, bestC = 1e9, k, i;
    for (k = 0; k < 40 && bestC > 0; k++) {
      var cand = shuffle(list.slice(), rnd), c = 0;
      var j0 = -1; for (i = 0; i < cand.length; i++) if (!cand[i].fragile) { j0 = i; break; }
      if (j0 > 0) cand.unshift(cand.splice(j0, 1)[0]);
      for (i = 1; i < cand.length; i++) { if (cand[i].unit === cand[i - 1].unit) c += cand[i] === cand[i - 1] ? 5 : 1; }
      if (c < bestC) { bestC = c; bestL = cand; }
    }
    res.list = bestL || list;
    return res;
  }
  /* Questions jouables. D = ZooGSData, cfg = ZooGSData.config(...), X = ZooExo. Une cible dont l’exercice n’existe pas (son sans image) est retirée. */
  function build(list, D, cfg, X, rnd) {
    rnd = rnd || Math.random;
    var qs = [], places = [];
    (list || []).forEach(function (t) {
      if (t.kind === "son") {
        var it = X && X.phonoBuild ? X.phonoBuild(t.son, 1)[0] : null;
        if (it) qs.push({ key: t.key, son: t.son, item: it, fragile: !!t.fragile });
        return;
      }
      if (!D || !D.COMP[t.comp]) return;
      var n = Math.max(2, Math.min(8, t.n || 2)), q = D.buildSeries({ targets: [t.L], pool: t.pool && t.pool.length ? t.pool : [t.L], n: n, q: 1 }, cfg, t.comp, false, rnd).qs[0];
      if (!q) return;
      /* la bonne réponse ne tombe pas trois fois de suite à la même place (règle des séries de lettres) */
      var pos = q.opts.indexOf(q.t), L = places.length;
      if (L >= 2 && places[L - 1] === pos && places[L - 2] === pos && q.opts.length > 1) { var np = (pos + 1 + Math.floor(rnd() * (q.opts.length - 1))) % q.opts.length; q.opts.splice(pos, 1); q.opts.splice(np, 0, q.t); pos = np; }
      places.push(pos);
      q.key = t.key; q.comp = t.comp; q.fragile = !!t.fragile;
      qs.push(q);
    });
    return qs;
  }
  /* fin d’une révision : chaque réponse est rangée sur sa cible (côté « révision »), la série dans rev.runs ; res = [vrai | faux] par question */
  function record(rev, qs, res, now, need) {
    var g = 0, f = 0, d = dayOf(now);
    (qs || []).forEach(function (q, i) { var good = !!res[i]; if (good) g++; if (q.fragile) f++; note(rev, q.key, good, d, "r"); });
    var ok = g >= needOf(qs.length, need);
    rev.runs.push({ ts: now, q: qs.length, g: g, f: f, ok: ok ? 1 : 0 }); rev.runs = rev.runs.slice(-RUNS);
    return { good: g, ok: ok };
  }
  /* ce que l’enseignant lit : faits observés seulement */
  function summary(all) {
    var o = { worked: all.length, mastered: 0, few: 0, frag: [], letters: 0, sounds: 0 };
    all.forEach(function (t) { if (t.kind === "son") o.sounds++; else o.letters++; if (t.fragile) o.frag.push(t); else if (t.mastered) o.mastered++; else o.few++; });
    o.frag.sort(function (a, b) { return b.err - a.err || b.ko - a.ko; });
    return o;
  }
  /* une ligne pour une cible fragile : « b en script · 2 erreurs sur 5 réponses » */
  function fact(t) { var n = t.ok + t.ko; return t.label + " · " + t.ko + (t.ko > 1 ? " erreurs" : " erreur") + " sur " + n + (n > 1 ? " réponses" : " réponse"); }
  /* Aperçu enseignant : un élève de démonstration FICTIF (les deux premiers groupes de lettres en capitale et en script, deux sons), avec quelques
     erreurs inventées pour montrer le mélange ; rien ne vient d’un vrai élève, rien n’est enregistré. */
  function demo(D, cfg, sounds) {
    var all = [], gs = D.groupsFor(cfg, "").slice(0, 2), pool = [];
    gs.forEach(function (g) { g.letters.forEach(function (L) { if (pool.indexOf(L) < 0) pool.push(L); }); });
    ["cap", "script"].forEach(function (c, ci) {
      if (!cfg[c] || cfg[c].on === false) return;
      pool.forEach(function (L, i) {
        var bad = (i + ci) % 4 === 0, t = mk(c + ":" + L, [bad ? 2 : 4, bad ? 2 : 0, 0, bad ? "1010" : "1111", 0, 0, 0]);
        t.kind = "nom"; t.comp = c; t.L = L; t.unit = L; t.n = Math.max.apply(null, cfg[c].props.slice(0, 2)); t.pool = pool.slice(); t.val = true; t.label = L + " " + WHAT[c];
        all.push(grade(t));
      });
    });
    (sounds || []).slice(0, 2).forEach(function (s0, i) {
      var t = mk("son:" + s0.id, [i ? 5 : 7, i ? 3 : 1, 0, "", 0, 0, 0]);
      t.kind = "son"; t.comp = "son"; t.son = s0.id; t.unit = "~" + s0.id; t.val = true; t.label = "son « " + (s0.label || s0.id) + " »";
      if (keyOK(t.key)) all.push(grade(t));
    });
    return all;
  }
  var api = { NAME: NAME, ICON: ICON, Q_DEF: Q_DEF, Q_MIN: Q_MIN, Q_MAX: Q_MAX, SHARE: SHARE, MIN_T: MIN_T, PASS: PASS, COMPS: COMPS, WHAT: WHAT,
    clean: clean, note: note, absorb: absorb, stateOf: stateOf, targets: targets, pick: pick, build: build, record: record, summary: summary, fact: fact,
    demo: demo, qClean: qClean, needOf: needOf, errRecent: errRecent, grade: grade, dayOf: dayOf };
  root.ZooGSRevise = api;
  if (typeof module !== "undefined" && module.exports) module.exports = { ZooGSRevise: api };
})(typeof window !== "undefined" ? window : this);
