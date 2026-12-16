# Tables de multiplication (CE1) et puzzle de Pythagore — avancement et passation

**État au 16/12/2026.** Le lot est fait côté élève et côté enseignant. Il est testé sur les faux serveurs, avec deux élèves fictifs, et n’utilise **aucune migration**.
Branche `claude/charming-albattani-l9pt2b`, PR #562. Demande et accord de publication : Gabriel. Fable a fait le moteur, l’écran élève et les 15 scènes, Opus le volet enseignant et la recette.
À lire avec [la passation CE1](../parcours-ce1/avancement.md) et [la charte des activités](../charte-activites.md).

## En bref
- Nouvelle activité de maths **« ✖️ Multiplication »**, dans le Zoo de Calcul (`labo-calcul.html`).
  - Elle fait partie du parcours habituel du CE1.
  - On peut aussi la donner en exercice à un élève de CP ou de CE1, ou l’attribuer en Hors classe.
- Pour chaque table, une série courte (6 questions, plus 2 rappels au palier 2), sans chronomètre ni pénalité, avec consigne orale réécoutable.
- **Puzzle de Pythagore** (12 × 12) :
  - côté élève, chaque calcul maîtrisé efface une ardoise et dévoile une scène du lionceau ;
  - côté enseignant, la même grille sans image, avec trois états écrits en toutes lettres : pas travaillé / à revoir / maîtrisé.

## Ordre et paliers
- **Ordre des tables** (validé par Gabriel) : `1, 2, 10, 5, 3, 4, 8, 9, 6, 7, 11, 12`, nombres de 1 à 12 (`CalcEngine.MULT`, `MULT_ORDER`, calcul/engine.js v22).
- **Table de 1** : une seule étape, très courte, « Multiplier par 1 » (`x1`), qui explique le sens de × 1.
- **Chaque autre table** a six étapes, avec un animal par étape (67 étapes en tout) :

| Étape | Palier | Contenu |
|---|---|---|
| `xTa` | 1 | « de T × 1 à T × 6 », dans l’ordre |
| `xTb` | 1 | « de T × 7 à T × 12 », dans l’ordre |
| `xTc` | 2 | « dans le désordre » : priorité aux calculs nouveaux ou fragiles, puis 2 rappels (calculs fragiles, sinon tables d’avant) |
| `xTd` | 3 | « le nombre qui manque », une fois de chaque côté : … × 2 = 14, puis 2 × … = 14 |
| `xTe` | 4 | « les deux nombres » : retrouver le calcul à partir du produit |
| `xTr` | révision | « je révise », 8 questions mélangées (cette table et les tables d’avant) |

- **Dans une table, l’un des deux nombres est toujours celui de la table**, et la consigne le dit.
  - « Les deux nombres » : une paire juste sans le nombre de la table (ex. 2 × 6 pour 12 en table de 3) n’est **ni juste ni fausse**. On le dit gentiment et l’élève cherche encore.
  - En révision mélangée, toute paire juste est acceptée, dans les deux sens.
  - Les carrés sont acceptés (toucher deux fois le même nombre).
- **« Je révise »** est proposé 3 jours (`MULT_REVIEW_DAYS`) après la dernière série du palier 4, une fois ce palier réussi : rejouer le palier 4 (2ᵉ étoile) repousse la révision d’autant.
  - Une série jouée suffit pour continuer, même ratée : il n’y a jamais de boucle bloquante.
  - Tant que ce n’est pas l’heure, la mission continue sans elle.

## Une série
- **6 questions de base.** Au palier 2 s’ajoutent 2 rappels, notés « 🔁 Rappel ». Les rappels ne comptent jamais dans le résultat. La révision compte 8 questions.
- **Réussite** : bonnes réponses du premier coup ≥ seuil de « Réussite d’une série » de l’enseignant (`settings.pass`, 80 % par défaut, entre 50 et 100).
- **Pas de chronomètre ni de pénalité.** Après une erreur, l’élève réessaie :
  - à la 1re erreur, « Essaie encore » ;
  - à la 2e, l’aide complète s’ouvre (bande des multiples, bonds) ;
  - à la 3e, la bonne réponse est entourée.
- **Une erreur ne bloque rien.** Le calcul raté repasse en rappel dans les séries suivantes : la mémoire le marque comme fragile.
- **Exemple animé** (`multNeedsDemo`) : avant « Multiplier par 1 » et avant le début de chaque table (`xTa`), la première fois ; avant « le nombre qui manque » et « les deux nombres », la toute première fois que l’élève rencontre ce genre de question.
- **Consigne orale** : elle est dite après l’affichage de l’écran (anciens iPad) et « 🔊 Réécouter » la redit. Un double toucher sur la bonne réponse ne compte qu’une fois.
- **« ← Arrêter »** demande confirmation et coupe la voix. La série n’est pas gardée.
- **Récompenses** : celles du Zoo de Calcul, sans en ajouter.
  - Série réussie : éclosion, roue et pièces, comme pour les autres étapes.
  - Série ratée : ni éclosion, ni roue, et « Je réessaie ».

## Maîtrise et puzzle
- **Mémoire des faits** : `progress.mult = {v:1, f:{"3x4":[n, o, fr, k, e, d]}, sc, done, gd}`.
  - Une entrée par paire non ordonnée.
  - `n` = séries distinctes avec une réponse juste du premier coup et **sans aide** ; `o` = sens déjà réussis (bits) ; `fr` = fragile.
  - `k` / `e` = questions posées / erreurs ; `d` = jour.
  - `sc` = scène ; `done` = 100 dernières séries déjà comptées (16 premiers caractères de leur identifiant, `MULT_DONE`) ; `gd` = date de l’exercice donné réussi.
- **Maîtrisé** = 2 séries distinctes justes sans aide.
  - Un calcul qui a son « miroir » (3 × 4 et 4 × 3) doit être réussi dans **les deux sens**.
  - Un carré (5 × 5) se maîtrise dans un seul sens.
  - Plusieurs bonnes réponses dans une même série ne comptent qu’une fois.
- **Rien ne dévoile une case** : ni l’aide, ni une réponse après erreur, ni la simulation de l’enseignant, ni le mode Maison, ni le mode Hors classe.
- **Fragile** : un calcul raté redevient « à revoir ». Il revient en rappel, mais **ne recache jamais** la scène.
- **Écran de l’élève** (calcul/mult.js, `ZooMult.grid`) :
  - trois aspects de case : ardoise jamais vue, ardoise déjà vue (plus claire, trait de craie), case dévoilée qui montre son résultat ;
  - à la fin d’une série réussie, petit puzzle avec les nouvelles cases qui s’allument ;
  - « Mes calculs gagnés » ouvre le grand tableau.
  - Dans « Mes nombres reconnus » et « Mes calculs gagnés », pour tous les niveaux : un animal déjà gagné reste visible (carte grisée, sans lancer de série) même si son étape n’est plus proposée. Avant, il apparaissait en « ❓ Pas encore » avec ses étoiles. Les cartes Addition et Soustraction, et l’invitation « va dans ADDITION ou SOUSTRACTION ! », n’apparaissent que si l’élève a ces activités ou y a déjà gagné un calcul.
- **Fil d’attente sur la tablette** : la mémoire est rangée avec la progression du Zoo de l’élève (`student_save_progress_v2`, sous contrôle de version).
  - Une série pas encore enregistrée (connexion coupée, réponse du serveur perdue) attend dans `localStorage` (`zoo_mult_file_<élève>`, 20 séries et 30 jours au plus, pour passer deux semaines de vacances).
  - Elle est renvoyée à l’accueil sans jamais compter deux fois : `multApply` reconnaît les 100 dernières séries comptées (`done`), et chaque série de la file garde le compteur des séries comptées lu sur le serveur avant elle (`c`, `multSeen`) : si 100 séries ou plus ont été comptées depuis, elle n’est plus appliquée (elle a pu être comptée puis sortir du journal). Une série restée plus de 30 jours sur la tablette n’est plus envoyée.
  - Une série renvoyée en retard ajoute ses réponses sans faire reculer le jour ni la fragilité d’un fait joué depuis.
  - La file n’est vidée qu’à la relecture du serveur : une sauvegarde faite au moment où la classe passe en mode Maison est rangée à part par le serveur, sans erreur ; la série attend alors le retour en classe.
  - Une série rangée à part (mode Maison) dont la réponse s’est perdue n’entre pas dans le puzzle après « Réessayer ».
- **Récompenses désactivées** (« Activer la roue et les récompenses » décochée) : ni roue ni pièce ; la reprise des cadeaux du maître (`claimGifts`) ne réclame plus rien, les pièces des séries attendent sur le serveur que la case soit recochée (avant ce lot, elles étaient réclamées 10 s plus tard et annoncées comme un cadeau du maître).
- **La page Lecture** (`zoo-connecte.html`) garde `progress.mult` tel quel à chaque enregistrement.

## Les 15 scènes
- **15 illustrations originales** du lionceau en action, dans `img/pythagore/scene-01.svg` à `scene-15.svg` (312 Ko en tout) : serre, cuisine, plage, espace, bibliothèque, potager, peinture, neige, mer, cirque, camping, concert, montgolfière, cabane, train.
- **Fabrication** : dessins en SVG produits par script, sans texte, sans image et sans service externe, donc sans dépense.
  - Scripts : `tools/pythagore/scenes/sNN_*.py` + `lib.py`.
  - Vérifier que les fichiers sont à jour : `python3 -I tools/pythagore_scenes.py` (vérifié le 16/12/2026 : tout est à jour) ; les refaire : `--ecrire` (ou `--ecrire 3` pour la seule scène 3).
  - Contrôle technique : `python3 -I tools/pythagore/controle.py img/pythagore/scene-*.svg` (balises interdites, poids, couverture des 144 cases, présence du lionceau).
  - Après un changement : augmenter `SCENE_V` dans calcul/mult.js.
- **Attribution** :
  - L’enseignant réserve une scène à chaque élève qui travaille les tables, au hasard dans sa classe, sans doublon tant qu’il en reste une libre.
  - Où c’est enregistré : `settings.multScenes = {o:{classe:[ordre]}, s:{élève:n}}`, avec `multReserve` de calcul/enseignant.js. La réservation se fait à l’ouverture de Ma classe, seulement sur ses propres classes.
  - La scène qu’un élève a déjà (`progress.mult.sc`) **ne change jamais**, même si l’élève progresse ou change de classe. Elle est la même sur toutes les tablettes, et l’enseignant ne la voit pas.
- **Limite** : si un élève joue avant que l’enseignant ait ouvert Ma classe, sa scène est tirée de son identifiant (`hash % 15`), ce qui peut donner un doublon dans la classe. Pour une attribution strictement atomique, voir la migration facultative plus bas.

## Côté enseignant
- **Pédagogie › Maths › Progressions › CE1** (pedagogie.js v104, `ce1CalcSettings`) :
  - tables cochées dans l’ordre du Zoo ;
  - « Aucune table cochée : pas de multiplication dans le parcours de CE1 » ;
  - « Visualiser » d’une étape (aperçu sans compte, rien d’enregistré).
- **Pédagogie › Maths › Contenu des exercices**, tuile « ✖️ Multiplication » (`paintMultItems`) : étapes de la table, une série d’exemple, « Proposer cette table aux élèves du parcours CE1 », « ↩ Revenir à toutes les tables du Zoo ».
  - Le choix des tables est rangé dans `settings.ce1.calcul.mult.tables` ; s’il est absent, toutes les tables sont proposées.
  - La tuile Modules « Multiplication » ouvre Progressions › CE1.
- **Parcours des élèves (Maths)** :
  - bloc « ✖️ Multiplication (CE1) » et modèle « Nombres et tables (CE1) », proposés seulement pour une classe qui a des CE1 ou pour un élève de CE1 ; « Complet » y comprend les tables ;
  - le parcours **par défaut d’une classe** suit ses élèves (`classUsual`, calcul/enseignant.js v84, aussi `CalcTeacher.classUsual`) : CP seuls = Nombres, Addition, Soustraction ; CE1 seuls = Nombres, Multiplication ; classe mixte = les quatre ;
  - le module « J’apprends les échecs » (Pédagogie, tuiles, modules-pedagogie.js v6) part de ce parcours par défaut quand la classe n’en a pas d’enregistré : ajouter les échecs ne retire plus les tables des élèves de CE1 ;
  - une classe qui a des CE1 affiche sous les modèles : « Ce parcours vaut pour tous les élèves de la classe. Pour choisir seulement les tables du CE1 : Progressions › CE1. » Un parcours de classe enregistré vaut en effet pour tous ses élèves, GS et CE1 compris (docs/parcours-communs) : dans une classe CP-CE1, retirer les tables donne « Addition » et « Soustraction » aux élèves de CE1 et, s’il y en a, de GS ;
  - un parcours de classe sans tables (« Nombres, Addition, Soustraction » dans une classe qui a des CE1) est gardé tel quel au rechargement de la page (`calcPathsClean` d’enseignants.html ne l’efface plus). Dès qu’aucun élève de la classe, même suspendu, n’est en CE1, il est retiré au prochain enregistrement des réglages, comme avant les tables (`calcPathsOut`, une fois les élèves et leurs niveaux chargés) : les élèves de GS retrouvent leur programme ;
  - **élève de CP ou de GS** : le bloc des tables ne le concerne pas. Il n’apparaît pas dans son parcours et n’est pas proposé ; ses choix sont comparés sans lui (`pNoMult`), donc retirer ou remettre ce bloc dans la classe ne lui crée pas de parcours à lui (★). Côté élève, `CalcEngine.pathFor` (engine.js v22) l’ignore pour un élève de CP ou de GS : « habituel + tables » reste le parcours habituel, dans l’ordre de la mission ; un parcours qui n’avait que les tables redevient le programme habituel de son niveau (GS : les nombres ; CP : le parcours complet), et l’éditeur le montre ainsi ;
  - la liste « Élèves avec un parcours à eux » nomme le parcours selon le niveau : au CE1, « Complet » comprend les tables, et un parcours sans elles est écrit « … (sans Multiplication) ».
- **Fiche élève** (Ma classe) :
  - carte Maths, repli « ✖️ Table de multiplication · N cases maîtrisées sur 144 · M à revoir » : la grille sans image (`CalcTeacher.multCard`), avec les états en toutes lettres et un repère qui n’est pas en rouge ;
  - « 🎯 Insérer un exercice › Exercice de maths › ✖️ Multiplication » : une étape de table, rangée dans `settings.multGiven[élève] = {id, ts}`. Elle passe en tête de la mission jusqu’à la première série réussie. Un seul exercice de maths par élève : donner une table retire l’exercice du serveur, et inversement ;
  - fiche PDF du calcul : « À travailler » reprend, comme avant les tables, les activités ajoutées (Je résous, Je compare, Je place, échecs) et la qualité (du premier coup, rapidité, sans aide), sans les étapes des nombres, additions, soustractions et tables (repère `core` de `calcAxes`) ;
  - « ✏️ Modifier » et « ▶️ Simuler » d’un palier : le bloc Multiplication s’ajoute ou se retire par palier. Le simulateur rejoue la vraie page sans rien écrire (`multSim`, `previewMode`).
- **Hors classe** : les 67 étapes sont dans le catalogue (`outKit`, act `mult`, hors-classe.js v3).
  - L’enseignant voit « Fait hors classe », avec l’autocollant et la partie isolée si la case est cochée.
  - Rien ne passe dans la progression de classe ni dans le puzzle.
- **Mode Maison** : la série est rangée dans l’entraînement (`practice`), sans pièce ni roue. Rien n’est écrit dans le puzzle.
- **Admin** : il peut ouvrir la classe d’un collègue sans rien réserver ni écrire.

## Ce qui change pour les CE1 déjà inscrits
- **Parcours habituel du CE1** = Nombres jusqu’à 1 000 et tables en alternance (`E.ce1Steps` : une étape de nombres, puis une table).
  - Un élève déjà avancé en nombres (ex. à `c6`) fait d’abord les tables x1 à x4 avant de continuer ses nombres. C’est voulu : le programme n’a qu’une seule progression.
  - Pour retirer les tables : décocher toutes les tables dans Progressions › CE1, ou régler un parcours de classe sans le bloc.
- **Classe CP-CE1 avec un parcours de classe enregistré** : ce parcours s’applique à tous ses élèves (règle validée des [parcours communs](../parcours-communs/avancement.md)).
  - Si ce parcours contient Addition / Soustraction, les CE1 les reçoivent aussi.
  - Pour retirer seulement les tables, passer par Progressions › CE1.
- **Fiche et toile** : les tables comptent dans l’attendu à partir du 16/12/2026 seulement (`MULT_FROM`). Un élève n’est donc pas « en retard » sur des tables qui n’existaient pas.

## Où c’est rangé (aucune migration)
| Donnée | Où |
|---|---|
| Séries de multiplication | Rangées par le serveur comme activité `addition`, niveaux `x…` (`E.wire` / `E.unwire`) : la règle d’identifiant de `lab_student_submit_round` les accepte déjà ; étoiles, pièces et roue comme les autres étapes |
| Mémoire des faits (puzzle) | `student_progress.progress.mult` |
| Scènes réservées, table donnée, tables choisies | Réglages de l’enseignant (`teacher_zoo_settings.settings` : `multScenes`, `multGiven`, `ce1.calcul.mult.tables`), relus par l’élève via `student_get_teacher_settings` |

## Tests
| Essai | Ce qu’il vérifie |
|---|---|
| `node tools/test_multiplication_moteur.js` | Moteur : ordre, 67 étapes, séries des 4 paliers, rappels, carrés et deux sens, règle de maîtrise, idempotence, fusion, scènes, tables choisies ; journal de 100 séries (file de 20 séries renvoyée après 80 autres : rien compté deux fois, anciens identifiants reconnus) ; compteur des séries (série renvoyée après plus de 100 autres : pas comptée deux fois ; série en retard : jour et fragilité inchangés) ; bloc des tables ignoré pour un élève de CP (même suite d’étapes que le parcours habituel) et de GS (parcours « tables seules » = programme habituel, échecs gardés) |
| `node tools/test_multiplication.js` (port 8853, 33 contrôles, deux élèves fictifs lea et leo sur la même tablette) | Syntaxe : ES2018 pour les pages élèves, ES5 pour calcul/mult.js ; rangement « addition:x… » aller-retour |
| | A, enseignant : une scène réservée par élève, sans doublon ; tables décochées puis toutes, puis sans 11 ni 12 ; « Visualiser » sans enregistrement ; Contenu des exercices ; table donnée à leo ; l’admin ouvre la classe d’un collègue sans rien réserver ni écrire |
| | B, lea : × 1 puis les 4 paliers de la table de 2 par « Ma mission » ; une aide ou une erreur ne compte pas ; une case n’est dévoilée qu’après 2 séries distinctes et les deux sens (carré : un seul) |
| | C, leo : la table donnée passe en tête, faite à la première série réussie ; sa propre scène et sa propre mémoire |
| | D : après rechargement, mêmes cases et même scène ; une réservation changée ensuite n’a aucun effet ; révision proposée après le délai ; réseau coupé : la série attend sur la tablette, ne part pas chez leo et part une seule fois au retour de lea ; réponse du serveur perdue puis « Réessayer » : comptée une seule fois |
| | E : mode Maison et Hors classe (table attribuée jouée et marquée faite) sans rien changer à la mémoire, au puzzle ni aux étapes de la classe |
| | F : fiche de l’enseignant (grille sans image, états écrits, pas de rouge) ; Simuler sans aucun appel d’écriture ; parcours de classe CP-CE1 et CE1 seuls : bloc visible, retiré, remis, déplacé, vérifié dans « Ma mission » de lea ; classe sans tables relue après rechargement de la page et gardée par la sauvegarde suivante ; classe redevenue sans CE1 (un élève en GS) : ce parcours retiré à la sauvegarde suivante ; élève de CP de la classe : ni bloc ni modèle des tables, « Sans soustraction » enregistré pour lui, « Complet » le rend à sa classe ; élève de GS au parcours « tables seules » : programme habituel de la GS chez lui et dans l’éditeur, aperçu par paliers de la GS, sans table ; élève de CE1 sans tables nommé « sans Multiplication » ; note de la classe CP-CE1 ; module des échecs ajouté à la classe : tables gardées |
| | G : téléphone 375 × 667 (consigne dite et réécoutée, double toucher compté une fois, « Arrêter » coupe la voix sans rien garder) ; ancien iPad simulé (sans PointerEvent, au doigt) : série réussie puis série ratée sans éclosion ni roue |
| | H : une sauvegarde de la page Lecture garde la mémoire des tables telle quelle |
| | I : tables choisies par l’enseignant (sans 11 ni 12) : la mission de leo s’arrête après la dernière table cochée ; toutes rétablies, la table de 11 arrive |
| | J : leo passé en CP : aucune scène réservée sans table ; la fiche propose les activités du CP et la multiplication ; table donnée (scène réservée à ce moment-là, différente de celle de lea), jouée en tête, faite ; puis sa mission de CP, sans table |
| | K : sauvegarde faite mais réponse perdue : la série reste sur la tablette, repart au retour de lea, comptée une seule fois (compteur inchangé) ; série restée 40 jours sur la tablette abandonnée, série de 2 jours envoyée une fois, série jouée avant 120 séries comptées depuis écartée ; classe passée en mode Maison pendant l’envoi : la série attend puis part une fois au retour en classe ; mode Maison pendant la série et réponse perdue : rien dans le puzzle, ni roue ni pièce ; récompenses gelées : la série est rangée et le puzzle à jour, sans roue ni pièce, même après 10 s et un retour à l’accueil |

- **Suite complète de non-régression** relancée (voir la PR pour le détail).
- **Simulé seulement** : iPad iOS 12 (Chromium sans PointerEvent et syntaxe ES2018 contrôlée), voix de l’appareil (bouchon qui note les phrases), réseau.
- **Pas vérifié** : une vraie tablette, une vraie classe, la vraie base.

## Limites connues
- **Pas vérifié sur une vraie tablette** ni sur un vrai iPad ancien.
- **Scènes** : la réservation n’est pas atomique. Un élève qui joue avant que l’enseignant ait ouvert Ma classe peut avoir la même scène qu’un camarade (`hash % 15`). Rarement, deux appareils du même enseignant ouverts au même moment peuvent aussi réserver la même scène à deux nouveaux élèves (les réglages sont fusionnés, pas verrouillés).
- **Deux onglets ouverts** (Lecture et Calcul) qui enregistrent en même temps : le message existant « Progression modifiée ailleurs » s’affiche.
  - La série reste dans la file de la tablette et sera renvoyée.
  - Une petite course reste possible avec la boutique ou les jeux ouverts dans le cadre.
- **Un seul exercice de maths par élève** (table du serveur).
- **CE1 déjà avancés** : rattrapage des premières tables avant la suite des nombres (voir plus haut).
- **Module des échecs dans une classe de GS seule** (antérieur à ce lot) : il part du parcours habituel du CP (`classUsual` traite la GS comme le CP), comme avant.
- **Boucles par palier du CE1 enregistrées avant ce lot** (fiche élève › « ✏️ Modifier » d’un palier, publié le 15/12/2026) : elles ne contiennent pas le bloc des tables, donc la table de ce palier n’est pas proposée à cet élève. Pour la lui rendre : rouvrir « ✏️ Modifier » de ce palier et ajouter « ✖️ Multiplication ». Peu d’élèves concernés (un jour d’écart).

## Migration facultative (non appliquée) : scène réservée par le serveur
À ne faire que si Gabriel veut une attribution strictement sans doublon, même quand l’élève joue avant l’enseignant. Accord distinct obligatoire.
1. Nouvelle fonction `student_mult_scene(p_token)` (SECURITY DEFINER, `search_path=''`) :
   - verrou sur la classe de l’élève (`select … for update` sur `classes`) ;
   - lecture des scènes déjà prises dans `student_progress.progress->'mult'->'sc'` des élèves de la classe ;
   - écriture de la première scène libre dans `progress.mult.sc` de l’élève, s’il n’en a pas déjà une ;
   - renvoi de la scène.
2. Essai sur une base locale jetable (`tools/sql/`), accord de Gabriel, `apply_migration`, fichier dans `supabase/migrations/`, vérification en lecture seule.
3. Côté élève : appeler cette fonction à la première série de tables, à la place du repli `hash % 15`. Le reste ne change pas.

## Journal
- 15/12/2026 — Fable : moteur, écran élève, puzzle et 15 scènes (commits b105e29 à 453094e).
- 16/12/2026 — Opus :
  - sauvegarde 58634ab ;
  - volet enseignant c0a3884 ;
  - parcours par défaut des classes avec des CE1 (`pClassUsual`) ;
  - recette de bout en bout (sections A à H) ;
  - cette passation ;
  - relecture contradictoire, quatre corrections : parcours de classe sans tables effacé au rechargement (`calcPathsClean`) ; bloc des tables ignoré pour un élève de CP (`pathFor`, éditeur : `pNoMult`, `ce1Here`) ; journal des séries comptées porté à 100 et file de la tablette limitée dans le temps ; sections I à K de la recette ;
  - seconde relecture, quatre corrections : bloc des tables ignoré aussi pour un élève de GS (un parcours « tables seules » le laissait sans étape) ; file de la tablette gardée 30 jours au lieu de 14 (vacances) ; module des échecs qui retirait les tables d’une classe avec des CE1 ; libellé « Complet » d’un élève de CE1 sans tables. Essai « récompenses gelées » ajouté ;
  - troisième relecture (serveur, mode Maison) : compteur des séries comptées (`c`) contre le double comptage d’une série très ancienne ; jour et fragilité jamais ramenés en arrière ; file vidée seulement après relecture du serveur ; série rangée à part non reprise après « Réessayer » ; table donnée depuis un autre appareil gardée à l’enregistrement (`multGiven` toujours envoyé) ; cadeaux du maître non réclamés quand les récompenses sont désactivées ; délai de « Je révise » décrit tel qu’il est.
