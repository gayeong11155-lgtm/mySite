const privateHeaders = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
const htmlHeaders = { ...privateHeaders, 'Content-Type': 'text/html; charset=utf-8' };

function json(data, status = 200) {
  return Response.json(data, { status, headers: privateHeaders });
}

function signInPage(path) {
  const signIn = '/signin-with-chatgpt?return_to=' + encodeURIComponent(path);
  const title = path === '/ceo' ? 'CEO 채팅 관리' : '문의';
  const intro = path === '/ceo'
    ? '사이트 소유자 계정으로 로그인해 방문자에게 답장하세요.'
    : '은가영에게 메시지를 보내려면 ChatGPT 계정으로 로그인해 주세요.';
  const body = '<h1>' + title + '</h1><p>' + intro +
    '</p><a target="_top" href="' + signIn + '">ChatGPT 계정으로 로그인</a>';
  const page = assets.chat.replace(/<script[^>]*><\/script>/, '')
    .replace(/<h1 id="title">[\s\S]*?(?=<\/main>)/, () => body);
  return new Response(page, { headers: htmlHeaders });
}

async function chatApi(request, env, url, user) {
  const ceoRoute = url.pathname === '/api/ceo' || url.pathname === '/api/ceo/threads';
  if (ceoRoute && !user.isCeo) return json({ error: 'CEO 계정으로 로그인해 주세요.' }, 403);

  if (url.pathname === '/api/ceo/threads' && request.method === 'GET') {
    const { results } = await env.DB.prepare(
      'SELECT visitor_id AS id, visitor_email AS email, sender FROM messages WHERE id IN (SELECT MAX(id) FROM messages GROUP BY visitor_id) ORDER BY id DESC'
    ).all();
    return json(results);
  }

  if (url.pathname !== '/api/chat' && url.pathname !== '/api/ceo') {
    return json({ error: '페이지를 찾을 수 없습니다.' }, 404);
  }

  const visitorId = ceoRoute ? url.searchParams.get('visitor') : user.id;
  if (!visitorId || visitorId.length > 256) return json({ error: '대화를 선택해 주세요.' }, 400);

  if (request.method === 'GET') {
    const { results } = await env.DB.prepare(
      'SELECT id, sender, body, created_at FROM messages WHERE visitor_id = ? ORDER BY id DESC LIMIT 100'
    ).bind(visitorId).all();
    return json(results.reverse());
  }

  if (request.method !== 'POST') return json({ error: '지원하지 않는 요청입니다.' }, 405);
  if (request.headers.get('Origin') !== url.origin ||
      !request.headers.get('Content-Type')?.startsWith('application/json')) {
    return json({ error: '허용되지 않는 요청입니다.' }, 403);
  }
  const data = await request.json().catch(() => null);
  const body = typeof data?.body === 'string' ? data.body.trim() : '';
  if (!body || body.length > 1000) return json({ error: '메시지는 1~1,000자로 입력해 주세요.' }, 400);

  if (ceoRoute) {
    const result = await env.DB.prepare(
      "INSERT INTO messages (visitor_id, visitor_email, sender, body) SELECT visitor_id, visitor_email, 'ceo', ? FROM messages WHERE visitor_id = ? ORDER BY id DESC LIMIT 1"
    ).bind(body, visitorId).run();
    if (!result.meta.changes) return json({ error: '대화를 찾을 수 없습니다.' }, 404);
  } else {
    await env.DB.prepare(
      "INSERT INTO messages (visitor_id, visitor_email, sender, body) VALUES (?, ?, 'visitor', ?)"
    ).bind(user.id, user.email, body).run();
  }
  return json({ ok: true }, 201);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    if (request.method === 'GET' && path === '/') {
      return new Response(assets.home, { headers: htmlHeaders });
    }
    if (request.method === 'GET' && path === '/study') {
      return new Response(assets.study, { headers: htmlHeaders });
    }
    if (request.method === 'GET' && path === '/study-client.js') {
      return new Response(assets.studyClient, { headers: { ...privateHeaders, 'Content-Type': 'text/javascript; charset=utf-8' } });
    }
    if (request.method === 'GET' && Object.hasOwn(assets.images, path)) {
      const bytes = Uint8Array.from(atob(assets.images[path]), (character) => character.charCodeAt(0));
      return new Response(bytes, { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=3600' } });
    }
    if (request.method === 'GET' && path === '/chat-client.js') {
      return new Response(assets.client, { headers: { ...privateHeaders, 'Content-Type': 'text/javascript; charset=utf-8' } });
    }

    const isApi = path.startsWith('/api/');
    if (!isApi && (request.method !== 'GET' || (path !== '/contact' && path !== '/ceo'))) {
      return new Response('페이지를 찾을 수 없습니다.', { status: 404 });
    }
    const id = request.headers.get('oai-authenticated-user-id');
    const email = request.headers.get('oai-authenticated-user-email')?.trim().toLowerCase() || '';
    if (!id) {
      return isApi ? json({ error: '로그인해 주세요.' }, 401) : signInPage(path);
    }
    const isCeo = Boolean(email && email === env.CEO_LOGIN_EMAIL?.trim().toLowerCase());

    if (!isApi) {
      if (path === '/ceo' && !isCeo) {
        return new Response('CEO 계정으로 로그인해 주세요.', { status: 403, headers: privateHeaders });
      }
      return new Response(assets.chat, { headers: htmlHeaders });
    }
    try {
      return await chatApi(request, env, url, { id, email, isCeo });
    } catch (error) {
      console.error('Chat request failed', error);
      return json({ error: '채팅에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.' }, 503);
    }
  },
};
