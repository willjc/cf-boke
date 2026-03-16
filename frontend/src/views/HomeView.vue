<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { getPosts } from '@/api/index.js'

const router = useRouter()
const posts  = ref([])
const page   = ref(1)
const limit  = 8
const hasMore = ref(false)
const loading = ref(true)
const error   = ref('')

async function load() {
  loading.value = true
  error.value   = ''
  try {
    const res = await getPosts(page.value, limit)
    posts.value  = res.data.posts
    hasMore.value = res.data.posts.length === limit
  } catch {
    error.value = '墨迹未干，加载失败，请稍候'
  } finally {
    loading.value = false
  }
}

function prev() { if (page.value > 1) { page.value--; load() } }
function next() { if (hasMore.value) { page.value++; load() } }

function formatDate(s) {
  if (!s) return ''
  const d = new Date(s)
  return `${d.getFullYear()} · ${String(d.getMonth()+1).padStart(2,'0')} · ${String(d.getDate()).padStart(2,'0')}`
}

function excerpt(content, len = 80) {
  if (!content) return ''
  const plain = content.replace(/[#*`>\-\[\]]/g, '').trim()
  return plain.length > len ? plain.slice(0, len) + '…' : plain
}

onMounted(load)
</script>

<template>
  <div class="page-container home-page">

    <!-- Hero -->
    <section class="hero">
      <div class="hero-label">个人博客 · PERSONAL LOG</div>
      <h1 class="hero-title">
        <span class="hero-title-cn">思想留存</span>
        <span class="hero-title-en">Writings & Thoughts</span>
      </h1>
      <div class="hero-divider">
        <span class="divider-seal">记</span>
      </div>
    </section>

    <!-- 加载中 -->
    <div v-if="loading" class="state-msg">
      <span class="state-icon">✦</span>
      正在调墨…
    </div>

    <!-- 错误 -->
    <div v-else-if="error" class="state-msg error-msg">{{ error }}</div>

    <!-- 文章列表 -->
    <template v-else>
      <!-- 空态 -->
      <div v-if="posts.length === 0" class="state-msg">
        <span class="state-icon">◎</span>
        尚无文章，去<RouterLink to="/admin" class="link-gold">管理后台</RouterLink>写第一篇吧
      </div>

      <!-- 文章网格 -->
      <div v-else class="posts-grid">
        <!-- 第一篇：大卡片 -->
        <article
          v-if="posts[0]"
          class="post-card post-card--featured"
          @click="router.push(`/posts/${posts[0].slug}`)"
        >
          <div class="card-cover" v-if="posts[0].cover_url">
            <img :src="posts[0].cover_url" :alt="posts[0].title" />
            <div class="cover-overlay"></div>
          </div>
          <div class="card-cover card-cover--placeholder" v-else>
            <div class="placeholder-pattern"></div>
          </div>
          <div class="card-body">
            <div class="card-meta">
              <time class="card-date">{{ formatDate(posts[0].created_at) }}</time>
              <span class="card-badge">精选</span>
            </div>
            <h2 class="card-title card-title--lg">{{ posts[0].title }}</h2>
            <p class="card-excerpt">{{ excerpt(posts[0].content, 120) }}</p>
            <span class="card-read">阅读全文 →</span>
          </div>
        </article>

        <!-- 其余：普通卡片 -->
        <article
          v-for="post in posts.slice(1)"
          :key="post.id"
          class="post-card"
          @click="router.push(`/posts/${post.slug}`)"
        >
          <div class="card-cover" v-if="post.cover_url">
            <img :src="post.cover_url" :alt="post.title" />
          </div>
          <div class="card-cover card-cover--placeholder card-cover--sm" v-else>
            <div class="placeholder-pattern"></div>
          </div>
          <div class="card-body">
            <time class="card-date">{{ formatDate(post.created_at) }}</time>
            <h2 class="card-title">{{ post.title }}</h2>
            <p class="card-excerpt card-excerpt--sm">{{ excerpt(post.content) }}</p>
            <span class="card-read">阅读 →</span>
          </div>
        </article>
      </div>

      <!-- 分页 -->
      <div class="pagination" v-if="posts.length > 0">
        <button class="btn-page" :disabled="page === 1" @click="prev">← 上一页</button>
        <span class="page-info">第 {{ page }} 页</span>
        <button class="btn-page" :disabled="!hasMore" @click="next">下一页 →</button>
      </div>
    </template>
  </div>
</template>

<style scoped>
/* ── Hero ── */
.hero {
  text-align: center;
  padding: 3rem 0 3.5rem;
  position: relative;
}

.hero-label {
  font-size: .72rem;
  letter-spacing: .3em;
  color: var(--ink-faint);
  margin-bottom: 1.2rem;
  font-family: var(--serif-en);
}

.hero-title {
  display: flex;
  flex-direction: column;
  gap: .3rem;
  line-height: 1.15;
}

.hero-title-cn {
  font-family: var(--serif-cn);
  font-size: clamp(2.4rem, 6vw, 4rem);
  font-weight: 300;
  color: var(--ink);
  letter-spacing: .25em;
}

.hero-title-en {
  font-family: var(--serif-en);
  font-style: italic;
  font-size: clamp(.9rem, 2vw, 1.15rem);
  color: var(--ink-muted);
  letter-spacing: .15em;
}

.hero-divider {
  margin-top: 2rem;
  display: flex;
  align-items: center;
  gap: 1.2rem;
}

.hero-divider::before,
.hero-divider::after {
  content: '';
  flex: 1;
  height: 1px;
  background: linear-gradient(to right, transparent, var(--line));
}

.hero-divider::after {
  background: linear-gradient(to left, transparent, var(--line));
}

.divider-seal {
  width: 36px; height: 36px;
  border: 1px solid var(--red-seal);
  color: var(--red-seal);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: .85rem;
  font-family: var(--serif-cn);
  flex-shrink: 0;
  border-radius: 2px;
  opacity: .7;
}

/* ── 文章网格 ── */
.posts-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 1.5rem;
  grid-template-rows: auto;
}

/* 大卡片占满第一行 */
.post-card--featured {
  grid-column: 1 / -1;
  display: grid;
  grid-template-columns: 1fr 1fr;
  min-height: 340px;
}

.post-card {
  background: var(--paper-warm);
  border: 1px solid var(--line);
  border-radius: 4px;
  overflow: hidden;
  cursor: pointer;
  transition: transform .25s, box-shadow .25s, border-color .25s;
  display: flex;
  flex-direction: column;
  position: relative;
}

.post-card::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 4px;
  box-shadow: inset 0 0 0 0 var(--gold);
  transition: box-shadow .25s;
  pointer-events: none;
  z-index: 1;
}

.post-card:hover {
  transform: translateY(-3px);
  box-shadow: var(--shadow-lg);
  border-color: rgba(184,147,42,.3);
}

.post-card:hover::before {
  box-shadow: inset 3px 0 0 0 var(--gold);
}

/* ── 封面 ── */
.card-cover {
  overflow: hidden;
  position: relative;
  background: var(--paper-mid);
}

.post-card--featured .card-cover {
  height: 100%;
}

.post-card:not(.post-card--featured) .card-cover {
  height: 160px;
}

.card-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform .4s;
}

.post-card:hover .card-cover img {
  transform: scale(1.04);
}

.cover-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(135deg, rgba(26,24,20,.2) 0%, transparent 60%);
}

/* 占位图案 */
.placeholder-pattern {
  width: 100%; height: 100%;
  background-image:
    repeating-linear-gradient(
      45deg,
      transparent,
      transparent 12px,
      rgba(26,24,20,.04) 12px,
      rgba(26,24,20,.04) 13px
    );
}

.card-cover--sm { height: 140px !important; }

/* ── 卡片内容 ── */
.card-body {
  padding: 1.5rem;
  display: flex;
  flex-direction: column;
  gap: .7rem;
  flex: 1;
}

.post-card--featured .card-body {
  padding: 2rem 2rem 2rem 2.5rem;
  justify-content: center;
}

.card-meta {
  display: flex;
  align-items: center;
  gap: .75rem;
}

.card-date {
  font-family: var(--serif-en);
  font-size: .75rem;
  color: var(--ink-faint);
  letter-spacing: .08em;
}

.card-badge {
  font-size: .65rem;
  letter-spacing: .12em;
  padding: .15rem .5rem;
  background: var(--gold);
  color: var(--paper);
  border-radius: 2px;
}

.card-title {
  font-family: var(--serif-cn);
  font-weight: 400;
  color: var(--ink);
  line-height: 1.5;
  transition: color .2s;
}

.card-title--lg {
  font-size: 1.5rem;
  font-weight: 300;
  letter-spacing: .08em;
}

.card-title:not(.card-title--lg) { font-size: 1rem; }

.post-card:hover .card-title { color: var(--gold); }

.card-excerpt {
  font-size: .88rem;
  color: var(--ink-muted);
  line-height: 1.8;
}

.card-excerpt--sm {
  font-size: .82rem;
  /* 截断两行 */
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.card-read {
  font-family: var(--serif-en);
  font-size: .78rem;
  color: var(--gold);
  letter-spacing: .1em;
  margin-top: auto;
  transition: letter-spacing .2s;
}

.post-card:hover .card-read { letter-spacing: .18em; }

.link-gold { color: var(--gold); border-bottom: 1px solid var(--gold); }

/* ── 响应式 ── */
@media (max-width: 900px) {
  .posts-grid { grid-template-columns: repeat(2, 1fr); }
  .post-card--featured {
    grid-column: 1 / -1;
    grid-template-columns: 1fr;
  }
  .post-card--featured .card-cover { height: 220px; }
}

@media (max-width: 580px) {
  .posts-grid { grid-template-columns: 1fr; }
  .hero-title-cn { letter-spacing: .12em; }
}
</style>
