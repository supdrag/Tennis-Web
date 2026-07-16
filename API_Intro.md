# Tennis Web 对外接口说明（API Intro）

本文档基于当前后端实现（`server/index.js`）整理，供硬件/采集侧联调使用。  
API 前缀统一为：`/api/v1`

## 1. 基础约定

### 1.1 Base URL
- 本地默认：`http://localhost:3000/api/v1`
- 端口由环境变量 `API_PORT` 控制（默认 `3000`）

### 1.2 鉴权
- 需要登录后获取 `token`
- 之后请求头统一带：

```http
Authorization: Bearer <token>
Content-Type: application/json
```

### 1.3 时间与时区
- 接口中的时间字段统一为 ISO 字符串（如 `2026-05-11T07:23:45.123Z`，UTC）

### 1.4 通用返回格式
- 成功：直接返回业务对象/数组（无统一 `code` 包裹）
- 失败：HTTP 4xx/5xx，响应体：

```json
{ "message": "错误信息" }
```

### 1.5 角色
- `student`：学生
- `teacher`：教师

---

## 2. 接口总览

### 2.1 健康检查

#### `GET /health`
- 鉴权：否
- 返回：

```json
{ "status": "ok", "now": "2026-05-11T07:23:45.123Z" }
```

---

### 2.2 认证与会话

#### `POST /auth/login`
- 鉴权：否
- Body:

```json
{ "role": "student", "username": "alice", "password": "123456" }
```

- 返回：

```json
{
  "token": "mock-token-3001-1715400000000",
  "sessionId": "login_xxx",
  "user": {
    "id": 3001,
    "username": "alice",
    "name": "张三",
    "role": "student",
    "phone": "",
    "pdfExportMode": "browser-downloads",
    "avatarUrl": "",
    "headline": "",
    "bio": "",
    "createdAt": "2026-05-11T07:23:45.123Z",
    "classId": null,
    "classStatus": "none",
    "className": null
  }
}
```

#### `POST /auth/register`
- 鉴权：否
- Body:

```json
{
  "role": "student",
  "username": "alice",
  "password": "123456",
  "name": "张三",
  "phone": "13800000000",
  "avatarUrl": ""
}
```

- 返回同 `login`（`token + sessionId + user`）

#### `POST /auth/heartbeat`
- 鉴权：是
- Body:

```json
{ "sessionId": "login_xxx" }
```

- 返回：

```json
{ "success": true }
```

#### `POST /auth/logout`
- 鉴权：是
- Body:

```json
{ "sessionId": "login_xxx" }
```

- 返回：

```json
{ "success": true }
```

---

### 2.3 用户

#### `GET /user/info`
- 鉴权：是
- 返回：当前用户信息（结构同 `login.user`）

#### `PATCH /user/profile`
- 鉴权：是
- Body（可部分更新）：

```json
{
  "phone": "13800000000",
  "pdfExportMode": "browser-downloads",
  "avatarUrl": "https://xxx/avatar.png"
}
```

- `pdfExportMode` 仅支持：`browser-downloads | save-as-dialog`
- 返回：更新后的用户信息

#### `POST /user/password/change`
- 鉴权：是
- Body:

```json
{ "oldPassword": "123456", "newPassword": "654321" }
```

- 返回：

```json
{ "success": true }
```

#### `GET /user/sessions/latest`
- 鉴权：是
- 返回：

```json
{
  "lastLoginAt": "2026-05-11T07:23:45.123Z",
  "onlineSeconds": 3661
}
```

---

### 2.4 设备状态

#### `GET /device/status`
- 鉴权：是
- 返回：

```json
{
  "devices": [
    {
      "nodeId": 1,
      "name": "右腕",
      "battery": 86,
      "heartRate": 126,
      "oxygen": 98,
      "online": false,
      "signal": 18
    }
  ]
}
```

说明：
- 当前逻辑为“存在最近 running 训练会话”时全设备 `online=true`，否则 `false`
- 目前实时生理/姿态值仍为 mock 随机值，后续可替换为硬件真实上报链路

---

### 2.5 仪表盘

#### `GET /dashboard/student`
- 鉴权：是（`student`）
- 返回：`latestReport`、`recentReports`、`stats`
- `stats` 中累计训练、平均得分均仅按 `isValid=true` 报告统计

#### `GET /dashboard/teacher`
- 鉴权：是（`teacher`）
- 返回：`stats`、`pendingApplications`、`recentReports`
- 教师端报告统计同样仅统计 `isValid=true`

---

### 2.6 班级与申请

#### `POST /class/apply`
- 鉴权：是（`student`）
- Body:

```json
{ "inviteCode": "ACE-1234" }
```

- 返回：

```json
{ "success": true, "className": "基础训练班" }
```

#### `GET /class/my`
- 鉴权：是（`student`）
- 返回：当前班级对象或 `null`

#### `GET /class/applications`
- 鉴权：是（`student`）
- 返回：当前学生全部入班申请记录

#### `GET /teacher/classes`
- 鉴权：是（`teacher`）
- 返回：教师名下班级列表（含 `studentCount`、`pendingCount`）

#### `POST /teacher/classes`
- 鉴权：是（`teacher`）
- Body:

```json
{ "name": "基础训练班", "summary": "每周三次" }
```

- 返回：新建班级详情（含 `inviteCode`）

#### `GET /teacher/classes/:classId`
- 鉴权：是（`teacher`）
- 返回：班级详情、学生列表、`pendingCount`

#### `GET /teacher/classes/:classId/applications`
- 鉴权：是（`teacher`）
- 返回：该班级申请记录列表

#### `POST /teacher/classes/:classId/applications/:applicationId/:action`
- 鉴权：是（`teacher`）
- `:action` 只能是 `approve` 或 `reject`
- 返回：

```json
{ "success": true }
```

---

### 2.7 教师学生列表

#### `GET /teacher/students`
- 鉴权：是（`teacher`）
- Query（可选）：
- `className`
- `studentName`
- `phone`
- 返回：教师名下学生列表（含 `reportCount`，仅统计有效报告）

#### `GET /teacher/students/:studentId`
- 鉴权：是（`teacher`）
- Query（可选筛选）：
- `createdAtFrom` / `createdAtTo`（格式：`YYYY-MM-DD-HH`）
- `scoreMin` / `scoreMax`
- `durationMinMinutes` / `durationMaxMinutes`
- `totalHitsMin` / `totalHitsMax`
- 返回：学生信息 + 报告列表

---

### 2.8 报告

#### `GET /report/history`
- 鉴权：是（`student` 或 `teacher`）
- Query（可选筛选，同上）：
- `createdAtFrom` / `createdAtTo`（`YYYY-MM-DD-HH`）
- `scoreMin` / `scoreMax`
- `durationMinMinutes` / `durationMaxMinutes`
- `totalHitsMin` / `totalHitsMax`
- 返回：报告数组（字段见下）

#### `GET /report/:reportId`
- 鉴权：是（学生仅能看自己；教师仅能看自己班级学生）
- 返回（核心字段）：

```json
{
  "id": "report_1004",
  "sessionId": "session_xxx",
  "studentId": 3001,
  "studentName": "张三",
  "startedAt": "2026-05-11T07:00:00.000Z",
  "createdAt": "2026-05-11T07:25:00.000Z",
  "durationSeconds": 1500,
  "totalScore": 88,
  "totalHits": 72,
  "isValid": true,
  "endReason": "normal",
  "invalidReasonType": "none",
  "invalidReasonText": "",
  "actions": [],
  "errors": [],
  "heartTrend": [],
  "oxygenTrend": [],
  "environmentTrend": [],
  "pressureTrend": [],
  "health": {},
  "environment": {},
  "aiAdvice": "",
  "teacherComment": null
}
```

`invalidReasonType` 取值：
- `none`
- `short_duration`
- `aborted`
- `user_feedback`

#### `GET /report/:reportId/comment`
- 鉴权：是
- 返回：教师评语对象或 `null`

#### `POST /teacher/reports/:reportId/comment`
- 鉴权：是（`teacher`）
- Body:

```json
{ "text": "建议加强转髋发力。" }
```

- 返回：已保存评语对象

#### `POST /report/:reportId/invalid-feedback`
- 鉴权：是（学生本人或其教师）
- Body:

```json
{ "reason": "设备佩戴松动导致数据异常" }
```

- 约束：`reason` 必填，最多 50 字
- 返回：

```json
{
  "success": true,
  "reportId": "report_1004",
  "isValid": false,
  "invalidReasonType": "user_feedback",
  "invalidReasonText": "设备佩戴松动导致数据异常"
}
```

说明：提交后立即生效，标记为无效记录，不支持恢复。

---

### 2.9 运动会话（硬件联调重点）

#### `POST /sport/start`
- 鉴权：是（`student`）
- Body：无
- 返回：

```json
{
  "sessionId": "session_xxx",
  "startedAt": "2026-05-11T07:00:00.000Z",
  "elapsedSeconds": 0
}
```

说明：若已有 running 会话，会直接返回现有会话。

#### `GET /sport/active`
- 鉴权：是（`student`）
- 返回：当前 running 会话对象或 `null`

#### `GET /sport/realtime/:sessionId`
- 鉴权：是
- 返回：环境 + 设备实时数据（当前为 mock）

```json
{
  "environment": { "temperature": 26, "humidity": 58, "pressure": 1010 },
  "devices": [
    {
      "nodeId": 1,
      "name": "右腕",
      "battery": 86,
      "heartRate": 126,
      "oxygen": 98,
      "online": false,
      "signal": 18,
      "accel": [3, 6, 8],
      "gyro": [32, 48, 57],
      "euler": [12, -3, 20]
    }
  ]
}
```

#### `GET /sport/action/:sessionId`
- 鉴权：是
- 返回：动作识别结果（当前为 mock）

```json
{
  "action": "正手接球",
  "score": 89,
  "warning": "提前引拍",
  "vibrationTag": "纠错提示"
}
```

#### `POST /sport/end`
- 鉴权：是（`student`）
- Body:

```json
{
  "sessionId": "session_xxx",
  "endReason": "normal",
  "abortReason": ""
}
```

- 字段约束：
- `sessionId` 必填
- `endReason`：`normal | aborted`（缺省按 `normal`）
- 若 `endReason=aborted`，`abortReason` 必填且 <= 50 字
- 返回：

```json
{ "msg": "分析中", "reportId": "report_1004" }
```

---

## 3. 无效报告判定规则（当前版本）

- `endReason=aborted`：无效，`invalidReasonType=aborted`，默认文案“异常终止，记录无效。”
- 非异常终止且 `durationSeconds < 300`：无效，`invalidReasonType=short_duration`，文案“时长过短，记录无效。”
- 用户主动异常反馈：无效，`invalidReasonType=user_feedback`，原因为用户填写内容
- 有效报告才计入学生/教师端累计时长、平均分、报告数等统计

---

## 4. 硬件联调建议时序

1. 登录拿 `token`
2. `POST /sport/start` 拿 `sessionId`
3. 训练中轮询：
- `GET /sport/realtime/:sessionId`
- `GET /sport/action/:sessionId`
4. 正常结束：
- `POST /sport/end` with `endReason=normal`
5. 异常结束：
- `POST /sport/end` with `endReason=aborted` + `abortReason`
6. 训练后拉取：
- `GET /report/history`
- `GET /report/:reportId`

---

## 5. 备注

- 当前 `/sport/realtime`、`/sport/action` 仍是 mock 数据源，接口结构已稳定，可先按字段对接。
- 后续接入真实硬件流时，建议优先保持返回结构兼容，避免前端重复改动。
