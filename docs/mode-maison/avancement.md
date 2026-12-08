# Mode Maison / Mode Classe — avancement (passation)

À lire avec `cahier-des-charges.md` (demande de Gabriel, 08/12/2026) et `audit.md` (existant, modèle minimal, six migrations).

## État au 08/12/2026
- Phase 1 (analyse) : **faite**. Rien n’est codé, la base n’a pas été touchée.
- Phase 2 (socle serveur) : en cours, migration 1 à écrire et à essayer sur une base locale jetable.

## Constat de l’audit
- **Lecture** : progression, pièces, roues, jeux débloqués, médailles = un JSON écrit par la tablette (`student_save_progress_v2` remplace tout, sans contrôle). Masquer des boutons ne protège rien : la protection doit être dans cette fonction.
- **Calcul** : le serveur écrit déjà la progression ; trois branchements suffisent (`lab_student_submit_round`, `lab_student_spin_wheel`, `lab_student_state`).
- Rien en base sur les horaires, le fuseau ou les vacances. Une session élève dure 7 jours : le mode se décide à chaque écriture, avec l’heure du serveur.

## Décisions de conception (modifiables par Gabriel)
- En Mode Maison, le serveur garde l’ancienne valeur des clés officielles de la Lecture et range le travail dans une colonne séparée `practice`. Empêcher la triche pendant le Mode Classe serait une refonte : hors périmètre.
- Continuité d’un exercice (§ 11.6) : court délai après le dernier passage en Mode Maison, pas de jeton par exercice.
- Cadeaux de l’enseignant et gains en attente : ils restent en attente à la maison, versés au retour en classe.
- Jeux à la maison : jeux déjà débloqués, sans toucher aux parties ni aux pièces, scores à part.
- Vacances : table remplie par migration (zones A, B, C, Corse), corrigeable, sans appel réseau à l’exécution.
- Classes existantes : rien ne change sans activation ; nouvelles classes : protection automatique.

## Migrations prévues (une à la fois, accord de Gabriel avant chaque application)
1. `zoo_class_mode`, `zoo_holidays`, `zoo__student_mode(p_student, p_now)`, RPC enseignant (régler, geler, séance), `student_mode(p_token)` — sans effet tant qu’aucune classe n’est réglée.
2. Colonnes `practice` (Lecture, Calcul) + `student_get_progress_v2` et `lab_student_state` enrichies.
3. `student_save_progress_v2` protégée.
4. `student_submit_score` et `student_claim_*`.
5. Calcul : `lab_student_submit_round`, `lab__gs_round`, `lab_student_spin_wheel`, `lab__complete_assignment`.
6. Nouvelles classes = protection automatique.

Tests : `tools/sql/test_mode_maison.sql` à créer (modèle : `tools/sql/run_labo_tests.sh`, `stub_schema.sql`), cas du § 14 du cahier des charges.

## À lire en ligne avant d’écrire (lecture seule)
`student_get_progress_v2` (absente du dépôt), politiques RLS de `classes`, `student_progress`, `teacher_zoo_settings`, écarts entre migrations et fonctions en ligne.

## Ensuite
Phase 3 (écrans enseignant et élève, salle de jeux), phase 4 (horaires, vacances, gel, séances, statistiques), phase 5 (tests, texte parents, landing, rapport final).
