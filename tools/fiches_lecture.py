#!/usr/bin/env python3
"""Contenu de base de l'activité Lecture, tiré des fiches de lecture CP (tools/fiches-lecture/*.txt).

Les fiches (recopie du PDF « Fiches lecture CP », création d'une collègue de Gabriel, 07/12/2026) donnent pour
chaque son : des syllabes, des mots (une case peut contenir plusieurs mots) et des phrases, parfois un texte.
  syllabes -> niveau « s »    mots -> niveau « m »    phrases puis texte -> niveau « t »
Une barre « / » sépare les cases quand une case contient plusieurs mots (voir parseItems de zoo-connecte.html).
Un niveau absent d'une fiche garde le contenu d'avant. Les pages « Mes révisions » ne sont pas reprises.

  python3 -I tools/fiches_lecture.py            affiche un résumé
  python3 -I tools/fiches_lecture.py --ecrire   remplace ORIGINAL_TEXTS (enseignants.html) et DEFAULTS (zoo-connecte.html)
  python3 -I tools/fiches_lecture.py --json F   écrit le contenu dans le fichier F
"""
import glob, json, os, re, sys

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TITRES = {"L l": "l", "F f": "f", "CH ch": "ch", "S s": "s", "M m": "m", "R r": "r", "N n": "n", "V v": "v", "J j": "j", "Z z": "z",
          "P p": "p", "T t": "t", "C c": "c", "B b": "b", "D d": "d", "G g": "g", "H h": "h", "au eau": "au", "ou": "ou", "on om": "on",
          "oi": "oi", "an am": "an", "en em": "en", "ai è ei ê et": "ai", "er ez es": "er", "fr pr br gr tr cr dr vr": "fr",
          "fl pl bl cl gl": "fl", "in im": "in", "ain ein": "ain", "oin": "oin", "ian ien ion ain ein oin": "ian", "eu oeu": "eu",
          "k qu": "k", "gn": "gn", "ph": "ph", "g → j": "gj", "c ç (c → s)": "cs", "es er el ec": "es",
          "elle ette esse erre enne": "elle", "s → z, ss → s": "sz", "ill": "ill", "y": "y", "ti": "ti", "W w": "w", "X x": "x",
          "un yn um ym": "un"}
# Coquilles de l'original corrigées (mot manquant, accord, accent) : (ancien, nouveau)
CORRECTIONS = [
    ("La chat lèche Lili.", "Le chat lèche Lili."), ("il y un joli cheval", "il y a un joli cheval"),
    ("une tâche", "une tache"), ("a tâché", "a taché"), ("tâches de peinture", "taches de peinture"),
    ("sur plage", "sur la plage"), ("Quentin saut dans", "Quentin saute dans"), ("koala jour de", "koala joue de"),
    ("canard jour de", "canard joue de"), ("la policier", "le policier"), ("ses drôles aventures", "ses drôles d'aventures"),
    ("s'écrit la sorcière", "s'écrie la sorcière"), ("succulant", "succulent"), ("il déclare !", "il déclare :"),
    ("Emilienne", "Émilienne"), ("A peine", "À peine"), ("Egyptien", "Égyptien"),
    ("pousse quand une flaque", "pousse dans une flaque"), ("et elle un petit panier", "et elle a un petit panier"),
    ("Bien cachée dans la mare", "Bien cachées dans la mare"),
    ("un gros de sel", "un gros tas de sel"),
    ("noeud", "nœud"), ("coeur", "cœur"), ("soeur", "sœur"), ("oeuf", "œuf"), ("voeu", "vœu"), ("oeuvre", "œuvre"), ("choeur", "chœur"),
]


def titre_id(t):
    t = re.sub(r"\s*\(suite.*\)$", "", t.strip())
    if t in TITRES:
        return TITRES[t]
    t2 = re.sub(r"\s*\(.*\)$", "", t)
    return TITRES.get(t2)


def lire():
    """{son: {"SYLLABES": [rangées], "MOTS": [...], "PHRASES": [...], "TEXTE": [...]}} : première version de chaque partie."""
    sons, ordre = {}, []
    for f in sorted(glob.glob(os.path.join(RACINE, "tools", "fiches-lecture", "p*.txt"))):
        son, part, vu = None, None, set()
        for ln in open(f, encoding="utf-8").read().split("\n"):
            m = re.match(r"=== PAGE (\d+) \| TITRE: (.*) \| TYPE: (\w+)", ln)
            if m:
                son = titre_id(m.group(2)) if m.group(3) == "son" else None
                if m.group(3) == "son" and not son:
                    raise SystemExit("Titre inconnu : " + m.group(2))
                part, vu = None, set()
                if son and son not in sons:
                    sons[son] = {}
                    ordre.append(son)
                continue
            m = re.match(r"\[(SYLLABES|MOTS|PHRASES|TEXTE)\]$", ln.strip())
            if m:
                part = m.group(1)
                # une partie déjà remplie par une page précédente (fiche en double) n'est pas reprise
                if son and part in sons[son] and part not in vu:
                    part = None
                elif son:
                    sons[son].setdefault(part, [])
                    vu.add(part)
                continue
            if son and part and ln.strip() and not ln.startswith("("):
                sons[son][part].append(ln.strip())
    return sons, ordre


def corrige(s):
    for a, b in CORRECTIONS:
        s = s.replace(a, b)
    return s.replace("’", "'").replace("...", "…")


def cases(rangee):
    out = []
    for c in rangee.split(" | "):
        c = re.sub(r"\s*\(=[^)]*\)", "", c)
        for x in re.split(r"\s*(?:→|/)\s*", c):
            x = x.strip()
            if x:
                out.append(x)
    return out


def liste(rangees):
    lignes = []
    for r in rangees:
        cs = cases(corrige(r))
        lignes.append((" / " if any(" " in c for c in cs) else " ").join(cs))
    return "\n".join(lignes)


def contenu():
    sons, ordre = lire()
    T = {}
    for son in ordre:
        p = sons[son]
        if p.get("SYLLABES"):
            T["s:" + son] = liste(p["SYLLABES"])
        if p.get("MOTS"):
            T["m:" + son] = liste(p["MOTS"])
        txt = [corrige(x) for x in p.get("PHRASES", []) + p.get("TEXTE", [])]
        if txt:
            T["t:" + son] = "\n".join(txt)
    return T, ordre


def main():
    T, ordre = contenu()
    if "--json" in sys.argv:
        json.dump(T, open(sys.argv[sys.argv.index("--json") + 1], "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    if "--ecrire" not in sys.argv:
        print(len(ordre), "sons,", len(T), "contenus")
        for son in ordre:
            print(son.ljust(5), " ".join(k + "=" + str(len(T[k + ":" + son].replace("/", " ").split())) if k + ":" + son in T else k + "=–" for k in "smt"))
        return
    p = os.path.join(RACINE, "enseignants.html")
    s = open(p, encoding="utf-8").read()
    m = re.search(r"const ORIGINAL_TEXTS=(\{.*?\});", s)
    base = json.loads(m.group(1))
    base.update(T)
    s = s[:m.start(1)] + json.dumps(base, ensure_ascii=False, separators=(",", ":")) + s[m.end(1):]
    open(p, "w", encoding="utf-8").write(s)
    p = os.path.join(RACINE, "zoo-connecte.html")
    s = open(p, encoding="utf-8").read()
    i = s.index("  var DEFAULTS = {")
    j = s.index("\n  };", i)
    corps = ",\n".join("    " + json.dumps(k, ensure_ascii=False) + ": " + json.dumps(v, ensure_ascii=False) for k, v in base.items())
    s = s[:i] + "  var DEFAULTS = {\n" + corps + s[j:]
    open(p, "w", encoding="utf-8").write(s)
    print("écrit :", len(base), "contenus dont", len(T), "tirés des fiches")


main()
