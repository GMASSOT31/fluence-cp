# Ductus : « Je trace la lettre » (passation)

État au 15/12/2026 : **publié (PR #550) avec l’accord de Gabriel, qui a validé le geste des 28 lettres sur la planche (`"valide": true`, `ductus-data.js` v2).** Aucune migration.

## Ce que c’est

- **Élève** : « ✍️ Je trace la lettre ». Sur des lignes Seyès : 1) le modèle se trace tout seul (point vert de départ, flèches, ordre des traits), 2) l’élève repasse sur le modèle au doigt, au stylet ou à la souris, 3) il recommence sur des pointillés. La consigne se réécoute (« 🔊 Écouter »), le modèle se revoit (« 👀 Revoir le modèle »).
- **Enseignant** : Pédagogie › Français › tuile « **Apprendre à écrire les lettres** » (aussi dans la barre de « Contenu des exercices »). C’est la même activité, pas une copie : lettres disponibles, modèle animé, « Essayer comme un élève », et la liste « quelle lettre à quelle étape ».
- Activité distincte de « J’écris » (dictée avec des lettres à toucher), qui ne change pas.

## Deux façons de la donner, un seul moteur

1. **Dans le parcours** : Parcours des élèves › « + ✍️ Je trace la lettre » (classe ou élève), déplaçable et retirable comme les autres. Elle suit strictement la progression de lecture réglée : pas de progression à part.
2. **En exercice ponctuel** : fiche de l’élève › « 🎯 Insérer un exercice » › « Je trace la lettre » › 1 à 3 lettres. L’exercice passe en tête de « Ma mission » par le circuit existant des exercices donnés, puis l’élève retrouve la même étape. La lecture n’avance ni ne recule, aucune mission n’est effacée.

## Règle « son → lettre(s) » (`ZooDuctus.forSound`)

| Étape du parcours | Lettre(s) tracée(s) |
|---|---|
| voyelles | a, e, i, o, u, y |
| é et è | é, è |
| son écrit avec une seule lettre (l, f, s, m…) | cette lettre |
| son écrit avec plusieurs lettres (ch, ou, on, au/eau…) | **aucune par défaut : l’étape est sautée**, la mission continue |
| choix de l’enseignant (« Choisir… » dans la tuile, 6 lettres au plus) | ses lettres ; liste vidée = pas de tracé à cette étape |

Cas connus, volontairement non tranchés : « y » est proposé à l’étape des voyelles et à l’étape « y » si elle existe ; les majuscules et les chiffres ne sont pas couverts ; aucune liaison entre lettres.

## Données des tracés (éditables et vérifiables)

- Formes : police cursive officielle **Marelle** déjà dans le dépôt (`fonts/marelle/`, OFL). Rien n’est dessiné à la main.
- Geste (départ, sens, ordre des traits) : points de passage dans **`tools/ductus/lettres.json`** (unité = hauteur du corps de la lettre, depuis la ligne d’écriture).
- `python3 -I tools/ductus.py --ecrire` refait `ductus-data.js` et la planche de contrôle **`docs/ductus/planche.png`** ; il refuse un point de passage loin de l’encre ou un geste qui couvre moins de 97 % de la lettre. Ne pas modifier `ductus-data.js` à la main.
- **Validé par Gabriel le 15/12/2026** : le sens et l’ordre des 28 lettres ont été contrôlés sur la planche (`"valide": true` dans `lettres.json`). Pour corriger une lettre : changer ses points, relancer le script, regarder la planche.

## Tolérance et erreurs

- On juge le trajet, l’ordre et le sens, pas la précision : largeur tolérée = le plus grand de 22 px (doigt) / 16 px (souris) et 0,36 × la hauteur du corps. Lever le doigt en route est permis (on reprend au point vert).
- Refus sans pénalité : départ ailleurs (« Pars du point vert »), contresens (« Dans l’autre sens : suis les flèches »), sortie du chemin (« Reste sur le chemin »). Après trois essais ratés, le modèle est remontré tout seul. Jamais d’échec de série.
- Réussite : ✅ puis suite automatique. Première fois : 2 pièces et un tour de roue **seulement si les récompenses sont actives** (même règle que « Je décompose »).

## Ce qui est gardé

`progress.ductus = {done:{lettre:1}, loop:{son:1}, tries, miss}` : des compteurs seulement. **Aucun trait de l’élève n’est gardé ni envoyé.** Réglage enseignant : `settings.ductus.items[son] = [lettres]` ; exercice donné : `settings.assign[élève] = {type:"ductus", letters:[…]}`.

## Code

`ductus.js` (`window.ZooDuctus`, ES5) · `ductus-data.js` (fabriqué) · zoo-connecte.html (`DU`, `renderDuctus`, `ductusStart`, `duDemo`, `duTrace`, `ductusEnd`, vue `v-ductus`, `missionBase`) · exo-data.js v20 (`PATH_EXTRA`) · enseignants.html (`openDuctus`, `renderDuctus`, `#ductusPanel`) · modules-pedagogie.js v4 (tuile) · pedagogie.js v95 (exercice donné, colonne de la grille, son validé).

## Essais

- `node tools/test_ductus.js` : tuile enseignant (375 et 1280 px), étape voyelle, étape consonne, ordre de parcours modifié, étape sans lettre sautée, « d » donné à un élève qui en est au « g » (téléphone 375 px au doigt), départ faux / contresens / sortie refusés, récompenses actives et désactivées, retour à « Ma mission ».
- Faux serveurs : `zoo-test.html?parcours=phono,listen,write,ductus,read,compr`, `&auson=l` (élève arrivé au son l), `&ductuslettres=ch:c.h`, `?remed=ductus&auson=g`.

## Non vérifié

- Vraie tablette, vrai stylet, ancien iPad (iOS 12) : seulement simulés.
- Voix : remplacée dans les essais automatiques ; à écouter sur un vrai appareil.
- Justesse pédagogique de chaque geste : validée par Gabriel sur la planche (15/12/2026), pas encore en traçant sur une vraie tablette.
- Mode Maison : même règle de récompense que les autres activités, pas d’essai dédié.
