"""Icônes d’installation « Zoo des savoirs » (17/12/2026) : le hibou violet et or d’origine, sans le texte « Zoo de Lecture ».
Le texte est retiré en recomposant l’image : fond violet refait à partir des marges de l’original (dégradé lissé + halo),
hibou, livre, étoiles et lettres repris tels quels avec un bord progressif, puis recentrés.
Usage (depuis la racine du dépôt) : python3 -I tools/icones/fabriquer_icones.py tools/icones/source-hibou-avec-texte-512.png img
Tailles : icon-512 et icon-192 (contenu 90 %), icon-maskable-512 (70 %, dans la zone sûre de 80 %), apple-touch-icon 180 (84 %, plein cadre, sans transparence)."""
import sys
from PIL import Image, ImageDraw, ImageFilter, ImageChops
SRC, D = sys.argv[1], sys.argv[2].rstrip('/') + '/'
src = Image.open(SRC).convert('RGB')
W = 512
# 1) couleur de fond par ligne, lue sur les marges (hors bordure arrondie), puis lissée
rows = []
for y in range(W):
    px = [src.getpixel((x, y)) for x in list(range(22, 44)) + list(range(468, 490))]
    rows.append(tuple(sum(p[i] for p in px) / len(px) for i in range(3)))
LO, HI = 34, 356                       # au-dessus : bordure ; au-dessous : zone du texte
smooth = []
for y in range(W):
    a, b = max(LO, y - 40), min(HI, y + 40)
    if a > b: a = b = max(LO, min(HI, y))
    seg = rows[a:b + 1]
    smooth.append(tuple(sum(p[i] for p in seg) / len(seg) for i in range(3)))
def row(y):
    return smooth[int(max(LO, min(HI, y)))]
# 2) fond plein cadre : dégradé vertical + halo doux au centre (comme l'original)
def background(size, top_shift):
    bg = Image.new('RGB', (size, size))
    d = bg.load()
    for y in range(size):
        sy = LO + (y / (size - 1)) * (HI - LO)
        c = row(sy)
        for x in range(size):
            d[x, y] = tuple(int(v) for v in c)
    glow = Image.new('L', (size, size), 0)
    g = ImageDraw.Draw(glow)
    r = int(size * .36)
    cx, cy = size // 2, int(size * .40)
    g.ellipse((cx - r, cy - r, cx + r, cy + r), fill=70)
    glow = glow.filter(ImageFilter.GaussianBlur(size * .12))
    light = Image.new('RGB', (size, size), (150, 80, 205))
    return Image.composite(light, bg, glow)
# 3) le hibou et le livre, découpés avec un bord progressif
box = (44, 14, 468, 372)                    # étoiles, lettres, hibou, livre (sans le texte)
piece = src.crop(box)
pw, ph = piece.size
mask = Image.new('L', piece.size, 0)
ImageDraw.Draw(mask).rounded_rectangle((14, 6, pw - 14, ph - 8), radius=60, fill=255)
mask = mask.filter(ImageFilter.GaussianBlur(10))
def make(size, fill):
    bg = background(W, 0)
    scale = fill * W / max(pw, ph)
    nw, nh = int(pw * scale), int(ph * scale)
    p = piece.resize((nw, nh), Image.LANCZOS); m = mask.resize((nw, nh), Image.LANCZOS)
    x, y = (W - nw) // 2, (W - nh) // 2 + int(W * .01)
    bg.paste(p, (x, y), m)
    return bg.resize((size, size), Image.LANCZOS) if size != W else bg
make(512, .90).save(D + 'icon-512.png', optimize=True)
make(192, .90).save(D + 'icon-192.png', optimize=True)
make(512, .70).save(D + 'icon-maskable-512.png', optimize=True)
make(180, .84).save(D + 'apple-touch-icon.png', optimize=True)
