import { Region } from '../models/types';

/**
 * 跨页传递「地图要聚焦的地区」：switchTab 不能带参数，
 * 地区页先写入，地图页 onShow 时取出并清空（一次性）。
 */
let pendingRegion: Region | null = null;

export function requestMapFocus(region: Region): void {
  pendingRegion = region;
}

export function takeMapFocus(): Region | null {
  const region = pendingRegion;
  pendingRegion = null;
  return region;
}
