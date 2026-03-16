<script setup>
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import MarkdownIt from 'markdown-it'
import { getPost } from '@/api/index.js'

const route = useRoute()
const router = useRouter()
const post = ref(null)
const loading = ref(true)
const error = ref('')

const md = new MarkdownIt({ html: false, linkify: true, typographer: true })

onMounted(async () => {
  try {
    const res = await getPost(route.params.slug)
    post.value = res.data
  } catch (e) {
    error.value = e.response?.status === 404 ? '文章不存在' : '加载失败'
  } finally {
    loading.value = false
  }
})

function formatDate(str) {
  return str ? str.slice(0, 10) : ''
}
</script>

<template>
  <div>
    <button class="back" @click="router.push('/')">← 返回列表</button>

    <p v-if="loading">加载中...</p>
    <p v-else-if="error" style="color:red">{{ error }}</p>

    <article v-else-if="post">
      <img v-if="post.cover_url" :src="post.cover_url" class="cover" alt="" />
      <h1>{{ post.title }}</h1>
      <time>{{ formatDate(post.created_at) }}</time>
      <div class="content" v-html="md.render(post.content)"></div>
    </article>
  </div>
</template>

<style scoped>
.back {
  background: none;
  border: none;
  color: #42b883;
  cursor: pointer;
  padding: 0;
  margin-bottom: 1.5rem;
  font-size: 0.95rem;
}

.cover {
  width: 100%;
  max-height: 360px;
  object-fit: cover;
  border-radius: 8px;
  margin-bottom: 1.5rem;
}

h1 {
  font-size: 1.8rem;
  margin-bottom: 0.5rem;
}

time {
  color: #888;
  font-size: 0.85rem;
  display: block;
  margin-bottom: 1.5rem;
}

.content :deep(h1),
.content :deep(h2),
.content :deep(h3) {
  margin: 1.5rem 0 0.5rem;
}

.content :deep(p) {
  margin-bottom: 1rem;
}

.content :deep(pre) {
  background: #f6f8fa;
  padding: 1rem;
  border-radius: 4px;
  overflow-x: auto;
}

.content :deep(code) {
  background: #f6f8fa;
  padding: 0.1em 0.3em;
  border-radius: 3px;
  font-size: 0.9em;
}

.content :deep(pre code) {
  background: none;
  padding: 0;
}

.content :deep(blockquote) {
  border-left: 4px solid #ddd;
  padding-left: 1rem;
  color: #666;
}
</style>
