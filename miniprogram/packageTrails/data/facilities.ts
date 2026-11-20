// 自动生成，勿手改。来源：catalog/facilities.json，生成：node scripts/gen-facilities.mts
// 坐标为 GCJ-02（挂在缆车站上）；只收录官方雪道图 / 官网能确认的设施。
import { Facility } from '../../models/trails';

export const FACILITIES: Readonly<Record<string, readonly Facility[]>> = {
 "beidahu": [
  {
   "id": "dingmen",
   "name": "顶门小木屋 · %Arabica",
   "kinds": [
    "food",
    "cafe",
    "toilet"
   ],
   "where": "G 索上站",
   "latitude": 43.401868,
   "longitude": 126.610325,
   "source": "北大湖滑雪度假区 2025—2026 雪季雪道导览图",
   "sourceUrl": "https://www.beidahu.com/about/6.html",
   "sourceYear": 2025
  },
  {
   "id": "service-center",
   "name": "滑雪综合服务中心",
   "kinds": [
    "service"
   ],
   "where": "G 索下站",
   "latitude": 43.419562,
   "longitude": 126.618705,
   "source": "北大湖滑雪度假区 2025—2026 雪季雪道导览图",
   "sourceUrl": "https://www.beidahu.com/about/6.html",
   "sourceYear": 2025
  }
 ],
 "wanlong": [
  {
   "id": "lodge",
   "name": "万龙木屋",
   "kinds": [
    "food",
    "toilet"
   ],
   "where": "一索上站",
   "latitude": 40.956682,
   "longitude": 115.404133,
   "source": "萬龍度假天堂雪道全景图（2025.10 版，张家口市万龙运动旅游有限公司）",
   "sourceUrl": "https://skimap.org/skiareas/view/1181",
   "sourceYear": 2025
  },
  {
   "id": "loong-cafe",
   "name": "半山雪 · Loong Café",
   "kinds": [
    "cafe",
    "food",
    "toilet"
   ],
   "where": "二索上站",
   "latitude": 40.956606,
   "longitude": 115.403983,
   "source": "萬龍度假天堂雪道全景图（2025.10 版，张家口市万龙运动旅游有限公司）",
   "sourceUrl": "https://skimap.org/skiareas/view/1181",
   "sourceYear": 2025
  },
  {
   "id": "julong",
   "name": "聚龙殿 · 龙宫酒店",
   "kinds": [
    "service",
    "ticket",
    "rental",
    "food",
    "aid",
    "toilet"
   ],
   "where": "一索下站",
   "latitude": 40.969232,
   "longitude": 115.397297,
   "source": "萬龍度假天堂雪道全景图（2025.10 版，张家口市万龙运动旅游有限公司）",
   "sourceUrl": "https://skimap.org/skiareas/view/1181",
   "sourceYear": 2025
  }
 ],
 "genting": [
  {
   "id": "jinhuage",
   "name": "金花阁",
   "kinds": [
    "food",
    "cafe",
    "toilet",
    "aid"
   ],
   "where": "1索上站",
   "latitude": 40.952624,
   "longitude": 115.413598,
   "source": "密苑云顶乐园雪道图（2017）",
   "sourceUrl": "https://skimap.org/skimaps/view/14561",
   "sourceYear": 2017
  },
  {
   "id": "grand-hotel",
   "name": "云顶大酒店",
   "kinds": [
    "ticket",
    "food",
    "cafe",
    "toilet",
    "aid"
   ],
   "where": "1索下站",
   "latitude": 40.948736,
   "longitude": 115.434514,
   "source": "密苑云顶乐园雪道图（2017）",
   "sourceUrl": "https://skimap.org/skimaps/view/14561",
   "sourceYear": 2017
  },
  {
   "id": "genting-world",
   "name": "云顶世界",
   "kinds": [
    "ticket",
    "food",
    "cafe",
    "toilet"
   ],
   "where": "5索下站",
   "latitude": 40.956748,
   "longitude": 115.431564,
   "source": "密苑云顶乐园雪道图（2017）",
   "sourceUrl": "https://skimap.org/skimaps/view/14561",
   "sourceYear": 2017
  }
 ],
 "thaiwoo": [
  {
   "id": "peak-2160",
   "name": "2160 餐厅",
   "kinds": [
    "food",
    "toilet",
    "aid"
   ],
   "where": "4索 - 时空隧道上站",
   "latitude": 40.878035,
   "longitude": 115.436292,
   "source": "太舞滑雪小镇雪道图（2018）",
   "sourceUrl": "https://skimap.org/skimaps/view/14563",
   "sourceYear": 2018
  },
  {
   "id": "alpine-lodge",
   "name": "阿尔卑斯小屋（4 索中站）",
   "kinds": [
    "food",
    "aid"
   ],
   "where": "4索 - 时空隧道 中站",
   "latitude": 40.881398,
   "longitude": 115.441471,
   "source": "太舞滑雪小镇雪道图（2018）",
   "sourceUrl": "https://skimap.org/skimaps/view/14563",
   "sourceYear": 2018
  },
  {
   "id": "galaxy-top",
   "name": "9 索上站",
   "kinds": [
    "toilet"
   ],
   "where": "9索 - 星际快车上站",
   "latitude": 40.87724,
   "longitude": 115.455456,
   "source": "太舞滑雪小镇雪道图（2018）",
   "sourceUrl": "https://skimap.org/skimaps/view/14563",
   "sourceYear": 2018
  },
  {
   "id": "galaxy-bottom",
   "name": "9 索下站",
   "kinds": [
    "food"
   ],
   "where": "9索 - 星际快车下站",
   "latitude": 40.88449,
   "longitude": 115.453437,
   "source": "太舞滑雪小镇雪道图（2018）",
   "sourceUrl": "https://skimap.org/skimaps/view/14563",
   "sourceYear": 2018
  },
  {
   "id": "village",
   "name": "太舞小镇服务区（4 索下站）",
   "kinds": [
    "service",
    "ticket",
    "rental",
    "toilet",
    "aid"
   ],
   "where": "4索 - 时空隧道下站",
   "latitude": 40.891997,
   "longitude": 115.450509,
   "source": "太舞滑雪小镇雪道图（2018）",
   "sourceUrl": "https://skimap.org/skimaps/view/14563",
   "sourceYear": 2018
  }
 ],
 "songhuahu": [
  {
   "id": "jilin-one",
   "name": "吉林 ONE",
   "kinds": [
    "food",
    "toilet"
   ],
   "where": "A索上站",
   "latitude": 43.663608,
   "longitude": 126.625298,
   "source": "松花湖度假区雪道图（2025）",
   "sourceUrl": "https://skimap.org/skimaps/view/42548",
   "sourceYear": 2025
  },
  {
   "id": "service-center",
   "name": "滑雪服务中心",
   "kinds": [
    "service",
    "ticket",
    "rental",
    "aid",
    "toilet"
   ],
   "where": "A索下站",
   "latitude": 43.685173,
   "longitude": 126.625409,
   "source": "松花湖度假区雪道图（2025）",
   "sourceUrl": "https://skimap.org/skimaps/view/42548",
   "sourceYear": 2025
  }
 ],
 "fulong": [
  {
   "id": "sijiting",
   "name": "四季厅（滑雪服务大厅）",
   "kinds": [
    "service",
    "ticket",
    "rental",
    "food",
    "cafe",
    "toilet"
   ],
   "where": "L1 索下站",
   "latitude": 40.97801,
   "longitude": 115.306454,
   "source": "富龙滑雪场总览地图（2025 版）",
   "sourceUrl": "https://skimap.org/skimaps/view/43408",
   "sourceYear": 2025
  },
  {
   "id": "lanshan",
   "name": "岚山餐厅",
   "kinds": [
    "food",
    "aid",
    "toilet"
   ],
   "where": "L1 索上站",
   "latitude": 40.966122,
   "longitude": 115.308102,
   "source": "富龙滑雪场总览地图（2025 版）",
   "sourceUrl": "https://skimap.org/skimaps/view/43408",
   "sourceYear": 2025
  }
 ],
 "yinhe": [
  {
   "id": "xuejudating",
   "name": "雪具大厅",
   "kinds": [
    "service",
    "rental"
   ],
   "where": "缆车A下站",
   "latitude": 40.99976,
   "longitude": 115.308442,
   "source": "翠云山银河滑雪场雪道图（2025 版）",
   "sourceUrl": "https://skimap.org/skimaps/view/43436",
   "sourceYear": 2025
  }
 ],
 "duolemeidi": [
  {
   "id": "base-lodge",
   "name": "缆车下站服务楼",
   "kinds": [
    "service",
    "rental",
    "food",
    "toilet"
   ],
   "where": "1号高速缆车下站",
   "latitude": 40.840035,
   "longitude": 115.385184,
   "source": "多乐美地滑雪地图 DUOLEMEIDI SKI MAP（塞北雪山公园）",
   "sourceUrl": "https://skimap.org/skimaps/view/43418",
   "sourceYear": 2017
  },
  {
   "id": "first-aid",
   "name": "急救中心",
   "kinds": [
    "aid"
   ],
   "where": "1号高速缆车下站",
   "latitude": 40.840035,
   "longitude": 115.385184,
   "source": "多乐美地滑雪地图 DUOLEMEIDI SKI MAP（塞北雪山公园）",
   "sourceUrl": "https://skimap.org/skimaps/view/43418",
   "sourceYear": 2017
  }
 ],
 "shijinglong": [
  {
   "id": "medical",
   "name": "医务室",
   "kinds": [
    "aid"
   ],
   "where": "2人吊椅B下站",
   "latitude": 40.523644,
   "longitude": 115.968633,
   "source": "万科石京龙滑雪场雪道图 2020-2021",
   "sourceUrl": "https://skimap.org/skimaps/view/30644",
   "sourceYear": 2020
  }
 ],
 "yuyang": [
  {
   "id": "a-base",
   "name": "四人吊车下站 · 洗手间/医务室",
   "kinds": [
    "toilet",
    "aid"
   ],
   "where": "A索下站",
   "latitude": 40.078759,
   "longitude": 117.149131,
   "source": "北京渔阳国际度假村导览图",
   "sourceUrl": "https://skimap.org/skimaps/view/43468",
   "sourceYear": 2025
  }
 ],
 "huaibei": [
  {
   "id": "infirmary",
   "name": "医务室",
   "kinds": [
    "aid"
   ],
   "where": "双人吊椅下站",
   "latitude": 40.446234,
   "longitude": 116.661365,
   "source": "北京怀北国际滑雪场雪道示意图",
   "sourceUrl": "https://skimap.org/skimaps/view/15194",
   "sourceYear": 2018
  },
  {
   "id": "gear-hall",
   "name": "雪具服务大厅",
   "kinds": [
    "rental",
    "ticket",
    "service",
    "food",
    "toilet"
   ],
   "where": "双人吊椅下站",
   "latitude": 40.446234,
   "longitude": 116.661365,
   "source": "北京怀北国际滑雪场雪道示意图",
   "sourceUrl": "https://skimap.org/skimaps/view/15194",
   "sourceYear": 2018
  }
 ],
 "wanfeng": [
  {
   "id": "mtn-service",
   "name": "山地运动服务中心",
   "kinds": [
    "service",
    "ticket",
    "cafe",
    "toilet"
   ],
   "where": "C索下站",
   "latitude": 41.655711,
   "longitude": 125.967485,
   "source": "万峰通化滑雪度假区滑雪场路线导视图",
   "sourceUrl": "https://skimap.org/skimaps/view/37923",
   "sourceYear": 2023
  },
  {
   "id": "banshan",
   "name": "伴山餐厅",
   "kinds": [
    "food",
    "cafe",
    "toilet"
   ],
   "where": "A索上站",
   "latitude": 41.651356,
   "longitude": 125.955935,
   "source": "万峰通化滑雪度假区滑雪场路线导视图",
   "sourceUrl": "https://skimap.org/skimaps/view/37923",
   "sourceYear": 2023
  }
 ],
 "changbaishan": [
  {
   "id": "visitor-hall",
   "name": "游客滑雪大厅",
   "kinds": [
    "food",
    "cafe",
    "toilet"
   ],
   "where": "Lift D下站",
   "latitude": 41.966366,
   "longitude": 127.522475,
   "source": "长白山华美胜地国际度假区雪道路线图（WILD WORLD 山地滑雪场）",
   "sourceUrl": "https://skimap.org/skimaps/view/43412",
   "sourceYear": 2025
  },
  {
   "id": "clubmed-hall",
   "name": "CLUB MED 滑雪大厅 · 医务室",
   "kinds": [
    "aid"
   ],
   "where": "Lift C下站",
   "latitude": 41.96618,
   "longitude": 127.521532,
   "source": "长白山华美胜地国际度假区雪道路线图（WILD WORLD 山地滑雪场）",
   "sourceUrl": "https://skimap.org/skimaps/view/43412",
   "sourceYear": 2025
  }
 ],
 "yabuli": [
  {
   "id": "tourist-center",
   "name": "游客服务中心",
   "kinds": [
    "service",
    "ticket",
    "rental",
    "food",
    "cafe",
    "toilet"
   ],
   "where": "A索下站",
   "latitude": 44.781298,
   "longitude": 128.451739,
   "source": "亚布力阳光滑雪场雪道图（2025）",
   "sourceUrl": "https://skimap.org/skimaps/view/43411",
   "sourceYear": 2025
  },
  {
   "id": "muyunlou",
   "name": "沐云楼高山精品酒店",
   "kinds": [
    "food",
    "cafe",
    "toilet"
   ],
   "where": "A索上站",
   "latitude": 44.776535,
   "longitude": 128.428404,
   "source": "亚布力阳光滑雪场雪道图（2025）",
   "sourceUrl": "https://skimap.org/skimaps/view/43411",
   "sourceYear": 2025
  }
 ],
 "koktokay": [
  {
   "id": "station3100",
   "name": "3100 滑雪驿站",
   "kinds": [
    "service",
    "food",
    "toilet"
   ],
   "where": "2索 红索上段上站",
   "latitude": 47.169059,
   "longitude": 90.092734,
   "source": "可可托海国际滑雪度假区雪道图（2023-2024雪季）",
   "sourceUrl": "https://skimap.org/skimaps/view/43413",
   "sourceYear": 2023
  },
  {
   "id": "station2900",
   "name": "2900 滑雪驿站",
   "kinds": [
    "service",
    "food",
    "toilet"
   ],
   "where": "4索 灰缆上站",
   "latitude": 47.190679,
   "longitude": 90.099617,
   "source": "可可托海国际滑雪度假区雪道图（2023-2024雪季）",
   "sourceUrl": "https://skimap.org/skimaps/view/43413",
   "sourceYear": 2023
  },
  {
   "id": "station2500",
   "name": "2500 滑雪驿站",
   "kinds": [
    "service",
    "food",
    "toilet"
   ],
   "where": "2索 红索下段上站",
   "latitude": 47.18067,
   "longitude": 90.07388,
   "source": "可可托海国际滑雪度假区雪道图（2023-2024雪季）",
   "sourceUrl": "https://skimap.org/skimaps/view/43413",
   "sourceYear": 2023
  },
  {
   "id": "xijie48",
   "name": "西街48",
   "kinds": [
    "service",
    "food",
    "toilet"
   ],
   "where": "4索 灰缆下站",
   "latitude": 47.194183,
   "longitude": 90.07525,
   "source": "可可托海国际滑雪度假区雪道图（2023-2024雪季）",
   "sourceUrl": "https://skimap.org/skimaps/view/43413",
   "sourceYear": 2023
  },
  {
   "id": "hall2200",
   "name": "2200 滑雪服务大厅",
   "kinds": [
    "service",
    "ticket",
    "food",
    "toilet"
   ],
   "where": "2索 红索下段下站",
   "latitude": 47.189707,
   "longitude": 90.058993,
   "source": "可可托海国际滑雪度假区雪道图（2023-2024雪季）",
   "sourceUrl": "https://skimap.org/skimaps/view/43413",
   "sourceYear": 2023
  },
  {
   "id": "hall1900",
   "name": "1900 滑雪服务大厅",
   "kinds": [
    "service",
    "ticket",
    "food",
    "toilet"
   ],
   "where": "1索下站",
   "latitude": 47.18951,
   "longitude": 90.033939,
   "source": "可可托海国际滑雪度假区雪道图（2023-2024雪季）",
   "sourceUrl": "https://skimap.org/skimaps/view/43413",
   "sourceYear": 2023
  }
 ],
 "jiangjunshan": [
  {
   "id": "guangmingding",
   "name": "光明顶游客服务中心",
   "kinds": [
    "service",
    "food",
    "toilet"
   ],
   "where": "3号箱式缆车上站",
   "latitude": 47.829732,
   "longitude": 88.170266,
   "source": "将军山国际滑雪度假区滑雪地图",
   "sourceUrl": "https://skimap.org/skimaps/view/43437",
   "sourceYear": 2024
  },
  {
   "id": "servicecenterb",
   "name": "游客服务中心B区",
   "kinds": [
    "service",
    "ticket",
    "food",
    "toilet"
   ],
   "where": "3号箱式缆车下站",
   "latitude": 47.841087,
   "longitude": 88.16081,
   "source": "将军山国际滑雪度假区滑雪地图",
   "sourceUrl": "https://skimap.org/skimaps/view/43437",
   "sourceYear": 2024
  },
  {
   "id": "xuejudating",
   "name": "雪具大厅",
   "kinds": [
    "service",
    "ticket",
    "rental",
    "food",
    "toilet"
   ],
   "where": "5号箱式缆车下站",
   "latitude": 47.811151,
   "longitude": 88.145396,
   "source": "将军山国际滑雪度假区滑雪地图",
   "sourceUrl": "https://skimap.org/skimaps/view/43437",
   "sourceYear": 2024
  }
 ],
 "hemu": [
  {
   "id": "xiqu",
   "name": "西区服务大厅",
   "kinds": [
    "service",
    "ticket",
    "aid",
    "food",
    "toilet"
   ],
   "where": "3号索道下站",
   "latitude": 48.586214,
   "longitude": 87.536762,
   "source": "禾木吉克普林国际滑雪度假区导视图",
   "sourceUrl": "https://skimap.org/skimaps/view/43414",
   "sourceYear": 2025
  },
  {
   "id": "dongqu",
   "name": "东区服务大厅",
   "kinds": [
    "service",
    "ticket",
    "aid",
    "food",
    "toilet"
   ],
   "where": "1号索道下站",
   "latitude": 48.588249,
   "longitude": 87.561059,
   "source": "禾木吉克普林国际滑雪度假区导视图",
   "sourceUrl": "https://skimap.org/skimaps/view/43414",
   "sourceYear": 2025
  },
  {
   "id": "feiyuntai",
   "name": "飞云台服务中心",
   "kinds": [
    "service",
    "aid",
    "food",
    "toilet"
   ],
   "where": "3号索道上站",
   "latitude": 48.601858,
   "longitude": 87.544864,
   "source": "禾木吉克普林国际滑雪度假区导视图",
   "sourceUrl": "https://skimap.org/skimaps/view/43414",
   "sourceYear": 2025
  },
  {
   "id": "wangyuntai",
   "name": "望云台服务中心",
   "kinds": [
    "service",
    "aid",
    "food",
    "toilet"
   ],
   "where": "1号索道上站",
   "latitude": 48.607034,
   "longitude": 87.555912,
   "source": "禾木吉克普林国际滑雪度假区导视图",
   "sourceUrl": "https://skimap.org/skimaps/view/43414",
   "sourceYear": 2025
  },
  {
   "id": "guanyuntai",
   "name": "观云台服务中心",
   "kinds": [
    "service",
    "aid",
    "food",
    "toilet"
   ],
   "where": "4号索道上站",
   "latitude": 48.619395,
   "longitude": 87.552646,
   "source": "禾木吉克普林国际滑雪度假区导视图",
   "sourceUrl": "https://skimap.org/skimaps/view/43414",
   "sourceYear": 2025
  },
  {
   "id": "hemuzhidian",
   "name": "禾木之巅服务中心",
   "kinds": [
    "service",
    "aid",
    "food",
    "toilet"
   ],
   "where": "6号索道上站",
   "latitude": 48.630274,
   "longitude": 87.557246,
   "source": "禾木吉克普林国际滑雪度假区导视图",
   "sourceUrl": "https://skimap.org/skimaps/view/43414",
   "sourceYear": 2025
  }
 ],
 "silkroad": [
  {
   "id": "aiwenmuwu",
   "name": "艾文木屋",
   "kinds": [
    "food"
   ],
   "where": "3号索上站",
   "latitude": 43.429359,
   "longitude": 87.415237,
   "source": "丝绸之路国际度假区雪道全景图",
   "sourceUrl": "https://skimap.org/skimaps/view/21680",
   "sourceYear": 2018
  }
 ]
};
