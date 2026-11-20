"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.InvalidRequestError = void 0;
exports.pickStale = pickStale;
exports.refreshStale = refreshStale;
exports.listForecasts = listForecasts;
exports.parseEvent = parseEvent;
const qweather_1 = require("./qweather");
const ATTRIBUTION = '天气数据：和风天气';
/** 挑出最久未尝试、且超过最短间隔的雪场；从未拉取过的优先。 */
function pickStale(locations, stored, now, options) {
    const lastAttempt = new Map(stored.map((doc) => [doc.resortId, Date.parse(doc.lastAttemptAt)]));
    return locations
        .map((location) => ({ location, attemptedAt: lastAttempt.get(location.id) ?? 0 }))
        .filter(({ attemptedAt }) => now.getTime() - attemptedAt >= options.minIntervalMs)
        .sort((a, b) => a.attemptedAt - b.attemptedAt)
        .slice(0, options.batchSize)
        .map(({ location }) => location);
}
async function refreshOne(location, previous, deps) {
    const attemptedAt = deps.now().toISOString();
    try {
        const days = await (0, qweather_1.fetchDailyForecast)(deps.fetchImpl, deps.config, location.lat, location.lng);
        return { resortId: location.id, days, lastSuccessAt: attemptedAt, lastAttemptAt: attemptedAt, lastError: null };
    }
    catch (error) {
        // 失败时保留上次成功的数据，只记录失败原因
        return {
            resortId: location.id,
            days: previous ? previous.days : [],
            lastSuccessAt: previous ? previous.lastSuccessAt : null,
            lastAttemptAt: attemptedAt,
            lastError: error instanceof Error ? error.message : String(error),
        };
    }
}
async function refreshStale(deps) {
    const startedAt = deps.now().getTime();
    const stored = await deps.store.all();
    const readMs = deps.now().getTime() - startedAt;
    const previousById = new Map(stored.map((doc) => [doc.resortId, doc]));
    const batch = pickStale(deps.locations, stored, deps.now(), deps.refresh);
    // 每个雪场拉到即写库：即使整体超时被中断，已完成的结果也已保存
    const docs = await Promise.all(batch.map(async (location) => {
        const doc = await refreshOne(location, previousById.get(location.id), deps);
        await deps.store.save(doc);
        return doc;
    }));
    return {
        timings: { readMs, totalMs: deps.now().getTime() - startedAt },
        attempted: docs.map((doc) => doc.resortId),
        succeeded: docs.filter((doc) => doc.lastError === null).map((doc) => doc.resortId),
        failed: docs.filter((doc) => doc.lastError !== null).map((doc) => ({ id: doc.resortId, error: doc.lastError ?? '' })),
    };
}
function toResult(doc) {
    if (doc.lastSuccessAt && doc.days.length > 0) {
        return { id: doc.resortId, ok: true, days: doc.days, updatedAt: doc.lastSuccessAt };
    }
    return { id: doc.resortId, ok: false, error: doc.lastError ?? 'not fetched yet' };
}
async function listForecasts(store) {
    return { provider: 'qweather', attribution: ATTRIBUTION, results: (await store.all()).map(toResult) };
}
class InvalidRequestError extends Error {
    constructor(reason) {
        super(`invalid forecast request: ${reason}`);
        this.name = 'InvalidRequestError';
    }
}
exports.InvalidRequestError = InvalidRequestError;
/**
 * 定时触发器事件为 { Type: 'Timer', ... }；小程序调用为 { action: 'list' }。
 * action 'refresh' 供手动测试，受最短间隔限制，无法被刷爆和风调用量。
 */
function parseEvent(event) {
    if (typeof event !== 'object' || event === null)
        throw new InvalidRequestError('event must be an object');
    const { Type, action } = event;
    if (Type === 'Timer' || action === 'refresh')
        return { kind: 'refresh' };
    if (action === 'list')
        return { kind: 'list' };
    throw new InvalidRequestError('expected action list/refresh or a timer event');
}
