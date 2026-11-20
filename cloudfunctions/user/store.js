"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.COLLECTION = void 0;
exports.fromDocument = fromDocument;
exports.createDbStore = createDbStore;
const validate_1 = require("./validate");
exports.COLLECTION = 'user_follows';
function unwrap(result, operation) {
    if (result === undefined || typeof result === 'string')
        throw new Error(`${operation} returned no result`);
    return result;
}
/** 读出时按写入规则重新校验，脏数据直接报错 */
function fromDocument(raw) {
    if (typeof raw.updatedAt !== 'string')
        throw new Error(`follows ${String(raw._id)}: invalid updatedAt`);
    return { resortIds: (0, validate_1.parseResortIds)(raw.resortIds), updatedAt: raw.updatedAt };
}
function createDbStore(db) {
    const collection = db.collection(exports.COLLECTION);
    return {
        async get(openid) {
            const result = unwrap(await collection.where({ _id: openid }).get(), 'get');
            return result.data.length > 0 ? fromDocument(result.data[0]) : null;
        },
        async set(openid, follows) {
            unwrap(await collection.doc(openid).set({ data: follows }), 'set');
        },
    };
}
