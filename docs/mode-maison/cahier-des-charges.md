# Mode Maison / Mode Classe — cahier des charges de Gabriel (08/12/2026)

Texte fourni par Gabriel (« ZOO2CP — Protection de la progression et des récompenses »), recopié ici pour les sessions suivantes. Les structures techniques sont indicatives : l’objectif fonctionnel et pédagogique prime.

## 1. Contexte et objectif
Zoo de Lecture et Zoo de Calcul doivent pouvoir être utilisés à domicile (soir, week-end, vacances). Un élève pourrait faire faire les exercices par un parent, un frère ou une sœur pour progresser artificiellement, gagner des pièces, obtenir des animaux, débloquer des récompenses, fausser les données de l’enseignant.
L’objectif n’est pas de détecter la triche mais de **supprimer tout intérêt à tricher**, sans pénaliser les élèves motivés ni empêcher l’accompagnement parental.
Principe : **« À la maison, je m’entraîne. En classe, je montre ce que je sais faire. »**
Commun à la Lecture et au Calcul, compatible GS / CP / CE1, extensible aux futurs modules.

## 2. Règles d’or UX
Zéro friction pour l’élève ; zéro manipulation quotidienne obligatoire pour l’enseignant ; aucun code supplémentaire pour l’élève ; aucune perte de données ; aucun sentiment de punition ; aucun vocabulaire de triche auprès des enfants ; basculement automatique ; identité visuelle et univers ludique préservés ; interface non complexifiée. Analyser d’abord l’architecture, les mécanismes de progression, de validation, de récompense et les dépendances Lecture / Calcul ; réutiliser au maximum l’existant.

## 3. Deux modes
- **Mode Classe** = fonctionnement actuel, inchangé : progression officielle, validations, pièces, roue, animaux, achats, déblocage de jeux, salle de jeux, évaluations officielles. Tout est enregistré normalement.
- **Mode Maison** = entraînement et exploration : refaire les exercices précédents, continuer, découvrir les niveaux suivants, progresser dans un **parcours d’entraînement parallèle**, jouer aux jeux déjà débloqués, consulter ses animaux, recevoir encouragements et feedbacks habituels. Il ne peut **pas** : modifier sa progression officielle, gagner des pièces, déclencher la roue, obtenir de nouveaux animaux, débloquer définitivement des jeux, obtenir des récompenses permanentes, acheter dans la boutique, modifier ses scores officiels, valider officiellement une compétence. Les évaluations y sont des entraînements non certificatifs.

| Fonctionnalité | Classe | Maison |
|---|---|---|
| Réaliser des exercices | Oui | Oui |
| Explorer de nouveaux niveaux | Oui | Oui |
| Progression officielle | Oui | Non |
| Progression d’entraînement | — | Oui |
| Gain de pièces | Oui | Non |
| Roue des récompenses | Oui | Non |
| Acquisition d’animaux | Oui | Non |
| Consultation du zoo | Oui | Oui |
| Boutique et achats | Oui | Non |
| Jeux déjà débloqués | Oui | Oui |
| Déblocage permanent de jeux | Oui | Non |
| Validation des compétences | Oui | Non |
| Feedback pédagogique | Oui | Oui |
| Statistiques d’entraînement | — | Oui |

## 4. Double progression
- **A. Officielle** : référence pédagogique (niveau, compétences, évaluations validées, déblocages permanents, récompenses, informations affichées à l’enseignant). Modifiable seulement par les exercices faits en Mode Classe.
- **B. Entraînement** : niveaux explorés à la maison ; indépendante, persistante, synchronisée entre appareils, sans conséquence économique ni valeur de validation.
- Exemple : vendredi officiel 4 / entraînement 4 ; samedi il découvre 5, 6, 7 à la maison → entraînement 7, officiel 4, pièces inchangées ; dimanche il retrouve 7 ; lundi le Mode Classe revient, il retrouve l’officiel 4 et valide progressivement.
- **Synchronisation** : l’entraînement n’est jamais inférieur à l’officiel (il est relevé quand l’officiel le dépasse). **Aucune synchronisation inverse** : ne jamais convertir une progression Maison en progression Classe.
- **Limites pédagogiques** : respecter les parcours attribués, modules autorisés, restrictions, ordre des apprentissages, prérequis, activités qui demandent une intervention humaine. Le Mode Maison ne contourne pas les choix de l’enseignant.

## 5. Activation automatique (par classe)
- **5.1 Horaires** par défaut : lundi, mardi, jeudi, vendredi 8 h 30 – 16 h 30 = Classe ; mercredi, samedi, dimanche = Maison. Modifiables : jours travaillés, horaires, plusieurs créneaux par jour. Ne pas l’imposer à l’inscription.
- **5.2 Vacances** : calendrier officiel français si possible (zones A, B, C, Corse, personnalisé), jours fériés si fiables ; pendant les vacances = Maison. Source officielle maintenable, mise en cache, correction manuelle possible ; en cas d’indisponibilité, ne jamais bloquer l’accès aux exercices.
- **5.3 Mode Vacances manuel** : jusqu’à désactivation, ou jusqu’à une date (retour automatique).
- **5.4 Gel immédiat** : bouton « Activer le Mode Maison » (sous-titre : « Les élèves peuvent continuer à s’entraîner sans modifier leur progression ni gagner de récompenses. »), facile d’accès.

## 6. Protection renforcée par séance
Les horaires ne prouvent pas la présence à l’école. Trois niveaux :
1. **Automatique** (recommandé par défaut) : Classe pendant les horaires, hors vacances.
2. **Renforcée** : horaire autorisé **et** séance ouverte par l’enseignant (« Démarrer une séance Zoo », un clic ; durée 60 min par défaut, 15 / 30 / 45 / 60 / 90 ou personnalisée ; fin automatique ou manuelle ; temps restant affiché discrètement ; pas de reconnexion des élèves).
3. **Désactivée** : fonctionnement historique (progression et récompenses à tout moment).
Si c’est simple : pouvoir exclure un élève absent de la séance. Pas de géolocalisation, de vidéo ni de collecte intrusive.

## 7. Interface enseignant
Section **« Travail à la maison »** dans les réglages de la classe (« Permettez à vos élèves de s’entraîner chez eux tout en préservant la fiabilité de leurs acquis et de leurs récompenses. ») : Protection de la progression (Automatique — recommandé / Renforcée / Désactivée) ; Horaires scolaires ; Vacances scolaires (zone, activation manuelle, date de fin) ; Actions rapides (Activer le Mode Maison, Reprendre le fonctionnement habituel, Démarrer une séance Zoo). Réglages avancés repliés. Indicateur discret du mode actif dans le tableau de bord (Mode Classe / Mode Maison / Mode Vacances / Séance Zoo en cours). Réglages indépendants par classe.

## 8. Interface élève
- Mode Classe : interface actuelle.
- Mode Maison : petite icône maison + « Mode Maison ». À la première connexion, message porté par un animal : « Bienvenue ! Entraîne-toi à la maison pour devenir encore plus fort en classe ! » puis « Ici, tu t’entraînes. En classe, tu pourras gagner tes pièces et tes récompenses. » (lecture audio possible ; pas à chaque connexion).
- Réussite en Mode Maison : encouragements à la place des pièces (Bravo ! Tu progresses ! Quel champion ! Tu seras prêt pour la classe ! Ton animal est fier de toi !). Jamais « Récompense refusée / bloquée », « Triche interdite », « Tu ne peux pas gagner de pièces ».
- Retour en classe après un entraînement significatif : éventuellement « Prêt à montrer ce que tu as appris à la maison ? », sans ralentir.

## 9. Salle de jeux
En Mode Maison : jeux déjà débloqués accessibles ; aucun gain de pièces, aucun déblocage permanent, aucun record officiel modifié, aucun impact sur les classements, aucun achat. Scores affichés pour le plaisir, distincts des records. Si jouer coûte des parties ou des pièces : fonctionnement propre au Mode Maison sans toucher au solde officiel (à analyser). Ni obligation de travail, ni contournement des règles économiques.

## 10. Statistiques d’entraînement
Dans la fiche de l’élève, section secondaire **« Entraînement à la maison »** : exercices réalisés, séances, date du dernier entraînement, temps d’activité estimé, domaines travaillés, dernier niveau exploré, progression d’entraînement. Séparées des données officielles, avec la mention « Activités réalisées hors validation officielle. L’élève a pu être accompagné. » Jamais dans les scores de maîtrise, évaluations, bilans, moyennes, classements, statistiques officielles. Pas d’alertes ni de notifications. Pas de classement du travail à domicile, pas de série quotidienne obligatoire, pas de récompense liée aux connexions, pas de compétition : l’entraînement à domicile est une opportunité, jamais une condition.

## 11. Technique et sécurité
- **11.1** Détermination centralisée du mode effectif d’un élève (classe, protection, fuseau horaire, horaires, vacances, gel manuel, séances, restrictions individuelles), sans dupliquer la logique dans chaque module.
- **11.2 Ordre de priorité** : 1) gel manuel ou Mode Vacances manuel → Maison ; 2) protection désactivée → historique ; 3) vacances automatiques ou hors horaires → Maison ; 4) protection renforcée sans séance valide → Maison ; 5) restriction individuelle → Maison ; 6) sinon → Classe.
- **11.3** Heure du **serveur**, fuseau de la classe, changements d’heure. Changer l’heure de la tablette ne doit rien permettre.
- **11.4** Auditer et protéger côté serveur tout ce qui crédite des pièces, débloque des récompenses, valide un niveau, déclenche la roue, modifie la collection d’animaux, achète, modifie un record officiel, enregistre une évaluation. Une requête directe ne doit pas contourner. Aucune clé privilégiée côté client.
- **11.5** Modèle de données indicatif (réglages de mode par classe, horaires, exceptions de vacances, séances de l’enseignant, progression et activité d’entraînement) ; ne pas créer de tables si l’existant suffit ; progression d’entraînement isolée de l’officielle ; opérations sensibles atomiques et idempotentes.
- **11.6 Changement de mode pendant un exercice** : commencé en Classe, fini en Maison → pas d’interruption, enregistré comme entraînement, ni progression officielle ni récompense. Commencé en Maison, fini en Classe → pas de validation officielle ; le prochain exercice sera en Classe. Une validation officielle exige un exercice commencé **et** terminé sous autorisation, sans interruption, vérifié par le serveur.
- **11.7 Hors ligne / mode non confirmé** : entraînement autorisé si possible, pas de récompense, pas de progression officielle, jamais de conversion ultérieure.
- **11.8 Migration** : ne supprimer aucune progression, aucun solde, aucun animal ; ne réinitialiser aucune classe ; ne modifier aucun parcours. Initialiser l’entraînement depuis l’officiel. Migration non destructive, idempotente, réversible autant que possible. **Classes existantes : fonctionnement historique gardé, activation proposée à l’enseignant. Nouvelles classes : protection automatique par défaut.**

## 12. Parents
Texte à ajouter aux informations de connexion, copiable depuis l’espace enseignant : « Votre enfant peut utiliser Zoo à la maison pour revoir ses apprentissages et découvrir de nouvelles activités. Vous pouvez naturellement l’accompagner. Le travail réalisé à domicile ne modifie pas sa progression officielle ni ses récompenses. Cela permet à l’enseignant de conserver une vision fidèle des compétences acquises en classe. »

## 13. Landing page
Titre « Un apprentissage qui continue à la maison. » ; texte « Vos élèves peuvent poursuivre leur entraînement en dehors de la classe, avec ou sans l’aide de leurs parents. Leur progression officielle et leurs récompenses restent protégées, afin de préserver la fiabilité de votre suivi pédagogique. » ; accroche « À la maison, je m’entraîne. En classe, je montre ce que je sais faire. » Respecter la structure et le design actuels.

## 14. Tests et critères d’acceptation
Lundi pendant les horaires → Classe ; lundi soir, mercredi, samedi, vacances → Maison ; gel manuel pendant la classe → Maison ; fin du Mode Vacances manuel → retour normal ; heure du téléphone modifiée → aucun contournement ; exercice réussi en Maison → entraînement enregistré, aucun gain de pièces ; exploration de plusieurs niveaux → officiel inchangé ; reconnexion le lendemain → entraînement conservé ; retour en classe → niveau officiel ; officiel supérieur à l’entraînement → entraînement relevé ; roue en Maison → rien ; jeu en Maison → aucun impact économique ; achat ou validation par requête directe en Maison → refus du serveur ; changement de mode pendant un exercice → règles de continuité ; fin de séance → Maison ; gel pendant une séance → Maison prioritaire ; perte de connexion → entraînement sans validation ; deux appareils en même temps → aucun double crédit ; réglages d’une classe → aucun effet sur les autres ; Lecture vers Calcul → même mode ; GS, CP, CE1 compatibles ; migration d’un élève existant → aucune perte ; changement d’heure été / hiver → horaires corrects ; protection désactivée → fonctionnement historique. Tester aussi les régressions.

## 15. Ordre de réalisation
Phase 1 Analyse (audit, cartographie de la progression et de toutes les sources de récompenses, vulnérabilités, modèle minimal) → Phase 2 Socle technique (mode centralisé, sécurité serveur, double progression, protection des récompenses, migration) → Phase 3 Expérience (enseignant, élève, salle de jeux, feedbacks, basculement) → Phase 4 Automatisation (horaires, vacances, gel, séances, statistiques) → Phase 5 Validation (tests automatisés, fonctionnels, sécurité, UX, régressions, communication).

## 16. Consignes
Priorités : 1 préservation des données, 2 fiabilité des données pédagogiques, 3 sécurité des récompenses côté serveur, 4 simplicité, 5 motivation des élèves, 6 aucune charge en plus pour les enseignants, 7 compatibilité entre modules. Autonomie maximale ; ne demander que si une décision est bloquante ou irréversible ; pas de refonte générale ; pas de surarchitecture ; conventions existantes. Avant déploiement : migrations, RLS, tests de sécurité, régressions. Rapport final : fonctionnalités, fichiers, migrations, sécurité, tests, limites, décisions, points à valider.
**Critère ultime** : un enfant peut utiliser Zoo pendant toutes ses vacances, accompagné ou non, sans qu’une seule pièce soit indûment gagnée ni qu’une seule compétence officielle soit artificiellement validée ; à son retour en classe, il retrouve son parcours officiel et valorise naturellement ce qu’il a appris à la maison.
