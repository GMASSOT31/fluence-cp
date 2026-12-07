/* Onglet admin « Bilan du projet » (enseignants.html) : une page lisible par un non-technicien, imprimable en A4.
   Tous les chiffres viennent de stats-projet.json (fabriqué par `node tools/stats-projet.mjs . > stats-projet.json`) :
   aucun chiffre n’est écrit ici, aucun appel extérieur, aucun texte de conversation. Heures = estimation, le reste est mesuré. */
(function () {
  var NS = "http://www.w3.org/2000/svg";
  var LANGS = [["html", "Pages (HTML)", "#5b3fd0"], ["js", "Programmes (JavaScript)", "#3f7fd0"], ["sql", "Base de données (SQL)", "#2e9b91"], ["py", "Outils (Python)", "#d48b2d"], ["css", "Styles (CSS)", "#d0508f"]];
  var MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  function mk(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function sv(tag, at) { var e = document.createElementNS(NS, tag); Object.keys(at || {}).forEach(function (k) { e.setAttribute(k, at[k]); }); return e; }
  function nb(n) { return (Number(n) || 0).toLocaleString("fr-FR"); }
  function approx(n) { n = Number(n) || 0; var p = n >= 100000 ? 1000 : n >= 10000 ? 500 : n >= 1000 ? 100 : 1; return nb(Math.round(n / p) * p); }
  function day(iso, short) { var d = String(iso || "").slice(0, 10).split("-"); if (d.length < 3) return ""; var j = Number(d[2]); return (j === 1 ? "1er" : j) + " " + MONTHS[Number(d[1]) - 1] + (short ? "" : " " + d[0]); }
  function block(title) { var s = mk("section", "bp-block"); if (title) s.append(mk("h3", null, title)); return s; }

  /* Courbe : commits par semaine, valeur au survol (ou au toucher) */
  function chart(weeks) {
    var W = 720, H = 220, L = 40, R = 14, T = 16, B = 34, max = Math.max.apply(null, weeks.map(function (w) { return w.commits; }).concat([1]));
    var top = Math.ceil(max / 100) * 100 || 100, n = weeks.length;
    function x(i) { return L + (n > 1 ? i * (W - L - R) / (n - 1) : (W - L - R) / 2); }
    function y(v) { return T + (1 - v / top) * (H - T - B); }
    var wrap = mk("div", "bp-chart"), svg = sv("svg", { viewBox: "0 0 " + W + " " + H, role: "img" });
    svg.setAttribute("aria-label", "Modifications enregistrées par semaine : " + weeks.map(function (w) { return "semaine du " + day(w.week, true) + ", " + w.commits; }).join(" ; "));
    [0, top / 2, top].forEach(function (v) {
      svg.append(sv("line", { x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: "#e3def5", "stroke-width": 1 }));
      var t = sv("text", { x: L - 6, y: y(v) + 4, "text-anchor": "end", "font-size": 11, fill: "#6b7385" }); t.textContent = nb(v); svg.append(t);
    });
    var pts = weeks.map(function (w, i) { return x(i) + "," + y(w.commits); });
    svg.append(sv("polygon", { points: x(0) + "," + y(0) + " " + pts.join(" ") + " " + x(n - 1) + "," + y(0), fill: "#5b3fd0", "fill-opacity": .14 }));
    svg.append(sv("polyline", { points: pts.join(" "), fill: "none", stroke: "#5b3fd0", "stroke-width": 3, "stroke-linejoin": "round", "stroke-linecap": "round" }));
    var tip = mk("div", "bp-tip"); tip.hidden = true;
    var step = Math.max(1, Math.ceil(n / 9));
    weeks.forEach(function (w, i) {
      if (i % step === 0 || i === n - 1) { var t = sv("text", { x: x(i), y: H - 12, "text-anchor": i === 0 ? "start" : i === n - 1 ? "end" : "middle", "font-size": 11, fill: "#6b7385" }); t.textContent = day(w.week, true); svg.append(t); }
      var dot = sv("circle", { cx: x(i), cy: y(w.commits), r: 5, fill: "#fff", stroke: "#5b3fd0", "stroke-width": 3 });
      /* zone de survol large : toute la colonne de la semaine */
      var hit = sv("rect", { x: x(i) - (W - L - R) / (2 * Math.max(1, n - 1)), y: T, width: (W - L - R) / Math.max(1, n - 1), height: H - T - B, fill: "transparent", tabindex: 0 });
      var label = "Semaine du " + day(w.week) + " : " + nb(w.commits) + " modification" + (w.commits > 1 ? "s" : "");
      var title = sv("title"); title.textContent = label; hit.append(title);
      function show() { tip.textContent = label; tip.hidden = false; tip.style.left = (x(i) * 100 / W) + "%"; tip.style.top = (y(w.commits) * 100 / H) + "%"; dot.setAttribute("r", 7); }
      function hide() { tip.hidden = true; dot.setAttribute("r", 5); }
      ["mouseenter", "focus", "click"].forEach(function (ev) { hit.addEventListener(ev, show); });
      ["mouseleave", "blur"].forEach(function (ev) { hit.addEventListener(ev, hide); });
      svg.append(dot, hit);
    });
    wrap.append(svg, tip);
    return wrap;
  }

  /* Calendrier : une case par jour, du premier au dernier ; plus la case est foncée, plus la journée a été active */
  function calendar(days) {
    var wrap = mk("div", "bp-cal"), max = Math.max.apply(null, days.map(function (d) { return d.commits; }).concat([1]));
    wrap.setAttribute("role", "img"); wrap.setAttribute("aria-label", "Calendrier des jours travaillés");
    var first = new Date(days[0].day + "T12:00:00Z"), lead = (first.getUTCDay() + 6) % 7, i;
    ["L", "M", "M", "J", "V", "S", "D"].forEach(function (x) { wrap.append(mk("b", null, x)); });
    for (i = 0; i < lead; i++) wrap.append(mk("i", "v"));
    days.forEach(function (d) {
      var lv = !d.commits ? 0 : d.commits >= max * .5 ? 4 : d.commits >= max * .2 ? 3 : d.commits >= max * .07 ? 2 : 1, c = mk("i", "l" + lv);
      c.title = day(d.day) + " : " + (d.commits ? nb(d.commits) + " modification" + (d.commits > 1 ? "s" : "") : "pas de modification"); wrap.append(c);
    });
    return wrap;
  }
  /* Heures de la journée : 24 barres, en orange hors des heures de classe */
  function hoursChart(hours) {
    var wrap = mk("div", "bp-hours"), max = Math.max.apply(null, hours.concat([1]));
    wrap.setAttribute("role", "img"); wrap.setAttribute("aria-label", "Modifications selon l’heure de la journée");
    hours.forEach(function (v, h) {
      var col = mk("span", h < 8 || h >= 17 ? "off" : "in"), bar = mk("i"); bar.style.height = Math.max(3, Math.round(v * 100 / max)) + "%";
      col.title = h + " h : " + nb(v) + " modification" + (v > 1 ? "s" : ""); col.append(bar, mk("small", null, h % 3 === 0 ? h + " h" : "")); wrap.append(col);
    });
    return wrap;
  }
  /* Rangée de petits symboles (une journée, une soirée…) */
  function pictos(n, cls) { var d = mk("div", "bp-pic " + cls); for (var i = 0; i < Math.min(120, Math.ceil(n)); i++) { var x = mk("i"); if (i + 1 > n) x.style.opacity = String(n - i); d.append(x); } return d; }
  function twoBars(rows) {
    var d = mk("div", "bp-two"), max = Math.max.apply(null, rows.map(function (r) { return r[1]; }).concat([1]));
    rows.forEach(function (r) { var line = mk("div"), bar = mk("i"); bar.style.width = Math.max(1, r[1] * 100 / max) + "%"; bar.style.background = r[2]; line.append(mk("span", null, r[0]), bar, mk("strong", null, r[3])); d.append(line); });
    return d;
  }

  function build(S) {
    var g = S.git || {}, c = S.claudeCodeLocal || {}, cl = S.claudeCloud || {}, ai = S.claudeAiConversations || {}, M = S.method || {}, loc = g.linesOfCode || {}, E = g.equivalents || {}, K = g.classicModel || {}, O = g.offHours || {};
    var weeks = Array.isArray(g.commitsPerWeek) ? g.commitsPerWeek : [], page = mk("div", "bp-page"), H = Math.round(g.estimatedHours);
    /* 1. en-tête */
    var head = mk("header", "bp-head");
    head.append(mk("h2", null, "Zoo de lecture : le bilan du projet"));
    head.append(mk("p", "bp-sub", "Du " + day(g.firstCommit) + " au " + day(g.lastCommit) + " · " + nb(g.calendarDays) + " jours"));
    head.append(mk("p", "bp-date", "Chiffres au " + day(S.generatedAt)));
    page.append(head);
    /* 2. cinq grandes tuiles */
    var tiles = mk("div", "bp-tiles");
    [[nb(g.activeDays), "jours de travail", "sur " + nb(g.calendarDays) + " jours"],
     [nb(H) + " h", "heures de travail", "estimé, minimum", true],
     [nb(g.commits), "modifications enregistrées", "« commits »"],
     [nb(g.linesOfCodeTotal), "lignes de code", "dans le site aujourd’hui"],
     cl.estimatedPrompts ? ["≈ " + nb(cl.estimatedPrompts), "demandes envoyées à Claude", "estimé", true] : [nb(c.prompts), "demandes envoyées à Claude", "« prompts », chiffre minimum"]].forEach(function (t) {
      var d = mk("div", "bp-tile" + (t[3] ? " est" : "")); d.append(mk("strong", null, t[0]), mk("span", null, t[1]), mk("small", null, t[2])); tiles.append(d);
    });
    page.append(tiles);
    /* 3. le temps de travail, en équivalents */
    if (E.workDays) {
      var eq = block("Environ " + nb(H) + " heures de travail (estimé), c’est…"), cards = mk("div", "bp-eq");
      [[nb(E.workDays), "journées complètes de " + nb(E.hoursPerDay) + " h", pictos(E.workDays, "day")],
       [nb(E.fullTimeWeeks), "semaines à temps plein (" + nb(E.hoursPerWeek) + " h)", pictos(E.fullTimeWeeks, "week")],
       [nb(E.evenings), "soirées de " + nb(E.hoursPerEvening) + " h", pictos(E.evenings, "eve")]].forEach(function (x) {
        var card = mk("div"); card.append(mk("strong", null, x[0]), mk("span", null, x[1]), x[2]); cards.append(card);
      });
      eq.append(cards);
      var gauge = mk("div", "bp-gauge"), fill = mk("i"); fill.style.width = Math.min(100, E.fullTimeShare) + "%"; gauge.append(fill);
      gauge.setAttribute("role", "img"); gauge.setAttribute("aria-label", E.fullTimeShare + " % d’un temps plein");
      var gl = mk("p", "bp-strong"); gl.textContent = "Soit " + nb(E.fullTimeShare) + " % d’un temps plein pendant " + nb(weeks.length) + " semaines, en plus de la classe : " + nb(E.hoursPerActiveDay) + " h en moyenne chaque jour travaillé.";
      eq.append(gauge, gl, mk("p", "bp-note", "Chiffre minimum : seul le travail autour des modifications enregistrées est compté. La conception, les essais en classe et la rédaction des contenus s’y ajoutent."));
      page.append(eq);
    }
    /* 4 et 5. calendrier des jours travaillés, heures de la journée */
    var duo1 = mk("div", "bp-duo");
    if (Array.isArray(g.commitsPerDay) && g.commitsPerDay.length) {
      var cal = block(nb(g.activeDays) + " jours travaillés sur " + nb(g.calendarDays));
      cal.append(calendar(g.commitsPerDay));
      cal.append(mk("p", "bp-note", "Une case par jour, plus foncée quand la journée a été plus active. Jusqu’à " + nb(g.longestStreakDays) + " jours d’affilée ; journée la plus active : " + nb((g.busiestDay || {}).commits) + " modifications le " + day((g.busiestDay || {}).day, true) + "."));
      duo1.append(cal);
    }
    if (Array.isArray(g.commitsPerHour) && O.percent != null) {
      var hr = block(nb(O.percent) + " % des modifications hors des heures de classe");
      hr.append(hoursChart(g.commitsPerHour));
      hr.append(mk("p", "bp-note", "Modifications selon l’heure. En orange : avant 8 h et à partir de 17 h. Les " + nb(O.percent) + " % comptent aussi le samedi et le dimanche."));
      duo1.append(hr);
    }
    page.append(duo1);
    /* 6 et 7. courbe d’activité, frise des étapes */
    var duo2 = mk("div", "bp-duo");
    var act = block("L’activité, semaine après semaine");
    var an = mk("p", "bp-note", "Modifications enregistrées chaque semaine."); an.append(mk("span", "bp-hover", " Passez sur un point pour voir la valeur.")); act.append(an);
    if (weeks.length) act.append(chart(weeks));
    duo2.append(act);
    var fr = block("Les grandes étapes"), ol = mk("ol", "bp-steps");
    (Array.isArray(S.milestones) ? S.milestones : []).forEach(function (m) { var li = mk("li"); li.append(mk("time", null, day(m.date)), mk("span", null, m.label)); ol.append(li); });
    fr.append(ol); duo2.append(fr); page.append(duo2);
    /* 8. le code : répartition, lignes écrites et gardées, repère « développement classique » */
    var rep = block("Le code : " + nb(g.linesOfCodeTotal) + " lignes, soit environ " + nb(E.pagesOfCode) + " pages"), bar = mk("div", "bp-bar"), leg = mk("ul", "bp-legend"), tot = Math.max(1, Number(g.linesOfCodeTotal) || 0);
    bar.setAttribute("role", "img"); bar.setAttribute("aria-label", "Répartition des lignes de code par langage");
    LANGS.forEach(function (l) {
      var v = Number(loc[l[0]]) || 0, pc = Math.round(v * 100 / tot);
      if (!v) return;
      var seg = mk("span"); seg.style.width = (v * 100 / tot) + "%"; seg.style.background = l[2]; seg.title = l[1] + " : " + nb(v) + " lignes (" + pc + " %)"; bar.append(seg);
      var li = mk("li"), dot = mk("i"); dot.style.background = l[2]; li.append(dot, mk("span", null, l[1]), mk("strong", null, nb(v) + " · " + pc + " %")); leg.append(li);
    });
    rep.append(bar, leg);
    rep.append(twoBars([["Lignes écrites", Number(g.linesAdded) || 0, "#d48b2d", nb(g.linesAdded)], ["Lignes gardées", tot, "#5b3fd0", nb(g.linesOfCodeTotal)]]));
    if (E.writtenPerKeptLine) rep.append(mk("p", "bp-strong", "Pour 1 ligne présente aujourd’hui, près de " + nb(Math.round(E.writtenPerKeptLine)) + " ont été écrites : le site a été repris, corrigé et amélioré sans cesse."));
    if (K.personMonths) rep.append(mk("p", "bp-note", "Repère : réalisé de façon classique par un développeur, sans assistant, un logiciel de cette taille représente de l’ordre de " + nb(K.personMonths) + " mois de travail à temps plein (modèle d’estimation COCOMO, repère théorique)."));
    page.append(rep);
    /* 9. trois phrases, calculées à partir des chiffres */
    var say = block("Ce que cela représente"), ul = mk("ul", "bp-say");
    var perDay = g.activeDays ? Math.round(g.commits / g.activeDays) : 0;
    [nb(g.activeDays) + " jours de travail en " + nb(weeks.length) + " semaines, environ " + nb(H) + " heures (estimé) : " + nb(perDay) + " modifications enregistrées par jour travaillé, en moyenne.",
     "Rien n’est publié sans être testé : " + nb(g.mergedPullRequests) + " mises en ligne successives et " + nb(g.migrations) + " évolutions de la base de données.",
     "Un travail piloté de bout en bout par un enseignant : " + (cl.sessions ? nb(cl.sessions) + " sessions de travail avec l’assistant Claude (mesuré), entre " + nb(cl.estimatedPromptsLow) + " et " + nb(cl.estimatedPromptsHigh) + " demandes écrites (estimé)" : nb(c.prompts) + " demandes écrites") + (ai.label ? ", et " + ai.label : "") + "."
    ].forEach(function (t) { ul.append(mk("li", null, t)); });
    say.append(ul); page.append(say);
    /* 10. pied de page : méthode */
    var foot = mk("footer", "bp-foot");
    foot.append(mk("strong", null, "Méthode de calcul"));
    ["Chiffres au " + day(S.generatedAt) + ", lus dans l’historique du projet (Git). Heures et demandes estimées, autres chiffres mesurés.",
     (M.estimatedHours || "") + " " + (M.equivalents || ""),
     (M.prompts || "") + " " + (M.classicModel || ""),
     "Hors des heures de classe : " + (O.rule || "") + ". Sessions Claude Code de cet ordinateur uniquement, chiffres minimum. Aucun texte de conversation n’est enregistré, seulement des compteurs."
    ].forEach(function (t) { foot.append(mk("p", null, t)); });
    page.append(foot);
    return page;
  }

  var cache = null;
  function render(box) {
    if (!box) return;
    if (cache) { paint(box, cache); return; }
    box.replaceChildren(mk("p", "muted", "Chargement des chiffres…"));
    fetch("stats-projet.json?x=" + Date.now(), { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (S) {
      cache = S; paint(box, S);
    }).catch(function () { box.replaceChildren(mk("p", "muted", "Les chiffres du bilan ne sont pas disponibles (fichier stats-projet.json introuvable).")); });
  }
  function paint(box, S) {
    var bar = mk("div", "bp-actions"), pr = mk("button", "primary", "🖨️ Imprimer / PDF"); pr.type = "button"; pr.id = "bilanPrint";
    pr.onclick = function () { printPage(S); };
    bar.append(pr, mk("span", "muted", "Une page A4, fond clair. Dans la fenêtre d’impression, choisissez « Enregistrer au format PDF »."));
    box.replaceChildren(bar, build(S));
  }
  /* Impression : une copie de la page est posée seule dans le document (sans menu ni bandeau), puis retirée */
  function printPage(S) {
    var old = document.getElementById("bilanSheet"); if (old) old.remove();
    var sheet = mk("div", "bp-sheet"); sheet.id = "bilanSheet"; sheet.append(build(S));
    document.body.append(sheet); document.documentElement.classList.add("bilan-printing");
    function done() { document.documentElement.classList.remove("bilan-printing"); sheet.remove(); window.removeEventListener("afterprint", done); }
    window.addEventListener("afterprint", done);
    window.print();
  }
  window.ZooBilan = { render: render, build: build };
})();
