// 自动生成，勿手改。来源：catalog/contacts.json，生成：node scripts/gen-catalog.mjs
// 只收录官方渠道核实过的号码，宁缺勿错。

export interface ContactPhone {
  phone: string;
  /** 号码出处（网址） */
  source: string;
  /** 核实日期 YYYY-MM-DD */
  checkedAt: string;
}

export interface ResortContacts {
  /** 游客服务 / 咨询热线 */
  service: ContactPhone | null;
  /** 雪场救援 / 巡逻 */
  rescue: ContactPhone | null;
}

export const RESORT_CONTACTS: Readonly<Record<string, ResortContacts>> = {

};
