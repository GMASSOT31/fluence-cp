/* Parcours GS « à la carte » (15/12/2026, demandé par Gabriel) : règles communes au Zoo élève (gs-lecture.js), à la fiche élève
   (pedagogie.js › « Son parcours ») et aux essais (tools/test_gs_carte.js). ES5 (anciens iPad), aucun accès à la page ni au serveur.

   1) Insertions dans la boucle d’une étape GS (étape = groupe de lettres). Réglage de l’enseignant, par élève, sans migration :
      settings.paths.gs.inserts = { students: { idÉlève: [ { id, act, at, after, rep, mode } ] } }
        act   : « debut » | « fin » | « infer » | « ductus »
        at    : étape où l’insertion a été posée (« prenom », « g1 »…, « fin »)
        after : activité des lettres qui précède (« cap », « script »…) ; « » = au départ de la boucle
        rep   : 0 = cette étape seulement ; 1 = au même endroit à chaque étape (à partir de « at ») ; 2 = une étape sur deux
        mode  : Ductus seulement : « etape » = les lettres de l’étape ; « complet » = le parcours complet des lettres, à son rythme
   2) La place dans la boucle (où, à quelle fréquence) est séparée de la progression propre de l’activité :
      chaque passage joue UN palier de l’activité, là où en est l’élève (paliers réels : niveaux de ZooExo.XACTS, séries de ZooInfer, lettres de ZooDuctus).
      Passage fait = clé « gs:étape:id » dans progress.xact[act].loop / progress.infer.loop / progress.ductus.loop (clés déjà gardées par ces moteurs).
   3) Une activité terminée ou indisponible est sautée (jamais d’attente) ; un point d’insertion déjà dépassé n’est pas rattrapé.
   4) GS terminé : les activités autonomes non terminées restent « à poursuivre », à tour de rôle (progress.gs.suite = la dernière jouée).

   Lot du 18/12/2026 (catalogue, quantité, placement), sans migration :
   5) Catalogue : ACTS = les activités qui ont un branchement sûr dans la boucle GS ; OFF = les autres activités du Zoo, chacune avec la raison
      précise pour laquelle elle n’est pas insérable (affichée à l’enseignant : pas de menu inopérant).
      « phono » (J’entends) : une unité = un son de la progression de l’enseignant qui a l’exercice (E.sounds) ; réussite = progress.phono (la même qu’au CP).
   6) Quantité : ins.n = nombre d’exercices à chaque tour (1 à 4 ; absent = 1). Le tour est fait quand n exercices sont terminés ou qu’il ne reste rien :
      M.loop[clé] = true ; en cours : M.pass[clé] = nombre déjà terminé. M = la progression de l’activité (phono : progress.gs.carte).
   7) Placement manuel (sans diagnostic) : settings.paths.gs.place = { students: { idÉlève: { path: { at, ts }, acts: { act: { k, ts } } } } }
        path.at = étape (groupe de lettres) où « Ma mission » reprend ; acts[act].k = unité où l’activité reprend.
      Rien n’est effacé ni validé : les étapes / unités d’avant sont « sautées » (ni proposées, ni validées) ; celles d’après déjà validées sont
      « à refaire » (leur validation reste dans l’historique). La liste « à refaire » est figée par le Zoo de l’élève quand il reçoit le placement :
      progress.gs.place = { path: { ts, at, redo: { activité: [clés] } }, acts: { act: { ts, k, redo: [unités] } } } ; elle se vide au fil des réussites.
      Tant que le Zoo de l’élève ne l’a pas reçue, l’enseignant la calcule de la même façon (resolve).

   Lot du 18/12/2026 (familles raccordées), sans migration :
   8) GEN = les activités raccordées par leurs vrais lanceurs du Zoo (aucun moteur copié) : « read » Je lis, « write » J’écris, « maths »,
      « listen » J’écoute, « compr » Je comprends, « decomp » Je décompose, « vocab » J’apprends des mots, « tuiles » Tuiles des sons,
      « lettres » Je révise (ancien « Je révise mes lettres » ; depuis le 25/12/2026 série adaptée de gs-revise.js). Leurs unités sont calculées par l’appelant (le Zoo de l’élève et la fiche enseignant, mêmes règles) :
        E.units[act] = [ { k, name, done } ] dans l’ordre ; E.why[act] = pourquoi l’activité n’a rien à proposer (liste vide).
      Une unité se rejoue tant qu’elle n’est pas réussie (comme « J’entends ») ; les tours sont rangés dans progress.gs.carte (loop / pass).
      Réussite : celle du moteur (progress.listen, .dictee, .compr, .decomp, .readOnce, .remed.vocabCompleted) ; Tuiles et révision des lettres
      n’ont pas de réussite durable ailleurs : progress.gs.carte.did = { tuiles: { clé: date }, lettres: { clé: date } }.
      « maths » : une seule unité jamais « faite » (la prochaine étape de la mission de maths, tenue par le Zoo de Calcul et son serveur).
   9) FAMILIES = l’inventaire montré à l’enseignant : pour chaque famille, les entrées raccordées (in) et celles qui restent (out, avec la raison). */
/* Lot du 19/12/2026 (activités GS du cahier « Zoo des savoirs »), sans migration :
   10) CAH = quatre activités de plus, unités calculées par l’appelant comme pour GEN (gs-cahier.js, gs-data.js) : « phonogs » J’entends un son dans un mot
       (les 23 premières étapes de « J’entends », même réussite progress.phono, jamais la 24e), « syll » Je compte les syllabes, « trouve » Je trouve
       le son (ins.from = étape de « J’entends un son dans un mot » à valider avant : 10 par défaut, 0 = tout de suite), « trois » évaluation « Les trois écritures »
       (une unité par groupe de lettres dont les écritures sont validées ; réussite = passation à 100 % : progress.gs.carte.did.trois).
   11) Parcours GS par défaut : un élève SANS liste enregistrée reçoit DEFAULT (les quatre activités) ; dès que l’enseignant modifie le parcours
       de l’élève, sa liste est enregistrée telle quelle (même vide) et gagne. Les listes déjà enregistrées ne changent pas. */
(function (root) {
  "use strict";
  var CAH = ["phonogs", "syll", "trouve", "trois"];
  var GEN = ["read", "write", "maths", "listen", "compr", "decomp", "vocab", "tuiles", "lettres"];
  var ACTS = ["debut", "fin", "phono", "infer", "ductus"].concat(GEN, CAH), MAX = 12, DU_PER = 3, MAXN = 4;
  var INFO = {
    debut: { icon: "🚀", name: "J’entends le début", unit: "palier", units: "paliers" },
    fin: { icon: "🏁", name: "J’entends la fin", unit: "palier", units: "paliers" },
    phono: { icon: "🖼️", name: "J’entends", unit: "son", units: "sons" },
    infer: { icon: "🧠", name: "J’infère", unit: "série", units: "séries" },
    ductus: { icon: "✍️", name: "Je trace la lettre", unit: "lettre", units: "lettres" },
    read: { icon: "📖", name: "Je lis", unit: "lecture", units: "lectures" },
    write: { icon: "✏️", name: "J’écris", unit: "son", units: "sons" },
    maths: { icon: "➕", name: "Maths", unit: "étape", units: "étapes" },
    listen: { icon: "👂", name: "J’écoute", unit: "son", units: "sons" },
    compr: { icon: "🧩", name: "Je comprends", unit: "son", units: "sons" },
    decomp: { icon: "✂️", name: "Je décompose", unit: "son", units: "sons" },
    vocab: { icon: "🗂️", name: "J’apprends des mots", unit: "imagier", units: "imagiers" },
    tuiles: { icon: "🎹", name: "Tuiles des sons", unit: "paire", units: "paires" },
    lettres: { icon: "🔄", name: "Je révise", unit: "révision", units: "révisions" },
    phonogs: { icon: "🖼️", name: "J’entends un son dans un mot", unit: "étape", units: "étapes" },
    syll: { icon: "👏", name: "Je compte les syllabes", unit: "niveau", units: "niveaux" },
    trouve: { icon: "🔎", name: "Je trouve le son", unit: "son", units: "sons" },
    trois: { icon: "📋", name: "Les trois écritures", unit: "groupe de lettres", units: "groupes de lettres", badge: "Évaluation" }
  };
  /* parcours GS par défaut (voir 11) : au départ de chaque étape « Je compte les syllabes » puis « J’entends un son dans un mot » ; à la fin « Je trouve le son »
     (après l’étape 10 de « J’entends un son dans un mot ») puis « Je révise » et l’évaluation « Les trois écritures » (2 par tour : une évaluation ratée ne retarde pas la suivante) */
  var DEFAULT = [
    { id: "d1", act: "syll", at: "prenom", after: "", rep: 1 },
    { id: "d2", act: "phonogs", at: "prenom", after: "", rep: 1 },
    { id: "d3", act: "trouve", at: "prenom", after: "zfin", rep: 1, from: 10 },
    /* 25/12/2026 : « Je révise » à la fin de chaque étape du parcours classique (std) : jamais ajouté à un parcours des lettres personnalisé (listFor) */
    { id: "d5", act: "lettres", at: "prenom", after: "zfin", rep: 1, std: 1 },
    { id: "d4", act: "trois", at: "prenom", after: "zfin", rep: 1, n: 2 }
  ];
  /* ce que l’enseignant lit sous chaque activité raccordée : ce qu’un exercice du tour fait vraiment, et ce qui le fait réussir */
  var HOW = {
    read: { what: "une lecture d’une minute (syllabes, mots ou texte d’un son), une seule fois, comme dans la mission du CP", rule: "Lecture terminée = faite, quel que soit le score ; la fluence reste à mesurer par l’enseignant (« À faire aujourd’hui »)", ok: "Lecture terminée : la lecture suivante au prochain exercice", ko: "Lecture quittée avant la fin : la même lecture reviendra" },
    write: { what: "une dictée du son avec les lettres à toucher (réglages de « J’écris »)", rule: "Son gagné avec la règle habituelle de « J’écris »", ok: "Dictée réussie : le son est écrit", ko: "Dictée pas réussie : le même son reviendra" },
    listen: { what: "une série d’écoute du son (réglages de « J’écoute »)", rule: "Son validé avec le nombre de séries réussies demandé dans « J’écoute »", ok: "Série réussie : une étoile du son ; toutes les étoiles = son validé", ko: "Série pas réussie : le même son reviendra" },
    compr: { what: "des mots à lire seul et à relier à leur image", rule: "Son gagné avec la règle habituelle de « Je comprends » (une erreur permise)", ok: "Série réussie : le son est compris", ko: "Série pas réussie : le même son reviendra" },
    decomp: { what: "deux mots du son à découper en syllabes, en sons puis en lettres", rule: "Son gagné quand ses mots sont décomposés", ok: "Mots décomposés : le son est gagné", ko: "Exercice quitté : le même son reviendra" },
    vocab: { what: "un bloc de six mots d’un imagier (découverte puis test)", rule: "Bloc réussi à 4 sur 6 ; imagier terminé quand tous ses blocs sont réussis", ok: "Bloc réussi : le bloc suivant au prochain exercice", ko: "Bloc pas réussi : le même bloc reviendra" },
    tuiles: { what: "une partie de Tuiles des sons sur deux écritures qui se ressemblent (ni partie de jeu dépensée, ni record)", rule: "Paire gagnée avec 20 bonnes tuiles", ok: "20 bonnes tuiles : la paire est gagnée", ko: "Moins de 20 : la même paire reviendra" },
    lettres: { what: "une série adaptée à l’élève : surtout les lettres et les sons où il s’est trompé, et quelques notions plus anciennes qu’il réussit (rien n’est validé ni retiré dans le parcours)", rule: "Seulement des lettres et des sons déjà travaillés par l’élève ; les résultats sont gardés à part, pour le suivi", ok: "Série terminée : la suite du parcours, quel que soit le score", ko: "Une lettre ou un son raté reviendra en priorité à la prochaine révision ; rien n’est bloqué" },
    phonogs: { what: "les images où l’on entend le son, comme « J’entends » (8 images, mêmes mots, mêmes règles)", rule: "Étape gagnée avec une erreur permise ; 23 étapes, jamais la 24e", ok: "Exercice réussi : l’étape est gagnée (elle le reste pour « J’entends » au CP)", ko: "Exercice pas réussi : la même étape reviendra" },
    syll: { what: "8 mots à écouter un par un (ni texte, ni article, ni découpage) : toucher 1, 2, 3 ou 4 syllabes", rule: "Niveau gagné avec une erreur permise sur 8 mots", ok: "Série réussie : le niveau est gagné", ko: "Série pas réussie : le même niveau reviendra" },
    trouve: { what: "6 mots à écouter : une case par syllabe, toucher la case où l’on entend le son", rule: "Son gagné avec une erreur permise sur 6 mots", ok: "Série réussie : le son est gagné", ko: "Série pas réussie : le même son reviendra" },
    trois: { what: "évaluation : pour chaque lettre du groupe, toucher toutes ses écritures (capitale, script, cursive) parmi des lettres qui se ressemblent", rule: "Évaluation réussie seulement à 100 % : aucune écriture oubliée, aucune lettre en trop ; chaque passation est un nouveau tirage", ok: "100 % : le groupe de lettres est validé dans les trois écritures", ko: "Un oubli ou une lettre en trop : l’évaluation de ce groupe reviendra, avec un autre tirage" },
    maths: { what: "l’élève part dans le Zoo de Calcul, fait la prochaine série de sa mission de maths, puis revient ici", rule: "Une série de maths terminée (réussie ou non) compte pour un exercice ; la réussite est tenue par le Zoo de Calcul", ok: "Série terminée : retour au parcours des lettres", ko: "Rien à jouer en maths ce jour-là : l’activité est sautée jusqu’au lendemain" }
  };
  function gen(act) { return GEN.indexOf(act) >= 0 || CAH.indexOf(act) >= 0; }
  /* inventaire par famille : entrées raccordées au « + » (in = activités de ACTS) et entrées qui restent (out), avec la raison montrée telle quelle */
  var FAMILIES = [
    { id: "read", icon: "📖", name: "Je lis", in: ["read"], out: [
      { name: "Lecture enregistrée pour la médaille", why: "elle demande le mot de passe de l’enseignant et garde le son sur la tablette : elle ne peut pas être lancée seule par le parcours" },
      { name: "Évaluation en direct avec l’enseignant", why: "même raison : elle se fait avec l’adulte" },
      { name: "Entraînement libre (plusieurs essais, étoile)", why: "le parcours lance la lecture en un passage, celle de la mission du CP ; l’entraînement libre reste dans « Ma progression »" } ] },
    { id: "write", icon: "✏️", name: "J’écris", in: ["write"], out: [] },
    { id: "maths", icon: "➕", name: "Maths", in: ["maths"], out: [
      { name: "Choisir une activité de maths précise (nombres GS, tables, Je résous, Je compare, Je place, échecs)", why: "le parcours envoie vers la prochaine étape de la mission de maths ; l’ordre des maths se règle dans la carte Maths de la fiche" },
      { name: "Placement manuel dans les maths", why: "la progression des maths est tenue par le serveur du Zoo de Calcul : la déplacer d’ici demanderait un changement de la base" },
      { name: "Élève sans accès au Zoo de Calcul", why: "l’activité est alors sautée (le parcours n’attend jamais) : l’accès se donne dans Administration" } ] },
    { id: "listen", icon: "👂", name: "J’écoute", in: ["listen"], out: [] },
    { id: "compr", icon: "🧩", name: "Je comprends", in: ["compr"], out: [] },
    { id: "decomp", icon: "✂️", name: "Je décompose", in: ["decomp"], out: [] },
    { id: "vocab", icon: "🗂️", name: "J’apprends des mots", in: ["vocab"], out: [
      { name: "Imagiers donnés à toute la classe (file de la classe)", why: "l’accueil GS ne les propose pas ; le parcours suit la « Progression du vocabulaire » de l’enseignant" },
      { name: "Révisions espacées d’un imagier", why: "elles restent des suggestions dans « À faire aujourd’hui »" } ] },
    { id: "tuiles", icon: "🎹", name: "Tuiles des sons", in: ["tuiles"], out: [
      { name: "Tuiles du d et Tuiles du é de la salle de jeux", why: "ce sont des jeux (partie dépensée, record) : ils restent dans la salle de jeux" } ] },
    { id: "lettres", icon: "🔤", name: "Activités des lettres GS", in: ["lettres"], out: [
      { name: "Les six activités des lettres (capitales, scriptes, cursives, associations, ordre…)", why: "elles sont déjà les étapes de la boucle : le « + » ajoute seulement « Je révise », une série adaptée sur ce que l’élève a déjà travaillé" },
      { name: "Le défi des lettres et la comptine", why: "ce sont des étapes uniques du début du parcours, pas des activités à répéter" } ] }
  ];
  var OFF = [];   /* gardé pour les anciens appels : plus aucune famille n’est exclue en bloc (voir FAMILIES) */
  function isObj(v) { return !!v && typeof v === "object" && !Array.isArray(v); }
  function gidOK(g) { return g === "prenom" || g === "fin" || /^g[1-9][0-9]?$/.test(g || ""); }
  function insClean(x) {
    if (!isObj(x) || ACTS.indexOf(x.act) < 0 || !/^[a-z0-9]{2,5}$/.test(x.id || "") || !gidOK(x.at)) return null;
    var o = { id: x.id, act: x.act, at: x.at, after: typeof x.after === "string" && /^[a-z]{1,12}$/.test(x.after) ? x.after : "", rep: x.rep === 1 || x.rep === 2 ? x.rep : 0 };
    if (x.act === "ductus") o.mode = x.mode === "complet" ? "complet" : "etape";
    var n = Math.floor(Number(x.n)); if (n >= 2 && n <= MAXN && !(x.act === "ductus" && o.mode === "etape")) o.n = n;
    if (x.act === "trouve") { var f = Math.floor(Number(x.from)); o.from = f >= 0 && f <= 23 ? f : 10; }
    /* série réglée dans une étape du Catalogue (gs-data.js › SERIE) : nombre de mots (ou d’images) et bonnes réponses exigées */
    var w = Math.floor(Number(x.words)), g = Math.floor(Number(x.good));
    if ((x.act === "syll" || x.act === "phonogs" || x.act === "trouve" || x.act === "lettres") && w >= 4 && w <= 12 && g >= 1 && g <= w) { o.words = w; o.good = g; }
    if (x.std === 1) o.std = 1;   /* ajout du parcours classique (voir DEFAULT) */
    return o;
  }
  function listClean(a) {
    var out = [], seen = {};
    (Array.isArray(a) ? a : []).forEach(function (x) { var o = insClean(x); if (o && !seen[o.id] && out.length < MAX) { seen[o.id] = 1; out.push(o); } });
    return out;
  }
  function clean(raw) {
    var out = { students: {} }, src = isObj(raw) && isObj(raw.students) ? raw.students : {};
    /* une liste vide enregistrée est gardée : l’enseignant a retiré toutes les activités (sinon le parcours par défaut reviendrait) */
    Object.keys(src).slice(0, 400).forEach(function (id) { if (Array.isArray(src[id])) out.students[id] = listClean(src[id]); });
    return out;
  }
  /* personnalisé = une liste est enregistrée pour cet élève (même vide) ; sinon il suit le parcours GS par défaut */
  function custom(inserts, sid) { return isObj(inserts) && isObj(inserts.students) && Array.isArray(inserts.students[sid]); }
  /* perso = l’élève (ou sa classe) a un parcours des lettres personnalisé : les ajouts réservés au parcours classique (std) n’y entrent pas */
  function listFor(inserts, sid, perso) { return custom(inserts, sid) ? listClean(inserts.students[sid]) : listClean(DEFAULT).filter(function (x) { return !(perso && x.std); }); }
  /* ----- placement manuel ----- */
  function unitOK(k) { return typeof k === "string" && /^[a-zA-Z0-9àâçéèêëîïôöûùüœ_:\-]{1,40}$/.test(k); }
  function tsOK(t) { return typeof t === "number" && isFinite(t) && t > 0; }
  function placeOne(x) {
    var o = {};
    if (!isObj(x)) return null;
    if (isObj(x.path) && gidOK(x.path.at) && tsOK(x.path.ts)) o.path = { at: x.path.at, ts: x.path.ts };
    if (isObj(x.acts)) ACTS.forEach(function (a) { var v = x.acts[a]; if (isObj(v) && unitOK(v.k) && tsOK(v.ts)) { o.acts = o.acts || {}; o.acts[a] = { k: v.k, ts: v.ts }; } });
    return o.path || o.acts ? o : null;
  }
  function placeClean(raw) {
    var out = { students: {} }, src = isObj(raw) && isObj(raw.students) ? raw.students : {};
    Object.keys(src).slice(0, 400).forEach(function (id) { var o = placeOne(src[id]); if (o) out.students[id] = o; });
    return out;
  }
  function placeFor(place, sid) { return placeOne(isObj(place) && isObj(place.students) ? place.students[sid] : null); }
  /* ce que le Zoo de l’élève garde : la liste « à refaire » figée à la réception du placement */
  function keysClean(a, max) { var out = []; (Array.isArray(a) ? a : []).forEach(function (k) { if (unitOK(k) && out.indexOf(k) < 0 && out.length < max) out.push(k); }); return out; }
  function ackClean(x) {
    var o = {};
    if (!isObj(x)) return o;
    if (isObj(x.path) && gidOK(x.path.at) && tsOK(x.path.ts)) {
      var redo = {}; if (isObj(x.path.redo)) Object.keys(x.path.redo).slice(0, 12).forEach(function (c) { var l = /^[a-z]{1,12}$/.test(c) ? keysClean(x.path.redo[c], 80) : []; if (l.length) redo[c] = l; });
      o.path = { at: x.path.at, ts: x.path.ts, redo: redo };
    }
    if (isObj(x.acts)) ACTS.forEach(function (a) { var v = x.acts[a]; if (isObj(v) && unitOK(v.k) && tsOK(v.ts)) { o.acts = o.acts || {}; o.acts[a] = { k: v.k, ts: v.ts, redo: keysClean(v.redo, 200) }; } });
    return o;
  }
  /* étapes déjà validées à partir de « at » : elles seront à refaire (null = l’étape n’existe pas dans le parcours de l’élève) */
  function pathRedo(items, st, at) {
    var ids = [], out = {};
    (items || []).forEach(function (it) { if (ids.indexOf(it.step.groupId) < 0) ids.push(it.step.groupId); });
    var i0 = ids.indexOf(at); if (i0 < 0) return null;
    (items || []).forEach(function (it) {
      if (ids.indexOf(it.step.groupId) >= i0 && st && st[it.comp] && st[it.comp].val && st[it.comp].val[it.step.key]) (out[it.comp] = out[it.comp] || []).push(it.step.key);
    });
    return out;
  }
  function unitRedo(act, k, P, cfg, E) {
    var pal = paliers(act, P, cfg, E, { k: k, redo: [] }), out = [];
    if (!pal.placed) return null;
    pal.list.forEach(function (q, i) { if (i >= pal.from && q.done) out.push(q.k); });
    return out;
  }
  /* placement effectif : celui de l’enseignant (tp) avec la liste « à refaire » de l’élève (ack) si elle correspond, sinon calculée maintenant.
     Renvoie { path: { at, ts, redo } | null, acts: { act: { k, ts, redo } } } ; un placement sur une étape ou une unité qui n’existe plus est ignoré. */
  function resolve(tp, ack, items, st, P, cfg, E) {
    var out = { path: null, acts: {} };
    tp = placeOne(tp); ack = ackClean(ack);
    if (!tp) return out;
    if (tp.path) {
      var fresh = pathRedo(items, st, tp.path.at);
      if (fresh) out.path = { at: tp.path.at, ts: tp.path.ts, redo: ack.path && ack.path.ts === tp.path.ts ? ack.path.redo : fresh };
    }
    if (tp.acts) Object.keys(tp.acts).forEach(function (a) {
      var v = tp.acts[a], k = ack.acts && ack.acts[a], r = unitRedo(a, v.k, P, cfg, E);
      if (r) out.acts[a] = { k: v.k, ts: v.ts, redo: k && k.ts === v.ts ? k.redo : r };
    });
    return out;
  }
  /* ce que le Zoo de l’élève doit garder pour ce placement (figé une fois) ; changed = il faut enregistrer */
  function sync(tp, ack, items, st, P, cfg, E) {
    /* une liste gardée n’est jamais effacée ici (réglages pas reçus, placement retiré) : elle est seulement remplacée par un placement plus récent */
    var R = resolve(tp, ack, items, st, P, cfg, E), old = ackClean(ack), next = ackClean(ack);
    if (R.path) next.path = { at: R.path.at, ts: R.path.ts, redo: R.path.redo };
    Object.keys(R.acts).forEach(function (a) { next.acts = next.acts || {}; next.acts[a] = { k: R.acts[a].k, ts: R.acts[a].ts, redo: R.acts[a].redo }; });
    return { place: next, changed: JSON.stringify(next) !== JSON.stringify(old) };
  }
  /* parcours des lettres vu par la mission : étapes d’avant le placement retirées, validations « à refaire » masquées (l’état réel n’est pas touché) */
  function pathView(items, st, rp) {
    if (!rp) return { items: items, st: st, placed: false };
    var ids = [], view = {}, redo = rp.redo || {};
    (items || []).forEach(function (it) { if (ids.indexOf(it.step.groupId) < 0) ids.push(it.step.groupId); });
    var i0 = ids.indexOf(rp.at); if (i0 < 0) return { items: items, st: st, placed: false };
    Object.keys(st || {}).forEach(function (c) {
      var s = st[c], val = {}; Object.keys(s.val || {}).forEach(function (k) { if (!(redo[c] && redo[c].indexOf(k) >= 0)) val[k] = s.val[k]; });
      view[c] = { i: s.i, ok: s.ok, ko: s.ko, aid: s.aid, val: val };
    });
    return { items: items.filter(function (it) { return ids.indexOf(it.step.groupId) >= i0; }), st: view, placed: true };
  }
  /* après une série jouée sur la vue : reporte les compteurs et les nouvelles validations dans l’état réel ; une étape « à refaire » revalidée
     sort de la liste (sa première validation garde sa date). Renvoie vrai si la liste a changé. */
  function pathCommit(real, view, comp, ackPath) {
    var r = real[comp], v = view[comp], changed = false;
    if (!r || !v || r === v) return false;
    r.i = v.i; r.ok = v.ok; r.ko = v.ko; r.aid = v.aid;
    Object.keys(v.val).forEach(function (k) {
      if (r.val[k] == null) r.val[k] = v.val[k];
      var l = ackPath && ackPath.redo && ackPath.redo[comp], j = l ? l.indexOf(k) : -1;
      if (j >= 0) { l.splice(j, 1); if (!l.length) delete ackPath.redo[comp]; changed = true; }
    });
    return changed;
  }
  /* une unité « à refaire » vient d’être rejouée : elle sort de la liste */
  function unitCommit(ack, act, unit) {
    var a = ack && ack.acts && ack.acts[act], j = a && Array.isArray(a.redo) ? a.redo.indexOf(unit) : -1;
    if (j < 0) return false;
    a.redo.splice(j, 1); return true;
  }
  /* progression où est rangé le tour d’une activité (loop / pass) */
  function passM(act, P) { P = P || {}; return act === "infer" ? P.infer : act === "ductus" ? P.ductus : act === "phono" || gen(act) ? P.carte : (P.xact && P.xact[act]); }
  /* « Je révise mes lettres » : une unité par palier de lettres DÉJÀ validé du parcours de l’élève, dans l’ordre du parcours ;
     faite = révision réussie (did = progress.gs.carte.did.lettres). La liste grandit avec les validations. */
  function lettresUnits(items, st, COMP, did) {
    var out = [];
    (items || []).forEach(function (it) {
      if (!(st && st[it.comp] && st[it.comp].val && st[it.comp].val[it.step.key])) return;
      var k = it.comp + ":" + it.step.key;
      if (unitOK(k)) out.push({ k: k, name: ((COMP && COMP[it.comp] && (COMP[it.comp].court || COMP[it.comp].nom)) || it.comp) + " · " + (it.step.targets || []).join(" "), done: !!(did && did[k]) });
    });
    return out;
  }
  /* « Les trois écritures » : une unité par groupe de lettres dont toutes les activités « nom des lettres » et « associations » du parcours de l’élève
     sont validées (fin de palier) ; writings = écritures travaillées par l’élève (au moins deux) ; faite = passation réussie à 100 % (did). */
  function troisUnits(items, st, D, did) {
    var out = [], by = {}, ids = [];
    if (!D || !D.evalWritings) return out;
    (items || []).forEach(function (it) {
      var id = it.step.groupId, g = by[id]; if (!g) { g = by[id] = { id: id, n: it.step.group, comps: [], letters: [], all: true }; ids.push(id); }
      var K = D.COMP[it.comp]; if (!K || K.act === "ordre") return;
      if (g.comps.indexOf(it.comp) < 0) g.comps.push(it.comp);
      (it.step.targets || []).forEach(function (L) { if (g.letters.indexOf(L) < 0) g.letters.push(L); });
      if (!(st && st[it.comp] && st[it.comp].val && st[it.comp].val[it.step.key])) g.all = false;
    });
    ids.forEach(function (id) {
      var g = by[id], W = D.evalWritings(g.comps);
      if (g.all && W.length >= 2 && g.letters.length && unitOK(id)) out.push({ k: id, name: "lettres " + g.letters.join(" "), done: !!(did && did[id]), letters: g.letters.slice(), writings: W });
    });
    return out;
  }
  function newId(list) {
    var id, n = 0;
    do { id = "x" + Math.floor(Math.random() * 46656).toString(36); n++; } while (n < 50 && (list || []).some(function (x) { return x.id === id; }));
    return id;
  }
  /* autonome = l’activité a sa propre progression, qui peut continuer après GS (Ductus « lettres de l’étape » suit l’étape : pas autonome) */
  function auto(ins) { return ins.act === "maths" || ins.act === "lettres" ? false : ins.act !== "ductus" || ins.mode === "complet"; }   /* maths et révision des lettres : pas de fin propre, jamais « à poursuivre » */
  function keyOf(ins, gid) { return "gs:" + gid + ":" + ins.id; }
  /* Paliers réellement définis d’une activité et où en est l’élève. P = { xact, infer, ductus } (progression), cfg = { xact } (niveaux éteints),
     E = { exo: ZooExo, infer: ZooInfer, ductus: ZooDuctus } ; ready = faux si le moteur ou son contenu manque (activité indisponible). */
  function paliers(act, P, cfg, E, pl) {
    var out = { act: act, list: [], done: 0, total: 0, next: -1, ready: false, from: 0, placed: false, left: 0 }, i;
    P = P || {}; E = E || {};
    if (act === "debut" || act === "fin") {
      var X = E.exo;
      if (!X || !X.XACTS || !X.XACTS[act]) return out;
      var off = ((cfg && cfg.xact && cfg.xact[act]) || {}).off || [], lv = ((P.xact && P.xact[act]) || {}).lv || {};
      X.XACTS[act].levels.forEach(function (L, n) { if (off.indexOf(L.k) < 0) out.list.push({ k: L.k, name: L.name, done: !!lv[L.k], lvl: n }); });
    } else if (act === "infer") {
      var I = E.infer;
      if (!I || !I.ITEMS || !I.ITEMS.length) return out;
      /* carte commune (ZooInfer.card, progressions.js) : done d’une série = terminée (écoutée) ; won = réussie. Le compteur affiché compte les réussies. */
      var res = (P.infer && P.infer.res) || {}, per = I.PER || 3, heard = I.ITEMS.filter(function (x) { return res[x.id] != null; }).length;
      var total = Math.ceil(I.ITEMS.length / per), done = heard >= I.ITEMS.length ? total : Math.floor(heard / per), cd = I.card ? I.card(P.infer) : null;
      if (pl && I.serie) {
        /* avec un placement, les séries sont lues à leur place fixe (ZooInfer.serie) : une série est faite quand tous ses textes sont écoutés */
        var won = 0;
        for (i = 0; i < total; i++) {
          var ids = I.serie(i), hd = ids.filter(function (id) { return res[id] != null; }), w = hd.length > 0 && hd.filter(function (id) { return res[id] === 1; }).length * 2 >= hd.length;
          out.list.push({ k: "s" + (i + 1), name: "Série " + (i + 1) + " (" + per + " histoires ou phrases à écouter)", done: hd.length >= ids.length, won: hd.length >= ids.length && w });
          if (hd.length >= ids.length && w) won++;
        }
        out.won = won;
      } else {
        for (i = 0; i < total; i++) out.list.push({ k: "s" + (i + 1), name: "Série " + (i + 1) + " (" + per + " histoires ou phrases à écouter)", done: i < done, won: cd ? !!cd.list[i].won : i < done });
        out.won = cd ? cd.done : done;
      }
    } else if (act === "ductus") {
      var U = E.ductus;
      if (!U || !U.letters) return out;
      var dn = (P.ductus && P.ductus.done) || {};
      U.letters().forEach(function (ch) { out.list.push({ k: ch, name: "Lettre " + ch, done: !!dn[ch] }); });
    } else if (act === "phono") {
      /* un son = une unité ; réussite lue dans progress.phono (la même qu’au CP : rien n’est compté deux fois) */
      var snd = E.sounds || [], ph = P.phono || {}, pd = ph.done || {}, pp = ph.passes || {};
      snd.forEach(function (s0) { if (s0 && unitOK(s0.id)) out.list.push({ k: s0.id, name: "Son « " + (s0.label || s0.id) + " »", done: !!pd[s0.id] || (pp[s0.id] || 0) >= 1 }); });
    } else if (gen(act)) {
      /* familles raccordées : unités calculées par l’appelant avec les règles du moteur (voir 8) */
      var un = (E.units && E.units[act]) || [];
      un.forEach(function (u0) { if (u0 && unitOK(u0.k)) out.list.push({ k: u0.k, name: String(u0.name || u0.k), done: !!u0.done }); });
      if (!out.list.length && E.why && E.why[act]) out.why = String(E.why[act]);
    } else return out;
    out.total = out.list.length; out.ready = out.total > 0;
    var redo = pl && Array.isArray(pl.redo) ? pl.redo : [];
    if (pl) for (i = 0; i < out.list.length; i++) if (out.list[i].k === pl.k) { out.from = i; out.placed = true; }
    if (!out.placed) redo = [];
    for (i = 0; i < out.list.length; i++) {
      var q = out.list[i];
      if (q.done) out.done++;
      if (i < out.from) { if (!q.done) q.skip = true; continue; }
      if (q.done && redo.indexOf(q.k) >= 0) q.redo = true;
      if (!q.done || q.redo) { out.left++; if (out.next < 0) out.next = i; }
    }
    out.seen = out.done;   /* unités terminées (position) ; done = unités validées (J’infère : séries réussies) */
    if (out.won != null) out.done = out.won;
    return out;
  }
  /* Étapes (groupes de lettres) du parcours de l’élève, d’après ses paliers de lettres (ZooGSData.path déjà filtré par son plan). */
  function groupsOf(items) {
    var out = [], by = {};
    (items || []).forEach(function (it) {
      var id = it.step.groupId, g = by[id];
      if (!g) { g = by[id] = { id: id, n: it.step.group, comps: [], items: [], letters: [] }; out.push(g); }
      if (g.comps.indexOf(it.comp) < 0) g.comps.push(it.comp);
      g.items.push(it);
      (it.step.targets || []).forEach(function (L) { if (g.letters.indexOf(L) < 0) g.letters.push(L); });
    });
    return out;
  }
  function applies(ins, ids, gid) {
    var i0 = ids.indexOf(ins.at), i = ids.indexOf(gid);
    if (i < 0) return false;
    if (ins.not && ins.not.indexOf(gid) >= 0) return false;   /* étape réglée dans le Catalogue : sa propre liste d’activités remplace ici l’insertion répétée (gs-data.js › etapeList) */
    if (!ins.rep) return ins.at === gid;
    if (i0 < 0) i0 = 0;   /* l’étape de départ n’existe plus (groupes modifiés) : la répétition part de la première étape */
    return i >= i0 && (ins.rep === 1 || (i - i0) % 2 === 0);
  }
  /* Boucle d’une étape : les activités des lettres dans l’ordre, avec les insertions à leur place (ancre absente de cette étape = à la fin). */
  function loopOf(group, list, ids) {
    var mine = (list || []).filter(function (x) { return applies(x, ids, group.id); }), out = [];
    function put(anchor) { mine.forEach(function (x) { if ((x.after || "") === anchor) out.push({ t: "ins", ins: x }); }); }
    put("");
    group.comps.forEach(function (c) { out.push({ t: "comp", comp: c }); put(c); });
    mine.forEach(function (x) { if (x.after && group.comps.indexOf(x.after) < 0) out.push({ t: "ins", ins: x }); });
    return out;
  }
  /* État d’une insertion à une étape : « done » (passage fait), « skip » (rien à jouer : why), « todo » (pal = palier à jouer, letters pour Ductus). */
  function insState(ins, gid, letters, P, cfg, E, RP) {
    var key = keyOf(ins, gid), out = { st: "todo", key: key };
    P = P || {};
    if (ins.act === "ductus" && ins.mode !== "complet") {
      var U = E && E.ductus, dn = (P.ductus && P.ductus.done) || {};
      if (!U || !U.has) { out.st = "skip"; out.why = "activité indisponible pour le moment"; return out; }
      var all = (letters || []).map(function (L) { return String(L).toLowerCase(); }).filter(function (ch) { return U.has(ch); }), left = all.filter(function (ch) { return !dn[ch]; });
      if (!all.length) { out.st = "skip"; out.why = "aucune lettre à tracer à cette étape"; return out; }
      if (!left.length) { out.st = "done"; return out; }
      out.letters = left.slice(0, DU_PER); out.more = left.length - out.letters.length;
      return out;
    }
    var M = passM(ins.act, P) || {}, loop = M.loop;
    if (loop && loop[key]) { out.st = "done"; return out; }
    var pal = paliers(ins.act, P, cfg, E, RP && RP.acts ? RP.acts[ins.act] : null);
    if (!pal.ready) { out.st = "skip"; out.why = pal.why || "activité indisponible pour le moment"; return out; }
    if (pal.next < 0) { out.st = "skip"; out.why = "activité terminée (" + pal.seen + " sur " + pal.total + ")"; return out; }
    var g = gateWhy(ins, E); if (g) { out.st = "skip"; out.why = g; out.gate = true; return out; }
    out.pal = pal;
    /* quantité : exercices déjà terminés à ce tour, et combien il en faut en tout (moins s’il ne reste pas assez d’unités) */
    out.count = Math.max(0, Math.floor(Number(M.pass && M.pass[key]) || 0));
    out.need = Math.max(out.count + 1, Math.min(ins.n || 1, out.count + pal.left));
    if (ins.act === "ductus") out.letters = [pal.list[pal.next].k];
    return out;
  }
  /* « Je trouve le son » : fermé tant que l’étape ins.from de « J’entends un son dans un mot » n’est pas validée (E.gate = règle de gs-cahier.js) */
  function gateWhy(ins, E) {
    if (!ins || ins.act !== "trouve" || !ins.from || !E || typeof E.gate !== "function") return "";
    return E.gate(ins.from, (E.units && E.units.phonogs) || []) || "";
  }
  /* Chemin réel de l’élève : seq = paliers des lettres et insertions dans l’ordre ; cur = ce qu’il fera maintenant (-1 = tout est fait).
     Une insertion placée avant un palier déjà validé est « dépassée » : pas de retour en arrière. */
  function route(items, st, list, P, cfg, E, RP) {
    var groups = groupsOf(items), ids = groups.map(function (g) { return g.id; }), seq = [], i, later = false, cur = -1;
    var at = RP && RP.path ? ids.indexOf(RP.path.at) : -1, redo = at >= 0 ? (RP.path.redo || {}) : {};
    groups.forEach(function (g, gi) {
      g.loop = loopOf(g, list, ids);
      g.skip = at >= 0 && gi < at; g.again = 0;
      g.loop.forEach(function (n) {
        if (n.t === "comp") g.items.forEach(function (it) {
          if (it.comp !== n.comp) return;
          var val = !!(st && st[it.comp] && st[it.comp].val && st[it.comp].val[it.step.key]), again = !g.skip && val && !!redo[it.comp] && redo[it.comp].indexOf(it.step.key) >= 0;
          if (again) g.again++;
          /* done = rien à faire ici pour la mission (validé, ou étape sautée par le placement) ; val = validation réelle (historique) */
          seq.push({ t: "item", gid: g.id, item: it, done: g.skip || (val && !again), val: val, skip: g.skip, again: again });
        });
        else { n.s = insState(n.ins, g.id, g.letters, P, cfg, E, RP); seq.push({ t: "ins", gid: g.id, ins: n.ins, s: n.s, node: n, skip: g.skip }); }
      });
    });
    for (i = seq.length - 1; i >= 0; i--) { if (seq[i].t === "item") later = later || (seq[i].done && !seq[i].skip); else { seq[i].passed = later || !!seq[i].skip; seq[i].node.passed = seq[i].passed; } }
    for (i = 0; i < seq.length && cur < 0; i++) if (seq[i].t === "item" ? !seq[i].done : (seq[i].s.st === "todo" && !seq[i].passed)) cur = i;
    groups.forEach(function (g) {
      g.total = g.items.length; g.done = 0;
      g.items.forEach(function (it) { if (st && st[it.comp] && st[it.comp].val && st[it.comp].val[it.step.key]) g.done++; });
    });
    return { groups: groups, seq: seq, cur: cur, gid: cur >= 0 ? seq[cur].gid : null, at: at >= 0 ? ids[at] : null };
  }
  /* GS terminé : activités autonomes de l’élève encore à poursuivre, à tour de rôle (celle qui suit la dernière jouée passe en premier). */
  function suite(list, P, cfg, E, last, RP) {
    var order = [], out = [];
    (list || []).forEach(function (x) { if (auto(x) && order.indexOf(x.act) < 0) order.push(x.act); });
    var k = order.indexOf(last);
    if (k >= 0) order = order.slice(k + 1).concat(order.slice(0, k + 1));
    order.forEach(function (act) {
      var pal = paliers(act, P, cfg, E, RP && RP.acts ? RP.acts[act] : null), shut = (list || []).filter(function (x) { return x.act === act; }).every(function (x) { return !!gateWhy(x, E); });
      if (pal.ready && pal.next >= 0 && !shut) out.push({ act: act, pal: pal, letters: act === "ductus" ? [pal.list[pal.next].k] : null });
    });
    return out;
  }
  function nth(n) { return n === 1 ? "1er" : n + "e"; }
  function pl(n, a, b) { return n + " " + (n > 1 ? b : a); }
  /* « Ce que cet élève verra ensuite » : les n prochaines choses, calculées avec les mêmes règles que le Zoo de l’élève.
     env = { D: ZooGSData, gcfg: réglages GS, st: état des lettres, P, cfg, E, list, last, first: texte d’une étape préalable (défi, comptine) } */
  function ahead(R, n, env) {
    var out = [], D = env.D, count = 0, seenComp = {}, k = {}, i, x;
    if (env.first) out.push({ icon: "🔤", title: env.first, pre: true });
    for (i = 0; i < R.seq.length; i++) {   /* palier en cours de chaque activité des lettres = son premier palier non validé */
      x = R.seq[i];
      if (x.t === "item" && !x.done && !seenComp[x.item.comp]) seenComp[x.item.comp] = x.item.step.key;
    }
    for (i = Math.max(R.cur, 0); R.cur >= 0 && i < R.seq.length && count < n; i++) {
      x = R.seq[i];
      if (x.t === "item") {
        if (x.done) continue;
        var c = x.item.comp, K = D.COMP[c], cf = env.gcfg[c], s = (env.st && env.st[c]) || {}, curOf = seenComp[c] === x.item.step.key, need = Math.max(1, cf.series - (curOf ? (s.ok || 0) : 0));
        out.push({ icon: "🔤", title: K.nom, gid: x.gid, comp: c, detail: x.item.step.targets.join(" ") + " · " + (K.act === "ordre" ? x.item.step.n + " lettres à ranger" : x.item.step.n + " choix"),
          rule: "Validé après " + pl(need, "série réussie", "séries réussies d’affilée") + " (" + cf.seuil + " % de bonnes réponses, sans aide)" + (need < cf.series ? " : " + pl(cf.series - need, "série déjà réussie", "séries déjà réussies") : ""),
          branches: [curOf && s.aid ? "Aide activée : une série aidée réussie fait revenir au niveau normal, sans valider" : "Série ratée : il rejoue cette activité ; deux séries ratées de suite activent l’aide"] });
        count++;
      } else {
        if (x.s.st === "done" || x.passed) continue;
        var I = INFO[x.ins.act], line = { icon: I.icon, title: I.name, gid: x.gid, ins: x.ins.id, act: x.ins.act };
        if (x.s.st === "skip") { line.skip = true; line.detail = "sautée : " + x.s.why; out.push(line); continue; }
        if (x.ins.act === "ductus" && x.ins.mode !== "complet") {
          line.detail = (x.s.letters.length > 1 ? "lettres " : "lettre ") + x.s.letters.join(", ") + " en écriture attachée" + (x.s.more ? " (puis " + pl(x.s.more, "autre lettre", "autres lettres") + " de l’étape)" : "");
          line.branches = ["Pas d’échec : après trois essais ratés, le modèle est remontré"];
        } else {
          var pal = x.s.pal, a = x.ins.act, ahead0 = k[a] || 0, fixed = a === "infer" || a === "ductus", todo = x.s.need - x.s.count;
          /* unités encore à jouer, dans l’ordre (après un placement elles ne se suivent pas forcément) */
          var up = []; pal.list.forEach(function (q0, j) { if (j >= pal.from && (!q0.done || q0.redo)) up.push(j); });
          k[a] = ahead0 + (fixed ? todo : a === "phono" || gen(a) ? 0 : 1);
          if (fixed && ahead0 >= up.length) { line.skip = true; line.detail = "sautée : activité terminée avant ce passage"; out.push(line); continue; }
          var u0 = up[fixed ? ahead0 : 0], num = u0 + 1, uN = fixed ? up[Math.min(up.length, ahead0 + todo) - 1] : u0;
          if (fixed) line.detail = (uN > u0 ? I.units + " " + num + " à " + (uN + 1) : I.unit + " " + num) + " sur " + pal.total + (a === "ductus" ? " : " + (uN > u0 ? "lettres " + pal.list.slice(u0, uN + 1).map(function (q0) { return q0.k; }).join(", ") : "lettre " + pal.list[u0].k) : "");
          else if (a === "maths") line.detail = HOW.maths.what;
          else if (gen(a)) line.detail = I.unit + " " + num + " sur " + pal.total + " : " + pal.list[u0].name + " · " + HOW[a].what;
          else if (a === "phono") line.detail = "son " + num + " sur " + pal.total + " : « " + pal.list[u0].name.replace(/^Son « | »$/g, "") + " »";
          else line.detail = "palier " + num + " sur " + pal.total + " : " + pal.list[u0].name + (ahead0 ? " (ou le palier suivant si celui-ci est réussi avant)" : "");
          if (pal.list[u0].redo) line.detail += " (à refaire : placement)";
          if (x.s.need > 1) line.rule0 = (x.s.count ? "exercice " + (x.s.count + 1) + " sur " + x.s.need : pl(x.s.need, "exercice", "exercices")) + " à ce tour";
          if (a === "infer") line.branches = ["Pas d’échec : chaque histoire écoutée compte, puis le parcours GS continue"];
          else if (a === "ductus") line.branches = ["Pas d’échec : après trois essais ratés, le modèle est remontré"];
          else if (gen(a)) { line.rule = HOW[a].rule; if (line.rule0) { line.rule = line.rule0 + " · " + line.rule; line.rule0 = null; } line.branches = [HOW[a].ok, HOW[a].ko, "Dans les deux cas, le parcours GS continue : il n’attend jamais cette activité"]; }
          else if (a === "phono") line.branches = ["Exercice réussi (une erreur permise) : le son est gagné", "Exercice pas réussi : le même son reviendra au prochain tour", "Dans les deux cas, le parcours GS continue : il n’attend jamais cette activité"];
          else {
            var rule = env.E && env.E.exo && env.E.exo.xaRule ? env.E.exo.xaRule(a, pal.list[pal.next].lvl, env.cfg && env.cfg.xact) : null;
            if (rule) line.rule = pl(rule.n, "question", "questions") + ", " + pl(rule.err, "erreur permise", "erreurs permises");
            if (line.rule0) { line.rule = line.rule0 + " · " + line.rule; line.rule0 = null; }
            line.branches = ["Série réussie : palier " + num + " gagné", "Série pas réussie : le palier " + num + " reviendra au prochain passage", "Dans les deux cas, le parcours GS continue : il n’attend jamais cette activité"];
          }
          if (line.rule0) { line.rule = line.rule0; }
        }
        out.push(line); count++;
      }
    }
    if (count < n) {
      var S = suite(env.list, env.P, env.cfg, env.E, env.last, env.RP);
      out.push({ icon: "🎉", title: "Parcours GS terminé", end: true, detail: S.length ? "puis « À poursuivre », à tour de rôle : " + S.map(function (o) { return INFO[o.act].icon + " " + INFO[o.act].name + " (" + INFO[o.act].unit + " " + (o.pal.next + 1) + " sur " + o.pal.total + ")"; }).join(", ") + ". Le parcours GS n’est pas rouvert." : "entraînement libre avec les lettres" });
    }
    return out;
  }
  var api = { CAH: CAH, DEFAULT: DEFAULT, custom: custom, gateWhy: gateWhy, troisUnits: troisUnits, ACTS: ACTS, GEN: GEN, gen: gen, HOW: HOW, FAMILIES: FAMILIES, INFO: INFO, OFF: OFF, MAX: MAX, MAXN: MAXN, DU_PER: DU_PER, placeClean: placeClean, placeFor: placeFor, ackClean: ackClean, pathRedo: pathRedo, unitRedo: unitRedo,
    resolve: resolve, sync: sync, pathView: pathView, pathCommit: pathCommit, unitCommit: unitCommit, passM: passM, lettresUnits: lettresUnits, insClean: insClean, listClean: listClean, clean: clean, listFor: listFor, newId: newId, auto: auto, keyOf: keyOf,
    paliers: paliers, groupsOf: groupsOf, applies: applies, loopOf: loopOf, insState: insState, route: route, suite: suite, ahead: ahead, nth: nth };
  root.ZooGSCarte = api;
})(typeof window === "undefined" ? module.exports : window);
