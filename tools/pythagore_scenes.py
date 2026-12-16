#!/usr/bin/env python3
"""Fabrique les 15 scènes du puzzle de Pythagore (img/pythagore/scene-01.svg … scene-15.svg).

    python3 -I tools/pythagore_scenes.py            vérifie que les fichiers sont à jour (ne change rien)
    python3 -I tools/pythagore_scenes.py --ecrire   réécrit les fichiers
    python3 -I tools/pythagore_scenes.py --ecrire 3 seulement la scène 3

Les scènes sont dans tools/pythagore/scenes/sNN_nom.py (une fonction scene() qui renvoie le SVG), dessinées avec tools/pythagore/lib.py.
Illustrations originales du Zoo, faites ici en formes simples : aucun service extérieur, aucune image importée.
Contrôle (taille, balises, cases vides, présence du lionceau) : python3 -I tools/pythagore/controle.py img/pythagore/*.svg"""
import importlib, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "pythagore"))
sys.path.insert(0, os.path.join(HERE, "pythagore", "scenes"))
OUT = os.path.join(os.path.dirname(HERE), "img", "pythagore")

def modules():
    names = sorted(f[:-3] for f in os.listdir(os.path.join(HERE, "pythagore", "scenes")) if f.startswith("s") and f.endswith(".py"))
    return [(int(nm[1:3]), nm) for nm in names]

def main():
    write = "--ecrire" in sys.argv
    only = [int(a) for a in sys.argv[1:] if a.isdigit()]
    os.makedirs(OUT, exist_ok=True)
    stale = 0
    for num, name in modules():
        if only and num not in only: continue
        text = importlib.import_module(name).scene()
        path = os.path.join(OUT, "scene-%02d.svg" % num)
        old = open(path, encoding="utf-8").read() if os.path.exists(path) else None
        if write:
            if old != text:
                with open(path, "w", encoding="utf-8") as f: f.write(text)
            print("%s scene-%02d.svg (%s, %d octets)" % ("écrit  " if old != text else "inchangé", num, name, len(text.encode("utf-8"))))
        elif old != text:
            stale += 1; print("PAS À JOUR : scene-%02d.svg (%s)" % (num, name))
    if not write: print("Tout est à jour." if not stale else "%d fichier(s) à refaire : relancer avec --ecrire" % stale)
    return 1 if stale else 0

if __name__ == "__main__": sys.exit(main())
