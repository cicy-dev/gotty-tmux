# Gotty-Tmux Web 前端功能需求文档

## 📋 项目概述

**项目名称**: Gotty Tmux Web Terminal Manager  
**目标**: 提供一个 Web 界面来管理基于 gotty + tmux 的终端会话  
**技术栈**: 现代前端框架（推荐 React/Vue）或原生 HTML+JS  
**后端 API**: Express.js (http://localhost:3000)

---

## 🎯 核心功能需求

### 1. 会话管理面板

#### 1.1 会话列表视图
- **功能**: 显示所有活跃的终端会话
- **展示字段**:
  - 会话名称（可编辑）
  - 创建时间（相对时间，如 "2分钟前"）
  - 最后访问时间
  - 访问次数
  - 状态指示器（在线/离线/重启中）
  - 操作按钮
- **排序**: 默认按最后访问时间倒序
- **搜索/过滤**: 按名称搜索
- **分页**: 如果会话数量 > 20，显示分页

#### 1.2 会话卡片/行设计
```
┌──────────────────────────────────────────────────────────────┐
│ [状态灯] 会话名称                    创建于 2分钟前           │
│ 状态: ● 在线  |  访问: 5次  |  最后访问: 刚刚                 │
│                                                              │
│ [打开终端]  [复制链接]  [查看截图]  [删除]                    │
└──────────────────────────────────────────────────────────────┘
```

#### 1.3 创建新会话
**表单字段**:
- 会话名称（可选，自动生成）
- 工作目录（可选，默认用户 home）
- 预设命令（可选，多行输入）
- 环境变量（可选，key-value 列表）

**创建流程**:
1. 用户填写表单
2. 调用 POST /api/sessions
3. 显示加载状态
4. 成功后自动打开终端或显示成功消息

---

### 2. 终端嵌入功能

#### 2.1 内嵌终端查看器
**功能**: 在管理页面内直接查看终端（iframe 嵌入）

**设计**:
- 点击 "打开终端" 弹出模态框/抽屉
- 模态框内嵌入 iframe，src = `/terminal/{token}`
- iframe 大小: 100% 宽度，最小高度 600px
- 支持全屏模式
- 显示当前会话信息（名称、创建时间）

**模态框布局**:
```
┌──────────────────────────────────────────────────────────────┐
│ 终端: dev-server                              [全屏] [关闭]  │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌──────────────────────────────────────────────────────┐   │
│  │                                                      │   │
│  │                  iframe 内容                         │   │
│  │               (gotty 终端)                           │   │
│  │                                                      │   │
│  └──────────────────────────────────────────────────────┘   │
│                                                              │
├──────────────────────────────────────────────────────────────┤
│  提示: 这是一个只读终端，所有用户看到相同内容                 │
└──────────────────────────────────────────────────────────────┘
```

#### 2.2 独立终端页面
**路由**: `/view/:token`
**功能**: 全屏显示单个终端
**用途**: 直接分享链接给用户

---

### 3. 截图预览功能

#### 3.1 缩略图显示
- 每个会话卡片显示最新截图缩略图
- 截图每秒自动刷新（轮询）
- 点击缩略图放大查看

#### 3.2 截图 API 调用
```javascript
GET /api/sessions/{token}/screenshot
Response: { image: "base64...", timestamp, text }
```

#### 3.3 截图查看器
- 点击截图打开灯箱/模态框
- 显示高清版本
- 支持下载为 PNG
- 显示原始文本内容（可复制）

---

### 4. 嵌入代码生成器

#### 4.1 自动生成嵌入代码
**功能**: 为每个会话生成 iframe 嵌入代码

**代码模板**:
```html
<iframe 
  src="http://localhost:3000/terminal/{token}"
  width="100%"
  height="600"
  frameborder="0"
  allow="clipboard-read; clipboard-write"
></iframe>
```

#### 4.2 代码片段界面
- 一键复制按钮
- 可选配置:
  - 宽度（默认 100%）
  - 高度（默认 600px）
  - 是否显示边框
- 实时预览效果

---

### 5. 实时监控面板（可选增强）

#### 5.1 系统状态
- 活跃会话数
- 总访问次数
- 系统运行时间
- 端口使用情况（图形化）

#### 5.2 实时日志流
- WebSocket 连接到后端
- 实时显示系统日志
- 支持过滤（信息/警告/错误）

---

## 🎨 UI/UX 设计要求

### 设计原则
1. **简洁现代**: 干净的界面，充足的留白
2. **响应式**: 支持桌面、平板、手机
3. **深色模式**: 优先支持深色主题（匹配终端风格）
4. **即时反馈**: 所有操作都有加载状态和成功/失败提示

### 颜色方案
**深色模式（默认）**:
- 背景: #0d1117 (GitHub dark)
- 卡片: #161b22
- 边框: #30363d
- 主色: #58a6ff (蓝色)
- 成功: #238636 (绿色)
- 警告: #f0883e (橙色)
- 错误: #da3633 (红色)
- 文字: #c9d1d9 (主要), #8b949e (次要)

**浅色模式（可选）**:
- 背景: #ffffff
- 卡片: #f6f8fa
- 边框: #d0d7de
- 主色: #0969da

### 字体
- 界面: system-ui, -apple-system, sans-serif
- 终端: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace

### 组件库建议
**Option 1: 轻量级**
- 原生 HTML + CSS + Vanilla JS
- 使用 CSS 框架: Tailwind CSS 或 Bulma

**Option 2: 组件库**
- React + Ant Design / Material-UI
- Vue 3 + Element Plus / Vuetify

---

## 🔌 API 接口规范

### 基础 URL
```
http://localhost:3000/api
```

### 1. 获取会话列表
```http
GET /api/sessions

Response 200:
{
  "success": true,
  "data": [
    {
      "token": "a1b2c3d4",
      "name": "dev-server",
      "createdAt": "2024-02-05T10:00:00Z",
      "lastAccessed": "2024-02-05T10:05:00Z",
      "accessCount": 5,
      "status": "online",  // online, offline, restarting
      "url": "/terminal/a1b2c3d4"
    }
  ]
}
```

### 2. 创建会话
```http
POST /api/sessions
Content-Type: application/json

Request:
{
  "name": "my-project",              // 可选
  "workingDir": "/home/user/project", // 可选
  "commands": ["npm start"],          // 可选，命令数组
  "env": {"NODE_ENV": "dev"}         // 可选
}

Response 201:
{
  "success": true,
  "data": {
    "token": "a1b2c3d4",
    "name": "my-project",
    "url": "/terminal/a1b2c3d4",
    "embedCode": "<iframe...>",
    "createdAt": "2024-02-05T10:00:00Z"
  }
}
```

### 3. 删除会话
```http
DELETE /api/sessions/:token

Response 200:
{
  "success": true,
  "message": "Session deleted"
}
```

### 4. 获取截图
```http
GET /api/sessions/:token/screenshot

Response 200:
{
  "success": true,
  "data": {
    "image": "data:image/png;base64,iVBORw0KGgo...",
    "text": "terminal output text...",
    "timestamp": 1707123456789
  }
}
```

### 5. 获取终端页面
```http
GET /terminal/:token
// 反向代理到 gotty，返回 HTML 页面
```

---

## 📱 响应式断点

```css
/* 手机 */
@media (max-width: 640px) {
  /* 单列布局，简化操作 */
}

/* 平板 */
@media (min-width: 641px) and (max-width: 1024px) {
  /* 双列布局 */
}

/* 桌面 */
@media (min-width: 1025px) {
  /* 多列布局，完整功能 */
}
```

---

## 🔒 安全注意事项

1. **XSS 防护**: 所有用户输入都要转义
2. **CSRF 防护**: 如果后端启用，需要处理 CSRF token
3. **iframe 安全**: 
   - 使用 sandbox 属性（如需要）
   - 设置合适的 allow 权限
4. **CORS**: 前端开发时可能需要处理跨域

---

## 📁 文件结构建议

```
web/
├── index.html              # 主页面
├── css/
│   ├── base.css           # 基础样式
│   ├── components.css     # 组件样式
│   └── themes.css         # 主题样式
├── js/
│   ├── app.js             # 入口文件
│   ├── api.js             # API 封装
│   ├── components.js      # UI 组件
│   └── utils.js           # 工具函数
└── assets/
    └── logo.svg           # 图标资源
```

---

## 🚀 开发优先级

### Phase 1: MVP (必须)
1. ✅ 会话列表展示
2. ✅ 创建/删除会话
3. ✅ iframe 内嵌终端
4. ✅ 基本样式

### Phase 2: 增强 (重要)
5. ✅ 截图预览
6. ✅ 嵌入代码生成
7. ✅ 响应式设计
8. ✅ 深色主题

### Phase 3: 高级 (可选)
9. ⏳ 实时日志流
10. ⏳ 系统监控面板
11. ⏳ 会话搜索/过滤
12. ⏳ 批量操作

---

## 📝 备注

- 所有时间戳使用 ISO 8601 格式
- 错误处理: 后端返回 { success: false, error: "message" }
- 加载状态: 所有 API 调用都要显示 loading spinner
- 空状态: 没有会话时显示友好的空状态提示

---

**设计稿/原型工具推荐**:
- Figma (推荐)
- Sketch
- Adobe XD
- 或者直接手绘草图

**版本**: v1.0  
**更新日期**: 2024-02-05  
**作者**: 后端开发团队
