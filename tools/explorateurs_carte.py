#!/usr/bin/env python3
"""Les Explorateurs : fabrique une carte du jeu (explorateurs/cartes/<id>/carte.json) à partir d'un extrait OpenStreetMap.

    python3 -I tools/explorateurs_carte.py paris --telecharge          # télécharge l'extrait public (api.openstreetmap.org)
    python3 -I tools/explorateurs_carte.py paris --ecrire              # écrit la carte, puis la vérifie (node)
    python3 -I tools/explorateurs_carte.py <id> --osm extrait.json --ecrire

Source : © OpenStreetMap contributors, licence ODbL 1.0 (https://www.openstreetmap.org/copyright). La carte produite est une
base dérivée : elle reste sous ODbL et l'attribution est affichée dans le jeu. Aucune image, aucune photo : le décor est dessiné.
Seuls sont repris : les voies publiques (sans les accès privés), les contours de bâtiments, l'eau, les parcs et places, les
arbres, et quelques repères publics nommés dans la définition. Aucun nom de commerce, d'habitant ni d'adresse.
Une carte = un fichier de définition (tools/explorateurs-cartes/<id>.json) : une nouvelle carte ne demande aucune modification
du moteur. Une définition rangée dans tools/explorateurs-osm/<id>.definition.json reste locale : ni elle ni sa carte ne sont
versionnées ni publiées (carte en attente d'une décision, essai).
Repère : x vers l'est, z vers le sud, 0,45 unité par mètre. L'extrait brut reste hors du dépôt (tools/explorateurs-osm/, ignoré)."""
import json, math, os, subprocess, sys, urllib.request, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, "tools", "explorateurs-osm")
U = 0.45                      # unités du jeu par mètre
AGENT = "outil-carte-pedagogique/1.0"

DEFS = os.path.join(ROOT, "tools", "explorateurs-cartes")


def definitions():
    """Une carte = un fichier de définition. Versionné : tools/explorateurs-cartes/<id>.json (carte publiée avec le site).
    Local : tools/explorateurs-osm/<id>.definition.json (dossier ignoré par git) : la carte produite reste elle aussi hors
    du dépôt, dans tools/explorateurs-osm/cartes/, et n'est pas inscrite au registre du site."""
    out = {}
    for dossier, local in ((DEFS, False), (CACHE, True)):
        if not os.path.isdir(dossier):
            continue
        for f in sorted(os.listdir(dossier)):
            fin = ".definition.json" if local else ".json"
            if not f.endswith(fin):
                continue
            with open(os.path.join(dossier, f), encoding="utf-8") as h:
                d = json.load(h)
            d["local"] = local
            out[f[:-len(fin)]] = d
    return out


CARTES = definitions()

GRANDES = ("primary", "secondary", "tertiary", "trunk", "primary_link", "secondary_link", "tertiary_link", "trunk_link")
RUES = ("residential", "unclassified", "living_street", "service", "pedestrian", "road")
PIEDS = ("footway", "path", "steps", "cycleway")


def telecharge(nom):
    b = CARTES[nom]["bbox"]
    os.makedirs(CACHE, exist_ok=True)
    url = "https://api.openstreetmap.org/api/0.6/map.json?bbox=%s,%s,%s,%s" % tuple(b)
    req = urllib.request.Request(url, headers={"User-Agent": AGENT})
    with urllib.request.urlopen(req, timeout=180) as r:
        data = r.read()
    json.loads(data)
    dest = os.path.join(CACHE, nom + ".json")
    with open(dest, "wb") as f:
        f.write(data)
    print("extrait enregistré :", dest, len(data), "octets")


# ---------- géométrie ----------
def aire(p):
    return sum(p[i][0] * p[(i + 1) % len(p)][1] - p[(i + 1) % len(p)][0] * p[i][1] for i in range(len(p))) / 2


def centre(p):
    return [sum(q[0] for q in p) / len(p), sum(q[1] for q in p) / len(p)]


def dp(pts, tol):
    """Simplification de Douglas-Peucker."""
    if len(pts) < 3:
        return pts
    a, b = pts[0], pts[-1]
    dx, dz = b[0] - a[0], b[1] - a[1]
    L = math.hypot(dx, dz) or 1e-9
    best, bi = -1, 0
    for i in range(1, len(pts) - 1):
        d = abs((pts[i][0] - a[0]) * dz - (pts[i][1] - a[1]) * dx) / L if L > 1e-6 else math.hypot(pts[i][0] - a[0], pts[i][1] - a[1])
        if d > best:
            best, bi = d, i
    if best <= tol:
        return [a, b]
    return dp(pts[:bi + 1], tol)[:-1] + dp(pts[bi:], tol)


def simple_poly(p, tol):
    if len(p) > 1 and p[0] == p[-1]:
        p = p[:-1]
    if len(p) < 4:
        return p
    k = max(range(len(p)), key=lambda i: (p[i][0] - p[0][0]) ** 2 + (p[i][1] - p[0][1]) ** 2)
    out = dp(p[:k + 1], tol)[:-1] + dp(p[k:] + [p[0]], tol)[:-1]
    return out if len(out) >= 3 else p


def coupe_ligne(pts, C):
    """Découpe une ligne brisée par le rectangle C = [minx, minz, maxx, maxz] ; renvoie des morceaux."""
    def dedans(q):
        return C[0] <= q[0] <= C[2] and C[1] <= q[1] <= C[3]

    def bord(a, b):                                  # a dedans, b dehors
        t = 1.0
        for k, lim, s in ((0, C[0], -1), (0, C[2], 1), (1, C[1], -1), (1, C[3], 1)):
            d = b[k] - a[k]
            if d * s > 0 and (b[k] - lim) * s > 0:
                t = min(t, (lim - a[k]) / d)
        return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
    out, cur = [], []
    for i, q in enumerate(pts):
        if dedans(q):
            if not cur and i > 0:
                cur.append(bord(q, pts[i - 1]))
            cur.append(q)
        elif cur:
            cur.append(bord(cur[-1], q))
            out.append(cur)
            cur = []
    if cur:
        out.append(cur)
    return [m for m in out if len(m) >= 2]


def coupe_poly(p, C):
    """Sutherland-Hodgman : polygone coupé par le rectangle C."""
    for k, lim, s in ((0, C[0], 1), (0, C[2], -1), (1, C[1], 1), (1, C[3], -1)):
        out = []
        for i in range(len(p)):
            a, b = p[i], p[(i + 1) % len(p)]
            ia, ib = (a[k] - lim) * s >= 0, (b[k] - lim) * s >= 0
            if ia:
                out.append(a)
            if ia != ib:
                t = (lim - a[k]) / (b[k] - a[k])
                out.append([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
        p = out
        if len(p) < 3:
            return []
    return p


def dans(x, z, p):
    ok = False
    j = len(p) - 1
    for i in range(len(p)):
        if (p[i][1] > z) != (p[j][1] > z) and x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]:
            ok = not ok
        j = i
    return ok


def ruban(pts, demi):
    """Polygone d'une ligne épaissie (fleuve)."""
    g, d = [], []
    for i, q in enumerate(pts):
        a, b = pts[max(0, i - 1)], pts[min(len(pts) - 1, i + 1)]
        dx, dz = b[0] - a[0], b[1] - a[1]
        L = math.hypot(dx, dz) or 1
        nx, nz = -dz / L, dx / L
        g.append([q[0] + nx * demi, q[1] + nz * demi])
        d.append([q[0] - nx * demi, q[1] - nz * demi])
    return g + d[::-1]


def orientation(p):
    """Angle (degrés, sens des aiguilles depuis le nord) du plus petit rectangle qui entoure le polygone."""
    best, ba = None, 0
    for i in range(len(p)):
        a, b = p[i], p[(i + 1) % len(p)]
        t = math.atan2(b[1] - a[1], b[0] - a[0])
        c, s = math.cos(-t), math.sin(-t)
        xs = [q[0] * c - q[1] * s for q in p]
        zs = [q[0] * s + q[1] * c for q in p]
        A = (max(xs) - min(xs)) * (max(zs) - min(zs))
        if best is None or A < best:
            best, ba = A, t
    return round((math.degrees(ba) % 90 + 90) % 90, 1)


def arr(p):
    return [[round(q[0], 2), round(q[1], 2)] for q in p]


# ---------- lecture de l'extrait ----------
def fabrique(nom, chemin):
    cfg = CARTES[nom]
    with open(chemin, encoding="utf-8") as f:
        osm = json.load(f)
    el = osm["elements"]
    N = {e["id"]: e for e in el if e["type"] == "node"}
    W = {e["id"]: e for e in el if e["type"] == "way"}
    R = [e for e in el if e["type"] == "relation"]

    def ll_way(w):
        return [(N[n]["lat"], N[n]["lon"]) for n in w["nodes"] if n in N]

    def trouve(cle):
        """Élément public désigné dans la définition : ("nom", "…") ou ("tag", clé, valeur) ; renvoie ses points (lat, lon)."""
        for e in el:
            t = e.get("tags", {})
            if (cle[0] == "nom" and t.get("name") == cle[1]) or (cle[0] == "tag" and t.get(cle[1]) == cle[2]):
                if e["type"] == "node":
                    return [(e["lat"], e["lon"])], e
                if e["type"] == "way" and len(ll_way(e)) >= 2:
                    return ll_way(e), e
        raise SystemExit("introuvable dans l'extrait : %r" % (cle,))

    o = trouve(cfg["origine"])[0]
    lat0, lon0 = sum(q[0] for q in o) / len(o), sum(q[1] for q in o) / len(o)
    kx, kz = 111320 * math.cos(math.radians(lat0)) * U, 110574 * U

    def xz(lat, lon):
        return [(lon - lon0) * kx, -(lat - lat0) * kz]

    def pts(w):
        return [xz(a, b) for a, b in ll_way(w)]
    c = cfg["cadre"]
    a, b = xz(c[3], c[0]), xz(c[1], c[2])
    C = [math.ceil(a[0]), math.ceil(a[1]), math.floor(b[0]), math.floor(b[1])]

    # repères publics
    reperes, degages, gardes = [], [], set()
    for r in cfg["reperes"]:
        ll, e = trouve(r["osm"])
        p = [xz(*q) for q in ll]
        ctr = centre(p[:-1] if len(p) > 2 and p[0] == p[-1] else p)
        o2 = {"id": r["id"], "nom": r["nom"], "dit": r["dit"], "type": r["type"], "p": [round(ctr[0], 2), round(ctr[1], 2)]}
        for k in ("taille", "echelle", "base"):
            if k in r:
                o2[k] = r[k]
        if r.get("oriente") and len(p) > 3:
            o2["angle"] = orientation(p)
        reperes.append(o2)
        if r.get("garde"):
            gardes.add(e["id"])
            if r["type"] == "mat-drapeau":
                r["_devant"] = p                       # posé devant le bâtiment, côté rue (voir plus bas)
        else:
            degages.append((ctr, r.get("degage", 2.5), e["id"]))
        r["_c"], r["_bord"] = ctr, r.get("bord", r.get("degage", 2.5) + 3)

    def degage(ctr, ident):
        return any(ident == i or math.hypot(ctr[0] - d[0], ctr[1] - d[1]) < ray for d, ray, i in degages)

    # voies
    noms, voies, lignes = [], [], []
    for w in W.values():
        t = w.get("tags", {})
        h = t.get("highway")
        if not h or h not in GRANDES + RUES + PIEDS:
            continue
        if t.get("area") == "yes" or t.get("tunnel") in ("yes", "building_passage") or t.get("indoor") == "yes" or t.get("covered") == "yes":
            continue
        if t.get("access") in ("private", "no") or t.get("service") in ("driveway", "parking_aisle", "drive-through") or t.get("footway") in ("sidewalk", "crossing"):
            continue
        try:
            if float(t.get("layer", "0")) < 0 or float(str(t.get("level", "0")).split(";")[0]) < 0:
                continue
        except ValueError:
            pass
        typ = "tertiary" if h in GRANDES else h if h in PIEDS or h in ("service", "pedestrian") else "residential"
        nm = t.get("name")
        for m in coupe_ligne(pts(w), C):
            m = dp(m, .25)
            L = sum(math.hypot(m[i][0] - m[i - 1][0], m[i][1] - m[i - 1][1]) for i in range(1, len(m)))
            if L < 1.2:
                continue
            v = {"t": typ, "p": arr(m)}
            if nm:
                if nm not in noms:
                    noms.append(nm)
                v["n"] = noms.index(nm)
            voies.append(v)
            lignes.append((nm, typ, m, L))

    # un mât devant un bâtiment public : sur son bord, du côté de la voie la plus proche
    for r, o2 in zip(cfg["reperes"], reperes):
        if r.get("_devant"):
            poly, best = r["_devant"], None
            for nm, typ, m, L in lignes:
                for q in m:
                    d = math.hypot(q[0] - r["_c"][0], q[1] - r["_c"][1])
                    if not dans(q[0], q[1], poly) and (best is None or d < best[0]):
                        best = (d, q)
            if best:
                q, lo, hi = best[1], 0.0, 1.0
                for _ in range(24):                    # dernier point encore dans le bâtiment, sur la ligne centre → voie
                    mi = (lo + hi) / 2
                    if dans(r["_c"][0] + (q[0] - r["_c"][0]) * mi, r["_c"][1] + (q[1] - r["_c"][1]) * mi, poly):
                        lo = mi
                    else:
                        hi = mi
                t = hi + 1.3 / max(best[0], 1e-6)
                o2["p"] = [round(r["_c"][0] + (q[0] - r["_c"][0]) * t, 2), round(r["_c"][1] + (q[1] - r["_c"][1]) * t, 2)]
                r["_c"] = o2["p"]

    # bâtiments (contours simples et contours extérieurs des ensembles)
    contours = []
    for w in W.values():
        t = w.get("tags", {})
        if t.get("building") and t.get("name") not in cfg["sans"] and len(w["nodes"]) >= 4 and w["nodes"][0] == w["nodes"][-1]:
            contours.append((pts(w), t, w["id"]))
    for r in R:
        t = r.get("tags", {})
        if t.get("type") == "multipolygon" and t.get("building"):
            for m in r["members"]:
                if m["type"] == "way" and m.get("role") == "outer" and m["ref"] in W and W[m["ref"]]["nodes"][0] == W[m["ref"]]["nodes"][-1] and "building" not in W[m["ref"]].get("tags", {}):
                    contours.append((pts(W[m["ref"]]), t, m["ref"]))
    bats = []
    for p, t, ident in contours:
        p = simple_poly(p, .2)
        if len(p) < 3:
            continue
        A = abs(aire(p)) / U / U
        ctr = centre(p)
        if A < 14 or not (C[0] + 1 < ctr[0] < C[2] - 1 and C[1] + 1 < ctr[1] < C[3] - 1):
            continue
        if ident not in gardes and degage(ctr, ident):
            continue
        if any(q[0] < C[0] or q[0] > C[2] or q[1] < C[1] or q[1] > C[3] for q in p):
            p = coupe_poly(p, C)
            if len(p) < 3:
                continue
        m = None
        try:
            m = float(str(t.get("height", "")).replace("m", "").strip() or "x")
        except ValueError:
            try:
                m = float(t.get("building:levels", "x")) * 3 + 2
            except ValueError:
                m = None
        if m is None:
            m = cfg["hauteur"] * (1.35 if A > 900 and cfg["hauteur"] < 10 else 1) * (.8 + (int(ctr[0] * 7 + ctr[1] * 13) % 5) * .1)
        hh = max(2.3, min(cfg["hmax"], m * U * cfg["ecrase"]))
        bats.append({"p": arr(p), "h": round(hh, 1)})

    # zones : eau, parcs, places
    zones = []

    def zone(typ, p, mini):
        p = simple_poly(p, .35)
        if len(p) < 3 or abs(aire(p)) / U / U < mini:
            return
        if any(q[0] < C[0] or q[0] > C[2] or q[1] < C[1] or q[1] > C[3] for q in p):
            p = coupe_poly(p, C)
        if len(p) >= 3 and abs(aire(p)) / U / U >= mini:
            zones.append({"t": typ, "p": arr(p)})

    def sorte(t):
        if t.get("natural") == "water" or t.get("waterway") == "riverbank":
            return ("eau", 30)
        if t.get("leisure") in ("park", "garden", "playground") or t.get("landuse") in ("grass", "village_green", "recreation_ground"):
            return ("parc", 120)
        if t.get("place") == "square" or (t.get("highway") == "pedestrian" and t.get("area") == "yes") or (t.get("amenity") == "parking" and t.get("access") not in ("private", "no") and t.get("parking") in (None, "surface")):
            return ("place", 80)
        return None
    for w in W.values():
        s = sorte(w.get("tags", {}))
        if s and len(w["nodes"]) >= 4 and w["nodes"][0] == w["nodes"][-1] and not (s[0] == "eau" and degage(centre(pts(w)), w["id"])):
            zone(s[0], pts(w), s[1])
    for r in R:
        t = r.get("tags", {})
        s = sorte(t) if t.get("type") == "multipolygon" else None
        if s and not (s[0] == "eau" and t.get("water") == "river"):
            for m in r["members"]:
                if m["type"] == "way" and m.get("role") == "outer" and m["ref"] in W and W[m["ref"]]["nodes"][0] == W[m["ref"]]["nodes"][-1]:
                    zone(s[0], pts(W[m["ref"]]), s[1])
    if cfg.get("fleuve"):
        # le fleuve : la ligne d'eau d'OpenStreetMap, épaissie à sa largeur (les berges sont donc approchées)
        bouts = [pts(w) for w in W.values() if w.get("tags", {}).get("waterway") == "river" and w["tags"].get("name") == cfg["fleuve"]["nom"]]
        bouts = [b for b in bouts if len(b) >= 2]
        ligne = bouts.pop(0) if bouts else []
        while bouts:
            def ecart(b):
                return min(math.hypot(ligne[-1][0] - b[0][0], ligne[-1][1] - b[0][1]), math.hypot(ligne[-1][0] - b[-1][0], ligne[-1][1] - b[-1][1]),
                           math.hypot(ligne[0][0] - b[0][0], ligne[0][1] - b[0][1]), math.hypot(ligne[0][0] - b[-1][0], ligne[0][1] - b[-1][1]))
            b = min(bouts, key=ecart)
            bouts.remove(b)
            if ecart(b) > 2:
                continue
            fin = min(math.hypot(ligne[-1][0] - b[0][0], ligne[-1][1] - b[0][1]), math.hypot(ligne[-1][0] - b[-1][0], ligne[-1][1] - b[-1][1]))
            if fin <= 2:
                ligne = ligne + (b if math.hypot(ligne[-1][0] - b[0][0], ligne[-1][1] - b[0][1]) <= 2 else b[::-1])
            else:
                ligne = (b if math.hypot(ligne[0][0] - b[-1][0], ligne[0][1] - b[-1][1]) <= 2 else b[::-1]) + ligne
        if len(ligne) >= 2:
            p = coupe_poly(ruban(dp(ligne, 1.5), cfg["fleuve"]["largeur"] * U / 2), C)
            if len(p) >= 3:
                zones.insert(0, {"t": "eau", "p": arr(p)})
    zones.sort(key=lambda z: {"parc": 0, "place": 1, "eau": 2}[z["t"]])

    # arbres : ceux de l'extrait, éclaircis ; jamais sur une voie, dans un bâtiment ou dans l'eau
    def pres_voie(x, z, marge):
        for nm, typ, m, L in lignes:
            w = {"tertiary": 5.3, "service": 2.4, "pedestrian": 3.2}.get(typ, 1.2 if typ in PIEDS else 3.9) / 2 + marge
            for i in range(1, len(m)):
                ax, az, bx, bz = m[i - 1][0], m[i - 1][1], m[i][0], m[i][1]
                if min(ax, bx) - w > x or max(ax, bx) + w < x or min(az, bz) - w > z or max(az, bz) + w < z:
                    continue
                dx, dz = bx - ax, bz - az
                t = max(0, min(1, ((x - ax) * dx + (z - az) * dz) / ((dx * dx + dz * dz) or 1)))
                if math.hypot(x - ax - dx * t, z - az - dz * t) <= w:
                    return True
        return False
    arbres, cases = [], set()
    for e in el:
        if e["type"] == "node" and e.get("tags", {}).get("natural") == "tree":
            x, z = xz(e["lat"], e["lon"])
            k = (int(x // 7), int(z // 7))
            if k in cases or not (C[0] + 2 < x < C[2] - 2 and C[1] + 2 < z < C[3] - 2) or pres_voie(x, z, .9):
                continue
            if any(dans(x, z, b["p"]) for b in bats) or any(z2["t"] == "eau" and dans(x, z, z2["p"]) for z2 in zones) or degage([x, z], None):
                continue
            cases.add(k)
            arbres.append([round(x, 1), round(z, 1), round(2.3 + (e["id"] % 5) * .3, 1)])
    arbres = arbres[:520]

    # cachettes : près de chaque repère, puis sur des voies nommées bien réparties (la vérification retire les lieux injoignables)
    cach = []
    for r in cfg["reperes"]:
        best = None
        for nm, typ, m, L in lignes:
            for q in m:
                d = math.hypot(q[0] - r["_c"][0], q[1] - r["_c"][1])
                if d >= r["_bord"] and (best is None or d < best[0]):
                    best = (d, q, nm)
        if best and best[0] < r["_bord"] + 30:
            cach.append({"p": arr([best[1]])[0], "lieu": "près de " + r["dit"], "repere": r["id"]})
    dep = xz(*cfg["depart"]["ll"])
    cand = []
    for nm, typ, m, L in lignes:
        if nm and L >= 18 and typ != "steps":
            q = m[len(m) // 2] if len(m) > 2 else [(m[0][0] + m[1][0]) / 2, (m[0][1] + m[1][1]) / 2]
            if C[0] + 8 < q[0] < C[2] - 8 and C[1] + 8 < q[1] < C[3] - 8:
                cand.append((q, nm))
    pris = [dep] + [c2["p"] for c2 in cach]
    while cand and len(cach) < len(cfg["reperes"]) + 12:
        q, nm = max(cand, key=lambda c2: min(math.hypot(c2[0][0] - s[0], c2[0][1] - s[1]) for s in pris))
        if min(math.hypot(q[0] - s[0], q[1] - s[1]) for s in pris) < 28:
            break
        cand = [c2 for c2 in cand if c2[1] != nm]
        cach.append({"p": arr([q])[0], "lieu": nm})
        pris.append(q)

    vers = [r for r in reperes if r["id"] == cfg["depart"].get("vers")]
    cap = round(math.degrees(math.atan2(vers[0]["p"][0] - dep[0], -(vers[0]["p"][1] - dep[1])))) if vers else 0
    carte = {
        "format": 1, "id": nom, "titre": cfg["titre"], "sousTitre": cfg["sousTitre"], "lieu": cfg["lieu"], "version": 1, "mention": cfg["mention"],
        "source": {"nom": "OpenStreetMap", "attribution": "© OpenStreetMap contributors", "licence": "ODbL 1.0", "lien": "https://www.openstreetmap.org/copyright",
                   "date": datetime.date.fromtimestamp(os.path.getmtime(chemin)).isoformat()},
        "projection": {"unitesParMetre": U, "axes": "x est, z sud", "origine": [round(lat0, 6), round(lon0, 6)]},   # origine = un lieu public nommé dans CARTES
        "limites": C, "sol": cfg["sol"], "depart": {"p": arr([dep])[0], "cap": cap},
        "noms": noms, "voies": voies, "batiments": bats, "zones": zones, "arbres": arbres, "reperes": reperes,
        "missions": {"animaux": ["lion", "girafe", "elephant", "zebre", "singe"], "cachettes": cach},
    }
    return carte


def main(argv):
    if not argv or argv[0] not in CARTES:
        print(__doc__)
        print("cartes :", ", ".join(CARTES))
        return 2
    nom = argv[0]
    if "--telecharge" in argv:
        telecharge(nom)
    chemin = argv[argv.index("--osm") + 1] if "--osm" in argv else os.path.join(CACHE, nom + ".json")
    if not os.path.exists(chemin):
        print("extrait absent :", chemin, "(lancer avec --telecharge)")
        return 2
    carte = fabrique(nom, chemin)
    txt = json.dumps(carte, ensure_ascii=False, separators=(",", ":"))
    print("%s : %d voies, %d bâtiments, %d zones, %d arbres, %d repères, %d cachettes, %d Ko" % (
        nom, len(carte["voies"]), len(carte["batiments"]), len(carte["zones"]), len(carte["arbres"]), len(carte["reperes"]), len(carte["missions"]["cachettes"]), len(txt.encode()) // 1024))
    if "--ecrire" in argv:
        cfg = CARTES[nom]
        dossier = os.path.join(CACHE, "cartes", nom) if cfg["local"] else os.path.join(ROOT, "explorateurs", "cartes", nom)
        os.makedirs(dossier, exist_ok=True)
        dest = os.path.join(dossier, "carte.json")
        with open(dest, "w", encoding="utf-8") as f:
            f.write(txt + "\n")
        if not cfg["local"]:
            # inscription au registre du site (accès, titre) sans toucher aux autres cartes ; cartes publiques d'abord, cartes d'essai en dernier
            reg = os.path.join(ROOT, "explorateurs", "cartes", "index.json")
            with open(reg, encoding="utf-8") as f:
                idx = json.load(f)
            ligne = {"id": nom, "titre": cfg["titre"], "sousTitre": cfg["sousTitre"], "emoji": cfg["emoji"], "acces": cfg["acces"], "fichier": "cartes/%s/carte.json" % nom, "version": carte["version"]}
            idx["cartes"] = [ligne if c["id"] == nom else c for c in idx["cartes"]] if any(c["id"] == nom for c in idx["cartes"]) else [ligne] + idx["cartes"]
            idx["cartes"].sort(key=lambda c: 3 if c.get("essai") else {"publique": 0, "autorisee": 1}.get(c.get("acces"), 2))
            with open(reg, "w", encoding="utf-8") as f:
                f.write('{"cartes":[\n' + ",\n".join(json.dumps(c, ensure_ascii=False, separators=(",", ":")) for c in idx["cartes"]) + "\n]}\n")
        print("écrit :", dest, "(carte locale, hors du dépôt)" if cfg["local"] else "")
        # vérification par le moteur : départ posé sur une voie, cachettes injoignables retirées
        return subprocess.run(["node", os.path.join(ROOT, "tools", "explorateurs_verifie.js"), dest if cfg["local"] else nom, "--ecrire"]).returncode
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
