#!/usr/bin/env bash
# Piper French voices (local neural TTS, no API key).
cd "$(dirname "$0")/.." && mkdir -p .voices && cd .voices
B=https://huggingface.co/rhasspy/piper-voices/resolve/main/fr/fr_FR
for v in siwis upmc; do for e in onnx onnx.json; do
  f=fr_FR-$v-medium.$e; [ -s "$f" ] || { curl -fsSL -C - -o "$f.part" "$B/$v/medium/$f" && mv "$f.part" "$f"; }
done; curl -fsSL -o $v.MODEL_CARD "$B/$v/medium/MODEL_CARD"; done
