"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.httpsFetch = void 0;
const https_1 = require("https");
const zlib_1 = require("zlib");
/** 必须小于云函数 3 秒超时，单个雪场超时只影响自己，不拖垮整次调用。 */
const REQUEST_TIMEOUT_MS = 2000;
function decode(buffer, encoding) {
    // 和风 API 返回 gzip 压缩数据；请求头已声明 Accept-Encoding: gzip
    if (encoding === 'gzip')
        return (0, zlib_1.gunzipSync)(buffer).toString('utf8');
    return buffer.toString('utf8');
}
/** 基于 https 模块的最小 fetch 实现：云函数运行时为 Node.js 16，没有全局 fetch。 */
const httpsFetch = (url, init) => new Promise((resolve, reject) => {
    const req = (0, https_1.request)(url, { method: 'GET', headers: init.headers }, (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('error', reject);
        res.on('end', () => {
            try {
                const body = decode(Buffer.concat(chunks), res.headers['content-encoding']);
                const status = res.statusCode ?? 0;
                resolve({
                    ok: status >= 200 && status < 300,
                    status,
                    text: async () => body,
                    json: async () => JSON.parse(body),
                });
            }
            catch (error) {
                reject(error);
            }
        });
    });
    req.setTimeout(REQUEST_TIMEOUT_MS, () => req.destroy(new Error(`request timed out after ${REQUEST_TIMEOUT_MS}ms`)));
    req.on('error', reject);
    req.end();
});
exports.httpsFetch = httpsFetch;
