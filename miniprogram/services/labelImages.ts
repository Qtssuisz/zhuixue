/**
 * 雪道 / 缆车名称贴图：在离屏画布上画「彩色文字 + 白色描边」，导出为临时图片供 marker 使用。
 * 沿线排字时每个字一张图（同字同色复用），雪道面的名字整条一张。
 * map 组件的 label 不能旋转，也没有文字描边，所以用图片 marker（可 rotate）来做 Slopes 那种沿线文字。
 * 同一文字 + 颜色只画一次，整个小程序运行期间复用。
 */
export interface LabelImage {
  path: string;
  /** 显示尺寸（px，含描边留白） */
  width: number;
  height: number;
  /** 文字本身的宽度（px），沿线排字时用作字距 */
  textWidth: number;
}

const FONT_PX = 11;
const HALO_PX = 3;
const FONT_FAMILY = '"PingFang SC", "Helvetica Neue", sans-serif';
const cache = new Map<string, Promise<LabelImage>>();

function pixelRatio(): number {
  try {
    return Math.min(3, Math.max(1, wx.getWindowInfo().pixelRatio));
  } catch {
    return 2;
  }
}

function draw(text: string, color: string): Promise<LabelImage> {
  const ratio = pixelRatio();
  const font = `600 ${FONT_PX * ratio}px ${FONT_FAMILY}`;
  const probe = wx.createOffscreenCanvas({ type: '2d', width: 1, height: 1 });
  const probeCtx = probe.getContext('2d');
  probeCtx.font = font;
  const textWidth = probeCtx.measureText(text).width / ratio;
  const width = Math.ceil(textWidth + HALO_PX * 2 + 2);
  const height = Math.ceil(FONT_PX * 1.4 + HALO_PX * 2);
  const canvas = wx.createOffscreenCanvas({ type: '2d', width: width * ratio, height: height * ratio });
  const ctx = canvas.getContext('2d');
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = HALO_PX * 2 * ratio;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  const x = (width * ratio) / 2;
  const y = (height * ratio) / 2;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  return new Promise((resolve, reject) => {
    wx.canvasToTempFilePath({
      canvas,
      success: (res) => resolve({ path: res.tempFilePath, width, height, textWidth }),
      fail: (err) => reject(new Error(err.errMsg)),
    });
  });
}

export function labelImage(text: string, color: string): Promise<LabelImage> {
  const key = `${color}|${text}`;
  let pending = cache.get(key);
  if (!pending) {
    pending = draw(text, color);
    // 失败不缓存，下次再试
    pending.catch(() => cache.delete(key));
    cache.set(key, pending);
  }
  return pending;
}
