/* Réglage des étapes — moteur GÉNÉRIQUE (aucun écran, aucun réseau, aucune connaissance d’une matière). ES2018 (iPad iOS 12), testable sous Node.
   Voir docs/reglage-etapes/avancement.md. Premier module branché : les lettres de GS (gs-data.js › adaptateur « etape… », gs-lecture.js).

   Une ÉTAPE (ex. « Les lettres du prénom ») reçoit un PLAN = liste ordonnée d’ÉLÉMENTS. Chaque élément a une identité STABLE (id, jamais son rang) :
     { id, act, kind, every, q, need, seuil, after, c }
     act   : activité (clé de l’adaptateur du module)
     kind  : « must » = passage obligatoire (l’élève sort de l’étape quand tous sont acquis) · « rev » = révision programmée plus tard (ne bloque jamais)
     every : FRÉQUENCE DE PASSAGE, en séances : 1 = à chaque séance, 2 = une séance sur deux…
     q     : NOMBRE DE QUESTIONS d’une série
     need  : NOMBRE DE SÉRIES RÉUSSIES exigées (de suite) pour que l’élément soit acquis
     seuil : % de bonnes réponses pour qu’une série soit réussie
     after : (révision) nombre de séances entre la sortie de l’étape et le premier passage
     c     : contenu de l’exercice, propre au module (nettoyé par l’adaptateur)
     off   : vrai = activité DÉSACTIVÉE par l’enseignant : gardée avec tous ses réglages, jamais proposée, jamais attendue (ni obligatoire, ni révision)
   Trois nombres à ne pas confondre : la fréquence (QUAND l’activité revient), les questions (LONGUEUR d’une série), les séries réussies (ce qu’il FAUT pour l’acquis).

   Une SÉANCE = un jour où l’élève a terminé au moins une série (compteur s.n, jour s.d). Une révision passe au plus une fois par séance.
   EMPREINTE (sig) = ce qui définit ce qui est appris (activité + contenu). Si elle change, l’ancienne réussite ne vaut pas pour le nouveau contenu :
   elle est rangée dans l’historique (old), jamais effacée, et l’élément redevient « pas encore travaillé ».
   États : « nouveau » (pas encore travaillé) · « revoir » (joué, pas acquis) · « acquis » (séries réussies exigées obtenues, sur CE contenu).
   Sortir d’une étape (out) ne valide rien : by = « ok » (obligatoires acquis ou dispensés) ou « passe » (élève déplacé, ou déjà plus loin à la réception). */
(function (root) {
  "use strict";
  var MAX = 24, KINDS = ["must", "rev"];
  function isObj(v) { return !!v && typeof v === "object" && !Array.isArray(v); }
  function int(v, a, b, d) { v = Math.round(Number(v)); return isFinite(v) && v >= a && v <= b ? v : d; }
  function idOK(s) { return typeof s === "string" && /^[a-z0-9]{3,6}$/.test(s); }
  function keyOK(s) { return typeof s === "string" && /^[A-Za-z0-9]{1,30}$/.test(s); }
  /* empreinte courte et stable d’un texte (4 caractères) */
  function hash(s) { var h = 5381, i; s = String(s); for (i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return ("000" + (h % 1679616).toString(36)).slice(-4); }
  /* adaptateur d’un module : { acts: {clé: vrai}, content(act, c) → contenu nettoyé, sig(act, c) → texte de ce qui est appris, def(act, kind) → valeurs de départ } */
  function itemClean(x, A, seen) {
    if (!isObj(x) || !idOK(x.id) || seen[x.id] || !A || !A.acts || !A.acts[x.act]) return null;
    var d = (A.def && A.def(x.act, x.kind)) || {}, o = { id: x.id, act: x.act, kind: KINDS.indexOf(x.kind) >= 0 ? x.kind : "must" };
    o.every = int(x.every, 1, 6, 1);
    o.q = int(x.q, 4, 20, int(d.q, 4, 20, 10));
    o.need = int(x.need, 1, 4, int(d.need, 1, 4, 2));
    o.seuil = int(x.seuil, 50, 100, int(d.seuil, 50, 100, 80));
    if (o.kind === "rev") o.after = int(x.after, 1, 20, 1);
    o.c = A.content ? A.content(x.act, x.c) : {};
    if (x.off === true) o.off = true;
    seen[x.id] = 1;
    return o;
  }
  /* plan d’une étape ; null = pas de plan (le module garde son parcours habituel). Un plan sans passage obligatoire est refusé : rien ne ferait sortir de l’étape. */
  function planClean(raw, A) {
    if (!isObj(raw) || !Array.isArray(raw.items)) return null;
    var seen = {}, items = [];
    raw.items.forEach(function (x) { var o = items.length < MAX ? itemClean(x, A, seen) : null; if (o) items.push(o); });
    if (!items.some(function (x) { return x.kind === "must"; })) return null;
    return { items: items };
  }
  /* tous les plans d’un module : { steps: { cléÉtape: plan } } ; un identifiant d’élément n’existe qu’une fois dans tout le module */
  function plansClean(raw, A) {
    var out = { steps: {} }, used = {};
    if (!isObj(raw) || !isObj(raw.steps)) return out;
    Object.keys(raw.steps).slice(0, 40).forEach(function (k) {
      if (!keyOK(k)) return;
      var p = planClean(raw.steps[k], A); if (!p) return;
      p.items = p.items.filter(function (x) { if (used[x.id]) return false; used[x.id] = 1; return true; });
      if (p.items.some(function (x) { return x.kind === "must"; })) out.steps[k] = p;
    });
    return out;
  }
  function newId(plans) {
    var used = {}, id, n = 0;
    Object.keys((plans && plans.steps) || {}).forEach(function (k) { ((plans.steps[k] || {}).items || []).forEach(function (x) { used[x.id] = 1; }); });
    do { id = "e" + ("00" + Math.floor(Math.random() * 46656).toString(36)).slice(-3); n++; } while (used[id] && n < 200);
    return id;
  }
  function sigOf(item, A) { return hash(item.act + "|" + (A && A.sig ? A.sig(item.act, item.c) : JSON.stringify(item.c || {}))); }
  /* clé de validation d’un élément : identité + empreinte (jamais le rang, jamais l’étape) → un contenu changé donne une autre clé */
  function keyOf(item, A) { return "e_" + item.id + "_" + sigOf(item, A); }
  function find(plan, id) { var hit = null; ((plan && plan.items) || []).forEach(function (x) { if (x.id === id) hit = x; }); return hit; }

  /* ---------- état de l’élève ---------- */
  function itClean(x) {
    if (!isObj(x)) return null;
    var o = { sig: typeof x.sig === "string" ? x.sig.slice(0, 8) : "", n: int(x.n, 0, 9999, 0), ok: int(x.ok, 0, 9, 0), ko: int(x.ko, 0, 99, 0), last: int(x.last, 0, 99999, 0) };
    if (x.aid === true) o.aid = true;
    if (typeof x.val === "number" && x.val > 0) o.val = x.val;
    if (typeof x.act === "string" && x.act.length <= 16) o.act = x.act;
    if (typeof x.tg === "string" && x.tg.length <= 60) o.tg = x.tg;
    if (x.ex === true) o.ex = true;
    return o;
  }
  function stateClean(raw) {
    var out = { s: { n: 0, d: "" }, steps: {} };
    if (!isObj(raw)) return out;
    if (isObj(raw.s)) { out.s.n = int(raw.s.n, 0, 99999, 0); out.s.d = typeof raw.s.d === "string" && /^\d{4}-\d\d-\d\d$/.test(raw.s.d) ? raw.s.d : ""; }
    Object.keys(isObj(raw.steps) ? raw.steps : {}).slice(0, 40).forEach(function (k) {
      var s = raw.steps[k]; if (!keyOK(k) || !isObj(s)) return;
      var o = { it: {} };
      if (typeof s.out === "number" && s.out > 0) { o.out = s.out; o.by = s.by === "passe" ? "passe" : "ok"; o.os = int(s.os, 0, 99999, 0); }
      Object.keys(isObj(s.it) ? s.it : {}).slice(0, 40).forEach(function (id) { var x = idOK(id) ? itClean(s.it[id]) : null; if (x) o.it[id] = x; });
      if (Array.isArray(s.old)) { o.old = []; s.old.slice(-20).forEach(function (h) { var x = isObj(h) && idOK(h.id) ? itClean(h) : null; if (x) { x.id = h.id; o.old.push(x); } }); if (!o.old.length) delete o.old; }
      out.steps[k] = o;
    });
    return out;
  }
  function stepOf(state, key, make) { var s = state.steps[key]; if (!s && make) s = state.steps[key] = { it: {} }; return s || null; }
  function day(d) { d = d || new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  /* n° de la séance en cours : celle du jour si une série y a déjà été terminée, sinon la suivante */
  function seance(state, d) { return state.s.d === d ? state.s.n : state.s.n + 1; }
  /* une série vient d’être terminée ce jour-là : la séance existe */
  function tick(state, d) { if (state.s.d !== d) { state.s.n++; state.s.d = d; } return state.s.n; }
  /* état d’un élément pour l’empreinte actuelle ; une ancienne empreinte ne compte pas */
  function itOf(sst, item, sig) { var x = sst && sst.it[item.id]; return x && x.sig === sig ? x : null; }
  function status(sst, item, sig) { var x = itOf(sst, item, sig); return x && x.val ? "acquis" : x && x.n > 0 ? "revoir" : "nouveau"; }
  /* élément différé par sa fréquence : déjà joué à une séance récente (jamais différé dans la séance où il vient d’être joué) */
  function deferred(x, item, no) { return !!x && x.last > 0 && x.last !== no && no - x.last < item.every; }
  /* Passage obligatoire à jouer maintenant : le premier, dans l’ordre du plan, qui n’est ni acquis, ni dispensé (exempt), ni différé par sa fréquence ;
     s’ils sont tous différés, le premier restant est proposé quand même (la fréquence espace, elle ne ferme jamais la mission). null = rien d’obligatoire. */
  function mustNext(plan, sst, no, A, exempt) {
    var left = plan.items.filter(function (it) { return it.kind === "must" && !it.off && status(sst, it, sigOf(it, A)) !== "acquis" && !(exempt && exempt(it)); });
    if (!left.length) return null;
    var free = left.filter(function (it) { return !deferred(itOf(sst, it, sigOf(it, A)), it, no); });
    return free[0] || left[0];
  }
  function mustDone(plan, sst, A, exempt) { return !mustNext(plan, sst, 0, A, exempt); }
  /* sortie de l’étape (une seule fois) : by = « ok » ou « passe » ; os = séance de la sortie, point de départ des révisions */
  function leave(sst, by, no, now) { if (sst.out) return false; sst.out = now; sst.by = by === "passe" ? "passe" : "ok"; sst.os = no; return true; }
  function reopen(sst) { if (!sst.out) return false; delete sst.out; delete sst.by; delete sst.os; return true; }
  /* Révisions dues à cette séance : étape sortie, élément pas acquis, délai écoulé, pas déjà passé à cette séance.
     Le délai est recalculé à chaque fois d’après le plan (after, every) : changer la place ou la fréquence d’une révision n’a besoin d’aucune reprise de données.
     extra(item) = vrai pour un passage obligatoire à rattraper sans bloquer (ex. dispense perdue après la sortie) : traité comme une révision à chaque séance. */
  function revDue(plan, sst, no, A, extra) {
    if (!sst || !sst.out) return [];
    return plan.items.filter(function (it) {
      var rev = it.kind === "rev", sig, x;
      if (it.off) return false;
      if (!rev && !(extra && extra(it))) return false;
      sig = sigOf(it, A); x = itOf(sst, it, sig);
      if (x && (x.val || x.last === no)) return false;
      return no >= (x && x.last ? x.last + (rev ? it.every : 1) : sst.os + (rev ? it.after : 1));
    });
  }
  /* séance où une révision est attendue (affichage enseignant) ; 0 = acquise ou étape pas encore sortie */
  function revAt(plan, sst, it, A) {
    if (!sst || !sst.out) return 0;
    var x = itOf(sst, it, sigOf(it, A)); if (x && x.val) return 0;
    return x && x.last ? x.last + it.every : sst.os + it.after;
  }
  /* Fin d’une série jouée sur un élément : res = { ok, aid } ; info = { tg } (ce qui a été joué). Règle : `need` séries réussies DE SUITE, sans aide ;
     deux ratées de suite sur un passage obligatoire = aide ; une série aidée réussie retire l’aide sans compter. Une révision n’a jamais d’aide.
     Une empreinte différente de celle gardée : l’ancien état part dans l’historique (old) et l’élément repart de zéro. */
  function record(sst, item, sig, res, no, now, info) {
    var x = sst.it[item.id], out = { ok: !!res.ok, validated: false, aidOn: false, aidOff: false };
    if (x && x.sig !== sig) { if (x.n || x.val) { var h = JSON.parse(JSON.stringify(x)); h.id = item.id; sst.old = (sst.old || []).concat([h]).slice(-20); } x = null; }
    if (!x) x = sst.it[item.id] = { sig: sig, n: 0, ok: 0, ko: 0, last: 0 };
    x.n++; x.last = no; x.act = item.act; if (info && info.tg) x.tg = String(info.tg).slice(0, 60);
    if (x.val) return out;   /* déjà acquis : série d’entraînement, rien ne change */
    if (res.aid) { if (res.ok) { delete x.aid; x.ko = 0; out.aidOff = true; } return out; }
    if (res.ok) {
      x.ko = 0; x.ok++;
      if (x.ok >= item.need) { x.val = now; x.ok = 0; delete x.aid; out.validated = true; }
    } else {
      x.ok = 0; x.ko++;
      if (item.kind === "must" && x.ko >= 2) { x.aid = true; out.aidOn = true; }
    }
    return out;
  }
  /* Une série commencée sur { id, sig, kind } correspond-elle encore au plan actuel ? (le réglage a pu changer pendant la série) */
  function fits(run, plan, A) {
    var it = run && plan ? find(plan, run.id) : null;
    return !!it && sigOf(it, A) === run.sig && it.kind === run.kind && it.q === run.q;
  }
  /* résumé d’une étape pour l’enseignant : un état par élément, dans l’ordre du plan */
  function summary(plan, sst, A) {
    return plan.items.map(function (it) {
      var sig = sigOf(it, A), x = itOf(sst, it, sig), old = ((sst && sst.old) || []).filter(function (h) { return h.id === it.id && h.val; }).length > 0 || !!(sst && sst.it[it.id] && sst.it[it.id].sig !== sig && sst.it[it.id].val);
      return { item: it, sig: sig, status: status(sst, it, sig), n: x ? x.n : 0, ok: x ? x.ok : 0, aid: !!(x && x.aid), val: x && x.val || 0, tg: x && x.tg || "", last: x ? x.last : 0, at: it.kind === "rev" ? revAt(plan, sst, it, A) : 0, old: old };
    });
  }
  root.ZooEtapes = { MAX: MAX, hash: hash, itemClean: itemClean, planClean: planClean, plansClean: plansClean, newId: newId, sigOf: sigOf, keyOf: keyOf, find: find, stateClean: stateClean, stepOf: stepOf,
    day: day, seance: seance, tick: tick, itOf: itOf, status: status, mustNext: mustNext, mustDone: mustDone, leave: leave, reopen: reopen, revDue: revDue, revAt: revAt, record: record, fits: fits, summary: summary };
})(typeof window === "undefined" ? module.exports : window);
