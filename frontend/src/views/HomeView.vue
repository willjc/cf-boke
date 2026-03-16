<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { getPosts } from '@/api/index.js'

const router = useRouter()
const posts = ref([])
const page = ref(1)
const limit = 10
const hasMore = ref(false)
const loading = ref(false)
const error = ref('')

async function load() {
  loading.value = true
  error.value = ''
  try {
    const res = await getPosts(page.value, limit)
    posts.value = res.data.posts
    hasMore.value = res.data.posts.length === limit
  } catch (e) {
    error.value = '加载失败，请稍后重试'
  } finally {
    loading.value = false
  }
}

function prev() {
  if (page.value > 1) { page.value--; load() }
}

function next() {
  if (hasMore.value) { page.value++; load() }
}

function formatDate(str) {
  return str ? str.slice(0, 10) : ''
}

onMounted(load)
</script>

<template>
  <div>
    <h1>文章列表</h1>

    <p v-if="loading">加载中...</p>
    <p v-else-if="error" style="color:red">{{ error }}</p>

    <div v-else>
      <article v-for="post in posts" :key="post.id" class="post-card" @click="router.push(`/posts/${post.slug}`)">
        <img v-if="post.cover_url" :src="post.cover_url" class="cover" alt="" />
        <div class="info">
          <h2>{{ post.title }}</h2>
          <time>{{ formatDate(post.created_at) }}</time>
        </div>
      </article>

      <p v-if="posts.length === 0">暂无文章</p>

      <div class="pagination">
        <button :disabled="page === 1" @click="prev">上一页</button>
        <span>第 {{ page }} 页</span>
        <button :disabled="!hasMore" @click="next">下一页</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
h1 {
  margin-bottom: 1.5rem;
}

.post-card {
  display: flex;
  gap: 1rem;
  border: 1px solid #eee;
  border-radius: 8px;
  padding: 1rem;
  margin-bottom: 1rem;
  cursor: pointer;
  transition: box-shadow 0.2s;
}

.post-card:hover {
  box-shadow: 0 2px 8px rgba(0,0,0,0.1);
}

.cover {
  width: 120px;
  height: 80px;
  object-fit: cover;
  border-radius: 4px;
  flex-shrink: 0;
}

.info h2 {
  font-size: 1.1rem;
  margin-bottom: 0.3rem;
}

.info time {
  color: #888;
  font-size: 0.85rem;
}

.pagination {
  display: flex;
  align-items: center;
  gap: 1rem;
  margin-top: 1.5rem;
}

.pagination button {
  padding: 0.4rem 1rem;
  border: 1px solid #ddd;
  border-radius: 4px;
  cursor: pointer;
  background: #fff;
}

.pagination button:disabled {
  opacity: 0.4;
  cursor: default;
}
</style>
