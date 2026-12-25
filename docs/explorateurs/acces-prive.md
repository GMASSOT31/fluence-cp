# Les Explorateurs — carte privée : ce qui est prêt, ce qui ne l’est pas

**Aucune carte privée n’existe dans le Zoo.** Ce lot prépare seulement la façon de la protéger. Les repères réels d’une
famille restent dans le prototype privé de Gabriel, hors du dépôt, hors du site, hors de la base.

## La règle

Cacher un bouton ou garder une adresse secrète n’est pas une protection. Un fichier posé sur le site est lisible par qui
connaît son adresse, et le dépôt est public. Une carte privée ne peut donc jamais être un fichier du site : son contenu ne
doit sortir que du serveur, après vérification de la personne.

## Ce que fait déjà le jeu

- `explorateurs/acces.js` refuse toute carte qui n’est pas explicitement permise. Une carte `privee`, ou absente du
  registre, n’est jamais lue comme un fichier : sans fournisseur serveur (`ctx.serveur`), c’est un refus. Aucun fournisseur
  n’est branché dans ce lot.
- Le registre du site ne contient aucune carte privée, et aucun fichier de carte privée n’existe (vérifié par l’essai).
- Le jeu ne garde rien dans le navigateur : ni cache, ni stockage (vérifié par l’essai). Le site n’a pas de cache hors ligne.

## La proposition côté serveur (non appliquée)

Fichier : [acces-prive-proposition.sql](acces-prive-proposition.sql). Il n’est **pas** dans `supabase/migrations/` : rien
ne doit l’appliquer sans un accord séparé de Gabriel.

- Le contenu d’une carte privée vit dans une table que personne ne peut lire directement (aucune règle d’accès : tout est refusé).
- Il ne sort que par `student_explo_map(jeton, carte)`, qui exige une session d’élève valide, un élève non suspendu et une
  autorisation **nominative**.
- L’autorisation est donnée élève par élève par l’administrateur (`admin_explo_grant`) et se retire avec effet immédiat
  (`admin_explo_revoke`). Un enseignant ordinaire ne peut ni déposer, ni autoriser, ni lister.
- Tous les refus se ressemblent (carte inconnue, élève non autorisé, autorisation retirée, session expirée, faux jeton) :
  on ne peut pas deviner qu’une carte existe.
- `student_explo_maps(jeton)` ne donne que des titres, jamais le contenu.

Essai : `sh tools/sql/run_explorateurs_acces.sh` (base PostgreSQL locale jetable, carte et élèves inventés) : 5 contrôles.

## Ce qu’il reste à concevoir avant toute donnée réelle

1. **Brancher le jeu** : le Zoo, qui détient la session de l’élève, demanderait la carte au serveur et la passerait à la
   fenêtre du jeu. Non écrit.
2. **Les photos de repères** : un espace de stockage privé, avec des adresses temporaires délivrées après le même contrôle.
   Non conçu. D’ici là, aucune photo.
3. **L’écran de l’administrateur** pour déposer la carte et choisir les élèves. Non écrit.
4. **Qui peut voir la carte** : la proposition autorise des élèves nommés. À confirmer : faut-il aussi un accès adulte ?
5. **Une recette de bout en bout** sur une base d’essai, puis l’accord de Gabriel, avant d’appliquer quoi que ce soit.

Tant que ces points ne sont pas faits, vérifiés et validés par Gabriel, la carte familiale reste en dehors du Zoo.
