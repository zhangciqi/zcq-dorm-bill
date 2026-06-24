const cloud = require("wx-server-sdk");
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});
const db = cloud.database();
const _ = db.command;

const generateShareCode = () => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
};

const createRoom = async (event, openid) => {
  const { roomName, userInfo = {} } = event;
  if (!roomName || roomName.trim() === "") {
    return { success: false, errMsg: "房间名称不能为空" };
  }
  const trimmedName = roomName.trim();

  try {
    await db.createCollection("rooms");
  } catch (e) {
    // 集合已存在则忽略
  }

  let shareCode = generateShareCode();
  let codeExists = true;
  let attempts = 0;
  while (codeExists && attempts < 10) {
    const existing = await db.collection("rooms").where({ shareCode }).get();
    codeExists = existing.data.length > 0;
    if (codeExists) {
      shareCode = generateShareCode();
    }
    attempts++;
  }
  if (codeExists) {
    return { success: false, errMsg: "生成分享码失败，请重试" };
  }

  const result = await db.collection("rooms").add({
    data: {
      roomName: trimmedName,
      creatorOpenId: openid,
      members: [
        {
          openId: openid,
          nickName: userInfo.nickName || "",
          avatarUrl: userInfo.avatarUrl || "",
        },
      ],
      shareCode,
      createTime: db.serverDate(),
      updateTime: db.serverDate(),
    },
  });

  return { success: true, data: { roomId: result._id, shareCode } };
};

const joinRoom = async (event, openid) => {
  const { roomId, userInfo = {} } = event;
  if (!roomId) {
    return { success: false, errMsg: "房间ID不能为空" };
  }

  const room = await db.collection("rooms").doc(roomId).get();
  if (!room.data) {
    return { success: false, errMsg: "房间不存在" };
  }

  const members = room.data.members || [];
  if (members.some((m) => m.openId === openid)) {
    return { success: false, errMsg: "您已在房间中" };
  }

  await db.collection("rooms").doc(roomId).update({
    data: {
      members: _.push({
        openId: openid,
        nickName: userInfo.nickName || "",
        avatarUrl: userInfo.avatarUrl || "",
      }),
      updateTime: db.serverDate(),
    },
  });

  return { success: true };
};

const joinByShareCode = async (event, openid) => {
  const { shareCode, userInfo = {} } = event;
  if (!shareCode || shareCode.trim() === "") {
    return { success: false, errMsg: "分享码不能为空" };
  }

  const roomResult = await db.collection("rooms").where({ shareCode: shareCode.trim().toUpperCase() }).get();
  if (roomResult.data.length === 0) {
    return { success: false, errMsg: "分享码无效，房间不存在" };
  }

  const room = roomResult.data[0];
  const members = room.members || [];
  if (members.some((m) => m.openId === openid)) {
    return { success: false, errMsg: "您已在房间中" };
  }

  await db.collection("rooms").doc(room._id).update({
    data: {
      members: _.push({
        openId: openid,
        nickName: userInfo.nickName || "",
        avatarUrl: userInfo.avatarUrl || "",
      }),
      updateTime: db.serverDate(),
    },
  });

  return { success: true, data: { roomId: room._id, roomName: room.roomName } };
};

const generateShareCodeForRoom = async (event, openid) => {
  const { roomId } = event;
  if (!roomId) {
    return { success: false, errMsg: "房间ID不能为空" };
  }

  const room = await db.collection("rooms").doc(roomId).get();
  if (!room.data) {
    return { success: false, errMsg: "房间不存在" };
  }

  if (room.data.creatorOpenId !== openid) {
    return { success: false, errMsg: "只有房间创建者可以生成分享码" };
  }

  let shareCode = generateShareCode();
  let codeExists = true;
  let attempts = 0;
  while (codeExists && attempts < 10) {
    const existing = await db.collection("rooms").where({ shareCode }).get();
    codeExists = existing.data.length > 0;
    if (codeExists) {
      shareCode = generateShareCode();
    }
    attempts++;
  }
  if (codeExists) {
    return { success: false, errMsg: "生成分享码失败，请重试" };
  }

  await db.collection("rooms").doc(roomId).update({
    data: {
      shareCode,
      updateTime: db.serverDate(),
    },
  });

  return { success: true, data: { shareCode } };
};

const getRoomList = async (event, openid) => {
  const list = await db
    .collection("rooms")
    .where(
      _.or([
        { creatorOpenId: openid },
        { members: _.elemMatch({ openId: openid }) },
      ])
    )
    .orderBy("updateTime", "desc")
    .get();

  return { success: true, data: list.data };
};

const getRoomDetail = async (event, openid) => {
  const { roomId } = event;
  if (!roomId) {
    return { success: false, errMsg: "房间ID不能为空" };
  }

  const room = await db.collection("rooms").doc(roomId).get();
  if (!room.data) {
    return { success: false, errMsg: "房间不存在" };
  }

  const members = room.data.members || [];
  const isMember =
    members.some((m) => m.openId === openid) ||
    room.data.creatorOpenId === openid;
  if (!isMember) {
    return { success: false, errMsg: "您不是该房间成员" };
  }

  return { success: true, data: room.data };
};

const deleteRoom = async (event, openid) => {
  const { roomId } = event;
  if (!roomId) {
    return { success: false, errMsg: "房间ID不能为空" };
  }

  const room = await db.collection("rooms").doc(roomId).get();
  if (!room.data) {
    return { success: false, errMsg: "房间不存在" };
  }

  if (room.data.creatorOpenId !== openid) {
    return { success: false, errMsg: "只有房间创建者可以删除房间" };
  }

  await db.collection("rooms").doc(roomId).remove();
  await db.collection("bills").where({ roomId }).remove();

  return { success: true };
};

exports.main = async (event, context) => {
  try {
    const wxContext = cloud.getWXContext();
    const openid = wxContext.OPENID;
    const { type } = event;

    switch (type) {
      case "createRoom":
        return await createRoom(event, openid);
      case "joinRoom":
        return await joinRoom(event, openid);
      case "joinByShareCode":
        return await joinByShareCode(event, openid);
      case "generateShareCode":
        return await generateShareCodeForRoom(event, openid);
      case "getRoomList":
        return await getRoomList(event, openid);
      case "getRoomDetail":
        return await getRoomDetail(event, openid);
      case "deleteRoom":
        return await deleteRoom(event, openid);
      default:
        return { success: false, errMsg: "未知操作类型" };
    }
  } catch (e) {
    console.error(e);
    return { success: false, errMsg: e.message || String(e) };
  }
};