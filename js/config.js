/* 預設設定。要讓所有訪客都看到同一份獎項：在後台按「下載設定檔」，用下載的 config.js 取代這個檔案再重新部署。
   prob = 機率 (%)，qty = 總數量（null 代表不限量），win = 是否算中獎 */
window.LUCKY_CONFIG = {
  updatedAt: 0,
  password: { salt: '93aacf1cec54e3b2f0b8bc7a', hash: 'c884205e3fdc9ff93b23e7f63d3821eff6d4eea9f39a2fdfe5f6eadb02750f2d' },   // 後台密碼（加密後），請在後台更換
  wheel: [
    { id: 'w-drink', name: '飲料', prob: 33, qty: null, win: true },
    { id: 'w-none', name: '沒中獎', prob: 34, qty: null, win: false },
    { id: 'w-snack', name: '零食', prob: 33, qty: null, win: true }
  ],
  scratch: [
    { id: 's-drink', name: '飲料', prob: 100, qty: null, win: true }
  ]
};
