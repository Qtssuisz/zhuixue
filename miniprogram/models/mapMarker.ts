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
}

export interface MapPoint {
  latitude: number;
  longitude: number;
}
