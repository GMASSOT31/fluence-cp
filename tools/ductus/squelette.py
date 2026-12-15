"""Outil commun : squelette (ligne médiane) d'un glyphe de la police cursive officielle Marelle.
Unités : 1 = hauteur du corps de la lettre (un interligne Seyès) ; x vers la droite depuis l'origine du glyphe,
y vers le HAUT depuis la ligne d'écriture. Dépendances de fabrication seulement : fonttools, brotli, pillow, numpy, scikit-image."""
import os, io
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from fontTools.ttLib import TTFont
from skimage.morphology import skeletonize

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
POLICE = os.path.join(ROOT, "fonts", "marelle", "MarelleBaton.woff2")
PX = 160            # pixels pour une hauteur de corps
HAUT, BAS, MARGE = 3.3, 2.3, 0.4   # zone dessinée, en corps, au-dessus / au-dessous de la ligne ; marge à gauche

_cache = {}
def police():
    if "f" not in _cache:
        f = TTFont(POLICE); f.flavor = None
        buf = io.BytesIO(); f.save(buf); buf.seek(0)
        xh = f["OS/2"].sxHeight; upm = f["head"].unitsPerEm
        _cache["f"] = (f, ImageFont.truetype(buf, int(round(PX * upm / xh))), xh)
    return _cache["f"]

def avance(ch):
    f, ft, xh = police()
    return f["hmtx"][f.getBestCmap()[ord(ch)]][0] / xh

def encre(ch):
    """Image booléenne du glyphe ; pixel (colonne, ligne) -> unités par vers_unites."""
    f, ft, xh = police()
    w = int((avance(ch) + 2 * MARGE) * PX) + 2; h = int((HAUT + BAS) * PX)
    im = Image.new("L", (w, h), 0)
    ImageDraw.Draw(im).text((MARGE * PX, HAUT * PX), ch, font=ft, fill=255, anchor="ls")
    return np.array(im) > 127

def vers_unites(col, lig): return ((col / PX) - MARGE, HAUT - (lig / PX))
def vers_pixels(x, y): return ((x + MARGE) * PX, (HAUT - y) * PX)

def squelette(ch):
    return skeletonize(encre(ch))

def epaisseur(ch):
    """Épaisseur du trait (en corps) : la police est à trait constant."""
    ink = encre(ch); sk = squelette(ch)
    return float(ink.sum()) / max(1, sk.sum()) / PX
