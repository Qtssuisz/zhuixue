import * as cloud from 'wx-server-sdk';
import { fetchText } from './fetchText';
import { handleStatus } from './handler';
import { createDbStore } from './store';

/** 同 forecast：wx-server-sdk 4.0.2 把 DYNAMIC_CURRENT_ENV 声明成 symbol，属于 SDK 类型声明缺陷 */
const currentEnv = cloud.DYNAMIC_CURRENT_ENV as unknown as string;
cloud.init({ env: currentEnv });

export async function main(event: unknown): Promise<unknown> {
  return handleStatus(event, { store: createDbStore(cloud.database()), fetchText, now: () => new Date() });
}
