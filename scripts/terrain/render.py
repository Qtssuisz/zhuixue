"""
把 Copernicus DEM（30 米）渲染成雪道图底下的半透明地形图：山体阴影 + 等高线（50 米一条，250 米加粗并标注海拔）。

输入：scripts/terrain/bounds.mts 输出的 JSON（每个雪场的 WGS84 / GCJ-02 取景框）
输出：miniprogram/packageTrails/terrain/<id>.png 与 miniprogram/packageTrails/data/terrain.ts（贴图路径 + GCJ-02 范围）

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
OUT_DIR = ROOT / "miniprogram" / "packageTrails" / "terrain"
INDEX = ROOT / "miniprogram" / "packageTrails" / "data" / "terrain.ts"
TILE_URL = "https://copernicus-dem-30m.s3.amazonaws.com/{name}/{name}.tif"

# 出图宽度（px）：雪道图常用缩放 14–16，约 2 倍 DEM 分辨率，等高线足够平滑
OUT_WIDTH = 1100
MINOR_STEP_M = 50
MAJOR_STEP_M = 250
CONTOUR_COLOR = "#7A4A1E"
MAX_COLORS = 96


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


def hillshade(elev: np.ndarray, cell_x: float, cell_y: float, azimuth=315.0, altitude=45.0) -> np.ndarray:
    gy, gx = np.gradient(elev, cell_y, cell_x)
    slope = np.arctan(np.hypot(gx, gy))
    aspect = np.arctan2(-gx, gy)
    az = math.radians(360.0 - azimuth + 90.0)
    alt = math.radians(altitude)
    shade = np.sin(alt) * np.cos(slope) + np.cos(alt) * np.sin(slope) * np.cos(az - aspect)
    return np.clip(shade, 0, 1)


def render(resort_id: str, wgs: dict) -> tuple[Path, int]:
    mid = math.radians((wgs["north"] + wgs["south"]) / 2)
    span_x = (wgs["east"] - wgs["west"]) * 111_320 * math.cos(mid)
    span_y = (wgs["north"] - wgs["south"]) * 111_320
    width = OUT_WIDTH
    height = max(2, round(width * span_y / span_x))
    elev = sample(wgs, width, height)
    shade = hillshade(elev, span_x / width, span_y / height)

    # 阴影只压暗背光坡（黑色 + 透明度），在标准底图和卫星图上都适用
    rgba = np.zeros((height, width, 4), dtype=np.float32)
    rgba[..., 3] = np.clip((0.72 - shade) * 0.85, 0, 0.42)

    dpi = 100
    fig = plt.figure(figsize=(width / dpi, height / dpi), dpi=dpi)
    ax = fig.add_axes((0, 0, 1, 1))
    ax.set_axis_off()
    ax.imshow(rgba, extent=(0, width, height, 0), interpolation="bilinear")
    lo = math.floor(np.nanmin(elev) / MINOR_STEP_M) * MINOR_STEP_M
    hi = math.ceil(np.nanmax(elev) / MINOR_STEP_M) * MINOR_STEP_M
    levels = np.arange(lo, hi + MINOR_STEP_M, MINOR_STEP_M)
    minor = [lv for lv in levels if lv % MAJOR_STEP_M != 0]
    major = [lv for lv in levels if lv % MAJOR_STEP_M == 0]
    xs = np.arange(width) + 0.5
    ys = np.arange(height) + 0.5
    ax.contour(xs, ys, elev, levels=minor, colors=CONTOUR_COLOR, linewidths=0.7, alpha=0.5)
    if major:
        cs = ax.contour(xs, ys, elev, levels=major, colors=CONTOUR_COLOR, linewidths=1.4, alpha=0.85)
        labels = ax.clabel(cs, fmt="%d", fontsize=10, inline=True, inline_spacing=4)
        for text in labels:
            text.set_color(CONTOUR_COLOR)
            text.set_fontweight("bold")
    ax.set_xlim(0, width)
    ax.set_ylim(height, 0)

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    path = OUT_DIR / f"{resort_id}.png"
    fig.savefig(path, dpi=dpi, transparent=True)
    plt.close(fig)
    # 调色板压缩：保留透明度，体积约降到 1/4
    Image.open(path).convert("RGBA").quantize(colors=MAX_COLORS, method=Image.Quantize.FASTOCTREE).save(path, optimize=True)
    return path, int(np.nanmax(elev) - np.nanmin(elev))


def main() -> None:
    bounds = json.loads(Path(sys.argv[1]).read_text())
    entries = []
    for resort_id, box in bounds.items():
        print(f"{resort_id}:", flush=True)
        path, relief = render(resort_id, box["wgs"])
        print(f"  {path.relative_to(ROOT)}  {path.stat().st_size // 1024} KB  落差 {relief} m")
        g = box["gcj"]
        entries.append(
            f'  {resort_id}: {{ src: "/packageTrails/terrain/{resort_id}.png", '
            f'south: {g["south"]:.6f}, west: {g["west"]:.6f}, north: {g["north"]:.6f}, east: {g["east"]:.6f} }},'
        )
    stamp = datetime.now(timezone.utc).isoformat(timespec="seconds")
    INDEX.write_text(
        "// 自动生成，勿手改。生成：scripts/terrain/render.py（" + stamp + "）\n"
        "// 地形 © Copernicus DEM GLO-30（DLR / Airbus，经 EU 与 ESA 提供）。范围为 GCJ-02。\n"
        "import { TerrainOverlay } from '../../models/trails';\n\n"
        "export const TERRAIN: Readonly<Record<string, TerrainOverlay>> = {\n" + "\n".join(entries) + "\n};\n"
    )
    print(f"写入 {INDEX.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
