/** [纬度, 经度]，GCJ-02 */
export type LatLngTuple = [number, number];

export interface Piste {
  id: number;
  name: string;
  /** OSM piste:difficulty 原值：novice / easy / intermediate / advanced / expert / freeride / extreme；未标注为 unknown */
  difficulty: string;
  /** 闭合区域（雪道面）而非中心线 */
  area: boolean;
  points: LatLngTuple[];
}

export interface Lift {
  id: number;
  name: string;
  /** OSM aerialway：chair_lift / gondola / magic_carpet … */
  kind: string;
  points: LatLngTuple[];
}

export interface ResortTrails {
  resortId: string;
  pistes: Piste[];
  lifts: Lift[];
}

/** 雪场地形贴图（山体阴影 + 等高线），存放在云存储；范围为 GCJ-02 */
export interface TerrainOverlay {
  /** 标准底图版（云文件 ID） */
  src: string;
  /** 卫星底图版：白色等高线、无阴影（云文件 ID） */
  srcSatellite: string;
  south: number;
  west: number;
  north: number;
  east: number;
}
