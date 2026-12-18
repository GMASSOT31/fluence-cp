# Parcours GS à la carte, lot 3 : catalogue, quantité par tour, placement manuel (passation)

État au 18/12/2026 : **PR en brouillon, à valider par Gabriel. Rien n’est publié. Aucune migration.** Essayé seulement avec des profils fictifs sur les faux serveurs. Suite de [GS à la carte](a-la-carte.md) (#553) et du [moteur des progressions](../parcours-personnalisables/moteur-progressions.md) (#572).

## Ce que voit l’enseignant

Ma classe › fiche d’un élève de GS › carte Français › « 🧭 Son parcours ».

1. **Catalogue du « + »**. Le « + » était déjà sur chaque flèche de la boucle (départ compris) ; il ouvre maintenant :
   - cinq activités insérables : 🚀 J’entends le début, 🏁 J’entends la fin, 🖼️ **J’entends** (nouveau : un exercice = un son de la progression de l’enseignant qui a l’exercice), 🧠 J’infère, ✍️ Je trace la lettre ;
   - une liste repliée « Autres activités du Zoo : pas encore insérables ici (9) », **sans bouton**, avec la raison précise de chacune (voir « Exceptions »).
2. **Combien d’exercices à chaque tour ?** : 1 (par défaut) à 4, par insertion. Exemple essayé : 2 « J’entends » puis 1 « J’infère » à chaque étape. Le nombre se change aussi sur l’insertion déjà posée. Pas de quantité pour Ductus « lettres de l’étape » (il suit les lettres de l’étape).
3. **Placement manuel du parcours** : toucher une étape de la frise › « 📍 Placer l’élève ici » › confirmer. En avant comme en arrière, sans diagnostic. Bandeau jaune « Placé par vous à l’étape N le … » avec « Retirer le placement ».
4. **Placement dans une activité** : sous la boucle, chaque activité insérée montre ses ronds (paliers, sons, séries, lettres) ; toucher un rond place l’élève à cet endroit de l’activité ; « Retirer le placement » en dessous.
5. **« Ce que cet élève verra ensuite » et « ▶️ Simuler »** utilisent les mêmes règles que « Ma mission » : étape placée, « exercice 1 sur 2 », activité suivante.

## Règles

- **Chaque activité garde sa progression propre.** La place dans la boucle dit *quand* ; la progression de l’activité dit *quoi* (palier suivant, son suivant, série suivante, lettre suivante).
- **Tour** : le tour d’une insertion est fini quand le nombre demandé d’exercices est joué, réussis ou non (un exercice raté revient au tour suivant). S’il reste moins d’exercices que demandé, le tour se ferme avec ce qu’il reste : **aucun verrou après le dernier tour**, activité finie = sautée.
- **Reprise** : le compteur du tour est sauvegardé ; un élève qui quitte après le 1er exercice sur 2 retrouve « exercice 2 sur 2 » au même endroit.
- **Anciennes insertions** (sans quantité) : inchangées, un exercice par tour ; un tour déjà fait avant ce lot reste fait.
- **Placement, rien n’est effacé ni validé en bloc** :
  - en avant : les étapes (ou paliers) d’avant sont « sautées » : ni validées, ni effacées, simplement plus proposées ; les compteurs et la toile ne les comptent pas comme réussies ;
  - en arrière : ce qui était déjà validé à partir de l’endroit choisi est « à refaire » (même règle de réussite qu’avant) ; l’ancienne validation et sa date restent dans l’historique ; une fois refait, la suite reprend ;
  - retirer le placement : l’élève revient à sa place d’après son historique réel ; ce qu’il a réussi pendant le placement reste acquis.
- **Sans placement et sans quantité, rien ne change** : mêmes règles et même rendu des lettres GS, des élèves de CP et de CE1, des entraînements libres, des exercices donnés et du hors classe.

## Exceptions du catalogue (dites à l’écran, pas de menu inopérant)

| Activité | Pourquoi elle n’est pas insérable dans la boucle GS |
| --- | --- |
| 👂 J’écoute, ✏️ J’écris | leur fin de série enchaîne sur la mission du CP (étape suivante, limite de deux sons d’avance, évolution de l’animal) : pas de retour sûr vers la mission GS |
| 📖 Je lis | lecture d’une minute mesurée ou enregistrée pour l’enseignant : pas de palier validable seul |
| 🧩 Je comprends | mots à lire seul, parmi les sons déchiffrables du CP |
| ✂️ Je décompose | branchement possible comme « J’entends », pas encore fait ni essayé |
| 🗂️ J’apprends des mots | les imagiers passent par la file de la classe et les exercices donnés, que l’accueil GS n’affiche pas |
| 🎹 Tuiles des sons | exercice ponctuel, pas de progression propre |
| 🔤 Activités des lettres | déjà la boucle elle-même |
| ➕ Maths | autre page, autre sauvegarde : se règle dans la carte Maths |

## Stockage (sans migration)

- Insertion : `settings.paths.gs.inserts.students[id][]` reçoit `n` (2 à 4 ; absent = 1).
- Placement : `settings.paths.gs.place = { students: { id: { path: {at, ts}, acts: { act: {k, ts} } } } }` (`at` = étape, `k` = rang dans l’activité). Nettoyé par `ZooGSCarte.placeClean`, gardé par `pathsClean` d’enseignants.html.
- Élève : `progress.gs.place = { path: {ts, at, redo}, acts: { act: {ts, k, redo} } }` = liste figée de ce qui est « à refaire », écrite une fois par placement (reconnu par `ts`), jamais supprimée si le réglage est absent ; `progress.gs.carte = { loop, pass }` = tours de « J’entends » ; tours des autres activités dans leur propre `loop` / `pass` (`progress.xact[act]`, `progress.infer`, `progress.ductus`). L’historique (`progress.gs.lecture`, `progress.phono`, etc.) n’est jamais réécrit par un placement.

## Code

`gs-carte.js` v2 (`ACTS`, `OFF`, `placeClean`, `resolve`, `sync`, `pathView`, `pathCommit`, `unitCommit`, `paliers`, `insState`, `route`, `suite`, `ahead`) · `gs-lecture.js` v17 (`pathFull`, `viewOf`, `carteNow`, `carteTarget`, `carteEnd` ; les règles et le rendu des lettres ne sont pas modifiés, le moteur reçoit seulement une vue du parcours quand il y a un placement) · zoo-connecte.html (`gsPlace`, `gsTour`, unités forcées de `xaStart` / `inferStart` / `phonoStart`) · pedagogie.js v109 (`gsCarteView`, `gsxPlace`, `gsxPlaceSave`) · `ZooInfer.serie` (tools/inferences/code.js, fichier refabriqué) · `xaProgClean` et `ZooDuctus.progressClean` gardent `pass`.

## Essais

`python3 tools/build_test_pages.py && node tools/test_gs_catalogue_placement.js` (20 contrôles, port 8823, `CAPTURES=dossier` pour les captures) :
- règles pures (5) : quantité et dernier tour, placement avant / arrière, anciennes données, catalogue ;
- vrais écrans enseignant : catalogue et exceptions, quantité 2 + 1, enregistrement, placement en avant, Simuler pas à pas, placement dans une activité puis retrait, placement en arrière, téléphone 375 × 667 ;
- vrais écrans élève : 2 « J’entends » puis 1 « J’infère » joués par les vrais boutons, dernier tour sans verrou, reprise après fermeture au bon exercice, ancienne insertion, « Ma mission » à l’étape placée (avant, arrière), activité placée, « À poursuivre » après GS, élève de CP inchangé.

`node tools/test_gs_carte.js` (21 contrôles de #553) passe sans modification.

## Limites connues, non vérifié

- **Aucun matériel réel** (ni tablette, ni iPad iOS 12), voix coupée dans les essais.
- Placement manuel fait pour le **parcours GS de français et ses activités insérées seulement** ; pas encore pour le CP (seul le diagnostic de lecture pose `settings.start`), ni le CE1, ni les maths.
- Placer dans une activité n’a d’effet pour l’élève que si elle est insérée dans sa boucle (ou proposée dans « À poursuivre »).
- Placement en arrière : les tours des activités insérées déjà joués à ces étapes ne sont pas rejoués.
- Un exercice raté de « J’entends » / début / fin compte dans le tour ; « Recommencer » tout de suite compte comme l’exercice suivant du tour.
- « J’entends » réussi par un élève de GS reste acquis pour ce son quand il passera en CP, et marque le son comme commencé (🔒 dans la progression des sons).
- Dans la liste de la classe (tuile, barres, « en retard »), l’avancement reste calculé sur l’historique réel : un élève placé en avant peut y paraître en retard. La fiche, elle, suit le placement.
- Insertion et placement par élève seulement (pas pour toute la classe d’un coup).
- Une page enseignant restée ouverte avec l’ancienne version peut effacer `n` et `place` en enregistrant : fermer et rouvrir l’onglet après publication.
- Lettres GS « Choix proposés de 2 à 8 » (#574, arrivé sur `main` pendant ce lot) : repris dans cette branche ; seul conflit = numéros de version des scripts, réglé ; ses règles et son rendu ne sont pas modifiés (`node tools/test_gs_choix.js` passe).
