Page({
  data: {
    billId: "",
    bill: null,
    room: null,
    payerName: "",
    payerAvatar: "/images/avatar.png",
    canDelete: false,
    shares: [],
    imageFileID: "",
    imageUrl: "",
  },
  onLoad(options) {
    const { billId } = options;
    if (!billId) {
      wx.showToast({ title: "账单ID缺失", icon: "none" });
      return;
    }
    this.setData({ billId });
    this.loadData();
  },
  async loadData() {
    wx.showLoading({ title: "加载中" });
    try {
      const res = await wx.cloud.callFunction({
        name: "billFunctions",
        data: { type: "getBillDetail", billId: this.data.billId },
      });
      wx.hideLoading();
      if (res.result.success) {
        const bill = res.result.data;
        const settled = (bill.shares || []).every((s) => s.paid);
        const billData = {
          ...bill,
          amountStr: bill.amount.toFixed(2),
          typeName: this.getTypeName(bill.type),
          statusClass: settled ? "settled" : "unsettled",
          statusText: settled ? "已结清" : "待缴费",
        };
        this.setData({
          bill: billData,
          imageFileID: bill.imageFileID || "",
        });
        if (bill.imageFileID) {
          this.loadImageUrl(bill.imageFileID);
        }
        this.getRoomDetail(bill.roomId, billData);
      } else {
        wx.showToast({ title: res.result.errMsg || "加载失败", icon: "none" });
      }
    } catch (e) {
      wx.hideLoading();
      wx.showToast({ title: "加载失败", icon: "none" });
    }
  },
  async getRoomDetail(roomId, billData) {
    try {
      const res = await wx.cloud.callFunction({
        name: "roomFunctions",
        data: { type: "getRoomDetail", roomId },
      });
      if (res.result.success) {
        const room = res.result.data;
        const payer = room.members.find((m) => m.openId === billData.payerOpenId);
        const payerName = payer ? (payer.nickName || "成员") : "成员";
        const payerAvatar = payer ? (payer.avatarUrl || "/images/avatar.png") : "/images/avatar.png";

        const app = getApp();
        const userInfo = app.getUserInfo();
        const canDelete = billData.payerOpenId === (userInfo.openId || "");

        const shares = (billData.shares || []).map((s) => {
          const m = room.members.find((x) => x.openId === s.openId);
          return {
            ...s,
            nickName: m ? (m.nickName || "成员") : "成员",
            avatarUrl: m ? (m.avatarUrl || "/images/avatar.png") : "/images/avatar.png",
            amountStr: s.amount.toFixed(2),
            statusText: s.paid ? "已支付" : "待支付",
            disabled: false,
          };
        });

        const settled = shares.every((s) => s.paid);
        this.setData({
          room,
          payerName,
          payerAvatar,
          canDelete,
          shares,
          "bill.statusClass": settled ? "settled" : "unsettled",
          "bill.statusText": settled ? "已结清" : "待缴费",
        });
      }
    } catch (e) {
      console.error(e);
      wx.showToast({ title: "加载房间信息失败", icon: "none" });
    }
  },
  async onStatusChange(e) {
    const { index } = e.currentTarget.dataset;
    const { bill, shares } = this.data;
    const share = shares[index];
    const newPaid = !share.paid;

    wx.showLoading({ title: "更新中" });
    try {
      const res = await wx.cloud.callFunction({
        name: "billFunctions",
        data: {
          type: "updateBillStatus",
          billId: bill._id,
          targetOpenId: share.openId,
          paid: newPaid,
        },
      });
      wx.hideLoading();
      if (res.result.success) {
        const newShares = shares.map((s, idx) => {
          if (idx === index) {
            return { ...s, paid: newPaid, statusText: newPaid ? "已支付" : "待支付" };
          }
          return s;
        });
        const settled = newShares.every((s) => s.paid);
        this.setData({
          shares: newShares,
          "bill.statusClass": settled ? "settled" : "unsettled",
          "bill.statusText": settled ? "已结清" : "待缴费",
        });
      } else {
        wx.showToast({ title: res.result.errMsg || "更新失败", icon: "none" });
      }
    } catch (e) {
      wx.hideLoading();
      wx.showToast({ title: "更新失败", icon: "none" });
    }
  },
  deleteBill() {
    const { bill } = this.data;
    wx.showModal({
      title: "确认删除",
      content: "删除后不可恢复，是否继续？",
      success: async (r) => {
        if (r.confirm) {
          wx.showLoading({ title: "删除中" });
          try {
            const res = await wx.cloud.callFunction({
              name: "billFunctions",
              data: { type: "deleteBill", billId: bill._id },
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
  async loadImageUrl(fileID) {
    try {
      const res = await wx.cloud.callFunction({
        name: "getImageUrl",
        data: { fileIDs: [fileID] },
      });
      if (res.result.success && res.result.data.length > 0) {
        const item = res.result.data[0];
        if (item.tempFileURL) {
          this.setData({ imageUrl: item.tempFileURL });
        }
      }
    } catch (e) {
      console.error("loadImageUrl error:", e);
    }
  },

  // 预览凭证图片
  previewImage() {
    const { imageUrl } = this.data;
    if (imageUrl) {
      wx.previewImage({
        urls: [imageUrl],
        current: imageUrl,
      });
    }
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