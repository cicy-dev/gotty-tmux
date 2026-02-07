# Gotty Tmux Manager

基于 Express + Gotty + Tmux 的 Web 终端会话管理系统。

## ✨ 特性

- 🖥️ **Web 终端管理**: 通过浏览器管理多个终端会话
- 🔗 **安全访问**: 临时 Token 认证，长期有效
- 📸 **截图功能**: 实时获取终端内容
- 🔌 **反向代理**: Express 统一处理 HTTP/WebSocket
- 🔄 **进程监控**: 自动检测和重启崩溃的会话
- ♻️ **端口回收**: 自动回收和复用端口
- 📝 **日志记录**: 详细的访问和会话日志
- 🎨 **Web 界面**: 现代化深色主题管理界面

## 📁 项目结构

```
gotty-tmux/
├── src/
│   ├── server.js                 # Express 服务器入口
│   ├── routes/
│   │   ├── api.js               # REST API 路由
│   │   └── terminal.js          # 终端代理路由
│   ├── services/
│   │   ├── SessionManager.js    # 会话管理
│   │   ├── GottyManager.js      # Gotty 进程管理
│   │   ├── TmuxManager.js       # Tmux 会话管理
│   │   ├── PortAllocator.js     # 端口分配与回收
│   │   ├── ScreenshotService.js # 截图服务
│   │   └── Logger.js            # 日志服务
│   └── middleware/
│       ├── auth.js              # Token 验证
│       └── errorHandler.js      # 错误处理
├── web/
│   └── index.html               # Web 管理界面
├── logs/                        # 日志目录
├── data/                        # 数据持久化
└── docs/
    └── frontend-requirements.md # 前端需求文档
```

## 🚀 快速开始

### 环境要求

- Node.js >= 18.0.0
- tmux
- gotty

### 安装

```bash
# 克隆项目
git clone <repository>
cd gotty-tmux

# 安装依赖
npm install

# 启动服务器
npm start
```

### 开发模式

```bash
npm run dev
```

## 🔌 API 接口

### 创建会话

```bash
POST /api/sessions
Content-Type: application/json

{
  "name": "dev-server",
  "workingDir": "/home/user/project",
  "commands": ["npm start"]
}
```

### 列出会话

```bash
GET /api/sessions
```

### 删除会话

```bash
DELETE /api/sessions/:token
```

### 获取截图

```bash
GET /api/sessions/:token/screenshot
```

### 访问终端

```bash
GET /terminal/:token
```

## ⚙️ 配置

环境变量:

```env
PORT=3000                          # 服务器端口
GOTTY_PORT_START=18000             # Gotty 起始端口
GOTTY_PORT_END=18999               # Gotty 结束端口
LOG_LEVEL=info                     # 日志级别
TMUX_SOCKET_DIR=/tmp/tmux-gotty    # Tmux socket 目录
SCREENSHOT_CACHE_TTL=60            # 截图缓存时间(秒)
```

## 📝 日志

日志文件保存在 `logs/` 目录:

- `combined.log` - 综合日志
- `error.log` - 错误日志
- `access.log` - 访问日志
- `session.log` - 会话生命周期日志

## 🔒 安全

- Token 长期有效，可重复访问
- 只读模式（`--permit-write=false`）
- Express 统一认证，gotty 不处理认证
- 支持 iframe 嵌入

## 🛠️ 技术栈

**后端:**
- Express.js
- http-proxy-middleware
- nanoid (Token 生成)
- winston (日志)
- node-cron (定时任务)

**终端:**
- gotty (Web 终端)
- tmux (会话管理)

**前端:**
- 原生 HTML + CSS + JavaScript
- 深色主题 UI

## 📄 许可证

MIT

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！

---

**注意**: 此项目仅供学习和个人使用。生产环境请配置适当的安全措施。
