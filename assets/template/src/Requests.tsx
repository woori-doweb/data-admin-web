import { useEffect, useState } from 'react';

type Item = { id: number; type: string; body: string; status: string; answer: string | null; at: string };
const types = ['내용 수정', '자료 추가', '기능 제안', '오류 신고'], tone: Record<string, string> = { 접수: 'new', 검토: 'warn', 반영: 'ok', 보류: 'hold' };

// 요청은 Cloudflare D1에 저장해요. 배포 전 로컬 화면에서는 연결 안내만 보여요.
export function Requests() {
  const [items, setItems] = useState<Item[] | null>(null), [error, fail] = useState(''), [type, setType] = useState(types[0]), [body, setBody] = useState(''), [busy, wait] = useState(false), [done, setDone] = useState('');
  async function load() {
    try { const r = await fetch('./api/requests'); if (!r.ok || !r.headers.get('content-type')?.includes('json')) throw 0; setItems((await r.json()).items); }
    catch { setItems([]); fail('요청 목록을 불러오지 못했어요. 잠시 뒤 새로고침해 주세요.'); }
  }
  useEffect(() => { void load(); }, []);
  async function send() {
    wait(true); fail(''); setDone('');
    try {
      const r = await fetch('./api/requests', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ type, body }) }), data = await r.json().catch(() => ({}));
      if (!r.ok) throw Error(data.error ?? '요청을 저장하지 못했어요. 적은 내용은 그대로 있어요.');
      setBody(''); setDone(`접수번호 ${data.item.id}번으로 남겼어요.`); await load();
    } catch (e) { fail((e as Error).message || '요청을 저장하지 못했어요.'); } finally { wait(false); }
  }
  return (
    <>
      <section className="panel"><div className="eyebrow">REQUEST</div><h2>요청 남기기</h2>
        <form className="request-form" onSubmit={e => { e.preventDefault(); void send(); }}>
          <label>요청 종류<select value={type} onChange={e => setType(e.target.value)}>{types.map(t => <option key={t}>{t}</option>)}</select></label>
          <label>내용<textarea value={body} minLength={5} maxLength={1000} required onChange={e => setBody(e.target.value)} placeholder="어느 화면의 무엇을 바꾸면 좋을지 적어 주세요." /><span className="field-note">이름, 연락처 같은 개인정보는 적지 마세요. {body.length}/1000</span></label>
          <div><button className="primary" disabled={busy || body.trim().length < 5}>{busy ? '보내는 중…' : '요청 보내기'}</button></div>
        </form>
        {done && <p className="request-done" role="status">{done}</p>}{error && <p className="request-alert" role="alert">{error}</p>}
      </section>
      <section className="panel"><div className="eyebrow">STATUS</div><h2>진행 현황 <small>{items?.length ?? 0}건</small></h2>
        {items === null ? <p role="status">불러오는 중이에요…</p> : !items.length ? <div className="empty">아직 남긴 요청이 없어요.</div> : <ul className="request-list">{items.map(i => <li key={i.id} className="request-item"><div className="request-head"><b>{i.id}번</b><span className={`tag ${tone[i.status] ?? 'hold'}`}>{i.status}</span><span className="kind">{i.type}</span></div><p>{i.body}</p>{i.answer && <div className="request-answer"><small>답변</small><p>{i.answer}</p></div>}<dl className="request-meta"><div><dt>남긴 날</dt><dd>{new Date(i.at).toLocaleDateString('ko-KR')}</dd></div></dl></li>)}</ul>}
      </section>
    </>
  );
}
