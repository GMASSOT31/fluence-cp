#!/usr/bin/env python3
"""Images de l'introduction « LE ZOO DES SAVOIRS » : une seule photo de lion (sources/lion.jpg, voir SOURCES.md)
animée image par image (mâchoire, crinière, caméra, lumière dorée, particules, titre).
Usage : python3 -I montage.py long|court <sortie.mkv>      (film sans son, sans perte)
        python3 -I montage.py image <long|court> <t> <sortie.png>   (une image, pour contrôler)"""
import sys, os, subprocess
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont, ImageFilter
ICI = os.path.dirname(os.path.abspath(__file__))
W, H, FPS = 1280, 720, 30
TITRE = "LE ZOO DES SAVOIRS"
rng = np.random.default_rng(11)

def ss(a, b, x):
    x = np.clip((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x)
def cles(t, pts):
    """Interpolation douce entre des clés (temps, valeur)."""
    ts = [p[0] for p in pts]; vs = [p[1] for p in pts]
    if t <= ts[0]: return vs[0]
    for i in range(1, len(ts)):
        if t <= ts[i]:
            return vs[i - 1] + (vs[i] - vs[i - 1]) * float(ss(ts[i - 1], ts[i], t))
    return vs[-1]

# ---------- le lion ----------
SRC = cv2.imread(os.path.join(ICI, "sources", "lion.jpg")).astype(np.float32) / 255.0   # 1920 x 1440, BGR
SH, SW = SRC.shape[:2]
yy, xx = np.mgrid[0:SH, 0:SW].astype(np.float32)
lum0 = cv2.GaussianBlur(SRC.max(axis=2), (0, 0), 6)
# fond de la photo (planches sombres) ramené au noir pur
cache = ss(0.07, 0.24, lum0) * (1 - ss(1400, 1640, xx)) * (1 - 0.0 * yy)
SRC = SRC * cache[..., None]
def poly(points, flou):
    m = np.zeros((SH, SW), np.float32); cv2.fillPoly(m, [np.array(points, np.int32)], 1.0)
    return cv2.GaussianBlur(m, (0, 0), flou)
# mâchoire du bas (et la zone qu'elle balaie), sans toucher à la lèvre du haut
CHARNIERE = np.array([770.0, 815.0], np.float32)
MACHOIRE = poly([(830, 800), (900, 790), (1000, 770), (1100, 760), (1160, 790), (1190, 850), (1170, 960), (1120, 1060), (1040, 1130), (930, 1150), (840, 1110), (790, 1000), (790, 880)], 28)
HAUT = poly([(600, 700), (800, 770), (900, 770), (1000, 748), (1090, 715), (1150, 742), (1172, 772), (1200, 740), (1260, 700), (1400, 600), (1400, 0), (600, 0)], 7)
MACHOIRE = MACHOIRE * (1 - HAUT)
CRINIERE = cv2.GaussianBlur((ss(0.2, 0.5, lum0) * (1 - poly([(640, 330), (1300, 420), (1320, 800), (1150, 1100), (850, 1150), (700, 900)], 60))).astype(np.float32), (0, 0), 20)
GUEULE = np.array([1150.0, 860.0])   # d'où part le souffle doré

def bruit(seed, n=6):
    r = np.random.default_rng(seed); return r.uniform(0, 6.28, n), r.uniform(0.6, 1.6, n)
PH1, FR1 = bruit(1); PH2, FR2 = bruit(2)
def tremble(t, ph, fr, f0):
    return sum(np.sin(2 * np.pi * f0 * fr[i] * t + ph[i]) for i in range(len(ph))) / len(ph)

def lion(t, P):
    """Image du lion (float, BGR, W x H) au temps t, selon les courbes P."""
    z = P["zoom"](t); cx, cy = P["centre"](t); sec = P["secousse"](t)
    cx += sec * 9 * tremble(t, PH1, FR1, 9); cy += sec * 7 * tremble(t, PH2, FR2, 8)
    rot = np.deg2rad(P["tete"](t))
    u, v = np.meshgrid((np.arange(W, dtype=np.float32) - W / 2) / z, (np.arange(H, dtype=np.float32) - H / 2) / z)
    c, s = np.cos(rot), np.sin(rot)
    mx = (cx + c * u - s * v).astype(np.float32); my = (cy + s * u + c * v).astype(np.float32)
    # mâchoire : rotation autour de la charnière, pondérée par le masque
    w = cv2.remap(MACHOIRE, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
    a = np.deg2rad(P["machoire"](t)) * w
    dx, dy = mx - CHARNIERE[0], my - CHARNIERE[1]
    ca, sa = np.cos(a), np.sin(a)
    mx = (CHARNIERE[0] + ca * dx - sa * dy).astype(np.float32); my = (CHARNIERE[1] + sa * dx + ca * dy).astype(np.float32)
    # crinière : ondulation lente, plus forte pendant le rugissement
    k = cv2.remap(CRINIERE, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT) * P["vent"](t)
    mx = mx + k * 5 * np.sin(my / 70 + t * 5.0 + np.sin(mx / 130 + t * 1.7) * 2)
    my = my + k * 3 * np.sin(mx / 90 - t * 4.0)
    return cv2.remap(SRC, mx.astype(np.float32), my.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT), (z, cx, cy)

OR = np.array([0.40, 0.76, 1.0], np.float32)       # doré (BGR)
UU, VV = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
VIGNETTE = (1 - 0.75 * ss(0.45, 1.05, np.hypot((UU - W * 0.5) / W, (VV - H * 0.5) / H * 1.25) * 1.6)).astype(np.float32)
def eclairer(L, t, P):
    lum = L.max(axis=2)
    L = L * 0.5 + (lum ** 1.08)[..., None] * OR * 0.62                        # étalonnage noir et or
    remplissage, contour = P["lumiere"](t), P["contour"](t)
    rim = ss(0.42, 0.85, lum)                                                 # les poils clairs s'allument d'abord
    I = L * (remplissage + contour * rim)[..., None]
    bx = P["balayage"](t)                                                     # pinceau de lumière qui traverse
    if bx is not None:
        I = I * (1 + 0.8 * np.exp(-((UU - bx - (VV - H / 2) * 0.35) / 150.0) ** 2))[..., None]
    I = I * (1 - P["bas"](t) * ss(0.34, 0.80, VV / H))[..., None]             # place sombre pour le titre
    return I * VIGNETTE[..., None]
def halo(I, force=0.55):
    small = cv2.resize(np.clip(I - 0.55, 0, None), (W // 4, H // 4), interpolation=cv2.INTER_AREA)
    g = cv2.GaussianBlur(small, (0, 0), 6) + 0.6 * cv2.GaussianBlur(small, (0, 0), 18)
    return I + force * cv2.resize(g, (W, H), interpolation=cv2.INTER_LINEAR)

# ---------- particules dorées ----------
def tampon(r, dur):
    n = int(r * 3) | 1; y, x = np.mgrid[0:n, 0:n] - n // 2; d = np.hypot(x, y) / r
    return (np.exp(-d * d * 2.2) if not dur else (1 - ss(0.82, 1.0, d)) * (0.55 + 0.45 * ss(0.6, 1.0, d))).astype(np.float32)
NP = 230
PX, PY = rng.uniform(-0.1, 1.1, NP), rng.uniform(0, 1, NP)
PZ = rng.uniform(0, 1, NP) ** 1.6                       # 0 = loin (net, petit), 1 = près (grand, flou)
PPH, PSP = rng.uniform(0, 6.28, NP), rng.uniform(0.5, 1.5, NP)
TAMPONS = {}
def poser(img, x, y, r, a, dur=False):
    key = (round(r * 2) / 2, dur)
    if key not in TAMPONS: TAMPONS[key] = tampon(max(key[0], 0.8), dur)
    s = TAMPONS[key]; n = s.shape[0]; x0, y0 = int(round(x)) - n // 2, int(round(y)) - n // 2
    xa, ya, xb, yb = max(x0, 0), max(y0, 0), min(x0 + n, W), min(y0 + n, H)
    if xa >= xb or ya >= yb: return
    img[ya:yb, xa:xb] += s[ya - y0:yb - y0, xa - x0:xb - x0, None] * (OR * a)
NS = 140                                                # souffle du rugissement
SA, SV, ST = rng.normal(-0.25, 0.5, NS), rng.uniform(260, 900, NS), rng.uniform(0, 0.9, NS)
SR_, SL = rng.uniform(1.0, 2.6, NS), rng.uniform(0.8, 1.7, NS)
def particules(img, t, P, cam):
    q = P["poussiere"](t)
    if q > 0:
        for i in range(NP):
            z = PZ[i]; v = 0.012 + 0.05 * z
            x = ((PX[i] + t * v * 0.6 + 0.01 * np.sin(t * PSP[i] + PPH[i])) % 1.2 - 0.1) * W
            y = ((PY[i] - t * v * (0.5 + PSP[i] * 0.4)) % 1.0) * H
            sc = 0.55 + 0.45 * np.sin(t * 2.2 * PSP[i] + PPH[i])
            if z > 0.72: poser(img, x, y, 10 + 34 * (z - 0.72) / 0.28, q * 0.038 * (0.5 + 0.5 * sc), True)
            else: poser(img, x, y, 1.0 + 2.6 * z, q * (0.25 + 0.6 * sc) * (0.5 + z))
    t0 = P["souffle"]
    if t0 is not None and t > t0:
        zc, cx, cy = cam; gx, gy = (GUEULE[0] - cx) * zc + W / 2, (GUEULE[1] - cy) * zc + H / 2
        for i in range(NS):
            a = t - t0 - ST[i]
            if a <= 0 or a > SL[i]: continue
            d = SV[i] * (1 - np.exp(-a * 2.2)) / 2.2
            poser(img, gx + np.cos(SA[i]) * d, gy + np.sin(SA[i]) * d - 14 * a * a, SR_[i] * (1 + a), 0.9 * (1 - a / SL[i]) ** 1.5)

# ---------- le titre ----------
def titre_calque():
    """Titre en or métallique (dessiné en grand puis réduit) : renvoie couleur (BGR) et opacité, W x H."""
    K = 2; big = Image.new("L", (W * K, H * K), 0); d = ImageDraw.Draw(big)
    f = ImageFont.truetype(os.path.join(ICI, "polices", "cinzel-latin-700-normal.woff"), 64 * K)
    esp = 9 * K; larg = sum(f.getlength(c) for c in TITRE) + esp * (len(TITRE) - 1); x = (W * K - larg) / 2; yb = int(H * K * 0.735)
    for c in TITRE:
        d.text((x, yb), c, font=f, fill=255, anchor="ls"); x += f.getlength(c) + esp
    a = np.asarray(big, np.float32) / 255
    box = np.argwhere(a > 0.5); y0, y1 = box[:, 0].min(), box[:, 0].max()
    v = np.clip((np.arange(H * K, dtype=np.float32) - y0) / (y1 - y0), 0, 1)
    # dégradé vertical de métal poli : clair, or, ombre, reflet, or sombre
    pts = [(0, (1.0, 0.96, 0.80)), (0.30, (0.98, 0.80, 0.42)), (0.52, (0.62, 0.40, 0.12)), (0.60, (1.0, 0.90, 0.58)), (1.0, (0.70, 0.47, 0.15))]
    col = np.zeros((H * K, 3), np.float32)
    for ch in range(3): col[:, ch] = np.interp(v, [p[0] for p in pts], [p[1][ch] for p in pts])
    rgb = np.repeat(col[:, None, :], W * K, axis=1)
    # biseau : lumière venue d'en haut à gauche
    b = cv2.GaussianBlur(a, (0, 0), 2.2 * K / 2); gx = cv2.Sobel(b, cv2.CV_32F, 1, 0, ksize=3); gy = cv2.Sobel(b, cv2.CV_32F, 0, 1, ksize=3)
    rgb = np.clip(rgb * (1 + 1.6 * (-gx - gy))[..., None], 0, 1.4)
    # filet doré sous le titre
    fy = y1 + 26 * K; fl = np.zeros_like(a); demi = larg * 0.36
    xs = np.arange(W * K, dtype=np.float32) - W * K / 2
    fl[int(fy):int(fy) + K, :] = np.clip(1 - (np.abs(xs) / demi) ** 2, 0, 1)
    rgbf = np.maximum(rgb * a[..., None], fl[..., None] * np.array([0.95, 0.78, 0.42], np.float32)); al = np.maximum(a, fl)
    rgbf = cv2.resize(rgbf, (W, H), interpolation=cv2.INTER_AREA)[..., ::-1]; al = cv2.resize(al, (W, H), interpolation=cv2.INTER_AREA)
    return np.ascontiguousarray(rgbf), al
T_RGB, T_A = titre_calque()
T_LUEUR = cv2.GaussianBlur(T_A, (0, 0), 14) * 0.5 + cv2.GaussianBlur(T_A, (0, 0), 40) * 0.5
def titre(img, t, P):
    a = P["titre"](t)
    if a <= 0: return img
    g = 1.0 + 0.07 * (1 - ss(0, 1, a))                       # arrive de très près, se pose
    M = np.float32([[g, 0, (1 - g) * W / 2], [0, g, (1 - g) * H * 0.7]])
    rgb = cv2.warpAffine(T_RGB, M, (W, H)); al = cv2.warpAffine(T_A, M, (W, H)); lu = cv2.warpAffine(T_LUEUR, M, (W, H))
    fl = (1 - a) * 5
    if fl > 0.3: rgb = cv2.GaussianBlur(rgb, (0, 0), fl); al = cv2.GaussianBlur(al, (0, 0), fl)
    img = img * (1 - 0.55 * a * ss(0.0, 0.5, lu))[..., None] + lu[..., None] * OR * 0.30 * a      # ombre puis lueur
    bx = P["reflet"](t)
    if bx is not None: rgb = rgb * (1 + 1.5 * np.exp(-((UU - bx - (VV - H * 0.7) * 0.6) / 70.0) ** 2))[..., None]
    return img * (1 - al * a)[..., None] + rgb * a

# ---------- les deux films ----------
def film_long():
    return dict(duree=6.0,
        zoom=lambda t: 0.675 + 0.075 * (t / 6.0) + 0.035 * ss(2.25, 2.7, t) - 0.02 * ss(4.0, 5.4, t),
        centre=lambda t: (935 + 25 * ss(0, 6, t) + 22 * ss(2.25, 2.7, t), 662 - 14 * ss(2.25, 2.7, t) + 30 * ss(4.0, 5.2, t)),
        tete=lambda t: cles(t, [(0, 1.5), (2.1, 2.2), (2.35, 3.2), (2.75, -1.6), (3.9, -1.0), (4.8, 0.6), (6, 0.8)]),
        machoire=lambda t: cles(t, [(0, 9), (1.9, 8), (2.3, 9.5), (2.72, -7), (3.0, -5.5), (3.6, -6), (4.5, 5), (6, 7)]) + (0.6 * tremble(t, PH1, FR1, 13) * ss(2.6, 2.9, t) * (1 - ss(3.5, 4.0, t))),
        secousse=lambda t: ss(2.45, 2.75, t) * (1 - ss(3.2, 4.1, t)),
        vent=lambda t: 0.35 + 1.0 * ss(2.4, 2.8, t) * (1 - ss(3.6, 4.6, t)),
        lumiere=lambda t: cles(t, [(0, 0), (1.1, 0.0), (2.2, 0.26), (2.7, 0.74), (3.8, 0.68), (4.7, 0.17), (6, 0.11)]),
        contour=lambda t: cles(t, [(0, 0), (0.7, 0), (1.7, 0.42), (2.7, 0.36), (3.8, 0.3), (4.7, 0.13), (6, 0.08)]),
        balayage=lambda t: (-300 + (t - 0.9) / 1.6 * (W + 500)) if 0.9 < t < 2.5 else None,
        bas=lambda t: 0.97 * ss(3.9, 4.7, t),
        poussiere=lambda t: ss(0.1, 1.2, t) * (1 - 0.35 * ss(4.2, 5.2, t)),
        souffle=2.5,
        titre=lambda t: float(ss(4.05, 4.75, t)),
        reflet=lambda t: (150 + (t - 4.7) / 0.9 * (W - 100)) if 4.7 < t < 5.6 else None,
        fondu=lambda t: 1.0)
def film_court():
    return dict(duree=1.4,
        zoom=lambda t: 0.74 + 0.03 * t,
        centre=lambda t: (975, 655 + 26 * ss(0.2, 0.9, t)),
        tete=lambda t: -1.4 + 1.5 * ss(0.2, 1.2, t),
        machoire=lambda t: cles(t, [(0, -6), (0.3, -5.5), (1.0, 4), (1.4, 6)]),
        secousse=lambda t: 0.7 * (1 - ss(0.0, 0.45, t)),
        vent=lambda t: 1.2 - 0.8 * ss(0.2, 1.0, t),
        lumiere=lambda t: cles(t, [(0, 0), (0.14, 0.74), (0.35, 0.68), (0.85, 0.17), (1.4, 0.12)]),
        contour=lambda t: cles(t, [(0, 0.1), (0.14, 0.36), (0.85, 0.13), (1.4, 0.08)]),
        balayage=lambda t: None,
        bas=lambda t: 0.97 * ss(0.25, 0.7, t),
        poussiere=lambda t: ss(0, 0.2, t),
        souffle=-0.35,
        titre=lambda t: float(ss(0.28, 0.72, t)),
        reflet=lambda t: (150 + (t - 0.7) / 0.6 * (W - 100)) if 0.7 < t < 1.3 else None,
        fondu=lambda t: 1.0)
FILMS = {"long": film_long, "court": film_court}

def image(t, P, grain=True):
    L, cam = lion(t, P); I = eclairer(L, t, P)
    particules(I, t, P, cam); I = halo(I); I = titre(I, t, P)
    I = I * P["fondu"](t)
    I = 1 - np.exp(-I * 1.25)                         # épaule douce : pas de blanc brûlé
    I = I / (1 - np.exp(-1.25)) * 0.93
    if grain: I = I + np.random.default_rng(int(t * 1000)).normal(0, 0.004, I.shape).astype(np.float32)
    return (np.clip(I, 0, 1) * 255 + 0.5).astype(np.uint8)

if __name__ == "__main__":
    if sys.argv[1] == "image":
        cv2.imwrite(sys.argv[4], image(float(sys.argv[3]), FILMS[sys.argv[2]]())); sys.exit()
    P = FILMS[sys.argv[1]](); n = int(round(P["duree"] * FPS))
    ff = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", "%dx%d" % (W, H), "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-qp", "0", "-preset", "veryfast", "-pix_fmt", "yuv444p", sys.argv[2]], stdin=subprocess.PIPE)
    for i in range(n):
        ff.stdin.write(image(i / FPS, P).tobytes())
        if i % 30 == 0: print("image", i, "/", n, flush=True)
    ff.stdin.close(); ff.wait()
