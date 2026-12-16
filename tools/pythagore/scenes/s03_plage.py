"""03 La plage : à genoux dans le sable, le lionceau bâtit un grand château."""
from lib import *

def scene():
    d = grad("a", "#6CCBF5", "#CDF0FF") + grad("b", "#3D9BE8", "#62C3F2")
    b = rect(0, 0, 600, 210, "url(#a)")
    b += circ(92, 84, 46, "#FFE27A") + circ(92, 84, 32, "#FFD23F")
    for i in range(12): a = math.radians(i * 30); b += line("M%s %sL%s %s" % (n(92 + 56 * math.cos(a)), n(84 + 56 * math.sin(a)), n(92 + 70 * math.cos(a)), n(84 + 70 * math.sin(a))), "#FFD23F", 5)
    b += cloud(280, 62, 1) + cloud(480, 110, 1.15) + cloud(200, 150, .7, op=.85)
    b += line("M360 40q8 -9 16 0q8 -9 16 0M410 66q7 -8 14 0q7 -8 14 0M556 44q7 -8 14 0q7 -8 14 0", "#3A4A6B", 3)
    # la mer
    b += rect(0, 205, 600, 210, "url(#b)")
    for k, y in enumerate((228, 258, 290, 322, 356, 388)):
        dd = "M%d %d" % (-30 + (k % 2) * 25, y) + "".join("q12 -9 25 0t25 0" for _ in range(13)); b += line(dd, "#fff", 3.5, op=.5 + .06 * k)
    b += poly([(196, 204), (252, 204), (242, 222), (206, 222)], "#E8433B") + poly([(224, 200), (224, 150), (256, 200)], "#fff") + poly([(220, 200), (220, 162), (198, 200)], "#FFD23F")
    # le sable
    b += path("M0 404Q150 388 300 402T600 398V600H0Z", "#F5D48A") + path("M0 404Q150 388 300 402T600 398V414Q450 406 300 414T0 416Z", "#FBE6B0")
    r = rnd(3)
    for _ in range(46): b += circ(r.uniform(5, 595), r.uniform(430, 595), r.uniform(1.6, 3.4), "#E3B866")
    # parasol et serviette
    b += line("M70 566L96 250", "#8A5A3A", 7)
    b += path("M96 250Q-30 232 -42 330Q-10 300 22 322Q50 292 84 316Q112 290 150 312Q176 286 214 304Q200 220 96 250Z", "#E8433B") + path("M96 250Q40 262 22 322Q50 292 84 316Z", "#fff") + path("M96 250Q130 262 150 312Q176 286 214 304Q190 240 96 250Z", "#fff", op=.92) + circ(96, 247, 7, "#FFD23F")
    b += poly([(0, 520), (120, 506), (150, 566), (0, 590)], "#4FC3B8") + poly([(0, 540), (128, 524), (135, 538), (0, 556)], "#fff", op=.8)
    # le château
    S1, S2, S3 = "#E9B96A", "#D7A04C", "#C48B3A"
    b += rect(350, 384, 220, 150, S1) + rect(338, 300, 62, 236, S2) + rect(520, 300, 62, 236, S2) + rect(420, 250, 82, 150, S1)
    for x0, w, y in ((338, 62, 300), (520, 62, 300), (420, 82, 250)):
        for k in range(3): b += rect(x0 + k * (w - 14) / 2, y - 14, 14, 16, S2 if w == 62 else S1)
    for x in (362, 382, 402, 424, 446, 508, 532, 552): b += rect(x - 6, 372, 12, 14, S1)
    b += path("M436 534V470Q461 436 486 470V534Z", S3) + rect(451, 286, 20, 30, S3, 10) + rect(360, 340, 16, 26, S3, 8) + rect(543, 340, 16, 26, S3, 8)
    for x, y in ((372, 430), (410, 500), (540, 450), (498, 420), (556, 510), (392, 462)): b += rect(x - 9, y - 5, 18, 10, S2, 3)
    for x, y, c in ((369, 286, "#E8433B"), (551, 286, "#4FB6F0"), (461, 236, "#8E6BE0")):
        b += line("M%d %dV%d" % (x, y, y - 44), "#8A5A3A", 4) + poly([(x, y - 44), (x + 28, y - 34), (x, y - 24)], c)
    b += path("M318 540Q460 520 600 540V560H318Z", "#EBC57A")
    # seau, coquillages, étoile de mer, crabe, ballon
    b += poly([(250, 470), (306, 470), (298, 528), (258, 528)], "#3CC4B4") + rect(246, 462, 64, 12, "#2FA89A", 5) + path("M252 464Q278 426 304 464", "none", stroke="#E8433B", sw=4)
    b += star(64, 478, 20, "#FF8A5C", .5) + circ(64, 478, 4, "#FFB08A")
    b += g(ell(0, 0, 22, 15, "#E8433B") + circ(-9, -15, 5, "#fff") + circ(9, -15, 5, "#fff") + circ(-9, -15, 2.2, "#3A2A1A") + circ(9, -15, 2.2, "#3A2A1A") + line("M-20 -4L-34 -14M20 -4L34 -14M-18 8L-30 16M18 8L30 16", "#E8433B", 5) + circ(-36, -18, 6, "#E8433B") + circ(36, -18, 6, "#E8433B"), "translate(210 560)")
    b += circ(510, 566, 26, "#fff") + path("M510 540A26 26 0 0 1 536 566L510 566Z", "#E8433B") + path("M510 592A26 26 0 0 1 484 566L510 566Z", "#4FB6F0") + path("M510 540A26 26 0 0 0 484 566L510 566Z", "#FFD23F")
    for x, y, c in ((400, 578, "#FFB6D0"), (316, 584, "#fff"), (160, 446, "#FFD9E6")): b += path("M%d %dq-12 -20 0 -24q12 4 0 24Z" % (x, y), c) + line("M%d %dv-18" % (x, y - 3), "#E59AB6", 1.6)
    # le lionceau et sa pelle
    b += lion(218, 262, 1.95, hl=(196, 388), hr=(306, 356), jambes="genoux", humeur="langue", regard=(2.5, 1.5), queue=-1)
    b += line("M300 372L330 316", "#8A5A3A", 7) + path("M322 316L342 322L352 284Q338 270 324 286Z", "#4FB6F0") + circ(304, 362, 12.5, PATTE)
    return svg(b, d)
