# Salle de jeux — passation

**État au 30/11/2026.** La galerie (#400), la roue à suspense (#404), la musique de salle (#407) et le correctif du cadre vide sur iOS 12 (#408) sont en ligne. Le rendu sur un vrai iPad ancien reste à confirmer.

## État au 26 novembre 2026

La galerie claire choisie par Gabriel est fusionnée (PR #400, `952fea4`). Le code de la galerie est visible sur le site public. Les neuf vignettes JPEG proviennent de captures des jeux du faux site local. La grille affiche deux colonnes sur téléphone et trois sur écran large.

## Fonctionnement

- Chaque jeu démarre verrouillé. L’élève confirme un achat définitif (3 pièces par défaut), puis utilise une partie à chaque lancement. La limite quotidienne continue de s’appliquer.
- L’enseignant peut changer le prix dans « Réglages généraux → Boutique ». Le prix est commun aux jeux et enregistré dans `settings.gamePrice`.
- La liste des jeux ouverts est dans `progress.arcadeUnlocked`. La déduction de pièces et le droit d’accès sont sauvegardés ensemble via `student_save_progress_v2` avec le contrôle de version existant. La galerie est partagée par Lecture et Calcul et le portefeuille est commun. Aucune migration.
- Les jeux utilisés comme exercices assignés s’ouvrent depuis la mission sans achat. Les mécanismes de récompenses et les records en jeu restent disponibles.

## Reprendre et tester

- Élève et intégration Calcul : `zoo-connecte.html` (`renderJeux`, `unlockArcadeGame`, `playGame`). Réglage : `enseignants.html`. Vignettes : `img/arcade/`. Visite guidée : `demo-tour.js`.
- Générer le site fictif avec `python3 tools/build_test_pages.py`. Vérifier sur `zoo-test.html` l’affichage des neuf images, l’annulation et le manque de pièces, l’achat, le rechargement et le lancement. Utiliser `?remed=tiles` pour vérifier l’accès à un jeu assigné. Dans `enseignants-test.html`, vérifier l’enregistrement du prix. Ces vérifications ont été faites sur navigateur simulé et les captures sont en JPEG pour les anciens appareils. Une vérification sur un vrai iPad reste à faire.

## Les Explorateurs (25/12/2026, PR #629 fusionnée, en ligne)

Dixième tuile, en dernier : jeu d’orientation en 3D ouvert dans une fenêtre intégrée (`startExplo` de `zoo-connecte.html`). Mêmes règles d’achat et de parties. Différence avec les autres jeux : `local: true` dans `GAMES`, donc `finishScore` garde le meilleur temps de l’élève par la sauvegarde habituelle sans appeler `student_submit_score` (le serveur ne connaît pas ce jeu) ; pièce de l’objectif seulement, pas de record de classe. Détail : [passation des Explorateurs](../explorateurs/avancement.md). Essai : `node tools/test_explorateurs_zoo.js`.

**27/12/2026 (PR en brouillon, rien de publié)** : partie de 2 minutes, record par carte et record de la classe avec un circuit à part (`exploWin`, migration `20270101` non appliquée) ; `local: true` a disparu de `GAMES`. Les neuf autres jeux gardent `student_submit_score` (vérifié : `node tools/test_records_autres_jeux.js`).
