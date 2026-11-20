import { Facility, FacilityKind } from '../models/trails';

/** 设施类型：名称、图标底色和排序（医疗最先，方便一眼找到）。图标本身在 assets/facility-icons/*.svg */
export const FACILITY_KINDS: Readonly<Record<FacilityKind, { label: string; color: string; order: number }>> = {
  aid: { label: '医疗救助', color: '#DC2626', order: 0 },
  service: { label: '服务中心', color: '#0F766E', order: 1 },
  ticket: { label: '售票', color: '#0891B2', order: 2 },
  rental: { label: '租赁', color: '#7C3AED', order: 3 },
  food: { label: '餐饮', color: '#EA580C', order: 4 },
  cafe: { label: '咖啡', color: '#92400E', order: 5 },
  toilet: { label: '卫生间', color: '#2563EB', order: 6 },
};

/** 地图图标最多画几个小方块，避免一个设施占太宽 */
const MAX_GLYPHS = 4;

export function sortedKinds(kinds: readonly FacilityKind[]): FacilityKind[] {
  return [...new Set(kinds)].sort((a, b) => FACILITY_KINDS[a].order - FACILITY_KINDS[b].order);
}

/** 图标上画的种类（排序后取前几个） */
export function iconKinds(kinds: readonly FacilityKind[]): FacilityKind[] {
  return sortedKinds(kinds).slice(0, MAX_GLYPHS);
}

/** 预生成图标的尺寸（与 scripts/gen-facility-icons.mts 一致，单位 px） */
const ICON_BOX = 18;
const ICON_GAP = 2;
const ICON_PAD = 2;

export interface FacilityIcon {
  path: string;
  width: number;
  height: number;
}

/** 地图上的设施图标：构建时由 SVG 合成好的 PNG（真机 marker 不支持 SVG，画布也不可靠） */
export function facilityIcon(kinds: readonly FacilityKind[]): FacilityIcon {
  const shown = iconKinds(kinds);
  return {
    path: `/packageTrails/facility-icons/${shown.join('-')}.png`,
    width: ICON_PAD * 2 + shown.length * ICON_BOX + (shown.length - 1) * ICON_GAP,
    height: ICON_PAD * 2 + ICON_BOX,
  };
}

/** 单个种类的图标（详情卡片用） */
export const kindIconPath = (kind: FacilityKind) => `/packageTrails/facility-icons/${kind}.png`;

export interface FacilityCard {
  name: string;
  where: string;
  items: { label: string; icon: string }[];
  sourceText: string;
}

export function facilityCard(f: Facility): FacilityCard {
  return {
    name: f.name,
    where: f.where,
    items: sortedKinds(f.kinds).map((k) => ({ label: FACILITY_KINDS[k].label, icon: kindIconPath(k) })),
    sourceText: `位置依据：${f.source}（${f.sourceYear}），以现场为准`,
  };
}

/** 离给定点最近的医疗救助点；没给点时取列表里第一个（通常是山脚服务区） */
export function nearestAid(list: readonly Facility[], near: { latitude: number; longitude: number } | null): Facility | null {
  const aids = list.filter((f) => f.kinds.includes('aid'));
  if (aids.length === 0) return null;
  if (!near) return aids[0];
  const cos = Math.cos((near.latitude * Math.PI) / 180);
  const d = (f: Facility) => Math.hypot(f.latitude - near.latitude, (f.longitude - near.longitude) * cos);
  return aids.reduce((best, f) => (d(f) < d(best) ? f : best));
}

/** SOS 提示里的医疗点一句话 */
export function aidHint(f: Facility | null): string {
  return f ? `最近的医疗点：${f.name}（${f.where}）` : '';
}
