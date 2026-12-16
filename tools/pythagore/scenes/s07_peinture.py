"""07 L'atelier de peinture : béret sur la tête, le lionceau peint un arc-en-ciel sur son chevalet."""
from lib import *

def scene():
    d = grad("a", "#D8D1F6", "#C5BCEF")
    b = rect(0, 0, 600, 600, "url(#a)")
    # taches de couleur sur le mur
    for (x, y, t), c in zip(semis(21, 0, 0, 600, 440, 100, 2, 14), ("#FF7EB6", "#FFD23F", "#4FB6F0", "#57C06A", "#F2A03D", "#8E6BE0", "#3CC4B4", "#E8433B") * 8):
        b += circ(x, y, 7 + 9 * t, c, op=.55) + circ(x + 14 + 8 * t, y - 9, 3 + 3 * t, c, op=.55)
    # fenêtre
    b += rect(26, 40, 170, 190, "#fff", 10) + rect(38, 52, 146, 166, "#8FD4FA") + circ(150, 92, 20, "#FFD23F") + path("M38 190Q80 150 120 180T184 170V218H38Z", "#7CCB7A") + rect(108, 52, 6, 166, "#fff") + rect(38, 132, 146, 6, "#fff")
    # cadres
    b += rect(246, 34, 96, 80, "#F2A03D", 6) + rect(256, 44, 76, 60, "#FFF6E6") + heart(294, 70, 16, "#E8433B")
    b += rect(470, 30, 104, 84, "#3CC4B4", 6) + rect(480, 40, 84, 64, "#FFF6E6") + flower(522, 68, 12, "#8E6BE0") + line("M522 82V102", "#3FAE5A", 4)
    # plancher
    b += rect(0, 440, 600, 160, "#E0A868")
    for k in range(4): b += rect(0, 440 + k * 42, 600, 3, "#C98A4B")
    for k, x in enumerate((60, 210, 380, 520, 130, 300, 450, 20, 250, 420, 570, 160)): b += rect(x, 443 + (k % 4) * 42, 3, 39, "#C98A4B")
    b += rect(0, 434, 600, 9, "#8E6BE0")
    for x, y, rx, c in ((90, 520, 30, "#4FB6F0"), (330, 560, 34, "#FF7EB6"), (540, 500, 24, "#FFD23F"), (220, 480, 16, "#57C06A"), (450, 580, 20, "#E8433B")): b += ell(x, y, rx, rx * .38, c) + circ(x + rx + 8, y + 4, 5, c)
    # le chevalet et la toile
    b += line("M352 470L420 120M560 470L492 120M456 120V500", "#A8703A", 12) + rect(340, 330, 232, 14, "#8A5A3A", 4)
    b += rect(346, 138, 220, 190, "#FFFDF5", 4) + rect(346, 138, 220, 190, "none", stroke="#D9C7A3", sw=5, rx=4)
    for k, c in enumerate(("#E8433B", "#F2A03D", "#FFD23F", "#57C06A", "#4FB6F0", "#8E6BE0")):
        rr = 86 - k * 10; b += path("M%s 286A%s %s 0 0 1 %s 286" % (n(452 - rr), n(rr), n(rr), n(452 + rr)), "none", stroke=c, sw=10.5)
    b += circ(382, 176, 17, "#FFD23F") + path("M350 324V298Q400 270 452 296T562 290V324Z", "#7CCB7A") + cloud(520, 180, .5, "#DDEBFA")
    # pots de peinture, tabouret, pinceaux
    for x, c in ((300, "#E8433B"), (352, "#4FB6F0"), (404, "#FFD23F")):
        b += rect(x - 22, 520, 44, 46, "#DDE3EA", 5) + ell(x, 520, 22, 7, c) + path("M%d 524q4 22 0 30q-8 -10 0 -30Z" % (x - 16), c)
    b += rect(498, 470, 84, 12, "#C98A4B", 4) + line("M508 482L500 580M572 482L580 580", "#A8703A", 8) + rect(520, 430, 40, 40, "#8FD4FA", 6, op=.9)
    b += line("M530 432L522 386M540 432V378M550 432L560 390", "#A8703A", 4) + circ(522, 384, 5, "#E8433B") + circ(540, 376, 5, "#57C06A") + circ(560, 388, 5, "#8E6BE0")
    # le lionceau peintre : béret, blouse, palette, pinceau
    beret = ell(2, -27, 29, 12, "#E8433B") + ell(-6, -31, 19, 9, "#F26B5E") + line("M4 -39l5 -8", "#C7342D", 4)
    blouse = path("M-18 30Q0 24 18 30L20 60Q0 70 -20 60Z", "#4FB6F0") + circ(-8, 44, 3, "#FFD23F") + circ(6, 54, 3.5, "#FF7EB6") + circ(8, 40, 2.5, "#fff")
    b += lion(206, 250, 2, hl=(128, 346), hr=(318, 268), humeur="langue", regard=(2.5, -.5), queue=-1, dessus=beret, habit=blouse, ventre=False, jambes="marche")
    b += g(path("M-46 0Q-46 -30 0 -30T50 -4Q54 22 16 26T-46 0Z", "#E9C48A") + ell(22, 6, 9, 7, "#D8D1F6") + circ(-26, -6, 7, "#E8433B") + circ(-8, -16, 7, "#FFD23F") + circ(12, -14, 7, "#4FB6F0") + circ(-14, 10, 7, "#57C06A") + circ(30, -8, 5, "#8E6BE0"), "translate(118 352) rotate(-18)")
    b += circ(134, 344, 13, PATTE)
    b += line("M312 274L364 250", "#8A5A3A", 6) + path("M360 244L378 240L372 258Z", "#8E6BE0") + circ(318, 270, 13, PATTE)
    b += circ(246, 430, 6, "#FF7EB6") + circ(170, 452, 5, "#4FB6F0")
    return svg(b, d)
