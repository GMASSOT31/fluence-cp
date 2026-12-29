# « Je distingue les homophones » — passation

**État (29/12/2026)** : **PR #634 publiée le 29/12/2026 avec l’accord de Gabriel (« ship it »), en même temps que les faits numériques (#635) et l’audit A01 / A02 (#636), réunis dans cette branche (§ 13). Aucune migration, aucune écriture en production pendant les essais ; essai sur un vrai iPad à faire.** Essais dans Chromium seulement (WebKit absent de l’environnement, aucun appareil réel : à essayer sur une vraie tablette et un vrai iPhone). Comptes et élèves fictifs uniquement (faux serveurs de `tools/`).

**Correctif de recette (27/12/2026, même PR #634, demandé après la reprise validée)** : (1) le diagnostic ne compte plus jamais comme une série réussie : même après un 4 sur 4, il faut les deux séries réellement réussies (ou le nombre réglé) ; le 4 sur 4 fait seulement passer l’astuce ; (2) « 🔊 Écouter la phrase » sur chaque question, diagnostic compris : la voix de l’appareil lit la phrase, le mot à trouver est remplacé par un silence, jamais dit ni épelé. Détail au § 4, choix à valider au § 10.

**Consolidation (28/12/2026, même PR #634, toujours en brouillon)** : (1) phrases « ses / ces » et « tout / tous » réécrites pour que le contexte impose une seule réponse (identifiants, équilibre, 19 familles et 456 phrases inchangés) ; (2) astuces précisées (met, m’est, c’est, s’est, ses, tout, tous, mais) et libellés de l’élève simplifiés ; (3) seconde relecture indépendante des 456 phrases ; (4) essais ajoutés : deux séries distinctes, aperçu sans récompense ni écriture, démo isolée ; (5) `main` (#633) fusionné dans la branche ; (6) recette intégrale comparée à `main` et simulation des trois PR #634, #635, #636 dans une copie jetable : § 13. Les arbitrages pédagogiques en attente (§ 10) ne sont pas touchés.

Demande : cahier des charges « Je distingue les homophones » et maquette validée (référence visuelle seulement : les boutons « Autre famille », « Démarrer le diagnostic », la liste « Mes familles » et le menu de vues étaient des contrôles de démonstration et ne sont pas dans l’interface de l’élève ; 10 questions et 19 familles comme au cahier des charges).

## 1. Ce qui est livré, en bref

1. **Une activité, un moteur, 19 familles indépendantes** : Catalogue › Index des activités › Français › **Orthographe** › « Je distingue les homophones », avec ▶ Essayer et ⚙ Réglages. Aucune famille n’en ouvre ni n’en ferme une autre.
2. **Une banque de 456 phrases originales** (24 par famille, 19 familles), séparée du moteur, identifiants stables.
3. **L’écran de l’élève** : astuce du Zoo, entraînement (aide après une erreur, la première réponse compte), série sans aide, révisions espacées. L’élève ne choisit jamais de famille : le Zoo en prend une à chaque passage.
4. **Le réglage enseignant** : familles (activer, ordre), phrases (modifier, ajouter, supprimer, rétablir), série et réussite, pour tous les élèves, une classe ou un élève.
5. **Le mode Simple** va jusqu’au CM2 et propose « Apprendre les homophones » du CE1 au CM2.
6. **Le suivi** dans la fiche de l’élève : les 19 familles, diagnostic, séries réussies, état, échéance de révision, filtres.

## 2. Fichiers

| Fichier | Rôle |
|---|---|
| `homophones-banque.js` (`ZooHomoBank`) | Le contenu : 19 familles, règle, astuce par forme, exemples, 24 phrases à trou chacune. Aucune règle de jeu. |
| `homophones.js` (`ZooHomo`) | Le moteur : règles pures (réglages, héritage, banque effective, choix de la famille, séries, états, révisions). Sans page ni serveur, lisible par Node. |
| `homophones-jeu.js` (`ZooHomoJeu`) | L’écran de l’élève (vue `v-homo` de zoo-connecte.html), branché par `window.ZooHomoCtx()`. |
| `homophones-enseignant.js` (`ZooHomoTeacher`) | La page de réglage du Catalogue et le bloc « Suivi des homophones » de la fiche. |
| `homophones.css` | Styles élève (`.hm-*`) et enseignant (`.hmt-*`). |
| `tools/test_homophones_banque.js`, `test_homophones_moteur.js`, `test_homophones.js`, `test_homophones_enseignant.js` | Essais (voir § 9). |

Fichiers existants touchés : `zoo-connecte.html` (vue, mission, exercice donné, aperçu, simulation), `exo-data.js` (`PATH_EXTRA` + `homo`), `enseignants.html` (chargement, enregistrement), `catalogue-registre.js`, `catalogue-enseignant.js`, `pedagogie.js` (exercice donné, parcours, fiche), `mode-simple.js`, `mode-simple.css`, `tools/build_test_pages.py`. Rien dans `explorateurs/`, rien dans le Zoo de Calcul (hors numéro de version d’`exo-data.js`).

## 3. Les 19 familles (ordre par défaut, du plus courant au plus complexe)

| # | Famille | Identifiant | Repère |
|---|---|---|---|
| 1 | et / est | `et-est` | CE1 |
| 2 | son / sont | `son-sont` | CE1 |
| 3 | a / à | `a-a` | CE1 |
| 4 | on / on n’ / ont | `on-ont` | CE1 |
| 5 | mes / mais / met / m’est | `mes-mais` | CE2 |
| 6 | ou / où | `ou-ou` | CE2 |
| 7 | ses / ces / c’est / s’est | `ses-ces` | CE2 |
| 8 | ce / se | `ce-se` | CE2 |
| 9 | -é / -er / -ait | `e-er` | CE2 |
| 10 | la / là / l’a | `la-la` | CE2 |
| 11 | dont / d’on / donc | `dont-donc` | CM1 |
| 12 | si / s’y | `si-sy` | CM1 |
| 13 | ni / n’y | `ni-ny` | CM1 |
| 14 | sans / s’en | `sans-sen` | CM1 |
| 15 | peu / peut / peux | `peu-peut` | CM1 |
| 16 | qu’elle / quelle / quel | `quel-quelle` | CM1 |
| 17 | leur / leurs | `leur-leurs` | CM1 |
| 18 | tout / tous | `tout-tous` | CM2 |
| 19 | qu’en / quand / quant | `quand-quant` | CM2 |

Le repère CE1 à CM2 est une indication pour l’enseignant, **jamais un verrou** : toutes les familles sont actives par défaut, quel que soit le niveau de l’élève. L’ordre ne sert qu’à choisir par laquelle le Zoo commence ; l’enseignant peut le changer.

**Contenu** : chaque famille a une règle courte, une astuce de substitution par forme (« On peut dire « était » »), des exemples contrastés et 24 phrases à trou (2 à 4 choix), équilibrées entre les formes, vocabulaire CE1–CM2, une seule bonne réponse. Aucune phrase n’est fabriquée pendant le jeu. Chaque phrase a un identifiant stable `famille:numéro` (un numéro n’est jamais réutilisé). La banque a été relue une seconde fois de façon indépendante : aucune réponse fausse trouvée, dix phrases ambiguës ou maladroites réécrites, plusieurs astuces reformulées. **Reste à faire relire par Gabriel** (voir § 10).

## 4. Règles du jeu

- **Diagnostic** : 4 questions par famille, 2 familles par passage, sans aide, sans correction (« C’est noté. »), suite automatique même après une erreur. Bilan à part, **par famille, sans moyenne** : 4 sur 4 = présumé acquis, **à confirmer** : l’astuce est passée, l’élève entre directement dans les séries sans aide ; 3 sur 4 = **à consolider** ; 2 ou moins = **à travailler** ; pas testé = **à découvrir** (état distinct). Aucune récompense. **Le diagnostic ne sert qu’à choisir le point d’entrée : il ne compte jamais comme une série réussie**, quel que soit son résultat.
- **Entraînement** (famille à travailler ou à consolider) : astuce du Zoo (règle, astuce par forme, exemples, « 🔊 Écouter l’astuce »), puis 10 questions. Bonne réponse : retour écrit « ✓ », mot inséré dans la phrase, suite automatique. Erreur : on reste, la tuile fausse est grisée, l’astuce de la forme s’affiche, l’élève réessaie. **Seule la première réponse compte** pour le score. « 🔊 Réécouter l’astuce » toujours disponible.
- **Série sans aide** (famille à confirmer) : 10 questions, pas d’astuce ; après une erreur la bonne réponse est montrée et la série continue.
- **Validation** : 80 % des premières réponses sur **deux séries réellement jouées et réussies**, toujours (`ZooHomo.need` = le réglage « séries », 2 par défaut ; avec 1 ou 3 séries réglées, il en faut 1 ou 3). Cas habituel : un entraînement puis une série sans aide. Après un 4 sur 4 au diagnostic : deux séries sans aide (l’astuce est passée) ; tant que la deuxième n’est pas réussie, la famille reste « À confirmer » (suivi « 1 sur 2 »). Avec le réglage « 1 série », la série unique est un entraînement (avec l’astuce), même après un 4 sur 4. Une série sans aide ratée renvoie à l’astuce et à l’entraînement ; les réussites déjà comptées sont gardées.
- **« 🔊 Écouter la phrase »** (entraînement, série sans aide, révision et diagnostic) : à la demande seulement, la voix de l’appareil lit ce qui est avant le trou, laisse un silence de 0,9 s pendant lequel le trou s’allume, puis lit la suite. **Le mot à trouver n’est jamais dit ni épelé** (`ZooHomo.sayGap` ne reçoit pas la réponse). La voix part dans le toucher de l’élève (tablettes) ; répondre, écouter la consigne ou changer d’écran arrête la lecture ; écouter ne compte pas comme une réponse et ne montre aucune aide. Mot incomplet (« termin__ », famille é / er / ait) : le mot entier est remplacé par le silence. Petit mot élidé devant le trou (« D’__ ») : dit en entier (« De »). Trou en tête de phrase : le trou s’allume et la voix lit la suite tout de suite.
- **Révisions espacées**, sans aide : la première 3 jours après la validation, la suivante 7 jours après cette révision, la dernière 21 jours après (les délais s’enchaînent : une révision faite en retard décale les suivantes). Une révision ratée remet la famille « à travailler ». Une série donnée par l’enseignant sur une famille acquise, avant l’échéance, ne fait pas sauter la révision prévue.
- **Choix de la famille à chaque passage** (`ZooHomo.pick`), parmi les familles actives de l’élève : série quittée depuis moins de 12 h (reprise) › révision due (la plus ancienne d’abord) › toutes les 3 séries, un diagnostic s’il reste des familles pas encore testées › une famille en travail **autre que celle de la série précédente** (fragile d’abord, puis à consolider, puis à confirmer) › sinon un diagnostic › sinon la seule famille en travail qui reste. Un élève qui échoue toujours sur une famille continue donc d’avancer sur les autres, et ne la retrouve jamais deux fois de suite tant qu’il reste autre chose à faire. Rien à faire = « Tu as tout fait pour le moment. Reviens bientôt pour réviser ! ».
- **Récompense** : une série réussie (entraînement, sans aide ou révision) = 2 pièces et un tour de roue, une seule fois, au moment de la validation. Jamais pour un diagnostic ni une série ratée ; rien si les récompenses du Zoo sont coupées, en mode Maison, ou si la case de l’activité est décochée. Revenir à l’écran ou appuyer deux fois ne redonne rien.
- **Reprise** : « Arrêter » garde la série (elle est enregistrée) ; elle reprend à la même question pendant 12 heures.
- **Accessibilité** : tuiles = boutons (clavier : Tab, Entrée, touches 1 à 4), cibles d’au moins 44 px (tuiles de 80 px), retour annoncé (`role="status"`), consigne à réécouter, anti double appui, une seule colonne sous 520 px.

## 5. Comment l’élève reçoit l’activité

| Cas | Réglage | Ce que voit l’élève |
|---|---|---|
| Homophones seuls | Mode Simple : « Apprendre les homophones » sans lettres ni lecture ; ou parcours réglé à `homo` seul | « Ma mission : les homophones », une série à chaque passage. Aucun parcours de lecture du CP n’est imposé. |
| Avec la lecture | Mode Simple : homophones + « Apprendre à lire » (CE1) | Une série d’homophones par jour, puis la mission de lecture. |
| Dans un parcours | Expert : « + » du parcours (classe, élève, étape) | **Une famille par étape** : une série à chaque son de la boucle, puis « À poursuivre » quand les sons sont finis. |
| Exercice donné | Fiche › « Insérer un exercice » › Orthographe | Une série de la famille choisie par l’enseignant (ou « Le Zoo choisit »), en tête de la mission jusqu’à une série réussie (avec « Le Zoo choisit », un diagnostic terminé compte aussi). |

Le même modèle de données sert dans les quatre cas. Sans aucun réglage d’homophones, **rien ne change** pour personne (essai E9).

## 6. Données (aucune migration)

- **Réglages** : `teacher_zoo_settings.settings.homo = { v, gen:{…}, classes:{id:{…}}, students:{id:{…}} }`, chaque niveau pouvant porter `order`, `off`, `n`, `pct`, `series`, `rev`, `reward`, `items`. Héritage clé par clé : élève › classe › réglage général › valeurs du Zoo. Un niveau revenu aux valeurs du dessus n’est plus enregistré (`ZooHomo.out`). `items[famille] = { drop:[ids], edit:{id:[phrase, réponse]}, add:[[id, phrase, réponse]] }` : seules les différences avec la banque du Zoo sont gardées. Le JSON des réglages est déjà transmis en entier à l’élève par `student_get_teacher_settings`.
- **Mode Simple** : `settings.simple.level[élève]` accepte `ce2`, `cm1`, `cm2` ; `settings.simple.goals[élève].homophones`.
- **Exercice donné** : `settings.assign[élève]` accepte `{type:"homo", fam:"<famille>"|"auto"}`.
- **Élève** : `student_progress.progress.homo = { v, fam:{famille:{st, d, w, m, ri, due, s, seen}}, run, last, tries, loop }`, écrit seulement si l’élève a commencé.
- Le serveur ne valide pas ces clés (JSON libre) : **aucune migration n’est nécessaire**, aucune n’a été préparée. Les pièces et la roue suivent le circuit existant des activités de lecture (comme « J’infère »).

## 7. Côté enseignant

- **Catalogue › Index › ⚙** ouvre la page « Je distingue les homophones » (fil d’Ariane « Catalogue › Index › Français › Orthographe ») :
  - « Régler pour » : tous mes élèves, une classe ou un élève (★ = réglages propres) ; « Revenir aux réglages … » en deux gestes.
  - **Familles et ordre du parcours** : case d’activation, repère de niveau, nombre de phrases, ↑ ↓, ✎.
  - **Contenu : [famille]** : astuce (lecture seule), une ligne par phrase (texte avec `__` pour le trou, bonne réponse, aperçu de la phrase complétée, Supprimer), « + Phrase », « ▶ Essayer cette famille », « Rétablir les phrases du Zoo ». Une phrase invalide (pas de trou, deux trous, pas de point final, pas de réponse, phrase déjà présente dans la famille) est refusée avec un message, **sans perdre la saisie ni rien enregistrer**. Une banque trop petite (moins de 4 phrases) est signalée et la famille n’est plus proposée à l’élève, sans perte de données.
  - **Série et réussite** : questions (4 à 20), réussite demandée (50 à 100 %), séries à réussir (1 à 4), révisions en jours (une saisie illisible ou hors bornes est refusée avec un message, rien n’est effacé ; champ vide = pas de révision), récompense.
  - Tout s’enregistre tout de suite par l’enregistrement habituel (`pedaSave`, fusion à trois de `saveTeacherSettings`).
- **▶ Essayer** : choix d’une famille, vrai écran en aperçu (`?apercu=1`), rien n’est écrit.
- **Fiche de l’élève** : « 📝 Suivi des homophones · Familles indépendantes », affiché si l’élève a les homophones (mode Simple, parcours, exercice donné, réglages propres) ou a déjà commencé : 19 lignes, « Diagnostic x sur 4 / non testé », « Séries réussies x sur 2 », état (À découvrir, Fragile, À consolider, À confirmer, ✓ Acquis) avec le score de la dernière série, échéance de révision ; filtres Toutes / À travailler / Acquises / Révision due / Non testées. Aucune moyenne.
- **Mode Simple** : « Quel niveau ? » GS, CP, CE1, CE2, CM1, CM2 ; « Apprendre les homophones » proposé du CE1 au CM2 (grisé avec « À partir du CE1 » en GS et au CP). Aucun autre contenu n’a été inventé pour le CE2, le CM1 ou le CM2 : les autres apprentissages y sont grisés (« Jusqu’au CE1 »). Colonne « Homophones » du tableau seulement si un élève de la liste l’a.

## 8. Limites connues

- **Chromium seulement** ; aucun appareil réel (ni iPad, ni iPhone, ni ancien iPad iOS 12). Les fichiers élève sont écrits en ES5 / ES2018 et vérifiés à l’analyse (acorn `ecmaVersion: 2018`), sans essai sur l’appareil.
- **Voix** : consigne, astuce et phrase à trou dites par la voix de l’appareil (pas d’enregistrement du Zoo), à la demande pour la phrase. Essayée avec une fausse voix dans Chromium, **jamais entendue sur une vraie tablette** : la durée du silence, la prononciation de certains morceaux (« est » en début de morceau, « plus ») et le départ de la voix sur iPhone / iPad restent à écouter. Si l’appareil n’a pas de voix française, le bouton ne dit rien (comme les autres 🔊 du Zoo). Certaines phrases restent une phrase correcte sans le mot (« Tu as… ton cartable. ») : l’écoute aide à lire, l’écrit reste nécessaire pour répondre.
- **Hors classe et parcours GS à la carte** : l’activité n’y est pas proposée (elle n’a pas de « cible » fixe à attribuer hors classe ; à décider). `tools/test_hors_classe_catalogue.js` le contrôle explicitement : le jour où elle y entre, retirer ce contrôle.
- **Élève au parcours GS** : les homophones ne s’ajoutent à la mission que s’ils sont seuls.
- **Ma classe** : dans une boucle de parcours, l’étape « homophones » compte comme les autres (une série par son, colonne 📝 de la grille, prochaine étape) tant que le Zoo a une série à proposer. Avec un parcours fait des **seuls** homophones, aucun son n’est « validé » : la barre 📖 reste vide et le suivi se lit dans le bloc dédié de la fiche.
- **Réglages d’une classe ou d’un élève** : le contenu d’une famille modifié à ce niveau remplace celui du niveau au-dessus pour cette famille (pas de fusion fine) ; annuler tous les changements hérités revient aux phrases du Zoo pour cette classe ou cet élève (`items[famille] = {}`), « Rétablir » revient au niveau au-dessus. Les astuces ne sont pas modifiables.
- **Page enseignant restée ouverte depuis avant la mise en ligne** : comme pour tout nouveau réglage, une ancienne page qui enregistre ne connaît pas `settings.homo` et peut l’effacer (la protection serveur `zoo_keep_exo_settings` ne couvre pas cette clé ; l’y ajouter demanderait une migration, non préparée). À la publication : demander de fermer et rouvrir l’onglet.
- **Huit phrases « d’on »** suivent le même moule (« __ ne sait … ») : la forme est rare, c’est voulu pour rester sans ambiguïté.
- La page d’essai de l’espace enseignant se rafraîchit une fois juste après son ouverture (déjà le cas sur `main`) : les essais attendent qu’elle soit stable.

## 9. Essais

```
python3 tools/build_test_pages.py
node tools/test_homophones_banque.js        # 8 cas : 19 familles, 456 phrases, structure, équilibre, unicité, identifiants
node tools/test_homophones_moteur.js        # 15 cas : réglages, héritage, banque, diagnostic (jamais une série réussie), 80 % × 2 séries distinctes, révisions (horloge de test), choix automatique, phrase à écouter sur les 456 phrases
node tools/test_homophones.js               # 16 cas : écran de l’élève (ordinateur, 375 et 320 px), « Écouter la phrase » (fausse voix), diagnostic parfait puis 1re et 2e série, démo sans homophones
node tools/test_homophones_enseignant.js    # 11 cas : index, aperçu (série gagnée sans récompense ni écriture), réglages, mode Simple, exercice donné, parcours, suivi, téléphone
python3 tools/check_syntax.py
```

`CAPTURES=dossier` devant les deux derniers pour obtenir les images. Horloge de test : `window.__homoNow` ; transitions courtes : `window.__homoFast`. Résultats et non-régression : § 13 et description de la PR.

## 10. Décisions attendues de Gabriel

1. **Relecture de la banque par Gabriel** (456 phrases, astuces) avant toute publication. Deux relectures indépendantes ont été faites (27 et 28/12/2026, 456 phrases relues une à une, chacune essayée avec toutes les autres formes de sa famille) : aucune faute de français, aucune bonne réponse fausse. **Corrigé le 28/12/2026** :
   - « ses / ces » : toute phrase en « ses » parle du corps, de la famille ou dit « propres » (ses-ces:1 « Lina a rangé __ propres affaires, pas celles de son frère. », :2 « Le bébé ouvre __ petits yeux. », :3 « Mamie embrasse __ petits-enfants. », :5 « Tom ressemble beaucoup à __ parents, surtout à sa mère. ») ; toute phrase en « ces » montre (ses-ces:11 « __ deux livres-là sont à toi. »). L’exemple du cahier « Lina a rangé ses affaires. » reste dans les exemples de l’astuce (réponse montrée). Contrôlé par l’essai B8.
   - « tout / tous » : tout-tous:22 « Mes amis sont __ venus. »
   - Astuces : « met » (« C’est le verbe mettre : on peut dire « mettra ». Le sujet est il, elle, on ou un nom. » ; « mettait » sonnait comme « m’était »), « m’est » (« lui est »), « c’est » (« ce n’est pas » ; « cela est » sonnait faux sur quatre phrases et reste dans la règle), « s’est » (« je me suis »), « ses » (« son » ou « sa » au singulier), « tout » et « tous », « mais » (« pourtant »), « + » remplacé par « et », « -ci » et « préposition » dits simplement ; règles « avec il, elle, on ou un nom ».
   - Libellés de l’élève : « Touche le bon mot. », « Si tu ne sais pas, essaie quand même. », « Tu le sais déjà bien. », « Presque ! On va s’entraîner un peu. », « … et c’est gagné. », « Tu sais maintenant bien écrire « … ». », après une erreur « Pas tout à fait. Rappel pour « et » : on peut dire « et puis ». Vérifie, puis essaie encore. », au deuxième essai « Indice : le mot est devant un verbe… ».
   **Laissé en l’état, à trancher par Gabriel** :
   - « Regarde __ nuages ! » (exemple du cahier) et « Tu vois __ oiseaux, là-haut ? » : « ses » demanderait un possesseur que la phrase n’a pas ; un « -là » les verrouillerait tout à fait.
   - « Merci pour __ ! » : « Merci pour tous » existe, mais rare.
   - Au deuxième essai, l’indice de quelques familles cite le mot (« d’on ne sait où », « j’ai tout compris ») : c’est une aide forte, après deux erreurs, à l’entraînement seulement.
   - Écoute, à entendre sur tablette : « plus » après un trou (on-ont:11 et 15, ni-ny:14, 15, 19, 20 : la voix peut dire le « s »), « est » en tête de morceau (ou-ou:14, quel-quelle:13 et 20, tout-tous:3, quand-quant:13), « CE2 » (et-est:17) ; famille é / er / ait : le verbe entier n’est pas dit.
   - Affichage : l’espace devant ? ! : ; est une espace ordinaire (un signe peut passer seul à la ligne sur un écran très étroit).
2. Récompense : 2 pièces et un tour de roue par série réussie (comme « J’infère ») : convient-il ?
3. Mode Simple avec la lecture : une série d’homophones **par jour** avant la lecture : convient-il ?
4. Faut-il proposer l’activité hors classe ?
5. **Entrée après un diagnostic à 4 sur 4** : deux séries **sans aide** (choix fait : l’astuce est passée, elle revient après une série ratée). Autre lecture possible : une série d’entraînement sans l’écran d’astuce, puis une série sans aide.
6. **Écoute de la phrase** : le trou est un **silence** de 0,9 s avec le trou allumé (choix fait). Autre possibilité du cahier : dire « blanc » (écarté par défaut : « blanc » est aussi un adjectif, « Le chat blanc dort »). Trou en tête de phrase (59 phrases) : pas de silence audible, la voix part dans le toucher ; mot incomplet (« termin__ ») : le mot entier n’est pas dit (la voix lirait « termain »). Écoute à la demande seulement, jamais automatique.
7. Après une série ratée, les réussites déjà comptées sont gardées (les deux séries réussies ne sont pas forcément de suite) : convient-il ?
8. Publication : voir § 11.

## 11. Plan de publication (rien n’est fait sans accord)

1. Relecture de la banque par Gabriel, corrections éventuelles dans `homophones-banque.js` (les numéros des phrases ne changent pas).
2. Essai sur une vraie tablette (élève) et un vrai téléphone (enseignant).
3. Accord explicite de Gabriel, puis fusion de la PR sur `main`, dans l’ordre conseillé au § 13 si les PR #635 et #636 sont aussi retenues (GitHub Pages publie `main`) ; attendre la fin de la mise en ligne et vérifier la page publiée.
4. **Aucune migration à appliquer.** Retour arrière : annuler la fusion ; les réglages `settings.homo` et la mémoire `progress.homo` déjà écrits seraient simplement ignorés par l’ancien code.

## 12. Captures (comptes fictifs, Chromium)

Dans `docs/homophones/captures/` : `eleve-astuce`, `eleve-diagnostic`, `eleve-erreur`, `eleve-bonne-reponse`, `eleve-bilan-diagnostic`, `eleve-bilan-1280`, `eleve-astuce-375`, `eleve-question-375`, `eleve-ecouter-la-phrase` (série sans aide), `eleve-diagnostic-parfait-premiere-serie` (élève) ; `enseignant-apercu-ecouter` (▶ Essayer), `enseignant-index`, `enseignant-reglage`, `enseignant-contenu`, `enseignant-suivi`, `enseignant-telephone`, `simple-niveaux`, `simple-apprentissages` (enseignant).

## 13. Coexistence avec les PR #635 et #636 (simulation du 28/12/2026)

Trois PR en brouillon partent du même `main` (`0ed0cb9`) : **#634** homophones (cette branche, `main` déjà fusionné dedans), **#635** faits numériques (`b63e6d1`), **#636** audit A01 / A02 (`217408e`). Je n’ai touché ni aux branches #635 et #636 ni à `main` : tout ce qui suit a été fait dans une **copie jetable** du dépôt, jamais poussée.

### Conflits attendus (git, deux à deux)

| Paire | Fichiers en conflit | Nature |
|---|---|---|
| #634 × `main` | aucun | la branche contient déjà `main` |
| #634 × #636 | `enseignants.html` | un seul numéro : `pedagogie.js?v=` (127 d’un côté, 128 de l’autre) |
| #635 × #636 | `enseignants.html` | le même numéro `pedagogie.js?v=` |
| #634 × #635 | `CLAUDE.md`, `tools/README.md`, `catalogue-enseignant.js`, `enseignants.html`, `mode-simple.js`, `zoo-connecte.html` | les deux modules s’accrochent aux mêmes endroits (voir ci-dessous) |

### Comment les résoudre (#634 × #635) : garder les deux, jamais choisir un côté

- `CLAUDE.md`, `tools/README.md` : deux paragraphes (ou deux groupes de lignes) ajoutés au même endroit : garder les deux.
- `catalogue-enseignant.js`, fonction `draw` : garder la page `homo` **et** la page `faits` (`if (state.page === "homo" && window.ZooHomoTeacher) … else if … "index" … "module" … else if (state.page === "faits" && window.ZooFaitsTeacher) drawFaits(root); else drawHome(root);`).
- `enseignants.html` (lignes très longues, git montre la ligne entière) : garder `window.pedaHomo=ZooHomo.clean(cfg.homo);` **et** `window.pedaFaits=ZooFaits.clean(cfg.faits);` ; dans `collectSettings`, garder `homo:ZooHomo.out(window.pedaHomo)` **et** `faits:faitsOut()` (avec la fonction `faitsOut`) ; garder les trois balises des faits numériques ; numéros de version : un numéro plus grand que les deux (`mode-simple.js?v=10`, `pedagogie.js?v=130` dans la simulation).
- `mode-simple.js` : les deux PR ajoutent les mêmes niveaux CE2, CM1, CM2 (une seule liste à garder ; seul le sous-titre du CE1 diffère, « Cours élémentaire 1 » ici, « Cours élémentaire » dans #635 : aucun essai n’en dépend) ; colonnes du tableau : une colonne facultative pour « Homophones » et pour « Faits » (`!(G.opt || G.id === "homophones") || un élève de la liste a cet apprentissage`, avec `data-cols`).
- `zoo-connecte.html`, portes Français / Maths (`porteState`) : `any` compte `g.homophones` **et** `g.faits` ; la porte Français s’ouvre avec `g.homophones`, la porte Maths avec `g.faits`.

Aucun fichier propre aux homophones (`homophones*.js`, `homophones.css`, leurs essais, cette passation) n’est touché par #635 ni par #636.

### Essai qui devait s’adapter : T7 (mode Simple)

`tools/test_homophones_enseignant.js` T7 exigeait que le mode Simple n’ait **que** quatre apprentissages en plus des homophones : il échouait dès que #635 ajoute « Apprendre des faits numériques ». Il contrôle maintenant ce qu’il voulait vraiment protéger : les quatre apprentissages d’avant gardent **exactement** leurs niveaux et leur ordre (rien d’inventé au-delà du CE1) ; un apprentissage de plus n’est accepté que s’il est **nommé** dans l’essai (`AUTRES = ["faits"]`) ; un apprentissage inconnu ou un niveau ajouté fait toujours échouer. Il passe sur cette branche seule et sur les trois PR réunies.

### Ordre de fusion conseillé (aucune fusion faite, décision de Gabriel)

1. **#636** d’abord : petit correctif, sans conflit avec `main`.
2. **#635** ensuite : un seul conflit, le numéro `pedagogie.js?v=` (mettre un numéro plus grand que les deux).
3. **#634** en dernier : je peux remettre cette branche à jour avec `main` et résoudre moi-même les six fichiers ci-dessus, **sans toucher aux autres branches**, puis relancer la recette avant l’accord final.

Si #634 passe avant #635, c’est la branche #635 qui devra faire cette même résolution (mêmes six fichiers, même règle « garder les deux »). Dans les deux cas, après chaque fusion : relancer les essais des deux modules et `test_mode_simple*.js`, attendre la mise en ligne, fermer et rouvrir l’onglet.

### Résultats (faux serveurs, Chromium ; aucun compte réel, rien envoyé)

Les suites qui ouvrent un navigateur ont été lancées à plusieurs en même temps ; toute suite en échec a été relancée seule avant d’être comptée. Sur `main`, je n’ai pas relancé les 100 suites jusqu’au bout : seulement un début de liste (23) et **toutes** les suites en échec sur la branche ou sur la copie réunie, pour savoir si l’échec vient d’ici.

| Copie | Suites | Réussies | En échec | Dont propres à la copie |
|---|---|---|---|---|
| `main` (`0ed0cb9`), témoin partiel | 36 sur 100 | 21 | 15 | — |
| Branche #634 (`main` fusionné) | 104 | 89 | 15 | **0** |
| #636 + #635 + #634 réunies (copie jetable) | 110 | 96 | 14 | **0** |

- (Depuis le 29/12/2026, ces suites sont auditées et réparées : [recette générale](../recette/avancement.md), PR en brouillon.) Les 15 suites en échec sur la branche échouent **aussi sur `main`**, sans rapport avec les homophones : `test_contenu_echecs`, `test_donner_hors_classe`, `test_traversee_du_pion`, `test_safari_touch`, `test_recompenses_gs`, `test_gs_recette`, `test_plafond_hors_classe`, `test_intro`, `test_intro_eleve`, `test_lionceau`, `test_mascotte_saisons`, `test_modules_francais`, `test_explorateurs_prive_fonction`, `test_explorateurs_record`, `test_explorateurs_webkit` (`…_prive_fonction` se lance par un script SQL à part, `…_webkit` demande un navigateur WebKit absent ici, `…_record` échoue sur `main` à « temps vérifié gardé » : à signaler au chantier des Explorateurs, je n’y ai pas touché).
- Trois suites ont échoué sous la charge puis réussi seules (`test_demo_lecture`, `test_recette_simple_expert`, `test_mode_hors_classe`) ; dans la copie réunie, quatre (`test_recette_mobile`, `test_parcours_cp_visuel`, `test_etapes_catalogue`, `test_echecs_cible`).
- Dans la copie réunie : les quatre suites des homophones, les quatre des faits numériques, `test_mode_simple`, `test_mode_simple_fiche`, `test_portes_eleve`, `test_recette_integrale` et les huit suites du Catalogue passent ; `python3 tools/check_syntax.py` et la lecture Safari 12 (ES2018) de `zoo-connecte.html`, `labo-calcul.html`, `mode-simple.js` passent.
- La PR #636 a reçu un commit de plus pendant ce travail (`6d2e96e`, `labo-calcul.html`, `zoo-connecte.html`, un essai) : il s’ajoute **sans conflit** à la copie réunie ; relancés dessus : les quatre suites des homophones, `test_faits`, `test_mode_simple`, `test_portes_eleve`, `test_calcul_cadre_lent`, tous réussis (pas la recette entière).
- Limites : Chromium seulement, voix de l’appareil simulée, aucun appareil réel ; la simulation ne vaut que pour les trois commits cités (une PR qui bouge demande de la refaire).

### Intégration et publication du 29/12/2026 (accord de Gabriel : « ship it »)

Les trois lots sont réunis **dans cette branche**, dans l’ordre conseillé, sans toucher aux branches des deux autres PR : `main` (`0ed0cb9`) + #636 (`937df58`, dernière version : la mémoire des faits numériques restée sur la tablette part avant d’ouvrir « Jouer » ou la « Boutique ») + #635 (`b63e6d1`) + #634 (`1bbaaa3`). Une seule fusion sur `main` (celle de la PR #634) publie donc les trois lots en une fois, et l’arbre publié est exactement celui qui a été essayé.

- Conflits : ceux décrits plus haut, résolus de la même façon (`pedagogie.js?v=130`, `mode-simple.js?v=10`). En recollant `mode-simple.js`, une ligne `COLS.forEach(…)` s’était retrouvée en double : retirée, contrôle de syntaxe repassé.
- Seule retouche hors des homophones : `tools/test_faits_cadre.js` (lot #635) attendait encore « rien n’est perdu », texte retiré volontairement par #636 ; il contrôle maintenant qu’il y a une seule carte d’attente, la carte commune, sans promesse. La série gardée sur la tablette reste vérifiée par l’état.
- Recette complète de l’arbre intégré (faux serveurs, Chromium, aucun compte réel) : 111 suites, **96 réussies, 15 en échec, les mêmes 15 que sur `main`** (liste plus haut), donc aucune propre à l’intégration. Deux suites relancées seules : `test_gs_carte` (échec sous la charge, réussie seule) et `test_calcul_cadre_lent` (177 cas depuis `937df58`, plus de huit minutes quand tout tourne à la fois : coupée par ma limite de temps, réussie seule). Contrôle de syntaxe et lecture Safari 12 : réussis.
- Cas « plus de 20 s sans réponse » rejoué une fois sur l’arbre intégré : une seule carte, sans promesse ; au retour du réseau la série de faits numériques est sur le serveur avant l’ouverture du cadre, une seule fois (le risque relevé le 28/12/2026 est levé par `937df58`).
- Restes connus : l’ancienne carte d’attente de `calcul/faits-jeu.js` n’est plus atteinte (code mort à retirer) ; aucun appareil réel essayé (iPad à faire) ; voix de l’appareil simulée.
