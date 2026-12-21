# Outils de test (pour le développement, pas pour les élèves)

Rien ici ne touche à la vraie base Supabase : tout tourne dans le navigateur avec de faux serveurs.

| Fichier | Rôle |
|---|---|
| `fake-supabase.js` | Faux serveur du **Zoo élève** : progression, réglages enseignant, scores et records (même règle de pièces que le serveur : 1 objectif, 3 record perso battu, 10 record pris à un camarade, la plus haute seulement), cadeaux, bons. Options d’URL : `?lirecartes=1`, `?sanscode=1`, `?illimite=1`, `?prix4=1`, `?remed=tiles|phono|listen|write|compr` (exercice donné par l’enseignant). Expose `window.__srv`. |
| `fake-auth.js` | Faux serveur de l'**espace enseignant** et de la **connexion élève** : classes, élèves, progression, feedback, quotas, ghost/suppression, PIN. Admin par défaut (`?teacher=1` pour un compte enseignant). Expose `window.__auth`. Connexion élève acceptée avec le PIN `4321`. Invitation : `?invite=<hex>&out=1` (`dead` = lien déjà utilisé, `beef` = expiré, adresse contenant `pris@` = déjà prise) ; `admin_move_student` (changer de classe). |
| `build_test_pages.py` | Fabrique `tools/test-site/` (ignoré par git) : pages de test branchées sur les faux serveurs, plus des copies réelles du site pour tester la démo (`?demo=1&new=1`). |
| `fake-labo-fetch.js` | Branche les appels `fetch` `/rest/v1/rpc/lab_*` de `enseignants-test.html` sur `fake-labo.js` (`?role=admin|teacher|refuse`). |
| `fake-labo.js` | Faux serveur du **laboratoire de calcul** (autorisation, interrupteur, séries idempotentes, pièces de test). Options d'URL en en-tête du fichier. Expose `window.__lab`. |
| `sql/run_labo_tests.sh` | Essaie `supabase/migrations/20261112_labo_calcul.sql` sur un PostgreSQL **local jetable** (schéma factice `sql/stub_schema.sql`, contrôles `sql/test_labo.sql`). |
| `sql/run_gs_calcul_tests.sh` | Essaie `supabase/migrations/20261209_gs_calcul.sql` (parcours GS du calcul) sur un PostgreSQL **local jetable** (schéma réduit et bouchons dans `sql/test_gs_calcul.sql`) : règle des séries d’affilée, aide, roues, réglages, CP inchangé. |
| `test_mode_maison.js` | Mode Maison côté élève (39 contrôles) : fusion officiel + entraînement, pièces / roue / boutique coupées, jeux à part, rechargement quand le mode change. Faux serveur : `zoo-test.html?maison=1` (maison), `?maison=0` (classe), `window.__srv.mode`. `python3 tools/build_test_pages.py && node tools/test_mode_maison.js` (port 8768). |
| `test_mode_maison_calcul.js` | Mode Maison du Zoo de Calcul (24 contrôles) : série rangée dans l’entraînement, ni pièce ni roue ni boutique, « Jouer » gardé, changement de mode en pleine série, téléphone, GS. Faux serveur `labo-calcul-test.html?maison=1` (maison), `?maison=0` (classe), `window.__lab.mode`. |
| `test_mode_hors_classe.js` | Mode hors classe (95 contrôles, téléphone) : réglage dans Ma classe, élève Lecture et Calcul, heure simulée `FauxMode.setNow("AAAA-MM-JJTHH:MM")` de `fake-mode.js` ; faux serveurs `?classe=c1`, `?maison=1&hors=1`, `?modeko=1`. SQL : `tools/sql/test_mode_hors_classe.sql`. |
| `test_hors_classe_exercices.js` | Exercices hors classe (85 contrôles, téléphone) : vignette de la fiche élève, limite de 10, « Fait hors classe », autocollant et partie, Lecture et Calcul. Faux serveur `FauxMode.out` ; élève joué par `&hcid=<id>` avec `?classe=c1` ; `?horsko=1` = base sans la migration 20261227. Captures : `SHOTS=/dossier`. |
| `test_hors_classe_catalogue.js` | Catalogue hors classe complet (64 contrôles) : activités proposées = listes du code (français, maths, GS, CE1, échecs), chaque famille jouée jusqu’à la vraie fin, « fait » une fois, refus du serveur, ancien iPad simulé. |
| `test_classe_vide.js` | Ma classe, classe sans élève : code (copie exacte), QR code, « ⋯ » et ajout d’élèves dès la création, à 375, 768 et 1280 px ; classe aux élèves tous suspendus ; classe remplie inchangée (faux serveur `?teacher=1&vide=1`). |
| `test_catalogue.js` | Catalogue enseignant en lecture seule (A2) : arbre du registre = maquette, identités et références par espace, menu Pilotage / Catalogue, accueil, fiche, index, repli, sans classe, sans droit Calcul, zéro écriture, 375 / 768 / 1024 / 1280 px (`CAPTURES=dossier` pour les captures). |
| `test_catalogue_essayer.js` | Catalogue A3 : « Essayer » J’écoute, J’entends, J’encode par l’aperçu existant sans aucune écriture (témoins Storage, réseau, IndexedDB, balise, micro + contrôle positif), « Modifier » J’écoute · Séries à réussir (bornes, annuler, double clic, retour, perte réseau, admin, réglages non chargés, acquis), sans le pont (port 8862). |
| `test_catalogue_cp.js` | Catalogue › Apprendre à lire › À partir du CP : progression réelle de l’enseignant (son retiré absent), ↑ ↓ avec places protégées, ✕ / ↩ Remettre sans rien supprimer, roue crantée (réglages communs à tous les sons), élève fictif qui suit l’ordre et garde ses réussites, téléphone 375 × 667 (6 essais, port 8879 ; `CAPTURES=dossier`). |
| `test_gs_recette.js` | Recette du chantier GS : critères T01–T18 du cahier des charges joués dans Chromium sur les faux serveurs (lance son propre serveur sur le port 8767). `python3 tools/build_test_pages.py && node tools/test_gs_recette.js`. |
| `test_parcours_personnalisables.js` | Recette du cahier « Parcours personnalisables » (reprise du brouillon #567) : `VERT` (non-régression), `ATTENDU=1` (comportements du cahier), `PREEXISTANT=1`. Port 8799. Détail : `docs/parcours-personnalisables/recette.md`. |
| `test_moteur_progressions.js` | Moteur commun des progressions indépendantes (18 cas, port 8821) : quota par passage classe / élève, données anciennes, changement de parcours, « À poursuivre », tables en parallèle pour un élève de CP jouées par les vrais boutons, simulateur = « Ma mission », téléphone 375 × 667. Détail : `docs/parcours-personnalisables/moteur-progressions.md`. |
| `test_gs_catalogue_placement.js` | Parcours GS à la carte, lot 3 (20 contrôles, port 8823) : catalogue du « + » et exceptions, nombre d’exercices par tour, placement manuel avant / arrière (parcours et activités), Simuler, « Ma mission » de l’élève, téléphone 375 × 667. Détail : `docs/parcours-gs/catalogue-quantite-placement.md`. |
| `test_gs_familles.js` | Parcours GS à la carte, familles raccordées (20 contrôles, port 8827) : règles pures, vrai « + » enseignant (14 activités, inventaire par famille, quantité, placement, Simuler, téléphone), vrais écrans élève de chaque famille (série ratée / réussie, un seul « Continuer », retour à l’accueil GS, recharge, aller-retour des maths), tablette et ancien iPad simulés. `CAPTURES=dossier` pour les images. |
| `test_etapes_moteur.js` | Réglage des étapes : moteur générique `etapes.js` et adaptateur des lettres GS (19 essais, sans navigateur). |
| `test_etapes_gs.js` | Réglage des étapes GS de l’enseignant (Catalogue, ordinateur et 375 × 667) à l’élève sur plusieurs jours (25 essais, port 8873 ; `CAPTURES=dossier` garde les captures). |
| `test_etapes_catalogue.js` | Étapes GS réglées depuis le Catalogue : groupes (ordre, retrait, remise, lettres), une liste d’activités par groupe (↑ ↓, interrupteur, roue crantée, compteurs, « Revoir plus tard »), banque de français : les 17 activités ajoutées, lancées et revenues en révision côté élève (21 essais, environ 3 min, port 8876, ordinateur et 375 × 667 ; `CAPTURES=dossier`, `SUIVI=1`). |
| `test_etapes_essayer.js` | Étapes GS : série réglable (« Je compte les syllabes » 4 mots / 3 justes jouée par un élève fictif, défauts inchangés, indépendance entre groupes, révision), lignes allégées, compteurs, « ▶ Essayer » de 14 activités sans aucune écriture, téléphone 375 × 667 (11 essais, port 8877). |
| `test_gs_cahier.js` | Activités GS du cahier (17 contrôles, port 8853) : banque de mots et contrôle audio, J’entends un son dans un mot (23 étapes), seuil de « Je trouve le son », évaluation « Les trois écritures », parcours GS par défaut ; vrais écrans enseignant (fiche GS, « + », « Mots à écouter », 375 px) et élève (vrais boutons, ancien iPad simulé). Deux contrôles jouent l’état livré (99 mots validés dans `OK_STATIC`, vrai son `audio/gs-mots.*`, clip réellement lancé) ; les autres rejouent « personne n’a écouté » avec `window.__gsSansEcoute = true` (liste vidée dans la page d’essai seulement) et un réglage fictif `window.__gsMotsFixture`. `window.__gsDefaut = true` ou `?gsdefaut=1` = parcours GS par défaut (les autres essais GS tournent sans). `CAPTURES=dossier` pour les images. |
| `test_cahier_maths_moteur.js` | Règles pures des activités du cahier de maths (37 574 contrôles, sans navigateur) : étapes, bornes et passages de dizaine du voisin, décompositions (six choix distincts, deux justes, aucune équivalente), rangement serveur. |
| `test_cahier_maths.js` | Activités du cahier de maths au vrai point d’entrée (59 contrôles, port 8855, `CAPTURES=dossier`) : mission, séries jouées, serveur, aperçu, GS / CE1, hors classe, téléphone, sans `PointerEvent`, Pilotage du parcours MATH. Passation : `docs/cahier-maths/avancement.md`. |
| `test_exercice_donne_maths.js` | « Insérer un exercice de maths » avec les étapes du cahier (31 contrôles, port 8856, `CAPTURES=dossier`) : fiche enseignant (Activité, Exercice), envoi vérifié, serveur d’avant la migration (`?sansmigration=1`), élève qui joue la série choisie puis reprend son parcours. Règles du serveur : `tools/sql/test_exercice_donne_cahier.sql` (migration `20261229`) dans `sh tools/sql/run_mode_maison_tests.sh`. |
| `build_gs_mots_audio.py` | Fabrique `audio/gs-mots.mp3` + `.json` (mots de `gs-cahier.js`, voix de synthèse, empreinte par mot). Un mot fabriqué ou refait est « à écouter » tant qu’un adulte ne l’a pas écouté (empreinte dans `OK_STATIC` ou validation de l’enseignant). `--liste` affiche les mots. |
| `test_positionnement.js` | Positionnement autonome en décodage CP (24 vérifications, port 8797) : banque sans indices, règles (frontière confirmée, contradictions, données insuffisantes), attribution par le « + » à deux endroits, élève seul dans Ma mission (reprise, une seule passation), Pilotage en direct, rapport et décisions, téléphone et ancien iPad simulés. Banque refaite par `node tools/positionnement_banque.js --ecrire`. |
| `test_diagnostic_lecture.js` | Diagnostic de lecture, décodage (16 cas, port 8822) : banque pilote reprise telle quelle, règles (progression réelle, recherche adaptative, doute, données insuffisantes, pas de recul sur un doute), passation par les vrais boutons de la fiche, rien de changé avant confirmation, puis ce que « Ma mission » de l’élève propose après confirmation, refus, autre étape, recul, retrait ; téléphone. |
| `diagnostic_banque.py` | `python3 -I tools/diagnostic_banque.py --ecrire` refait `diagnostic-banque.js` depuis `docs/diagnostic-lecture/banque-pilote.json` (jamais à la main). |
| `test_calcul_engine.js` | Tests Node du moteur de questions (`node tools/test_calcul_engine.js`). |
| `test_multiplication_moteur.js` | Moteur des tables de multiplication (Node, sans navigateur) : ordre, 67 étapes, séries des 4 paliers et de la révision, rappels, carrés et deux sens, règle de maîtrise du puzzle, idempotence, fusion, scènes, journal des 100 séries comptées et compteur des séries (série très ancienne jamais comptée deux fois), bloc des tables ignoré pour un élève de CP ou de GS. |
| `test_multiplication.js` | Recette de la multiplication CE1 et du puzzle de Pythagore (33 contrôles, deux élèves fictifs, port 8853) : enseignant (tables, scènes, table donnée, admin), les 4 paliers par « Ma mission », persistance, file de la tablette (réseau coupé, réponse perdue, série trop ancienne, mode Maison pendant l’envoi), idempotence, Maison, Hors classe, Simuler, parcours de classe (rechargement, élèves de CP et de GS, libellés, module des échecs), récompenses gelées, téléphone, ancien iPad simulé, page Lecture, tables choisies, élève de CP avec une table donnée. Voir `docs/multiplication/avancement.md`. |
| `pythagore_scenes.py` | Vérifie (sans rien changer) que les 15 scènes du puzzle (`img/pythagore/scene-NN.svg`) sont celles que produisent `pythagore/scenes/` ; `--ecrire` les refait. Contrôle : `python3 -I tools/pythagore/controle.py img/pythagore/scene-*.svg`. |
| `extract_zoo_skin.py` | Fabrique `calcul/zoo-skin.css` (habillage du Zoo de Lecture réutilisé par le labo de calcul) à partir de `zoo-connecte.html`. |
| `check_syntax.py` | Vérifie la syntaxe JavaScript des pages et scripts (Node si installé, sinon le moteur JavaScript de macOS). |
| `check-syntax-macos.js` | Petit script utilisé par `check_syntax.py` sur macOS (`osascript -l JavaScript`). |

## Utilisation (depuis la racine du dépôt)

```
python3 tools/check_syntax.py
python3 tools/build_test_pages.py
python3 -m http.server 8765 --bind 127.0.0.1 --directory tools/test-site
```

Puis ouvrir dans le navigateur :
- `http://localhost:8765/zoo-test.html?lirecartes=1` : Zoo élève (avec `window.__t` pour accéder aux fonctions internes)
- `http://localhost:8765/enseignants-test.html` : espace enseignant
- `http://localhost:8765/zoo-connecte.html?demo=1&new=1` : la démo sans compte, avec sa visite guidée

## Habitudes de test

- Après toute modification de la salle de jeux : relancer les 8 jeux.
- Vérifier aussi l'affichage téléphone (375 × 667).
- Pour les aperçus, ouvrir `enseignants-test.html`, choisir une activité dans Pédagogie et utiliser « Visualiser ». Vérifier que l’exercice s’ouvre sans formulaire de connexion, que la modification d’un réglage est visible et que l’essai n’enregistre aucun résultat.
- Pour « Qui es-tu ? », ouvrir `eleve-test.html` et utiliser des profils fictifs. Vérifier quatre colonnes à 768 px et deux à 375 px.
- Quand on modifie `demo.js` ou `demo-tour.js`, augmenter leur numéro de version (`demo.js?v=…` dans les deux pages, `demo-tour.js?v=…` dans `demo.js`) pour contourner le cache des navigateurs.
- Migrations Supabase : d'abord un essai sur une base locale jetable, puis application seulement avec l'accord explicite de la personne responsable du projet, et ajout du fichier dans `supabase/migrations/`.

## Sons enregistrés des syllabes (`audio/syllabes.mp3` + `.json`)
- `python3 -m venv /tmp/zoo-venv && /tmp/zoo-venv/bin/pip install edge-tts` (une fois), puis depuis la racine : `/tmp/zoo-venv/bin/python -I tools/build_audio_sprite.py`.
- Il faut `node`, `ffmpeg` et l'accès à `speech.platform.bing.com`. Le script lit la liste dans `exo-data.js` (`tools/audio_liste.js`) et dans `SONS_CP`, contrôle chaque son (durée + nombre de syllabes entendues), refait les sons suspects avec `HOMOPHONES`, puis écrit le fichier unique et sa carte.
- Écouter le résultat : `test-syllabes.html` (« 🎙 Voix du Zoo »). Corriger un son : `DENISE_FIX` dans le script, relancer, augmenter `?v=` de `audio-lecture.js` dans zoo-connecte.html et test-syllabes (via `tools/make_test_syllabes.py`).

## Aide automatique à l'écoute (`aide-ecoute.js`, prototype)
- Écran : `zoo-test.html?aide=1` (réglage admin allumé + une lecture du texte « l » en attente, id `rvA` ; ranger un son dans IndexedDB `fluence-cp-audio` / `rec` avant d'ouvrir « Écouter et noter »), `?aide=0` = même lecture, réglage éteint (pas de bouton).
- Mesure : `python3 -I tools/aide_ecoute_audio.py DOSSIER` (voix de synthèse edge-tts : adulte fluide, voix d'enfant mot à mot, arrêts, mots faux, répétitions, bruit de classe ; vérité dans `DOSSIER/cas.json`), puis `node tools/aide_ecoute_mesure.js DOSSIER` (Chromium + vrai modèle, page `tools/aide-ecoute-banc.html`) → tableau : dernier mot lu exact / à 1 ou 2 mots près, erreurs trouvées, fausses alertes. Le dossier de sons reste hors du dépôt.
- Ce sont des voix de synthèse : sur de vraies lectures d'enfants, les résultats seront moins bons. Seul un essai en classe dira si l'aide fait gagner du temps.
- `enseignants-test.html?…&lent=300` : chaque demande au faux serveur attend 300 ms (réseau d’école) ; `window.__calls` liste les demandes (heure, nom). Sert à mesurer la vitesse (voir docs/ma-classe/avancement.md).

- `test_parcours_universel.js` : parcours visuel universel (Lecture GS, Maths CP / GS / CE1) : compare le simulateur de la fiche à la vraie page de l’élève du Zoo de Calcul (`window.__labFixture` du faux serveur du calcul). Voir `docs/parcours-visuel/avancement.md`.
- `test_parcours_cp_visuel.js` : parcours CP visuel et simulateur pas à pas de la fiche élève (compare le simulateur au vrai « Ma mission » ; `window.__teacherSettingsFixture` du faux serveur élève). Voir `docs/parcours-cp-visuel/avancement.md`.

## Icônes d’installation (`img/icon-*.png`, `img/apple-touch-icon.png`)
Hibou violet et or sans le texte « Zoo de Lecture » (17/12/2026). Pour les refaire : `python3 -I tools/icones/fabriquer_icones.py tools/icones/source-hibou-avec-texte-512.png img` (la source est l’ancienne icône avec texte ; le script recompose le fond, puis recentre le hibou ; maskable dans la zone sûre de 80 %).
