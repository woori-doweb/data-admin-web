// 화면, 파일, 요청 API 모두에 아이디·비밀번호 확인을 걸어요.
// 값은 코드에 두지 않고 Cloudflare Pages 비밀값 PAGE_USER, PAGE_PASS에 넣어요. 값이 없으면 열지 않아요.
// 누구나 봐도 되는 자료일 때만 PAGE_PUBLIC=yes 를 넣어 잠금을 풀어요.
const deny = (status, text) => new Response(text, { status, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow', ...(status === 401 ? { 'www-authenticate': 'Basic realm="Admin", charset="UTF-8"' } : {}) } });
const same = (a, b) => { const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b); let diff = x.length ^ y.length; for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0); return diff === 0; };

export async function onRequest({ request, env, next }) {
  if (env.PAGE_PUBLIC === 'yes') return next();
  if (!env.PAGE_USER || !env.PAGE_PASS) return deny(503, '접속 설정이 아직 끝나지 않았어요.');
  const auth = request.headers.get('authorization') ?? '';
  if (auth.startsWith('Basic ')) {
    let decoded = '';
    try { decoded = new TextDecoder().decode(Uint8Array.from(atob(auth.slice(6)), c => c.charCodeAt(0))); } catch { /* 형식이 다르면 아래에서 막아요 */ }
    const i = decoded.indexOf(':');
    if (i > 0 && same(decoded.slice(0, i), env.PAGE_USER) && same(decoded.slice(i + 1), env.PAGE_PASS)) {
      const res = await next(), out = new Response(res.body, res);
      out.headers.set('cache-control', 'private, no-store');
      return out;
    }
  }
  return deny(401, '아이디와 비밀번호가 필요해요.');
}
