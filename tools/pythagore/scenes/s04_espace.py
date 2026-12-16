"""04 L'espace : le lionceau astronaute plante son drapeau sur la Lune."""
from lib import *

def scene():
    d = grad("a", "#161046", "#4A2382") + grad("b", "#D9D3EC", "#A9A1C9")
    b = rect(0, 0, 600, 600, "url(#a)")
    for x, y, t in semis(11, 0, 0, 600, 450, 50, 1, 9):
        b += circ(x, y, 1.4 + 2 * t, ("#fff", "#FFE9A8", "#BFD9FF")[int(t * 3)])
    for x, y, s in ((60, 250, 9), (330, 60, 11), (560, 300, 8), (150, 40, 7), (420, 330, 7), (250, 150, 6)): b += star(x, y, s, "#FFF3B0", .32, 4)
    # planète à anneau, Terre, comète
    b += circ(110, 120, 52, "#FF9D5C") + path("M62 100Q110 82 158 104M60 126Q110 112 162 130M72 150Q112 140 150 152", "none", stroke="#F26B5E", sw=7, cap="round", op=.7) + ell(110, 122, 88, 18, "none", stroke="#FFE27A", sw=6, tr="rotate(-16 110 122)") + path("M58 118A52 52 0 0 1 162 110", "none", stroke="#FF9D5C", sw=12)
    b += circ(498, 96, 44, "#4FB6F0") + path("M468 76q14 -16 30 -6q4 14 -12 20q-12 4 -18 -14ZM500 110q20 -10 30 6q-4 16 -22 14q-12 -6 -8 -20ZM520 64q10 0 14 10q-8 4 -14 -10Z", "#57C06A") + circ(498, 96, 44, "none", stroke="#BFE8FF", sw=3, op=.6)
    b += line("M300 196L372 160", "#BFD9FF", 5, op=.6) + line("M318 200L372 172", "#fff", 3, op=.5) + circ(300, 198, 8, "#fff")
    # la Lune
    b += path("M0 452Q300 386 600 452V600H0Z", "url(#b)")
    for x, y, rx in ((70, 520, 34), (190, 566, 26), (330, 500, 30), (470, 556, 40), (560, 486, 22), (250, 470, 14), (410, 458, 12), (120, 462, 12)):
        b += ell(x, y, rx, rx * .36, "#8E86B3") + ell(x, y + 2.5, rx * .8, rx * .22, "#7A729F")
    for x, y, t in semis(5, 0, 450, 600, 600, 50, 1, 10): b += ell(x, y, 5 + 5 * t, 2.5 + 2 * t, "#8E86B3", op=.8)
    # la fusée
    F = path("M0 -150Q46 -96 44 -10V70H-44V-10Q-46 -96 0 -150Z", "#F4F6FA") + path("M0 -150Q30 -116 38 -84H-38Q-30 -116 0 -150Z", "#E8433B") + circ(0, -40, 23, "#2E8FCB") + circ(0, -40, 16, "#8FD4FA") + circ(-5, -46, 5, "#fff", op=.8)
    F += path("M-44 10L-84 84H-44Z", "#E8433B") + path("M44 10L84 84H44Z", "#E8433B") + rect(-30, 70, 60, 16, "#6B7785", 4) + rect(-44, 22, 88, 9, "#FFD23F") + line("M-8 40V66M8 40V66", "#C9D1DC", 3)
    b += g(F, "translate(486 368) rotate(6)")
    b += line("M440 448L452 398M462 452L474 402M444 432H466M448 414H470", "#C9D1DC", 4)
    # petit habitant
    b += path("M30 466Q30 420 62 420T94 466Z", "#7BD389") + circ(62, 440, 11, "#fff") + circ(64, 441, 5, "#3A2A1A") + line("M50 424L42 404M74 424L82 404", "#7BD389", 4) + circ(42, 402, 5, "#FFD23F") + circ(82, 402, 5, "#FFD23F") + line("M54 456Q62 462 70 456", "#2E8F4A", 2.5)
    # le drapeau
    b += line("M346 446V176", "#E6EAF2", 6) + path("M346 180Q382 166 414 182T482 180V246Q446 262 414 246T346 244Z", "#3CC4B4") + star(410, 214, 20, "#FFD23F") + circ(346, 174, 7, "#FFD23F")
    # le lionceau en scaphandre
    bulle = circ(0, -3, 39, "#BFE8FF", op=.3)   # la bulle du casque passe derrière la tête : ses couleurs restent celles de la mascotte
    casque = circ(0, -3, 39, "none", stroke="#F4F6FA", sw=4.5) + path("M-30 -20Q-22 -34 -8 -38", "none", stroke="#fff", sw=4, cap="round", op=.9)
    combi = path("M-18 30Q0 22 18 30L19 58Q0 70 -19 58Z", "#F4F6FA") + rect(-9, 38, 18, 13, "#4FB6F0", 3) + circ(-4, 44.5, 2.2, "#E8433B") + circ(4, 44.5, 2.2, "#FFD23F") + rect(-17, 25, 34, 8, "#C9D1DC", 4)
    b += lion(222, 250, 2.1, hl=(150, 196), hr=(342, 300), humeur="ouvert", regard=(1.5, -1), queue=-1, dessus=casque, dessous=bulle, habit=combi, ventre=False, manche="#F4F6FA", jambes=((-13, 78), (11, 80)))
    b += circ(342, 300, 13, PATTE)
    b += ell(222, 424, 54, 9, "#7A729F", op=.5)
    return svg(b, d)
