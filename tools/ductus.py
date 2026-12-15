#!/usr/bin/env python3
"""Fabrique les tracés de « Je trace la lettre » (Ductus) et les contrôle.

  python3 -I tools/ductus.py             contrôle seulement (code de sortie 1 si un tracé est incomplet)
  python3 -I tools/ductus.py --ecrire    + écrit ductus-data.js et la planche docs/ductus/planche.png

Forme : ligne médiane des glyphes de la police cursive officielle Marelle (fonts/marelle, licence OFL).
Geste (départ, ordre, sens) : tools/ductus/lettres.json (points de passage, modifiables).
Pour chaque trait, le chemin suit la ligne médiane d'un point de passage au suivant (plus court chemin).
Contrôles : tout point de passage est à moins de 0,2 corps du trait de la police ; le geste recouvre au moins 97 % de la lettre.
Dépendances (fabrication seulement) : fonttools, brotli, pillow, numpy, scikit-image."""
import sys, os, json, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "ductus"))
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from skimage.graph import route_through_array
from scipy import ndimage
import squelette as SQ

ROOT = SQ.ROOT
SRC = os.path.join(ROOT, "tools", "ductus", "lettres.json")
ACCROCHE_MAX = 0.2      # un point de passage plus loin du trait = erreur de saisie
COUVERT_MIN = 0.97

def chemin(sk, cout, a, b):
    idx, _ = route_through_array(cout, a, b, fully_connected=True, geometric=True)
    return idx

def accroche(pts_sk, x, y):
    col, lig = SQ.vers_pixels(x, y)
    d = (pts_sk[:, 0] - lig) ** 2 + (pts_sk[:, 1] - col) ** 2
    i = int(d.argmin())
    return (int(pts_sk[i, 0]), int(pts_sk[i, 1])), math.sqrt(d[i]) / SQ.PX

def lisse(pts, n=9):
    """Moyenne glissante (les bouts ne bougent pas) : gomme les petits crochets de la ligne médiane aux croisements."""
    P = np.array(pts, dtype=float); out = P.copy(); h = n // 2
    for i in range(1, len(P) - 1):
        k = min(h, i, len(P) - 1 - i)
        out[i] = P[i - k:i + k + 1].mean(axis=0)
    return out

def rdp(P, eps):
    if len(P) < 3: return P
    a, b = P[0], P[-1]; ab = b - a; n = np.hypot(*ab)
    d = np.hypot(*(P - a).T) if n == 0 else np.abs(ab[0] * (P[:, 1] - a[1]) - ab[1] * (P[:, 0] - a[0])) / n
    i = int(d.argmax())
    if d[i] <= eps: return np.array([a, b])
    return np.vstack([rdp(P[:i + 1], eps)[:-1], rdp(P[i:], eps)])

def lettre(ch, spec):
    sk = SQ.squelette(ch); ink = SQ.encre(ch)
    # composantes de la ligne médiane ; le point du i / j (toute petite tache) n'est pas un trait à suivre
    lab, n = ndimage.label(sk, structure=np.ones((3, 3)))
    cout = np.where(sk, 1.0, 1e6)
    pts_sk = np.argwhere(sk)
    fautes = []; traits = []; passe = np.zeros(sk.shape, bool)
    for t in spec["traits"]:
        pix = []
        ancres = []
        for (x, y) in t:
            p, d = accroche(pts_sk, x, y)
            if d > ACCROCHE_MAX: fautes.append("point de passage %s à %.2f corps du trait" % ([x, y], d))
            ancres.append(p)
        for a, b in zip(ancres, ancres[1:]):
            if lab[a] != lab[b]: fautes.append("deux points de passage sur deux morceaux séparés : %s %s" % (a, b)); continue
            seg = chemin(sk, cout, a, b)
            pix += seg if not pix else seg[1:]
        if len(pix) < 2: fautes.append("trait vide"); continue
        for (r, c) in pix: passe[r, c] = True
        P = lisse([SQ.vers_unites(c, r) for (r, c) in pix])
        P = rdp(P, 0.008)
        traits.append([[round(float(x), 3), round(float(y), 3)] for x, y in P])
    # couverture : part de la ligne médiane de la police suivie par le geste (hors point du i / j)
    gros = np.zeros(sk.shape, bool)
    for k in range(1, n + 1):
        if (lab == k).sum() > 0.25 * SQ.PX: gros |= (lab == k)
    pres = ndimage.binary_dilation(passe, iterations=3)
    couvert = float((gros & pres).sum()) / max(1, gros.sum())
    if couvert < COUVERT_MIN: fautes.append("le geste ne recouvre que %d %% de la lettre" % round(couvert * 100))
    out = {"w": round(SQ.avance(ch), 3), "t": traits}
    if spec.get("point"):
        # centre du point : centre de la tache d'encre la plus proche
        labi, ni = ndimage.label(ink)
        col, lig = SQ.vers_pixels(*spec["point"])
        cs = ndimage.center_of_mass(ink, labi, range(1, ni + 1))
        c = min(cs, key=lambda c: (c[0] - lig) ** 2 + (c[1] - col) ** 2)
        x, y = SQ.vers_unites(c[1], c[0])
        if math.hypot(x - spec["point"][0], y - spec["point"][1]) > ACCROCHE_MAX: fautes.append("point introuvable")
        out["p"] = [round(x, 3), round(y, 3)]
    if spec.get("valide"): out["ok"] = 1
    return out, couvert, fautes

def planche(data, chemin_png):
    """Planche de contrôle : glyphe officiel en gris, geste par-dessus (départ vert, flèches, numéro des traits)."""
    S = 1.0; cols = 7; cw = int(3.2 * SQ.PX); chh = int((SQ.HAUT + SQ.BAS) * SQ.PX)
    noms = list(data.keys()); rows = (len(noms) + cols - 1) // cols
    im = Image.new("RGB", (cols * cw, rows * chh), "white"); d = ImageDraw.Draw(im)
    try: ft = ImageFont.truetype("DejaVuSans-Bold.ttf", 26)
    except Exception: ft = ImageFont.load_default()
    coul = [(214, 40, 40), (30, 90, 220), (150, 60, 200)]
    for i, ch in enumerate(noms):
        ox, oy = (i % cols) * cw, (i // cols) * chh
        ink = SQ.encre(ch)
        g = Image.fromarray(np.where(ink, 205, 255).astype("uint8")).convert("RGB")
        im.paste(g.crop((0, 0, min(cw, g.width), chh)), (ox, oy))
        for k in range(-2, 4):
            y = oy + SQ.vers_pixels(0, k)[1]
            d.line([(ox, y), (ox + cw, y)], fill=(230, 120, 120) if k == 0 else (150, 180, 240), width=2 if k in (0, 1) else 1)
        for n, t in enumerate(data[ch]["t"]):
            P = [(ox + SQ.vers_pixels(x, y)[0], oy + SQ.vers_pixels(x, y)[1]) for x, y in t]
            c = coul[n % 3]
            d.line(P, fill=c, width=4)
            # flèches tous les ~0,45 corps
            acc = 0; pas = 0.45 * SQ.PX; nxt = pas * 0.5
            for a, b in zip(P, P[1:]):
                L = math.hypot(b[0] - a[0], b[1] - a[1])
                while L > 0 and acc + L >= nxt:
                    u = (nxt - acc) / L; x = a[0] + (b[0] - a[0]) * u; y = a[1] + (b[1] - a[1]) * u
                    ang = math.atan2(b[1] - a[1], b[0] - a[0])
                    d.polygon([(x + 13 * math.cos(ang), y + 13 * math.sin(ang)), (x + 9 * math.cos(ang + 2.5), y + 9 * math.sin(ang + 2.5)), (x + 9 * math.cos(ang - 2.5), y + 9 * math.sin(ang - 2.5))], fill=c)
                    nxt += pas
                acc += L
            d.ellipse([P[0][0] - 11, P[0][1] - 11, P[0][0] + 11, P[0][1] + 11], fill=(20, 160, 60), outline="white", width=2)
            d.text((P[0][0] - 34, P[0][1] - 34), str(n + 1), fill=c, font=ft)
        if data[ch].get("p"):
            x, y = SQ.vers_pixels(*data[ch]["p"]); d.ellipse([ox + x - 9, oy + y - 9, ox + x + 9, oy + y + 9], outline=(20, 160, 60), width=4)
        d.text((ox + 10, oy + 8), ch + ("  ✓" if data[ch].get("ok") else ""), fill=(0, 0, 0), font=ft)
    im = im.resize((im.width // 2, im.height // 2), Image.LANCZOS)
    os.makedirs(os.path.dirname(chemin_png), exist_ok=True); im.save(chemin_png, optimize=True)

def main():
    src = json.load(open(SRC, encoding="utf-8"))["lettres"]
    data = {}; ko = 0
    for ch, spec in src.items():
        out, couvert, fautes = lettre(ch, spec)
        data[ch] = out
        print("%s  %d trait%s  %3d %% de la lettre  %s" % (ch, len(out["t"]), "s" if len(out["t"]) > 1 else " ", round(couvert * 100), "OK" if not fautes else "ERREUR : " + " ; ".join(fautes)))
        ko += len(fautes)
    if "--ecrire" in sys.argv:
        ep = round(SQ.epaisseur("l"), 3)
        js = ("/* Tracés de « Je trace la lettre » (Ductus). FICHIER FABRIQUÉ par  python3 -I tools/ductus.py --ecrire  : ne pas le modifier à la main.\n"
              "   Forme = ligne médiane de la police cursive officielle Marelle (fonts/marelle, OFL) ; geste (départ, ordre, sens) = tools/ductus/lettres.json.\n"
              "   Unités : 1 = hauteur du corps (un interligne Seyès), y vers le haut depuis la ligne d'écriture. w = largeur, t = traits dans l'ordre\n"
              "   (points dans le sens du geste), p = point du i / j, ok = geste contrôlé par Gabriel. */\n"
              "window.ZooDuctusData = " + json.dumps({"v": 1, "ep": ep, "letters": data}, ensure_ascii=False, separators=(",", ":")) + ";\n")
        open(os.path.join(ROOT, "ductus-data.js"), "w", encoding="utf-8").write(js)
        planche(data, os.path.join(ROOT, "docs", "ductus", "planche.png"))
        print("ductus-data.js et docs/ductus/planche.png écrits (%d lettres)." % len(data))
    if ko: sys.exit(1)

if __name__ == "__main__": main()
