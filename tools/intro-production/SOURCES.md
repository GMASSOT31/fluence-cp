# Introduction cinématique « LE ZOO DES SAVOIRS » : sources et fabrication

Version 2 (10/12/2026) : Gabriel a trouvé la première version (une photo animée) « un peu bof » ; le lion est maintenant
une vidéo créée par IA. Le son, le titre et le montage restent fabriqués ici. Coût total : 0,95 $ (deux essais).

## Ressources utilisées

| Fichier | Origine | Licence |
|---|---|---|
| `sources/lion.mp4` | vidéo créée par IA sur Replicate, modèle `google/veo-3.1-fast`, 6 s, 1080p, sans son (0,60 $), réduite à 1280 × 720. Demande : gros plan d’un lion mâle de face sortant du noir, contre-jour doré, poussière d’or, regarde l’objectif puis rugit. Un essai `kwaivgi/kling-v2.5-turbo-pro` (0,35 $) n’a pas été retenu | créée pour le projet ; mention « créé par IA » dans `mentions-legales.html` |
| `sources/rugissement.flac` | extrait (29,5 s à 35,5 s) de « Lion sound effect.wav », Wikimedia Commons | CC0 |
| `polices/cinzel-latin-700-normal.woff` | Cinzel Bold, paquet npm `@fontsource/cinzel` 5.3.1 | SIL Open Font 1.1 (`polices/LICENCE-Cinzel-OFL.txt`) |

Le reste est calculé : grondement, montée, choc, cuivres, cordes, cloches (`son.py`) ; recalage de la vidéo sur le son,
sortie du noir, caméra, étalonnage noir et or, poussière dorée, titre en or (`montage.py`).

## Refaire les films

```
pip install numpy opencv-python-headless pillow      # + ffmpeg
sh tools/intro-production/fabriquer.sh               # écrit intro/intro-longue.*, intro-courte.*, affiche.webp
```

Puis augmenter `VERSION` dans `intro-cinematique.js` et `?v=` dans `enseignants.html`.

- Contrôler une image : `python3 -I tools/intro-production/montage.py image long 2.9 /tmp/essai.png`
- Déroulé, lumière : courbes de `film_long()` et `film_court()` dans `montage.py` ; `temps` dit quel instant de la vidéo
  du lion est montré à chaque instant du film (le rugissement doit tomber sur le son, à 2,3 s).
- Poids : les réglages de compression sont à la fin de `fabriquer.sh` (long < 3 Mo, court < 800 Ko).
- Son : `long()` et `court()` de `son.py` (le rugissement part à 2,3 s, la signature à 4,05 s).
- Le titre doit rester dans les 70 % du milieu de l’image : sur un téléphone tenu droit, les bords sont coupés.

## V2 à l’essai (10/12/2026, admin seulement, jamais jouée à la connexion)

Demande de Gabriel : dans la version en ligne, vers 2,5 s le museau et les yeux montent ensemble, vers 4 s la tête
redescend d’un bloc. Un seul essai de plus (0,60 $ ; total 1,55 $) : même modèle `google/veo-3.1-fast`, 6 s, 1080p, sans son,
avec la première image du lion (`sources/lion-v2-depart.jpg`) comme image de départ **et** d’arrivée ; demande et réglages
exacts dans `sources/lion-v2-reglages.json` ; résultat `sources/lion-v2.mp4`.

- `film_v2()` de `montage.py` : caméra fixe, aucun zoom, vidéo à vitesse réelle, 5 s, titre posé à 3,85 s.
- `v2()` de `son.py` : le plus fort du rugissement tombe sur la gueule grande ouverte (2,03 s).
- Fabrication : `python3 -I montage.py v2 v2.mkv`, son par `son.v2()`, encodage comme dans `fabriquer.sh` (crf 27) → `intro/intro-v2.mp4`.
- Mesure (points suivis d’image en image, en % de la hauteur) : épaules 0,9 % (9,5 % avant), retour exact à la pose de départ,
  mais les yeux montent encore de 30 % au plus fort (28 % avant) : la tête bascule trop en arrière. `comparaison-v1-v2.png`.

## Essais

`node tools/test_intro.js` (après `python3 tools/build_test_pages.py` et le serveur local du port 8766) : 37 vérifications.

## Intégration à la connexion (10/12/2026)

`intro-v2.mp4` est joué tel quel par `intro-cinematique.js` (v4) : une fois par compte et par version, muet au départ,
fondu de 350 ms à 4,65 s de lecture, voile retiré à la fin. Aucune nouvelle fabrication ni dépense pour cette étape.
Les fichiers `intro-longue.*`, `intro-courte.*` et `affiche.webp` ne sont plus utilisés par le lecteur (gardés pour mémoire).
