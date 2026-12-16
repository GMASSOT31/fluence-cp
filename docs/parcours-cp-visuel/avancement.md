# Parcours CP visuel et simulateur pas à pas (passation)

> **Depuis le 15/12/2026 (soir)** : les deux boutons existent sur **chaque son** et sur les autres parcours (GS, maths). Lire [le parcours visuel universel](../parcours-visuel/avancement.md) ; `PV_STEP` et le lien « Nouveau : modifier ou simuler l’étape m » n’existent plus. Le reste de cette page (règles, stockage du français) reste vrai.

État au 15/12/2026 : **première version, sur UNE étape du parcours de lecture CP : le son « m »**. Demandé par Gabriel, publication directe après tests. Aucune migration. Essayé seulement avec des élèves fictifs sur les faux serveurs.

## Ce que c’est

Ma classe › fiche d’un élève de CP › carte Français : la frise des sons ne change pas. Dans le détail du son « m », deux boutons :

- **✏️ Modifier** : les activités de cette étape, pour cet élève seulement.
  - Une carte par activité, reliées de haut en bas, entre « Départ » et « Sortie ».
  - Sur chaque carte : ce que l’activité contient pour ce son (lettre à tracer, syllabes / mots / texte, nombre de séries à réussir), « pas d’exercice pour ce son » si le Zoo n’a rien, « déjà fait » si l’élève l’a fait.
  - **+** entre deux cartes : ajoute une activité à cet endroit (Je trace la lettre, J’entends le début / la fin, J’infère, Je décompose, J’apprends des mots, ou une activité habituelle retirée).
  - **⬆ Monter / ⬇ Descendre / ✕ Retirer** : boutons de 44 px, utilisables au doigt sur téléphone. Pas de glisser-déposer dans cette version (non fiable au doigt).
  - « Je comprends » reste après « Je lis » (règle du Zoo, `ZooExo.pathClean`) : un message l’explique.
  - **Aperçu « Ce que l’élève verra dans Ma mission »**, recalculé à chaque changement avec sa progression.
  - Rien n’est enregistré avant **« Enregistrer pour … »**. « Annuler » abandonne. « ↩ Parcours habituel » puis « Enregistrer » retire la modification.
- **▶️ Simuler** : part de la progression de l’élève aujourd’hui et de son parcours enregistré. À chaque pas, « ✅ Série réussie » ou « ❌ Essai non réussi », et l’écran montre ce que « Ma mission » lui proposerait ensuite. « ⏩ Aller à l’étape m », « ⤺ Pas précédent », « ↩ Recommencer ».
  - La simulation **n’écrit rien** : ni réglage, ni progression, ni score, ni pièce, ni récompense.

Sur un autre son, un lien « Nouveau : modifier ou simuler l’étape m » y mène. Rien pour un élève de GS, ni pour l’élève d’un collègue (admin).

## Comment la simulation suit les vraies règles

Aucune règle n’est recopiée côté enseignant. Un cadre invisible ouvre le vrai Zoo en aperçu (`zoo-connecte.html?apercu=1` : ni compte élève, ni client du serveur, `save()` ne fait rien). Il reçoit une copie de la progression et des réglages, les charge comme une vraie connexion (`loadStudent`, aussi utilisé par `bootCloud`), puis répond avec le vrai `mission()` / `missionAct()` (`window.ZooSim` : `load`, `state`, `step`, `avail`, `loopOf`).

Une série simulée passe par les mêmes petites fonctions que les vraies fins de série (`listenWin`, `dicteeWin`, `phonoWin`, `comprWin`, `decompWin`, `ductusWin`, `inferAnswer`, `inferPass`, `xaPass`, `readOnceWin`) : `listenEnd`, `dicteeEnd`… les appellent aussi.

Ce que montre un essai non réussi (règles existantes, non modifiées) :

- J’entends, J’écoute, J’écris, Je comprends : la même activité revient ;
- J’entends le début / la fin, J’infère : le passage compte quand même, l’élève continue ;
- Je lis, Je trace, Je décompose : pas d’échec possible, seulement un abandon (l’activité revient).

## Stockage (sans migration)

`settings.paths.bySound = { students: { idÉlève: { son: [activités] } } }`. La clé n’existe que si un élève a une étape modifiée ; elle disparaît au retour au parcours habituel.

- Règle commune : `ZooExo.pathBySoundFor(paths, élève, classe)` (exo-data.js v21) = module de la classe (`moduleBySound`), puis la boucle propre à l’élève, qui gagne **pour ce son seulement**.
- Zoo élève : `applyPath` → `moduleBySound[sid]` (mécanisme déjà utilisé par les modules) ; Ma classe : `analyse()` (`r.loopBy`).
- Écriture : `stepPathSave(élève, son, activités)` d’enseignants.html. Elle ne touche que cette clé, refuse un élève qui n’est pas à l’enseignant connecté, ne passe pas par `pathStore` : le verrou du parcours individuel (#558) est inchangé.

Attention : si l’élève a déjà dépassé le son, une activité ajoutée lui est proposée tout de suite (le Zoo revient au premier son où il reste quelque chose). L’aperçu l’annonce avant d’enregistrer.

## Code

exo-data.js v21 (`pathStepsClean`, `pathBySoundFor`) · zoo-connecte.html (`loadStudent`, fonctions `…Win`, `MS_NAMES`, `bootSim`) · pedagogie.js v100 (`PV_STEP`, `pvTools`, `pvEditor`, `pvSim`, `pvEngine`, `pvWalk`) · enseignants.html (`stepPathSave`, `simPayload`, `pathsClean` / `pathsOut`, styles `.pv-*`).

Pour ouvrir une autre étape : changer `PV_STEP` (une seule étape à la fois dans cette version).

## Essais

`python3 tools/build_test_pages.py && node tools/test_parcours_cp_visuel.js` (15 contrôles) : règles partagées ; frise gardée, boutons seulement sur « m », rien en GS ; **simulateur comparé pas à pas au vrai Zoo de l’élève** (16 pas, réussites et échecs, vraies fins de série) ; la simulation n’écrit rien ; éditeur (contenu selon l’étape, +, Monter / Descendre, règle « Je comprends », aperçu, Annuler) ; Enregistrer pour un élève et un son, rechargement, autre élève inchangé ; retour au parcours habituel ; téléphone 375 au doigt ; Zoo élève en iPad ancien simulé ; syntaxe ES2018 si `acorn` est installé. `CAPTURES=dossier` enregistre les captures (`captures/`).

Faux serveur élève : `window.__teacherSettingsFixture` (réglages complets de l’enseignant).

## Limites connues, non vérifié

- **Aucun matériel réel** : téléphone, doigt et iPad ancien sont simulés dans Chromium.
- Les boutons « Modifier » et « Simuler » sont dans l’espace enseignant, qui ne s’ouvre pas sur Safari 12 (déjà le cas avant). Côté élève, tout reste en syntaxe ES2018.
- La simulation se fait en mode classe, avec les réglages du compte enseignant : le mode maison, le mode hors classe et les imagiers donnés à toute la classe ne sont pas simulés. Les roues et les évolutions d’animaux en attente ne sont pas montrées.
- Un exercice donné par l’enseignant passe en tête, comme dans le Zoo ; sa réussite simulée le marque seulement comme réussi.
- J’infère n’est pas dans la comparaison automatique avec le vrai Zoo (ses réponses passent par l’écran) ; il suit les mêmes fonctions.
- Une seule étape (« m »), pas de modification pour toute une classe, pas de glisser-déposer.
