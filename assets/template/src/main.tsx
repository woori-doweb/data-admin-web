import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from 'recharts';
import { CalendarBlankIcon } from '@phosphor-icons/react/dist/csr/CalendarBlank';
import { SlidersHorizontalIcon } from '@phosphor-icons/react/dist/csr/SlidersHorizontal';
import rawConfig from '../admin.config.json';
import rawData from './data.json';
import { COUNT, type Config, type Data } from '../shared/dataset.ts';
import { makeEngine, noFilter, type Engine, type Filters } from '../shared/engine.ts';
import { pagesOf } from './pages.ts';
import { customPages } from './custom.tsx';
import { Shell } from './Shell.tsx';
import { Bars, DetailDialog, GroupGrid, Metrics, Panel, Ranks, RowsGrid, type Detail, type Open } from './ui.tsx';
import { Grid } from './Grid.tsx';
import { FloatingChat } from './FloatingChat.tsx';
import { Settings } from './Settings.tsx';
import { Requests } from './Requests.tsx';
import './app.css';
import './admin.css';

const config = rawConfig as unknown as Config, original = rawData as unknown as Data, pages = pagesOf(config);
const short = (d: string) => d.replace(/명$/, '');
type View = { engine: Engine; filters: Filters; open: Open; reset: () => void };

function FilterBar({ engine, filters, set, reset }: { engine: Engine; filters: Filters; set: (f: Filters) => void; reset: () => void }) {
  const span = engine.months.length > 1, n = config.dims.length + (span ? 2 : 0);
  if (!n) return null;
  const month = (label: string, key: 'from' | 'to', values: string[]) => <label>{label}<select value={filters[key]} onChange={e => set({ ...filters, [key]: e.target.value })}><option value="">전체</option>{values.map(m => <option key={m}>{m}</option>)}</select></label>;
  return (
    <div className="filters auto" style={{ '--n': n } as React.CSSProperties}>
      <b className="filter-label"><SlidersHorizontalIcon aria-hidden="true" size={16} />조회 조건</b>
      {span && <>{month('시작월', 'from', engine.months.filter(m => !filters.to || m <= filters.to))}{month('종료월', 'to', engine.months.filter(m => !filters.from || m >= filters.from))}</>}
      {config.dims.map(d => <label key={d}>{d}<select value={filters.dims[d] ?? ''} onChange={e => set({ ...filters, dims: { ...filters.dims, [d]: e.target.value } })}><option value="">전체</option>{engine.options[d].map(v => <option key={v}>{v}</option>)}</select></label>)}
      <button type="button" onClick={reset}>초기화</button>
    </div>
  );
}

const Empty = ({ reset }: { reset: () => void }) => <div className="empty"><b>이 조건에 맞는 내역이 없어요.</b><p>기간이나 항목을 바꾸거나 전체 조건을 다시 보세요.</p><button type="button" onClick={reset}>필터 초기화</button></div>;

function Overview({ engine, filters, open, reset, go }: View & { go: (n: number) => void }) {
  const rows = engine.select(filters), { primary, overview, dims, measures } = config, [by, setBy] = useState(dims[0] ?? '');
  const timed = engine.months.length > 0, axis = timed ? 'month' : overview.rank;
  const groups = !axis ? [] : timed ? engine.group(rows, 'month') : engine.top(engine.group(rows, axis), primary).slice(0, 12);
  const same = measures.find(m => m !== primary && m !== COUNT && engine.meta(m).unit === engine.meta(primary).unit && engine.meta(m).agg !== 'avg'), line = same ?? (primary !== COUNT ? COUNT : '');
  const unit = engine.scale(Math.max(0, ...groups.map(g => Math.abs(g.values[primary] ?? 0))), primary);
  const chart = groups.map(g => ({ name: g.name, bar: g.values[primary], line: line ? g.values[line] : null }));
  const tick = (s: string) => timed && /^\d{4}-\d\d$/.test(s) ? (new Set(engine.months.map(m => m.slice(0, 4))).size > 1 ? `${s.slice(2, 4)}.${+s.slice(5)}월` : `${+s.slice(5)}월`) : s;
  const ranks = overview.rank ? engine.top(engine.group(rows, overview.rank), primary).slice(0, 5) : [];
  const compares = pages.flatMap((p, i) => p.kind === 'compare' ? [{ p, i }] : []);
  return (
    <>
      {compares.length > 0 && <div className="quick"><b>비교 바로가기</b>{compares.map(({ p, i }) => <button type="button" key={p.slug} onClick={() => go(i)}>{p.label} ›</button>)}</div>}
      <Metrics items={overview.kpis.map(k => ({ label: k.label, value: engine.kpi(rows, k), hint: k.hint, highlight: k.highlight }))} />
      {axis && <div className="twocol">
        <Panel eyebrow="01 / PERFORMANCE" title={`${timed ? '월별' : `${short(axis)}별`} ${primary}`}>
          {!rows.length ? <Empty reset={reset} /> : <>
            <p className="legend"><i />{primary}{line && <> <i />{line}</>} <span>단위: {unit.label}{line && !same ? ` · ${line}는 오른쪽 눈금` : ''}</span></p>
            <div className="chart"><ResponsiveContainer width="100%" height="100%"><ComposedChart data={chart} margin={{ top: 10, right: 12, bottom: 0, left: 2 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4" />
              <XAxis dataKey="name" tickFormatter={tick} tickLine={false} axisLine={false} />
              <YAxis yAxisId="l" tickFormatter={n => (n / unit.by).toLocaleString('ko-KR')} width={49} tickLine={false} axisLine={false} />
              {line && !same && <YAxis yAxisId="r" orientation="right" allowDecimals={false} width={36} tickLine={false} axisLine={false} />}
              <Tooltip labelFormatter={s => timed ? s : String(s)} contentStyle={{ background: 'var(--popover)', color: 'var(--popover-foreground)', borderColor: 'var(--border)', borderRadius: 'var(--radius)' }} itemStyle={{ color: 'var(--popover-foreground)' }} formatter={(v, _n, item) => engine.showM(v == null ? null : Number(v), item.dataKey === 'bar' ? primary : line)} />
              <Bar yAxisId="l" name={primary} dataKey="bar" fill="var(--chart-1)" maxBarSize={37} radius={[4, 4, 0, 0]} isAnimationActive={false} />
              {line && <Line yAxisId={same ? 'l' : 'r'} name={line} type="linear" dataKey="line" stroke="var(--chart-4)" strokeWidth={3} isAnimationActive={false} />}
            </ComposedChart></ResponsiveContainer></div>
            <details><summary>{timed ? '월별' : '항목별'} 수치 표로 보기</summary><GroupGrid engine={engine} groups={groups} open={open} label="차트 수치" /></details>
          </>}
        </Panel>
        {overview.rank && <Panel eyebrow="02 / RANKING" title={`${short(overview.rank)}별 ${primary}`}>
          {!ranks.length ? <p>표시할 항목이 없어요.</p> : <Ranks groups={ranks} measure={primary} engine={engine} open={open} />}
          <p className="muted">항목을 누르면 계산에 쓴 자료를 볼 수 있어요.</p>
        </Panel>}
      </div>}
      {by && <Panel eyebrow="03 / BREAKDOWN" title="기준별 상세">
        <div className="pills">{dims.map(d => <button type="button" key={d} aria-pressed={by === d} onClick={() => setBy(d)}>{short(d)}별</button>)}</div>
        {rows.length ? <GroupGrid engine={engine} groups={engine.top(engine.group(rows, by), primary)} open={open} label="기준별 상세" /> : <Empty reset={reset} />}
      </Panel>}
    </>
  );
}

function Compare({ engine, filters, open, reset, dim }: View & { dim: string }) {
  const [measure, pick] = useState(config.primary), rows = engine.select(filters), groups = engine.top(engine.group(rows, dim), measure), name = short(dim);
  const months = engine.group(rows, 'month').map(g => g.name).slice(-12), cells = useMemo(() => groups.map(g => ({ g, by: new Map(engine.group(g.rows, 'month').map(x => [x.name, x.values[measure]])) })), [engine, filters, dim, measure]);
  if (!rows.length) return <Empty reset={reset} />;
  return (
    <>
      <Panel eyebrow={`${filters.from || filters.to ? engine.period(filters) : engine.period()} / ${measure}`} title={`${name}별 ${measure}`}>
        <div className="pills">{config.measures.map(m => <button type="button" key={m} aria-pressed={measure === m} onClick={() => pick(m)}>{m}</button>)}</div>
        <Bars label={`${name}별 ${measure}`} items={groups.slice(0, 20).map(g => ({ key: g.name, name: g.name, value: g.values[measure] ?? 0, shown: engine.showM(g.values[measure], measure), action: () => open(g) }))} />
        {groups.length > 20 && <p className="muted">상위 20개만 막대로 보여요. 전체는 아래 표에서 확인하세요.</p>}
      </Panel>
      {engine.months.length > 1 && <Panel eyebrow="월별 변화" title={`${name}별 월간 ${measure}`}>
        <Grid data={cells} label={`${name}별 월간 ${measure}`} cols={[{ id: 'name', header: name, accessorFn: c => c.g.name }, ...months.map(m => ({ id: m, header: m, accessorFn: (c: (typeof cells)[number]) => c.by.get(m) ?? undefined, sortUndefined: 'last' as const, cell: (x: any) => engine.showM(x.row.original.by.get(m), measure) }))]} />
      </Panel>}
      <Panel eyebrow="전체 지표" title={`${name}별 전체 지표`}><GroupGrid engine={engine} groups={groups} open={open} label={`${name}별 전체 지표`} /></Panel>
    </>
  );
}

function Ledger({ engine, filters, open, reset, tableKey }: View & { tableKey: string }) {
  const [q, search] = useState(''), table = engine.config.tables.find(t => t.key === tableKey)!, main = tableKey === config.main;
  const all = main ? engine.select(filters) : engine.data.tables[tableKey], word = q.trim().toLowerCase();
  const rows = useMemo(() => word ? all.filter(r => Object.values(r).some(v => String(v ?? '').toLowerCase().includes(word))) : all, [engine, filters, word, tableKey]);
  return (
    <Panel eyebrow="LEDGER / RECORDS" title={`${table.label} 전체 자료`}>
      <label className="register-search">자료 검색<input type="search" value={q} onChange={e => search(e.target.value)} placeholder={engine.columns(table).filter(c => c.type === 'text').slice(0, 4).map(c => c.key).join(', ')} /></label>
      <p className="muted" role="status">검색 결과 {rows.length.toLocaleString('ko-KR')}건 / 전체 {engine.data.tables[tableKey].length.toLocaleString('ko-KR')}건</p>
      {rows.length ? <RowsGrid engine={engine} table={table} rows={rows} open={open} /> : word ? <div className="empty">검색 결과가 없어요. <button type="button" onClick={() => search('')}>검색어 지우기</button></div> : <Empty reset={reset} />}
    </Panel>
  );
}

const fromHash = () => Math.max(0, pages.findIndex(p => `#/${p.slug}` === location.hash));
function App() {
  const [data, setData] = useState(original), [tab, setTab] = useState(fromHash), [filters, setFilters] = useState<Filters>(noFilter), [detail, setDetail] = useState<Detail | null>(null);
  const engine = useMemo(() => makeEngine(config, data), [data]), uploaded = data !== original, page = pages[tab], trigger = useRef<HTMLElement | null>(null);
  useEffect(() => { const sync = () => setTab(fromHash()); addEventListener('hashchange', sync); return () => removeEventListener('hashchange', sync); }, []);
  useEffect(() => { document.title = `${page.label} | ${config.brand.title}`; }, [page]);
  const go = (n: number) => { history.pushState(null, '', `#/${pages[n].slug}`); setTab(n); requestAnimationFrame(() => { document.getElementById('page-heading')?.focus({ preventScroll: true }); window.scrollTo(0, 0); }); };
  const reset = () => setFilters(noFilter()), open = useCallback<Open>(d => { trigger.current = document.activeElement as HTMLElement; setDetail(d); }, []);
  const view = { engine, filters, open, reset }, badge = uploaded ? '올린 파일 · 이 탭에서만' : config.brand.badge;
  const filtered = page.kind === 'overview' || page.kind === 'compare' || (page.kind === 'ledger' && page.target === config.main);
  return (
    <>
      <a className="skip" href="#main" onClick={e => { e.preventDefault(); document.getElementById('main')?.focus(); }}>본문으로 이동</a>
      <Shell brand={config.brand} pages={pages} active={tab} change={go} badge={badge} />
      <main id="main" className="workspace" tabIndex={-1}>
        <div className="hero"><div><div className="kicker">{config.brand.mark} &nbsp; / &nbsp; {page.kicker}</div><h1 id="page-heading" tabIndex={-1}>{page.title}</h1><p>{page.desc}</p></div><span className="period"><CalendarBlankIcon aria-hidden="true" size={17} />{filtered ? engine.period(filters) : `자료 반영 ${data.builtAt}`}</span></div>
        {filtered && <><FilterBar engine={engine} filters={filters} set={setFilters} reset={reset} /><p className="status" role="status">{engine.main.label} 기준 · {engine.scope(filters)} · {engine.select(filters).length.toLocaleString('ko-KR')}건 / 전체 {engine.rows.length.toLocaleString('ko-KR')}건</p></>}
        {page.kind === 'overview' && <Overview {...view} go={go} />}
        {page.kind === 'compare' && <Compare key={page.slug} {...view} dim={page.target} />}
        {page.kind === 'ledger' && <Ledger key={page.slug} {...view} tableKey={page.target} />}
        {page.kind === 'custom' && customPages.find(c => c.slug === page.target)?.render(engine)}
        {page.kind === 'requests' && <Requests />}
        {page.kind === 'settings' && <Settings config={config} data={data} uploaded={uploaded} apply={d => { setData(d ?? original); reset(); setDetail(null); }} />}
        <footer><b>{config.brand.mark}</b><span>{badge} · 자료 반영 {data.builtAt}</span></footer>
      </main>
      {config.options.chat && <FloatingChat key={data === original ? 'base' : 'upload'} engine={engine} filters={filters} source={badge} follow={f => { setFilters(f); go(0); }} />}
      {detail && <DetailDialog engine={engine} detail={detail} close={() => { setDetail(null); requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true })); }} />}
    </>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
