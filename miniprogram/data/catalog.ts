// 自动生成，勿手改。来源：catalog/resorts.json，生成：node scripts/gen-catalog.mjs
// 坐标取自 OpenStreetMap（landuse=winter_sports 区域中心点，WGS-84），2026-11-20 导出。© OpenStreetMap contributors，ODbL。

/** 地区（按目录中首次出现的顺序） */
export const REGIONS = ['崇礼', '京津冀', '吉林', '黑龙江', '新疆', '内蒙古', '西北', '西南', '华中', '华东'] as const;
export type Region = (typeof REGIONS)[number];

/** 坐标为 WGS-84；在腾讯地图上显示前需转为 GCJ-02（utils/coords.ts）。 */
export interface CatalogResort {
  id: string;
  name: string;
  /** 列表、地图标签用的简称 */
  shortName: string;
  region: Region;
  province: string;
  /** 简称的拼音，按音节空格分隔（搜索用，支持全拼和首字母） */
  pinyin: string;
  lat: number;
  lng: number;
}

export const RESORT_CATALOG: readonly CatalogResort[] = [
  { id: 'wanlong', name: '万龙滑雪场', shortName: '万龙', region: '崇礼', province: '河北', pinyin: 'wan long', lat: 40.9625, lng: 115.39 },
  { id: 'genting', name: '云顶滑雪公园', shortName: '云顶', region: '崇礼', province: '河北', pinyin: 'yun ding', lat: 40.9479, lng: 115.4191 },
  { id: 'thaiwoo', name: '太舞滑雪小镇', shortName: '太舞', region: '崇礼', province: '河北', pinyin: 'tai wu', lat: 40.8833, lng: 115.4361 },
  { id: 'fulong', name: '富龙滑雪场', shortName: '富龙', region: '崇礼', province: '河北', pinyin: 'fu long', lat: 40.9691, lng: 115.3041 },
  { id: 'yinhe', name: '翠云山银河滑雪场', shortName: '翠云山银河', region: '崇礼', province: '河北', pinyin: 'cui yun shan yin he', lat: 40.9987, lng: 115.3055 },
  { id: 'duolemeidi', name: '多乐美地滑雪场', shortName: '多乐美地', region: '崇礼', province: '河北', pinyin: 'duo le mei di', lat: 40.8337, lng: 115.3725 },
  { id: 'changchengling', name: '长城岭滑雪场', shortName: '长城岭', region: '崇礼', province: '河北', pinyin: 'chang cheng ling', lat: 41.0057, lng: 115.4534 },
  { id: 'nanshan', name: '南山滑雪场', shortName: '南山', region: '京津冀', province: '北京', pinyin: 'nan shan', lat: 40.33, lng: 116.8565 },
  { id: 'jundushan', name: '军都山滑雪场', shortName: '军都山', region: '京津冀', province: '北京', pinyin: 'jun du shan', lat: 40.238, lng: 116.3256 },
  { id: 'shijinglong', name: '万科石京龙滑雪场', shortName: '石京龙', region: '京津冀', province: '北京', pinyin: 'shi jing long', lat: 40.5265, lng: 115.9625 },
  { id: 'yuyang', name: '渔阳国际滑雪场', shortName: '渔阳', region: '京津冀', province: '北京', pinyin: 'yu yang', lat: 40.0783, lng: 117.1409 },
  { id: 'huaibei', name: '怀北国际滑雪场', shortName: '怀北', region: '京津冀', province: '北京', pinyin: 'huai bei', lat: 40.4465, lng: 116.6511 },
  { id: 'jinshanling', name: '金山岭滑雪场', shortName: '金山岭', region: '京津冀', province: '河北', pinyin: 'jin shan ling', lat: 40.7878, lng: 117.4941 },
  { id: 'beidahu', name: '北大湖滑雪度假区', shortName: '北大湖', region: '吉林', province: '吉林', pinyin: 'bei da hu', lat: 43.4126, lng: 126.6179 },
  { id: 'songhuahu', name: '松花湖滑雪场', shortName: '松花湖', region: '吉林', province: '吉林', pinyin: 'song hua hu', lat: 43.6735, lng: 126.6139 },
  { id: 'wanfeng', name: '万峰通化滑雪度假区', shortName: '万峰通化', region: '吉林', province: '吉林', pinyin: 'wan feng tong hua', lat: 41.6481, lng: 125.9539 },
  { id: 'changbaishan', name: '长白山华美胜地滑雪场', shortName: '长白山', region: '吉林', province: '吉林', pinyin: 'chang bai shan', lat: 41.9608, lng: 127.5158 },
  { id: 'lianhuashan', name: '长春莲花山滑雪场', shortName: '莲花山', region: '吉林', province: '吉林', pinyin: 'lian hua shan', lat: 43.8586, lng: 125.7313 },
  { id: 'tiandingshan', name: '天定山滑雪场', shortName: '天定山', region: '吉林', province: '吉林', pinyin: 'tian ding shan', lat: 43.8798, lng: 125.5971 },
  { id: 'yabuli', name: '亚布力阳光滑雪度假区', shortName: '亚布力阳光', region: '黑龙江', province: '黑龙江', pinyin: 'ya bu li yang guang', lat: 44.7741, lng: 128.436 },
  { id: 'yabuli-xinti', name: '亚布力新体委滑雪场', shortName: '亚布力新体委', region: '黑龙江', province: '黑龙江', pinyin: 'ya bu li xin ti wei', lat: 44.7642, lng: 128.4505 },
  { id: 'maoershan', name: '帽儿山滑雪场', shortName: '帽儿山', region: '黑龙江', province: '黑龙江', pinyin: 'mao er shan', lat: 45.2507, lng: 127.4444 },
  { id: 'koktokay', name: '可可托海国际滑雪场', shortName: '可可托海', region: '新疆', province: '新疆', pinyin: 'ke ke tuo hai', lat: 47.1777, lng: 90.0486 },
  { id: 'jiangjunshan', name: '将军山国际滑雪度假区', shortName: '将军山', region: '新疆', province: '新疆', pinyin: 'jiang jun shan', lat: 47.8242, lng: 88.1553 },
  { id: 'hemu', name: '禾木吉克普林滑雪度假区', shortName: '禾木', region: '新疆', province: '新疆', pinyin: 'he mu', lat: 48.6068, lng: 87.549 },
  { id: 'silkroad', name: '丝绸之路滑雪场', shortName: '丝绸之路', region: '新疆', province: '新疆', pinyin: 'si chou zhi lu', lat: 43.4313, lng: 87.416 },
  { id: 'meilingu', name: '美林谷滑雪场', shortName: '美林谷', region: '内蒙古', province: '内蒙古', pinyin: 'mei lin gu', lat: 41.6741, lng: 118.2489 },
  { id: 'daqingshan', name: '大青山太伟滑雪场', shortName: '大青山', region: '内蒙古', province: '内蒙古', pinyin: 'da qing shan', lat: 40.9495, lng: 111.8174 },
  { id: 'aershan', name: '阿尔山太伟滑雪场', shortName: '阿尔山', region: '内蒙古', province: '内蒙古', pinyin: 'a er shan', lat: 47.1682, lng: 119.9281 },
  { id: 'aoshan', name: '鳌山滑雪场', shortName: '鳌山', region: '西北', province: '陕西', pinyin: 'ao shan', lat: 34.0183, lng: 107.4002 },
  { id: 'songmingyan', name: '松鸣岩国际滑雪场', shortName: '松鸣岩', region: '西北', province: '甘肃', pinyin: 'song ming yan', lat: 35.2619, lng: 103.403 },
  { id: 'xiling', name: '西岭雪山滑雪场', shortName: '西岭雪山', region: '西南', province: '四川', pinyin: 'xi ling xue shan', lat: 30.7003, lng: 103.1868 },
  { id: 'jiudingshan', name: '九鼎山太子岭滑雪场', shortName: '九鼎山', region: '西南', province: '四川', pinyin: 'jiu ding shan', lat: 31.5209, lng: 103.7375 },
  { id: 'shennongjia', name: '神农架国际滑雪场', shortName: '神农架', region: '华中', province: '湖北', pinyin: 'shen nong jia', lat: 31.5524, lng: 110.3818 },
  { id: 'funiushan', name: '伏牛山滑雪度假乐园', shortName: '伏牛山', region: '华中', province: '河南', pinyin: 'fu niu shan', lat: 33.7384, lng: 111.4759 },
  { id: 'laojieling', name: '老界岭滑雪场', shortName: '老界岭', region: '华中', province: '河南', pinyin: 'lao jie ling', lat: 33.6282, lng: 111.6852 },
  { id: 'tianlongchi', name: '天龙池滑雪场', shortName: '天龙池', region: '华中', province: '河南', pinyin: 'tian long chi', lat: 33.7479, lng: 112.3064 },
  { id: 'yuanrenshan', name: '南召猿人山滑雪场', shortName: '猿人山', region: '华中', province: '河南', pinyin: 'yuan ren shan', lat: 33.6939, lng: 112.2937 },
  { id: 'longfengshan', name: '汝州龙凤山滑雪场', shortName: '龙凤山', region: '华中', province: '河南', pinyin: 'long feng shan', lat: 34.2642, lng: 112.9309 },
  { id: 'songding', name: '嵩顶滑雪场', shortName: '嵩顶', region: '华中', province: '河南', pinyin: 'song ding', lat: 34.5331, lng: 112.9993 },
  { id: 'songshanshaolin', name: '嵩山少林滑雪场', shortName: '嵩山少林', region: '华中', province: '河南', pinyin: 'song shan shao lin', lat: 34.4809, lng: 113.073 },
  { id: 'wangwushan', name: '王屋山滑雪场', shortName: '王屋山', region: '华中', province: '河南', pinyin: 'wang wu shan', lat: 35.1598, lng: 112.3122 },
  { id: 'longan', name: '安阳土生园龙安滑雪场', shortName: '龙安', region: '华中', province: '河南', pinyin: 'long an', lat: 36.0243, lng: 114.2528 },
  { id: 'anji', name: '安吉江南天池滑雪场', shortName: '江南天池', region: '华东', province: '浙江', pinyin: 'jiang nan tian chi', lat: 30.473, lng: 119.5925 },
];
