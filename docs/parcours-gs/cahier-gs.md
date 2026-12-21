# Activités GS du cahier « Zoo des savoirs » (19/12/2026)

Lot demandé par Gabriel : quatre activités de grande section, dans le catalogue du « + » et dans le vrai parcours GS.
**Sans migration. Rien de publié par cette branche.** Les maths sont le lot suivant (pas ici).

## Ce qui existe

| Activité | Clé | Où | Règle |
|---|---|---|---|
| 🖼️ J’entends un son dans un mot | `phonogs` | départ de chaque étape GS | le moteur, les images et la progression de « J’entends », **étapes 1 à 23** ; même réussite (`progress.phono`) |
| 👏 Je compte les syllabes | `syll` | départ de chaque étape GS | un mot seul à écouter (réécoutable), réponse 1 à 4 ; 8 mots, 1 erreur permise ; 3 niveaux (1–2, 1–3, 1–4 syllabes) |
| 🔎 Je trouve le son | `trouve` | fin de chaque étape GS, **après l’étape 10** de « J’entends un son dans un mot » | le son puis le mot (réécoutables), une case par syllabe ; 6 mots, 1 erreur permise ; un son par unité (16 sons) |
| 📋 Les trois écritures (Évaluation) | `trois` | fin de chaque étape GS | pour chaque lettre du groupe : toucher toutes ses écritures parmi 9 cases mêlées ; **100 % exigé** |

Fichiers : `gs-cahier.js` (`ZooGSCahier` : banque de mots, règles), `gs-cahier-ui.js` (`ZooGSCahierUI` : écrans élève), `gs-data.js`
(`evalBuild`, `evalCheck`), `gs-carte.js` (`CAH`, `DEFAULT`, `gateWhy`, `troisUnits`), `gs-lecture.js`, `zoo-connecte.html` (`gsPlay`, `gsUnits`),
`pedagogie.js` (`gsxMots`, bandeau du parcours par défaut), `audio/gs-mots.mp3` + `.json` (fabriqués par `tools/build_gs_mots_audio.py`).

## Parcours GS par défaut

Un élève de GS **sans liste enregistrée** reçoit `ZooGSCarte.DEFAULT` (les quatre activités, un exercice par tour ; deux pour l’évaluation).
Une liste enregistrée, **même vide**, gagne : les parcours déjà personnalisés et les placements manuels ne changent pas.
Dans la fiche : bandeau « Parcours GS par défaut » ; toute modification en fait un parcours personnalisé (les quatre activités y restent,
on peut les retirer) ; « ↩ Revenir au parcours GS par défaut » efface la liste de cet élève seulement.
Comme toute activité insérée, elles ne bloquent jamais les lettres. « J’entends un son dans un mot » conserve les pièces de la première validation d’un son. Une série réussie de « Je compte les syllabes », « Je trouve le son » ou « Les trois écritures » déclenche un seul tour de la roue commune, sauf si les récompenses sont coupées ou si le mode n’offre pas de gain.

## Choix d’interprétation (à confirmer par Gabriel)

1. **« Étape » de J’entends** = Nᵉ son de la progression de l’enseignant qui propose « J’entends ». Ordre par défaut : étape 10 = « v »,
   étape 23 = « an », étape 24 = « ai » (jamais proposée par « J’entends un son dans un mot », ni lançable, ni « à poursuivre »). L’activité « J’entends »
   d’origine garde tous ses sons ; les deux partagent la même réussite.
2. **Seuil de « Je trouve le son »** = réglage de l’insertion (`from`, 10 par défaut ; menu « tout de suite / 5 / 10 / 15 / 23 » dans la boucle),
   pas un réglage global.
3. **Fin de palier** = un groupe de lettres (une étape GS) dont toutes les écritures du parcours sont validées. L’évaluation ne bloque pas
   l’étape suivante : non réussie, elle revient (autre tirage) ; « validé » = `progress.gs.carte.did.trois[groupe]`, visible dans la fiche.
4. « Je trouve le son » propose 16 sons (a, i, o, u, l, ch, s, m, r, n, p, t, c, b, d, ou) ; « f » et « v » n’ont pas assez de mots dans la
   banque. Un son sans 4 mots validés n’est pas proposé.

## Banque de mots et contrôle audio

99 mots (20 / 39 / 27 / 13 pour 1 à 4 syllabes), chacun avec son découpage écrit et ses sons par syllabe. Écartés d’office : e final ou
intérieur instable (biche, hippopotame, samedi, tomate, melon, cheval…), diérèses (lion, avion, piano, panier), frontières différentes à
l’oral et à l’écrit (taxi), hiatus (koala) ; liste et raisons dans `REFUS`. Pour « Je trouve le son » : 2 syllabes au moins, le son dans
**une seule** syllabe, pas de consonne double à cheval, pas de son voisin (an pour a…) ailleurs dans le mot.

**Un mot n’est joué que si** (a) son enregistrement existe dans `audio/gs-mots.json` **et** (b) un adulte l’a écouté et validé :
`OK_STATIC` de `gs-cahier.js` (vide) ou `settings.gsMots = { ok: { mot: empreinte }, no: { mot: 1 } }` de l’enseignant.
La validation est liée à l’empreinte du son du mot : un mot refait redevient « à écouter ». Un mot n’est jamais dit par la voix de l’appareil.

### État au 19/12/2026 : les 99 mots sont validés à l’écoute

- Les 99 enregistrements sont une voix de synthèse (fr-FR-DeniseNeural, débit normal, mot seul), fichier `audio/gs-mots.mp3` du commit
  `855115c976f03542c02144e1f609861f46e6a1b7`, **non refait depuis**.
- **Validation humaine** : Gabriel a écouté le fichier de vérification des 99 mots (les mêmes clips, dans l’ordre du manifeste, avec des
  silences ajoutés, 2 min 32) et a répondu le 19/12/2026 à 05 h 57 (Paris) : « Ça semble correct go, continue ». Aucun mot signalé.
- Cette validation est inscrite dans `OK_STATIC` de `gs-cahier.js` avec l’empreinte exacte de chacun des 99 clips : « Je compte les
  syllabes » et « Je trouve le son » sont **jouables pour tous sans aucune manipulation**.
- C’est une écoute d’ensemble (rien n’a été signalé), pas un pointage mot par mot du nombre de syllabes ; le découpage de chaque mot vient
  des règles de la banque.

### Garde-fous gardés

- Un clip refait change d’empreinte : le mot redevient « à écouter » tout seul (fermé jusqu’à une nouvelle écoute).
- Un enseignant peut écarter un mot pour ses classes : fiche GS › Son parcours › « 🎧 Mots à écouter » › « ❌ Écarter » (`settings.gsMots.no`),
  puis le remettre. Il peut aussi valider lui-même un clip refait (▶ en entier, puis « ✅ Valider »).
- Ne jamais ajouter dans `OK_STATIC` une empreinte que personne n’a écoutée. Pour refaire un mot mal dit : `DIRE` de
  `tools/build_gs_mots_audio.py`, relancer, faire réécouter ce mot, puis mettre son empreinte à jour.

## Évaluation « Les trois écritures »

Écritures = celles du parcours parmi capitale, script, cursive (au moins deux, sinon pas d’évaluation). Par lettre : 3 cases par écriture,
la cible une fois dans chacune, pièges tirés des confusions visuelles (`VISUEL`, `CONFUS`), mêmes boutons et polices que les activités
(`ZooGS.letBtn`, Andika, Marelle). Sélection marquée par ✓ et `aria-pressed` ; correction par ✓ / ✗ / ! et une phrase (jamais la couleur seule).
Oubli ou case en trop = lettre fausse ; une seule lettre fausse = évaluation non réussie. Le tirage précédent (`progress.gs.carte.ev[groupe].sig`)
n’est jamais rejoué tel quel.

## Données

`settings.paths.gs.inserts.students[id]` (inchangé ; `from` en plus pour `trouve`) · `settings.gsMots` · `progress.phono` (J’entends) ·
`progress.gs.carte.did.{syll,trouve,trois}`, `progress.gs.carte.ev`. Tout est du JSON déjà transmis : **aucune migration**.

## Essais

`node tools/test_gs_cahier.js` (17 contrôles, port 8853 ; `CAPTURES=dossier`) : règles, puis vrais écrans enseignant (fiche GS, « + »,
mots à écouter, seuil, retour au défaut, parcours déjà personnalisé, 375 px) et élève (parcours par défaut, arrêt à 23, syllabes, son,
évaluation ratée / autre tirage / réussie, parcours personnalisé, CP, ancien iPad simulé). Les deux derniers contrôles jouent l’**état livré** (aucun réglage, vrai son du dépôt : le clip de
chaque mot est réellement lancé) ; les autres rejouent l’état « personne n’a écouté » (`window.__gsSansEcoute = true`, essai seulement).
Les anciens essais GS tournent sans le parcours par défaut (`window.__gsDefaut = true` ou `?gsdefaut=1` pour l’avoir).

## Limites

- Aucun essai sur un vrai iPad ni une vraie tablette (téléphone et ancien iPad simulés dans Chromium) ; le son n’y a pas été entendu.
- Une nouvelle validation commune (clip refait) passe par `OK_STATIC`, donc par une PR ; sinon chaque enseignant valide pour ses classes.
- Les quatre activités ne sont pas dans le catalogue « Hors classe » ; pas de ligne dédiée dans la fiche PDF.
- « Simuler » de l’enseignant montre l’ordre des activités, pas les nouveaux écrans élève.
