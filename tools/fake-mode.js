/* Faux « mode de la classe » pour les pages de test (jamais en ligne) : mêmes règles que les migrations 20261215 et 20261225
   (zoo__mode_info, zoo__mode_next, teacher_class_mode_get / _set). Chargé par les faux serveurs enseignant et élèves.
   Les réglages sont gardés dans localStorage « zoo_faux_mode » : la page enseignant (Ma classe) et les pages élèves
   (zoo-test.html?classe=c1, labo-calcul-test.html?classe=c1) voient donc la même classe.
   Horloge simulée : FauxMode.setNow("2026-12-07T10:00") (heure de Paris) ; FauxMode.setNow(null) = heure réelle.
   FauxMode.reset() efface tout. */
/* Garde-fou des pages d’essai : aucun appel « fetch » à la base du vrai serveur (…supabase.co/rest/…) ne quitte la page.
   Le Zoo élève d’essai en tentait un (labo-switch.js › lab_my_access, avec le jeton fictif) dès qu’un essai ne bloquait pas lui-même
   le réseau. L’appel échoue ici comme une coupure de réseau (ce que voyaient déjà les essais qui bloquent tout) et il est noté dans
   window.__dehors. Les faux serveurs (fake-labo-fetch.js…) qui répondent à la place du serveur passent avant ce garde-fou. */
(function () {
  var real = window.fetch;
  if (typeof real !== "function") return;
  window.__dehors = [];
  window.fetch = function (input) {
    var u = String(input && input.url ? input.url : input);
    if (/^https?:\/\/[^\/]*supabase\.co\/rest\//.test(u)) { window.__dehors.push(u.split("?")[0]); return Promise.reject(new TypeError("Page d’essai : aucun appel au vrai serveur")); }
    return real.apply(this, arguments);
  };
})();
(function () {
  var KEY = "zoo_faux_mode", TZ = "Europe/Paris";
  function load() { try { var d = JSON.parse(localStorage.getItem(KEY) || "null"); if (d && typeof d === "object" && d.classes) return d; } catch (e) {} return { classes: {}, now: null }; }
  function store(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} }
  function p2(n) { return (n < 10 ? "0" : "") + n; }
  /* heure de Paris « AAAA-MM-JJTHH:MM » d'un instant */
  function wall(date) {
    var f = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(date), o = {};
    f.forEach(function (x) { o[x.type] = x.value; });
    return o.year + "-" + o.month + "-" + o.day + "T" + o.hour + ":" + o.minute;
  }
  /* instant d'une heure de Paris */
  function inst(w) {
    var m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/.exec(w), guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
    for (var i = 0; i < 3; i++) { var back = wall(new Date(guess)), bm = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/.exec(back); guess += Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) - Date.UTC(+bm[1], +bm[2] - 1, +bm[3], +bm[4], +bm[5]); }
    return new Date(guess);
  }
  function nowDate() { var d = load(); return d.now ? inst(d.now) : new Date(); }
  function addDays(day, n) { var m = /^(\d{4})-(\d\d)-(\d\d)/.exec(day), d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3] + n)); return d.getUTCFullYear() + "-" + p2(d.getUTCMonth() + 1) + "-" + p2(d.getUTCDate()); }
  function isoDow(day) { var m = /^(\d{4})-(\d\d)-(\d\d)/.exec(day), d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay(); return d === 0 ? 7 : d; }
  var DEF_SCHEDULE = { "1": [["08:30", "16:30"]], "2": [["08:30", "16:30"]], "4": [["08:30", "16:30"]], "5": [["08:30", "16:30"]] };
  function row() { return { protection: "auto", tz: TZ, schedule: JSON.parse(JSON.stringify(DEF_SCHEDULE)), zone: null, frozen: false, frozen_until: null, outside: false, holidays: [], override: null, override_until: null }; }
  function info(classId, at) {
    var m = load().classes[classId], now = at || nowDate(), r;
    if (!m) return { mode: "legacy", why: "none" };
    var w = wall(now), day = w.slice(0, 10), time = w.slice(11);
    if (m.protection !== "off" && m.override && m.override_until && now < new Date(m.override_until)) r = { mode: m.override, why: "override", until: m.override_until };
    else if (m.frozen && (!m.frozen_until || now < new Date(m.frozen_until))) r = { mode: "home", why: "frozen", until: m.frozen_until };
    else if (m.protection === "off") return { mode: "legacy", why: "off" };
    else {
      var h = (m.holidays || []).filter(function (x) { return day >= x.from && day <= x.to; }).sort(function (a, b) { return a.to < b.to ? 1 : -1; })[0];
      if (h) r = { mode: "home", why: "holiday", label: h.label || "", until: inst(addDays(h.to, 1) + "T00:00").toISOString() };
      else {
        var slots = (m.schedule || {})[String(isoDow(day))] || [];
        r = slots.some(function (s) { return time >= s[0] && time < s[1]; }) ? { mode: "class", why: "ok" } : { mode: "home", why: "hours" };
      }
    }
    if (r.mode === "home") r.out = !!m.outside;
    return r;
  }
  function next(classId) {
    var m = load().classes[classId], now = nowDate();
    if (!m) return null;
    var cur = info(classId, now).mode, today = wall(now).slice(0, 10), bases = [today], cand = [];
    (m.holidays || []).forEach(function (h) { if (h.to >= today) bases.push(addDays(h.to, 1)); if (h.from > today) bases.push(h.from); });
    if (m.frozen_until && new Date(m.frozen_until) > now) bases.push(wall(new Date(m.frozen_until)).slice(0, 10));
    [m.override_until, m.frozen_until].forEach(function (t) { if (t) cand.push(new Date(t)); });
    bases.forEach(function (b) {
      for (var g = 0; g <= 7; g++) {
        var d = addDays(b, g); cand.push(inst(d + "T00:00"));
        ((m.schedule || {})[String(isoDow(d))] || []).forEach(function (s) { s.forEach(function (v) { cand.push(v === "24:00" ? inst(addDays(d, 1) + "T00:00") : inst(d + "T" + v)); }); });
      }
    });
    cand = cand.filter(function (t) { return t > now; }).sort(function (a, b) { return a - b; });
    for (var i = 0; i < cand.length; i++) if (info(classId, cand[i]).mode !== cur) return cand[i].toISOString();
    return null;
  }
  function get(classId) {
    var m = load().classes[classId], now = nowDate();
    if (!m) return { set: false, now: info(classId), server_now: now.toISOString() };
    var ov = m.override_until && new Date(m.override_until) > now;
    return { set: true, protection: m.protection, tz: m.tz, schedule: m.schedule, zone: m.zone, frozen: !!m.frozen, frozen_until: m.frozen_until,
      session_until: null, session_excluded: [], outside: !!m.outside, holidays: m.holidays || [],
      override: ov ? m.override : null, override_until: ov ? m.override_until : null, now: info(classId), next: next(classId), server_now: now.toISOString() };
  }
  function schedOK(p) {
    return !!p && typeof p === "object" && !Array.isArray(p) && Object.keys(p).every(function (k) {
      return /^[1-7]$/.test(k) && Array.isArray(p[k]) && p[k].length <= 4 && p[k].every(function (s) {
        return Array.isArray(s) && s.length === 2 && /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(s[0]) && /^(([01][0-9]|2[0-3]):[0-5][0-9]|24:00)$/.test(s[1]) && s[0] < s[1]; }); });
  }
  function holOK(p) {
    var D = /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
    return Array.isArray(p) && p.length <= 12 && p.every(function (h) {
      return h && typeof h === "object" && D.test(h.from || "") && D.test(h.to || "") && h.from <= h.to && String(h.label || "").length <= 40 && addDays(h.from, 0) === h.from && addDays(h.to, 0) === h.to; });
  }
  function set(classId, patch) {
    var d = load(), m = d.classes[classId] || row();
    if (!patch || typeof patch !== "object") throw { message: "Réglage inconnu" };
    if ("protection" in patch) { if (["off", "auto", "strict"].indexOf(patch.protection) < 0) throw { message: "Protection inconnue" }; m.protection = patch.protection; }
    if ("schedule" in patch) { if (!schedOK(patch.schedule)) throw { message: "Horaires incorrects" }; m.schedule = patch.schedule; }
    if ("outside" in patch) { if (typeof patch.outside !== "boolean") throw { message: "Réglage inconnu" }; m.outside = patch.outside; }
    if ("holidays" in patch) { if (!holOK(patch.holidays)) throw { message: "Dates de vacances incorrectes" }; m.holidays = patch.holidays; }
    if ("override" in patch) {
      if (patch.override === null) { m.override = null; m.override_until = null; }
      else if (patch.override === "class" || patch.override === "home") { m.override = patch.override; m.override_until = inst(addDays(wall(nowDate()).slice(0, 10), 1) + "T00:00").toISOString(); }
      else throw { message: "Exception inconnue" };
    }
    d.classes[classId] = m; store(d);
    window.FauxMode.calls.push({ classe: classId, patch: patch });
    return get(classId);
  }
  /* ===== Exercices et récompenses hors classe (migration 20261227) : mêmes règles que le serveur =====
     d.out = { students: {id: {rewards, games}}, assign: [{id, student_id, subject, spec, created_at, removed_at, done_at, last_done_at, done_count}], gains: [{assign_id, student_id, sticker, games, played, played_at}] }
     « games » (migration 20261228) : parties par exercice réussi, 1 par défaut ; un gain garde le nombre réglé au moment où il est accordé.
     Élève joué par une page de test : &hcid=<id de l'élève côté enseignant> (sinon l'identifiant du faux serveur). */
  function outData(d) { if (!d.out) d.out = { students: {}, assign: [], gains: [], seq: 0 }; return d.out; }
  function rewardsOn(o, sid) { return o.students[sid] ? o.students[sid].rewards !== false : true; }   /* pas de choix enregistré = cochée */
  function gamesOf(o, sid) { var k = o.students[sid] && Number(o.students[sid].games); return k >= 1 && k <= 3 ? k : 1; }
  function left(g) { return g.played_at ? 0 : (g.games || 1) - (g.played || 0); }   /* parties restantes d'un gain (anciens gains : 1) */
  function creditsOf(o, sid) { return o.gains.filter(function (x) { return x.student_id === sid; }).reduce(function (n, x) { return n + left(x); }, 0); }
  /* plafond par classe (migration 20261230) : d.out.max = {classe: 10|15|20}, 10 sans réglage ; cls = classe de l'élève (fournie par fake-auth) */
  function maxOf(o, cls) { var k = o.max && cls != null ? Number(o.max[cls]) : 0; return k === 15 || k === 20 ? k : 10; }
  function activeOf(o, sid) { return o.assign.filter(function (a) { return a.student_id === sid && !a.removed_at; }).length; }
  function outView(sid, cls) {
    var o = outData(load()), g = o.gains.filter(function (x) { return x.student_id === sid; });
    return { rewards: rewardsOn(o, sid), games: gamesOf(o, sid), max: maxOf(o, cls),
      list: o.assign.filter(function (a) { return a.student_id === sid && !a.removed_at; }).map(function (a) { return { id: a.id, subject: a.subject, spec: a.spec, created_at: a.created_at, done_at: a.done_at, last_done_at: a.last_done_at, done_count: a.done_count }; }),
      stickers: g.map(function (x) { return x.sticker; }), credits: creditsOf(o, sid) };
  }
  var out = {
    sid: function (def) { return (/[?&]hcid=([\w-]+)/.exec(location.search) || [])[1] || def; },
    view: outView,
    assign: function (sid, subject, spec, cls) {
      var d = load(), o = outData(d);
      if (subject !== "lecture" && subject !== "calcul") throw { message: "Matière inconnue" };
      if (!spec || typeof spec !== "object" || Array.isArray(spec) || JSON.stringify(spec).length > 1500) throw { message: "Exercice incorrect" };
      /* mêmes contrôles que teacher_out_assign (migration 20261227) : toute écriture est validée par le serveur */
      if (subject === "calcul" && (!/^[a-z_]{1,24}$/.test(String(spec.activity == null ? "" : spec.activity)) || !/^[A-Za-z0-9_-]{1,32}$/.test(String(spec.level == null ? "" : spec.level)))) throw { message: "Exercice incorrect" };
      if (subject === "lecture" && !/^[a-z]{1,16}$/.test(String(spec.type == null ? "" : spec.type))) throw { message: "Exercice incorrect" };
      var mx = maxOf(o, cls);
      if (activeOf(o, sid) >= mx && !window.FauxMode.outForce) throw { message: (mx === 10 ? "Dix" : mx === 15 ? "Quinze" : "Vingt") + " exercices hors classe au plus" };   /* plafond de la classe, lecture et calcul réunis (FauxMode.outForce : poser un dépassement déjà présent) */
      o.seq = (o.seq || 0) + 1;
      o.assign.push({ id: "hc" + o.seq, student_id: sid, subject: subject, spec: JSON.parse(JSON.stringify(spec)), created_at: nowDate().toISOString(), removed_at: null, done_at: null, last_done_at: null, done_count: 0 });
      store(d); window.FauxMode.outCalls.push({ assign: sid }); return outView(sid, cls);
    },
    remove: function (id, clsOf) {
      var d = load(), o = outData(d), a = o.assign.filter(function (x) { return x.id === id; })[0];
      if (!a) throw { message: "Accès refusé" };
      a.removed_at = a.removed_at || nowDate().toISOString(); store(d); return outView(a.student_id, clsOf ? clsOf(a.student_id) : null);
    },
    studentOf: function (id) { var a = outData(load()).assign.filter(function (x) { return x.id === id; })[0]; return a ? a.student_id : null; },
    maxGet: function (cls, sids) {
      var o = outData(load()), m = maxOf(o, cls);
      return { max: m, set: !!(o.max && o.max[cls]), over: (sids || []).filter(function (sid) { return activeOf(o, sid) > m; }).length };
    },
    maxSet: function (cls, k, sids) {
      if (k == null || [10, 15, 20].indexOf(Number(k)) < 0) throw { message: "Réglage inconnu" };
      var d = load(), o = outData(d); o.max = o.max || {}; o.max[cls] = Number(k); store(d); window.FauxMode.outCalls.push({ max: cls, n: Number(k) });
      return out.maxGet(cls, sids);
    },
    rewards: function (sid, on, cls) { var d = load(), o = outData(d); o.students[sid] = { rewards: !!on, games: gamesOf(o, sid) }; store(d); return outView(sid, cls); },
    games: function (sid, k, cls) {
      if (k == null || [1, 2, 3].indexOf(Number(k)) < 0) throw { message: "Réglage inconnu" };
      var d = load(), o = outData(d); o.students[sid] = { rewards: rewardsOn(o, sid), games: Number(k) }; store(d); window.FauxMode.outCalls.push({ games: sid, n: Number(k) }); return outView(sid, cls);
    },
    state: function (sid, classId) {
      var v = outView(sid);
      return { out: !!info(classId).out, rewards: v.rewards, stickers: v.stickers, credits: v.credits,
        list: v.list.map(function (a) { return { id: a.id, subject: a.subject, spec: a.spec, done: !!a.done_at }; }) };
    },
    done: function (sid, classId, id, stats) {
      if (!info(classId).out) throw { message: "EN_CLASSE" };
      var d = load(), o = outData(d), a = o.assign.filter(function (x) { return x.id === id && x.student_id === sid && !x.removed_at; })[0], gain = false, st = null, pa = null;
      if (!a) throw { message: "Exercice inconnu" };
      var first = !a.done_at, now = nowDate();
      if (first || !a.last_done_at || Date.now() - (a.realTs || 0) > 10000) { a.done_at = a.done_at || now.toISOString(); a.last_done_at = now.toISOString(); a.realTs = Date.now(); a.done_count++; a.last_stats = stats || null; }
      if (first && rewardsOn(o, sid) && !o.gains.some(function (g) { return g.assign_id === id; })) {
        st = o.gains.filter(function (g) { return g.student_id === sid; }).length; pa = gamesOf(o, sid); o.gains.push({ assign_id: id, student_id: sid, sticker: st, games: pa, played: 0, played_at: null }); gain = true;
      }
      store(d); window.FauxMode.outCalls.push({ done: id, gain: gain });
      return { done: true, first: first, gain: gain, sticker: st, parties: pa, credits: creditsOf(o, sid) };
    },
    play: function (sid, classId) {
      if (!info(classId).out) return { ok: false, reason: "class" };
      var d = load(), o = outData(d);
      if (!rewardsOn(o, sid)) return { ok: false, reason: "off" };
      var g = o.gains.filter(function (x) { return x.student_id === sid && !x.played_at; })[0];
      if (!g) return { ok: false, reason: "none" };
      g.played = (g.played || 0) + 1; if (g.played >= (g.games || 1)) g.played_at = nowDate().toISOString();
      store(d); window.FauxMode.outCalls.push({ play: 1 });
      return { ok: true, credits: creditsOf(o, sid) };
    },
    /* le Calcul hors classe n'accepte que les séries d'un exercice attribué hors classe */
    calcOk: function (sid, activity, level) { return outData(load()).assign.some(function (a) { return a.student_id === sid && a.subject === "calcul" && !a.removed_at && a.spec.activity === activity && a.spec.level === level; }); }
  };
  window.FauxMode = {
    out: out, outCalls: [],
    calls: [], info: info, next: next, get: get, set: set, wall: wall, inst: inst,
    setNow: function (w) { var d = load(); d.now = w || null; store(d); },
    reset: function () { try { localStorage.removeItem(KEY); } catch (e) {} }
  };
})();
