# Progression des phonèmes — passation

## État au 30 novembre 2026

Correctif préparé sur la branche `codex/phonemes-progression`, en attente de l’accord de mise en ligne. Aucune migration. Le cas « é et è » provenait de l’insertion automatique de `voy2` lorsqu’il manquait. Le retrait conserve désormais son identifiant dans la liste, ce qui distingue un retrait explicite d’un ancien réglage sans cette étape.

## 02/12/2026 — retrait qui revenait encore
Signalé par Gabriel après la PR 411 : une enseignante retire « é et è », se déconnecte, et le phonème revient. En base, ses réglages n’avaient plus de liste `sounds` : une autre page de son espace restée ouverte (ou un enregistrement lancé avant le chargement) renvoyait l’ancienne version et effaçait le retrait. Correctif dans `enseignants.html` : fusion à 3 à l’enregistrement (`settingsMerge`), aucun enregistrement sans réglages chargés, enregistrement terminé avant la déconnexion. Les retraits déjà perdus doivent être refaits une fois.
Seconde cause trouvée le même jour (le retrait n’était même pas enregistré pour une enseignante qui n’avait jamais modifié sa progression) : la liste affichée partageait ses objets avec le modèle par défaut en mémoire ; retirer modifiait les deux, et la page croyait que rien n’avait changé. `exoMerge` et `loadSoundOrder` travaillent désormais sur une copie. Test : `enseignants-test.html?teacher=1&defauts48=1`.

## 02/12/2026 — protection côté serveur (définitive)
L’enseignante voyait encore « é et è » revenir : en base, aucun de ses enregistrements ne contenait `sounds` (sans doute une page ouverte avant les correctifs, qui renvoie l’ancien bloc). Migration `20261212_reglages_exos_proteges.sql` (appliquée avec l’accord de Gabriel, testée sur une base jetable) : déclencheur `zoo_keep_exo_settings` sur `teacher_zoo_settings` ; un envoi qui omet `sounds`, `texts`, `dictee`, `listenCfg` ou `comprehension` déjà enregistrés (ou `sounds` vide) garde l’ancienne valeur ; une liste vidée volontairement (`{}`) et une réactivation restent respectées. Son ordre des sons a été écrit en base avec « é et è » retiré (accord de Gabriel) ; `zoo__reading_settings` le renvoie bien retiré. Depuis #420, les phonèmes retirés ne comptent plus dans le total « sons validés » de Ma classe.

## Règles métier

- **Retirer** garde le phonème à son rang, grisé avec la mention « Retiré ». Ses contenus et résultats sont conservés. Après enregistrement, les nouvelles missions et les exercices assignés qui ciblent ce phonème l’écartent. Un exercice déjà ouvert peut se terminer. La page élève recharge l’ordre au retour à la mission, puis vérifie de nouveau au démarrage d’une mission. Hors connexion, elle utilise le dernier ordre chargé.
- **Déplacer** est possible entre voisins actifs encore inédits. Une activité commencée, même ratée, protège le rang. Les sons retirés et les sons déjà travaillés restent à leur rang lors du rétablissement de l’ordre d’origine. L’écran vérifie les traces sauvegardées des élèves de l’enseignant juste avant le déplacement. Cette vérification inclut par prudence les classes ayant une copie des réglages. Une activité effectuée hors ligne reste inconnue tant qu’elle n’est pas synchronisée.
- **Ajouter** place le nouveau phonème en fin de liste. Il peut être déplacé dans la partie libre. **Réactiver** remet le phonème à sa place et retrouve les acquis. Une tentative enregistrée sur un phonème situé plus loin sert d’indice pour préserver l’avancement de l’élève. Le Zoo passe alors le phonème ajouté ou réactivé dans la mission automatique. L’enseignant peut le donner individuellement.
- Les contenus restent modifiables dans les éditeurs d’activités. Pour remplacer un phonème par un autre, créer un nouvel identifiant afin de conserver le sens des résultats.
- Les changements concernent les classes utilisant ces réglages. Une copie admin déjà appliquée à une classe est indépendante. Le réglage admin sert aussi de base aux nouveaux inscrits selon le mécanisme existant.

## Repères techniques

- `enseignants.html` conserve le catalogue et sérialise les sauvegardes automatiques. Dans `settings.sounds`, `retired` matérialise un retrait et `since` repère une nouvelle activation. Les phonèmes d’origine anciennement retirés et absents du catalogue ne peuvent être retrouvés qu’à la fin de la liste. Un ancien retrait de « é et è » déjà réinséré doit être refait une fois.
- `zoo-connecte.html` filtre le catalogue actif, mémorise les phonèmes commencés dans `progress.phonemeStarted` et la décision après ajout dans `progress.phonemePlan`. `ZooExo.workedSounds` reprend aussi les anciennes traces.
- Rejouer avec les faux serveurs de `tools/` : retrait et rechargement côté enseignant, maintien du retrait côté élève, déplacement bloqué après une tentative, réactivation devant et derrière l’élève, et portée par classe.
