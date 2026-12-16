"""08 La neige : bonnet et écharpe, le lionceau pose le nez en carotte de son bonhomme de neige."""
from lib import *

def scene():
    d = grad("a", "#8EC3E8", "#E6F4FC") + grad("b", "#FFFFFF", "#DCEBF7")
    b = rect(0, 0, 600, 600, "url(#a)")
    # montagnes, sapins, chalet
    b += poly([(0, 330), (110, 150), (210, 300), (300, 190), (420, 330)], "#B9D6EE") + poly([(110, 150), (78, 204), (100, 196), (116, 212), (140, 198)], "#fff") + poly([(300, 190), (272, 226), (296, 218), (312, 232), (330, 222)], "#fff")
    b += poly([(380, 340), (500, 170), (600, 290), (600, 340)], "#A9CBE8") + poly([(500, 170), (468, 216), (494, 206), (512, 222), (536, 212)], "#fff")
    def sapin(x, y, s2):
        o = rect(-6, 44, 12, 22, "#8A5A3A")
        for k in range(3):
            w = 26 + k * 13; yy = -44 + k * 30; o += poly([(0, yy), (w, yy + 40), (-w, yy + 40)], "#2E8F6A") + path("M0 %dL%s %dQ0 %d %s %dZ" % (yy, n(w * .55), yy + 22, yy + 12, n(-w * .55), yy + 22), "#fff")
        return g(o, "translate(%d %d) scale(%s)" % (x, y, n(s2)))
    b += sapin(52, 280, 1.5) + sapin(150, 300, 1) + sapin(560, 300, 1.3) + sapin(498, 316, .8)
    b += rect(206, 276, 80, 56, "#B9773F") + poly([(194, 280), (246, 236), (298, 280)], "#E8433B") + path("M194 280L246 236L298 280L286 280L246 248L206 280Z", "#fff") + rect(236, 300, 20, 32, "#8A5A3A") + rect(214, 294, 16, 16, "#FFD23F") + rect(262, 294, 16, 16, "#FFD23F") + rect(270, 240, 12, 24, "#8A5A3A") + circ(278, 226, 8, "#fff", op=.8) + circ(288, 208, 11, "#fff", op=.7)
    # la neige au sol
    b += path("M0 344Q150 316 300 340T600 330V600H0Z", "url(#b)") + path("M0 430Q160 400 330 440T600 420V446Q440 450 330 462T0 452Z", "#C9DFF0", op=.6) + path("M0 540Q200 510 380 546T600 530V556Q420 566 300 566T0 562Z", "#C9DFF0", op=.5)
    for x, y, t in semis(6, 0, 350, 600, 600, 50, 1, 8): b += star(x, y, 3 + 3 * t, "#B7D3EA", .35, 4)
    for k, (x, y) in enumerate(((60, 566), (92, 540), (120, 520), (152, 496), (180, 478), (206, 458))): b += ell(x, y, 9, 5, "#C1D7EA", tr="rotate(%d %d %d)" % (-30 + (k % 2) * 16, x, y))
    # la luge
    b += rect(22, 448, 120, 14, "#E8433B", 6) + line("M30 462V480M130 462V480", "#C7342D", 6) + line("M16 484H140Q156 484 156 468", "#8A5A3A", 6) + line("M142 452Q170 440 176 420", "#F2A03D", 3)
    # le bonhomme de neige
    b += ell(444, 548, 96, 14, "#C1D7EA") + circ(444, 478, 74, "#fff") + circ(444, 372, 54, "#fff") + circ(444, 292, 40, "#fff")
    b += path("M388 524A74 74 0 0 0 514 500A80 80 0 0 1 388 524Z", "#DCEBF7") + path("M404 406A54 54 0 0 0 494 392A60 60 0 0 1 404 406Z", "#DCEBF7")
    b += circ(430, 282, 5, "#3A2A1A") + circ(458, 282, 5, "#3A2A1A")
    for k in range(5): a = math.radians(30 + k * 30); b += circ(444 + 22 * math.cos(a), 296 + 16 * math.sin(a), 3, "#3A2A1A")
    for y in (352, 378, 404): b += circ(444, y, 6, "#3A4A6B")
    b += path("M408 318Q444 338 480 318L484 334Q444 356 404 334Z", "#E8433B") + path("M470 330L492 386L474 390L458 338Z", "#E8433B") + line("M476 372l16 -4M472 356l16 -4", "#FFD23F", 3)
    b += poly([(420, 258), (468, 258), (462, 210), (426, 210)], "#3A4A6B") + rect(406, 254, 76, 10, "#3A4A6B", 5) + rect(424, 240, 40, 8, "#E8433B")
    b += line("M496 360L556 316M540 328l16 -22M540 328l24 2", "#8A5A3A", 6)
    b += g(ell(0, 0, 13, 10, "#8D6E63") + circ(10, -7, 8, "#8D6E63") + ell(3, 3, 8, 6, "#F26B5E") + poly([(17, -8), (26, -5), (17, -3)], "#F2A03D") + circ(12, -9, 1.8, "#3A2A1A"), "translate(558 300)")
    # le lionceau : bonnet, écharpe, carotte à la main
    bonnet = path("M-25 -14Q-24 -46 0 -46T25 -14Z", "#4FB6F0") + rect(-27, -22, 54, 11, "#fff", 5) + circ(0, -49, 8, "#fff") + line("M-12 -30v-10M0 -32v-10M12 -30v-10", "#8FD4FA", 3)
    echarpe = rect(-17, 23, 34, 10, "#57C06A", 5) + path("M6 28L18 28L22 56L10 58Z", "#57C06A") + line("M11 50l10 -2M10 42l9 -2", "#fff", 2.5)
    b += lion(266, 262, 2, hl=(214, 372), hr=(366, 300), humeur="ouvert", regard=(2.5, 0), queue=-1, dessus=bonnet, habit=echarpe)
    b += poly([(366, 288), (366, 312), (414, 296)], "#F2892E") + circ(362, 300, 13, PATTE)
    b += ell(266, 428, 60, 9, "#C1D7EA")
    # flocons
    for x, y, t in semis(9, 0, 0, 600, 340, 50, 1, 7): b += circ(x, y, 2.5 + 3 * t, "#fff", op=.95)
    for x, y, t in semis(10, 0, 340, 600, 600, 100, 1, 10): b += circ(x, y, 3 + 2 * t, "#fff", op=.9)
    return svg(b, d)
