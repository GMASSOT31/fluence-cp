/* Mode hors classe (demande Studioy #547, docs/mode-hors-classe/) : réglage PAR CLASSE, dans Ma classe › ⋯ Actions de la classe.
   En dehors des heures de classe, pendant les vacances ou sur exception, les élèves ne voient que les exercices donnés par
   l’enseignant ; mission, progression, jeux et récompenses sont en pause. C’est le serveur qui décide (heure de Paris) :
   teacher_class_mode_get / teacher_class_mode_set (migrations 20261215 et 20261225). Tout s’enregistre tout de suite.
   window.ZooHorsClasse.row(client, classe, fermerLeMenu) → la ligne à poser dans le panneau de la classe. */
(function () {
  var DAYS = [["1", "Lundi"], ["2", "Mardi"], ["3", "Mercredi"], ["4", "Jeudi"], ["5", "Vendredi"], ["6", "Samedi"], ["7", "Dimanche"]];
  var DEF = { "1": [["08:30", "16:30"]], "2": [["08:30", "16:30"]], "4": [["08:30", "16:30"]], "5": [["08:30", "16:30"]] };
  function el(t, cls, txt) { var e = document.createElement(t); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function btn(txt, cls) { var b = el("button", cls || "secondary", txt); b.type = "button"; return b; }
  function css() {
    if (document.getElementById("hc-css")) return;
    var s = el("style"); s.id = "hc-css";
    s.textContent = ".hc-out[hidden],.hc-out-detail[hidden],.hc-out-count[hidden]{display:none!important}.hc-out{margin:10px 0}.hc-out-tog{display:inline-flex;align-items:center;gap:8px;min-height:40px;padding:6px 12px;border-radius:999px;font-weight:700}" +
      ".hc-out-count{font-weight:600;font-size:.85em;color:#706A60}.hc-out-chev{color:#706A60}.hc-out-detail{margin:8px 0 0;padding:12px;border:1px solid #e3dccb;border-radius:14px;background:#fff}.hc-out-max{display:block;color:#706A60;margin:0 0 12px}" +
      ".hc-msg.err{color:#b3261e}.hc-msg.ok{color:#1e7a45}.hc-out-sub{margin:0 0 8px}.hc-out-list{list-style:none;margin:0 0 10px;padding:0}.hc-out-list li{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 0;border-bottom:1px solid #eee7da}" +
      ".hc-out-list li.none{color:#706A60;border:0}.hc-out-list li.done b::before{content:'✅ '}.hc-out-tx{display:flex;flex-direction:column;min-width:0}.hc-out-tx small{color:#706A60}" +
      ".hc-out-rm{flex:none}.hc-out-add{display:block;margin:0 0 4px}.hc-out-rw{display:flex;align-items:center;gap:8px;font-weight:600;cursor:pointer}.hc-out-rw input{width:20px;height:20px;flex:none}" +
      ".hc-out-hint{display:block;color:#706A60;margin:2px 0 6px 28px}.hc-out-gains{margin:6px 0 0}.hc-out-form{border:1px solid #e3dccb;border-radius:14px;padding:12px;margin:10px 0;background:#fbfaf6}" +
      ".hc-out-form h4{margin:0 0 8px}.hc-out-f{display:flex;flex-direction:column;gap:3px;margin:0 0 8px}.hc-out-f select{min-height:42px;max-width:100%}.hc-out-acts{display:flex;flex-wrap:wrap;gap:8px}" +
      ".hc-veil{position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(34,34,34,.5);z-index:300;display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:16px 10px}" +
      ".hc-card{background:#fff;color:#222;border-radius:18px;max-width:580px;width:100%;padding:16px 16px 18px;box-shadow:0 16px 40px rgba(34,34,34,.3);text-align:left}" +
      ".hc-card h2{margin:0;font:800 1.2rem Fredoka,Figtree,sans-serif}.hc-card h3{margin:0 0 6px;font:800 1rem Fredoka,Figtree,sans-serif}" +
      ".hc-head{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}.hc-head p{margin:2px 0 0;color:#706A60;font-size:.9rem;overflow-wrap:anywhere}" +
      ".hc-x{width:44px;min-height:44px;padding:0;flex:none}" +
      ".hc-now{margin:12px 0;padding:12px;border-radius:14px;background:#F7F5EF;border:2px solid #d9cff8}.hc-now.is-class{border-color:#2e9e5b;background:#eefaf2}.hc-now.is-out{border-color:#2f6fd0;background:#eef4ff}" +
      ".hc-now strong{display:block;font:800 1.1rem Fredoka,Figtree,sans-serif}.hc-now p{margin:4px 0 0;font-size:.93rem}" +
      ".hc-sec{margin:12px 0 0;padding:12px;border-radius:14px;background:#F7F5EF}.hc-sec > p{margin:0 0 8px;font-size:.9rem;color:#4b463e}" +
      ".hc-switch{display:flex;gap:10px;align-items:flex-start;font-weight:700;cursor:pointer}.hc-switch input{width:24px;height:24px;flex:none;margin:1px 0 0}" +
      ".hc-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.hc-row button{min-height:44px}" +
      ".hc-day{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;padding:6px 0;border-top:1px solid #e6dfd0}.hc-day:first-of-type{border-top:0}" +
      ".hc-dname{width:84px;font-weight:700}.hc-slot{display:inline-flex;align-items:center;gap:4px;background:#fff;border:1px solid #d9cff8;border-radius:10px;padding:3px 4px}" +
      ".hc-slot input,.hc-hol input{min-height:38px;border:1px solid #c9c2b4;border-radius:8px;padding:2px 6px;font:inherit;background:#fff;color:#222;max-width:100%}" +
      ".hc-del{min-height:38px;width:38px;padding:0}.hc-add{min-height:38px;padding:2px 10px;font-size:.9rem}.hc-none{color:#706A60;font-size:.9rem}" +
      ".hc-hol{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:6px 0;border-top:1px solid #e6dfd0}.hc-hol label{display:inline-flex;align-items:center;gap:4px;font-size:.9rem}" +
      ".hc-hol input[type=text]{width:130px}.hc-msg{min-height:1.4em;margin:10px 0 0;font-weight:700}.hc-msg.bad{color:#b3261e}.hc-msg.good{color:#1e7a45}" +
      ".hc-off .hc-need{opacity:.5;pointer-events:none}.hc-line{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between}" +
      ".hc-chip{font-size:.88rem;font-weight:700;color:#4b463e}" +
      "@media (max-width:600px){.hc-veil{padding:8px 6px}.hc-card{padding:12px 10px 14px}.hc-sec{padding:10px 8px}.hc-dname{width:100%}.hc-slot{max-width:100%}.hc-slot input{min-width:0;padding:2px 3px}.hc-row button{flex:1 1 100%}}";
    document.head.appendChild(s);
  }
  function when(iso, tz) {
    try {
      var d = new Date(iso), o = { timeZone: tz || "Europe/Paris" };
      var day = d.toLocaleDateString("fr-FR", Object.assign({ weekday: "long", day: "numeric", month: "long" }, o));
      var hm = d.toLocaleTimeString("fr-FR", Object.assign({ hour: "numeric", minute: "2-digit" }, o)).replace(":", " h ").replace(/ h 00$/, " h");
      return day + " à " + hm;
    } catch (e) { return ""; }
  }
  /* Le mode en clair : titre, raison (la source du réglage), prochain changement */
  function describe(st) {
    var n = (st && st.now) || {}, tz = st && st.tz, out = { cls: "", title: "", why: "", next: "" };
    if (!st || !st.set || n.mode === "legacy") {
      out.title = "Désactivé pour cette classe"; out.why = "Le Zoo fonctionne comme d’habitude, à toute heure."; return out;
    }
    var klass = n.mode === "class";
    out.cls = klass ? "is-class" : "is-out";
    out.title = klass ? "🏫 En ce moment : mode classe" : st.outside ? "🏠 En ce moment : hors classe" : "🏠 En ce moment : mode maison";
    out.why = "Pourquoi : " + (n.why === "override" ? "votre exception d’aujourd’hui (jusqu’à minuit)" :
      n.why === "holiday" ? "les vacances" + (n.label ? " « " + n.label + " »" : "") :
      n.why === "frozen" ? "la classe est en pause" :
      n.why === "ok" ? "les heures de classe habituelles" :
      n.why === "hours" ? "en dehors des heures de classe habituelles" : "le réglage de la classe") + ".";
    out.next = st.next ? "Prochain changement : " + when(st.next, tz) + " → " + (klass ? "hors classe" : "mode classe") + "." : "Aucun changement prévu.";
    return out;
  }
  function chipText(st) {
    var n = (st && st.now) || {};
    if (!st || !st.set || n.mode === "legacy") return "Désactivé";
    return n.mode === "class" ? "🏫 Mode classe en ce moment" : "🏠 Hors classe en ce moment";
  }
  async function call(client, name, args) {
    var r = await client.rpc(name, args);
    if (r.error) throw new Error(r.error.message || "Erreur");
    return r.data;
  }
  function friendly(e) {
    var m = String((e && e.message) || e || "");
    if (/dans la démo/i.test(m)) return m;
    if (/Could not find|does not exist|schema cache|404/i.test(m)) return "Ce réglage n’est pas encore disponible.";
    if (/Accès refusé|permission/i.test(m)) return "Vous ne pouvez pas régler cette classe.";
    if (/Horaires|vacances|Exception|inconnu|passée/i.test(m)) return m + ".";
    return "Le réglage n’a pas pu être enregistré. Vérifiez la connexion et réessayez.";
  }
  function open(client, c, back) {
    css();
    var veil = el("div", "hc-veil"), card = el("div", "hc-card"), st = null, busy = false, last = document.activeElement;
    card.setAttribute("role", "dialog"); card.setAttribute("aria-modal", "true"); card.setAttribute("aria-labelledby", "hc-title");
    var head = el("div", "hc-head"), ht = el("div"), h = el("h2", null, "🏠 Mode hors classe"); h.id = "hc-title"; h.tabIndex = -1;
    ht.append(h, el("p", null, "📚 " + c.name));
    var x = btn("✕", "secondary hc-x"); x.setAttribute("aria-label", "Fermer");
    head.append(ht, x); card.append(head);
    var now = el("div", "hc-now"); now.setAttribute("role", "status"); now.setAttribute("aria-live", "polite"); now.append(el("strong", null, "Chargement…"));
    card.append(now);
    var body = el("div", "hc-body"); card.append(body);
    var msg = el("p", "hc-msg"); msg.setAttribute("role", "status"); msg.setAttribute("aria-live", "polite"); card.append(msg);
    var foot = el("div", "hc-row"), done = btn("Fermer", "primary"); foot.append(done); card.append(foot);
    veil.append(card); document.body.append(veil);
    function close() { document.removeEventListener("keydown", key, true); veil.remove(); if (back) back(st); if (last && last.isConnected) last.focus(); }
    function key(e) {
      if (e.key === "Escape") { e.stopPropagation(); close(); return; }
      if (e.key !== "Tab") return;
      var f = Array.prototype.filter.call(card.querySelectorAll("button:not([disabled]),input:not([disabled])"), function (n) { return n.offsetParent !== null; });
      if (!f.length) return;
      if (e.shiftKey && (document.activeElement === f[0] || !card.contains(document.activeElement))) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
    document.addEventListener("keydown", key, true);
    x.onclick = done.onclick = close;
    veil.addEventListener("mousedown", function (e) { if (e.target === veil) close(); });
    function say(t, bad) { msg.textContent = t || ""; msg.className = "hc-msg" + (t ? (bad ? " bad" : " good") : ""); }
    function paintNow() {
      var d = describe(st); now.className = "hc-now " + d.cls; now.replaceChildren(el("strong", null, d.title), el("p", null, d.why));
      if (d.next) now.append(el("p", null, d.next));
    }
    /* un envoi à la fois ; la réponse du serveur redevient l’état affiché (mode, prochain changement) */
    async function send(patch, okText, keepBody) {
      if (busy) return false;
      busy = true; say("");
      try { st = await call(client, "teacher_class_mode_set", { p_class: c.id, p_patch: patch }); paintNow(); if (!keepBody) paint(); say(okText || "✓ Enregistré"); return true; }
      catch (e) { say(friendly(e), true); return false; }
      finally { busy = false; }
    }
    function active() { return !!(st && st.set && st.protection !== "off"); }
    function schedule() { return JSON.parse(JSON.stringify((st && st.set && st.schedule) || DEF)); }
    function holidays() { return JSON.parse(JSON.stringify((st && st.holidays) || [])); }
    function paint() {
      var on = active(), sched = schedule(), hols = holidays();
      body.replaceChildren(); body.className = "hc-body" + (on ? "" : " hc-off");
      /* 1. activation */
      var s1 = el("div", "hc-sec"), lab = el("label", "hc-switch"), cb = el("input"); cb.type = "checkbox"; cb.id = "hc-on"; cb.checked = on;
      lab.append(cb, el("span", null, "Activer le mode hors classe pour cette classe"));
      s1.append(lab, el("p", null, "En dehors des heures de classe et pendant les vacances, vos élèves voient seulement les exercices que vous leur avez donnés (« Insérer un exercice »). Leur mission, leur progression, les jeux et les récompenses attendent le retour en classe, sans rien perdre."));
      s1.lastChild.style.margin = "8px 0 0";
      cb.onchange = function () {
        cb.disabled = true;
        send(cb.checked ? { protection: "auto", outside: true, schedule: sched } : { protection: "off" }, cb.checked ? "✓ Mode hors classe activé" : "✓ Mode hors classe désactivé").then(function (ok) { if (!ok) { cb.checked = !cb.checked; cb.disabled = false; } });
      };
      body.append(s1);
      /* 2. exception du jour */
      var s2 = el("div", "hc-sec hc-need"), r2 = el("div", "hc-row");
      s2.append(el("h3", null, "Aujourd’hui seulement"), el("p", null, "Une exception vaut jusqu’à minuit, puis les horaires reprennent seuls. Elle passe avant les vacances et les horaires."));
      var bc = btn("🏫 Mode classe jusqu’à ce soir"), bo = btn("🏠 Hors classe jusqu’à ce soir");
      bc.id = "hc-ov-class"; bo.id = "hc-ov-home";
      bc.setAttribute("aria-pressed", String(st && st.override === "class")); bo.setAttribute("aria-pressed", String(st && st.override === "home"));
      if (st && st.override === "class") bc.className = "primary"; if (st && st.override === "home") bo.className = "primary";
      bc.onclick = function () { send({ override: "class" }, "✓ Mode classe jusqu’à ce soir"); };
      bo.onclick = function () { send({ override: "home" }, "✓ Hors classe jusqu’à ce soir"); };
      r2.append(bc, bo);
      if (st && st.override) { var bn = btn("Annuler l’exception"); bn.id = "hc-ov-none"; bn.onclick = function () { send({ override: null }, "✓ Exception annulée"); }; r2.append(bn); }
      s2.append(r2); body.append(s2);
      /* 3. heures de classe */
      var s3 = el("div", "hc-sec hc-need");
      s3.append(el("h3", null, "Heures de classe"), el("p", null, "Heure de Paris. Pendant ces créneaux, le Zoo fonctionne normalement. Un jour sans créneau est un jour hors classe."));
      function saveSched() {
        var bad = Object.keys(sched).some(function (k) { return sched[k].some(function (s) { return !/^\d\d:\d\d$/.test(s[0]) || !/^\d\d:\d\d$/.test(s[1]) || s[0] >= s[1]; }); });
        if (bad) { say("Vérifiez les heures : chaque créneau doit finir après son début.", true); return; }
        var clean = {}; Object.keys(sched).forEach(function (k) { if (sched[k].length) clean[k] = sched[k].slice().sort(function (a, b) { return a[0] < b[0] ? -1 : 1; }); });
        send({ schedule: clean }, "✓ Heures de classe enregistrées", true);
      }
      DAYS.forEach(function (d) {
        var row = el("div", "hc-day"), list = sched[d[0]] || (sched[d[0]] = []);
        row.setAttribute("role", "group"); row.setAttribute("aria-label", d[1]); row.dataset.day = d[0];
        row.append(el("span", "hc-dname", d[1]));
        if (!list.length) row.append(el("span", "hc-none", "Hors classe toute la journée"));
        list.forEach(function (s, i) {
          var box = el("span", "hc-slot"), a = el("input"), b = el("input"), del = btn("✕", "secondary hc-del");
          a.type = b.type = "time"; a.value = s[0]; b.value = s[1] === "24:00" ? "23:59" : s[1];
          a.setAttribute("aria-label", d[1] + ", créneau " + (i + 1) + ", début"); b.setAttribute("aria-label", d[1] + ", créneau " + (i + 1) + ", fin");
          del.setAttribute("aria-label", "Retirer le créneau " + (i + 1) + " du " + d[1].toLowerCase());
          a.onchange = function () { s[0] = a.value; saveSched(); }; b.onchange = function () { s[1] = b.value; saveSched(); };
          del.onclick = function () { list.splice(i, 1); send({ schedule: cleanSched(sched) }, "✓ Créneau retiré"); };
          box.append(a, el("span", null, "→"), b, del); row.append(box);
        });
        if (list.length < 4) {
          var add = btn("+ Créneau", "secondary hc-add"); add.setAttribute("aria-label", "Ajouter un créneau le " + d[1].toLowerCase());
          add.onclick = function () {
            var lastEnd = list.length ? list[list.length - 1][1] : "", slot = !list.length ? ["08:30", "16:30"] : lastEnd < "13:00" ? ["13:30", "16:30"] : lastEnd < "22:00" ? [lastEnd, "23:00"] : null;
            if (!slot) { say("La journée est déjà remplie.", true); return; }
            list.push(slot); send({ schedule: cleanSched(sched) }, "✓ Créneau ajouté");
          };
          row.append(add);
        }
        s3.append(row);
      });
      body.append(s3);
      /* 4. vacances */
      var s4 = el("div", "hc-sec hc-need");
      s4.append(el("h3", null, "Vacances"), el("p", null, "Du premier au dernier jour compris, la classe est hors classe toute la journée. Le lendemain, les heures de classe reprennent seules."));
      function saveHols(okText, repaint) {
        var bad = hols.some(function (v) { return !/^\d{4}-\d\d-\d\d$/.test(v.from) || !/^\d{4}-\d\d-\d\d$/.test(v.to) || v.from > v.to; });
        if (bad) { say("Vérifiez les dates : la fin doit être après le début.", true); return; }
        send({ holidays: hols.slice().sort(function (a, b) { return a.from < b.from ? -1 : 1; }) }, okText || "✓ Vacances enregistrées", !repaint);
      }
      if (!hols.length) s4.append(el("p", "hc-none", "Aucune période de vacances."));
      hols.forEach(function (v, i) {
        var row = el("div", "hc-hol"), a = el("input"), b = el("input"), t = el("input"), del = btn("✕", "secondary hc-del");
        row.setAttribute("role", "group"); row.setAttribute("aria-label", "Vacances " + (i + 1));
        a.type = b.type = "date"; a.value = v.from; b.value = v.to; t.type = "text"; t.maxLength = 40; t.value = v.label || ""; t.placeholder = "Nom (facultatif)";
        t.setAttribute("aria-label", "Nom des vacances " + (i + 1)); del.setAttribute("aria-label", "Retirer les vacances " + (i + 1));
        var la = el("label", null, "du "), lb = el("label", null, "au "); la.append(a); lb.append(b);
        a.onchange = function () { v.from = a.value; if (v.to < v.from) { v.to = v.from; b.value = v.to; } saveHols(); };
        b.onchange = function () { v.to = b.value; saveHols(); };
        t.onchange = function () { v.label = t.value.trim().slice(0, 40); saveHols(); };
        del.onclick = function () { hols.splice(i, 1); saveHols("✓ Vacances retirées", true); };
        row.append(la, lb, t, del); s4.append(row);
      });
      if (hols.length < 12) {
        var addH = btn("+ Ajouter des vacances", "secondary hc-add"); addH.id = "hc-hol-add";
        addH.onclick = function () {
          var ref = st && st.server_now ? new Date(st.server_now) : new Date(), day = new Intl.DateTimeFormat("en-CA", { timeZone: (st && st.tz) || "Europe/Paris" }).format(ref);
          var end = new Date(Date.parse(day + "T12:00:00Z") + 13 * 86400000).toISOString().slice(0, 10);
          hols.push({ from: day, to: end, label: "" }); saveHols("✓ Vacances ajoutées : vérifiez les dates", true);
        };
        s4.append(addH);
      }
      body.append(s4);
    }
    function cleanSched(sched) { var o = {}; Object.keys(sched).forEach(function (k) { if (sched[k].length) o[k] = sched[k]; }); return o; }
    call(client, "teacher_class_mode_get", { p_class: c.id }).then(function (d) { st = d; paintNow(); paint(); h.focus(); })
      .catch(function (e) { now.replaceChildren(el("strong", null, friendly(e))); h.focus(); });
  }
  /* Ligne du panneau « Actions de la classe » : le mode en ce moment + le bouton du réglage. load() est appelé à l’ouverture du panneau. */
  function row(client, c, closeMenu) {
    css();
    var w = el("div", "hc-line"), chip = el("span", "hc-chip", "…"), b = btn("🏠 Régler le mode hors classe", "secondary cp-choice");
    chip.setAttribute("role", "status"); b.dataset.hc = c.id;
    function show(st) { chip.textContent = chipText(st); b.disabled = false; }
    w.load = function () {
      call(client, "teacher_class_mode_get", { p_class: c.id }).then(show).catch(function (e) { chip.textContent = friendly(e); b.disabled = /pas encore disponible|ne pouvez pas/.test(chip.textContent); });
    };
    b.onclick = function () { if (closeMenu) closeMenu(); open(client, c, function (st) { if (st) show(st); }); };
    w.append(chip, b);
    return w;
  }
  /* ===== Fiche élève : encart « Exercices hors classe » (migration 20261227) =====
     Attributions HORS CLASSE, à part des exercices donnés en classe ; statut « Fait hors classe » (jamais « acquis ») ;
     case « Récompenses hors classe » par élève (cochée tant que l’enseignant ne l’a pas décochée).
     o = { student: {id, nickname}, lecture: kit ou null, calcul: kit ou null }
       kit lecture : { types: [{t, label}], kinds: {s, m, t}, sons(t, kind) → [{id, label}], pairs: [[a, b]], label(spec) }
       kit calcul  : { acts: [{id, title, levels: [{id, label}]}], label(spec) } */
  var outCache = {};
  function dayTxt(iso) { try { return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: "Europe/Paris" }).format(new Date(iso)); } catch (e) { return ""; } }
  function studentBox(client, o) {
    css();
    var sid = o.student.id, name = o.student.nickname, box = el("section", "hc-out"), body = el("div"), msg = el("p", "hc-msg"), formSlot = el("div");
    /* Petite vignette repliée par défaut (demande de Gabriel du 15/12/2026) : « 🏠 Hors classe » + compteur discret « 3 sur 8 faits » s’il y a des exercices ;
       le détail (liste, attribution, case des récompenses) ne s’ouvre qu’au toucher. Rien tant que le serveur n’a pas répondu. */
    var tog = btn("", "secondary hc-out-tog"), count = el("span", "hc-out-count"), det = el("div", "hc-out-detail"), detId = "hc-out-" + String(sid).replace(/[^\w-]/g, "");
    box.dataset.hcStudent = sid; box.hidden = true; msg.setAttribute("role", "status");
    tog.append(el("span", "hc-out-ico", "🏠"), el("span", "hc-out-name", "Hors classe"), count, el("span", "hc-out-chev", "▸"));
    tog.setAttribute("aria-expanded", "false"); tog.setAttribute("aria-controls", detId); det.id = detId; det.hidden = true;
    tog.onclick = function () { det.hidden = !det.hidden; tog.setAttribute("aria-expanded", det.hidden ? "false" : "true"); tog.querySelector(".hc-out-chev").textContent = det.hidden ? "▸" : "▾"; };
    det.append(el("h3", "pb-c1h", "🏠 Exercices hors classe"), body, formSlot, msg);
    box.append(tog, det);
    function label(a) { var k = a.subject === "calcul" ? o.calcul : o.lecture; try { if (k) return k.label(a.spec); } catch (e) {} return a.subject === "calcul" ? "➕ Exercice de maths" : "📖 Exercice de français"; }
    function status(a) {
      if (!a.done_at) return "⏳ Pas encore fait";
      return "🏠 Fait hors classe" + (a.last_done_at ? " le " + dayTxt(a.last_done_at) : "") + (a.done_count > 1 ? " · " + a.done_count + " fois" : "");
    }
    function send(fn, args, okText) {
      msg.className = "hc-msg"; msg.textContent = "Enregistrement…";
      return call(client, fn, args).then(function (d) { outCache[sid] = d; paint(d); msg.textContent = okText || ""; if (okText) msg.classList.add("ok"); return d; })
        .catch(function (e) { msg.classList.add("err"); msg.textContent = /Dix exercices/.test(String(e && e.message)) ? FULL : friendly(e); paint(outCache[sid]); });
    }
    var MAX = 10, FULL = "Dix exercices hors classe au plus pour un élève, français et maths réunis. Retirez-en un pour en attribuer un autre.";
    function paint(d) {
      body.replaceChildren(); if (!d) return;
      box.hidden = false;
      var all = (d.list || []).length, fait = (d.list || []).filter(function (a) { return !!a.done_at; }).length;
      count.textContent = all ? fait + " sur " + all + " fait" + (fait > 1 ? "s" : "") : ""; count.hidden = !all;
      tog.setAttribute("aria-label", "Hors classe" + (all ? " : " + count.textContent : "") + ". Ouvrir ou fermer les exercices hors classe de " + name);
      body.append(el("p", "muted hc-out-sub", "À faire en dehors des heures de classe. Les exercices donnés en classe restent en classe."));
      var ul = el("ul", "hc-out-list");
      (d.list || []).forEach(function (a) {
        var li = el("li", a.done_at ? "done" : ""), tx = el("div", "hc-out-tx"), rm = btn("Retirer", "secondary hc-out-rm");
        tx.append(el("b", null, label(a)), el("small", null, status(a)));
        rm.setAttribute("aria-label", "Retirer l’exercice hors classe " + label(a));
        rm.onclick = function () { send("teacher_out_remove", { p_id: a.id }, "✓ Exercice hors classe retiré"); };
        li.append(tx, rm); ul.append(li);
      });
      if (!(d.list || []).length) ul.append(el("li", "none", "Aucun exercice hors classe pour " + name + "."));
      body.append(ul);
      if (o.lecture || o.calcul) {
        var add = btn("➕ Attribuer un exercice hors classe", "secondary hc-out-add");
        add.onclick = function () {
          if (all >= MAX) { formSlot.replaceChildren(); msg.className = "hc-msg err"; msg.textContent = FULL; return; }   /* limite expliquée ici ; un dépassement déjà présent n’est jamais effacé */
          msg.className = "hc-msg"; msg.textContent = ""; formSlot.replaceChildren(form()); var f = formSlot.querySelector("select,button"); if (f) f.focus();
        };
        body.append(add, el("small", "hc-out-max", all + " sur " + MAX + " exercices hors classe au plus (français et maths réunis)."));
      }
      var rw = el("label", "hc-out-rw"), cb = el("input"), n = (d.stickers || []).length;
      cb.type = "checkbox"; cb.checked = d.rewards !== false; cb.className = "hc-out-cb";
      cb.onchange = function () { send("teacher_out_rewards", { p_student: sid, p_on: cb.checked }, cb.checked ? "✓ Récompenses hors classe activées pour " + name : "✓ Récompenses hors classe coupées pour " + name); };
      rw.append(cb, el("span", null, "Récompenses hors classe"));
      body.append(rw, el("small", "hc-out-hint", "Au premier exercice fait : un autocollant et une partie de jeu, hors classe seulement. Ni pièce, ni roue, rien en classe."));
      if (n || d.credits) body.append(el("p", "hc-out-gains", "🌟 " + n + " autocollant" + (n > 1 ? "s" : "") + " · 🎮 " + (d.credits || 0) + " partie" + (d.credits > 1 ? "s" : "") + " gardée" + (d.credits > 1 ? "s" : "")));
    }
    function sel(lbl, opts) {
      var w = el("label", "hc-out-f"), s2 = el("select"); w.append(el("span", null, lbl), s2);
      opts.forEach(function (x) { var op = el("option", null, x[1]); op.value = x[0]; s2.append(op); });
      w.sel = s2; return w;
    }
    function form() {
      var f = el("div", "hc-out-form"), subj = o.lecture && o.calcul ? sel("Matière", [["lecture", "📖 Français"], ["calcul", "➕ Maths"]]) : null, rest = el("div"), cur = null;
      f.append(el("h4", null, "Exercice hors classe pour " + name)); if (subj) f.append(subj); f.append(rest);
      function build() {
        var su = subj ? subj.sel.value : o.lecture ? "lecture" : "calcul"; rest.replaceChildren();
        if (su === "calcul") {
          var ca = sel("Activité", o.calcul.acts.map(function (x) { return [x.id, x.title]; })), cl = el("div");
          var fill = function () { var act = o.calcul.acts.filter(function (x) { return x.id === ca.sel.value; })[0], l = sel("Étape", act.levels.map(function (x) { return [x.id, x.label]; })); cl.replaceChildren(l); cur = function () { return { activity: act.id, level: l.sel.value }; }; };
          ca.sel.onchange = fill; rest.append(ca, cl); fill();
        } else {
          var la = sel("Activité", o.lecture.types.map(function (x) { return [x.t, x.label]; })), more = el("div");
          var fillL = function () {
            var t = la.sel.value; more.replaceChildren();
            if (t === "tiles") { var pr = sel("Écritures confondues", o.lecture.pairs.map(function (p, i) { return [String(i), p[0] + " / " + p[1]]; })); more.append(pr); cur = function () { return { type: "tiles", pair: o.lecture.pairs[Number(pr.sel.value)].slice(0, 2) }; }; return; }
            var kd = t === "read" ? sel("Ce qu’il lit", Object.keys(o.lecture.kinds).map(function (k) { return [k, o.lecture.kinds[k]]; })) : null, sw = el("div");
            var fillS = function () {
              var kind = kd ? kd.sel.value : undefined, list = o.lecture.sons(t, kind);
              if (!list.length) { sw.replaceChildren(el("p", "muted", "Aucun son n’a encore cet exercice.")); cur = null; return; }
              var so = sel("Son", list.map(function (x) { return [x.id, x.label]; })); sw.replaceChildren(so);
              cur = function () { var a = { type: t, sons: [so.sel.value] }; if (kind) a.kind = kind; return a; };
            };
            if (kd) { kd.sel.onchange = fillS; more.append(kd); } more.append(sw); fillS();
          };
          la.sel.onchange = fillL; rest.append(la, more); fillL();
        }
      }
      if (subj) subj.sel.onchange = build; build();
      var acts = el("div", "hc-out-acts"), ok = btn("✅ Attribuer hors classe", "hc-out-ok"), no = btn("Annuler", "secondary");
      ok.onclick = function () {
        if (!cur) return; var su = subj ? subj.sel.value : o.lecture ? "lecture" : "calcul";
        ok.disabled = true; send("teacher_out_assign", { p_student: sid, p_subject: su, p_spec: cur() }, "✓ Exercice hors classe attribué à " + name).then(function (d) { if (d) formSlot.replaceChildren(); else ok.disabled = false; });
      };
      no.onclick = function () { formSlot.replaceChildren(); };
      acts.append(ok, no); f.append(acts); return f;
    }
    if (outCache[sid]) paint(outCache[sid]);
    call(client, "teacher_out_get", { p_student: sid }).then(function (d) { outCache[sid] = d; paint(d); })
      .catch(function (e) { if (!outCache[sid]) box.hidden = true; });   /* serveur sans la migration, démo, ou élève d’un collègue : pas d’encart */
    return box;
  }
  window.ZooHorsClasse = { row: row, open: open, describe: describe, studentBox: studentBox };
})();
