/** 结构取自和风天气每日预报文档的返回示例，数值改为一个降雪日。 */
export function halfDay(start: string, type: string, mm: number, windMs: number) {
  return {
    forecastStartTime: start,
    forecastEndTime: start,
    condition: { text: '小雪', code: '400' },
    temperatureMax: { value: -5, unit: '°C' },
    temperatureMin: { value: -15, unit: '°C' },
    wind: { direction: { degree: 270, compass: 'w' }, speed: { value: windMs, unit: 'm/s' }, scale: 3 },
    windGustMax: { value: windMs * 2, unit: 'm/s' },
    precipitation: { amount: { value: mm, unit: 'mm' }, probability: 0.8, type },
    cloudCover: 0.9,
    humidity: 0.7,
  };
}

export function dailyBody() {
  return {
    metadata: { tag: 'x', attributions: ['https://developer.qweather.com/attribution.html'] },
    days: [
      {
        forecastStartTime: '2026-12-31T16:00Z',
        forecastEndTime: '2027-01-01T16:00Z',
        temperatureMax: { value: -4.6, unit: '°C' },
        temperatureMin: { value: -18.4, unit: '°C' },
        temperatureAvg: { value: -11, unit: '°C' },
        uvIndexMax: 2,
        // 北京时间 2027-01-01 07:00 = UTC 2026-12-31 23:00
        daytime: halfDay('2026-12-31T23:00Z', 'snow', 6.25, 5),
        nighttime: halfDay('2027-01-01T11:00Z', 'mixed', 4, 10),
      },
    ],
  };
}
