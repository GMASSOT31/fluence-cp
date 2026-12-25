#!/usr/bin/env python3
"""Fabrique la carte imaginaire « Ville des essais » des Explorateurs (explorateurs/cartes/essai/carte.json).

Elle ne représente aucun lieu réel : elle sert aux essais automatiques (rues droites, pont, parc,
passage étroit, grand bâtiment) et de modèle de fichier de carte.

Usage : python3 -I tools/explorateurs_essai.py --ecrire
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "explorateurs", "cartes", "essai", "carte.json")
AXES = [-100, -50, 0, 50, 100]
NOMS = ["Rue des Lions", "Rue des Girafes", "Rue des Éléphants", "Rue des Zèbres", "Rue des Singes",
        "Avenue du Nord", "Avenue des Hiboux", "Grande Avenue", "Avenue des Tortues", "Avenue du Sud",
        "Allée du Grand Arbre", "Passage Étroit"]


def rect(x0, z0, x1, z1):
    return [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]


def carte():
    voies, bats, zones, arbres = [], [], [], []
    # rues est-ouest ; la rivière coupe les avenues nord-sud sauf deux ponts
    for i, z in enumerate(AXES):
        voies.append({"n": i, "t": "residential" if i != 2 else "tertiary", "p": [[-140, z], [-100, z], [-50, z], [0, z], [50, z], [100, z], [140, z]]})
    for i, x in enumerate(AXES):
        pont = x in (-50, 50)
        fin = 140 if pont else 50
        voies.append({"n": 5 + i, "t": "tertiary" if x == 0 else "residential", "p": [[x, -140], [x, -100], [x, -50], [x, 0], [x, 50]] + ([[x, 100], [x, 140]] if pont else [])})
        if not pont:
            voies.append({"n": 5 + i, "t": "residential", "p": [[x, 100], [x, 140]]})
    zones.append({"t": "eau", "p": rect(-150, 68, 150, 82)})
    zones.append({"t": "parc", "p": rect(-46, -46, -4, -4)})      # parc du grand arbre
    zones.append({"t": "place", "p": rect(4, 4, 46, 46)})         # place de la fontaine
    zones.append({"t": "parc", "p": rect(4, -46, 46, -4)})        # jardin de la tour
    voies.append({"n": 10, "t": "footway", "p": [[-46, -46], [-25, -25], [-4, -4]]})
    # pâtés de maisons : quatre bâtiments par pâté, hauteurs variées
    k = 0
    for bx in range(4):
        for bz in range(4):
            x0, x1, z0, z1 = AXES[bx] + 5, AXES[bx + 1] - 5, AXES[bz] + 5, AXES[bz + 1] - 5
            if (x0, z0) in ((-45, -45), (5, 5), (5, -45)):
                continue
            if z1 > 60:            # au nord : la rivière, bâtiments seulement entre la rue et le quai
                z1 = 62
            mx, mz = (x0 + x1) / 2, (z0 + z1) / 2
            if (bx, bz) == (0, 1):     # un grand bâtiment haut (caméra) et un passage étroit
                bats.append({"p": rect(x0, z0, mx - 1.3, z1), "h": 11})
                bats.append({"p": rect(mx + 1.3, z0, x1, z1), "h": 9})
                voies.append({"n": 11, "t": "footway", "p": [[mx, AXES[bz]], [mx, AXES[bz + 1]]]})
                continue
            if (bx, bz) == (2, 0):     # un bâtiment en L
                bats.append({"p": [[x0, z0], [x1, z0], [x1, mz - 1], [mx - 1, mz - 1], [mx - 1, z1], [x0, z1]], "h": 6})
                bats.append({"p": rect(mx + 2, mz + 2, x1, z1), "h": 3.2})
                continue
            for qx in (0, 1):
                for qz in (0, 1):
                    a, b = (x0, mx - 1.5) if qx == 0 else (mx + 1.5, x1), (z0, mz - 1.5) if qz == 0 else (mz + 1.5, z1)
                    k += 1
                    bats.append({"p": rect(a[0], b[0], a[1], b[1]), "h": [3.2, 4.8, 6.4, 3.2, 8][k % 5]})
    for i in range(14):
        arbres.append([-42 + (i * 11) % 36, -42 + (i * 17) % 36 if (i * 17) % 36 > 6 or i % 2 else -40, 2.2 + (i % 4) * .4])
    for x in range(-130, 131, 20):
        arbres.append([x + 6, 88, 2.6])
    arbres = [a for a in arbres if abs(a[0] + 25) + abs(a[1] + 25) > 9]     # pas d’arbre sur l’allée ni sous le grand arbre
    return {
        "format": 1, "id": "essai", "titre": "Ville des essais", "sousTitre": "carte imaginaire", "lieu": "Ville des essais", "version": 1,
        "mention": "Carte imaginaire, pour les essais du jeu.",
        "limites": [-150, -150, 150, 150], "sol": "#92be83", "depart": {"p": [0, 25], "cap": 0},
        "noms": NOMS, "voies": voies, "batiments": bats, "zones": zones, "arbres": arbres,
        "reperes": [
            {"id": "tour", "nom": "La grande tour", "dit": "la grande tour", "type": "tour-treillis", "p": [25, -25], "taille": 58, "base": 11},
            {"id": "arbre", "nom": "Le grand arbre", "dit": "le grand arbre", "type": "grand-arbre", "p": [-25, -25], "taille": 13},
            {"id": "fontaine", "nom": "La fontaine", "dit": "la fontaine", "type": "fontaine", "p": [25, 25]},
            {"id": "drapeau", "nom": "L’école", "dit": "le drapeau de l’école", "type": "mat-drapeau", "p": [-54, 44]}
        ],
        "missions": {"animaux": ["lion", "girafe", "elephant"], "cachettes": [
            {"p": [-100, -75], "lieu": "Avenue du Nord"}, {"p": [75, -100], "lieu": "Rue des Lions"}, {"p": [100, 25], "lieu": "Avenue du Sud"},
            {"p": [-75, 50], "lieu": "Rue des Zèbres"}, {"p": [50, 120], "lieu": "de l’autre côté du pont"}, {"p": [-75, -25], "lieu": "Passage Étroit"},
            {"p": [25, -38], "lieu": "la grande tour", "repere": "tour"}, {"p": [-17, -17], "lieu": "le grand arbre", "repere": "arbre"}
        ]}
    }


if __name__ == "__main__":
    texte = json.dumps(carte(), ensure_ascii=False, separators=(",", ":"))
    if "--ecrire" in sys.argv:
        os.makedirs(os.path.dirname(OUT), exist_ok=True)
        with open(OUT, "w", encoding="utf-8") as f:
            f.write(texte + "\n")
        print("écrit :", os.path.relpath(OUT, ROOT), len(texte), "octets")
    else:
        print(texte[:400], "…")
