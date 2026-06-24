Page({
  data: {
    roomId: "",
    members: [],
    memberNames: [],
    typeIndex: 0,
    typeName: "水费",
    types: ["水费", "电费", "网费", "其他"],
    typeValues: ["water", "electric", "network", "other"],
    amount: "",
    month: "",
    payerIndex: 0,
    payerName: "",
    payerAvatar: "/images/avatar.png",
    remark: "",
    sharePreview: [],
    loading: false,
    imageTempPath: "",
    imageFileID: "",
  },
  onLoad(options) {
    const { roomId } = options;
    this.setData({ roomId });
    this.getRoomDetail(roomId);
    const now = new Date();
    const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    this.setData({ month });
  },
  async getRoomDetail(roomId) {
    try {
      const res = await wx.cloud.callFunction({
        name: "roomFunctions",
        data: { type: "getRoomDetail", roomId },
      });
      if (res.result.success) {
        const members = res.result.data.members || [];
        const memberNames = members.map((m) => m.nickName || "成员");
        this.setData({
          members,
          memberNames,
          payerName: memberNames[0] || "",
          payerAvatar: members[0] ? (members[0].avatarUrl || "/images/avatar.png") : "/images/avatar.png",
        });
        this.updateSharePreview();
      }
    } catch (e) {
      console.error(e);
      wx.showToast({ title: "加载房间失败", icon: "none" });
    }
  },
  onTypeChange(e) {
    const idx = Number(e.detail.value);
    this.setData({ typeIndex: idx, typeName: this.data.types[idx] });
  },
  onAmountInput(e) {
    this.setData({ amount: e.detail.value });
    this.updateSharePreview();
  },
  onMonthChange(e) {
    this.setData({ month: e.detail.value });
  },
  onPayerChange(e) {
    const idx = Number(e.detail.value);
    const { members, memberNames } = this.data;
    this.setData({
      payerIndex: idx,
      payerName: memberNames[idx] || "",
      payerAvatar: members[idx] ? (members[idx].avatarUrl || "/images/avatar.png") : "/images/avatar.png",
    });
    this.updateSharePreview();
  },
  onRemarkInput(e) {
    this.setData({ remark: e.detail.value });
  },

  // 选择凭证图片
  async chooseImage() {
    try {
      const res = await wx.chooseMedia({
        count: 1,
        mediaType: ["image"],
        sourceType: ["album", "camera"],
        sizeType: ["compressed"],
      });
      const tempFilePath = res.tempFiles[0].tempFilePath;
      this.setData({ imageTempPath: tempFilePath });
    } catch (e) {
      console.log("用户取消选择图片", e);
    }
  },

  // 删除已选图片
  removeImage() {
    this.setData({ imageTempPath: "", imageFileID: "" });
  },

  // 上传图片到云存储
  async uploadImage() {
    const { imageTempPath } = this.data;
    if (!imageTempPath) return "";

    const cloudPath = `bills/${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`;
    const uploadRes = await wx.cloud.uploadFile({
      cloudPath,
      filePath: imageTempPath,
    });
    return uploadRes.fileID;
  },
  updateSharePreview() {
    const { members, amount, payerIndex } = this.data;
    if (!amount || Number(amount) <= 0 || members.length === 0) {
      this.setData({ sharePreview: [] });
      return;
    }

    const totalAmount = Number(amount);
    const memberCount = members.length;
    const shareAmount = Number((totalAmount / memberCount).toFixed(2));
    const totalShares = Number((shareAmount * (memberCount - 1)).toFixed(2));
    const lastShare = Number((totalAmount - totalShares).toFixed(2));

    const sharePreview = members.map((m, idx) => ({
      openId: m.openId,
      nickName: m.nickName || "成员",
      avatarUrl: m.avatarUrl || "/images/avatar.png",
      amountStr: (idx === memberCount - 1 ? lastShare : shareAmount).toFixed(2),
      isPayer: idx === payerIndex,
    }));

    this.setData({ sharePreview });
  },
  async submit() {
    const { roomId, typeIndex, typeValues, amount, month, payerIndex, members, remark, imageTempPath } = this.data;
    if (!amount || Number(amount) <= 0) {
      wx.showToast({ title: "请输入有效金额", icon: "none" });
      return;
    }
    if (!month) {
      wx.showToast({ title: "请选择月份", icon: "none" });
      return;
    }
    if (members.length === 0) {
      wx.showToast({ title: "房间成员为空", icon: "none" });
      return;
    }

    const payer = members[payerIndex];
    wx.showLoading({ title: "保存中" });
    try {
      let imageFileID = "";
      if (imageTempPath) {
        imageFileID = await this.uploadImage();
      }

      const res = await wx.cloud.callFunction({
        name: "billFunctions",
        data: {
          type: "addBill",
          roomId,
          type: typeValues[typeIndex],
          amount: Number(amount),
          month,
          payerOpenId: payer.openId,
          remark,
          imageFileID,
        },
      });
      wx.hideLoading();
      if (res.result.success) {
        wx.showToast({ title: "录入成功", icon: "success" });
        setTimeout(() => wx.navigateBack(), 800);
      } else {
        wx.showToast({ title: res.result.errMsg || "录入失败", icon: "none" });
      }
    } catch (e) {
      wx.hideLoading();
      wx.showToast({ title: "录入失败", icon: "none" });
    }
  },
});