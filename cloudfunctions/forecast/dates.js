"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.chinaDateKey = chinaDateKey;
exports.chinaHourKey = chinaHourKey;
exports.addDays = addDays;
exports.seasonStartFor = seasonStartFor;
exports.dateRange = dateRange;
/** 中国大陆统一 UTC+8，无夏令时 */
const CHINA_UTC_OFFSET_MS = 8 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
/** 某时刻在中国的日期 YYYY-MM-DD */
function chinaDateKey(at) {
    return new Date(at.getTime() + CHINA_UTC_OFFSET_MS).toISOString().slice(0, 10);
}
/** 某时刻在中国的整点「YYYY-MM-DDTHH:00」 */
function chinaHourKey(at) {
    return `${new Date(at.getTime() + CHINA_UTC_OFFSET_MS).toISOString().slice(0, 13)}:00`;
}
/** 日期加减天数 */
function addDays(dateKey, days) {
    return new Date(Date.parse(`${dateKey}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}
/** 雪季从 10 月 1 日开始：7—12 月算当年开始的雪季，1—6 月算上一年开始的雪季 */
function seasonStartFor(todayKey) {
    const [year, month] = todayKey.split('-').map(Number);
    return `${month >= 7 ? year : year - 1}-10-01`;
}
/** [start, end] 闭区间内的每一天；start > end 时为空 */
function dateRange(start, end) {
    const out = [];
    for (let d = start; d <= end; d = addDays(d, 1))
        out.push(d);
    return out;
}
