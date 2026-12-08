# Pédagogie du Zoo de Calcul — avancement et passation

Audit et découpage : [`audit.md`](audit.md). Modèle : la Pédagogie de la Lecture (`docs/pedagogie/`).

## Choix de Gabriel (08/12/2026)
- **Parcours des élèves = boucle par palier de nombres** : à chaque palier, l’élève enchaîne les blocs allumés (Écouter, Addition, Soustraction) dans l’ordre choisi ; classe + exceptions par élève ; modèles Complet / Nombres seuls / Sans soustraction.
- **Contenu des exercices = cases modifiables** : nombres à reconnaître et calculs en cases, étapes créées par l’enseignant possibles ; sans modification, tirage au hasard comme aujourd’hui.
- **Sans toucher à la base** : nouveaux réglages rangés dans les réglages libres de l’enseignant (`teacher_zoo_settings.settings`, clé `calc`), lus par le Zoo de Calcul via `student_get_teacher_settings`. Limite connue : « Appliquer mes réglages à une classe » (admin) ne les copie pas. Une migration ne sera proposée que si cette limite gêne.
- **Publication** : chaque lot testé est fusionné sans redemander (accord du 08/12/2026 pour ce chantier) ; jamais la base sans accord.

## Lots
- **Lot A fait (08/12)** : en mode Calcul, Pédagogie s’ouvre sur un accueil à tuiles (`renderSettings` de calcul/enseignant.js v44, classes `peda-home` / `peda-door` / `peda-back` de la Lecture) : « 📚 Contenu des exercices » (choisir une étape, « Visualiser »), « 🔢 Progressions » (étapes cochées du CP, parcours de GS, parcours de CE1), « 🎯 Réussite d’une série » (questions, seuil, voix). Une vue à la fois : attribut `data-cv` de `#calcSettings` (home / contenu / prog / reussite), éléments marqués `cv-home`, `cv-contenu`, `cv-prog`, `cv-reussite` ; « ← Pédagogie ». Bloc doré de partage (admin) sur l’accueil. Mêmes réglages et même enregistrement qu’avant, rien ne change pour les élèves. La porte « Parcours des élèves » arrivera avec le lot C. Test : `enseignants-test.html?role=admin&pedago=1` + faux jeton du Calcul (`zoo_matiere = calcul`).
- Lot B — Progressions (niveau du parcours, progression des étapes, GS / CE1).
- Lot C — Parcours des élèves (boucle par palier, classe et élève).
- Lot D — Contenu des exercices (cases, aperçu, « ▶ Essayer »).
