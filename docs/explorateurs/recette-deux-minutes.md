# Les Explorateurs — recette du lot « deux minutes, record de classe, carte privée » (27/12/2026)

Tout est essayé avec des faux serveurs et une base PostgreSQL locale jetable. Aucun compte réel, aucune donnée réelle, aucune
migration appliquée, rien de publié. **Chromium seulement : aucun vrai iPhone ni iPad.**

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
| Migration absente : jeu et record personnel marchent, un seul appel par page | record « sansMigration » | réussi |
| Neuf autres jeux : mêmes scores, mêmes messages que `main` (sorties comparées, identiques) | `test_records_autres_jeux.js` | identique |
| Import du vrai fichier produit par le mode Photographe | `test_explorateurs_photographe.js`, `test_explorateurs_import.js` | réussi |
| Carte privée : sans compte, enseignant, autre administrateur, élève non autorisé, retiré, suspendu, session expirée, faux jeton | `sql/run_explorateurs_acces.sh` | refusé partout |
| Adresse de photo directe, forgée, prolongée, expirée (120 s) | même essai, faux service de signature | refusé |
| Écran administrateur et Zoo de l’élève, bout en bout | `test_explorateurs_prive.js` | réussi |

Non-régression relancée : ordre de la salle de jeux, Mode Maison (Lecture et Calcul), exercices et parties hors classe, cadeau, visite
de la démo, `sql/run_mode_maison_tests.sh`, `python3 tools/check_syntax.py`, scripts des élèves lisibles par un ancien iPad.

## Images

![Chrono, pause et temps écoulé](captures/chrono-2-minutes.jpg)
![Record de la classe (élèves inventés)](captures/record-de-la-classe.jpg)
![Carte privée (carte, élèves et images inventés)](captures/carte-privee-donnees-inventees.jpg)

## Ce que ces essais ne prouvent pas

- **Le vrai service de stockage et de signature de Supabase n’a pas été essayé** : il est imité. C’est pour cela que la carte privée reste non activable.
- La fluidité et le chrono sur un vrai iPad, surtout ancien.
- Le record de classe ne prouve pas qu’un élève a réellement joué : voir « Limites » de la [passation](avancement.md).
