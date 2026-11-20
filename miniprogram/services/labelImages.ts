/**
 * 雪道 / 缆车名称贴图：在离屏画布上画「彩色文字 + 白色描边」，导出为临时图片供 marker 使用。
 * 沿线的名字按方向切成若干直段，每段一张图（字间距画进图里），由 marker 的 rotate 摆到线上。
 * 同一段文字 + 颜色只画一次，整个小程序运行期间复用。
 */
export interface LabelImage {
  path: string;
  /** 显示尺寸（px，含描边留白） */
  width: number;
  height: number;
  /** 锚点横向位置（0–1）：首字中心与末字中心的中点，和排版时的定位点一致 */
  anchorX: number;
}

const FONT_PX = 10;
const HALO_PX = 3;
const FONT_FAMILY = '"PingFang SC", "Helvetica Neue", sans-serif';
const cache = new Map<string, Promise<LabelImage>>();
const widths = new Map<string, number>();

function pixelRatio(): number {
  try {
    return Math.min(3, Math.max(1, wx.getWindowInfo().pixelRatio));
  } catch {
    return 2;
  }
}

const fontAt = (ratio: number) => `600 ${FONT_PX * ratio}px ${FONT_FAMILY}`;
let probe: WechatMiniprogram.OffscreenCanvas | null = null;

/** 文字宽度（px，不含描边），排版用；同步、带缓存，不生成图片 */
export function measureText(text: string): number {
  const hit = widths.get(text);
  if (hit !== undefined) return hit;
  probe = probe ?? wx.createOffscreenCanvas({ type: '2d', width: 1, height: 1 });
  const ctx = probe.getContext('2d');
  ctx.font = fontAt(1);
  const width = ctx.measureText(text).width;
  widths.set(text, width);
  return width;
}

function draw(chars: readonly string[], color: string, spacing: number): Promise<LabelImage> {
  const ratio = pixelRatio();
  const advances = chars.map((c) => measureText(c) + spacing);
  const textWidth = advances.reduce((a, b) => a + b, 0);
  const width = Math.ceil(textWidth + HALO_PX * 2 + 2);
  const height = Math.ceil(FONT_PX * 1.4 + HALO_PX * 2);
  const canvas = wx.createOffscreenCanvas({ type: '2d', width: width * ratio, height: height * ratio });
  const ctx = canvas.getContext('2d');
  ctx.font = fontAt(ratio);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = HALO_PX * 2 * ratio;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.fillStyle = color;
  const left = (width - textWidth) / 2;
  const centers: number[] = [];
  let x = left;
  advances.forEach((advance) => {
    centers.push(x + advance / 2);
    x += advance;
  });
  const y = (height * ratio) / 2;
  centers.forEach((cx, i) => ctx.strokeText(chars[i], cx * ratio, y));
  centers.forEach((cx, i) => ctx.fillText(chars[i], cx * ratio, y));
  const anchorX = (centers[0] + centers[centers.length - 1]) / 2 / width;
  return new Promise((resolve, reject) => {
    wx.canvasToTempFilePath({
      canvas,
      success: (res) => resolve({ path: res.tempFilePath, width, height, anchorX }),
      fail: (err) => reject(new Error(err.errMsg)),
    });
  });
}

/** 一段文字（逐字给出，字间距 spacing px）的贴图 */
export function labelImage(chars: readonly string[], color: string, spacing: number): Promise<LabelImage> {
  const key = `${color}|${spacing}|${chars.join('\u0001')}`;
  let pending = cache.get(key);
  if (!pending) {
    pending = draw(chars, color, spacing);
    // 失败不缓存，下次再试
    pending.catch(() => cache.delete(key));
    cache.set(key, pending);
  }
  return pending;
}
