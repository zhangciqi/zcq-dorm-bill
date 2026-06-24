const cloud = require("wx-server-sdk");
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});
const db = cloud.database();
const _ = db.command;

// 校验用户是否为房间成员
const checkRoomMember = async (roomId, openid) => {
  const room = await db.collection("rooms").doc(roomId).get();
  if (!room.data) return { valid: false, errMsg: "房间不存在" };
  const members = room.data.members || [];
  const isMember =
    members.some((m) => m.openId === openid) ||
    room.data.creatorOpenId === openid;
  if (!isMember)
    return { valid: false, errMsg: "无权操作，您不是该房间成员" };
  return { valid: true, data: room.data };
};

// 添加账单
const addBill = async (event, openid) => {
  const {
    roomId,
    type: billType,
    amount,
    month,
    payerOpenId,
    remark = "",
    imageFileID = "",
  } = event;
  if (!roomId || !billType || !amount || !month || !payerOpenId) {
    return { success: false, errMsg: "参数不完整" };
  }
  if (Number(amount) <= 0) {
    return { success: false, errMsg: "金额必须大于0" };
  }

  const check = await checkRoomMember(roomId, openid);
  if (!check.valid) return check;

  const room = check.data;
  const members = room.members || [];
  const memberCount = members.length;
  if (memberCount === 0) {
    return { success: false, errMsg: "房间没有成员，无法分摊" };
  }

  const shareAmount = Number((Number(amount) / memberCount).toFixed(2));
  const totalShares = Number(
    (shareAmount * (memberCount - 1)).toFixed(2)
  );
  const lastShare = Number((Number(amount) - totalShares).toFixed(2));

  const shares = members.map((m, idx) => ({
    openId: m.openId,
    amount: idx === memberCount - 1 ? lastShare : shareAmount,
    paid: m.openId === payerOpenId,
  }));

  try {
    await db.createCollection("bills");
  } catch (e) {
    // 集合已存在则忽略
  }

  const addData = {
    roomId,
    type: billType,
    amount: Number(amount),
    month,
    payerOpenId,
    remark,
    shares,
    createTime: db.serverDate(),
  };

  if (imageFileID && typeof imageFileID === "string" && imageFileID.startsWith("cloud://")) {
    addData.imageFileID = imageFileID;
  }

  const result = await db.collection("bills").add({
    data: addData,
  });

  await db.collection("rooms").doc(roomId).update({
    data: { updateTime: db.serverDate() },
  });

  return { success: true, data: { billId: result._id } };
};

// 获取账单列表
const getBillList = async (event, openid) => {
  const { roomId, month } = event;
  if (!roomId) return { success: false, errMsg: "房间ID不能为空" };

  const check = await checkRoomMember(roomId, openid);
  if (!check.valid) return check;

  let query = db.collection("bills").where({ roomId });
  if (month) {
    query = db.collection("bills").where({ roomId, month });
  }

  const list = await query.orderBy("createTime", "desc").get();
  return { success: true, data: list.data };
};

// 获取账单详情
const getBillDetail = async (event, openid) => {
  const { billId } = event;
  if (!billId) return { success: false, errMsg: "账单ID不能为空" };

  const bill = await db.collection("bills").doc(billId).get();
  if (!bill.data) return { success: false, errMsg: "账单不存在" };

  const check = await checkRoomMember(bill.data.roomId, openid);
  if (!check.valid) return check;

  return { success: true, data: bill.data };
};

// 更新缴费状态
const updateBillStatus = async (event, openid) => {
  const { billId, targetOpenId, paid } = event;
  if (!billId || !targetOpenId)
    return { success: false, errMsg: "参数不完整" };

  const bill = await db.collection("bills").doc(billId).get();
  if (!bill.data) return { success: false, errMsg: "账单不存在" };

  const check = await checkRoomMember(bill.data.roomId, openid);
  if (!check.valid) return check;

  const shares = bill.data.shares || [];
  const newShares = shares.map((s) => {
    if (s.openId === targetOpenId) {
      return { ...s, paid: !!paid };
    }
    return s;
  });

  await db.collection("bills").doc(billId).update({
    data: { shares: newShares },
  });

  return { success: true };
};

// 删除账单
const deleteBill = async (event, openid) => {
  const { billId } = event;
  if (!billId) return { success: false, errMsg: "账单ID不能为空" };

  const bill = await db.collection("bills").doc(billId).get();
  if (!bill.data) return { success: false, errMsg: "账单不存在" };

  if (bill.data.payerOpenId !== openid) {
    return { success: false, errMsg: "只有垫付人可以删除账单" };
  }

  await db.collection("bills").doc(billId).remove();
  return { success: true };
};

// 云函数入口函数
exports.main = async (event, context) => {
  try {
    const wxContext = cloud.getWXContext();
    const openid = wxContext.OPENID;
    const { type } = event;

    switch (type) {
      case "addBill":
        return await addBill(event, openid);
      case "getBillList":
        return await getBillList(event, openid);
      case "getBillDetail":
        return await getBillDetail(event, openid);
      case "updateBillStatus":
        return await updateBillStatus(event, openid);
      case "deleteBill":
        return await deleteBill(event, openid);
      default:
        return { success: false, errMsg: "未知操作类型" };
    }
  } catch (e) {
    console.error(e);
    return { success: false, errMsg: e.message || String(e) };
  }
};
