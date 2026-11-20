/**
 * 飘雪与积雪的模拟（纯计算，不依赖小程序 API，单位：屏幕 px）。
 * 每片雪落到雪面上，就把自己的「体积」按钟形分布加到落点附近的雪堆高度上；
 * 再按休止角让过陡的地方往两边塌，雪堆于是长成自然起伏的缓坡，而不是复制出来的一排雪包。
 */

export interface Flake {
  x: number;
  y: number;
  /** 半径 */
  r: number;
  /** 下落速度 px/s */
  vy: number;
  /** 左右摆动幅度与相位 */
  sway: number;
  phase: number;
  /** 远处的雪：更小更淡，不参与堆积 */
  far: boolean;
}

export interface SnowOptions {
  width: number;
  height: number;
  /** 同时在空中的雪片数 */
  count: number;
  /** 雪堆最高（px），到了就不再长 */
  maxPile: number;
  /** 每片近处的雪落地加多少（相对半径平方的系数）；越大堆得越快 */
  depositScale: number;
  /** 随机数，测试时可注入 */
  random?: () => number;
}

/** 雪堆横向分辨率：每 COLUMN_PX 一列 */
const COLUMN_PX = 3;
/** 相邻两列最大高差（px），超过就往低处塌：越小坡越缓 */
const MAX_STEP = 1.1;

export class SnowSim {
  readonly flakes: Flake[] = [];
  readonly pile: Float32Array;
  /** 每列能堆到的最高：几条低频正弦叠加，长满后仍是起伏的雪丘而不是一块平板 */
  private readonly capacity: Float32Array;
  private readonly random: () => number;
  private time = 0;

  constructor(private readonly options: SnowOptions) {
    this.random = options.random ?? Math.random;
    this.pile = new Float32Array(Math.max(2, Math.ceil(options.width / COLUMN_PX) + 1));
    this.capacity = new Float32Array(this.pile.length);
    const waves = [1.3, 2.7, 5.1].map((freq) => ({ freq: freq + this.random() * 0.8, phase: this.random() * Math.PI * 2 }));
    for (let i = 0; i < this.capacity.length; i += 1) {
      const u = i / this.capacity.length;
      const dune = (Math.sin(u * Math.PI * 2 * waves[0].freq + waves[0].phase) * 0.5
        + Math.sin(u * Math.PI * 2 * waves[1].freq + waves[1].phase) * 0.3
        + Math.sin(u * Math.PI * 2 * waves[2].freq + waves[2].phase) * 0.2) / 2 + 0.5;
      this.capacity[i] = options.maxPile * (0.45 + 0.55 * dune);
    }
    for (let i = 0; i < options.count; i += 1) this.flakes.push(this.spawn(true));
  }

  private spawn(anywhere: boolean): Flake {
    const far = this.random() < 0.45;
    const r = far ? 0.8 + this.random() * 1.2 : 1.6 + this.random() * 2.6;
    return {
      x: this.random() * this.options.width,
      y: anywhere ? this.random() * this.options.height : -r - this.random() * 40,
      r,
      vy: (far ? 18 : 30) + this.random() * (far ? 14 : 34) + r * 4,
      sway: 6 + this.random() * 18,
      phase: this.random() * Math.PI * 2,
      far,
    };
  }

  /** 雪面在 x 处的高度（离屏幕底部） */
  surfaceAt(x: number): number {
    const i = Math.max(0, Math.min(this.pile.length - 1, x / COLUMN_PX));
    const lo = Math.floor(i);
    const hi = Math.min(this.pile.length - 1, lo + 1);
    return this.pile[lo] + (this.pile[hi] - this.pile[lo]) * (i - lo);
  }

  /** 把一片雪的体积按钟形分布加到落点附近 */
  private deposit(x: number, r: number): void {
    const amount = r * r * this.options.depositScale;
    const center = x / COLUMN_PX;
    const spread = 2 + r * 1.5;
    const from = Math.max(0, Math.floor(center - spread * 2));
    const to = Math.min(this.pile.length - 1, Math.ceil(center + spread * 2));
    for (let i = from; i <= to; i += 1) {
      const d = (i - center) / spread;
      // 越接近这一列的上限长得越慢
      const room = Math.max(0, 1 - this.pile[i] / this.capacity[i]);
      this.pile[i] = Math.min(this.capacity[i], this.pile[i] + amount * Math.exp(-d * d) * room * room);
    }
  }

  /** 按休止角坍塌：过陡就把一半高差匀给低的一侧 */
  private settle(): void {
    for (let pass = 0; pass < 2; pass += 1) {
      for (let i = 0; i < this.pile.length - 1; i += 1) {
        const diff = this.pile[i] - this.pile[i + 1];
        if (Math.abs(diff) > MAX_STEP) {
          const move = (Math.abs(diff) - MAX_STEP) / 2;
          if (diff > 0) { this.pile[i] -= move; this.pile[i + 1] += move; } else { this.pile[i] += move; this.pile[i + 1] -= move; }
        }
      }
    }
  }

  step(dt: number): void {
    const t = Math.min(dt, 0.05);
    this.time += t;
    const { width, height } = this.options;
    for (let k = 0; k < this.flakes.length; k += 1) {
      const f = this.flakes[k];
      f.y += f.vy * t;
      const x = f.x + Math.sin(this.time * 0.9 + f.phase) * f.sway;
      if (f.far) {
        if (f.y - f.r > height) this.flakes[k] = this.spawn(false);
        continue;
      }
      if (f.y + f.r >= height - this.surfaceAt(x)) {
        this.deposit(Math.max(0, Math.min(width, x)), f.r);
        this.flakes[k] = this.spawn(false);
      }
    }
    this.settle();
  }

  /** 绘制时的水平位置（带摆动） */
  drawX(f: Flake): number {
    return f.x + Math.sin(this.time * 0.9 + f.phase) * f.sway;
  }

  columnPx(): number {
    return COLUMN_PX;
  }

  maxHeight(): number {
    let max = 0;
    for (let i = 0; i < this.pile.length; i += 1) max = Math.max(max, this.pile[i]);
    return max;
  }
}
