# Modes Simple et Expert : audit et plan de réalisation

Chantier ouvert le 23/12/2026. Cahier des charges de Gabriel : [cahier-des-charges.md](cahier-des-charges.md), maquettes dans `maquettes/`.
État d’avancement, lot par lot : [avancement.md](avancement.md).

Ce document dit ce que le code permet aujourd’hui (audit du 23/12/2026 sur `main` après #624), ce qu’il faut construire, dans quel ordre, et les choix qui restent à Gabriel.

## 1. Ce que l’audit a établi

### Espace enseignant
- L’interface actuelle (« Expert ») tient dans `#space` (`aside.teacher-header` + `.teacher-content`). `showTab()` est rappelé à la fin de chaque `refresh()` et ré-affiche la section active : le mode Simple doit donc être **un écran à part, sans `data-section`**, montré par une classe sur `body`, sans toucher aux sections Expert.
- Le sélecteur a sa place dans `#bannerUser` (bandeau), avant « Espace élève ».
- Réglages du compte (`teacher_zoo_settings.settings`) : une nouvelle clé doit être ajoutée à quatre endroits d’enseignants.html (chargement, `collectSettings`, `adoptSettings`, variable `window.peda…`), sinon l’enregistrement suivant l’efface. Tout le JSON part aussi vers la tablette de l’élève (`student_get_teacher_settings`).
- Un élève appartient toujours à une classe (il se connecte avec le code de sa classe). Ajouter un élève = `insert students` puis `set_student_pin` (code secret 1234). Aucun ajout par liste n’existe.
- Quota : 3 places pour un nouveau compte, 15 pour un compte invité ; `teacher_request_seats` accorde tout de suite jusqu’à 25. Inchangé.
- `printLoginCards` imprime toute une classe ; un filtre d’élèves demande une ligne.
- Récompenses : `teacher_give_coins(p_student, 1)` et `teacher_give_credits(p_student, 1)` existent (élèves du compte, ou tous pour l’admin).

### Accès aux maths
- Il dépend d’une ligne `lab_access('teacher', id, 'self_and_students')` par enseignant, donnée aujourd’hui à la main par l’admin après une demande. Rien ne la crée à l’inscription.
- « Maths sans demande séparée » = **une migration additive** : déclencheur après création d’un enseignant (même mécanisme que `zoo_freeze_pedagogy_model`), `on conflict do nothing`. Les enseignants déjà inscrits : reprise à part, si Gabriel la veut.
- Le schéma de base (`teachers`, `classes`, `students`, déclencheur d’inscription, quota) n’est pas dans le dépôt : lire les définitions en ligne avant d’écrire la migration.

### Moteurs et étapes réellement présents

| Apprentissage | Moteur | Étapes par défaut | « Étape réussie » aujourd’hui |
|---|---|---|---|
| Découvrir les lettres | parcours GS (`gs-data.js`, `gs-lecture.js`) | 4 groupes de lettres (+ prénom) ; 43 paliers sans prénom, 53 avec | 2 séries de suite à 80 % |
| Apprendre à lire | parcours CP (`zoo-connecte.html`) | sons actifs de l’enseignant (48 identifiants par défaut, 32 comptés dans Ma classe) | toutes les activités de la boucle du son faites |
| Découvrir les nombres | GS : `calcul/gs-calcul.js` (23) ; CP : `nombres` (16) ; CE1 : `nombres` (13) | 52 en enchaînant les trois niveaux | GS : validé sans aide ; CP/CE1 : 1 série réussie |
| Apprendre à calculer | CP : additions (19) + soustractions (15) ; CE1 : tables (67) | 34 puis 67 | 1 série réussie |

Ce qui **n’existe pas** : lecture CE1, additions et soustractions CE1, calcul en GS (tout le GS maths est de la numération), test d’entrée en maths, point de départ en maths.

En CP, nombres et calculs suivent **un seul parcours entremêlé** (`CalcEngine.mission`), et un calcul attend que ses nombres soient « connus ».

### Positionnements existants
- **Lettres GS** : « Le défi des lettres » (26 capitales, pause et reprise, en ligne). Il retire les capitales reconnues mais ne choisit pas un groupe de départ et ne couvre ni le script ni la cursive. `ZooGSData.evalBuild` (une lettre dans les trois écritures) peut compléter.
- **Décodage CP** : positionnement autonome (`positionnement.js`, banque de 203 questions, 24 questions au plus, pause et reprise, en ligne depuis #580). Son résultat n’est **jamais** appliqué seul : l’enseignant décide. Le diagnostic accompagné (`diagnostic-*.js`) reste à part.
- **Numération, calcul** : rien. Générateurs réutilisables : `CalcEngine.makeRound`, `ZooGSData.buildCalcSeries`, `ZooExo.xaBuild`, `CalcCahier.build`.

### Déplacer le point de reprise sans tricher
- Lecture CP : `settings.start[élève] = {son}` : les sons d’avant sont sautés, ni validés ni effacés. Par son. Ne fait pas rejouer un son déjà validé.
- Lettres GS : `settings.paths.gs.place` : avant ou arrière, par **groupe** de lettres, rien d’effacé.
- Maths : rien. Le serveur n’impose pas l’ordre des étapes (sauf échecs) : un repère « départ » lu par la tablette suffit, sans migration.
- `teacher_adjust_level` (« + niveau / − niveau ») écrit de fausses réussites ou annule des vraies : **à ne pas utiliser** ici.
- La tablette de l’élève ne peut pas écrire dans les réglages de l’enseignant : le résultat d’un positionnement automatique se range dans la progression de l’élève (précédent : `multFlush` de labo-calcul.html écrit `progress.mult` dans la progression de lecture, avec contrôle de version).

### Interface élève
- Lecture (`zoo-connecte.html`) et Calcul (`labo-calcul.html`) sont deux pages. Le passage de l’une à l’autre est un lien simple.
- Le nom « Zoo des savoirs » est déjà dans les bandeaux élève et enseignant ; restent surtout `eleve.html`, des titres d’onglet, les fiches de connexion et quelques textes.
- Le lionceau s’accroche au gros bouton de la carte (`.home-act-row .home-next`), pas au haut-parleur ; le film d’arrivée cherche `.home-hero .home-say`. Une carte « portes » doit offrir ces repères ou une nouvelle branche dans `ZooCub.mount`.
- L’accueil est redessiné par plusieurs retours asynchrones (`renderHome` appelé à 8 endroits) et la page peut se recharger : l’état « portes / matière choisie » doit survivre (sessionStorage).
- La sauvegarde de la Lecture attend 700 ms : quitter la page plus vite perd le dernier enregistrement. `cloudSettle()` existe pour attendre ; le lien Français → Maths ne l’appelle pas.
- 40 essais automatiques attendent la carte de mission dès l’ouverture : ils devront passer par la porte, ou garder l’ancien accueil pour les élèves sans apprentissage attribué.

## 2. Choix de conception

1. **Une seule application.** Le mode Simple est un écran de plus (`mode-simple.js`, `mode-simple.css`, `#simpleSpace`), qui lit les mêmes données et écrit les mêmes réglages que l’Expert. Aucune copie de données, aucun moteur parallèle.
2. **Le mode se mémorise deux fois** : sur le navigateur (effet immédiat) et dans les réglages du compte (`settings.ui.mode`), pour suivre l’enseignant d’un appareil à l’autre. Sans choix mémorisé : Simple pour un compte créé à partir de la mise en ligne, Expert pour les comptes plus anciens.
3. **Apprentissages attribués** : `settings.simple.goals[élève] = {lettres, lire, nombres, calcul}` (chacun `{ts}`), et niveau approximatif `settings.simple.level[élève] = "gs" | "cp" | "ce1"`. Les parcours restent pilotés par les réglages existants (`settings.tracks`, `settings.start`, `settings.paths`…), que l’Expert continue de voir et de modifier.
4. **Pas de classe à créer** : au premier ajout, une classe « Mes élèves » est créée en silence si le compte n’en a aucune active ; sinon la première classe active sert. Les cartes QR sont le moyen normal de connexion.
5. **Échelle par apprentissage** : chaque apprentissage a une liste ordonnée d’étapes qui traverse les niveaux (nombres : GS → CP → CE1 ; calcul : CP → tables du CE1 ; lecture : sons ; lettres : groupes × écritures). Le niveau choisi par l’enseignant ne fixe que le **départ du test**. Le pourcentage du tableau se calcule sur l’échelle entière, pour rester stable.
6. **Positionnement** : un moteur adaptatif commun (départ plausible, montée ou descente, confirmation de la frontière par des questions distinctes, arrêt anticipé, plafond de questions et de durée, pause et reprise) alimenté par quatre banques. Le résultat est rangé dans la progression de l’élève ; s’il est fiable, le départ s’applique seul ; sinon départ prudent et signal à l’enseignant. Jamais de réussite écrite, jamais rien d’effacé.
7. **« −1 / +1 »** : même repère de départ, déplacé d’une étape de l’échelle, borné aux deux bouts. À étendre : palier par palier pour les lettres, et à créer pour les maths.
8. **Élève** : les portes Français et Maths remplacent le panneau central pour les élèves qui ont au moins un apprentissage attribué ; l’élève d’une classe Expert sans attribution voit les deux portes ouvertes sur ses parcours habituels. Passage d’une matière à l’autre seulement après sauvegarde.

## 3. Lots

Chaque lot : branche, essais automatiques, affichage 390 px, essai sur les faux serveurs, passation mise à jour, puis validation de Gabriel avant toute publication.

### Lot 1 · Mode Simple et mise en route (sans migration)
- Sélecteur Simple | Expert dans le bandeau, mémorisé ; Expert inchangé.
- Écran Simple : liste des élèves du compte avec niveau et apprentissages, « + Élève ».
- Ajout guidé en 3 gestes : pseudos (un ou une liste) → niveau → apprentissages → Lancer. Classe silencieuse, code secret par défaut, quota respecté avec la demande de places existante.
- Attribution : `settings.simple` + niveaux de parcours existants.
- Bouton QR : choisir un, plusieurs ou tous les élèves, impression par le mécanisme actuel.
- **Lot 1b (migration, accord de Gabriel requis)** : maths ouvertes d’office aux nouveaux comptes.

### Lot 2 · Positionnements et attribution automatique
- Moteur adaptatif commun + rangement du résultat côté élève.
- Lecture CP : réutilise la banque existante, application automatique avec garde-fous.
- Lettres GS : défi des capitales + questions sur les autres écritures, choix du groupe de départ.
- Numération et calcul : deux nouveaux tests, bâtis sur les générateurs existants.
- Point de départ en maths lu par `CalcEngine.mission` (et « nombres connus »).
- Document : questions, règles, critères de confiance, correspondance résultat → étape, profils d’essai.

### Lot 3 · Pilotage et fiche
- Tableau compact (une ligne par élève, jusqu’à 4 colonnes, barre + %), signal « À aider » fondé sur des faits.
- Fiche : barres, « −1 / +1 », « + » apprentissage, radar limité aux apprentissages attribués, « +1 pièce », « +1 partie ».

### Lot 4 · Élève : portes Français / Maths et nom du produit
- Portes, choix court s’il y a plusieurs apprentissages, « Retour au Zoo », haut-parleur et lionceau.
- Sauvegarde avant de changer de matière.
- « Zoo des savoirs » partout où le nom désigne le produit ; adresses et identifiants gardés.

### Lot 5 · Recette de bout en bout
- Critères du § 10 du cahier, effectif réaliste, anciens iPad (syntaxe et styles), captures, passation finale.

## 4. Décisions qui reviennent à Gabriel

1. **Pourcentage d’un élève placé plus loin par le test** : les étapes situées avant son départ comptent-elles ? Proposition : oui quand le test les a confirmées, affichées en teinte claire (« acquis au positionnement »), et non pour un déplacement manuel « +1 ».
2. **Maths pour les comptes déjà inscrits** : les ouvrir à tous en même temps que les nouveaux comptes, ou seulement aux nouveaux ?
3. **« −1 » sur une étape déjà réussie** : la faire rejouer sans effacer la réussite (comme en GS aujourd’hui).
4. **CE1** : « Apprendre à lire » proposé à un élève de CE1 = le parcours du CP (rattrapage), sans l’annoncer comme une offre CE1. « Apprendre à calculer » en CE1 = les tables de multiplication.
