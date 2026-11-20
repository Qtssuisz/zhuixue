"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.COLLECTION = void 0;
exports.fromDocument = fromDocument;
exports.createDbStore = createDbStore;
const validate_1 = require("./validate");
exports.COLLECTION = 'resort_conditions';
/** 云函数端单次查询上限 1000 条；雪场数量远小于此。 */
const LIST_LIMIT = 1000;
function unwrap(result, operation) {
    if (result === undefined || typeof result === 'string')
        throw new Error(`${operation} returned no result`);
    return result;
}
/** 数据库文档以 resortId 为 _id。读出时按写入规则重新校验，脏数据直接报错而不是静默透传。 */
function fromDocument(raw) {
    const { updatedAt, updatedBy } = raw;
    if (typeof updatedAt !== 'string' || typeof updatedBy !== 'string') {
        throw new Error(`document ${String(raw._id)} missing updatedAt/updatedBy`);
    }
    const fields = (0, validate_1.parseUpdate)({ ...raw, resortId: String(raw._id), baseUpdatedAt: null });
    return {
        resortId: fields.resortId,
        snowDepthCm: fields.snowDepthCm,
        snowfall24hCm: fields.snowfall24hCm,
        lifts: fields.lifts,
        trails: fields.trails,
        updatedAt,
        updatedBy,
    };
}
function createDbStore(db) {
    const collection = db.collection(exports.COLLECTION);
    return {
        async list() {
            const result = unwrap(await collection.limit(LIST_LIMIT).get(), 'list');
            return result.data.map(fromDocument);
        },
        async find(resortId) {
            const result = unwrap(await collection.where({ _id: resortId }).get(), 'find');
            return result.data.length > 0 ? fromDocument(result.data[0]) : null;
        },
        async save(doc) {
            const { resortId, ...data } = doc;
            unwrap(await collection.doc(resortId).set({ data }), 'save');
        },
    };
}
