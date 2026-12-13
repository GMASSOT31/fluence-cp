# Parcours communs GS · CP · CE1
État : Calcul corrigé sur branche de travail. Aucun changement de production. Lecture suivie séparément.

## Contrat validé
- Le réglage individuel prime sur la classe, puis vient le parcours par défaut du niveau. Même logique dans Lecture et Calcul.
- Choisir, ordonner, retirer et réactiver les activités suit les règles existantes du CP. Une activité retirée ne revient pas dans « Ma mission ». Aucun effacement ni recalcul des réussites.
- Le niveau détermine les contenus et la progression (sons, lettres, nombres et difficulté), pas la prise en compte des choix de l’enseignant.
- Le catalogue peut distinguer les activités dont le contenu existe pour le niveau. Ne pas annoncer une activité inutilisable, ni remplacer silencieusement le parcours choisi par celui par défaut.
- Un changement d’activité, de parcours ou de niveau conserve l’historique ; ne pas déplacer un élève vers un autre niveau comme contournement. Conserver les règles de classe/maison et de récompenses.

## Points de divergence vérifiés
- Calcul CE1 : le parcours choisi est chargé dans `S.path`, mais `mission`/les étapes visibles passent directement par `ce1Mission`. Les échecs sont en plus refusés par la fonction de soumission pour GS et CE1, même si l’éditeur les propose.
- Calcul GS : `GSC.home` sort avant la mission commune et suit son propre catalogue. Les écrans et le suivi enseignant doivent consommer le même parcours effectif que l’élève.
- Lecture GS : `ZooGS.home` sort avant le résolveur de mission CP. `gs-lecture.js` reconstruit sa liste depuis la configuration pédagogique GS, sans utiliser le parcours individuel ou de classe.
- Lecture CE1 : pas de parcours activable à ce jour. La future progression devra utiliser la logique commune ; ne pas prétendre avoir ajouté les contenus du CE1.

## Recette
1. Même compte fictif : parcours habituel, parcours personnalisé de classe, dérogation individuelle, puis retour au parcours de la classe. Tester ordre et désactivation, et contrôler le titre côté « Ma mission » et la fiche enseignant.
2. Cas signalé : un CE1 qui a déjà réussi plusieurs centaines reçoit uniquement « J’apprends les échecs » ; la mission et la réussite d’une série fonctionnent sans effacer les centaines. Même test en GS et CP, avec des étapes d’échecs choisies ; une étape non choisie ne doit pas être acceptée côté serveur.
3. En Lecture, choisir une seule activité GS déjà disponible, puis en réactiver une autre ; le tableau et « Ma mission » suivent le réglage sans perdre le diagnostic ni les réussites.
4. Sans personnalisation : GS/CP/CE1 gardent leur fonctionnement initial ; les essais guidés et le mode Maison ne donnent pas les récompenses de classe.
5. Le serveur continue de vérifier l’identité d’élève et son parcours ; n’accorder aucun nouvel accès aux comptes. Base fictive seulement tant que la migration de production n’est pas approuvée.


## Calcul : implémentation et vérification
- `gradeSteps` / `gradeMission` composent l’ordre du parcours et les étapes disponibles. Le CP conserve son moteur, ses prérequis et ses étapes existantes ; les profils GS/CE1 sans réglage gardent leur mission habituelle.
- Les activités disposant déjà de séries réutilisables (échecs, exercices facultatifs) gardent leur contenu et leur identifiant. Le bloc de nombres est fourni par le niveau : séries GS ou centaines CE1, sans recopier ou déplacer les réussites.
- Pour GS personnalisé, les palier(s) du bloc de nombres utilisent les séries GS et la comptine reste proposée avant la première étape de nombres ; si les nombres ont été retirés, pas de comptine imposée.
- `20261223_echecs_tous_niveaux.sql` ne retire que le filtre du niveau. Le contrôle de la session, l’attribution de l’activité, la liste des étapes, les seuils et le mode Maison restent identiques. Appliquer avant de publier le site pour que la première série puisse être enregistrée.
- Recette locale : `python3 tools/check_syntax.py` ; `python3 tools/build_test_pages.py` ; `CHROMIUM=/tmp/chromium node tools/test_parcours_tous_niveaux.js` ; `CHROMIUM=/tmp/chromium node tools/test_echecs_parcours.js` ; `node tools/test_calcul_engine.js`. Les contrôles SQL de `tools/sql/test_echecs.sql` ont été exécutés sur PGlite jetable. Aucun identifiant réel d’élève.
