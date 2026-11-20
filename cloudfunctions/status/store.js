"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.COLLECTION = void 0;
exports.fromDocument = fromDocument;
exports.createDbStore = createDbStore;
exports.COLLECTION = 'resort_status';
function unwrap(result, operation) {
    if (result === undefined || typeof result === 'string')
        throw new Error(`${operation} returned no result`);
    return result;
}
const isStringArray = (v) => Array.isArray(v) && v.every((x) => typeof x === 'string');
/** 读出时校验形状，脏数据直接报错 */
function fromDocument(raw) {
    const status = raw.status;
    const lifts = status?.lifts;
    const trails = status?.trails;
    if (typeof raw.fetchedAt !== 'string' || typeof raw.sourceUrl !== 'string'
        || !Array.isArray(lifts) || !lifts.every((l) => typeof l?.name === 'string' && typeof l?.hours === 'string')
        || !Array.isArray(trails) || !trails.every((t) => typeof t?.category === 'string' && isStringArray(t?.names))) {
        throw new Error(`status ${String(raw._id)}: invalid document`);
    }
    return { status: { lifts, trails }, fetchedAt: raw.fetchedAt, sourceUrl: raw.sourceUrl };
}
function createDbStore(db) {
    const collection = db.collection(exports.COLLECTION);
    let ensured = false;
    const ensure = async () => {
        if (ensured)
            return;
        try {
            await db.createCollection(exports.COLLECTION);
        }
        catch {
            // 已存在
        }
        ensured = true;
    };
    return {
        async get(resortId) {
            const result = unwrap(await collection.where({ _id: resortId }).get(), 'get');
            return result.data.length > 0 ? fromDocument(result.data[0]) : null;
        },
        async set(resortId, value) {
            await ensure();
            unwrap(await collection.doc(resortId).set({ data: value }), 'set');
        },
    };
}
