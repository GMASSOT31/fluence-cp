# Parcours GS « à la carte » (passation)

État au 15/12/2026 : **PR en brouillon, à valider par Gabriel. Rien n’est publié. Aucune migration.** Essayé seulement avec des profils fictifs sur les faux serveurs.

## Ce que c’est

- **Fiche d’un élève de GS (Ma classe) › carte Français › « 🧭 Son parcours »**. Rien n’est ajouté à Pilotage en direct.
  - Frise de toutes les étapes (une étape = un groupe de lettres), l’étape actuelle en rouge.
  - Toucher une étape montre sa **boucle** : Départ, activités des lettres, flèches, retour au départ, et la **sortie** vers l’étape suivante avec sa vraie condition (toutes les activités des lettres validées : N séries réussies d’affilée à X %).
  - Un **+** sur chaque flèche insère une activité à cet endroit précis : 🚀 J’entends le début, 🏁 J’entends la fin, 🧠 J’infère, ✍️ Je trace la lettre.
  - Avant d’enregistrer : **« Ce que cet élève verra ensuite »**, calculé avec ses résultats et les règles du Zoo, avec les deux branches (série réussie / pas réussie).
  - Portée : « Cette étape seulement » (par défaut), « À chaque étape, au même endroit » (pour Ductus : « Sur toutes les étapes avec une lettre »), ou « Une étape sur deux » (rythme léger).
  - Ductus, deux cheminements : **les lettres de l’étape** (3 lettres au plus par série ; étape déjà tracée = sautée, aucun détour) ou **le parcours complet des lettres** (une lettre par passage, il continue après GS).
- **Place dans la boucle et progression propre sont séparées.** À chaque passage, l’élève joue un palier de l’activité, là où il en est :
  - J’entends le début : 4 paliers ; J’entends la fin : 3 paliers (niveaux de `ZooExo.XACTS`, ceux que l’enseignant a éteints ne comptent pas) ;
  - J’infère : 48 séries de 3 (144 textes de `ZooInfer`) ; Ductus : 28 lettres (`ZooDuctus`).
  - Aucun palier n’a été inventé ni copié : ce sont les moteurs et contenus existants. Sous la boucle, une petite frise par activité avec son compteur.
- **Jamais de blocage** : une série ratée compte comme un passage (le même palier revient au passage suivant) ; une activité terminée ou indisponible est sautée ; un endroit déjà dépassé par l’élève n’est pas rattrapé (+ grisé).
- **GS terminé** : bloc « 🎯 À poursuivre » dans la fiche et sur l’accueil de l’élève. Les activités autonomes non terminées sont proposées à tour de rôle, au palier suivant ; « Ensuite : … » annonce la suivante ; les lettres restent en entraînement libre. Le parcours GS n’est ni rouvert ni retardé.
- Rien ne change pour les autres élèves, les exercices donnés (« Insérer un exercice »), le mode hors classe, ni les récompenses du parcours officiel. Les activités insérées gardent leurs récompenses habituelles (2 pièces et un tour de roue la première fois, si les récompenses sont actives).

## Stockage (sans migration)

- Réglage enseignant : `settings.paths.gs.inserts = { students: { idÉlève: [ { id, act, at, after, rep, mode } ] } }` (8 par élève au plus) : `at` = étape où c’est posé, `after` = activité des lettres qui précède (« » = départ), `rep` = 0 / 1 / 2, `mode` = `etape` | `complet` (Ductus). Nettoyé par `ZooGSCarte.clean` (`pathsClean`, `pathsOut` d’enseignants.html). La clé n’existe que si un élève a une insertion.
- Élève : passage fait = clé `gs:étape:id` dans `progress.xact[act].loop`, `progress.infer.loop`, `progress.ductus.loop` (cartes déjà gardées par ces moteurs) ; suite après GS = `gs:+:palier` ; `progress.gs.suite` = dernière activité jouée dans « À poursuivre ».

## Code

`gs-carte.js` (`window.ZooGSCarte`, ES5, règles pures : `route`, `loopOf`, `insState`, `paliers`, `suite`, `ahead`) · `gs-lecture.js` v13 (`carteNow`, `cartePlay`, accueil et `start`) · zoo-connecte.html (`gsInserts`, `gsKey`, `ZooGSCtx().carte` : lance `xaStart` / `inferStart` / `ductusStart` existants ; fin de série : « Continuer » ramène à la mission GS) · pedagogie.js v98 (`gsCarteView`, `gsxSave`) · enseignants.html (styles `.gsx*`).

## Essais

- `python3 tools/build_test_pages.py && node tools/test_gs_carte.js` (21 contrôles : règles, enseignant ordinateur / téléphone 375 / tablette 768 au doigt, clavier, sauvegarde et rechargement, autres élèves inchangés, élève : insertion exacte, série ratée, activité finie sautée, deux cheminements Ductus, GS terminé). `CAPTURES=dossier` enregistre les captures (`docs/parcours-gs/captures-a-la-carte/`).
- Le cas « phonologie fictive 12 sur 40 → palier 13 » est joué dans les règles pures avec une définition fictive de 40 paliers (les vraies activités de phonologie en ont 4 et 3) ; dans le navigateur, c’est J’infère (12 séries faites → série 13) puis J’entends le début (palier 3 sur 4).
- Faux serveurs : `window.__gsPathFixture.inserts`, `window.__progressFixture` (élève), `window.__carteFixture` (enseignant).

## Limites connues, non vérifié

- **Aucun matériel réel** : téléphone, tablette et doigt sont simulés dans Chromium ; pas d’iPad (iOS 12 compris), pas de lecteur d’écran, voix coupée dans les essais.
- Insertion par élève seulement (pas pour toute une classe d’un coup).
- Un élève de GS ne voit toujours pas les exercices donnés ponctuels sur son accueil (comportement d’avant, inchangé).
- Avec le défi des lettres ou la comptine encore à faire, ils passent avant (l’aperçu le dit). Une roue gagnée passe toujours avant.
- Une insertion placée à la toute fin de la dernière étape est jouée une fois, même si GS est déjà terminé (elle n’est pas « dépassée »).
- Une page enseignant restée ouverte avec l’ancienne version peut effacer `inserts` en enregistrant les parcours (même limite que pour tout nouveau réglage) : fermer et rouvrir l’onglet après publication.
- `tools/test_gs_recette.js` : T03 et « Script » échouent déjà sur `main` (test ancien), sans rapport avec ce chantier.
