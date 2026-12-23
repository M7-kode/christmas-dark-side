"""Instruments and helpers shared by the sound generators: everything is synthesised, nothing is sampled."""
import pathlib, numpy as np, soundfile as sf
from scipy import signal
ROOT = pathlib.Path(__file__).resolve().parent.parent; OUT = ROOT / "public/audio"; OUT.mkdir(parents=True, exist_ok=True)
SR = 44100; rnd = np.random.default_rng(1225)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
NOTE = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
def midi(s):
    n = NOTE[s[0]]; i = 1
    if s[1] in "#b": n += 1 if s[1] == "#" else -1; i = 2
    return n + 12 * (int(s[i:]) + 1)
def T(d): return np.arange(int(d * SR)) / SR

# ---------- instruments
def box(f, d=3.2, v=1.0):       # music box: inharmonic tine partials
    t = T(d); x = sum(a * np.exp(-t * k) * np.sin(2 * np.pi * f * r * t) for r, a, k in ((1, 1, 1.7), (2.0, .28, 3), (3.98, .22, 6), (6.7, .10, 11), (10.9, .05, 20)))
    x[:200] += rnd.normal(0, .12, 200) * np.linspace(1, 0, 200); return v * x
def pluck(f, d=1.1, v=1.0):     # Karplus-Strong pizzicato
    n = int(SR / f); y = np.zeros(int(d * SR)); y[:n] = signal.lfilter([.5, .5], 1, rnd.uniform(-1, 1, n))
    a = np.zeros(n + 2); a[0] = 1; a[n] = -.4955; a[n + 1] = -.4955; return v * signal.lfilter([1], a, y) * np.exp(-T(d) * 3.2)
def strings(f, d, v=1.0, att=.5, bright=6.0):
    t = T(d + .7); x = np.zeros_like(t)
    for det in (-.09, .0, .08):
        ph = 2 * np.pi * np.cumsum(f * 2 ** ((det + .06 * np.sin(2 * np.pi * (5.1 + det) * t + det * 40)) / 12)) / SR + rnd.uniform(0, 6)
        x += sum(np.sin(ph * k) / k * np.exp(-k / bright) for k in range(1, 13) if f * k < 9000)
    env = np.minimum(1, t / att) * np.where(t > d, np.exp(-(t - d) * 6), 1); return v * x * env / 3
def choir(f, d, v=1.0):
    t = T(d + .8); src = np.zeros_like(t)
    for det in (-.12, .02, .13):
        ph = 2 * np.pi * np.cumsum(f * 2 ** ((det + .12 * np.sin(2 * np.pi * 4.6 * t + det * 30)) / 12)) / SR; src += sum(np.sin(ph * k) / k for k in range(1, 16) if f * k < 8000)
    y = sum(g * signal.lfilter(*signal.iirpeak(c, q, fs=SR), src) for c, q, g in ((620, 6, 1), (1050, 8, .55), (2600, 9, .18)))
    return v * y * np.minimum(1, t / .7) * np.where(t > d, np.exp(-(t - d) * 4), 1) / 3
def bell(f, d=4, v=1.0):
    t = T(d); return v * sum(a * np.exp(-t * k) * np.sin(2 * np.pi * f * r * t) for r, a, k in ((.5, .5, .7), (1, 1, 1), (1.19, .5, 1.5), (1.5, .35, 1.8), (2, .5, 2), (2.74, .25, 3), (4.1, .12, 5)))
def jingle(v=1.0):
    t = T(.22); return v * signal.sosfilt(signal.butter(2, 5200, "highpass", fs=SR, output="sos"), rnd.normal(0, 1, len(t))) * np.exp(-t * 26) * .5 + v * .12 * sum(np.sin(2 * np.pi * f * t) for f in (6100, 7340, 8890)) * np.exp(-t * 20)
def timp(f, v=1.0):
    t = T(1.8); return v * np.sin(2 * np.pi * f * (t + .02 * np.exp(-t * 30))) * np.exp(-t * 2.6)

# ---------- one-shots
def shot(name, x, peak=.8, rev=.25):
    x = np.concatenate([x, np.zeros(int(.9 * SR))]); ir = rnd.normal(0, 1, SR) * np.exp(-np.arange(SR) / SR * 7); ir /= np.sqrt((ir ** 2).sum()); x = x + rev * signal.fftconvolve(x, ir)[:len(x)]
    x[-2000:] *= np.linspace(1, 0, 2000); sf.write(OUT / f"{name}.mp3", x * peak / np.abs(x).max(), SR, format="MP3"); print(name, round(len(x) / SR, 1))
nz = lambda d: rnd.normal(0, 1, int(d * SR))
bp = lambda x, a, b: signal.sosfilt(signal.butter(2, [a, b], "bandpass", fs=SR, output="sos"), x)
def mix(*p):
    L = max(int(o * SR) + len(x) for o, x in p); y = np.zeros(L)
    for o, x in p: i = int(o * SR); y[i:i + len(x)] += x
    return y
def sweep(a, b, d, k=1): t = T(d); return np.sin(2 * np.pi * np.cumsum(a * (b / a) ** ((t / d) ** k)) / SR)
def creak(d, f0, f1):  # stick-slip: impulses through wooden resonances
    t = T(d); rate = f0 * (f1 / f0) ** (t / d) * (1 + .15 * np.sin(t * 9)); p = np.cumsum(rate) / SR; x = (np.diff(np.floor(p), prepend=0) > 0) * rnd.uniform(.5, 1, len(t))
    return sum(g * signal.lfilter(*signal.iirpeak(c, 14, fs=SR), x) for c, g in ((410, 1), (930, .8), (1710, .6), (2900, .3))) * np.sin(np.pi * np.minimum(1, t / d)) ** .5
def loop(name, x, peak, pad=.5):  # mp3 adds padding: ship half a second of overlap on each side and loop inside it
    x = x * peak / np.abs(x).max(); p = int(pad * SR); y = np.concatenate([x[:, -p:], x, x[:, :p]], 1); sf.write(OUT / f"{name}.mp3", y.T, SR, format="MP3", bitrate_mode="VARIABLE", compression_level=.55); print(name, y.shape[1] / SR)
