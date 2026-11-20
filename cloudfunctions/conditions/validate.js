"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ValidationError = void 0;
exports.parseUpdate = parseUpdate;
exports.parseRequest = parseRequest;
exports.parseAdminList = parseAdminList;
class ValidationError extends Error {
    constructor(path, reason) {
        super(`${path}: ${reason}`);
        this.name = 'ValidationError';
    }
}
exports.ValidationError = ValidationError;
const RESORT_ID = /^[a-z0-9-]{1,64}$/;
const FACILITY_ID = /^[a-z0-9-]{1,80}$/;
const MAX_NAME_LENGTH = 40;
const MAX_FACILITIES = 100;
const MAX_SNOW_DEPTH_CM = 1000;
const MAX_SNOWFALL_24H_CM = 300;
const STATUSES = ['open', 'closed', 'hold'];
const DIFFICULTIES = ['beginner', 'intermediate', 'advanced', 'expert', 'park'];
function obj(value, path) {
    if (typeof value !== 'object' || value === null || Array.isArray(value))
        throw new ValidationError(path, 'expected object');
    return value;
}
function matches(value, pattern, path) {
    if (typeof value !== 'string' || !pattern.test(value))
        throw new ValidationError(path, 'invalid id');
    return value;
}
function name(value, path) {
    if (typeof value !== 'string')
        throw new ValidationError(path, 'expected string');
    const trimmed = value.trim();
    if (trimmed.length === 0 || trimmed.length > MAX_NAME_LENGTH)
        throw new ValidationError(path, `length must be 1..${MAX_NAME_LENGTH}`);
    return trimmed;
}
function numberInRange(value, max, path) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > max) {
        throw new ValidationError(path, `must be a number in 0..${max}`);
    }
    return Math.round(value * 10) / 10;
}
function oneOf(value, options, path) {
    const match = options.find((option) => option === value);
    if (!match)
        throw new ValidationError(path, `must be one of ${options.join('/')}`);
    return match;
}
function list(value, path, parseItem) {
    if (!Array.isArray(value) || value.length > MAX_FACILITIES)
        throw new ValidationError(path, `expected array of at most ${MAX_FACILITIES}`);
    const items = value.map((item, i) => parseItem(item, `${path}[${i}]`));
    const ids = new Set(items.map((item) => item.id));
    if (ids.size !== items.length)
        throw new ValidationError(path, 'duplicate id');
    return items;
}
function lift(value, path) {
    const o = obj(value, path);
    return { id: matches(o.id, FACILITY_ID, `${path}.id`), name: name(o.name, `${path}.name`), status: oneOf(o.status, STATUSES, `${path}.status`) };
}
function trail(value, path) {
    const o = obj(value, path);
    return {
        id: matches(o.id, FACILITY_ID, `${path}.id`),
        name: name(o.name, `${path}.name`),
        difficulty: oneOf(o.difficulty, DIFFICULTIES, `${path}.difficulty`),
        status: oneOf(o.status, STATUSES, `${path}.status`),
    };
}
function parseUpdate(value) {
    const o = obj(value, 'update');
    const base = o.baseUpdatedAt;
    if (base !== null && (typeof base !== 'string' || Number.isNaN(Date.parse(base)))) {
        throw new ValidationError('update.baseUpdatedAt', 'must be null or an ISO time');
    }
    return {
        resortId: matches(o.resortId, RESORT_ID, 'update.resortId'),
        snowDepthCm: numberInRange(o.snowDepthCm, MAX_SNOW_DEPTH_CM, 'update.snowDepthCm'),
        snowfall24hCm: numberInRange(o.snowfall24hCm, MAX_SNOWFALL_24H_CM, 'update.snowfall24hCm'),
        lifts: list(o.lifts, 'update.lifts', lift),
        trails: list(o.trails, 'update.trails', trail),
        baseUpdatedAt: base,
    };
}
function parseRequest(value) {
    const o = obj(value, 'event');
    if (o.action === 'list' || o.action === 'whoami')
        return { action: o.action };
    if (o.action === 'update')
        return { action: 'update', update: parseUpdate(o.update) };
    throw new ValidationError('event.action', 'must be list/whoami/update');
}
/** 环境变量 ADMIN_OPENIDS：逗号分隔的 openid 列表。 */
function parseAdminList(raw) {
    return new Set((raw ?? '').split(',').map((item) => item.trim()).filter((item) => item.length > 0));
}
