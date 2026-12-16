"""Boîte à dessin des scènes du puzzle de Pythagore (img/pythagore/scene-NN.svg).
Chaque scène est un carré de 600 × 600 dessiné en formes simples (aucun texte, aucune image, aucun lien) ;
le lionceau y est toujours en pied, articulé (bras, jambes, tête, humeur), aux couleurs de la mascotte (lionceau.js).
Tout est déterministe : la même scène redonne le même fichier."""
import math, random

# couleurs de la mascotte (lionceau.js) : ne pas les changer, le contrôle les cherche
TETE, CORPS, OREILLE, TOUFFE, JOUE, MUSEAU, SOURCIL, OEIL, NEZ, PATTE = "#EDB84F", "#E2A93F", "#F6C9A0", "#C98A2B", "#F4A27A", "#FFF1D0", "#8A5A1F", "#3A2A1A", "#7A4A21", "#F3C465"

def n(v):
    """nombre court : 1 décimale au plus"""
    s = ("%.1f" % v).rstrip("0").rstrip(".")
    return "0" if s in ("-0", "") else s

def _attrs(kw):
    out = ""
    for k, v in kw.items():
        if v is None: continue
        k = {"sw": "stroke-width", "cap": "stroke-linecap", "join": "stroke-linejoin", "op": "opacity", "fo": "fill-opacity", "so": "stroke-opacity", "tr": "transform", "da": "stroke-dasharray"}.get(k, k)
        out += ' %s="%s"' % (k, n(v) if isinstance(v, (int, float)) else v)
    return out

def rect(x, y, w, h, fill, rx=None, **kw): return '<rect x="%s" y="%s" width="%s" height="%s" fill="%s"%s%s/>' % (n(x), n(y), n(w), n(h), fill, (' rx="%s"' % n(rx)) if rx else "", _attrs(kw))
def circ(x, y, r, fill, **kw): return '<circle cx="%s" cy="%s" r="%s" fill="%s"%s/>' % (n(x), n(y), n(r), fill, _attrs(kw))
def ell(x, y, rx, ry, fill, **kw): return '<ellipse cx="%s" cy="%s" rx="%s" ry="%s" fill="%s"%s/>' % (n(x), n(y), n(rx), n(ry), fill, _attrs(kw))
def path(d, fill="none", **kw): return '<path d="%s" fill="%s"%s/>' % (d, fill, _attrs(kw))
def line(d, stroke, sw=3, **kw):
    """trait arrondi (d = chemin)"""
    kw.setdefault("cap", "round"); kw.setdefault("join", "round")
    return '<path d="%s" fill="none" stroke="%s" stroke-width="%s"%s/>' % (d, stroke, n(sw), _attrs(kw))
def poly(pts, fill, **kw): return '<polygon points="%s" fill="%s"%s/>' % (" ".join("%s,%s" % (n(x), n(y)) for x, y in pts), fill, _attrs(kw))
def g(content, tr=None, **kw): return '<g%s%s>%s</g>' % ((' transform="%s"' % tr) if tr else "", _attrs(kw), content)
def grad(gid, c1, c2, x2=0, y2=1):
    """dégradé linéaire (vertical par défaut) : fill="url(#gid)" """
    return '<linearGradient id="%s" x1="0" y1="0" x2="%s" y2="%s"><stop offset="0" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient>' % (gid, n(x2), n(y2), c1, c2)
def radial(gid, c1, c2, cx=.5, cy=.5, r=.6):
    return '<radialGradient id="%s" cx="%s" cy="%s" r="%s"><stop offset="0" stop-color="%s"/><stop offset="1" stop-color="%s"/></radialGradient>' % (gid, n(cx), n(cy), n(r), c1, c2)
def svg(body, defs=""):
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600">' + ("<defs>%s</defs>" % defs if defs else "") + body + "</svg>\n"

def rnd(seed): return random.Random(seed)
def semis(seed, x0, y0, x1, y1, pas=50, k=1, marge=6):
    """points semés régulièrement mais au hasard : k points par carreau de `pas` (chaque case du puzzle reçoit ainsi un détail)"""
    r = rnd(seed); out = []
    y = y0
    while y < y1:
        x = x0
        while x < x1:
            for _ in range(k): out.append((r.uniform(x + marge, min(x1, x + pas) - marge), r.uniform(y + marge, min(y1, y + pas) - marge), r.random()))
            x += pas
        y += pas
    return out
def points(pts, fill, d=4, **kw):
    """semis de points ronds en un seul élément (léger) : pts = [(x, y), …], d = diamètre"""
    return line("".join("M%sh0" % ("%s %s" % (n(x), n(y))) for x, y in pts), fill, d, **kw)
def star(x, y, r, fill, k=0.45, pts=5, rot=-90, **kw):
    p = []
    for i in range(pts * 2):
        a = math.radians(rot + i * 180.0 / pts); rr = r if i % 2 == 0 else r * k
        p.append((x + rr * math.cos(a), y + rr * math.sin(a)))
    return poly(p, fill, **kw)
def cloud(x, y, s=1, fill="#fff", **kw):
    return g(ell(0, 0, 34, 16, fill) + circ(-16, -10, 15, fill) + circ(4, -16, 19, fill) + circ(22, -6, 13, fill), "translate(%s %s) scale(%s)" % (n(x), n(y), n(s)), **kw)
def flower(x, y, r, petal, heart="#FFD54A", k=5):
    out = ""
    for i in range(k):
        a = math.radians(-90 + i * 360.0 / k); out += circ(x + r * math.cos(a), y + r * math.sin(a), r * .62, petal)
    return out + circ(x, y, r * .55, heart)
def leaf(x, y, L, W, angle, fill, vein=None):
    """feuille pointue partant de (x, y), longueur L, largeur W, tournée de angle degrés (0 = vers la droite)"""
    d = "M0 0 C%s %s %s %s %s 0 C%s %s %s %s 0 0Z" % (n(L * .3), n(-W), n(L * .75), n(-W * .8), n(L), n(L * .75), n(W * .8), n(L * .3), n(W))
    out = path(d, fill)
    if vein: out += line("M%s 0 L%s 0" % (n(L * .08), n(L * .86)), vein, max(1.5, W * .09))
    return g(out, "translate(%s %s) rotate(%s)" % (n(x), n(y), n(angle)))
def heart(x, y, s, fill, **kw):
    return path("M0 %s C%s %s %s %s 0 %s C%s %s %s %s 0 %sZ" % (n(s * .8), n(-s * 1.3), n(-s * .2), n(-s * .6), n(-s * 1.1), n(-s * .3), n(s * .6), n(-s * 1.1), n(s * 1.3), n(-s * .2), n(s * .8)), fill, tr="translate(%s %s)" % (n(x), n(y)), **kw)

# ----------------------------------------------------------------------------------------------------------------
# Le lionceau en pied. Repère local : centre de la tête en (0, 0), rayon de la tête 26, pieds vers y = 82 ; s = échelle.
# x, y = position du centre de la tête dans la scène. flip = regarde / agit vers la gauche (miroir).
# mains : hl, hr = points de la scène (x, y) où poser la main gauche / droite (None = bras le long du corps).
#   « gauche » et « droite » sont celles de l'image (hl = main du côté gauche de l'image), quel que soit flip.
# jambes : "debout", "assis", "marche", "genoux", "saut" ou ((xg, yg), (xd, yd)) = pieds en repère local.
# humeur : "sourire", "ouvert" (bouche ouverte, joyeux), "oh", "clin", "ravi" (yeux fermés), "langue" (appliqué).
# regard = (dx, dy) : petit décalage du visage (−3 … 3) pour tourner la tête ; penche = angle de la tête.
# queue : 1 = à droite de l'image, −1 = à gauche, 0 = cachée. corps_angle : penche tout le corps (pas la tête en plus).
# dessus / dessous : dessins ajoutés dans le repère de la tête (chapeau, lunettes…) au-dessus / au-dessous d'elle.
# Renvoie le dessin ; lion_pt(...) donne un point de la scène à partir d'un point du repère local.
def lion_pt(x, y, s, lx, ly, flip=False, corps_angle=0):
    if flip: lx = -lx
    if corps_angle:
        a = math.radians(corps_angle); py = 46  # pivot : milieu du corps
        dx, dy = lx, ly - py; lx, ly = dx * math.cos(a) - dy * math.sin(a), py + dx * math.sin(a) + dy * math.cos(a)
    return (x + s * lx, y + s * ly)

def _pied(x, y, a=0):
    return g(ell(0, 0, 10, 6.3, PATTE) + line("M-4 -1V3.6M0 -1.5V4M4 -1V3.6", TOUFFE, 1.5), "translate(%s %s) rotate(%s)" % (n(x), n(y), n(a)))

def lion(x, y, s=2, flip=False, hl=None, hr=None, jambes="debout", humeur="sourire", regard=(0, 0), penche=0, queue=1, corps_angle=0, dessus="", dessous="", bras_derriere="", manche=None, ventre=True, habit=""):
    def loc(p):  # point de la scène -> repère local (avant miroir et angle du corps)
        lx, ly = (p[0] - x) / s, (p[1] - y) / s
        if corps_angle:
            a = math.radians(-corps_angle); dx, dy = lx, ly - 46; lx, ly = dx * math.cos(a) - dy * math.sin(a), 46 + dx * math.sin(a) + dy * math.cos(a)
        return (-lx if flip else lx, ly)
    hands = [hl, hr]
    if flip: hands = [hr, hl]
    L = loc(hands[0]) if hands[0] else (-21, 52)
    R = loc(hands[1]) if hands[1] else (21, 52)
    if isinstance(jambes, str):
        feet = {"debout": ((-10, 79), (10, 79), 0, 0), "assis": ((-17, 71), (17, 71), -18, 18), "marche": ((-15, 78), (13, 80), -10, 6), "genoux": ((-16, 76), (15, 77), -12, 14), "saut": ((-14, 73), (14, 73), -24, 24)}[jambes]
    else:
        feet = (jambes[0], jambes[1], 0, 0)
    out = ""
    if queue:
        q = queue
        out += line("M%s 60 C%s 66 %s 44 %s 30" % (n(12 * q), n(40 * q), n(48 * q), n(38 * q)), CORPS, 6) + circ(38 * q, 27, 7.2, TOUFFE) + circ(34 * q, 22, 4.6, TOUFFE)
    col_bras = manche or CORPS
    def bras(sh, h, cote):
        mx, my = (sh[0] + h[0]) / 2, (sh[1] + h[1]) / 2; dx, dy = h[0] - sh[0], h[1] - sh[1]; d = math.hypot(dx, dy) or 1
        k = max(0, 30 - d) * .45 + 3   # coude : plus le bras est replié, plus il sort
        cx, cy = mx - dy / d * k * cote * -1, my + abs(dx) / d * k + (2 if d < 26 else 0)
        d2 = "M%s %s Q%s %s %s %s" % (n(sh[0]), n(sh[1]), n(cx), n(cy), n(h[0]), n(h[1]))
        return line(d2, "#C98F2E", 11.6) + line(d2, col_bras, 9.5) + circ(h[0], h[1], 6.6, PATTE)   # contour plus sombre : le bras se lit devant le corps
    arms = bras((-14, 33), L, -1) + bras((14, 33), R, 1)
    if bras_derriere: out += arms if bras_derriere == "tout" else bras((-14, 33), L, -1) if bras_derriere == "g" else bras((14, 33), R, 1)
    # jambes puis corps
    for i, (fx, fy) in enumerate(feet[:2]):
        hx = -8.5 if i == 0 else 8.5
        out += line("M%s 62L%s %s" % (n(hx), n(fx * .82), n(fy - 4)), CORPS, 11)
    out += ell(0, 46, 19, 23, CORPS)
    if ventre: out += ell(0, 49, 11.5, 15, MUSEAU)
    out += habit
    out += _pied(feet[0][0], feet[0][1], feet[2]) + _pied(feet[1][0], feet[1][1], feet[3])
    if bras_derriere != "tout": out += arms if not bras_derriere else bras((14, 33), R, 1) if bras_derriere == "g" else bras((-14, 33), L, -1)
    # tête
    dx, dy = regard
    h = dessous
    h += circ(-22, -21, 10.5, CORPS) + circ(-22, -20, 5.5, OREILLE) + circ(22, -21, 10.5, CORPS) + circ(22, -20, 5.5, OREILLE)
    h += circ(0, 0, 26, TETE)
    h += circ(-6.5 + dx * .4, -24, 5, TOUFFE) + circ(6.5 + dx * .4, -24, 5, TOUFFE) + circ(dx * .4, -27.5, 5.6, TOUFFE)
    f = circ(-19, 8, 4.2, JOUE, op=.55) + circ(19, 8, 4.2, JOUE, op=.55) + ell(0, 10, 15, 11, MUSEAU)
    f += line("M-17 -10.5L-7 -12.5M7 -12.5L17 -10.5", SOURCIL, 2.6)
    def oeil(ex, ferme):
        if ferme: return line("M%s -2.5Q%s -8 %s -2.5" % (n(ex - 4), n(ex), n(ex + 4)), OEIL, 2.6)
        return ell(ex, -3.5, 3.7, 4.5, OEIL) + circ(ex + 1.2 + dx * .3, -5 + dy * .3, 1.2, "#fff")
    f += oeil(-11, humeur == "ravi") + oeil(11, humeur in ("ravi", "clin"))
    f += path("M-3.8 3.5Q0 1.8 3.8 3.5Q2.5 7.6 0 7.8Q-2.5 7.6 -3.8 3.5Z", NEZ)
    if humeur in ("ouvert", "ravi"): f += path("M-6.5 11.5Q0 13.5 6.5 11.5Q5.5 20 0 20.3Q-5.5 20 -6.5 11.5Z", "#7A3B2E") + ell(0, 17.6, 3.2, 2.1, "#F08A8A")
    elif humeur == "oh": f += ell(0, 15.2, 3.3, 3.9, "#7A3B2E")
    elif humeur == "langue": f += line("M-7 12Q0 18.5 7 12", NEZ, 2.2) + ell(4.6, 16.2, 2.9, 2.5, "#F08A8A")
    else: f += line("M-7 12Q0 19.5 7 12", NEZ, 2.2)
    h += g(f, "translate(%s %s)" % (n(dx), n(dy))) if (dx or dy) else f
    h += dessus
    out += g(h, "rotate(%s 0 12)" % n(penche)) if penche else h
    tr = "translate(%s %s) scale(%s%s)" % (n(x), n(y), n(-s if flip else s), (" " + n(s)) if flip else "")
    if corps_angle: tr += " rotate(%s 0 46)" % n(corps_angle)
    return g(out, tr)
