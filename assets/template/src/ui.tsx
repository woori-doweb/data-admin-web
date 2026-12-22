import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { COUNT, type Row, type Table } from '../shared/dataset.ts';
import type { Engine, Group } from '../shared/engine.ts';
import { Grid } from './Grid.tsx';
import { MetricIcon } from './Shell.tsx';

export type Detail = { name: string; rows: Row[]; table?: Table };
export type Open = (d: Detail) => void;

export const Panel = ({ eyebrow, title, children }: { eyebrow: string; title: string; children: ReactNode }) => (
  <section className="panel"><div className="eyebrow">{eyebrow}</div><h2>{title}</h2>{children}</section>
);

export const Metrics = ({ items }: { items: { label: string; value: string; hint: string; highlight?: boolean }[] }) => (
  <div className="metrics">{items.map((k, i) => <div key={k.label} className={`metric${k.highlight ? ' m2' : ''}`}><div className="metric-head">{k.label}<MetricIcon n={i} /></div><strong>{k.value}</strong><small>{k.hint}</small></div>)}</div>
);

export function Bars({ label, items }: { label: string; items: { key: string; name: string; value: number; shown: string; action: () => void }[] }) {
  const max = Math.max(1e-9, ...items.map(i => Math.abs(i.value)));
  return <div className="barlist" role="group" aria-label={label}>{items.map(x => <button type="button" key={x.key} onClick={x.action}><span>{x.name}</span><span className="track"><i style={{ width: `${Math.abs(x.value) / max * 100}%` }} /></span><b>{x.shown}</b><small>근거 ›</small></button>)}</div>;
}

export function Ranks({ groups, measure, engine, open }: { groups: Group[]; measure: string; engine: Engine; open: Open }) {
  const max = Math.max(1e-9, ...groups.map(g => Math.abs(g.values[measure] ?? 0)));
  return <>{groups.map((g, i) => <button type="button" className="rank" key={g.name} onClick={() => open(g)}><span className="ordinal">{String(i + 1).padStart(2, '0')}</span><span>{g.name}<span className="track"><i style={{ width: `${100 * Math.abs(g.values[measure] ?? 0) / max}%` }} /></span></span><b>{engine.showM(g.values[measure], measure)}</b></button>)}</>;
}

export function RowsGrid({ engine, table, rows, open }: { engine: Engine; table: Table; rows: Row[]; open?: Open }) {
  const cols = useMemo<ColumnDef<Row, any>[]>(() => {
    const list = engine.columns(table), first = list.find(c => c.key === table.id) ?? list[0];
    return [first, ...list.filter(c => c !== first)].map((c, i) => ({
      id: c.key, header: c.key, accessorFn: r => r[c.key] ?? undefined, sortUndefined: 'last',
      cell: x => i || !open ? engine.show(x.row.original[c.key], c.type, c.unit) : <button type="button" className="link" onClick={() => open({ name: `${table.label} ${x.row.original[c.key] ?? `${x.row.index + 1}번째 줄`}`, rows: [x.row.original], table })}>{engine.show(x.row.original[c.key], c.type, c.unit)}</button>,
    }));
  }, [engine, table, open]);
  return <Grid data={rows} cols={cols} label={`${table.label} 자료`} />;
}

export function GroupGrid({ engine, groups, open, label }: { engine: Engine; groups: Group[]; open: Open; label: string }) {
  const cols: ColumnDef<Group, any>[] = [
    { id: 'name', header: '분석 항목', accessorKey: 'name', cell: x => <button type="button" className="link" onClick={() => open(x.row.original)}>{x.getValue()} ›</button> },
    ...engine.config.measures.map((m): ColumnDef<Group, any> => ({ id: m, header: engine.meta(m).agg === 'avg' ? `${m} 평균` : m, accessorFn: g => g.values[m] ?? undefined, sortUndefined: 'last', cell: x => engine.showM(x.row.original.values[m], m) })),
  ];
  return <Grid data={groups} cols={cols} label={label} />;
}

export function DetailDialog({ engine, detail, close }: { engine: Engine; detail: Detail; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), { config } = engine, table = detail.table ?? engine.main, one = detail.rows.length === 1 && !!detail.table;
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} onClose={close} aria-labelledby="detail-title">
      <div className="modalhead"><div><span className="eyebrow">{config.brand.badge}</span><h2 id="detail-title">{detail.name} · 상세</h2></div><button type="button" autoFocus onClick={() => ref.current?.close()}>닫기</button></div>
      {one
        ? <div className="scroll"><table className="wrap kv"><tbody>{engine.columns(table).map(c => <tr key={c.key}><th scope="row">{c.key}</th><td>{engine.show(detail.rows[0][c.key], c.type, c.unit)}</td></tr>)}</tbody></table></div>
        : <><p className="formula">{config.measures.filter(m => m !== COUNT && engine.meta(m).agg !== 'avg').map(m => `${m} ${engine.showM(engine.value(detail.rows, m), m)}`).concat(`${detail.rows.length.toLocaleString('ko-KR')}건`).join(' · ')}</p><RowsGrid engine={engine} table={table} rows={detail.rows} /></>}
      <div className="detail-end"><button type="button" onClick={() => ref.current?.close()}>상세 닫기</button></div>
    </dialog>
  );
}
