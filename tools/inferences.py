#!/usr/bin/env python3
"""Fabrique inferences.js (activité « J'infère ») à partir de tools/inferences/extrait.json (120 textes recopiés du PDF de Gabriel, 12 fiches de 10).
Le PDF n'indique pas la bonne réponse : elle est donnée ici (OK), avec un pictogramme par réponse (PICS, emoji ≤ Unicode 11 pour les anciens iPad).
    python3 -I tools/inferences.py --ecrire
"""
import json, sys, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
THEMES = [["lieu", "📍 Où ? (le lieu)", 1, 2], ["agent", "🙋 Qui ? (le personnage)", 3, 4], ["temps", "⏰ Quand ? (le moment)", 5, 6], ["action", "🏃 Que fait-il ? (l’action)", 7, 8],
          ["objet", "🎁 De quoi parle-t-on ? (l’objet)", 9, 10], ["instrument", "🔧 Avec quoi ? (l’instrument)", 11, 11], ["categorie", "🗂️ Quelle sorte ? (la catégorie)", 12, 12]]
# bonne réponse (1, 2 ou 3) de chaque texte, fiche par fiche
OK = {1: "2 3 2 1 3 1 2 3 3 2", 2: "1 3 3 2 2 3 3 2 3 1", 3: "1 2 1 2 3 2 3 1 2 3", 4: "3 1 3 2 2 1 3 2 1 3", 5: "1 2 1 2 3 1 1 3 3 1", 6: "2 3 3 1 2 1 3 1 2 2",
      7: "2 3 1 3 3 3 1 3 1 2", 8: "2 3 3 3 2 3 2 1 3 2", 9: "3 2 1 3 2 3 3 2 1 2", 10: "1 1 3 3 1 3 2 1 2 3", 11: "2 3 3 2 3 1 3 3 2 3", 12: "2 3 2 2 2 1 3 2 3 1"}
PICS = {
 1: "🏫 🏊 🛁|🏃 🏠 🏫|🏊 🚗 🛋️|🚸 🚗 🔧|🛁 🛏️ 🍳|💇 🛋️ 🛁|🏫 🏃 🤸|🏊 🛁 🏖️|🐄 🏫 🚌|🦁 🎪 🛒",
 2: "🚗 🛋️ 🍼|🏊 🛁 🏖️|🛁 🛏️ 🍳|🛋️ 🎬 🛏️|🛋️ 🛏️ 🎬|🌳 🛏️ 🏠|🏠 🧗 🌳|🏊 📚 🏃|🥕 🛒 🎡|🍽️ 🥣 🎬",
 3: "🐓 🐔 🐇|🦟 🐸 🐝|🧙 👸 🤴|👨 👩 👩‍🏫|👨 🚰 🔧|🏹 ☠️ 🎣|🎹 🎤 🎻|🚒 🏍️ 🤸|✈️ 🚆 ⛵|🐝 🐍 🦔",
 4: "🐓 🐔 🐥|🐘 🐄 🦁|🎹 🎻 🎼|🐈 🐕 🔑|💉 🚒 🔧|👮 💉 🏇|🏇 🎪 🐕|🍳 🧙 👸|🎟️ 🎨 🗿|🎪 🚜 🎩",
 5: "ven. dim. lun.|🌅 ☀️ 🌙|🌷 ☀️ 🍂|🎆 🎄 🐣|🌅 ☀️ 🌙|🌅 ☀️ 🌙|❄️ ☀️ 🍂|⏸️ ▶️ 🏁|🏫 dim. 🏖️|🌅 ☀️ 🌙",
 6: "🏖️ 🎒 🎓|🌅 🎒 ✉️|🌷 ☀️ ❄️|ven. sam. dim.|🌅 😴 🌙|🍎 🥧 🔥|mar. dim. jeu.|🔔 👋 📖|⏰ 🛏️ 🍽️|🌅 ☀️ 🌙",
 7: "🏊 ⚽ 🎾|🥣 👕 🚿|🎻 🎤 🎭|📖 🎤 💃|👦 👩 👣|🛏️ 🚸 🐈|🔑 🚗 🚶|🍾 🏹 🎣|✉️ ✏️ 📞|🛒 🚸 🌳",
 8: "🍪 🃏 ♟️|🍳 ✏️ 🎨|🍽️ 💡 🕯️|🌲 🔍 💊|🛒 🚴 🔧|🌳 🥚 🍄|🚴 💦 🛏️|🚿 🛏️ 🥣|🎨 🚿 💄|🍞 🎂 🚿",
 9: "🧥 ✏️ 🎒|🧙 🎭 👜|🎀 ➰ ⭕|🔵 ⚽ 🌀|📓 ✏️ 📐|📺 ❄️ 📰|🖍️ ✏️ ◻️|🧶 🧢 👓|👠 👙 👗|🧢 👔 🎩",
 10: "⌚ ✏️ 🎒|🍲 🥚 🍽️|🐔 🦉 🐓|☕ 🍭 🍬|⚫ ⛄ 🏹|💡 🛋️ 🌙|☁️ 🌾 🌳|🐎 🏰 🐴|🚀 ↕️ 📶|⛷️ 🌊 🛹",
 11: "👓 🔭 📷|🎮 📺 🔑|🍎 ☁️ 🚿|🔪 🧔 ✂️|🚆 🚗 ✈️|📖 📺 🎒|👀 🔭 🔬|💻 🖥️ 🖱️|⚒️ 🔪 🔨|⛵ 🦷 ⚔️",
 12: "🍎 🥕 🌷|💍 🍽️ 🍴|⚽ 🎨 🎲|🦋 🐜 🐍|📕 💬 🖍️|🧹 🧺 🧼|⛰️ 🏙️ 🌊|💐 💍 🎂|📓 👕 🧸|🍬 🍦 🍰",
}
# Thème « Comprendre la phrase » (09/12/2026, exercice 12 du point d'étape de janvier) : une phrase dite, 4 images, pas de texte lu pour les réponses.
# Scènes en pictogrammes (ZooInfer.scene) : mots séparés par un espace = côte à côte ; A/B = A sur B ; A@B = A dans B ; A^B = A devant B ; + grand, - petit.
# (phrase, bonne image 1-4, 4 scènes, 4 descriptions pour l'enseignant et les lecteurs d'écran)
PHRASES = [
 ("Le chien n’est pas dans la maison.", 1, "🐶 🏠|🐶@🏠|🐱@🏠|🐱 🏠", "le chien à côté de la maison|le chien dans la maison|le chat dans la maison|le chat à côté de la maison"),
 ("La fille ne court pas.", 2, "🏃‍♀️|🚶‍♀️|🏃‍♂️|🚶‍♂️", "une fille qui court|une fille qui marche|un garçon qui court|un garçon qui marche"),
 ("L’oiseau n’est pas sur l’arbre.", 3, "🐦/🌳|🐱/🌳|🐦 🌳|🐱 🌳", "l’oiseau sur l’arbre|le chat sur l’arbre|l’oiseau à côté de l’arbre|le chat à côté de l’arbre"),
 ("La pomme n’est pas dans le panier.", 4, "🍎@🧺|🍌@🧺|🍌 🧺|🍎 🧺", "la pomme dans le panier|la banane dans le panier|la banane à côté du panier|la pomme à côté du panier"),
 ("Le rond est grand mais pas rouge.", 2, "🔴+|🔵+|🔵-|🔴-", "un grand rond rouge|un grand rond bleu|un petit rond bleu|un petit rond rouge"),
 ("Le cœur est rouge mais pas grand.", 3, "❤️+|💙+|❤️-|💙-", "un grand cœur rouge|un grand cœur bleu|un petit cœur rouge|un petit cœur bleu"),
 ("L’étoile est dans le cercle.", 1, "⭐@⭕|⭐ ⭕|⭐/⭕|❤️@⭕", "l’étoile dans le cercle|l’étoile à côté du cercle|l’étoile sur le cercle|le cœur dans le cercle"),
 ("Le crayon est sur le cahier.", 3, "📓/✏️|✏️ 📓|✏️/📓|✂️/📓", "le cahier sur le crayon|le crayon à côté du cahier|le crayon sur le cahier|les ciseaux sur le cahier"),
 ("Le chat est sous le parapluie.", 2, "🐱/☂️|☂️/🐱|☂️/🐶|🐱 ☂️", "le chat sur le parapluie|le chat sous le parapluie|le chien sous le parapluie|le chat à côté du parapluie"),
 ("La tasse est devant le carton.", 4, "📦^☕|☕/📦|🥛^📦|☕^📦", "le carton devant la tasse|la tasse sur le carton|le verre devant le carton|la tasse devant le carton"),
 ("Le ballon est derrière le carton.", 1, "📦^⚽|⚽^📦|⚽/📦|⚽ 📦", "le ballon derrière le carton|le ballon devant le carton|le ballon sur le carton|le ballon à côté du carton"),
 ("Le ballon est sur le carton.", 2, "📦/⚽|⚽/📦|⚽@📦|⚽ 📦", "le carton sur le ballon|le ballon sur le carton|le ballon dans le carton|le ballon à côté du carton"),
 ("Le vélo est suivi par la moto.", 1, "⬅️ 🚲 🏍️|⬅️ 🏍️ 🚲|⬅️ 🚗 🏍️|⬅️ 🚲 🚗", "le vélo devant, la moto derrière|la moto devant, le vélo derrière|la voiture devant, la moto derrière|le vélo devant, la voiture derrière"),
 ("Le vélo suit la moto.", 2, "⬅️ 🚲 🏍️|⬅️ 🏍️ 🚲|⬅️ 🚗 🏍️|⬅️ 🚲 🚗", "le vélo devant, la moto derrière|la moto devant, le vélo derrière|la voiture devant, la moto derrière|le vélo devant, la voiture derrière"),
 ("La voiture est suivie par le bus.", 3, "⬅️ 🚌 🚗|⬅️ 🚗 🚲|⬅️ 🚗 🚌|⬅️ 🚲 🚌", "le bus devant, la voiture derrière|la voiture devant, le vélo derrière|la voiture devant, le bus derrière|le vélo devant, le bus derrière"),
 ("Le chien est poursuivi par le chat.", 4, "⬅️ 🐱 🐶|⬅️ 🐶 🐭|⬅️ 🐭 🐱|⬅️ 🐶 🐱", "le chat devant, le chien derrière|le chien devant, la souris derrière|la souris devant, le chat derrière|le chien devant, le chat derrière"),
 ("La souris suit le chat.", 1, "⬅️ 🐱 🐭|⬅️ 🐭 🐱|⬅️ 🐶 🐭|⬅️ 🐱 🐶", "le chat devant, la souris derrière|la souris devant, le chat derrière|le chien devant, la souris derrière|le chat devant, le chien derrière"),
 ("Le camion est suivi par la voiture.", 2, "⬅️ 🚗 🚚|⬅️ 🚚 🚗|⬅️ 🚚 🚌|⬅️ 🚌 🚗", "la voiture devant, le camion derrière|le camion devant, la voiture derrière|le camion devant, le bus derrière|le bus devant, la voiture derrière"),
 ("Le garçon les montre.", 3, "👦 👉 👧|👧 👉 👦 👦|👦 👉 👧 👧|👧 👧 👉 👦", "le garçon montre une fille|la fille montre deux garçons|le garçon montre deux filles|deux filles montrent le garçon"),
 ("La fille le montre.", 1, "👧 👉 👦|👧 👉 👦 👦|👦 👉 👧|👧 👉 👧", "la fille montre un garçon|la fille montre deux garçons|le garçon montre la fille|la fille montre une fille"),
 ("Il la montre.", 4, "👦 👉 👦|👧 👉 👦|👦 👉 👧 👧|👦 👉 👧", "un garçon montre un garçon|une fille montre un garçon|un garçon montre deux filles|un garçon montre une fille"),
 ("Elle les montre.", 2, "👧 👉 👦|👧 👉 👦 👦|👦 👉 👧 👧|👦 👦 👉 👧", "une fille montre un garçon|une fille montre deux garçons|un garçon montre deux filles|deux garçons montrent une fille"),
 ("Ils la montrent.", 3, "👦 👉 👧|👧 👧 👉 👦|👦 👦 👉 👧|👦 👦 👉 👧 👧", "un garçon montre une fille|deux filles montrent un garçon|deux garçons montrent une fille|deux garçons montrent deux filles"),
 ("Elles le montrent.", 1, "👧 👧 👉 👦|👧 👉 👦|👦 👦 👉 👧|👧 👧 👉 👦 👦", "deux filles montrent un garçon|une fille montre un garçon|deux garçons montrent une fille|deux filles montrent deux garçons"),
]
PHRASE_Q = "Touche l’image qui va avec la phrase."
# coquilles de l'extraction (lettres en exposant « Mme »)
FIX = {"me Rémi se rend dans la boutique de M Crochu": "Rémi se rend dans la boutique de Mme Crochu", "il cherche M me Crochu": "il cherche Mme Crochu",
       "Mme Au cours de l’année, Mariot": "Au cours de l’année, Mme Mariot", "il va jouer au tennis": "jouer au tennis", "parle t-on": "parle-t-on"}
def fix(s):
    for a, b in FIX.items(): s = s.replace(a, b)
    return s
def main():
    src = json.loads((ROOT / "tools/inferences/extrait.json").read_text(encoding="utf-8")); items = []
    assert len(src) == 120
    for o in src:
        c, n = o["c"], o["n"]; ok = int(OK[c].split()[n - 1]); pics = PICS[c].split("|")[n - 1].split()
        assert len(pics) == 3 and 1 <= ok <= 3 and len(o["a"]) == 3, (c, n)
        items.append({"id": "c%d-%d" % (c, n), "t": fix(o["t"]), "q": fix(o["q"]), "a": [fix(a) for a in o["a"]], "ok": ok - 1, "p": pics})
    themes = [{"id": t[0], "label": t[1], "from": (t[2] - 1) * 10, "to": t[3] * 10} for t in THEMES]
    for k, (t, ok, pics, desc) in enumerate(PHRASES):
        pics, desc = pics.split("|"), desc.split("|"); assert len(pics) == 4 and len(desc) == 4 and 1 <= ok <= 4 and len(set(pics)) == 4, t
        items.append({"id": "ph-%d" % (k + 1), "t": t, "q": PHRASE_Q, "a": desc, "ok": ok - 1, "p": pics, "pic": 1})
    themes.append({"id": "phrase", "label": "🗣️ Comprendre la phrase (point d’étape de janvier)", "from": 120, "to": 120 + len(PHRASES)})
    js = "/* « J’infère » : 120 petites histoires à écouter (source : fiches d’inférences fournies par Gabriel) + phrases à comprendre (une phrase, 4 images). Fichier fabriqué par tools/inferences.py : ne pas le modifier à la main. */\n"
    js += "(function () {\n  \"use strict\";\n  var THEMES = " + json.dumps(themes, ensure_ascii=False) + ";\n  var ITEMS = [\n"
    js += ",\n".join("    " + json.dumps(i, ensure_ascii=False) for i in items) + "\n  ];\n" + (ROOT / "tools/inferences/code.js").read_text(encoding="utf-8") + "})();\n"
    if "--ecrire" in sys.argv: (ROOT / "inferences.js").write_text(js, encoding="utf-8"); print("inferences.js écrit :", len(items), "textes")
    else: print(js[:600])
main()
