#!/usr/bin/env python3
"""Bande-son de l'introduction « LE ZOO DES SAVOIRS » : tout est synthétisé ici (grondement, montée,
choc, signature de cuivres et de cloches), sauf le rugissement (enregistrement CC0, voir SOURCES.md).
Usage : python3 -I son.py <dossier de sortie>   ->  son-long.wav (6 s) et son-court.wav (1,4 s), 48 kHz stéréo."""
import sys, wave, subprocess, os
import numpy as np
SR = 48000
ICI = os.path.dirname(os.path.abspath(__file__))
rng = np.random.default_rng(7)

def t(d): return np.arange(int(d * SR)) / SR
def env(n, a=0.01, r=0.1, curve=1.0):
    e = np.ones(n); na, nr = int(a * SR), int(r * SR)
    na, nr = min(na, n), min(nr, n)
    if na: e[:na] = np.linspace(0, 1, na) ** curve
    if nr: e[-nr:] *= np.linspace(1, 0, nr) ** 1.5
    return e
def lowpass(x, fc):
    """Filtre passe-bas doux (dans le domaine des fréquences)."""
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(X / (1 + (f / fc) ** 4), len(x))
def highpass(x, fc):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(X * (1 - 1 / (1 + (f / fc) ** 4)), len(x))
def place(mix, x, at, gain=1.0, pan=0.0):
    """Pose un son mono x à l'instant at (s) ; pan -1 gauche … +1 droite."""
    i = int(at * SR); n = min(len(x), mix.shape[1] - i)
    if n <= 0: return
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    mix[0, i:i + n] += x[:n] * gain * l * 1.414; mix[1, i:i + n] += x[:n] * gain * r * 1.414
def reverb(mix, secs=2.2, wet=0.28):
    """Salle : convolution avec un bruit qui s'éteint (différent à gauche et à droite)."""
    n = int(secs * SR); out = []
    for c in range(2):
        ir = rng.standard_normal(n) * np.exp(-np.arange(n) / (secs * SR / 6.5)); ir = lowpass(ir, 5200); ir[:int(0.012 * SR)] = 0
        ir /= np.sqrt((ir ** 2).sum())
        m = len(mix[c]) + n; y = np.fft.irfft(np.fft.rfft(mix[c], m) * np.fft.rfft(ir, m), m)[:len(mix[c])]
        out.append(mix[c] + wet * y)
    return np.array(out)

# --- instruments ---
def cuivre(freq, dur, bright=1.0, vib=0.004):
    """Cor / cuivre : harmoniques qui s'ouvrent à l'attaque, léger vibrato, deux voix désaccordées."""
    x = t(dur); out = np.zeros(len(x)); ouv = 1 - np.exp(-x / 0.09)
    for det in (-0.0025, 0.0025):
        ph = 2 * np.pi * freq * (1 + det) * (x + vib * np.sin(2 * np.pi * 5.2 * x) / (2 * np.pi * 5.2) * 6)
        for k in range(1, 15):
            if freq * k > 9000: break
            amp = (1 / k ** 1.15) * np.exp(-k * (1.9 - 1.5 * ouv * bright) / 6)
            out += amp * np.sin(k * ph + rng.uniform(0, 6.28))
    return out * env(len(x), 0.05, min(0.5, dur * 0.5)) * 0.2
def cordes(freq, dur):
    """Nappe de cordes : dents de scie désaccordées, adoucies."""
    x = t(dur); out = np.zeros(len(x))
    for det in (-0.006, -0.002, 0.003, 0.007):
        f = freq * (1 + det); ph = f * x + rng.uniform(0, 1)
        out += 2 * (ph - np.floor(ph + 0.5))
    return lowpass(out, 2600) * env(len(x), 0.35, min(0.9, dur * 0.5)) * 0.07
def cloche(freq, dur=1.6):
    """Petite cloche dorée (partiels inharmoniques)."""
    x = t(dur); out = np.zeros(len(x))
    for k, a, d in ((1, 1, 1), (2.76, 0.5, 0.55), (5.4, 0.25, 0.3), (8.93, 0.12, 0.18)):
        out += a * np.sin(2 * np.pi * freq * k * x) * np.exp(-x / (0.55 * d))
    return out * env(len(x), 0.002, 0.2) * 0.1
def grondement(dur):
    """Grondement grave : deux basses qui battent + souffle sourd."""
    x = t(dur); b = np.sin(2 * np.pi * 41 * x) + 0.7 * np.sin(2 * np.pi * 43.5 * x + 1) + 0.35 * np.sin(2 * np.pi * 82.4 * x)
    n = lowpass(rng.standard_normal(len(x)), 110) * 3.0
    return (b * 0.5 + n) * (0.75 + 0.25 * np.sin(2 * np.pi * 0.7 * x))
def montee(dur):
    """Montée : souffle qui s'ouvre + note qui grimpe."""
    x = t(dur); p = x / dur; n = rng.standard_normal(len(x)); out = np.zeros(len(x)); blk = 2048
    for i in range(0, len(x), blk):          # filtre qui s'ouvre, par blocs fondus
        seg = n[i:i + blk * 2]
        if len(seg) < 64: break
        fc = 200 + 5200 * (i / len(x)) ** 2.2
        y = lowpass(seg, fc) * np.hanning(len(seg)); out[i:i + len(seg)] += y
    f = 73.4 * 2 ** (p * p * 1.0); ph = 2 * np.pi * np.cumsum(f) / SR
    ton = np.sin(ph) + 0.5 * np.sin(2 * ph) + 0.3 * np.sin(3 * ph)
    return (out * 0.5 + ton * 0.22) * p ** 2.4 * env(len(x), 0.01, 0.05)
def choc(dur=1.8):
    """Choc grave (tambour profond) au sommet du rugissement."""
    x = t(dur); f = 38 + 70 * np.exp(-x / 0.05); ph = 2 * np.pi * np.cumsum(f) / SR
    clac = lowpass(rng.standard_normal(len(x)), 900) * np.exp(-x / 0.03)
    return np.sin(ph) * np.exp(-x / 0.45) + 0.5 * clac
def rugissement():
    """Le rugissement enregistré (extrait choisi), nettoyé du souffle aigu et un peu épaissi."""
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(ICI, "sources", "rugissement.flac"), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, dtype=np.float32).astype(float)
    x = x[int(1.15 * SR):int(4.35 * SR)]            # du début de la montée à la fin du souffle
    x = lowpass(highpass(x, 45), 6500)
    grave = lowpass(x, 160)                          # octave grave ajoutée pour le poids
    x = x + 0.6 * grave
    return x / np.abs(x).max() * env(len(x), 0.12, 0.5)

FA_D, LA, RE = 185.0, 220.0, 146.83   # ré majeur : ré – fa# – la
def signature(mix, at, court=False):
    """Signature : trois notes qui montent (ré – la – ré), puis l'accord de ré majeur qui s'ouvre, cloches dorées."""
    pas = 0.13 if court else 0.2
    tenue = 0.9 if court else 2.3
    for i, f in enumerate((RE * 2, LA * 2)):
        place(mix, cuivre(f, pas + 0.12, 1.0), at + i * pas, 0.9, -0.15 + 0.3 * i)
    a = at + 2 * pas
    for f, g, p in ((RE, 0.9, 0), (LA, 0.7, -0.35), (RE * 2, 0.75, 0.3), (FA_D * 2, 0.8, -0.2), (LA * 2, 0.6, 0.25), (RE * 4, 1.0, 0)):
        place(mix, cuivre(f, tenue, 1.15), a, g * 0.75, p)
        place(mix, cordes(f, tenue + 0.2), a - 0.1, g, -p)
    place(mix, cuivre(RE / 2, tenue, 0.6), a, 1.0)
    for i, f in enumerate((RE * 8, FA_D * 8, LA * 8, RE * 16) if not court else (RE * 8, LA * 8)):
        place(mix, cloche(f), a + 0.02 + i * (0.11 if not court else 0.07), 0.55, (-0.5, 0.4, -0.2, 0.5)[i])
    place(mix, choc(1.4), a, 0.5)

def finir(mix, crete=0.7):
    mix = reverb(mix)
    n = mix.shape[1]; f = int(0.5 * SR); mix[:, -f:] *= np.linspace(1, 0, f) ** 1.4; mix[:, :int(0.02 * SR)] *= np.linspace(0, 1, int(0.02 * SR))
    mix = np.tanh(mix / np.abs(mix).max() * 1.6) / np.tanh(1.6)      # limiteur doux
    return mix * crete
def ecrire(nom, mix):
    w = wave.open(nom, "wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix.T * 32767).astype(np.int16).tobytes()); w.close(); print(nom, "%.2f s" % (mix.shape[1] / SR))

def long():
    mix = np.zeros((2, int(6.0 * SR)))
    g = grondement(4.6); place(mix, g * env(len(g), 2.2, 1.6, 1.6), 0.0, 0.2)       # scène 1-2 : le mystère
    place(mix, montee(2.3), 0.35, 0.5)                                              # la montée
    r = rugissement(); place(mix, r, 2.3, 1.0, -0.05)                               # scène 3 : la puissance
    place(mix, choc(), 2.62, 0.75)
    signature(mix, 4.05)                                                            # scène 4 : la révélation
    return finir(mix)
def v2():
    """V2 à l'essai : 5 s ; le plus fort du rugissement (1,33 s après son début) tombe sur la gueule grande ouverte (2,03 s)."""
    mix = np.zeros((2, int(5.0 * SR)))
    g = grondement(3.4); place(mix, g * env(len(g), 1.0, 1.4, 1.6), 0.0, 0.2)
    place(mix, montee(1.2), 0.0, 0.4)
    r = rugissement(); place(mix, r, 0.70, 1.0, -0.05)
    place(mix, choc(), 1.95, 0.6)
    signature(mix, 3.0)
    return finir(mix)
def court():
    mix = np.zeros((2, int(1.5 * SR)))
    r = rugissement(); r = r[int(0.55 * SR):int(1.45 * SR)]; place(mix, r * env(len(r), 0.05, 0.5), 0.0, 0.5)
    place(mix, choc(1.2), 0.05, 0.6)
    signature(mix, 0.12, court=True)
    return finir(mix, 0.65)

if __name__ == "__main__":
    out = sys.argv[1] if len(sys.argv) > 1 else "."
    ecrire(os.path.join(out, "son-long.wav"), long()); ecrire(os.path.join(out, "son-court.wav"), court())
