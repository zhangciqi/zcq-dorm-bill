Page({
  data: {
    roomId: "",
    room: null,
    bills: [],
    stats: null,
    loading: false,
    isCreator: false,
  },
  onLoad(options) {
    const { roomId } = options;
    if (!roomId) {
      wx.showToast({ title: "房间ID缺失", icon: "none" });
      return;
    }
    this.setData({ roomId });
    this.loadData();
  },
  onPullDownRefresh() {
    this.loadData().finally(() => wx.stopPullDownRefresh());
  },
  onShow() {
    if (this.data.roomId) {
      this.loadData();
    }
  },

  // 分享给好友
  onShareAppMessage() {
    const { room } = this.data;
    if (room && room.shareCode) {
      return {
        title: `邀请你加入「${room.roomName}」房间，一起分摊水电费`,
        path: `/pages/joinRoom/index?shareCode=${room.shareCode}`,
        imageUrl: "/images/share.svg",
      };
    }
    return {
      title: "寝室水电费分摊助手",
      path: "/pages/roomList/index",
    };
  },
  async loadData() {
    this.setData({ loading: true });
    try {
      const [roomRes, billRes, statsRes] = await Promise.all([
        wx.cloud.callFunction({
          name: "roomFunctions",
          data: { type: "getRoomDetail", roomId: this.data.roomId },
        }),
        wx.cloud.callFunction({
          name: "billFunctions",
          data: { type: "getBillList", roomId: this.data.roomId },
        }),
        wx.cloud.callFunction({
          name: "statisticsFunctions",
          data: { type: "getMonthlySummary", roomId: this.data.roomId },
        }),
      ]);

      let room = null;
      if (roomRes.result.success) {
        room = roomRes.result.data;
        const app = getApp();
        const userInfo = app.getUserInfo();
        this.setData({
          room,
          isCreator: room.creatorOpenId === (userInfo.openId || ""),
        });
      }

      if (billRes.result.success && room) {
        const bills = billRes.result.data.map((b) => {
          const payer = room.members.find((m) => m.openId === b.payerOpenId);
          const settled = (b.shares || []).every((s) => s.paid);
          return {
            ...b,
            amountStr: b.amount.toFixed(2),
            typeName: this.getTypeName(b.type),
            payerName: payer ? (payer.nickName || "成员") : "成员",
            isSettled: settled,
            statusClass: settled ? "settled" : "unsettled",
            statusText: settled ? "已结清" : "待缴费",
          };
        });
        this.setData({ bills });
      }

      if (statsRes.result.success) {
        const s = statsRes.result.data;
        const stats = {
          ...s,
          totalAmountStr: s.totalAmount.toFixed(2),
          avgPerPersonStr: s.avgPerPerson.toFixed(2),
          categoryStats: {
            water: s.categoryStats.water,
            waterStr: s.categoryStats.water.toFixed(2),
            electric: s.categoryStats.electric,
            electricStr: s.categoryStats.electric.toFixed(2),
            network: s.categoryStats.network,
            networkStr: s.categoryStats.network.toFixed(2),
            other: s.categoryStats.other,
            otherStr: s.categoryStats.other.toFixed(2),
          },
        };
        this.setData({ stats });
      }
    } catch (e) {
      console.error(e);
      wx.showToast({ title: "加载失败", icon: "none" });
    } finally {
      this.setData({ loading: false });
    }
  },
  goAddBill() {
    wx.navigateTo({ url: `/pages/addBill/index?roomId=${this.data.roomId}` });
  },
  goBillDetail(e) {
    const { billId } = e.currentTarget.dataset;
    wx.navigateTo({ url: `/pages/billDetail/index?billId=${billId}` });
  },
  async copyShareCode() {
    const { room } = this.data;
    if (!room || !room.shareCode) return;
    try {
      await wx.setClipboardData({ data: room.shareCode });
      wx.showToast({ title: "已复制邀请码", icon: "success" });
    } catch (e) {
      wx.showToast({ title: "复制失败", icon: "none" });
    }
  },
  deleteRoom() {
    wx.showModal({
      title: "确认删除",
      content: "删除房间将同时删除所有账单，且不可恢复，是否继续？",
      success: async (r) => {
        if (r.confirm) {
          wx.showLoading({ title: "删除中" });
          try {
            const res = await wx.cloud.callFunction({
              name: "roomFunctions",
              data: { type: "deleteRoom", roomId: this.data.roomId },
            });
            wx.hideLoading();
            if (res.result.success) {
              wx.showToast({ title: "已删除", icon: "success" });
              setTimeout(() => wx.navigateBack(), 800);
            } else {
              wx.showToast({ title: res.result.errMsg || "删除失败", icon: "none" });
            }
          } catch (e) {
            wx.hideLoading();
            wx.showToast({ title: "删除失败", icon: "none" });
          }
        }
      },
    });
  },
  getTypeName(type) {
    const typeMap = {
      water: "水费",
      electric: "电费",
      network: "网费",
      other: "其他",
    };
    return typeMap[type] || type;
  },
});