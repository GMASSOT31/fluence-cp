/* Zoo des savoirs : « Apprendre des faits numériques », écrans de l’élève (27/12/2026, docs/faits-numeriques/avancement.md).
   Règles dans calcul/faits.js (ZooFaits) ; ce fichier dessine l’accueil, la découverte, les bulles à associer et la fin de série dans labo-calcul.html
   (pont passé par ZooFaitsJeu.init). Le positionnement est joué par les écrans existants de labo-calcul.html (plHome, plQuestion, plEnd) et par
   ZooPlace (placement.js, mode familles) : ici seulement les questions et le rangement du résultat.
   Une série est envoyée au serveur comme une étape d’addition (lab_student_submit_round, identifiant de l’unité) : pièces et roue décidées par lui,
   comme pour toutes les étapes du Zoo de Calcul. Mémoire des faits : progress.faits ; positionnement : progress.place.faits (même contrat que les autres).
   Syntaxe ES5 (iPad iOS 12) : ni flèche, ni let, ni gabarit. */
(function () {
  "use strict";
  var F = window.ZooFaits, C = null, S = null, mem = null, place = null, run = null, busy = false, again = false, DG = null, waiters = [], since = 0;
  var ASK = { c10: "Touche le nombre qui va avec, pour faire 10.", dbl: "Touche son double.", moi: "Touche sa moitié." };
  var DEMO = { c10: { f: "c:3", show: 3, ans: 7, choices: [6, 7, 5, 8] }, dbl: { f: "d:4", show: 4, ans: 8, choices: [6, 9, 8, 10] }, moi: { f: "m:8", show: 8, ans: 4, choices: [3, 6, 4, 16] } };
  /* second exemple, montré quand la question en cours porte justement sur le fait du premier : l’exemple ne donne jamais la réponse attendue */
  var DEMO2 = { c10: { f: "c:4", show: 4, ans: 6, choices: [5, 7, 6, 4], ex: "4 et 6, ça fait 10." }, dbl: { f: "d:3", show: 3, ans: 6, choices: [5, 6, 9, 4], ex: "Le double de 3, c’est 3 plus 3 : 6." },
    moi: { f: "m:6", show: 6, ans: 3, choices: [2, 4, 3, 12], ex: "La moitié de 6, c’est 3 : 3 et 3, ça fait 6." } };
  function el(t, c, x) { return C.el(t, c, x); }
  function btn(cls, txt, fn) { var b = el("button", cls, txt); b.type = "button"; if (fn) b.addEventListener("click", fn); return b; }
  function voice() { return !S.settings || S.settings.voice !== false; }
  function tone(f, d) { try { if (window.ZooFx) window.ZooFx.tone(f, 0, d || 0.09, "triangle", 0.05); } catch (e) {} }
  function cfg() { var pv = C.previewEx(); return F.scope(pv && pv.faits ? pv.faits : S.teacher && S.teacher.faits, S.classId, S.sid); }
  function baseLevel() { var L = S.teacher && S.teacher.simple && S.teacher.simple.level && S.sid ? S.teacher.simple.level[S.sid] : ""; return L || C.grade(); }
  function lv() { var pv = C.previewEx(); return pv ? "6e" : F.level(cfg(), baseLevel()); }
  function goals() { return C.simple("goals"); }
  /* un exercice ponctuel que l’élève ne peut pas jouer (hors de sa plage, famille éteinte, notion pas comprise) ne donne pas l’activité à lui seul */
  function mode() {
    var m = F.active(S.teacher && S.teacher.faits, goals(), S.classId, S.sid, mem), c;
    if (m !== "given") return m;
    c = cfg();
    return F.givenLive(mem, c, lv(), Date.now()) ? m : c.on ? "path" : "";
  }

  /* ---------- mémoire : copie sur la tablette, puis rangée avec la progression du Zoo (comme les positionnements et la mémoire des tables) ---------- */
  function stamp(m) { var t = 0; Object.keys(m.u).forEach(function (k) { t = Math.max(t, m.u[k].t || 0, m.u[k].diagT || 0); }); Object.keys(m.f).forEach(function (k) { t = Math.max(t, m.f[k].t || 0); }); return t; }
  function newer(a, b) { return stamp(b) > stamp(a) ? b : a; }
  function placeClean(x) {
    if (!x || typeof x !== "object") return null;
    var r = x.res, fam = {}, st;
    if (r && typeof r.id === "string" && F.rank(r.id) >= 0) {
      if (r.fam && typeof r.fam === "object") Object.keys(r.fam).forEach(function (u) { var y = r.fam[u]; if (F.UNIT[u] && y && (y.st === "a" || y.st === "f")) fam[u] = { n: Math.max(0, Math.floor(Number(y.n) || 0)), ok: Math.max(0, Math.floor(Number(y.ok) || 0)), st: y.st }; });
      /* left = unités prévues mais pas jugées (test coupé) ; un résultat pas sûr ne porte jamais de proposition de monter ni de descendre */
      return { res: { id: r.id, i: F.rank(r.id), n: F.LEVELS.length, sure: !!r.sure, top: !!r.sure && !!r.top, why: String(r.why || "").slice(0, 8), q: Math.max(0, Math.floor(Number(r.q) || 0)), ts: Number(r.ts) || 0,
        dk: Math.max(0, Math.floor(Number(r.dk) || 0)), redo: Math.max(0, Number(r.redo) || 0), left: (Array.isArray(r.left) ? r.left : []).filter(function (u, i, a) { return F.UNIT[u] && !fam[u] && a.indexOf(u) === i; }),
        fam: fam, lv: F.rank(r.lv) >= 0 ? r.lv : r.id, prop: r.sure && /^(keep|up|down)$/.test(r.prop) ? r.prop : "keep" } };
    }
    try { st = window.ZooPlace && window.ZooPlace.famClean ? window.ZooPlace.famClean(x.st) : null; } catch (e) { st = null; }   /* état abîmé : le test repartira du début */
    return st && !st.done && Array.isArray(x.ids) ? { st: st, ids: x.ids.filter(function (k) { return typeof k === "string" && k.length < 24; }).slice(0, 20), from: Number(x.from) || 0, ans: ansClean(x.ans) } : null;
  }
  /* premières réponses déjà données pendant le test (gardées à travers une pause, pour noter chaque fait à la fin) : 6 par unité au plus */
  function ansClean(a) {
    var o = {};
    if (a && typeof a === "object") Object.keys(a).slice(0, 20).forEach(function (u) {
      if (F.UNIT[u] && Array.isArray(a[u])) o[u] = a[u].filter(function (y) { return y && F.unitOf(y.f) === u; }).slice(0, 6).map(function (y) { return { f: y.f, ok: !!y.ok, ms: Math.max(0, Math.min(120000, Number(y.ms) || 0)) }; });
    });
    return o;
  }
  /* le plan sur lequel un test a été commencé : s’il change pendant la pause (fait retiré, famille éteinte, nombre de questions), le test repart du début */
  function planKey(plan) { return JSON.stringify([plan.per, plan.first, plan.units.map(function (u) { return [u.id, u.prev, u.next]; })]); }
  function stKey(st) { return JSON.stringify([st.per, st.first, F.UNITS.filter(function (u) { return st.units[u.id]; }).map(function (u) { return [u.id, st.units[u.id].prev, st.units[u.id].next]; })]); }
  function placeNewer(a, b) {   /* un résultat gagne sur un test en cours, sauf si le test a été relancé après lui ; entre deux résultats le plus récent */
    if (!a || !b) return a || b || null;
    if (a.res && b.res) return (b.res.ts || 0) > (a.res.ts || 0) ? b : a;
    if (a.st && b.st) return (b.from || 0) !== (a.from || 0) ? ((b.from || 0) > (a.from || 0) ? b : a) : b.st.q > a.st.q ? b : a;   /* le test (re)commencé le plus récemment ; le même test : le plus avancé */
    var res = a.res ? a : b, st = a.res ? b : a;
    return (st.from || 0) > (res.res.ts || 0) ? st : res;
  }
  function local() { try { var o = JSON.parse(localStorage.getItem("zoo_faits:" + S.sid) || "null"); return o && typeof o === "object" ? o : {}; } catch (e) { return {}; } }
  /* aperçu de l’enseignant (« Essayer ») ou page sans élève connecté : rien n’est gardé, ni sur l’appareil ni sur le serveur */
  function store() { if (C.preview() || !S.sid) return; try { localStorage.setItem("zoo_faits:" + S.sid, JSON.stringify({ mem: mem, place: place })); } catch (e) {} }
  /* read === false : la progression n’a pas pu être lue (réseau). On ne sait pas ce que le serveur garde : rien n’est montré ni écrit pendant
     cette visite (surtout pas une mémoire vide, qui écraserait la vraie au premier envoi). */
  function load(progress, read) {
    if (read === false) { mem = null; place = null; return; }
    var p = progress && typeof progress === "object" ? progress : {}, loc = S.sid && !C.preview() ? local() : {};
    var srv = F.progressClean(p.faits), srvPlace = placeClean(p.place && p.place.faits), c;
    mem = newer(srv, F.progressClean(loc.mem));
    place = placeNewer(srvPlace, placeClean(loc.place));
    if (C.preview() || !S.sid || S.home || S.out) return;   /* à la maison et hors classe : les faits ne sont pas proposés, rien n’est repris ni écrit */
    /* une série acceptée par le serveur dont la mémoire n’a pas pu être rangée (réseau coupé juste après, autre tablette) n’est pas perdue :
       le nombre de séries réussies connu du serveur est repris ; les faits eux-mêmes se rempliront aux séries suivantes */
    c = cfg();
    F.UNITS.forEach(function (u) { var L = S.levels && S.levels["faits:" + u.id]; if (L) mem = F.adopt(mem, c, u.id, L.ok, L.r, Date.now()); });
    /* la copie de la tablette est en avance sur le serveur (envoi manqué la dernière fois) : on renvoie */
    if (JSON.stringify(mem) !== JSON.stringify(srv) || JSON.stringify(place) !== JSON.stringify(srvPlace)) { store(); flush(); }
  }
  /* envoi : relit la progression, y range la mémoire des faits et le positionnement, renvoie (contrôle de version, 4 essais) ; ne touche à rien d’autre */
  function flush() {
    if (C.preview() || !S.sid || !mem) return;
    if (busy) { again = true; return; }   /* un envoi est en route : celui-ci partira juste après, avec le dernier état */
    busy = true; again = false; since = Date.now(); var tries = 0;
    if (C.hold) C.hold(1);   /* compté parmi les envois en cours de la page : cadeaux, relevé de session, Boutique et Jeux attendent */
    function end() { busy = false; if (C.hold) C.hold(-1); if (again) { flush(); return; } var w = waiters; waiters = []; w.forEach(function (fn) { fn(); }); }
    function attempt() {
      C.rpc("student_get_progress_v2", { p_token: C.token() }).then(function (r) {
        if (!r || r.mode === "home") return null;
        var p = r.progress && typeof r.progress === "object" && !Array.isArray(r.progress) ? r.progress : {}, old = p.place && typeof p.place === "object" && !Array.isArray(p.place) ? p.place : {};
        var m2 = newer(F.progressClean(p.faits), mem), pl2 = placeNewer(placeClean(old.faits), place), kept = {};
        if (JSON.stringify(m2) === JSON.stringify(F.progressClean(p.faits)) && JSON.stringify(pl2) === JSON.stringify(placeClean(old.faits))) return null;
        Object.keys(old).forEach(function (k) { if (k !== "faits") kept[k] = old[k]; });
        if (pl2) kept.faits = pl2;
        p.faits = m2; p.place = kept; p.liveAge = null; p.liveAct = null;
        return C.rpc("student_save_progress_v2", { p_token: C.token(), p_progress: p, p_version: Number(r.version) || 0 });
      }).then(end, function (err) {
        if (/SYNC_CONFLICT/.test(String((err && err.message) || err)) && ++tries < 4) { setTimeout(attempt, 250 * tries); return; }
        end();   /* échec : la copie de la tablette reste en avance ; elle repart au prochain rangement ou à la prochaine ouverture (load) */
      });
    }
    attempt();
  }

  /* attendre la fin d’un envoi en route (4 s au plus après son départ) : la Boutique et les Jeux relisent la progression, ils ne doivent pas la lire en plein envoi */
  function idle(cb) { if (!busy) { cb(); return; } var did = false; function go() { if (!did) { did = true; cb(); } } waiters.push(go); setTimeout(go, Math.max(0, since + 4000 - Date.now())); }
  function sending() { return busy; }
  /* l’envoi dure encore à l’échéance (réseau lent) : on n’ouvre PAS le cadre, car il lirait la progression d’avant et, quand l’envoi aboutirait enfin,
     il croirait à tort à une « progression modifiée ailleurs ». Carte d’attente à la place : la série est gardée sur la tablette, le cadre s’ouvre tout seul
     dès que l’envoi est fini (open), « Réessayer » vérifie tout de suite, et le bouton « Mon étape suivante » de la page ramène à la mission. */
  function wait(box, v, open) {
    var old = box.querySelector(".fj-wait"); if (old) box.removeChild(old);
    var card = el("div", "card fj-wait"), what = v === "boutique" ? "La boutique" : "La salle de jeux", msg = el("p", "muted fj-wait-msg", ""), did = false;
    card.setAttribute("role", "status");
    card.appendChild(el("h2", "", "⏳ Ta série s’enregistre encore…"));
    card.appendChild(el("p", "", what + " s’ouvrira dès que c’est fini. Ta série est gardée sur cette tablette : rien n’est perdu."));
    function go() { if (did || !box.contains(card)) return; did = true; box.removeChild(card); open(); }
    card.appendChild(btn("secondary big-btn fj-retry", "🔄 Réessayer", function () {
      if (!busy) { go(); return; }
      msg.textContent = "Pas encore… Tu peux attendre ici, ou continuer ta mission et revenir plus tard.";
    }));
    card.appendChild(msg);
    box.appendChild(card);
    C.say("Ta série s’enregistre encore. Tu peux attendre ici, ou continuer ta mission.");
    waiters.push(go);
  }

  /* ---------- ce que l’accueil doit montrer ---------- */
  function diagNeed(m, c) { return !!(window.ZooPlace && window.ZooPlace.famStart) && F.diagDue(place, c, mem, m); }
  /* null = rien de spécial (la mission habituelle, avec la petite carte des faits) ; {t:"place"} = positionnement ; {t:"hero"} = les faits en mission */
  function now() {
    if (!F || !mem || C.preview() || S.out || S.home || C.grade() === "gs") return null;
    var m = mode(), c, L, g, pk; if (!m) return null;
    c = cfg(); L = lv(); g = goals();
    if (diagNeed(m, c) && F.diagPlan(c, L, mem).first.length) return { t: "place" };
    pk = F.pick(mem, c, L, Date.now());
    /* exercice donné : annoncé seulement si c’est bien lui que le Zoo propose (jamais une autre étape sous son nom) */
    if (pk && F.givenPending(mem, c) && (c.given.u === "auto" || pk.id === c.given.u)) return { t: "hero", given: true };
    if (m === "given") return null;
    if (m === "simple" && !(g.nombres || g.calcul)) return { t: "hero", only: true };
    if (pk && F.playedToday(mem, Date.now()) === 0) return { t: "hero" };   /* avec d’autres apprentissages : une série de faits par jour, puis la mission */
    return null;
  }
  function famLabel(u) { var Fm = F.FAM[u.fam]; return Fm.icon + " " + Fm.title; }
  function home(box, info) {
    info = info || {};
    var c = cfg(), L = lv(), t = Date.now(), list = F.choices(mem, c, L, t), todo = list.filter(function (x) { return x.p < 6; }), pk = todo[0] || null, sm = F.summary(mem, c, L, t);
    var card = el("div", "card home-hero fj-home");
    C.setPath("addition");
    card.appendChild(el("h2", "", info.given ? "🎯 Ma mission" : "🫧 Ma mission : les faits numériques"));
    if (info.given) card.appendChild(el("p", "muted fj-sub", "Exercice donné par ton enseignant"));
    if (!pk) {
      card.appendChild(el("p", "muted", list.length ? "Bravo ! Tu connais tes faits pour le moment. Ils reviendront bientôt en révision." : "Rien à apprendre pour le moment."));
    } else {
      var u = F.UNIT[pk.id], row = el("div", "home-step"), col = el("div", "home-col"), actions = el("div", "home-act-row");
      var b = btn("primary big-btn home-next go-next go-addition", famLabel(u), function () { play(pk.id); }), au = btn("secondary home-say", "🔊", function () { C.say("Ta mission : " + F.FAM[u.fam].say); });
      b.setAttribute("data-fj", pk.id); au.setAttribute("aria-label", "Écouter la consigne");
      b.appendChild(el("small", "home-sub", u.label + (pk.state === "due" ? " · révision" : "")));
      actions.appendChild(b); actions.appendChild(au); col.appendChild(actions); row.appendChild(col); card.appendChild(row);
    }
    /* libre dans un palier : les autres familles ouvertes restent à portée de doigt (boutons calmes : un seul bouton vert par écran) */
    var more = (pk ? todo.slice(1, 4) : list.slice(0, 4));
    if (more.length) {
      var w = el("div", "fj-more"); w.appendChild(el("p", "muted", pk ? "Ou bien :" : "Tu peux rejouer :"));
      more.forEach(function (x) { var o = btn("secondary fj-chip", famLabel(F.UNIT[x.id]), function () { play(x.id); }); o.setAttribute("data-fj", x.id); o.appendChild(el("small", "", F.UNIT[x.id].label)); w.appendChild(o); });
      card.appendChild(w);
    }
    if (sm.total) card.appendChild(el("p", "muted fj-sum", "⭐ " + sm.ok + " sur " + sm.total + (sm.total > 1 ? " étapes apprises" : " étape apprise")));
    if (info.side) card.appendChild(btn("secondary fj-back", "← Ma mission", function () { C.goTo("home"); }));
    box.appendChild(card); C.cub(card);
  }
  /* sous la mission habituelle : une petite porte vers les faits (jamais un second bouton vert) */
  function side(box) {
    if (!F || !mem || C.preview() || S.out || S.home || C.grade() === "gs" || !mode()) return;
    var card = el("div", "card fj-side"), b = btn("secondary fj-side-btn", "🫧 Mes faits numériques", function () { C.goTo("faits"); });
    b.setAttribute("data-fj-side", "1"); card.appendChild(b); box.appendChild(card);
  }

  /* ---------- une série : découverte, bulles, aide, fin ---------- */
  function play(uid, opts) {
    opts = opts || {};
    var c = cfg(), u = F.UNIT[uid], list = u ? F.series(mem || F.progressClean(null), c, uid, c.n) : [];
    if (!list.length) { C.goTo("home"); return; }
    if (!mem) mem = F.progressClean(null);
    run = { uid: uid, fam: u.fam, cfg: c, list: list, i: 0, ans: [], id: C.uuid(), replays: 0, helps: 0, times: [], rec: false };
    C.enter("faits", "addition");
    if (!mem.intro[u.fam] || opts.intro) intro(); else question();
  }
  function bubble(cls, n) { var b = el("span", "fj-b " + cls, F.fr(n)); if (String(n).length > 3) b.className += " fj-long"; return b; }
  function scene(q, onPick) {
    var sc = el("div", "fj-scene"), tg = el("div", "fj-target-wrap"), row = el("div", "fj-bubbles");
    tg.appendChild(bubble("fj-target", q.show));
    tg.appendChild(el("span", "fj-link", run.fam === "c10" ? "+ ? = 10" : run.fam === "dbl" ? "→ double ?" : "→ moitié ?"));
    q.choices.forEach(function (n) {
      var b = btn("fj-b fj-choice" + (String(n).length > 3 ? " fj-long" : ""), F.fr(n), onPick ? function () { onPick(n, b); } : null);
      b.setAttribute("data-n", n); if (!onPick) b.disabled = true; row.appendChild(b);
    });
    sc.appendChild(tg); sc.appendChild(row); return sc;
  }
  /* Découverte : un exemple animé, dit à voix haute, puis « À moi ! » (une fois par famille ; « ❓ » le remontre) */
  function intro() {
    var box = C.$("view"), Fm = F.FAM[run.fam], cur = run.list[run.i], alt = !!cur && cur.f === DEMO[run.fam].f, d = alt ? DEMO2[run.fam] : DEMO[run.fam], exText = alt ? d.ex : Fm.ex;
    var card = el("div", "card calc-card fj-card fj-intro"), me = run;
    C.clear(box);
    card.appendChild(el("h2", "", Fm.icon + " " + Fm.title));
    card.appendChild(el("p", "fj-ask", ASK[run.fam]));
    var sc = scene(d, null), ex = el("p", "fj-ex", exText), hand = el("span", "fj-hand", "👆"); hand.setAttribute("aria-hidden", "true");
    sc.appendChild(hand); card.appendChild(sc); card.appendChild(ex);
    var row = el("div", "crow"), go = btn("primary big-btn go-next", "▶ À moi !", function () { if (run !== me) return; mem.intro[me.fam] = 1; store(); question(); }), au = btn("secondary home-say", "🔊", tell);
    au.setAttribute("aria-label", "Écouter la consigne"); row.appendChild(go); row.appendChild(au); card.appendChild(row); box.appendChild(card);
    function tell() { C.say(Fm.say + " Par exemple : " + exText + " À toi !"); }
    function step() {
      if (run !== me || !box.contains(card)) return;
      var good = sc.querySelector('[data-n="' + d.ans + '"]');
      sc.classList.add("fj-demo"); if (good) good.classList.add("fj-ok"); sc.querySelector(".fj-target").classList.add("fj-ok"); ex.classList.add("on"); tone(784, 0.12);
    }
    setTimeout(step, 1100);
    if (voice()) setTimeout(function () { if (run === me && box.contains(card)) tell(); }, 350);
    window.scrollTo(0, 0);
  }
  /* aide après une erreur : on montre, on ne donne pas la réponse */
  function aid(q) {
    var w = el("div", "fj-aid"), i, g, half;
    if (run.fam === "c10") {
      g = el("div", "fj-ten"); for (i = 0; i < 10; i++) g.appendChild(el("span", i < q.show ? "on" : ""));
      w.appendChild(g); w.appendChild(el("p", "", q.show + " jetons. Combien de cases vides ?")); w.say = "Regarde la boîte de dix. Il y a " + q.show + " jetons. Compte les cases vides.";
    } else if (run.fam === "dbl") {
      if (q.show <= 10) { for (half = 0; half < 2; half++) { g = el("div", "fj-dots"); for (i = 0; i < q.show; i++) g.appendChild(el("span")); w.appendChild(g); } }
      w.appendChild(el("p", "fj-sum-line", F.fr(q.show) + " + " + F.fr(q.show) + " = ?")); w.say = "Le double, c’est deux fois le nombre : " + q.show + " plus " + q.show + ".";
    } else {
      if (q.show <= 20) { for (half = 0; half < 2; half++) { g = el("div", "fj-dots"); for (i = 0; i < q.show / 2; i++) g.appendChild(el("span")); w.appendChild(g); } }
      w.appendChild(el("p", "fj-sum-line", "? + ? = " + F.fr(q.show))); w.say = "La moitié, c’est partager en deux parts égales. Quel nombre, plus lui-même, fait " + q.show + " ?";
    }
    return w;
  }
  function question() {
    if (!run) return;
    if (run.i >= run.list.length) { finish(); return; }
    var me = run, it = run.list[run.i], q = F.question(it.f, null, run.fam === "c10" ? it.flip : null), box = C.$("view"), card = el("div", "card calc-card exo fj-card"), top = el("div", "exo-top");
    /* première réponse : notée une seule fois par question (me.ans[idx]) ; revoir l’exemple puis revenir ne la rejoue pas */
    var idx = run.i, first = !run.ans[idx], errs = 0, t0 = Date.now(), over = false, aidBox = null;
    C.stop(); C.clear(box);
    var quit = btn("exo-quit", "✕ Arrêter", function () { if (me.i >= 1) C.stopConfirm(); else C.goTo("home"); });
    var dots = el("div", "dots"); dots.setAttribute("role", "img"); dots.setAttribute("aria-label", "Question " + (run.i + 1) + " sur " + run.list.length);
    run.list.forEach(function (x, k) { dots.appendChild(el("span", "dot" + (k === me.i ? " cur" : k < me.i ? (me.ans[k] && me.ans[k].ok ? " good" : " miss") : ""))); });
    var help = btn("exo-tool fj-help", "❓", function () { if (over || run !== me) return; me.replays++; intro(); }); help.setAttribute("aria-label", "Revoir l’exemple");
    var au = btn("exo-tool fj-say", "🔊", function () { me.replays++; C.say(q.say); }); au.setAttribute("aria-label", "Écouter la question");
    top.appendChild(quit); top.appendChild(dots); top.appendChild(help); top.appendChild(au); card.appendChild(top);
    card.appendChild(el("p", "fj-ask", ASK[run.fam]));
    var fb = el("p", "fj-fb", " "); fb.setAttribute("role", "status");
    function pick(n, b) {
      if (over || run !== me) return;
      if (n === q.ans) {
        over = true;
        if (first) { me.ans[idx] = { f: it.f, ok: true, ms: Date.now() - t0 }; me.times.push(Date.now() - t0); }
        b.classList.add("fj-ok"); sc.querySelector(".fj-target").classList.add("fj-ok"); sc.classList.add("fj-done");
        Array.prototype.forEach.call(sc.querySelectorAll(".fj-choice"), function (x) { x.disabled = true; });
        fb.textContent = first ? "✅ Oui !" : "✅ " + q.why; fb.className = "fj-fb good"; tone(first ? 880 : 660, 0.12);
        setTimeout(function () { if (run === me && me.i === idx && box.contains(card)) { me.i++; question(); } }, first ? 650 : 1500);   /* écran quitté entre-temps : on ne redessine rien */
        return;
      }
      /* erreur : seule la première réponse compte ; la bulle s’efface, l’aide arrive, l’élève réessaie */
      if (first) { first = false; me.ans[idx] = { f: it.f, ok: false, ms: Date.now() - t0 }; me.helps++; }
      errs++; b.disabled = true; b.classList.add("fj-bad"); tone(220, 0.14);
      if (!aidBox) { aidBox = aid(q); card.insertBefore(aidBox, fb); }
      fb.textContent = errs >= 2 ? q.why : "Pas encore. Regarde, puis essaie encore."; fb.className = "fj-fb";
      if (errs >= 2) { var good = sc.querySelector('[data-n="' + q.ans + '"]'); if (good) good.classList.add("fj-hint"); }
      if (voice()) C.say(errs >= 2 ? q.why : aidBox.say);
    }
    var sc = scene(q, pick); card.appendChild(sc); card.appendChild(fb); box.appendChild(card); window.scrollTo(0, 0);
    if (!first) { aidBox = aid(q); card.insertBefore(aidBox, fb); fb.textContent = "Regarde, puis essaie encore."; }   /* question déjà ratée une fois : l’aide reste */
    if (voice()) setTimeout(function () { if (run === me && me.i === idx && !over && first && box.contains(card)) C.say(q.say); }, 300);
  }
  function median(a) { if (!a.length) return 0; var s = a.slice().sort(function (x, y) { return x - y; }); return s[Math.floor(s.length / 2)]; }
  function finish() {
    var me = run, box = C.$("view"), n = me.list.length, g = me.ans.filter(function (a) { return a && a.ok; }).length, pass = Math.min(100, Math.max(50, Number(S.settings && S.settings.pass) || 80)), local = g * 100 >= pass * n;
    C.stop(); C.clear(box);
    if (C.preview()) {
      var pc = el("div", "card calc-card stage");
      pc.appendChild(el("h2", "", "Série terminée !")); pc.appendChild(el("p", "", g + " bulles trouvées du premier coup sur " + n + " · " + (local ? "Série réussie" : "Seuil de réussite : " + pass + " %")));
      pc.appendChild(btn("primary big-btn", "Rejouer", function () { play(me.uid, { intro: true }); })); box.appendChild(pc); return;
    }
    var wait = el("div", "card calc-card stage"), info = el("p", "msg", "Je range ton résultat…"), row = el("div", "crow");
    wait.appendChild(el("h2", "", "Bravo, tu as fini !")); wait.appendChild(info); wait.appendChild(row); box.appendChild(wait);
    /* récompenses coupées pour les faits (réglage de l’enseignant) : la série est jugée ici et rangée dans la mémoire, sans pièce ni roue */
    if (me.cfg.reward === false) { done({ success: local, coins: null, off: true }); return; }
    function send() {
      C.rpc("lab_student_submit_round", { p_token: C.token(), p_round: me.id, p_activity: "addition", p_level: me.uid, p_correct: g, p_total: n,
        p_stats: { replays: me.replays, helps: me.helps, ms: median(me.times), nums: [], calcs: [] } }).then(done, function (err) {
        if (err && /HORS_CLASSE/.test(String(err.message || err))) { try { sessionStorage.setItem("zoo_mode_change", "out"); } catch (e) {} location.reload(); return; }
        info.className = "msg bad"; info.textContent = "Je n’ai pas pu ranger ton résultat."; C.clear(row);
        row.appendChild(btn("primary big-btn go-next", "Réessayer", function () { info.className = "msg"; info.textContent = "Je range ton résultat…"; C.clear(row); send(); }));
      });
    }
    function done(res) {
      var key = "faits:" + me.uid, before = (S.levels[key] || {}).ok || 0, success, after, star, away = !!res.home;
      if (res.inserted && res.level) S.levels[key] = res.level;
      after = (S.levels[key] || {}).ok || 0;
      /* série déjà rangée (réponse perdue puis « Réessayer ») : le serveur ne redit pas le résultat ; on garde le calcul de la tablette */
      success = res.inserted === false && !res.level ? local : !!res.success;
      /* une série = un seul rangement dans la mémoire (jamais deux, même après « Réessayer ») ; série rangée « à la maison » : rien dans la mémoire */
      if (!away && !me.rec) { me.rec = true; mem = F.record(mem, me.cfg, me.uid, me.ans, success, Date.now()); store(); flush(); }
      if (!S.noReward && !away && success && res.shared && res.coins) C.claimCoins();
      star = !S.noReward && !away && !res.off && success && res.inserted && Math.min(after, 2) > Math.min(before, 2);
      if (star) S.wheels++;
      C.panels();
      if (star) C.wheel(function () { bilan(res, success, away); }); else bilan(res, success, away);
    }
    function bilan(res, success, away) {
      C.enter("faits", "addition"); document.body.classList.remove("listen-focus");
      C.clear(box);
      var card = el("div", "card calc-card stage fj-end"), c = me.cfg, x = mem.u[me.uid] || {}, st = F.unitState(mem, c, me.uid, Date.now()), stars = el("div", "bstars fj-stars"), i, enc, inf, miss = [];
      card.appendChild(el("h2", "", "Série terminée !"));
      for (i = 0; i < c.need; i++) stars.appendChild(el("span", i < Math.min(x.ok || 0, c.need) ? "on" : "", "⭐"));
      stars.setAttribute("role", "img"); stars.setAttribute("aria-label", Math.min(x.ok || 0, c.need) + " sur " + c.need); card.appendChild(stars);
      var score = "Tu as trouvé " + g + (g > 1 ? " bulles" : " bulle") + " du premier coup sur " + n + ".";
      enc = away ? "Bravo ! Bel entraînement." : !success ? "Continue, tu progresses ! Tu peux refaire cette série."
        : F.mastered(st) ? "Bravo ! Tu connais ces faits. Ils reviendront en révision." : "Bravo ! Encore une série réussie pour les valider.";
      card.appendChild(el("p", "msg good", enc)); card.appendChild(el("p", "", score));
      inf = el("p", "msg " + (success ? "good" : ""));
      if (success && !away && !S.noReward && !res.off && res.coins != null) inf.textContent = !res.coins ? "🎉 Réussi ! Ta pièce du jour est déjà gagnée, bravo !" : "🎉 Réussi ! +" + res.coins + " pièce" + (res.coins > 1 ? "s" : "") + " d’or";
      else if (success) inf.textContent = "🎉 Réussi !";
      if (inf.textContent) card.appendChild(inf);
      me.ans.forEach(function (a) { if (a && !a.ok && miss.indexOf(a.f) < 0) miss.push(a.f); });
      if (miss.length) {
        var rv = el("div", "fj-miss"); rv.appendChild(el("p", "muted", "À revoir :"));
        miss.slice(0, 6).forEach(function (f) { rv.appendChild(el("span", "fj-fact", F.fact(f).text)); }); card.appendChild(rv);
      }
      var r2 = el("div", "crow");
      if (success) { r2.appendChild(btn("primary big-btn go-next", "Ma mission ➜", function () { C.goTo("home"); })); r2.appendChild(btn("secondary big-btn", "Rejouer", function () { play(me.uid); })); }
      else { r2.appendChild(btn("primary big-btn go-next", "Je réessaie", function () { play(me.uid); })); r2.appendChild(btn("secondary big-btn", "Ma mission", function () { C.goTo("home"); })); }
      card.appendChild(r2); box.appendChild(card); run = null; C.panels(); C.cubReact(success);
      if (voice()) setTimeout(function () { if (box.contains(card)) C.say(score + " " + enc); }, 400);
      window.scrollTo(0, 0);
    }
    send();
  }

  /* ---------- positionnement : questions et rangement (les écrans sont ceux de labo-calcul.html) ---------- */
  function diagStart() {
    /* reprise après une pause : seulement si le plan est exactement celui du départ (mêmes unités, mêmes liens, même nombre de questions) ;
       sinon le test repart du début sur le plan du jour (jamais une unité retirée entre-temps) */
    var c = cfg(), plan = F.diagPlan(c, lv(), mem), same = !!(place && place.st && stKey(place.st) === planKey(plan)), st = same ? place.st : window.ZooPlace.famStart(plan);
    place = { st: st, ids: plan.first.slice(), from: same && place.from ? place.from : Date.now(), ans: same ? ansClean(place.ans) : {} }; DG = { cfg: c, lv: lv(), facts: {}, ans: place.ans };
    store();
    return { st: st, ids: plan.first.slice() };
  }
  function diagQ(nx) {
    if (!DG) DG = { cfg: cfg(), lv: lv(), facts: {}, ans: (place && place.ans) || {} };
    var list = DG.facts[nx.u] || (DG.facts[nx.u] = F.diagFacts(DG.cfg, nx.u, 6)), f = list[nx.k % list.length], q = F.question(f), fam = F.UNIT[nx.u].fam;
    return { type: "faits", f: f, u: nx.u, key: f + "|" + q.show, answer: q.ans, choices: q.choices, say: q.say,
      text: fam === "c10" ? q.show + " + … = 10" : fam === "dbl" ? "double de " + F.fr(q.show) + " = …" : "moitié de " + F.fr(q.show) + " = …" };
  }
  function diagAnswer(q, ok, ms) { if (!DG) return; (DG.ans[q.u] || (DG.ans[q.u] = [])).push({ f: q.f, ok: !!ok, ms: ms }); store(); }
  function diagPause() { store(); flush(); }
  /* fin du test : bilan par famille, proposition pour l’enseignant ; rien n’est validé (le diagnostic ne compte pas comme une série) */
  function diagEnd(st) {
    var r = window.ZooPlace.famResult(st), c = DG ? DG.cfg : cfg(), L = DG ? DG.lv : lv(), b = F.bilan(r, c, L), t = Date.now();
    Object.keys(r.fam).forEach(function (u) { mem = F.record(mem, c, u, (DG && DG.ans[u]) || [], r.fam[u].st === "a", t, { diag: true }); });
    /* test pas fiable (coupé, temps écoulé, majorité de « Je ne sais pas ») : bilan partiel, niveau inchangé, aucune proposition (F.bilan) */
    /* redo = la demande de l’enseignant à laquelle ce résultat répond (F.redoDue : indépendant de l’horloge de la tablette) */
    place = { res: { id: b.to, i: F.rank(b.to), n: F.LEVELS.length, sure: !!r.sure && !b.partial, top: !b.partial && b.prop === "up", why: r.why, q: r.q, dk: r.dk, ts: t, redo: c.redo || 0, fam: r.fam, left: r.left || [], lv: L, prop: b.prop } };
    DG = null; store(); flush();
  }
  function init(ctx) { C = ctx; S = ctx.S; return api; }
  var api = { init: init, load: load, now: now, home: home, side: side, play: play, flush: flush, idle: idle, busy: sending, wait: wait, diagStart: diagStart, diagQ: diagQ, diagAnswer: diagAnswer, diagPause: diagPause, diagEnd: diagEnd,
    going: function () { return !!(place && place.st); }, mem: function () { return mem; }, place: function () { return place; }, mode: mode, running: function () { return run; } };
  window.ZooFaitsJeu = F ? api : null;
})();
