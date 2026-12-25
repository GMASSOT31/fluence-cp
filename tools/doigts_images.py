#!/usr/bin/env python3
"""Fabrique les dix images de mains de « Je reconnais un nombre sur les doigts » (img/doigts/doigts-1.png … doigts-10.png)
à partir des deux planches validées par Gabriel (tools/doigts/sources/, jamais modifiées).

    python3 -I tools/doigts_images.py            # vérifie que les images du dépôt sont bien celles que le script produit
    python3 -I tools/doigts_images.py --ecrire   # les refait
    python3 -I tools/doigts_images.py --planche fichier.png   # planche contact des dix images (contrôle à l’œil)

Règles (consigne ILLUSTRATIONS.md) : seules les mains sont gardées (ni chiffre ni cadre), fond transparent, doigts et poignets entiers,
marges égales, poignets alignés en bas. De 6 à 10 : une main pleine + le reste ; la seconde main est mise en miroir pour former une vraie
paire (pouces vers l’extérieur), sans changer les doigts levés. Aucune main n’est redessinée."""
import io, os, sys
from PIL import Image, ImageDraw
import numpy as np

ICI = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ICI, "doigts", "sources")
OUT = os.path.join(os.path.dirname(ICI), "img", "doigts")
A, B = "Planche-A-1-2-3-4-5-7.png", "Planche-B-6-8-9-10.png"
# quantité → (planche, zone approximative de la carte SANS le chiffre : x0, y0, x1, y1, nombre de mains attendu)
CARTES = {
    1: (A, (40, 36, 600, 339), 1), 2: (A, (650, 36, 1215, 339), 1),
    3: (A, (40, 446, 600, 747), 1), 4: (A, (650, 446, 1215, 747), 1),
    5: (A, (40, 858, 600, 1155), 1), 7: (A, (650, 858, 1215, 1155), 2),
    6: (B, (40, 130, 600, 462), 2), 8: (B, (650, 130, 1215, 462), 2),
    9: (B, (40, 708, 600, 1036), 2), 10: (B, (650, 708, 1215, 1036), 2),
}
MIROIR = {6: True, 7: True, 8: True, 9: True, 10: False}   # 10 : la planche montre déjà une vraie paire
ZOOM = 2            # agrandissement (Lanczos) : mains nettes sur tablette
BRUIT = 24          # écart au fond tenu pour du grain
SEUIL = 70          # écart au fond en dessous duquel un point relié au bord est du fond
H_MAIN = 620        # hauteur de l’image finale ; la main la plus haute y tient avec la marge
MARGE = 26
ECART = 34          # espace entre les deux mains


def detoure(im):
    """Fond de la carte rendu transparent : on part des bords, on s’arrête au contour sombre de la main."""
    a = np.asarray(im.convert("RGB")).astype(np.int32)
    fond = np.median(np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]]), axis=0)
    d = np.abs(a - fond).max(axis=2)
    libre = Image.fromarray(((d < SEUIL) * 255).astype(np.uint8), "L")
    cadre = Image.new("L", (libre.width + 2, libre.height + 2), 255); cadre.paste(libre, (1, 1))
    ImageDraw.floodfill(cadre, (0, 0), 128)
    dehors = np.asarray(cadre)[1:-1, 1:-1] == 128
    alpha = np.where(dehors, np.clip((d - BRUIT) * 255.0 / (SEUIL - BRUIT), 0, 255), 255.0)   # sous BRUIT : grain du fond, effacé
    f = np.clip(alpha / 255.0, 1e-3, 1)[..., None]
    rgb = np.where(dehors[..., None], np.clip(fond + (a - fond) / f, 0, 255), a)   # bord : couleur du trait, sans liseré blanc
    out = np.dstack([rgb, alpha]).astype(np.uint8)
    return Image.fromarray(out, "RGBA")


def mains(q):
    """Les mains d’une carte, de gauche à droite, chacune rognée au plus juste."""
    planche, zone, attendu = CARTES[q]
    im = detoure(Image.open(os.path.join(SRC, planche)).crop(zone))
    al = np.asarray(im)[..., 3] > 40
    # formes reliées (deux mains peuvent se chevaucher en largeur : on ne coupe pas par colonnes)
    masque = Image.fromarray((al * 255).astype(np.uint8), "L").copy(); formes = []; k = 0
    while True:
        m = np.asarray(masque); pts = np.argwhere(m == 255)
        if not len(pts): break
        k += 1; y, x = pts[0]; ImageDraw.floodfill(masque, (int(x), int(y)), k)
        f = np.asarray(masque) == k
        if f.sum() > 3000: formes.append(f)
        if k > 5000: raise SystemExit("quantité %d : trop de petites formes (fond mal détouré ?)" % q)
    if len(formes) != attendu:
        raise SystemExit("quantité %d : %d main(s) trouvée(s), %d attendue(s)" % (q, len(formes), attendu))
    src = np.asarray(im); out = []
    for f in formes:
        # bord adouci gardé : la forme élargie d’un point reprend la transparence d’origine
        g = f.copy(); g[1:] |= f[:-1]; g[:-1] |= f[1:]; g[:, 1:] |= f[:, :-1]; g[:, :-1] |= f[:, 1:]
        g2 = g.copy(); g2[1:] |= g[:-1]; g2[:-1] |= g[1:]; g2[:, 1:] |= g[:, :-1]; g2[:, :-1] |= g[:, 1:]
        autres = np.zeros_like(f)
        for h in formes:
            if h is not f: autres |= h
        garde = g2 & ~autres
        seul = src.copy(); seul[..., 3] = np.where(garde, src[..., 3], 0)
        ys, xs = np.where(seul[..., 3] > 0)
        box = (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)
        if box[1] <= 0 or box[3] >= im.height or box[0] <= 0 or box[2] >= im.width:
            raise SystemExit("quantité %d : une main touche le bord de la zone (rognée ?) %r" % (q, box))
        out.append((box[0], Image.fromarray(seul, "RGBA").crop(box)))
    out.sort(key=lambda t: t[0])
    return [t[1] for t in out]


def grand(im):
    """Agrandissement sur couleurs prémultipliées (pas de halo au bord)."""
    a = np.asarray(im).astype(np.float64); al = a[..., 3:4] / 255.0
    pre = Image.fromarray(np.dstack([a[..., :3] * al, a[..., 3]]).round().astype(np.uint8), "RGBA")
    big = np.asarray(pre.resize((im.width * ZOOM, im.height * ZOOM), Image.LANCZOS)).astype(np.float64)
    al2 = np.clip(big[..., 3:4] / 255.0, 1e-3, 1)
    return Image.fromarray(np.dstack([np.clip(big[..., :3] / al2, 0, 255), big[..., 3]]).round().astype(np.uint8), "RGBA")


def image(q, echelle):
    hs = [grand(m) for m in mains(q)]
    if len(hs) == 2 and MIROIR[q]: hs[1] = hs[1].transpose(Image.FLIP_LEFT_RIGHT)
    hs = [h.resize((round(h.width * echelle), round(h.height * echelle)), Image.LANCZOS) for h in hs]
    w = sum(h.width for h in hs) + ECART * (len(hs) - 1) + 2 * MARGE
    out = Image.new("RGBA", (w, H_MAIN), (0, 0, 0, 0)); x = MARGE
    for h in hs:
        out.alpha_composite(h, (x, H_MAIN - MARGE - h.height)); x += h.width + ECART   # poignets alignés en bas
    return out


def toutes():
    haut = max(m.height for q in CARTES for m in mains(q)) * ZOOM
    echelle = (H_MAIN - 2 * MARGE) / float(haut)
    return {q: image(q, echelle) for q in sorted(CARTES)}


def octets(im):
    """PNG à palette (256 couleurs, transparence gardée) : lisible par les anciens iPad, léger."""
    p = im.quantize(colors=256, method=Image.FASTOCTREE, dither=Image.NONE)
    buf = io.BytesIO(); p.save(buf, "PNG", optimize=True)
    return buf.getvalue()


def planche(ims, fichier, fond=(247, 245, 239)):
    pad = 24; w = sum(i.width for i in ims.values()) // 2 + 8 * pad
    rows = [[1, 2, 3, 4, 5], [6, 7, 8], [9, 10]]
    w = max(sum(ims[q].width + pad for q in r) for r in rows) + pad
    out = Image.new("RGB", (w, len(rows) * (H_MAIN + pad) + pad), fond); y = pad
    for r in rows:
        x = pad
        for q in r:
            out.paste(Image.alpha_composite(Image.new("RGBA", ims[q].size, fond + (255,)), ims[q]).convert("RGB"), (x, y)); x += ims[q].width + pad
        y += H_MAIN + pad
    out.save(fichier)


def main(argv):
    ims = toutes()
    if "--planche" in argv:
        planche(ims, argv[argv.index("--planche") + 1]); return 0
    ecart = 0
    if "--ecrire" in argv: os.makedirs(OUT, exist_ok=True)
    for q, im in ims.items():
        f = os.path.join(OUT, "doigts-%d.png" % q); data = octets(im)
        if "--ecrire" in argv:
            with open(f, "wb") as fh: fh.write(data)
            print("écrit", os.path.relpath(f), im.size, len(data), "octets")
        else:
            ok = os.path.exists(f) and open(f, "rb").read() == data
            print(("identique " if ok else "DIFFÉRENT ") + os.path.relpath(f)); ecart += 0 if ok else 1
    return 1 if ecart else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
