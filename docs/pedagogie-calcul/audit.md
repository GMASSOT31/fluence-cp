# Pédagogie du Zoo de Calcul — audit (08/12/2026)

Demande de Gabriel (08/12/2026) : « la même logique [dans] l’onglet pédagogie pour l’interface zoo de calcul. Avec les mêmes tuiles, les mêmes parcours paramétrables, les mêmes fonctionnalités, avec les activités modifiables et des niveaux attribuables. »

Modèle : la Pédagogie de la Lecture (`docs/pedagogie/audit-ux.md`, `docs/pedagogie/avancement.md`).

## 1. Ce qui existe aujourd’hui en Calcul

Écran unique `#calcSettings` (`renderSettings` de `calcul/enseignant.js`), un seul bloc replié « Les exercices » :

| Élément | Où | Enregistré dans |
|---|---|---|
| Questions par série (5–20), seuil de réussite (50–100 %), voix automatique | champs communs | `lab_calc_settings` (RPC `lab_teacher_settings_set`) |
| Étapes proposées, cases à cocher par activité (Écouter, Addition, Soustraction) ; 7 étapes obligatoires | trois boutons | `lab_calc_settings.levels` |
| « Visualiser » une étape | sous chaque liste | rien (aperçu) |
| Réglages du parcours GS, du parcours CE1 | deux boutons | `teacher_zoo_settings.settings.gs` / `.ce1` |
| « Exercices décrochés » | bouton | vide |
| Niveau GS / CP / CE1 d’un élève | **dans Ma classe seulement** (`trackBox`, `trackBulk`) | `teacher_zoo_settings.settings.tracks` |
| Appliquer les réglages de l’admin à une classe | bloc doré | `zoo_class_pedagogy` (sujet `calcul`) |

Côté élève : l’ordre de la mission est **fixe** (`MISSION` de `calcul/engine.js`, 46 étapes qui alternent nombres et calculs) ; l’enseignant peut seulement retirer des étapes facultatives. Une étape de calcul attend que les nombres utilisés soient reconnus (`ready()`), les soustractions attendent 0–16.

## 2. Ce qui manque par rapport à la Lecture

| Lecture | Calcul aujourd’hui |
|---|---|
| Accueil à tuiles (`#pedaHome`), une vue à la fois, « ← Pédagogie » | un bloc replié, boutons qui s’excluent |
| « Contenu des exercices » : 3 colonnes numérotées, cases modifiables, aperçu, « ▶ Essayer » | contenu non modifiable (questions tirées au hasard par le programme) ; seulement « Visualiser » |
| « Progressions » : niveau du parcours par élève / classe, ordre des sons (glisser, 🔒, retirer) | niveau réglable ailleurs (Ma classe) ; étapes à cocher, ordre fixe, pas de 🔒 |
| « Parcours des élèves » : boucle d’activités, modèles, classe + exceptions par élève | rien : même mission pour tous les élèves d’un enseignant |
| Objectifs, Médailles | questions / seuil / voix (équivalent) |

## 3. Contraintes techniques

- **Le serveur ne garde que quatre réglages du Calcul** (`pass`, `questions`, `voice`, `levels`) : tout autre réglage envoyé à `lab_teacher_settings_set` est effacé. Le seuil de réussite est appliqué par le serveur, le même pour toutes les étapes.
- **Sans migration** : le Zoo de Calcul lit déjà les réglages libres de la Lecture (`student_get_teacher_settings` : `tracks`, `gs`, `ce1`). Les nouveaux réglages (ordre des étapes, parcours de la classe et par élève, contenu modifié) peuvent y être rangés sous une clé `calc`. Le serveur accepte n’importe quel identifiant d’étape (`^[a-z0-9_-]{1,20}$`) et ne vérifie pas le contenu des questions : une étape créée par l’enseignant est donc possible.
- **Limites sans migration** : (1) « Appliquer mes réglages à une classe » (admin) ne copierait pas ces nouveaux réglages ; (2) un seuil ou un nombre de questions différent par étape n’est pas possible (le serveur n’en connaît qu’un) ; (3) les nouveaux comptes ne recevraient pas ces réglages du modèle admin.
- Une migration courte (ajouter les clés à la liste acceptée par `lab_teacher_settings_set`) lèverait (1) et (3). Elle n’est pas nécessaire pour commencer.
- Pages élèves : syntaxe ES2018 (iPad iOS 12).

## 4. Découpage proposé (une PR par lot)

- **Lot A — Accueil à tuiles** : en mode Calcul, Pédagogie s’ouvre sur les mêmes portes que la Lecture (📚 Contenu des exercices, 📈 Progressions, 🧭 Parcours des élèves, 🎯 Réussite d’une série). Les réglages actuels sont rangés derrière ces portes, rien ne change pour les élèves.
- **Lot B — Progressions** : trois volets comme en Lecture. 🎚️ Niveau du parcours (GS / CP / CE1 par élève ou pour la classe, même écran que la Lecture, matière Calcul) ; 🔢 Progression des étapes (liste unique dans l’ordre de la mission, retirer / remettre, 🔒 sur les étapes déjà commencées, déplacer si le choix de Gabriel le permet) ; réglages GS et CE1 rangés dans le volet du niveau.
- **Lot C — Parcours des élèves** : blocs Écouter / Addition / Soustraction à allumer, éteindre, déplacer ; modèles tout prêts ; parcours de la classe et parcours d’un élève ; « Ce que cela change », « Ce que voit l’élève ». Mêmes règles qu’en Lecture (sans réglage rien ne change ; éteint = plus proposé, ne compte plus ; rallumé = sans rattrapage). Ma classe ne compte que les activités du parcours.
- **Lot D — Contenu des exercices** : trois colonnes numérotées (1 Choisissez l’étape, 2 Modifiez le contenu, 3 Vérifiez ce que voit l’élève), « ▶ Essayer ». Contenu modifiable selon le choix de Gabriel.

## 5. Décisions demandées à Gabriel

Voir `avancement.md` pour les réponses.
