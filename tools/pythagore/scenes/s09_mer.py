"""09 Sous la mer : masque et tuba, le lionceau nage avec une tortue au milieu des poissons."""
from lib import *

def scene():
    d = grad("a", "#35B6E6", "#0C5E9E")
    b = rect(0, 0, 600, 600, "url(#a)")
    for x1, x2, w in ((40, -60, 70), (210, 150, 90), (380, 360, 70), (540, 560, 80)): b += poly([(x1, 0), (x1 + w, 0), (x2 + w * 2.2, 520), (x2, 520)], "#fff", op=.1)
    # bulles
    for x, y, t in semis(12, 0, 0, 600, 500, 60, 1, 9): b += circ(x, y, 2.5 + 5 * t, "none", stroke="#D6F3FF", sw=2, op=.8)
    # le fond : sable, rochers, algues, coraux
    b += path("M0 520Q150 490 300 516T600 500V600H0Z", "#F0D28A") + path("M0 520Q150 490 300 516T600 500V514Q450 520 300 530T0 534Z", "#F8E3AE")
    for x, y, t in semis(13, 0, 530, 600, 600, 50, 1, 8): b += circ(x, y, 2 + 2 * t, "#D9B45E")
    b += path("M0 540Q30 470 80 500Q120 520 110 600H0Z", "#5B6FA8") + path("M520 600Q500 500 560 490Q600 486 600 540V600Z", "#5B6FA8") + ell(40, 520, 14, 8, "#7386BF") + ell(566, 512, 16, 8, "#7386BF")
    for x, h, c in ((140, 150, "#2FA86A"), (166, 110, "#3CC47E"), (120, 90, "#3CC47E"), (470, 130, "#2FA86A"), (494, 170, "#3CC47E"), (300, 70, "#2FA86A")):
        dd = "M%d 530" % x + "".join("q%d %s 0 %s" % (16 if k % 2 else -16, n(-h / 8), n(-h / 4)) for k in range(4)); b += line(dd, c, 10)
    def corail(x, y, c, s2=1):
        return g(line("M0 0V-50M0 -20L-22 -44M0 -30L20 -58M-22 -44L-30 -64M-22 -44L-10 -62M20 -58L12 -78M20 -58L34 -72", c, 9), "translate(%d %d) scale(%s)" % (x, y, n(s2)))
    b += corail(230, 536, "#FF7EB6", 1.1) + corail(400, 530, "#FF8A5C", .9) + corail(64, 560, "#FF8A5C", .7)
    b += star(346, 566, 20, "#FFB03A", .5) + path("M196 580q-18 -30 0 -36q18 6 0 36Z", "#FFD9E6") + path("M430 584q-16 -26 0 -32q16 6 0 32Z", "#fff")
    # le coffre au trésor
    b += rect(498, 528, 86, 48, "#A8703A", 5) + path("M498 532Q500 490 541 490T584 532Z", "#C98A4B") + rect(498, 524, 86, 9, "#FFD23F") + rect(534, 518, 14, 22, "#FFD23F", 3) + circ(541, 530, 3, "#8A5A3A")
    for x, y in ((512, 520), (528, 512), (556, 514), (572, 520), (542, 506)): b += circ(x, y, 7, "#FFD23F") + circ(x, y, 4, "#FFE27A")
    # poissons, méduse
    def poisson(x, y, c, c2, s2=1, flip=False):
        o = poly([(-24, 0), (-44, -15), (-44, 15)], c2) + ell(0, 0, 28, 17, c) + path("M-6 -16Q4 -30 14 -14Z", c2) + circ(13, -4, 5, "#fff") + circ(14.5, -4, 2.4, "#3A2A1A") + line("M-4 -12Q2 0 -4 12", c2, 3)
        return g(o, "translate(%d %d) scale(%s %s)" % (x, y, n(-s2 if flip else s2), n(s2)))
    b += poisson(92, 120, "#FFB03A", "#F2792E", 1.1) + poisson(500, 90, "#FF7EB6", "#E8433B", .9, True) + poisson(60, 330, "#B58CF2", "#8E6BE0", .8) + poisson(540, 250, "#FFD23F", "#F2A03D", .7, True) + poisson(330, 60, "#7BD389", "#2FA86A", .6)
    b += path("M214 96Q214 56 250 56T286 96Z", "#FFB6D0") + line("M224 98q-6 16 0 30M238 98q6 18 0 38M252 98q-6 18 0 40M266 98q6 16 0 34M278 98q-6 14 0 26", "#FF9CC0", 4) + circ(240, 78, 3, "#fff") + circ(260, 78, 3, "#fff")
    # la tortue
    T = ell(0, 0, 50, 34, "#3FAE5A") + ell(0, -4, 40, 25, "#57C06A") + path("M-22 -18L-8 0L-22 14M8 -26V-2L26 12M-8 0H8", "none", stroke="#2E8F4A", sw=4, join="round") + ell(58, -6, 20, 15, "#8FE39A") + circ(64, -10, 3.4, "#3A2A1A") + line("M62 0q6 4 12 0", "#2E8F4A", 2.5)
    T += ell(26, 32, 20, 9, "#8FE39A", tr="rotate(30 26 32)") + ell(-30, 30, 18, 8, "#8FE39A", tr="rotate(-30 -30 30)") + ell(20, -34, 20, 9, "#8FE39A", tr="rotate(-36 20 -34)") + poly([(-48, -4), (-64, 0), (-48, 6)], "#8FE39A")
    b += g(T, "translate(444 386) rotate(-8)")
    # le lionceau plongeur
    masque = rect(-21, -13, 42, 20, "none", 8, stroke="#F25C9A", sw=3.5) + line("M-15 -8l5 5M-8 -9l3 3", "#fff", 2) + line("M-21 -4H-27M21 -4H27", "#F25C9A", 4) + line("M27 -2Q38 -4 37 -22V-50", "#FFD23F", 5) + rect(33, -58, 8, 10, "#F25C9A", 3)
    b += lion(238, 262, 2.1, hl=(164, 300), hr=(342, 248), humeur="sourire", regard=(2.5, 0), queue=-1, corps_angle=38, dessus=masque, jambes=((-12, 80), (10, 80)))
    for (lx, ly) in ((-12, 86), (10, 86)):
        x, y = lion_pt(238, 262, 2.1, lx, ly, corps_angle=38); b += poly([(x, y - 12), (x - 34, y + 30), (x - 6, y + 40), (x + 12, y + 2)], "#3CC4B4") + line("M%s %sL%s %s" % (n(x - 2), n(y), n(x - 18), n(y + 30)), "#2FA89A", 3)
    for x, y, rr in ((330, 120, 8), (316, 86, 11), (338, 52, 14)): b += circ(x, y, rr, "none", stroke="#fff", sw=3, op=.9)
    return svg(b, d)
