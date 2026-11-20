import assert from 'node:assert/strict';
import { it } from 'node:test';
import * as Client from '../miniprogram/models/forecast';
import { DailyForecast as ClientDaily } from '../miniprogram/models/types';
import * as Server from '../server/forecast/contract';
import * as ClientConditions from '../miniprogram/models/conditions';
import * as ServerConditions from '../server/conditions/contract';
import * as ClientFollows from '../miniprogram/models/follows';
import * as ServerFollows from '../server/user/contract';
import * as ClientStatus from '../miniprogram/models/status';
import * as ServerStatus from '../server/status/contract';

/** 编译期双向赋值检查：任一侧字段变更而另一侧未同步时，tsc 报错。 */
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
const dailySame: Same<ClientDaily, Server.DailyForecast> = true;
const resultSame: Same<Client.ForecastResult, Server.ForecastResult> = true;
const responseSame: Same<Client.ForecastResponse, Server.ForecastResponse> = true;
const conditionsSame: Same<ClientConditions.ResortConditions, ServerConditions.ResortConditions> = true;
const updateSame: Same<ClientConditions.ConditionsUpdate, ServerConditions.ConditionsUpdate> = true;
const requestSame: Same<ClientConditions.ConditionsRequest, ServerConditions.ConditionsRequest> = true;
const condResponseSame: Same<ClientConditions.ConditionsResponse, ServerConditions.ConditionsResponse> = true;
const followsRequestSame: Same<ClientFollows.FollowsRequest, ServerFollows.FollowsRequest> = true;
const followsResponseSame: Same<ClientFollows.FollowsResponse, ServerFollows.FollowsResponse> = true;
const statusSame: Same<ClientStatus.StatusResult, ServerStatus.StatusResult> = true;

it('client and server forecast contracts match', () => {
  assert.ok(dailySame && resultSame && responseSame);
  assert.ok(conditionsSame && updateSame && requestSame && condResponseSame);
  assert.ok(followsRequestSame && followsResponseSame);
  assert.ok(statusSame);
});
