"""
雪道 / 缆车的地形统计：垂直落差、最陡坡度、平均坡度、长度和海拔剖面（对齐 Slopes 的雪道卡片）。

输入：scripts/terrain/trail-points.mts 输出的 WGS84 坐标；DEM 用 render.py 同一份 Copernicus GLO-30 缓存。
输出：miniprogram/packageTrails/data/trailStats.ts

精度说明：30 米网格的地表模型（含树冠），沿线每 15 米取样、3 点滑动平均后计算；
最陡坡度取连续 45 米窗口的最大值，避免单点噪声算出离谱的陡坡。
用法：python scripts/terrain/trail_stats.py .cache/terrain/trail-wgs.json
"""

import json
import math
import sys
from datetime import datetime, timezone
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from render import load_tile  # noqa: E402  复用 DEM 下载与缓存

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "miniprogram" / "packageTrails" / "data" / "trailStats.ts"
STEP_M = 15.0
WINDOW_STEPS = 3  # 45 米
PROFILE_POINTS = 24
M_PER_DEG = 111_320.0

_tiles: dict = {}


def elevation(lat: float, lng: float) -> float:
    key = (math.floor(lat), math.floor(lng))
    if key not in _tiles:
        _tiles[key] = load_tile(*key)
    data, x0, y0, dx, dy = _tiles[key]
    col = (lng - x0) / dx - 0.5
    row = (y0 - lat) / dy - 0.5
    c0 = min(max(int(math.floor(col)), 0), data.shape[1] - 2)
    r0 = min(max(int(math.floor(row)), 0), data.shape[0] - 2)
    fc = min(max(col - c0, 0.0), 1.0)
    fr = min(max(row - r0, 0.0), 1.0)
    top = data[r0, c0] * (1 - fc) + data[r0, c0 + 1] * fc
    bottom = data[r0 + 1, c0] * (1 - fc) + data[r0 + 1, c0 + 1] * fc
    return float(top * (1 - fr) + bottom * fr)


def resample(points: list) -> tuple[list, float]:
    """按 STEP_M 等距重采样折线，返回 (经纬度列表, 总长米)"""
    lat0 = points[0][0]
    cos = math.cos(math.radians(lat0))
    xy = [((p[1] - points[0][1]) * M_PER_DEG * cos, (p[0] - lat0) * M_PER_DEG) for p in points]
    seg = [math.dist(xy[i - 1], xy[i]) for i in range(1, len(xy))]
    total = sum(seg)
    if total < STEP_M:
        return [points[0], points[-1]], total
    out = []
    n = int(total // STEP_M)
    targets = [i * STEP_M for i in range(n + 1)] + ([total] if total % STEP_M > 1 else [])
    walked, i = 0.0, 0
    for t in targets:
        while i < len(seg) - 1 and walked + seg[i] < t:
            walked += seg[i]
            i += 1
        f = 0.0 if seg[i] == 0 else min(max((t - walked) / seg[i], 0.0), 1.0)
        a, b = points[i], points[i + 1]
        out.append((a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f))
    return out, total


def stats(points: list, downhill: bool) -> dict | None:
    samples, length = resample(points)
    if len(samples) < 2 or length < 20:
        return None
    elev = np.array([elevation(lat, lng) for lat, lng in samples])
    if len(elev) >= 3:
        kernel = np.ones(3) / 3
        elev = np.concatenate([[elev[0]], np.convolve(elev, kernel, mode="valid"), [elev[-1]]])
    # 雪道按下坡展示、缆车按上行展示；OSM 偶尔画反，按两端海拔纠正方向
    reversed_ = bool((downhill and elev[0] < elev[-1]) or (not downhill and elev[0] > elev[-1]))
    if reversed_:
        elev = elev[::-1]
    drop = abs(float(elev[0] - elev[-1]))
    step = length / (len(elev) - 1)
    if len(elev) > WINDOW_STEPS:
        rises = np.abs(elev[WINDOW_STEPS:] - elev[:-WINDOW_STEPS]) / (step * WINDOW_STEPS)
        max_deg = math.degrees(math.atan(float(rises.max())))
    else:
        max_deg = math.degrees(math.atan(drop / length))
    idx = np.linspace(0, len(elev) - 1, PROFILE_POINTS)
    profile = np.interp(idx, np.arange(len(elev)), elev)
    return {
        "lengthM": round(length),
        "dropM": round(drop),
        "maxDeg": round(max_deg),
        "avgDeg": round(math.degrees(math.atan(drop / length))),
        "topM": round(float(max(elev[0], elev[-1]))),
        "bottomM": round(float(min(elev[0], elev[-1]))),
        "profile": [round(float(v)) for v in profile],
        "reversed": reversed_,
    }


def main() -> None:
    data = json.loads(Path(sys.argv[1]).read_text())
    out: dict = {}
    count = 0
    for resort_id, t in data.items():
        entry = {"pistes": {}, "lifts": {}}
        for p in t["pistes"]:
            s = stats(p["points"], downhill=True)
            if s:
                entry["pistes"][str(p["id"])] = s
                count += 1
        for lift in t["lifts"]:
            s = stats(lift["points"], downhill=False)
            if s:
                entry["lifts"][str(lift["id"])] = s
                count += 1
        out[resort_id] = entry
        print(f"{resort_id}: {len(entry['pistes'])} pistes, {len(entry['lifts'])} lifts", flush=True)
    stamp = datetime.now(timezone.utc).isoformat(timespec="seconds")
    OUT.write_text(
        "// 自动生成，勿手改。生成：scripts/terrain/trail_stats.py（" + stamp + "）\n"
        "// 由 Copernicus DEM GLO-30（30 米地表模型）估算；profile 为沿线等距 24 点海拔（米），雪道自上而下、缆车自下而上。\n"
        "import { TrailStats } from '../../models/trails';\n\n"
        "export const TRAIL_STATS: Readonly<Record<string, { pistes: Readonly<Record<string, TrailStats>>; lifts: Readonly<Record<string, TrailStats>> }>> = "
        + json.dumps(out, ensure_ascii=False, separators=(",", ":"))
        + ";\n"
    )
    print(f"{count} features → {OUT.relative_to(ROOT)} ({OUT.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
