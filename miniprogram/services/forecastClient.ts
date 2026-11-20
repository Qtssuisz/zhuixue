import { FORECAST_FUNCTION_NAME } from '../config';
import { ForecastLocation, ForecastResponse } from '../models/forecast';
import { parseForecastResponse } from '../utils/forecast';

export interface ForecastClient {
  fetchForecasts(locations: ForecastLocation[]): Promise<ForecastResponse>;
}

export function createCloudForecastClient(): ForecastClient {
  return {
    async fetchForecasts(locations) {
      const response = await wx.cloud.callFunction({ name: FORECAST_FUNCTION_NAME, data: { locations } });
      return parseForecastResponse(response.result);
    },
  };
}
