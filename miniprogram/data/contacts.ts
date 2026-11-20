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
  'wanlong': { service: { phone: '0313-4618888', source: 'https://s.visitbeijing.com.cn/attraction/118458', checkedAt: '2026-11-20' }, rescue: null },
  'thaiwoo': { service: { phone: '400-627-2525', source: 'https://www.thaiwoo.com/', checkedAt: '2026-11-20' }, rescue: null },
  'nanshan': { service: { phone: '010-89091909', source: 'https://www.nanshanresort.com/', checkedAt: '2026-11-20' }, rescue: null },
  'jundushan': { service: { phone: '010-60725888', source: 'https://www.visitbeijing.com.cn/a1/a-XFBNEX0873CD631DB3F7D8', checkedAt: '2026-11-20' }, rescue: null },
  'huaibei': { service: { phone: '010-89696677', source: 'https://r.visitbeijing.com.cn/attraction/486', checkedAt: '2026-11-20' }, rescue: null },
  'beidahu': { service: { phone: '400-770-6789', source: 'https://www.beidahu.com/contactus.html', checkedAt: '2026-11-20' }, rescue: null },
  'songhuahu': { service: { phone: '400-688-0999', source: 'https://www.ctgii.com/scenic/holiday/1233', checkedAt: '2026-11-20' }, rescue: null },
  'wanfeng': { service: { phone: '400-678-4888', source: 'https://m.thepaper.cn/newsDetail_forward_21079160', checkedAt: '2026-11-20' }, rescue: null },
  'changbaishan': { service: { phone: '400-8786-555', source: 'https://www.thepaper.cn/newsDetail_forward_10936074', checkedAt: '2026-11-20' }, rescue: null },
  'yabuli': { service: { phone: '400-6888-779', source: 'http://www.yabuliski.com/', checkedAt: '2026-11-20' }, rescue: null },
  'koktokay': { service: { phone: '0906-8768666', source: 'https://www.thepaper.cn/newsDetail_forward_26411610', checkedAt: '2026-11-20' }, rescue: { phone: '0906-8789000', source: 'https://www.thepaper.cn/newsDetail_forward_34499147', checkedAt: '2026-11-20' } },
  'jiangjunshan': { service: { phone: '0906-2192009', source: 'https://www.thepaper.cn/newsDetail_forward_26411610', checkedAt: '2026-11-20' }, rescue: { phone: '0906-2139999', source: 'https://www.thepaper.cn/newsDetail_forward_32331796', checkedAt: '2026-11-20' } },
  'hemu': { service: { phone: '400-004-5800', source: 'https://www.thepaper.cn/newsDetail_forward_26411610', checkedAt: '2026-11-20' }, rescue: { phone: '400-004-5800', source: 'https://www.thepaper.cn/newsDetail_forward_32331796', checkedAt: '2026-11-20' } },
};
