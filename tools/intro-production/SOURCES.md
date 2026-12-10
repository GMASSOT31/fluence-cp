# Introduction cinématique « LE ZOO DES SAVOIRS » : sources et fabrication

Tout est fabriqué ici, sans service payant ni génération par IA. Coût : 0 €.

## Ressources utilisées

| Fichier | Origine | Licence |
|---|---|---|
| `sources/lion.jpg` | « Roaring Lion Travis Jervey.jpg », Wikimedia Commons (vignette 1920 px). Auteur d’après le titre du fichier : Travis Jervey | CC BY 2.0 : citer l’auteur (fait dans `mentions-legales.html`) |
| `sources/rugissement.flac` | extrait (29,5 s à 35,5 s) de « Lion sound effect.wav », Wikimedia Commons | CC0 |
| `polices/cinzel-latin-700-normal.woff` | Cinzel Bold, paquet npm `@fontsource/cinzel` 5.3.1 | SIL Open Font 1.1 (`polices/LICENCE-Cinzel-OFL.txt`) |

Le reste est calculé : grondement, montée, choc, cuivres, cordes, cloches (`son.py`) ; mâchoire, crinière,
caméra, lumière dorée, particules, titre en or (`montage.py`).

## Refaire les films

```
pip install numpy opencv-python-headless pillow      # + ffmpeg
sh tools/intro-production/fabriquer.sh               # écrit intro/intro-longue.*, intro-courte.*, affiche.webp
```

Puis augmenter `VERSION` dans `intro-cinematique.js` et `?v=` dans `enseignants.html`.

- Contrôler une image : `python3 -I tools/intro-production/montage.py image long 2.9 /tmp/essai.png`
- Déroulé, lumière, mâchoire : courbes de `film_long()` et `film_court()` dans `montage.py`.
  La mâchoire ne reste crédible qu’entre −7° (plus ouverte que la photo) et +9° (à demi refermée).
- Son : `long()` et `court()` de `son.py` (le rugissement part à 2,3 s, la signature à 4,05 s).
- Le titre doit rester dans les 70 % du milieu de l’image : sur un téléphone tenu droit, les bords sont coupés.

## Essais

`node tools/test_intro.js` (après `python3 tools/build_test_pages.py` et le serveur local du port 8766) : 37 vérifications.
