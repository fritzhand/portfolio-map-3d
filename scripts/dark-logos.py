#!/usr/bin/env python3
"""
Generate dark-theme logo cuts in site/logos-dark/ from site/logos/.

For transparent SVGs, dark fills and strokes are lifted so they keep >= 3:1 contrast on
the dark logo plate (#1b222b) while preserving brand hues. For raster logos (PNG/WebP/JPG),
light opaque backgrounds are stripped when detected and dark lettering is lifted cleanly.

Usage:
    python3 scripts/dark-logos.py [--src site/logos] [--dst site/logos-dark]
"""
from __future__ import annotations

import argparse
import colorsys
import re
from pathlib import Path

HEX_RE = re.compile(r"#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})\b")
MIN_LUM = 0.32


def srgb_to_linear(c: float) -> float:
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def rel_luminance(r: float, g: float, b: float) -> float:
    return 0.2126 * srgb_to_linear(r) + 0.7152 * srgb_to_linear(g) + 0.0722 * srgb_to_linear(b)


def lift_hex(match: re.Match[str]) -> str:
    h = match.group(1)
    if len(h) == 3:
        h = "".join(ch * 2 for ch in h)
    r, g, b = (int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4))
    if rel_luminance(r, g, b) >= MIN_LUM:
        return f"#{h}"
    hue, light, sat = colorsys.rgb_to_hls(r, g, b)
    if sat < 0.14:
        return "#eef2f5"
    lo, hi = light, 0.92
    for _ in range(16):
        mid = (lo + hi) / 2
        nr, ng, nb = colorsys.hls_to_rgb(hue, mid, min(1.0, sat * 1.05))
        if rel_luminance(nr, ng, nb) >= MIN_LUM:
            hi = mid
        else:
            lo = mid
    nr, ng, nb = colorsys.hls_to_rgb(hue, hi, min(1.0, sat * 1.05))
    return "#{:02x}{:02x}{:02x}".format(round(nr * 255), round(ng * 255), round(nb * 255))


def convert_svg(src: Path, dst: Path) -> None:
    text = src.read_text(encoding="utf-8")
    out = HEX_RE.sub(lift_hex, text)
    dst.write_text(out, encoding="utf-8")


def convert_raster(src: Path, dst: Path) -> None:
    try:
        import numpy as np
        from PIL import Image
    except ImportError:
        return
    im = Image.open(src).convert("RGBA")
    arr = np.asarray(im, dtype=np.float32) / 255.0
    rgb = arr[..., :3]
    alpha = arr[..., 3]
    corners = np.array([arr[0, 0], arr[0, -1], arr[-1, 0], arr[-1, -1]])
    if np.all(corners[:, 3] > 0.95):
        c_lum = 0.2126 * corners[:, 0] + 0.7152 * corners[:, 1] + 0.0722 * corners[:, 2]
        if np.all(c_lum > 0.85):
            bg = corners[:, :3].mean(axis=0)
            dist = np.abs(rgb - bg).sum(axis=-1)
            alpha = np.where(dist < 0.14, 0.0, alpha)
    lin = np.where(rgb <= 0.04045, rgb / 12.92, ((rgb + 0.055) / 1.055) ** 2.4)
    lum = 0.2126 * lin[..., 0] + 0.7152 * lin[..., 1] + 0.0722 * lin[..., 2]
    max_c = rgb.max(axis=-1)
    min_c = rgb.min(axis=-1)
    sat = np.where(max_c > 1e-5, (max_c - min_c) / np.maximum(max_c, 1e-5), 0.0)
    dark_mask = (alpha > 0.1) & (lum < MIN_LUM)
    neutral = dark_mask & (sat < 0.18)
    colored = dark_mask & (~neutral)
    out_rgb = rgb.copy()
    out_rgb[neutral] = np.array([0.933, 0.949, 0.961], dtype=np.float32)
    if np.any(colored):
        scale = np.clip((MIN_LUM / np.maximum(lum, 0.02)) ** 0.45, 1.0, 2.8)
        out_rgb[colored] = np.clip(rgb[colored] * scale[colored, None] + 0.12, 0.0, 1.0)
    out = np.dstack([out_rgb, alpha])
    Image.fromarray(np.clip(out * 255.0, 0, 255).astype(np.uint8), "RGBA").save(dst.with_suffix(".png"))


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate dark-theme logo cuts in site/logos-dark/.")
    parser.add_argument("--src", default="site/logos")
    parser.add_argument("--dst", default="site/logos-dark")
    args = parser.parse_args()
    src_dir = Path(args.src)
    dst_dir = Path(args.dst)
    dst_dir.mkdir(parents=True, exist_ok=True)
    count = 0
    for path in sorted(src_dir.iterdir()):
        if path.suffix.lower() == ".svg":
            convert_svg(path, dst_dir / path.name)
            count += 1
        elif path.suffix.lower() in {".png", ".webp", ".jpg", ".jpeg"}:
            convert_raster(path, dst_dir / path.name)
            count += 1
    print(f"dark-logos: wrote {count} dark logo cut(s) into {dst_dir}")


if __name__ == "__main__":
    main()
