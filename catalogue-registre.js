/* Registre du Catalogue enseignant (A2, lecture seule) : DONNÉES SEULEMENT.
   Aucun accès au réseau, au stockage, au DOM ni aux moteurs du Zoo : le fichier se charge aussi sous Node (tools/test_catalogue.js).
   Contenu = l’arbre de la maquette « Zoo-Catalogue » (modules → rubriques → étapes → activités), recopié sans rien tronquer,
   plus l’identité STABLE de chaque activité et ses références par espace (lecture / gs / calcul).
   Règles de fond :
   - une activité = un identifiant stable (« lec.phono », « cal.compare »…), jamais le titre affiché ;
   - les références pointent vers les clés réelles de chaque espace : ZooExo (lecture), gs-carte / gs-data (gs), CalcEngine (calcul) ;
   - les paires qui se ressemblent restent SÉPARÉES : « Je décompose » un mot (lec.decomp) ≠ « Je décompose un nombre » (cal.dizaines) ;
     « Je compare des nombres » (cal.compare) ≠ « Je compare deux collections » (gs.collections) ; « Je range les lettres dans l’ordre » (COMP, alphabet)
     ≠ « Je range les nombres dans l’ordre » (CCOMP, nombres) ; « Je comprends » (lec.compr) ≠ « Je compare » ;
   - « À venir » et « En veille » ne sont qu’un affichage : le registre ne retire rien d’aucun parcours (« Je place » reste dans CalcEngine.PATH_EXTRA). */
(function (root) {
  "use strict";
  var FUT = "future", PAU = "paused";
  var SPACES = { lecture: "Lecture", gs: "GS", calcul: "Calcul" };

  /* ---------- identité des activités ---------- */
  var ACTIVITIES = {};
  var BY_TITLE = {};
  /* refs : { espace: ["clé réelle", …] } ; kind : exercise | evaluation | diagnostic ; status : future | paused (affichage seulement) */
  function def(id, title, refs, kind, status) {
    ACTIVITIES[id] = { id: id, title: title, refs: refs || {}, kind: kind || "exercise", status: status || "" };
    return id;
  }
  function map(title, id, variant) { BY_TITLE[title] = { id: id, variant: variant || "" }; }
  function one(id, title, refs, kind, status) { def(id, title, refs, kind, status); map(title, id); }

  /* Lecture et GS (les deux espaces partagent les mêmes activités, avec des clés propres) */
  one("lec.phono", "J’entends un son dans un mot", { lecture: ["phono"], gs: ["phonogs"] });
  one("lec.listen", "J’associe ce que j’entends à son écriture", { lecture: ["listen"], gs: ["listen"] });
  one("lec.write", "J’encode", { lecture: ["write"], gs: ["write"] });
  one("lec.read", "Je décode", { lecture: ["read"], gs: ["read"] });
  one("lec.compr", "Je lis et je comprends", { lecture: ["compr"], gs: ["compr"] });
  one("lec.vocab", "J’apprends des mots", { lecture: ["vocab", "vocabulaire", "decroches"], gs: ["vocab"] });
  one("lec.decomp", "Je décompose", { lecture: ["decomp"], gs: ["decomp"] });
  one("lec.infer", "J’infère", { lecture: ["infer"], gs: ["infer"] });
  one("lec.debut", "J’entends le début", { lecture: ["debut"], gs: ["debut"] });
  one("lec.fin", "J’entends la fin", { lecture: ["fin"], gs: ["fin"] });
  one("lec.ductus", "Je trace la ou les lettres", { lecture: ["ductus"], gs: ["ductus"] });
  /* Orthographe (27/12/2026) : une seule activité, 19 familles d’homophones indépendantes (homophones.js) ; hors des modules, dans l’Index */
  one("ort.homophones", "Je distingue les homophones", { lecture: ["homo"] });
  one("lec.graphies", "Je distingue des graphies proches", { lecture: ["tuiles"], gs: ["tuiles"] });
  one("lec.revision", "Je révise", { gs: ["lettres"] });
  map("Je révise mes lettres", "lec.revision");   /* ancien intitulé (avant le 25/12/2026) : même activité, même identifiant */
  /* Indices grammaticaux : AUCUN moteur dédié ; la fiche renvoie, sur demande, vers J’infère (thème « Comprendre la phrase ») */
  one("lec.indices", "Je comprends grâce aux indices grammaticaux", {});
  ACTIVITIES["lec.indices"].via = { id: "lec.infer", theme: "phrase", label: "J’infère · thème « Comprendre la phrase »" };
  /* À venir (aucune référence réelle) */
  one("lec.sons-proches", "Je distingue les sons proches", {}, "exercise", FUT);
  one("lec.motifs", "Je trace des motifs", {});
  one("lec.attache", "J’écris des mots en attaché", {}, "exercise", FUT);

  /* GS : les six activités des lettres (COMP, gs-data COMPS.lecture) — « comp: » ; défi, comptine et évaluations du cahier */
  one("gs.positionnement", "Évaluation de positionnement GS", { gs: ["defi"] }, "diagnostic");
  one("gs.comptine", "Je connais l’ordre alphabétique", { gs: ["rituel"] });
  one("gs.comp.cap", "Je connais le nom des lettres capitales", { gs: ["comp:cap"] });
  one("gs.comp.capscript", "J’associe lettres capitales et lettres minuscules", { gs: ["comp:capscript"] });
  one("gs.comp.script", "Je connais le nom des lettres minuscules", { gs: ["comp:script"] });
  one("gs.comp.scriptcurs", "J’associe minuscules et cursives", { gs: ["comp:scriptcurs"] });
  one("gs.comp.curs", "Je connais le nom des lettres cursives", { gs: ["comp:curs"] });
  one("gs.comp.ordre", "Je range les lettres dans l’ordre", { gs: ["comp:ordre"] });
  one("gs.syllabes", "Je compte les syllabes", { gs: ["syll"] });
  one("gs.trouve", "Je repère le son dans la bonne syllabe", { gs: ["trouve"] });
  one("gs.trois", "Évaluation : les trois écritures des lettres", { gs: ["trois"] }, "evaluation");

  /* Calcul et GS maths (CCOMP, gs-data COMPS.calcul — « ccomp: ») */
  one("cal.nombres", "Je reconnais le nombre que j’entends", { calcul: ["nombres"], gs: ["ccomp:chiffres"] });
  one("gs.ccomp.ordre", "Je range les nombres dans l’ordre", { gs: ["ccomp:ordre"] });
  one("gs.ccomp.denombre", "Je compte les objets", { gs: ["ccomp:denombre"] });
  one("gs.collections", "Je compare deux collections", { gs: ["ccomp:compare"] });
  one("gs.ccomp.collec", "Je construis une collection", { gs: ["ccomp:collec"] });
  one("cal.compare", "Je compare des nombres", { calcul: ["compare"] });
  one("cal.cubes", "Je reconnais un nombre avec des cubes", { calcul: ["cubes"] });
  one("cal.voisin", "Je trouve le voisin", { calcul: ["voisin"] });
  one("cal.dizaines", "Je décompose un nombre", { calcul: ["dizaines"] });
  one("cal.place", "Je place", { calcul: ["place"] }, "exercise", PAU);
  one("cal.chiffre", "Je trace le chiffre", {}, "exercise", FUT);
  /* demandé par Gabriel le 22/12/2026, développé le 25/12/2026 : en GS, étapes du parcours des nombres (gs-data COMPS.calcul « doigts ») ; au début du CP,
     activité à ajouter au parcours (CalcEngine.XLEVELS.doigts). Une seule identité pour les deux. */
  one("gs.doigts", "Je reconnais un nombre sur les doigts", { calcul: ["doigts"], gs: ["ccomp:doigts"] });
  one("cal.surcompte", "Je surcompte", {}, "exercise", FUT);
  one("cal.addition", "J’additionne", { calcul: ["addition"] });
  /* variantes de l’addition : même activité du Zoo, autre type de calcul */
  map("J’additionne jusqu’à 10 sans dessin", "cal.addition", "sans-dessin");
  map("Je complète à 10", "cal.addition", "complement-10");
  map("Je franchis la dizaine", "cal.addition", "franchir-dizaine");
  map("J’ajoute des dizaines entières", "cal.addition", "dizaines-entieres");
  map("J’ajoute des unités sans changer de dizaine", "cal.addition", "unites");
  one("cal.trois-termes", "J’additionne trois termes", {}, "exercise", FUT);
  one("cal.soustraction", "Je soustrais", { calcul: ["soustraction"] });
  map("Je trouve l’écart", "cal.soustraction", "ecart");
  /* Faits numériques (27/12/2026) : trois familles jouables, « faits:<famille> » de calcul/faits.js (ZooFaits.FAM) */
  one("cal.complements", "J’associe les compléments à 10", { calcul: ["faits:c10"] });
  one("cal.doubles", "J’associe un nombre et son double", { calcul: ["faits:dbl"] });
  one("cal.moities", "J’associe un nombre et sa moitié", { calcul: ["faits:moi"] });
  one("cal.partition", "Je trouve la valeur d’une part", {}, "exercise", FUT);
  one("cal.quotition", "Je trouve le nombre de groupes", {}, "exercise", FUT);
  one("cal.resous", "Je résous", { calcul: ["resous"] });

  /* Tables de multiplication : une activité du Zoo de Calcul (mult), plusieurs exercices ; le bilan est un diagnostic, jamais un verrou */
  one("cal.mult", "Produits de ×1 à ×6 dans l’ordre", { calcul: ["mult"] });
  map("Multiplier par 1", "cal.mult", "x1");
  map("Produits de ×7 à ×12 dans l’ordre", "cal.mult", "x7-12");
  map("Produits dans le désordre", "cal.mult", "desordre");
  map("Trouver un facteur", "cal.mult", "facteur");
  map("Trouver les deux facteurs", "cal.mult", "deux-facteurs");
  ACTIVITIES["cal.mult"].title = "Tables de multiplication";
  one("cal.mult-bilan", "Bilan des tables travaillées", { calcul: ["mult"] }, "diagnostic");

  /* Échecs : une activité réelle (echecs) découpée en étapes ; les défis à venir n’ont pas de référence */
  var CHESS = [
    ["Je me repère sur l’échiquier", "repere", "reperage"], ["Je déplace le pion", "pion", "pion"], ["Je relève les défis du pion", "defi-pion", "traversee"],
    ["Je connais le nom des pièces", "noms", null], ["Je place les pièces", "place", "placement"], ["Je déplace la tour", "tour", "tour"],
    ["Le défi de la tour et du pion", "defi-tour", null], ["Je déplace le fou", "fou", "fou"], ["Le défi de la tour, du fou et du pion", "defi-fou", null],
    ["Je déplace le roi", "roi", "roi"], ["Le défi de manger le roi", "defi-roi", null], ["Je déplace la dame", "dame", "dame"],
    ["Je déplace le cavalier", "cavalier", "cavalier"], ["Je joue aux échecs", "partie", null]
  ];
  CHESS.forEach(function (c) {
    var future = c[2] === null;   /* clé = identifiant d’étape de CalcEngine (CHESS) ; sans clé = pas d’exercice dans le Zoo : « À venir » */
    one("ech." + c[1], c[0], future ? {} : { calcul: ["echecs:" + c[2]] }, "exercise", future ? FUT : "");
  });

  /* ---------- aides pour recopier l’arbre ---------- */
  function act(title, status, note) {
    if (!status && !note) return title;
    var o = { title: title };
    if (status) o.status = status;
    if (note) o.note = note;
    return o;
  }
  function step(name, acts, note, status) {
    var s = { name: name, acts: acts, note: note || "" };
    if (status) s.status = status;
    return s;
  }
  var T = {
    P: "J’entends un son dans un mot", L: "J’associe ce que j’entends à son écriture", E: "J’encode", D: "Je décode", C: "Je lis et je comprends"
  };
  function code(c) { return c.split("").map(function (k) { return T[k]; }); }
  /* [son, activités proposées] : P entendre, L associer, E encoder, D décoder, C lire et comprendre */
  var CP = [["voyelles", "PLED"], ["é et è", "PLED"], ["l", "PLEDC"], ["f", "PLEDC"], ["ch", "PLEDC"], ["s", "PLEDC"], ["m", "PLEDC"], ["r", "PLEDC"], ["n", "PLEDC"], ["v", "PLEDC"],
    ["j", "PLEDC"], ["z", "PLEDC"], ["p", "PLEDC"], ["t", "PLEDC"], ["c", "PLEDC"], ["b", "PLEDC"], ["d", "PLEDC"], ["g", "PLEDC"], ["ou", "PLEDC"], ["au, eau", "PLEDC"],
    ["h", "EDC"], ["on, om", "PLEDC"], ["oi", "PLEDC"], ["an, am", "PLEDC"], ["en, em", "LEDC"], ["ai, ei, ê, et", "PLEDC"], ["er, ez, es", "PLEDC"], ["fr, pr…", "PLEDC"],
    ["fl, pl…", "PLEDC"], ["in, im", "PLEDC"], ["ain, ein", "LEDC"], ["oin", "LEDC"], ["ian…", "LEDC"], ["eu, oeu", "PLEDC"], ["k, qu", "LEDC"], ["gn", "PLEDC"], ["ph", "LEDC"],
    ["g qui se lit j", "LEDC"], ["c qui se lit s", "LEDC"], ["es, er, el, ec", "LEDC"], ["elle, ette…", "LEDC"], ["s qui se lit z", "EDC"], ["ill", "PLEDC"], ["y, ii", "LEDC"],
    ["ti qui se lit si", "LEDC"], ["w", "LEDC"], ["x", "PLEDC"], ["un, yn", "LEDC"]];
  var LETTRES = ["Je connais le nom des lettres capitales", "J’associe lettres capitales et lettres minuscules", "Je connais le nom des lettres minuscules", "J’associe minuscules et cursives", "Je connais le nom des lettres cursives", "Je range les lettres dans l’ordre"];
  var LETTRES_NOTE = "Activités de lettres, selon le groupe et le réglage.";

  function sounds(list, first) {
    var out = [];
    list.forEach(function (x, i) { out.push(step(first + (i + 1) + " · " + x, ["J’entends un son dans un mot"], "")); });
    return out;
  }

  var PHRASE_NOTE = "Écouter la phrase et choisir l’image correspondante. Les phrases inédites passent dans l’ordre de la banque, sans compétence à valider avant la suivante.";
  var SURC = act("Je surcompte", FUT, "Exemple : deux bonbons déjà comptés, puis dire trois, quatre en ajoutant les deux suivants.");
  var TRACE = act("Je trace le chiffre", FUT, "Travailler le geste graphique en maths.");
  var DOIGTS = act("Je reconnais un nombre sur les doigts", "", "Reconnaître un nombre de 1 à 10 montré avec les mains, puis l’associer à son écriture ou à une collection. Compter les doigts reste permis ; les étapes « d’un coup d’œil » cachent les mains après quelques secondes, sans chronomètre visible, et l’élève peut les revoir.");
  var NOMB_NOTE = "Les exercices compatibles suivent le palier du parcours. Aucun déplacement de l’élève depuis le Catalogue.";
  function palier(name, withSurcompte, i) { return step(name, ["Je reconnais le nombre que j’entends", "Je compare des nombres"].concat(withSurcompte && i < 2 ? [DOIGTS] : [], withSurcompte ? [SURC] : []), ""); }   /* doigts : deux premiers paliers du CP (jusqu’à 10) */
  function gsPalier(name) { return step(name, ["Je reconnais le nombre que j’entends", "Je range les nombres dans l’ordre", "Je compte les objets", DOIGTS, "Je compare deux collections", "Je construis une collection", "Je compare des nombres", TRACE], ""); }
  function cahier(act1, rows, wording) { return rows.map(function (r) { return step(wording + ", de " + r, [act1], ""); }); }
  var CUBES = ["1 à 5", "1 à 10", "11 à 16", "17 à 20", "20 à 29", "30 à 39", "40 à 49", "50 à 59", "60 à 69", "70 à 79", "80 à 89", "90 à 99"];
  var VOISIN = ["0 à 5", "0 à 10", "11 à 16", "17 à 20", "20 à 29", "30 à 39", "40 à 49", "50 à 59", "60 à 69", "70 à 79", "80 à 89", "90 à 99"];
  var UNITES = ["21 à 29", "31 à 39", "41 à 49", "51 à 59", "61 à 69", "71 à 79", "81 à 89", "91 à 99"];
  var ABC = "abcdefghijklmnopqrstuvwxyz".split("");
  var LIAISONS = [["ol", "o", "l"], ["oe", "o", "e"], ["or", "o", "r"], ["os", "o", "s"], ["ot", "o", "t"], ["ob", "o", "b"], ["br", "b", "r"], ["bl", "b", "l"], ["be", "b", "e"],
    ["bu", "b", "u"], ["bi", "b", "i"], ["ve", "v", "e"], ["vi", "v", "i"], ["vu", "v", "u"], ["vr", "v", "r"]];
  var TABLE_ACTS = ["Produits de ×1 à ×6 dans l’ordre", "Produits de ×7 à ×12 dans l’ordre", "Produits dans le désordre", "Trouver un facteur", "Trouver les deux facteurs"];
  var TABLES = [2, 10, 5, 3, 4, 8, 9, 6, 7, 11, 12];   /* ordre du Zoo (CE1) */
  function pbm(title, note, status) { return step(title, ["Je résous"], note, status); }
  var DOUBLE_DIZ = ["20 à 29", "30 à 39", "40 à 49", "50 à 59", "60 à 69", "70 à 79", "80 à 89", "90 à 99"];

  /* ---------- l’arbre : modules → rubriques → étapes → activités ---------- */
  var MODULES = [
    { id: "lire", title: "J’apprends à lire · CP", icon: "book", desc: "Décoder puis lire et comprendre, dans l’ordre des graphèmes de la progression Piano.", group: "Français", branches: [
      { name: "À partir du CP", kind: "Graphèmes de la progression", level: "cp", note: "Le modèle Lecture CP garde « Je décode », puis « Je lis et je comprends » lorsqu’il y a un exercice disponible. Les activités complémentaires restent dans l’Index.",
        steps: CP.map(function (x) { return step(x[0], code(x[1].replace(/[^DC]/g, "")), ""); }) }] },
    { id: "lettres", title: "Je découvre les lettres · GS", icon: "book", desc: "Reconnaître et nommer les lettres en capitale, en script et en cursive.", group: "Français", branches: [
      { name: "Lettres", kind: "Étapes de la progression", level: "gs", note: "Chaque groupe affiche la liste réelle des activités de l’élève, dans l’ordre où il les fait. C’est le parcours de base : une classe ou un élève au parcours personnalisé (Pilotage) garde le sien.", steps: [
        step("Bien démarrer", ["Évaluation de positionnement GS"], "Positionnement facultatif."),
        step("Les lettres du prénom", LETTRES.slice(0, 5), "Reconnaître, nommer et associer les écritures des lettres du prénom."),
        step("Groupe 1 · A I O R L S", LETTRES.slice(0, 5), LETTRES_NOTE),
        step("Groupe 2 · E U M T F B", LETTRES.slice(0, 5), LETTRES_NOTE),
        step("Groupe 3 · P N C V J Z", LETTRES.slice(0, 5), LETTRES_NOTE),
        step("Groupe 4 · D G Q K H Y X W", LETTRES.slice(0, 5), LETTRES_NOTE),
        step("Réviser à la fin de chaque groupe", ["Je révise"], "Ce n’est pas une étape à part : « Je révise » est joué à la fin de chaque groupe. La série mélange surtout les lettres et les sons où l’élève s’est trompé, et quelques notions plus anciennes qu’il réussit. Elle ne bloque jamais la suite. Elle figure dans la liste du groupe, où elle se déplace, se règle ou se désactive."),
        step("Évaluer les trois écritures de chaque groupe", ["Évaluation : les trois écritures des lettres"], "Ce n’est pas une étape à part : l’évaluation (capitale, script et cursive) est jouée dans chaque groupe. Elle figure dans la liste du groupe, où elle se déplace, se règle ou se désactive.")] }] },
    { id: "graphisme", title: "Découvrir le graphisme · Maternelle", icon: "pen", desc: "Tracer des formes et des motifs sans former de lettres.", group: "Français", branches: [
      { name: "Gestes et motifs", kind: "Étapes de la progression", note: "À attribuer dans la fiche d’un élève : Insérer un exercice → Je trace des motifs.", steps: [
        step("Traits verticaux, horizontaux et obliques", ["Je trace des motifs"], "Suivre trois directions, du repère de départ à l’arrivée."),
        step("Courbes, vagues et boucles", ["Je trace des motifs"], "Changer de direction sans interrompre le geste."),
        step("Motifs répétés et alternés", ["Je trace des motifs"], "Reproduire un motif, puis alterner deux formes.")] }] },
    { id: "sons", title: "Phonologie en maternelle", icon: "spark", desc: "Compter les syllabes, entendre un son, puis le repérer dans le mot.", group: "Français", branches: [
      { name: "Compter les syllabes", kind: "Niveaux de comptage", level: "gs", steps: [
        step("Mots de 1 ou 2 syllabes", ["Je compte les syllabes"]), step("Mots de 1 à 3 syllabes", ["Je compte les syllabes"]), step("Mots de 1 à 4 syllabes", ["Je compte les syllabes"])] },
      { name: "Entendre un son dans un mot", kind: "Sons à repérer", level: "gs", steps: sounds(
        ["voyelles", "é et è", "l", "f", "ch", "s", "m", "r", "n", "v", "j", "z", "p", "t", "c", "b", "d", "g", "ou", "au, eau", "on, om", "oi", "an, am"], "Étape ") },
      { name: "Localiser le son", kind: "Syllabe où on entend le son", level: "gs", steps: [step("Localiser un son dans un mot", ["Je repère le son dans la bonne syllabe"])] }] },
    { id: "sons-cp", title: "Phonologie au CP", icon: "spark", desc: "Entendre un son dans le mot, puis repérer ce qu’on entend au début ou à la fin.", group: "Français", branches: [
      { name: "Entendre un son dans un mot", kind: "Étapes de référence", level: "cp", note: "Le Zoo propose les exercices disponibles selon la progression de la classe.", steps: CP.filter(function (x) {
        return x[1].indexOf("P") !== -1;
      }).map(function (x) { return step(x[0], [T.P]); }) },
      { name: "Début et fin", kind: "Types d’exercices", note: "", steps: [
        step("Sons qui durent (f, s, ch, v, l, r, m, j)", ["J’entends le début"], ""), step("Sons brefs (p, t, c, b, d, g)", ["J’entends le début"], ""),
        step("Sons proches en piège (p / b, t / d, f / v, c / g)", ["J’entends le début"], ""), step("Avec les lettres, comme à l’évaluation", ["J’entends le début"], ""),
        step("Voyelle à la fin (a, i, o, u, é)", ["J’entends la fin"], ""), step("On, an, in, ou à la fin", ["J’entends la fin"], ""), step("Consonne à la fin (r, l, t, ch…)", ["J’entends la fin"], "")] }] },
    { id: "comprendre", title: "Comprendre à l’oral", icon: "spark", desc: "Comprendre des mots, des phrases et de courtes histoires entendues.", group: "Français", branches: [
      { name: "Apprendre des mots", kind: "Imagiers et blocs", note: "", steps: [step("Corpus de mots imagés", ["J’apprends des mots"],
        "Ordre des imagiers → blocs de six mots → « Écoute et répète », puis « Écoute et touche la bonne image ». Les imagiers suivent l’ordre du Zoo.")] },
      { name: "Comprendre des phrases", kind: "Banque de phrases", note: "Les types sont des repères, pas des niveaux à débloquer.", steps: ["Négation", "Position", "Pronoms", "Qui fait quoi ?"].map(function (n) { return step(n, ["Je comprends grâce aux indices grammaticaux"], PHRASE_NOTE); }) },
      { name: "Apprendre à inférer", kind: "Banque d’histoires", note: "Filtre par thème. À chaque passage, trois histoires inédites dans l’ordre de la banque ; une erreur ne bloque pas la suite.", steps: [
        ["Où ? (le lieu)", 20], ["Qui ? (le personnage)", 20], ["Quand ? (le moment)", 20], ["Que fait-il ? (l’action)", 20], ["De quoi parle-t-on ? (l’objet)", 20], ["Avec quoi ? (l’instrument)", 10], ["Quelle sorte ? (la catégorie)", 10]
      ].map(function (x) { return step(x[0], ["J’infère"], x[1] + " histoires dans la banque du Zoo."); }) }] },
    { id: "ecrire", title: "Apprendre à écrire en attaché", icon: "pen", desc: "Former les lettres en cursive. Ici on travaille le geste, pas l’orthographe.", group: "Français", branches: [
      { name: "Lettres seules", kind: "Banque de lettres", note: "La liste sert à retrouver une lettre. L’ordre de travail se choisit dans les réglages du tracé.", steps: ABC.map(function (l) {
        return step(l, ["Je trace la ou les lettres"], "Suivre le départ et le sens du tracé en cursive."); }) },
      { name: "Lettres liées", kind: "Liaisons à développer", note: "Les liaisons ne sont pas encore jouables : le moteur actuel trace une lettre à la fois.", steps: LIAISONS.map(function (x) {
        return step(x[0], ["Je trace la ou les lettres"], "Proposer cet enchaînement lorsque les deux tracés individuels (" + x[1] + " et " + x[2] + ") sont maîtrisés.", FUT); }) },
      { name: "Mots en cursive", kind: "À venir", note: "", steps: [
        step("Mots en cursive", ["J’écris des mots en attaché"], "Copier des mots courts et fluides (elle, une, lune), sans pénaliser les levés utiles.", FUT)] }] },
    { id: "encoder", title: "Apprendre à encoder", icon: "pen", desc: "Écrire ce qu’on entend avec les graphèmes déjà étudiés, sans travail du tracé.", group: "Français", branches: [
      { name: "Encodage", kind: "Activités", note: "", steps: [
        step("Découper le mot entendu", [act("Je décompose", "", "En appui si nécessaire : ce n’est pas un passage obligatoire.")], "Découper le mot en syllabes, puis en sons, et retrouver les lettres."),
        step("Écrire ce qu’on entend", ["J’encode"], "Choisir les lettres ou les tuiles pour écrire des syllabes et des mots entendus.")] }] },
    { id: "nombres", title: "Apprendre la numération", icon: "numbers", desc: "Reconnaître, comparer, placer et décomposer les nombres.", group: "Mathématiques", branches: [
      { name: "À partir de la GS", kind: "Paliers de nombres", level: "gs", note: "Les exercices compatibles suivent le palier du parcours. Aucun déplacement de l’élève depuis le Catalogue.", steps: ["1 à 3", "1 à 5", "0 à 9"].map(gsPalier) },
      { name: "À partir du CP", kind: "Paliers de nombres", level: "cp", note: NOMB_NOTE, steps: ["Nombres de 0 à 5", "0 à 10", "11 à 16", "17 à 20", "20 à 29", "30 à 39", "40 à 49", "50 à 59", "20 à 59", "13 ou 30 ? 14 ou 40 ?",
        "60 à 69", "70 à 79", "80 à 89", "90 à 99", "Tous les nombres jusqu’à 99", "Jusqu’à 100"].map(function (n, i) { return palier(n, true, i); }) },
      { name: "À partir du CE1", kind: "Paliers de nombres", level: "ce1", note: NOMB_NOTE, steps: ["Tous les nombres jusqu’à 99", "Les centaines : 100, 200… 1 000", "100 à 199", "200 à 299", "300 à 399", "400 à 499", "500 à 599", "600 à 699", "700 à 799",
        "800 à 899", "900 à 999", "203 ou 230 ? 405 ou 450 ?", "Tous les nombres jusqu’à 1 000"].map(function (n) { return palier(n, false); }) },
      { name: "Cubes, voisin et décomposition", kind: "Paliers du parcours", note: "Ces formats suivent le palier du parcours quand un exercice est disponible. L’ancien cahier disparaît comme rubrique.",
        steps: cahier("Je reconnais un nombre avec des cubes", CUBES, "Les cubes").concat(cahier("Je trouve le voisin", VOISIN, "Le voisin"), cahier("Je décompose un nombre", UNITES, "Dizaines et unités")) },
      { name: "Droite graduée", kind: "En veille", note: "", steps: ["La ligne des nombres, de 0 à 10", "La ligne des nombres, de 0 à 20", "La ligne des nombres, de 10 à 50", "La ligne des nombres, de 10 en 10 jusqu’à 100"].map(function (n) {
        return step(n, ["Je place"], "En veille : bug iPad intermittent à diagnostiquer ; pas de décision de suppression.", PAU); }) }] },
    { id: "addition", title: "Apprendre à additionner", icon: "plus", desc: "Des premières sommes aux calculs plus avancés.", group: "Mathématiques", branches: [
      { name: "Calculs", kind: "Types d’additions", note: "La plage de nombres et le type de calcul sont distincts. Les conseils pédagogiques ne bloquent pas l’accès.", steps: [
        step("Additions jusqu’à 5", ["J’additionne"], ""), step("+1 et +2 (jusqu’à 10)", ["J’additionne"], ""), step("Additions jusqu’à 10", ["J’additionne"], ""),
        step("Jusqu’à 10 sans dessin", ["J’additionne jusqu’à 10 sans dessin"], "Ex. 3 + 4."), step("Compléments à 10", ["Je complète à 10"], "Ex. 7 + ? = 10. C’est un calcul à trou, pas un appariement."),
        step("Les doubles", ["J’additionne"], ""), step("Jusqu’à 20, sans passer la dizaine", ["J’additionne"], ""),
        step("Franchir la dizaine", ["Je franchis la dizaine"], "Ex. 8 + 5. Conseil : savoir compléter à 10. Rien n’est verrouillé par l’ordre des types."),
        step("Dizaines entières", ["J’ajoute des dizaines entières"], "Ex. 20 + 10."), step("Unités sans changer de dizaine", ["J’ajoute des unités sans changer de dizaine"], "Ex. 34 + 5."),
        step("Les doubles jusqu’à 10", ["J’additionne"], "")].concat(DOUBLE_DIZ.map(function (d) { return step("Ajouter de " + d + ", sans changer de dizaine", ["J’additionne"], ""); }), [
        step("Passer de 20 à 30 en ajoutant", ["J’additionne"], ""), step("Trois termes", ["J’additionne trois termes"], "Ex. 2 + 3 + 4.", FUT)]) }] },
    { id: "soustraction", title: "Apprendre à soustraire", icon: "minus", desc: "Retirer et calculer, par difficulté croissante.", group: "Mathématiques", branches: [
      { name: "Calculs", kind: "Types de soustractions", note: "Les types et conseils ne sont pas des verrous.", steps: [
        step("Soustractions jusqu’à 5", ["Je soustrais"], ""), step("−1 et −2 (jusqu’à 10)", ["Je soustrais"], ""), step("Soustractions jusqu’à 10", ["Je soustrais"], ""),
        step("Jusqu’à 20, sans passer la dizaine", ["Je soustrais"], ""), step("Passer la dizaine", ["Je soustrais"], ""),
        step("Combien d’écart ?", ["Je trouve l’écart"], "Comparer deux quantités pour trouver leur différence, plutôt que retirer une quantité.")].concat(
        DOUBLE_DIZ.map(function (d) { return step("Enlever de " + d + ", sans changer de dizaine", ["Je soustrais"], ""); }), [step("Repasser sous 30 en enlevant", ["Je soustrais"], "")]) }] },
    { id: "faits", title: "Apprendre des faits numériques", icon: "spark", desc: "Mémoriser les compléments à 10, les doubles et les moitiés, du CP au CE2 et au-delà.", group: "Mathématiques", branches: [
      { name: "Associations", kind: "Trois familles, du CP au CE2", note: "Dans un même palier, l’élève est libre. Le palier suivant d’une famille s’ouvre après une série réussie.", steps: [
        step("Compléments à 10", ["J’associe les compléments à 10"], "Associer par exemple la bulle 7 et la bulle 3."), step("Doubles", ["J’associe un nombre et son double"], "Associer par exemple 4 et 8. Du CP (jusqu’à 10, dizaines entières) au CE2 (jusqu’à 600)."),
        step("Moitiés", ["J’associe un nombre et sa moitié"], "Associer par exemple 8 et 4. Seulement quand le partage en deux est compris.")] },
      { name: "Autres familles du référentiel", kind: "À venir", note: "Familles prévues du CP à la 6e, sans activité pour l’instant. Les tables de multiplication ont déjà leur module : elles ne sont pas recopiées ici.", steps: [
        step("Additions de deux nombres de 0 à 10", [], "Résultat ou terme manquant, dans les deux sens. Les compléments à 10 en font partie, sans être comptés deux fois.", FUT),
        step("Multiples de 25 et décompositions de 60", [], "CE1 : 25, 50, 75, 100. CE2 : 1 × 60, 2 × 30, 3 × 20, 4 × 15, 5 × 12, 6 × 10.", FUT),
        step("Fractions et nombres décimaux", [], "CM1 et CM2 : un quart, un demi, trois quarts ; dixièmes, centièmes, millièmes ; 1/2 = 0,5 ; moitiés des nombres impairs.", FUT),
        step("Pourcentages usuels", [], "6e : 50 %, 25 %, 75 %.", FUT)] }] },
    { id: "division", title: "Apprendre à diviser", icon: "divide", desc: "Partager une quantité ou former des groupes de taille donnée.", group: "Mathématiques", status: FUT, branches: [
      { name: "Situations", kind: "Deux sens de la division", note: "", steps: [
        step("Partition", ["Je trouve la valeur d’une part"], "12 objets pour 3 enfants : combien chacun reçoit ?", FUT), step("Quotition", ["Je trouve le nombre de groupes"], "12 objets rangés par sacs de 3 : combien de sacs ?", FUT)] }] },
    { id: "fractions", title: "Apprendre les fractions", icon: "fraction", desc: "Une tuile prévue ; ses activités restent à définir.", group: "Mathématiques", status: FUT, branches: [
      { name: "À préparer", kind: "À venir", note: "", steps: [step("Contenu à définir", [], "Les activités et leur ordre n’ont pas encore été arrêtés.", FUT)] }] },
    { id: "problemes", title: "Apprendre à résoudre des problèmes", icon: "target", desc: "Un énoncé et une réponse. Famille de Vergnaud, inconnue et plage de nombres sont distinctes. Ordre conseillé, pas bloquant.", group: "Mathématiques", branches: [
      { name: "Parties et tout", kind: "Progression conseillée", note: "", steps: [pbm("Trouver le tout", "Deux parties connues. Existant : « Combien en tout ? », jusqu’à 20."), pbm("Trouver une partie", "Le tout et l’autre partie sont connus.", FUT)] },
      { name: "Transformation", kind: "Progression conseillée", note: "", steps: [pbm("Trouver l’arrivée après un gain", "Existant : « On ajoute », jusqu’à 10."), pbm("Trouver l’arrivée après un retrait", "Existant : « On enlève », jusqu’à 10."),
        pbm("Trouver le changement", "Connaître le départ et l’arrivée.", FUT), pbm("Trouver le départ après un retrait", "Existant : retrouver la quantité de départ."), pbm("Trouver le départ après un gain", "Remonter du résultat à la quantité initiale.", FUT)] },
      { name: "Comparaison", kind: "Progression conseillée", note: "", steps: [pbm("Trouver l’autre quantité", "Existant : « De plus, de moins »."), pbm("Trouver l’écart", "Les deux quantités sont connues.", FUT), pbm("Retrouver la quantité de référence", "Inverser le sens de la comparaison.", FUT)] },
      { name: "Combinaison de changements", kind: "À venir", note: "", steps: [pbm("Bilan de changements de même sens", "Deux gains ou deux pertes.", FUT), pbm("Bilan de changements de sens opposés", "Ex. gagner 5 puis perdre 2.", FUT),
        pbm("Trouver un changement manquant", "Le bilan et l’autre changement sont connus.", FUT)] }] },
    { id: "tables", title: "Apprendre les tables de multiplication", icon: "times", desc: "Les tables dans l’ordre du Zoo, avec leurs exercices et leurs révisions.", group: "Mathématiques", branches: [
      { name: "À partir du CE1", kind: "Étapes à valider", level: "ce1", note: "Valider chaque exercice d’apprentissage avant le suivant, puis terminer la table avant d’entamer la prochaine.",
        steps: [step("Table de 1", ["Multiplier par 1"], "")].concat(TABLES.map(function (n) { return step("Table de " + n, TABLE_ACTS, ""); })) },
      { name: "Bilan différé", kind: "Diagnostic non bloquant", note: "", steps: [step("Bilan des tables travaillées", ["Bilan des tables travaillées"],
        "Huit questions mélangées, trois jours après la réussite de la dernière étape. Table en cours et précédentes ; repère les calculs à retravailler, sans bloquer la progression.")] }] },
    { id: "echecs", title: "Apprendre à jouer aux échecs", icon: "chess", desc: "Des premiers repères à la partie complète contre l’ordinateur.", group: "Échecs", branches: [
      { name: "Parcours", kind: "Progression conseillée", note: "", steps: [
        step("Je me repère sur l’échiquier", ["Je me repère sur l’échiquier"], "Reconnaître les cases et les repères."), step("Je déplace le pion", ["Je déplace le pion"], "Apprendre les coups du pion avant les défis."),
        step("Je relève les défis du pion", ["Je relève les défis du pion"], "Choisir un pion qui peut avancer, prendre et atteindre la dernière rangée."),
        step("Je connais le nom des pièces", ["Je connais le nom des pièces"], "Écouter le nom d’une pièce, puis sélectionner la bonne parmi plusieurs.", FUT),
        step("Je place les pièces", ["Je place les pièces"], "Placer une pièce à la fois sur une case de départ."), step("Je déplace la tour", ["Je déplace la tour"], "Se déplacer à l’horizontale ou à la verticale."),
        step("Le défi de la tour et du pion", ["Le défi de la tour et du pion"], "Atteindre le camp adverse, à l’aide de la tour et du pion.", FUT),
        step("Je déplace le fou", ["Je déplace le fou"], "Se déplacer en diagonale."), step("Le défi de la tour, du fou et du pion", ["Le défi de la tour, du fou et du pion"], "Combiner les trois déplacements.", FUT),
        step("Je déplace le roi", ["Je déplace le roi"], "Se déplacer d’une case dans toutes les directions."),
        step("Le défi de manger le roi", ["Le défi de manger le roi"], "Rendre concrète la menace de capture et chercher une case de fuite. Le défi prépare à l’échec et mat.", FUT),
        step("Je déplace la dame", ["Je déplace la dame"], "Distinguer les déplacements en ligne droite et en diagonale."), step("Je déplace le cavalier", ["Je déplace le cavalier"], "Apprendre le déplacement en L."),
        step("Je joue aux échecs", ["Je joue aux échecs"], "Jouer une partie complète contre l’ordinateur. Moteur d’échecs à intégrer.", FUT)] }] }
  ];

  var OUTSIDE = [
    { name: "Évaluations et positionnement", list: ["Diagnostic autonome de décodage", "Positionnement en lecture", "Évaluation de fluence avec l’enseignant", "Lecture enregistrée pour une médaille", "Les trois écritures (renvoi vers le cahier de GS)"] },
    { name: "Réglages et outils enseignants", list: ["Critères de réussite", "Médailles", "Réviser un imagier : suggestions dans À faire aujourd’hui", "Parcours de classe ou d’élève et attribution : Ma classe", "Maths dans le parcours GS : renvoi à la prochaine mission de maths"] },
    { name: "Salle de jeux", list: ["Jeux de la salle d’arcade, dont Tuiles du d et Tuiles du é quand proposés", "Puzzle du lionceau associé aux tables : récompense, pas une étape pédagogique"] }
  ];
  var GROUPS = ["Français", "Mathématiques", "Échecs"];

  /* Domaines d’affichage : indépendants des réglages et de l’ordre des missions. */
  var DOMAINS = {
    phonologie: "Phonologie", lettres: "Lettres et tracé", decodage: "Décodage", encodage: "Encodage",
    oral: "Compréhension orale", ecrit: "Compréhension écrite", orthographe: "Orthographe", evaluation: "Évaluations et positionnement",
    numeration: "Numération", calcul: "Calcul", problemes: "Résolution de problèmes", echecs: "Échecs", maths: "Mathématiques"
  };
  var DOMAIN_ORDER = {
    "Français": ["phonologie", "lettres", "decodage", "encodage", "oral", "ecrit", "orthographe", "evaluation"],
    "Mathématiques": ["numeration", "calcul", "problemes"]
  };
  var DOMAIN_IDS = {}, GS_DOMAINS = { maths: "maths" };
  function addDomain(domain, ids) {
    ids.split(" ").forEach(function (id) {
      DOMAIN_IDS[id] = domain;
      ACTIVITIES[id].refs.gs && ACTIVITIES[id].refs.gs.forEach(function (ref) {
        GS_DOMAINS[ref.replace(/^comp:/, "")] = domain;
      });
    });
  }
  addDomain("phonologie", "lec.phono gs.syllabes gs.trouve lec.debut lec.fin lec.sons-proches");
  addDomain("lettres", "gs.comp.cap gs.comp.capscript gs.comp.script gs.comp.scriptcurs gs.comp.curs gs.comp.ordre gs.comptine gs.trois lec.motifs lec.ductus lec.attache lec.revision");
  addDomain("decodage", "lec.read lec.graphies");
  addDomain("encodage", "lec.write lec.listen lec.decomp");
  addDomain("oral", "lec.vocab lec.indices lec.infer");
  addDomain("ecrit", "lec.compr");
  addDomain("orthographe", "ort.homophones");
  addDomain("evaluation", "gs.positionnement");
  addDomain("numeration", "cal.nombres gs.ccomp.ordre gs.ccomp.denombre gs.collections gs.ccomp.collec gs.doigts cal.compare cal.chiffre cal.cubes cal.voisin cal.dizaines cal.place");
  addDomain("calcul", "cal.surcompte cal.addition cal.trois-termes cal.soustraction cal.complements cal.doubles cal.moities cal.partition cal.quotition cal.mult cal.mult-bilan");
  addDomain("problemes", "cal.resous");
  GS_DOMAINS.phono = "phonologie"; /* variante CP insérée dans une étape GS */
  function domain(id) { return /^ech\./.test(id || "") ? "echecs" : DOMAIN_IDS[id] || ""; }
  function gsDomain(id) { return GS_DOMAINS[id] || ""; }
  /* Une clé d’activité du parcours GS (gs-carte.js › INFO, gs-data.js › COMP) → son identité stable et SON intitulé du registre : le Catalogue et le
     Pilotage affichent ce titre-là, jamais un second nom (22/12/2026). « phono » = la variante du CP posée dans un groupe de GS : même identité,
     précisée, car elle suit la progression des sons du CP et non les 23 étapes de la GS. Clé inconnue (maths…) = "" : l’appelant garde son nom. */
  var GS_IDS = { phono: "lec.phono" }, GS_TITLES = {};
  Object.keys(ACTIVITIES).forEach(function (id) {
    (ACTIVITIES[id].refs.gs || []).forEach(function (ref) { if (!/^ccomp:/.test(ref)) { GS_IDS[ref.replace(/^comp:/, "")] = id; GS_TITLES[ref.replace(/^comp:/, "")] = ACTIVITIES[id].title; } });
  });
  GS_TITLES.phono = ACTIVITIES["lec.phono"].title + " (sons du CP)";
  function gsId(key) { return GS_IDS[key] || ""; }
  function gsTitle(key) { return GS_TITLES[key] || ""; }
  /* Même chose pour le CP : une clé d’activité de la Lecture (boucle d’un son ZooExo.PATH_ACTS / PATH_EXTRA, exercice donné, écran de contenu) → son
     identité et SON intitulé du registre. Le Catalogue, « Parcours des élèves », la fiche de l’élève, les menus d’insertion et les simulations de
     l’espace enseignant lisent ce titre ; les boutons de l’écran élève gardent leurs noms courts. Les clés d’écran (LEC_ALIAS) désignent la même
     activité sous le nom que lui donne un autre fichier : aucune clé de donnée n’est renommée. Clé inconnue (maths, jeux…) = "". */
  var LEC_IDS = {}, LEC_ALIAS = { tiles: "tuiles", graphisme: "motifs", exoecoute: "listen", ecoute: "listen", audition: "listen", dictee: "write", exo: "read", lecture: "read", comprehension: "compr" };
  Object.keys(ACTIVITIES).forEach(function (id) { (ACTIVITIES[id].refs.lecture || []).forEach(function (k) { if (!LEC_IDS[k]) LEC_IDS[k] = id; }); });
  LEC_IDS.motifs = "lec.motifs";
  function lecId(key) { return LEC_IDS[key] || LEC_IDS[LEC_ALIAS[key]] || ""; }
  function lecTitle(key) { var id = lecId(key); return id ? ACTIVITIES[id].title : ""; }

  /* ---------- modèle enrichi : identifiants stables, activités résolues ---------- */
  function slug(s) {
    return String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "x";
  }
  function actObj(x) { return typeof x === "string" ? { title: x } : x; }
  function build() {
    return MODULES.map(function (m) {
      var mo = { id: m.id, title: m.title, icon: m.icon, desc: m.desc, group: m.group, status: m.status || "", branches: [] };
      m.branches.forEach(function (b, bi) {
        var bo = { id: m.id + "." + slug(b.name), index: bi, name: b.name, kind: b.kind || "", note: b.note || "", level: b.level || "", steps: [] }, seen = {};
        b.steps.forEach(function (s, si) {
          var sl = slug(s.name), sid = bo.id + "." + sl;
          if (seen[sl]) sid += "-" + (++seen[sl]); else seen[sl] = 1;
          var so = { id: sid, index: si, name: s.name, note: s.note || "", status: s.status || "", acts: [] };
          s.acts.forEach(function (x, ai) {
            var a = actObj(x), r = BY_TITLE[a.title];
            so.acts.push({ key: sid + "#" + ai, index: ai, title: a.title, status: a.status || "", note: a.note || "", id: r ? r.id : null, variant: r ? r.variant : "" });
          });
          bo.steps.push(so);
        });
        mo.branches.push(bo);
      });
      return mo;
    });
  }
  var MODEL = build();

  function findModule(id) { for (var i = 0; i < MODEL.length; i++) if (MODEL[i].id === id) return MODEL[i]; return null; }
  /* Index : nom d’activité → modules qui la contiennent, avec la première étape où elle apparaît */
  function index() {
    var found = {}, order = [];
    MODEL.forEach(function (m) {
      m.branches.forEach(function (b, bi) {
        b.steps.forEach(function (s, si) {
          s.acts.forEach(function (a) {
            if (!found[a.title]) { found[a.title] = { title: a.title, id: a.id, where: {}, order: [] }; order.push(a.title); }
            var f = found[a.title];
            if (!f.where[m.id]) { f.where[m.id] = { module: m.id, moduleTitle: m.title, b: bi, s: si }; f.order.push(m.id); }
          });
        });
      });
    });
    [T.L, "Je distingue des graphies proches", "Je révise", "Je connais l’ordre alphabétique",
      "Je range les lettres dans l’ordre", "Je distingue les sons proches", "Je distingue les homophones"].forEach(function (t) {
      if (!found[t]) { found[t] = { title: t, id: BY_TITLE[t].id, where: {}, order: [] }; order.push(t); }
    });
    return order.map(function (t) { var f = found[t]; return { title: f.title, id: f.id,
      group: f.order.length ? findModule(f.order[0]).group : "Français",
      places: f.order.map(function (k) { return f.where[k]; }) }; });
  }
  /* Projection au format de la maquette (pour comparer avec la référence) */
  function asReference() {
    return { modules: MODEL.map(function (m) {
      var o = { id: m.id, title: m.title, icon: m.icon, desc: m.desc, group: m.group, branches: m.branches.map(function (b) {
        return { name: b.name, kind: b.kind, note: b.note, steps: b.steps.map(function (s) {
          var so = { name: s.name, note: s.note, acts: s.acts.map(function (a) { var r = { title: a.title }; if (a.status) r.status = a.status; if (a.note) r.note = a.note; return r; }) };
          if (s.status) so.status = s.status;
          return so; }) };
      }) };
      if (m.status) o.status = m.status;
      return o; }), outside: OUTSIDE };
  }

  /* Index des activités : une phrase qui dit ce que fait l’élève (par identité ; quelques intitulés d’une même activité ont leur phrase propre).
     Texte d’affichage seulement, vouvoiement implicite, sans jargon. Une activité « À venir » n’a pas de phrase : elle n’existe pas encore. */
  var DESC = {
    "lec.phono": "L’élève entend un son, puis touche l’image du mot où il entend ce son.",
    "lec.listen": "L’élève entend un son, une syllabe ou un mot et touche la ou les bonnes écritures parmi plusieurs propositions.",
    "lec.write": "L’élève entend un son, une syllabe ou un mot et l’écrit avec les lettres à toucher du Zoo.",
    "lec.read": "L’élève lit à voix haute des syllabes, des mots ou un texte, pendant une minute au plus.",
    "lec.compr": "Sans la voix, l’élève lit des mots qu’il sait déchiffrer et associe chacun à son image.",
    "lec.vocab": "L’élève découvre les mots d’un imagier (image et mot dit), puis retrouve l’image du mot entendu.",
    "lec.decomp": "L’élève entend un mot, compte ses syllabes, puis les sons de chaque syllabe, et choisit une lettre pour chaque son.",
    "ort.homophones": "L’élève complète une phrase à trou avec le bon mot (et / est, a / à, son / sont…) : une astuce, un entraînement, puis une série sans aide. 19 familles indépendantes, du CE1 au CM2.",
    "lec.infer": "L’élève écoute une courte histoire et une question, puis choisit la bonne réponse parmi trois réponses illustrées.",
    "lec.indices": "L’élève écoute une phrase et touche l’image qui lui correspond. Ce sont les phrases du thème « Comprendre la phrase » de « J’infère ».",
    "lec.debut": "L’élève entend un mot, puis touche, parmi quatre images, celle dont le mot commence par le même son. Au dernier niveau, il touche la lettre du début.",
    "lec.fin": "L’élève entend un mot, puis touche, parmi quatre images, celle dont le mot finit par le même son.",
    "lec.ductus": "L’élève regarde le geste de la lettre en cursive, puis la trace avec le doigt sur des lignes de cahier.",
    "lec.graphies": "Des tuiles descendent : l’élève touche celles qui portent la bonne écriture et évite celles qui lui ressemblent (b et d, é et è…).",
    "lec.revision": "L’élève revoit des lettres et des sons qu’il a déjà travaillés : surtout ceux où il s’est trompé, et quelques anciens qu’il réussit. Rien n’est bloqué.",
    "lec.motifs": "L’élève trace avec le doigt des lignes, des ponts, des boucles… pour préparer l’écriture des lettres.",
    "gs.positionnement": "« Le défi des lettres » : l’élève entend le nom de chaque capitale et la touche parmi quatre (une question par lettre). Les lettres reconnues sont retirées de ses séries de capitales.",
    "gs.comptine": "L’élève écoute et suit l’alphabet dans l’ordre, comme une comptine.",
    "gs.comp.cap": "L’élève entend le nom d’une lettre et touche la bonne capitale.",
    "gs.comp.capscript": "L’élève voit une lettre en capitale ou en minuscule et touche la même lettre dans l’autre écriture.",
    "gs.comp.script": "L’élève entend le nom d’une lettre et touche la bonne minuscule.",
    "gs.comp.scriptcurs": "L’élève voit une lettre en minuscule ou en cursive et touche la même lettre dans l’autre écriture.",
    "gs.comp.curs": "L’élève entend le nom d’une lettre et touche la bonne lettre cursive.",
    "gs.comp.ordre": "L’élève remet des lettres dans l’ordre de l’alphabet.",
    "gs.doigts": "L’élève voit un nombre de 1 à 10 montré avec les doigts : il dit combien, touche les mains qui montrent le nombre demandé ou la boîte où il y a autant d’animaux.",
    "gs.trois": "Évaluation : pour chaque lettre du groupe, l’élève retrouve ses écritures (capitale, minuscule, cursive). Tout doit être juste.",
    "gs.syllabes": "L’élève entend un mot et indique combien il a de syllabes.",
    "gs.trouve": "L’élève entend un son puis un mot ; il touche la case de la syllabe où il entend ce son.",
    "cal.nombres": "L’élève entend un nombre et touche son écriture en chiffres parmi plusieurs nombres.",
    "gs.ccomp.ordre": "L’élève range des nombres du plus petit au plus grand.",
    "gs.ccomp.denombre": "L’élève compte des animaux et touche le nombre qui convient.",
    "gs.collections": "L’élève regarde deux enclos d’animaux et touche celui qui en a le plus, le moins ou autant que le modèle.",
    "gs.ccomp.collec": "L’élève met dans l’enclos le nombre d’animaux demandé, puis valide.",
    "cal.compare": "Deux nombres s’affichent : l’élève touche le plus grand, le plus vite possible, pendant une minute.",
    "cal.cubes": "L’élève voit des barres de dix et des cubes, et écrit le nombre représenté.",
    "cal.voisin": "L’élève écrit le nombre qui vient juste avant ou juste après un nombre donné.",
    "cal.dizaines": "Parmi six écritures, l’élève touche les deux qui décomposent bien le nombre (par exemple 40 + 5 pour 45).",
    "cal.place": "Une flèche montre un endroit sur une ligne graduée : l’élève touche, parmi six nombres, celui qui va à cette place.",
    "cal.addition": "L’élève calcule des additions et touche le résultat parmi quatre nombres. Les premières étapes montrent les animaux à compter ; « Je m’aide » montre les mains ou la file des nombres.",
    "cal.soustraction": "L’élève calcule des soustractions et touche le résultat parmi quatre nombres. Les premières étapes montrent les animaux retirés ; « Je m’aide » montre la file des nombres.",
    "cal.complements": "Une bulle montre un nombre : l’élève touche, parmi quatre bulles, celui qui va avec pour faire 10. Seule la première réponse compte ; après une erreur, une boîte de dix l’aide et il réessaie.",
    "cal.doubles": "Une bulle montre un nombre : l’élève touche son double parmi quatre bulles. Du CP au CE2, les nombres grandissent ; une étape se valide en deux séries réussies, puis revient en révision.",
    "cal.moities": "Une bulle montre un nombre pair : l’élève touche sa moitié parmi quatre bulles. L’activité ne s’ouvre que si le partage en deux est compris.",
    "cal.resous": "L’élève écoute un petit problème, lu deux fois, et touche le bon nombre parmi six. Il peut s’aider de jetons.",
    "cal.mult": "L’élève retrouve les résultats d’une table de multiplication en touchant la bonne réponse ; chaque calcul bien su dévoile une case du puzzle de Pythagore.",
    "cal.mult-bilan": "Trois jours après la fin d’une table, l’élève répond à huit calculs mélangés de cette table et des précédentes (« Je révise »). Cette révision ne bloque jamais la suite.",
    "ech.repere": "L’élève cherche le lionceau caché : il touche la case demandée (C3, par exemple) grâce à la lettre de la colonne et au chiffre de la ligne.",
    "ech.pion": "L’élève apprend comment avance le pion, puis le fait avancer ou prendre une pièce.",
    "ech.defi-pion": "L’élève relève de petits défis avec ses pions : avancer, choisir le pion qui n’est pas bloqué, prendre en diagonale, puis atteindre le bout de l’échiquier.",
    "ech.place": "L’élève voit une pièce blanche et touche une de ses cases de départ sur l’échiquier.",
    "ech.tour": "L’élève apprend comment se déplace la tour, puis la fait aller jusqu’au drapeau ou prendre une pièce.",
    "ech.fou": "L’élève apprend comment se déplace le fou, puis le fait aller jusqu’au drapeau ou prendre une pièce.",
    "ech.roi": "L’élève apprend comment se déplace le roi, puis le fait aller jusqu’au drapeau ou prendre une pièce.",
    "ech.dame": "L’élève apprend comment se déplace la dame, puis la fait aller jusqu’au drapeau ou prendre une pièce.",
    "ech.cavalier": "L’élève apprend comment saute le cavalier, puis le fait aller jusqu’au drapeau ou prendre une pièce."
  };
  var DESC_TITLE = {
    "J’additionne jusqu’à 10 sans dessin": "L’élève calcule de tête des additions jusqu’à 10, sans animaux dessinés, et touche le résultat. « Je m’aide » reste disponible.",
    "Je complète à 10": "L’élève touche le nombre qu’il faut ajouter pour arriver à 10 (7 + … = 10).",
    "Je franchis la dizaine": "L’élève calcule des additions qui dépassent 10 (8 + 5, 9 + 7…) et touche le résultat.",
    "J’ajoute des dizaines entières": "L’élève additionne deux dizaines entières (20 + 30…) et touche le résultat.",
    "J’ajoute des unités sans changer de dizaine": "L’élève ajoute quelques unités à un nombre, sans passer à la dizaine suivante (34 + 5…), et touche le résultat.",
    "Je trouve l’écart": "L’élève cherche l’écart entre deux nombres (deux rangées d’animaux à comparer) et touche le résultat.",
    "Multiplier par 1": "L’élève découvre ce que veut dire « fois 1 » et touche le résultat parmi quatre nombres.",
    "Produits de ×1 à ×6 dans l’ordre": "L’élève touche les résultats d’une table, de ×1 à ×6, dans l’ordre.",
    "Produits de ×7 à ×12 dans l’ordre": "L’élève touche les résultats d’une table, de ×7 à ×12, dans l’ordre.",
    "Produits dans le désordre": "L’élève touche les résultats d’une table, donnés dans le désordre.",
    "Trouver un facteur": "L’élève touche le nombre qui manque dans une multiplication (3 × … = 12).",
    "Trouver les deux facteurs": "L’élève touche les deux nombres dont le produit est donné ; l’un des deux est celui de la table."
  };
  function desc(id, title) { return (title && DESC_TITLE[title]) || (id && DESC[id]) || ""; }

  root.ZooCatalogueRegistre = {
    SPACES: SPACES, GROUPS: GROUPS, ACTIVITIES: ACTIVITIES, BY_TITLE: BY_TITLE, MODULES: MODEL, OUTSIDE: OUTSIDE,
    /* COMP (lettres de la GS) et CCOMP (maths de la GS) : deux listes à clés qui se recoupent (« ordre », « compare »), jamais fusionnées */
    COMP: ["cap", "capscript", "script", "scriptcurs", "curs", "ordre"], CCOMP: ["chiffres", "ordre", "denombre", "doigts", "compare", "collec"],
    module: findModule, index: index, asReference: asReference, slug: slug, DOMAINS: DOMAINS, DOMAIN_ORDER: DOMAIN_ORDER, domain: domain, gsDomain: gsDomain, gsId: gsId, gsTitle: gsTitle, lecId: lecId, lecTitle: lecTitle, DESC: DESC, desc: desc
  };
  if (typeof module !== "undefined" && module.exports) module.exports = root.ZooCatalogueRegistre;
})(typeof window !== "undefined" ? window : globalThis);
