# /// script
# dependencies = ["soundfile", "numpy", "scipy"]
# ///
"""Voices are recorded at 22 kHz: storing them at 44 kHz / 128 kbps only wasted the visitor's connection.
Safe to run again: files already at 22 kHz are left alone."""
import pathlib, soundfile as sf
from scipy.signal import resample_poly
old = new = 0
for f in sorted((pathlib.Path(__file__).parent.parent / "public/audio/voice").glob("*.mp3")):
    old += f.stat().st_size; x, sr = sf.read(f)
    if sr == 44100:
        x = x.mean(1) if x.ndim > 1 else x
        sf.write(f, resample_poly(x, 1, 2).clip(-1, 1), 22050, format="MP3", bitrate_mode="CONSTANT", compression_level=0.72)
    new += f.stat().st_size
print(f"voices: {old / 1e6:.2f} -> {new / 1e6:.2f} MB")
