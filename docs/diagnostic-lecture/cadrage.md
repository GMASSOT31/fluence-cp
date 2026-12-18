# Diagnostic « Apprendre à lire » : cadrage pédagogique (17/12/2026)

Document de cadrage seulement : **aucun code, aucune implémentation lancée, aucune seconde progression**. À valider par Gabriel avant toute suite.

## 1. But et principes
- Proposer à l’enseignant **l’étape de la progression** où faire démarrer ou reprendre un élève de CP : arrivée en cours d’année, retour d’absence, rentrée, doute en cours de route. **Utilisable toute l’année.**
- **Une seule progression : la progression effective de la tuile** (Pédagogie › Progressions › progression des sons), c’est-à-dire l’ordre de l’enseignant, sans les sons qu’il a retirés. Le diagnostic s’appuie directement sur ces étapes, une par une. Il n’y a **ni regroupement en paliers ou en bandes, ni repères fixes**, ni liste de sons propre au diagnostic. Il n’y a pas non plus de bilans séparés par activité (J’entends, J’écoute, J’écris, Je lis, Je comprends) : un seul parcours d’items, un seul résultat.
- **Aucune décision automatique** : le diagnostic **recommande une étape** et l’enseignant la confirme ou en choisit une autre. Rien n’est validé : ni médaille, ni étoile, ni son ouvert, ni pièce.
- Précédent dans le Zoo : « Le défi des lettres » en GS (une réponse par item, « Je ne sais pas », pause sans perte, résultat provisoire que l’enseignant peut confirmer).

## 2. La progression utilisée (vérifiée dans les données)
- Source : l’ordre des sons de l’enseignant tel que la tuile le montre (`settings.sounds`), sons retirés exclus. C’est la liste que Ma classe utilise déjà (`soundsOrder()` de pedagogie.js, qui écarte aussi « h » et « sz », comme le Zoo de l’élève). S’il n’y a pas de réglage, on prend l’ordre par défaut, `DEFAULT_ORDER` d’`exo-data.js` (même liste que `DEFAULT_SOUNDS` de zoo-connecte.html, progression PIANO CP) :

  voy (a e i o u y) · voy2 (é è) · l · f · ch · s · m · r · n · v · j · z · p · t · c · b · d · g · ou · au · h · on · oi · an · en · ai · er · fr · fl · in · ain · oin · ian · eu · k · gn · ph · gj · cs · es · elle · sz · ill · y · ti · w · x · un

- Chaque étape de cette liste est une position possible de la recommandation. Si l’enseignant déplace, ajoute ou retire un son, le diagnostic suit cette liste sans autre réglage.
- Les mots déchiffrables à une étape existent déjà : `wordsFor(son, ordre)` d’exo-data.js ne propose un mot que si tous ses graphèmes sont enseignés à cette étape. Des images existent pour 149 mots (`COMPR_PICS`). Avec l’ordre par défaut, il n’y a presque aucun mot illustré avant « r » : les toutes premières étapes se vérifient surtout par la lecture de syllabes et de mots, sans image.

## 3. Items proposés (première version)
Pas de phrases ni de texte dans la première version. Une banque pilote bornée, avec son format de données et son inventaire de couverture, est dans [banque-pilote.md](banque-pilote.md). Pour une étape sondée, les items portent sur **le graphème de cette étape**, dans des mots déchiffrables à cette étape de la progression effective.

**a. Vérifier un graphème dans plusieurs mots écrits nouveaux.** Deux ou trois mots par étape sondée, jamais vus par l’élève dans ses exercices (voir limites). L’élève lit le mot à voix haute et un adulte note « lu / pas lu ». Sinon, la tablette passe par l’association mot-image.
Exemples, avec l’ordre par défaut et seulement pour illustrer : étape « t » → tomate, moto, tortue ; étape « ou » → poule, soupe, route ; étape « on » → mouton, savon, melon ; étape « in » → lapin, sapin.

**b. Association mot-image avec distracteurs utiles.** Un mot écrit, quatre images, et aucune voix ne lit le mot (comme dans « Je comprends »). Chaque distracteur est choisi pour révéler une erreur précise :
- même début : **savon** 🧼 / salade 🥗 / sapin 🌲 / vélo 🚲 (l’élève qui devine sur la première syllabe se trompe) ;
- même squelette, voyelle changée : **poule** 🐔 / pile 🔋 / poire 🍐 / bol 🥣 ;
- consonnes proches (b/d) : **dé** 🎲 / bébé / dodo 😴 / robe 👗.
La bonne réponse est à une place au hasard, et l’élève ne donne qu’une réponse par item.

**c. Mini-dictée ciblée, séparée et facultative.** L’enseignant la propose après le diagnostic ; elle n’est jamais enchaînée. Quatre à six items sur les graphèmes des étapes proches de la recommandation, avec le clavier de lettres du Zoo (comme « J’écris ») : deux syllabes, puis deux à quatre mots (ex. autour de « ou » : « fou », « poule », « mouton »). Elle éclaire la recommandation sans la modifier.

## 4. Comportement adaptatif prudent
- **Point de départ du sondage** : l’étape en cours de l’élève s’il est déjà engagé dans la progression ; sinon une étape choisie par l’enseignant, ou à défaut le début de la progression.
- **Recherche par étapes** : on sonde une étape avec deux ou trois items. Si c’est réussi, on avance de quelques étapes ; si c’est raté, on revient en arrière de quelques étapes. Le pas se réduit à chaque changement de sens, jusqu’à encadrer une **zone estimée** : la dernière étape nettement réussie et la première nettement ratée. Aucune bande fixe : la zone dépend des réponses de l’élève.
- **Durée visée : 3 à 5 minutes** (cible validée), soit une quinzaine d’items environ. « Je ne sais pas » est toujours possible, et l’élève n’a pas de chronomètre. On arrête dès que la zone est encadrée. Si elle ne l’est pas au bout de ce temps, on recommande avec ce qui est connu, selon la règle prudente ci-dessous. Les 12 minutes ne sont qu’un plafond de sécurité, au cas où une passation s’étire : ce n’est ni un objectif ni une règle de passation.
- **Recommandation** :
  - quand la zone est nette, l’étape juste après la dernière étape nettement réussie ;
  - **en léger doute** (zone d’environ deux étapes, ou réussite de justesse), **l’étape basse de la zone estimée** ;
  - **ne jamais faire reculer un élève déjà engagé sur un simple doute** : si l’étape recommandée est avant son étape en cours et que l’écart vient seulement d’un doute (réponses mêlées, une seule erreur), on lui laisse son étape en cours et on signale le doute à l’enseignant. Un recul n’est proposé que sur des échecs nets et répétés, et l’enseignant le confirme.
- **Restitution à l’enseignant seulement** : l’étape recommandée (par exemple « Reprendre à l’étape « ou » »), la zone estimée, les étapes sondées avec leurs mots réussis ou ratés, et le doute s’il y en a un. Ses boutons : « Confirmer » (plus tard, par les réglages existants), « Choisir une autre étape », « Ignorer ». Rien n’est appliqué sans ce geste.
- Le diagnostic peut être refait à tout moment de l’année. Le dernier résultat sert seulement de point de départ au suivant.
- Aucun message aux familles. L’élève ne voit aucun résultat, seulement un encouragement neutre.

## 5. Limites des exemples
- **Ordre modifiable** : un mot déchiffrable avec l’ordre par défaut peut ne pas l’être avec l’ordre d’une enseignante. Les items doivent donc être tirés de `wordsFor(son, progression effective)`, pas d’une liste figée. Les exemples ci-dessus ne valent que pour l’ordre par défaut et n’imposent aucun découpage.
- **Mots « nouveaux »** : la banque sert aussi aux exercices du Zoo. Pour garantir des mots jamais vus, il faut soit exclure les mots déjà proposés à l’élève, soit réserver une petite liste au diagnostic. La décision reste à prendre. La banque reste générée par `tools/exo_mots.py`.
- **Images ambiguës** : un émoji peut se nommer autrement (🔋 « pile » ou « batterie », 🐔 « poule » ou « poulet », 😴 « dodo »). Il faut ne garder que des images sans hésitation et les essayer avec quelques élèves avant usage.
- **Familiarité** : un mot connu à l’oral peut être reconnu globalement, et un mot rare peut échouer pour une raison de vocabulaire (élèves qui apprennent le français). Le diagnostic mesure le décodage d’un graphème, pas le vocabulaire.
- **Peu d’items par étape** : deux ou trois mots ne suffisent pas pour conclure qu’un son est acquis. D’où la recommandation prudente et la décision laissée à l’enseignant.
- **Premières étapes** : avec l’ordre par défaut, l’association mot-image s’y prête mal, faute d’images.
- **Étapes sans mot** : certaines étapes n’ont aucun mot déchiffrable ou aucun mot illustré à leur rang. On les sonde par la lecture seule, ou on les saute en le signalant à l’enseignant.
- La durée de 3 à 5 minutes est la cible validée. Les autres nombres (deux ou trois items par étape, environ deux étapes de doute, plafond de 12 minutes) sont des propositions à essayer, sans validation scientifique.

## 6. Hors périmètre
Implémentation, migration, seconde progression, paliers ou repères fixes, bilans séparés par activité, phrases et textes, décision automatique, messages aux familles, Fable/joker.

## Références dans le dépôt
- `exo-data.js` : `DEFAULT_ORDER`, `WORD_POOL`, `wordsFor`, `COMPR_PICS`, `COMPR_APART` ; génération par `tools/exo_mots.py`.
- `zoo-connecte.html` : `DEFAULT_SOUNDS` ; diagnostic GS « Le défi des lettres » (`progress.gs.diagnostic`, CLAUDE.md §0).
- `docs/progression-phonemes/avancement.md` (retrait et réactivation des sons : la progression effective) ; `docs/evaluations-cp/point-etape-janvier.md`.
