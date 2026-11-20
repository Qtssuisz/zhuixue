import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { handleStatus, StatusStore, StoredStatus } from '../server/status/handler';
import { BEIDAHU_HOME_HTML } from './fixtures/beidahuHome';

function memoryStore(): StatusStore & { data: Map<string, StoredStatus> } {
  const data = new Map<string, StoredStatus>();
  return { data, get: async (id) => data.get(id) ?? null, set: async (id, v) => { data.set(id, v); } };
}
const now = () => new Date('2026-11-20T01:00:00Z');

describe('status cloud function', () => {
  it('refreshes on the timer and serves the parsed result', async () => {
    const store = memoryStore();
    const refreshed = await handleStatus({ Type: 'Timer' }, { store, fetchText: async () => BEIDAHU_HOME_HTML, now });
    assert.deepEqual(refreshed, { refreshed: [{ resortId: 'beidahu', ok: true }] });
    const got = await handleStatus({ action: 'get', resortId: 'beidahu' }, { store, fetchText: async () => '', now });
    assert.ok('ok' in got && got.ok);
    if ('ok' in got && got.ok) {
      assert.equal(got.fetchedAt, '2026-11-20T01:00:00.000Z');
      assert.equal(got.status.lifts.length, 4);
    }
  });
  it('keeps the last good result when the site fails or changes', async () => {
    const store = memoryStore();
    await handleStatus({ Type: 'Timer' }, { store, fetchText: async () => BEIDAHU_HOME_HTML, now });
    const outcome = await handleStatus({ Type: 'Timer' }, { store, fetchText: async () => '<p>改版了</p>', now: () => new Date('2026-11-21T01:00:00Z') });
    assert.ok('refreshed' in outcome && outcome.refreshed[0].ok === false);
    assert.equal(store.data.get('beidahu')?.fetchedAt, '2026-11-20T01:00:00.000Z');
  });
  it('answers unsupported resorts, missing data and bad requests explicitly', async () => {
    const deps = { store: memoryStore(), fetchText: async () => '', now };
    assert.deepEqual(await handleStatus({ action: 'get', resortId: 'wanlong' }, deps), { ok: false, resortId: 'wanlong', error: 'unsupported' });
    assert.deepEqual(await handleStatus({ action: 'get', resortId: 'beidahu' }, deps), { ok: false, resortId: 'beidahu', error: 'not_fetched' });
    assert.deepEqual(await handleStatus({ action: 'get', resortId: '../x' }, deps), { ok: false, resortId: '', error: 'invalid_request' });
  });
});
