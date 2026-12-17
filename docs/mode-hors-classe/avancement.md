# Mode hors classe — avancement (passation)

Demande : PR de commande #547 (`docs/studioy/demande-mode-hors-classe-20261215.md`). Branche `claude/studioy-mode-hors-classe`, PR #549. **Publié le 15/12/2026 avec l’accord de Gabriel : migrations `20261225`, `20261226`, `20261227` appliquées dans cet ordre (fonctions en ligne identiques aux fichiers, aucune classe réglée à ce moment-là), puis fusion sur `main`.** Le mode reste éteint tant qu’une classe ne l’active pas.

## Ce que c’est
Par classe, l’enseignant indique quand ses élèves sont en classe. En dehors de ces moments, le Zoo (Lecture et Calcul, GS / CP / CE1) ne montre que les exercices déjà donnés à l’élève ; Ma mission, la progression, les cartes, la salle de jeux et la boutique sont en pause ; rien n’est gagné ni validé. Au retour en classe, tout réapparaît tel quel.

Le hors classe réutilise le **Mode Maison** (`docs/mode-maison/avancement.md`) : c’est le mode `home` avec un drapeau de classe `outside`. Une classe réglée en Mode Maison simple (`outside` faux) garde son comportement. Le gel des récompenses (`frozen`) et le réglage « Activer la roue et les récompenses » ne sont jamais modifiés.

## Réglage enseignant (Ma classe › « ⋯ Classe » › « Temps de classe »)
`hors-classe.js` (`window.ZooHorsClasse`, chargé par enseignants.html) :
- pastille : Désactivé / 🏫 Mode classe en ce moment / 🏠 Hors classe en ce moment ;
- fenêtre « 🏠 Régler le mode hors classe » : mode actuel, pourquoi (source : horaires, vacances, exception), prochain changement ; case d’activation (désactivé par défaut pour toutes les classes) ; « Aujourd’hui seulement » (mode classe ou hors classe jusqu’à minuit, heure de Paris) ; heures de classe par jour (plusieurs créneaux) ; vacances datées (reprise automatique le lendemain de la fin).
- Priorité : exception du jour › vacances › horaires. Heure du serveur, fuseau Europe/Paris ; l’horloge de la tablette ne compte pas. Aucune géolocalisation.

## Serveur (deux migrations, appliquées le 15/12/2026)
1. `20261225_mode_hors_classe.sql` : colonnes `zoo_class_mode.outside`, `holidays`, `override`, `override_until` ; `zoo__mode_info` recréée (ajoute `out`, vacances de la classe, exception) ; `zoo__mode_next` (prochain changement) ; `teacher_class_mode_get` / `_set` complétées ; déclencheurs `zoo_outside_keep_practice_*` sur `student_progress` (en hors classe, même l’entraînement de la maison n’est pas écrit).
2. `20261226_mode_hors_classe_calcul.sql` : déclencheur `lab_calc_outside_guard` sur `lab_calc_rounds` : en hors classe, une série qui n’est pas l’exercice donné est refusée (`HORS_CLASSE`).

Les protections du Mode Maison déjà en place font le reste : progression officielle non écrite, ni pièce, ni roue, ni cadeau versé, ni score de jeu, exercice donné du Calcul non terminé, `SYNC_CONFLICT` si le mode a changé depuis le chargement.

Aucune fonction élève existante n’est recréée (versions en ligne incertaines) : le Zoo apprend `out` par `student_mode(p_token)`.

### Plan d’application (avec accord de Gabriel, avant la fusion)
1. Vérifier le projet (`list_projects` → `pcxpazpflnlwmhyuozdx`) et relire en ligne `zoo__mode_info`, `teacher_class_mode_get`, `teacher_class_mode_set` (`pg_get_functiondef`) : elles doivent être celles de `20261215`.
2. Appliquer `20261225`, puis `20261226` (une à la fois).
3. Vérifier en lecture seule : `select count(*) from zoo_class_mode` inchangé, aucune ligne avec `outside`, déclencheurs présents, droits d’exécution inchangés.
4. Fusionner ensuite seulement. Sans les migrations, l’écran enseignant affiche « Ce réglage n’est pas encore disponible » et rien ne change pour les élèves.

### Retour arrière
`drop trigger` des trois déclencheurs et de leurs fonctions (`zoo__outside_keep_practice`, `lab__outside_guard`), recréer `zoo__mode_info`, `teacher_class_mode_get`, `teacher_class_mode_set` depuis `20261215_mode_maison_socle.sql`, `drop function zoo__mode_next, zoo__holidays_ok`, puis `alter table zoo_class_mode drop column outside, holidays, override, override_until`. Aucune donnée d’élève n’est touchée par l’aller ni par le retour.

## Zoo élève
- **Lecture** (zoo-connecte.html : `OUT`, `OUT_PASS`, `OUT_VIEWS`, `outNone`) : accueil = les exercices donnés individuellement (`settings.assign`, jusqu’à 3) ou « Pas d’exercice pour le moment. Ta mission t’attend en classe. » ; tout autre écran (lien direct, `?vue=`, boutons) ramène à l’accueil ; pas de roue, de pièces, de jeux, de boutique, d’avatar ; rien n’est sauvegardé : l’exercice sera de nouveau proposé en classe.
- **Calcul** (labo-calcul.html : `S.out`, `outHome`) : accueil = l’exercice donné (un seul) ou le même message ; bilan sans étoile ; série refusée par le serveur = message doux puis rechargement.
- Le mode est revérifié au plus une fois par minute sur l’accueil et à chaque fin d’activité ; s’il change, la page se recharge avec un message d’accueil lu à voix haute (🔊).

## Tests (fixtures seulement, aucune donnée réelle)
- `sh tools/sql/run_mode_maison_tests.sh` : base PostgreSQL locale jetable ; **81 contrôles hors classe** (`tools/sql/test_mode_hors_classe.sql`) : horaires, mercredi, week-end, vacances et reprise, heure d’été, exception et expiration, deux classes indépendantes, écritures Lecture et Calcul, retour en classe, Mode Maison simple inchangé. (Le script s’arrête ensuite sur `test_echecs.sql`, échec déjà présent sur `main`, sans rapport.)
- `python3 tools/build_test_pages.py && node tools/test_mode_hors_classe.js` : **95 contrôles** au format téléphone 375 × 667, par Ma classe et les écrans élèves, heure simulée (`FauxMode.setNow`).
- Faux serveurs : `tools/fake-mode.js` (règles communes, localStorage `zoo_faux_mode`) ; `zoo-test.html?classe=c1`, `labo-calcul-test.html?classe=c1`, `?maison=1&hors=1` ; `enseignants-test.html?teacher=1&modeko=1` (fonction absente).

## Non fait
- Essai sur une vraie tablette (iPad iOS 12 compris) et sur la vraie base.
- Zones de vacances officielles (`zoo_holidays` reste vide) : l’enseignant saisit ses dates.
- Écran parents, texte d’explication aux familles.

## Limites connues
- Un exercice du parcours commencé en classe et fini après l’heure n’est pas compté (Lecture : non gardé ; Calcul : refusé avec un message). À refaire en classe.
- Un exercice donné fait hors classe ne laisse aucune trace : l’enseignant ne voit pas qu’il a été fait, et il est reproposé en classe (demande : « aucune consommation »).
- Les imagiers donnés à toute la classe et ceux de la boucle ne sont pas proposés hors classe (seulement les exercices donnés à l’élève).
- Un exercice donné pendant que l’élève est déjà connecté hors classe apparaît au rechargement de sa page.
- Changement de mode vu avec au plus une minute de retard ; si `student_mode` ne répond pas, la tablette se comporte comme en Mode Maison simple (le serveur protège quand même les écritures).
- Lecture hors classe : la protection des écrans est côté tablette ; côté serveur, c’est l’absence de toute écriture qui fait foi.

## Lot 2 (15/12/2026) : exercices hors classe, « Fait hors classe », récompenses hors classe

Remplace la règle du lot 1 « les exercices donnés restent jouables hors classe » : **hors classe, seuls les exercices attribués « hors classe » sont proposés**. Les exercices donnés en classe (`settings.assign`, `lab_calc_assignments`) restent des exercices de classe et ne sont plus montrés hors classe.

### Enseignant (Ma classe › fiche d’un élève)
- Rien dans « Pilotage en direct » ni sur les lignes des élèves.
- Dans la fiche ouverte, sous « ⚠️ À régler » : petite vignette **« 🏠 Hors classe »**, repliée par défaut, avec un compteur discret « 3 sur 8 faits » seulement s’il y a des exercices (`ZooHorsClasse.studentBox` de hors-classe.js v2, posée par `studentView` de pedagogie.js v96).
- Au toucher : « Exercices hors classe » = liste (« ⏳ Pas encore fait » / « 🏠 Fait hors classe le … · N fois », « Retirer »), « ➕ Attribuer un exercice hors classe » (Français : J’entends, J’écoute, J’écris, Je lis, Je comprends, Je décompose sur un son, ou Tuiles des sons ; Maths : activité + étape, `CalcTeacher.outKit`, calcul/enseignant.js v75, élèves de CP en calcul) et la case **« Récompenses hors classe »**.
- **Dix exercices hors classe en cours au plus par élève, français et maths réunis.** À dix, « Attribuer » explique la limite sans rien ajouter ; un dépassement déjà présent (11 ou plus) reste listé, rien n’est effacé.
- **Case cochée par défaut** : pas de ligne en base = cochée ; seule une valeur enregistrée « décochée » coupe les récompenses. Le mode hors classe lui-même reste désactivé par défaut pour la classe.
- Jamais « acquis », ni validation : « Fait hors classe » veut seulement dire que l’exercice a été terminé, quel que soit le score.

### Élève (Lecture et Calcul)
- Accueil hors classe : l’exercice hors classe à faire, « ✅ Déjà faits » (« 🔁 Refaire »), « 🌟 Mes autocollants », bouton de jeu seulement s’il reste une partie.
- Exercice terminé (même avec des erreurs) : « 🏠 Exercice fait ! Ton maître ou ta maîtresse le verra. » ; le serveur note « fait hors classe ».
- Case cochée : le **premier** achèvement de chaque exercice donne **un autocollant et une partie de jeu** ; « 🎮 Jouer maintenant » ou « Garder ma partie ». La partie ouvre les huit jeux du Zoo en mode isolé (ni pièce, ni record, ni score envoyé, ni partie de classe dépensée) ; le serveur la consomme une seule fois. Dans le Calcul, les jeux s’ouvrent dans le cadre `zoo-connecte.html?vue=horsjeu&integre=1`.
- Case décochée : ni autocollant ni partie, et plus d’accès au jeu hors classe ; les autocollants et parties déjà gagnés ne sont pas effacés (ils redeviennent utilisables si la case est recochée). Pas de gain rétroactif : un exercice fait pendant que la case était décochée ne donnera jamais de gain.
- En classe : rien de tout cela n’existe (ni autocollants, ni partie, ni exercices hors classe) ; aucune pièce, roue, classement ou progression ne passe du hors classe à la classe.
- Code : `OUTX`, `outLoad`, `outList`, `outNow`, `outMark`, `outGainBox`, `outPanel`, `outGames`, `outLeaveGame` de zoo-connecte.html ; `S.outx`, `outHome`, `outDone` de labo-calcul.html.

### Serveur : migration `20261227_hors_classe_exercices.sql` (appliquée le 15/12/2026)
- Tables (RLS, aucun accès direct) : `zoo_out_students` (case par élève), `zoo_out_assign` (exercices, `done_at`, `last_done_at`, `done_count`, `removed_at`), `zoo_out_gains` (un gain au plus par exercice : clé = l’exercice ; `played_at` = partie jouée).
- Enseignant de la classe ou admin : `teacher_out_get`, `teacher_out_assign`, `teacher_out_remove`, `teacher_out_rewards`. Élève (jeton) : `student_out_state`, `student_out_done` (refusé en classe : `EN_CLASSE`), `student_out_play`.
- `lab__outside_guard` (calcul) remplacé : hors classe, une série n’est acceptée que pour un exercice attribué hors classe.
- **Ordre d’application, avec l’accord de Gabriel, avant toute fusion** : `20261225`, `20261226`, puis `20261227` ; pages du lot 2 sans la migration : la vignette n’apparaît pas, rien n’est cassé.
- **Retour arrière** : supprimer les fonctions `teacher_out_*`, `student_out_*`, `zoo__out_*` et les trois tables `zoo_out_*`, puis recréer `lab__outside_guard` tel que dans `20261226`.

### Tests du lot 2 (profils fictifs, base locale jetable, rien de réel)
- `node tools/test_hors_classe_exercices.js` : 85 contrôles sur téléphone 375 × 667 (vue principale inchangée, vignette repliée, ouverture, compteur, cas 0 / 10 / 11, case par défaut et gardée après rechargement, Amine avec récompenses, Lucas sans, fin avec erreurs, répétition, six envois simultanés, actualisation, partie jouée une fois ou gardée, jeux refusés sans partie / case décochée / en classe, lea en Calcul avec le cadre des jeux, statut dans la fiche). Captures : `SHOTS=/dossier`.
- `node tools/test_mode_hors_classe.js` : 95 contrôles du lot 1, adaptés (les exercices sont maintenant attribués hors classe).
- `sh tools/sql/run_mode_maison_tests.sh` : `test_hors_classe_exercices.sql` (droits, case par défaut, gain unique, partie unique, concurrence, limite de dix, dépassement à 11, retour en classe). `test_mode_hors_classe.sql` vérifie l’état intermédiaire (migrations 25 et 26 seules).
- Faux serveurs : `FauxMode.out` de tools/fake-mode.js, élève joué par `&hcid=<id>` avec `?classe=c1`, `?horsko=1` = base sans la migration.

### Limites du lot 2
- « Fait » est déclaré par la tablette (en Lecture, le serveur ne peut pas vérifier que l’exercice a vraiment été joué). Le Calcul, lui, n’accepte que les séries de l’exercice attribué.
- Un exercice commencé hors classe et fini pendant la classe n’est pas noté (refus `EN_CLASSE`).
- (Levé par le lot 3 ci-dessous) Lecture hors classe : pas d’imagier, J’infère, J’entends le début / la fin dans l’attribution. Maths hors classe : élèves de CP en calcul seulement (ni GS ni CE1).
- Les autocollants sont des émojis (20 dessins, `OUT_STICKERS`), sans album illustré.
- Non vérifié sur une vraie tablette ni un ancien iPad.

## Synchronisation avec `main` (15/12/2026)
`main` (jusqu’à #546, tentatives avant réussite) a été fusionné dans la branche du brouillon, sans réécrire l’historique. Un seul conflit : la ligne des accès de test de `tools/build_test_pages.py` (les accès des deux lots sont gardés : `listenClean` et `getOut`, `getOutx`, `outGames`). Les deux lots avaient donné la version 74 à `calcul/enseignant.js` : nouvelles versions après fusion = pedagogie.js v96, calcul/enseignant.js v75, labo-switch.js v61 (espace enseignant) et v29 (Zoo élève) ; hors-classe.js reste v2. #546 n’apporte aucune migration : l’ordre reste `20261225`, `20261226`, `20261227`.

## Lot 3 (15/12/2026) : catalogue hors classe complet (sans migration)
Demande de Gabriel : toute activité réellement proposée par le Zoo doit pouvoir être donnée hors classe, avec sa cible précise.

### Principe : aucun catalogue à part
Le formulaire de `hors-classe.js` (v3) ne connaît plus aucune activité : il affiche ce que lui donnent deux « kits » construits à partir des listes officielles du code.
- **Français** : `outKit(r)` de pedagogie.js (v101) lit `RT`, le registre de « 🎯 Insérer un exercice » (`rtOk` = même règle d’affichage), et y ajoute les lettres de GS (`ZooGSData.COMPS.lecture`). Une activité ajoutée à `RT` apparaît donc aussi hors classe.
- **Maths** : `outKit(sid)` de calcul/enseignant.js (v77) lit `CalcEngine.PATH_ACTS`, `PATH_EXTRA`, `missionLevels`, `xLevels`, `CE1.nombres` et `ZooGSData.calcPath`.
- Format commun d’un kit : `{ acts: [{ id, title, opt, targets(opt) → { label, list:[{value,label,spec}], none } }], label(spec) }`.

### Familles couvertes (vérifiées par le test)
| Matière | Activité | Cible précise | `spec` enregistré |
|---|---|---|---|
| Français | J’entends, J’écoute, J’écris, Je comprends, Je décompose | le son | `{type, sons:[son]}` |
| Français | Je lis | syllabes / mots / texte, puis le son | `{type:"read", kind, sons}` |
| Français | J’apprends des mots | l’imagier | `{type:"vocabulaire", corpus}` |
| Français | J’infère | le thème | `{type:"infer", theme}` |
| Français | J’entends le début / la fin | le niveau | `{type:"debut"|"fin", lvl}` |
| Français | Je trace la lettre (Ductus) | la lettre | `{type:"ductus", letters:[lettre]}` |
| Français | Tuiles des sons | la paire d’écritures | `{type:"tiles", pair}` |
| Français | Je joue avec les lettres (GS) | l’activité des lettres puis le palier | `{type:"gs", comp, step}` |
| Maths | Écouter, Addition, Soustraction | l’étape | `{activity, level}` |
| Maths | Écouter jusqu’à 1 000 (CE1) | l’étape | `{activity:"nombres", level:"c…"}` |
| Maths | Je résous (problèmes), Je compare, Je place | le niveau | `{activity, level}` |
| Maths | J’apprends les échecs | le défi (voir limite) | `{activity:"echecs", level}` |
| Maths | Je joue avec les nombres (GS) | le palier | `{activity:"gs", level}` |
Maths : tout élève connu du Zoo de Calcul (GS, CP, CE1), plus seulement les CP.

### Élève
- Lecture (zoo-connecte.html) : `assignClean` / `remedKeys` / `remedGo` acceptent `gs` (hors classe seulement : `assignList` l’écarte des exercices de classe) ; `ZooGS.out(sid, comp, palier)` de gs-lecture.js (v14) joue une série libre du palier : fin = `outMark`, ni étoile, ni roue, ni progression GS. Imagier, lecture et Tuiles ont leur écran de fin « 🏠 Exercice fait ! ». `outLoad` garde tous les exercices (avant : 3 au plus étaient montrés).
- Calcul (labo-calcul.html) : `outKnown` / `outTitle` / `outStart` ouvrent la bonne série (étape, CE1, Je résous…, échecs, palier GS par `GSC` et calcul/gs-calcul.js v6, `stepLabel`).
- Dans tous les cas : c’est la vraie fin de l’activité qui appelle le serveur ; « fait » une seule fois, autocollant et partie décidés par le serveur si la case est cochée ; aucune pièce, roue, étoile, médaille ni progression de classe.

### Serveur : rien à changer
`teacher_out_assign` (20261227) valide déjà la forme sans liste d’activités (Lecture : `type` en lettres ; Calcul : `activity` + `level`), la limite de 10 et les droits ; `lab__outside_guard` compare `activity` et `level`. Les devoirs déjà enregistrés gardent leur forme et restent lus.

### Tests du lot 3 (profils fictifs, faux serveurs, rien de réel)
- `node tools/test_hors_classe_catalogue.js` : 64 contrôles. A = catalogue affiché comparé aux listes du code, 8 attributions de français et 6 de maths, six écritures mal formées refusées, téléphone 375 × 667 ; B = Amine joue jusqu’à la vraie fin imagier, J’infère, début, fin, Ductus, lettres GS, Je décompose, Je lis ; C = lea joue Je résous, Je compare, Je place, CE1, GS, échecs ; D = statuts côté enseignant ; E = ancien iPad simulé (sans `PointerEvent`) et lecture ES2018 des scripts.
- Les suites des lots 1 et 2 passent toujours (95 et 85). `tools/fake-mode.js` imite la validation du serveur.

### Limites du lot 3
- **Échecs** : le serveur (`lab_student_submit_round`, 20261224) refuse une série d’échecs si le défi n’est pas dans le parcours de maths de l’élève. Le catalogue ne propose donc que les défis de son parcours ; sinon il l’explique. Donner les échecs hors classe à un élève qui ne les a pas dans son parcours demanderait une migration (non écrite, à décider avec Gabriel).
- GS : « Le défi des lettres » (diagnostic) et les comptines ne sont pas attribuables (ce ne sont pas des séries rejouables).
- Imagier hors classe : les blocs faits ne sont gardés que pendant la séance ; l’exercice est « fait » quand tous les blocs sont passés.
- Un admin qui ouvre la classe d’un collègue voit les cibles calculées avec ses propres réglages (ordre des sons, parcours).
- Non vérifié sur une vraie tablette ni un vrai iPad ancien.

## Recette avant les vacances de Noël (17/12/2026, faux serveurs, profils fictifs, rien de réel)
`python3 tools/build_test_pages.py && node tools/recette_hors_classe_vacances.js` (46 contrôles ; captures : `SHOTS=/dossier`). Complète les trois suites ci-dessus (toujours vertes : 95, 85, 63) et les contrôles SQL locaux (`sh tools/sql/run_mode_maison_tests.sh` : 81 + 62 hors classe, arrêt connu sur `test_echecs.sql`).
- Enseignant : Ma classe › « ⋯ » › Connexion des élèves = code de classe + Copier, « Imprimer les QR codes » (Français / Maths) ; « Temps de classe » › « 🏠 Régler le mode hors classe » : activation, vacances « Noël » du 19/12/2026 au 03/01/2027 saisies dans les champs de date ; devoirs à trois profils (Amine J’entends, Lucas J’écoute récompenses décochées, lea addition), Inaya sans devoir.
- Élève, navigateur neuf de téléphone : lien du QR `eleve.html?code=…&nom=…` (champs remplis, curseur sur le code secret), mauvais code refusé, bon code → `zoo-connecte.html#zt=…` ; rafraîchir, rouvrir `eleve.html` (session gardée = retour direct), rouvrir le lien du QR (formulaire) ; seul le devoir de l’élève, Ma mission / jeux / boutique / pièces en pause ; profil sans devoir = « Pas d’exercice pour le moment » ; interruption (rechargement en plein exercice) = rien d’écrit ; fin avec erreurs = « Fait hors classe », un seul autocollant + une partie ; refait 10 s plus tard = « 2 fois », pas de second gain ; Lucas sans gain ; lea en maths par le lien du Zoo de Calcul ; aucun devoir ni gain d’un profil ne touche les autres.
- Bornes (heure de Paris) : ven. 18/12 16 h 29 classe, 16 h 30 hors classe ; vacances jusqu’au 03/01 23 h 59 ; lun. 04/01 8 h 29 hors classe, 8 h 30 classe (Ma mission revient, partie gagnée non utilisable en classe) ; mercredi hors classe ; mode désactivé = plus rien.
- Limites : la connexion fictive ne sait pas quel élève s’est connecté (le Zoo de test joue l’élève choisi après la redirection) ; le PDF des QR codes n’a pas été produit (bibliothèque jsPDF sur un CDN, coupé) ; aucune vraie tablette ni ancien iPad.
- Constat outillage : les pages de test du Zoo chargent `labo-switch.js`, qui appelle le vrai serveur (`lab_my_access`, lecture seule, jeton fictif). La recette coupe ces appels ; les trois suites existantes ne les coupent pas toutes (sur un ordinateur sans filtre réseau, ils partiraient).

### Complément : fiche de connexion → Français → bascule Maths (17/12/2026)
`python3 tools/build_test_pages.py && JSPDF=…/jspdf.umd.min.js JSQR=…/jsQR.js node tools/recette_fiche_connexion_maths.js` (32 contrôles ; jsPDF 2.5.1 et jsQR 1.4.0 récupérés par `npm pack`, voir l’en-tête du script).
- **Vérifié de bout en bout (vraies pages du site, non modifiées)** : la vraie fiche PDF « Français » est fabriquée par l’espace enseignant de test (Ma classe › ⋯ › Imprimer les QR codes › Français) ; son texte (site, code de classe, pseudo, code secret 1234) et son QR (décodé de l’image du PDF) sont lus ; sur un téléphone simulé neuf, `index.html`, `eleve.html`, `zoo-connecte.html` et `labo-calcul.html` sont servis sous l’adresse `https://zoodelecture.fr` : saisie à la main (Se connecter › Connexion élève) et QR ; mauvais code refusé ; côté Français « Pas d’exercice pour le moment » ; la vraie bascule « ➕ Maths » touchée mène à `labo-calcul.html` avec le même jeton ; « 🏠 Mes exercices » montre l’addition attribuée ; chaque appel serveur porte le jeton créé à la connexion (un jeton inconnu serait refusé).
- **Simulé** : la base (faux serveurs du dépôt derrière un contrôle de jeton), l’impression et l’appareil photo (QR lu dans l’image du PDF), le téléphone (Chromium au format iPhone), l’onglet PDF (Chromium sans écran ne l’affiche pas : le fichier est relu à sa création). L’exercice et les vacances sont réglés dans l’espace enseignant de test. Aucune vraie tablette, aucun iPad ancien.
- Constats : côté Français, un élève qui n’a qu’un exercice de Maths lit « Pas d’exercice pour le moment. Ta mission t’attend en classe. », sans indication vers Maths (à dire aux familles) ; l’accueil Maths hors classe n’affiche pas le prénom sur téléphone ; la fiche imprime le code secret par défaut (1234) : un élève dont le code a été changé doit recevoir son code à part.
