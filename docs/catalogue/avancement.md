# Catalogue enseignant (lot A2, lecture seule)

État : lot A2 préparé sur une branche de travail, **rien de publié** (ni push, ni PR, ni fusion, ni migration). Le lot A3 (essayer, attribuer, modifier) n’est pas commencé.

## Ce que le lot fait

- **Menu de l’espace enseignant** : les libellés visibles deviennent « Pilotage » (à gauche, ex-« Ma classe », `data-tab="pedagogie"`) et « Catalogue » (à droite, ex-« Pédagogie », `data-tab="reglages"`). Les `data-tab`, `showTab`, la navigation, le mode Calcul, la page d’arrivée, les pastilles et l’intro ne changent pas. Pilotage garde tous ses libellés internes (« Ma classe », « Pilotage en direct »…).
- **Catalogue** : `ZooCatalogue.draw()` (catalogue-enseignant.js) dessine l’accueil, les fiches de module et l’index dans `#pedaCatalogue`, en tête de `#pedaHome`, juste après `ZooModules.draw()` dans `showTab`. Dessous, l’accueil existant (tuiles de ZooModules, contenu, critères, médailles) reste affiché sous le titre « Réglages actuels » : aucun accès n’est retiré. Une fiche ouverte cache ce bloc, « ← Retour » le ramène.
- **Repli** : registre absent, vide ou cassé → `#pedaCatalogue` reste caché, l’accueil d’origine (titre « Pédagogie » compris) s’affiche seul.
- **Lecture seule** : aucun RPC, réseau, stockage local, `setMode`, aucune écriture. « Essayer », « Attribuer » et « Modifier », ainsi que « Modifier l’ordre », sont montrés **inertes** (« bientôt ») : ce sont les contrôles du lot A3. Les accès historiques (boutons « Réglages actuels » d’une fiche) cliquent les boutons qui existent déjà ; ils n’ajoutent aucun chemin d’écriture.

## Données (`catalogue-registre.js`)

- L’arbre de la maquette (14 modules, 300 étapes, 76 titres d’activités) est recopié sans rien tronquer ; `tools/fixtures/catalogue-reference.json` est la copie de la source de la maquette, comparée par `tools/test_catalogue.js` (les chaînes vides sont ignorées).
- **Identité stable** par activité (`lec.phono`, `cal.compare`, `gs.comp.ordre`…), références **par espace** (`lecture` : clés de `ZooExo`, `gs` : clés de `gs-carte.js` et `comp:` / `ccomp:` de `gs-data.js`, `calcul` : clés de `CalcEngine`). Le test vérifie que chaque activité réelle de `PATH_ACTS` / `PATH_EXTRA` (Lecture et Calcul) est référencée et qu’aucune clé n’est inventée.
- **Paires séparées** : « Je décompose » (mot, `lec.decomp`) ≠ « Je décompose un nombre » (`cal.dizaines`) ; « Je compare deux collections » (GS, `ccomp:compare`) ≠ « Je compare des nombres » (Calcul) ; COMP (lettres, `comp:ordre`) ≠ CCOMP (nombres, `ccomp:ordre`) ; « Je comprends » ≠ « Je compare ».
- **Statuts** (affichage seulement) : « Je place » En veille (reste dans `CalcEngine.PATH_EXTRA`) ; faits numériques, division, fractions, sons proches, motifs, mots en attaché, étapes d’échecs sans exercice, lettres liées : À venir ; graphies proches : actives ; bilan des tables : diagnostic non bloquant ; modules de maths décrits même sans droit Calcul.
- **Indices grammaticaux** : fiche visible et lien nommé « Voir J’infère · thème « Comprendre la phrase » » ; pas de moteur dédié, pas de redirection.
- **Imagiers** : lus à l’affichage dans `ZooVocabulary.catalog` (titre, nombre de mots), jamais recopiés dans le registre.

## Écarts assumés avec la maquette

- Vouvoiement (« Explorez… ») : règle du projet pour l’espace enseignant ; la maquette tutoie.
- Le fond sombre est limité au panneau du Catalogue (le reste de l’espace enseignant reste ivoire, comme Pilotage dans la maquette) ; le bandeau et le menu d’origine sont gardés (menu en colonne sur ordinateur, pas de barre « Pilotage | Catalogue » dans l’en-tête).
- « Modifier », « Enregistrer », la boîte de dialogue des réglages de la capture 2 et l’ordre modifiable ne sont **pas** reproduits fonctionnellement (réglages de démo visuels uniquement).
- Pas de pied de page « Maquette indépendante » : remplacé par « Consultation seule… ».

## Essais

`python3 tools/build_test_pages.py && node tools/test_catalogue.js` (port 8861 ; `CAPTURES=dossier` pour les images). Le test joue le registre sous Node, puis Chromium à 375, 768, 1024 et 1280 px (WebKit si disponible) ; il compte les écritures (stockage, réseau, balises, RPC du faux serveur) avant et après la consultation.

## Limites

- Non vérifié sur un vrai Safari ni sur un vrai iPad : Chromium émulé (et WebKit de Playwright si installé) seulement.
- `zoo-connecte.html` n’a pas été modifié : il garde `demo.js?v=29` (le cache de 10 minutes peut servir l’ancien texte de la visite guidée) ; `enseignants.html` charge `demo.js?v=30`.
