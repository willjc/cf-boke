# CF Blog 系统设计文档

**日期：** 2026-03-17
**技术栈：** Vue 3 + Vite · Cloudflare Workers · D1 · R2 · GitHub Actions
**目标：** 个人博客，零服务器费用，全部运行在 Cloudflare 免费套餐

---

## 1. 系统架构

```
用户浏览器
    │
    ▼
CF Pages（前端 Vue 3）
    │  HTTP 请求
    ▼
CF Workers（API 层）
    ├──▶ D1（SQLite）  文章数据
    └──▶ R2（对象存储） 封面图片
```

### 仓库结构（Monorepo）

```
cf-boke/
├── frontend/                     # Vue 3 + Vite → CF Pages
│   ├── src/
│   │   ├── views/
│   │   │   ├── HomeView.vue     # 文章列表页
│   │   │   ├── PostView.vue     # 文章详情页（Markdown 渲染）
│   │   │   └── AdminView.vue    # 管理后台（写/编辑/删除文章）
│   │   ├── components/          # 通用组件
│   │   ├── router/              # Vue Router（前端路由）
│   │   └── api/                 # axios 封装，统一管理 API 调用
│   └── vite.config.js
│
├── backend/                      # Cloudflare Workers
│   ├── src/
│   │   └── index.js             # API 路由入口
│   ├── schema.sql               # D1 建表语句
│   └── wrangler.toml            # CF 绑定配置（D1 + R2）
│
└── .github/
    └── workflows/
        ├── deploy-frontend.yml   # frontend/ 变更时触发
        └── deploy-backend.yml    # backend/ 变更时触发
```

---

## 2. 数据库设计（D1 / SQLite）

```sql
-- 文章表
CREATE TABLE posts (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  title      TEXT    NOT NULL,
  slug       TEXT    NOT NULL UNIQUE,   -- SEO 友好 URL，如 "my-first-post"
  content    TEXT    NOT NULL,          -- Markdown 原文
  cover_url  TEXT,                      -- R2 图片公开 URL（可选）
  published  INTEGER DEFAULT 0,         -- 0=草稿 1=已发布
  created_at TEXT    DEFAULT (datetime('now')),
  updated_at TEXT    DEFAULT (datetime('now'))
);

-- updated_at 自动更新触发器（SQLite 无 ON UPDATE，需显式 trigger）
CREATE TRIGGER update_posts_updated_at
  AFTER UPDATE ON posts
  FOR EACH ROW
BEGIN
  UPDATE posts SET updated_at = datetime('now') WHERE id = OLD.id;
END;

-- 标签表（预留，一期不实现）
CREATE TABLE tags (
  id   INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE post_tags (
  post_id INTEGER,
  tag_id  INTEGER,
  PRIMARY KEY (post_id, tag_id)
);
```

**设计说明：**
- `slug` 用于 URL，如 `/posts/my-first-post`，SEO 友好
- `published` 支持草稿功能，未发布文章不对外展示
- 标签表一期预留结构，不实现业务逻辑

---

## 3. API 设计（Workers）

### 公开接口（无需鉴权）

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/posts` | 文章列表，支持分页 `?page=1&limit=10`，仅返回已发布文章 |
| GET | `/api/posts/:slug` | 单篇文章详情 |

### 管理接口（需 token 鉴权）

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/posts` | 创建文章 |
| PUT | `/api/posts/:id` | 更新文章 |
| DELETE | `/api/posts/:id` | 删除文章 |
| POST | `/api/upload` | 上传封面图到 R2，返回图片 URL |

### 鉴权方式

- `ADMIN_TOKEN` 通过 GitHub Actions 在部署时以 `--var ADMIN_TOKEN:${{ secrets.ADMIN_TOKEN }}` 注入 Workers，**不得写入 `wrangler.toml`**
- 管理接口请求 Header：`Authorization: Bearer <token>`
- 无需数据库，简单安全

### CORS

Workers 必须处理所有请求的 CORS Header，包括：
- 所有响应返回 `Access-Control-Allow-Origin: https://<project>.pages.dev`（生产）/ `http://localhost:5173`（开发）
- 响应 `OPTIONS` preflight 请求，返回 `Access-Control-Allow-Methods: GET, POST, PUT, DELETE` 和 `Access-Control-Allow-Headers: Authorization, Content-Type`
- PUT / DELETE / POST（带 JSON body）均为非简单请求，必须通过 preflight

### R2 图片访问

R2 bucket 默认私有，封面图访问策略：
- 在 CF 控制台为 R2 bucket 绑定自定义域名（如 `images.yourdomain.com`），开启公开访问
- `cover_url` 存储完整公开 URL（如 `https://images.yourdomain.com/cover.jpg`）
- 上传接口返回该公开 URL 给前端直接使用

---

## 4. 前端页面设计

| 路由 | 组件 | 说明 |
|------|------|------|
| `/` | HomeView | 文章列表，分页，显示标题/封面/摘要/日期 |
| `/posts/:slug` | PostView | 文章详情，Markdown 渲染 + 代码高亮 |
| `/admin` | AdminView | 管理后台，Token 验证后展示，支持写/编/删文章 + 上传封面 |

**关键依赖：**
- `markdown-it` — Markdown 渲染
- `axios` — HTTP 请求
- `vue-router` — 前端路由

---

## 5. CI/CD 设计

### deploy-backend.yml

触发条件：`push to main`，且 `backend/**` 有变更（注意：路径过滤器使用 `backend/**` glob 语法）

```
push to main（backend/** 变更）
  └── checkout
  └── wrangler deploy --var ADMIN_TOKEN:${{ secrets.ADMIN_TOKEN }}
        └── 自动部署到 CF Workers
        └── ADMIN_TOKEN 仅在 CI 时注入，不写入 wrangler.toml
```

> **注意：** 若同一次 push 同时修改了 `frontend/` 和 `backend/`，两个 workflow 会并发触发，各自独立部署。这是预期行为。

### deploy-frontend.yml

触发条件：`push to main`，且 `frontend/**` 有变更

```
push to main（frontend/** 变更）
  └── checkout
  └── npm install && npm run build
  └── wrangler pages deploy dist/
        └── 自动部署到 CF Pages
```

### GitHub Secrets 配置

| Secret 名称 | 说明 |
|-------------|------|
| `CLOUDFLARE_API_TOKEN` | CF API Token，需要 Workers 和 Pages 部署权限 |
| `CLOUDFLARE_ACCOUNT_ID` | CF 账号 ID |
| `ADMIN_TOKEN` | 管理后台鉴权 token，deploy-backend 时注入 |

---

## 6. 本地开发

```bash
# 后端（模拟 Workers + D1）
cd backend
wrangler dev

# 前端（Vite 开发服务器，代理到本地 Workers）
cd frontend
npm run dev
```

前端 `vite.config.js` 配置代理，将 `/api` 请求转发到 `http://localhost:8787`。

---

## 7. Cloudflare 免费套餐限制参考

| 服务 | 免费额度 |
|------|---------|
| Workers | 每天 10 万次请求 |
| D1 | 每天 500 万行读取，10 万行写入 |
| R2 | 每月 10 GB 存储，100 万次 Class A 操作 |
| Pages | 无限带宽，每月 500 次构建 |

个人博客流量完全够用。

---

## 8. 范围说明（一期不包含）

- 评论系统
- 多用户注册/登录
- 标签业务逻辑（表结构已预留）
- 搜索功能
- RSS Feed
