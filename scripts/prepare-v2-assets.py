"""
Prepare 100% pure-V2 celestial-free landscape plates and authentic transparent
painterly sun/moon sprites from untouched ChatGPT V2 paintings in background/.

Uses frequency-separated harmonic (Laplace) sky reconstruction + high-frequency
painterly brushwork detail transfer from the adjacent pure sky region of the
SAME V2 image — zero V1 pixels are mixed in.

All original PNGs in background/ (both V1 backups and V2 updated1..4.png with
embedded C2PA caBX provenance) are preserved strictly read-only.
Lossless backups are saved to background/plates-v2/.
Optimized native-resolution WebP derivatives are written to public/backgrounds/.
Visual QA sheets are written to the conversation scratch directory.
"""

from __future__ import annotations

from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC_DIR = ROOT / "background"
PLATES_V2_DIR = ROOT / "background" / "plates-v2"
OUT_DIR = ROOT / "public" / "backgrounds"
QA_DIR = ROOT / "background" / "qa"

MOBILE_MAX_BYTES = 250 * 1024

# Verified V2 source mapping (1672x941 desktop, 941x1672 mobile)
# Tight hole radii preserve real surrounding painted clouds & brushwork crisp.
V2_SOURCES = {
    "day-desktop": {
        "file": SRC_DIR / "updated1.png",
        "cx": 1141,
        "cy": 176,
        "r_hole": 62,
        "donor_dx": -235,
        "donor_dy": -40,
        "is_day": True,
        "hf_weight": 0.90,
    },
    "night-desktop": {
        "file": SRC_DIR / "updated3.png",
        "cx": 1143,
        "cy": 178,
        "r_hole": 72,
        "donor_dx": -240,
        "donor_dy": -20,
        "is_day": False,
        "hf_weight": 0.72,
    },
    "day-mobile": {
        "file": SRC_DIR / "updated2.png",
        "cx": 662,
        "cy": 369,
        "r_hole": 66,
        "donor_dx": -210,
        "donor_dy": -35,
        "is_day": True,
        "hf_weight": 0.90,
    },
    "night-mobile": {
        "file": SRC_DIR / "updated4.png",
        "cx": 673,
        "cy": 375,
        "r_hole": 74,
        "donor_dx": -210,
        "donor_dy": -30,
        "is_day": False,
        "hf_weight": 0.72,
    },
}


def cosine_radial_mask(
    h: int, w: int, cx: float, cy: float, r_in: float, r_out: float
) -> np.ndarray:
    yy, xx = np.ogrid[:h, :w]
    d = np.hypot(xx - cx, yy - cy)
    t = np.clip((d - r_in) / max(r_out - r_in, 1e-6), 0.0, 1.0)
    return 0.5 * (1.0 + np.cos(np.pi * t))


def solve_laplace_red_black_sor(
    roi: np.ndarray,
    hole_mask: np.ndarray,
    omega: float = 1.92,
    iters: int = 500,
) -> np.ndarray:
    """
    Solve the 2D Laplace equation per RGB channel inside hole_mask using
    vectorized red-black Successive Over-Relaxation (SOR).
    Boundary pixels outside hole_mask stay strictly fixed to untouched V2 pixels.
    """
    h, w, _ = roi.shape
    out = roi.astype(np.float32).copy()

    # Exclude 1px outer frame so stencil neighbors are always in bounds
    interior_mask = np.zeros((h, w), dtype=bool)
    interior_mask[1:-1, 1:-1] = hole_mask[1:-1, 1:-1]

    yy, xx = np.indices((h, w))
    red = interior_mask & (((yy + xx) & 1) == 0)
    black = interior_mask & (((yy + xx) & 1) == 1)

    for c in range(3):
        u = out[:, :, c]
        # Initialize interior smoothly to boundary ring mean for rapid convergence
        ring = (~hole_mask) & (
            np.roll(hole_mask, 1, axis=0)
            | np.roll(hole_mask, -1, axis=0)
            | np.roll(hole_mask, 1, axis=1)
            | np.roll(hole_mask, -1, axis=1)
        )
        if np.any(ring):
            u[interior_mask] = float(u[ring].mean())

        inner = u[1:-1, 1:-1]
        r_sl = red[1:-1, 1:-1]
        b_sl = black[1:-1, 1:-1]

        for _ in range(iters):
            avg = 0.25 * (u[:-2, 1:-1] + u[2:, 1:-1] + u[1:-1, :-2] + u[1:-1, 2:])
            inner[r_sl] = (1.0 - omega) * inner[r_sl] + omega * avg[r_sl]
            avg = 0.25 * (u[:-2, 1:-1] + u[2:, 1:-1] + u[1:-1, :-2] + u[1:-1, 2:])
            inner[b_sl] = (1.0 - omega) * inner[b_sl] + omega * avg[b_sl]

        out[:, :, c] = np.clip(u, 0.0, 255.0)

    return out


def reconstruct_sky_pure_v2(
    orig_path: Path,
    cx: int,
    cy: int,
    r_hole: int,
    donor_dx: int,
    donor_dy: int,
    is_day: bool,
    hf_weight: float = 0.85,
    roi_size: int = 360,
) -> tuple[np.ndarray, np.ndarray]:
    orig = np.asarray(Image.open(orig_path).convert("RGB"), dtype=np.float32)
    h, w, _ = orig.shape
    half = roi_size // 2

    # Clamp ROI strictly inside image bounds while tracking local center
    x0 = max(0, min(w - roi_size, cx - half))
    y0 = max(0, min(h - roi_size, cy - half))
    roi = orig[y0 : y0 + roi_size, x0 : x0 + roi_size].copy()
    lcx = cx - x0
    lcy = cy - y0

    yy, xx = np.ogrid[:roi_size, :roi_size]
    dist = np.hypot(xx - lcx, yy - lcy)
    hole_mask = dist <= r_hole

    # 1. Low-frequency C1 harmonic sky gradient fill
    base_fill = solve_laplace_red_black_sor(roi, hole_mask, omega=1.92, iters=520)

    # 2. For day plates, subtract residual warm circular yellow tint left just
    #    outside the tight disc rim (r_hole..r_hole+16) so no warm halo ring remains.
    if is_day:
        # Smooth linear-interpolated continuation from outer pure cloud ring
        inner_r = r_hole * 0.90
        outer_r = r_hole * 1.18
        ring_soft = (dist >= inner_r) & (dist <= outer_r)
        # Mildly pull down excess yellow-orange sun halo inside the transition rim
        if np.any(ring_soft):
            b_mean = float(base_fill[:, :, 2][hole_mask].mean())
            r_mean = float(base_fill[:, :, 0][hole_mask].mean())
            # Only neutralize if hole edge is noticeably warmer/brighter than surrounding sky
            outer_pure = (dist >= r_hole * 1.32) & (dist <= r_hole * 1.65)
            if np.any(outer_pure):
                target_rgb = roi[outer_pure].mean(axis=0)
                hole_edge_rgb = roi[ring_soft].mean(axis=0)
                tint_diff = hole_edge_rgb - target_rgb
                # Gently attenuate only excess warm glow (R/G > B) along the rim
                if tint_diff[0] > 4 and tint_diff[0] > tint_diff[2]:
                    rim_w = cosine_radial_mask(
                        roi_size, roi_size, lcx, lcy, r_hole * 0.72, r_hole * 1.28
                    )[..., None]
                    correct = np.array([
                        min(tint_diff[0] * 0.35, 16.0),
                        min(tint_diff[1] * 0.32, 12.0),
                        0.0,
                    ], dtype=np.float32)
                    base_fill = np.clip(base_fill - correct * rim_w, 0.0, 255.0)
        _ = (b_mean, r_mean)

    # 3. High-frequency painterly texture transfer from adjacent pure sky in SAME V2 image
    dx0 = max(0, min(w - roi_size, cx + donor_dx - half))
    dy0 = max(0, min(h - roi_size, cy + donor_dy - half))
    donor_raw = orig[dy0 : dy0 + roi_size, dx0 : dx0 + roi_size].copy()
    donor_mirrored = donor_raw[:, ::-1, :].copy()
    donor_low = np.asarray(
        Image.fromarray(donor_mirrored.astype(np.uint8), mode="RGB").filter(
            ImageFilter.GaussianBlur(radius=14 if is_day else 16)
        ),
        dtype=np.float32,
    )
    hf = donor_mirrored - donor_low

    # Prevent copying bright isolated star dots into the middle of the night sky
    if not is_day:
        hf = np.clip(hf, -14.0, 12.0)

    # Smooth feather so painterly detail enters seamlessly inside the reconstructed disc
    hf_mask = cosine_radial_mask(
        roi_size, roi_size, lcx, lcy, r_hole * 0.45, r_hole * 1.10
    )[..., None]
    reconstructed = np.clip(base_fill + hf * hf_weight * hf_mask, 0.0, 255.0)

    # Also use slightly wider outer feather for night so lunar halo fades seamlessly
    blend_mask = cosine_radial_mask(
        roi_size,
        roi_size,
        lcx,
        lcy,
        r_hole * (0.78 if is_day else 0.88),
        r_hole * (1.14 if is_day else 1.24),
    )[..., None]
    final_roi = np.clip(roi * (1.0 - blend_mask) + reconstructed * blend_mask, 0.0, 255.0)

    out = orig.copy()
    out[y0 : y0 + roi_size, x0 : x0 + roi_size] = final_roi
    return orig, out


def extract_moon_sprite_v2(
    orig: np.ndarray,
    clean: np.ndarray,
    cx: float,
    cy: float,
    crop_size: int = 222,
    out_size: int = 320,
    build_sprite: bool = True,
) -> tuple[Image.Image | None, tuple[float, float, float]]:
    """
    Extract authentic painted crescent moon + luminous soft circular halo from
    V2 (orig - clean) residual with smooth alpha transparency.
    Radii scaled proportionally from V1's 360px crop -> 222px V2 crop.
    """
    h, w, _ = orig.shape
    half = crop_size // 2
    x0 = max(0, min(w - crop_size, int(round(cx - half))))
    y0 = max(0, min(h - crop_size, int(round(cy - half))))
    o_roi = orig[y0 : y0 + crop_size, x0 : x0 + crop_size]
    c_roi = clean[y0 : y0 + crop_size, x0 : x0 + crop_size]

    diff = np.clip(o_roi - c_roi, 0.0, 255.0)
    lum_diff = diff.max(axis=2)
    orig_lum = o_roi.mean(axis=2)

    # Refine exact centroid of the bright crescent core
    core_mask = (lum_diff > 68) & (orig_lum > 142)
    ys, xs = np.where(core_mask)
    rcx = float(xs.mean()) if len(xs) else half
    rcy = float(ys.mean()) if len(ys) else half
    abs_cx, abs_cy = x0 + rcx, y0 + rcy

    if not build_sprite:
        return None, (abs_cx / w * 100.0, abs_cy / h * 100.0, crop_size / w * 100.0)

    # Re-center crop on exact centroid
    x0 = max(0, min(w - crop_size, int(round(abs_cx - half))))
    y0 = max(0, min(h - crop_size, int(round(abs_cy - half))))
    o_roi = orig[y0 : y0 + crop_size, x0 : x0 + crop_size]
    c_roi = clean[y0 : y0 + crop_size, x0 : x0 + crop_size]
    diff = np.clip(o_roi - c_roi, 0.0, 255.0)
    lum_diff = diff.max(axis=2)

    # Core crescent body (eliminates any distant star specks & dark anti-aliased edge)
    core_alpha = np.clip((lum_diff - 76.0) / 38.0, 0.0, 1.0)
    core_soft = (
        np.asarray(
            Image.fromarray((core_alpha * 255.0).astype(np.uint8), mode="L").filter(
                ImageFilter.GaussianBlur(radius=0.8)
            ),
            dtype=np.float32,
        )
        / 255.0
    )
    core_soft = core_soft * cosine_radial_mask(crop_size, crop_size, half, half, 40, 56)

    # Silky atmospheric lunar halo fading cleanly to 0 before crop boundary
    halo_seed = np.clip((lum_diff - 8.0) / 88.0, 0.0, 1.0) * cosine_radial_mask(
        crop_size, crop_size, half, half, 38, 76
    )
    halo_smooth = (
        np.asarray(
            Image.fromarray((halo_seed * 255.0).astype(np.uint8), mode="L").filter(
                ImageFilter.GaussianBlur(radius=10.0)
            ),
            dtype=np.float32,
        )
        / 255.0
    )
    halo_smooth = halo_smooth * 0.60 * cosine_radial_mask(
        crop_size, crop_size, half, half, 45, 102
    )

    alpha = np.clip(np.maximum(core_soft, halo_smooth), 0.0, 1.0)
    halo_tint = np.array([224.0, 229.0, 250.0], dtype=np.float32)
    # Keep rim luminous cream-ivory so zero dark blue outline shows on bright backgrounds
    core_w = np.clip((core_soft - 0.30) / 0.50, 0.0, 1.0)[..., None]
    rgb = np.clip(halo_tint * (1.0 - core_w) + o_roi * core_w, 0.0, 255.0)

    rgba = np.dstack([rgb, alpha * 255.0]).astype(np.uint8)
    sprite = Image.fromarray(rgba, mode="RGBA").resize(
        (out_size, out_size), Image.Resampling.LANCZOS
    )
    return sprite, (abs_cx / w * 100.0, abs_cy / h * 100.0, crop_size / w * 100.0)


def extract_sun_sprite_v2(
    orig: np.ndarray,
    cx: float,
    cy: float,
    crop_size: int = 222,
    out_size: int = 320,
    build_sprite: bool = True,
) -> tuple[Image.Image | None, tuple[float, float, float]]:
    """
    Extract the authentic hand-painted cream-gold sun orb directly from V2
    inside a softly feathered circular mask over a smooth warm golden-peach glow.
    """
    h, w, _ = orig.shape
    half = crop_size // 2
    x0 = max(0, min(w - crop_size, int(round(cx - half))))
    y0 = max(0, min(h - crop_size, int(round(cy - half))))
    o_roi = orig[y0 : y0 + crop_size, x0 : x0 + crop_size]

    yy, xx = np.ogrid[:crop_size, :crop_size]
    dist = np.hypot(xx - half, yy - half)

    core = (o_roi[:, :, 0] > 244) & (o_roi[:, :, 1] > 234) & (dist < 50)
    ys, xs = np.where(core)
    abs_cx = x0 + (float(xs.mean()) if len(xs) else half)
    abs_cy = y0 + (float(ys.mean()) if len(ys) else half)
    disc_r = (
        float(0.25 * ((xs.max() - xs.min()) + (ys.max() - ys.min())))
        if len(xs)
        else 27.0
    )

    if not build_sprite:
        return None, (abs_cx / w * 100.0, abs_cy / h * 100.0, crop_size / w * 100.0)

    # Re-center crop on exact centroid
    x0 = max(0, min(w - crop_size, int(round(abs_cx - half))))
    y0 = max(0, min(h - crop_size, int(round(abs_cy - half))))
    o_roi = orig[y0 : y0 + crop_size, x0 : x0 + crop_size]

    dist = np.hypot(xx - half, yy - half)
    orb_alpha = cosine_radial_mask(
        crop_size, crop_size, half, half, disc_r * 0.88, disc_r * 1.18
    )
    corona_alpha = np.exp(-0.5 * (dist / (disc_r * 1.32)) ** 2) * 0.82
    outer_glow = np.exp(-0.5 * (dist / (disc_r * 2.08)) ** 2) * 0.36
    outer_fade = cosine_radial_mask(crop_size, crop_size, half, half, 56, 106)

    alpha = np.clip(
        np.maximum(orb_alpha, np.maximum(corona_alpha, outer_glow)) * outer_fade,
        0.0,
        1.0,
    )

    halo_inner = np.array([255.0, 214.0, 148.0], dtype=np.float32)
    halo_outer = np.array([255.0, 206.0, 162.0], dtype=np.float32)
    rad_t = np.clip((dist - disc_r * 0.9) / (disc_r * 1.5), 0.0, 1.0)[..., None]
    halo_rgb = halo_inner * (1.0 - rad_t) + halo_outer * rad_t

    core_w = np.clip((orb_alpha - 0.1) / 0.65, 0.0, 1.0)[..., None]
    rgb = np.clip(halo_rgb * (1.0 - core_w) + o_roi * core_w, 0.0, 255.0)

    rgba = np.dstack([rgb, alpha * 255.0]).astype(np.uint8)
    sprite = Image.fromarray(rgba, mode="RGBA").resize(
        (out_size, out_size), Image.Resampling.LANCZOS
    )
    return sprite, (abs_cx / w * 100.0, abs_cy / h * 100.0, crop_size / w * 100.0)


def make_checkerboard(w: int, h: int, cell: int = 16) -> Image.Image:
    yy, xx = np.indices((h, w))
    grid = ((xx // cell) + (yy // cell)) % 2
    arr = np.where(grid[..., None] == 0, 195, 235).astype(np.uint8)
    return Image.fromarray(np.repeat(arr, 3, axis=2), mode="RGB")


def save_qa_sheets(
    plates: dict[str, tuple[np.ndarray, np.ndarray]],
    sun_sprite: Image.Image,
    moon_sprite: Image.Image,
    sun_d: tuple[float, float, float],
    moon_d: tuple[float, float, float],
    sun_m: tuple[float, float, float],
    moon_m: tuple[float, float, float],
) -> None:
    QA_DIR.mkdir(parents=True, exist_ok=True)

    # 1. Clean plates overview + zoomed 340x340 sky-patch crops
    sheet = Image.new("RGB", (1600, 920), (24, 24, 30))
    for i, (name, spec) in enumerate(V2_SOURCES.items()):
        _, clean = plates[name]
        h, w, _ = clean.shape
        cx, cy = spec["cx"], spec["cy"]
        x_off = (i % 2) * 800
        y_off = (i // 2) * 460
        thumb = Image.fromarray(clean.astype(np.uint8))
        thumb.thumbnail((420, 420), Image.Resampling.LANCZOS)
        sheet.paste(thumb, (x_off + 16, y_off + 24))
        ch = 170
        x0 = max(0, min(w - 2 * ch, cx - ch))
        y0 = max(0, min(h - 2 * ch, cy - ch))
        crop = Image.fromarray(
            clean[y0 : y0 + 2 * ch, x0 : x0 + 2 * ch].astype(np.uint8)
        ).resize((330, 330), Image.Resampling.LANCZOS)
        sheet.paste(crop, (x_off + 454, y_off + 65))
        draw = ImageDraw.Draw(sheet)
        draw.text(
            (x_off + 16, y_off + 5),
            f"V2 {name} clean plate | zoomed 340x340 sky patch (right)",
            fill=(240, 240, 250),
        )
    sheet.save(QA_DIR / "qa-v2-plates.png")

    # 2. Sprites on checkerboard, dark indigo, and pastel daylight
    sq = 320
    spr_sheet = Image.new("RGB", (sq * 3 + 40, sq * 2 + 50), (30, 30, 36))
    bgs = [
        make_checkerboard(sq, sq),
        Image.new("RGB", (sq, sq), (40, 48, 86)),
        Image.new("RGB", (sq, sq), (235, 214, 224)),
    ]
    for row, (label, sp) in enumerate([("SUN V2", sun_sprite), ("MOON V2", moon_sprite)]):
        for col, bg in enumerate(bgs):
            comp = bg.copy().convert("RGBA")
            comp.alpha_composite(sp)
            spr_sheet.paste(
                comp.convert("RGB"), (10 + col * (sq + 10), 20 + row * (sq + 20))
            )
    spr_sheet.save(QA_DIR / "qa-v2-sprites.png")

    # 3. Round-trip verification: Original V2 vs Clean Plate + V2 Sprite
    rt_sheet = Image.new("RGB", (1440, 820), (20, 22, 28))
    rt_specs = [
        ("day-desktop", sun_sprite, sun_d),
        ("night-desktop", moon_sprite, moon_d),
        ("day-mobile", sun_sprite, sun_m),
        ("night-mobile", moon_sprite, moon_m),
    ]
    for idx, (name, sp, (lx, ty, sw)) in enumerate(rt_specs):
        orig, clean = plates[name]
        h, w, _ = clean.shape
        recomp = Image.fromarray(clean.astype(np.uint8)).convert("RGBA")
        px_size = int(round(w * sw / 100.0))
        sp_scaled = sp.resize((px_size, px_size), Image.Resampling.LANCZOS)
        px = int(round(w * lx / 100.0 - px_size / 2))
        py = int(round(h * ty / 100.0 - px_size / 2))
        recomp.alpha_composite(sp_scaled, dest=(px, py))

        half = 170
        cx = int(round(w * lx / 100.0))
        cy = int(round(h * ty / 100.0))
        bx0 = max(0, min(w - 2 * half, cx - half))
        by0 = max(0, min(h - 2 * half, cy - half))
        o_crop = Image.fromarray(
            orig[by0 : by0 + 2 * half, bx0 : bx0 + 2 * half].astype(np.uint8)
        ).resize((330, 330), Image.Resampling.LANCZOS)
        r_crop = (
            recomp.convert("RGB")
            .crop((bx0, by0, bx0 + 2 * half, by0 + 2 * half))
            .resize((330, 330), Image.Resampling.LANCZOS)
        )
        gx = (idx % 2) * 720
        gy = (idx // 2) * 410
        rt_sheet.paste(o_crop, (gx + 20, gy + 40))
        rt_sheet.paste(r_crop, (gx + 370, gy + 40))
        draw = ImageDraw.Draw(rt_sheet)
        draw.text(
            (gx + 20, gy + 14),
            f"V2 {name}: ORIGINAL (left) vs CLEAN + SPRITE (right)",
            fill=(240, 240, 250),
        )
    rt_sheet.save(QA_DIR / "qa-v2-roundtrip.png")


def main() -> None:
    PLATES_V2_DIR.mkdir(parents=True, exist_ok=True)
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    print("Reconstructing 100% pure-V2 clean sky plates (updated1..4.png untouched)...")
    plates: dict[str, tuple[np.ndarray, np.ndarray]] = {}
    for name, spec in V2_SOURCES.items():
        orig, clean = reconstruct_sky_pure_v2(
            orig_path=spec["file"],
            cx=spec["cx"],
            cy=spec["cy"],
            r_hole=spec["r_hole"],
            donor_dx=spec["donor_dx"],
            donor_dy=spec["donor_dy"],
            is_day=spec["is_day"],
            hf_weight=spec["hf_weight"],
        )
        plates[name] = (orig, clean)
        out_png = PLATES_V2_DIR / f"{name}-plate.png"
        Image.fromarray(clean.astype(np.uint8), mode="RGB").save(out_png)
        h, w, _ = clean.shape
        print(f"  {name:<15} {w}x{h} -> {out_png.relative_to(ROOT)} ({out_png.stat().st_size / 1024:.1f} KB)")

    print("\nExtracting authentic V2 painterly RGBA sprites...")
    dd_orig, dd_clean = plates["day-desktop"]
    nd_orig, nd_clean = plates["night-desktop"]
    dm_orig, dm_clean = plates["day-mobile"]
    nm_orig, nm_clean = plates["night-mobile"]

    sun_sprite, sun_d_pos = extract_sun_sprite_v2(
        dd_orig, V2_SOURCES["day-desktop"]["cx"], V2_SOURCES["day-desktop"]["cy"], crop_size=222, out_size=320, build_sprite=True
    )
    moon_sprite, moon_d_pos = extract_moon_sprite_v2(
        nd_orig, nd_clean, V2_SOURCES["night-desktop"]["cx"], V2_SOURCES["night-desktop"]["cy"], crop_size=222, out_size=320, build_sprite=True
    )
    _, sun_m_pos = extract_sun_sprite_v2(
        dm_orig, V2_SOURCES["day-mobile"]["cx"], V2_SOURCES["day-mobile"]["cy"], crop_size=222, out_size=320, build_sprite=False
    )
    _, moon_m_pos = extract_moon_sprite_v2(
        nm_orig, nm_clean, V2_SOURCES["night-mobile"]["cx"], V2_SOURCES["night-mobile"]["cy"], crop_size=222, out_size=320, build_sprite=False
    )

    assert sun_sprite is not None and moon_sprite is not None
    sun_sprite.save(PLATES_V2_DIR / "sun-sprite.png")
    moon_sprite.save(PLATES_V2_DIR / "moon-sprite.png")

    print("\nExact V2 resting coordinates (left%, top%, width% of canvas):")
    print(f"  desktop sun  : left={sun_d_pos[0]:.2f}%, top={sun_d_pos[1]:.2f}%, width={sun_d_pos[2]:.2f}%")
    print(f"  desktop moon : left={moon_d_pos[0]:.2f}%, top={moon_d_pos[1]:.2f}%, width={moon_d_pos[2]:.2f}%")
    print(f"  mobile  sun  : left={sun_m_pos[0]:.2f}%, top={sun_m_pos[1]:.2f}%, width={sun_m_pos[2]:.2f}%")
    print(f"  mobile  moon : left={moon_m_pos[0]:.2f}%, top={moon_m_pos[1]:.2f}%, width={moon_m_pos[2]:.2f}%")

    print("\nExporting optimized native-resolution WebP assets to public/backgrounds/...")
    exports = [
        ("day-desktop-v2.webp", dd_clean, 84, False),
        ("night-desktop-v2.webp", nd_clean, 84, False),
        ("day-mobile-v2.webp", dm_clean, 84, True),
        ("night-mobile-v2.webp", nm_clean, 84, True),
    ]
    for fname, arr, q, is_mobile in exports:
        im = Image.fromarray(arr.astype(np.uint8), mode="RGB")
        dst = OUT_DIR / fname
        im.save(dst, format="WEBP", quality=q, method=6)
        kb = dst.stat().st_size / 1024
        print(f"  {fname:<24} {im.size[0]}x{im.size[1]:<6} {kb:6.1f} KB")
        if is_mobile and dst.stat().st_size >= MOBILE_MAX_BYTES:
            raise AssertionError(f"{fname} exceeds 250 KB target ({kb:.1f} KB)")

    for fname, sp in [("sun-sprite-v2.webp", sun_sprite), ("moon-sprite-v2.webp", moon_sprite)]:
        dst = OUT_DIR / fname
        sp.save(dst, format="WEBP", quality=90, alpha_quality=95, method=6)
        print(f"  {fname:<24} {sp.size[0]}x{sp.size[1]:<6} {dst.stat().st_size / 1024:6.1f} KB (RGBA)")

    save_qa_sheets(plates, sun_sprite, moon_sprite, sun_d_pos, moon_d_pos, sun_m_pos, moon_m_pos)
    print(f"\nQA sheets saved to {QA_DIR}")


if __name__ == "__main__":
    main()
