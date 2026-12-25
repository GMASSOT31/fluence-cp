/* Zoo de Calcul — espace enseignant INTÉGRÉ à enseignants.html (laboratoire privé).
   Chargé à la demande par labo-switch.js, seulement pour un compte autorisé (lab_my_access). N'ajoute rien aux autres comptes.
   * Bascule « 📖 Lecture | ➕ Calcul » en haut du menu. En mode Calcul, les rubriques « Ma classe » et « Pédagogie » montrent le calcul
     (mêmes composants et mêmes classes que la lecture) ; les rubriques communes (classes, élèves, réglages généraux…) ne changent pas.
   * On n'a pas accès au code interne de la page : on réutilise ses boutons de menu (data-tab) et sa propre fonction d'affichage des panneaux
     (data-section), sans rien modifier de la lecture. Retour en « Lecture » = menu et panneaux exactement comme avant.
   * Données : fonctions lab_* (réservées aux comptes autorisés côté serveur), jamais d'accès direct aux tables. */
(function () {
  "use strict";
  if (window.CalcTeacher) return;
  var C = window.LABO_CALCUL || {}, E = window.CalcEngine, role = "teacher", mode = "lecture", settings = {}, saved = null, saveTimer = null;
  var ACT = { nombres: { icon: "👂", title: "Écouter" }, addition: { icon: "➕", title: "Addition" }, soustraction: { icon: "➖", title: "Soustraction" } };   /* mêmes mots que chez l’élève */
  /* activités ajoutées au parcours (10/12/2026) : Je résous, Je compare, Je place (CalcEngine.XLEVELS) ; ALL = les trois habituelles + celles-ci, pour le suivi */
  var XACT = { echecs: { icon: "♟️", title: "J’apprends les échecs" }, resous: { icon: "🧩", title: "Je résous" }, compare: { icon: "⚖️", title: "Je compare" }, place: { icon: "📏", title: "Je place" },
    /* activités du cahier de maths (19/12/2026, CalcEngine.CAHIER_ACTS, calcul/cahier-maths.js) : rangées par le serveur avec l’addition (« qc… », « qv… », « qd… ») */
    cubes: { icon: "🧊", title: "Je lis les cubes" }, voisin: { icon: "👫", title: "Je trouve le voisin" }, dizaines: { icon: "🔟", title: "Je décompose" },
    /* 🖐️ Je reconnais un nombre sur les doigts (25/12/2026) : au CP, quatre étapes rangées avec l’addition (« qg… ») ; en GS, les étapes du parcours des nombres */
    doigts: { icon: "🖐️", title: "Je reconnais un nombre sur les doigts" },
    /* tables de multiplication du CE1 (CalcEngine.MULT, 16/12/2026) : le serveur les range avec l’addition (niveaux « x… », E.wire / E.unwire / E.clientKey) */
    mult: { icon: "✖️", title: "Multiplication" } }, ALL = {};
  Object.keys(ACT).concat(Object.keys(XACT)).forEach(function (a) { ALL[a] = ACT[a] || XACT[a]; });
  var COLORS = ["#7960d4", "#3f7fd0", "#2e9b91", "#d48b2d", "#d0508f", "#5b8a2e"];
  var origTitle = null, orig = {};   /* textes et attributs d'origine, pour revenir exactement à la lecture */

  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function pl(n, one, many) { return n > 1 ? many : one; }
  function token() {
    for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (/^sb-[a-z0-9]+-auth-token$/.test(k)) { try { var t = (JSON.parse(localStorage.getItem(k)) || {}).access_token; if (t) return t; } catch (e) {} } }
    return null;
  }
  function rpc(name, args) {
    return fetch(C.url + "/rest/v1/rpc/" + name, { method: "POST", headers: { "Content-Type": "application/json", apikey: C.key, Authorization: "Bearer " + (token() || C.key) }, body: JSON.stringify(args || {}) })
      .then(function (r) { return r.text().then(function (txt) { var j = null; try { j = txt ? JSON.parse(txt) : null; } catch (e) {} if (!r.ok) throw new Error((j && j.message) || ("HTTP " + r.status)); return j; }); });
  }
  function enabled(act) { return E.missionLevels(act, settings.levels && settings.levels[act]); }
  /* ===== Parcours CE1 du calcul (docs/parcours-ce1) : settings.tracks[élève].calcul = "ce1" ; étapes cochées dans settings.ce1.calcul.nombres (réglages de l'enseignant) ===== */
  function isCe1(sid) { return !!(window.ZooPeda && window.ZooPeda.trackOf && window.ZooPeda.trackOf(sid, "calcul") === "ce1"); }
  function ce1Cfg() { var c = window.pedaCe1Cfg && window.pedaCe1Cfg.calcul; return c && Array.isArray(c.nombres) ? c.nombres : null; }
  /* réglages complets du calcul en CE1 : {nombres: [étapes cochées], mult: {tables: [tables choisies]}} ; multCfg = les tables (absent = toutes) */
  function ce1All() { var c = window.pedaCe1Cfg && window.pedaCe1Cfg.calcul; return c && typeof c === "object" && !Array.isArray(c) ? c : null; }
  function multCfg() { var c = ce1All(); return c && c.mult && typeof c.mult === "object" ? c.mult : null; }
  var MULT = E.MULT.act;
  /* Parcours des élèves (lot C) : settings.calcPaths (window.pedaCalcPaths, enregistré avec les réglages de lecture) ; une activité éteinte n'est ni proposée ni comptée */
  function pathOf(s) {
    var p = E.pathFor(window.pedaCalcPaths, s.student_id, s.class_id, track(s.student_id) !== "cp", track(s.student_id));
    /* tables en parallèle d’un élève de CP (progression indépendante) : tables choisies et passages déjà faits, lus comme chez l’élève */
    if (p && p.cpMult) { p.mcfg = multCfg(); var mm = multMem(s.student_id); p.pp = (mm && mm.pp) || null; }
    return p;
  }
  function track(sid) { return (window.ZooPeda && window.ZooPeda.trackOf && window.ZooPeda.trackOf(sid, "calcul")) || "cp"; }
  /* parcours habituel d’une classe quand rien n’est enregistré : celui du CP ; classe de CE1 seule : les nombres et les tables ; classe CP-CE1 : celui du CP
     plus le bloc des tables (ignoré par les élèves de CP et de GS). Sert à l’éditeur des parcours et au module des échecs (CalcTeacher.classUsual). */
  function classUsual(cid) {
    var k = (ctx().allStudents || []).filter(function (x) { return x.class_id === cid && !x.ghosted_at; }), n = k.filter(function (x) { return track(x.id) === "ce1"; }).length;
    return !n ? E.PATH_ACTS.slice() : n === k.length ? ["nombres", MULT] : E.PATH_ACTS.concat([MULT]);
  }
  /* r (facultatif) = l’élève : en GS, ses étapes « sur les doigts » déjà dépassées ne sont pas rattrapées (comme sur sa tablette, ZooGSData.calcLive) ;
     slot = "doigts" : bloc à part dans un parcours réglé (CalcEngine.gradeBands) */
  function nativeSteps(grade, r) {
    if (grade === "ce1") return E.ce1Steps(ce1All());   /* les nombres jusqu’à 1 000 et, à chaque étape, sa table de multiplication ({act, id, band}) */
    var D = window.ZooGSData;
    if (grade === "gs" && D) {
      var its = D.calcPath(D.calcConfig(window.pedaGsCfg));
      if (r && r.p) its = D.calcLive(D.calcState(r.p.gs), its, null, !!r.path && !r.path.plain);
      return its.map(function (it) { var o = { act: "gs", id: it.step.key, label: D.calcStepLabel(it.step), band: it.step.range - 1 }; if (it.comp === "doigts") o.slot = "doigts"; return o; });
    }
    return [];
  }
  function stepsOf(act, ce1, path) { if (!ce1 && act === MULT) return [];   /* CP : les tables en parallèle ont leur carte à part, elles ne sont ni attendues ni comptées avec le programme du CP */
    return ce1 ? E.gradeSteps("ce1", settings.levels, path, window.pedaXact, nativeSteps("ce1")).filter(function (st) { return st.act === act; }).map(function (st) { return st.id; })
    : E.missionLevels(act, settings.levels && settings.levels[act], path, window.pedaXact); }
  /* étapes du programme de l’élève ; les tables en parallèle d’un élève de CP (side) n’y sont pas : elles ne gonflent ni le total ni l’attendu (voir progKit) */
  function rowSteps(grade, path, r) { return E.gradeSteps(grade, settings.levels, path, window.pedaXact, nativeSteps(grade, r)).filter(function (st) { return !st.side; }); }

  /* ===== Style : accent vert du calcul (la lecture reste violette) ===== */
  function css() {
    var s = el("style"); s.id = "calc-teacher-css";
    s.textContent = "body.calc-mode #guide,body.calc-mode .share-teacher{display:none!important}#teachersAdminTab{position:relative}#calcReqBadge{position:absolute;top:-7px;right:-3px;margin:0;box-shadow:0 0 0 2px #fff}#calcAccess h3{margin:16px 0 8px}" +
      ".calc-switch{display:none!important;margin:2px 0 12px;border:2px solid #0b7f7d;border-radius:999px;overflow:hidden}" +
      ".calc-switch button{flex:1;border:0;border-radius:0;background:#fff;color:#0b7f7d;font-weight:800;padding:9px 6px;font-size:.92rem;cursor:pointer;min-height:40px;box-shadow:none}" +
      ".calc-switch button.on{background:#0b7f7d;color:#fff}" +
      "body.calc-mode .teacher-nav button.active{background:#075f5d}" +
      /* fond vert d’eau : on voit tout de suite qu’on est dans l’espace Calcul (la lecture garde son fond gris-violet) */
      "body.calc-mode{background:#dff3ec}body.calc-mode .teacher-content>.panel{background:#f4fcf9;border-color:#9fdcc8}" +
      "body.calc-mode #calcProgress .pb-scope{border-color:#9fdcc8}body.calc-mode #calcProgress .pb-head{background:#e2f6f2;border-color:#9fdcc8}body.calc-mode #calcProgress .pb-lbl{color:#0b7f7d}body.calc-mode #calcProgress .pb-select{border-color:#7fd3bb}body.calc-mode #calcProgress .pb-count,body.calc-mode #calcProgress .pb-acts .secondary{border-color:#9fdcc8;color:#075f5d}body.calc-mode #calcProgress .pb-detail-btn{background:#0b7f7d;border-color:#0b7f7d;color:#fff}body.calc-mode #calcProgress .pb-filter.active{background:#075f5d;border-color:#075f5d;color:#fff}" +
      "body.calc-mode .calc-card{--accent:#0b7f7d;--soft:#e2f6f2}" +
      "body.calc-mode .calc-card .section-icon{background:#e2f6f2}" +
      "body.calc-mode header .zoo-hero{border-color:#7ff0c6;background:radial-gradient(circle at 83% 18%,rgba(255,196,69,.42),transparent 32%),radial-gradient(circle at 22% 120%,rgba(60,230,170,.42),transparent 45%),linear-gradient(125deg,#053b36 0%,#0a6a5c 57%,#06353a 100%);box-shadow:0 7px 0 #04302b,0 15px 30px rgba(5,60,50,.22)}" +
      "body.calc-mode header .zoo-hero .brand .sub{color:#c6fff0}body.calc-mode header .zoo-llama{background:linear-gradient(145deg,#c6fff0,#7fd9c3)}body.calc-mode header .zoo-owl{background:linear-gradient(145deg,#fff0a8,#ffb96a)}" +
      "body.calc-mode header .zoo-pad{background:#04302b;border-color:#7ff0c6;color:#c6fff0}" +
      "@media (prefers-reduced-motion:no-preference){body.calc-mode header .zoo-owl{animation:zoo-float 4.2s ease-in-out -2s infinite}}" +
      ".calc-card .pg-chip.mastered{background:#e2f6f2;border-color:#7ddfc0;color:#075f5d}" +
      "#calcSettings[data-cv=home] .cv-back,#calcSettings[data-cv=home] .cv-body,#calcSettings:not([data-cv=home]) .cv-home,#calcSettings .cv-menu,#calcSettings[data-cv=contenu] #calcSave{display:none!important}" +
      "#calcSettings.cv-embed:not(.calc-flow-editing) .cv-back,#calcSettings.cv-embed .cv-home{display:none!important}" +
      "#calcSettings:not([data-cv=reussite]) .cv-reussite,#calcSettings:not([data-cv=prog]) .cv-prog,#calcSettings:not([data-cv=contenu]) .cv-contenu,#calcSettings:not([data-cv=parcours]) .cv-parcours{display:none!important}" +
      "body.calc-mode #calcSettings .path-tog{border-color:#0b7f7d;background:#e2f6f2}body.calc-mode #calcSettings .path-block.off .path-tog{border-color:#d9d6e6;background:#fff}body.calc-mode #calcSettings .path-kidsel{border-color:#bfe6de}body.calc-mode #calcSettings .path-kidsel.on{background:#0b7f7d;border-color:#0b7f7d;color:#fff}" +
      "#calcSettings .path-kidsel{width:auto;max-width:100%;display:inline-block;margin:0}#calcSettings[data-cv=parcours] #calcSave,#calcSettings[data-cv=prog] #calcSave{display:none}" +
      ".cvd-list{display:grid;gap:4px;max-height:70vh;overflow:auto;padding:2px}.cvd-list h4{margin:8px 0 2px;font-size:.8rem;color:#706A60;text-transform:uppercase;letter-spacing:.03em}" +
      ".cvd-item{display:flex;align-items:center;gap:6px;width:100%;padding:8px 10px;border-radius:10px;border:1.5px solid #d5ece6;background:#fff;color:#222222;font-weight:650;font-size:.92rem;text-align:left;cursor:pointer}.cvd-item[aria-selected=true]{background:#0b7f7d;border-color:#0b7f7d;color:#fff}.cvd-item span{flex:1;min-width:0}" +
      ".cvd-mid{border:1px solid #d5ece6;border-radius:14px;background:#fff;padding:14px}.cvd-mid h3{margin:0 0 4px;font:700 1.15rem Fredoka,Figtree,sans-serif}.cvd-mid .son-cases{margin:10px 0}.cvd-mid input.cvd-in{width:92px;min-height:38px;margin:0;padding:4px 8px;font-size:1rem}" +
      ".cvd-crit{grid-column:1/-1;margin-top:6px}.cvd-crit .son-step small{font:600 .85rem Figtree,sans-serif;color:#706A60}.cvd-crit .calc-fields{margin-top:0}" +
      ".cvd-q{font:700 1.6rem Fredoka,Figtree,sans-serif;text-align:center;margin:4px 0}.cvd-ch{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}.cvd-ch span{display:grid;place-items:center;min-height:44px;border-radius:12px;background:#fff;border:2px solid #cfd6e4;font:700 1.2rem Fredoka,Figtree,sans-serif}.cvd-ch span.ok{border-color:#2f9e5b;background:#e6f6ec}" +
      "body.calc-mode #calcSettings .son-step{color:#075f5d}body.calc-mode #calcSettings .son-step b{background:#0b7f7d}body.calc-mode #calcSettings .son-case:hover,body.calc-mode #calcSettings .son-case:focus-visible{border-color:#0b7f7d}body.calc-mode #calcSettings .son-case.son-add{color:#0b7f7d}" +
      ".cvp-pal{margin:0 0 10px}.cvp-pal b{display:block;margin:0 0 4px;font-size:.92rem;color:#706A60}.cvp-pal .pk-step{display:flex;align-items:center;gap:8px;margin:0 0 4px}.cvp-list{margin:8px 0 0;padding:0;list-style:none;display:grid;gap:6px}.cvp-list li{display:flex;flex-wrap:wrap;align-items:center;gap:8px}" +
      "#calcSettings .cv-body [hidden]{display:none!important}#calcSettings .cv-body [aria-pressed=true]{outline:2px solid currentColor}" +
      "body.calc-mode #calcSettings .peda-door{border-color:#bfe6de}body.calc-mode #calcSettings .peda-door:hover,body.calc-mode #calcSettings .peda-door:focus-visible{border-color:#0b7f7d;box-shadow:0 0 0 4px #0b7f7d22}" +
      ".cv-palier{margin:14px 0 0;padding:10px 14px;border-radius:14px;background:#f3faf8;border:1px solid #d5ece6}.cv-palier h3{margin:0 0 4px;font:700 1.05rem Fredoka,Figtree,sans-serif}" +
      ".cv-pane .calc-step label{flex-wrap:wrap;gap:6px 10px}.cv-tag{flex:none;min-width:118px;padding:2px 10px;border-radius:999px;font-size:.85rem;font-weight:800;background:#ece6ff;color:#4b2fb3}.cv-act-addition .cv-tag{background:#ffe9d1;color:#9a4b00}.cv-act-soustraction .cv-tag{background:#ffe1ee;color:#a3195b}" +
      ".cv-pane .calc-step.off .cv-name{text-decoration:line-through;color:#8a90a0}.cv-req,.cv-seen{font-weight:600;color:#706A60}.cv-pane h2{margin:4px 0 6px;font:700 1.3rem Fredoka,Figtree,sans-serif}" +
      "body.calc-mode #calcSettings .path-chip{border-color:#bfe6de}body.calc-mode #calcSettings .path-chip[aria-pressed=true]{background:#0b7f7d;border-color:#0b7f7d;color:#fff}body.calc-mode #calcSettings .prog-bulk{background:#e9f7f3}" +
      ".calc-fields{display:grid;gap:14px;margin-top:10px}.calc-fields label{font-weight:700;display:block;margin-bottom:4px}.calc-fields input[type=number]{max-width:140px}" +
      ".calc-toast{position:fixed;bottom:16px;left:50%;transform:translateX(-50%);z-index:60;padding:10px 20px;border-radius:999px;font-weight:800;box-shadow:0 4px 16px rgba(0,0,0,.3);color:#fff;background:#0b7f7d}.calc-toast.err{background:#b42318}.calc-toast.pending{background:#5a6476}.calc-toast.hidden{display:none}" +
      ".calc-order{list-style:none;margin:6px 0 0;padding:0;display:grid;gap:6px}.calc-step{display:flex;align-items:center;gap:8px}.calc-step label{flex:1;display:flex;gap:8px;align-items:center;font-weight:600;margin:0;min-height:40px}.calc-step .n{min-width:2.2em;font-weight:800;color:#0b7f7d}.calc-step input{width:20px;height:20px}.calc-step .mv{min-width:44px;min-height:40px;padding:0 10px;font-weight:800}.calc-step .mv:disabled{opacity:.35}" +
      ".calc-levels{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:6px;margin-top:6px}.calc-levels label{display:flex;gap:8px;align-items:center;font-weight:600;margin:0;min-height:38px}" +
      ".calc-levels input{width:20px;height:20px}.calc-legend{margin-top:14px}.calc-legend dl{display:grid;grid-template-columns:max-content 1fr;gap:4px 12px;margin:8px 0 0}.calc-legend dt{font-weight:800}.calc-legend dd{margin:0}" +
      "@media (max-width:600px){.calc-legend dl{grid-template-columns:1fr}.calc-legend dd{margin-bottom:6px}}";
    s.textContent += ".calc-flow{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:10px}\n.calc-flow .path-box{margin:0;min-width:0}.calc-flow-progression,.calc-flow-detail,.calc-flow-more,.calc-flow-detour{grid-column:1/-1}\n.calc-flow-controls{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:8px}.calc-flow-controls button,.calc-flow select{min-height:44px}\n.calc-flow-preview{background:#e2f6f2}.calc-flow .path-kid{max-width:none}.calc-flow .pk-step.go{background:#086a67}\n.calc-flow-rail{display:grid;gap:8px;position:relative;padding-left:34px}.calc-flow-rail:before{content:\"\";position:absolute;left:15px;top:21px;bottom:21px;width:3px;background:#a5d9cd}\n.calc-flow-card{display:flex;flex-direction:row;align-items:center;position:relative;background:#effaf7;border:1px solid #cce8df;border-radius:14px;padding:4px;min-width:0}\n.calc-flow-card:before{content:\"\";position:absolute;left:-25px;top:calc(50% - 6px);width:10px;height:10px;border:2px solid #0b7f7d;border-radius:50%;background:#fff}\n.calc-flow-card.calc-flow-now{outline:2px solid #0b7f7d;background:#e2f6f2}\n#calcSettings .calc-flow-card .path-tog{white-space:normal;flex:1;min-width:0;text-align:left;background:transparent;border:0;padding:8px;min-height:44px;overflow-wrap:anywhere;cursor:pointer}\n.calc-flow-card .path-mv button{min-width:32px;min-height:44px;padding:2px 6px}.calc-flow-cub{position:absolute;display:grid;place-items:center;left:-40px;top:calc(50% - 18px);width:36px;height:36px;background:#fff2c9;border:1px solid #a87b31;border-radius:50%;pointer-events:none;z-index:1}\n.calc-flow-cub svg{width:31px;height:29px;display:block}.calc-flow-next{margin:8px 0 0 34px;color:#35605a;font-weight:650}.calc-flow .path-kid .muted{font:400 .9rem Figtree,sans-serif}\n.calc-flow-checks{display:flex;flex-wrap:wrap;gap:8px}.calc-flow-checks label{display:flex;align-items:center;min-height:44px}.calc-flow-detour{background:#fffae9;border-style:dashed}\n@media(max-width:720px){.calc-flow{grid-template-columns:minmax(0,1fr)}}\n";
    document.head.appendChild(s);
  }

  /* ===== Construction de la page ===== */
  var nav, bProg, bReg, bEcou, content, wantPath = null, wantView = null, wantItem = null, wantKid = null, wantLock = false, pBack = false, regEl = null, embedClass = null;
  function build() {
    nav = $("nav.teacher-nav"); content = $(".teacher-content"); if (!nav || !content) return false;
    bProg = $('[data-tab="pedagogie"]', nav); bReg = $('[data-tab="reglages"]', nav); bEcou = $('[data-tab="ecouter"]', nav);
    if (!bProg || !bReg) return false;
    /* bascule */
    var sw = el("div", "calc-switch"), bl = el("button", "", "📖"), bc = el("button", "", "➕"); bl.type = bc.type = "button"; bl.appendChild(el("span", "cs-txt", " Lecture")); bc.appendChild(el("span", "cs-txt", " Calcul")); bl.title = "Lecture"; bc.title = "Calcul";
    sw.setAttribute("role", "group"); sw.setAttribute("aria-label", "Matière"); sw.appendChild(bl); sw.appendChild(bc); nav.parentNode.insertBefore(sw, nav);
    bl.addEventListener("click", function () { setMode("lecture"); }); bc.addEventListener("click", function () { setMode("calcul"); });
    window.CalcTeacher.sw = { l: bl, c: bc };
    /* panneaux (affichés par la fonction d'affichage de la page grâce à data-section) */
    var prog = el("section", "panel feature-card calc-card hidden"); prog.setAttribute("data-section", "calc-progression"); prog.id = "calcProgress";
    var reg = el("section", "panel feature-card calc-card hidden"); reg.setAttribute("data-section", "calc-reglages"); reg.id = "calcSettings";
    content.appendChild(prog); content.appendChild(reg); regEl = reg;
    [bProg, bReg].forEach(function (b) { b.addEventListener("click", function () {
      if (mode !== "calcul") return;
      /* une seule page Pédagogie (10/12/2026, demandé par Gabriel) : sans demande précise (tuile « Maths »), le menu ramène à l'accueil commun */
      if (b === bReg && !wantView && !wantPath) { backHome(); return; }
      render(b.dataset.tab);
    }); });
    mathDoors();
    var adminPanel = $("#adminPanel");
    if (role === "admin" && adminPanel) {
      var access = el("details", "admin-fold"), holder = el("div");
      holder.id = "calcAccess";
      access.appendChild(el("summary", "", "Accès au laboratoire Calcul"));
      access.appendChild(holder); adminPanel.appendChild(access);
      access.addEventListener("toggle", function () {
        if (access.open && !holder.firstChild) renderAccess();
      });
    }
    return true;
  }
  function head(icon, title, sub) {
    var h = el("div", "section-head"), i = el("div", "section-icon", icon), d = el("div"); d.appendChild(el("h2", "", title)); if (sub) d.appendChild(el("p", "muted", sub)); h.appendChild(i); h.appendChild(d); return h;
  }

  /* Une seule page Pédagogie (10/12/2026) : le bloc « ➕ Maths » de l'accueil (#pedaMath d'enseignants.html) ouvre les vues du Calcul ; « ← Pédagogie » y ramène */
  function mathDoors() {
    var box = $("#pedaMath"); if (!box) return;
    var doors = $(".peda-doors", box), more = $(".peda-more", box); if (!doors || !more) return;
    clear(doors); clear(more);
    function open(view) { wantView = view; if (mode !== "calcul") setMode("calcul", false, true); bReg.click(); }
    [["contenu", "📚", "Modifier le contenu des exercices", "Les nombres à reconnaître et les calculs de chaque étape, à modifier case par case."],
     ["prog", "🔢", "Ordonner la progression", "Les étapes proposées en CP, en GS et en CE1."]].forEach(function (d) {
      var b = el("button", "peda-door"), i = el("span", "pd-ico", d[1]); b.type = "button"; i.setAttribute("aria-hidden", "true");
      b.appendChild(i); b.appendChild(el("strong", "", d[2])); b.appendChild(el("small", "", d[3])); b.addEventListener("click", function () { open(d[0]); }); doors.appendChild(b);
    });
    var c = el("button", "secondary", "🎯 Critères de réussite"); c.type = "button"; c.addEventListener("click", function () { open("crit"); }); more.appendChild(c);
    box.hidden = false;
    if (window.ZooModules) window.ZooModules.draw();
  }
  function backHome() {
    wantView = null; if (mode === "calcul") setMode("lecture", false, true);
    bReg.click(); var h = document.getElementById("pedaHomeBtn"); if (h) h.click();
  }

  /* ===== Bascule Lecture / Calcul ===== */
  function setMode(m, quiet, still) {
    if (m === mode && !quiet) return;
    var active = $("nav.teacher-nav button.active"), cur = active ? active.dataset.tab : null, banner = $("header .zoo-hero");
    mode = m; try { localStorage.setItem("zoo_matiere", m); } catch (e) {}
    window.CalcTeacher.sw.l.classList.toggle("on", m === "lecture"); window.CalcTeacher.sw.c.classList.toggle("on", m === "calcul");
    document.body.classList.toggle("calc-mode", m === "calcul");
    swapTexts(m === "calcul");
    if (m === "calcul") {
      /* Lecture + Calcul réunis (lot 7 du 07/12/2026) : « Ma classe » reste l'écran commun (pedagogie.js) ; la bascule ne change que « Pédagogie » */
      bReg.dataset.tab = "calc-reglages"; if (bEcou) bEcou.classList.add("hidden");
      skin(true, banner);
      if (still) return;
      if (cur === "pedagogie" || cur === "ecouter") bProg.click(); else if (cur === "reglages") bReg.click();
    } else {
      bProg.dataset.tab = "pedagogie"; bReg.dataset.tab = "reglages"; if (bEcou) bEcou.classList.remove("hidden");
      skin(false, banner);
      if (still) return;
      if (cur === "calc-progression") bProg.click(); else if (cur === "calc-reglages") bReg.click();
    }
  }
  /* Textes propres à la matière : le guide de démarrage et le partage parlent de Zoo de Lecture (le calcul est un labo privé : on ne le partage pas) ; le pied de page ne parle pas de lectures au micro */
  function swapTexts(on) {
    var fn = $(".teacher-footnote");
    if (fn) { if (fn.getAttribute("data-lec") === null) fn.setAttribute("data-lec", fn.textContent); fn.textContent = on ? "☁️ Les progrès de vos élèves en calcul sont sauvegardés en ligne automatiquement : vous les retrouvez dans l’onglet « Progression »." : fn.getAttribute("data-lec"); }
    if (origTitle === null) origTitle = document.title;
    document.title = origTitle; /* un seul nom pour les deux matières (10/12/2026) */
  }
  /* Bandeau du haut : « Zoo de Calcul » avec les animaux de la 1re, de la 2e moitié et de la dernière étape */
  function skin(on, banner) {
    return; /* bandeau commun « Zoo des Savoirs » (10/12/2026, demandé par Gabriel) : plus de changement de nom selon la matière */
    if (!banner) return;
    var k = $(".zoo-kicker", banner), h = $(".brand h1 span", banner), t = $(".zoo-hero-tag", banner), m = [$(".zoo-bee", banner), $(".zoo-llama", banner), $(".zoo-owl", banner)];
    if (!orig.k) orig = { k: k && k.textContent, h: h && h.textContent, t: t && t.textContent, m: m.map(function (x) { return x && x.textContent; }) };
    var l = E.LEVELS.nombres, pick = [l[0], l[Math.floor((l.length - 1) / 2)], l[l.length - 1]];
    if (k) k.textContent = on ? "✦ LE GRAND JEU DU CALCUL ✦" : orig.k; if (h) h.textContent = on ? "Calcul" : orig.h; if (t) t.textContent = on ? "➕ Compte · 🏆 Progresse · 🎮 Joue !" : orig.t;
    m.forEach(function (x, i) { if (x) x.textContent = on ? pick[i].animal.e : orig.m[i]; });
  }

  function render(tab) {
    unmountPath(tab);
    if (tab === "calc-progression") renderProgress(); else if (tab === "calc-reglages") renderSettings();
  }

  /* ===== Progression (même structure que la lecture : classes, élèves, pastilles, Détails) ===== */
  function dayText(ts) {
    if (!ts) return "aucune activité"; var d = Math.floor((Date.now() - ts) / 864e5);
    return d <= 0 ? "aujourd’hui" : d === 1 ? "hier" : d < 31 ? "il y a " + d + " jours" : new Date(ts).toLocaleDateString("fr-FR");
  }
  /* le serveur écrit l’heure « 2026-11-18T10:00:00+00 » : sans « :00 » à la fin, les navigateurs ne savent pas la lire (élèves vus « jamais venus ») */
  function tsOf(v) { var t = Date.parse(v); if (!t && typeof v === "string") t = Date.parse(v.replace(/([+-]\d\d)$/, "$1:00")); return t || 0; }
  function lastTs(p) { var h = Array.isArray(p.hist) && p.hist.length ? p.hist[p.hist.length - 1] : null; return h ? tsOf(h.t) : 0; }
  /* Départ de l’élève en maths (modes Simple et Expert) : même règle que le Zoo de Calcul (plStart de labo-calcul.html) : le départ posé par
     l’enseignant (« −1 / +1 » du mode Simple, settings.simple.start) s’il est plus récent que le test de positionnement, sinon celui du test
     (progress.place, donné par Ma classe avec multFeed). Les étapes d’avant sont sautées, jamais validées. undefined = pas de départ. */
  function startOf(sid) {
    var t = (window.pedaSimple && window.pedaSimple.start && window.pedaSimple.start[sid]) || {}, pl = (view.place && view.place[sid]) || {}, out = null;
    ["nombres", "calcul"].forEach(function (g) {
      var r = pl[g] && pl[g].res && typeof pl[g].res.id === "string" ? pl[g].res : null, m = t[g];
      if (m && typeof m.id === "string" && (!r || (Number(m.ts) || 0) >= (Number(r.ts) || 0))) {
        out = out || {}; out[g] = m.id;
        if (m.again && typeof m.again === "object") Object.keys(m.again).slice(0, 6).forEach(function (k) { out.again = out.again || {}; out.again[k] = Number(m.again[k]) || 0; });
      } else if (r) { out = out || {}; out[g] = r.id; }
    });
    return out || undefined;
  }
  function nextStep(r) {
    var route = E.gradeMission(r.grade, settings.levels, r.lv, r.path, window.pedaXact, nativeSteps(r.grade, r), r.p.gs, undefined, startOf(r.s.student_id)), best = route.next;
    if (!best) return route.blocked ? "Reconnaissance des nombres à compléter" : "toutes faites 🎉";
    if (best.side && best.suite) return "à poursuivre : " + ALL[MULT].icon + " " + E.levelInfo(MULT, best.id).label;
    return best.act === "gs" ? "🔢 " + best.label : ALL[best.act].icon + " " + E.levelInfo(best.act, best.id).label;
  }

  /* ===== Ma classe (calcul) : même écran que la lecture — choix de la classe, À faire aujourd’hui, Mes élèves (Tous / En difficulté / En avance / Pas venus), La classe en chiffres ===== */
  var LATE = 3, AHEAD = 3, IDLE_DAYS = 7, DAY = 864e5, view = { classId: null, filter: "all", open: {}, folded: {}, rows: [], focus: null, board: null };
  function median(a) { if (!a.length) return 0; var s = a.slice().sort(function (x, y) { return x - y; }), m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }
  /* fiche élève de Ma classe (10/12/2026) : les étapes du parcours de calcul de l'élève, dans l'ordre de sa mission */
  /* Rang de la première réussite d’une étape (14/12/2026, demande Studioy #544) : nombre de séries TERMINÉES jusqu’à la première série réussie, celle-ci comprise.
     Une série quittée n’est jamais envoyée au serveur ; les réponses dans la série et les séries rejouées après la réussite ne comptent pas.
     Le serveur ne garde par étape que des totaux (r = séries terminées, ok = séries réussies) et un journal commun des 30 dernières séries (hist, la plus ancienne d’abord) :
     on ne rend un rang que s’il est prouvé, sinon { unk: true } (« Historique incomplet »).
       - toutes les séries de l’étape sont réussies (ok = r) → 1er coup ;
       - toutes ses réussites sont encore dans le journal → les séries sorties du journal sont des échecs : rang = séries sorties + place de la première réussite ;
       - les séries sorties du journal sont toutes des réussites → 1er coup ;
       - autrement (une réussite est sortie du journal, avec des échecs autour) : inconnu.
     Renvoie null si l’étape n’est pas réussie. */
  function firstWin(key, e, hist) {
    var r = Math.floor(Number(e && e.r) || 0), ok = Math.floor(Number(e && e.ok) || 0);
    if (ok < 1) return null;
    if (r < 1 || ok > r) return { unk: true };
    if (ok === r) return { n: 1 };
    var H = (Array.isArray(hist) ? hist : []).filter(function (h) { return h && h.k === key; }), m = H.length, sh = 0, first = -1;
    H.forEach(function (h, i) { if (h.ok === true) { sh++; if (first < 0) first = i; } });
    if (m > r || sh > ok || m - sh > r - ok) return { unk: true };
    if (sh === ok) return { n: r - m + first + 1 };
    if (r - m === ok - sh) return { n: 1 };
    return { unk: true };
  }
  /* Parcours GS : une étape est validée après plusieurs réussites de suite (réglage GS, 2 par défaut ; une série faite avec l’aide ne compte pas dans la suite).
     Rang = séries terminées jusqu’à celle qui a validé l’étape (date val). Prouvé seulement si cette série est encore dans le journal GS (gsh, 60 dernières séries). */
  function gsWin(key, e, gsh) {
    if (!e || !e.val) return null;
    var r = Math.floor(Number(e.r) || 0), H = (Array.isArray(gsh) ? gsh : []).filter(function (h) { return h && h.k === key; }), at = -1;
    H.forEach(function (h, i) { if (h.t === e.val) at = i; });
    if (at < 0 || r < H.length) return { unk: true };
    var n = r - (H.length - 1 - at);
    return n >= 1 ? { n: n, gs: true } : { unk: true };
  }
  function bandsOf(r) { return r.grade === "cp" ? [] : E.gradeBands(r.grade, settings.levels, r.path, window.pedaXact, nativeSteps(r.grade, r)); }
  /* « Modifier » d’un palier en GS et en CE1 (fiche élève) : même outil que le CP ; paliers = ceux du découpage réel de la mission */
  function bandKit(r, sid) {
    var P = window.pedaCalcPaths || {}, g = r.grade, plain = E.pathFor({ classes: P.classes, students: P.students }, sid, r.s.class_id, true, g) || (g === "ce1" ? ["nombres", MULT] : ["nombres"]),
      bands = bandsOf(r), pals = bands.map(function (b) { return b.key; }), D = window.ZooGSData, nat = nativeSteps(g);
    function base(pal) { var i = pals.indexOf(pal); return plain.filter(function (a) { return a !== "echecs" || i === 0; }); }
    function label(pal) {
      if (g === "ce1") {   /* un palier du CE1 = une étape de nombres et sa table de multiplication (ou la table seule : clé "x7") */
        var li = nat.some(function (s) { return s.act === "nombres" && s.id === pal; }) && E.levelInfo("nombres", pal), bd = bands[pals.indexOf(pal)], tb = null;
        if (bd) bd.steps.forEach(function (s) { if (s.act === MULT && tb == null) tb = E.levelInfo(MULT, s.id).table; });
        if (tb == null && /^x\d{1,2}$/.test(pal)) tb = Number(pal.slice(1));
        return ((li ? li.label : "") + (li && tb != null ? " · " : "") + (tb != null ? "table de " + tb : "")) || "Palier " + (pals.indexOf(pal) + 1);
      }
      var n = Number(pal.slice(1)), lo = null, hi = null;
      if (D) D.calcPath(D.calcConfig(window.pedaGsCfg)).forEach(function (it) { if (it.step.range === n && !it.step.eq && it.comp !== "doigts") { lo = lo == null ? it.step.lo : Math.min(lo, it.step.lo); hi = hi == null ? it.step.hi : Math.max(hi, it.step.hi); } });
      return hi != null ? "nombres de " + lo + " à " + hi : "n° " + n;
    }
    return { grade: g, names: ALL, pals: pals, base: base,
      own: function (pal) { var m = P.byStep && P.byStep.students && P.byStep.students[sid], l = m && m[g + ":" + pal]; return Array.isArray(l) ? E.stepLoopClean(l, base(pal)) : null; },
      clean: function (pal, list) { return E.stepLoopClean(list, base(pal)); }, label: label,
      acts: E.PATH_ACTS.concat(E.PATH_EXTRA).filter(function (a) { return a !== "echecs"; }).concat(g === "ce1" ? [MULT] : []) };
  }
  function calcSteps(r) {
    var bandKey = {};
    bandsOf(r).forEach(function (b) { b.steps.forEach(function (st) { bandKey[st.act + ":" + st.id] = b.key; }); });
    return rowSteps(r.grade, r.path, r).map(function (st) {
      var gs = st.act === "gs", e = (gs ? (r.p.gs || {})[st.id] : r.lv[st.act + ":" + st.id]) || {},
        li = gs ? null : E.levelInfo(st.act, st.id);
      return { key: st.act + ":" + st.id, act: st.act, pal: r.grade !== "cp" ? bandKey[st.act + ":" + st.id] || null : E.palierOf(st.act, st.id) >= 0 ? E.paliers()[E.palierOf(st.act, st.id)].id : null,
        icon: gs ? "🔢" : ALL[st.act].icon, label: gs ? st.label : li.label, ok: gs ? !!e.val : E.stepDone(r.lv, st.act, st.id), q: e.q || 0, c: e.c || 0, h: (e.h || 0) + (e.rp || 0),
        /* « Je révise » d’une table : rev = faite sans série réussie (une série jouée suffit), wait = pas encore proposée (3 jours après la table) */
        rev: st.act === MULT && !(e.ok >= 1) && E.multStepState(r.lv, st.id) === "played", wait: st.act === MULT && E.multStepState(r.lv, st.id) === "wait",
        tr: gs ? gsWin(st.id, e, r.p.gsh) : firstWin(st.act + ":" + st.id, e, r.hist) };
    });
  }
  function totalSteps(ce1, path, grade) { return rowSteps(grade || (ce1 ? "ce1" : "cp"), path).length; }
  /* Un élève : étapes réussies (dans les étapes proposées), étape où il bloque (3 séries ou plus sans réussite), séries des 7 derniers jours, dernière venue */
  function analyse(s) {
    /* les tables de multiplication sont rangées par le serveur avec l’addition (« addition:x2a ») : lv et hist portent les clés de l’activité (« mult:x2a ») ; p reste tel que reçu (simulateur) */
    var p = s.progress || {}, lv = E.clientLevels(p.levels), hist = (Array.isArray(p.hist) ? p.hist : []).map(function (h) { return h && typeof h === "object" && typeof h.k === "string" ? Object.assign({}, h, { k: E.clientKey(h.k) }) : h; });
    var done = 0, won = 0, stuck = null, week = { nombres: 0, addition: 0, soustraction: 0, mult: 0 }, now = Date.now(), grade = track(s.student_id), ce1 = grade === "ce1", path = pathOf(s);
    rowSteps(grade, path, { p: p, path: path }).forEach(function (st) {
      var a = st.act, id = st.id, e = (a === "gs" ? (p.gs || {})[id] : lv[a + ":" + id]) || {};
      if (a === "gs" ? !!e.val : E.stepDone(lv, a, id)) done++;
      else if (a !== "gs" && (e.r || 0) >= 3 && !stuck) stuck = { act: a, id: id, r: e.r };
    });
    hist.forEach(function (h) { var t = tsOf(h && h.t), a = String(h && h.k || "").split(":")[0]; if (t && now - t < 7 * DAY && week[a] != null) { week[a]++; if (h.ok === true) won++; } });
    var ts = lastTs(p), idle = ts ? Math.floor((now - ts) / DAY) : null, gsWeek = 0;
    (Array.isArray(p.hist) ? p.hist : []).forEach(function (h) { var t = tsOf(h && h.t); if (t && now - t < 7 * DAY && String(h.k || "").indexOf("gs:") === 0) { gsWeek++; if (h.ok === true) won++; } });
    var secs = 0, dys = p.days && typeof p.days === "object" ? p.days : {};   /* temps actif des 7 derniers jours (lab_student_time) */
    for (var di = 0; di < 7; di++) { var dd = new Date(now - di * DAY), dk = dd.getFullYear() + "-" + ("0" + (dd.getMonth() + 1)).slice(-2) + "-" + ("0" + dd.getDate()).slice(-2); secs += Number(dys[dk]) || 0; }
    var r = { s: s, p: p, secs: secs, lv: lv, hist: hist, done: done, won: won, stuck: stuck, week: week, series: week.nombres + week.addition + week.soustraction + week.mult, idle: idle, ts: ts,
             nums: Object.keys(p.nums || {}).length, calcs: Object.keys(p.calcs || {}).length, gsWeek: gsWeek, ce1: ce1, path: path, grade: grade };
    /* parcours GS (settings.tracks[élève].calcul = "gs") : avancement sur les paliers GS, jamais comparé aux élèves de CP */
    if (grade === "gs" && !path && window.ZooGSData) {
      var D = window.ZooGSData, gst = D.calcState(p.gs), gsh = Array.isArray(p.gsh) ? p.gsh : [], gfrom = (startOf(s.student_id) || {}).nombres;
      var its = D.calcLive(gst, D.calcPath(D.calcConfig(window.pedaGsCfg)), gfrom);   /* sans les étapes « sur les doigts » déjà dépassées (pas de rattrapage, comme sur la tablette) */
      r.gs = { items: its, st: gst, gsh: gsh, sm: D.calcSummary(gst, its, gsh, gfrom) };   /* départ : test de positionnement ou « −1 / +1 » (étapes d’avant sautées) */
      r.done = r.gs.sm.done; r.stuck = null; r.series = gsWeek;
    }
    return r;
  }
  function classify(rows) {
    var med = median(rows.filter(function (r) { return r.grade === "cp"; }).map(function (r) { return r.done; }));   /* élève du milieu : parmi les élèves de CP */
    rows.forEach(function (r) {
      r.inactive = r.idle === null || r.idle >= IDLE_DAYS;
      if (r.gs) { r.late = false; r.ahead = false; r.color = r.inactive ? "idle" : r.gs.sm.status === "difficulte" ? "red" : r.gs.sm.status === "maitrise" ? "green" : "yellow"; return; }
      if (r.grade !== "cp") { r.late = false; r.ahead = false; r.color = r.inactive ? "idle" : r.stuck ? "red" : r.done >= totalSteps(r.ce1, r.path, r.grade) ? "green" : "yellow"; return; }   /* CE1 : jamais comparé aux élèves de CP */
      r.late = med - r.done >= LATE; r.ahead = r.done - med >= AHEAD;
      r.color = r.inactive ? "idle" : (r.late || r.stuck ? "red" : (r.ahead ? "green" : "yellow"));
    });
    return med;
  }
  function section(title, sub) { var x = el("section", "pb-sec"), h = el("h3", "pb-h", title); if (sub) h.appendChild(el("small", "", " · " + sub)); x.appendChild(h); return x; }
  /* Retour sur la page : « Ma classe » du calcul visible et chargée il y a plus d'une minute → on recharge (sinon : bouton « Actualiser ») */
  document.addEventListener("visibilitychange", function () {
    var box = $("#calcProgress");
    if (document.visibilityState !== "visible" || !box || !box.offsetParent || !view.loadedAt || Date.now() - view.loadedAt < 60000) return;
    renderProgress();
  });
  function renderProgress() {
    var box = $("#calcProgress"); clear(box);
    box.appendChild(head("🏫", "Ma classe · calcul"));
    var msg = el("p", "msg", "Chargement…"); msg.id = "calcMsg"; msg.setAttribute("role", "status"); box.appendChild(msg);
    var board = el("div", "calc-board pb-scope"); box.appendChild(board);
    Promise.all([rpc("lab_teacher_settings_get").catch(function () { return {}; }), rpc("lab_teacher_results"), rpc("lab_teacher_assignments").catch(function () { return null; })]).then(function (r) {
      settings = r[0] || {}; view.assignments = asgIn(r[2]); msg.textContent = view.notice || ""; if (msg.isConnected) view.notice = null;   /* un chargement remplacé entre-temps ne « mange » pas le message */ view.all = r[1] || []; view.loadedAt = new Date(); paintBoard(board);
    }).catch(function () { msg.className = "msg err"; msg.textContent = "Impossible de charger les résultats de calcul. Réessayez dans un instant."; });
  }
  function paintBoard(board) {
    board = board || view.board || el("div"); view.board = board;
    /* fiche du Calcul affichée dans Ma classe commune : elle se redessine après une action (exercice donné, parcours…) */
    if (view.embedRedraw) { var redo = view.embedRedraw; view.embedRedraw = null; setTimeout(redo, 0); }
    clear(board);
    var all = view.all || [];
    if (!all.length) { board.appendChild(el("p", "muted", "Aucun élève pour l’instant : créez votre classe dans « Mes classes »." )); return; }
    var classes = [], seen = {}; all.forEach(function (x) { if (!seen[x.class_id]) { seen[x.class_id] = 1; classes.push({ id: x.class_id, name: x.class_name }); } });
    if (!seen[view.classId]) view.classId = classes[0].id;
    var studs = all.filter(function (x) { return x.class_id === view.classId; }), cls = classes.filter(function (c) { return c.id === view.classId; })[0];
    /* en-tête : classe (sélecteur s’il y en a plusieurs) + nombre d’élèves */
    var hd = el("div", "pb-head"), left = el("div", "pb-class");
    if (classes.length > 1) {
      var sel = el("select", "pb-select"); sel.setAttribute("aria-label", "Classe");
      classes.forEach(function (c) { var o = el("option", "", c.name); o.value = c.id; sel.appendChild(o); });
      sel.value = cls.id; sel.addEventListener("change", function () { view.classId = sel.value; view.open = {}; view.filter = "all"; paintBoard(board); });
      left.appendChild(el("span", "pb-lbl", "Classe")); left.appendChild(sel);
    } else { left.appendChild(el("span", "pb-lbl", "Classe")); left.appendChild(el("strong", "pb-cname", "📚 " + cls.name)); }
    var acts = el("div", "pb-acts"), rl = el("button", "secondary pb-refresh", "↻"); rl.type = "button"; rl.title = "Actualiser les résultats"; rl.setAttribute("aria-label", rl.title); rl.addEventListener("click", renderProgress); var tools = el("div", "pb-class-tools"); tools.appendChild(rl); left.appendChild(tools);
    /* ⋯ Classe (ancien onglet « Mes classes ») : même menu que Ma classe de la Lecture */
    var fullCls = (ctx().allClasses || []).filter(function (x) { return x.id === cls.id; })[0];
    var menu = fullCls && ctx().classMenu ? ctx().classMenu(fullCls) : null;
    if (menu) tools.appendChild(menu);
    /* QR codes et Araignées rangés dans « ⋯ » (plein écran du 07/12/2026) */
    var addAct = function (kind, b) { if (menu && menu.setAction) menu.setAction(kind, "math", b); else acts.appendChild(b); };
    var pc = ctx().allClasses && ctx().printLoginCards ? ctx().allClasses.filter(function (x) { return x.id === cls.id; })[0] : null;
    if (pc) { var cm = el("button", "secondary", "🖨️ QR codes"); cm.type = "button"; cm.title = "Fiches de connexion au Zoo de Calcul (adresse zoodelecture.fr/calcul et QR code), à donner aux familles"; cm.addEventListener("click", function () { ctx().printLoginCards(pc, "calcMsg", cm, true); }); addAct("qr", cm); }
    if (ficheOK()) { var fa = el("button", "secondary"); fa.appendChild(window.ZooPeda.webIcon()); fa.appendChild(document.createTextNode(" Araignées de suivi")); fa.type = "button"; fa.title = "Une fiche par élève, avec sa toile des 6 compétences"; fa.addEventListener("click", function () { makeFiches(view.rows.slice().sort(function (a, b) { return String(a.s.nickname).localeCompare(b.s.nickname); }), cls.name, fa, "fiches-calcul-" + (ctx().pdfSlug(cls.name) || "classe")); }); addAct("spider", fa); }
    hd.appendChild(left);
    if (view.loadedAt) {
      var tm = el("span", "pb-updated", "À jour à " + view.loadedAt.getHours() + " h " + ("0" + view.loadedAt.getMinutes()).slice(-2));
      tm.setAttribute("aria-label", "Heure de la dernière actualisation"); hd.appendChild(tm);
    }
    hd.appendChild(acts); board.appendChild(hd);
    var rows = studs.map(analyse); classify(rows); view.rows = rows;
    rows.forEach(function (r) { r.liveAt = (view.seen || {})[r.s.student_id] || 0; });
    liveRefresh();
    var fr = view.focus && rows.filter(function (x) { return x.s.student_id === view.focus; })[0];
    if (fr) { board.appendChild(calcFiche(fr, rows)); return; }
    view.focus = null;
    var criteria = {}, alerts = todoCalc(rows, criteria);
    board.appendChild(listCalc(rows, criteria)); board.appendChild(alerts); board.appendChild(figuresCalc(rows));
    board.querySelector(".pb-students").appendChild(legend());
  }
  /* « 📱 sur le Zoo » (03/12/2026) : même signal que la Lecture (ZooPeda.seenRead), relu toutes les minutes si la page est affichée */
  function liveRefresh() {
    var rows = view.rows, P = window.ZooPeda;
    if (!rows || !rows.length || !P || !P.seenRead) return;
    P.seenRead(rows.map(function (r) { return r.s.student_id; })).then(function (m) {
      if (rows !== view.rows) return;
      view.seen = m; var changed = false;
      rows.forEach(function (r) { r.liveAt = m[r.s.student_id] || 0; if (P.isLive(r.liveAt) !== !!r.liveShown) changed = true; });
      if (changed && view.paint && !view.focus) view.paint();
    });
  }
  setInterval(function () { var b = document.getElementById("calcProgress"); if (!document.hidden && b && b.offsetParent) liveRefresh(); }, 60000);
  function nameBtns(list) {
    var w = el("span", "pb-names");
    list.forEach(function (r) { var b = el("button", "pb-name", r.s.nickname); b.type = "button"; b.title = "Voir les résultats de " + r.s.nickname; b.addEventListener("click", function () { openDetail(r.s.student_id); }); w.appendChild(b); });
    return w;
  }
  function openDetail(id) {
    view.focus = id; paintBoard();
    if (window.ZooPeda && view.board) window.ZooPeda.scrollToStudent(view.board);
    return;
    view.open[id] = true; var r = view.rows.filter(function (x) { return x.s.student_id === id; })[0];
    if (r && !keepRow(r, view.filter)) view.filter = "all";
    if (view.paint) view.paint();
    var students = document.querySelector("#calcProgress .pb-students");
    if (students) students.open = true;
    var line = document.querySelector('#calcProgress .pb-row[data-sid="' + id + '"]'); if (window.ZooPeda) window.ZooPeda.scrollToStudent(line);
  }
  /* 1. À faire aujourd’hui : élèves bloqués (par étape), élèves en retard, élèves absents */
  function plurAlert(n, group) { return n + " " + pl(n, group[1], group[2]); }
  function todoCalc(rows, criteria) {
    var sec = section("📌 À faire aujourd’hui"), grid = el("div", "pb-alerts"), n = 0, groups = {};
    function card(cls, title, list, tip) { var c = el("div", "pb-alert " + cls); c.appendChild(el("strong", "", title)); c.appendChild(nameBtns(list)); if (tip) c.appendChild(el("small", "pb-tip", tip)); if (!groups[cls]) groups[cls] = []; groups[cls].push(c); n++; window.ZooPeda.recordCriterion(criteria, cls, list); }
    var by = {}; rows.filter(function (r) { return r.stuck && !r.inactive; }).forEach(function (r) { var k = r.stuck.act + ":" + r.stuck.id; (by[k] = by[k] || []).push(r); });
    Object.keys(by).sort(function (a, b) { return by[b].length - by[a].length; }).slice(0, 4).forEach(function (k) {
      var a = k.split(":"), lvi = E.levelInfo(a[0], a[1]);
      card("a-block", "🧱 Bloqués : " + ALL[a[0]].icon + " " + (lvi ? lvi.label : a[1]), by[k], "3 séries ou plus sans réussite. Montrez « 🧩 Je m’aide », ou proposez de rejouer l’étape d’avant.");
    });
    var late = rows.filter(function (r) { return r.late && !r.stuck && !r.inactive; });
    if (late.length) card("a-block", "🐢 " + late.length + " " + pl(late.length, "élève a", "élèves ont") + " " + LATE + " étapes de retard ou plus", late, "Par rapport à l’élève du milieu de la classe.");
    var gsAid = rows.filter(function (r) { return r.gs && !r.inactive && r.gs.sm.status === "difficulte"; });
    if (gsAid.length) card("a-block", "🤝 Parcours de GS : aide activée", gsAid, "Deux séries ratées d’affilée : le Zoo propose moins de choix et un exemple. Un petit moment avec l’élève peut aider.");
    var idle = rows.filter(function (r) { return r.inactive; });
    if (idle.length) card("a-idle", "💤 " + idle.length + " " + pl(idle.length, "élève n’est pas venu", "élèves ne sont pas venus") + " depuis " + IDLE_DAYS + " jours ou plus", idle);
    var assigned = rows.filter(function (r) { var a = (view.assignments || {})[r.s.student_id]; return a && !a.done; });
    if (assigned.length) card("a-asg", assigned.length + " " + pl(assigned.length,"exercice donné","exercices donnés"), assigned);
    [["a-asg","exercice donné à suivre","exercices donnés à suivre"],["a-block","élève bloqué ou en retard","élèves bloqués ou en retard"],["a-idle","élève en sommeil","élèves en sommeil"]].forEach(function (group) {
      if (!groups[group[0]]) return;
      var fold = window.ZooPeda.compactDetails(plurAlert(criteria[group[0]].size, group), "pb-alert-group", view.classId + ":" + group[0], view.folded);
      groups[group[0]].forEach(function (c) { fold.appendChild(c); }); grid.appendChild(fold);
    });
    if (!n) grid.appendChild(el("p", "pb-calm", "✅ Rien d’urgent aujourd’hui."));
    sec.appendChild(grid); return sec;
  }
  /* 2. Mes élèves : filtres, une ligne par élève, « Détails » sous la ligne */
  var FILTERS = [["all", "Tous les élèves"], ["late", "En difficulté"], ["ahead", "En avance"], ["idle", "Pas venus"], ["a-asg", "Exercices donnés"], ["a-block", "Bloqués ou en retard"]];
  function keepRow(r, f) { return f === "all" || (f === "late" && r.color === "red") || (f === "ahead" && r.ahead && !r.inactive) || (f === "idle" && r.inactive); }
  function listCalc(rows, criteria) {
    var sec = section("🧒 Les élèves · " + rows.length), list = el("div", "pb-kids");
    sec.classList.add("pb-students");
    function matches(r, f) { return keepRow(r, f) || (criteria[f] && criteria[f].has(r)); }
    window.ZooPeda.studentFilter(sec, rows, FILTERS, view.filter, matches, function (value) { view.filter = value; paint(); });
    function paint() {
      clear(list);
      var shown = rows.filter(function (r) { return matches(r, view.filter); });
      shown.sort(function (a, b) { return String(a.s.nickname).localeCompare(b.s.nickname); });
      if (!shown.length) list.appendChild(el("p", "muted", "Aucun élève dans ce filtre."));
      shown.forEach(function (r) {
        var b = el("button", "pb-kid c-" + r.color); b.type = "button"; b.title = "Voir la fiche de " + r.s.nickname;
        b.appendChild(el("span", "pb-dot", { red: "🔴", yellow: "🟡", green: "🟢", idle: "⚪" }[r.color])); b.appendChild(el("span", "pb-kname", r.s.nickname));
        if (r.grade === "gs") { var tg = el("span", "pb-gs", "GS"); tg.title = "Parcours de calcul : GS"; b.appendChild(tg); }
        if (r.ce1) { var tc = el("span", "pb-gs pb-ce1", "CE1"); tc.title = "Parcours de calcul : CE1"; b.appendChild(tc); }
        r.liveShown = window.ZooPeda.isLive && window.ZooPeda.isLive(r.liveAt);
        if (r.liveShown) { b.classList.add("is-live"); b.appendChild(window.ZooPeda.liveChip(r, true)); }
        b.addEventListener("click", function () { openDetail(r.s.student_id); });
        list.appendChild(b);
      });
    }
    view.paint = paint;
    sec.appendChild(el("p", "muted pb-legend", "🔴 en difficulté (bloqué sur une étape, ou " + LATE + " étapes de retard sur l’élève du milieu de la classe) · 🟡 avance normalement · 🟢 en avance de " + AHEAD + " étapes ou plus · ⚪ pas venu depuis " + IDLE_DAYS + " jours"));
    sec.appendChild(list); paint();
    /* changement de parcours de plusieurs élèves (même volet que la Lecture) */
    if (window.ZooPeda && window.ZooPeda.trackBulk) {
      var C = ctx(), bulk = window.ZooPeda.trackBulk(rows.map(function (r) { var st = (C.allStudents || []).find(function (x) { return x.id === r.s.student_id; }) || {}; return { s: { id: r.s.student_id, teacher_id: st.teacher_id, nickname: r.s.nickname } }; }),
        function () { paintBoard(); }, "calc:" + view.classId);
      if (bulk) sec.appendChild(bulk);
    }
    return sec;
  }
  function whenTxt(r) { return r.idle === null ? "jamais venu" : r.idle <= 0 ? "aujourd’hui" : r.idle === 1 ? "hier" : "il y a " + r.idle + " jours"; }
  /* ===== Tables de multiplication (16/12/2026) : exercice donné, images du puzzle réservées, mémoire des faits =====
     - settings.multGiven[élève] = {id, ts} : une étape de table donnée à un élève (CP ou CE1), en tête de sa mission jusqu’à une série réussie.
       Ce sont les réglages de l’enseignant de l’élève (window.pedaMultGiven, enregistrés avec ceux de la lecture) : rien de nouveau côté serveur.
       Un seul exercice de maths par élève : donner une table retire l’exercice du serveur encore en cours, et inversement.
     - settings.multScenes = {o: {classe: [ordre des images]}, s: {élève: n° d’image}} : image du puzzle réservée à chaque élève, au hasard dans sa classe,
       sans doublon tant qu’il reste une image libre. L’image qu’un élève a déjà (progress.mult.sc) ne change jamais ; l’enseignant ne la voit pas.
     - view.mult[élève] = mémoire des faits (progress.mult, rangée avec la progression du Zoo de Lecture), donnée par Ma classe (pedagogie.js → multFeed). */
  function sceneOk(n) { return typeof n === "number" && n >= 0 && n < E.MULT.scenes && n === Math.floor(n); }
  function multMem(sid) { return (view.mult && view.mult[sid]) || null; }
  function multGivenOf(sid) {
    var g = E.multGiven(window.pedaMultGiven, sid, multMem(sid));
    return g ? { activity: MULT, level: g.id, done: g.done, ts: g.ts } : null;
  }
  /* l’exercice de maths d’un élève : celui qui est en cours (la table donnée, sinon l’exercice du serveur), sinon le dernier réussi */
  function exerciseOf(sid) {
    var a = (view.assignments && view.assignments[sid]) || null, m = multGivenOf(sid);
    if (m && !m.done) return m;
    if (a && !a.done) return a;
    return m && a ? (tsOf(a.assigned_at) > m.ts ? a : m) : m || a;
  }
  /* exercices donnés lus du serveur : une étape du cahier de maths y est rangée sous « addition » (« qc… », « qv… », « qd… ») ; ici elle reprend son vrai nom */
  function asgIn(map) {
    if (!map || typeof map !== "object") return map;
    var out = {};
    Object.keys(map).forEach(function (k) {
      var a = map[k], u = a && E.unwire(a.activity, a.level);
      out[k] = a && u.act !== a.activity ? Object.assign({}, a, { activity: u.act, level: u.id }) : a;
    });
    return out;
  }
  /* activités du cahier de maths proposées dans « Insérer un exercice de maths » (CP et CE1 ; le serveur vérifie l’étape : migration 20261229) */
  var GIVE_CAHIER = Object.keys(E.CAHIER_ACTS || {});
  function exerciseLabel(x) { return ALL[x.activity].icon + " " + ((E.levelInfo(x.activity, x.level) || {}).label || ALL[x.activity].title); }
  /* image réservée aux élèves d’une de SES classes qui travaillent les tables (parcours CE1, table donnée, image déjà fixée) ; vrai si la réservation a changé */
  function multReserve(classId) {
    var C = ctx(), me = C.currentUser && C.currentUser.id, sc = window.pedaMultScenes;
    if (!me || !classId || !sc || typeof sc !== "object" || Array.isArray(sc) || !view.multFed || !view.multFed[classId]) return false;   /* réglages ou mémoires pas chargés : on ne réserve rien */
    if (!sc.o || typeof sc.o !== "object" || Array.isArray(sc.o)) sc.o = {};
    if (!sc.s || typeof sc.s !== "object" || Array.isArray(sc.s)) sc.s = {};
    var given = window.pedaMultGiven || {};
    var kids = (C.allStudents || []).filter(function (x) { return x.class_id === classId && x.teacher_id === me && !x.ghosted_at; }).map(function (x) {
      var m = multMem(x.id); return { id: x.id, sc: m && sceneOk(m.sc) ? m.sc : null, on: track(x.id) === "ce1" || !!given[x.id] || sceneOk(sc.s[x.id]) };
    }).filter(function (k) { return k.sc != null || k.on; }).sort(function (a, b) { return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; });
    if (!kids.length) return false;
    var changed = false, order = sc.o[classId], count = {}, taken = [], pending = [];
    if (!Array.isArray(order) || order.length !== E.MULT.scenes || !order.every(sceneOk)) { order = E.multSceneOrder(Math.random); sc.o[classId] = order; changed = true; }
    function take(k, n) { count[n] = (count[n] || 0) + 1; taken.push(n); if (sc.s[k.id] !== n) { sc.s[k.id] = n; changed = true; } }
    kids.forEach(function (k) { if (k.sc != null) take(k, k.sc); });   /* 1. l’image qu’un élève a déjà : jamais changée */
    kids.forEach(function (k) {                                          /* 2. une réservation sans doublon reste */
      if (k.sc != null) return;
      var n = sc.s[k.id];
      if (sceneOk(n) && !count[n]) take(k, n); else pending.push({ k: k, n: sceneOk(n) ? n : null });
    });
    pending.forEach(function (p) {                                       /* 3. nouvel élève : l’image la moins utilisée, dans l’ordre de la classe ; un doublon ne reste que s’il n’y a plus d’image libre */
      var free = false, i; for (i = 0; i < E.MULT.scenes; i++) if (!count[i]) free = true;
      take(p.k, p.n != null && !free ? p.n : E.multSceneNext(order, taken));
    });
    return changed;
  }
  /* donner (id) ou retirer (null) une étape de table à un élève ; vrai si le réglage a changé (il est alors enregistré) */
  function multGive(sid, id) {
    var all = window.pedaMultGiven, C = ctx(), now = Date.now();
    if (!all || typeof all !== "object" || Array.isArray(all)) return false;   /* réglages pas encore chargés : on n’écrit rien */
    if (id) {
      if (!E.levelInfo(MULT, id)) return false;
      Object.keys(all).forEach(function (k) { var g = E.multGiven(all, k, multMem(k)); if (!g || (g.done && now - g.ts > 30 * DAY)) delete all[k]; });   /* ménage : entrées illisibles, exercices faits depuis un mois */
      all[sid] = { id: id, ts: now };
      var st = (C.allStudents || []).find(function (x) { return x.id === sid; });
      if (st) multReserve(st.class_id);
    } else if (all[sid]) delete all[sid];
    else return false;
    if (C.queueSave) C.queueSave("pedaSave");
    return true;
  }
  function assignmentEditor(r, current, done, close) {   /* done / close : appelés par la fiche de Ma classe (pedagogie.js) après enregistrement / Annuler */
    var box = el("form", "pb-assign"), title = el("h4", "", "🎯 Exercice pour " + r.s.nickname);
    var activities = el("select"), levels = el("select"), feedback = el("p", "msg");
    activities.setAttribute("aria-label", "Activité de calcul"); levels.setAttribute("aria-label", "Étape de calcul");
    feedback.setAttribute("role", "status");
    /* tables de multiplication : en CP comme en CE1 (pas en GS), toutes les tables, quelle que soit la progression de la classe */
    (r.gs || r.ce1 ? [] : Object.keys(ACT)).concat(r.gs ? [] : GIVE_CAHIER).concat(r.gs ? [] : [MULT]).concat("echecs").forEach(function (act) {
      var option = el("option", "", ALL[act].icon + " " + ALL[act].title); option.value = act; activities.appendChild(option);
    });
    if (current) activities.value = current.activity;
    if (!activities.value && activities.options.length) activities.selectedIndex = 0;   /* activité de l’exercice en cours absente de la liste (élève passé en GS entre-temps) */
    function fill() {
      clear(levels);
      if (activities.value === MULT) E.MULT.order.forEach(function (t) {
        var grp = el("optgroup"); grp.label = t === 1 ? "Multiplier par 1" : "Table de " + t;
        E.multStepsOf(t).forEach(function (id) { var o = el("option", "", E.levelInfo(MULT, id).label); o.value = id; grp.appendChild(o); });
        levels.appendChild(grp);
      });
      else (activities.value === "echecs" ? ["traversee"] : GIVE_CAHIER.indexOf(activities.value) >= 0 ? E.XLEVELS[activities.value].map(function (l) { return l.id; }) : E.missionLevels(activities.value)).forEach(function (id) {
        var option = el("option", "", E.levelInfo(activities.value, id).label);
        option.value = id; levels.appendChild(option);
      });
      if (current && current.activity === activities.value) levels.value = current.level;
      if (!levels.value && levels.options.length) levels.selectedIndex = 0;
      give.disabled = !levels.value;   /* aucune étape valide : rien à donner */
    }
    var actions = el("div", "pb-as-acts"), give = el("button", "primary", current ? "Donner un nouvel exercice" : "Donner l’exercice");
    fill(); activities.addEventListener("change", fill);
    var cancel = el("button", "secondary", "Annuler"), remove = el("button", "secondary", "Retirer l’exercice");
    cancel.type = remove.type = "button"; give.type = "submit";
    function save(act, level) {
      give.disabled = remove.disabled = cancel.disabled = true;
      var sid = r.s.student_id, srv = view.assignments && view.assignments[sid], after = done || renderProgress;
      /* un seul exercice de maths : une table donnée (réglages de l’enseignant) retire l’exercice du serveur encore en cours ; tout autre choix retire la table donnée */
      (act === MULT ? (srv && !srv.done ? rpc("lab_teacher_assign", { p_student: sid, p_activity: null, p_level: null }) : Promise.resolve(null))
        : rpc("lab_teacher_assign", act ? (function (w) { return { p_student: sid, p_activity: w.activity, p_level: w.level }; })(E.wire(act, level)) : { p_student: sid, p_activity: null, p_level: null })).then(function (x) {
        multGive(sid, act === MULT ? level : null);
        return after(x);
      }).catch(function () {
        feedback.textContent = "Impossible d’enregistrer. Réessayez.";
        give.disabled = remove.disabled = cancel.disabled = false;
      });
    }
    box.addEventListener("submit", function (event) { event.preventDefault(); save(activities.value, levels.value); });
    remove.addEventListener("click", function () { save(null, null); });
    cancel.addEventListener("click", function () { if (close) { close(); return; } if (box.previousElementSibling) box.previousElementSibling.querySelector(".pb-asb").click(); });
    actions.appendChild(give); if (current) actions.appendChild(remove); actions.appendChild(cancel);
    box.appendChild(title); box.appendChild(el("p", "muted", "L’élève verra cette série en tête de sa mission jusqu’à sa réussite."));
    var la = el("label", "pb-as-lab", "Activité"), ll = el("label", "pb-as-lab", "Exercice (étape)");
    la.appendChild(activities); ll.appendChild(levels);
    box.appendChild(la); box.appendChild(ll); box.appendChild(actions); box.appendChild(feedback);
    return box;
  }
  function lineCalc(r, tot, repaint) {
    var d = el("div", "pb-row c-" + r.color); d.setAttribute("data-sid", r.s.student_id);
    var who = el("div", "pb-who"); who.appendChild(el("span", "pb-dot", { red: "🔴", yellow: "🟡", green: "🟢", idle: "⚪" }[r.color])); who.appendChild(el("strong", "", r.s.nickname));
    var time = el("div", "pb-time", r.series + " " + pl(r.series, "série", "séries")); time.title = "Séries faites ces 7 derniers jours";
    var prog = el("div", "pb-prog"), bar = el("div", "pb-bar"), fill = el("i"); fill.style.width = (tot ? Math.round(r.done * 100 / tot) : 0) + "%"; bar.appendChild(fill);
    bar.setAttribute("role", "img"); bar.setAttribute("aria-label", r.done + " étapes réussies sur " + tot);
    var txt = r.idle === null ? "Pas encore commencé" : r.stuck ? "bloqué : " + ALL[r.stuck.act].icon + " " + (E.levelInfo(r.stuck.act, r.stuck.id) || {}).label + " (" + r.stuck.r + " séries sans réussite)" : "prochaine étape : " + nextStep(r);
    prog.appendChild(bar); prog.appendChild(el("small", "", r.done + " " + pl(r.done, "étape réussie", "étapes réussies") + " sur " + tot + " · " + txt));
    var tags = el("div", "pb-tags"); tags.appendChild(el("span", "pb-tag" + (r.inactive ? " warn" : ""), "🕒 " + whenTxt(r)));
    if (r.series) tags.appendChild(el("span", "pb-tag", "👂 " + r.week.nombres + " · ➕ " + r.week.addition + " · ➖ " + r.week.soustraction));
    prog.appendChild(tags);
    var nums = el("div", "pb-flu", "🔢 " + r.nums); nums.title = r.nums + " " + pl(r.nums, "nombre reconnu", "nombres reconnus") + " du premier coup";
    var open = !!view.open[r.s.student_id], btn = el("button", "pb-see pb-detail-btn" + (open ? " on" : ""), open ? "▲ Masquer" : "▼ Détails"); btn.type = "button"; btn.setAttribute("aria-expanded", String(open));
    btn.addEventListener("click", function () {
      /* la liste est redessinée : on garde la ligne de l’élève au même endroit de l’écran (avant : la page remontait) */
      var sid = r.s.student_id, top = d.getBoundingClientRect().top;
      if (view.open[sid]) delete view.open[sid]; else view.open[sid] = true; repaint();
      var nl = document.querySelector('#calcProgress .pb-row[data-sid="' + sid + '"]');
      if (nl) { window.scrollBy(0, nl.getBoundingClientRect().top - top); var nb = nl.querySelector(".pb-detail-btn"); if (nb) try { nb.focus({ preventScroll: true }); } catch (e) {} }
    });
    var btns = el("div", "pb-btns"); btns.appendChild(btn);
    var C = ctx(), student = (C.allStudents || []).find(function (s) { return s.id === r.s.student_id; });
    if (view.assignments && student && C.currentUser && student.teacher_id === C.currentUser.id) {
      var current = exerciseOf(r.s.student_id);
      var info = current && E.levelInfo(current.activity, current.level);
      if (info) tags.appendChild(el("span", "pb-tag " + (current.done ? "ok" : "asg"),
        (current.done ? "✅ Exercice réussi · " : "🎯 Exercice donné · ") + info.label));
      var assign = el("button", "secondary pb-see pb-asb", current && !current.done ? "🎯 Gérer l’exercice" : "🎯 Donner un exercice");
      assign.type = "button"; assign.setAttribute("aria-expanded", "false");
      assign.addEventListener("click", function () {
        var next = d.nextElementSibling;
        if (next && next.classList.contains("pb-assign")) {
          next.remove(); assign.setAttribute("aria-expanded", "false");
        } else {
          d.parentNode.insertBefore(assignmentEditor(r, current), next);
          assign.setAttribute("aria-expanded", "true");
        }
      });
      btns.appendChild(assign);
    }
    [who, time, prog, nums, btns].forEach(function (x) { d.appendChild(x); }); return d;
  }
  /* Fiche d'un élève (même présentation que la Lecture, 23/11/2026) : en-tête, chiffres clés + toile, « pour lui maintenant », actions, tous les résultats */
  function calcFiche(r, rows, embed) {
    var w = el("div", "pb-fiche"), tot = totalSteps(r.ce1, r.path, r.grade), C = ctx(), student = (C.allStudents || []).find(function (s) { return s.id === r.s.student_id; });
    var own = view.assignments && student && C.currentUser && student.teacher_id === C.currentUser.id, current = view.assignments ? exerciseOf(r.s.student_id) : null;
    var order = rows.slice().sort(function (a, b) { return String(a.s.nickname).localeCompare(b.s.nickname); }), i = order.indexOf(r);
    var nav = el("div", "pb-fnav"), back = el("button", "secondary", "← Toute la classe"); back.type = "button";
    back.addEventListener("click", function () { view.focus = null; paintBoard(); });
    nav.appendChild(back);
    var pn = el("span", "pb-fpn");
    if (order.length > 1) [[-1, "‹ Précédent"], [1, "Suivant ›"]].forEach(function (d) {
      var o = order[(i + d[0] + order.length) % order.length], b = el("button", "secondary", d[1]); b.type = "button"; b.title = o.s.nickname;
      b.addEventListener("click", function () { view.focus = o.s.student_id; paintBoard(); }); pn.appendChild(b);
    });
    nav.appendChild(pn); if (!embed) w.appendChild(nav);
    var st = { red: ["🔴", "En difficulté"], yellow: ["🟡", "Avance normalement"], green: ["🟢", "En avance"], idle: ["⚪", "Pas venu depuis " + IDLE_DAYS + " jours ou plus"] }[r.color];
    var head = el("div", "pb-fhead c-" + r.color), h = el("h3", ""); h.appendChild(el("span", "pb-dot", st[0])); h.appendChild(document.createTextNode(" " + r.s.nickname));
    /* 🎁 « Offrir une récompense » à la place du crayon (même fonction que la Lecture) */
    if (student && window.ZooPeda && window.ZooPeda.giftBtn) h.appendChild(window.ZooPeda.giftBtn(student, C.currentUser && student.teacher_id === C.currentUser.id, function (text, err) { var mm = $("#calcMsg"); if (err) { if (mm) { mm.textContent = text; mm.className = "msg err"; } return; } view.notice = text; renderProgress(); }));
    var chips = el("div", "pb-tags"); chips.appendChild(el("span", "pb-tag", st[1])); chips.appendChild(el("span", "pb-tag" + (r.inactive ? " warn" : ""), "🕒 " + whenTxt(r)));
    head.appendChild(h); head.appendChild(chips); if (!embed) w.appendChild(head);
    var top = el("div", "pb-ftop"), tiles = el("div", "pb-tiles pb-ftiles");
    function tile(ico, val, lab) { var d = el("div", "pb-tile"); d.appendChild(el("span", "pb-ico", ico)); d.appendChild(el("b", "", val)); d.appendChild(el("small", "", lab)); tiles.appendChild(d); }
    if (r.grade === "gs") chips.appendChild(el("span", "pb-tag pb-gs", "Parcours GS"));
    if (r.gs) return gsFiche(w, r, rows, top, tiles, tile, own);
    if (window.ZooPeda.isLive && window.ZooPeda.isLive(r.liveAt)) chips.appendChild(window.ZooPeda.liveChip(r));
    if (r.ce1) chips.appendChild(el("span", "pb-tag pb-gs pb-ce1", "Parcours CE1"));
    tile("🐾", r.done + " / " + tot, "Étapes réussies");
    tile(r.stuck ? "🧱" : "➡️", r.stuck ? "Bloqué" : r.idle === null ? "À commencer" : "En route", r.idle === null ? "Pas encore commencé" : r.stuck ? "Bloqué : " + ALL[r.stuck.act].icon + " " + (E.levelInfo(r.stuck.act, r.stuck.id) || {}).label : "Prochaine étape : " + nextStep(r));
    tile("📊", String(r.series), "Séries sur 7 jours : 👂 " + r.week.nombres + (r.ce1 ? "" : " · ➕ " + r.week.addition + " · ➖ " + r.week.soustraction) + (r.ce1 || r.week.mult ? " · ✖️ " + r.week.mult : ""));
    if (!r.ce1) tile("🔢", r.nums + " / 101", "Nombres reconnus du premier coup");
    top.appendChild(tiles);
    if (window.ZooPeda && window.ZooPeda.svgWeb && window.ZooPeda.schoolWeeks) { var web = el("div", "pb-fweb"); web.appendChild(window.ZooPeda.svgWeb(calcAxes(r).list)); web.appendChild(el("small", "muted", "Pointillés verts : attendu à cette date")); top.appendChild(web); }
    w.appendChild(top);
    var now = section("📌 Pour " + r.s.nickname + " maintenant"), items = el("ul", "pb-now");
    function item(t, c) { items.appendChild(el("li", c || "", t)); }
    if (r.stuck) item("🧱 Bloqué sur " + ALL[r.stuck.act].icon + " " + (E.levelInfo(r.stuck.act, r.stuck.id) || {}).label + " (" + r.stuck.r + " séries sans réussite) : montrez « 🧩 Je m’aide » ou donnez un exercice.", "pb-now-warn");
    if (r.late && !r.stuck) item("🐢 " + LATE + " étapes de retard ou plus sur l’élève du milieu de la classe.", "pb-now-warn");
    var ci = current && E.levelInfo(current.activity, current.level);
    if (ci) item((current.done ? "✅ Exercice réussi : " : "🎯 Exercice donné : ") + ci.label, current.done ? "pb-now-ok" : "");
    if (r.inactive) item("💤 Pas venu depuis " + (r.idle === null ? "le début" : r.idle + " jours"), "pb-now-warn");
    if (!items.children.length) item("✅ Rien de particulier pour le moment.", "pb-now-ok");
    now.appendChild(items); w.appendChild(now);
    var acts = section("⚡ Actions"), row = el("div", "pb-factions"), slot = el("div");
    if (own) {
      var asb = el("button", "primary", current && !current.done ? "🎯 Gérer l’exercice" : "🎯 Donner un exercice"); asb.type = "button";
      asb.addEventListener("click", function () { if (slot.firstChild) { clear(slot); return; } slot.appendChild(assignmentEditor(r, current)); });
      row.appendChild(asb);
    }
    if (ficheOK()) row.appendChild(pdfBtn(r, rows));
    var tb = trackBtn(r);
    if (row.children.length || tb) { acts.appendChild(row); acts.appendChild(slot); if (tb) acts.appendChild(tb); w.appendChild(acts); }
    var all = el("details", "pb-fold pb-fall"); all.appendChild(el("summary", "", "📈 Tous les résultats"));
    all.appendChild(detailGrid(r.lv, r.ce1, r.path)); all.appendChild(chiffres(r)); w.appendChild(all);
    return w;
  }
  function pdfBtn(r, rows) { var fi = el("button", "secondary", "📄 Fiche de suivi (PDF)"); fi.type = "button"; fi.addEventListener("click", function () { makeFiches([r], (rows[0] && rows[0].s.class_name) || "", fi, "fiche-calcul-" + ((ctx().pdfSlug && ctx().pdfSlug(r.s.nickname)) || "eleve")); }); return fi; }
  /* Choix du parcours de calcul (GS / CP / CE1 à venir) de l'élève, comme dans la fiche de Lecture */
  function trackBtn(r) {
    var C = ctx(), st = (C.allStudents || []).find(function (x) { return x.id === r.s.student_id; });
    if (!st || !window.ZooPeda || !window.ZooPeda.trackBox) return null;
    var wrap = el("div"), msg = el("p", "msg"); msg.setAttribute("role", "status");
    wrap.appendChild(window.ZooPeda.trackBox({ s: { id: st.id, teacher_id: st.teacher_id, nickname: st.nickname } }, function (text) { view.flash = text; paintBoard(); }, ["calcul"]));
    if (view.flash) { msg.textContent = view.flash; view.flash = null; } wrap.appendChild(msg);
    return wrap;
  }
  /* ===== Parcours GS du calcul (étape E) : fiche de l'élève ===== */
  var GS_ST = { nouveau: "pas commencé", en_cours: "en cours", maitrise: "maîtrisé", difficulte: "en difficulté" };
  var GS_TIP = { chiffres: "Trouver le chiffre entendu", ordre: "Ranger des nombres du plus petit au plus grand", denombre: "Compter une collection d’animaux", compare: "Où y en a-t-il le plus / le moins ?", collec: "Mettre n animaux dans l’enclos", doigts: "Reconnaître un nombre montré avec les doigts" };
  function gsCfg() { return window.ZooGSData.calcConfig(window.pedaGsCfg); }
  function gsAxes(r, now) {
    var D = window.ZooGSData, wk = window.ZooPeda.schoolWeeks(now);
    return { wk: wk, list: D.calcRadar(gsCfg(), r.gs.st, r.gs.gsh, wk / window.ZooPeda.YEAR_WEEKS).map(function (a) {
      return { k: a.k, name: a.name, v: a.v, txt: a.done + "/" + a.total + " étapes · attendu " + a.exp + " · " + GS_ST[a.status], tip: GS_TIP[a.k] || "" };
    }) };
  }
  function gsDate(v) { var t = tsOf(v); return t ? new Date(t).toLocaleDateString("fr-FR") : ""; }
  function gsFiche(w, r, rows, top, tiles, tile, own) {
    var D = window.ZooGSData, G = r.gs, sm = G.sm, cur = sm.item, cs = cur ? D.calcItem(G.st, cur.step.key) : null, cfg = gsCfg();
    tile("🐾", sm.done + " / " + sm.total, "Étapes validées (parcours GS)");
    tile(sm.status === "difficulte" ? "🤝" : "➡️", cur ? (cs.aid ? "Aide" : "En route") : "Terminé", cur ? "En cours : " + D.calcStepLabel(cur.step) : "Toutes les étapes sont validées");
    tile("📊", String(r.gsWeek), "Séries sur 7 jours");
    tile("🎵", G.gsh.length || r.p.gsr ? "Vue" : "—", "Comptine des nombres" + (r.p.gsr ? " (le " + gsDate(r.p.gsr) + ")" : ""));
    top.appendChild(tiles);
    if (window.ZooPeda.svgWeb) { var web = el("div", "pb-fweb"); web.appendChild(window.ZooPeda.svgWeb(gsAxes(r).list)); web.appendChild(el("small", "muted", "Pointillés verts : attendu à cette date")); top.appendChild(web); }
    w.appendChild(top);
    var now = section("📌 Pour " + r.s.nickname + " maintenant"), items = el("ul", "pb-now");
    function item(t, c) { items.appendChild(el("li", c || "", t)); }
    if (cs && cs.aid) item("🤝 Aide activée sur « " + D.calcStepLabel(cur.step) + " » (deux séries ratées d’affilée) : un petit moment avec l’élève peut aider.", "pb-now-warn");
    else if (cur && cs.ok) item("⭐ " + cs.ok + " série réussie sur " + cfg[cur.comp].series + " pour valider « " + D.calcStepLabel(cur.step) + " ».");
    if (r.inactive) item("💤 Pas venu depuis " + (r.idle === null ? "le début" : r.idle + " jours"), "pb-now-warn");
    if (!items.children.length) item("✅ Rien de particulier pour le moment.", "pb-now-ok");
    now.appendChild(items); w.appendChild(now);
    var acts = section("⚡ Actions"), row = el("div", "pb-factions");
    if (ficheOK()) row.appendChild(pdfBtn(r, rows));
    acts.appendChild(row); var tb = trackBtn(r); if (tb) acts.appendChild(tb); w.appendChild(acts);
    var all = el("details", "pb-fold pb-fall"); all.appendChild(el("summary", "", "📈 Tous les résultats"));
    all.appendChild(gsCard(r)); w.appendChild(all);
    return w;
  }
  function gsCard(r) {
    var D = window.ZooGSData, G = r.gs, card = el("div", "pb-gscard");
    card.appendChild(el("h4", "", "🔢 Les nombres (parcours GS)"));
    card.appendChild(el("p", "", G.sm.done + " " + pl(G.sm.done, "étape validée", "étapes validées") + " sur " + G.sm.total + " · " + GS_ST[G.sm.status]));
    var bar = el("div", "pb-bar"), fill = el("i"); fill.style.width = G.sm.pct + "%"; bar.appendChild(fill); card.appendChild(bar);
    var ul = el("ul", "pb-gsacts");
    D.COMPS.calcul.forEach(function (k) {
      var its = G.items.filter(function (x) { return x.comp === k.id; }); if (!its.length) return;
      var n = its.filter(function (x) { return D.calcItem(G.st, x.step.key).val; }).length, q = 0, c = 0, h = 0;
      its.forEach(function (x) { var e = D.calcItem(G.st, x.step.key); q += e.q; c += e.c; h += e.h; });
      ul.appendChild(el("li", "", (n === its.length ? "✅ " : n ? "🟡 " : "⚪ ") + k.nom + " : " + n + " / " + its.length + (q ? " · " + Math.round(c * 100 / q) + " % de réussite" + (h ? " · " + h + " " + pl(h, "réécoute", "réécoutes") : "") : "")));
    });
    card.appendChild(ul);
    var det = el("details", "pb-gsdet"); det.appendChild(el("summary", "", "Voir le détail"));
    var vals = G.items.filter(function (x) { return D.calcItem(G.st, x.step.key).val; });
    if (vals.length) { var u1 = el("ul"); vals.forEach(function (x) { var it = D.calcItem(G.st, x.step.key), tw = gsWin(x.step.key, it, G.gsh); u1.appendChild(el("li", "", "✅ " + D.calcStepLabel(x.step) + " — " + gsDate(it.val) + " · " + (tw.unk ? "Historique incomplet" : "validée en " + tw.n + (tw.n > 1 ? " séries" : " série")))); }); det.appendChild(u1); }
    var last = G.gsh.slice(-8).reverse();
    if (last.length) {
      var u2 = el("ul");
      last.forEach(function (x) { var it = G.items.filter(function (y) { return y.step.key === x.k; })[0]; u2.appendChild(el("li", "", (x.ok ? "✓ " : "✗ ") + (it ? D.calcStepLabel(it.step) : x.k) + " · " + x.c + "/" + x.n + (x.aid ? " avec aide" : "") + (x.t ? " — " + gsDate(x.t) : ""))); });
      det.appendChild(el("p", "muted", "Dernières séries :")); det.appendChild(u2);
    } else det.appendChild(el("p", "muted", "Aucune série pour l’instant."));
    card.appendChild(det);
    return card;
  }
  function chiffres(r) {
    var w = el("div"); w.appendChild(el("div", "pd-foot", "En chiffres :")); var chips = el("div", "pd-chips");
    [["🔢 " + r.nums + " " + pl(r.nums, "nombre reconnu", "nombres reconnus") + " sur 101", "Nombres trouvés du premier coup dans Écouter"], ["🧮 " + r.calcs + " " + pl(r.calcs, "calcul gagné", "calculs gagnés"), "Additions et soustractions réussies du premier coup"]]
      .forEach(function (x) { var c = el("span", "pd-chip", x[0]); c.title = x[1]; chips.appendChild(c); });
    w.appendChild(chips); return w;
  }
  /* 3. La classe en chiffres (7 derniers jours) */
  function figuresCalc(rows) {
    var sec = section("📊 La classe en chiffres", "7 derniers jours"), tiles = el("div", "pb-tiles"), w = { nombres: 0, addition: 0, soustraction: 0 };
    rows.forEach(function (r) { Object.keys(w).forEach(function (a) { w[a] += r.week[a]; }); });
    var active = rows.filter(function (r) { return r.series > 0; });
    var nums = active.length ? Math.round(active.reduce(function (a, r) { return a + r.nums; }, 0) / active.length) : null;
    var mean = active.length ? Math.round(10 * active.reduce(function (a, r) { return a + r.won; }, 0) / active.length) / 10 : null;
    var gsW = rows.reduce(function (n, r) { return n + (r.gsWeek || 0); }, 0);
    /* temps moyen par jour de classe (÷ 5) et part du numérique (minutes de la semaine ÷ 1440, soit 24 h de classe), comme en Lecture */
    var timed = rows.filter(function (r) { return r.secs > 0; });
    var weekMin = timed.length ? timed.reduce(function (a, r) { return a + r.secs; }, 0) / timed.length / 60 : null;
    var perDay = weekMin === null ? null : Math.round(10 * weekMin / 5) / 10, part = weekMin === null ? null : Math.round(10 * 100 * weekMin / 1440) / 10;
    [["⏱️", perDay === null ? "—" : perDay.toLocaleString("fr-FR") + " min", "Temps moyen par jour et par élève actif"],
     ["📊", String(w.nombres + w.addition + w.soustraction + gsW), "Séries faites : 👂 " + w.nombres + " écouter · ➕ " + w.addition + " addition · ➖ " + w.soustraction + " soustraction" + (gsW ? " · 🧒 " + gsW + " parcours GS" : "")],
     ["🏅", mean === null ? "—" : mean.toLocaleString("fr-FR"), "Exercices réussis en moyenne par élève actif"],
     ["🔢", nums === null ? "—" : String(nums), "Nombres reconnus en moyenne par élève actif (sur 101)"],
     ["💻", part === null ? "—" : part.toLocaleString("fr-FR") + " %", "Part du numérique sur le temps de classe"]
    ].forEach(function (t) { var d = el("div", "pb-tile"); d.appendChild(el("span", "pb-ico", t[0])); d.appendChild(el("b", "", t[1])); d.appendChild(el("small", "", t[2])); tiles.appendChild(d); });
    sec.appendChild(tiles); return sec;
  }
  /* ===== Fiche de suivi PDF du calcul : même toile que la lecture (ZooPeda.drawWeb), 100 % = attendu à cette date =====
     Écouter / Addition / Soustraction : étapes réussies ÷ (étapes proposées × semaines d’école / 36).
     Du premier coup : bonnes réponses du premier coup, objectif 80 %. Rapidité : temps médian par réponse, objectif 5 s. Sans aide : réponses sans « Je m’aide » ni réécoute, objectif 90 %. */
  var GOAL = { first: 80, ms: 5000, alone: 90 };
  function ctx() { return window.ZooPedaCtx ? window.ZooPedaCtx() : {}; }
  function ficheOK() { return !!(window.ZooPeda && window.ZooPeda.drawWeb && ctx().pdfMake); }
  /* Rythme attendu des tables de multiplication. Le module arrive le 16/12/2026, en cours d’année : cette année scolaire-là, les tables sont attendues
     au fil des semaines d’école qui restent (sinon tous les élèves de CE1 passeraient « en retard » le jour de la publication) ; les années suivantes, sur toute l’année. */
  var MULT_FROM = new Date(2026, 11, 16).getTime();
  function schoolYear(t) { var d = new Date(t); return d.getMonth() >= 7 ? d.getFullYear() : d.getFullYear() - 1; }
  function multExpected(n, now) {
    var P = window.ZooPeda, t = now == null ? Date.now() : new Date(now).getTime();
    if (!(n > 0) || !(t >= MULT_FROM)) return 0;
    if (schoolYear(t) !== schoolYear(MULT_FROM)) return P.expected(n, t);
    var w0 = P.schoolWeeks(MULT_FROM), left = P.YEAR_WEEKS - w0;
    return left > 0 ? Math.round(n * Math.max(0, P.schoolWeeks(t) - w0) / left) : 0;
  }
  /* étapes attendues à cette date pour un élève de CE1 : les nombres au rythme de l’année, les tables depuis leur arrivée */
  function ce1Expected(r, now) {
    var n = 0, m = 0; rowSteps("ce1", r.path).forEach(function (st) { if (st.act === MULT) m++; else n++; });
    return window.ZooPeda.expected(n, now) + multExpected(m, now);
  }
  function calcAxes(r, now) {
    var P = window.ZooPeda, wk = P.schoolWeeks(now), lv = r.lv, q = 0, c = 0, h = 0, ms = [], list = [];
    Object.keys(ALL).forEach(function (a) {
      var ids = stepsOf(a, r.ce1, r.path);
      /* activité éteinte dans le parcours mais déjà pratiquée : ses résultats restent sur la toile (toutes les étapes de l’activité comptent) */
      if (!ids.length && !r.ce1 && !XACT[a]) { var allIds = stepsOf(a, r.ce1); if (allIds.some(function (id) { return (lv[a + ":" + id] || {}).ok >= 1; })) ids = allIds; }
      var done = ids.filter(function (id) { return E.stepDone(lv, a, id); }).length, exp = a === MULT ? Math.max(multExpected(ids.length, now), done ? 1 : 0) : P.expected(ids.length, now);
      if (!ids.length) { if (!r.ce1 && !XACT[a]) list.push({ name: ALL[a].title, v: null, txt: "pas dans son parcours", off: true }); return; }   /* CE1 : pas encore d'addition ni de soustraction ; activité éteinte dans le parcours de l'élève : ni mesurée ni attendue (comme a.off de pedagogie.js) */
      ids.forEach(function (id) { var e = lv[a + ":" + id]; if (!e || !e.q) return; q += e.q; c += e.c || 0; h += (e.h || 0) + (e.rp || 0); if (e.ms > 0) ms.push(e.ms); });
      var core = a === "nombres" || a === "addition" || a === "soustraction" || a === MULT;   /* progression du niveau (la fiche PDF ne les reprend pas dans « À travailler ») */
      if (!exp) { list.push({ name: ALL[a].title, v: null, txt: "pas encore attendu à cette date", tip: ids.length + " étapes dans l’année", step: true, core: core }); return; }   /* tables tout juste arrivées : ni retard ni avance */
      list.push({ name: r.ce1 && a === "nombres" ? "Nombres jusqu’à 1 000" : ALL[a].title, v: Math.round(done * 100 / exp), txt: done + " " + pl(done, "étape", "étapes") + " · " + exp + " " + pl(exp, "attendue", "attendues"), tip: ids.length + " étapes dans l’année", step: true, core: core });
    });
    var first = q ? Math.round(c * 100 / q) : null, alone = q ? Math.max(0, 100 - Math.round(h * 100 / q)) : null, med = ms.length ? median(ms) : null;
    var fraction = wk / P.YEAR_WEEKS;
    var firstGoal = Math.max(1, Math.round(GOAL.first * fraction));
    var aloneGoal = Math.max(1, Math.round(GOAL.alone * fraction));
    var timeGoal = Math.round(GOAL.ms / fraction / 100) * 100;
    list.push({ name: "Du premier coup", v: first === null ? null : Math.min(150, Math.round(first * 100 / firstGoal)), txt: first === null ? "pas encore mesuré" : first + " % des réponses", tip: "Objectif à cette date : " + firstGoal + " % de bonnes réponses du premier coup" });
    list.push({ name: "Rapidité", v: med === null ? null : Math.min(150, Math.round(timeGoal * 100 / med)), txt: med === null ? "pas encore mesuré" : String(Math.round(med / 100) / 10).replace(".", ",") + " s par réponse", tip: "Objectif à cette date : " + String(timeGoal / 1000).replace(".", ",") + " s par réponse ou moins" });
    list.push({ name: "Sans aide", v: alone === null ? null : Math.min(150, Math.round(alone * 100 / aloneGoal)), txt: alone === null ? "pas encore mesuré" : alone + " % sans aide", tip: "Objectif à cette date : " + aloneGoal + " %" });
    return { list: list, wk: wk };
  }
  function ascii(t) { var T = ctx().pdfText; return T ? T(t) : String(t); }
  function drawCalcFiche(doc, r, clsName, ref, date) {
    if (r.gs) { drawGsFiche(doc, r, clsName, ref, date); return; }
    var P = window.ZooPeda, ax = calcAxes(r, date), W = 210, M = 16, T = ascii, now = new Date(date), y;
    var dd = ("0" + now.getDate()).slice(-2) + "/" + ("0" + (now.getMonth() + 1)).slice(-2) + "/" + now.getFullYear();
    doc.setFillColor(7, 95, 93); doc.roundedRect(M, 12, W - 2 * M, 14, 3, 3, "F");
    doc.setTextColor(255); doc.setFont("helvetica", "bold"); doc.setFontSize(15); doc.text("Zoo de Calcul", M + 5, 21.4);
    doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.text(T("Fiche de suivi · " + dd), W - M - 5, 21.2, { align: "right" });
    doc.setTextColor(20); doc.setFont("helvetica", "bold"); doc.setFontSize(22); doc.text(T(r.s.nickname) || "?", M, 40);
    doc.setFont("helvetica", "normal"); doc.setFontSize(10.5); doc.setTextColor(80);
    doc.text(T("Classe : " + clsName).slice(0, 70), M, 47);
    doc.text(T(r.done + " " + pl(r.done, "étape réussie", "étapes réussies") + " sur " + totalSteps(r.ce1, r.path, r.grade) + " · prochaine étape : " + nextStep(r) + (r.ce1 ? " · parcours CE1" : "")), M, 53);
    P.drawWeb(doc, T, ax.list, ref, W / 2, 108);
    doc.setLineWidth(0.7); doc.setDrawColor(91, 33, 182); doc.line(M, 66, M + 8, 66);
    doc.setFontSize(8.5); doc.setTextColor(70); doc.text(T(r.s.nickname), M + 10, 67);
    if (ref) { doc.setLineWidth(0.4); doc.setDrawColor(150); doc.setLineDashPattern([1.2, 1.2], 0); doc.line(M, 71, M + 8, 71); doc.setLineDashPattern([], 0); doc.text(T("Élève moyen (sans absents ni extrêmes)"), M + 10, 72); }
    doc.setLineWidth(0.7); doc.setDrawColor(46, 155, 100); doc.line(M, 76, M + 8, 76); doc.text(T("Attendu à cette date (semaine " + Math.round(ax.wk) + " sur " + P.YEAR_WEEKS + ")"), M + 10, 77);
    y = 170; doc.setFont("helvetica", "bold"); doc.setFontSize(12); doc.setTextColor(30); doc.text(T("Les compétences"), M, y); y += 2;
    ax.list.forEach(function (a, i) {
      y += 7; if (i % 2 === 0) { doc.setFillColor(226, 246, 242); doc.rect(M, y - 4.6, W - 2 * M, 7, "F"); }
      doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(a.v === null ? 150 : 30); doc.text(T(a.name), M + 2, y);
      doc.setFont("helvetica", "normal"); doc.text(T(a.txt), M + 40, y); doc.setTextColor(120); doc.setFontSize(8.5); doc.text(T(a.tip), M + 92, y);
    });
    y += 12; var colW = (W - 2 * M - 6) / 2, y0 = y;
    function box(x, title, lines) {
      var hh = 9 + lines.length * 5.6 + 2; doc.setDrawColor(220); doc.setLineWidth(0.3); doc.roundedRect(x, y0 - 5, colW, hh, 2.5, 2.5, "S");
      doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(7, 95, 93); doc.text(T(title), x + 4, y0 + 1);
      doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.setTextColor(50);
      lines.forEach(function (t, j) { doc.text(doc.splitTextToSize(T(t), colW - 8)[0], x + 4, y0 + 7.5 + j * 5.6); }); return hh;
    }
    var work = [];
    if (r.stuck) work.push("Bloqué : " + ALL[r.stuck.act].title + " · " + ((E.levelInfo(r.stuck.act, r.stuck.id) || {}).label || r.stuck.id) + " (" + r.stuck.r + " séries sans réussite)");
    ax.list.filter(function (a) { return !a.core && !a.off; }).forEach(function (a) { if (a.v !== null && a.v < 100) work.push(a.name + " : " + a.txt); });   /* comme avant les tables : activités ajoutées (Je résous…, échecs) et qualité */
    if (!work.length) work.push("Rien de particulier.");
    var act = ["Séries : " + r.series + " (Écouter " + r.week.nombres + (r.ce1 ? "" : " · Addition " + r.week.addition + " · Soustraction " + r.week.soustraction) + (r.ce1 || r.week.mult ? " · Multiplication " + r.week.mult : "") + ")",
      r.nums + " " + pl(r.nums, "nombre reconnu", "nombres reconnus") + " · " + r.calcs + " " + pl(r.calcs, "calcul gagné", "calculs gagnés"),
      r.idle === null ? "Pas encore d'activité" : "Dernière activité : " + whenTxt(r)];
    box(M, "À travailler", work.slice(0, 4)); box(M + colW + 6, "Activité (7 derniers jours)", act);
    doc.setFontSize(7.5); doc.setTextColor(140);
    doc.text(T("zoodelecture.fr · 100 % = attendu à cette date (semaine " + Math.round(ax.wk) + " sur " + P.YEAR_WEEKS + ") ou objectif indiqué. Bord de la toile : 150 %."), M, 290);
  }
  /* Fiche PDF d'un élève en parcours GS : même en-tête et même toile, branches du cahier 10.2 */
  function drawGsFiche(doc, r, clsName, ref, date) {
    var P = window.ZooPeda, D = window.ZooGSData, ax = gsAxes(r, date), sm = r.gs.sm, W = 210, M = 16, T = ascii, now = new Date(date), y;
    var dd = ("0" + now.getDate()).slice(-2) + "/" + ("0" + (now.getMonth() + 1)).slice(-2) + "/" + now.getFullYear();
    doc.setFillColor(7, 95, 93); doc.roundedRect(M, 12, W - 2 * M, 14, 3, 3, "F");
    doc.setTextColor(255); doc.setFont("helvetica", "bold"); doc.setFontSize(15); doc.text("Zoo de Calcul", M + 5, 21.4);
    doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.text(T("Fiche de suivi · parcours GS · " + dd), W - M - 5, 21.2, { align: "right" });
    doc.setTextColor(20); doc.setFont("helvetica", "bold"); doc.setFontSize(22); doc.text(T(r.s.nickname) || "?", M, 40);
    doc.setFont("helvetica", "normal"); doc.setFontSize(10.5); doc.setTextColor(80);
    doc.text(T("Classe : " + clsName).slice(0, 70), M, 47);
    doc.text(T(sm.done + " " + pl(sm.done, "étape validée", "étapes validées") + " sur " + sm.total + (sm.item ? " · en cours : " + D.calcStepLabel(sm.item.step) : " · parcours terminé")), M, 53);
    P.drawWeb(doc, T, ax.list, ref, W / 2, 108);
    doc.setLineWidth(0.7); doc.setDrawColor(91, 33, 182); doc.line(M, 66, M + 8, 66);
    doc.setFontSize(8.5); doc.setTextColor(70); doc.text(T(r.s.nickname), M + 10, 67);
    if (ref) { doc.setLineWidth(0.4); doc.setDrawColor(150); doc.setLineDashPattern([1.2, 1.2], 0); doc.line(M, 71, M + 8, 71); doc.setLineDashPattern([], 0); doc.text(T("Élève moyen du parcours GS"), M + 10, 72); }
    doc.setLineWidth(0.7); doc.setDrawColor(46, 155, 100); doc.line(M, 76, M + 8, 76); doc.text(T("Attendu à cette date (semaine " + Math.round(ax.wk) + " sur " + P.YEAR_WEEKS + ")"), M + 10, 77);
    y = 170; doc.setFont("helvetica", "bold"); doc.setFontSize(12); doc.setTextColor(30); doc.text(T("Les compétences du parcours GS"), M, y); y += 2;
    ax.list.forEach(function (a, i) {
      y += 7; if (i % 2 === 0) { doc.setFillColor(226, 246, 242); doc.rect(M, y - 4.6, W - 2 * M, 7, "F"); }
      doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(30); doc.text(T(a.name), M + 2, y);
      doc.setFont("helvetica", "normal"); doc.text(T(a.txt), M + 40, y); doc.setTextColor(120); doc.setFontSize(8.5); doc.text(T(a.tip), M + 112, y);
    });
    y += 12; var colW = (W - 2 * M - 6) / 2, y0 = y;
    function box(x, title, lines) {
      var hh = 9 + lines.length * 5.6 + 2; doc.setDrawColor(220); doc.setLineWidth(0.3); doc.roundedRect(x, y0 - 5, colW, hh, 2.5, 2.5, "S");
      doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(7, 95, 93); doc.text(T(title), x + 4, y0 + 1);
      doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.setTextColor(50);
      lines.forEach(function (t, j) { doc.text(doc.splitTextToSize(T(t), colW - 8)[0], x + 4, y0 + 7.5 + j * 5.6); });
    }
    var work = [];
    if (sm.item && D.calcItem(r.gs.st, sm.item.step.key).aid) work.push("Aide activée : " + D.calcStepLabel(sm.item.step));
    else if (sm.item) work.push("En cours : " + D.calcStepLabel(sm.item.step));
    ax.list.forEach(function (a) { if (a.v !== null && a.v < 100) work.push(a.name + " : " + a.txt.split(" · ")[0]); });
    if (!work.length) work.push("Rien de particulier.");
    var last = r.gs.gsh.slice(-20), okN = last.filter(function (x) { return x.ok; }).length;
    var act = ["Séries sur 7 jours : " + r.gsWeek, last.length ? "Dernières séries : " + okN + " réussies sur " + last.length : "Pas encore de série", r.idle === null ? "Pas encore d'activité" : "Dernière activité : " + whenTxt(r)];
    box(M, "À travailler", work.slice(0, 4)); box(M + colW + 6, "Activité", act);
    doc.setFontSize(7.5); doc.setTextColor(140);
    doc.text(T("zoodelecture.fr · 100 % = étapes attendues à cette date (semaine " + Math.round(ax.wk) + " sur " + P.YEAR_WEEKS + "). Une étape = séries réussies d'affilée, sans aide. Bord : 150 %."), M, 290);
  }
  function makeFiches(list, clsName, btn, file) {
    var C2 = ctx(); if (!C2.pdfMake || !list.length) return;
    var ref = null, refGs = null, date = Date.now();
    ref = window.ZooPeda.refOf(view.rows.filter(function (r) { return !r.inactive && !r.gs && !r.ce1; }).map(function (r) { return calcAxes(r, date).list; }));   /* sans les absents ni les extrêmes */
    var refCe1 = window.ZooPeda.refOf(view.rows.filter(function (r) { return !r.inactive && r.ce1; }).map(function (r) { return calcAxes(r, date).list; }));   /* élève moyen parmi ceux du parcours CE1 */
    refGs = window.ZooPeda.refOf(view.rows.filter(function (r) { return !r.inactive && r.gs; }).map(function (r) { return gsAxes(r, date).list; }));   /* élève moyen parmi ceux du parcours GS */
    C2.pdfMake({ btn: btn, msgId: "calcMsg", wait: "Création de la fiche…", file: file,
      title: list.length > 1 ? "Fiches de calcul de « " + clsName + " »" : "Fiche de calcul de " + list[0].s.nickname,
      ok: "📄 " + (list.length > 1 ? list.length + " fiches de suivi pour « " + clsName + " »" : "Fiche de suivi de " + list[0].s.nickname) + " : le PDF s’ouvre (sinon, regardez dans vos téléchargements).",
      build: function (doc) { list.forEach(function (r, i) { if (i) doc.addPage(); drawCalcFiche(doc, r, clsName, r.gs ? refGs : r.ce1 ? refCe1 : ref, date); }); } });
  }
  function statusTxt(e) { var s = E.status(e); return s === "mastered" ? "⭐ maîtrisé" : s === "done" ? "✓ réussi" : s === "todo" ? "🕒 à travailler" : "pas encore commencé"; }
  function detailGrid(lv, ce1, path) {
    var grid = el("div", "pd-grid");
    Object.keys(ALL).forEach(function (a) {
      var ids = stepsOf(a, ce1, path); if (!ids.length) return;
      ids = ids.slice(); var done = ids.filter(function (id) { return E.stepDone(lv, a, id); }), tot = Math.max(1, ids.length);
      var c = el("div", "pd-card"); c.appendChild(el("h5", "", ALL[a].icon + " " + ALL[a].title));
      var big = el("div", "pd-big", String(done.length)); big.appendChild(el("small", "", " / " + ids.length + " " + pl(ids.length, "étape réussie", "étapes réussies"))); c.appendChild(big);
      var bar = el("div", "pd-bar"), fill = el("i"); fill.style.width = Math.round(done.length * 100 / tot) + "%"; fill.style.background = "#2e9b91"; bar.appendChild(fill); c.appendChild(bar);
      var fast = null; done.forEach(function (id) { var an = E.animalOf(a, id); if (an && an.kmh != null && (!fast || an.kmh > fast.kmh)) fast = an; });
      c.appendChild(el("div", "pd-note", fast ? "🐾 Animal le plus rapide : " + fast.e + " " + fast.nom + " (environ " + String(fast.kmh).replace(".", ",") + " km/h)" : done.length ? "" : "Aucun animal éclos pour l’instant"));
      var ul = el("ul", "pd-list hidden");
      ids.forEach(function (id) {
        var e = lv[a + ":" + id], l = E.levelInfo(a, id), rv = a === MULT && !(e && e.ok >= 1) && E.multStepState(lv, id) === "played";
        var t = (e && e.ok && l.animal ? l.animal.e : rv ? "✓" : "🥚") + " " + l.label + " : " + (rv ? "révision faite" : statusTxt(e));
        if (e && e.q) t += " · " + e.r + " " + pl(e.r, "série", "séries") + " · " + Math.round(e.c * 100 / e.q) + " % du premier coup" + (a === "nombres" ? " · " + e.rp + " " + pl(e.rp, "réécoute", "réécoutes") : "") + " · " + e.h + " " + pl(e.h, "aide", "aides");
        ul.appendChild(el("li", "", t));
      });
      var more = el("button", "pd-more", "Voir le détail"); more.type = "button"; more.addEventListener("click", function () { var h = ul.classList.toggle("hidden"); more.textContent = h ? "Voir le détail" : "Masquer le détail"; });
      c.appendChild(more); c.appendChild(ul); grid.appendChild(c);
    });
    return grid;
  }
  function legend() {
    var d = el("details", "calc-legend"), sm = el("summary", "", "Ce que mesurent ces résultats"), dl = el("dl");
    [["Séries", "Nombre de séries terminées dans une étape."], ["Premier coup", "Part des questions réussies sans erreur : c’est l’indicateur principal."],
     ["Réécoutes", "Nombre de réécoutes d’un nombre dans ÉCOUTER : un repère, pas une note."], ["Aides", "Questions où l’élève a ouvert la bande des nombres (« Je m’aide »)."],
     ["Statut", "À travailler : séries faites, aucune réussie. Réussi : au moins une série au seuil réglé. Maîtrisé : au moins deux séries réussies."],
     ["Vitesse", "Aucune vitesse n’est notée en phase de découverte ; le temps de réponse n’est pas affiché."]]
      .forEach(function (r) { dl.appendChild(el("dt", "", r[0])); dl.appendChild(el("dd", "", r[1])); });
    d.appendChild(sm); d.appendChild(dl); return d;
  }

  /* ===== Réglages péda du calcul (enregistrement automatique, comme en lecture) ===== */
  /* l'éditeur du parcours était affiché dans Ma classe : on le remet à sa place (Pédagogie du Calcul) */
  function unmountPath(tab) {
    if (!regEl || !regEl.classList.contains("cv-embed")) return;
    regEl.classList.remove("cv-embed"); regEl.setAttribute("data-section", "calc-reglages"); if (tab !== "calc-reglages") regEl.classList.add("hidden");
    content.appendChild(regEl); embedClass = null; clear(regEl);
  }
  function renderSettings() {
    var box = $("#calcSettings"); clear(box);
    /* Accueil à tuiles, comme la Pédagogie de la Lecture (docs/pedagogie-calcul, lot A) : une vue à la fois (data-cv = home / contenu / prog / reussite), « ← Pédagogie » */
    var VIEWS = { contenu: "📚 Modifier le contenu des exercices", prog: "🔢 Ordonner la progression", parcours: "🔄 Paramétrer le Parcours élève", reussite: "🎯 Réussite d’une série" };
    var home = el("section", "peda-home cv-home"), h2 = el("h2", "", "🎓 Pédagogie "), doors = el("div", "peda-doors"), more = el("div", "peda-more");
    h2.appendChild(el("small", "", "Calcul · tout s’enregistre automatiquement")); home.appendChild(h2); home.appendChild(doors); home.appendChild(more);
    function door(view, ico, title, sub) {
      var b = el("button", "peda-door"), i = el("span", "pd-ico", ico); b.type = "button"; i.setAttribute("aria-hidden", "true");
      b.appendChild(i); b.appendChild(el("strong", "", title)); b.appendChild(el("small", "", sub)); b.addEventListener("click", function () { go(view); }); doors.appendChild(b);
    }
    door("contenu", "📚", "Modifier le contenu des exercices", "Les nombres à reconnaître et les calculs de chaque étape, à modifier case par case.");
    door("prog", "🔢", "Ordonner la progression", "Les étapes proposées en CP, en GS et en CE1.");
    /* critères de réussite : n° 4 de « Contenu des exercices », comme en Lecture (demandé par Gabriel le 08/12/2026 ; avant : une vue à part) */
    var bSucc = el("button", "secondary", "🎯 Critères de réussite"); bSucc.type = "button"; bSucc.addEventListener("click", function () { go("contenu"); setTimeout(function () { var c = $("#calcCrit"); if (c) c.scrollIntoView({ behavior: "smooth", block: "start" }); }, 60); }); more.appendChild(bSucc);
    var back = el("div", "peda-back cv-back"), bBack = el("button", "secondary", pBack || wantPath ? "← Retour au pilotage de la classe" : "← Pédagogie"), where = el("strong", "", ""); bBack.type = "button"; back.appendChild(bBack); back.appendChild(where);
    bBack.addEventListener("click", function () { if (fromFlow) { fromFlow = false; go("parcours"); } else if (pBack) { pBack = false; bProg.click(); window.scrollTo(0, 0); } else if (box.classList.contains("cv-embed")) go("home"); else backHome(); });
    box.appendChild(back); box.appendChild(home);
    var fromFlow = false;
    var go = function (view) { if (view !== "parcours") pBack = false; bBack.textContent = pBack ? "← Retour au pilotage de la classe" : "← Pédagogie"; box.setAttribute("data-cv", view); where.textContent = VIEWS[view] || ""; window.scrollTo(0, 0); };
    box.setAttribute("data-cv", "home");
    var content = el("div", "panel cv-body"), menu = el("div", "actions cv-menu");
    var st = el("span", "save-state", ""); st.id = "calcSave"; st.setAttribute("role", "status");
    var f = el("div", "calc-fields"); f.hidden = true;
    content.appendChild(menu); content.appendChild(st); content.appendChild(f); box.appendChild(content);
    rpc("lab_teacher_settings_get").then(function (s) {
      settings = s || {}; saved = JSON.stringify(settings);
      var q = el("input"), qd = el("div"), p = el("input"), pd = el("div"), vd = el("div"), v = el("input");
      q.type = "number"; q.id = "calcQ"; q.min = 5; q.max = 20; q.value = settings.questions || 10; p.type = "number"; p.id = "calcP"; p.min = 50; p.max = 100; p.value = settings.pass || 80; v.type = "checkbox"; v.id = "calcV"; v.checked = settings.voice !== false;
      var lq = el("label", "", "Nombre de questions par série (5 à 20)"); lq.setAttribute("for", "calcQ"); qd.appendChild(lq); qd.appendChild(q); f.appendChild(qd);
      var lp = el("label", "", "Une série est réussie à partir de … % de bonnes réponses du premier coup (50 à 100)"); lp.setAttribute("for", "calcP"); pd.appendChild(lp); pd.appendChild(p); f.appendChild(pd);
      var lv = el("label", "", ""); lv.style.display = "flex"; lv.style.gap = "8px"; lv.style.alignItems = "center"; v.style.width = v.style.height = "20px"; lv.appendChild(v); lv.appendChild(document.createTextNode("Lire automatiquement le nombre à voix haute (ÉCOUTER)")); vd.appendChild(lv); f.appendChild(vd);
      var boxes = {}, orders = {}, activities = {}, controls = {};
      /* Les choix s’insèrent dans l’ordre commun de la mission. */
      Object.keys(ACT).forEach(function (a) {
        var fs = el("fieldset"), lg = el("legend", "", ACT[a].icon + " " + ACT[a].title), on = enabled(a);
        fs.style.border = "0"; fs.style.padding = "0"; fs.style.margin = "0"; lg.style.fontWeight = "800"; fs.appendChild(lg);
        orders[a] = E.missionLevels(a); boxes[a] = {};
        orders[a].forEach(function (id) { boxes[a][id] = on.indexOf(id) >= 0; });
        f.appendChild(fs); activities[a]=fs; fs.hidden=true;
        var activity=el("button","secondary",ACT[a].icon+" "+ACT[a].title); activity.type="button";
        activity.setAttribute("aria-pressed","false"); controls[a]=activity; menu.appendChild(activity);
        activity.onclick=function () {
          f.hidden=false;note.hidden=true;detached.setAttribute("aria-expanded","false");
          Object.keys(activities).forEach(function (key) {
            activities[key].hidden=key!==a; controls[key].setAttribute("aria-pressed",String(key===a));
          });
        };
      });
      Object.keys(activities).forEach(function(a){
        var row=el("div","exercise-preview-actions cv-contenu"), select=el("select"), preview=el("button","","Visualiser");
        select.setAttribute("aria-label","Étape à visualiser"); preview.type="button";
        orders[a].forEach(function(id){
          var opt=el("option","",E.levelInfo(a,id).label);opt.value=id;select.appendChild(opt);
        });
        select.value=orders[a].filter(function(id){return boxes[a][id];})[0]||orders[a][0];
        preview.onclick=function(){window.ZooExercisePreview("labo-calcul.html",{act:a,id:select.value,settings:collect()});};
        row.appendChild(select);row.appendChild(preview);activities[a].appendChild(row);
      });
      /* Progressions (lot B) : quatre volets, un seul affiché (pv) — niveau du parcours (settings.tracks[élève].calcul), étapes du CP (settings.levels),
         parcours de GS (settings.gs.calcul, ZooPeda.gsCalcSettings), parcours de CE1 (settings.ce1.calcul, ZooPeda.ce1CalcSettings) */
      var PV = [["etapes", "🔢 Étapes du CP"], ["gs", "🧒 Parcours de GS"], ["ce1", "🎒 Parcours de CE1"]], pv = "etapes", pvMsg = "", pvClass = null, started = null;
      var tabs = el("div", "prog-tabs cv-prog"), pane = el("div", "cv-prog cv-pane"); tabs.setAttribute("role", "group"); tabs.setAttribute("aria-label", "Progressions");
      function paintProg() {
        clear(tabs); clear(pane);
        PV.forEach(function (t) { var b = el("button", "path-chip", t[1]); b.type = "button"; b.setAttribute("aria-pressed", String(pv === t[0])); b.addEventListener("click", function () { pv = t[0]; pvMsg = ""; paintProg(); }); tabs.appendChild(b); });
        if (pv === "etapes") paintSteps();
        else { var g = el("div", "gs-set"); pane.appendChild(g); var fn = window.ZooPeda && window.ZooPeda[pv === "gs" ? "gsCalcSettings" : "ce1CalcSettings"]; if (fn) fn(g); }
      }
      /* « Niveau du parcours » : volet de « Parcours des élèves » (demandé par Gabriel le 08/12/2026 ; avant : dans Progressions) */
      function paintLevels(pane, paintProg) {
        var C = ctx(), P = window.ZooPeda, me = C.currentUser;
        pane.appendChild(el("h2", "", "🎚️ Niveau du parcours"));
        pane.appendChild(el("p", "muted", "Le niveau que suit chaque élève en Calcul : GS (les premiers nombres), CP, CE1 (les nombres jusqu’à 1 000). Changer de niveau garde tous les résultats."));
        var mine = (C.allClasses || []).filter(function (c) { return !c.ghosted_at && me && c.teacher_id === me.id; });
        if (!mine.length) { pane.appendChild(el("p", "muted", "Créez d’abord une classe.")); return; }
        if (!mine.some(function (c) { return c.id === pvClass; })) pvClass = mine[0].id;
        var top = el("div", "path-top");
        mine.forEach(function (c) { var b = el("button", "path-chip", "Classe " + c.name); b.type = "button"; b.setAttribute("aria-pressed", String(c.id === pvClass)); b.addEventListener("click", function () { pvClass = c.id; pvMsg = ""; paintProg(); }); top.appendChild(b); });
        pane.appendChild(top);
        var kids = (C.allStudents || []).filter(function (x) { return x.class_id === pvClass && !x.ghosted_at; }).sort(function (a, b) { return String(a.nickname).localeCompare(b.nickname, "fr"); });
        if (!kids.length) { pane.appendChild(el("p", "muted", "Aucun élève dans cette classe.")); return; }
        var bulk = el("div", "prog-bulk"); bulk.appendChild(el("strong", "", "Toute la classe, en Calcul :"));
        [["gs", "GS"], ["cp", "CP"], ["ce1", "CE1"]].forEach(function (o) {
          var b = el("button", "secondary", o[1]); b.type = "button"; b.setAttribute("data-level", o[0]);
          b.addEventListener("click", function () {
            var T = window.pedaTracks || (window.pedaTracks = {});
            kids.forEach(function (x) { var tr = T[x.id] || {}; if (o[0] === "cp") delete tr.calcul; else tr.calcul = o[0]; if (Object.keys(tr).length) T[x.id] = tr; else delete T[x.id]; });
            if (C.queueSave) C.queueSave("pedaSave");
            pvMsg = "Toute la classe suit maintenant le parcours " + o[1] + " en Calcul. Les résultats sont tous gardés."; paintProg();
          });
          bulk.appendChild(b);
        });
        pane.appendChild(bulk);
        var note = el("p", "path-note", pvMsg); note.setAttribute("role", "status"); pane.appendChild(note);
        kids.forEach(function (x) { var r = el("div", "prog-kid"); r.appendChild(el("strong", "", x.nickname)); if (P && P.trackBox) r.appendChild(P.trackBox({ s: x }, function (text) { pvMsg = text; paintProg(); }, ["calcul"])); pane.appendChild(r); });
        pane.appendChild(el("p", "muted", "Les étapes de chaque niveau se règlent dans « Progressions » : « Étapes du CP », « Parcours de GS » et « Parcours de CE1 »."));
      }
      /* Étapes du CP : une seule liste dans l'ordre de la mission, rangée par palier de nombres ; « commencée » = au moins une série faite par un élève (lab_teacher_results) */
      function paintSteps() {
        pane.appendChild(el("h2", "", "🔢 Étapes du CP"));
        pane.appendChild(el("p", "muted", "Les étapes dans l’ordre de la mission, rangées par palier de nombres. Décochez une étape pour ne plus la proposer : les résultats déjà obtenus sont gardés, et vous pouvez la remettre quand vous voulez."));
        var count = el("p", "path-note", ""); count.setAttribute("role", "status"); pane.appendChild(count);
        function tell() { var n = 0, t = 0; Object.keys(boxes).forEach(function (a) { Object.keys(boxes[a]).forEach(function (id) { t++; if (boxes[a][id]) n++; }); }); count.textContent = n + " étapes proposées sur " + t + "."; }
        E.paliers().forEach(function (pal) {
          var grp = el("section", "cv-palier"), info = E.levelInfo("nombres", pal.id), list = el("ol", "calc-order");
          grp.appendChild(el("h3", "", "Palier : " + (info ? info.label.replace(/^Nombres de /, "") : pal.id)));
          pal.steps.forEach(function (st) {
            var a = st.act, id = st.id, lv2 = E.levelInfo(a, id); if (!lv2 || boxes[a][id] == null) return;
            var li = el("li", "calc-step cv-act-" + a), cb = el("input"), lab = el("label"), tag = el("span", "cv-tag", ACT[a].icon + " " + ACT[a].title);
            cb.type = "checkbox"; cb.value = id; cb.checked = !!boxes[a][id]; cb.disabled = E.isRequired(id);
            cb.addEventListener("change", function () { boxes[a][id] = cb.checked; li.classList.toggle("off", !cb.checked); tell(); queue({ target: cb }); });
            li.classList.toggle("off", !cb.checked);
            lab.appendChild(cb); lab.appendChild(tag); lab.appendChild(el("span", "cv-name", lv2.animal.e + " " + lv2.label));
            if (cb.disabled) lab.appendChild(el("small", "cv-req", "obligatoire"));
            var n = started && started[a + ":" + id]; if (n) { var k = el("small", "cv-seen", "🔒 commencée par " + n + " " + pl(n, "élève", "élèves")); k.title = "Si vous la retirez, les résultats de ces élèves sont gardés."; lab.appendChild(k); }
            li.appendChild(lab); list.appendChild(li);
          });
          if (list.firstChild) { grp.appendChild(list); pane.appendChild(grp); }
        });
        tell();
        pane.appendChild(el("p", "muted", "La mission alterne reconnaissance des nombres et calcul. Une première étoile ouvre la suite. Les paliers jusqu’à 5 et jusqu’à 10 font partie du parcours de tous les élèves. Les soustractions s’ouvrent après la reconnaissance des nombres jusqu’à 16. Si vous décochez une étape de reconnaissance, les calculs qui en dépendent attendront que les mêmes nombres soient validés dans une autre étape."));
        if (!started) rpc("lab_teacher_results").then(function (all) {
          started = {};
          (all || []).forEach(function (x) { var lv = (x.progress || {}).levels || {}; Object.keys(lv).forEach(function (k) { if (lv[k] && lv[k].r >= 1) started[k] = (started[k] || 0) + 1; }); });
          if (pv === "etapes" && box.getAttribute("data-cv") === "prog" && Object.keys(started).length) paintProg();
        }).catch(function () { started = {}; });
      }
      var detached=el("button","secondary","🎯 Exercices décrochés"), note=el("p","muted","Aucun exercice collectif de Calcul n’est disponible pour le moment.");
      detached.className += " cv-contenu"; note.className += " cv-contenu"; detached.type="button";detached.setAttribute("aria-expanded","false");note.hidden=true;
      detached.onclick=function(){
        note.hidden=!note.hidden;detached.setAttribute("aria-expanded",String(!note.hidden));
        f.hidden=true;Object.keys(controls).forEach(function(a){controls[a].setAttribute("aria-pressed","false");});
      };
      menu.appendChild(detached);content.appendChild(note);content.insertBefore(tabs, menu);content.appendChild(pane);
      /* ===== Contenu des exercices (lot D) : trois colonnes comme la Lecture (1 étape, 2 contenu en cases, 3 ce que voit l'élève).
         settings.calcItems["activité:étape"] (window.pedaCalcItems) = {nums:[…]} ou {calcs:["3+2"…]} ; une liste égale à celle du Zoo n'est pas gardée. ===== */
      var itemPane = el("div", "cv-contenu son-grid"), dSel = { act: "nombres", id: "n0" }, dMsg = ""; content.appendChild(itemPane);
      function itemsAll() { var I = window.pedaCalcItems; if (!I || typeof I !== "object") I = window.pedaCalcItems = {}; return I; }
      function dKey() { return dSel.act + ":" + dSel.id; }
      function dList(act, id) { var auto = E.autoItems(act, id), own = E.itemsClean(act, id, itemsAll()[act + ":" + id]), cur = own || auto; return { own: !!own, list: (act === "nombres" ? cur.nums : cur.calcs).slice(), auto: act === "nombres" ? auto.nums : auto.calcs }; }
      function dShow(act, v) { return act === "nombres" ? String(v) : String(v).replace("+", " + ").replace("-", " − "); }
      function dStore(list) {
        var act = dSel.act, k = dKey(), auto = E.autoItems(act, dSel.id), ref = act === "nombres" ? auto.nums : auto.calcs;
        if (!list.length || list.join() === ref.join()) delete itemsAll()[k]; else itemsAll()[k] = act === "nombres" ? { nums: list.slice() } : { calcs: list.slice() };
        if (ctx().queueSave) ctx().queueSave("pedaSave"); paintItems();
      }
      function paintChessItems(c2, c3) {
        var id = dSel.id, C = window.ZooChess, title = E.levelInfo("echecs", id).label, mid = el("div", "cvd-mid"), prev = el("div", "son-prev");
        if (!C) return;
        var own = C.cleanItems(id, itemsAll()[dKey()]), area = el("textarea", "son-text"), feedback = el("p", "path-note"), form = el("form", "chess-content-form");
        var examples = {traversee:"B3 -> B4\nA4 | C4\nD4 x E5\nF6 >> F8",reperage:"A1\nH8\nB4\nD5\nF2",placement:"tour\nfou\npion",tour:"A1 -> A4\nB1 x B5",fou:"C1 -> F4\nF1 x C4",dame:"D1 -> D5\nD4 x H8",roi:"E1 -> E2\nD4 x C5",pion:"E2 -> E4\nE4 x D5",cavalier:"B1 -> C3\nB1 x A3\nB1 >> D5"};
        var hint = id === "traversee" ? "Une situation par ligne : B3 -> B4 (un pas), A4 | C4 (A4 bloqué, C4 libre), D4 x E5 (prise), F6 >> F8 (deux tours jusqu’au bord). Le Zoo complète les types absents." : id === "reperage" ? "Ajoutez au moins 5 cases différentes, une par ligne (de A1 à H8). C3 reste réservée à l’exemple guidé." : id === "placement" ? "Écrivez un nom de pièce par ligne : tour, fou, dame, roi, pion, cavalier." : "Écrivez une situation par ligne : « A1 -> A4 » pour aller, « A1 x A4 » pour prendre. Ajoutez « ; B2 » à la fin pour placer une pièce alliée qui bloque le passage." + (id === "cavalier" ? " Pour un défi en deux sauts, utilisez « B1 >> D5 »." : "");
        mid.appendChild(el("h3", "", "♟️ " + title));
        mid.appendChild(el("p", "muted", own ? "Votre liste est utilisée pour les élèves qui font cette étape." : "Le Zoo génère les situations par défaut. Créez votre liste pour les remplacer."));
        mid.appendChild(el("p", "muted", hint));
        area.rows = 7; area.maxLength = 4000; area.placeholder = examples[id]; area.value = own ? own.chess.join("\n") : ""; area.setAttribute("aria-label", "Situations d’échecs");
        feedback.setAttribute("role", "status"); feedback.textContent = dMsg;
        var save = el("button", "primary", "Enregistrer les situations"), reset = el("button", "secondary", "↩ Revenir au contenu du Zoo");
        save.type = "submit"; reset.type = "button";
        form.appendChild(area); form.appendChild(save); form.appendChild(feedback);
        form.onsubmit = function (e) {
          e.preventDefault();
          var lines = area.value.split(/\n/).map(function (line) { return line.trim(); }).filter(Boolean);
          if (!lines.length) { feedback.textContent = "Ajoutez des situations ou utilisez « Revenir au contenu du Zoo »."; return; }
          var bad = lines.findIndex(function (line) { return !C.custom(id, line); });
          if (bad >= 0) { feedback.textContent = "Ligne " + (bad + 1) + " : case, pièce ou déplacement invalide. Vérifiez l’exemple."; return; }
          var cleaned = C.cleanItems(id, { chess: lines });
          if (!cleaned) { feedback.textContent = lines.length > 60 ? "60 situations au maximum." : "Ajoutez au moins 5 cases différentes."; return; }
          itemsAll()[dKey()] = cleaned;
          if (ctx().queueSave) ctx().queueSave("pedaSave"); dMsg = "Liste enregistrée dans vos réglages."; paintItems();
        };
        reset.onclick = function () { delete itemsAll()[dKey()]; if (ctx().queueSave) ctx().queueSave("pedaSave"); dMsg = "Le contenu par défaut du Zoo est rétabli."; paintItems(); };
        if (own) form.appendChild(reset);
        mid.appendChild(form); c2.appendChild(mid);
        prev.appendChild(el("h3", "", "Ce que voit l’élève"));
        var sample = el("div", "chess-content-preview"), other = el("button", "secondary", "🎲 Autre exemple"), tryB = el("button", "", "▶ Essayer l’exercice");
        other.type = tryB.type = "button";
        function redraw() {
          clear(sample);
          C.render(sample, C.round(id, own)[0], false, null, { locate: id === "reperage" });
          /* L’aperçu interactif complet se fait avec Essayer, sans compte élève. */
          sample.querySelectorAll("button").forEach(function (b) { b.disabled = true; });
        }
        other.onclick = redraw;
        tryB.onclick = function () { window.ZooExercisePreview("labo-calcul.html", { act: "echecs", id: id, settings: collect(), items: own }); };
        prev.appendChild(sample); prev.appendChild(other); prev.appendChild(tryB); c3.appendChild(prev); redraw();
      }
      /* ✖️ Tables de multiplication (CE1, 16/12/2026) : les questions de chaque étape suivent la table (CalcEngine.multRound : rien à saisir) ; on voit ce que
         l’élève aura, on l’essaie, et on choisit les tables proposées (settings.ce1.calcul.mult.tables, le même réglage que Progressions › CE1).
         « Toutes les tables » rétablit le programme du Zoo. */
      var MPART = { u: "Découverte très courte : multiplier par 1 ne change pas le nombre.",
        a: "La table dans l’ordre, première moitié : l’élève touche le résultat.",
        b: "La table dans l’ordre, deuxième moitié : l’élève touche le résultat.",
        c: "La table dans le désordre et dans les deux sens (2 × 7 et 7 × 2) : d’abord les calculs nouveaux ou fragiles, puis deux rappels de tables déjà vues.",
        d: "Le nombre qui manque, une fois à gauche, une fois à droite : … × 2 = 14, puis 2 × … = 14.",
        e: "Les deux nombres : l’élève retrouve la multiplication à partir du résultat. L’un des deux nombres est celui de la table ; les deux sens sont acceptés.",
        r: "Révision proposée quelques jours après la table : calculs mélangés de cette table et des tables déjà vues. Une seule série suffit pour continuer." };
      function multTablesPut(list) {   /* list = tables proposées (ordre validé) ; null = toutes */
        var c = window.pedaCe1Cfg || {}, k = Object.assign({}, ce1All() || {});
        if (list && list.length !== E.MULT.order.length) k.mult = { tables: list }; else delete k.mult;
        if (Object.keys(k).length) c.calcul = k; else delete c.calcul;
        window.pedaCe1Cfg = Object.keys(c).length ? c : undefined;
        if (ctx().queueSave) ctx().queueSave("pedaSave");
      }
      function paintMultItems(c2, c3) {
        var lv0 = E.levelInfo(MULT, dSel.id) || E.MULT.levels[0], t = lv0.table, on = E.multTables(multCfg()), mid = el("div", "cvd-mid cvd-mult");
        mid.appendChild(el("h3", "", "✖️ " + (t === 1 ? "Multiplier par 1" : "Table de " + t)));
        mid.appendChild(el("p", "muted", "Pour les élèves du parcours CE1, et en exercice donné à un élève. Les questions suivent la table : rien à saisir."));
        var steps = el("div", "calc-flow-controls"); steps.setAttribute("role", "group"); steps.setAttribute("aria-label", "Étapes de la table");
        E.multStepsOf(t).forEach(function (id) {
          var b = el("button", "path-chip", E.levelInfo(MULT, id).label.replace(/^Table de \d+ : /, "")); b.type = "button"; b.setAttribute("aria-pressed", String(id === lv0.id)); b.dataset.step = id;
          b.addEventListener("click", function () { dSel = { act: MULT, id: id }; dMsg = ""; paintItems(); }); steps.appendChild(b);
        });
        mid.appendChild(steps);
        mid.appendChild(el("p", "", MPART[lv0.part] || ""));
        var qs0 = E.multRound(lv0.id, null, Math.random, multCfg()), cases = el("div", "son-cases cvd-mult-qs");
        qs0.forEach(function (q) { var s = el("span", "son-case", q.text); if (q.bonus) s.title = "Rappel d’une table déjà vue (ne compte pas dans le score)"; cases.appendChild(s); });
        mid.appendChild(el("p", "muted", "Une série possible (" + qs0.length + " questions) :")); mid.appendChild(cases);
        var lab = el("label", "cvd-check"), cb = el("input"); cb.type = "checkbox"; cb.checked = on.indexOf(t) >= 0;
        cb.addEventListener("change", function () {
          multTablesPut(E.MULT.order.filter(function (n) { return n === t ? cb.checked : on.indexOf(n) >= 0; }));
          dMsg = cb.checked ? "Cette table est de nouveau proposée." : "Cette table n’est plus proposée. Ce que les élèves ont déjà réussi est gardé."; paintItems();
        });
        lab.appendChild(cb); lab.appendChild(document.createTextNode(" Proposer cette table aux élèves du parcours CE1")); mid.appendChild(lab);
        var msg = el("p", "path-note", dMsg); msg.setAttribute("role", "status"); mid.appendChild(msg);
        if (on.length !== E.MULT.order.length) {
          var rst = el("button", "secondary", "↩ Revenir à toutes les tables du Zoo"); rst.type = "button";
          rst.addEventListener("click", function () { multTablesPut(null); dMsg = "Les douze tables sont proposées."; paintItems(); }); mid.appendChild(rst);
        }
        mid.appendChild(el("p", "muted", "Séries courtes, sans chronomètre ; le seuil de réussite est celui de « Réussite d’une série ». Tout s’enregistre automatiquement."));
        c2.appendChild(mid);
        var prev = el("div", "son-prev"); prev.appendChild(el("h3", "", "Ce que voit l’élève"));
        function sample() {
          var qs = E.multRound(lv0.id, null, Math.random, multCfg()), q = qs[Math.floor(Math.random() * qs.length)], zone = el("div");
          zone.appendChild(el("p", "", "🔊 L’élève entend : « " + q.say + " »"));
          zone.appendChild(el("div", "cvd-q", q.text));
          if (q.choices) {
            var ch = el("div", "cvd-ch"); q.choices.forEach(function (c) { ch.appendChild(el("span", c === q.answer ? "ok" : "", String(c))); }); zone.appendChild(ch);
            zone.appendChild(el("p", "muted", "La bonne réponse est en vert (pas pour l’élève)."));
          } else if (q.type === "pair") zone.appendChild(el("p", "muted", "L’élève touche deux nombres. Réponses acceptées : " + q.a + " × " + q.b + (q.a !== q.b ? " ou " + q.b + " × " + q.a : "") + (q.table ? "" : ", ou toute autre multiplication juste") + "."));
          else zone.appendChild(el("p", "muted", "L’élève touche le nombre qui manque : " + q.answer + "."));
          return zone;
        }
        var zone = sample(); prev.appendChild(zone);
        var other = el("button", "secondary", "🎲 Autre exemple"), tryB = el("button", "", "▶ Essayer l’exercice"); other.type = tryB.type = "button";
        other.addEventListener("click", function () { var z = sample(); zone.replaceWith(z); zone = z; });
        tryB.addEventListener("click", function () { window.ZooExercisePreview("labo-calcul.html", { act: MULT, id: lv0.id, settings: collect(), mult: multCfg() }); });
        prev.appendChild(other); prev.appendChild(tryB); c3.appendChild(prev);
      }
      function paintItems() {
        clear(itemPane);
        var c1 = el("div", "son-col"), c2 = el("div", "son-col"), c3 = el("div", "son-col"), s1 = el("p", "son-step"), s2 = el("p", "son-step"), s3 = el("p", "son-step");
        [[s1, "1", "Choisissez l’étape"], [s2, "2", "Modifiez le contenu de l’exercice"], [s3, "3", "Vérifiez ce que voit l’élève"]].forEach(function (x) { x[0].appendChild(el("b", "", x[1])); x[0].appendChild(document.createTextNode(x[2])); });
        c1.appendChild(s1); c2.appendChild(s2); c3.appendChild(s3); itemPane.appendChild(c1); itemPane.appendChild(c2); itemPane.appendChild(c3);
        var crit = el("div", "cvd-crit"), s4 = el("p", "son-step"), cb = el("div", "cvd-mid calc-fields"); crit.id = "calcCrit";
        s4.appendChild(el("b", "", "4")); s4.appendChild(document.createTextNode("Réglez les critères de réussite")); s4.appendChild(el("small", "", " (les mêmes pour toutes les étapes)"));
        cb.appendChild(qd); cb.appendChild(pd); cb.appendChild(vd); crit.appendChild(s4); crit.appendChild(cb); itemPane.appendChild(crit);
        var lst = el("div", "cvd-list"); lst.setAttribute("role", "listbox"); lst.setAttribute("aria-label", "Étapes du Calcul");
        E.paliers().forEach(function (pal) {
          var info = E.levelInfo("nombres", pal.id); lst.appendChild(el("h4", "", "Palier " + (info ? info.label.replace(/^Nombres de /, "") : pal.id)));
          pal.steps.forEach(function (stp) {
            var lv = E.levelInfo(stp.act, stp.id); if (!lv) return;
            var b = el("button", "cvd-item"), on = stp.act === dSel.act && stp.id === dSel.id; b.type = "button"; b.setAttribute("role", "option"); b.setAttribute("aria-selected", String(on));
            b.appendChild(document.createTextNode(ACT[stp.act].icon)); b.appendChild(el("span", "", lv.label)); if (itemsAll()[stp.act + ":" + stp.id]) { var pen = el("i", "", "✏️"); pen.title = "Contenu modifié"; b.appendChild(pen); }
            b.addEventListener("click", function () { dSel = { act: stp.act, id: stp.id }; dMsg = ""; paintItems(); });
            lst.appendChild(b);
          });
        });
        lst.appendChild(el("h4", "", "♟️ J’apprends les échecs"));
        E.XLEVELS.echecs.forEach(function (lv) {
          var b = el("button", "cvd-item", lv.label); b.type = "button"; b.setAttribute("role", "option");
          b.setAttribute("aria-selected", String(dSel.act === "echecs" && dSel.id === lv.id));
          if (itemsAll()["echecs:" + lv.id]) { var pen = el("i", "", "✏️"); pen.title = "Contenu modifié"; b.appendChild(pen); }
          b.onclick = function () { dSel = { act: "echecs", id: lv.id }; dMsg = ""; paintItems(); }; lst.appendChild(b);
        });
        lst.appendChild(el("h4", "", "✖️ Tables de multiplication (CE1)"));
        var tOn = E.multTables(multCfg()), tSel = dSel.act === MULT ? (E.levelInfo(MULT, dSel.id) || {}).table : null;
        E.MULT.order.forEach(function (t) {
          var b = el("button", "cvd-item"), off = tOn.indexOf(t) < 0; b.type = "button"; b.setAttribute("role", "option"); b.setAttribute("aria-selected", String(tSel === t)); b.dataset.table = String(t);
          b.appendChild(document.createTextNode("✖️")); b.appendChild(el("span", "", (t === 1 ? "Multiplier par 1" : "Table de " + t) + (off ? " (non proposée)" : "")));
          b.addEventListener("click", function () { dSel = { act: MULT, id: E.multStepsOf(t)[0] }; dMsg = ""; paintItems(); });
          lst.appendChild(b);
        });
        c1.appendChild(lst);
        if (dSel.act === "echecs") { paintChessItems(c2, c3); return; }
        if (dSel.act === MULT) { paintMultItems(c2, c3); return; }
        var act = dSel.act, lv0 = E.levelInfo(act, dSel.id), d = dList(act, dSel.id), list = d.list, mid = el("div", "cvd-mid");
        mid.appendChild(el("h3", "", ACT[act].icon + " " + lv0.label));
        mid.appendChild(el("p", "muted", act === "nombres" ? "Les nombres que l’élève doit reconnaître à l’oreille." : lv0.hole ? "Les calculs à trou : « 3 + 7 » est montré « 3 + ? = 10 »." : "Les calculs proposés à l’élève."));
        mid.appendChild(el("p", "muted", d.own ? "✏️ Votre liste : le Zoo tire les questions dans ces cases seulement." : act === "nombres" ? "Liste du Zoo. Touchez une case pour la modifier, videz-la pour la retirer, « + » pour ajouter." : "Liste du Zoo (" + list.length + " calculs de ce type, tirés au hasard). Touchez une case pour la modifier, videz-la pour la retirer, « + » pour ajouter."));
        var cases = el("div", "son-cases");
        function edit(i, at) {
          var inp = el("input", "cvd-in"), done = false; inp.type = "text"; inp.value = i === null ? "" : dShow(act, list[i]); inp.setAttribute("inputmode", act === "nombres" ? "numeric" : "text"); inp.setAttribute("aria-label", i === null ? "Nouvelle case" : "Modifier la case");
          function end(again) {
            if (done) return; done = true;
            var parts = inp.value.replace(/\s*([+\-−])\s*/g, "$1").split(/[\s,;\/]+/).filter(Boolean), next = list.slice(), bad = [];
            if (i !== null) next.splice(i, 1);
            var add = [];
            parts.forEach(function (t) {
              var ok = act === "nombres" ? E.itemsClean(act, dSel.id, { nums: [t] }) : E.itemsClean(act, dSel.id, { calcs: [t] });
              if (!ok) { bad.push(t); return; } var v = act === "nombres" ? ok.nums[0] : ok.calcs[0]; if (next.indexOf(v) < 0 && add.indexOf(v) < 0) add.push(v);
            });
            if (i === null) next = next.concat(add); else Array.prototype.splice.apply(next, [i, 0].concat(add));
            dMsg = bad.length ? "Pas compris : " + bad.join(", ") + ". " + (act === "nombres" ? "Écrivez un nombre de 0 à 100." : act === "addition" ? "Écrivez une addition comme 3 + 2." : "Écrivez une soustraction comme 9 − 4.") : !next.length ? "Liste vide : le Zoo reprend sa liste." : "";
            if (next.length > 60) { next = next.slice(0, 60); dMsg = "60 cases au plus."; }
            if (next.join() === list.join()) { paintItems(); return; }
            dStore(next);
            if (again && add.length && i === null) { var plus = itemPane.querySelector(".son-add"); if (plus) plus.click(); }
          }
          inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); end(true); } else if (e.key === "Escape") { done = true; paintItems(); } });
          inp.addEventListener("blur", function () { end(false); });
          at.replaceWith(inp); inp.focus(); inp.select();
        }
        list.forEach(function (v, i) { var b = el("button", "son-case", dShow(act, v)); b.type = "button"; b.title = "Toucher pour modifier ; vider pour retirer"; b.addEventListener("click", function () { edit(i, b); }); cases.appendChild(b); });
        var plusB = el("button", "son-case son-add", "+"); plusB.type = "button"; plusB.title = "Ajouter une case"; plusB.setAttribute("aria-label", "Ajouter une case"); plusB.addEventListener("click", function () { edit(null, plusB); }); cases.appendChild(plusB);
        mid.appendChild(cases);
        var msg = el("p", "path-note", dMsg); msg.setAttribute("role", "status"); mid.appendChild(msg);
        if (d.own) { var rst = el("button", "secondary", "↩ Revenir à la liste du Zoo"); rst.type = "button"; rst.addEventListener("click", function () { dMsg = ""; delete itemsAll()[dKey()]; if (ctx().queueSave) ctx().queueSave("pedaSave"); paintItems(); }); mid.appendChild(rst); }
        mid.appendChild(el("p", "muted", "Le nombre de questions et le seuil de réussite se règlent dans « Réussite d’une série ». Tout s’enregistre automatiquement."));
        c2.appendChild(mid);
        var prev = el("div", "son-prev"), own = itemsAll()[dKey()]; prev.appendChild(el("h3", "", "Ce que voit l’élève"));
        function sample() {
          var q = E.makeRound(act, dSel.id, 1, null, own)[0], zone = el("div");
          zone.appendChild(el("p", "", act === "nombres" ? "🔊 L’élève entend : « " + q.say + " »" : "L’élève lit :"));
          if (act !== "nombres") zone.appendChild(el("div", "cvd-q", q.text));
          var ch = el("div", "cvd-ch"); q.choices.forEach(function (c) { ch.appendChild(el("span", c === q.answer ? "ok" : "", String(c))); }); zone.appendChild(ch);
          zone.appendChild(el("p", "muted", "La bonne réponse est en vert (pas pour l’élève)."));
          return zone;
        }
        var zone = sample(); prev.appendChild(zone);
        var other = el("button", "secondary", "🎲 Autre exemple"), tryB = el("button", "", "▶ Essayer l’exercice"); other.type = tryB.type = "button";
        other.addEventListener("click", function () { var z = sample(); zone.replaceWith(z); zone = z; });
        tryB.addEventListener("click", function () { window.ZooExercisePreview("labo-calcul.html", { act: act, id: dSel.id, settings: collect(), items: own }); });
        prev.appendChild(other); prev.appendChild(tryB); c3.appendChild(prev);
        /* activités ajoutées au parcours (Je résous, Je compare, Je place) : niveaux allumés, questions par série, erreurs permises, « Essayer » (cartes d'enseignants.html, réglage settings.xact) */
        if (window.ZooXactCards) {
          var xb = el("div", "cvd-xact"); xb.style.gridColumn = "1 / -1";
          xb.appendChild(el("h3", "", "🎯 Activités ajoutées au parcours : Je résous, Je compare, Je place"));
          xb.appendChild(el("p", "muted", "Elles s’ajoutent avec les boutons « + » dans Ma classe → Pilotage du parcours MATH. L’élève garde le même niveau tant que sa série n’est pas réussie. Chaque niveau réussi fait éclore un animal."));
          window.ZooXactCards(xb, true, paintItems); itemPane.appendChild(xb);
        }
      }
      itemPane.addEventListener("change", function (e) { if (e.target === q || e.target === p || e.target === v) queue(e); });
      itemPane.addEventListener("input", function (e) { if (e.target === q || e.target === p) queue(e); });
      window.CalcTeacher.itemsChanged = function () { if (box.isConnected && box.getAttribute("data-cv") === "contenu") paintItems(); };
      /* ===== Parcours des élèves (lot C) : la « boucle par palier ». settings.calcPaths (window.pedaCalcPaths) = {classes:{id:{steps, all}}, students:{…}},
         steps = activités allumées dans l'ordre, all = ordre d'affichage des trois blocs (les éteints gardent leur place). Enregistré avec les réglages de lecture (queueSave). ===== */
      var PA = E.PATH_ACTS, PX = E.PATH_EXTRA, PNAME = { echecs: "♟️ J’apprends les échecs", nombres: "👂 Écouter", addition: "➕ Addition", soustraction: "➖ Soustraction", resous: "🧩 Je résous", compare: "⚖️ Je compare", place: "📏 Je place", cubes: "🧊 Je lis les cubes", voisin: "👫 Je trouve le voisin", dizaines: "🔟 Je décompose", doigts: "🖐️ Je reconnais un nombre sur les doigts", mult: "✖️ Multiplication (CE1)" }, PPLAIN = { echecs: "J’apprends les échecs", nombres: "Écouter", addition: "Addition", soustraction: "Soustraction", resous: "Je résous", compare: "Je compare", place: "Je place", cubes: "Je lis les cubes", voisin: "Je trouve le voisin", dizaines: "Je décompose", doigts: "Je reconnais un nombre sur les doigts", mult: "Multiplication" };
      /* « mult » = tables de multiplication : le bloc ne joue que pour les élèves du parcours CE1 (les autres le passent). Sans parcours réglé, un élève de CE1 suit
         les nombres et les tables (CE1DEF) ; dans un parcours réglé, les tables ne sont proposées que si le bloc y est. */
      var CE1DEF = ["nombres", MULT];
      var PMODELS = [["Complet", PA.slice()], ["Nombres seuls", ["nombres"]], ["Sans soustraction", ["nombres", "addition"]], ["Nombres et tables (CE1)", CE1DEF.slice()]];
      function pUsual(id) { return track(id) === "ce1" ? CE1DEF.slice() : ["nombres"]; }   /* programme d’un élève de GS ou de CE1 quand rien n’est réglé pour sa classe */
      /* parcours habituel d’une classe, tel que l’éditeur le montre quand rien n’est enregistré : celui du CP ; classe de CE1 seule : les nombres
         et les tables (CE1DEF) ; classe CP-CE1 : celui du CP plus le bloc des tables (ignoré par les élèves de CP et de GS).
         Ainsi le bloc des tables se voit, le retirer enregistre un parcours de classe sans tables, le remettre revient au parcours habituel.
         Un parcours de classe enregistré vaut pour tous ses élèves (docs/parcours-communs) : dans une classe CP-CE1, retirer les tables
         donne aussi « Addition » et « Soustraction » aux élèves de CE1 ; pour leur retirer seulement les tables : Progressions › CE1. */
      function pClassCe1(cid) { return (ctx().allStudents || []).some(function (x) { return x.class_id === cid && !x.ghosted_at && track(x.id) === "ce1"; }); }
      function pClassUsual(cid) { return classUsual(cid); }
      var pathPane = el("div", "cv-parcours"), pClass = null, pKid = null, pLock = null, pNote = "", pView = "acts", pPreviewGrade = "cp", pFlowKey = "", pFlowBand = null, pFlowAct = ""; content.appendChild(pathPane);
      function pTabs() {
        var t = el("div", "prog-tabs"); t.setAttribute("role", "group"); t.setAttribute("aria-label", "Parcours des élèves");
        [["acts", "🧭 Activités du parcours"], ["niveau", "🎚️ Niveau du parcours"]].forEach(function (x) { var b = el("button", "path-chip", x[1]); b.type = "button"; b.setAttribute("aria-pressed", String(pView === x[0])); b.addEventListener("click", function () { pView = x[0]; pNote = ""; pvMsg = ""; paintPath(); }); t.appendChild(b); });
        return t;
      }
      function paths() { var P = window.pedaCalcPaths; if (!P || !P.classes || !P.students) P = window.pedaCalcPaths = { classes: {}, students: {} }; return P; }
      /* élève de CP ou de GS : le bloc des tables ne le concerne pas (CalcEngine.pathFor l’ignore pour eux) ; il n’apparaît pas dans son parcours.
         Un parcours qui n’avait que les tables redevient, comme chez l’élève, le programme habituel de son niveau (GS : les nombres ; CP : le parcours complet). */
      function pNoMult(e, id) {
        var steps = e.steps.filter(function (a) { return a !== MULT; }), all = e.all.filter(function (a) { return a !== MULT; });
        if (!steps.length) { var base = id && track(id) === "gs" ? pUsual(id) : PA.slice(), rest = all; steps = base.slice(); all = base.concat(PA.filter(function (a) { return base.indexOf(a) < 0; }), rest.filter(function (a) { return PA.indexOf(a) < 0 && base.indexOf(a) < 0; })); }
        return { steps: steps, all: all, chess: e.chess };
      }
      function pEntry(group, id) {
        var e = pEntryOf(group, id);
        /* élève de CP avec un parcours À LUI qui porte les tables : il les garde (tables en parallèle, CalcEngine.pathFor › cpMult) */
        if (group === "students" && track(id) === "cp" && paths().students[id] && e.steps.indexOf(MULT) >= 0 && e.steps.length > 1) return e;
        return group === "students" && track(id) !== "ce1" && (e.steps.indexOf(MULT) >= 0 || e.all.indexOf(MULT) >= 0) ? pNoMult(e, id) : e;
      }
      function pEntryOf(group, id) {
        var e = paths()[group][id]; if (e) return { steps: e.steps.slice(), all: e.all.slice(), chess: E.chessClean(e.chess, e.chessV === 2) };
        if (group === "students") {
          var st = (ctx().allStudents || []).filter(function (x) { return x.id === id; })[0];
          if (st) {
            if (!paths().classes[st.class_id] && track(id) !== "cp") { var us = pUsual(id); return { steps: us, all: us.concat(PA.filter(function (a) { return us.indexOf(a) < 0; })), chess: E.chessClean() }; }
            return pEntry("classes", st.class_id);
          }
        }
        var dflt = group === "classes" ? pClassUsual(id) : PA.slice();
        return { steps: dflt, all: dflt.concat(PA.filter(function (a) { return dflt.indexOf(a) < 0; })), chess: E.chessClean() };
      }
      function pModels(ce1) { return PMODELS.filter(function (m) { return ce1 || m[1].indexOf(MULT) < 0; }).map(function (m) { return m[0] === "Complet" && ce1 ? [m[0], PA.concat([MULT])] : m; }); }
      function pLabel(steps, ce1) {   /* ce1 : élève de CE1 (son « Complet » comprend les tables) ; sinon le bloc des tables, ignoré, n’est pas nommé */
        if (!ce1) steps = steps.filter(function (a) { return a !== MULT; });
        if (!steps.length) return "programme habituel de son niveau";
        var m = pModels(ce1).filter(function (x) { return x[1].join() === steps.join(); })[0]; if (m) return "modèle « " + m[0] + " »";
        var off = (ce1 ? PA.concat([MULT]) : PA).filter(function (a) { return steps.indexOf(a) < 0; });
        return steps.map(function (a) { return PPLAIN[a]; }).join(" › ") + (off.length ? " (sans " + off.map(function (a) { return PPLAIN[a]; }).join(", ") + ")" : "");
      }
      function pStore(group, id, all, on, chess) {
        /* parcours d'un élève ouvert depuis sa fiche (pLock) : on n'écrit que pour cet élève, jamais pour la classe ni pour un autre */
        if (pLock && (group !== "students" || id !== pLock)) { pNote = "Rien n’a été enregistré : ce parcours ne concerne que l’élève choisi."; paintPath(); return; }
        chess = E.chessClean(chess || pEntry(group, id).chess, true);
        pNote = "";
        if (on.indexOf("nombres") >= 0 && all.indexOf("nombres") > 0) { all.splice(all.indexOf("nombres"), 1); all.unshift("nombres"); pNote = "« Écouter » reste en premier : un calcul attend que ses nombres soient reconnus."; }
        var steps = all.filter(function (a) { return on.indexOf(a) >= 0; });
        /* une classe revenue à l'ordre habituel, un élève revenu au parcours de sa classe : plus rien à garder */
        var st = group === "students" ? (ctx().allStudents || []).filter(function (x) { return x.id === id; })[0] : null, ref = st ? (!paths().classes[st.class_id] && track(id) !== "cp" ? { steps: pUsual(id), all: pUsual(id), chess: E.chessClean() } : pEntry("classes", st.class_id)) : { steps: pClassUsual(id), chess: E.chessClean() };
        /* élève de CP ou de GS : comparé sans le bloc des tables (sinon un parcours à lui, inutile, apparaîtrait) */
        /* exception : un élève de CP qui reçoit les tables EN PARALLÈLE les garde dans son parcours à lui (CalcEngine.pathFor › cpMult) */
        var keepSide = !!st && track(id) === "cp" && steps.indexOf(MULT) >= 0 && steps.length > 1;
        if (st && track(id) !== "ce1") { ref = pNoMult(ref, id); if (!keepSide) { var lean = pNoMult({ steps: steps, all: all, chess: chess }, id); steps = lean.steps; all = lean.all; } }
        if (steps.join() === ref.steps.join() && (steps.indexOf("echecs") < 0 || chess.join() === ref.chess.join())) delete paths()[group][id];
        else { paths()[group][id] = { steps: steps, all: all.slice() }; if (steps.indexOf("echecs") >= 0) { paths()[group][id].chess = chess; paths()[group][id].chessV = 2; } }
        if (ctx().queueSave) ctx().queueSave("pedaSave"); paintPath();
      }
      function paintPath() {
        clear(pathPane); if (pLock) pView = "acts"; else pathPane.appendChild(pTabs());
        if (pView === "niveau") { var lvl = el("div", "cv-pane"); pathPane.appendChild(lvl); paintLevels(lvl, paintPath); return; }
        var C = ctx(), me = C.currentUser, mine = (C.allClasses || []).filter(function (c) { return !c.ghosted_at && me && c.teacher_id === me.id; });
        pathPane.appendChild(el("p", "muted", "Réglez la boucle d’activités, puis suivez le lionceau à travers les paliers du niveau choisi."));
        if (!mine.length) { pathPane.appendChild(el("p", "muted", "Créez d’abord une classe.")); return; }
        if (pLock) {   /* élève verrouillé : il doit exister, être actif et dans une de ses classes ; sinon rien à modifier, aucun repli sur la classe */
          var lst = (C.allStudents || []).filter(function (x) { return x.id === pLock; })[0];
          if (!lst || lst.ghosted_at || !mine.some(function (c) { return c.id === lst.class_id; })) { var gone = el("p", "msg err", "Cet élève n’est plus disponible : son parcours ne peut pas être modifié ici."); gone.setAttribute("role", "alert"); pathPane.appendChild(gone); return; }
          pClass = lst.class_id; pKid = lst.id;
        }
        if (!mine.some(function (c) { return c.id === pClass; })) { pClass = mine[0].id; pKid = null; }
        var kids = (C.allStudents || []).filter(function (x) { return x.class_id === pClass && !x.ghosted_at; }).sort(function (a, b) { return String(a.nickname).localeCompare(b.nickname, "fr"); });
        var kid = pKid && kids.filter(function (x) { return x.id === pKid; })[0]; if (!kid) pKid = null;
        var top = el("div", "path-top");
        if (!pLock) mine.forEach(function (c) { var b = el("button", "path-chip", "Classe " + c.name); b.type = "button"; b.setAttribute("aria-pressed", String(c.id === pClass && !kid)); b.addEventListener("click", function () { pClass = c.id; pKid = null; pNote = ""; paintPath(); }); top.appendChild(b); });
        if (kids.length && !pLock) {
          var sel = el("select", "path-kidsel" + (kid ? " on" : "")), o0 = el("option", "", "Un élève…"); o0.value = ""; sel.appendChild(o0); sel.setAttribute("aria-label", "Régler le parcours d’un élève");
          kids.forEach(function (x) { var o = el("option", "", x.nickname + (paths().students[x.id] ? " ★" : "")); o.value = x.id; sel.appendChild(o); });
          sel.value = kid ? kid.id : ""; sel.addEventListener("change", function () { pKid = sel.value || null; pNote = ""; paintPath(); }); top.appendChild(sel);
        }
        pathPane.appendChild(top);
        var group = kid ? "students" : "classes", id = kid ? kid.id : pClass, cur = pEntry(group, id), all = cur.all, on = cur.steps;
        if (kid) {
          var own = !!paths().students[kid.id], who = el("div", "path-who"); who.appendChild(el("strong", "", "Parcours de " + kid.nickname));
          who.appendChild(el("span", "", own ? "Un parcours à lui : il ne suit plus celui de la classe." : "Il suit le parcours de la classe. Changez un bloc pour lui donner un parcours à lui."));
          if (own) { var bk = el("button", "secondary", "↩ Revenir au parcours de la classe"); bk.type = "button"; bk.addEventListener("click", function () { delete paths().students[kid.id]; pNote = ""; if (C.queueSave) C.queueSave("pedaSave"); paintPath(); }); who.appendChild(bk); }
          pathPane.appendChild(who);
        }
        var models = el("div", "path-top"); models.appendChild(el("span", "path-lab", "Modèles :"));
        var ce1Here = kid ? track(kid.id) === "ce1" : pClassCe1(id);   /* les tables ne sont proposées que pour un élève de CE1 ou une classe qui en a */
        var cpSide = !!kid && track(kid.id) === "cp", multHere = ce1Here || cpSide;   /* … ou, en parallèle, pour UN élève de CP (jamais pour toute une classe de CP) */
        pModels(ce1Here).forEach(function (m) { var b = el("button", "path-chip", m[0]); b.type = "button"; b.setAttribute("aria-pressed", String(m[1].join() === on.join())); b.addEventListener("click", function () { pStore(group, id, m[1].concat(PA.filter(function (a) { return m[1].indexOf(a) < 0; })), m[1].slice()); }); models.appendChild(b); });
        pathPane.appendChild(models);
        if (!kid && ce1Here) pathPane.appendChild(el("p", "muted path-all", "Ce parcours vaut pour tous les élèves de la classe. Pour choisir seulement les tables du CE1 : Progressions › CE1."));
        /* L’éditeur utilise les vrais réglages, tandis que le lionceau suit une simulation qui n’écrit aucun résultat. */
        var previewGrade = kid ? track(kid.id) : pPreviewGrade, timer = null, index = -1, selectedBand = 0, waitStart = true;
        var flowKey = [group, id, previewGrade].join(":");
        if (pFlowKey !== flowKey) { pFlowKey = flowKey; pFlowBand = null; pFlowAct = ""; }
        var selectedAct = on.indexOf(pFlowAct) >= 0 ? pFlowAct : "";
        var ui = el("div", "calc-flow"), trackBox = el("div", "path-box calc-flow-track"), boards = el("div", "calc-flow-rail");
        var progression = el("div", "path-box calc-flow-progression"), controlsFlow = el("div", "calc-flow-controls"), palier = el("select", "path-kidsel");
        var kidBox = el("div", "path-kid"), prev = el("div", "path-box path-prev calc-flow-preview"), caption = el("p", "muted"), title = el("p"), current = el("div", "pk-step go");
        var more = el("div", "path-box calc-flow-more"), cards = {}, lens = el("div", "path-box calc-flow-detail");
        function button(label, fn, cls) { var b = el("button", cls || "path-chip", label); b.type = "button"; b.addEventListener("click", fn); return b; }
        var play = button("▶ Voir comme un élève", function () { if (timer) { stop(); return; } if (waitStart || index < 0 || index >= seq.length - 1) { if (!waitStart && index === seq.length-1) resetFromBand(); advance(); } if (seq.length > 1 && index < seq.length - 1) { play.textContent = "Ⅱ Pause"; timer = setInterval(function () { if (document.hidden || !ui.isConnected || !ui.getClientRects().length) stop(); else advance(); }, 1450); } });
        var next = button("Un pas", function () { stop(); advance(); });
        var reset = button("↶ Rejouer", function () { stop(); resetFromBand(); paint(true); });
        function stop() { if (timer) clearInterval(timer); timer = null; play.textContent = "▶ Voir comme un élève"; }
        function resetFromBand() { index = seq.findIndex(function (st) { return bandOf(st) === selectedBand; }) - 1; waitStart = true; }
        function advance() { waitStart = false; if (seq.length && index < seq.length - 1) { index++; paint(); } if (index >= seq.length - 1) stop(); }
        function move(a, to) {
          var i = on.indexOf(a); if (to < 0 || to >= on.length || to === i) return;
          stop(); var ordered = on.slice(); ordered.splice(i, 1); ordered.splice(to, 0, a);
          var pos = 0; pStore(group, id, all.map(function (x) { return on.indexOf(x) >= 0 ? ordered[pos++] : x; }), ordered);
        }
        var savedPath = E.pathFor(paths(), kid && kid.id, pClass, previewGrade !== "cp");
        /* élève de CP avec les tables en parallèle : même parcours que chez lui (sans ses boucles par palier, comme le reste de cet aperçu), suivi depuis le premier palier */
        var sidePath = cpSide && previewGrade === "cp" ? E.pathFor({ classes: paths().classes, students: paths().students, perPass: paths().perPass }, kid.id, pClass, false, "cp") : null;
        if (sidePath && sidePath.cpMult) { savedPath = sidePath; savedPath.mcfg = multCfg(); savedPath.pp = { on: true, from: E.paliers()[0].id, pass: {}, loop: {} }; } else sidePath = null;
        if (savedPath && previewGrade === "gs" && savedPath.indexOf(MULT) >= 0) { var sChess = savedPath.chess; savedPath = savedPath.filter(function (a) { return a !== MULT; }); if (!savedPath.length) savedPath = null; else if (sChess) savedPath.chess = sChess; }   /* GS : les tables sont passées, comme chez l’élève */
        var seq = rowSteps(previewGrade, savedPath), cpBands = E.paliers(), native = nativeSteps(previewGrade), bands = [];
        if (previewGrade === "cp") {
          var results = {}, simulated = [];
          for (var i = 0; i < seq.length + (sidePath ? 120 : 0); i++) {
            var step = E.mission(settings.levels, results, savedPath, window.pedaXact).next;
            if (!step) break;
            simulated.push(step); results[step.act + ":" + step.id] = {ok:1};
            if (step.suite) break;   /* la suite des tables (« à poursuivre ») : une seule étape montrée */
            if (step.pass && window.ZooProg) window.ZooProg.passAdd(savedPath.pp, step.pass.key, savedPath.per, E.multSide(results, savedPath).left);
          }
          seq = simulated;
        }
        if (previewGrade === "gs" && !savedPath) seq.unshift({act:"gs", id:"comptine", label:"La comptine des nombres"});
        function bandOf(st) {
          if (st.act === "echecs" || st.id === "comptine") return 0;
          if (st.side) return st.pass ? Math.max(0, cpBands.findIndex(function (p) { return p.id === st.pass.key; })) : cpBands.length - 1;   /* tables en parallèle : le palier du passage */
          var n = native.findIndex(function (x) { return x.act === st.act && x.id === st.id; });
          if (n >= 0) return native[n].band == null ? n : native[n].band;
          var cpb = E.XLEVELS[st.act] ? E.xPalier(E.levelInfo(st.act, st.id).cap) : Math.max(0, cpBands.findIndex(function (p) { return p.steps.some(function (x) { return x.act === st.act && x.id === st.id; }); }));
          return previewGrade === "gs" && E.gsBand ? E.gsBand(E.levelInfo(st.act, st.id), cpb) : cpb;   /* GS : le palier dont l’élève connaît déjà les nombres (CalcEngine.gsBand) */
        }
        function stageLabel(st) { return st.act === "gs" ? st.label : E.levelInfo(st.act, st.id).label; }
        function actOf(st) { return st.act === "gs" ? (savedPath && !savedPath.plain && st.slot) || "nombres" : st.act; }   /* GS, parcours réglé : les doigts ont leur bloc */
        function bandLabel(b) {
          if (previewGrade === "gs") return "GS · Palier " + (b + 1);
          if (previewGrade === "ce1") {   /* un palier du CE1 = une étape de nombres et sa table de multiplication */
            var nb = native.filter(function (x) { return x.band === b; }), num = nb.filter(function (x) { return x.act === "nombres"; })[0], tb = nb.filter(function (x) { return x.act === MULT; })[0];
            var t1 = num ? E.levelInfo("nombres", num.id).label : "", t2 = tb ? "table de " + E.levelInfo(MULT, tb.id).table : "";
            return (t1 + (t1 && t2 ? " · " : "") + t2) || "Palier " + (b + 1);
          }
          var info = cpBands[b] && E.levelInfo("nombres", cpBands[b].id);
          return info ? info.label : "Palier " + (b + 1);
        }
        seq.forEach(function (st) { var band = bandOf(st); if (bands.indexOf(band) < 0) bands.push(band); });
        selectedBand = bands.indexOf(pFlowBand) >= 0 ? pFlowBand : bands[0] || 0; resetFromBand();
        palier.setAttribute("aria-label", "Palier à simuler");
        bands.forEach(function (band) { var o = el("option", "", bandLabel(band)); o.value = String(band); palier.appendChild(o); });
        palier.disabled = !bands.length;
        palier.addEventListener("change", function () { stop(); pFlowBand = selectedBand = Number(palier.value); resetFromBand(); paint(true); });
        progression.appendChild(el("h3", "", "1. Progression du Calcul"));
        if (!kid) {
          var grades = el("div", "calc-flow-controls");
          [["gs","GS"],["cp","CP"],["ce1","CE1"]].forEach(function (g) { var b = button(g[1], function () { stop(); pPreviewGrade = g[0]; paintPath(); }); b.setAttribute("aria-pressed", String(previewGrade === g[0])); grades.appendChild(b); });
          progression.appendChild(grades);
        } else progression.appendChild(el("p", "muted", "Niveau de l’élève : " + previewGrade.toUpperCase()));
        progression.appendChild(palier);
        if (!savedPath && previewGrade !== "cp") progression.appendChild(el("p", "muted", previewGrade === "ce1" ? "Sans personnalisation, un élève de CE1 suit les nombres jusqu’à 1 000 et les tables de multiplication : c’est ce que montre cet aperçu." : "Sans personnalisation, cet aperçu suit la progression de nombres du " + previewGrade.toUpperCase() + "."));
        else if (savedPath && previewGrade === "ce1" && savedPath.indexOf(MULT) < 0) progression.appendChild(el("p", "muted", "Ce parcours n’a pas le bloc « ✖️ Multiplication » : les élèves de CE1 n’y auront pas les tables. Ajoutez-le plus bas pour les garder."));
        var rule = el("p", "muted", "Choisissez un palier. Le lionceau avance dans les étapes réellement proposées.");
        progression.appendChild(rule);
        [play,next,reset].forEach(function (b) { b.disabled = !seq.length; controlsFlow.appendChild(b); });
        trackBox.appendChild(el("h3", "", "2. Activités du parcours")); trackBox.appendChild(controlsFlow);
        boards.setAttribute("role", "list"); trackBox.appendChild(boards);
        trackBox.appendChild(el("p", "calc-flow-next", "↻ Puis, le palier suivant"));
        on.forEach(function (a, i) {
          var card = el("div", "path-block on calc-flow-card"), name = button(PNAME[a], function () { stop(); pFlowAct = selectedAct = selectedAct === a ? "" : a; paintDetail(); }, "path-tog"), tools = el("div", "path-mv");
          name.setAttribute("aria-label", "Voir les exercices de « " + PPLAIN[a] + " »"); name.setAttribute("aria-expanded", "false");
          card.setAttribute("role", "listitem"); card.dataset.act = a;
          [["↑", i-1, "Avancer"], ["↓", i+1, "Reculer"]].forEach(function (arrow) { var b = button(arrow[0], function () { move(a, arrow[1]); }, ""); b.disabled = arrow[1] < 0 || arrow[1] >= on.length || (on[0] === "nombres" && (a === "nombres" || arrow[1] === 0)); b.setAttribute("aria-label", arrow[2] + " « " + PPLAIN[a] + " » dans le parcours"); tools.appendChild(b); });
          var remove = button("×", function () { stop(); if (pFlowAct === a) pFlowAct = ""; pStore(group, id, all.slice(), on.filter(function (x) { return x !== a; })); }, "calc-flow-remove"); remove.disabled = on.length === 1; remove.setAttribute("aria-label", "Retirer « " + PPLAIN[a] + " » du parcours");
          if (remove.disabled) remove.title = "Gardez au moins une activité";
          tools.appendChild(remove); card.appendChild(name); card.appendChild(tools); boards.appendChild(card); cards[a] = card;
        });
        more.appendChild(el("h3", "", "Activités à ajouter"));
        var pool = el("div", "calc-flow-controls"), available = all.filter(function (a) { return on.indexOf(a) < 0 && (a !== MULT || multHere); }).concat(PX.concat(multHere ? [MULT] : []).filter(function (a) { return all.indexOf(a) < 0; }));
        available.forEach(function (a) {
          var b = button("+ " + (a === MULT && cpSide ? "✖️ Tables de multiplication (en parallèle)" : PNAME[a]), function () { stop(); pStore(group, id, all.indexOf(a) < 0 ? all.concat([a]) : all.slice(), on.concat([a])); });
          b.dataset.add = a; pool.appendChild(b);
        });
        more.appendChild(available.length ? pool : el("p", "muted", "Toutes les activités sont dans le parcours."));
        var note2 = el("p", "path-note", pNote); note2.setAttribute("role", "status"); more.appendChild(note2);
        prev.appendChild(el("h3", "", "👀 Aperçu élève")); kidBox.setAttribute("aria-live", "polite"); kidBox.appendChild(title); kidBox.appendChild(current); kidBox.appendChild(caption); prev.appendChild(kidBox);
        prev.appendChild(el("p", "muted", "Simulation sans historique : aucun résultat n’est enregistré."));
        function openSettings(view) { stop(); fromFlow = true; go(view); }
        function paintDetail() {
          clear(lens);
          Object.keys(cards).forEach(function (a) { cards[a].firstChild.setAttribute("aria-expanded", String(a === selectedAct)); });
          lens.hidden = !selectedAct; if (!selectedAct) return;
          lens.appendChild(el("h3", "", "3. Exercices · " + PNAME[selectedAct]));
          var steps = seq.filter(function (st) { return bandOf(st) === selectedBand && actOf(st) === selectedAct; });
          if (selectedAct === "echecs") {
            lens.appendChild(el("p", "muted", "L’initiation arrive une seule fois dans le parcours. Décochez les étapes déjà connues. « Fais traverser ton pion ! » vient juste après le repérage dans le parcours complet."));
            var chess = el("div", "calc-flow-checks");
            E.XLEVELS.echecs.forEach(function (lv) {
              var lab = el("label", "path-chip"), cb = el("input");
              cb.type = "checkbox"; cb.checked = cur.chess.indexOf(lv.id) >= 0; cb.disabled = cb.checked && cur.chess.length === 1;
              cb.addEventListener("change", function () { pStore(group, id, all.slice(), on.slice(), (cb.checked ? (function () { var out = cur.chess.slice(), order = E.XLEVELS.echecs.map(function (step) { return step.id; }), pos = out.findIndex(function (k) { return order.indexOf(k) > order.indexOf(lv.id); }); out.splice(pos < 0 ? out.length : pos, 0, lv.id); return out; }()) : cur.chess.filter(function (k) { return k !== lv.id; }))); });
              lab.appendChild(cb); lab.appendChild(document.createTextNode(" " + lv.label)); chess.appendChild(lab);
            });
            lens.appendChild(chess); return;
          }
          if (selectedAct === MULT && sidePath) lens.appendChild(el("p", "muted", "Tables en parallèle : à chaque palier, " + window.ZooProg.quotaText(MULT, sidePath.per) + ", à la suite de là où l’élève en est dans les tables. Sa progression des tables et son puzzle sont gardés. Le nombre par passage se règle dans sa fiche › une étape › « Modifier »."));
          if (!steps.length) lens.appendChild(el("p", "muted", selectedAct === MULT && sidePath ? "Pas d’étape des tables montrée à ce palier dans cet aperçu." : selectedAct === MULT && previewGrade !== "ce1" ? "Les tables de multiplication sont proposées aux élèves du parcours CE1 : les autres élèves passent ce bloc." : "Cette activité ne propose pas d’exercice à ce palier."));
          steps.forEach(function (st) {
            var editable = ACT[st.act] && (st.act !== "nombres" || previewGrade === "cp");
            if (editable && !pLock) lens.appendChild(button("Régler · " + stageLabel(st), function () { openSettings("contenu"); dSel = {act:st.act, id:st.id}; paintItems(); if (itemPane.scrollIntoView) itemPane.scrollIntoView({block:"start"}); }));
            else lens.appendChild(el("p", "", stageLabel(st)));
          });
          if (pLock) return;   /* réglages communs à toutes les classes : pas depuis le parcours d'un élève */
          if (selectedAct === "nombres" && previewGrade !== "cp") lens.appendChild(button("Régler la progression " + previewGrade.toUpperCase(), function () { pv = previewGrade; openSettings("prog"); }));
          if (selectedAct === MULT) lens.appendChild(button("Choisir les tables de multiplication", function () { pv = "ce1"; openSettings("prog"); }));
          else if (E.CAHIER_ACTS[selectedAct]) lens.appendChild(button("▶ Essayer l’exercice", function () { window.ZooExercisePreview("labo-calcul.html", { act: selectedAct, id: E.XLEVELS[selectedAct][0].id, settings: collect() }); }));   /* cubes, voisin, décompositions : rien à régler, on peut essayer */
          else if (selectedAct === "doigts") {   /* les doigts : en GS, les étapes du parcours des nombres (réglages de la progression GS) ; au CP, rien à régler */
            lens.appendChild(button("▶ Essayer l’exercice", function () { window.ZooExercisePreview("labo-calcul.html", previewGrade === "gs" ? { act: "gs", id: "doigts", settings: { gs: { calcul: JSON.parse(JSON.stringify(gsCfg())) } } } : { act: "doigts", id: E.XLEVELS.doigts[0].id, settings: collect() }); }));
            if (previewGrade === "gs") lens.appendChild(button("Régler la progression GS", function () { pv = "gs"; openSettings("prog"); }));
          }
          else if (!ACT[selectedAct]) lens.appendChild(button("Régler les niveaux et les séries", function () { openSettings("contenu"); var extra = itemPane.querySelector(".cvd-xact"); if (extra) extra.scrollIntoView({block:"start"}); }));
        }
        function paint(keepBand) {
          var st = seq[index], a = st && actOf(st), mark = boards.querySelector(".calc-flow-cub"), before = mark && mark.getBoundingClientRect();
          if (mark) mark.remove();
          if (st && !keepBand) selectedBand = bandOf(st);
          palier.value = String(selectedBand);
          Object.keys(cards).forEach(function (act) { cards[act].classList.toggle("calc-flow-now", act === a && !keepBand); });
          if (a && cards[a] && !keepBand) {
            var cub = el("span", "calc-flow-cub"); cub.setAttribute("aria-hidden", "true"); cards[a].appendChild(cub);
            if (window.ZooCub && ZooCub.previewOutfit) {
              ZooCub.previewOutfit(cub, "none"); cub.querySelector("svg").setAttribute("viewBox", "15 12 70 66");
              cub.querySelectorAll(".c-chest,.c-mouth,.c-mip,.c-paws").forEach(function (n) { n.remove(); });
            }
            if (before && cub.animate && !(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)) {
              var dy = before.top - cub.getBoundingClientRect().top; if (dy) cub.animate([{transform:"translateY("+dy+"px)"},{transform:"translateY(0)"}], {duration:420,easing:"ease-out"});
            }
          }
          title.textContent = "Ma mission";
          current.hidden = !st || keepBand; current.textContent = st ? PNAME[a] + " · " + stageLabel(st) : "";
          caption.textContent = st && !keepBand ? (index === seq.length-1 ? "Dernière étape de cet aperçu." : bandLabel(selectedBand)) : "Lancez l’aperçu ou avancez d’un pas.";
          paintDetail();
        }
        var single = el("aside", "path-box calc-flow-detour");
        single.appendChild(el("h3", "", "Exercice ponctuel")); single.appendChild(el("p", "muted", "Il se donne à part dans Ma classe et ne change pas le parcours."));
        [progression,trackBox,prev,lens,more,single].forEach(function (n) { ui.appendChild(n); }); pathPane.appendChild(ui); paint(true);
        /* élèves de la classe qui ont un parcours à eux */
        var special = pLock ? [] : kids.filter(function (x) { return paths().students[x.id]; });
        if (special.length) {
          var sp = el("div", "path-box"), list = el("ul", "cvp-list"); sp.appendChild(el("h3", "", "Élèves avec un parcours à eux"));
          special.forEach(function (x) {
            var l = el("li"), nm = el("button", "path-chip", x.nickname), bk2 = el("button", "secondary", "Revenir à la classe"); nm.type = bk2.type = "button";
            nm.addEventListener("click", function () { pKid = x.id; pNote = ""; paintPath(); window.scrollTo(0, 0); });
            bk2.addEventListener("click", function () { delete paths().students[x.id]; if (C.queueSave) C.queueSave("pedaSave"); paintPath(); });
            l.appendChild(nm); l.appendChild(el("span", "", pLabel(paths().students[x.id].steps, track(x.id) !== "gs" && paths().students[x.id].steps.length > 1 || track(x.id) === "ce1"))); l.appendChild(bk2); list.appendChild(l);
          });
          sp.appendChild(list); pathPane.appendChild(sp);
        }
      }
      window.CalcTeacher.pathsChanged = function () { if (box.isConnected && box.getAttribute("data-cv") === "parcours") paintPath(); };
      /* état d'enregistrement des réglages rangés avec ceux de la lecture (niveau du parcours, parcours des élèves) : même bulle que les réglages du calcul */
      window.CalcTeacher.onSave = function (text, cls) { if (!box.isConnected || box.getAttribute("data-cv") === "home" || !box.offsetParent) return; setState(cls === "ok" ? "✓ Enregistré" : text, cls); if (cls === "ok") { clearTimeout(okTimer); okTimer = setTimeout(function () { if (st.className.indexOf("ok") >= 0) setState("", ""); }, 2000); } };
      go = function (view) {
        box.setAttribute("data-cv", view); where.textContent = VIEWS[view] || "";
        box.classList.toggle("calc-flow-editing", fromFlow);
        bBack.textContent = fromFlow ? "← Revenir au parcours" : pBack ? "← Retour au pilotage de la classe" : "← Pédagogie";
        note.hidden = true; detached.setAttribute("aria-expanded", "false");
        if (view === "contenu") { f.hidden = true; dMsg = ""; paintItems(); }
        else { f.hidden = view !== "reussite"; Object.keys(activities).forEach(function (k) { activities[k].hidden = true; controls[k].setAttribute("aria-pressed", "false"); }); }
        if (view === "prog") { pvMsg = ""; paintProg(); }
        if (view === "parcours") { pNote = ""; paintPath(); }
        window.scrollTo(0, 0);
      };
      /* demandé depuis Ma classe (« Pilotage du parcours MATH ») : ouvrir tout de suite le parcours de la classe */
      if (wantPath) { if (wantPath !== true) pClass = wantPath; pKid = wantKid; pLock = wantLock && wantKid ? wantKid : null; wantKid = null; wantLock = false; wantPath = null; go("parcours"); }
      else if (wantView) { var wv = wantView; wantView = null; if (wantItem) { dSel = wantItem; wantItem = null; } if (wv.indexOf("prog-") === 0) { pv = wv.slice(5); wv = "prog"; } go(wv === "crit" ? "contenu" : wv); if (wv === "crit") setTimeout(function () { var c = $("#calcCrit"); if (c) c.scrollIntoView({ behavior: "smooth", block: "start" }); }, 60); }
      function collect() {
        var levels = {}; Object.keys(orders).forEach(function (a) { levels[a] = orders[a].filter(function (id) { return boxes[a][id]; }); if (levels[a].length) levels[a] = levels[a].concat(E.marks(a)); });
        return { questions: +q.value, pass: +p.value, voice: v.checked, levels: levels };
      }
      var okTimer = null;
      /* bulle fixe en bas de l'écran (visible même quand on règle une étape plus bas) : « ✓ Enregistré » 2 s, erreur rouge qui reste */
      var bubble = el("div", "calc-toast hidden"); bubble.setAttribute("role", "status"); bubble.setAttribute("aria-live", "polite"); box.appendChild(bubble);
      function setState(t, cls) {
        st.textContent = t; st.className = "save-state " + (cls || "");
        if (cls === "ok") { bubble.textContent = "✓ Enregistré"; bubble.className = "calc-toast ok"; }
        else if (cls === "err") { bubble.textContent = "Pas enregistré, réessayez"; bubble.className = "calc-toast err"; }
        else if (cls === "pending") { bubble.textContent = "Enregistrement…"; bubble.className = "calc-toast pending"; }
        else bubble.className = "calc-toast hidden";
      }
      function flush() {
        clearTimeout(saveTimer);
        var s2 = collect(); if (Object.keys(s2.levels).some(function (k) { return !s2.levels[k].length; })) { setState("⚠️ Gardez au moins une étape par activité.", "err"); return Promise.resolve({message:"Gardez au moins une étape par activité."}); }
        return rpc("lab_teacher_settings_set", { p_settings: s2 }).then(function (r) { settings = r || {}; setState("✓ Enregistré", "ok"); clearTimeout(okTimer); okTimer = setTimeout(function () { if (st.className.indexOf("ok") >= 0) setState("", ""); }, 2000); }).catch(function (error) { setState("⚠️ Non enregistré : vérifiez la connexion. Nouvel essai dans quelques secondes.", "err"); saveTimer = setTimeout(flush, 5000); return error; });
      }
      function queue(event) { if (event.target.closest(".exercise-preview-actions")) return; setState("Modifications en cours…", "pending"); clearTimeout(saveTimer); saveTimer = setTimeout(flush, 1000); }
      f.addEventListener("input", queue); f.addEventListener("change", queue);
      if (role === "admin" && window.ZooClassPedagogy) {
        var share = el("section", "panel", ""); share.setAttribute("data-admin-surface", "");
        share.appendChild(el("span", "admin-scope-label", "Administration"));
        share.appendChild(el("h2", "", "Partager mes réglages de Calcul"));
        share.appendChild(el("p", "muted", "Vos réglages servent aussi de modèle lors des nouvelles inscriptions."));
        share.className += " cv-home"; var target = el("div"); share.appendChild(target); box.appendChild(share);
        window.ZooClassPedagogy(target, "calcul", flush);
      }
    }).catch(function () { st.textContent = "⚠️ Impossible de charger les réglages."; st.className = "save-state err"; });
  }

  /* Pastille « demandes du laboratoire » sur l'onglet Enseignants (admin) */
  function setReqBadge(n) {
    var tab = $('[data-tab="enseignants"]'); if (!tab) return;
    var b = $("#calcReqBadge"); if (!b) { b = el("span", "nav-badge", ""); b.id = "calcReqBadge"; tab.appendChild(b); }
    b.textContent = "🧪 " + n; b.classList.toggle("hidden", !n); b.setAttribute("aria-label", n + (n > 1 ? " demandes d’accès au Zoo de Calcul" : " demande d’accès au Zoo de Calcul"));
  }
  function checkRequests() { rpc("lab_admin_state").then(function (st) { setReqBadge((st.requests || []).length); }).catch(function () {}); }

  /* ===== Accès au laboratoire (administrateur) ===== */
  function renderAccess() {
    var box = $("#calcAccess"); clear(box);
    var holder = el("div"); box.appendChild(holder); holder.appendChild(el("p", "muted", "Chargement…"));
    function load() { rpc("lab_admin_state").then(paint).catch(function () { clear(holder); holder.appendChild(el("p", "msg err", "Impossible de charger les accès.")); }); }
    function paint(st) {
      clear(holder);
      var sw = el("div", "calc-fields"); sw.appendChild(el("p", st.enabled ? "msg" : "msg err", st.enabled ? "Le laboratoire est ACTIVÉ pour les comptes de la liste." : "Le laboratoire est DÉSACTIVÉ : personne n’y a accès."));
      var tg = el("button", st.enabled ? "danger" : "", st.enabled ? "Désactiver tout le laboratoire" : "Activer le laboratoire"); tg.type = "button";
      tg.addEventListener("click", function () { tg.disabled = true; rpc("lab_admin_set_enabled", { p_enabled: !st.enabled }).then(load).catch(function () { tg.disabled = false; }); });
      sw.appendChild(tg); holder.appendChild(sw);
      setReqBadge((st.requests || []).length);
      if ((st.requests || []).length) {
        holder.appendChild(el("h3", "", "🧪 Demandes d’accès (" + st.requests.length + ")"));
        st.requests.forEach(function (q) {
          var line = el("div", "row seat-alert"), t = el("div"); t.style.flex = "1"; t.style.minWidth = "200px";
          t.appendChild(el("strong", "", "👩‍🏫 " + q.label)); t.appendChild(el("div", "muted", "Demande du " + new Date(q.requested_at).toLocaleDateString("fr-FR") + " · accès pour lui et ses élèves"));
          var ok = el("button", "", "Accepter"), no = el("button", "danger", "Refuser"); ok.type = no.type = "button";
          ok.addEventListener("click", function () { ok.disabled = no.disabled = true; rpc("lab_admin_grant", { p_kind: "teacher", p_subject: q.teacher_id, p_scope: "self_and_students", p_note: "Sur demande" }).then(load).catch(function () { ok.disabled = no.disabled = false; }); });
          no.addEventListener("click", function () { ok.disabled = no.disabled = true; rpc("lab_admin_decline", { p_teacher: q.teacher_id }).then(load).catch(function () { ok.disabled = no.disabled = false; }); });
          line.appendChild(t); line.appendChild(ok); line.appendChild(no); holder.appendChild(line);
        });
      }
      holder.appendChild(el("h3", "", "Comptes autorisés (" + st.access.length + ")"));
      if (!st.access.length) holder.appendChild(el("p", "muted", "Aucun compte autorisé."));
      st.access.forEach(function (r) {
        var line = el("div", "row"), t = el("div"); t.style.flex = "1"; t.style.minWidth = "200px";
        t.appendChild(el("strong", "", (r.kind === "teacher" ? "👩‍🏫 " : "🧒 ") + (r.label || "(compte supprimé)")));
        t.appendChild(el("div", "muted", (r.kind === "teacher" ? "Enseignant" : "Élève") + (r.scope === "self_and_students" ? " · et tous ses élèves" : "") + (r.note ? " · " + r.note : "")));
        var rv = el("button", "danger", "Retirer"); rv.type = "button"; rv.addEventListener("click", function () { rv.disabled = true; rpc("lab_admin_revoke", { p_id: r.id }).then(load).catch(function () { rv.disabled = false; }); });
        line.appendChild(t); line.appendChild(rv); holder.appendChild(line);
      });
      holder.appendChild(el("h3", "", "Autoriser un compte"));
      var ad = el("div", "calc-fields"), kind = el("select"), who = el("select"), scope = el("input"), scopeL = el("label"), note = el("input"), msg = el("div", "msg");
      kind.id = "calcKind"; who.id = "calcWho"; note.id = "calcNote"; note.type = "text"; note.maxLength = 200; note.placeholder = "Note (facultatif)"; scope.type = "checkbox"; scope.style.width = scope.style.height = "20px";
      [["teacher", "Un enseignant"], ["student", "Un élève"]].forEach(function (o) { var x = el("option", "", o[1]); x.value = o[0]; kind.appendChild(x); });
      scopeL.style.display = "flex"; scopeL.style.gap = "8px"; scopeL.style.alignItems = "center"; scopeL.appendChild(scope); scopeL.appendChild(document.createTextNode("Autoriser aussi tous les élèves de cet enseignant"));
      function fill() { clear(who); (kind.value === "teacher" ? st.teachers : st.students).forEach(function (x) { var o = el("option", "", x.label + (x.class_name ? " — " + x.class_name : "")); o.value = x.id; who.appendChild(o); }); scopeL.style.display = kind.value === "teacher" ? "flex" : "none"; }
      kind.addEventListener("change", fill); fill();
      var go = el("button", "", "Autoriser"); go.type = "button";
      go.addEventListener("click", function () {
        if (!who.value) return; go.disabled = true;
        rpc("lab_admin_grant", { p_kind: kind.value, p_subject: who.value, p_scope: kind.value === "teacher" && scope.checked ? "self_and_students" : "self", p_note: note.value || null }).then(load)
          .catch(function (e) { go.disabled = false; msg.className = "msg err"; msg.textContent = (e && e.message) || "Échec."; });
      });
      [kind, who, scopeL, note, go, msg].forEach(function (n) { ad.appendChild(n); }); holder.appendChild(ad);
    }
    load();
  }

  window.CalcTeacher = {
    modulesReady: function () { return !!bReg; },
    classUsual: function (cid) { return classUsual(cid); },   /* parcours habituel d’une classe (module des échecs : ajouter les échecs sans retirer les tables du CE1) */
    moduleSettings: function () { return rpc("lab_teacher_settings_get").then(function (value) { return value || {}; }); },
    moduleStep: function (act, id, on) {
      // Relire la dernière version, ne modifier que la sélection demandée.
      return rpc("lab_teacher_settings_get").then(function (r) {
        var s = Object.assign({}, r || {}), old = Object.assign({}, s.levels || {}), levels = E.missionLevels(act, old[act]);
        if (E.isRequired(id) && !on) throw Error("Cette étape est un prérequis.");
        if (!E.missionLevels(act).includes(id)) throw Error("Étape inconnue.");
        var selected = levels.filter(function (x) { return x !== id; });
        if (on) selected.push(id);
        if (!selected.length) throw Error("Gardez au moins une étape dans cette activité.");
        old[act] = E.missionLevels(act).filter(function (x) { return selected.indexOf(x) >= 0; }).concat(E.marks(act));
        s.levels = old;
        return rpc("lab_teacher_settings_set", { p_settings:s });
      });
    },
    moduleOpen: function (view, act, id) {
      wantView = view; wantItem = act && id ? {act:act, id:id} : null;
      if (mode !== "calcul") setMode("calcul", false, true);
      bReg.click();
    },

    /* Ma classe › onglet « Pilotage du parcours MATH » (10/12/2026, demandé par Gabriel : un onglet comme les autres, plus une page à part) :
       l'éditeur du parcours (#calcSettings, vue « parcours ») est déplacé sous les onglets de Ma classe ; il revient à sa place quand on ouvre Pédagogie du Calcul */
    mountPath: function (classId, kidId, lock) {
      var holder = el("div", "calc-path-embed");
      setTimeout(function () {
        if (!regEl || !holder.isConnected) return;
        regEl.removeAttribute("data-section"); regEl.classList.remove("hidden"); regEl.classList.add("cv-embed");
        holder.appendChild(regEl);
        var key = (classId || "") + "|" + (kidId || "") + "|" + (lock && kidId ? "lock" : "") + "|" + (kidId ? track(kidId) : "");   /* niveau changé depuis la fiche : l’éditeur se redessine */
        if (embedClass !== key || !regEl.firstChild) { embedClass = key; wantPath = classId || true; wantKid = kidId || null; wantLock = !!(lock && kidId); renderSettings(); }
      }, 0);
      return holder;
    },
    /* après une action sur la classe (⋯ Classe) : Ma classe du Calcul est rechargée si elle est affichée, avec le message */
    refreshBoard: function (notice) {
      var box = $("#calcProgress"); if (!box || !box.offsetParent) return;
      if (notice) view.notice = notice; renderProgress();
    },
    /* Ma classe commune (pedagogie.js) : résumé du Calcul par élève, fiche du Calcul d'un élève, actions de classe du Calcul */
    summary: function () {
      return Promise.all([rpc("lab_teacher_settings_get").catch(function () { return {}; }), rpc("lab_teacher_results"), rpc("lab_teacher_assignments").catch(function () { return null; })]).then(function (q) {
        settings = q[0] || {}; view.assignments = asgIn(q[2]); view.all = q[1] || []; view.loadedAt = new Date();
        var byClass = {}, out = {}, now = Date.now();
        view.all.forEach(function (x) { (byClass[x.class_id] = byClass[x.class_id] || []).push(x); });
        Object.keys(byClass).forEach(function (cid) {
          var rows = byClass[cid].map(analyse); classify(rows);
          rows.forEach(function (r) {
            try { sumOne(r, rows); } catch (e) { if (window.console) console.warn("Calcul : résumé impossible pour un élève", e); }
          });
          function sumOne(r, rows) {
            var ax = r.gs ? [] : calcAxes(r, now).list.filter(function (a) { return a.step && a.v !== null && a.v !== undefined; });
            out[r.s.student_id] = { row: r, rows: rows, secs: r.secs || 0, done: r.gs ? r.gs.sm.done : r.done, total: r.gs ? r.gs.sm.total : totalSteps(r.ce1, r.path, r.grade), exp: r.ce1 && !r.gs ? ce1Expected(r, now) : undefined, gs: !!r.gs, color: r.color, started: r.idle !== null, inactive: r.inactive, late: r.late,
              steps: r.gs ? [] : calcSteps(r), frise: calcSteps(r), grade: r.grade, axes: r.gs ? [] : calcAxes(r, now).list,
              cur: r.gs ? r.gs.sm.current : undefined,
              where: r.gs ? (r.gs.sm.item ? window.ZooGSData.calcStepLabel(r.gs.sm.item.step) : "parcours GS terminé") : nextStep(r),
              stuck: r.stuck ? ALL[r.stuck.act].icon + " " + ((E.levelInfo(r.stuck.act, r.stuck.id) || {}).label || "") : null,
              avg: ax.length ? Math.round(ax.reduce(function (t, a) { return t + Math.min(150, a.v); }, 0) / ax.length) : null };
          }
        });
        view.sum = out; return out;
      });
    },
    /* Parcours visuel de la fiche (pedagogie.js) : ce qu’il faut au simulateur (copie de la progression et des réglages du Calcul, rien n’est écrit)
       et, en CP, les boucles par palier : base = activités du parcours pour ce palier, own = boucle propre à l’élève (calcPaths.byStep). */
    simKit: function (sid) {
      var o = view.sum && view.sum[sid]; if (!o) return null;
      var r = o.row, a = view.assignments && view.assignments[sid];
      return { grade: r.grade, progress: r.p, lab: settings, assignment: a && !a.done ? a : null, mult: multMem(sid) };
    },
    stepKit: function (sid) {
      var o = view.sum && view.sum[sid]; if (!o) return null;
      if (o.row.grade !== "cp") return bandKit(o.row, sid);
      var r = o.row, P = window.pedaCalcPaths || {}, plain = E.pathFor({ classes: P.classes, students: P.students }, sid, r.s.class_id, false, "cp"), pals = E.paliers();
      function idx(pal) { for (var i = 0; i < pals.length; i++) if (pals[i].id === pal) return i; return -1; }
      function base(pal) { var i = idx(pal), b = (plain || E.PATH_ACTS).filter(function (a) { return a !== "echecs" || i === 0; }); return b.slice(); }
      return { grade: "cp", names: ALL, pals: pals.map(function (x) { return x.id; }), base: base,
        own: function (pal) { var m = P.byStep && P.byStep.students && P.byStep.students[sid], l = m && m["cp:" + pal]; return Array.isArray(l) ? E.stepLoopClean(l, base(pal)) : null; },
        clean: function (pal, list) { return E.stepLoopClean(list, base(pal)); },
        label: function (pal) { var li = E.levelInfo("nombres", pal); return li ? li.label : pal; },
        acts: E.PATH_ACTS.concat(E.PATH_EXTRA).filter(function (a) { return a !== "echecs"; }).concat(plain && plain.cpMult ? [MULT] : []) };
    },
    /* Carte d’une progression indépendante du calcul (progressions.js) pour la fiche : les tables en parallèle d’un élève de CP.
       { card (total, validées, reprise), quota (élève › classe › 1), all, more(), set(n) } ; null si l’élève ne les a pas dans son parcours. */
    progKit: function (sid, act) {
      var o = view.sum && view.sum[sid], Z = window.ZooProg, C = ctx();
      if (!o || !Z || act !== MULT || !o.row.path || !o.row.path.cpMult || !C.perPassSave) return null;
      var r = o.row, card = E.multCard(r.lv, r.path, Date.now());
      return { card: card, quota: Z.quotaOf(window.pedaCalcPaths && window.pedaCalcPaths.perPass, sid, r.s.class_id, MULT), all: "tous les paliers de " + r.s.nickname,
        more: function (c) { var st = E.multStats(multMem(sid)); return (c.nextId ? "prochaine : " + E.levelInfo(MULT, c.nextId).label : c.wait ? "révision à venir dans quelques jours" : "") + (st.cells ? (c.nextId || c.wait ? ", " : "") + st.cells + " cases du puzzle dévoilées" : ""); },
        set: function (n) { return C.perPassSave("calcul", "students", sid, MULT, n); } };
    },
    /* exercice de calcul donné depuis la fiche de Ma classe : {cur, form()} ; null si ce n’est pas son élève */
    /* Exercices HORS CLASSE du calcul (fiche de Ma classe, hors-classe.js) : les activités et étapes proposées, et le nom d’un exercice */
    /* Catalogue (15/12/2026) : toutes les activités du moteur, sans autre liste : CalcEngine.PATH_ACTS (étapes CP de la mission), les étapes CE1 de « Écouter »
       (CalcEngine.CE1), CalcEngine.PATH_EXTRA (Je résous, Je compare, Je place, échecs) et les paliers du parcours GS (ZooGSData.calcPath, réglages GS).
       Forme commune avec le français : { acts: [{ id, title, opt, targets() → { label, list: [{ value, label, spec }], none, note } }], label(spec) }.
       Échecs : le serveur n’accepte une série d’échecs que si l’activité (et le défi) est dans le parcours de maths de l’élève
       (lab_student_submit_round) ; on ne propose donc que ces défis-là, sinon on explique pourquoi. */
    outKit: function (sid) {
      var o = view.sum && view.sum[sid];
      if (!o) return null;
      var D = window.ZooGSData, path = o.row.path, acts = [];
      function lv(act, ids) { return ids.map(function (id) { var li = E.levelInfo(act, id); return li ? { value: id, label: li.label, spec: E.wire(act, id) } : null; }).filter(Boolean); }   /* E.wire : cubes, voisin, décompositions = rangés avec l’addition */
      function add(id, title, list, none, note) { acts.push({ id: id, title: title, opt: null, targets: function () { return { label: "Étape", list: list, none: none, note: note }; } }); }
      E.PATH_ACTS.forEach(function (act) { add(act, ALL[act].icon + " " + ALL[act].title, lv(act, E.missionLevels(act))); });
      add("nombres-ce1", "👂 Écouter jusqu’à 1 000 (CE1)", lv("nombres", E.CE1.nombres.map(function (l) { return l.id; })));
      E.PATH_EXTRA.forEach(function (act) {
        if (act !== "echecs") { add(act, ALL[act].icon + " " + ALL[act].title, lv(act, E.xLevels(act, window.pedaXact))); return; }
        var on = !!path && path.indexOf("echecs") >= 0;
        add(act, ALL[act].icon + " " + ALL[act].title, on ? lv(act, E.missionLevels("echecs", null, path)) : [],
          "Les échecs ne sont pas dans le parcours de maths de cet élève. Ajoutez-les d’abord dans Pédagogie › Maths › Parcours des élèves.",
          "Seuls les défis d’échecs de son parcours de maths sont proposés.");
      });
      /* tables de multiplication : même codage que la série en classe (E.wire) ; hors classe, la série reste à part : ni mémoire des tables ni puzzle */
      acts.push({ id: MULT, title: ALL[MULT].icon + " " + ALL[MULT].title + " (tables)", opt: null, targets: function () {
        return { label: "Étape", list: E.MULT.levels.map(function (l) { return { value: l.id, label: l.label, spec: E.wire(MULT, l.id) }; }), note: "Hors classe, la série ne dévoile pas le puzzle de l’élève." };
      } });
      if (D && D.calcPath) add("gs", "🔢 Je joue avec les nombres (GS)", D.calcPath(gsCfg()).map(function (it) { return { value: it.step.key, label: D.calcStepLabel(it.step), spec: { activity: "gs", level: it.step.key } }; }));
      return { acts: acts, label: function (spec) {
        if (spec && spec.activity === "gs" && D) { var it = D.calcPath(gsCfg()).filter(function (x) { return x.step.key === spec.level; })[0]; return "🔢 " + (it ? D.calcStepLabel(it.step) : "Nombres (GS)"); }
        var u = spec ? E.unwire(spec.activity, spec.level) : null, li = u && ALL[u.act] && E.levelInfo(u.act, u.id); return li ? ALL[u.act].icon + " " + li.label : "➕ Exercice de maths";
      } };
    },
    assign: function (sid, done, close) {
      var o = view.sum && view.sum[sid], C = ctx(), st = (C.allStudents || []).find(function (x) { return x.id === sid; });
      if (!o || !view.assignments || !st || !C.currentUser || st.teacher_id !== C.currentUser.id) return null;
      var cur = exerciseOf(sid);   /* une table de multiplication donnée (réglages) ou l’exercice du serveur */
      return { cur: cur, label: cur ? exerciseLabel(cur) : null, form: function () { return assignmentEditor(o.row, cur, done, close); } };
    },
    /* Proposition de remédiation de la fiche de Ma classe (14/12/2026) : null, ou { why, title, blocked, give(done) }.
       Seul signal assez précis dans les données du Calcul : une étape (ex. « Pour arriver à 10 ») avec REM séries de suite sans réussite
       (étape jamais réussie : toutes ses séries ; étape déjà réussie : les séries ratées depuis la dernière réussite du journal des 30 dernières séries).
       Exercice = cette étape donnée en tête de mission (lab_teacher_assign). Rien si la mission propose déjà cette étape (ce serait la même série),
       si elle est déjà donnée, ni en GS / CE1 (aucune série de calcul à donner). Un exercice en cours n’est jamais remplacé. */
    remedy: function (sid) {
      var REM = 3, o = view.sum && view.sum[sid], C = ctx(), st = (C.allStudents || []).find(function (x) { return x.id === sid; });
      if (!o || !view.assignments || !st || !C.currentUser || st.teacher_id !== C.currentUser.id) return null;
      var r = o.row; if (r.gs || r.ce1 || r.grade !== "cp") return null;
      var cur = exerciseOf(sid), busy = !!cur && !cur.done, hist = r.hist || [], best = null;
      var next = E.gradeMission(r.grade, settings.levels, r.lv, r.path, window.pedaXact, nativeSteps(r.grade), r.p.gs, undefined, startOf(sid)).next;
      rowSteps(r.grade, r.path).forEach(function (stp) {
        if (!ACT[stp.act] || E.missionLevels(stp.act).indexOf(stp.id) < 0) return;
        if (next && next.act === stp.act && next.id === stp.id) return;
        if (busy && cur.activity === stp.act && cur.level === stp.id) return;
        var key = stp.act + ":" + stp.id, e = r.lv[key] || {}, fails = 0, good = 0, tot = 0, last = 0;
        hist.forEach(function (h) {
          if (!h || h.k !== key) return;
          if (h.ok === true) { fails = 0; good = 0; tot = 0; last = 0; return; }
          fails++; good += Number(h.c) || 0; tot += Number(h.n) || 0; last = tsOf(h.t);
        });
        var won = e.ok >= 1;
        if (!won && (e.r || 0) > fails) { fails = e.r || 0; good = e.c || 0; tot = e.q || 0; }
        if (fails < REM || !tot || good >= tot) return;
        if (!best || fails > best.fails || (fails === best.fails && last > best.last)) best = { act: stp.act, id: stp.id, fails: fails, good: good, tot: tot, last: last, won: won };
      });
      if (!best) return null;
      var label = ALL[best.act].icon + " " + ((E.levelInfo(best.act, best.id) || {}).label || ALL[best.act].title);
      return { key: "ma", subject: "Maths", title: label,
        why: best.fails + " séries de suite sans réussite à « " + ((E.levelInfo(best.act, best.id) || {}).label || "") + " »" + (best.won ? ", une étape déjà réussie" : "") + " : " + best.good + " " + (best.good > 1 ? "réponses justes" : "réponse juste") + " sur " + best.tot + ".",
        blocked: busy ? "Un exercice de maths est déjà en cours (" + exerciseLabel(cur) + ") : il n’est pas remplacé." : null,
        give: function (done) {
          rpc("lab_teacher_assignments").then(function (now) {   /* relu juste avant : jamais de remplacement d’un exercice donné entre-temps */
            var c2 = now && now[sid], m2 = multGivenOf(sid);
            if ((c2 && !c2.done) || (m2 && !m2.done)) { view.assignments = asgIn(now); done(true, "Un exercice de maths est déjà en cours pour " + r.s.nickname + " : rien n’a été remplacé.", true); return null; }
            return rpc("lab_teacher_assign", { p_student: sid, p_activity: best.act, p_level: best.id }).then(function () {
              done(true, "🎯 Exercice attribué à " + r.s.nickname + " : " + label + ". Il apparaîtra en tête de sa mission de calcul.", true);
            });
          }).catch(function () { done(false, "Impossible d’enregistrer. Réessayez."); });
        } };
    },
    /* Ma classe vient de lire la progression des élèves d’une classe (pedagogie.js) : on garde la mémoire des tables de chacun (progress.mult),
       puis on réserve une image du puzzle aux élèves de SES classes qui travaillent les tables (enregistré avec ses réglages, sans bruit). */
    multFeed: function (cls, studs, map) {
      view.mult = view.mult || {}; view.multFed = view.multFed || {};
      view.place = view.place || {};
      (studs || []).forEach(function (s) {
        var row = map && map[s.id], p = row && row.progress; view.mult[s.id] = E.multClean(p && p.mult);
        /* test de positionnement en maths (progress.place) : la « prochaine étape » déjà calculée est refaite avec ce départ */
        var pl = p && p.place && typeof p.place === "object" ? p.place : null, o = view.sum && view.sum[s.id];
        view.place[s.id] = pl;
        if (pl && (pl.nombres || pl.calcul) && o && o.row && !o.row.gs) { try { o.where = nextStep(o.row); } catch (e) {} }
        if (pl && pl.nombres && o && o.row && o.row.gs && window.ZooGSData) { try { var G = o.row.gs, D = window.ZooGSData; G.sm = D.calcSummary(G.st, G.items, G.gsh, (startOf(s.id) || {}).nombres); o.cur = G.sm.current; o.where = G.sm.item ? D.calcStepLabel(G.sm.item.step) : "parcours GS terminé"; } catch (e) {} }
      });
      if (!cls || !cls.id) return;
      view.multFed[cls.id] = true;
      if (multReserve(cls.id) && ctx().queueSave) ctx().queueSave("multSave");
    },
    /* Fiche de Ma classe : la table de Pythagore de l’élève vue par l’enseignant : même grille, SANS illustration ; états en toutes lettres et par repères
       (pas travaillé / à revoir / maîtrisé). null si l’élève n’a ni tables dans son parcours ni fait travaillé. */
    multCard: function (sid) {
      var o = view.sum && view.sum[sid], mem = multMem(sid);
      if (!o || !mem || !window.ZooMult || !window.ZooMult.grid) return null;
      var r = o.row, inPath = !r.gs && rowSteps(r.grade, r.path).some(function (st) { return st.act === MULT; }), st = E.multStats(mem), g = multGivenOf(sid);
      if (!inPath && !st.seen && !(g && !g.done)) return null;
      return { stats: st, tables: E.multTables(multCfg()), inPath: inPath, node: function () { return window.ZooMult.grid({ mem: mem, teacher: true }).node; } };
    },
    fiche: function (sid, redraw) {
      var o = view.sum && view.sum[sid]; if (!o) return null;
      view.rows = o.rows; view.classId = o.row.s.class_id; view.embedRedraw = redraw || null;
      return calcFiche(o.row, o.rows, true);
    },
    classActions: function (cls) {
      var out = [], rows = Object.keys(view.sum || {}).map(function (id) { return view.sum[id].row; }).filter(function (r) { return r.s.class_id === cls.id; });
      if (!rows.length) return out;
      if (ctx().printLoginCards) { var cm = el("button", "secondary", "🖨️ QR codes du Calcul"); cm.type = "button"; cm.title = "Fiches de connexion au Zoo de Calcul (adresse zoodelecture.fr/calcul et QR code), à donner aux familles"; cm.addEventListener("click", function () { ctx().printLoginCards(cls, "pedaMsg", cm, true); }); cm.dataset.act = "qr"; out.push(cm); }
      if (ficheOK()) { var fa = el("button", "secondary", "🕸️ Araignées du Calcul"); fa.type = "button"; fa.dataset.act = "spider"; fa.title = "Une fiche de calcul par élève, avec sa toile des 6 compétences"; fa.addEventListener("click", function () { makeFiches(rows.slice().sort(function (a, b) { return String(a.s.nickname).localeCompare(b.s.nickname); }), cls.name, fa, "fiches-calcul-" + (ctx().pdfSlug(cls.name) || "classe")); }); out.push(fa); }
      return out;
    },
    pickClass: function (id) {
      if (id !== view.classId) { view.classId = id; view.open = {}; view.filter = "all"; }
    },
    _fiche: { draw: function (d, r, n, f) { drawCalcFiche(d, r, n, f, Date.now()); }, view: view },
    init: function (a) {
      if (document.getElementById("calc-teacher-css") || !E || !C.url) return;
      role = a && a.role === "admin" ? "admin" : "teacher"; css();
      if (!build()) return;
      var want = "lecture"; /* plus de matière mémorisée : la page Pédagogie montre les deux (10/12/2026) */
      mode = "lecture"; window.CalcTeacher.sw.l.classList.add("on"); if (want === "calcul") setMode("calcul");
      if (role === "admin") checkRequests();
      /* Ma classe commune déjà affichée avant le chargement de ce module : on la redessine avec le Calcul */
      if (window.ZooPeda && window.ZooPeda.render && document.body.classList.contains("tab-classe")) window.ZooPeda.render().catch(function () {});
    }
  };
})();
