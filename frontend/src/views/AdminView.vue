<script setup>
import { ref, onMounted } from 'vue'
import {
  setToken, getPosts, createPost, updatePost, deletePost, uploadImage
} from '@/api/index.js'

/* ─── Auth ─── */
const token  = ref('')
const authed = ref(false)
const authErr = ref('')

function login() {
  if (!token.value.trim()) return
  setToken(token.value.trim())
  authed.value = true
  authErr.value = ''
  loadPosts()
}

/* ─── 文章列表 ─── */
const posts      = ref([])
const listErr    = ref('')
const listLoading = ref(false)

async function loadPosts() {
  listLoading.value = true
  listErr.value = ''
  try {
    const res = await getPosts(1, 100)
    posts.value = res.data.posts
  } catch {
    listErr.value = '加载失败'
  } finally {
    listLoading.value = false
  }
}

/* ─── 编辑器 ─── */
const mode     = ref('list') // 'list' | 'edit'
const editId   = ref(null)
const form     = ref({ title: '', slug: '', content: '', cover_url: '', published: false })
const saveErr  = ref('')
const saving   = ref(false)
const preview  = ref(false) // markdown 预览

import MarkdownIt from 'markdown-it'
const md = new MarkdownIt({ html: false, linkify: true, typographer: true })

function startNew() {
  editId.value = null
  form.value = { title: '', slug: '', content: '', cover_url: '', published: false }
  saveErr.value = ''
  preview.value = false
  mode.value = 'edit'
}

function startEdit(post) {
  editId.value = post.id
  form.value = {
    title:     post.title,
    slug:      post.slug,
    content:   post.content,
    cover_url: post.cover_url || '',
    published: post.published === 1,
  }
  saveErr.value = ''
  preview.value = false
  mode.value = 'edit'
}

function cancelEdit() { mode.value = 'list' }

// slug 自动生成（仅新建时）
function autoSlug() {
  if (editId.value) return
  const s = form.value.title
    .toLowerCase()
    .replace(/[\u4e00-\u9fa5]/g, c => {
      // 简单拼音映射不现实，改用时间戳后缀
      return ''
    })
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')

  form.value.slug = s || 'post-' + Date.now()
}

async function save() {
  if (!form.value.title.trim() || !form.value.slug.trim() || !form.value.content.trim()) {
    saveErr.value = '标题、Slug、正文均不能为空'
    return
  }
  saving.value = true
  saveErr.value = ''
  const data = { ...form.value, published: form.value.published ? 1 : 0 }
  try {
    if (editId.value) {
      await updatePost(editId.value, data)
    } else {
      await createPost(data)
    }
    mode.value = 'list'
    loadPosts()
  } catch (e) {
    saveErr.value = e.response?.data?.error || '保存失败，请重试'
  } finally {
    saving.value = false
  }
}

async function remove(post) {
  if (!confirm(`确认删除「${post.title}」？此操作不可撤销。`)) return
  try {
    await deletePost(post.id)
    loadPosts()
  } catch {
    alert('删除失败')
  }
}

/* ─── 图片上传 ─── */
const uploading  = ref(false)
const uploadErr  = ref('')

async function handleFile(e) {
  const file = e.target.files[0]
  if (!file) return
  uploading.value = true
  uploadErr.value = ''
  try {
    const res = await uploadImage(file)
    form.value.cover_url = res.data.url
  } catch {
    uploadErr.value = '上传失败'
  } finally {
    uploading.value = false
    e.target.value = ''
  }
}

/* ─── 日期格式 ─── */
function formatDate(s) {
  if (!s) return ''
  return s.slice(0, 10).replace(/-/g, ' · ')
}
</script>

<template>
  <div class="page-container admin-page">

    <!-- ── 登录 ── -->
    <div v-if="!authed" class="login-scene">
      <div class="login-card">
        <div class="login-deco" aria-hidden="true">
          <span class="login-seal">管</span>
        </div>
        <h1 class="login-title">管理后台</h1>
        <p class="login-sub">Administrator · Inklog</p>
        <div class="login-field">
          <label class="field-label">访问令牌</label>
          <input
            v-model="token"
            type="password"
            class="field-input"
            placeholder="输入 Admin Token…"
            @keyup.enter="login"
            autocomplete="current-password"
          />
        </div>
        <p v-if="authErr" class="error-msg">{{ authErr }}</p>
        <button class="btn btn-ink login-btn" @click="login">进入管理 →</button>
      </div>
    </div>

    <!-- ── 管理面板 ── -->
    <div v-else class="admin-panel">

      <!-- ── 文章列表 ── -->
      <template v-if="mode === 'list'">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">文章管理</h2>
            <p class="panel-sub">共 {{ posts.length }} 篇文章</p>
          </div>
          <button class="btn btn-ink" @click="startNew">
            <span>＋</span> 新建文章
          </button>
        </div>

        <div v-if="listLoading" class="state-msg">
          <span class="state-icon">✦</span>加载中…
        </div>

        <p v-else-if="listErr" class="error-msg">{{ listErr }}</p>

        <div v-else-if="posts.length === 0" class="state-msg">
          <span class="state-icon">◎</span>
          还没有文章，点击右上角新建
        </div>

        <div v-else class="posts-table">
          <div class="table-head">
            <span class="col-title">标题</span>
            <span class="col-status">状态</span>
            <span class="col-date">日期</span>
            <span class="col-action">操作</span>
          </div>
          <div
            v-for="post in posts"
            :key="post.id"
            class="table-row"
          >
            <div class="col-title">
              <span class="row-title">{{ post.title }}</span>
              <span class="row-slug">{{ post.slug }}</span>
            </div>
            <div class="col-status">
              <span class="status-badge" :class="post.published ? 'status-pub' : 'status-draft'">
                {{ post.published ? '已发布' : '草稿' }}
              </span>
            </div>
            <div class="col-date">{{ formatDate(post.created_at) }}</div>
            <div class="col-action">
              <button class="btn btn-ghost btn-sm" @click="startEdit(post)">编辑</button>
              <button class="btn btn-danger btn-sm" @click="remove(post)">删除</button>
            </div>
          </div>
        </div>
      </template>

      <!-- ── 编辑器 ── -->
      <template v-else>
        <div class="editor-header">
          <button class="back-link" @click="cancelEdit">← 返回列表</button>
          <h2 class="panel-title">{{ editId ? '编辑文章' : '新建文章' }}</h2>
        </div>

        <div class="editor-layout">

          <!-- 主编辑区 -->
          <div class="editor-main">
            <div class="field">
              <label class="field-label">标题</label>
              <input
                v-model="form.title"
                class="field-input field-input--lg"
                placeholder="文章标题…"
                @blur="autoSlug"
              />
            </div>

            <div class="field">
              <label class="field-label">Slug <span class="label-hint">（URL标识，如 my-first-post）</span></label>
              <input v-model="form.slug" class="field-input field-mono" placeholder="my-post-slug" />
            </div>

            <!-- 正文工具栏 -->
            <div class="field field--grow">
              <div class="editor-toolbar">
                <label class="field-label">正文 · Markdown</label>
                <button
                  class="btn btn-ghost btn-sm preview-toggle"
                  @click="preview = !preview"
                >
                  {{ preview ? '✎ 编辑' : '◉ 预览' }}
                </button>
              </div>

              <div v-if="!preview" class="textarea-wrap">
                <textarea
                  v-model="form.content"
                  class="field-textarea"
                  placeholder="开始写作…支持 Markdown 语法"
                  spellcheck="false"
                ></textarea>
              </div>

              <div
                v-else
                class="preview-area prose"
                v-html="md.render(form.content || '*(无内容)*')"
              ></div>
            </div>
          </div>

          <!-- 侧边栏 -->
          <aside class="editor-sidebar">

            <!-- 发布状态 -->
            <div class="sidebar-card">
              <div class="sidebar-card-title">发布设置</div>
              <label class="toggle-row">
                <span class="toggle-label">{{ form.published ? '已发布' : '保存为草稿' }}</span>
                <button
                  class="toggle-switch"
                  :class="{ 'toggle-on': form.published }"
                  @click="form.published = !form.published"
                  role="switch"
                  :aria-checked="form.published"
                >
                  <span class="toggle-thumb"></span>
                </button>
              </label>
              <p class="sidebar-hint">
                {{ form.published ? '文章对所有人可见' : '仅草稿，不对外展示' }}
              </p>
            </div>

            <!-- 封面图 -->
            <div class="sidebar-card">
              <div class="sidebar-card-title">封面图片</div>

              <div class="cover-preview" v-if="form.cover_url">
                <img :src="form.cover_url" alt="封面预览" />
                <button class="cover-remove" @click="form.cover_url = ''" title="移除">✕</button>
              </div>

              <div class="cover-actions">
                <label class="btn btn-ghost btn-sm upload-label">
                  {{ uploading ? '上传中…' : '上传图片' }}
                  <input type="file" accept="image/*" style="display:none" @change="handleFile" />
                </label>
              </div>

              <div class="field" style="margin-top:.6rem">
                <label class="field-label" style="font-size:.72rem">或输入图片 URL</label>
                <input v-model="form.cover_url" class="field-input field-input--sm" placeholder="https://…" />
              </div>

              <p v-if="uploadErr" class="error-msg" style="margin-top:.5rem;font-size:.75rem">{{ uploadErr }}</p>
            </div>

            <!-- 保存按钮 -->
            <div class="sidebar-actions">
              <p v-if="saveErr" class="error-msg">{{ saveErr }}</p>
              <button
                class="btn btn-ink btn-full"
                :disabled="saving"
                @click="save"
              >
                {{ saving ? '保存中…' : (editId ? '保存修改' : '创建文章') }}
              </button>
              <button class="btn btn-ghost btn-full" @click="cancelEdit">取消</button>
            </div>

          </aside>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
/* ── 登录 ── */
.login-scene {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: calc(100vh - 200px);
}

.login-card {
  width: 100%;
  max-width: 400px;
  background: var(--paper-warm);
  border: 1px solid var(--line);
  border-radius: 6px;
  padding: 2.5rem 2rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
  position: relative;
  box-shadow: var(--shadow-lg);
}

.login-deco {
  position: absolute;
  top: -1px; right: 2rem;
}

.login-seal {
  display: block;
  background: var(--gold);
  color: var(--paper);
  font-family: var(--serif-cn);
  width: 36px; height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: .95rem;
  clip-path: polygon(0 0, 100% 0, 100% 80%, 50% 100%, 0 80%);
}

.login-title {
  font-family: var(--serif-cn);
  font-weight: 300;
  font-size: 1.5rem;
  letter-spacing: .15em;
}

.login-sub {
  font-family: var(--serif-en);
  font-size: .78rem;
  color: var(--ink-faint);
  letter-spacing: .15em;
  margin-top: -.5rem;
}

.login-btn { width: 100%; justify-content: center; margin-top: .5rem; }

/* ── 面板通用 ── */
.panel-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 2rem;
  gap: 1rem;
}

.panel-title {
  font-family: var(--serif-cn);
  font-weight: 300;
  font-size: 1.35rem;
  letter-spacing: .1em;
}

.panel-sub {
  font-size: .78rem;
  color: var(--ink-faint);
  margin-top: .2rem;
}

/* ── 表格 ── */
.posts-table {
  border: 1px solid var(--line);
  border-radius: 4px;
  overflow: hidden;
}

.table-head,
.table-row {
  display: grid;
  grid-template-columns: 1fr 90px 120px 140px;
  align-items: center;
  gap: 1rem;
  padding: .75rem 1rem;
}

.table-head {
  background: var(--paper-mid);
  font-size: .72rem;
  letter-spacing: .1em;
  color: var(--ink-faint);
  border-bottom: 1px solid var(--line);
}

.table-row {
  border-bottom: 1px solid var(--line);
  transition: background .15s;
}

.table-row:last-child { border-bottom: none; }
.table-row:hover { background: var(--paper-warm); }

.row-title {
  display: block;
  font-size: .92rem;
  color: var(--ink);
  margin-bottom: .15rem;
}

.row-slug {
  display: block;
  font-family: var(--mono);
  font-size: .72rem;
  color: var(--ink-faint);
}

.status-badge {
  display: inline-block;
  padding: .15rem .55rem;
  border-radius: 2px;
  font-size: .72rem;
  letter-spacing: .06em;
}

.status-pub {
  background: rgba(184,147,42,.12);
  color: var(--gold);
  border: 1px solid rgba(184,147,42,.25);
}

.status-draft {
  background: var(--paper-mid);
  color: var(--ink-faint);
  border: 1px solid var(--line);
}

.col-date {
  font-family: var(--serif-en);
  font-size: .78rem;
  color: var(--ink-faint);
  letter-spacing: .05em;
}

.col-action {
  display: flex;
  gap: .5rem;
  justify-content: flex-end;
}

.btn-sm {
  padding: .3rem .75rem;
  font-size: .78rem;
}

/* ── 编辑器 ── */
.editor-header {
  margin-bottom: 1.5rem;
}

.back-link {
  background: none;
  border: none;
  color: var(--ink-faint);
  font-family: var(--serif-cn);
  font-size: .78rem;
  letter-spacing: .1em;
  padding: 0;
  margin-bottom: .75rem;
  display: block;
  transition: color .2s;
}

.back-link:hover { color: var(--gold); }

.editor-layout {
  display: grid;
  grid-template-columns: 1fr 280px;
  gap: 1.5rem;
  align-items: start;
}

.editor-main {
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
}

.field { display: flex; flex-direction: column; gap: .4rem; }
.field--grow { flex: 1; }

.field-label {
  font-size: .75rem;
  letter-spacing: .1em;
  color: var(--ink-muted);
}

.label-hint {
  font-size: .68rem;
  color: var(--ink-faint);
  letter-spacing: .05em;
}

.field-input {
  padding: .6rem .8rem;
  border: 1px solid var(--line);
  border-radius: var(--r);
  background: var(--paper);
  color: var(--ink);
  font-family: var(--serif-cn);
  font-size: .92rem;
  transition: border-color .2s, box-shadow .2s;
  width: 100%;
}

.field-input:focus {
  outline: none;
  border-color: rgba(184,147,42,.5);
  box-shadow: 0 0 0 3px rgba(184,147,42,.08);
}

.field-input--lg { font-size: 1.05rem; padding: .7rem .9rem; }
.field-input--sm { font-size: .82rem; padding: .45rem .7rem; }
.field-mono { font-family: var(--mono); font-size: .85rem; }

.editor-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.preview-toggle { font-size: .75rem; padding: .25rem .7rem; }

.textarea-wrap {
  position: relative;
}

.field-textarea {
  width: 100%;
  min-height: 420px;
  padding: 1rem;
  border: 1px solid var(--line);
  border-radius: var(--r);
  background: var(--paper);
  color: var(--ink);
  font-family: var(--mono);
  font-size: .88rem;
  line-height: 1.8;
  resize: vertical;
  transition: border-color .2s;
}

.field-textarea:focus {
  outline: none;
  border-color: rgba(184,147,42,.5);
}

.preview-area {
  min-height: 420px;
  padding: 1.25rem;
  border: 1px solid var(--line);
  border-radius: var(--r);
  background: var(--paper);
  font-family: var(--serif-cn);
  font-size: .95rem;
  line-height: 2;
  color: var(--ink-soft);
}

/* 预览区复用 PostView prose 样式 */
.preview-area :deep(h1) { font-size: 1.4rem; font-weight: 300; margin: 1.5rem 0 .8rem; }
.preview-area :deep(h2) { font-size: 1.1rem; margin: 1.2rem 0 .6rem; padding-bottom: .3rem; border-bottom: 1px solid var(--line); }
.preview-area :deep(h3) { font-size: 1rem; margin: 1rem 0 .5rem; }
.preview-area :deep(p)  { margin-bottom: 1rem; }
.preview-area :deep(pre) { background: var(--ink); color: #e8e4d9; padding: 1rem; border-radius: 4px; margin: 1rem 0; overflow-x: auto; }
.preview-area :deep(code) { font-family: var(--mono); font-size: .87em; background: rgba(26,24,20,.06); padding: .1em .3em; border-radius: 2px; }
.preview-area :deep(pre code) { background: none; color: inherit; }
.preview-area :deep(blockquote) { border-left: 3px solid var(--gold); padding-left: 1rem; color: var(--ink-muted); font-style: italic; margin: 1rem 0; }

/* ── 侧边栏 ── */
.editor-sidebar {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  position: sticky;
  top: 80px;
}

.sidebar-card {
  background: var(--paper-warm);
  border: 1px solid var(--line);
  border-radius: 4px;
  padding: 1rem 1.1rem;
  display: flex;
  flex-direction: column;
  gap: .6rem;
}

.sidebar-card-title {
  font-size: .72rem;
  letter-spacing: .12em;
  color: var(--ink-muted);
  border-bottom: 1px solid var(--line);
  padding-bottom: .5rem;
  margin-bottom: .2rem;
}

.sidebar-hint {
  font-size: .72rem;
  color: var(--ink-faint);
}

/* 发布开关 */
.toggle-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.toggle-label {
  font-size: .85rem;
  color: var(--ink);
}

.toggle-switch {
  width: 40px;
  height: 22px;
  border-radius: 11px;
  background: var(--paper-mid);
  border: 1px solid var(--line);
  position: relative;
  cursor: pointer;
  transition: background .2s, border-color .2s;
  flex-shrink: 0;
  padding: 0;
}

.toggle-on {
  background: var(--gold);
  border-color: var(--gold);
}

.toggle-thumb {
  position: absolute;
  top: 2px; left: 2px;
  width: 16px; height: 16px;
  border-radius: 50%;
  background: white;
  transition: transform .2s;
  box-shadow: 0 1px 3px rgba(0,0,0,.2);
}

.toggle-on .toggle-thumb { transform: translateX(18px); }

/* 封面 */
.cover-preview {
  position: relative;
  border-radius: 4px;
  overflow: hidden;
}

.cover-preview img {
  width: 100%;
  height: 120px;
  object-fit: cover;
  display: block;
}

.cover-remove {
  position: absolute;
  top: .4rem; right: .4rem;
  background: rgba(26,24,20,.6);
  color: #fff;
  border: none;
  width: 22px; height: 22px;
  border-radius: 50%;
  font-size: .7rem;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background .2s;
}

.cover-remove:hover { background: var(--red-seal); }

.upload-label { cursor: pointer; }

.cover-actions { display: flex; gap: .5rem; }

/* ── 侧边操作 ── */
.sidebar-actions {
  display: flex;
  flex-direction: column;
  gap: .6rem;
}

.btn-full { width: 100%; justify-content: center; }

/* ── 表单（登录公用） ── */
.login-field { display: flex; flex-direction: column; gap: .4rem; }

/* ── 响应式 ── */
@media (max-width: 860px) {
  .editor-layout {
    grid-template-columns: 1fr;
  }
  .editor-sidebar { position: static; }
}

@media (max-width: 640px) {
  .table-head,
  .table-row {
    grid-template-columns: 1fr 80px;
  }
  .col-status,
  .col-date { display: none; }

  .col-action { justify-content: flex-start; }
}
</style>
