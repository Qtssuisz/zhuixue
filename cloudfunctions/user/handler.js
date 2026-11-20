"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.handleUser = handleUser;
const validate_1 = require("./validate");
async function handleUser(event, deps) {
    if (!deps.openid)
        return { ok: false, code: 'unauthenticated', message: '缺少用户身份' };
    let request;
    try {
        request = (0, validate_1.parseRequest)(event);
    }
    catch (error) {
        if (error instanceof validate_1.ValidationError)
            return { ok: false, code: 'invalid', message: error.message };
        throw error;
    }
    if (request.action === 'getFollows') {
        const stored = await deps.store.get(deps.openid);
        return { ok: true, resortIds: stored ? stored.resortIds : [], updatedAt: stored ? stored.updatedAt : null };
    }
    const follows = { resortIds: request.resortIds, updatedAt: deps.now().toISOString() };
    await deps.store.set(deps.openid, follows);
    return { ok: true, ...follows };
}
