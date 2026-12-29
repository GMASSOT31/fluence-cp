# Recette générale : audit des suites qui échouaient sur `main` (29/12/2026)

Lot de consolidation avant la rentrée, parti de `main` après #634 / #635 / #636 (`e36306e`), branche `claude/audit-suites-main`.
**PR #638 en brouillon à valider : rien n’est fusionné ni publié. Aucune migration, aucune écriture en base, aucun vrai compte : faux serveurs et données inventées seulement.**
Hors périmètre, non touchés : réseau, sauvegarde, Homophones, Faits numériques. Le jeu des Explorateurs (`explorateurs/`) n’est pas modifié ; seule la ligne de démarrage du serveur de ses essais l’est.

## 1. Résultat

| | `main` (`e36306e`) | cette branche |
|---|---|---|
| Suites `tools/test_*.js` réussies | 96 sur 111 | **112 sur 112** (une suite de plus : `test_pages_essai_local`) : 111 par le lanceur, dont 3 seulement une fois relancées seules (§ 5), et `test_explorateurs_prive_fonction` par son script |
| `test_explorateurs_prive_fonction` | échec (lancée seule, elle ne peut pas tourner) | réussie par `sh tools/sql/run_explorateurs_acces.sh` (base locale jetable) |
| Essais SQL locaux `tools/sql/run_*.sh` | 5 sur 6 (`run_labo_tests.sh` en échec) | **6 sur 6** (`run_labo_tests.sh` relancé seul après sa correction) |

Commande : `node tools/recette.js --sql` (§ 4). `python3 tools/check_syntax.py` : sans erreur.

## 2. Les 15 suites, une par une

« Vrai défaut » = défaut du produit ou de l’outillage d’essai, reproduit. « Essai périmé » = le produit a changé (changement voulu, publié), l’essai décrivait l’ancien écran.

| Suite | Ce qui échouait | Nature | Correction (aucune assertion relâchée) |
|---|---|---|---|
| `test_safari_touch`, `test_mascotte_saisons`, `test_lionceau`, `test_intro`, `test_intro_eleve` | « connexion refusée » : chacune demandait de lancer un serveur à la main (ports 8774, 8768, 8766, 8766, 8765) | outillage | elles lancent leur serveur (`lancer(port)` de `tools/serveur_essai.js`) ; contrôles inchangés (2, 1, 47, 42 et 12) |
| `test_explorateurs_record` | page jamais chargée après une cinquantaine de secondes | **vrai défaut d’outillage** : le serveur local écrivait son journal dans un tuyau que personne ne lisait ; plein après environ 600 fichiers servis, le serveur se figeait | le journal est lu (`pret`) ; 11 parties réussies |
| `test_explorateurs_webkit` | « fetch failed » | environnement : WebKit (moteur de Safari, version Linux) pas installé sur la machine | installé ici (`apt-get update && apt-get install -y webkit2gtk-driver libwebkit2gtk-4.1-0 xvfb`) : 9 parties réussies, WebKitGTK 2.52.6. Sans le moteur, l’essai **échoue toujours** mais dit pourquoi et quoi installer |
| `test_explorateurs_prive_fonction` | « Lancer par : sh tools/sql/run_explorateurs_acces.sh » | pas une suite autonome : elle a besoin de la base locale de son script | lancée par son script : réussie ; le lanceur la note « À PART » sans `--sql` |
| `test_recompenses_gs` | l’aperçu enseignant « comptait » une réussite | essai périmé depuis #605 (l’aperçu ne compte plus rien : il lit l’adresse de la page, absente du faux navigateur de l’essai) | adresse fournie ; le cas « aperçu » exige maintenant : rien de compté, rien d’affiché, rien d’enregistré, en réussite comme en échec |
| `test_modules_francais` | mention « Activité complémentaire » introuvable dans l’index | essai périmé depuis #622 (la mention ne se déplie qu’au toucher de ❓) | l’essai vérifie que la mention est repliée, touche ❓, puis exige le même texte |
| `test_traversee_du_pion`, `test_contenu_echecs` | bouton « Contenu » de l’accueil introuvable | essai périmé depuis #594 (plus de bloc maths sur l’accueil du Catalogue), **et vrai défaut du produit** révélé par le nouveau chemin (§ 3) | chemin réel de l’enseignant : Catalogue › J’apprends les échecs › l’étape › « Modifier le contenu de cette étape » ; contrôles ajoutés : aucune fenêtre modale ne reste ouverte, la bonne étape est sélectionnée |
| `test_plafond_hors_classe`, `test_donner_hors_classe` | activité « J’écoute » introuvable | essai périmé depuis #616 (titres du registre côté enseignant) | titres exacts exigés : « J’associe ce que j’entends à son écriture », « J’entends un son dans un mot » (plus stricts que les anciens motifs) |
| `test_gs_recette` | T03 et T13 | essai périmé : T03 utilisait le bloc « Changer le niveau de parcours de certains élèves », qui n’est plus affiché dans Ma classe ; T13 l’onglet « Pédagogie du Calcul », retiré | mêmes critères par les écrans actuels. T03 : Ma classe › Pilotage du parcours FRANÇAIS › Niveau du parcours, deux élèves passés en GS, les autres inchangés, réglage enregistré (contrôle ajouté). T13 : Catalogue › Apprendre la numération › Progressions GS, CP et CE1 › Parcours de GS. 24 critères sur 24 |

## 3. Le défaut du produit corrigé (le seul changement hors `tools/`)

**Sur téléphone (jusqu’à 720 px), Catalogue › module de maths (échecs, tables) › une étape › « Modifier le contenu de cette étape » ouvrait l’éditeur, mais plus rien ne répondait au doigt.**
La fiche de l’étape est une fenêtre modale ; elle restait ouverte, cachée derrière l’éditeur, et rendait toute la page inerte.
Correction : `catalogue-enseignant.js` (v46) retire la fiche avant d’ouvrir l’éditeur (module et étape gardés). Ordinateur et tablette : inchangés (pas de fenêtre modale à ces tailles).
Vérifié à 375 et 1280 px, échecs et tables : étape ouverte, boutons actifs, « ← Pédagogie » ramène au Catalogue. L’assertion ajoutée échoue sans la correction.

## 4. Outillage ajouté

- **`tools/serveur_essai.js`** : démarrage commun du faux site local. Deux défauts corrigés dans 52 suites :
  1. **faux vert silencieux** : si le port était déjà pris, 43 suites s’arrêtaient sans rien contrôler, **sans message et avec un code de réussite** (reproduit : `test_contenu_echecs` terminée « réussie », zéro ligne affichée). Désormais l’essai échoue en disant quel port est pris ;
  2. **serveur figé** (voir `test_explorateurs_record`).
- **`tools/fake-mode.js`** (chargé par toutes les pages d’essai) : aucune page d’essai ne peut appeler la base du vrai serveur. Reproduit : `zoo-test.html` envoyait un appel `lab_my_access` au vrai serveur quand l’essai ne coupait pas le réseau (faux jeton, lecture seule, aucune donnée). L’appel est arrêté dans la page et noté dans `window.__dehors`.
- **`tools/test_pages_essai_local.js`** (3 contrôles) : garde ces deux points.
- **`tools/recette.js`** : lanceur de toutes les suites. Il refait les pages d’essai, ne lance jamais ensemble deux suites du même port (22 ports sont partagés par 2 à 6 suites), relance seule une suite en échec sous charge et le dit (« OK seule »), ne saute rien. `--sql` : essais SQL locaux. Durée ici : environ 35 minutes à trois suites à la fois.
- **`tools/sql/test_labo.sql`** : l’essai contrôlait la roue de la migration `20261118` sans la rejouer ; elle est rejouée juste avant sa section (96 contrôles, aucun modifié). Base locale jetable seulement.

## 5. Limites, à connaître avant de s’y fier

- **Chromium, et WebKit sous Linux pour les Explorateurs. Aucun appareil réel** : le défaut du téléphone (§ 3) est corrigé et vérifié dans un navigateur à la taille d’un téléphone, pas sur un vrai iPhone.
- **Trois suites sensibles à la charge de la machine** : `test_catalogue_liste_unique`, `test_gs_carte`, `test_tuile_vocabulaire` ont échoué une fois pendant que deux autres suites tournaient, puis réussi seules. Leurs attentes sont à durée fixe ; elles ne sont pas modifiées. Sur une machine lente : `node tools/recette.js -j 1`.
- **Fiche d’une étape de maths ouverte avant la fin du chargement du module Calcul** (téléphone) : elle peut afficher « Les réglages de maths s’affichent pour les comptes qui ont le Zoo de Calcul » jusqu’à sa fermeture. Vu seulement sur la machine d’essai, très rapide ; non corrigé (les essais attendent la fin du chargement).
- **Bloc « 🔀 Changer le niveau de parcours de certains élèves »** (cases à cocher, plusieurs élèves d’un coup) : il n’est plus monté que par l’ancienne page du Calcul, qui n’est plus affichée. L’enseignant passe par « Niveau du parcours » (toute la classe, ou élève par élève). **À décider par Gabriel** : le remettre dans Ma classe, ou retirer ce code.
- Les pages d’essai appellent encore des polices et jsPDF sur Internet (aucune donnée) ; la garde ne couvre que la base du vrai serveur.
- Les ports partagés entre suites restent : le lanceur les gère, et un lancement à la main de deux suites du même port échoue maintenant clairement au lieu de passer en silence.
- `test_explorateurs_webkit` demande l’installation de WebKit sur chaque nouvelle machine (non installé d’office dans l’environnement cloud).
