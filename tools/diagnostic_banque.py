#!/usr/bin/env python3
"""Fabrique diagnostic-banque.js à partir de docs/diagnostic-lecture/banque-pilote.json (banque pilote relue par Gabriel).

Les questions ne sont jamais réécrites ici : le script ne garde que les champs utiles au Zoo
(identifiant, type, étape visée, mot écrit, étapes à connaître, images) et refuse une banque incohérente.

    python3 -I tools/diagnostic_banque.py            # vérifie seulement
    python3 -I tools/diagnostic_banque.py --ecrire   # refait diagnostic-banque.js
"""
import json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "docs", "diagnostic-lecture", "banque-pilote.json")
OUT = os.path.join(ROOT, "diagnostic-banque.js")
TYPES = {"syllabe": "s", "pseudo_mot": "p", "mot_lu": "m", "mot_image": "i", "dictee": "d"}


def main():
    with open(SRC, encoding="utf-8") as f:
        bank = json.load(f)
    assert bank.get("format") == "zoo-diagnostic-lecture", "format inconnu"
    items, seen = [], set()
    for it in bank["items"]:
        assert it["id"] not in seen, "identifiant en double : " + it["id"]
        seen.add(it["id"])
        assert it["type"] in TYPES, "type inconnu : " + it["type"]
        assert it["cible"] in it["etapes_requises"], "étape visée absente des étapes requises : " + it["id"]
        o = {"id": it["id"], "t": TYPES[it["type"]], "c": it["cible"], "w": it["ecrit"], "req": it["etapes_requises"]}
        if it["type"] == "mot_image":
            im = it["images"]
            assert len(im["distracteurs"]) == 3, "il faut trois distracteurs : " + it["id"]
            o["pic"] = [im["cible"]["emoji"], im["cible"]["mot"]]
            o["traps"] = [[d["emoji"], d["mot"]] for d in im["distracteurs"]]
        if it["type"] == "dictee":
            o["g"] = it["graphemes"]
        items.append(o)
    steps = sorted(set(i["c"] for i in items))
    print("%d questions, %d étapes : %s" % (len(items), len(steps), " ".join(steps)))
    if "--ecrire" in sys.argv:
        body = ",\n".join("    " + json.dumps(i, ensure_ascii=False, separators=(",", ":")) for i in items)
        txt = ("/* Banque pilote du diagnostic de lecture (décodage). FICHIER FABRIQUÉ : ne pas le modifier à la main.\n"
               "   Source : docs/diagnostic-lecture/banque-pilote.json (version %s, %s) ; refaire avec\n"
               "   python3 -I tools/diagnostic_banque.py --ecrire\n"
               "   t = s syllabe, p pseudo-mot, m mot lu (un adulte note), i mot → image, d dictée ; c = étape visée ; req = étapes à connaître. */\n"
               "(function (root) {\n  var BANK = [\n%s\n  ];\n"
               "  if (typeof module !== \"undefined\" && module.exports) module.exports = BANK;\n  else root.ZooDiagBank = BANK;\n"
               "})(typeof window !== \"undefined\" ? window : this);\n") % (bank.get("version"), bank.get("date"), body)
        with open(OUT, "w", encoding="utf-8") as f:
            f.write(txt)
        print("écrit :", os.path.relpath(OUT, ROOT))


if __name__ == "__main__":
    main()
