# Pilotage des sessions des élèves (19/12/2026)

Lot autorisé par Gabriel le 19/12/2026. Aucune migration, rien appliqué à la base.

## Ce que voit l’enseignant

- **Ma classe › Pilotage en direct**, sous le prénom de chaque élève (`sessLine` de pedagogie.js v114) :
  - « 🟢 En cours depuis 9 h 05 » : session ouverte et touchée depuis moins de 5 minutes, ou présence « sur le Zoo » ;
  - « 🕒 18/12 · 9 h 05 · 25 min » (ou « aujourd’hui ») : dernière session **terminée**, avec son début et sa durée ;
  - « Session non mesurée » : élève déjà venu, mais aucun relevé (sessions d’avant le 19/12/2026) ;
  - « Jamais connecté » : rien n’a jamais été enregistré.
  Rien n’est déduit ni inventé : seuls les relevés `progress.sess` / `progress.sessPrev` sont lus.
- **Ma classe › ⏱️ Durée de session** (à côté de « ⋯ », seulement pour ses propres classes) : minutes par élève, de 5 à 240,
  vide = illimitée (par défaut), « Appliquer à tous ». Réglage `settings.sessionMax = {idÉlève: minutes}` du compte enseignant
  (`sessMaxClean` d’enseignants.html), transmis tel quel au Zoo par `student_get_teacher_settings`. Pas de limite par jour.

## Règles côté élève (`session-eleve.js`, `window.ZooSession`, Lecture et Calcul)

- **Session** = une connexion (un jeton). Recharger la page ou passer de Français à Maths la continue : la mémoire
  `localStorage.zoo_session = {k, s, l, e}` est commune aux deux Zoo ; `k` est une empreinte du jeton, jamais le jeton.
  Un autre élève sur la même tablette = autre jeton = autre session.
- **Interaction réelle** : toucher, clic, touche du clavier ; une lecture chronométrée en cours (`S.phase === "running"`) compte aussi.
  **Un son ou une voix joués par le Zoo ne comptent pas** : une tablette oubliée qui parle se ferme quand même.
- **Inactivité** : 5 minutes sans interaction → fermeture, mesurée à l’horloge (au retour d’arrière-plan ou de veille, la fermeture
  est immédiate si 5 minutes sont passées). Indépendante de la durée maximale.
- **Durée maximale** : réglée par élève ; la session se ferme une fois atteinte. La nouvelle valeur s’applique à la prochaine
  ouverture du Zoo (connexion, rechargement ou changement de matière).
- **Prévenir** : 1 minute avant chaque fermeture, un bandeau en haut (« ⏳ Tu es encore là ? Touche l’écran pour continuer. » ou
  « ⏳ Bientôt fini : encore une minute de Zoo. »), `role=status`, bouton 🔊 pour l’entendre ; il ne bloque rien.
- **Fermeture** : l’hôte enregistre d’abord ce qui attend (Lecture : dernière sauvegarde ; Calcul : séries en cours d’envoi et
  mémoire des tables), 6 s au plus, puis retire le jeton et ouvre la connexion avec un message (`eleve.html?m=pause|fin`,
  `?vers=calcul` gardé). Une série commencée et pas finie n’est pas gardée (comme « Arrêter »). Les réussites déjà confirmées
  partent avant de quitter, une seule fois (contrôle de version existant).
- **« Me déconnecter »** termine aussi la session (`ZooSession.finish`) et envoie le relevé (3 s au plus).
- **Mode Maison et hors classe** : mêmes règles (5 minutes, durée de l’élève). Mais leurs sauvegardes vont dans la copie
  d’entraînement (serveur) : **ces sessions n’apparaissent pas dans Pilotage en direct**.
- Calcul : pas de sauvegarde en plus à l’ouverture ; le relevé part avec la mémoire des tables, sinon toutes les 3 minutes
  d’activité sans autre envoi (jamais pendant une série), à la fermeture et à la déconnexion. Le Zoo dans un cadre (jeux,
  boutique du Calcul) ne fait que signaler les touchers.

## Limites connues

- Le jeton serveur n’est pas révoqué à la fermeture automatique (comme « Me déconnecter » aujourd’hui) : il est retiré de la tablette.
- Une session fermée sans dernière sauvegarde (onglet fermé, batterie vide) apparaît terminée 5 minutes après son dernier
  signe, avec la fin = dernière interaction enregistrée (Lecture : environ 1 minute d’écart ; Calcul : jusqu’à 3 minutes).
- Deux onglets du même élève sur deux appareils = deux mémoires locales : chacun mesure sa propre session.
- Non vérifié sur une vraie tablette (iPad ancien compris).

## Essais

- `python3 tools/build_test_pages.py && node tools/test_sessions.js` : horloge accélérée (`ZooSession.now`), élèves fictifs,
  aucun réseau ; options des faux serveurs : `?tk=` (jeton fictif), `?sessmax=10`, `enseignants-test.html?…&sessions=1`.

## « Jouer » et « Boutique » ouverts dans le Zoo de Calcul (28/12/2026, audit A02, PR en brouillon, rien de publié, sans migration)

- **Défaut** : après 3 minutes d’activité, la page du Calcul enregistrait le relevé de session alors que le cadre des jeux gardait l’ancienne
  version de la progression : la sauvegarde suivante du cadre était refusée et l’élève voyait « Progression modifiée ailleurs ».
- **Règle : un seul enregistreur à la fois.** `frameOn()` de labo-calcul.html : cadre ouvert (ou en train de s’ouvrir) = la page n’enregistre
  ni relevé ni cadeau (le cadre joint déjà le relevé à ses propres sauvegardes et reprend les cadeaux).
- **Ouverture (complété le 28/12/2026, réseau lent)** : le cadre ne s’ouvre **jamais** tant qu’un envoi de la page est en route (relevé de session,
  cadeaux, tables, positionnement) ou incertain. Avant, il s’ouvrait quand même après 8 s et une réponse tardive créait un faux conflit.
  Après 4 s : carte « Ta série s’enregistre encore… » avec « Réessayer » ; « Mon étape suivante » reste accessible ; le cadre s’ouvre tout seul à la fin
  (`zooFrameSoon`, `waitCard`, mêmes classes `.fj-wait` que la carte des faits numériques de #635 : une seule carte après réunion).
- **Envoi incertain** : sans réponse après 20 s, ou réseau coupé, il peut encore arriver au serveur. `rpc` retient la version qu’il portait (`doute`) ;
  `leveDoute` relance les envois habituels, qui relisent d’abord le serveur ; dès que la version a avancé, l’envoi en retard serait refusé : plus de
  risque, ni de double. Un refus net du serveur n’est pas un doute.
- **Sortie vers la mission** : immédiate. Si un gain est encore en route (sauvegarde, score, cadeau, achat), le cadre passe derrière l’écran, muet, et
  finit d’envoyer (`frameLeave`, `window.ZooCadre` ; 60 s au plus) ; les lectures et écritures de la page attendent leur tour dans `rpc`, sinon elles feraient refuser ce gain.
- **Déconnexion, fin de session, « 📖 Français »** : on attend le dernier gain, 6 s au plus (`frameEnd`).
- **Réponse perdue dans le cadre** : si le serveur garde exactement ce que le cadre venait d’envoyer, une version plus loin, il repart de là
  (`cadreRetrouve`, cadre seulement). Au moindre écart, l’avertissement habituel.
- Un vrai changement sur un autre appareil est toujours signalé, aussi sur l’accueil si le cadre finissait d’envoyer (`conflitAilleurs`).
- **Limites** : réseau coupé plus de 60 s après la sortie (ou plus de 6 s à la déconnexion), page rechargée ou onglet fermé : le dernier gain non envoyé est
  perdu ; dans le premier cas un message le dit. Le garder vraiment demanderait une file rangée sur la tablette, comme celle des tables : à décider.
  Dans le cadre, un score ou un cadeau enregistré dont la réponse se perd peut encore donner l’avertissement à tort (le gain, lui, est sur le serveur).
  Chromium seulement, à refaire sur une vraie tablette.
- Essais : `node tools/test_calcul_cadre_jeux.js` et `node tools/test_calcul_cadre_lent.js` (page et cadre sur le même faux serveur ; `SITE=dossier` pour une autre version).
