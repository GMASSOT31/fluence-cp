# Parcours GS à la carte : les neuf familles raccordées au « + » (18/12/2026)

Suite du [lot 3](catalogue-quantite-placement.md) (PR #575, en ligne). **Brouillon à valider : rien n’est publié, aucune migration.**

Où : Ma classe › fiche d’un élève de GS › carte « 📖 Français » › « 🧭 Son parcours » › « ✏️ Modifier » › un « + » sur une flèche.

## Ce qui change

Le « + » propose maintenant **14 activités** : les cinq déjà en ligne (J’entends le début, J’entends la fin, J’entends, J’infère, Je trace la lettre) et neuf nouvelles, une par famille exclue au lot 3. Le bloc replié « Ce qui est raccordé et ce qui reste, famille par famille » remplace l’ancienne liste des exclusions.

Chaque activité nouvelle suit le même contrat que les cinq premières : position dans la boucle (flèche choisie, une fois ou à chaque étape), nombre d’exercices par tour (1 à 5), progression propre (elle reprend où l’élève en est dans **cette** activité), placement manuel (sauf les maths), aperçu « Ce que cet élève verra ensuite », « Simuler », sauvegarde et reprise après recharge. Le parcours **n’attend jamais** une activité insérée : terminée ou indisponible, elle est sautée.

## Inventaire : entrées raccordées et entrées restantes

| Famille | Entrée raccordée (ce que lance le « + ») | Unité de progression | Réussite (règle du vrai moteur) | Entrées qui restent, et pourquoi |
|---|---|---|---|---|
| 📖 Je lis | La lecture d’une minute **en un passage** (celle de la mission du CP), lanceur `openStep(…, "mission")` | une lecture = un son × un niveau (syllabes, mots, texte), dans l’ordre des sons | lecture terminée = faite (`readOnce`) ; une « fluence à mesurer » est créée pour l’enseignant, comme au CP ; aucun score inventé | **Lecture enregistrée pour la médaille** et **évaluation en direct** : elles demandent le mot de passe de l’enseignant. **Entraînement libre** (étoile) : reste dans « Ma progression ». |
| ✏️ J’écris | La dictée du son (`dicteeStart`) | un son | règle de « J’écris » (séries demandées, erreurs permises) | rien |
| ➕ Maths | Aller-retour vers le Zoo de Calcul : **la prochaine série de la mission de maths** de l’élève, puis retour à l’accueil GS | pas d’unité propre : la progression est celle du Zoo de Calcul | une série terminée (réussie ou non) = un exercice du tour ; la réussite est tenue par le serveur du calcul | **Choisir une activité de maths précise** (nombres GS, tables, Je résous, Je compare, Je place, échecs) : l’ordre se règle dans la carte Maths. **Placement manuel dans les maths** : demanderait un changement de la base. **Élève sans accès au Zoo de Calcul** : activité sautée. |
| 👂 J’écoute | La série d’écoute du son (`listenStart`) | un son | une série réussie = une étoile ; son validé au nombre de séries demandé | rien |
| 🧩 Je comprends | Les tableaux mots / images du son | un son qui a l’exercice (`comprHas`) | règle de « Je comprends » | rien |
| ✂️ Je décompose | Les deux mots du son | un son qui a des mots (`decompFor`) | mots décomposés | rien |
| 🗂️ J’apprends des mots | Un bloc de six mots d’un imagier (découverte puis test) | un imagier de la « Progression du vocabulaire » | bloc réussi à 4 sur 6 ; imagier terminé quand tous ses blocs le sont | **File d’imagiers de la classe** : l’accueil GS ne la propose pas. **Révisions espacées** : restent des suggestions de « À faire aujourd’hui ». |
| 🎹 Tuiles des sons | Une partie de Tuiles sur une paire d’écritures (`tilesRemed` : ni partie dépensée, ni record) | une des 10 paires de `ZooExo.TILE_PAIRS` | 20 bonnes tuiles | **Tuiles du d / du é de la salle de jeux** : ce sont des jeux (partie, record). |
| 🔤 Activités des lettres GS | « Je révise mes lettres » : une série libre sur **un palier déjà validé** | un palier validé (compétence : étape) | seuil habituel des lettres ; rien n’est validé ni retiré dans le parcours | **Les six activités des lettres** : ce sont déjà les étapes de la boucle. **Le défi des lettres et la comptine** : étapes uniques du début. |

Total : 9 familles raccordées par 9 activités ; **11 entrées restent**, toutes listées dans l’écran avec leur raison (`ZooGSCarte.FAMILIES`).

## Règles communes

- **Un exercice du tour = une série terminée** du vrai moteur, réussie ou non (comme « J’entends »). Une série ratée est comptée dans le tour mais ne valide rien : la même unité revient. Une série quittée avant la fin ne compte pas.
- **Fin de série** : un seul bouton « Continuer ➜ », qui ramène à l’accueil GS (« Ma mission »). Aucune activité du CP n’est proposée derrière.
- **Récompenses** : celles du moteur réel, ni plus ni moins (pièces, roue de la première réussite là où le moteur en donne). Les Tuiles et la révision des lettres n’en donnent pas. Le tour lui-même ne donne rien.
- **Indisponible = sautée, avec la raison** : dans le « + », le bouton est désactivé et dit pourquoi (« aucun imagier dans la progression du vocabulaire », « pas d’accès au Zoo de Calcul », « aucun palier de lettres validé »…). Jamais de bouton qui ne fait rien.
- **« À poursuivre » après le GS** : les activités qui ont une fin propre (Je lis, J’écris, J’écoute, Je comprends, Je décompose, J’apprends des mots, Tuiles) ; pas les maths ni la révision des lettres.
- **Maths** : l’élève touche « ➕ Maths », arrive dans le Zoo de Calcul avec un bandeau « ↩ Retour à mes lettres », fait une série de sa mission (éclosion, roue et bilan comme d’habitude), puis revient **automatiquement** à l’accueil GS. Retour sans avoir joué = rien n’est compté. Rien à jouer (parcours fini, hors classe, Mode Maison) = retour immédiat, activité sautée jusqu’au lendemain.
- **Classe, autres élèves, hors classe, Mode Maison** : rien ne change. Les réglages sont ceux de l’élève seulement.

## Stockage (rétrocompatible, sans migration)

- Réglages enseignant : inchangés (`settings.paths.gs.inserts.students[élève] = [{id, act, at, after, rep, n}]`, `settings.paths.gs.place`). `act` accepte neuf valeurs de plus : `read`, `write`, `maths`, `listen`, `compr`, `decomp`, `vocab`, `tuiles`, `lettres`.
- Progression de chaque famille : **celle du moteur existant** (`progress.listen`, `progress.dictee`, `progress.readOnce`, `progress.compr`, `progress.decomp`, `progress.remed.vocabCompleted`, serveur du calcul). Un élève qui passera en CP garde donc tout.
- Tours de la boucle : `progress.gs.carte.loop / pass` (comme « J’entends »).
- **Nouveau** dans `progress.gs.carte` : `did = {tuiles:{paire:date}, lettres:{palier:date}}` (ces deux activités n’avaient aucune mémoire de réussite) et `mnone = "AAAA-MM-JJ"` (jour où les maths n’avaient rien à proposer). Un ancien Zoo ignore ces clés.
- Aller-retour des maths : `sessionStorage.zoo_gs_maths = {sid, key, ts, done, none}` (2 heures au plus, effacé au retour).

## Code

- `gs-carte.js` v3 (ES5) : `GEN`, `HOW`, `FAMILIES`, branche générique de `paliers` (unités données par l’appelant : `E.units[act] = [{k, name, done}]`, `E.why[act]`), `lettresUnits`, `OFF = []`.
- `zoo-connecte.html` : `GSRUN`, `gsUnits`, `gsPlay`, `gsCount`, `gsRow`, `gsMathsBack`, `calcOK` ; fins de série de l’écoute, de la dictée, de « Je comprends », de « Je décompose », des imagiers, des Tuiles et de la lecture en un passage.
- `gs-lecture.js` v18 : `carteE`, `carteRevise`, `carteDid`, `carteNone`. `exo-data.js` v23 : `TILE_PAIRS`.
- `pedagogie.js` v112 : `gsxUnits` (mêmes règles, lues dans la progression brute), inventaire par famille.
- `labo-calcul.html`, `calcul/gs-calcul.js` v8, `labo-switch.js` : bandeau et retour (`GSB`, `gsbHome`, `gsbBar`, `window.ZooGsBack`), `window.ZooCalcAccess`.

## Essais

- `node tools/test_gs_familles.js` (20 contrôles ; `CAPTURES=dossier` pour les images) : règles pures, vrais écrans enseignant (catalogue, aperçu, quantité, placement, Simuler, téléphone 375 × 667), vrais écrans élève pour chaque famille (lancement, série ratée puis réussie, bouton de fin, retour à l’accueil GS, recharge, aller-retour des maths en trois temps), tablette et ancien iPad **simulés**.
- Non-régression : `node tools/test_gs_catalogue_placement.js`, `node tools/test_gs_carte.js` et toute la série `tools/test_*.js`.
- Captures : [captures-familles](captures-familles/).

## Limites et points à décider

1. **Rien n’a été essayé sur une vraie tablette ni un vrai iPad** : tout est simulé dans un navigateur de test.
2. **Maths** : le parcours joue « la prochaine série de la mission de maths ». Choisir l’activité de maths ou la placer d’ici demanderait de toucher à la base (décision et migration à part).
3. **Je lis** : c’est la lecture en un passage. Chaque lecture crée une « fluence à mesurer » dans « À faire aujourd’hui », comme pour un élève de CP : à réserver aux élèves de GS déjà lecteurs. La médaille (lecture enregistrée) reste hors du parcours.
4. **Je révise mes lettres** : choix pédagogique = réviser seulement des paliers déjà validés, sans effet sur le parcours. À confirmer. **Remplacé le 25/12/2026 par « Je révise » (série adaptée de lettres et de sons travaillés) : voir [je-revise.md](je-revise.md).**
5. **J’apprends des mots** : si un exercice donné par l’enseignant passe entre deux blocs d’un même imagier, les blocs déjà réussis de cet imagier peuvent être redemandés (mémoire des blocs partagée avec les exercices donnés).
6. **Tuiles** : les 10 paires sont proposées dans l’ordre du registre, sans tenir compte des sons retirés de la progression.
7. **Accès au Zoo de Calcul** : connu du Zoo de Lecture seulement après la première réponse du serveur ; d’ici là l’activité « Maths » est sautée (quelques secondes à la première connexion sur un appareil).
8. Le faux serveur du calcul utilise un élève fictif fixe : l’aller, la série et le retour sont essayés bout à bout côté calcul, puis le retour côté lecture avec le même repère, en deux pages de test.
