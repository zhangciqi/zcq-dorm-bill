const cloud = require("wx-server-sdk");
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});
const db = cloud.database();

exports.main = async (event, context) => {
  try {
    await db.createCollection("rooms");
  } catch (e) {
    console.log("rooms collection may already exist", e.message);
  }
  try {
    await db.createCollection("bills");
  } catch (e) {
    console.log("bills collection may already exist", e.message);
  }
  try {
    await db.createCollection("users");
  } catch (e) {
    console.log("users collection may already exist", e.message);
  }
  return { success: true, msg: "集合初始化完成，请在云开发控制台配置权限与索引" };
};