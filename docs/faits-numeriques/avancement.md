# Faits numériques — passation

**État au 27/12/2026 : PR #635 en brouillon à valider. Rien n’est publié, aucune migration, aucune écriture en base, aucun élève réel.**
Essais sur faux serveurs et comptes fictifs, dans Chromium seulement (aucun vrai iPhone, iPad ni Safari).

Le cahier et la maquette validés sont sur une page ChatGPT que cet environnement ne peut pas ouvrir (adresse refusée par le réseau).
Le travail suit donc le texte du cahier recopié dans la demande ; la maquette elle-même n’a pas été vue. C’est la première limite à lever à la relecture.

## Ce qui existe

Trois activités du registre deviennent jouables (elles étaient « À venir ») : **Compléments à 10** (`cal.complements`), **Doubles** (`cal.doubles`), **Moitiés des nombres pairs** (`cal.moities`). Le module « Apprendre des faits numériques » du Catalogue n’est plus « À venir ». Les autres familles du référentiel (additions 0–10, multiples de 25, décompositions de 60, fractions, décimaux, équivalences, moitiés des impairs, pourcentages) sont **affichées « À venir », sans moteur** ; les tables de multiplication **renvoient à l’activité existante** (`cal.mult`), rien n’est recopié.

| Qui | Chemin | Ce qu’on y fait |
|---|---|---|
| Enseignant, Simple | « + Élève » ou fiche › niveau **CE1, CE2, CM1, CM2** › Maths › « Apprendre des faits numériques » | Attribution seule ou avec d’autres apprentissages ; l’élève commence par le positionnement. Fermé en GS et au CP (« À partir du CE1 »). |
| Enseignant, Expert | Catalogue › Maths › Apprendre des faits numériques › « ⚙️ Régler les faits numériques » (ou ⚙ d’une des trois activités dans l’index) | Pour qui (toutes les classes ou une classe), attribution dans le parcours, plage, familles, **chaque fait retirable et réactivable**, ordre, séries, récompenses, référentiel du CP à la 6e, « ▶ Essayer ». |
| Enseignant, Expert | Pilotage › fiche d’un élève (CP, CE1…) › carte « 🫧 Faits numériques » | Mettre dans son parcours, **donner un exercice ponctuel**, refaire le positionnement, niveau des faits (CP en remédiation compris), bilan et décision, suivi par famille, faits fragiles, repère de fluence. |
| Élève | Zoo de Calcul (porte Maths) | Positionnement (même écran que les autres tests de départ), puis « 🫧 Ma mission : les faits numériques ». |

### Côté élève

1. **Découverte** la première fois de chaque famille : un exemple animé, dit à voix haute (« 3 et 7, ça fait 10 »), puis « ▶ À moi ! ».
2. **Bulles à associer** : un nombre au centre, quatre bulles, on touche celle qui va avec. Consigne réécoutable (🔊), aide ❓.
3. **Bonne réponse** : la bulle s’allume, question suivante toute seule. **Erreur** : « Pas encore. Regarde, puis essaie encore. », l’aide s’affiche (boîte de dix, points à regrouper ou à partager), la mauvaise bulle se grise ; à la deuxième erreur la bonne bulle est montrée. **Seule la première réponse compte.**
4. **Fin de série** : étoiles (une par série réussie), « À revoir » (les faits ratés), bouton unique vers la suite. Roue avant le bilan, comme pour les autres étapes de calcul.

### Étapes (unités)

Sept étapes, rangées par le serveur sous « addition » (`addition:fc1`, `fd1`…), **sans migration** : `lab_student_submit_round` accepte déjà n’importe quelle étape d’addition.

| Étape | Palier | Faits |
|---|---|---|
| `fc1` | CP | Les paires qui font 10 (0+10 … 5+5 ; les deux sens = un seul fait) |
| `fd1` / `fm1` | CP | Doubles de 1 à 10, de 20, 30, 40, 50 · moitiés des pairs de 2 à 20, de 40, 60, 80, 100 |
| `fd2` / `fm2` | CE1 | Doubles de 11 à 15, de 25, 35, 45, 100, 150, 200, 250, 300, 500 · moitiés de 22 à 30, de 50, 70, 90, 200, 300, 400, 500, 600, 1 000 |
| `fd3` / `fm3` | CE2 | Doubles de 16 à 19, de 60, 75, 400, 600 · moitiés de 32 à 38, de 120, 150, 800, 1 200 (20 et 40 sont déjà appris avant) |

Chaque palier ne contient que les faits **nouveaux** : les faits d’avant ne sont pas comptés deux fois. Au CM1 et au CM2, l’élève consolide les étapes du CE2 (les familles propres au cycle 3 sont « À venir »).

## Règles

- **Ordre partiel.** Dans un palier, l’élève est libre : le Zoo propose une étape, les autres familles restent à portée (petites pastilles). Le palier suivant d’une famille s’ouvre après **une** série réussie du palier d’avant (pas de maîtrise exhaustive exigée). Une famille n’est proposée que si sa notion de support est comprise : addition → compléments et doubles (toujours) ; **partage en deux** → moitiés : acquis d’office à partir du CE1, sinon dès qu’une série de doubles est réussie, si le positionnement trouve les moitiés acquises, ou si l’enseignant coche « Sait partager en deux » dans la fiche.
- **Série** : 8 questions par défaut (5 à 12), réussie au **seuil commun du calcul** (80 % de premières réponses justes), jugée par le serveur. Fragiles d’abord (la moitié de la série au plus), puis jamais vus, puis les plus anciens.
- **Validation** : **2 séries réussies distinctes** par étape (1 à 3). Le positionnement ne compte jamais comme une série.
- **Révisions espacées** d’une étape validée : 4 jours, 8 jours, un mois (rythme du vocabulaire du Zoo).
- **Fait fragile** : raté à son dernier essai, ou raté au moins deux fois sur ses quatre derniers essais (premières réponses seulement).
- **Fluence** : la fiche affiche le rythme de la dernière série réussie à côté du repère (CP 8 par minute ; CE1 12 ; CE2 15). C’est un repère, jamais une condition de réussite ; aucun chronomètre n’est montré à l’élève.
- **Attribution.** Simple : apprentissage « faits ». Expert, ponctuelle : un exercice donné dans la fiche (passe en tête de la mission jusqu’à une série réussie). Expert, parcours : pour tous, une classe ou un élève ; les faits gardent **leur propre progression à côté de la mission** : une série par jour avant la mission, puis une petite porte « Mes faits numériques ».
- **Récompenses** : comme les autres étapes de calcul (pièces à chaque série réussie, roue à la première puis à la deuxième réussite d’une étape, calculées par le serveur). Rien en mode Maison ni hors classe (les faits n’y sont pas proposés). Récompenses du Zoo coupées : ni roue ni pièce annoncée. Case « Pièces et roue pour les faits » décochée : la série n’est pas envoyée au serveur, la réussite est gardée dans la mémoire des faits.
- **Sauvegarde** : mémoire `progress.faits` (Lecture et Calcul la transportent), copie locale `zoo_faits:<élève>` reprise si la page est quittée avant l’envoi.

## Positionnement

Le moteur et l’écran existants sont réutilisés : `placement.js` (`ZooPlace`) reçoit un **mode par famille** (`famStart`, `famNext`, `famAnswer`, `famStop`, `famResult`) à côté du mode par échelle, inchangé ; l’écran est celui de `labo-calcul.html` (`plHome`, `plQuestion`, `plEnd`), le résultat est rangé au même endroit que les autres (`progress.place.faits`), et l’enseignant le traite avec le même vocabulaire (« À confirmer », « −1 / +1 »).

- Proposé d’office seulement en Simple (dès le CE1), ou quand l’enseignant demande « 🔁 Refaire le positionnement ».
- Pour chaque famille pertinente : l’étape la plus haute de la plage de l’élève, **4 questions** (2 à 6), premier essai, sans aide, « Je ne sais pas » possible, ni étoile, ni pièce, ni série comptée.
- **Acquise** à partir de 3 justes sur 4, sinon **fragile**. Fragile → **remontée ciblée** : le palier d’avant de cette famille est testé. Tout acquis → un coup de sonde au palier suivant.
- **Bilan sans moyenne** : une ligne par famille, une pastille par palier testé. Proposition **maintenir / monter / descendre** avec sa justification. Rien n’est appliqué : l’enseignant confirme ou choisit autre chose.
- La décision ne règle **que le niveau des faits** de l’élève (`settings.faits.students[id].lv`) et un **plan personnalisé** (les étapes fragiles, proposées d’abord). Son niveau de classe, ses parcours et ses autres apprentissages ne bougent pas. Un élève de CE1 ou plus peut ainsi revenir au CP **en remédiation** sans que le CP soit proposé au départ en Simple.
- Réévaluer : « Refaire le positionnement » dans la fiche.

## Données (sans migration)

- `teacher_zoo_settings.settings.faits = { gen, classes: {id}, students: {id} }` (`window.pedaFaits`, nettoyé par `ZooFaits.clean`). Par portée : `on`, `fam{famille: false|true}`, `off{fait: 1}`, `lv`, `order` (`libre` | `fixe`), `ord`, `n`, `need`, `diag`, `reward`. Élève seulement : `given{u, ts}`, `notions{partage}`, `redo`, `dec{ts, what, lv, res}`, `plan[]`. Élève › classe › général.
- `settings.simple.goals[id].faits`, `settings.simple.level[id]` = `ce2`, `cm1`, `cm2` en plus.
- `student_progress.progress.faits = { v, intro, u{étape: r, ok, t, okT, rev, due, rate, diag}, f{fait: n, ok, h, t}, given, day, dn }` ; `progress.place.faits = { res: { id, lv, prop, fam{étape: n, ok, dk, st}, sure, q, ts } }`.
- Serveur : séries `addition:<étape>` par `lab_student_submit_round`, inchangé.

## Fichiers

`calcul/faits.js` (`ZooFaits`, règles pures, ES5), `calcul/faits-jeu.js` (`ZooFaitsJeu`, écrans élève, ES5), `calcul/faits.css`, `calcul/faits-enseignant.js` (`ZooFaitsTeacher` : page de réglages, carte de la fiche, bilan), `calcul/faits-enseignant.css`, `placement.js` v2 (mode par famille), `calcul/engine.js` v29, `labo-calcul.html`, `zoo-connecte.html` (transport de `faits`, porte Maths), `catalogue-registre.js` v12, `catalogue-enseignant.js` v45, `mode-simple.js` v8, `mode-simple.css` v4, `pedagogie.js` v127, `enseignants.html`, `labo-switch.js`.

## Essais

```
python3 tools/build_test_pages.py
node tools/test_faits_moteur.js        # 6 parties : référentiel, ordre partiel, séries, validation, révisions, bilan
node tools/test_faits.js               # 10 : point d’entrée élève (CAPTURES=dossier pour les images)
node tools/test_faits_enseignant.js    # 7 : Catalogue, réglages, Simple, positionnement, fiche Expert, téléphone
node tools/test_placement_moteur.js    # mode par échelle inchangé + mode par famille
```

Captures : [captures/](captures/) (téléphone 375 × 667, tablette 1024 × 768, ordinateur).

### Recette demandée par le cahier

| Point | Vérifié par | Résultat |
|---|---|---|
| Parcours Simple (CE1 à CM2, seul ou avec d’autres apprentissages) | `test_faits_enseignant` 4, `test_faits` 1–5 | ✅ |
| Parcours Expert (Catalogue, roue crantée, fiche) | `test_faits_enseignant` 1–3, 6 | ✅ |
| Autorisation ciblée : pas de CP au départ en Simple, CP en Expert et en remédiation | `test_faits_enseignant` 4–6, `test_faits` 8 | ✅ |
| Positionnement existant réutilisé | `test_faits` 1, 6 ; `test_placement_moteur` | ✅ |
| Exactitude par famille (référentiel) | `test_faits_moteur` | ✅ |
| Tables non dupliquées | `test_catalogue`, `test_faits_enseignant` 1 | ✅ |
| Réussite, échec, remédiation, maintenir, monter, descendre | `test_faits` 4–6, `test_faits_enseignant` 5 | ✅ |
| Attribution, réglages, banque de faits | `test_faits_enseignant` 2, 6 | ✅ |
| Récompenses, gel, première réponse, sauvegarde | `test_faits` 3–5, 7, 9 | ✅ |
| Téléphone et tablette | `test_faits` 10, `test_faits_enseignant` 7 | ✅ (Chromium) |
| Ancien Safari | syntaxe ES5 / ES2018 et styles sans `gap`, `inset`, `clamp`, `aspect-ratio` contrôlés | ⚠️ aucun appareil réel |

### Charte des activités

| Point de la charte | État |
|---|---|
| Comprendre sans lire, consigne réécoutable | ✅ en Chromium (voix de l’appareil). ⚠️ Non vérifié sur Safari iPad : départ de la voix au geste de lancement. |
| Bonne réponse = retour visible puis une seule transition ; erreur = nouvel essai | ✅ |
| Réussite validée = gain prévu ; rien en Maison ni récompenses gelées ; pas de roue sur série ratée | ✅ |
| Attribution ponctuelle **et** par parcours ; niveaux pris en charge | ✅ ponctuelle (fiche) et parcours (général, classe, élève, Simple). ⚠️ Le parcours n’est pas une tuile de l’éditeur visuel « Changer son parcours » : voir décisions. |
| Modifier le contenu, le retrouver chez l’élève, rétablir | ✅ faits retirés / remis, familles, plage ; pas de fait inventé par l’enseignant (le référentiel fait foi). |
| Comptes fictifs seulement | ✅ |

## Décisions à confirmer

| # | Sujet | Choix fait | Autre possibilité |
|---|---|---|---|
| 1 | Sigle « FESE » du cahier | Introuvable dans le dépôt : rien n’a été construit sous ce nom. | Me dire ce qu’il désigne. |
| 2 | Questions par famille au positionnement | 4 (réglable 2 à 6), acquise à 3 sur 4. | Autre seuil. |
| 3 | Validation d’une étape | 2 séries réussies à 80 % (seuil commun du calcul), sans délai imposé entre les deux. | Exiger deux jours différents. |
| 4 | Révisions espacées | 4 jours, 8 jours, un mois (comme le vocabulaire). | Autre rythme. |
| 5 | Notion « partage en deux » | D’office dès le CE1 ; au CP : série de doubles réussie, positionnement, ou case de l’enseignant. | Toujours demander à l’enseignant. |
| 6 | Faits dans le parcours | Une série par jour avant la mission, puis porte libre ; progression à part de la mission. | En faire une tuile de l’éditeur de parcours (plus lourd, touche les mêmes fichiers que #634). |
| 7 | Récompenses des faits coupées | La série n’est pas envoyée au serveur (aucune pièce possible) ; la réussite reste dans la mémoire des faits, pas dans le journal des séries. | Une migration pour une série « sans gain ». |
| 8 | Mode Maison, hors classe, GS | Faits non proposés. | Les ouvrir à la maison (sans gain). |
| 9 | Niveaux Simple CE2, CM1, CM2 | Ajoutés ; seuls les faits y sont proposés (lettres, lecture, nombres, calcul s’arrêtent au CE1). 6e : dans le référentiel et la plage Expert, pas en Simple. | Ajouter la 6e en Simple. |
| 10 | « −1 / +1 » des faits en Simple | Change le palier des faits (CP à 6e), pas le niveau de l’élève. | Passer une étape, comme en maths. |
| 11 | CM1, CM2 | Consolidation des étapes du CE2 ; familles du cycle 3 affichées « À venir ». | Lot suivant : fractions et décimaux. |
| 12 | Additions 0–10 (A + B, terme manquant) | Affichées « À venir » : le cahier limite le moteur à trois activités. Les compléments à 10 en sont le sous-ensemble déjà jouable. | Lot suivant. |
| 13 | Écriture des doubles | « double de 7 : 14 », jamais « 2 × 7 » (pas de multiplication supposée au CP). | — |
| 14 | Mode par famille ajouté à `placement.js` | Même moteur, même écran, même rangement ; le mode par échelle n’est pas touché. | — |

## Limites

- Maquette non vue (page inaccessible) ; habillage fait avec les composants existants du Zoo.
- Chromium seulement : aucun vrai iPhone, iPad, ni Safari ; la voix au lancement et l’ancien iPad (iOS 12) restent à essayer.
- Aucune table de multiplication ni famille du cycle 3 jouable ici (voulu).
- L’exercice ponctuel de faits ne passe pas par « 🎯 Insérer un exercice » (table serveur limitée aux étapes connues : il faudrait une migration) ; il est donné depuis la carte « Faits numériques » de la fiche.
- Les séries de faits ne sont pas comptées dans « Séries sur 7 jours » de la carte Maths (comme les activités du cahier de maths) ; la carte « Faits numériques » de la fiche les détaille.
- Rien n’est publié : `main`, la base et la production sont intacts.

## Conflits attendus avec la PR #634 (Homophones, non fusionnée, non touchée)

Simulation faite le 27/12/2026 dans une copie jetable (le correctif de #634 tel que lu ce jour-là, posé sur cette branche ; #634 n’a pas été touchée) :

- **Conflits à régler à la main (6 fichiers)** : `CLAUDE.md`, `catalogue-enseignant.js`, `enseignants.html` (scripts chargés et numéros de version), `mode-simple.js` (niveaux CE2, CM1, CM2 et liste des apprentissages : mêmes identifiants et mêmes noms des deux côtés, choisis pour que la réunion soit simple), `tools/README.md`, `zoo-connecte.html`.
- **Réunis sans conflit** : `catalogue-registre.js`, `labo-calcul.html`, `mode-simple.css`, `pedagogie.js`, `tools/test_catalogue.js`, `tools/build_test_pages.py`.
- À surveiller même sans conflit : les décomptes de `tools/test_catalogue.js` et la référence `tools/fixtures/catalogue-reference.json` (modifiée ici pour le module « faits » seulement), à relancer après la réunion.

La seconde des deux PR fusionnée devra reprendre `main` : garder les deux ajouts, un seul jeu de niveaux, les numéros de version les plus hauts, puis relancer `test_catalogue`, `test_mode_simple`, `test_faits_enseignant` et les essais des homophones.
