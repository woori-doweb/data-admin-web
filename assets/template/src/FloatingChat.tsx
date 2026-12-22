import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { ChatsCircleIcon } from '@phosphor-icons/react/dist/csr/ChatsCircle';
import { ask, examples, type Answer } from '../shared/chat.ts';
import type { Engine, Filters } from '../shared/engine.ts';
import { initialSize, windowBox, type Size } from './chatWindow';

function viewport() { const v = window.visualViewport; return { w: Math.min(document.documentElement.clientWidth, v?.width ?? innerWidth), h: v?.height ?? innerHeight, x: v?.offsetLeft ?? 0, y: v?.offsetTop ?? 0 }; }
const statusName = { ok: '자료 조회 결과', empty: '일치 자료 없음', clarify: '조건 확인 필요', unsupported: '지원하지 않는 질문' };

export function FloatingChat({ engine, filters, source, follow }: { engine: Engine; filters: Filters; source: string; follow: (f: Filters) => void }) {
  const name = engine.config.brand.chat;
  const [open, setOpen] = useState(false), [view, setView] = useState(viewport), [requested, resize] = useState<Size>(initialSize);
  const [draft, setDraft] = useState(''), [turns, setTurns] = useState<{ q: string; a: Answer }[]>([]);
  const fab = useRef<HTMLButtonElement>(null), title = useRef<HTMLHeadingElement>(null), body = useRef<HTMLDivElement>(null), entry = useRef<HTMLInputElement>(null), drag = useRef<{ x: number; y: number; w: number; h: number; id: number } | null>(null), b = windowBox(view, requested);
  useEffect(() => {
    const sync = () => setView(viewport()), vv = window.visualViewport, ro = new ResizeObserver(sync);
    window.addEventListener('resize', sync); vv?.addEventListener('resize', sync); vv?.addEventListener('scroll', sync); ro.observe(document.documentElement);
    return () => { window.removeEventListener('resize', sync); vv?.removeEventListener('resize', sync); vv?.removeEventListener('scroll', sync); ro.disconnect(); };
  }, []);
  function show() { setView(viewport()); setOpen(true); requestAnimationFrame(() => title.current?.focus({ preventScroll: true })); }
  function hide() { drag.current = null; setOpen(false); requestAnimationFrame(() => fab.current?.focus({ preventScroll: true })); }
  function setSize(w: number, h: number) { const r = windowBox(view, { w, h }); resize({ w: r.w, h: r.h }); }
  function start(e: PointerEvent<HTMLButtonElement>) { if (e.button !== 0 || b.compact) return; e.preventDefault(); e.currentTarget.focus(); e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, w: b.w, h: b.h, id: e.pointerId }; }
  function move(e: PointerEvent<HTMLButtonElement>) { const d = drag.current; if (d?.id === e.pointerId) setSize(d.w + d.x - e.clientX, d.h + d.y - e.clientY); }
  function keySize(e: KeyboardEvent<HTMLButtonElement>) {
    const step = e.shiftKey ? 80 : 20; let w = b.w, h = b.h;
    switch (e.key) { case 'ArrowLeft': w += step; break; case 'ArrowRight': w -= step; break; case 'ArrowUp': h += step; break; case 'ArrowDown': h -= step; break; case 'Home': w = b.minW; h = b.minH; break; case 'End': w = b.maxW; h = b.maxH; break; default: return; }
    e.preventDefault(); setSize(w, h);
  }
  function submit(input: string) {
    const q = input.trim();
    if (!q || turns.length >= 40) return;
    setTurns(v => [...v, { q, a: ask(engine, q, filters) }]); setDraft('');
    requestAnimationFrame(() => { if (body.current) body.current.scrollTop = body.current.scrollHeight; entry.current?.focus({ preventScroll: true }); });
  }
  const last = turns.at(-1);
  return (
    <>
      <button ref={fab} hidden={open} type="button" className="ledger-fab" aria-haspopup="dialog" aria-expanded={open} aria-controls="ledger-chat" onClick={show}><ChatsCircleIcon size={22} weight="fill" aria-hidden="true" />{name}</button>
      <section hidden={!open} id="ledger-chat" role="dialog" aria-modal="false" aria-labelledby="ledger-chat-title" className="float-chat" style={{ width: b.w, height: b.h, left: view.x + view.w - b.w - b.gap, top: view.y + view.h - b.h - b.gap, gridTemplateRows: 'auto minmax(0,1fr) auto' }} onKeyDown={e => { if (e.key === 'Escape' && !e.nativeEvent.isComposing) { e.preventDefault(); e.stopPropagation(); hide(); } }}>
        <div className="float-head">
          {!b.compact && <button type="button" className="size-grip" aria-label={`${name} 크기 조절`} title="끌거나 방향키로 크기 조절 · Enter로 기본 크기" onPointerDown={start} onPointerMove={move} onPointerUp={() => drag.current = null} onLostPointerCapture={() => drag.current = null} onPointerCancel={() => drag.current = null} onKeyDown={keySize} onClick={e => { if (e.detail === 0) resize(initialSize); }}>⤡</button>}
          <div><h2 ref={title} tabIndex={-1} id="ledger-chat-title">{name}</h2><small>{source} · 규칙형 조회</small></div>
          <button type="button" className="fold" onClick={hide} aria-label={`${name} 접기 (Esc)`}>접기</button>
        </div>
        <div className="float-scroll" role="region" aria-label="대화와 자료 근거" tabIndex={0} ref={body}>
          <p className="chat-notice">자료 안에서 계산할 수 있는 질문에 답해요. 외부 AI를 쓰지 않고 질문을 밖으로 보내지 않아요.</p>
          <p><b>현재 화면 조건</b> · {engine.scope(filters)}</p>
          <details open={!turns.length}><summary>예시 질문 보기</summary><div className="pills">{examples(engine).map(q => <button type="button" key={q} onClick={() => submit(q)}>{q}</button>)}</div></details>
          <section aria-label="대화 기록" className="chat-history">
            <h3>대화 기록 <small>{turns.length}/40</small> {turns.length > 0 && <button type="button" className="link" onClick={() => setTurns([])}>지우기</button>}</h3>
            {turns.map((t, i) => <article key={i} className="exchange"><p className="chat-user"><small>질문 {i + 1}</small> {t.q}</p><div className="chat-response"><small>{statusName[t.a.status]}</small><h3>{t.a.title}</h3>{t.a.lines.map((s, k) => <p key={k}>{s}</p>)}{t.a.formula && <details><summary>조회 범위와 계산 방법</summary><p>{t.a.formula}</p></details>}{t.a.filters && <div className="pills"><button type="button" onClick={() => { setOpen(false); follow(t.a.filters!); }}>이 조건으로 화면 보기</button></div>}</div></article>)}
          </section>
        </div>
        <div className="float-composer">
          <form onSubmit={e => { e.preventDefault(); submit(draft); }}><label>자료 질문<input ref={entry} type="text" autoComplete="off" maxLength={300} value={draft} disabled={turns.length >= 40} onChange={e => setDraft(e.target.value)} placeholder={`예: ${examples(engine)[0] ?? '건수 알려줘'}`} /></label><button className="primary" disabled={!draft.trim() || turns.length >= 40}>질문 보내기</button></form>
          <p className="visually-hidden" role="status">{turns.length >= 40 ? '대화가 40건이에요. 지운 뒤 새로 시작하세요.' : last ? `${last.a.title}. ${last.a.lines.join(' ')}` : ''}</p>
        </div>
      </section>
    </>
  );
}
