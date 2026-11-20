import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ConditionsStore, handleConditions, HandlerDeps, StoredConditions } from '../server/conditions/handler';
import { fromDocument } from '../server/conditions/store';
import { parseAdminList, parseUpdate, ValidationError } from '../server/conditions/validate';

const validUpdate = {
  resortId: 'wanlong',
  snowDepthCm: 85,
  snowfall24hCm: 3.25,
  lifts: [{ id: 'wanlong-lift-0', name: ' 龙脊快线 ', status: 'open' }],
  trails: [{ id: 'wanlong-trail-0', name: '龙脊', difficulty: 'advanced', status: 'hold' }],
  baseUpdatedAt: null,
};

function memoryStore(initial: StoredConditions[] = []) {
  const docs = new Map(initial.map((doc) => [doc.resortId, doc]));
  const store: ConditionsStore = {
    list: async () => [...docs.values()],
    find: async (id) => docs.get(id) ?? null,
    save: async (doc) => { docs.set(doc.resortId, doc); },
  };
  return { store, docs };
}

function deps(store: ConditionsStore, openid = 'admin-openid'): HandlerDeps {
  return { store, openid, admins: new Set(['admin-openid']), now: () => new Date('2026-11-20T06:00:00Z') };
}

describe('parseUpdate', () => {
  it('accepts a valid update, trims names, rounds to one decimal', () => {
    const parsed = parseUpdate(validUpdate);
    assert.equal(parsed.lifts[0].name, '龙脊快线');
    assert.equal(parsed.snowfall24hCm, 3.3);
  });
  it('rejects bad values with a path', () => {
    const cases: [Record<string, unknown>, RegExp][] = [
      [{ resortId: '../etc' }, /resortId/],
      [{ snowDepthCm: -1 }, /snowDepthCm/],
      [{ snowfall24hCm: 301 }, /snowfall24hCm/],
      [{ lifts: [{ id: 'a', name: 'x', status: 'running' }] }, /lifts\[0\]\.status/],
      [{ trails: [{ id: 'a', name: 'x', difficulty: 'easy', status: 'open' }] }, /difficulty/],
      [{ lifts: [{ id: 'a', name: 'x', status: 'open' }, { id: 'a', name: 'y', status: 'open' }] }, /duplicate/],
      [{ lifts: [{ id: 'a', name: '', status: 'open' }] }, /name/],
      [{ baseUpdatedAt: 'yesterday' }, /baseUpdatedAt/],
    ];
    for (const [patch, pattern] of cases) {
      assert.throws(() => parseUpdate({ ...validUpdate, ...patch }), (e: unknown) => e instanceof ValidationError && pattern.test(e.message));
    }
  });
});

describe('parseAdminList', () => {
  it('splits, trims and drops empties', () => {
    assert.deepEqual([...parseAdminList(' a , b,,')], ['a', 'b']);
    assert.equal(parseAdminList(undefined).size, 0);
  });
});

describe('handleConditions', () => {
  it('list is public and hides updatedBy', async () => {
    const { store } = memoryStore([{ ...parseUpdate(validUpdate), updatedAt: '2026-11-20T00:00:00.000Z', updatedBy: 'secret' }]);
    const response = await handleConditions({ action: 'list' }, deps(store, ''));
    assert.ok(response.ok && response.action === 'list');
    assert.equal('updatedBy' in response.items[0], false);
  });

  it('whoami reports admin status', async () => {
    const { store } = memoryStore();
    assert.deepEqual(await handleConditions({ action: 'whoami' }, deps(store, 'someone')), { action: 'whoami', ok: true, openid: 'someone', isAdmin: false });
  });

  it('rejects updates from non-admins and empty openid', async () => {
    const { store, docs } = memoryStore();
    for (const openid of ['someone', '']) {
      const response = await handleConditions({ action: 'update', update: validUpdate }, deps(store, openid));
      assert.deepEqual(response.ok === false && response.code, 'forbidden');
    }
    assert.equal(docs.size, 0);
  });

  it('creates when base is null, then rejects a stale base', async () => {
    const { store, docs } = memoryStore();
    const created = await handleConditions({ action: 'update', update: validUpdate }, deps(store));
    assert.ok(created.ok && created.action === 'update');
    assert.equal(docs.get('wanlong')?.updatedBy, 'admin-openid');

    const stale = await handleConditions({ action: 'update', update: { ...validUpdate, snowDepthCm: 1 } }, deps(store));
    assert.deepEqual(stale.ok === false && stale.code, 'conflict');
    assert.equal(docs.get('wanlong')?.snowDepthCm, 85);

    const fresh = await handleConditions({ action: 'update', update: { ...validUpdate, snowDepthCm: 90, baseUpdatedAt: created.item.updatedAt } }, deps(store));
    assert.ok(fresh.ok);
    assert.equal(docs.get('wanlong')?.snowDepthCm, 90);
  });

  it('returns invalid for malformed events instead of throwing', async () => {
    const { store } = memoryStore();
    const response = await handleConditions({ action: 'drop' }, deps(store));
    assert.deepEqual(response.ok === false && response.code, 'invalid');
  });
});

describe('fromDocument', () => {
  it('maps _id to resortId and validates fields', () => {
    const doc = fromDocument({ _id: 'wanlong', ...validUpdate, updatedAt: '2026-11-20T00:00:00.000Z', updatedBy: 'x' });
    assert.equal(doc.resortId, 'wanlong');
  });
  it('throws on corrupted documents', () => {
    assert.throws(() => fromDocument({ _id: 'wanlong', ...validUpdate, updatedAt: '2026-11-20T00:00:00.000Z' }), /updatedBy/);
    assert.throws(() => fromDocument({ _id: 'wanlong', ...validUpdate, snowDepthCm: 'deep', updatedAt: 'x', updatedBy: 'x' }), ValidationError);
  });
});
