"""13 La montgolfière : assis au bord de la nacelle, le lionceau pilote son ballon et salue les oiseaux."""
from lib import *

def scene():
    d = grad("a", "#7CC6F2", "#DDF2FB")
    b = rect(0, 0, 600, 600, "url(#a)")
    for k in range(8):   # rayons du soleil
        a1, a2 = math.radians(-6 + k * 21), math.radians(3 + k * 21)
        b += poly([(34, 34), (34 + 800 * math.cos(a1), 34 + 800 * math.sin(a1)), (34 + 800 * math.cos(a2), 34 + 800 * math.sin(a2))], "#fff", op=.28)
    b += circ(34, 34, 48, "#FFE27A") + circ(34, 34, 33, "#FFD23F")
    b += cloud(70, 170, .9) + cloud(536, 96, 1) + cloud(560, 236, .7, op=.9) + cloud(56, 318, .75, op=.9) + cloud(478, 392, .8, op=.9) + cloud(124, 426, .6, op=.9)
    b += line("M112 96q7 -8 14 0q7 -8 14 0M560 36q7 -8 14 0q7 -8 14 0M520 170q6 -7 12 0q6 -7 12 0M24 236q6 -7 12 0q6 -7 12 0M430 310q7 -8 14 0q7 -8 14 0M150 356q6 -7 12 0q6 -7 12 0M560 330q6 -7 12 0q6 -7 12 0", "#3A4A6B", 3)
    # au loin : un autre ballon
    b += g(path("M0 -30C-26 -30 -30 0 -8 22H8C30 0 26 -30 0 -30Z", "#FF7EB6") + path("M0 -30C-10 -30 -12 0 -4 22H4C12 0 10 -30 0 -30Z", "#FFD23F") + rect(-6, 28, 12, 9, "#A8703A", 2) + line("M-7 22L-5 28M7 22L5 28", "#8A5A3A", 1.5), "translate(520 300)")
    # le paysage, tout en bas
    b += path("M0 500Q120 462 260 492T600 470V600H0Z", "#A6DC84") + poly([(0, 540), (150, 520), (190, 600), (0, 600)], "#F2D36B") + poly([(150, 520), (300, 540), (280, 600), (190, 600)], "#7CCB6A") + poly([(420, 530), (600, 510), (600, 600), (440, 600)], "#8ED36F") + poly([(300, 540), (420, 530), (440, 600), (280, 600)], "#F2D36B")
    b += path("M0 566Q80 540 130 560T250 600H190Q120 574 0 590Z", "#6CC4F0")
    for x, y in ((60, 506), (120, 494), (478, 492), (540, 484), (590, 500), (30, 536)): b += circ(x, y, 13, "#3FAE5A") + circ(x - 9, y + 5, 9, "#57C06A") + rect(x - 2, y + 10, 4, 10, "#8A5A3A")
    for x, y, c in ((86, 536, "#E8433B"), (508, 536, "#4FB6F0"), (560, 552, "#E8433B"), (452, 560, "#FFD23F")): b += rect(x - 12, y, 24, 18, "#FFF6E6") + poly([(x - 16, y), (x, y - 14), (x + 16, y)], c) + rect(x - 3, y + 8, 6, 10, "#8A5A3A")
    for x, y, t in semis(51, 0, 520, 600, 600, 50, 1, 8): b += circ(x, y, 2.5 + 2 * t, "#fff" if t > .5 else "#3FAE5A")
    # l'enveloppe du ballon
    b += path("M300 -70C96 -70 60 160 246 300H354C540 160 504 -70 300 -70Z", "#E8433B") + path("M300 -70C172 -70 152 160 266 300H334C448 160 428 -70 300 -70Z", "#FFD23F") + path("M300 -70C238 -70 230 160 286 300H314C370 160 362 -70 300 -70Z", "#4FB6F0")
    b += star(300, 110, 24, "#fff") + star(200, 110, 19, "#fff", rot=-104) + star(400, 110, 19, "#fff", rot=-76) + star(132, 96, 13, "#FFD23F") + star(468, 96, 13, "#FFD23F")
    b += path("M130 70Q150 -20 226 -52", "none", stroke="#fff", sw=10, cap="round", op=.35)
    for k in range(9): x = 150 + k * 37.5; b += poly([(x, 196 + abs(4 - k) * -3), (x + 18, 222 + abs(4 - k) * -3), (x - 18, 222 + abs(4 - k) * -3)], "#fff", op=.5)
    b += rect(246, 296, 108, 14, "#8E6BE0", 5)
    # les cordes et la nacelle
    b += line("M252 310L212 500M348 310L388 500M282 310L262 500M318 310L338 500", "#8A5A3A", 3)
    b += rect(206, 500, 188, 82, "#C98A4B", 10)
    for k in range(1, 4): b += line("M210 %dH390" % (504 + k * 19), "#A8703A", 3)
    for k in range(9): b += line("M%d 512V576" % (220 + k * 20), "#A8703A", 2.5, da="9 10", op=.9)
    b += rect(198, 492, 204, 17, "#A8703A", 8)
    for k, c in enumerate(("#E8433B", "#FFD23F", "#57C06A", "#4FB6F0", "#FF7EB6", "#8E6BE0", "#3CC4B4")): x = 222 + k * 26; b += poly([(x - 11, 509), (x + 11, 509), (x, 530)], c)
    b += line("M196 506V530M404 506V530", "#8A5A3A", 3) + ell(196, 546, 13, 18, "#E9C48A") + rect(189, 528, 14, 6, "#A8703A", 3) + ell(404, 546, 13, 18, "#E9C48A") + rect(397, 528, 14, 6, "#A8703A", 3)
    # l'oiseau posé sur le bord
    b += ell(222, 480, 15, 12, "#4FB6F0") + circ(212, 470, 9, "#4FB6F0") + poly([(204, 468), (194, 471), (204, 474)], "#F2A03D") + circ(210, 468, 2, "#3A2A1A") + path("M224 476q14 -8 18 4q-10 6 -18 -4Z", "#2E8FCB") + line("M220 491v6M226 491v6", "#F2A03D", 2.5)
    # le lionceau pilote
    casque = path("M-23 -13Q-25 -43 0 -43T23 -13Q12 -24 0 -24T-23 -13Z", "#8A5A3A") + line("M-20 -22H20", "#3A2A1A", 3) + circ(-9, -23, 7.5, "#BFE8FF", stroke="#3A2A1A", sw=2.5) + circ(9, -23, 7.5, "#BFE8FF", stroke="#3A2A1A", sw=2.5)
    echarpe = rect(-17, 23, 34, 9, "#E8433B", 4) + path("M12 25Q32 16 46 26L42 36Q30 28 12 33Z", "#E8433B") + line("M34 22l5 9", "#fff", 2)
    b += lion(300, 368, 2, hl=(234, 394), hr=(370, 390), humeur="ouvert", regard=(2, -1), jambes="assis", queue=1, dessus=casque, habit=echarpe)
    return svg(b, d)
