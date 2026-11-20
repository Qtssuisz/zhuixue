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

/** 雪道 / 缆车的地形统计（离线由 DEM 估算） */
export interface TrailStats {
  lengthM: number;
  /** 垂直落差（米） */
  dropM: number;
  /** 最陡坡度（度，45 米窗口） */
  maxDeg: number;
  /** 平均坡度（度） */
  avgDeg: number;
  topM: number;
  bottomM: number;
  /** 沿线等距 24 点海拔：雪道自上而下，缆车自下而上 */
  profile: number[];
  /** OSM 画线方向与上面的方向相反（雪道从下往上画、缆车从上往下画） */
  reversed: boolean;
}

export type FacilityKind = 'food' | 'cafe' | 'toilet' | 'aid' | 'ticket' | 'rental' | 'service';

/** 雪场设施关键点（来自官方雪道图，挂在缆车站上） */
export interface Facility {
  id: string;
  name: string;
  kinds: FacilityKind[];
  /** 「一索 下站」这类位置说明 */
  where: string;
  latitude: number;
  longitude: number;
  source: string;
  sourceUrl: string;
  sourceYear: number;
}
