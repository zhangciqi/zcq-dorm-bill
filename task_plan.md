# 寝室水电费分摊助手 — 任务计划（已完成）

## 项目概述
基于微信小程序云开发，构建解决校园寝室水电费分摊痛点的实用工具。

## 云环境信息
- **APPID**: `wx20a28202e8b219a0`
- **云环境 ID**: `cloud1-d7gykne3od3fcfe7b`

## 第二次课要求

### 核心目标
用户能添加数据、查看数据，数据换设备不丢失。

### 必须实现（下课前验收）✅ 全部完成
- [x] **添加功能**：有表单页面，用户能输入内容并提交
  - 实现：`pages/addBill/index` 录入账单表单
- [x] **列表展示**：有列表页面，能从云数据库读取并展示所有记录
  - 实现：`pages/roomList/index` 房间列表、`pages/roomDetail/index` 账单列表
- [x] **数据上云**：所有数据写入云数据库，换设备登录数据仍在
  - 实现：通过云函数 `billFunctions` 和 `roomFunctions` 操作云数据库
- [x] **至少 2 个页面**：「添加页」+「列表页」为最低要求
  - 实现：6 个页面（roomList, createRoom, roomDetail, addBill, billDetail, joinRoom）

### 加分项（可选）✅ 全部完成
- [x] **删除/编辑已有记录**
  - 实现：可以删除账单（`billFunctions.deleteBill`）和房间（`roomFunctions.deleteRoom`）
- [x] **按条件筛选或搜索（如按日期、按分类）**
  - 实现：账单可以按月份筛选（`billFunctions.getBillList` 支持 month 参数）
- [x] **数据统计展示（如本月汇总、平均值）**
  - 实现：`statisticsFunctions.getMonthlySummary` 提供本月汇总统计（总金额、人均、分类统计）
  - 实现：`roomDetail` 页面展示统计卡片（本月总支出、人均应缴、账单笔数、分类明细）

## 数据库集合设计

### users 集合
| 字段 | 类型 | 索引 | 权限 |
|------|------|------|------|
| openId | String | 唯一索引 | 读：所有用户可读，写：仅创建者可写 |
| nickName | String | - | - |
| avatarUrl | String | - | - |
| createTime | Date | 普通索引 | - |
| updateTime | Date | - | - |

### rooms 集合
| 字段 | 类型 | 索引 | 权限 |
|------|------|------|------|
| roomName | String | 普通索引 | 读：所有用户可读，写：仅创建者可写 |
| creatorOpenId | String | 普通索引 | - |
| members | Array | 数组索引 | - |
| shareCode | String | 唯一索引 | - |
| createTime | Date | 普通索引 | - |
| updateTime | Date | 普通索引 | - |

### bills 集合
| 字段 | 类型 | 索引 | 权限 |
|------|------|------|------|
| roomId | String | 普通索引 | 读：所有用户可读，写：仅创建者可写 |
| type | String | 普通索引 | - |
| amount | Number | - | - |
| month | String | 普通索引 | - |
| payerOpenId | String | 普通索引 | - |
| remark | String | - | - |
| shares | Array | - | - |
| createTime | Date | 普通索引 | - |

## 云函数清单

| 云函数 | 功能 | 状态 |
|--------|------|------|
| initDB | 初始化数据库集合 | ✅ 已完成 |
| users | 用户信息管理 | ✅ 已完成 |
| roomFunctions | 房间管理（创建/加入/删除/分享） | ✅ 已完成 |
| billFunctions | 账单管理（添加/删除/查询/更新状态） | ✅ 已完成 |
| statisticsFunctions | 数据统计（汇总/分类/成员） | ✅ 已完成 |

## 验收标准

### 必须实现 ✅
1. ✅ 用户可以创建房间并邀请室友加入
2. ✅ 用户可以录入账单（水费/电费/网费/其他）
3. ✅ 账单自动均摊到所有成员
4. ✅ 可以查看账单列表和详情
5. ✅ 可以标记缴费状态
6. ✅ 数据存储在云数据库，换设备不丢失

### 加分项 ✅
1. ✅ 可以删除账单和房间
2. ✅ 可以按月份筛选账单
3. ✅ 本月汇总统计（总金额、各分类金额）
4. ✅ 成员缴费进度统计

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
