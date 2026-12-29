#!/usr/bin/env python3
"""Fabrique un petit site de test local (tools/test-site/, ignoré par git), sans toucher à Supabase.

Usage (depuis la racine du dépôt) :
    python3 tools/build_test_pages.py
    python3 -m http.server 8765 --bind 127.0.0.1 --directory tools/test-site

Pages produites :
  zoo-test.html          Zoo élève branché sur le faux serveur tools/fake-supabase.js
                         (options d'URL : ?lirecartes=1  progression préremplie, ?sanscode=1  sans code enseignant,
                          ?illimite=1  parties illimitées, ?prix4=1  roue à 4 pièces)
                         + window.__t : accès aux fonctions internes du Zoo pour les tests (uniquement ici)
  enseignants-test.html  Espace enseignant branché sur tools/fake-auth.js (admin par défaut, ?teacher=1 pour enseignant)
  labo-calcul-test.html   Laboratoire de calcul (privé), côté élève, branché sur tools/fake-labo.js ; enseignants-test.html?role=admin|teacher|refuse montre aussi la bascule Calcul intégrée
                         (?who=ok|refuse|none, ?off=1, ?role=admin|teacher|refuse|out, ?fail=1 ; voir l'en-tête de fake-labo.js)
  eleve-test.html        Connexion élève branchée sur tools/fake-auth.js (PIN accepté : 4321)
  zoo-connecte.html, enseignants.html, eleve.html, demo.js, demo-tour.js : copies réelles ;
                         la démo sans compte se teste avec zoo-connecte.html?demo=1&new=1
Vérifier la syntaxe : python3 tools/check_syntax.py
"""
import os
import random
import re
import shutil

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "tools", "test-site")
CDN = '<script src="vendor/supabase.js?v=2.118.0"></script>'
LOADER = re.compile(r"<script>/\* Démo sans compte.*?</script>", re.S)
FLAP_HOOK = ("window.__flap={bird:bird,pipes:pipes,state:function(){return{t:t,dead:dead,won:won,started:started,ended:ended,passed:passed,scroll:scroll,lives:lives,inv:inv}},"
             "setT:function(v){t=v;bi=FLAP_BANNERS.filter(function(x){return x<=v}).length}};")
TILES_HOOK = ("window.__tiles={rows:function(){return rows},state:function(){return{t:t,lives:lives,score:score,dead:dead,ended:ended,started:started,model:target.model}},setT:function(v){t=v},setScore:function(v){score=v},finish:finish};")
HOOK_AT = '  function bootExercisePreview(preview) {'
HOOK = ("window.__t={saveNow:saveNow,homoMine:homoMine,homoCfgOf:homoCfgOf,homoWhere:homoWhere,homoPlan:homoPlan,positOrder:positOrder,positDue:positDue,positStart:positStart,positPO:function(){return PO},gsRun:function(){return GSRUN},gsUnits:gsUnits,gsPlay:gsPlay,tilesRemedEnd:tilesRemedEnd,REMED_NAMES:REMED_NAMES,S:S,finishSingleReading:finishSingleReading,decompStart:decompStart,decompEnd:decompEnd,DC:DC,ductusLetters:ductusLetters,IF:IF,inferEnd:inferEnd,ductusEnd:ductusEnd,DU:DU,ductusMine:ductusMine,ductusStart:ductusStart,getData:function(){return data},listenClean:listenClean,save:save,getHome:function(){return HOME},getOut:function(){return OUT},getOutx:function(){return OUTX},outGames:outGames,listenStart:listenStart,listenEnd:listenEnd,homeMerge:homeMerge,modeCheck:modeCheck,playGame:playGame,finishScore:finishScore,coins:coins,credits:credits,xaEnd:xaEnd,XA:XA,inferStart:inferStart,xaStart:xaStart,autoAnalyse:autoAnalyse,assignClean:assignClean,phonoEnd:phonoEnd,comprEnd:comprEnd,remedNow:remedNow,remedMark:remedMark,remedGo:remedGo,tilesRemed:tilesRemed,DS:DS,comprStart:comprStart,comprDone:comprDone,comprHas:comprHas,CP:CP,phonoStart:phonoStart,phonoDone:phonoDone,phonoHas:phonoHas,PH:PH,lireLaunch:lireLaunch,show:show,recCount:recCount,soundSent:soundSent,isUnlocked:isUnlocked,getSes:function(){return ses},listenStopVoice:listenStopVoice,mission:mission,missionBase:missionBase,pathSteps:pathSteps,pathNeeds:pathNeeds,refreshPhonemeOrder:refreshPhonemeOrder,getData:function(){return data},aheadOK:aheadOK,ses:ses,nextStep:nextStep,dicteeNext:dicteeNext,dicteeStart:dicteeStart,dicteeEnd:dicteeEnd,enterStudent:enterStudent,data:data,LS:LS,G:G,finishScore:finishScore,winCoin:winCoin,coins:coins,listenEnd:listenEnd,listenStart:listenStart,show:show,listenPick:listenPick,"
        "listenMine:listenMine,listenNeed:listenNeed,pendingWheels:pendingWheels,renderHome:renderHome,renderJeux:renderJeux,"
        "LISTEN_ITEMS:LISTEN_ITEMS,LISTEN_WORDS:LISTEN_WORDS,LISTEN_SYL_CONS:LISTEN_SYL_CONS,LISTEN_SYL_VOW:LISTEN_SYL_VOW,SYL_VOWELS:SYL_VOWELS,SYL_E_WORDS:SYL_E_WORDS,SYL_SAY_FIX:SYL_SAY_FIX,SYL_NO_INVERSE:SYL_NO_INVERSE,LISTEN_SKIP:LISTEN_SKIP,sylOK:sylOK,sylSay:sylSay,sylConsAll:sylConsAll,sylVowSay:sylVowSay,"
        "listenSpeak:listenSpeak,listenSay:listenSay,DS:DS,dicteeNext:dicteeNext,dicteeMine:dicteeMine,openWheel:openWheel,showEvolution:showEvolution,charFor:charFor,uid:uid,saveReview:saveReview,petState:petState,isValid:isValid,confetti:confetti,statDiff:statDiff,statsMine:statsMine,statDay:statDay};")


def read(name):
    return open(os.path.join(ROOT, name), encoding="utf-8").read()


def write(name, text):
    with open(os.path.join(OUT, name), "w", encoding="utf-8") as f:
        f.write(text)


def swap_backend(text, fake, token=False):
    v = random.randint(100, 99999)
    # ?tk= : autre jeton fictif (essais de session de tools/test_sessions.js)
    tag = ('<script>sessionStorage.setItem("zoo_student_token",(/[?&]tk=(\\w+)/.exec(location.search)||[0,"tok"])[1]);</script>' if token else "") + \
          '<script src="fake-mode.js?v=%d"></script><script src="%s?v=%d"></script>' % (v, fake, v)
    if LOADER.search(text):
        return LOADER.sub(lambda m: tag, text, count=1)
    if CDN in text:
        return text.replace(CDN, tag, 1)
    raise SystemExit("Balise Supabase introuvable : la page a changé, adapter tools/build_test_pages.py")


def make_test_voice(path):
    """WAV mono 16 kHz de 0,4 s (bip à 660 Hz) : « voix de l'admin » des tests"""
    import math, struct, wave
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with wave.open(path, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(16000)
        w.writeframes(b"".join(struct.pack("<h", int(12000 * math.sin(2 * math.pi * 660 * i / 16000))) for i in range(6400)))


def main():
    os.makedirs(OUT, exist_ok=True)
    zoo = swap_backend(read("zoo-connecte.html"), "fake-supabase.js", token=True)
    if zoo.count(HOOK_AT) != 1:
        raise SystemExit("Point d’insertion de window.__t introuvable ou ambigu dans zoo-connecte.html")
    zoo = zoo.replace(HOOK_AT, "  " + HOOK + "\n" + HOOK_AT, 1)
    zoo = zoo.replace("/*TEST_HOOK_FLAP*/", FLAP_HOOK, 1)   # accès à l'oiseau pour les tests (uniquement ici)
    zoo = zoo.replace("/*TEST_HOOK_TILES*/", TILES_HOOK, 1)
    # Parcours GS par défaut (gs-carte.js › DEFAULT, lot du 19/12/2026) : les essais des lots précédents se jouent SANS lui (profil « parcours personnalisé ») ;
    # il est actif avec window.__gsDefaut = true ou ?gsdefaut=1 (tools/test_gs_cahier.js). Aucun interrupteur dans le code publié : seule la liste est vidée ici.
    GS_DEF = '<script>if(!window.__gsDefaut&&!/[?&]gsdefaut=1/.test(location.search)&&window.ZooGSCarte)ZooGSCarte.DEFAULT.length=0;</script>'
    # Mots GS validés à l'écoute (gs-cahier.js › OK_STATIC) : window.__gsSansEcoute = true rejoue l'état « personne n'a écouté » (liste vidée ici seulement)
    GS_ECO = '<script>if(window.__gsSansEcoute&&window.ZooGSCahier)Object.keys(ZooGSCahier.OK_STATIC).forEach(function(k){delete ZooGSCahier.OK_STATIC[k]});</script>'
    CAH = '<script src="gs-cahier.js?v=3"></script>'
    if zoo.count(CAH) != 1:
        raise SystemExit("gs-cahier.js introuvable dans zoo-connecte.html")
    zoo = zoo.replace(CAH, CAH + GS_ECO, 1)
    for tag in ['<script src="gs-carte.js?v=7"></script>']:
        if zoo.count(tag) != 1:
            raise SystemExit("gs-carte.js introuvable dans zoo-connecte.html")
        zoo = zoo.replace(tag, tag + GS_DEF, 1)
    # « Mes sons » : ?voix=1 = une voix d'admin pour « on » (fichier de test fabriqué plus bas), sans appel au vrai serveur
    zoo = zoo.replace('<script src="audio-lecture.js', '<script>window.ZOO_VOICES={map:/[?&]voix=1/.test(location.search)?{"on":"on-test.wav"}:{},base:"audio/test-voix/"};</script><script src="audio-lecture.js', 1)
    write("zoo-test.html", zoo)
    ens = swap_backend(read("enseignants.html"), "fake-auth.js")
    if ens.count('<script src="gs-carte.js?v=7"></script>') != 1:
        raise SystemExit("gs-carte.js introuvable dans enseignants.html")
    ens = ens.replace('<script src="gs-carte.js?v=7"></script>', '<script src="gs-carte.js?v=7"></script>' + GS_DEF, 1)
    if ens.count(CAH) != 1:
        raise SystemExit("gs-cahier.js introuvable dans enseignants.html")
    ens = ens.replace(CAH, CAH + GS_ECO, 1)
    # le calcul intégré à l'espace enseignant : les appels lab_* de la page sont servis par l'API factice (sans remplacer le faux client de la page)
    ens = ens.replace('<script src="labo-config.js?v=1" defer></script>', '<script>window.__labNoClient=1</script><script src="fake-labo.js"></script><script src="fake-labo-fetch.js"></script>\n<script src="labo-config.js?v=1" defer></script>', 1)
    write("enseignants-test.html", ens)
    write("eleve-test.html", swap_backend(read("eleve.html"), "fake-auth.js"))
    for name in ["zoo-connecte.html", "enseignants.html", "eleve.html", "index.html", "mentions-legales.html", "confidentialite.html", "demo.js", "demo-tour.js", "share.js", "zoo-embed.js", "exo-data.js", "gs-revise.js", "ductus.js", "ductus-data.js", "inferences.js", "progressions.js", "diagnostic-banque.js", "diagnostic-lecture.js", "diagnostic-ui.js", "positionnement-banque.js", "positionnement.js", "positionnement-ui.js", "vocabulaire.js", "vocabulaire-import.js", "profils.js", "install.js", "session-eleve.js", "pedagogie.js", "mes-sons.js", "compr-admin.js", "gs-data.js", "etapes.js", "etapes-editeur.js", "gs-cahier.js", "gs-cahier-ui.js", "gs-carte.js", "gs-lecture.js", "modules-pedagogie.js", "modules-pedagogie.css", "catalogue-registre.js", "catalogue-enseignant.js", "catalogue-enseignant.css", "mode-simple.js", "mode-simple.css", "placement.js", "homophones-banque.js", "homophones.js", "homophones-jeu.js", "homophones.css", "homophones-enseignant.js"]:
        shutil.copy(os.path.join(ROOT, name), os.path.join(OUT, name))
    # la copie du Zoo ouverte en aperçu par l'espace enseignant (« Simuler ») suit la même règle du parcours GS par défaut que les pages d'essai
    with open(os.path.join(OUT, "zoo-connecte.html"), encoding="utf-8") as f:
        raw_zoo = f.read()
    with open(os.path.join(OUT, "zoo-connecte.html"), "w", encoding="utf-8") as f:
        f.write(raw_zoo.replace('<script src="gs-carte.js?v=7"></script>', '<script src="gs-carte.js?v=7"></script>' + GS_DEF, 1))
    shutil.copytree(os.path.join(ROOT, "img"), os.path.join(OUT, "img"), dirs_exist_ok=True)
    os.makedirs(os.path.join(OUT, "vendor"), exist_ok=True)   # client de secours pour anciens appareils (sans la vraie bibliothèque Supabase, remplacée par les faux serveurs)
    shutil.copy(os.path.join(ROOT, "vendor", "supabase-lite.js"), os.path.join(OUT, "vendor", "supabase-lite.js"))
    shutil.copy(os.path.join(ROOT, "vendor", "howler.core.min.js"), os.path.join(OUT, "vendor", "howler.core.min.js"))   # sons enregistrés du Zoo
    shutil.copy(os.path.join(ROOT, "vendor", "qrcode.js"), os.path.join(OUT, "vendor", "qrcode.js"))   # QR codes des fiches de connexion
    shutil.copytree(os.path.join(ROOT, "audio"), os.path.join(OUT, "audio"), dirs_exist_ok=True)
    shutil.copytree(os.path.join(ROOT, "fonts"), os.path.join(OUT, "fonts"), dirs_exist_ok=True)   # cursive Marelle du parcours GS
    make_test_voice(os.path.join(OUT, "audio", "test-voix", "on-test.wav"))
    shutil.copytree(os.path.join(ROOT, "vendor", "vosk"), os.path.join(OUT, "vendor", "vosk"), dirs_exist_ok=True)   # aide automatique à l'écoute (?aide=1)
    for name in ["audio-lecture.js", "aide-ecoute.js", "test-syllabes.html", "reward-wheel.js", "reward-wheel.css", "bilan-projet.js", "stats-projet.json", "hors-classe.js"]:
        shutil.copy(os.path.join(ROOT, name), os.path.join(OUT, name))
    shutil.copytree(os.path.join(ROOT, "guides"), os.path.join(OUT, "guides"), dirs_exist_ok=True)
    shutil.copy(os.path.join(ROOT, "lionceau.js"), os.path.join(OUT, "lionceau.js"))   # lionceau de l’accueil élève
    shutil.rmtree(os.path.join(OUT, "explorateurs"), ignore_errors=True)
    shutil.copytree(os.path.join(ROOT, "explorateurs"), os.path.join(OUT, "explorateurs"))   # jeu d’orientation de la salle de jeux
    shutil.copy(os.path.join(ROOT, "vendor", "three.module.min.js"), os.path.join(OUT, "vendor", "three.module.min.js"))
    shutil.copy(os.path.join(ROOT, "intro-cinematique.js"), os.path.join(OUT, "intro-cinematique.js"))   # introduction cinématique (espace enseignant)
    shutil.copy(os.path.join(ROOT, "intro-eleve.js"), os.path.join(OUT, "intro-eleve.js"))
    shutil.copytree(os.path.join(ROOT, "intro"), os.path.join(OUT, "intro"), dirs_exist_ok=True)
    for name in ["fake-mode.js", "fake-supabase.js", "fake-auth.js", "fake-labo.js", "fake-labo-fetch.js"]:
        shutil.copy(os.path.join(ROOT, "tools", name), os.path.join(OUT, name))
    # Laboratoire de calcul (privé) : pages branchées sur tools/fake-labo.js, plus les fichiers communs
    for name in ["labo-calcul.html"]:
        page = swap_backend(read(name), "fake-labo.js")
        if name == "labo-calcul.html":
            page = page.replace("var ADVANCE_MS = 1100;", "var ADVANCE_MS = 40;")   # tests rapides : passage à la question suivante presque immédiat
            page = page.replace("R = { act: act, lv: id,", "R = window.__R = { act: act, lv: id,")   # tests : la série en cours (bonne réponse de chaque question)
            page = page.replace('R = { x: true, act: "echecs"', 'R = window.__R = { x: true, act: "echecs"')
            page = page.replace("R = { x: true, act: act, lv: id, list: list", "R = window.__R = { x: true, act: act, lv: id, list: list")   # Je résous, Je compare, Je place
            page = page.replace('R = { m: true, act: "mult", lv: id,', 'R = window.__R = { m: true, act: "mult", lv: id,')
            page = page.replace("R = { cm: true, act: act, lv: id,", "R = window.__R = { cm: true, act: act, lv: id,")   # cubes, voisin, décompositions : la série en cours   # tables de multiplication : la série en cours (questions et réponses)
            page = page.replace("  function xEnd() {", "  window.__x = { xEnd: function () { xEnd(); } };\n  function xEnd() {")   # tests : la vraie fin de série des activités ajoutées
            page = page.replace("zoo-connecte.html", "zoo-test.html")
            # le cadre garde la classe et l'élève fictifs de la page (dans la vraie vie : le même jeton élève)
            page = page.replace('"&integre=1" + (openAvatarInFrame', '"&integre=1" + (location.search.match(/[?&](classe|hcid)=[\\w-]+/g) || []).map(function (x) { return "&" + x.slice(1); }).join("") + (openAvatarInFrame')   # le cadre « boutique / arcade » montre le Zoo branché sur le faux serveur
        write(name.replace(".html", "-test.html"), page)
    shutil.copy(os.path.join(ROOT, "labo-calcul.html"), os.path.join(OUT, "labo-calcul.html"))   # copie réelle : aperçu et simulateur de l’enseignant (?apercu=1, sans compte ni serveur)
    for name in ["labo-config.js", "labo-switch.js"]:
        if os.path.exists(os.path.join(ROOT, name)):
            shutil.copy(os.path.join(ROOT, name), os.path.join(OUT, name))
    shutil.copytree(os.path.join(ROOT, "calcul"), os.path.join(OUT, "calcul"), dirs_exist_ok=True)
    print("Site de test prêt dans tools/test-site/. Lancer :")
    print("  python3 -m http.server 8765 --bind 127.0.0.1 --directory tools/test-site")
    print("puis ouvrir http://localhost:8765/zoo-test.html , /enseignants-test.html , /zoo-connecte.html?demo=1&new=1")


if __name__ == "__main__":
    main()
