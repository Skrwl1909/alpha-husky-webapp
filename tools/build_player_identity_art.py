#!/usr/bin/env python3
"""Reproduce/verify manually reviewed identity crop derivatives, without network access."""
import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath
from urllib.parse import urlsplit

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
MANIFEST = ROOT / "docs/PLAYER_IDENTITY_V1_ASSET_PROVENANCE.json"
RUNTIME = ROOT / "assets/player_identity/v1"
FORMAT = {"avatar": ((128, 128), 84), "portrait": ((256, 320), 83)}


def sha256(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def verify_output(target, meta, shape):
    if target.stat().st_size != meta["outputBytes"] or sha256(target) != meta["sha256"]:
        raise ValueError(f"Output pin mismatch: {target.name}")
    with Image.open(target) as image:
        if (image.format, image.size, image.n_frames) != ("WEBP", shape, 1):
            raise ValueError(f"Invalid output shape or animation: {target.name}")
        if image.convert("RGBA").getchannel("A").getbbox() is None:
            raise ValueError(f"Transparent output: {target.name}")


def source_path(source, masters):
    parsed = urlsplit(source)
    if parsed.scheme == "https" and parsed.hostname == "res.cloudinary.com":
        return masters / PurePosixPath(parsed.path).name
    relative = PurePosixPath(parsed.path.lstrip("/"))
    if parsed.netloc or parsed.scheme or ".." in relative.parts:
        raise ValueError(f"Unsafe source value: {source}")
    return ROOT.joinpath(*relative.parts)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify-only", action="store_true")
    parser.add_argument("--masters", type=Path, help="Directory of pinned CDN masters")
    parser.add_argument("--out", type=Path, help="Separate output directory for reproduction")
    args = parser.parse_args()
    if not args.verify_only and (not args.masters or not args.out or args.out.resolve() == RUNTIME):
        parser.error("Use --verify-only or --masters plus a separate --out")
    records = json.loads(MANIFEST.read_text())["skinAssets"]
    seen = set()
    covered = {key for key, pair in records.items() if "excluded" not in pair}
    for key in covered:
        if "aliasOf" in records[key] and (records[key]["aliasOf"] not in covered or
                                           "aliasOf" in records[records[key]["aliasOf"]]):
            raise ValueError(f"Alias does not target a real visual pair: {key}")
    total = 0
    for key, pair in records.items():
        if "aliasOf" in pair or "excluded" in pair:
            continue
        for variant, (shape, quality) in FORMAT.items():
            meta = pair[variant]
            name = f"{key}-{variant}.webp"
            seen.add(name)
            target = RUNTIME / name
            l, t, r, b = meta["crop"]
            # Preserve source aspect ratio, accounting for portrait height rounded to a whole pixel.
            if r <= l or b <= t or b - t != round((r - l) * shape[1] / shape[0]):
                raise ValueError(f"Source crop would distort the {variant}: {key}")
            verify_output(target, meta, shape)
            total += target.stat().st_size
            if args.verify_only:
                continue
            source = source_path(meta["source"], args.masters)
            if sha256(source) != meta["sourceSha256"]:
                raise ValueError(f"Source pin mismatch: {source.name}")
            args.out.mkdir(parents=True, exist_ok=True)
            with Image.open(source) as image:
                if list(image.size) != meta["sourceDimensions"] or image.n_frames != meta["sourceFrames"]:
                    raise ValueError(f"Source geometry mismatch: {source.name}")
                image.seek(meta["frame"])
                transformed = image.convert("RGBA").crop(tuple(meta["crop"])).resize(shape, Image.Resampling.LANCZOS)
                transformed.save(args.out / name, "WEBP", quality=quality, method=6)
    if {f.name for f in RUNTIME.glob("*.webp")} != seen:
        raise ValueError("Orphan or missing runtime WebP")
    print(f"PASS: {len(seen)} pinned static WebPs, {total:,} total bytes; "
          f"{len(covered)} equipped identity IDs and {len(seen) // 2} distinct visual pairs")


if __name__ == "__main__":
    main()
