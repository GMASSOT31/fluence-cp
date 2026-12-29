/* Zoo des savoirs : « Apprendre des faits numériques », côté enseignant (27/12/2026, docs/faits-numeriques/avancement.md).
   - page(host, opts)   : Catalogue › ⚙ des trois activités : familles, faits (retirer / réactiver), plage, ordre, séries, récompenses, parcours ;
                          référentiel du CP à la 6e (familles représentées sans moteur).
   - suivi(r, kit)      : fiche d’un élève (Expert) : attribution ponctuelle ou dans le parcours, niveau des faits, bilan du positionnement
                          (maintenir / monter / descendre : l’enseignant décide), suivi par famille, faits fragiles.
   - info(...), decision(...) : mêmes données pour le mode Simple (mode-simple.js).
   Réglages : window.pedaFaits (settings.faits, nettoyé par ZooFaits.clean), enregistrés par enseignants.html › collectSettings. Aucune écriture ailleurs :
   le niveau de l’élève (Simple, parcours de maths) et ses autres apprentissages ne sont jamais modifiés ici. */
(function () {
  "use strict";
  var F = window.ZooFaits; if (!F) return;
  function mk(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function btn(cls, txt, fn) { var b = mk("button", cls, txt); b.type = "button"; if (fn) b.addEventListener("click", fn); return b; }
  function ctx() { return window.ZooPedaCtx ? window.ZooPedaCtx() : {}; }
  function all() { if (!window.pedaFaits || typeof window.pedaFaits !== "object") window.pedaFaits = F.clean(null); ["classes", "students"].forEach(function (k) { if (!window.pedaFaits[k]) window.pedaFaits[k] = {}; }); if (!window.pedaFaits.gen) window.pedaFaits.gen = {}; return window.pedaFaits; }
  function save() {
    window.pedaFaits = F.clean(window.pedaFaits);
    var c = ctx(); if (c.queueSave) c.queueSave("pedaSave");
  }
  function date(ts) { var d = new Date(ts); return d.getDate() + "/" + (d.getMonth() + 1); }
  function baseLevel(sid) {
    var sl = window.pedaSimple && window.pedaSimple.level && window.pedaSimple.level[sid], t = window.pedaTracks && window.pedaTracks[sid];
    return sl || (t && (t.calcul === "ce1" || t.calcul === "gs") ? t.calcul : "cp");
  }
  function simpleGoals(sid) { var g = window.pedaSimple && window.pedaSimple.goals && window.pedaSimple.goals[sid]; return g && typeof g === "object" ? g : {}; }
  function placeRes(p) { var r = p && p.place && p.place.faits && p.place.faits.res; return r && typeof r.id === "string" && r.fam ? r : null; }
  /* tout ce qu’il faut savoir d’un élève : réglages effectifs, niveau des faits, résumé, positionnement, décision attendue */
  function info(sid, classId, progress) {
    var c = F.scope(all(), classId, sid), lv = F.level(c, baseLevel(sid)), mem = F.progressClean(progress && progress.faits), now = Date.now(), res = placeRes(progress);
    /* un élève de GS ne reçoit jamais les faits (le Zoo ne les lui propose pas) : rien n’est annoncé pour lui */
    var mode = baseLevel(sid) === "gs" ? "" : F.active(all(), simpleGoals(sid), classId, sid, mem), bil = res ? F.bilan(res, c, F.rank(res.lv) >= 0 ? res.lv : lv) : null;
    var going = !!(progress && progress.place && progress.place.faits && progress.place.faits.st);
    return { sid: sid, cfg: c, lv: lv, base: baseLevel(sid), mem: mem, mode: mode, sum: F.summary(mem, c, lv, now), res: res, bil: bil, going: going,
      partial: !!(bil && bil.partial), pending: !!(res && !(c.dec && c.dec.res === res.ts)), redo: F.redoDue(res, c), given: c.given || null, givenDone: !!(c.given && !F.givenPending(mem, c)),
      givenLive: !!(c.given && F.givenLive(mem, c, lv, now)) };
  }
  function student(sid) { var a = all(); return a.students[sid] || (a.students[sid] = {}); }
  function stateText(u) {
    return u.state === "done" ? "appris, révisions finies" : u.state === "due" ? "appris · révision à faire" : u.state === "ok" ? "appris" + (u.due ? " · révision le " + date(u.due) : "")
      : u.state === "work" ? "en cours · " + u.ok + " série réussie sur " + u.r : u.state === "skip" ? "passé par le positionnement" : u.state === "seen" ? "acquis au positionnement, à valider" : u.open ? "pas commencé" : "pas encore ouvert";
  }

  /* ---------- décision après le positionnement : maintenir / monter / descendre ---------- */
  function target(I, what) {
    var r = F.rank(I.res.lv);
    if (what === "keep") return I.res.lv;
    if (what === "up") return F.LEVELS[Math.min(F.LEVELS.length - 1, r + 1)];
    return I.bil.prop === "down" ? I.bil.to : F.LEVELS[Math.max(0, r - 1)];
  }
  function decide(I, what) {
    if (I.bil.partial && what !== "keep") return false;   /* bilan partiel : jamais de montée ni de descente */
    var s = student(I.sid), to = target(I, what), plan = I.bil.plan.filter(function (u) { return F.rank(F.UNIT[u].lv) <= F.rank(to); });
    s.lv = to; s.dec = { ts: Date.now(), what: what, lv: to, res: I.res.ts };
    if (plan.length) s.plan = plan; else delete s.plan;   /* parcours personnalisé : les unités fragiles d’abord */
    delete s.redo; save(); return true;
  }
  function redoAsk(sid) { student(sid).redo = Date.now(); save(); }
  function bilanBox(I, own, done) {
    var box = mk("div", "fz-bilan" + (I.bil.partial ? " fz-partial" : "")), part = !!I.bil.partial;
    box.setAttribute("data-fz-bilan", I.pending ? "pending" : "done"); if (part) box.setAttribute("data-fz-partial", "1");
    box.appendChild(mk("h4", "", "🧭 Positionnement du " + date(I.res.ts) + (part ? " · bilan partiel, à refaire" : "")));
    I.bil.fams.forEach(function (fm) {
      var row = mk("div", "fz-brow"); row.appendChild(mk("b", "", fm.icon + " " + fm.title));
      fm.units.forEach(function (u) {
        var t = mk("span", "fz-tag " + (u.st === "a" ? "ok" : u.st === "f" ? "ko" : "wait"), F.LEVEL_NAMES[u.lv] + " : " + (u.st === "a" ? "acquis" : u.st === "f" ? "fragile" : "non testé") + (u.st ? " (" + u.ok + " sur " + u.n + ")" : ""));
        t.setAttribute("data-fz-unit", u.id + ":" + (u.st || "n")); row.appendChild(t);
      });
      box.appendChild(row);
    });
    if (!I.bil.fams.length) box.appendChild(mk("p", "muted", "Aucune famille n’a pu être testée en entier."));
    var names = { keep: "Maintenir au " + F.LEVEL_NAMES[target(I, "keep")], up: "Monter au " + F.LEVEL_NAMES[target(I, "up")], down: "Descendre au " + F.LEVEL_NAMES[target(I, "down")] };
    /* bilan partiel (test coupé, temps écoulé, majorité de « Je ne sais pas ») : ni proposition ni bouton pour monter ou descendre ; à refaire */
    if (part) box.appendChild(mk("p", "fz-why fz-warn", "⚠️ " + I.bil.why));
    else box.appendChild(mk("p", "fz-why", "💡 Proposition : " + names[I.bil.prop].charAt(0).toLowerCase() + names[I.bil.prop].slice(1) + ". " + I.bil.why));
    if (I.pending && own && part) {
      var rowP = mk("div", "fz-actions");
      if (I.redo) box.appendChild(mk("p", "fz-done", "🔁 Positionnement redemandé : l’élève le refera à sa prochaine visite."));
      else {
        /* refaire : seulement si les faits sont encore donnés à l’élève (sinon il ne verrait jamais le test) */
        if (I.mode) { var rb = btn("primary fz-dec", "🔁 Faire refaire le positionnement", function () { redoAsk(I.sid); if (done) done(); }); rb.setAttribute("data-fz-dec", "redo"); rowP.appendChild(rb); }
        else box.appendChild(mk("p", "muted fz-small", "Les faits numériques ne sont plus donnés à cet élève : remettez-les dans son parcours pour lui faire refaire le positionnement."));
        var kb = btn("secondary fz-dec", "Garder le " + F.LEVEL_NAMES[target(I, "keep")] + " sans refaire", function () { decide(I, "keep"); if (done) done(); }); kb.setAttribute("data-fz-dec", "keep"); rowP.appendChild(kb);
        box.appendChild(rowP);
      }
      box.appendChild(mk("p", "muted fz-small", "En attendant, l’élève peut s’entraîner : les familles trouvées fragiles passent d’abord, rien n’est validé par le test."));
    } else if (I.pending && own) {
      var row2 = mk("div", "fz-actions");
      ["keep", "up", "down"].forEach(function (w) {
        if (w === "up" && F.rank(I.res.lv) >= F.LEVELS.length - 1) return;
        if (w === "down" && F.rank(I.res.lv) <= 0) return;
        var b = btn((w === I.bil.prop ? "primary" : "secondary") + " fz-dec", names[w], function () { decide(I, w); if (done) done(); });
        b.setAttribute("data-fz-dec", w); row2.appendChild(b);
      });
      box.appendChild(row2);
      box.appendChild(mk("p", "muted fz-small", "Rien ne change avant votre choix. Seul le niveau des faits numériques est réglé : son niveau de classe et ses autres apprentissages ne bougent pas."));
    } else if (I.cfg.dec) {
      box.appendChild(mk("p", "fz-done", "✅ Décision du " + date(I.cfg.dec.ts) + " : " + (I.cfg.dec.what === "keep" ? "maintenu au " : I.cfg.dec.what === "up" ? "monté au " : "descendu au ") + F.LEVEL_NAMES[I.cfg.dec.lv]
        + (I.cfg.plan && I.cfg.plan.length ? " · à travailler d’abord : " + I.cfg.plan.map(function (u) { return F.FAM[F.UNIT[u].fam].short.toLowerCase() + " " + F.LEVEL_NAMES[F.UNIT[u].lv]; }).join(", ") : "") + "."));
    }
    return box;
  }
  /* pour le mode Simple : le bilan et ses trois boutons, seuls */
  function decision(sid, classId, progress, own, done) { var I = info(sid, classId, progress); return I.res ? bilanBox(I, own, done) : null; }

  /* ---------- fiche de l’élève (Expert) ---------- */
  function suivi(r, kit) {
    kit = kit || {};
    var sid = r.s.id, I = info(sid, r.s.class_id, r.p), own = kit.own !== false, redraw = kit.redraw || function () {}, simple = !!simpleGoals(sid).faits;
    var card = mk("section", "pb-c1card fz-card"), body = mk("div", "pb-c1a"), h = mk("h3", "pb-c1h", "🫧 Faits numériques");
    card.setAttribute("data-fz-suivi", sid);
    h.appendChild(mk("small", null, " · " + (I.mode || I.res || I.sum.started ? I.sum.ok + " " + (I.sum.ok > 1 ? "étapes apprises" : "étape apprise") + " sur " + I.sum.total + " · niveau " + F.LEVEL_NAMES[I.lv] : "pas donnés à cet élève")));
    body.appendChild(h); card.appendChild(body);
    if (F.rank(I.base) < 0 && I.base === "gs" && !I.mode) { body.appendChild(mk("p", "muted", "Les faits numériques commencent au CP.")); return card; }
    /* attribution : apprentissage du mode Simple, dans le parcours, ou exercice ponctuel */
    var st = mk("p", "pb-c1sel", simple ? "Donnés en mode Simple (apprentissage « Apprendre des faits numériques »)." : I.cfg.on ? "Dans son parcours : une série par jour, à côté de sa mission de maths." : "Pas dans son parcours.");
    body.appendChild(st);
    if (I.going) body.appendChild(mk("p", "muted", "🧭 Positionnement commencé, pas encore terminé."));
    else if (I.redo) body.appendChild(mk("p", "muted", "🧭 Positionnement redemandé : l’élève le fera à sa prochaine visite."));
    if (I.res) body.appendChild(bilanBox(I, own, redraw));
    if (own) {
      var acts = mk("div", "fz-actions");
      if (!simple) {
        var pb = btn("secondary", I.cfg.on ? "Retirer de son parcours" : "➕ Mettre dans son parcours", function () { var s = student(sid); s.on = !I.cfg.on; save(); redraw(); });
        pb.setAttribute("data-fz-path", I.cfg.on ? "on" : "off"); acts.appendChild(pb);
      }
      /* exercice ponctuel : une série à réussir, en tête de sa mission */
      if (I.given && !I.givenDone) {
        var gu = I.given.u === "auto" ? "la prochaine série" : F.FAM[F.UNIT[I.given.u].fam].title + " · " + F.UNIT[I.given.u].label;
        body.appendChild(mk("p", "fz-given", "🎯 Exercice donné le " + date(I.given.ts) + " : " + gu + (I.givenLive ? " · ⏳ pas encore réussi" : " · ⚠️ pas proposé à cet élève pour le moment (plage, famille éteinte, notion ou rien à apprendre) : retirez-le ou réglez sa fiche")));
        var rm = btn("secondary", "Retirer l’exercice donné", function () { delete student(sid).given; save(); redraw(); }); rm.setAttribute("data-fz-ungive", "1"); acts.appendChild(rm);
      } else {
        if (I.given && I.givenDone) body.appendChild(mk("p", "fz-given", "🎯 Exercice donné le " + date(I.given.ts) + " : ✅ réussi"));
        var pick = document.createElement("select"), o0 = mk("option", "", "Le Zoo choisit la série"); o0.value = "auto"; pick.appendChild(o0);
        pick.setAttribute("aria-label", "Exercice de faits numériques à donner"); pick.setAttribute("data-fz-give-pick", "1");
        /* seulement les étapes que cet élève peut jouer (sa plage, familles allumées, notion comprise) : un exercice donné est toujours jouable */
        F.givable(I.mem, I.cfg, I.lv).forEach(function (u) { var o = mk("option", "", F.LEVEL_NAMES[u.lv] + " · " + F.FAM[u.fam].short + " · " + u.label); o.value = u.id; pick.appendChild(o); });
        var gb = btn("secondary", "🎯 Donner cet exercice", function () { student(sid).given = { u: pick.value, ts: Date.now() }; save(); redraw(); }); gb.setAttribute("data-fz-give", "1");
        var gw = mk("span", "fz-give"); gw.appendChild(pick); gw.appendChild(gb); acts.appendChild(gw);
      }
      if (I.mode) {   /* sans attribution (parcours, apprentissage Simple ou exercice en cours), l’élève ne verrait jamais le test : rien n’est promis */
        var rd = btn("secondary", "🔁 " + (I.res ? "Refaire" : "Lancer") + " le positionnement", function () { redoAsk(sid); redraw(); });
        rd.setAttribute("data-fz-redo", "1"); if (I.redo || I.going) rd.disabled = true; acts.appendChild(rd);
      }
      body.appendChild(acts);
      /* niveau des faits, ajustable par élève ; ne touche ni au niveau de classe ni aux autres apprentissages */
      var lw = mk("label", "fz-level"), ls = document.createElement("select"); lw.appendChild(mk("span", "", "Niveau des faits : ")); ls.setAttribute("data-fz-level", "1");
      var od = mk("option", "", "Son niveau (" + F.LEVEL_NAMES[F.level({}, I.base)] + ")"); od.value = ""; ls.appendChild(od);
      F.LEVELS.forEach(function (L) { var o = mk("option", "", F.LEVEL_NAMES[L] + (L === "cp" && F.rank(F.level({}, I.base)) > 0 ? " (remédiation)" : "")); o.value = L; ls.appendChild(o); });
      ls.value = student(sid).lv || ""; if (!Object.keys(all().students[sid] || {}).length) delete all().students[sid];
      ls.addEventListener("change", function () { var s = student(sid); if (ls.value) s.lv = ls.value; else delete s.lv; save(); redraw(); });
      lw.appendChild(ls); body.appendChild(lw);
      /* notion « partage en deux » : au CP, et à tout niveau dès que l’enseignant l’a réglée pour cet élève (une notion marquée « pas comprise »
         ferme les moitiés partout, parcours ET positionnement : elle doit pouvoir être rouverte ici) */
      var notionSet = !!(I.cfg.notions && typeof I.cfg.notions.partage === "boolean");
      if (I.lv === "cp" || notionSet) {
        var nl = mk("label", "fz-level check"), nc = document.createElement("input"); nc.type = "checkbox"; nc.checked = F.notionOk(I.mem, I.cfg, I.lv, "partage"); nc.setAttribute("data-fz-notion", "partage");
        nc.addEventListener("change", function () { var s = student(sid); if (nc.checked && I.lv !== "cp") delete s.notions; else s.notions = { partage: nc.checked }; save(); redraw(); });
        nl.appendChild(nc); nl.appendChild(mk("span", "", " Le partage en deux est compris (ouvre les moitiés)" + (!nc.checked && I.lv !== "cp" ? " · pas compris pour le moment : les moitiés ne sont ni proposées ni testées" : ""))); body.appendChild(nl);
      }
    }
    if (!I.mode && !I.sum.started && !I.res) return card;
    /* suivi par famille : jamais de moyenne entre familles */
    var tb = mk("div", "fz-fams");
    I.sum.fams.forEach(function (fm) {
      var blk = mk("div", "fz-fam"); blk.appendChild(mk("b", "", fm.icon + " " + fm.title)); blk.setAttribute("data-fz-famrow", fm.id);
      fm.units.forEach(function (u) {
        var line = mk("div", "fz-unit fz-" + u.state), rep = F.repere(fm.id, u.lv);
        line.appendChild(mk("span", "fz-ulv", F.LEVEL_NAMES[u.lv]));
        line.appendChild(mk("span", "fz-ust", stateText(u) + " · " + u.known + " " + (u.known > 1 ? "faits sus" : "fait su") + " sur " + u.facts
          + (u.rate ? " · " + String(u.rate).replace(".", ",") + " par minute" + (rep ? " (repère : " + rep + ")" : "") : "")));
        if (u.fragile.length) { var fg = mk("span", "fz-frag", "Fragiles : " + u.fragile.slice(0, 8).map(function (f) { return F.fact(f).text; }).join(" · ") + (u.fragile.length > 8 ? "…" : "")); fg.setAttribute("data-fz-fragile", u.fragile.join(",")); line.appendChild(fg); }
        blk.appendChild(line);
      });
      tb.appendChild(blk);
    });
    body.appendChild(tb);
    return card;
  }

  /* ---------- Catalogue : page de réglages ---------- */
  function page(host, opts) {
    opts = opts || {};
    var sel = "gen", openFam = opts.fam || "";
    function cid() { return sel === "gen" ? "" : sel.slice(2); }
    function tgt() { var a = all(); if (sel === "gen") return a.gen; return a.classes[cid()] || (a.classes[cid()] = {}); }
    function eff() { return F.scope(all(), cid(), ""); }
    function set(fn) { fn(tgt()); save(); paint(); }
    function tryIt(uid) {
      if (typeof window.ZooExercisePreview !== "function") return;
      var T = window.CalcTeacher, go = function (s) { window.ZooExercisePreview("labo-calcul.html", { act: "faits", id: uid, settings: s || {}, faits: JSON.parse(JSON.stringify(F.clean(all()))) }); };
      Promise.resolve(T && T.moduleSettings ? T.moduleSettings() : {}).then(go, function () { go({ questions: 10, pass: 80, voice: true }); });
    }
    function stepper(label, key, min, max, note) {
      var E = eff(), row = mk("div", "fz-num"), v = mk("b", "", String(E[key])), m = btn("cat-chip", "−", function () { if (E[key] > min) set(function (t) { t[key] = E[key] - 1; }); }), p = btn("cat-chip", "+", function () { if (E[key] < max) set(function (t) { t[key] = E[key] + 1; }); });
      row.setAttribute("data-fz-num", key); m.setAttribute("aria-label", label + " : moins"); p.setAttribute("aria-label", label + " : plus");
      var sp = mk("span", "fz-step"); sp.appendChild(m); sp.appendChild(v); sp.appendChild(p);
      row.appendChild(mk("span", "", label + " (" + min + " à " + max + ")")); row.appendChild(sp); if (note) row.appendChild(mk("small", "cat-note", note));
      return row;
    }
    function check(label, on, attr, fn) {
      var l = mk("label", "check fz-check"), c = document.createElement("input"); c.type = "checkbox"; c.checked = !!on; c.setAttribute(attr[0], attr[1]); c.addEventListener("change", function () { fn(c.checked); });
      l.appendChild(c); l.appendChild(mk("span", "", " " + label)); return l;
    }
    function section(title, note) { var s = mk("section", "fz-sec"); s.appendChild(mk("h3", "", title)); if (note) s.appendChild(mk("p", "cat-note", note)); return s; }
    function paint() {
      while (host.firstChild) host.removeChild(host.firstChild);
      var E = eff(), c = ctx(), classes = (c.allClasses || []).filter(function (k) { return !k.ghosted_at; });
      host.className = "fz-page"; host.setAttribute("data-fz-page", sel);
      /* portée */
      var sc = section("Pour qui ?", "Réglage général : toutes vos classes. Une classe peut avoir ses propres réglages. Le réglage d’un élève se fait dans sa fiche (Pilotage).");
      var ps = document.createElement("select"), og = mk("option", "", "Toutes mes classes (réglage général)"); og.value = "gen"; ps.appendChild(og); ps.setAttribute("data-fz-scope", "1"); ps.setAttribute("aria-label", "Portée des réglages");
      classes.forEach(function (k) { var o = mk("option", "", "Classe " + k.name + (all().classes[k.id] ? " ★" : "")); o.value = "c:" + k.id; ps.appendChild(o); });
      ps.value = sel; ps.addEventListener("change", function () { sel = ps.value; paint(); }); sc.appendChild(ps);
      if (sel !== "gen" && all().classes[cid()]) sc.appendChild(btn("cat-chip fz-reset", "↩ Revenir au réglage général", function () { delete all().classes[cid()]; save(); paint(); }));
      host.appendChild(sc);
      /* attribution dans le parcours */
      var sp = section("Attribution", "Ponctuelle : dans la fiche d’un élève, « 🎯 Donner cet exercice ». Dans le parcours : ici pour tous, ou dans la fiche pour un élève. En mode Simple : l’apprentissage « Apprendre des faits numériques ».");
      sp.appendChild(check("Dans le parcours de maths : une série de faits par jour, à côté de la mission", E.on, ["data-fz-on", "1"], function (v) { set(function (t) { t.on = v; }); }));
      host.appendChild(sp);
      /* plage */
      var sl = section("Plage", "Palier le plus haut proposé. Par défaut, chaque élève suit son niveau ; un élève peut être réglé à part dans sa fiche.");
      var lsel = document.createElement("select"), o0 = mk("option", "", "Selon le niveau de chaque élève"); o0.value = ""; lsel.appendChild(o0); lsel.setAttribute("data-fz-lv", "1"); lsel.setAttribute("aria-label", "Palier le plus haut");
      F.LEVELS.forEach(function (L) { var o = mk("option", "", "Jusqu’au " + F.LEVEL_NAMES[L]); o.value = L; lsel.appendChild(o); });
      lsel.value = E.cap || ""; lsel.addEventListener("change", function () { set(function (t) { if (lsel.value) t.lv = lsel.value; else delete t.lv; }); }); sl.appendChild(lsel);
      host.appendChild(sl);
      /* familles et faits */
      var sf = section("Familles et faits", "Touchez un fait pour le retirer ou le remettre. Une famille éteinte n’est plus proposée ; rien n’est effacé.");
      E.ord.forEach(function (fid, k) {
        var Fm = F.FAM[fid], on = E.fam[fid] !== false, card = mk("div", "fz-famcard" + (on ? "" : " off")), head = mk("div", "fz-famhead");
        card.setAttribute("data-fz-fam", fid + ":" + (on ? "on" : "off"));
        head.appendChild(mk("b", "", Fm.icon + " " + Fm.title));
        head.appendChild(check("proposée", on, ["data-fz-famon", fid], function (v) { set(function (t) { t.fam = t.fam || {}; if (v) { if (sel !== "gen" && F.scope(all(), "", "").fam[fid] === false) t.fam[fid] = true; else delete t.fam[fid]; } else t.fam[fid] = false; }); }));
        if (E.order === "fixe") {
          var up = btn("cat-chip", "↑", function () { set(function (t) { var o = E.ord.slice(); o.splice(k - 1, 0, o.splice(k, 1)[0]); t.ord = o; }); }), dn = btn("cat-chip", "↓", function () { set(function (t) { var o = E.ord.slice(); o.splice(k + 1, 0, o.splice(k, 1)[0]); t.ord = o; }); });
          up.disabled = k === 0; dn.disabled = k === E.ord.length - 1; up.setAttribute("aria-label", "Monter " + Fm.title); dn.setAttribute("aria-label", "Descendre " + Fm.title); up.setAttribute("data-fz-up", fid); head.appendChild(up); head.appendChild(dn);
        }
        var tg = btn("cat-chip", openFam === fid ? "▲ Masquer les faits" : "▼ Voir les faits", function () { openFam = openFam === fid ? "" : fid; paint(); }); tg.setAttribute("data-fz-open", fid); head.appendChild(tg);
        card.appendChild(head);
        card.appendChild(mk("p", "cat-note", Fm.ex + " Notion de support : " + F.NOTIONS[Fm.notion].toLowerCase() + "."));
        if (openFam === fid) F.UNITS.filter(function (u) { return u.fam === fid; }).forEach(function (u) {
          var ub = mk("div", "fz-ubox"), uh = mk("div", "fz-uhead"), act = F.activeFacts(E, u.id).length;
          uh.appendChild(mk("b", "", F.LEVEL_NAMES[u.lv] + " · " + u.label)); uh.appendChild(mk("small", "cat-note", act + " sur " + u.facts.length + " faits proposés"));
          var tb = btn("cat-chip", "▶ Essayer", function () { tryIt(u.id); }); tb.setAttribute("data-fz-try", u.id); if (!act) tb.disabled = true; uh.appendChild(tb); ub.appendChild(uh);
          var chips = mk("div", "fz-facts");
          u.facts.forEach(function (f) {
            var off = !!E.off[f], b = btn("fz-factchip" + (off ? " off" : ""), F.fact(f).text, function () {
              set(function (t) { t.off = t.off || {}; if (off) { if (sel !== "gen" && F.scope(all(), "", "").off[f]) t.off[f] = 0; else delete t.off[f]; } else t.off[f] = 1; });
            });
            b.setAttribute("data-fz-fact", f); b.setAttribute("aria-pressed", off ? "false" : "true"); b.title = (off ? "Remettre : " : "Retirer : ") + F.fact(f).text; chips.appendChild(b);
          });
          ub.appendChild(chips); card.appendChild(ub);
        });
        sf.appendChild(card);
      });
      host.appendChild(sf);
      /* ordre */
      var so = section("Ordre", "Dans un même palier, l’élève est libre : le Zoo propose une famille et laisse les autres à portée. Le palier suivant d’une famille s’ouvre après une série réussie, jamais avant que la notion de support soit comprise.");
      [["libre", "Libre dans un palier : le Zoo alterne les familles"], ["fixe", "Ordre fixe des familles (flèches ↑ ↓ ci-dessus)"]].forEach(function (o) {
        var l = mk("label", "check fz-check"), rb = document.createElement("input"); rb.type = "radio"; rb.name = "fzOrder"; rb.checked = E.order === o[0]; rb.setAttribute("data-fz-order", o[0]);
        rb.addEventListener("change", function () { set(function (t) { t.order = o[0]; }); }); l.appendChild(rb); l.appendChild(mk("span", "", " " + o[1])); so.appendChild(l);
      });
      host.appendChild(so);
      /* séries */
      var ss = section("Séries", "Une série est réussie avec le seuil commun du calcul (80 % de premières réponses justes par défaut : Critères de réussite communs). Seule la première réponse compte.");
      ss.appendChild(stepper("Questions par série", "n", 5, 12));
      ss.appendChild(stepper("Séries réussies pour valider une étape", "need", 1, 3, "Puis révisions espacées : 4 jours, 8 jours, un mois."));
      ss.appendChild(stepper("Questions par famille au positionnement", "diag", 2, 6, "Sans aide, première réponse seulement ; le positionnement ne compte jamais comme une série."));
      host.appendChild(ss);
      /* récompenses */
      var sr = section("Récompenses", "Comme pour les autres étapes de calcul : pièces à chaque série réussie, une roue à la première puis à la deuxième réussite d’une étape. Rien en mode Maison, ni si les récompenses du Zoo sont coupées, ni au positionnement.");
      sr.appendChild(check("Pièces et roue pour les séries de faits numériques", E.reward !== false, ["data-fz-reward", "1"], function (v) { set(function (t) { if (v) delete t.reward; else t.reward = false; if (v && sel !== "gen" && F.scope(all(), "", "").reward === false) t.reward = true; }); }));
      host.appendChild(sr);
      /* référentiel */
      var rf = section("Référentiel du CP à la 6e", "Les familles ci-dessous sont annoncées. Trois ont une activité ; les autres n’en ont pas encore (aucune série n’est proposée aux élèves).");
      F.FAMILIES.forEach(function (Fm) {
        var row = mk("div", "fz-ref"), tag = mk("span", "fz-tag " + (Fm.engine ? "ok" : Fm.status === "existant" ? "info" : "wait"), Fm.engine ? "Disponible" : Fm.status === "existant" ? "Déjà dans le Zoo" : "À venir");
        row.setAttribute("data-fz-ref", Fm.id + ":" + (Fm.engine ? "engine" : Fm.status));
        row.appendChild(mk("b", "", Fm.icon + " " + Fm.title)); row.appendChild(tag);
        row.appendChild(mk("small", "cat-note", "À partir du " + F.LEVEL_NAMES[Fm.from] + " · " + F.NOTIONS[Fm.notion] + (Fm.note ? " · " + Fm.note : "")));
        if (Fm.ref && opts.openModule) { var ob = btn("cat-chip", "Ouvrir « Apprendre les tables »", function () { opts.openModule("tables"); }); ob.setAttribute("data-fz-reflink", Fm.id); row.appendChild(ob); }
        rf.appendChild(row);
      });
      host.appendChild(rf);
    }
    paint();
  }
  window.ZooFaitsTeacher = { page: page, suivi: suivi, info: info, decision: decision, decide: decide, baseLevel: baseLevel };
})();
