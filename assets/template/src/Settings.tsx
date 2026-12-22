import { useRef, useState } from 'react';
import { readAny } from '../shared/sheets.ts';
import { buildData, type Config, type Data } from '../shared/dataset.ts';

const n = (v: number) => v.toLocaleString('ko-KR');
function Checks({ data }: { data: Data }) {
  return (
    <>
      <div className="scroll"><table className="wrap"><thead><tr><th>자료</th><th className="r">원본 행</th><th className="r">읽은 행</th><th>합계 대조</th></tr></thead><tbody>
        {data.checks.map(c => { const done = c.sums.filter(s => s.ok !== null), bad = done.filter(s => !s.ok); return <tr key={c.table}><td>{c.table}</td><td className="r">{n(c.sourceRows)}</td><td className="r">{n(c.loadedRows)}</td><td>{!done.length ? <span className="tag hold">원본에 합계 행 없음</span> : bad.length ? <span className="tag need">다름: {bad.map(s => s.field).join(', ')}</span> : <span className="tag ok">{done.length}개 항목 일치</span>}</td></tr>; })}
      </tbody></table></div>
      {data.issues.length > 0 && <><h3>확인할 점</h3><ul className="plain">{data.issues.map(s => <li key={s}>{s}</li>)}</ul></>}
    </>
  );
}

export function Settings({ config, data, uploaded, apply }: { config: Config; data: Data; uploaded: boolean; apply: (d: Data | null) => void }) {
  const [pending, set] = useState<Data | null>(null), [error, fail] = useState(''), [busy, load] = useState(false), [msg, note] = useState(''), seq = useRef(0);
  async function choose(files: File[]) {
    const id = ++seq.current;
    set(null); fail(''); note('');
    if (!files.length) return;
    load(true);
    try {
      const sheets = (await Promise.all(files.map(async f => readAny(await f.arrayBuffer(), f.name)))).flat(), next = buildData(config, sheets);
      if (id === seq.current) set(next);
    } catch (e) { if (id === seq.current) fail(`${(e as Error).message} 지금 보는 자료는 그대로예요.`); }
    finally { if (id === seq.current) load(false); }
  }
  function sample(i: number) {
    const t = config.tables[i], q = (s: string) => /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    const url = URL.createObjectURL(new Blob(['\ufeff' + t.fields.map(f => q(f.source)).join(',') + '\r\n'], { type: 'text/csv' })), a = document.createElement('a');
    a.href = url; a.download = `${t.sheet}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <section className="panel settings">
      <span className="eyebrow">DATA / STATUS</span><h2>자료 상태</h2>
      <Checks data={data} />
      {config.options.upload && <>
        <hr />
        <h2>새 파일로 미리 보기</h2>
        <p className="chat-notice">파일은 이 브라우저에서만 읽고 서버로 보내지 않아요. 새로고침하면 원래 자료로 돌아가요. 모두에게 반영하려면 관리 담당자에게 새 파일을 보내 주세요.</p>
        <details><summary>필요한 시트와 열 이름 · 빈 양식</summary>{config.tables.map((t, i) => <p key={t.key}><b>{t.sheet}</b>: {t.fields.map(f => f.source).join(' / ')} <button type="button" className="link" onClick={() => sample(i)}>빈 CSV 내려받기</button></p>)}<p>{config.tables[0].headerRow > 1 ? '원본과 같은 줄에 열 이름이 있어야 해요. ' : ''}엑셀은 시트 이름, 표가 하나인 다른 파일은 파일 이름이 위 이름과 같아야 해요.</p></details>
        <label className="upload">엑셀, CSV, TXT, MD, JSON 선택<input type="file" multiple accept=".xlsx,.xlsm,.csv,.tsv,.txt,.md,.markdown,.json,.jsonl,.ndjson" disabled={busy} onChange={e => { const f = [...(e.currentTarget.files ?? [])]; e.currentTarget.value = ''; void choose(f); }} /></label>
        <p role="status">{busy ? '파일을 확인하고 있어요…' : msg}</p>
        {error && <p role="alert" className="request-alert">{error}</p>}
        {pending && <div className="answer"><h3>확인했어요. 아직 적용하지 않았어요.</h3><Checks data={pending} /><p>적용하면 조회 조건과 대화 기록을 초기화해요.</p><button type="button" className="primary" onClick={() => { apply(pending); set(null); note('올린 파일을 적용했어요. 이 탭에서만 보여요.'); }}>이 자료 적용</button> <button type="button" onClick={() => { set(null); note('취소했어요. 기존 자료를 유지해요.'); }}>취소</button></div>}
        {uploaded && <p><button type="button" onClick={() => { apply(null); note('원래 자료로 돌아왔어요.'); }}>원래 자료로 되돌리기</button></p>}
      </>}
    </section>
  );
}
