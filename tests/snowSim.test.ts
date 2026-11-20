import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SnowSim } from '../miniprogram/utils/snowSim';

/** 可复现的伪随机数 */
function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const run = (seconds: number, seed = 1) => {
  const sim = new SnowSim({ width: 375, height: 700, count: 60, maxPile: 40, depositScale: 0.5, random: seeded(seed) });
  for (let t = 0; t < seconds; t += 1 / 30) sim.step(1 / 30);
  return sim;
};

describe('snow simulation', () => {
  it('builds a pile that grows over time and never passes the cap', () => {
    const early = run(5).maxHeight();
    const later = run(60).maxHeight();
    assert.ok(early > 0 && later > early, `${early} → ${later}`);
    assert.ok(later <= 40 + 1e-6);
  });

  it('keeps slopes gentle (angle of repose) and the surface uneven, not flat', () => {
    const sim = run(40, 7);
    let steepest = 0;
    for (let i = 0; i < sim.pile.length - 1; i += 1) steepest = Math.max(steepest, Math.abs(sim.pile[i] - sim.pile[i + 1]));
    assert.ok(steepest <= 1.1 + 0.6, `steepest step ${steepest}`);
    const values = Array.from(sim.pile);
    const spread = Math.max(...values) - Math.min(...values);
    assert.ok(spread > 1, `surface spread ${spread}`);
  });

  it('respawns flakes so the sky never empties', () => {
    const sim = run(30, 3);
    assert.equal(sim.flakes.length, 60);
    assert.ok(sim.flakes.every((f) => f.y < 700 + 10));
  });
});
