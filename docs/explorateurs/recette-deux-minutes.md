# Les Explorateurs — recette du lot « deux minutes, record de classe, carte privée » (27/12/2026)

Tout est essayé avec des faux serveurs et une base PostgreSQL locale jetable. Aucun compte réel, aucune donnée réelle, aucune
migration appliquée, rien de publié. **Chromium et WebKit (moteur de Safari, version Linux) : aucun vrai iPhone ni iPad.**

## Ce qui a été essayé

| Exigence | Essai | Résultat |
|---|---|---|
| Compte à rebours réel de 120 s, mm:ss, lisible de 320 à 1280 px, rotation | `test_explorateurs_chrono.js` 1, `test_explorateurs_page.js` 1 | réussi |
| 00:00 : défaite simple, nombre trouvé, rejouer, quitter ; rien ne compte après | chrono 2, `test_explorateurs_record.js` « perdu » | réussi |
| Victoire à la limite : 119,3 s = gagné, 120 s = perdu, jamais deux résultats | chrono 3 | réussi |
| Pause, page cachée, veille, heure de l’appareil reculée : aucun avantage | chrono 4 | réussi |
| Clics répétés, sortie, départ pendant l’animation : une seule issue | chrono 6, record « refus » | réussi |
| Toute partie tirée au sort est faisable (31 à 66 s de marche) | `test_explorateurs_moteur.js` 7 | réussi |
| Record : plus petit = meilleur, égalité au premier, par carte, détenteur affiché | record « classe », « cartes » ; `sql/run_explorateurs_record.sh` | réussi |
| Perdu, quitté, Mode Maison, hors classe, récompenses coupées, autre classe, temps falsifié, partie rejouée | mêmes essais | refusé partout |
| Appels simultanés : quatre fins et huit récompenses à la fois | `sql/run_explorateurs_record.sh` | un seul record, une seule prime |
| **Entre la fin et le versement** : carte retirée, récompenses coupées, gel, élève, classe ou enseignant suspendu, classe changée | `sql/test_explorateurs_record.sql` 6, record « entreDeux » | aucune prime, rien d’écrit dans la sauvegarde ; toujours refusée après retour à la normale |
| **Changement validé pendant que l’appel attend son tour** (gel, récompenses, suspension, classe) | `sql/run_explorateurs_record.sh`, cinq courses | refusé |
| **Gel entre le départ et la fin** : ni record, ni prime, ni pièce de l’objectif, rien non plus au dégel | SQL 6, 8 et 9, record « entreDeux », WebKit « zoo » | réussi |
| **Pièce de l’objectif** : récompenses coupées, gel, carte retirée, classe changée, suspension pendant la partie, avec et sans la migration (solde relevé toutes les 5 ms) | record « objectif », SQL 8 | aucune pièce donnée, même un instant, ni annoncée |
| **Page quittée ou réponse perdue pendant l’attente**, réseau coupé puis revenu, réponse très lente (8 cas) | record « attente » | payée une seule fois, rien d’annoncé avant |
| Démo : pièce de l’objectif donnée comme avant, aucun appel élève au vrai serveur | record « demo » | réussi |
| **Vieil iPad simulé** : WebGL refusé, module 3D illisible, fonctions absentes de Safari 12 retirées ; chrono, doigt, pause, perdu, gagné | `test_explorateurs_sans_webgl.js`, WebKit « sanswebgl » | rendu 2D, réussi |
| **Élève suspendu** : ni montré, ni compté ; réactivé, il retrouve son temps. Autre classe ou autre règle jamais montrée | SQL 7 | réussi |
| Migration absente : jeu et record personnel marchent, un seul appel par page | record « sansMigration » | réussi |
| Neuf autres jeux : mêmes scores, mêmes messages que `main` (sorties comparées, identiques) | `test_records_autres_jeux.js` | identique |
| Import du vrai fichier produit par le mode Photographe | `test_explorateurs_photographe.js`, `test_explorateurs_import.js` | réussi |
| Carte privée : sans compte, enseignant, autre administrateur, élève non autorisé, retiré, suspendu, session expirée, faux jeton | `sql/run_explorateurs_acces.sh` | refusé partout |
| Adresse de photo directe, forgée, prolongée, expirée (120 s) | même essai, faux service de signature | refusé |
| Écran administrateur et Zoo de l’élève, bout en bout | `test_explorateurs_prive.js` | réussi |

**Preuve que les nouveaux essais voient le défaut** : lancés contre l’ancienne version de la migration, l’essai 6, l’essai 7 et les cinq courses échouent
(par exemple « carte : prime versée à tort »). Avec la version corrigée, les contrôles passent.

**Pièce de l’objectif, preuve sur 37d9145** : l’essai « objectif », lancé tel quel contre ce commit, échoue dans ses 11 cas sur 11 (« pièce donnée par la tablette ») ;
il passe sur la version corrigée. Pour le refaire : `ECHECS=1 node tools/test_explorateurs_record.js objectif` depuis une copie de ce commit.

### WebKit, formats iPhone et iPad (`node tools/test_explorateurs_webkit.js`)

WebKitGTK 2.52.6 (paquet Ubuntu), piloté par WebDriver, réseau coupé, données inventées. Neuf parties réussies :

| Format | Essayé |
|---|---|
| iPhone 375 × 667, 390 × 844, 844 × 390 ; iPad 820 × 1180, 1180 × 820 | rendu 3D, chrono lisible et jamais recouvert, joystick (glissé et évènements de doigt, arrêt au relâchement), pause (le temps continue), page cachée, consigne dite puis coupée, quitter (une seule issue) |
| iPhone | 00:00 avec deux animaux = perdu ; troisième rejoint à la dernière seconde = gagné |
| Salle de jeux, iPhone et iPad | record pris à un camarade (+10), son actif, quitter, perdre ; gel ou récompenses coupées pendant la partie : aucune pièce, rien d’annoncé |
| Vieil iPad simulé, 768 × 1024 et 1024 × 768 | WebGL refusé : rendu 2D, chrono, doigt, perdu ; dans la salle de jeux, gagné (+10, une fois) |

Non-régression relancée : ordre de la salle de jeux, Mode Maison (Lecture et Calcul), exercices et parties hors classe, cadeau, visite
de la démo, `sql/run_mode_maison_tests.sh`, `python3 tools/check_syntax.py`, scripts des élèves lisibles par un ancien iPad.

## Images

![WebKit : jeu, pause et record, iPhone puis iPad (élèves inventés)](captures/webkit-iphone-ipad.jpg)
![Vieil iPad simulé en rendu 2D, record pris, puis récompenses coupées pendant la partie (élèves inventés)](captures/vieil-ipad-et-refus.jpg)
![Chrono, pause et temps écoulé](captures/chrono-2-minutes.jpg)
![Record de la classe (élèves inventés)](captures/record-de-la-classe.jpg)
![Carte privée (carte, élèves et images inventés)](captures/carte-privee-donnees-inventees.jpg)

## Ce que ces essais ne prouvent pas

- **Le vrai service de stockage et de signature de Supabase n’a pas été essayé** : il est imité. C’est pour cela que la carte privée reste non activable.
- **WebKit sous Linux n’est pas l’iPhone** : les doigts sont des évènements fabriqués, il n’a pas de voix (un faux lecteur note les phrases), et on ne voit ni la barre de
  Safari, ni le bouton silencieux, ni la vraie veille, ni le plein écran. Le WebKit de Playwright n’est pas installé ici et son installation est exclue par l’environnement.
- La fluidité et le chrono sur un vrai iPad, surtout ancien : l’iPad sous iOS 12 est **simulé** (contexte WebGL refusé, fonctions récentes retirées), pas essayé.
- Le record de classe ne prouve pas qu’un élève a réellement joué : voir « Limites » de la [passation](avancement.md).
