# Les Explorateurs — carte privée

**État (27/12/2026) : le mécanisme est écrit et essayé avec des données inventées. Il n’est PAS activé, et aucune carte privée
n’existe dans le Zoo.** Les repères réels d’une famille restent dans le prototype privé de Gabriel, hors du dépôt, du site et de la base.

## La règle

Un fichier posé sur le site est lisible par qui connaît son adresse, et le dépôt est public. Une carte privée n’est donc jamais un fichier
du site : elle ne sort que du serveur, après vérification de la personne.

## Trois verrous, tous fermés aujourd’hui

1. **La base** : la proposition SQL n’est pas appliquée. Une fois appliquée, son interrupteur (`app_settings.explo_prive`) est éteint.
2. **La fonction serveur** qui signe les adresses des photos n’est pas déployée.
3. **Le Zoo des élèves** : `EXPLO_PRIVE` (`zoo-connecte.html`) est faux ; rien n’est demandé au serveur. L’allumer demande une modification du code.

Forcer le troisième depuis un navigateur ne donne rien : le serveur refuse sans son interrupteur **et** sans autorisation nominative.

## Comment cela marche

| Étape | Où | Contrôle |
|---|---|---|
| Vérifier la carte et l’export des photos | `explorateurs/carte-privee.html` (administrateur, bouton « 🔒 Carte privée » de Réglages généraux › Les Explorateurs), `import-prive.js` | Sur l’appareil, sans envoi. Marche déjà aujourd’hui |
| Déposer | même écran | Fermé tant que le serveur est absent ou éteint |
| Ranger la carte et les points | tables sans aucun droit de lecture | propriétaire seulement, par fonctions |
| Ranger les images | espace de stockage **privé** `explorateurs-prive`, noms tirés au hasard | seul l’administrateur propriétaire dépose, lit, supprime |
| Autoriser | case par élève ; pas de bouton « toute la classe » | personne au départ ; retrait immédiat |
| Jouer | le Zoo demande la carte avec la session de l’élève et la passe à la fenêtre du jeu | `student_explo_map` ; même réponse vide pour tous les refus |
| Voir une photo | adresse signée de 120 secondes ([fonction](acces-prive-fonction.mjs)) | mêmes contrôles, à chaque demande |

Dans le jeu, la photo prise le plus près du repère (25 unités au plus) remplace le radar pendant la dernière mission. Toucher pour agrandir.

**Rien ne reste** : ni cache du navigateur (`no-store`), ni stockage local, ni nom de carte dans une adresse, la sauvegarde de l’élève,
un record ou la console. Le site n’a pas de cache hors ligne. L’import retire les coordonnées GPS, les noms de rue, les dates et les
données cachées des images : ils ne quittent jamais l’appareil.

Un autre administrateur ne voit pas la carte, ni même qu’elle existe.

## Limites honnêtes

- Une adresse de photo déjà donnée marche jusqu’à la fin de ses 120 secondes, même si l’autorisation est retirée entre-temps.
- Une carte déjà ouverte reste à l’écran jusqu’à la fermeture du jeu. Un élève autorisé peut faire une capture d’écran.
- Qui possède le compte technique Supabase du projet peut tout lire : c’est vrai de toutes les données du Zoo.
- L’écran propose les élèves des classes de l’administrateur seulement.
- **La signature a été essayée avec un faux service.** Le vrai doit être vérifié sur un projet d’essai avant toute activation.

## Pour reprendre les photos existantes, sans ressaisie

À faire sur **l’appareil et dans le navigateur qui ont servi à photographier**. Les photos sont rangées dans ce navigateur
(IndexedDB) : elles ne se trouvent nulle part ailleurs et disparaissent si l’on efface les données du site.

1. Ouvrir le mode Photographe d’origine › « 📁 Archives » › « ⬇ Exporter toutes les photos ». Garder le fichier `Explorateurs-photos-….zip` en lieu sûr.
   C’est à faire dès maintenant : c’est la seule copie.
2. Récupérer aussi le **fichier de la carte** (`carte.json`, format décrit dans la [passation](avancement.md)).
3. Ouvrir « 🔒 Carte privée » et choisir les deux fichiers. L’écran dit ce qui est utilisable ; rien n’est envoyé.

Le prototype privé n’a pas été consulté : si son export n’a pas ce format (`repere-<id>/coordonnees.json` + `photo.jpg`), l’écran le dira,
et il faudra une petite conversion. Si la carte a changé de nom, un bouton permet de confirmer que c’est la même.

## Avant d’activer (chaque point demande l’accord de Gabriel)

1. Vérifier ses fichiers dans l’écran, sans envoi.
2. Essayer tout le circuit sur un **projet Supabase d’essai**, avec des données inventées : SQL, déploiement de la fonction
   (`verify_jwt` désactivé, car l’élève n’a pas de compte Supabase : la fonction contrôle elle-même son jeton), vraie signature, expiration, retrait.
3. Appliquer [la proposition SQL](acces-prive-proposition.sql) comme une migration, puis déployer la fonction.
4. Allumer l’interrupteur de la base, déposer la carte, n’autoriser que les élèves voulus, puis allumer `EXPLO_PRIVE`.

Retour arrière : [acces-prive-retour-arriere.sql](acces-prive-retour-arriere.sql) (refuse de s’exécuter s’il reste une image). Pour tout couper en un instant : éteindre l’interrupteur de la base.

Essais : `sh tools/sql/run_explorateurs_acces.sh`, `node tools/test_explorateurs_import.js`, `node tools/test_explorateurs_prive.js`.
