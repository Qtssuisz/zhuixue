"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.fetchText = fetchText;
const https_1 = require("https");
const zlib_1 = require("zlib");
/** 云函数默认 3 秒超时，留出写库时间 */
const TIMEOUT_MS = 2200;
/** 最小 GET：云函数运行时为 Node.js 16，没有全局 fetch */
function fetchText(url) {
    return new Promise((resolve, reject) => {
        const req = (0, https_1.request)(url, { method: 'GET', headers: { 'User-Agent': 'Mozilla/5.0 (zhuixue status)', 'Accept-Encoding': 'gzip' } }, (res) => {
            const chunks = [];
            res.on('data', (chunk) => chunks.push(chunk));
            res.on('error', reject);
            res.on('end', () => {
                const status = res.statusCode ?? 0;
                if (status < 200 || status >= 300) {
                    reject(new Error(`http ${status}`));
                    return;
                }
                try {
                    const raw = Buffer.concat(chunks);
                    resolve((res.headers['content-encoding'] === 'gzip' ? (0, zlib_1.gunzipSync)(raw) : raw).toString('utf8'));
                }
                catch (error) {
                    reject(error);
                }
            });
        });
        req.setTimeout(TIMEOUT_MS, () => req.destroy(new Error(`timed out after ${TIMEOUT_MS}ms`)));
        req.on('error', reject);
        req.end();
    });
}
