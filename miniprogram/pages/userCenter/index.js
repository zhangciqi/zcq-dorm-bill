Page({
  data: {
    userInfo: null,
    avatarUrl: "/images/avatar.png",
    nickName: "",
    loading: false,
    stats: {
      roomCount: 0,
      totalPaid: 0,
      totalOwed: 0,
      unsettledCount: 0,
    },
  },

  onLoad() {
    this.loadUserInfo();
    this.loadStats();
  },

  onShow() {
    this.loadUserInfo();
    this.loadStats();
  },

  loadUserInfo() {
    const app = getApp();
    const userInfo = app.getUserInfo();
    this.setData({
      userInfo,
      avatarUrl: userInfo && userInfo.avatarUrl ? userInfo.avatarUrl : "/images/avatar.png",
      nickName: userInfo && userInfo.nickName ? userInfo.nickName : "",
    });
  },

  async loadStats() {
    this.setData({ loading: true });
    try {
      // 获取房间列表
      const roomRes = await wx.cloud.callFunction({
        name: "roomFunctions",
        data: { type: "getRoomList" },
      });
      if (!roomRes.result.success) {
        throw new Error(roomRes.result.errMsg || "加载失败");
      }
      const rooms = roomRes.result.data || [];

      let totalPaid = 0;
      let totalOwed = 0;
      let unsettledCount = 0;

      const app = getApp();
      const userInfo = app.getUserInfo();
      const myOpenId = userInfo && userInfo.openId ? userInfo.openId : "";

      // 遍历每个房间获取账单统计
      for (const room of rooms) {
        const billRes = await wx.cloud.callFunction({
          name: "billFunctions",
          data: { type: "getBillList", roomId: room._id },
        });
        if (billRes.result.success) {
          const bills = billRes.result.data || [];
          bills.forEach((b) => {
            // 我垫付的金额
            if (b.payerOpenId === myOpenId) {
              totalPaid += b.amount || 0;
            }
            // 我应缴的金额
            const myShare = (b.shares || []).find((s) => s.openId === myOpenId);
            if (myShare) {
              totalOwed += myShare.amount || 0;
              if (!myShare.paid) {
                unsettledCount++;
              }
            }
          });
        }
      }

      this.setData({
        stats: {
          roomCount: rooms.length,
          totalPaid: Number(totalPaid.toFixed(2)),
          totalOwed: Number(totalOwed.toFixed(2)),
          unsettledCount,
        },
      });
    } catch (e) {
      console.error("loadStats error:", e);
      wx.showToast({ title: "统计加载失败，请重试", icon: "none" });
    } finally {
      this.setData({ loading: false });
    }
  },

  // 选择头像（button open-type="chooseAvatar"）
  async onChooseAvatar(e) {
    const tempFilePath = e.detail.avatarUrl;
    if (!tempFilePath) return;

    wx.showLoading({ title: "上传中" });
    try {
      // 上传到云存储
      const cloudPath = `avatars/${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`;
      const uploadRes = await wx.cloud.uploadFile({
        cloudPath,
        filePath: tempFilePath,
      });

      const fileID = uploadRes.fileID;

      // 更新用户头像
      const updateRes = await wx.cloud.callFunction({
        name: "users",
        data: {
          type: "updateUser",
          avatarUrl: fileID,
        },
      });

      wx.hideLoading();

      if (updateRes.result.success) {
        this.setData({ avatarUrl: fileID });
        const app = getApp();
        if (app.globalData.userInfo) {
          app.globalData.userInfo.avatarUrl = fileID;
        }
        wx.showToast({ title: "头像更新成功", icon: "success" });
      } else {
        wx.showToast({ title: updateRes.result.errMsg || "更新失败", icon: "none" });
      }
    } catch (e) {
      wx.hideLoading();
      console.error("upload avatar error:", e);
      wx.showToast({ title: "上传失败，请重试", icon: "none" });
    }
  },

  // 昵称输入完成
  async onNickNameBlur(e) {
    const nickName = e.detail.value;
    if (!nickName || nickName === this.data.nickName) return;

    wx.showLoading({ title: "保存中" });
    try {
      const updateRes = await wx.cloud.callFunction({
        name: "users",
        data: {
          type: "updateUser",
          nickName,
        },
      });

      wx.hideLoading();

      if (updateRes.result.success) {
        this.setData({ nickName });
        const app = getApp();
        if (app.globalData.userInfo) {
          app.globalData.userInfo.nickName = nickName;
        }
        wx.showToast({ title: "昵称更新成功", icon: "success" });
      } else {
        wx.showToast({ title: updateRes.result.errMsg || "更新失败", icon: "none" });
      }
    } catch (e) {
      wx.hideLoading();
      console.error("update nickname error:", e);
      wx.showToast({ title: "保存失败，请重试", icon: "none" });
    }
  },

  // 清除缓存
  clearCache() {
    wx.showModal({
      title: "清除缓存",
      content: "确定要清除本地缓存吗？",
      success: (res) => {
        if (res.confirm) {
          try {
            wx.clearStorageSync();
            wx.showToast({ title: "缓存已清除", icon: "success" });
          } catch (e) {
            wx.showToast({ title: "清除失败", icon: "none" });
          }
        }
      },
    });
  },

  // 关于我们
  showAbout() {
    wx.showModal({
      title: "关于",
      content: "寝室水电费分摊助手\n基于微信小程序云开发\n课程演示项目",
      showCancel: false,
    });
  },
});
