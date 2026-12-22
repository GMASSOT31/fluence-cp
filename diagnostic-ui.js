/* Diagnostic de lecture : écran de l’enseignant (18/12/2026). window.ZooDiagUI.open(kit), appelé par la fiche élève de Ma classe (pedagogie.js).
   Les règles sont dans diagnostic-lecture.js (ZooDiag) : ici, seulement l’affichage et les gestes.
   La passation se fait sur l’appareil de l’enseignant, l’élève à côté : l’élève lit à voix haute et l’adulte touche « Lu » / « Pas lu » ;
   pour mot → image et la mini-dictée, c’est l’élève qui touche. Rien n’est écrit sur le compte de l’élève.
   Fiche gardée dans les réglages de l’enseignant : window.pedaDiag[élève].decod = { ts, round, start, ans, done, dict, dec }.
   Étape de départ, écrite SEULEMENT quand l’enseignant confirme : window.pedaStart[élève] = { son, ts }.
   kit = { sid, name, order: [ids], label(id), cur, engaged, valid: {son: true}, kinds(son) → ["s","m","t"], addExo(a) → bool, save(), redraw() } */
(function () {
  "use strict";
  var Z = window.ZooDiag, COMP = "decod";
  /* intitulé de l’activité côté enseignant : celui du registre du Catalogue */
  function regRead() { var R = window.ZooCatalogueRegistre; return (R && R.lecTitle && R.lecTitle("read")) || "Je lis"; }
  function mk(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function btn(cls, text, fn) { var b = mk("button", cls, text); b.type = "button"; b.onclick = fn; return b; }
  function q2(t) { return "« " + t + " »"; }
  function dayText(ts) { var d = new Date(ts); return d.getDate() + "/" + (d.getMonth() + 1) + "/" + d.getFullYear(); }
  var CSS = ".dg-over{position:fixed;left:0;top:0;right:0;bottom:0;z-index:4000;background:#f7f5ef;overflow:auto;-webkit-overflow-scrolling:touch}" +
    ".dg-box{max-width:760px;margin:0 auto;padding:16px 16px 40px}.dg-top{display:flex;align-items:center;gap:10px;margin-bottom:14px}.dg-top h2{flex:1;margin:0;font:700 1.25rem Fredoka,Figtree,sans-serif;color:#222}" +
    ".dg-card{background:#fff;border:1px solid #e4e0d6;border-radius:18px;padding:16px;margin:0 0 14px}.dg-card h3{margin:0 0 8px;font:700 1.05rem Fredoka,Figtree,sans-serif}.dg-card p{margin:6px 0;color:#444}" +
    ".dg-tile{display:flex;align-items:center;gap:12px;width:100%;text-align:left;border:0;border-radius:18px;padding:16px;background:linear-gradient(135deg,#c2410c,#9a3412);color:#fff;font:700 1.1rem Fredoka,Figtree,sans-serif;cursor:pointer}.dg-tile small{display:block;font:500 .85rem Figtree,sans-serif;opacity:.95}" +
    ".dg-word{font:700 4.2rem Fredoka,Figtree,sans-serif;text-align:center;padding:34px 8px 26px;color:#1f2340;letter-spacing:.04em;word-break:break-word}" +
    ".dg-adult{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;border-top:2px dashed #d9d4c7;padding-top:14px;margin-top:6px}.dg-adult small{flex-basis:100%;text-align:center;color:#706a60}" +
    ".dg-adult button,.dg-pics button,.dg-keys button{min-height:56px;border-radius:14px;border:2px solid #d9d4c7;background:#fff;font:700 1.05rem Figtree,sans-serif;padding:8px 18px;cursor:pointer;color:#222}" +
    ".dg-adult .ok{border-color:#22a06b;color:#0b6b45}.dg-adult .ko{border-color:#e5484d;color:#a4262b}" +
    ".dg-pics{display:grid;grid-template-columns:1fr 1fr;gap:12px;max-width:420px;margin:0 auto 12px}.dg-pics button{font-size:3.4rem;min-height:110px;padding:6px}" +
    ".dg-keys{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin:12px 0}.dg-keys button{min-width:56px;font-size:1.5rem}.dg-typed{min-height:64px;text-align:center;font:700 2.6rem Fredoka,Figtree,sans-serif;border-bottom:3px solid #1f2340;max-width:320px;margin:10px auto}" +
    ".dg-foot{display:flex;gap:10px;justify-content:space-between;margin-top:18px}.dg-n{color:#706a60;font-size:.9rem;text-align:center;margin:0 0 4px}" +
    ".dg-rec{font:700 1.35rem Fredoka,Figtree,sans-serif;color:#1f2340;margin:4px 0 8px}.dg-warn{background:#fff6e5;border:1px solid #f2c26b;border-radius:12px;padding:10px 12px;margin:8px 0;color:#5c3b00}" +
    ".dg-steps{width:100%;border-collapse:collapse;font-size:.95rem}.dg-steps td,.dg-steps th{text-align:left;padding:6px 8px;border-top:1px solid #eee7da;vertical-align:top}.dg-steps .w{display:inline-block;margin:0 8px 2px 0;white-space:nowrap}" +
    ".dg-tag{display:inline-block;border-radius:999px;padding:2px 10px;font-weight:700;font-size:.85rem}.dg-tag.pass{background:#dcf5e8;color:#0b6b45}.dg-tag.just{background:#fff1cf;color:#7a5200}.dg-tag.fail{background:#fde3e4;color:#a4262b}.dg-tag.none{background:#eceaf8;color:#5c6082}" +
    ".dg-acts{display:flex;flex-wrap:wrap;gap:10px;margin-top:12px;align-items:center}.dg-acts select{min-height:44px;border-radius:10px;padding:4px 8px;font-size:1rem}.dg-main{background:#1f7a55;color:#fff;border:0;border-radius:14px;min-height:52px;padding:8px 18px;font:700 1.05rem Figtree,sans-serif;cursor:pointer}" +
    ".dg-chain{display:flex;flex-wrap:wrap;gap:4px;margin:8px 0}.dg-chain span{border-radius:8px;padding:3px 7px;font-size:.85rem;font-weight:700}" +
    ".dg-done{border-radius:14px;padding:12px 14px;margin:4px 0 10px;background:#e7f6ee;border:2px solid #22a06b;color:#0b4f33}.dg-done strong{display:block;font:700 1.2rem Fredoka,Figtree,sans-serif}.dg-done p{margin:6px 0;color:#1d3b2c;font-weight:600}.dg-done small{color:#5b6b62}" +
    ".dg-done.saving,.dg-done.wait{background:#eef1fb;border-color:#8b93c9;color:#2b3270}.dg-done.err{background:#fde3e4;border-color:#e5484d;color:#7a1d21}.dg-done.err p{color:#5c1418}" +
    ".dg-over button:disabled,.dg-over select:disabled{opacity:.55;cursor:wait}" +
    "@media(max-width:600px){.dg-acts>*{flex:1 1 100%}.dg-acts label{display:flex;flex-direction:column;gap:4px}.dg-word{font-size:3rem;padding:22px 4px 18px}.dg-pics button{font-size:2.8rem;min-height:92px}}";
  var SAVE = {};   /* état de l’enregistrement de la décision, par élève, tant que la page est ouverte : saving | ok | err | wait */
  function style() { if (document.getElementById("dgStyle")) return; var s = mk("style"); s.id = "dgStyle"; s.textContent = CSS; document.head.appendChild(s); }
  function store() { if (!window.pedaDiag || typeof window.pedaDiag !== "object") window.pedaDiag = {}; return window.pedaDiag; }
  function starts() { if (!window.pedaStart || typeof window.pedaStart !== "object") window.pedaStart = {}; return window.pedaStart; }
  function recOf(sid) { var one = store()[sid]; return one && one[COMP] ? one[COMP] : null; }
  function recSet(sid, rec) { var S = store(); if (!S[sid]) S[sid] = {}; S[sid][COMP] = rec; }
  function ctxOf(kit, rec) { return { cur: kit.cur, engaged: kit.engaged, round: rec.round, start: rec.start, dict: rec.dict }; }
  /* résumé d’une ligne pour la fiche : null s’il n’y a rien à dire */
  function summary(kit) {
    var rec = recOf(kit.sid);
    if (!rec) return null;
    if (!rec.done) return { text: "🩺 Diagnostic de lecture en pause (" + rec.ans.length + " " + (rec.ans.length > 1 ? "réponses" : "réponse") + ")", todo: true };
    var res = Z.result(kit.order, rec.ans, ctxOf(kit, rec));
    if (rec.dec) return rec.dec.t === "ignore" ? null : { text: "🩺 Diagnostic du " + dayText(rec.ts) + " : étape " + q2(kit.label(rec.dec.son)) + " confirmée", todo: false };
    if (!res.enough) return { text: "🩺 Diagnostic du " + dayText(rec.ts) + " : données insuffisantes, aucune recommandation", todo: true };
    return { text: "🩺 Diagnostic du " + dayText(rec.ts) + " : étape " + q2(kit.label(res.rec)) + " recommandée · à confirmer", todo: true };
  }
  function open(kit) {
    style();
    var over = mk("div", "dg-over"), box = mk("div", "dg-box"); over.setAttribute("role", "dialog"); over.setAttribute("aria-label", "Diagnostic de lecture de " + kit.name);
    over.appendChild(box); document.body.appendChild(over);
    function close() { try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) {} over.remove(); kit.redraw(); }
    function head(title) { box.replaceChildren(); var t = mk("div", "dg-top"); t.append(mk("h2", null, title), btn("secondary dg-close", "✖ Fermer", close)); box.append(t); }
    function save() { kit.save(); }
    function intro() {
      head("🩺 Diagnostic de lecture · " + kit.name);
      var rec = recOf(kit.sid), c = mk("div", "dg-card");
      c.append(mk("h3", null, "Un diagnostic par compétence"), mk("p", null, "Le diagnostic propose une étape de la progression des sons. Rien ne change dans le parcours de " + kit.name + " tant que vous n’avez pas confirmé."));
      var steps = Z.steps(kit.order, rec ? rec.round : 0);
      if (!steps.length) { c.append(mk("p", "dg-warn", "Avec votre progression des sons, la banque de questions ne permet de vérifier aucune étape : le diagnostic n’est pas disponible.")); box.append(c); return; }
      var sel = mk("select", "dg-startsel"), lab = mk("label", null, "Commencer à l’étape ");
      steps.forEach(function (s) { var o = mk("option", null, kit.label(s.son)); o.value = s.son; sel.append(o); });
      var def = kit.engaged && kit.cur ? kit.cur : null, k = def ? kit.order.indexOf(def) : -1, pick = steps[0].son;
      steps.forEach(function (s) { if (s.at <= k) pick = s.son; }); sel.value = pick; lab.append(sel);
      var tile = btn("dg-tile dg-go", null, function () {
        var old = recOf(kit.sid);
        recSet(kit.sid, { ts: Date.now(), round: old ? (old.round + 1) % 100 : 0, start: sel.value, ans: [], done: false }); save(); ask();
      });
      tile.append(mk("span", null, Z.COMPS[COMP].ico), (function () { var t = mk("span", null, Z.COMPS[COMP].label + (rec ? " · refaire" : "")); t.append(mk("small", null, Z.COMPS[COMP].text)); return t; })());
      c.append(tile, mk("p", null, "L’élève lit à voix haute : vous touchez « Lu » ou « Pas lu ». Quand il y a des images, c’est lui qui touche. Il ne voit aucun résultat."), lab);
      c.append(mk("p", "muted", "Étapes que cette première banque sait vérifier : " + steps.map(function (s) { return kit.label(s.son); }).join(" · ") + "."));
      box.append(c);
      if (rec) {
        var c2 = mk("div", "dg-card"); c2.append(mk("h3", null, rec.done ? "Dernier diagnostic : " + dayText(rec.ts) : "Diagnostic en pause (" + rec.ans.length + " réponses)"));
        var a = mk("div", "dg-acts");
        a.append(rec.done ? btn("dg-main dg-see", "Voir le résultat", result) : btn("dg-main dg-resume", "▶ Reprendre", ask));
        c2.append(a); box.append(c2);
      }
    }
    function answer(rec, id, r) { rec.ans.push({ id: id, r: r }); save(); ask(); }
    function ask() {
      var rec = recOf(kit.sid), q = Z.next(kit.order, rec.ans, { round: rec.round, start: rec.start });
      if (!q) { rec.done = true; rec.ts = Date.now(); save(); result(); return; }
      head("🩺 " + kit.name);
      var it = q.item, c = mk("div", "dg-card");
      c.append(mk("p", "dg-n", "Question " + (rec.ans.length + 1) + " · " + Z.MAX_ITEMS + " au plus"));
      if (it.t === "i") {
        c.append(mk("p", "dg-n", "Lis le mot. Touche son image."), mk("div", "dg-word", it.w));
        var g = mk("div", "dg-pics");
        Z.choices(it, rec.round).forEach(function (ch) { var b = btn(null, ch.pic, function () { answer(rec, it.id, ch.ok ? 1 : 0); }); b.setAttribute("aria-label", "image : " + ch.w); if (ch.ok) b.setAttribute("data-ok", "1"); g.append(b); });
        c.append(g);
        var a1 = mk("div", "dg-adult"); a1.append(btn("idk", "🤷 Je ne sais pas", function () { answer(rec, it.id, -1); })); c.append(a1);
      } else {
        c.append(mk("p", "dg-n", it.t === "p" ? "Lis ce mot inventé." : it.t === "s" ? "Lis." : "Lis le mot."), mk("div", "dg-word", it.w));
        var a2 = mk("div", "dg-adult"); a2.append(mk("small", null, "Pour l’adulte : l’élève a-t-il lu correctement ?"));
        a2.append(btn("ok", "✅ Lu", function () { answer(rec, it.id, 1); }), btn("ko", "❌ Pas lu", function () { answer(rec, it.id, 0); }), btn("idk", "🤷 Ne sait pas", function () { answer(rec, it.id, -1); }));
        c.append(a2);
      }
      var f = mk("div", "dg-foot");
      f.append(btn("secondary dg-pause", "⏸ Pause (les réponses sont gardées)", close), btn("secondary dg-stop", "Arrêter et voir ce qui est connu", function () { rec.done = true; rec.ts = Date.now(); save(); result(); }));
      c.append(f); box.append(c);
    }
    var VT = { pass: "acquis (testé)", just: "réussi de justesse (testé)", fail: "non acquis (testé)" };
    var DT = {
      few: "Données insuffisantes : trop peu de réponses pour recommander une étape. Vous pouvez reprendre le diagnostic ou choisir vous-même.",
      nobank: "La banque de questions ne permet de vérifier aucune étape de votre progression.",
      open: "Le diagnostic s’est arrêté avant d’avoir encadré la zone : recommandation prudente, avec ce qui est connu.",
      odd: "Réponses irrégulières : une étape plus loin est réussie alors qu’une étape d’avant est ratée.",
      just: "Réussite de justesse (2 sur 3) : l’étape basse de la zone est proposée.",
      wide: "Plusieurs étapes de la zone n’ont pas été évaluées (la banque n’a pas de questions pour elles).",
      beyond: "Tout ce que la banque sait vérifier est réussi : les étapes suivantes ne sont pas évaluées.",
      end: "La dernière étape de la progression est réussie.",
      behind: "Des erreurs avant son étape en cours, mais pas assez nettes pour proposer un recul : son étape en cours est gardée, à surveiller."
    };
    function result() {
      var rec = recOf(kit.sid), res = Z.result(kit.order, rec.ans, ctxOf(kit, rec));
      head("🩺 Résultat · " + kit.name);
      var c = mk("div", "dg-card dg-result"); c.setAttribute("data-rec", res.rec || ""); c.setAttribute("data-move", res.move || ""); c.setAttribute("data-enough", String(res.enough));
      if (!res.enough) c.append(mk("div", "dg-rec", "Pas de recommandation"));
      else {
        var mv = { start: "Démarrer à l’étape ", ahead: "Avancer à l’étape ", same: "Rester à l’étape ", back: "Reprendre à l’étape ", keep: "Garder l’étape " }[res.move];
        c.append(mk("div", "dg-rec", "Recommandation : " + mv + q2(kit.label(res.rec))));
        if (res.zone.length > 1) c.append(mk("p", null, "Zone estimée : de " + q2(kit.label(res.zone[0])) + " à " + q2(kit.label(res.zone[res.zone.length - 1])) + "."));
        if (res.move === "back") c.append(mk("p", "dg-warn", "Recul proposé : au moins deux étapes déjà passées sont nettement ratées. À vous de décider."));
      }
      res.doubts.forEach(function (d) { c.append(mk("p", "dg-warn dg-d-" + d, DT[d])); });
      /* les indices */
      var ul = mk("ul", "dg-ind");
      function li(t) { ul.append(mk("li", null, t)); }
      li("Lecture à voix haute (notée par l’adulte) : " + res.counts.read[0] + " sur " + res.counts.read[1]);
      li("Mot → image (touché par l’élève) : " + (res.counts.img[1] ? res.counts.img[0] + " sur " + res.counts.img[1] : "non évalué"));
      li("Parcours actuel : " + (kit.engaged && kit.cur ? "en cours sur " + q2(kit.label(kit.cur)) + ", " + Object.keys(kit.valid).length + " sons validés" : "pas encore commencé"));
      li("Mini-dictée : " + (res.counts.dict[1] ? res.counts.dict[0] + " sur " + res.counts.dict[1] + " (n’entre pas dans la recommandation)" : "non faite"));
      c.append(mk("h3", null, "Les indices"), ul);
      box.append(c);
      /* étapes : testé / non évalué */
      var c2 = mk("div", "dg-card"), tb = mk("table", "dg-steps");
      c2.append(mk("h3", null, "Ce qui a été testé"));
      res.steps.forEach(function (s) {
        var tr = mk("tr"), td = mk("td");
        s.items.forEach(function (x) { td.append(mk("span", "w", (x.r === 1 ? "✅ " : x.r === -1 ? "🤷 " : "❌ ") + x.w + (x.t === "i" ? " 🖼️" : ""))); });
        var tg = mk("td"); tg.append(mk("span", "dg-tag " + (s.v || "none"), s.v ? VT[s.v] : "en cours"));
        tr.append(mk("th", null, kit.label(s.son)), tg, td); tb.append(tr);
      });
      c2.append(tb);
      var chain = mk("div", "dg-chain"), last = Math.min(kit.order.length, Math.max(kit.order.indexOf(res.rec), kit.order.indexOf(kit.cur), res.steps.length ? kit.order.indexOf(res.steps[res.steps.length - 1].son) : 0) + 2);
      kit.order.slice(0, last).forEach(function (id) { var v = res.status[id]; var sp = mk("span", "dg-tag " + (v || "none"), kit.label(id)); sp.title = v ? VT[v] : "non évalué"; chain.append(sp); });
      c2.append(mk("p", "muted", "Vert : acquis (testé) · jaune : de justesse · rouge : non acquis (testé) · gris : non évalué. « Non évalué » ne veut dire ni acquis ni raté."), chain);
      box.append(c2);
      /* décision */
      box.append(decide(rec, res));
    }
    /* ----- « Votre décision » (18/12/2026) : un seul enregistrement par choix, état visible (en cours, enregistré ✓, échec + réessayer),
       « Modifier la décision » garde la décision actuelle tant qu’un nouveau choix n’est pas confirmé. ----- */
    var editing = false, start0 = starts()[kit.sid] ? JSON.parse(JSON.stringify(starts()[kit.sid])) : null;   /* l’étape de départ sur laquelle la fiche (kit.cur) a été calculée */
    function effectText(d) {
      if (d.t === "ignore") return "Parcours inchangé : la recommandation a été ignorée.";
      return d.how === "start" ? "Ma mission commencera au son " + q2(kit.label(d.son)) + "."
        : d.how === "exo" ? "Exercice « " + regRead() + " » sur le son " + q2(kit.label(d.son)) + " ajouté en tête de sa mission. Rien n’est effacé."
        : "Parcours inchangé : " + q2(kit.label(d.son)) + " est déjà son étape en cours.";
    }
    function decide(rec, res) {
      var c3 = mk("div", "dg-card dg-decide"), st = SAVE[kit.sid] || { s: rec.dec ? "ok" : "" }, busy = st.s === "saving";
      c3.append(mk("h3", null, "Votre décision"));
      c3.setAttribute("data-save", st.s || "none"); c3.setAttribute("aria-busy", String(busy));
      var live = mk("div", "dg-state"); live.setAttribute("role", "status"); live.setAttribute("aria-live", "polite"); c3.append(live);
      if (rec.dec) {
        var d = rec.dec, done = mk("div", "dg-done " + (st.s || "ok"));
        var t = st.s === "saving" ? "⏳ Enregistrement…" : st.s === "err" ? "⚠️ Pas encore enregistré" : st.s === "wait" ? "⏳ Enregistrement demandé" : d.t === "ignore" ? "Décision enregistrée ✓" : "Étape enregistrée ✓";
        done.append(mk("strong", "dg-state-t", t), mk("p", "dg-effect", effectText(d)));
        if (st.s === "err") done.append(mk("p", "dg-errmsg", "La connexion n’a pas répondu" + (st.msg ? " (" + st.msg + ")" : "") + ". Votre choix est gardé sur cet appareil : touchez « Réessayer » ; il ne sera appliqué qu’une fois."));
        done.append(mk("small", "dg-date", (d.t === "ignore" ? "Ignorée le " : "Confirmée le ") + dayText(d.ts)));
        var row = mk("div", "dg-acts");
        if (st.s === "err") row.append(btn("dg-main dg-retry", "↻ Réessayer", function () { persist(); }));
        if (!editing) row.append(btn("secondary dg-edit", "✏️ Modifier la décision", function () { editing = true; result(); }));
        if (row.children.length) done.append(row);
        live.append(done);
      } else if (st.s === "saving") live.append(mk("strong", "dg-state-t", "⏳ Enregistrement…"));
      if (!rec.dec || editing) {
        var acts = mk("div", "dg-acts dg-choose"), msg = mk("p", "dg-msg");
        var sel = mk("select", "dg-other");
        kit.order.forEach(function (id) { var o = mk("option", null, kit.label(id) + (kit.valid[id] ? " ✓" : "")); o.value = id; sel.append(o); });
        sel.value = rec.dec && rec.dec.son ? rec.dec.son : res.rec || kit.cur || kit.order[0];
        var go = btn("dg-main dg-confirm", "", function () { choose(sel.value, sel.value === res.rec ? "ok" : "other", msg); });
        function label() { go.textContent = "✅ Confirmer : étape " + q2(kit.label(sel.value)); }
        sel.onchange = label; label();
        var lab = mk("label", null, res.enough ? "Choisir une autre étape : " : "Choisir une étape : "); lab.append(sel);
        acts.append(go, lab);
        if (!rec.dec || rec.dec.t === "ignore") acts.append(btn("secondary dg-ignore", "Ignorer", function () { choose(null, "ignore", msg); }));
        if (editing) acts.append(btn("secondary dg-keep", "Annuler (garder la décision actuelle)", function () { editing = false; result(); }));
        c3.append(mk("p", null, "Rien n’est changé tant que vous n’avez pas confirmé. Confirmer ne valide aucun son et n’efface rien : ce que " + kit.name + " a déjà fait reste fait."), acts, msg);
      }
      var more = mk("div", "dg-acts");
      if (res.enough && Z.dictation(kit.order, res.rec).length) more.append(btn("secondary dg-dict", "✏️ Mini-dictée (facultatif)", function () { dict(res.rec); }));
      more.append(btn("secondary dg-redo", "↻ Refaire le diagnostic", intro));
      c3.append(more);
      if (busy) [].forEach.call(c3.querySelectorAll("button,select"), function (x) { x.disabled = true; });
      return c3;
    }
    /* un choix : jamais deux fois (double toucher, même choix redonné après « Modifier »), jamais pendant un enregistrement */
    function choose(son, t, msg) {
      var rec = recOf(kit.sid), st = SAVE[kit.sid];
      if (st && st.s === "saving") return;
      var d = rec.dec;
      if (d && (t === "ignore" ? d.t === "ignore" : d.t !== "ignore" && d.son === son)) { editing = false; if (st && st.s === "err") persist(); else result(); return; }
      var how = apply(son, t, msg);
      if (!how) return;
      editing = false; persist();
    }
    /* enregistrer par la sauvegarde existante ; le succès n’est affiché qu’après sa réponse */
    function persist() {
      var sid = kit.sid, st = SAVE[sid] = { s: "saving" };
      if (!kit.saveWait) { save(); st.s = "wait"; result(); return; }
      result();
      kit.saveWait().then(function (r) { if (SAVE[sid] !== st) return; st.s = r && r.ok ? "ok" : "err"; st.msg = r && r.msg; if (over.isConnected && box.querySelector(".dg-decide")) result(); },
        function (e) { if (SAVE[sid] !== st) return; st.s = "err"; st.msg = e && e.message; if (over.isConnected && box.querySelector(".dg-decide")) result(); });
    }
    /* Appliquer la décision : par les réglages existants, jamais sur le compte de l’élève.
       - étape pas encore validée (devant lui, ou sautée par un départ précédent) : étape de départ (settings.start) ;
       - son étape en cours : rien à changer ;
       - étape déjà validée, derrière lui : un exercice « Je lis » sur ce son en tête de sa mission (ses réussites sont gardées),
         sauf si le même exercice, pas encore réussi, est déjà donné.
       - ignorer : rien ne change dans son parcours. */
    function apply(son, t, msg) {
      var rec = recOf(kit.sid), how = "none";
      if (t === "ignore") { rec.dec = { t: "ignore", ts: Date.now(), how: "none" }; return how; }
      var i = kit.order.indexOf(son), cur = kit.engaged && kit.cur ? kit.order.indexOf(kit.cur) : -1, S = starts();
      if (i < 0) return null;
      if (i > cur || (i < cur && !kit.valid[son])) { if (i > 0) S[kit.sid] = { son: son, ts: Date.now() }; else delete S[kit.sid]; how = i > 0 || cur > 0 ? "start" : "none"; }
      else {
        if (i < cur) {
          var kinds = kit.kinds(son);
          if (!kinds.length) { msg.textContent = "Ce son n’a pas d’exercice de lecture à donner : choisissez une autre étape."; return null; }
          if (!(kit.hasExo && kit.hasExo(son)) && !kit.addExo({ type: "read", sons: [son], kind: kinds.indexOf("m") >= 0 ? "m" : kinds[0], ts: Date.now() })) { msg.textContent = kit.name + " a déjà trois exercices en cours : retirez-en un, puis confirmez."; return null; }
          how = "exo";
        }
        /* son étape en cours ou un recul : l’étape de départ redevient celle d’avant ce diagnostic (un départ choisi juste avant, puis modifié, ne reste pas) */
        if (start0) S[kit.sid] = JSON.parse(JSON.stringify(start0)); else delete S[kit.sid];
      }
      rec.dec = { t: t, son: son, ts: Date.now(), how: how };
      return how;
    }
    function say(w) { try { var u = new SpeechSynthesisUtterance(w); u.lang = "fr-FR"; u.rate = 0.8; window.speechSynthesis.cancel(); window.speechSynthesis.speak(u); } catch (e) {} }
    function dict(recSon) {
      var rec = recOf(kit.sid), list = Z.dictation(kit.order, recSon), k = 0, got = [];
      function one() {
        if (k >= list.length) { rec.dict = got; save(); result(); return; }
        var it = list[k], typed = [];
        head("✏️ Mini-dictée · " + kit.name);
        var c = mk("div", "dg-card"), out = mk("div", "dg-typed"), keys = mk("div", "dg-keys");
        c.append(mk("p", "dg-n", "Mot " + (k + 1) + " sur " + list.length + " · l’adulte peut aussi dire le mot : " + q2(it.w)));
        function paint() { out.textContent = typed.join(""); }
        Z.dictKeys(it).forEach(function (g) { keys.append(btn(null, g, function () { if (typed.length < 8) { typed.push(g); paint(); } })); });
        var a = mk("div", "dg-acts");
        a.append(btn("secondary dg-say", "🔊 Écouter", function () { say(it.w); }), btn("secondary", "⌫ Effacer", function () { typed.pop(); paint(); }),
          btn("dg-main dg-dok", "J’ai fini", function () { got.push({ id: it.id, r: typed.join("") === it.w ? 1 : 0 }); k++; one(); }),
          btn("secondary", "🤷 Je ne sais pas", function () { got.push({ id: it.id, r: -1 }); k++; one(); }));
        c.append(out, keys, a); box.append(c); say(it.w);
      }
      one();
    }
    var rec0 = recOf(kit.sid);
    if (rec0 && rec0.done && !rec0.dec) result(); else intro();
    return { close: close };
  }
  /* retirer l’étape de départ : la mission revient à la première activité non faite ; rien n’est effacé */
  function clearStart(kit) { delete starts()[kit.sid]; kit.save(); kit.redraw(); }
  window.ZooDiagUI = { open: open, summary: summary, clearStart: clearStart };
})();
