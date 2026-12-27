# Les Explorateurs — passation

Jeu d’orientation de la salle de jeux : l’élève retrouve trois animaux dans une ville en 3D, d’abord sur le plan, puis avec ses
yeux, puis sans radar grâce à un repère. Repris d’un prototype privé de Gabriel (25/12/2026).

**État : PR #629 fusionnée sur `main` le 25/12/2026 par le compte de Gabriel, en ligne (pages du jeu vérifiées sur
zoodelecture.fr : Paris s’ouvre en 3D, la carte du quartier est refusée hors du Zoo, aucun fichier privé). Aucune
migration appliquée. Chromium seulement : aucun essai sur un vrai iPhone ou iPad, WebKit absent de l’environnement.**

## Lot du 27/12/2026 : deux minutes, record de classe, carte privée (PR en brouillon, RIEN de publié ni d’appliqué)

[Recette et images](recette-deux-minutes.md) · [Carte privée](acces-prive.md)

### La partie de deux minutes

- 120 secondes réelles à partir de « Jouer ! ». Gagné seulement si le troisième animal est rejoint avant 00:00 ; l’animation peut finir après.
- La pause, la page cachée et la veille n’arrêtent pas le chrono (dit sur l’écran de pause : « Le chrono continue »). C’est voulu : sinon une
  pause permettrait d’étudier le plan gratuitement. Le temps suit la plus avancée de deux horloges, donc changer l’heure de la tablette n’aide pas.
- Perdu : « Temps écoulé », nombre d’animaux trouvés, Rejouer ou Retour. Ni pièce ni record ; la partie est comptée comme les autres jeux.
- Les missions sont maintenant tirées parmi des suites de longueur proche (`EPREUVE` et `epreuves` de `moteur.js`). Avant, près d’une partie sur deux à Paris
  demandait plus de 80 secondes de marche : injouable en deux minutes et injuste pour un record.

### Le record de la classe

- **Migration `20270101_explorateurs_record_classe.sql` : écrite et essayée en local, NON appliquée.** Sans elle, le jeu marche avec le record personnel seul.
  Retour arrière : [record-classe-retour-arriere.sql](record-classe-retour-arriere.sql).
- Circuit à part, et non `student_submit_score` : ce jeu a besoin d’une partie ouverte et chronométrée par le serveur. Les autres jeux ne changent pas.
- Le serveur ouvre la partie (`student_explo_start`), puis vérifie à la fin (`student_explo_finish`) : session, élève, classe, carte permise, partie unique,
  temps entre 25 et 120 s, écart de 5 s au plus avec sa propre horloge. Les pièces sont versées une seule fois (`student_explo_reward`).
- **Toutes les pièces sont décidées par le serveur au moment du gain, celle de l’objectif comprise** (27/12/2026, seconde relecture ; avant, la page la donnait et
  l’annonçait avant la réponse). `gain` = total de la partie : 1 objectif, 3 record battu, 10 record pris. La page ne crédite et n’affiche rien avant la réponse.
  Refus (gel, Mode Maison, récompenses coupées, suspension, classe changée, carte retirée) : aucune pièce, « Cette partie ne compte pas pour le record de la classe ».
  Temps que le serveur ne peut pas vérifier (réponse arrivée trop tard) : pas de record, la pièce de l’objectif seule.
- **Sans la migration** (état actuel de la base) : la page relit au moment du gain le mode, la classe et les réglages, avec les fonctions déjà en ligne (`student_mode`,
  `student_session_profile`, `student_get_teacher_settings`), puis donne la pièce avec la sauvegarde habituelle, ou rien.
- **Pas de réponse, ou page quittée pendant l’attente** : la partie gagnée reste notée sur la tablette (`zoo_explo_attente`, un jour au plus : identifiant interne de
  l’élève, partie, temps) et elle est présentée de nouveau à l’ouverture du Zoo, à l’accueil, dans la salle de jeux, au retour du réseau. Le serveur ne paie qu’une fois la même partie ; à l’appel
  répété, `deja` dit ce qui a été versé. À l’écran : « Pas de réseau : ta partie sera vérifiée plus tard », puis un message quand la pièce arrive.
- Démo, aperçus, Mode Maison et hors classe : inchangés (`exploJuge` faux, `winCoin` comme les autres jeux).
- **Tout est revérifié au moment du versement** (correction du 27/12/2026, relecture ; avant, seulement le Mode Maison) : élève, classe et enseignant non suspendus, même
  classe qu’au départ, carte toujours permise, ni gel ni Mode Maison, récompenses actives. Un refus est **définitif** (`zoo_explo_runs.forfeited`), même si tout
  redevient normal ensuite : c’est la règle de `student_submit_score`, qui ne verse jamais plus tard, et non celle des cadeaux de l’enseignant, qui attendent.
  Le temps, lui, reste acquis : il a été vérifié à la fin de la partie.
- **Un élève suspendu n’est ni montré ni compté** ; réactivé, il retrouve son temps. Différence voulue avec les neuf autres jeux, qui comptent encore les
  élèves suspendus dans leur classement (non modifiés ici).
- Un record par carte et par règle (`paris:e1`, `buffon:e1`), au dixième de seconde ; à égalité, le premier garde le record. Primes habituelles : +10 si on prend
  le record à un camarade, +3 pour son propre record, pièce de l’objectif comprise. Affiché avant de jouer et à la fin, avec prénom et avatar.
- Ne comptent jamais : partie perdue ou quittée, Mode Maison, hors classe, récompenses désactivées, élève suspendu, carte non permise.
- **Les anciens records personnels sont gardés** (`progress.hi.explo.best`) mais ne prouvent rien et ne sont plus comparés : ils étaient sans limite de temps et
  toutes cartes mêlées. Les nouveaux sont dans `progress.hi.explo.cartes`.
- Modifier une carte, une vitesse ou l’épreuve oblige à changer `REGLE` : l’essai du moteur échoue tant que ce n’est pas fait.

### Limites

- **Ce que le serveur ne peut pas garantir** : il sait combien de temps a passé, pas que l’élève a joué. Une personne qui détourne la session d’un élève pourrait
  ouvrir une partie, attendre et annoncer un temps plausible. Les bornes et l’horloge du serveur empêchent les temps impossibles, pas celui-là.
- Un gel qui commence **et** finit pendant la même partie n’est pas vu : le serveur juge la situation au départ, à la fin et au versement.
- Partie restée sans réponse (réseau coupé, page fermée) : elle est jugée quand le réseau revient, pas à l’instant où elle a été gagnée. Une suspension ou un gel
  commencé et terminé pendant la coupure n’est donc pas vu, et la partie est alors payée, une fois, dans la journée.
- Les neuf autres jeux donnent encore la pièce de l’objectif sans relire les réglages (non modifiés, hors périmètre).
- Une nouvelle `REGLE` sans sa ligne dans la migration est refusée par le serveur, donc sans pièce : toujours changer les deux ensemble (l’essai du moteur le rappelle).
- Les parties se ressemblent sans être identiques (31 à 66 s de marche selon le tirage).
- Une tablette très lente marche moins vite dans le jeu. Un réseau qui répond en plus de 5 s ne compte pas pour le record de classe (dit à l’élève).

### Vieil iPad (iOS 12) : simulé, jamais essayé en vrai

Sans WebGL, le jeu passe au rendu 2D (vue du haut, vue de derrière et vue « yeux » dessinées simplement). Corrigé le 27/12/2026 : quand le module 3D échouait avant que le jeu
l’attende (syntaxe ou fonction inconnue de Safari 12), « Jouer ! » restait gris 10 secondes ; c’est maintenant immédiat (`page.js`). Essai : `node tools/test_explorateurs_sans_webgl.js`.

### Ce qui reste à Gabriel

1. Essayer sur un vrai iPhone, un vrai iPad et un vieil iPad de l’école (chrono lisible, difficulté des deux minutes).
2. Donner son accord pour la migration du record, puis pour la fusion (dans cet ordre).
3. Pour la carte privée : exporter les photos dès maintenant, puis suivre [acces-prive.md](acces-prive.md).

## Ce qui est fait (25/12/2026)

| Demande | État |
|---|---|
| Moteur séparé des cartes | Fait : une carte = un fichier `carte.json` + une ligne du registre, aucun code à changer |
| Carte publique Paris (tour Eiffel) | Fait, d’après OpenStreetMap, attribution affichée dans le jeu |
| Carte de quartier pour des classes choisies | Fait : « Quartier Buffon » (centre de Colomiers), d’après OpenStreetMap, ajoutée au dépôt le 25/12/2026 **sur décision de Gabriel**. Carte `autorisee` : cachée tant que l’administrateur n’a coché aucune classe |
| Carte familiale privée | Mécanisme écrit et essayé avec des données inventées le 27/12/2026, non activé. Aucune donnée réelle |
| Trois vues, commandes tactiles | Fait et essayé (du haut, de derrière, avec mes yeux) |
| Missions, radar, repères | Fait : trois missions par partie, toutes joignables à pied |
| Mode Photographe (adulte) | Fait : page à part, administrateur connecté seulement, photos gardées sur l’appareil, export ZIP |
| Salle de jeux | Fait : tuile, achat, partie, fin de partie, pièce de l’objectif, meilleur temps personnel ; record de classe écrit, non appliqué |
| Rendu de secours | Fait : dessin 2D si la 3D manque ou se perd en cours de partie |

## Fichiers

- `explorateurs/index.html`, `explorateurs.css`, `page.js` : page du jeu des élèves (aucune commande d’adulte).
- `explorateurs/moteur.js` (`ZooExplo`) : monde, collisions, commandes, caméras, missions, zones joignables. Sans navigateur ni 3D : se charge aussi dans Node pour les essais.
- `explorateurs/formes.js` (`ZooExploFormes`) : animaux, explorateur, repères dessinés (tour, clocher, fontaine, manège, statue, arche, mât…). Aucune photo.
- `explorateurs/rendu-3d.js` : rendu Three.js (module, seul fichier à charger `vendor/three.module.min.js`, version 0.160.0, licence MIT dans `vendor/three.LICENSE.txt`).
- `explorateurs/rendu-canvas.js` : rendu de secours.
- `explorateurs/jeu.js` (`ZooExploJeu.lance`) : boucle de jeu, joystick, vues, missions, radar, pause, voix.
- `explorateurs/acces.js` (`ZooExploAcces`) : quelles cartes peut-on ouvrir (voir plus bas).
- `explorateurs/photographe.html`, `photographe.js`, `photographe.css` : mode adulte. `adulte.js` : vérification de l’administrateur, commune aux deux pages d’adulte.
- `explorateurs/carte-privee.html`, `carte-privee.js`, `carte-privee.css`, `import-prive.js` : écran « Carte privée » et lecture d’un export.
- `explorateurs/cartes/index.json` : registre ; `cartes/paris/carte.json` ; `cartes/essai/carte.json` (ville imaginaire, jamais proposée aux élèves).
- Zoo : `zoo-connecte.html` (`GAMES` entrée `explo`, `startExplo`, `exploMaps`, `exploRecord`, `exploWin`, `EXPLO_PRIVE`), `img/arcade/explo.jpg`.
- Enseignant : `enseignants.html` (Réglages généraux › « Les Explorateurs » : `renderExplo`, `exploClean`, `window.pedaExplo`).
- Outils : `tools/explorateurs_carte.py`, `tools/explorateurs-cartes/paris.json`, `tools/explorateurs_verifie.js`, `tools/explorateurs_essai.py`.

Les scripts de la page des élèves sont écrits pour les anciens iPad (syntaxe de 2018, vérifiée par l’essai). Le rendu 3D,
lui, demande un navigateur récent ; sinon le rendu de secours prend la suite.

## Une carte

`carte.json` (format 1) : `id`, `titre`, `sousTitre`, `lieu`, `version`, `mention`, `source` (nom, attribution, licence, lien,
date), `projection`, `limites`, `sol`, `depart` (point et cap), `noms`, `voies`, `batiments`, `zones` (eau, parc, place, sable),
`arbres`, `reperes`, `missions` (animaux, cachettes). Repère : x vers l’est, z vers le sud, 0,45 unité par mètre.

On marche sur les voies (ponts compris), dans les parcs et les places, jamais dans l’eau ni dans un bâtiment.

**Ajouter une carte publique** :
1. écrire `tools/explorateurs-cartes/<id>.json` (cadre, origine, repères publics nommés dans OpenStreetMap, point de départ) ;
2. `python3 -I tools/explorateurs_carte.py <id> --telecharge --ecrire` : télécharge l’extrait public, écrit la carte, l’inscrit au registre, puis la fait vérifier par le vrai moteur (départ posé sur une voie, cachettes injoignables retirées, refus si la carte n’est pas jouable) ;
3. relancer `node tools/test_explorateurs_moteur.js`.

Une définition rangée dans `tools/explorateurs-osm/<id>.definition.json` (dossier ignoré par git) reste locale : la carte
produite va dans `tools/explorateurs-osm/cartes/` et n’est ni versionnée ni publiée. C’est la place d’une carte en attente
d’une décision.

**Carte « Quartier Buffon »** (`tools/explorateurs-cartes/buffon.json`, `explorateurs/cartes/buffon/carte.json`) : environ
750 m sur 800 m autour de la place Firmin-Pons, 390 voies, 764 bâtiments, 17 cachettes. Cinq repères publics nommés dans
OpenStreetMap : le clocher de l’église, le drapeau de la mairie, la fontaine, la statue, le vieux portail du château.
Contrôle fait avant l’ajout : la carte ne contient que des voies, des contours de bâtiments tous semblables (hauteur
seulement), des parcs et ces cinq repères ; le départ, les repères et les cachettes sont à plus de 100 m des points
propres au prototype privé ; aucune photo, aucune façade, aucun nom de personne. Non placés : l’école elle-même et l’arbre
de la place (absents des données publiques, géométrie de la place après travaux non vérifiée).

Ce que l’outil reprend d’OpenStreetMap : voies publiques (sans tunnels, accès privés, allées de parking), contours de
bâtiments, eau, parcs, places, arbres, et les seuls repères nommés dans la définition. Aucun nom de commerce, d’habitant ni
d’adresse. Le serveur Overpass est coupé par le réseau de l’environnement : l’outil utilise l’API officielle
`api.openstreetmap.org`.

## Licences et sources

- Plans : © OpenStreetMap contributors, licence ODbL 1.0. La carte du jeu est une base dérivée : elle reste sous ODbL.
  L’attribution est écrite dans chaque `carte.json`, affichée en bas de l’écran du jeu (lien vers la page des droits) et dans le panneau enseignant.
- Three.js 0.160.0 : licence MIT, fichier officiel non modifié.
- Aucune image de Google Maps, Google Earth ou Street View. Aucune photographie : tout le décor est dessiné par le code.
- Vignette `img/arcade/explo.jpg` : capture du jeu sur la carte de Paris.

## Accès aux cartes

Trois sortes, écrites dans le registre :

- `publique` : fichier du site, pour tous (Paris).
- `autorisee` : fichier du site fait de données publiques, proposé seulement aux classes cochées par l’enseignant
  (`settings.explo = {cartes: {<id>: {classes: [ids]}}}`). **C’est un choix d’affichage, pas une protection** : qui connaît
  l’adresse du fichier peut le lire. On n’y met donc rien de privé. Carte actuelle : Quartier Buffon.
- `privee` : jamais un fichier du site. Le jeu refuse tant qu’aucun fournisseur serveur ne lui est donné, et l’interrupteur est éteint. Voir [acces-prive.md](acces-prive.md).

Une carte absente du registre, un nom mal formé, une adresse forgée : refus, sans lire aucun fichier. `permis=` tapé dans
l’adresse n’a d’effet que dans la fenêtre ouverte par le Zoo.

Dans ce premier lot, seul l’administrateur voit le choix des classes pour une carte `autorisee`, et seulement pour ses
propres classes (le réglage lu par l’élève est celui de l’enseignant de sa classe).

## Dans la salle de jeux

- Tuile « 🧭 Les Explorateurs », en dernier. Achat, prix, parties et limite quotidienne : ceux des autres jeux.
- Le jeu s’ouvre dans une fenêtre intégrée (`explorateurs/index.html?integre=1&partie=<clé>`). Il renvoie son résultat par
  message ; le Zoo ne l’accepte que de sa propre fenêtre, de la même origine, avec la clé de la partie, **une seule fois**, et
  seulement pour trois animaux retrouvés.
- Récompense : la pièce de l’objectif, donnée après la décision du serveur (voir le lot du 27/12/2026).
- Meilleur temps et record de classe : voir le lot du 27/12/2026.
- Pas dans le mode hors classe (liste des jeux inchangée). En mode Maison, comme les autres jeux : rien n’est écrit.
- Carte illisible, délai dépassé ou erreur : message clair et partie rendue.
- Les touchers dans le jeu comptent pour la durée de session (`ZooSession.touch`).

## Mode Photographe

`explorateurs/photographe.html`, ouvert depuis Réglages généraux › Les Explorateurs (bouton montré à l’administrateur).
La page vérifie auprès du serveur qu’une session d’administrateur est ouverte ; sinon elle n’affiche qu’un refus. Cette
vérification protège une commande, pas un secret : la page ne contient aucune donnée privée.

L’adulte se promène, puis archive une photo : 1) où il était, 2) ce qu’il a photographié, 3) la photo, choisie dans sa
photothèque. La photo est redessinée (1 800 px au plus, JPEG), ce qui retire ses données cachées. Elle est rangée dans le
navigateur de l’appareil (IndexedDB `explorateurs-photos-v1`). **Rien n’est envoyé** : seul « Exporter » (partage ou fichier
ZIP : `coordonnees.json` + `photo.jpg` par repère) la fait sortir. « Supprimer » l’efface de l’appareil.

La page des élèves ne charge ni ce script ni la bibliothèque de connexion, et n’a aucun champ de fichier (vérifié par l’essai).

## Essais

`python3 tools/build_test_pages.py` d’abord, puis (avec `NODE_PATH` vers Playwright) :

| Essai | Contenu | Résultat le 25/12/2026 |
|---|---|---|
| `node tools/test_explorateurs_moteur.js` | commandes des trois vues, 90° et 180°, diagonales, relâchement, murs, caméra, cartes jouables | 7 parties (27/12) |
| `node tools/test_explorateurs_chrono.js` | deux minutes, limite, pause, veille, sortie | 6 parties (27/12) |
| `node tools/test_explorateurs_record.js` | défaite, record personnel et de classe, migration absente, Maison, démo, changements pendant la partie et avant le versement, page quittée, réseau coupé | 11 parties (27/12) |
| `node tools/test_explorateurs_sans_webgl.js` | vieil iPad simulé : WebGL refusé ou module 3D illisible, rendu 2D | 5 parties (27/12) |
| `node tools/test_explorateurs_webkit.js` | WebKit, formats iPhone et iPad et vieil iPad simulé (demande WebKitGTK) | 9 parties (27/12) |
| `node tools/test_records_autres_jeux.js` | neuf autres jeux inchangés | réussi (27/12) |
| `sh tools/sql/run_explorateurs_record.sh` | règles du record, base locale | 13 contrôles (27/12) |
| `node tools/test_explorateurs_import.js`, `test_explorateurs_prive.js` | export, écran administrateur, élève autorisé ou non | 5 et 7 parties (27/12) |
| `node tools/test_explorateurs_page.js` | trois vues sur six tailles (320 à 1280 px), vrai doigt sur le joystick, pause, partie complète, rendu de secours, perte de la 3D, refus d’accès, carte du quartier jouable seulement dans le Zoo pour une classe autorisée, rien gardé dans le navigateur | 6 parties |
| `node tools/test_explorateurs_zoo.js` | tuile, achat, partie, messages forgés, récompense unique, quitter, carte de classe, partie rendue | 8 parties |
| `node tools/test_explorateurs_photographe.js` | refus sans administrateur, archivage, ZIP, suppression, aucun envoi | 8 parties |
| `node tools/test_explorateurs_enseignant.js` | panneau enseignant et administrateur, enregistrement | 3 parties |
| `sh tools/sql/run_explorateurs_acces.sh` | proposition d’accès privé, base locale jetable, données inventées, fonction de signature, retour arrière | 12 contrôles (27/12) |

`CAPTURES=dossier node tools/test_explorateurs_page.js` enregistre une image par vue. Exemples : [captures/](captures/).

Non-régression relancée : ordre de la salle de jeux, Safari tactile, sessions, portes de l’élève, hors classe, parties
hors classe, lionceau, cadeau, mode Simple, Catalogue, recette Simple / Expert, `python3 tools/check_syntax.py`.

Démonstration : `python3 -m http.server 8766 --bind 127.0.0.1 --directory tools/test-site`, puis
`explorateurs/index.html` (essai libre, Paris), `explorateurs/index.html?carte=essai` (ville imaginaire),
`enseignants-test.html` › Réglages généraux › Les Explorateurs (cocher une classe pour le quartier),
`&rendu=canvas` (rendu de secours), `zoo-test.html` › salle de jeux (jeu intégré).

## Défaut trouvé et corrigé pendant la recette

Près d’un pied de la tour Eiffel, la caméra « de derrière » pouvait se placer dans le pied. Elle se rapproche ou se relève
maintenant (`socle` de `moteur.js`) ; l’essai du moteur le vérifie sur toutes les cartes.

## Limites connues

- Aucun essai sur un vrai appareil. Fluidité réelle sur un ancien iPad inconnue ; le jeu baisse seul sa finesse d’image s’il
  rame, et passe au rendu de secours si la 3D se perd. Environ 0,9 Mo chargés la première fois.
- Paris : les berges de la Seine sont approchées (largeur fixe autour de l’axe du fleuve) ; la tour, la fontaine et le manège
  sont des formes dessinées, pas des modèles fidèles.
- Vue « de derrière » : si un bâtiment cache encore l’explorateur malgré la caméra relevée, un point de repère s’affiche.
- Photographe : administrateur seulement ; une photo au format HEIC que le navigateur ne sait pas lire est refusée avec un message.
- Voix : celle de l’appareil (aucun enregistrement).

## Décisions attendues de Gabriel

1. **Carte du quartier : décidé le 25/12/2026.** Gabriel a choisi de l’ajouter comme carte par classe, en sachant que
   le nom de l’école et de la ville devient visible dans le dépôt public et que le fichier est lisible par qui connaît son
   adresse. Reste à faire par lui après publication : cocher sa classe dans Réglages généraux › Les Explorateurs.
2. **Record de classe : demandé par Gabriel le 27/12/2026**, écrit ; migration à appliquer après accord.
3. **Accès privé de bout en bout** : voir [acces-prive.md](acces-prive.md).
4. **Ouvrir le choix des classes aux enseignants**, et le jeu au mode hors classe.
