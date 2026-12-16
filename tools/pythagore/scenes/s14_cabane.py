"""14 La cabane dans l'arbre : le lionceau grimpe à l'échelle de corde vers sa cabane perchée."""
from lib import *

def scene():
    d = grad("a", "#93D8F4", "#E3F6FD")
    b = rect(0, 0, 600, 600, "url(#a)")
    for k in range(6):   # rayons du soleil
        a1, a2 = math.radians(24 + k * 20), math.radians(33 + k * 20)
        b += poly([(0, 0), (800 * math.cos(a1), 800 * math.sin(a1)), (800 * math.cos(a2), 800 * math.sin(a2))], "#fff", op=.3)
    b += circ(0, 0, 76, "#FFE27A") + circ(0, 0, 54, "#FFD23F") + cloud(84, 150, .8) + cloud(46, 300, .6, op=.9) + cloud(110, 40, .5, op=.9) + cloud(66, 420, .6, op=.9)
    b += line("M40 96q7 -8 14 0q7 -8 14 0M20 210q6 -7 12 0q6 -7 12 0M90 240q6 -7 12 0q6 -7 12 0M30 372q6 -7 12 0q6 -7 12 0", "#3A4A6B", 3)
    # collines, pré
    b += path("M0 470Q120 430 260 462T600 440V600H0Z", "#A6DC84") + path("M0 524Q200 494 400 520T600 508V600H0Z", "#6CC06A")
    pre = semis(61, 0, 470, 600, 600, 50, 1, 8)
    b += line("".join("M%s %sl-4 -9m4 9v-11m0 11l4 -9" % (n(x), n(y)) for x, y, t in pre if t <= .6), "#3FAE5A", 2.5)
    for x, y, t in pre:
        if t > .6: b += flower(x, y, 5 + 2 * t, ("#FF7EB6", "#fff", "#FFD23F", "#8E6BE0")[int(t * 10) % 4])
    # le feuillage (derrière la cabane), les pommes
    for x, y, r, c in ((430, 70, 150, "#3FAE5A"), (270, 60, 110, "#3FAE5A"), (560, 150, 110, "#3FAE5A"), (180, 110, 70, "#3FAE5A"), (330, 20, 90, "#57C06A"), (500, 30, 90, "#57C06A"), (220, 60, 56, "#57C06A"), (590, 90, 60, "#57C06A"), (300, 150, 60, "#2E8F4A"), (570, 220, 50, "#2E8F4A")): b += circ(x, y, r, c)
    arbre = semis(62, 150, 0, 600, 230, 50, 1, 9)
    b += points([(x, y) for x, y, t in arbre if t <= .5], "#8FD98A", 9) + points([(x + 7, y + 4) for x, y, t in arbre if t <= .5], "#8FD98A", 6)
    b += line("".join("M%s %sl2 -7" % (n(x), n(y - 5)) for x, y, t in arbre if t > .5), "#8A5A3A", 2) + points([(x, y) for x, y, t in arbre if t > .5], "#E8433B", 14)
    # le tronc et ses branches
    b += path("M372 600Q398 430 388 250H474Q464 430 506 600Z", "#8A5A3A") + line("M410 320Q416 400 404 470M450 300Q446 420 462 520M430 440Q434 500 426 560", "#6E4526", 4)
    b += line("M400 340L250 262M462 340L570 262", "#8A5A3A", 16) + ell(432, 392, 15, 20, "#3A2A1A") + circ(427, 388, 3, "#FFE27A") + circ(437, 388, 3, "#FFE27A")
    # la cabane
    b += rect(326, 100, 212, 152, "#D9A066", 6)
    for k in range(1, 5): b += line("M326 %dH538" % (100 + k * 30), "#B9803F", 2.5)
    b += poly([(304, 108), (432, 28), (560, 108)], "#E8433B") + line("M304 108L432 28L560 108", "#C7342D", 8) + line("M352 84h160M392 58h80", "#C7342D", 3)
    b += rect(346, 160, 60, 92, "#A8703A", 6) + circ(394, 208, 4, "#FFD23F") + circ(476, 170, 30, "#BFE8FF") + circ(476, 170, 30, "none", stroke="#8A5A3A", sw=7) + line("M476 140V200M446 170H506", "#8A5A3A", 4)
    b += line("M432 28V-4", "#8A5A3A", 4) + poly([(432, -4), (470, 6), (432, 18)], "#FFD23F")
    for k, c in enumerate(("#FF7EB6", "#4FB6F0", "#FFD23F", "#57C06A", "#8E6BE0", "#F2A03D")): x = 336 + k * 36; b += poly([(x, 112), (x + 22, 112), (x + 11, 132)], c)
    # la plateforme, la balançoire
    b += rect(96, 250, 484, 18, "#A8703A", 6) + line("M96 259H580", "#8A5A3A", 2.5) + line("M300 250V206M560 250V206M300 208H326M538 208H560M300 228H326M538 228H560", "#C98A4B", 6)
    b += line("M548 268V424", "#E9C48A", 5) + circ(548, 452, 28, "none", stroke="#3A3A4A", sw=13) + circ(548, 452, 28, "none", stroke="#5A5A6E", sw=3)
    # l'écureuil qui attend en haut
    b += path("M318 244Q352 236 346 204Q340 180 318 190Q334 200 326 218Q318 232 304 236Z", "#C7702E") + ell(296, 232, 15, 19, "#E08A3C") + ell(294, 238, 8, 11, "#FFE3B8") + circ(288, 208, 13, "#E08A3C") + poly([(280, 200), (282, 186), (290, 197)], "#E08A3C") + poly([(292, 197), (298, 186), (300, 200)], "#E08A3C") + circ(284, 207, 2.4, "#3A2A1A") + circ(293, 207, 2.4, "#3A2A1A") + circ(288, 213, 2, "#7A3B2E") + line("M282 226L268 214", "#E08A3C", 5)
    # l'échelle de corde
    b += line("M130 268V584M270 268V584", "#E9C48A", 6) + line("M130 268V584M270 268V584", "#C9A45C", 1.5, da="5 7")
    for y in (302, 346, 390, 434, 478, 522, 566): b += rect(122, y - 5, 156, 11, "#C98A4B", 5.5) + line("M134 %dh30" % (y - 1), "#E3AE6E", 2)
    # le lionceau qui grimpe
    sac = rect(-15, 30, 30, 9, "#4FB6F0", 4)
    b += lion(200, 330, 2, hl=(132, 350), hr=(268, 384), humeur="ouvert", regard=(1.5, -2.5), jambes=((-13, 74), (13, 74)), queue=1, habit=sac)
    # lapin, champignons, papillons
    b += ell(540, 566, 20, 16, "#fff") + circ(528, 546, 13, "#fff") + ell(522, 524, 5, 15, "#fff") + ell(534, 524, 5, 15, "#fff") + ell(522, 526, 2.2, 10, "#FFB6D0") + ell(534, 526, 2.2, 10, "#FFB6D0") + circ(524, 545, 2.2, "#3A2A1A") + circ(520, 550, 2.2, "#FF7EB6") + circ(558, 572, 6, "#fff")
    for x, y in ((330, 566), (350, 574)): b += rect(x - 4, y - 4, 8, 14, "#FFF6E6", 3) + path("M%d %dQ%d %d %d %dZ" % (x - 14, y - 2, x, y - 24, x + 14, y - 2), "#E8433B") + circ(x - 4, y - 9, 2.2, "#fff") + circ(x + 5, y - 7, 2.2, "#fff")
    for x, y, c in ((70, 470, "#FF7EB6"), (40, 540, "#F2A03D"), (96, 360, "#8E6BE0")): b += ell(x - 6, y, 6, 8, c, tr="rotate(-20 %d %d)" % (x - 6, y)) + ell(x + 6, y, 6, 8, c, tr="rotate(20 %d %d)" % (x + 6, y)) + line("M%d %dv10" % (x, y - 5), "#3A2A1A", 2)
    return svg(b, d)
