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
  'wanlong': { service: { phone: '0313-4618888', source: 'https://s.visitbeijing.com.cn/attraction/118458', checkedAt: '2026-11-20' }, rescue: { phone: '0313-4785007', source: 'https://skimap.org/skiareas/view/1181', checkedAt: '2026-11-21' } },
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

export interface OfficialMapLink {
  label: string;
  url: string;
  /** 只有雪场官网公开发布或已授权的图才有：可在小程序内点开看大图 */
  image?: string;
  /** 允许展示的依据 */
  imageBasis?: string;
}

/** 官方雪道图链接：官网优先，其次 skimap.org 收录页（图片版权归雪场，小程序内只放链接） */
export const OFFICIAL_MAPS: Readonly<Record<string, OfficialMapLink>> = {
  'beidahu': { label: '北大湖官网 · 雪道页', url: 'https://www.beidahu.com/about/6.html', image: 'https://omo-oss-image.thefastimg.com/portal-saas/pg2024020110543628205/cms/image/6f1abf94-b1c2-4319-ae5b-a9433c5b06bd.jpg', imageBasis: '雪场官网公开发布（beidahu.com 雪道页）' },
  'wanlong': { label: 'skimap.org 收录的历年官方雪道图', url: 'https://skimap.org/skiareas/view/1181' },
  'genting': { label: 'skimap.org 收录的历年官方雪道图', url: 'https://skimap.org/skiareas/view/3478' },
  'thaiwoo': { label: 'skimap.org 收录的历年官方雪道图', url: 'https://skimap.org/skiareas/view/12311' },
  'fulong': { label: 'skimap.org 收录的历年官方雪道图', url: 'https://skimap.org/skiareas/view/13871' },
  'yinhe': { label: 'skimap.org 收录的历年官方雪道图', url: 'https://skimap.org/skiareas/view/13878' },
  'duolemeidi': { label: 'skimap.org 收录的历年官方雪道图', url: 'https://skimap.org/skiareas/view/17533' },
  'changchengling': { label: 'skimap.org 收录的历年官方雪道图', url: 'https://skimap.org/skiareas/view/12407' },
  'nanshan': { label: 'skimap.org 收录的历年官方雪道图', url: 'https://skimap.org/skiareas/view/1180' },
  'jundushan': { label: 'skimap.org 收录的历年官方雪道图', url: 'https://skimap.org/skiareas/view/13879' },
  'shijinglong': { label: 'skimap.org 收录的历年官方雪道图', url: 'https://skimap.org/skiareas/view/13911' },
  'yuyang': { label: 'skimap.org 收录的历年官方雪道图', url: 'https://skimap.org/skiareas/view/13836' },
  'huaibei': { label: 'skimap.org 收录的历年官方雪道图', url: 'https://skimap.org/skiareas/view/4360' },
  'songhuahu': { label: 'skimap.org 收录的历年官方雪道图', url: 'https://skimap.org/skiareas/view/1179' },
  'wanfeng': { label: 'skimap.org 收录的历年官方雪道图', url: 'https://skimap.org/skiareas/view/15794' },
  'changbaishan': { label: 'skimap.org 收录的历年官方雪道图', url: 'https://skimap.org/skiareas/view/14015' },
  'lianhuashan': { label: 'skimap.org 收录的历年官方雪道图', url: 'https://skimap.org/skiareas/view/13885' },
  'yabuli': { label: 'skimap.org 收录的历年官方雪道图', url: 'https://skimap.org/skiareas/view/1177' },
  'koktokay': { label: 'skimap.org 收录的历年官方雪道图', url: 'https://skimap.org/skiareas/view/16651' },
  'jiangjunshan': { label: 'skimap.org 收录的历年官方雪道图', url: 'https://skimap.org/skiareas/view/13918' },
  'hemu': { label: 'skimap.org 收录的历年官方雪道图', url: 'https://skimap.org/skiareas/view/17601' },
  'silkroad': { label: 'skimap.org 收录的历年官方雪道图', url: 'https://skimap.org/skiareas/view/13281' },
  'meilingu': { label: 'skimap.org 收录的历年官方雪道图', url: 'https://skimap.org/skiareas/view/13931' },
  'aoshan': { label: 'skimap.org 收录的历年官方雪道图', url: 'https://skimap.org/skiareas/view/13833' },
  'xiling': { label: 'skimap.org 收录的历年官方雪道图', url: 'https://skimap.org/skiareas/view/1183' },
  'jiudingshan': { label: 'skimap.org 收录的历年官方雪道图', url: 'https://skimap.org/skiareas/view/13882' },
};

/** 雪场官方联系我们（提供或更正资料）的微信号，与隐私政策中的联系方式一致 */
export const PARTNER_WECHAT = 'HarrySui_SZ';
