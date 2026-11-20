import { ResortContacts } from '../data/contacts';

export type CallKind = 'rescue' | 'ambulance' | 'police' | 'service';

export interface CallOption {
  kind: CallKind;
  label: string;
  phone: string;
}

/** 全国通用的紧急号码：任何雪场、任何时候都可用 */
export const AMBULANCE: CallOption = { kind: 'ambulance', label: '120 急救', phone: '120' };
export const POLICE: CallOption = { kind: 'police', label: '110 报警', phone: '110' };

/** 紧急求助菜单：有雪场救援电话时放第一位（离得最近、最熟悉山上），再是 120 和 110 */
export function emergencyOptions(contacts: ResortContacts | null | undefined): CallOption[] {
  const rescue = contacts?.rescue;
  return [
    ...(rescue ? [{ kind: 'rescue' as const, label: `雪场救援 ${rescue.phone}`, phone: rescue.phone }] : []),
    AMBULANCE,
    POLICE,
  ];
}

/** 详情页「联系与救援」里列出的号码（只列核实过的） */
export function contactRows(contacts: ResortContacts | null | undefined): CallOption[] {
  const rows: CallOption[] = [];
  if (contacts?.rescue) rows.push({ kind: 'rescue', label: '雪场救援', phone: contacts.rescue.phone });
  if (contacts?.service) rows.push({ kind: 'service', label: '服务热线', phone: contacts.service.phone });
  return rows;
}

/** 打电话前给用户的提示：告诉接线员自己在哪 */
export function locationHint(resortName: string, near: string | null): string {
  return near ? `告诉接线员：我在${resortName}，${near}附近` : `告诉接线员：我在${resortName}，以及附近的雪道或缆车名`;
}
