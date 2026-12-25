# « Je révise » : rebrassage adaptatif des lettres et des sons en GS

**État au 25/12/2026** : PR #628 **publiée sur `main` (`cf78937`) avec l’accord de Gabriel, vérifiée en ligne, sans migration**. Non vérifié sur un appareil réel ni sur Safari.
Vérifié dans Chromium seulement (téléphone 320 / 375 / 430 px, tablette, ancien iPad **simulés**). Pas de WebKit dans l’environnement : **aucun vrai iPhone, iPad ni Safari essayé**.

## 1. Ce que c’est

L’ancienne activité « Je révise mes lettres » (rejouer un palier déjà validé) devient **« Je révise »** : une courte série qui mélange
les lettres **et** les sons que l’élève a **déjà travaillés**, surtout ceux où il s’est trompé, plus quelques notions anciennes qu’il réussit.

- **Même activité, pas de doublon** : même identifiant dans les parcours (`lettres`) et dans le Catalogue (`lec.revision`). Les parcours
  enregistrés qui contenaient « Je révise mes lettres » jouent maintenant « Je révise », sans rien changer à leur liste.
- **Un seul moteur de questions** : les questions de lettres sont fabriquées par `ZooGSData.buildSeries` (mêmes distracteurs, même nombre de
  choix que le palier d’origine), les questions de sons par `ZooExo.phonoBuild` (mêmes images et pièges que « J’entends »). Aucune nouvelle
  banque, aucune consigne nouvelle hors « Tu vas revoir des lettres et des sons que tu connais déjà. »
- **Jamais bloquant** : la série est comptée, réussie ou non ; la suite du parcours s’ouvre toujours. Aucun palier n’est validé ni retiré.

## 2. Données réellement disponibles par cible

| Source (déjà enregistrée) | Ce qu’on en tire |
|---|---|
| `progress.gs.series` (60 dernières séries, détail `a` = « A B>C … ») | réponse juste / fausse par lettre et par écriture, avec la date de la série |
| `progress.gs.lecture[écriture].val` | lettres d’un palier validé = « travaillées », même sans détail de réponse |
| `progress.gs.diagnostic.answers` | capitale reconnue au défi des lettres = « travaillée » |
| `progress.phono.done / passes`, `progress.stats.snd[son].p` | son travaillé dans « J’entends », nombre de réponses justes et fausses (cumul **sans date**) |

Une cible = une lettre dans une écriture (`cap:A`, `script:A`, `curs:A`, `capscript:A`, `scriptcurs:A`) ou un son (`son:on`).
L’ordre alphabétique n’est pas révisé (ce n’est pas une notion « lettre par lettre »).

**Mémoire ajoutée, sans migration** (JSON libre de la progression) :
`progress.gs.rev = { at, t: { cible: [justes, fausses, jour, 6 dernières réponses, justes en révision, fausses en révision, jour de la dernière révision] }, runs: [8 dernières révisions] }`.
Elle recopie le journal avant qu’il ne déborde (au-delà de 60 séries) et range **à part** les réponses données en révision.

## 3. Algorithme réellement en place (`gs-revise.js`, `ZooGSRevise`)

1. **Cibles** : seulement les notions travaillées (réponse observée, palier validé, capitale reconnue au défi, son fait dans « J’entends »).
   Une notion jamais rencontrée n’est jamais proposée.
2. **Fragile** si : la dernière réponse est fausse ; ou les erreurs récentes pèsent 25 % ou plus sur les 6 dernières réponses
   (la plus récente compte le plus : 1 ; 0,8 ; 0,6 ; 0,45 ; 0,3 ; 0,2) ; ou, sans ordre connu (sons), 3 réponses au moins dont 30 % d’erreurs.
   Une erreur s’efface après deux ou trois réussites de suite.
3. **Maîtrisée** si : pas fragile, 3 réponses au moins, les 3 dernières justes (sans ordre connu : 15 % d’erreurs au plus).
   Sinon **« encore peu vue »** : ni fragile ni maîtrisée, aucun diagnostic.
4. **Série** : 8 questions par défaut (réglable de 4 à 12). Environ **70 % de fragiles** (6 sur 8, 7 sur 10), les plus fragiles d’abord
   (erreurs récentes, dernière réponse fausse, ancienneté) ; le reste en notions non fragiles, **les plus anciennes d’abord**
   (date inconnue = ancienne ; revue hier ou aujourd’hui = repoussée). Si une des deux parts manque, l’autre complète.
5. **Variété** : pas deux fois la même cible s’il y en a assez ; écritures et lettres variées ; jamais la même lettre ou le même son deux
   fois de suite ; la série commence par une notion réussie.
6. **Données rares** : moins de 3 cibles = pas de révision (l’activité est sautée, le parcours continue). Entre 3 et 7 cibles : chaque cible
   deux fois au plus, la série est raccourcie (3 cibles = 6 questions). Sans réponse observée, aucune lettre n’est déclarée fragile.
7. **Fin de série** : « Bravo » à 75 % de bonnes réponses (6 sur 8), sinon « Presque ! On les reverra une autre fois. » Chaque réponse est
   rangée sur sa cible, côté révision. Une cible ratée devient prioritaire à la révision suivante. **Aucun acquis nouveau** n’est accordé.
8. **Série quittée ou page fermée** : rien n’est gardé, une série entière est reproposée.

## 4. Trois séries d’exemple (profils fictifs, `EXEMPLES=1 node tools/test_gs_revise_moteur.js`)

`⚠` = notion à consolider ; `*` = bonne réponse. Le tirage change à chaque série.

**Noé, début de GS** (lettres du prénom validées en capitale, aucun détail de réponse) : 3 notions travaillées, 0 à consolider → 6 questions.

| | Question | Choix |
|---|---|---|
| 1 | N en capitale | G N* Z Y |
| 2 | E en capitale | J E* L T |
| 3 | N en capitale | R X H N* |
| 4 | O en capitale | M O* C L |
| 5 | E en capitale | L E* W X |
| 6 | O en capitale | O* F A D |

**Léa, en difficulté sur quelques notions** : 25 travaillées, 17 maîtrisées ; à consolider : R en capitale (2 erreurs sur 4), E en cursive
(2 sur 3), son « on » (7 sur 16) → 8 questions, les 3 fragiles toutes présentes, complétées par des notions réussies.

| | Question | Choix |
|---|---|---|
| 1 | son « l » | licorne* / nuage / bonbon |
| 2 ⚠ | R en capitale | G R* K Z |
| 3 | S capitale ↔ script | S* R |
| 4 ⚠ | son « on » | écharpe / montre* / dinosaure |
| 5 ⚠ | E en cursive | O F I E* |
| 6 | A en capitale | P A* V G |
| 7 | O capitale ↔ script | O* W |
| 8 | I capitale ↔ script | W I* |

**Inès, élève avancée** (deux erreurs isolées) : 74 travaillées ; à consolider : B en script, T en cursive → 2 fragiles + 6 anciennes.

| | Question | Choix |
|---|---|---|
| 1 | F en capitale | R Y F* P |
| 2 ⚠ | B en script | W J B* H |
| 3 ⚠ | T en cursive | T* J L C |
| 4 | son « on » | nez / citron* / princesse |
| 5 | U script ↔ cursive | U* J X N |
| 6 | C en capitale | R C* |
| 7 | son « l » | cheval* / carotte / pêche |
| 8 | M capitale ↔ script | U M* N V |

## 5. Intégration au parcours

- **Par défaut** : à la fin de chaque étape du parcours GS habituel, juste avant l’évaluation « Les trois écritures »
  (`ZooGSCarte.DEFAULT`, entrée `d5`, marque `std`). C’est le système d’insertion existant : rien de nouveau côté serveur.
- **Parcours personnalisés intacts** : un élève ou une classe qui a un parcours des lettres réglé (`settings.paths.gs`) ne reçoit pas
  l’entrée `std` (`listFor(…, perso)`) ; une liste d’activités enregistrée (même vide) reste telle quelle ; un groupe dont la liste est
  réglée dans le Catalogue garde sa liste. L’enseignant ajoute « Je révise » par le « + » ou par « + Ajouter une activité ».
- **Élèves existants** : aucune remise à zéro. L’étape en cours reçoit la révision à sa fin ; les étapes déjà finies ne sont pas rejouées.
- **Révision programmée** (« Revoir plus tard » d’un groupe) : la série adaptée met en avant les lettres du groupe d’origine.

## 6. Récompenses

Une roue par série **réussie**, par le mécanisme des activités du cahier GS (`awardGSCahierWheel`, une seule par série), aucune pièce.
L’activité n’est proposée qu’une fois par étape : pas de série à rejouer pour accumuler des gains. Récompenses désactivées = aucune roue.
En aperçu enseignant : rien.

## 7. Côté enseignant

- **Catalogue** : une seule ligne « Je révise » dans l’index (❓ phrase, ▶ aperçu sur un élève de démonstration fictif, ⚙ « Nombre de
  questions d’une série », 4 à 12, `settings.gs.lecture.revise.q`) ; étape « Réviser à la fin de chaque groupe » dans
  « Je découvre les lettres · GS » ; dans la liste d’un groupe, la ligne a ses réglages habituels (nombre de questions, interrupteur, ↑ ↓).
- **Fiche de l’élève (Pilotage, mode Expert)**, carte « 📖 Français » : bloc compact en lecture seule
  « 🔄 Je révise · N notions travaillées · M maîtrisées · K encore peu vues », « À consolider (n) » avec, au survol ou au toucher, le fait
  observé (« L en capitale · 2 erreurs sur 2 réponses »), et la dernière révision. Rien pour un élève sans notion travaillée.
- **Mode Simple** : rien d’ajouté.

## 8. Fichiers

`gs-revise.js` (nouveau, règles pures), `gs-lecture.js` (série, question de son, fin de série, aperçu), `gs-carte.js` (nom, défaut `d5`,
`listFor`), `gs-data.js` (`config().revise`), `pedagogie.js` (`gsRevise`, `gsReviseBox`), `catalogue-registre.js`,
`catalogue-enseignant.js` (index, réglage numérique), `zoo-connecte.html`, `enseignants.html`.

## 9. Essais

- `node tools/test_gs_revise_moteur.js` (13 parties, règles pures ; `EXEMPLES=1` affiche les trois séries).
- `python3 tools/build_test_pages.py && node tools/test_gs_revise.js` (9 parties, vrais écrans sur les faux serveurs) : fin d’étape, double
  toucher, réussite, échec puis priorité, série quittée et page rechargée, débutant, données rares, parcours personnalisés, récompenses
  désactivées, 5 tailles d’écran, fiche, Catalogue, aperçu sans écriture.
- Régression : voir le tableau de la demande de fusion (suites GS, Catalogue, étapes, parcours, fiche, modes Simple / Expert).

## 9 bis. Captures (profils fictifs, Chromium)

| Élève | |
|---|---|
| Ma mission à la fin d’une étape | ![mission](captures-je-revise/eleve-1-mission.png) |
| Question de lettre, 320 px et 375 px | ![lettre 320](captures-je-revise/eleve-2-question-lettre-320.png) ![lettre 375](captures-je-revise/eleve-2-question-lettre-375.png) |
| Question de son, 320 px et tablette | ![son 320](captures-je-revise/eleve-3-question-son-320.png) ![son tablette](captures-je-revise/eleve-3-question-son-tablette.png) |
| Fin de série (récompenses désactivées ; sinon la roue s’ouvre) | ![fin](captures-je-revise/eleve-4-fin-bravo.png) |

| Enseignant | |
|---|---|
| Fiche de l’élève : « À consolider » | ![fiche](captures-je-revise/enseignant-1-fiche.png) |
| Fiche sur téléphone | ![fiche téléphone](captures-je-revise/enseignant-1-fiche-telephone.png) |
| Catalogue › index › ⚙ | ![réglage](captures-je-revise/enseignant-3-reglage.png) |
| Catalogue › index › ▶ Essayer | ![aperçu](captures-je-revise/enseignant-4-apercu.png) |

## 10. Limites connues

- **Aucun appareil réel** ni WebKit : à essayer sur une vraie tablette (iPad ancien compris) avant de généraliser.
- **Sons** : avant la première révision, on ne connaît ni la date ni l’ordre des réponses (cumul seulement) ; un son n’est « fragile »
  qu’à partir de 3 réponses et 30 % d’erreurs. Les sons viennent de « J’entends » ; « J’entends un son dans un mot » (cahier GS) ne
  range pas ses réponses par son : il n’alimente pas la révision.
- **Historique d’avant** : seules les 60 dernières séries de lettres ont leur détail ; les lettres validées plus tôt sont « encore peu
  vues » (ni fragiles ni maîtrisées) jusqu’à leur première révision.
- **Voix** : la consigne « Tu vas revoir… » est dite par la voix de l’appareil (pas d’enregistrement) ; les lettres et les sons gardent
  leurs enregistrements.
- **Ordre alphabétique** : non révisé.
- L’ancien suivi `progress.gs.carte.did.lettres` n’est plus écrit (il reste lu nulle part) ; rien n’est effacé.
- Le seuil de « Bravo » (75 %) ne sert qu’au message et à la roue : c’est un choix à confirmer par Gabriel.
