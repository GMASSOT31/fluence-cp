# Pédagogie : Module → Étapes → Activités

Point d’entrée commun dans Pédagogie. Les éditeurs précédents restent disponibles dans « Autres réglages pédagogiques ». « Ma classe » garde les parcours par classe/élève et les exercices ponctuels. Ouvrir un module ou jouer l’aperçu n’enregistre rien.

- **Apprendre à lire** : schéma par son au CP et par groupe de lettres en GS. Le déplacement des sons réutilise la protection des sons commencés. Au CP, les activités d’un son encore inédit sont modifiables et ordonnables. Le modèle par son (`paths.moduleBySound`) s’applique sans parcours personnalisé ; une boucle explicite de classe ou d’élève passe devant. En GS, `gs.lecture.byGroup` suit les lettres du groupe et la boucle de la classe ou de l’élève reste prioritaire.
- **Apprendre le vocabulaire** : l’ordre des imagiers existant est modifiable. L’activité reste « J’apprends des mots » dans un parcours qui la propose.
- **Numération, addition, soustraction, problèmes** : accès aux paliers du niveau, choix des activités/séries et raccourci vers le contenu. Les paliers de nombres restent dans l’ordre des prérequis. Le module de problèmes réutilise les niveaux de « Je résous », disponibles quand l’activité est dans le parcours.
- **J’apprends les échecs** : prévisualisation du parcours complet, réglage réel des étapes et de l’ordre par classe choisie ; les parcours individuels ne sont pas écrasés. Ajouter le module nécessite un geste explicite.
- L’aperçu animé montre une portion du module et reste une simulation, sans action ni compte élève. Il utilise le lionceau du Zoo. Aucun changement de tables, d’historique, de récompenses ou de progression acquise. Les champs existants de sauvegarde sont réutilisés.

Recette fictive : `python3 tools/build_test_pages.py`, puis `node tools/test_modules_pedagogie.js`, les tests enseignants/parcours et les exemples des activités concernées. Aucun test sur un élève réel.

## Suites de l’audit UX (14/12/2026, à valider avant fusion)
- **Frise des étapes sur téléphone** : `#pedaHome{min-width:0}` (modules-pedagogie.css v3). Avant, ouvrir un module portait la page à 1 106 px à 375 px de large ; la frise défile maintenant dans son cadre. Tablette et ordinateur inchangés.
- **Périmètre des trois réglages** : bandeau commun `ZooScope.mark("defaut"|"classe"|"eleve", {name, own})` (modules-pedagogie.js v2, styles `.zscope`) : « Vous réglez : … », une couleur par périmètre (gris, violet, doré) et l’ordre de priorité 🧒 Élève › 🏫 Classe › 📚 Par défaut. Posé dans les activités d’un module (par défaut), le module d’échecs (classe), « Pilotage du parcours FRANÇAIS » (`renderPath`) et « MATH » (`paintPath`, calcul/enseignant.js v72). Affichage seulement : aucun réglage fusionné, priorité élève > classe > défaut inchangée, rien d’enregistré. L’encadré « Parcours de … » ne reste que pour le bouton « ↩ Revenir au parcours de la classe ».
- Tests : `node tools/test_modules_pedagogie.js` (largeur de page par module à 375 px, un bandeau par écran, réglages inchangés).
