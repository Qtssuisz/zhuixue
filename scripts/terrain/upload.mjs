/**
 * 把 miniprogram/terrain-staging/*.png 上传到云存储 terrain/（同名覆盖）。上传成功的记在
 * .cache/terrain/uploaded.json（按文件大小判断是否同一张），重跑时跳过；全部成功后删除暂存目录，
 * 上传过程中不动暂存目录——改动文件会让开发者工具重新编译、断开自动化连接。
 * 避免这些大图被打进小程序代码包（packOptions.ignore 会让模拟器也读不到，所以不用它）。
 * 借开发者工具模拟器里的 wx.cloud.uploadFile 完成，免去在本机保存云开发密钥。
 *
 * 前置：开发者工具已打开本项目并开启自动化：
 *   cli open --project <项目> && cli auto --project <项目> --auto-port 9420
 * 用法：node scripts/terrain/upload.mjs
 */
import { existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const automator = require('miniprogram-automator');
const staging = new URL('../../miniprogram/terrain-staging/', import.meta.url);
const manifestUrl = new URL('../../.cache/terrain/uploaded.json', import.meta.url);
const manifest = existsSync(manifestUrl) ? JSON.parse(readFileSync(manifestUrl, 'utf8')) : {};
const allFiles = readdirSync(staging).filter((f) => f.endsWith('.png'));
const sizeOf = (f) => statSync(new URL(f, staging)).size;
const files = allFiles.filter((f) => manifest[f] !== sizeOf(f));
console.log(`${allFiles.length - files.length} already uploaded, ${files.length} to go`);
if (allFiles.length === 0) throw new Error('terrain-staging 里没有 PNG，先运行 render.py');
if (files.length === 0) {
  rmSync(staging, { recursive: true });
  console.log('全部已上传，已删除 terrain-staging');
  process.exit(0);
}

const mp = await automator.connect({ wsEndpoint: 'ws://127.0.0.1:9420' });
try {
  for (const file of files) {
    // 发起后轮询结果：直接 await 上传会超过自动化接口的单次响应时限
    await mp.evaluate((name) => {
      const app = getApp();
      // 按文件名记结果：上一轮迟到的回调不会串到这一轮
      app.terrainUpload = { ...(app.terrainUpload || {}), [name]: 'pending' };
      wx.cloud.uploadFile({
        cloudPath: `terrain/${name}`,
        filePath: `/terrain-staging/${name}`,
        success: (r) => { app.terrainUpload[name] = `ok ${r.fileID}`; },
        fail: (e) => { app.terrainUpload[name] = `fail ${e.errMsg}`; },
      });
    }, file);
    let result = 'pending';
    for (let i = 0; i < 120 && result === 'pending'; i += 1) {
      await new Promise((r) => setTimeout(r, 1000));
      result = await mp.evaluate((name) => getApp().terrainUpload[name], file);
    }
    console.log(`${file}: ${result}`);
    if (result.startsWith('ok')) {
      manifest[file] = sizeOf(file);
      writeFileSync(manifestUrl, JSON.stringify(manifest, null, 1));
    } else process.exitCode = 1;
  }
  if (process.exitCode !== 1) {
    rmSync(staging, { recursive: true });
    console.log('已删除 terrain-staging');
  }
} finally {
  mp.disconnect();
}
