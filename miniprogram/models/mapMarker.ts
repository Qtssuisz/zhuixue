/**
 * map 组件 markers 属性的子集类型（官方 typings 中为 any[]）。
 * 字段名与微信 map 组件文档一致，只声明本项目用到的字段。
 */
export interface MapMarkerLabel {
  content: string;
  color: string;
  fontSize: number;
  anchorX: number;
  anchorY: number;
  borderWidth: number;
  borderColor: string;
  borderRadius: number;
  bgColor: string;
  padding: number;
  textAlign: 'left' | 'right' | 'center';
}

export interface MapMarker {
  id: number;
  latitude: number;
  longitude: number;
  iconPath: string;
  width: number;
  height: number;
  /** 参与点聚合（需先调用 MapContext.initMarkerCluster） */
  joinCluster: boolean;
  /** 无标签时只显示圆点 */
  label?: MapMarkerLabel;
  /** 与哪些元素碰撞时隐藏自己（逗号分隔：marker、poi、label） */
  collision?: string;
  /** alone：只和其他 marker 互相避让 */
  collisionRelation?: 'alone' | 'together';
  /** 图标顺时针旋转角度（度） */
  rotate?: number;
  /** 图标锚点，0–1，默认底边中点 */
  anchor?: { x: number; y: number };
}

export interface MapPoint {
  latitude: number;
  longitude: number;
}

/** map 组件 polylines 属性的子集类型 */
export interface MapPolyline {
  points: MapPoint[];
  color: string;
  width: number;
  dottedLine: boolean;
  borderColor: string;
  borderWidth: number;
  level: 'abovelabels' | 'abovebuildings' | 'aboveroads';
}

/** map 组件 polygons 属性的子集类型 */
export interface MapPolygon {
  points: MapPoint[];
  strokeWidth: number;
  strokeColor: string;
  fillColor: string;
  zIndex: number;
}

/** map 组件 circles 属性的子集类型；半径单位为米 */
export interface MapCircle {
  latitude: number;
  longitude: number;
  radius: number;
  color: string;
  fillColor: string;
  strokeWidth: number;
}
