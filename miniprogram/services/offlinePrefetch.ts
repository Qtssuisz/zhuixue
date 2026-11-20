import { TERRAIN_RESORT_IDS, terrainFileIds } from '../data/terrainFiles';
import { prefetchTerrain } from './offlineTerrain';

/** 关注的雪场在后台把等高线贴图（普通版）存到手机上；没网或 2G 时跳过 */
export function prefetchFollowed(resortIds: readonly string[]): void {
  const ids = resortIds.filter((id) => TERRAIN_RESORT_IDS.includes(id));
  if (ids.length === 0) return;
  wx.getNetworkType({
    success: ({ networkType }) => {
      if (networkType === 'none' || networkType === '2g') return;
      prefetchTerrain(ids.map((id) => terrainFileIds(id).map))
        .then((count) => { if (count > 0) console.info(`[offline] cached terrain for ${count} followed resorts`); })
        .catch((error) => console.warn('[offline] prefetch failed', error));
    },
  });
}
