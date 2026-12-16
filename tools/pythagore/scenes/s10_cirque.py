"""10 Le cirque : debout sur un gros ballon, le lionceau jongle sous le chapiteau."""
from lib import *

def scene():
    d = radial("a", "#FFF3B0", "#FFD23F", .5, .5, .5)
    b = rect(0, 0, 600, 600, "#2F3F9E")
    # la toile du chapiteau : bandes qui partent du sommet
    for k in range(-7, 8):
        if k % 2: continue
        b += poly([(300 + k * 12, -30), (300 + (k + 1) * 12, -30), (300 + (k + 1) * 62, 470), (300 + k * 62, 470)], "#4159C4")
    for x, y, t in semis(15, 0, 60, 600, 440, 100, 2, 12): b += star(x, y, 5 + 5 * t, "#FFE27A", .42, 5, op=.85)
    # projecteurs
    b += poly([(40, 0), (90, 0), (330, 470), (120, 470)], "#FFF3B0", op=.16) + poly([(510, 0), (560, 0), (480, 470), (270, 470)], "#FFF3B0", op=.16)
    # feston et fanions
    for k in range(10): b += path("M%d 0V26Q%d 62 %d 26V0Z" % (k * 60, k * 60 + 30, k * 60 + 60), "#E8433B" if k % 2 else "#FFD23F")
    b += line("M0 96Q300 170 600 96", "#fff", 2.5)
    for k, c in enumerate(("#E8433B", "#FFD23F", "#57C06A", "#4FB6F0", "#FF7EB6", "#F2A03D", "#8E6BE0", "#3CC4B4", "#E8433B", "#FFD23F", "#57C06A")):
        x = 28 + k * 54; y = 96 + 74 * (1 - ((x - 300) / 300.0) ** 2) * .5; b += poly([(x - 14, y + 2), (x + 14, y + 2), (x, y + 30)], c)
    # rideaux
    b += path("M0 60Q70 240 20 470H0Z", "#C7342D") + path("M0 60Q40 240 0 420Z", "#E8433B") + path("M600 60Q530 240 580 470H600Z", "#C7342D") + path("M600 60Q560 240 600 420Z", "#E8433B")
    # la piste
    b += rect(0, 462, 600, 138, "#E9C48A") + ell(300, 478, 330, 44, "#F3D9A6") + rect(0, 452, 600, 22, "#E8433B") + rect(0, 452, 600, 22, "none")
    for k in range(13): b += star(24 + k * 46, 463, 8, "#FFD23F", .45)
    for x, y, t in semis(16, 0, 480, 600, 600, 50, 1, 8): b += ell(x, y, 3 + 3 * t, 1.5 + t, "#D9AE6C")
    # le chapeau du magicien et son lapin
    b += rect(52, 500, 84, 70, "#2A2A3A", 6) + ell(94, 500, 60, 12, "#2A2A3A") + rect(52, 540, 84, 12, "#E8433B") + ell(94, 498, 40, 7, "#111")
    b += ell(80, 452, 9, 26, "#fff") + ell(108, 452, 9, 26, "#fff") + ell(80, 456, 4, 18, "#FFB6D0") + ell(108, 456, 4, 18, "#FFB6D0") + circ(94, 484, 22, "#fff") + circ(86, 480, 3, "#3A2A1A") + circ(102, 480, 3, "#3A2A1A") + circ(94, 488, 3.4, "#FF7EB6")
    # le cerceau enflammé
    b += line("M508 572V470", "#8A5A3A", 9) + rect(478, 566, 60, 12, "#8A5A3A", 5) + circ(508, 400, 62, "none", stroke="#F2A03D", sw=12)
    for k in range(10):
        a = math.radians(k * 36); x, y = 508 + 68 * math.cos(a), 400 + 68 * math.sin(a)
        b += path("M0 8Q-10 -4 0 -20Q10 -4 0 8Z", "#E8433B" if k % 2 else "#FFD23F", tr="translate(%s %s) rotate(%s)" % (n(x), n(y), n(k * 36 + 90)))
    # le ballon, le lionceau, les balles
    b += ell(300, 566, 84, 12, "#C9995C") + circ(300, 482, 82, "#4FB6F0") + path("M218 482A82 82 0 0 0 382 482Q300 520 218 482Z", "#2E8FCB") + star(300, 456, 30, "#FFD23F") + path("M244 424Q266 400 300 400", "none", stroke="#fff", sw=6, cap="round", op=.7)
    chapeau = rect(-11, -52, 22, 24, "#2A2A3A", 3) + rect(-18, -31, 36, 6, "#2A2A3A", 3) + rect(-11, -38, 22, 6, "#E8433B")
    noeud = poly([(0, 30), (-13, 23), (-13, 37)], "#E8433B") + poly([(0, 30), (13, 23), (13, 37)], "#E8433B") + circ(0, 30, 3.6, "#FFD23F")
    b += lion(300, 250, 1.95, hl=(214, 232), hr=(386, 232), humeur="ouvert", regard=(0, -2.5), queue=1, dessus=chapeau, habit=noeud, jambes=((-9, 80), (9, 80)))
    for (x, y), c in zip(((196, 176), (232, 104), (300, 72), (368, 104), (404, 176)), ("#E8433B", "#57C06A", "#FFD23F", "#FF7EB6", "#fff")):
        b += circ(x, y, 17, c) + path("M%d %dA17 17 0 0 0 %d %dQ%d %d %d %dZ" % (x - 17, y, x + 17, y, x, y + 9, x - 17, y), "#000", op=.12) + circ(x - 6, y - 7, 4, "#fff", op=.6)
    b += line("M214 206Q220 150 240 124M386 206Q380 150 360 124M262 84Q300 60 338 84", "#fff", 3, op=.45, da="4 9")
    return svg(b, d)
