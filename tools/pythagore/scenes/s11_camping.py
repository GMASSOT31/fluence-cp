"""11 Le camping de nuit : assis sur un tronc près du feu, le lionceau fait griller une guimauve sous les étoiles."""
from lib import *

def scene():
    d = grad("a", "#16235A", "#3A4C9C")
    b = rect(0, 0, 600, 600, "url(#a)")
    ciel = semis(31, 0, 0, 600, 340, 50, 1, 8)
    b += points([(x, y) for x, y, t in ciel if t <= .4], "#fff", 3.6) + points([(x, y) for x, y, t in ciel if .4 < t <= .78], "#fff", 5.6)
    for x, y, t in ciel:
        if t > .78: b += star(x, y, 5 + 5 * t, "#FFF3B0", .38, 4)
    b += circ(498, 84, 60, "#FFF3B0", op=.16) + circ(498, 84, 42, "#FFF3B0") + circ(484, 72, 9, "#EFE0A0") + circ(512, 98, 6, "#EFE0A0") + circ(516, 66, 4.5, "#EFE0A0")
    # collines et sapins
    b += path("M0 330Q140 270 300 318T600 290V430H0Z", "#1E3A5F")
    def sapin(x, y, s2):
        o = rect(-5, 40, 10, 22, "#0F2238")
        for k in range(3): w = 22 + k * 12; yy = -46 + k * 28; o += poly([(0, yy), (w, yy + 40), (-w, yy + 40)], "#17304F")
        return g(o, "translate(%d %d) scale(%s)" % (x, y, n(s2)))
    for x, y, s2 in ((30, 300, 1.5), (96, 322, 1), (336, 318, 1.2), (392, 306, .8), (456, 300, 1.5), (584, 292, 1.3), (530, 316, .9)): b += sapin(x, y, s2)
    # le sol, éclairé par le feu
    b += path("M0 404Q300 378 600 400V600H0Z", "#2B5A48") + ell(424, 506, 250, 86, "#3C7656") + ell(424, 506, 150, 50, "#5E9A5E")
    herbe = semis(33, 0, 410, 600, 600, 50, 1, 8)
    for c, lot in (("#234C3D", [h for h in herbe if h[2] < .5]), ("#7DBE74", [h for h in herbe if h[2] >= .5])): b += line("".join("M%s %sl-4 -9m4 9v-11m0 11l4 -9" % (n(x), n(y)) for x, y, t in lot), c, 2.5)
    # la tente et sa lanterne
    b += poly([(14, 446), (150, 206), (286, 446)], "#E8433B") + poly([(150, 206), (286, 446), (226, 446)], "#C7342D") + poly([(150, 262), (104, 446), (196, 446)], "#5A2A2A") + poly([(150, 262), (104, 446), (128, 446)], "#F26B5E")
    b += circ(160, 420, 26, "#FFE27A", op=.35) + rect(152, 404, 16, 24, "#FFE27A", 4) + rect(155, 398, 10, 7, "#8A5A3A", 2)
    b += line("M150 206V184", "#fff", 3) + poly([(150, 184), (178, 192), (150, 200)], "#FFD23F") + line("M14 446L-6 462M286 446L312 462", "#fff", 2.5) + line("M60 366L82 404M240 366L218 404", "#F26B5E", 4)
    # le sac à dos et la tasse
    b += rect(30, 462, 58, 64, "#57C06A", 14) + rect(40, 492, 38, 26, "#3FAE5A", 7) + line("M44 462Q59 440 74 462", "#3FAE5A", 6) + rect(54, 500, 10, 5, "#FFD23F", 2)
    b += rect(118, 508, 26, 28, "#4FB6F0", 5) + path("M144 514q14 2 12 10t-12 6", "none", stroke="#4FB6F0", sw=4) + line("M126 500q-5 -8 0 -14M136 500q5 -8 0 -14", "#fff", 2.5, op=.8)
    # le hibou sur sa branche
    b += line("M600 222Q540 214 492 236", "#3A2A1A", 11) + leaf(520, 228, 26, 10, -150, "#2E6E4A") + leaf(548, 222, 26, 10, -30, "#2E6E4A")
    b += ell(556, 190, 21, 27, "#8D6E63") + ell(556, 198, 12, 16, "#D7B899") + poly([(538, 170), (546, 156), (552, 172)], "#8D6E63") + poly([(574, 170), (566, 156), (560, 172)], "#8D6E63") + circ(547, 180, 8.5, "#fff") + circ(565, 180, 8.5, "#fff") + circ(548, 181, 4, "#3A2A1A") + circ(564, 181, 4, "#3A2A1A") + poly([(552, 188), (560, 188), (556, 196)], "#F2A03D")
    # le feu : pierres, bûches, flammes
    pierres = [(424 + 78 * math.cos(math.radians(k * 36)), 526 + 24 * math.sin(math.radians(k * 36))) for k in range(10)]
    for x, y in pierres:
        if y < 526: b += ell(x, y, 16, 11, "#8E97AB")
    b += rect(-56, -9, 112, 18, "#7A4E2E", 9, tr="translate(424 516) rotate(16)") + rect(-56, -9, 112, 18, "#8A5A3A", 9, tr="translate(424 516) rotate(-16)")
    fl = "M424 414C400 450 372 470 386 506C396 532 452 532 462 506C476 470 448 452 424 414Z"
    b += circ(424, 480, 96, "#FFE27A", op=.14) + path(fl, "#E8433B") + path(fl, "#F2A03D", tr="translate(424 522) scale(.72) translate(-424 -522)") + path(fl, "#FFE27A", tr="translate(424 522) scale(.44) translate(-424 -522)")
    for x, y in pierres:
        if y >= 526: b += ell(x, y, 17, 12, "#A4ADC0") + ell(x - 4, y - 4, 6, 3, "#C3CAD8")
    for x, y, rr in ((392, 404, 3), (458, 392, 3.5), (440, 360, 2.5), (404, 366, 2.5), (470, 340, 2), (420, 330, 2)): b += circ(x, y, rr, "#FFD23F")
    # le tronc où il est assis, puis le lionceau et sa guimauve
    b += rect(180, 436, 176, 46, "#8A5A3A", 23) + ell(346, 459, 12, 22, "#C98A4B") + ell(346, 459, 6, 12, "none", stroke="#8A5A3A", sw=2) + line("M206 450h30M230 468h40M196 462h14", "#6E4526", 3)
    b += lion(262, 316, 2, hl=(208, 418), hr=(334, 398), humeur="ravi", regard=(2.5, 1), jambes="assis", queue=-1)
    b += line("M326 399L420 404", "#8A5A3A", 5) + rect(410, 393, 25, 20, "#fff", 6) + rect(410, 404, 25, 9, "#F3D9A6", 4) + circ(334, 398, 13, PATTE)
    # lucioles
    luc = [(x, y) for x, y, t in semis(34, 0, 240, 600, 600, 100, 1, 14)]
    b += points(luc, "#FFF3B0", 16, op=.25) + points(luc, "#FFF3B0", 5.6)
    return svg(b, d)
