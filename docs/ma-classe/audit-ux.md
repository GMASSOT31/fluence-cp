# Ma classe, tour de contrôle — audit UX et cahier des charges

**État au 07/12/2026 : validé par Gabriel (« fais toutes les recommandations »). Avancement des lots : `avancement.md`.** Demande de Gabriel : faire de « Ma classe » la tour de contrôle de l'enseignant (qui fait quoi, à qui donner la tablette, quoi lui donner, retardataires, compétences à revoir en grand groupe, données précises par élève, synthèse Lecture + Calcul), en plein écran, sans friction.

## Choix de Gabriel (07/12/2026)
- **Ordre de la liste** : « à voir d'abord » par défaut (alphabétique en un geste).
- **Plein écran** : toujours en grand (menu en colonne d'icônes permanente), pas de bouton « Agrandir ».
- **Lecture + Calcul** : tout réuni dans Ma classe quand le Calcul est activé (lot 7, en dernier) ; la bascule ne reste que pour « Pédagogie ».
- **Démarrage** : après lecture, Gabriel a demandé de mettre en œuvre tous les lots et de les publier sans lui redemander.

## Méthode
- Pages de test (`python3 tools/build_test_pages.py`, port 8766), parcourues avec Playwright en 1366 × 768, 1024 × 768 et 375 × 667.
- Lecture : `enseignants-test.html?teacher=1&pedago=1&enligne=1&cadeaux=1&fluence=1&aide=1` (14 élèves). Calcul : `?role=admin&enligne=1&pedago=1` + faux jeton, `CalcTeacher.sw.c.click()`. Aussi `?teacher=1&vide=1` et l'admin.
- Limite : classe de test et gestes simulés, pas d'observation en classe.

## Mesures

| Écran | Premier prénom à | Élèves visibles à l'ouverture | Hauteur de page (tout déplié) |
|---|---|---|---|
| Ordinateur 1366 × 768 | 461 px (60 % de l'écran) | 14 sur 14 | 1 390 px (3 956 px) |
| Tablette 1024 × 768 | 461 px | 10 sur 14 | 1 531 px (4 438 px) |
| Téléphone 375 × 667 | 584 px (88 %) | 4 sur 14 | 1 832 px (6 214 px) |

La classe occupe 846 px sur 1 366 de large (62 %). Fiche élève : 1 860 px (ordinateur), 2 708 px (téléphone).

![Ma classe sur ordinateur](audit-ux/01-ma-classe-ordinateur.jpg)
![Ma classe sur téléphone](audit-ux/02-ma-classe-telephone.jpg)

## Tâches réelles, en gestes

| Question en classe | Aujourd'hui | Gestes | Verdict |
|---|---|---|---|
| Qui est sur le Zoo maintenant ? | 📱 bleu sur la carte ; on ne sait pas ce que fait l'élève | 0 | à compléter |
| À qui donner la tablette, pour quoi faire ? | Aucune réponse directe : déplier 5 groupes ou ouvrir les fiches une à une | 5 à 28 | manque |
| Qui est en retard, qui a des besoins ? | Couleur visible ; la raison est dans la fiche ou un filtre | 0 puis 2 par élève | à compléter |
| Quelle compétence revoir en grand groupe ? | Seulement les confusions ; rien sur les sons ou activités ratés par la classe | — | manque |
| Où en est précisément tel élève ? | Fiche claire ; détail à 3 niveaux (fiche › Tous les résultats › Voir le détail) | 1 à 3 | bien |
| Écouter / valider une lecture | Fiche ou « À faire » ; proposition de la tablette validée en un geste | 2 à 3 | bien |
| Donner un exercice | Fiche › Donner › choisir › confirmer ; bouton sous l'écran ; un élève à la fois | 4 + défilement | à alléger |
| Remettre un cadeau | Déplier le groupe, « ✅ Remis » | 2 | bien |
| Voir Lecture et Calcul d'un même élève | Basculer, retrouver l'élève, rouvrir la fiche ; jamais ensemble | 3, contexte perdu | manque |

## Frictions (de la plus gênante à la moins gênante)

1. **Forte — la liste ne guide pas l'action.** La carte ne porte que pastille + prénom (décision du 23/11). Le « quoi » (son en cours, blocage, confusion, lecture à écouter, exercice donné) est un écran plus loin.
2. **Forte — « À faire aujourd'hui » est sous la liste, replié, rangé par type de problème.** 5 groupes à déplier ; un même élève (Inaya) dans 4 groupes ; les 12 filtres de « Filtrer par » redisent la même chose (3 chemins pour une information). ![À faire, tout ouvert](audit-ux/04-a-faire-ouvert.jpg)
3. **Forte — pas de plein écran.** Bandeau (110 px), menu (290 px), titre, en-tête de classe et rangée « QR codes / Araignées » passent avant les élèves.
4. **Moyenne — aucune vue grand groupe ni diagnostic.** « La classe en chiffres » compte des minutes et des exercices, pas des compétences ; pas de tableau élèves × compétences.
5. **Moyenne — Lecture et Calcul séparés jusque dans la classe.** La bascule change tout l'espace et fait perdre l'élève ouvert. ![Ma classe du Calcul](audit-ux/05-ma-classe-calcul.jpg)
6. **Moyenne — fiche élève très bonne mais longue.** « Donner un exercice » sous l'écran ; parcours GS/CP/CE1 (réglé une fois par an) toujours affiché ; toile petite. ![Fiche](audit-ux/03-fiche-eleve.jpg)
7. **Légère** — légende des couleurs permanente (2 lignes) ; « 11 h 57 » sans libellé ; « Changer le parcours » et « Corpus de la classe » avant « À faire » ; pastilles rouges du menu sans explication ; fiche Calcul de test avec « Du premier coup 304 % », « Rapidité 750 % » (à plafonner ou vérifier) ; 14 demandes successives au démarrage avec écran vide.

## À garder
« Pour lui maintenant » de la fiche ; validation d'une lecture et remise d'un cadeau en un geste ; exercice proposé automatiquement ; pastille « sur le Zoo » ; 4 couleurs ; ‹ Précédent / Suivant › ; vitesse depuis le 04/12.

## Cahier des charges : sept lots (une PR par lot)

| Lot | Problème résolu | Ce que voit l'enseignant | Priorité | Effort | Base | Décisions touchées (CLAUDE.md §6) |
|---|---|---|---|---|---|---|
| **1. Plein écran** | Friction 3 | Menu en colonne d'icônes, bandeau sur une ligne, en-tête de classe sur une ligne (nom, ↻, heure, « ⋯ » avec QR codes et Araignées) ; les élèves commencent en haut et prennent la largeur. + structure affichée pendant le chargement. | 1 | petit | aucune | « Menu de l'espace enseignant » (5 entrées gardées, en icônes ; nom visible sur téléphone conservé) ; « Bloc de la classe » du 18/11 |
| **2. Cartes qui disent quoi** | Frictions 1, 2 | Carte = pastille, prénom, « son m · prochaine étape : J'écris », et l'alerte la plus importante (🎧 à écouter tablette 3, ⚠ bloqué sur f, 🔀 b / d, 💤 12 jours). 4 boutons de filtre (Tous, À aider, Sur le Zoo, Pas venus) à la place des 12. Tri « à voir d'abord » ou alphabétique. | 1 | moyen | aucune | « Ma classe en fiche élève » du 23/11 (liste = pastille + prénom, alphabétique) : **modifiée, à valider** |
| **3. « Maintenant »** | Tâches « qui fait quoi », « à qui donner la tablette » | Colonne de droite (en haut sur téléphone) : « Sur le Zoo » avec l'activité en cours ; « Tablette libre ? Donnez-la à… » (3–4 prénoms classés : pas venu, en retard, exercice donné non fait) ; « À régler en un geste » (valider, remis). | 1 | moyen | aucune | Présence du 01–03/12 : pour afficher l'activité, la tablette ajoute `progress.liveAct` à sa sauvegarde d'une minute (zoo-connecte.html, labo-calcul.html ; JSON libre) |
| **4. Diagnostic** | Friction 4, retardataires | Onglet « Diagnostic » : tableau élèves × compétences (Phono, Écoute, Dictée, Lecture, Compr., Vitesse, Calcul si activé), cases colorées en % de l'attendu, tri par colonne ; groupes de besoin automatiques avec « Donner l'exercice au groupe ». | 2 | moyen à gros | aucune | « Remédiation » (jalon 7) : un exercice par élève, inchangé ; l'attribution à un groupe écrit `settings.assign` élève par élève |
| **5. Grand groupe** | Friction 4 | Onglet « Grand groupe » : 3 cartes au plus (son le plus raté, confusion la plus répandue, activité la plus faible) + « Montrer au tableau » (fenêtre d'aperçu existante). | 2 | petit à moyen | aucune | « Visualiser un exercice » (réutilisé tel quel) |
| **6. Fiche resserrée** | Friction 6 | Prénom et actions collés en haut ; 2 colonnes sur grand écran (« Pour lui maintenant » / chiffres + toile agrandie) ; parcours dans « ⋯ » ; « Tous les résultats » en grille sons × activités ; onglets Lecture / Calcul dans la fiche. | 2 | moyen | aucune | « Ma classe en fiche élève » (même contenu, autre disposition) ; « un seul endroit par élève » (renforcé) |
| **7. Lecture + Calcul réunis** | Friction 5 | Si le Calcul est activé : 2 pastilles par élève (📖, ➕), une présence, un seul « à faire » ; la bascule Lecture / Calcul ne sert plus qu'à « Pédagogie ». | 3 | gros | aucune | Bascule Lecture / Calcul ; « en mode Calcul, Ma classe a la même structure et un fond vert d'eau » : **modifiées, à valider** |

Ordre conseillé : 1, 2, 3 (la tour de contrôle), puis 6, 5, 4, et 7 en dernier (deux programmes à réunir : `pedagogie.js` et `calcul/enseignant.js`).

## Maquettes

Vue « Pilotage » (lots 1 à 3) :
![Pilotage](audit-ux/m-pilotage.jpg)

Vue « Diagnostic » (lot 4) :
![Diagnostic](audit-ux/m-diagnostic.jpg)

Vue « Grand groupe » (lot 5) :
![Grand groupe](audit-ux/m-grand-groupe.jpg)

## Repères techniques pour la mise en œuvre
- Données déjà calculées par `analyse()` de `pedagogie.js` : `cur`, `blocked`, `err`, `valid`, confusions (`stats.conf`), `pendingRecs`, `r.gifts`, `propose()` (exercice suggéré), `axes()` (% de l'attendu). La « prochaine étape » d'un élève est à dériver des mêmes règles que `missionBase` du Zoo.
- Calcul : `calcAxes`, `progress.hist` (`calcul/enseignant.js`).
- Chaque lot : `python3 tools/check_syntax.py`, faux serveurs, 375 × 667, puis accord de Gabriel avant fusion.
