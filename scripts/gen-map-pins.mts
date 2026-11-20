/**
 * 雪场地图的图钉：按降雪色阶（utils/snowCells.ts 的 SNOW_BINS.dot）各出一张 PNG（3 倍图）。
 * 生成：node scripts/gen-map-pins.mts → miniprogram/assets/pin-0.png … pin-6.png（无雪 … 30cm+）
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { Resvg } from '@resvg/resvg-js';

const root = new URL('../', import.meta.url);
const src = readFileSync(new URL('miniprogram/utils/snowCells.ts', root), 'utf8');
const dots = [...src.matchAll(/dot: '(#[0-9A-F]{6})'/gi)].map((m) => m[1]);
if (dots.length !== 7) throw new Error(`expected 7 snow bins, got ${dots.length}`);

/** 图钉 24×32：圆头 + 尖尾，白描边，底部一小团阴影，头里一个白点 */
const pin = (color: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="32" viewBox="0 0 24 32">
  <defs>
    <radialGradient id="shadow" cx="12" cy="30.2" r="5" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#0F1A2A" stop-opacity="0.28"/>
      <stop offset="1" stop-color="#0F1A2A" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.22"/>
      <stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <ellipse cx="12" cy="30.2" rx="5" ry="1.6" fill="url(#shadow)"/>
  <path d="M12 30 C12 30 3 19.6 3 11.6 A9 9 0 0 1 21 11.6 C21 19.6 12 30 12 30 Z" fill="${color}" stroke="#FFFFFF" stroke-width="1.8" stroke-linejoin="round"/>
  <path d="M12 30 C12 30 3 19.6 3 11.6 A9 9 0 0 1 21 11.6 C21 19.6 12 30 12 30 Z" fill="url(#shade)"/>
  <circle cx="12" cy="11.6" r="3.6" fill="#FFFFFF"/>
</svg>`;

dots.forEach((color, i) => {
  const png = new Resvg(pin(color), { fitTo: { mode: 'zoom', value: 3 } }).render().asPng();
  writeFileSync(new URL(`miniprogram/assets/pin-${i}.png`, root), png);
});
console.log(`pins: ${dots.length}`);
