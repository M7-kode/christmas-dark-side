# /// script
# requires-python = ">=3.10"
# dependencies = ["numpy", "soundfile", "scipy"]
# ///
"""Original score + effects, synthesised from scratch (no samples, no licences to clear)."""
from synth import *

# ---------- the waltz: 24 bars, D minor, 88 bpm
BEAT = 60 / 88; BARS = 24; N = int(BARS * 3 * BEAT * SR)
CH = "Dm Dm Gm A7 Dm Bb Gm A7 Dm F Eb A7 Bb Gm A7 Dm Bb F Gm Dm Eb Gm A7 A7".split()
TRI = {"Dm": ("D2", ["D4", "F4", "A4"]), "Gm": ("G2", ["D4", "G4", "Bb4"]), "A7": ("A2", ["C#4", "G4", "A4"]), "Bb": ("Bb2", ["D4", "F4", "Bb4"]), "F": ("F2", ["C4", "F4", "A4"]), "Eb": ("Eb2", ["Eb4", "G4", "Bb4"])}
MEL = """A5 1.5 D6 .5 C#6 .5 D6 .5|F6 2 E6 1|D6 1.5 Bb5 .5 G5 1|A5 2 - 1|A5 1.5 D6 .5 E6 .5 F6 .5|D6 2 Bb5 1|G5 1 Bb5 1 D6 1|C#6 3|
D6 1.5 A5 .5 F5 1|C6 2 A5 1|Bb5 1.5 G5 .5 Eb5 1|C#6 1 E6 1 A5 1|D6 1 F6 1 Bb6 1|A6 1 G6 1 D6 1|E6 1.5 C#6 .5 A5 1|D6 3|
F6 2 D6 1|C6 1.5 A5 .5 F5 1|Bb5 1 D6 1 G6 1|F6 2 D6 1|G6 1.5 Eb6 .5 Bb5 1|D6 1 Bb5 1 G5 1|A5 1 C#6 1 E6 1|G6 1 E6 1 C#6 1"""
def put(buf, x, beat, pan=0.0):  # circular: tails wrap to the start, so the loop is seamless
    i = (int(beat * BEAT * SR) + np.arange(len(x))) % N; l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    np.add.at(buf[0], i, x * l); np.add.at(buf[1], i, x * r)
def hall(buf, wet, sec=2.8):
    n = int(sec * SR); t = np.arange(n) / SR; out = []
    for ch in buf:
        ir = np.zeros(N); ir[:n] = signal.lfilter([.35], [1, -.65], rnd.normal(0, 1, n)) * np.exp(-t * 6.9 / sec); ir /= np.sqrt((ir ** 2).sum()); out.append(ch + wet * np.fft.irfft(np.fft.rfft(ch) * np.fft.rfft(ir), N))
    return np.array(out)
A, B = np.zeros((2, N)), np.zeros((2, N))
for b, c in enumerate(CH):
    root, tri = TRI[c]; o = b * 3
    put(A, pluck(hz(midi(root)), 1.4, .55), o, -.2)
    for k in (1, 2): [put(A, pluck(hz(midi(n)), .7, .13), o + k + rnd.uniform(-.01, .01), .3) for n in tri]
    put(A, strings(hz(midi(root)), 3 * BEAT, .10, 1.0, 2.2), o, 0); put(A, strings(hz(midi(tri[b % 3])), 3 * BEAT, .05, 1.1, 2.0), o, .5)
    for j, n in enumerate(tri): put(B, strings(hz(midi(n)), 3 * BEAT, .085, .35, 5), o, (-.6, .1, .6)[j]); put(B, choir(hz(midi(n)), 3 * BEAT, .055), o, (.5, -.4, .0)[j])
    put(B, strings(hz(midi(root)), 3 * BEAT, .17, .25, 4), o, 0); put(B, strings(hz(midi(root) - 12 if midi(root) > 40 else midi(root)), 3 * BEAT, .10, .3, 3), o, 0)
    put(B, timp(hz(midi(root)), .34), o); b % 4 == 3 and [put(B, timp(hz(midi(root)), .16 + .05 * q), o + 2 + q / 3) for q in range(3)]
    for q in range(6): put(B, jingle(.10 if q % 2 == 0 else .05), o + q / 2, .35)
    if b % 2 == 0: put(B, bell(hz(midi(tri[0]) + 12), 4, .06), o, -.5)
beat = 0
for bar in MEL.replace("\n", "").split("|"):
    k = bar.split(); tot = 0
    for n, d in zip(k[::2], map(float, k[1::2])):
        if n != "-":
            m = midi(n); put(A, box(hz(m), 3, .17), beat + rnd.uniform(-.012, .012), .15); put(A, box(hz(m + 12), 1.5, .03), beat, -.3)
            put(B, strings(hz(m - 12), d * BEAT, .15, .12, 7), beat, -.25); put(B, strings(hz(m), d * BEAT, .08, .12, 7), beat, .2); put(B, bell(hz(m), 2, .035), beat, .4)
        beat += d; tot += d
    assert tot == 3, bar
assert beat == BARS * 3
loop("music_box", hall(A, .55), .8); loop("music_full", hall(B, .5), .85)

# ---------- wind
n = 14 * SR; f = np.fft.rfftfreq(n, 1 / SR)
def wind(c, w): return np.fft.irfft(np.fft.rfft(rnd.normal(0, 1, n)) * np.exp(-(np.log(np.maximum(f, 1) / c) / w) ** 2), n)
sl = lambda k, p: .55 + .45 * np.sin(2 * np.pi * k * np.arange(n) / n + p)
w = np.array([wind(260, .7) / 3 * sl(1, 0) + wind(720, .10) * .10 * sl(3, 1) * sl(2, 0), wind(240, .7) / 3 * sl(1, 1) + wind(790, .10) * .10 * sl(3, 2.5) * sl(1, 3)]); loop("wind", w, .6)

# ---------- one-shots
shot("chime", mix(*[(i * .055, box(hz(m), 2.2, 1 - i * .15)) for i, m in enumerate((86, 90, 93, 98))]), .6, .5)
shot("sparkle", mix(*[(i * .045 + rnd.uniform(0, .02), box(hz(m), 1.6, .5 + .5 * np.sin(i))) for i, m in enumerate((74, 77, 81, 86, 89, 93, 98, 101, 105, 98, 101, 105, 110))]), .6, .6)
shot("whump", bp(nz(.7), 60, 700) * np.exp(-T(.7) * 9) + .8 * sweep(120, 45, .7) * np.exp(-T(.7) * 10) + .3 * bp(nz(.7), 2000, 7000) * np.exp(-T(.7) * 6), .8, .15)
shot("maw", mix((0, creak(2.8, 14, 34)), (.1, sweep(38, 55, 2.9) * np.hanning(int(2.9 * SR)) * .9), (.4, bp(nz(2.4), 90, 380) * np.hanning(int(2.4 * SR)) * .5)), .85, .5)
g = T(3.2); shot("growl", bp(signal.sawtooth(2 * np.pi * np.cumsum(43 + 5 * np.sin(g * 3)) / SR) * (1 + .7 * np.sin(2 * np.pi * 23 * g)), 50, 420) * np.hanning(len(g)) + .12 * bp(nz(3.2), 200, 900) * np.hanning(len(g)), .8, .6)
shot("fuse", mix((0, nz(.05) * np.exp(-T(.05) * 60) * 2), (.02, bp(nz(.5), 1500, 9000) * np.exp(-T(.5) * 9) * (rnd.random(int(.5 * SR)) > .6)), (0, sweep(900, 60, .25) * np.exp(-T(.25) * 9)), (.3, sweep(120, 28, 1.3) * np.exp(-T(1.3) * 2.2) * .8)), .85, .3)
shot("snap", mix((0, box(620, .8) * 1.4), (.0, sweep(700, 220, .6) * np.exp(-T(.6) * 7))), .7, .4)
shot("crash", mix((0, sweep(80, 28, 1.6) * np.exp(-T(1.6) * 3) * 1.5), (0, bp(nz(1.8), 120, 2500) * np.exp(-T(1.8) * 3.5)), *[(.1 + i * .11 + rnd.uniform(0, .08), box(rnd.uniform(900, 3200), .7, .35)) for i in range(9)], (1.5, bell(190, 1.6, .3))), .9, .6)
shot("squeak", mix(*[(i * .34, sweep(880 + i * 40, 1240 + i * 40, .24) * np.hanning(int(.24 * SR)) + .3 * creak(.24, 60, 110)) for i in range(7)]), .35, .3)
shot("whoosh", bp(nz(1.6), 200, 2600) * np.hanning(int(1.6 * SR)) ** 2, .6, .4)
shot("boing", sweep(150, 330, .7) * (1 + .5 * np.sin(2 * np.pi * 19 * T(.7))) * np.exp(-T(.7) * 5), .5, .2)
shot("steps", mix(*[(i * .15, bp(nz(.1), 900, 6000) * np.exp(-T(.1) * 40) * (1 - i * .06)) for i in range(11)]), .5, .1)
shot("jingle", mix(*[(i * .09, jingle(1 - i * .08)) for i in range(9)]), .5, .3)
shot("chomp", mix(*[(i * .30, bp(nz(.09), 300, 3200) * np.exp(-T(.09) * 45) + .8 * sweep(190, 70, .09)) for i in range(3)], (1.0, sweep(70, 130, .4, 2) * np.exp(-T(.4) * 5))), .7, .1)
shot("snore", mix((0, bp(signal.sawtooth(2 * np.pi * 62 * T(1.2)), 120, 700) * np.hanning(int(1.2 * SR)) + .2 * bp(nz(1.2), 300, 1500) * np.hanning(int(1.2 * SR))), (1.5, sweep(1500, 700, .9) * np.hanning(int(.9 * SR)) * .3)), .5, .1)
shot("sneeze", mix((0, bp(nz(.5), 700, 2500) * np.linspace(0, 1, int(.5 * SR)) ** 3 * .5), (.55, bp(nz(.35), 500, 6500) * np.exp(-T(.35) * 11) * 1.6 + .6 * sweep(520, 180, .35) * np.exp(-T(.35) * 9))), .7, .3)
shot("toot", sum(np.sin(2 * np.pi * f * T(.7)) for f in (740, 932, 1109)) * np.hanning(int(.7 * SR)) ** .4 + .1 * bp(nz(.7), 2000, 7000), .35, .4)
shot("sizzle", bp(nz(1.6), 3500, 12000) * np.exp(-T(1.6) * 1.8) * (.6 + .4 * np.sin(T(1.6) * 50)), .3, .1)
