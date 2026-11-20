import { SnowSim } from '../../utils/snowSim';

/**
 * 追 POW 的飘雪与积雪：一张满屏透明画布，雪花真的落下来，落到底就堆在落点上（见 utils/snowSim）。
 * 页面隐藏时暂停，关掉开关时停止并清空。
 */
const FRAME_MS = 1000 / 30;

type Canvas = WechatMiniprogram.Canvas;
type Ctx = WechatMiniprogram.CanvasRenderingContext.CanvasRenderingContext2D;

interface Running {
  canvas: Canvas;
  ctx: Ctx;
  sim: SnowSim;
  width: number;
  height: number;
  frame: number;
  last: number;
  paused: boolean;
}

let running: Running | null = null;

function drawPile(r: Running): void {
  const { ctx, sim, width, height } = r;
  const step = sim.columnPx();
  const y = (i: number) => height - sim.pile[i];
  ctx.beginPath();
  ctx.moveTo(0, height);
  ctx.lineTo(0, y(0));
  // 过相邻两列中点画二次曲线，雪面圆润
  for (let i = 1; i < sim.pile.length - 1; i += 1) {
    ctx.quadraticCurveTo(i * step, y(i), (i + 0.5) * step, (y(i) + y(i + 1)) / 2);
  }
  ctx.lineTo(width, y(sim.pile.length - 1));
  ctx.lineTo(width, height);
  ctx.closePath();
  const top = height - sim.maxHeight() - 2;
  const fill = ctx.createLinearGradient(0, top, 0, height);
  fill.addColorStop(0, '#FFFFFF');
  fill.addColorStop(1, '#E8EFF9');
  ctx.save();
  ctx.shadowColor = 'rgba(90, 130, 190, 0.35)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = -1;
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
}

function drawFlakes(r: Running): void {
  const { ctx, sim } = r;
  for (const f of sim.flakes) {
    ctx.globalAlpha = f.far ? 0.55 : 0.95;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(sim.drawX(f), f.y, f.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function tick(): void {
  const r = running;
  if (!r || r.paused) return;
  const now = Date.now();
  if (now - r.last >= FRAME_MS) {
    r.sim.step((now - r.last) / 1000);
    r.last = now;
    r.ctx.clearRect(0, 0, r.width, r.height);
    drawFlakes(r);
    drawPile(r);
  }
  r.frame = r.canvas.requestAnimationFrame(tick);
}

function stop(): void {
  if (running) running.canvas.cancelAnimationFrame(running.frame);
  running = null;
}

Component({
  properties: {
    active: { type: Boolean, value: false },
  },
  observers: {
    active(on: boolean) {
      if (on) wx.nextTick(() => this.start());
      else stop();
    },
  },
  lifetimes: {
    detached() {
      stop();
    },
  },
  pageLifetimes: {
    show() {
      if (running && running.paused) {
        running.paused = false;
        running.last = Date.now();
        tick();
      }
    },
    hide() {
      if (running) running.paused = true;
    },
  },
  methods: {
    start() {
      stop();
      this.createSelectorQuery().select('#snow').fields({ node: true, size: true }).exec((res) => {
        const node = res && res[0];
        if (!node || !node.node || !this.data.active) return;
        const canvas = node.node as Canvas;
        const width = node.width as number;
        const height = node.height as number;
        let dpr = 2;
        try {
          dpr = Math.min(3, wx.getWindowInfo().pixelRatio);
        } catch {
          // 拿不到像素比就按 2 倍画
        }
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        const ctx = canvas.getContext('2d');
        ctx.scale(dpr, dpr);
        running = {
          canvas, ctx, width, height, frame: 0, last: Date.now(), paused: false,
          // 雪堆最高约 44px，半分钟左右长出明显的雪丘，之后越来越慢
          sim: new SnowSim({ width, height, count: 70, maxPile: 44, depositScale: 0.6 }),
        };
        tick();
      });
    },
  },
});
