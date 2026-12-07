#!/usr/bin/env python3
"""Generate pre-sized responsive AVIF and WebP image variants.

Usage:
  # Regenerate bundled default-avatar responsive variants (320w, 512w)
  python3 scripts/optimize-images.py --default-avatar

  # Batch-generate pre-sized R2 upload variants for a folder of photos
  python3 scripts/optimize-images.py --input-dir ./raw-gallery --output-dir ./r2-ready/gallery --slot gallery
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from PIL import Image, ImageOps

SLOT_WIDTHS: dict[str, tuple[int, ...]] = {
    "avatar": (320, 640),
    "default-avatar": (320, 512),
    "gallery": (480, 960),
    "works": (640, 1280),
}

RASTER_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp", ".avif", ".bmp", ".tif", ".tiff"}


def has_transparency(img: Image.Image) -> bool:
    if img.mode in ("RGBA", "LA"):
        alpha = img.getchannel("A")
        lo, _ = alpha.getextrema()
        return lo < 255
    if img.mode == "P" and "transparency" in img.info:
        return True
    return False


def prepare_image(path: Path) -> Image.Image:
    with Image.open(path) as opened:
        img = ImageOps.exif_transpose(opened)
        target_mode = "RGBA" if has_transparency(img) else "RGB"
        return img.convert(target_mode)


def resize_to_width(img: Image.Image, target_width: int) -> Image.Image:
    w, h = img.size
    if w <= target_width:
        return img.copy()
    target_height = max(1, round(h * (target_width / w)))
    return img.resize((target_width, target_height), Image.Resampling.LANCZOS)


def encode_variants(
    src_path: Path,
    out_dir: Path,
    widths: tuple[int, ...],
    *,
    stem: str | None = None,
    webp_quality: int = 82,
    avif_quality: int = 62,
) -> list[dict[str, object]]:
    out_dir.mkdir(parents=True, exist_ok=True)
    base = prepare_image(src_path)
    out_stem = stem or src_path.stem
    generated: list[dict[str, object]] = []

    seen_widths: set[int] = set()
    for requested_w in widths:
        resized = resize_to_width(base, requested_w)
        actual_w, actual_h = resized.size
        if actual_w in seen_widths:
            continue
        seen_widths.add(actual_w)

        webp_path = out_dir / f"{out_stem}-{actual_w}w.webp"
        resized.save(webp_path, format="WEBP", quality=webp_quality, method=6)

        avif_path = out_dir / f"{out_stem}-{actual_w}w.avif"
        resized.save(avif_path, format="AVIF", quality=avif_quality, speed=4)

        generated.append(
            {
                "width": actual_w,
                "height": actual_h,
                "webp": webp_path.name,
                "webp_bytes": webp_path.stat().st_size,
                "avif": avif_path.name,
                "avif_bytes": avif_path.stat().st_size,
            }
        )

    return generated


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate pre-sized WebP/AVIF variants.")
    parser.add_argument("--default-avatar", action="store_true", help="Generate src/assets/default-avatar-{320,512}w.{avif,webp}")
    parser.add_argument("--input-dir", type=Path, help="Directory of source raster images")
    parser.add_argument("--output-dir", type=Path, help="Output directory for pre-sized WebP/AVIF files")
    parser.add_argument("--slot", choices=sorted(SLOT_WIDTHS.keys()), default="gallery", help="Responsive width preset")
    parser.add_argument("--manifest", type=Path, help="Optional path to write generated variant manifest JSON")
    args = parser.parse_args()

    repo_root = Path(__file__).resolve().parent.parent

    if args.default_avatar:
        src = repo_root / "src" / "assets" / "default-avatar.png"
        results = encode_variants(src, src.parent, SLOT_WIDTHS["default-avatar"], stem="default-avatar")
        print(f"Source: {src.name} ({src.stat().st_size:,} bytes)")
        for item in results:
            print(
                f"  {item['width']}x{item['height']}: "
                f"{item['avif']} ({item['avif_bytes']:,} B), "
                f"{item['webp']} ({item['webp_bytes']:,} B)"
            )
        return

    if not args.input_dir or not args.output_dir:
        parser.error("Provide either --default-avatar or both --input-dir and --output-dir")

    manifest: dict[str, list[dict[str, object]]] = {}
    for src in sorted(args.input_dir.iterdir()):
        if not src.is_file() or src.suffix.lower() not in RASTER_EXTENSIONS:
            continue
        results = encode_variants(src, args.output_dir, SLOT_WIDTHS[args.slot])
        manifest[src.name] = results
        print(f"{src.name} -> {len(results)} widths")

    if args.manifest:
        args.manifest.parent.mkdir(parents=True, exist_ok=True)
        args.manifest.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
