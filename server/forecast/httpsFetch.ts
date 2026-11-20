import { request } from 'https';
import { gunzipSync } from 'zlib';
import { FetchLike } from './openMeteo';

/** 一次请求带全部雪场，实测 1 秒内返回；必须小于云函数 3 秒超时，并给读写数据库留出时间。 */
const REQUEST_TIMEOUT_MS = 1200;

function decode(buffer: Buffer, encoding: string | undefined): string {
  // 请求头已声明 Accept-Encoding: gzip
  if (encoding === 'gzip') return gunzipSync(buffer).toString('utf8');
  return buffer.toString('utf8');
}

/** 基于 https 模块的最小 fetch 实现：云函数运行时为 Node.js 16，没有全局 fetch。 */
export const httpsFetch: FetchLike = (url, init) =>
  new Promise((resolve, reject) => {
    const req = request(url, { method: 'GET', headers: init.headers }, (res) => {
      const chunks: Buffer[] = [];
      res.on('data', (chunk: Buffer) => chunks.push(chunk));
      res.on('error', reject);
      res.on('end', () => {
        try {
          const body = decode(Buffer.concat(chunks), res.headers['content-encoding']);
          const status = res.statusCode ?? 0;
          resolve({
            ok: status >= 200 && status < 300,
            status,
            text: async () => body,
            json: async () => JSON.parse(body) as unknown,
          });
        } catch (error) {
          reject(error);
        }
      });
    });
    req.setTimeout(REQUEST_TIMEOUT_MS, () => req.destroy(new Error(`request timed out after ${REQUEST_TIMEOUT_MS}ms`)));
    req.on('error', reject);
    req.end();
  });
