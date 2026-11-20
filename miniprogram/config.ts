/**
 * 云开发环境 ID（微信开发者工具 → 云开发控制台 → 环境 ID）。
 * 留空时使用演示预报数据，不调用云函数。
 */
export const CLOUD_ENV_ID = 'cloud1-d4ggi2q8g371c1487';

/**
 * 是否向用户展示缆车/雪道开放状态。
 * 暂无可持续维护的真实数据源，关闭以免展示演示数据误导用户；录入后台与 conditions 云函数保留。
 */
export const SHOW_FACILITY_STATUS = false;

/**
 * 首页布局（对比中，定稿后删掉另一套）：
 * - 'hot'：方案 2，全国粉雪榜前 5 + 地区格
 * - 'regions'：方案 1，本周最多大卡片 + 有雪地区卡片 + 暂无降雪地区列表
 */
export type HomeLayout = 'hot' | 'regions';
export const HOME_LAYOUT: HomeLayout = 'regions';

export const FORECAST_FUNCTION_NAME = 'forecast';

export const CONDITIONS_FUNCTION_NAME = 'conditions';
