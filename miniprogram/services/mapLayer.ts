/** 地图底图偏好（标准 / 卫星、等高线开关），雪场地图与雪道图共用，本地记住用户上次的选择 */
const STORAGE_KEY = 'mapSatellite';
const TERRAIN_KEY = 'mapTerrainOff';

export function loadSatellite(): boolean {
  try {
    return wx.getStorageSync(STORAGE_KEY) === true;
  } catch {
    return false;
  }
}

export function saveSatellite(satellite: boolean): void {
  try {
    wx.setStorageSync(STORAGE_KEY, satellite);
  } catch {
    // 存不下只影响下次打开的默认值，不打断操作
  }
}

/** 等高线默认开启；只记录「用户关掉了」 */
export function loadTerrain(): boolean {
  try {
    return wx.getStorageSync(TERRAIN_KEY) !== true;
  } catch {
    return true;
  }
}

export function saveTerrain(on: boolean): void {
  try {
    wx.setStorageSync(TERRAIN_KEY, !on);
  } catch {
    // 同上：只影响下次默认值
  }
}
