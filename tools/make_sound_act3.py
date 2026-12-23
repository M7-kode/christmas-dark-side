# /// script
# requires-python = ">=3.10"
# dependencies = ["numpy", "soundfile", "scipy"]
# ///
"""Act III: the court. A pompous organ-and-harpsichord march that trips over its own robe (C minor, 96 bpm, 16 bars), archive ambience, effects."""
from synth import *

BEAT = 60 / 96; BARS = 16; N = int(BARS * 4 * BEAT * SR)
CH = "Cm G7 Cm Fm Cm Ab G7 G7 Eb Bb Ab Eb Fm Cm G7 Cm".split()
TRI = {"Cm": ("C2", "G2", ["Eb4", "G4", "C5"]), "G7": ("G2", "D2", ["F4", "G4", "B4"]), "Fm": ("F2", "C2", ["F4", "Ab4", "C5"]), "Ab": ("Ab2", "Eb2", ["Eb4", "Ab4", "C5"]), "Eb": ("Eb2", "Bb2", ["Eb4", "G4", "Bb4"]), "Bb": ("Bb2", "F2", ["F4", "Bb4", "D5"])}
MEL = """C5 1 Eb5 .5 D5 .5 C5 1 G4 1|B4 1 D5 .5 C5 .5 B4 1 G4 1|C5 .5 D5 .5 Eb5 .5 F5 .5 G5 1 C6 1|Ab5 1.5 G5 .5 F5 1 - 1
G5 1 Eb5 .5 F5 .5 G5 .5 F5 .5 Eb5 1|C5 .5 Eb5 .5 Ab5 1 G5 .5 F5 .5 Eb5 1|D5 .5 Eb5 .5 F5 .5 D5 .5 B4 1 G4 1|F5 .25 Eb5 .25 F5 1 D5 .5 B4 1 - 1
Bb5 1 G5 .5 Ab5 .5 Bb5 1 Eb6 1|D6 .5 C6 .5 Bb5 .5 Ab5 .5 F5 1 Bb5 1|C6 1 Ab5 .5 Bb5 .5 C6 .5 Bb5 .5 Ab5 1|G5 1.5 F5 .5 Eb5 1 - 1
Ab5 .5 G5 .5 F5 .5 Eb5 .5 C5 1 F5 1|Eb5 .5 D5 .5 C5 .5 Eb5 .5 G5 1 C6 1|B5 .5 C6 .5 D6 .5 B5 .5 G5 1 F5 1|Eb5 .5 D5 .5 C5 1 C4 1 - 1"""


def put(buf, x, beat, pan=0.0):
    i = (int(beat * BEAT * SR) + np.arange(len(x))) % N; l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    np.add.at(buf[0], i, x * l); np.add.at(buf[1], i, x * r)


def organ(f, d, v=1.0):  # drawbars, wind noise, a tremulant with a cold
    t = T(d + .15); ph = 2 * np.pi * f * t + .025 * np.sin(2 * np.pi * 6.1 * t)
    x = sum(a * np.sin(ph * k) for k, a in ((.5, .5), (1, 1), (2, .7), (3, .35), (4, .4), (6, .16), (8, .14)) if f * k < 9000)
    return v * x * np.minimum(1, t / .03) * np.where(t > d, np.exp(-(t - d) * 30), 1) / 2.6


def harpsi(f, d=.9, v=1.0):
    x = pluck(f, d) + .5 * np.pad(pluck(f * 2, d * .7), (0, len(T(d)) - len(T(d * .7)))); return v * signal.sosfilt(signal.butter(1, 700, "highpass", fs=SR, output="sos"), x)


A = np.zeros((2, N))
for b, c in enumerate(CH):
    lo, fifth, tri = TRI[c]; o = b * 4
    for q in range(4): put(A, organ(hz(midi(lo if q % 2 == 0 else fifth)), .42 * BEAT * 1.4, .30), o + q, -.1)
    for q in (0, 2.5): put(A, timp(hz(midi(lo)), .22), o + q)
    for q in np.arange(0, 4, .5): put(A, harpsi(hz(midi(tri[int(q * 2) % 3])), .5, .13), o + q + rnd.uniform(0, .01), .4)
    for n in tri: put(A, organ(hz(midi(n)), 3.6 * BEAT, .045), o, .15)
    if b % 4 == 3: put(A, bell(hz(midi(tri[0]) - 12), 4, .09), o + 3, -.4)
beat = 0
for bar in MEL.replace("\n", "|").split("|"):
    k = bar.split(); tot = 0
    for n, d in zip(k[::2], map(float, k[1::2])):
        if n != "-": m = midi(n); put(A, organ(hz(m), d * BEAT * .8, .15), beat, .05); put(A, harpsi(hz(m), .9, .34), beat, -.25)
        beat += d; tot += d
    assert abs(tot - 4) < 1e-9, bar
assert beat == BARS * 4


def room(buf, wet, sec):
    n = int(sec * SR); t = np.arange(n) / SR; out = []
    for ch in buf:
        ir = np.zeros(buf.shape[1]); ir[:n] = signal.lfilter([.35], [1, -.65], rnd.normal(0, 1, n)) * np.exp(-t * 6.9 / sec); ir /= np.sqrt((ir ** 2).sum()); out.append(ch + wet * np.fft.irfft(np.fft.rfft(ch) * np.fft.rfft(ir), buf.shape[1]))
    return np.array(out)


loop("court", room(A, .6, 3.2), .8)

# ---------- ambience: a very large, very high room where paper lives
n = 12 * SR; W = np.zeros((2, n)); f = np.fft.rfftfreq(n, 1 / SR)
def add(x, at, pan=0, v=1.0):
    i = (int(at * SR) + np.arange(len(x))) % n; np.add.at(W[0], i, v * x * np.cos((pan + 1) * np.pi / 4)); np.add.at(W[1], i, v * x * np.sin((pan + 1) * np.pi / 4))
def flutter(d=.8): t = T(d); return bp(nz(d)[:len(t)], 900, 6000) * np.abs(np.sin(2 * np.pi * (9 + 5 * t) * t)) ** 3 * np.sin(np.pi * t / d)
def drawer(): return mix((0, creak(.5, 40, 90) * .5), (.45, sweep(150, 60, .18) * np.exp(-T(.18) * 20)), (.45, bp(nz(.1), 300, 2500) * np.exp(-T(.1) * 40) * .6))
for ch in (0, 1): W[ch] += np.fft.irfft(np.fft.rfft(rnd.normal(0, 1, n)) * np.exp(-(np.log(np.maximum(f, 1) / 210) / .5) ** 2), n) * .5
for i in range(16): add(flutter(rnd.uniform(.5, 1.2)), rnd.uniform(0, 12), rnd.uniform(-1, 1), rnd.uniform(.05, .22))
for i in range(9): add(drawer(), rnd.uniform(0, 12), rnd.uniform(-1, 1), rnd.uniform(.08, .3))
for i in range(3): add(choir(hz(midi(["C3", "G3", "Eb4"][i])), 5), i * 4, rnd.uniform(-.6, .6), .05)
loop("archive", room(W, .7, 3.0), .5)

# ---------- one-shots
shot("gavel", mix((0, sweep(240, 70, .25) * np.exp(-T(.25) * 18) * 1.6), (0, bp(nz(.06), 500, 5000) * np.exp(-T(.06) * 90)), (.19, sweep(230, 75, .2) * np.exp(-T(.2) * 22) * .7), (.19, bp(nz(.05), 500, 5000) * np.exp(-T(.05) * 90) * .5)), .9, .9)
shot("paper", flutter(.75), .5, .3)
shot("unwrap", mix(*[(i * .05 + rnd.uniform(0, .03), bp(nz(.2), 900 + i * 60, 9000) * np.exp(-T(.2) * 14) * rnd.uniform(.4, 1)) for i in range(16)], (.75, sweep(90, 420, .4) * np.hanning(int(.4 * SR)) * .5)), .75, .3)
shot("gasp", sum(choir(hz(midi(m)), .7, .4) for m in ("C4", "Eb4", "F#4", "A4")) + .4 * np.pad(bp(nz(.5), 700, 3500) * np.hanning(int(.5 * SR)), (0, int(1.5 * SR) - int(.5 * SR))), .5, .6)
shot("sting", mix(*[(o, sum(organ(hz(midi(m)), d, .5) for m in ch)) for o, d, ch in ((0, .22, ("C3", "Eb4", "G4")), (.32, .22, ("C3", "Eb4", "G4")), (.64, 1.5, ("Ab2", "D4", "F#4", "C5")))], (.64, timp(52, 1.2))), .8, .8)
shot("drawer", drawer(), .6, .4)
