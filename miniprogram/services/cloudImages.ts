/**
 * 云存储图片 → 可直接给 map 等组件用的 https 临时链接。
 * 临时链接对私有读文件只有 10 分钟有效，这里缓存 8 分钟，过期重新换。
 */
const TTL_MS = 8 * 60 * 1000;
const cache = new Map<string, { url: string; expires: number }>();

export function cloudImageUrl(fileID: string): Promise<string> {
  const hit = cache.get(fileID);
  if (hit && hit.expires > Date.now()) return Promise.resolve(hit.url);
  return new Promise((resolve, reject) => {
    wx.cloud.getTempFileURL({
      fileList: [fileID],
      success: (res) => {
        const file = res.fileList[0];
        if (!file || file.status !== 0 || !file.tempFileURL) {
          reject(new Error(file?.errMsg ?? '获取临时链接失败'));
          return;
        }
        cache.set(fileID, { url: file.tempFileURL, expires: Date.now() + TTL_MS });
        resolve(file.tempFileURL);
      },
      fail: (err) => reject(new Error(err.errMsg)),
    });
  });
}
