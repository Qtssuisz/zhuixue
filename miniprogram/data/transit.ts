// 自动生成，勿手改。来源：catalog/transit.json，生成：node scripts/gen-catalog.mjs
// 只收有来源、标明雪季的事实；不写建议，查不到的雪场没有条目。

export type TransitMode = 'rail' | 'airport' | 'city' | 'bus';

export interface TransitSchedule {
  /** 时段，如「12/6–3/9」「周末加开」 */
  label: string;
  /** 前往雪场的班次 */
  go: readonly string[];
  /** 离开雪场的班次 */
  back: readonly string[];
}

export interface TransitRoute {
  /** rail 高铁站接驳 / airport 机场 / city 城市直通车 / bus 公交专线 */
  mode: TransitMode;
  title: string;
  fare?: string;
  duration?: string;
  schedule?: readonly TransitSchedule[];
  notes?: readonly string[];
  booking?: string;
  /** 信息所属雪季，如 2025-26 */
  season: string;
  source: { name: string; url: string; date: string };
}

export const RESORT_TRANSIT: Readonly<Record<string, readonly TransitRoute[]>> = {
  "wanlong": [
    {
      "mode": "rail",
      "title": "太子城站 → 万龙",
      "fare": "免费",
      "duration": "约 15 分钟",
      "season": "2025-26",
      "source": {
        "name": "北京旅游网",
        "url": "https://www.visitbeijing.com.cn/article/4PGlJKDcIjF",
        "date": "2025-11-24"
      }
    },
    {
      "mode": "airport",
      "title": "张家口宁远机场 → 崇礼各雪场",
      "fare": "免费",
      "season": "2026-27",
      "source": {
        "name": "北京青年报（北京旅游网转载）",
        "url": "https://www.visitbeijing.com.cn/article/4Tz1g3yy7VA",
        "date": "2026-11-11"
      }
    }
  ],
  "genting": [
    {
      "mode": "rail",
      "title": "太子城站 → 云顶",
      "notes": [
        "接驳车班次与高铁到站时间匹配"
      ],
      "season": "2025-26",
      "source": {
        "name": "人民网（腾讯新闻转载）",
        "url": "https://news.qq.com/rain/a/20251107A052UW00",
        "date": "2025-11-07"
      }
    },
    {
      "mode": "airport",
      "title": "张家口宁远机场 → 崇礼各雪场",
      "fare": "免费",
      "season": "2026-27",
      "source": {
        "name": "北京青年报（北京旅游网转载）",
        "url": "https://www.visitbeijing.com.cn/article/4Tz1g3yy7VA",
        "date": "2026-11-11"
      }
    }
  ],
  "thaiwoo": [
    {
      "mode": "rail",
      "title": "太子城站 → 太舞",
      "notes": [
        "接驳车班次与高铁到站时间匹配"
      ],
      "season": "2025-26",
      "source": {
        "name": "人民网（腾讯新闻转载）",
        "url": "https://news.qq.com/rain/a/20251107A052UW00",
        "date": "2025-11-07"
      }
    },
    {
      "mode": "airport",
      "title": "张家口宁远机场 → 崇礼各雪场",
      "fare": "免费",
      "season": "2026-27",
      "source": {
        "name": "北京青年报（北京旅游网转载）",
        "url": "https://www.visitbeijing.com.cn/article/4Tz1g3yy7VA",
        "date": "2026-11-11"
      }
    }
  ],
  "fulong": [
    {
      "mode": "rail",
      "title": "崇礼站 → 崇礼各大雪场",
      "fare": "免费",
      "season": "2026-27",
      "source": {
        "name": "北京青年报（北京旅游网转载）",
        "url": "https://www.visitbeijing.com.cn/article/4Tz1g3yy7VA",
        "date": "2026-11-11"
      }
    },
    {
      "mode": "airport",
      "title": "张家口宁远机场 → 崇礼各雪场",
      "fare": "免费",
      "season": "2026-27",
      "source": {
        "name": "北京青年报（北京旅游网转载）",
        "url": "https://www.visitbeijing.com.cn/article/4Tz1g3yy7VA",
        "date": "2026-11-11"
      }
    }
  ],
  "yinhe": [
    {
      "mode": "rail",
      "title": "崇礼站 → 翠云山",
      "fare": "免费",
      "duration": "约 15 分钟",
      "notes": [
        "崇礼站出站左转约 3 分钟到接驳中心"
      ],
      "season": "2025-26",
      "source": {
        "name": "国铁北京局",
        "url": "https://m.thepaper.cn/newsDetail_forward_32115523",
        "date": "2025-12-05"
      }
    },
    {
      "mode": "airport",
      "title": "张家口宁远机场 → 崇礼各雪场",
      "fare": "免费",
      "season": "2026-27",
      "source": {
        "name": "北京青年报（北京旅游网转载）",
        "url": "https://www.visitbeijing.com.cn/article/4Tz1g3yy7VA",
        "date": "2026-11-11"
      }
    }
  ],
  "nanshan": [
    {
      "mode": "rail",
      "title": "密云站 → 南山",
      "fare": "免费",
      "booking": "时刻见公众号「北京南山滑雪场」→ 服务 → 高铁接驳",
      "season": "2025-26",
      "source": {
        "name": "北京旅游网",
        "url": "https://www.visitbeijing.com.cn/article/4PSTctSiUkg",
        "date": "2025-12-10"
      }
    },
    {
      "mode": "city",
      "title": "三元桥、五道口 → 南山 · 直通车",
      "fare": "往返 58 元",
      "schedule": [
        {
          "label": "每日发车",
          "go": [
            "三元桥 8:15",
            "五道口 8:30"
          ],
          "back": [
            "南山 17:30"
          ]
        }
      ],
      "notes": [
        "正式营业期间周一、周二往返 33 元（元旦、春节除外）"
      ],
      "booking": "至少提前一天预订：公众号「北京南山滑雪场」→ 服务 → 巴士预定 → 直通车",
      "season": "2025-26",
      "source": {
        "name": "北京旅游网",
        "url": "https://www.visitbeijing.com.cn/article/4PSTctSiUkg",
        "date": "2025-12-10"
      }
    },
    {
      "mode": "city",
      "title": "磁器口 → 南山 · 直通车",
      "fare": "往返 58 元",
      "schedule": [
        {
          "label": "班次",
          "go": [
            "磁器口 12:00"
          ],
          "back": [
            "南山 21:30"
          ]
        }
      ],
      "season": "2025-26",
      "source": {
        "name": "北京旅游网",
        "url": "https://www.visitbeijing.com.cn/article/4PSTctSiUkg",
        "date": "2025-12-10"
      }
    }
  ],
  "beidahu": [
    {
      "mode": "airport",
      "title": "长春龙嘉机场 → 北大湖 · T979 路",
      "fare": "单程 80 元（推广期 66 元）",
      "duration": "约 2 小时",
      "schedule": [
        {
          "label": "11/15–12/5",
          "go": [
            "11:00",
            "14:30",
            "16:00",
            "18:30"
          ],
          "back": [
            "8:00",
            "11:20",
            "13:00",
            "15:20"
          ]
        },
        {
          "label": "12/6–3/9",
          "go": [
            "11:00",
            "13:30",
            "14:30",
            "16:00",
            "17:00",
            "18:30",
            "20:00"
          ],
          "back": [
            "8:00",
            "9:50",
            "11:20",
            "13:00",
            "14:20",
            "15:20",
            "17:00"
          ]
        },
        {
          "label": "3/10–3/31",
          "go": [
            "13:30",
            "17:00"
          ],
          "back": [
            "9:50",
            "14:20"
          ]
        }
      ],
      "booking": "提前 30 天开售：微信服务号「吉林市机场巴士」（无手续费），或 T2 国内到达 5 号门自助机、到达层「吉林市公交售票处」",
      "season": "2025-26",
      "source": {
        "name": "吉林省文化和旅游厅",
        "url": "https://m.thepaper.cn/newsDetail_forward_31947519",
        "date": "2025-11-12"
      }
    }
  ],
  "songhuahu": [
    {
      "mode": "airport",
      "title": "长春龙嘉机场 → 松花湖 · T989 路",
      "fare": "单程 60 元（推广期 55 元）",
      "duration": "约 2 小时",
      "schedule": [
        {
          "label": "11/15–11/30、3/1–3/31",
          "go": [
            "15:00",
            "20:00"
          ],
          "back": [
            "10:00",
            "17:00"
          ]
        },
        {
          "label": "12/1–2/28",
          "go": [
            "11:00",
            "13:00",
            "15:00",
            "18:00",
            "20:00"
          ],
          "back": [
            "10:00",
            "13:00",
            "15:00",
            "17:00"
          ]
        }
      ],
      "booking": "提前 30 天开售：微信服务号「吉林市机场巴士」（无手续费），或 T2 国内到达 5 号门自助机、到达层「吉林市公交售票处」",
      "season": "2025-26",
      "source": {
        "name": "吉林省文化和旅游厅",
        "url": "https://m.thepaper.cn/newsDetail_forward_31947519",
        "date": "2025-11-12"
      }
    }
  ],
  "jiangjunshan": [
    {
      "mode": "bus",
      "title": "阿勒泰市区 → 将军山 · 雪场专线公交",
      "fare": "2 元，微信或支付宝扫码",
      "notes": [
        "解放路商圈党群服务中心发车，途经泊客阳光酒店、山麓酒店、泰熙酒店等，沿途招手即停",
        "每 30 分钟一班，从开板运行到夜场结束"
      ],
      "season": "2025-26",
      "source": {
        "name": "雪都融媒（网易转载）",
        "url": "https://www.163.com/dy/article/KF7NFD4S05148SSP.html",
        "date": "2025-11-25"
      }
    }
  ],
  "songmingyan": [
    {
      "mode": "city",
      "title": "兰州客运中心 → 松鸣岩 · 旅游直通车",
      "fare": "单程 45 元，往返 90 元",
      "duration": "2–2.5 小时",
      "schedule": [
        {
          "label": "每天",
          "go": [
            "7:30"
          ],
          "back": [
            "16:00"
          ]
        }
      ],
      "booking": "小程序「兰州客运中心出行在线」或现场购票",
      "season": "2025-26",
      "source": {
        "name": "中国甘肃网",
        "url": "https://gansu.gscn.com.cn/system/2025/11/27/013417905.shtml",
        "date": "2025-11-27"
      },
      "notes": [
        "周末、节假日加开 8:30、17:00 班次"
      ]
    }
  ],
  "shennongjia": [
    {
      "mode": "rail",
      "title": "兴山站 → 木鱼镇 → 神农架滑雪场",
      "notes": [
        "兴山站到兴山客运站，坐 808-1 路到木鱼镇",
        "木鱼镇到雪场有雪季免费直通车，约 20 分钟，停靠木鱼大酒店、木鱼游客集散中心",
        "雪场 15:00 停止入园"
      ],
      "season": "2025-26",
      "source": {
        "name": "武汉本地宝（腾讯新闻转载）",
        "url": "https://news.qq.com/rain/a/20251223A03KTH00",
        "date": "2025-12-23"
      }
    }
  ]
};
