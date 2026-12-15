# Mode Maison / Mode Classe — avancement (passation)

À lire avec `cahier-des-charges.md` (demande de Gabriel, 08/12/2026) et `audit.md` (existant, modèle minimal, six migrations).

> **15/12/2026** : le « mode hors classe » (horaires, vacances, exception du jour, seuls les exercices donnés) s’appuie sur ce socle : voir `docs/mode-hors-classe/avancement.md`.

## État au 09/12/2026
- Phase 1 (analyse) : **faite**. Rien n’est codé, la base n’a pas été touchée.
- Phase 2 (socle serveur) : en cours.
  - **Migration 1 appliquée le 08/12/2026** (`20261215_mode_maison_socle.sql`, accord de Gabriel) : `zoo_class_mode`, `zoo_holidays` (vide : dates officielles à vérifier puis à remplir), `zoo__mode_info`, `zoo__student_mode`, `student_mode(p_token)`, `teacher_class_mode_get / _set`, `teacher_class_session`. Vérifié en ligne : 0 classe réglée, tous les élèves en `legacy`.
  - **Migration 2 appliquée le 08/12/2026** (`20261216_mode_maison_lecture.sql`, accord de Gabriel ; vérifié : aucun entraînement, aucune session hors `legacy`, droits inchangés) : colonnes `student_progress.practice / practice_at`, `student_sessions.loaded_mode` ; `student_get_progress_v2` renvoie aussi `mode`, `why` et, à la maison, `practice` ; `student_save_progress_v2` en Mode Maison écrit dans `practice` (sans les clés économiques) et ne touche ni `progress` ni `updated_at` ; en Mode Classe, une tablette qui a chargé ses données à la maison reçoit `SYNC_CONFLICT` (elle recharge l’officiel). Un seul compteur `sync_version`.
  - Tests : `sh tools/sql/run_mode_maison_tests.sh` (141 contrôles : Lecture, scores et cadeaux, puis Calcul dans une seconde base jetable).
  - **Étape 3 faite le 09/12/2026 (Zoo élève, aucune migration)** : voir « Zoo élève en Mode Maison » plus bas. Test : `python3 tools/build_test_pages.py && node tools/test_mode_maison.js` (39 contrôles).
  - **Migration 4 appliquée le 09/12/2026** (`20261217_mode_maison_scores_cadeaux.sql`, demandée par Gabriel ; vérifié : 49 progressions inchangées, droits inchangés) : en Mode Maison `student_submit_score` renvoie l’état officiel sans rien écrire (`home:true`, gain 0) ; `student_claim_coins / _credits / _vouchers / _level` renvoient `claimed:0, home:true` et laissent tout en attente ; `student_save_progress_v2` refuse (`SYNC_CONFLICT`) toute sauvegarde officielle d’une tablette qui a chargé ses données à la maison, quel que soit le mode (classe ou protection désactivée).
  - **Migration 5 appliquée le 09/12/2026** (`20261218_mode_maison_calcul.sql`, demandée par Gabriel ; fonctions reprises de leur définition en ligne ; vérifié : 28 progressions du Calcul inchangées, 0 série marquée maison) : voir « Zoo de Calcul en Mode Maison » plus bas.
- Réponses de Gabriel (08/12/2026) : protéger le Mode Maison seulement (pas de refonte du temps de classe) ; cadeaux et gains en attente = versés au retour en classe.

## Constat de l’audit
- **Lecture** : progression, pièces, roues, jeux débloqués, médailles = un JSON écrit par la tablette (`student_save_progress_v2` remplace tout, sans contrôle). Masquer des boutons ne protège rien : la protection doit être dans cette fonction.
- **Calcul** : le serveur écrit déjà la progression ; trois branchements suffisent (`lab_student_submit_round`, `lab_student_spin_wheel`, `lab_student_state`).
- Rien en base sur les horaires, le fuseau ou les vacances. Une session élève dure 7 jours : le mode se décide à chaque écriture, avec l’heure du serveur.

## Décisions de conception (modifiables par Gabriel)
- En Mode Maison, le serveur garde l’ancienne valeur des clés officielles de la Lecture et range le travail dans une colonne séparée `practice`. Empêcher la triche pendant le Mode Classe serait une refonte : hors périmètre.
- Continuité d’un exercice (§ 11.6) : le serveur retient dans quel mode chaque tablette a chargé ses données (`student_sessions.loaded_mode`) ; des données chargées à la maison ne deviennent jamais officielles ; un exercice fini après le passage en Mode Maison est gardé comme entraînement. Pas de jeton par exercice.
- Cadeaux de l’enseignant et gains en attente : ils restent en attente à la maison, versés au retour en classe.
- Jeux à la maison : jeux déjà débloqués, sans toucher aux parties ni aux pièces, scores à part.
- Vacances : table remplie par migration (zones A, B, C, Corse), corrigeable, sans appel réseau à l’exécution.
- Classes existantes : rien ne change sans activation ; nouvelles classes : protection automatique.

## Zoo élève en Mode Maison (étape 3, zoo-connecte.html)
- `bootCloud` lit `mode` ; à la maison `HOME = {off, reward, hi, log}` et l’élève travaille sur `homeMerge(officiel, practice)` : `homeUp` réunit sans jamais descendre sous l’officiel (nombres : le plus grand ; objets : clé par clé ; listes : réunion). Pièces, parties, roues, bons, jeux débloqués, records, lectures en attente (`reviews`) = toujours l’officiel.
- Une lecture faite à la maison porte `home: 1` et ne vaut jamais une médaille (`best()` ne compte que `HOME.off`) : niveau et animaux de la lecture ne bougent pas. « Je m’enregistre » et « Mon maître(sse) écoute » sont cachés ; `applyRecDecisions` et `claimGifts` ne tournent pas (cadeaux et décisions attendent la classe).
- `data.reward = false` à la maison (réglage d’origine gardé dans `HOME.reward`, renvoyé tel quel dans la sauvegarde) : ni pièces, ni roue, ni boutique ; pas de scène d’évolution (`showEvolution` → encouragement `homeCheer`).
- Jeux : seulement ceux déjà débloqués, si l’enseignant n’a pas coupé les récompenses (`homeGames`) ; aucune partie dépensée ; limite quotidienne de l’enseignant gardée (`HOME.log`) ; scores à part (`HOME.hi`), jamais envoyés (`student_submit_score` n’est pas appelé) ; consignes sans « pièce d’or » (`homeText`). `HOME.hi` / `HOME.log` voyagent dans `practice.homeHi` / `practice.homeLog`.
- Pastille « 🏠 Mode Maison » (`#home-badge`, `body.mode-home`), message de bienvenue une seule fois par appareil (`homeWelcome`, localStorage `zoo_maison_vu_<élève>`, bouton 🔊).
- Changement de mode page ouverte : `modeCheck` (RPC `student_mode`, à l’accueil et au retour sur la page, au plus 1×/min, jamais pendant un exercice) recharge la page ; une sauvegarde refusée (`SYNC_CONFLICT`) parce que le mode a changé recharge aussi, sans le message « modifiée ailleurs » (`showSyncConflict` → `syncWarning` seulement si le mode n’a pas changé).
- GS : coffre du défi sans pièce à la maison (`C.home`, gs-lecture.js v10).
- Faux serveur : `zoo-test.html?maison=1` (maison), `?maison=0` (classe), puis `window.__srv.mode = "class" | "home"` ; l’état du faux serveur survit au rechargement (sessionStorage `zoo_faux_serveur`).
- **Décidé par Gabriel (09/12/2026)** : à la maison, une carte « son reconnu / écrit » gagnée à l’entraînement montre son animal dans « Mes cartes » (elle redevient un œuf en classe) ; les jeux à la maison ne dépensent pas de partie mais gardent la limite quotidienne de l’enseignant.
- Corrigé par la migration 4 : une tablette qui a chargé ses données à la maison ne peut plus rien écrire d’officiel, même si la protection est désactivée entre-temps.

## Zoo de Calcul en Mode Maison (étape 5, migration 20261218 + labo-calcul.html)
- **Serveur** : `lab_calc_progress.practice / practice_at` (entraînement, même forme que `progress`, sans `gsw`), `lab_calc_rounds.practice` (série faite à la maison). `lab__home_merge(officiel, entraînement)` : par étape, la fiche avec le plus de réussites (`ok`), puis le plus de séries ; `nums` / `calcs` : le plus grand compteur ; GS : une étape validée l’emporte ; roues (`gsw`) : officiel seulement. À la maison, `lab_student_submit_round` et `lab__gs_round` partent de cette fusion, écrivent dans `practice`, donnent 0 pièce, aucune roue, renvoient `home:true` ; le déclencheur `lab__complete_assignment` ignore les séries de la maison (l’exercice donné reste à faire) ; `lab_student_spin_wheel` refuse ; `lab_student_buy_play / _use_play` renvoient `reason:"home"` ; `lab_student_state` renvoie la fusion comme `progress`, `wheels: 0`, plus `mode` et `why` (aussi hors maison). `lab_teacher_results` n’a pas changé : l’enseignant ne voit que l’officiel.
- **Zoo de Calcul** (`labo-calcul.html`) : `S.home` (= `mode === "home"` de `lab_student_state`) → `S.noReward` (mêmes écrans que « récompenses désactivées »), `body.mode-home`, `body.home-games` (« Jouer » reste visible si l’enseignant autorise les jeux : le cadre du Zoo de Lecture gère lui-même la maison), pastille `#home-badge`, bienvenue une seule fois (`homeWelcome`, même repère `zoo_maison_vu_<élève>` que la Lecture), bilan « 🏠 Bravo ! Bel entraînement à la maison. », `claimGifts` ne réclame rien. `modeCheck()` (au plus 1 fois par minute, jamais en pleine série) recharge la page quand le mode a changé ; si la série a été rangée à la maison alors que la page se croyait en classe, ni pièce ni roue et rechargement au retour à la mission. Parcours GS (`calcul/gs-calcul.js`) : rien à changer (les roues passent par `X.wheels()`).
- **Tests** : `node tools/test_mode_maison_calcul.js` (24 contrôles, faux serveur `labo-calcul-test.html?maison=1` à la maison, `?maison=0` en classe, `window.__lab.mode` modifiable, `__lab.practice`). Non essayé sur une vraie tablette.
- **Limite connue** : l’historique des 30 dernières séries (`hist`) vu par l’élève à la maison est celui de l’entraînement ; l’enseignant ne voit pas encore les séries de la maison (écran « Travail à la maison » à faire, données prêtes : `practice`, `practice_at`, `lab_calc_rounds.practice`).

## Migrations prévues (une à la fois, accord de Gabriel avant chaque application)
1. Fait (voir plus haut).
2. Fait (voir plus haut).
3. Fait (voir « Zoo élève en Mode Maison »).
4. Fait (voir plus haut).
5. Fait (voir « Zoo de Calcul en Mode Maison »).
6. Nouvelles classes = protection automatique.

Tests : `tools/sql/test_mode_maison.sql` et `tools/sql/test_mode_maison_calcul.sql` (à compléter à chaque migration).

**Attention** : le serveur protège maintenant la Lecture, les jeux, les cadeaux et le Calcul, mais ne régler aucune vraie classe (`teacher_class_mode_set`) avant l’écran enseignant « Travail à la maison » et l’accord de Gabriel : sans lui, l’enseignant ne voit pas ce que l’élève a fait à la maison et ne peut pas régler les horaires. Reste aussi : calendrier des vacances (`zoo_holidays` vide), migration 6, texte pour les parents, landing.

## À lire en ligne avant d’écrire (lecture seule)
`student_get_progress_v2` (absente du dépôt), politiques RLS de `classes`, `student_progress`, `teacher_zoo_settings`, écarts entre migrations et fonctions en ligne.

## Ensuite
Phase 3 (écrans enseignant et élève, salle de jeux), phase 4 (horaires, vacances, gel, séances, statistiques), phase 5 (tests, texte parents, landing, rapport final).
