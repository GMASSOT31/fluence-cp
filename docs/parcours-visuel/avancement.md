# Parcours visuel universel, français et maths (passation)

État au 15/12/2026 : demandé par Gabriel, publication directe après tests. **Aucune migration.** Essayé seulement avec des élèves fictifs sur les faux serveurs. Suite de la [première version sur le son « m »](../parcours-cp-visuel/avancement.md) et du [parcours GS à la carte](../parcours-gs/a-la-carte.md).

## Ce que c’est

Ma classe › fiche d’un élève. La frise de chaque matière ne change pas. Dans le détail de **chaque étape de chaque parcours**, les deux mêmes boutons :

- **✏️ Modifier** : les activités de cette étape, pour cet élève seulement. Cartes reliées entre « Départ » et « Sortie », **+** entre deux cartes, **⬆ Monter / ⬇ Descendre / ✕ Retirer** (boutons de 44 px, au doigt), aperçu « Ce que l’élève verra », rien n’est enregistré avant « Enregistrer pour … ».
- **▶️ Simuler** : part de la situation de l’élève aujourd’hui et de son parcours enregistré ; à chaque pas « ✅ Série réussie » ou « ❌ Essai non réussi » ; « ⏩ Aller à l’étape », « ⤺ Pas précédent », « ↩ Recommencer ». **N’écrit rien.**

## Couverture (tous les parcours qui existent aujourd’hui)

| Parcours | Frise | Modifier par étape | Simuler |
|---|---|---|---|
| Lecture CP (sons) | oui | oui, **chaque son** | oui, vrai « Ma mission » du Zoo de Lecture |
| Lecture GS (étapes de lettres) | oui (vue GS gardée) | oui : les « + » de la vue GS s’affichent après « Modifier » (insertions, fréquences « cette étape / à chaque étape / une sur deux », « À poursuivre » après GS : inchangés) | oui, vrai accueil GS |
| Maths CP (paliers) | oui | oui, **par palier** : ordre et choix des activités du palier | oui, vraie mission du Zoo de Calcul |
| Maths GS | oui (nouvelle : la frise GS s’affiche dans la carte Maths) | oui, **par palier de GS** (nombres de 1 à 3, de 1 à 5…) : activités ajoutées après les nombres du palier | oui, vrai accueil GS du calcul, ou vraie mission dès qu’un palier est modifié |
| Maths CE1 | oui | oui, **par palier de CE1** (chaque étape « jusqu’à 1 000 ») : activités ajoutées après « Écouter » | oui, vraie mission CE1 |
| Lecture CE1 | n’existe pas | – | – |

Aucun parcours n’a été inventé : CE1 n’existe qu’en calcul, il n’y a ni CM1 ni CM2.

## Comment c’est construit (pour ajouter un niveau)

Un seul éditeur et un seul simulateur dans pedagogie.js (`pvTools`, `pvEditor`, `pvSim`, `pvWalk`), alimentés par un **adaptateur** par famille : `pvLec` (Lecture CP), `pvGs` (Lecture GS), `pvCalc` (Maths). Un adaptateur dit : le moteur (`eng`), le titre de l’étape, la boucle habituelle et la boucle propre (`base`, `own`), les verrous (`lock`), le nettoyage (`clean`), comment enregistrer (`save`), et comment reconnaître que la simulation est dans l’étape (`inStep`). Sans `own`, pas de bouton « Modifier » : le texte `noEdit` dit pourquoi et où régler (ne sert plus qu’à une étape sans palier). Pour un nouveau niveau de maths : donner ses paliers à `CalcEngine.gradeBands` et un `stepKit` dans calcul/enseignant.js.

Deux moteurs, chacun dans un cadre invisible ouvert en aperçu (ni compte élève, ni jeton, ni client du serveur) : `PV.zoo` = `zoo-connecte.html?apercu=1`, `PV.calc` = `labo-calcul.html?apercu=1`. Chacun expose `window.ZooSim` (`load`, `state`, `step`, `avail`).

**Aucune règle n’est recopiée côté enseignant.** La décision de l’accueil a été sortie dans une fonction que le vrai accueil et le simulateur appellent tous les deux :

- Zoo de Calcul : `setRoute` et `homeNow()` de labo-calcul.html (`home()` s’en sert) ; GS : `now()` de calcul/gs-calcul.js (`home()` s’en sert), série rangée par `ZooGSData.calcRecord` (copie de la règle du serveur, déjà utilisée) ;
- Lecture GS : `nowOf()` et `seriesRecord()` de gs-lecture.js (`home()` et `end()` s’en servent) ;
- Lecture CP : `mission()` (inchangé).

Une série simulée en maths CP / CE1 = une réussite de plus sur l’étape (règle de `lab_student_submit_round`) ; un exercice donné réussi est marqué fait.

## Stockage du palier de maths (CP, GS, CE1 ; sans migration)

`settings.calcPaths.byStep = { students: { idÉlève: { "cp:<palier>": [activités], "gs:r2": […], "ce1:c100": […] } } }`. La clé n’existe que pour un palier modifié ; elle disparaît au retour au parcours habituel. Une clé d’un autre niveau que celui de l’élève est ignorée (elle revient si l’élève revient à ce niveau).

- **GS et CE1 (calcul/engine.js v18)** : `pathFor(…, "gs" | "ce1")` ajoute `byBand` (clé du palier → activités) ; `gradeBands(niveau, …)` rend les paliers réels `[{key, steps}]` (GS : `r1`…`r4` = tranche de nombres des étapes GS ; CE1 : une étape de nombres = un palier, clé = son identifiant) et `gradeSteps` les met bout à bout : la mission (`gradeMission`), la frise, le simulateur (`bandOf`, `avail` de labo-calcul.html) et l’éditeur (`bandKit` / `stepKit` de calcul/enseignant.js v78) lisent ce même découpage. Sans parcours réglé, les autres paliers gardent les nombres du niveau. Les activités ajoutées prennent, comme dans un parcours complet de GS ou de CE1, les étapes du palier de CP de même rang. **En GS**, un palier modifié fait passer l’accueil de l’élève à « Ma mission » (un seul bouton), comme tout parcours personnalisé de GS : c’est écrit dans l’éditeur.
- Règles communes du CP : `pathFor(…, "cp")` ajoute `by` **seulement en CP** ; `stepLoopClean` ; `pathSteps`, `missionLevels`, `ready` en tiennent compte. Les autres paliers gardent l’ordre habituel ; sans parcours réglé, ils gardent l’ordre de la mission.
- Verrous : « Écouter » reste en premier et ne se retire pas (un calcul attend ses nombres) ; les **échecs** ne s’ajoutent ni ne se retirent par palier (le serveur vérifie les échecs sur le parcours complet).
- Écriture : `calcStepSave(élève, palier, activités, niveau)` d’enseignants.html : cette clé seulement, palier qui existe dans le niveau actuel de l’élève, élève de l’enseignant connecté seulement, sans passer par `pStore` : le verrou du parcours individuel (#558), le parcours de la classe et le parcours complet de l’élève sont inchangés.

## Essais

`python3 tools/build_test_pages.py && node tools/test_parcours_universel.js` (16 contrôles) : règles du palier CP, GS et CE1 (sans navigateur) ; **GS et CE1 : palier modifié dans l’éditeur, enregistré pour un élève et un palier, puis vraie page de l’élève et simulateur comparés pas à pas (GS 19 pas, CE1 9 pas), puis retiré** ; syntaxe ES2018 des écrans élèves ; matrice des boutons par famille ; **simulateur comparé pas à pas à la vraie page de l’élève** en Maths CP (15 pas : exercice donné, échecs, palier modifié), CE1 (8 pas), GS (11 pas : deux séries d’affilée, aide après deux échecs) ; comptine GS ; enregistrement d’un palier pour un élève et un palier, retour au parcours habituel ; Lecture GS ; rien d’écrit ni envoyé ; téléphone 375 au doigt ; écrans élèves en iPad ancien simulé. `window.__labFixture` (faux serveur du calcul) donne l’état de départ d’un élève fictif.

Aussi : `test_parcours_cp_visuel.js` (Lecture CP, 15 contrôles) et `test_gs_carte.js` (Lecture GS, 21 contrôles).

## Limites connues, non vérifié

- **Échecs : ni ajout ni retrait par palier, à tous les niveaux.** Vérifié dans `lab_student_submit_round` (migration `20261224`) : une série d’échecs n’est acceptée que si le **parcours complet** de l’élève ou de sa classe (`calcPaths.students / classes … steps`) contient « echecs » et la leçon dans `chess`, ou si elle est donnée en exercice. Le serveur ne lit pas `byStep`. L’éditeur ne propose donc jamais les échecs dans « + » et ne laisse pas les retirer : ce que l’élève voit et ce que le serveur accepte restent identiques (contrôlé dans le test). Les échecs déjà dans le parcours complet restent à leur place. **Pour les régler par palier, il faudrait une migration** de `lab_student_submit_round` (accepter aussi « echecs » dans une boucle `byStep` de l’élève, avec la liste des leçons) : à décider par Gabriel, base jamais touchée ici.
- En GS et CE1, une activité ajoutée n’a d’étapes que si le palier de CP de même rang en a (sinon la carte dit « pas d’étape dans ce palier : sautée » et le choix est grisé).
- **Lecture GS** : la comparaison automatique avec la page de l’élève porte sur le démarrage et la règle des séries ; le simulateur appelle les mêmes fonctions que l’accueil. La « vérification ponctuelle » d’une lettre du défi n’est pas simulée (un mot le dit) ; le défi des lettres est simulé « tout reconnu » ou « rien reconnu ».
- La simulation se fait en mode classe avec les réglages du compte enseignant : ni mode maison, ni hors classe, ni copie de réglages posée par l’admin sur une classe, ni file d’imagiers de la classe. Roues et évolutions d’animaux ne sont pas montrées.
- **Aucun matériel réel** : téléphone, doigt et iPad ancien sont simulés dans Chromium.
