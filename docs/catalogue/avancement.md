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

## « À partir du CP » : progression réelle et réglages par activité (21/12/2026) — **PR en brouillon à valider, rien de publié, aucune migration**

Demande de Gabriel : afficher la vraie progression CP de l’enseignant, pouvoir monter, descendre, retirer et remettre une étape, et remplacer « ✏️ Modifier » par une roue crantée aux réglages réels.

**Pourquoi « er, ez, es » réapparaissait** : la colonne de gauche recopiait la liste de référence figée de `catalogue-registre.js` (48 sons) au lieu de `settings.sounds` de l’enseignant. Un son retiré dans « Progression des sons » restait donc affiché dans le Catalogue. La liste de gauche est maintenant `settings.sounds` (`cpSteps` de catalogue-enseignant.js, pont `cpSounds`) : seuls les sons actifs, dans leur ordre, numérotés sans trou. La liste de référence ne sert plus qu’à donner les activités d’un son (même libellé) et de repli si le pont manque.

**À gauche** (`cpTools`, `cpLeftExtras`, `cpDo`) :
- ↑ ↓ : le son échange sa place avec le son actif voisin (`catSoundMove` d’enseignants.html) ; un son retiré placé entre les deux garde son rang. Même règle que l’écran « Progression des sons » : **un son déjà commencé par un élève garde sa place (🔒)**, boutons inactifs avec la raison, et le pont refuse aussi (aucune écriture).
- ✕ : `retired: true` sur le son (`catSoundRetire`). Rien n’est supprimé : le son, son contenu (`texts`, `listenCfg`, `dictee`), son rang et les résultats des élèves restent. Il passe dans « Étapes retirées ».
- « ↩ Remettre » : le son redevient actif **à sa place** (rang gardé), avec `since` (date de remise : un élève déjà plus loin ne le rattrape pas automatiquement, règle existante).
- Mêmes données et même enregistrement que « Progression des sons » (`settings.sounds`, `pedaSave`) : les deux écrans montrent le même ordre.

**À droite** : roue crantée ⚙ (`[data-cat-edit]`, `editDialog`) sur les activités qui ont de vrais réglages ; la fenêtre commence par « Portée : tous les sons de votre progression », car ces réglages ne sont pas propres à l’étape.

| Activité | Roue crantée (champs existants de « Critères de réussite ») | Portée |
|---|---|---|
| J’associe ce que j’entends à son écriture (J’écoute) | questions, erreurs permises, séries à réussir, pièces (`listenCfg`) | tous les sons |
| J’encode (J’écris) | syllabes, mots, erreurs permises, séries à réussir, pièces (`dictee`) | tous les sons |
| Je décode (Je lis) | syllabes, mots et mots du texte lus par minute (`thr`) | tous les sons |
| J’entends un son dans un mot, Je lis et je comprends | aucune roue : pas de réglage (8 questions, 1 erreur, règles fixes) | — |

Pont : `actFields(id)` / `setActFields(id, valeurs)` écrivent dans les champs existants (`#lxQ`, `#dicErr`, `#thrM`…) et attendent l’enregistrement habituel (`lxSave`, `dicteeSave`, `objSave`) ; jamais le modèle des nouveaux comptes. « ▶ Essayer » (J’entends, J’écoute, J’encode) et « Modifier le contenu » (Je décode, J’écoute, J’encode) restent distincts et ouvrent le son de l’étape choisie par son identité (plus par son libellé), y compris un son déplacé ou « h ».

**Élève** : rien de changé dans le Zoo ; il lit déjà `settings.sounds` (`applyPhonemeOrder`) : ordre suivi, sons retirés sautés, résultats rangés par identifiant de son (jamais par rang).

Essai : `node tools/test_catalogue_cp.js` (6 : liste réelle, ordre et places protégées, retrait / remise, roue et commandes, élève fictif, téléphone 375 × 667). `tools/test_catalogue_essayer.js` adapté à la roue (14).

Limites : Chromium seulement, pas de vraie tablette. Une classe à laquelle l’administration a appliqué une copie de réglages garde la sienne. Les sons déjà commencés par un élève ne peuvent pas être déplacés (protection existante, voulue). Pas de création de son depuis le Catalogue (toujours dans « Progressions »). Le verrou « Débloquer progressivement les sons » n’est pas dans la roue (case à cocher de « Critères de réussite »).


## Téléphone : Catalogue compact (22/12/2026, demandé par Gabriel)

Jusqu’à 720 px de large, dans la fiche de chaque module :

- la note du module (`b.note`) est repliée sous « Choisis une étape pour voir ses activités. » (ou « À propos de ce module » s’il n’y a qu’une étape) ;
- l’explication des boutons ↑ ↓ ✕ 🔒 est repliée sous « Légende » (titre choisi par Gabriel) ;
- le nombre d’entrées reste visible ; à côté, « ✏️ Modifier l’ordre » fait apparaître ↑ ↓ ✕ sur chaque ligne (« ✓ Terminé » les range) : une ligne fine par étape le reste du temps (choix de Gabriel) ;
- « Étapes retirées (N) » est repliée.

Code : `fold(clé, titre, classe)` (`<details data-cat-fold>`), `folds` (blocs dépliés, gardés tant qu’on reste dans la fiche), `orderMode`, `[data-cat-order-btn]`, `.cat-work[data-cat-order]` ; styles en fin de `catalogue-enseignant.css`. Sur ordinateur rien ne change (blocs ouverts, titres repliables masqués, bouton masqué). Aucune donnée ni réglage touché. Essais : parties « téléphone » de `tools/test_catalogue_cp.js` et `tools/test_etapes_catalogue.js`.

### Fenêtre de réglages d’une activité (22/12/2026, demandé par Gabriel)

Sur téléphone, dans « Réglages de « … » » (roue crantée ⚙ de J’écoute, J’encode, Je décode, pour tous les sons), la portée, les notes et la mention du compte administrateur sont repliées sous « ℹ️ À savoir · vaut pour tous les sons » (`fold("aide-reglages")`, `data-cat-edit-help`). Le titre garde l’essentiel : ces réglages s’appliquent à tous les sons. Ordinateur inchangé. L’éditeur des groupes de GS (`etapes-editeur.js`) n’est pas concerné : ses explications sont placées à côté de chaque réglage.

## Une seule liste par étape (22/12/2026, demandé par Gabriel) — **PR #616 publiée sur `main` (`09b57c4`) le 22/12/2026 avec l’accord de Gabriel, vérifiée en ligne, aucune migration**

**Constat.** Dans « Je découvre les lettres · GS », un groupe ouvrait deux listes : cinq activités décrites par le registre (nouveaux intitulés), puis, dans un menu « Réglages du parcours GS actuel », la vraie liste modifiable (anciens intitulés). L’enseignant ne savait pas laquelle l’élève jouait.

**Ce qui change.**
- **Une seule liste** : pour une étape qui a un moteur de réglage (aujourd’hui les groupes de lettres de GS, `etapeBlock`), le Catalogue affiche directement la liste réelle, dans l’ordre joué, avec ↑ ↓, interrupteur, roue crantée, « + Ajouter une activité », « ▶ Essayer » et les révisions. La liste descriptive et le menu déroulant sont supprimés ; aucun réglage n’est retiré.
- **Un identifiant = un intitulé** : `ZooCatalogueRegistre.gsId(clé)` / `gsTitle(clé)` relient les clés du moteur GS (`cap`, `phonogs`, `trouve`, `trois`, `read`…) à l’identité stable et au titre du registre. Le Catalogue (lignes, roue, banque du « + ») et Pilotage › fiche GS › « Son parcours » (nœuds, « + », aperçu, placement, « À poursuivre ») affichent ces titres. Clés internes, logique, banques et acquis inchangés.
- **Pilotage = Catalogue = élève** : « Son parcours » applique la règle du Zoo de l’élève (`gsxShown` de pedagogie.js = `ZooGSData.etapeList` quand ni la classe ni l’élève n’ont de parcours personnalisé). La liste d’un groupe réglé dans le Catalogue y apparaît telle qu’elle est jouée ; ses activités sont marquées « Catalogue · liste de ce groupe », sans commandes (elles se règlent dans le Catalogue). Un élève au parcours personnalisé garde le sien, et l’écran le dit.
- **Nature de chaque fiche** (`nature()`, bandeau `.cat-nature`) : « Parcours réglable ici », « Description · pas un parcours », « À venir » ou « En veille ». Les boutons inactifs (« Essayer », « Attribuer », « Modifier », « Modifier l’ordre · bientôt ») sont retirés.
- **CP** : l’ordre des sons, les roues crantées et le modèle Lecture CP (Je décode, Je lis et je comprends) sont gardés. En bas de la fiche d’un son, « Ce que font vos classes pour ce son » (pont `cpLoops`, lecture seule) montre la boucle réellement jouée par chaque classe (une classe ancienne garde la boucle à cinq activités) et le nombre d’élèves au parcours personnel.

**Les fiches de français.**

| Fiche | Nature | Où se règle le parcours joué |
|---|---|---|
| Je découvre les lettres · GS (groupes) | parcours réel, réglable ici | ici ; exceptions par élève dans le Pilotage |
| … › « Évaluer les trois écritures » | description (l’évaluation est une ligne de chaque groupe) | liste du groupe |
| J’apprends à lire · CP | ordre des sons et roues réels ; activités = modèle Lecture CP | boucle : Pilotage › Pilotage du parcours FRANÇAIS |
| Je joue avec les sons · GS | description (niveaux propres, ordre fixe) | liste de chaque groupe de lettres |
| Je joue avec les sons · CP (J’entends, début / fin) | description | boucle d’un son (Pilotage) |
| Je comprends (mots, inférences) | description | Progressions › vocabulaire ; boucle (Pilotage) |
| Je comprends › phrases | description, **pas de moteur propre** (thème de « J’infère ») | — |
| J’écris les lettres | description (banque de lettres) | boucle, groupe GS ou exercice donné |
| Graphisme | description (activité hors parcours) | Pilotage › Insérer un exercice |
| J’encode | description (deux activités de la boucle) | boucle d’un son (Pilotage) |
| Rubriques « À venir » / « En veille » | à venir | — |

Les fiches de maths sont annoncées « fiche descriptive » (le parcours se règle dans Pilotage › parcours MATH).

**Arbitrages.**
- Les libellés de l’écran **élève** (boutons de « Ma mission », `ZooGSCarte.INFO`) ne changent pas : ils sont courts et lus aux enfants. « Simuler » montre donc les noms de l’élève.
- L’entrée « Évaluer les trois écritures de chaque groupe » reste (lien de l’Index), annoncée comme une description.
- Les activités venues du Catalogue ne sont pas modifiables depuis la fiche d’un élève : y toucher créerait un parcours personnel qui sortirait l’élève du modèle général sans le dire.

**Limites et moteur restant à faire.**
- Chromium seulement ; pas vérifié sur un vrai Safari / iPad.
- Seuls les groupes de lettres GS ont une liste réglable dans le Catalogue. Pour raccorder une autre fiche : écrire son adaptateur pour `etapes.js` / `etapes-editeur.js` (comme `gsEtapeAdapter`) et faire lire la liste par le moteur élève. Candidats : boucle d’un son au CP (aujourd’hui `settings.paths`, réglée dans le Pilotage), « Comprendre des phrases » (demande d’abord une progression par type dans la banque).
- Un élève auquel on insère une activité dans « Son parcours » suit ensuite son parcours personnel : les listes du Catalogue ne s’appliquent plus à lui (règle existante, maintenant écrite à l’écran).

### Intitulés du CP : un seul nom par activité côté enseignant (22/12/2026, même PR #616)

Avant, le Catalogue disait « J’associe ce que j’entends à son écriture », « J’encode », « Je décode », et le Pilotage (« Parcours des élèves » du CP, fiche, grille, « Insérer un exercice »…) disait « J’écoute », « J’écris », « Je lis ». Maintenant, tous ces écrans lisent le même titre, celui du registre.

- **Une seule source** : `ZooCatalogueRegistre.lecId(clé)` / `lecTitle(clé)` (catalogue-registre.js) donnent, pour une clé du moteur CP (`phono`, `listen`, `write`, `read`, `compr`, `vocab`, `decomp`, `infer`, `debut`, `fin`, `ductus`, `tuiles`), l’identité et le titre du registre. Les clés d’écran (`exoecoute`, `dictee`, `exo`, `comprehension`, `tiles`, `vocabulaire`, `graphisme`, `audition`, `lecture`) pointent vers la même activité (`LEC_ALIAS`). En CP, « J’entends un son dans un mot » n’a pas la précision « (sons du CP) », réservée à la variante posée dans un groupe de GS (`gsTitle`).
- **Pas de nouveau dictionnaire** : les anciens tableaux de noms ne gardent que l’emoji et un nom de repli (utilisé seulement si le registre n’est pas chargé, et pour les maths). Le titre est lu au moment de l’affichage : `regLec` / `regGs` et `pathLabelName` / `pathDisplayName` d’enseignants.html ; `lecName`, `lecDict` (`ACT`, `PV_ACT`, `RT`, `LIVE_ACT`) et `gridNames` de pedagogie.js ; `lecTitle` de catalogue-enseignant.js ; `regRead` de diagnostic-ui.js et positionnement-ui.js. Les textes fixes de la page portent `data-reg-lec="clé"` et sont remplis au chargement.
- **Écrans raccordés** : Parcours des élèves du CP (boucle, « + », Monter / Descendre, « Ce que cela change », phrase de parcours, liste des élèves à parcours propre), Contenu des exercices (onglets, éditeur son par son, critères de réussite), fiche élève (prochaine étape, son en cours, grille sons × activités, tentatives, « Insérer un exercice », exercices donnés, remédiation, hors classe, évaluation de janvier), éditeur et simulation d’une étape, Pilotage en direct (« sur le Zoo »), Remédiation TBI et individuelle, diagnostic et positionnement, fenêtre « Essayer » du Catalogue.
- **Inchangé, volontairement** : les boutons, titres de mission et consignes orales de l’élève (zoo-connecte.html, `ZooGSCarte.INFO`) ; les aperçus « Ce que voit l’élève » et « Dans Ma mission » recopient donc ses mots courts (« Ma mission : J’entends », « Je lis le son l »). Aucun identifiant, aucune clé de `settings` ou de `progress`, aucun moteur, aucun exercice, aucun acquis n’est touché ; aucune migration.

**Limites restantes des intitulés.**
- Maths : le Pilotage du calcul garde ses noms (« Écouter », « Je compare »…) ; le registre dit parfois autrement (« Je compare des nombres »). Hors de ce lot.
- Les axes des toiles et de la fiche PDF (« Phonologie », « Écoute », « Dictée », « Lecture », « Compréhension ») sont des noms de compétences, pas d’activités : gardés.
- Les modèles de parcours (« Complet », « Oral d’abord », « Lecture seule ») et la mention « sur le Zoo : lit » sont gardés.
- Anciens panneaux encore dans la page mais plus affichés (`#readingActivities`, anciens éditeurs par activité) : leurs titres suivent le registre quand ils portent `data-reg-lec`, sinon ils ne sont pas visibles.
- Les guides publics et la page d’accueil parlent encore de « J’écoute », « Je lis » : ce sont les mots de l’élève.

**Essai** : `node tools/test_catalogue_liste_unique.js` (7 parties : registre ; GS groupe 1 sans réglage puis réglé — une activité désactivée, une ajoutée, une révision, deux roues — comparé dans le Catalogue, le Pilotage et la mission jouée ; élève personnalisé ; consultation 375 × 667 et ordinateur sans écriture ; 8 fiches et CP ; CP : Catalogue = Parcours des élèves = fiche, menus d’insertion, éditeur d’étape, libellés élève inchangés). Essais existants mis à jour pour les nouveaux intitulés. Déjà en échec sur `main` et sans rapport : `test_gs_recette.js` (T03, T13).

### Fenêtre de réglage d’une activité de GS (22/12/2026, demandé par Gabriel)

Sur téléphone, la fenêtre de la roue crantée d’un groupe de lettres (`etapes-editeur.js`) est compacte : l’en-tête ne garde que le nom du groupe (la suite de la phrase est dans `.et-more`), « N paliers » sans sa phrase d’explication, explications sous « ℹ️ À savoir » (`tip()`, `data-et-tip`), résumé « Pas de révision programmée » masqué quand la case est décochée, « Annuler » et « Enregistrer » sur une ligne. Contenu à faire défiler : 913 px → 739 px à 375 × 667. Ordinateur inchangé, aucun réglage touché.

## Index des activités : aperçu et réglages généraux (22/12/2026, demandé par Gabriel) — **PR #619 publiée le 22/12/2026 avec l’accord de Gabriel, aucune migration**

Demande : dans l’index, voir pour chaque activité non seulement son intitulé et sa catégorie, mais aussi un aperçu, et une roue crantée pour ses réglages **généraux** (ceux de l’enseignant, avant tout réglage particulier d’un parcours). Choix de Gabriel : description **et** « ▶ Essayer » ; toutes les activités ; signaler quand un réglage particulier existe.

**Ce que montre une ligne** (`ixCommands` de catalogue-enseignant.js) :
- une phrase qui dit ce que fait l’élève (`DESC` par identité, `DESC_TITLE` pour les intitulés d’une même activité, `R.desc` de catalogue-registre.js ; phrases relues une à une contre le code des exercices) ;
- « ▶ Essayer » (`ixTryPlan`, `ixTry`) : le vrai exercice en aperçu sans compte élève, avec les mêmes charges utiles que les boutons « Visualiser / Essayer » qui existent déjà dans les éditeurs (`ZooExercisePreview`, `zoo-connecte.html?apercu=1` ou `labo-calcul.html?apercu=1`). Quand il y a un choix (son, niveau, imagier, thème, lettre, étape, table), une petite fenêtre le demande ; l’intitulé présélectionne son étape (`IX_PRE`, `IX_MULT` : « Je franchis la dizaine » = a7, « Produits dans le désordre » = table de 2, étape c, « Bilan des tables » = « je révise ») ;
- ⚙ (`ixGearPlan`, `ixGear`) : champs réels pour J’associe / J’encode / Je décode (roue du CP existante) ; sinon la fenêtre dit la portée et ouvre l’éditeur qui existe déjà (histoires de J’infère, critères du calcul, lettres de GS, tables, échecs…) ; « Rien à régler » est écrit quand c’est le cas ;
- « ⚠️ Réglages particuliers » (`ixSpecifics`, ponts `pathUse` / `calcPathUse` = `catPathUse` d’enseignants.html, lecture seule) : nombre de classes et d’élèves dont le parcours ajoute ou retire l’activité, groupes de lettres de GS qui ont leur liste avec cette activité. Ils gardent la priorité et ne sont pas modifiés d’ici ; la fenêtre ⚙ le redit.

**Présentation compacte (23/12/2026, PR #622 publiée avec l’accord de Gabriel)** : une ligne par activité = titre, mention « À venir » ou « En veille » (elle manquait quand l’activité était rangée dans un module), ▶ sans le mot « Essayer » et ⚙ à droite du titre ; la phrase dessous (aussi pour `gs.doigts`, 62 phrases) ; « Dans » + module en petit lien souligné en bas de la carte.

**Bouton ❓ (23/12/2026, PR #623 publiée avec l’accord de Gabriel)** : la phrase et « Dans » + module sont repliés ; ❓ à droite de ▶ et ⚙ les déplie (`.cat-ix-fold`, `data-cat-ix-help`, `aria-expanded`). « ⚠️ Réglages particuliers » est rangé derrière ❓ lui aussi (choix de Gabriel) : un petit ⚠️ sur la roue ⚙ le signale (`cat-ix-warn`), et la fenêtre de la roue le rappelle.

**Couverture (77 lignes)** : 61 activités existantes ont leur phrase ; 60 ont « ▶ Essayer » ; 60 ont ⚙. Depuis le 23/12/2026 (PR #621 publiée avec l’accord de Gabriel), les trois dernières ont leur aperçu : « Évaluation de positionnement GS » (le vrai défi des 26 lettres, élève de démonstration sans progression), « Je connais l’ordre alphabétique » (la comptine, « Terminer l’aperçu » à la fin) et « Je révise mes lettres » (choix de l’écriture, série du premier palier) ; `ZooGS.previewSpecial` de gs-lecture.js v24, `etape.act` = `defi` / `comptine` de l’aperçu `gsetape`. Les 16 activités « À venir » (dont « Je reconnais un nombre sur les doigts », `gs.doigts`, ajoutée le 22/12/2026 à la demande de Gabriel : reconnaître d’un coup d’œil un nombre de 1 à 10 montré avec les mains, temps court sans stress ; à développer, rangée dans Apprendre la numération › À partir de la GS (trois paliers) et À partir du CP (0 à 5, 0 à 10) : acquis de fin de maternelle consolidé en début de CP d’après les repères eduscol, extraits lus seulement) et « Je place » (en veille) n’ont pas de commande. Maths : aperçu et réglages seulement pour les comptes qui ont le Zoo de Calcul (sinon la raison est écrite).

**« Je reconnais un nombre sur les doigts » disponible (25/12/2026, PR #630 publiée le 25/12/2026 avec l’accord de Gabriel (« ship it »), sans migration)** : `gs.doigts` n’est plus « À venir » : une seule ligne, ▶ avec le choix de l’étape (cinq de GS, quatre de CP, aperçus sans écriture), ⚙ qui renvoie à la progression de GS en maths (carte « Reconnaître un nombre sur les doigts »), dans les trois paliers de GS et les deux premiers du CP. Elle sort donc de la liste des activités « À venir ». Détail : [passation numération GS](../numeration-gs/avancement.md).

**Ce qui ne change pas** : aucun réglage nouveau, aucune donnée nouvelle, aucun moteur touché ; les fiches de module gardent leurs commandes. Un aperçu n’écrit rien (0 enregistrement de réglages, 0 requête d’écriture dans l’essai ; seules lectures : `get_voice_overrides`, `get_comprehension_exercises`, `get_vocabulary_corpora`, `lab_teacher_settings_get`).

**Limites.**
- Chromium seulement ; pas vérifié sur un vrai Safari / iPad.
- Les réglages généraux de la plupart des activités s’ouvrent dans leur éditeur existant (un clic de plus) : seuls J’associe, J’encode et Je décode ont leurs champs dans la fenêtre. Suite possible : champs directs pour J’entends le début / la fin (nombre de questions, erreurs) et les critères communs du calcul.
- Le signalement des réglages particuliers compte les parcours de classe et d’élève (activité ajoutée ou retirée) et les groupes de GS ; il ne lit pas les réglages par son (`paths.bySound`), par palier (`calcPaths.byStep`) ni les copies de réglages appliquées par l’administration à une classe.
- « J’ajoute des dizaines entières » et « J’ajoute des unités sans changer de dizaine » sont une seule étape du moteur (a8, qui mélange les deux).

**Essai** : `python3 tools/build_test_pages.py && node tools/test_catalogue_index.js` (6 contrôles : phrases et commandes, 60 aperçus ouverts et jouables sans écriture, présélection, roue, réglages particuliers, téléphone 375 × 667).

## « Je révise » dans le Catalogue (25/12/2026, à valider, rien de publié, sans migration)

- Registre : `lec.revision` garde son identifiant, son titre devient **« Je révise »** (l’ancien intitulé « Je révise mes lettres » est un
  alias du registre : aucun doublon, toujours 77 lignes dans l’index).
- Module « Je découvre les lettres · GS » : nouvelle étape « Réviser à la fin de chaque groupe », avant « Évaluer les trois écritures… ».
- Index : ❓ phrase, **▶ Essayer** (vraie série sur un élève de démonstration fictif, rien n’est écrit ; avant : « non essayable »),
  **⚙** = un vrai réglage, « Nombre de questions d’une série » de 4 à 12 (boutons − / +, `settings.gs.lecture.revise.q`, enregistrement
  habituel des réglages des lettres de GS).
- Liste d’un groupe sans réglage : « Je révise » y figure à la fin, avant l’évaluation (elle vient de `ZooGSCarte.DEFAULT`). Un groupe
  déjà réglé garde sa liste : on l’y ajoute par « + Ajouter une activité ».
- Détail : [passation « Je révise »](../parcours-gs/je-revise.md). Essai : `node tools/test_gs_revise.js` (partie 9).
