"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ValidationError = exports.MAX_FOLLOWS = void 0;
exports.parseResortIds = parseResortIds;
exports.parseRequest = parseRequest;
exports.MAX_FOLLOWS = 50;
const RESORT_ID = /^[a-z0-9-]{1,64}$/;
class ValidationError extends Error {
    constructor(reason) {
        super(reason);
        this.name = 'ValidationError';
    }
}
exports.ValidationError = ValidationError;
/** 校验并规范化关注列表：格式合法、去重（保留首次出现的顺序）、数量上限 */
function parseResortIds(value) {
    if (!Array.isArray(value))
        throw new ValidationError('resortIds must be an array');
    const ids = [];
    for (const [index, id] of value.entries()) {
        if (typeof id !== 'string' || !RESORT_ID.test(id))
            throw new ValidationError(`resortIds[${index}] invalid`);
        if (!ids.includes(id))
            ids.push(id);
    }
    if (ids.length > exports.MAX_FOLLOWS)
        throw new ValidationError(`at most ${exports.MAX_FOLLOWS} follows`);
    return ids;
}
function parseRequest(event) {
    if (typeof event !== 'object' || event === null)
        throw new ValidationError('event must be an object');
    const { action, resortIds } = event;
    if (action === 'getFollows')
        return { action };
    if (action === 'setFollows')
        return { action, resortIds: parseResortIds(resortIds) };
    throw new ValidationError('action must be getFollows/setFollows');
}
