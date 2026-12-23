# Zoo des savoirs — Modes Simple et Expert

**Cahier des charges à transmettre à Claude Code, modèle Fable · 23 décembre 2026.** Décisions validées avec Gabriel. Projet : Zoo des savoirs (`GMASSOT31/fluence-cp`). Évolution fonctionnelle, pas refonte graphique. Commencer par l’audit du code actuel et le plan de réalisation, puis implémenter par lots testés. Ne pas publier en production sans validation.

# 1. Le but du produit

Le Zoo doit permettre à un enseignant de différencier sans préparer des activités manuellement : quelques élèves en difficulté rattrapent progressivement le groupe ; les plus avancés poursuivent leurs apprentissages à leur rythme pendant que l’enseignant travaille avec le reste de la classe. La valeur se mesure au temps gagné et à la facilité de mise en route, pas au nombre d’activités visibles.
**Principe de conception : « Beau, simple, évident : zéro friction. »** Une décision principale par écran, trois ou quatre informations essentielles au maximum. Interface très épurée, visuelle, lisible sur téléphone et tablette ; pas de jargon ni de réglages techniques en mode Simple.

# 2. Deux modes enseignant, une seule application

- Tout nouveau compte enseignant s’ouvre en **mode Simple** par défaut. Les maths sont disponibles sans demande d’activation séparée.

- **Mode Expert** : conserver l’interface actuelle, ses fonctions, son catalogue, ses parcours et personnalisations, sans les reconstruire inutilement.

- Sélecteur Simple | Expert à deux positions en haut à droite du bandeau enseignant, actif clairement coloré, visible et réversible à tout moment ; mémoriser le dernier mode choisi. Aucun changement de données, de progression, de droits ni de réglages. Les deux modes partagent le même moteur et le même compte. Les comptes déjà inscrits restent en Expert par défaut et peuvent passer volontairement en Simple.

- Les élèves n’ont pas de mode Simple ou Expert : leur interface est unique et commune aux deux modes enseignant.

# 3. Mise en route du mode Simple

1. Ajouter un élève par pseudo ou une liste d’élèves, sans obliger l’enseignant à créer des classes ; réutiliser les structures existantes en arrière-plan, sans modifier les quotas.

2. Choisir un ou plusieurs élèves et indiquer leur niveau approximatif (GS, CP ou CE1 selon le parcours réellement disponible). Le niveau est un repère de départ, pas une évaluation.

3. Choisir un ou plusieurs apprentissages parmi quatre objectifs lisibles.

4. Lancer. Le Zoo attribue le positionnement initial pour chaque nouvel objectif, puis propose le parcours individuel adapté. Au retour, reprendre au bon endroit, sans nouveau test systématique.
La première expérience doit être immédiatement exploitable ; demander seulement les informations strictement nécessaires.

# 4. Les quatre apprentissages retenus

**Français :** Découvrir les lettres ; Apprendre à lire.

**Maths :** Découvrir les nombres ; Apprendre à calculer.

Ne pas exposer les 78 activités, qui restent disponibles dans le mode Expert et sont utilisées par le moteur des parcours. Chaque objectif doit s'appuyer sur les contenus réellement présents et une progression cohérente. Vérifier le découpage objectifs / compétences / paliers sur le dépôt actuel. Ne pas inventer une offre CE1 français si aucun parcours correspondant n’existe.

# 5. Positionnements autonomes

- Pour chaque nouvel apprentissage, évaluation de **3 à 4 minutes**, adaptée au niveau initial et aux réponses. Consignes simples, audio si nécessaire ; elle est passée par l’enfant seul et ne nécessite pas de lecture de consigne non acquise.

- Démarrer à une difficulté plausible, monter ou descendre selon les réponses ; confirmer les frontières entre acquis et fragiles par des questions distinctes. Le but est de positionner dans la progression existante, sans pseudo-précision, sans transformer le résultat en note. Arrêt anticipé lorsque la confiance suffit ; plafond de durée/questions. Pause et reprise sans perte des réponses.

- Si le résultat est suffisamment fiable, déterminer automatiquement l’étape de départ ; en cas d’incertitude choisir un départ raisonnable et signaler une vérification à l’enseignant. Ne jamais valider fictivement les étapes non évaluées ni effacer les réussites.

- Réutiliser les diagnostics existants. Lettres GS : défi des 26 capitales, avec vérifications ultérieures ; sa portée n’est pas la totalité des écritures. Décodage CP : positionnement autonome à choix d’étape, actuellement soumis à validation enseignante ; l’adapter avec garde-fous sans supprimer le diagnostic accompagné Expert.

- Développer les deux positionnements qui manquent : numération (reconnaissance des chiffres, dénombrement, ordre, comparaison selon le niveau) et calcul (composition/décomposition, additions/soustractions et autres compétences existantes selon le niveau). Réutiliser banques et moteur ; ne pas confondre le bilan différé des tables avec le test d’entrée général. Fable doit documenter choix de questions, règles adaptatives, critères de confiance, correspondance exacte résultat → palier par objectif, et tests pédagogiques sur profils faibles/avancés.

# 6. Pilotage enseignant

La **première maquette, tableau compact**, a été retenue : une ligne par élève, jusqu’à quatre colonnes d’apprentissage, avec une petite barre de progression et un pourcentage lisible pour chaque objectif attribué ; tiret si absent. Aucune liste de tâches techniques, aucun duplicat du Catalogue. La progression doit refléter les étapes réellement maîtrisées du parcours (définir dénominateur stable avec les moteurs), pas le seul positionnement administratif.
L’enseignant voit les élèves qui avancent et ceux à accompagner avec un signal discret, explicable à partir de faits. Toucher le prénom ouvre la fiche. Un bouton « + Élève » lance l’ajout guidé. À sa gauche, un bouton à icône QR code ouvre la sélection des élèves pour imprimer les cartes de connexion, individuellement ou en groupe, avec le mécanisme actuel et les droits existants.
Maquette de référence : **Zoo-Pilotage-Simple-QR.png**, transmise dans la conversation. Les noms/valeurs des maquettes sont fictifs.

# 7. Fiche individuelle depuis le pilotage

- Prénom/pseudo, niveau, apprentissages attribués et leurs barres de progression.

- Chaque apprentissage a deux petits boutons « −1 » / « +1 » : déplacer le point de reprise d’exactement une étape, sans effacer les réussites ni créditer des acquis fictifs. Bornes de parcours, état visible, retour d’action ; utiliser les mécanismes existants.

- Deux petites icônes à côté d’Apprentissages : « + » ajoute un objectif non attribué (choix puis positionnement initial, sans réinitialiser les autres) ; radar ouvre le profil de compétences de l’élève. Réutiliser les radars et leurs métriques actuels, afficher uniquement les compétences des apprentissages attribués, conserver la référence de chaque axe et ne pas substituer de valeurs inventées. Pas de radar sur le tableau principal.

- **Encouragements conservés** : « +1 pièce d’or », « +1 partie », avec les règles et compteurs existants. Pas de configuration détaillée des récompenses visible en Simple.

- Pas d’interface Hors classe séparée en Simple ; conserver la fonctionnalité Expert et ses règles de contrôle existantes, ne pas créer de contournement des récompenses hors classe.
Maquette de référence : **Zoo-Fiche-Eleve-Radar.png**, transmise dans la conversation.

# 8. Interface élève commune et nom du produit

Harmoniser les mentions visibles « Zoo de Lecture » / « Zoo de Calcul » vers **Zoo des savoirs** là où elles désignent l’ensemble du produit ; préserver les URLs, liens et identifiants nécessaires à la compatibilité.
À l’arrivée de l’élève connecté : deux grandes portes illustrées **Français** et **Maths** placées au centre. Si la matière n’a aucun objectif attribué, état simple et explicite, sans lancer un parcours non autorisé. En choisissant une matière, voir l’apprentissage attribué et reprendre automatiquement sa mission ; si plusieurs sont attribués, proposer un choix court et illustré.
Depuis Français ou Maths, bouton illustré bien visible « Retour au Zoo », qui ramène aux deux portes. Le passage est réversible à tout moment ; sauvegarder correctement l’état et ne pas doubler des récompenses ni perdre un résultat lors de la navigation. Les élèves conservent leur univers du Zoo (avatars, pièces, jeux et règles de session). Même interface pour les enseignements Simple et Expert.

**Direction artistique validée : conserver le Zoo actuel.** Pas de refonte graphique dans ce chantier. Conserver les thèmes existants (notamment le fond noir), le bandeau, les cartes lues/reconnues/écrites, la progression, l'avatar, les pièces, les parties, l’arcade et la boutique. Remplacer seulement le panneau central d'accueil par les deux portes Français et Maths. Maintenir le haut-parleur à son emplacement fonctionnel dans ce panneau, avec la consigne audio « Choisis Français ou Maths » : il sert de point d'arrivée à l'animation existante du lionceau qui saute puis se cache derrière lui. Réutiliser les véritables assets animés, pas les emojis de la maquette. Adapter le trajet et les coordonnées au responsive, sans masquer ni gêner les deux portes. Sur mobile, mettre les portes en premier, puis les repères et fonctionnalités existantes en disposition compacte. Les maquettes de référence validées sont **Zoo-Accueil-Enfant-Style-Actuel.png** (tablette) et **Zoo-Accueil-Enfant-Style-Actuel-Mobile.png** (iPhone). Les visuels sont des références de disposition et non des assets définitifs.

# 9. Mise en œuvre attendue de Fable

Lire d’abord CLAUDE.md et les passations sur main, notamment docs/positionnement-lecture/avancement.md, docs/parcours-gs/avancement.md, docs/parcours-communs/avancement.md, docs/pedagogie-calcul/avancement.md, docs/catalogue/avancement.md. Établir une carte précise des moteurs, activités et paliers utilisables, de leurs identifiants et de leurs données. Les docs peuvent être anciennes ; vérifier le code réellement présent au moment du chantier.
Découper en lots cohérents : 1) mode Simple et onboarding sur les données existantes, 2) moteurs de positionnement et attribution automatique, 3) pilotage + fiche élève, 4) navigation élève Français/Maths et harmonisation du nom, 5) recette de bout en bout et non-régression. Réutiliser les composants et règles existants, pas de copie de données ni de moteur parallèle. Préserver comptes, accès, quotas, acquisitions, récompenses, parcours personnalisés, paramètres et autorisations. Toute migration nécessaire doit être additive et documentée. Préserver les anciens iPad utilisés à l’école (Safari iOS 12 côté élève) autant que le Zoo actuel. Aucun changement en production avant tests et validation du lot.

# 10. Critères de recette

- Nouvel enseignant : mode Simple, ajouter plusieurs pseudonymes sans créer de classe, choisir niveau et apprentissage et lancer ; pas de demande séparée pour les maths.

- Élèves de profils différents : tests 3–4 min et points de départ distincts ; reprennent après interruption ; élève très avancé ou fragile correctement positionné, cas incertain géré sans certitude artificielle.

- Tableau en vue compacte et fiche au toucher : quatre objectifs maximum, ajout d’un nouvel objectif, ajustement −1/+1 borné, compteurs de récompenses +1 par action exactement. Vérifier aussi l'impression individuelle et groupée des QR codes avec les autorisations existantes, et le radar limité aux compétences réellement attribuées.

- Passage Simple ↔ Expert : même élève, mêmes données et réglages ; retour au mode Simple sans écraser de personnalisation. Tester les comptes existants et les rôles.

- Élève : Français ↔ Retour au Zoo ↔ Maths ↔ Retour ; reprises sans perte, récompenses non doublées, aucun piège ni page morte. Vérifier la conservation des cartes, de l'arcade, de la boutique, de l'avatar et du thème ; le haut-parleur lit la nouvelle consigne et le lionceau arrive derrière lui sans chevaucher les portes, y compris sur mobile et tablette.

- Vérifier le rendu 390 px mobile, tablette portrait/paysage et desktop ; tester un enseignant avec quelques élèves puis un effectif réaliste. Recette automatisée et manuelle des usages, des règles pédagogiques et des régressions. Livrer les captures, tests et une passation claire pour Gabriel.

# Annexes visuelles à consulter

- `Zoo-Pilotage-Simple-QR.png` : tableau de pilotage enseignant.
- `Zoo-Fiche-Eleve-Radar.png` : fiche individuelle, ajustements et récompenses.
- `Zoo-Accueil-Enfant-Style-Actuel.png` : accueil élève, tablette.
- `Zoo-Accueil-Enfant-Style-Actuel-Mobile.png` : accueil élève, iPhone.

Respecter les maquettes validées comme références de composition, en réutilisant les composants et assets actuels du Zoo. Ne pas remplacer le design élève existant par une nouvelle charte.

