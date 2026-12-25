# Réglage des étapes (français GS d’abord) — passation

État au 21/12/2026 : **PR #602 publiée sur `main` (`a777f1b`) avec l’accord de Gabriel, vérifiée en ligne, aucune migration.** Chromium seulement (pas de vrai Safari, pas de vraie tablette).

## Lot 4 (21/12/2026) : réglages joués et « ▶ Essayer » — **PR en brouillon à valider, rien de publié, aucune migration**

Demande de Gabriel : ne montrer que des réglages qui ont un effet, régler « Je compte les syllabes » de bout en bout, alléger les lignes, essayer chaque activité GS.

**Série réglable** (`ZooGSData.SERIE` de gs-data.js) : trois activités de la banque ont une longueur et un seuil propres à chaque ligne d’un groupe.

| Activité | Roue crantée | Défaut du jeu | Bornes |
|---|---|---|---|
| Je compte les syllabes (`syll`) | « Nombre de mots à écouter », « Bonnes réponses nécessaires » | 8 mots, 7 justes | 4 à 12 mots |
| J’entends un son dans un mot (`phonogs`, ancien « J’entends en GS ») | « Nombre d’images à écouter », « Bonnes réponses nécessaires » | 8 images, 7 justes | 4 à 8 |
| Je trouve le son (`trouve`) | « Nombre de mots à écouter », « Bonnes réponses nécessaires » | 6 mots, 5 justes | 4 à 8 |

Un mot = une question. Rien n’est écrit tant que l’enseignant ne touche pas ces deux champs (`c.words`, `c.good` de la ligne) : sans eux, les règles du jeu ne changent pas. L’ancien « Exercices à ce passage » (`need`) n’est **pas** réinterprété : un ancien « 2 exercices » reste deux passages de 8 mots, affiché « Passages de l’activité avant la suite (ancien réglage) ». Les mots viennent toujours de la progression propre à l’activité. Chemin : ligne du plan → `etapeInserts` → `ZooGSCarte.insClean` (`words`, `good`) → `carteTarget` / `etBankRev` (révision : même moteur de révision, même réglage) → `gsPlay` → `ZooGSCahierUI.start(…, {words, good})` ou `phonoStart(…, {n, good})`.

**Inventaire des 17 activités de la banque** (ce qui est réellement appliqué ; « Revoir plus tard » et l’interrupteur marchent pour toutes) :

| Activité | Ce que fait l’élève | Contenu | Réussite | Réglages appliqués | Essayer |
|---|---|---|---|---|---|
| Je compte les syllabes | écoute un mot, touche le nombre de syllabes | progression propre (palier de mots) | bonnes réponses ≥ seuil | mots, seuil | oui |
| J’entends un son dans un mot | touche l’image où l’on entend le son | progression propre (sons GS) | une erreur permise, ou seuil réglé | images, seuil | oui |
| Je trouve le son | écoute un mot, touche le son entendu | progression propre | une erreur permise, ou seuil réglé | mots, seuil | oui |
| Les trois écritures | évaluation des écritures du groupe | lettres du groupe | 100 % | aucun de plus | oui |
| J’entends le début / la fin | 4 images, touche celle qui commence / finit pareil | progression propre (niveaux) | série réussie = niveau gagné | exercices à ce passage | oui |
| J’entends (CP) | images où l’on entend le son | progression des sons | une erreur permise | exercices à ce passage | oui |
| J’infère | histoires écoutées, question, 3 réponses | progression propre (120 histoires) | série faite | exercices à ce passage | oui |
| Je trace la lettre | tracé cursif | lettres du groupe | lettre tracée | lettres choisies | oui |
| J’écris, J’écoute, Je décompose | exercice CP du son | progression des sons | règles du CP (Critères de réussite) | exercices à ce passage | oui |
| Je lis | lecture d’une minute | progression des sons | lecture faite | exercices à ce passage | non (micro) |
| Je comprends | 4 mots / 4 images | progression des sons | une erreur permise | exercices à ce passage | non (images relues au serveur) |
| J’apprends des mots | imagier | progression du vocabulaire | 4 sur 6 par bloc | exercices à ce passage | non (imagiers sur le serveur) |
| Tuiles des sons | 20 bonnes tuiles | paire réglée | 20 tuiles | exercices à ce passage | non (pas prouvé sans écriture) |
| Je révise (ancien « Je révise mes lettres », série adaptée depuis le 25/12/2026 : voir docs/parcours-gs/je-revise.md) | rejoue un palier déjà validé | paliers validés par l’élève | série du palier | exercices à ce passage | non (aucun palier validé en aperçu) |

**Reste à raccorder** : longueur et seuil propres pour les 14 autres activités (leurs séries gardent les règles du jeu ou les « Critères de réussite » communs du CP) ; la fréquence (« une fois sur N ») n’existe que pour les révisions de lettres, elle n’est donc pas affichée pour la banque ; les cinq activités « non » du tableau ne sont pas essayables et le disent sur leur ligne.

**Lignes allégées** : interrupteur, roue, ↑ ↓, « ▶ Essayer » ; sous le titre, la charge réelle (« 4 mots à écouter », « 5 questions minimum », « 6 lettres à tracer »…) et la source (« Lettres du groupe », « Lettres du prénom de l’élève », « Progression : propre à l’activité », « Paliers de lettres déjà validés par l’élève ») ; plus de cellules « Exercice à ce passage » ni « Contenu ». Le compteur du groupe additionne les questions connues et cite à part ce qui n’est pas des questions (« 4 mots à écouter », « 1 série d’histoires »), sans rien convertir.

**« ▶ Essayer »** (`gsTry` de catalogue-enseignant.js → aperçu `type:"gsetape"` de `bootExercisePreview`, zoo-connecte.html) : vrai exercice dans la fenêtre d’aperçu existante (`?apercu=1`, aucun client élève). Activité de lettres : lettres du groupe et réglages de la ligne (`ZooGS.previewItem`) ; étape du prénom : prénom de démonstration annoncé ; progression propre : premier niveau de l’activité, annoncé « niveau de démonstration », jamais le profil d’un élève. Les syllabes réglées à 4 mots en jouent 4. À la fermeture, le même groupe est affiché. Rien n’est écrit (témoins de l’essai : stockage local, base du navigateur, réseau ; seule la lecture publique des voix `get_voice_overrides` part).

Essai : `node tools/test_etapes_essayer.js` (11 : règles, élève réel 4 mots / 3 justes, défaut 8 / 7 et ancien réglage inchangés, indépendance entre groupes, révision, images, lignes et compteurs, aperçu sans écriture de 14 activités, roue, prénom, téléphone 375 × 667). Limites : Chromium seulement, pas de vraie tablette ; une classe ou un élève au parcours personnalisé garde le sien (inchangé).

## Lot 3 (21/12/2026) : une liste par groupe, interrupteur, roue crantée, révisions sur la même ligne — **publié après essais (consigne de Gabriel : fusion directe si tout passe), aucune migration**

Consigne consolidée de Gabriel (elle remplace les précédentes). Le volet de droite de Catalogue › Apprendre à lire › À partir de la GS devient **une seule liste par groupe, dans l’ordre réel où l’élève fait les activités**. Le gros bloc « Régler cette étape » et l’encadré « prévues dans une prochaine version » n’existent plus.

**Chaque ligne** (`etapeBlock` de catalogue-enseignant.js) : numéro, nom, ses réglages, son minimum (« 20 questions minimum »), sa révision ; à droite **↑ ↓**, un **interrupteur** (désactiver sans perdre les réglages : `off: true` sur les éléments du plan, mêmes identités à la réactivation) et une **roue crantée**. Chaque geste enregistre tout de suite le plan de CE groupe (`setGsEtape`). En haut : « Minimum avant le groupe suivant : N questions · N exercices · N lettres à tracer » = activités actives et obligatoires du groupe, hors révisions et nouveaux essais. Aucune durée n’est estimée. En bas : « + Ajouter une activité » (banque : 6 activités des lettres + les 17 autres activités de français, ni maths ni échecs ; les activités non raccordées sont nommées avec la raison), puis « ↩ Revenir au parcours habituel pour ce groupe ».

**Roue crantée** (`ZooEtapesEditor.edit` d’etapes-editeur.js, réécrit) : seulement les réglages qui ont un sens. Activité de lettres : Fréquence de passage, Choix proposés (chaque nombre coché = un palier), Questions par série, Seuil de réussite (%), Séries réussies d’affilée ; encadré recalculé à chaque geste (« 20 questions minimum pour terminer cette activité » = questions × séries × paliers réellement joués). Activité de la banque : ce que fait l’élève, d’où vient le contenu, « Exercices à ce passage » ; le tracé n’a ni choix ni quantité et se compte en lettres à tracer (les lettres du groupe). « Je trouve le son » : « Proposer l’activité après l’étape N de J’entends un son dans un mot ».

**« Revoir plus tard »** (même fenêtre, même ligne) : une case ; résumé « À faire dans ce groupe, puis à revoir dans 2 séances » ; délai, rythme et « Seulement en révision » repliés. La révision est un élément `kind: "rev"` du même plan, rangé juste après les paliers de l’activité : pas de deuxième ligne, elle ne compte pas dans le minimum et ne bloque jamais.

**Révisions des 17 activités de la banque** (gs-lecture.js : `etRev`, `etBankRev`, `etBankPlay`, `etBankRecord`, fin commune `carteEnd`) : jouées par le vrai moteur de l’activité, notées sur l’élément de l’étape d’origine (`progress.gs.etapes.steps[étape].it[id]`), jamais dans un autre groupe, jamais comme réussite de lettres ; deux révisions au plus par séance, lettres comprises. Contenu : « Je trace la lettre » = les lettres du groupe d’origine (3 au plus par révision) ; « Les trois écritures » = l’évaluation de ce groupe ; « Je révise mes lettres » = un palier validé de ce groupe ; les 14 autres ont leur propre progression (sons, niveaux, imagiers) : la révision est un exercice de plus, là où l’élève en est. Rien à revoir (activité terminée ou indisponible) = révision non proposée.

**Un groupe encore au parcours habituel** montre sa vraie liste (`etapeLegacy` : syllabes et J’entends un son dans un mot au départ, lettres, puis Je trouve le son et Les trois écritures, comme `ZooGSCarte.DEFAULT`). Régler une ligne enregistre toute la liste telle quelle : **la liste d’un groupe réglé fait foi** (`etapeList` retire les activités habituelles de ce groupe-là, `not` lu par `applies` de gs-carte.js : plus de doublon), les autres groupes gardent le parcours habituel. À la première réception, un palier de lettres déjà validé et exactement identique reste acquis (`plan.old`, `etSync`).

**Ce qui ne change pas** : c’est le parcours de base. Un élève ou une classe au parcours personnalisé (Pilotage), ou avec sa propre liste d’insertions, garde le sien.

**Essais (tous verts avant publication)** : `node tools/test_etapes_catalogue.js` (21 : règles ; enseignant ordinateur et 375 × 667 ; élève : exemple des 20 questions joué, ordre joué = ordre de la liste, désactivation, puis **chacune des 17 activités ajoutée dans l’écran, lancée côté élève et revenue en révision** avec le contenu du groupe d’origine), `node tools/test_etapes_gs.js` (20), `node tools/test_etapes_moteur.js` (19).

**Limites**
- Chromium seulement ; ni vrai Safari ni vraie tablette.
- Régler un groupe en cours d’année : un élève au milieu de ce groupe peut refaire une fois les activités habituelles du groupe (syllabes, J’entends un son dans un mot…), car elles changent d’identité en entrant dans la liste réglée. Ses réussites de lettres identiques sont gardées.
- Au moins une activité de lettres doit rester active dans un groupe (c’est elle qui fait passer à la suite) ; 24 paliers au plus par groupe.
- La fin de chaque exercice de la banque est essayée par le point d’arrivée commun `carteEnd` (les fins réelles de chaque moteur sont couvertes par `test_gs_carte`, `test_gs_familles`, `test_gs_cahier`, `test_ductus`).
- ~~La fiche de l’élève (Pilotage › Son parcours) ne montre pas encore la liste réglée d’un groupe.~~ Levée le 22/12/2026 (PR à valider) : « Son parcours » affiche la liste du groupe telle qu’elle est jouée, voir [Catalogue › Une seule liste par étape](../catalogue/avancement.md).
- L’ancien écran « Contenu des exercices › Lettres de GS » est **gardé** : les réglages par défaut communs à tous les groupes (questions, seuil, séries de chaque écriture) ne se règlent encore que là.

## Lot 2 (21/12/2026) : tout régler depuis le Catalogue — remplacé pour le volet de droite par le lot 3 ci-dessus (groupes, lettres et identités : toujours valables)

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
- Banque : la fin de chaque exercice passe par le point d’arrivée commun `carteEnd` (essayé pour les 17 ; les fins réelles de chaque moteur sont couvertes par `test_gs_carte`, `test_gs_familles`, `test_gs_cahier`). Les activités du parcours GS habituel d’un élève (syllabes, J’entends un son dans un mot, Je trouve le son, Les trois écritures) s’ajoutent toujours à chaque étape : une même activité posée aussi dans l’étape est jouée deux fois. Une activité de la banque ne peut pas être une révision programmée. Un élève ou une classe au parcours personnalisé garde son parcours.
- ~~La fiche de l’élève (Pilotage › Son parcours) ne montre pas encore les activités de la banque posées dans une étape.~~ Levée le 22/12/2026 (même PR) : elles y figurent, marquées « Catalogue · liste de ce groupe ».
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
