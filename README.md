# 追雪 (zhuixue) — snowfall forecasts for ski resorts in China

A WeChat mini-program that shows snowfall forecasts and snow history for **38 ski resorts in China**
(Chongli, the Beijing area, Jilin, Xinjiang, central China, Heilongjiang, Inner Mongolia and more). It answers the
question a skier asks before a trip: *where is it going to snow, and how much has fallen already?*

What a user sees:

- **Resort list** ranked by upcoming snowfall, filterable by region, with a "追 POW" (chase powder) mode
  that ranks resorts by the next 7 days of snow.
- **Resort page**: last 24 hours, past days, next 1–5 / 6–10 days, season-to-date total, the 2015–2025
  average season snowfall, and a day-by-day outlook chart with temperatures.
- **Map** of all resorts with snow-coloured pins and region areas.
- **Trail maps** (pistes and lifts from OpenStreetMap) that stay usable offline.
- **Follows**: a per-user list of followed resorts, synced to the cloud.

## Architecture

```
┌──────────────────────────┐   wx.cloud.callFunction    ┌───────────────────────────┐
│ Mini-program (TypeScript)│ ─────{ action: 'list' }──▶ │ cloud function `forecast` │
│ miniprogram/             │ ◀──── ForecastResponse ─── │ server/forecast/ (TS src) │
└──────────────────────────┘                            └─────────────┬─────────────┘
       │ local cache (offline)                     timer trigger      │ read / write
       ▼                                           every 5 minutes    ▼
  wx storage                                                 cloud DB collection `forecasts`
                                                                      ▲
                                                 HTTPS (one request   │
                                                 for all 38 resorts)  │
                                                ┌─────────────────────┴───────┐
                                                │ Open-Meteo forecast API     │
                                                │ Open-Meteo ERA5 archive API │
                                                └─────────────────────────────┘
```

- **Mini-program** (`miniprogram/`): native WeChat mini-program in TypeScript. Pages depend only on the
  `ResortRepository` interface (`miniprogram/services/resortRepository.ts`), which merges the static resort
  catalog with live forecasts and conditions.
- **Cloud functions** (WeChat CloudBase, Node.js). Source lives in `server/<name>/` (TypeScript);
  `cloudfunctions/<name>/*.js` is the compiled output (`npm run build:cloud`), and CI fails if the two drift.
  - `forecast`: fetches and precomputes weather data, serves it to the mini-program.
  - `user`: per-openid follow list (`getFollows` / `setFollows`), validated and capped at 50 resorts.
  - `conditions`: operator-entered snow conditions; writes are restricted to admin openids
    (`ADMIN_OPENIDS` env var) with optimistic concurrency (`baseUpdatedAt`).
  - `status`: scrapes the one resort site that publishes daily lift/trail openings (Beidahu) every 30 minutes.
- **Resort catalog**: `catalog/resorts.json` is the single source of truth (coordinates from OpenStreetMap);
  `npm run gen:catalog` generates the client and cloud-function copies, and tests check they match.

## Third-party weather API integration

The `forecast` cloud function is the only component that talks to the weather provider. The mini-program
never calls it directly, so the API usage is independent of the number of users.

| Concern | How it is handled | Code |
| --- | --- | --- |
| **Request** | One batched GET per refresh carries all 38 resorts as comma-separated `latitude` / `longitude` / `elevation` lists; asks for daily snowfall, min/max temperature and max wind, plus hourly snowfall for the last 30 hours. Elevation is set to each resort's mid-mountain height so temperatures are not taken at valley level. | `server/forecast/openMeteo.ts` (`buildForecastUrl`, `buildArchiveUrl`), `server/forecast/sites.ts` |
| **Transport** | Minimal `https`-based fetch (the cloud runtime has no global `fetch`), gzip decoding, and a 1.2 s timeout so the whole function stays within the 3 s cloud-function limit. | `server/forecast/httpsFetch.ts` |
| **Parsing / validation** | The response is treated as `unknown` and validated field by field: location count must match, every column must have the same length as `time`, values must be finite numbers. Trailing `null` days at the end of the model run are cut off; snowfall is clamped at 0 and rounded. Any violation raises `OpenMeteoError` instead of storing bad data. | `server/forecast/openMeteo.ts` (`parseForecast`, `parseArchive`) |
| **Caching / precompute** | A timer trigger runs every 5 minutes, but the forecast is fetched at most every 50 minutes. Results are stored one document per resort in the `forecasts` collection; the client's `list` call only reads the database. Between forecast refreshes the same trigger backfills the season's daily history (from 1 Oct) from the ERA5 archive API, one request at a time. | `server/forecast/handler.ts` (`refresh`), `server/forecast/store.ts` |
| **Error handling** | A failed fetch keeps the last good data and records `lastError`; it is retried after 10 minutes instead of 50. Documents are validated when read back from the database. The client shows the last update time and flags data older than 3 hours as possibly stale. | `server/forecast/handler.ts`, `miniprogram/utils/forecast.ts` |
| **Client side** | The mini-program caches the last successful response in local storage and falls back to it when offline (common on a mountain); if the forecast call fails entirely, resorts are shown with the forecast marked unavailable. | `miniprogram/services/forecastClient.ts`, `miniprogram/services/resortRepository.ts` |

Contracts between the cloud function and the client are typed on both sides (`server/forecast/contract.ts`,
`miniprogram/models/forecast.ts`); `tests/contract.test.ts` checks at compile time that they stay assignable.

Weather data: [Open-Meteo](https://open-meteo.com) (CC BY 4.0). Snowfall values are model estimates, not
measurements. The first version of the app used the QWeather API (key held only in cloud-function
environment variables); it was replaced by Open-Meteo in commit `c878ed6` to get past snowfall, a season
history and elevation-adjusted temperatures.

## Repository layout

```
miniprogram/      mini-program: pages, services, models, utils, trail-map subpackage
server/           cloud function sources (TypeScript): forecast, user, conditions, status
cloudfunctions/   compiled cloud functions + trigger configs (generated, do not edit)
catalog/          resort catalog, climate averages, transit and facility data
scripts/          generators (catalog, trail export from OSM, icons, map pins)
tests/            node:test unit tests
```

## Running locally

```sh
npm install
npm run check     # type-check the mini-program and all cloud functions, then run unit tests
```

To open the app, import this directory in WeChat DevTools. `project.config.json` uses the placeholder appid
`touristappid`; put your own appid in a local `project.private.config.json` (gitignored). For live data,
deploy the cloud functions to your own CloudBase environment and set its id in `miniprogram/config.ts`;
with an empty `CLOUD_ENV_ID` the app does not initialise cloud access.

## Data sources and licences

- Weather: Open-Meteo forecast and ERA5 archive APIs, CC BY 4.0.
- Resort coordinates, pistes and lifts: © OpenStreetMap contributors, ODbL.
