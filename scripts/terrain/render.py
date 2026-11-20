"""
把 Copernicus DEM（30 米）渲染成雪道图底下的半透明地形图，每个雪场两版：
- 标准底图版（<id>.png）：淡山体阴影 + 石板灰等高线
- 卫星版（<id>-sat.png）：只有白色等高线（卫星图本身已有明暗）
等高线 50 米一条，250 米加粗并标注海拔；四周渐隐，拉远时不会出现生硬的方框边。

输入：scripts/terrain/bounds.mts 输出的 JSON（每个雪场的 WGS84 / GCJ-02 取景框）
输出：miniprogram/terrain-staging/<id>.png、<id>-sat.png（再由 upload.js 上传云存储）
     与 miniprogram/packageTrails/data/terrain.ts（云文件 ID + GCJ-02 范围）

依赖见 scripts/terrain/requirements.txt。DEM 瓦片缓存在 .cache/dem/，只需下载一次。
数据：Copernicus DEM GLO-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018,
provided under COPERNICUS by the European Union and ESA。

用法：python scripts/terrain/render.py .cache/terrain/bounds.json
"""

import json
import math
import sys
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402  (Agg 必须在 pyplot 之前选定)
import numpy as np  # noqa: E402
import tifffile  # noqa: E402
from PIL import Image  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / ".cache" / "dem"
# 暂存在小程序目录内（模拟器能读到，供 upload.js 上传云存储），但打包时忽略、不进 git
OUT_DIR = ROOT / "miniprogram" / "terrain-staging"
INDEX = ROOT / "miniprogram" / "packageTrails" / "data" / "terrain.ts"
# 云存储位置（与 upload.js 一致）
CLOUD_PREFIX = "cloud://cloud1-d4ggi2q8g371c1487.636c-cloud1-d4ggi2q8g371c1487-1537137376/terrain/"
TILE_URL = "https://copernicus-dem-30m.s3.amazonaws.com/{name}/{name}.tif"

# 出图精度：约 4 米/像素，手机 3 倍屏、缩放 15–16 时仍然锐利；单边不超过 4096 像素（真机贴图上限）
METERS_PER_PX = 4.0
MAX_SIDE_PX = 4096
MINOR_STEP_M = 50
MAJOR_STEP_M = 250
# Copernicus 是表面模型（含树冠），先做高斯平滑去掉树林颗粒感（单位：DEM 像元 ≈ 30 米）
SMOOTH_SIGMA_CELLS = 1.6
# 四周渐隐宽度（占短边比例）
FEATHER_RATIO = 0.12

STYLES = {
    # 每版只用一种墨色（阴影与线同色），输出灰度 + 透明度 PNG，体积约为彩色的一半
    "": {"line": "#3A3F47", "minor_alpha": 0.32, "major_alpha": 0.6, "shade": 0.3},
    "-sat": {"line": "#FFFFFF", "minor_alpha": 0.45, "major_alpha": 0.85, "shade": 0.0},
}


def tile_name(lat: int, lng: int) -> str:
    ns = f"N{lat:02d}" if lat >= 0 else f"S{-lat:02d}"
    ew = f"E{lng:03d}" if lng >= 0 else f"W{-lng:03d}"
    return f"Copernicus_DSM_COG_10_{ns}_00_{ew}_00_DEM"


def load_tile(lat: int, lng: int):
    """返回 (高程数组, 左上角经度, 左上角纬度, 像元经度宽, 像元纬度高)"""
    name = tile_name(lat, lng)
    path = CACHE / f"{name}.tif"
    if not path.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        print(f"  下载 {name} …", flush=True)
        urllib.request.urlretrieve(TILE_URL.format(name=name), path)
    with tifffile.TiffFile(path) as tif:
        page = tif.pages[0]
        data = page.asarray().astype(np.float32)
        scale = page.tags["ModelPixelScaleTag"].value
        tie = page.tags["ModelTiepointTag"].value
    return data, tie[3], tie[4], scale[0], scale[1]


def sample(bounds: dict, width: int, height: int) -> np.ndarray:
    """在 WGS84 经纬度等距网格上双线性取样高程（行 0 为北）"""
    lats = np.linspace(bounds["north"], bounds["south"], height)
    lngs = np.linspace(bounds["west"], bounds["east"], width)
    grid_lat, grid_lng = np.meshgrid(lats, lngs, indexing="ij")
    out = np.full((height, width), np.nan, dtype=np.float32)
    for tlat in range(math.floor(bounds["south"]), math.floor(bounds["north"]) + 1):
        for tlng in range(math.floor(bounds["west"]), math.floor(bounds["east"]) + 1):
            data, x0, y0, dx, dy = load_tile(tlat, tlng)
            inside = (grid_lat >= tlat) & (grid_lat < tlat + 1) & (grid_lng >= tlng) & (grid_lng < tlng + 1)
            col = (grid_lng[inside] - x0) / dx - 0.5
            row = (y0 - grid_lat[inside]) / dy - 0.5
            c0 = np.clip(np.floor(col).astype(int), 0, data.shape[1] - 2)
            r0 = np.clip(np.floor(row).astype(int), 0, data.shape[0] - 2)
            fc = np.clip(col - c0, 0, 1)
            fr = np.clip(row - r0, 0, 1)
            top = data[r0, c0] * (1 - fc) + data[r0, c0 + 1] * fc
            bottom = data[r0 + 1, c0] * (1 - fc) + data[r0 + 1, c0 + 1] * fc
            out[inside] = top * (1 - fr) + bottom * fr
    if np.isnan(out).any():
        raise RuntimeError("DEM 未覆盖整个取景框")
    return out


def gaussian_smooth(elev: np.ndarray, sigma_px: float) -> np.ndarray:
    """可分离高斯卷积（边缘取最近值），避免额外依赖 scipy"""
    if sigma_px <= 0:
        return elev
    radius = max(1, int(round(sigma_px * 3)))
    x = np.arange(-radius, radius + 1)
    kernel = np.exp(-(x**2) / (2 * sigma_px**2))
    kernel /= kernel.sum()
    padded = np.pad(elev, ((0, 0), (radius, radius)), mode="edge")
    rows = np.apply_along_axis(lambda r: np.convolve(r, kernel, mode="valid"), 1, padded)
    padded = np.pad(rows, ((radius, radius), (0, 0)), mode="edge")
    return np.apply_along_axis(lambda c: np.convolve(c, kernel, mode="valid"), 0, padded)


def feather_mask(height: int, width: int) -> np.ndarray:
    """中间为 1、四周平滑降到 0 的遮罩（smoothstep）"""
    band = max(1.0, FEATHER_RATIO * min(height, width))
    ys = np.minimum(np.arange(height), np.arange(height)[::-1]) / band
    xs = np.minimum(np.arange(width), np.arange(width)[::-1]) / band
    t = np.clip(np.minimum.outer(ys, xs), 0, 1)
    return t * t * (3 - 2 * t)


def hillshade(elev: np.ndarray, cell_x: float, cell_y: float, azimuth=315.0, altitude=45.0) -> np.ndarray:
    gy, gx = np.gradient(elev, cell_y, cell_x)
    slope = np.arctan(np.hypot(gx, gy))
    aspect = np.arctan2(-gx, gy)
    az = math.radians(360.0 - azimuth + 90.0)
    alt = math.radians(altitude)
    shade = np.sin(alt) * np.cos(slope) + np.cos(alt) * np.sin(slope) * np.cos(az - aspect)
    return np.clip(shade, 0, 1)


def draw(path: Path, elev: np.ndarray, shade: np.ndarray, style: dict) -> None:
    height, width = elev.shape
    dpi = 100
    scale = 2.2  # 线宽、字号按约 9 米/像素设计，4 米/像素时等比放大
    fig = plt.figure(figsize=(width / dpi, height / dpi), dpi=dpi)
    ax = fig.add_axes((0, 0, 1, 1))
    ax.set_axis_off()
    if style["shade"] > 0:
        # 只压暗背光坡（黑色 + 透明度）
        rgba = np.zeros((height, width, 4), dtype=np.float32)
        # 连续渐变（不截断），避免出现一块块平涂的阴影
        rgba[..., 3] = style["shade"] * np.clip((0.82 - shade) / 0.82, 0, 1) ** 1.3
        ax.imshow(rgba, extent=(0, width, height, 0), interpolation="bilinear")
    lo = math.floor(np.nanmin(elev) / MINOR_STEP_M) * MINOR_STEP_M
    hi = math.ceil(np.nanmax(elev) / MINOR_STEP_M) * MINOR_STEP_M
    levels = np.arange(lo, hi + MINOR_STEP_M, MINOR_STEP_M)
    minor = [lv for lv in levels if lv % MAJOR_STEP_M != 0]
    major = [lv for lv in levels if lv % MAJOR_STEP_M == 0]
    xs = np.arange(width) + 0.5
    ys = np.arange(height) + 0.5
    ax.contour(xs, ys, elev, levels=minor, colors=style["line"], linewidths=0.6 * scale, alpha=style["minor_alpha"])
    if major:
        cs = ax.contour(xs, ys, elev, levels=major, colors=style["line"], linewidths=1.1 * scale, alpha=style["major_alpha"])
        labels = ax.clabel(cs, fmt="%d", fontsize=8.5 * scale, inline=True, inline_spacing=5 * scale)
        for text in labels:
            text.set_color(style["line"])
            text.set_alpha(min(1.0, style["major_alpha"] + 0.15))
    ax.set_xlim(0, width)
    ax.set_ylim(height, 0)
    fig.savefig(path, dpi=dpi, transparent=True)
    plt.close(fig)
    img = np.asarray(Image.open(path).convert("RGBA")).astype(np.float32)
    img[..., 3] *= feather_mask(height, width)
    img[img[..., 3] < 3] = 0  # 几乎透明的像素彻底透明，否则拉远能看到一个淡淡的方框
    # 不做调色板量化：量化会让透明区带上一点颜色、阴影出现色阶
    gray = round(255 * float(np.mean(matplotlib.colors.to_rgb(style["line"]))))
    la = np.stack([np.full(img.shape[:2], gray, dtype=np.uint8), img[..., 3].clip(0, 255).astype(np.uint8)], axis=-1)
    Image.fromarray(la, "LA").save(path, optimize=True)


def render(resort_id: str, wgs: dict) -> tuple[list[Path], int]:
    mid = math.radians((wgs["north"] + wgs["south"]) / 2)
    span_x = (wgs["east"] - wgs["west"]) * 111_320 * math.cos(mid)
    span_y = (wgs["north"] - wgs["south"]) * 111_320
    fit = min(1.0, MAX_SIDE_PX / max(span_x / METERS_PER_PX, span_y / METERS_PER_PX))
    width = max(2, round(span_x / METERS_PER_PX * fit))
    height = max(2, round(span_y / METERS_PER_PX * fit))
    elev = sample(wgs, width, height)
    cell_m = span_x / width
    elev = gaussian_smooth(elev, SMOOTH_SIGMA_CELLS * 30 / cell_m)
    shade = hillshade(elev, cell_m, span_y / height)
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    paths = []
    for suffix, style in STYLES.items():
        path = OUT_DIR / f"{resort_id}{suffix}.png"
        draw(path, elev, shade, style)
        paths.append(path)
    return paths, int(np.nanmax(elev) - np.nanmin(elev))


def main() -> None:
    bounds = json.loads(Path(sys.argv[1]).read_text())
    entries = []
    for resort_id, box in bounds.items():
        print(f"{resort_id}:", flush=True)
        paths, relief = render(resort_id, box["wgs"])
        for path in paths:
            print(f"  {path.relative_to(ROOT)}  {path.stat().st_size // 1024} KB")
        print(f"  落差 {relief} m")
        g = box["gcj"]
        src = f"{CLOUD_PREFIX}{resort_id}.png"
        src_sat = f"{CLOUD_PREFIX}{resort_id}-sat.png"
        bounds_ts = f'south: {g["south"]:.6f}, west: {g["west"]:.6f}, north: {g["north"]:.6f}, east: {g["east"]:.6f}'
        # 键名加引号：雪场 id 可能带连字符（yabuli-xinti）
        entries.append(f"  '{resort_id}': {{ src: \"{src}\", srcSatellite: \"{src_sat}\", {bounds_ts} }},")
    stamp = datetime.now(timezone.utc).isoformat(timespec="seconds")
    INDEX.write_text(
        "// 自动生成，勿手改。生成：scripts/terrain/render.py（" + stamp + "）\n"
        "// 地形 © Copernicus DEM GLO-30（DLR / Airbus，经 EU 与 ESA 提供）。贴图在云存储 terrain/，范围为 GCJ-02。\n"
        "import { TerrainOverlay } from '../../models/trails';\n\n"
        "export const TERRAIN: Readonly<Record<string, TerrainOverlay>> = {\n" + "\n".join(entries) + "\n};\n"
    )
    print(f"写入 {INDEX.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
