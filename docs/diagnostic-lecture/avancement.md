# Diagnostic de lecture : passation (lot 2, 18/12/2026)

**État : brouillon à valider (PR #573). Rien de publié, aucune migration, profils fictifs seulement.** Fait après le lot 1 (progressions indépendantes, PR #572, fusionnée sur `main` le 18/12/2026).
Cadrage pédagogique : [cadrage.md](cadrage.md). Questions : [banque-pilote.md](banque-pilote.md) et `banque-pilote.json` (repris du brouillon #568 **sans aucune réécriture**).

## Ce que voit l’enseignant

Ma classe › fiche d’un élève de CP (ses propres élèves, pas un élève en GS) › bouton orange « 🩺 Diagnostic de lecture ».

1. **Un diagnostic par compétence.** Une seule tuile pour l’instant : « 🔤 Décodage » (3 à 5 minutes, avec un adulte). Les autres compétences s’ajouteront dans le même registre (`ZooDiag.COMPS`).
2. **Passation sur l’appareil de l’enseignant, l’élève à côté.** L’élève lit à voix haute une syllabe, un mot inventé ou un mot : l’adulte touche « ✅ Lu », « ❌ Pas lu » ou « 🤷 Ne sait pas ». Pour « mot → image » (quatre images, aucune voix ne lit le mot), c’est l’élève qui touche. « ⏸ Pause » garde les réponses ; « Arrêter » montre ce qui est connu.
3. **Résultat.** L’étape recommandée, la zone estimée, les doutes, les indices (lecture à voix haute, mot → image, parcours actuel, mini-dictée), les mots réussis et ratés, et une frise des sons : vert = acquis (testé), jaune = de justesse, rouge = non acquis (testé), **gris = non évalué** (ni acquis ni raté).
4. **Décision.** « ✅ Confirmer », « Choisir une autre étape » (liste des sons), « Ignorer ». **Rien n’est changé avant ce geste.** « ✏️ Mini-dictée (facultatif) » : cinq mots au plus, lettres à toucher ; elle est affichée dans les indices et ne change jamais la recommandation.
5. Dans la fiche : ligne « 🩺 Diagnostic du … » dans « ⚠️ À régler », et « 📍 Départ à l’étape … · Retirer » sous la frise des sons.

## Les règles (toutes dans `diagnostic-lecture.js`, sans IA ni réseau)

- **Progression réelle** : l’ordre des sons de l’enseignant, sons retirés exclus. Une question ne sert que si toutes les étapes qu’elle demande sont actives et si son étape est la plus tardive d’entre elles. Une étape n’est vérifiable qu’avec au moins deux questions (avec l’ordre par défaut : voyelles, é è, l, m, r, v, t, ou, on, oi, an, in, eu ; « b » et « ill » n’ont qu’une question).
- **Départ du sondage** : l’étape en cours de l’élève (modifiable), sinon le début.
- **Une étape** : deux questions (un mot à lire, puis l’image s’il y en a une). Deux justes = nettement réussi ; deux fausses = raté ; une sur deux → une troisième : 2 sur 3 = réussi de justesse, 1 sur 3 = raté. « Je ne sais pas » compte comme non lu.
- **Recherche** : réussi → on avance de quelques étapes ; raté → on recule ; dès qu’une réussite et un échec encadrent la zone, on coupe l’intervalle en deux. **16 questions au plus.**
- **Recommandation** : l’étape juste après la dernière nettement réussie ; réussite de justesse → cette étape-là (étape basse) ; tout raté → le début.
- **Élève déjà engagé** : jamais de recul sur un simple doute (son étape est gardée et le doute est signalé) ; un recul n’est proposé que si au moins deux étapes déjà passées sont nettement ratées.
- **Données insuffisantes** : aucune étape terminée, ou une seule sans zone encadrée → pas de recommandation, c’est écrit. Arrêt avant la fin, réponses irrégulières, étapes non évaluées dans la zone, « tout réussi, la suite n’est pas évaluée » : chaque doute a sa phrase.
- Mêmes réponses = même résultat. Un diagnostic refait commence par d’autres mots quand il y en a.

## Ce que fait « Confirmer » (réglages existants, jamais le compte de l’élève)

| Étape confirmée | Effet | Chez l’élève |
|---|---|---|
| devant lui (ou pas encore validée) | étape de départ `settings.start[élève] = {son, ts}` | « Ma mission » commence à ce son ; les sons d’avant ne sont plus proposés, **ni validés ni effacés** |
| son étape en cours | rien | rien ne change |
| derrière lui, déjà validée | un exercice « Je lis » sur ce son (`settings.assign`, trois au plus) | « 🎯 L’exercice de ton maître(sse) » en tête de sa mission ; ses réussites restent |

- L’étape de départ passe par la règle qui existait déjà pour les sons « sans rattrapage » (`phonemeSkipped` de zoo-connecte.html) : mission, verrous et avance de deux sons la suivent sans autre changement.
- « Retirer » le départ : la mission revient à la première activité non faite. Rien n’est perdu.
- Ma classe : les sons d’avant sont affichés en pointillés gris (« non évalué »), ne comptent pas comme validés (le nombre de sons validés ne bouge pas) et l’étape en cours devient celle du départ.
- L’aperçu « ▶️ Simuler » reçoit les mêmes réglages : même prochaine action que « Ma mission ».

## Données (aucune migration)

- `teacher_zoo_settings.settings.diag[élève].decod = { ts, round, start, ans: [{id, r}], done, dict, dec: {t, son, ts, how} }` : la fiche du dernier diagnostic (réponses : 1 juste, 0 faux, -1 ne sait pas). Rien sur le compte de l’élève.
- `settings.start[élève] = { son, ts }` : écrit seulement à la confirmation. Lu par le Zoo de l’élève (`ZooDiag.before`) et par Ma classe (`analyse()` : `r.placed`, `r.start`).
- Comme les autres réglages, ces deux clés sont transmises au Zoo des élèves de la classe par `student_get_teacher_settings` (identifiants de questions seulement, aucun texte libre).

## Fichiers

- `diagnostic-banque.js` : **fabriqué** par `python3 -I tools/diagnostic_banque.py --ecrire` depuis `banque-pilote.json` (ne pas le modifier à la main ; pour changer une question : le JSON, puis relancer).
- `diagnostic-lecture.js` (`ZooDiag`, ES5, lu aussi par le Zoo de l’élève) : `steps`, `next`, `result`, `dictation`, `choices`, `recClean`, `diagClean`, `startClean`, `before`.
- `diagnostic-ui.js` (`ZooDiagUI.open / summary / clearStart`) : l’écran de l’enseignant.
- `pedagogie.js` v107 : `diagKit`, bouton et lignes de la fiche, `analyse()` ; `enseignants.html` : chargement et enregistrement de `diag` et `start` ; `zoo-connecte.html` : `startSon`, `phonemeSkipped`.

## Essais

```
python3 tools/build_test_pages.py && node tools/test_diagnostic_lecture.js
```

16 cas : R1–R8 règles pures ; T1–T7 espace enseignant par les vrais boutons ; E1 Zoo de l’élève. Chaque décision est suivie jusque chez l’élève : les réglages que l’espace enseignant vient d’enregistrer sont donnés tels quels à la vraie page de l’élève (faux serveur), et l’on regarde « Ma mission ».

Exemples joués (Lucas, élève fictif) :
- 7 sons faits, en cours sur « r », sait lire jusqu’à « t » → « Avancer à l’étape c », zone c → ou, « plusieurs étapes non évaluées » ; avant confirmation sa mission reste « r » ; après : « Ma mission : le son c », toujours 7 sons validés, pièces inchangées ;
- même élève, « Ignorer » → rien ne change ; « Choisir une autre étape : v » → mission « v » ; « Retirer » → mission « r » ;
- 18 sons faits, en cours sur « ou », ne lit que jusqu’à « l » → « Recul proposé : reprendre à f » ; confirmé → un exercice « Je lis » sur « f » en tête de sa mission, ses 18 sons restent validés ;
- une seule réponse puis « Arrêter » → « Pas de recommandation · Données insuffisantes » ;
- élève qui n’a rien commencé, sait lire jusqu’à « m » → « Démarrer à l’étape r » ; téléphone 375 × 667 sans débordement ; élève de GS : pas de bouton.

## Choix faits sans demander (à confirmer par Gabriel)

- La passation se fait **avec un adulte, sur l’appareil de l’enseignant** : 48 des 71 questions de la banque sont des lectures à voix haute notées par un adulte, et la banque n’a qu’une question « mot → image » par étape (aucune avant « r »). Un diagnostic fait seul par l’élève sur sa tablette demanderait d’abord plus de questions à images.
- Les nombres (deux questions par étape, troisième en cas d’égalité, 16 questions au plus, recul à partir de deux étapes ratées) sont ceux du cadrage, sans validation scientifique.
- Confirmer une étape déjà validée derrière l’élève donne un exercice de lecture plutôt que d’effacer quoi que ce soit.

## Limites connues

- Banque pilote : 13 étapes vérifiables sur 46 ; entre deux étapes vérifiables, les sons sont « non évalués » (c’est écrit dans le résultat). Images à émoji parfois ambiguës (notées dans la banque) ; questions non essayées avec de vrais élèves.
- Un élève placé plus loin garde son nombre réel de sons validés : Ma classe peut encore le compter « en retard » sur l’attendu de l’année.
- Mini-dictée : la voix de l’appareil dit le mot (l’adulte peut le redire) ; pas d’enregistrement du Zoo.
- **Non vérifié sur un vrai appareil.** L’écran du diagnostic est dans l’espace enseignant (qui ne fonctionne pas sur un iPad iOS 12, comme le reste de cet espace) ; côté élève, seul un petit module ES5 est ajouté, contrôlé en syntaxe, **pas essayé sur un vrai iPad iOS 12**.
- Pas d’écran de classe (qui a été diagnostiqué, quand) : seulement la fiche de l’élève.
