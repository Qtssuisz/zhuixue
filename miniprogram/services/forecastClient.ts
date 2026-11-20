import { FORECAST_FUNCTION_NAME } from '../config';
import { ForecastResponse } from '../models/forecast';
import { parseForecastResponse } from '../utils/forecast';

export interface ForecastClient {
  /** 读取云端预计算好的全部雪场预报（不会实时调用外部天气接口） */
  fetchForecasts(): Promise<ForecastResponse>;
}

export function createCloudForecastClient(): ForecastClient {
  return {
    async fetchForecasts() {
      const response = await wx.cloud.callFunction({ name: FORECAST_FUNCTION_NAME, data: { action: 'list' } });
      return parseForecastResponse(response.result);
    },
  };
}
