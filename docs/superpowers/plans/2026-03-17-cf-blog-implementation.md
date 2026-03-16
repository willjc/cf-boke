# CF Blog 实现计划

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在 Cloudflare 免费套餐上构建一个个人博客系统，包含后端 Workers API、D1 数据库、R2 图片存储、Vue 3 前端，以及 GitHub Actions CI/CD 自动部署。

**Architecture:** Monorepo 结构，`backend/` 是 Cloudflare Workers（JavaScript），`frontend/` 是 Vue 3 + Vite。前端部署到 CF Pages，后端部署到 CF Workers，数据存 D1（SQLite），图片存 R2。

**Tech Stack:** Node.js 18+, Wrangler CLI, Cloudflare Workers (JavaScript), D1 (SQLite), R2, Vue 3, Vite, axios, markdown-it, vue-router, GitHub Actions

---

## 文件结构总览

### 新建文件

```
cf-boke/
├── backend/
│   ├── src/
│   │   ├── index.js          # Workers 入口，路由分发
│   │   ├── cors.js           # CORS 中间件（OPTIONS + headers）
│   │   ├── auth.js           # token 鉴权中间件
│   │   ├── posts.js          # 文章 CRUD 处理函数
│   │   └── upload.js         # R2 图片上传处理函数
│   ├── schema.sql            # D1 建表 + trigger SQL
│   └── wrangler.toml         # CF 配置（D1 + R2 绑定）
│
├── frontend/
│   ├── src/
│   │   ├── main.js           # Vue 应用入口
│   │   ├── router/
│   │   │   └── index.js      # 路由定义
│   │   ├── api/
│   │   │   └── index.js      # axios 封装 + API 方法
│   │   ├── views/
│   │   │   ├── HomeView.vue  # 文章列表页
│   │   │   ├── PostView.vue  # 文章详情页
│   │   │   └── AdminView.vue # 管理后台
│   │   └── App.vue           # 根组件
│   ├── index.html
│   ├── package.json
│   └── vite.config.js        # Vite 配置 + /api 代理
│
└── .github/
    └── workflows/
        ├── deploy-backend.yml
        └── deploy-frontend.yml
```

---

## Chunk 1: 后端基础骨架

### Task 1: 初始化 Workers 项目

**Files:**
- Create: `backend/wrangler.toml`
- Create: `backend/package.json`
- Create: `backend/src/index.js`

- [ ] **Step 1: 全局安装 Wrangler（如未安装）**

```bash
npm install -g wrangler
wrangler --version
```

预期输出：显示 wrangler 版本号（3.x+）

- [ ] **Step 2: 登录 Cloudflare**

```bash
wrangler login
```

预期：浏览器弹出授权页，点击授权后终端显示 `Successfully logged in`

- [ ] **Step 3: 在 cf-boke/ 根目录创建 backend 目录并初始化**

```bash
cd /Users/wangwen/code/cf-boke
mkdir -p backend/src
```

- [ ] **Step 4: 创建 `backend/wrangler.toml`**

```toml
name = "cf-blog-api"
main = "src/index.js"
compatibility_date = "2024-01-01"

# D1 数据库绑定（database_id 在 Step 创建 D1 后填入）
[[d1_databases]]
binding = "DB"
database_name = "blog-db"
database_id = "PLACEHOLDER_REPLACE_AFTER_D1_CREATE"

# R2 存储绑定
[[r2_buckets]]
binding = "IMAGES"
bucket_name = "blog-images"
```

- [ ] **Step 5: 创建 `backend/package.json`**

```json
{
  "name": "cf-blog-api",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "dev": "wrangler dev",
    "deploy": "wrangler deploy"
  }
}
```

- [ ] **Step 6: 创建 `backend/src/index.js` 骨架**

```javascript
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const method = request.method;

    // OPTIONS preflight
    if (method === 'OPTIONS') {
      return handleCors(new Response(null, { status: 204 }), request);
    }

    let response;

    try {
      if (url.pathname === '/api/posts' && method === 'GET') {
        response = await getPosts(request, env);
      } else if (url.pathname.match(/^\/api\/posts\/[^/]+$/) && method === 'GET') {
        const slug = url.pathname.split('/').pop();
        response = await getPost(slug, env);
      } else if (url.pathname === '/api/posts' && method === 'POST') {
        response = await requireAuth(request, env, () => createPost(request, env));
      } else if (url.pathname.match(/^\/api\/posts\/\d+$/) && method === 'PUT') {
        const id = url.pathname.split('/').pop();
        response = await requireAuth(request, env, () => updatePost(id, request, env));
      } else if (url.pathname.match(/^\/api\/posts\/\d+$/) && method === 'DELETE') {
        const id = url.pathname.split('/').pop();
        response = await requireAuth(request, env, () => deletePost(id, env));
      } else if (url.pathname === '/api/upload' && method === 'POST') {
        response = await requireAuth(request, env, () => uploadImage(request, env));
      } else {
        response = new Response(JSON.stringify({ error: 'Not Found' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json' },
        });
      }
    } catch (e) {
      response = new Response(JSON.stringify({ error: e.message }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return handleCors(response, request);
  },
};

function handleCors(response, request) {
  const origin = request.headers.get('Origin') || '';
  const allowed = ['https://cf-blog.pages.dev', 'http://localhost:5173'];
  const allowOrigin = allowed.includes(origin) ? origin : allowed[0];

  const headers = new Headers(response.headers);
  headers.set('Access-Control-Allow-Origin', allowOrigin);
  headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  headers.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');

  return new Response(response.body, {
    status: response.status,
    headers,
  });
}

async function requireAuth(request, env, handler) {
  const authHeader = request.headers.get('Authorization') || '';
  const token = authHeader.replace('Bearer ', '');
  if (token !== env.ADMIN_TOKEN) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  return handler();
}

// --- 占位函数，Task 3 实现，先返回 501 保证骨架可运行 ---
async function getPosts(request, env) {
  return new Response(JSON.stringify({ error: 'Not implemented' }), { status: 501, headers: { 'Content-Type': 'application/json' } });
}
async function getPost(slug, env) {
  return new Response(JSON.stringify({ error: 'Not implemented' }), { status: 501, headers: { 'Content-Type': 'application/json' } });
}
async function createPost(request, env) {
  return new Response(JSON.stringify({ error: 'Not implemented' }), { status: 501, headers: { 'Content-Type': 'application/json' } });
}
async function updatePost(id, request, env) {
  return new Response(JSON.stringify({ error: 'Not implemented' }), { status: 501, headers: { 'Content-Type': 'application/json' } });
}
async function deletePost(id, env) {
  return new Response(JSON.stringify({ error: 'Not implemented' }), { status: 501, headers: { 'Content-Type': 'application/json' } });
}
async function uploadImage(request, env) {
  return new Response(JSON.stringify({ error: 'Not implemented' }), { status: 501, headers: { 'Content-Type': 'application/json' } });
}
```

- [ ] **Step 7: Commit**

```bash
cd /Users/wangwen/code/cf-boke
# 如果是全新目录，先初始化 git（已有 .git 则跳过）
git init 2>/dev/null || true
git add backend/
git commit -m "feat: initialize Workers backend skeleton"
```

> **注意：** Task 1 完成后 `wrangler.toml` 中的 `database_id` 仍是占位符，**必须先完成 Task 2**（创建 D1 并填入真实 database_id）再运行 `wrangler dev`，否则启动会报错。

---

### Task 2: 创建 D1 数据库并写 schema

**Files:**
- Create: `backend/schema.sql`
- Modify: `backend/wrangler.toml`（填入 database_id）

- [ ] **Step 1: 创建 D1 数据库实例**

```bash
cd /Users/wangwen/code/cf-boke/backend
wrangler d1 create blog-db
```

预期输出：
```
✅ Successfully created DB 'blog-db'
database_id = "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
```

记下 `database_id`。

- [ ] **Step 2: 将 database_id 填入 `wrangler.toml`**

将 `PLACEHOLDER_REPLACE_AFTER_D1_CREATE` 替换为实际的 database_id。

- [ ] **Step 3: 创建 `backend/schema.sql`**

```sql
CREATE TABLE IF NOT EXISTS posts (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  title      TEXT    NOT NULL,
  slug       TEXT    NOT NULL UNIQUE,
  content    TEXT    NOT NULL,
  cover_url  TEXT,
  published  INTEGER DEFAULT 0,
  created_at TEXT    DEFAULT (datetime('now')),
  updated_at TEXT    DEFAULT (datetime('now'))
);

CREATE TRIGGER IF NOT EXISTS update_posts_updated_at
  AFTER UPDATE ON posts
  FOR EACH ROW
BEGIN
  UPDATE posts SET updated_at = datetime('now') WHERE id = OLD.id;
END;

CREATE TABLE IF NOT EXISTS tags (
  id   INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS post_tags (
  post_id INTEGER,
  tag_id  INTEGER,
  PRIMARY KEY (post_id, tag_id)
);
```

- [ ] **Step 4: 在本地 D1 执行 schema（本地开发用）**

```bash
wrangler d1 execute blog-db --local --file=schema.sql
```

预期：无错误输出

- [ ] **Step 5: 在远程 D1 执行 schema（生产用）**

```bash
wrangler d1 execute blog-db --file=schema.sql
```

预期：无错误输出

- [ ] **Step 6: Commit**

```bash
cd /Users/wangwen/code/cf-boke
git add backend/schema.sql backend/wrangler.toml
git commit -m "feat: add D1 database schema and trigger"
```

---

### Task 3: 实现文章 CRUD API

**Files:**
- Modify: `backend/src/index.js`（填充占位函数，新增 `/api/admin/posts` 路由）

- [ ] **Step 0: 在 `index.js` 路由分发中新增管理员列表路由**

在 `fetch` 函数的 `try` 块内，将 `if (url.pathname === '/api/posts' && method === 'GET')` 这一行改为先判断 `/api/admin/posts`：

```javascript
// 改前（原路由块开头）：
if (url.pathname === '/api/posts' && method === 'GET') {
  response = await getPosts(request, env);
} else if (url.pathname.match(/^\/api\/posts\/[^/]+$/) && method === 'GET') {

// 改后（在最前面插入 admin 路由）：
if (url.pathname === '/api/admin/posts' && method === 'GET') {
  response = await requireAuth(request, env, () => getAllPostsForAdmin(request, env));
} else if (url.pathname === '/api/posts' && method === 'GET') {
  response = await getPosts(request, env);
} else if (url.pathname.match(/^\/api\/posts\/[^/]+$/) && method === 'GET') {
```

- [ ] **Step 1: 实现 `getPosts`（公开列表，仅已发布，分页）**

在 `backend/src/index.js` 中替换 `async function getPosts(request, env) {}` 为：

```javascript
async function getPosts(request, env) {
  const url = new URL(request.url);
  const page = parseInt(url.searchParams.get('page') || '1', 10);
  const limit = parseInt(url.searchParams.get('limit') || '10', 10);
  const offset = (page - 1) * limit;

  const { results } = await env.DB.prepare(
    `SELECT id, title, slug, cover_url, published, created_at, updated_at,
            substr(content, 1, 200) as excerpt
     FROM posts WHERE published = 1
     ORDER BY created_at DESC LIMIT ? OFFSET ?`
  ).bind(limit, offset).all();

  const { results: countResult } = await env.DB.prepare(
    `SELECT COUNT(*) as total FROM posts WHERE published = 1`
  ).all();

  return new Response(JSON.stringify({
    posts: results,
    total: countResult[0].total,
    page,
    limit,
  }), { headers: { 'Content-Type': 'application/json' } });
}
```

- [ ] **Step 2: 实现 `getPost`（单篇文章详情）**

```javascript
async function getPost(slug, env) {
  const post = await env.DB.prepare(
    `SELECT * FROM posts WHERE slug = ? AND published = 1`
  ).bind(slug).first();

  if (!post) {
    return new Response(JSON.stringify({ error: 'Not Found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  return new Response(JSON.stringify(post), {
    headers: { 'Content-Type': 'application/json' },
  });
}
```

- [ ] **Step 3: 实现 `createPost`**

```javascript
async function createPost(request, env) {
  const body = await request.json();
  const { title, slug, content, cover_url, published } = body;

  if (!title || !slug || !content) {
    return new Response(JSON.stringify({ error: 'title, slug, content are required' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const result = await env.DB.prepare(
    `INSERT INTO posts (title, slug, content, cover_url, published)
     VALUES (?, ?, ?, ?, ?)`
  ).bind(title, slug, content, cover_url || null, published ? 1 : 0).run();

  return new Response(JSON.stringify({ id: result.meta.last_row_id }), {
    status: 201,
    headers: { 'Content-Type': 'application/json' },
  });
}
```

- [ ] **Step 4: 实现 `updatePost`**

```javascript
async function updatePost(id, request, env) {
  const body = await request.json();
  const { title, slug, content, cover_url, published } = body;

  const existing = await env.DB.prepare(`SELECT id FROM posts WHERE id = ?`).bind(id).first();
  if (!existing) {
    return new Response(JSON.stringify({ error: 'Not Found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  await env.DB.prepare(
    `UPDATE posts SET title = ?, slug = ?, content = ?, cover_url = ?, published = ?
     WHERE id = ?`
  ).bind(title, slug, content, cover_url || null, published ? 1 : 0, id).run();

  return new Response(JSON.stringify({ ok: true }), {
    headers: { 'Content-Type': 'application/json' },
  });
}
```

- [ ] **Step 5: 实现 `deletePost`**

```javascript
async function deletePost(id, env) {
  const existing = await env.DB.prepare(`SELECT id FROM posts WHERE id = ?`).bind(id).first();
  if (!existing) {
    return new Response(JSON.stringify({ error: 'Not Found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  await env.DB.prepare(`DELETE FROM posts WHERE id = ?`).bind(id).run();

  return new Response(JSON.stringify({ ok: true }), {
    headers: { 'Content-Type': 'application/json' },
  });
}
```

- [ ] **Step 6: 实现 `getAllPostsForAdmin`（管理后台，含草稿）**

```javascript
async function getAllPostsForAdmin(request, env) {
  const url = new URL(request.url);
  const page = parseInt(url.searchParams.get('page') || '1', 10);
  const limit = parseInt(url.searchParams.get('limit') || '100', 10);
  const offset = (page - 1) * limit;

  const { results } = await env.DB.prepare(
    `SELECT id, title, slug, cover_url, published, created_at, updated_at,
            substr(content, 1, 200) as excerpt
     FROM posts ORDER BY created_at DESC LIMIT ? OFFSET ?`
  ).bind(limit, offset).all();

  const { results: countResult } = await env.DB.prepare(
    `SELECT COUNT(*) as total FROM posts`
  ).all();

  return new Response(JSON.stringify({
    posts: results,
    total: countResult[0].total,
    page,
    limit,
  }), { headers: { 'Content-Type': 'application/json' } });
}
```

- [ ] **Step 7: 本地启动验证**

```bash
cd /Users/wangwen/code/cf-boke/backend
ADMIN_TOKEN=test123 wrangler dev
```

新终端测试：
```bash
# 创建文章（草稿）
curl -X POST http://localhost:8787/api/posts \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer test123" \
  -d '{"title":"草稿","slug":"draft","content":"# 草稿","published":0}'

# 创建已发布文章
curl -X POST http://localhost:8787/api/posts \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer test123" \
  -d '{"title":"Hello","slug":"hello","content":"# Hello\n\nWorld","published":1}'

# 公开列表（只应看到已发布）
curl http://localhost:8787/api/posts

# 管理列表（应看到草稿和已发布）
curl http://localhost:8787/api/admin/posts \
  -H "Authorization: Bearer test123"

# 获取详情
curl http://localhost:8787/api/posts/hello
```

预期：公开列表只返回 1 篇，管理列表返回 2 篇

- [ ] **Step 8: Commit**

```bash
cd /Users/wangwen/code/cf-boke
git add backend/src/index.js
git commit -m "feat: implement posts CRUD API"
```

---

### Task 4: 实现 R2 图片上传 API

**Files:**
- Modify: `backend/src/index.js`（填充 uploadImage）

**前置条件：** 需要先在 CF 控制台创建 R2 bucket，并为其绑定自定义域名（公开访问）。

- [ ] **Step 1: 创建 R2 bucket**

```bash
cd /Users/wangwen/code/cf-boke/backend
wrangler r2 bucket create blog-images
```

- [ ] **Step 2: 在 CF 控制台为 blog-images bucket 绑定自定义域名**

进入 Cloudflare Dashboard → R2 → blog-images → Settings → Custom Domains，添加你的域名（如 `images.yourdomain.com`），开启公开访问。

记下公开域名，后续在上传函数中构造 URL。

- [ ] **Step 3: 实现 `uploadImage`**

在 `backend/src/index.js` 中替换 `async function uploadImage(request, env) {}` 为：

```javascript
async function uploadImage(request, env) {
  const formData = await request.formData();
  const file = formData.get('file');

  if (!file) {
    return new Response(JSON.stringify({ error: 'No file provided' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const ext = file.name.split('.').pop().toLowerCase();
  const allowed = ['jpg', 'jpeg', 'png', 'gif', 'webp'];
  if (!allowed.includes(ext)) {
    return new Response(JSON.stringify({ error: 'File type not allowed' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const key = `covers/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
  const arrayBuffer = await file.arrayBuffer();

  await env.IMAGES.put(key, arrayBuffer, {
    httpMetadata: { contentType: file.type },
  });

  // 替换为你的 R2 自定义域名
  const R2_PUBLIC_DOMAIN = env.R2_PUBLIC_DOMAIN || 'https://images.yourdomain.com';
  const url = `${R2_PUBLIC_DOMAIN}/${key}`;

  return new Response(JSON.stringify({ url }), {
    status: 201,
    headers: { 'Content-Type': 'application/json' },
  });
}
```

- [ ] **Step 4: 在 `wrangler.toml` 添加 R2_PUBLIC_DOMAIN 变量**

```toml
[vars]
# 非敏感配置，可写入 wrangler.toml（与 ADMIN_TOKEN 不同，ADMIN_TOKEN 是敏感凭据，只能通过 --var 注入）
# 替换为你的 R2 自定义域名（在 CF 控制台绑定后获得）
R2_PUBLIC_DOMAIN = "https://images.yourdomain.com"
```

**必须替换**：将 `yourdomain.com` 改为你在 CF 控制台为 R2 bucket 绑定的实际域名，否则上传接口返回的图片 URL 将无法访问。

- [ ] **Step 5: 本地测试上传**

```bash
cd /Users/wangwen/code/cf-boke/backend
ADMIN_TOKEN=test123 wrangler dev
```

新终端（先准备一张本地图片，如 `/tmp/test.jpg`）：
```bash
# 创建测试图片（如无现成图片，用此命令生成 1x1 像素 PNG）
python3 -c "import base64,sys; sys.stdout.buffer.write(base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='))" > /tmp/test.png

curl -X POST http://localhost:8787/api/upload \
  -H "Authorization: Bearer test123" \
  -F "file=@/tmp/test.png"
```

预期：返回 `{"url":"https://<your-r2-domain>/covers/...png"}`（域名为你配置的 R2 自定义域名）

- [ ] **Step 6: Commit**

```bash
cd /Users/wangwen/code/cf-boke
git add backend/src/index.js backend/wrangler.toml
git commit -m "feat: implement R2 image upload API"
```

---

## Chunk 2: 前端 Vue 3 应用

### Task 5: 初始化 Vue 3 + Vite 前端项目

**Files:**
- Create: `frontend/` 目录（通过 npm create）
- Modify: `frontend/vite.config.js`（添加 /api 代理）
- Create: `frontend/src/api/index.js`

- [ ] **Step 1: 创建 Vue 3 项目**

```bash
cd /Users/wangwen/code/cf-boke
npm create vue@latest frontend
```

选项：
- Add TypeScript? → **No**
- Add JSX Support? → **No**
- Add Vue Router? → **Yes**
- Add Pinia? → **No**
- Add Vitest? → **No**
- Add ESLint? → **No**

预期：提示 `Done. Now run: cd frontend && npm install`，`frontend/` 目录已创建

> **注意：** `frontend/src/main.js`、`App.vue` 等基础文件由脚手架自动生成，Task 6 会替换其内容。

- [ ] **Step 2: 安装依赖**

```bash
cd /Users/wangwen/code/cf-boke/frontend
npm install
npm install axios markdown-it
```

- [ ] **Step 3: 修改 `frontend/vite.config.js`，添加 /api 代理**

```javascript
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:8787',
        changeOrigin: true,
      }
    }
  }
})
```

- [ ] **Step 4: 创建 `frontend/src/api/index.js`**

```javascript
import axios from 'axios'

const api = axios.create({
  baseURL: '/api',
})

// 从 localStorage 读取 admin token
function getToken() {
  return localStorage.getItem('admin_token') || ''
}

function authHeaders() {
  return { Authorization: `Bearer ${getToken()}` }
}

export const postsApi = {
  list: (page = 1, limit = 10) =>
    api.get('/posts', { params: { page, limit } }).then(r => r.data),

  get: (slug) =>
    api.get(`/posts/${slug}`).then(r => r.data),

  // 管理后台列表（含草稿），需 token
  adminList: (page = 1, limit = 100) =>
    api.get('/admin/posts', { params: { page, limit }, headers: authHeaders() }).then(r => r.data),

  create: (data) =>
    api.post('/posts', data, { headers: authHeaders() }).then(r => r.data),

  update: (id, data) =>
    api.put(`/posts/${id}`, data, { headers: authHeaders() }).then(r => r.data),

  remove: (id) =>
    api.delete(`/posts/${id}`, { headers: authHeaders() }).then(r => r.data),
}

export const uploadApi = {
  upload: (file) => {
    const form = new FormData()
    form.append('file', file)
    return api.post('/upload', form, { headers: authHeaders() }).then(r => r.data)
  }
}
```

- [ ] **Step 5: 验证开发服务器启动**

```bash
cd /Users/wangwen/code/cf-boke/frontend
npm run dev
```

预期：浏览器打开 `http://localhost:5173`，显示默认 Vue 页面

- [ ] **Step 6: Commit**

```bash
cd /Users/wangwen/code/cf-boke
git add frontend/
git commit -m "feat: initialize Vue 3 frontend with axios api layer"
```

---

### Task 6: 实现路由和 App.vue

**Files:**
- Modify: `frontend/src/router/index.js`
- Modify: `frontend/src/App.vue`

- [ ] **Step 1: 替换 `frontend/src/router/index.js`**

```javascript
import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '../views/HomeView.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', component: HomeView },
    { path: '/posts/:slug', component: () => import('../views/PostView.vue') },
    { path: '/admin', component: () => import('../views/AdminView.vue') },
  ]
})

export default router
```

- [ ] **Step 2: 替换 `frontend/src/App.vue`**

```vue
<template>
  <div>
    <nav>
      <router-link to="/">首页</router-link>
      <router-link to="/admin">管理</router-link>
    </nav>
    <main>
      <router-view />
    </main>
  </div>
</template>

<style>
* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: system-ui, sans-serif; color: #333; }
nav { padding: 1rem 2rem; border-bottom: 1px solid #eee; display: flex; gap: 1.5rem; }
nav a { text-decoration: none; color: #555; }
nav a:hover, nav a.router-link-active { color: #000; }
main { max-width: 800px; margin: 0 auto; padding: 2rem 1rem; }
</style>
```

- [ ] **Step 3: Commit**

```bash
cd /Users/wangwen/code/cf-boke
git add frontend/src/router/ frontend/src/App.vue
git commit -m "feat: setup router and App layout"
```

---

### Task 7: 实现 HomeView（文章列表页）

**Files:**
- Modify: `frontend/src/views/HomeView.vue`（替换默认内容）

- [ ] **Step 1: 替换 `frontend/src/views/HomeView.vue`**

```vue
<template>
  <div>
    <h1>文章</h1>
    <div v-if="loading">加载中...</div>
    <div v-else-if="error" class="error">{{ error }}</div>
    <div v-else>
      <article v-for="post in posts" :key="post.id" class="post-card">
        <img v-if="post.cover_url" :src="post.cover_url" :alt="post.title" class="cover" />
        <div class="post-info">
          <h2><router-link :to="`/posts/${post.slug}`">{{ post.title }}</router-link></h2>
          <p class="excerpt">{{ post.excerpt }}</p>
          <time>{{ formatDate(post.created_at) }}</time>
        </div>
      </article>
      <div class="pagination">
        <button :disabled="page <= 1" @click="page--; load()">上一页</button>
        <span>第 {{ page }} 页 / 共 {{ totalPages }} 页</span>
        <button :disabled="page >= totalPages" @click="page++; load()">下一页</button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { postsApi } from '../api/index.js'

const posts = ref([])
const total = ref(0)
const page = ref(1)
const limit = 10
const loading = ref(false)
const error = ref('')

const totalPages = computed(() => Math.ceil(total.value / limit) || 1)

async function load() {
  loading.value = true
  error.value = ''
  try {
    const data = await postsApi.list(page.value, limit)
    posts.value = data.posts
    total.value = data.total
  } catch (e) {
    error.value = '加载失败：' + e.message
  } finally {
    loading.value = false
  }
}

function formatDate(str) {
  return new Date(str).toLocaleDateString('zh-CN')
}

onMounted(load)
</script>

<style scoped>
h1 { margin-bottom: 1.5rem; }
.post-card { display: flex; gap: 1rem; margin-bottom: 2rem; padding-bottom: 2rem; border-bottom: 1px solid #eee; }
.cover { width: 160px; height: 100px; object-fit: cover; border-radius: 4px; flex-shrink: 0; }
.post-info h2 { margin-bottom: 0.5rem; font-size: 1.1rem; }
.post-info h2 a { text-decoration: none; color: inherit; }
.post-info h2 a:hover { text-decoration: underline; }
.excerpt { color: #666; font-size: 0.9rem; margin-bottom: 0.5rem; }
time { color: #999; font-size: 0.85rem; }
.pagination { display: flex; align-items: center; gap: 1rem; margin-top: 2rem; }
.pagination button { padding: 0.4rem 1rem; cursor: pointer; }
.pagination button:disabled { opacity: 0.4; cursor: default; }
.error { color: red; }
</style>
```

- [ ] **Step 2: 验证：启动前后端，确认首页能显示文章列表**

```bash
# 终端1：后端
cd /Users/wangwen/code/cf-boke/backend && ADMIN_TOKEN=test123 wrangler dev

# 终端2：先插入测试数据
curl -X POST http://localhost:8787/api/posts \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer test123" \
  -d '{"title":"第一篇文章","slug":"first-post","content":"# 你好\n\n这是第一篇博客文章。","published":1}'

# 终端3：前端
cd /Users/wangwen/code/cf-boke/frontend && npm run dev
```

打开 `http://localhost:5173`，预期：显示文章列表

- [ ] **Step 3: Commit**

```bash
cd /Users/wangwen/code/cf-boke
git add frontend/src/views/HomeView.vue
git commit -m "feat: implement home view with post list and pagination"
```

---

### Task 8: 实现 PostView（文章详情页）

**Files:**
- Modify: `frontend/src/views/PostView.vue`

- [ ] **Step 1: 替换 `frontend/src/views/PostView.vue`**

```vue
<template>
  <div>
    <div v-if="loading">加载中...</div>
    <div v-else-if="error" class="error">{{ error }}</div>
    <article v-else>
      <img v-if="post.cover_url" :src="post.cover_url" :alt="post.title" class="cover" />
      <h1>{{ post.title }}</h1>
      <time>{{ formatDate(post.created_at) }}</time>
      <div class="content" v-html="renderedContent"></div>
    </article>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import MarkdownIt from 'markdown-it'
import { postsApi } from '../api/index.js'

const route = useRoute()
const post = ref({})
const loading = ref(false)
const error = ref('')
const md = new MarkdownIt()

const renderedContent = computed(() =>
  post.value.content ? md.render(post.value.content) : ''
)

async function load() {
  loading.value = true
  error.value = ''
  try {
    post.value = await postsApi.get(route.params.slug)
  } catch (e) {
    error.value = e.response?.status === 404 ? '文章不存在' : '加载失败：' + e.message
  } finally {
    loading.value = false
  }
}

function formatDate(str) {
  return new Date(str).toLocaleDateString('zh-CN')
}

onMounted(load)
</script>

<style scoped>
.cover { width: 100%; max-height: 300px; object-fit: cover; border-radius: 8px; margin-bottom: 1.5rem; }
h1 { margin-bottom: 0.5rem; }
time { color: #999; font-size: 0.85rem; display: block; margin-bottom: 2rem; }
.content { line-height: 1.8; }
.content :deep(h1), .content :deep(h2), .content :deep(h3) { margin: 1.5rem 0 0.75rem; }
.content :deep(p) { margin-bottom: 1rem; }
.content :deep(pre) { background: #f5f5f5; padding: 1rem; border-radius: 4px; overflow-x: auto; margin-bottom: 1rem; }
.content :deep(code) { background: #f5f5f5; padding: 0.2em 0.4em; border-radius: 3px; font-size: 0.9em; }
.content :deep(pre code) { background: none; padding: 0; }
.error { color: red; }
</style>
```

- [ ] **Step 2: 验证**

访问 `http://localhost:5173/posts/first-post`，预期：显示文章标题、时间、渲染后的 Markdown 内容

- [ ] **Step 3: Commit**

```bash
cd /Users/wangwen/code/cf-boke
git add frontend/src/views/PostView.vue
git commit -m "feat: implement post detail view with markdown rendering"
```

---

### Task 9: 实现 AdminView（管理后台）

**Files:**
- Modify: `frontend/src/views/AdminView.vue`

- [ ] **Step 1: 替换 `frontend/src/views/AdminView.vue`**

```vue
<template>
  <div>
    <!-- Token 验证 -->
    <div v-if="!authenticated" class="auth-box">
      <h2>管理员登录</h2>
      <input v-model="tokenInput" type="password" placeholder="输入 Admin Token" />
      <button @click="login">登录</button>
      <p v-if="authError" class="error">{{ authError }}</p>
    </div>

    <!-- 管理界面 -->
    <div v-else>
      <div class="admin-header">
        <h1>文章管理</h1>
        <button @click="startCreate">+ 新建文章</button>
      </div>

      <!-- 编辑表单 -->
      <div v-if="editing" class="edit-form">
        <h2>{{ form.id ? '编辑文章' : '新建文章' }}</h2>
        <label>标题</label>
        <input v-model="form.title" placeholder="文章标题" />
        <label>Slug（URL）</label>
        <input v-model="form.slug" placeholder="my-post-slug" />
        <label>封面图</label>
        <input type="file" @change="onFileChange" accept="image/*" />
        <img v-if="form.cover_url" :src="form.cover_url" style="max-height:120px;margin:0.5rem 0;" />
        <label>内容（Markdown）</label>
        <textarea v-model="form.content" rows="15" placeholder="# 标题&#10;&#10;正文..."></textarea>
        <label>
          <input type="checkbox" v-model="form.published" /> 立即发布
        </label>
        <div class="form-actions">
          <button @click="save" :disabled="saving">{{ saving ? '保存中...' : '保存' }}</button>
          <button @click="editing = false">取消</button>
        </div>
        <p v-if="formError" class="error">{{ formError }}</p>
      </div>

      <!-- 文章列表 -->
      <div v-else>
        <div v-if="loading">加载中...</div>
        <table v-else>
          <thead>
            <tr><th>标题</th><th>状态</th><th>时间</th><th>操作</th></tr>
          </thead>
          <tbody>
            <tr v-for="post in posts" :key="post.id">
              <td>{{ post.title }}</td>
              <td>{{ post.published ? '已发布' : '草稿' }}</td>
              <td>{{ formatDate(post.created_at) }}</td>
              <td>
                <button @click="startEdit(post)">编辑</button>
                <button @click="remove(post)" style="color:red">删除</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { postsApi, uploadApi } from '../api/index.js'

const authenticated = ref(false)
const tokenInput = ref('')
const authError = ref('')

const posts = ref([])
const loading = ref(false)
const editing = ref(false)
const saving = ref(false)
const formError = ref('')

const form = ref({ id: null, title: '', slug: '', content: '', cover_url: '', published: false })

function login() {
  localStorage.setItem('admin_token', tokenInput.value)
  authenticated.value = true
  load()
}

async function load() {
  loading.value = true
  try {
    const data = await postsApi.adminList()
    posts.value = data.posts
  } catch (e) {
    authError.value = '加载失败，请检查 Token'
    authenticated.value = false
    localStorage.removeItem('admin_token')
  } finally {
    loading.value = false
  }
}

function startCreate() {
  form.value = { id: null, title: '', slug: '', content: '', cover_url: '', published: false }
  editing.value = true
  formError.value = ''
}

function startEdit(post) {
  form.value = { ...post, published: !!post.published }
  editing.value = true
  formError.value = ''
}

async function onFileChange(e) {
  const file = e.target.files[0]
  if (!file) return
  try {
    const { url } = await uploadApi.upload(file)
    form.value.cover_url = url
  } catch (e) {
    formError.value = '图片上传失败：' + e.message
  }
}

async function save() {
  saving.value = true
  formError.value = ''
  try {
    const data = {
      title: form.value.title,
      slug: form.value.slug,
      content: form.value.content,
      cover_url: form.value.cover_url || null,
      published: form.value.published,
    }
    if (form.value.id) {
      await postsApi.update(form.value.id, data)
    } else {
      await postsApi.create(data)
    }
    editing.value = false
    await load()
  } catch (e) {
    formError.value = '保存失败：' + e.message
  } finally {
    saving.value = false
  }
}

async function remove(post) {
  if (!confirm(`确认删除「${post.title}」？`)) return
  await postsApi.remove(post.id)
  await load()
}

function formatDate(str) {
  return new Date(str).toLocaleDateString('zh-CN')
}

onMounted(() => {
  const saved = localStorage.getItem('admin_token')
  if (saved) { authenticated.value = true; load() }
})
</script>

<style scoped>
.auth-box { max-width: 320px; margin: 4rem auto; display: flex; flex-direction: column; gap: 1rem; }
.auth-box input { padding: 0.6rem; border: 1px solid #ddd; border-radius: 4px; }
.auth-box button { padding: 0.6rem; background: #333; color: #fff; border: none; cursor: pointer; border-radius: 4px; }
.admin-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem; }
.admin-header button { padding: 0.5rem 1rem; cursor: pointer; }
.edit-form { display: flex; flex-direction: column; gap: 0.75rem; }
.edit-form input[type="text"], .edit-form input[type="file"], .edit-form textarea { padding: 0.5rem; border: 1px solid #ddd; border-radius: 4px; font-family: inherit; }
.edit-form textarea { resize: vertical; font-family: monospace; }
.form-actions { display: flex; gap: 1rem; }
.form-actions button { padding: 0.5rem 1.5rem; cursor: pointer; }
table { width: 100%; border-collapse: collapse; }
th, td { padding: 0.75rem; border-bottom: 1px solid #eee; text-align: left; }
td button { margin-right: 0.5rem; cursor: pointer; }
.error { color: red; font-size: 0.9rem; }
</style>
```

- [ ] **Step 2: 验证**

访问 `http://localhost:5173/admin`，输入 `test123`，预期：
- 显示文章列表
- 可新建/编辑/删除文章
- 可上传封面图（需 R2 配置）

- [ ] **Step 3: Commit**

```bash
cd /Users/wangwen/code/cf-boke
git add frontend/src/views/AdminView.vue
git commit -m "feat: implement admin view with CRUD and image upload"
```

---

## Chunk 3: CI/CD 与部署

### Task 10: 配置 GitHub Actions

**Files:**
- Create: `.github/workflows/deploy-backend.yml`
- Create: `.github/workflows/deploy-frontend.yml`

- [ ] **Step 1: 在 GitHub 仓库配置 Secrets**

进入 GitHub 仓库 → Settings → Secrets and variables → Actions，添加：

| Name | Value |
|------|-------|
| `CLOUDFLARE_API_TOKEN` | CF API Token（在 CF 控制台 → 我的个人资料 → API 令牌 创建，权限：Workers、Pages、D1 读写） |
| `CLOUDFLARE_ACCOUNT_ID` | CF 账号 ID（在 CF 控制台右上角或域名页面） |
| `ADMIN_TOKEN` | 你的管理员 token（随机字符串，如 `openssl rand -hex 32` 生成） |

- [ ] **Step 2: 创建 `.github/workflows/deploy-backend.yml`**

```yaml
name: Deploy Backend

on:
  push:
    branches: [main]
    paths:
      - 'backend/**'

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Deploy Workers
        uses: cloudflare/wrangler-action@v3
        with:
          apiToken: ${{ secrets.CLOUDFLARE_API_TOKEN }}
          accountId: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
          workingDirectory: backend
          command: deploy --var ADMIN_TOKEN:${{ secrets.ADMIN_TOKEN }}
```

- [ ] **Step 3: 创建 `.github/workflows/deploy-frontend.yml`**

```yaml
name: Deploy Frontend

on:
  push:
    branches: [main]
    paths:
      - 'frontend/**'

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
          cache-dependency-path: frontend/package-lock.json

      - name: Install dependencies
        run: npm ci
        working-directory: frontend

      - name: Build
        run: npm run build
        working-directory: frontend

      - name: Deploy to CF Pages
        uses: cloudflare/wrangler-action@v3
        with:
          apiToken: ${{ secrets.CLOUDFLARE_API_TOKEN }}
          accountId: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
          command: pages deploy dist --project-name=cf-blog
          workingDirectory: frontend
```

- [ ] **Step 4: 首次在 CF 控制台创建 Pages 项目（仅需一次）**

进入 CF Dashboard → Pages → 创建项目，项目名设为 `cf-blog`（直接创建，不关联 GitHub，由 wrangler 部署）。

预期：项目创建成功，在 CF Dashboard → Pages 中可以看到 `cf-blog`，部署 URL 格式为 `cf-blog.pages.dev`（或带哈希的子域名）。

- [ ] **Step 5: Commit 并推送到 GitHub 触发 CI/CD**

```bash
cd /Users/wangwen/code/cf-boke
git add .github/
git commit -m "feat: add GitHub Actions CI/CD for backend and frontend"
git push origin main
```

- [ ] **Step 6: 验证 CI/CD 执行**

进入 GitHub 仓库 → Actions，预期：
- `Deploy Backend` workflow 执行成功
- `Deploy Frontend` workflow 执行成功

- [ ] **Step 7: 验证生产环境**

访问 CF Pages 域名（`https://cf-blog.pages.dev`），预期：博客正常运行

---

### Task 11: 更新 CORS 允许域名

部署成功后，将 Pages 实际域名更新到 Workers CORS 配置。

**Files:**
- Modify: `backend/src/index.js`（更新 allowed origins）

- [ ] **Step 1: 更新 `backend/src/index.js` 中的 CORS allowed 列表**

在 CF Dashboard → Pages → cf-blog 项目中查看实际部署 URL（格式为 `cf-blog.pages.dev` 或带哈希的子域名），然后更新 `handleCors` 函数中的 `allowed` 数组：

```javascript
const allowed = ['https://cf-blog.pages.dev', 'http://localhost:5173'];
```

如有自定义域名：
```javascript
const allowed = ['https://cf-blog.pages.dev', 'https://yourblog.com', 'http://localhost:5173'];
```

- [ ] **Step 2: Commit 并推送**

```bash
cd /Users/wangwen/code/cf-boke
git add backend/src/index.js
git commit -m "fix: update CORS allowed origins with production domain"
git push origin main
```

预期：触发 `Deploy Backend` workflow，自动部署

---

## Chunk 4: 收尾验证

### Task 12: 端到端验收

- [ ] **Step 1: 验证文章列表**

访问 `https://cf-blog.pages.dev`，预期：显示已发布文章列表

- [ ] **Step 2: 验证文章详情**

点击文章，预期：Markdown 正确渲染

- [ ] **Step 3: 验证管理后台**

访问 `https://cf-blog.pages.dev/admin`，输入 ADMIN_TOKEN，预期：
- 能看到所有文章（含草稿）
- 能新建文章
- 能编辑文章
- 能删除文章
- 能上传封面图（需 R2 自定义域名已配置）

- [ ] **Step 4: 验证 CI/CD**

修改任意文件并 push，预期：
- 修改 `backend/` → 只触发后端 workflow
- 修改 `frontend/` → 只触发前端 workflow

- [ ] **Step 5: 最终检查**

```bash
cd /Users/wangwen/code/cf-boke
git status
git log --oneline -10
```

预期：无未提交文件，日志显示各功能的提交记录

---

## 参考：本地开发完整流程

```bash
# 终端 1：启动后端
cd /Users/wangwen/code/cf-boke/backend
ADMIN_TOKEN=test123 wrangler dev

# 终端 2：启动前端
cd /Users/wangwen/code/cf-boke/frontend
npm run dev

# 访问
# 博客：http://localhost:5173
# 管理：http://localhost:5173/admin（Token: test123）
```
