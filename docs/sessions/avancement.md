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
  ni relevé ni cadeau (le cadre joint déjà le relevé à ses propres sauvegardes et reprend les cadeaux). Le cadre ne s’ouvre qu’une fois les
  envois de la page finis (`zooFrameSoon`, 8 s au plus).
- **Sortie** (« Mon étape suivante », menus, « Me déconnecter », fin de session) : `frameLeave` attend la sauvegarde en attente du cadre
  (`window.ZooCadre` de zoo-connecte.html, 2,5 s au plus), ferme le cadre, puis la page reprend ses envois.
- Un vrai changement sur un autre appareil est toujours signalé.
- Limites : cadre qui ne répond pas ou sans réseau = sortie quand même, son dernier changement non envoyé est perdu (comme avant) ; quitter la page
  par « 📖 Français », recharger ou fermer l’onglet n’attend pas le cadre (inchangé). Chromium seulement, à refaire sur une vraie tablette.
- Essai : `node tools/test_calcul_cadre_jeux.js` (page et cadre sur le même faux serveur ; `SITE=dossier` pour une autre version).
