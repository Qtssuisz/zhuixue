"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.main = main;
const cloud = require("wx-server-sdk");
const handler_1 = require("./handler");
const store_1 = require("./store");
const validate_1 = require("./validate");
/**
 * 官方推荐用 DYNAMIC_CURRENT_ENV 让函数访问其所在环境；
 * wx-server-sdk 4.0.2 的 d.ts 把它声明为 symbol，而 init 的 env 只接受 string，属于 SDK 类型声明缺陷。
 */
const currentEnv = cloud.DYNAMIC_CURRENT_ENV;
cloud.init({ env: currentEnv });
async function main(event) {
    const { OPENID } = cloud.getWXContext();
    return (0, handler_1.handleConditions)(event, {
        store: (0, store_1.createDbStore)(cloud.database()),
        openid: OPENID ?? '',
        admins: (0, validate_1.parseAdminList)(process.env.ADMIN_OPENIDS),
        now: () => new Date(),
    });
}
