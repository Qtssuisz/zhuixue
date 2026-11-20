"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.main = main;
const cloud = require("wx-server-sdk");
const catalog_1 = require("./catalog");
const handler_1 = require("./handler");
const httpsFetch_1 = require("./httpsFetch");
const store_1 = require("./store");
const FORECAST_DAYS = 7;
/** 每次 5 家、每 5 分钟一次：约 1 小时刷新完 35 家，单次稳定在 3 秒超时内 */
const REFRESH_BATCH_SIZE = 5;
const MIN_REFRESH_INTERVAL_MS = 50 * 60 * 1000;
/**
 * 官方推荐用 DYNAMIC_CURRENT_ENV 让函数访问其所在环境；
 * wx-server-sdk 4.0.2 的 d.ts 把它声明为 symbol，而 init 的 env 只接受 string，属于 SDK 类型声明缺陷。
 */
const currentEnv = cloud.DYNAMIC_CURRENT_ENV;
cloud.init({ env: currentEnv });
function requireEnv(name) {
    const value = process.env[name];
    if (!value)
        throw new Error(`missing environment variable ${name}`);
    return value;
}
async function main(event) {
    const store = (0, store_1.createDbStore)(cloud.database());
    const request = (0, handler_1.parseEvent)(event);
    if (request.kind === 'list')
        return (0, handler_1.listForecasts)(store);
    const deps = {
        store,
        locations: catalog_1.RESORT_LOCATIONS,
        fetchImpl: httpsFetch_1.httpsFetch,
        config: { apiHost: requireEnv('QWEATHER_API_HOST'), apiKey: requireEnv('QWEATHER_API_KEY'), days: FORECAST_DAYS },
        now: () => new Date(),
        refresh: { batchSize: REFRESH_BATCH_SIZE, minIntervalMs: MIN_REFRESH_INTERVAL_MS },
    };
    return (0, handler_1.refreshStale)(deps);
}
