"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.main = main;
const handler_1 = require("./handler");
const httpsFetch_1 = require("./httpsFetch");
const FORECAST_DAYS = 7;
function requireEnv(name) {
    const value = process.env[name];
    if (!value)
        throw new Error(`missing environment variable ${name}`);
    return value;
}
/** 实例级缓存：云函数实例复用时生效，冷启动后为空。 */
const cache = new Map();
async function main(event) {
    const deps = {
        fetchImpl: httpsFetch_1.httpsFetch,
        config: {
            apiHost: requireEnv('QWEATHER_API_HOST'),
            apiKey: requireEnv('QWEATHER_API_KEY'),
            days: FORECAST_DAYS,
        },
        now: () => Date.now(),
        cache,
    };
    return (0, handler_1.handleForecast)(event, deps);
}
