# Numération et premiers calculs en GS — passation

**État (25/12/2026)** : fait sur la branche `claude/quirky-hawking-fg8c4f`, **PR #630 en brouillon à valider, rien de publié, aucune migration**. Essais dans Chromium seulement (WebKit absent de l’environnement, aucun appareil réel). Profils et données fictifs uniquement.

Demande de Gabriel : « Mission Fable : numération et premiers calculs en GS » + consigne prioritaire sur les illustrations des mains (deux planches validées).

## 1. Ce qui change, en bref

1. **Nouvelle activité « 🖐️ Je reconnais un nombre sur les doigts »** (identifiant du registre `gs.doigts`, une seule entrée) : vraie activité autonome, en GS dans le parcours des nombres, au CP à ajouter par le « + » du parcours de maths.
2. **Dix images de mains** (1 à 10) tirées des deux planches validées, utilisées partout où le Zoo montre des doigts.
3. **Progression du calcul en GS consolidée** : un élève de GS ne reçoit plus un calcul écrit (3 + 2, 9 − 2) sur des nombres qu’il n’a pas encore construits.

## 2. Audit (avant, sur `main` après #628)

Outil : `node tools/audit_gs_maths.js` (profils fictifs, lit le code du dépôt ; `node tools/audit_gs_maths.js <dossier>` pour un autre dépôt).

| Constat | Détail |
|---|---|
| Parcours GS habituel | 23 étapes en 3 paliers (1 à 3, 1 à 5, 0 à 9) + « autant » : chiffres, ordre, compter, comparer, construire. **Aucun calcul écrit.** Progression saine : rien à retirer. |
| Trou | Aucune activité sur les doigts ni sur la reconnaissance rapide d’une petite quantité (tout passe par le comptage un à un d’animaux). `gs.doigts` était inscrite « À venir ». |
| Saut de difficulté avéré | Un élève de GS avec un parcours **réglé** (classe GS-CP, ou parcours à lui) contenant « additions » ou « soustractions » recevait « Additions jusqu’à 5 » dès le palier **1 à 3**, « Additions jusqu’à 10 » au palier **1 à 5**, « Soustractions jusqu’à 10 » avant d’avoir fini les nombres de 0 à 9, puis les calculs jusqu’à 99 sans jamais avoir rencontré ces nombres. Sur les 4 profils fictifs : **50 calculs écrits prématurés**. |
| Diagnostic et « −1 / +1 » | Cohérents avec les 3 paliers ; à préserver. |

## 3. Tableau avant / après

### Parcours GS habituel (aucun réglage)

| Palier | Avant (23 étapes) | Après (28 étapes) |
|---|---|---|
| 1 à 3 | chiffres ×2, ordre, compter ×2, comparer, construire | les mêmes + **doigts de 1 à 3** après « compter » |
| 1 à 5 | chiffres ×2, ordre, compter ×2, comparer, construire | les mêmes + **doigts de 1 à 5**, puis **« d’un coup d’œil »** |
| 0 à 9 | chiffres ×2, ordre ×2, compter ×2, comparer, construire | les mêmes + **doigts de 1 à 10**, puis **« d’un coup d’œil »** |
| « autant » | comparer « autant » | inchangé |
| Calcul écrit | aucun | aucun |

Les 23 étapes d’avant gardent leur identifiant, leur ordre et leurs réglages.

### Parcours réglé contenant des calculs (classe GS-CP, parcours d’un élève)

| Calcul | Avant | Après |
|---|---|---|
| Additions jusqu’à 5 | dès le palier 1 à 3 | après les nombres de GS jusqu’à **9** validés |
| Additions, soustractions, problèmes jusqu’à 10 | palier 1 à 5 ou 0 à 9, en même temps que les nombres | après **toutes** les étapes de nombres de GS du palier 0 à 9 |
| Calculs au-delà de 10 (jusqu’à 20, 29… 99) | proposés à la suite | **en attente** tant que l’élève n’a pas réussi les étapes « Écouter » du CP qui couvrent ces nombres (règle déjà appliquée au CP) |
| Calculs prématurés sur les 4 profils fictifs | 50 | **0** |

Rien n’est retiré du parcours de l’enseignant : les calculs restent dans la liste, ils **attendent** que les nombres soient construits (différenciation par la maîtrise, pas par l’âge). Un élève de GS qui a validé ses nombres les reçoit normalement.

**Règle exacte** (`gradeBands` de `calcul/engine.js`) : une étape est jouée si la boucle du palier où elle est rangée porte son activité.

- Activité du **parcours général** (classe ou élève) : ses étapes sont rangées au palier de GS dont les nombres couvrent les leurs (`gsBand` : 1 à 3, 1 à 5, puis 0 à 10, le zéro n’arrivant qu’au troisième). C’est là que l’enseignant les voit dans la fiche, et là qu’il peut les retirer.
- **Palier réglé à la main** dans la fiche (« ✏️ Modifier » un palier, pour un élève) : une activité que ce palier ajoute y reste, **exactement comme avant**. C’est le choix explicite de l’enseignant pour cet élève et ce palier ; l’éditeur lui montre le nom des étapes ajoutées. Les additions y attendent quand même la fin des nombres du palier.
- Modifier un palier ne change jamais les autres paliers.

## 4. L’activité « Je reconnais un nombre sur les doigts »

### Images

- Sources intactes : `tools/doigts/sources/Planche-A-1-2-3-4-5-7.png`, `Planche-B-6-8-9-10.png`.
- Fabrication : `python3 -I tools/doigts_images.py --ecrire` (sans option : vérifie que les images du dépôt sont bien celles du script ; `--planche fichier.png` : planche de contrôle) → `img/doigts/doigts-1.png` … `doigts-10.png` (fond transparent, 620 px de haut, PNG à palette). Chiffres et cadres des planches jamais visibles ; doigts et poignets entiers.
- Contrôle visuel fait : 1 = pouce ; 2 = pouce + index ; 3 = pouce, index, majeur ; 4 = index, majeur, annulaire, auriculaire (pouce replié) ; 5 = cinq doigts ; 6 à 10 = une main entière + le reste.
- Versions : `ZooDoigts.VER` (`?v=` des images) ; scripts `calcul/doigts.js?v=1`.

### Fichiers remplacés

| Endroit | Avant | Après |
|---|---|---|
| Aide « 🧩 Je m’aide » des additions jusqu’à 5 et « Pour arriver à 10 » (`hands()` de labo-calcul.html) | dessins au trait `img/mains/main-1.svg` à `main-5.svg` | `img/doigts/doigts-1.png` à `doigts-5.png` |
| 0 doigt | `img/mains/main-0.svg` | **gardé** (consigne : pour 0, conserver la représentation existante) |

`img/mains/main-1.svg` à `main-5.svg` ne sont plus appelés (laissés dans le dépôt). Aucune autre représentation de doigts n’existait dans le Zoo (vérifié par recherche dans tout le code) : rien d’autre à remplacer.

### Règles

- **Trois sortes de questions, une seule tâche à la fois**, par blocs dans une série de 10 :
  - « Combien de doigts ? » : des mains, l’élève touche le nombre (5 questions) ;
  - « Touche les mains qui montrent… » : le nombre est **dit** (enregistrement du Zoo), jamais écrit ; l’élève choisit entre des mains (3 questions) ;
  - « Touche le groupe où il y en a autant que de doigts. » : des mains, l’élève choisit une collection d’animaux (2 questions).
- **La réponse n’est jamais donnée en clair** : texte de remplacement des images neutre (« Des mains qui montrent des doigts levés », « Choix 1 »), consigne sans le nombre quand il faut le trouver.
- **Progression** : 1 à 3 → 1 à 5 → 1 à 5 « d’un coup d’œil » → 1 à 10 → 1 à 10 « d’un coup d’œil ».
- **« D’un coup d’œil »** : uniquement des questions « Combien de doigts ? » ; les mains se cachent après 2,5 s (1 à 5) ou 3,5 s (1 à 10). **Aucun chronomètre affiché** ; « 👀 Revoir » remontre les mains autant de fois que voulu, sans pénalité : compter reste possible, reconnaître devient plus rapide.
- **Erreur** : croix rouge, bonne réponse en vert, les mains et le nombre s’affichent avec la décomposition (« 5 et 3 »), la voix dit « Presque ! Regarde : cinq et trois, ça fait huit. ». Jamais de message négatif.
- **Aide après deux séries ratées** (règle GS existante) : un choix de moins, mains toujours visibles, pas de question « autant ».
- **Validation** : règle GS existante, **80 % sur deux séries de suite** (celles de « Compter une collection », voir limites).
- **Récompenses** : celles du parcours GS (une roue par série réussie, pas de pièce) ; rien si l’enseignant a coupé les récompenses.
- **Pas de rattrapage** : un élève déjà plus loin que le palier d’une étape de doigts ne la reçoit pas (elle est sautée, ni validée ni comptée) ; il reçoit celles de son palier en cours et des suivants. Aucun élève n’est remis en arrière, rien n’est effacé.
- **Parcours réglé** : l’activité n’est **jamais imposée** à un parcours personnalisé (classe ou élève) ; l’enseignant l’ajoute par le « + ».

### Où elle se trouve

- **Catalogue** › Apprendre la numération › À partir de la GS (les trois paliers) et début de CP (deux premiers paliers) ; index : une seule ligne, sans « À venir », avec ▶ (9 étapes à essayer : 5 de GS, 4 de CP, **sans rien écrire**), ⚙ (lien vers la progression de GS) et ❓.
- **Réglages** : Catalogue › ⚙ › « Progression de GS en maths » › carte « Reconnaître un nombre sur les doigts » : allumer / éteindre, nombre de questions, case « Ajouter les étapes d’un coup d’œil ». Éteinte = le parcours d’avant (23 étapes).
- **Élève** : dans « Ma mission », comme les autres étapes de GS ; aucun nouveau menu.
- **CP** : « + 🖐️ Je reconnais un nombre sur les doigts » dans Parcours des élèves (maths) : 4 étapes (1 à 5, 1 à 5 d’un coup d’œil, 1 à 10, 1 à 10 d’un coup d’œil), rangées avec les deux premiers paliers. Jamais dans le parcours habituel du CP.

### Données (aucune migration)

- GS : les étapes sont rangées par le serveur sous « compter » : clés `denombre-dg1`, `denombre-dg2`, `denombre-dg2f`, `denombre-dg3`, `denombre-dg3f` (le serveur n’accepte que les cinq familles existantes ; même procédé que les tables du CE1). Réglage `settings.gs.calcul.doigts = {on, questions, flash}`.
- CP : `addition:qg5`, `qg5f`, `qg10`, `qg10f` (`CalcEngine.wire`, lettre `g`), comme les activités du cahier.
- Code : `calcul/doigts.js` (`ZooDoigts` : images, écran, consignes), `gs-data.js` v19 (`COMPS`, `DG_RANGES`, `doigtsQs`, `calcSkips`, `calcLive`), `calcul/gs-calcul.js` v10, `calcul/engine.js` v28 (`XLEVELS.doigts`, `gsBand`), labo-calcul.html, `calcul/enseignant.js` v92, pedagogie.js v126, `catalogue-registre.js` v11, `catalogue-enseignant.js` v44.

## 5. Justification pédagogique

- **Construire le nombre avant de calculer** : en GS, l’élève stabilise les petites quantités, dénombre, associe quantité et écriture chiffrée, compare, compose et décompose. Le parcours habituel le fait déjà sans écriture symbolique ; il manquait la reconnaissance des configurations de doigts.
- **Les doigts comme collection-témoin** : toujours disponible, structurée par 5 (une main entière + le reste). Les images montrent 6 comme « 5 et 1 », 8 comme « 5 et 3 » : c’est une première décomposition, dite à l’oral dans l’explication, sans signe + ni =.
- **Du comptage à la reconnaissance** : d’abord les mains restent visibles (compter un à un est permis), puis l’étape « d’un coup d’œil » invite à reconnaître, sans chronomètre et avec « Revoir » libre. Compter n’est jamais pénalisé.
- **Trois regards sur le même nombre** : doigts → chiffre, nombre dit → doigts, doigts → collection. Une seule tâche par question.
- **Place dans le palier** : après « compter une collection » (l’élève sait dénombrer) et avant « comparer » et « construire ».
- **Calculs écrits** : ils ne sont ni interdits ni retirés en GS ; ils attendent que les nombres en jeu soient acquis. Un calcul sur des nombres inconnus n’apprend rien et met en échec.

## 6. Décisions prises (réversibles) et variante à confirmer

| Sujet | Choix fait | Autres variantes possibles |
|---|---|---|
| Calculs dans un parcours GS réglé | **Attendre par la maîtrise** : jusqu’à 10 après les nombres de GS ; au-delà après les « Écouter » du CP correspondants. **Confirmé par Gabriel le 25/12/2026** | A : garder comme avant (calculs dès le palier) ; C : aucun calcul écrit tant que l’élève est en GS |
| Palier réglé à la main (fiche › « Modifier ») | **Inchangé** : choix explicite de l’enseignant, étapes visibles dans l’éditeur | Y appliquer aussi l’attente (l’activité ajoutée au palier 1 à 3 ne serait jouée qu’au palier 0 à 9) |
| Parcours habituel | L’activité y entre d’office (28 étapes), sans rattrapage | La laisser éteinte par défaut (case « on » dans les réglages) |
| « D’un coup d’œil » | Allumé par défaut à partir de 1 à 5 ; case pour l’éteindre | — |
| Seuil | Celui de « compter » (80 %, 2 séries), non réglable à part | Demande une migration pour un seuil propre |

## 7. Limites connues

- **Chromium seulement** : pas de WebKit dans l’environnement, aucun iPhone / iPad réel (anciens iPad iOS 12 compris). Le code élève est vérifié lisible par Safari 12 (analyse ES2018), sans `gap`, `aspect-ratio`, `inset` ni `clamp`.
- **Voix** : les nouvelles consignes et les explications sont dites par la voix de l’appareil (pas d’enregistrement du Zoo) ; les nombres de la question « montre » en GS utilisent les enregistrements existants. À enregistrer si Gabriel le souhaite.
- **Seuil et séries** partagés avec « Compter une collection » (contrainte du serveur, sans migration).
- **Exercice donné en classe** (« Insérer un exercice » de maths) : l’activité des doigts n’y est pas proposée (liste fermée côté serveur, migration nécessaire). Elle se place dans le parcours.
- **Fiche de GS** : les séries de doigts sont comptées dans leur propre branche de la toile (« Doigts ») ; cette branche n’apparaît pas pour un élève qui n’a aucune étape de doigts à faire.
- Au CP, l’activité affiche le bouton « Suivant » après chaque réponse (moteur du cahier de maths) ; en GS elle enchaîne seule (moteur GS).
- « Je lis les cubes », « Je trouve le voisin » et « Je compare » d’un parcours GS réglé gardent leur place d’avant (après les nombres de GS de leur palier).

## 8. Recette

- `node tools/test_doigts_moteur.js` (8) : images, parcours à 28 étapes, séries (60 tirages × aide), pas de rattrapage, niveaux du CP, parcours réglés (4 profils fictifs), registre, consignes.
- `node tools/test_doigts.js` (7, `CAPTURES=dossier` pour les captures) : GS 1 à 3 (mission, démonstration, validation en deux séries, roue) ; erreurs, double toucher, série quittée, aide, 1 à 10 ; coup d’œil ; pas de rattrapage, parcours réglé, départ du positionnement, récompenses coupées ; CP ; 320 / 375 / 430 px et tablette ; enseignant (Catalogue, « Essayer » sans écriture, réglages, fiche, mode Simple).
- `node tools/audit_gs_maths.js` : audit des parcours (avant / après).
- Toutes les suites relancées sur `main` (après #628) puis sur la branche : `main` 72 réussies sur 85, branche 74 sur 87 (les deux nouvelles) ; **les 13 échecs sont les mêmes, avec les mêmes messages** (`test_contenu_echecs`, `test_traversee_du_pion`, `test_donner_hors_classe`, `test_plafond_hors_classe`, `test_gs_cahier` faute de l’outil `acorn` dans l’environnement, `test_gs_recette` T03, `test_intro`, `test_intro_eleve`, `test_lionceau`, `test_mascotte_saisons`, `test_safari_touch`, `test_modules_francais`, `test_recompenses_gs`). Aucun essai affaibli. Attendus mis à jour et commentés : `tools/test_catalogue.js` et sa référence (l’activité n’est plus « À venir »), `tools/test_gs.js` et `tools/test_gs_recette.js` T12 (ordre des activités et toile de GS avec les doigts).

## 9. Captures

Dans `docs/numeration-gs/captures/` :

- `01-dix-mains.png` : planche de contrôle des dix images ;
- `02-questions-1-3-4-6-8-9-10.png` : questions réelles pour 1, 3, 4, 6, 8, 9, 10 (375 px) ;
- `03-trois-questions-et-erreurs-375.png` : « montre », « autant », explication après une erreur ;
- `04-coup-doeil-430.png` : mains visibles puis cachées ;
- `05-telephone-320.png`, `06-telephone-430.png`, `07-tablette.png` ;
- `08-cp-375.png` : l’activité au CP ;
- `09-catalogue.png`, `10-catalogue-apercu-et-roue.png`, `11-reglages-gs.png` ;
- `12-aide-avant-apres.png` : aide « Je m’aide » avant (dessins au trait) et après (nouvelles mains, 0 gardé) ;
- `13-mission-gs.png`.

## 10. Reste à faire

- Accord de Gabriel avant toute fusion.
- Essai sur une vraie tablette (iPad ancien compris).
- Selon son choix : enregistrer les consignes, proposer l’activité en exercice donné (migration), seuil propre (migration).
