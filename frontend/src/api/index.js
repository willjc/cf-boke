import axios from 'axios'

const WORKERS_URL = import.meta.env.VITE_API_URL || 'https://cf-blog-api.8863704.workers.dev'
const BASE_URL = import.meta.env.DEV ? '/api' : `${WORKERS_URL}/api`

const api = axios.create({
  baseURL: BASE_URL,
})

let adminToken = ''

export function setToken(token) {
  adminToken = token
}

function authHeaders() {
  return adminToken ? { Authorization: `Bearer ${adminToken}` } : {}
}

// Public
export function getPosts(page = 1, limit = 10) {
  return api.get('/posts', { params: { page, limit } })
}

export function getPost(slug) {
  return api.get(`/posts/${slug}`)
}

// Admin
export function createPost(data) {
  return api.post('/admin/posts', data, { headers: authHeaders() })
}

export function updatePost(id, data) {
  return api.put(`/admin/posts/${id}`, data, { headers: authHeaders() })
}

export function deletePost(id) {
  return api.delete(`/admin/posts/${id}`, { headers: authHeaders() })
}

export function uploadImage(file) {
  const form = new FormData()
  form.append('file', file)
  return api.post('/upload', form, {
    headers: { ...authHeaders(), 'Content-Type': 'multipart/form-data' },
  })
}
