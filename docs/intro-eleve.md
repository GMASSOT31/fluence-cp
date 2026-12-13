# Portail élève du Zoo des savoirs

Film d’ouverture silencieux validé par Gabriel le 13/12/2026 : inscription gravée, ouverture de la porte, marche de dos, bond en 3D, passage derrière le haut-parleur et coucou de la mascotte. Lecture et Calcul.

- Les deux MP4 H.264 (principal et allégé) ne contiennent aucune image de l’interface. Pendant le fondu, une planche PNG transparente conserve les foulées originales ; l’icône transparente s’aligne sur le vrai bouton de l’accueil. Les dimensions sont recalculées selon le téléphone ou la tablette. Aucun nom d’élève n’est incorporé à la vidéo.
- Pas de demande d’images ou vidéo en mode « Réduire les animations ». Si l’icône ou la planche manque, ou si le vrai bouton est hors écran, le film laisse place à l’accueil par un fondu normal. Pas de second dessin de mascotte enregistré dans la vidéo : la réelle mascotte joue le coucou après la transition.
- « Passer », Échap, retour du navigateur, page masquée, vidéo indisponible ou figée rendent la main sans toucher à la progression. La vidéo légère est aussi utilisée pour les écrans étroits. Aucun fichier ni règle de l’intro enseignant ne change, aucune migration.
- Recette : `python3 tools/check_syntax.py` ; `python3 tools/build_test_pages.py` ; `python3 -m http.server 8765 --bind 127.0.0.1 --directory tools/test-site` ; `node tools/test_intro_eleve.js`. Les profils sont fictifs.
