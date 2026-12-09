# Mode Maison / Mode Classe — avancement (passation)

À lire avec `cahier-des-charges.md` (demande de Gabriel, 08/12/2026) et `audit.md` (existant, modèle minimal, six migrations).

## État au 08/12/2026
- Phase 1 (analyse) : **faite**. Rien n’est codé, la base n’a pas été touchée.
- Phase 2 (socle serveur) : en cours.
  - **Migration 1 appliquée le 08/12/2026** (`20261215_mode_maison_socle.sql`, accord de Gabriel) : `zoo_class_mode`, `zoo_holidays` (vide : dates officielles à vérifier puis à remplir), `zoo__mode_info`, `zoo__student_mode`, `student_mode(p_token)`, `teacher_class_mode_get / _set`, `teacher_class_session`. Vérifié en ligne : 0 classe réglée, tous les élèves en `legacy`.
  - **Migration 2 appliquée le 08/12/2026** (`20261216_mode_maison_lecture.sql`, accord de Gabriel ; vérifié : aucun entraînement, aucune session hors `legacy`, droits inchangés) : colonnes `student_progress.practice / practice_at`, `student_sessions.loaded_mode` ; `student_get_progress_v2` renvoie aussi `mode`, `why` et, à la maison, `practice` ; `student_save_progress_v2` en Mode Maison écrit dans `practice` (sans les clés économiques) et ne touche ni `progress` ni `updated_at` ; en Mode Classe, une tablette qui a chargé ses données à la maison reçoit `SYNC_CONFLICT` (elle recharge l’officiel). Un seul compteur `sync_version`.
  - Tests : `sh tools/sql/run_mode_maison_tests.sh` (86 contrôles).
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

## Migrations prévues (une à la fois, accord de Gabriel avant chaque application)
1. Fait (voir plus haut).
2. Fait (voir plus haut).
3. Côté élève (zoo-connecte.html) : en Mode Maison, fusionner `practice` dans les données de travail (union : jamais inférieur à l’officiel), cacher pièces / roue / boutique, recharger sans message d’erreur quand le serveur répond `SYNC_CONFLICT` après un changement de mode ; faux serveur `tools/fake-supabase.js` à suivre.
4. `student_submit_score` et `student_claim_*`.
5. Calcul : `lab_student_submit_round`, `lab__gs_round`, `lab_student_spin_wheel`, `lab__complete_assignment`.
6. Nouvelles classes = protection automatique.

Tests : `tools/sql/test_mode_maison.sql` (à compléter à chaque migration).

**Attention** : tant que les étapes 3 à 5 ne sont pas faites, ne régler aucune vraie classe (`teacher_class_mode_set`) : le Zoo élève ne sait pas encore afficher le Mode Maison, et les scores de jeux, cadeaux et le Calcul ne sont pas encore protégés.

## À lire en ligne avant d’écrire (lecture seule)
`student_get_progress_v2` (absente du dépôt), politiques RLS de `classes`, `student_progress`, `teacher_zoo_settings`, écarts entre migrations et fonctions en ligne.

## Ensuite
Phase 3 (écrans enseignant et élève, salle de jeux), phase 4 (horaires, vacances, gel, séances, statistiques), phase 5 (tests, texte parents, landing, rapport final).
