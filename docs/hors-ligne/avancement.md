# Coupure de réseau, puis application fermée

État au 29/12/2026 : PR en brouillon à valider, **rien de publié**, sans migration. Chromium seulement, aucun appareil réel, élèves fictifs.

## Ce qui a été constaté sur `main` (`e36306e`)

Rejoué avec les vraies pages, la vraie bibliothèque et un navigateur vraiment fermé puis rouvert (serveur fictif).

| Situation | Avant | Après |
|---|---|---|
| Lecture : travail pendant une coupure, application fermée | **tout le travail non envoyé est perdu** | rendu à la connexion suivante |
| Calcul : série finie pendant la coupure, application fermée | **série, étoile et pièces perdues** | rangée à la connexion suivante, une seule fois |
| Lecture : la sauvegarde arrive, sa réponse se perd | **faux « Progression modifiée ailleurs »**, la suite du travail est perdue | reconnue, aucun message |
| Calcul : le réseau revient, écran « Réessayer » | l’élève doit toucher le bouton | l’envoi repart seul |
| Réseau qui ne répond plus, sans erreur | attente sans fin | nouvel essai après 20 s |
| Lecture : coupure puis retour du réseau sans fermer | déjà bon | inchangé |
| Double toucher sur « Réessayer » | déjà bon (numéro de série) | inchangé |

## Comment ça marche (`garde.js`, `ZooGarde`)

1. Réseau normal : rien n’est gardé sur l’appareil.
2. Un envoi échoue, ou n’a pas de réponse après 1,5 s : une copie **chiffrée** est rangée sur l’appareil. Elle est effacée dès que le serveur a tout reçu.
3. À la connexion suivante de **cet élève** (Lecture ou Calcul), la copie part avant l’ouverture du Zoo. Il lit « ✅ Ton travail fait sans Internet est bien rangé. »
4. Si un autre appareil a enregistré entre-temps, **le serveur gagne** : rien n’est écrasé, la copie est effacée et l’élève est prévenu sans blocage.

Règles tenues :

- **Jamais en clair** : AES-GCM 256, clé fabriquée sur l’appareil et non exportable (IndexedDB `zoo-garde`). Ni prénom, ni code secret, ni jeton ; l’élève n’y est qu’une empreinte.
- **Jamais à un autre élève** : l’identifiant vient du serveur, après une vraie connexion. Il est vérifié deux fois (empreinte de la copie, puis contenu déchiffré).
- **7 jours au plus** : les copies plus vieilles sont effacées à l’ouverture suivante du Zoo, par n’importe quel élève.
- **Jamais en Mode Maison ni hors classe** : une copie faite en classe attend le retour en classe.
- Sans WebCrypto ou IndexedDB : rien n’est gardé, le Zoo marche comme avant.

## Limites connues

- **L’application ne s’ouvre pas sans réseau** : il n’y a pas de service worker. Le travail est rendu à la première ouverture avec réseau. Une page fermée ou rechargée pendant la coupure ne revient qu’au retour d’Internet.
- **Portée du chiffrement** : il protège les fichiers de l’appareil. Il n’arrête pas quelqu’un qui exécuterait du code dans la page du Zoo sur cette tablette.
- Application fermée moins de 1,5 s après le dernier geste quand le réseau est en panne sans que l’appareil le sache : ce dernier geste peut manquer.
- Un exercice commencé et pas fini n’est pas gardé (comme « Arrêter »).
- Faits numériques et tables : la série rendue à la réouverture compte au serveur (étape, pièces, roue), mais la mémoire fine (étoiles des faits, cases du puzzle) n’avance pas pour cette série-là (d’après le code, non rejoué).
- Si le serveur retombe en panne pendant la reprise, le Zoo s’ouvre quand même ; si l’élève travaille alors, la copie peut être écartée comme trop ancienne.
- Série faite sur une page restée ouverte après la fin de la classe, sans réseau : elle est comptée au retour en classe.
- Mode Maison : le travail d’entraînement non envoyé reste perdu à la fermeture.
- Enregistrements de voix, file des Explorateurs, positionnement, mémoires locales des tables et des faits : **inchangés**. Ces quatre dernières étaient déjà gardées sans chiffrement par le Zoo (résultats rattachés à l’identifiant interne, sans prénom ni code).
- **Pas vérifié** : vrai iPad ou iPhone, Safari / WebKit, application posée sur l’écran d’accueil, effacement automatique du stockage par iOS, mémoire pleine, iPad iOS 12 (la syntaxe est lisible, le stockage de la clé n’a pas été essayé), vrai serveur Supabase.

## Revenir en arrière

Retirer la PR suffit : pas de migration, aucun format de donnée changé au serveur. Pour couper seulement la garde, retirer la balise `garde.js` des deux pages. Les copies restantes deviennent illisibles pour le site et inutilisées.

## Essai

`node tools/test_hors_ligne.js [partie…]` (73 contrôles, environ une minute, pas besoin de fabriquer les pages de test ; `SITE=dossier` pour comparer une autre version). Le banc est `tools/hors_ligne_banc.js`. `tools/build_test_pages.py` n’a pas été touché : le site d’essai ne contient pas `garde.js`, les autres essais jouent donc le cas « sans garde ».

## À décider par Gabriel

- Essai sur un vrai iPad : application sur l’écran d’accueil, mode avion, une série, fermer, enlever le mode avion, rouvrir.
- Ajouter ou non une phrase à la page de confidentialité : « Si Internet est coupé, le travail pas encore envoyé est gardé chiffré sur l’appareil, 7 jours au plus. »
