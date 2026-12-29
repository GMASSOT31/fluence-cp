# Modes Simple et Expert : avancement

> **Publié le 24/12/2026** (PR #625, accord de Gabriel, sans essai sur vraie tablette ; `SINCE` = 24/12/2026 : les comptes créés à partir de ce jour s’ouvrent en Simple). Restent : essai sur vraie tablette, test de départ des tables du CE1, illustration définitive des portes.

Cahier des charges : [cahier-des-charges.md](cahier-des-charges.md). Audit et plan : [plan.md](plan.md). Maquettes : `maquettes/`. Captures : `captures/`.

## État au 24/12/2026

| Lot | État |
|---|---|
| Audit et plan | fait |
| 1 · Mode Simple et mise en route | fait sur la branche `claude/tender-galileo-t344ul` |
| 1b · Maths ouvertes d’office | fait ; migration `20261231` **appliquée** le 24/12/2026 avec l’accord de Gabriel (ne pas la rejouer) |
| 2 · Positionnements et attribution automatique | fait sur la branche (nombres, calcul, lecture CP) |
| 3 · Pilotage (barres, %) et fiche | fait sur la branche |
| 4 · Élève : portes Français / Maths, nom du produit | fait sur la branche |
| 5 · Recette de bout en bout | faite (voir la fin de cette page) |

**Rien n’est publié** : tout est sur la branche, le site en ligne est inchangé ; demande de fusion #625 ouverte **en brouillon** le 24/12/2026 (à fusionner seulement avec l’accord de Gabriel). Seule la migration `20261231` (maths d’office) est en base. Avant publication : accord de Gabriel, régler `SINCE` dans mode-simple.js au jour de la mise en ligne, essai sur une vraie tablette.

## Lot 1 : ce qui existe

- **Sélecteur Simple | Expert** dans le bandeau (`#modeSwitch`), visible à toutes les largeurs. L’Expert est l’interface actuelle, inchangée : elle est seulement cachée par `body.mode-simple`.
- **Mode mémorisé** : dans les réglages du compte (`settings.ui.mode`) et sur le navigateur (`zoo_mode_<compte>`). Sans choix : Simple pour un compte créé à partir de `SINCE` (mode-simple.js), Expert pour les autres et pour l’admin. **`SINCE` est à régler au jour de la publication.** Jamais de sélecteur dans la démo.
- **Écran Simple** (`#simpleSpace`, `mode-simple.js` `ZooSimple`, `mode-simple.css`) : « Pilotage », une ligne par élève actif du compte, quatre colonnes Lettres / Lecture / Compter / Calcul (un trait de couleur = attribué, tiret = non attribué ; les barres et pourcentages arrivent au lot 3).
- **« + Élève »** en trois gestes : prénoms (un ou une liste, virgules ou lignes) → niveau GS / CP / CE1 → apprentissages → « Lancer ». Aucune classe à créer : sans classe active, une classe « Mes élèves » est créée en silence ; avec plusieurs classes, un petit choix. Code secret 1234, comme aujourd’hui.
- **Places** : inchangé. S’il en manque, le bouton « Activer gratuitement ma classe entière » envoie la demande existante (`teacher_request_seats`) ; la liste tapée est gardée.
- **Toucher un élève** : changer son niveau et ses apprentissages. « Choisir pour eux » règle d’un coup tous les élèves sans apprentissage (comptes venus de l’Expert).
- **Cartes QR** : bouton à gauche de « + Élève », cases à cocher (un élève, plusieurs ou tous), impression par `printLoginCards` (5e argument `only` ; sans classe, chaque carte porte le code de la classe de son élève).

## Données

- `settings.simple = {level:{élève:"gs"|"cp"|"ce1"}, goals:{élève:{lettres|lire|nombres|calcul: date}}}`.
- `settings.ui = {mode:"simple"|"expert"}`.
- L’attribution règle aussi `settings.tracks`, exactement comme « Niveau du parcours » de la fiche Expert : français = parcours des lettres si « Découvrir les lettres » est seul ou si l’élève est en GS, sinon parcours de lecture ; maths = niveau choisi. Un élève de CP n’a aucun réglage de niveau (parcours habituel).
- Les quatre points de passage dans enseignants.html : chargement (`window.pedaSimple`, `window.pedaUi`), `collectSettings`, `adoptSettings`, pont `window.ZooSimpleCtx`.
- Aucune migration. Rien n’est écrit pour un compte qui reste en Expert.

## Limites connues du lot 1

- **Maths** : les deux apprentissages de maths sont proposés seulement si le compte a déjà l’accès au calcul ; sinon ils sont grisés (« Maths pas encore ouvertes sur ce compte »). Le lot 1b lève cette limite.
- **« Apprendre à calculer » n’est pas proposé en GS** : il n’existe pas de calcul en GS dans le Zoo.
- **Deux apprentissages de français à la fois** : le parcours suit le niveau (GS = lettres, sinon lecture) en attendant le choix de l’élève (lot 4).
- Pas encore de positionnement : l’élève commence au début du parcours attribué (lot 2).
- Les fiches de connexion portent encore « Zoo de Lecture » (lot 4).
- Vérifié sur Chromium seulement, pas sur un vrai téléphone ni une vraie tablette.

## Essais

- `python3 tools/build_test_pages.py && node tools/test_mode_simple.js` (9 vérifications : compte existant en Expert, passage en Simple sans changer de données, retour, attribution à un élève existant, nouveau compte sans classe, cartes, places, 390 px, démo).
- Faux serveur : `enseignants-test.html?teacher=1&neuf=1` (compte créé aujourd’hui), `&vide=1` (sans classe), `&places=N`, `&role=teacher` (accès aux maths).
- Non-régression passée le 24/12/2026 : `check_syntax.py`, `test_catalogue` (22), `test_classe_vide`, `test_cadeau_eleve`, `test_intro`, `test_niveau_parcours_fiche`, `test_catalogue_ouverture`, `test_modules_pedagogie`, `test_parcours_eleve_verrouille`.
- Bandeau mesuré de 320 à 1280 px : rien ne dépasse, les onglets Pilotage et Catalogue ne sont pas recouverts.

## Décisions attendues de Gabriel

Voir la fin de [plan.md](plan.md) : pourcentage d’un élève placé par le test, maths pour les comptes déjà inscrits, sens de « −1 » sur une étape réussie, contenu du CE1.

## Décisions de Gabriel (24/12/2026)

1. Pourcentage : les étapes d’avant un départ **confirmé par le positionnement** comptent, en teinte claire ; un « +1 » manuel ne compte pas.
2. Maths d’office pour **tous** les comptes, nouveaux et déjà inscrits.
3. Lecture seule de la base autorisée pour préparer la migration.
4. « −1 » sur une étape déjà réussie : l’élève la rejoue, la réussite passée reste enregistrée.

## Lot 1b : maths d’office (migration `20261231_maths_pour_tous.sql`, appliquée le 24/12/2026 avec l’accord de Gabriel)

- Avant (lu en base, lecture seule) : 12 comptes enseignants ; 11 lignes d’accès actives ; 2 accès retirés par l’admin ; 1 compte sans ligne.
- La migration ajoute le déclencheur `zoo_maths_d_office` (à la création d’un compte enseignant : une ligne `lab_access` « teacher / self_and_students », `on conflict do nothing`), donne l’accès au compte sans ligne et rétablit les 2 accès retirés (choix de Gabriel). Un retrait fait plus tard par l’admin reste respecté (le déclencheur ne touche pas une ligne existante). Ne pas rejouer le fichier : sa dernière instruction rétablirait les retraits faits depuis.
- Vérifié après application : 12 comptes sur 12 avec les maths, 0 accès retiré, déclencheur actif, fonction non appelable par un compte.
- Essai local : `sh tools/sql/run_maths_pour_tous.sh` (10 contrôles).
- Reste côté site : le bouton « Essayer le Zoo de Calcul » n’apparaît plus pour personne (`requestable` faux) ; le code de la demande peut être retiré plus tard.

## Lot 2, première brique : moteur de positionnement commun (24/12/2026)

- `placement.js` (`ZooPlace`, ES5, pas encore chargé par une page) : échelle de n échelons, 2 questions par échelon (une 3e si 1 juste et 1 faux), sauts puis moitié d’intervalle, arrêt dès la frontière trouvée, plafonds de 20 questions et 4 minutes, état JSON pour la pause et la reprise. Résultat `{start, sure, top, why}` ; non fiable si le test est coupé ou si 3 échelons ont demandé la 3e question. Rien n’est validé ni effacé.
- Essai : `node tools/test_placement_moteur.js` (élèves simulés sur des échelles de 1 à 67 échelons : départ exact pour un élève régulier, 18 questions au plus ; jamais de départ au-dessus d’un échelon où l’élève a répondu juste, plus un).
- Reste du lot 2 : les quatre banques de questions, l’écran élève, le repère de départ en maths lu par `CalcEngine.mission`, l’application automatique quand le résultat est fiable.

## Enseignant Expert qui passe en Simple (question de Gabriel, 24/12/2026 ; prévu pour le lot 3, à confirmer)

- Le sélecteur ne change aucun réglage ; tout ce qui est réglé en Expert continue pour l’élève.
- Défaut actuel du lot 1 : un élève réglé en Expert affiche quatre tirets. Prévu : colonnes déduites du parcours réel (français GS → Lettres, français CP → Lecture, maths → Compter / Calcul selon le parcours).
- Fiche Simple : les quatre apprentissages seulement, plus une ligne « Autres activités réglées en mode Expert » vers la fiche Expert.
- « +1 / −1 » : déplace le point de reprise d’une étape le long du parcours de l’élève ; ne touche jamais à la boucle, aux insertions ni à l’ordre ; grisé « Réglé en mode Expert » si le parcours rend le déplacement ambigu.

## Lot 2, maths : positionnement des nombres et du calcul (24/12/2026, sur la branche, sans migration)

**Ce que voit l’élève.** À l’accueil du Zoo de Calcul, à la place de « Ma mission », une carte « 🧭 Je montre ce que je sais » (gros bouton, haut-parleur, lionceau). Puis des questions une par une : un nombre à écouter (ou un calcul), les choix habituels, et « 🤷 Je ne sais pas ». Pas d’aide, pas de seconde chance, pas de « juste / faux » affiché : c’est un test. « ⏸ Pause » garde tout ; « ▶ Je continue » reprend à la même question, même après rechargement ou sur un autre appareil. À la fin : « Merci ! Ton chemin est prêt. », puis la mission au bon endroit. Captures : `captures/lot2-test-accueil.png`, `captures/lot2-test-question.png`.

**Quand le test est proposé.** Une seule fois par échelle, si l’enseignant a attribué l’apprentissage (`settings.simple.goals[élève].nombres` ou `.calcul`), si l’élève n’a encore joué aucune étape de cette échelle, s’il n’a pas d’exercice donné en attente, hors Mode Maison et hors classe, et si l’enseignant n’a pas déjà posé un départ. Un élève qui a déjà commencé continue où il en est, sans test. Les nombres d’abord, le calcul ensuite ; si les nombres commencent tout au début, le calcul commence au début sans test.

**Règles.**
- Échelle = les étapes du parcours de l’élève, dans son ordre (`CalcEngine.ladder`) : « nombres » = étapes d’écoute ; « calcul » = additions et soustractions entremêlées comme dans la mission. CP : 16 et 34 étapes ; CE1 : nombres jusqu’à 1 000.
- Moteur `placement.js` : 2 questions par étape sondée (une 3e si 1 juste et 1 faux), départ du test à la 2e étape, sauts puis moitié d’intervalle, arrêt dès la frontière, 20 questions et 4 minutes au plus.
- Résultat rangé dans la progression de l’élève (`progress.place.nombres | calcul = { res: { id, i, n, sure, top, why, q, ts } }`, test en cours = `{ st, ids }`), copie sur la tablette (`zoo_place:<élève>`) si le réseau manque.
- Le départ s’applique seul (`CalcEngine.startSkips`, `mission(…, start)`, `gradeMission(…, start)`, engine.js v25) : les étapes d’avant sont **sautées, jamais validées, jamais effacées** ; une étape déjà réussie reste réussie. Les nombres des étapes d’écoute sautées sont tenus pour connus (sinon les calculs attendraient pour toujours).
- `sure: false` (test coupé, ou 3 étapes tranchées à la 3e question) : départ prudent (juste après la dernière étape réussie au test) et signal à l’enseignant (affichage : lot 3). `top: true` : tout réussi, l’élève commence à la dernière étape ; à signaler aussi.
- « −1 / +1 » de l’enseignant (lot 3) : `settings.simple.start[élève][échelle] = { id, ts }`, lu ici ; il gagne s’il est plus récent que le test.

**Limites connues.**
- Test des nombres en GS : fait le 24/12/2026 (voir lot 3, « Nombres en GS »). Pas encore de test pour les tables du CE1 : ces élèves commencent au début, comme aujourd’hui.
- L’échelle « calcul » mélange additions et soustractions : un élève à l’aise en addition mais pas en soustraction est placé à la première soustraction qu’il rate, et refera les additions placées après. Prudent, mais pas optimal.
- Le test reste dans le niveau choisi par l’enseignant (GS, CP ou CE1) : il ne fait pas changer de niveau ; `top` servira à le proposer à l’enseignant.
- L’espace enseignant (fiche, barres, `CalcTeacher.summary`) ne lit pas encore le départ : lot 3.
- Chromium seulement ; non vérifié sur une vraie tablette ni sur un ancien iPad (code écrit en ES5).

**Essais.** `node tools/test_placement_moteur.js` ; `node tools/test_positionnement_maths.js` (13 : sans attribution, élève déjà commencé, pause, rechargement, départ exact, aucune étape validée ni série envoyée, autre appareil, « je ne sais pas » partout, départ de l’enseignant, CE1, 375 px). Faux serveur : `labo-calcul-test.html?simple=nombres_calcul`, `&departn=d20`, `&departc=addition_a3`. Essais existants relancés et verts : cahier de maths, multiplication (moteur), progressions, Mode Maison du calcul, exercice donné, lionceau, sessions.

**Reste du lot 2 (maths).** tables du CE1 (GS fait le 24/12/2026).

## Lot 2, français : le test de lecture CP proposé seul (24/12/2026, sur la branche, sans migration)

**Principe.** On ne refait pas un test : on réutilise « 🔎 Je montre ce que je sais lire » (positionnement autonome de décodage, #580), inchangé pour l’élève (deux exemples, lecture silencieuse, « Je ne sais pas », reprise après fermeture). Deux nouveautés seulement :
1. **Il se propose seul** en tête de « Ma mission » quand « Apprendre à lire » est attribué (`settings.simple.goals[élève].lire`), pour un élève de CP qui n’a encore travaillé aucun son, sans départ déjà posé (`placeAuto` de zoo-connecte.html). Une attribution faite par l’enseignant en mode Expert reste prioritaire et garde son fonctionnement (rien d’automatique).
2. **Son résultat est appliqué tout de suite** (`placeApply`) : `progress.place.lire.res = { id: son de départ, i, n, sure, top, why, d: doutes, q, ts }` ; les sons d’avant ne sont plus proposés (même règle que le départ confirmé après un diagnostic, `phonemeSkipped`) : **rien n’est validé ni effacé**. Écran de fin : « Ton chemin est prêt. »

**Fiable ou non.** `sure: true` si le test a assez de réponses et aucun doute autre que « réussi de justesse », « fin de la progression », « au-delà de la banque ». Sinon (`idk`, `few`, `open`, `cap`, `odd`, `wide`) : départ prudent quand même (la proposition du test, ou le premier son si les réponses ne suffisent pas) et `sure: false` pour prévenir l’enseignant (affichage : lot 3).

**Priorités du départ en lecture** : 1) départ confirmé après un diagnostic (`settings.start`, Expert) ; 2) « −1 / +1 » (`settings.simple.start[élève].lire = { id, ts }`) s’il est plus récent que le test ; 3) le test (`progress.place.lire`).

**Ce que garde le Zoo de Lecture.** `progress.place` est maintenant relu et renvoyé à chaque sauvegarde (avant, la clé aurait été perdue à la première sauvegarde du Zoo de Lecture, et avec elle les départs en maths).

**Lettres en GS.** Rien à ajouter : « Le défi des lettres » joue déjà ce rôle au début du parcours GS (lettres reconnues retirées des séries, vérification ensuite).

**Limites connues.**
- Dans Ma classe (Expert), une passation faite apparaît toujours dans « Positionnement à examiner », même quand le départ a déjà été appliqué seul : l’enseignant peut confirmer, choisir une autre étape ou ignorer ; son choix passe avant. À rendre plus clair au lot 3.
- La banque du test couvre les sons de la progression habituelle ; un ordre des sons très modifié donne plus souvent « à confirmer ».
- Élève de GS en français : pas de test de lecture (il a le défi des lettres).
- Chromium seulement ; non vérifié sur une vraie tablette.

**Essais.** `node tools/test_positionnement_lecture_auto.js` (8 : sans attribution, test proposé seul, départ près de la frontière, rien validé, départ des nombres conservé, reconnexion, « je ne sais pas » partout, départ de l’enseignant, attribution Expert prioritaire). Relancés et verts : `test_positionnement.js` (23), `test_diagnostic_lecture.js`, `test_mode_maison.js`, `test_multiplication.js`, `test_tentatives_fiche.js`. `test_gs_recette.js` : 2 critères en échec (T03, écran enseignant du changement groupé), **déjà en échec sur `main`** avant ce chantier, sans rapport.

## Lot 3 : pilotage avec barres et fiche de l’élève (24/12/2026, sur la branche, sans migration)

**Tableau « Pilotage ».** Une ligne par élève, quatre colonnes (Lettres, Lecture, Compter, Calcul). Chaque case attribuée montre un pourcentage et une barre ; « — » sinon. Sous le prénom, un signal discret « À aider » ou « À confirmer » (la raison est écrite dans la fiche et dans la bulle). Pas de radar sur le tableau. Toucher un élève ouvre sa fiche. Captures : `captures/lot3-pilotage.png`, `lot3-fiche.png`, `lot3-fiche-test.png`.

**D’où viennent les chiffres** (rien d’inventé, mêmes calculs que Ma classe) : `ZooPeda.simpleRows` (= `analyse` de pedagogie.js) et `CalcTeacher.summary`, lus par `loadData` de mode-simple.js (une lecture de `student_progress`, relue au plus une fois par minute).
- Lettres : étapes du parcours des lettres validées ÷ étapes (`gsSum`).
- Lecture : sons validés ÷ sons de la progression de l’enseignant.
- Compter : étapes d’écoute des nombres réussies ÷ étapes du parcours de maths de l’élève ; Calcul : additions et soustractions (CE1 sans elles : toutes les étapes hors nombres).
- **Pourcentage = (réussies + passées par le test de positionnement) ÷ total** (décision de Gabriel) ; la part « passée par le test » est en teinte claire (`.sm-bar-light`). Une étape passée à la main avec « +1 » ne compte pas.

**Signal.** « À aider » = un fait : bloqué sur le son en cours (règle `blocked` de Ma classe : 40 % d’erreurs sur 6 réponses, ou 3 lectures sans réussite), ou trois séries de maths sans réussite (`stuck`). « À confirmer » = un test de positionnement n’a pas pu trancher (`sure:false`) ; « ⭐ peut aller plus loin » (`top`) n’est écrit que dans la fiche. « C’est bon » dans la fiche confirme le départ et efface le signal.

**Fiche.** Retour au pilotage ; prénom, niveau, nombre d’apprentissages ; pour chaque apprentissage : barre, pourcentage, « Étape N sur M · nom de l’étape », « −1 / +1 » ; 🕸️ profil de compétences (les toiles de l’Expert : `ZooPeda.axes`, `gsAxes`, axes du Calcul, limitées aux apprentissages de l’élève, avec la liste écrite de chaque axe et son repère) ; « + » ajoute un apprentissage non attribué (les autres, leurs parcours et leurs points de reprise ne changent pas ; le test de positionnement se propose seul à l’élève) ; « Encourager » : « +1 pièce d’or », « +1 partie » (`teacher_give_coins` / `teacher_give_credits` avec 1, un envoi par toucher, retour « ✓ 1 offerte ») ; liens : changer niveau et apprentissages, carte QR de l’élève, fiche du mode Expert.

**« −1 / +1 » : exactement une étape, rien d’effacé, rien de validé.**
- Lecture : c’est l’« étape de départ » existante (`settings.start[élève] = { son, ts }`, comme après un diagnostic). « +1 » : le son en cours est passé (non validé). « −1 » sur un son passé : il redevient le son en cours. « −1 » sur un son **déjà validé** : sa lecture est redonnée (exercice inséré « Je lis », `ZooPeda.simpleReplay`), la validation reste (décision de Gabriel : « faire rejouer »). Refus expliqué si l’élève a déjà trois exercices donnés.
- Maths : `settings.simple.start[élève][nombres | calcul] = { id, ts, again? }`, lu par le Zoo de Calcul (`plStart`). « −1 » sur une étape **déjà réussie** : `again = { "activité:étape": réussites au moment du geste }` ; l’étape est à rejouer jusqu’à une réussite de plus (`CalcEngine.toRedo`), l’ancienne reste.
- Bornes : « −1 » grisé à la première étape, « +1 » grisé à la dernière (on ne peut pas « finir » un parcours à la main). Message de retour après chaque geste.
- **Lettres en GS (ajout du 24/12/2026)** : « −1 / +1 » déplace d’une étape = un groupe de lettres, par le placement manuel qui existait déjà dans la fiche Expert (`settings.paths.gs.place.students[élève].path = { at, ts }`, `ZooPeda.simpleGs` / `simpleGsPlace` de pedagogie.js v123). En avant : l’étape d’avant est sautée, ni validée ni effacée. En arrière : ce qui était validé à partir de là est à refaire, l’historique reste. La barre et le pourcentage comptent les paliers validés (plus fins que les étapes) et ne bougent pas avec « +1 ». Correction liée : un parcours GS qui ne contenait qu’un placement n’était pas enregistré (`pathsOut` d’enseignants.html) ; cela touchait aussi « 📍 Placer l’élève ici » de la fiche Expert pour un élève sans activité insérée.
- **Nombres en GS (ajout du 24/12/2026, sans migration)** : vérification faite dans le code du serveur (`lab__gs_round`, migration `20261218`) : il n’impose aucun ordre entre les étapes de GS, il ne tient que le compteur de chaque étape. Le départ se règle donc côté tablette, comme au CP.
  - Test de départ : proposé seul à un élève de GS qui a l’objectif « Compter », n’a encore joué aucune série et n’a pas de parcours de maths réglé (`plGs`, `plGsLadder`, `plGsQ` de labo-calcul.html). Trois échelons = les intervalles 1–3, 1–5, 0–9 ; questions sur les nombres nouveaux de l’intervalle, une fois à l’oreille (« Touche le 4 »), une fois en comptant des pommes ; « Je ne sais pas » toujours possible. Départ = première étape de l’intervalle trouvé, rangé dans `progress.place.nombres.res` (id = clé de l’étape GS, ex. `chiffres-r2-2`).
  - Les étapes d’avant sont sautées, jamais validées : `ZooGSData.calcCurrent(st, items, from)` et `calcSummary(…, from)` (gs-data.js v17), `ZooGSCalc.setStart` (gs-calcul.js v9).
  - Enseignant : « −1 / +1 » d’une étape du parcours GS dans la fiche Simple (`settings.simple.start[élève].nombres`) ; revenir sur une étape déjà validée est refusé avec un message (pour la faire rejouer : exercice donné en Expert). Ma classe et la fiche Expert affichent la même étape en cours (`startOf`, `cur` de calcul/enseignant.js v91, pedagogie.js v124).
  - Limites : pas de test si l’élève de GS a un parcours de maths réglé par l’enseignant ; si l’enseignant retire ensuite l’étape de départ de ses réglages GS, le départ est ignoré (retour au début des étapes non validées).
  - Essai : `node tools/test_positionnement_gs_maths.js` (5).
- Grisé avec explication : tables du CE1.

**Enseignant réglé en Expert qui passe en Simple** (règles validées par Gabriel) : un élève sans apprentissage choisi ici affiche ceux de son parcours réel (français GS → Lettres, français CP commencé → Lecture, maths commencées → Compter et Calcul) ; mention « Ces apprentissages viennent de son parcours réglé en mode Expert » ; aucun rappel « Choisir pour eux » pour ces élèves. Les étapes comptées sont celles de **son** parcours (boucles, insertions et ordre de l’Expert intacts ; « −1 / +1 » ne touche qu’au point de reprise).

**Ma classe (Expert)** lit aussi le départ trouvé par le test de lecture (`analyse` : `progress.place.lire`), pour que les sons passés ne soient pas comptés « en retard ».

**Limites connues.**
- Les activités ajoutées en Expert (Je résous, cubes, échecs, J’infère, imagiers…) ne sont pas dans les quatre barres ; elles restent dans la fiche Expert (lien en bas de la fiche).
- Le compteur « ✓ N offertes » des encouragements vaut pour la visite en cours (il n’est pas relu au serveur).
- Chromium seulement ; non vérifié sur une vraie tablette ni sur Safari.

**Essais.** `node tools/test_mode_simple_fiche.js` (11), `node tools/test_mode_simple.js` (9, adapté : le prénom ouvre la fiche).

## Lot 4 : deux portes Français / Maths pour l’élève (24/12/2026, sur la branche, sans migration)

**Ce que voit l’élève.** À son arrivée, la carte « Bonjour » du panneau central est remplacée par « Que veux-tu apprendre ? » et deux grandes portes **Français** et **Maths**. Le reste du Zoo ne change pas (bandeau, pièces, parties, cartes, progression, avatar, salle de jeux, boutique, thèmes). Le haut-parleur 🔊 garde sa place dans la carte et dit « Bonjour … ! Choisis Français ou Maths. » ; le lionceau s’y pose comme avant (même dessin animé `lionceau.js`, même film d’ouverture `intro-eleve.js`, qui cherchent tous deux le bouton 🔊 de la carte). Captures : `captures/lot4-portes-telephone.png`, `lot4-portes-tablette.png`, `lot4-porte-fermee.png`, `lot4-francais-retour.png`, `lot4-maths-retour.png`.

**Règles.**
- Les portes s’affichent dès que l’élève a accès aux maths (tous les comptes depuis la migration `20261231`) ou que l’enseignant a choisi ses apprentissages en mode Simple. Même écran que l’enseignant soit en Simple ou en Expert.
- Porte ouverte = la matière a un apprentissage attribué (`settings.simple.goals` : lettres ou lire pour le français, nombres ou calcul pour les maths). **Sans choix en mode Simple (enseignant Expert), les deux portes sont ouvertes**, comme la bascule « Français | Maths » du bandeau, qui reste.
- Porte fermée : grise, « Pas pour le moment », dite à voix haute au toucher ; aucun parcours ne se lance. Dans ce cas la bascule du bandeau est cachée, et la page des maths ouverte par une autre voie affiche « Les maths, ce n’est pas pour le moment » avec « Retour au Zoo ».
- Français : la mission reprend là où elle en était (accueil CP ou GS habituel). Maths : passage à la page des maths, mission habituelle (ou le test « Je montre ce que je sais » du lot 2).
- **« Retour au Zoo »** (bouton avec le hibou du Zoo, 52 px de haut) en haut de l’accueil du français et de l’accueil des maths : ramène aux deux portes. Le choix « Français » est gardé pendant la visite (`sessionStorage zoo_porte`, lié à la connexion) : « Ma mission », la fin d’un exercice ou un rechargement restent dans le français.
- Rien n’est noté ni récompensé par les portes. Avant de partir en maths, la sauvegarde en cours est envoyée (`saveNow`) ; les séries de maths sont déjà enregistrées une par une par le serveur. Aller-retour vérifié : ni pièce, ni roue, ni résultat en plus.
- Pas de portes en démo, en aperçu enseignant, dans la boutique et les jeux intégrés aux maths, ni pour un élève sans accès aux maths et sans apprentissage choisi (accueil habituel).

**« Si plusieurs apprentissages sont attribués, proposer un choix court »** : non fait, par choix. En français, lettres (GS) et lecture (CP) sont deux niveaux du même parcours, jamais en même temps. En maths, compter et calculer sont déjà enchaînés par la mission (le calcul attend les nombres qu’il utilise) : laisser choisir ferait sauter cette règle. L’élève a donc une seule mission par matière. **Décision de Gabriel (24/12/2026) : une seule mission, pas de choix supplémentaire.**

**Nom.** Titres des onglets élève : « Zoo des savoirs · Espace élève », « Zoo des savoirs · Maths », « Connexion élève · Zoo des savoirs » ; menu des maths « 🦉 Retour au Zoo » (avant « Retour à la lecture ») ; description de l’appli installée. Le bandeau disait déjà « Zoo des savoirs » (17/12/2026). Adresses, noms de fichiers et identifiants inchangés. Restent « Zoo de Lecture » : les pages publiques de présentation et guides (référencement, textes relus par Gabriel), les fiches de connexion imprimées « Zoo de Calcul », les commentaires du code.

**Code.** zoo-connecte.html : `porteState`, `portesHome`, `porteBack`, `porteIn` / `porteSet`, `simpleGoals`, accès aux maths demandé au chargement (`lab_my_access`, 2 s au plus), styles `.zp-*`. labo-calcul.html : `home` → `homeIn`, `zooBack`, `zooBackRow`, `mathsClosed`, `closedHome`. Syntaxe ES2018, ni `gap` ni `clamp` (anciens iPad).

**Limites.** Porte Français bleue, porte Maths **orange** (choix de Gabriel, 24/12/2026 : « fais la porte orange », couleur absente du français). Portes dessinées en CSS avec les pictogrammes 📖 et 🔢 (pas d’illustration définitive : la maquette est une référence de disposition) ; le film d’ouverture et le lionceau n’ont pas été revus image par image sur un vrai appareil ; Chromium seulement, non vérifié sur une vraie tablette ni sur un ancien iPad.

**Essai.** `node tools/test_portes_eleve.js` (9).

## Lot 5 : recette (24/12/2026)

Critères du cahier des charges (§ 10), avec l’essai qui les couvre. Tous les essais tournent sur les faux serveurs, sans compte réel.

| Critère | État | Preuve |
|---|---|---|
| Nouvel enseignant : mode Simple, pseudonymes sans créer de classe, niveau, apprentissages | ✅ | `test_mode_simple.js` (9) |
| Pas de demande séparée pour les maths | ✅ | migration `20261231` appliquée, `tools/sql/run_maths_pour_tous.sh` |
| Tests de 3 à 4 minutes, départs distincts selon le profil (fragile, moyen, très avancé), cas incertain signalé | ✅ nombres, calcul, lecture CP | `test_placement_moteur.js` (4 552 profils simulés), `test_positionnement_maths.js` (13), `test_positionnement_lecture_auto.js` (8) |
| Pause et reprise du test sans perte | ✅ | mêmes essais |
| Jamais d’étape validée à tort, aucune réussite effacée | ✅ | mêmes essais, `test_mode_simple_fiche.js` |
| Tests des lettres GS | ✅ existant | défi des 26 capitales, inchangé |
| Tests des nombres en GS et des tables du CE1 | ✅ nombres GS (24/12/2026) ; ✅ tables (24/12/2026, sur la branche, pas encore publié) | `test_positionnement_tables.js` |
| Tableau compact, fiche au toucher, quatre apprentissages au plus | ✅ | `test_mode_simple_fiche.js` (9), `test_recette_simple_expert.js` |
| Ajout d’un apprentissage | ✅ | `test_mode_simple_fiche.js` |
| « −1 / +1 » borné, exactement une étape | ✅ lettres et nombres GS, lecture CP, nombres et calcul CP / CE1, tables du CE1 (sur la branche, pas encore publié) | `test_mode_simple_fiche.js` |
| « +1 pièce », « +1 partie » : exactement 1 par action | ✅ | `test_mode_simple_fiche.js` |
| QR codes, un élève ou tous | ✅ | `test_mode_simple.js` |
| Radar limité aux apprentissages attribués | ✅ | `test_mode_simple_fiche.js` |
| Simple ↔ Expert : mêmes données, rien d’écrasé | ✅ (seul `ui.mode` change) | `test_mode_simple.js`, `test_recette_simple_expert.js` |
| Comptes existants et rôles | ✅ enseignant existant, nouveau, sans classe, démo ; admin : même écran (non couvert par un essai dédié) | `test_mode_simple.js` |
| Élève : Français ↔ Retour au Zoo ↔ Maths ↔ Retour, sans perte ni récompense en double | ✅ | `test_recette_simple_expert.js`, `test_portes_eleve.js` (9) |
| Cartes, jeux, boutique, avatar, thème conservés | ✅ (panneaux inchangés ; jeux et boutique ouverts dans l’essai) | `test_recette_simple_expert.js` |
| Haut-parleur « Choisis Français ou Maths », lionceau sans chevaucher les portes, téléphone et tablette | ✅ en Chromium | `test_portes_eleve.js`, `test_intro_eleve.js`, `test_lionceau.js` |
| « Choix court » si plusieurs apprentissages dans une matière | écarté par décision de Gabriel (24/12/2026) : une seule mission par matière | |
| 390 px, tablette portrait et paysage, ordinateur | ✅ | `test_recette_simple_expert.js` (390, 768, 1024, 1440), `test_portes_eleve.js` (320, 375, 1024) |
| Effectif réaliste | ✅ 30 élèves, tableau affiché en moins d’une seconde | `test_recette_simple_expert.js` |
| Anciens iPad (Safari 12) | ✅ syntaxe (contrôle acorn ES2018 de `test_gs_familles.js`) ; ❌ pas essayé sur un vrai appareil | |

**Non-régression passée le 24/12/2026** (après le lot 4) : `check_syntax.py`, catalogue (22), positionnement accompagné (23), diagnostic (20), tentatives, niveau du parcours, parcours verrouillé, remédiation, cadeau, parcours universel (15), intro élève, lionceau, sessions, mode Maison (lecture et calcul), cahier de maths (57), multiplication (33), exercice donné maths (31), GS à la carte (21), familles GS (20), hors classe (95 et 85), Ductus. `test_gs_recette.js` : 2 critères en échec, déjà en échec sur `main` avant ce chantier (sans rapport).

**Essais adaptés** parce que l’élève passe maintenant par la porte « Français » : `test_gs_familles.js`, `test_positionnement_lecture_auto.js` ; parce que le prénom ouvre la fiche : `test_mode_simple.js`.

**Ce qui reste à décider ou à faire (pour Gabriel).**
1. Publier ou non (demande de fusion à ouvrir sur accord) ; régler `SINCE` au jour de la publication.
2. Essai sur une vraie tablette et un ancien iPad (portes, lionceau, test « Je montre ce que je sais »).
3. ~~Tests de positionnement manquants~~ : tables du CE1 faites le 24/12/2026 (voir « Tables du CE1 » ci-dessous ; à publier sur accord).
4. « −1 / +1 » en GS : **lettres faites le 24/12/2026** (voir ci-dessous) ; **nombres de GS faits le 24/12/2026, sans migration** (voir « Nombres en GS » ci-dessous).
5. ~~Ma classe (Expert) côté maths ne lit pas encore le départ~~ : fait le 24/12/2026 (`startOf` de calcul/enseignant.js v90 : même règle que le Zoo de Calcul ; `progress.place` transmis par `multFeed` ; la « prochaine étape » et la proposition de remédiation en tiennent compte, rien n’est validé).
6. Illustration définitive des deux portes (aujourd’hui dessinées en CSS).
7. Ancien bouton « Essayer le Zoo de Calcul » : **laissé en place volontairement** (24/12/2026). Il ne s’affiche plus pour personne aujourd’hui, mais il reste le seul recours d’un enseignant à qui l’administrateur retirerait l’accès aux maths ; le retirer n’apporte rien et supprimerait ce recours.

**Tables du CE1 (24/12/2026, sur la branche, sans migration, à publier sur accord).**
- Règle : au CE1 le parcours n’a ni addition ni soustraction ; l’échelle « calcul » est donc celle des tables (`CalcEngine.ladder`, engine.js v27, clé `mult:x2a`). Au CP rien ne change, même pour un élève qui a les tables en parallèle.
- Test de l’élève (labo-calcul.html `plAll`, `plTables`, `plLadder`, `plMultQ`) : proposé si « calcul » est attribué en Simple, si aucune table n’a été jouée et s’il y a au moins trois tables ; une table par échelon, dans l’ordre validé (1, 2, 10, 5, 3…), limité aux tables choisies par l’enseignant ; chaque question est un fait propre à la table (ni × 1, ni un fait d’une table d’avant : savoir 2 × 5 ne prouve pas la table de 5). Départ = première étape de la première table pas encore sue ; les tables d’avant sont sautées, jamais validées. Résultat dans `progress.place.calcul`.
- Fiche Simple : « −1 / +1 » d’une étape des tables (`settings.simple.start[élève].calcul`), plus de mention « se règle dans la fiche Expert » (mode-simple.js v6). « −1 » sur une étape réussie = à rejouer, réussite gardée.
- Limites : les cases du puzzle de Pythagore des tables sautées restent cachées (elles se dévoilent si l’élève rejoue ces tables) ; une étape « Je révise » sautée n’est pas proposée ; Chromium seulement, pas essayé sur une vraie tablette.
- Essais : `node tools/test_positionnement_tables.js` (7), `node tools/test_mode_simple_fiche.js` (12), `node tools/test_positionnement_maths.js` (13).


## Fiabilisation du mode Simple : recette intégrale (24/12/2026, PR #627 à valider, sans migration, rien de publié)

Mission : rejouer tout le mode Simple comme un enseignant qui ne connaît pas le Zoo, avec des comptes fictifs, reproduire les défauts, les corriger et les couvrir par des essais. Aucune donnée réelle, aucune écriture en production, aucun moteur réécrit.

### Comptes fictifs de la recette (`node tools/test_recette_integrale.js`, 15 vérifications)

Un enseignant neuf (mode Simple d’office) et sept élèves ajoutés sans créer de classe. Chaque élève se connecte avec ses propres réglages, joue ses tests de départ sur les vrais écrans, puis l’enseignant relit.

| Élève fictif | Niveau, apprentissages | Ce qu’il fait | Résultat vérifié |
|---|---|---|---|
| Ana | GS, lettres + nombres (téléphone) | défi des lettres avec pause, 13 lettres sur 26 ; nombres jusqu’à 5 | départ « chiffres 0 à 9 », rien de validé, défi gardé après les maths |
| Gaby | GS, lettres + nombres | « Je ne sais pas » partout | départ au tout début, rien de sauté |
| Bilal | CP, lire + nombres + calcul | test de lecture rechargé en cours ; nombres avec pause et rechargement ; calcul | son « v », nombres 30–39, premières soustractions ; les trois départs gardés |
| Chloé | CP, lire + nombres + calcul (téléphone) | aucun acquis | premier son, nombres 0 à 5, pas de test de calcul ; pas de signal dans le tableau |
| David | CP, lire + nombres + calcul | tout juste | dernière étape de chaque échelle, à jouer (pas validée), « peut aller plus loin » dans la fiche |
| Emma | CE1, nombres + calcul | porte Français fermée ; nombres ; tables de 1, 2, 10 sues | les centaines ; table de 5 ; tables sautées non validées |
| Farid | CE1, calcul seul | réponses irrégulières | un seul test, départ « À confirmer » |

Puis, côté enseignant : cartes QR (toutes, deux choisies, une seule depuis la fiche ; chaque QR mène à la connexion de SON élève), « Actualiser », une série réussie qui remonte, « −1 / +1 » (nombres et lecture) revu à la connexion de l’élève, « C’est bon », ajout d’un apprentissage par « + » puis test proposé à l’élève, +1 pièce et +1 partie en double toucher, Simple → Expert → Simple (Ma classe Expert montre les mêmes sept élèves et la même prochaine étape, réglages identiques hors `ui.mode`).

### Défauts reproduits et corrigés

| Écran | Avant | Après | Essai |
|---|---|---|---|
| Élève, maths puis français | **Le test de maths effaçait le départ de lecture** : `plFlush` de labo-calcul.html réécrivait `progress.place` avec les seules échelles de maths. Un CP qui passait le test de lecture puis celui des nombres perdait son départ en lecture (retour au premier son côté enseignant). | `plFlush` ne touche qu’aux clés `nombres` et `calcul`, garde les autres. | recette intégrale (5, 15) |
| Tableau et fiche Simple | Aucune façon de voir les progrès du jour : il fallait recharger la page ; au retour d’un autre onglet ou d’une veille, les chiffres restaient ceux d’avant. | « ↻ Actualiser » + « À jour à 14 h 25 » sous le tableau et dans la fiche ; relecture seule au retour sur la page (`freshRow`, `onBack` de mode-simple.js v7). | recette intégrale (10, 11), recette mobile |
| Tableau Simple | Un vrai débutant en lecture (il répond « Je ne sais pas ») était signalé « À confirmer » : en septembre, presque toute une classe de CP aurait eu ce signal. | Départ au premier son après « Je ne sais pas » = simple information dans la fiche (« Départ au début, rien n’est sauté »), pas de signal. Un test coupé ou irrégulier reste « À confirmer ». | recette intégrale (10) |
| Cartes de connexion | Titre « Zoo de Lecture », alors que l’élève arrive sur « Zoo des savoirs » avec deux portes. | « Zoo des savoirs » (cartes du Calcul inchangées). | recette intégrale (2) |
| Fiche Simple, « Calculer » sans « Compter » | La fiche annonçait une étape de calcul alors que l’élève se voit d’abord proposer des nombres (une seule mission par matière). | Note sous la ligne : « Sa mission de maths passe aussi par les nombres. Pour les suivre ici, ajoutez « Découvrir les nombres » avec « + ». » | recette intégrale (13) |
| Fiche Simple, « Lettres » d’un élève de CP | « Pas encore de résultat », sans explication. | « Les lettres se travaillent sur le parcours de GS : cet élève suit la lecture du CP. » | lecture du code |
| Bandeau et fiche, au doigt | Sélecteur Simple | Expert haut de 24 px sur téléphone (30 px ailleurs), « ← Retour » 36 px, liens de la fiche 30 px. | Zone sensible de 44 px au moins, aspect inchangé (la zone dépasse du bouton). | recette mobile |
| Portes de l’élève, petit téléphone | Haut-parleur des portes haut de 36 px à 320 px de large. | 52 px au moins. | recette mobile |
| Test de départ des maths, 320 × 568 | « Je ne sais pas » sous le bas de l’écran : l’enfant devait faire défiler. | Réponses et « Je ne sais pas » visibles sans défiler. | recette mobile |
| Test de lecture | Petits boutons 🔊 des images : 40 px de haut. | 44 px. | recette mobile |

### Recette mobile (`node tools/test_recette_mobile.js`, 6 tailles)

iPhone 320 × 568, 375 × 667, 430 × 932, iPad 768 × 1024 et 1024 × 768, ordinateur 1440 × 900, en Chromium avec écran tactile simulé. Pour chaque taille : tableau, fiche et ajout d’élèves (pas de débordement, zones de 44 px, saisie en 16 px pour éviter le zoom de l’iPhone, menus de l’Expert cachés) ; portes et haut-parleur (consigne dite) ; test de lecture ; test de maths (question dite, mise en veille puis réveil = même question, double toucher = une seule réponse, pause, fermeture puis reprise à la même question) ; défi des lettres. Captures : `captures/recette-*.png` (téléphone 375, tablette portrait, ordinateur).

**WebKit n’est pas installé dans l’environnement d’essai** : rien n’a été vérifié sur le moteur de Safari, même simulé. Reste donc entièrement à faire sur de vrais appareils (voir plus bas).

### Vérifié et laissé intact

- Positionnements : aucune étape n’est validée par un test ; les étapes sautées sont en teinte claire ; pause, rechargement, double toucher, « Je ne sais pas », réponses irrégulières : comportement correct, non modifié.
- « −1 / +1 », « + », dons : déjà justes (un double toucher sur « +1 pièce » ne donne qu’une pièce). Non modifiés.
- Ma classe (Expert) lit bien le départ des maths une fois la classe affichée (`multFeed`) : pas de décalage avec l’élève.
- Moteurs (`placement.js`, `CalcEngine`, `ZooPosit`, défi des lettres), portes, lionceau, animations, landing : non touchés.

### Non-régression

(Depuis le 29/12/2026, ces suites sont auditées et réparées : [recette générale](../recette/avancement.md), PR en brouillon.) Référence prise sur `main` (965ac8d) avant toute modification, dans une copie propre. 13 suites y échouaient déjà, sans rapport avec le mode Simple : `test_contenu_echecs`, `test_donner_hors_classe`, `test_gs_cahier` (module `acorn` absent de l’environnement), `test_gs_recette`, `test_intro`, `test_intro_eleve`, `test_lionceau`, `test_mascotte_saisons`, `test_modules_francais`, `test_plafond_hors_classe`, `test_recompenses_gs`, `test_safari_touch`, `test_traversee_du_pion`. Elles échouent à l’identique après les corrections ; toutes les autres passent avant et après (détail dans la description de la PR).

**Les deux échecs GS de `test_gs_recette.js` (T03 et « Script »)** : ce sont des essais périmés, pas des défauts du site. T03 cherche « Changer le niveau de parcours de certains élèves » (`.pb-bulk`) sur l’accueil de Ma classe, où ce bloc n’est plus affiché ; l’échec « Script » clique l’ancien onglet `[data-tab="calc-reglages"]`, retiré avec la page Pédagogie unique. Les deux écrans existent toujours ailleurs. Non corrigés ici : il faudrait réécrire ces deux passages de l’essai vers les nouveaux écrans, hors périmètre de cette mission.

### Limites et points à trancher par Gabriel

1. **Vrais appareils** : rien n’est vérifié sur un iPhone ou un iPad physique, ni sur Safari. À contrôler à la main : scanner une carte QR avec l’appareil photo ; voix des consignes (premier toucher) ; mise en veille au milieu d’un test puis reprise ; clavier lors de la saisie des prénoms ; portes et lionceau ; ancien iPad (iOS 12).
2. **« Calculer » sans « Compter »** : l’élève passe quand même par les nombres (décision « une seule mission par matière »). La fiche le dit maintenant ; faut-il plutôt cocher « Compter » d’office avec « Calculer » ? Non tranché.
3. **« Lettres » + « Lire » pour un élève de CP ou de CE1** : le parcours suit la lecture, la colonne Lettres reste vide (maintenant expliquée). Faut-il interdire ce choix à l’ajout ? Non tranché.
4. Farid (réponses irrégulières) est placé haut (table de 12) avec « À confirmer » : c’est le résultat du moteur actuel, laissé tel quel ; l’enseignant corrige par « −1 ».
5. Illustration définitive des portes : toujours dessinées en CSS (existant gardé).
