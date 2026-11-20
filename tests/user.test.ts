import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { FollowsStore, handleUser, StoredFollows } from '../server/user/handler';
import { fromDocument } from '../server/user/store';
import { MAX_FOLLOWS, parseResortIds } from '../server/user/validate';

function memoryStore() {
  const docs = new Map<string, StoredFollows>();
  const store: FollowsStore = { get: async (id) => docs.get(id) ?? null, set: async (id, f) => { docs.set(id, f); } };
  return { store, docs };
}
const now = () => new Date('2026-11-20T08:00:00Z');

describe('parseResortIds', () => {
  it('dedupes keeping first order', () => {
    assert.deepEqual(parseResortIds(['beidahu', 'wanlong', 'beidahu']), ['beidahu', 'wanlong']);
  });
  it('rejects bad ids, non-arrays and too many', () => {
    assert.throws(() => parseResortIds('wanlong'));
    assert.throws(() => parseResortIds(['../x']));
    assert.throws(() => parseResortIds([1]));
    assert.throws(() => parseResortIds(Array.from({ length: MAX_FOLLOWS + 1 }, (_, i) => `r${i}`)));
  });
});

describe('handleUser', () => {
  it('returns an empty list for new users and saves per openid', async () => {
    const { store, docs } = memoryStore();
    assert.deepEqual(await handleUser({ action: 'getFollows' }, { store, openid: 'alice', now }), { ok: true, resortIds: [], updatedAt: null });
    await handleUser({ action: 'setFollows', resortIds: ['wanlong', 'hemu'] }, { store, openid: 'alice', now });
    assert.deepEqual(docs.get('alice')?.resortIds, ['wanlong', 'hemu']);
    const bob = await handleUser({ action: 'getFollows' }, { store, openid: 'bob', now });
    assert.deepEqual(bob.ok && bob.resortIds, []);
  });

  it('rejects missing identity and invalid payloads without writing', async () => {
    const { store, docs } = memoryStore();
    const anon = await handleUser({ action: 'getFollows' }, { store, openid: '', now });
    assert.equal(anon.ok === false && anon.code, 'unauthenticated');
    const bad = await handleUser({ action: 'setFollows', resortIds: ['Bad Id'] }, { store, openid: 'alice', now });
    assert.equal(bad.ok === false && bad.code, 'invalid');
    const unknown = await handleUser({ action: 'dropAll' }, { store, openid: 'alice', now });
    assert.equal(unknown.ok === false && unknown.code, 'invalid');
    assert.equal(docs.size, 0);
  });
});

describe('user store fromDocument', () => {
  it('validates stored data', () => {
    assert.deepEqual(fromDocument({ _id: 'alice', resortIds: ['wanlong'], updatedAt: 'x' }).resortIds, ['wanlong']);
    assert.throws(() => fromDocument({ _id: 'alice', resortIds: ['wanlong'] }));
    assert.throws(() => fromDocument({ _id: 'alice', resortIds: [42], updatedAt: 'x' }));
  });
});

describe('followStore', () => {
  async function setup(remote: string[] | Error, local: string[] | null = null) {
    const { createFollowStore } = await import('../miniprogram/services/followStore');
    let stored = local;
    const saved: string[][] = [];
    let failSave = false;
    const store = createFollowStore(
      {
        fetch: async () => { if (remote instanceof Error) throw remote; return remote; },
        save: async (ids) => { if (failSave) throw new Error('offline'); saved.push(ids); },
      },
      { read: () => stored, write: (ids) => { stored = ids; } },
    );
    return { store, saved, getStored: () => stored, setFailSave: (v: boolean) => { failSave = v; } };
  }

  it('shows the local copy immediately and then adopts the cloud list', async () => {
    const { store, getStored } = await setup(['hemu'], ['wanlong']);
    assert.deepEqual(store.current(), ['wanlong']);
    assert.deepEqual(await store.load(), ['hemu']);
    assert.deepEqual(getStored(), ['hemu']);
  });

  it('falls back to the local copy when the cloud fetch fails', async () => {
    const { store } = await setup(new Error('offline'), ['wanlong']);
    assert.deepEqual(await store.load(), ['wanlong']);
  });

  it('appends and removes follows, syncing the whole list', async () => {
    const { store, saved } = await setup([]);
    await store.load();
    assert.deepEqual(await store.toggle('wanlong'), { followed: true, resortIds: ['wanlong'] });
    await store.toggle('hemu');
    assert.deepEqual(await store.toggle('wanlong'), { followed: false, resortIds: ['hemu'] });
    assert.deepEqual(saved, [['wanlong'], ['wanlong', 'hemu'], ['hemu']]);
  });

  it('rolls back when saving to the cloud fails', async () => {
    const { FollowSyncError } = await import('../miniprogram/services/followStore');
    const { store, getStored, setFailSave } = await setup(['wanlong']);
    await store.load();
    setFailSave(true);
    await assert.rejects(store.toggle('hemu'), FollowSyncError);
    assert.deepEqual(store.current(), ['wanlong']);
    assert.deepEqual(getStored(), ['wanlong']);
  });
});
