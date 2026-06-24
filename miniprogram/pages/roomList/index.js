Page({
  data: {
    rooms: [],
    loading: false,
    userAvatar: "/images/avatar.png",
    userNickName: "",
    hasUserInfo: false,
  },
  onLoad() {
    this.loadUserInfo();
    this.getRoomList();
    // 延迟刷新，等待 app.js 用户初始化完成
    setTimeout(() => this.loadUserInfo(), 800);
  },
  onPullDownRefresh() {
    this.getRoomList().finally(() => wx.stopPullDownRefresh());
  },
  onShow() {
    this.loadUserInfo();
    this.getRoomList();
  },
  async getRoomList() {
    this.setData({ loading: true });
    try {
      const res = await wx.cloud.callFunction({
        name: "roomFunctions",
        data: { type: "getRoomList" },
      });
      if (res.result.success) {
        const rooms = res.result.data.map((r) => {
          const members = r.members || [];
          const displayMembers = members.slice(0, 4).map((m) => ({
            openId: m.openId,
            avatarUrl: m.avatarUrl || "/images/avatar.png",
          }));
          return {
            ...r,
            memberCount: members.length,
            displayMembers,
            hasMoreMembers: members.length > 4,
            extraCount: members.length - 4,
            updateTimeStr: this.formatTime(r.updateTime),
          };
        });
        this.setData({ rooms });
      } else {
        wx.showToast({ title: res.result.errMsg || "加载失败", icon: "none" });
      }
    } catch (e) {
      console.error(e);
      wx.showToast({ title: "加载失败", icon: "none" });
    } finally {
      this.setData({ loading: false });
    }
  },
  loadUserInfo() {
    const app = getApp();
    const userInfo = app.getUserInfo();
    const hasUserInfo = !!(userInfo && userInfo.nickName);
    this.setData({
      userAvatar: userInfo && userInfo.avatarUrl ? userInfo.avatarUrl : "/images/avatar.png",
      userNickName: userInfo && userInfo.nickName ? userInfo.nickName : "",
      hasUserInfo,
    });
  },

  // 刷新用户信息
  async refreshUserInfo() {
    wx.showLoading({ title: "加载中" });
    try {
      const userRes = await wx.cloud.callFunction({
        name: "users",
        data: { type: "getUser" },
      });
      wx.hideLoading();

      if (userRes.result.success) {
        const userInfo = userRes.result.data;
        const app = getApp();
        app.globalData.userInfo = userInfo;

        const hasUserInfo = !!(userInfo && userInfo.nickName);
        this.setData({
          userAvatar: userInfo.avatarUrl || "/images/avatar.png",
          userNickName: userInfo.nickName || "",
          hasUserInfo,
        });

        // 刷新房间列表，更新成员头像
        this.getRoomList();
      } else {
        wx.showToast({ title: "获取用户信息失败", icon: "none" });
      }
    } catch (e) {
      wx.hideLoading();
      console.error("refreshUserInfo error:", e);
      wx.showToast({ title: "加载失败，请重试", icon: "none" });
    }
  },

  goUserCenter() {
    wx.navigateTo({ url: "/pages/userCenter/index" });
  },

  goCreateRoom() {
    wx.navigateTo({ url: "/pages/createRoom/index" });
  },
  goJoinRoom() {
    wx.navigateTo({ url: "/pages/joinRoom/index" });
  },
  goRoomDetail(e) {
    const { roomId } = e.currentTarget.dataset;
    wx.navigateTo({ url: `/pages/roomDetail/index?roomId=${roomId}` });
  },
  formatTime(timestamp) {
    if (!timestamp) return "";
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now - date;
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    if (days === 0) return "今天更新";
    if (days === 1) return "昨天更新";
    if (days < 7) return `${days}天前更新`;
    return `${date.getMonth() + 1}/${date.getDate()} 更新`;
  },
});