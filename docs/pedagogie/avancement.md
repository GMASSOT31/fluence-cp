# Pédagogie (espace enseignant) — avancement et passation

Cahier des charges et choix de Gabriel : [`audit-ux.md`](audit-ux.md). Publication : chaque lot testé est fusionné sans redemander (accord de Gabriel du 07/12/2026 pour ce chantier) ; aucune modification de la base sans son accord.

## Lots
- **Lot 1 fait (07/12)** : accueil `#pedaHome`, vues `body[data-peda]`, `#pedaBack` ; progression : cadenas (`loadWorkedSounds`, `workedSounds`), glisser-déposer souris (`moveSound`). La troisième porte « Parcours des élèves » arrivera avec le lot 3. Le glisser au doigt n’est pas fait (◀ ▶ sur tablette). Faux serveur : `enseignants-test.html?teacher=1&pedago=1` (13 sons verrouillés).
- **Lot 2 fait (07/12)** : `#sonPanel`, `renderSon`, `sonCases`, `sonParse` / `sonJoin`, `sonPreview`, `sonTry`, `sonHead`, `sonSynced` (enseignants.html). L’aperçu de droite est un rendu fidèle des cases, pas l’exercice lui-même (celui-ci s’ouvre par « ▶ Essayer »). « J’entends » et « Je comprends » ne sont pas modifiables ici (banque du Zoo ; l’éditeur admin de « Je comprends » reste dans « Réglages par activité »). Non fait : réordonner les cases en les glissant.
- Lot 3, parcours de la classe (boucle par son) : à faire.
- Lot 4, parcours par élève + Ma classe mise en accord : à faire.
