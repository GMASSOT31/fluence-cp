# Diagnostic « Apprendre à lire » : cadrage pédagogique (17/12/2026)

Document de cadrage seulement : **aucun code, aucune implémentation lancée, aucune seconde progression**. À valider par Gabriel avant toute suite.

## 1. But et principes
- Situer un élève de CP (arrivée en cours d’année, retour d’absence, rentrée) sur **la progression des sons déjà utilisée par le Zoo**, pour proposer un point de départ.
- **Une seule progression commune** : celle de l’enseignant (Pédagogie › Progressions › ordre des sons), à défaut l’ordre par défaut ci-dessous. Pas de liste de sons propre au diagnostic, pas de cinq bilans séparés (J’entends, J’écoute, J’écris, Je lis, Je comprends) : un seul parcours d’items, un seul résultat.
- **Aucune décision automatique** : le diagnostic suggère un **palier prudent** ; l’enseignant décide. Rien n’est validé, ni médaille, ni étoile, ni son ouvert, ni pièce.
- Précédent dans le Zoo : « Le défi des lettres » en GS (une réponse par item, « Je ne sais pas », pause sans perte, résultat provisoire que l’enseignant peut confirmer).

## 2. Ordre réel du Zoo (vérifié dans les données)
`DEFAULT_ORDER` d’`exo-data.js` (même liste que `DEFAULT_SOUNDS` de zoo-connecte.html, progression PIANO CP) :

voy (a e i o u y) · voy2 (é è) · l · f · ch · s · m · r · n · v · j · z · p · t · c · b · d · g · ou · au · h · on · oi · an · en · ai · er · fr · fl · in · ain · oin · ian · eu · k · gn · ph · gj · cs · es · elle · sz · ill · y · ti · w · x · un

Regroupement proposé en **paliers** (simple découpage de cette liste, pas un nouvel ordre ; il suit l’ordre de l’enseignant s’il l’a modifié) :

| Palier | Sons (ordre par défaut) |
|---|---|
| P1 | voyelles, é è, l f ch s m r n v |
| P2 | j z p t c b d g |
| P3 | ou au on oi an en ai er |
| P4 | fr fl in ain oin ian eu k gn ph |
| P5 | gj cs es elle sz ill y ti w x un |

Les mots déchiffrables à un rang donné existent déjà : `wordsFor(son, ordre)` d’exo-data.js ne propose un mot que si tous ses graphèmes sont enseignés. Les images existent pour 149 mots (`COMPR_PICS`). Constat : avant « r », la banque n’a quasiment aucun mot illustré. P1 se vérifie donc surtout par la lecture de syllabes et de mots, sans image.

## 3. Items proposés (première version)
Pas de phrases ni de texte dans la première version.

**a. Vérifier un graphème dans plusieurs mots écrits nouveaux.** Pour 2 ou 3 graphèmes représentatifs du palier, 2 à 3 mots chacun, jamais vus par l’élève dans ses exercices (voir limites). L’élève lit le mot à voix haute. Un adulte note « lu / pas lu », ou la tablette pose seulement l’item suivant (association mot-image).
Exemples (ordre par défaut) : P2 « t » → tomate, moto, tortue ; P3 « ou » → poule, soupe, route ; P3 « on » → mouton, savon, melon ; P4 « in » → lapin, sapin.

**b. Association mot-image avec distracteurs utiles.** Un mot écrit, quatre images ; aucune voix ne lit le mot (comme « Je comprends »). Distracteurs choisis pour révéler une erreur précise :
- même début : **savon** 🧼 / salade 🥗 / sapin 🌲 / vélo 🚲 (l’élève qui devine sur la première syllabe se trompe) ;
- même squelette, voyelle changée : **poule** 🐔 / pile 🔋 / poire 🍐 / bol 🥣 ;
- consonnes proches (b/d) : **dé** 🎲 / bébé / dodo 😴 / robe 👗.
Bonne réponse au hasard parmi les places ; une seule réponse par item.

**c. Mini-dictée ciblée, séparée et facultative.** Proposée par l’enseignant après le diagnostic, jamais enchaînée. 4 à 6 items sur les graphèmes du palier suggéré, avec le clavier de lettres du Zoo (comme « J’écris ») : 2 syllabes, puis 2 à 4 mots (ex. P3 : « fou », « roi », « poule », « mouton »). Elle éclaire le palier ; elle ne le modifie pas.

## 4. Comportement adaptatif prudent
- Départ à P1 (ou au palier que l’enseignant indique). Par palier : environ 6 items (a + b), « Je ne sais pas » toujours possible, sans chronomètre.
- Palier **réussi** si au moins 5 items sur 6 sont justes, et aucun graphème à 0 sur 2. Sinon palier **fragile**.
- Après un palier réussi, on monte. **Arrêt** au premier palier fragile, ou après 30 items / 12 minutes environ. On ne descend pas pour « rattraper » des points.
- **Palier suggéré = dernier palier réussi entièrement**, jamais le plus haut palier touché. En cas de doute (palier réussi de justesse), suggérer le palier en dessous.
- Restitution à l’enseignant seulement : palier suggéré, graphèmes réussis / ratés avec les mots, et une phrase « Point de départ proposé : début du palier P3 (son « ou ») ». Boutons de l’enseignant : « Appliquer » (plus tard, via les réglages existants), « Choisir un autre point de départ », « Ignorer ». Rien n’est appliqué sans geste.
- Aucun message aux familles, aucun résultat montré à l’élève en dehors d’un encouragement neutre.

## 5. Limites des exemples
- **Ordre modifiable** : un mot déchiffrable avec l’ordre par défaut peut ne pas l’être avec l’ordre d’une enseignante. Les items doivent être tirés de `wordsFor(son, ordre de la classe)`, pas d’une liste figée. Les exemples ci-dessus sont valables pour l’ordre par défaut seulement.
- **« Nouveaux » mots** : la banque sert aussi aux exercices du Zoo. Garantir des mots jamais vus demande soit d’exclure les mots déjà proposés à l’élève, soit de réserver une petite liste au diagnostic. Décision à prendre ; la banque reste générée par `tools/exo_mots.py`.
- **Images ambiguës** : un émoji peut se nommer autrement (🔋 « pile » ou « batterie », 🐔 « poule » ou « poulet », 😴 « dodo »). Ne garder que des images sans hésitation ; tester avec quelques élèves avant usage.
- **Familiarité** : un mot connu à l’oral peut être reconnu globalement ; un mot rare peut échouer pour des raisons de vocabulaire (élèves qui apprennent le français). Le diagnostic mesure le décodage d’un graphème, pas le vocabulaire.
- **Peu d’items par graphème** : 2 ou 3 mots ne suffisent pas pour conclure à un acquis ; d’où la suggestion prudente et la décision laissée à l’enseignant.
- **P1** se prête mal à l’association mot-image (banque d’images vide avant « r »).
- Les seuils (5 sur 6, 30 items, 12 minutes) sont des propositions à essayer, sans validation scientifique.

## 6. Hors périmètre
Implémentation, migration, seconde progression, cinq bilans, phrases et textes, décision automatique, messages aux familles, Fable/joker.

## Références dans le dépôt
- `exo-data.js` : `DEFAULT_ORDER`, `WORD_POOL`, `wordsFor`, `COMPR_PICS`, `COMPR_APART` ; génération `tools/exo_mots.py`.
- `zoo-connecte.html` : `DEFAULT_SOUNDS` ; diagnostic GS « Le défi des lettres » (`progress.gs.diagnostic`, CLAUDE.md §0).
- `docs/progression-phonemes/avancement.md` (retrait et réactivation des sons) ; `docs/evaluations-cp/point-etape-janvier.md`.
