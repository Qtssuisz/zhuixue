// 主包里的等高线贴图清单：主包不能引用分包（packageTrails）里的 TERRAIN，
// 关注雪场的离线预下载要用。与 packageTrails/data/terrain.ts 一致，tests/offline.test.ts 校验。

export const TERRAIN_BUCKET = 'cloud://cloud1-d4ggi2q8g371c1487.636c-cloud1-d4ggi2q8g371c1487-1537137376';

/** 有等高线贴图的雪场 */
export const TERRAIN_RESORT_IDS: readonly string[] = ['aershan', 'anji', 'aoshan', 'beidahu', 'changbaishan', 'changchengling', 'daqingshan', 'duolemeidi', 'fulong', 'funiushan', 'genting', 'hemu', 'huaibei', 'jiangjunshan', 'jinshanling', 'jiudingshan', 'jundushan', 'koktokay', 'laojieling', 'lianhuashan', 'longan', 'longfengshan', 'maoershan', 'meilingu', 'nanshan', 'shennongjia', 'shijinglong', 'silkroad', 'songding', 'songhuahu', 'songmingyan', 'songshanshaolin', 'thaiwoo', 'tiandingshan', 'tianlongchi', 'wanfeng', 'wanlong', 'xiling', 'yabuli', 'yabuli-xinti', 'yinhe', 'yuanrenshan', 'yuyang'];

/** 雪场的等高线贴图 fileID（普通版 / 卫星版） */
export const terrainFileIds = (id: string): { map: string; satellite: string } => ({
  map: `${TERRAIN_BUCKET}/terrain/${id}.png`,
  satellite: `${TERRAIN_BUCKET}/terrain/${id}-sat.png`,
});
