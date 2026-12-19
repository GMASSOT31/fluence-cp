# Activités du cahier de maths — passation (19/12/2026)

Trois activités nouvelles du Zoo de Calcul, demandées par Gabriel : **🧊 Je lis les cubes**, **👫 Je trouve le voisin**, **🔟 Je décompose**.
PR à valider, rien de publié, **aucune migration**. Lot suivant du lot GS (#582).

## Ce que voit l’élève

- **🧊 Je lis les cubes** : une quantité dessinée ; l’élève écrit le nombre au pavé numérique (chiffres, « ⌫ Effacer », « ✓ Valider »).
  Jusqu’à 10 : des cubes seuls, par rangées de cinq. Au-delà : des **barres de dix** (dix cubes collés, debout, dans un cadre) et les cubes seuls à droite, séparés les uns des autres. La différence barre / cube se voit sans la couleur (collé / séparé, gauche / droite).
- **👫 Je trouve le voisin** : deux cases côte à côte dans l’ordre des nombres ; la case vide est à gauche (« juste avant ») ou à droite (« juste après »), le mot est écrit sous la case et dans la consigne. Le nombre s’écrit dans la case, au pavé numérique.
- **🔟 Je décompose** : le nombre, puis six écritures à cocher. Exactement deux sont justes : dizaines + unités (`40 + 5`) et dix répété + unités (`10 + 10 + 10 + 10 + 5`). « Valider » ne s’allume qu’avec deux écritures choisies ; une troisième n’est pas prise (message). Après validation : « ✓ juste » / « ✗ faux » écrits sur les cases.
- Dans les trois : consigne écrite et lue (🔊 pour réécouter), une réponse par question, la correction est écrite et dite, puis « Suivant ▶ ». Série = le nombre de questions et le seuil de la classe (comme l’addition : 10 questions, 80 % par défaut). Éclosion, étoiles, roue, pièces : comme les autres étapes.

## Étapes (calcul/engine.js, `CalcEngine.XLEVELS`)

Une étape par **domaine de nombres** (celui d’un palier d’« Écouter »), rangée dans le palier de ses nombres (`xPalier`, même règle que « Je compare » et « Je place ») : l’activité suit donc l’étape de maths en cours de l’élève, sans progression parallèle.

| Domaine | Cubes | Voisin | Décompose |
|---|---|---|---|
| 0–5, 0–10 | `qc5` (1 à 5), `qc10` (1 à 10), cubes seuls | `qv5`, `qv10` | — |
| 11–16, 17–20 | `qc16`, `qc20`, avec barres | `qv16`, `qv20` | — |
| 20–29 … 90–99 | `qc29` … `qc99` | `qv29` … `qv99` | `qd29` (21 à 29) … `qd99` (91 à 99) |

12 étapes de cubes, 12 de voisin, 8 de décompositions ; un animal par étape. Les paliers de révision (20–59, « 13 ou 30 ? », jusqu’à 99, jusqu’à 100) n’ont pas d’étape à eux.

## Choix faits (à confirmer par Gabriel)

1. **Image de référence des cubes : non retrouvée, donc non vue.** Le dessin suit seulement la consigne écrite (unités en cubes, dizaines en barres de 10, simple et lisible). Si l’image montre autre chose (plaques, couleurs, disposition), seul `cubesSvg` de `calcul/cahier-maths.js` et quatre lignes de style (`.cm-ten`, `.cm-unit`, `.cm-barbox`) sont à reprendre ; les deux autres activités n’en dépendent pas.
2. **Cubes** : jamais « zéro cube » (rien à montrer). Dans le domaine 0–10, dix se montre en dix cubes seuls (le domaine ne demande pas encore la dizaine) ; à partir de 11, la barre.
3. **Voisin, bornes** : le nombre montré est dans le domaine de l’étape ; la réponse ne sort jamais des nombres connus à cette étape (de 0 au plus grand nombre de l’étape). Donc jamais « juste avant 0 », jamais « juste après » le plus grand nombre de l’étape (après 39 → 40, pas encore vu) ; « juste avant 30 » (29) est demandé, 29 étant un nombre des étapes d’avant. Chaque série contient les passages de dizaine de son domaine (ex. 30 → 29 ; 9 → 10 et 10 → 9 ; 19 → 20 et 20 → 19).
4. **Décompose, nombres utilisés** : seulement de 21 à 99 sans les dizaines entières. En dessous de 20, « 10 + 5 » serait les deux écritures à la fois ; une dizaine entière (30, 40…) n’a pas d’unités : rien n’est fabriqué (ni « 40 + 0 », ni deuxième réponse inventée). Aucune étape avant le palier 20–29.
5. **Décompose, distracteurs** : écritures fausses de même forme (deux courtes, deux longues en général), jamais de même somme, jamais les mêmes termes dans un autre ordre (« 5 + 40 » n’est jamais proposé). Les deux bonnes cases changent de place d’une question à l’autre.
6. **Nom interne** `dizaines` pour « Je décompose » (le français a déjà une activité `decomp` « Je décompose » un mot) ; l’élève et l’enseignant lisent « Je décompose ».

## Où l’enseignant les trouve (mécanismes existants)

- **Jamais dans un parcours par défaut** (CP, GS, CE1). Ma classe › « ➕ Pilotage du parcours MATH » : trois boutons « + » de plus dans « Activités à ajouter » ; classe ou élève, déplacer, retirer, « Voir comme un élève », toucher la carte pour voir ses étapes et « ▶ Essayer l’exercice ».
- Fiche élève › « 🧭 Changer son parcours » (maths) et « ✏️ Modifier » d’un palier (CP, GS, CE1) : mêmes boutons (même éditeur ; non rejoués un par un dans la recette).
- Fiche élève › « 🏠 Hors classe » › Maths : les trois activités avec leurs étapes.
- Fiche élève, carte Maths : ronds 🧊 👫 🔟 à leur palier, détail (réussie, essais, du premier coup).
- Non proposé : « 🎯 Insérer un exercice de maths » (le serveur n’y accepte qu’une liste fixe d’étapes ; il faudrait une migration).

## Technique

- `calcul/cahier-maths.js` (`window.CalcCahier`, ES5, v1) : questions (`build`, `cubesPool`, `voisinPool`, `decompQuestion`, `check`, `ask`, `fix`) et écrans (`render`, `cubesSvg`, pavé `keypad`). `labo-calcul.html` : `cmStart`, `cmQuestion`, styles `.cm-*`.
- `calcul/engine.js` v24 : `PATH_EXTRA` + `cubes`, `voisin`, `dizaines` ; `CAHIER_ACTS`, `cahierLevels` ; **le serveur range ces étapes sous « addition »** (comme les tables « x… ») : `wire()` / `unwire()` / `clientKey()`, identifiants `qc…`, `qv…`, `qd…` (aucune étape d’addition ne commence par « q »). Progression lue sous `voisin:qv5` côté navigateur, écrite `addition:qv5` côté serveur. Réussite = seuil de la classe, 20 questions au plus (règles du serveur pour l’addition).
- Enseignant : `calcul/enseignant.js` v87 (noms, catalogue hors classe par `E.wire`), `enseignants.html` (`calcPathsClean` accepte les trois activités), `labo-switch.js`.
- Rien n’est écrit ailleurs : pas de nouveau réglage, pas de nouvelle clé de progression, parcours et réussites existants inchangés.

## Essais

- `node tools/test_cahier_maths_moteur.js` : règles pures (37 574 contrôles) : toutes les étapes, bornes du voisin, passages de dizaine, 4 320 questions de décomposition (six choix distincts, deux justes, aucune même somme, aucun même ordre), places variées, rangement serveur, parcours par défaut inchangé.
- `python3 tools/build_test_pages.py && node tools/test_cahier_maths.js` : 59 contrôles au vrai point d’entrée, élèves et enseignant fictifs : mission habituelle inchangée ; séries jouées au doigt jusqu’au bilan ; ce que le serveur reçoit ; échec = étape reproposée ; aperçu sans compte ; GS et CE1 ; hors classe (attribué par le vrai formulaire, joué par l’élève) ; téléphone 375 × 667 ; sans `PointerEvent` ; Pilotage du parcours MATH et « ▶ Essayer l’exercice ».

## Limites et non vérifié

- **Aucun essai sur une vraie tablette ni un vrai iPad** (ancien iPad seulement simulé : syntaxe ES5 / ES2018, pas de `PointerEvent`, styles sans `gap`).
- Image de référence des cubes non vue (voir choix 1).
- Non essayés avec ces activités : « ▶️ Simuler » de la fiche élève et « ✏️ Modifier » d’un seul palier (ils passent par les mêmes registres que « Je compare », dont les essais existants passent toujours).
- La voix dit la consigne avec les nombres en chiffres (voix de l’appareil, comme « Je place ») ; prononciation non écoutée sur un appareil.
- Sur téléphone 375 × 667, « Je décompose » des grandes dizaines (70 à 99) demande de faire défiler pour atteindre « Valider » ; sur tablette tout tient à l’écran.
- GS et CE1 : les étapes se rangent dans les paliers du niveau par la règle existante (`xPalier`, comme « Je compare ») ; l’accueil a été vérifié, pas une série complète dans ces niveaux.
- Le serveur ne distingue pas ces étapes d’une addition : « Insérer un exercice de maths » ne peut pas les donner, et une statistique serveur par activité les compterait avec l’addition (aucune n’existe aujourd’hui côté enseignant : la fiche les relit sous leur vrai nom).
- Seuil et nombre de questions : ceux de la classe, pas de réglage propre à ces activités.

## Non-régression (19/12/2026)

Les 52 essais `tools/test_*.js` du dépôt ont été relancés sur cette branche : tous passent, sauf deux qui échouent de la même façon sur `main` sans ce lot (`test_gs_recette` : T03 et « Script » ; `test_intro_eleve` : attente de l’accueil dans cet environnement). `python3 tools/check_syntax.py` : OK.
