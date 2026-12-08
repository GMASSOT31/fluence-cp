# Mode Maison / Mode Classe — audit de l’existant (08/12/2026)

Audit en lecture seule (code du dépôt + fichiers `supabase/migrations/`). Aucune base réelle consultée : tout ce qui dépend du schéma d’origine (créé avant la première migration du dépôt) est marqué **non vérifié** et doit être relu en ligne (`pg_get_functiondef`, `pg_policies`) avant d’écrire une migration. Numéros de ligne approximatifs.

## 1. Lecture : où vit la progression officielle

- **Une seule ligne par élève** : `student_progress(student_id, teacher_id, progress jsonb, sync_version, updated_at, pending_coins, pending_credits, given_vouchers, pending_level)`. Colonnes ajoutées par `20261020_cadeau_pieces.sql` (pending_coins 0–10 000), `20261118_labo_roue_identique.sql` (pending_credits 0–1000), `20261023_bons_remis.sql` (given_vouchers), `20261120_ajuster_niveau.sql` (pending_level). La création de la table n’est pas dans le dépôt.
- **`student_save_progress_v2`** : dernière (et seule) définition dans `20261106_fluence_plafond_250.sql`. Le serveur vérifie seulement :
  1. `p_progress` est un objet JSON de moins de 100 000 octets ;
  2. dans `results[]`, un `mclm` > 250 est mis à 0 et marqué `fraud` ;
  3. le jeton (`student_sessions.token_hash` = sha256, `expires_at > now()`) ;
  4. le contrôle de version (`sync_version = p_version`, sinon `SYNC_CONFLICT`).
  Puis `progress = excluded.progress` : **remplacement complet**. Aucun contrôle sur `coins`, `credits`, `wheels`, `hi`, `arcadeUnlocked`, `vouchers`, `listen`, `dictee`, etc. Aucune comparaison avec l’ancienne valeur.
- **`student_get_progress_v2`** : **aucune définition dans le dépôt** (non vérifié). D’après le client (`bootCloud`, zoo-connecte.html ≈ l. 9344) elle renvoie `{progress, version}`.
- **Le client envoie tout d’un bloc** : `cloudSnapshot()` (zoo-connecte.html ≈ l. 2420–2452), envoyé par `cloudFlush()` (≈ l. 2460) 700 ms après chaque `save()`.

| Nature | Clés de `progress` |
|---|---|
| Pédagogiques (progression officielle) | `results` (lectures, `src` train / rec / adj, `void`, `fraud`), `readOnce`, `listen`, `dictee`, `phono`, `compr`, `decomp`, `infer`, `gs`, `remed` (exercices donnés, vocabulaire, `vocabCompleted`, `vocabReview`), `reviews` (lectures enregistrées en attente), `phonemeStarted`, `phonemePlan`, `pathPlan`, `loopx`, `stats` (mesures, confusions, jours), `notes` |
| Économiques | `coins`, `credits`, `wheels` (roues en attente), `vouchers` (bons achetés), `arcadeUnlocked`, `avatarStyle` (tickets, styles débloqués), `hi` (records ; `best` sert aux pièces et au classement), `playLog` (limite quotidienne), `evos` (évolutions en attente) |
| Neutres | `avatar`, `selSound`, `selKind`, `shop`, `maxPlays`, `reward`, `sfx` (copies des réglages), `liveAge`, `liveAct` |

- **Animaux** : pas de collection stockée. `petState(sid, son)` (≈ l. 3919) les recalcule à partir de `results` (niveaux validés). Protéger `results` protège donc les animaux.
- **Conclusion** : non. Aujourd’hui le serveur ne peut empêcher aucun client d’écrire n’importe quel solde de pièces ou n’importe quelle progression en Lecture. Un appel direct à `student_save_progress_v2` avec un jeton valide suffit (`{"coins":9999, …}`).

## 2. Lecture : sources de récompenses et écritures sensibles

RPC appelées par zoo-connecte.html :

| RPC (ligne) | Écrit | Qui calcule | Migration |
|---|---|---|---|
| `student_save_progress_v2` (2464) | tout `progress` | **client** | 20261106 |
| `student_submit_score` (2599) | `progress.hi[jeu]`, `progress.coins` (+3 record perso, +10 record de classe) | serveur (bornes par jeu, verrou par classe et jeu, version) | 20261121_tuiles_fusee |
| `student_get_class_records` (2505) | rien (lit `progress.hi` de la classe) | serveur | 20261121_tuiles_fusee |
| `student_claim_coins` (2521) | `pending_coins` → `progress.coins` | serveur | 20261020_cadeau_pieces |
| `student_claim_credits` (2533) | `pending_credits` → `progress.credits` | serveur | 20261118 |
| `student_claim_vouchers` (2547) | `vouchers[].done` | serveur | 20261023_bons_remis |
| `student_claim_level` (2558) | `results` (`src:"adj"`, `void`), `listen.done` | serveur (file de l’enseignant) | 20261121_ajuster_niveau_ecoute |
| `verify_evaluation_code` (3133, 8669) | `evaluation_attempts` seulement ; renvoie vrai / faux | serveur ; **le résultat n’est lié à aucune écriture** : la médaille est ensuite écrite par le client | 20261020_evaluation_mot_de_passe |
| `student_here` (2276) | `student_sessions.seen_at` | serveur | 20261213 |
| `student_get_teacher_settings`, `student_session_profile`, `student_vocabulary_queue`, `get_*` | rien | — | — |
| `student_change_pin` (6707) | code secret | serveur | 20261031 |

Tout le reste est calculé et écrit par le client, puis part dans le JSON :

- **Pièces d’exercice** : écoute (≈ l. 4897), phono (5134), compréhension (5303), vocabulaire (5429), remédiation (5443), inférences (5809), décomposition (5985), dictée (6197), objectif d’un jeu `COIN_GOAL` (4074–4099, 7273), GS (`gs-lecture.js` l. 143).
- **Roue** : `data.wheels.push` (≈ l. 3736, 4898, 5430, 5810, 5987, 6198, 8165 achat d’un tour, 8934 ; `gs-lecture.js` l. 172, 452). `openWheel` (≈ l. 6934) ; **le tirage est fait par le client** (`Math.random`, ≈ l. 6962) et crédite `coins` ou `credits`.
- **Évolutions** : `data.evos.push` (≈ l. 8937, `recordReview`), cosmétique.
- **Boutique** (≈ l. 8150–8195) : paquet de parties (`packPrice`), tour de roue (`wheelPrice`), ticket d’avatar, récompenses de l’enseignant (`vouchers.push`). Prix lus dans les réglages mais appliqués par le client.
- **Achat de jeu** : `unlockArcadeGame` (≈ l. 6506–6535) : `arcadeUnlocked` + débit `gamePrice`, client.
- **Parties** : `playGame` (≈ l. 7025) : `credits − 1`, `playLog`, limite `maxPlays` vérifiée par le client.
- **Records** : seul point calculé par le serveur, mais `hi` étant aussi dans le JSON, un client peut l’écraser par `student_save_progress_v2`.
- **Médaille / validation de lecture** : `data.results.push` (≈ l. 3702 entraînement, 3730 évaluation, 8928 `recordReview`), `applyRecDecisions` ; client.

## 3. Calcul : le serveur écrit déjà la progression

Dernières définitions :

| Fonction | Fichier |
|---|---|
| `lab_student_submit_round` | `20261209_gs_calcul.sql` (≈ l. 95 ; écrite `CREATE OR REPLACE` en majuscules) |
| `lab__gs_round` | `20261209_gs_calcul.sql` (≈ l. 22) |
| `lab__wheels_earned` | `20261209_gs_calcul.sql` (≈ l. 13) |
| `lab_student_spin_wheel` | `20261118_labo_roue_identique.sql` (≈ l. 35) |
| `lab_student_state` | `20261203_pedagogie_par_classe.sql` (≈ l. 148) |
| `lab__complete_assignment` (déclencheur `after insert` sur `lab_calc_rounds`, créé par `20261121_assignation_calcul.sql`) | `20261203_pedagogie_par_classe.sql` (≈ l. 229) |
| `lab__require_student` | `20261112_labo_calcul.sql` (≈ l. 85) |
| `lab__shared_wallet` | `20261114_labo_monnaie_commune.sql` |

Ce qu’écrit `lab_student_submit_round` (CP / CE1) :

- `lab_calc_rounds` : une ligne par `round_id` (anti-rejeu, clé `(student_id, round_id)`), avec `coins`.
- `lab_calc_progress.progress` : `levels["activité:étape"] = {r, q, c, rp, h, ms, ok, best, last}`, `hist` (30 dernières séries), `nums`, `calcs` (collections).
- Pièces : 1 ou 2 par série réussie d’au moins 5 questions, 10 séries payées par jour au plus (jour compté en `Europe/Paris`). Vers `student_progress.pending_coins` si `app_settings.lab_calcul.shared_wallet`, sinon `lab_calc_progress.test_coins`.
- Le client n’envoie que `p_correct`, `p_total`, `p_stats` : le serveur fait confiance au nombre de bonnes réponses (les questions ne sont pas tirées par le serveur).

`lab__gs_round` : `progress.gs[palier] = {r, q, c, h, n, ok, ko, aid, val, last}`, `gsh` (60 séries), `hist`, `gsw` (+1 roue par série réussie), `gsr` (comptine) ; aucune pièce.

Roues : `lab__wheels_earned(progress)` = 1 par étape avec `ok ≥ 1`, 2 si `ok ≥ 2`, plus `gsw` ; roues restantes = gagnées − `lab_calc_progress.wheels_used` (`20261117_labo_roue.sql`). `lab_student_spin_wheel` tire au serveur et crédite `pending_credits` ou `pending_coins` (ou `test_*`).

**Où brancher l’entraînement** (trois points suffisent) :

1. `lab_student_submit_round`, juste après l’anti-rejeu et **avant** le renvoi vers `lab__gs_round` : si le mode n’est pas « classe », écrire dans un objet séparé (ex. `lab_calc_progress.practice`, même forme `levels / gs / hist`), `v_coins := 0`, aucun `pending_coins`, pas de `gsw`. La ligne de `lab_calc_rounds` doit porter un repère (colonne `practice boolean`) : sinon le déclencheur `lab__complete_assignment` marquerait l’exercice donné comme réussi et le plafond « 10 séries payées par jour » serait faussé.
2. `lab_student_spin_wheel` : refuser hors mode classe (les roues gagnées en classe restent en attente).
3. `lab_student_state` : renvoyer aussi `mode` et `practice`, pour que `labo-calcul.html` (≈ l. 371, 851, 904, 1069) et `calcul/gs-calcul.js` (≈ l. 113, 321) affichent le bon parcours sans rien décider.

La Boutique et « Jouer » du Calcul sont les écrans de la Lecture dans un cadre (`zoo-connecte.html?vue=…&integre=1`, `zoo-embed.js`) : ils héritent des protections de la Lecture.

## 4. Identité, classe, temps

- **Jeton → élève** : `student_sessions(token_hash, student_id, expires_at, seen_at)` ; `token_hash = encode(extensions.digest(p_token,'sha256'),'hex')`. Chaque fonction refait la jointure `student_sessions → students` (`teacher_id`, `class_id`). Côté Calcul : `lab__student_from_token` + `lab__student_allowed` (`20261112_labo_calcul.sql`). Il n’existe pas de fonction commune côté Lecture.
- **Une session dure 7 jours** (`student_sign_in`, `20261119_code_classe_3_caracteres.sql` l. 74) : un élève connecté le vendredi en classe est encore connecté le samedi à la maison. Le mode doit donc être évalué à chaque écriture, jamais à la connexion.
- **`classes`** : colonnes connues `id, name, school_year, access_code, teacher_id, ghosted_at` (sélection d’enseignants.html ; `ghosted_at` ajouté par `20261025_ghost_classe.sql`). Les enseignants font des `update` directs (nom, code) : une politique RLS de mise à jour existe (non vérifiée). Création par l’admin : `20261124_admin_cree_pour_enseignant.sql`.
- **Fuseau, horaires, vacances en base** : rien. Seule trace : `at time zone 'Europe/Paris'` en dur pour le plafond quotidien du Calcul. Côté client, `schoolWeeks` (pedagogie.js ≈ l. 1736) approche les vacances par quatre périodes fixes (17/10–02/11, 19/12–04/01, 13/02–01/03, 10/04–26/04), sans zone ni jours fériés : inutilisable comme calendrier officiel.
- **`app_settings(key, value jsonb, updated_at)`** : RLS admin seulement (`admin_manage_app_settings`, `20261107_acceptation_auto_places.sql`) ; lue par les fonctions `SECURITY DEFINER`.
- **`teacher_zoo_settings(teacher_id, settings jsonb, updated_at)`** : une ligne par enseignant. RLS non vérifiée (table d’origine) ; le client lit et fait un `upsert` direct. Déclencheur `zoo_keep_exo_settings` (`20261212`).
- **`zoo_class_pedagogy(class_id, subject 'lecture'|'calcul', settings)`** : RLS activée, aucun droit direct ; écrite seulement par `admin_set_class_pedagogy` (`20261203`, recréée en `20261209`).

## 5. Réglages

- **Vers l’élève** : `student_get_teacher_settings` (`20261203_pedagogie_par_classe.sql` ≈ l. 102) = `zoo__reading_settings(teacher_id)` (modèle figé + `teacher_zoo_settings.settings`) fusionné avec `zoo_class_pedagogy` (lecture) de la classe. Tout le JSON de l’enseignant est transmis. Calcul : `zoo__calculation_settings(teacher, class)` dans `lab_student_state`.
- **Depuis l’enseignant** : `collectSettings()` (enseignants.html ≈ l. 2411) puis `saveTeacherSettings()` (≈ l. 2440) : relecture, fusion à trois (`settingsMerge`), `upsert` direct de tout le JSON dans `teacher_zoo_settings`. Calcul : RPC `lab_teacher_settings_set`.
- **Réglage par classe sans migration** : oui pour le stockage, sur le modèle de `settings.paths = {classes:{id:…}}` (ex. `settings.home.classes[idClasse]`). Mais **le lire côté serveur demande de toute façon une migration** (la fonction de mode). Limites : JSON enregistré d’un bloc (risque d’écrasement par une page ancienne), pas de validation serveur, et une séance « ouverte pendant 60 min » y serait mal placée (écriture fréquente, heure du navigateur).

## 6. Vulnérabilités au regard du cahier des charges

1. **Critique — la Lecture est un JSON écrit par le client.** Pièces, parties, roues, jeux débloqués, bons, médailles, niveaux : tout passe par `student_save_progress_v2` sans contrôle. Masquer les boutons en Mode Maison ne protège rien. *Migration raisonnable* : en Mode Maison, la fonction ne remplace plus tout ; elle garde l’ancienne valeur des clés économiques et pédagogiques et range le reste dans une colonne `practice`. *Refonte* : empêcher la triche **en Mode Classe** (pièces calculées par le serveur exercice par exercice) ; hors périmètre.
2. **Critique — le tirage de la roue et les achats sont côté client** (≈ l. 6962, 8150–8195, 6529). Couvert par le point 1 en Mode Maison (soldes gelés).
3. **Élevée — `student_submit_score`** écrit `hi` et des pièces à toute heure. *Migration simple* : en Mode Maison, ne rien écrire dans `progress` (renvoyer `gain 0`, score rangé dans `practice.hi`).
4. **Élevée — `student_claim_coins / credits / vouchers / level`** déversent les files dans `progress` à toute heure. Ce sont des dons de l’enseignant, mais `pending_coins` reçoit aussi les gains du Calcul. À décider : les laisser en attente en Mode Maison (simple, rien n’est perdu).
5. **Élevée — Calcul** : séries, pièces et roues créditées à toute heure ; branchement simple (§3).
6. **Moyenne — session de 7 jours et heure du client** : aucune notion de mode ; `Date.now()` de la tablette date les résultats. Le serveur doit décider avec `now()`.
7. **Moyenne — continuité (11.6)** : le serveur ne sait pas quand un exercice de Lecture commence. Approximation par migration : garder l’heure du dernier passage en Mode Maison et refuser toute écriture officielle dans un délai court après (ex. 3 min). Une vraie garantie « commencé et terminé sous autorisation » demanderait un jeton d’exercice délivré par le serveur (refonte de chaque activité).
8. **Moyenne — deux appareils** : `sync_version` évite déjà le double crédit en Lecture, `round_id` en Calcul.
9. **Faible — `verify_evaluation_code`** n’est lié à aucune écriture ; en Mode Maison la médaille est de toute façon gelée par le point 1.
10. **Faible — données enseignant** : `teacher_students_seen`, Ma classe et les fiches lisent `progress` ; tant que l’entraînement est dans une autre colonne, rien ne change pour elles.

## 7. Proposition de modèle minimal

- **Réglages du mode par classe** : table `zoo_class_mode(class_id pk, protection 'off'|'auto'|'strict', tz text default 'Europe/Paris', schedule jsonb, zone text, frozen_until timestamptz, frozen boolean, session_until timestamptz, session_excluded uuid[], updated_at)`, sans droit direct ; écriture par `teacher_set_class_mode(p_class, p_patch)` (enseignant de la classe ou admin). Absence de ligne = `off` (classes existantes inchangées, 11.8) ; un déclencheur d’insertion sur `classes` crée la ligne `auto` pour les nouvelles.
- **Vacances** : table `zoo_holidays(zone, starts, ends, label)` remplie par migration (source officielle recopiée, corrigeable par l’admin) ; aucune dépendance réseau à l’exécution.
- **Séances** : champs `session_until` / `session_excluded` de `zoo_class_mode` (une séance à la fois par classe), fonctions `teacher_start_session(p_class, p_minutes)` / `teacher_stop_session`.
- **Entraînement Lecture** : colonne `student_progress.practice jsonb` (+ `practice_at`), même forme que `progress` limitée aux clés pédagogiques + `stats`.
- **Entraînement Calcul** : colonne `lab_calc_progress.practice jsonb`, colonne `lab_calc_rounds.practice boolean`.
- **Fonction centrale** : `zoo__student_mode(p_student uuid) returns text` (`'class'`, `'home'`, `'legacy'`), `stable security definer`, heure du serveur dans le fuseau de la classe, ordre de priorité du § 11.2 ; plus `student_mode(p_token)` pour l’affichage.
- **Points d’entrée qui la consultent** : `student_save_progress_v2`, `student_get_progress_v2` (renvoyer `mode` et `practice`), `student_submit_score`, les quatre `student_claim_*`, `lab_student_submit_round` (donc `lab__gs_round`), `lab_student_spin_wheel`, `lab_student_state`, `lab__complete_assignment`.

**Migrations, dans l’ordre** (une à la fois, chacune partant de la définition en ligne) :
1. tables `zoo_class_mode`, `zoo_holidays`, fonction `zoo__student_mode`, RPC enseignant, `student_mode` — sans effet tant qu’aucune classe n’est réglée ;
2. colonnes `practice` (Lecture et Calcul) + `student_get_progress_v2` et `lab_student_state` enrichies ;
3. `student_save_progress_v2` protégée (gel des clés officielles, écriture dans `practice`, relèvement « entraînement ≥ officiel ») ;
4. `student_submit_score` et `student_claim_*` ;
5. Calcul : `lab_student_submit_round`, `lab__gs_round`, `lab_student_spin_wheel`, `lab__complete_assignment` ;
6. déclencheur « nouvelles classes = automatique ».

**Tests réutilisables** : `tools/sql/run_labo_tests.sh` (PostgreSQL local jetable, `stub_schema.sql` = rôles, `auth.uid()`, pgcrypto, teachers / classes / students / student_sessions / student_progress / app_settings ; `test_labo.sql`, 293 lignes) et `tools/sql/run_gs_calcul_tests.sh` + `test_gs_calcul.sql` (schéma réduit avec bouchons, modèle le plus proche pour tester `lab_student_submit_round`). PostgreSQL 16 est présent sur cette machine (`/usr/lib/postgresql/16`, `psql`). Il n’existe **aucun test SQL pour la Lecture** : `student_save_progress_v2`, `student_submit_score` et les `student_claim_*` devront être copiés depuis leurs migrations dans un nouveau `test_mode_maison.sql`. Pour simuler l’heure, donner à `zoo__student_mode` un second paramètre `p_now timestamptz default now()`. Côté navigateur : `tools/fake-supabase.js` (l. 69–108) et `tools/fake-labo.js` imitent ces RPC et devront suivre.

## Non vérifié (à lire en ligne avant d’écrire)
Définition de `student_get_progress_v2` ; politiques RLS de `student_progress`, `teacher_zoo_settings`, `classes`, `students` ; écarts éventuels entre les fichiers de migration et les fonctions réellement en ligne ; usage réel de `lab_student_buy_play` / `lab_student_use_play` (présentes en base d’après `20261112`, plus appelées par `labo-calcul.html`).
