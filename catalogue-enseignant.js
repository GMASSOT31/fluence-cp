/* Catalogue enseignant (A2, A3) : adaptateur.
   Il dessine le registre (catalogue-registre.js) dans #pedaCatalogue, à l’accueil de l’onglet Catalogue (data-tab="reglages").
   Il n’appelle ni RPC, ni réseau, ni stockage ; il ne change pas de matière (pas de setMode) et ne déplace aucun élève.
   A3 : « Essayer » ouvre l’aperçu existant (window.ZooExercisePreview, page ?apercu=1 sans compte élève) pour les seules activités
   de la matrice TRY ; le contenu de l’aperçu vient du pont window.ZooCatalogueCtx (enseignants.html). « Modifier » (matrice EDIT) ne touche qu’un
   réglage qui existe déjà, par la commande existante du pont, après « Confirmer ».
   Les accès historiques (contenu, progressions, critères, médailles, réglages d’un module) passent par les boutons qui existent déjà.
   Repli : si le registre manque ou si le dessin échoue, le conteneur reste caché et l’accueil existant (ZooModules + « Réglages actuels ») s’affiche seul. */
(function () {
  "use strict";
  var R = window.ZooCatalogueRegistre, host = null, home = null, observer = null, queued = false;
  var ICONS = { book: "◫", spark: "✧", pen: "✎", numbers: "#", plus: "+", minus: "−", target: "◎", times: "×", chess: "♞", divide: "÷", fraction: "½" };
  var STATUS = { future: "À venir", paused: "En veille" };
  var state = { page: "home", m: "", b: 0, s: 0 }, trail = [], search = "", indexGroup = "", indexDomain = "";
  /* modules de maths : leurs réglages ne sont proposés que si le Zoo de Calcul est chargé pour ce compte */
  var MATHS = { nombres: 1, addition: 1, soustraction: 1, faits: 1, division: 1, fractions: 1, problemes: 1, tables: 1, echecs: 1 };
  /* module du catalogue → tuiles de réglage qui existent déjà dans « Réglages actuels » (data-module de ZooModules) */
  var LEGACY = { lire: ["lire"], lettres: ["lire"], comprendre: ["vocab", "infer"], ecrire: ["ductus"], encoder: ["lire"], nombres: ["nombres"], addition: ["addition"], soustraction: ["soustraction"], problemes: ["resous"], tables: ["mult"], echecs: ["echecs"] };
  var LEGACY_NAME = { lire: "Apprendre à lire", vocab: "Apprendre du vocabulaire", infer: "Apprendre à faire des inférences", ductus: "Apprendre à écrire les lettres", nombres: "Apprendre la numération", addition: "Apprendre à additionner", soustraction: "Apprendre à soustraire", resous: "Apprendre à résoudre des problèmes", mult: "Apprendre les tables de multiplication", echecs: "J’apprends les échecs" };

  function el(tag, cls, txt) { var n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; }
  /* Safari ancien : ne dépendre ni de replaceChildren ni de :scope pour l’accueil et son repli. */
  var DOMAIN_PATHS = {
    phonologie: "M5 10a6 6 0 1 1 12 0c0 3-2 4-4 6-1 1-1 4-4 4-2 0-3-1-3-3m3-7a2.5 2.5 0 1 1 4 2c-1 1-2 1-2 3",
    lettres: "M3 19c4 0 8-7 12-15 0 5-2 12-1 14 1 2 4 1 6-1M7 14c3 0 7 0 10-1",
    decodage: "M3 15l4-9 4 9m-6-3h4m4 0h8m-3-3 3 3-3 3",
    encodage: "m5 15 10-10 4 4-10 10-5 1 1-5zm8-8 4 4",
    oral: "M15 10a5 5 0 0 1-5 5H7l-4 3v-6a5 5 0 0 1 5-7h2a5 5 0 0 1 5 5zM17.5 8a3.5 3.5 0 0 1 0 5m2-7a6.5 6.5 0 0 1 0 9",
    ecrit: "M12 6C9 4 6 4 3 5v13c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zm0 0v13",
    orthographe: "M3 13l4-9 4 9m-6-3h4m4 5 3 3 5-6",   /* « A » et une coche */
    evaluation: "M9 5H5v15h14V5h-4m-6 0V3h6v4H9zm-1 9 2 2 5-5",
    calcul: "M5 4v7M2 7.5h6M14 7.5h7M3 15l5 5m0-5-5 5m11-4h7m-7 4h7",
    problemes: "M5 4h10l4 4v12H5zm9 0v5h5m-9 3a2 2 0 1 1 3 2c-1 1-1 1-1 2m0 1.8v.2",
    maths: "M5 4h14v16H5zm3 4h8m-8 5h1m3 0h1m3 0h1m-9 4h1m3 0h1m3 0h1"
  };
  function domainIcon(key, decorative) {
    var name = R.DOMAINS[key], mark = el("span", "cat-domain-icon");
    if (!name) { mark.hidden = true; return mark; }
    mark.dataset.catIcon = key;
    if (decorative) mark.setAttribute("aria-hidden", "true");
    else { mark.setAttribute("role", "img"); mark.setAttribute("aria-label", name); mark.title = name; }
    if (key === "echecs" || key === "numeration") {
      mark.classList.add("cat-domain-glyph");
      mark.textContent = key === "echecs" ? "♞" : "123";
    } else {
      var ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg"), path = document.createElementNS(ns, "path");
      svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("aria-hidden", "true"); svg.setAttribute("focusable", "false");
      path.setAttribute("d", DOMAIN_PATHS[key]); svg.append(path); mark.append(svg);
    }
    return mark;
  }
  function showContent(parent, content) { parent.textContent = ""; if (content) parent.appendChild(content); }
  var OLD_DIALOG_NOTE = "Cette commande nécessite un navigateur plus récent. La consultation et les réglages habituels restent disponibles.";
  function hasModal() { return typeof document.createElement("dialog").showModal === "function"; }
  function btn(txt, cls, fn) { var n = el("button", cls, txt); n.type = "button"; if (fn) n.addEventListener("click", fn); return n; }
  function norm(s) { return String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, "").toLowerCase(); }
  function hasCalc() { return !!(window.CalcTeacher && window.CalcTeacher.modulesReady && window.CalcTeacher.modulesReady()); }
  function tag(st) { var t = el("span", "cat-tag" + (st === "paused" ? " paused" : ""), STATUS[st] || st); t.dataset.catStatus = st; return t; }
  function spacesOf(id) {
    var a = id && R.ACTIVITIES[id], out = [];
    if (a) Object.keys(R.SPACES).forEach(function (k) { if (a.refs[k] && a.refs[k].length) out.push(R.SPACES[k]); });
    return out;
  }

  /* ---------- A3 : matrice des commandes raccordées (rien d’autre n’est lançable depuis le Catalogue) ----------
     TRY : activité du registre → type d’aperçu de zoo-connecte.html (bootExercisePreview). Chaque entrée a été prouvée sans écriture
     ni micro par tools/test_catalogue_essayer.js. Pas de « Je lis » (micro, ZooReadingRun), pas de maths (autre moteur), pas d’échecs. */
  /* Matrice « Essayer » : seulement les activités dont l’aperçu existant (?apercu=1) est prouvé sans écriture ni micro par tools/test_catalogue_essayer.js.
     Pas ici : Je lis (micro, lecture chronométrée), Je comprends (contenu relu au serveur), maths, échecs, GS, J’infère, Je décompose… tant qu’aucune preuve. */
  var TRY = {
    "lec.listen": { type: "exoecoute", name: "J’écoute" },
    "lec.phono": { type: "phono", name: "J’entends" },
    "lec.write": { type: "dictee", name: "J’écris" }
  };
  function ctx() { try { return window.ZooCatalogueCtx ? window.ZooCatalogueCtx() : null; } catch (e) { return null; } }
  function canTry(a, status) { var c; return !!(a && a.id && TRY[a.id] && !status && typeof window.ZooExercisePreview === "function" && (c = ctx()) && c.sounds && c.sounds.length); }
  /* son de l’étape (« l », « voyelles », « au, eau »…) retrouvé dans la progression de l’enseignant ; sinon le premier son */
  function soundOf(step, list) {
    if (step && step.cp && list.some(function (x) { return x.id === step.cp; })) return step.cp;
    var n = norm(step && step.name || "").replace(/[^a-z0-9]/g, ""), hit = null;
    list.forEach(function (x) { if (!hit && norm(x.label).replace(/[^a-z0-9]/g, "") === n) hit = x.id; });
    return hit;
  }
  var dialogBusy = false, cpAdvanced = false;
  /* téléphone (≤ 720 px) : explications repliées, ↑ ↓ ✕ seulement en mode « Modifier l’ordre » ; sur ordinateur tout reste affiché (CSS) */
  var folds = {}, orderMode = false;
  function wide() { return !window.matchMedia || !window.matchMedia("(max-width: 720px)").matches; }
  function fold(key, title, cls) {
    var d = document.createElement("details"), sm = document.createElement("summary");
    d.className = "cat-fold" + (cls ? " " + cls : ""); d.dataset.catFold = key; sm.textContent = title; d.append(sm);
    d.open = wide() || !!folds[key];
    d.addEventListener("toggle", function () { if (d.isConnected && !wide()) folds[key] = d.open; });
    return d;
  }
  function modal(titleTxt, build) {
    if (dialogBusy || !hasModal()) return null;
    dialogBusy = true;
    var d = el("dialog", "cat-dialog"), trigger = document.activeElement, h = el("h3", "", titleTxt);
    d.setAttribute("aria-label", titleTxt); d.append(h);
    function close() { if (!d.isConnected) return; if (d.__stop) d.__stop(); dialogBusy = false; d.remove(); if (trigger && trigger.focus && trigger.isConnected) trigger.focus(); }
    d.addEventListener("cancel", function (e) { e.preventDefault(); if (!d.dataset.locked) close(); });
    build(d, close);
    document.body.append(d);
    d.showModal();
    return d;
  }
  /* Aperçu des gestes, hors progression et sans enregistrement. Les motifs ne font pas
     partie de la banque de lettres de Ductus et n’alimentent pas les missions existantes. */
  function graphButton(s) {
    var U = window.ZooDuctus, series = U && U.graphSteps && U.graphSteps(s.index);
    if (!U || !U.trace || !series || !hasModal()) return null;
    var button = btn("▶ Essayer le tracé", "cat-chip cat-cmd", function () {
      var start;
      modal(s.name, function (d, close) {
        var host = el("div", "cat-reading-body"), msg = el("p", "cat-note"), pos = 0, api = null;
        var next = btn("Suivant", "cat-chip", function () { pos++; start(); });
        msg.setAttribute("aria-live", "polite");
        var back = btn("Fermer l’aperçu", "cat-chip", close), again = btn("Recommencer", "cat-chip", function () { start(); });
        var foot = el("div", "cat-dactions"); foot.append(again, next, back);
        d.append(el("p", "cat-note", "Aperçu sans résultat enregistré."), msg, host, foot);
        d.__stop = function () { if (api) api.stop(); };
        start = function () {
          if (!d.isConnected) return;
          if (api) api.stop();
          var entry = series[pos];
          next.hidden = true;
          msg.textContent = entry[0] + " : pars du point vert et suis les flèches.";
          api = U.trace(host, null, { shape: U.graphShape(s.index, pos), onDone: function () {
            msg.textContent = pos + 1 < series.length ? "Motif terminé. Tu peux passer au suivant." : "Tous les motifs de cet aperçu sont terminés.";
            next.hidden = pos + 1 >= series.length;
          }, onMiss: function () { msg.textContent = entry[0] + " : reprends au point vert et suis le guide."; } });
        };
      });
      if (start) start();
    });
    button.dataset.catTry = "lec.motifs";
    return button;
  }
  var READ_CONTENT = { "lec.read": "exo", "lec.listen": "exoecoute", "lec.write": "dictee" };
  function readingContent(m, branch, s, a, status) {
    var focus = m.id === "lire" && branch.level === "cp" && !status && READ_CONTENT[a.id];
    var c = focus && ctx(), sound = c && (s.cp || (c.sounds && soundOf(s, c.sounds)));
    if (!sound || !c.ready || (c.role !== "teacher" && c.role !== "admin") || typeof c.mountReading !== "function" || !hasModal()) return null;
    var b = btn("Modifier le contenu", "cat-chip cat-cmd", function () {
      modal(a.title + " · " + s.name, function (d, close) {
        d.classList.add("cat-reading-dialog");
        var target = el("div", "cat-reading-body");
        target.dataset.readingFocus = focus;
        var back = btn("Retour à l’étape", "cat-chip", close); back.autofocus = true;
        var foot = el("div", "cat-dactions"); foot.append(back);
        d.append(el("p", "cat-note", "Son « " + s.name + " ». Les modifications s’enregistrent comme dans l’éditeur habituel."), target, foot);
        var restore = c.mountReading(sound, focus, target);
        if (restore) d.__stop = restore;
        else target.append(el("p", "cat-msg err", "Ce contenu n’a pas pu être ouvert. Aucun réglage n’a été modifié."));
      });
    });
    b.dataset.catReadingEdit = a.id;
    return b;
  }

  /* ---------- Réglage d’une étape (moteur etapes.js, éditeur etapes-editeur.js) ----------
     Premier module raccordé : « Apprendre à lire › À partir de la GS » (une étape = un groupe de lettres). Tout se règle ici, dans le Catalogue :
     l’ordre, le retrait et la composition des groupes (colonne de gauche), les activités de l’étape choisie (colonne de droite, éditeur en fenêtre).
     Les données passent par le pont (gsEtapes, setGsEtape, setGsLecture) : settings.gs.lecture. Les étapes de gauche sont celles des réglages de
     l’enseignant, dans leur ordre réel ; « Bien démarrer », « Les lettres du prénom » et l’évaluation gardent leur place et leurs règles. */
  var gsFlash = "", gsForm = null;   /* message d’état de la colonne de gauche ; formulaire ouvert (« new » ou « letters:<clé> ») */
  function gsCfg() {
    var c = ctx(), G = window.ZooGSData;
    return c && G && G.groupMove && typeof c.gsEtapes === "function" && typeof c.setGsLecture === "function" ? c.gsEtapes().cfg : null;
  }
  function gsOff() {
    var c = ctx();
    return !c.ready ? "Vos réglages ne sont pas chargés : rechargez la page avant de modifier." : (c.role !== "teacher" && c.role !== "admin") ? "Ce réglage n’est pas proposé pour ce compte." : "";
  }
  function gsRest(cfg) { var used = cfg.groups.concat(cfg.retired).join(""); return Object.keys(window.ZooGSData.LETTER_SAY).filter(function (L) { return used.indexOf(L) < 0; }); }
  function spaced(g) { return g.split("").join(" "); }
  function gsSteps(m, b) {
    if (m.id !== "lettres" || b.level !== "gs" || b.steps.length < 4) return b.steps;
    var cfg = gsCfg(); if (!cfg) return b.steps;
    var reg = b.steps, out = [reg[0]], rest = gsRest(cfg);
    function mk(base, id, name, gs) { var o = {}; Object.keys(base).forEach(function (k) { o[k] = base[k]; }); o.id = id; o.name = name; o.gs = gs; return o; }
    out.push(mk(reg[1], reg[1].id, reg[1].name, { kind: "prenom", key: "prenom", title: "Les lettres du prénom", off: !cfg.prenom }));
    cfg.groups.forEach(function (g, i) { out.push(mk(reg[2], "lire.gs.g" + cfg.ids[g], "Groupe " + (i + 1) + " · " + spaced(g), { kind: "group", key: g, n: i + 1, title: "Groupe " + (i + 1) + " · " + spaced(g) })); });
    if (rest.length > 1) out.push(mk(reg[2], "lire.gs.fin", "Dernières lettres · " + rest.join(" "), { kind: "fin", key: "fin", title: "Dernières lettres · " + rest.join(" ") }));
    reg.slice(2).forEach(function (s) { if (!/^Groupe /.test(s.name)) out.push(s); });   /* les lignes qui ne sont pas des groupes (révision, évaluation) gardent leur place à la fin */
    return out;
  }
  function cpSteps(m, b) {
    var c = ctx();
    if (b.level !== "cp" || (m.id !== "lire" && m.id !== "sons-cp") || !c || !c.ready || !c.readingStages) return b.steps;
    var titles = m.id === "lire" ? ["Je décode", "Je lis et je comprends"] : ["J’entends un son dans un mot"];
    var units = c.readingStages().filter(function (x) { return m.id === "lire" ? x.read : x.phono; });
    if (!units.length) return b.steps;
    return units.map(function (x, i) {
      var id = b.id + "." + x.id;
      return { id: id, index: i, cp: x.id, name: x.label, acts: titles.filter(function (_, j) { return !j || x.compr; }).map(function (title, j) {
        return { key: id + "#" + j, id: R.BY_TITLE[title].id, title: title };
      }) };
    });
  }
  /* enregistre des réglages de groupes ({cfg} ou {err} de gs-data) ; l’écran est redessiné tout de suite, l’étape choisie ne change pas */
  function gsApply(res, okText, focusSel) {
    var c = ctx(), list = host.querySelector(".cat-scroller"), y = list ? list.scrollTop : 0;
    function again() {
      draw();
      var next = host.querySelector(".cat-scroller"), f = focusSel && host.querySelector(focusSel);
      if (next) next.scrollTop = y;
      if (f && f.disabled) f = f.parentNode.querySelector("button:not([disabled])");
      if (f) f.focus({ preventScroll: true });
    }
    if (!res || res.err) { gsFlash = "⚠️ " + ((res && res.err) || "Modification impossible."); again(); return false; }
    gsFlash = okText || "";
    Promise.resolve(c.setGsLecture(res.cfg)).then(function (r) {
      if (r && r.ok) return;
      gsFlash = "⚠️ Non enregistré : " + ((r && r.msg) || "vérifiez la connexion") + ". Un nouvel essai automatique est en cours."; again();
    }, function () { gsFlash = "⚠️ Non enregistré : vérifiez la connexion."; again(); });
    again();
    return true;
  }
  /* boutons d’un groupe dans la liste des étapes : ↑ ↓ changent l’ordre, ✕ retire du parcours (rien n’est supprimé) */
  function gsTools(step, cfg) {
    var G = window.ZooGSData, key = step.gs.key, i = cfg.groups.indexOf(key), box = el("span", "cat-step-tools"), off = gsOff();
    function tool(txt, label, kind, disabled, fn) {
      var b = btn(txt, "cat-step-tool", function (e) { e.stopPropagation(); if (!b.disabled) fn(); });
      b.setAttribute("aria-label", label); b.title = off || label; b.dataset.catGsTool = kind; b.dataset.catGsKey = key;
      if (disabled || off) b.disabled = true;
      box.append(b);
    }
    var name = "le groupe " + (i + 1) + " (" + spaced(key) + ")", sel = function (k) { return '[data-cat-gs-tool="' + k + '"][data-cat-gs-key="' + key + '"]'; };
    tool("↑", "Monter " + name, "up", i === 0, function () { gsApply(G.groupMove(gsCfg(), key, -1), "✓ Groupe monté. Les réussites des élèves restent avec leurs lettres.", sel("up")); });
    tool("↓", "Descendre " + name, "down", i === cfg.groups.length - 1, function () { gsApply(G.groupMove(gsCfg(), key, 1), "✓ Groupe descendu. Les réussites des élèves restent avec leurs lettres.", sel("down")); });
    tool("✕", "Retirer " + name + " du parcours", "retire", cfg.groups.length < 2, function () {
      var picked = state.picked && state.sid === step.id;
      if (picked) { state.picked = false; state.sid = ""; }
      gsApply(G.groupRetire(gsCfg(), key), "✓ Groupe retiré du parcours : ses lettres, ses réglages et les résultats des élèves sont gardés dans « Étapes retirées ».", '[data-cat-gs-restore="' + key + '"]');
    });
    return box;
  }
  /* saisie des lettres : mêmes règles que l’ancien écran, une lettre déjà prise est nommée avec son groupe ; rien n’est enregistré avant « Enregistrer » */
  function gsLettersForm(key, done) {
    var G = window.ZooGSData, cfg = gsCfg(), form = el("div", "cat-gs-form"), inp = el("input"), out = el("p", "cat-msg"), okB, row = el("div", "cat-dactions");
    form.dataset.catGsForm = key || "new";
    inp.type = "text"; inp.value = key ? spaced(key) : ""; inp.maxLength = 60; inp.autocapitalize = "characters"; inp.spellcheck = false; inp.autocomplete = "off";
    inp.placeholder = "Exemple : A I O R L S"; inp.setAttribute("aria-label", key ? "Lettres du groupe" : "Lettres du nouveau groupe"); inp.dataset.catGsInput = "";
    out.setAttribute("role", "status"); out.dataset.catGsCheck = "";
    function check() {
      var r = G.groupLetters(gsCfg(), key, inp.value), rest;
      okB.disabled = true; out.className = "cat-msg"; out.dataset.state = "";
      if (!G.letters(inp.value).length) { out.textContent = key ? "" : "Tapez les lettres du groupe. Lettres pas encore dans un groupe : " + (gsRest(cfg).join(" ") || "aucune") + "."; return null; }
      if (r.err) { out.className = "cat-msg err"; out.dataset.state = "err"; out.textContent = "⚠️ " + r.err; return null; }
      if (r.same) { out.textContent = "Ce sont les mêmes lettres : rien à enregistrer. Pour changer la place du groupe, utilisez les flèches ↑ ↓."; out.dataset.state = "same"; return null; }
      out.dataset.state = "ok"; okB.disabled = false;
      if (!key) { out.textContent = "Nouveau groupe : " + spaced(r.key) + ". Il est ajouté à la fin ; montez-le avec ↑ si besoin."; return r; }
      rest = "Nouvelles lettres : " + spaced(r.key) + ". C’est un nouveau groupe pour les élèves : les réussites obtenues avec " + spaced(key) + " restent dans leur historique et ne sont pas reportées, ce groupe est à refaire.";
      if (r.plan) rest += " ⚠️ Cette étape a un réglage à elle : il ne s’applique plus tel quel. Ses activités sont recopiées pour les nouvelles lettres, sans aucun acquis.";
      out.textContent = rest; out.dataset.plan = r.plan ? "1" : "";
      return r;
    }
    okB = btn(key ? "Enregistrer les nouvelles lettres" : "Créer le groupe", "cat-primary", function () {
      var r = check(); if (!r) return;
      gsForm = null;
      if (key && state.sid) state.sid = "lire.gs.g" + r.cfg.ids[r.key];
      gsApply({ cfg: r.cfg }, key ? "✓ Lettres du groupe enregistrées : " + spaced(r.key) + "." : "✓ Groupe créé : " + spaced(r.key) + ".", key ? "[data-cat-gs-edit]" : "[data-cat-gs-new]");
      if (done) done();
    });
    okB.dataset.catGsOk = "";
    var cancel = btn("Annuler", "cat-chip", function () { gsForm = null; draw(); var b = host.querySelector(key ? "[data-cat-gs-edit]" : "[data-cat-gs-new]"); if (b) b.focus(); });
    cancel.dataset.catGsCancel = "";
    inp.addEventListener("input", check);
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); if (!okB.disabled) okB.click(); } });
    row.append(cancel, okB);
    form.append(el("label", "cat-field", key ? "Lettres de ce groupe (la saisie change la composition ; les flèches changent l’ordre)" : "Lettres du nouveau groupe"), inp, out, row);
    form.firstChild.htmlFor = inp.id = "catGsInput" + (key || "New");
    check();
    setTimeout(function () { if (inp.isConnected) inp.focus(); }, 0);
    return form;
  }
  /* sous la liste : message, création d’un groupe, étapes retirées */
  function gsLeftExtras(left, cfg) {
    var G = window.ZooGSData, c = ctx(), off = gsOff(), msg = el("p", "cat-msg", gsFlash), rest = gsRest(cfg);
    msg.setAttribute("role", "status"); msg.dataset.catGsMsg = ""; if (/^⚠️/.test(gsFlash)) msg.classList.add("err");
    left.append(msg);
    if (gsForm === "new") left.append(gsLettersForm(null));
    else {
      var nb = btn("+ Créer un groupe de lettres", "cat-chip", off ? null : function () { gsForm = "new"; gsFlash = ""; draw(); });
      nb.dataset.catGsNew = ""; if (off || cfg.groups.length >= 12) { nb.disabled = true; nb.title = off || "Douze groupes au plus."; }
      left.append(nb);
    }
    if (rest.length === 1) left.append(el("p", "cat-note", "Lettre sans groupe : " + rest[0] + ". Elle est vue avec le dernier groupe."));
    if (cfg.retired.length) {
      var box = fold("retirees", "Étapes retirées (" + cfg.retired.length + ")", "cat-gs-retired"); box.dataset.catGsRetired = String(cfg.retired.length);
      box.append(el("p", "cat-note", "Elles ne sont plus proposées aux élèves. Rien n’est supprimé : lettres, réglages et résultats sont gardés."));
      cfg.retired.forEach(function (g) {
        var row = el("div", "cat-gs-retired-row"), b = btn("↩ Remettre", "cat-chip", off ? null : function () {
          gsApply(G.groupRestore(gsCfg(), g), "✓ Groupe remis à la fin du parcours, avec ses lettres et ses réglages. Montez-le avec ↑ si besoin.", '[data-cat-gs-tool="up"][data-cat-gs-key="' + g + '"]');
        });
        b.dataset.catGsRestore = g; b.setAttribute("aria-label", "Remettre le groupe " + spaced(g) + " dans le parcours"); if (off) { b.disabled = true; b.title = off; }
        row.append(el("span", "", spaced(g) + (cfg.etapes.steps[g] ? " · réglage gardé" : "")), b);
        box.append(row);
      });
      left.append(box);
    }
    if (off) left.append(el("small", "cat-note cat-off", off));
    void c;
  }
  function gsEtapeAdapter(info, cfg) {
    var G = window.ZooGSData, E = window.ZooEtapes, SAMPLE = "Léa", groups = G.groupsFor(cfg, SAMPLE), gi = 0;
    groups.forEach(function (g, i) { if (G.etapeKey(cfg, g) === info.key) gi = i; });
    function cc(it) { return G.ETAPE.content(it.act, it.c); }
    var K = window.ZooGSCarte, BANK = K && G.BANK ? G.BANK.filter(function (a) { return !!K.INFO[a]; }) : [];
    var mine = info.kind === "prenom" ? null : info.kind === "group" ? info.key.split("") : (groups[gi] ? groups[gi].letters : []);   /* lettres de l’étape (prénom : propres à chaque élève) */
    var here = mine ? "les lettres de ce groupe (" + mine.join(" ") + ")" : "les lettres du prénom de l’élève";
    /* ce que fait l’activité et ce qui la fait réussir : textes de gs-carte.js (HOW) ; les cinq premières activités du « + » n’y sont pas */
    var HOW5 = {
      debut: { what: "4 images nommées : toucher celle qui commence comme le mot entendu (un palier de l’activité)", rule: "Palier gagné quand la série est réussie" },
      fin: { what: "4 images nommées : toucher celle qui finit comme le mot entendu (un palier de l’activité)", rule: "Palier gagné quand la série est réussie" },
      phono: { what: "les images où l’on entend le son (8 images) : un son de votre progression des sons", rule: "Son gagné avec une erreur permise" },
      infer: { what: "des histoires écoutées, une question et trois réponses illustrées (une série)", rule: "Série faite quand les histoires sont écoutées ; la bonne réponse est comptée histoire par histoire" },
      ductus: { what: "le tracé en cursive des lettres de cette étape, sur les lignes du cahier", rule: "Lettre faite quand son tracé est terminé" }
    };
    /* d’où vient le contenu de chaque activité : seules trois activités suivent les lettres du groupe, les autres ont leur propre progression */
    var SONS = "votre progression des sons (pas les lettres du groupe) : le son suivant de l’élève", OWN = "un exercice de plus de cette activité, là où l’élève en est (elle a sa propre progression, indépendante des lettres)";
    var SRC = {
      ductus: [here, here + ", à retracer (3 au plus par révision)"],
      trois: [here + ", dès que toutes leurs écritures sont validées (sinon l’évaluation attend, sans bloquer)", "l’évaluation de ce groupe, avec un autre tirage (seulement quand ses écritures sont validées)"],
      lettres: ["les lettres et les sons que l’élève a déjà travaillés : surtout ceux où il s’est trompé, et quelques anciens qu’il réussit (rien tant qu’il n’en a pas travaillé trois)", "une série adaptée sur les lettres de ce groupe (si l’élève en a travaillé assez)"],
      syll: ["ses niveaux de mots à écouter (cahier GS), dans l’ordre"], phonogs: ["ses 23 étapes de sons, dans l’ordre"], trouve: ["ses sons, dans l’ordre"],
      debut: ["ses paliers, dans l’ordre"], fin: ["ses paliers, dans l’ordre"], infer: ["ses séries d’histoires, dans l’ordre"],
      phono: [SONS], read: [SONS], write: [SONS], listen: [SONS], compr: [SONS], decomp: [SONS],
      vocab: ["votre progression du vocabulaire : l’imagier suivant de l’élève"], tuiles: ["ses paires d’écritures qui se ressemblent, dans l’ordre"]
    };
    function how(act) { return (K.HOW && K.HOW[act]) || HOW5[act] || { what: K.INFO[act].name, rule: "Règles de l’activité" }; }
    /* ce qu’UN passage de l’activité demande vraiment (règles du jeu, sans rien inventer) : [nombre, un, plusieurs] */
    var LOAD = {
      syll: [8, "mot à écouter", "mots à écouter"], trouve: [6, "mot à écouter", "mots à écouter"], phonogs: [8, "image à écouter", "images à écouter"], phono: [8, "image à écouter", "images à écouter"],
      decomp: [2, "mot à décomposer", "mots à décomposer"], vocab: [6, "mot d’imagier", "mots d’imagier"], compr: [8, "mot à relier à son image", "mots à relier à leur image"], tuiles: [20, "bonne tuile", "bonnes tuiles"],
      read: [1, "lecture d’une minute", "lectures d’une minute"], write: [1, "dictée du son", "dictées du son"], listen: [1, "série d’écoute", "séries d’écoute"],
      debut: [1, "série d’images", "séries d’images"], fin: [1, "série d’images", "séries d’images"], infer: [1, "série d’histoires", "séries d’histoires"], lettres: [8, "lettre ou son à retrouver", "lettres ou sons à retrouver"]
    };
    var SERIES = G.SERIE || {};
    /* série réglable (gs-data.js › SERIE) : sans réglage enregistré, les règles du jeu (8 mots, 7 bonnes réponses pour les syllabes) */
    function serieOf(act, it) { var S = SERIES[act], c = cc(it);
      if (act === "lettres" && !c.words && window.ZooGSRevise) { var rq = ((gsCfg() || {}).revise || { q: S.n }).q; return { words: rq, good: window.ZooGSRevise.needOf(rq, 0) }; }   /* sans réglage de la ligne : le réglage général de « Je révise » */
      return c.words ? { words: c.words, good: c.good } : { words: S.n, good: S.n - S.err }; }
    /* d’où vient ce que l’élève reçoit, en quelques mots (ligne de la liste) */
    function source(act) {
      if (act === "ductus" || act === "trois" || !G.ETAPE.bank[act]) return mine ? "Lettres du groupe" : "Lettres du prénom de l’élève";
      if (act === "lettres") return "Lettres et sons déjà travaillés par l’élève";
      return "Progression : propre à l’activité";
    }
    function bank(act) {
      if (BANK.indexOf(act) < 0) return null;
      var h = how(act), src = SRC[act] || ["sa propre progression"], S = SERIES[act], o;
      o = { what: h.what, rule: h.rule, content: src[0], rev: src[1] || OWN, max: act === "ductus" ? 1 : K.MAXN, source: source(act),
        count: function (it) {
          if (act === "ductus") return mine ? { n: mine.length, unit: "tr", key: "tr", one: "lettre à tracer", many: "lettres à tracer", label: mine.length > 1 ? "lettres à tracer" : "lettre à tracer", detail: "Les lettres de ce groupe : " + mine.join(" ") + " (sans celles déjà vues dans le prénom de l’élève)" } : { n: null, unit: "tr", label: "les lettres du prénom à tracer" };
          if (act === "trois") return mine ? { n: mine.length, unit: "u", key: "ev", one: "lettre à évaluer", many: "lettres à évaluer", label: mine.length > 1 ? "lettres à évaluer" : "lettre à évaluer", detail: "Chaque lettre du groupe, dans toutes ses écritures" } : { n: null, unit: "u", label: "les lettres du prénom à évaluer" };
          var L = LOAD[act] || [1, "exercice", "exercices"], passes = Math.min(it.need, K.MAXN), per = S ? serieOf(act, it).words : L[0], n = per * passes;
          return { n: n, unit: "u", key: L[2], one: L[1], many: L[2], label: n > 1 ? L[2] : L[1], detail: passes > 1 ? passes + " passages de l’activité × " + per : "" };
        } };
      if (S) {
        o.serie = { label: act === "lettres" ? "Nombre de questions" : act === "phonogs" ? "Nombre d’images à écouter" : "Nombre de mots à écouter", lo: S.lo, hi: S.hi,
          get: function (it) { return serieOf(act, it); },
          set: function (it, w, g) { var c = cc(it); c.words = w; c.good = g; it.c = G.ETAPE.content(act, c); } };
        o.whatOf = function (it) { var v = serieOf(act, it); return act === "lettres" ? v.words + " questions sur des lettres et des sons déjà travaillés par l’élève : surtout ceux où il s’est trompé, et quelques anciens qu’il réussit" : act === "syll" ? v.words + " mots à écouter un par un (ni texte, ni article, ni découpage) : toucher 1, 2, 3 ou 4 syllabes" : act === "trouve" ? v.words + " mots à écouter : une case par syllabe, toucher la case où l’on entend le son" : "les images où l’on entend le son, comme « J’entends » (" + v.words + " images, mêmes mots)"; };
        o.ruleOf = function (it) { var v = serieOf(act, it); if (act === "lettres") return "« Bravo » avec " + v.good + (v.good > 1 ? " bonnes réponses" : " bonne réponse") + " sur " + v.words + " ; la suite s’ouvre quel que soit le score, les résultats sont gardés à part pour le suivi"; return (act === "syll" ? "Niveau gagné" : act === "trouve" ? "Son gagné" : "Étape gagnée") + " avec " + v.good + (v.good > 1 ? " bonnes réponses" : " bonne réponse") + " sur " + v.words + (act === "phonogs" ? " ; 23 étapes, jamais la 24e" : ""); };
      }
      return o;
    }
    /* un identifiant = un intitulé : celui du registre (catalogue-registre.js › gsTitle) ; l’icône est celle du domaine, posée par la ligne */
    function bname(a) { return R.gsTitle(a) || ((K.INFO[a].badge ? K.INFO[a].badge + " · " : "") + K.INFO[a].name); }
    var missing = [{ name: "➕ Maths et ♟️ échecs", why: "hors de la banque de français : ils se règlent dans le parcours de maths" }];
    ((K && K.FAMILIES) || []).forEach(function (f) { if (f.id !== "maths") f.out.forEach(function (x) { missing.push({ name: f.icon + " " + x.name, why: x.why }); }); });
    missing.push({ name: "📍 Diagnostic de positionnement et 🩺 diagnostic de lecture", why: "ils sont prévus pour le CP et se donnent depuis la fiche de l’élève" });
    function ord(act) { return !!G.COMP[act] && G.COMP[act].act === "ordre"; }
    function plusText(p) { return !p ? "" : p.m === "upto" ? "lettres complétées jusqu’à " + p.n : p.m === "add" ? "+ " + p.n + (p.n > 1 ? " autres lettres" : " autre lettre") : "+ " + spaced(p.l); }
    return {
      acts: G.COMPS.lecture.map(function (k) { return { id: k.id, name: R.gsTitle(k.id) || k.nom, group: "Activités des lettres", what: k.mission ? k.mission.charAt(0).toUpperCase() + k.mission.slice(1) : "", content: here }; })
        .concat(BANK.map(function (a) { return { id: a, name: bname(a), group: "Autres activités de français", what: how(a).what.charAt(0).toUpperCase() + how(a).what.slice(1), content: (SRC[a] || [""])[0] }; })),
      bank: bank, missing: missing,
      name: function (act) { return bank(act) ? bname(act) : (R.gsTitle(act) || (G.COMP[act] || {}).nom || act); },
      next: info.key === "fin" ? "la suite du parcours" : "le groupe suivant",
      clean: function (plan) { return E.planClean(plan, G.ETAPE); },
      newId: function (used) { var all = { steps: JSON.parse(JSON.stringify(cfg.etapes.steps)) }; all.steps.zz = { items: used.map(function (id) { return { id: id }; }) }; return E.newId(all); },
      sig: function (it) { return E.sigOf({ act: it.act, c: cc(it) }, G.ETAPE); },
      def: function (act, kind) { var d = G.ETAPE.def(act, kind); return { q: d.q, need: d.need, seuil: d.seuil, c: G.ETAPE.content(act, null) }; },
      label: function (it) { return G.etapeLabel({ act: it.act, c: cc(it) }); },
      initial: function () { return G.etapeLegacy(cfg, info.key, SAMPLE); },
      level: {
        get: function (it) { return bank(it.act) ? 0 : cc(it).n; },
        set: function (it, n) { if (bank(it.act)) { it.c = cc(it); return; } it.c = cc(it); it.c.n = n; it.c = cc(it); },
        range: function (act) { return bank(act) ? { lo: 1, hi: 1, label: "Exercices", unit: "exercice" } : ord(act) ? { lo: 3, hi: 6, label: "Lettres à ranger", unit: "lettres à ranger" } : { lo: 2, hi: 8, label: "Choix proposés", unit: "choix" }; }
      },
      source: source,
      extra: function (it) { return bank(it.act) ? (it.act === "trouve" && cc(it).from ? "après l’étape " + cc(it).from + " de « J’entends un son dans un mot »" : "") : plusText(cc(it).plus); },
      advanced: function (it, changed) {
        function sel(label, value, options, set, key) {
          var w = el("label", "et-field"), s = el("select");
          options.forEach(function (o) { var x = el("option", "", o[1]); x.value = String(o[0]); s.append(x); });
          s.value = String(value); s.dataset.et = key; s.addEventListener("change", function () { set(s.value); });
          w.append(el("span", "", label), s); return w;
        }
        if (it.act === "trouve") {   /* « Je trouve le son » : ouverte seulement après une étape de « J’entends un son dans un mot » (10 dans le parcours habituel) */
          var fo = [[0, "Tout de suite"]], f; for (f = 1; f <= 23; f++) fo.push([f, "Après l’étape " + f + " de « J’entends un son dans un mot »"]);
          it.c = cc(it);
          return sel("Proposer l’activité", it.c.from, fo, function (v) { it.c = { from: Number(v) }; changed(); }, "from");
        }
        if (ord(it.act) || bank(it.act)) return null;
        var box = el("div", "et-gs"), c = it.c = cc(it), ex = el("small", "et-ex");
        function example() {
          var T = G.etapeTargets(groups, gi, it.c);
          ex.textContent = "Exemple pour « " + SAMPLE + " » : lettres cibles " + T.base.join(" ") + (T.extra.length ? " + " + T.extra.join(" ") + " (vraies cibles, pas seulement de mauvaises réponses)" : "") + ".";
        }
        var mode = c.plus ? c.plus.m : "none", extra = el("div", "et-extra");
        var drawExtra = function () {
          extra.textContent = "";
          var p = it.c.plus;
          if (!p) return;
          if (p.m === "list") {
            var w = el("label", "et-field"), i = el("input"); i.type = "text"; i.value = p.l.split("").join(" "); i.maxLength = 30; i.autocapitalize = "characters"; i.dataset.et = "list";
            i.addEventListener("input", function () { var l = G.letters(i.value).slice(0, 12).join(""); if (l) { it.c.plus = { m: "list", l: l }; changed(); example(); } });
            w.append(el("span", "", "Lettres ajoutées"), i); extra.append(w);
          } else {
            var opts = []; for (var k = p.m === "upto" ? 3 : 1; k <= (p.m === "upto" ? 10 : 8); k++) opts.push([k, p.m === "upto" ? "au moins " + k + " lettres cibles" : "+ " + k + (k > 1 ? " lettres" : " lettre")]);
            extra.append(sel(p.m === "upto" ? "Compléter jusqu’à" : "Nombre de lettres ajoutées", p.n, opts, function (v) { it.c.plus.n = Number(v); changed(); example(); }, "plusn"));
          }
        };
        box.append(sel("Lettres cibles", mode, [["none", "Les lettres de l’étape seulement"], ["add", "Ajouter d’autres lettres comme cibles"], ["upto", "Compléter si l’étape a peu de lettres (prénom court)"], ["list", "Ajouter des lettres précises"]], function (v) {
          if (v === "none") delete it.c.plus; else it.c.plus = v === "add" ? { m: "add", n: 3 } : v === "upto" ? { m: "upto", n: 6 } : { m: "list", l: (G.etapeTargets(groups, gi, { plus: { m: "add", n: 2 } }).extra.join("") || "A") };
          it.c = cc(it); drawExtra(); changed(); example();
        }, "plus"), extra);
        drawExtra(); example(); box.append(ex);
        return box;
      }
    };
  }
  /* Volet de droite d’une étape de lettres GS (21/12/2026, demandé par Gabriel) : UNE liste, dans l’ordre réel où l’élève fera les activités.
     Chaque ligne : ↑ ↓ (ordre), interrupteur (désactiver sans perdre les réglages), roue crantée (réglages de cette activité, « Revoir plus tard »).
     En bas : « + Ajouter une activité » (banque de français). Chaque geste enregistre tout de suite le plan de CETTE étape (setGsEtape) ; une étape
     encore au parcours habituel montre sa vraie liste, et régler une ligne garde les autres telles quelles. */
  /* « ▶ Essayer » d’une activité GS : raison pour laquelle elle n’est pas (encore) essayable sans écriture ; "" = essayable.
     Chaque activité essayable est prouvée sans écriture par tools/test_etapes_essayer.js. */
  var GS_NOTRY = {
    read: "la lecture d’une minute utilise le micro et le chronomètre",
    compr: "ses images sont relues sur le serveur",
    vocab: "les imagiers sont chargés depuis le serveur",
    tuiles: "la partie de Tuiles n’est pas encore prouvée sans écriture"
  };
  function gsLetterActs(A, rows) { var X = window.ZooEtapesEditor, out = []; rows.forEach(function (r) { if (!A.bank(r.act) && r.musts.length && !X.off(r) && out.indexOf(r.act) < 0) out.push(r.act); }); return out; }
  function gsTryWhy(act, A, rows, letters) {
    var G = window.ZooGSData;
    if (!A.bank(act)) return "";
    if (GS_NOTRY[act]) return GS_NOTRY[act];
    if (act === "trois" && G.evalWritings(gsLetterActs(A, rows)).length < 2) return "l’évaluation demande au moins deux écritures actives dans ce groupe";
    return "";
  }
  function gsTry(info, A, rows, r) {
    var c = ctx(), G = window.ZooGSData, X = window.ZooEtapesEditor, cfg = gsCfg(); if (!c || !cfg) return;
    var payload = c.preview("gsetape", ""), B = A.bank(r.act), it = r.musts[0] || r.rev, demo = info.kind === "prenom" ? "Léa" : "";
    var letters = info.kind === "group" ? info.key.split("") : info.kind === "prenom" ? G.letters(demo) : (G.groupsFor(cfg, "").filter(function (g) { return G.etapeKey(cfg, g) === info.key; })[0] || { letters: [] }).letters;
    var note = "", et = { key: info.key, act: r.act, letters: letters, prenom: demo, comps: gsLetterActs(A, rows) };
    payload.settings.gs = { lecture: JSON.parse(JSON.stringify(cfg)) };
    if (!B) {   /* activité de lettres : le palier de la ligne tel qu’il est réglé (identifiants provisoires pour une étape encore au parcours habituel ; rien n’est enregistré) */
      var fl = JSON.parse(JSON.stringify(X.flat(rows))), used = [], at = X.flat(rows).indexOf(it), plan;
      fl.forEach(function (x) { delete x.off; if (x.id) used.push(x.id); });
      fl.forEach(function (x) { if (!x.id) { x.id = A.newId(used); used.push(x.id); } });
      plan = A.clean({ items: fl }); if (!plan) return;
      payload.settings.gs.lecture.etapes = payload.settings.gs.lecture.etapes || { steps: {} }; payload.settings.gs.lecture.etapes.steps[info.key] = plan;
      et.id = fl[at].id;
      note = (info.kind === "prenom" ? "Prénom de démonstration : " + demo + " (lettres " + letters.join(" ") + ")" : "Lettres " + letters.join(" ")) + " · " + A.level.get(it) + " " + A.level.range(r.act).unit + " · " + it.q + " questions, réussite à " + it.seuil + " %" + (r.musts.length > 1 ? " · premier palier de la ligne" : "");
    } else if (B.serie) {
      var v = B.serie.get(it); et.words = v.words; et.good = v.good;
      note = (r.act === "lettres" ? "Élève de démonstration fictif (deux groupes de lettres, deux sons, quelques erreurs inventées)" : "Niveau de démonstration (le premier de l’activité, pas celui d’un élève)") + " · " + v.words + (r.act === "lettres" ? " questions" : r.act === "phonogs" ? " images" : " mots") + ", " + v.good + (v.good > 1 ? " bonnes réponses nécessaires" : " bonne réponse nécessaire");
    } else if (r.act === "ductus" || r.act === "trois") note = (info.kind === "prenom" ? "Prénom de démonstration : " + demo + " · lettres " : "Lettres du groupe : ") + letters.join(" ");
    else note = "Niveau de démonstration (le premier de l’activité, pas celui d’un élève)";
    payload.etape = et;
    window.ZooExercisePreview("zoo-connecte.html", payload);
    var dl = document.querySelectorAll("dialog.exercise-preview"), last = dl[dl.length - 1];
    if (last && last.firstChild) { var p = el("p", "cat-preview-note", note + ". Aucun résultat, aucune progression, aucune récompense."); p.dataset.catPreviewNote = ""; last.firstChild.after(p); }
  }
  function etapeBlock(m, b, s) {
    var c = ctx(), G = window.ZooGSData, E = window.ZooEtapes, X = window.ZooEtapesEditor;
    if (!s.gs || !c || !G || !E || !G.etapeLegacy || !X || !X.rows || typeof c.setGsEtape !== "function" || !gsCfg()) return null;
    var info = s.gs, box = el("section", "cat-etape"), flash = "", NEED = "Gardez au moins une activité de lettres active dans ce groupe : c’est elle qui fait passer à la suite.";
    box.dataset.catEtape = info.key;
    function paint(focusSel) {
      var cfg = gsCfg(), plan = cfg.etapes.steps[info.key], A = gsEtapeAdapter(info, cfg), off = !hasModal() ? OLD_DIALOG_NOTE : gsOff(), locked = gsOff();
      showContent(box);
      box.dataset.catEtapeState = plan ? "saved" : "legacy";
      /* composition de l’étape */
      if (info.kind === "prenom") {
        var lab = el("label", "cat-gs-check"), cb = el("input"); cb.type = "checkbox"; cb.checked = cfg.prenom; cb.dataset.catGsPrenom = ""; if (gsOff()) cb.disabled = true;
        cb.addEventListener("change", function () { var next = JSON.parse(JSON.stringify(gsCfg())); next.prenom = cb.checked; gsApply({ cfg: next }, cb.checked ? "✓ Les élèves commencent par les lettres de leur prénom." : "✓ L’étape du prénom n’est plus proposée. Les résultats des élèves sont gardés.", "[data-cat-gs-prenom]"); });
        lab.append(cb, el("span", "", "Commencer par les lettres du prénom de l’élève"));
        box.append(lab, el("p", "cat-note", "Chaque élève travaille les lettres de son propre prénom (au moins deux lettres différentes). Elles ne reviennent pas dans les groupes suivants."));
        if (!cfg.prenom) { box.append(el("p", "cat-etape-state", "⚪ Étape non proposée : cochez la case pour la remettre.")); return; }
      } else if (info.kind === "group") {
        var lt = el("div", "cat-gs-letters"); lt.dataset.catGsLetters = info.key;
        if (gsForm === "letters:" + info.key) lt.append(gsLettersForm(info.key));
        else {
          var eb = btn("✏️ Modifier les lettres", "cat-chip", gsOff() ? null : function () { gsForm = "letters:" + info.key; paint(); });
          eb.dataset.catGsEdit = info.key; if (gsOff()) { eb.disabled = true; eb.title = gsOff(); }
          lt.append(el("b", "cat-gs-lettersline", "Lettres du groupe : " + spaced(info.key)), eb);
        }
        box.append(lt);
      } else box.append(el("p", "cat-note", "Lettres qui ne sont dans aucun groupe : elles sont vues à la fin. Pour les placer ailleurs, créez un groupe de lettres."));
      /* la liste des activités de CETTE étape */
      var rows = X.rows(JSON.parse(JSON.stringify(plan ? plan.items : A.initial().items)), A), mine0 = info.kind === "group" ? info.key.split("") : null;
      function lettersOn(list) { return list.some(function (r) { return !A.bank(r.act) && r.musts.length && !X.off(r); }); }
      function sel(i, k) { return '[data-cat-etape-pos="' + i + '"] [data-cat-etape-tool="' + k + '"]'; }
      /* enregistre la liste (identifiants créés pour les éléments nouveaux) ; l’écran est redessiné tout de suite */
      function commit(list, okText, focus) {
        var fl = X.flat(list), used = [], next;
        fl.forEach(function (it) { if (it.id) used.push(it.id); });
        fl.forEach(function (it) { if (!it.id) { it.id = A.newId(used); used.push(it.id); } });
        if (fl.length > E.MAX) { flash = "⚠️ Ce groupe a déjà " + E.MAX + " paliers : retirez-en un avant d’en ajouter."; paint(focus); return Promise.resolve({ ok: false, msg: "trop de paliers dans ce groupe" }); }
        next = lettersOn(list) ? A.clean({ items: fl }) : null;
        if (!next) { flash = "⚠️ " + NEED; paint(focus); return Promise.resolve({ ok: false, msg: NEED }); }
        var p = c.setGsEtape(info.key, next);
        flash = okText; paint(focus);
        return Promise.resolve(p).then(function (r) { return r || { ok: false }; }, function () { return { ok: false }; }).then(function (r) {
          if (!r.ok) { flash = "⚠️ Non enregistré : " + (r.msg || "vérifiez la connexion") + ". Un nouvel essai automatique est en cours."; paint(focus); }
          return r;
        });
      }
      var T = X.total(rows, A), nOn = rows.filter(function (r) { return !X.off(r); }).length;
      box.append(el("h4", "", info.kind === "group" ? "Activités de ce groupe, dans l’ordre" : "Activités de cette étape, dans l’ordre"));
      box.append(el("p", "cat-etape-state", plan ? "✅ Liste réglée par vous, pour " + (info.kind === "group" ? "ce groupe" : "cette étape") + " seulement : c’est ce que fait l’élève." : "⚪ Parcours habituel du Zoo : c’est ce que fait l’élève. Régler une ligne garde les autres telles quelles."));
      var tot = el("p", "cat-etape-sum"), tu = {}; T.order.forEach(function (k) { tu[k] = T.units[k].n; });
      tot.dataset.catEtapeTotal = ""; tot.dataset.q = String(T.q); tot.dataset.units = JSON.stringify(tu);
      tot.append(el("b", "", "Minimum avant " + A.next + " : " + (T.parts.length ? T.parts.join(" · ") : "rien d’obligatoire") + "."), el("small", "", "Activités actives et faites dans le groupe ; hors révisions et nouveaux essais après un échec. Chaque activité est comptée dans son unité : rien n’est converti en questions."));
      box.append(tot);
      var table = el("ol", "cat-etape-rows");
      rows.forEach(function (r, i) {
        var li = el("li", "cat-etape-row"), mainC = el("div", "cat-etape-main"), tools = el("div", "cat-etape-tools"), B = A.bank(r.act), isOff = X.off(r), it = r.musts[0] || r.rev, name = A.name(r.act, true), mn = X.min(r, A), rt = X.revText(r);
        li.dataset.catEtapeRow = r.act; li.dataset.catId = R.gsId(r.act); li.dataset.catEtapePos = String(i); li.dataset.kind = B ? "bank" : "must"; li.dataset.off = isOff ? "1" : "0"; li.dataset.rev = !r.rev ? "0" : r.musts.length ? "1" : "only";
        li.dataset.ids = X.all(r).map(function (x) { return x.id || ""; }).join(" "); li.dataset.min = mn && mn.n != null ? String(mn.n) : "";
        /* réglages de la ligne, pour les essais et les lecteurs d’écran (le détail visible est dans la roue crantée) */
        if (!B) { var lv0 = r.musts.length ? r.musts : [r.rev]; li.dataset.sum = lv0.map(function (x) { return A.level.get(x); }).join(" puis ") + "|" + it.q + "|" + it.seuil + " % (" + X.good(it.q, it.seuil) + " sur " + it.q + ")|" + it.need; }
        else li.dataset.sum = B.serie ? B.serie.get(it).words + "|" + B.serie.get(it).good : "";
        var title = el("strong", "", name); mainC.append(el("span", "cat-etape-no", String(i + 1)), domainIcon(R.gsDomain(r.act)), title);
        if (isOff) { var tg = el("span", "cat-etape-tag", "Désactivée"); tg.dataset.catEtapeOff = ""; mainC.append(tg); }
        if (!r.musts.length) { var ro = el("span", "cat-etape-tag", "Seulement en révision"); mainC.append(ro); }
        /* sous le titre : la charge réelle de l’activité dans ce groupe, puis d’où vient son contenu (le détail est dans la roue crantée) */
        var src = A.source(r.act) + (!B && A.extra(it) ? " (" + A.extra(it) + ")" : ""), load = el("small", "cat-etape-load");
        load.dataset.catEtapeLoad = ""; load.dataset.unit = mn ? mn.unit : "";
        if (mn) { var lb = el("b", "", mn.short.charAt(0).toUpperCase() + mn.short.slice(1)); lb.dataset.catEtapeMin = ""; load.append(lb, document.createTextNode(" · ")); }
        var sp = el("span", "", src); sp.dataset.catEtapeSrc = ""; load.append(sp);
        mainC.append(load);
        var adv = []; if (r.musts.length && !B && it.every > 1) adv.push("une séance sur " + it.every); if (B && A.extra(it)) adv.push(A.extra(it));
        if (adv.length) { var t = el("small", "cat-etape-adv", adv.join(" · ")); t.dataset.catEtapeAdv = ""; mainC.append(t); }
        if (rt) { var rl = el("small", "cat-etape-rev", "🔁 " + rt + "."); rl.dataset.catEtapeRev = String(r.rev.after); mainC.append(rl); }
        /* « ▶ Essayer » : le vrai exercice en aperçu, avec les réglages de cette ligne ; sinon la raison, sans bouton inopérant */
        var why = gsTryWhy(r.act, A, rows, mine0);
        if (!why) {
          var tb = btn("▶ Essayer", "cat-chip cat-etape-try", function () { gsTry(info, A, rows, r); });
          tb.dataset.catEtapeTry = r.act; tb.setAttribute("aria-label", "Essayer « " + name + " » comme un élève, sans rien enregistrer");
          if (!hasModal() || typeof window.ZooExercisePreview !== "function") { tb.disabled = true; tb.title = OLD_DIALOG_NOTE; }
          tools.append(tb);
        } else { var nt = el("small", "cat-etape-notry", "Pas encore essayable ici : " + why + "."); nt.dataset.catEtapeNotry = r.act; mainC.append(nt); }
        function tool(txt, label, kind, disabled, fn) {
          var x = btn(txt, "cat-step-tool", function () { if (!x.disabled) fn(); });
          x.setAttribute("aria-label", label); x.title = label; x.dataset.catEtapeTool = kind; x.disabled = !!disabled || !!locked; tools.append(x); return x;
        }
        tool("↑", "Monter « " + name + " »", "up", i === 0, function () { var l = rows.slice(); l[i] = l[i - 1]; l[i - 1] = r; commit(l, "✓ Ordre enregistré pour ce groupe.", sel(i - 1, "up")); });
        tool("↓", "Descendre « " + name + " »", "down", i === rows.length - 1, function () { var l = rows.slice(); l[i] = l[i + 1]; l[i + 1] = r; commit(l, "✓ Ordre enregistré pour ce groupe.", sel(i + 1, "down")); });
        var sw = tool("", (isOff ? "Activer « " : "Désactiver « ") + name + " »", "toggle", false, function () {
          X.all(r).forEach(function (x) { if (isOff) delete x.off; else x.off = true; });
          if (!lettersOn(rows)) { X.all(r).forEach(function (x) { delete x.off; }); flash = "⚠️ " + NEED; paint(sel(i, "toggle")); return; }
          commit(rows, isOff ? "✓ « " + name + " » est de nouveau proposée, avec ses réglages." : "✓ « " + name + " » est désactivée : ses réglages sont gardés, elle n’est plus proposée.", sel(i, "toggle"));
        });
        sw.className = "cat-switch"; sw.setAttribute("role", "switch"); sw.setAttribute("aria-checked", String(!isOff)); sw.append(el("span", "cat-switch-dot"));
        var gear = tool("⚙", "Régler « " + name + " »", "gear", !!off, function () {
          X.edit({ row: r, adapter: A, ids: X.flat(rows).map(function (x) { return x.id; }).filter(Boolean), room: E.MAX - X.flat(rows).length, off: isOff,
            scope: info.title + " — ces réglages ne changent que cette activité, dans " + (info.kind === "group" ? "ce groupe" : "cette étape") + ".",
            check: function (nr) { var l = rows.slice(); if (nr) l[i] = nr; else l.splice(i, 1); return lettersOn(l) ? "" : NEED; },
            save: function (nr) { var l = rows.slice(); if (nr) l[i] = nr; else l.splice(i, 1); return commit(l, "", nr ? sel(i, "gear") : "[data-cat-etape-add]"); },
            done: function (saved, text) { if (saved) { flash = text; paint(sel(i, "gear")); } }
          });
        });
        gear.classList.add("cat-gear");
        li.append(mainC, tools); table.append(li);
      });
      box.append(table);
      var addB = btn("+ Ajouter une activité", "cat-chip cat-cmd cat-etape-add", off ? null : function () {
        X.add({ adapter: A, scope: info.title + " — l’activité est ajoutée à " + (info.kind === "group" ? "ce groupe" : "cette étape") + " seulement.",
          pick: function (act) {
            var d = A.def(act, "must"), l = rows.slice();
            l.push({ act: act, musts: [{ act: act, kind: "must", every: 1, q: d.q, need: d.need, seuil: d.seuil, c: d.c }], rev: null });
            commit(l, "✓ « " + A.name(act) + " » ajoutée à la fin de la liste. Réglez-la avec la roue crantée.", sel(l.length - 1, "gear"));
          } });
      });
      addB.dataset.catEtapeAdd = info.key;
      if (off) { addB.disabled = true; addB.setAttribute("aria-disabled", "true"); addB.title = off; }
      box.append(addB);
      if (off) box.append(el("small", "cat-note cat-off", off));
      if (plan && !locked) {
        var back = btn("↩ Revenir au parcours habituel pour " + (info.kind === "group" ? "ce groupe" : "cette étape"), "cat-link", function () {
          if (back.dataset.sure !== "1") { back.dataset.sure = "1"; back.textContent = "Confirmer : effacer la liste réglée et reprendre le parcours habituel"; return; }
          flash = "✓ Parcours habituel repris. Les résultats des élèves sont gardés.";
          Promise.resolve(c.setGsEtape(info.key, null)).then(function (r) { if (!(r && r.ok)) { flash = "⚠️ Non enregistré : vérifiez la connexion."; paint(); } });
          paint("[data-cat-etape-add]");
        });
        back.dataset.catEtapeReset = ""; box.append(back);
      }
      box.append(el("p", "cat-note", "C’est le parcours de base : une classe ou un élève au parcours personnalisé (Pilotage) garde le sien." + (nOn < rows.length ? " Les activités désactivées gardent leurs réglages." : "")));
      var m2 = el("p", "cat-msg", flash); m2.setAttribute("role", "status"); m2.dataset.catEtapeMsg = ""; box.append(m2);
      if (focusSel) { var f = box.querySelector(focusSel); if (f && f.disabled) f = f.parentNode.querySelector("button:not([disabled])"); if (f) f.focus({ preventScroll: true }); }
    }
    paint();
    return box;
  }

  /* ---------- « À partir du CP » : la progression des sons de l’enseignant (pas la liste de référence) ----------
     Les étapes de gauche sont settings.sounds dans leur ordre réel, sans les sons retirés (rangés dans « Étapes retirées », rien n’est supprimé).
     ↑ ↓ et ✕ passent par le pont (cpMove, cpRetire) : mêmes règles et même enregistrement que l’écran « Progression des sons ». Les activités
     d’un son viennent de la fiche de référence du même son ; un son ajouté par l’enseignant reçoit les activités sans images. */
  var cpFlash = "", cpBusy = false, cpAsked = false;
  function cpCtx() { var c = ctx(); return c && typeof c.cpSounds === "function" && typeof c.cpMove === "function" && typeof c.cpRetire === "function" ? c : null; }
  function cpOff() {
    var c = ctx();
    return !c.ready ? "Vos réglages ne sont pas chargés : rechargez la page avant de modifier." : (c.role !== "teacher" && c.role !== "admin") ? "Ce réglage n’est pas proposé pour ce compte." : "";
  }
  /* voisin réel dans la progression (sons actifs, y compris ceux sans lecture, non affichés) et nombre de pas jusqu’à l’étape affichée voisine */
  function cpInfo(id) { var hit = null; cpCtx().cpSounds().list.forEach(function (x) { if (x.id === id) hit = x; }); return hit || { id: id, locked: false }; }
  function cpHops(id, other) {
    var act = cpCtx().cpSounds().list.filter(function (x) { return !x.retired; }).map(function (x) { return x.id; }), i = act.indexOf(id), j = act.indexOf(other);
    return i < 0 || j < 0 ? [] : act.slice(Math.min(i, j), Math.max(i, j) + 1).filter(function (x) { return x !== id; });
  }
  function cpAgain(focusSel) {
    var list = host.querySelector(".cat-scroller"), y = list ? list.scrollTop : 0;
    draw();
    var next = host.querySelector(".cat-scroller"), f = focusSel && host.querySelector(focusSel);
    if (next) next.scrollTop = y;
    if (f && f.disabled) f = f.parentNode.querySelector("button:not([disabled])");
    if (f) f.focus({ preventScroll: true });
  }
  /* une action à la fois : l’ordre affiché est relu après la réponse (un refus ne change rien ; un échec d’enregistrement est réessayé tout seul) */
  function cpDo(run, okText, focusSel) {
    var c = cpCtx(); if (cpBusy || !c) return;
    var before = c.cpSounds().list.map(function (x) { return x.id + (x.retired ? "-" : "+"); }).join(" ");
    cpBusy = true; cpFlash = "Vérification…"; cpAgain(focusSel);
    function end(r) {
      var after = cpCtx().cpSounds().list.map(function (x) { return x.id + (x.retired ? "-" : "+"); }).join(" ");
      cpBusy = false;
      cpFlash = r && r.ok ? okText : after === before ? "⚠️ " + ((r && r.msg) || "Modification impossible.") : "⚠️ Non enregistré : " + ((r && r.msg) || "vérifiez la connexion") + ". Un nouvel essai automatique est en cours.";
      cpAgain(focusSel);
    }
    Promise.resolve().then(run).then(end, function () { end(null); });
  }
  function cpTools(step, steps, pos) {
    var c = cpCtx(), id = step.cp, box = el("span", "cat-step-tools"), off = cpOff() || (cpBusy ? "Une modification est en cours." : "");
    var lock = "Un élève a déjà commencé ce son : sa place est protégée (🔒).";
    function tool(txt, label, kind, why, fn) {
      var b = btn(txt, "cat-step-tool", function (e) { e.stopPropagation(); if (!b.disabled) fn(); });
      b.setAttribute("aria-label", label); b.title = off || why || label; b.dataset.catCpTool = kind; b.dataset.catCpKey = id;
      if (why || off) b.disabled = true;
      box.append(b);
    }
    function why(d) {
      var o = steps[pos + d];
      if (!o) return d < 0 ? "C’est déjà la première étape." : "C’est déjà la dernière étape.";
      if (cpInfo(id).locked) return lock;
      var stop = cpHops(id, o.cp).filter(function (x) { return cpInfo(x).locked; })[0];
      return stop ? "Le son « " + (cpInfo(stop).label || o.name) + " » a déjà été commencé par un élève : sa place est protégée (🔒)." : "";
    }
    var name = "le son « " + step.name + " »", sel = function (k) { return '[data-cat-cp-tool="' + k + '"][data-cat-cp-key="' + id + '"]'; };
    function move(d) { var n = steps[pos + d] ? Math.max(1, cpHops(id, steps[pos + d].cp).length) : 1; return (function step1(k, last) { return k >= n || (last && !last.ok) ? last : Promise.resolve(c.cpMove(id, d)).then(function (r) { return step1(k + 1, r); }); })(0, null); }
    tool("↑", "Monter " + name, "up", why(-1), function () { cpDo(function () { return move(-1); }, "✓ Son monté. Les réussites des élèves restent attachées à leur son.", sel("up")); });
    tool("↓", "Descendre " + name, "down", why(1), function () { cpDo(function () { return move(1); }, "✓ Son descendu. Les réussites des élèves restent attachées à leur son.", sel("down")); });
    tool("✕", "Retirer " + name + " du parcours", "retire", steps.length < 2 ? "Il faut garder au moins un son dans le parcours." : "", function () {
      if (state.picked && state.sid === step.id) { state.picked = false; state.sid = ""; }
      cpDo(function () { return c.cpRetire(id, true); }, "✓ Son « " + step.name + " » retiré du parcours : son contenu et les résultats des élèves sont gardés dans « Étapes retirées ».", '[data-cat-cp-restore="' + id + '"]');
    });
    return box;
  }
  function cpLeftExtras(left) {
    var c = cpCtx(), off = cpOff(), msg = el("p", "cat-msg", cpFlash), gone = c.cpSounds().list.filter(function (x) { return x.retired; });
    msg.setAttribute("role", "status"); msg.dataset.catCpMsg = ""; if (/^⚠️/.test(cpFlash)) msg.classList.add("err");
    left.append(msg);
    if (gone.length) {
      var box = fold("retirees", "Étapes retirées (" + gone.length + ")", "cat-gs-retired"); box.dataset.catCpRetired = String(gone.length);
      box.append(el("p", "cat-note", "Elles ne sont plus proposées aux élèves. Rien n’est supprimé : le son, ses exercices et les résultats sont gardés. Remis, un son retrouve sa place dans l’ordre."));
      gone.forEach(function (x) {
        var row = el("div", "cat-gs-retired-row"), b = btn("↩ Remettre", "cat-chip", off || cpBusy ? null : function () {
          cpDo(function () { return c.cpRetire(x.id, false); }, "✓ Son « " + x.label + " » remis dans le parcours, à sa place. Un élève déjà plus loin ne le rattrape pas automatiquement.", '[data-cat-step$=".' + x.id + '"]');
        });
        b.dataset.catCpRestore = x.id; b.setAttribute("aria-label", "Remettre le son « " + x.label + " » dans le parcours"); if (off || cpBusy) { b.disabled = true; b.title = off || "Une modification est en cours."; }
        row.append(el("span", "", x.label), b);
        box.append(row);
      });
      left.append(box);
    }
    if (off) left.append(el("small", "cat-note cat-off", off));
  }

  /* EDIT : activité du registre → ses réglages qui existent déjà (mêmes champs, mêmes bornes, même enregistrement que « Critères de réussite » ;
     pont actFields / setActFields). Ils valent pour TOUS les sons : la fenêtre le dit, rien n’est présenté comme propre à l’étape.
     Sans réglage réel (J’entends, Je comprends) : pas de roue. Rien n’est écrit sans « Confirmer ». */
  var EDIT = {
    "lec.listen": { roles: ["teacher", "admin"], notes: [
      "Classes concernées : celles qui suivent vos réglages de lecture (élèves de CP, et de GS quand « J’écoute » est dans leur parcours). Une classe à laquelle l’administration a appliqué une copie de réglages garde la sienne. Aucun élève n’est déplacé.",
      "À partir du son « r », une série de plus est demandée, en mots. Acquis gardés : un son déjà validé reste validé, les séries déjà réussies restent comptées ; si vous baissez le nombre, un son commencé peut être validé tout de suite."] },
    "lec.write": { roles: ["teacher", "admin"], notes: ["Une série de dictée compte au moins 8 questions : si syllabes et mots font moins de 8, le nombre est complété. Les sons déjà validés restent validés."] },
    "lec.read": { roles: ["teacher", "admin"], model: true, notes: ["Objectifs de vitesse de la lecture d’une minute : les mêmes que dans « Critères de réussite ». Les résultats déjà enregistrés ne sont pas modifiés."] }
  };
  function editState(a, status) {
    var e = a && a.id && EDIT[a.id], c = e && !status && ctx();
    if (!e || status || !c || typeof c.setActFields !== "function" || !c.actFields(a.id)) return null;
    if (e.roles.indexOf(c.role) < 0) return { off: "Ce réglage n’est pas proposé pour ce compte." };
    if (!hasModal()) return { off: OLD_DIALOG_NOTE };
    if (!c.ready) return { off: "Vos réglages ne sont pas chargés : rechargez la page avant de modifier." };
    return { ok: true };
  }
  function editDialog(a, step, extra) {
    var e = EDIT[a.id], c = ctx(); if (!e || !c) return;
    var fields = c.actFields(a.id).fields, prev = {};
    fields.forEach(function (f) { prev[f.k] = f.value; });
    function now() { var o = {}; c.actFields(a.id).fields.forEach(function (f) { o[f.k] = f.value; }); return o; }
    function diff(x, y) { return fields.filter(function (f) { return x[f.k] !== y[f.k]; }); }
    function say(list, v) { return list.map(function (f) { return v[f.k] + " " + (v[f.k] > 1 ? f.many : f.one); }).join(", "); }
    modal("Réglages de « " + a.title + " »", function (d, close) {
      var msg = el("p", "cat-msg"), busy = false, poll = null, done0 = false, rows = [], box = el("div", "cat-fields");
      msg.setAttribute("role", "status"); msg.dataset.catEditMsg = "";
      function val(r) { var n = Math.round(Number(r.inp.value)); return isFinite(n) && r.inp.value !== "" ? Math.min(r.f.max, Math.max(r.f.min, n)) : prev[r.f.k]; }
      function vals() { var o = {}; rows.forEach(function (r) { o[r.f.k] = val(r); }); return o; }
      function sync() {
        rows.forEach(function (r) { var v = val(r), lockd = busy || done0; r.minus.disabled = lockd || v <= r.f.min; r.plus.disabled = lockd || v >= r.f.max; r.inp.disabled = lockd; });
        okB.disabled = busy || done0 || !diff(vals(), prev).length;
      }
      fields.forEach(function (f) {
        var inp = el("input"), minus = btn("−", "", null), plus = btn("+", "", null), r = { f: f, inp: inp, minus: minus, plus: plus };
        inp.type = "number"; inp.min = String(f.min); inp.max = String(f.max); inp.step = "1"; inp.value = String(f.value); inp.inputMode = "numeric";
        inp.setAttribute("aria-label", f.label); inp.dataset.catEditValue = f.k;
        minus.setAttribute("aria-label", f.label + " : un de moins"); plus.setAttribute("aria-label", f.label + " : un de plus");
        minus.addEventListener("click", function () { inp.value = String(Math.max(f.min, val(r) - 1)); sync(); });
        plus.addEventListener("click", function () { inp.value = String(Math.min(f.max, val(r) + 1)); sync(); });
        inp.addEventListener("input", sync);
        inp.addEventListener("change", function () { inp.value = String(val(r)); sync(); });
        var stepper = el("div", "cat-stepper"); stepper.append(minus, inp, plus);
        var lab = el("label", "cat-field"); lab.append(el("span", "", f.label + " (de " + f.min + " à " + f.max + ", " + f.def + " par défaut)"), stepper);
        rows.push(r); box.append(lab);
      });
      var cancel = btn("Annuler", "cat-chip", function () { if (!busy) { stop(); close(); } }); cancel.dataset.catEditCancel = "";
      var okB = btn("Confirmer", "cat-primary", function () { if (okB.disabled || busy) return; save(vals(), "set"); }); okB.dataset.catEditOk = "";
      var row = el("div", "cat-dactions"); row.append(cancel, okB);
      function stop() { if (poll) { clearInterval(poll); poll = null; } }
      d.__stop = stop;
      function done(text, err) { msg.textContent = text; msg.className = "cat-msg" + (err ? " err" : ""); }
      function after(res) {
        busy = false; done0 = true; delete d.dataset.locked;
        var undoTo = prev, cur = now(), changed = diff(cur, undoTo);
        showContent(row);
        if (res.ok) {
          done("✓ Enregistré" + (changed.length ? " : " + say(changed, cur) : "") + ". Les acquis des élèves sont gardés.");
          if (changed.length) { var u = btn("↩ Revenir à " + say(changed, undoTo), "cat-chip", function () { if (busy) return; prev = cur; save(undoTo, "undo"); }); u.dataset.catEditUndo = changed.map(function (f) { return undoTo[f.k]; }).join(","); row.append(u); }
        } else {
          done("⚠️ Non enregistré : " + (res.msg || "vérifiez la connexion") + ". Un nouvel essai automatique est en cours.", true);
          var back = btn("Annuler la modification", "cat-chip", function () { if (busy) return; prev = cur; save(undoTo, "undo"); }); back.dataset.catEditRevert = changed.map(function (f) { return undoTo[f.k]; }).join(","); row.append(back);
          stop(); poll = setInterval(function () { if (!c.actFields(a.id).pending) { stop(); var v = now(); done("✓ Enregistré au nouvel essai : " + say(changed, v) + "."); } }, 1000);
        }
        var fin = btn("Fermer", "cat-primary", function () { stop(); close(); }); fin.dataset.catEditClose = ""; row.append(fin);
        /* double clic sur « Confirmer » : le second clic ne doit pas tomber sur le bouton qui vient d’apparaître à la même place */
        Array.prototype.forEach.call(row.querySelectorAll("button"), function (x) { x.disabled = true; setTimeout(function () { x.disabled = false; }, 500); });
        prev = cur; rows.forEach(function (r) { r.inp.value = String(cur[r.f.k]); }); sync();
      }
      function save(target, kind) {
        busy = true; d.dataset.locked = "1"; stop(); sync(); okB.disabled = true;
        done(kind === "undo" ? "Retour aux valeurs d’avant…" : "Enregistrement…");
        var p; try { p = c.setActFields(a.id, target); } catch (x) { p = Promise.resolve({ ok: false, msg: "Erreur" }); }
        Promise.resolve(p).then(function (r) { after(r || { ok: false }); }, function () { after({ ok: false }); });
      }
      var scope = el("p", "cat-note cat-scope", "Portée : tous les sons de votre progression. Ces réglages ne sont pas propres à l’étape" + (step && step.name ? " « " + step.name + " »" : "") + " : les changer ici les change pour chaque son.");
      scope.dataset.catEditScope = "all";
      /* téléphone : les explications sont repliées ; le titre du bloc garde l’essentiel (ces réglages valent pour tous les sons) */
      var help = fold("aide-reglages", "ℹ️ À savoir · vaut pour tous les sons", "cat-fold-help"); help.dataset.catEditHelp = "";
      help.append(scope);
      e.notes.forEach(function (t) { help.append(el("p", "cat-note", t)); });
      if (e.model && c.role === "admin") { var an = el("p", "cat-note", "Compte administrateur : ces valeurs servent aussi de modèle aux nouveaux comptes, comme dans « Critères de réussite »."); an.dataset.catEditModel = ""; help.append(an); }
      d.append(help);
      if (extra) { var xn = el("p", "cat-note" + (/^⚠️/.test(extra) ? " cat-ix-spec" : ""), extra); xn.dataset.catIxSpec = /^⚠️/.test(extra) ? "1" : "0"; d.append(xn); }
      d.append(box, row, msg);
      sync();
    });
  }
  function tryDialog(a, step) {
    var t = TRY[a.id], c = ctx(); if (!t || !c) return;
    modal("Essayer « " + (a.title || t.name) + " » comme un élève", function (d, close) {
      var sel = el("select"), pre = soundOf(step, c.sounds);
      sel.setAttribute("aria-label", "Son à essayer"); sel.dataset.catTrySound = "";
      c.sounds.forEach(function (x) { var o = el("option", "", x.label); o.value = x.id; sel.append(o); });
      if (pre) sel.value = pre;
      var lab = el("label", "cat-field"); lab.append(el("span", "", "Son"), sel);
      var go = btn("▶ Ouvrir l’aperçu", "cat-primary", function () {
        if (go.disabled) return; go.disabled = true;
        var payload = c.preview(t.type, sel.value);
        close();
        window.ZooExercisePreview("zoo-connecte.html", payload);
      });
      go.dataset.catTryGo = t.type;
      var row = el("div", "cat-dactions"); row.append(btn("Annuler", "cat-chip", close), go);
      d.append(el("p", "cat-note", "Aperçu sur cet ordinateur, avec vos réglages actuels. Aucun résultat n’est enregistré, aucun élève n’est concerné, le micro n’est pas utilisé."), lab, row);
    });
  }

  /* ---------- navigation interne (aucune écriture : rien n’est gardé, ni local ni serveur) ---------- */
  function go(next, save) {
    if (save !== false) trail.push({ page: state.page, m: state.m, b: state.b, s: state.s, picked: state.picked });
    state = next; cpAdvanced = false; folds = {}; orderMode = false; draw(true);
  }
  function back() { var p = trail.pop() || { page: "home", m: "", b: 0, s: 0 }; state = p; draw(true); }
  function reset() { state = { page: "home", m: "", b: 0, s: 0 }; trail = []; search = ""; indexGroup = ""; indexDomain = ""; cpFlash = ""; cpAsked = false; }
  function open(m, b, s) { go({ page: "module", m: m, b: b || 0, s: s || 0, picked: typeof s === "number", reg: typeof s === "number" }); }

  function intro(kicker, title, sub, extra) {
    var w = el("div", "cat-intro"), l = el("div"), h = el("h2", "cat-title", title);
    h.tabIndex = -1; l.append(el("div", "cat-kicker", kicker), h, el("p", "cat-sub", sub)); w.append(l);
    if (extra) w.append(extra);
    return w;
  }
  function crumbs(text) { var n = el("div", "cat-crumbs"); n.append(btn("← Retour", "cat-back", back), el("span", "", text)); return n; }
  function foot() {
    var n = el("footer", "cat-foot");
    n.append(el("span", "", "Les raccourcis de réglage ouvrent les éditeurs existants. La consultation du Catalogue et les essais n’enregistrent aucun résultat."));
    return n;
  }

  /* ---------- accueil ---------- */
  function tile(m) {
    var b = btn("", "cat-tile", function () { open(m.id); }), badge = el("span", "cat-badge", ICONS[m.icon] || "•"), label = el("span");
    badge.setAttribute("aria-hidden", "true");
    b.dataset.catModule = m.id; b.dataset.catGroup = m.group;
    label.append(el("strong", "", m.title), el("small", "", m.desc));
    var arrow = el("span", "cat-arrow", "›"); arrow.setAttribute("aria-hidden", "true");
    if (m.status) { b.dataset.status = m.status; var p = tag(m.status); p.classList.add("inline"); label.append(p); }
    b.append(badge, label, arrow);
    return b;
  }
  function drawHome(root) {
    root.append(intro("CATALOGUE DU ZOO", "Les modules d’apprentissage", "Explorez les progressions, les banques et les activités du Zoo.", btn("Index des activités", "cat-chip", function () { go({ page: "index", m: "", b: 0, s: 0 }); })));
    R.GROUPS.forEach(function (g) {
      var mods = R.MODULES.filter(function (m) { return m.group === g; });
      if (!mods.length) return;
      root.append(el("h3", "cat-group", g));
      var grid = el("div", "cat-grid" + (g === "Mathématiques" ? " math" : g === "Échecs" ? " chess" : ""));
      mods.forEach(function (m) { grid.append(tile(m)); });
      root.append(grid);
    });
    var d = el("details", "cat-outside");
    d.append(el("summary", "", "Où retrouver les évaluations, les réglages et les jeux ?"));
    R.OUTSIDE.forEach(function (o) { var u = el("ul"); o.list.forEach(function (v) { u.append(el("li", "", v)); }); d.append(el("b", "", o.name), u); });
    root.append(d, foot());
  }

  /* ---------- index : aperçu (« ▶ Essayer ») et réglages généraux (⚙) de chaque activité (22/12/2026, demandé par Gabriel) ----------
     L’index montre, pour chaque activité : une phrase (registre, R.desc), « ▶ Essayer » (le vrai exercice en aperçu sans compte élève : mêmes
     charges utiles que les boutons « Visualiser / Essayer » qui existent déjà dans les éditeurs, rien n’est écrit) et ⚙ (réglages GÉNÉRAUX de
     l’enseignant : champs réels de la roue crantée du CP, sinon l’éditeur qui existe déjà). Un réglage particulier (parcours d’une classe ou d’un
     élève, liste d’un groupe de GS) garde la priorité : la ligne et la fenêtre le signalent (ixSpecifics). Pas de bouton inactif : une activité
     sans aperçu ou sans réglage le dit en clair. */
  var ixVocabAsked = false;
  function ixCopy(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
  function ixFr(type, sound, more) {   /* charge utile d’un aperçu de français : copie des réglages du compte, jamais de jeton élève */
    var p = ctx().preview(type, sound || "");
    p.settings.infer = ixCopy(window.pedaInfer); p.settings.homo = ixCopy(window.pedaHomo); p.settings.xact = ixCopy(window.pedaXact); p.settings.ductus = ixCopy(window.pedaDuctus);
    if (more) Object.keys(more).forEach(function (k) { p[k] = more[k]; });
    return { payload: p };
  }
  function ixGs(p) { var cfg = gsCfg(); p.payload.settings.gs = { lecture: ixCopy(cfg || (window.pedaGsCfg && window.pedaGsCfg.lecture) || {}) }; return p; }
  var IX_NOCALC = "L’aperçu des activités de maths s’ouvre pour les comptes qui ont le Zoo de Calcul.";
  var IX_NOTRY = {};   /* activité → raison écrite quand aucun aperçu n’existe (plus aucune depuis le 22/12/2026) */
  /* intitulé de l’index → étape réelle présélectionnée dans « Essayer » (étapes de CalcEngine ; tables : lettre de l’étape, table de 2 par défaut) */
  var IX_PRE = { "J’additionne jusqu’à 10 sans dessin": "a3", "Je complète à 10": "a4", "Je franchis la dizaine": "a7", "J’ajoute des dizaines entières": "a8", "J’ajoute des unités sans changer de dizaine": "a8", "Je trouve l’écart": "s5" };
  var IX_MULT = { "Produits de ×1 à ×6 dans l’ordre": "a", "Produits de ×7 à ×12 dans l’ordre": "b", "Produits dans le désordre": "c", "Trouver un facteur": "d", "Trouver les deux facteurs": "e", "Bilan des tables travaillées": "r" };
  /* Plan d’essai d’une entrée de l’index : null (rien à montrer : activité à venir ou en veille), { off: raison } ou
     { picks: [{ label, list(valeurs déjà choisies) → [{ v, label }] }], note, run(valeurs) → { payload, path } | { custom } | promesse }. */
  function ixTryPlan(e) {
    var a = e.id && R.ACTIVITIES[e.id], c = ctx(), id = e.id;
    if (!a || a.status) return null;
    if (IX_NOTRY[id]) return { off: IX_NOTRY[id] };
    if (!c || typeof c.preview !== "function" || typeof window.ZooExercisePreview !== "function") return { off: "L’aperçu n’est pas disponible sur cette page." };
    if (!hasModal()) return { off: OLD_DIALOG_NOTE };
    var X = window.ZooExo, stages = typeof c.readingStages === "function" ? c.readingStages() : (c.sounds || []).map(function (x) { return { id: x.id, label: x.label, read: true, compr: true, phono: true }; });
    stages = stages.filter(function (x) { return x.id !== "h" && x.id !== "sz"; });
    function sons(test) { return { label: "Son", list: function () { var l = stages.filter(test || function () { return true; }); return (l.length ? l : stages).map(function (x) { return { v: x.id, label: x.label }; }); } }; }
    function lecture(type, test, more) { return stages.length ? { picks: [sons(test)], run: function (v) { return ixFr(type, v[0], more); } } : { off: "Aucun son dans votre progression." }; }
    switch (id) {
      case "ort.homophones":   /* une série d’entraînement de la famille choisie (astuce puis phrases), avec le contenu du compte */
        if (!window.ZooHomo) return { off: "L’aperçu n’est pas disponible sur cette page." };
        return { note: "L’élève, lui, ne choisit jamais la famille : le Zoo la choisit à chaque passage.", picks: [{ label: "Famille", list: function () { return window.ZooHomo.fams().map(function (f) { return { v: f.id, label: f.name }; }); } }],
          run: function (v) { return ixFr("homo", "", { fam: v[0], mode: "train"}); } };
      case "lec.phono": return lecture("phono", function (x) { return x.phono; });
      case "lec.listen": return lecture("exoecoute");
      case "lec.write": return lecture("dictee");
      case "lec.read":
        var KN = { s: "Syllabes", m: "Mots", t: "Texte" }, hasR = typeof c.hasReading === "function" ? c.hasReading : function () { return true; };
        return { note: "Lecture d’une minute, comme à l’entraînement. Le micro n’est pas utilisé.", picks: [sons(function (x) { return x.read; }),
          { label: "Niveau", list: function (v) { return ["s", "m", "t"].filter(function (k) { return hasR(v[0], k); }).map(function (k) { return { v: k, label: KN[k] }; }); } }],
          run: function (v) { return ixFr("exo", v[0], { kind: v[1] }); } };
      case "lec.compr":
        if (typeof c.comprData !== "function") return { off: "L’aperçu n’est pas disponible sur cette page." };
        return { picks: [sons(function (x) { return x.compr; })], run: function (v) { return c.comprData().then(function (d) { return ixFr("comprehension", v[0], { comprehension: d }); }); } };
      case "lec.vocab":
        var cat = (window.ZooVocabulary && window.ZooVocabulary.catalog || []).filter(function (b) { return b && b.words && b.words.length >= 6; });
        if (!cat.length) return { off: "Pas d’aperçu pour l’instant : aucun imagier n’est chargé." };
        return { picks: [{ label: "Imagier", list: function () { return cat.map(function (b) { return { v: String(b.id), label: b.title + " · " + b.words.length + " mots" }; }); } }],
          run: function (v) { var b = cat.filter(function (x) { return String(x.id) === v[0]; })[0]; return ixFr("decroches", b.id, { book: ixCopy(b) }); } };
      case "lec.infer": case "lec.indices":
        var I = window.ZooInfer, th = I && I.THEMES.filter(function (t) { return id === "lec.infer" || t.id === "phrase"; });
        if (!th || !th.length) return { off: "L’aperçu n’est pas disponible sur cette page." };
        return { picks: [{ label: "Thème", list: function () { return th.map(function (t) { return { v: t.id, label: t.label }; }); } }],
          run: function (v) { var t = th.filter(function (x) { return x.id === v[0]; })[0]; return ixFr("infer", "", { id: I.ITEMS[t.from].id }); } };
      case "lec.decomp":
        var order = stages.map(function (x) { return x.id; });
        return lecture("decomp", function (x) { try { return X.decompFor(x.id, order, window.pedaDecomp).length > 0; } catch (err) { return true; } });
      case "lec.debut": case "lec.fin":
        var k = id.slice(4), lv = X && X.XACTS && X.XACTS[k] && X.XACTS[k].levels;
        if (!lv) return { off: "L’aperçu n’est pas disponible sur cette page." };
        return { picks: [{ label: "Niveau", list: function () { return lv.map(function (l, i) { return { v: String(i), label: l.name }; }); } }], run: function (v) { return ixFr(k, "", { level: Number(v[0]) }); } };
      case "lec.ductus":
        var U = window.ZooDuctus, ls = U && U.letters ? U.letters() : [];
        if (!ls.length) return { off: "L’aperçu n’est pas disponible sur cette page." };
        return { picks: [{ label: "Lettre", list: function () { return ls.map(function (ch) { return { v: ch, label: ch }; }); } }], run: function (v) { return ixFr("ductus", "", { letters: [v[0]] }); } };
      case "lec.graphies":
        var prs = X && X.tilePairs ? X.tilePairs() : [];
        if (!prs.length) return { off: "L’aperçu n’est pas disponible sur cette page." };
        return { note: "Partie de Tuiles des sons sur deux écritures : ni partie de jeu dépensée, ni record.", picks: [{ label: "Écritures", list: function () { return prs.map(function (p) { return { v: p.pair.join("|"), label: p.name }; }); } }],
          run: function (v) { return ixFr("tiles", v[0]); } };
      case "lec.motifs":
        var gm = R.module("graphisme"), gsteps = [];
        if (gm) gm.branches.forEach(function (b) { b.steps.forEach(function (s) { if (!s.status && graphButton(s)) gsteps.push(s); }); });
        if (!gsteps.length) return { off: "L’aperçu n’est pas disponible sur cette page." };
        return { picks: [{ label: "Motif", list: function () { return gsteps.map(function (s, i) { return { v: String(i), label: s.name }; }); } }],
          run: function (v) { return { custom: function () { graphButton(gsteps[Number(v[0])]).click(); } }; } };
      case "gs.syllabes": case "gs.trouve":
        return { note: "Niveau de démonstration : le premier de l’activité, pas celui d’un élève.", run: function () { return ixGs(ixFr("gsetape", "", { etape: { act: id === "gs.syllabes" ? "syll" : "trouve" } })); } };
      case "gs.positionnement":
        return { note: "Le défi complet : 26 lettres, une question par lettre. Vous pouvez fermer la fenêtre quand vous voulez.", run: function () { return ixGs(ixFr("gsetape", "", { etape: { act: "defi" } })); } };
      case "gs.comptine":
        return { note: "La comptine dure environ 25 secondes.", run: function () { return ixGs(ixFr("gsetape", "", { etape: { act: "comptine" } })); } };
      case "lec.revision":
        if (!window.ZooGSData || !window.ZooGSRevise) return { off: "L’aperçu n’est pas disponible sur cette page." };
        return { note: "Élève de démonstration fictif : deux groupes de lettres, deux sons et quelques erreurs inventées, pour montrer le mélange. Un vrai élève ne revoit que ce qu’il a lui-même travaillé.",
          run: function () { return ixGs(ixFr("gsetape", "", { etape: { act: "lettres" } })); } };
      case "gs.trois":
        var G = window.ZooGSData, cfg = gsCfg(), grp = cfg && cfg.groups && cfg.groups[0], comps = cfg ? R.COMP.filter(function (kk) { return cfg[kk] && cfg[kk].on; }) : [];
        if (!G || !grp || G.evalWritings(comps).length < 2) return { off: "Pas d’aperçu : l’évaluation demande au moins deux écritures actives dans vos réglages de GS." };
        return { note: "Lettres du premier groupe : " + grp.split("").join(" ") + ".", run: function () { return ixGs(ixFr("gsetape", "", { etape: { act: "trois", letters: grp.split(""), comps: comps } })); } };
    }
    var gref = a.refs.gs && a.refs.gs[0], cref = a.refs.calcul && a.refs.calcul[0];
    if (gref && /^comp:/.test(gref)) {
      if (!window.ZooGSData) return { off: "L’aperçu n’est pas disponible sur cette page." };
      return { note: "Niveau de démonstration : la première série de l’activité, pas celle d’un élève.", run: function () { return ixGs(ixFr("gs", gref.slice(5))); } };
    }
    /* maths : même page d’aperçu que les éditeurs du Calcul (labo-calcul.html?apercu=1), avec les réglages du compte relus en lecture seule */
    var E = window.CalcEngine, T = window.CalcTeacher;
    if (cref || (gref && /^ccomp:/.test(gref))) {
      if (!E || !hasCalc()) return { off: IX_NOCALC };
      var calcSet = function () { return Promise.resolve(T.moduleSettings ? T.moduleSettings() : {}).then(function (s) { return s || {}; }, function () { return { questions: 10, pass: 80, voice: true }; }); };
      var calcRun = function (act, sid, more) { return calcSet().then(function (s) {
        var p = { act: act, id: sid, settings: ixCopy(s), items: ixCopy((window.pedaCalcItems || {})[act + ":" + sid]), xact: ixCopy(window.pedaXact) };
        if (more) Object.keys(more).forEach(function (kk) { p[kk] = more[kk]; });
        return { path: "labo-calcul.html", payload: p };
      }); };
      var steps = function (list) { return { label: "Étape", list: function () { return list.map(function (x) { return { v: x.id, label: x.label }; }); } }; };
      /* faits numériques : une étape par palier de la famille, avec les réglages du compte (familles, faits retirés, nombre de questions) */
      if (cref && cref.indexOf("faits:") === 0) {
        var ZF = window.ZooFaits, fam = cref.slice(6), fus = ZF ? ZF.UNITS.filter(function (u) { return u.fam === fam && ZF.activeFacts(ZF.scope(window.pedaFaits, "", ""), u.id).length; }) : [];
        if (!fus.length) return { off: "Pas d’aperçu : tous les faits de cette famille sont retirés." };
        return { note: "La découverte animée puis une série, comme pour un élève. Rien n’est enregistré.",
          picks: [{ label: "Palier", list: function () { return fus.map(function (u) { return { v: u.id, label: ZF.LEVEL_NAMES[u.lv] + " · " + u.label }; }); } }],
          run: function (v) { return calcRun("faits", v[0], { faits: ixCopy(ZF.clean(window.pedaFaits)) }); } };
      }
      /* « Je reconnais un nombre sur les doigts » : une seule identité pour la GS (étapes du parcours des nombres) et le début du CP (étapes de CalcEngine) */
      if (cref === "doigts") {
        var DG = window.ZooGSData, gcal = function () { return ixCopy((window.pedaGsCfg && window.pedaGsCfg.calcul) || {}); };
        return { picks: [{ label: "Étape", pre: function () { return ""; }, list: function () {
          var out = [];
          if (DG && DG.calcPath) DG.calcPath(DG.calcConfig({ calcul: gcal() })).forEach(function (it) { if (it.comp === "doigts") out.push({ v: "gs:" + it.step.key, label: "GS · " + DG.calcStepLabel(it.step) }); });
          (E.XLEVELS.doigts || []).forEach(function (x) { out.push({ v: x.id, label: "CP · " + x.label }); });
          return out;
        } }], run: function (v) {
          if (String(v[0]).indexOf("gs:") === 0) return Promise.resolve({ path: "labo-calcul.html", payload: { act: "gs", id: "doigts", key: String(v[0]).slice(3), settings: { gs: { calcul: gcal() } } } });
          return calcRun("doigts", v[0]);
        } };
      }
      if (!cref) return { note: "Niveau de démonstration : la première série de l’activité.", run: function () { return Promise.resolve({ path: "labo-calcul.html", payload: { act: "gs", id: gref.slice(6), settings: { gs: { calcul: ixCopy((window.pedaGsCfg && window.pedaGsCfg.calcul) || {}) } } } }); } };
      if (cref.indexOf("echecs:") === 0) {
        var ce = cref.slice(7);
        if (!E.XLEVELS.echecs.some(function (x) { return x.id === ce; })) return { off: "Pas encore d’aperçu pour cette étape des échecs." };
        return { run: function () { return calcRun("echecs", ce); } };
      }
      if (E.MULT && cref === E.MULT.act) {
        var ce1 = window.pedaCe1Cfg && window.pedaCe1Cfg.calcul, mcfg = ce1 && ce1.mult && typeof ce1.mult === "object" ? ce1.mult : null;
        var part = IX_MULT[e.title];
        return { picks: [{ label: "Table", pre: function () { return part ? "2" : "1"; }, list: function () { return E.MULT.order.filter(function (n) { return !part || n !== 1; }).map(function (n) { return { v: String(n), label: "Table de " + n }; }); } },
          { label: "Étape", pre: function (v) { return part ? "x" + v[0] + part : ""; }, list: function (v) { return E.multStepsOf(Number(v[0])).map(function (s) { var li = E.levelInfo(E.MULT.act, s); return { v: s, label: li ? li.label : s }; }); } }],
          run: function (v) { return calcRun(E.MULT.act, v[1], { mult: ixCopy(mcfg) }); } };
      }
      var list = E.LEVELS[cref] || E.XLEVELS[cref];
      if (!list || !list.length) return { off: "Pas encore d’aperçu pour cette activité." };
      var st = steps(list); st.pre = function () { return IX_PRE[e.title] || ""; };
      return { picks: [st], run: function (v) { return calcRun(cref, v[0]); } };
    }
    return { off: "Pas encore d’aperçu pour cette activité." };
  }
  function ixLaunch(r) { if (r && r.custom) r.custom(); else if (r && r.payload) window.ZooExercisePreview(r.path || "zoo-connecte.html", r.payload); }
  function ixTry(e, plan, button) {
    function fail(msgEl) { return function (err) { msgEl.textContent = "⚠️ L’aperçu n’a pas pu s’ouvrir" + (err && err.message ? " : " + err.message : "") + ". Réessayez."; msgEl.className = "cat-msg err"; }; }
    if (!plan.picks || !plan.picks.length) {   /* rien à choisir : l’aperçu s’ouvre tout de suite */
      if (button.disabled) return; button.disabled = true;
      var r0 = button.closest(".cat-row") || button.parentNode, m0 = r0.querySelector("[data-cat-ix-msg]") || el("small", "cat-msg"); m0.dataset.catIxMsg = ""; m0.textContent = ""; r0.append(m0);
      Promise.resolve().then(function () { return plan.run([]); }).then(function (r) { button.disabled = false; ixLaunch(r); }, function (err) { button.disabled = false; fail(m0)(err); });
      return;
    }
    modal("Essayer « " + e.title + " » comme un élève", function (d, close) {
      var sels = [], msg = el("p", "cat-msg"); msg.setAttribute("role", "status");
      function vals() { return sels.map(function (s) { return s.value; }); }
      function fillFrom(i, force) {
        for (var j = i; j < sels.length; j++) {
          var s = sels[j], old = s.value, opts = plan.picks[j].list(vals().slice(0, j));
          showContent(s); opts.forEach(function (o) { var n = el("option", "", o.label); n.value = o.v; s.append(n); });
          var want = plan.picks[j].pre && (!s.dataset.set || force) ? plan.picks[j].pre(vals().slice(0, j)) : ""; s.dataset.set = "1";
          if (want && opts.some(function (o) { return o.v === want; })) s.value = want;
          else if (opts.some(function (o) { return o.v === old; })) s.value = old;
        }
        go.disabled = sels.some(function (s) { return !s.options.length; });
      }
      var go = btn("▶ Ouvrir l’aperçu", "cat-primary", function () {
        if (go.disabled) return; go.disabled = true; msg.textContent = "Préparation de l’aperçu…"; msg.className = "cat-msg";
        Promise.resolve().then(function () { return plan.run(vals()); }).then(function (r) { close(); ixLaunch(r); }, function (err) { go.disabled = false; fail(msg)(err); });
      });
      go.dataset.catIxGo = e.id;
      d.append(el("p", "cat-note", "Aperçu sur cet appareil, avec vos réglages actuels. Aucun résultat n’est enregistré, aucun élève n’est concerné." + (plan.note ? " " + plan.note : "")));
      plan.picks.forEach(function (p, i) {
        var s = el("select"), lab = el("label", "cat-field"); s.setAttribute("aria-label", p.label); s.dataset.catIxPick = String(i);
        s.addEventListener("change", function () { fillFrom(i + 1, true); });
        lab.append(el("span", "", p.label), s); sels.push(s); d.append(lab);
      });
      var row = el("div", "cat-dactions"); row.append(btn("Annuler", "cat-chip", close), go);
      d.append(row, msg); fillFrom(0);
    });
  }
  /* Réglages particuliers qui passent devant les réglages généraux : parcours d’une classe ou d’un élève où l’activité est ajoutée ou retirée
     (ponts pathUse / calcPathUse, lecture seule), groupes de lettres de GS qui ont leur propre liste avec cette activité. [] = aucun connu. */
  function ixSpecifics(e) {
    var a = e.id && R.ACTIVITIES[e.id], c = ctx(), out = [];
    if (!a || a.status || !c) return out;
    function nb(n, one, many) { return n + " " + (n > 1 ? many : one); }
    function say(u) {
      if (!u) return;
      var add = [], drop = [];
      if (u.cAdd) add.push(nb(u.cAdd, "classe", "classes")); if (u.sAdd) add.push(nb(u.sAdd, "élève", "élèves"));
      if (u.cDrop) drop.push(nb(u.cDrop, "classe", "classes")); if (u.sDrop) drop.push(nb(u.sDrop, "élève", "élèves"));
      if (add.length) out.push("ajoutée au parcours de " + add.join(" et de "));
      if (drop.length) out.push("retirée du parcours de " + drop.join(" et de "));
    }
    try {
      var lk = a.refs.lecture && a.refs.lecture[0], ck = a.refs.calcul && a.refs.calcul[0], gk = a.refs.gs && a.refs.gs[0];
      if (lk && typeof c.pathUse === "function") say(c.pathUse(lk));
      if (ck && typeof c.calcPathUse === "function") say(c.calcPathUse(ck.split(":")[0]));
      var cfg = gk && !/^ccomp:/.test(gk) && gsCfg(), key = gk && gk.replace(/^comp:/, ""), n = 0;
      if (cfg && cfg.etapes && cfg.etapes.steps) Object.keys(cfg.etapes.steps).forEach(function (s) { var pl = cfg.etapes.steps[s]; if (pl && Array.isArray(pl.items) && pl.items.some(function (it) { return it && it.act === key; })) n++; });
      if (n) out.push("réglée à part dans " + nb(n, "groupe de lettres de GS", "groupes de lettres de GS"));
    } catch (err) {}
    return out;
  }
  /* ⚙ de l’index : { edit: true } = champs réels (roue du CP), { links: [{ label, go }], text } = éditeur existant, { none: texte } = rien à régler, null = pas de roue */
  function ixSub(label, sub) { return { label: label, go: function () { var b = document.querySelector('#contenuTabs [data-sub-btn="' + sub + '"]') || document.querySelector('#pedaLegacy [data-sub-btn="' + sub + '"]') || document.querySelector('[data-sub-btn="' + sub + '"]'); if (b) b.click(); } }; }
  function ixTile(label, k) { return { label: label, home: true, go: function () { var b = document.querySelector('#pedaModules [data-module="' + k + '"]'); if (b) b.click(); } }; }
  function ixGearPlan(e) {
    var a = e.id && R.ACTIVITIES[e.id], c = ctx(), id = e.id;
    if (!a || a.status || !c) return null;
    if (id === "ort.homophones") return window.ZooHomoTeacher ? { page: "homo" } : null;   /* page de réglage complète (familles, contenu, critères) */
    if (EDIT[id]) { var es = editState(a, ""); return es ? (es.ok ? { edit: true } : { off: es.off }) : null; }
    var GSLIST = "Le nombre de mots, le seuil et la place de cette activité se règlent dans la liste de chaque groupe de lettres.";
    var FR = {
      "lec.phono": { none: "Rien à régler : le Zoo choisit les images de chaque son (8 questions, une erreur permise)." },
      "lec.compr": { links: [ixSub("Mots et images de l’activité", "comprehension")] },
      "lec.vocab": { links: [ixSub("Imagiers", "decroches"), ixTile("Progression du vocabulaire", "vocab")] },
      "lec.infer": { links: [ixSub("Histoires, questions et réponses", "infer")] },
      "lec.indices": { links: [ixSub("Phrases du thème « Comprendre la phrase »", "infer")] },
      "lec.decomp": { links: [ixSub("Mots à décomposer, son par son", "son")] },
      "lec.debut": { links: [ixSub("Nombre de questions et erreurs permises", "xact")] },
      "lec.fin": { links: [ixSub("Nombre de questions et erreurs permises", "xact")] },
      "lec.ductus": { links: [ixSub("Lettres à tracer", "ductus")] },
      "lec.graphies": { links: [ixSub("Tuiles des sons", "tiles")] },
      "lec.motifs": { none: "Rien à régler : les motifs sont fixes. L’activité se donne à un élève dans Pilotage › « Insérer un exercice »." },
      "lec.revision": (function () {
        var rc = gsCfg(), Rv = window.ZooGSRevise;
        if (!rc || !Rv || gsOff()) return { text: "La place de « Je révise » et son nombre de questions se règlent dans la liste de chaque groupe de lettres.", links: [{ label: "Ouvrir « Je découvre les lettres · GS »", go: function () { open("lettres"); } }] };
        return { text: "Une série mélange surtout les lettres et les sons où l’élève s’est trompé, et quelques notions plus anciennes qu’il réussit. Pour la retirer ou la déplacer, ouvrez la liste d’un groupe de lettres.",
          num: { label: "Nombre de questions d’une série", min: Rv.Q_MIN, max: Rv.Q_MAX, get: function () { return (gsCfg() || rc).revise.q; },
            set: function (n) { var cf = JSON.parse(JSON.stringify(gsCfg() || rc)); cf.revise = { q: n }; return Promise.resolve(c.setGsLecture(cf)); } },
          links: [{ label: "Ouvrir « Je découvre les lettres · GS »", go: function () { open("lettres"); } }] };
      })(),
      "gs.positionnement": { links: [ixSub("Réglages communs des lettres de GS", "gslettres")] },
      "gs.comptine": { links: [ixSub("Réglages communs des lettres de GS", "gslettres")] },
      "gs.syllabes": { text: GSLIST, links: [{ label: "Ouvrir « Je découvre les lettres · GS »", go: function () { open("lettres"); } }] },
      "gs.trouve": { text: GSLIST, links: [{ label: "Ouvrir « Je découvre les lettres · GS »", go: function () { open("lettres"); } }] },
      "gs.trois": { text: "L’évaluation est une ligne de chaque groupe de lettres : elle se règle dans la liste du groupe.", links: [{ label: "Ouvrir « Je découvre les lettres · GS »", go: function () { open("lettres"); } }] }
    };
    if (FR[id]) return FR[id];
    var gref = a.refs.gs && a.refs.gs[0], cref = a.refs.calcul && a.refs.calcul[0], E = window.CalcEngine, T = window.CalcTeacher;
    if (gref && /^comp:/.test(gref)) return { text: "Réglages communs à tous les groupes de lettres. La liste d’un groupe réglé dans « Je découvre les lettres · GS » garde la priorité.", links: [ixSub("Réglages communs des lettres de GS", "gslettres")] };
    if (!cref && !(gref && /^ccomp:/.test(gref))) return null;
    if (!E || !T || !hasCalc() || !T.moduleOpen) return { off: "Les réglages de maths s’affichent pour les comptes qui ont le Zoo de Calcul." };
    function mo(label, view, act, sid) { return { label: label, go: function () { T.moduleOpen(view, act, sid); } }; }
    if (!cref) return { links: [mo("Progression de GS en maths", "prog-gs")] };
    if (cref.indexOf("faits:") === 0) return window.ZooFaitsTeacher ? { faits: cref.slice(6) } : { off: "Les réglages des faits numériques ne sont pas chargés sur cette page." };
    if (cref.indexOf("echecs:") === 0) return { links: [ixTile("Régler « J’apprends les échecs »", "echecs")] };
    if (E.MULT && cref === E.MULT.act) return { links: [ixTile("Régler « Apprendre les tables de multiplication »", "mult")] };
    if (cref === "doigts") return { text: "En GS, l’activité fait partie du parcours des nombres : elle s’allume, se règle (nombre de questions, étapes « d’un coup d’œil ») et s’éteint dans la progression de GS. Au CP, rien à régler : elle s’ajoute par le « + » du parcours de maths.", links: [mo("Progression de GS en maths", "prog-gs")] };
    if (E.CAHIER_ACTS && E.CAHIER_ACTS[cref]) return { none: "Rien à régler : les nombres suivent l’étape choisie. L’activité s’ajoute par le « + » du parcours de maths." };
    if (cref === "resous" || cref === "compare" || cref === "place") return { links: [ixTile("Régler « Apprendre à résoudre des problèmes »", "resous"), mo("Contenu des exercices de maths", "contenu")] };
    var first = (E.LEVELS[cref] || [])[0];
    if (!first) return null;
    return { text: "Le nombre de questions et le seuil de réussite sont communs aux activités de calcul.", links: [mo("Critères de réussite communs", "crit", cref, first.id), mo("Contenu des exercices", "contenu", cref, first.id)] };
  }
  function ixScopeText(spec) {
    return spec.length ? "⚠️ Réglages particuliers : cette activité est " + spec.join(" ; ") + ". Ces réglages particuliers gardent la priorité et ne sont pas modifiés d’ici."
      : "Aucun réglage particulier connu : vos classes suivent ces réglages généraux.";
  }
  function ixGear(e, plan) {
    var a = R.ACTIVITIES[e.id], spec = ixSpecifics(e);
    if (plan.page) { go({ page: plan.page, m: "", b: 0, s: 0 }); return; }
    if (plan.edit) { editDialog({ id: e.id, title: e.title }, null, ixScopeText(spec)); return; }
    if (plan.faits != null) { go({ page: "faits", m: "faits", b: 0, s: 0, fam: plan.faits }); return; }   /* page de réglages des faits numériques, ouverte sur la famille de l’activité */
    modal("Réglages généraux de « " + e.title + " »", function (d, close) {
      d.dataset.catIxGear = e.id;
      d.append(el("p", "cat-note cat-scope", "Ce sont vos réglages généraux : ils valent pour toutes vos classes, avant tout réglage particulier du parcours d’une classe ou d’un élève."));
      var sp = el("p", "cat-note" + (spec.length ? " cat-ix-spec" : ""), ixScopeText(spec)); sp.dataset.catIxSpec = String(spec.length); d.append(sp);
      if (plan.text || plan.none) d.append(el("p", "cat-note", plan.text || plan.none));
      if (plan.num) {   /* un nombre réglé ici même, enregistré à chaque geste (réglage général réel) */
        var N = plan.num, nr = el("div", "cat-ix-num"), val = el("b", "", String(N.get())), stt = el("span", "cat-note", ""), busy = false;
        nr.dataset.catIxNum = e.id; val.dataset.catIxNumVal = ""; stt.setAttribute("role", "status");
        var step = function (dv) { return function () {
          var cur = Number(val.textContent), nx = Math.max(N.min, Math.min(N.max, cur + dv)); if (busy || nx === cur) return;
          busy = true; val.textContent = String(nx); stt.textContent = "Enregistrement…";
          N.set(nx).then(function (r) { busy = false; if (r && r.ok) stt.textContent = "Enregistré"; else { val.textContent = String(cur); stt.textContent = "⚠️ Non enregistré : " + ((r && r.msg) || "vérifiez la connexion"); } }, function () { busy = false; val.textContent = String(cur); stt.textContent = "⚠️ Non enregistré : vérifiez la connexion"; });
        }; };
        var bm = btn("−", "cat-chip", step(-1)), bp = btn("+", "cat-chip", step(1)); bm.setAttribute("aria-label", "Une question de moins"); bp.setAttribute("aria-label", "Une question de plus");
        var stp = el("span", "cat-ix-step"); stp.append(bm, val, bp);   /* − valeur + restent ensemble, même sur téléphone */
        nr.append(el("span", "", N.label + " (" + N.min + " à " + N.max + ")"), stp, stt); d.append(nr);
      }
      var row = el("div", "cat-dactions"); row.append(btn(plan.links ? (plan.num ? "Fermer" : "Annuler") : "Fermer", "cat-chip", close));
      (plan.links || []).forEach(function (l, i) {
        var b = btn(l.label + " ›", i ? "cat-chip" : "cat-primary", function () { close(); if (l.home) { reset(); draw(); } l.go(); }   /* l’index reste la page du Catalogue : « ← » y ramène */); b.dataset.catIxOpen = String(i); row.append(b);
      });
      d.append(row); void a;
    });
  }
  /* commandes d’une ligne de l’index (phrase, « ▶ Essayer », ⚙, réglages particuliers) */
  var ixFoldN = 0;
  function ixCommands(e, row, head, fold) {   /* ▶ et ⚙ sur la ligne du titre, la phrase dessous */
    var a = e.id && R.ACTIVITIES[e.id], text = R.desc ? R.desc(e.id, e.title) : "";
    if (a && a.status) head.append(tag(a.status));
    var cmds = el("div", "cat-ix-cmds"), tp, gp;
    if (text) { var p = el("p", "cat-ix-desc", text); p.dataset.catIxDesc = ""; fold.prepend(p); }
    if (fold.children.length) {   /* ❓ : l’explication et le module ne se déplient qu’à la demande */
      fold.hidden = true; fold.id = "catIxFold-" + (ixFoldN += 1);
      var hb = btn("❓", "cat-chip cat-cmd cat-ix-help", function () { fold.hidden = !fold.hidden; hb.setAttribute("aria-expanded", String(!fold.hidden)); });
      hb.dataset.catIxHelp = e.id || ""; hb.setAttribute("aria-expanded", "false"); hb.setAttribute("aria-controls", fold.id);
      hb.setAttribute("aria-label", "Explication de « " + e.title + " »"); hb.title = "Voir l’explication"; cmds.append(hb);
    }
    if (!a || a.status) { if (cmds.children.length) head.append(cmds); return; }
    try { tp = ixTryPlan(e); } catch (err) { tp = null; }
    try { gp = ixGearPlan(e); } catch (err2) { gp = null; }
    if (tp && !tp.off) { var tb0 = cmds.firstChild; var tb = btn("▶", "cat-chip cat-cmd cat-ix-play", function () { ixTry(e, tp, tb); }); tb.dataset.catIxTry = e.id; tb.setAttribute("aria-label", "Essayer « " + e.title + " » comme un élève, sans rien enregistrer"); tb.title = "Essayer comme un élève, sans rien enregistrer"; cmds.insertBefore(tb, tb0); }
    if (gp && !gp.off) {
      var gb = btn("⚙", "cat-chip cat-cmd cat-gear", function () { ixGear(e, gp); }); gb.dataset.catIxGear = e.id;
      gb.setAttribute("aria-label", "Réglages généraux de « " + e.title + " »"); gb.title = "Réglages généraux de « " + e.title + " »"; cmds.insertBefore(gb, cmds.querySelector(".cat-ix-help"));
    }
    if (cmds.children.length) head.append(cmds);
    var why = [tp && tp.off, gp && gp.off].filter(function (x, i, l) { return x && l.indexOf(x) === i; });
    why.forEach(function (t) { var s = el("small", "cat-note cat-off", t); s.dataset.catIxOff = ""; row.append(s); });
    var spec = ixSpecifics(e);
    if (spec.length) { var sn = el("small", "cat-note cat-ix-spec", "⚠️ Réglages particuliers : " + spec.join(" ; ") + "."); sn.dataset.catIxSpec = String(spec.length); fold.append(sn);   /* rangé derrière ❓ ; un petit ⚠️ sur la roue le signale */
      var g2 = cmds.querySelector("[data-cat-ix-gear]") || cmds.querySelector("[data-cat-ix-help]");
      if (g2) { g2.classList.add("cat-ix-warn"); g2.dataset.catIxWarn = String(spec.length); g2.title += " · ⚠️ réglages particuliers (voir ❓)"; g2.setAttribute("aria-label", g2.getAttribute("aria-label") + " (réglages particuliers dans certains parcours)"); }
    }
  }

  /* ---------- index ---------- */
  function drawIndex(root) {
    var entries = R.index(), count = entries.length;
    var heading = intro("REPÈRE TRANSVERSAL", "Index des activités", count + (count === 1 ? " activité répertoriée" : " activités répertoriées"));
    var counter = heading.querySelector(".cat-sub");
    counter.dataset.catIndexCount = "";
    counter.setAttribute("role", "status");
    root.append(crumbs("Catalogue › Index"), heading);
    var p = el("input", "cat-search"), list = el("div", "cat-all");
    p.type = "search"; p.placeholder = "Rechercher une activité…"; p.setAttribute("aria-label", "Rechercher une activité"); p.value = search;
    var filters = el("div", "cat-tabs cat-index-filters"), choices = [["", "Tout"]].concat(R.GROUPS.map(function (g) { return [g, g]; }));
    var domainTabs = el("div", "cat-tabs cat-domain-filters");
    filters.setAttribute("role", "group"); filters.setAttribute("aria-label", "Filtrer par matière");
    domainTabs.setAttribute("role", "group"); domainTabs.setAttribute("aria-label", "Filtrer par domaine");
    var chips = choices.map(function (choice) {
      var chip = btn(choice[1], "cat-chip", function () { indexGroup = choice[0]; indexDomain = ""; fill(); });
      filters.append(chip); return chip;
    });
    function domainChoice(key, label) {
      var chip = btn("", "cat-chip", function () {
        indexDomain = key; fill();
        var next = domainTabs.querySelector('[data-cat-domain-filter="' + key + '"]');
        if (next) next.focus({preventScroll: true});
      });
      chip.dataset.catDomainFilter = key; chip.setAttribute("aria-pressed", String(key === indexDomain));
      if (key) chip.append(domainIcon(key, true));
      chip.append(el("span", "", label)); return chip;
    }
    function rowFor(e, grouped) {
      var row = el("div", "cat-row"), where = el("div", "cat-locations"), title = el("div", "cat-row-name");
      row.dataset.catAct = e.id || "";
      title.append(domainIcon(R.domain(e.id), grouped), el("strong", "", e.title)); row.append(title);
      if (e.places.length) where.append(el("span", "cat-note muted", "Dans"));
      else if (e.id && R.ACTIVITIES[e.id] && R.ACTIVITIES[e.id].status) where.hidden = true;
      else where.append(el("span", "cat-note muted", "Activité complémentaire · non prévue par défaut"));
      e.places.forEach(function (pl) { var c = btn(pl.moduleTitle, "cat-chip", function () { open(pl.module, pl.b, pl.s); }); c.dataset.catGo = pl.module; where.append(c); });
      var fold = el("div", "cat-ix-fold"); if (!where.hidden) fold.append(where); row.append(fold); ixCommands(e, row, title, fold); return row;
    }
    function fill() {
      showContent(list);
      chips.forEach(function (chip, i) { chip.setAttribute("aria-pressed", String(choices[i][0] === indexGroup)); });
      var domains = R.DOMAIN_ORDER[indexGroup] || [];
      if (domains.indexOf(indexDomain) === -1) indexDomain = "";
      if (!(domainTabs.dataset.matter === indexGroup && domainTabs.children.length)) {
        showContent(domainTabs); domainTabs.dataset.matter = indexGroup; domainTabs.hidden = !domains.length;
        if (domains.length) {
          domainTabs.append(domainChoice("", indexGroup === "Français" ? "Tout le français" : "Toutes les maths"));
          domains.forEach(function (key) { domainTabs.append(domainChoice(key, R.DOMAINS[key])); });
        }
      }
      Array.prototype.forEach.call(domainTabs.children, function (chip) { chip.setAttribute("aria-pressed", String(chip.dataset.catDomainFilter === indexDomain)); });
      var query = norm(p.value.trim()), shown = entries.filter(function (e) {
        return (!indexGroup || e.group === indexGroup) && (!indexDomain || R.domain(e.id) === indexDomain) && norm(e.title).indexOf(query) !== -1;
      });
      shown.sort(function (a, b) { return a.title.localeCompare(b.title, "fr"); });
      var label = !indexGroup && !query
        ? count + (count === 1 ? " activité répertoriée" : " activités répertoriées")
        : shown.length + (shown.length === 1 ? " activité affichée sur " : " activités affichées sur ") + count;
      if (counter.textContent !== label) counter.textContent = label;
      if (domains.length) {
        domains.forEach(function (key) {
          var found = shown.filter(function (e) { return R.domain(e.id) === key; });
          if (!found.length) return;
          var group = el("section", "cat-domain-block"), h = el("h3", "cat-domain-title");
          group.dataset.catDomainBlock = key; h.append(domainIcon(key, true), el("span", "", R.DOMAINS[key]));
          group.append(h); found.forEach(function (e) { group.append(rowFor(e, true)); }); list.append(group);
        });
      } else shown.forEach(function (e) { list.append(rowFor(e, false)); });
      if (!shown.length) list.append(el("p", "", "Aucune activité trouvée."));
    }
    p.addEventListener("input", function () { search = p.value; fill(); });
    fill();
    /* imagiers pas encore chargés : lecture du catalogue (même appel que l’écran des imagiers), puis « ▶ Essayer » de « J’apprends des mots » apparaît */
    var vc = ctx(), vcat = window.ZooVocabulary && window.ZooVocabulary.catalog;
    if (vc && typeof vc.vocabLoad === "function" && vcat && !vcat.length && !ixVocabAsked) { ixVocabAsked = true; Promise.resolve().then(vc.vocabLoad).then(function () { if (list.isConnected && window.ZooVocabulary.catalog.length) fill(); }, function () {}); } root.append(filters, domainTabs, p, list, foot());
  }

  function settingsBox(title) {
    var box = el("section", "cat-legacy"), row = el("div", "cat-toolbar");
    box.append(el("h4", "", title));
    function shortcut(label, action, key) {
      var b = btn(label, "cat-chip", function () { reset(); draw(); action(); });
      b.dataset.catLegacy = key || label; row.append(b);
    }
    function proxy(label, getter) {
      shortcut(label, function () { var target = getter(); if (target) target.click(); });
    }
    return {box: box, row: row, shortcut: shortcut, proxy: proxy};
  }
  /* Ne présélectionner que des entrées reconnues par l’éditeur existant. */
  function calcContent(m, step) {
    var E = window.CalcEngine;
    if (!E || !hasCalc() || m.status || step.status) return null;
    if (m.id === "echecs") {
      var id;
      step.acts.some(function (a) {
        var def = R.ACTIVITIES[a.id], ref = def && def.refs.calcul && def.refs.calcul[0];
        if (!a.status && ref && ref.indexOf("echecs:") === 0) id = ref.slice(7);
        return !!id;
      });
      return id && E.XLEVELS.echecs.some(function (x) { return x.id === id; }) ? { act: "echecs", id: id } : null;
    }
    if (m.id === "tables") {
      var match = step.name.match(/^Table de (\d+)$/), n = match && Number(match[1]);
      return n && E.MULT.order.indexOf(n) !== -1 ? { act: E.MULT.act, id: E.multStepsOf(n)[0] } : null;
    }
    return null;
  }

  function calcModuleSettings(m, branch, x) {
    var E = window.CalcEngine, act = m.id;
    if (!E || !hasCalc()) return;
    if (act === "nombres") {
      x.shortcut("Progressions GS, CP et CE1", function () { window.CalcTeacher.moduleOpen("prog-" + (branch.level || "cp")); }, "math-prog");
    }
    if (act === "faits" && window.ZooFaitsTeacher) {   /* page de réglages dans le Catalogue : « ← Retour » revient à cette fiche */
      var fb = btn("⚙️ Régler les faits numériques", "cat-chip", function () { go({ page: "faits", m: "faits", b: 0, s: 0, fam: "" }); }); fb.dataset.catLegacy = "faits"; x.row.append(fb);
      x.shortcut("Critères de réussite communs", function () { window.CalcTeacher.moduleOpen("crit", "addition", E.LEVELS.addition[0].id); }, "math-crit");
    }
    /* Les trois activités historiques partagent les mêmes critères. Les échecs et les tables ont leurs propres règles. */
    if (act !== "nombres" && act !== "addition" && act !== "soustraction") return;
    var steps = [];
    E.paliers().forEach(function (p) {
      p.steps.forEach(function (st) { if (st.act === act) steps.push(st); });
    });
    if (!steps.length) return;
    x.shortcut("Contenu des exercices", function () { window.CalcTeacher.moduleOpen("contenu", act, steps[0].id); }, "math-contenu");
    x.shortcut("Critères de réussite communs", function () { window.CalcTeacher.moduleOpen("crit", act, steps[0].id); }, "math-crit");
  }

  /* ---------- fiche d’un module ---------- */
  function legacyBlock(m, branch) {
    var calc = hasCalc(), maths = !!MATHS[m.id], x = settingsBox("Réglages du module");
    var box = x.box, row = x.row, proxy = x.proxy;
    if (!maths && m.id !== "graphisme") {
      proxy("📚 Contenu des exercices", function () { return document.getElementById("doorContenu"); });
      proxy("🔤 Progressions", function () { return document.querySelector('#pedaLegacy [data-sub-btn="sons"]'); });
      proxy("🎯 Critères de réussite", function () { return document.getElementById("doorCrit"); });
      proxy("🏅 Médailles", function () { return document.querySelector('#pedaLegacy [data-sub-btn="eval"]'); });
    }
    (LEGACY[m.id] || []).forEach(function (k) {
      if (MATHS[m.id] && !calc) return;
      proxy("Régler « " + LEGACY_NAME[k] + " »", function () { return document.querySelector('#pedaModules [data-module="' + k + '"]'); });
    });
    if (maths && calc) calcModuleSettings(m, branch, x);
    if (maths && !calc) box.append(el("p", "cat-note muted", "Les réglages de maths s’affichent pour les comptes qui ont le Zoo de Calcul. Cette fiche les décrit seulement."));
    else if (!row.children.length) return null;
    else box.append(row);
    return box;
  }
  function imagiers() {
    var cat = window.ZooVocabulary && window.ZooVocabulary.catalog, box = el("div", "cat-imagiers");
    box.dataset.catImagiers = cat ? String(cat.length) : "0";
    if (!cat || !cat.length) return null;
    box.append(el("h4", "", "Imagiers du Zoo (" + cat.length + ")"));
    var ol = el("ol", "cat-imagier-list");
    cat.forEach(function (b) { ol.append(el("li", "", b.title + " · " + (b.words ? b.words.length : 0) + " mots")); });
    box.append(ol);
    return box;
  }
  /* Nature de ce qu’on regarde (22/12/2026) : l’enseignant doit savoir si la liste affichée EST ce que fera l’élève (parcours réglable ici),
     si elle DÉCRIT des activités disponibles (leur place se règle ailleurs, dit où) ou si c’est À VENIR. Jamais de bouton inactif.
     kind : "real" | "info" | "future". Les textes disent le moteur réel et le chemin qui existe déjà ; rien n’est inventé. */
  var PILOT = "Pilotage › fiche de l’élève", LOOP_FR = "Pilotage › « Pilotage du parcours FRANÇAIS » (classe) ou la fiche d’un élève › « Changer son parcours »";
  var NATURE = {
    "faits.associations": "Les trois activités sont jouables. Elles ne sont dans aucun parcours par défaut : on les donne en mode Simple (apprentissage « Apprendre des faits numériques »), dans la fiche d’un élève (exercice ponctuel ou parcours) ou à toute une classe par « ⚙️ Régler les faits numériques ». Chaque famille garde sa propre progression.",
    "lettres": "Cette liste de référence n’est pas un réglage : la liste réelle de chaque groupe s’affiche quand vos réglages sont chargés.",
    "graphisme.gestes-et-motifs": "Activité disponible, hors parcours : elle se donne à un élève dans " + PILOT + " › « Insérer un exercice » › « Je trace des motifs ». Les trois entrées décrivent ses motifs ; il n’y a pas d’ordre à régler ici.",
    "sons.compter-les-syllabes": "Niveaux propres à l’activité, dans un ordre fixe : l’élève les suit là où il en est. Sa place, le nombre de mots et le seuil se règlent dans la liste de chaque groupe de « Je découvre les lettres · GS ».",
    "sons.entendre-un-son-dans-un-mot": "Les 23 étapes propres à l’activité, dans un ordre fixe : l’élève les suit là où il en est. Sa place, le nombre d’images et le seuil se règlent dans la liste de chaque groupe de « Je découvre les lettres · GS ».",
    "sons.localiser-le-son": "Progression propre à l’activité. Sa place, son ouverture (après une étape de « J’entends un son dans un mot »), le nombre de mots et le seuil se règlent dans la liste de chaque groupe de « Je découvre les lettres · GS ».",
    "sons-cp.entendre-un-son-dans-un-mot": "Les sons sont ceux de votre progression (ordre réglé dans « J’apprends à lire · CP »). La place de l’activité dans la boucle d’un son se règle dans " + LOOP_FR + ".",
    "sons-cp.debut-et-fin": "Niveaux propres aux deux activités, dans un ordre fixe. Elles ne sont dans aucun parcours par défaut : on les ajoute à la boucle dans " + LOOP_FR + ", ou à un groupe de « Je découvre les lettres · GS ».",
    "comprendre.apprendre-des-mots": "L’ordre des imagiers est celui de « Progressions » › Progression du vocabulaire (bouton en bas de la fiche). L’activité n’est dans le parcours que si vous l’y ajoutez : " + LOOP_FR + ".",
    "comprendre.comprendre-des-phrases": "Pas de moteur propre : ces phrases sont le thème « Comprendre la phrase » de « J’infère ». Les quatre types sont des repères de contenu, pas des étapes ; pour en faire un parcours, il faudrait une progression par type dans la banque de phrases.",
    "comprendre.apprendre-a-inferer": "Banque d’histoires dans un ordre fixe ; les thèmes sont des repères, pas des étapes. L’activité n’est dans le parcours que si vous l’y ajoutez (" + LOOP_FR + ") ; le contenu se modifie par « Régler « Apprendre à faire des inférences » ».",
    "ecrire.lettres-seules": "Banque de lettres : la liste sert à retrouver une lettre, ce n’est pas l’ordre joué. Dans un parcours, l’élève trace la lettre du son (CP) ou du groupe (GS) en cours ; une lettre précise se donne dans " + PILOT + " › « Insérer un exercice ».",
    "encoder.encodage": "Deux activités de la boucle d’un son au CP, pas deux étapes qui se suivent : elles suivent votre progression des sons. Leur place se règle dans " + LOOP_FR + " ; les réglages de « J’encode » sont sur la roue crantée de « J’apprends à lire · CP » › Activités complémentaires."
  };
  var NATURE_MATH = "Fiche descriptive : les étapes sont celles du Zoo de Calcul. Le parcours joué (ordre des activités par palier) se règle dans Pilotage › « Pilotage du parcours MATH » ou la fiche d’un élève ; les boutons en bas de la fiche ouvrent les réglages existants.";
  function nature(m, b, s, own, dynCp) {
    var st = (s && s.status) || m.status, kind, text;
    if (own) return null;   /* la liste réelle porte déjà son état (« c’est ce que fait l’élève ») */
    if (st === "paused") { kind = "future"; text = "L’activité existe mais n’est pas proposée ici. La fiche la décrit seulement."; }
    else if (st === "future" || b.kind === "À venir" || b.kind === "Activités à venir") { kind = "future"; text = "Rien n’est jouable ni attribuable pour l’instant. La fiche décrit ce qui est prévu."; }
    else if (m.id === "lire" && b.level === "cp") {
      kind = dynCp ? "real" : "info";
      text = dynCp ? "L’ordre des sons (à gauche) et les réglages des roues crantées sont réels : ce sont ceux que suivent vos élèves. Les deux activités ci-dessous sont le modèle Lecture CP (celui d’une classe nouvelle) ; la boucle jouée par chacune de vos classes est affichée en bas de la fiche."
        : "Liste de référence : votre progression réelle s’affiche quand vos réglages sont chargés.";
    } else if (m.id === "lettres") {
      if (s && s.acts.some(function (a) { return a.id === "gs.comp.cap"; })) { kind = "info"; text = NATURE.lettres; }
      else if (s && s.acts.some(function (a) { return a.id === "gs.positionnement"; })) { kind = "info"; text = "Passage unique au tout début du parcours GS (le défi des lettres, puis la comptine). Il n’a pas de réglage ici : une capitale reconnue au défi sort provisoirement des séries de capitales."; }
      else { kind = "info"; text = ""; }
    } else if (NATURE[b.id]) { kind = "info"; text = NATURE[b.id]; }
    else if (MATHS[m.id]) { kind = "info"; text = hasCalc() ? NATURE_MATH : "Fiche descriptive : les réglages de maths s’affichent pour les comptes qui ont le Zoo de Calcul."; }
    else return null;
    var box = el("div", "cat-nature"); box.dataset.catNature = kind;
    box.append(el("b", "", kind === "real" ? "Parcours réglable ici" : kind === "future" ? (st === "paused" ? "En veille" : "À venir") : "Description · pas un parcours"));
    if (text) box.append(el("span", "", text));
    /* un vrai lien vers l’endroit où la place de l’activité se règle (les trois rubriques de la phonologie de maternelle) */
    if (m.id === "sons" && kind === "info") { var lk = btn("Ouvrir « Je découvre les lettres · GS »", "cat-chip cat-via", function () { open("lettres", 0); }); lk.dataset.catNatureGo = "lettres"; box.append(lk); }
    return box;
  }
  /* « J’apprends à lire · CP » : ce que font VRAIMENT les classes du compte pour ce son (lecture seule). La liste du haut est le modèle général ;
     une classe ou un élève peut avoir sa propre boucle (Pilotage) : on la montre telle qu’elle est jouée, avec les titres du registre. */
  function lecTitle(key) { return R.lecTitle(key) || key; }
  function cpLoopsBox(sound) {
    var c = ctx(), list; if (!c || typeof c.cpLoops !== "function") return null;
    try { list = c.cpLoops(sound); } catch (e) { return null; }
    if (!list || !list.length) return null;
    var box = el("section", "cat-loops"), ul = el("ul", "cat-loops-list"); box.dataset.catLoops = sound;
    box.append(el("h4", "", "Ce que font vos classes pour ce son"), el("p", "cat-note", "Lecture seule. La boucle d’une classe ou d’un élève se règle dans " + LOOP_FR + ". Une activité sans exercice pour ce son est sautée."));
    list.forEach(function (k) {
      var li = el("li"), ol = el("ol", "cat-loops-steps"); li.dataset.catLoop = k.id; li.dataset.steps = k.steps.join(" "); li.dataset.own = k.own ? "1" : k.bySound ? "son" : "0";
      li.append(el("b", "", k.name), el("small", "", k.own ? "Boucle propre à cette classe" : k.bySound ? "Réglage de ce son dans le module Lecture CP" : "Boucle habituelle du Zoo"));
      k.steps.forEach(function (a) { ol.append(el("li", "", lecTitle(a))); });
      li.append(ol);
      if (k.students) li.append(el("small", "cat-loops-kids", k.students + (k.students > 1 ? " élèves ont" : " élève a") + " un parcours personnel : il passe avant celui de la classe."));
      ul.append(li);
    });
    box.append(ul);
    return box;
  }
  var stepAudio = document.getElementById("zooStepSound"), stepSoundOn = true;
  function playStepSound() {
    if (!stepSoundOn || !stepAudio) return;
    try {
      stepAudio.currentTime = 0;
      var playing = stepAudio.play();
      if (playing) playing.catch(function () {});
    } catch (e) { /* La navigation reste utilisable sans son. */ }
  }

  /* Le volet mobile utilise les mêmes commandes que le panneau ordinateur. */
  function showStepSheet(pos) {
    if (!window.matchMedia || !window.matchMedia("(max-width: 720px)").matches) return false;
    var panel = host.querySelector(".cat-step-detail"), list = host.querySelector(".cat-scroller");
    if (!panel) return false;
    if (!hasModal()) { panel.scrollIntoView({ block: "nearest" }); return false; }
    var sheet = el("dialog", "cat-step-sheet"), bar = el("div", "cat-sheet-bar");
    var close = btn("Fermer", "cat-chip", function () { sheet.close(); });
    close.autofocus = true;
    sheet.setAttribute("aria-labelledby", "catStepHeading");
    bar.append(close); sheet.append(bar, panel); host.append(sheet);
    sheet.addEventListener("click", function (event) { if (event.target === sheet) sheet.close(); });
    sheet.addEventListener("close", function () {
      if (!host.contains(sheet)) return;
      var y = list ? list.scrollTop : 0;
      state.picked = false; draw();
      var next = host.querySelector(".cat-scroller"), step = host.querySelectorAll(".cat-step")[pos];
      if (next) next.scrollTop = y;
      if (step) step.focus({ preventScroll: true });
    });
    try { sheet.showModal(); return true; }
    catch (e) { host.querySelector(".cat-work").append(panel); sheet.remove(); return false; }
  }

  function drawModule(root, stepChanged) {
    var m = R.module(state.m);
    if (!m) { reset(); drawHome(root); return; }
    var b = m.branches[Math.min(state.b, m.branches.length - 1)], gs = gsSteps(m, b), dyn = gs !== b.steps, cfgGs = dyn ? gsCfg() : null;
    var steps = dyn ? gs : cpSteps(m, b), dynCp = !dyn && steps !== b.steps && m.id === "lire" && !!cpCtx();
    if (!dyn && state.reg && steps !== b.steps && b.steps[state.s]) {
      var wanted = norm(b.steps[state.s].name), matching = steps.findIndex(function (x) { return norm(x.name) === wanted; });
      if (matching >= 0) state.s = matching;
    } else if (dynCp && state.sid) {   /* progression réelle du CP : l’étape choisie est suivie par son son, pas par son rang (un son déplacé reste choisi) */
      var cpAt = steps.findIndex(function (x) { return x.id === state.sid; });
      if (cpAt >= 0) state.s = cpAt; else { state.picked = false; state.s = 0; }
    }
    if (dynCp && !cpAsked && !cpCtx().cpSounds().known) {
      cpAsked = true; Promise.resolve(cpCtx().cpWorked()).then(function (ok) { if (ok && host && !host.hidden && state.page === "module" && !host.querySelector(".cat-step-sheet[open]") && !document.querySelector("dialog.cat-dialog")) cpAgain(); }, function () {});
    }
    if (dyn) {   /* étapes des réglages de l’enseignant : l’étape choisie est suivie par son identité, pas par son rang (un groupe déplacé reste choisi) */
      if (state.reg) state.s = state.s <= 1 ? state.s : state.s >= b.steps.length - 1 ? steps.length - 1 : Math.min(state.s, steps.length - 2);
      else if (state.sid) { var at = -1; steps.forEach(function (x, i) { if (x.id === state.sid) at = i; }); if (at >= 0) state.s = at; else { state.picked = false; state.s = 0; } }
    }
    state.reg = false;
    var s = steps[Math.min(state.s, steps.length - 1)];
    state.sid = (dyn || dynCp) && s ? s.id : "";
    root.append(crumbs("Catalogue › " + m.title));
    var h = el("div", "cat-dhead"), title = el("h2", "cat-title", m.title);
    title.tabIndex = -1; h.append(title, el("p", "cat-sub", m.desc)); if (m.status) h.append(tag(m.status));
    root.append(h);
    if (m.branches.length > 1) {
      var tabs = el("div", "cat-tabs"); tabs.setAttribute("role", "group"); tabs.setAttribute("aria-label", "Choisir une rubrique");
      m.branches.forEach(function (br, j) {
        var c = btn(br.name, "cat-chip", function () { state.b = j; state.s = 0; state.sid = ""; state.picked = false; gsForm = null; gsFlash = ""; cpFlash = ""; draw(); var t = host.querySelectorAll(".cat-tabs button")[j]; if (t) t.focus(); });
        c.setAttribute("aria-pressed", String(j === state.b)); c.dataset.catBranch = br.id; tabs.append(c);
      });
      root.append(tabs);
    }
    var work = el("div", "cat-work"), left = el("section", "cat-pane"), right = el("section", "cat-pane cat-step-detail" + (stepChanged ? " cat-reveal" : "")), scroll = el("div", "cat-scroller");
    var stepsHead = el("div", "cat-steps-head");
    stepsHead.append(el("h3", "", b.kind || b.name));
    left.append(stepsHead);
    var HINT = "Choisis une étape pour voir ses activités.";
    if (steps.length > 1) left.append(el("p", "cat-note cat-step-hint" + (b.note ? " cat-wide-only" : ""), HINT));
    right.id = "catStepActivities";
    right.setAttribute("aria-labelledby", "catStepHeading");
    if (b.note) { var fn = fold("note", steps.length > 1 ? HINT : "À propos de ce module", "cat-fold-plain"); fn.append(el("p", "cat-note cat-notebox", b.note)); left.append(fn); }
    var legend = fold("legende", "Légende", "cat-fold-plain");
    if (dyn) legend.append(el("p", "cat-note", "Vos groupes de lettres, dans l’ordre proposé aux élèves. ↑ ↓ : changer l’ordre. ✕ : retirer du parcours, sans rien supprimer."));
    else if (dynCp) legend.append(el("p", "cat-note", "Votre progression des sons, dans l’ordre proposé aux élèves. ↑ ↓ : changer l’ordre. ✕ : retirer du parcours, sans rien supprimer. 🔒 : un élève a déjà commencé ce son, sa place est protégée." + (ctx().role === "admin" ? " Compte administrateur : votre ordre des sons sert aussi de modèle aux nouveaux comptes, comme dans « Progressions »." : "")));
    if (dyn || dynCp) left.append(legend);
    var count = el("div", "cat-count");
    count.append(el("p", "cat-note", steps.length + " " + (steps.length === 1 ? "entrée" : "entrées")));
    if (dyn || dynCp) {   /* téléphone : une ligne par étape ; ↑ ↓ ✕ n’apparaissent que le temps de ranger */
      var ob = btn(orderMode ? "✓ Terminé" : "✏️ Modifier l’ordre", "cat-chip cat-order-btn", function () { orderMode = !orderMode; draw(); var x = host.querySelector("[data-cat-order-btn]"); if (x) x.focus({ preventScroll: true }); });
      ob.dataset.catOrderBtn = ""; ob.setAttribute("aria-pressed", String(orderMode)); count.append(ob);
      work.dataset.catOrder = orderMode ? "1" : "0";
    }
    left.append(count, scroll);
    var active = null;
    steps.forEach(function (v, pos) {
      var it = btn("", "cat-step", function () {
        if (state.picked && state.s === pos && (!window.matchMedia || !window.matchMedia("(max-width: 720px)").matches)) return;
        var y = scroll.scrollTop;
        state.s = pos; state.sid = dyn || dynCp ? v.id : ""; state.picked = true; gsForm = null; playStepSound();
        draw(false, true);
        var next = host.querySelector(".cat-scroller"), n = host.querySelectorAll(".cat-step")[pos];
        if (next) next.scrollTop = y;
        if (!showStepSheet(pos) && n) n.focus({ preventScroll: true });
      });
      it.setAttribute("aria-controls", right.id);
      it.setAttribute("aria-expanded", String(!!state.picked && pos === state.s));
      it.dataset.catStep = v.id;
      it.append(el("span", "cat-no", String(pos + 1).padStart(2, "0")), el("span", "", v.name));
      var st = v.status || m.status; if (st) { it.dataset.status = st; it.append(tag(st)); }
      if (state.picked && pos === state.s) { it.setAttribute("aria-current", "true"); active = it; }
      if (active === it || (!state.picked && pos === 0)) {
        var arrow = el("span", "cat-step-arrow", "→");
        arrow.setAttribute("aria-hidden", "true");
        it.append(arrow);
      }
      if (dynCp && cpInfo(v.cp).locked) { var lk = el("span", "cat-tag cat-lock", "🔒"); lk.title = "Un élève a déjà commencé ce son : sa place est protégée."; lk.setAttribute("aria-label", "Place protégée : un élève a déjà commencé ce son"); it.dataset.locked = "1"; it.append(lk); }
      if (dyn && v.gs && v.gs.kind === "group") { var line = el("div", "cat-step-line"); line.append(it, gsTools(v, cfgGs)); scroll.append(line); }
      else if (dynCp) { var cl = el("div", "cat-step-line"); cl.append(it, cpTools(v, steps, pos)); scroll.append(cl); }
      else scroll.append(it);
      if (dyn && v.gs && v.gs.off) { it.dataset.status = "off"; it.append(el("span", "cat-tag", "Non proposée")); }
    });
    if (dyn) gsLeftExtras(left, cfgGs);
    if (dynCp) cpLeftExtras(left);
    /* fiche de l’étape */
    var st0 = s && s.status || m.status;
    var heading = el("h3", "", state.picked ? s.name : "Choisis une étape");
    heading.id = "catStepHeading";
    var detailTop = el("div", "cat-step-detail-top");
    detailTop.append(el("div", "cat-kicker", "ACTIVITÉS DE CETTE ÉTAPE"));
    if (steps.length && stepAudio) {
      var sound = btn("", "cat-chip cat-stage-sound", function () {
        stepSoundOn = !stepSoundOn;
        syncSound();
        if (!stepSoundOn) stepAudio.pause();
      });
      var svgNS = "http://www.w3.org/2000/svg";
      var speaker = document.createElementNS(svgNS, "svg");
      speaker.setAttribute("viewBox", "0 0 24 24");
      speaker.setAttribute("aria-hidden", "true");
      speaker.setAttribute("focusable", "false");
      speaker.setAttribute("width", "20");
      speaker.setAttribute("height", "20");
      speaker.setAttribute("fill", "none");
      speaker.setAttribute("stroke", "currentColor");
      speaker.setAttribute("stroke-width", "1.7");
      speaker.setAttribute("stroke-linecap", "round");
      speaker.setAttribute("stroke-linejoin", "round");
      function iconPath(shape, token) {
        var path = document.createElementNS(svgNS, "path");
        path.setAttribute("d", shape);
        if (token) path.setAttribute("class", token);
        speaker.appendChild(path);
      }
      iconPath("M3 9h4l5-4v14l-5-4H3z");
      iconPath("M15 9a4 4 0 0 1 0 6m2-8a7 7 0 0 1 0 10", "cat-speaker-waves");
      iconPath("M3 3l18 18", "cat-speaker-slash");
      function syncSound() {
        sound.setAttribute("aria-label", "Son d’ouverture");
        sound.setAttribute("aria-pressed", String(stepSoundOn));
        sound.title = stepSoundOn ? "Couper le son d’ouverture" : "Activer le son d’ouverture";
      }
      sound.append(speaker); syncSound(); stepsHead.append(sound);
    }
    right.append(detailTop, heading);
    if (!state.picked || !steps.length) {
      right.classList.add("cat-step-closed");
      right.append(el("p", "cat-note", steps.length ? "Ses activités s’afficheront ici." : "Aucune étape disponible."));
      appendModuleWork();
      return;
    }
    if (st0) right.append(tag(st0));
    if (s.note) right.append(el("p", "cat-note cat-notebox", s.note));
    var anyCmd = false;
    /* Étape de lettres GS : UNE seule liste, la vraie (réglage propre ou parcours habituel), avec ses commandes. La liste de référence du registre
       n’est affichée que si le moteur n’est pas joignable (page ancienne, réglages non chargés) : elle est alors annoncée comme un simple repère. */
    var etape = etapeBlock(m, b, s), own = !!etape;
    var nat = nature(m, b, s, own, dynCp); if (nat) right.append(nat);
    function drawActivity(a, target) {
      var status = a.status || st0, row = el("div", "cat-act"), sp = spacesOf(a.id);
      row.dataset.catAct = a.id || ""; row.dataset.catKey = a.key; if (a.variant) row.dataset.catVariant = a.variant; if (status) row.dataset.status = status;
      row.append(domainIcon(R.domain(a.id)), el("b", "", a.title));
      if (status) row.append(tag(status));
      if (a.note) row.append(el("p", "cat-note cat-actnote", a.note));
      if (sp.length && !status) { var ps = el("small", "cat-spaces", "Dans le Zoo : " + sp.join(" · ")); row.append(ps); }
      if (b.level !== "gs" && canTry(a, status) && soundOf(s, ctx().sounds)) {   /* seulement une étape dont le son est dans la progression (pas une étape GS) */
        var supported = hasModal(), tb = btn("▶ Essayer", "cat-chip cat-cmd", supported ? function () { tryDialog(a, s); } : null);
        tb.dataset.catTry = a.id; row.append(tb);
        if (supported) anyCmd = true;
        else { tb.disabled = true; tb.setAttribute("aria-disabled", "true"); tb.title = OLD_DIALOG_NOTE; row.append(el("small", "cat-note cat-off", OLD_DIALOG_NOTE)); }
      }
      var gb = m.id === "graphisme" && a.id === "lec.motifs" && graphButton(s);
      if (gb) { row.append(gb); anyCmd = true; }
      var rc = readingContent(m, b, s, a, status);
      if (rc) { row.append(rc); anyCmd = true; }
      var es = editState(a, status);
      if (es) {
        var eb = btn("⚙", "cat-chip cat-cmd cat-gear", es.ok ? function () { editDialog(a, s); } : null); eb.dataset.catEdit = a.id;
        eb.setAttribute("aria-label", "Régler « " + a.title + " »"); eb.title = "Régler « " + a.title + " » (réglages communs à tous les sons)";
        if (!es.ok) { eb.disabled = true; eb.setAttribute("aria-disabled", "true"); eb.title = es.off; row.append(eb, el("small", "cat-note cat-off", es.off)); }
        else { row.append(eb); anyCmd = true; }
      }
      var def = a.id && R.ACTIVITIES[a.id];
      if (def && def.via) {   /* indices grammaticaux : pas de moteur dédié, un lien nommé et c’est tout */
        var v = btn("Voir " + def.via.label, "cat-chip cat-via", function () {
          var mm = R.module("comprendre"), bi = 0, si = 0;
          mm.branches.forEach(function (br, i) { if (br.name === "Apprendre à inférer") bi = i; });
          open("comprendre", bi, si);
        });
        v.dataset.catVia = def.via.id; row.append(v);
      }
      target.append(row);
    }
    if (!own) s.acts.forEach(function (a) { drawActivity(a, right); });
    var c = m.id === "lire" && b.level === "cp" && ctx(), extrasSound = c && c.sounds && soundOf(s, c.sounds);
    if (extrasSound) {
      var extra = el("details", "cat-notebox cat-cp-extras");
      extra.open = cpAdvanced;
      extra.addEventListener("toggle", function () { if (extra.isConnected) cpAdvanced = extra.open; });
      extra.append(el("summary", "", "Activités complémentaires (hors modèle Lecture CP)"));
      ["J’associe ce que j’entends à son écriture", "J’entends un son dans un mot", "J’encode"].forEach(function (title, i) {
        var row = R.BY_TITLE[title];
        if (row.id === "lec.phono" && window.ZooExo && !ZooExo.phonoKey(extrasSound)) return;
        drawActivity({id: row.id, key: s.id + "#extra" + i, title: title}, extra);
      });
      right.append(extra);
    }
    if (extrasSound) { var lp = cpLoopsBox(extrasSound); if (lp) right.append(lp); }
    if (s.id === "comprendre.apprendre-des-mots.corpus-de-mots-images") { var im = imagiers(); if (im) right.append(im); }
    if (!own && (st0 || s.acts.some(function (x) { return x.status; }))) right.append(el("p", "cat-note", "Les activités « À venir » ou « En veille » sont consultables, mais non lançables et non attribuables."));
    if (!s.acts.length && !own) right.append(el("p", "cat-note", "Aucune activité n’est encore définie pour cette entrée."));
    if (etape) { right.append(etape); anyCmd = true; }
    var target = calcContent(m, s);
    if (target) {
      var contentLink = btn("Modifier le contenu de cette étape", "cat-chip cat-cmd", function () {
        /* téléphone : l’étape est dans une fenêtre modale ; restée ouverte derrière l’éditeur, elle rendait toute la page insensible au doigt.
           Redessiner la fiche du module la retire de la page, comme sa fermeture (rien d’autre ne change : module et étape gardés). */
        if (host && host.querySelector(".cat-step-sheet[open]")) { state.picked = false; draw(); }
        window.CalcTeacher.moduleOpen("contenu", target.act, target.id);
      });
      contentLink.dataset.catMathStep = target.act + ":" + target.id;
      right.append(contentLink);
    }
    void anyCmd;   /* plus d’encart « Essayer / Attribuer / Modifier · bientôt » : un bouton inactif laissait croire qu’on attribue d’ici (22/12/2026) */
    appendModuleWork();
    function appendModuleWork() {
      work.append(left, right);
      root.append(work); var settings = legacyBlock(m, b); if (settings) root.append(settings); root.append(foot());
      if (active && state.s > 4) scroll.scrollTop = active.offsetTop - scroll.offsetTop;
    }
  }

  /* ---------- réglages des faits numériques (calcul/faits-enseignant.js) : familles, faits, plage, ordre, séries, récompenses ---------- */
  function drawFaits(root) {
    var m = R.module("faits"), box = el("div");
    root.append(crumbs("Catalogue › Maths › " + m.title + " › Réglages"), intro("RÉGLAGES", "Faits numériques", "Compléments à 10, doubles, moitiés : ce que vos élèves apprennent, dans quel ordre et à quel rythme."));
    if (!hasCalc()) { root.append(el("p", "cat-note", IX_NOCALC)); root.append(foot()); return; }
    window.ZooFaitsTeacher.page(box, { fam: state.fam || "", openModule: function (id) { open(id); } });
    root.append(box, foot());
  }

  /* ---------- dessin ---------- */
  function draw(moved, stepChanged) {
    host = document.getElementById("pedaCatalogue"); home = document.getElementById("pedaHome");
    if (!host || !home) return;
    if (!R || !R.MODULES) { host.hidden = true; showContent(host); home.classList.remove("cat-on", "cat-detail"); return; }
    try {
      var root = document.createDocumentFragment();
      if (state.page === "homo" && window.ZooHomoTeacher) window.ZooHomoTeacher.page(root, { crumbs: crumbs, intro: intro, foot: foot, redraw: function () { draw(false); } });
      else if (state.page === "index") drawIndex(root); else if (state.page === "module") drawModule(root, stepChanged); else if (state.page === "faits" && window.ZooFaitsTeacher) drawFaits(root); else drawHome(root);
      showContent(host, root);
      host.hidden = false; home.classList.add("cat-on"); home.classList.toggle("cat-detail", state.page !== "home");
      host.dataset.catPage = state.page;
      if (moved) { host.scrollIntoView({ block: "start" }); var h = host.querySelector("h2"); if (h) h.focus({ preventScroll: true }); }
    } catch (e) {
      /* repli : l’accueil existant reste affiché */
      host.hidden = true; showContent(host); home.classList.remove("cat-on", "cat-detail");
      if (window.console) console.warn("Catalogue : repli sur l’accueil existant", e);
    }
  }

  /* Les droits du Zoo de Calcul arrivent après le chargement : on redessine quand le bloc « Maths » existant change (observation seule). */
  function watch() {
    var pm = document.getElementById("pedaMath");
    if (!pm || observer || !window.MutationObserver) return;
    observer = new MutationObserver(function () {
      if (queued) return; queued = true;
      (window.requestAnimationFrame || setTimeout)(function () { queued = false; if (host && !host.hidden && !host.querySelector(".cat-step-sheet[open]") && !document.getElementById("pedaHome").classList.contains("hidden")) draw(); });
    });
    observer.observe(pm, { attributes: true, attributeFilter: ["hidden", "class"], childList: true });
  }
  /* Un clic sur « Catalogue » (menu) ramène à l’accueil du Catalogue ; l’ouverture elle-même reste celle de showTab. */
  document.addEventListener("click", function (e) {
    var t = e.target && e.target.closest ? e.target.closest('.teacher-nav [data-tab="reglages"], .teacher-nav [data-tab="calc-reglages"]') : null;
    if (t) { reset(); if (t.dataset.tab === "reglages" && window.ZooModules && window.ZooModules.home) window.ZooModules.home(); }
  }, true);

  window.ZooCatalogue = {
    draw: function () { watch(); draw(false); },
    open: open, reset: reset, go: function (page) { go({ page: page, m: "", b: 0, s: 0 }); },
    state: function () { return { page: state.page, m: state.m, b: state.b, s: state.s }; }
  };
})();
/* Onglets « Pilotage | Catalogue » posés dans le bandeau (ordinateur, CSS A2b, position fixe).
   Le bandeau est collant (sticky) : quand quelque chose est affiché au-dessus de lui (bandeau jaune de la démo),
   il descend d’autant ; on recopie ce décalage dans --cat-nav-y pour que les onglets restent dans le bandeau.
   Sans rien au-dessus, le décalage vaut 0 et rien ne change. */
(function () {
  var root = document.documentElement, last = -1, queued = false;
  function sync() {
    queued = false;
    var hero = document.querySelector("header.hero");
    var y = hero ? Math.max(0, Math.round(hero.getBoundingClientRect().top)) : 0;
    if (y !== last) { last = y; root.style.setProperty("--cat-nav-y", y + "px"); }
  }
  function later() { if (!queued) { queued = true; (window.requestAnimationFrame || setTimeout)(sync); } }
  window.addEventListener("scroll", later, { passive: true });
  window.addEventListener("resize", later);
  window.addEventListener("load", later);
  if (window.MutationObserver) new MutationObserver(later).observe(document.body || root, { childList: true });
  if (window.ResizeObserver) { var ro = new ResizeObserver(later); ro.observe(root); if (document.body) ro.observe(document.body); }
  sync();
})();
