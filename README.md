# 追雪（zhuixue）— 国内滑雪雪况小程序

对标 OpenSnow，服务国内雪场：降雪预报、雪况、摄像头、雪场地图、缆车/雪道开放状态。

## 运行

1. 安装「微信开发者工具」，导入本目录（`project.config.json` 已指向 `miniprogram/`，TS 由工具内置插件编译）。
2. appid 已配置在 `project.config.json`。
3. 本地检查：`npm install && npm run check`（类型检查 + 单元测试）。

## 接入和风天气实时预报

不配置时自动使用演示预报，页面会标注「演示预报」。

1. 在 [和风天气控制台](https://console.qweather.com) 创建项目，拿到 **API Host**（形如 `xxxx.xx.qweatherapi.com`）和 **API KEY**。
2. 小程序换成正式 appid，在开发者工具里开通云开发，记下环境 ID。
3. `npm run build:cloud` 生成 `cloudfunctions/forecast/*.js`，在开发者工具中右键 `cloudfunctions/forecast` →「上传并部署」，运行环境 Node.js 16 及以上均可。
4. 云开发控制台 → 云函数 forecast → 配置环境变量：`QWEATHER_API_HOST`、`QWEATHER_API_KEY`。**Key 只放云函数，不能写进小程序代码。**
5. 把环境 ID 填进 `miniprogram/config.ts` 的 `CLOUD_ENV_ID`。

说明：
- 云函数源码在 `server/forecast/`（TS），`cloudfunctions/forecast/*.js` 为编译产物，不要手改。
- 降雪量 = 降水类型为 snow 的降水量 ×1（10:1 雪水比，1mm≈1cm），雨夹雪按一半计。真实雪水比随温度变化（冷干雪可达 15~20:1），这是估算。
- 同一坐标的预报在云函数实例内缓存 30 分钟；单个雪场失败不影响其他雪场。
- 雪深、24h 新雪、缆车/雪道状态仍为演示数据。
- Open-Meteo 在国内网络实测无法连通，因此未采用。

## 结构

```
miniprogram/
  models/       类型定义（Resort / Forecast / Lift / Trail / Webcam）
  services/     ResortRepository 数据接口 + 当前的 mock 实现
  data/         演示数据（雪场名真实、坐标近似、雪况虚构）
  utils/        纯函数：累计降雪、粉雪等级、开放计数、日期标签
  pages/index   雪场列表（按未来 5 天降雪排序、按地区筛选）
  pages/resort  雪场详情（7 天预报柱状图 / 摄像头 / 缆车雪道）
  pages/map     全国雪场地图
tests/          node:test 单元测试
```

页面只依赖 `ResortRepository` 接口，接入真实后端时替换 `createMockRepository` 即可。

## 预报预计算

- 云函数 `forecast` 由定时触发器（`cloudfunctions/forecast/config.json`，每 5 分钟）调用，每次刷新最久未更新的 5 家雪场，拉到一家写一家，写入集合 `forecasts`（权限：无权限 ADMINONLY）。
- 小程序调用 `{ action: 'list' }` 只读库，不实时调用和风；和风调用量约 35 家 × 24 次/天，与用户数无关。
- 拉取失败时保留上次成功的数据；页面显示「更新时间」，超过 3 小时提示可能已过期。
- 手动刷新：`{ action: 'refresh' }`，受每家 50 分钟最短间隔限制。

## 关注

- 云函数 `user`（源码 `server/user/`）：`getFollows` / `setFollows`，按 openid 隔离，每人只能读写自己的列表；雪场 id 校验、去重、最多 50 家。
- 集合 `user_follows`（权限：无权限 ADMINONLY），文档 `_id` 为 openid。
- 小程序端 `services/followStore.ts`：本地存储副本保证首屏秒开与离线可用，云端为准；切换关注立即生效，云端保存失败自动回滚并提示。
- 开屏页为「关注」标签，其次「雪场」（按地区浏览）与「地图」。

## 雪道图

- 数据来自 OpenStreetMap（`piste:type=downhill` 雪道、`aerialway` 缆车），© OpenStreetMap contributors，ODbL；页面右下角注明署名。
- `npm run export:trails` 一次性导出：每条线归属最近的雪场（5km 内）、简化折线、坐标转 GCJ-02，生成分包数据 `miniprogram/packageTrails/data/trails.ts` 与主包索引 `miniprogram/data/trailIndex.ts`。雪季前或雪场改造后重跑即可，无日常维护。
- 页面在分包 `packageTrails`，进入雪道图时才下载数据（约 220KB）。
- 交互：难度着色（初级绿 / 中级蓝 / 高级黑 / 野雪橙虚线 / 未标注灰）、缆车虚线；点击地图取 40 米内最近的雪道或缆车，显示名称、难度、长度；按难度筛选。
- 数据质量取决于 OSM 志愿者：部分雪道未标难度（灰色）或缺失，雪场改造后可能滞后。

## 雪场目录

- 唯一数据源 `catalog/resorts.json`（坐标来自 OpenStreetMap，WGS-84）；修改后运行 `npm run gen:catalog` 生成小程序端与云函数端代码，测试会校验三者一致。
- 地图与导航使用 GCJ-02，由 `miniprogram/utils/coords.ts` 转换。

## 雪况与开放状态（运营录入）

- 云函数 `conditions`（源码 `server/conditions/`）：`list` 公开读取；`update` 仅管理员；`whoami` 返回当前用户 openid 与是否管理员。
- 数据存于云数据库集合 `resort_conditions`，文档 `_id` 为雪场 id。所有读写经云函数，集合权限保持「仅管理端可读写」。
- 管理员：云函数 `conditions` 的环境变量 `ADMIN_OPENIDS`，多个用英文逗号分隔。
- 入口：首页长按标题「未来 N 天降雪排行」→ 雪况管理；管理员在雪场详情页也会看到「编辑雪况」。
- 并发：保存时带上编辑前的版本（`baseUpdatedAt`），版本已变则拒绝并提示刷新（读-比较-写非原子，适合少量运营人员）。
- 没有录入过的雪场继续显示演示雪况，页面标注「演示雪况」。
- 部署：`npm run build:cloud` 后用开发者工具 CLI `cloud functions deploy --names conditions --remote-npm-install`。

## 真实数据来源（待定）

| 数据 | 候选方案 | 难点 |
| --- | --- | --- |
| 降雪/气温/风预报 | ✅ 已接和风天气（云函数代理） | 无海拔参数，山顶/山脚温差无法区分；降雪为估算 |
| 雪深、24h 新雪 | 雪场官方公告 / 合作方 / 运营人工录入 | 国内无公开统一接口 |
| 缆车/雪道开放 | ✅ 小程序内运营录入（conditions 云函数） | 时效性靠运营；缆车/雪道名单目前来自演示数据 |
| 摄像头 | 雪场直播流截帧，定时上传图片 | 小程序 `live-player` 需要特定类目资质，先用截图 |
| 地图 | 小程序 `map` 组件（腾讯地图）；雪道图用可缩放图片 | 雪道级矢量数据需自绘 |
