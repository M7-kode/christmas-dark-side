# /// script
# requires-python = ">=3.10"
# dependencies = ["numpy", "soundfile", "scipy"]
# ///
"""Act II: the workshop. A limping mechanical polka (D minor, 112 bpm, 16 bars of 4), machine ambience, effects."""
from synth import *

BEAT = 60 / 112; BARS = 16; N = int(BARS * 4 * BEAT * SR)
CH = "Dm Dm A7 Dm Gm Dm A7 A7 Dm Bb Gm A7 Bb Gm A7 Dm".split()
TRI = {"Dm": ("D2", "A2", ["F4", "A4", "D5"]), "Gm": ("G2", "D2", ["G4", "Bb4", "D5"]), "A7": ("A2", "E2", ["G4", "A4", "C#5"]), "Bb": ("Bb2", "F2", ["F4", "Bb4", "D5"])}
MEL = """D5 .5 E5 .5 F5 .5 A5 .5 D6 1 A5 1|G5 .5 F5 .5 E5 .5 F5 .5 D5 1 - 1|C#5 .5 E5 .5 G5 .5 Bb5 .5 A5 1 G5 1|F5 .5 E5 .5 D5 1 - 2
Bb5 1 A5 .5 G5 .5 F#5 .5 G5 .5 D5 1|A5 1 G5 .5 F5 .5 E5 .5 F5 .5 D5 1|E5 .5 F5 .5 G5 .5 A5 .5 Bb5 .5 A5 .5 G5 .5 E5 .5|C#6 1 A5 1 - 2
D5 .5 E5 .5 F5 .5 A5 .5 D6 1 F6 1|E6 .5 D6 .5 Bb5 1 F5 2|D6 .5 C6 .5 Bb5 .5 A5 .5 G5 1 Bb5 1|A5 .5 G5 .5 E5 .5 C#5 .5 A4 2
F5 1 Bb5 1 D6 1 Bb5 1|G5 1 Bb5 1 D6 .5 C6 .5 Bb5 1|A5 .5 G#5 .5 A5 .5 C#6 .5 E6 1 G6 1|F6 .5 E6 .5 D6 1 D5 1 - 1"""


def put(buf, x, beat, pan=0.0):
    i = (int(beat * BEAT * SR) + np.arange(len(x))) % N; l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    np.add.at(buf[0], i, x * l); np.add.at(buf[1], i, x * r)


def reed(f, d, v=1.0):  # nasal, bassoon-ish: odd harmonics through a fixed formant, a slight chiff
    t = T(d + .12); ph = 2 * np.pi * f * t + .04 * np.sin(2 * np.pi * 5.5 * t); x = sum(np.sin(ph * k) / k ** .8 for k in range(1, 14) if f * k < 8000)
    x = x * .4 + signal.lfilter(*signal.iirpeak(480, 3, fs=SR), x) + .4 * signal.lfilter(*signal.iirpeak(1150, 5, fs=SR), x)
    return v * x * np.minimum(1, t / .025) * np.where(t > d, np.exp(-(t - d) * 40), 1) * (.75 + .25 * np.exp(-t * 6)) / 3


def anvil(f, v=1.0): t = T(.6); return v * sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * k) for r, a, k in ((1, 1, 9), (2.76, .6, 12), (5.4, .35, 20), (8.9, .2, 30)))
def tick(v=1.0): t = T(.05); return v * bp(rnd.normal(0, 1, len(t)), 2500, 8000) * np.exp(-t * 130)


A = np.zeros((2, N))
for b, c in enumerate(CH):
    lo, fifth, tri = TRI[c]; o = b * 4
    for q in range(4):
        if q % 2 == 0: put(A, reed(hz(midi(lo if q == 0 else fifth)), .30, .34), o + q, -.15); put(A, timp(hz(midi(lo)), .16), o + q)
        else: [put(A, pluck(hz(midi(n)), .5, .20), o + q + rnd.uniform(0, .012), .35) for n in tri]
        put(A, tick(.05), o + q, -.5); put(A, tick(.032), o + q + .5, .5)
    put(A, anvil(1180, .10), o + 1, .55); put(A, anvil(1180, .06), o + 3, .55); put(A, anvil(890, .05), o + 3.5, .55)
    if b % 4 == 3: put(A, bell(hz(midi(tri[0])), 3, .06), o + 2, -.4)
    put(A, choir(hz(midi(tri[b % 3]) - 12), 4 * BEAT, .05), o)
beat = 0
for bar in MEL.replace("\n", "|").split("|"):
    k = bar.split(); tot = 0
    for n, d in zip(k[::2], map(float, k[1::2])):
        if n != "-": m = midi(n); put(A, pluck(hz(m), .7, .42), beat, -.1); put(A, box(hz(m + 12), 1.0, .05), beat, .3); put(A, reed(hz(m - 12), d * BEAT * .7, .10), beat, -.35)
        beat += d; tot += d
    assert tot == 4, bar
assert beat == BARS * 4


def room(buf, wet, sec):
    n = int(sec * SR); t = np.arange(n) / SR; out = []
    for ch in buf:
        ir = np.zeros(buf.shape[1]); ir[:n] = signal.lfilter([.35], [1, -.65], rnd.normal(0, 1, n)) * np.exp(-t * 6.9 / sec); ir /= np.sqrt((ir ** 2).sum()); out.append(ch + wet * np.fft.irfft(np.fft.rfft(ch) * np.fft.rfft(ir), buf.shape[1]))
    return np.array(out)


loop("workshop", room(A, .35, 1.6), .8)

# ---------- ambience: 12 s of rollers, hiss, distant hammers, and a very large heart
n = 12 * SR; W = np.zeros((2, n)); f = np.fft.rfftfreq(n, 1 / SR)
def add(x, at, pan=0, v=1.0):
    i = (int(at * SR) + np.arange(len(x))) % n; np.add.at(W[0], i, v * x * np.cos((pan + 1) * np.pi / 4)); np.add.at(W[1], i, v * x * np.sin((pan + 1) * np.pi / 4))
for ch in (0, 1): W[ch] += np.fft.irfft(np.fft.rfft(rnd.normal(0, 1, n)) * np.exp(-(np.log(np.maximum(f, 1) / 150) / .6) ** 2), n) * .8
for i in range(48): add(creak(.12, 50, 40), i * .25, .3, .05)
for i in range(9): add(sweep(62, 40, .3) * np.exp(-T(.3) * 9), i * 12 / 9, 0, 1.4); add(sweep(56, 36, .3) * np.exp(-T(.3) * 10), i * 12 / 9 + .28, 0, 1.0)
for i in range(14): add(anvil(rnd.uniform(700, 1500)), rnd.uniform(0, 12), rnd.uniform(-1, 1), rnd.uniform(.02, .06))
for i in range(5): add(bp(nz(.9), 2500, 9000) * np.hanning(int(.9 * SR)), rnd.uniform(0, 12), rnd.uniform(-1, 1), .10)
loop("works", room(W, .3, 1.2), .6)

# ---------- one-shots
shot("stamp", mix((0, sweep(170, 60, .3) * np.exp(-T(.3) * 16) * 1.5), (0, bp(nz(.12), 300, 3500) * np.exp(-T(.12) * 50)), (.16, creak(.25, 60, 110) * .3)), .85, .2)
shot("pop", mix((0, sweep(500, 90, .12) * np.exp(-T(.12) * 25) * 1.5), *[(.01 + i * .035 + rnd.uniform(0, .02), bp(nz(.09), 1500, 9000) * np.exp(-T(.09) * 45) * rnd.uniform(.3, .8)) for i in range(12)], (.1, box(1174, 1.2, .25)), (.18, box(1480, 1.2, .2))), .7, .25)
shot("valve", mix((0, creak(1.1, 24, 60) * .9), (.05, anvil(420) * .4), (.6, bp(nz(.8), 2000, 9000) * np.hanning(int(.8 * SR)) * .5)), .7, .3)
t = T(2.4); vib = 58 + 16 * np.sin(2 * np.pi * 1.1 * t) + 9 * np.cumsum(rnd.normal(0, 1, len(t))) / np.sqrt(np.arange(1, len(t) + 1)) / 9
shot("burp", bp(signal.sawtooth(2 * np.pi * np.cumsum(vib) / SR) * (1 + .8 * np.sign(np.sin(2 * np.pi * 27 * t))) * np.minimum(1, t / .1) * np.exp(-t * 1.0), 60, 900), .85, .7)
shot("gulp", mix((0, sweep(260, 90, .18) * np.hanning(int(.18 * SR))), (.16, sweep(110, 320, .16) * np.hanning(int(.16 * SR)) * .8)), .5, .4)
shot("lever", mix((0, creak(.7, 30, 90) * .7), (.62, anvil(260) * 1.1), (.62, sweep(120, 40, .5) * np.exp(-T(.5) * 8))), .85, .4)
shot("powerdown", mix((0, signal.sawtooth(2 * np.pi * np.cumsum(220 * np.exp(-T(3) * 1.5)) / SR) * np.linspace(1, 0, 3 * SR) * .4), (0, sweep(300, 24, 3) * np.linspace(1, 0, 3 * SR)), (2.6, anvil(200) * .5)), .7, .5)
shot("hiccup", mix((0, sweep(170, 760, .13) * np.hanning(int(.13 * SR))), (.12, sweep(90, 45, .7) * np.exp(-T(.7) * 5) * 1.2), (.12, bp(nz(.4), 100, 700) * np.exp(-T(.4) * 9))), .85, .7)
shot("wrap", mix(*[(i * .07 + rnd.uniform(0, .05), bp(nz(.16), 1200, 9000) * np.exp(-T(.16) * 18) * rnd.uniform(.4, 1)) for i in range(18)], (.5, creak(.4, 90, 200) * .3), (1.35, sweep(200, 70, .2) * np.exp(-T(.2) * 14))), .7, .15)
shot("honk", signal.sawtooth(2 * np.pi * np.cumsum(330 + 60 * np.sin(np.minimum(T(.35) * 9, 3))) / SR) * np.hanning(int(.35 * SR)) ** .3, .35, .2)
shot("bearsqueak", mix((0, sweep(620, 1500, .16) * np.hanning(int(.16 * SR))), (.2, sweep(1300, 520, .22) * np.hanning(int(.22 * SR)))), .4, .2)
