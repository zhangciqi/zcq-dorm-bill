App({
  onLaunch: function () {
    this.globalData = {
      env: "cloud1-d7gykne3od3fcfe7b",
      userInfo: null,
    };
    if (!wx.cloud) {
      console.error("请使用 2.2.3 或以上的基础库以使用云能力");
    } else {
      wx.cloud.init({
        env: this.globalData.env,
        traceUser: true,
      });
    }
    this.initUser();
  },
  async initUser() {
    try {
      // 调用云函数初始化用户（获取 openid）
      const initRes = await wx.cloud.callFunction({
        name: "users",
        data: { type: "initUser" },
      });

      // 获取完整的用户信息
      const userRes = await wx.cloud.callFunction({
        name: "users",
        data: { type: "getUser" },
      });

      if (userRes.result.success) {
        this.globalData.userInfo = userRes.result.data;
      }
    } catch (e) {
      console.log("初始化用户失败", e);
    }
  },
  getUserInfo() {
    return this.globalData.userInfo || { nickName: "", avatarUrl: "", openId: "" };
  },
});