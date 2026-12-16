"""02 La cuisine : le lionceau pâtissier, sur son marchepied, mélange la pâte d'un gâteau."""
from lib import *

def scene():
    d = grad("a", "#BFE9DD", "#A5DCCB")
    b = rect(0, 0, 600, 600, "url(#a)")
    # carrelage du mur
    for k in range(13): b += rect(k * 50 - 26, 0, 2.5, 500, "#fff", op=.7) + rect(0, k * 50 - 26, 600, 2.5, "#fff", op=.7)
    for x, y in ((75, 225), (325, 125), (525, 275), (25, 425), (225, 25), (575, 75), (125, 375)): b += rect(x - 23.5, y - 23.5, 47, 47, "#8ED0BC", op=.7)
    # étagère et bocaux
    b += rect(14, 84, 300, 11, "#A8703A", 3)
    for x, c, h in ((40, "#F2A03D", 38), (84, "#E8433B", 30), (126, "#8E6BE0", 44), (170, "#57C06A", 32), (214, "#4FB6F0", 40), (262, "#FF7EB6", 28)):
        b += rect(x - 15, 84 - h, 30, h, c, 5) + rect(x - 11, 78 - h, 22, 8, "#fff", 3, op=.9) + rect(x - 9, 84 - h + 9, 6, h - 16, "#fff", 2, op=.35)
    # fenêtre et rideaux
    b += rect(352, 30, 214, 176, "#fff", 8) + rect(362, 40, 194, 156, "#8FD4FA") + circ(520, 76, 22, "#FFD23F") + cloud(430, 150, .8) + rect(456, 40, 6, 156, "#fff") + rect(362, 114, 194, 6, "#fff")
    b += path("M352 30H420Q414 120 352 150Z", "#F26B5E") + path("M566 30H498Q504 120 566 150Z", "#F26B5E") + rect(344, 22, 230, 12, "#A8703A", 5)
    for x in (366, 386, 406, 512, 532, 552): b += circ(x, 60, 4, "#fff", op=.8)
    # horloge
    b += circ(318, 250, 22, "#fff") + circ(318, 250, 22, "none", stroke="#E8433B", sw=5) + line("M318 250V237M318 250L328 255", "#3A2A1A", 3)
    # sol
    b += rect(0, 500, 600, 100, "#F3E3C3")
    for i in range(14):
        for j in range(3):
            if (i + j) % 2 == 0: b += rect(i * 50 - 75, 475 + j * 50, 50, 50, "#E0C89A")
    b += rect(0, 470, 600, 30, "url(#a)")
    b += rect(0, 496, 600, 7, "#8A5A3A")
    # table
    b += rect(292, 384, 308, 20, "#D9A15C", 6) + rect(308, 404, 292, 96, "#B9773F") + rect(322, 420, 122, 64, "#C98A4B", 6) + rect(462, 420, 122, 64, "#C98A4B", 6) + circ(383, 452, 6, "#F3C465") + circ(523, 452, 6, "#F3C465")
    # marchepied
    b += rect(142, 384, 150, 14, "#E0A868", 4) + rect(154, 398, 14, 100, "#C98A4B") + rect(266, 398, 14, 100, "#C98A4B") + rect(124, 440, 186, 12, "#E0A868", 4) + rect(130, 452, 12, 46, "#C98A4B") + rect(292, 452, 12, 46, "#C98A4B")
    # sur la table : farine, œufs, lait, gâteau
    b += poly([(474, 384), (482, 318), (528, 318), (536, 384)], "#fff") + rect(480, 306, 50, 16, "#EDE6D6", 5) + flower(505, 354, 8, "#F2C14E", "#C98A2B", 6)
    b += rect(540, 366, 60, 18, "#9AD0F5", 5)
    for x in (554, 578): b += ell(x, 364, 10, 13, "#FFF6E6")
    # le saladier, la pâte
    b += path("M312 318H464Q458 384 388 384T312 318Z", "#4FB6F0") + ell(388, 318, 76, 13, "#2E8FCB") + ell(388, 319, 66, 9, "#F6E0A8") + path("M334 340Q388 372 442 340", "none", stroke="#8FD4FA", sw=5, cap="round")
    b += line("M368 318q14 -10 26 0t26 0", "#E9C97A", 4)
    # le lionceau, toque et tablier
    toque = rect(-17, -43, 34, 18, "#fff", 3) + circ(-14, -47, 12, "#fff") + circ(14, -47, 12, "#fff") + circ(0, -53, 14, "#fff") + rect(-17, -30, 34, 5, "#DDE3EA")
    tablier = path("M-13 34H13L16 62Q0 68 -16 62Z", "#fff") + line("M-13 34L-9 26M13 34L9 26", "#fff", 3) + circ(0, 50, 3.4, "#F26B5E")
    b += lion(218, 218, 2, hl=(292, 330), hr=(318, 268), humeur="langue", regard=(2.5, 1.5), queue=-1, dessus=toque, habit=tablier, ventre=False)
    b += line("M322 262L376 322", "#C98A4B", 9) + ell(378, 322, 10, 6, "#B9773F") + circ(319, 268, 13, PATTE)
    # nuages de farine, casseroles suspendues
    for x, y, r in ((502, 292, 9), (520, 280, 6), (488, 276, 5), (452, 300, 6), (466, 288, 4)): b += circ(x, y, r, "#fff", op=.8)
    b += line("M14 236H112", "#8A5A3A", 5)
    b += line("M38 236V262", "#6B7785", 4) + circ(38, 282, 20, "#6B7785") + circ(38, 282, 13, "#8D99A8") + line("M88 236V286", "#C98A4B", 5) + ell(88, 304, 12, 18, "#D9A15C")
    b += heart(176, 128, 13, "#F26B5E")
    b += path("M0 560q40 -34 70 0v40H0Z", "#F26B5E") + circ(34, 552, 5, "#fff") + circ(16, 574, 5, "#fff") + circ(54, 578, 5, "#fff")
    b += path("M560 500q-6 -40 20 -44t20 44Z", "#57C06A") + rect(552, 500, 48, 14, "#D9703A", 4)
    return svg(b, d)
