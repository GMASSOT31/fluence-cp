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
    js = "/* « J’infère » : 120 petites histoires à écouter (source : fiches d’inférences fournies par Gabriel). Fichier fabriqué par tools/inferences.py : ne pas le modifier à la main. */\n"
    js += "(function () {\n  \"use strict\";\n  var THEMES = " + json.dumps(themes, ensure_ascii=False) + ";\n  var ITEMS = [\n"
    js += ",\n".join("    " + json.dumps(i, ensure_ascii=False) for i in items) + "\n  ];\n" + (ROOT / "tools/inferences/code.js").read_text(encoding="utf-8") + "})();\n"
    if "--ecrire" in sys.argv: (ROOT / "inferences.js").write_text(js, encoding="utf-8"); print("inferences.js écrit :", len(items), "textes")
    else: print(js[:600])
main()
