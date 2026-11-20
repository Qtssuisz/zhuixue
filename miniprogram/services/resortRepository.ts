import { CLOUD_ENV_ID } from '../config';
import { buildMockResorts } from '../data/mockResorts';
import { ResortConditions } from '../models/conditions';
import { Resort } from '../models/types';
import { mergeConditions } from '../utils/conditions';
import { markForecastUnavailable, mergeForecasts } from '../utils/forecast';
import { ConditionsClient, createCloudConditionsClient } from './conditionsClient';
import { createCloudForecastClient, ForecastClient } from './forecastClient';

/** 数据访问边界：页面只依赖这个接口。 */
export interface ResortRepository {
  listResorts(): Promise<Resort[]>;
  getResort(id: string): Promise<Resort>;
}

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
 * 预报来自 forecast 云函数（和风天气），雪况与开放状态来自 conditions 云函数（运营录入）。
 * 两者并行加载、互不影响：任一失败时该部分回落（预报标记 unavailable，雪况保持演示数据），页面照常展示。
 */
export function createLiveRepository(
  forecastClient: ForecastClient,
  conditionsClient: ConditionsClient,
  now: () => Date = () => new Date(),
): ResortRepository {
  async function withForecast(resorts: Resort[]): Promise<Resort[]> {
    const locations = resorts.map(({ id, latitude, longitude }) => ({ id, latitude, longitude }));
    try {
      return mergeForecasts(resorts, await forecastClient.fetchForecasts(locations));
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

  return {
    listResorts: () => load(buildMockResorts(now())),
    async getResort(id) {
      const resort = findOrThrow(buildMockResorts(now()), id);
      const [loaded] = await load([resort]);
      return loaded;
    },
  };
}

export const conditionsClient: ConditionsClient | null = CLOUD_ENV_ID ? createCloudConditionsClient() : null;

export const resortRepository: ResortRepository = conditionsClient
  ? createLiveRepository(createCloudForecastClient(), conditionsClient)
  : createMockRepository();
