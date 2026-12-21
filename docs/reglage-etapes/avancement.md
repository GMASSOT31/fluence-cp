# Réglage des étapes (français GS d’abord) — passation

État au 21/12/2026 : **PR #602 publiée sur `main` (`a777f1b`) avec l’accord de Gabriel, vérifiée en ligne, aucune migration.** Chromium seulement (pas de vrai Safari, pas de vraie tablette).

## Lot 2 (21/12/2026) : tout régler depuis le Catalogue — **PR en brouillon à valider, rien de publié, aucune migration**

Demande de Gabriel : le moteur ne change pas ; l’accès et la présentation changent. Tout se fait dans Catalogue › Apprendre à lire › À partir de la GS, sans repasser par « Lettres de GS » de l’ancienne Pédagogie (qui reste en secours, non masquée).

**À gauche, « Étapes de la progression »** : les étapes viennent des réglages de l’enseignant (`gsSteps` de catalogue-enseignant.js), dans son ordre ; « Bien démarrer », « Les lettres du prénom » et l’évaluation gardent leur rôle. Sur chaque groupe : **↑ ↓** (ordre), **✕** (retire du parcours sans rien supprimer). « Étapes retirées » › « Remettre » rend le groupe avec ses lettres, son numéro et son réglage, à la fin. Un groupe retiré ne revient pas en « dernières lettres ». « + Créer un groupe de lettres » et, dans l’étape, « ✏️ Modifier les lettres » : une lettre déjà dans un autre groupe est refusée en nommant ce groupe ; si l’étape avait un réglage, l’écran prévient avant d’enregistrer. Case « Commencer par les lettres du prénom » dans l’étape du prénom.

**Identité des groupes (gs-data.js)** : `settings.gs.lecture.ids = {lettres: numéro}`, `nid` (prochain numéro, jamais réutilisé), `retired = [lettres]`. Sans `ids` enregistrés, numéro = rang (comme avant : aucune clé ne change). Les clés de réussite `g<numéro>-<palier>` suivent donc les lettres, pas la place. Déplacer, retirer, remettre : aucun numéro ne change. **Changer les lettres = groupe nouveau** (numéro neuf) : aucune réussite reportée ; le réglage de l’étape est recopié sous les nouvelles lettres avec de nouvelles identités, l’ancien est gardé. Fonctions : `groupMove`, `groupRetire`, `groupRestore`, `groupLetters`, `groupKey`. Enregistrement : pont `setGsLecture` d’enseignants.html (même enregistrement que l’ancien écran).

**À droite, « Activités de cette étape »** : une ligne par activité de CETTE étape (nom, Choix proposés, Questions par série, Réussite « 80 % (4 sur 5) », Séries réussies d’affilée), puis « Avant le groupe suivant : X séries réussies, Y questions minimum ». Une étape sans réglage affiche son parcours habituel écrit comme une liste (`etapeLegacy`) ; l’éditeur s’ouvre dessus et n’enregistre que si l’enseignant modifie. Chaque étape est donc indépendante : modifier « Lettres capitales » du groupe 1 ne touche pas le groupe 2.

**Éditeur (`etapes-editeur.js` réécrit)** : une ligne par activité ; les nombres cochés de « Choix proposés » sont des paliers (2 choix, puis 3…), pas un découpage des questions ; fréquence et lettres cibles derrière « Réglages avancés de cette activité » ; révisions derrière « Réglages avancés : révisions programmées plus tard (N) » ; rien n’est effacé à l’ouverture ; résumé collé au-dessus de « Enregistrer » ; 24 paliers au plus par étape (`MAX` d’etapes.js). Téléphone : plein écran, « Enregistrer » et « Annuler » ramènent à la même étape.

**Banque de français dans « + Ajouter une activité » (demandé le 21/12/2026)** : le menu de chaque ligne propose les six activités des lettres et **17 autres activités de français** (`ZooGSData.BANK` : celles du « + » du parcours GS, sans les maths ; les échecs n’y ont jamais été). Une activité de la banque posée dans une étape n’est pas un palier de lettres : `etapeInserts` la transforme en insertion de cette étape seulement (format de gs-carte.js, `rep: 0`, identité = celle de l’élément, clé de passage `gs:<étape>:<id>`), ajoutée à la liste de l’élève dans zoo-connecte.html. Elle est jouée par le vrai moteur, garde sa progression et sa réussite, ne retarde jamais le groupe suivant. Seul réglage : « Exercices à ce passage » (1 à 4 ; le tracé prend les lettres de l’étape). Une étape doit garder au moins une activité de lettres. Les entrées non raccordées sont listées dans l’éditeur avec ce qui manque (inventaire `ZooGSCarte.FAMILIES`, maths, diagnostics du CP).

**Essais** : `node tools/test_etapes_catalogue.js` (17 : règles, enseignant ordinateur et 375 × 667, élève, les 17 activités de la banque lancées depuis une étape), `node tools/test_etapes_gs.js` (25, adapté au nouvel écran), `node tools/test_etapes_moteur.js` (19).

**Limites et choix à confirmer**
- Chromium seulement ; ni vrai Safari ni vraie tablette.
- « L’ordre alphabétique » range les lettres déjà vues : si un groupe change de place, son palier d’ordre peut être à rejouer (jamais attribué à un autre groupe).
- Lettres modifiées = nouveau groupe : les élèves retravaillent ce groupe (choix : ne jamais reporter une réussite vers d’autres lettres).
- Une lettre déjà prise est refusée ; il faut d’abord l’enlever de l’autre groupe (pas de déplacement automatique).
- Banque : la fin de chaque exercice passe par le point d’arrivée commun `carteEnd` (essayé pour les 17 ; les fins réelles de chaque moteur sont couvertes par `test_gs_carte`, `test_gs_familles`, `test_gs_cahier`). Les activités du parcours GS habituel d’un élève (syllabes, J’entends en GS, Je trouve le son, Les trois écritures) s’ajoutent toujours à chaque étape : une même activité posée aussi dans l’étape est jouée deux fois. Une activité de la banque ne peut pas être une révision programmée. Un élève ou une classe au parcours personnalisé garde son parcours.
- La fiche de l’élève (Pilotage › Son parcours) ne montre pas encore les activités de la banque posées dans une étape ; la carte des étapes réglées les signale d’une ligne.
- L’ancien écran « Lettres de GS » reste accessible : son ✕ garde l’ancien comportement (lettres renvoyées à la fin). Les réglages habituels communs à toutes les étapes (valeurs par défaut) s’y règlent encore : le raccourci n’est donc pas masqué.

## Ce que voit l’enseignant (lot 1, PR #602)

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
