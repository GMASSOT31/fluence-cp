# Pédagogie : Module → Étapes → Activités

Point d’entrée commun dans Pédagogie. Les éditeurs précédents restent disponibles dans « Autres réglages pédagogiques ». « Ma classe » garde les parcours par classe/élève et les exercices ponctuels. Ouvrir un module ou jouer l’aperçu n’enregistre rien.

- **Apprendre à lire** : schéma par son au CP et par groupe de lettres en GS. Le déplacement des sons réutilise la protection des sons commencés. Au CP, les activités d’un son encore inédit sont modifiables et ordonnables. Le modèle par son (`paths.moduleBySound`) s’applique sans parcours personnalisé ; une boucle explicite de classe ou d’élève passe devant. En GS, `gs.lecture.byGroup` suit les lettres du groupe et la boucle de la classe ou de l’élève reste prioritaire.
- **Apprendre le vocabulaire** : l’ordre des imagiers existant est modifiable. L’activité reste « J’apprends des mots » dans un parcours qui la propose.
- **Numération, addition, soustraction, problèmes** : accès aux paliers du niveau, choix des activités/séries et raccourci vers le contenu. Les paliers de nombres restent dans l’ordre des prérequis. Le module de problèmes réutilise les niveaux de « Je résous », disponibles quand l’activité est dans le parcours.
- **J’apprends les échecs** : prévisualisation du parcours complet, réglage réel des étapes et de l’ordre par classe choisie ; les parcours individuels ne sont pas écrasés. Ajouter le module nécessite un geste explicite.
- L’aperçu animé montre une portion du module et reste une simulation, sans action ni compte élève. Il utilise le lionceau du Zoo. Aucun changement de tables, d’historique, de récompenses ou de progression acquise. Les champs existants de sauvegarde sont réutilisés.

Recette fictive : `python3 tools/build_test_pages.py`, puis `node tools/test_modules_pedagogie.js`, les tests enseignants/parcours et les exemples des activités concernées. Aucun test sur un élève réel.
