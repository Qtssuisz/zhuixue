"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.main = main;
const cloud = require("wx-server-sdk");
const fetchText_1 = require("./fetchText");
const handler_1 = require("./handler");
const store_1 = require("./store");
/** 同 forecast：wx-server-sdk 4.0.2 把 DYNAMIC_CURRENT_ENV 声明成 symbol，属于 SDK 类型声明缺陷 */
const currentEnv = cloud.DYNAMIC_CURRENT_ENV;
cloud.init({ env: currentEnv });
async function main(event) {
    return (0, handler_1.handleStatus)(event, { store: (0, store_1.createDbStore)(cloud.database()), fetchText: fetchText_1.fetchText, now: () => new Date() });
}
