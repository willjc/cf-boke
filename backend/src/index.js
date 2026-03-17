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
  const allowed = ['https://cf-blog-cme.pages.dev', 'https://b.dayushaiwang.com', 'http://localhost:5173'];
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

  const R2_PUBLIC_DOMAIN = env.R2_PUBLIC_DOMAIN || 'https://blog.dayushaiwang.com';
  const url = `${R2_PUBLIC_DOMAIN}/${key}`;

  return new Response(JSON.stringify({ url }), {
    status: 201,
    headers: { 'Content-Type': 'application/json' },
  });
}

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
