const cloud = require("wx-server-sdk");
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV,
});

/**
 * 获取云存储文件的临时访问链接
 * 适用于多人共享图片场景（如账单凭证）
 * @param {string[]} fileIDs 云存储文件 ID 列表
 * @returns {Object[]} 包含 fileID 和 tempFileURL 的对象列表
 */
exports.main = async (event, context) => {
  try {
    const { fileIDs } = event;

    if (!fileIDs || !Array.isArray(fileIDs) || fileIDs.length === 0) {
      return { success: false, errMsg: "fileIDs 参数无效，必须为非空数组" };
    }

    // 过滤掉空值
    const validFileIDs = fileIDs.filter((id) => typeof id === "string" && id.trim().length > 0);

    if (validFileIDs.length === 0) {
      return { success: false, errMsg: "没有有效的 fileID" };
    }

    const result = await cloud.getTempFileURL({
      fileList: validFileIDs,
    });

    const fileList = result.fileList || [];
    const data = fileList.map((item) => ({
      fileID: item.fileID,
      tempFileURL: item.tempFileURL,
      status: item.status,
      errMsg: item.errMsg || "",
    }));

    return { success: true, data };
  } catch (e) {
    console.error("getImageUrl error:", e);
    return { success: false, errMsg: e.message || String(e) };
  }
};
