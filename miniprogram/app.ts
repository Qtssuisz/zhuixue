import { CLOUD_ENV_ID } from './config';
import { followStore } from './services/followStore';
import { prefetchFollowed } from './services/offlinePrefetch';

App({
  onLaunch() {
    if (CLOUD_ENV_ID) {
      wx.cloud.init({ env: CLOUD_ENV_ID, traceUser: false });
    }
    // 关注的雪场：有网时在后台备好离线等高线
    followStore.load().then(prefetchFollowed).catch(() => undefined);
  },
});
