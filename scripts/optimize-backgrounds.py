from __future__ import annotations

from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC_DIR = ROOT / "background"
OUT_DIR = ROOT / "public" / "backgrounds"

MOBILE_MAX_BYTES = 250 * 1024

TARGETS = [
    {
        "src": "fiiiiiidaylight.png",
        "dst": "day-desktop.webp",
        "size": (2048, 1152),
        "quality": 82,
        "is_mobile": False,
    },
    {
        "src": "nightlaptop.png",
        "dst": "night-desktop.webp",
        "size": (2048, 1152),
        "quality": 82,
        "is_mobile": False,
    },
    {
        "src": "daymobile.png",
        "dst": "day-mobile.webp",
        "size": (1080, 1920),
        "quality": 82,
        "is_mobile": True,
    },
    {
        "src": "nightmobile.png",
        "dst": "night-mobile.webp",
        "size": (1080, 1920),
        "quality": 82,
        "is_mobile": True,
    },
]


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    print(f"Optimizing backgrounds into {OUT_DIR}")
    print("-" * 88)
    print(
        f"{'Output':<22} {'Orig':<12} {'New':<12} {'Orig Size':>11} {'New Size':>11} {'Savings':>9}"
    )
    print("-" * 88)

    total_orig = 0
    total_new = 0

    for item in TARGETS:
        src_path = SRC_DIR / item["src"]
        dst_path = OUT_DIR / item["dst"]

        if not src_path.exists():
            raise FileNotFoundError(f"Missing source artwork: {src_path}")

        orig_bytes = src_path.stat().st_size
        total_orig += orig_bytes

        with Image.open(src_path) as im:
            orig_w, orig_h = im.size
            rgb = im.convert("RGB")
            target_w, target_h = item["size"]
            resized = rgb.resize((target_w, target_h), Image.Resampling.LANCZOS)
            resized.save(
                dst_path,
                format="WEBP",
                quality=item["quality"],
                method=6,
            )

        new_bytes = dst_path.stat().st_size
        total_new += new_bytes
        savings = (1 - new_bytes / orig_bytes) * 100

        print(
            f"{item['dst']:<22} "
            f"{orig_w}x{orig_h:<7} "
            f"{target_w}x{target_h:<7} "
            f"{orig_bytes / 1024:>8.1f} KB "
            f"{new_bytes / 1024:>8.1f} KB "
            f"{savings:>8.1f}%"
        )

        if item["is_mobile"] and new_bytes >= MOBILE_MAX_BYTES:
            raise AssertionError(
                f"{item['dst']} is {new_bytes / 1024:.1f} KB, exceeding 250 KB mobile target."
            )

    total_savings = (1 - total_new / total_orig) * 100
    print("-" * 88)
    print(
        f"{'TOTAL':<22} {'':<12} {'':<12} "
        f"{total_orig / 1024:>8.1f} KB "
        f"{total_new / 1024:>8.1f} KB "
        f"{total_savings:>8.1f}%"
    )


if __name__ == "__main__":
    main()
