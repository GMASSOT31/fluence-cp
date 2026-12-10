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

## Essais

`node tools/test_intro.js` (après `python3 tools/build_test_pages.py` et le serveur local du port 8766) : 37 vérifications.
