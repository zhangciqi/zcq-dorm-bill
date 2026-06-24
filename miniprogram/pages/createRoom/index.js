Page({
  data: {
    roomName: "",
    userInfo: {},
    loading: false,
  },
  onLoad() {
    const app = getApp();
    this.setData({ userInfo: app.getUserInfo() });
  },
  onInput(e) {
    this.setData({ roomName: e.detail.value });
  },
  async submit() {
    const { roomName } = this.data;
    if (!roomName.trim()) {
      wx.showToast({ title: "请输入房间名称", icon: "none" });
      return;
    }

    const app = getApp();
    const userInfo = app.getUserInfo();

    wx.showLoading({ title: "创建中" });
    try {
      const res = await wx.cloud.callFunction({
        name: "roomFunctions",
        data: {
          type: "createRoom",
          roomName: roomName.trim(),
          userInfo,
        },
      });
      wx.hideLoading();
      if (res.result.success) {
        wx.showToast({ title: "创建成功", icon: "success" });
        setTimeout(() => {
          wx.redirectTo({ url: `/pages/roomDetail/index?roomId=${res.result.data.roomId}` });
        }, 800);
      } else {
        wx.showToast({ title: res.result.errMsg || "创建失败", icon: "none" });
      }
    } catch (e) {
      wx.hideLoading();
      console.error("创建房间出错：", e);
      const errMsg = e && e.message ? e.message : e && e.errMsg ? e.errMsg : "创建失败";
      wx.showModal({
        title: "创建失败",
        content: String(errMsg),
        showCancel: false,
      });
    }
  },
});