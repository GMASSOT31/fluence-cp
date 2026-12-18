/* Parcours GS « à la carte » (15/12/2026, demandé par Gabriel) : règles communes au Zoo élève (gs-lecture.js), à la fiche élève
   (pedagogie.js › « Son parcours ») et aux essais (tools/test_gs_carte.js). ES5 (anciens iPad), aucun accès à la page ni au serveur.

   1) Insertions dans la boucle d’une étape GS (étape = groupe de lettres). Réglage de l’enseignant, par élève, sans migration :
      settings.paths.gs.inserts = { students: { idÉlève: [ { id, act, at, after, rep, mode } ] } }
        act   : « debut » | « fin » | « infer » | « ductus »
        at    : étape où l’insertion a été posée (« prenom », « g1 »…, « fin »)
        after : activité des lettres qui précède (« cap », « script »…) ; « » = au départ de la boucle
        rep   : 0 = cette étape seulement ; 1 = au même endroit à chaque étape (à partir de « at ») ; 2 = une étape sur deux
        mode  : Ductus seulement : « etape » = les lettres de l’étape ; « complet » = le parcours complet des lettres, à son rythme
   2) La place dans la boucle (où, à quelle fréquence) est séparée de la progression propre de l’activité :
      chaque passage joue UN palier de l’activité, là où en est l’élève (paliers réels : niveaux de ZooExo.XACTS, séries de ZooInfer, lettres de ZooDuctus).
      Passage fait = clé « gs:étape:id » dans progress.xact[act].loop / progress.infer.loop / progress.ductus.loop (clés déjà gardées par ces moteurs).
   3) Une activité terminée ou indisponible est sautée (jamais d’attente) ; un point d’insertion déjà dépassé n’est pas rattrapé.
   4) GS terminé : les activités autonomes non terminées restent « à poursuivre », à tour de rôle (progress.gs.suite = la dernière jouée). */
(function (root) {
  "use strict";
  var ACTS = ["debut", "fin", "infer", "ductus"], MAX = 8, DU_PER = 3;
  var INFO = {
    debut: { icon: "🚀", name: "J’entends le début", unit: "palier", units: "paliers" },
    fin: { icon: "🏁", name: "J’entends la fin", unit: "palier", units: "paliers" },
    infer: { icon: "🧠", name: "J’infère", unit: "série", units: "séries" },
    ductus: { icon: "✍️", name: "Je trace la lettre", unit: "lettre", units: "lettres" }
  };
  function isObj(v) { return !!v && typeof v === "object" && !Array.isArray(v); }
  function gidOK(g) { return g === "prenom" || g === "fin" || /^g[1-9][0-9]?$/.test(g || ""); }
  function insClean(x) {
    if (!isObj(x) || ACTS.indexOf(x.act) < 0 || !/^[a-z0-9]{2,5}$/.test(x.id || "") || !gidOK(x.at)) return null;
    var o = { id: x.id, act: x.act, at: x.at, after: typeof x.after === "string" && /^[a-z]{1,12}$/.test(x.after) ? x.after : "", rep: x.rep === 1 || x.rep === 2 ? x.rep : 0 };
    if (x.act === "ductus") o.mode = x.mode === "complet" ? "complet" : "etape";
    return o;
  }
  function listClean(a) {
    var out = [], seen = {};
    (Array.isArray(a) ? a : []).forEach(function (x) { var o = insClean(x); if (o && !seen[o.id] && out.length < MAX) { seen[o.id] = 1; out.push(o); } });
    return out;
  }
  function clean(raw) {
    var out = { students: {} }, src = isObj(raw) && isObj(raw.students) ? raw.students : {};
    Object.keys(src).slice(0, 400).forEach(function (id) { var l = listClean(src[id]); if (l.length) out.students[id] = l; });
    return out;
  }
  function listFor(inserts, sid) { return listClean(isObj(inserts) && isObj(inserts.students) ? inserts.students[sid] : null); }
  function newId(list) {
    var id, n = 0;
    do { id = "x" + Math.floor(Math.random() * 46656).toString(36); n++; } while (n < 50 && (list || []).some(function (x) { return x.id === id; }));
    return id;
  }
  /* autonome = l’activité a sa propre progression, qui peut continuer après GS (Ductus « lettres de l’étape » suit l’étape : pas autonome) */
  function auto(ins) { return ins.act !== "ductus" || ins.mode === "complet"; }
  function keyOf(ins, gid) { return "gs:" + gid + ":" + ins.id; }
  /* Paliers réellement définis d’une activité et où en est l’élève. P = { xact, infer, ductus } (progression), cfg = { xact } (niveaux éteints),
     E = { exo: ZooExo, infer: ZooInfer, ductus: ZooDuctus } ; ready = faux si le moteur ou son contenu manque (activité indisponible). */
  function paliers(act, P, cfg, E) {
    var out = { act: act, list: [], done: 0, total: 0, next: -1, ready: false }, i;
    P = P || {}; E = E || {};
    if (act === "debut" || act === "fin") {
      var X = E.exo;
      if (!X || !X.XACTS || !X.XACTS[act]) return out;
      var off = ((cfg && cfg.xact && cfg.xact[act]) || {}).off || [], lv = ((P.xact && P.xact[act]) || {}).lv || {};
      X.XACTS[act].levels.forEach(function (L, n) { if (off.indexOf(L.k) < 0) out.list.push({ k: L.k, name: L.name, done: !!lv[L.k], lvl: n }); });
    } else if (act === "infer") {
      var I = E.infer;
      if (!I || !I.ITEMS || !I.ITEMS.length) return out;
      /* carte commune (ZooInfer.card, progressions.js) : done d’une série = terminée (écoutée) ; won = réussie. Le compteur affiché compte les réussies. */
      var res = (P.infer && P.infer.res) || {}, per = I.PER || 3, heard = I.ITEMS.filter(function (x) { return res[x.id] != null; }).length;
      var total = Math.ceil(I.ITEMS.length / per), done = heard >= I.ITEMS.length ? total : Math.floor(heard / per), cd = I.card ? I.card(P.infer) : null;
      for (i = 0; i < total; i++) out.list.push({ k: "s" + (i + 1), name: "Série " + (i + 1) + " (" + per + " histoires ou phrases à écouter)", done: i < done, won: cd ? !!cd.list[i].won : i < done });
      out.won = cd ? cd.done : done;
    } else if (act === "ductus") {
      var U = E.ductus;
      if (!U || !U.letters) return out;
      var dn = (P.ductus && P.ductus.done) || {};
      U.letters().forEach(function (ch) { out.list.push({ k: ch, name: "Lettre " + ch, done: !!dn[ch] }); });
    } else return out;
    out.total = out.list.length; out.ready = out.total > 0;
    for (i = 0; i < out.list.length; i++) { if (out.list[i].done) out.done++; else if (out.next < 0) out.next = i; }
    out.seen = out.done;   /* unités terminées (position) ; done = unités validées (J’infère : séries réussies) */
    if (out.won != null) out.done = out.won;
    return out;
  }
  /* Étapes (groupes de lettres) du parcours de l’élève, d’après ses paliers de lettres (ZooGSData.path déjà filtré par son plan). */
  function groupsOf(items) {
    var out = [], by = {};
    (items || []).forEach(function (it) {
      var id = it.step.groupId, g = by[id];
      if (!g) { g = by[id] = { id: id, n: it.step.group, comps: [], items: [], letters: [] }; out.push(g); }
      if (g.comps.indexOf(it.comp) < 0) g.comps.push(it.comp);
      g.items.push(it);
      (it.step.targets || []).forEach(function (L) { if (g.letters.indexOf(L) < 0) g.letters.push(L); });
    });
    return out;
  }
  function applies(ins, ids, gid) {
    var i0 = ids.indexOf(ins.at), i = ids.indexOf(gid);
    if (i < 0) return false;
    if (!ins.rep) return ins.at === gid;
    if (i0 < 0) i0 = 0;   /* l’étape de départ n’existe plus (groupes modifiés) : la répétition part de la première étape */
    return i >= i0 && (ins.rep === 1 || (i - i0) % 2 === 0);
  }
  /* Boucle d’une étape : les activités des lettres dans l’ordre, avec les insertions à leur place (ancre absente de cette étape = à la fin). */
  function loopOf(group, list, ids) {
    var mine = (list || []).filter(function (x) { return applies(x, ids, group.id); }), out = [];
    function put(anchor) { mine.forEach(function (x) { if ((x.after || "") === anchor) out.push({ t: "ins", ins: x }); }); }
    put("");
    group.comps.forEach(function (c) { out.push({ t: "comp", comp: c }); put(c); });
    mine.forEach(function (x) { if (x.after && group.comps.indexOf(x.after) < 0) out.push({ t: "ins", ins: x }); });
    return out;
  }
  /* État d’une insertion à une étape : « done » (passage fait), « skip » (rien à jouer : why), « todo » (pal = palier à jouer, letters pour Ductus). */
  function insState(ins, gid, letters, P, cfg, E) {
    var key = keyOf(ins, gid), out = { st: "todo", key: key };
    P = P || {};
    if (ins.act === "ductus" && ins.mode !== "complet") {
      var U = E && E.ductus, dn = (P.ductus && P.ductus.done) || {};
      if (!U || !U.has) { out.st = "skip"; out.why = "activité indisponible pour le moment"; return out; }
      var all = (letters || []).map(function (L) { return String(L).toLowerCase(); }).filter(function (ch) { return U.has(ch); }), left = all.filter(function (ch) { return !dn[ch]; });
      if (!all.length) { out.st = "skip"; out.why = "aucune lettre à tracer à cette étape"; return out; }
      if (!left.length) { out.st = "done"; return out; }
      out.letters = left.slice(0, DU_PER); out.more = left.length - out.letters.length;
      return out;
    }
    var loop = ins.act === "infer" ? (P.infer && P.infer.loop) : ins.act === "ductus" ? (P.ductus && P.ductus.loop) : ((P.xact && P.xact[ins.act]) || {}).loop;
    if (loop && loop[key]) { out.st = "done"; return out; }
    var pal = paliers(ins.act, P, cfg, E);
    if (!pal.ready) { out.st = "skip"; out.why = "activité indisponible pour le moment"; return out; }
    if (pal.next < 0) { out.st = "skip"; out.why = "activité terminée (" + pal.seen + " sur " + pal.total + ")"; return out; }
    out.pal = pal;
    if (ins.act === "ductus") out.letters = [pal.list[pal.next].k];
    return out;
  }
  /* Chemin réel de l’élève : seq = paliers des lettres et insertions dans l’ordre ; cur = ce qu’il fera maintenant (-1 = tout est fait).
     Une insertion placée avant un palier déjà validé est « dépassée » : pas de retour en arrière. */
  function route(items, st, list, P, cfg, E) {
    var groups = groupsOf(items), ids = groups.map(function (g) { return g.id; }), seq = [], i, later = false, cur = -1;
    groups.forEach(function (g) {
      g.loop = loopOf(g, list, ids);
      g.loop.forEach(function (n) {
        if (n.t === "comp") g.items.forEach(function (it) { if (it.comp === n.comp) seq.push({ t: "item", gid: g.id, item: it, done: !!(st && st[it.comp] && st[it.comp].val && st[it.comp].val[it.step.key]) }); });
        else { n.s = insState(n.ins, g.id, g.letters, P, cfg, E); seq.push({ t: "ins", gid: g.id, ins: n.ins, s: n.s, node: n }); }
      });
    });
    for (i = seq.length - 1; i >= 0; i--) { if (seq[i].t === "item") later = later || seq[i].done; else { seq[i].passed = later; seq[i].node.passed = later; } }
    for (i = 0; i < seq.length && cur < 0; i++) if (seq[i].t === "item" ? !seq[i].done : (seq[i].s.st === "todo" && !seq[i].passed)) cur = i;
    groups.forEach(function (g) {
      g.total = g.items.length; g.done = 0;
      g.items.forEach(function (it) { if (st && st[it.comp] && st[it.comp].val && st[it.comp].val[it.step.key]) g.done++; });
    });
    return { groups: groups, seq: seq, cur: cur, gid: cur >= 0 ? seq[cur].gid : null };
  }
  /* GS terminé : activités autonomes de l’élève encore à poursuivre, à tour de rôle (celle qui suit la dernière jouée passe en premier). */
  function suite(list, P, cfg, E, last) {
    var order = [], out = [];
    (list || []).forEach(function (x) { if (auto(x) && order.indexOf(x.act) < 0) order.push(x.act); });
    var k = order.indexOf(last);
    if (k >= 0) order = order.slice(k + 1).concat(order.slice(0, k + 1));
    order.forEach(function (act) {
      var pal = paliers(act, P, cfg, E);
      if (pal.ready && pal.next >= 0) out.push({ act: act, pal: pal, letters: act === "ductus" ? [pal.list[pal.next].k] : null });
    });
    return out;
  }
  function nth(n) { return n === 1 ? "1er" : n + "e"; }
  function pl(n, a, b) { return n + " " + (n > 1 ? b : a); }
  /* « Ce que cet élève verra ensuite » : les n prochaines choses, calculées avec les mêmes règles que le Zoo de l’élève.
     env = { D: ZooGSData, gcfg: réglages GS, st: état des lettres, P, cfg, E, list, last, first: texte d’une étape préalable (défi, comptine) } */
  function ahead(R, n, env) {
    var out = [], D = env.D, count = 0, seenComp = {}, k = {}, i, x;
    if (env.first) out.push({ icon: "🔤", title: env.first, pre: true });
    for (i = 0; i < R.seq.length; i++) {   /* palier en cours de chaque activité des lettres = son premier palier non validé */
      x = R.seq[i];
      if (x.t === "item" && !x.done && !seenComp[x.item.comp]) seenComp[x.item.comp] = x.item.step.key;
    }
    for (i = Math.max(R.cur, 0); R.cur >= 0 && i < R.seq.length && count < n; i++) {
      x = R.seq[i];
      if (x.t === "item") {
        if (x.done) continue;
        var c = x.item.comp, K = D.COMP[c], cf = env.gcfg[c], s = (env.st && env.st[c]) || {}, curOf = seenComp[c] === x.item.step.key, need = Math.max(1, cf.series - (curOf ? (s.ok || 0) : 0));
        out.push({ icon: "🔤", title: K.nom, gid: x.gid, comp: c, detail: x.item.step.targets.join(" ") + " · " + (K.act === "ordre" ? x.item.step.n + " lettres à ranger" : x.item.step.n + " choix"),
          rule: "Validé après " + pl(need, "série réussie", "séries réussies d’affilée") + " (" + cf.seuil + " % de bonnes réponses, sans aide)" + (need < cf.series ? " : " + pl(cf.series - need, "série déjà réussie", "séries déjà réussies") : ""),
          branches: [curOf && s.aid ? "Aide activée : une série aidée réussie fait revenir au niveau normal, sans valider" : "Série ratée : il rejoue cette activité ; deux séries ratées de suite activent l’aide"] });
        count++;
      } else {
        if (x.s.st === "done" || x.passed) continue;
        var I = INFO[x.ins.act], line = { icon: I.icon, title: I.name, gid: x.gid, ins: x.ins.id, act: x.ins.act };
        if (x.s.st === "skip") { line.skip = true; line.detail = "sautée : " + x.s.why; out.push(line); continue; }
        if (x.ins.act === "ductus" && x.ins.mode !== "complet") {
          line.detail = (x.s.letters.length > 1 ? "lettres " : "lettre ") + x.s.letters.join(", ") + " en écriture attachée" + (x.s.more ? " (puis " + pl(x.s.more, "autre lettre", "autres lettres") + " de l’étape)" : "");
          line.branches = ["Pas d’échec : après trois essais ratés, le modèle est remontré"];
        } else {
          var pal = x.s.pal, a = x.ins.act, ahead0 = k[a] || 0, fixed = a === "infer" || a === "ductus", num = pal.next + 1 + (fixed ? ahead0 : 0);
          k[a] = ahead0 + 1;
          if (fixed && pal.next + ahead0 >= pal.total) { line.skip = true; line.detail = "sautée : activité terminée avant ce passage"; out.push(line); continue; }
          if (fixed) line.detail = I.unit + " " + num + " sur " + pal.total + (a === "ductus" ? " : lettre " + pal.list[pal.next + ahead0].k : "");
          else line.detail = "palier " + num + " sur " + pal.total + " : " + pal.list[pal.next].name + (ahead0 ? " (ou le palier suivant si celui-ci est réussi avant)" : "");
          if (a === "infer") line.branches = ["Pas d’échec : chaque histoire écoutée compte, puis le parcours GS continue"];
          else if (a === "ductus") line.branches = ["Pas d’échec : après trois essais ratés, le modèle est remontré"];
          else {
            var rule = env.E && env.E.exo && env.E.exo.xaRule ? env.E.exo.xaRule(a, pal.list[pal.next].lvl, env.cfg && env.cfg.xact) : null;
            if (rule) line.rule = pl(rule.n, "question", "questions") + ", " + pl(rule.err, "erreur permise", "erreurs permises");
            line.branches = ["Série réussie : palier " + num + " gagné", "Série pas réussie : le palier " + num + " reviendra au prochain passage", "Dans les deux cas, le parcours GS continue : il n’attend jamais cette activité"];
          }
        }
        out.push(line); count++;
      }
    }
    if (count < n) {
      var S = suite(env.list, env.P, env.cfg, env.E, env.last);
      out.push({ icon: "🎉", title: "Parcours GS terminé", end: true, detail: S.length ? "puis « À poursuivre », à tour de rôle : " + S.map(function (o) { return INFO[o.act].icon + " " + INFO[o.act].name + " (" + INFO[o.act].unit + " " + (o.pal.next + 1) + " sur " + o.pal.total + ")"; }).join(", ") + ". Le parcours GS n’est pas rouvert." : "entraînement libre avec les lettres" });
    }
    return out;
  }
  var api = { ACTS: ACTS, INFO: INFO, MAX: MAX, DU_PER: DU_PER, insClean: insClean, listClean: listClean, clean: clean, listFor: listFor, newId: newId, auto: auto, keyOf: keyOf,
    paliers: paliers, groupsOf: groupsOf, applies: applies, loopOf: loopOf, insState: insState, route: route, suite: suite, ahead: ahead, nth: nth };
  root.ZooGSCarte = api;
})(typeof window === "undefined" ? module.exports : window);
