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
 ]
};
