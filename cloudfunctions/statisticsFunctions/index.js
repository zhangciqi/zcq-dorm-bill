const cloud = require("wx-server-sdk");
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});
const db = cloud.database();
const _ = db.command;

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

const getMonthlySummary = async (event, openid) => {
  const { roomId, month } = event;
  if (!roomId) return { success: false, errMsg: "房间ID不能为空" };

  const check = await checkRoomMember(roomId, openid);
  if (!check.valid) return check;

  const now = new Date();
  const currentMonth = month || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  const bills = await db.collection("bills")
    .where({ roomId, month: currentMonth })
    .get();

  const billList = bills.data || [];

  const totalAmount = billList.reduce((sum, b) => sum + (b.amount || 0), 0);
  const billCount = billList.length;
  const settledCount = billList.filter((b) => (b.shares || []).every((s) => s.paid)).length;
  const unsettledCount = billCount - settledCount;

  const categoryStats = {
    water: 0,
    electric: 0,
    network: 0,
    other: 0,
  };
  billList.forEach((b) => {
    if (categoryStats.hasOwnProperty(b.type)) {
      categoryStats[b.type] += b.amount || 0;
    }
  });

  const avgPerPerson = check.data.members.length > 0
    ? Number((totalAmount / check.data.members.length).toFixed(2))
    : 0;

  return {
    success: true,
    data: {
      month: currentMonth,
      totalAmount: Number(totalAmount.toFixed(2)),
      billCount,
      settledCount,
      unsettledCount,
      avgPerPerson,
      categoryStats: {
        water: Number(categoryStats.water.toFixed(2)),
        electric: Number(categoryStats.electric.toFixed(2)),
        network: Number(categoryStats.network.toFixed(2)),
        other: Number(categoryStats.other.toFixed(2)),
      },
      memberCount: check.data.members.length,
    },
  };
};

const getMemberStats = async (event, openid) => {
  const { roomId, month } = event;
  if (!roomId) return { success: false, errMsg: "房间ID不能为空" };

  const check = await checkRoomMember(roomId, openid);
  if (!check.valid) return check;

  const now = new Date();
  const currentMonth = month || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  const bills = await db.collection("bills")
    .where({ roomId, month: currentMonth })
    .get();

  const billList = bills.data || [];
  const members = check.data.members || [];

  const memberStats = members.map((m) => {
    let totalPaid = 0;
    let totalOwed = 0;
    let settledBills = 0;
    let totalBills = 0;

    billList.forEach((b) => {
      const share = (b.shares || []).find((s) => s.openId === m.openId);
      if (!share) return;
      totalBills++;
      totalOwed += share.amount || 0;
      if (share.paid) {
        settledBills++;
      }
      if (b.payerOpenId === m.openId) {
        totalPaid += b.amount || 0;
      }
    });

    return {
      openId: m.openId,
      nickName: m.nickName || "成员",
      avatarUrl: m.avatarUrl || "",
      totalPaid: Number(totalPaid.toFixed(2)),
      totalOwed: Number(totalOwed.toFixed(2)),
      netBalance: Number((totalPaid - totalOwed).toFixed(2)),
      settledBills,
      totalBills,
      paidRate: totalBills > 0 ? Number(((settledBills / totalBills) * 100).toFixed(0)) : 0,
    };
  });

  return { success: true, data: { month: currentMonth, members: memberStats } };
};

exports.main = async (event, context) => {
  try {
    const wxContext = cloud.getWXContext();
    const openid = wxContext.OPENID;
    const { type } = event;

    switch (type) {
      case "getMonthlySummary":
        return await getMonthlySummary(event, openid);
      case "getMemberStats":
        return await getMemberStats(event, openid);
      default:
        return { success: false, errMsg: "未知操作类型" };
    }
  } catch (e) {
    console.error(e);
    return { success: false, errMsg: e.message || String(e) };
  }
};