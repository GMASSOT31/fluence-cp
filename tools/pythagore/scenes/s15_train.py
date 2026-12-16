"""15 Le petit train : casquette de mécanicien sur la tête, le lionceau conduit sa locomotive à vapeur."""
from lib import *

def scene():
    d = grad("a", "#8FD3F4", "#E6F7FD")
    b = rect(0, 0, 600, 600, "url(#a)")
    for k in range(8):   # rayons du soleil
        a1, a2 = math.radians(-4 + k * 21), math.radians(5 + k * 21)
        b += poly([(46, 46), (46 + 800 * math.cos(a1), 46 + 800 * math.sin(a1)), (46 + 800 * math.cos(a2), 46 + 800 * math.sin(a2))], "#fff", op=.28)
    b += circ(46, 46, 46, "#FFE27A") + circ(46, 46, 32, "#FFD23F") + cloud(200, 60, .8) + cloud(556, 70, .9) + cloud(120, 190, .7, op=.9) + cloud(560, 196, .6, op=.9)
    b += line("M150 120q7 -8 14 0q7 -8 14 0M36 150q6 -7 12 0q6 -7 12 0M250 180q6 -7 12 0q6 -7 12 0M520 130q7 -8 14 0q7 -8 14 0M580 250q6 -7 12 0", "#3A4A6B", 3)
    # collines, moulin, maisons, arbres
    b += path("M0 320Q110 250 240 306T470 286T600 296V480H0Z", "#B7E08A") + path("M0 392Q150 342 320 386T600 362V480H0Z", "#8ED36F")
    b += poly([(52, 300), (84, 300), (78, 240), (58, 240)], "#FFF6E6") + poly([(52, 240), (68, 218), (84, 240)], "#E8433B") + line("M68 246L40 218M68 246L96 218M68 246L40 274M68 246L96 274", "#8A5A3A", 5) + circ(68, 246, 5, "#3A2A1A")
    for x, y in ((150, 318), (196, 306), (20, 346), (250, 330), (560, 318), (520, 306), (590, 344)): b += circ(x, y, 15, "#3FAE5A") + circ(x - 10, y + 6, 10, "#57C06A") + rect(x - 2, y + 12, 4, 12, "#8A5A3A")
    for x, y, c in ((110, 352, "#E8433B"), (300, 344, "#4FB6F0")): b += rect(x - 13, y, 26, 20, "#FFF6E6") + poly([(x - 18, y), (x, y - 16), (x + 18, y)], c) + rect(x - 3, y + 9, 6, 11, "#8A5A3A")
    # le tunnel
    b += path("M500 480Q500 330 600 316V480Z", "#7CC066") + path("M540 480V410Q540 364 580 364T620 410V480Z", "#3A2A1A") + path("M540 480V410Q540 364 580 364T620 410", "none", stroke="#C9B79A", sw=10)
    # le pré, la voie
    b += rect(0, 476, 600, 124, "#7CCB6A") + rect(0, 506, 600, 24, "#C9B79A")
    for k in range(14): b += rect(6 + k * 44, 508, 24, 11, "#8A5A3A", 2)
    b += rect(0, 500, 600, 8, "#6A6A80") + rect(0, 500, 600, 3, "#9AA3B5")
    for x, y, t in semis(71, 0, 536, 600, 600, 50, 1, 8): b += (flower(x, y, 5 + 2 * t, ("#FF7EB6", "#fff", "#FFD23F", "#8E6BE0")[int(t * 4) % 4]) if t > .4 else line("M%s %sl-4 -9m4 9v-11m0 11l4 -9" % (n(x), n(y)), "#3FAE5A", 2.5))
    # la fumée
    for x, y, r in ((500, 272, 16), (510, 230, 22), (494, 180, 28), (452, 132, 34), (386, 100, 40), (306, 84, 44)): b += circ(x, y, r, "#fff", stroke="#CFE3EE", sw=3)
    def roue(x, y, r, c="#E8433B"):
        o = circ(x, y, r, "#3A3A4A") + circ(x, y, r - 6, c) + circ(x, y, r * .3, "#FFD23F")
        for k in range(4): a = math.radians(k * 45); o += line("M%s %sL%s %s" % (n(x - (r - 8) * math.cos(a)), n(y - (r - 8) * math.sin(a)), n(x + (r - 8) * math.cos(a)), n(y + (r - 8) * math.sin(a))), "#FFD23F", 3)
        return o + circ(x, y, r * .3, "#FFD23F")
    # les wagons et leurs passagers
    b += line("M84 446H112M250 446H278", "#3A3A4A", 7)
    b += rect(-44, 402, 128, 56, "#8E6BE0", 8) + rect(-44, 402, 128, 12, "#7355C8", 6) + rect(8, 366, 36, 36, "#FF7EB6", 4) + line("M26 366V402M8 384H44", "#FFD23F", 5) + rect(48, 378, 26, 24, "#57C06A", 4) + line("M61 378V402", "#fff", 4)
    b += line("M20 366Q10 330 18 300M30 366Q44 340 56 316", "#6A6A80", 2) + ell(18, 280, 17, 21, "#E8433B") + ell(58, 298, 16, 20, "#FFD23F")
    b += ell(150, 384, 9, 26, "#fff", tr="rotate(-8 150 384)") + ell(172, 384, 9, 26, "#fff", tr="rotate(8 172 384)") + ell(150, 386, 4, 17, "#FFB6D0", tr="rotate(-8 150 386)") + ell(172, 386, 4, 17, "#FFB6D0", tr="rotate(8 172 386)") + circ(161, 402, 22, "#fff") + circ(153, 398, 3, "#3A2A1A") + circ(169, 398, 3, "#3A2A1A") + circ(161, 406, 3.2, "#FF7EB6")
    b += circ(218, 398, 18, "#FFE27A") + circ(212, 394, 2.6, "#3A2A1A") + circ(224, 394, 2.6, "#3A2A1A") + poly([(213, 400), (223, 400), (218, 408)], "#F2A03D")
    b += rect(112, 402, 138, 56, "#FFD23F", 8) + rect(112, 402, 138, 12, "#F2A03D", 6) + star(150, 436, 12, "#fff") + star(212, 436, 12, "#fff")
    b += roue(20, 478, 22, "#4FB6F0") + roue(146, 478, 22, "#E8433B") + roue(216, 478, 22, "#E8433B")
    # la locomotive
    b += rect(278, 322, 84, 114, "#E8433B", 8) + rect(292, 340, 56, 44, "#BFE8FF", 6) + rect(292, 340, 56, 44, "none", stroke="#C7342D", sw=5, rx=6) + rect(266, 308, 108, 17, "#C7342D", 8)
    b += rect(352, 368, 172, 68, "#3CC4B4", 34) + rect(396, 370, 8, 64, "#2FA89A") + rect(466, 370, 8, 64, "#2FA89A") + path("M366 388Q372 376 392 374", "none", stroke="#fff", sw=5, cap="round", op=.6)
    b += rect(486, 318, 28, 56, "#3A3A4A") + poly([(478, 320), (522, 320), (532, 300), (468, 300)], "#3A3A4A") + rect(468, 296, 64, 8, "#FFD23F", 4)
    b += circ(528, 396, 13, "#FFE27A") + circ(528, 396, 13, "none", stroke="#3A3A4A", sw=4) + rect(276, 430, 264, 26, "#C7342D", 8)
    b += poly([(540, 452), (540, 500), (584, 500)], "#FFD23F") + line("M548 470L560 500M556 484L572 500", "#F2A03D", 3)
    b += roue(330, 464, 36) + roue(414, 464, 36) + roue(498, 476, 24) + line("M330 474H414", "#B8BCC8", 7) + circ(330, 474, 5, "#6A6A80") + circ(414, 474, 5, "#6A6A80")
    # le lionceau mécanicien
    casquette = path("M-24 -15Q-23 -45 0 -45T24 -15Z", "#4FB6F0") + line("M-13 -22V-39M-4 -22V-43M5 -22V-43M14 -22V-38", "#fff", 3) + path("M-6 -19Q14 -24 31 -12Q14 -9 -6 -13Z", "#2E8FCB") + rect(-25, -22, 50, 7, "#2E8FCB", 3)
    foulard = poly([(-15, 24), (15, 24), (0, 42)], "#E8433B") + circ(-4, 30, 1.6, "#fff") + circ(4, 31, 1.6, "#fff") + circ(0, 36, 1.6, "#fff")
    b += lion(420, 244, 2, hl=(352, 282), hr=(490, 330), humeur="ouvert", regard=(2.5, 0), jambes="assis", queue=-1, dessus=casquette, habit=foulard)
    return svg(b, d)
