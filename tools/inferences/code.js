  /* Règles communes (Zoo élève, espace enseignant). Réglage de l’enseignant : settings.infer.items[id] = {t, q, a:[3], ok, p:[3]} (texte modifié). */
  var BY = {}, PER = 3;
  ITEMS.forEach(function (x, i) { x.n = i + 1; BY[x.id] = x; });
  function str(v, max) { return String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, max); }
  function cleanItem(x) {
    if (!x || typeof x !== "object") return null;
    var t = str(x.t, 900), q = str(x.q, 200), a = (Array.isArray(x.a) ? x.a : []).slice(0, 3).map(function (s) { return str(s, 80); });
    var p = (Array.isArray(x.p) ? x.p : []).slice(0, 3).map(function (s) { return str(s, 12); }), ok = Math.floor(Number(x.ok));
    if (!t || !q || a.length !== 3 || a.some(function (s) { return !s; }) || !(ok >= 0 && ok <= 2)) return null;
    while (p.length < 3) p.push("");
    return { t: t, q: q, a: a, ok: ok, p: p };
  }
  function clean(cfg) {
    var out = { items: {} }, src = cfg && cfg.items && typeof cfg.items === "object" && !Array.isArray(cfg.items) ? cfg.items : {};
    Object.keys(src).forEach(function (id) { var it = BY[id] && cleanItem(src[id]); if (it) out.items[id] = it; });
    return out;
  }
  /* un texte tel que l’élève l’aura : celui de l’enseignant s’il l’a modifié, sinon celui du Zoo */
  function get(id, cfg) {
    var base = BY[id]; if (!base) return null;
    var mine = cfg && cfg.items && cfg.items[id], src = mine || base;
    return { id: id, n: base.n, t: src.t, q: src.q, a: src.a.slice(), ok: src.ok, p: src.a.map(function (s, i) { return (src.p && src.p[i]) || base.p[i] || "❓"; }), own: !!mine };
  }
  function themeOf(id) { var i = BY[id] ? BY[id].n - 1 : -1; return THEMES.filter(function (t) { return i >= t.from && i < t.to; })[0] || null; }
  /* les prochains textes d’un élève : dans l’ordre des fiches, ceux qu’il n’a pas encore écoutés (res = {id: 1 juste, 0 faux}) */
  function next(res, n) {
    res = res && typeof res === "object" ? res : {};
    return ITEMS.filter(function (x) { return res[x.id] == null; }).slice(0, n || PER).map(function (x) { return x.id; });
  }
  function progressClean(o) {
    var out = { res: {}, loop: {}, tries: 0 };
    if (o && typeof o === "object") {
      if (o.res && typeof o.res === "object") Object.keys(o.res).forEach(function (id) { if (BY[id]) out.res[id] = Number(o.res[id]) > 0 ? 1 : 0; });
      if (o.loop && typeof o.loop === "object") Object.keys(o.loop).slice(0, 200).forEach(function (k) { if (o.loop[k]) out.loop[k] = true; });
      out.tries = Math.max(0, Math.min(9999, Math.floor(Number(o.tries) || 0)));
    }
    return out;
  }
  /* score d’un élève : textes écoutés, réponses justes du premier coup */
  function score(o) { var r = progressClean(o).res, ids = Object.keys(r); return { done: ids.length, ok: ids.filter(function (id) { return r[id] === 1; }).length, total: ITEMS.length }; }
  window.ZooInfer = { THEMES: THEMES, ITEMS: ITEMS, PER: PER, clean: clean, cleanItem: cleanItem, get: get, themeOf: themeOf, next: next, progressClean: progressClean, score: score };
