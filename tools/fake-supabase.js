/* Faux client Supabase : reproduit les règles de student_submit_score / student_get_class_records */
(function () {
  var MODES = { memory: "min", order: "min", safari: "min", catch: "max", count: "max", flap: "max", simon: "max", stack: "max", tiles: "max", snake: "max" };
  var srv = window.__srv = {
    offline: false, calls: [], pending: 10,
    version: 0,
    me: { id: "s-moi", nickname: "Moi", progress: { coins: 13, credits: 20, results: /lirecartes/.test(location.search) ? [{id:"r1",sid:"s-moi",sound:"voy",k:"s",mclm:60,ts:1,src:"eval"},{id:"r2",sid:"s-moi",sound:"l",k:"s",mclm:60,ts:2,src:"eval"},{id:"r3",sid:"s-moi",sound:"l",k:"m",mclm:60,ts:3,src:"train"},{id:"r4",sid:"s-moi",sound:"l",k:"t",mclm:60,ts:4,src:"train"},{id:"r5",sid:"s-moi",sound:"f",k:"s",mclm:60,ts:5,src:"train"}].concat(/fraude=1/.test(location.search) ? [{id:"r6",sid:"s-moi",sound:"f",k:"s",mclm:999,ts:6,src:"eval"}] : []) : (/entrainements=1/.test(location.search) ? [{id:"t1",sid:"s-moi",sound:"voy",k:"s",mclm:60,ts:1,src:"train"},{id:"t2",sid:"s-moi",sound:"voy",k:"m",mclm:60,ts:2,src:"train"},{id:"t3",sid:"s-moi",sound:"voy",k:"t",mclm:60,ts:3,src:"train"}].concat(/[?&]eval=(\w+)/.test(location.search) ? [{id:"e1",sid:"s-moi",sound:RegExp.$1,k:"s",mclm:60,ts:4,src:"eval"}] : []) : []), hi: {}, avatar: "🦊", vouchers: [{ id: "v1", sid: "s-moi", label: "Image surprise", icon: "🖼️", price: 5, done: false }, { id: "v2", sid: "s-moi", label: "Crayon magique", icon: "✏️", price: 8, done: false }] }, given: [] },
    others: [{ id: "s-lea", nickname: "Léa", avatar: "🐼", hi: { memory: { best: 14, bts: 1 }, catch: { best: 9, bts: 1 } } }]
  };
  /* window.__progressFixture = { gs:…, xact:…, infer:…, ductus:… } : progression fictive posée avant le chargement (recette du parcours GS à la carte) */
  /* window.__meFixture = { id, nickname, class_id, progress } : un élève fictif précis (recette de bout en bout, tools/test_recette_integrale.js) */
  if (window.__meFixture) { var mf = window.__meFixture; if (mf.id) srv.me.id = mf.id; if (mf.nickname) srv.me.nickname = mf.nickname; if (mf.class_id) srv.me.class_id = mf.class_id; if (mf.progress) srv.me.progress = JSON.parse(JSON.stringify(mf.progress)); }
  if (window.__progressFixture) Object.keys(window.__progressFixture).forEach(function (k) { srv.me.progress[k] = JSON.parse(JSON.stringify(window.__progressFixture[k])); });
  /* ?eleve=lina : un autre élève sur la même tablette (lionceau de l’accueil) ; ?sanscadeau=1 : pas de cadeau en attente */
  (function () { var m = /[?&]eleve=([a-z0-9]+)/.exec(location.search); if (m) { srv.me.id = "s-" + m[1]; srv.me.nickname = m[1].charAt(0).toUpperCase() + m[1].slice(1); } if (/[?&]sanscadeau=1/.test(location.search)) srv.pending = 0; })();
  srv.mode = /[?&]maison=1/.test(location.search) ? "home" : /[?&]maison=0/.test(location.search) ? "class" : "legacy";
  /* Mode hors classe (migration 20261225) : ?maison=1&hors=1 (hors classe tout de suite, window.__srv.out modifiable), ou
     ?classe=c1 : le mode vient des réglages de la classe c1 faits dans Ma classe (tools/fake-mode.js, horloge FauxMode.setNow) */
  srv.out = /[?&]hors=1/.test(location.search);
  srv.klass = (/[?&]classe=([\w-]+)/.exec(location.search) || [])[1] || null;
  if (srv.klass) {
    srv.me.class_id = srv.klass;
    Object.defineProperty(srv, "mode", { get: function () { return window.FauxMode.info(srv.klass).mode; }, set: function () {} });
    Object.defineProperty(srv, "out", { get: function () { return !!window.FauxMode.info(srv.klass).out; }, set: function () {} });
  }
  /* le faux serveur repart de zéro à chaque chargement : sessionStorage « zoo_faux_serveur » garde l’officiel, l’entraînement et le mode
     d’un rechargement à l’autre (seulement avec ?maison=…, pour essayer le changement de mode) */
  if (/[?&](maison|classe)=/.test(location.search)) {
    try { var kept = JSON.parse(sessionStorage.getItem("zoo_faux_serveur") || "null"); if (kept) { srv.me.progress = kept.progress; srv.me.practice = kept.practice; srv.version = kept.version; srv.mode = kept.mode; } } catch (e) {}
    var keep = function () { try { sessionStorage.setItem("zoo_faux_serveur", JSON.stringify({ progress: srv.me.progress, practice: srv.me.practice || null, version: srv.version, mode: srv.mode })); } catch (e) {} };
    setInterval(keep, 100); window.addEventListener("pagehide", keep); window.addEventListener("beforeunload", keep);
  }
  /* ?remed=tiles|phono|listen|write|compr : exercice donné par l’enseignant (remédiation), sur les voyelles et m (ou « b / d » pour les tuiles) */
  function remedOpt() {
    var m = /[?&]remed=(\w+)/.exec(location.search), o = {};
    if (!m) return undefined;
    /* ?remed=multi : trois exercices insérés (J’entends le début niveau 1, J’infère « lieu », Je lis les syllabes des voyelles) ; ?remed=decomp : Je décompose le son m */
    if (m[1] === "multi") { o[srv.me.id] = [{ type: "debut", lvl: "long", ts: 1763400000001 }, { type: "infer", theme: "lieu", ts: 1763400000002 }, { type: "read", sons: ["voy"], kind: "s", ts: 1763400000003 }]; return o; }
    if (m[1] === "decomp") { o[srv.me.id] = { type: "decomp", sons: ["m"], ts: 1763400000000 }; return o; }
    /* ?remed=ductus : « Tracer le d » donné par l’enseignant (Je trace la lettre), quel que soit le son en cours */
    if (m[1] === "ductus") { o[srv.me.id] = { type: "ductus", letters: ["d"], ts: 1763400000000 }; return o; }
    o[srv.me.id] = m[1] === "tiles" ? { type: "tiles", pair: ["b", "d"], ts: 1763400000000 } : { type: m[1], sons: m[1] === "compr" ? ["p"] : ["voy", "m"], ts: 1763400000000 };
    return o;
  }
  /* ?gs=1 : l'élève est en parcours GS en lecture (réglage enseignant settings.tracks) */
  /* ?recdec=40|ok|non : une lecture enregistrée en attente (voyelles, syllabes, 60 s) que l'enseignant a validée avec 40 syllabes bien lues, validée sans score, ou fait relire (settings.recDec) */
  var RECDEC = (/[?&]recdec=(\w+)/.exec(location.search) || [])[1];
  if (RECDEC) srv.me.progress.reviews = [{ id: "rvT", sid: srv.me.id, sound: "voy", kind: "s", ts: 1763900000000, secs: 60, tab: 3 }];
  /* ?aide=1 : essai de l'aide automatique à l'écoute activé (réglage admin) + une lecture du texte « l » en attente (le son est à ranger dans IndexedDB par le test, id rvA) ; ?aide=0 : même lecture, réglage éteint */
  var AIDE = /[?&]aide=1/.test(location.search);
  if (/[?&]aide=[01]/.test(location.search)) srv.me.progress.reviews = (srv.me.progress.reviews || []).concat([{ id: "rvA", sid: srv.me.id, sound: "l", kind: "t", ts: 1763900000000, secs: 30, tab: 2 }]);
  /* ?recdec=attente : la lecture attend, aucune décision au démarrage ; window.__recDecLive = "ok" | "40" | "non" simule une décision prise pendant que l'élève est connecté */
  /* ?parcours=read,compr : boucle de la classe (activités allumées, dans l'ordre) ; ?parcourseleve=listen,read : boucle de l'élève (elle gagne) ;
     window.__pathLive = "phono,listen" simule un changement de boucle pendant que l'élève est connecté */
  function pathOpt() {
    var c = window.__pathLive || (/[?&]parcours=([\w,]+)/.exec(location.search) || [])[1], e = (/[?&]parcourseleve=([\w,]+)/.exec(location.search) || [])[1], o = { classes: {}, students: {} };
    if (c) o.classes[srv.me.class_id || "c1"] = { steps: c.split(",") };
    if (e) o.students[srv.me.id] = { steps: e.split(",") };
    if (window.__gsPathFixture) {
      var gs = window.__gsPathFixture, g = { classes: {}, students: {} };
      if (gs.classe) g.classes[srv.me.class_id || "c1"] = gs.classe;
      if (gs.eleve) g.students[srv.me.id] = gs.eleve;
      if (gs.inserts) { g.inserts = { students: {} }; g.inserts.students[srv.me.id] = gs.inserts; }   /* parcours GS à la carte (gs-carte.js) */
      if (gs.place) { g.place = { students: {} }; g.place.students[srv.me.id] = gs.place; }   /* placement manuel (gs-carte.js) */
      o.gs = g;
    }
    return c || e || o.gs ? o : undefined;
  }
  /* ?auson=g : l’élève en est au son « g » en lecture (tous les sons d’avant sont médaillés) ; ?ductuslettres=ch:c.h : lettres à tracer choisies par l’enseignant pour un son */
  (function () {
    var m = /[?&]auson=(\w+)/.exec(location.search), ORD = ["voy", "voy2", "l", "f", "ch", "s", "m", "r", "n", "v", "j", "z", "p", "t", "c", "b", "d", "g", "ou", "au", "h"], n = 100;
    if (!m || ORD.indexOf(m[1]) < 0) return;
    var res = srv.me.progress.results = srv.me.progress.results || [];
    ORD.slice(0, ORD.indexOf(m[1])).forEach(function (id) { ["s", "m", "t"].forEach(function (k) { res.push({ id: "au" + (n++), sid: srv.me.id, sound: id, k: k, mclm: 60, ts: n, src: "eval" }); }); });
  })();
  function ductusOpt() { var m = /[?&]ductuslettres=(\w+):([\wéè.]*)/.exec(decodeURIComponent(location.search)), o = { items: {} }; if (!m) return undefined; o.items[m[1]] = m[2] ? m[2].split(".") : []; return o; }
  function FAKE_CORPUS(i) { return "00000000-0000-4000-8000-00000000000" + i; }
  function recDecOpt() { var RECDEC = window.__recDecLive || (/[?&]recdec=(\w+)/.exec(location.search) || [])[1]; if (!RECDEC || RECDEC === "attente") return undefined; var o = {}; o.rvT = RECDEC === "non" ? { sid: srv.me.id, ok: false, ts: 1 } : RECDEC === "ok" ? { sid: srv.me.id, ok: true, ts: 1 } : { sid: srv.me.id, ok: true, c: Number(RECDEC), ts: 1 }; return o; }
  function gsOpt() { var o = {}; if (!/[?&]gs=1/.test(location.search)) return undefined; o[srv.me.id] = { lecture: "gs" }; return o; }
  function all() { return [{ id: srv.me.id, nickname: srv.me.nickname, avatar: srv.me.progress.avatar, hi: srv.me.progress.hi || {} }].concat(srv.others); }
  function best(game) {
    var m = MODES[game], b = null;
    all().forEach(function (s) {
      var h = s.hi[game]; if (!h || typeof h.best !== "number") return;
      if (m === "max" && h.best <= 0) return;
      if (!b || (m === "min" ? h.best < b.value : h.best > b.value) || (h.best === b.value && (h.bts || 0) < b.ts)) b = { value: h.best, nickname: s.nickname, avatar: s.avatar, mine: s.id === srv.me.id, ts: h.bts || 0 };
    });
    return b;
  }
  var api = {
    lab_my_access: function () { return { allowed: /[?&]labo=1/.test(location.search), role: "student" }; },
    /* Mode Maison (?maison=1, ou window.__srv.mode = "home" | "class" | "legacy" en cours de route) : mêmes règles que
       student_get_progress_v2 / student_save_progress_v2 / student_mode de la migration 20261216 */
    student_mode: function () {
      if (srv.klass) return window.FauxMode.info(srv.klass);
      var r = { mode: srv.mode, why: srv.mode === "home" ? "hours" : srv.mode === "class" ? "ok" : "none" }; if (srv.mode === "home") r.out = !!srv.out; return r;
    },
    /* Exercices et récompenses hors classe (migration 20261227, tools/fake-mode.js) ; &hcid=p0 = l'élève p0 de la page enseignant */
    student_out_state: function () { var v = window.FauxMode.out.state(window.FauxMode.out.sid(srv.me.id), srv.klass || "c1"); if (!srv.klass) v.out = !!srv.out; return v; },
    student_out_done: function (a) { if (!srv.klass && !srv.out) throw { message: "EN_CLASSE" }; return window.FauxMode.out.done(window.FauxMode.out.sid(srv.me.id), srv.klass || "c1", a.p_id, a.p_stats); },
    student_out_play: function () { if (!srv.klass && !srv.out) return { ok: false, reason: "class" }; return window.FauxMode.out.play(window.FauxMode.out.sid(srv.me.id), srv.klass || "c1"); },
    student_get_progress_v2: function () {
      var r = { progress: JSON.parse(JSON.stringify(srv.me.progress)), version: srv.version, mode: srv.mode, why: srv.mode === "home" ? "hours" : "ok" };
      srv.loaded = srv.mode;
      if (srv.mode === "home") { r.practice = srv.me.practice ? JSON.parse(JSON.stringify(srv.me.practice)) : null; r.practice_at = null; }
      return r;
    },
    /* ?imagiers=3 : trois imagiers de 6 mots dans le catalogue (images absentes) ; ?vocabordre=3,1 : progression du vocabulaire de l'enseignant */
    get_vocabulary_corpora: function () { var n = Number((/[?&]imagiers=(\d+)/.exec(location.search) || [])[1]) || 0, out = []; for (var i = 1; i <= n; i++) out.push({ id: FAKE_CORPUS(i), title: "Imagier " + i, revision: 0, words: ["chat", "chien", "vache", "lapin", "poule", "cheval"].map(function (w) { return w + " " + i; }) }); return out; },
    /* ?fileclasse=1 : un imagier donné à toute la classe (ancienne file collective), avec ?imagiers=N */
    student_vocabulary_queue: function () { return /[?&]fileclasse=1/.test(location.search) ? [{ type: "vocabulaire", corpus: FAKE_CORPUS(1), ts: 1765000000000, collective: true }] : []; },
    student_session_profile: function () { return { student_id: srv.me.id, nickname: srv.me.nickname, class_id: srv.me.class_id || "c1" }; },
    student_change_pin: function (a) {
      srv.pinCalls = (srv.pinCalls || []).concat([{ old: a.p_old_pin, neu: a.p_new_pin }]);
      if (srv.pinOff) throw { message: "Ton maître(sse) a désactivé ce changement." };
      if (!/^[0-9]{4,8}$/.test(a.p_new_pin || "")) throw { message: "Le code doit avoir de 4 à 8 chiffres." };
      if (a.p_old_pin === a.p_new_pin) throw { message: "Le nouveau code doit être différent de l'ancien." };
      srv.pin = srv.pin || "1234";
      if (srv.pinFails >= 5) return { ok: false, code: "locked" };
      if (a.p_old_pin !== srv.pin) { srv.pinFails = (srv.pinFails || 0) + 1; return { ok: false, code: "bad_old" }; }
      srv.pin = a.p_new_pin; srv.pinFails = 0; return { ok: true };
    },
    student_get_cub_outfit: function () { return localStorage.getItem("fake-cub-outfit") || "auto"; },
    /* window.__teacherSettingsFixture = réglages complets de l’enseignant (copie de ceux de la simulation de la fiche élève :
       tools/test_parcours_cp_visuel.js compare le simulateur au vrai « Ma mission ») */
    student_get_teacher_settings: function () { if (window.__teacherSettingsFixture) return JSON.parse(JSON.stringify(window.__teacherSettingsFixture)); return { gsMots: window.__gsMotsFixture || undefined, ductus: ductusOpt(), paths: Object.assign({}, pathOpt() || {}, window.__moduleSoundFixture ? {moduleBySound:window.__moduleSoundFixture.moduleBySound} : {}), vocabOrder: ((/[?&]vocabordre=([\d,]+)/.exec(location.search) || [])[1] || "").split(",").filter(Boolean).map(function (n) { return FAKE_CORPUS(Number(n)); }), rewards: /recompenses=1/.test(location.search) ? [{ id: "r1", label: "Gomme tous", price: 5, icon: "🎁" }, { id: "r2", label: "Bonbon ma classe", price: 6, icon: "🍭", to: { t: "class", id: "c1" } }, { id: "r3", label: "Autre classe", price: 7, icon: "📚", to: { t: "class", id: "c2" } }, { id: "r4", label: "Pour moi", price: 8, icon: "⭐", to: { t: "student", id: srv.me.id } }, { id: "r5", label: "Pour un autre", price: 9, icon: "🧸", to: { t: "student", id: "zzz" } }] : undefined, listenCfg: /ecoute=1/.test(location.search) ? { questions: 5, maxErrors: 1, passes: 2, coins: 2, items: { voy: ["fu", "fo", "Ou!"], l: { syl: ["la", "lu"], words: ["lune"] } } } : undefined, dictee: /dictee=1/.test(location.search) ? { syl: 2, words: 1, items: { voy: { syl: ["a", "o", "Ou!"], words: ["moto"] } } } : undefined, sessionMax: (function () { var m = /[?&]sessmax=(\d+)/.exec(location.search), o = {}; if (!m) return undefined; o[srv.me.id] = Number(m[1]); return o; })(),   /* ?sessmax=10 : durée de session de cet élève (minutes) */ pinChange: !/sanspin/.test(location.search), reward: !/[?&]sansrecompense=1(&|$)/.test(location.search), maxPlays: /illimite/.test(location.search) ? 0 : 50, wheelPrice: /prix4/.test(location.search) ? 4 : 7, evalCode: !/sanscode/.test(location.search), assign: remedOpt(), tracks: gsOpt(), recDec: recDecOpt(), aideEcoute: AIDE || undefined, sounds: /[?&]sansvoy2=1/.test(location.search) ? [{ id: "voy", label: "voyelles" }, { id: "voy2", label: "é et è", only: ["s"], retired: true }, { id: "l", label: "l" }, { id: "f", label: "f" }, { id: "ch", label: "ch" }] : undefined }; },   /* ?sansvoy2=1 : l'enseignant a retiré « é et è » */
    student_get_class_records: function () {
      var r = {}; Object.keys(MODES).forEach(function (g) { var b = best(g); if (b) { delete b.ts; r[g] = b; } });
      return { classSize: all().length, records: all().length < 2 ? {} : r };
    },
    student_here: function () { srv.here = (srv.here || 0) + 1; return null; },   /* présence (03/12/2026) */
    student_save_progress_v2: function (a) {
      if (srv.mode === "home") {
        if (a.p_version !== srv.version) throw { message: "SYNC_CONFLICT" };
        srv.saves = (srv.saves || 0) + 1;
        if (srv.out) { srv.loaded = "home"; return ++srv.version; }   /* hors classe : rien n'est gardé, même pas l'entraînement (déclencheur zoo__outside_keep_practice) */
        var pr = JSON.parse(JSON.stringify(a.p_progress));
        ["coins", "credits", "wheels", "vouchers", "arcadeUnlocked", "avatarStyle", "hi", "playLog", "evos"].forEach(function (k) { delete pr[k]; });
        srv.me.practice = pr; srv.loaded = "home"; return ++srv.version;
      }
      if (srv.mode === "class" && srv.loaded === "home") throw { message: "SYNC_CONFLICT" };
      if (a.p_version !== srv.version) throw { message: "SYNC_CONFLICT" };
      srv.me.progress = JSON.parse(JSON.stringify(a.p_progress)); return ++srv.version;
    },
    verify_evaluation_code: function (a) {
      srv.evalCodes = (srv.evalCodes || []).concat([a.p_code]);
      srv.fails = srv.fails || 0;
      if (srv.fails >= 5) throw { message: "Trop d'essais. Attends 10 minutes avant de réessayer." };
      if (a.p_code === "Secret-Test-42") { srv.fails = 0; return true; }
      srv.fails++; return false;
    },
    student_claim_vouchers: function (a) {
      if (!srv.me.given.length) return { claimed: 0, version: srv.version };
      if (a.p_version !== srv.version) throw { message: "SYNC_CONFLICT" };
      var ids = srv.me.given.slice(); srv.me.given = [];
      (srv.me.progress.vouchers || []).forEach(function (v) { if (ids.indexOf(v.id) >= 0) v.done = true; });
      srv.version++; return { claimed: ids.length, ids: ids, version: srv.version };
    },
    student_claim_coins: function (a) {
      if (!srv.pending) return { claimed: 0, version: srv.version };
      if (a.p_version !== srv.version) throw { message: "SYNC_CONFLICT" };
      var n = srv.pending; srv.pending = 0; srv.me.progress.coins = (srv.me.progress.coins || 0) + n; srv.version++;
      return { claimed: n, coins: srv.me.progress.coins, version: srv.version };
    },
    student_claim_level: function (a) {
      var q = srv.pendingLevel || [];
      if (!q.length) return { claimed: 0, version: srv.version };
      if (a.p_version !== srv.version) throw { message: "SYNC_CONFLICT" };
      var res = srv.me.progress.results = srv.me.progress.results || [];
      var L = srv.me.progress.listen = srv.me.progress.listen || { passes: {}, done: {}, tries: 0 };
      q.forEach(function (e) {
        if (e.k === "l") { if (e.on) L.done[e.sound] = true; else { delete L.done[e.sound]; L.passes[e.sound] = 0; } return; }
        if (e.on) res.push({ id: "adj" + res.length, sid: srv.me.id || "s1", sound: e.sound, k: e.k, n: 0, e: 0, t: 0, mclm: e.mclm, ts: Date.now(), src: "adj", adj: true });
        else res.forEach(function (r) { if (r.sound === e.sound && r.k === e.k && r.src !== "train") r.void = true; });
      });
      srv.pendingLevel = []; srv.version++;
      return { claimed: q.length, results: res, listen: L, version: srv.version };
    },
    student_claim_credits: function () { return { claimed: 0, version: srv.version }; },
    student_submit_score: function (a) {
      if (a.p_version !== srv.version) throw { message: "SYNC_CONFLICT" };
      var m = MODES[a.p_game]; if (!m) throw { message: "Jeu inconnu" };
      var p = srv.me.progress, hi = p.hi || (p.hi = {}), old = hi[a.p_game] || {}, prev = typeof old.best === "number" ? old.best : null, v = a.p_value;
      var better = prev === null ? (m === "min" || v > 0) : (m === "min" ? v < prev : v > prev);
      var abs = null, absolute = false;
      if (better && all().length >= 2) { abs = best(a.p_game); absolute = !!abs && (m === "min" ? v < abs.value : v > abs.value); }
      var gain = (absolute && !abs.mine) ? 10 : (better && prev !== null) ? 3 : 0;
      var entry = { best: better ? v : prev, last: v, n: (old.n || 0) + 1, bts: better ? Date.now() : old.bts };
      hi[a.p_game] = entry; p.coins = (p.coins || 0) + gain; srv.version++;
      return { record: better, first: better && prev === null, prev: prev, absolute: absolute, gain: gain, coins: p.coins, entry: entry, version: srv.version,
        prevAbs: absolute ? { value: abs.value, nickname: abs.nickname, avatar: abs.avatar, mine: abs.mine } : null };
    }
  };
  /* Les Explorateurs : record de la classe (migration 20270101, mêmes règles). Absent par défaut = migration non appliquée ;
     window.__exploServeur = true avant le chargement l’allume. srv.explo = { runs, best:{ "élève|carte:règle": ms }, suspendu:{ id:true } } ;
     gain = toutes les pièces de la partie (objectif compris) ; tout est revérifié au versement, et un refus est définitif, comme sur le vrai serveur */
  if (window.__exploServeur) (function () {
    var X = srv.explo = { runs: {}, best: { "s-lea|paris:e1": 70000 }, n: 0, tolerance: 5000, suspendu: {} };
    /* window.__exploGarde = true : le serveur se souvient d’un chargement de la page à l’autre (page quittée ou rechargée pendant l’attente) */
    if (window.__exploGarde) {
      try { var vu = JSON.parse(sessionStorage.getItem("zoo_faux_explo") || "null"); if (vu) { srv.me.progress = vu.progress; srv.version = vu.version; X.runs = vu.runs; X.best = vu.best; X.n = vu.n; srv.pending = vu.pending; } } catch (e) {}
      window.addEventListener("pagehide", X.garde = function () { sessionStorage.setItem("zoo_faux_explo", JSON.stringify({ progress: srv.me.progress, version: srv.version, runs: X.runs, best: X.best, n: X.n, pending: srv.pending })); });
    }
    function refus(map, rules) {
      var t = window.__teacherSettingsFixture || {}, c = (t.explo || {}).cartes || {};
      if (X.suspendu[srv.me.id]) return "eleve"; if (["paris:e1", "buffon:e1"].indexOf(map + ":" + rules) < 0) return "epreuve";
      if (map === "buffon" && !((c.buffon || {}).classes || []).includes(classe())) return "carte";
      return srv.mode === "home" ? "maison" : t.reward === false ? "recompenses" : "";
    }
    function classe() { return srv.me.class_id || "c1"; }
    function actifs() { return all().filter(function (s) { return !X.suspendu[s.id]; }); }
    function meilleur(k) { var b = null; actifs().forEach(function (s) { var v = X.best[s.id + "|" + k]; if (v && (!b || v < b.value)) b = { value: v, nickname: s.nickname, avatar: s.avatar, mine: s.id === srv.me.id }; }); return b; }
    api.student_explo_start = function (a) { var r = refus(a.p_map, a.p_rules), id; if (r) return { ok: false, reason: r }; Object.keys(X.runs).forEach(function (k) { X.runs[k].res = X.runs[k].res || { ok: false, reason: "remplacee" }; }); id = "run-" + (++X.n); X.runs[id] = { k: a.p_map + ":" + a.p_rules, t: Date.now(), classe: classe() }; return { ok: true, run: id }; };
    api.student_explo_finish = function (a) {
      var r = X.runs[a.p_run], me = srv.me.id, prev, abs, better, absolute, non; if (!r) return { ok: false, reason: "partie" };
      if (r.res) return r.ms === a.p_ms ? r.res : { ok: false, reason: "partie" };
      r.ms = a.p_ms; non = refus.apply(null, r.k.split(":")) || (r.classe !== classe() ? "classe" : ""); if (non) return r.res = { ok: false, reason: non };
      var mini = X.mini == null ? 25000 : X.mini, ecoule = Date.now() - r.t; if (!(a.p_ms >= mini && a.p_ms < 120000) || a.p_ms % 100) return r.res = { ok: false, reason: "temps" };
      if (Math.abs(a.p_ms - ecoule) > X.tolerance) return r.res = ecoule >= mini ? { ok: false, reason: "temps", gain: 1 } : { ok: false, reason: "temps" };
      prev = X.best[me + "|" + r.k] || null; abs = meilleur(r.k); better = !prev || a.p_ms < prev; absolute = !!(better && abs && a.p_ms < abs.value); if (better) X.best[me + "|" + r.k] = a.p_ms;
      return r.res = { ok: true, value: a.p_ms, record: better, first: !prev, prev: prev, absolute: absolute, gain: absolute && !abs.mine ? 10 : better && prev ? 3 : 1, prevAbs: abs };
    };
    api.student_explo_reward = function (a) {
      var r = X.runs[a.p_run], p = srv.me.progress, g = r && r.res && !r.perdue ? r.res.gain || 0 : 0;
      function rend(gain, plus) { return Object.assign({ gain: gain, deja: 0, coins: p.coins || 0, version: srv.version }, plus); }
      if (r && r.paye) return rend(0, { deja: g }); if (!g) return rend(0);
      r.perdue = r.classe !== classe() ? "classe" : refus.apply(null, r.k.split(":")); if (r.perdue) return rend(0, { reason: r.perdue });
      if (a.p_version !== srv.version) throw { message: "SYNC_CONFLICT", code: "P0001" }; p.coins = (p.coins || 0) + g; srv.version++; r.paye = true; return rend(g);
    };
    api.student_explo_records = function () { var o = {}; ["paris:e1", "buffon:e1"].forEach(function (k) { var b = meilleur(k); if (b && !/carte|eleve/.test(refus(k.split(":")[0], "e1"))) o[k] = b; }); return { classSize: actifs().length, records: actifs().length < 2 ? {} : o, mine: {} }; };
  })();
  window.__api = api;   /* pour les essais qui ajoutent une fonction du serveur */
  api.get_comprehension_exercises = function () { return srv.comprehension || {}; };
  window.supabase = { createClient: function () { return { rpc: function (name, args) {
    srv.calls.push(name);
    return new Promise(function (res) { setTimeout(function () {
      if (srv.offline) return res({ data: null, error: { message: "Failed to fetch" } });
      if (typeof api[name] !== "function") return res({ data: null, error: { code: "PGRST202", message: "Could not find the function public." + name + " in the schema cache" } });   /* comme le vrai serveur */
      try { res({ data: api[name](args), error: null }); } catch (e) { res({ data: null, error: e }); }
    }, 20); });
  } }; } };
  sessionStorage.setItem("zoo_student_token", (/[?&]tk=(\w+)/.exec(location.search) || [0, "faux-jeton-de-test"])[1]);   /* ?tk= : autre jeton fictif (tools/test_sessions.js) */
})();
