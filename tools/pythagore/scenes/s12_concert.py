"""12 Le concert : sur la scène, le lionceau joue de la guitare et chante devant son public."""
from lib import *

def note(x, y, c, s2=1, double=False):
    o = ell(0, 0, 9, 7, c, tr="rotate(-20)") + line("M8 -2V-34", c, 3.5)
    if double: o += ell(24, -6, 9, 7, c, tr="rotate(-20 24 -6)") + line("M32 -8V-40M8 -34L32 -40M8 -27L32 -33", c, 3.5)
    else: o += path("M8 -34Q22 -30 20 -16Q16 -24 8 -26Z", c)
    return g(o, "translate(%s %s) scale(%s)" % (n(x), n(y), n(s2)))

def scene():
    d = grad("a", "#8A35C9", "#2B1B5E")
    b = rect(0, 0, 600, 600, "url(#a)")
    # faisceaux des projecteurs, paillettes
    b += poly([(84, 30), (116, 30), (300, 420), (40, 420)], "#4FD8F0", op=.2) + poly([(284, 30), (316, 30), (460, 420), (140, 420)], "#FFE27A", op=.2) + poly([(484, 30), (516, 30), (570, 420), (310, 420)], "#FF7EB6", op=.24)
    for x, y, t in semis(41, 0, 40, 600, 380, 50, 1, 8): b += circ(x, y, 2 + 3 * t, "#fff", op=.55)
    b += rect(0, 0, 600, 22, "#221642")
    for k, c in enumerate(("#FFD23F", "#FF7EB6", "#4FD8F0", "#57C06A") * 3): b += circ(25 + k * 50, 11, 5, c)
    for x, c in ((100, "#4FD8F0"), (300, "#FFE27A"), (500, "#FF7EB6")): b += poly([(x - 14, 20), (x + 14, 20), (x + 22, 46), (x - 22, 46)], "#3A2A5E") + ell(x, 46, 22, 6, c)
    # notes de musique
    for x, y, c, s2, dbl in ((190, 150, "#FFD23F", 1.2, True), (60, 130, "#FF7EB6", 1, False), (420, 120, "#4FD8F0", 1.1, False), (540, 190, "#FFD23F", 1, True), (150, 250, "#4FD8F0", .8, False), (470, 250, "#FF7EB6", .8, False), (250, 96, "#fff", .8, False), (372, 200, "#fff", .7, True), (30, 230, "#FFD23F", .7, False)):
        b += note(x, y, c, s2, dbl)
    # le plancher de la scène
    b += rect(0, 384, 600, 164, "#C98A4B") + rect(0, 384, 600, 8, "#E3AE6E")
    for k in range(1, 4): b += rect(0, 384 + k * 40, 600, 3, "#A8703A")
    for k, x in enumerate((70, 230, 390, 530, 150, 310, 470, 30, 260, 430, 580, 190)): b += rect(x, 387 + (k % 4) * 40, 3, 37, "#A8703A")
    # l'ampli
    b += rect(22, 262, 128, 186, "#2A2A3A", 12) + circ(86, 322, 38, "#4A4A5E") + circ(86, 322, 24, "#2A2A3A") + circ(86, 322, 9, "#6A6A80") + circ(86, 406, 26, "#4A4A5E") + circ(86, 406, 15, "#2A2A3A") + circ(86, 406, 6, "#6A6A80") + rect(34, 270, 30, 6, "#E8433B", 3) + circ(132, 273, 4, "#57C06A") + circ(118, 273, 4, "#FFD23F")
    b += line("M150 430Q200 470 250 420", "#2A2A3A", 4)
    # la batterie et son petit batteur
    b += line("M446 452V326M572 452V296", "#B8BCC8", 4) + ell(446, 326, 28, 7, "#FFD23F") + ell(446, 318, 28, 7, "#FFE27A") + ell(572, 296, 34, 8, "#FFD23F", tr="rotate(-10 572 296)")
    b += circ(510, 318, 25, "#FFE27A") + circ(501, 312, 3.4, "#3A2A1A") + circ(519, 312, 3.4, "#3A2A1A") + poly([(504, 320), (516, 320), (510, 329)], "#F2A03D") + path("M498 296q12 -14 24 0", "none", stroke="#F2A03D", sw=4, cap="round")
    b += line("M488 330L458 350M532 330L556 346", "#F3D9A6", 5) + circ(488, 330, 6, "#FFE27A") + circ(532, 330, 6, "#FFE27A")
    b += rect(446, 352, 44, 34, "#4FB6F0", 4) + ell(468, 352, 22, 7, "#FFF6E6") + rect(534, 350, 40, 30, "#57C06A", 4) + ell(554, 350, 20, 6, "#FFF6E6")
    b += circ(510, 408, 54, "#E8433B") + circ(510, 408, 43, "#FFF6E6") + star(510, 408, 24, "#FFD23F") + line("M470 456L460 470M550 456L560 470", "#B8BCC8", 5)
    # le micro
    b += ell(228, 438, 26, 7, "#6A6A80") + line("M228 436V322L252 300", "#B8BCC8", 5)
    # le lionceau guitariste
    guitare = line("M-20 54L12 27", "#3CC4B4", 4) + ell(-10, 62, 19, 15, "#E8433B", tr="rotate(-25 -10 62)") + ell(-10, 62, 10, 7.5, "#FFF6E6", tr="rotate(-25 -10 62)") + circ(-8, 61, 3.6, "#3A2A1A") + line("M-2 58L44 36", "#8A5A3A", 6) + rect(40, 28, 13, 10, "#3A2A1A", 2.5, tr="rotate(-25 46 33)") + line("M-16 65L46 35", "#fff", 1.2, op=.85)
    b += lion(300, 240, 2.05, hl=(280, 362), hr=(374, 318), humeur="ouvert", regard=(0, -1), queue=-1, habit=guitare, jambes="marche")
    b += ell(258, 294, 13, 10, "#3A3A4A", tr="rotate(-35 258 294)") + circ(262, 290, 5, "#B8BCC8")
    # le public
    b += rect(0, 548, 600, 52, "#1B1038")
    for k, x in enumerate((40, 118, 200, 284, 366, 446, 524, 590)):
        y = 566 + (k % 3) * 6; c = "#1B1038"
        b += circ(x, y, 27, c)
        if k % 3 == 0: b += circ(x - 20, y - 20, 10, c) + circ(x + 20, y - 20, 10, c)
        elif k % 3 == 1: b += ell(x - 10, y - 38, 7, 20, c) + ell(x + 10, y - 38, 7, 20, c)
        else: b += poly([(x - 24, y - 12), (x - 20, y - 40), (x - 4, y - 22)], c) + poly([(x + 24, y - 12), (x + 20, y - 40), (x + 4, y - 22)], c)
        gc = ("#57C06A", "#FFD23F", "#FF7EB6", "#4FD8F0")[k % 4]
        b += line("M%d %dL%d %d" % (x + 30, y + 10, x + 42, y - 30), c, 9) + line("M%d %dL%d %d" % (x + 42, y - 32, x + 46, y - 56), gc, 6)
    return svg(b, d)
