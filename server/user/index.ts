import * as cloud from 'wx-server-sdk';
import { handleUser } from './handler';
import { createDbStore } from './store';

/**
 * 官方推荐用 DYNAMIC_CURRENT_ENV 让函数访问其所在环境；
 * wx-server-sdk 4.0.2 的 d.ts 把它声明为 symbol，而 init 的 env 只接受 string，属于 SDK 类型声明缺陷。
 */
const currentEnv = cloud.DYNAMIC_CURRENT_ENV as unknown as string;
cloud.init({ env: currentEnv });

export async function main(event: unknown): Promise<unknown> {
  const { OPENID } = cloud.getWXContext();
  return handleUser(event, { store: createDbStore(cloud.database()), openid: OPENID ?? '', now: () => new Date() });
}
