# 寝室水电费分摊助手 — 最终进度

## 第二次课要求完成情况

### 必须实现（下课前验收）✅ 全部完成

| 要求 | 状态 | 实现说明 |
|------|------|---------|
| 添加功能 | ✅ | `pages/addBill/index` 录入账单表单，支持水费/电费/网费/其他 |
| 列表展示 | ✅ | `pages/roomList/index` 房间列表 + `pages/roomDetail/index` 账单列表 |
| 数据上云 | ✅ | 所有数据通过云函数写入云数据库，换设备登录数据仍在 |
| 至少 2 个页面 | ✅ | 6 个页面（roomList, createRoom, roomDetail, addBill, billDetail, joinRoom） |

### 加分项（可选）✅ 全部完成

| 要求 | 状态 | 实现说明 |
|------|------|---------|
| 删除/编辑已有记录 | ✅ | 可删除账单（`billFunctions.deleteBill`）和房间（`roomFunctions.deleteRoom`） |
| 按条件筛选或搜索 | ✅ | 账单按月份筛选（`billFunctions.getBillList` 支持 month 参数） |
| 数据统计展示 | ✅ | 本月汇总统计（总金额、人均、分类统计） |

## 已完成的云函数

| 云函数 | 功能 | 状态 |
|--------|------|------|
| initDB | 初始化数据库集合（rooms, bills, users） | ✅ |
| users | 用户信息管理（getUser, initUser, updateUser, batchGetUsers） | ✅ |
| roomFunctions | 房间管理（createRoom, joinRoom, joinByShareCode, generateShareCode, getRoomList, getRoomDetail, deleteRoom） | ✅ |
| billFunctions | 账单管理（addBill, getBillList, getBillDetail, updateBillStatus, deleteBill） | ✅ |
| statisticsFunctions | 数据统计（getMonthlySummary, getMemberStats） | ✅ |

## 已完成的页面

| 页面 | 功能 | 状态 |
|------|------|------|
| roomList | 房间列表，创建/加入房间入口 | ✅ |
| createRoom | 创建房间，显示用户头像昵称 | ✅ |
| joinRoom | 通过6位分享码加入房间 | ✅ |
| roomDetail | 房间详情，分享码，成员列表，统计卡片，账单列表 | ✅ |
| addBill | 录入账单，分摊预览 | ✅ |
| billDetail | 账单详情，分摊明细，缴费状态切换 | ✅ |

## 部署步骤

### 1. 上传云函数（在微信开发者工具中）

右键以下目录，选择 **"上传并部署 - 云端安装依赖"**：
- `cloudfunctions/initDB`
- `cloudfunctions/users`
- `cloudfunctions/roomFunctions`
- `cloudfunctions/billFunctions`
- `cloudfunctions/statisticsFunctions`

### 2. 初始化数据库

在云开发控制台 → 云函数 → `initDB` → 点击"测试"执行

### 3. 配置数据库权限

| 集合 | 读权限 | 写权限 |
|------|--------|--------|
| users | 所有用户可读 | 仅创建者可写 |
| rooms | 所有用户可读 | 仅创建者可写 |
| bills | 所有用户可读 | 仅创建者可写 |

### 4. 配置索引

| 集合 | 字段 | 索引类型 |
|------|------|---------|
| users | openId | 唯一索引 |
| rooms | shareCode | 唯一索引 |
| rooms | creatorOpenId | 普通索引 |
| rooms | updateTime | 普通索引 |
| bills | roomId | 普通索引 |
| bills | month | 普通索引 |

## 联机功能说明

1. 用户A创建房间 → 自动生成6位分享码
2. 用户A将分享码发送给用户B
3. 用户B输入分享码加入房间
4. 任一成员录入账单 → 自动均摊
5. 所有成员可查看账单和统计数据
6. 数据存储在云数据库，换设备不丢失
