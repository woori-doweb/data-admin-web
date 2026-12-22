// 요청 접수와 현황. Cloudflare D1(바인딩 이름 DB)의 requests 표를 써요.
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
const types = ['내용 수정', '자료 추가', '기능 제안', '오류 신고'];
const COLS = 'id, type, body, status, answer, at';

export async function onRequestGet({ env }) {
  if (!env.DB) return json({ error: '요청 저장소가 아직 연결되지 않았어요.' }, 503);
  const { results } = await env.DB.prepare(`SELECT ${COLS} FROM requests ORDER BY id DESC LIMIT 200`).all();
  return json({ items: results });
}
export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: '요청 저장소가 아직 연결되지 않았어요.' }, 503);
  if (request.headers.get('origin') !== new URL(request.url).origin) return json({ error: '이 화면에서만 요청을 남길 수 있어요.' }, 403);
  const raw = await request.text();
  if (raw.length > 8000) return json({ error: '내용이 너무 길어요.' }, 413);
  let data; try { data = JSON.parse(raw); } catch { return json({ error: '보낸 형식을 읽지 못했어요.' }, 400); }
  const body = typeof data?.body === 'string' ? data.body.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim() : '';
  if (!types.includes(data?.type) || body.length < 5 || body.length > 1000) return json({ error: '요청 종류와 5~1000자 내용을 확인해 주세요.' }, 400);
  if (/01[016789][-.\s]?\d{3,4}[-.\s]?\d{4}|[^\s@]+@[^\s@]+\.[^\s@]+|\d{6}-?[1-8]\d{6}/.test(body)) return json({ error: '연락처나 주민번호 같은 개인정보를 지우고 다시 보내 주세요.' }, 400);
  const recent = await env.DB.prepare('SELECT COUNT(*) AS n FROM requests WHERE at > ?').bind(new Date(Date.now() - 60000).toISOString()).first();
  if (recent.n >= 10) return json({ error: '요청이 한꺼번에 많이 들어왔어요. 1분 뒤에 다시 보내 주세요.' }, 429);
  const item = await env.DB.prepare(`INSERT INTO requests (type, body, at) VALUES (?, ?, ?) RETURNING ${COLS}`).bind(data.type, body, new Date().toISOString()).first();
  return json({ item }, 201);
}
