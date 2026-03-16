<script setup>
import { ref, computed, onMounted } from 'vue'
import { setToken, getPosts, createPost, updatePost, deletePost, uploadImage } from '@/api/index.js'

// Auth
const token = ref('')
const authed = ref(false)

function login() {
  if (!token.value.trim()) return
  setToken(token.value.trim())
  authed.value = true
  loadPosts()
}

// Post list
const posts = ref([])
const loadError = ref('')

async function loadPosts() {
  try {
    const res = await getPosts(1, 100)
    posts.value = res.data.posts
  } catch (e) {
    loadError.value = '加载文章失败'
  }
}

// Editor
const editing = ref(false)
const editId = ref(null)
const form = ref({ title: '', slug: '', content: '', cover_url: '', published: false })
const saveError = ref('')
const saving = ref(false)

function startNew() {
  editId.value = null
  form.value = { title: '', slug: '', content: '', cover_url: '', published: false }
  saveError.value = ''
  editing.value = true
}

function startEdit(post) {
  editId.value = post.id
  form.value = {
    title: post.title,
    slug: post.slug,
    content: post.content,
    cover_url: post.cover_url || '',
    published: post.published === 1,
  }
  saveError.value = ''
  editing.value = true
}

function cancelEdit() {
  editing.value = false
}

async function save() {
  if (!form.value.title || !form.value.slug || !form.value.content) {
    saveError.value = '标题、slug、正文不能为空'
    return
  }
  saving.value = true
  saveError.value = ''
  const data = { ...form.value, published: form.value.published ? 1 : 0 }
  try {
    if (editId.value) {
      await updatePost(editId.value, data)
    } else {
      await createPost(data)
    }
    editing.value = false
    loadPosts()
  } catch (e) {
    saveError.value = e.response?.data?.error || '保存失败'
  } finally {
    saving.value = false
  }
}

async function remove(post) {
  if (!confirm(`确认删除「${post.title}」？`)) return
  try {
    await deletePost(post.id)
    loadPosts()
  } catch (e) {
    alert('删除失败')
  }
}

// Image upload
const uploading = ref(false)
const uploadError = ref('')

async function handleFileChange(e) {
  const file = e.target.files[0]
  if (!file) return
  uploading.value = true
  uploadError.value = ''
  try {
    const res = await uploadImage(file)
    form.value.cover_url = res.data.url
  } catch (e) {
    uploadError.value = '上传失败'
  } finally {
    uploading.value = false
    e.target.value = ''
  }
}

function formatDate(str) {
  return str ? str.slice(0, 10) : ''
}
</script>

<template>
  <div>
    <!-- Login -->
    <div v-if="!authed" class="login-box">
      <h2>管理员登录</h2>
      <input
        v-model="token"
        type="password"
        placeholder="输入 Admin Token"
        @keyup.enter="login"
      />
      <button @click="login">登录</button>
    </div>

    <!-- Admin panel -->
    <div v-else>
      <div class="toolbar">
        <h2>文章管理</h2>
        <button class="btn-primary" @click="startNew">+ 新建文章</button>
      </div>

      <p v-if="loadError" style="color:red">{{ loadError }}</p>

      <!-- Editor -->
      <div v-if="editing" class="editor">
        <h3>{{ editId ? '编辑文章' : '新建文章' }}</h3>

        <label>标题</label>
        <input v-model="form.title" placeholder="文章标题" />

        <label>Slug（URL 标识）</label>
        <input v-model="form.slug" placeholder="my-first-post" />

        <label>封面图</label>
        <div class="cover-row">
          <input v-model="form.cover_url" placeholder="图片 URL（可选）" />
          <label class="upload-btn">
            {{ uploading ? '上传中...' : '上传图片' }}
            <input type="file" accept="image/*" @change="handleFileChange" style="display:none" />
          </label>
        </div>
        <p v-if="uploadError" style="color:red;font-size:0.85rem">{{ uploadError }}</p>
        <img v-if="form.cover_url" :src="form.cover_url" class="cover-preview" alt="" />

        <label>正文（Markdown）</label>
        <textarea v-model="form.content" rows="15" placeholder="在这里写 Markdown..."></textarea>

        <label class="checkbox-row">
          <input type="checkbox" v-model="form.published" />
          已发布（不勾选则保存为草稿）
        </label>

        <p v-if="saveError" style="color:red">{{ saveError }}</p>

        <div class="btn-row">
          <button @click="cancelEdit">取消</button>
          <button class="btn-primary" :disabled="saving" @click="save">
            {{ saving ? '保存中...' : '保存' }}
          </button>
        </div>
      </div>

      <!-- Post list -->
      <table v-else>
        <thead>
          <tr>
            <th>标题</th>
            <th>Slug</th>
            <th>状态</th>
            <th>创建时间</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="post in posts" :key="post.id">
            <td>{{ post.title }}</td>
            <td>{{ post.slug }}</td>
            <td>{{ post.published ? '已发布' : '草稿' }}</td>
            <td>{{ formatDate(post.created_at) }}</td>
            <td>
              <button @click="startEdit(post)">编辑</button>
              <button class="btn-danger" @click="remove(post)">删除</button>
            </td>
          </tr>
          <tr v-if="posts.length === 0">
            <td colspan="5" style="text-align:center;color:#888">暂无文章</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.login-box {
  max-width: 360px;
  margin: 4rem auto;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.login-box h2 {
  margin-bottom: 0.5rem;
}

.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
}

.editor {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin-bottom: 2rem;
}

.editor label {
  font-weight: 500;
  margin-top: 0.5rem;
}

.cover-row {
  display: flex;
  gap: 0.5rem;
}

.cover-row input {
  flex: 1;
}

.upload-btn {
  padding: 0.4rem 0.8rem;
  background: #eee;
  border-radius: 4px;
  cursor: pointer;
  font-weight: normal !important;
  margin-top: 0 !important;
  white-space: nowrap;
  display: flex;
  align-items: center;
}

.cover-preview {
  max-height: 160px;
  border-radius: 4px;
  object-fit: cover;
}

.checkbox-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-weight: normal !important;
  margin-top: 0.5rem;
}

.btn-row {
  display: flex;
  gap: 0.75rem;
  margin-top: 0.5rem;
}

input[type="text"],
input[type="password"],
input:not([type]),
textarea {
  width: 100%;
  padding: 0.5rem;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-family: inherit;
  font-size: 0.95rem;
}

textarea {
  resize: vertical;
  font-family: monospace;
}

button {
  padding: 0.4rem 1rem;
  border: 1px solid #ddd;
  border-radius: 4px;
  cursor: pointer;
  background: #fff;
}

.btn-primary {
  background: #42b883;
  color: #fff;
  border-color: #42b883;
}

.btn-primary:disabled {
  opacity: 0.6;
  cursor: default;
}

.btn-danger {
  color: #e55;
  border-color: #e55;
  margin-left: 0.5rem;
}

table {
  width: 100%;
  border-collapse: collapse;
}

th, td {
  text-align: left;
  padding: 0.6rem 0.75rem;
  border-bottom: 1px solid #eee;
}

th {
  font-weight: 600;
  color: #555;
}
</style>
