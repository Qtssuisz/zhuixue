"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.QWeatherHttpError = exports.QWeatherParseError = void 0;
exports.chinaDateKey = chinaDateKey;
exports.parseDailyResponse = parseDailyResponse;
exports.buildDailyUrl = buildDailyUrl;
exports.fetchDailyForecast = fetchDailyForecast;
/** 1mm 液态降水约等于 1cm 积雪（10:1 雪水比，常用近似）。 */
const SNOW_CM_PER_MM_WATER = 1;
/** 雨夹雪按一半计入降雪。 */
const MIXED_SNOW_FRACTION = 0.5;
const MS_TO_KMH = 3.6;
/** 中国大陆统一 UTC+8，无夏令时。 */
const CHINA_UTC_OFFSET_MS = 8 * 60 * 60 * 1000;
class QWeatherParseError extends Error {
    constructor(path, reason) {
        super(`qweather response invalid at ${path}: ${reason}`);
        this.name = 'QWeatherParseError';
    }
}
exports.QWeatherParseError = QWeatherParseError;
class QWeatherHttpError extends Error {
    constructor(status, detail) {
        super(`qweather http ${status}: ${detail}`);
        this.status = status;
        this.name = 'QWeatherHttpError';
    }
}
exports.QWeatherHttpError = QWeatherHttpError;
function field(value, key, path) {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        throw new QWeatherParseError(path, 'expected object');
    }
    return value[key];
}
function num(value, path) {
    if (typeof value !== 'number' || !Number.isFinite(value))
        throw new QWeatherParseError(path, 'expected number');
    return value;
}
function str(value, path) {
    if (typeof value !== 'string')
        throw new QWeatherParseError(path, 'expected string');
    return value;
}
function measure(value, expectedUnit, path) {
    const unit = str(field(value, 'unit', path), `${path}.unit`);
    if (unit !== expectedUnit)
        throw new QWeatherParseError(`${path}.unit`, `expected ${expectedUnit}, got ${unit}`);
    return num(field(value, 'value', path), `${path}.value`);
}
function snowCmFromHalfDay(half, path) {
    const precip = field(half, 'precipitation', path);
    const ppath = `${path}.precipitation`;
    const type = str(field(precip, 'type', ppath), `${ppath}.type`);
    const amountMm = Math.max(0, measure(field(precip, 'amount', ppath), 'mm', `${ppath}.amount`));
    if (type === 'snow')
        return amountMm * SNOW_CM_PER_MM_WATER;
    if (type === 'mixed')
        return amountMm * SNOW_CM_PER_MM_WATER * MIXED_SNOW_FRACTION;
    return 0;
}
function windKmhFromHalfDay(half, path) {
    const speed = field(field(half, 'wind', path), 'speed', `${path}.wind`);
    return measure(speed, 'm/s', `${path}.wind.speed`) * MS_TO_KMH;
}
/** UTC ISO 时间 → 中国本地日期 YYYY-MM-DD */
function chinaDateKey(isoUtc) {
    const ms = Date.parse(isoUtc);
    if (Number.isNaN(ms))
        throw new QWeatherParseError('forecastStartTime', `invalid time ${isoUtc}`);
    return new Date(ms + CHINA_UTC_OFFSET_MS).toISOString().slice(0, 10);
}
const round1 = (n) => Math.round(n * 10) / 10;
function parseDailyResponse(body) {
    const days = field(body, 'days', '$');
    if (!Array.isArray(days))
        throw new QWeatherParseError('$.days', 'expected array');
    return days.map((day, i) => {
        const path = `$.days[${i}]`;
        const daytime = field(day, 'daytime', path);
        const nighttime = field(day, 'nighttime', path);
        const start = str(field(daytime, 'forecastStartTime', `${path}.daytime`), `${path}.daytime.forecastStartTime`);
        const snow = snowCmFromHalfDay(daytime, `${path}.daytime`) + snowCmFromHalfDay(nighttime, `${path}.nighttime`);
        const wind = Math.max(windKmhFromHalfDay(daytime, `${path}.daytime`), windKmhFromHalfDay(nighttime, `${path}.nighttime`));
        return {
            date: chinaDateKey(start),
            snowfallCm: round1(snow),
            tempMinC: Math.round(measure(field(day, 'temperatureMin', path), '°C', `${path}.temperatureMin`)),
            tempMaxC: Math.round(measure(field(day, 'temperatureMax', path), '°C', `${path}.temperatureMax`)),
            windKmh: Math.round(wind),
        };
    });
}
const API_HOST_PATTERN = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i;
function buildDailyUrl(config, latitude, longitude) {
    if (!API_HOST_PATTERN.test(config.apiHost))
        throw new Error(`invalid QWeather API host: ${config.apiHost}`);
    const lat = latitude.toFixed(2);
    const lng = longitude.toFixed(2);
    return `https://${config.apiHost}/weather/v1/daily/${lat}/${lng}?days=${config.days}&lang=zh`;
}
async function fetchDailyForecast(fetchImpl, config, latitude, longitude) {
    const response = await fetchImpl(buildDailyUrl(config, latitude, longitude), {
        headers: { 'X-QW-Api-Key': config.apiKey, 'Accept-Encoding': 'gzip' },
    });
    if (!response.ok) {
        const detail = (await response.text()).slice(0, 200);
        throw new QWeatherHttpError(response.status, detail);
    }
    return parseDailyResponse(await response.json());
}
