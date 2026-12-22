/* Positionnement autonome en décodage : le rapport de l’enseignant (18/12/2026). window.ZooPositUI.open(kit).
   Ouvert depuis Ma classe › Pilotage en direct (« Prénom · Positionnement à examiner »), sans passer par la fiche.
   Le rapport est calculé ici à partir des réponses de l’élève (progress.posit, lues avec la classe) par positionnement.js : aucun serveur, aucune IA.
   Il PROPOSE : rien n’est appliqué sans un geste de l’enseignant (appliquer, choisir une autre étape, ignorer).
   Décision gardée dans les réglages de l’enseignant : window.pedaPosit[élève].decs[ts de la passation] = { t, son, how, at }.
   Appliquer passe par les réglages existants du diagnostic accompagné : étape de départ (window.pedaStart) ou exercice « Je lis » ; jamais le compte de l’élève.
   kit = diagKit(r) de pedagogie.js + { run: la passation, store: () => window.pedaPosit }. */
(function () {
  "use strict";
  var Z = window.ZooPosit, SAVE = {};
  /* intitulé de l’activité côté enseignant : celui du registre du Catalogue */
  function regRead() { var R = window.ZooCatalogueRegistre; return (R && R.lecTitle && R.lecTitle("read")) || "Je lis"; }
  function mk(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function btn(cls, text, fn) { var b = mk("button", cls, text); b.type = "button"; b.onclick = fn; return b; }
  function q2(t) { return "« " + t + " »"; }
  function dayText(ts) { var d = new Date(ts); return d.getDate() + "/" + (d.getMonth() + 1) + "/" + d.getFullYear(); }
  var CSS = ".pz-over{position:fixed;left:0;top:0;right:0;bottom:0;z-index:9000;background:rgba(20,18,16,.55);overflow:auto;padding:12px}" +
    ".pz-box{max-width:760px;margin:0 auto;background:#f7f5ef;border-radius:18px;padding:14px;color:#222}" +
    ".pz-top{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}.pz-top h2{margin:0;font-size:1.25rem}" +
    ".pz-src{display:inline-block;padding:3px 10px;border-radius:999px;background:#9a3d00;color:#fff;font-size:.8rem;font-weight:800}" +
    ".pz-card{background:#fff;border:1.5px solid #e3ded2;border-radius:14px;padding:12px 14px;margin:10px 0}.pz-card h3{margin:0 0 6px;font-size:1.02rem}" +
    ".pz-rec{font-size:1.2rem;font-weight:800;margin:2px 0 6px}.pz-warn{background:#fff6dc;border-left:4px solid #e0a800;padding:6px 10px;border-radius:8px;margin:6px 0;font-size:.92rem}" +
    ".pz-lim{color:#5d574d;font-size:.86rem;margin:6px 0 0}.pz-ind{margin:4px 0 0;padding-left:20px}.pz-ind li{margin:2px 0}" +
    ".pz-steps{width:100%;border-collapse:collapse}.pz-steps th{text-align:left;padding:5px 8px 5px 0;white-space:nowrap;vertical-align:top}.pz-steps td{padding:5px 6px;vertical-align:top}.pz-steps tr+tr{border-top:1px solid #eee8da}" +
    ".pz-tag{display:inline-block;padding:2px 9px;border-radius:999px;font-size:.8rem;font-weight:800;white-space:nowrap;margin:2px 3px 2px 0}" +
    ".pz-tag.pass{background:#d9f5e5;color:#0b6b46}.pz-tag.just{background:#fff1c2;color:#7a5600}.pz-tag.fail{background:#fde2dc;color:#a3321a}.pz-tag.none{background:#ecebe7;color:#5d574d}" +
    ".pz-w{display:inline-block;margin:1px 8px 1px 0;white-space:nowrap}.pz-chain{margin-top:8px}" +
    ".pz-acts{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:8px}.pz-acts button,.pz-acts select{min-height:44px;border-radius:12px;font:inherit;font-weight:700;padding:8px 14px}" +
    ".pz-main{background:#242321;color:#fff;border:0;cursor:pointer}.pz-done{border-radius:12px;padding:10px 12px;background:#e9f8ef;border:1.5px solid #22a06b}.pz-done.err{background:#fde8e2;border-color:#e0704f}.pz-done.saving,.pz-done.wait{background:#fff6dc;border-color:#e0a800}" +
    ".pz-done strong{display:block;font-size:1.05rem}.pz-done p{margin:4px 0}.pz-msg{color:#a3321a;font-weight:700;min-height:1.2em;margin:6px 0 0}" +
    "@media (max-width:600px){.pz-over{padding:0}.pz-box{border-radius:0;min-height:100%}.pz-steps th{white-space:normal}}";
  function style() { if (document.getElementById("pzStyle")) return; var s = mk("style"); s.id = "pzStyle"; s.textContent = CSS; document.head.appendChild(s); }
  var VT = { pass: "Réussi", just: "Fragile", fail: "Non réussi" };
  var FT = { sy: "syllabe → image", mi: "mot → image", im: "image → mot" };
  var DT = {
    few: "Données insuffisantes : trop peu d’étapes ont pu être observées pour proposer une étape.",
    nobank: "Aucune étape de cette progression n’a assez de questions dans la banque.",
    idk: "L’élève a répondu « Je ne sais pas » à la moitié des questions ou plus.",
    open: "La zone n’a pas pu être encadrée par une étape réussie et une étape non réussie voisines.",
    cap: "Le plafond de questions a été atteint avant que la zone soit encadrée : la fourchette reste large.",
    odd: "Réponses contradictoires : une étape plus tardive est réussie alors qu’une étape plus tôt ne l’est pas. Cette réussite isolée ne valide ni elle-même ni les étapes intermédiaires.",
    just: "La dernière étape réussie l’est de justesse : elle est proposée comme étape de travail, pas comme étape acquise.",
    end: "Toutes les étapes vérifiables de la progression sont réussies.",
    beyond: "Tout ce que la banque sait vérifier est réussi : elle ne peut pas situer l’élève plus loin.",
    wide: "Plusieurs étapes entre la dernière réussie et la première non réussie n’ont pas été observées.",
    behind: "Des erreurs apparaissent avant son étape en cours, mais pas assez nettement pour proposer un recul : son étape actuelle est gardée."
  };
  function decs(kit) { var S = kit.store(), one = S[kit.sid]; return one && one.decs ? one.decs : {}; }
  function decOf(kit) { return decs(kit)[String(kit.run.ts)] || null; }
  function decSet(kit, d) { var S = kit.store(), one = S[kit.sid] || (S[kit.sid] = {}); if (!one.decs) one.decs = {}; one.decs[String(kit.run.ts)] = d; }
  function starts() { if (!window.pedaStart || typeof window.pedaStart !== "object") window.pedaStart = {}; return window.pedaStart; }

  function open(kit) {
    style();
    var old = document.querySelector(".pz-over"); if (old) old.remove();
    var over = mk("div", "pz-over"), box = mk("div", "pz-box"); over.append(box); over.setAttribute("role", "dialog"); over.setAttribute("aria-modal", "true"); over.setAttribute("aria-label", "Rapport de positionnement de " + kit.name);
    document.body.appendChild(over);
    var editing = false, start0 = starts()[kit.sid] ? JSON.parse(JSON.stringify(starts()[kit.sid])) : null;
    function close() { over.remove(); kit.redraw(); }
    over.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
    function paint() {
      var run = kit.run, res = Z.result(kit.order, run.ans, { seed: run.ts, cur: kit.cur, engaged: kit.engaged }), dec = decOf(kit);
      box.replaceChildren();
      var top = mk("div", "pz-top"), cl = btn("secondary pz-close", "✖ Fermer", close); top.append(mk("h2", null, "📍 Positionnement · " + kit.name), cl); box.append(top);
      var src = mk("p", null); src.append(mk("span", "pz-src", "Source : positionnement autonome"), document.createTextNode(" Élève seul, lecture silencieuse · terminé le " + dayText(run.end || run.ts) + " · " + res.n + " questions"));
      box.append(src);
      /* ----- la proposition ----- */
      var c = mk("div", "pz-card pz-result"); c.setAttribute("data-rec", res.rec || ""); c.setAttribute("data-move", res.move || ""); c.setAttribute("data-enough", String(res.enough)); c.setAttribute("data-zone", res.zone.join(","));
      if (!res.enough) c.append(mk("div", "pz-rec", "Données insuffisantes : pas de proposition"));
      else {
        var mv = { start: "Démarrer à l’étape ", ahead: "Avancer à l’étape ", same: "Rester à l’étape ", back: "Reprendre à l’étape ", keep: "Garder l’étape " }[res.move];
        if (res.zone.length > 1) c.append(mk("div", "pz-rec", "Fourchette : de " + q2(kit.label(res.zone[0])) + " à " + q2(kit.label(res.zone[res.zone.length - 1]))), mk("p", null, "Étape suggérée : " + mv.toLowerCase() + q2(kit.label(res.rec)) + "."));
        else c.append(mk("div", "pz-rec", "Étape suggérée : " + mv.toLowerCase() + q2(kit.label(res.rec))));
        if (res.move === "back") c.append(mk("p", "pz-warn", "Recul proposé : au moins deux étapes déjà passées ne sont pas réussies. À vous de décider."));
      }
      res.doubts.forEach(function (d) { c.append(mk("p", "pz-warn pz-d-" + d, DT[d])); });
      var ul = mk("ul", "pz-ind"), okS = [], koS = [];
      res.steps.forEach(function (s) { if (s.v === "pass" || s.v === "just") okS.push(s.son); if (s.v === "fail") koS.push(s.son); });
      function li(t) { ul.append(mk("li", null, t)); }
      li("Étapes observées : " + res.steps.filter(function (s) { return s.v; }).length + " (" + okS.length + " réussies ou fragiles, " + koS.length + " non réussies)");
      ["sy", "mi", "im"].forEach(function (f) { if (res.counts[f][1]) li(FT[f].charAt(0).toUpperCase() + FT[f].slice(1) + " : " + res.counts[f][0] + " sur " + res.counts[f][1]); });
      if (res.counts.idk) li("« Je ne sais pas » : " + res.counts.idk);
      li("Parcours actuel : " + (kit.engaged && kit.cur ? "en cours sur " + q2(kit.label(kit.cur)) + ", " + Object.keys(kit.valid).length + " sons validés" : "pas encore commencé"));
      c.append(mk("h3", null, "Les preuves"), ul);
      c.append(mk("p", "pz-lim", "Limites : l’élève a répondu seul, en lisant dans sa tête. Ce positionnement ne mesure ni la vitesse, ni la fluence, ni la lecture à voix haute, ni l’écriture. Avec quatre choix, une réponse peut être juste par hasard : une étape n’est dite réussie qu’avec au moins deux réponses justes, dont une question où la première lettre ne suffit pas. Une étape absente du tableau n’a pas été observée : elle n’est ni réussie ni ratée."));
      box.append(c);
      /* ----- ce qui a été observé ----- */
      var c2 = mk("div", "pz-card"), tb = mk("table", "pz-steps");
      c2.append(mk("h3", null, "Ce qui a été observé"));
      res.steps.forEach(function (s) {
        var tr = mk("tr"), td = mk("td"), tg = mk("td");
        s.items.forEach(function (x) { var w = mk("span", "pz-w", (x.r === 1 ? "✅ " : x.r === -1 ? "🤷 " : "❌ ") + (x.f === "im" ? x.pic + " → " + x.w : x.w + (x.f === "sy" ? "… → " + x.pic : " → " + x.pic))); w.title = FT[x.f]; td.append(w); });
        tg.append(mk("span", "pz-tag " + (s.v || "none"), s.v ? VT[s.v] : "en cours"));
        tr.setAttribute("data-son", s.son); tr.setAttribute("data-v", s.v || "");
        tr.append(mk("th", null, kit.label(s.son)), tg, td); tb.append(tr);
      });
      c2.append(tb);
      var chain = mk("div", "pz-chain"), last = Math.min(kit.order.length, Math.max(kit.order.indexOf(res.rec), kit.order.indexOf(kit.cur), res.steps.length ? kit.order.indexOf(res.steps[res.steps.length - 1].son) : 0) + 2);
      kit.order.slice(0, last).forEach(function (id) { var v = res.status[id], sp = mk("span", "pz-tag " + (v || "none"), kit.label(id)); sp.title = v ? VT[v] : "Non observé"; chain.append(sp); });
      c2.append(mk("p", "pz-lim", "Vert : réussi · jaune : fragile · rouge : non réussi · gris : non observé."), chain);
      /* suggestion ciblée, seulement si elle est justifiée : une étape réussie de justesse sous l’étape proposée */
      if (res.enough && res.frag.length) {
        var fs = res.frag[res.frag.length - 1], sg = mk("div", "pz-warn pz-sugg"), kinds = kit.kinds(fs);
        sg.append(mk("span", null, "Suggestion ciblée : le son " + q2(kit.label(fs)) + " est réussi de justesse. Un exercice « " + regRead() + " » sur ce son peut le consolider. "));
        if (kit.hasExo && kit.hasExo(fs)) sg.append(mk("strong", null, "Exercice déjà donné."));
        else if (kinds.length) sg.append(btn("secondary pz-exo", "Donner cet exercice", function () { var m = box.querySelector(".pz-sugg"); if (kit.addExo({ type: "read", sons: [fs], kind: kinds.indexOf("m") >= 0 ? "m" : kinds[0], ts: Date.now() })) { kit.save(); paint(); } else if (m) m.append(mk("strong", null, " " + kit.name + " a déjà trois exercices en cours.")); }));
        c2.append(sg);
      }
      box.append(c2);
      box.append(decide(res, dec));
      cl.focus();
    }
    function effectText(d) {
      if (d.t === "ignore") return "Parcours inchangé : la proposition a été ignorée.";
      return d.how === "start" ? "Ma mission commencera au son " + q2(kit.label(d.son)) + ". Aucun son n’est validé, rien n’est effacé."
        : d.how === "exo" ? "Exercice « " + regRead() + " » sur le son " + q2(kit.label(d.son)) + " ajouté en tête de sa mission. Rien n’est effacé."
        : "Parcours inchangé : " + q2(kit.label(d.son)) + " est déjà son étape en cours.";
    }
    function decide(res, dec) {
      var c3 = mk("div", "pz-card pz-decide"), st = SAVE[kit.sid] || { s: dec ? "ok" : "" }, busy = st.s === "saving";
      c3.append(mk("h3", null, "Votre décision")); c3.setAttribute("data-save", st.s || "none"); c3.setAttribute("data-dec", dec ? dec.t : "");
      var live = mk("div", "pz-state"); live.setAttribute("role", "status"); live.setAttribute("aria-live", "polite"); c3.append(live);
      if (dec) {
        var done = mk("div", "pz-done " + (st.s || "ok"));
        done.append(mk("strong", null, st.s === "saving" ? "⏳ Enregistrement…" : st.s === "err" ? "⚠️ Pas encore enregistré" : st.s === "wait" ? "⏳ Enregistrement demandé" : dec.t === "ignore" ? "Décision enregistrée ✓ · rapport traité" : "Étape enregistrée ✓ · rapport traité"), mk("p", "pz-effect", effectText(dec)));
        if (st.s === "err") done.append(mk("p", null, "La connexion n’a pas répondu" + (st.msg ? " (" + st.msg + ")" : "") + ". Votre choix est gardé sur cet appareil : touchez « Réessayer »."));
        done.append(mk("small", null, (dec.t === "ignore" ? "Ignorée le " : "Décidée le ") + dayText(dec.at) + ". Ce rapport reste consultable dans « Rapports déjà traités »."));
        var row = mk("div", "pz-acts");
        if (st.s === "err") row.append(btn("pz-main pz-retry", "↻ Réessayer", persist));
        if (!editing) row.append(btn("secondary pz-edit", "✏️ Modifier la décision", function () { editing = true; paint(); }));
        done.append(row); live.append(done);
      }
      if (!dec || editing) {
        var acts = mk("div", "pz-acts pz-choose"), msg = mk("p", "pz-msg"), sel = mk("select", "pz-other");
        kit.order.forEach(function (id) { var o = mk("option", null, kit.label(id) + (kit.valid[id] ? " ✓" : "")); o.value = id; sel.append(o); });
        sel.value = dec && dec.son ? dec.son : res.rec || kit.cur || kit.order[0];
        sel.setAttribute("aria-label", "Choisir une autre étape");
        if (res.enough) acts.append(btn("pz-main pz-apply", "✅ Appliquer : étape " + q2(kit.label(res.rec)), function () { choose(res.rec, "ok", msg); }));
        var lab = mk("label", null, res.enough ? "Choisir une autre étape : " : "Choisir une étape : "); lab.append(sel);
        acts.append(lab, btn("secondary pz-confirm", "Confirmer cette étape", function () { choose(sel.value, sel.value === res.rec ? "ok" : "other", msg); }));
        if (!dec || dec.t !== "ignore") acts.append(btn("secondary pz-ignore", "Ignorer", function () { choose(null, "ignore", msg); }));
        if (editing) acts.append(btn("secondary pz-keep", "Annuler (garder la décision actuelle)", function () { editing = false; paint(); }));
        c3.append(mk("p", null, "Rien n’est changé tant que vous n’avez pas choisi. Appliquer ne valide aucun son et n’efface rien : ce que " + kit.name + " a déjà fait reste fait."), acts, msg);
      }
      if (busy) [].forEach.call(c3.querySelectorAll("button,select"), function (x) { x.disabled = true; });
      return c3;
    }
    /* un choix : jamais deux fois (double toucher, même choix redonné), jamais pendant un enregistrement */
    function choose(son, t, msg) {
      var st = SAVE[kit.sid], d = decOf(kit);
      if (st && st.s === "saving") return;
      if (d && (t === "ignore" ? d.t === "ignore" : d.t !== "ignore" && d.son === son)) { editing = false; if (st && st.s === "err") persist(); else paint(); return; }
      if (!apply(son, t, msg)) return;
      editing = false; persist();
    }
    function persist() {
      var sid = kit.sid, st = SAVE[sid] = { s: "saving" };
      if (!kit.saveWait) { kit.save(); st.s = "wait"; paint(); return; }
      paint();
      kit.saveWait().then(function (r) { if (SAVE[sid] !== st) return; st.s = r && r.ok ? "ok" : "err"; st.msg = r && r.msg; if (over.isConnected) paint(); },
        function (e) { if (SAVE[sid] !== st) return; st.s = "err"; st.msg = e && e.message; if (over.isConnected) paint(); });
    }
    /* mêmes effets que le diagnostic accompagné : étape pas encore validée → étape de départ ; étape en cours → rien ;
       étape déjà validée, derrière lui → un exercice « Je lis » en tête de mission. Ignorer → rien. */
    function apply(son, t, msg) {
      var how = "none";
      if (t === "ignore") { decSet(kit, { t: "ignore", at: Date.now(), how: "none" }); return true; }
      var i = kit.order.indexOf(son), cur = kit.engaged && kit.cur ? kit.order.indexOf(kit.cur) : -1, S = starts();
      if (i < 0) return false;
      if (i > cur || (i < cur && !kit.valid[son])) { if (i > 0) S[kit.sid] = { son: son, ts: Date.now() }; else delete S[kit.sid]; how = i > 0 || cur > 0 ? "start" : "none"; }
      else {
        if (i < cur) {
          var kinds = kit.kinds(son);
          if (!kinds.length) { msg.textContent = "Ce son n’a pas d’exercice de lecture à donner : choisissez une autre étape."; return false; }
          if (!(kit.hasExo && kit.hasExo(son)) && !kit.addExo({ type: "read", sons: [son], kind: kinds.indexOf("m") >= 0 ? "m" : kinds[0], ts: Date.now() })) { msg.textContent = kit.name + " a déjà trois exercices en cours : retirez-en un, puis confirmez."; return false; }
          how = "exo";
        }
        if (start0) S[kit.sid] = JSON.parse(JSON.stringify(start0)); else delete S[kit.sid];
      }
      decSet(kit, { t: t, son: son, at: Date.now(), how: how });
      return true;
    }
    paint();
  }
  window.ZooPositUI = { open: open };
})();
