<script setup>
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import MarkdownIt from 'markdown-it'
import { getPost } from '@/api/index.js'

const route   = useRoute()
const router  = useRouter()
const post    = ref(null)
const loading = ref(true)
const error   = ref('')

const md = new MarkdownIt({ html: false, linkify: true, typographer: true })

onMounted(async () => {
  try {
    const res = await getPost(route.params.slug)
    post.value = res.data
  } catch (e) {
    error.value = e.response?.status === 404 ? '此文已不存在' : '墨迹散佚，加载失败'
  } finally {
    loading.value = false
  }
})

function formatDate(s) {
  if (!s) return ''
  const d = new Date(s)
  return {
    year:  d.getFullYear(),
    month: String(d.getMonth() + 1).padStart(2, '0'),
    day:   String(d.getDate()).padStart(2, '0'),
  }
}

const date = ref(null)
const rendered = ref('')

// 等 post 加载后再计算
import { watch } from 'vue'
watch(post, (p) => {
  if (!p) return
  date.value = formatDate(p.created_at)
  rendered.value = md.render(p.content || '')
})
</script>

<template>
  <div class="page-container post-page">

    <!-- 加载 -->
    <div v-if="loading" class="state-msg">
      <span class="state-icon">✦</span>
      展卷中…
    </div>

    <!-- 错误 -->
    <div v-else-if="error" class="state-center">
      <p class="error-seal">{{ error }}</p>
      <button class="btn btn-ghost" @click="router.push('/')">← 归于首页</button>
    </div>

    <!-- 文章 -->
    <article v-else-if="post" class="post-article">

      <!-- 封面 -->
      <div class="post-cover" v-if="post.cover_url">
        <img :src="post.cover_url" :alt="post.title" />
        <div class="cover-vignette"></div>
      </div>

      <!-- 标题区 -->
      <header class="post-header">
        <button class="back-link" @click="router.push('/')">
          ← 返回
        </button>

        <div class="post-date-block" v-if="date">
          <span class="date-year">{{ date.year }}</span>
          <span class="date-sep">·</span>
          <span class="date-md">{{ date.month }} / {{ date.day }}</span>
        </div>

        <h1 class="post-title">{{ post.title }}</h1>

        <div class="post-divider">
          <span class="seal-char">文</span>
        </div>
      </header>

      <!-- 正文 -->
      <div class="post-content prose" v-html="rendered"></div>

      <!-- 文末 -->
      <footer class="post-footer">
        <div class="footer-rule">
          <span class="footer-seal">终</span>
        </div>
        <button class="btn btn-ghost btn-back" @click="router.push('/')">
          ← 返回列表
        </button>
      </footer>

    </article>
  </div>
</template>

<style scoped>
.post-page {
  max-width: 780px;
}

/* ── 封面 ── */
.post-cover {
  position: relative;
  height: 420px;
  border-radius: 4px;
  overflow: hidden;
  margin-bottom: 2.5rem;
}

.post-cover img {
  width: 100%; height: 100%;
  object-fit: cover;
}

.cover-vignette {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    to bottom,
    transparent 40%,
    rgba(245,242,235,.6) 100%
  );
}

/* ── 头部 ── */
.post-header {
  margin-bottom: 2.5rem;
  position: relative;
}

.back-link {
  background: none;
  border: none;
  color: var(--ink-faint);
  font-family: var(--serif-cn);
  font-size: .8rem;
  letter-spacing: .12em;
  padding: 0;
  margin-bottom: 2rem;
  display: block;
  transition: color .2s;
}

.back-link:hover { color: var(--gold); }

.post-date-block {
  display: flex;
  align-items: baseline;
  gap: .5rem;
  margin-bottom: 1rem;
}

.date-year {
  font-family: var(--serif-en);
  font-size: .8rem;
  color: var(--ink-faint);
  letter-spacing: .1em;
}

.date-sep { color: var(--line); }

.date-md {
  font-family: var(--serif-en);
  font-size: .75rem;
  color: var(--ink-faint);
}

.post-title {
  font-family: var(--serif-cn);
  font-weight: 300;
  font-size: clamp(1.75rem, 4vw, 2.5rem);
  line-height: 1.4;
  letter-spacing: .1em;
  color: var(--ink);
  margin-bottom: 1.8rem;
}

.post-divider {
  display: flex;
  align-items: center;
  gap: 1rem;
}

.post-divider::before,
.post-divider::after {
  content: '';
  flex: 1;
  height: 1px;
  background: var(--line);
}

.seal-char {
  font-size: .78rem;
  color: var(--red-seal);
  border: 1px solid var(--red-seal);
  width: 28px; height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border-radius: 2px;
  opacity: .65;
}

/* ── 正文 Prose ── */
.post-content {
  font-family: var(--serif-cn);
  font-size: 1.05rem;
  line-height: 2;
  color: var(--ink-soft);
  letter-spacing: .03em;
}

/* 覆盖全局 prose 样式 */
.post-content :deep(h1),
.post-content :deep(h2),
.post-content :deep(h3),
.post-content :deep(h4) {
  font-family: var(--serif-cn);
  font-weight: 400;
  color: var(--ink);
  margin: 2.5rem 0 1rem;
  letter-spacing: .08em;
}

.post-content :deep(h1) { font-size: 1.6rem; font-weight: 300; }
.post-content :deep(h2) {
  font-size: 1.2rem;
  padding-bottom: .4rem;
  border-bottom: 1px solid var(--line);
}
.post-content :deep(h3) { font-size: 1.05rem; }

.post-content :deep(p) { margin-bottom: 1.4rem; }

.post-content :deep(a) {
  color: var(--gold);
  border-bottom: 1px solid rgba(184,147,42,.3);
  transition: border-color .2s;
}
.post-content :deep(a:hover) { border-color: var(--gold); }

.post-content :deep(blockquote) {
  margin: 1.8rem 0;
  padding: 1rem 1.5rem;
  border-left: 3px solid var(--gold);
  background: rgba(184,147,42,.04);
  color: var(--ink-muted);
  font-style: italic;
}

.post-content :deep(pre) {
  background: var(--ink);
  color: #e8e4d9;
  padding: 1.25rem 1.5rem;
  border-radius: 4px;
  overflow-x: auto;
  margin: 1.5rem 0;
  font-family: var(--mono);
  font-size: .88rem;
  line-height: 1.7;
  position: relative;
}

.post-content :deep(pre)::before {
  content: '';
  position: absolute;
  top: .65rem; left: .9rem;
  width: 6px; height: 6px;
  border-radius: 50%;
  background: var(--gold);
  box-shadow: 12px 0 0 rgba(255,255,255,.2), 24px 0 0 rgba(255,255,255,.1);
}

.post-content :deep(code) {
  font-family: var(--mono);
  font-size: .87em;
  background: rgba(26,24,20,.06);
  padding: .15em .4em;
  border-radius: 2px;
  color: var(--ink);
}

.post-content :deep(pre code) {
  background: none;
  padding: 0;
  color: inherit;
  font-size: 1em;
}

.post-content :deep(ul),
.post-content :deep(ol) {
  padding-left: 1.5rem;
  margin-bottom: 1.4rem;
}

.post-content :deep(li) { margin-bottom: .4rem; }

.post-content :deep(hr) {
  border: none;
  border-top: 1px solid var(--line);
  margin: 2.5rem 0;
}

.post-content :deep(img) {
  max-width: 100%;
  border-radius: 4px;
  margin: 1.5rem auto;
}

.post-content :deep(table) {
  width: 100%;
  border-collapse: collapse;
  margin: 1.5rem 0;
  font-size: .9rem;
}

.post-content :deep(th) {
  background: var(--paper-mid);
  padding: .6rem .9rem;
  border: 1px solid var(--line);
  font-weight: 400;
  letter-spacing: .05em;
}

.post-content :deep(td) {
  padding: .6rem .9rem;
  border: 1px solid var(--line);
}

/* ── 文章底部 ── */
.post-footer {
  margin-top: 3.5rem;
}

.footer-rule {
  display: flex;
  align-items: center;
  gap: 1rem;
  margin-bottom: 2rem;
}

.footer-rule::before,
.footer-rule::after {
  content: '';
  flex: 1;
  height: 1px;
  background: var(--line);
}

.footer-seal {
  font-size: .72rem;
  color: var(--red-seal);
  border: 1px solid var(--red-seal);
  width: 26px; height: 26px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 2px;
  opacity: .55;
  flex-shrink: 0;
}

.btn-back { font-size: .82rem; }

/* ── 错误页 ── */
.state-center {
  text-align: center;
  padding: 6rem 2rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.5rem;
}

.error-seal {
  font-size: 1.2rem;
  color: var(--ink-muted);
  font-weight: 300;
  letter-spacing: .1em;
}

/* ── 响应式 ── */
@media (max-width: 640px) {
  .post-cover { height: 220px; }
  .post-content { font-size: .97rem; }
}
</style>
