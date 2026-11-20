import { FollowSyncError } from '../services/followStore';

/** 关注切换后的统一提示；云端失败时提示已恢复 */
export function toastFollowResult(result: { followed: boolean } | Error): void {
  if (result instanceof FollowSyncError) {
    wx.showToast({ title: '网络不佳，未能保存', icon: 'none' });
    return;
  }
  if (result instanceof Error) {
    wx.showToast({ title: '操作失败', icon: 'none' });
    return;
  }
  wx.showToast({ title: result.followed ? '已关注' : '已取消关注', icon: 'none' });
}
