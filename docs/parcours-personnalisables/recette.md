# Parcours personnalisables : recette préparée (passation pour Fable)

État au 17/12/2026, sur `main` à `6acdd5d` (#565). **Tests seulement** : aucun code fonctionnel, contrat de données, démo, production ni compte touché. Élèves fictifs, faux serveurs, réseau coupé hors de 127.0.0.1.

> **Suite (18/12/2026, lot 1 en brouillon)** : les six cas ATTENDU passent avec le [moteur commun des progressions indépendantes](moteur-progressions.md) (contrat retenu = `poserExercicesParPassage`, soit `settings.paths.perPass`). Les assertions de ce fichier de test n’ont pas été modifiées.

## Commandes

```bash
python3 tools/build_test_pages.py
node tools/test_parcours_personnalisables.js                        # VERT seulement : doit sortir 0
ATTENDU=1 node tools/test_parcours_personnalisables.js              # + ce que le cahier demande (échoue sur main)
PREEXISTANT=1 node tools/test_parcours_personnalisables.js          # + échecs déjà présents sur main
```

Port 8799. Le dépôt n’a pas de CI de tests (seulement `reveil-supabase.yml`) : rien n’est branché par défaut.

## Ce qui réussit déjà sur main (VERT, 14/14)

| Id | Vérifié |
|---|---|
| R1 | Héritage Lecture : élève > classe > habituel ; boucle par son propre à un élève ; changer le modèle de classe ne touche pas un élève personnalisé |
| R2 | Retirer / restaurer : activité rallumée = à partir du son en cours, sans rattrapage, activités existantes inchangées (`pathPlanNext`, `pathNeeds`) |
| R3 | Anciens réglages de fréquence GS (`rep` 0 / 1 / 2, Ductus `mode`) conservés et appliqués |
| R4 | GS : passage fait = pas de doublon ; activité terminée = sautée ; « À poursuivre » à tour de rôle, J’infère reprend à la série 13 |
| R5 | Maths : héritage par élève ; CE1 : les 67 étapes de tables une seule fois, aucune étape en double |
| E1 | Zoo élève (Ma mission réelle) : J’infère inséré après Je lis = juste après syllabes, mots, texte, puis son suivant ; 3 histoires, pas de doublon |
| E2 | Rechargement au milieu de la série : toujours J’infère sur « m », la prochaine histoire de sa progression, réponses gardées |
| E3 | J’infère déjà terminé : étape absente, rien en attente |
| E4 | Récompenses de classe : premier passage réussi = 2 pièces + 1 roue ; série ratée = rien (mais le passage compte) |
| P1 | Fiche › Modifier : avec le modèle de classe « Lecture seule », « + » propose tout le catalogue |
| P2 | « + » posé après Je lis = carte à cet endroit ; aperçu « Ce que … verra » = ordre réel de Ma mission (mêmes données que E1) |
| P3 | Enregistrer : seulement Lucas, seulement « m » ; maths (`calcPaths`), classe, autres élèves, autres réglages et progrès intacts |
| P4 | Simuler avec J’infère : ni réglage, ni progrès, ni pièce, ni récompense, aucun envoi |
| P5 | Retour au parcours habituel : clé retirée, progrès identiques, autre élève jamais touché |

Tests existants relancés sur main, tous verts : `test_gs_carte` (21), `test_parcours_universel` (15), `test_parcours_cp_visuel` (14, voir risque 4), `test_parcours_eleve_verrouille`, `test_niveau_parcours_fiche`, `test_parcours_tous_niveaux`, `test_parcours_lecture_niveaux`, `test_multiplication_moteur`, `test_multiplication` (33), `test_hors_classe_catalogue` (63), `test_modules_pedagogie`, `test_mission_cp_demarre`.

## Ce que Fable devra faire réussir (ATTENDU=1, 6 en échec sur main)

| Id | Attendu par le cahier | Aujourd’hui |
|---|---|---|
| A1 | Créer une classe : choix du modèle, parcours français et maths prêts | formulaire = nom + code ; modèles seulement dans Pédagogie › Parcours des élèves |
| A2 | Nombre d’exercices terminés par passage (1 ou 4), repris après rechargement, ni 5e ni doublon | toujours 1 série par son (`progress.infer.loop[son] = true`) |
| A3a | Carte J’infère de « Son parcours » (CP) : compteur réussies / total (`0 sur 48`) | « 3 histoires à écouter », sans compteur |
| A3b | GS : le compteur compte les séries réussies | `ZooGSCarte.paliers` compte les séries **écoutées** (3 fausses = 1) |
| A4 | CP : boucle principale terminée → J’infère continue (« À poursuivre ») sans relancer la lecture | `mission()` rend `kind: null` |
| A6 | Élève de CP avec les tables en parallèle, progression et puzzle conservés | `CalcEngine.pathFor` ignore le bloc des tables hors CE1 (choix documenté dans docs/multiplication, contraire au cahier) |

**Seul point de contrat supposé** : `poserExercicesParPassage` (A2) écrit une proposition `settings.paths.perPass.students[élève].infer = n`. La remplacer par la forme retenue ; ne pas toucher aux assertions, qui ne lisent que « Ma mission ». A3a accepte « 0 sur 48 », « 0/48 », « 0 réussie sur 48 ». « Réussies » en A3 est la lecture littérale du cahier : à confirmer avec Gabriel avant d’implémenter.

## Échecs préexistants reproduits (PREEXISTANT=1)

Recette GS `node tools/test_gs_recette.js` rejouée sur main propre : **T03 en échec**, puis **« Script »** (exception à la ligne 188 = T13). T13 et « Pages » ne sont donc jamais évalués.

- **T03** « changement collectif : seuls les 2 élèves cochés passent en GS » : le volet `.pb-bulk` (`ZooPeda.trackBulk`) n’est plus affiché dans Ma classe Lecture ; seule l’ancienne page du calcul, masquée, l’appelle encore.
- **T13** : le test cherche `[data-tab="calc-reglages"]`, onglet disparu avec la page Pédagogie unique (10/12).

Aucun correctif fait.

## Risques et limites

1. **Insertion après coup** : si J’infère est ajouté alors que l’élève a fini les autres activités du son en cours, le Zoo note l’ajout au son **suivant** (`pathPlan.from`) et ne le fait pas faire sur ce son. Les tests E2, E4 et A2 posent l’insertion pendant le son (`fxM`). À confirmer avec le cahier (« inséré après Je lis »).
2. Une série J’infère interrompue ne reprend pas « la même série » : la suivante part de la prochaine histoire non écoutée (E2). C’est conforme au cahier, mais les histoires répondues comptent même sans passage terminé.
3. Mode hors classe : pas de cas dans ce fichier (montage `FauxMode` lourd). `test_hors_classe_catalogue` et les autres essais hors classe restent la référence ; A2 et A4 devront y ajouter un cas.
4. `test_parcours_cp_visuel.js` a échoué une fois sur trois (ligne 286, lecture des cartes juste après « ↩ Parcours habituel », machine chargée) : test instable sur un délai, pas reproduit seul. P5 couvre ce geste en attendant les cartes.
5. **Aucun vrai iPad (iOS 12 compris)** : téléphone, doigt et anciens navigateurs ne sont pas joués ici ; acorn absent de cet environnement, donc la syntaxe ES2018 des écrans élèves n’a pas été recontrôlée. Le fichier de test est lu par Node seulement.
6. Voix coupée (`speechSynthesis.speak` neutralisé) ; les réponses J’infère sont données par les vraies tuiles et le vrai bouton « Histoire suivante ».
