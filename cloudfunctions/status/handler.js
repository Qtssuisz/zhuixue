"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SOURCES = void 0;
exports.parseEvent = parseEvent;
exports.refreshAll = refreshAll;
exports.getStatus = getStatus;
exports.handleStatus = handleStatus;
const parse_1 = require("./parse");
/** 目前只有北大湖官网公布每日开放的缆车与雪道；其他雪场官网没有这类信息 */
exports.SOURCES = {
    beidahu: { url: 'https://www.beidahu.com/', parse: parse_1.parseBeidahuHome },
};
function parseEvent(event) {
    if (typeof event !== 'object' || event === null)
        return { kind: 'invalid' };
    const { Type, action, resortId } = event;
    if (Type === 'Timer' || action === 'refresh')
        return { kind: 'refresh' };
    if (action === 'get' && typeof resortId === 'string' && /^[a-z0-9-]{1,40}$/.test(resortId))
        return { kind: 'get', resortId };
    return { kind: 'invalid' };
}
/** 抓取并解析各雪场官网；解析失败就保留上一次的结果（客户端按抓取时间判断是否还算今天） */
async function refreshAll(store, fetchText, now) {
    const outcomes = [];
    for (const [resortId, source] of Object.entries(exports.SOURCES)) {
        try {
            const status = source.parse(await fetchText(source.url));
            await store.set(resortId, { status, fetchedAt: now().toISOString(), sourceUrl: source.url });
            outcomes.push({ resortId, ok: true });
        }
        catch (error) {
            outcomes.push({ resortId, ok: false, error: error instanceof Error ? error.message : String(error) });
        }
    }
    return outcomes;
}
async function getStatus(store, resortId) {
    if (!exports.SOURCES[resortId])
        return { ok: false, resortId, error: 'unsupported' };
    const stored = await store.get(resortId);
    if (!stored)
        return { ok: false, resortId, error: 'not_fetched' };
    return { ok: true, resortId, ...stored };
}
async function handleStatus(event, deps) {
    const parsed = parseEvent(event);
    if (parsed.kind === 'refresh')
        return { refreshed: await refreshAll(deps.store, deps.fetchText, deps.now) };
    if (parsed.kind === 'get')
        return getStatus(deps.store, parsed.resortId);
    return { ok: false, resortId: '', error: 'invalid_request' };
}
