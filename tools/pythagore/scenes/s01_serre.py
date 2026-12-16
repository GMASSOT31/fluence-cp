"""01 La serre : le lionceau, monté sur une caisse, arrose une plante géante."""
from lib import *

def scene():
    d = grad("a", "#9ADCF0", "#DDF6E4") + grad("b", "#E2854C", "#C4622F")
    b = rect(0, 0, 600, 600, "url(#a)")
    # dehors, derrière les vitres : soleil, nuages, collines
    b += circ(72, 70, 44, "#FFE27A") + circ(72, 70, 30, "#FFD23F")
    b += cloud(250, 60, 1.1, op=.9) + cloud(520, 150, .9, op=.9) + cloud(120, 190, .7, op=.8)
    b += path("M0 400Q90 330 200 380T420 360T600 390V480H0Z", "#A8E0A0") + path("M0 430Q150 380 300 420T600 410V480H0Z", "#86D08A")
    # la verrière : montants blancs, reflets
    for x in (0, 150, 300, 450, 600): b += rect(x - 5, 0, 10, 470, "#fff", op=.85)
    for y in (118, 262): b += rect(0, y - 4, 600, 8, "#fff", op=.85)
    b += path("M0 0H600V26Q300 -22 0 26Z", "#fff", op=.9)
    for x, y in ((60, 300), (210, 150), (360, 300), (510, 20), (215, 290), (500, 300)):
        b += line("M%d %dl34 -34M%d %dl20 -20" % (x, y + 40, x + 22, y + 46), "#fff", 5, op=.55)
    # le sol : carreaux de terre cuite
    b += rect(0, 470, 600, 130, "#D9A679")
    for i in range(13):
        for j in range(3):
            if (i + j) % 2 == 0: b += rect(i * 50 - 25, 470 + j * 44, 50, 44, "#C98F62")
    b += rect(0, 466, 600, 8, "#8A5A3A")
    # étagère et petits pots à gauche
    b += rect(0, 548, 150, 10, "#8A5A3A") + rect(14, 558, 8, 42, "#8A5A3A") + rect(126, 558, 8, 42, "#8A5A3A")
    for x, c in ((30, "#FF7EB6"), (74, "#FFD23F"), (116, "#B58CF2")):
        b += line("M%d 530V506" % x, "#2E8F4A", 4) + flower(x, 502, 7, c) + poly([(x - 13, 526), (x + 13, 526), (x + 9, 548), (x - 9, 548)], "#D9703A")
    # panier suspendu
    b += line("M258 22L240 96M258 22L276 96", "#8A5A3A", 2.5) + path("M228 96H288Q286 128 258 128T228 96Z", "#B9773F")
    for k, x in enumerate((232, 246, 262, 278, 288)):
        b += line("M%d 100q%d 26 -4 %d" % (x, 8 if k % 2 else -8, 44 + 9 * k), "#3FAE5A", 5)
    b += flower(240, 96, 7, "#FF8A5C") + flower(270, 94, 7, "#FF8A5C")
    # la plante géante : pot, tige, feuilles, fleur
    b += poly([(352, 452), (528, 452), (506, 584), (374, 584)], "url(#b)") + rect(340, 432, 200, 30, "#EE9A62", 10) + ell(440, 436, 86, 9, "#6B4630")
    b += line("M440 440C470 330 380 250 430 120", "#2E8F4A", 16) + line("M440 440C470 330 380 250 430 120", "#57C06A", 6)
    for (x, y, L, W, a) in ((452, 380, 150, 46, -18), (430, 330, 165, 50, 196), (414, 262, 150, 46, -40), (404, 228, 150, 44, 214), (420, 160, 120, 38, -8), (424, 150, 110, 34, 200)):
        b += leaf(x, y, L, W, a, "#3FAE5A", "#8FE39A")
    b += leaf(446, 416, 110, 34, 160, "#2E8F4A", "#7BD389")
    for i in range(10):
        a = math.radians(i * 36 + 8); b += ell(432 + 44 * math.cos(a), 92 + 44 * math.sin(a), 26, 15, "#FF7EB6", tr="rotate(%s %s %s)" % (n(i * 36 + 8), n(432 + 44 * math.cos(a)), n(92 + 44 * math.sin(a))))
    b += circ(432, 92, 30, "#FFC83D") + circ(432, 92, 18, "#F29B2E")
    for i in range(7): a = math.radians(i * 51); b += circ(432 + 9 * math.cos(a), 92 + 9 * math.sin(a), 2.2, "#B36A1E")
    # coccinelle et papillon
    b += circ(522, 372, 8, "#E8433B") + circ(529, 368, 4, "#3A2A1A") + circ(520, 370, 1.6, "#3A2A1A") + circ(524, 376, 1.6, "#3A2A1A")
    b += g(ell(-9, -4, 10, 13, "#B58CF2") + ell(9, -4, 10, 13, "#B58CF2") + ell(-7, 9, 7, 8, "#8E6BE0") + ell(7, 9, 7, 8, "#8E6BE0") + rect(-1.6, -12, 3.2, 26, "#3A2A1A", 1.6), "translate(545 250) rotate(18)")
    # la caisse, le lionceau, l'arrosoir et l'eau
    b += rect(84, 410, 140, 60, "#C98A4B", 5) + rect(84, 410, 140, 13, "#E0A868", 5) + line("M100 436V462M132 436V462M176 436V462M208 436V462", "#A8703A", 4)
    can = rect(-34, -26, 68, 56, "#E8433B", 9) + rect(-34, -8, 68, 9, "#F2A03D") + path("M30 4L80 -30L88 -18L34 22Z", "#E8433B") + ell(86, -24, 9, 16, "#C7342D", tr="rotate(34 86 -24)")
    can += line("M-30 -18C-64 -22 -64 26 -30 20", "#C7342D", 8) + line("M-22 -27C-14 -52 16 -52 24 -27", "#C7342D", 7)
    b += lion(160, 252, 2, hl=(214, 322), hr=(262, 356), humeur="ouvert", regard=(2.5, 0), queue=-1, bras_derriere="g")
    b += g(can, "translate(268 318) rotate(24)")
    b += circ(262, 356, 13, PATTE)
    for k, (x, y) in enumerate(((364, 330), (372, 362), (388, 392), (350, 352), (376, 412), (394, 340), (404, 372), (410, 410))):
        b += path("M%d %dq-7 12 0 17q7 -5 0 -17Z" % (x, y), "#4FB6F0" if k % 2 else "#8FD4FA")
    b += line("M352 322Q380 330 396 366M356 334Q372 350 378 388", "#BFE8FF", 3, op=.9)
    b += ell(440, 590, 84, 8, "#B37F58", op=.5) + path("M560 470q10 -30 26 -4q-12 4 -26 4Z", "#57C06A") + path("M300 596q-8 -26 12 -26q16 0 10 26Z", "#D9703A") + line("M312 570V548", "#2E8F4A", 4) + leaf(312, 552, 22, 8, -40, "#57C06A") + leaf(312, 556, 22, 8, 220, "#57C06A")
    return svg(b, d)
