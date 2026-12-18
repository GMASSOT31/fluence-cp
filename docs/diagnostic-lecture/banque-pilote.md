# Diagnostic « Apprendre à lire » : banque pilote de questions (17/12/2026)

Données : [`banque-pilote.json`](banque-pilote.json). **Contenu seulement** : le fichier n'est chargé par aucune page, il n'y a ni moteur, ni code applicatif, ni publication, et aucun essai n'a été fait avec des élèves. C'est une banque **pilote et bornée** de 71 items, à relire par Gabriel. Elle n'est pas exhaustive. Les règles de passation sont dans le [cadrage](cadrage.md).

## 1. Format des données (stable, version 1)

Un objet `{format: "zoo-diagnostic-lecture", version: 1, statut, date, regles, items}`. Chaque item :

| Champ | Contenu |
|---|---|
| `id` | Identifiant stable, sans accent : `<type>-<étape>-<écrit>` (ex. `lu-ou-toupie`). |
| `type` | `syllabe`, `pseudo_mot`, `mot_lu`, `mot_image`, `dictee`. |
| `cible` | **Identifiant d'étape réel du Zoo** (`voy`, `voy2`, `l`, `m`, `r`, `ou`, `on`…, ceux de `DEFAULT_ORDER` et de `settings.sounds`) dont l'item vérifie le graphème. |
| `ecrit` | Ce que l'élève lit, ou ce qu'il doit écrire en dictée. |
| `graphemes` | Découpage en graphèmes, avec la notation de `GRAPH_SOUND` / `WORD_POOL` (`l-ou-p-e`, `l-am-p-e`). |
| `etapes_requises` | Étapes qui enseignent ces graphèmes (déduites par `GRAPH_SOUND`). C'est une aide à la relecture : on les recalcule à partir de `graphemes`. |
| `passation` | `adulte` (lecture à voix haute notée par un adulte) ou `tablette` (réponse touchée par l'élève). |
| `deja_vu` | `ecoute_ecris` (mot de `WORD_POOL`), `je_lis_fiches` (présent dans les fiches de lecture par défaut), `je_comprends` (mot de `COMPR_PICS`). |
| `familiarite` | `courant` ou `à vérifier` (mot peut-être inconnu à l'oral). |
| `a_valider` | Ce qu'un adulte doit relire ou juger. |
| `images` (`mot_image`) | `cible` et 3 `distracteurs` : `{mot, emoji, role, ambiguite}`. Emojis repris tels quels de `COMPR_PICS`. |
| `consigne_voix` (`mot_image`) | « Lis le mot. Touche son image. » : **la voix ne dit jamais le mot.** |
| `facultatif`, `ecritures_ambigues` (`dictee`) | Toujours facultative et séparée du diagnostic. Écritures qui donnent le même son. |

**Aucun ordre n'est stocké.** Un item ne sert à sonder l'étape `cible` que dans deux cas : toutes ses `etapes_requises` sont actives dans la progression effective de la classe, et `cible` est la plus tardive d'entre elles **dans cet ordre-là**. Ainsi, si l'enseignant déplace ou retire un son, un mot qui deviendrait indéchiffrable, ou qui vérifierait une autre étape, est écarté sans rien modifier dans la banque. Il n'y a ni palier ni regroupement.

## 2. Vérifications faites contre les sources du Zoo

Par un script jetable, gardé hors du dépôt, sur le `main` du 17/12/2026 :
- **Mots et graphèmes** : chaque `ecrit` est découpé par `segmente()` de `tools/exo_mots.py`, les règles mêmes qui fabriquent `WORD_POOL`. Résultat : 0 refus, et chaque graphème existe dans `GRAPH_SOUND` d'`exo-data.js`.
- **Étapes** : avec l'ordre par défaut (`DEFAULT_ORDER`), la `cible` de chaque item est bien l'étape la plus tardive de ses `etapes_requises` (0 écart).
- **Images** : les 11 cibles et leurs 33 distracteurs sont tous des clés de `COMPR_PICS`, avec l'emoji exact. Aucune image n'est inventée. Aucune paire interdite par `COMPR_APART` (poule/poulet, vélo/cycliste…) n'est dans un même tableau.
- **Déjà vu** : chaque mot est comparé à `WORD_POOL`, à `COMPR_PICS` et aux mots des fiches de lecture `tools/fiches-lecture/*.txt` (contenu par défaut de « Je lis »).
- **Identifiants** uniques ; le JSON se relit sans erreur.

Non vérifié : les contenus que les enseignants ont modifiés dans leurs réglages (textes de « Je lis », listes de J'écoute / J'écris, mots ajoutés à « Je comprends » par l'admin), qui sont en base. Aucune preuve pédagogique n'est apportée : les choix de mots et de distracteurs sont des propositions à relire.

## 3. Inventaire de couverture

Étapes de l'ordre par défaut qui ont au moins un item (71 items : 16 syllabes, 4 pseudo-mots, 28 mots lus, 11 mots-images, 12 dictées) :

| Étape | Syllabes | Pseudo-mots | Mots lus (adulte) | Mot → image (tablette) | Dictée (facultative) |
|---|---|---|---|---|---|
| voy | a, i, o, u | — | — | — | u |
| voy2 | é, è | — | — | — | — |
| l | la, li, lu, il | — | — | — | li |
| m | mi, mu, mé | lumi, mali | mule, lame, lime | — | mu |
| r | ru, ré, or | rilo, mura | mère, rira, ramé | mur | ri, mère |
| v | — | — | lavé, ovale, vive | vélo | — |
| t | — | — | pirate, tétine, tutu | tomate | tutu, moto |
| b | — | — | — | bébé | — |
| ou | — | — | toupie, fourmi, doudou | loupe | roulé |
| on | — | — | monde, ronde, bonté | savon | bonté |
| oi | — | — | tiroir, miroir, loir | poire | — |
| an | — | — | sandale, dimanche | lampe (graphème « am ») | manche |
| in | — | — | patin, lutin | lapin | pépin |
| eu | — | — | moteur, neuf, leur | feu | feu |
| ill | — | — | — | fille | — |

**Étapes sans aucun item (33)** : f, ch, s, n, j, z, p, c, d, g, au, h, en, ai, er, fr, fl, ain, oin, ian, k, gn, ph, gj, cs, es, elle, sz, y, ti, w, x, un. Il manque aussi des mots lus pour b et ill, et des syllabes après r. Le Zoo a des mots pour la plupart de ces étapes (`wordsFor`). Ce qui manque, ce sont des mots **nouveaux, familiers** et relus.

## 4. Ce qui demande un adulte, et les trous en autonomie

- **Adulte obligatoire** : syllabes, pseudo-mots et mots lus (48 items). L'élève lit à voix haute et l'adulte note « lu / pas lu ». La banque ne prévoit aucune reconnaissance vocale ; l'aide à l'écoute du Zoo n'a pas été évaluée pour cet usage.
- **Tablette seule** : les 11 mots-images (une seule réponse touchée), et la dictée avec le clavier de lettres du Zoo. Neuf dictées portent une écriture ambiguë : homophones (li/lit, ri/riz), é ou er final (roulé, bonté), même son écrit autrement (o/au/eau, an/en, in/ain, è/ai/ê, eu/œu). Un adulte tranche, ou l'on n'accepte que l'écriture attendue en le signalant à l'enseignant.
- **Trou en autonomie au début de la progression** : avant « r » (voyelles, l, f, ch, s, m), `COMPR_PICS` n'a aucune image dont le mot soit déchiffrable. Ces étapes ne se sondent donc qu'avec un adulte. Il faudrait de nouvelles images, ce qui sort de cette banque.
- **Mots-images jamais « nouveaux »** : les 11 mots illustrés viennent de `COMPR_PICS` et servent déjà à « Je comprends ». Un élève peut les avoir vus. Avoir des mots illustrés vraiment nouveaux demande de nouvelles images, non créées ici.
- **Images ambiguës signalées** dans `a_valider` : 🧱 mur ou briques (cible de `img-r-mur`), 💡 lampe ou ampoule (cible de `img-an-lampe`), 🔍 loupe (mot peut-être peu courant), et parmi les distracteurs 🔋, 🐔, 😂, 🎮, 🎉, 👸, 🍲. À essayer avec quelques élèves avant usage, ou à remplacer.
- **Mots à familiarité incertaine** : lime, ramé, ovale, loir.
- **Déjà vus dans « Je lis »** (fiches par défaut) : miroir, dimanche, lutin, neuf, leur (mots lus), pépin (dictée). Ils sont gardés, mais signalés.
- **Graphème moins fréquent** : `img-an-lampe` vérifie « am », pas « an ». C'est à compléter par un mot en « an ».

## 5. Reste à compléter (avant toute intégration)

1. Relecture par Gabriel : mots, distracteurs, familiarité, images ambiguës.
2. Couvrir les 33 étapes sans item, en priorité celles de début d'année (f, ch, s, n, p, d) et les sons complexes fréquents (au, ai, en, er, fr, fl), avec 2 ou 3 mots nouveaux par étape, vérifiés par `segmente()`.
3. Décider si les mots déjà présents dans le Zoo restent acceptés, ou s'il faut une liste réservée au diagnostic.
4. Si l'on veut de l'autonomie avant « r » : nouvelles images, à faire valider.
5. Seulement ensuite, et avec l'accord de Gabriel : intégration (non prévue ici).
