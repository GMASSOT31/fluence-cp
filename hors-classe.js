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
      ".hc-out-rm{flex:none}.hc-out-add{display:block;margin:0 0 4px}.hc-out-rw{display:flex;align-items:center;gap:8px;font-weight:600;cursor:pointer}.hc-out-rw input{width:20px;height:20px;flex:none}.hc-out .hc-out-games{margin:8px 0 4px 28px}.hc-out .hc-out-games select{width:120px;max-width:100%}.hc-out .hc-out-games select:disabled{opacity:.55}" +
      ".hc-out-hint{display:block;color:#706A60;margin:2px 0 6px 28px}.hc-out-gains{margin:6px 0 0}.hc-out-form{border:1px solid #e3dccb;border-radius:14px;padding:12px;margin:10px 0;background:#fbfaf6}" +
      ".hc-out-form h4{margin:0 0 8px}.hc-out-f{display:flex;flex-direction:column;gap:3px;margin:0 0 8px}.hc-out-f select{min-height:42px;max-width:100%}.hc-out-acts{display:flex;flex-wrap:wrap;gap:8px}" +
      ".hc-cap .hc-cap-f select{width:170px;max-width:100%}.hc-cap-over{margin:6px 0 0;color:#8a4b00;font-weight:600}" +
      ".hc-give-list{max-height:40vh;overflow:auto;margin:6px 0 0;padding:0 2px}.hc-give-list .hc-out-rw{min-height:40px}.hc-give-recap p,.hc-give-report p{margin:4px 0;overflow-wrap:anywhere}.hc-give .hc-switch{margin:6px 0}" +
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
    var capSlot = el("div"); capSlot.hidden = true; card.append(capSlot);   /* plafond d’exercices hors classe par élève (migration 20261230) */
    var msg = el("p", "hc-msg"); msg.setAttribute("role", "status"); msg.setAttribute("aria-live", "polite"); card.append(msg);
    var foot = el("div", "hc-row"), done = btn("Fermer", "primary"); foot.append(done); card.append(foot);
    veil.append(card); document.body.append(veil);
    function close() { document.removeEventListener("keydown", key, true); veil.remove(); if (back) back(st); if (last && last.isConnected) last.focus(); }
    function key(e) {
      if (e.key === "Escape") { e.stopPropagation(); close(); return; }
      if (e.key !== "Tab") return;
      var f = Array.prototype.filter.call(card.querySelectorAll("button:not([disabled]),input:not([disabled]),select:not([disabled])"), function (n) { return n.offsetParent !== null; });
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
      s1.append(lab, el("p", null, "En dehors des heures de classe et pendant les vacances, vos élèves voient seulement les exercices que vous leur avez donnés dans leur fiche (« 🏠 Hors classe »). Leur mission, leur progression, les jeux et les récompenses attendent le retour en classe, sans rien perdre."));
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
    capBox(client, c, capSlot, say);
    call(client, "teacher_class_mode_get", { p_class: c.id }).then(function (d) { st = d; paintNow(); paint(); h.focus(); })
      .catch(function (e) { now.replaceChildren(el("strong", null, friendly(e))); h.focus(); });
  }
  /* Ligne du panneau « Actions de la classe » : le mode en ce moment + le bouton du réglage. load() est appelé à l’ouverture du panneau. */
  /* ===== Plafond d’exercices hors classe par élève, réglé pour la classe (migration 20261230) =====
     10 (défaut, aussi sans réglage), 15 ou 20. Le serveur (teacher_out_assign) applique la limite à chaque attribution :
     fiche élève et « Donner hors classe » suivent donc le même plafond. Abaisser ne retire rien ; un élève au-dessus ne reçoit plus rien
     tant qu’il n’est pas repassé sous la limite. Serveur sans la migration : rien d’affiché. */
  var CAPS = [10, 15, 20];
  function capWord(n) { return n === 10 ? "Dix" : n === 15 ? "Quinze" : n === 20 ? "Vingt" : String(n); }
  function isFull(e) { return /exercices hors classe au plus/.test(String((e && e.message) || e || "")); }
  function capBox(client, c, slot, say) {
    var busy = false;
    function paintCap(d) {
      slot.replaceChildren(); slot.hidden = false; slot.className = "hc-sec hc-cap";
      var id = "hc-cap-" + String(c.id).replace(/[^\w-]/g, ""), w = el("label", "hc-out-f hc-cap-f"), s2 = el("select");
      s2.id = id; s2.className = "hc-cap-sel"; w.htmlFor = id;
      CAPS.forEach(function (k) { var op = el("option", null, k + " exercices"); op.value = String(k); if (k === d.max) op.selected = true; s2.append(op); });
      s2.setAttribute("aria-describedby", id + "-h");
      w.append(el("span", null, "Exercices hors classe par élève, au plus"), s2);
      var hint = el("small", "hc-out-max", (d.set ? "" : "10 par défaut. ") + "Français et maths réunis. Baisser ce nombre ne retire aucun exercice déjà donné : il empêche seulement d’en ajouter.");
      hint.id = id + "-h";
      slot.append(el("h3", null, "Exercices hors classe"), w, hint);
      if (d.over) slot.append(el("p", "hc-cap-over", d.over + " élève" + (d.over > 1 ? "s ont" : " a") + " déjà plus de " + d.max + " exercices hors classe : rien n’est retiré, mais plus aucun ajout tant qu’il" + (d.over > 1 ? "s ne sont pas repassés" : " n’est pas repassé") + " sous " + d.max + "."));
      s2.onchange = async function () {
        if (busy) return; busy = true; s2.disabled = true; var k = Number(s2.value);
        try { var r = await call(client, "teacher_out_max_set", { p_class: c.id, p_max: k }); paintCap(r); say("✓ " + k + " exercices hors classe au plus par élève"); var f = slot.querySelector("select"); if (f) f.focus(); }
        catch (e) { say(friendly(e), true); paintCap(d); }
        finally { busy = false; }
      };
    }
    call(client, "teacher_out_max_get", { p_class: c.id }).then(paintCap).catch(function () { slot.hidden = true; });
  }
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
       kit (les deux matières) : { acts: [{ id, title, opt: null | { label, list: [[valeur, nom]] }, targets(valeur) → { label, list: [{ value, label, spec }], none, note } }], label(spec) } */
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
        .catch(function (e) { msg.classList.add("err"); msg.textContent = isFull(e) ? fullText() : friendly(e); if (isFull(e)) return call(client, "teacher_out_get", { p_student: sid }).then(function (d) { outCache[sid] = d; paint(d); }, function () { paint(outCache[sid]); }); paint(outCache[sid]); });
    }
    /* plafond lu au serveur (« max », réglé par classe) ; 10 si le serveur ne le donne pas */
    var MAX = 10;
    function fullText() { return capWord(MAX) + " exercices hors classe au plus pour un élève, français et maths réunis. Retirez-en un pour en attribuer un autre."; }
    function paint(d) {
      body.replaceChildren(); if (!d) return;
      box.hidden = false; MAX = Number(d.max) || 10;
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
          if (all >= MAX) { formSlot.replaceChildren(); msg.className = "hc-msg err"; msg.textContent = fullText(); return; }   /* limite expliquée ici ; un dépassement déjà présent n’est jamais effacé */
          msg.className = "hc-msg"; msg.textContent = ""; formSlot.replaceChildren(form()); var f = formSlot.querySelector("select,button"); if (f) f.focus();
        };
        body.append(add, el("small", "hc-out-max", all + " sur " + MAX + " exercices hors classe au plus (français et maths réunis)." + (all > MAX ? " Le plafond de la classe a baissé : rien n’est retiré, mais il faut en retirer " + (all - MAX + 1) + " pour en ajouter un." : "")));
      }
      var rw = el("label", "hc-out-rw"), cb = el("input"), n = (d.stickers || []).length;
      cb.type = "checkbox"; cb.checked = d.rewards !== false; cb.className = "hc-out-cb";
      cb.onchange = function () { send("teacher_out_rewards", { p_student: sid, p_on: cb.checked }, cb.checked ? "✓ Récompenses hors classe activées pour " + name : "✓ Récompenses hors classe coupées pour " + name); };
      rw.append(cb, el("span", null, "Récompenses hors classe"));
      body.append(rw);
      /* « Parties gagnées par exercice réussi » (migration 20261228) : 1 par défaut, 2 ou 3, propre à cet élève. Le choix est gardé
         quand la case est décochée (sélecteur grisé) et retrouvé quand on la recoche. Serveur sans cette migration (pas de « games ») : rien d’affiché. */
      var g = Number(d.games) || 1, hasG = d.games != null;
      if (hasG) {
        var gw = el("label", "hc-out-f hc-out-games"), gs = el("select"), gid = "hc-games-" + String(sid).replace(/[^\w-]/g, "");
        gs.id = gid; gs.className = "hc-out-gsel"; gw.htmlFor = gid;
        [1, 2, 3].forEach(function (k) { var op = el("option", null, String(k)); op.value = String(k); if (k === g) op.selected = true; gs.append(op); });
        gs.disabled = !cb.checked;
        gs.setAttribute("aria-describedby", gid + "-h");
        gs.onchange = function () {
          var k = Number(gs.value); gs.disabled = true;
          send("teacher_out_games", { p_student: sid, p_games: k }, "✓ " + k + " partie" + (k > 1 ? "s" : "") + " par exercice réussi pour " + name);
        };
        gw.append(el("span", null, "Parties gagnées par exercice réussi"), gs);
        body.append(gw);
      }
      var hint = el("small", "hc-out-hint", cb.checked
        ? "Au premier exercice fait : un autocollant et " + (g > 1 ? g + " parties" : "une partie") + " de jeu, hors classe seulement. Ni pièce, ni roue, rien en classe."
        : "Case décochée : aucune récompense hors classe." + (hasG ? " Le nombre de parties choisi est gardé pour plus tard." : ""));
      if (hasG) hint.id = "hc-games-" + String(sid).replace(/[^\w-]/g, "") + "-h";
      body.append(hint);
      if (n || d.credits) body.append(el("p", "hc-out-gains", "🌟 " + n + " autocollant" + (n > 1 ? "s" : "") + " · 🎮 " + (d.credits || 0) + " partie" + (d.credits > 1 ? "s" : "") + " gardée" + (d.credits > 1 ? "s" : "")));
    }
    function sel(lbl, opts) {
      var w = el("label", "hc-out-f"), s2 = el("select"); w.append(el("span", null, lbl), s2);
      opts.forEach(function (x) { var op = el("option", null, x[1]); op.value = x[0]; s2.append(op); });
      w.sel = s2; return w;
    }
    /* Formulaire générique : il ne connaît aucune activité. Tout vient des catalogues (kits) fournis par pedagogie.js (français, registre RT)
       et calcul/enseignant.js (maths, CalcEngine) : activité, précision éventuelle (opt), puis la cible précise, dont la spec est envoyée telle quelle. */
    function form() {
      var subs = []; if (o.lecture) subs.push(["lecture", "📖 Français"]); if (o.calcul) subs.push(["calcul", "➕ Maths"]);
      var f = el("div", "hc-out-form"), subj = subs.length > 1 ? sel("Matière", subs) : null, rest = el("div"), cur = null;
      f.append(el("h4", null, "Exercice hors classe pour " + name)); if (subj) f.append(subj); f.append(rest);
      function build() {
        var kit = o[subj ? subj.sel.value : subs[0][0]], la = sel("Activité", kit.acts.map(function (x) { return [x.id, x.title]; })), more = el("div");
        rest.replaceChildren(); cur = null;
        var fillA = function () {
          var act = kit.acts.filter(function (x) { return x.id === la.sel.value; })[0], op = act.opt ? sel(act.opt.label, act.opt.list) : null, tw = el("div");
          var fillT = function () {
            var t = act.targets(op ? op.sel.value : undefined) || {}, list = t.list || [];
            ok.disabled = !list.length;
            if (!list.length) { tw.replaceChildren(el("p", "muted hc-out-none", t.none || "Aucun exercice disponible pour cette activité.")); cur = null; return; }
            var ts = sel(t.label || "Exercice", list.map(function (x, i) { return [x.value != null ? String(x.value) : String(i), x.label]; })); tw.replaceChildren(ts);
            if (t.note) tw.append(el("small", "hc-out-max", t.note));
            cur = function () { return list[ts.sel.selectedIndex].spec; };
          };
          more.replaceChildren(); if (op) { op.sel.onchange = fillT; more.append(op); } more.append(tw); fillT();
        };
        la.sel.onchange = fillA; rest.append(la, more); fillA();
      }
      var acts = el("div", "hc-out-acts"), ok = btn("✅ Attribuer hors classe", "hc-out-ok"), no = btn("Annuler", "secondary");
      if (subj) subj.sel.onchange = build; build();
      ok.onclick = function () {
        if (!cur) return; var su = subj ? subj.sel.value : subs[0][0];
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
  /* ===== « Donner hors classe » à plusieurs élèves (Ma classe › ⋯ › Temps de classe, 18/12/2026) =====
     Mêmes fonctions serveur et mêmes droits que la fiche élève : teacher_out_get (liste de l’élève) puis teacher_out_assign, élève par élève.
     o = { cls: {id, name}, students: [{ id, nickname, lecture: kit|null, calcul: kit|null }] } (élèves actifs de la classe, fournis par pedagogie.js).
     Le choix d’exercice réunit les catalogues des élèves ; chaque élève ne reçoit que ce que SON catalogue propose (sinon « indisponible »).
     Jamais de doublon (même matière + même cible déjà dans sa liste, fait ou non), jamais au-delà du plafond de la classe (10, 15 ou 20,
     lu dans la réponse du serveur ; le serveur le revérifie à chaque attribution), rien d’autre n’est touché. */
  function specKey(subject, spec) {
    function norm(v) {
      if (Array.isArray(v)) return v.map(norm);
      if (v && typeof v === "object") { var o = {}; Object.keys(v).sort().forEach(function (k) { o[k] = norm(v[k]); }); return o; }
      return v;
    }
    return subject + ":" + JSON.stringify(norm(spec));
  }
  var giving = {};   /* une seule fenêtre « Donner hors classe » par classe à la fois */
  function classGive(client, o) {
    css();
    if (!o || !o.cls || giving[o.cls.id]) return;
    var kids = (o.students || []).filter(function (s) { return s && s.id; }).slice().sort(function (a, b) { return String(a.nickname).localeCompare(String(b.nickname), "fr"); });
    if (!kids.length) return;
    giving[o.cls.id] = true;
    var MAX = 10, POOL = 3;   /* MAX : remplacé par le plafond de la classe dès la première liste lue */
    var veil = el("div", "hc-veil"), card = el("div", "hc-card hc-give"), last = document.activeElement, running = false;
    card.setAttribute("role", "dialog"); card.setAttribute("aria-modal", "true"); card.setAttribute("aria-labelledby", "hc-give-title");
    var head = el("div", "hc-head"), ht = el("div"), h = el("h2", null, "🏠 Donner hors classe"); h.id = "hc-give-title"; h.tabIndex = -1;
    ht.append(h, el("p", null, "📚 " + o.cls.name + " · à faire en dehors des heures de classe"));
    var x = btn("✕", "secondary hc-x"); x.setAttribute("aria-label", "Fermer");
    head.append(ht, x); card.append(head);
    var body = el("div", "hc-body"), msg = el("p", "hc-msg"); msg.setAttribute("role", "status"); msg.setAttribute("aria-live", "polite");
    card.append(body, msg); veil.append(card); document.body.append(veil);
    function close() { if (running) return; document.removeEventListener("keydown", key, true); veil.remove(); delete giving[o.cls.id]; if (last && last.isConnected) last.focus(); }
    function key(e) {
      if (e.key === "Escape") { e.stopPropagation(); close(); return; }
      if (e.key !== "Tab") return;
      var f = Array.prototype.filter.call(card.querySelectorAll("button:not([disabled]),input:not([disabled]),select:not([disabled])"), function (n) { return n.offsetParent !== null; });
      if (!f.length) return;
      if (e.shiftKey && (document.activeElement === f[0] || !card.contains(document.activeElement))) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
    document.addEventListener("keydown", key, true);
    x.onclick = close;
    veil.addEventListener("mousedown", function (e) { if (e.target === veil) close(); });
    function say(t, bad) { msg.textContent = t || ""; msg.className = "hc-msg" + (t ? (bad ? " bad" : " good") : ""); }
    function sel(lbl, opts) {
      var w = el("label", "hc-out-f"), s2 = el("select"); w.append(el("span", null, lbl), s2);
      opts.forEach(function (x2) { var op = el("option", null, x2[1]); op.value = x2[0]; s2.append(op); });
      w.sel = s2; return w;
    }
    /* catalogue réuni : activités, précisions et cibles de tous les élèves ; chaque cible garde la liste des élèves qui l’ont */
    function kitOf(s, sub) { return s[sub] && s[sub].acts ? s[sub] : null; }
    function subjects() { var r = []; if (kids.some(function (s) { return kitOf(s, "lecture"); })) r.push(["lecture", "📖 Français"]); if (kids.some(function (s) { return kitOf(s, "calcul"); })) r.push(["calcul", "➕ Maths"]); return r; }
    function actsOf(sub) {
      var seen = {}, out = [];
      kids.forEach(function (s) { var k = kitOf(s, sub); if (k) k.acts.forEach(function (a) { if (!seen[a.id]) { seen[a.id] = 1; out.push([a.id, a.title]); } }); });
      return out;
    }
    function actFor(s, sub, id) { var k = kitOf(s, sub); return k ? k.acts.filter(function (a) { return a.id === id; })[0] || null : null; }
    function optsOf(sub, id) {
      var seen = {}, out = [], label = null;
      kids.forEach(function (s) { var a = actFor(s, sub, id); if (a && a.opt) { label = label || a.opt.label; a.opt.list.forEach(function (v) { if (!seen[v[0]]) { seen[v[0]] = 1; out.push(v); } }); } });
      return label ? { label: label, list: out } : null;
    }
    function targetsOf(sub, id, ov) {
      var map = {}, out = [], label = null, none = null, note = null;
      kids.forEach(function (s) {
        var a = actFor(s, sub, id), t = null; if (!a) return;
        try { t = a.targets(ov) || {}; } catch (e) { t = {}; }
        label = label || t.label; none = none || t.none; note = note || t.note;
        (t.list || []).forEach(function (x2) {
          if (!x2 || !x2.spec) return;
          var k = specKey(sub, x2.spec);
          if (!map[k]) { map[k] = { key: k, label: x2.label, spec: x2.spec, who: {} }; out.push(map[k]); }
          map[k].who[s.id] = true;
        });
      });
      return { label: label || "Exercice", list: out, none: none, note: note };
    }
    function labelOf(sub, spec) {
      for (var i = 0; i < kids.length; i++) { var k = kitOf(kids[i], sub); if (k && k.label) { try { return k.label(spec); } catch (e) {} } }
      return sub === "calcul" ? "➕ Exercice de maths" : "📖 Exercice de français";
    }
    /* ① choisir l’exercice, ② choisir les élèves */
    var pick = { sub: null, target: null, mode: "all", chosen: {} };
    function step1() {
      say(""); body.replaceChildren();
      var subs = subjects();
      if (!subs.length) { body.append(el("p", null, "Aucun exercice hors classe n’est disponible pour cette classe.")); var f0 = el("div", "hc-row"), c0 = btn("Fermer", "primary"); c0.onclick = close; f0.append(c0); body.append(f0); return; }
      var sec = el("div", "hc-sec"); sec.append(el("h3", null, "1. L’exercice"));
      var subj = subs.length > 1 ? sel("Matière", subs) : null, rest = el("div");
      if (subj) sec.append(subj); sec.append(rest);
      var who = el("div", "hc-sec hc-give-who"), go = btn("Continuer", "primary hc-give-next"), no = btn("Annuler", "secondary hc-give-cancel");
      function paintWho() {
        who.replaceChildren(el("h3", null, "2. Pour qui ?"));
        var t = pick.target, ok = function (s) { return !!(t && t.who[s.id]); };
        var rAll = el("label", "hc-switch"), iAll = el("input"), rSel = el("label", "hc-switch"), iSel = el("input");
        iAll.type = iSel.type = "radio"; iAll.name = iSel.name = "hc-give-mode"; iAll.value = "all"; iSel.value = "some";
        iAll.checked = pick.mode === "all"; iSel.checked = pick.mode !== "all";
        rAll.append(iAll, el("span", null, "Toute la classe (" + kids.length + " élève" + (kids.length > 1 ? "s" : "") + ")"));
        rSel.append(iSel, el("span", null, "Choisir des élèves"));
        who.append(rAll, rSel);
        var list = el("div", "hc-give-list");
        if (pick.mode !== "all") kids.forEach(function (s) {
          var l = el("label", "hc-out-rw"), cb = el("input"); cb.type = "checkbox"; cb.value = s.id; cb.checked = !!pick.chosen[s.id];
          cb.onchange = function () { if (cb.checked) pick.chosen[s.id] = true; else delete pick.chosen[s.id]; go.disabled = !count(); };
          l.append(cb, el("span", null, s.nickname + (t && !ok(s) ? " · indisponible pour cet exercice" : ""))); list.append(l);
        });
        who.append(list);
        iAll.onchange = iSel.onchange = function () { pick.mode = iAll.checked ? "all" : "some"; paintWho(); };
        go.disabled = !t || !count();
      }
      function count() { return pick.mode === "all" ? kids.length : kids.filter(function (s) { return pick.chosen[s.id]; }).length; }
      function build() {
        pick.sub = subj ? subj.sel.value : subs[0][0];
        var la = sel("Activité", actsOf(pick.sub)), more = el("div");
        rest.replaceChildren(la, more);
        function fillA() {
          var op = optsOf(pick.sub, la.sel.value), opw = op ? sel(op.label, op.list) : null, tw = el("div");
          function fillT() {
            var t = targetsOf(pick.sub, la.sel.value, opw ? opw.sel.value : undefined);
            if (!t.list.length) { pick.target = null; tw.replaceChildren(el("p", "muted hc-out-none", t.none || "Aucun exercice disponible pour cette activité.")); paintWho(); return; }
            var ts = sel(t.label, t.list.map(function (x2, i) { var n = Object.keys(x2.who).length; return [String(i), x2.label + (n < kids.length ? " (" + n + " élève" + (n > 1 ? "s" : "") + " sur " + kids.length + ")" : "")]; }));
            tw.replaceChildren(ts); if (t.note) tw.append(el("small", "hc-out-max", t.note));
            pick.target = t.list[0]; ts.sel.onchange = function () { pick.target = t.list[ts.sel.selectedIndex]; paintWho(); };
            paintWho();
          }
          more.replaceChildren(); if (opw) { opw.sel.onchange = fillT; more.append(opw); } more.append(tw); fillT();
        }
        la.sel.onchange = fillA; fillA();
      }
      if (subj) subj.sel.onchange = build;
      var acts = el("div", "hc-row"); acts.append(go, no);
      body.append(sec, who, acts); build();
      no.onclick = close;
      go.onclick = function () { if (go.disabled) return; go.disabled = true; var ids = pick.mode === "all" ? kids : kids.filter(function (s) { return pick.chosen[s.id]; }); step2(ids, pick.sub, pick.target); };
      var f1 = body.querySelector("select"); if (f1) f1.focus();
    }
    /* lecture des listes (3 élèves à la fois) puis tri : à attribuer / déjà présent / limite / indisponible / échec de lecture */
    async function pool(items, fn) {
      var i = 0, res = new Array(items.length);
      async function worker() { while (i < items.length) { var k = i++; res[k] = await fn(items[k], k); } }
      var ws = []; for (var w = 0; w < Math.min(POOL, items.length); w++) ws.push(worker());
      await Promise.all(ws); return res;
    }
    function classify(s, d, sub, target) {
      if (!target.who[s.id]) return "unavail";
      var list = (d && d.list) || [];
      if (d && Number(d.max)) MAX = Number(d.max);
      if (list.some(function (a) { return specKey(a.subject, a.spec) === target.key; })) return "present";
      if (list.length >= MAX) return "full";
      return "todo";
    }
    var errs = {}, NAMES = { todo: "Recevront", done: "Attribué", present: "Déjà présent", full: "Limite atteinte", unavail: "Indisponible pour cet élève", fail: "Échec" };
    function listLine(kind, arr) { var p = el("p", "hc-give-" + kind); p.append(el("strong", null, (kind === "full" ? "Limite de " + MAX + " atteinte" : NAMES[kind]) + " (" + arr.length + ") : "), document.createTextNode(arr.map(function (s) { return s.nickname; }).join(", "))); return p; }
    async function survey(students, sub, target) {
      var out = { todo: [], present: [], full: [], unavail: [], fail: [] };
      await pool(students, async function (s) {
        if (!target.who[s.id]) { out.unavail.push(s); return; }
        try { var d = await call(client, "teacher_out_get", { p_student: s.id }); outCache[s.id] = d; out[classify(s, d, sub, target)].push(s); }
        catch (e) { errs[s.id] = friendly(e); out.fail.push(s); }
      });
      return out;
    }
    async function step2(students, sub, target) {
      running = true; say("Vérification des exercices déjà attribués…"); body.replaceChildren(el("p", "muted", "Vérification…"));
      var sv = await survey(students, sub, target); running = false; say("");
      var name = labelOf(sub, target.spec), sec = el("div", "hc-sec hc-give-recap");
      sec.append(el("h3", null, "Récapitulatif"), el("p", null, "Exercice : " + name));
      var n = sv.todo.length;
      sec.append(el("p", "hc-give-count", n ? n + " élève" + (n > 1 ? "s recevront" : " recevra") + " cet exercice hors classe." : "Aucun élève ne recevra cet exercice."));
      ["todo", "present", "full", "unavail", "fail"].forEach(function (k) { if (sv[k].length) sec.append(listLine(k, sv[k])); });
      sec.append(el("p", "muted", "Les exercices déjà donnés, les résultats, la progression et les récompenses ne changent pas."));
      var acts = el("div", "hc-row"), okb = btn(n ? "✅ Confirmer pour " + n + " élève" + (n > 1 ? "s" : "") : "Fermer", "primary hc-give-ok"), back = btn("← Modifier", "secondary hc-give-back"), no = btn("Annuler", "secondary hc-give-cancel");
      acts.append(okb); if (n) acts.append(back, no);
      body.replaceChildren(sec, acts); okb.focus();
      no.onclick = close; back.onclick = step1;
      okb.onclick = function () {
        if (!n) { close(); return; }
        if (running) return; okb.disabled = back.disabled = no.disabled = true; run(sv.todo, sub, target, sv);
      };
    }
    /* attribution : 3 à la fois, chaque élève une seule fois ; puis bilan, et réessai des échecs (avec relecture : pas de doublon) */
    async function run(students, sub, target, prev) {
      running = true; x.disabled = true; say("Attribution en cours… 0 sur " + students.length);
      var res = { done: (prev.done || []).slice(), present: prev.present.slice(), full: prev.full.slice(), unavail: prev.unavail.slice(), fail: prev.fail.slice() }, k = 0;
      await pool(students, async function (s) {
        try {
          var d = await call(client, "teacher_out_assign", { p_student: s.id, p_subject: sub, p_spec: target.spec });
          outCache[s.id] = d; res.done.push(s);
        } catch (e) {
          var m = String((e && e.message) || "");
          if (isFull(m)) res.full.push(s); else { errs[s.id] = friendly(e); res.fail.push(s); }
        }
        say("Attribution en cours… " + (++k) + " sur " + students.length);
      });
      running = false; x.disabled = false; report(res, sub, target);
    }
    function report(res, sub, target) {
      var sec = el("div", "hc-sec hc-give-report"), d = res.done.length;
      sec.append(el("h3", null, d ? "✓ Exercice hors classe attribué à " + d + " élève" + (d > 1 ? "s" : "") : "Aucune nouvelle attribution"), el("p", null, labelOf(sub, target.spec)));
      ["done", "present", "full", "unavail", "fail"].forEach(function (k2) { if (res[k2].length) sec.append(listLine(k2, res[k2])); });
      if (res.fail.length) sec.append(el("p", "muted", "Échec : " + String(errs[res.fail[0].id] || "le serveur n’a pas répondu.").replace(/\.?$/, ".") + " Vous pouvez réessayer : un élève qui l’a déjà reçu ne le recevra pas deux fois."));
      var acts = el("div", "hc-row"), fin = btn("Fermer", "primary hc-give-close");
      if (res.fail.length) {
        var again = btn("↻ Réessayer pour " + res.fail.length + " élève" + (res.fail.length > 1 ? "s" : ""), "secondary hc-give-retry");
        again.onclick = async function () {
          if (running) return; again.disabled = fin.disabled = true; running = true; say("Vérification…");
          var sv = await survey(res.fail, sub, target); running = false;
          var base = { done: res.done, present: res.present.concat(sv.present), full: res.full.concat(sv.full), unavail: res.unavail.concat(sv.unavail), fail: sv.fail };
          if (!sv.todo.length) { say(""); report(base, sub, target); return; }
          run(sv.todo, sub, target, base);   /* les élèves attribués au premier passage restent dans le bilan */
        };
        acts.append(again);
      }
      fin.onclick = function () { close(); if (o.onDone) o.onDone(res); };
      acts.append(fin);
      body.replaceChildren(sec, acts); say(""); fin.focus();
    }
    step1();
  }
  window.ZooHorsClasse = { row: row, open: open, describe: describe, studentBox: studentBox, classGive: classGive, specKey: specKey };
})();
