# Mode hors classe — avancement (passation)

Demande : PR de commande #547 (`docs/studioy/demande-mode-hors-classe-20261215.md`). Branche `claude/studioy-mode-hors-classe`, PR en brouillon. **Rien n’est fusionné, publié ni appliqué à la base.**

## Ce que c’est
Par classe, l’enseignant indique quand ses élèves sont en classe. En dehors de ces moments, le Zoo (Lecture et Calcul, GS / CP / CE1) ne montre que les exercices déjà donnés à l’élève ; Ma mission, la progression, les cartes, la salle de jeux et la boutique sont en pause ; rien n’est gagné ni validé. Au retour en classe, tout réapparaît tel quel.

Le hors classe réutilise le **Mode Maison** (`docs/mode-maison/avancement.md`) : c’est le mode `home` avec un drapeau de classe `outside`. Une classe réglée en Mode Maison simple (`outside` faux) garde son comportement. Le gel des récompenses (`frozen`) et le réglage « Activer la roue et les récompenses » ne sont jamais modifiés.

## Réglage enseignant (Ma classe › « ⋯ Classe » › « Temps de classe »)
`hors-classe.js` (`window.ZooHorsClasse`, chargé par enseignants.html) :
- pastille : Désactivé / 🏫 Mode classe en ce moment / 🏠 Hors classe en ce moment ;
- fenêtre « 🏠 Régler le mode hors classe » : mode actuel, pourquoi (source : horaires, vacances, exception), prochain changement ; case d’activation (désactivé par défaut pour toutes les classes) ; « Aujourd’hui seulement » (mode classe ou hors classe jusqu’à minuit, heure de Paris) ; heures de classe par jour (plusieurs créneaux) ; vacances datées (reprise automatique le lendemain de la fin).
- Priorité : exception du jour › vacances › horaires. Heure du serveur, fuseau Europe/Paris ; l’horloge de la tablette ne compte pas. Aucune géolocalisation.

## Serveur (deux migrations, **non appliquées**)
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
