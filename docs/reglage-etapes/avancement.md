# Réglage des étapes (français GS d’abord) — passation

État au 21/12/2026 : **PR #602 publiée sur `main` (`a777f1b`) avec l’accord de Gabriel, vérifiée en ligne, aucune migration.** Chromium seulement (pas de vrai Safari, pas de vraie tablette).

## Ce que voit l’enseignant

Catalogue › Apprendre à lire › À partir de la GS › une étape (« Les lettres du prénom », « Groupe 1 »…) › bloc **« Réglage de cette étape »** › « ⚙️ Régler cette étape ». L’éditeur s’ouvre dans le Catalogue (plein écran sur téléphone) ; après « Enregistrer » ou « Annuler », la même étape est affichée. Aucun renvoi vers l’ancienne interface.

Dans l’éditeur, deux listes :

1. **Passages obligatoires** (dans l’ordre) : l’élève sort de l’étape quand ils sont tous acquis.
2. **Révisions programmées plus tard** : elles reviennent toutes seules après la sortie et **ne bloquent jamais** la suite.

Pour chaque activité, trois réglages séparés, plus le contenu :

| Réglage | Sens |
|---|---|
| **Fréquence de passage** | obligatoire : à chaque séance, une séance sur 2, 3… ; révision : combien de séances après la sortie, puis tous les combien tant qu’elle n’est pas acquise |
| **Questions par série** | longueur d’une série |
| **Séries réussies exigées** | nombre de séries réussies de suite, sans aide, pour que le palier soit acquis (+ le seuil de réussite d’une série) |
| **Contenu de l’exercice** | lettres : nombre de choix, et « lettres cibles » (celles de l’étape seulement, + N autres lettres, compléter jusqu’à N pour un prénom court, lettres précises) |

« ✨ Partir du réglage recommandé » pose en un geste : capitales à 2 choix (8 questions, 2 séries), puis capitales à 3 choix avec 3 autres lettres comme **vraies cibles**, puis révisions en script (séance suivante) et en cursive (2 séances après), toutes les 2 séances. Il n’y a **aucun mode « prénom court » à part** : c’est le même réglage, les lettres ajoutées font le travail.

« ↩ Revenir au parcours habituel » retire le réglage de l’étape. **Sans réglage enregistré, rien ne change** pour une classe.

Fiche de l’élève (Pilotage › élève › « Fiche PDF · détail » › Tous les résultats de français) : pour chaque palier, **⚪ pas encore travaillé, 🟡 à revoir ou ✅ acquis**, et quand la révision est prévue.

## Règles (ne pas les changer sans Gabriel)

- **Séance** = un jour où l’élève a terminé au moins une série de lettres. Deux révisions au plus par séance (`REV_MAX`), la plus ancienne d’abord, avant la mission.
- **Acquis** = le nombre demandé de séries réussies de suite, sans aide. Deux séries ratées de suite sur un passage obligatoire = aide (une série aidée réussie retire l’aide, ne compte pas). Jamais d’aide en révision.
- **Une réussite ne vaut que pour le palier joué, dans l’écriture jouée.** La cursive n’est jamais acquise d’avance.
- **Passer à la suite ne valide rien.** Sortie d’étape gardée (`out`) : « ok » (obligatoires acquis ou dispensés) ou « passe » (l’élève était déjà plus loin quand le réglage est arrivé, ou l’enseignant l’a placé plus loin). Après la sortie, les obligatoires non validés ne sont plus imposés et restent « pas encore travaillé ».
- **Défi des lettres** : rôle gardé. Il passe en premier ; une capitale reconnue sort des séries de capitales seulement. Un palier sans lettre à travailler est **dispensé** (≠ acquis) ; script et cursive restent proposées.
- **Priorités** : parcours personnalisé de l’élève › de la classe › réglage d’étape › modèle par groupe › parcours habituel.
- **Identités stables** : chaque élément a un identifiant (`e…`), jamais son rang. Clé d’étape = « prenom » ou les lettres du groupe (« AIORLS »), pas son numéro : réordonner les groupes ne déplace aucune réussite ; changer les lettres d’un groupe laisse son réglage de côté (il n’est pas attribué à un autre groupe).
- **Contenu changé** (activité, choix, lettres cibles) = nouvelle empreinte : le palier est à refaire, l’ancienne réussite reste dans l’historique (`old`, `lecture.val`) et n’est pas reportée. Changer l’ordre, la fréquence, la place d’une révision, le nombre de questions ou de séries ne fait rien refaire.
- **Réglage changé pendant une série** (palier retiré, contenu ou longueur différents) : carte « On recommence ! », rien n’est attribué.
- Aucune reprise des anciens essais : un élève au milieu de l’ancienne étape refait le palier réglé ; rien n’est effacé.

## Code

| Fichier | Rôle |
|---|---|
| `etapes.js` (`ZooEtapes`) | moteur générique, sans lettres : plan, empreinte, séances, états, sortie, révisions dues, série terminée, résumé. Node + navigateur, ES2018 |
| `etapes-editeur.js` (`ZooEtapesEditor.open`) | éditeur générique ; le module fournit un adaptateur (`acts`, `clean`, `newId`, `sig`, `def`, `content`, `label`, `reco`, `legacy`) |
| `gs-data.js` | adaptateur des lettres : `ETAPE`, `etapeKey`, `etapeTargets`, `etapeAll`, `etapesView`, `etapeReco`, `etapeLabel`, `diagStep` ; `path()` remplace les paliers d’un groupe réglé par ses passages obligatoires |
| `gs-lecture.js` | Zoo élève : `etSync`, `etRev`, `etPick`, `etRecord` ; accueil « 🔁 Je revois mes lettres » |
| `catalogue-enseignant.js` | `etapeBlock`, `gsEtapeAdapter` ; pont `ZooCatalogueCtx.gsEtapes` / `setGsEtape` d’enseignants.html |
| `pedagogie.js` | `gsEtapesBox` (états dans la fiche), `gsReadingRoute` |

Données : `settings.gs.lecture.etapes = {steps: {clé: {items: [{id, act, kind: "must"|"rev", every, q, need, seuil, after, c}]}}}` ; élève : `progress.gs.etapes = {s: {n, d}, steps: {clé: {out, by, os, it: {id: {sig, n, ok, ko, last, aid, val, tg, ex}}, old}}}` ; journal des séries : `e` (étape), `r` (1 = révision). Clé de validation `e_<id>_<empreinte>`.

**Pour brancher un autre module** : écrire son adaptateur (activités, contenu, empreinte), ranger ses plans dans ses réglages, appeler `ZooEtapes` pour l’état et `ZooEtapesEditor.open` depuis sa fiche du Catalogue. Le moteur et l’éditeur ne changent pas.

## Essais

- `node tools/test_etapes_moteur.js` : 19 essais (règles, révisions, identités, défi, parcours personnalisé).
- `python3 tools/build_test_pages.py && node tools/test_etapes_gs.js` : 25 essais dans le navigateur, de l’enseignant à l’élève, ordinateur et 375 × 667 (`CAPTURES=dossier` garde les captures de la démonstration). Profils fictifs : parcours neuf, déjà avancé, au milieu de l’étape, série en cours, défi complet ou partiel, réglage rouvert, parcours personnalisé, prénom court.

## Démonstration (captures dans `docs/reglage-etapes/captures/`)

Enseignant : `pc-1` l’étape dans le Catalogue, `pc-2` et `pc-3` l’éditeur et « Ce que vivra l’élève », `pc-4` l’étape réglée, `pc-5` les états dans la fiche ; téléphone : `tel-2`, `tel-4`, `tel-5`.
Élève (Lea) : `eleve-pc-1` accueil, `eleve-pc-2` palier 1 à deux choix, `eleve-pc-4` palier 2 avec d’autres lettres, `eleve-pc-5` jour 2 « Je revois mes lettres », `eleve-pc-7` jour 3 révision en cursive, `eleve-pc-8` « On recommence ! » ; téléphone : `eleve-tel-2`, `eleve-tel-3`.

## Limites connues

- La simulation « ▶️ Simuler » de la fiche ne fait pas avancer les séances : elle montre les passages obligatoires, pas le retour des révisions sur plusieurs jours.
- Les étapes « Bien démarrer » et « Évaluer les trois écritures » n’ont pas de réglage d’étape ; les autres modules non plus (lot suivant).
- Les barres et la toile de Ma classe comptent les passages obligatoires validés ; les révisions acquises apparaissent dans la fiche, pas dans la barre.
- Les activités insérées par le « + » du parcours GS (J’infère, Ductus…) ne font pas exister une séance : seules les séries de lettres comptent.
- Deux essais anciens échouent déjà sur `main`, sans lien avec ce lot : `test_gs_recette` (T03) et `test_catalogue` (fiche Numération, « Droite graduée »).
