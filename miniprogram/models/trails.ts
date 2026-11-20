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

/** 雪场地形贴图（山体阴影 + 等高线），范围为 GCJ-02 */
export interface TerrainOverlay {
  src: string;
  south: number;
  west: number;
  north: number;
  east: number;
}
