"""Mots enregistrés des activités GS « Je compte les syllabes » et « Je trouve le son » → audio/gs-mots.mp3 + audio/gs-mots.json.

IMPORTANT : ce script fabrique une VOIX DE SYNTHÈSE (fr-FR-DeniseNeural, débit normal). Ce n'est PAS une validation : chaque mot reste
« à écouter » tant qu'un adulte ne l'a pas écouté en entier et validé (Ma classe › fiche d'un élève de GS › Son parcours › « 🎧 Mots à écouter »,
ou OK_STATIC de gs-cahier.js après écoute). La validation est liée à l'empreinte (emp) du son de chaque mot : un mot refait redevient « à écouter ».
Le mot est dit seul, sans article, sans découpage. La liste des mots est lue dans gs-cahier.js (BANK) : ne pas la recopier ici.

Il faut : ffmpeg, node, edge-tts (python3 -m venv /tmp/zoo-venv && /tmp/zoo-venv/bin/pip install edge-tts) et l'accès à speech.platform.bing.com.
Lancer depuis la racine : /tmp/zoo-venv/bin/python tools/build_gs_mots_audio.py     (--liste : affiche seulement les mots, sans rien fabriquer)
Pour faire dire un mot autrement : DIRE ci-dessous (texte donné à la voix), relancer, réécouter ce mot."""
import asyncio, hashlib, importlib.util, json, os, sys, wave, array, subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
spec = importlib.util.spec_from_file_location("bas", os.path.join(HERE, "build_audio_sprite.py"))
bas = importlib.util.module_from_spec(spec); spec.loader.exec_module(bas)
RATE = bas.RATE

# mot → texte donné à la voix quand l'écriture seule est mal dite (à remplir après écoute ; vide au départ)
DIRE = {}


def mots():
    js = "var H=require(%s).ZooGSCahier;process.stdout.write(JSON.stringify(H.WORDS.map(function(x){return x.w})))" % json.dumps(os.path.join(ROOT, "gs-cahier.js"))
    return json.loads(subprocess.run(["node", "-e", js], check=True, capture_output=True, text=True).stdout)


async def main():
    words = mots()
    if "--liste" in sys.argv:
        print("%d mots : %s" % (len(words), ", ".join(words))); return
    voice, rate, out = "fr-FR-DeniseNeural", "+0%", os.path.join(ROOT, "audio")
    tmp = "/tmp/zoo-gs-mots"; os.makedirs(tmp, exist_ok=True)
    proxy = os.environ.get("HTTPS_PROXY") or os.environ.get("https_proxy")
    sem = asyncio.Semaphore(6)
    res = await asyncio.gather(*[bas.render(DIRE.get(w, w), tmp, voice, rate, proxy, sem) for w in words])
    pad, gap = int(0.04 * RATE), int(0.12 * RATE)
    full, sprite, emp, missing = array.array("h"), {}, {}, []
    for w, r in zip(words, res):
        if not r:
            missing.append(w); continue
        a, f, l = bas.speech_bounds(r["wav"])
        seg = a[max(0, f - int(0.015 * RATE)): min(len(a), l + int(0.06 * RATE))]
        start = len(full); full.extend([0] * pad); full.extend(seg)
        end = len(full) + pad // 2; full.extend([0] * gap)
        sprite[w] = [round(start * 1000 / RATE), round((end - start) * 1000 / RATE)]
        emp[w] = hashlib.sha1(seg.tobytes()).hexdigest()[:10]   # empreinte du son de CE mot : change si le mot est refait
    if not sprite:
        sys.exit("Aucun mot fabriqué (accès à speech.platform.bing.com ?) : rien n'est écrit.")
    wav = os.path.join(tmp, "_mots.wav")
    with wave.open(wav, "wb") as wv:
        wv.setnchannels(1); wv.setsampwidth(2); wv.setframerate(RATE); wv.writeframes(full.tobytes())
    mp3 = os.path.join(out, "gs-mots.mp3")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", wav, "-ac", "1", "-ar", str(RATE), "-codec:a", "libmp3lame", "-b:a", "48k", mp3], check=True)
    ver = hashlib.sha1(open(mp3, "rb").read()).hexdigest()[:8]
    with open(os.path.join(out, "gs-mots.json"), "w", encoding="utf-8") as f:
        json.dump({"voix": voice + " (synthèse, à valider à l'écoute)", "vitesse": rate, "src": "audio/gs-mots.mp3?v=" + ver, "sprite": sprite, "emp": emp,
                   "textes": {w: DIRE.get(w, w) for w in sprite}}, f, ensure_ascii=False, separators=(",", ":"))
    print("%s : %.0f Ko, %d mots sur %d, manquants : %s" % (mp3, os.path.getsize(mp3) / 1024, len(sprite), len(words), ", ".join(missing) or "aucun"))
    print("Tous ces mots sont « à écouter » : aucun n'est activable avant l'écoute et la validation d'un adulte.")

if __name__ == "__main__":
    asyncio.run(main())
