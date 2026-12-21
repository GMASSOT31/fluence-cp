# Catalogue enseignant (lots A2, A2b, A3)

État : lots A2, A2b et A3 préparés sur une branche de travail locale, **rien de publié** (ni push, ni PR, ni fusion, ni migration). A3 raccorde « Essayer » (3 activités) et « Modifier » (1 réglage) ; « Attribuer » reste inerte.

## Ce que le lot fait

- **Menu de l’espace enseignant** : les libellés visibles deviennent « Pilotage » (à gauche, ex-« Ma classe », `data-tab="pedagogie"`) et « Catalogue » (à droite, ex-« Pédagogie », `data-tab="reglages"`). Les `data-tab`, `showTab`, la navigation, le mode Calcul, la page d’arrivée, les pastilles et l’intro ne changent pas. Pilotage garde tous ses libellés internes (« Ma classe », « Pilotage en direct »…).
- **Catalogue** : `ZooCatalogue.draw()` (catalogue-enseignant.js) dessine l’accueil, les fiches de module et l’index dans `#pedaCatalogue`, en tête de `#pedaHome`, juste après `ZooModules.draw()` dans `showTab`. Dessous, l’accueil existant (tuiles de ZooModules, contenu, critères, médailles) reste affiché sous le titre « Réglages actuels » : aucun accès n’est retiré. Une fiche ouverte cache ce bloc, « ← Retour » le ramène.
- **Repli** : registre absent, vide ou cassé → `#pedaCatalogue` reste caché, l’accueil d’origine (titre « Pédagogie » compris) s’affiche seul.
- **Lecture seule (A2)** : aucun RPC, réseau, stockage local, `setMode`, aucune écriture. « Essayer », « Attribuer » et « Modifier », ainsi que « Modifier l’ordre », étaient montrés **inertes** (« bientôt ») ; depuis A3, seules les commandes de la matrice ci-dessous sont actives, les autres restent inertes. Les accès historiques (boutons « Réglages actuels » d’une fiche) cliquent les boutons qui existent déjà ; ils n’ajoutent aucun chemin d’écriture.

## Données (`catalogue-registre.js`)

- L’arbre de la maquette (14 modules, 300 étapes, 76 titres d’activités) est recopié sans rien tronquer ; `tools/fixtures/catalogue-reference.json` est la copie de la source de la maquette, comparée par `tools/test_catalogue.js` (les chaînes vides sont ignorées).
- **Identité stable** par activité (`lec.phono`, `cal.compare`, `gs.comp.ordre`…), références **par espace** (`lecture` : clés de `ZooExo`, `gs` : clés de `gs-carte.js` et `comp:` / `ccomp:` de `gs-data.js`, `calcul` : clés de `CalcEngine`). Le test vérifie que chaque activité réelle de `PATH_ACTS` / `PATH_EXTRA` (Lecture et Calcul) est référencée et qu’aucune clé n’est inventée.
- **Paires séparées** : « Je décompose » (mot, `lec.decomp`) ≠ « Je décompose un nombre » (`cal.dizaines`) ; « Je compare deux collections » (GS, `ccomp:compare`) ≠ « Je compare des nombres » (Calcul) ; COMP (lettres, `comp:ordre`) ≠ CCOMP (nombres, `ccomp:ordre`) ; « Je comprends » ≠ « Je compare ».
- **Statuts** (affichage seulement) : « Je place » En veille (reste dans `CalcEngine.PATH_EXTRA`) ; faits numériques, division, fractions, sons proches, motifs, mots en attaché, étapes d’échecs sans exercice, lettres liées : À venir ; graphies proches : actives ; bilan des tables : diagnostic non bloquant ; modules de maths décrits même sans droit Calcul.
- **Indices grammaticaux** : fiche visible et lien nommé « Voir J’infère · thème « Comprendre la phrase » » ; pas de moteur dédié, pas de redirection.
- **Imagiers** : lus à l’affichage dans `ZooVocabulary.catalog` (titre, nombre de mots), jamais recopiés dans le registre.

## Écarts assumés avec la maquette

- « Évaluation : les trois écritures des lettres » (21/12/2026, demandé par Gabriel) : rangée dans « Apprendre à lire › À partir de la GS », après le groupe 4 (« Évaluer les trois écritures de chaque groupe »), et non dans « Jouer avec les sons › Sons et syllabes » comme dans la maquette : elle évalue les lettres (capitale, script, cursive) groupe par groupe, pas un son. Même identité `gs.trois` ; l’écart est appliqué et nommé dans `tools/test_catalogue.js`, la copie de la maquette reste intacte.

- Vouvoiement (« Explorez… ») : règle du projet pour l’espace enseignant ; la maquette tutoie.
- Le fond sombre est limité au panneau du Catalogue (le reste de l’espace enseignant reste ivoire, comme Pilotage dans la maquette). Depuis A2b, le menu est une barre horizontale anthracite sur ordinateur (voir plus bas).
- La boîte de dialogue des réglages de la capture 2 et l’ordre modifiable ne sont **pas** reproduits ; A3 ne raccorde qu’un seul réglage existant (voir plus bas), aucun faux champ.
- Pas de pied de page « Maquette indépendante » : remplacé par « Consultation seule… ».

## Essais

`python3 tools/build_test_pages.py && node tools/test_catalogue.js` (port 8861 ; `CAPTURES=dossier` pour les images). Le test joue le registre sous Node, puis Chromium à 375, 768, 1024 et 1280 px (WebKit si disponible) ; il compte les écritures (stockage, réseau, balises, RPC du faux serveur) avant et après la consultation.

## Limites

- Non vérifié sur un vrai Safari ni sur un vrai iPad : Chromium émulé (et WebKit de Playwright si installé) seulement.
- `zoo-connecte.html` n’a pas été modifié : il garde `demo.js?v=29` (le cache de 10 minutes peut servir l’ancien texte de la visite guidée) ; `enseignants.html` charge `demo.js?v=30`.

## A2b : bandeau anthracite (CSS seulement, commit `ed0cd59`)

- À partir de 901 px, le menu existant `.teacher-nav` devient une barre horizontale anthracite sous le bandeau : « Pilotage » à gauche de « Catalogue », onglet actif souligné d’or. Mêmes nœuds, `data-tab`, événements et droits ; aucun second exemplaire des onglets. Identité, rôle, « Espace élève » et déconnexion inchangés.
- En dessous de 901 px, rien ne change (vérifié à 375 et 768 px, sans débordement).
- Fichiers : `catalogue-enseignant.css` (styles), `enseignants.html` (numéro de version), `tools/test_catalogue.js` (contrôles du bandeau).

## A3 : « Essayer » et « Modifier » (commits `2b8ffbb`, `1f21acb`, `9d7ac38`)

### Pont `window.ZooCatalogueCtx` (enseignants.html)

Le grand script d’enseignants.html est fermé : il passe au Catalogue `role`, `ready` (réglages chargés), `sounds` (progression, sans h ni sz), `preview(type, son)` (copie des réglages, jamais de jeton élève, comme les aperçus existants), `listenPasses()` et `setListenPasses(n)`. Sans le pont (page ancienne), aucune commande n’apparaît et la fiche reste consultable.

### Matrice des commandes

| Activité | « ▶ Essayer » | « ✏️ Modifier » | « Attribuer » |
|---|---|---|---|
| J’écoute (`lec.listen`) | aperçu `exoecoute` | « Séries à réussir » (`#lxPasses`) | inerte |
| J’entends (`lec.phono`) | aperçu `phono` | inerte | inerte |
| J’encode (`lec.write`) | aperçu `dictee` | inerte | inerte |
| Toutes les autres | inerte (« bientôt ») | inerte | inerte |

- « Essayer » n’apparaît que sur une étape dont le son est dans la progression de l’enseignant (étapes « À partir du CP ») : jamais sur une étape GS. Il ouvre l’aperçu existant `ZooExercisePreview` (`zoo-connecte.html?apercu=1`), le son de l’étape présélectionné, modifiable. Pas de raccourci vers `ZooReadingRun`, ni `ZooShowExercise`, ni le Zoo de Calcul, ni les échecs.
- **Non raccordés faute de preuve** : Je lis (micro et lecture chronométrée), Je comprends (contenu relu au serveur par `get_comprehension_exercises`), J’infère, Je décompose, Ductus, GS, toutes les activités de maths, les échecs.
- « Modifier » remplit le champ existant `#lxPasses` (Critères de réussite) et déclenche son `change` : mêmes bornes (1 à 10), même enregistrement automatique `lxSave` des réglages du compte. L’enregistrement `lxSave` n’écrit jamais `app_settings.exo_defaults` (modèle des nouveaux comptes), même pour l’admin.
- Fenêtre « Modifier » : portée expliquée (classes qui suivent les réglages du compte ; une classe à laquelle l’admin a appliqué une copie garde la sienne ; aucun élève déplacé), acquis expliqués, − / +, valeur bornée, « Annuler » (rien d’écrit), « Confirmer » (désactivé tant que la valeur ne change pas ; un double clic = un seul enregistrement), « ↩ Revenir à N ». Perte réseau : « ⚠️ Non enregistré », « Annuler la modification » ou nouvel essai automatique toutes les 5 s (affiché quand il réussit).
- Refus : réglages non chargés (`settingsBase` absent) ou rôle hors matrice = bouton désactivé avec la raison, aucune fenêtre. Les deux rôles réels (enseignant, admin) ont déjà ce champ dans « Critères de réussite » : ils ont donc tous deux « Modifier ».

### Acquis (moteur du Zoo, inchangé)

`listenDone` = son marqué fait OU séries réussies ≥ réglage (+ 1 à partir de « r »). Monter le réglage : un son déjà validé reste validé, les séries réussies restent comptées. Baisser : un son commencé peut être validé tout de suite. Vérifié dans `zoo-test.html` avec une progression fictive (`voy` validé, `l` à 1 série) pour 3, 1 et 2 séries.

### Réseau en production

L’aperçu, comme tous les aperçus existants, lit les sons du Zoo (`audio/syllabes.*`), appelle en lecture la fonction publique `get_voice_overrides` et charge les polices Google. Aucune écriture.

### Essai

`python3 tools/build_test_pages.py && node tools/test_catalogue_essayer.js` (port 8862, 12 contrôles, Chromium) : témoins posés dans chaque cadre (Storage, fetch/XHR/WebSocket, `sendBeacon`, IndexedDB, micro, reconnaissance vocale) + journal des requêtes non-GET du navigateur + comparaison du faux serveur avant/après ; contrôle positif fictif (chaque témoin voit une écriture) ; séries jouées jusqu’au bout pour les trois activités ; Modifier : bornes, annuler, double clic, retour, perte réseau, admin, réglages non chargés, acquis ; sans le pont. Contacts extérieurs coupés.

### Limites A3

- Chromium seulement ; pas de vrai Safari ni d’iPad.
- Dans l’essai de J’écoute, les bonnes réponses sont retrouvées d’après le son joué : la série est parfois perdue (écran de fin « Presque ! »), parfois gagnée ; la preuve sans écriture ne dépend pas du score. J’entends et J’encode sont gagnés à chaque essai (8 sur 8).
- La portée « classes avec une copie de réglages de l’admin » est expliquée, pas vérifiée dans l’essai (le faux serveur n’a pas de `zoo_class_pedagogy`).
- Aucun rôle réel n’est refusé pour ce réglage : le refus testé est celui des réglages non chargés ; un rôle hors matrice est refusé par le code.

## Catalogue comme entrée unique (20/12/2026)

- Les anciens blocs d’accueil blancs ne s’affichent plus si le Catalogue est chargé ; ils restent disponibles en repli. Aucun éditeur n’a été supprimé.
- Sur fond noir, les raccourcis français restent dans les fiches où ils se trouvaient. Seuls les trois accès manquants de maths sont ajoutés sous les tuiles de leur matière : contenu, progressions GS–CP–CE1 et critères, pour les comptes ayant accès au Zoo de Calcul. La fiche de chaque module conserve les réglages qui lui sont propres.
- Aucun changement de données, de règles de réussite ni de Pilotage. Recette sur serveur fictif : accueil, quatre raccourcis français, trois raccourcis maths, retours et accès à l’éditeur de lecture. Suite Chromium complète à rejouer en CI.


## Réglages par module (21/12/2026)

- L’accueil noir ne montre plus le bloc de réglages maths. « Apprendre la numération » conserve la porte commune vers les progressions GS–CP–CE1 et l’ouvre sur le niveau consulté. Le contenu et les critères communs s’ouvrent depuis Numération, Addition ou Soustraction, dans l’éditeur existant, présélectionné sur la matière.
- Les échecs et les tables gardent leur accès de progression. Dans la fiche d’une étape utilisable, « Modifier le contenu de cette étape » ouvre précisément cette étape des échecs ou de la table. Aucune commande nouvelle sur une étape à venir. Ni nouveaux réglages ni changement à Pilotage ou aux droits.


## Édition du contenu depuis la fiche Lecture (lot 1)

- « Apprendre à lire » → une étape de CP conserve le son choisi. « Modifier le contenu » ouvre uniquement Je décode, J’écoute ou J’encode, dans le thème noir avec aperçu et retour à la même étape. Aucun changement de page ni ancienne barre de navigation.
- Les champs existants et leur enregistrement automatique sont réutilisés ; l’ouverture ne sauvegarde rien. La personnalisation des autres contenus, les progressions, critères et médailles conservent leurs accès existants tant qu’ils ne sont pas raccordés. Aucun changement dans Pilotage.


## Édition depuis le module Encoder (lot suivant)

- « Je décompose » et « J’encode » dans Encoder sont configurables dans la fenêtre noire du Catalogue. Une entrée qui ne désigne pas déjà un son demande d’en choisir un explicitement ; le changement de son ne doit ni afficher deux éditeurs ni enregistrer une modification à lui seul.
- Les éditeurs et les règles existants restent la source de vérité. Les raccourcis historiques qui couvrent encore d’autres fonctions restent disponibles. Les sons commencés et les données élèves ne sont pas modifiés par ces raccourcis.

- Dans une étape de lecture CP, « Régler les activités de cette étape » ouvre le choix de présence et d’ordre dans le Catalogue noir. L’ancien écran et le Catalogue utilisent la même validation ; une activité au moins reste nécessaire, un son commencé est verrouillé et la vérification est refaite avant tout enregistrement. L’ordre général des sons reste distinct.
- La porte Progressions de la Numération ouvre le CP sur ses étapes, pas sur le CE1.

- Échecs : les situations de l’étape sélectionnée utilisent le même éditeur et les mêmes contrôles de validité, dans une fenêtre noire. La progression d’une classe en échecs garde son accès actuel.


## Ordre et gestion des sons depuis la colonne de gauche

- Pour « Apprendre à lire » → CP, la liste affiche les sons actifs dans l’ordre réel du compte (et non l’ordre statique du registre). Monter/Descendre réutilisent le contrôle existant, qui protège les sons commencés et les sons retirés. L’activité de l’étape reste à droite.
- Un nouveau son est ajouté à la fin, puis sélectionné pour préparer ses exercices. Le retrait est réversible : le son et ses contenus restent enregistrés sans effacer les acquis. La liste « Sons retirés » permet de le remettre à sa place. Aucun son n’a été retiré d’un vrai compte.
- GS reste inchangé dans ce lot : les acquis ont des clés de paliers fondées sur le rang du groupe. Ne pas réordonner ces groupes depuis un nouveau contrôle tant qu’une vérification de compatibilité des acquis n’est pas en place.
