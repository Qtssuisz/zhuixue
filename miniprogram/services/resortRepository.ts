import { CLOUD_ENV_ID } from '../config';
import { buildMockResorts } from '../data/mockResorts';
import { ResortConditions } from '../models/conditions';
import { Resort } from '../models/types';
import { mergeConditions } from '../utils/conditions';
import { markForecastUnavailable, mergeForecasts } from '../utils/forecast';
import { ConditionsClient, createCloudConditionsClient } from './conditionsClient';
import { createCloudForecastClient, ForecastClient, withOfflineCache } from './forecastClient';

/** 数据访问边界：页面只依赖这个接口。 */
export interface ResortRepository {
  /** fresh 为 true 时跳过缓存（下拉刷新用） */
  listResorts(fresh?: boolean): Promise<Resort[]>;
  getResort(id: string): Promise<Resort>;
}

/** 页面间切换复用同一份数据，避免重复调用云函数；预报本身约每小时更新一次 */
export const LIST_CACHE_TTL_MS = 2 * 60 * 1000;

export class ResortNotFoundError extends Error {
  constructor(id: string) {
    super(`resort not found: ${id}`);
    this.name = 'ResortNotFoundError';
  }
}

function findOrThrow(resorts: Resort[], id: string): Resort {
  const resort = resorts.find((item) => item.id === id);
  if (!resort) throw new ResortNotFoundError(id);
  return resort;
}

export function createMockRepository(now: () => Date = () => new Date()): ResortRepository {
  return {
    async listResorts() {
      return buildMockResorts(now());
    },
    async getResort(id) {
      return findOrThrow(buildMockResorts(now()), id);
    },
  };
}

/**
 * 预报来自 forecast 云函数（Open-Meteo，云端定时拉取），雪况与开放状态来自 conditions 云函数（运营录入）。
 * 两者并行加载、互不影响：任一失败时该部分回落（预报标记 unavailable，雪况保持演示数据），页面照常展示。
 */
export function createLiveRepository(
  forecastClient: ForecastClient,
  conditionsClient: ConditionsClient,
  now: () => Date = () => new Date(),
): ResortRepository {
  async function withForecast(resorts: Resort[]): Promise<Resort[]> {
    try {
      return mergeForecasts(resorts, await forecastClient.fetchForecasts());
    } catch (error) {
      console.error('[forecast] fetch failed', error);
      return markForecastUnavailable(resorts);
    }
  }

  async function liveConditions(): Promise<ResortConditions[]> {
    try {
      return await conditionsClient.list();
    } catch (error) {
      console.error('[conditions] fetch failed', error);
      return [];
    }
  }

  async function load(resorts: Resort[]): Promise<Resort[]> {
    const [withLiveForecast, conditions] = await Promise.all([withForecast(resorts), liveConditions()]);
    return mergeConditions(withLiveForecast, conditions);
  }

  let cache: { at: number; resorts: Promise<Resort[]> } | null = null;

  function listResorts(fresh = false): Promise<Resort[]> {
    const at = now().getTime();
    if (!fresh && cache && at - cache.at < LIST_CACHE_TTL_MS) return cache.resorts;
    const resorts = load(buildMockResorts(now()));
    cache = { at, resorts };
    // 失败的请求不留在缓存里，下次重新拉取
    resorts.catch(() => { cache = null; });
    return resorts;
  }

  return {
    listResorts,
    async getResort(id) {
      return findOrThrow(await listResorts(), id);
    },
  };
}

export const conditionsClient: ConditionsClient | null = CLOUD_ENV_ID ? createCloudConditionsClient() : null;

export const resortRepository: ResortRepository = conditionsClient
  ? createLiveRepository(withOfflineCache(createCloudForecastClient()), conditionsClient)
  : createMockRepository();
