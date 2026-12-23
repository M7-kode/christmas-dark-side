# /// script
# requires-python = ">=3.10"
# dependencies = ["numpy", "soundfile", "scipy"]
# ///
"""Act IV: the runway (ticking pizzicati over a heartbeat, D minor, 120 bpm) and the flight (a galop that gets away from everybody, 152 bpm), blizzard, effects."""
from synth import *

TRI = {"Dm": ("D2", ["D4", "F4", "A4"]), "Gm": ("G2", ["D4", "G4", "Bb4"]), "A7": ("A2", ["E4", "G4", "C#5"]), "Bb": ("Bb2", ["D4", "F4", "Bb4"]), "F": ("F2", ["F4", "A4", "C5"]), "C": ("C2", ["E4", "G4", "C5"]), "Eb": ("Eb2", ["Eb4", "G4", "Bb4"]), "D": ("D2", ["D4", "F#4", "A4"])}


class Score:
    def __init__(s, bpm, bars): s.b = 60 / bpm; s.n = int(bars * 4 * s.b * SR); s.a = np.zeros((2, s.n))
    def put(s, x, beat, pan=0.0):
        i = (int(beat * s.b * SR) + np.arange(len(x))) % s.n; np.add.at(s.a[0], i, x * np.cos((pan + 1) * np.pi / 4)); np.add.at(s.a[1], i, x * np.sin((pan + 1) * np.pi / 4))
    def hall(s, wet, sec):
        n = int(sec * SR); t = np.arange(n) / SR; o = []
        for ch in s.a: ir = np.zeros(s.n); ir[:n] = signal.lfilter([.4], [1, -.6], rnd.normal(0, 1, n)) * np.exp(-t * 6.9 / sec); ir /= np.sqrt((ir ** 2).sum()); o.append(ch + wet * np.fft.irfft(np.fft.rfft(ch) * np.fft.rfft(ir), s.n))
        return np.array(o)


def brass(f, d, v=1.0):
    t = T(d + .12); e = np.minimum(1, t / .035) * np.where(t > d, np.exp(-(t - d) * 34), 1); ph = 2 * np.pi * f * t + .05 * np.sin(2 * np.pi * 5.6 * t) * np.minimum(1, t * 3)
    return v * e * sum(np.sin(ph * k) / k ** (1.25 - .35 * np.minimum(1, t * 7)) for k in range(1, 12) if f * k < 9000) / 2.4
def snare(v=1.0): t = T(.16); return v * (bp(rnd.normal(0, 1, len(t)), 1300, 8000) * np.exp(-t * 34) + .5 * np.sin(2 * np.pi * 190 * t) * np.exp(-t * 40))
def tick(f, v=1.0): t = T(.06); return v * np.sin(2 * np.pi * f * t) * np.exp(-t * 90)


# ---------- the runway: nothing moves, except everybody
S = Score(120, 16)
for b, c in enumerate("Dm Dm Gm A7 Dm Bb Gm A7 F C Bb A7 Gm Eb A7 Dm".split()):
    lo, tri = TRI[c]; o = b * 4; f = hz(midi(lo))
    for q in range(4): S.put(tick(2300 if q % 2 else 1700, .20), o + q, .5 if q % 2 else -.5)
    S.put(timp(f, .5), o); S.put(timp(f, .28), o + .5)
    for i, q in enumerate(np.arange(0, 4, .5)):
        if (b * 8 + i) % 7 != 6: S.put(pluck(hz(midi(tri[(i * 2 + b) % 3])), .5, .42), o + q + rnd.uniform(0, .012), (-.4, .1, .5)[i % 3])
    for n in tri: S.put(strings(hz(midi(n)), 3.4 * S.b, .10, .25, 4), o, -.2)
    if b % 4 == 2:
        for k, n in enumerate(("D5", "Eb5", "D5", "C#5")): S.put(brass(hz(midi(n) - 12), .30, .22), o + 2 + k * .5, .3)
    if b % 8 == 7:
        for k in range(6): S.put(pluck(hz(midi(tri[k % 3]) + 12 * (k // 3)), .4, .5), o + 2.5 + k * .25, .2)
loop("runway", S.hall(.35, 1.8), .72)

# ---------- the flight
S = Score(152, 16)
MEL = """D5 .5 A4 .25 A4 .25 D5 .5 F5 .5 A5 1 F5 .5 D5 .5|E5 .5 F5 .5 G5 .5 E5 .5 C#5 1 A4 1|D5 .5 A4 .25 A4 .25 D5 .5 F5 .5 Bb5 1 A5 .5 G5 .5|A5 1.5 G5 .25 F5 .25 E5 1 - 1
F5 .5 C5 .25 C5 .25 F5 .5 A5 .5 C6 1 A5 .5 F5 .5|G5 .5 A5 .5 Bb5 .5 G5 .5 E5 1 C5 1|Bb5 .5 A5 .5 G5 .5 F5 .5 G5 .5 F5 .5 E5 .5 D5 .5|C#5 .5 E5 .5 A5 .5 G5 .5 E5 1 - 1
D6 1 A5 .5 F5 .5 D5 .5 F5 .5 A5 1|Bb5 1 G5 .5 D5 .5 Bb4 .5 D5 .5 G5 1|C6 1 G5 .5 E5 .5 C5 .5 E5 .5 G5 1|A5 .5 Bb5 .5 A5 .5 G5 .5 F5 1 A5 1
Bb5 .5 Bb5 .25 Bb5 .25 D6 1 Bb5 .5 G5 .5 F5 1|Eb5 .5 G5 .5 Bb5 .5 Eb6 .5 D6 1 Bb5 1|A5 .5 A5 .25 A5 .25 C#6 1 E6 .5 C#6 .5 A5 1|D6 1 A5 .5 F5 .5 D5 1 - 1"""
for b, c in enumerate("Dm A7 Gm A7 F C Gm A7 Dm Gm C F Bb Eb A7 Dm".split()):
    lo, tri = TRI[c]; o = b * 4; f = hz(midi(lo))
    for q in range(4):
        S.put(timp(f * (1 if q % 2 == 0 else 1.5), .55), o + q)
        for h, v in ((0, .5), (.5, .28), (.75, .38)): S.put(snare(.20 * v / .5), o + q + h, .15); S.put(jingle(.5 * v), o + q + h, -.4)
        for n in tri: S.put(brass(hz(midi(n) - 12), .10, .085), o + q + .5, .35); S.put(strings(hz(midi(n)), .22, .07, .02, 8), o + q, -.35)
beat = 0
for bar in MEL.replace("\n", "|").split("|"):
    k = bar.split(); tot = 0
    for n, d in zip(k[::2], map(float, k[1::2])):
        if n != "-": f = hz(midi(n)); S.put(strings(f, d * S.b * .8, .42, .03, 9), beat, -.25); S.put(brass(f / 2, d * S.b * .7, .30), beat, .2); S.put(box(f * 2, .7, .10), beat, .5)
        beat += d; tot += d
    assert abs(tot - 4) < 1e-9, bar
assert beat == 64
loop("flight", S.hall(.3, 1.6), .8)

# ---------- blizzard: 12 s, seamless because it is built in the frequency domain
n = 12 * SR; f = np.fft.rfftfreq(n, 1 / SR); W = []
for s in range(2):
    x = np.zeros(n); t = np.arange(n) / SR
    for c, w, g, k in ((210, 120, 1, 1), (520, 160, .7, 2), (1150, 200, .35, 3), (2700, 900, .10, 5)):
        X = np.exp(-((f - c) / w) ** 2) * np.exp(2j * np.pi * rnd.uniform(0, 1, len(f))); y = np.fft.irfft(X, n); y /= y.std(); x += g * y * (.55 + .45 * np.sin(2 * np.pi * k * t / 12 + s * 1.1 + c))
    W.append(x)
loop("blizzard", np.array(W), .5)

# ---------- effects
t = T(.9); g = 95 * (1 + .25 * np.sin(np.pi * t / .9)) * (1 + .03 * np.sin(2 * np.pi * 27 * t)); x = np.sign(np.sin(2 * np.pi * np.cumsum(g) / SR)) * (.6 + .4 * np.sin(2 * np.pi * 27 * t)) + .4 * nz(.9); shot("bray", sum(a * bp(x, c * .85, c * 1.15) for c, a in ((420, 1), (1050, .7), (2300, .3))) * np.sin(np.pi * t / .9) ** .6, .7)
shot("slurp", mix((0, bp(nz(.7), 700, 3200) * np.sin(2 * np.pi * 21 * T(.7)) ** 2 * np.linspace(.3, 1, int(.7 * SR))), (.75, sweep(320, 90, .16) * np.exp(-T(.16) * 14) * 1.4), (1.05, sweep(260, 70, .18) * np.exp(-T(.18) * 14) * 1.2)), .7, .1)
shot("steam", bp(nz(1.6), 2200, 9000) * np.minimum(1, T(1.6) / .04) * np.exp(-T(1.6) * 1.6), .55)
shot("glass", mix(*[(rnd.uniform(0, .5) ** 1.6, sum(np.sin(2 * np.pi * fr * r * T(.6)) for r in (1, 1.51, 2.3)) * np.exp(-T(.6) * rnd.uniform(9, 24)) * rnd.uniform(.2, 1)) for fr in rnd.uniform(1800, 5600, 26)], (0, bp(nz(.35), 1500, 11000) * np.exp(-T(.35) * 13) * 4)), .8)
shot("avalanche", (bp(nz(3.6), 40, 260) * 3 + bp(nz(3.6), 300, 1800)) * np.sin(np.pi * (T(3.6) / 3.6) ** .6) ** 1.5, .9)
shot("takeoff", mix((0, sweep(60, 520, 2.0, 1.6) * .35 * np.linspace(0, 1, 2 * SR)), (0, bp(nz(2.2), 200, 3000) * np.linspace(0, 1, int(2.2 * SR)) ** 2 * 1.6), (2.0, timp(48, 2.4)), *[(.1 + i * .13 * (1 - i * .028), jingle(1.6)) for i in range(16)]), .85)
shot("flap", mix(*[(i * .055, bp(nz(.03), 900, 5200) * np.exp(-T(.03) * 110) * rnd.uniform(.5, 1)) for i in range(17)], (.96, bp(nz(.09), 300, 2000) * np.exp(-T(.09) * 50) * 2)), .6, .1)
shot("ice", mix(*[(rnd.uniform(0, .45), bp(nz(.12), 1200, 7000) * np.exp(-T(.12) * 40) * rnd.uniform(.3, 1)) for _ in range(12)], (0, creak(.7, 60, 220) * 1.2)), .75)
