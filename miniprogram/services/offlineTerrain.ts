import { cloudImageUrl } from './cloudImages';

/**
 * 等高线贴图的本地缓存：山上常常没信号，看过一次（或关注后自动预下载）就存进小程序本地文件，
 * 之后优先用本地文件，有网时超过 REFRESH_AFTER_MS 再在后台更新。
 * 文件放在 wx.env.USER_DATA_PATH/terrain/，以云存储文件名命名；下载时间记在本地存储里。
 */
const DIR_NAME = 'terrain';
const SAVED_AT_KEY = 'offline_terrain_saved_at';
/** 贴图很少重新生成；一个月后有网时顺手更新 */
export const REFRESH_AFTER_MS = 30 * 24 * 60 * 60 * 1000;

const dir = () => `${wx.env.USER_DATA_PATH}/${DIR_NAME}`;

/** fileID 最后一段就是文件名（如 beidahu-sat.png） */
export function localFileName(fileID: string): string {
  const name = fileID.slice(fileID.lastIndexOf('/') + 1);
  if (!/^[a-z0-9-]+\.png$/.test(name)) throw new Error(`unexpected terrain file id: ${fileID}`);
  return name;
}

export function needsRefresh(savedAt: number | undefined, now: number): boolean {
  return savedAt === undefined || now - savedAt > REFRESH_AFTER_MS;
}

function savedAtMap(): Record<string, number> {
  try {
    const raw: unknown = wx.getStorageSync(SAVED_AT_KEY);
    return raw && typeof raw === 'object' ? (raw as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function markSaved(name: string): void {
  try {
    wx.setStorageSync(SAVED_AT_KEY, { ...savedAtMap(), [name]: Date.now() });
  } catch (error) {
    console.warn('[offline] record terrain failed', error);
  }
}

/** 本地已有这张贴图就返回本地路径 */
export function localTerrain(fileID: string): string | null {
  const path = `${dir()}/${localFileName(fileID)}`;
  try {
    wx.getFileSystemManager().accessSync(path);
    return path;
  } catch {
    return null;
  }
}

const inFlight = new Map<string, Promise<string>>();

/** 从云存储下载并存到本地；同一文件同时只下载一次 */
export function downloadTerrain(fileID: string): Promise<string> {
  const name = localFileName(fileID);
  const pending = inFlight.get(name);
  if (pending) return pending;
  const job = new Promise<string>((resolve, reject) => {
    wx.cloud.downloadFile({
      fileID,
      success: (res) => {
        const fs = wx.getFileSystemManager();
        const path = `${dir()}/${name}`;
        try {
          try { fs.accessSync(dir()); } catch { fs.mkdirSync(dir(), true); }
          try { fs.unlinkSync(path); } catch { /* 第一次下载，没有旧文件 */ }
          fs.saveFileSync(res.tempFilePath, path);
          markSaved(name);
          resolve(path);
        } catch (error) {
          reject(error instanceof Error ? error : new Error(String(error)));
        }
      },
      fail: (err) => reject(new Error(err.errMsg)),
    });
  }).finally(() => inFlight.delete(name));
  inFlight.set(name, job);
  return job;
}

/**
 * 给地图用的贴图地址：本地有就用本地（过期了后台更新，下次生效）；
 * 本地没有就先用云存储临时链接显示，同时后台下载存起来。
 */
export async function terrainSource(fileID: string): Promise<{ src: string; local: boolean }> {
  const local = localTerrain(fileID);
  if (local) {
    if (needsRefresh(savedAtMap()[localFileName(fileID)], Date.now())) downloadTerrain(fileID).catch(() => undefined);
    return { src: local, local: true };
  }
  downloadTerrain(fileID).catch((error) => console.warn('[offline] terrain download failed', error));
  return { src: await cloudImageUrl(fileID), local: false };
}

/** 后台预下载（关注的雪场）：已有且不过期的跳过，逐个下载，失败不影响别的 */
export async function prefetchTerrain(fileIDs: readonly string[]): Promise<number> {
  const saved = savedAtMap();
  let done = 0;
  for (const fileID of fileIDs) {
    if (localTerrain(fileID) && !needsRefresh(saved[localFileName(fileID)], Date.now())) continue;
    try {
      await downloadTerrain(fileID);
      done += 1;
    } catch (error) {
      console.warn('[offline] prefetch failed', fileID, error);
    }
  }
  return done;
}
