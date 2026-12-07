# Pédagogie — audit UX et propositions

**État au 07/12/2026 : choix faits par Gabriel (ci-dessous). Avancement : `avancement.md`.** Demande de Gabriel : Pédagogie doit être le lieu du paramétrage général : changer le contenu de tous les exercices très simplement en voyant le résultat, changer la progression des phonèmes, et un nouvel outil « édition de parcours » pour un élève ou une classe (quelles activités s'enchaînent, de manière cyclique).

## Choix de Gabriel (07/12/2026)
- **Parcours** : solution A, la boucle par son (classe + exceptions par élève, modèles tout prêts).
- **Saisie du contenu** : en cases, aperçu de l'élève à côté.
- **Ordre** : 1. accueil à trois portes + progression à faire glisser ; 2. contenu son par son ; 3. parcours de la classe ; 4. parcours par élève.
- **Publication** : chaque lot testé est fusionné et mis en ligne sans redemander ; jamais de modification de la base sans son accord.

## Méthode
Pages de test (`enseignants-test.html?pedago=1`, admin), Playwright en 1366 × 768 et 375 × 667 : accueil de Pédagogie, « Progression et réussite », « Les activités », éditeurs « Je lis » et « J'écoute », « Progression des phonèmes ». Limite : compte de test, pas d'observation d'enseignantes.

## Constats

| Constat | Mesure |
|---|---|
| Tout est rangé par activité, jamais par son | 15 gestes pour revoir les 5 activités d'un même son (tuile + choix du son, 5 fois) |
| Accueil = deux lignes repliées | 3 gestes avant de voir un contenu (déplier, tuile, choisir le son) |
| L'éditeur s'ouvre sous les tuiles | 600 px plus bas sur ordinateur, hors écran sur téléphone |
| On ne voit pas ce qu'on modifie | zone de texte brute (espaces, retours à la ligne, « / ») ; « Visualiser » en bas ouvre une fenêtre à part |
| Progression des sons cachée dans « Progression et réussite » | 48 pastilles, aucune poignée ni consigne pour déplacer |
| Le parcours ne se règle pas | ordre J'entends › J'écoute › J'écris › Je lis › Je comprends identique pour tous |
| Portée peu claire | « Ces réglages s'appliquent à vos classes qui utilisent vos réglages personnels » ; bloc d'administration très présent |

![Éditeur de lecture](audit-ux/02-je-lis.jpg)
![Progression des phonèmes](audit-ux/03-phonemes.jpg)

À garder : enregistrement automatique, « Rétablir le contenu d'origine », « Visualiser » (vrai exercice sans compte), la frise du parcours, la protection des sons déjà commencés.

## Propositions

### 1. Accueil à trois portes
« 📚 Contenu des exercices », « 🔤 Progression des sons », « 🧭 Parcours des élèves » ; objectifs de fluence, médailles et partage des réglages repliés dessous.
![Accueil](audit-ux/m-accueil.jpg)

### 2. Contenu son par son, aperçu à côté
Liste des sons (ordre de la progression) › les 5 activités du son, contenu en cases (toucher pour modifier, « + », coller une liste) › aperçu de ce que voit l'élève, mis à jour pendant la saisie, et « Essayer l'exercice ».
![Contenu](audit-ux/m-contenu.jpg)

### 3. Progression des sons à faire glisser
Une liste : poignée, cadenas si des élèves ont commencé le son, retirer / remettre, raccourci « Contenu ».
![Progression](audit-ux/m-progression.jpg)

### 4. Outil « Parcours » : trois solutions

| | A. Boucle par son (conseillée) | B. Profils tout prêts | C. Liste libre |
|---|---|---|---|
| Principe | boucle d'activités qui recommence à chaque son ; allumer / éteindre, réordonner, glisser une activité décrochée (Tuiles, imagier, série de calcul) ; 4 modèles ; classe + exceptions par élève | choisir un profil parmi 4 pour la classe ou un élève | suite d'étapes composée à la main, en boucle, sans suivre les sons |
| Pour | simple, garde la mission son par son et le « son validé » | le plus simple | le plus souple |
| Contre | effort gros | pas de sur-mesure | le Zoo doit choisir le son de chaque étape ; suivi par son moins clair |
| Effort | gros | moyen | très gros |
| Base | aucune (`settings` de l'enseignant, JSON libre) | aucune | aucune |

![Parcours A](audit-ux/m-parcours-a.jpg)
![Parcours B](audit-ux/m-parcours-b.jpg)
![Parcours C](audit-ux/m-parcours-c.jpg)

Décisions de CLAUDE.md §6 touchées par le parcours : « Ordre des parcours : toujours ÉCOUTER → DICTÉE → Lire » (devient l'ordre par défaut), « Carte mission » (affiche les étapes du parcours de l'élève), « Son validé » de Ma classe (activités du parcours de l'élève). Les règles d'avance (2 sons, médaille) ne changent pas.

## Ordre conseillé
1. Accueil à trois portes + progression à faire glisser (petit). 2. Contenu son par son avec aperçu (gros). 3. Parcours de la classe. 4. Parcours par élève + Ma classe mise en accord (`analyse()`, `r.next`, `soundGrid`, `missionBase` du Zoo élève).

## Repères techniques
- Éditeurs actuels : enseignants.html (`cfgTexts`, `cfgListen`, `cfgDictee`, `renderListenExo`, `renderDictee`, `setupReadingPreviews`, `exoLists` / `exoAutoOf`, `ZooExercisePreview`).
- Progression : `cfgSounds`, `loadSoundOrder`, protections de `docs/progression-phonemes/avancement.md`.
- Parcours : `mission()` / `missionBase()` de zoo-connecte.html ; `analyse()` de pedagogie.js (P, L, W, R, Cd) ; réglage envisagé `settings.paths = { classes: {id: [...]}, students: {id: [...]} }`.
