// 自动生成，勿手改。来源：catalog/climate.json，生成：node scripts/gen-climate.mts
// 平均降雪：Open-Meteo 历史再分析（ERA5，© Copernicus / ECMWF，CC BY 4.0），2015—2025 共 10 个雪季（10 月至次年 4 月）的平均；海拔：雪道两端的 Copernicus DEM 海拔。

export interface ResortClimate {
  /** 雪道最低点海拔（米） */
  baseM: number | null;
  /** 雪道最高点海拔（米） */
  topM: number | null;
  /** 近年雪季（10 月至次年 4 月）平均降雪（cm） */
  avgSeasonSnowCm: number | null;
}

export const CLIMATE_SEASONS = '2015–2025';

export const RESORT_CLIMATE: Readonly<Record<string, ResortClimate>> = {
  'wanlong': { baseM: 1531, topM: 2106, avgSeasonSnowCm: 59 },
  'genting': { baseM: 1660, topM: 2104, avgSeasonSnowCm: 59 },
  'thaiwoo': { baseM: 1654, topM: 2162, avgSeasonSnowCm: 52 },
  'fulong': { baseM: 1293, topM: 1719, avgSeasonSnowCm: 45 },
  'yinhe': { baseM: 1322, topM: 1632, avgSeasonSnowCm: 45 },
  'duolemeidi': { baseM: 1658, topM: 1970, avgSeasonSnowCm: 53 },
  'changchengling': { baseM: 1750, topM: 2022, avgSeasonSnowCm: 50 },
  'nanshan': { baseM: 71, topM: 248, avgSeasonSnowCm: 14 },
  'jundushan': { baseM: 103, topM: 342, avgSeasonSnowCm: 14 },
  'shijinglong': { baseM: 528, topM: 824, avgSeasonSnowCm: 24 },
  'yuyang': { baseM: 71, topM: 324, avgSeasonSnowCm: 9 },
  'huaibei': { baseM: 137, topM: 313, avgSeasonSnowCm: 11 },
  'jinshanling': { baseM: 1128, topM: 1654, avgSeasonSnowCm: 30 },
  'beidahu': { baseM: 505, topM: 1398, avgSeasonSnowCm: 74 },
  'songhuahu': { baseM: 315, topM: 908, avgSeasonSnowCm: 53 },
  'wanfeng': { baseM: 415, topM: 957, avgSeasonSnowCm: 75 },
  'changbaishan': { baseM: 866, topM: 966, avgSeasonSnowCm: 120 },
  'lianhuashan': { baseM: 251, topM: 382, avgSeasonSnowCm: 34 },
  'tiandingshan': { baseM: 272, topM: 361, avgSeasonSnowCm: 32 },
  'yabuli': { baseM: 453, topM: 998, avgSeasonSnowCm: 92 },
  'yabuli-xinti': { baseM: 482, topM: 1364, avgSeasonSnowCm: 101 },
  'maoershan': { baseM: 331, topM: 639, avgSeasonSnowCm: 51 },
  'koktokay': { baseM: 1673, topM: 3075, avgSeasonSnowCm: 202 },
  'jiangjunshan': { baseM: 849, topM: 1318, avgSeasonSnowCm: 100 },
  'hemu': { baseM: 1385, topM: 2766, avgSeasonSnowCm: 356 },
  'silkroad': { baseM: 1854, topM: 2946, avgSeasonSnowCm: 102 },
  'meilingu': { baseM: 1118, topM: 1588, avgSeasonSnowCm: 36 },
  'daqingshan': { baseM: 1201, topM: 1350, avgSeasonSnowCm: 31 },
  'aershan': { baseM: 1026, topM: 1056, avgSeasonSnowCm: 73 },
  'aoshan': { baseM: 1816, topM: 2615, avgSeasonSnowCm: 108 },
  'songmingyan': { baseM: 2430, topM: 2539, avgSeasonSnowCm: 86 },
  'xiling': { baseM: 2162, topM: 3205, avgSeasonSnowCm: 286 },
  'jiudingshan': { baseM: 2721, topM: 2967, avgSeasonSnowCm: 110 },
  'shennongjia': { baseM: 2242, topM: 2354, avgSeasonSnowCm: 112 },
  'funiushan': { baseM: 1560, topM: 1939, avgSeasonSnowCm: 57 },
  'laojieling': { baseM: 1284, topM: 1369, avgSeasonSnowCm: 41 },
  'tianlongchi': { baseM: 948, topM: 1053, avgSeasonSnowCm: 57 },
  'yuanrenshan': { baseM: 1041, topM: 1159, avgSeasonSnowCm: 52 },
  'longfengshan': { baseM: 535, topM: 550, avgSeasonSnowCm: 19 },
  'songding': { baseM: 994, topM: 1251, avgSeasonSnowCm: 33 },
  'songshanshaolin': { baseM: 435, topM: 465, avgSeasonSnowCm: 29 },
  'wangwushan': { baseM: null, topM: null, avgSeasonSnowCm: 27 },
  'longan': { baseM: 135, topM: 153, avgSeasonSnowCm: 13 },
  'anji': { baseM: 859, topM: 903, avgSeasonSnowCm: 45 },
};
