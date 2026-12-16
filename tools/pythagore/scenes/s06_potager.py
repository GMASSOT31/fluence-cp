"""06 Le potager : le lionceau tire de toutes ses forces sur une carotte géante."""
from lib import *

def scene():
    d = grad("a", "#86D4F7", "#E2F6FF") + grad("b", "#9A6A44", "#7C5132")
    b = rect(0, 0, 600, 340, "url(#a)")
    for k in range(9):   # rayons du soleil dans tout le ciel
        a1, a2 = math.radians(96 + k * 22), math.radians(104 + k * 22)
        b += poly([(520, 70), (520 + 700 * math.cos(a1), 70 + 700 * math.sin(a1)), (520 + 700 * math.cos(a2), 70 + 700 * math.sin(a2))], "#fff", op=.3)
    b += circ(520, 70, 40, "#FFE27A") + circ(520, 70, 28, "#FFD23F") + cloud(60, 62, 1.1) + cloud(356, 122, .85) + cloud(250, 34, .6, op=.9) + cloud(430, 186, .6, op=.9) + cloud(572, 168, .7, op=.9)
    b += line("M150 30q8 -9 16 0q8 -9 16 0M330 40q7 -8 14 0q7 -8 14 0M420 74q7 -8 14 0q7 -8 14 0M20 132q7 -8 14 0q7 -8 14 0M500 150q6 -7 12 0q6 -7 12 0", "#3A4A6B", 3)
    # cerf-volant accroché à l'épouvantail
    b += line("M152 200Q210 190 236 130", "#8A5A3A", 2) + poly([(236, 86), (262, 118), (236, 158), (210, 118)], "#E8433B") + poly([(236, 86), (262, 118), (236, 118)], "#FFD23F") + poly([(236, 118), (236, 158), (210, 118)], "#F2A03D")
    b += line("M236 158q10 12 0 22q-10 10 0 22", "#8E6BE0", 3) + poly([(230, 176), (244, 172), (240, 184)], "#8E6BE0") + poly([(228, 198), (242, 196), (236, 208)], "#4FB6F0")
    b += path("M0 300Q110 220 240 280T460 250T600 280V350H0Z", "#9BDB8F") + path("M0 320Q200 270 380 310T600 300V350H0Z", "#7CCB7A")
    # l'épouvantail
    b += line("M96 330V150M40 200H152", "#8A5A3A", 8) + path("M58 196H134L126 262H66Z", "#E8433B") + rect(72, 222, 14, 14, "#FFD23F") + rect(104, 240, 14, 14, "#4FB6F0") + circ(96, 164, 24, "#F6D58E") + path("M62 148H130L112 110H80Z", "#C98A4B") + rect(54, 144, 84, 9, "#A8703A", 4) + circ(88, 162, 3, "#3A2A1A") + circ(104, 162, 3, "#3A2A1A") + line("M86 174Q96 181 106 174", "#3A2A1A", 2.5)
    b += line("M40 200l-12 -8M40 200l-13 3M40 200l-9 11M152 200l12 -8M152 200l13 3M152 200l9 11", "#E3B866", 3)
    # la palissade
    for k in range(17):
        x = k * 38 - 6; b += poly([(x, 338), (x, 262), (x + 14, 246), (x + 28, 262), (x + 28, 338)], "#F4E3C6" if k % 2 else "#EAD3AC")
    b += rect(0, 276, 600, 9, "#D9B98A") + rect(0, 312, 600, 9, "#D9B98A")
    # la terre et ses sillons
    b += rect(0, 336, 600, 264, "url(#b)")
    for k in range(6): y = 360 + k * 44; b += path("M0 %dQ150 %d 300 %dT600 %dV%dQ450 %d 300 %dT0 %dZ" % (y, y - 12, y, y, y + 12, y + 2, y + 12, y + 12), "#B07A50", op=.55)
    for x, y, t in semis(4, 0, 350, 600, 600, 50, 1, 8): b += ell(x, y, 3 + 3 * t, 2 + 1.5 * t, "#6B4630")
    # salades
    for x, y in ((40, 392), (112, 400), (36, 478), (110, 486), (520, 500), (586, 512)):
        b += circ(x, y, 26, "#57C06A") + circ(x - 8, y - 6, 15, "#7BD389") + circ(x + 9, y - 2, 13, "#8FE39A") + circ(x, y + 6, 10, "#A9EDB0")
    # tomates sur leurs tuteurs
    for x in (486, 546):
        b += line("M%d 452V330" % x, "#C98A4B", 5) + line("M%d 440q-22 -30 0 -52q22 -28 0 -52" % x, "#3FAE5A", 6)
        for dx, dy in ((-16, -18), (14, -44), (-12, -76), (15, -98)): b += circ(x + dx, 452 + dy, 11, "#E8433B") + circ(x + dx - 3, 452 + dy - 4, 3, "#FF8A7A")
        b += leaf(x, 372, 26, 9, -150, "#57C06A") + leaf(x, 398, 26, 9, -30, "#57C06A")
    # citrouilles
    for x, y, s2 in ((430, 560, 1), (330, 580, .7)):
        b += g(ell(0, 0, 44, 32, "#F2892E") + ell(-18, 0, 20, 30, "#F5A04A") + ell(18, 0, 20, 30, "#F5A04A") + ell(0, 0, 14, 32, "#F7B565") + rect(-5, -42, 10, 14, "#3FAE5A", 3) + line("M4 -36q18 -8 24 6", "#3FAE5A", 3), "translate(%d %d) scale(%s)" % (x, y, n(s2)))
    # petites carottes, taupe
    for x in (190, 232, 562):
        b += poly([(x - 9, 520), (x + 9, 520), (x, 548)], "#F27B35") + leaf(x, 520, 26, 7, -90, "#57C06A") + leaf(x, 520, 22, 6, -60, "#3FAE5A") + leaf(x, 520, 22, 6, -120, "#3FAE5A")
    b += ell(160, 590, 46, 16, "#6B4630") + path("M132 590Q132 548 160 548T188 590Z", "#8D6E63") + ell(160, 574, 9, 7, "#FFB6C8") + circ(149, 562, 3, "#3A2A1A") + circ(171, 562, 3, "#3A2A1A")
    # la carotte géante et le lionceau qui tire
    b += ell(404, 470, 62, 16, "#6B4630")
    b += path("M346 474Q340 392 404 388T462 474Z", "#F27B35") + path("M346 474Q340 392 404 388Q372 400 368 474Z", "#F5924E") + line("M372 420h30M412 440h26M380 456h22", "#D9601F", 4)
    for a, L, W, c in ((-128, 150, 30, "#3FAE5A"), (-100, 170, 34, "#57C06A"), (-74, 160, 32, "#3FAE5A"), (-52, 130, 26, "#57C06A"), (-150, 110, 24, "#57C06A")):
        b += leaf(404, 396, L, W, a, c, "#8FE39A")
    b += lion(250, 268, 2, hl=(330, 322), hr=(352, 296), jambes=((-20, 78), (8, 80)), humeur="langue", regard=(2.5, 0), queue=-1, corps_angle=-13)
    b += circ(330, 322, 13, PATTE) + circ(352, 296, 13, PATTE)
    b += line("M296 214l14 -12M306 232l18 -6M204 420l-16 8", "#fff", 4, op=.9)
    for x, y in ((372, 486), (438, 482), (352, 470), (456, 468)): b += circ(x, y, 5, "#6B4630")
    # escargot et papillon
    b += circ(112, 372, 12, "#F2A03D") + circ(112, 372, 6, "#F7C77A") + path("M96 384H132Q140 384 138 372", "none", stroke="#F6D58E", sw=7, cap="round") + line("M138 370l3 -9M134 370l-2 -9", "#F6D58E", 2.5)
    b += g(ell(-9, -4, 10, 13, "#FF7EB6") + ell(9, -4, 10, 13, "#FF7EB6") + ell(-7, 9, 7, 8, "#F25C9A") + ell(7, 9, 7, 8, "#F25C9A") + rect(-1.6, -12, 3.2, 26, "#3A2A1A", 1.6), "translate(300 190) rotate(-14)")
    return svg(b, d)
