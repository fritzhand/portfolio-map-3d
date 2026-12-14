#!/usr/bin/env python3
"""Render one narration line to a 24 kHz mono WAV file using Kokoro-82M (Apache-2.0).

Usage:
    python3 scripts/tour-speak.py --text "Welcome to the map." --out line.wav [--voice af_heart] [--speed 1.0] [--lang a]

Requires Python packages: kokoro, soundfile, numpy (and espeak-ng on the system).
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path


def main() -> int:
    ap = argparse.ArgumentParser(description="Synthesize a narration line with Kokoro-82M.")
    ap.add_argument("--text", required=True, help="Spoken line to synthesize")
    ap.add_argument("--out", required=True, help="Output WAV file path")
    ap.add_argument("--voice", default="af_heart", help="Kokoro voice ID (default: af_heart)")
    ap.add_argument("--speed", type=float, default=1.0, help="Speech speed multiplier (default: 1.0)")
    ap.add_argument("--lang", default="a", help="Kokoro lang_code (default: a = American English)")
    args = ap.parse_args()

    try:
        import numpy as np
        import soundfile as sf
        from kokoro import KPipeline
    except ImportError as exc:
        print(
            f"Missing dependency ({exc}). Install with: pip install kokoro soundfile numpy",
            file=sys.stderr,
        )
        return 1

    out_path = Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)

    pipeline = KPipeline(lang_code=args.lang)
    chunks = []
    for _, _, audio in pipeline(args.text, voice=args.voice, speed=args.speed):
        if audio is not None and len(audio) > 0:
            chunks.append(np.asarray(audio, dtype=np.float32))

    if not chunks:
        print("Kokoro returned no audio frames.", file=sys.stderr)
        return 1

    wav = np.concatenate(chunks)
    sf.write(str(out_path), wav, 24000, subtype="PCM_16")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
