import { CallOption } from '../utils/emergency';

/** 弹出求助菜单，选中后直接拨号（系统会再确认一次） */
export function showEmergencySheet(options: readonly CallOption[], hint: string): void {
  wx.showActionSheet({
    alertText: hint,
    itemList: options.map((o) => o.label),
    itemColor: '#C62828',
    success: (res) => {
      const option = options[res.tapIndex];
      if (option) wx.makePhoneCall({ phoneNumber: option.phone });
    },
  });
}

export function callNumber(phone: string): void {
  wx.makePhoneCall({ phoneNumber: phone });
}
