# Moteur commun des progressions indépendantes (lot 1)

État au 18/12/2026. **Brouillon à valider** : rien n’est fusionné ni publié, aucune migration, aucune écriture en base, élèves fictifs et faux serveurs seulement.
Recette du cahier : [recette.md](recette.md) (reprise telle quelle du brouillon #567, aucune assertion modifiée).

## En une phrase

Une activité qui a **sa propre progression** (les 48 séries de « J’infère », les 67 étapes des tables) peut être posée dans la boucle d’un parcours (à chaque son en français, à chaque palier en maths). À chaque passage, l’élève en fait un petit nombre (le **quota par passage**), toujours **à la suite de là où il en est**, et quand le reste du parcours est fini elle **continue seule** (« ⭐ À poursuivre »).

## Ce que voit l’enseignant

| Où | Quoi |
|---|---|
| Créer une classe | « Modèle de parcours » : le parcours habituel du Zoo (prêt à l’emploi) ou « Comme ma classe … » (copie du parcours français, GS et maths et des quotas de la classe ; jamais les exceptions des élèves) |
| Pédagogie › Parcours des élèves (français) | quand « J’infère » est dans la boucle : « 🧠 J’infère, à chaque son : 1 à 4 séries » pour la classe (ou pour l’élève choisi) |
| Fiche élève › une étape › ✏️ Modifier | sur la carte « J’infère » (français) ou « Multiplication » (maths, élève de CP qui a les tables) : « 📊 12 séries réussies sur 48 · reprend à la série 13 », le quota de l’élève, « ↩ Comme la classe » ; l’aperçu écrit « 2 séries à terminer à ce passage » |
| Fiche élève › ▶️ Simuler | la vraie page de l’élève, pas à pas : mêmes boutons, « série 1 sur 2 », puis « ⭐ À poursuivre » ; rien n’est écrit |
| Fiche élève › 🧭 Changer son parcours (maths) d’un élève de **CP** | « + ✖️ Tables de multiplication (en parallèle) » : pour cet élève seulement |
| Ma classe, tuile de l’élève | « à poursuivre : 🧠 J’infère (série 13 sur 48) » quand ses sons sont finis |

## Ce que voit l’élève

- Ma mission : le bouton habituel de l’activité, avec « série 1 sur 3 » quand le quota dépasse 1.
- Tous les sons (ou tous les paliers) faits, il reste des histoires ou des tables : « ⭐ À poursuivre », une série à la fois. « Je lis » n’est jamais relancé.
- Récompenses inchangées : une série de « J’infère » réussie (au moins la moitié juste) = 2 pièces et un tour de roue ; une série de tables = règles du Zoo de Calcul.

## Règles (déterministes, dans le navigateur)

- **Quota** : élève › classe › 1, de 1 à 4. Un nombre d’exercices **terminés**, pas de réussites (une série ratée de « J’infère » compte, comme avant ; une étape de tables se rejoue jusqu’à réussite, comme avant).
- **Passage** : le compteur est gardé (rechargement compris) ; quota atteint ou plus rien à proposer = passage fait, jamais reproposé. Quota baissé en cours de passage : rien n’est repris.
- **Pas de remise à zéro** : la progression propre (réponses de « J’infère », étapes et mémoire des tables, puzzle) n’est jamais réécrite par la mission ni par un changement de parcours. Retirer puis remettre l’activité : elle revient à partir du son ou du palier en cours, à la série suivante.
- **Pas de rattrapage** : une activité ajoutée ne s’applique pas aux sons / paliers déjà faits.
- **Données anciennes** : aucun champ nouveau n’est exigé. La carte de « J’infère » est reconstruite à partir des réponses déjà enregistrées ; une mémoire des tables sans suivi reste telle quelle.
- **Tables pour un élève de CP** : seulement si elles sont dans **son** parcours (le bloc des tables du parcours d’une classe reste ignoré pour un CP, comme avant). Elles ne comptent ni dans le total ni dans l’attendu du CP (carte à part). Tables proposées : celles choisies dans Progressions › CE1.

## Données (aucune migration)

| Donnée | Où | Forme |
|---|---|---|
| quota français | `settings.paths.perPass` | `{classes:{id:{infer:n}}, students:{id:{infer:n}}}` |
| quota maths | `settings.calcPaths.perPass` | idem avec `mult` |
| passages « J’infère » | `progress.infer` | `pass:{son:n}` (en cours), `loop:{son:true}` (fait, existait déjà), suite : clé `cp:+:N` |
| passages des tables | `progress.mult.pp` (avec la mémoire des tables) | `{on, from, pass:{palier:n}, loop:{palier:true}}` |

`student_get_teacher_settings` transmet déjà tout le JSON des réglages ; `progress` est un JSON libre. Le serveur range une série de tables d’un élève de CP comme pour un CE1 (`addition:x…`).

## Code

- `progressions.js` (`window.ZooProg`, ES5, lisible par Node) : `quotaOf / quotaFor / quotaSet`, `passState / passAdd`, `cardClean`, `countText`, `resumeText`, `suite`.
- Français : `inferences.js` (`card`, `progressClean` garde `pass`), `zoo-connecte.html` (`passQuota`, `inferPass`, `suiteNow`, `missionBase` › `out.suite`, `ZooSim.cards`, `saveNow`), `gs-carte.js` (compteurs réussies / écoutées).
- Maths : `calcul/engine.js` v23 (`pathFor` › `cpMult`, `per` ; `pathSteps` ; `mission` ; `multSide` (exporté), `multCard`, `multFrom`, `multPlanClean`, `multPlanMerge`), `labo-calcul.html` (`multPlan`, `multPassed`, `sideHint`, envoi avec la mémoire des tables, `ZooSim.cards`).
- Enseignant : `pedagogie.js` v106 (`pvProg`, `pvLec.prog`, `pvCalc` › `A.prog`), `calcul/enseignant.js` v86 (`progKit`, `pathOf`, éditeur du parcours d’un élève), `enseignants.html` (`perPassSave`, `classModelApply`, quota de la classe dans `pathEditor`).

## Essais

```bash
python3 tools/build_test_pages.py
ATTENDU=1 node tools/test_parcours_personnalisables.js   # recette du cahier : 14 VERT + 6 ATTENDU
node tools/test_moteur_progressions.js                   # 18 cas : règles, élève français, élève maths, enseignant, téléphone 375 × 667
```

## Choix faits sans demander (à confirmer par Gabriel)

1. « Validée » pour « J’infère » = série **réussie** (au moins la moitié juste, la règle de la récompense) ; le nombre d’histoires écoutées et justes est affiché à côté.
2. Chaque série réussie d’un passage à plusieurs séries, et de « À poursuivre », donne sa récompense (2 pièces, un tour de roue).
3. Le quota réglé dans la fiche d’un élève est enregistré tout de suite, pour tous ses passages (exception de l’élève).
4. Tables en parallèle : pour **un** élève de CP à la fois (pas pour toute une classe de CP), afin de ne rien changer aux classes à plusieurs niveaux.

## Limites connues

- Non vérifié sur un vrai appareil, ni sur un ancien iPad (iOS 12) : seulement Chromium et la lecture ES2018 des scripts.
- Les échecs (maths) et les activités à niveaux (début, fin, Je résous…) n’utilisent pas encore le quota : le moteur est prêt, seuls « J’infère » et les tables sont branchés (pilotes).
- L’aperçu « ▶ Voir comme un élève » de l’éditeur de parcours complet (maths) suit les tables depuis le premier palier ; le pas à pas fidèle à l’élève est « ▶️ Simuler » dans sa fiche.
- En Mode Maison, les passages des tables ne sont pas enregistrés (entraînement seulement, comme le reste).
