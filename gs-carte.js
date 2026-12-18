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
   4) GS terminé : les activités autonomes non terminées restent « à poursuivre », à tour de rôle (progress.gs.suite = la dernière jouée).

   Lot du 18/12/2026 (catalogue, quantité, placement), sans migration :
   5) Catalogue : ACTS = les activités qui ont un branchement sûr dans la boucle GS ; OFF = les autres activités du Zoo, chacune avec la raison
      précise pour laquelle elle n’est pas insérable (affichée à l’enseignant : pas de menu inopérant).
      « phono » (J’entends) : une unité = un son de la progression de l’enseignant qui a l’exercice (E.sounds) ; réussite = progress.phono (la même qu’au CP).
   6) Quantité : ins.n = nombre d’exercices à chaque tour (1 à 4 ; absent = 1). Le tour est fait quand n exercices sont terminés ou qu’il ne reste rien :
      M.loop[clé] = true ; en cours : M.pass[clé] = nombre déjà terminé. M = la progression de l’activité (phono : progress.gs.carte).
   7) Placement manuel (sans diagnostic) : settings.paths.gs.place = { students: { idÉlève: { path: { at, ts }, acts: { act: { k, ts } } } } }
        path.at = étape (groupe de lettres) où « Ma mission » reprend ; acts[act].k = unité où l’activité reprend.
      Rien n’est effacé ni validé : les étapes / unités d’avant sont « sautées » (ni proposées, ni validées) ; celles d’après déjà validées sont
      « à refaire » (leur validation reste dans l’historique). La liste « à refaire » est figée par le Zoo de l’élève quand il reçoit le placement :
      progress.gs.place = { path: { ts, at, redo: { activité: [clés] } }, acts: { act: { ts, k, redo: [unités] } } } ; elle se vide au fil des réussites.
      Tant que le Zoo de l’élève ne l’a pas reçue, l’enseignant la calcule de la même façon (resolve). */
(function (root) {
  "use strict";
  var ACTS = ["debut", "fin", "phono", "infer", "ductus"], MAX = 8, DU_PER = 3, MAXN = 4;
  var INFO = {
    debut: { icon: "🚀", name: "J’entends le début", unit: "palier", units: "paliers" },
    fin: { icon: "🏁", name: "J’entends la fin", unit: "palier", units: "paliers" },
    phono: { icon: "🖼️", name: "J’entends", unit: "son", units: "sons" },
    infer: { icon: "🧠", name: "J’infère", unit: "série", units: "séries" },
    ductus: { icon: "✍️", name: "Je trace la lettre", unit: "lettre", units: "lettres" }
  };
  /* activités du Zoo sans branchement sûr dans la boucle GS : la raison est montrée telle quelle à l’enseignant */
  var OFF = [
    { id: "listen", icon: "👂", name: "J’écoute", why: "sa fin de série enchaîne sur la mission du CP (« J’écris », limite de deux sons d’avance, évolution de l’animal) : pas encore de retour sûr vers la mission GS" },
    { id: "write", icon: "✏️", name: "J’écris", why: "même raison que « J’écoute » : la dictée est liée à la mission et aux sons du CP" },
    { id: "read", icon: "📖", name: "Je lis", why: "lecture d’une minute mesurée ou enregistrée pour l’enseignant : pas de palier que l’élève de GS peut valider seul" },
    { id: "compr", icon: "🧩", name: "Je comprends", why: "des mots à lire seul, choisis parmi les sons déjà déchiffrables du CP" },
    { id: "decomp", icon: "✂️", name: "Je décompose", why: "branchement possible sur le même principe que « J’entends » (un son par exercice), pas encore fait ni essayé" },
    { id: "vocab", icon: "🗂️", name: "J’apprends des mots", why: "les imagiers passent par la file de la classe et les exercices donnés, que l’accueil GS n’affiche pas encore" },
    { id: "tuiles", icon: "🎹", name: "Tuiles des sons", why: "exercice ponctuel sur deux écritures confondues : pas de progression propre à poursuivre" },
    { id: "lettres", icon: "🔤", name: "Activités des lettres", why: "déjà dans la boucle : ce sont les étapes du parcours GS" },
    { id: "maths", icon: "➕", name: "Maths (nombres GS, tables, Je résous, Je compare, Je place, échecs)", why: "elles se jouent dans le Zoo de Calcul (autre page, autre sauvegarde) : à régler dans la carte Maths de la fiche" }
  ];
  function isObj(v) { return !!v && typeof v === "object" && !Array.isArray(v); }
  function gidOK(g) { return g === "prenom" || g === "fin" || /^g[1-9][0-9]?$/.test(g || ""); }
  function insClean(x) {
    if (!isObj(x) || ACTS.indexOf(x.act) < 0 || !/^[a-z0-9]{2,5}$/.test(x.id || "") || !gidOK(x.at)) return null;
    var o = { id: x.id, act: x.act, at: x.at, after: typeof x.after === "string" && /^[a-z]{1,12}$/.test(x.after) ? x.after : "", rep: x.rep === 1 || x.rep === 2 ? x.rep : 0 };
    if (x.act === "ductus") o.mode = x.mode === "complet" ? "complet" : "etape";
    var n = Math.floor(Number(x.n)); if (n >= 2 && n <= MAXN && !(x.act === "ductus" && o.mode === "etape")) o.n = n;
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
  /* ----- placement manuel ----- */
  function unitOK(k) { return typeof k === "string" && /^[a-zA-Z0-9àâçéèêëîïôöûùüœ_:\-]{1,12}$/.test(k); }
  function tsOK(t) { return typeof t === "number" && isFinite(t) && t > 0; }
  function placeOne(x) {
    var o = {};
    if (!isObj(x)) return null;
    if (isObj(x.path) && gidOK(x.path.at) && tsOK(x.path.ts)) o.path = { at: x.path.at, ts: x.path.ts };
    if (isObj(x.acts)) ACTS.forEach(function (a) { var v = x.acts[a]; if (isObj(v) && unitOK(v.k) && tsOK(v.ts)) { o.acts = o.acts || {}; o.acts[a] = { k: v.k, ts: v.ts }; } });
    return o.path || o.acts ? o : null;
  }
  function placeClean(raw) {
    var out = { students: {} }, src = isObj(raw) && isObj(raw.students) ? raw.students : {};
    Object.keys(src).slice(0, 400).forEach(function (id) { var o = placeOne(src[id]); if (o) out.students[id] = o; });
    return out;
  }
  function placeFor(place, sid) { return placeOne(isObj(place) && isObj(place.students) ? place.students[sid] : null); }
  /* ce que le Zoo de l’élève garde : la liste « à refaire » figée à la réception du placement */
  function keysClean(a, max) { var out = []; (Array.isArray(a) ? a : []).forEach(function (k) { if (unitOK(k) && out.indexOf(k) < 0 && out.length < max) out.push(k); }); return out; }
  function ackClean(x) {
    var o = {};
    if (!isObj(x)) return o;
    if (isObj(x.path) && gidOK(x.path.at) && tsOK(x.path.ts)) {
      var redo = {}; if (isObj(x.path.redo)) Object.keys(x.path.redo).slice(0, 12).forEach(function (c) { var l = /^[a-z]{1,12}$/.test(c) ? keysClean(x.path.redo[c], 80) : []; if (l.length) redo[c] = l; });
      o.path = { at: x.path.at, ts: x.path.ts, redo: redo };
    }
    if (isObj(x.acts)) ACTS.forEach(function (a) { var v = x.acts[a]; if (isObj(v) && unitOK(v.k) && tsOK(v.ts)) { o.acts = o.acts || {}; o.acts[a] = { k: v.k, ts: v.ts, redo: keysClean(v.redo, 200) }; } });
    return o;
  }
  /* étapes déjà validées à partir de « at » : elles seront à refaire (null = l’étape n’existe pas dans le parcours de l’élève) */
  function pathRedo(items, st, at) {
    var ids = [], out = {};
    (items || []).forEach(function (it) { if (ids.indexOf(it.step.groupId) < 0) ids.push(it.step.groupId); });
    var i0 = ids.indexOf(at); if (i0 < 0) return null;
    (items || []).forEach(function (it) {
      if (ids.indexOf(it.step.groupId) >= i0 && st && st[it.comp] && st[it.comp].val && st[it.comp].val[it.step.key]) (out[it.comp] = out[it.comp] || []).push(it.step.key);
    });
    return out;
  }
  function unitRedo(act, k, P, cfg, E) {
    var pal = paliers(act, P, cfg, E, { k: k, redo: [] }), out = [];
    if (!pal.placed) return null;
    pal.list.forEach(function (q, i) { if (i >= pal.from && q.done) out.push(q.k); });
    return out;
  }
  /* placement effectif : celui de l’enseignant (tp) avec la liste « à refaire » de l’élève (ack) si elle correspond, sinon calculée maintenant.
     Renvoie { path: { at, ts, redo } | null, acts: { act: { k, ts, redo } } } ; un placement sur une étape ou une unité qui n’existe plus est ignoré. */
  function resolve(tp, ack, items, st, P, cfg, E) {
    var out = { path: null, acts: {} };
    tp = placeOne(tp); ack = ackClean(ack);
    if (!tp) return out;
    if (tp.path) {
      var fresh = pathRedo(items, st, tp.path.at);
      if (fresh) out.path = { at: tp.path.at, ts: tp.path.ts, redo: ack.path && ack.path.ts === tp.path.ts ? ack.path.redo : fresh };
    }
    if (tp.acts) Object.keys(tp.acts).forEach(function (a) {
      var v = tp.acts[a], k = ack.acts && ack.acts[a], r = unitRedo(a, v.k, P, cfg, E);
      if (r) out.acts[a] = { k: v.k, ts: v.ts, redo: k && k.ts === v.ts ? k.redo : r };
    });
    return out;
  }
  /* ce que le Zoo de l’élève doit garder pour ce placement (figé une fois) ; changed = il faut enregistrer */
  function sync(tp, ack, items, st, P, cfg, E) {
    /* une liste gardée n’est jamais effacée ici (réglages pas reçus, placement retiré) : elle est seulement remplacée par un placement plus récent */
    var R = resolve(tp, ack, items, st, P, cfg, E), old = ackClean(ack), next = ackClean(ack);
    if (R.path) next.path = { at: R.path.at, ts: R.path.ts, redo: R.path.redo };
    Object.keys(R.acts).forEach(function (a) { next.acts = next.acts || {}; next.acts[a] = { k: R.acts[a].k, ts: R.acts[a].ts, redo: R.acts[a].redo }; });
    return { place: next, changed: JSON.stringify(next) !== JSON.stringify(old) };
  }
  /* parcours des lettres vu par la mission : étapes d’avant le placement retirées, validations « à refaire » masquées (l’état réel n’est pas touché) */
  function pathView(items, st, rp) {
    if (!rp) return { items: items, st: st, placed: false };
    var ids = [], view = {}, redo = rp.redo || {};
    (items || []).forEach(function (it) { if (ids.indexOf(it.step.groupId) < 0) ids.push(it.step.groupId); });
    var i0 = ids.indexOf(rp.at); if (i0 < 0) return { items: items, st: st, placed: false };
    Object.keys(st || {}).forEach(function (c) {
      var s = st[c], val = {}; Object.keys(s.val || {}).forEach(function (k) { if (!(redo[c] && redo[c].indexOf(k) >= 0)) val[k] = s.val[k]; });
      view[c] = { i: s.i, ok: s.ok, ko: s.ko, aid: s.aid, val: val };
    });
    return { items: items.filter(function (it) { return ids.indexOf(it.step.groupId) >= i0; }), st: view, placed: true };
  }
  /* après une série jouée sur la vue : reporte les compteurs et les nouvelles validations dans l’état réel ; une étape « à refaire » revalidée
     sort de la liste (sa première validation garde sa date). Renvoie vrai si la liste a changé. */
  function pathCommit(real, view, comp, ackPath) {
    var r = real[comp], v = view[comp], changed = false;
    if (!r || !v || r === v) return false;
    r.i = v.i; r.ok = v.ok; r.ko = v.ko; r.aid = v.aid;
    Object.keys(v.val).forEach(function (k) {
      if (r.val[k] == null) r.val[k] = v.val[k];
      var l = ackPath && ackPath.redo && ackPath.redo[comp], j = l ? l.indexOf(k) : -1;
      if (j >= 0) { l.splice(j, 1); if (!l.length) delete ackPath.redo[comp]; changed = true; }
    });
    return changed;
  }
  /* une unité « à refaire » vient d’être rejouée : elle sort de la liste */
  function unitCommit(ack, act, unit) {
    var a = ack && ack.acts && ack.acts[act], j = a && Array.isArray(a.redo) ? a.redo.indexOf(unit) : -1;
    if (j < 0) return false;
    a.redo.splice(j, 1); return true;
  }
  /* progression où est rangé le tour d’une activité (loop / pass) */
  function passM(act, P) { P = P || {}; return act === "infer" ? P.infer : act === "ductus" ? P.ductus : act === "phono" ? P.carte : (P.xact && P.xact[act]); }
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
  function paliers(act, P, cfg, E, pl) {
    var out = { act: act, list: [], done: 0, total: 0, next: -1, ready: false, from: 0, placed: false, left: 0 }, i;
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
      if (pl && I.serie) {
        /* avec un placement, les séries sont lues à leur place fixe (ZooInfer.serie) : une série est faite quand tous ses textes sont écoutés */
        var won = 0;
        for (i = 0; i < total; i++) {
          var ids = I.serie(i), hd = ids.filter(function (id) { return res[id] != null; }), w = hd.length > 0 && hd.filter(function (id) { return res[id] === 1; }).length * 2 >= hd.length;
          out.list.push({ k: "s" + (i + 1), name: "Série " + (i + 1) + " (" + per + " histoires ou phrases à écouter)", done: hd.length >= ids.length, won: hd.length >= ids.length && w });
          if (hd.length >= ids.length && w) won++;
        }
        out.won = won;
      } else {
        for (i = 0; i < total; i++) out.list.push({ k: "s" + (i + 1), name: "Série " + (i + 1) + " (" + per + " histoires ou phrases à écouter)", done: i < done, won: cd ? !!cd.list[i].won : i < done });
        out.won = cd ? cd.done : done;
      }
    } else if (act === "ductus") {
      var U = E.ductus;
      if (!U || !U.letters) return out;
      var dn = (P.ductus && P.ductus.done) || {};
      U.letters().forEach(function (ch) { out.list.push({ k: ch, name: "Lettre " + ch, done: !!dn[ch] }); });
    } else if (act === "phono") {
      /* un son = une unité ; réussite lue dans progress.phono (la même qu’au CP : rien n’est compté deux fois) */
      var snd = E.sounds || [], ph = P.phono || {}, pd = ph.done || {}, pp = ph.passes || {};
      snd.forEach(function (s0) { if (s0 && unitOK(s0.id)) out.list.push({ k: s0.id, name: "Son « " + (s0.label || s0.id) + " »", done: !!pd[s0.id] || (pp[s0.id] || 0) >= 1 }); });
    } else return out;
    out.total = out.list.length; out.ready = out.total > 0;
    var redo = pl && Array.isArray(pl.redo) ? pl.redo : [];
    if (pl) for (i = 0; i < out.list.length; i++) if (out.list[i].k === pl.k) { out.from = i; out.placed = true; }
    if (!out.placed) redo = [];
    for (i = 0; i < out.list.length; i++) {
      var q = out.list[i];
      if (q.done) out.done++;
      if (i < out.from) { if (!q.done) q.skip = true; continue; }
      if (q.done && redo.indexOf(q.k) >= 0) q.redo = true;
      if (!q.done || q.redo) { out.left++; if (out.next < 0) out.next = i; }
    }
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
  function insState(ins, gid, letters, P, cfg, E, RP) {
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
    var M = passM(ins.act, P) || {}, loop = M.loop;
    if (loop && loop[key]) { out.st = "done"; return out; }
    var pal = paliers(ins.act, P, cfg, E, RP && RP.acts ? RP.acts[ins.act] : null);
    if (!pal.ready) { out.st = "skip"; out.why = "activité indisponible pour le moment"; return out; }
    if (pal.next < 0) { out.st = "skip"; out.why = "activité terminée (" + pal.seen + " sur " + pal.total + ")"; return out; }
    out.pal = pal;
    /* quantité : exercices déjà terminés à ce tour, et combien il en faut en tout (moins s’il ne reste pas assez d’unités) */
    out.count = Math.max(0, Math.floor(Number(M.pass && M.pass[key]) || 0));
    out.need = Math.max(out.count + 1, Math.min(ins.n || 1, out.count + pal.left));
    if (ins.act === "ductus") out.letters = [pal.list[pal.next].k];
    return out;
  }
  /* Chemin réel de l’élève : seq = paliers des lettres et insertions dans l’ordre ; cur = ce qu’il fera maintenant (-1 = tout est fait).
     Une insertion placée avant un palier déjà validé est « dépassée » : pas de retour en arrière. */
  function route(items, st, list, P, cfg, E, RP) {
    var groups = groupsOf(items), ids = groups.map(function (g) { return g.id; }), seq = [], i, later = false, cur = -1;
    var at = RP && RP.path ? ids.indexOf(RP.path.at) : -1, redo = at >= 0 ? (RP.path.redo || {}) : {};
    groups.forEach(function (g, gi) {
      g.loop = loopOf(g, list, ids);
      g.skip = at >= 0 && gi < at; g.again = 0;
      g.loop.forEach(function (n) {
        if (n.t === "comp") g.items.forEach(function (it) {
          if (it.comp !== n.comp) return;
          var val = !!(st && st[it.comp] && st[it.comp].val && st[it.comp].val[it.step.key]), again = !g.skip && val && !!redo[it.comp] && redo[it.comp].indexOf(it.step.key) >= 0;
          if (again) g.again++;
          /* done = rien à faire ici pour la mission (validé, ou étape sautée par le placement) ; val = validation réelle (historique) */
          seq.push({ t: "item", gid: g.id, item: it, done: g.skip || (val && !again), val: val, skip: g.skip, again: again });
        });
        else { n.s = insState(n.ins, g.id, g.letters, P, cfg, E, RP); seq.push({ t: "ins", gid: g.id, ins: n.ins, s: n.s, node: n, skip: g.skip }); }
      });
    });
    for (i = seq.length - 1; i >= 0; i--) { if (seq[i].t === "item") later = later || (seq[i].done && !seq[i].skip); else { seq[i].passed = later || !!seq[i].skip; seq[i].node.passed = seq[i].passed; } }
    for (i = 0; i < seq.length && cur < 0; i++) if (seq[i].t === "item" ? !seq[i].done : (seq[i].s.st === "todo" && !seq[i].passed)) cur = i;
    groups.forEach(function (g) {
      g.total = g.items.length; g.done = 0;
      g.items.forEach(function (it) { if (st && st[it.comp] && st[it.comp].val && st[it.comp].val[it.step.key]) g.done++; });
    });
    return { groups: groups, seq: seq, cur: cur, gid: cur >= 0 ? seq[cur].gid : null, at: at >= 0 ? ids[at] : null };
  }
  /* GS terminé : activités autonomes de l’élève encore à poursuivre, à tour de rôle (celle qui suit la dernière jouée passe en premier). */
  function suite(list, P, cfg, E, last, RP) {
    var order = [], out = [];
    (list || []).forEach(function (x) { if (auto(x) && order.indexOf(x.act) < 0) order.push(x.act); });
    var k = order.indexOf(last);
    if (k >= 0) order = order.slice(k + 1).concat(order.slice(0, k + 1));
    order.forEach(function (act) {
      var pal = paliers(act, P, cfg, E, RP && RP.acts ? RP.acts[act] : null);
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
          var pal = x.s.pal, a = x.ins.act, ahead0 = k[a] || 0, fixed = a === "infer" || a === "ductus", todo = x.s.need - x.s.count;
          /* unités encore à jouer, dans l’ordre (après un placement elles ne se suivent pas forcément) */
          var up = []; pal.list.forEach(function (q0, j) { if (j >= pal.from && (!q0.done || q0.redo)) up.push(j); });
          k[a] = ahead0 + (fixed ? todo : a === "phono" ? 0 : 1);
          if (fixed && ahead0 >= up.length) { line.skip = true; line.detail = "sautée : activité terminée avant ce passage"; out.push(line); continue; }
          var u0 = up[fixed ? ahead0 : 0], num = u0 + 1, uN = fixed ? up[Math.min(up.length, ahead0 + todo) - 1] : u0;
          if (fixed) line.detail = (uN > u0 ? I.units + " " + num + " à " + (uN + 1) : I.unit + " " + num) + " sur " + pal.total + (a === "ductus" ? " : " + (uN > u0 ? "lettres " + pal.list.slice(u0, uN + 1).map(function (q0) { return q0.k; }).join(", ") : "lettre " + pal.list[u0].k) : "");
          else if (a === "phono") line.detail = "son " + num + " sur " + pal.total + " : « " + pal.list[u0].name.replace(/^Son « | »$/g, "") + " »";
          else line.detail = "palier " + num + " sur " + pal.total + " : " + pal.list[u0].name + (ahead0 ? " (ou le palier suivant si celui-ci est réussi avant)" : "");
          if (pal.list[u0].redo) line.detail += " (à refaire : placement)";
          if (x.s.need > 1) line.rule0 = (x.s.count ? "exercice " + (x.s.count + 1) + " sur " + x.s.need : pl(x.s.need, "exercice", "exercices")) + " à ce tour";
          if (a === "infer") line.branches = ["Pas d’échec : chaque histoire écoutée compte, puis le parcours GS continue"];
          else if (a === "ductus") line.branches = ["Pas d’échec : après trois essais ratés, le modèle est remontré"];
          else if (a === "phono") line.branches = ["Exercice réussi (une erreur permise) : le son est gagné", "Exercice pas réussi : le même son reviendra au prochain tour", "Dans les deux cas, le parcours GS continue : il n’attend jamais cette activité"];
          else {
            var rule = env.E && env.E.exo && env.E.exo.xaRule ? env.E.exo.xaRule(a, pal.list[pal.next].lvl, env.cfg && env.cfg.xact) : null;
            if (rule) line.rule = pl(rule.n, "question", "questions") + ", " + pl(rule.err, "erreur permise", "erreurs permises");
            if (line.rule0) { line.rule = line.rule0 + " · " + line.rule; line.rule0 = null; }
            line.branches = ["Série réussie : palier " + num + " gagné", "Série pas réussie : le palier " + num + " reviendra au prochain passage", "Dans les deux cas, le parcours GS continue : il n’attend jamais cette activité"];
          }
          if (line.rule0) { line.rule = line.rule0; }
        }
        out.push(line); count++;
      }
    }
    if (count < n) {
      var S = suite(env.list, env.P, env.cfg, env.E, env.last, env.RP);
      out.push({ icon: "🎉", title: "Parcours GS terminé", end: true, detail: S.length ? "puis « À poursuivre », à tour de rôle : " + S.map(function (o) { return INFO[o.act].icon + " " + INFO[o.act].name + " (" + INFO[o.act].unit + " " + (o.pal.next + 1) + " sur " + o.pal.total + ")"; }).join(", ") + ". Le parcours GS n’est pas rouvert." : "entraînement libre avec les lettres" });
    }
    return out;
  }
  var api = { ACTS: ACTS, INFO: INFO, OFF: OFF, MAX: MAX, MAXN: MAXN, DU_PER: DU_PER, placeClean: placeClean, placeFor: placeFor, ackClean: ackClean, pathRedo: pathRedo, unitRedo: unitRedo,
    resolve: resolve, sync: sync, pathView: pathView, pathCommit: pathCommit, unitCommit: unitCommit, passM: passM, insClean: insClean, listClean: listClean, clean: clean, listFor: listFor, newId: newId, auto: auto, keyOf: keyOf,
    paliers: paliers, groupsOf: groupsOf, applies: applies, loopOf: loopOf, insState: insState, route: route, suite: suite, ahead: ahead, nth: nth };
  root.ZooGSCarte = api;
})(typeof window === "undefined" ? module.exports : window);
