/* Parcours GS — écran élève de la Lecture : rituel « comptine des lettres » + les six activités des lettres (capitales, capitale ↔ script,
   script, script ↔ cursive, cursive, ordre alphabétique), enchaînées par groupe de lettres (ZooGSData.path). ES2018 (iPad iOS 12).
   Cursive : police officielle eduscol « Marelle » (variante Bâton, licence OFL, fonts/marelle/).
   Besoin : gs-data.js (window.ZooGSData), vendor/howler (sons enregistrés, facultatif) et le contexte du Zoo (window.ZooGSCtx(), zoo-connecte.html).
   Données : data.gs[élève] = { lecture: { cap|capscript|script|scriptcurs|curs|ordre: état (ZooGSData.compState) }, series: [60 dernières], rw: [ids de séries récompensées], rituel: { lecture: date } }
   enregistré dans progress.gs (cloudSnapshot) ; parcours = data.tracks[élève].lecture (réglage enseignant settings.tracks, jamais modifiable par l'élève).
   Sons : audio/gs.json + audio/gs.mp3 (tools/build_gs_audio.py : lettres « L:A », nombres « N:3 », consignes « c:… ») ; sans eux, voix de l'appareil.
   Écran : vue « gs » (#gs-body). Voir docs/parcours-gs/avancement.md. */
(function () {
  "use strict";
  var D = window.ZooGSData, K = window.ZooGSCarte, E = window.ZooEtapes, Rv = window.ZooGSRevise, X = null, R = null, timers = [], GS_AUDIO_V = "3";
  function ctx() { if (!X) X = window.ZooGSCtx(); return X; }
  function clear() { timers.forEach(clearTimeout); timers = []; }
  function later(f, ms) { timers.push(setTimeout(f, ms)); }
  function css() {
    if (document.getElementById("gsStyle")) return;
    var s = document.createElement("style"); s.id = "gsStyle";
    s.textContent = "@font-face{font-family:'Marelle GS';src:url(fonts/marelle/MarelleBaton.woff2?v=1) format('woff2');font-display:block}" +
      ".w-script{font-family:Andika,Figtree,sans-serif!important;font-weight:400!important}.w-curs{font-family:'Marelle GS',cursive!important;font-weight:400!important}" +
      ".gs-let.w-curs{height:166px;font-size:3.2rem;line-height:1;padding:0}.gs-demo.w-curs{font-size:6rem;line-height:1.6}" +
      ".gs-model{display:flex;justify-content:center;margin:6px 0}.gs-model .gs-let{width:150px;height:150px;font-size:4.6rem;border-color:#2e9b6a;background:#f2faf6;cursor:default}.gs-model .gs-let.w-curs{height:190px;font-size:3.8rem}" +
      ".gs-slots{display:flex;justify-content:center;flex-wrap:wrap;margin:10px 0 2px}.gs-slot{font-family:Andika,Figtree,sans-serif;font-weight:700;font-size:2.6rem;width:78px;height:86px;line-height:80px;margin:5px;text-align:center;border:3px dashed #b8c0cc;border-radius:18px;color:#1d6b45}" +
      ".gs-stairs{align-items:flex-end;flex-wrap:nowrap}.gs-stairs.long{flex-wrap:wrap}.gs-step-arrow{font-size:1.8rem;font-weight:700;color:#8a93a3;line-height:1;margin:0 1px}" +
      ".gs-slot.full{border-style:solid;border-color:#2e9b6a;background:#dff3e8}.gs-let.used{visibility:hidden}.gs-pair{font-family:Andika,Figtree,sans-serif;font-weight:700;font-size:5rem;text-align:center;margin:10px 0}" +
      ".gs-pair span{display:inline-block;min-width:1.2em}.gs-pair i{font-style:normal;color:#8a93a3;font-size:3rem;margin:0 .4em;vertical-align:middle}" +
      ".gs-grid{display:flex;flex-wrap:wrap;justify-content:center;margin:14px -8px}" +
      ".gs-let{font-family:Andika,Figtree,sans-serif;font-weight:700;font-size:3.6rem;line-height:1;width:118px;height:118px;margin:8px;border-radius:24px;border:3px solid var(--line);background:var(--card);color:var(--ink);cursor:pointer}" +
      ".gs-let.lit{border-color:#2e9b6a;box-shadow:0 0 0 6px rgba(46,155,106,.25)}.gs-let.good{background:#dff3e8;border-color:#2e9b6a}" +
      ".gs-let.bad{background:#fde3e3;border-color:#c62f4a}.gs-let.bad:after{content:' ✗';font-size:1.6rem;color:#c62f4a}" +
      ".gs-grid.many{max-width:440px;margin-left:auto;margin-right:auto}.gs-grid.many .gs-let{width:88px;height:88px;font-size:2.8rem;margin:6px;border-radius:20px}.gs-grid.many .gs-let.w-curs{height:122px;font-size:2.3rem}" +
      ".gs-let:disabled{cursor:default}.gs-demo{font-family:Andika,Figtree,sans-serif;font-weight:700;font-size:7rem;line-height:1.1;text-align:center;margin:14px 0;min-height:1.1em}" +
      ".gs-stars{text-align:center;font-size:2.2rem;letter-spacing:6px}.gs-stars .on{color:#f2b705}.gs-stars span{color:#c9cdd6}" +
      ".gs-next{text-align:center;color:var(--muted);font-size:1.05rem;margin:10px 0 0}.gs-small{margin-top:14px;text-align:center}.gs-small button{font-size:1rem;margin:4px}" +
      ".gs-abc{display:flex;flex-wrap:wrap;justify-content:center;margin:6px -3px 12px}.gs-abc span{font-family:Andika,Figtree,sans-serif;font-weight:700;font-size:1.25rem;width:34px;height:40px;line-height:40px;margin:3px;text-align:center;border-radius:10px;background:#eef1f6;color:#8a93a3;transition:background .2s,color .2s}" +
      ".gs-abc span.seen{background:#dff3e8;color:#1d6b45}.gs-abc span.now{background:#2e9b6a;color:#fff}" +
      "@media (prefers-reduced-motion:reduce){.gs-abc span{transition:none}}" +
      "@media (max-width:600px){.gs-let{width:96px;height:96px;font-size:3rem;margin:6px}.gs-let.w-curs{height:136px;font-size:2.6rem}.gs-model .gs-let.w-curs{height:156px;font-size:3.1rem}.gs-demo{font-size:5.5rem}.gs-model .gs-let{width:120px;height:120px;font-size:3.8rem}.gs-slot{width:62px;height:72px;line-height:66px;font-size:2.1rem;margin:4px}.gs-stairs .gs-slot{width:52px;height:62px;line-height:56px;font-size:1.8rem;margin:3px 2px}.gs-step-arrow{font-size:1.3rem}.gs-pair{font-size:3.8rem}.gs-grid.many{max-width:340px}.gs-grid.many .gs-let{width:70px;height:70px;font-size:2.3rem;margin:5px;border-radius:16px}.gs-grid.many .gs-let.w-curs{height:108px;font-size:2rem}.gs-grid.many + .secondary{margin-top:4px}}" +
      "@media (max-width:359px){.gs-grid.many{max-width:290px}.gs-grid.many .gs-let{width:56px;height:60px;font-size:1.9rem;margin:4px;border-radius:14px}.gs-grid.many .gs-let.w-curs{height:88px;font-size:1.7rem}}";
    s.textContent += ".gs-defi-stars{display:flex;align-items:center;justify-content:center;margin:8px 0;color:#68727e;font-size:1.65rem;line-height:1.3}" +
      ".gs-defi-stars span{margin:0 3px}.gs-defi-stars .lit{color:#9a5900}.gs-defi-pet{font-size:1.8rem;margin-right:10px!important}.gs-defi-chest{text-align:center}.gs-defi-chest .gs-chest-icon{font-size:4rem;margin:10px 0}" +
      ".gs-defi-effect{position:fixed!important;z-index:60;pointer-events:none;box-sizing:border-box;margin:0!important;transition:none!important}" +
      ".gs-defi-effect.pop::after{content:'';position:absolute;top:50%;left:50%;width:6px;height:6px;border-radius:50%;box-shadow:22px 0 #efac41,-22px 0 #efac41,11px 18px #52a575,-11px 18px #52a575,11px -18px #52a575,-11px -18px #52a575}" +
      ".gs-defi-effect.pop{animation:gs-defi-pop .32s ease-out both}.gs-defi-effect.fade{animation:gs-defi-fade .28s ease-out both}" +
      "@keyframes gs-defi-pop{0%{transform:scale(1);opacity:1}35%{transform:scale(1.15);opacity:1}100%{transform:scale(1.5);opacity:0}}" +
      "@keyframes gs-defi-fade{0%{opacity:1}100%{opacity:0;filter:blur(3px);transform:scale(.94)}}" +
      "@media(prefers-reduced-motion:reduce){.gs-defi-effect.pop,.gs-defi-effect.fade{animation:none;opacity:0}}";
    document.head.appendChild(s);
    try { if (document.fonts && document.fonts.load) document.fonts.load("40px 'Marelle GS'"); } catch (e) {}   /* la cursive est prête avant la 1re question */
  }
  /* bouton-lettre dans une écriture (cap, script, curs) */
  function letBtn(L, w, cls) { var b = ctx().el("button", "gs-let w-" + w + (cls ? " " + cls : ""), D.glyph(L, w)); b.type = "button"; b.setAttribute("aria-label", "Lettre " + D.LETTER_SAY[L]); return b; }
  /* ---------- sons enregistrés (facultatifs) ---------- */
  var A = { map: null, howl: null, ok: false, asked: false, cur: null };
  function audioLoad() {
    if (A.asked || !window.Howl || !window.XMLHttpRequest) return;
    A.asked = true;
    try {
      var x = new XMLHttpRequest();
      x.open("GET", "audio/gs.json?v=" + GS_AUDIO_V);
      x.onload = function () {
        if (x.status < 200 || x.status >= 300) return;
        try { A.map = JSON.parse(x.responseText); } catch (e) { return; }
        if (!A.map || !A.map.sprite || !A.map.src) { A.map = null; return; }
        A.howl = new window.Howl({ src: [A.map.src], sprite: A.map.sprite, preload: true, html5: false, onload: function () { A.ok = true; } });
      };
      x.send();
    } catch (e) {}
  }
  function audioStop() { try { if (A.howl) A.howl.stop(); } catch (e) {} A.cur = null; }
  function running() { try { return !window.Howler || !Howler.ctx || Howler.ctx.state === "running"; } catch (e) { return true; } }
  /* dit la clé enregistrée si elle existe (et si le son de la tablette est réveillé), sinon le texte avec la voix de l'appareil */
  function say(key, text, done, gesture) {
    var C = ctx();
    if (A.ok && A.map.sprite[key]) {
      if (!running()) {
        try { var resumed = Howler.ctx.resume(); if (resumed && resumed.catch) resumed.catch(function () {}); } catch (e) {}
      }
      if (gesture || running()) {
        try {
          C.listenStopVoice(); audioStop();
          var id = A.howl.play(key), fin = false; A.cur = id;
          var end = function () { if (fin) return; fin = true; if (done) done(); };
          A.howl.once("end", end, id); A.howl.once("stop", end, id);
          A.howl.once("playerror", function () {
            if (fin || A.cur !== id) return;
            fin = true; A.cur = null;
            C.listenSpeak(text, done);
          }, id);
          return;
        } catch (e) {}
      }
    }
    C.listenSpeak(text, done, gesture);
  }
  /* plusieurs morceaux à la suite : [[clé, texte], …] */
  function sayAll(parts, done, gesture) {
    var i = 0, tok = {}; sayAll.tok = tok;
    function next() { if (sayAll.tok !== tok) return; if (i >= parts.length) { if (done) done(); return; } var p = parts[i++]; say(p[0], p[1], function () { later(next, 180); }, gesture && i === 1); }
    next();
  }
  function letterPart(L) { return ["L:" + L, D.LETTER_SAY[L]]; }
  /* ---------- état de l'élève ---------- */
  function clean(p) {
    p = p && typeof p === "object" ? p : {};
    var lec = p.lecture && typeof p.lecture === "object" ? p.lecture : {};
    var series = Array.isArray(p.series) ? p.series.filter(function (x) { return x && typeof x.id === "string"; }).slice(-60) : [];
    var rw = Array.isArray(p.rw) ? p.rw.filter(function (x) { return typeof x === "string"; }).slice(-100) : [];
    var rit = {}; if (p.rituel && typeof p.rituel.lecture === "number") rit.lecture = p.rituel.lecture;
    var out = { lecture: D.lecState(lec), series: series, rw: rw, rituel: rit, diagnostic: D.diagnosticState(p.diagnostic), pathPlan: D.lecturePlanClean(p.pathPlan) };
    if (K && K.ACTS.indexOf(p.suite) >= 0) out.suite = p.suite;   /* GS terminé : dernière activité autonome jouée (« À poursuivre », à tour de rôle) */
    /* tours des activités insérées qui n’ont pas leur propre carte de tours (J’entends) : { loop: { clé: true }, pass: { clé: n } } */
    if (p.carte && typeof p.carte === "object") {
      var cl = {}, cp = {}, pc = p.carte;
      Object.keys(pc.loop && typeof pc.loop === "object" ? pc.loop : {}).slice(0, 200).forEach(function (k) { if (pc.loop[k] && k.length <= 40) cl[k] = true; });
      Object.keys(pc.pass && typeof pc.pass === "object" ? pc.pass : {}).slice(0, 60).forEach(function (k) { var n = Math.floor(Number(pc.pass[k])); if (n >= 1 && n <= 9 && k.length <= 40 && !cl[k]) cp[k] = n; });
      /* familles raccordées : réussites qui n’ont pas d’autre mémoire (paires des Tuiles, révisions des lettres) et jour où les maths n’avaient rien à proposer */
      var dd = {}, nd = 0;
      ["tuiles", "lettres", "syll", "trouve", "trois"].forEach(function (a) {
        var src = pc.did && typeof pc.did === "object" && pc.did[a] && typeof pc.did[a] === "object" ? pc.did[a] : {}, o = {};
        Object.keys(src).slice(0, 200).forEach(function (k) { var t = Number(src[k]); if (t > 0 && k.length <= 40) { o[k] = t; nd++; } });
        if (Object.keys(o).length) dd[a] = o;
      });
      /* évaluation « Les trois écritures » : par groupe, nombre de passations et empreinte du dernier tirage (jamais rejoué tel quel) */
      var ev = {}; Object.keys(pc.ev && typeof pc.ev === "object" ? pc.ev : {}).slice(0, 12).forEach(function (k) { var v = pc.ev[k]; if (v && typeof v === "object" && k.length <= 12) ev[k] = { n: Math.max(0, Math.min(99, Math.floor(Number(v.n)) || 0)), sig: typeof v.sig === "string" ? v.sig.slice(0, 400) : "" }; });
      var mn = typeof pc.mnone === "string" && /^\d{4}-\d\d-\d\d$/.test(pc.mnone) ? pc.mnone : "";
      if (Object.keys(cl).length || Object.keys(cp).length || nd || mn || Object.keys(ev).length) { out.carte = { loop: cl }; if (Object.keys(cp).length) out.carte.pass = cp; if (nd) out.carte.did = dd; if (mn) out.carte.mnone = mn; if (Object.keys(ev).length) out.carte.ev = ev; }
    }
    /* placement manuel reçu de l’enseignant : la liste « à refaire » figée à la réception (gs-carte.js) */
    if (K && K.ackClean && p.place) { var ak = K.ackClean(p.place); if (ak.path || ak.acts) out.place = ak; }
    /* réglage des étapes (etapes.js) : séances, sorties d’étape et état de chaque élément (jamais effacé quand le réglage change) */
    if (E) out.etapes = E.stateClean(p.etapes);
    /* « Je révise » (gs-revise.js) : mémoire par cible (lettre dans une écriture, son), révisions rangées à part des validations */
    if (Rv && p.rev) { var rv = Rv.clean(p.rev); if (rv.at || rv.runs.length || Object.keys(rv.t).length) out.rev = rv; }
    return out;
  }
  function mine(sid) { var d = ctx().data; d.gs = d.gs || {}; if (!d.gs[sid]) d.gs[sid] = clean(null); return d.gs[sid]; }
  function track(sid, dom) { var t = ctx().data.tracks && ctx().data.tracks[sid]; return t && t[dom] === "gs" ? "gs" : "cp"; }
  function cfg() { return D.config(ctx().data.gsCfg); }
  function selected(sid) { return ctx().gsActivities(sid); }
  function applyPath(sid) {
    var C = ctx(), G = mine(sid), st = C.studentById(sid), old = G.pathPlan;
    var plan = D.lecturePlan(cfg(), st ? st.name : "", G.diagnostic, G.lecture, old, selected(sid));
    if (JSON.stringify(plan) === JSON.stringify(old)) return false;
    G.pathPlan = plan; C.save(); return true;
  }
  function pathFull(sid, preview) {
    var st = ctx().studentById(sid), G = mine(sid);
    var items = D.path(cfg(), st ? st.name : "", preview ? null : G.diagnostic, preview ? null : selected(sid));
    return preview ? items : D.etapesView(D.lecturePlanItems(items, G.pathPlan && G.pathPlan.from), G.etapes, G.lecture);
  }
  /* ---------- réglage des étapes (etapes.js + adaptateur de gs-data.js) ----------
     Priorités : un parcours personnalisé (classe ou élève, selected) passe avant le réglage d’étape ; sans réglage, le parcours habituel ne change pas.
     Les passages obligatoires d’une étape réglée sont des paliers du parcours (clé = identité + empreinte) ; les révisions sont proposées à part,
     au plus une fois par séance, sans jamais bloquer. */
  var REV_MAX = 2;
  function etName(sid) { var st = ctx().studentById(sid); return st ? st.name : ""; }
  function etPlans(sid) { return E && !selected(sid) ? D.etapeAll(cfg(), etName(sid)) : []; }
  function etToday() { return E.day(new Date()); }
  function etNo(sid) { return E.seance(mine(sid).etapes, etToday()); }
  /* palier jouable d’un élément pour cet élève (défi des lettres appliqué aux capitales) ; null = rien à travailler (dispensé) */
  function etUsable(sid, P, it) {
    var x = P.items.filter(function (y) { return y.item.id === it.id; })[0]; if (!x) return null;
    var step = {}; Object.keys(x.step).forEach(function (k) { step[k] = x.step[k]; }); step.targets = x.step.targets.slice();
    return D.diagStep(x.comp, step, mine(sid).diagnostic) ? step : null;
  }
  /* À chaque décision : nouvelle étape réglée reçue (élève déjà plus loin = sortie « passé », rien n’est validé), placement de l’enseignant,
     sortie quand tous les passages obligatoires sont acquis ou dispensés. Sortir ne valide rien. */
  function etSync(sid) {
    var plans = etPlans(sid); if (!plans.length) return;
    var C = ctx(), G = mine(sid), ET = G.etapes, no = etNo(sid), now = Date.now(), changed = false, name = etName(sid), c = cfg();
    var ids = D.groupsFor(c, name).map(function (g) { return g.id; }), cur = null;
    var tp = K && C.carte && C.carte.place ? C.carte.place(sid) : null, at = tp && tp.path ? tp.path : null;
    function rankNow() {   /* groupe en cours AVANT de tenir compte des étapes réglées pas encore vues par ce Zoo */
      if (cur !== null) return cur;
      var c0 = cfg(), keep = {}; Object.keys(c0.etapes.steps).forEach(function (k) { if (ET.steps[k]) keep[k] = c0.etapes.steps[k]; }); c0.etapes = { steps: keep };
      var items = D.etapesView(D.lecturePlanItems(D.path(c0, name, G.diagnostic, null), G.pathPlan && G.pathPlan.from), ET, G.lecture), i = D.pathCurrent(G.lecture, items);
      cur = i < 0 ? (items.length ? 9999 : 0) : ids.indexOf(items[i].step.groupId);
      return cur;
    }
    plans.forEach(function (P) {
      var s = ET.steps[P.key], rk = ids.indexOf(P.groupId);
      if (!s) {
        var past = rankNow() > rk; s = E.stepOf(ET, P.key, true); changed = true; if (past) E.leave(s, "passe", no, now);
        /* Réglage reçu pour la première fois (22/12/2026) : un palier déjà validé dans le parcours habituel reste acquis s’il est EXACTEMENT le même
           (même groupe, même activité donc même écriture, mêmes lettres, même nombre de choix). Régler une ligne ne fait pas rejouer les autres ;
           un palier différent (autres choix, lettres ajoutées) reste à faire, et rien n’est jamais reporté d’un groupe à un autre. */
        if (!past) P.items.forEach(function (x) {
          var old = x.step.plan.old, lec0 = G.lecture[x.comp], v = old && lec0 ? lec0.val[old] : 0;
          if (v && !s.it[x.item.id]) s.it[x.item.id] = { sig: x.step.plan.sig, n: 0, ok: 0, ko: 0, last: 0, val: v, act: x.comp };
        });
      }
      if (at) {
        var ar = ids.indexOf(at.at);
        if (ar > rk && !s.out) { E.leave(s, "passe", no, now); changed = true; }
        else if (ar >= 0 && ar <= rk && s.out && at.ts > s.out) { E.reopen(s); changed = true; }
      }
      /* un élément acquis a toujours sa validation dans le parcours (même clé) */
      P.items.forEach(function (x) { var st = E.itOf(s, x.item, x.step.plan.sig), lec = G.lecture[x.comp]; if (st && st.val && lec && !lec.val[x.step.key]) { lec.val[x.step.key] = st.val; changed = true; } });
      if (!s.out && E.mustDone(P.plan, s, D.ETAPE, function (it) { return !etUsable(sid, P, it); })) {
        P.plan.items.forEach(function (it) {   /* dispensé par le défi à la sortie : noté, pour le reproposer sans bloquer si la lettre revient au programme */
          if (it.kind !== "must" || etUsable(sid, P, it) || !P.items.some(function (y) { return y.item.id === it.id; })) return;
          var sig = E.sigOf(it, D.ETAPE); if (!s.it[it.id] || s.it[it.id].sig !== sig) s.it[it.id] = { sig: sig, n: 0, ok: 0, ko: 0, last: 0 }; s.it[it.id].ex = true;
        });
        E.leave(s, "ok", no, now); changed = true;
      }
    });
    if (changed) C.save();
  }
  /* révision due maintenant (la première, dans l’ordre des étapes puis du plan) ; null = aucune */
  function etRev(sid) {
    var G = mine(sid), no, hit = null, plans = etPlans(sid), today, done;
    if (!plans.length) return null;
    no = etNo(sid); today = etToday();
    done = G.series.filter(function (x) { return x.r === 1 && E.day(new Date(x.ts)) === today; }).length;
    /* révisions d’autres activités de français faites aujourd’hui (elles n’ont pas de ligne dans le journal des séries de lettres) */
    if (G.etapes.s.d === today) Object.keys(G.etapes.steps).forEach(function (k) { var its = G.etapes.steps[k].it; Object.keys(its).forEach(function (id) { if (D.ETAPE.bank[its[id].act] && its[id].last === G.etapes.s.n) done++; }); });
    if (done >= REV_MAX) return null;   /* au plus REV_MAX révisions par séance : l’élève ne les enchaîne pas avant sa mission */
    plans.forEach(function (P) {
      var s = G.etapes.steps[P.key]; if (!s) return;
      E.revDue(P.plan, s, no, D.ETAPE, function (it) { var x = E.itOf(s, it, E.sigOf(it, D.ETAPE)); return !!(x && x.ex); }).forEach(function (it) {
        var at = it.kind === "rev" ? E.revAt(P.plan, s, it, D.ETAPE) : 0;   /* la plus ancienne en attente d’abord ; à égalité, l’ordre des étapes puis du plan */
        if (D.ETAPE.bank[it.act]) {   /* autre activité de français « à revoir plus tard » : jouée par son vrai moteur, avec le contenu de l’étape d’origine */
          if (it.kind !== "rev" || (hit && at >= hit.at)) return;
          var bt = etBankRev(sid, P, it); if (bt) hit = { P: P, item: it, bank: bt, at: at };
          return;
        }
        var step = etUsable(sid, P, it); if (!step) return;
        if (!hit || at < hit.at) hit = { P: P, item: it, comp: it.act, step: step, at: at };
      });
    });
    return hit;
  }
  /* Révision d’une activité de la banque de français posée dans une étape (22/12/2026) : ce que le vrai moteur jouera. null = rien à revoir maintenant
     (activité terminée, indisponible, groupe pas encore évaluable) : la révision n’est pas proposée et ne bloque rien.
     Contenu : « Je trace la lettre », « Les trois écritures » et « Je révise mes lettres » reprennent les LETTRES DE L’ÉTAPE D’ORIGINE ;
     les autres activités ont leur propre progression (sons, niveaux, imagiers…) : l’élève y fait l’exercice suivant, là où il en est. */
  function etBankRev(sid, P, it) {
    var C = ctx(); if (!K || !C.carte) return null;
    var act = it.act, t = { sid: sid, act: act, key: "gs:" + P.groupId + ":" + it.id, letters: null, count: 0, need: 1, rev: { step: P.key, id: it.id, sig: E.sigOf(it, D.ETAPE) } }, Eg = carteE(sid);
    if (act === "ductus") {
      var U = Eg.ductus, l = U && U.has ? P.letters.map(function (L) { return String(L).toLowerCase(); }).filter(function (ch) { return U.has(ch); }) : [];
      if (!l.length) return null;
      t.letters = l.slice(0, K.DU_PER); return t;
    }
    if (act === "trois") {
      var tu = null; (Eg.units.trois || []).forEach(function (u) { if (u.k === P.groupId) tu = u; });
      if (!tu) return null;
      t.unit = tu.k; t.trois = tu; t.ev = (carteMine(sid).ev || {})[tu.k] || null; return t;
    }
    if (act === "lettres") {
      /* série adaptée, sur les lettres de l’étape d’origine si l’élève en a travaillé assez (sinon sur tout ce qu’il a travaillé) */
      var lu = (Eg.units.lettres || [])[0];
      if (!lu) return null;
      t.unit = lu.k; t.focus = P.letters.slice(); if (it.c && it.c.words) { t.words = it.c.words; t.good = it.c.good; } return t;
    }
    var rp = placeOf(sid), pal = K.paliers(act, carteProg(sid), C.carte.cfg(), Eg, rp && rp.acts ? rp.acts[act] : null);
    if (!pal.ready || pal.next < 0) return null;
    if (K.gateWhy({ act: act, from: (it.c && it.c.from) || 0 }, Eg)) return null;
    if (it.c && it.c.words) { t.words = it.c.words; t.good = it.c.good; }   /* la révision reprend la longueur et le seuil réglés pour ce groupe */
    return carteUnit(t, pal);
  }
  function etBankPlay(sid, t) {
    carteRun = { sid: sid, act: t.act, key: t.key, unit: t.unit || null, rev: t.rev };
    if (t.act === "lettres") { carteRevise(sid, t); return; }
    ctx().carte.play(sid, t.act, t.key, t.letters, t);
  }
  /* fin d’une révision d’une activité de la banque : rangée sur CET élément de CETTE étape (jamais sur un autre groupe) ; la séance du jour existe */
  function etBankRecord(sid, rev, ok, now) {
    var G = mine(sid), P = etPlans(sid).filter(function (x) { return x.key === rev.step; })[0], it = P && E.find(P.plan, rev.id);
    if (!it || it.kind !== "rev" || E.sigOf(it, D.ETAPE) !== rev.sig) return false;
    E.record(E.stepOf(G.etapes, rev.step, true), it, rev.sig, { ok: !!ok, aid: false }, E.tick(G.etapes, etToday()), now, { tg: P.letters.join("") });
    return true;
  }
  /* passage obligatoire à jouer : celui du parcours, sauf si la fréquence de passage en fait passer un autre de la même étape avant lui */
  function etPick(sid, V, i) {
    var p = i >= 0 && V.items[i].step.plan; if (!p) return i;
    var P = etPlans(sid).filter(function (x) { return x.key === p.step; })[0], s = P && mine(sid).etapes.steps[p.step]; if (!P || !s) return i;
    var it = E.mustNext(P.plan, s, etNo(sid), D.ETAPE, function (y) { return !etUsable(sid, P, y); }), j = -1;
    if (it) V.items.forEach(function (x, k) { if (j < 0 && x.step.plan && x.step.plan.id === it.id && !(V.st[x.comp] && V.st[x.comp].val[x.step.key])) j = k; });
    return j >= 0 ? j : i;
  }
  function etItem(sid, step) { var s = mine(sid).etapes.steps[step.plan.step], P = etPlans(sid).filter(function (x) { return x.key === step.plan.step; })[0], it = P && E.find(P.plan, step.plan.id); return it && s ? E.itOf(s, it, step.plan.sig) : null; }
  /* fin d’une série jouée sur un élément d’étape. Le réglage a changé pendant la série (élément retiré, contenu ou longueur différents) :
     { changed } = rien n’est attribué, l’élève recommence. Sinon la réussite est rangée sur CET élément, pour CETTE empreinte (écriture, cibles, choix). */
  function etRecord(sid, run, now) {
    var G = mine(sid), p = run.plan, P = etPlans(sid).filter(function (x) { return x.key === p.step; })[0];
    if (!P || !E.fits(p, P.plan, D.ETAPE)) return { changed: true, ok: false, validated: false };
    var it = E.find(P.plan, p.id), s = E.stepOf(G.etapes, p.step, true), ok = run.qs.length > 0 && run.good * 100 >= it.seuil * run.qs.length;
    var res = E.record(s, it, p.sig, { ok: ok, aid: run.aid }, E.tick(G.etapes, etToday()), now, { tg: run.step.targets.join("") }), lec = G.lecture[run.comp], x = E.itOf(s, it, p.sig);
    if (res.validated && lec && !lec.val[run.step.key]) lec.val[run.step.key] = now;
    var redo = G.place && G.place.path && G.place.path.redo && G.place.path.redo[run.comp], j = redo ? redo.indexOf(run.step.key) : -1;
    if (ok && j >= 0) { redo.splice(j, 1); if (!redo.length) delete G.place.path.redo[run.comp]; }   /* placement : palier « à refaire » rejoué avec succès */
    G.series.push({ id: run.id, c: run.comp, k: run.step.key, q: run.qs.length, g: run.good, th: it.seuil, aid: run.aid, ts: now, ok: ok, a: run.answers.join(" "), e: p.step, r: it.kind === "rev" ? 1 : 0 });
    revFeed(sid);   /* avant que le journal n’oublie ses séries les plus anciennes */
    G.series = G.series.slice(-60);
    if (G.diagnostic.done && !selected(sid)) G.diagnostic.check = true;
    res.need = it.need; res.have = res.validated ? it.need : (x ? x.ok : 0); res.aidNow = !!(x && x.aid); res.rev = it.kind === "rev";
    etSync(sid);
    return res;
  }
  /* ---------- placement manuel de l’enseignant (gs-carte.js, settings.paths.gs.place) ----------
     placeOf = placement effectif ; à la réception d’un nouveau placement, la liste « à refaire » est figée dans progress.gs.place.
     Sans placement, rien ne change : viewOf rend le parcours et l’état réels (les règles des lettres ne sont pas modifiées). */
  function carteProg(sid) { var C = ctx(), P = C.carte.prog(sid), G = mine(sid); P.carte = G.carte || {}; return P; }
  /* moteurs et unités des activités insérées ; la révision des lettres est calculée ici (paliers déjà validés du parcours de l’élève, dans l’ordre) */
  function carteMine(sid) { var G = mine(sid); if (!G.carte) G.carte = { loop: {} }; return G.carte; }
  function carteDid(sid) { return (mine(sid).carte || {}).did || {}; }
  function carteNone(sid, day) { if (day) carteMine(sid).mnone = day; return (mine(sid).carte || {}).mnone || ""; }
  function carteE(sid) {
    var E = ctx().carte.engines(sid), G = mine(sid), did = carteDid(sid).lettres || {};
    E.units = E.units || {}; E.why = E.why || {};
    /* « Je révise » : une série adaptée dès que trois notions au moins ont été travaillées ; jamais « faite » pour de bon (elle revient à chaque tour) */
    if (Rv) { var nt = revTargets(sid, E).length; E.units.lettres = nt >= Rv.MIN_T ? [{ k: "mix", name: "série adaptée (" + nt + " notions travaillées)", done: false }] : []; E.why.lettres = "pas encore assez de lettres ou de sons travaillés à réviser"; }
    else { E.units.lettres = K.lettresUnits(pathFull(sid), G.lecture, D.COMP, did); E.why.lettres = "aucun palier de lettres validé à réviser pour le moment"; }
    /* évaluation « Les trois écritures » : les groupes de lettres dont les écritures sont validées (gs-carte.js) */
    E.units.trois = K.troisUnits ? K.troisUnits(pathFull(sid), G.lecture, D, carteDid(sid).trois || {}) : [];
    E.why.trois = "aucun groupe de lettres terminé à évaluer pour le moment";
    return E;
  }
  /* ---------- « Je révise » (gs-revise.js) : cibles réellement travaillées par l’élève, d’après les faits enregistrés ----------
     revTargets ne modifie rien (calcul des unités, à chaque affichage) ; revFeed range dans progress.gs.rev les réponses pas encore comptées. */
  function revSnd(sid) { var C = ctx(); try { return C.statsSnd ? C.statsSnd(sid) : null; } catch (e) { return null; } }
  function revInput(sid, Eg, rev) {
    var G = mine(sid), st = ctx().studentById(sid), c = cfg();
    /* parcours complet de l’élève, sans la dispense du défi (les capitales reconnues sont ajoutées par leur réponse au défi) */
    return { rev: rev, items: D.etapesView(D.lecturePlanItems(D.path(c, st ? st.name : "", null, selected(sid)), G.pathPlan && G.pathPlan.from), G.etapes, G.lecture), st: G.lecture,
      diag: selected(sid) ? null : G.diagnostic.answers, capN: c.cap.props[0], sounds: (Eg || ctx().carte.engines()).sounds || [], phono: ctx().carte.prog(sid).phono };
  }
  function revTargets(sid, Eg) { var G = mine(sid); return Rv.targets(revInput(sid, Eg, Rv.stateOf(G, revSnd(sid), Date.now()))); }
  function revFeed(sid) { var G = mine(sid); if (!Rv) return null; if (!G.rev) G.rev = Rv.clean(null); Rv.absorb(G.rev, G.series, revSnd(sid), Date.now()); return G.rev; }
  function placeOf(sid) {
    var C = ctx(), G = mine(sid), tp = K && K.sync && C.carte && C.carte.place ? C.carte.place(sid) : null;
    if (!tp) return null;   /* placement retiré (ou réglages pas reçus) : la liste gardée est ignorée, jamais effacée ici */
    var P = carteProg(sid), cf = C.carte.cfg(), E = carteE(sid), items = pathFull(sid), S = K.sync(tp, G.place, items, G.lecture, P, cf, E);
    if (S.changed) { G.place = S.place; C.save(); }
    return K.resolve(tp, G.place, items, G.lecture, P, cf, E);
  }
  function viewOf(sid) { var G = mine(sid), rp = placeOf(sid), items = pathFull(sid); return rp && rp.path ? K.pathView(items, G.lecture, rp.path) : { items: items, st: G.lecture, placed: false }; }
  function pathOf(sid, preview) { return preview ? pathFull(sid, true) : viewOf(sid).items; }
  function lecOf(sid) { return viewOf(sid).st; }
  /* ---------- parcours à la carte (gs-carte.js) : activités insérées par l’enseignant dans la boucle de l’étape ----------
     carteNow = ce que l’élève doit faire maintenant : { ins } une activité insérée à cet endroit, { suite } GS terminé et des activités
     autonomes restent à poursuivre, null = les lettres comme d’habitude. Les moteurs sont ceux du Zoo (ctx().carte.play) : rien n’est copié. */
  var CARTE_SAY = { debut: "Tu vas écouter un mot et trouver ce qui commence par le même son.", fin: "Tu vas écouter un mot et trouver l’image qui finit par le même son.",
    infer: "Tu vas écouter des petites histoires et répondre à une question.", phono: "Tu vas trouver les images où tu entends le son.", ductus: "Tu vas apprendre à tracer une lettre en écriture attachée.",
    read: "Tu vas lire pendant une minute.", write: "Tu vas écouter et écrire avec les lettres.", maths: "Tu vas faire un exercice de maths, puis tu reviendras ici.", listen: "Tu vas écouter et retrouver ce que tu entends.",
    phonogs: "Tu vas trouver les images où tu entends le son.", syll: "Tu vas écouter des mots et compter leurs syllabes.", trouve: "Tu vas écouter un mot et trouver où tu entends le son.", trois: "Tu vas retrouver une lettre dans toutes ses écritures.",
    compr: "Tu vas lire des mots et trouver leur image.", decomp: "Tu vas découper un mot et l’écrire.", vocab: "Tu vas apprendre des mots avec des images.", tuiles: "Tu vas toucher les bonnes tuiles.", lettres: "Tu vas revoir des lettres et des sons que tu connais déjà." };
  function carteNow(sid) {
    var C = ctx(), list = K && C.carte ? C.carte.list(sid) : [];
    if (!list.length) return null;
    var P = carteProg(sid), cf = C.carte.cfg(), E = carteE(sid), RP = placeOf(sid), R = K.route(pathFull(sid), mine(sid).lecture, list, P, cf, E, RP);
    if (R.cur >= 0) return R.seq[R.cur].t === "ins" ? { ins: R.seq[R.cur] } : null;
    var S = K.suite(list, P, cf, E, mine(sid).suite, RP);
    return S.length ? { suite: S } : null;
  }
  /* ce que l’activité insérée va jouer : moteur, clé du passage, lettres ; mark = noter l’activité jouée dans « À poursuivre » (tour de rôle) */
  var carteRun = null;   /* dernier exercice lancé : { sid, act, key, unit } (pour sortir une unité « à refaire » de la liste quand elle est rejouée) */
  function carteUnit(t, pal) {
    /* unité à jouer : imposée au moteur quand l’activité a un placement (sinon le moteur choisit comme avant) ; J’entends : toujours (le son) */
    if (!pal) return t;
    var q = pal.list[pal.next]; t.unit = q.k;
    if (t.act === "phono") t.sound = q.k;
    if (!pal.placed) return t;
    if (t.act === "debut" || t.act === "fin") t.lvl = q.lvl;
    else if (t.act === "infer") {
      var I = ctx().carte.engines().infer, res = (ctx().carte.prog(t.sid).infer || {}).res || {}, ids = I.serie(pal.next), fresh = ids.filter(function (id) { return res[id] == null; });
      t.ids = q.redo || !fresh.length ? ids : fresh;
    }
    return t;
  }
  function carteTarget(sid, now, mark) {
    var t;
    if (now.ins) { t = carteUnit({ sid: sid, act: now.ins.ins.act, key: now.ins.s.key, letters: now.ins.s.letters || null, count: now.ins.s.count || 0, need: now.ins.s.need || 1 }, now.ins.s.pal); if (now.ins.ins.words) { t.words = now.ins.ins.words; t.good = now.ins.ins.good; } }
    else {
      var o = now.suite[0];
      if (mark) mine(sid).suite = o.act;
      t = carteUnit({ sid: sid, act: o.act, key: "gs:+:" + (o.pal.next + 1), letters: o.letters, count: 0, need: 1 }, o.pal);
    }
    if (mark) carteRun = { sid: sid, act: t.act, key: t.key, unit: t.unit || null };
    return t;
  }
  /* fin d’un exercice d’une activité insérée (appelée par les moteurs du Zoo et par la simulation) : compte le tour (n exercices par tour)
     et sort l’unité rejouée de la liste « à refaire ». Le moteur a déjà rangé sa propre réussite ; l’enregistrement est fait par le moteur. */
  function carteEnd(sid, act, key, ok) {
    var C = ctx(), G = mine(sid), P = carteProg(sid), M, list = C.carte.list(sid), id = String(key).split(":")[2], n = 1;
    list.forEach(function (x) { if (x.id === id && x.act === act) n = x.n || 1; });
    if (act === "phono" || K.gen(act)) M = carteMine(sid); else M = K.passM(act, P);
    /* Tuiles et révision des lettres : la réussite n’a pas d’autre mémoire que celle-ci (jamais notée sans série réussie) */
    if (ok && (act === "tuiles" || (act === "lettres" && !Rv) || act === "syll" || act === "trouve" || act === "trois") && carteRun && carteRun.sid === sid && carteRun.act === act && carteRun.key === key && carteRun.unit) {
      M.did = M.did || {}; M.did[act] = M.did[act] || {}; if (!M.did[act][carteRun.unit]) M.did[act][carteRun.unit] = Date.now();
    }
    if (carteRun && carteRun.sid === sid && carteRun.act === act && carteRun.key === key && carteRun.unit && G.place && (ok || act === "infer" || act === "ductus")) K.unitCommit(G.place, act, carteRun.unit);
    /* révision programmée d’une étape réglée : notée sur l’étape d’origine, elle ne compte dans aucun tour de boucle */
    if (carteRun && carteRun.rev && carteRun.sid === sid && carteRun.act === act && carteRun.key === key) { var rv0 = carteRun.rev; carteRun.rev = null; if (E && etBankRecord(sid, rv0, ok, Date.now())) C.save(); return; }
    if (!M) return;
    var rp = placeOf(sid), pal = K.paliers(act, carteProg(sid), C.carte.cfg(), carteE(sid), rp && rp.acts ? rp.acts[act] : null);
    window.ZooProg.passAdd(M, key, n, pal.left);
  }
  function cartePlay(sid, now) {
    var C = ctx(), t = carteTarget(sid, now, true);
    if (now.suite) C.save();
    if (t.act === "lettres") { carteRevise(sid, t); return; }
    if (t.act === "trois") { var tu = null; (carteE(sid).units.trois || []).forEach(function (u) { if (u.k === t.unit) tu = u; }); t.trois = tu; t.ev = (carteMine(sid).ev || {})[t.unit] || null; }
    C.carte.play(sid, t.act, t.key, t.letters, t);
  }
  /* ce que l’accueil propose maintenant : une seule décision, lue par l’accueil et par la simulation pas à pas de l’enseignant
     t = diag (défi des lettres) | wheel | rituel (comptine) | ins | suite (activité insérée) | free (tout est validé) | item (série de lettres) */
  function nowOf(sid) {
    var C = ctx(), G = mine(sid); etSync(sid);
    var V = viewOf(sid), items = V.items, i = etPick(sid, V, D.pathCurrent(V.st, items)), wheels = C.data.reward ? C.pendingWheels(sid).length : 0, custom = !!selected(sid), first = !custom && !G.rituel.lecture, testing = !custom && diagnosticNeeded(G);
    var rev = !testing && !wheels && !first ? etRev(sid) : null;   /* révision programmée due à cette séance : avant la suite, une seule fois */
    var now = !testing && !wheels && !first && !rev ? carteNow(sid) : null;
    return { items: items, i: i, wheels: wheels, custom: custom, first: first, testing: testing, now: now, rev: rev, t: testing ? "diag" : wheels ? "wheel" : first ? "rituel" : rev ? "rev" : now ? (now.ins ? "ins" : "suite") : i < 0 ? "free" : "item" };
  }
  /* fin d’une série de lettres : la règle de validation (ZooGSData.record) et le journal ; partagé par la vraie fin de série et la simulation */
  function seriesRecord(sid, run, now) {
    if (run.plan && E) return etRecord(sid, run, now);
    var G = mine(sid), comp = run.comp, V = viewOf(sid), list = V.items.filter(function (item) { return item.comp === comp; }).map(function (item) { return item.step; }), c = cfg();
    var res = run.free ? { ok: run.good * 100 >= (run.pv && run.step.seuil ? run.step.seuil : c[comp].seuil) * run.qs.length, validated: false } : D.record(V.st[comp], list, c, comp, run.good, run.qs.length, run.aid, now);
    if (E) E.tick(G.etapes, etToday());   /* toute série de lettres terminée fait exister la séance du jour (repère des révisions programmées) */
    if (V.placed && !run.free) K.pathCommit(G.lecture, V.st, comp, G.place && G.place.path);   /* placement : compteurs et validations reportés dans l’état réel ; étape « à refaire » revalidée = sortie de la liste */
    G.series.push({ id: run.id, c: comp, k: run.step.key, q: run.qs.length, g: run.good, th: c[comp].seuil, aid: run.aid, ts: now, ok: res.ok, a: run.answers.join(" ") });
    revFeed(sid);   /* « Je révise » : les réponses de la série sont comptées par cible avant que le journal n’oublie les plus anciennes */
    G.series = G.series.slice(-60);
    if (G.diagnostic.done && !selected(sid)) G.diagnostic.check = true;
    return res;
  }
  /* ----- simulation pas à pas de l’enseignant (zoo-connecte.html en aperçu, ZooSim) : rien n’est gardé, ni roue ni récompense ----- */
  function simState(sid) {
    var n = nowOf(sid), G = mine(sid), o = { t: n.t, group: null }, C = ctx();
    if (K && n.items.length) { try { o.group = K.route(pathFull(sid), G.lecture, C.carte ? C.carte.list(sid) : [], carteProg(sid), C.carte.cfg(), carteE(sid), placeOf(sid)).gid || null; } catch (e) {} }
    if (n.t === "diag") { o.btn = "🔤 Le défi des lettres"; o.sub = "26 lettres, une fois chacune"; }
    else if (n.t === "wheel") o.btn = "🎡 Lance ta roue !";
    else if (n.t === "rituel") { o.btn = "🎵 La comptine des lettres"; o.sub = "écoutée, passée ou « Plus tard »"; }
    else if (n.t === "ins" || n.t === "suite") { var t = carteTarget(sid, n.now, false), I = K.INFO[t.act]; o.act = t.act; o.btn = I.icon + " " + (I.badge ? I.badge + " · " : "") + I.name; o.sub = n.t === "suite" ? "à poursuivre : parcours GS terminé" : "activité insérée dans la boucle" + (t.need > 1 ? " · exercice " + (t.count + 1) + " sur " + t.need : ""); o.letters = t.letters || null; o.unit = t.unit || null; }
    else if (n.t === "rev" && n.rev.bank) { var bi = K.INFO[n.rev.bank.act]; o.act = n.rev.bank.act; o.btn = "🔁 " + bi.icon + " " + bi.name; o.sub = "révision programmée · lettres " + n.rev.P.letters.join(" "); o.letters = n.rev.bank.letters || null; o.unit = n.rev.bank.unit || null; }
    else if (n.t === "rev") { o.comp = n.rev.comp; o.key = n.rev.step.key; o.btn = "🔁 Je revois mes lettres"; o.sub = "révision programmée · " + D.COMP[n.rev.comp].court + " · " + n.rev.step.targets.join(" "); }
    else if (n.t === "item") {
      var it = n.items[n.i], st = lecOf(sid)[it.comp], c = cfg()[it.comp], ex = it.step.plan ? etItem(sid, it.step) : null;
      o.comp = it.comp; o.key = it.step.key; o.btn = "🔤 Je joue avec les lettres"; o.sub = D.COMP[it.comp].court + " · " + it.step.targets.join(" ");
      if (it.step.plan) { o.aid = !!(ex && ex.aid); o.stars = { have: ex ? ex.ok : 0, need: it.step.need, seuil: it.step.seuil }; }
      else { o.aid = !!st.aid; o.stars = { have: st.ok, need: c.series, seuil: c.seuil }; }
      o.review = !n.custom && !!G.diagnostic.check && Object.keys(G.diagnostic.answers).some(function (L) { return G.diagnostic.answers[L] === 1; });
    }
    return o;
  }
  function simStep(sid, ok) {
    var C = ctx(), n = nowOf(sid), G = mine(sid);
    if (n.t === "diag") { Object.keys(D.LETTER_SAY).forEach(function (L) { if (!Object.prototype.hasOwnProperty.call(G.diagnostic.answers, L)) G.diagnostic.answers[L] = ok ? 1 : 0; }); G.diagnostic.done = true; G.diagnostic.check = true; }
    else if (n.t === "wheel") C.data.wheels = C.data.wheels.filter(function (w) { return w.sid !== sid; });
    else if (n.t === "rituel") G.rituel.lecture = Date.now();
    else if (n.t === "ins" || n.t === "suite") return carteTarget(sid, n.now, true);
    else if (n.t === "rev" && n.rev.bank) etBankRecord(sid, n.rev.bank.rev, ok, Date.now());
    else if (n.t === "rev") seriesRecord(sid, { comp: n.rev.comp, step: n.rev.step, plan: n.rev.step.plan, free: false, aid: false, good: ok ? 10 : 0, qs: { length: 10 }, id: "sim" + G.series.length, answers: [] }, Date.now());
    else if (n.t === "item") { var it = n.items[n.i], ex = it.step.plan ? etItem(sid, it.step) : null; seriesRecord(sid, { comp: it.comp, step: it.step, plan: it.step.plan || null, free: false, aid: it.step.plan ? !!(ex && ex.aid) : !!lecOf(sid)[it.comp].aid, good: ok ? 10 : 0, qs: { length: 10 }, id: "sim" + G.series.length, answers: [] }, Date.now()); }
    applyPath(sid);
    return null;
  }
  function diagnosticNeeded(G) {
    return !G.diagnostic.done && (Object.keys(G.diagnostic.answers).length || !G.series.length && !G.rituel.lecture);
  }
  function diagnostic(sid, review, gesture) {
    var C = ctx(), G = mine(sid);
    var letters = Object.keys(D.LETTER_SAY).filter(function (L) {
      return review ? G.diagnostic.answers[L] === 1 : !Object.prototype.hasOwnProperty.call(G.diagnostic.answers,L);
    });
    if (!letters.length && review) { G.diagnostic.check = false; return false; }
    R = { diagnostic: true, sid: sid, review: review, letters: letters, gesture: gesture };
    audioLoad(); C.goTo("gs"); return true;
  }
  function diagnosticStars(card, count, happy) {
    var C = ctx(), row = C.el("div", "gs-defi-stars");
    row.setAttribute("role", "img"); row.setAttribute("aria-label", count + (count === 1 ? " étoile sur 5" : " étoiles sur 5"));
    row.appendChild(C.el("span", "gs-defi-pet", happy ? "😺" : "🐱"));
    for (var i = 0; i < 5; i++) row.appendChild(C.el("span", i < count ? "lit" : "", i < count ? "★" : "☆"));
    card.appendChild(row);
  }
  function diagnosticChest(body, run, d) {
    var C = ctx(), card = C.el("div", "card listen-card gs-defi-chest"), opened = false;
    card.appendChild(C.el("h2", "", "Un coffre pour tes cinq étoiles !"));
    var icon = C.el("div", "gs-chest-icon", "🎁"); icon.setAttribute("aria-hidden", "true"); card.appendChild(icon);
    diagnosticStars(card, 5, true);
    var msg = C.el("p", "instruction"); msg.setAttribute("role", "status"); card.appendChild(msg);
    var action = C.el("button", "primary big-btn go-next", "Ouvrir le coffre"); action.type = "button";
    action.onclick = function () {
      if (R !== run) return;
      if (opened) { diagnosticQuestion(true); return; }
      opened = true; d.chests++;
      if (C.home) {   /* Mode Maison : un encouragement, pas de pièce */
        C.save(); C.sfxGood();
        icon.textContent = "🌟"; msg.textContent = C.homeCheer(); action.textContent = "Continuer";
        return;
      }
      C.data.coins[run.sid] = (C.data.coins[run.sid] || 0) + 1;
      C.save(); C.renderPanels(); C.sfxGood();
      icon.textContent = "🪙"; msg.textContent = "Tu as gagné 1 pièce d’or !"; action.textContent = "Continuer";
    };
    var pause = C.el("button", "secondary", "Faire une pause"); pause.type = "button";
    pause.onclick = function () { stop(); C.goTo("home"); };
    card.appendChild(action); card.appendChild(pause); body.appendChild(card);
  }
  function diagnosticEffect(body, button, good, rect) {
    var C = ctx(), tile = C.el("div", "gs-let gs-defi-effect " + (good ? "pop" : "fade"), good ? "✦" : button.textContent);
    tile.setAttribute("aria-hidden", "true");
    tile.style.top = rect.top + "px"; tile.style.left = rect.left + "px";
    tile.style.width = rect.width + "px"; tile.style.height = rect.height + "px";
    body.appendChild(tile);
    later(function () { tile.remove(); }, 340);
  }
  function diagnosticQuestion(gesture) {
    var C = ctx(), run = R, sid = run.sid, G = mine(sid), d = G.diagnostic, body = C.$("gs-body");
    clear(); body.innerHTML = "";
    var correct = Object.keys(d.answers).filter(function (letter) { return d.answers[letter] > 0; }).length;
    if (!run.review && C.data.reward && Math.floor(correct / 5) > d.chests) {
      diagnosticChest(body, run, d);
      return;
    }
    if (!run.letters.length) {
      R = null; d.done = true; d.check = true;
      var wheel = C.data.reward && G.rw.indexOf("diagnostic") < 0;
      if (wheel) {
        G.rw.push("diagnostic"); G.rw = G.rw.slice(-100);
        C.data.wheels.push({id:"gs:diagnostic:" + sid, sid:sid, ts:Date.now()});
      }
      C.save(); C.renderPanels(); C.listenFocus(false);
      var done = C.el("div","card listen-card");
      done.appendChild(C.el("h2","","Bravo, tu as fait le défi des lettres !"));
      if (C.showEarnedWheel(sid, wheel, "Bravo pour ton défi des lettres !")) return;
      var next = C.el("button","primary big-btn go-next","Continuer");
      next.type = "button";
      next.onclick = function () { C.goTo("home"); };
      done.appendChild(next); body.appendChild(done);
      C.listenSpeak("Bravo pour ton effort !");
      return;
    }
    var card = C.el("div","card listen-card"), top = C.el("div","listen-top"), L = run.letters[Math.floor(Math.random()*run.letters.length)];
    run.target = L;
    var q = D.diagnosticQuestion(L), replied = false;
    top.appendChild(C.el("span","listen-count",run.review ? "Une lettre à revoir" : (Object.keys(d.answers).length + 1) + " sur " + Object.keys(D.LETTER_SAY).length));
    var stopBtn = C.el("button","secondary","Faire une pause"); stopBtn.type = "button";
    stopBtn.onclick = function () { stop(); C.goTo("home"); }; top.appendChild(stopBtn); card.appendChild(top);
    if (!run.review && C.data.reward) diagnosticStars(card, correct % 5, run.happy);
    var listen = C.el("button","listen-play","🔊 Écouter"); listen.type = "button";
    function prompt(gesture) {
      if (R !== run || replied) return;
      sayAll.tok = null;
      var text = "Touche la lettre " + D.LETTER_SAY[L] + ".";
      if (A.ok) sayAll([["c:touche", "Touche la lettre"], letterPart(L)], null, gesture);
      else {
        audioStop();
        // Une seule phrase, appelée pendant le toucher si le fichier audio charge encore.
        C.listenSpeak(text, null, gesture);
      }
    }
    listen.onclick = function () { prompt(true); }; card.appendChild(listen);
    card.appendChild(C.el("p","instruction","Touche la lettre que tu entends."));
    var grid = C.el("div","gs-grid"), skip = C.el("button","secondary","Je ne sais pas"); skip.type = "button";
    function answer(good, button) {
      if (replied || R !== run || Date.now() < (run.nextAt || 0)) return;
      var rect = button && button.getBoundingClientRect();
      replied = true; clear(); sayAll.tok = null; audioStop(); C.listenStopVoice();
      d.answers[L] = good ? (run.review ? 2 : 1) : 0;
      if (run.review) {
        d.check = false; R = null;
        if (!good) {
          G.lecture.cap.ok = 0; G.lecture.cap.ko = 0; G.lecture.cap.aid = false;
        }
        C.save(); start(sid); return;
      }
      run.letters.splice(run.letters.indexOf(L),1);
      C.save();
      run.happy = good;
      if (button) run.nextAt = Date.now() + 280;
      if (good) C.diagnosticPop();
      diagnosticQuestion(true);
      if (rect) diagnosticEffect(body, button, good, rect);
    }
    q.opts.forEach(function (letter) { var b = letBtn(letter,"cap"); b.onclick = function () { answer(letter === L, b); }; grid.appendChild(b); });
    skip.onclick = function () { answer(false); };
    card.appendChild(grid); card.appendChild(skip); body.appendChild(card);
    if (gesture) prompt(true); else later(function () { prompt(false); }, 120);
  }
  /* ---------- accueil GS : une seule grande action ---------- */
  function home(body, sid, st, assignedGraph) {
    var C = ctx(), G = mine(sid), N = nowOf(sid), items = N.items, i = N.i, wheels = N.wheels, first = N.first, testing = N.testing;
    css(); audioLoad();
    var card = C.el("div", "card home-hero");
    card.appendChild(C.el("h2", "", "Bonjour " + st.name + " !"));
    var key, text, btn, go, now = N.now, act = now ? (now.ins ? now.ins.ins.act : now.suite[0].act) : null, info = act ? K.INFO[act] : null;
    if (testing) { audioLoad(); btn = "🔤 Le défi des lettres"; key = null; text = "Écoute le nom de la lettre, puis touche-la."; go = function () { diagnostic(sid, false, true); }; }
    else if (wheels) { btn = "🎡 Lance ta roue !"; key = "c:roue"; text = "Une roue t’attend. Touche le gros bouton pour la lancer."; go = function () { C.openWheel(sid); }; }
    else if (first) { btn = "🎵 La comptine des lettres"; key = "c:rituel"; text = "D’abord, écoute la comptine des lettres. Touche le gros bouton."; go = function () { rituel(sid); }; }
    else if (N.rev && N.rev.bank) { var bi = K.INFO[N.rev.bank.act]; btn = "🔁 " + bi.icon + " " + bi.name; key = null; text = "On revoit ce que tu as appris. " + CARTE_SAY[N.rev.bank.act] + " Touche le gros bouton."; go = function () { start(sid); }; }
    else if (N.rev) { btn = "🔁 Je revois mes lettres"; key = null; text = "Tu vas revoir des lettres. Touche le gros bouton."; go = function () { start(sid); }; }
    else if (now) { btn = info.icon + " " + (info.badge ? info.badge + " · " : "") + info.name; key = null; text = (now.suite ? "Bravo, tu connais toutes les lettres ! " : "") + CARTE_SAY[act] + " Touche le gros bouton."; go = function () { cartePlay(sid, now); }; }
    else if (i < 0) { btn = "🔤 Je m’entraîne avec les lettres"; key = "c:fini"; text = "Bravo, tu connais toutes les lettres ! Tu peux t’entraîner encore."; go = function () { start(sid); }; }
    else { btn = "🔤 Je joue avec les lettres"; key = "c:mission"; text = "Ta mission : " + D.COMP[items[i].comp].mission + ". Touche le gros bouton."; go = function () { start(sid); }; }
    if (assignedGraph) {   /* exercice ponctuel choisi : le parcours GS garde son propre état */
      btn = assignedGraph.label; key = null;
      text = "Ton maître ou ta maîtresse t’a donné un motif à tracer.";
      go = assignedGraph.go;
    }
    card.appendChild(C.el("p", "instruction", assignedGraph ? "Ma mission : tracer des motifs" : testing ? "Ma mission : le défi des lettres" : N.rev && !wheels && !first ? (N.rev.bank ? (N.rev.bank.act === "lettres" ? "Ma mission : je révise" : "Ma mission : revoir « " + K.INFO[N.rev.bank.act].name + " »") : "Ma mission : revoir mes lettres") : now && now.ins ? "Ma mission : " + info.name.charAt(0).toLowerCase() + info.name.slice(1) : now ? "⭐ À poursuivre : " + info.name.charAt(0).toLowerCase() + info.name.slice(1) : i < 0 ? "Tu connais toutes les lettres ! ⭐" : "Ma mission : " + D.COMP[items[i].comp].mission));
    var b = C.el("button", "primary big-btn go-next" + (assignedGraph ? " home-next" : ""), btn); b.type = "button";
    b.addEventListener("click", function () { C.listenStopVoice(); audioStop(); go(); });
    var hear = C.el("button", "listen-play", "🔊"); hear.type = "button"; hear.setAttribute("aria-label", "Écouter la consigne");
    hear.addEventListener("click", function () { if (testing) C.listenSpeak(text, null, true); else C.listenSpeak("Bonjour " + st.name + " !", function () { say(key, text); }); });
    var row = C.el("div", "row"); row.appendChild(b); row.appendChild(hear);
    card.appendChild(row);
    var small = C.el("div", "gs-small");
    if (!testing && first && !wheels) { var skip = C.el("button", "secondary", "Plus tard"); skip.type = "button"; skip.addEventListener("click", function () { G.rituel.lecture = Date.now(); C.save(); C.goTo("home"); }); small.appendChild(skip); }
    else if (!testing && !first) { var rb = C.el("button", "secondary", "🎵 La comptine des lettres"); rb.type = "button"; rb.addEventListener("click", function () { rituel(sid); }); small.appendChild(rb); }
    if (now && now.suite) {   /* GS terminé : la suite est annoncée, les lettres restent en entraînement libre (le parcours GS n’est pas rouvert) */
      if (now.suite.length > 1) card.appendChild(C.el("div", "gs-next", "Ensuite : " + now.suite.slice(1).map(function (o) { return K.INFO[o.act].icon + " " + K.INFO[o.act].name; }).join(", ")));
      var fb = C.el("button", "secondary", "🔤 Je m’entraîne avec les lettres"); fb.type = "button"; fb.addEventListener("click", function () { C.listenStopVoice(); audioStop(); start(sid, true); }); small.appendChild(fb);
    }
    if (small.children.length) card.appendChild(small);
    body.appendChild(card);
  }
  /* ---------- rituel : comptine des lettres (≈ 25 s, facultative après la 1re fois, ne valide rien, pas de roue) ---------- */
  function rituel(sid) { R = { rituel: true, sid: sid }; ctx().goTo("gs"); }
  function renderRituel() {
    var C = ctx(), body = C.$("gs-body"), G = mine(R.sid), letters = Object.keys(D.LETTER_SAY), k = 0, run = R;
    body.innerHTML = "";
    var card = C.el("div", "card listen-card");
    card.appendChild(C.el("h2", "", "🎵 La comptine des lettres"));
    var big = C.el("div", "gs-demo", "A"), strip = C.el("div", "gs-abc"), cells = [];
    letters.forEach(function (L) { var c = C.el("span", "", L); cells.push(c); strip.appendChild(c); });
    card.appendChild(big); card.appendChild(strip);
    var main = C.el("button", "primary big-btn go-next", "▶ J’écoute"); main.type = "button";
    var small = C.el("div", "gs-small"), skip = C.el("button", "secondary", "Passer ⏭"); skip.type = "button";
    skip.addEventListener("click", function () { finish(); });
    small.appendChild(skip);
    card.appendChild(main); card.appendChild(small);
    body.appendChild(card);
    function finish() {
      if (R !== run) return;
      clear(); sayAll.tok = null; audioStop(); C.listenStopVoice();
      G.rituel.lecture = Date.now(); C.save();
      cells.forEach(function (c) { c.className = "seen"; });
      main.textContent = run.pv ? "Terminer l’aperçu" : "🔤 Je joue avec les lettres"; main.hidden = false; main.onclick = function () { if (run.pv) C.goTo("home"); else start(run.sid); };
      skip.textContent = "🔁 Encore"; skip.onclick = function () { if (run.pv) previewSpecial(run.sid, "comptine"); else rituel(run.sid); };
      say("c:alphafin", "Bravo ! Tu as écouté toutes les lettres.");
    }
    function next() {
      if (R !== run) return;
      if (k >= letters.length) { later(finish, 500); return; }
      var L = letters[k];
      if (k) cells[k - 1].className = "seen";
      cells[k].className = "now"; big.textContent = L; k++;
      say("L:" + L, D.LETTER_SAY[L], function () { later(next, 260); });
    }
    main.onclick = function () { main.hidden = true; say("c:alpha", "Écoute la comptine des lettres !", function () { later(next, 300); }); };
  }
  /* ---------- une série ---------- */
  function start(sid, libre) {
    var C = ctx(), G = mine(sid);
    if (!selected(sid) && diagnosticNeeded(G)) { diagnostic(sid, false, true); return; }
    if (!selected(sid) && G.diagnostic.check && diagnostic(sid, true, true)) return;
    /* à la carte : une activité insérée à cet endroit passe par son moteur ; GS terminé avec des activités à poursuivre → accueil (sauf entraînement libre demandé) */
    etSync(sid);
    /* révision programmée due à cette séance (réglage des étapes) : une série, une seule fois, puis la suite quel que soit le résultat */
    var rv = libre ? null : etRev(sid);
    if (rv && rv.bank) { etBankPlay(sid, rv.bank); return; }
    if (rv) {
      var sr = D.buildSeries(rv.step, cfg(), rv.comp, false);
      R = { sid: sid, comp: rv.comp, K: D.COMP[rv.comp], step: rv.step, plan: rv.step.plan, free: false, aid: false, qs: sr.qs, n: 0, good: 0, answers: [], id: C.uid() };
      audioLoad(); C.goTo("gs"); return;
    }
    var now = libre ? null : carteNow(sid);
    if (now && now.ins) { cartePlay(sid, now); return; }
    if (now) { C.goTo("home"); return; }
    var V0 = viewOf(sid), items = V0.items, i = etPick(sid, V0, D.pathCurrent(V0.st, items)), free = i < 0;
    if (!items.length) { var st = C.studentById(sid); items = D.path(cfg(), st ? st.name : "", null, selected(sid)); }
    if (!items.length) return;
    var it = free ? items[Math.floor(Math.random() * items.length)] : items[i], comp = it.comp, step = it.step, ex = step.plan && E ? etItem(sid, step) : null;   /* tout validé : entraînement libre sur une étape au hasard */
    var aid = !free && (step.plan ? !!(ex && ex.aid) : V0.st[comp].aid);
    var s = D.buildSeries(step, cfg(), comp, aid);
    R = { sid: sid, comp: comp, K: D.COMP[comp], step: step, plan: step.plan || null, free: free, aid: aid, qs: s.qs, n: 0, good: 0, answers: [], id: C.uid() };
    audioLoad();
    C.goTo("gs");
  }
  /* Exercice HORS CLASSE (15/12/2026) : une série d’un palier précis d’une activité des lettres, choisie par l’enseignant.
     Entraînement libre : aucune étape GS n’est validée, ni étoile ni roue ; la fin déclare seulement « fait » (ctx().outMark). */
  function outStep(sid, comp, key) {
    if (!D.COMP[comp]) return null;
    var st = ctx().studentById(sid), list = D.steps(comp, cfg(), st ? st.name : "");
    for (var i = 0; i < list.length; i++) if (list[i].key === key) return list[i];
    var hit = null;   /* palier d’une étape réglée */
    D.etapeAll(cfg(), st ? st.name : "").forEach(function (P) { P.items.forEach(function (x) { if (!hit && x.comp === comp && x.step.key === key) hit = x.step; }); });
    return hit;
  }
  function outHas(sid, comp, key) { try { return !!outStep(sid, comp, key); } catch (e) { return false; } }
  function out(sid, comp, key) {
    var step = outStep(sid, comp, key);
    if (!step) { ctx().goTo("home"); return; }
    var s = D.buildSeries(step, cfg(), comp, false);
    R = { sid: sid, comp: comp, K: D.COMP[comp], step: step, free: true, out: true, aid: false, qs: s.qs, n: 0, good: 0, answers: [], id: ctx().uid() };
    audioLoad(); ctx().goTo("gs");
  }
  /* « Je révise » (25/12/2026) : série adaptée à CET élève (gs-revise.js), lancée par un tour de la boucle ou par une révision programmée.
     Entraînement libre : rien n’est validé ni retiré dans le parcours ; les réponses sont rangées à part (progress.gs.rev) ; la fin compte
     l’exercice dans le tour, réussi ou non (carteEnd) : la révision ne bloque jamais la suite. t.words / t.good = série réglée dans une étape. */
  function carteRevise(sid, t) {
    var C = ctx(), c = cfg();
    if (!Rv) { C.goTo("home"); return; }
    revFeed(sid);
    var G = mine(sid), all = Rv.targets(revInput(sid, null, G.rev)), q = t.words ? Rv.qClean(t.words) : c.revise.q;
    var P = Rv.pick(all, { q: q, day: Rv.dayOf(Date.now()), focus: t.focus }), qs = Rv.build(P.list, D, c, C.carte.engines().exo);
    if (qs.length < Rv.MIN_T) { C.goTo("home"); return; }
    R = { sid: sid, revise: true, free: true, carte: t.key, aid: false, qs: qs, need: Rv.needOf(qs.length, t.words && qs.length === q ? t.good : 0), n: 0, good: 0, answers: [], res: [], id: C.uid() };
    audioLoad(); C.goTo("gs");
  }
  /* Aperçu enseignant (Pédagogie › Visualiser) : une série de la 1re étape de l'activité, en entraînement libre (rien n'est validé ni enregistré) */
  function preview(sid, comp) {
    var items = pathOf(sid, true).filter(function (x) { return x.comp === comp; });
    if (!items.length) return false;
    var it = items[0], s = D.buildSeries(it.step, cfg(), comp, false);
    R = { sid: sid, comp: comp, K: D.COMP[comp], step: it.step, free: true, aid: false, qs: s.qs, n: 0, good: 0, answers: [], id: ctx().uid() };
    audioLoad(); ctx().goTo("gs"); return true;
  }
  /* Aperçu enseignant d’UN palier d’une étape réglée (Catalogue › « ▶ Essayer ») : lettres, choix, questions et seuil de la ligne ;
     prenom = prénom de démonstration (étape du prénom) ou vide (groupe entier). Entraînement libre : rien n’est validé ni enregistré. */
  function previewItem(sid, key, id, prenom) {
    var hit = null;
    if (!E) return false;
    D.etapeAll(cfg(), prenom || "").forEach(function (P) { if (P.key === key) P.items.forEach(function (x) { if (!hit && x.item.id === id) hit = x; }); });
    if (!hit) return false;
    var s = D.buildSeries(hit.step, cfg(), hit.comp, false);
    R = { sid: sid, comp: hit.comp, K: D.COMP[hit.comp], step: hit.step, free: true, pv: true, aid: false, qs: s.qs, n: 0, good: 0, answers: [], id: ctx().uid() };
    audioLoad(); ctx().goTo("gs"); return true;
  }
  /* Aperçu enseignant du défi des lettres ou de la comptine (Catalogue › index › « ▶ Essayer ») : élève de démonstration sans progression,
     le vrai écran ; rien n’est enregistré (page d’aperçu sans compte), la fin ramène au message de fin d’aperçu. */
  function previewSpecial(sid, kind, opt) {
    if (kind === "comptine") { R = { rituel: true, sid: sid, pv: true }; audioLoad(); ctx().goTo("gs"); return true; }
    if (kind === "defi") return diagnostic(sid, false, false);
    if (kind === "revise" && Rv) {   /* « Je révise » : élève de démonstration fictif (gs-revise.js › demo), vraies questions, rien n’est gardé */
      var c = cfg(), eg = ctx().carte.engines(), pq = opt && opt.words ? Rv.qClean(opt.words) : c.revise.q, P = Rv.pick(Rv.demo(D, c, eg.sounds), { q: pq }), qs = Rv.build(P.list, D, c, eg.exo);
      if (qs.length < Rv.MIN_T) return false;
      R = { sid: sid, revise: true, free: true, pv: true, carte: "gs:apercu:0", aid: false, qs: qs, need: Rv.needOf(qs.length, opt && qs.length === pq ? opt.good : 0), n: 0, good: 0, answers: [], res: [], id: ctx().uid() };
      audioLoad(); ctx().goTo("gs"); return true;
    }
    return false;
  }
  function render() {
    var C = ctx(); clear(); css();
    if (!R && window.ZooGSCahierUI && ZooGSCahierUI.running()) { ZooGSCahierUI.render(); return; }   /* activités du cahier GS (gs-cahier-ui.js) : même écran */
    if (!R) { C.goTo("home"); return; }
    if (R.rituel) { renderRituel(); return; }
    if (R.diagnostic) { var gesture = R.gesture; R.gesture = false; C.listenFocus(true); diagnosticQuestion(gesture); return; }
    C.listenFocus(true);
    if (R.aid && !R.demoDone) { demo(); return; }
    question();
  }
  /* Aide : démonstration guidée des lettres du palier avant la série */
  function demo() {
    var C = ctx(), body = C.$("gs-body"), k = 0, K = R.K, letters = K.act === "ordre" ? R.qs[0].seq : R.step.targets, run = R;
    body.innerHTML = "";
    var card = C.el("div", "card listen-card");
    card.appendChild(C.el("h2", "", "Regarde et écoute 👀"));
    var big = C.el("div", K.act === "assoc" ? "gs-pair" : "gs-demo w-" + (K.w || "cap"), ""), strip = null, cells = {};
    card.appendChild(big);
    if (K.act === "ordre") {   /* l'alphabet en bande, les lettres de la série s'allument dans l'ordre */
      strip = C.el("div", "gs-abc"); Object.keys(D.LETTER_SAY).forEach(function (L) { cells[L] = C.el("span", "", L); strip.appendChild(cells[L]); }); card.appendChild(strip);
    }
    var skip = C.el("button", "primary big-btn go-next", "▶ À moi de jouer"); skip.type = "button";
    skip.addEventListener("click", function () { clear(); sayAll.tok = null; audioStop(); C.listenStopVoice(); R.demoDone = true; question(); });
    card.appendChild(skip);
    body.appendChild(card);
    function next() {
      if (R !== run || R.demoDone) return;
      if (k >= letters.length) { R.demoDone = true; later(question, 600); return; }
      var L = letters[k++];
      if (K.act === "assoc") { big.innerHTML = ""; var a = C.el("span", "w-" + K.a, D.glyph(L, K.a)), b = C.el("span", "w-" + K.b, D.glyph(L, K.b)); big.appendChild(a); big.appendChild(C.el("i", "", "↔")); big.appendChild(b); }
      else big.textContent = D.glyph(L, K.w);
      if (strip) { Object.keys(cells).forEach(function (c) { if (cells[c].className === "now") cells[c].className = "seen"; }); cells[L].className = "now"; }
      say("L:" + L, D.LETTER_SAY[L], function () { later(next, 700); });
    }
    say("c:aide", "Je vais t’aider. Regarde bien les lettres et écoute leur nom.", function () { later(next, 400); });
  }
  function sayLetter(Q) {
    var K = Q.comp ? D.COMP[Q.comp] : R.K;
    if (K.act === "assoc") say("c:meme", "Touche la même lettre.");
    else if (K.act === "ordre") say("c:ordre", "Range les lettres dans l’ordre de l’alphabet.");
    else sayAll([["c:touche", "Touche la lettre"], letterPart(Q.t)]);
  }
  function question() {
    var C = ctx(), body = C.$("gs-body");
    if (R.n >= R.qs.length) { end(); return; }
    if (R.qs[R.n].son) { soundQuestion(); return; }
    if (!R.revise && R.K.act === "ordre") { orderQuestion(); return; }
    var Q = R.qs[R.n], total = R.qs.length, over = false, btns = [], born = Date.now();
    R.n++;
    body.innerHTML = "";
    var card = C.el("div", "card listen-card");
    var top = C.el("div", "listen-top");
    top.appendChild(C.el("span", "listen-count", R.n + " sur " + total));
    var quit = C.el("button", "secondary", "Arrêter"); quit.type = "button";
    quit.addEventListener("click", function () { C.quitAsk(card, R.n > 1, function () { stop(); C.goTo("home"); }); });
    top.appendChild(quit);
    card.appendChild(top);
    var bar = C.el("div", "listen-dots"); bar.setAttribute("aria-hidden", "true");
    for (var i = 0; i < total; i++) bar.appendChild(C.el("span", i < R.n - 1 ? "done" : (i === R.n - 1 ? "now" : ""), ""));
    card.appendChild(bar);
    var again = C.el("button", "listen-play", "🔊 Écouter"); again.type = "button";
    again.addEventListener("click", function () { sayLetter(Q); });
    card.appendChild(again);
    var K = Q.comp ? D.COMP[Q.comp] : R.K, wOpt = K.act === "assoc" ? (Q.dir ? K.a : K.b) : K.w;   /* « Je révise » : chaque question a sa compétence */
    if (K.act === "assoc") { var model = C.el("div", "gs-model"), mb = letBtn(Q.t, Q.dir ? K.b : K.a); mb.disabled = true; model.appendChild(mb); card.appendChild(model); }
    var grid = C.el("div", "gs-grid" + (Q.opts.length >= 5 ? " many" : ""));   /* 5 à 8 choix : boutons plus petits, 4 par ligne au plus */
    Q.opts.forEach(function (L) {
      var b = letBtn(L, wOpt);
      if (K.act === "assoc") b.setAttribute("aria-label", "Choix " + (Q.opts.indexOf(L) + 1));
      b.addEventListener("click", function () {
        if (over || (R.revise && Date.now() - born < 350)) return;   /* « Je révise » : le second toucher d’un double toucher sur le bouton de la mission ne répond pas à la place de l’élève */
        over = true; clear(); sayAll.tok = null; audioStop(); C.listenStopVoice();
        btns.forEach(function (x) { x.disabled = true; });
        var good = L === Q.t;
        R.answers.push(Q.t + (good ? "" : ">" + L)); if (R.res) R.res.push(good);
        if (good) { R.good++; b.classList.add("good"); if (C.data.sfx) C.sfxGood(); later(question, 900); }
        else { b.classList.add("bad"); if (C.data.sfx) C.sfxBad(); say("c:pas", "Ce n’est pas celle-là."); later(question, 1500); }   /* la bonne lettre n'est pas montrée */
      });
      btns.push(b); grid.appendChild(b);
    });
    card.appendChild(grid);
    body.appendChild(card);
    later(function () { sayLetter(Q); }, 300);
  }
  /* « Je révise » : question sur un son déjà travaillé. Mêmes images, mêmes pièges et même consigne que « J’entends un son dans un mot »
     (ZooExo.phonoBuild) ; comme dans « J’entends », la bonne image est montrée après une erreur. */
  function soundQuestion() {
    var C = ctx(), body = C.$("gs-body"), Q = R.qs[R.n], it = Q.item, total = R.qs.length, over = false, btns = [], run = R, tok = 0, born = Date.now();
    R.n++;
    body.innerHTML = "";
    var card = C.el("div", "card listen-card"), top = C.el("div", "listen-top");
    top.appendChild(C.el("span", "listen-count", R.n + " sur " + total));
    var quit = C.el("button", "secondary", "Arrêter"); quit.type = "button";
    quit.addEventListener("click", function () { C.quitAsk(card, R.n > 1, function () { stop(); C.goTo("home"); }); });
    top.appendChild(quit); card.appendChild(top);
    var bar = C.el("div", "listen-dots"); bar.setAttribute("aria-hidden", "true");
    for (var i = 0; i < total; i++) bar.appendChild(C.el("span", i < R.n - 1 ? "done" : (i === R.n - 1 ? "now" : ""), ""));
    card.appendChild(bar);
    function lit(k) { btns.forEach(function (b, j) { b.classList.toggle("lit", j === k); }); }
    function sound(done) { if (window.ZooAudio && ZooAudio.play(it.say, done)) return; C.listenSpeak(it.say, done); }
    /* « Écoute bien : on. Touche l’image où tu entends on. » puis le nom des trois images, chacune allumée à son tour */
    function speak() {
      var my = ++tok, k = 0, seq = [["Écoute bien", 0, -1, 550], [it.say, 1, -1, 350], ["Touche l’image où tu entends", 0, -1, 550], [it.say, 1, -1, 700]];
      it.opts.forEach(function (o, j) { seq.push([o[1], 0, j, 250]); });
      clear(); C.listenStopVoice();
      (function step() {
        if (R !== run || over || my !== tok || k >= seq.length) { if (my === tok) lit(-1); return; }
        var s = seq[k++], fin = false; lit(s[2]);
        function next() { if (fin) return; fin = true; if (my === tok) later(step, s[3]); }
        if (s[1]) sound(next); else C.listenSpeak(s[0], next);
      })();
    }
    var again = C.el("button", "listen-play", "🔊 Écouter"); again.type = "button";
    again.addEventListener("click", speak);
    card.appendChild(again);
    var msg = C.el("p", "instruction listen-msg", ""); msg.setAttribute("role", "status");
    msg.appendChild(document.createTextNode("Touche l’image où tu entends ")); msg.appendChild(C.el("b", "ph-son", it.show));
    card.appendChild(msg);
    var grid = C.el("div", "ph-grid");
    it.opts.forEach(function (o) {
      var cell = C.el("div", "ph-cell"), b = C.el("button", "ph-pic", o[0]), hear = C.el("button", "ph-hear", "🔊");
      b.type = "button"; b.setAttribute("aria-label", o[1]); hear.type = "button"; hear.setAttribute("aria-label", "Écouter : " + o[1]);
      hear.addEventListener("click", function () { if (!over) { tok++; lit(-1); C.listenSpeak(o[1]); } });
      b.addEventListener("click", function () {
        if (over || Date.now() - born < 350) return;
        over = true; tok++; clear(); C.listenStopVoice();
        var good = o === it.good;
        btns.forEach(function (x) { x.classList.remove("lit"); x.disabled = true; });
        R.answers.push("~" + Q.son + (good ? "" : ">" + o[1])); R.res.push(good);
        btns[it.opts.indexOf(it.good)].classList.add("good");
        if (good) { R.good++; if (C.data.sfx) C.sfxGood(); msg.textContent = "Oui ! On entend " + it.show + " dans « " + o[1] + " »."; later(question, 1300); return; }
        b.classList.add("bad"); if (C.data.sfx) C.sfxBad();
        msg.textContent = "On entend " + it.show + " dans « " + it.good[1] + " ».";
        var gone = false, go = function () { if (gone || R !== run) return; gone = true; later(question, 900); };
        C.listenSpeak("On entend " + it.say + " dans " + it.good[1] + ".", go); later(go, 5000);
      });
      btns.push(b); cell.appendChild(b); cell.appendChild(hear); grid.appendChild(cell);
    });
    card.appendChild(grid); body.appendChild(card);
    if (window.innerWidth <= 880 && card.scrollIntoView) card.scrollIntoView({ block: "start" });
    later(speak, 300);
  }
  /* Ordre alphabétique : toucher les lettres dans l'ordre ; une erreur fait rater la question (la lettre reste à sa place, on continue) */
  function orderQuestion() {
    var C = ctx(), body = C.$("gs-body"), Q = R.qs[R.n], total = R.qs.length, k = 0, err = false, over = false, slots = [];
    R.n++;
    body.innerHTML = "";
    var card = C.el("div", "card listen-card"), top = C.el("div", "listen-top");
    top.appendChild(C.el("span", "listen-count", R.n + " sur " + total));
    var quit = C.el("button", "secondary", "Arrêter"); quit.type = "button";
    quit.addEventListener("click", function () { C.quitAsk(card, R.n > 1, function () { stop(); C.goTo("home"); }); });
    top.appendChild(quit); card.appendChild(top);
    var bar = C.el("div", "listen-dots"); bar.setAttribute("aria-hidden", "true");
    for (var i = 0; i < total; i++) bar.appendChild(C.el("span", i < R.n - 1 ? "done" : (i === R.n - 1 ? "now" : ""), ""));
    card.appendChild(bar);
    var again = C.el("button", "listen-play", "🔊 Écouter"); again.type = "button";
    again.addEventListener("click", function () { sayLetter(Q); });
    card.appendChild(again);
    if (R.aid) { var strip = C.el("div", "gs-abc"); Object.keys(D.LETTER_SAY).forEach(function (L) { strip.appendChild(C.el("span", Q.seq.indexOf(L) >= 0 ? "seen" : "", L)); }); card.appendChild(strip); }
    var row = C.el("div", "gs-slots");
    /* cases qui montent comme un escalier, de gauche à droite, avec une flèche entre deux cases (demandé par Gabriel le 24/11/2026) : on lit l'ordre A → Z */
    row.className = "gs-slots gs-stairs" + (Q.seq.length > 5 ? " long" : "");
    Q.seq.forEach(function (L, i) {
      if (i && Q.seq.length <= 5) { var ar = C.el("span", "gs-step-arrow", "›"); ar.setAttribute("aria-hidden", "true"); ar.style.marginBottom = (i * 10 + 18) + "px"; row.appendChild(ar); }
      var d = C.el("div", "gs-slot", ""); if (Q.seq.length <= 5) d.style.marginBottom = (i * 10) + "px";
      d.setAttribute("aria-label", i === 0 ? "Première case" : i === Q.seq.length - 1 ? "Dernière case" : "Case " + (i + 1));
      slots.push(d); row.appendChild(d);
    });
    card.appendChild(row);
    var grid = C.el("div", "gs-grid");
    Q.opts.forEach(function (L) {
      var b = letBtn(L, "cap");
      b.addEventListener("click", function () {
        if (over || b.classList.contains("used")) return;
        clear(); sayAll.tok = null; audioStop(); C.listenStopVoice();
        if (L === Q.seq[k]) {
          slots[k].textContent = L; slots[k].className = "gs-slot full"; b.classList.add("used"); k++;
          if (k >= Q.seq.length) {
            over = true; R.answers.push(Q.t + (err ? "!" : ""));
            if (!err) { R.good++; if (C.data.sfx) C.sfxGood(); }
            say("L:" + L, D.LETTER_SAY[L]); later(question, 1300);
          } else say("L:" + L, D.LETTER_SAY[L]);
        } else {
          err = true; b.classList.add("bad"); if (C.data.sfx) C.sfxBad(); say("c:pas", "Ce n’est pas celle-là.");
          later(function () { b.classList.remove("bad"); }, 900);
        }
      });
      grid.appendChild(b);
    });
    card.appendChild(grid);
    body.appendChild(card);
    later(function () { sayLetter(Q); }, 300);
  }
  function end() {
    var C = ctx(), sid = R.sid, G = mine(sid), comp = R.comp, c = cfg(), now = Date.now(), body = C.$("gs-body");
    var wasFree = !!R.free;
    if (R.out) {   /* hors classe : rien n’est rangé dans le parcours GS ; « fait » quel que soit le score */
      var okO = R.good * 100 >= c[comp].seuil * R.qs.length, resO = C.outMark(sid, R.step.key), cardO = C.el("div", "card listen-card");
      C.listenFocus(false); body.innerHTML = "";
      cardO.appendChild(C.el("h2", "", okO ? "Bravo ! 👏" : "Merci d’avoir bien cherché !"));
      cardO.appendChild(C.el("p", "instruction", (R.K.act === "ordre" ? "Tu as bien rangé " + R.good + " fois sur " : "Tu as trouvé " + R.good + " lettres sur ") + R.qs.length + "."));
      var rowO = C.el("div", "row"), bO = C.el("button", "primary big-btn go-next", "Continuer ➜"); bO.type = "button";
      bO.addEventListener("click", function () { C.goTo("home"); }); rowO.appendChild(bO); cardO.appendChild(rowO); body.appendChild(cardO);
      if (resO) C.outShow(cardO, resO, sid);
      say(okO ? "c:bravo" : "", okO ? "Bravo !" : "Merci d’avoir bien cherché !");
      R = null; return;
    }
    if (R.revise) {   /* « Je révise » : réponses rangées par cible, à part des validations ; le tour est compté, réussi ou non ; aperçu : rien n’est gardé */
      var runV = R, okV = R.good >= R.need, wheelV = false, cardV = C.el("div", "card listen-card");
      R = null;
      if (!runV.pv) {
        Rv.record(revFeed(sid), runV.qs, runV.res, now, runV.need);
        carteEnd(sid, "lettres", runV.carte, okV);
        wheelV = C.awardGSCahierWheel(sid, "rv:" + runV.id, okV);   /* une roue par série réussie, comme les autres activités GS ; une seule série par tour */
        C.statDay(sid, 1); C.statExercise(sid, okV); C.save(); C.renderPanels();
      }
      C.listenFocus(false); body.innerHTML = "";
      cardV.setAttribute("data-rv-end", okV ? "1" : "0");
      cardV.appendChild(C.el("h2", "", okV ? "Bravo ! 👏" : "Presque !"));
      cardV.appendChild(C.el("p", "instruction", okV ? "Tu as bien révisé : " + runV.good + " sur " + runV.qs.length + "." : "Tu en as trouvé " + runV.good + " sur " + runV.qs.length + ". On les reverra une autre fois."));
      var rowV = C.el("div", "row"), bV = C.el("button", "primary big-btn go-next", "Continuer ➜"); bV.type = "button";
      bV.addEventListener("click", function () { C.listenStopVoice(); C.goTo("home"); }); rowV.appendChild(bV); cardV.appendChild(rowV); body.appendChild(cardV);
      if (C.showEarnedWheel(sid, wheelV, "Bravo, tu as bien révisé !")) return;
      if (okV && C.confetti) C.confetti(40, false);
      say(okV ? "c:bravo" : "c:presque", okV ? "Bravo !" : "Presque ! On les reverra.");
      return;
    }
    if (R.carte) {   /* révision d’un tour de la boucle : seule la réussite de la révision est notée (carteEnd) */
      var okC = R.good * 100 >= c[comp].seuil * R.qs.length, cardC = C.el("div", "card listen-card");
      carteEnd(sid, "lettres", R.carte, okC); C.statDay(sid, 1); C.statExercise(sid, okC); C.save(); C.renderPanels();
      C.listenFocus(false); body.innerHTML = "";
      cardC.appendChild(C.el("h2", "", okC ? "Bravo ! 👏" : "Presque !"));
      cardC.appendChild(C.el("p", "instruction", (R.K.act === "ordre" ? "Tu as bien rangé " + R.good + " fois sur " : "Tu as trouvé " + R.good + " lettres sur ") + R.qs.length + "."));
      var rowC = C.el("div", "row"), bC = C.el("button", "primary big-btn go-next", "Continuer ➜"); bC.type = "button";
      bC.addEventListener("click", function () { C.goTo("home"); }); rowC.appendChild(bC); cardC.appendChild(rowC); body.appendChild(cardC);
      say(okC ? "c:bravo" : "c:presque", okC ? "Bravo !" : "Presque !");
      R = null; return;
    }
    var res = seriesRecord(sid, R, now);
    if (res.changed) {   /* le réglage de l’étape a changé pendant la série : son résultat n’est attribué à aucun palier, l’élève recommence */
      C.listenFocus(false); body.innerHTML = "";
      var cardX = C.el("div", "card listen-card"), rowX = C.el("div", "row"), bX = C.el("button", "primary big-btn go-next", "🔁 Je recommence"); bX.type = "button";
      cardX.dataset.gsChanged = "1";
      cardX.appendChild(C.el("h2", "", "On recommence !"));
      cardX.appendChild(C.el("p", "instruction", "Ton maître ou ta maîtresse a changé cet exercice. Recommence-le, s’il te plaît."));
      bX.addEventListener("click", function () { start(sid); }); rowX.appendChild(bX); cardX.appendChild(rowX); body.appendChild(cardX);
      C.listenSpeak("Ton exercice a changé. On recommence !");
      R = null; return;
    }
    var planRun = !!(R.plan && E), aidNow = planRun ? !!res.aidNow : G.lecture[comp].aid;
    var wheel = false;
    if (res.ok && C.data.reward && G.rw.indexOf(R.id) < 0) {   /* une seule roue par série réussie (anti-doublon) */
      G.rw.push(R.id); G.rw = G.rw.slice(-100);
      C.data.wheels.push({ id: "gs:" + R.id, sid: sid, ts: now }); wheel = true;
    }
    C.statDay(sid, 1); C.statExercise(sid, res.ok);
    C.save(); C.renderPanels();
    C.listenFocus(false);
    body.innerHTML = "";
    var card = C.el("div", "card listen-card");
    card.appendChild(C.el("h2", "", res.validated ? "Bravo, tu as réussi ! 🎉" : (res.ok ? "Bravo ! 👏" : "Presque !")));
    card.appendChild(C.el("p", "instruction", (R.K.act === "ordre" ? "Tu as bien rangé " + R.good + " fois sur " : "Tu as trouvé " + R.good + " lettres sur ") + R.qs.length + "."));
    if (!R.free && !R.aid) {
      var need = planRun ? res.need : c[comp].series, have = planRun ? res.have : res.validated ? need : G.lecture[comp].ok, stars = C.el("div", "gs-stars"); stars.setAttribute("role", "img"); stars.setAttribute("aria-label", have + " étoiles sur " + need);
      for (var k = 0; k < need; k++) stars.appendChild(C.el("span", k < have ? "on" : "", "★"));
      card.appendChild(stars);
    }
    var voice = res.validated ? ["c:valide", "Bravo ! Tu as gagné toutes les étoiles."] : res.ok ? ["c:bravo", "Bravo !"] : (aidNow ? ["c:aideok", "Ce n’est pas grave. Je vais t’aider."] : res.rev ? ["c:presque", "Presque ! On les reverra."] : ["c:presque", "Presque ! On recommence ?"]);
    if (res.validated && C.confetti) C.confetti(60, false);
    var intro = res.validated ? "Bravo, tu connais ces lettres !" : "Bravo, série réussie !";
    if (wheel) {
      R = null;
      if (C.showEarnedWheel(sid, true, intro + " " + card.children[1].textContent)) return;
    }
    var row = C.el("div", "row"), main;
    if (res.ok || res.rev) { main = C.el("button", "primary big-btn go-next", "Continuer ➜"); main.addEventListener("click", function () { start(sid, wasFree); }); }
    else { main = C.el("button", "primary big-btn go-next", "🔁 Je réessaie"); main.addEventListener("click", function () { start(sid); }); }
    main.type = "button"; row.appendChild(main); card.appendChild(row);
    var small = C.el("div", "gs-small"), hb = C.el("button", "secondary", "🏠 Accueil"); hb.type = "button";
    hb.addEventListener("click", function () { C.goTo("home"); }); small.appendChild(hb); card.appendChild(small);
    body.appendChild(card);
    say(voice[0], voice[1]);
    R = null;
  }
  /* évaluation « Les trois écritures » : une passation commence (empreinte du tirage gardée, compteur) */
  function evalMark(sid, k, sig) { var M = carteMine(sid); M.ev = M.ev || {}; var e = M.ev[k] || { n: 0, sig: "" }; e.n = Math.min(99, e.n + 1); e.sig = String(sig || "").slice(0, 400); M.ev[k] = e; }
  function stop() { clear(); sayAll.tok = null; audioStop(); if (window.ZooGSCahierUI) ZooGSCahierUI.stop(); R = null; if (X) { X.listenStopVoice(); X.listenFocus(false); } }
  window.ZooGS = { previewItem: previewItem, say: say, css: css, letBtn: letBtn, audioLoad: audioLoad, evalMark: evalMark, out: out, outHas: outHas, applyPath: applyPath, clean: clean, track: track, home: home, simState: simState, simStep: simStep, revTargets: function (sid) { return Rv ? revTargets(sid) : []; }, carteEnd: carteEnd, carteDid: carteDid, carteNone: carteNone, start: start, preview: preview, previewSpecial: previewSpecial, rituel: rituel, render: render, stop: stop, _run: function () { return R; }, _end: end, _audio: A, _now: nowOf, _mine: mine };
})();
