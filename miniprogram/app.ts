import { CLOUD_ENV_ID } from './config';

App({
  onLaunch() {
    if (CLOUD_ENV_ID) {
      wx.cloud.init({ env: CLOUD_ENV_ID, traceUser: false });
    }
  },
});
