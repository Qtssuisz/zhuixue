import { DailyForecast, FacilityStatus, Region, Resort, TrailDifficulty } from '../models/types';
import { toDateKey } from '../utils/snow';

/**
 * 演示用数据：雪场名称真实，坐标为近似值，雪况/预报/开放状态均为虚构。
 * 接入真实数据源后应删除本文件。
 */
interface ResortSeed {
  id: string;
  name: string;
  region: Region;
  province: string;
  latitude: number;
  longitude: number;
  baseElevationM: number;
  summitElevationM: number;
  snowDepthCm: number;
  snowfall24hCm: number;
  dailySnowCm: number[];
  baseTempC: number;
  lifts: string[];
  trails: [string, TrailDifficulty][];
  webcams: string[];
}

const SEEDS: ResortSeed[] = [
  {
    id: 'wanlong', name: '万龙滑雪场', region: '崇礼', province: '河北',
    latitude: 40.958, longitude: 115.397, baseElevationM: 1590, summitElevationM: 2110,
    snowDepthCm: 85, snowfall24hCm: 3, dailySnowCm: [0, 2, 12, 6, 0, 0, 1], baseTempC: -12,
    lifts: ['龙脊快线', '银龙快线', '金龙缆车', '揽月快线'],
    trails: [['龙脊', 'advanced'], ['银龙', 'intermediate'], ['金龙', 'beginner'], ['龙门', 'expert'], ['公园', 'park']],
    webcams: ['山顶', '雪具大厅'],
  },
  {
    id: 'thaiwoo', name: '太舞滑雪小镇', region: '崇礼', province: '河北',
    latitude: 40.925, longitude: 115.475, baseElevationM: 1640, summitElevationM: 2160,
    snowDepthCm: 72, snowfall24hCm: 1, dailySnowCm: [0, 1, 9, 4, 0, 0, 0], baseTempC: -11,
    lifts: ['太舞1号', '太舞2号', '太舞缆车'],
    trails: [['云中', 'intermediate'], ['飞翔', 'advanced'], ['初级区', 'beginner'], ['地形公园', 'park']],
    webcams: ['山顶'],
  },
  {
    id: 'genting', name: '云顶滑雪公园', region: '崇礼', province: '河北',
    latitude: 40.961, longitude: 115.462, baseElevationM: 1580, summitElevationM: 2100,
    snowDepthCm: 90, snowfall24hCm: 2, dailySnowCm: [0, 2, 10, 5, 0, 0, 1], baseTempC: -12,
    lifts: ['云顶1号', '云顶2号', '云顶3号'],
    trails: [['奥运坡面障碍', 'park'], ['云顶大道', 'intermediate'], ['密苑', 'advanced']],
    webcams: ['U型场地', '山顶'],
  },
  {
    id: 'beidahu', name: '北大湖滑雪度假区', region: '吉林', province: '吉林',
    latitude: 43.420, longitude: 126.615, baseElevationM: 530, summitElevationM: 1408,
    snowDepthCm: 110, snowfall24hCm: 8, dailySnowCm: [6, 14, 18, 3, 0, 2, 5], baseTempC: -18,
    lifts: ['主峰缆车', '北坡快线', '南坡快线', '初级魔毯'],
    trails: [['主峰', 'expert'], ['北坡', 'advanced'], ['南坡', 'intermediate'], ['初级道', 'beginner']],
    webcams: ['主峰', '山脚'],
  },
  {
    id: 'songhuahu', name: '松花湖滑雪场', region: '吉林', province: '吉林',
    latitude: 43.682, longitude: 126.661, baseElevationM: 260, summitElevationM: 935,
    snowDepthCm: 95, snowfall24hCm: 5, dailySnowCm: [4, 11, 15, 2, 0, 1, 4], baseTempC: -17,
    lifts: ['青山缆车', '大青山快线', '湖景快线'],
    trails: [['青山', 'advanced'], ['湖景', 'intermediate'], ['新手区', 'beginner']],
    webcams: ['山顶'],
  },
  {
    id: 'yabuli', name: '亚布力滑雪旅游度假区', region: '黑龙江', province: '黑龙江',
    latitude: 44.780, longitude: 128.470, baseElevationM: 450, summitElevationM: 1374,
    snowDepthCm: 100, snowfall24hCm: 4, dailySnowCm: [3, 8, 11, 6, 1, 0, 2], baseTempC: -20,
    lifts: ['大锅盔缆车', '二锅盔快线'],
    trails: [['大锅盔', 'expert'], ['二锅盔', 'advanced'], ['旅游道', 'beginner']],
    webcams: ['大锅盔'],
  },
  {
    id: 'koktokay', name: '可可托海国际滑雪场', region: '新疆', province: '新疆',
    latitude: 47.200, longitude: 89.700, baseElevationM: 1200, summitElevationM: 2500,
    snowDepthCm: 150, snowfall24hCm: 15, dailySnowCm: [20, 25, 8, 0, 0, 12, 18], baseTempC: -22,
    lifts: ['1号缆车', '2号快线', '3号快线'],
    trails: [['天堂之路', 'expert'], ['粉雪林道', 'advanced'], ['中级大道', 'intermediate']],
    webcams: ['山顶', '中站'],
  },
  {
    id: 'jiangjunshan', name: '将军山国际滑雪度假区', region: '新疆', province: '新疆',
    latitude: 47.857, longitude: 88.085, baseElevationM: 1030, summitElevationM: 1600,
    snowDepthCm: 120, snowfall24hCm: 10, dailySnowCm: [12, 18, 6, 0, 0, 8, 14], baseTempC: -21,
    lifts: ['将军缆车', '城市快线'],
    trails: [['将军道', 'advanced'], ['城市之光', 'intermediate'], ['儿童区', 'beginner']],
    webcams: ['山顶'],
  },
];

const STATUS_CYCLE: FacilityStatus[] = ['open', 'open', 'open', 'hold', 'closed'];

function statusAt(index: number, offset: number): FacilityStatus {
  return STATUS_CYCLE[(index + offset) % STATUS_CYCLE.length];
}

function buildForecast(seed: ResortSeed, today: Date): DailyForecast[] {
  return seed.dailySnowCm.map((snowfallCm, dayOffset) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + dayOffset);
    const swing = (dayOffset % 3) - 1;
    return {
      date: toDateKey(date),
      snowfallCm,
      tempMinC: seed.baseTempC - 6 + swing,
      tempMaxC: seed.baseTempC + 2 + swing,
      windKmh: 10 + ((dayOffset * 7 + seed.name.length) % 25),
    };
  });
}

export function buildMockResorts(now: Date): Resort[] {
  const updatedAt = now.toISOString();
  return SEEDS.map((seed, seedIndex) => ({
    id: seed.id,
    name: seed.name,
    region: seed.region,
    province: seed.province,
    latitude: seed.latitude,
    longitude: seed.longitude,
    baseElevationM: seed.baseElevationM,
    summitElevationM: seed.summitElevationM,
    snowDepthCm: seed.snowDepthCm,
    snowfall24hCm: seed.snowfall24hCm,
    updatedAt,
    forecast: buildForecast(seed, now),
    forecastSource: 'demo',
    forecastAttribution: null,
    conditionsSource: 'demo',
    conditionsUpdatedAt: null,
    lifts: seed.lifts.map((name, i) => ({ id: `${seed.id}-lift-${i}`, name, status: statusAt(i, seedIndex) })),
    trails: seed.trails.map(([name, difficulty], i) => ({
      id: `${seed.id}-trail-${i}`, name, difficulty, status: statusAt(i, seedIndex + 1),
    })),
    webcams: seed.webcams.map((name, i) => ({ id: `${seed.id}-cam-${i}`, name, snapshotUrl: null, updatedAt: null })),
  }));
}
