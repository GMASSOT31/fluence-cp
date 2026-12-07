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

  function build(S) {
    var g = S.git || {}, c = S.claudeCodeLocal || {}, cl = S.claudeCloud || {}, ai = S.claudeAiConversations || {}, M = S.method || {}, loc = g.linesOfCode || {};
    var weeks = Array.isArray(g.commitsPerWeek) ? g.commitsPerWeek : [], page = mk("div", "bp-page");
    /* 1. en-tête */
    var head = mk("header", "bp-head");
    head.append(mk("h2", null, "Zoo de lecture : le bilan du projet"));
    head.append(mk("p", "bp-sub", "Du " + day(g.firstCommit) + " au " + day(g.lastCommit)));
    head.append(mk("p", "bp-date", "Chiffres au " + day(S.generatedAt)));
    page.append(head);
    /* 2. cinq grandes tuiles */
    var tiles = mk("div", "bp-tiles");
    [[nb(g.activeDays), "jours de travail", "jours avec au moins une modification"],
     [nb(Math.round(g.estimatedHours)) + " h", "heures de travail", "estimé", true],
     [nb(g.commits), "modifications enregistrées", "« commits »"],
     [nb(g.linesOfCodeTotal), "lignes de code", "dans le site aujourd’hui"],
     cl.estimatedPrompts ? ["≈ " + nb(cl.estimatedPrompts), "demandes envoyées à Claude", "estimé", true] : [nb(c.prompts), "demandes envoyées à Claude", "« prompts », chiffre minimum"]].forEach(function (t) {
      var d = mk("div", "bp-tile" + (t[3] ? " est" : "")); d.append(mk("strong", null, t[0]), mk("span", null, t[1]), mk("small", null, t[2])); tiles.append(d);
    });
    page.append(tiles);
    /* 3. courbe d’activité */
    var act = block("L’activité, semaine après semaine");
    var an = mk("p", "bp-note", "Nombre de modifications enregistrées chaque semaine."); an.append(mk("span", "bp-hover", " Passez sur un point pour voir la valeur.")); act.append(an);
    if (weeks.length) act.append(chart(weeks));
    page.append(act);
    /* 4. frise des étapes */
    var fr = block("Les grandes étapes"), ol = mk("ol", "bp-steps");
    (Array.isArray(S.milestones) ? S.milestones : []).forEach(function (m) { var li = mk("li"); li.append(mk("time", null, day(m.date)), mk("span", null, m.label)); ol.append(li); });
    fr.append(ol); page.append(fr);
    /* 5. répartition du code */
    var rep = block("De quoi le code est fait"), bar = mk("div", "bp-bar"), leg = mk("ul", "bp-legend"), tot = Math.max(1, Number(g.linesOfCodeTotal) || 0);
    bar.setAttribute("role", "img"); bar.setAttribute("aria-label", "Répartition des lignes de code par langage");
    LANGS.forEach(function (l) {
      var v = Number(loc[l[0]]) || 0, pc = Math.round(v * 100 / tot);
      if (!v) return;
      var seg = mk("span"); seg.style.width = (v * 100 / tot) + "%"; seg.style.background = l[2]; seg.title = l[1] + " : " + nb(v) + " lignes (" + pc + " %)"; bar.append(seg);
      var li = mk("li"), dot = mk("i"); dot.style.background = l[2]; li.append(dot, mk("span", null, l[1]), mk("strong", null, nb(v) + " lignes · " + pc + " %")); leg.append(li);
    });
    rep.append(bar, leg); page.append(rep);
    /* 6. trois phrases, calculées à partir des chiffres */
    var say = block("Ce que cela représente"), ul = mk("ul", "bp-say");
    var perDay = g.activeDays ? Math.round(g.commits / g.activeDays) : 0;
    [nb(g.activeDays) + " jours de travail sur " + nb(weeks.length) + " semaines, pour environ " + nb(Math.round(g.estimatedHours)) + " heures (estimé) : en moyenne " + nb(perDay) + " modifications enregistrées par jour travaillé.",
     "Chaque évolution a été préparée à part, testée, puis mise en ligne : " + nb(g.mergedPullRequests) + " mises en ligne successives et " + nb(g.migrations) + " évolutions de la base de données.",
     "Pour arriver aux " + approx(g.linesOfCodeTotal) + " lignes actuelles, environ " + approx(g.linesAdded) + " lignes ont été écrites et " + approx(g.linesDeleted) + " retirées ou réécrites."
    ].forEach(function (t) { ul.append(mk("li", null, t)); });
    say.append(ul);
    var extra = mk("p", "bp-note");
    extra.textContent = cl.estimatedPrompts ? "Travail mené avec l’assistant Claude : " + nb(cl.sessions) + " sessions de travail en ligne (mesuré), entre " + nb(cl.estimatedPromptsLow) + " et " + nb(cl.estimatedPromptsHigh) + " demandes écrites (estimé)" + (ai.label ? ", et " + ai.label : "") + "." : "Travail mené avec l’assistant Claude : " + nb(c.sessions) + " session" + (c.sessions > 1 ? "s" : "") + " Claude Code comptée" + (c.sessions > 1 ? "s" : "") + " (" + nb(c.prompts) + " demandes, " + nb(c.toolCalls) + " actions de l’assistant, environ " + nb(c.estimatedActiveHours) + " h actives, estimé)" + (ai.label ? ", et " + ai.label : "") + ".";
    say.append(extra); page.append(say);
    /* 7. pied de page : méthode */
    var foot = mk("footer", "bp-foot");
    foot.append(mk("strong", null, "Méthode de calcul"));
    ["Chiffres au " + day(S.generatedAt) + ", lus dans l’historique du projet (Git) et dans les sessions Claude Code.",
     "Heures estimées, autres chiffres mesurés. " + (M.estimatedHours || ""),
     (M.prompts ? M.prompts + " " : "") + "Sessions Claude Code de cet ordinateur uniquement, chiffres minimum. Aucun texte de conversation n’est enregistré, seulement des compteurs."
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
