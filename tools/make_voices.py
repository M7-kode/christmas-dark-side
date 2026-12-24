# /// script
# requires-python = ">=3.10,<3.14"
# dependencies = ["piper-tts", "numpy", "soundfile", "scipy"]
# ///
"""Renders every line of src/story/dialogues.json to public/audio/voice/*.mp3 and writes
src/story/voices.gen.json (duration + mouth envelope, so lips and subtitles stay in sync even muted).

Local by default (Piper). To upgrade to ElevenLabs, run with ELEVENLABS_API_KEY set and voice ids in
ELEVEN_SANTA / ELEVEN_PIGNON / ELEVEN_VINAIGRETTE: the key is only used here, never shipped."""
import json, os, pathlib, sys, urllib.request
import numpy as np, soundfile as sf
from scipy import signal
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "public/audio/voice"; OUT.mkdir(parents=True, exist_ok=True)
D = json.loads((ROOT / "src/story/dialogues.json").read_text())
SR, FPS = 44100, 30
# model, speaker, slowness, pitch ratio (applied by resampling), low shelf gain
# Models under CC-BY only (siwis: CC-BY 4.0, upmc: CC-BY-SA 4.0). See CREDITS.md
CAST = {"santa": ("upmc", 1, 1.0, 0.80, 2.0), "pignon": ("siwis", None, 1.12, 1.34, 0.5), "vinaigrette": ("upmc", 0, 1.08, 1.06, 0.8),
        "preavis": ("upmc", 1, 1.28, 1.04, 0.9), "ressort": ("siwis", None, 0.92, 1.58, 0.4), "etiquette": ("upmc", 0, 0.98, 1.26, 0.5), "edredon": ("siwis", None, 1.45, 1.02, 1.0), "ours": ("upmc", 1, 1.12, 0.62, 2.4),
        "burnout": ("siwis", None, 1.3, 0.74, 1.8), "syndic": ("upmc", 1, 1.05, 0.92, 1.3), "vertigo": ("siwis", None, 1.0, 1.2, 0.6),
        "sapin": ("upmc", 1, 1.5, 0.5, 3.2)}
KEY = os.environ.get("ELEVENLABS_API_KEY")
models = {}

def piper(who, text):
    from piper import PiperVoice, SynthesisConfig
    m, spk, slow, *_ = CAST[who]
    if m not in models: models[m] = PiperVoice.load(str(ROOT / f".voices/fr_FR-{m}-medium.onnx"))
    v = models[m]; cfg = SynthesisConfig(speaker_id=spk, length_scale=slow, noise_scale=0.75, noise_w_scale=0.95)
    parts = []
    for c in v.synthesize(text, syn_config=cfg):
        parts += [c.audio_float_array, np.zeros(int(c.sample_rate * (0.30 if who == "santa" else 0.10)), np.float32)]
    return np.concatenate(parts), c.sample_rate

def eleven(who, text):
    body = json.dumps({"text": text, "model_id": "eleven_multilingual_v2"}).encode()
    r = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{os.environ['ELEVEN_' + who.upper()]}?output_format=pcm_24000", body, {"xi-api-key": KEY, "Content-Type": "application/json"})
    return np.frombuffer(urllib.request.urlopen(r, timeout=60).read(), "<i2").astype(np.float32) / 32768, 24000

def treat(x, sr, who):
    _, _, _, pitch, low = CAST[who]
    x = signal.resample(x, int(len(x) * SR / sr / (1 if KEY else pitch)))
    b, a = signal.butter(2, 260, fs=SR); lo = signal.lfilter(b, a, x); x = x + (low - 1) * lo
    x = signal.sosfilt(signal.butter(2, 70, "highpass", fs=SR, output="sos"), x)
    x = np.tanh(x / (np.abs(x).max() + 1e-6) * (1.9 if who == "santa" else 1.5)); x *= 0.9 / np.abs(x).max()
    n = np.flatnonzero(np.abs(x) > 0.02); return x[max(0, n[0] - 900): n[-1] + 5000]

# Only missing or edited lines are rendered; pass --all to redo everything.
GEN = ROOT / "src/story/voices.gen.json"; out = json.loads(GEN.read_text()) if GEN.exists() and "--all" not in sys.argv else {}
out = {k: v for k, v in out.items() if k in D["lines"]}
for k, l in D["lines"].items():
    if k in out and out[k].get("t", l["text"]) == l["text"] and (OUT / f"{k}.mp3").exists(): out[k]["t"] = l["text"]; continue
    x, sr = (eleven if KEY else piper)(l["who"], l.get("say", l["text"])); x = treat(x, sr, l["who"])
    sf.write(OUT / f"{k}.mp3", x, SR, format="MP3")
    h = SR // FPS; e = np.sqrt(np.array([np.mean(x[i:i + h] ** 2) for i in range(0, len(x), h)])); e = np.clip((e / np.percentile(e, 95) - 0.08) / 0.92, 0, 1)
    out[k] = {"d": round(len(x) / SR, 2), "e": "".join("0123456789"[min(9, int(v * 9.99))] for v in e), "t": l["text"]}
    print(k, out[k]["d"], flush=True)
GEN.write_text(json.dumps(out, indent=0, ensure_ascii=False))
