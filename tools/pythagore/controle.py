#!/usr/bin/env python3
"""python3 -I tools/pythagore/controle.py img/pythagore/scene-NN.svg [autres.svg...]
Contrôle une scène du puzzle de Pythagore : règles techniques du fichier, rendu, couverture des 144 cases, présence du lionceau.
Sort 0 si tout passe, 1 sinon. Les PNG sont écrits dans tools/pythagore/png/ (ignoré par git) ou dans le dossier PYTHAGORE_PNG."""
import os, re, subprocess, sys
import xml.etree.ElementTree as ET
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
PNG = os.environ.get("PYTHAGORE_PNG") or os.path.join(HERE, "png")   # dossier des rendus (ignoré par git)
MAX_BYTES = 24000
BANNED = {"script", "image", "foreignObject", "text", "tspan", "textPath", "filter", "mask", "animate", "animateTransform", "animateMotion", "set", "style", "pattern", "switch", "a", "iframe", "video", "audio"}
CUB = {"tete": (0xED, 0xB8, 0x4F), "corps": (0xE2, 0xA9, 0x3F), "museau": (0xFF, 0xF1, 0xD0), "touffe": (0xC9, 0x8A, 0x2B)}
FLAT_MAX = 18      # cases « vides » (une seule couleur) tolérées sur 144

def local(tag): return tag.split("}")[-1]

def check(path):
    errs, warns = [], []
    raw = open(path, "rb").read()
    if len(raw) > MAX_BYTES: errs.append("fichier trop lourd : %d octets (maximum %d)" % (len(raw), MAX_BYTES))
    try: root = ET.fromstring(raw)
    except ET.ParseError as e: return ["XML invalide : %s" % e], warns, None
    if local(root.tag) != "svg": errs.append("la racine n'est pas <svg>")
    if (root.get("viewBox") or "").split() != ["0", "0", "600", "600"]: errs.append('viewBox doit valoir "0 0 600 600"')
    if not root.tag.startswith("{http://www.w3.org/2000/svg}"): errs.append('xmlns="http://www.w3.org/2000/svg" manquant')
    for node in root.iter():
        t = local(node.tag)
        if t in BANNED: errs.append("balise interdite : <%s>" % t)
        for k, v in node.attrib.items():
            kk = local(k)
            if kk == "href" and not v.startswith("#"): errs.append("lien externe interdit : %s" % v[:60])
            if kk.startswith("on"): errs.append("attribut d'événement interdit : %s" % kk)
            if kk == "style": warns.append("attribut style= sur <%s> : préférer les attributs de présentation" % t)
            if "url(" in v and not re.search(r"url\(\s*['\"]?#", v): errs.append("url() externe interdit : %s" % v[:60])
            if kk in ("font-family", "font-size"): errs.append("pas de texte ni de police dans la scène")
    if b"<!ENTITY" in raw or b"<!DOCTYPE" in raw: errs.append("pas de DOCTYPE ni d'entité")
    n_el = sum(1 for _ in root.iter())
    os.makedirs(PNG, exist_ok=True)
    png = os.path.join(PNG, os.path.splitext(os.path.basename(path))[0] + ".png")
    r = subprocess.run(["node", os.path.join(HERE, "rendu.js"), path, png, "600"], capture_output=True, text=True)
    if r.returncode != 0: errs.append("rendu impossible : " + (r.stderr or r.stdout).strip()[:200]); return errs, warns, None
    subprocess.run(["node", os.path.join(HERE, "rendu.js"), path, png.replace(".png", "-312.png"), "312"], capture_output=True, text=True)
    im = np.asarray(Image.open(png).convert("RGB")).astype(np.int32)
    mag = np.all(np.abs(im - np.array([255, 0, 255])) < 8, axis=2)
    if mag.mean() > 0.0005: errs.append("zones transparentes : %.1f %% de l'image laisse voir le fond (il faut un fond plein sur tout le carré)" % (100 * mag.mean()))
    flat = []
    for row in range(12):
        for col in range(12):
            cell = im[row * 50 + 3:(row + 1) * 50 - 3, col * 50 + 3:(col + 1) * 50 - 3].reshape(-1, 3)
            spread = (cell.max(axis=0) - cell.min(axis=0)).max()
            if spread < 14: flat.append("L%dC%d" % (row + 1, col + 1))
    if len(flat) > FLAT_MAX: errs.append("%d cases vides sur 144 (maximum %d) : %s" % (len(flat), FLAT_MAX, " ".join(flat)))
    stats = {}
    for name, rgb in CUB.items():
        m = np.all(np.abs(im - np.array(rgb)) <= 3, axis=2); stats[name] = int(m.sum())
        if name == "tete" and m.sum() > 0:
            ys, xs = np.where(m); stats["tete_boite"] = (int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max()))
    if stats["tete"] < 2500: errs.append("lionceau trop petit ou absent : %d px de la couleur de sa tête #EDB84F (il en faut au moins 2500)" % stats["tete"])
    if stats["corps"] < 1200: errs.append("corps du lionceau trop petit ou absent : %d px de #E2A93F (il en faut au moins 1200)" % stats["corps"])
    if stats["museau"] < 300: errs.append("museau / ventre #FFF1D0 absent")
    if stats["touffe"] < 120: errs.append("touffes #C98A2B absentes (crinière, bout de la queue)")
    info = "%d octets, %d éléments, %d cases vides, tête %d px, corps %d px, boîte de la tête %s" % (len(raw), n_el, len(flat), stats["tete"], stats["corps"], stats.get("tete_boite"))
    return errs, warns, info

bad = 0
for p in sys.argv[1:]:
    errs, warns, info = check(p)
    print(("ECHEC  " if errs else "OK     ") + os.path.basename(p) + (" : " + info if info else ""))
    for e in errs: print("   - " + e)
    for w in sorted(set(warns)): print("   (remarque) " + w)
    bad += bool(errs)
sys.exit(1 if bad else 0)
