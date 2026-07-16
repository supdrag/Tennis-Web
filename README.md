# 智能网球助教（Tennis Web）

Vue 3 + Vite 前端，内置 Node API（Express）并连接本地 MySQL。

## 账号（默认种子数据）
- 学生：`ace_stu / 123456`
- 教师：`coach_lin / 123456`

## 快速启动（推荐）
```powershell
npm install
npm run api
```

新开一个终端：
```powershell
npm run dev
```

浏览器访问：`http://localhost:5173`

## 数据库初始化
已提供脚本：`docs/database/mysql-init.sql`

执行（PowerShell）：
```powershell
Get-Content -Raw .\docs\database\mysql-init.sql | D:\Desktop\Computer\mysql_learning\mysql\bin\mysql.exe -utennis_master -ptennis666 --default-character-set=utf8mb4
```

## 环境变量
前端：`.env`
```env
VITE_USE_MOCK=false
VITE_API_BASE_URL=/api/v1
```
说明：
- `VITE_USE_MOCK=false`：默认走 MySQL API（推荐）
- `VITE_USE_MOCK=true`：切回本地 mock 数据

后端：`.env.api`
```env
API_PORT=3000
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=tennis_master
DB_PASSWORD=tennis666
DB_NAME=app_db
```

## 常用命令
- `npm run api` 启动 API
- `npm run dev` 启动前端开发服务
- `npm run dev:api` 启动 API（watch）
- `npm run dev:web` 启动前端（同 `npm run dev`）
- `npm run build` 前端打包
- `npm run preview` 预览前端打包结果

## 当前交互说明（关键）
- 登录页主按钮文案为“登录”。
- 学生/教师报告筛选中的时间使用自定义选择面板（年-月-日-时），精度到“小时”。
- 报告筛选时间传参格式：`YYYY-MM-DD-HH`。
