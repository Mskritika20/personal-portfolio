"""
Prepare clean celestial-free landscape plates and authentic transparent
painterly sun/moon sprites from untouched original paintings in background/.

All 4 original source PNGs in background/ are preserved strictly read-only.
Clean full-res plates and RGBA sprite PNGs are written to background/plates/.
Optimized production WebP derivatives are written to public/backgrounds/.
Visual QA verification sheets are written to the conversation scratch directory.
"""

from __future__ import annotations

from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC_DIR = ROOT / "background"
PLATES_DIR = ROOT / "background" / "plates"
OUT_DIR = ROOT / "public" / "backgrounds"
QA_DIR = ROOT / "background" / "qa"

CLEAN_REFS_DIR = ROOT / "background" / "clean-refs"
GEN_NIGHT_DESKTOP = CLEAN_REFS_DIR / "night-desktop-nomoon.jpg"
GEN_DAY_MOBILE = CLEAN_REFS_DIR / "day-mobile-nosun.jpg"
GEN_NIGHT_MOBILE = CLEAN_REFS_DIR / "night-mobile-nomoon.jpg"

MOBILE_MAX_BYTES = 250 * 1024


def cosine_radial_mask(h: int, w: int, cx: float, cy: float, r_in: float, r_out: float) -> np.ndarray:
    yy, xx = np.ogrid[:h, :w]
    d = np.hypot(xx - cx, yy - cy)
    t = np.clip((d - r_in) / max(r_out - r_in, 1e-6), 0.0, 1.0)
    # Smoothstep cosine ramp: 1 inside r_in, 0 outside r_out
    return 0.5 * (1.0 + np.cos(np.pi * t))


def color_match_patch(orig: np.ndarray, patch: np.ndarray, cx: float, cy: float, r_a: float, r_b: float) -> np.ndarray:
    """Match per-channel mean and gently match std on outer annulus r_a..r_b."""
    h, w = orig.shape[:2]
    yy, xx = np.ogrid[:h, :w]
    d = np.hypot(xx - cx, yy - cy)
    ring = (d >= r_a) & (d <= r_b)
    matched = patch.copy()
    for c in range(3):
        o_vals = orig[:, :, c][ring]
        p_vals = patch[:, :, c][ring]
        o_mean, p_mean = o_vals.mean(), p_vals.mean()
        o_std, p_std = o_vals.std(), max(p_vals.std(), 1e-4)
        # Mild gain clamp so sky clouds never blow out or crush
        gain = float(np.clip(o_std / p_std, 0.85, 1.18))
        matched[:, :, c] = np.clip((patch[:, :, c] - p_mean) * gain + o_mean, 0.0, 255.0)
    return matched


def composite_clean_plate(
    orig_path: Path,
    gen_path: Path,
    cx: float,
    cy: float,
    r_in: float,
    r_out: float,
    ring_pad: tuple[float, float] = (1.0, 1.32),
) -> tuple[np.ndarray, np.ndarray]:
    orig = np.asarray(Image.open(orig_path).convert("RGB"), dtype=np.float32)
    h, w = orig.shape[:2]
    gen = np.asarray(
        Image.open(gen_path).convert("RGB").resize((w, h), Image.Resampling.LANCZOS),
        dtype=np.float32,
    )
    gen_matched = color_match_patch(orig, gen, cx, cy, r_in * ring_pad[0], r_out * ring_pad[1])
    mask = cosine_radial_mask(h, w, cx, cy, r_in, r_out)[..., None]
    out = orig * (1.0 - mask) + gen_matched * mask
    return orig, np.clip(out, 0.0, 255.0)


def build_day_desktop_plate_from_mobile() -> tuple[np.ndarray, np.ndarray, dict]:
    """
    Reconstruct the sun region in fiiiiiidaylight.png using the verified clean
    cloud painting patch from daymobile_no_sun_*.jpg (same artwork family).
    """
    d_orig = np.asarray(Image.open(SRC_DIR / "fiiiiiidaylight.png").convert("RGB"), dtype=np.float32)
    m_orig_im = Image.open(SRC_DIR / "daymobile.png").convert("RGB")
    m_clean_im = Image.open(GEN_DAY_MOBILE).convert("RGB").resize(m_orig_im.size, Image.Resampling.LANCZOS)

    d_h, d_w = d_orig.shape[:2]
    m_orig = np.asarray(m_orig_im, dtype=np.float32)
    m_clean = np.asarray(m_clean_im, dtype=np.float32)

    # Approximate centers from prior measurements
    dcx, dcy = 1851.0, 291.0
    mcx, mcy = 1044.0, 626.0

    # Grid search optimal (scale, dx, dy) matching cloud annulus around sun
    # between daymobile (with sun) and fiiiiiidaylight (with sun)
    r_inner_match, r_outer_match = 115, 255
    crop_half = 270
    x0, x1 = int(dcx - crop_half), int(dcx + crop_half)
    y0, y1 = int(dcy - crop_half), int(dcy + crop_half)
    d_roi = d_orig[y0:y1, x0:x1]
    yy, xx = np.ogrid[: d_roi.shape[0], : d_roi.shape[1]]
    dist = np.hypot(xx - crop_half, yy - crop_half)
    ring = (dist >= r_inner_match) & (dist <= r_outer_match)
    d_ring_lum = d_roi.mean(axis=2)[ring]

    best = (-1.0, 1.0, 0, 0)
    # Coarse search
    for scale in [0.80, 0.90, 1.00, 1.10, 1.22, 1.35]:
        src_half = crop_half / scale
        for dy in range(-40, 41, 10):
            for dx in range(-40, 41, 10):
                sx0 = int(round(mcx + dx - src_half))
                sy0 = int(round(mcy + dy - src_half))
                sx1 = int(round(mcx + dx + src_half))
                sy1 = int(round(mcy + dy + src_half))
                if sx0 < 0 or sy0 < 0 or sx1 > m_orig.shape[1] or sy1 > m_orig.shape[0]:
                    continue
                patch = m_orig_im.crop((sx0, sy0, sx1, sy1)).resize((2 * crop_half, 2 * crop_half), Image.Resampling.BILINEAR)
                p_ring = np.asarray(patch, dtype=np.float32).mean(axis=2)[ring]
                corr = float(np.corrcoef(d_ring_lum, p_ring)[0, 1])
                if corr > best[0]:
                    best = (corr, scale, dx, dy)

    # Fine search around coarse optimum
    _, b_scale, b_dx, b_dy = best
    for scale in np.linspace(b_scale - 0.08, b_scale + 0.08, 9):
        src_half = crop_half / scale
        for dy in range(b_dy - 12, b_dy + 13, 3):
            for dx in range(b_dx - 12, b_dx + 13, 3):
                sx0 = int(round(mcx + dx - src_half))
                sy0 = int(round(mcy + dy - src_half))
                sx1 = int(round(mcx + dx + src_half))
                sy1 = int(round(mcy + dy + src_half))
                if sx0 < 0 or sy0 < 0 or sx1 > m_orig.shape[1] or sy1 > m_orig.shape[0]:
                    continue
                patch = m_orig_im.crop((sx0, sy0, sx1, sy1)).resize((2 * crop_half, 2 * crop_half), Image.Resampling.BILINEAR)
                p_ring = np.asarray(patch, dtype=np.float32).mean(axis=2)[ring]
                corr = float(np.corrcoef(d_ring_lum, p_ring)[0, 1])
                if corr > best[0]:
                    best = (corr, float(scale), int(dx), int(dy))

    corr, scale, dx, dy = best
    src_half = crop_half / scale
    sx0 = int(round(mcx + dx - src_half))
    sy0 = int(round(mcy + dy - src_half))
    sx1 = int(round(mcx + dx + src_half))
    sy1 = int(round(mcy + dy + src_half))

    clean_roi = np.asarray(
        m_clean_im.crop((sx0, sy0, sx1, sy1)).resize((2 * crop_half, 2 * crop_half), Image.Resampling.LANCZOS),
        dtype=np.float32,
    )
    # Match exact exposure & color temperature of fiiiiiidaylight.png outer cloud ring
    clean_roi_matched = color_match_patch(d_roi, clean_roi, crop_half, crop_half, 145, 235)

    # Also build seamless multi-frequency match: preserve low-frequency sky gradient of d_orig outside r=105
    # using a smooth radial tint delta between ring edges
    mask = cosine_radial_mask(2 * crop_half, 2 * crop_half, crop_half, crop_half, 108, 200)[..., None]

    # Measure residual bias on the feather band r=110..200 and apply smooth bias correction
    out = d_orig.copy()
    out[y0:y1, x0:x1] = d_roi * (1.0 - mask) + clean_roi_matched * mask

    info = {"corr": round(corr, 4), "scale": round(scale, 3), "dx": dx, "dy": dy}
    return d_orig, np.clip(out, 0.0, 255.0), info


def extract_moon_sprite(
    orig: np.ndarray,
    clean: np.ndarray,
    cx: float,
    cy: float,
    crop_size: int = 360,
    out_size: int = 320,
) -> tuple[Image.Image, tuple[float, float, float]]:
    """
    Extract authentic painted crescent moon + luminous soft circular halo from
    (orig - clean) difference with smooth alpha transparency.
    """
    h, w = orig.shape[:2]
    half = crop_size // 2
    x0, y0 = int(round(cx - half)), int(round(cy - half))
    o_roi = orig[y0 : y0 + crop_size, x0 : x0 + crop_size]
    c_roi = clean[y0 : y0 + crop_size, x0 : x0 + crop_size]

    # Positive luminance residual isolates moon crescent + circular lunar halo cleanly
    diff = np.clip(o_roi - c_roi, 0.0, 255.0)
    lum_diff = diff.max(axis=2)
    orig_lum = o_roi.mean(axis=2)

    # Refine exact centroid of the bright crescent core
    core_mask = (lum_diff > 70) & (orig_lum > 145)
    ys, xs = np.where(core_mask)
    rcx = float(xs.mean()) if len(xs) else half
    rcy = float(ys.mean()) if len(ys) else half
    abs_cx, abs_cy = x0 + rcx, y0 + rcy

    # Re-center crop on the exact centroid
    x0, y0 = int(round(abs_cx - half)), int(round(abs_cy - half))
    o_roi = orig[y0 : y0 + crop_size, x0 : x0 + crop_size]
    c_roi = clean[y0 : y0 + crop_size, x0 : x0 + crop_size]
    diff = np.clip(o_roi - c_roi, 0.0, 255.0)
    lum_diff = diff.max(axis=2)

    yy, xx = np.ogrid[:crop_size, :crop_size]
    dist = np.hypot(xx - half, yy - half)

    # Soft radial boundary removes any distant cloud/star difference residuals
    radial_fade = cosine_radial_mask(crop_size, crop_size, half, half, 95, 165)

    # Build alpha: crisp opaque painted crescent core + silky-smooth Gaussian lunar halo
    # Core threshold isolates the solid painted crescent body cleanly (zero background speckle)
    core_alpha = np.clip((lum_diff - 72.0) / 36.0, 0.0, 1.0)
    # Remove any isolated 1-2px star specks outside the main crescent halo
    core_soft = np.asarray(
        Image.fromarray((core_alpha * 255.0).astype(np.uint8), mode="L").filter(
            ImageFilter.GaussianBlur(radius=0.8)
        ),
        dtype=np.float32,
    ) / 255.0
    core_soft = core_soft * cosine_radial_mask(crop_size, crop_size, half, half, 62, 82)

    # Silky smooth atmospheric lunar halo (no grainy noise)
    halo_seed = np.clip((lum_diff - 8.0) / 95.0, 0.0, 1.0) * cosine_radial_mask(
        crop_size, crop_size, half, half, 55, 118
    )
    halo_smooth = np.asarray(
        Image.fromarray((halo_seed * 255.0).astype(np.uint8), mode="L").filter(
            ImageFilter.GaussianBlur(radius=14)
        ),
        dtype=np.float32,
    ) / 255.0
    halo_smooth = halo_smooth * 0.58 * cosine_radial_mask(crop_size, crop_size, half, half, 70, 165)

    alpha = np.clip(np.maximum(core_soft, halo_smooth), 0.0, 1.0)

    # Preserve exact original painted crescent RGB on core; soft moonlit pale blue-cream on halo
    halo_tint = np.array([218.0, 224.0, 248.0], dtype=np.float32)
    core_w = np.clip((core_soft - 0.12) / 0.45, 0.0, 1.0)[..., None]
    rgb = halo_tint * (1.0 - core_w) + o_roi * core_w
    rgb = np.clip(rgb, 0.0, 255.0)

    rgba = np.dstack([rgb, alpha * 255.0]).astype(np.uint8)
    sprite = Image.fromarray(rgba, mode="RGBA").resize((out_size, out_size), Image.Resampling.LANCZOS)
    return sprite, (abs_cx / w * 100.0, abs_cy / h * 100.0, crop_size / w * 100.0)


def extract_sun_sprite(
    orig: np.ndarray,
    clean: np.ndarray,
    cx: float,
    cy: float,
    crop_size: int = 360,
    out_size: int = 320,
) -> tuple[Image.Image, tuple[float, float, float]]:
    """
    Extract the authentic hand-painted cream-gold sun orb directly from the
    original painting inside a soft feathered circular disc mask, layered over
    a silky-smooth warm peach-gold atmospheric glow (zero cloud bleed).
    """
    h, w = orig.shape[:2]
    half = crop_size // 2
    x0, y0 = int(round(cx - half)), int(round(cy - half))
    o_roi = orig[y0 : y0 + crop_size, x0 : x0 + crop_size]

    yy, xx = np.ogrid[:crop_size, :crop_size]
    dist = np.hypot(xx - half, yy - half)

    # Exact bright cream sun disc centroid (R>248, G>240)
    core = (o_roi[:, :, 0] > 248) & (o_roi[:, :, 1] > 240) & (dist < 80)
    ys, xs = np.where(core)
    abs_cx = x0 + (float(xs.mean()) if len(xs) else half)
    abs_cy = y0 + (float(ys.mean()) if len(ys) else half)
    # Estimate painted disc radius from core bounding box
    disc_r = float(0.25 * ((xs.max() - xs.min()) + (ys.max() - ys.min()))) if len(xs) else 44.0

    # Re-center crop on exact centroid
    x0, y0 = int(round(abs_cx - half)), int(round(abs_cy - half))
    o_roi = orig[y0 : y0 + crop_size, x0 : x0 + crop_size]

    dist = np.hypot(xx - half, yy - half)

    # 1. Crisp authentic painted sun orb (full opacity inside painted disc, softly feathered rim)
    orb_alpha = cosine_radial_mask(crop_size, crop_size, half, half, disc_r * 0.86, disc_r * 1.18)

    # 2. Inner warm golden corona ring right around the painted rim
    corona_alpha = np.exp(-0.5 * (dist / (disc_r * 1.28)) ** 2) * 0.72

    # 3. Soft wide peach-gold atmospheric glow fading smoothly to 0 before crop boundary
    outer_glow = np.exp(-0.5 * (dist / (disc_r * 2.05)) ** 2) * 0.34
    outer_fade = cosine_radial_mask(crop_size, crop_size, half, half, 95, 172)

    alpha = np.clip(np.maximum(orb_alpha, np.maximum(corona_alpha, outer_glow)) * outer_fade, 0.0, 1.0)

    # Color: exact original hand-painted cream-gold pixels on the orb itself,
    # transitioning seamlessly into warm golden-peach halo RGB
    halo_inner = np.array([255.0, 224.0, 168.0], dtype=np.float32)
    halo_outer = np.array([255.0, 212.0, 172.0], dtype=np.float32)
    rad_t = np.clip((dist - disc_r * 0.9) / (disc_r * 1.5), 0.0, 1.0)[..., None]
    halo_rgb = halo_inner * (1.0 - rad_t) + halo_outer * rad_t

    core_w = np.clip((orb_alpha - 0.1) / 0.65, 0.0, 1.0)[..., None]
    rgb = halo_rgb * (1.0 - core_w) + o_roi * core_w
    rgb = np.clip(rgb, 0.0, 255.0)

    rgba = np.dstack([rgb, alpha * 255.0]).astype(np.uint8)
    sprite = Image.fromarray(rgba, mode="RGBA").resize((out_size, out_size), Image.Resampling.LANCZOS)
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

    # 1. Clean plates overview + zoomed sky-patch crops
    sheet = Image.new("RGB", (1600, 920), (24, 24, 30))
    entries = [
        ("day-desktop", 1851, 291),
        ("night-desktop", 1860, 290),
        ("day-mobile", 1044, 626),
        ("night-mobile", 1086, 610),
    ]
    for i, (name, cx, cy) in enumerate(entries):
        orig, clean = plates[name]
        h, w = clean.shape[:2]
        x_off = (i % 2) * 800
        y_off = (i // 2) * 460
        # Full plate thumbnail
        thumb = Image.fromarray(clean.astype(np.uint8))
        thumb.thumbnail((420, 420), Image.Resampling.LANCZOS)
        sheet.paste(thumb, (x_off + 16, y_off + 20))
        # Zoomed 500x500 sky patch around cleaned celestial center
        ch = 250
        x0, y0 = max(0, cx - ch), max(0, cy - ch)
        crop = Image.fromarray(clean[y0 : y0 + 500, x0 : x0 + 500].astype(np.uint8))
        crop = crop.resize((330, 330), Image.Resampling.LANCZOS)
        sheet.paste(crop, (x_off + 454, y_off + 65))
        draw = ImageDraw.Draw(sheet)
        draw.text((x_off + 16, y_off + 4), f"{name} clean plate | zoom crop (right)", fill=(240, 240, 250))
    sheet.save(QA_DIR / "qa-clean-plates.png")

    # 2. Sprites on checkerboard, dark indigo, and pastel daylight
    sq = 320
    spr_sheet = Image.new("RGB", (sq * 3 + 40, sq * 2 + 50), (30, 30, 36))
    bgs = [
        make_checkerboard(sq, sq),
        Image.new("RGB", (sq, sq), (40, 48, 86)),
        Image.new("RGB", (sq, sq), (235, 214, 224)),
    ]
    for row, (label, sp) in enumerate([("SUN", sun_sprite), ("MOON", moon_sprite)]):
        for col, bg in enumerate(bgs):
            comp = bg.copy().convert("RGBA")
            comp.alpha_composite(sp)
            spr_sheet.paste(comp.convert("RGB"), (10 + col * (sq + 10), 20 + row * (sq + 20)))
    spr_sheet.save(QA_DIR / "qa-sprites.png")

    # 3. Round-trip verification: Original vs Clean Plate + Sprite at exact resting position
    rt_sheet = Image.new("RGB", (1440, 820), (20, 22, 28))
    rt_specs = [
        ("day-desktop", sun_sprite, sun_d),
        ("night-desktop", moon_sprite, moon_d),
        ("day-mobile", sun_sprite, sun_m),
        ("night-mobile", moon_sprite, moon_m),
    ]
    for idx, (name, sp, (lx, ty, sw)) in enumerate(rt_specs):
        orig, clean = plates[name]
        h, w = clean.shape[:2]
        recomp = Image.fromarray(clean.astype(np.uint8)).convert("RGBA")
        px_size = int(round(w * sw / 100.0))
        sp_scaled = sp.resize((px_size, px_size), Image.Resampling.LANCZOS)
        px = int(round(w * lx / 100.0 - px_size / 2))
        py = int(round(h * ty / 100.0 - px_size / 2))
        recomp.alpha_composite(sp_scaled, dest=(px, py))

        # Paste original crop (left) vs recomposed crop (right)
        half = 260
        cx = int(round(w * lx / 100.0))
        cy = int(round(h * ty / 100.0))
        bx0, by0 = max(0, cx - half), max(0, cy - half)
        o_crop = Image.fromarray(orig[by0 : by0 + 2 * half, bx0 : bx0 + 2 * half].astype(np.uint8)).resize((330, 330))
        r_crop = recomp.convert("RGB").crop((bx0, by0, bx0 + 2 * half, by0 + 2 * half)).resize((330, 330))
        gx = (idx % 2) * 720
        gy = (idx // 2) * 410
        rt_sheet.paste(o_crop, (gx + 20, gy + 40))
        rt_sheet.paste(r_crop, (gx + 370, gy + 40))
        draw = ImageDraw.Draw(rt_sheet)
        draw.text((gx + 20, gy + 14), f"{name}: ORIGINAL (left) vs CLEAN + SPRITE (right)", fill=(240, 240, 250))
    rt_sheet.save(QA_DIR / "qa-roundtrip.png")


def main() -> None:
    PLATES_DIR.mkdir(parents=True, exist_ok=True)
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    print("Building clean plates (originals in background/ remain untouched)...")
    dd_orig, dd_clean, dd_info = build_day_desktop_plate_from_mobile()
    print(f"  day-desktop aligned from daymobile_no_sun: {dd_info}")

    nd_orig, nd_clean = composite_clean_plate(
        SRC_DIR / "nightlaptop.png", GEN_NIGHT_DESKTOP, 1861, 290, 145, 225
    )
    dm_orig, dm_clean = composite_clean_plate(
        SRC_DIR / "daymobile.png", GEN_DAY_MOBILE, 1044, 626, 130, 210
    )
    nm_orig, nm_clean = composite_clean_plate(
        SRC_DIR / "nightmobile.png", GEN_NIGHT_MOBILE, 1086, 610, 120, 200
    )

    plates = {
        "day-desktop": (dd_orig, dd_clean),
        "night-desktop": (nd_orig, nd_clean),
        "day-mobile": (dm_orig, dm_clean),
        "night-mobile": (nm_orig, nm_clean),
    }

    # Save full-res lossless backup clean plates in background/plates/
    for name, (_, clean) in plates.items():
        Image.fromarray(clean.astype(np.uint8), mode="RGB").save(PLATES_DIR / f"{name}-plate.png")

    # Extract authentic sprites
    print("\nExtracting authentic painterly transparent sprites...")
    moon_sprite, moon_d_pos = extract_moon_sprite(nd_orig, nd_clean, 1861, 290, crop_size=360, out_size=320)
    sun_sprite, sun_d_pos = extract_sun_sprite(dd_orig, dd_clean, 1851, 291, crop_size=360, out_size=320)

    # Measure exact mobile sprite resting positions directly from mobile originals
    _, moon_m_pos = extract_moon_sprite(nm_orig, nm_clean, 1086, 610, crop_size=360, out_size=320)
    _, sun_m_pos = extract_sun_sprite(dm_orig, dm_clean, 1044, 626, crop_size=360, out_size=320)

    moon_sprite.save(PLATES_DIR / "moon-sprite.png")
    sun_sprite.save(PLATES_DIR / "sun-sprite.png")

    print("\nExact resting coordinates (left%, top%, sprite_width% of canvas):")
    print(f"  desktop sun  : left={sun_d_pos[0]:.2f}%, top={sun_d_pos[1]:.2f}%, width={sun_d_pos[2]:.2f}%")
    print(f"  desktop moon : left={moon_d_pos[0]:.2f}%, top={moon_d_pos[1]:.2f}%, width={moon_d_pos[2]:.2f}%")
    print(f"  mobile  sun  : left={sun_m_pos[0]:.2f}%, top={sun_m_pos[1]:.2f}%, width={sun_m_pos[2]:.2f}%")
    print(f"  mobile  moon : left={moon_m_pos[0]:.2f}%, top={moon_m_pos[1]:.2f}%, width={moon_m_pos[2]:.2f}%")

    # Export optimized WebP files to public/backgrounds/
    print("\nExporting optimized WebP assets to public/backgrounds/...")
    exports = [
        ("day-desktop.webp", dd_clean, (2048, 1152), 82, False),
        ("night-desktop.webp", nd_clean, (2048, 1152), 82, False),
        ("day-mobile.webp", dm_clean, (1080, 1920), 82, True),
        ("night-mobile.webp", nm_clean, (1080, 1920), 82, True),
    ]
    for fname, arr, size, q, is_mobile in exports:
        im = Image.fromarray(arr.astype(np.uint8), mode="RGB").resize(size, Image.Resampling.LANCZOS)
        dst = OUT_DIR / fname
        im.save(dst, format="WEBP", quality=q, method=6)
        kb = dst.stat().st_size / 1024
        print(f"  {fname:<22} {size[0]}x{size[1]:<6} {kb:6.1f} KB")
        if is_mobile and dst.stat().st_size >= MOBILE_MAX_BYTES:
            raise AssertionError(f"{fname} exceeds 250 KB target ({kb:.1f} KB)")

    for fname, sp in [("sun-sprite.webp", sun_sprite), ("moon-sprite.webp", moon_sprite)]:
        dst = OUT_DIR / fname
        sp.save(dst, format="WEBP", quality=90, alpha_quality=95, method=6)
        print(f"  {fname:<22} {sp.size[0]}x{sp.size[1]:<6} {dst.stat().st_size / 1024:6.1f} KB (RGBA)")

    # Generate QA sheets
    save_qa_sheets(plates, sun_sprite, moon_sprite, sun_d_pos, moon_d_pos, sun_m_pos, moon_m_pos)
    print(f"\nQA sheets saved to {QA_DIR}")


if __name__ == "__main__":
    main()
