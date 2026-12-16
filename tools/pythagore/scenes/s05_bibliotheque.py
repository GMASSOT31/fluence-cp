"""05 La bibliothèque : assis sur un gros coussin, le lionceau lit un livre d'où s'envolent des étoiles."""
from lib import *

def scene():
    d = grad("a", "#2E6E7E", "#245866") + radial("b", "#FFF3B0", "#FFE27A", .5, .2, .9)
    b = rect(0, 0, 600, 600, "url(#a)")
    # les rayonnages et leurs livres
    cols = ("#E8433B", "#F2A03D", "#FFD23F", "#57C06A", "#4FB6F0", "#8E6BE0", "#FF7EB6", "#3CC4B4", "#F4F6FA", "#C7342D", "#2E8FCB")
    r = rnd(8)
    b += rect(0, 0, 600, 348, "#7A4E2E")
    for row in range(3):
        y1 = 112 + row * 110; b += rect(0, y1 - 96, 600, 96, "#5E3A20")
        x = 8
        while x < 590:
            w = r.choice((14, 16, 18, 20, 22, 26)); h = r.choice((58, 64, 70, 76, 82, 86)); c = r.choice(cols)
            if row == 1 and 250 < x < 318:   # un globe
                b += circ(290, y1 - 40, 26, "#4FB6F0") + path("M272 %dq12 -12 22 -2q-2 14 -14 14ZM296 %dq12 2 14 12q-10 8 -18 -2Z" % (y1 - 48, y1 - 40), "#57C06A") + rect(284, y1 - 14, 12, 14, "#C98A4B") + rect(272, y1 - 4, 36, 5, "#C98A4B", 2)
                x = 326; continue
            if row == 0 and 470 < x < 520:   # une plante
                b += poly([(480, y1), (516, y1), (510, y1 - 30), (486, y1 - 30)], "#D9703A") + leaf(498, y1 - 30, 40, 12, -70, "#57C06A") + leaf(498, y1 - 30, 38, 12, -115, "#3FAE5A") + leaf(498, y1 - 30, 34, 11, -30, "#3FAE5A") + leaf(498, y1 - 30, 32, 10, -150, "#57C06A")
                x = 524; continue
            if r.random() < .1 and x < 560:   # un livre penché
                b += rect(x + 6, y1 - h + 6, w, h - 4, c, 2, tr="rotate(14 %s %s)" % (n(x + 6 + w), n(y1)))
                x += w + 20; continue
            b += rect(x, y1 - h, w, h, c, 2) + rect(x + 3, y1 - h + 10, w - 6, 5, "#fff", op=.55)
            x += w + 2
        b += rect(0, y1, 600, 12, "#A8703A")
    for x in (0, 594): b += rect(x, 0, 6, 348, "#A8703A")
    # le sol et le tapis
    b += rect(0, 348, 600, 252, "#C98A4B")
    for k in range(6): b += rect(0, 348 + k * 44, 600, 3, "#A8703A")
    for k, x in enumerate((70, 190, 330, 470, 560, 120, 260, 410, 520, 30, 220, 370)): b += rect(x, 351 + (k % 6) * 44, 3, 41, "#A8703A")
    b += ell(300, 520, 290, 74, "#8E6BE0") + ell(300, 520, 256, 60, "#A98BF0") + ell(300, 520, 256, 60, "none", stroke="#FFD23F", sw=5, da="2 16", cap="round")
    # l'échelle
    b += line("M520 350L566 20M474 350L520 20", "#E0A868", 9)
    for k in range(6): y = 320 - k * 52; b += line("M%s %sH%s" % (n(478 + (350 - y) * .14), n(y), n(524 + (350 - y) * .14)), "#E0A868", 7)
    # la lampe et sa lumière
    b += path("M56 196L20 348H170L130 196Z", "url(#b)", op=.3) + line("M94 196V560", "#3A4A6B", 7) + ell(94, 562, 40, 9, "#3A4A6B") + poly([(60, 196), (128, 196), (114, 140), (74, 140)], "#FFD23F") + rect(60, 190, 68, 8, "#F2A03D", 3)
    # pile de livres, tasse
    for k, (c, w) in enumerate((("#E8433B", 150), ("#4FB6F0", 130), ("#57C06A", 140), ("#F2A03D", 118))):
        y = 552 - k * 26; b += rect(500 - w / 2 + (k % 2) * 8, y, w, 24, c, 4) + rect(500 - w / 2 + (k % 2) * 8 + 8, y + 6, w - 16, 12, "#FFF6E6", 2)
    b += rect(476, 430, 44, 44, "#fff", 8) + path("M520 440q22 0 22 14t-22 14", "none", stroke="#fff", sw=7) + rect(476, 440, 44, 9, "#FF7EB6") + line("M488 420q-8 -12 2 -22M504 420q-8 -12 2 -22", "#fff", 4, op=.8)
    # le coussin, le lionceau, le livre
    b += ell(268, 478, 128, 46, "#E8433B") + ell(268, 468, 118, 36, "#F26B5E") + circ(268, 470, 7, "#C7342D") + line("M170 470q20 14 40 6M366 470q-20 14 -40 6", "#C7342D", 3)
    b += lion(268, 292, 2, hl=(210, 412), hr=(326, 412), jambes="assis", humeur="ravi", regard=(0, 2.5), penche=4)
    b += path("M268 392Q232 374 196 386V444Q232 432 268 450Z", "#fff") + path("M268 392Q304 374 340 386V444Q304 432 268 450Z", "#FFF6E6") + path("M196 386V444Q232 432 268 450Q304 432 340 444V386", "none", stroke="#4FB6F0", sw=6, join="round") + line("M268 394V448", "#C9D1DC", 2.5)
    b += line("M210 400q22 -8 44 0M210 414q22 -8 44 0M282 400q22 -8 44 0M282 414q22 -8 44 0M282 428q22 -8 44 0", "#B9C2CF", 2.5)
    b += circ(204, 420, 13, PATTE) + circ(332, 420, 13, PATTE)
    # ce qui sort du livre
    for x, y, s2, c in ((360, 330, 13, "#FFD23F"), (392, 276, 9, "#fff"), (420, 316, 7, "#FFD23F"), (168, 330, 11, "#FFD23F"), (150, 280, 7, "#fff"), (388, 372, 6, "#fff")): b += star(x, y, s2, c, .42)
    b += heart(182, 386, 9, "#FF7EB6") + heart(408, 232, 8, "#FF7EB6")
    return svg(b, d)
