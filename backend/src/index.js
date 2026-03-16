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
      if (url.pathname === '/api/admin/posts' && method === 'GET') {
        response = await requireAuth(request, env, () => getAllPostsForAdmin(request, env));
      } else if (url.pathname === '/api/posts' && method === 'GET') {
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
  const allowOrigin = allowed.includes(origin) ? origin : null;

  const headers = new Headers(response.headers);
  if (allowOrigin) {
    headers.set('Access-Control-Allow-Origin', allowOrigin);
  }
  headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  headers.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');

  return new Response(response.body, {
    status: response.status,
    headers,
  });
}

async function requireAuth(request, env, handler) {
  const authHeader = request.headers.get('Authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : authHeader;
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
async function getAllPostsForAdmin(request, env) {
  return new Response(JSON.stringify({ error: 'Not implemented' }), { status: 501, headers: { 'Content-Type': 'application/json' } });
}
