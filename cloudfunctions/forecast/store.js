"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.COLLECTION = void 0;
exports.fromDocument = fromDocument;
exports.createDbStore = createDbStore;
exports.COLLECTION = 'forecasts';
/** 云函数端单次查询上限 1000 条；雪场数量远小于此。 */
const LIST_LIMIT = 1000;
function unwrap(result, operation) {
    if (result === undefined || typeof result === 'string')
        throw new Error(`${operation} returned no result`);
    return result;
}
function isDay(value) {
    if (typeof value !== 'object' || value === null)
        return false;
    const day = value;
    return typeof day.date === 'string'
        && ['snowfallCm', 'tempMinC', 'tempMaxC', 'windKmh'].every((key) => typeof day[key] === 'number');
}
/** 读出时校验结构，脏数据直接报错而不是透传给客户端。 */
function fromDocument(raw) {
    const { _id, days, lastSuccessAt, lastAttemptAt, lastError } = raw;
    if (!Array.isArray(days) || !days.every(isDay))
        throw new Error(`forecast ${String(_id)}: invalid days`);
    if (lastSuccessAt !== null && typeof lastSuccessAt !== 'string')
        throw new Error(`forecast ${String(_id)}: invalid lastSuccessAt`);
    if (typeof lastAttemptAt !== 'string')
        throw new Error(`forecast ${String(_id)}: invalid lastAttemptAt`);
    if (lastError !== null && typeof lastError !== 'string')
        throw new Error(`forecast ${String(_id)}: invalid lastError`);
    return { resortId: String(_id), days, lastSuccessAt, lastAttemptAt, lastError };
}
function createDbStore(db) {
    const collection = db.collection(exports.COLLECTION);
    return {
        async all() {
            return unwrap(await collection.limit(LIST_LIMIT).get(), 'list').data.map(fromDocument);
        },
        async save(doc) {
            const { resortId, ...data } = doc;
            unwrap(await collection.doc(resortId).set({ data }), 'save');
        },
    };
}
