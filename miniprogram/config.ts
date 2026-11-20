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

export const FORECAST_FUNCTION_NAME = 'forecast';

export const CONDITIONS_FUNCTION_NAME = 'conditions';

export const USER_FUNCTION_NAME = 'user';

/** 雪场官网公布的今日开放（目前仅北大湖） */
export const STATUS_FUNCTION_NAME = 'status';
