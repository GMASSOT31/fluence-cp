# Contrôle iPad Safari iOS 12 avant une mise en ligne (15/12/2026)

L’école a d’anciens iPad (iOS 12, Safari 12). Plusieurs pannes n’apparaissaient que sur ces appareils. La syntaxe récente empêchait la connexion (12/11/2026). Les jeux ne réagissaient pas au doigt faute de Pointer Events. « Je place » se figeait après une erreur (#509, #513, #554). Ce contrôle est donc **obligatoire avant toute fusion qui touche l’expérience élève** : pages et scripts chargés par `eleve.html`, `zoo-connecte.html`, `labo-calcul.html`, jeux, voix, styles élèves. Il n’est pas branché dans une CI et ne bloque rien automatiquement. C’est une étape de la recette, à reporter dans la demande de fusion.

## 1. Contrôle simulé (à chaque fois, sans matériel)

```bash
node tools/controle_ipad_ios12.js --activite "labo-calcul-test.html?parcours=place"
```

Mettre dans `--activite` l’adresse du faux serveur qui place **l’activité modifiée** en premier dans « Ma mission ». On peut répéter l’option. Exemples : `zoo-test.html?sanscadeau=1&parcours=decomp`, `zoo-test.html?parcours=infer`, `labo-calcul-test.html?parcours=resous_compare_place`. Avec `SHOTS=/un/dossier`, le script enregistre des captures. Code de sortie 1 au premier échec.

Ce que fait le script, uniquement sur les faux serveurs de `tools/test-site`, avec des élèves fictifs et **tout accès hors de 127.0.0.1 coupé** (sans cela, la page de test appelle la vraie base) :

1. Il fabrique les pages de test (`build_test_pages.py`).
2. Il lit chaque script des pages élèves en **ES2018**, la syntaxe de Safari 12. `vendor/supabase.js` est exclu volontairement, `supabase-lite.js` prend le relais. **C’est le seul contrôle qui trouve un `??` ou un `?.`** : Chromium les comprend, donc la simulation du point 3 passerait quand même.
3. iPad iOS 12 simulé : agent utilisateur d’iPad iOS 12, Pointer Events retirés, écran tactile, 1024 × 768 puis 768 × 1024. Le script ouvre « Ma mission » du Zoo de Lecture et du Zoo de Calcul, **touche** le gros bouton et vérifie que l’étape s’ouvre sans erreur JavaScript.
4. Il relance les essais de #554 : `tools/test_je_place_ligne_suivante.js` (Ma mission → « 📏 Je place », erreur sur la 2ᵉ ligne, « Ligne suivante ▶ » touché pendant la correction dite, voix imitée comme Safari, onglet et icône d’accueil, voix absente ou en panne, touchers répétés, « Arrêter », série complète) et `tools/test_je_place_voix_ipad.js`.
5. Pour chaque `--activite`, il suit le même chemin que l’élève (Ma mission, toucher) et vérifie que l’activité modifiée s’ouvre en paysage et en portrait.

À compléter selon le changement : `python3 tools/check_syntax.py`, et après une modification du style `python3 -I tools/compat_safari12.py zoo-connecte.html labo-calcul.html calcul/zoo-skin.css eleve.html` (voir CLAUDE.md §2). Le test propre à l’activité, s’il existe, se lance aussi.

## 2. Trois niveaux de preuve, à ne pas confondre

| Niveau | Ce qu’il prouve | Ce qu’il ne prouve pas |
|---|---|---|
| **Résultat simulé** (le script ci-dessus) | Syntaxe lisible par Safari 12. Chemin Ma mission → activité au doigt, sans Pointer Events. Aucune erreur JavaScript dans Chromium. Logique de la voix imitée (doubles coupures). | Moteur et rendu réels de Safari 12 (bogues WebKit, CSS non pris en charge, flex `gap`), vraie synthèse vocale, son, mémoire d’un iPad de 2 Go. |
| **Test sur un iPad réel** (école ou service distant) | Le scénario du §3 joué sur le vrai Safari 12, à l’écran. | Tout ce que le service distant ne fournit pas (voir ci-dessous). Un seul modèle et une seule version à la fois. |
| **Non vérifié tant que personne ne l’a fait sur l’iPad de l’école** | — | Son : voix de l’appareil, enregistrements du Zoo, déverrouillage audio au premier toucher. **Icône d’accueil** (mode plein écran, `navigator.standalone`, stockage propre à l’icône). Micro et enregistrement de lecture. Durée d’une vraie séance. |

Dans la demande de fusion, écrire pour chaque point du §3 : « simulé », « iPad réel (modèle, iOS, Safari ou icône) » ou « non vérifié ». Ne jamais cocher un point seulement simulé comme vérifié sur iPad.

## 3. Scénario sur un vrai iPad iOS 12

Avec un compte **fictif** seulement, jamais un vrai élève. Sur le site en ligne, cela écrit dans la vraie base : utiliser une classe d’essai de Gabriel. Sinon, le faux serveur ouvert depuis un ordinateur du même réseau : `python3 -m http.server 8766 --directory tools/test-site`, puis `http://<ordinateur>:8766/labo-calcul-test.html?parcours=place`.

1. Noter le modèle, la version (Réglages › Général › Informations) et le mode : onglet Safari ou icône d’accueil.
2. Ouvrir la connexion élève, puis « Ma mission ». Le gros bouton est visible et pulse.
3. Toucher le gros bouton : l’étape s’ouvre.
4. Dans « 📏 Je place » : répondre à la 1ʳᵉ ligne, « Ligne suivante ▶ », donner une **mauvaise** réponse à la 2ᵉ ligne.
5. **Pendant** la phrase « La bonne réponse était … », toucher « Ligne suivante ▶ ». La 3ᵉ ligne doit s’afficher. Si rien ne bouge, toucher « ← Arrêter » : s’il répond, c’était le bouton ; sinon, la page entière est figée. Le noter.
6. Revenir à Ma mission et ouvrir **l’activité modifiée** par la PR : la jouer jusqu’au bout (une erreur, une réussite, l’écran de fin).
7. Recommencer les étapes 2 à 6 depuis l’icône d’accueil, si l’école l’utilise.
8. Son : la consigne est-elle dite ? Le bouton 🔊 la redit-il ? Noter « entendu » ou « pas entendu ».

## 4. Service distant (BrowserStack Live) : pas encore validé

D’après la demande de Gabriel, BrowserStack Live annonce un « iPad 6th » sous iOS 12. **L’accès réel n’est pas confirmé.** La documentation publique n’a pas pu être lue depuis la session du 15/12/2026 : l’adresse est bloquée par le réseau de la session. On ne sait donc pas encore, d’après ses pages, si l’essai gratuit inclut cet appareil, si une page locale est joignable (BrowserStack Local) ni si le son et l’icône d’accueil sont possibles. Aucun compte n’a été créé, aucun abonnement pris, aucun secret ajouté. Avant d’en faire une étape régulière :

- Gabriel décide s’il crée un compte (essai gratuit d’abord). La clé reste dans le service, jamais dans le dépôt.
- Premier essai : le scénario du §3 sur le faux serveur à travers BrowserStack Local. Ainsi, aucune donnée réelle n’est utilisée.
- Comparer avec un iPad de l’école au moins une fois, avant de considérer le service comme fiable.
- Même alors, garder « son » et « icône d’accueil » en « non vérifié » si le service ne les rend pas.

Aucune dépendance payante ni CI bloquante n’est ajoutée tant que le matériel n’est pas validé.
