const cloud = require("wx-server-sdk");
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});
const db = cloud.database();

const getUser = async (event, openid) => {
  const targetOpenId = event.openId || openid;
  try {
    const result = await db.collection("users").where({ openId: targetOpenId }).get();
    if (result.data.length > 0) {
      return { success: true, data: result.data[0] };
    }
    return { success: false, errMsg: "用户不存在" };
  } catch (e) {
    console.error("getUser error:", e);
    return { success: false, errMsg: e.message || String(e) };
  }
};

const initUser = async (event, openid) => {
  const { nickName, avatarUrl } = event;
  try {
    const existing = await db.collection("users").where({ openId: openid }).get();
    if (existing.data.length > 0) {
      const updateData = {};
      if (nickName) updateData.nickName = nickName;
      if (avatarUrl) updateData.avatarUrl = avatarUrl;
      if (Object.keys(updateData).length > 0) {
        updateData.updateTime = db.serverDate();
        await db.collection("users").doc(existing.data[0]._id).update({ data: updateData });
      }
      return { success: true, data: existing.data[0] };
    }

    const result = await db.collection("users").add({
      data: {
        openId: openid,
        nickName: nickName || "",
        avatarUrl: avatarUrl || "",
        createTime: db.serverDate(),
        updateTime: db.serverDate(),
      },
    });

    return { success: true, data: { _id: result._id, openId: openid, nickName: nickName || "", avatarUrl: avatarUrl || "" } };
  } catch (e) {
    console.error("initUser error:", e);
    return { success: false, errMsg: e.message || String(e) };
  }
};

const updateUser = async (event, openid) => {
  const { nickName, avatarUrl } = event;
  try {
    const existing = await db.collection("users").where({ openId: openid }).get();
    if (existing.data.length === 0) {
      return { success: false, errMsg: "用户不存在，请先初始化" };
    }

    const updateData = {};
    if (nickName !== undefined) updateData.nickName = nickName;
    if (avatarUrl !== undefined) updateData.avatarUrl = avatarUrl;
    updateData.updateTime = db.serverDate();

    await db.collection("users").doc(existing.data[0]._id).update({ data: updateData });

    const updated = await db.collection("users").doc(existing.data[0]._id).get();
    return { success: true, data: updated.data };
  } catch (e) {
    console.error("updateUser error:", e);
    return { success: false, errMsg: e.message || String(e) };
  }
};

const batchGetUsers = async (event, openid) => {
  const { openIds } = event;
  if (!openIds || !Array.isArray(openIds) || openIds.length === 0) {
    return { success: false, errMsg: "openIds 参数无效" };
  }
  try {
    const result = await db.collection("users").where({
      openId: db.command.in(openIds),
    }).get();
    return { success: true, data: result.data };
  } catch (e) {
    console.error("batchGetUsers error:", e);
    return { success: false, errMsg: e.message || String(e) };
  }
};

const uploadAvatar = async (event, openid) => {
  const { fileID } = event;
  if (!fileID || typeof fileID !== "string") {
    return { success: false, errMsg: "fileID 参数无效" };
  }

  try {
    const existing = await db.collection("users").where({ openId: openid }).get();
    if (existing.data.length === 0) {
      return { success: false, errMsg: "用户不存在，请先初始化" };
    }

    await db.collection("users").doc(existing.data[0]._id).update({
      data: {
        avatarUrl: fileID,
        updateTime: db.serverDate(),
      },
    });

    return { success: true, data: { avatarUrl: fileID } };
  } catch (e) {
    console.error("uploadAvatar error:", e);
    return { success: false, errMsg: e.message || String(e) };
  }
};

exports.main = async (event, context) => {
  try {
    const wxContext = cloud.getWXContext();
    const openid = wxContext.OPENID;
    const { type } = event;

    switch (type) {
      case "getUser":
        return await getUser(event, openid);
      case "initUser":
        return await initUser(event, openid);
      case "updateUser":
        return await updateUser(event, openid);
      case "batchGetUsers":
        return await batchGetUsers(event, openid);
      case "uploadAvatar":
        return await uploadAvatar(event, openid);
      default:
        return { success: false, errMsg: "未知操作类型" };
    }
  } catch (e) {
    console.error(e);
    return { success: false, errMsg: e.message || String(e) };
  }
};