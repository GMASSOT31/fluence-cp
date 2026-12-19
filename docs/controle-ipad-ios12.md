# Contrôle iPad Safari iOS 12 avant une mise en ligne côté élève (17/12/2026)

Reprise **documentaire** du brouillon #557 (15/12/2026), mise à jour sur `main` après #565. Ce document décrit des scénarios ; il n’ajoute aucun outil et aucune correction iOS. Le script `tools/controle_ipad_ios12.js` du brouillon **n’est pas repris** : il reste dans #557 et n’existe pas sur `main`. Les essais automatiques des recettes en cours (mode hors classe, parcours personnalisables) restent dans leurs propres branches. On ne les recopie pas ici.

L’école a d’anciens iPad (iOS 12, Safari 12). Plusieurs pannes n’apparaissaient que sur ces appareils : la connexion impossible (syntaxe récente, 12/11/2026), les jeux insensibles au doigt (pas de Pointer Events), « Je place » figé après une erreur (#509, #513, #554). Ce contrôle est une étape de recette, à reporter dans la demande de fusion. Il n’est branché dans aucune CI.

## 0. Ce qui reste pertinent du brouillon #557 sur `main`

| Élément de #557 | Sur `main` aujourd’hui | Repris ici |
|---|---|---|
| Règle « syntaxe ES2018 des scripts élèves » | Toujours vraie (CLAUDE.md §2 ; supabase-lite.js) | Oui, comme consigne (§1) |
| Essais « Je place » (`test_je_place_ligne_suivante.js`, `test_je_place_voix_ipad.js`) | Présents sur `main` (#554) | Oui, cités (§1) |
| Tableau « simulé / iPad réel / non vérifié » | Toujours utile | Oui (§2) |
| Scénario sur un vrai iPad (Je place) | Toujours utile | Oui, élargi (§3) |
| État de BrowserStack | Inchangé : non confirmé | Oui (§4) |
| `tools/controle_ipad_ios12.js` | Absent de `main` | **Non** (outil, pas de la documentation) |
| Lignes ajoutées à CLAUDE.md, AGENTS.md, charte, tools/README.md | Pointent vers le script absent | **Non** (à décider avec Gabriel) |

Nouveau depuis #557, à couvrir sur iPad : le **portail élève** avec son bouton « Passer » (`intro-eleve.js` v3, 13/12/2026), « Ma mission » en CP visuel (#559), les **exercices hors classe** (#549, #561) et le **retour en classe** après une période hors classe.

## 1. Contrôles simulés existants sur `main` (sans matériel)

Préparer : `python3 tools/check_syntax.py`, puis `python3 tools/build_test_pages.py` et `python3 -m http.server 8766 --bind 127.0.0.1 --directory tools/test-site`. Élèves fictifs seulement ; bloquer tout accès hors de 127.0.0.1 dans le navigateur de test, sinon la page de test peut joindre la vraie base (remarque de #557, toujours non corrigée).

- **Syntaxe ES2018** : lire avec acorn `ecmaVersion: 2018` chaque script chargé par `eleve.html`, `zoo-connecte.html`, `labo-calcul.html`, sauf `vendor/supabase.js` (remplacé par `supabase-lite.js` sur ces iPad). C’est le seul contrôle qui trouve un `??` ou un `?.` : Chromium les comprend, donc une simulation dans Chromium passe quand même.
- **Styles** : après une modification, `python3 -I tools/compat_safari12.py zoo-connecte.html labo-calcul.html calcul/zoo-skin.css eleve.html`.
- **Essais existants** à relancer selon le changement :
  - portail élève : `node tools/test_intro_eleve.js` ;
  - Ma mission en CP : `node tools/test_mission_cp_demarre.js` ;
  - Je place : `node tools/test_je_place_ligne_suivante.js`, `node tools/test_je_place_voix_ipad.js` ;
  - hors classe : `node tools/test_mode_hors_classe.js`, `node tools/test_hors_classe_exercices.js`, `node tools/test_hors_classe_catalogue.js` (sa partie E simule déjà un ancien iPad sans `PointerEvent` et lit les scripts en ES2018).
- **iPad simulé** (méthode de #557, à appliquer à la main dans Playwright) : agent utilisateur d’iPad iOS 12, `PointerEvent` retiré par `addInitScript`, `hasTouch`, 1024 × 768 puis 768 × 1024 ; on touche les boutons (`tap`), on ne les clique pas.

## 2. Trois niveaux de preuve, à ne pas confondre

| Niveau | Ce qu’il prouve | Ce qu’il ne prouve pas |
|---|---|---|
| **Simulé** (§1) | Syntaxe lisible par Safari 12. Chemins au doigt sans Pointer Events. Aucune erreur JavaScript dans Chromium. | Moteur et rendu réels de Safari 12 (bogues WebKit, CSS non pris en charge, flex `gap`), lecture vidéo réelle, vraie voix, son, mémoire d’un iPad. |
| **iPad réel** (§3) | Le scénario joué sur le vrai Safari 12, à l’écran. | Un seul modèle et une seule version à la fois. |
| **Non vérifié** tant que personne ne l’a fait sur l’iPad de l’école | — | Son (voix, enregistrements, déverrouillage au premier toucher), lecture du film du portail, **icône d’accueil** (`navigator.standalone`, stockage propre à l’icône), micro, durée d’une vraie séance. |

Dans la demande de fusion, écrire pour chaque point du §3 : « simulé », « iPad réel (modèle, iOS, Safari ou icône) » ou « non vérifié ». Ne jamais cocher comme vérifié sur iPad un point seulement simulé.

**État au 17/12/2026 : vrai iPad iOS 12 non testé.** Aucun appareil n’est accessible depuis la session. Aucun compte créé, aucun achat, aucun vrai élève.

## 3. Scénarios sur un vrai iPad iOS 12

Avec un compte **fictif** seulement, jamais un vrai élève. Sur le site en ligne, cela écrit dans la vraie base : utiliser une classe d’essai de Gabriel. Sinon, faux serveur ouvert depuis un ordinateur du même réseau : `python3 -m http.server 8766 --directory tools/test-site`, puis `http://<ordinateur>:8766/<page de test>`.

Avant tout : noter le modèle, la version (Réglages › Général › Informations) et le mode (onglet Safari ou icône d’accueil). Pour chaque étape, noter « OK », « bloqué » (ce qui reste à l’écran) ou « non fait ».

### A. Ouverture et « Passer » du portail élève (Lecture puis Calcul)
1. Se connecter comme élève fictif. Le film silencieux démarre, ou l’accueil s’affiche directement si la vidéo ne part pas. Les deux sont acceptables ; noter lequel. Une page noire ou figée ne l’est pas.
2. Pendant le film, toucher « Passer » (en haut à droite) : l’accueil revient en moins d’une seconde, sans double toucher.
3. Recharger la page puis laisser le film aller au bout : fondu sur l’accueil, coucou de la mascotte, bouton « 🔊 Écouter la consigne » visible et touchable.
4. Toucher l’écran en dehors du bouton « Passer » pendant le film : noter si le film se ferme. Le portail écoute `pointerdown` et `click` ; Safari 12 n’a pas `pointerdown`. Dans zoo-connecte.html, le filet `ZOO_POINTER_SHIM` est posé après le chargement de `intro-eleve.js` ; labo-calcul.html n’a pas ce filet. Seul `click` est alors sûr. Point à observer, non vérifié, aucune correction dans ce document.
5. Recommencer dans le Zoo de Calcul (`labo-calcul.html`, même `intro-eleve.js`).
6. Avec « Réduire les animations » activé (Réglages › Accessibilité), aucun film ne doit apparaître.

### B. Ma mission
1. Accueil Lecture : la carte « Ma mission : le son … » et un seul gros bouton qui pulse.
2. Toucher le gros bouton : l’étape s’ouvre (J’entends, J’écoute, J’écris, Je lis ou Je comprends selon l’élève).
3. Faire une série avec une erreur, aller jusqu’à l’écran de fin, puis « Continuer » : retour à Ma mission avec l’étape suivante.
4. Même chose dans le Zoo de Calcul.
5. Je place (#554) : réponse juste à la 1ʳᵉ ligne, mauvaise à la 2ᵉ ; **pendant** « La bonne réponse était … », toucher « Ligne suivante ▶ ». La 3ᵉ ligne doit s’afficher. Sinon toucher « ← Arrêter » : s’il répond, le bouton était en cause ; sinon la page entière est figée.

### C. Exercices hors classe
Préparer, côté enseignant sur un ordinateur, une classe **d’essai** en mode hors classe (Ma classe › ⋯ Classe › « 🏠 Régler le mode hors classe » › « Aujourd’hui seulement » hors classe) et deux exercices hors classe pour l’élève fictif (un de français, un de maths). Ne jamais régler une vraie classe pour ce test.
1. Sur l’iPad, accueil hors classe : l’exercice à faire est visible ; Ma mission, la boutique et la progression ne le sont pas.
2. Terminer l’exercice **avec une erreur** : « 🏠 Exercice fait ! Ton maître ou ta maîtresse le verra. »
3. Si « Récompenses hors classe » est cochée : autocollant, puis « 🎮 Jouer maintenant » ouvre un jeu au doigt ; ou « Garder ma partie ».
4. Exercice de maths dans le Zoo de Calcul : les jeux s’ouvrent dans le cadre `zoo-connecte.html?vue=horsjeu&integre=1`, et ce cadre réagit au doigt.
5. « ✅ Déjà faits » › « 🔁 Refaire » : l’exercice se relance sans nouveau gain.

### D. Retour en classe
1. Côté enseignant, remettre la classe d’essai en mode classe (« Aujourd’hui seulement » › mode classe, ou retirer l’exception).
2. Sur l’iPad laissé ouvert : sous une minute (délai prévu), l’accueil redevient Ma mission, sans rechargement manuel. Noter le délai observé.
3. Ma mission reprend exactement là où elle était avant la période hors classe : ni pièce, ni roue, ni étape gagnée hors classe.
4. Les exercices hors classe et les autocollants ne sont plus visibles en classe.
5. Recharger la page : même état.

### E. Son et icône d’accueil
1. La consigne de Ma mission est-elle dite au toucher de 🔊 ? Noter « entendu » ou « pas entendu ».
2. Refaire A et B depuis l’icône d’accueil, si l’école l’utilise.

## 4. Service distant (BrowserStack Live) : non validé

Inchangé depuis #557 : un « iPad 6th » sous iOS 12 serait proposé, mais l’accès réel n’est pas confirmé (documentation non lisible depuis la session). Aucun compte, aucun abonnement, aucun secret. Si Gabriel décide d’essayer : essai gratuit d’abord, sur le faux serveur via BrowserStack Local, puis comparaison avec un iPad de l’école au moins une fois. Le son et l’icône d’accueil restent « non vérifié » si le service ne les rend pas.
