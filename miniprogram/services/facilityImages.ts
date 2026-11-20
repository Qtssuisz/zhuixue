import { FacilityKind } from '../models/trails';
import { FACILITY_KINDS } from '../utils/resortFacilities';

/**
 * 设施图标：一排彩色小方块（✚ 餐 厕 …），白边，离屏画布绘制后导出临时图片给 marker 用。
 * 同一组合只画一次。
 */
export interface FacilityImage {
  path: string;
  width: number;
  height: number;
}

const BOX = 18;
const GAP = 2;
const PAD = 2;
const cache = new Map<string, Promise<FacilityImage>>();

function ratio(): number {
  try {
    return Math.min(3, Math.max(1, wx.getWindowInfo().pixelRatio));
  } catch {
    return 2;
  }
}

function draw(kinds: readonly FacilityKind[]): Promise<FacilityImage> {
  const r = ratio();
  const width = PAD * 2 + kinds.length * BOX + (kinds.length - 1) * GAP;
  const height = PAD * 2 + BOX;
  const canvas = wx.createOffscreenCanvas({ type: '2d', width: width * r, height: height * r });
  const ctx = canvas.getContext('2d');
  ctx.scale(r, r);
  // 白色底板，让图标在卫星图上也清楚
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(0, 0, width, height, 5);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  kinds.forEach((kind, i) => {
    const meta = FACILITY_KINDS[kind];
    const x = PAD + i * (BOX + GAP);
    ctx.fillStyle = meta.color;
    ctx.beginPath();
    ctx.roundRect(x, PAD, BOX, BOX, 4);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `600 ${kind === 'aid' ? 13 : 11}px "PingFang SC", sans-serif`;
    ctx.fillText(meta.glyph, x + BOX / 2, PAD + BOX / 2 + 0.5);
  });
  return new Promise((resolve, reject) => {
    wx.canvasToTempFilePath({
      canvas,
      success: (res) => resolve({ path: res.tempFilePath, width, height }),
      fail: (err) => reject(new Error(err.errMsg)),
    });
  });
}

export function facilityImage(kinds: readonly FacilityKind[]): Promise<FacilityImage> {
  const key = kinds.join(',');
  let pending = cache.get(key);
  if (!pending) {
    pending = draw(kinds);
    pending.catch(() => cache.delete(key));
    cache.set(key, pending);
  }
  return pending;
}
