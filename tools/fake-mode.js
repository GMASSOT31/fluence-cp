/* Faux « mode de la classe » pour les pages de test (jamais en ligne) : mêmes règles que les migrations 20261215 et 20261225
   (zoo__mode_info, zoo__mode_next, teacher_class_mode_get / _set). Chargé par les faux serveurs enseignant et élèves.
   Les réglages sont gardés dans localStorage « zoo_faux_mode » : la page enseignant (Ma classe) et les pages élèves
   (zoo-test.html?classe=c1, labo-calcul-test.html?classe=c1) voient donc la même classe.
   Horloge simulée : FauxMode.setNow("2026-12-07T10:00") (heure de Paris) ; FauxMode.setNow(null) = heure réelle.
   FauxMode.reset() efface tout. */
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
  window.FauxMode = {
    calls: [], info: info, next: next, get: get, set: set, wall: wall, inst: inst,
    setNow: function (w) { var d = load(); d.now = w || null; store(d); },
    reset: function () { try { localStorage.removeItem(KEY); } catch (e) {} }
  };
})();
