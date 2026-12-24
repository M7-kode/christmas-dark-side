# /// script
# requires-python = ">=3.10"
# dependencies = ["numpy", "soundfile", "scipy"]
# ///
"""Act V: the waltz of act I comes back in D major. First hesitant (dawn, 76 bpm), then with everybody (glory, 100 bpm)."""
from synth import *

BARS = 24
CH = "D D G A7 D Bm G A7 D A Em A7 G D A7 D G D Em Bm G D A7 D".split()
TRI = {"D": ("D2", ["D4", "F#4", "A4"]), "G": ("G2", ["D4", "G4", "B4"]), "A7": ("A2", ["C#4", "G4", "A4"]), "Bm": ("B2", ["D4", "F#4", "B4"]), "A": ("A2", ["C#4", "E4", "A4"]), "Em": ("E2", ["E4", "G4", "B4"])}
MEL = """A5 1.5 D6 .5 C#6 .5 D6 .5|F#6 2 E6 1|D6 1.5 B5 .5 G5 1|A5 2 - 1|A5 1.5 D6 .5 E6 .5 F#6 .5|D6 2 B5 1|G5 1 B5 1 D6 1|C#6 3|
D6 1.5 A5 .5 F#5 1|C#6 2 A5 1|B5 1.5 G5 .5 E5 1|C#6 1 E6 1 A5 1|D6 1 G6 1 B6 1|A6 1.5 F#6 .5 D6 1|E6 1.5 C#6 .5 A5 1|D6 3|
B5 1 D6 1 G6 1|F#6 2 D6 1|E6 1.5 B5 .5 G5 1|F#6 1.5 D6 .5 B5 1|G6 1 F#6 1 E6 1|F#6 1 A6 1 D6 1|E6 1.5 F#6 .5 E6 1|D6 3"""


class Score:
    def __init__(s, bpm): s.b = 60 / bpm; s.n = int(BARS * 3 * s.b * SR); s.a = np.zeros((2, s.n))
    def put(s, x, beat, pan=0.0):
        i = (int(beat * s.b * SR) + np.arange(len(x))) % s.n; np.add.at(s.a[0], i, x * np.cos((pan + 1) * np.pi / 4)); np.add.at(s.a[1], i, x * np.sin((pan + 1) * np.pi / 4))
    def hall(s, wet, sec):
        n = int(sec * SR); t = np.arange(n) / SR; o = []
        for ch in s.a: ir = np.zeros(s.n); ir[:n] = signal.lfilter([.38], [1, -.62], rnd.normal(0, 1, n)) * np.exp(-t * 6.9 / sec); ir /= np.sqrt((ir ** 2).sum()); o.append(ch + wet * np.fft.irfft(np.fft.rfft(ch) * np.fft.rfft(ir), s.n))
        return np.array(o)


def horn(f, d, v=1.0):
    t = T(d + .25); e = np.minimum(1, t / .07) * np.where(t > d, np.exp(-(t - d) * 14), 1); ph = 2 * np.pi * f * t + .06 * np.sin(2 * np.pi * 5.2 * t) * np.minimum(1, t * 2)
    return v * e * sum(np.sin(ph * k) / k ** (1.7 - .4 * np.minimum(1, t * 4)) for k in range(1, 11) if f * k < 8000) / 2
def crash(v=1.0): t = T(3.2); return v * bp(rnd.normal(0, 1, len(t)), 2600, 13000) * np.exp(-t * 1.7) * np.minimum(1, t / .004)


def melody():
    beat = 0
    for bar in MEL.replace("\n", "").split("|"):
        k = bar.split(); assert abs(sum(map(float, k[1::2])) - 3) < 1e-9, bar
        for n, d in zip(k[::2], map(float, k[1::2])):
            if n != "-": yield beat, midi(n), d
            beat += d


S = Score(76)
for b, c in enumerate(CH):
    lo, tri = TRI[c]; o = b * 3; S.put(pluck(hz(midi(lo)), 1.6, .40), o, -.2)
    for j, n in enumerate(tri): S.put(strings(hz(midi(n)), 3 * S.b, .045, 1.0, 2.6), o, (-.5, .1, .5)[j]); S.put(box(hz(midi(n) + 12), 2.2, .035), o + 1 + j * .5, .4)
    if b >= 8: S.put(choir(hz(midi(tri[b % 3])), 3 * S.b, .05), o, .1)
for beat, m, d in melody(): S.put(box(hz(m), 3, .17), beat + rnd.uniform(-.015, .015), .1); S.put(box(hz(m + 12), 1.4, .025), beat, -.3)
loop("dawn", S.hall(.6, 3), .7)

S = Score(100)
for b, c in enumerate(CH):
    lo, tri = TRI[c]; o = b * 3; f = hz(midi(lo)); part = b // 8
    S.put(timp(f, .50), o); S.put(strings(f, 3 * S.b, .20, .10, 5), o); S.put(strings(f / 2 if f > 80 else f, 3 * S.b, .12, .15, 4), o)
    for j, n in enumerate(tri):
        h = hz(midi(n)); S.put(strings(h, 3 * S.b, .10, .12, 6), o, (-.6, .1, .6)[j]); S.put(choir(h, 3 * S.b, .10 + .03 * part), o, (.5, -.4, 0)[j]); S.put(choir(h * 2, 3 * S.b, .035 * part), o, (-.5, .4, 0)[j]); S.put(horn(h / 2, 2.6 * S.b, .10), o, .3)
        for q in (1, 2): S.put(pluck(h, .6, .16), o + q, (-.3, 0, .3)[j])
    for q in range(6): S.put(jingle((.26, .10)[q % 2]), o + q / 2, .35); S.put(box(hz(midi(tri[q % 3]) + 24), 1.2, .035), o + q / 2, -.45)
    if b % 2 == 0: S.put(bell(hz(midi(tri[0]) + 12), 5, .13), o, -.5)
    if b % 4 == 3: [S.put(timp(f, .20 + .06 * q), o + 1.5 + q / 4) for q in range(6)]
    if b % 8 == 0: S.put(crash(.20), o, .1); S.put(bell(hz(midi("D3")), 6, .25), o)
for beat, m, d in melody():
    f = hz(m); up = beat >= 48; S.put(strings(f, d * S.b, .17, .06, 9), beat, -.25); S.put(strings(f / 2, d * S.b, .15, .06, 8), beat, .25); S.put(horn(f / 2, d * S.b * .95, .26), beat, .1); S.put(bell(f, 2.2, .06), beat, .45)
    if up: S.put(horn(f / 4, d * S.b * .95, .16), beat, -.3); S.put(strings(f * 2 if f < 1500 else f, d * S.b, .05, .06, 6), beat, .5)
loop("glory", S.hall(.55, 3.2), .86)

shot("rumble", (np.sin(2 * np.pi * 34 * T(2.4)) * 1.6 + bp(nz(2.4), 30, 140) * 2 + creak(2.4, 9, 26) * .8) * np.sin(np.pi * T(2.4) / 2.4) ** .7, .85, .3)
shot("ignite", mix((0, sweep(180, 2600, 1.1, 1.8) * .18 * np.linspace(0, 1, int(1.1 * SR)) ** 2), (1.1, bell(hz(74), 5, .9)), (1.1, bell(hz(81), 5, .6)), (1.1, crash(.8)), *[(1.15 + i * .07, box(hz(m), 2, .5)) for i, m in enumerate((74, 78, 81, 86, 90, 93, 98))]), .8, .5)
