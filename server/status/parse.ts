/** 雪场官网公布的「今日开放」：缆车（含营业时间）与雪道（按难度分组） */
export interface OpenLift {
  name: string;
  hours: string;
}

export interface OpenTrailGroup {
  category: string;
  names: string[];
}

export interface OfficialStatus {
  lifts: OpenLift[];
  trails: OpenTrailGroup[];
}

export class StatusParseError extends Error {}

const decodeEntities = (text: string) =>
  text.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');

/** 取出片段里所有 <p> 的纯文本（官网用中企动力 CMS，每个字段都是一个 <p>） */
function paragraphs(html: string): string[] {
  const out: string[] = [];
  const re = /<p\b[^>]*>([\s\S]*?)<\/p>/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html)) !== null) {
    const text = decodeEntities(match[1].replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
    if (text) out.push(text);
  }
  return out;
}

const pairs = (texts: readonly string[]): [string, string][] => {
  if (texts.length % 2 !== 0) throw new StatusParseError(`条目数不成对：${texts.length}`);
  const out: [string, string][] = [];
  for (let i = 0; i < texts.length; i += 2) out.push([texts[i], texts[i + 1]]);
  return out;
};

/**
 * 北大湖官网首页（beidahu.com）：「开放索道」「开放雪道」两个标题后，
 * 先是若干「索道名 / 营业时间」，再出现一次「开放雪道」，后面是若干「难度 / 雪道名（逗号分隔）」。
 * 结构对不上就抛错，宁可不显示也不显示错的。
 */
export function parseBeidahuHome(html: string): OfficialStatus {
  const start = html.indexOf('开放索道');
  const end = html.indexOf('研学营地', start);
  if (start < 0 || end < 0) throw new StatusParseError('找不到「开放索道」区块');
  const texts = paragraphs(html.slice(start - 200, end));
  const header = texts.indexOf('开放索道');
  if (header < 0 || texts[header + 1] !== '开放雪道') throw new StatusParseError('标题结构变了');
  const body = texts.slice(header + 2);
  const split = body.indexOf('开放雪道');
  if (split < 0) throw new StatusParseError('找不到雪道列表');
  const lifts = pairs(body.slice(0, split)).map(([name, hours]) => {
    if (!/^\d{1,2}:\d{2}\s*[-–—~至]\s*\d{1,2}:\d{2}$/.test(hours)) throw new StatusParseError(`营业时间格式不对：${hours}`);
    return { name, hours: hours.replace(/\s/g, '') };
  });
  const trails = pairs(body.slice(split + 1)).map(([category, names]) => ({
    category,
    names: names.split(/[，,、；;\s]+/).map((n) => n.trim()).filter(Boolean),
  }));
  if (lifts.length === 0 && trails.length === 0) throw new StatusParseError('开放列表为空');
  return { lifts, trails };
}
