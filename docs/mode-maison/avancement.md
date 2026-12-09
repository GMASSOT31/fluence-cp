# Mode Maison / Mode Classe — avancement (passation)

À lire avec `cahier-des-charges.md` (demande de Gabriel, 08/12/2026) et `audit.md` (existant, modèle minimal, six migrations).

## État au 08/12/2026
- Phase 1 (analyse) : **faite**. Rien n’est codé, la base n’a pas été touchée.
- Phase 2 (socle serveur) : en cours.
  - **Migration 1 appliquée le 08/12/2026** (`20261215_mode_maison_socle.sql`, accord de Gabriel) : `zoo_class_mode`, `zoo_holidays` (vide : dates officielles à vérifier puis à remplir), `zoo__mode_info`, `zoo__student_mode`, `student_mode(p_token)`, `teacher_class_mode_get / _set`, `teacher_class_session`. Vérifié en ligne : 0 classe réglée, tous les élèves en `legacy`.
  - **Migration 2 appliquée le 08/12/2026** (`20261216_mode_maison_lecture.sql`, accord de Gabriel ; vérifié : aucun entraînement, aucune session hors `legacy`, droits inchangés) : colonnes `student_progress.practice / practice_at`, `student_sessions.loaded_mode` ; `student_get_progress_v2` renvoie aussi `mode`, `why` et, à la maison, `practice` ; `student_save_progress_v2` en Mode Maison écrit dans `practice` (sans les clés économiques) et ne touche ni `progress` ni `updated_at` ; en Mode Classe, une tablette qui a chargé ses données à la maison reçoit `SYNC_CONFLICT` (elle recharge l’officiel). Un seul compteur `sync_version`.
  - Tests : `sh tools/sql/run_mode_maison_tests.sh` (86 contrôles).
  - **Étape 3 faite le 09/12/2026 (Zoo élève, aucune migration)** : voir « Zoo élève en Mode Maison » plus bas. Test : `python3 tools/build_test_pages.py && node tools/test_mode_maison.js` (39 contrôles).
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
- **À corriger dans la migration 4** : si l’enseignant désactive la protection (mode `legacy`) pendant qu’une tablette a chargé ses données à la maison, sa prochaine sauvegarde est acceptée comme officielle (`student_save_progress_v2` ne refuse que `class` + `loaded_mode = home`) → refuser dès que le mode n’est pas `home` et `loaded_mode = 'home'`. Le Zoo se recharge déjà à l’accueil, mais le serveur doit le garantir.

## Migrations prévues (une à la fois, accord de Gabriel avant chaque application)
1. Fait (voir plus haut).
2. Fait (voir plus haut).
3. Fait (voir « Zoo élève en Mode Maison »).
4. `student_submit_score` et `student_claim_*`.
5. Calcul : `lab_student_submit_round`, `lab__gs_round`, `lab_student_spin_wheel`, `lab__complete_assignment`.
6. Nouvelles classes = protection automatique.

Tests : `tools/sql/test_mode_maison.sql` (à compléter à chaque migration).

**Attention** : tant que les étapes 4 et 5 ne sont pas faites, ne régler aucune vraie classe (`teacher_class_mode_set`) : les scores de jeux, les cadeaux et le Calcul ne sont pas encore protégés par le serveur (le Zoo élève ne les appelle plus à la maison, mais un appel direct passerait).

## À lire en ligne avant d’écrire (lecture seule)
`student_get_progress_v2` (absente du dépôt), politiques RLS de `classes`, `student_progress`, `teacher_zoo_settings`, écarts entre migrations et fonctions en ligne.

## Ensuite
Phase 3 (écrans enseignant et élève, salle de jeux), phase 4 (horaires, vacances, gel, séances, statistiques), phase 5 (tests, texte parents, landing, rapport final).
