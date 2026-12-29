# Ma classe (espace enseignant) — avancement et passation

**État au 03/12/2026 (Claude).** `main` au commit `62e5cdc` (#424). Tout ce qui suit est en ligne et vérifié sur zoodelecture.fr. À lire avec `CLAUDE.md` (§0 et §6). Code : `pedagogie.js` (v56, Lecture), `calcul/enseignant.js` (v41, Calcul), `enseignants.html` (pont `ZooPedaCtx`).

## Tentatives avant réussite dans la fiche (14/12/2026, demande Studioy #544, à valider avant publication)
Dans la fiche d’un élève, sous chaque activité réussie de l’étape touchée (Français) et sous « Réussie ✓ » (Maths) : « Réussi du 1er coup », « Réussi au 4e essai », « Validé en 5 séries (2 réussites demandées) » ou « Historique incomplet ». Pas de nouvel onglet. Aucun critère de réussite, aucune barre, aucune remédiation (#543) n’est modifié. Aucune migration.

**Règle.** Essais = séries TERMINÉES jusqu’à la première réussite, celle-ci comprise. Ne comptent ni les réponses dans une série, ni une série ouverte puis quittée (elle n’est enregistrée nulle part), ni les séries rejouées après la réussite. Un rang n’est affiché que s’il est prouvé par les données gardées.

**Audit des données (avant ce chantier).**
| Activité | Ce qui était gardé | Rang prouvable ? |
|---|---|---|
| J’entends, J’écoute, J’écris, Je comprends | `passes[son]` (séries réussies avant validation), `done[son]`, un seul `tries` pour toute l’activité (séries terminées, rejouées comprises) | Non, sauf si `tries` = somme des `passes` (aucune série ratée ni rejouée) |
| Je lis | `progress.results` : toutes les lectures terminées, datées, jamais tronquées ; `readOnce`, `reviews` | Oui, par niveau (syllabes, mots, texte) |
| Je décompose, J’infère, J’entends le début / la fin, J’apprends des mots | une série terminée valide l’étape (pas d’échec de série), compteur global | Sans objet : aucun rang affiché |
| Exercice donné par l’enseignant | `remed.tries` par exercice donné (pas par étape) | Hors périmètre (déjà affiché dans « À régler ») |
| Lettres GS | `gs.series` (60 dernières séries datées), `val[étape]` = date de validation | Oui tant que le journal n’a jamais été coupé (moins de 60 séries) |
| Calcul CP / CE1 (et Je résous, Je compare, Je place, échecs) | par étape `r` (séries terminées) et `ok` (séries réussies), journal commun `hist` des 30 dernières séries | Oui dans trois cas (voir `firstWin`), sinon incomplet |
| Calcul GS | par étape `r`, `val`, journal `gsh` (60 séries) | Oui si la série qui a validé est encore dans le journal |

**Évolution minimale (Zoo élève, zoo-connecte.html)** : pour J’entends, J’écoute, J’écris et Je comprends, `triesBegin` / `triesWon` ajoutent dans l’objet existant de l’activité `att[son]` (séries terminées tant que le son n’est pas validé), `first[son]` (rang de la série qui valide), `cnt` (comptage commencé) et `unk[son]` (son déjà essayé avant le comptage, avec un passé non prouvable). Aucun journal de réponses, rien de montré à l’élève, rien de remis à zéro ; `listenClean` garde ces clés. Pas de comptage en Mode Maison ni en aperçu. Reprise du passé au premier passage : si `tries` = somme des `passes`, les rangs sont repris ; sinon les sons non validés jusqu’à 2 sons après le dernier son touché sont marqués `unk`.

**Lecture côté enseignant** (pedagogie.js v94 : `actTry`, `readTry`, `triesFor`, `tryTxt`, `calcTryTxt` ; calcul/enseignant.js v74 : `firstWin`, `gsWin`, `steps[].tr`) :
- J’écoute et J’écris demandent parfois plusieurs séries réussies : « Validé en N séries (M réussites demandées) ».
- « Je lis » : un rang par niveau, jamais un rang unique ; lecture trop courte ou écartée = essai terminé non réussi ; lecture « en un passage » = réussie quand elle est terminée ; « validé par l’enseignant » = niveau donné sans lecture ; niveau retiré par l’enseignant (`void`) = incomplet.
- « Compté fait sans série » = équivalence de la mission (son médaillé, son écouté).
- Calcul : 1er coup si toutes les séries de l’étape sont réussies ; rang exact si toutes ses réussites sont encore dans les 30 dernières séries (les séries sorties du journal sont alors des échecs) ; 1er coup si les séries sorties sont toutes des réussites ; sinon « Historique incomplet ».
- GS : pas d’étapes dans les cartes de la fiche ; le rang est dans « Fiche PDF · détail » › Tous les résultats › « Voir le détail » (« validée en N séries »).

**Limites.** Les sons déjà validés avant ce compteur restent « Historique incomplet » (sauf passé sans aucune série ratée ni rejouée). Une tablette qui garde l’ancienne page du Zoo ne compte pas. « Je lis » utilise l’objectif actuel (les anciens objectifs ne sont pas gardés) ; une ancienne évaluation en direct « non enregistrée » n’a laissé aucune trace. Le rang n’est ni dans le PDF ni dans la grille des sons. Calcul : les séries du Mode Maison ne sont pas vues ; un élève très actif sur d’autres étapes fait sortir les séries du journal (30) → incomplet.

**Évolution serveur possible, non faite (à proposer séparément, accord de Gabriel requis)** : dans `lab_student_submit_round`, écrire `first` = `r + 1` dans l’étape à la première série réussie (une ligne, sans effet sur l’existant) ; les étapes déjà réussies resteraient calculées comme aujourd’hui. Compatibilité : clé JSON de plus, ignorée par les pages actuelles.

**Essais** : `node tools/test_tentatives_fiche.js` (profils fictifs : 1, 4 et 30 tentatives, séries rejouées après réussite, série quittée, historique incomplet, actualisation, Français / Maths séparés, GS, 375 px, compteur du Zoo).

## Proposition de remédiation dans la fiche (14/12/2026, à valider avant publication)
Demande Studioy #542. Dans la fiche d’un élève, bloc « ⚠️ À régler » (l’ancien « Pour lui maintenant ») : ligne verte « 💡 Proposition de remédiation · Français / Maths » avec la raison chiffrée, le titre de l’exercice et « Attribuer cet exercice ». Rien n’est affiché sans proposition valide ; seulement pour ses propres élèves ; aucune migration, aucune donnée nouvelle.
- **Français** (`remedLecture` de pedagogie.js v93, seuil `REM_MIN` = 3) : deux écritures confondues 3 fois ou plus (`progress.stats.conf`, les deux sens réunis) → « Tuiles des sons » sur cette paire, ajoutée à la suite de sa file (`addAssignment`). Rien si : moins de 3 confusions, lettre oubliée (« ∅ », pas de paire possible), son retiré de la progression, ces Tuiles déjà dans sa file ou déjà réussies, élève en parcours GS. Avec 3 exercices déjà à faire : proposition affichée sans bouton.
- **Maths** (`CalcTeacher.remedy` de calcul/enseignant.js v73) : une étape (ex. « Pour arriver à 10 ») avec 3 séries de suite sans réussite, étape jamais réussie ou ratée depuis sa dernière réussite (journal des 30 dernières séries) → cette étape donnée en tête de mission (`lab_teacher_assign`). Rien si la mission propose déjà cette étape (même série : l’alerte « Bloqué en calcul » reste), si un exercice de maths est en cours (jamais remplacé, relu juste avant l’envoi), en GS et en CE1 (aucune série à donner).
- **Limites des données** : les confusions sont un compteur sans date ni activité (J’écoute, J’écris et jeu des Tuiles mélangés) ; le Calcul ne garde pas les calculs ratés un par un, seulement des totaux par étape ; un taux d’erreurs par son ou une barre basse ne donne lieu à aucune proposition.
- **Essais** : `node tools/test_remediation_fiche.js` (profils fictifs ; faux serveur `enseignants-test.html?teacher=1&role=teacher&pedago=1&remedcalc=1|2|mission`, élèves Amine, Inaya, lea).

## Tour de contrôle : avancement des lots (cahier des charges validé par Gabriel le 07/12/2026 : [`audit-ux.md`](audit-ux.md), captures et maquettes dans `audit-ux/`)
Gabriel a demandé de tout mettre en œuvre et de publier chaque lot sans redemander (07/12/2026) ; aucune modification de base prévue.
- **Lot 1, plein écran (07/12)** : premier prénom à 250 px au lieu de 461 (ordinateur), 488 au lieu de 584 (téléphone) ; la classe et « À faire aujourd’hui » tiennent sur un écran 1366 × 768. CSS en fin de `<style>` d’enseignants.html (`body.tab-classe`, `@media(min-width:901px)`).
- **Lot 2, cartes qui disent quoi (07/12)** : `kidAlerts`, `kidRank`, `needsHelp`, `whereText`, `r.next` (pedagogie.js v59) ; Lecture seulement (le Calcul garde sa liste jusqu’au lot 7). La prochaine étape suit les règles du « son validé » : un élève certifié sur les syllabes seules se voit proposer les mots et le texte du même son.
- **Lot 3, « Maintenant » (07/12)** : `nowPanel`, `tabletPicks`, `liveWhat` (pedagogie.js v60) ; `LIVE_VIEW` → `progress.liveAct` (zoo-connecte.html, aucune migration : JSON libre). Une tablette qui garde l’ancienne page du Zoo n’envoie pas l’écran : « sur le Zoo de Lecture » s’affiche à la place. Le Zoo de Calcul n’envoie pas son écran (il faudrait modifier `student_here`).
- **Lot 6, fiche resserrée (07/12)** : `.pb-fbar`, `.pb-fcols`, `soundGrid` (pedagogie.js v61) ; fiche 1 860 → 1 583 px sur ordinateur, « Donner un exercice » toujours visible. Les onglets Lecture / Calcul de la fiche viendront avec le lot 7.
- **Lot 5, « Grand groupe » (07/12)** : `groupView`, `showOnBoard`, `VIEWS` (pedagogie.js v62), `window.ZooShowExercise` (enseignants.html). Seuils `GRP_ERR` = 30 %, `GRP_MIN` = 6 réponses, à ajuster selon les retours de Gabriel.
- **Lot 4, « Diagnostic » (07/12)** : `diagView` (pedagogie.js v63), seuils `DIAG_LOW` = 60, `DIAG_OK` = 90. Parcours CP seulement (les élèves GS sont signalés sous le tableau).
- **Lot 7, Lecture + Calcul réunis (07/12)** : `CalcTeacher.summary / fiche / classActions` (calcul/enseignant.js v43), `state.calc`, `r.calc`, `state.ficheTab` (pedagogie.js v64). Ma classe du Calcul (`#calcProgress`, `paintBoard`, `listCalc`, `todoCalc`, `figuresCalc`) n’est plus affichée mais reste dans le code : à retirer dans un nettoyage ultérieur si Gabriel confirme. Non repris dans l’écran commun : « La classe en chiffres » du Calcul et sa légende.
- **Fluences regroupées (07/12, demande de Gabriel)** : `fluItems`, `fluRank`, `recItem(r, v, own, after)` (pedagogie.js v65). Le même nombre est appliqué quelle que soit l’unité (syllabes ou mots par minute), comme demandé ; à revoir si des enseignants trouvent les scores de syllabes trop bas.
- **Chantier terminé le 07/12/2026.** À vérifier en classe par Gabriel : lisibilité des cartes sur les tablettes, utilité de « Tablette libre ? », seuils du Diagnostic (60 / 90 %) et du Grand groupe (30 % d’erreurs), écran en cours (« lit », « joue ») après rechargement du Zoo sur les tablettes.
- Faux serveur du Calcul dans Ma classe : `enseignants-test.html?role=admin&enligne=1&pedago=1` avec `localStorage["sb-test-auth-token"] = {"access_token":"x"}` ; seule « lea » (s1) est connue des deux faux serveurs.

## Fait du 01 au 03/12/2026

| PR | Sujet | Où regarder | Base |
|---|---|---|---|
| #413, #414, #418, #421 | Pastille « 📱 sur le Zoo » (élève en train d’utiliser le Zoo) | `online`, `liveChip`, `seenRead`, `isLive` (pedagogie.js) ; `liveRefresh` (calcul/enseignant.js) ; tick `LIVE_AT` (zoo-connecte.html) ; `HERE_*` (labo-calcul.html) | migration `20261213_presence_eleves.sql` appliquée |
| #415 | Cadeaux de la boutique à remettre (🎁 sur Ma classe, « ✅ Remis ») | `giftItem`, `r.gifts` (pedagogie.js) ; `refreshGiftBadge` (enseignants.html) | aucune |
| #420 | « Son validé » = activités du parcours faites (plus la médaille) | `analyse()` : `valid`, `nValid`, `nRead` ; `soundsOrder` sans phonèmes retirés | aucune |
| #422 | ▶️ « Fluence à mesurer » : lecture d’une minute sur l’ordinateur de l’enseignant, score reporté dans la case | `recItem` (pedagogie.js) ; `ZooReadingRun`, `ZooExercisePreview(path, payload, onResult)` (enseignants.html) ; `zooExerciseResult` (zoo-connecte.html, mode `apercu`) | aucune |

| (04/12) | Confusions des sons retirés masquées (« è / é » chez la CP A) | `retiredPair` (pedagogie.js v57) ; faux serveur `?confe=1&retirevoy2=1` | aucune |
| #424 | Récompenses désactivées aussi dans le Zoo de Calcul | `S.noReward` (labo-calcul.html), voir `labo-calcul/README.md` | aucune |

## Vitesse de l’espace enseignant (04/12/2026, demande de Gabriel)
Cause trouvée et corrigée : `analyse()` appelait `ZooExo.comprHas` pour chaque élève et chaque son, qui refaisait `wordsFor` sur toute la banque de mots pour chaque son précédent (des milliers de passages). `wordsFor` (exo-data.js v9) trie maintenant la banque une seule fois par ordre des sons (`wordsByRank`, 6 ordres gardés) ; résultats identiques (735 comparaisons).
Ma classe affichée (faux serveur, 12 élèves, 300 ms par demande en tablette) :
| Profil | Avant | Après | Ouvrir une fiche |
|---|---|---|---|
| Ordinateur | 3,6 s (blocage 2,3 s) | 1,1 s (aucun blocage) | 0,3 s → 0,07 s |
| Tablette (processeur ÷4, 10 Mb/s) | 12,6 s (blocage 10 s) | 2,4 s | 1,1 s → 0,14 s |
| Vieil iPad (÷8, 5 Mb/s) | 22,6 s | 3,8 s | 2,0 s → 0,3 s |
Restant : 14 demandes au serveur au démarrage en 6 vagues successives (≈ 2 s sur un réseau d’école) ; serveur rapide (moyenne < 20 ms par demande, `pg_stat_statements`). Ma classe du Calcul : 0,03 à 0,16 s. Zoo élève : inchangé (≈ 1 s, processeur ÷6).
Méthode : `tools/fake-auth.js?lent=300` (chaque demande attend 300 ms, `window.__calls` les liste), Playwright avec `Emulation.setCPUThrottlingRate` et `Network.emulateNetworkConditions`, profil CPU par `Profiler.start`.

## Mesure de lenteur (03/12/2026, demande de Gabriel : « chargement plus long sur les tablettes »)
Aucune régression mesurée, rien de modifié. Repères pour la prochaine fois :
- Démarrage du Zoo de Lecture (faux serveur, processeur ralenti ×6, 10 Mb/s, 80 ms) : 1,5 à 2 s, identique à la version d’il y a deux semaines ; 11 appels serveur au démarrage dans les deux cas.
- Premier chargement ≈ 1,5 Mo compressé : `zoo-connecte.html` 168 Ko (606 Ko non compressé, +7 % en 2 semaines), `vendor/supabase.js` 56 Ko, `audio/syllabes.mp3` 1,4 Mo (depuis le 17/11, gardé en cache ensuite). `vendor/vosk/` n’est jamais chargé au démarrage.
- Serveur : `ping` ≈ 0,3 s aller-retour ; `pg_stat_statements` : fonctions élèves en 1 à 30 ms, `student_sign_in` ≈ 190 ms (vérification du code secret, normal), `set_student_pin` ≈ 160 ms.
- Conclusion donnée à Gabriel : réseau de l’école quand toute la classe se connecte, premier chargement après une mise en ligne, ou ancien iPad. Méthode : construire les pages de test de l’ancien commit dans un `git worktree`, servir sur un autre port, comparer avec Playwright (`Emulation.setCPUThrottlingRate`, `Network.emulateNetworkConditions`).

## Présence « 📱 sur le Zoo » : comment ça marche
- Deux signaux, le plus récent gagne, pastille si moins de 3 min (`ONLINE_MS`) :
  1. Zoo de Lecture : tant que l’élève touche l’écran ou lit (chronomètre en marche), sauvegarde au plus 1×/min avec `progress.liveAge` (ms depuis le dernier signe d’activité) → moment = `updated_at − liveAge` (heure du serveur).
  2. Lecture, Calcul et salle de jeux : `student_here(p_token)` au plus 1×/min → `student_sessions.seen_at` ; l’enseignant lit `teacher_students_seen(ids)` (ses élèves, ou admin).
- Une page oubliée ouverte qui sauvegarde sans activité n’allume rien (cas réel du 02/12 : Amélie allumée à tort, Ziyed éteint alors qu’il lisait).
- Relu toutes les minutes quand Ma classe est affichée (Lecture et Calcul), liste repeinte seulement si quelqu’un arrive ou part.

## « Son validé » (fiche, liste, PDF)
- Validé = J’entends, J’écoute, J’écris, Je lis (chaque niveau lu une fois ou réussi) et Je comprends faits pour ce son, avec les équivalences de `missionBase` (médaille = écouté/écrit/compris ; écouté = entendu ; activité absente pour ce son = ignorée).
- Axe « Lecture » de la toile = lectures faites dans le parcours (`nRead`).
- Les anciens élèves qui n’ont lu que les syllabes d’un son ne l’ont pas validé : la mission leur propose les mots et le texte.

## Faux serveurs
- `enseignants-test.html?teacher=1&pedago=1&enligne=1` (Lucas, Inaya, Amine en ligne par la Lecture ; Alya et lea par le Calcul ; Mostafa sauvegarde sans activité → pas de pastille).
- `…&cadeaux=1` (cadeaux à remettre), `…&fluence=1` (Inaya : « Fluence à mesurer » du son « l »).
- Ma classe du Calcul : `enseignants-test.html?role=admin&enligne=1` avec un faux jeton `localStorage["sb-test-auth-token"] = {"access_token":"x"}` (sinon `labo-switch.js` ne charge pas le module Calcul), puis `CalcTeacher.sw.c.click()`. Depuis le lot 7, ce clic ne change plus Ma classe (écran commun), seulement « Pédagogie ».

## À vérifier en classe (pas encore fait)
- Pastille sur de vraies tablettes après rechargement du Zoo (une tablette qui garde l’ancienne page n’envoie pas le signal du Calcul).
- ▶️ : lecture complète avec un élève sur l’ordinateur de l’enseignant.

## Tuiles allégées (08/12/2026, demandé par Gabriel)
- Icône du menu « Ma classe » : 🎯 (piloter les apprentissages) ; l’icône de l’onglet actif est sur fond blanc (avant : fond sombre, illisible).
- Tuile d’un élève (vue Pilotage) : prénom, puis trois barres `kbar()` de pedagogie.js v70 au lieu des lignes « son · activité » : 📖 Lecture (`r.nValid / r.total`), ➕ Calcul (`r.calc.done / r.calc.total`, ajoutés à `CalcTeacher.summary()`, calcul/enseignant.js v49 ; seulement si l’élève est connu du Calcul), 🗂️ Vocabulaire (`vocabCount` : mots du catalogue appris ; seulement s’il y a des imagiers). Barre pleine = programme de l’année ; trait noir = attendu à cette date (`expected`) ; vert = au niveau, orange = au moins 60 % de l’attendu, rouge = en dessous. Le son et l’activité en cours restent dans la bulle au survol et dans la fiche. Élève en GS : texte « Parcours GS » à la place de la barre de Lecture. L’alerte la plus urgente reste écrite.
- Bloc « Corpus de la classe » retiré (les imagiers de la classe passent par Pédagogie › Parcours des élèves › « + 🗂️ Imagier »). `classCorpus()` et `renderVocabularyAssignment` restent dans le code, plus appelés : une file collective déjà donnée continue d’être servie aux élèves mais ne peut plus être retirée depuis l’écran (à remettre si besoin).
- **À faire ensuite (demandé par Gabriel)** : revoir l’écran qui s’ouvre quand on touche un élève (la fiche).

## Panneau « Actions de la classe » (11/12/2026, mission Studioy, PR de travail)
- Le « ⋯ » de la classe ouvre un panneau (`classMenu` d’enseignants.html) : téléphone (≤ 600 px) = feuille qui remonte du bas (voile, `max-height` + défilement, zone de sécurité), tablette / ordinateur = panneau ancré au ⋯ et borné à la fenêtre. Fermeture : ✕, clic extérieur, Échap (le focus revient au ⋯) ; Tab reste dans le panneau.
- Groupe « Connexion des élèves » : code de classe + Copier, « Imprimer les QR codes » Français / Maths ; groupe « Suivi de la classe » : « Araignées de suivi » Français / Maths. Les boutons sont posés par `w.setAction(kind, subject, bouton)` (pedagogie.js v87 pour le Français, `CalcTeacher.classActions` avec `dataset.act` pour les Maths, calcul/enseignant.js v64) ; pas de bouton Maths si le module Calcul n’est pas chargé ou sans élève du Calcul.
- « ⚙️ Gérer cette classe » (replié) : Renommer, Changer le code, Élèves / Classes suspendus (réactiver), Suspendre ; « Supprimer la classe » isolé en rouge (confirmation existante : retaper le nom). « Suspendre » n’a toujours pas de confirmation (comme avant).
- « 🧒 Ajouter un élève » est près du titre « Les élèves » ; « ＋ Créer une classe… » est le dernier choix du sélecteur de classe (toujours affiché, même avec une seule classe) et ne change pas la classe active.

## Repère « Éval. janv. » en Pilotage en direct (11/12/2026)
- Ligne des tuiles CP, sans ratios : Français (début, fin), Maths (résous, compare, place). Gris = moins de deux séries observées ou résultats indisponibles, vert = au moins deux réussites parmi les trois dernières séries exploitables, sinon orange. Seuil propre à chaque exercice, pas une prédiction des résultats nationaux. Le toucher ouvre la fiche avec le détail déplié.
- Français : les trois dernières séries différentes sont désormais enregistrées dans la progression existante, par activité. Une empreinte du contenu évite de compter deux fois une même série, quel que soit l’ordre des questions/choix. Les compteurs anciens ne permettent pas de reconstruire les séries, donc le français démarre gris. Les essais enseignants et le Mode Maison ne renseignent pas l’indicateur de classe.
- Maths : utilise les séries horodatées déjà disponibles côté enseignant (historique des 30 dernières séries de calcul, retries réseau déjà dédoublonnés par le serveur). Les anciens résultats ne contiennent pas le détail exact des questions. Pas de nouvelle requête ni migration. Le bouton de contenu français s’intitule « Phonologie type éval. janv. ».

## Classe sans élève (14/12/2026, lot 3 de l’audit UX isolé de la PR #537, suivi STUDIOY-QR-CLASSE-20261214, à valider avant fusion)
- Avant : après la création d’une classe, Ma classe n’affichait qu’un message générique (ni nom, ni code, ni « ⋯ »). Maintenant, une classe sans élève actif garde son en-tête et montre la carte `emptyClass` (pedagogie.js v94, styles `.pb-newclass`) : code à copier, QR code de connexion de la classe (`https://zoodelecture.fr/eleve.html?code=…`, dessiné sur place par `vendor/qrcode.js`), « 🧒 Ajouter des élèves » (formulaire d’ajout, classe présélectionnée), « ⋯ Autres actions ». Si la classe n’a que des élèves suspendus, la carte le dit et renvoie vers « ⋯ ». Le message d’après création propose « 🎯 Voir la classe : code et QR code » (`#goNewClass`, `ZooPeda.pick`).
- Sans classe du tout, l’invitation « Créer ma classe et mes élèves » reste. Une classe avec élèves s’affiche comme avant. Aucune demande au serveur en plus, aucune migration, aucun changement des parcours. Test : `node tools/test_classe_vide.js` (faux serveur `enseignants-test.html?teacher=1&vide=1`).

## Cadeau à un élève (17/12/2026, demandé par Gabriel, publié directement après essais)
- Ma classe › fiche (ou ligne) de l’élève › « ⋯ » › « 🎁 Faire un cadeau » en tête du menu (avant « Changer de classe » chez l’admin). Fenêtre au nom de l’élève : « 🪙 Pièces d’or » (1 à 100, 10 par défaut) ou « 🎮 Parties » (1 à 20, 1 par défaut), − / + et saisie d’un nombre entier, bouton « Donner 10 pièces d’or à Léa ». Rien n’est envoyé à l’ouverture ; un seul envoi par confirmation (bouton bloqué pendant l’envoi) ; Échap / Annuler ferment sans rien envoyer.
- Mêmes fonctions serveur et mêmes droits qu’avant : `teacher_give_coins` (1 à 100) et `teacher_give_credits` (1 à 20, élève actif, plafond des parties en attente) ; ses propres élèves, ou l’admin pour tous (entrée et fenêtre marquées « Administration » pour l’élève d’un autre compte). Aucune migration.
- Les anciens boutons « 🎁 Donner 10 pièces d’or » / « 🎮 Donner des parties » de « 📈 Tous les résultats de français » sont retirés (même condition d’affichage que le menu « ⋯ »).
- Menu « ⋯ » : s’il déborde à gauche de l’écran (téléphone), il s’ouvre vers la droite (`fit` de `moreMenu`).
- Essai : `node tools/test_cadeau_eleve.js` (faux serveur, 1300 et 375 px, admin et enseignant).

## Classe GS-CP : plus de faux retard (28/12/2026, audit A01, PR #636 publiée le 29/12/2026 avec l’accord de Gabriel (« ship it »), par la fusion commune de la PR #634, sans migration)
- Avant : `classify` de pedagogie.js comparait les élèves de GS aux sons du CP (rouge, « 🐢 en retard sur la classe ») et leurs zéros faisaient baisser l’élève du milieu, ce qui cachait de vrais retards de CP.
- Maintenant : élève du milieu calculé sur les CP seuls ; un GS n’est ni « en retard » ni « en avance » sur les sons ; sa couleur vient de son parcours des lettres (`gsSum`, même règle que Ma classe du Calcul) : en difficulté (aide en cours ou séries ratées) = rouge, avec « ⚠️ en difficulté dans les lettres » sur la carte et dans « À régler » ; parcours terminé = vert ; sinon jaune. « Pas venu » et « bloqué sur un son » (ses propres erreurs) inchangés. Filtres inchangés.
- Essai : `node tools/test_gs_classe_mixte.js`.
