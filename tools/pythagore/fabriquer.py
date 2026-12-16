#!/usr/bin/env python3
"""python3 -I tools/pythagore/fabriquer.py [--verifier]
Refait les 15 scènes du puzzle de Pythagore (img/pythagore/scene-01.svg … scene-15.svg) à partir des scripts de tools/pythagore/scenes/.
Les dessins sont déterministes : relancer redonne les mêmes fichiers, octet pour octet.
--verifier : n'écrit rien, dit seulement si les fichiers du dépôt sont bien ceux que les scripts produisent (sortie 1 sinon).
Après une modification : python3 -I tools/pythagore/controle.py img/pythagore/scene-*.svg, puis augmenter SCENE_V dans calcul/mult.js."""
import importlib, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(ROOT, "img", "pythagore")
sys.path[:0] = [HERE, os.path.join(HERE, "scenes")]   # lib.py et les scènes (le mode -I n'ajoute pas le dossier du script)


def scenes():
    names = sorted(f[:-3] for f in os.listdir(os.path.join(HERE, "scenes")) if f[0] == "s" and f[1:3].isdigit() and f.endswith(".py"))
    return [(int(n[1:3]), n) for n in names]


def main():
    check, bad = "--verifier" in sys.argv[1:], 0
    for num, name in scenes():
        text = importlib.import_module(name).scene()
        path = os.path.join(OUT, "scene-%02d.svg" % num)
        if check:
            try:
                with open(path, encoding="utf-8") as f: same = f.read() == text
            except OSError: same = False
            print(("identique  " if same else "DIFFÉRENTE ") + os.path.relpath(path, ROOT))
            bad += 0 if same else 1
        else:
            with open(path, "w", encoding="utf-8", newline="\n") as f: f.write(text)
            print("écrit " + os.path.relpath(path, ROOT) + " (" + str(len(text.encode("utf-8"))) + " octets)")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
