# Positionnement autonome en décodage (CP) — passation

État au 18/12/2026 : **PR en brouillon à valider, rien de publié, aucune migration** (réglages et progression = JSON libres déjà transmis).
Ce n’est pas un diagnostic d’encodage, et il ne remplace pas le [diagnostic accompagné](../diagnostic-lecture/avancement.md), qui reste inchangé dans la fiche.

## Ce que voit l’enseignant

- **Attribuer** : uniquement par l’éditeur du parcours (Ma classe › fiche de l’élève › détail d’une étape de lecture CP › « ✏️ Modifier »), bouton « + » à n’importe quel emplacement, tout début compris. Entrée « 📍 Diagnostic de positionnement », couleur ambre et badge écrit « 📋 Évaluation ». « Enregistrer pour Prénom » l’attribue. Pas de raccourci dans « ⋯ », pas de page ni de tuile à part, pas dans le parcours de la classe, pas dans le hors classe, jamais par défaut.
- **Une passation par attribution**. Pour en redonner une : « ↻ Réattribuer (nouvelle passation) » sur la carte une fois faite, ou « + » à une autre étape. Une seule attribution à la fois par élève.
- **Traiter le résultat** : Ma classe › Pilotage en direct, cadre « 📍 Positionnements à examiner · N » en haut de la colonne « Maintenant » : une ligne « Prénom · Positionnement à examiner » par élève de la classe affichée dont la passation est terminée (jamais deux lignes pour un élève, jamais les élèves d’un autre enseignant). Un clic ouvre le rapport par-dessus, sans la fiche.
- **Rapport** : source « positionnement autonome », étape suggérée ou fourchette, preuves (étapes observées, résultats par type de question, « Je ne sais pas »), limites écrites, tableau des questions par étape (réussi / fragile / non réussi, le reste = non observé), suggestion ciblée « Je lis » seulement si une étape est réussie de justesse.
- **Décider** : « Appliquer », « Choisir une autre étape » + « Confirmer », ou « Ignorer ». Rien n’est appliqué avant ce geste. Confirmation « Étape enregistrée ✓ · rapport traité » (ou « Pas encore enregistré » + « Réessayer »). L’élément sort alors de la liste ; le rapport reste dans « Rapports déjà traités », avec « Modifier la décision ».
- **Effet d’« Appliquer »** (mêmes réglages que le diagnostic accompagné) : étape pas encore validée → étape de départ `settings.start` ; étape en cours → rien ; étape déjà validée derrière lui → un exercice « Je lis » en tête de mission. Aucun son n’est validé, rien n’est effacé, le compte de l’élève n’est pas modifié.

## Ce que voit l’élève

Dans « Ma mission », à l’endroit choisi : « 🔎 Je montre ce que je sais lire ». Consigne dite et rejouable (🔊), deux exemples guidés non notés, puis les questions. « 🤷 Je ne sais pas » et « ⏸ J’arrête pour l’instant » toujours là. Aucun retour juste / faux, ni score, ni pièce. Fermer la page garde les réponses : il reprend à la même question. À la fin, le parcours reprend normalement. Jamais en Mode Maison ni hors classe. Un exercice donné par l’enseignant passe avant.

Trois types de questions, toutes en lecture silencieuse (la voix ne lit jamais ce qui est écrit) :
- `sy` syllabe écrite → image qui commence pareil (le nom des images peut s’écouter) ;
- `mi` mot écrit → image (pièges qui commencent par les mêmes lettres ; sinon la question est « facile » et ne prouve rien seule) ;
- `im` image → mot écrit parmi quatre écritures qui diffèrent d’un graphème (l’image n’est jamais nommée).

## Règles (sans IA, sans micro, sans temps)

`positionnement.js` (`ZooPosit`, ES5) :
- étape d’une question = le son le plus tardif nécessaire, dans l’ordre des sons de l’enseignant ;
- étape vérifiable = au moins 2 questions dont 1 « fine » ; réussie = au moins 2 justes, 3 sur 4, dont 1 fine ; fragile = plus de la moitié ; sinon non réussie ;
- recherche par sauts puis par moitiés, confirmation (3ᵉ question de chaque côté de la frontière, 4ᵉ si 2 sur 3), sondage de l’étape juste sous la frontière ; plafond 24 questions ; pas d’arrêt au temps ;
- réussite au-dessus d’un échec = « contradiction » : signalée, ne valide ni elle-même ni les étapes intermédiaires ;
- doutes écrits dans le rapport : données insuffisantes, « Je ne sais pas » nombreux, zone non encadrée, plafond, fourchette large, fin de banque, pas de recul sur un simple doute ;
- place de la bonne réponse équilibrée par blocs de quatre, ordre différent à chaque attribution.

Banque : `positionnement-banque.js`, **fabriquée** par `node tools/positionnement_banque.js --ecrire` à partir de la banque de mots d’exo-data.js (203 questions, 43 étapes vérifiables de l’ordre par défaut). Ne pas la modifier à la main.

## Données

- Réglage enseignant `settings.posit[élève] = { asg: { ts, son, pos }, decs: { ts de la passation: { t: ok | other | ignore, son, how, at } } }` (`window.pedaPosit`). `pos` = nombre d’activités de la boucle avant lui.
- Élève `progress.posit = { runs: [{ ts, st, ans: [{ id, r }], done, end }] }` (3 dernières ; `r` = 1 juste, 0 faux, -1 « Je ne sais pas » ; aucun temps).
- Fichiers : `positionnement.js`, `positionnement-banque.js`, `positionnement-ui.js` (rapport, `ZooPositUI`), zoo-connecte.html (vue `v-posit`, `positDue`, `positStart`, `positAsk`, `positEnd`), pedagogie.js v113 (`poBox`, `pvLec`), enseignants.html.

## Recette

`python3 tools/build_test_pages.py && node tools/test_positionnement.js` (24 vérifications, élèves fictifs, faux serveurs ; `CAPTURES=dossier` pour les images).

## Limites connues

- Jamais essayé avec de vrais élèves ni sur une vraie tablette (téléphone 375 × 667 et ancien iPad seulement simulés).
- Quatre choix : un élève qui répond au hasard est placé trop loin (plus de 3 étapes) dans environ 4 % des simulations.
- Étapes sans assez de questions, donc non vérifiables : h, en, oin, ti, un. Elles restent « non observées ».
- Premières étapes (voyelles, l, f…) : surtout « syllabe → image », qui demande aussi d’entendre le début du mot ; le nom des images peut s’écouter.
- La durée de 4 à 6 minutes est une estimation (14 à 16 questions en moyenne, 24 au plus), non mesurée.
- Les images sont des émojis : leur dessin change selon l’appareil.
- La ligne de Pilotage apparaît quand Ma classe relit les résultats (ouverture, « ↻ », retour sur la page), pas à la seconde.
- Un élève de GS en lecture n’a pas cette entrée (éditeur du CP seulement).
