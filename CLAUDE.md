# cf-boke 项目说明

个人博客系统，运行在 Cloudflare 免费套餐（Workers + D1 + R2 + Pages）。

## 快速参考

### 部署地址
- 前端: https://b.dayushaiwang.com（自定义域）/ https://cf-blog-cme.pages.dev
- 后端 API: https://cf-blog-api.8863704.workers.dev

### 手动部署

```bash
# 前端
cd frontend && npm run build
WRANGLER_CACHE_DIR=/Users/wangwen/code/cf-boke/.wrangler-cache \
  npx wrangler pages deploy dist/ --project-name cf-blog

# 后端（替换为真实密码）
cd backend
WRANGLER_CACHE_DIR=/Users/wangwen/code/cf-boke/.wrangler-cache \
  npx wrangler deploy --var ADMIN_TOKEN:真实密码
```

> **重要**: 所有 wrangler 命令必须加 `WRANGLER_CACHE_DIR=/Users/wangwen/code/cf-boke/.wrangler-cache` 前缀，否则因 `/Users/wangwen/node_modules` 权限问题报错。

### 新增前端域名时必须同步更新 CORS
`backend/src/index.js` 第 50 行：
```js
const allowed = ['https://cf-blog-cme.pages.dev', 'https://b.dayushaiwang.com', 'http://localhost:5173']
```
然后重新部署 backend。

## Cloudflare 资源 ID

| 资源 | 值 |
|------|-----|
| Account ID | `a4868093a2f9fec90940612e5e5fb580` |
| D1 database_id | `c9f8d2da-0826-40c3-8cf3-988d6c51b2ec` |
| R2 bucket | `blog-images` |
| R2 公共域名 | `https://blog.dayushaiwang.com` |
| Pages project | `cf-blog` |
| Workers name | `cf-blog-api` |

## 完整项目记忆
见 `/Users/wangwen/.claude/projects/-Users-wangwen-code-cf-boke/memory/MEMORY.md`
