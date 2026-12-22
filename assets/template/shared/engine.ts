// 조회·집계·표시. 독립 웹형과 구글형이 이 파일을 함께 써서 숫자가 갈라지지 않아요.
import { COUNT, type Config, type Data, type FieldType, type Kpi, type Row, type Table, type Value } from './dataset.ts';

export type Filters = { from: string; to: string; dims: Record<string, string> };
export type Group = { name: string; rows: Row[]; values: Record<string, number | null> };
export type Column = { key: string; type: FieldType; unit: string; role: string; agg: 'sum' | 'avg' };
export const noFilter = (): Filters => ({ from: '', to: '', dims: {} });
export const NONE = '(미기재)';
export const text = (v: Value | undefined) => v === null || v === undefined || v === '' ? NONE : String(v);

export function makeEngine(config: Config, data: Data) {
  const main = config.tables.find(t => t.key === config.main)!, rows = data.tables[main.key] ?? [];
  const columns = (t: Table): Column[] => [
    ...t.fields.map(f => ({ key: f.key, type: f.type, unit: f.unit ?? '', role: f.role as string, agg: f.agg ?? 'sum' as const })),
    ...(t.lookups ?? []).flatMap(l => l.take.map(k => ({ key: k, type: 'text' as const, unit: '', role: 'dim', agg: 'sum' as const }))),
    ...(t.derived ?? []).map(d => ({ key: d.key, type: d.type, unit: d.unit ?? '', role: 'measure', agg: d.agg ?? 'sum' as const })),
  ];
  const metas = new Map(columns(main).map(c => [c.key, c]));
  metas.set(COUNT, { key: COUNT, type: 'number', unit: '건', role: 'measure', agg: 'sum' });
  const meta = (m: string): Column => metas.get(m) ?? { key: m, type: 'number', unit: '', role: 'measure', agg: 'sum' };
  const month = (r: Row) => main.date ? String(r[main.date] ?? '').slice(0, 7) : '';
  const months = [...new Set(rows.map(month).filter(Boolean))].sort();
  const options: Record<string, string[]> = Object.fromEntries(config.dims.map(d => [d, [...new Set(rows.map(r => text(r[d])))].sort((a, b) => a.localeCompare(b, 'ko'))]));
  const select = (f: Filters) => rows.filter(r => (!f.from || month(r) >= f.from) && (!f.to || (month(r) !== '' && month(r) <= f.to)) && Object.entries(f.dims).every(([d, v]) => !v || text(r[d]) === v));
  const numbers = (rs: Row[], m: string) => rs.map(r => r[m]).filter((v): v is number => typeof v === 'number');
  const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0);
  function value(rs: Row[], m: string): number | null {
    if (m === COUNT) return rs.length;
    const ns = numbers(rs, m);
    return !ns.length ? null : meta(m).agg === 'avg' ? sum(ns) / ns.length : sum(ns);
  }
  function group(rs: Row[], by: string): Group[] {
    const map = new Map<string, Row[]>();
    for (const r of rs) { const k = by === 'month' ? month(r) || NONE : text(r[by]), list = map.get(k); if (list) list.push(r); else map.set(k, [r]); }
    const out = [...map].map(([name, g]) => ({ name, rows: g, values: Object.fromEntries(config.measures.map(m => [m, value(g, m)])) }));
    return by === 'month' ? out.sort((a, b) => a.name.localeCompare(b.name)) : out;
  }
  const top = (gs: Group[], m: string) => [...gs].sort((a, b) => (b.values[m] ?? -Infinity) - (a.values[m] ?? -Infinity));
  function show(v: Value | undefined, type: FieldType, unit = ''): string {
    if (v === null || v === undefined || v === '') return '–';
    if (typeof v !== 'number') return v;
    const n = v.toLocaleString('ko-KR', { maximumFractionDigits: type === 'money' ? 0 : 2 });
    return type === 'percent' ? `${n}%` : !unit ? n : /^[A-Za-z]/.test(unit) ? `${n} ${unit}` : n + unit;
  }
  const showM = (v: number | null | undefined, m: string) => show(v, meta(m).type, meta(m).unit);
  function kpi(rs: Row[], k: Kpi): string {
    if (k.agg === 'distinct') return show(new Set(rs.map(r => r[k.by!]).filter(v => v !== null && v !== undefined)).size, 'number', '종');
    if (k.agg === 'ratio') { const v = value(rs, k.measure); return v === null || !rs.length ? '해당 없음' : showM(v / rs.length, k.measure); }
    if (k.agg === 'avg') { const ns = numbers(rs, k.measure); return ns.length ? showM(sum(ns) / ns.length, k.measure) : '해당 없음'; }
    return showM(value(rs, k.measure), k.measure);
  }
  function scale(max: number, m: string) {
    const unit = meta(m).unit;
    return max >= 1e9 ? { by: 1e8, label: `억 ${unit}` } : max >= 1e5 ? { by: 1e4, label: `만 ${unit}` } : { by: 1, label: unit || '값' };
  }
  const period = (f = noFilter()) => { const a = f.from || months[0], b = f.to || months.at(-1); return !a ? '기간 정보 없음' : a === b ? a : `${a} ~ ${b}`; };
  const scope = (f: Filters) => [f.from || f.to ? period(f) : '', ...Object.entries(f.dims).filter(([, v]) => v).map(([d, v]) => `${d} ${v}`)].filter(Boolean).join(' · ') || '전체 자료';
  return { config, data, main, rows, columns, meta, months, month, options, select, value, group, top, show, showM, kpi, scale, period, scope };
}
export type Engine = ReturnType<typeof makeEngine>;
