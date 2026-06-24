Page({
  data: {
    shareCode: "",
    loading: false,
  },
  onLoad(options) {
    const { shareCode } = options;
    if (shareCode) {
      this.setData({ shareCode: shareCode.toUpperCase() });
      // 自动提交加入
      setTimeout(() => this.submit(), 500);
    }
  },
  onInput(e) {
    this.setData({ shareCode: e.detail.value.toUpperCase() });
  },
  async submit() {
    const { shareCode } = this.data;
    if (!shareCode.trim()) {
      wx.showToast({ title: "请输入分享码", icon: "none" });
      return;
    }
    if (shareCode.trim().length !== 6) {
      wx.showToast({ title: "分享码为6位字符", icon: "none" });
      return;
    }

    const app = getApp();
    const userInfo = app.getUserInfo();

    wx.showLoading({ title: "加入中" });
    try {
      const res = await wx.cloud.callFunction({
        name: "roomFunctions",
        data: {
          type: "joinByShareCode",
          shareCode: shareCode.trim(),
          userInfo,
        },
      });
      wx.hideLoading();
      if (res.result.success) {
        wx.showToast({ title: "加入成功", icon: "success" });
        setTimeout(() => {
          wx.redirectTo({ url: `/pages/roomDetail/index?roomId=${res.result.data.roomId}` });
        }, 800);
      } else {
        wx.showToast({ title: res.result.errMsg || "加入失败", icon: "none" });
      }
    } catch (e) {
      wx.hideLoading();
      console.error("加入房间出错：", e);
      wx.showToast({ title: "加入失败", icon: "none" });
    }
  },
});